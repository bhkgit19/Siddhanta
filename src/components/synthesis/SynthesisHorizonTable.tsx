import React, { useState } from 'react';
import { Calendar, ChevronDown, Download } from 'lucide-react';
import type { SynthesisResult } from '../../shared/types';
import { useExperienceMode } from '../../utils/experienceMode';
import { exportSynthesisHorizonCsv, exportSynthesisHorizonIcs } from './synthesisExport';

const RATING_COLOR: Record<'Peak Window' | 'Supportive' | 'Mixed' | 'Caution', string> = {
  'Peak Window': 'text-[var(--tone-positive)] font-semibold',
  Supportive: 'text-[var(--accent-primary)] font-semibold',
  Mixed: 'text-[var(--tone-warning)] font-medium',
  Caution: 'text-[var(--tone-danger)] font-medium',
};

interface SynthesisHorizonTableProps {
  result: SynthesisResult;
  chartName: string;
}

export const SynthesisHorizonTable: React.FC<SynthesisHorizonTableProps> = ({
  result,
  chartName,
}) => {
  const { isPro } = useExperienceMode();
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});

  if (result.horizonTimeline.length === 0) return null;

  return (
    <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Future Transit &amp; Dasha Timing Windows ({result.horizonMonths} Months)
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {isPro
              ? 'Swiss Ephemeris monthly checkpoints combining Vimshottari, Jaimini Chara, KP Gochara, K.N. Rao Double Transit, BPHS Ashtakavarga BAV, and Naadi slow-planet linkages.'
              : 'Monthly checkpoints highlighting peak openings and steadier consolidation months. Click any month for its note.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] mr-1">
            {result.startDateIso} → {result.endDateIso}
          </span>
          <button
            type="button"
            onClick={() => exportSynthesisHorizonCsv(result, chartName)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportSynthesisHorizonIcs(result, chartName)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            .ics
          </button>
        </div>
      </div>

      {(result.peakWindows.length > 0 || result.cautionWindows.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-faint)] border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
          <div className="p-4 space-y-1.5">
            <div className="text-xs font-semibold text-[var(--tone-positive)]">
              Strongest Timing Windows
            </div>
            {result.peakWindows.length > 0 ? (
              <ul className="space-y-1 text-xs text-[var(--text-primary)]">
                {result.peakWindows.map((pw) => (
                  <li key={pw.monthLabel}>
                    <span className="font-mono font-semibold">{pw.monthLabel}</span> — {pw.reason}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-xs text-[var(--text-muted)]">
                No high-peak window in this horizon; focus on steady incremental work.
              </div>
            )}
          </div>
          <div className="p-4 space-y-1.5">
            <div className="text-xs font-semibold text-[var(--tone-warning)]">
              Pacing &amp; Consolidation Months
            </div>
            {result.cautionWindows.length > 0 ? (
              <ul className="space-y-1 text-xs text-[var(--text-primary)]">
                {result.cautionWindows.map((cw) => (
                  <li key={cw.monthLabel}>
                    <span className="font-mono font-semibold">{cw.monthLabel}</span> — {cw.reason}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-xs text-[var(--tone-positive)]">
                No major caution-only months flagged in this span.
              </div>
            )}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-2.5 px-4">Month</th>
              <th className="py-2.5 px-3">Vimshottari</th>
              {isPro && <th className="py-2.5 px-3">Chara Dasha</th>}
              <th className="py-2.5 px-3">Jup / Sat / Rahu</th>
              <th className="py-2.5 px-3">{isPro ? 'BAV & Signals' : 'Signals'}</th>
              <th className="py-2.5 px-3 text-right">Score</th>
              <th className="py-2.5 px-4">Window Rating</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-faint)]">
            {result.horizonTimeline.map((row) => {
              const isExpanded = Boolean(expandedMonths[row.monthLabel]);
              return (
                <React.Fragment key={row.monthLabel}>
                  <tr className="hover:bg-[var(--bg-elevated)] align-top">
                    <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedMonths((prev) => ({
                            ...prev,
                            [row.monthLabel]: !prev[row.monthLabel],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 hover:text-[var(--accent-primary)] transition-colors"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-150 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                        {row.monthLabel}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[var(--text-primary)] whitespace-nowrap">
                      {row.vimshottariLabel}
                    </td>
                    {isPro && (
                      <td className="py-2.5 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                        {row.charaLabel}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-[var(--text-primary)] whitespace-nowrap">
                      {row.jupiterSign} · {row.saturnSign} · {row.rahuSign}
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-muted)]">
                      {isPro && (
                        <div className="font-mono tabular-nums text-[var(--text-primary)]">
                          {row.bavScoreNote}
                        </div>
                      )}
                      <div>
                        {row.doubleTransitActive ? 'Double Transit · ' : ''}
                        {row.kpTransitMatch ? 'KP Gochara · ' : ''}
                        {row.naadiLinkNote}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      {row.windowScore}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={RATING_COLOR[row.rating]}>{row.rating}</span>
                    </td>
                  </tr>
                  {isExpanded && row.summary && (
                    <tr className="bg-[var(--bg-subtle)]">
                      <td
                        colSpan={isPro ? 7 : 6}
                        className="px-6 py-2.5 text-xs text-[var(--text-body)] leading-relaxed"
                      >
                        {row.summary}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
