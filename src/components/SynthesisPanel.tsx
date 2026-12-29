import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  JournalEntryPlaintext,
  SynthesisDomainId,
  SynthesisResult,
} from '../shared/types';
import { SYNTHESIS_DOMAINS } from '../engine/synthesis';
import {
  computeConfigHash,
  computeWeightsHash,
  DEFAULT_PILLAR_WEIGHTS,
  resolveAgeYearsAtDate,
  resolveDomainBaseRatePrior,
} from '../engine/journalStats';
import { localTodayIso } from '../utils/dateTime';
import { useExperienceMode } from '../utils/experienceMode';
import { EthicalRemediesView } from './EthicalRemediesView';
import { getCachedSynthesis, setCachedSynthesis } from './synthesis/synthesisExport';
import { SynthesisAssessmentsSection } from './synthesis/SynthesisAssessmentsSection';
import { SynthesisHorizonTable } from './synthesis/SynthesisHorizonTable';

interface SynthesisPanelProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  calcResult: CalculationResult;
  asOfDateIso?: string;
  asOfTimeStr?: string;
  observerTimezone?: string;
  /** Journal outcomes used to anchor uncalibrated saves to domain base rates. */
  journalEntries?: JournalEntryPlaintext[];
  onOpenSensitivity: () => void;
  onCreateJournalEntry: (
    draft: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void> | void;
}

type SynthesisSubTab = 'synthesis' | 'remedies';

const VERDICT_STYLE: Record<
  SynthesisResult['verdict'],
  { text: string; bg: string; border: string }
> = {
  Favorable: {
    text: 'text-[var(--tone-positive)]',
    bg: 'bg-[var(--tone-positive-bg)]',
    border: 'border-[var(--tone-positive-border)]',
  },
  'Moderately Favorable': {
    text: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-wash)]',
    border: 'border-[var(--accent-border)]',
  },
  Mixed: {
    text: 'text-[var(--tone-warning)]',
    bg: 'bg-[var(--tone-warning-bg)]',
    border: 'border-[var(--tone-warning-border)]',
  },
  Challenging: {
    text: 'text-[var(--tone-danger)]',
    bg: 'bg-[var(--tone-danger-bg)]',
    border: 'border-[var(--tone-danger-border)]',
  },
  'Cannot be judged': {
    text: 'text-[var(--tone-danger)]',
    bg: 'bg-[var(--tone-danger-bg)]',
    border: 'border-[var(--tone-danger-border)]',
  },
};

