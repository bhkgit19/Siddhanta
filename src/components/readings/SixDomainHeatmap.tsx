import React from 'react';
import type { EventScannerDomainId, FutureEventScanResult } from '../../shared/types';
import { scoreBandColorClasses } from './scannerFormatters';

interface SixDomainHeatmapProps {
  scanResult: FutureEventScanResult;
  selectedDomainId: EventScannerDomainId;
  onSelectDomain: (id: EventScannerDomainId) => void;
  onInspectPeakDate: (dateIso: string) => void;
}

export const SixDomainHeatmap: React.FC<SixDomainHeatmapProps> = ({
  scanResult,
  selectedDomainId,
  onSelectDomain,
  onInspectPeakDate,
}) => {
  const sampleDates = scanResult.domains[0]?.timelineSamples ?? [];
  if (sampleDates.length === 0) return null;

  return (
    <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          All 6 Domains Overlap Heatmap
        </span>
        <span className="text-[var(--text-muted)]">
          Spot simultaneous peaks across life areas · Click any cell to inspect
        </span>
      </div>

      <div className="space-y-1.5 overflow-x-auto">
        {scanResult.domains.map((dom) => {
          const isActive = dom.domainId === selectedDomainId;
          return (
            <div
              key={dom.domainId}
              className="grid grid-cols-[78px_minmax(0,1fr)] items-center gap-2 min-w-[420px]"
            >
              <button
                type="button"
                onClick={() => onSelectDomain(dom.domainId)}
                className={`text-left text-[11px] font-medium truncate transition-colors ${
                  isActive
                    ? 'text-[var(--accent-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {dom.shortLabel}
              </button>
              <div className="flex items-center gap-[2px]">
                {dom.timelineSamples.map((pt) => {
                  const band = scoreBandColorClasses(pt.convergenceScore);
                  return (
                    <button
                      key={`${dom.domainId}-${pt.dateIso}`}
                      type="button"
                      onClick={() => {
                        onSelectDomain(dom.domainId);
                        onInspectPeakDate(pt.dateIso);
                      }}
                      title={`${dom.label} · ${pt.dateIso} · ${band.label} (${pt.convergenceScore}/100 · ${pt.verdict})`}
                      aria-label={`${dom.shortLabel} ${pt.dateIso}: ${band.label} ${pt.convergenceScore} of 100`}
                      className={`flex-1 min-w-[3px] h-4 rounded-[2px] transition-colors ${band.cell}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="grid grid-cols-[78px_minmax(0,1fr)] items-center gap-2 min-w-[420px] pt-1">
          <span />
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
            <span>{scanResult.startDateIso}</span>
            <span>{sampleDates[Math.floor(sampleDates.length / 2)]?.dateIso}</span>
            <span>{scanResult.endDateIso}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
