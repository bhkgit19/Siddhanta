import React, { useEffect, useMemo, useState } from 'react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  CompatibilityResult,
  DailyTimingResult,
  TransitOverlayResult,
} from '../shared/types';
import { SIGNS } from '../engine/parashari';
import { SEVEN_PLANETS } from '../engine/vargas';
import { computeCompatibility } from '../engine/compatibility';
import { localTodayIso } from '../utils/dateTime';
import { AshtakavargaPredictionPanel } from './AshtakavargaPredictionPanel';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  type AnalysisSubTab,
  type AvInnerTabId,
} from '../utils/urlRouting';
import { handleRovingTabKeyDown } from '../utils/tabA11y';
import { interceptNavClick } from '../utils/anchorNav';
import { useExperienceMode } from '../utils/experienceMode';
import { HOUSE_LIFE_TOPICS, PLANET_PLAIN_ROLES } from '../utils/parashariSimpleLabels';

interface AnalysisHubProps {
  activeChart: ChartProfilePlaintext;
  allCharts: ChartProfilePlaintext[];
  config: CalculationConfig;
  calcResult: CalculationResult;
  asOfDateIso?: string;
  subTab?: AnalysisSubTab;
  onSubTabChange?: (next: AnalysisSubTab) => void;
  avInnerTab?: AvInnerTabId;
  onAvInnerTabChange?: (next: AvInnerTabId, sectionId?: string | null) => void;
  focusSectionId?: string | null;
  /** 'ashtakavarga' renders Ashtakavarga directly (top-level tab); 'strength' renders Shadbala/Yogas/Compatibility/Daily */
  mode?: 'all' | 'ashtakavarga' | 'strength';
}

