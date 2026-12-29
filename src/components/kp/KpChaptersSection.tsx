import { useState } from 'react';
import { BookmarkPlus, Check, ChevronDown } from 'lucide-react';
import type { JournalEntryPlaintext } from '../../shared/types';
import type { KpLifeAspectChapter } from '../../engine/kpPredictions';
import { useExperienceMode } from '../../utils/experienceMode';

interface KpChaptersSectionProps {
  chartId: string;
  chapters: KpLifeAspectChapter[];
  journalEntries: JournalEntryPlaintext[];
  savedItems: Record<string, boolean>;
  savingKey: string | null;
  onSaveChapter: (ch: KpLifeAspectChapter) => Promise<void>;
  onScrollToElement: (elementId: string) => void;
}

export function KpChaptersSection({
  chartId,
  chapters,
  journalEntries,
  savedItems,
  savingKey,
  onSaveChapter,
  onScrollToElement,
}: KpChaptersSectionProps) {
  const { isPro } = useExperienceMode();
  const [expandedBasis, setExpandedBasis] = useState<Record<string, boolean>>({});
  const [selectedChapterId, setSelectedChapterId] = useState<string>(chapters[0]?.id ?? '');

  function handleJumpSelect(nextId: string) {
    setSelectedChapterId(nextId);
    if (nextId === '__milestones__') {
      onScrollToElement('kp-milestones-timeline');
      return;
    }
    onScrollToElement(`kp-chapter-${nextId}`);
  }

  return (
    <div className="space-y-4">
      {/* Compact Mobile / Tablet Jump Bar (< xl) */}
      <div className="xl:hidden sticky top-[68px] z-20 bg-[var(--bg-surface)]/95 backdrop-blur-sm border border-[var(--border-subtle)] rounded-xl p-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onScrollToElement('kp-milestones-timeline')}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--accent-primary)] border border-[var(--border-subtle)] whitespace-nowrap shrink-0"
        >
          ↑ Milestones
        </button>
        <select
          aria-label="Jump to KP life chapter"
          value={selectedChapterId}
          onChange={(e) => handleJumpSelect(e.target.value)}
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
        >
          {chapters.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {String(ch.chapterNumber).padStart(2, '0')}. {ch.plainTitle}
            </option>
          ))}
        </select>
      </div>

      {/* Two-Column Asymmetric Detailed Life Chapters */}
      <div className="grid grid-cols-1 xl:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
        {/* Sticky Left Chapter Contents Rail */}
        <aside
          aria-label="KP life chapters"
          className="hidden xl:block sticky top-20 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 space-y-3 max-h-[calc(100vh-6rem)] overflow-y-auto"
        >
          <div className="flex items-baseline justify-between border-b border-[var(--border-faint)] pb-2">
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Life Chapters
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {chapters.length} areas
            </span>
          </div>

          <nav aria-label="Jump to KP life chapter" className="space-y-1">
            <button
              type="button"
              onClick={() => onScrollToElement('kp-milestones-timeline')}
              className="w-full text-left px-2 py-1.5 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] border-b border-[var(--border-faint)] pb-2 mb-1"
            >
              ↑ Age-by-Age Milestones
            </button>
            {chapters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onScrollToElement(`kp-chapter-${ch.id}`)}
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
                {ch.milestoneWindows[0] && (
                  <div className="pl-6 mt-0.5 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {ch.milestoneWindows[0].ageRangeLabel}
                  </div>
                )}
              </button>
            ))}
          </nav>
        </aside>

        {/* Detailed Life Chapters */}
        <div className="space-y-6 min-w-0">
          {chapters.map((ch) => {
            const saveKey = `ch:${ch.id}`;
            const isSaved =
              Boolean(savedItems[saveKey]) ||
              journalEntries.some(
                (e) =>
                  e.chartId === chartId &&
                  ((e.predictionSnapshot?.sourceType === 'kp_milestone' &&
                    e.predictionSnapshot?.domainId === `chapter:${ch.id}`) ||
                    e.statement.startsWith(`${ch.plainTitle}: ${ch.headline}`)),
              );
            const isSaving = savingKey === saveKey;
            const basisOpen = Boolean(expandedBasis[ch.id]);
            const toneColor =
              ch.promiseTone === 'Strong Natural Promise'
                ? 'text-[var(--tone-positive)]'
                : ch.promiseTone === 'Steady Results with Effort'
                  ? 'text-[var(--accent-primary)]'
                  : 'text-[var(--tone-warning)]';

            return (
              <article
                key={ch.id}
                id={`kp-chapter-${ch.id}`}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-7 space-y-5 scroll-mt-28"
              >
                <header className="space-y-1.5 border-b border-[var(--border-faint)] pb-4">
                  <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>Chapter {String(ch.chapterNumber).padStart(2, '0')}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-medium ${toneColor}`}>{ch.promiseTone}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {ch.milestoneWindows.length}{' '}
                      {ch.milestoneWindows.length === 1 ? 'key age window' : 'key age windows'}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--text-primary)] leading-snug">
                    {String(ch.chapterNumber).padStart(2, '0')}. {ch.plainTitle}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">{ch.shortScope}</p>
                </header>

                <p className="font-display text-lg sm:text-xl italic text-[var(--accent-primary)] max-w-[66ch] leading-snug">
                  {ch.headline}
                </p>

                <div className="space-y-3.5 max-w-[68ch] text-[15px] leading-[1.78] text-[var(--text-body)]">
                  {ch.detailedParagraphs.map((paragraph, pIdx) => (
                    <p key={pIdx}>{paragraph}</p>
                  ))}
                </div>

                {ch.milestoneWindows.length > 0 ? (
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-2.5">
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                      Standout Age Milestones for This Area
                    </h4>
                    <div className="divide-y divide-[var(--border-faint)]">
                      {ch.milestoneWindows.map((mw) => (
                        <div
                          key={mw.id}
                          className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 text-sm"
                        >
                          <div className="font-mono tabular-nums text-xs font-semibold text-[var(--accent-primary)] shrink-0 whitespace-nowrap sm:min-w-[180px]">
                            {mw.ageRangeLabel}{' '}
                            <span className="font-normal text-[var(--text-muted)]">
                              ({mw.yearRangeLabel})
                            </span>
                          </div>
                          <div className="text-[var(--text-body)] leading-snug">
                            <span className="font-medium text-[var(--text-primary)]">{mw.title}</span>
                            {mw.isCurrentWindow && (
                              <span className="ml-2 text-xs font-medium text-[var(--tone-danger)]">
                                · Active now
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 text-sm text-[var(--text-muted)]">
                    No standout turning-point window rises above baseline inside this age
                    band—progress unfolds gradually through steady everyday effort.
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-[var(--border-faint)]">
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[var(--tone-positive)]">
                      Natural Highlights
                    </h4>
                    <ul className="space-y-1.5 text-sm text-[var(--text-body)] leading-relaxed list-disc pl-4">
                      {ch.keyHighlights.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[var(--tone-warning)]">
                      Things to Keep in Mind
                    </h4>
                    <ul className="space-y-1.5 text-sm text-[var(--text-body)] leading-relaxed list-disc pl-4">
                      {ch.thingsToWatch.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm text-[var(--text-primary)] leading-relaxed">
                  <span className="font-semibold text-[var(--accent-primary)]">
                    Practical everyday advice:{' '}
                  </span>
                  {ch.practicalAdvice}
                </div>

                <footer className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="text-[var(--text-muted)] min-w-0">
                    <button
                      type="button"
                      aria-expanded={basisOpen}
                      onClick={() =>
                        setExpandedBasis((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))
                      }
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] select-none"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          basisOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                      Optional: View KP chart basis behind this reading
                    </button>
                    {basisOpen && (
                      <div className="mt-1.5 space-y-1 max-w-[64ch]">
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                          {ch.technicalBasis}
                        </p>
                        {isPro &&
                          (ch.sslVerdict ||
                            ch.interlinkStatus ||
                            ch.cslPositionalStatus ||
                            ch.signFertility) && (
                            <p className="text-[11px] font-mono text-[var(--text-muted)]">
                              {[
                                ch.sslVerdict ? `SSL: ${ch.sslVerdict}` : null,
                                ch.interlinkStatus ? `Interlink: ${ch.interlinkStatus}` : null,
                                ch.cslPositionalStatus ? `PS: ${ch.cslPositionalStatus}` : null,
                                ch.signFertility ? `Sign: ${ch.signFertility}` : null,
                                (ch.aspectHitCount ?? 0) > 0 ? `Aspects: ${ch.aspectHitCount}` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void onSaveChapter(ch)}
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
          })}

          <p className="text-xs text-[var(--text-muted)] leading-relaxed px-1">
            Note: All KP life descriptions and milestone age windows are computed deterministically
            from your birth chart’s KP house cusps and planetary periods. They are meant as warm,
            practical guidance for reflection and planning—never as a substitute for qualified
            medical, legal, or financial advice.
          </p>
        </div>
      </div>
    </div>
  );
}
