import React, { useMemo, useState } from 'react';
import { Plus, CheckCircle2, XCircle, HelpCircle, Download, Pencil, Trash2 } from 'lucide-react';
import type {
  ChartProfilePlaintext,
  JournalDimensionRow,
  JournalEntryPlaintext,
  OutcomeGrade,
  PredictionDirection,
  PredictionStatus,
} from '../shared/types';
import {
  computeBrierScore,
  computeConfigHash,
  computeJournalBreakdowns,
  computeLogLoss,
  computeTechniqueAccuracy,
  computeTimingErrorStats,
  computeWeightsHash,
  DEFAULT_PILLAR_WEIGHTS,
  exportJournalToCsv,
  fitDomainPillarWeights,
  fitPlattCalibration,
  resolveEntryOutcomeGrade,
  resolveOutcomeNumeric,
  wilsonConfidenceInterval,
} from '../engine/journalStats';
import { GlossaryTerm } from './GlossaryTerm';
import { useExperienceMode } from '../utils/experienceMode';
import { localTodayIso } from '../utils/dateTime';
import { computeCompetingRiskAnalysis } from '../engine/survivalAnalysis';
import { SurvivalAnalysisCard } from './SurvivalAnalysisCard';

interface PredictionJournalProps {
  charts: ChartProfilePlaintext[];
  activeChartId: string;
  entries: JournalEntryPlaintext[];
  onCreateEntry: (
    entry: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void>;
  onUpdateEntry: (
    entryId: string,
    updates: Pick<
      JournalEntryPlaintext,
      | 'category'
      | 'techniqueUsed'
      | 'sourceCitation'
      | 'direction'
      | 'targetStartDate'
      | 'targetEndDate'
      | 'priorProbability'
      | 'statement'
    >,
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onResolveEntry: (
    entryId: string,
    statusOrGrade: Exclude<PredictionStatus, 'pending'> | OutcomeGrade,
    outcomeNotes: string,
    gradedBlind?: boolean,
    actualEventDate?: string,
  ) => Promise<void>;
}

const TECHNIQUES = [
  'Master Verdict (4-System)',
  '4-System Event Scanner',
  'Parashari Vimshottari',
  'Yogini Dasha',
  'Ashtottari Dasha',
  'Kalachakra Dasha',
  'Chara Dasha (Jaimini)',
  'Narayana Dasha (Jaimini)',
  'Conditional BPHS Dasha (Shodashottari / Dwadashottari / etc.)',
  'Jaimini Chara Karakas / Arudha / Argala',
  'KP Cuspal Sub-Lord / Significators / RP',
  'Tajika Varshaphala (Muntha / Sahams / Ithasala)',
  'Bhrigu Nandi Nadi / Bhrigu Bindu / BSP',
  '9×9 Sarvatobhadra / Kota / Sudarshana Chakra',
  'Prashna / Ashtamangala / Muhurta',
  'Lal Kitab / Pancha Pakshi / Swara',
  'Ashtakavarga Transit (Gochara)',
  'Shadbala / Vimshopaka',
  'Shodashavarga / D-150',
  'Classical Yoga',
  'Parashari Graha Drishti',
  'Parashari D-9 Navamsha',
  'Bhava Chalit Shift',
  'Parashari Dignity / Combustion',
];

const CATEGORIES = [
  'Career & Authority',
  'Wealth & Finance',
  'Relationships & Marriage',
  'Property & Home',
  'Education & Children',
  'Travel & Relocation',
  'Health',
  'Other',
];

type BreakdownTab = 'technique' | 'domain' | 'dashaLevel' | 'config';

export const PredictionJournal: React.FC<PredictionJournalProps> = ({
  charts,
  activeChartId,
  entries,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onResolveEntry,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | PredictionStatus>('all');
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('technique');
  const [showForm, setShowForm] = useState(false);

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [techniqueUsed, setTechniqueUsed] = useState(TECHNIQUES[0]);
  const [direction, setDirection] = useState<PredictionDirection>('positive');
  const [sourceCitation, setSourceCitation] = useState(
    'BPHS Ch. 46 (Vimshottari Mahadasha / Antardasha)',
  );
  const [targetStartDate, setTargetStartDate] = useState('2027-01-01');
  const [targetEndDate, setTargetEndDate] = useState('2027-06-30');
  const [priorProbability, setPriorProbability] = useState(0.35);
  const [statement, setStatement] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNotes, setResolveNotes] = useState('');
  const [resolveActualDate, setResolveActualDate] = useState('');
  const [resolveChoice, setResolveChoice] = useState<OutcomeGrade>('hit');
  const { isPro } = useExperienceMode();
  const [blindGradingMode, setBlindGradingMode] = useState(false);
  const [showStatsInSimple, setShowStatsInSimple] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState(CATEGORIES[0]);
  const [editTechniqueUsed, setEditTechniqueUsed] = useState(TECHNIQUES[0]);
  const [editDirection, setEditDirection] = useState<PredictionDirection>('positive');
  const [editSourceCitation, setEditSourceCitation] = useState('');
  const [editTargetStartDate, setEditTargetStartDate] = useState('');
  const [editTargetEndDate, setEditTargetEndDate] = useState('');
  const [editPriorProbability, setEditPriorProbability] = useState(0.35);
  const [editStatement, setEditStatement] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeChart = useMemo(
    () => charts.find((c) => c.id === activeChartId) ?? charts[0],
    [charts, activeChartId],
  );

  // Defense-in-depth: strictly isolate predictions to the currently active chart
  const chartEntries = useMemo(
    () => entries.filter((entry) => entry.chartId === activeChartId),
    [entries, activeChartId],
  );

  const accuracyRows = useMemo(() => computeTechniqueAccuracy(chartEntries), [chartEntries]);
  const breakdowns = useMemo(() => computeJournalBreakdowns(chartEntries), [chartEntries]);
  const calibration = useMemo(() => fitPlattCalibration(chartEntries), [chartEntries]);
  const learnedWeights = useMemo(() => fitDomainPillarWeights(chartEntries), [chartEntries]);
  const survivalAnalysis = useMemo(
    () => computeCompetingRiskAnalysis(chartEntries, localTodayIso()),
    [chartEntries],
  );

  const summaryStats = useMemo(() => {
    const scoredPairs: Array<{ prob: number; outcome: number }> = [];
    let fullHits = 0;
    let partialCount = 0;
    let abstentionCount = 0;
    for (const e of chartEntries) {
      const grade = resolveEntryOutcomeGrade(e);
      if (grade === 'partial') partialCount += 1;
      if (grade === 'no_call' || grade === 'unclear') abstentionCount += 1;
      const numeric = resolveOutcomeNumeric(e);
      if (numeric === null) continue;
      if (grade === 'hit') fullHits += 1;
      scoredPairs.push({
        prob:
          typeof e.predictionSnapshot?.rawScore === 'number'
            ? e.predictionSnapshot.rawScore / 100
            : e.priorProbability,
        outcome: numeric,
      });
    }
    const decidedCount = scoredPairs.length;
    const hitRate =
      decidedCount > 0 ? scoredPairs.reduce((acc, p) => acc + p.outcome, 0) / decidedCount : 0;
    const ci = wilsonConfidenceInterval(Math.round(hitRate * decidedCount), decidedCount);
    const brier = computeBrierScore(scoredPairs);
    const logLoss = computeLogLoss(scoredPairs);
    const timingStats = computeTimingErrorStats(chartEntries);
    return {
      decidedCount,
      hits: fullHits,
      partialCount,
      abstentionCount,
      hitRate,
      ci,
      brier,
      logLoss,
      timingStats,
    };
  }, [chartEntries]);

  const filteredEntries = useMemo(() => {
    if (filterStatus === 'all') return chartEntries;
    return chartEntries.filter((e) => e.status === filterStatus);
  }, [chartEntries, filterStatus]);

  const activeBreakdownRows: JournalDimensionRow[] = useMemo(() => {
    if (breakdownTab === 'domain') return breakdowns.byDomain;
    if (breakdownTab === 'dashaLevel') return breakdowns.byDashaLevel;
    if (breakdownTab === 'config') return breakdowns.byConfig;
    return breakdowns.byTechnique.map((t) => ({
      key: t.technique,
      label: t.technique,
      totalLogged: t.totalLogged,
      decidedCount: t.decidedCount,
      hitCount: t.hitCount,
      missCount: t.missCount,
      observedHitRate: t.observedHitRate,
      wilsonLow: t.wilsonLow ?? null,
      wilsonHigh: t.wilsonHigh ?? null,
      brierScore: t.brierScore ?? null,
    }));
  }, [breakdownTab, breakdowns]);

  function handleExportCsv() {
    const csv = exportJournalToCsv(chartEntries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeSlug = (activeChart?.displayName ?? activeChartId)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `siddhanta-journal-${safeSlug || 'chart'}-${localTodayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (statement.trim().length < 10) {
      setFormError('Write a specific, falsifiable prediction statement (at least 10 characters).');
      return;
    }
    if (!sourceCitation.trim()) {
      setFormError('Cite the classical text or rule behind this prediction.');
      return;
    }
    if (targetEndDate < targetStartDate) {
      setFormError('Target end date must be on or after the target start date.');
      return;
    }

    const linkedChart = activeChart;
    if (!linkedChart) {
      setFormError('Select a valid chart.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateEntry({
        chartId: linkedChart.id,
        chartName: linkedChart.displayName,
        category,
        techniqueUsed,
        sourceCitation: sourceCitation.trim(),
        direction,
        targetStartDate,
        targetEndDate,
        priorProbability,
        statement: statement.trim(),
        predictionSnapshot: {
          engineVersion: 'siddhanta-sweph-v2',
          config: linkedChart.config,
          configHash: computeConfigHash(linkedChart.config),
          weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
          rawScore: Math.round(priorProbability * 100),
          uncertaintyMinutes: linkedChart.uncertaintyMinutes ?? 5,
          sourceType: 'manual',
        },
      });
      setStatement('');
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save prediction entry.');
    } finally {
      setSubmitting(false);
    }
  }

  function startEditing(entry: JournalEntryPlaintext) {
    setResolvingId(null);
    setConfirmDeleteId(null);
    setEditingId(entry.id);
    setEditCategory(entry.category);
    setEditTechniqueUsed(entry.techniqueUsed);
    setEditDirection(entry.direction ?? 'neutral');
    setEditSourceCitation(entry.sourceCitation);
    setEditTargetStartDate(entry.targetStartDate);
    setEditTargetEndDate(entry.targetEndDate);
    setEditPriorProbability(entry.priorProbability);
    setEditStatement(entry.statement);
    setEditError(null);
  }

  async function handleEditSubmit(e: React.FormEvent, entryId: string) {
    e.preventDefault();
    setEditError(null);

    if (editStatement.trim().length < 10) {
      setEditError('Write a specific, falsifiable prediction statement (at least 10 characters).');
      return;
    }
    if (!editSourceCitation.trim()) {
      setEditError('Cite the classical text or rule behind this prediction.');
      return;
    }
    if (editTargetEndDate < editTargetStartDate) {
      setEditError('Target end date must be on or after the target start date.');
      return;
    }

    setSubmitting(true);
    try {
      await onUpdateEntry(entryId, {
        category: editCategory,
        techniqueUsed: editTechniqueUsed,
        sourceCitation: editSourceCitation.trim(),
        direction: editDirection,
        targetStartDate: editTargetStartDate,
        targetEndDate: editTargetEndDate,
        priorProbability: editPriorProbability,
        statement: editStatement.trim(),
      });
      setEditingId(null);
      setEditError(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update prediction entry.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteConfirm(entryId: string) {
    setSubmitting(true);
    try {
      await onDeleteEntry(entryId);
      setConfirmDeleteId(null);
      if (editingId === entryId) setEditingId(null);
      if (resolvingId === entryId) setResolvingId(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResolveSubmit(entryId: string) {
    setSubmitting(true);
    try {
      const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(resolveActualDate.trim())
        ? resolveActualDate.trim()
        : undefined;
      await onResolveEntry(
        entryId,
        resolveChoice,
        resolveNotes,
        blindGradingMode,
        cleanDate,
      );
      setResolvingId(null);
      setResolveNotes('');
      setResolveActualDate('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Primary Actions */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            Empirical Prediction Journal &amp; Calibration
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-2xl">
            Scoped exclusively to{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {activeChart?.displayName ?? 'Active Chart'}
            </span>
            . Predictions are timestamped with engine snapshots, can be edited or deleted at any
            time, and resolved outcomes fit Platt logistic calibration and Brier accuracy metrics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {chartEntries.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {showForm ? 'Close Form' : 'Log Prediction'}
          </button>
        </div>
      </div>

      {/* Calibration Summary + Reliability Diagram (Always open in Pro, toggleable in Simple) */}
      {!isPro && !showStatsInSimple && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-primary)]">
              Accuracy Stats &amp; Calibration Charts
            </span>{' '}
            {summaryStats.decidedCount > 0
              ? `· ${Math.round(summaryStats.hitRate * 100)}% hit rate (n=${summaryStats.decidedCount})`
              : '· Track Brier score and reliability curves as you grade outcomes'}
          </div>
          <button
            type="button"
            onClick={() => setShowStatsInSimple(true)}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--accent-primary)] font-medium hover:border-[var(--accent-primary)]"
          >
            Show stats
          </button>
        </section>
      )}
      {(isPro || showStatsInSimple) && (
      <>
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Calibration &amp; Probabilistic Skill
            </h3>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              n={summaryStats.decidedCount} decided (Hit/Miss)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Observed Hit Rate
              </div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                {summaryStats.decidedCount > 0
                  ? `${Math.round(summaryStats.hitRate * 100)}%`
                  : '—'}
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {summaryStats.decidedCount > 0 && summaryStats.ci ? (
                  <GlossaryTerm
                    termKey="wilson_ci"
                    label={`95% CI: ${Math.round(summaryStats.ci.low * 100)}–${Math.round(summaryStats.ci.high * 100)}% (n=${summaryStats.decidedCount})`}
                  />
                ) : (
                  'Grade outcomes to measure'
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <GlossaryTerm termKey="brier_score" label="Brier Score" />
              </div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                {summaryStats.brier !== null ? summaryStats.brier.toFixed(3) : '—'}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                {calibration.isCalibrated && calibration.brierScore !== null
                  ? `Calibrated: ${calibration.brierScore.toFixed(3)} · Base: ${calibration.baselineBrierScore?.toFixed(3) ?? '0.250'}`
                  : 'Lower is better (0.250 = chance)'}
              </div>
              {summaryStats.logLoss !== null && (
                <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  Log-Loss: {summaryStats.logLoss.toFixed(3)}
                  {calibration.isCalibrated && calibration.logLoss !== null && calibration.logLoss !== undefined
                    ? ` (Platt ${calibration.logLoss.toFixed(3)})`
                    : ''}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <GlossaryTerm termKey="platt_calibration" label="Platt Logistic Model" />
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {calibration.isCalibrated
                  ? 'Calibrated & Active'
                  : `Pending (${calibration.sampleSize}/${calibration.minSampleSize})`}
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {calibration.isCalibrated
                  ? `a=${calibration.slopeA.toFixed(2)}, b=${calibration.interceptB.toFixed(2)}`
                  : 'Scores shown as 0–100 Index'}
              </div>
              {(summaryStats.partialCount > 0 || summaryStats.abstentionCount > 0) && (
                <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                  Partial: {summaryStats.partialCount} · Abstain/Unclear: {summaryStats.abstentionCount}
                </div>
              )}
            </div>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{calibration.summary}</p>

          {(calibration.expectedCalibrationError !== null &&
            calibration.expectedCalibrationError !== undefined) ||
          (calibration.prospectiveCount ?? 0) > 0 ||
          (calibration.blindGradedCount ?? 0) > 0 ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
              {calibration.expectedCalibrationError !== null &&
                calibration.expectedCalibrationError !== undefined && (
                  <span>ECE: {calibration.expectedCalibrationError.toFixed(3)}</span>
                )}
              {calibration.calibrationInTheLarge !== null &&
                calibration.calibrationInTheLarge !== undefined && (
                  <span>
                    CITL: {calibration.calibrationInTheLarge >= 0 ? '+' : ''}
                    {calibration.calibrationInTheLarge.toFixed(3)}
                    {calibration.calibrationInTheLarge < -0.05
                      ? ' (overconfident)'
                      : calibration.calibrationInTheLarge > 0.05
                        ? ' (underconfident)'
                        : ' (centered)'}
                  </span>
                )}
              <span>
                Prospective: {calibration.prospectiveCount ?? 0} · Blind-graded:{' '}
                {calibration.blindGradedCount ?? 0}
              </span>
              {summaryStats.timingStats.sampleSize > 0 && (
                <span>
                  Timing MAE: {summaryStats.timingStats.maeDays?.toFixed(1)}d
                  {summaryStats.timingStats.meanSignedErrorDays !== null
                    ? ` (bias ${summaryStats.timingStats.meanSignedErrorDays >= 0 ? '+' : ''}${summaryStats.timingStats.meanSignedErrorDays.toFixed(1)}d)`
                    : ''}{' '}
                  · In window:{' '}
                  {Math.round((summaryStats.timingStats.withinWindowRate ?? 0) * 100)}% (n=
                  {summaryStats.timingStats.sampleSize})
                </span>
              )}
            </div>
          ) : null}

          {calibration.isCalibrated && (
            <div className="pt-2.5 border-t border-[var(--border-faint)] space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Domain-Specific Calibration Curves
              </div>
              {calibration.byDomainCurves && calibration.byDomainCurves.length > 0 ? (
                <div className="space-y-1">
                  {calibration.byDomainCurves.map((curve) => (
                    <div
                      key={curve.domainKey}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]"
                    >
                      <span className="font-medium text-[var(--text-primary)] capitalize">
                        {curve.domainKey}
                        <span
                          className={`ml-1.5 text-[10px] font-normal ${
                            curve.isCalibrated
                              ? 'text-[var(--tone-positive)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {curve.isCalibrated ? 'active' : 'global retained'}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-[var(--text-muted)]">
                        n={curve.sampleSize} · 5-fold Brier{' '}
                        {curve.brierScore !== null ? curve.brierScore.toFixed(3) : '—'} vs global{' '}
                        {curve.globalBrierScoreOnDomain !== null
                          ? curve.globalBrierScoreOnDomain.toFixed(3)
                          : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Domain curves unlock once a single domain has at least{' '}
                  {Math.max(12, calibration.minSampleSize)} graded outcomes with both hits and
                  misses; until then the global curve is used and shown with its wider interval.
                </p>
              )}
            </div>
          )}
        </div>

        {/* SVG Reliability Diagram */}
        <div className="lg:col-span-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Reliability Diagram
            </h3>
            <span className="text-[11px] text-[var(--text-muted)]">Predicted vs. Observed</span>
          </div>

          {calibration.reliabilityBins.some((b) => b.count > 0) ? (
            <svg
              viewBox="0 0 260 175"
              className="w-full h-44 block"
              aria-label="Calibration reliability diagram comparing predicted probability to observed hit frequency"
            >
              {/* Plot frame */}
              <rect
                x={36}
                y={12}
                width={208}
                height={132}
                fill="var(--bg-subtle)"
                stroke="var(--border-subtle)"
                strokeWidth={1}
              />
              {/* Perfect calibration diagonal */}
              <line
                x1={36}
                y1={144}
                x2={244}
                y2={12}
                stroke="var(--text-muted)"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              {/* Calibration curve points */}
              {calibration.reliabilityBins
                .filter((b) => b.count > 0)
                .map((b) => {
                  const cx = 36 + b.meanPredictedProb * 208;
                  const cy = 144 - b.observedHitRate * 132;
                  return (
                    <g key={b.binLabel}>
                      <circle cx={cx} cy={cy} r={4.5} fill="var(--accent-primary)" />
                      <text
                        x={cx}
                        y={Math.max(22, cy - 8)}
                        textAnchor="middle"
                        fill="var(--text-primary)"
                        style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '8.5px' }}
                      >
                        n={b.count}
                      </text>
                    </g>
                  );
                })}
              {/* Axis labels */}
              <text
                x={140}
                y={166}
                textAnchor="middle"
                fill="var(--text-muted)"
                style={{ fontSize: '9px' }}
              >
                Predicted Probability (0% → 100%)
              </text>
              <text
                x={12}
                y={80}
                textAnchor="middle"
                transform="rotate(-90 12 80)"
                fill="var(--text-muted)"
                style={{ fontSize: '9px' }}
              >
                Observed Hit %
              </text>
            </svg>
          ) : (
            <div className="h-44 rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-subtle)] flex items-center justify-center p-4 text-center text-xs text-[var(--text-muted)]">
              Log and resolve Hit/Miss predictions to plot your empirical reliability curve against
              the diagonal perfection line.
            </div>
          )}
        </div>
      </section>
      <SurvivalAnalysisCard analysis={survivalAnalysis} />
      </>
      )}

      {/* New Prediction Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-border)] p-5 space-y-4"
        >
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Record Pre-Event Prediction
            </h3>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              Creation date &amp; config locked on save
            </span>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] px-3 py-2"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="block">
              <span className="text-xs font-medium text-[var(--text-primary)]">Chart (locked)</span>
              <div className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] truncate">
                {activeChart?.displayName ?? 'Active Chart'}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-primary)]">Technique</span>
              <select
                value={techniqueUsed}
                onChange={(e) => setTechniqueUsed(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {TECHNIQUES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-primary)]">Domain / Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-primary)]">Direction</span>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as PredictionDirection)}
                className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="positive">Positive / Favorable</option>
                <option value="negative">Negative / Friction</option>
                <option value="neutral">Neutral / Shift</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <label className="block md:col-span-2">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Rule &amp; Classical Source Citation
              </span>
              <input
                type="text"
                value={sourceCitation}
                onChange={(e) => setSourceCitation(e.target.value)}
                placeholder="e.g., BPHS Ch. 46 — 10th lord Antardasha"
                className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-primary)]">Window Start</span>
              <input
                type="date"
                value={targetStartDate}
                onChange={(e) => setTargetStartDate(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--text-primary)]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-primary)]">Window End</span>
              <input
                type="date"
                value={targetEndDate}
                onChange={(e) => setTargetEndDate(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--text-primary)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <label className="block md:col-span-3">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Specific Falsifiable Prediction Statement
              </span>
              <textarea
                rows={2}
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                placeholder="State the concrete observable event expected within the target window..."
                className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Forecast / Base-Rate Prior ({Math.round(priorProbability * 100)}%)
              </span>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.05}
                value={priorProbability}
                onChange={(e) => setPriorProbability(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--accent-primary)]"
              />
              <span className="block text-[11px] text-[var(--text-muted)]">
                Probability before outcome
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {submitting ? 'Saving…' : 'Lock & Save Prediction'}
            </button>
          </div>
        </form>
      )}

      {/* Multi-Dimension Accuracy Breakdown (Technique / Domain / Dasha Level / Config) */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Accuracy Breakdown (with Wilson 95% CI &amp; Brier Score)
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Sample size (n) shown next to every hit rate
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Accuracy breakdown dimensions"
            className="flex flex-wrap items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl border border-[var(--border-subtle)] text-xs"
          >
            {(
              [
                { id: 'technique', label: 'By Technique' },
                { id: 'domain', label: 'By Domain' },
                { id: 'dashaLevel', label: 'By Dasha Level' },
                { id: 'config', label: 'By Config' },
              ] as Array<{ id: BreakdownTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={breakdownTab === t.id}
                onClick={() => setBreakdownTab(t.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${
                  breakdownTab === t.id
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-[var(--border-faint)]">
          {activeBreakdownRows.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              No predictions logged yet. Use one-click Log on any Verdict or Event Scanner card.
            </div>
          ) : (
            activeBreakdownRows.map((row) => (
              <div key={row.key} className="p-4 space-y-1.5 text-xs">
                <div className="font-semibold text-[var(--text-primary)]">{row.label}</div>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums text-[11px]">
                  <span>
                    Hit Rate:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {row.observedHitRate !== null
                        ? `${(row.observedHitRate * 100).toFixed(1)}% (n=${row.decidedCount})`
                        : `— (n=0)`}
                    </strong>
                  </span>
                  <span className="text-[var(--text-muted)]">
                    Brier: {row.brierScore !== null ? row.brierScore.toFixed(3) : '—'}
                  </span>
                </div>
                {row.wilsonLow !== null && row.wilsonHigh !== null && (
                  <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    95% CI: {Math.round(row.wilsonLow * 100)}–{Math.round(row.wilsonHigh * 100)}% ·
                    Hits {row.hitCount} / Miss {row.missCount} / Total {row.totalLogged}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Group</th>
                <th className="py-2.5 px-3 text-right">Logged</th>
                <th className="py-2.5 px-3 text-right">Hit / Miss</th>
                <th className="py-2.5 px-3 text-right">Hit Rate (n)</th>
                <th className="py-2.5 px-3 text-right">Wilson 95% CI</th>
                <th className="py-2.5 px-4 text-right">Brier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {activeBreakdownRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No predictions logged yet. Record pre-event predictions to measure accuracy.
                  </td>
                </tr>
              ) : (
                activeBreakdownRows.map((row) => (
                  <tr key={row.key} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2.5 px-4 font-medium text-[var(--text-primary)]">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                      {row.totalLogged}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                      <span className="text-[var(--tone-positive)]">{row.hitCount}</span> /{' '}
                      <span className="text-[var(--tone-danger)]">{row.missCount}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                      {row.observedHitRate !== null
                        ? `${(row.observedHitRate * 100).toFixed(1)}% (n=${row.decidedCount})`
                        : '— (n=0)'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
                      {row.wilsonLow !== null && row.wilsonHigh !== null
                        ? `${Math.round(row.wilsonLow * 100)}–${Math.round(row.wilsonHigh * 100)}%`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
                      {row.brierScore !== null ? row.brierScore.toFixed(3) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Binomial Lift Sub-Note for Technique Tab */}
        {breakdownTab === 'technique' && accuracyRows.length > 0 && (
          <div className="px-5 py-3 border-t border-[var(--border-faint)] bg-[var(--bg-subtle)]/50 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono text-[var(--text-muted)]">
            {accuracyRows.slice(0, 4).map((r) => (
              <span key={r.technique}>
                {r.technique}: lift{' '}
                {r.liftOverChance !== null
                  ? `${r.liftOverChance >= 0 ? '+' : ''}${(r.liftOverChance * 100).toFixed(1)}%`
                  : '—'}
                {r.binomialPValue !== null ? ` (p=${r.binomialPValue.toFixed(3)})` : ''}
                {r.logLoss !== null && r.logLoss !== undefined ? ` · LL=${r.logLoss.toFixed(3)}` : ''}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Per-Technique Calibration Curves & L2-Regularized Learned Pillar Weights */}
      {((calibration.byTechniqueCurves && calibration.byTechniqueCurves.length > 0) ||
        learnedWeights.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {calibration.byTechniqueCurves && calibration.byTechniqueCurves.length > 0 && (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Per-Technique Calibration (Brier &amp; Log-Loss)
              </h3>
              <div className="space-y-2 text-xs font-mono tabular-nums">
                {calibration.byTechniqueCurves.map((c) => (
                  <div
                    key={c.technique}
                    className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-sans font-medium text-[var(--text-primary)]">{c.technique}</span>
                    <span className="text-[var(--text-muted)]">
                      n={c.sampleSize} · Brier {c.brierScore !== null ? c.brierScore.toFixed(3) : '—'} · LL{' '}
                      {c.logLoss !== null ? c.logLoss.toFixed(3) : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {learnedWeights.length > 0 && (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Cross-Validated Domain Pillar Weights (L2-Regularized)
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Shrunk toward classical baseline weights. Learned weights are applied only when out-of-fold Brier score beats the fixed defaults and enough graded entries exist.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                      <th className="py-1.5 pr-2 font-sans">Domain</th>
                      <th className="py-1.5 px-2 text-right">n</th>
                      <th className="py-1.5 px-2 text-right">BPHS</th>
                      <th className="py-1.5 px-2 text-right">Jaimini</th>
                      <th className="py-1.5 px-2 text-right">KP</th>
                      <th className="py-1.5 pl-2 text-right">Transit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {learnedWeights.map((lw) => (
                      <tr key={lw.domainKey}>
                        <td className="py-1.5 pr-2 font-sans text-[var(--text-primary)]">
                          {lw.domainKey}
                          {!lw.isReliable && (
                            <span className="ml-1 text-[10px] text-[var(--text-muted)]">
                              ({lw.sampleSize < 8 ? 'low n' : 'held-out flat'})
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-right">{lw.sampleSize}</td>
                        <td className="py-1.5 px-2 text-right">{(lw.weights.parashari * 100).toFixed(0)}%</td>
                        <td className="py-1.5 px-2 text-right">{(lw.weights.jaimini * 100).toFixed(0)}%</td>
                        <td className="py-1.5 px-2 text-right">{(lw.weights.kp * 100).toFixed(0)}%</td>
                        <td className="py-1.5 pl-2 text-right">{(lw.weights.transit * 100).toFixed(0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Filterable Entries List */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Logged Predictions ({filteredEntries.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] cursor-pointer select-none px-2 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
              <input
                type="checkbox"
                checked={blindGradingMode}
                onChange={(e) => setBlindGradingMode(e.target.checked)}
                className="accent-[var(--accent-primary)]"
              />
              Blind grading mode
            </label>
            <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl border border-[var(--border-subtle)]">
              {(['all', 'pending', 'hit', 'miss', 'unclear'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs capitalize transition-colors whitespace-nowrap ${
                    filterStatus === st
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[var(--border-faint)]">
          {filteredEntries.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              No predictions logged for {activeChart?.displayName ?? 'this chart'} match this filter.
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isResolving = resolvingId === entry.id;
              const isEditing = editingId === entry.id;
              const isConfirmingDelete = confirmDeleteId === entry.id;
              const snap = entry.predictionSnapshot;
              const hideScoreBlind = blindGradingMode && entry.status === 'pending';
              const displayGrade = resolveEntryOutcomeGrade(entry);
              return (
                <article key={entry.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {entry.chartName}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{entry.techniqueUsed}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{entry.category}</span>
                      {!hideScoreBlind && entry.direction && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={`capitalize font-medium ${
                              entry.direction === 'positive'
                                ? 'text-[var(--tone-positive)]'
                                : entry.direction === 'negative'
                                  ? 'text-[var(--tone-danger)]'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {entry.direction}
                          </span>
                        </>
                      )}
                      {!hideScoreBlind && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            Prior {Math.round(entry.priorProbability * 100)}%
                          </span>
                        </>
                      )}
                    </div>
                    <div className="text-xs font-mono tabular-nums">
                      {displayGrade === 'hit' && (
                        <span className="inline-flex items-center gap-1 text-[var(--tone-positive)] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Hit
                        </span>
                      )}
                      {displayGrade === 'partial' && (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-primary)] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Partial Hit
                        </span>
                      )}
                      {displayGrade === 'miss' && (
                        <span className="inline-flex items-center gap-1 text-[var(--tone-danger)] font-semibold">
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Miss
                        </span>
                      )}
                      {displayGrade === 'no_call' && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-muted)] font-semibold">
                          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Abstain / No Call
                        </span>
                      )}
                      {displayGrade === 'unclear' && (
                        <span className="inline-flex items-center gap-1 text-[var(--tone-warning)] font-semibold">
                          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Unclear
                        </span>
                      )}
                      {displayGrade === 'pending' && (
                        <span className="text-[var(--accent-primary)] font-medium">
                          Pending Outcome
                        </span>
                      )}
                      {entry.gradedBlind && (
                        <span className="ml-2 text-[10px] text-[var(--text-muted)]">[blind]</span>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => void handleEditSubmit(e, entry.id)}
                      className="rounded-xl p-4 bg-[var(--bg-subtle)] border border-[var(--accent-border)] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          Edit Logged Prediction
                        </span>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          Chart locked · Original log date preserved
                        </span>
                      </div>

                      {editError && (
                        <div
                          role="alert"
                          className="rounded-lg text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] px-3 py-1.5"
                        >
                          {editError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Technique
                          </span>
                          <select
                            value={editTechniqueUsed}
                            onChange={(e) => setEditTechniqueUsed(e.target.value)}
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          >
                            {(TECHNIQUES.includes(editTechniqueUsed)
                              ? TECHNIQUES
                              : [editTechniqueUsed, ...TECHNIQUES]
                            ).map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Domain / Category
                          </span>
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          >
                            {(CATEGORIES.includes(editCategory)
                              ? CATEGORIES
                              : [editCategory, ...CATEGORIES]
                            ).map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Direction
                          </span>
                          <select
                            value={editDirection}
                            onChange={(e) => setEditDirection(e.target.value as PredictionDirection)}
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          >
                            <option value="positive">Positive / Favorable</option>
                            <option value="negative">Negative / Friction</option>
                            <option value="neutral">Neutral / Shift</option>
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <label className="block md:col-span-2">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Source Citation
                          </span>
                          <input
                            type="text"
                            value={editSourceCitation}
                            onChange={(e) => setEditSourceCitation(e.target.value)}
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Window Start
                          </span>
                          <input
                            type="date"
                            value={editTargetStartDate}
                            onChange={(e) => setEditTargetStartDate(e.target.value)}
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Window End
                          </span>
                          <input
                            type="date"
                            value={editTargetEndDate}
                            onChange={(e) => setEditTargetEndDate(e.target.value)}
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                        <label className="block md:col-span-3">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Prediction Statement
                          </span>
                          <textarea
                            rows={2}
                            value={editStatement}
                            onChange={(e) => setEditStatement(e.target.value)}
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Prior ({Math.round(editPriorProbability * 100)}%)
                          </span>
                          <input
                            type="range"
                            min={0.05}
                            max={0.95}
                            step={0.05}
                            value={editPriorProbability}
                            onChange={(e) => setEditPriorProbability(Number(e.target.value))}
                            className="mt-2 w-full accent-[var(--accent-primary)]"
                          />
                        </label>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                        >
                          {submitting ? 'Saving…' : 'Save Changes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditError(null);
                          }}
                          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed max-w-3xl">
                      {hideScoreBlind
                        ? `[Blind grading active — score & forecast text hidden until verdict is locked. Target window: ${entry.targetStartDate} → ${entry.targetEndDate}]`
                        : entry.statement}
                    </p>
                  )}

                  {snap && !hideScoreBlind && !isEditing && (
                    <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] flex flex-wrap gap-x-2 gap-y-0.5">
                      <span>Engine: {snap.engineVersion}</span>
                      {snap.config && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {snap.config.ayanamsa}/{snap.config.houseSystem}/{snap.config.nodeMode}
                          </span>
                        </>
                      )}
                      {snap.configHash && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>cfg:{snap.configHash.slice(0, 6)}</span>
                        </>
                      )}
                      {snap.dashaLevel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Dasha: {snap.dashaLevel}</span>
                        </>
                      )}
                      {snap.rawScore !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Raw Index: {snap.rawScore}/100</span>
                        </>
                      )}
                      {snap.uncertaintyMinutes !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>±{snap.uncertaintyMinutes}m</span>
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <div>
                      Source: <span className="text-[var(--text-primary)]">{entry.sourceCitation}</span>
                    </div>
                    <div className="font-mono tabular-nums">
                      Logged {entry.loggedAtIso.slice(0, 10)} · Target {entry.targetStartDate} →{' '}
                      {entry.targetEndDate}
                    </div>
                  </div>

                  {(entry.outcomeNotes || entry.actualEventDate) && !isResolving && (
                    <p className="rounded-lg text-xs text-[var(--text-muted)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2">
                      Outcome note ({entry.resolvedAtIso?.slice(0, 10) ?? 'resolved'}
                      {entry.actualEventDate ? ` · Actual event: ${entry.actualEventDate}` : ''}):{' '}
                      {entry.outcomeNotes || '—'}
                    </p>
                  )}

                  {!isResolving && !isEditing && (
                    <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
                      {entry.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setConfirmDeleteId(null);
                              setResolvingId(entry.id);
                              setResolveChoice('hit');
                              setResolveNotes(entry.outcomeNotes ?? '');
                              setResolveActualDate(entry.actualEventDate ?? '');
                            }}
                            className="text-xs font-medium text-[var(--accent-primary)] hover:underline underline-offset-4"
                          >
                            Grade Outcome (Hit / Partial / Miss / No Call / Unclear)
                          </button>

                          {!hideScoreBlind && (
                            <button
                              type="button"
                              onClick={() => startEditing(entry)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              Edit
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                          Verdict locked (pre-event integrity)
                        </span>
                      )}

                      {isConfirmingDelete ? (
                        <span className="inline-flex items-center gap-2 text-xs">
                          <span className="text-[var(--tone-danger)] font-medium">
                            Delete this prediction?
                          </span>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleDeleteConfirm(entry.id)}
                            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--tone-danger)] text-white hover:opacity-90 disabled:opacity-50"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setResolvingId(null);
                            setConfirmDeleteId(entry.id);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--tone-danger)] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  )}

                  {isResolving && (
                    <div className="mt-3 rounded-xl p-4 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-3">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          Outcome Verdict:
                        </span>
                        {(
                          [
                            { id: 'hit', label: 'Hit (1.0)' },
                            { id: 'partial', label: 'Partial Hit (0.5)' },
                            { id: 'miss', label: 'Miss (0.0)' },
                            { id: 'no_call', label: 'No Call / Abstain' },
                            { id: 'unclear', label: 'Unclear' },
                          ] as Array<{ id: OutcomeGrade; label: string }>
                        ).map((opt) => (
                          <label
                            key={opt.id}
                            className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                          >
                            <input
                              type="radio"
                              name={`resolve-${entry.id}`}
                              checked={resolveChoice === opt.id}
                              onChange={() => setResolveChoice(opt.id)}
                              className="accent-[var(--accent-primary)]"
                            />
                            {opt.label}
                          </label>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                        <input
                          type="text"
                          value={resolveNotes}
                          onChange={(e) => setResolveNotes(e.target.value)}
                          placeholder="Evidence or observation notes..."
                          className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                        />
                        <label className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                          <span>Actual date (optional)</span>
                          <input
                            type="date"
                            value={resolveActualDate}
                            onChange={(e) => setResolveActualDate(e.target.value)}
                            aria-label="Actual event date (optional)"
                            className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                          />
                        </label>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleResolveSubmit(entry.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)]"
                        >
                          Confirm &amp; Lock Verdict
                        </button>
                        <button
                          type="button"
                          onClick={() => setResolvingId(null)}
                          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
