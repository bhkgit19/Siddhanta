import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  TithiPraveshaResult,
  TransitOverlayResult,
} from '../shared/types';
import { computeCalcCacheKey } from '../utils/syncStore';

interface UseChartCalculationsParams {
  activeChart: ChartProfilePlaintext | undefined;
  config: CalculationConfig;
  uncertaintyOverride: number | null;
  asOfDateIso: string;
  asOfTimeStr: string;
  observerTimezone: string;
}

/**
 * Coordinates Swiss Ephemeris chart calculation (with AbortController, sequence
 * guard, and 24-entry cache), live transit overlay, and optional Tithi Pravesha
 * annual cross-check.
 */
export function useChartCalculations({
  activeChart,
  config,
  uncertaintyOverride,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
}: UseChartCalculationsParams) {
  const [calcResult, setCalcResult] = useState<CalculationResult | null>(null);
  const [calcForChartId, setCalcForChartId] = useState<string | null>(null);
  const [calcLoading, setCalcLoading] = useState<boolean>(true);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [calcRetryNonce, setCalcRetryNonce] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const calcSeqRef = useRef(0);
  const calcAbortRef = useRef<AbortController | null>(null);
  const calcCacheRef = useRef<Map<string, CalculationResult>>(new Map());

  const [liveTransitOverlay, setLiveTransitOverlay] = useState<TransitOverlayResult | null>(null);
  const [liveTransitForChartId, setLiveTransitForChartId] = useState<string | null>(null);
  const liveTransitForChartIdRef = useRef<string | null>(null);
  const [liveTransitLoading, setLiveTransitLoading] = useState<boolean>(false);

  const tithiPraveshaCacheRef = useRef<Map<string, TithiPraveshaResult>>(new Map());
  const [tithiPraveshaState, setTithiPraveshaState] = useState<{
    key: string;
    data: TithiPraveshaResult | null;
  }>({ key: '', data: null });

  const runCalculation = useCallback(
    async (
      chart: ChartProfilePlaintext,
      cfg: CalculationConfig,
      uncMinutes: number,
      bypassCache = false,
    ) => {
      const cacheKey = computeCalcCacheKey(chart, cfg, uncMinutes);
      if (!bypassCache && calcCacheRef.current.has(cacheKey)) {
        const cached = calcCacheRef.current.get(cacheKey)!;
        calcAbortRef.current?.abort();
        setCalcResult(cached);
        setCalcForChartId(chart.id);
        setCalcError(null);
        setCalcLoading(false);
        setLiveAnnouncement(`Loaded cached ephemeris calculation for ${chart.displayName}.`);
        return;
      }

      calcAbortRef.current?.abort();
      const controller = new AbortController();
      calcAbortRef.current = controller;
      const seq = ++calcSeqRef.current;

      setCalcLoading(true);
      setCalcError(null);
      setLiveAnnouncement(`Recalculating chart for ${chart.displayName}…`);

      try {
        const res = await fetch('/api/ephemeris/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            birth: {
              birthDate: chart.birthDate,
              birthTime: chart.birthTime,
              latitude: chart.latitude,
              longitude: chart.longitude,
              placeName: chart.placeName,
              uncertaintyMinutes: uncMinutes,
              manualIanaZone: chart.manualIanaZone,
              manualUtcOffsetMinutes: chart.manualUtcOffsetMinutes,
              isBirthTimeUnknown: chart.isBirthTimeUnknown,
              unknownTimeReference: chart.unknownTimeReference,
            },
            config: cfg,
            ...(cfg.kpAyanamsaVariant ? { kpAyanamsaVariant: cfg.kpAyanamsaVariant } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Swiss Ephemeris calculation failed.');
        }
        if (seq !== calcSeqRef.current) return;
        const typed = data as CalculationResult;
        if (calcCacheRef.current.size >= 24) {
          const oldestKey = calcCacheRef.current.keys().next().value;
          if (oldestKey) calcCacheRef.current.delete(oldestKey);
        }
        calcCacheRef.current.set(cacheKey, typed);
        setCalcResult(typed);
        setCalcForChartId(chart.id);
        setLiveAnnouncement(`Updated chart calculation for ${chart.displayName}.`);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || seq !== calcSeqRef.current) return;
        setCalcError(err instanceof Error ? err.message : 'Unable to calculate chart.');
        setLiveAnnouncement(`Chart calculation failed for ${chart.displayName}.`);
      } finally {
        if (seq === calcSeqRef.current) {
          setCalcLoading(false);
        }
      }
    },
    [],
  );

  // Trigger calculation whenever activeChart, config, uncertainty, or retry nonce changes
  useEffect(() => {
    if (!activeChart) return;
    const effectiveUnc = activeChart.isBirthTimeUnknown
      ? 60
      : (uncertaintyOverride ?? activeChart.uncertaintyMinutes ?? 5);
    void runCalculation(activeChart, config, effectiveUnc, calcRetryNonce > 0);
  }, [activeChart, config, uncertaintyOverride, calcRetryNonce, runCalculation]);

  // Fetch live Swiss Ephemeris transit overlay (uses ref to avoid double-fetching on chart switch)
  useEffect(() => {
    if (!activeChart) return;
    const chartId = activeChart.id;
    let cancelled = false;
    const controller = new AbortController();

    if (liveTransitForChartIdRef.current !== chartId) {
      setLiveTransitOverlay(null);
    }

    async function loadLiveTransits() {
      setLiveTransitLoading(true);
      try {
        const res = await fetch('/api/ephemeris/transits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            birth: {
              birthDate: activeChart!.birthDate,
              birthTime: activeChart!.birthTime,
              latitude: activeChart!.latitude,
              longitude: activeChart!.longitude,
              placeName: activeChart!.placeName,
              uncertaintyMinutes: activeChart!.uncertaintyMinutes,
              manualIanaZone: activeChart!.manualIanaZone,
              manualUtcOffsetMinutes: activeChart!.manualUtcOffsetMinutes,
              isBirthTimeUnknown: activeChart!.isBirthTimeUnknown,
              unknownTimeReference: activeChart!.unknownTimeReference,
            },
            config,
            ...(config.kpAyanamsaVariant ? { kpAyanamsaVariant: config.kpAyanamsaVariant } : {}),
            transitDate: asOfDateIso,
            transitTime: asOfTimeStr,
            observerTimezone,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as TransitOverlayResult;
        if (!cancelled) {
          liveTransitForChartIdRef.current = chartId;
          setLiveTransitOverlay(data);
          setLiveTransitForChartId(chartId);
        }
      } catch {
        // Non-blocking enrichment
      } finally {
        if (!cancelled) setLiveTransitLoading(false);
      }
    }

    void loadLiveTransits();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeChart, config, asOfDateIso, asOfTimeStr, observerTimezone]);

  const activeVarshaYear = Number(asOfDateIso.slice(0, 4));
  const activeTithiPraveshaKey = activeChart
    ? `${activeChart.id}:${activeChart.birthDate}:${activeChart.birthTime}:${activeChart.latitude}:${activeChart.longitude}:${activeVarshaYear}:${config.ayanamsa}:${config.houseSystem}:${config.nodeMode}`
    : '';

  useEffect(() => {
    if (!activeChart || !Number.isFinite(activeVarshaYear)) return;
    const birthYear = Number(activeChart.birthDate.slice(0, 4));
    if (
      !Number.isFinite(birthYear) ||
      activeVarshaYear < birthYear ||
      activeVarshaYear > birthYear + 150
    ) {
      return;
    }
    const cached = tithiPraveshaCacheRef.current.get(activeTithiPraveshaKey);
    if (cached) {
      setTithiPraveshaState({ key: activeTithiPraveshaKey, data: cached });
      return;
    }
    const controller = new AbortController();
    fetch('/api/ephemeris/tajika', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        birth: {
          birthDate: activeChart.birthDate,
          birthTime: activeChart.birthTime,
          latitude: activeChart.latitude,
          longitude: activeChart.longitude,
          placeName: activeChart.placeName,
          uncertaintyMinutes: activeChart.uncertaintyMinutes,
          manualIanaZone: activeChart.manualIanaZone,
        },
        config,
        varshaYear: activeVarshaYear,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (controller.signal.aborted) return;
        const tp = (json?.tithiPravesha ?? null) as TithiPraveshaResult | null;
        if (tp) {
          tithiPraveshaCacheRef.current.set(activeTithiPraveshaKey, tp);
          setTithiPraveshaState({ key: activeTithiPraveshaKey, data: tp });
        }
      })
      .catch(() => {
        // Non-blocking optional annual cross-check
      });
    return () => controller.abort();
  }, [activeChart, activeVarshaYear, activeTithiPraveshaKey, config]);

  const activeTithiPravesha =
    tithiPraveshaState.key === activeTithiPraveshaKey ? tithiPraveshaState.data : null;

  const isStaleChart = Boolean(activeChart && calcForChartId && calcForChartId !== activeChart.id);
  const matchingCalcResult = isStaleChart ? null : calcResult;
  const matchingTransitOverlay =
    activeChart && liveTransitForChartId === activeChart.id ? liveTransitOverlay : null;

  return {
    calcResult,
    matchingCalcResult,
    calcLoading,
    calcError,
    setCalcRetryNonce,
    liveAnnouncement,
    matchingTransitOverlay,
    liveTransitLoading,
    activeTithiPravesha,
  };
}
