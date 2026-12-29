import React from 'react';
import { CalendarRange, Loader2 } from 'lucide-react';
import type { SbcSlowMoverSegment, SbcSlowMoverTimelineResult } from '../../shared/types';

interface SbcSlowMoverTimelineCardProps {
  timeline: SbcSlowMoverTimelineResult | null;
  loading: boolean;
  error: string | null;
  onJumpToDate: (dateIso: string) => void;
  activeDashaRoles?: Record<string, Array<'MD' | 'AD' | 'PD'>>;
}

const PLANET_ORDER: Array<'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu'> = [
  'Jupiter',
  'Saturn',
  'Rahu',
  'Ketu',
];

function pctBetween(dateIso: string, startIso: string, totalMs: number): number {
  const ms = Date.parse(`${dateIso}T12:00:00Z`) - Date.parse(`${startIso}T12:00:00Z`);
  return Math.max(0, Math.min(100, (ms / totalMs) * 100));
}

function segmentBarClasses(seg: SbcSlowMoverSegment): string {
  if (seg.nature === 'Shubha (Benefic)') {
    return seg.isCurrent
      ? 'bg-[var(--tone-positive)]/35 border-[var(--tone-positive)] text-[var(--tone-positive)]'
      : 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)] text-[var(--tone-positive)]';
  }
  return seg.isCurrent
    ? 'bg-[var(--tone-danger)]/30 border-[var(--tone-danger)] text-[var(--tone-danger)]'
    : 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)] text-[var(--tone-danger)]';
}

