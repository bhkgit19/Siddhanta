import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookmarkPlus, Check, ChevronRight } from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  JournalEntryPlaintext,
  VargaId,
} from '../shared/types';
import {
  PREDICTION_THEME_GROUPS,
  buildGeneralPredictionsReport,
  type DivisionalPredictionChapter,
  type PredictionThemeGroup,
} from '../engine/vargaPredictions';
import { localTodayIso } from '../utils/dateTime';
import { useExperienceMode } from '../utils/experienceMode';
import {
  computeConfigHash,
  computeWeightsHash,
  DEFAULT_PILLAR_WEIGHTS,
  resolveAgeYearsAtDate,
  resolveDomainBaseRatePrior,
} from '../engine/journalStats';

interface GeneralPredictionsPageProps {
  activeChart: ChartProfilePlaintext;
  calcResult: CalculationResult;
  config?: CalculationConfig;
  asOfDateIso?: string;
  /** Journal outcomes used to anchor uncalibrated saves to domain base rates. */
  journalEntries?: JournalEntryPlaintext[];
  focusedTopic?: 'career' | 'relationships' | null;
  onClearFocus?: () => void;
  onBackToToday?: () => void;
  onCreateJournalEntry: (
    entry: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void>;
}

type ThemeFilter = 'all' | PredictionThemeGroup;

export function GeneralPredictionsPage({
  activeChart,
  calcResult,
  config,
  asOfDateIso,
  journalEntries = [],
  focusedTopic = null,
  onClearFocus,
  onBackToToday,
  onCreateJournalEntry,
}: GeneralPredictionsPageProps) {
  const { isPro, setMode: setExperienceMode } = useExperienceMode();
  const [selectedTheme, setSelectedTheme] = useState<ThemeFilter>('all');
  const [onlyActivePhase, setOnlyActivePhase] = useState(false);
  const [savedVargas, setSavedVargas] = useState<Record<string, boolean>>({});
  const [savingVargaId, setSavingVargaId] = useState<VargaId | null>(null);

  useEffect(() => {
    setSavedVargas({});
  }, [activeChart.id]);

  const report = useMemo(
    () => buildGeneralPredictionsReport(calcResult, activeChart.displayName),
    [calcResult, activeChart.displayName],
  );

  const focusedConfig = useMemo(() => {
    if (focusedTopic === 'career') {
      return {
        title: 'Career & Work Prediction',
        subtitle: 'Showing only your Career, Profession & Public Reputation prediction (D-10).',
        vargaIds: ['D10'] as VargaId[],
      };
    }
    if (focusedTopic === 'relationships') {
      return {
        title: 'Relationships & Partnership Prediction',
        subtitle: 'Showing only your Love, Marriage & Partnership prediction (D-9).',
        vargaIds: ['D9'] as VargaId[],
      };
    }
    return null;
  }, [focusedTopic]);

  const visibleChapters = useMemo(() => {
    if (focusedConfig) {
      return report.chapters.filter((ch) => focusedConfig.vargaIds.includes(ch.vargaId));
    }
    return report.chapters.filter((ch) => {
      if (selectedTheme !== 'all' && ch.themeGroup !== selectedTheme) return false;
      if (onlyActivePhase && !ch.isActiveNow) return false;
      return true;
    });
  }, [report.chapters, focusedConfig, selectedTheme, onlyActivePhase]);

  const themeCounts = useMemo(() => {
    const counts: Record<ThemeFilter, number> = {
      all: report.chapters.length,
      'Core Life & Growth': 0,
      'Career & Finances': 0,
      'Love, Marriage & Family': 0,
      'Home, Comfort & Heritage': 0,
    };
    for (const ch of report.chapters) {
      counts[ch.themeGroup] += 1;
    }
    return counts;
  }, [report.chapters]);

  async function handleSaveChapterToJournal(ch: DivisionalPredictionChapter) {
    setSavingVargaId(ch.vargaId);
    try {
      const today = asOfDateIso ?? localTodayIso();
      const nextYear = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
      const category =
        ch.themeGroup === 'Career & Finances'
          ? 'Career & Finances'
          : ch.themeGroup === 'Love, Marriage & Family'
            ? 'Marriage & Family'
            : ch.vargaId === 'D27'
              ? 'Health & Vitality'
              : 'General Life Guide';
      const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, today);
      const baseRatePrior = resolveDomainBaseRatePrior(journalEntries, category, ageYears);
      const effectiveConfig: CalculationConfig = config ?? {
        ayanamsa: calcResult.ayanamsaId,
        houseSystem: calcResult.houseSystemId,
        nodeMode: calcResult.nodeMode,
        dashaYearMode: calcResult.dashaYearMode,
        gulikaMode: calcResult.phase2.gulikaMode,
      };
      await onCreateJournalEntry({
        chartId: activeChart.id,
        chartName: activeChart.displayName,
        targetStartDate: today,
        targetEndDate: nextYear,
        category,
        techniqueUsed: `Divisional Life Guide (${ch.vargaId})`,
        sourceCitation: `${ch.chartLabel} · ${ch.technicalBasis}`,
        priorProbability: baseRatePrior.priorProbability,
        statement: `${ch.plainTitle}: ${ch.headline} ${ch.practicalTip}`,
        predictionSnapshot: {
          engineVersion: calcResult.engineVersion || 'siddhanta-sweph-v2',
          config: effectiveConfig,
          configHash: computeConfigHash(effectiveConfig),
          weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
          uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
          domainId: ch.vargaId,
          sourceType: 'life_guide',
          asOfIso: today,
        },
      });
      setSavedVargas((prev) => ({ ...prev, [ch.vargaId]: true }));
    } finally {
      setSavingVargaId(null);
    }
  }

