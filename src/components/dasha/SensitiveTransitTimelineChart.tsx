import React, { useEffect, useMemo, useState } from 'react';
import { CalendarRange, ChevronLeft, ChevronRight, Flame, RotateCcw, X, ZoomIn } from 'lucide-react';
import type { PlanetId } from '../../shared/types';
import type { SemanticTone } from '../../utils/dashaViewModel';

export type TimelineCategory = 'caution' | 'watchful' | 'turning' | 'fortune';

export interface TimelineTransitItem {
  id: string;
  planet: PlanetId;
  roleLabel: string;
  label: string;
  subLabel: string;
  category: TimelineCategory;
  isBreakthrough?: boolean;
  isThreeActRetroLoop?: boolean;
  passCount?: number;
  statusLabel: string;
  sourceLabel: 'D-3/D-9 Band' | 'Extended Point';
  startDateIso: string;
  endDateIso: string;
  peakDateIso: string;
  durationDays: number | null;
  tone: SemanticTone;
}

interface SensitiveTransitTimelineChartProps {
  items: TimelineTransitItem[];
  planetOrder: Array<{ planet: PlanetId; roleLabel: string }>;
  periodStartIso: string;
  periodEndIso: string;
  transitDate: string;
  onJumpToDate?: (dateIso: string) => void;
  highlightedId?: string | null;
  onHighlightChange?: (id: string | null) => void;
  /** Hide technical jargon (MD/AD/PD codes, degree bands, retrograde counters, source tags). */
  simpleMode?: boolean;
  /** Optional controlled category filter synced with external summary cards. */
  isolatedCategory?: TimelineCategory | null;
  onIsolatedCategoryChange?: (cat: TimelineCategory | null) => void;
  /** Optional callback fired when a user clicks a bar (e.g., to scroll its guide card into view). */
  onSelectBar?: (item: TimelineTransitItem) => void;
}

interface CategoryStyle {
  label: string;
  fill: string;
  fillHover: string;
  border: string;
  dot: string;
}

const CATEGORY_STYLES: Record<TimelineCategory, CategoryStyle> = {
  caution: {
    label: 'Caution',
    fill: 'rgba(239, 68, 68, 0.25)',
    fillHover: 'rgba(239, 68, 68, 0.40)',
    border: 'rgba(239, 68, 68, 0.80)',
    dot: '#EF4444',
  },
  watchful: {
    label: 'Watchful',
    fill: 'rgba(249, 115, 22, 0.25)',
    fillHover: 'rgba(249, 115, 22, 0.40)',
    border: 'rgba(249, 115, 22, 0.80)',
    dot: '#F97316',
  },
  turning: {
    label: 'Turning Point',
    fill: 'rgba(234, 179, 8, 0.25)',
    fillHover: 'rgba(234, 179, 8, 0.40)',
    border: 'rgba(234, 179, 8, 0.85)',
    dot: '#EAB308',
  },
  fortune: {
    label: 'Fortune / Breakthrough',
    fill: 'rgba(34, 197, 94, 0.25)',
    fillHover: 'rgba(34, 197, 94, 0.40)',
    border: 'rgba(34, 197, 94, 0.80)',
    dot: '#22C55E',
  },
};

const BREAKTHROUGH_HATCH =
  'repeating-linear-gradient(135deg, transparent 0px, transparent 5px, rgba(245, 158, 11, 0.30) 5px, rgba(245, 158, 11, 0.30) 7px)';

