import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Layers,
  Loader2,
  Orbit,
  RefreshCw,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  DashaPeriodLevel,
  DashaPeriodPredictionResult,
  DashaSystemId,
  JournalEntryPlaintext,
  KpAyanamsaVariant,
  PlattCalibrationModel,
} from '../shared/types';
import {
  buildDashaHeroViewModel,
  mergeSensitiveTransitHits,
  type SemanticTone,
} from '../utils/dashaViewModel';
import {
  computeConfigHash,
  computeWeightsHash,
  DEFAULT_PILLAR_WEIGHTS,
  predictCalibratedProbability,
  resolveAgeYearsAtDate,
  resolveDomainBaseRatePrior,
} from '../engine/journalStats';
import { localNowTimeStr, localTodayIso } from '../utils/dateTime';
import { downloadIcsEvent } from '../utils/icsExport';
import { useExperienceMode } from '../utils/experienceMode';
import { DashaBphsTab } from './DashaBphsTab';
import { DashaSensitiveTransitAudit } from './DashaSensitiveTransitAudit';
import { KpPredictionsSection, type SookshmaPreviewInfo } from './KpPredictionsSection';
import { getCachedDashaPrediction, setCachedDashaPrediction } from './dasha/dashaCache';
import { exportGocharaCsv } from './dasha/dashaTransitExports';
import { DashaOverviewTab } from './dasha/DashaOverviewTab';
import { DashaTechnicalAuditDrawer } from './dasha/DashaTechnicalAuditDrawer';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  type DashaDeepDiveTab,
} from '../utils/urlRouting';
import { handleRovingTabKeyDown, tabDomId, tabPanelDomId } from '../utils/tabA11y';
import { interceptNavClick } from '../utils/anchorNav';

export type { DashaDeepDiveTab };

export interface SelectedDashaTarget {
  dashaSystemId: DashaSystemId;
  level: DashaPeriodLevel;
  mdLord: string;
  mdSubLabel?: string;
  adLord?: string;
  adSubLabel?: string;
  pdLord?: string;
  pdSubLabel?: string;
  sdLord?: string;
  sdSubLabel?: string;
  startDateIso: string;
  endDateIso: string;
}

interface DashaPredictionPanelProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  calcResult?: CalculationResult;
  target: SelectedDashaTarget;
  inspectDate: string;
  activeTab: DashaDeepDiveTab;
  onTabChange: (tab: DashaDeepDiveTab) => void;
  onOpenJaimini?: () => void;
  onInspectPeakDate?: (dateIso: string) => void;
  onPrevAntar?: () => void;
  onNextAntar?: () => void;
  resolveSubPeriodsForDate?: (dateIso: string) => {
    ad?: SookshmaPreviewInfo | null;
    pd?: SookshmaPreviewInfo | null;
    sd?: SookshmaPreviewInfo | null;
  };
  timelineSystemsSlot?: React.ReactNode;
  totalSystemsCount?: number;
  asOfDateIso?: string;
  asOfTimeStr?: string;
  observerTimezone?: string;
  calibrationModel?: PlattCalibrationModel | null;
  learnedDomainWeights?: import('../shared/types').LearnedDomainWeightsRow[] | null;
  /** Journal outcomes used to anchor uncalibrated saves to domain base rates. */
  journalEntries?: JournalEntryPlaintext[];
  onCreateJournalEntry?: (
    draft: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void> | void;
}

function computeMidpointIso(startIso: string, endIso: string): string {
  const s = Date.parse(startIso);
  const e = Date.parse(endIso);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return startIso;
  return new Date(Math.round((s + e) / 2)).toISOString().slice(0, 10);
}

function pickInitialTransitDate(startIso: string, endIso: string, inspectDate: string): string {
  if (inspectDate >= startIso && inspectDate <= endIso) {
    return inspectDate;
  }
  return computeMidpointIso(startIso, endIso);
}

function toneDotClass(tone: SemanticTone): string {
  if (tone === 'supportive') return 'bg-[var(--tone-positive)]';
  if (tone === 'peak') return 'bg-[var(--accent-primary)]';
  return 'bg-[var(--tone-warning)]';
}