export const SbcSlowMoverTimelineCard: React.FC<SbcSlowMoverTimelineCardProps> = ({
  timeline,
  loading,
  error,
  onJumpToDate,
  activeDashaRoles = {},
}) => {
  const totalMs = timeline
    ? Math.max(
        86_400_000,
        Date.parse(`${timeline.windowEndDate}T12:00:00Z`) -
          Date.parse(`${timeline.windowStartDate}T12:00:00Z`) +
          86_400_000,
      )
    : 1;
  const anchorPct = timeline
    ? pctBetween(timeline.anchorDate, timeline.windowStartDate, totalMs)
    : 33;

  return (
    <section
      aria-label="Slow-Mover Sarvatobhadra Shift Timeline"
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-faint)] pb-3">
        <div className="space-y-0.5">
          <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            Slow-Mover Vedha Shift Timeline (−90d → +180d)
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            Swiss Ephemeris 28-Nakshatra ingresses, retrograde flips, and Stambhana dates for Jupiter, Saturn, Rahu &amp; Ketu under the active ray lineage ({timeline?.rayMode === '3-ray' ? 'Full 3-Ray' : timeline?.rayMode === 'hybrid-3-ray' ? 'Hybrid 3-Ray' : '2-Ray Motion'}). Click any segment to jump the SBC grid to that date.
          </p>
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] text-[11px] font-medium">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            Scanning…
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 py-2 text-xs text-[var(--tone-danger)]">
          {error}
        </div>
      )}

      {!timeline && !error && loading && (
        <div className="h-36 rounded-xl bg-[var(--bg-subtle)] animate-pulse border border-[var(--border-faint)]" />
      )}

      {timeline && (
        <div className="space-y-4">
          {/* Axis labels */}
          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] pl-16 sm:pl-20 pr-1">
            <span>{timeline.windowStartDate}</span>
            <span className="text-[var(--accent-primary)] font-semibold">
              Selected: {timeline.anchorDate}
            </span>
            <span>{timeline.windowEndDate}</span>
          </div>

          {/* Swimlanes per slow planet */}
          <div className="space-y-3">
            {PLANET_ORDER.map((planet) => {
              const segs = timeline.segments.filter((s) => s.planet === planet);
              const activeSeg = segs.find((s) => s.isCurrent) ?? segs[0];
              const dRoles = activeDashaRoles[planet] ?? [];
              const hasDirectionFlip = segs.some((s, idx) => idx > 0 && s.isRetro !== segs[idx - 1].isRetro);
              const isDashaTurn =
                dRoles.some((r) => r === 'MD' || r === 'AD') &&
                (hasDirectionFlip || segs.some((s) => s.hasStationary));
              return (
                <div key={planet} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-16 sm:w-20 shrink-0 text-xs font-semibold text-[var(--text-primary)] flex flex-wrap items-center gap-1 leading-tight">
                      <span>{planet}</span>
                      {dRoles.map((r) => (
                        <span
                          key={`${planet}-dr-${r}`}
                          className="px-1 py-0 rounded text-[8px] font-mono font-bold bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                        >
                          {r}
                        </span>
                      ))}
                      {isDashaTurn && (
                        <span
                          title="Active MD/AD lord stations or flips diagonal during this window"
                          className="px-1 py-0 rounded text-[8px] font-mono font-bold bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]"
                        >
                          Turn
                        </span>
                      )}
                    </div>
                    <div className="relative flex-1 h-8 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-faint)] overflow-hidden">
                      {/* Vertical anchor date marker */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 w-px bg-[var(--accent-primary)] z-10 pointer-events-none"
                        style={{ left: `${anchorPct}%` }}
                      />
                      {segs.map((seg) => {
                        const left = pctBetween(seg.startDate, timeline.windowStartDate, totalMs);
                        const endMs =
                          Date.parse(`${seg.endDate}T12:00:00Z`) +
                          86_400_000 -
                          Date.parse(`${timeline.windowStartDate}T12:00:00Z`);
                        const right = Math.max(left + 1.2, Math.min(100, (endMs / totalMs) * 100));
                        const width = Math.max(1.2, right - left);
                        const title = [
                          `${seg.planet} in ${seg.nakshatra28Name}${seg.isRetro ? ' (R)' : ' (D)'}`,
                          `${seg.startsBeforeWindow ? '≤ ' : ''}${seg.startDate} → ${seg.endDate}${seg.endsAfterWindow ? ' +' : ''} (${seg.days}d)`,
                          seg.hasStationary ? `Stambhana: ${seg.stationaryDates.join(', ')}` : '',
                          seg.targetsHit.length > 0 ? `Pillars: ${seg.targetsHit.join(', ')}` : 'No 5-pillar hits',
                          seg.sensitiveStarsHit.length > 0 ? `Stars: ${seg.sensitiveStarsHit.join(', ')}` : '',
                        ]
                          .filter(Boolean)
                          .join('\n');

                        return (
                          <button
                            key={`${seg.planet}-${seg.startDate}-${seg.nakshatra28Index}-${seg.isRetro ? 'R' : 'D'}`}
                            type="button"
                            title={title}
                            onClick={() => onJumpToDate(seg.isCurrent ? timeline.anchorDate : seg.startDate)}
                            className={`absolute top-1 bottom-1 rounded border text-[10px] font-medium px-1.5 truncate text-left transition-opacity hover:opacity-90 cursor-pointer ${segmentBarClasses(seg)} ${
                              seg.isRetro ? 'border-dashed' : ''
                            }`}
                            style={{ left: `${left}%`, width: `${width}%` }}
                          >
                            {width >= 10
                              ? `${seg.nakshatra28Name}${seg.isRetro ? ' ®' : ''}${seg.hasStationary ? ' *' : ''}`
                              : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active window summary line + hit tags */}
                  {activeSeg && (
                    <div className="pl-16 sm:pl-20 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[var(--text-muted)]">
                      <span className="font-mono tabular-nums text-[var(--text-body)]">
                        Active: <strong>{activeSeg.nakshatra28Name}</strong>
                        {activeSeg.isRetro ? ' (R)' : ' (D)'} ·{' '}
                        {activeSeg.startsBeforeWindow ? '≤ ' : ''}
                        {activeSeg.startDate} → {activeSeg.endDate}
                        {activeSeg.endsAfterWindow ? ' +' : ''}
                      </span>
                      {activeSeg.targetsHit.slice(0, 3).map((t) => (
                        <span
                          key={`${planet}-t-${t}`}
                          className="px-1.5 py-0.5 rounded bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)] font-mono"
                        >
                          {t}
                        </span>
                      ))}
                      {activeSeg.sensitiveStarsHit.slice(0, 3).map((st) => (
                        <span
                          key={`${planet}-s-${st}`}
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] font-mono"
                        >
                          {st}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Upcoming shifts compact table / mobile cards */}
          <div className="pt-2 border-t border-[var(--border-faint)] space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Active &amp; Upcoming Shifts (Next 180 Days)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {timeline.segments
                .filter((s) => s.endDate >= timeline.anchorDate)
                .sort((a, b) => a.startDate.localeCompare(b.startDate))
                .map((seg) => (
                  <div
                    key={`card-${seg.planet}-${seg.startDate}-${seg.nakshatra28Index}-${seg.isRetro ? 'R' : 'D'}`}
                    className={`rounded-xl border px-3 py-2 flex items-start justify-between gap-2 ${
                      seg.isCurrent
                        ? 'bg-[var(--accent-wash)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {seg.planet} → {seg.nakshatra28Name}
                        </span>
                        {(activeDashaRoles[seg.planet] ?? []).map((r) => (
                          <span
                            key={`card-dr-${seg.planet}-${r}`}
                            className="px-1 py-0 rounded text-[9px] font-mono font-bold bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                          >
                            {r}
                          </span>
                        ))}
                        {seg.hasStationary &&
                          (activeDashaRoles[seg.planet] ?? []).some((r) => r === 'MD' || r === 'AD') && (
                            <span className="px-1.5 py-0 rounded text-[9px] font-mono font-bold bg-[var(--accent-primary)] text-[var(--accent-ink)]">
                              ★ Dasha-Lord Turn
                            </span>
                          )}
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {seg.isRetro ? 'Retro' : 'Direct'}
                        </span>
                        {seg.isCurrent && (
                          <span className="px-1.5 py-0 rounded text-[9px] font-mono font-bold bg-[var(--accent-primary)] text-[var(--accent-ink)]">
                            NOW
                          </span>
                        )}
                        {seg.hasStationary && (
                          <span className="px-1.5 py-0 rounded text-[9px] font-mono border bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]">
                            *Stambhana
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                        {seg.startsBeforeWindow ? '≤ ' : ''}
                        {seg.startDate} → {seg.endDate}
                        {seg.endsAfterWindow ? ' +' : ''} ({seg.days}d)
                      </div>
                      {(seg.targetsHit.length > 0 || seg.sensitiveStarsHit.length > 0) && (
                        <div className="text-[10px] text-[var(--text-body)] truncate">
                          Hits: {[...seg.targetsHit, ...seg.sensitiveStarsHit].slice(0, 4).join(', ')}
                        </div>
                      )}
                    </div>
                    {!seg.isCurrent && (
                      <button
                        type="button"
                        onClick={() => onJumpToDate(seg.startDate)}
                        className="rounded-lg px-2 py-1 text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] hover:border-[var(--accent-border)] transition-colors cursor-pointer shrink-0"
                      >
                        Inspect →
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] text-[var(--text-muted)] pt-1">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm border border-[var(--tone-positive)] bg-[var(--tone-positive-bg)] inline-block" /> Shubha (Jupiter)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm border border-[var(--tone-danger)] bg-[var(--tone-danger-bg)] inline-block" /> Papa (Saturn/Nodes)
            </span>
            <span>Dashed border = Retrograde (®)</span>
            <span>* = Stationary (Stambhana)</span>
          </div>
        </div>
      )}
    </section>
  );
};
