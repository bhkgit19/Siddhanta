import React from 'react';
import type { AshtakavargaHousePrediction } from '../shared/types';

interface AshtakavargaSavBarChartProps {
  houses: AshtakavargaHousePrediction[];
}

export const AshtakavargaSavBarChart: React.FC<AshtakavargaSavBarChartProps> = ({ houses }) => {
  const maxVal = Math.max(40, ...houses.map((h) => h.savBindus));
  const meanPct = Math.round((28 / maxVal) * 100);

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
            12-House SAV Profile (Sarvashtakavarga · 337 Bindus)
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            At-a-glance strength across all twelve houses. Dashed line marks the ~28-bindu zodiac
            mean.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1 text-[#16A34A]">
            <span className="w-2 h-2 rounded-sm bg-[#16A34A]" aria-hidden="true" />
            ≥30 Strong
          </span>
          <span className="inline-flex items-center gap-1 text-[#6EE7B7]">
            <span className="w-2 h-2 rounded-sm bg-[#6EE7B7]" aria-hidden="true" />
            25–29 Mixed
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--tone-warning)]">
            <span className="w-2 h-2 rounded-sm bg-[var(--tone-warning)]" aria-hidden="true" />
            &lt;25 Lean
          </span>
        </div>
      </div>

      <div className="sm:hidden text-[10px] font-mono text-[var(--text-muted)] text-right -mb-1">
        Swipe chart →
      </div>
      <div className="overflow-x-auto no-scrollbar">
        <div className="relative pt-4 pb-1 min-w-[440px] sm:min-w-0">
        {/* ~28 bindu reference line */}
        <div
          className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[var(--border-default)]"
          style={{ bottom: `calc(${meanPct}% * 0.72 + 2.25rem)` }}
          aria-hidden="true"
        >
          <span className="absolute right-0 -top-3.5 text-[9px] font-mono text-[var(--text-muted)] bg-[var(--bg-subtle)] px-1">
            avg ~28
          </span>
        </div>

        <div className="grid grid-cols-12 gap-1 sm:gap-2 items-end h-40">
          {houses.map((h) => {
            const pct = Math.max(10, Math.round((h.savBindus / maxVal) * 100));
            const isDusthana = h.house === 6 || h.house === 8 || h.house === 12;
            const barClass =
              h.savBindus >= 30
                ? 'bg-[#16A34A]'
                : h.savBindus >= 25
                  ? 'bg-[#6EE7B7]'
                  : 'bg-[var(--tone-warning)]';
            return (
              <div
                key={h.house}
                className="flex flex-col items-center justify-end h-full min-w-0"
                title={`H${h.house} ${h.signName}: ${h.savBindus} SAV (${h.savBand})${isDusthana ? ' · Dusthana (read inversely)' : ''}`}
              >
                <span className="font-mono tabular-nums text-[10px] font-semibold text-[var(--text-primary)] mb-1">
                  {h.savBindus}
                </span>
                <div className="w-full flex items-end justify-center h-[72%]">
                  <div
                    className={`w-full max-w-[30px] rounded-t-md ${barClass} ${isDusthana ? 'opacity-75' : ''} sav-bar-rise`}
                    style={{
                      height: `${pct}%`,
                      animationDelay: `${(h.house - 1) * 28}ms`,
                    }}
                  />
                </div>
                <span className="font-mono text-[10px] text-[var(--text-primary)] mt-1 leading-none">
                  H{h.house}
                  {isDusthana ? '*' : ''}
                </span>
                <span className="text-[9px] text-[var(--text-muted)] leading-tight hidden sm:block">
                  {h.signName.slice(0, 3)}
                </span>
              </div>
            );
          })}
        </div>
        </div>
      </div>

      <p className="text-[10px] text-[var(--text-muted)]">
        * Dusthana houses (H6, H8, H12) are read inversely in classical Ashtakavarga: leaner bindus
        are protective, while higher bindus keep those areas busier.
      </p>
    </div>
  );
};
