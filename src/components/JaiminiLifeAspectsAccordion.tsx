import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type {
  JaiminiAspectTone,
  JaiminiLifeAspectId,
  JaiminiLifeAspectPrediction,
} from '../engine/jaiminiLifePredictions';

interface JaiminiLifeAspectsAccordionProps {
  predictions: JaiminiLifeAspectPrediction[];
  contextLabel?: string;
}

type FilterMode = 'all' | 'strong' | 'watchful';

function getToneClasses(tone: JaiminiAspectTone): { text: string; bar: string } {
  switch (tone) {
    case 'positive':
      return { text: 'text-[#4ADE80]', bar: 'bg-[#4ADE80]' };
    case 'supportive':
      return { text: 'text-[var(--tone-positive)]', bar: 'bg-[var(--tone-positive)]' };
    case 'warning':
      return { text: 'text-[#F59E0B]', bar: 'bg-[#F59E0B]' };
    case 'caution':
      return { text: 'text-[var(--tone-danger)]', bar: 'bg-[var(--tone-danger)]' };
    default:
      return { text: 'text-[var(--accent-primary)]', bar: 'bg-[var(--accent-primary)]' };
  }
}

export const JaiminiLifeAspectsAccordion: React.FC<JaiminiLifeAspectsAccordionProps> = ({
  predictions,
  contextLabel,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  // Open only the single highest-scoring aspect by default to keep the page uncluttered
  const topId = useMemo(() => {
    const sorted = [...predictions].sort((a, b) => b.score - a.score);
    return sorted[0]?.id ?? 'career';
  }, [predictions]);

  const [openIds, setOpenIds] = useState<Record<string, boolean>>(() => ({
    [topId]: true,
  }));

  const filtered = useMemo(() => {
    if (filter === 'strong') {
      return predictions.filter((p) => p.tone === 'positive' || p.tone === 'supportive');
    }
    if (filter === 'watchful') {
      return predictions.filter((p) => p.tone === 'warning' || p.tone === 'caution');
    }
    return predictions;
  }, [predictions, filter]);

  const toggleOne = (id: JaiminiLifeAspectId) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    for (const p of filtered) next[p.id] = true;
    setOpenIds(next);
  };

  const collapseAll = () => {
    setOpenIds({});
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter life aspects">
          {(
            [
              { id: 'all', label: `All (${predictions.length})` },
              {
                id: 'strong',
                label: `Strong (${predictions.filter((p) => p.tone === 'positive' || p.tone === 'supportive').length})`,
              },
              {
                id: 'watchful',
                label: `Watchful (${predictions.filter((p) => p.tone === 'warning' || p.tone === 'caution').length})`,
              },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                filter === btn.id
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {btn.label}
            </button>
          ))}
          {contextLabel && (
            <span className="text-[11px] text-[var(--text-muted)] ml-1">{contextLabel}</span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={expandAll}
            className="text-[var(--accent-primary)] hover:underline underline-offset-4"
          >
            Expand all
          </button>
          <span className="text-[var(--text-muted)]">·</span>
          <button
            type="button"
            onClick={collapseAll}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline underline-offset-4"
          >
            Collapse all
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 text-xs text-[var(--text-muted)]">
          No life aspects match this filter right now.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((aspect) => {
            const isOpen = Boolean(openIds[aspect.id]);
            const tone = getToneClasses(aspect.tone);
            return (
              <div
                key={aspect.id}
                className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
              >
                <button
                  type="button"
                  onClick={() => toggleOne(aspect.id)}
                  aria-expanded={isOpen}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isOpen ? (
                      <ChevronDown
                        className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)]">
                          {aspect.title}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          {aspect.domainTag}
                        </span>
                      </div>
                      {!isOpen && (
                        <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                          {aspect.headline}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className={`hidden sm:inline text-[11px] font-medium ${tone.text}`}>
                      {aspect.verdict}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <div className="w-12 h-1.5 bg-[var(--bg-surface)] border border-[var(--border-faint)] overflow-hidden">
                        <div
                          className={`h-full ${tone.bar}`}
                          style={{ width: `${aspect.score}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-primary)] w-7 text-right">
                        {aspect.score}
                      </span>
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--border-faint)] bg-[var(--bg-surface)] space-y-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className={`font-medium ${tone.text}`}>{aspect.verdict}</span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {aspect.classicalBasis}
                        </span>
                      </div>
                      <p className="text-[13px] font-medium text-[var(--text-primary)] leading-snug">
                        {aspect.headline}
                      </p>
                      <p className="text-xs text-[var(--text-body)] leading-relaxed">
                        {aspect.detailedReading}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {aspect.keyFactors.map((kf) => (
                        <div
                          key={kf.label}
                          className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3 py-2"
                        >
                          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                            {kf.label}
                          </div>
                          <div className="text-[11px] font-medium text-[var(--text-primary)] mt-0.5">
                            {kf.detail}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pl-3 border-l-2 border-[var(--accent-primary)]/50 text-[11px] text-[var(--text-body)] leading-relaxed">
                      <span className="font-semibold text-[var(--text-primary)]">Guidance: </span>
                      {aspect.practicalGuidance}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
