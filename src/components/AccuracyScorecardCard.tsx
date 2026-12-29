import React, { useMemo } from 'react';
import { ArrowRight, BookOpenCheck, ShieldCheck } from 'lucide-react';
import type { JournalEntryPlaintext } from '../shared/types';
import {
  computeBrierScore,
  computeTechniqueAccuracy,
  fitPlattCalibration,
  wilsonConfidenceInterval,
} from '../engine/journalStats';
import { GlossaryTerm } from './GlossaryTerm';
import { useExperienceMode } from '../utils/experienceMode';

interface AccuracyScorecardCardProps {
  entries: JournalEntryPlaintext[];
  onOpenJournal: () => void;
  compact?: boolean;
}

export const AccuracyScorecardCard: React.FC<AccuracyScorecardCardProps> = ({
  entries,
  onOpenJournal,
  compact = false,
}) => {
  const { isPro } = useExperienceMode();
  const stats = useMemo(() => {
    const resolved = entries.filter(
      (e) => e.status === 'hit' || e.status === 'miss',
    );
    const unclear = entries.filter((e) => e.status === 'unclear').length;
    const pending = entries.filter((e) => e.status === 'pending').length;
    const exactHits = resolved.filter((e) => e.status === 'hit').length;
    const misses = resolved.filter((e) => e.status === 'miss').length;
    const hitRate = resolved.length > 0 ? exactHits / resolved.length : 0;
    const ci = wilsonConfidenceInterval(exactHits, resolved.length);
    const brier = computeBrierScore(
      resolved.map((e) => ({
        prob:
          typeof e.predictionSnapshot?.rawScore === 'number'
            ? e.predictionSnapshot.rawScore / 100
            : e.priorProbability,
        outcome: e.status === 'hit' ? 1 : 0,
      })),
    );
    const platt = fitPlattCalibration(entries);
    const topTechniques = computeTechniqueAccuracy(entries)
      .filter((r) => r.decidedCount > 0 && r.observedHitRate !== null)
      .slice(0, 3);
    return {
      total: entries.length,
      resolvedCount: resolved.length,
      pending,
      exactHits,
      unclear,
      misses,
      hitRate,
      ci,
      brier,
      platt,
      topTechniques,
    };
  }, [entries]);

  if (!isPro) {
    const pct = Math.round(stats.hitRate * 100);
    return (
      <section
        aria-label="Personal prediction track record"
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-[0.06em] uppercase text-[var(--accent-secondary)]">
              Personal Tracking
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
              Your Prediction Track Record
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenJournal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
          >
            Open Journal <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {stats.resolvedCount === 0 ? (
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {stats.pending > 0
              ? `You have ${stats.pending} saved note${stats.pending === 1 ? '' : 's'} waiting to be checked off in your Journal.`
              : 'Save any outlook to your Journal to track how well it matches real life over time.'}
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-[var(--text-body)]">
                <strong className="text-[var(--text-primary)]">{stats.exactHits}</strong> of{' '}
                <strong className="text-[var(--text-primary)]">{stats.resolvedCount}</strong> checked notes matched your experience
              </span>
              <span className={`font-mono font-semibold ${pct >= 65 ? 'text-[#16A34A]' : pct >= 45 ? 'text-[#6EE7B7]' : 'text-[var(--tone-warning)]'}`}>
                {pct}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden" aria-hidden="true">
              <div
                className={`h-full rounded-full transition-all duration-300 ${pct >= 65 ? 'bg-[#16A34A]' : pct >= 45 ? 'bg-[#6EE7B7]' : 'bg-[var(--tone-warning)]'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {stats.pending > 0 && (
              <p className="text-[11px] text-[var(--text-muted)]">
                {stats.pending} more note{stats.pending === 1 ? '' : 's'} pending review.
              </p>
            )}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Personal prediction accuracy scorecard"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.06em] uppercase text-[var(--accent-secondary)]">
            Empirical Feedback Loop
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] mt-1">
            Your Accuracy Scorecard
          </h3>
        </div>
        <button
          type="button"
          onClick={onOpenJournal}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
        >
          Open Journal &amp; Calibration <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {stats.resolvedCount === 0 ? (
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <BookOpenCheck
              className="w-5 h-5 text-[var(--accent-secondary)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1 text-xs leading-relaxed">
              <p className="font-semibold text-[var(--text-primary)]">
                Not enough resolved predictions yet ({stats.resolvedCount}/{stats.platt.minSampleSize} for calibration)
              </p>
              <p className="text-[var(--text-secondary)]">
                {stats.pending > 0
                  ? `You have ${stats.pending} logged prediction${stats.pending === 1 ? '' : 's'} awaiting outcome review. Mark outcomes in the Journal to unlock calibrated probability estimates and Brier accuracy tracking.`
                  : 'Use the one-click Log button on any Verdict or Event Timing card to start tracking real-world accuracy. Demo data is never mixed into your scorecard.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenJournal}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors shrink-0"
          >
            {stats.pending > 0 ? 'Review Pending' : 'Log First Prediction'}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                Hit Rate (n={stats.resolvedCount})
              </div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                {Math.round(stats.hitRate * 100)}%
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                {stats.ci ? (
                  <GlossaryTerm
                    termKey="wilson_ci"
                    label={`95% CI: ${Math.round(stats.ci.low * 100)}–${Math.round(stats.ci.high * 100)}%`}
                  />
                ) : (
                  '95% CI: —'
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                <GlossaryTerm termKey="brier_score" label="Brier Score" />
              </div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                {stats.brier !== null ? stats.brier.toFixed(3) : '—'}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                {stats.brier !== null && stats.brier < 0.25
                  ? 'Better than 0.250 baseline'
                  : 'Baseline coin-flip = 0.250'}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                <GlossaryTerm termKey="platt_calibration" label="Calibration" />
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                {stats.platt.isCalibrated && (
                  <ShieldCheck className="w-4 h-4 text-[var(--tone-success)] shrink-0" aria-hidden="true" />
                )}
                <span>
                  {stats.platt.isCalibrated
                    ? 'Active'
                    : `${stats.platt.sampleSize}/${stats.platt.minSampleSize} logged`}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                {stats.platt.isCalibrated
                  ? 'Calibrated probabilities live'
                  : 'Heuristic Signal Index active'}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              <div className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                Outcomes Logged
              </div>
              <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                {stats.exactHits} Hit · {stats.misses} Miss{stats.unclear > 0 ? ` · ${stats.unclear} Unclear` : ''}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                {stats.pending} pending review
              </div>
            </div>
          </div>

          {!compact && stats.topTechniques.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[var(--text-secondary)] pt-1">
              <span className="text-[var(--text-muted)]">Top tracked methods:</span>
              {stats.topTechniques.map((row) => (
                <span key={row.technique} className="font-mono tabular-nums">
                  <span className="text-[var(--text-primary)] font-medium">{row.technique}</span>{' '}
                  {Math.round((row.observedHitRate ?? 0) * 100)}% (n={row.decidedCount})
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};
