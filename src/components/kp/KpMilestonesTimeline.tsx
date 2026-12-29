import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Calendar,
  Check,
  ChevronDown,
  Download,
  LocateFixed,
  Search,
} from 'lucide-react';
import type { JournalEntryPlaintext } from '../../shared/types';
import type {
  KpAgeMilestone,
  KpGeneralPredictionsReport,
  KpLifeStageId,
} from '../../engine/kpPredictions';
import { exportKpMilestonesCsv, exportKpMilestonesIcs } from './kpExport';

type StageFilter = 'all' | KpLifeStageId;

interface KpMilestonesTimelineProps {
  chartId: string;
  chartName: string;
  report: KpGeneralPredictionsReport;
  journalEntries: JournalEntryPlaintext[];
  savedItems: Record<string, boolean>;
  savingKey: string | null;
  onSaveMilestone: (m: KpAgeMilestone) => Promise<void>;
  onJumpToChapter: (aspectId: string) => void;
}

export function KpMilestonesTimeline({
  chartId,
  chartName,
  report,
  journalEntries,
  savedItems,
  savingKey,
  onSaveMilestone,
  onJumpToChapter,
}: KpMilestonesTimelineProps) {
  const [selectedStage, setSelectedStage] = useState<StageFilter>('all');
  const [hidePast, setHidePast] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedBasisIds, setExpandedBasisIds] = useState<Record<string, boolean>>({});

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesFilters = (m: KpAgeMilestone): boolean => {
    if (hidePast && m.isPastWindow && !m.isCurrentWindow) return false;
    if (!normalizedQuery) return true;
    return (
      m.title.toLowerCase().includes(normalizedQuery) ||
      m.aspectLabel.toLowerCase().includes(normalizedQuery) ||
      m.yearRangeLabel.toLowerCase().includes(normalizedQuery) ||
      m.ageRangeLabel.toLowerCase().includes(normalizedQuery) ||
      m.description.toLowerCase().includes(normalizedQuery)
    );
  };

  const filteredAllMilestones = useMemo(
    () => report.allMilestones.filter(matchesFilters),
    [report.allMilestones, hidePast, normalizedQuery],
  );

  const visibleStages = useMemo(() => {
    return report.lifeStages
      .map((stage) => ({
        ...stage,
        milestones: stage.milestones.filter(matchesFilters),
      }))
      .filter((stage) => stage.milestones.length > 0 && (selectedStage === 'all' || stage.id === selectedStage));
  }, [report.lifeStages, selectedStage, hidePast, normalizedQuery]);

  const visibleMilestonesFlat = useMemo(
    () => visibleStages.flatMap((s) => s.milestones),
    [visibleStages],
  );

  const firstCurrentId = useMemo(
    () => report.allMilestones.find((m) => m.isCurrentWindow)?.id ?? null,
    [report.allMilestones],
  );

  const pastCount = useMemo(
    () => report.allMilestones.filter((m) => m.isPastWindow && !m.isCurrentWindow).length,
    [report.allMilestones],
  );

  function handleJumpToCurrent() {
    if (!firstCurrentId) return;
    setSelectedStage('all');
    setSearchQuery('');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.getElementById('kp-current-milestone');
        if (!el) return;
        const rect = el.getBoundingClientRect();
        window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - 112), behavior: 'smooth' });
      });
    });
  }

  function toggleBasis(id: string) {
    setExpandedBasisIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function resetFilters() {
    setSelectedStage('all');
    setHidePast(false);
    setSearchQuery('');
  }

  return (
    <section
      id="kp-milestones-timeline"
      aria-labelledby="kp-milestones-heading"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 space-y-5 scroll-mt-24"
    >
      <div className="space-y-1.5">
        <div className="text-xs text-[var(--text-muted)]">
          Chronological Roadmap · Youth Through Golden Years
        </div>
        <h3
          id="kp-milestones-heading"
          className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-tight"
        >
          Age-by-Age Life Milestones
        </h3>
        <p className="text-sm text-[var(--text-muted)] max-w-[68ch] leading-relaxed">
          These milestone windows show the specific ages and calendar years when key themes—such as
          education, career growth, marriage, children, home ownership, travel, or personal
          resets—stand out most strongly in your KP timeline.
        </p>
      </div>

      {/* Controls Bar: Search, Hide Past, Jump to Current, CSV / ICS Export */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by area, theme, or year…"
            aria-label="Filter KP milestones"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <button
          type="button"
          aria-pressed={hidePast}
          onClick={() => setHidePast((prev) => !prev)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            hidePast
              ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
              : 'bg-[var(--bg-subtle)] text-[var(--text-body)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          {hidePast ? `Showing upcoming (${report.allMilestones.length - pastCount})` : `Hide past (${pastCount})`}
        </button>

        {firstCurrentId && (
          <button
            type="button"
            onClick={handleJumpToCurrent}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--accent-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
          >
            <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
            Jump to current
          </button>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            disabled={visibleMilestonesFlat.length === 0}
            onClick={() => exportKpMilestonesCsv(visibleMilestonesFlat, chartName)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            disabled={visibleMilestonesFlat.length === 0}
            onClick={() => exportKpMilestonesIcs(visibleMilestonesFlat, chartName)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            .ics
          </button>
        </div>
      </div>

      {/* Life Stage Filter Tabs */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="tablist"
        aria-label="Filter milestones by life stage"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedStage === 'all'}
          onClick={() => setSelectedStage('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
            selectedStage === 'all'
              ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
              : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          All Ages ({filteredAllMilestones.length})
        </button>
        {report.lifeStages.map((stage) => {
          const active = selectedStage === stage.id;
          const count = stage.milestones.filter(matchesFilters).length;
          return (
            <button
              key={stage.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedStage(stage.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {stage.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Grouped Chronological Timeline Rows */}
      {visibleStages.length === 0 ? (
        <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-6 text-center space-y-2">
          <p className="font-display text-lg text-[var(--text-primary)]">
            No milestone windows match your current filter.
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Clear your search or show all ages and past milestones to view every turning point.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-1 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-7 pt-2">
          {visibleStages.map((stage) => (
            <div key={stage.id} className="space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  {stage.label}
                </h4>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {stage.ageSpan} · {stage.milestones.length}{' '}
                  {stage.milestones.length === 1 ? 'milestone' : 'milestones'}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-faint)]">
                {stage.milestones.map((m) => {
                  const saveKey = `ms:${m.id}`;
                  const isSaved =
                    Boolean(savedItems[saveKey]) ||
                    journalEntries.some(
                      (e) =>
                        e.chartId === chartId &&
                        ((e.predictionSnapshot?.sourceType === 'kp_milestone' &&
                          e.predictionSnapshot?.domainId === m.id) ||
                          e.statement.startsWith(`${m.title} (${m.ageRangeLabel}`)),
                    );
                  const isSaving = savingKey === saveKey;
                  const basisOpen = Boolean(expandedBasisIds[m.id]);
                  const isAnchorCurrent = m.id === firstCurrentId;

                  return (
                    <article
                      key={m.id}
                      id={isAnchorCurrent ? 'kp-current-milestone' : undefined}
                      className={`py-5 grid grid-cols-1 md:grid-cols-[165px_minmax(0,1fr)] gap-3 md:gap-6 items-start scroll-mt-28 ${
                        m.isCurrentWindow
                          ? 'px-3 -mx-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]'
                          : ''
                      }`}
                    >
                      {/* Left Column: Age & Calendar Year */}
                      <div className="space-y-0.5 md:pt-0.5">
                        <div className="text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {m.ageRangeLabel.startsWith('Ages ') ? (
                            <>
                              <span className="font-sans mr-1">Ages</span>
                              <span className="font-mono tabular-nums">{m.ageRangeLabel.slice(5)}</span>
                            </>
                          ) : m.ageRangeLabel.startsWith('Age ') ? (
                            <>
                              <span className="font-sans mr-1">Age</span>
                              <span className="font-mono tabular-nums">{m.ageRangeLabel.slice(4)}</span>
                            </>
                          ) : (
                            <span className="font-mono tabular-nums">{m.ageRangeLabel}</span>
                          )}
                        </div>
                        <div className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                          {m.yearRangeLabel}
                        </div>
                        {m.peakSubWindowLabel && (
                          <div className="font-mono tabular-nums text-[11px] text-[var(--accent-primary)] pt-0.5">
                            Peak: {m.peakSubWindowLabel}
                          </div>
                        )}
                        <div
                          className={`text-xs font-medium pt-0.5 ${
                            m.isCurrentWindow
                              ? 'text-[var(--tone-danger)]'
                              : m.isPastWindow
                                ? 'text-[var(--text-muted)]'
                                : 'text-[var(--tone-positive)]'
                          }`}
                        >
                          {m.isCurrentWindow
                            ? 'Current life phase'
                            : m.isPastWindow
                              ? 'Past milestone'
                              : 'Upcoming milestone'}
                        </div>
                      </div>

                      {/* Right Column: Plain-English Description & Guidance */}
                      <div className="space-y-2.5 min-w-0">
                        <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>{m.aspectLabel}</span>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onJumpToChapter(m.aspectId)}
                            className="text-[var(--accent-primary)] hover:text-[var(--tone-danger)] underline underline-offset-4"
                          >
                            Read full chapter
                          </button>
                        </div>

                        <h5 className="font-display text-xl font-semibold text-[var(--text-primary)] leading-snug">
                          {m.title}
                        </h5>

                        <p className="text-[15px] leading-[1.72] text-[var(--text-body)] max-w-[66ch]">
                          {m.description}
                        </p>

                        <p className="text-xs text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-faint)] rounded-xl px-3.5 py-2 max-w-[66ch] leading-relaxed">
                          <span className="font-semibold text-[var(--accent-primary)]">
                            Helpful guidance:{' '}
                          </span>
                          {m.guidance}
                        </p>

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="text-[var(--text-muted)] min-w-0">
                            <button
                              type="button"
                              aria-expanded={basisOpen}
                              onClick={() => toggleBasis(m.id)}
                              className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] select-none"
                            >
                              <ChevronDown
                                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                                  basisOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                              Optional: View KP timing basis
                            </button>
                            {basisOpen && (
                              <p className="mt-1 text-xs text-[var(--text-muted)] max-w-[60ch]">
                                {m.technicalBasis}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => void onSaveMilestone(m)}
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
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