const CATEGORY_ORDER: TimelineCategory[] = ['caution', 'watchful', 'turning', 'fortune'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;
const FOCUS_HALF_DAYS = 90;

function parseIsoUtc(dateIso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  if (!m) return Date.parse(dateIso);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatIsoUtc(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayUtcIso(): string {
  return formatIsoUtc(Date.now());
}

function formatMonthYear(year: number, monthIdx: number, compact: boolean): string {
  return compact ? `${MONTHS[monthIdx]} '${String(year).slice(-2)}` : `${MONTHS[monthIdx]} ${year}`;
}

function formatDayMonth(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

function formatHumanDate(dateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  if (!m) return dateIso;
  const monthName = MONTHS[Number(m[2]) - 1] ?? m[2];
  return `${Number(m[3])} ${monthName} ${m[1]}`;
}

function buildCalendarTicks(startMs: number, endMs: number, spanDays: number): Array<{ pct: number; label: string }> {
  const totalMs = Math.max(DAY_MS, endMs - startMs);
  const ticks: Array<{ pct: number; label: string }> = [];

  if (spanDays <= 45) {
    const count = 5;
    for (let i = 0; i < count; i++) {
      const ratio = i / (count - 1);
      ticks.push({
        pct: ratio * 100,
        label: formatDayMonth(startMs + totalMs * ratio),
      });
    }
    return ticks;
  }

  const startDate = new Date(startMs);
  const stepMonths = spanDays > 1200 ? 6 : spanDays > 420 ? 3 : spanDays > 150 ? 2 : 1;
  const compact = spanDays > 420;

  let year = startDate.getUTCFullYear();
  let month = startDate.getUTCMonth();

  if (stepMonths >= 3) {
    const remainder = month % stepMonths;
    month += remainder === 0 ? stepMonths : stepMonths - remainder;
  } else {
    month += 1;
  }
  year += Math.floor(month / 12);
  month %= 12;

  while (true) {
    const tickMs = Date.UTC(year, month, 1);
    if (tickMs >= endMs) break;
    const pct = ((tickMs - startMs) / totalMs) * 100;
    if (pct >= 4 && pct <= 96) {
      ticks.push({
        pct,
        label: formatMonthYear(year, month, compact),
      });
    }
    month += stepMonths;
    year += Math.floor(month / 12);
    month %= 12;
  }

  const firstPct = ticks[0]?.pct ?? 100;
  const lastPct = ticks[ticks.length - 1]?.pct ?? 0;
  if (firstPct > 11) {
    ticks.unshift({ pct: 0, label: formatDayMonth(startMs) });
  }
  if (lastPct < 89) {
    ticks.push({ pct: 100, label: formatDayMonth(endMs) });
  }

  return ticks;
}

interface PlacedBar {
  item: TimelineTransitItem;
  track: number;
  leftPct: number;
  widthPct: number;
  peakInBarPct: number | null;
  clippedStart: boolean;
  clippedEnd: boolean;
}

interface PlanetLane {
  planet: PlanetId;
  roleLabel: string;
  trackCount: number;
  bars: PlacedBar[];
}

export interface ConvergenceSegment {
  id: string;
  startIso: string;
  endIso: string;
  leftPct: number;
  widthPct: number;
  planetCount: number;
  planets: PlanetId[];
  hasCollision: boolean; // Caution/Watchful colliding with Fortune/Breakthrough
}

export interface ActiveOverlapInterval {
  startMs: number;
  endMs: number; // exclusive (endDate + 1 day)
  planet: PlanetId;
  isCaution: boolean;
  isFortune: boolean;
}

/**
 * Shared half-open `[startMs, endMs)` overlap calculation so the chart's Overlap strip
 * and the Simple guide's Standout Overlapping Dates always match to the exact day.
 */
export function computeOverlapSegments(
  activeIntervals: ActiveOverlapInterval[],
  startMs: number,
  endMs: number,
): ConvergenceSegment[] {
  const totalMs = Math.max(DAY_MS, endMs - startMs);
  const boundaries = Array.from(
    new Set(activeIntervals.flatMap((iv) => [iv.startMs, iv.endMs])),
  ).sort((a, b) => a - b);

  const rawSegments: Array<{
    startMs: number;
    endMs: number;
    planets: PlanetId[];
    hasCollision: boolean;
  }> = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    if (segEnd <= segStart) continue;
    const mid = (segStart + segEnd) / 2;
    const activeHere = activeIntervals.filter((iv) => iv.startMs <= mid && mid < iv.endMs);
    const uniquePlanets = Array.from(new Set(activeHere.map((iv) => iv.planet)));
    if (uniquePlanets.length < 2) continue;
    const hasCollision =
      activeHere.some((iv) => iv.isCaution) && activeHere.some((iv) => iv.isFortune);

    const prev = rawSegments[rawSegments.length - 1];
    const samePlanets =
      prev &&
      prev.endMs === segStart &&
      prev.hasCollision === hasCollision &&
      prev.planets.length === uniquePlanets.length &&
      prev.planets.every((p) => uniquePlanets.includes(p));

    if (samePlanets) {
      prev.endMs = segEnd;
    } else {
      rawSegments.push({
        startMs: segStart,
        endMs: segEnd,
        planets: uniquePlanets,
        hasCollision,
      });
    }
  }

  return rawSegments.map((seg, idx) => {
    const leftPct = Math.max(0, Math.min(100, ((seg.startMs - startMs) / totalMs) * 100));
    const widthPct = Math.max(0.65, Math.min(100 - leftPct, ((seg.endMs - seg.startMs) / totalMs) * 100));
    return {
      id: `conv-${idx}-${seg.startMs}`,
      startIso: formatIsoUtc(seg.startMs),
      endIso: formatIsoUtc(Math.max(seg.startMs, seg.endMs - DAY_MS)),
      leftPct,
      widthPct,
      planetCount: seg.planets.length,
      planets: seg.planets,
      hasCollision: seg.hasCollision,
    };
  });
}

export const SensitiveTransitTimelineChart: React.FC<SensitiveTransitTimelineChartProps> = ({
  items,
  planetOrder,
  periodStartIso,
  periodEndIso,
  transitDate,
  onJumpToDate,
  highlightedId = null,
  onHighlightChange,
  simpleMode = false,
  isolatedCategory: controlledIsolatedCategory,
  onIsolatedCategoryChange,
  onSelectBar,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoveredConvergence, setHoveredConvergence] = useState<ConvergenceSegment | null>(null);
  const [pinnedConvergence, setPinnedConvergence] = useState<ConvergenceSegment | null>(null);
  const [zoomMode, setZoomMode] = useState<'full' | 'focus'>('full');
  const [localIsolatedCategory, setLocalIsolatedCategory] = useState<TimelineCategory | null>(null);
  const isolatedCategory =
    controlledIsolatedCategory !== undefined ? controlledIsolatedCategory : localIsolatedCategory;
  const setIsolatedCategory = (
    updater: TimelineCategory | null | ((cur: TimelineCategory | null) => TimelineCategory | null),
  ) => {
    const next = typeof updater === 'function' ? updater(isolatedCategory) : updater;
    if (onIsolatedCategoryChange) onIsolatedCategoryChange(next);
    else setLocalIsolatedCategory(next);
  };
  const todayIso = useMemo(() => getTodayUtcIso(), []);

  const visibleItems = useMemo(
    () => (isolatedCategory ? items.filter((item) => item.category === isolatedCategory) : items),
    [items, isolatedCategory],
  );

  // Compute full (non-legend-filtered) category counts so legend pills stay accurate when isolating
  const totalCategoryCounts = useMemo(() => {
    const c: Record<TimelineCategory, number> = {
      caution: 0,
      watchful: 0,
      turning: 0,
      fortune: 0,
    };
    for (const item of items) c[item.category] += 1;
    return c;
  }, [items]);

  // Reset stale selection/filter/zoom when switching Dasha periods
  useEffect(() => {
    setIsolatedCategory(null);
    setPinnedId(null);
    setPinnedConvergence(null);
    setHoveredId(null);
    setHoveredConvergence(null);
    setZoomMode('full');
  }, [periodStartIso, periodEndIso]);

  // Clear isolated category automatically if upstream table filter leaves zero matching items
  useEffect(() => {
    if (isolatedCategory && totalCategoryCounts[isolatedCategory] === 0) {
      setIsolatedCategory(null);
    }
  }, [isolatedCategory, totalCategoryCounts]);

  const canZoomFocus = useMemo(() => {
    const pStart = parseIsoUtc(periodStartIso);
    const pEnd = parseIsoUtc(periodEndIso);
    if (!Number.isFinite(pStart) || !Number.isFinite(pEnd)) return false;
    return (pEnd - pStart) / DAY_MS > FOCUS_HALF_DAYS * 2 + 20;
  }, [periodStartIso, periodEndIso]);

  const effectiveZoom = canZoomFocus ? zoomMode : 'full';

  const timeline = useMemo(() => {
    const fullStartMs = parseIsoUtc(periodStartIso);
    const rawFullEndMs = parseIsoUtc(periodEndIso);
    if (!Number.isFinite(fullStartMs) || !Number.isFinite(rawFullEndMs)) {
      return null;
    }
    const fullEndMs = rawFullEndMs > fullStartMs ? rawFullEndMs : fullStartMs + DAY_MS;

    // Apply ±90d Focus zoom centered on transitDate (clamped inside the Dasha period)
    let startMs = fullStartMs;
    let endMs = fullEndMs;
    if (effectiveZoom === 'focus') {
      const centerRaw = parseIsoUtc(transitDate);
      const centerMs = Number.isFinite(centerRaw)
        ? Math.max(fullStartMs, Math.min(fullEndMs, centerRaw))
        : (fullStartMs + fullEndMs) / 2;
      const windowMs = FOCUS_HALF_DAYS * 2 * DAY_MS;
      startMs = Math.max(fullStartMs, centerMs - FOCUS_HALF_DAYS * DAY_MS);
      endMs = Math.min(fullEndMs, startMs + windowMs);
      if (endMs - startMs < windowMs) {
        startMs = Math.max(fullStartMs, endMs - windowMs);
      }
    }

    const totalMs = Math.max(DAY_MS, endMs - startMs);
    const spanDays = Math.max(1, Math.round(totalMs / DAY_MS));
    const viewStartIso = formatIsoUtc(startMs);
    const viewEndIso = formatIsoUtc(endMs);

    const ticks = buildCalendarTicks(startMs, endMs, spanDays);

    const transitMs = parseIsoUtc(transitDate);
    const transitPct =
      Number.isFinite(transitMs) && transitMs >= startMs && transitMs <= endMs
        ? ((transitMs - startMs) / totalMs) * 100
        : null;

    const todayMs = parseIsoUtc(todayIso);
    const todayPct =
      todayIso !== transitDate &&
      Number.isFinite(todayMs) &&
      todayMs >= startMs &&
      todayMs <= endMs
        ? ((todayMs - startMs) / totalMs) * 100
        : null;

    // Group visible items by planet and pack overlapping intervals onto separate sub-tracks
    const itemsByPlanet = new Map<PlanetId, TimelineTransitItem[]>();
    for (const item of visibleItems) {
      const list = itemsByPlanet.get(item.planet);
      if (list) list.push(item);
      else itemsByPlanet.set(item.planet, [item]);
    }

    const lanes: PlanetLane[] = [];
    const activeIntervals: Array<{
      startMs: number;
      endMs: number;
      planet: PlanetId;
      isCaution: boolean;
      isFortune: boolean;
    }> = [];

    for (const { planet, roleLabel } of planetOrder) {
      const planetItems = itemsByPlanet.get(planet) ?? [];
      if (planetItems.length === 0) {
        // Keep active Dasha lord visible as a subtle "Clear" lane so no planet looks silently missing
        lanes.push({
          planet,
          roleLabel,
          trackCount: 1,
          bars: [],
        });
        continue;
      }

      const sorted = [...planetItems].sort((a, b) => {
        const sDiff = parseIsoUtc(a.startDateIso) - parseIsoUtc(b.startDateIso);
        if (sDiff !== 0) return sDiff;
        return parseIsoUtc(b.endDateIso) - parseIsoUtc(a.endDateIso);
      });

      const trackEnds: number[] = [];
      const bars: PlacedBar[] = [];

      for (const item of sorted) {
        const itemStartRaw = parseIsoUtc(item.startDateIso);
        const itemEndRaw = parseIsoUtc(item.endDateIso);
        if (!Number.isFinite(itemStartRaw) || !Number.isFinite(itemEndRaw)) continue;
        // Include whole end day so a 1-day event has real duration
        const safeEndRaw = itemEndRaw >= itemStartRaw ? itemEndRaw + DAY_MS : itemStartRaw + DAY_MS;

        if (safeEndRaw < startMs || itemStartRaw > endMs + DAY_MS) continue;

        const clippedStart = itemStartRaw < startMs;
        const clippedEnd = safeEndRaw > endMs + DAY_MS;
        const clampedStart = Math.max(startMs, itemStartRaw);
        const clampedEnd = Math.min(endMs, safeEndRaw);

        activeIntervals.push({
          startMs: clampedStart,
          endMs: clampedEnd,
          planet,
          // Breakthrough + Friction carries mixed tension energy inside the convergence strip
          isCaution:
            item.category === 'caution' ||
            item.category === 'watchful' ||
            Boolean(item.isBreakthrough),
          isFortune: item.category === 'fortune',
        });

        const minBarWidthPct = 0.65;
        const rawLeftPct = Math.max(0, Math.min(100, ((clampedStart - startMs) / totalMs) * 100));
        const rawWidthPct = ((clampedEnd - clampedStart) / totalMs) * 100;
        // True-scale narrower pill; nudge left only if a last-day bar would get squished under min width
        const widthPct = Math.max(minBarWidthPct, Math.min(100, rawWidthPct));
        const leftPct = Math.max(0, Math.min(100 - widthPct, rawLeftPct));

        const peakMs = parseIsoUtc(item.peakDateIso);
        const peakPct =
          Number.isFinite(peakMs) && peakMs >= startMs && peakMs <= endMs
            ? ((peakMs - startMs) / totalMs) * 100
            : null;
        const peakInBarPct =
          peakPct !== null && widthPct > 0
            ? Math.max(8, Math.min(92, ((peakPct - leftPct) / widthPct) * 100))
            : null;

        // Tighter packing gap (0.25%) keeps non-overlapping adjacent bars on the same row
        const visualEndPct = leftPct + widthPct + 0.25;
        let trackIdx = trackEnds.findIndex((endPct) => leftPct >= endPct);
        if (trackIdx === -1) {
          trackIdx = trackEnds.length;
          trackEnds.push(visualEndPct);
        } else {
          trackEnds[trackIdx] = visualEndPct;
        }

        bars.push({
          item,
          track: trackIdx,
          leftPct,
          widthPct,
          peakInBarPct,
          clippedStart,
          clippedEnd,
        });
      }

      // Always retain the lane (shows subtle "Clear" indicator if no bars fall inside this zoomed window)
      lanes.push({
        planet,
        roleLabel,
        trackCount: Math.max(1, trackEnds.length),
        bars,
      });
    }

    // Build Multi-Planet Convergence / Collision Strip using shared helper
    const convergenceSegments = computeOverlapSegments(activeIntervals, startMs, endMs);

    const categoryCounts: Record<TimelineCategory, number> = {
      caution: 0,
      watchful: 0,
      turning: 0,
      fortune: 0,
    };
    let breakthroughCount = 0;
    let retroCount = 0;
    let plottedCount = 0;
    const peakDateSet = new Set<string>();
    for (const lane of lanes) {
      for (const bar of lane.bars) {
        categoryCounts[bar.item.category] += 1;
        if (bar.item.isBreakthrough) breakthroughCount += 1;
        if (bar.item.isThreeActRetroLoop) retroCount += 1;
        if (bar.item.peakDateIso) peakDateSet.add(bar.item.peakDateIso);
        plottedCount += 1;
      }
    }

    const sortedPeakDates = Array.from(peakDateSet).sort();
    const busiestCluster =
      convergenceSegments.length > 0
        ? [...convergenceSegments].sort((a, b) => {
            if (b.planetCount !== a.planetCount) return b.planetCount - a.planetCount;
            if (a.hasCollision !== b.hasCollision) return a.hasCollision ? -1 : 1;
            return b.widthPct - a.widthPct;
          })[0]
        : null;
    const nextPeakDate =
      sortedPeakDates.find((d) => d > transitDate) ??
      sortedPeakDates.find((d) => d >= transitDate) ??
      null;

    return {
      viewStartIso,
      viewEndIso,
      spanDays,
      ticks,
      transitPct,
      todayPct,
      lanes,
      convergenceSegments,
      busiestCluster,
      sortedPeakDates,
      nextPeakDate,
      categoryCounts,
      breakthroughCount,
      retroCount,
      plottedCount,
    };
  }, [visibleItems, planetOrder, periodStartIso, periodEndIso, transitDate, todayIso, effectiveZoom]);

  // Footer priority: active hover always wins over pinned state
  const hoveredItem = useMemo(
    () => (hoveredId ? items.find((i) => i.id === hoveredId) ?? null : null),
    [hoveredId, items],
  );
  const pinnedItem = useMemo(
    () => (pinnedId ? items.find((i) => i.id === pinnedId) ?? null : null),
    [pinnedId, items],
  );
  const activePreviewItem = hoveredItem ?? (hoveredConvergence ? null : pinnedItem);
  const activeConvergence = hoveredItem ? null : hoveredConvergence ?? (pinnedItem ? null : pinnedConvergence);

  const handleBarClick = (item: TimelineTransitItem) => {
    const isTouchLike =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: none)').matches;
    if (isTouchLike && pinnedId !== item.id) {
      setPinnedConvergence(null);
      setPinnedId(item.id);
      return;
    }
    onSelectBar?.(item);
    onJumpToDate?.(item.peakDateIso);
  };

  if (!timeline) return null;

  const fmtDate = (iso: string) => (simpleMode ? formatHumanDate(iso) : iso);
  const laneGridClass = simpleMode
    ? 'grid-cols-[72px_1fr] sm:grid-cols-[96px_1fr]'
    : 'grid-cols-[120px_1fr]';

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3">
      {/* Header + Zoom Toggle + 4-Category Legend */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h5 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
            <CalendarRange className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            {simpleMode ? 'Transit Timeline' : 'Dasha-Lord Sensitive Transit Timeline'}
          </h5>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {simpleMode ? 'Key timing windows across ' : 'Active Dasha planets across '}
            <span className="font-mono text-[var(--text-primary)]">{fmtDate(timeline.viewStartIso)}</span> →{' '}
            <span className="font-mono text-[var(--text-primary)]">{fmtDate(timeline.viewEndIso)}</span> (
            {timeline.spanDays}d) · {timeline.plottedCount}{' '}
            {simpleMode ? 'highlighted window' : 'peak-inspectable transit'}
            {timeline.plottedCount === 1 ? '' : 's'}
          </p>
          {simpleMode && (
            <p className="text-[10px] text-[var(--text-muted)]/90 mt-0.5">
              Rows show your active time-cycle influences (long, medium &amp; short term).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onJumpToDate && timeline.sortedPeakDates.length > 0 && (() => {
            const peaks = timeline.sortedPeakDates;
            const prevPeak = [...peaks].reverse().find((d) => d < transitDate) ?? null;
            const nextPeak = peaks.find((d) => d > transitDate) ?? null;
            return (
              <div
                className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[10px]"
                role="group"
                aria-label="Step between peak transit dates"
              >
                <button
                  type="button"
                  disabled={!prevPeak}
                  onClick={() => prevPeak && onJumpToDate(prevPeak)}
                  title={prevPeak ? `Previous peak: ${prevPeak}` : 'No earlier peak in view'}
                  aria-label={prevPeak ? `Jump to previous peak ${prevPeak}` : 'No earlier peak'}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-medium text-[var(--text-body)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-wash)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-3 h-3" aria-hidden="true" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={!nextPeak}
                  onClick={() => nextPeak && onJumpToDate(nextPeak)}
                  title={nextPeak ? `Next peak: ${nextPeak}` : 'No later peak in view'}
                  aria-label={nextPeak ? `Jump to next peak ${nextPeak}` : 'No later peak'}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-medium text-[var(--text-body)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-wash)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            );
          })()}

          {canZoomFocus && (
            <div
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[10px]"
              role="group"
              aria-label="Timeline zoom range"
            >
              <button
                type="button"
                aria-pressed={effectiveZoom === 'full'}
                onClick={() => setZoomMode('full')}
                className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                  effectiveZoom === 'full'
                    ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Full Period
              </button>
              <button
                type="button"
                aria-pressed={effectiveZoom === 'focus'}
                onClick={() => setZoomMode('focus')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium transition-colors ${
                  effectiveZoom === 'focus'
                    ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ZoomIn className="w-3 h-3" aria-hidden="true" />
                ±90d Focus
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]" role="group" aria-label="Filter timeline by transit type">
            {CATEGORY_ORDER.map((cat) => {
              const style = CATEGORY_STYLES[cat];
              const count = totalCategoryCounts[cat];
              const isSelected = isolatedCategory === cat;
              const isDimmed = isolatedCategory !== null && !isSelected;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={count === 0}
                  aria-pressed={isSelected}
                  onClick={() => setIsolatedCategory((cur) => (cur === cat ? null : cat))}
                  title={
                    count === 0
                      ? simpleMode
                        ? `No ${style.label} windows in this range`
                        : `No ${style.label} transits in current table filter`
                      : isSelected
                        ? simpleMode
                          ? 'Show all windows'
                          : 'Show all transit types'
                        : simpleMode
                          ? `Show only ${style.label} windows`
                          : `Isolate ${style.label} transits`
                  }
                  className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md border transition-all ${
                    isSelected
                      ? 'bg-[var(--bg-surface)] border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40'
                      : 'border-transparent hover:bg-[var(--bg-surface)] hover:border-[var(--border-subtle)]'
                  } ${count === 0 ? 'opacity-35 cursor-not-allowed' : isDimmed ? 'opacity-50' : 'cursor-pointer'}`}
                >
                  <span
                    className="inline-block w-3.5 h-2.5 rounded-sm border"
                    style={{
                      backgroundColor: style.fill,
                      borderColor: style.border,
                    }}
                    aria-hidden="true"
                  />
                  <span className="text-[var(--text-body)]">{style.label}</span>
                  {count > 0 && (
                    <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
            {isolatedCategory !== null && (
              <button
                type="button"
                onClick={() => setIsolatedCategory(null)}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-medium text-[var(--accent-primary)] hover:underline"
              >
                Show all
              </button>
            )}
            {timeline.breakthroughCount > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-3.5 h-2.5 rounded-sm border"
                  style={{
                    backgroundColor: CATEGORY_STYLES.fortune.fill,
                    backgroundImage: BREAKTHROUGH_HATCH,
                    borderColor: CATEGORY_STYLES.fortune.border,
                  }}
                  aria-hidden="true"
                />
                <span className="text-[var(--text-body)]">+ Friction</span>
                <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                  ({timeline.breakthroughCount})
                </span>
              </span>
            )}
            {!simpleMode && timeline.retroCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--tone-warning)]">
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span className="text-[var(--text-body)]">Retro Loop</span>
                <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                  ({timeline.retroCount})
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Compact Clickable Digest Strip (Busiest Cluster + Next Peak) */}
      {(timeline.busiestCluster || (timeline.nextPeakDate && onJumpToDate)) && (
        <div className="flex flex-wrap items-center gap-2 text-[10px]">
          {timeline.busiestCluster && (
            <button
              type="button"
              onClick={() => {
                setPinnedId(null);
                setPinnedConvergence((cur) =>
                  cur?.id === timeline.busiestCluster!.id ? null : timeline.busiestCluster!,
                );
              }}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border transition-colors ${
                timeline.busiestCluster.hasCollision
                  ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)] hover:brightness-110'
                  : 'bg-[var(--bg-surface)] text-[var(--text-body)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
              }`}
            >
              <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                Busiest cluster:{' '}
                <span className="font-mono font-medium">
                  {fmtDate(timeline.busiestCluster.startIso)} → {fmtDate(timeline.busiestCluster.endIso)}
                </span>{' '}
                ({timeline.busiestCluster.planetCount}{' '}
                {simpleMode ? 'influences' : 'lords'}
                {timeline.busiestCluster.hasCollision ? ' · Mixed' : ''})
              </span>
            </button>
          )}
          {timeline.nextPeakDate && onJumpToDate && (
            <button
              type="button"
              onClick={() => onJumpToDate(timeline.nextPeakDate!)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition-colors"
            >
              Next peak:{' '}
              <span className="font-mono font-medium text-[var(--accent-primary)]">
                {fmtDate(timeline.nextPeakDate)}
              </span>
            </button>
          )}
        </div>
      )}

      {timeline.lanes.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] py-3 border-t border-[var(--border-faint)]">
          {simpleMode
            ? 'No highlighted timing windows appear in this date range.'
            : 'No peak-inspectable sensitive transit windows for the active Dasha planets match this view range.'}
          {effectiveZoom === 'focus' && (
            <button
              type="button"
              onClick={() => setZoomMode('full')}
              className="ml-2 text-[var(--accent-primary)] underline underline-offset-2"
            >
              Show Full Period
            </button>
          )}
        </p>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[560px]">
            {/* Top Marker Strip for Selected Date & Today (auto-staggers when within 12%) */}
            {(timeline.transitPct !== null || timeline.todayPct !== null) && (() => {
              const badgesOverlap =
                timeline.transitPct !== null &&
                timeline.todayPct !== null &&
                Math.abs(timeline.transitPct - timeline.todayPct) < 14;
              return (
                <div className={`grid ${laneGridClass} gap-2 mb-1`}>
                  <div />
                  <div className={`relative ${badgesOverlap ? 'h-8' : 'h-4'}`}>
                    {timeline.todayPct !== null && (
                      onJumpToDate ? (
                        <button
                          type="button"
                          onClick={() => onJumpToDate(todayIso)}
                          title={`Jump to today (${fmtDate(todayIso)})`}
                          className={`absolute ${badgesOverlap ? 'top-4' : 'top-0'} -translate-x-1/2 px-1 py-px rounded text-[9px] font-mono text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:border-[var(--accent-primary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] whitespace-nowrap cursor-pointer transition-colors z-10`}
                          style={{ left: `${Math.max(4, Math.min(96, timeline.todayPct))}%` }}
                        >
                          Today
                        </button>
                      ) : (
                        <span
                          className={`absolute ${badgesOverlap ? 'top-4' : 'top-0'} -translate-x-1/2 px-1 py-px rounded text-[9px] font-mono text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] whitespace-nowrap`}
                          style={{ left: `${Math.max(4, Math.min(96, timeline.todayPct))}%` }}
                        >
                          Today
                        </span>
                      )
                    )}
                    {timeline.transitPct !== null && (
                      <span
                        className="absolute top-0 -translate-x-1/2 px-1.5 py-px rounded text-[9px] font-mono font-medium text-[var(--accent-primary)] bg-[var(--accent-wash)] border border-[var(--accent-border)] whitespace-nowrap z-10"
                        style={{ left: `${Math.max(6, Math.min(94, timeline.transitPct))}%` }}
                      >
                        {fmtDate(transitDate)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Planet Swimlanes + Convergence Strip wrapped with one continuous vertical date overlay */}
            <div className="relative space-y-1.5">
              {/* Continuous Vertical Reference Lines across ALL lanes */}
              <div
                className={`pointer-events-none absolute inset-0 grid ${laneGridClass} gap-2 z-10`}
                aria-hidden="true"
              >
                <div />
                <div className="relative h-full">
                  {timeline.todayPct !== null && (
                    <div
                      className="absolute top-0 bottom-0 border-l border-dashed border-[var(--text-muted)]/60"
                      style={{ left: `${timeline.todayPct}%` }}
                    />
                  )}
                  {timeline.transitPct !== null && (
                    <div
                      className="absolute top-0 bottom-0 w-px bg-[var(--accent-primary)]"
                      style={{ left: `${timeline.transitPct}%`, opacity: 0.9 }}
                    />
                  )}
                </div>
              </div>

              {/* Multi-Planet Convergence / Collision Micro-Strip */}
              {timeline.convergenceSegments.length > 0 && (
                <div className={`grid ${laneGridClass} items-center gap-2`}>
                  <div className="pr-2 text-right">
                    <span className="text-[9px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      {simpleMode ? 'Overlap' : '2+ Lords'}
                    </span>
                  </div>
                  <div
                    className="relative h-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-faint)] overflow-hidden"
                    aria-label={simpleMode ? 'Overlapping influences strip' : 'Multi-planet convergence strip'}
                  >
                    {timeline.convergenceSegments.map((seg) => (
                      <div
                        key={seg.id}
                        role="button"
                        tabIndex={0}
                        onMouseEnter={() => setHoveredConvergence(seg)}
                        onMouseLeave={() => setHoveredConvergence(null)}
                        onFocus={() => setHoveredConvergence(seg)}
                        onBlur={() => setHoveredConvergence(null)}
                        onClick={() => {
                          setPinnedId(null);
                          setPinnedConvergence((cur) => (cur?.id === seg.id ? null : seg));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPinnedId(null);
                            setPinnedConvergence((cur) => (cur?.id === seg.id ? null : seg));
                          }
                        }}
                        aria-label={
                          simpleMode
                            ? `${seg.planetCount} influences overlap ${fmtDate(seg.startIso)} to ${fmtDate(seg.endIso)}: ${seg.planets.join(', ')}${seg.hasCollision ? ' (mixed)' : ''}`
                            : `${seg.planetCount} lords overlap ${seg.startIso} to ${seg.endIso}: ${seg.planets.join(', ')}${seg.hasCollision ? ' (collision)' : ''}`
                        }
                        title={
                          simpleMode
                            ? `${seg.planetCount} influences (${seg.planets.join(', ')}) · ${fmtDate(seg.startIso)} → ${fmtDate(seg.endIso)}${seg.hasCollision ? ' · Mixed influences' : ''}`
                            : `${seg.planetCount} lords (${seg.planets.join(', ')}) · ${seg.startIso} → ${seg.endIso}${seg.hasCollision ? ' · Caution/Fortune collision' : ''}`
                        }
                        className="absolute top-0 bottom-0 cursor-pointer transition-opacity hover:opacity-100"
                        style={{
                          left: `${seg.leftPct}%`,
                          width: `${seg.widthPct}%`,
                          backgroundColor: seg.hasCollision
                            ? 'rgba(245, 158, 11, 0.55)'
                            : seg.planetCount >= 3
                              ? 'rgba(168, 85, 247, 0.50)'
                              : 'rgba(212, 175, 55, 0.40)',
                          opacity: activeConvergence?.id === seg.id ? 1 : 0.85,
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {timeline.lanes.map((lane) => {
                const trackHeight = 24;
                const trackGap = 4;
                const laneHeight =
                  lane.bars.length === 0
                    ? 22
                    : lane.trackCount * trackHeight + (lane.trackCount - 1) * trackGap + 8;

                return (
                  <div key={lane.planet} className={`grid ${laneGridClass} items-stretch gap-2`}>
                    {/* Left Y-axis Planet Label */}
                    <div className="flex flex-col justify-center pr-2 text-right border-r border-[var(--border-subtle)]">
                      <span className="text-xs font-semibold text-[var(--text-primary)] leading-tight">
                        {lane.planet}
                      </span>
                      {!simpleMode && (
                        <span className="font-mono text-[10px] uppercase text-[var(--accent-primary)] leading-tight">
                          {lane.roleLabel}
                        </span>
                      )}
                    </div>

                    {/* Right X-axis Track Area */}
                    <div
                      className="relative rounded-md bg-[var(--bg-surface)] border border-[var(--border-faint)]"
                      style={{ height: `${laneHeight}px` }}
                    >
                      {/* Calendar-aligned Vertical Grid Lines */}
                      {timeline.ticks.map((tick, idx) =>
                        tick.pct <= 0.5 || tick.pct >= 99.5 ? null : (
                          <div
                            key={idx}
                            className="absolute top-0 bottom-0 w-px bg-[var(--border-faint)] pointer-events-none"
                            style={{ left: `${tick.pct}%` }}
                            aria-hidden="true"
                          />
                        ),
                      )}

                      {/* Empty Clear lane indicator for active Dasha lords with zero hits */}
                      {lane.bars.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="text-[10px] font-mono text-[var(--text-muted)]/60">
                            Clear — no hits in range
                          </span>
                        </div>
                      )}

                      {/* Transit Window Bars (true-scale width + generous invisible click/hover buffer) */}
                      {lane.bars.map((bar) => {
                        const { item } = bar;
                        const style = CATEGORY_STYLES[item.category];
                        const isHovered = hoveredId === item.id;
                        const isExternallyHighlighted = highlightedId === item.id;
                        const isPinned = pinnedId === item.id;
                        const isSelectedPeak = item.peakDateIso === transitDate;
                        const topPx = 4 + bar.track * (trackHeight + trackGap);
                        const isBreakthrough = Boolean(item.isBreakthrough);
                        const isRetro = Boolean(item.isThreeActRetroLoop);

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => {
                              setHoveredId(item.id);
                              onHighlightChange?.(item.id);
                            }}
                            onMouseLeave={() => {
                              setHoveredId((cur) => (cur === item.id ? null : cur));
                              onHighlightChange?.(null);
                            }}
                            onFocus={() => {
                              setHoveredId(item.id);
                              onHighlightChange?.(item.id);
                            }}
                            onBlur={() => {
                              setHoveredId((cur) => (cur === item.id ? null : cur));
                              onHighlightChange?.(null);
                            }}
                            onClick={() => handleBarClick(item)}
                            aria-current={isSelectedPeak ? 'date' : undefined}
                            title={
                              simpleMode
                                ? `${item.planet}: ${item.label} (${fmtDate(item.startDateIso)} → ${fmtDate(item.endDateIso)}, Peak ${fmtDate(item.peakDateIso)})`
                                : `${item.roleLabel} ${item.planet}: ${item.label} (${item.startDateIso} → ${item.endDateIso}, Peak ${item.peakDateIso}${isRetro ? ` · Retrograde Loop (${item.passCount ?? 3} passes)` : ''})`
                            }
                            aria-label={
                              simpleMode
                                ? `Jump to peak ${fmtDate(item.peakDateIso)} for ${item.planet} ${item.label} (${item.statusLabel})`
                                : `Jump to peak ${item.peakDateIso} for ${item.planet} ${item.label} (${item.statusLabel}${isRetro ? ', retrograde loop' : ''})`
                            }
                            className="absolute flex items-center text-left transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)] before:content-[''] before:absolute before:-inset-x-0.5 before:-inset-y-0.5"
                            style={{
                              top: `${topPx}px`,
                              height: `${trackHeight}px`,
                              left: `${bar.leftPct}%`,
                              width: `${bar.widthPct}%`,
                              backgroundColor:
                                isHovered || isPinned || isExternallyHighlighted
                                  ? style.fillHover
                                  : style.fill,
                              backgroundImage: isBreakthrough ? BREAKTHROUGH_HATCH : undefined,
                              borderWidth:
                                isSelectedPeak || isPinned || isExternallyHighlighted
                                  ? '1.5px'
                                  : '1px',
                              borderStyle: 'solid',
                              borderColor:
                                isSelectedPeak || isPinned || isExternallyHighlighted
                                  ? 'var(--accent-primary)'
                                  : style.border,
                              borderRadius: `${bar.clippedStart ? '0px' : '5px'} ${bar.clippedEnd ? '0px' : '5px'} ${bar.clippedEnd ? '0px' : '5px'} ${bar.clippedStart ? '0px' : '5px'}`,
                              zIndex:
                                isHovered || isPinned || isExternallyHighlighted
                                  ? 20
                                  : isSelectedPeak
                                    ? 15
                                    : 5,
                            }}
                          >
                            {/* Exact peak marker positioned at true peakDateIso inside the bar */}
                            {bar.peakInBarPct !== null && (
                              <span
                                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 ${
                                  isBreakthrough
                                    ? 'w-2 h-2 rotate-45 rounded-[1px]'
                                    : 'w-1.5 h-1.5 rounded-full'
                                }`}
                                style={{
                                  left: `${bar.peakInBarPct}%`,
                                  backgroundColor: isBreakthrough ? '#F59E0B' : style.dot,
                                  boxShadow: isBreakthrough
                                    ? '0 0 0 1px rgba(11, 14, 23, 0.7)'
                                    : undefined,
                                }}
                                aria-hidden="true"
                              />
                            )}
                            {bar.widthPct >= 10 && (
                              <span className="pointer-events-none inline-flex items-center gap-1 w-full px-1.5 overflow-hidden">
                                {!simpleMode && isRetro && (
                                  <span className="inline-flex items-center shrink-0 px-1 rounded bg-[var(--tone-warning)]/20 text-[var(--tone-warning)] text-[9px] font-mono leading-tight">
                                    R{item.passCount ? `×${item.passCount}` : ''}
                                  </span>
                                )}
                                <span className="truncate text-[10px] font-medium text-[var(--text-primary)] leading-none">
                                  {item.label}
                                </span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Calendar-Aligned Time Axis Ticks */}
            <div className={`grid ${laneGridClass} gap-2 pt-1.5`}>
              <div className="text-[10px] font-mono text-[var(--text-muted)] text-right pr-2">
                {timeline.transitPct !== null && (
                  <span className="text-[var(--accent-primary)]">│ Inspect</span>
                )}
              </div>
              <div className="relative h-5">
                {timeline.ticks.map((tick, idx) => {
                  const alignClass =
                    tick.pct <= 2
                      ? 'translate-x-0 text-left'
                      : tick.pct >= 98
                        ? '-translate-x-full text-right'
                        : '-translate-x-1/2 text-center';
                  return (
                    <span
                      key={idx}
                      className={`absolute top-0 text-[10px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap ${alignClass}`}
                      style={{ left: `${tick.pct}%` }}
                    >
                      {tick.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Live Inspector Footer (supports hover on desktop + tap-to-preview on mobile) */}
      <div className="min-h-[28px] pt-2 border-t border-[var(--border-faint)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {activePreviewItem ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium shrink-0"
                style={{
                  backgroundColor: CATEGORY_STYLES[activePreviewItem.category].fill,
                  backgroundImage: activePreviewItem.isBreakthrough ? BREAKTHROUGH_HATCH : undefined,
                  borderColor: CATEGORY_STYLES[activePreviewItem.category].border,
                  color: 'var(--text-primary)',
                }}
              >
                {activePreviewItem.statusLabel}
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {simpleMode
                  ? activePreviewItem.planet
                  : `${activePreviewItem.roleLabel} ${activePreviewItem.planet}`}
              </span>
              <span className="text-[var(--text-body)] truncate">{activePreviewItem.label}</span>
              {!simpleMode && activePreviewItem.subLabel && (
                <span className="font-mono text-[10px] text-[var(--text-muted)] hidden md:inline truncate max-w-[240px]">
                  {activePreviewItem.subLabel}
                </span>
              )}
              {!simpleMode && activePreviewItem.isThreeActRetroLoop && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--tone-warning)] shrink-0">
                  <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                  Retro Loop ({activePreviewItem.passCount ?? 3} passes)
                </span>
              )}
              {!simpleMode && (
                <span className="text-[var(--text-muted)] hidden sm:inline">
                  · {activePreviewItem.sourceLabel}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                {fmtDate(activePreviewItem.startDateIso)} → {fmtDate(activePreviewItem.endDateIso)}
                {activePreviewItem.durationDays ? ` (${activePreviewItem.durationDays}d)` : ''} · Peak{' '}
                <span className="text-[var(--accent-primary)]">{fmtDate(activePreviewItem.peakDateIso)}</span>
              </span>
              {pinnedId === activePreviewItem.id && onJumpToDate && (
                <span className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onJumpToDate(activePreviewItem.peakDateIso)}
                    className="px-2 py-0.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[10px] font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                  >
                    Inspect Peak
                  </button>
                  <button
                    type="button"
                    aria-label="Clear pinned preview"
                    onClick={() => setPinnedId(null)}
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}
            </div>
          </>
        ) : activeConvergence ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span
                className={`px-1.5 py-0.5 rounded border text-[10px] font-medium shrink-0 ${
                  activeConvergence.hasCollision
                    ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                    : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                }`}
              >
                {activeConvergence.hasCollision
                  ? simpleMode
                    ? 'Mixed Influences'
                    : 'Mixed Collision'
                  : simpleMode
                    ? `${activeConvergence.planetCount} Overlapping`
                    : `${activeConvergence.planetCount} Lords Active`}
              </span>
              <span className="text-[var(--text-body)]">
                {simpleMode ? 'Overlapping influences: ' : 'Overlapping Dasha lords: '}
                {activeConvergence.planets.join(', ')}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                {fmtDate(activeConvergence.startIso)} → {fmtDate(activeConvergence.endIso)}
              </span>
              {pinnedConvergence?.id === activeConvergence.id && (
                <button
                  type="button"
                  aria-label="Clear pinned convergence preview"
                  onClick={() => setPinnedConvergence(null)}
                  className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </>
        ) : (
          <span className="text-[var(--text-muted)]">
            Click a legend swatch to isolate a type. Hover (or tap on mobile) any bar or{' '}
            <span className="font-mono text-[var(--text-primary)]">
              {simpleMode ? 'Overlap' : '2+ Lords'}
            </span>{' '}
            strip to inspect dates.
          </span>
        )}
      </div>
    </div>
  );
};
