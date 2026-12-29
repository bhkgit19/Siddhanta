import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Calendar,
  ChevronDown,
  ChevronRight,
  Download,
  Eclipse,
  Loader2,
  Moon,
  Radar,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type {
  CalculationConfig,
  ChartProfilePlaintext,
  EventDetectedWindow,
  EventScannerDomainId,
  EventScannerHorizonYears,
  FutureEventScanResult,
  LearnedDomainWeightsRow,
  JournalEntryPlaintext,
  PlattCalibrationModel,
} from '../shared/types';
import {
  computeConfigHash,
  computeWeightsHash,
  DEFAULT_PILLAR_WEIGHTS,
  predictCalibratedProbability,
  resolveAgeYearsAtDate,
  resolveDomainBaseRatePrior,
} from '../engine/journalStats';
import { downloadIcsEvent } from '../utils/icsExport';
import { useExperienceMode } from '../utils/experienceMode';
import {
  formatShortDate,
  verdictColorClasses,
  type WindowFilter,
  type WindowSort,
} from './readings/scannerFormatters';
import { BestDatesFocusedView } from './readings/BestDatesFocusedView';
import { ScannerTechnicalAuditDrawer } from './readings/ScannerTechnicalAuditDrawer';
import { ConvergenceBarChart } from './readings/ConvergenceBarChart';
import { SixDomainHeatmap } from './readings/SixDomainHeatmap';

