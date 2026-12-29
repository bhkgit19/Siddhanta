import React from 'react';
import type { CompetingRiskSummary } from '../shared/types';

interface SurvivalAnalysisCardProps {
  analysis: CompetingRiskSummary;
}

export function SurvivalAnalysisCard({ analysis }: SurvivalAnalysisCardProps) {
  const {
    totalObservations,
    censoredCount,
    causeCounts,
    medianEventFreeDays,
    maxFollowUpDays,
    finalCifHit,
    finalCifPartial,
    finalCifMiss,
    finalCifNoCall,
    curve,
    logRank,
    summary,
  } = analysis;

  // SVG dimensions for stacked Aalen-Johansen CIF curve
  const W = 420;
  const H = 156;
  const padL = 36;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const maxDay = Math.max(1, maxFollowUpDays);

  const xOf = (day: number) => padL + (day / maxDay) * innerW;
  const yOf = (val: number) => padT + (1 - Math.max(0, Math.min(1, val))) * innerH;

  const hasCurve = curve.length >= 2;

  function stepPath(getValue: (pt: (typeof curve)[number]) => number): string {
    if (!hasCurve) return '';
    let d = `M ${xOf(curve[0].day).toFixed(1)} ${yOf(getValue(curve[0])).toFixed(1)}`;
    for (let i = 1; i < curve.length; i++) {
      const prevY = yOf(getValue(curve[i - 1])).toFixed(1);
      const currX = xOf(curve[i].day).toFixed(1);
      const currY = yOf(getValue(curve[i])).toFixed(1);
      d += ` L ${currX} ${prevY} L ${currX} ${currY}`;
    }
    return d;
  }

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Time-to-Event &amp; Competing-Risk Analysis
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Kaplan-Meier event-free survival &amp; Aalen-Johansen Cumulative Incidence (CIF)
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          n={totalObservations} · {censoredCount} open/censored
        </span>
      </div>

      {/* Compact KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--tone-positive)]">
            CIF Hit
          </div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-[var(--text-primary)]">
            {(finalCifHit * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">n={causeCounts.hit}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
            CIF Partial
          </div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-[var(--text-primary)]">
            {(finalCifPartial * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">n={causeCounts.partial}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--tone-danger)]">
            CIF Miss
          </div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-[var(--text-primary)]">
            {(finalCifMiss * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">n={causeCounts.miss}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            No-Call
          </div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-[var(--text-primary)]">
            {(finalCifNoCall * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">n={causeCounts.no_call}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 col-span-2 sm:col-span-1">
          <div className="text-[10px] uppercase tracking-wider text-[var(--accent-secondary)]">
            Median Time
          </div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-[var(--text-primary)]">
            {medianEventFreeDays !== null ? `${medianEventFreeDays}d` : '—'}
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">
            Max {maxFollowUpDays}d
          </div>
        </div>
      </div>

      {/* Inline SVG Step-Curve Plot */}
      {hasCurve ? (
        <div className="space-y-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto max-h-48 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
            role="img"
            aria-label="Aalen-Johansen competing-risk cumulative incidence curves over follow-up days"
          >
            {/* Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((g) => (
              <g key={g}>
                <line
                  x1={padL}
                  y1={yOf(g)}
                  x2={W - padR}
                  y2={yOf(g)}
                  stroke="var(--border-subtle)"
                  strokeDasharray={g === 0.5 ? '3 3' : undefined}
                  strokeWidth={0.7}
                />
                <text
                  x={padL - 5}
                  y={yOf(g) + 3}
                  textAnchor="end"
                  fill="var(--text-muted)"
                  style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '8px' }}
                >
                  {Math.round(g * 100)}%
                </text>
              </g>
            ))}

            {/* Survival S(t) dashed reference */}
            <path
              d={stepPath((pt) => pt.survivalOverall)}
              fill="none"
              stroke="var(--accent-secondary)"
              strokeWidth={1.4}
              strokeDasharray="4 2"
            />
            {/* Hit CIF */}
            <path
              d={stepPath((pt) => pt.cifHit)}
              fill="none"
              stroke="var(--tone-positive)"
              strokeWidth={2}
            />
            {/* Partial CIF */}
            <path
              d={stepPath((pt) => pt.cifPartial)}
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth={1.6}
            />
            {/* Miss CIF */}
            <path
              d={stepPath((pt) => pt.cifMiss)}
              fill="none"
              stroke="var(--tone-danger)"
              strokeWidth={1.6}
            />

            <text
              x={padL + innerW / 2}
              y={H - 7}
              textAnchor="middle"
              fill="var(--text-muted)"
              style={{ fontSize: '8.5px' }}
            >
              Days from Target Window Start (0 → {maxFollowUpDays}d)
            </text>
          </svg>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[var(--tone-positive)]" /> Hit CIF
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[var(--accent-primary)]" /> Partial CIF
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[var(--tone-danger)]" /> Miss CIF
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t border-dashed border-[var(--accent-secondary)]" /> Overall Survival S(t)
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-muted)] text-center">
          Resolve at least one logged prediction window to plot survival and competing-risk incidence curves.
        </div>
      )}

      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{summary}</p>

      {logRank && (
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 text-xs space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-semibold text-[var(--text-primary)]">
              Mantel-Cox Log-Rank Test ({logRank.groupALabel} vs. {logRank.groupBLabel})
            </span>
            <span className="font-mono tabular-nums text-[var(--text-muted)]">
              χ²={logRank.chiSquare.toFixed(2)} · p={logRank.pValue.toFixed(3)}
            </span>
          </div>
          <p className="text-[var(--text-muted)]">{logRank.note}</p>
        </div>
      )}
    </div>
  );
}