export const SynthesisPanel: React.FC<SynthesisPanelProps> = ({
  activeChart,
  config,
  calcResult,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  journalEntries = [],
  onOpenSensitivity,
  onCreateJournalEntry,
}) => {
  const { isPro } = useExperienceMode();
  const [subTab, setSubTab] = useState<SynthesisSubTab>('synthesis');
  const [selectedDomain, setSelectedDomain] = useState<SynthesisDomainId>('career_promotion');
  const [questionText, setQuestionText] = useState<string>(SYNTHESIS_DOMAINS[0].defaultQuestion);
  const [useCustomTextOnly, setUseCustomTextOnly] = useState<boolean>(false);
  const [startDateIso, setStartDateIso] = useState<string>(
    () => asOfDateIso ?? localTodayIso(observerTimezone),
  );
  const [horizonMonths, setHorizonMonths] = useState<6 | 12 | 24>(12);
  const [includeRulingPlanets, setIncludeRulingPlanets] = useState<boolean>(true);
  const [showCitations, setShowCitations] = useState<boolean>(isPro);

  useEffect(() => {
    setShowCitations(isPro);
  }, [isPro]);

  useEffect(() => {
    if (asOfDateIso) {
      setStartDateIso(asOfDateIso);
    }
  }, [asOfDateIso]);

  const [result, setResult] = useState<SynthesisResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [loggedConfirm, setLoggedConfirm] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runSynthesis = useCallback(
    async (opts: {
      qText: string;
      domId?: SynthesisDomainId;
      start: string;
      horizon: 6 | 12 | 24;
      includeRp: boolean;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const cacheKey = JSON.stringify([
        activeChart.id,
        activeChart.birthDate,
        activeChart.birthTime,
        activeChart.latitude,
        activeChart.longitude,
        config,
        opts.qText,
        opts.domId ?? '',
        opts.start,
        asOfTimeStr ? asOfTimeStr.slice(0, 5) : '',
        observerTimezone ?? '',
        opts.horizon,
        opts.includeRp,
      ]);

      const cached = getCachedSynthesis(cacheKey);
      if (cached) {
        setResult(cached);
        setError(null);
        setLoggedConfirm(null);
        setIsDirty(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setLoggedConfirm(null);
      try {
        const res = await fetch('/api/ephemeris/synthesis', {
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
              uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
              manualIanaZone: activeChart.manualIanaZone,
            },
            config,
            questionText: opts.qText,
            domainId: opts.domId,
            startDateIso: opts.start,
            startTimeStr: asOfTimeStr,
            observerTimezone,
            horizonMonths: opts.horizon,
            includeRulingPlanets: opts.includeRp,
          }),
        });
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) {
          throw new Error(data.error || 'Synthesis calculation failed.');
        }
        const parsed = data as SynthesisResult;
        setCachedSynthesis(cacheKey, parsed);
        setResult(parsed);
        setIsDirty(false);
      } catch (err) {
        if (!controller.signal.aborted && (err as Error)?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to run multi-book synthesis.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [activeChart, config, asOfTimeStr, observerTimezone],
  );

  // Auto-run synthesis when active chart or calculation config changes
  useEffect(() => {
    void runSynthesis({
      qText: questionText,
      domId: useCustomTextOnly ? undefined : selectedDomain,
      start: startDateIso,
      horizon: horizonMonths,
      includeRp: includeRulingPlanets,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChart.id, config]);

  function handleSelectDomain(domId: SynthesisDomainId) {
    const spec = SYNTHESIS_DOMAINS.find((d) => d.id === domId);
    if (!spec) return;
    setSelectedDomain(domId);
    setUseCustomTextOnly(false);
    setQuestionText(spec.defaultQuestion);
    void runSynthesis({
      qText: spec.defaultQuestion,
      domId,
      start: startDateIso,
      horizon: horizonMonths,
      includeRp: includeRulingPlanets,
    });
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = questionText.trim();
    const activeSpec = SYNTHESIS_DOMAINS.find((d) => d.id === selectedDomain);
    const isExactDefault = activeSpec && trimmed === activeSpec.defaultQuestion;
    const explicitDomain = isExactDefault && !useCustomTextOnly ? selectedDomain : undefined;
    void runSynthesis({
      qText: trimmed,
      domId: explicitDomain,
      start: startDateIso,
      horizon: horizonMonths,
      includeRp: includeRulingPlanets,
    });
  }

  async function handleLogToJournal() {
    if (!result || result.verdict === 'Cannot be judged') return;
    const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, result.startDateIso);
    const baseRatePrior = resolveDomainBaseRatePrior(
      journalEntries,
      result.matchedDomainLabel,
      ageYears,
    );
    const scoreFor = (id: string) =>
      result.allAssessments.find((a) => a.id === id)?.score ?? result.overallScore ?? 50;
    const naadiScore = scoreFor('naadi_transits');
    const tajikaScore = scoreFor('tajika_ashtakavarga');
    const transitAvg = Math.round((naadiScore + tajikaScore) / 2);
    await onCreateJournalEntry({
      chartId: activeChart.id,
      chartName: activeChart.displayName,
      targetStartDate: result.startDateIso,
      targetEndDate: result.endDateIso,
      category: result.matchedDomainLabel,
      techniqueUsed: 'Multi-Book Synthesis (BPHS + KP + Jaimini + BNN + Naadi + Tajika)',
      sourceCitation: result.allCitations.slice(0, 3).join('; '),
      priorProbability: baseRatePrior.priorProbability,
      statement: `[${result.verdict}${result.overallScore !== null ? ` · ${result.overallScore}/100` : ''}] ${result.questionText} — ${result.verdictReason}`,
      predictionSnapshot: {
        engineVersion: calcResult.engineVersion || 'siddhanta-sweph-v2',
        config,
        configHash: computeConfigHash(config),
        weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
        pillarScores: {
          parashari: scoreFor('bphs'),
          jaimini: scoreFor('jaimini'),
          kp: scoreFor('kp'),
          transit: transitAvg,
          bnn: scoreFor('bnn'),
          naadi: naadiScore,
          tajika: tajikaScore,
        },
        dashaSystem: 'Vimshottari + Chara + Yogini',
        dashaLevel: result.activeDashaSnapshot.vimshottari,
        rawScore: result.overallScore ?? undefined,
        uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
        domainId: result.matchedDomainId ?? undefined,
        sourceType: 'synthesis',
        asOfIso: result.startDateIso,
      },
    });
    setLoggedConfirm('Forecast logged to Prediction Journal.');
  }

  const isCurrentSynthesisSaved =
    Boolean(loggedConfirm) ||
    Boolean(
      result &&
        journalEntries.some(
          (e) =>
            e.chartId === activeChart.id &&
            e.targetStartDate === result.startDateIso &&
            e.targetEndDate === result.endDateIso &&
            ((e.predictionSnapshot?.sourceType === 'synthesis' &&
              e.predictionSnapshot?.domainId === result.matchedDomainId) ||
              e.statement.includes(result.questionText)),
        ),
    );

  return (
    <div className="space-y-6">
      {/* Sub-navigation Switch: Synthesis Workbench vs. Ethical Remedies */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Synthesis sections"
          className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto items-center gap-1 bg-[var(--bg-elevated)] p-1 rounded-xl border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'synthesis'}
            onClick={() => setSubTab('synthesis')}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
              subTab === 'synthesis'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Synthesis &amp; Timing
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'remedies'}
            onClick={() => setSubTab('remedies')}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
              subTab === 'remedies'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Ethical Remedies &amp; Gems
          </button>
        </div>

        <div className="text-xs text-[var(--text-muted)]">
          6 Classical Traditions · Deterministic Swiss Ephemeris Synthesis
        </div>
      </div>

      {/* Question & Horizon Composer */}
      {subTab === 'synthesis' && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Deterministic Multi-Book Question Workbench
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                {isPro
                  ? 'Inspect future transits and active dashas across BPHS Vol. 1–2, KP Reader III & House Groupings, K.N. Rao Jaimini Chara Dasha, R.G. Rao BNN, Satyanarayana Naik Naadi Transit Secrets, and Tajika Varshaphala.'
                  : 'Ask a life-timing question or pick a domain below to cross-check 6 classical traditions side by side.'}
              </p>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)] whitespace-nowrap shrink-0">
              6-System Cross-Check
            </span>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label className="flex-1 block">
                <span className="sr-only">Enter your astrological timing question</span>
                <input
                  type="text"
                  value={questionText}
                  onChange={(e) => {
                    setQuestionText(e.target.value);
                    setUseCustomTextOnly(true);
                    setIsDirty(true);
                  }}
                  placeholder="Ask about career promotion, marriage, property purchase, education, foreign travel..."
                  className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {loading ? 'Synthesizing...' : isDirty ? 'Update Synthesis' : 'Run 6-System Synthesis'}
              </button>
            </div>

            <div>
              <div className="text-xs text-[var(--text-muted)] mb-1.5">
                Quick-pick classical domain templates
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SYNTHESIS_DOMAINS.map((dom) => {
                  const isActive =
                    !useCustomTextOnly &&
                    (result?.matchedDomainId === dom.id || selectedDomain === dom.id);
                  return (
                    <button
                      key={dom.id}
                      type="button"
                      onClick={() => handleSelectDomain(dom.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {dom.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-end gap-4 text-xs">
              <label className="block">
                <span className="text-[var(--text-muted)]">Forecast Start Date</span>
                <input
                  type="date"
                  value={startDateIso}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStartDateIso(next);
                    if (next) {
                      void runSynthesis({
                        qText: questionText,
                        domId: useCustomTextOnly ? undefined : selectedDomain,
                        start: next,
                        horizon: horizonMonths,
                        includeRp: includeRulingPlanets,
                      });
                    }
                  }}
                  className="mt-1 block bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>

              <div>
                <div className="text-[var(--text-muted)] mb-1">Future Transit Horizon</div>
                <div className="inline-flex bg-[var(--bg-elevated)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
                  {([6, 12, 24] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setHorizonMonths(m);
                        void runSynthesis({
                          qText: questionText,
                          domId: useCustomTextOnly ? undefined : selectedDomain,
                          start: startDateIso,
                          horizon: m,
                          includeRp: includeRulingPlanets,
                        });
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                        horizonMonths === m
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {m} Months
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 py-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeRulingPlanets}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setIncludeRulingPlanets(next);
                    void runSynthesis({
                      qText: questionText,
                      domId: useCustomTextOnly ? undefined : selectedDomain,
                      start: startDateIso,
                      horizon: horizonMonths,
                      includeRp: next,
                    });
                  }}
                  className="accent-[var(--accent-primary)]"
                />
                <span className="text-[var(--text-primary)]">
                  Cross-check live KP Ruling Planets (KP Reader III)
                </span>
              </label>
              {isDirty && !loading && (
                <span className="text-[11px] text-[var(--tone-warning)] font-medium">
                  Question changed — press Update Synthesis to refresh
                </span>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--tone-danger)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              void runSynthesis({
                qText: questionText.trim(),
                domId: useCustomTextOnly ? undefined : selectedDomain,
                start: startDateIso,
                horizon: horizonMonths,
                includeRp: includeRulingPlanets,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-surface)] border border-[var(--tone-danger-border)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !result && (
        <div className="space-y-4">
          <div className="h-36 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl animate-pulse" />
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="h-64 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl animate-pulse" />
            <div className="h-64 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl animate-pulse" />
          </div>
        </div>
      )}

      {/* TAB A: QUESTION SYNTHESIS, AGREEMENT VS. CONFLICT & FUTURE HORIZON */}
      {subTab === 'synthesis' && result && (
        <div className="space-y-6">
          <section
            className={`border rounded-2xl p-5 space-y-4 ${VERDICT_STYLE[result.verdict].bg} ${VERDICT_STYLE[result.verdict].border}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-3xl">
                <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {result.matchedDomainLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{result.routingConfidence}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {result.startDateIso} → {result.endDateIso} ({result.horizonMonths}m)
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-3">
                  <h3
                    className={`font-display text-3xl font-semibold ${VERDICT_STYLE[result.verdict].text}`}
                  >
                    Verdict: {result.verdict}
                  </h3>
                  {result.overallScore !== null && (
                    <span className="text-sm font-mono tabular-nums text-[var(--text-primary)]">
                      Composite {result.overallScore} / 100 · {result.agreementSummary.consensusLabel}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed pt-1">
                  {result.verdictReason}
                </p>
              </div>

              <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                {result.verdict !== 'Cannot be judged' && (
                  <button
                    type="button"
                    onClick={() => void handleLogToJournal()}
                    disabled={isCurrentSynthesisSaved}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isCurrentSynthesisSaved
                        ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]'
                        : 'bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)]'
                    }`}
                  >
                    {isCurrentSynthesisSaved ? 'Logged to Journal' : 'Log Forecast to Journal'}
                  </button>
                )}
                {result.birthTimeGuardrailTriggered && (
                  <button
                    type="button"
                    onClick={onOpenSensitivity}
                    className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--tone-danger)] text-[var(--tone-danger)] bg-[var(--bg-surface)] hover:bg-[var(--tone-danger-bg)] transition-colors whitespace-nowrap"
                  >
                    Inspect Birth-Time Sensitivity
                  </button>
                )}
                {loggedConfirm && (
                  <span className="text-xs text-[var(--tone-positive)] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {loggedConfirm}
                  </span>
                )}
              </div>
            </div>

            <div className="pt-3.5 border-t border-[var(--border-subtle)]/80 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[var(--text-muted)]">Cross-System Tally</div>
                <div className="font-mono tabular-nums text-[var(--text-primary)] font-medium mt-0.5">
                  {result.agreementSummary.supportingCount} Support ·{' '}
                  {result.agreementSummary.mixedCount} Mixed ·{' '}
                  {result.agreementSummary.conflictingCount} Caution
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Vimshottari (MD → AD → PD)</div>
                <div className="font-mono text-[var(--text-primary)] font-medium mt-0.5">
                  {result.activeDashaSnapshot.vimshottari}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Jaimini Chara / Yogini</div>
                <div className="font-mono text-[var(--text-primary)] font-medium mt-0.5">
                  {result.activeDashaSnapshot.chara} · {result.activeDashaSnapshot.yogini}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Birth-Time Guardrail</div>
                <div
                  className={`font-medium mt-0.5 ${
                    result.birthTimeGuardrailTriggered
                      ? 'text-[var(--tone-danger)]'
                      : 'text-[var(--tone-positive)]'
                  }`}
                >
                  {result.birthTimeGuardrailTriggered
                    ? 'Triggered (Lagna Boundary Flip)'
                    : 'Cleared (D-1 Lagna Stable)'}
                </div>
              </div>
            </div>

            {result.rulingPlanetsCheck && (
              <div className="pt-2.5 border-t border-[var(--border-subtle)]/60 text-xs text-[var(--text-primary)]/90">
                <span className="font-semibold text-[var(--accent-primary)]">
                  Live KP Ruling Planets ({result.rulingPlanetsCheck.queryMomentLabel}):
                </span>{' '}
                {result.rulingPlanetsCheck.note}
              </div>
            )}
          </section>

          <SynthesisAssessmentsSection result={result} />

          <SynthesisHorizonTable result={result} chartName={activeChart.displayName} />

          {/* Quick Bridge to Ranked Ethical Remedies + Citations */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Free &amp; Low-Cost Ethical Remedies Ready for This Chart
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('remedies')}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors whitespace-nowrap"
              >
                Open Ranked Remedies &amp; Gem Safety
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Primary Ishta Devata:{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {result.remediesPlan.ishtaDevata.deity}
              </span>{' '}
              ({result.remediesPlan.ishtaDevata.mantraTransliteration}) ·{' '}
              {result.remediesPlan.antiExploitationPledge}
            </p>
            <div className="pt-3 border-t border-[var(--border-faint)] space-y-1.5">
              <button
                type="button"
                aria-expanded={showCitations}
                onClick={() => setShowCitations((prev) => !prev)}
                className="text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:text-[var(--accent-primary)]"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Verified Classical &amp; Reference Citations ({result.allCitations.length})</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-150 ${
                    showCitations ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {showCitations && (
                <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {result.allCitations.join(' · ')}
                </div>
              )}
              <div className="text-[11px] text-[var(--text-muted)] flex items-start gap-1.5 pt-1">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>{result.ethicsDisclaimer}</span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB B: ETHICAL REMEDIES & GEMSTONE SAFETY */}
      {subTab === 'remedies' && result && (
        <EthicalRemediesView
          plan={result.remediesPlan}
          lagnaSignName={calcResult.ascendant.signName}
          domainLabel={result.matchedDomainLabel}
          chartId={activeChart.id}
        />
      )}
    </div>
  );
};