function toneBadgeClass(tone: SemanticTone): string {
  if (tone === 'supportive') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (tone === 'peak') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

function tonePillClasses(tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution'): string {
  switch (tone) {
    case 'Favorable':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Productive':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Mixed':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    case 'Caution':
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

export const DashaPredictionPanel: React.FC<DashaPredictionPanelProps> = ({
  activeChart,
  config,
  calcResult,
  target,
  inspectDate,
  activeTab,
  onTabChange,
  onOpenJaimini,
  onInspectPeakDate,
  onPrevAntar,
  onNextAntar,
  resolveSubPeriodsForDate,
  timelineSystemsSlot,
  totalSystemsCount = 13,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  calibrationModel,
  learnedDomainWeights,
  journalEntries = [],
  onCreateJournalEntry,
}) => {
  const { isPro } = useExperienceMode();
  const [transitDate, setTransitDate] = useState<string>(() =>
    pickInitialTransitDate(target.startDateIso, target.endDateIso, inspectDate),
  );
  const [includeSookshma, setIncludeSookshma] = useState<boolean>(true);
  const [kpAyanamsaVariant, setKpAyanamsaVariant] = useState<KpAyanamsaVariant>(
    config.kpAyanamsaVariant ?? 'kp_old',
  );
  useEffect(() => {
    setKpAyanamsaVariant(config.kpAyanamsaVariant ?? 'kp_old');
  }, [config.kpAyanamsaVariant]);
  const [prediction, setPrediction] = useState<DashaPeriodPredictionResult | null>(null);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [journalSaved, setJournalSaved] = useState(false);
  const todayIso = useMemo(
    () => asOfDateIso ?? localTodayIso(observerTimezone),
    [asOfDateIso, observerTimezone],
  );

  // Snap transitDate inside the newly selected period window
  useEffect(() => {
    setTransitDate(pickInitialTransitDate(target.startDateIso, target.endDateIso, inspectDate));
    setJournalSaved(false);
    if (target.level === 'sukshma') {
      setIncludeSookshma(true);
    }
  }, [
    target.dashaSystemId,
    target.level,
    target.mdLord,
    target.adLord,
    target.pdLord,
    target.sdLord,
    target.startDateIso,
    target.endDateIso,
    inspectDate,
  ]);

  const resolvedSubs = useMemo(
    () => (resolveSubPeriodsForDate ? resolveSubPeriodsForDate(transitDate) : {}),
    [resolveSubPeriodsForDate, transitDate],
  );

  // Keep all 4 Dasha levels (MD/AD/PD/SD) resolved for the target transit date even when viewing a Mahadasha.
  const effectiveAdLord = target.adLord ?? resolvedSubs.ad?.lord;
  const effectiveAdSubLabel = target.adLord ? target.adSubLabel : resolvedSubs.ad?.subLabel;
  const effectivePdLord = target.pdLord ?? resolvedSubs.pd?.lord;
  const effectivePdSubLabel = target.pdLord ? target.pdSubLabel : resolvedSubs.pd?.subLabel;
  const effectiveSdLord =
    target.sdLord ?? (includeSookshma ? resolvedSubs.sd?.lord : undefined);
  const effectiveSdSubLabel = target.sdLord
    ? target.sdSubLabel
    : includeSookshma
      ? resolvedSubs.sd?.subLabel
      : undefined;
  const availableSookshma: SookshmaPreviewInfo | null = target.sdLord
    ? {
        lord: target.sdLord,
        subLabel: target.sdSubLabel,
        startDateIso: target.startDateIso,
        endDateIso: target.endDateIso,
      }
    : resolvedSubs.sd ?? null;

  const effectiveTransitTime = useMemo(
    () =>
      transitDate === todayIso
        ? asOfTimeStr ?? localNowTimeStr(observerTimezone)
        : '12:00:00',
    [transitDate, todayIso, asOfTimeStr, observerTimezone],
  );

  const currentRequestKey = useMemo(
    () =>
      JSON.stringify([
        activeChart.id,
        config,
        target.dashaSystemId,
        target.level,
        target.mdLord,
        effectiveAdLord ?? '',
        effectivePdLord ?? '',
        effectiveSdLord ?? '',
        target.startDateIso,
        target.endDateIso,
        transitDate,
        transitDate === todayIso ? effectiveTransitTime.slice(0, 5) : '12:00',
        kpAyanamsaVariant,
      ]),
    [
      activeChart.id,
      config,
      target.dashaSystemId,
      target.level,
      target.mdLord,
      effectiveAdLord,
      effectivePdLord,
      effectiveSdLord,
      target.startDateIso,
      target.endDateIso,
      transitDate,
      todayIso,
      effectiveTransitTime,
      kpAyanamsaVariant,
    ],
  );

  // Fetch deterministic multi-book Dasha + Transit prediction with client-side cache
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const cached = getCachedDashaPrediction(currentRequestKey);
    if (cached) {
      setPrediction(cached);
      setLoadedRequestKey(currentRequestKey);
      setError(null);
      setLoading(false);
      return;
    }

    async function loadPrediction() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ephemeris/dasha-prediction', {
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
              manualIanaZone: activeChart.manualIanaZone,
              uncertaintyMinutes: activeChart.uncertaintyMinutes,
            },
            config,
            dashaSystemId: target.dashaSystemId,
            level: target.level,
            mdLord: target.mdLord,
            mdSubLabel: target.mdSubLabel,
            adLord: effectiveAdLord,
            adSubLabel: effectiveAdSubLabel,
            pdLord: effectivePdLord,
            pdSubLabel: effectivePdSubLabel,
            sdLord: effectiveSdLord,
            sdSubLabel: effectiveSdSubLabel,
            startDateIso: target.startDateIso,
            endDateIso: target.endDateIso,
            transitDate,
            transitTime: effectiveTransitTime,
            kpAyanamsaVariant,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Failed to compute Dasha & transit prediction.');
        }
        if (!cancelled) {
          const parsed = data as DashaPeriodPredictionResult;
          setCachedDashaPrediction(currentRequestKey, parsed);
          setPrediction(parsed);
          setLoadedRequestKey(currentRequestKey);
        }
      } catch (err) {
        if (!cancelled && (err as Error)?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to calculate Dasha prediction.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPrediction();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    activeChart.id,
    activeChart.birthDate,
    activeChart.birthTime,
    activeChart.latitude,
    activeChart.longitude,
    activeChart.placeName,
    activeChart.manualIanaZone,
    activeChart.uncertaintyMinutes,
    config,
    target.dashaSystemId,
    target.level,
    target.mdLord,
    target.mdSubLabel,
    effectiveAdLord,
    effectiveAdSubLabel,
    effectivePdLord,
    effectivePdSubLabel,
    effectiveSdLord,
    effectiveSdSubLabel,
    target.startDateIso,
    target.endDateIso,
    transitDate,
    effectiveTransitTime,
    kpAyanamsaVariant,
    currentRequestKey,
    retryNonce,
  ]);

  const midpointIso = computeMidpointIso(target.startDateIso, target.endDateIso);

  const heroVm = useMemo(
    () => (prediction ? buildDashaHeroViewModel(prediction) : null),
    [prediction],
  );

  const mergedActiveHitsCount = useMemo(
    () =>
      prediction?.sensitivePointsEval
        ? mergeSensitiveTransitHits(prediction.sensitivePointsEval.dashaLordActiveHits).length
        : 0,
    [prediction],
  );

  const activeChainTitle = useMemo(() => {
    const parts = [target.mdLord, effectiveAdLord, effectivePdLord, effectiveSdLord].filter(Boolean);
    return parts.join(' → ');
  }, [target.mdLord, effectiveAdLord, effectivePdLord, effectiveSdLord]);

  const effectiveLevelLabel = effectiveSdLord
    ? 'Sukshma (L4)'
    : effectivePdLord
      ? 'Pratyantardasha (L3)'
      : effectiveAdLord
        ? 'Antardasha (L2)'
        : 'Mahadasha (L1)';

  const isStalePrediction = Boolean(prediction && loadedRequestKey && loadedRequestKey !== currentRequestKey);

  const calibratedSummary = useMemo(() => {
    if (!prediction || !calibrationModel) return null;
    const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, prediction.startDateIso);
    return predictCalibratedProbability(
      calibrationModel,
      prediction.overallScore,
      'dasha_timing',
      ageYears,
    );
  }, [prediction, calibrationModel, activeChart.birthDate]);

  const hasLearnedWeights = Boolean(learnedDomainWeights && learnedDomainWeights.length > 0);

  const isCurrentJournalSaved =
    journalSaved ||
    Boolean(
      prediction &&
        journalEntries.some(
          (e) =>
            e.chartId === activeChart.id &&
            e.targetStartDate === prediction.startDateIso &&
            e.targetEndDate === prediction.endDateIso &&
            e.predictionSnapshot?.dashaSystem === prediction.dashaSystemName &&
            e.statement.startsWith(`${prediction.dashaSystemName} (${prediction.periodLabel})`),
        ),
    );

  async function handleLogToJournal() {
    if (!prediction || !onCreateJournalEntry || !heroVm) return;
    const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, prediction.startDateIso);
    const baseRatePrior = resolveDomainBaseRatePrior(journalEntries, 'dasha_timing', ageYears);
    const clamped = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
    const kpHighRatio =
      prediction.kpHouseGroups.length > 0
        ? (prediction.kpHouseGroups.filter(
            (g) => g.overallStatus === 'High Probability (Promised + Activated)',
          ).length /
            prediction.kpHouseGroups.length) *
          100
        : prediction.overallScore;
    await onCreateJournalEntry({
      chartId: activeChart.id,
      chartName: activeChart.displayName,
      targetStartDate: prediction.startDateIso,
      targetEndDate: prediction.endDateIso,
      category: 'Dasha Timing',
      techniqueUsed: `${prediction.dashaSystemName} + Multi-Book Gochara (${prediction.transitDate})`,
      sourceCitation: prediction.citations[0] ?? 'BPHS / KP Reader III / Bhrigu Nandi Nadi',
      priorProbability: baseRatePrior.priorProbability,
      statement: `${prediction.dashaSystemName} (${prediction.periodLabel}): ${heroVm.executiveTwoSentences}`,
      predictionSnapshot: {
        engineVersion: calcResult?.engineVersion || 'siddhanta-sweph-v2',
        config,
        configHash: computeConfigHash(config),
        weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
        pillarScores: {
          parashari: clamped(prediction.overallScore + prediction.bphsAnalysis.bphsScoreDelta * 0.5),
          jaimini: clamped(prediction.overallScore),
          kp: clamped(kpHighRatio),
          transit: clamped(prediction.overallScore),
        },
        dashaSystem: prediction.dashaSystemName,
        dashaLevel: effectiveSdLord
          ? 'sukshma'
          : effectivePdLord
            ? 'pratyantar'
            : target.level,
        domainId: 'dasha_timing',
        rawScore: prediction.overallScore,
        uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
        asOfIso: prediction.transitDate,
        sourceType: 'manual',
      },
    });
    setJournalSaved(true);
  }

  return (
    <div className="space-y-6">
      {/* =====================================================================
          TIER 1 — SLEEK HERO CARD + 3-COLUMN BENTO + 1-LINE KEY ACTION
         ===================================================================== */}
      <section
        aria-label="Active Dasha Executive Summary"
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-5"
      >
        {/* Hero Top Row: Period Heading, Date Span, Verdict + Score, Log Action */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              <span className="text-[var(--accent-primary)] font-semibold">
                {prediction?.dashaSystemName ?? target.dashaSystemId}
              </span>
              <span>·</span>
              <span>{effectiveLevelLabel}</span>
              <span>·</span>
              <span className="tabular-nums text-[var(--text-primary)]">
                {target.startDateIso} → {target.endDateIso}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-tight">
                {activeChainTitle}
              </h2>
              {prediction && heroVm && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border whitespace-nowrap ${toneBadgeClass(
                    heroVm.verdictTone,
                  )}`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${toneDotClass(heroVm.verdictTone)}`}
                    aria-hidden="true"
                  />
                  {heroVm.verdictLabel}
                </span>
              )}
              {isPro && calibratedSummary && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono tabular-nums border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                  Calibrated P: {calibratedSummary.probabilityPercent}%
                </span>
              )}
              {isPro && hasLearnedWeights && (
                <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                  Learned weights
                </span>
              )}
              {isPro && prediction?.kalachakraAnalysis?.isMdDeha && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]">
                  Deha MD
                </span>
              )}
              {isPro && prediction?.kalachakraAnalysis?.isMdJeeva && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]">
                  Jeeva MD
                </span>
              )}
              {isPro && prediction?.kalachakraAnalysis?.activeGati && (
                <span
                  title={prediction.kalachakraAnalysis.activeGati.summary}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]"
                >
                  {prediction.kalachakraAnalysis.activeGati.type} Gati
                </span>
              )}
            </div>
          </div>

          {/* Inline Gochara Window Controls + Journal Action */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-0.5 text-[11px]"
              role="group"
              aria-label="Quick Gochara date snap"
            >
              {(
                [
                  { label: 'Start', date: target.startDateIso },
                  { label: 'Midpoint', date: midpointIso },
                  { label: 'End', date: target.endDateIso },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  aria-pressed={transitDate === btn.date}
                  onClick={() => setTransitDate(btn.date)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    transitDate === btn.date
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] hidden sm:inline">
                {inspectDate === transitDate ? 'Transit' : 'Target Transit'}
              </span>
              <input
                type="date"
                value={transitDate}
                onChange={(e) => {
                  if (e.target.value) setTransitDate(e.target.value);
                }}
                aria-label="Target Transit Date"
                className="bg-transparent font-mono tabular-nums text-xs text-[var(--text-primary)] focus:outline-none"
              />
            </label>

            {(onPrevAntar || onNextAntar) && (
              <div
                className="inline-flex items-center bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg p-0.5 text-[11px]"
                role="group"
                aria-label="Step between Antardashas"
              >
                <button
                  type="button"
                  disabled={!onPrevAntar}
                  onClick={onPrevAntar}
                  aria-label="Previous Antardasha"
                  className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!onNextAntar}
                  onClick={onNextAntar}
                  aria-label="Next Antardasha"
                  className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {prediction && heroVm && (
              <button
                type="button"
                onClick={() =>
                  downloadIcsEvent({
                    title: `${prediction.dashaSystemName}: ${activeChainTitle} (${heroVm.verdictLabel})`,
                    description: `${heroVm.executiveTwoSentences}\n\nKey Action: ${heroVm.keyAction}`,
                    startDate: prediction.startDateIso,
                    endDate: prediction.endDateIso,
                  })
                }
                aria-label="Export active Dasha period as ICS calendar event"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-body)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                .ics
              </button>
            )}

            {onCreateJournalEntry && prediction && (
              <button
                type="button"
                onClick={handleLogToJournal}
                disabled={isCurrentJournalSaved}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                  isCurrentJournalSaved
                    ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                    : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)]'
                }`}
              >
                {isCurrentJournalSaved ? 'Logged' : 'Log to Journal'}
              </button>
            )}
          </div>
        </div>

        {/* Loading / Error State */}
        {loading && !prediction && (
          <div className="flex items-center gap-2.5 py-6 text-sm text-[var(--text-muted)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
            Synthesizing Parashari, KP, Bhrigu Nandi Nadi, Jaimini &amp; live Swiss Ephemeris transits…
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] rounded-xl p-4 text-xs text-[var(--tone-danger)] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-0.5 min-w-0">
              <div>{error}</div>
              {isStalePrediction && (
                <div className="text-[11px] opacity-90">
                  Showing previous period ({prediction?.periodLabel}) until {activeChainTitle} reloads.
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--bg-surface)] text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        {/* Concise 2-Sentence Executive Summary (Zero Duplicate Prose) */}
        {prediction && heroVm && (
          <>
            <p className="text-sm sm:text-[15px] text-[var(--text-body)] leading-relaxed max-w-4xl">
              {heroVm.executiveTwoSentences}
            </p>

            {/* 3-Column Bento Summary: Career & Money | Health & Body | Relationships & Mind */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {heroVm.bentoCards.map((card) => (
                <article
                  key={card.id}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {card.title}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-medium border ${toneBadgeClass(
                          card.tone,
                        )}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${toneDotClass(card.tone)}`}
                          aria-hidden="true"
                        />
                        {card.statusLabel}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] leading-snug">
                      {card.takeaway}
                    </h3>

                    <p className="text-xs sm:text-[13px] text-[var(--text-body)] leading-relaxed">
                      {card.summary}
                    </p>
                  </div>

                  {isPro && (
                    <div className="pt-2.5 border-t border-[var(--border-faint)] text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                      {card.meta}
                    </div>
                  )}
                </article>
              ))}
            </div>

            {/* 1-Line Key Action Strip */}
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl border-l-2 border-l-[var(--accent-primary)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-[13px]">
              <div className="text-[var(--text-primary)] leading-snug">
                <span className="font-semibold uppercase tracking-wider text-[10px] text-[var(--accent-primary)] mr-2.5">
                  Key Action
                </span>
                {heroVm.keyAction}
              </div>
              {loading && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> Updating…
                </span>
              )}
            </div>
          </>
        )}
      </section>

      {/* =====================================================================
          TIER 2 — 5 DEDICATED DEEP-DIVE TABS (ONE VIEW AT A TIME)
         ===================================================================== */}
      {prediction && (
        <section aria-label="Detailed Astrological Proofs" className="space-y-5">
          {/* Tab Strip */}
          <div
            role="tablist"
            aria-label="Dashas Deep-Dive Sections"
            onKeyDown={handleRovingTabKeyDown}
            className="flex flex-wrap items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-1.5"
          >
            {(
              [
                { id: 'overview', label: 'Overview', icon: Sparkles, badge: null },
                {
                  id: 'bphs-transits',
                  label: isPro ? 'BPHS & Transits' : 'Transit Timeline',
                  icon: BookOpen,
                  badge: isPro && mergedActiveHitsCount > 0 ? String(mergedActiveHitsCount) : null,
                },
                { id: 'kp', label: 'KP Predictions', icon: Target, badge: null },
                {
                  id: 'timeline',
                  label: 'Timeline & Systems',
                  icon: Layers,
                  badge: String(totalSystemsCount),
                },
              ] as Array<{
                id: DashaDeepDiveTab;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
                badge: string | null;
              }>
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <a
                  key={tab.id}
                  id={tabDomId('dasha-deep', tab.id)}
                  href={formatRouteHash({
                    ...DEFAULT_ROUTE,
                    destination: 'dashas',
                    dashasTab: tab.id,
                    chartId: activeChart.id,
                  })}
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={tabPanelDomId('dasha-deep', tab.id)}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={(e) => interceptNavClick(e, () => onTabChange(tab.id))}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.2 font-mono tabular-nums text-[10px] ${
                        isSelected
                          ? 'bg-black/20 text-[var(--accent-ink)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--accent-primary)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </a>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={tabPanelDomId('dasha-deep', activeTab)}
            aria-labelledby={tabDomId('dasha-deep', activeTab)}
            tabIndex={0}
            className="focus:outline-none space-y-5"
          >
          {/* -----------------------------------------------------------------
              TAB 1: OVERVIEW & KEY ALERTS
             ----------------------------------------------------------------- */}
          {activeTab === 'overview' && (
            <DashaOverviewTab
              prediction={prediction}
              activeChainTitle={activeChainTitle}
              onTabChange={onTabChange}
              onOpenJaimini={onOpenJaimini}
              onSelectTransitDate={(d) => setTransitDate(d)}
            />
          )}

          {/* -----------------------------------------------------------------
              TAB 2: COMBINED SENSITIVE ZONES, TRANSITS & CLASSICAL SYNTHESIS (BPHS)
             ----------------------------------------------------------------- */}
          {activeTab === 'bphs-transits' && (
            <div className="space-y-6">
              {prediction.sensitivePointsEval && (
                <DashaSensitiveTransitAudit
                  evaluation={prediction.sensitivePointsEval}
                  transitDate={prediction.transitDate}
                  periodStartIso={prediction.startDateIso}
                  periodEndIso={prediction.endDateIso}
                  onJumpToDate={(dateIso) => setTransitDate(dateIso)}
                />
              )}

              {/* Live Gochara Transits (All 9 Planets) — Pro mode only */}
              {isPro && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                      <Compass className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                      Live Gochara Transits (All 9 Planets) — {prediction.transitDate}
                    </h4>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Swiss Ephemeris sidereal positions ({prediction.ayanamsaName}) with KP lords,
                      Ashtakavarga BAV/SAV, Vedha, and active sensitive bands.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isPro && (
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        {prediction.timezoneLabel}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        exportGocharaCsv(
                          prediction.transitPlanets,
                          prediction.transitDate,
                          prediction.ayanamsaName,
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      CSV
                    </button>
                  </div>
                </div>

                {/* Mobile Stacked Cards (< md) */}
                <div className="md:hidden space-y-2.5">
                  {prediction.transitPlanets.map((tp) => {
                    const zoneHits = tp.sensitiveZoneHits ?? [];
                    const hasHarshZone = zoneHits.some(
                      (z) =>
                        z.includes('22nd') ||
                        z.includes('64th') ||
                        (z.includes('88th') && tp.id !== 'Jupiter'),
                    );
                    return (
                      <article
                        key={`gm-${tp.id}`}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-1.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">{tp.id}</span>
                            {tp.isRetrograde && (
                              <span className="ml-1 text-[10px] font-mono text-[var(--tone-warning)]">(R)</span>
                            )}
                            <div className="font-mono text-[11px] text-[var(--text-muted)]">
                              {tp.signName} {tp.degreeFormatted} · H{tp.houseFromLagna}/H{tp.houseFromMoon}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-medium border shrink-0 ${
                              tp.gocharaVerdict === 'Favorable'
                                ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                                : tp.gocharaVerdict === 'Challenging'
                                  ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {tp.gocharaVerdict}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {tp.nakshatraName} (P{tp.pada}) · BAV {tp.bavBindus ?? '—'}/SAV {tp.savBindus}
                        </div>
                        {zoneHits.length > 0 && (
                          <div
                            className={`text-[11px] font-medium ${
                              hasHarshZone ? 'text-[var(--tone-warning)]' : 'text-[var(--accent-primary)]'
                            }`}
                          >
                            {zoneHits.join(' · ')}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>

                <div className="hidden md:block overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <th className="sticky left-0 z-10 bg-[var(--bg-subtle)] py-2.5 px-3">Planet</th>
                        <th className="py-2.5 px-3">Sign &amp; Degree</th>
                        <th className="py-2.5 px-3">Nakshatra</th>
                        {isPro && <th className="py-2.5 px-3">KP Sign / Star / Sub</th>}
                        <th className="py-2.5 px-3 text-center">H (Lagna / Moon)</th>
                        <th className="py-2.5 px-3 text-center">BAV / SAV</th>
                        <th className="py-2.5 px-3">Gochara &amp; Vedha</th>
                        <th className="py-2.5 px-3">Sensitive Zones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-faint)]">
                      {prediction.transitPlanets.map((tp) => {
                        const activeRoles = Array.from(
                          new Set(
                            prediction.sensitivePointsEval?.dashaLordLiveStatuses
                              .filter((s) => s.planet === tp.id)
                              .map((s) =>
                                s.dashaRole === 'Mahadasha'
                                  ? 'MD'
                                  : s.dashaRole === 'Antardasha'
                                    ? 'AD'
                                    : s.dashaRole === 'Pratyantardasha'
                                      ? 'PD'
                                      : 'SD',
                              ) ?? [],
                          ),
                        );
                        const zoneHits = tp.sensitiveZoneHits ?? [];
                        const hasHarshZone = zoneHits.some(
                          (z) =>
                            z.includes('22nd') ||
                            z.includes('64th') ||
                            (z.includes('88th') && tp.id !== 'Jupiter'),
                        );
                        return (
                          <tr
                            key={tp.id}
                            className={
                              zoneHits.length > 0 && activeRoles.length > 0
                                ? hasHarshZone
                                  ? 'bg-[var(--tone-danger-bg)]'
                                  : 'bg-[var(--accent-wash)]'
                                : 'hover:bg-[var(--bg-elevated)]'
                            }
                          >
                            <td
                              className="sticky left-0 z-10 bg-[var(--bg-surface)] py-2.5 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap"
                              style={
                                zoneHits.length > 0 && activeRoles.length > 0
                                  ? {
                                      backgroundImage: hasHarshZone
                                        ? 'linear-gradient(var(--tone-danger-bg), var(--tone-danger-bg))'
                                        : 'linear-gradient(var(--accent-wash), var(--accent-wash))',
                                    }
                                  : undefined
                              }
                            >
                              {tp.id}
                              {tp.isRetrograde && (
                                <span className="ml-1 text-[10px] font-mono text-[var(--tone-warning)]">(R)</span>
                              )}
                              {activeRoles.length > 0 && (
                                <span className="ml-1.5 text-[10px] font-mono uppercase text-[var(--accent-primary)]">
                                  [{activeRoles.join('&')}]
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                              {tp.signName} {tp.degreeFormatted}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--text-muted)] whitespace-nowrap">
                              {tp.nakshatraName} (P{tp.pada})
                            </td>
                            {isPro && (
                              <td className="py-2.5 px-3 font-mono text-[var(--accent-primary)] whitespace-nowrap">
                                {tp.kpSignLord} / {tp.kpStarLord} / {tp.kpSubLord}
                              </td>
                            )}
                            <td className="py-2.5 px-3 font-mono tabular-nums text-center text-[var(--text-primary)]">
                              H{tp.houseFromLagna} / H{tp.houseFromMoon}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-center text-[var(--text-primary)]">
                              {tp.bavBindus !== null ? tp.bavBindus : '—'} / {tp.savBindus}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] font-medium border ${
                                  tp.gocharaVerdict === 'Favorable'
                                    ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                                    : tp.gocharaVerdict === 'Challenging'
                                      ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                                }`}
                              >
                                {tp.gocharaVerdict}
                              </span>
                              {tp.vedhaNote && (
                                <div className="text-[10px] text-[var(--tone-warning)] mt-0.5">{tp.vedhaNote}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-xs">
                              {zoneHits.length > 0 ? (
                                <div
                                  className={`font-medium ${
                                    hasHarshZone ? 'text-[var(--tone-warning)]' : 'text-[var(--accent-primary)]'
                                  }`}
                                >
                                  {zoneHits.join(' · ')}
                                </div>
                              ) : (
                                <span className="text-[var(--text-muted)]">Clear</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
              )}

              {/* Classical Synthesis (BPHS) — Pro mode only */}
              {isPro && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5">
                <DashaBphsTab bphs={prediction.bphsAnalysis} transitDate={prediction.transitDate} />
              </div>
              )}
            </div>
          )}

          {/* -----------------------------------------------------------------
              TAB 3: KP PREDICTIONS (STANDALONE)
             ----------------------------------------------------------------- */}
          {activeTab === 'kp' && (
            <KpPredictionsSection
              prediction={prediction}
              inspectDate={inspectDate}
              includeSookshma={includeSookshma}
              onToggleSookshma={setIncludeSookshma}
              availableSookshma={availableSookshma}
              isSookshmaTargetLocked={target.level === 'sukshma'}
              kpAyanamsaVariant={kpAyanamsaVariant}
              onChangeKpAyanamsaVariant={setKpAyanamsaVariant}
              loading={loading}
            />
          )}

          {/* -----------------------------------------------------------------
              TAB 5: TIMELINE & SYSTEMS (MD -> AD -> PD -> SD + ALL 13 SYSTEMS)
             ----------------------------------------------------------------- */}
          {activeTab === 'timeline' && timelineSystemsSlot}
          </div>
        </section>
      )}

      {/* =====================================================================
          TIER 3 — COLLAPSIBLE TECHNICAL AUDIT & CLASSICAL REFERENCES
         ===================================================================== */}
      {prediction && <DashaTechnicalAuditDrawer prediction={prediction} />}
    </div>
  );
};