export const AnalysisHub: React.FC<AnalysisHubProps> = ({
  activeChart,
  allCharts,
  config,
  calcResult,
  asOfDateIso,
  subTab: controlledSubTab,
  onSubTabChange,
  avInnerTab,
  onAvInnerTabChange,
  focusSectionId,
  mode = 'all',
}) => {
  const { isPro, setMode: setExperienceMode } = useExperienceMode();
  const [localSubTab, setLocalSubTab] = useState<AnalysisSubTab>(
    mode === 'strength' ? 'shadbala' : 'ashtakavarga',
  );
  const rawSubTab = controlledSubTab ?? localSubTab;
  const subTab: AnalysisSubTab =
    mode === 'ashtakavarga'
      ? 'ashtakavarga'
      : mode === 'strength' && rawSubTab === 'ashtakavarga'
        ? 'shadbala'
        : rawSubTab;
  const setSubTab = (next: AnalysisSubTab) => {
    if (onSubTabChange) onSubTabChange(next);
    else setLocalSubTab(next);
  };

  // --- Transit Overlay state ---
  const [transitDate, setTransitDate] = useState<string>(
    () => asOfDateIso ?? localTodayIso(),
  );
  const [transitTime, setTransitTime] = useState<string>('12:00');
  const [transitData, setTransitData] = useState<TransitOverlayResult | null>(null);
  const [transitLoading, setTransitLoading] = useState<boolean>(false);
  const [transitError, setTransitError] = useState<string | null>(null);

  // --- Yoga filter state ---
  const [yogaCategory, setYogaCategory] = useState<string>('All');

  // --- Compatibility state ---
  const defaultPartnerId = useMemo(
    () => allCharts.find((c) => c.id !== activeChart.id)?.id ?? activeChart.id,
    [allCharts, activeChart.id],
  );
  const [partnerChartId, setPartnerChartId] = useState<string>(defaultPartnerId);
  const [partnerCalc, setPartnerCalc] = useState<CalculationResult | null>(null);
  const [partnerLoading, setPartnerLoading] = useState<boolean>(false);
  const [partnerError, setPartnerError] = useState<string | null>(null);

  // --- Daily Timing state ---
  const [dailyDate, setDailyDate] = useState<string>(
    () => asOfDateIso ?? localTodayIso(),
  );
  const [dailyTime, setDailyTime] = useState<string>('09:30');
  const [dailyData, setDailyData] = useState<DailyTimingResult | null>(null);
  const [dailyLoading, setDailyLoading] = useState<boolean>(false);
  const [dailyError, setDailyError] = useState<string | null>(null);
  const [dailyTableView, setDailyTableView] = useState<'chaughadia' | 'horas'>('chaughadia');

  useEffect(() => {
    if (asOfDateIso) {
      setTransitDate(asOfDateIso);
      setDailyDate(asOfDateIso);
    }
  }, [asOfDateIso]);

  // Fetch Transit Overlay whenever Ashtakavarga sub-tab is active
  useEffect(() => {
    if (subTab !== 'ashtakavarga') return;
    let cancelled = false;
    async function loadTransit() {
      setTransitLoading(true);
      setTransitError(null);
      try {
        const res = await fetch('/api/ephemeris/transits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
            transitDate,
            transitTime: transitTime.length === 5 ? `${transitTime}:00` : transitTime,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to compute transit overlay.');
        if (!cancelled) setTransitData(data as TransitOverlayResult);
      } catch (err) {
        if (!cancelled) {
          setTransitError(err instanceof Error ? err.message : 'Unable to compute transits.');
        }
      } finally {
        if (!cancelled) setTransitLoading(false);
      }
    }
    void loadTransit();
    return () => {
      cancelled = true;
    };
  }, [subTab, activeChart, config, transitDate, transitTime]);

  // Fetch Partner Chart calculation when Compatibility sub-tab is active
  useEffect(() => {
    if (subTab !== 'compatibility') return;
    const partner = allCharts.find((c) => c.id === partnerChartId) ?? allCharts[0];
    if (!partner) return;
    if (partner.id === activeChart.id) {
      setPartnerCalc(calcResult);
      return;
    }
    let cancelled = false;
    async function loadPartner() {
      setPartnerLoading(true);
      setPartnerError(null);
      try {
        const res = await fetch('/api/ephemeris/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            birth: {
              birthDate: partner.birthDate,
              birthTime: partner.birthTime,
              latitude: partner.latitude,
              longitude: partner.longitude,
              placeName: partner.placeName,
              uncertaintyMinutes: partner.uncertaintyMinutes,
              manualIanaZone: partner.manualIanaZone,
            },
            config,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to calculate comparison chart.');
        if (!cancelled) setPartnerCalc(data as CalculationResult);
      } catch (err) {
        if (!cancelled) {
          setPartnerError(err instanceof Error ? err.message : 'Partner calculation failed.');
        }
      } finally {
        if (!cancelled) setPartnerLoading(false);
      }
    }
    void loadPartner();
    return () => {
      cancelled = true;
    };
  }, [subTab, partnerChartId, allCharts, activeChart.id, calcResult, config]);

  // Fetch Daily Timing when Daily Timing sub-tab is active
  useEffect(() => {
    if (subTab !== 'daily') return;
    const natalMoon = calcResult.planets.find((p) => p.id === 'Moon');
    if (!natalMoon) return;
    const natalMoonLon = natalMoon.longitude;
    let cancelled = false;
    async function loadDaily() {
      setDailyLoading(true);
      setDailyError(null);
      try {
        const res = await fetch('/api/ephemeris/daily-timing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: dailyDate,
            time: dailyTime.length === 5 ? `${dailyTime}:00` : dailyTime,
            latitude: activeChart.latitude,
            longitude: activeChart.longitude,
            placeName: activeChart.placeName,
            ayanamsa: config.ayanamsa,
            natalMoonLon,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to calculate daily timing.');
        if (!cancelled) setDailyData(data as DailyTimingResult);
      } catch (err) {
        if (!cancelled) {
          setDailyError(err instanceof Error ? err.message : 'Daily timing calculation failed.');
        }
      } finally {
        if (!cancelled) setDailyLoading(false);
      }
    }
    void loadDaily();
    return () => {
      cancelled = true;
    };
  }, [subTab, dailyDate, dailyTime, activeChart, config.ayanamsa, calcResult]);

  const compatibilityResult: CompatibilityResult | null = useMemo(() => {
    if (!partnerCalc) return null;
    const partner = allCharts.find((c) => c.id === partnerChartId) ?? activeChart;
    return computeCompatibility(
      {
        name: activeChart.displayName,
        lagnaSignIndex: calcResult.ascendant.signIndex,
        planets: calcResult.planets,
      },
      {
        name: partner.displayName,
        lagnaSignIndex: partnerCalc.ascendant.signIndex,
        planets: partnerCalc.planets,
      },
    );
  }, [partnerCalc, allCharts, partnerChartId, activeChart, calcResult]);

  const yogaCategories = useMemo(() => {
    const cats = new Set(calcResult.phase2.yogas.map((y) => y.category));
    return ['All', ...Array.from(cats)];
  }, [calcResult.phase2.yogas]);

  const filteredYogas = useMemo(() => {
    if (yogaCategory === 'All') return calcResult.phase2.yogas;
    return calcResult.phase2.yogas.filter((y) => y.category === yogaCategory);
  }, [calcResult.phase2.yogas, yogaCategory]);

  const allSubTabs: Array<{ id: AnalysisSubTab; label: string }> = [
    { id: 'ashtakavarga', label: 'Ashtakavarga & Transits' },
    { id: 'shadbala', label: 'Shadbala & Vimshopaka' },
    { id: 'yogas', label: `Yogas (${calcResult.phase2.yogas.length})` },
    { id: 'compatibility', label: 'Compatibility' },
    { id: 'daily', label: 'Daily Timing' },
  ];
  const subTabs = mode === 'strength' ? allSubTabs.filter((t) => t.id !== 'ashtakavarga') : allSubTabs;

  const { ashtakavarga, shadbala, bhavaBala, vimshopaka } = calcResult.phase2;

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar (hidden when promoted Ashtakavarga renders directly at top level) */}
      {mode !== 'ashtakavarga' && (
      <div
        role="tablist"
        aria-label="Parashari analysis modules"
        onKeyDown={handleRovingTabKeyDown}
        className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]"
      >
        {subTabs.map((t) => {
          const active = subTab === t.id;
          return (
            <a
              key={t.id}
              id={`analysis-tab-${t.id}`}
              href={formatRouteHash({
                ...DEFAULT_ROUTE,
                destination: 'chart',
                chartSubTab: t.id === 'ashtakavarga' ? 'ashtakavarga' : 'analysis',
                analysisSubTab: t.id,
                chartId: activeChart.id,
              })}
              role="tab"
              aria-selected={active}
              aria-controls={`analysis-panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={(e) => interceptNavClick(e, () => setSubTab(t.id))}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </a>
          );
        })}
      </div>
      )}

      <div
        role="tabpanel"
        id={`analysis-panel-${subTab}`}
        aria-labelledby={`analysis-tab-${subTab}`}
        tabIndex={0}
        className="focus:outline-none space-y-6"
      >
      {/* 1. ASHTAKAVARGA & LIVE TRANSIT OVERLAY */}
      {subTab === 'ashtakavarga' && !isPro && (() => {
        const lagnaIdx = calcResult.ascendant.signIndex;
        const lifeAreas = Array.from({ length: 12 }, (_, idx) => {
          const house = idx + 1;
          const signIdx = (lagnaIdx + idx) % 12;
          const score = ashtakavarga.sarva.signs[signIdx] ?? 28;
          const band = score >= 30 ? 'Strong' : score >= 25 ? 'Balanced' : 'Lighter';
          const barClass =
            score >= 30
              ? 'bg-[#16A34A]'
              : score >= 25
                ? 'bg-[#6EE7B7]'
                : 'bg-[var(--tone-warning)]';
          const textClass =
            score >= 30
              ? 'text-[#16A34A]'
              : score >= 25
                ? 'text-[#6EE7B7]'
                : 'text-[var(--tone-warning)]';
          const cardBg =
            score >= 30
              ? 'bg-[#15803D]/20 border-[#15803D]/60'
              : score >= 25
                ? 'bg-[#6EE7B7]/15 border-[#6EE7B7]/45'
                : 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)]';
          return {
            house,
            label: HOUSE_LIFE_TOPICS[house] ?? `Life Area ${house}`,
            score,
            band,
            barClass,
            textClass,
            cardBg,
          };
        });
        const rankedAreas = [...lifeAreas].sort((a, b) => b.score - a.score);
        const topArea = rankedAreas[0];
        const secondArea = rankedAreas[1];
        const lighterArea = rankedAreas[rankedAreas.length - 1];
        const maxScore = Math.max(38, ...lifeAreas.map((a) => a.score));

        return (
          <div className="space-y-6">
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    Life-Area Support Map
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Where life tends to flow more easily versus where patience and steady planning pay off.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                    Strong
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#6EE7B7]" aria-hidden="true" />
                    Balanced
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[var(--tone-warning)]" aria-hidden="true" />
                    Lighter
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#15803D]/20 border border-[#15803D]/60 p-4 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#16A34A]">
                    Strongest Area
                  </div>
                  <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {topArea.label}
                  </div>
                  <p className="text-xs text-[var(--text-body)]">
                    Natural tailwinds help efforts here gain traction more easily.
                  </p>
                </div>
                <div className="rounded-xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/45 p-4 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                    Secondary Strength
                  </div>
                  <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {secondArea.label}
                  </div>
                  <p className="text-xs text-[var(--text-body)]">
                    Consistent effort pays off reliably in this area of life.
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-4 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                    Pace Yourself Here
                  </div>
                  <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {lighterArea.label}
                  </div>
                  <p className="text-xs text-[var(--text-body)]">
                    Give yourself extra buffer, planning, and patience rather than rushing.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {lifeAreas.map((area) => (
                  <div
                    key={area.house}
                    className={`rounded-xl border p-3.5 space-y-2 ${area.cardBg}`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {area.label}
                      </span>
                      <span className={`font-medium shrink-0 ${area.textClass}`}>
                        {area.band}
                      </span>
                    </div>
                    <div
                      className="h-2 w-full rounded-full bg-[var(--bg-surface)]/80 overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 sav-bar-rise ${area.barClass}`}
                        style={{ width: `${Math.min(100, Math.round((area.score / maxScore) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-muted)]">
                BAV 7-planet grids, Kakshya transits, Shodhana reductions, Sodhya Pinda, and deep Ashtakavarga techniques are available in <strong className="text-[var(--text-primary)]">Pro</strong> mode.
              </span>
              <button
                type="button"
                onClick={() => setExperienceMode('pro')}
                className="px-3.5 py-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer shrink-0"
              >
                Switch to Pro
              </button>
            </div>
          </div>
        );
      })()}

      {subTab === 'ashtakavarga' && isPro && (
        <div className="space-y-6">
          <AshtakavargaPredictionPanel
            calcResult={calcResult}
            transitOverlay={transitData}
            transitLoading={transitLoading}
            asOfDateIso={transitDate}
            transitDate={transitDate}
            transitTime={transitTime}
            onTransitDateChange={setTransitDate}
            onTransitTimeChange={setTransitTime}
            activeChart={activeChart}
            config={config}
            activeInnerTab={avInnerTab}
            onInnerTabChange={onAvInnerTabChange}
            focusSectionId={focusSectionId}
            coreTablesSlot={
              <div className="space-y-6">
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Bhinna &amp; Sarva Ashtakavarga
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{ashtakavarga.citation}</p>
              </div>
              <div className="font-mono tabular-nums text-xs text-[var(--text-primary)]">
                SAV Grand Total:{' '}
                <span className="font-semibold text-[var(--accent-primary)]">{ashtakavarga.sarva.total}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-4 sticky left-0 z-10 bg-[var(--bg-subtle)]">Planet</th>
                    {SIGNS.map((s) => {
                      const hNum = ((s.index - calcResult.ascendant.signIndex + 12) % 12) + 1;
                      return (
                        <th key={s.index} className="py-2 px-2 text-center font-mono">
                          <div className="text-[var(--text-primary)]">{s.short}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">H{hNum}</div>
                        </th>
                      );
                    })}
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
                  {SEVEN_PLANETS.map((pid) => {
                    const row = ashtakavarga.bhinna[pid];
                    return (
                      <tr key={pid} className="hover:bg-[var(--bg-elevated)]">
                        <td className="py-2 px-4 font-sans font-medium text-[var(--text-primary)] sticky left-0 z-10 bg-[var(--bg-surface)]">
                          {pid}
                        </td>
                        {row.signs.map((val, sIdx) => (
                          <td
                            key={sIdx}
                            title={`${pid} in ${SIGNS[sIdx].english}: ${val}/8${val >= 5 ? ' (Strong)' : val <= 2 ? ' (Weak)' : ''}`}
                            className={`py-2 px-2 text-center whitespace-nowrap ${
                              val >= 5
                                ? 'text-[#16A34A] font-semibold'
                                : val <= 2
                                  ? 'text-[var(--tone-warning)]'
                                  : 'text-[#6EE7B7]'
                            }`}
                          >
                            {val}
                            {val >= 5 ? (
                              <span className="sr-only"> strong</span>
                            ) : val <= 2 ? (
                              <span className="sr-only"> weak</span>
                            ) : null}
                            {val >= 5 ? (
                              <span className="text-[8px] ml-0.5 align-super opacity-80" aria-hidden="true">▲</span>
                            ) : val <= 2 ? (
                              <span className="text-[8px] ml-0.5 align-sub opacity-80" aria-hidden="true">▼</span>
                            ) : null}
                          </td>
                        ))}
                        <td className="py-2 px-3 text-right font-semibold text-[var(--text-muted)]">
                          {row.total}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[var(--tone-danger-bg)] border-t-2 border-[var(--border-subtle)] font-semibold">
                    <td className="py-2.5 px-4 font-sans text-[var(--text-primary)] sticky left-0 z-10 bg-[var(--bg-subtle)]">
                      Sarva (SAV)
                    </td>
                    {ashtakavarga.sarva.signs.map((val, sIdx) => (
                      <td
                        key={sIdx}
                        title={`SAV ${SIGNS[sIdx].english}: ${val}${val >= 30 ? ' (Excellent)' : val < 25 ? ' (Lean)' : ' (Middling)'}`}
                        className={`py-2.5 px-2 text-center whitespace-nowrap ${
                          val >= 30
                            ? 'text-[#16A34A]'
                            : val < 25
                              ? 'text-[var(--tone-warning)]'
                              : 'text-[#6EE7B7]'
                        }`}
                      >
                        {val}
                        {val >= 30 ? (
                          <span className="text-[8px] ml-0.5 align-super opacity-80" aria-hidden="true">▲</span>
                        ) : val < 25 ? (
                          <span className="text-[8px] ml-0.5 align-sub opacity-80" aria-hidden="true">▼</span>
                        ) : null}
                      </td>
                    ))}
                    <td className="py-2.5 px-3 text-right text-[var(--tone-danger)]">
                      {ashtakavarga.sarva.total}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="px-5 py-2.5 border-t border-[var(--border-faint)] text-[11px] text-[var(--text-muted)]">
              Classical SAV benchmarks: ≥30 bindus (▲) strong; 25–29 moderate; &lt;25 (▼) lean. BAV ≥5 strong (▲); ≤2 weak (▼). Raw SAV preserves the classical 337-bindu invariant.
            </div>
          </section>

          {/* Sodhita Ashtakavarga & Pinda Sadhana */}
          {ashtakavarga.sodhita && (
            <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    Sodhita Ashtakavarga &amp; Pinda Sadhana
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {ashtakavarga.sodhita.citation} · Trikona + Ekadhipatya Shodhana removes classical redundancies to isolate true transit efficacy.
                  </p>
                </div>
                <div className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                  Reduced SAV Total:{' '}
                  <strong className="text-[var(--accent-primary)]">
                    {ashtakavarga.sodhita.sodhitaSarva.total}
                  </strong>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">Reduced Series</th>
                      {SIGNS.map((s) => {
                        const hNum = ((s.index - calcResult.ascendant.signIndex + 12) % 12) + 1;
                        return (
                          <th key={s.index} className="py-2 px-2 text-center font-mono">
                            <div className="text-[var(--text-primary)]">{s.short}</div>
                            <div className="text-[10px] text-[var(--text-muted)]">H{hNum}</div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
                    <tr className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2 px-4 font-sans font-medium text-[var(--text-primary)] whitespace-nowrap">
                        Sodhita SAV
                      </td>
                      {ashtakavarga.sodhita.sodhitaSarva.signs.map((val, sIdx) => (
                        <td
                          key={sIdx}
                          className={`py-2 px-2 text-center ${
                            val >= 14
                              ? 'text-[var(--tone-positive)] font-semibold'
                              : val <= 6
                                ? 'text-[var(--tone-danger)]'
                                : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                    <tr className="hover:bg-[var(--bg-elevated)] bg-[var(--bg-subtle)]/40">
                      <td className="py-2 px-4 font-sans font-medium text-[var(--text-primary)] whitespace-nowrap">
                        Transit Efficacy (0–100)
                      </td>
                      {ashtakavarga.sodhita.transitEfficacyBySign.map((val, sIdx) => (
                        <td
                          key={sIdx}
                          className={`py-2 px-2 text-center font-semibold ${
                            val >= 65
                              ? 'text-[var(--tone-positive)]'
                              : val < 40
                                ? 'text-[var(--tone-warning)]'
                                : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto border-t border-[var(--border-subtle)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 px-4">Graha</th>
                      <th className="py-2 px-3 text-right">Raw Total</th>
                      <th className="py-2 px-3 text-right">After Trikona</th>
                      <th className="py-2 px-3 text-right">After Ekadhipatya</th>
                      <th className="py-2 px-3 text-right">Rashi Pinda</th>
                      <th className="py-2 px-3 text-right">Graha Pinda</th>
                      <th className="py-2 px-4 text-right">Sodhya Pinda</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
                    {SEVEN_PLANETS.map((pid) => {
                      const p = ashtakavarga.sodhita!.pindaByPlanet[pid];
                      const rawTotal = ashtakavarga.bhinna[pid].total;
                      const afterTrikona = ashtakavarga.sodhita!.trikonaBhinna[pid].total;
                      const afterEkadhipatya = ashtakavarga.sodhita!.ekadhipatyaBhinna[pid].total;
                      return (
                        <tr key={pid} className="hover:bg-[var(--bg-elevated)]">
                          <td className="py-2 px-4 font-sans font-semibold text-[var(--text-primary)]">
                            {pid}
                          </td>
                          <td className="py-2 px-3 text-right text-[var(--text-muted)]">
                            {rawTotal}
                          </td>
                          <td className="py-2 px-3 text-right text-[var(--text-primary)]">
                            {afterTrikona}
                          </td>
                          <td className="py-2 px-3 text-right text-[var(--text-primary)]">
                            {afterEkadhipatya}
                          </td>
                          <td className="py-2 px-3 text-right text-[var(--text-primary)]">
                            {p.rashiPinda}
                          </td>
                          <td className="py-2 px-3 text-right text-[var(--text-primary)]">
                            {p.grahaPinda}
                          </td>
                          <td className="py-2 px-4 text-right font-semibold text-[var(--accent-primary)]">
                            {p.sodhyaPinda}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Transit Gochara & Ashtakavarga Overlay */}
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Live Transit (Gochara) &amp; Kakshya Overlay
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Swiss Ephemeris sidereal transits scored against natal BAV, SAV, Kakshya bindus, and Phaladeepika Vedha.
                </p>
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                To change date or time, use the sticky Transit Snapshot toolbar above.
              </div>
            </div>

            {transitError && (
              <div className="p-4 text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)]">{transitError}</div>
            )}
            {transitLoading && !transitData && (
              <div className="p-5 text-xs text-[var(--text-muted)]">Computing Swiss Ephemeris transits...</div>
            )}
            {transitData && (
              <>
                {/* Mobile Stacked Cards (< md) */}
                <div className="md:hidden divide-y divide-[var(--border-faint)]">
                  {transitData.planets.map((tp) => (
                    <article key={`tm-${tp.id}`} className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">{tp.id}</span>
                          {tp.isRetrograde ? (
                            <span className="ml-1 font-mono text-[var(--tone-danger)]">®</span>
                          ) : null}
                          <div className="font-mono text-[11px] text-[var(--text-muted)]">
                            {tp.signName} {tp.degreeFormatted} · {tp.nakshatraName} P{tp.pada}
                          </div>
                        </div>
                        <span
                          className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                            tp.gocharaVerdict === 'Favorable'
                              ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)]'
                              : tp.gocharaVerdict === 'Challenging'
                                ? 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger)]'
                                : 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]'
                          }`}
                        >
                          {tp.gocharaVerdict}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-[var(--text-body)]">
                        Lagna H{tp.houseFromLagna} · Moon H{tp.houseFromMoon} · BAV{' '}
                        {tp.bavBindus !== null ? `${tp.bavBindus}/8` : '—'} · SAV {tp.savBindus} ·{' '}
                        {tp.kakshyaLord}
                        {tp.kakshyaBinduPresent !== null
                          ? tp.kakshyaBinduPresent
                            ? ' (+1)'
                            : ' (0)'
                          : ''}
                      </div>
                      {tp.vedhaNote && (
                        <div className="text-[11px] text-[var(--tone-warning)]">{tp.vedhaNote}</div>
                      )}
                    </article>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">Transit Graha</th>
                      <th className="py-2.5 px-3">Sidereal Position</th>
                      <th className="py-2.5 px-2 text-center">From Lagna</th>
                      <th className="py-2.5 px-2 text-center">From Moon</th>
                      <th className="py-2.5 px-2 text-center">BAV / SAV</th>
                      <th className="py-2.5 px-3">Kakshya Lord</th>
                      <th className="py-2.5 px-4">Gochara &amp; Vedha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {transitData.planets.map((tp) => (
                      <tr key={tp.id} className="hover:bg-[var(--bg-elevated)]">
                        <td className="py-2.5 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {tp.id}
                          {tp.isRetrograde ? (
                            <span
                              className="ml-1 font-mono text-[var(--tone-danger)]"
                              title={
                                tp.id === 'Rahu' || tp.id === 'Ketu'
                                  ? `${config.nodeMode === 'true' ? 'True' : 'Mean'} Node (Retrograde)`
                                  : 'Retrograde'
                              }
                            >
                              ®
                            </span>
                          ) : (tp.id === 'Rahu' || tp.id === 'Ketu') && config.nodeMode === 'true' ? (
                            <span
                              className="ml-1 font-mono text-[10px] text-[var(--tone-positive)]"
                              title="True Node (Direct)"
                            >
                              (D)
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          {tp.signName} {tp.degreeFormatted}
                          <div className="text-[10px] font-sans text-[var(--text-muted)]">
                            {tp.nakshatraName} P{tp.pada}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums text-[var(--text-primary)]">
                          H{tp.houseFromLagna}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
                          H{tp.houseFromMoon}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums text-[var(--text-primary)]">
                          {tp.bavBindus !== null ? `${tp.bavBindus}/8` : '—'} · {tp.savBindus}
                        </td>
                        <td className="py-2.5 px-3 text-[var(--text-primary)]">
                          {tp.kakshyaLord}
                          {tp.kakshyaBinduPresent !== null && (
                            <span
                              className={`ml-1.5 font-mono text-[11px] ${
                                tp.kakshyaBinduPresent ? 'text-[var(--tone-positive)]' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {tp.kakshyaBinduPresent ? '(Bindu +1)' : '(0)'}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`font-medium ${
                              tp.gocharaVerdict === 'Favorable'
                                ? 'text-[var(--tone-positive)]'
                                : tp.gocharaVerdict === 'Challenging'
                                  ? 'text-[var(--tone-danger)]'
                                  : 'text-[var(--tone-warning)]'
                            }`}
                          >
                            {tp.gocharaVerdict}
                          </span>
                          {tp.vedhaNote && (
                            <div className="text-[11px] text-[var(--tone-warning)]">{tp.vedhaNote}</div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </section>
              </div>
            }
          />
        </div>
      )}

      {/* 2. SHADBALA & VIMSHOPAKA BALA */}
      {subTab === 'shadbala' && !isPro && (() => {
        const rankedShadbala = [...shadbala].sort((a, b) => a.rank - b.rank);
        const strongest = rankedShadbala[0];
        const lightest = rankedShadbala[rankedShadbala.length - 1];
        const maxRatio = Math.max(1.5, ...rankedShadbala.map((r) => r.ratio));
        const sortedHouses = bhavaBala
          ? [...bhavaBala].sort((a, b) => a.rank - b.rank)
          : [];
        const topHouses = sortedHouses.slice(0, 3);
        const quietHouses = sortedHouses.slice(-2).reverse();
        return (
          <div className="space-y-6">
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Planetary Strength Overview
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  A visual snapshot of which energies flow effortlessly for you and which benefit from extra care.
                </p>
              </div>

              {strongest && lightest && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#15803D]/20 border border-[#15803D]/60 p-4 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#16A34A]">
                      Strongest Support
                    </div>
                    <div className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {strongest.planet}
                    </div>
                    <p className="text-xs text-[var(--text-body)]">
                      {PLANET_PLAIN_ROLES[strongest.planet]} comes naturally and backs your key efforts.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-4 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                      Needs Gentle Care
                    </div>
                    <div className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {lightest.planet}
                    </div>
                    <p className="text-xs text-[var(--text-body)]">
                      {PLANET_PLAIN_ROLES[lightest.planet]} works best with patience, steady habits, and buffers.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-3 pt-1">
                {rankedShadbala.map((r) => {
                  const pct = Math.min(100, Math.round((r.ratio / maxRatio) * 100));
                  const bandLabel = r.ratio >= 1.25 ? 'Strong' : r.meetsMinimum ? 'Solid' : 'Needs Support';
                  const barTone = r.ratio >= 1.25
                    ? 'bg-[#16A34A]'
                    : r.meetsMinimum
                      ? 'bg-[#6EE7B7]'
                      : 'bg-[var(--tone-warning)]';
                  const textTone = r.ratio >= 1.25
                    ? 'text-[#16A34A]'
                    : r.meetsMinimum
                      ? 'text-[#6EE7B7]'
                      : 'text-[var(--tone-warning)]';
                  return (
                    <div key={r.planet} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)]">{r.planet}</span>
                          <span className="text-[var(--text-muted)] ml-2">{PLANET_PLAIN_ROLES[r.planet]}</span>
                        </div>
                        <span className={`font-medium shrink-0 ${textTone}`}>{bandLabel}</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden" aria-hidden="true">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barTone}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {sortedHouses.length > 0 && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    Your Strongest &amp; Quieter Life Areas
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Ranked by overall natal backing across the twelve areas of life.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#16A34A]">
                      Most Supported
                    </div>
                    <ul className="space-y-1.5 text-sm text-[var(--text-primary)]">
                      {topHouses.map((h) => (
                        <li key={h.house} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] shrink-0" aria-hidden="true" />
                          <span>{HOUSE_LIFE_TOPICS[h.house] ?? `Life Area ${h.house}`}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                      Call for Extra Patience
                    </div>
                    <ul className="space-y-1.5 text-sm text-[var(--text-primary)]">
                      {quietHouses.map((h) => (
                        <li key={h.house} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tone-warning)] shrink-0" aria-hidden="true" />
                          <span>{HOUSE_LIFE_TOPICS[h.house] ?? `Life Area ${h.house}`}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-muted)]">
                Full 6-fold Virupa breakdowns, Ishta/Kashta Phala, 12-house Bhava Bala, and Vimshopaka tables are available in <strong className="text-[var(--text-primary)]">Pro</strong> mode.
              </span>
              <button
                type="button"
                onClick={() => setExperienceMode('pro')}
                className="px-3.5 py-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer shrink-0"
              >
                Switch to Pro
              </button>
            </div>
          </div>
        );
      })()}

      {subTab === 'shadbala' && isPro && (
        <div className="space-y-6">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Shadbala — Six-Fold Planetary Strength
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  BPHS Ch. 27 · Components in Virupas (60 Virupas = 1 Rupa) compared against classical required minimums.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-4">Graha</th>
                    <th className="py-2.5 px-2 text-right">Sthana</th>
                    <th className="py-2.5 px-2 text-right">Dig</th>
                    <th className="py-2.5 px-2 text-right">Kala</th>
                    <th className="py-2.5 px-2 text-right">Cheshta</th>
                    <th className="py-2.5 px-2 text-right">Naisargika</th>
                    <th className="py-2.5 px-2 text-right">Drik</th>
                    <th className="py-2.5 px-3 text-right">Total (Rupas)</th>
                    <th className="py-2.5 px-3 text-right">Required</th>
                    <th className="py-2.5 px-3 text-right">Ratio</th>
                    <th className="py-2.5 px-3 text-right">Ishta / Kashta</th>
                    <th className="py-2.5 px-4 text-center">Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
                  {shadbala.map((r) => (
                    <tr key={r.planet} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2.5 px-4 font-sans font-semibold text-[var(--text-primary)]">
                        {r.planet}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-primary)]">{r.sthanaBala}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-primary)]">{r.digBala}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-primary)]">{r.kalaBala}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-primary)]">{r.cheshtaBala}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-muted)]">{r.naisargikaBala}</td>
                      <td
                        className={`py-2.5 px-2 text-right ${
                          r.drikBala >= 0 ? 'text-[var(--tone-positive)]' : 'text-[var(--tone-danger)]'
                        }`}
                      >
                        {r.drikBala >= 0 ? `+${r.drikBala}` : r.drikBala}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[var(--text-primary)]">
                        {r.totalRupas.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">
                        {r.requiredRupas.toFixed(1)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-semibold ${
                          r.ratio >= 1.25
                            ? 'text-[#16A34A]'
                            : r.meetsMinimum
                              ? 'text-[#6EE7B7]'
                              : 'text-[var(--tone-warning)]'
                        }`}
                      >
                        {r.ratio.toFixed(2)}×
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {typeof r.ishtaPhala === 'number' && typeof r.kashtaPhala === 'number' ? (
                          <span
                            className={
                              (r.netIshtaKashta ?? 0) >= 12
                                ? 'text-[var(--tone-positive)]'
                                : (r.netIshtaKashta ?? 0) <= -12
                                  ? 'text-[var(--tone-warning)]'
                                  : 'text-[var(--text-muted)]'
                            }
                            title={r.ishtaVerdict ?? undefined}
                          >
                            {r.ishtaPhala.toFixed(1)} / {r.kashtaPhala.toFixed(1)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center text-[var(--accent-primary)] font-semibold">
                        #{r.rank}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Bhava Bala (House Strength — BPHS Ch. 27) */}
          {bhavaBala && bhavaBala.length > 0 && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Bhava Bala — Twelve-House Strength (BPHS Ch. 27)
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Combines Bhavadhipati Bala (house lord Shadbala), Bhava Digbala (directional strength), and Bhava Drishti Bala (aspectual support).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">House</th>
                      <th className="py-2.5 px-3">Sign &amp; Lord</th>
                      <th className="py-2.5 px-2 text-right">Adhipati</th>
                      <th className="py-2.5 px-2 text-right">Digbala</th>
                      <th className="py-2.5 px-2 text-right">Drishti</th>
                      <th className="py-2.5 px-3 text-right">Total (Rupas)</th>
                      <th className="py-2.5 px-3 text-center">Rank</th>
                      <th className="py-2.5 px-4">Strength Band</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
                    {bhavaBala.map((b) => (
                      <tr key={b.house} className="hover:bg-[var(--bg-elevated)]">
                        <td className="py-2 px-4 font-semibold text-[var(--accent-primary)]">
                          H{b.house}
                        </td>
                        <td className="py-2 px-3 font-sans text-[var(--text-primary)] whitespace-nowrap">
                          {b.signName} · <span className="text-[var(--text-muted)]">{b.lord}</span>
                        </td>
                        <td className="py-2 px-2 text-right text-[var(--text-primary)]">
                          {b.bhavadhipatiBala.toFixed(1)}
                        </td>
                        <td className="py-2 px-2 text-right text-[var(--text-primary)]">
                          {b.bhavaDigbala.toFixed(1)}
                        </td>
                        <td
                          className={`py-2 px-2 text-right ${
                            b.bhavaDrishtiBala >= 0 ? 'text-[var(--tone-positive)]' : 'text-[var(--tone-danger)]'
                          }`}
                        >
                          {b.bhavaDrishtiBala >= 0
                            ? `+${b.bhavaDrishtiBala.toFixed(1)}`
                            : b.bhavaDrishtiBala.toFixed(1)}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-[var(--text-primary)]">
                          {b.totalRupas.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-center text-[var(--text-muted)]">#{b.rank}</td>
                        <td className="py-2 px-4 font-sans">
                          <span
                            className={`font-medium ${
                              b.strengthBand === 'Strong'
                                ? 'text-[#16A34A]'
                                : b.strengthBand === 'Weak'
                                  ? 'text-[var(--tone-warning)]'
                                  : 'text-[#6EE7B7]'
                            }`}
                          >
                            {b.strengthBand}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Vimshopaka Bala (Divisional Composite Strength / 20)
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                BPHS Ch. 6 · Weighted dignity scores across Shadvarga (6), Saptavarga (7), Dashavarga (10), and Shodashavarga (16).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-4">Graha</th>
                    <th className="py-2.5 px-3 text-right">Shadvarga (6)</th>
                    <th className="py-2.5 px-3 text-right">Saptavarga (7)</th>
                    <th className="py-2.5 px-3 text-right">Dashavarga (10)</th>
                    <th className="py-2.5 px-3 text-right">Shodashavarga (16)</th>
                    <th className="py-2.5 px-4">Classical Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
                  {vimshopaka.map((row) => (
                    <tr key={row.planet} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2.5 px-4 font-sans font-semibold text-[var(--text-primary)]">
                        {row.planet}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[var(--text-primary)]">{row.shadvarga.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right text-[var(--text-primary)]">{row.saptavarga.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right text-[var(--text-primary)]">{row.dashavarga.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[var(--accent-primary)]">
                        {row.shodashavarga.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 font-sans text-[var(--text-muted)]">{row.assessment}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* 3. CLASSICAL YOGAS */}
      {subTab === 'yogas' && !isPro && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Top Chart Highlights
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Key positive combinations and themes shaping your natural tendencies.
            </p>
          </div>
          {calcResult.phase2.yogas.length === 0 ? (
            <div className="text-sm text-[var(--text-muted)]">
              No standout highlights detected for this chart configuration.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {calcResult.phase2.yogas.slice(0, 6).map((y) => (
                <article
                  key={y.id}
                  className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {y.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)]">
                      {y.category}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-body)] leading-relaxed">
                    {y.effectSummary}
                  </p>
                </article>
              ))}
            </div>
          )}
          <div className="pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[var(--text-muted)]">
              Showing top {Math.min(6, calcResult.phase2.yogas.length)} of {calcResult.phase2.yogas.length} detected combinations. Switch to <strong className="text-[var(--text-primary)]">Pro</strong> mode for all rules, categories, and classical citations.
            </span>
            <button
              type="button"
              onClick={() => setExperienceMode('pro')}
              className="px-3.5 py-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer shrink-0"
            >
              Switch to Pro
            </button>
          </div>
        </section>
      )}

      {subTab === 'yogas' && isPro && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Detected Classical Yogas ({filteredYogas.length})
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Deterministic rule checks grounded in Brihat Parashara Hora Shastra and Phaladeepika — every rule cites its chapter.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span>Category</span>
              <select
                value={yogaCategory}
                onChange={(e) => setYogaCategory(e.target.value)}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
              >
                {yogaCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filteredYogas.length === 0 ? (
            <div className="p-6 text-sm text-[var(--text-muted)]">
              No yogas matched in this category for the current chart parameters.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-faint)]">
              {filteredYogas.map((y) => (
                <article key={y.id} className="p-5 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {y.name}
                    </h3>
                    <span className="text-xs font-mono text-[var(--accent-primary)]">
                      {y.category} · {y.citation}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)]">
                    <span className="font-semibold">Rule met:</span> {y.conditionSummary}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{y.effectSummary}</p>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] pt-0.5">
                    Grahas: {y.involvedPlanets.join(', ')} · Houses: H{y.housesInvolved.join(', H')} ·{' '}
                    <span className="text-[var(--tone-warning)]">{y.strengthNote}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. COMPATIBILITY (ASHTAKOOTA + DASHAKOOTA + KUJA DOSHA) */}
      {subTab === 'compatibility' && (
        <div className="space-y-6">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Synastry &amp; Lunar Compatibility (Ashtakoota &amp; Dashakoota)
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Compare the active chart against any saved or reference chart using North Indian 36-point Ashtakoota and South Indian 10-Porutham Dashakoota.
                </p>
              </div>
              <label className="block min-w-[240px]">
                <span className="text-xs text-[var(--text-muted)] block mb-1">Compare With Chart B</span>
                <select
                  value={partnerChartId}
                  onChange={(e) => setPartnerChartId(e.target.value)}
                  className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  {allCharts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName} ({c.birthDate})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {partnerError && (
              <div className="mt-4 p-3 text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)]">{partnerError}</div>
            )}
            {partnerLoading && (
              <div className="mt-4 text-xs text-[var(--text-muted)]">Calculating comparison chart...</div>
            )}

            {compatibilityResult && (
              <div className="mt-5 space-y-6">
                {/* Headline Scores */}
                <div className={`grid grid-cols-1 ${isPro ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4 border-b border-[var(--border-faint)] pb-5`}>
                  <div className="space-y-1.5">
                    <div className="text-xs text-[var(--text-muted)]">
                      {isPro ? 'Ashtakoota Score' : 'Overall Compatibility'}
                    </div>
                    <div className="font-mono tabular-nums text-2xl font-semibold text-[var(--accent-primary)] mt-0.5">
                      {compatibilityResult.ashtakootaTotal} / {compatibilityResult.ashtakootaMax}
                    </div>
                    <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden" aria-hidden="true">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          compatibilityResult.ashtakootaTotal >= 24
                            ? 'bg-[var(--tone-positive)]'
                            : compatibilityResult.ashtakootaTotal >= 18
                              ? 'bg-[var(--accent-primary)]'
                              : 'bg-[var(--tone-warning)]'
                        }`}
                        style={{ width: `${Math.round((compatibilityResult.ashtakootaTotal / Math.max(1, compatibilityResult.ashtakootaMax)) * 100)}%` }}
                      />
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-1">
                      {compatibilityResult.ashtakootaVerdict}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs text-[var(--text-muted)]">
                      {isPro ? 'South Indian Dashakoota' : 'Emotional & Life Alignment'}
                    </div>
                    <div className="font-mono tabular-nums text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
                      {compatibilityResult.dashakootaFavorableCount} / 10 Favorable
                    </div>
                    <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                        style={{ width: `${compatibilityResult.dashakootaFavorableCount * 10}%` }}
                      />
                    </div>
                    {isPro && (
                      <div className="text-xs text-[var(--text-muted)] mt-1">
                        Chart A Moon: {compatibilityResult.chartAMoon}
                        <br />
                        Chart B Moon: {compatibilityResult.chartBMoon}
                      </div>
                    )}
                  </div>
                  {isPro && (
                    <div>
                      <div className="text-xs text-[var(--text-muted)]">Kuja Dosha Assessment</div>
                      <div className="text-xs text-[var(--text-primary)] mt-1 space-y-1">
                        <div>
                          <span className="font-semibold">Chart A:</span> {compatibilityResult.kujaDoshaA.note}
                        </div>
                        <div>
                          <span className="font-semibold">Chart B:</span> {compatibilityResult.kujaDoshaB.note}
                        </div>
                        <div className="text-[var(--accent-primary)] font-medium">
                          {compatibilityResult.kujaDoshaBalanceNote}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {!isPro ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {(() => {
                        const ranked = [...compatibilityResult.ashtakootaRows].sort(
                          (a, b) => (b.obtainedPoints / Math.max(1, b.maxPoints)) - (a.obtainedPoints / Math.max(1, a.maxPoints)),
                        );
                        const best = ranked[0];
                        const watch = ranked[ranked.length - 1];
                        return (
                          <>
                            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-1">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                                Strongest Bond
                              </div>
                              <div className="text-sm font-semibold text-[var(--text-primary)]">
                                {best?.name ?? '—'}
                              </div>
                              <p className="text-xs text-[var(--text-muted)]">{best?.detail}</p>
                            </div>
                            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-1">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                                Worth Communicating On
                              </div>
                              <div className="text-sm font-semibold text-[var(--text-primary)]">
                                {watch?.name ?? '—'}
                              </div>
                              <p className="text-xs text-[var(--text-muted)]">{watch?.detail}</p>
                            </div>
                            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-1">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                                Energy Balance
                              </div>
                              <p className="text-xs text-[var(--text-body)] leading-relaxed">
                                {compatibilityResult.kujaDoshaBalanceNote}
                              </p>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-faint)] text-xs">
                      <span className="text-[var(--text-muted)]">
                        Full 8-Koota (36-point), 10-Porutham, and Kuja Dosha tables are available in <strong className="text-[var(--text-primary)]">Pro</strong> mode.
                      </span>
                      <button
                        type="button"
                        onClick={() => setExperienceMode('pro')}
                        className="px-3.5 py-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer shrink-0"
                      >
                        Switch to Pro
                      </button>
                    </div>
                  </div>
                ) : (
                /* Tables side by side */
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] mb-2">
                      Ashtakoota (36-Point Breakdown)
                    </h3>
                    <div className="overflow-x-auto border border-[var(--border-subtle)]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                            <th className="py-2 px-3">Koota</th>
                            <th className="py-2 px-3 text-right">Score</th>
                            <th className="py-2 px-3">Detail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-faint)]">
                          {compatibilityResult.ashtakootaRows.map((r) => (
                            <tr key={r.name}>
                              <td className="py-2 px-3 font-medium text-[var(--text-primary)]">{r.name}</td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[var(--accent-primary)]">
                                {r.obtainedPoints} / {r.maxPoints}
                              </td>
                              <td className="py-2 px-3 text-[var(--text-muted)]">{r.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] mb-2">
                      Dashakoota (10 Poruthams)
                    </h3>
                    <div className="overflow-x-auto border border-[var(--border-subtle)]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                            <th className="py-2 px-3">Porutham</th>
                            <th className="py-2 px-3">Verdict</th>
                            <th className="py-2 px-3">Detail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-faint)]">
                          {compatibilityResult.dashakootaRows.map((r) => (
                            <tr key={r.name}>
                              <td className="py-2 px-3 font-medium text-[var(--text-primary)]">{r.name}</td>
                              <td
                                className={`py-2 px-3 font-medium whitespace-nowrap ${
                                  r.verdict.startsWith('Uttama')
                                    ? 'text-[var(--tone-positive)]'
                                    : r.verdict.startsWith('Adhama')
                                      ? 'text-[var(--tone-danger)]'
                                      : 'text-[var(--tone-warning)]'
                                }`}
                              >
                                {r.verdict}
                              </td>
                              <td className="py-2 px-3 text-[var(--text-muted)]">{r.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 5. DAILY TIMING (PANCHANG, HORA, CHAUGHADIA, TARA BALA, CHANDRA BALA) */}
      {subTab === 'daily' && (
        <div className="space-y-6">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Daily Timing &amp; Panchang Almanac
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Panchang, Rahu Kalam, Planetary Hora, Chaughadia, plus personal Tara Bala &amp; Chandra Bala for {activeChart.displayName}.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2.5">
                <label className="block">
                  <span className="text-[11px] text-[var(--text-muted)] block">Date</span>
                  <input
                    type="date"
                    value={dailyDate}
                    onChange={(e) => setDailyDate(e.target.value)}
                    className="mt-0.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-mono text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-[var(--text-muted)] block">Local Time</span>
                  <input
                    type="time"
                    value={dailyTime}
                    onChange={(e) => setDailyTime(e.target.value)}
                    className="mt-0.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-mono text-[var(--text-primary)]"
                  />
                </label>
              </div>
            </div>

            {dailyError && (
              <div className="mt-4 p-3 text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)]">{dailyError}</div>
            )}
            {dailyLoading && !dailyData && (
              <div className="mt-4 text-xs text-[var(--text-muted)]">Computing Panchang &amp; daily muhurtas...</div>
            )}

            {dailyData && (
              <div className="mt-5 space-y-6">
                {/* 5 Limbs + Sun times */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pb-5 border-b border-[var(--border-faint)] text-xs">
                  <div>
                    <div className="text-[var(--text-muted)]">Vara (Weekday)</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5">{dailyData.vara.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Lord: {dailyData.vara.lord}</div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Tithi</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                      {dailyData.tithi.paksha} {dailyData.tithi.name}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      #{dailyData.tithi.number}/30 · {dailyData.tithi.percentElapsed}% elapsed
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Nakshatra</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                      {dailyData.nakshatra.name} P{dailyData.nakshatra.pada}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Lord: {dailyData.nakshatra.lord} · {dailyData.nakshatra.percentElapsed}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Nitya Yoga</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                      {dailyData.yoga.name} (#{dailyData.yoga.number})
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{dailyData.yoga.nature}</div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Karana</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5">{dailyData.karana.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{dailyData.karana.type}</div>
                  </div>
                </div>

                {/* Key Daily Windows + Tara/Chandra Bala */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-5 border-b border-[var(--border-faint)] text-xs">
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      Solar &amp; Muhurta Windows ({dailyData.placeName})
                    </h3>
                    <div className="font-mono tabular-nums space-y-1 text-[var(--text-primary)]">
                      <div>Sunrise / Sunset: {dailyData.sunriseLocal} / {dailyData.sunsetLocal}</div>
                      <div>Abhijit Muhurta: <span className="text-[var(--tone-positive)] font-semibold">{dailyData.abhijitMuhurta}</span></div>
                      <div>Rahu Kalam: <span className="text-[var(--tone-danger)]">{dailyData.rahuKalam}</span></div>
                      <div>Yamaganda: <span className="text-[var(--tone-warning)]">{dailyData.yamaganda}</span></div>
                      <div>Gulika Kalam: <span className="text-[var(--text-muted)]">{dailyData.gulikaKalam}</span></div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      Personal Tara Bala
                    </h3>
                    <div>
                      <span
                        className={`font-semibold ${
                          dailyData.taraBala.quality === 'Favorable'
                            ? 'text-[var(--tone-positive)]'
                            : dailyData.taraBala.quality === 'Unfavorable'
                              ? 'text-[var(--tone-danger)]'
                              : 'text-[var(--tone-warning)]'
                        }`}
                      >
                        Tara #{dailyData.taraBala.taraNumber}: {dailyData.taraBala.taraName} ({dailyData.taraBala.quality})
                      </span>
                    </div>
                    <div className="text-[var(--text-muted)]">
                      Natal {dailyData.taraBala.natalMoonNakshatra} → Transit {dailyData.taraBala.transitMoonNakshatra}
                    </div>
                    <p className="text-[var(--text-muted)] leading-relaxed">{dailyData.taraBala.note}</p>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      Personal Chandra Bala
                    </h3>
                    <div>
                      <span
                        className={`font-semibold ${
                          dailyData.chandraBala.quality === 'Favorable'
                            ? 'text-[var(--tone-positive)]'
                            : 'text-[var(--tone-danger)]'
                        }`}
                      >
                        H{dailyData.chandraBala.houseFromNatalMoon} from Natal Moon ({dailyData.chandraBala.quality})
                      </span>
                    </div>
                    <div className="text-[var(--text-muted)]">
                      Natal {dailyData.chandraBala.natalMoonSign} → Transit {dailyData.chandraBala.transitMoonSign}
                    </div>
                    <p className="text-[var(--text-muted)] leading-relaxed">{dailyData.chandraBala.note}</p>
                  </div>
                </div>

                {/* Toggleable Chaughadia & Planetary Hora Tables */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {dailyTableView === 'chaughadia'
                        ? 'Day & Night Chaughadia (16 Segments)'
                        : 'Planetary Horas (24 Unequal Hours)'}
                    </h3>
                    <div className="flex items-center gap-1 bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]">
                      <button
                        type="button"
                        onClick={() => setDailyTableView('chaughadia')}
                        className={`px-3 py-1 text-xs font-medium ${
                          dailyTableView === 'chaughadia'
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Chaughadia
                      </button>
                      <button
                        type="button"
                        onClick={() => setDailyTableView('horas')}
                        className={`px-3 py-1 text-xs font-medium ${
                          dailyTableView === 'horas'
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Planetary Horas
                      </button>
                    </div>
                  </div>

                  {dailyTableView === 'chaughadia' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(['Day', 'Night'] as const).map((period) => (
                        <div key={period} className="border border-[var(--border-subtle)]">
                          <div className="px-3 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)]">
                            {period} Chaughadia
                          </div>
                          <div className="divide-y divide-[var(--border-faint)] text-xs">
                            {dailyData.chaughadia
                              .filter((c) => c.period === period)
                              .map((c, idx) => (
                                <div
                                  key={`${period}-${idx}`}
                                  className={`px-3 py-2 flex items-center justify-between gap-2 ${
                                    c.isCurrent ? 'bg-[var(--tone-danger-bg)] font-semibold' : ''
                                  }`}
                                >
                                  <div>
                                    <span className="text-[var(--text-primary)]">{c.name}</span>{' '}
                                    <span className="text-[var(--text-muted)]">({c.lord})</span>
                                    {c.isCurrent && (
                                      <span className="ml-1.5 font-mono text-[10px] text-[var(--tone-danger)]">
                                        Active
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span
                                      className={
                                        c.quality === 'Good'
                                          ? 'text-[var(--tone-positive)]'
                                          : c.quality === 'Avoid'
                                            ? 'text-[var(--tone-danger)]'
                                            : 'text-[var(--tone-warning)]'
                                      }
                                    >
                                      {c.quality}
                                    </span>
                                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                      {c.startLocal}–{c.endLocal}
                                    </span>
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      {dailyData.horas.map((h) => (
                        <div
                          key={h.index}
                          className={`px-3 py-2 border flex items-center justify-between ${
                            h.isCurrent
                              ? 'border-[var(--tone-danger)] bg-[var(--tone-danger-bg)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50'
                          }`}
                        >
                          <div>
                            <span className="font-mono text-[var(--text-muted)]">#{h.index}</span>{' '}
                            <span className="font-semibold text-[var(--text-primary)]">{h.lord}</span>{' '}
                            <span className="text-[11px] text-[var(--text-muted)]">({h.period})</span>
                          </div>
                          <span className="font-mono tabular-nums text-[var(--text-muted)]">
                            {h.startLocal}–{h.endLocal}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      </div>
    </div>
  );
};
