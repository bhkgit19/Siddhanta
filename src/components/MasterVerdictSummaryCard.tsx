import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  EventScannerDomainId,
  JournalEntryPlaintext,
  LearnedDomainWeightsRow,
  PlattCalibrationModel,
  TithiPraveshaResult,
  TransitOverlayResult,
} from '../shared/types';
import {
  buildMasterVerdictReport,
  type MasterConfidenceLevel,
  type MasterDomainVerdict,
  type MasterPillarStatus,
  type MasterVerdictStatus,
} from '../engine/masterVerdict';
import {
  computeConfigHash,
  computeWeightsHash,
  DEFAULT_PILLAR_WEIGHTS,
  resolveAgeYearsAtDate,
  resolveDomainBaseRatePrior,
} from '../engine/journalStats';
import { localTodayIso } from '../utils/dateTime';
import { useExperienceMode } from '../utils/experienceMode';

interface MasterVerdictSummaryCardProps {
  activeChart?: ChartProfilePlaintext;
  calcResult: CalculationResult;
  config?: CalculationConfig;
  transitOverlay: TransitOverlayResult | null;
  transitLoading?: boolean;
  asOfDateIso?: string;
  asOfTimeStr?: string;
  observerTimezone?: string;
  calibrationModel?: PlattCalibrationModel | null;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  /** Journal outcomes used to anchor uncalibrated saves to the domain's base rate. */
  journalEntries?: JournalEntryPlaintext[];
  tithiPravesha?: TithiPraveshaResult | null;
  context: 'today' | 'readings';
  onOpenEventScanner?: () => void;
  onOpenReadings?: () => void;
  onOpenDashas?: () => void;
  onOpenBtr?: () => void;
  onCreateJournalEntry?: (
    draft: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void> | void;
}

function verdictStyle(status: MasterVerdictStatus): {
  text: string;
  dot: string;
  border: string;
  badge: string;
  bar: string;
} {
  switch (status) {
    case 'Aligned Peak':
      return {
        text: 'text-[#16A34A]',
        dot: 'bg-[#16A34A]',
        border: 'border-[#15803D]/60',
        badge: 'bg-[#15803D]/20 border-[#15803D]/60 text-[#16A34A]',
        bar: 'bg-[#16A34A]',
      };
    case 'Supportive':
      return {
        text: 'text-[#6EE7B7]',
        dot: 'bg-[#6EE7B7]',
        border: 'border-[#6EE7B7]/45',
        badge: 'bg-[#6EE7B7]/15 border-[#6EE7B7]/45 text-[#6EE7B7]',
        bar: 'bg-[#6EE7B7]',
      };
    case 'Conditional / Friction':
      return {
        text: 'text-[var(--tone-warning)]',
        dot: 'bg-[var(--tone-warning)]',
        border: 'border-[var(--tone-warning-border)]',
        badge: 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)] text-[var(--tone-warning)]',
        bar: 'bg-[var(--tone-warning)]',
      };
    default:
      return {
        text: 'text-[var(--text-muted)]',
        dot: 'bg-[var(--text-muted)]/60',
        border: 'border-[var(--border-subtle)]',
        badge: 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]',
        bar: 'bg-[var(--text-muted)]/60',
      };
  }
}

function confidenceStyle(level: MasterConfidenceLevel): string {
  switch (level) {
    case 'High':
      return 'text-[var(--tone-positive)] border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)]';
    case 'Moderate':
      return 'text-[var(--accent-primary)] border-[var(--accent-border)] bg-[var(--accent-wash)]';
    default:
      return 'text-[var(--text-muted)] border-[var(--border-subtle)] bg-[var(--bg-surface)]';
  }
}

function pillarDot(status: MasterPillarStatus): string {
  switch (status) {
    case 'Aligned':
      return 'bg-[var(--tone-positive)]';
    case 'Supportive':
      return 'bg-[var(--accent-primary)]';
    case 'Friction':
      return 'bg-[var(--tone-warning)]';
    default:
      return 'bg-[var(--text-muted)]/45';
  }
}