  function scrollToChapter(vargaId: VargaId) {
    const el = document.getElementById(`prediction-chapter-${vargaId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="space-y-8">
      {/* Focused Quick-Check Banner (when opened from Today's Career & Work or Relationships card) */}
      {focusedConfig && (
        <section
          aria-label={focusedConfig.title}
          className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl px-6 py-5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Focused Reading · {report.personName}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-tight">
              {focusedConfig.title}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">{focusedConfig.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onBackToToday && (
              <button
                type="button"
                onClick={onBackToToday}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Today
              </button>
            )}
            {onClearFocus && (
              <button
                type="button"
                onClick={onClearFocus}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors"
              >
                Show Full Life Guide (All 16 Chapters)
              </button>
            )}
          </div>
        </section>
      )}

      {/* Editorial Hero & Plain-English Big Picture Summary (hidden in focused mode) */}
      {!focusedConfig && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-9 space-y-7">
        <div className="space-y-2.5">
          <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Plain-English Life Guide</span>
            <span aria-hidden="true">·</span>
            <span>{isPro ? 'All 16 Divisional Charts' : '16 Everyday Chapters'}</span>
            <span aria-hidden="true">·</span>
            <span>Written for Everyday Clarity</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] text-balance leading-tight">
            General Predictions for {report.personName}
          </h2>
          <p className="font-display text-xl italic text-[var(--accent-primary)] max-w-[65ch] leading-snug">
            {report.overviewHeadline}
          </p>
        </div>

        {/* 4-Column Personal Highlights Strip */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-6 gap-y-4 py-4 border-t border-b border-[var(--border-subtle)]">
          {report.lifeHighlights.map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="text-xs text-[var(--text-muted)]">{item.label}</dt>
              <dd className="mt-1 text-sm font-medium text-[var(--text-primary)] leading-snug">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        {/* Big Picture Narrative */}
        <div className="space-y-4 max-w-[68ch] text-base leading-[1.8] text-[var(--text-body)]">
          {report.overviewParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        {/* Current Life Phase Plain-English Callout (Clean Hairline Box, No Thick Left Stripe) */}
        <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-5 sm:p-6 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              What Is Highlighted in Your Life Right Now
            </h3>
            {report.highlightedAreas.length > 0 && (
              <span className="text-xs text-[var(--text-muted)]">
                Key focus: {report.highlightedAreas.slice(0, 3).join(' · ')}
              </span>
            )}
          </div>
          <p className="text-[15px] leading-[1.75] text-[var(--text-body)] max-w-[72ch]">
            {report.currentPhaseSummary}
          </p>
        </div>

        {/* Parashari Strength, Yogas & Birth Panchang Foundation (Pro only) */}
        {isPro && report.parashariInsights.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Chart Strength, Yogas &amp; Birth Rhythm Applied Here
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                Yogas &amp; Doshas · Ashtakavarga · Shadbala &amp; Vimshopaka · Bhava Bala &amp; Sandhi · 5 Avasthas · Special Lagnas · Panchang
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.parashariInsights.map((item) => (
                <div
                  key={item.label}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-1 md:last:odd:col-span-2"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{item.label}</div>
                  <div className="text-xs font-medium text-[var(--accent-primary)]">{item.summary}</div>
                  <p className="text-xs text-[var(--text-body)] leading-relaxed pt-0.5">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Planetary Conditions, Functional Lordships & Cross-Chart Rules (Pro only) */}
        {isPro && report.planetaryConditionInsights.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Planetary Conditions, Lordships &amp; Cross-Chart Rules
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                Yogakaraka · Badhaka/Maraka · Retro/Combust/War · Drishti &amp; Parivartana · Real-Degree Dignity · D-60 &amp; D-150
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.planetaryConditionInsights.map((item) => (
                <div
                  key={item.label}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-1 md:last:odd:col-span-2"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{item.label}</div>
                  <div className="text-xs font-medium text-[var(--accent-primary)]">{item.summary}</div>
                  <p className="text-xs text-[var(--text-body)] leading-relaxed pt-0.5">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tara Chakra & Sensitive Turning Points Plain-English Summary (Pro only) */}
        {isPro && (
        <details className="border-t border-[var(--border-subtle)] pt-5 space-y-3 group">
          <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2 select-none">
            <div className="flex items-center gap-2 min-w-0">
              <ChevronRight
                className="w-4 h-4 text-[var(--accent-primary)] transition-transform group-open:rotate-90 shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                Timing Rhythms &amp; Sensitive Turning Points Applied Here
              </h3>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Tara Chakra · 22nd D-3 · 55th/64th/73rd/88th/108th D-9 · Fixed Degrees · Special
              Stars · Bhrigu Bindu · Yogi/Avayogi
            </span>
          </summary>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3">
            {report.sensitiveInsights.map((item) => (
              <div
                key={item.label}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-1"
              >
                <div className="text-xs font-semibold text-[var(--text-primary)]">{item.label}</div>
                <div className="text-xs font-medium text-[var(--accent-primary)]">{item.summary}</div>
                <p className="text-xs text-[var(--text-body)] leading-relaxed pt-0.5">{item.detail}</p>
              </div>
            ))}
          </div>
        </details>
        )}
        </section>
      )}

      {/* Theme Filter Toolbar (hidden in focused mode) */}
      {!focusedConfig && (
        <section
          aria-label="Filter life prediction chapters"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Life areas">
            <button
              type="button"
              role="tab"
              aria-selected={selectedTheme === 'all'}
              onClick={() => setSelectedTheme('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                selectedTheme === 'all'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              All 16 Chapters ({themeCounts.all})
            </button>
            {PREDICTION_THEME_GROUPS.map((group) => {
              const active = selectedTheme === group;
              return (
                <button
                  key={group}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTheme(group)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {group} ({themeCounts[group]})
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyActivePhase}
              onChange={(e) => setOnlyActivePhase(e.target.checked)}
              className="accent-[var(--accent-primary)] w-3.5 h-3.5"
            />
            <span>Only areas highlighted right now</span>
          </label>
        </section>
      )}

      {/* Two-Column Asymmetric Editorial Reading Layout (single-column when focused) */}
      <div
        className={
          focusedConfig
            ? 'space-y-6'
            : 'grid grid-cols-1 xl:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start'
        }
      >
        {/* Sticky Chapter Contents Rail (Desktop — hidden in focused mode) */}
        {!focusedConfig && (
          <aside
            aria-label="Chapter contents"
            className="hidden xl:block sticky top-20 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 space-y-3 max-h-[calc(100vh-6rem)] overflow-y-auto"
          >
            <div className="flex items-baseline justify-between border-b border-[var(--border-faint)] pb-2">
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">Chapters</h3>
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {visibleChapters.length} shown
              </span>
            </div>
            <nav aria-label="Jump to prediction chapter" className="space-y-1">
              {visibleChapters.map((ch) => (
                <button
                  key={ch.vargaId}
                  type="button"
                  onClick={() => scrollToChapter(ch.vargaId)}
                  className="w-full text-left px-2 py-1.5 text-xs hover:bg-[var(--bg-elevated)] transition-colors group"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] shrink-0">
                      {String(ch.chapterNumber).padStart(2, '0')}.
                    </span>
                    <span className="text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] font-medium leading-snug">
                      {ch.plainTitle}
                    </span>
                  </div>
                  <div className="pl-6 mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {isPro ? ch.vargaId : ch.themeGroup.split(',')[0]}
                    {ch.isActiveNow ? ' · Active now' : ''}
                  </div>
                </button>
              ))}
            </nav>
          </aside>
        )}

        {/* Detailed Plain-English Chapters */}
        <div className="space-y-6 min-w-0">
          {visibleChapters.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-8 text-center space-y-2">
              <p className="font-display text-xl text-[var(--text-primary)]">
                No chapters match this filter combination.
              </p>
              <p className="text-sm text-[var(--text-muted)]">
                Turn off the active-phase filter or switch back to all 16 chapters to read your full
                life guide.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedTheme('all');
                  setOnlyActivePhase(false);
                }}
                className="mt-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)]"
              >
                Show All 16 Chapters
              </button>
            </div>
          ) : (
            visibleChapters.map((ch) => {
              const isSaved =
                Boolean(savedVargas[ch.vargaId]) ||
                journalEntries.some(
                  (e) =>
                    e.chartId === activeChart.id &&
                    ((e.predictionSnapshot?.sourceType === 'life_guide' &&
                      e.predictionSnapshot?.domainId === ch.vargaId) ||
                      e.statement.startsWith(`${ch.plainTitle}: ${ch.headline}`)),
                );
              const isSaving = savingVargaId === ch.vargaId;
              const toneBadgeClass =
                ch.outlookTone === 'Naturally Supportive'
                  ? 'bg-[#15803D]/20 border-[#15803D]/60 text-[#16A34A]'
                  : ch.outlookTone === 'Steady with Effort'
                    ? 'bg-[#6EE7B7]/15 border-[#6EE7B7]/45 text-[#6EE7B7]'
                    : 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)] text-[var(--tone-warning)]';
              const toneColor =
                ch.outlookTone === 'Naturally Supportive'
                  ? 'text-[#16A34A]'
                  : ch.outlookTone === 'Steady with Effort'
                    ? 'text-[#6EE7B7]'
                    : 'text-[var(--tone-warning)]';

              return (
                <article
                  key={ch.vargaId}
                  id={`prediction-chapter-${ch.vargaId}`}
                  className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-7 space-y-5 scroll-mt-24"
                >
                  {/* Chapter Heading + Clean Unboxed Metadata */}
                  <header className="space-y-1.5 border-b border-[var(--border-faint)] pb-4">
                    <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                      {isPro && (
                        <>
                          <span>{ch.chartLabel}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{ch.themeGroup}</span>
                      <span aria-hidden="true">·</span>
                      {isPro ? (
                        <span className={`font-medium ${toneColor}`}>{ch.outlookTone}</span>
                      ) : (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium ${toneBadgeClass}`}>
                          {ch.outlookTone}
                        </span>
                      )}
                      {ch.isActiveNow && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[var(--tone-danger)]">
                            Highlighted in current phase
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--text-primary)] leading-snug">
                      {String(ch.chapterNumber).padStart(2, '0')}. {ch.plainTitle}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">{ch.shortScope}</p>
                  </header>

                  {/* Lead Plain-English Summary Sentence */}
                  <p className="font-display text-lg sm:text-xl italic text-[var(--accent-primary)] max-w-[66ch] leading-snug">
                    {ch.headline}
                  </p>

                  {/* Detailed Everyday Paragraphs (inline in Pro or focused; collapsible per chapter in Simple) */}
                  {isPro || focusedConfig ? (
                    <div className="space-y-3.5 max-w-[68ch] text-[15px] leading-[1.78] text-[var(--text-body)]">
                      {ch.detailedParagraphs.map((paragraph, pIdx) => (
                        <p key={pIdx}>{paragraph}</p>
                      ))}
                    </div>
                  ) : (
                    <details className="group">
                      <summary className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] select-none list-none">
                        <ChevronRight
                          className="w-3.5 h-3.5 transition-transform group-open:rotate-90 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Read full story</span>
                      </summary>
                      <div className="mt-3 space-y-3.5 max-w-[68ch] text-[15px] leading-[1.78] text-[var(--text-body)]">
                        {ch.detailedParagraphs.map((paragraph, pIdx) => (
                          <p key={pIdx}>{paragraph}</p>
                        ))}
                      </div>
                    </details>
                  )}

                  {/* Strengths & Gentle Watch-Outs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-[var(--border-faint)]">
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-[#16A34A]">Natural Strengths</h4>
                      <ul className="space-y-1.5 text-sm text-[var(--text-body)] leading-relaxed list-disc pl-4">
                        {ch.keyStrengths.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-[var(--tone-warning)]">
                        Things to Keep in Mind
                      </h4>
                      <ul className="space-y-1.5 text-sm text-[var(--text-body)] leading-relaxed list-disc pl-4">
                        {ch.watchOuts.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Practical Everyday Tip */}
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm text-[var(--text-primary)] leading-relaxed">
                    <span className="font-semibold text-[var(--accent-primary)]">Simple everyday tip: </span>
                    {ch.practicalTip}
                  </div>

                  {/* Quiet Footer Row: Optional Technical Basis (Pro only) + Save to Journal */}
                  <footer className={`pt-2 flex flex-wrap items-center gap-3 text-xs ${isPro ? 'justify-between' : 'justify-end'}`}>
                    {isPro && (
                      <details className="text-[var(--text-muted)]">
                        <summary className="cursor-pointer hover:text-[var(--text-primary)] select-none">
                          Optional: View chart basis behind this reading
                        </summary>
                        {ch.parashariSummary && (
                          <p className="mt-1.5 text-[11px] font-medium text-[var(--text-primary)] max-w-[64ch] leading-relaxed">
                            {ch.parashariSummary}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-[var(--text-muted)] max-w-[64ch] leading-relaxed">
                          {ch.technicalBasis}
                        </p>
                      </details>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleSaveChapterToJournal(ch)}
                      disabled={isSaving || isSaved}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        isSaved
                          ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                          : 'bg-[var(--bg-surface)] text-[var(--accent-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Saved to Journal
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                          {isSaving ? 'Saving...' : 'Save to Journal'}
                        </>
                      )}
                    </button>
                  </footer>
                </article>
              );
            })
          )}

          {!isPro && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-muted)]">
                Switch to <strong className="text-[var(--text-primary)]">Pro</strong> mode to view chart strength foundations, lordship rules, Tara/sensitive turning points, divisional codes, and the astrological basis behind each chapter.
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

          {/* Friendly Disclaimer Footer */}
          <p className="text-xs text-[var(--text-muted)] leading-relaxed px-1">
            Note: These plain-language descriptions are calculated directly from the planetary
            positions in each of your 16 divisional charts. They are meant as thoughtful guidance
            for reflection and planning—never as a substitute for medical, legal, or financial
            professionals.
          </p>
        </div>
      </div>
    </div>
  );
}