function csvCell(value: string | number | undefined | null): string {
  const s = value === undefined || value === null ? '' : String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

function isWithinNext60Days(dateIso: string, refIso: string): boolean {
  const diffDays = (Date.parse(dateIso) - Date.parse(refIso)) / 86400000;
  return Number.isFinite(diffDays) && diffDays >= 0 && diffDays <= 60;
}

const DOMAIN_OUTCOME_PHRASES: Record<EventScannerDomainId, string> = {
  career: 'career progress, leadership, and meaningful recognition',
  wealth: 'income growth, savings, and planned financial decisions',
  marriage: 'relationships, partnership commitments, and key alliances',
  property: 'home comfort, property decisions, and long-term assets',
  children: 'creative projects, family milestones, and learning',
  travel: 'travel plans, higher study, and expanding horizons',
};

const DOMAIN_FRICTION_ADVICE: Record<EventScannerDomainId, string> = {
  career: 'lock agreements in writing and pace extra commitments carefully',
  wealth: 'review fine print and keep a sensible cash buffer intact',
  marriage: 'keep communication calm and avoid rushing expectations',
  property: 'verify paperwork, inspections, and financing timelines carefully',
  children: 'allow extra patience and avoid putting pressure on timelines',
  travel: 'pad itineraries and documentation schedules for minor delays',
};

function buildSimpleOverallSummary(scanResult: FutureEventScanResult): string {
  const leads = scanResult.domains
    .map((d) => {
      const top = d.peakWindows.find((w) => w.verdict !== 'Background / Prep') ?? d.nextPeakWindow;
      return top ? { domain: d, top } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.top.convergenceScore - a.top.convergenceScore);
  const lead = leads[0];
  const second = leads[1];
  if (!lead) {
    return `Across the next year (${formatShortDate(scanResult.startDateIso)} to ${formatShortDate(scanResult.endDateIso)}), conditions favor steady consolidation across all six life areas without sudden spikes. Select any area below to inspect upcoming dates.`;
  }
  return `Across the next year (${formatShortDate(scanResult.startDateIso)} to ${formatShortDate(scanResult.endDateIso)}), your strongest upcoming opportunity centers on ${lead.domain.label} (window ${formatShortDate(lead.top.startDateIso)} – ${formatShortDate(lead.top.endDateIso)}, peaking near ${formatShortDate(lead.top.peakDateIso)})${
    second
      ? `, followed closely by ${second.domain.label} around ${formatShortDate(second.top.peakDateIso)}`
      : ''
  }. Select any life area below to review every upcoming timing window and peak date.`;
}

function buildSimpleDomainForecast(
  dom: FutureEventScanResult['domains'][number],
  startDateIso: string,
  endDateIso: string,
): string {
  const actionable = [...dom.peakWindows]
    .filter((w) => w.verdict !== 'Background / Prep')
    .sort((a, b) => b.convergenceScore - a.convergenceScore);
  const best = actionable[0] ?? null;
  const peakCount = actionable.filter((w) => w.verdict === 'Peak Convergence').length;
  const hasFriction =
    actionable.some((w) => w.verdict === 'Conditional / Friction' || w.frictionFlags.length > 0);
  const promiseText =
    dom.natalPromiseVerdict === 'Strong Natal Promise'
      ? 'strong long-term potential'
      : dom.natalPromiseVerdict === 'Moderate / Conditional'
        ? 'steady, encouraging potential'
        : 'gradual potential that rewards consistency';
  const s1 = `Over the next year (${startDateIso.slice(0, 4)}–${endDateIso.slice(0, 4)}), your ${dom.label.toLowerCase()} outlook shows ${promiseText}.`;
  if (!best) {
    return `${s1} Across all sampled dates, progress looks steady and self-paced rather than driven by abrupt spikes. Use this quieter stretch to build foundations and prepare ahead of your next strong opportunity.`;
  }
  const s2 = `The standout window arrives around ${formatShortDate(best.startDateIso)} – ${formatShortDate(best.endDateIso)} (peaking near ${formatShortDate(best.peakDateIso)}).`;
  const s3 =
    peakCount > 1
      ? `You have ${peakCount} standout peak windows across this period — ideal for sequencing major commitments rather than rushing everything into one month.`
      : actionable.length > 1
        ? `Outside this lead window, ${actionable.length - 1} secondary active window${actionable.length - 1 > 1 ? 's' : ''} provide useful follow-through checkpoints.`
        : `The surrounding months work best for preparation and calm groundwork.`;
  const s4 = hasFriction
    ? `During busier or mixed stretches, ${DOMAIN_FRICTION_ADVICE[dom.domainId]}.`
    : `With minimal friction across the coming months, well-prepared moves during your peak dates face clear tailwinds.`;
  return `${s1} ${s2} ${s3} ${s4}`;
}

function buildSimpleWindowTakeaway(
  win: EventDetectedWindow,
  domainId: EventScannerDomainId,
): string {
  const dateRange = `${formatShortDate(win.startDateIso)} – ${formatShortDate(win.endDateIso)}`;
  const outcome = DOMAIN_OUTCOME_PHRASES[domainId];
  const s1 =
    win.verdict === 'Peak Convergence'
      ? `Between ${dateRange} (peaking near ${formatShortDate(win.peakDateIso)}), conditions align strongly for ${outcome}.`
      : win.verdict === 'Strong Window'
        ? `Across ${dateRange} (peaking near ${formatShortDate(win.peakDateIso)}), a constructive window opens for ${outcome}.`
        : win.verdict === 'Background / Prep'
          ? `Between ${dateRange}, signals stay quieter for ${outcome}, favoring steady groundwork and quiet preparation.`
          : `During ${dateRange} (peaking near ${formatShortDate(win.peakDateIso)}), real momentum appears for ${outcome}, though mixed timing calls for tighter pacing.`;
  const s2 =
    win.frictionFlags.length > 0
      ? `Be mindful along the way: ${DOMAIN_FRICTION_ADVICE[domainId]}.`
      : win.verdict === 'Background / Prep'
        ? `Use this lower-noise stretch to prepare plans and build readiness ahead of your next strong window.`
        : `Low resistance makes this a great stretch to move plans forward and finalize commitments with confidence.`;
  return `${s1} ${s2}`;
}

interface EventTimingScannerSectionProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  initialStartDate: string;
  observerTimezone?: string;
  calibrationModel?: PlattCalibrationModel | null;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  /** Journal outcomes used to anchor uncalibrated saves to domain base rates. */
  journalEntries?: JournalEntryPlaintext[];
  focusedMode?: 'best_dates' | null;
  onClearFocus?: () => void;
  onBackToToday?: () => void;
  onInspectPeakDate: (dateIso: string) => void;
  onCreateJournalEntry?: (
    draft: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void> | void;
}

const CLIENT_SCAN_CACHE = new Map<string, FutureEventScanResult>();
const MAX_CLIENT_SCAN_CACHE = 16;

function setClientScanCache(key: string, value: FutureEventScanResult) {
  if (CLIENT_SCAN_CACHE.has(key)) CLIENT_SCAN_CACHE.delete(key);
  while (CLIENT_SCAN_CACHE.size >= MAX_CLIENT_SCAN_CACHE) {
    const oldest = CLIENT_SCAN_CACHE.keys().next().value;
    if (oldest === undefined) break;
    CLIENT_SCAN_CACHE.delete(oldest);
  }
  CLIENT_SCAN_CACHE.set(key, value);
}

export const EventTimingScannerSection: React.FC<EventTimingScannerSectionProps> = ({
  activeChart,
  config,
  initialStartDate,
  calibrationModel = null,
  learnedDomainWeights = null,
  journalEntries = [],
  focusedMode = null,
  onClearFocus,
  onBackToToday,
  onInspectPeakDate,
  onCreateJournalEntry,
}) => {
  const { isPro, setMode: setExperienceMode } = useExperienceMode();
  const [horizonYears, setHorizonYears] = useState<EventScannerHorizonYears>(3);
  const effectiveHorizonYears: EventScannerHorizonYears = isPro ? horizonYears : 1;
  const [startDateIso, setStartDateIso] = useState<string>(initialStartDate);
  const [selectedDomainId, setSelectedDomainId] = useState<EventScannerDomainId>('career');
  const [bestDatesDomain, setBestDatesDomain] = useState<'all' | EventScannerDomainId>('all');
  const [bestDatesSort, setBestDatesSort] = useState<WindowSort>('conviction');
  const [windowFilter, setWindowFilter] = useState<WindowFilter>('all');
  const [windowSort, setWindowSort] = useState<WindowSort>('chronological');
  const [expandedProofIds, setExpandedProofIds] = useState<Record<string, boolean>>({});
  const [expandedFrictionIds, setExpandedFrictionIds] = useState<Record<string, boolean>>({});
  const [loggedWindowIds, setLoggedWindowIds] = useState<Record<string, boolean>>({});
  const [showAuditDrawer, setShowAuditDrawer] = useState(false);
  const [showSkyEvents, setShowSkyEvents] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [hoveredWindowRange, setHoveredWindowRange] = useState<{
    startDateIso: string;
    endDateIso: string;
  } | null>(null);

  const [scanResult, setScanResult] = useState<FutureEventScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setStartDateIso(initialStartDate);
  }, [initialStartDate]);

  useEffect(() => {
    setLoggedWindowIds({});
    setExpandedProofIds({});
    setExpandedFrictionIds({});
  }, [activeChart.id]);

  const configHash = useMemo(() => computeConfigHash(config), [config]);
  const weightsKey = useMemo(
    () => JSON.stringify(learnedDomainWeights ?? null),
    [learnedDomainWeights],
  );
  const scanCacheKey = useMemo(
    () =>
      JSON.stringify({
        birthDate: activeChart.birthDate,
        birthTime: activeChart.birthTime,
        lat: activeChart.latitude,
        lon: activeChart.longitude,
        tz: activeChart.manualIanaZone ?? '',
        off: activeChart.manualUtcOffsetMinutes ?? null,
        unc: activeChart.uncertaintyMinutes ?? 5,
        unk: Boolean(activeChart.isBirthTimeUnknown),
        unkRef: activeChart.unknownTimeReference ?? '',
        configHash,
        startDateIso,
        horizonYears: effectiveHorizonYears,
        weightsKey,
      }),
    [
      activeChart.birthDate,
      activeChart.birthTime,
      activeChart.latitude,
      activeChart.longitude,
      activeChart.manualIanaZone,
      activeChart.manualUtcOffsetMinutes,
      activeChart.uncertaintyMinutes,
      activeChart.isBirthTimeUnknown,
      activeChart.unknownTimeReference,
      configHash,
      startDateIso,
      effectiveHorizonYears,
      weightsKey,
    ],
  );

  // Run 4-system Swiss Ephemeris Event Scan whenever chart, config, startDate, or horizon changes
  useEffect(() => {
    if (reloadNonce === 0) {
      const cached = CLIENT_SCAN_CACHE.get(scanCacheKey);
      if (cached) {
        setScanResult(cached);
        setError(null);
        setLoading(false);
        return;
      }
    }

    let cancelled = false;
    const controller = new AbortController();

    async function runScan() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ephemeris/event-scanner', {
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
              manualUtcOffsetMinutes: activeChart.manualUtcOffsetMinutes,
              uncertaintyMinutes: activeChart.uncertaintyMinutes,
              isBirthTimeUnknown: activeChart.isBirthTimeUnknown,
              unknownTimeReference: activeChart.unknownTimeReference,
            },
            config,
            startDateIso,
            horizonYears: effectiveHorizonYears,
            learnedDomainWeights: learnedDomainWeights ?? undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Failed to run Future Event Timing Scan.');
        }
        if (!cancelled) {
          const typed = data as FutureEventScanResult;
          setClientScanCache(scanCacheKey, typed);
          setScanResult(typed);
        }
      } catch (err) {
        if (!cancelled && (err as Error)?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to scan future event windows.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    runScan();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanCacheKey, reloadNonce]);

  const activeDomain = useMemo(() => {
    if (!scanResult) return null;
    return (
      scanResult.domains.find((d) => d.domainId === selectedDomainId) ?? scanResult.domains[0] ?? null
    );
  }, [scanResult, selectedDomainId]);

  const displayedWindows = useMemo(() => {
    if (!activeDomain) return [];
    let list = [...activeDomain.peakWindows];
    if (windowFilter === 'peak') {
      list = list.filter((w) => w.verdict === 'Peak Convergence');
    } else if (windowFilter === 'strong') {
      list = list.filter((w) => w.verdict === 'Strong Window' || w.verdict === 'Peak Convergence');
    } else if (windowFilter === 'friction') {
      list = list.filter(
        (w) => w.verdict === 'Conditional / Friction' || w.frictionFlags.length > 0,
      );
    } else if (windowFilter === 'prep') {
      list = list.filter((w) => w.verdict === 'Background / Prep');
    }
    if (windowSort === 'chronological') {
      list.sort((a, b) => a.startDateIso.localeCompare(b.startDateIso));
    } else {
      list.sort((a, b) => b.convergenceScore - a.convergenceScore);
    }
    return list;
  }, [activeDomain, windowFilter, windowSort]);

  const bestDateEntries = useMemo(() => {
    if (!scanResult) return [];
    const items: Array<{
      domainId: EventScannerDomainId;
      domainLabel: string;
      domainShortLabel: string;
      win: EventDetectedWindow;
    }> = [];
    for (const dom of scanResult.domains) {
      if (bestDatesDomain !== 'all' && dom.domainId !== bestDatesDomain) continue;
      for (const win of dom.peakWindows) {
        if (win.verdict === 'Peak Convergence' || win.verdict === 'Strong Window') {
          items.push({
            domainId: dom.domainId,
            domainLabel: dom.label,
            domainShortLabel: dom.shortLabel,
            win,
          });
        }
      }
    }
    if (bestDatesSort === 'chronological') {
      items.sort((a, b) => a.win.peakDateIso.localeCompare(b.win.peakDateIso));
    } else {
      items.sort(
        (a, b) =>
          b.win.convergenceScore - a.win.convergenceScore ||
          a.win.peakDateIso.localeCompare(b.win.peakDateIso),
      );
    }
    return items;
  }, [scanResult, bestDatesDomain, bestDatesSort]);

  const bestDateCountsByDomain = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    if (!scanResult) return counts;
    for (const dom of scanResult.domains) {
      const n = dom.peakWindows.filter(
        (w) => w.verdict === 'Peak Convergence' || w.verdict === 'Strong Window',
      ).length;
      counts[dom.domainId] = n;
      counts.all += n;
    }
    return counts;
  }, [scanResult]);

  const handleLogWindow = async (
    win: EventDetectedWindow,
    domainOverride?: { domainId: EventScannerDomainId; label: string },
  ) => {
    const targetDomain = domainOverride ?? activeDomain;
    if (!onCreateJournalEntry || !targetDomain) return;
    const cal = calibrationModel
      ? predictCalibratedProbability(calibrationModel, win.convergenceScore, targetDomain.domainId)
      : null;
    const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, win.startDateIso);
    const baseRatePrior = resolveDomainBaseRatePrior(
      journalEntries,
      targetDomain.domainId,
      ageYears,
    );
    const prior = cal ? cal.probabilityPercent / 100 : baseRatePrior.priorProbability;

    const scoreFor = (sysId: string) =>
      win.systemVerdicts.find((sv) => sv.systemId === sysId)?.score ?? 50;
    await onCreateJournalEntry({
      chartId: activeChart.id,
      chartName: activeChart.displayName,
      targetStartDate: win.startDateIso,
      targetEndDate: win.endDateIso,
      category: targetDomain.label,
      techniqueUsed: `4-System Event Scanner (${win.systemsAgreeing}/4)`,
      sourceCitation:
        'KP Reader Vol. 1–6 / Jaimini Sutras & K.N. Rao Double Transit / BPHS / R.G. Rao BNN',
      priorProbability: Number(prior.toFixed(2)),
      statement: `${targetDomain.label} (${win.verdict}, Index ${win.convergenceScore}/100, peak ${win.peakDateIso}): ${win.plainEnglishTakeaway}`,
      predictionSnapshot: {
        engineVersion: 'siddhanta-sweph-v2',
        config,
        configHash: computeConfigHash(config),
        weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
        pillarScores: {
          parashari: scoreFor('bphs'),
          jaimini: scoreFor('jaimini'),
          kp: scoreFor('kp'),
          transit: win.convergenceScore,
        },
        dashaSystem: 'Vimshottari + Chara',
        dashaLevel: `${win.vimshottariChain} · Chara ${win.charaChain}`,
        rawScore: win.convergenceScore,
        uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
        domainId: targetDomain.domainId,
        sourceType: 'event_scanner',
        asOfIso: startDateIso,
      },
    });
    setLoggedWindowIds((prev) => ({ ...prev, [win.id]: true }));
  };

  const isWindowLogged = (win: EventDetectedWindow, domainId: EventScannerDomainId): boolean =>
    Boolean(loggedWindowIds[win.id]) ||
    journalEntries.some(
      (e) =>
        e.chartId === activeChart.id &&
        e.targetStartDate === win.startDateIso &&
        e.targetEndDate === win.endDateIso &&
        ((e.predictionSnapshot?.sourceType === 'event_scanner' &&
          e.predictionSnapshot?.domainId === domainId) ||
          e.statement.includes(`peak ${win.peakDateIso})`)),
    );

  const handleExportCsv = () => {
    if (!scanResult) return;
    const headers = [
      'Domain',
      'Verdict',
      'Start Date',
      'Peak Date',
      'End Date',
      'Duration',
      'Score',
      'Systems Agreeing',
      'Vimshottari',
      'Chara',
      'Takeaway',
    ];
    const rows = [headers.map(csvCell).join(',')];
    for (const dom of scanResult.domains) {
      for (const w of dom.peakWindows) {
        rows.push(
          [
            dom.label,
            w.verdict,
            w.startDateIso,
            w.peakDateIso,
            w.endDateIso,
            w.durationLabel,
            w.convergenceScore,
            `${w.systemsAgreeing}/4`,
            w.vimshottariChain,
            w.charaChain,
            w.plainEnglishTakeaway,
          ]
            .map(csvCell)
            .join(','),
        );
      }
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = activeChart.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    link.href = url;
    link.download = `siddhanta-event-scan-${slug || 'chart'}-${scanResult.startDateIso}-${horizonYears}y.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const stationCount = scanResult?.slowPlanetStations?.length ?? 0;
  const eclipseCount = scanResult?.eclipseWindows?.length ?? 0;

  if (focusedMode === 'best_dates') {
    return (
      <BestDatesFocusedView
        horizonYears={horizonYears}
        onChangeHorizon={setHorizonYears}
        startDateIso={startDateIso}
        onChangeStartDate={setStartDateIso}
        bestDatesDomain={bestDatesDomain}
        onChangeDomain={setBestDatesDomain}
        bestDatesSort={bestDatesSort}
        onChangeSort={setBestDatesSort}
        loading={loading}
        error={error}
        onRetry={() => setReloadNonce((n) => n + 1)}
        scanResult={scanResult}
        bestDateEntries={bestDateEntries}
        bestDateCountsByDomain={bestDateCountsByDomain}
        isWindowLogged={isWindowLogged}
        onLogWindow={onCreateJournalEntry ? handleLogWindow : undefined}
        onInspectPeakDate={onInspectPeakDate}
        onBackToToday={onBackToToday}
        onClearFocus={onClearFocus}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER, HORIZON CONTROLS & MASTER EXECUTIVE SYNTHESIS */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-4 border-b border-[var(--border-faint)]">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              <Radar className="w-3.5 h-3.5" aria-hidden="true" />
              {isPro
                ? '4-System Master Convergence Scanner · Signal Index (0–100)'
                : 'Upcoming Opportunity Windows'}
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              {isPro ? 'Future Event Timing Scanner' : 'Best Dates & Seasons Ahead'}
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-3xl">
              {isPro
                ? 'Unifies KP 4-Step Stellar, Jaimini Parashari Double Transit, Parashari BPHS/Ashtakavarga (including Special Drekkanas, 55th/64th/73rd/88th/108th & Pushkara Navamshas, Sensitive Points & Special Nakshatras), and Bhrigu Nandi Nadi—with daily & 6-hour peak refinement, applying/separating aspect weighting, Moon triggers, slow-planet stations, and eclipse windows.'
                : 'Spot your most supportive upcoming windows across six areas of life so you can plan big steps with clarity.'}
            </p>
            {isPro && scanResult?.birthTimeStability && (
              <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                {scanResult.birthTimeStability.status === 'Holds' ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--tone-positive)] shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--tone-warning)] shrink-0" aria-hidden="true" />
                )}
                <span
                  className={
                    scanResult.birthTimeStability.status === 'Holds'
                      ? 'text-[var(--tone-positive)] font-medium'
                      : 'text-[var(--tone-warning)] font-medium'
                  }
                >
                  {scanResult.birthTimeStability.label}
                </span>
              </div>
            )}
            {!isPro && scanResult?.birthTimeStability && scanResult.birthTimeStability.status !== 'Holds' && (
              <p className="text-xs text-[var(--tone-warning)] pt-0.5">
                Birth time is unverified — treat these dates as a gentle guide.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isPro ? (
              <div
                role="group"
                aria-label="Scan horizon"
                className="inline-flex items-center rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-0.5 text-xs"
              >
                {([1, 3, 5] as EventScannerHorizonYears[]).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setHorizonYears(yr)}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap tabular-nums ${
                      horizonYears === yr
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {yr} {yr === 1 ? 'Year' : 'Years'}
                  </button>
                ))}
              </div>
            ) : (
              <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap">
                Next 1 Year
              </span>
            )}

            <label className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                From
              </span>
              <input
                type="date"
                value={startDateIso}
                onChange={(e) => {
                  if (e.target.value) setStartDateIso(e.target.value);
                }}
                aria-label="Event scan start date"
                className="bg-transparent font-mono tabular-nums text-xs text-[var(--text-primary)] focus:outline-none"
              />
            </label>

            {isPro && scanResult && (
              <>
                <button
                  type="button"
                  aria-pressed={showHeatmap}
                  onClick={() => setShowHeatmap((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                    showHeatmap
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {showHeatmap ? 'Hide Heatmap' : '6-Domain Heatmap'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  title="Download all 6-domain windows as CSV"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  CSV
                </button>
              </>
            )}
          </div>
        </div>

        {loading && !scanResult && (
          <div className="flex items-center gap-2.5 py-6 text-sm text-[var(--text-muted)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
            {isPro
              ? `Scanning ${effectiveHorizonYears}-year Swiss Ephemeris transits + daily/6-hour peak refinement…`
              : 'Finding your best dates ahead…'}
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] p-4 text-xs text-[var(--tone-danger)] flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        {scanResult && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <p className="text-sm text-[var(--text-body)] leading-relaxed max-w-4xl">
                {isPro
                  ? scanResult.overallExecutiveSynthesis
                  : buildSimpleOverallSummary(scanResult)}
              </p>
              {loading && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> Updating…
                </span>
              )}
            </div>

            {isPro && scanResult.nullModelSummary && (
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-[var(--text-secondary)]">
                  Look-elsewhere null ({scanResult.nullModelSummary.permutationCount} circular shifts): obs max{' '}
                  <strong className="text-[var(--text-primary)]">{scanResult.nullModelSummary.observedMaxScore}</strong> vs. null p95{' '}
                  <strong className="text-[var(--text-primary)]">{scanResult.nullModelSummary.nullP95Score}</strong> · global p ={' '}
                  <strong
                    className={
                      scanResult.nullModelSummary.globalEmpiricalPValue < 0.05
                        ? 'text-[var(--tone-positive)]'
                        : 'text-[var(--tone-warning)]'
                    }
                  >
                    {scanResult.nullModelSummary.globalEmpiricalPValue.toFixed(3)}
                  </strong>
                </span>
                <span className="text-[var(--text-muted)]">
                  {scanResult.nullModelSummary.significantWindowsCount} FDR-significant windows
                </span>
              </div>
            )}

            {/* Collapsible Slow-Planet Stations & Eclipse Windows Strip (Pro only) */}
            {isPro && (stationCount > 0 || eclipseCount > 0) && (
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)]">
                <button
                  type="button"
                  onClick={() => setShowSkyEvents((v) => !v)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-left hover:bg-[var(--bg-elevated)]/40 transition-colors"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                    <Eclipse className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    Sky Inflection Passes: {stationCount} Jupiter/Saturn Stations · {eclipseCount}{' '}
                    Solar/Lunar Eclipses
                  </span>
                  {showSkyEvents ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </button>
                {showSkyEvents && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--border-faint)] grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
                        Jupiter &amp; Saturn Stations (Retrograde / Direct)
                      </div>
                      <ul className="space-y-1 font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                        {(scanResult.slowPlanetStations ?? []).map((st, idx) => {
                          const soon = isWithinNext60Days(st.dateIso, scanResult.startDateIso);
                          return (
                            <li key={`${st.planet}-${st.dateIso}-${idx}`}>
                              <button
                                type="button"
                                onClick={() => onInspectPeakDate(st.dateIso)}
                                className="hover:text-[var(--accent-primary)] text-left flex flex-wrap items-center gap-1.5"
                              >
                                <span>
                                  {st.dateIso} · {st.planet} {st.stationType} in {st.signName} (
                                  {st.degreeInSign.toFixed(1)}°
                                  {st.houseFromLagna ? ` · H${st.houseFromLagna}` : ''})
                                </span>
                                {soon && (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] text-[var(--tone-positive)] text-[9.5px] font-semibold">
                                    ≤60d
                                  </span>
                                )}
                                {st.isPersonalTrigger && (
                                  <span
                                    title={st.natalContactNote}
                                    className="px-1.5 py-0.5 rounded bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)] text-[9.5px] font-semibold"
                                  >
                                    Personal{st.natalContactNote ? ` · ${st.natalContactNote}` : ''}
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
                        Solar &amp; Lunar Eclipse Windows
                      </div>
                      <ul className="space-y-1 font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                        {(scanResult.eclipseWindows ?? []).map((ec, idx) => {
                          const soon = isWithinNext60Days(ec.dateIso, scanResult.startDateIso);
                          return (
                            <li key={`${ec.kind}-${ec.dateIso}-${idx}`}>
                              <button
                                type="button"
                                onClick={() => onInspectPeakDate(ec.dateIso)}
                                className="hover:text-[var(--accent-primary)] text-left flex flex-wrap items-center gap-1.5"
                              >
                                <span>
                                  {ec.dateIso} · {ec.kind} in {ec.signName} (H{ec.houseFromLagna},
                                  node orb {ec.orbToNodeDeg.toFixed(1)}°)
                                </span>
                                {soon && (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] text-[var(--tone-positive)] text-[9.5px] font-semibold">
                                    ≤60d
                                  </span>
                                )}
                                {ec.isPersonalTrigger && (
                                  <span
                                    title={ec.natalContactNote}
                                    className="px-1.5 py-0.5 rounded bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)] text-[9.5px] font-semibold"
                                  >
                                    Personal{ec.natalContactNote ? ` · ${ec.natalContactNote}` : ''}
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6-Domain Cross-Life Snapshot Selector */}
            <div
              role="tablist"
              aria-label="Life Domains"
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1"
            >
              {scanResult.domains.map((dom) => {
                const isSelected = dom.domainId === activeDomain?.domainId;
                const nextWin = dom.nextPeakWindow;
                const tone = nextWin
                  ? verdictColorClasses(nextWin.verdict)
                  : verdictColorClasses('Background / Prep');

                return (
                  <button
                    key={dom.domainId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSelectedDomainId(dom.domainId);
                      setWindowFilter('all');
                    }}
                    className={`p-3 rounded-xl text-left border transition-colors flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {dom.shortLabel}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${tone.dot}`}
                        aria-hidden="true"
                      />
                    </div>
                    {nextWin ? (
                      <div className="space-y-0.5">
                        {isPro ? (
                          <div className={`text-[11px] font-mono tabular-nums font-medium ${tone.text}`}>
                            Idx {nextWin.convergenceScore}/100 · {nextWin.systemsAgreeing}/4
                          </div>
                        ) : (
                          <div className={`text-[11px] font-medium ${tone.text}`}>
                            {nextWin.verdict === 'Peak Convergence'
                              ? 'Peak Ahead'
                              : nextWin.verdict === 'Strong Window'
                                ? 'Strong Ahead'
                                : nextWin.verdict === 'Conditional / Friction'
                                  ? 'Mixed Ahead'
                                  : 'Steady'}
                          </div>
                        )}
                        <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                          Peak: {nextWin.peakDateIso.slice(0, 7)}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="text-[11px] text-[var(--text-muted)]">Steady</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          No spike
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* ACTIVE DOMAIN MASTER FORECAST + CONVERGENCE TIMELINE BAR */}
      {scanResult && activeDomain && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-2 pb-3 border-b border-[var(--border-faint)]">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                {activeDomain.label}
              </h4>
              {isPro && (
                <span
                  className={`text-xs font-medium ${
                    activeDomain.natalPromiseVerdict === 'Strong Natal Promise'
                      ? 'text-[#16A34A]'
                      : activeDomain.natalPromiseVerdict === 'Moderate / Conditional'
                        ? 'text-[#6EE7B7]'
                        : 'text-[var(--tone-warning)]'
                  }`}
                >
                  {activeDomain.natalPromiseVerdict}
                </span>
              )}
            </div>
            {isPro && (
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                {activeDomain.cslSummary}
              </span>
            )}
          </div>

          <p className="text-sm text-[var(--text-body)] leading-relaxed">
            {isPro
              ? activeDomain.masterForecast
              : buildSimpleDomainForecast(
                  activeDomain,
                  scanResult.startDateIso,
                  scanResult.endDateIso,
                )}
          </p>

          {/* 6-Domain Overlap Heatmap (Pro only) */}
          {isPro && showHeatmap && (
            <SixDomainHeatmap
              scanResult={scanResult}
              selectedDomainId={selectedDomainId}
              onSelectDomain={setSelectedDomainId}
              onInspectPeakDate={onInspectPeakDate}
            />
          )}

          {/* Interactive Convergence Timeline Strip */}
          <ConvergenceBarChart
            scanResult={scanResult}
            activeDomain={activeDomain}
            horizonYears={effectiveHorizonYears}
            highlightedRange={hoveredWindowRange}
            onInspectPeakDate={onInspectPeakDate}
            simpleMode={!isPro}
          />

          {/* Filter & Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  { id: 'all', label: `Full Timeline (${activeDomain.peakWindows.length})` },
                  { id: 'peak', label: `Peak (${activeDomain.peakConvergenceCount})` },
                  { id: 'strong', label: 'Strong+' },
                  { id: 'friction', label: 'With Friction' },
                  {
                    id: 'prep',
                    label: `Quiet / Prep (${activeDomain.peakWindows.filter((w) => w.verdict === 'Background / Prep').length})`,
                  },
                ] as Array<{ id: WindowFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setWindowFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg border transition-colors ${
                    windowFilter === f.id
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] text-[var(--accent-primary)] font-medium'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <span>Sort:</span>
              <button
                type="button"
                onClick={() => setWindowSort('chronological')}
                className={`px-2 py-1 rounded-lg border transition-colors ${
                  windowSort === 'chronological'
                    ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                Chronological
              </button>
              <button
                type="button"
                onClick={() => setWindowSort('conviction')}
                className={`px-2 py-1 rounded-lg border transition-colors ${
                  windowSort === 'conviction'
                    ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isPro ? 'Highest Index' : 'Strongest First'}
              </button>
            </div>
          </div>

          {/* DETECTED WINDOWS — 2-COLUMN BENTO GRID */}
          {displayedWindows.length === 0 ? (
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-6 text-center space-y-2">
              <div className="text-sm font-medium text-[var(--text-primary)]">
                No {windowFilter === 'all' ? '' : `${windowFilter} `}windows detected in this{' '}
                {effectiveHorizonYears}-year slice.
              </div>
              <p className="text-xs text-[var(--text-muted)] max-w-lg mx-auto">
                {isPro
                  ? 'Try switching the filter back to Full Timeline, or expand the scan horizon to 5 Years.'
                  : 'Try switching the filter back to Full Timeline, or switch to Pro mode to look 3–5 years ahead.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {displayedWindows.map((win) => {
                const tone = verdictColorClasses(win.verdict);
                const isProofOpen = Boolean(expandedProofIds[win.id]);
                const isFrictionOpen = Boolean(expandedFrictionIds[win.id]);
                const isLogged = isWindowLogged(win, activeDomain.domainId);
                const calProb = calibrationModel
                  ? predictCalibratedProbability(
                      calibrationModel,
                      win.convergenceScore,
                      activeDomain?.domainId,
                    )
                  : null;
                const firstMoonTrigger = win.moonTriggers?.[0] ?? null;

                return (
                  <article
                    key={win.id}
                    onMouseEnter={() =>
                      setHoveredWindowRange({
                        startDateIso: win.startDateIso,
                        endDateIso: win.endDateIso,
                      })
                    }
                    onMouseLeave={() => setHoveredWindowRange(null)}
                    className={`rounded-xl bg-[var(--bg-subtle)] border ${tone.border} p-4 sm:p-5 flex flex-col justify-between gap-4`}
                  >
                    <div className="space-y-3.5">
                      {/* Card Header: Start – Peak – End + Verdict + Signal Index */}
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-faint)]">
                        <div className="space-y-0.5">
                          <div className="text-xs font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                            {formatShortDate(win.startDateIso)} → Peak {formatShortDate(win.peakDateIso)} →{' '}
                            {formatShortDate(win.endDateIso)}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                            {win.durationLabel}
                            {isPro && win.peakPrecisionLabel ? ` · ${win.peakPrecisionLabel}` : ''}
                            {isPro && win.refinedPeakTimestampIso
                              ? ` (${win.refinedPeakTimestampIso.slice(11, 16)} UTC)`
                              : ''}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${tone.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
                            {isPro
                              ? win.verdict
                              : win.verdict === 'Peak Convergence'
                                ? 'Peak Window'
                                : win.verdict === 'Conditional / Friction'
                                  ? 'Mixed — Go Careful'
                                  : win.verdict === 'Background / Prep'
                                    ? 'Quiet / Prep'
                                    : 'Strong Window'}
                          </div>
                          {isPro && (
                            <>
                              <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                Index {win.convergenceScore}/100 · {win.systemsAgreeing}/4 systems
                              </div>
                              {typeof win.chartPercentileRank === 'number' && (
                                <div className="text-[10px] font-medium text-[var(--accent-primary)]">
                                  {win.chartRankLabel ?? `Top ${Math.max(1, 100 - win.chartPercentileRank + 1)}% of windows`}{' '}
                                  <span className="font-mono text-[var(--text-muted)]">(P{win.chartPercentileRank} in chart)</span>
                                </div>
                              )}
                              {(typeof win.nullEmpiricalPValue === 'number' ||
                                typeof win.nullBhFdrQValue === 'number') && (
                                <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                                  {typeof win.nullEmpiricalPValue === 'number' ? `p=${win.nullEmpiricalPValue.toFixed(3)}` : ''}
                                  {typeof win.nullBhFdrQValue === 'number' ? ` · q=${win.nullBhFdrQValue.toFixed(3)}` : ''}
                                </div>
                              )}
                              {calProb && (
                                <div className="text-[10px] font-mono tabular-nums text-[#16A34A]">
                                  {calProb.calibrationScope === 'domain' ? 'Domain-calibrated' : 'Calibrated'} ~
                                  {calProb.probabilityPercent}% (n={calProb.sampleSize})
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Active Dasha Pair Strip (Pro only) */}
                      {isPro && (
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono text-[var(--text-muted)]">
                          <span>Vim: {win.vimshottariChain}</span>
                          <span>Chara: {win.charaChain}</span>
                        </div>
                      )}

                      {/* Gate Audit, Sandhi/Chidra & Birth-Time Boundary Flags (Pro only) */}
                      {isPro && (win.gateAudit || win.dashaSandhiChidra?.isSandhiOrChidra || win.boundaryAmbiguous) && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                          {win.gateAudit && (
                            <>
                              <span
                                className={`px-1.5 py-0.5 border rounded ${
                                  win.gateAudit.promisePassed
                                    ? 'border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
                                    : 'border-[var(--tone-warning-border)] text-[var(--tone-warning)]'
                                }`}
                                title={win.gateAudit.promiseReason}
                              >
                                Promise {win.gateAudit.promisePassed ? '✓' : '×'}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 border rounded ${
                                  win.gateAudit.activationPassed
                                    ? 'border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
                                    : 'border-[var(--tone-warning-border)] text-[var(--tone-warning)]'
                                }`}
                                title={win.gateAudit.activationReason}
                              >
                                Act {win.gateAudit.activationPassed ? '✓' : '×'}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 border rounded ${
                                  win.gateAudit.triggerPassed
                                    ? 'border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
                                    : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                                }`}
                                title={win.gateAudit.triggerReason}
                              >
                                Trig {win.gateAudit.triggerPassed ? '✓' : '×'}
                              </span>
                              {win.gateAudit.cappedByGate !== 'None' && (
                                <span className="px-1.5 py-0.5 border rounded border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]">
                                  Cap: {win.gateAudit.cappedByGate}
                                </span>
                              )}
                            </>
                          )}
                          {win.dashaSandhiChidra?.isSandhiOrChidra && (
                            <span
                              className="px-1.5 py-0.5 border rounded border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger)]"
                              title={win.dashaSandhiChidra.note ?? undefined}
                            >
                              {win.dashaSandhiChidra.kind}
                            </span>
                          )}
                          {win.boundaryAmbiguous && (
                            <span
                              className="px-1.5 py-0.5 border rounded border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]"
                              title={win.boundaryAmbiguityReason ?? undefined}
                            >
                              Boundary ±{activeChart.uncertaintyMinutes ?? 5}m caution
                            </span>
                          )}
                        </div>
                      )}

                      {/* Fast-Pass Moon Trigger & Applying/Separating Note (Pro only) */}
                      {isPro && firstMoonTrigger && (
                        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-faint)] px-3 py-2 flex items-start gap-2 text-[11px]">
                          <Moon className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">Moon trigger:</strong>{' '}
                            {firstMoonTrigger.dateIso} ({firstMoonTrigger.signName},{' '}
                            {firstMoonTrigger.nakshatraName}) — {firstMoonTrigger.reason}
                          </span>
                        </div>
                      )}

                      {/* Plain-English Takeaway */}
                      <p className="text-xs sm:text-[13px] text-[var(--text-body)] leading-relaxed">
                        {isPro
                          ? win.plainEnglishTakeaway
                          : buildSimpleWindowTakeaway(win, activeDomain.domainId)}
                      </p>

                      {/* 4-System Master Agreement Mini-Grid (Pro only) */}
                      {isPro && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {win.systemVerdicts.map((sv) => {
                            const scoreDot =
                              sv.score >= 68
                                ? 'bg-[#16A34A]'
                                : sv.score >= 52
                                  ? 'bg-[#6EE7B7]'
                                  : 'bg-[var(--tone-warning)]';
                            const scoreText =
                              sv.score >= 68
                                ? 'text-[#16A34A]'
                                : sv.score >= 52
                                  ? 'text-[#6EE7B7]'
                                  : 'text-[var(--tone-warning)]';
                            const hasFriction = sv.status === 'Mixed / Friction';
                            return (
                              <div
                                key={sv.systemId}
                                className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-faint)] p-2.5 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)] min-w-0">
                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${scoreDot}`} />
                                    <span className="truncate">{sv.systemName}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 shrink-0">
                                    {hasFriction && (
                                      <span
                                        title="Active friction/caution flags triggered — expand Friction Note or Technical Proof below"
                                        className="px-1.5 py-0.5 rounded border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[9.5px] font-medium text-[var(--tone-warning)] leading-none"
                                      >
                                        Friction
                                      </span>
                                    )}
                                    <span className={`text-[11px] font-mono tabular-nums font-semibold ${scoreText}`}>
                                      {sv.score}/100
                                    </span>
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                                  {sv.shortSignal}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Collapsible Chronological Line-by-Line Friction Note (Pro only) */}
                      {isPro && win.frictionFlags.length > 0 && (
                        <div className="rounded-lg bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] text-[11px] text-[var(--tone-warning)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFrictionIds((prev) => ({
                                ...prev,
                                [win.id]: !prev[win.id],
                              }))
                            }
                            aria-expanded={isFrictionOpen}
                            className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-black/10 transition-colors"
                          >
                            <span className="font-semibold uppercase tracking-wider text-[10px]">
                              Friction Note ({win.frictionFlags.length}{' '}
                              {win.frictionFlags.length === 1 ? 'entry' : 'entries'})
                            </span>
                            {isFrictionOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                          {isFrictionOpen && (
                            <ul className="px-3 pb-2.5 pt-1 border-t border-[var(--tone-warning-border)] space-y-1.5 leading-relaxed">
                              {win.frictionFlags.map((flag, idx) => (
                                <li
                                  key={idx}
                                  className="pl-2 border-l border-[var(--tone-warning)]/40"
                                >
                                  {flag}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Collapsible Per-Window Technical Proof (Pro only) */}
                      {isPro && isProofOpen && (
                        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 space-y-2.5 text-[11px]">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                            Peak Transits ({win.peakDateIso}): Jupiter in {win.jupiterSignAtPeak} ·
                            Saturn in {win.saturnSignAtPeak} · Rahu in {win.rahuSignAtPeak}
                          </div>
                          {win.systemVerdicts.map((sv) => (
                            <div
                              key={sv.systemId}
                              className="text-[var(--text-muted)] font-mono leading-relaxed"
                            >
                              <span className="text-[var(--text-primary)]">{sv.systemName}:</span>{' '}
                              {sv.technicalProof}
                            </div>
                          ))}
                          {win.parashariSensitiveHitsAtPeak &&
                            win.parashariSensitiveHitsAtPeak.length > 0 && (
                              <div className="pt-2 border-t border-[var(--border-faint)] space-y-1.5">
                                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                                  <span>
                                    Parashari Sensitive-Zone &amp; Dasha-Lord Transits in Period
                                  </span>
                                  <span
                                    className={
                                      (win.parashariSensitiveDeltaAtPeak ?? 0) > 0
                                        ? 'text-[var(--tone-positive)]'
                                        : (win.parashariSensitiveDeltaAtPeak ?? 0) < 0
                                          ? 'text-[var(--tone-warning)]'
                                          : 'text-[var(--text-muted)]'
                                    }
                                  >
                                    Period Avg{' '}
                                    {(win.parashariSensitiveDeltaAtPeak ?? 0) >= 0
                                      ? `+${win.parashariSensitiveDeltaAtPeak ?? 0}`
                                      : win.parashariSensitiveDeltaAtPeak}{' '}
                                    pts
                                  </span>
                                </div>
                                <div className="space-y-1">
                                  {win.parashariSensitiveHitsAtPeak.map((hit, idx) => (
                                    <div
                                      key={`${hit.planet}-${hit.label}-${idx}`}
                                      className="flex items-start justify-between gap-2 text-[11px] leading-snug"
                                    >
                                      <span className="text-[var(--text-body)]">
                                        <span className="font-mono text-[var(--text-primary)]">
                                          {hit.role} {hit.planet}
                                        </span>{' '}
                                        · {hit.label}{' '}
                                        <span className="text-[var(--text-muted)]">
                                          ({hit.category})
                                        </span>
                                      </span>
                                      <span
                                        className={`font-mono tabular-nums shrink-0 ${
                                          hit.tone === 'Supportive'
                                            ? 'text-[var(--tone-positive)]'
                                            : hit.tone === 'Watchful'
                                              ? 'text-[var(--tone-warning)]'
                                              : 'text-[var(--accent-primary)]'
                                        }`}
                                      >
                                        {hit.delta > 0 ? `+${hit.delta}` : hit.delta}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          {win.dashaPatiTriggers && win.dashaPatiTriggers.length > 0 && (
                            <div className="pt-2 border-t border-[var(--border-faint)] space-y-1">
                              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                                Dasha-Pati Gochara Triggers ({win.dashaPatiTriggers.length})
                              </div>
                              {win.dashaPatiTriggers.slice(0, 6).map((tr, i) => (
                                <div key={i} className="text-[11px] font-mono text-[var(--text-muted)]">
                                  <span
                                    className={
                                      tr.polarity === 'Supportive'
                                        ? 'text-[var(--tone-positive)]'
                                        : tr.polarity === 'Friction'
                                          ? 'text-[var(--tone-warning)]'
                                          : 'text-[var(--accent-primary)]'
                                    }
                                  >
                                    [{tr.dashaLevel} {tr.lord}]
                                  </span>{' '}
                                  {tr.note}
                                </div>
                              ))}
                            </div>
                          )}
                          {win.triplePassesInWindow && win.triplePassesInWindow.length > 0 && (
                            <div className="pt-2 border-t border-[var(--border-faint)] space-y-1">
                              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                                Retrograde Triple Passes ({win.triplePassesInWindow.length})
                              </div>
                              {win.triplePassesInWindow.map((tp, i) => (
                                <div key={i} className="text-[11px] font-mono text-[var(--text-muted)]">
                                  {tp.summary}
                                </div>
                              ))}
                            </div>
                          )}
                          {win.exactContactsInWindow && win.exactContactsInWindow.length > 0 && (
                            <div className="pt-2 border-t border-[var(--border-faint)] space-y-1">
                              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                                Exact Root-Found Contacts ({win.exactContactsInWindow.length})
                              </div>
                              {win.exactContactsInWindow.slice(0, 6).map((c) => (
                                <div key={c.id} className="text-[11px] font-mono text-[var(--text-muted)]">
                                  {c.dateIso} · {c.note}
                                </div>
                              ))}
                            </div>
                          )}
                          {win.pranaSubWindows && win.pranaSubWindows.length > 0 && (
                            <div className="pt-2 border-t border-[var(--border-faint)] space-y-1">
                              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                                Level-5 Prana Dasha Micro-Windows Around Peak
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {win.pranaSubWindows.map((pw, i) => (
                                  <span
                                    key={i}
                                    className="px-2 py-0.5 rounded border border-[var(--border-faint)] bg-[var(--bg-subtle)] font-mono text-[10px] text-[var(--text-secondary)]"
                                    title={pw.note}
                                  >
                                    {pw.lord}: {pw.startDateIso.slice(5)}–{pw.endDateIso.slice(5)} ({pw.durationHours}h)
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card Action Footer */}
                    <div className={`pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center gap-2 ${isPro ? 'justify-between' : 'justify-end'}`}>
                      {isPro && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProofIds((prev) => ({ ...prev, [win.id]: !prev[win.id] }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          {isProofOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          Technical Proof
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {isPro && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadIcsEvent({
                                title: `${activeDomain.label}: ${win.verdict}`,
                                description: `${win.plainEnglishTakeaway}\n\nWindow: ${win.startDateIso} to ${win.endDateIso} (Peak ${win.peakDateIso})\nSignal Index: ${win.convergenceScore}/100 (${win.systemsAgreeing}/4 systems)`,
                                startDate: win.peakDateIso,
                              })
                            }
                            aria-label={`Add ${activeDomain.label} peak ${win.peakDateIso} to calendar`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors"
                          >
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            <span className="hidden sm:inline">Calendar</span>
                          </button>
                        )}

                        {isPro && onCreateJournalEntry && (
                          <button
                            type="button"
                            onClick={() => void handleLogWindow(win)}
                            disabled={isLogged}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                              isLogged
                                ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {isLogged ? (
                              <>
                                <BookmarkCheck className="w-3 h-3" aria-hidden="true" /> Logged
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="w-3 h-3" aria-hidden="true" /> Log
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onInspectPeakDate(win.peakDateIso)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors"
                        >
                          {isPro ? `Inspect ${win.peakDateIso}` : 'View date'}
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* COLLAPSIBLE TECHNICAL AUDIT DRAWER (PRO ONLY) */}
      {isPro && scanResult && activeDomain && (
        <ScannerTechnicalAuditDrawer
          scanResult={scanResult}
          activeDomain={activeDomain}
          open={showAuditDrawer}
          onToggle={() => setShowAuditDrawer((v) => !v)}
          onInspectPeakDate={onInspectPeakDate}
        />
      )}

      {!isPro && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[var(--text-muted)]">
            Switch to <strong className="text-[var(--text-primary)]">Pro</strong> mode for 4-system scores, Promise/Activation/Trigger gates, Dasha pairs, Moon triggers, p/q null statistics, and the full audit table.
          </span>
          <button
            type="button"
            onClick={() => setExperienceMode('pro')}
            className="px-3.5 py-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer shrink-0"
          >
            Switch to Pro
          </button>
        </div>
      )}
    </div>
  );
};