function pillarText(status: MasterPillarStatus): string {
  switch (status) {
    case 'Aligned':
      return 'text-[var(--tone-positive)]';
    case 'Supportive':
      return 'text-[var(--accent-primary)]';
    case 'Friction':
      return 'text-[var(--tone-warning)]';
    default:
      return 'text-[var(--text-muted)]';
  }
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2025, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

export const MasterVerdictSummaryCard: React.FC<MasterVerdictSummaryCardProps> = ({
  activeChart,
  calcResult,
  config,
  transitOverlay,
  transitLoading = false,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  calibrationModel = null,
  learnedDomainWeights = null,
  journalEntries = [],
  tithiPravesha = null,
  context,
  onOpenEventScanner,
  onOpenReadings,
  onOpenDashas,
  onOpenBtr,
  onCreateJournalEntry,
}) => {
  const [showAudit, setShowAudit] = useState(false);
  const [expandedDomainId, setExpandedDomainId] = useState<EventScannerDomainId | null>(null);
  const [loggedIds, setLoggedIds] = useState<Record<string, boolean>>({});

  const effectiveDateIso = asOfDateIso ?? localTodayIso(observerTimezone);

  const report = useMemo(
    () =>
      buildMasterVerdictReport({
        natalChart: calcResult,
        transitOverlay,
        targetDateIso: effectiveDateIso,
        targetTimeStr: asOfTimeStr,
        observerTimezone,
        birthDateIso: activeChart?.birthDate,
        calibrationModel,
        learnedDomainWeights,
        tithiPravesha,
      }),
    [
      calcResult,
      transitOverlay,
      effectiveDateIso,
      asOfTimeStr,
      observerTimezone,
      activeChart?.birthDate,
      calibrationModel,
      learnedDomainWeights,
      tithiPravesha,
    ],
  );

  const totalPillars = report.hasLiveTransits ? 4 : 3;

  const handleToggleDomain = (domainId: EventScannerDomainId) => {
    setExpandedDomainId((prev) => (prev === domainId ? null : domainId));
  };

  const handleLogDomainVerdict = async (dom: MasterDomainVerdict) => {
    if (!onCreateJournalEntry || !activeChart) return;
    const endDateIso = addDaysIso(report.targetDateIso, 30);
    const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, report.targetDateIso);
    const baseRatePrior = resolveDomainBaseRatePrior(journalEntries, dom.domainId, ageYears);
    const prior = dom.calibratedProbability
      ? dom.calibratedProbability.probabilityPercent / 100
      : baseRatePrior.priorProbability;

    const usedConfig = config ?? activeChart.config;
    const pillarByName = new Map(dom.pillars.map((p) => [p.pillar, p.score]));
    await onCreateJournalEntry({
      chartId: activeChart.id,
      chartName: activeChart.displayName,
      category: dom.shortLabel,
      techniqueUsed: 'Master Verdict (4-System)',
      sourceCitation: `Master Verdict · ${report.activeVimshottariChain} · ${calcResult.ayanamsaName}`,
      targetStartDate: report.targetDateIso,
      targetEndDate: endDateIso,
      priorProbability: Number(prior.toFixed(2)),
      statement: `[${dom.label} · Signal Index ${dom.masterScore}/100 · ${dom.status}] ${dom.plainEnglishSummary} Focus: ${dom.practicalFocus}`,
      predictionSnapshot: {
        engineVersion: calcResult.engineVersion,
        config: usedConfig,
        configHash: computeConfigHash(usedConfig),
        weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
        pillarScores: {
          parashari: pillarByName.get('Parashari') ?? 50,
          jaimini: pillarByName.get('Jaimini') ?? 50,
          kp: pillarByName.get('KP') ?? 50,
          transit: pillarByName.get('Transits') ?? 50,
        },
        dashaSystem: 'Vimshottari + Chara',
        dashaLevel: report.activeVimshottariChain,
        rawScore: dom.masterScore,
        uncertaintyMinutes: calcResult.sensitivity.uncertaintyMinutes,
        domainId: dom.domainId,
        sourceType: 'master_verdict',
        asOfIso: `${report.targetDateIso}T${report.targetTimeStr ?? '12:00:00'}`,
      },
    });
    setLoggedIds((prev) => ({ ...prev, [dom.domainId]: true }));
  };

  const { isPro } = useExperienceMode();

  const stabilityTone =
    report.stability.status === 'Holds'
      ? 'text-[var(--tone-positive)]'
      : report.stability.status === 'Boundary Caution'
        ? 'text-[var(--tone-warning)]'
        : 'text-[var(--tone-danger)]';

  return (
    <section
      aria-label="Unified Master Verdict"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-4"
    >
      {/* Header + compact live-sky context */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 pb-4 border-b border-[var(--border-faint)]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isPro ? 'Master Verdict · Parashari · Jaimini · KP · Transits' : 'Life Outlook Today'}
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--text-primary)] leading-tight">
            {report.headline}
          </h2>
          {(isPro || report.stability.downgradedConfidence) && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs pt-0.5">
              {report.stability.status === 'Holds' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--tone-positive)] shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${stabilityTone}`} aria-hidden="true" />
              )}
              <span className={`font-medium ${stabilityTone}`}>
                {isPro ? report.stability.label : 'Birth time is unverified — timing cues are approximate'}
              </span>
              {report.stability.downgradedConfidence && onOpenBtr && (
                <>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                  <button
                    type="button"
                    onClick={onOpenBtr}
                    className="text-[var(--accent-primary)] hover:underline underline-offset-4 font-medium"
                  >
                    Refine birth time
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {isPro && (
          <div className="flex flex-col lg:items-end gap-1 text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
            <div className="flex items-center gap-2">
              <span>
                As of {report.targetDateIso}
                {report.targetTimeStr ? ` ${report.targetTimeStr.slice(0, 5)}` : ''}
              </span>
              {transitLoading && !report.hasLiveTransits && (
                <span className="inline-flex items-center gap-1 text-[var(--accent-primary)]">
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> Syncing transits
                </span>
              )}
            </div>
            <div className="text-[var(--text-body)]">{report.liveSkyHeadline}</div>
            <div className="text-[10px] text-[var(--text-muted)]">
              Convergence Index (0–100), not a probability
              {calibrationModel?.isCalibrated ? ` · Platt calibrated (n=${calibrationModel.sampleSize})` : ' · Uncalibrated heuristic'}
            </div>
          </div>
        )}
      </div>

      <p className="text-sm text-[var(--text-body)] leading-relaxed max-w-4xl">
        {isPro ? report.executiveSynthesis : (report.simpleExecutiveSynthesis ?? report.executiveSynthesis)}
      </p>

      {/* Compact domain verdicts; details expand in place so the overview stays scannable. */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {report.domains.map((dom) => {
          const style = verdictStyle(dom.status);
          const isExpanded = expandedDomainId === dom.domainId;
          const isLogged = Boolean(loggedIds[dom.domainId]);

          return (
            <article
              key={dom.domainId}
              className={`bg-[var(--bg-subtle)] border ${
                isExpanded ? 'border-[var(--accent-primary)]' : style.border
              } rounded-xl transition-colors`}
            >
              <button
                type="button"
                onClick={() => handleToggleDomain(dom.domainId)}
                aria-expanded={isExpanded}
                className="w-full text-left p-3.5 sm:p-4 space-y-2 rounded-xl hover:bg-[var(--bg-elevated)]/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                      {dom.label}
                    </h3>
                    <div className="mt-1">
                      {isPro ? (
                        <div className={`flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium ${style.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
                          <span>{dom.status}</span>
                          <span className="text-[var(--text-muted)] font-normal">
                            · {dom.systemsAgreeing}/{totalPillars} pillars agree
                          </span>
                        </div>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium ${style.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
                          {dom.simpleStatusLabel ?? dom.status}
                        </span>
                      )}
                    </div>
                  </div>
                  {isPro && (
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className={`text-base font-semibold leading-none ${style.text}`}>
                        {dom.masterScore}
                        <span className="text-[10px] text-[var(--text-muted)] font-normal">/100</span>
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] mt-1">Index</div>
                    </div>
                  )}
                </div>

                {!isPro && (
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full rounded-full bg-[var(--bg-surface)]/80 overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                      style={{
                        width: `${
                          dom.status === 'Aligned Peak'
                            ? 90
                            : dom.status === 'Supportive'
                              ? 70
                              : dom.status === 'Conditional / Friction'
                                ? 45
                                : 30
                        }%`,
                      }}
                    />
                  </div>
                )}

                <p className="text-xs text-[var(--text-body)] leading-relaxed line-clamp-2">
                  {isPro ? dom.plainEnglishSummary : (dom.simpleSummary ?? dom.plainEnglishSummary)}
                </p>

                {isPro && dom.calibratedProbability && (
                  <div className="text-[11px] font-mono tabular-nums text-[var(--tone-positive)]">
                    {dom.calibratedProbability.calibrationScope === 'domain'
                      ? 'Domain-calibrated'
                      : 'Calibrated'}{' '}
                    ~{dom.calibratedProbability.probabilityPercent}% · 95% CI{' '}
                    {dom.calibratedProbability.wilsonLowPercent}–
                    {dom.calibratedProbability.wilsonHighPercent}% · n=
                    {dom.calibratedProbability.sampleSize}
                  </div>
                )}

                <div className={`flex items-center gap-2 pt-0.5 ${isPro ? 'justify-between' : 'justify-end'}`}>
                  {isPro && (
                    <span
                      title={dom.confidenceReason}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-medium ${confidenceStyle(dom.confidence)}`}
                    >
                      Confidence: {dom.confidence}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-secondary)]">
                    {isExpanded ? 'Hide tips' : isPro ? 'Details' : 'Tips'}
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-3 h-3" aria-hidden="true" />
                    )}
                  </span>
                </div>
              </button>

              {isExpanded && (
                <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-3 border-t border-[var(--border-faint)] space-y-2.5 text-xs">
                  <p className="text-[var(--text-body)] leading-relaxed">
                    <span className="text-[var(--text-primary)] font-medium">
                      {isPro ? 'Practical focus:' : 'What to focus on:'}
                    </span>{' '}
                    {dom.practicalFocus}
                  </p>

                  {(isPro ? dom.frictionNote : dom.simpleFrictionNote) && (
                    <p className="text-[var(--tone-warning)] leading-relaxed">
                      <span className="font-medium">{isPro ? 'Watch:' : 'Heads up:'}</span>{' '}
                      {isPro ? dom.frictionNote : dom.simpleFrictionNote}
                    </p>
                  )}

                  {isPro && (
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      <span className="font-medium text-[var(--text-secondary)]">Why this confidence:</span>{' '}
                      {dom.confidenceReason}.
                    </p>
                  )}

                  {/* Technical gates and pillar strip stay Pro-only to keep Simple mode quiet. */}
                  {isPro && (dom.gateAudit || dom.dashaSandhiChidra?.isSandhiOrChidra) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      {dom.gateAudit && (
                        <>
                          <span
                            className={`px-1.5 py-0.5 border rounded ${
                              dom.gateAudit.promisePassed
                                ? 'border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
                                : 'border-[var(--tone-warning-border)] text-[var(--tone-warning)]'
                            }`}
                            title={dom.gateAudit.promiseReason}
                          >
                            Promise {dom.gateAudit.promisePassed ? '✓' : '×'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 border rounded ${
                              dom.gateAudit.activationPassed
                                ? 'border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
                                : 'border-[var(--tone-warning-border)] text-[var(--tone-warning)]'
                            }`}
                            title={dom.gateAudit.activationReason}
                          >
                            Activation {dom.gateAudit.activationPassed ? '✓' : '×'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 border rounded ${
                              dom.gateAudit.triggerPassed
                                ? 'border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
                                : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                            }`}
                            title={dom.gateAudit.triggerReason}
                          >
                            Trigger {dom.gateAudit.triggerPassed ? '✓' : '×'}
                          </span>
                          {dom.gateAudit.cappedByGate !== 'None' && (
                            <span className="px-1.5 py-0.5 border rounded border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]">
                              Cap: {dom.gateAudit.cappedByGate}
                            </span>
                          )}
                        </>
                      )}
                      {dom.dashaSandhiChidra?.isSandhiOrChidra && (
                        <span
                          className="px-1.5 py-0.5 border rounded border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger)]"
                          title={dom.dashaSandhiChidra.note ?? undefined}
                        >
                          {dom.dashaSandhiChidra.kind}
                        </span>
                      )}
                    </div>
                  )}

                  {isPro && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {dom.pillars.map((p) => (
                        <div
                          key={p.pillar}
                          title={`${p.pillar} (${p.status} · Index ${p.score}/100): ${p.conciseSignal}`}
                          className="bg-[var(--bg-surface)] border border-[var(--border-faint)] rounded-md px-2 py-1.5"
                        >
                          <div className="flex items-center gap-1">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${pillarDot(p.status)}`} />
                            <span className="text-[10px] text-[var(--text-muted)] truncate">
                              {p.pillar === 'Parashari' ? 'BPHS' : p.pillar}
                            </span>
                          </div>
                          <div
                            className={`text-[10px] font-mono tabular-nums font-medium mt-0.5 ${pillarText(p.status)}`}
                          >
                            {p.pillar === 'Transits' && !report.hasLiveTransits ? '—' : `${p.score}/100`}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {onCreateJournalEntry && activeChart && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        disabled={isLogged}
                        onClick={() => void handleLogDomainVerdict(dom)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                          isLogged
                            ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)]'
                        }`}
                      >
                        {isLogged ? (
                          <>
                            <Check className="w-3 h-3" aria-hidden="true" /> Logged to Journal
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="w-3 h-3" aria-hidden="true" /> Log prediction (30-day window)
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Secondary controls: technical audit is Pro-only and collapsed by default. */}
      <div className={`pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center gap-3 ${isPro ? 'justify-between' : 'justify-end'}`}>
        {isPro && (
          <button
            type="button"
            onClick={() => setShowAudit((v) => !v)}
            aria-expanded={showAudit}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            {showAudit ? (
              <ChevronDown className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            )}
            <span>{showAudit ? 'Hide' : 'Show'} cross-system technical audit</span>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-4">
          {context === 'today' && onOpenReadings && (
            <button
              type="button"
              onClick={onOpenReadings}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              Open Full Readings
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {context === 'readings' && onOpenDashas && (
            <button
              type="button"
              onClick={onOpenDashas}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              Inspect Active Dashas
            </button>
          )}
          {onOpenEventScanner && (
            <button
              type="button"
              onClick={onOpenEventScanner}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
            >
              Scan 1y / 3y / 5y windows
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {isPro && showAudit && (
        <div className="pt-4 border-t border-[var(--border-faint)] space-y-4">
          <div className="text-[11px] font-mono text-[var(--text-muted)]">
            Active Dashas: Vimshottari ({report.activeVimshottariChain}) · Chara ({report.activeCharaChain})
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {report.domains.map((dom) => (
              <div
                key={dom.domainId}
                className="bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-faint)] p-3.5 space-y-2 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {dom.label} (H{dom.primaryHouse})
                  </span>
                  <span className={`font-mono tabular-nums ${verdictStyle(dom.status).text}`}>
                    {dom.status} · Index {dom.masterScore}/100
                  </span>
                </div>
                <div className="space-y-1 font-mono text-[var(--text-muted)] leading-relaxed">
                  {dom.pillars.map((p) => (
                    <div key={p.pillar}>
                      <span className="text-[var(--text-primary)]">
                        {p.pillar} ({p.score}/100):
                      </span>{' '}
                      {p.auditDetail}
                    </div>
                  ))}
                  {dom.bhavaBalaSummary && (
                    <div>
                      <span className="text-[var(--text-primary)]">Bhava Bala:</span>{' '}
                      {dom.bhavaBalaSummary}
                    </div>
                  )}
                  {dom.kpOverlapSummary && (
                    <div>
                      <span className="text-[var(--text-primary)]">KP A–D Gate:</span>{' '}
                      {dom.kpOverlapSummary}
                    </div>
                  )}
                  {dom.yogaActivationSummary && (
                    <div>
                      <span className="text-[var(--text-primary)]">Yoga Activation:</span>{' '}
                      {dom.yogaActivationSummary}
                    </div>
                  )}
                  {dom.dashaSandhiChidra?.isSandhiOrChidra && dom.dashaSandhiChidra.note && (
                    <div className="text-[var(--tone-danger)]">
                      Dasha Boundary: {dom.dashaSandhiChidra.note}
                    </div>
                  )}
                </div>
                {dom.frictionNote && (
                  <div className="text-[var(--tone-warning)] leading-snug">
                    Friction: {dom.frictionNote}
                  </div>
                )}
              </div>
            ))}
          </div>

          <ul className="space-y-1 text-[11px] text-[var(--text-muted)] list-disc pl-4 pt-2 border-t border-[var(--border-faint)]">
            {report.citations.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
