import React from 'react';
import type { EventDomainScanReport, EventScannerHorizonYears, FutureEventScanResult } from '../../shared/types';
import { scoreBandColorClasses } from './scannerFormatters';

const PEAK_THRESHOLD = 72;
const STRONG_THRESHOLD = 60;
const MODERATE_THRESHOLD = 45;

interface ConvergenceBarChartProps {
  scanResult: FutureEventScanResult;
  activeDomain: EventDomainScanReport;
  horizonYears: EventScannerHorizonYears;
  highlightedRange: { startDateIso: string; endDateIso: string } | null;
  onInspectPeakDate: (dateIso: string) => void;
  simpleMode?: boolean;
}

export const ConvergenceBarChart: React.FC<ConvergenceBarChartProps> = ({
  scanResult,
  activeDomain,
  horizonYears,
  highlightedRange,
  onInspectPeakDate,
  simpleMode = false,
}) => {
  const peak = PEAK_THRESHOLD;
  const strong = STRONG_THRESHOLD;

  return (
    <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {simpleMode
            ? `${horizonYears}-Year Opportunity Timeline`
            : `${horizonYears}-Year Convergence Index Curve (${scanResult.sampleCadenceLabel})`}
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" /> {simpleMode ? 'Peak' : `Peak (≥${peak})`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#6EE7B7]" /> {simpleMode ? 'Strong' : `Strong (${strong}–${peak - 1})`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--tone-warning)]" /> {simpleMode ? 'Moderate' : `Moderate (${MODERATE_THRESHOLD}–${strong - 1})`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--text-muted)]/60" /> {simpleMode ? 'Quiet' : `Quiet (<${MODERATE_THRESHOLD})`}
          </span>
          {!simpleMode && (
            <span className="hidden sm:inline text-[var(--text-muted)]">
              · Amber cap = friction flagged
            </span>
          )}
        </div>
      </div>

      <div className="relative h-24 pt-2">
        {/* Horizontal Threshold Reference Lines */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-dashed border-[#16A34A]/35 pointer-events-none"
          style={{ bottom: `${peak}%` }}
        >
          {!simpleMode && (
            <span className="absolute right-0 -top-3.5 text-[9px] font-mono text-[#16A34A]/85">
              {peak}
            </span>
          )}
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-dashed border-[#6EE7B7]/35 pointer-events-none"
          style={{ bottom: `${strong}%` }}
        >
          {!simpleMode && (
            <span className="absolute right-0 -top-3.5 text-[9px] font-mono text-[#6EE7B7]/85">
              {strong}
            </span>
          )}
        </div>

        <div
          className="relative flex items-end gap-[3px] h-full"
          role="list"
          aria-label={`${activeDomain.label} opportunity timeline`}
        >
          {activeDomain.timelineSamples.map((pt) => {
            const band = scoreBandColorClasses(pt.convergenceScore);
            const hasFrictionFlag = !simpleMode && pt.verdict === 'Conditional / Friction';
            const heightPct = Math.max(10, pt.convergenceScore);
            const inHoveredWindow = highlightedRange
              ? pt.dateIso >= highlightedRange.startDateIso &&
                pt.dateIso <= highlightedRange.endDateIso
              : true;
            const tooltip = simpleMode
              ? `${pt.dateIso} · ${band.label}`
              : `${pt.dateIso} · Index ${pt.convergenceScore}/100 (${pt.systemsAgreeing}/4 systems · ${pt.verdict})\nVimshottari: ${pt.vimshottariChain}\nChara: ${pt.charaChain}\nJupiter in ${pt.jupiterSign} · Saturn in ${pt.saturnSign}\nClick to inspect this exact date`;
            return (
              <button
                key={pt.dateIso}
                type="button"
                role="listitem"
                onClick={() => onInspectPeakDate(pt.dateIso)}
                title={tooltip}
                className={`flex-1 min-w-[4px] rounded-t-[2px] transition-all cursor-pointer ${band.bar} ${
                  hasFrictionFlag ? 'border-t-2 border-[var(--tone-warning)]' : ''
                } ${
                  highlightedRange
                    ? inHoveredWindow
                      ? 'opacity-100 ring-1 ring-[var(--accent-primary)]/80'
                      : 'opacity-25'
                    : 'opacity-95'
                }`}
                style={{ height: `${heightPct}%` }}
                aria-label={
                  simpleMode
                    ? `Inspect ${pt.dateIso}, ${band.label}`
                    : `Inspect ${pt.dateIso}, Signal Index ${pt.convergenceScore} of 100, ${pt.verdict}`
                }
              />
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
        <span>{scanResult.startDateIso}</span>
        <span>
          {
            activeDomain.timelineSamples[Math.floor(activeDomain.timelineSamples.length / 2)]
              ?.dateIso
          }
        </span>
        <span>{scanResult.endDateIso}</span>
      </div>
    </div>
  );
};
