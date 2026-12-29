import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  Calendar,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Download,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { DashaSensitivePointsEvaluation, PlanetId } from '../shared/types';
import {
  buildExtendedSensitiveTableRows,
  mergeLiveStatuses,
  mergePeriodCrossingWindows,
  mergeSensitiveTransitHits,
  type ExtendedSensitiveTableRow,
  type MergedPeriodCrossingWindow,
  type MergedSensitiveTransitHit,
  type SemanticTone,
} from '../utils/dashaViewModel';
import { downloadIcsEvent } from '../utils/icsExport';
import { useExperienceMode } from '../utils/experienceMode';
import {
  buildWindowPredictionCopy,
  findMatchingActiveHit,
  toneBadgeClass,
  toneBorderAccentClass,
  toneDotClass,
} from './dasha/dashaTransitHelpers';
import { exportCrossingsCsv, exportCrossingsIcs } from './dasha/dashaTransitExports';
import {
  SensitiveTransitTimelineChart,
  type TimelineCategory,
  type TimelineTransitItem,
} from './dasha/SensitiveTransitTimelineChart';
import {
  buildSimpleTimelineEntry,
  SimpleTransitTimelineGuide,
} from './dasha/SimpleTransitTimelineGuide';

type CrossingFilterId = 'all' | 'supportive' | 'peak' | 'caution' | 'watchful' | 'band' | 'extended';

type UnifiedScheduleRow =
  | {
      kind: 'band';
      key: string;
      tone: SemanticTone;
      statusLabel: string;
      bandWindow: MergedPeriodCrossingWindow;
    }
  | {
      kind: 'extended';
      key: string;
      tone: SemanticTone;
      statusLabel: string;
      extendedRow: ExtendedSensitiveTableRow;
    };

interface DashaSensitiveTransitAuditProps {
  evaluation: DashaSensitivePointsEvaluation;
  transitDate: string;
  periodStartIso: string;
  periodEndIso: string;
  onJumpToDate?: (dateIso: string) => void;
}

const MergedHitCard: React.FC<{ item: MergedSensitiveTransitHit }> = ({ item }) => {
  const [showFullDetails, setShowFullDetails] = useState(false);
  const { primaryHit: hit, mergedRoleBadge, tone, statusLabel, takeaway, conciseSummary, metadataItems } =
    item;
  const isBhagyodaya = hit.severity === 'Bhagyodaya Trigger';
  const isDisruptiveBhagyodaya = hit.severity === 'Disruptive Bhagyodaya';

  return (
    <article
      className={`bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl border-l-2 ${toneBorderAccentClass(tone)} p-5 space-y-4`}
    >
      {/* Card Header: Max 2-3 clean indicators */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold tracking-wide bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
              <span className={`w-1.5 h-1.5 rounded-full ${toneDotClass(tone)}`} aria-hidden="true" />
              {mergedRoleBadge}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium border ${toneBadgeClass(tone)}`}
            >
              {isBhagyodaya ? (
                <TrendingUp className="w-3 h-3" aria-hidden="true" />
              ) : isDisruptiveBhagyodaya ? (
                <Sparkles className="w-3 h-3" aria-hidden="true" />
              ) : (
                <AlertOctagon className="w-3 h-3" aria-hidden="true" />
              )}
              {statusLabel}
            </span>
          </div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] leading-snug">
            {takeaway} — {hit.zoneName} ({hit.referenceBasis})
          </h4>
        </div>

        <button
          type="button"
          onClick={() => setShowFullDetails((v) => !v)}
          aria-expanded={showFullDetails}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] whitespace-nowrap shrink-0"
        >
          {showFullDetails ? (
            <>
              Hide Details <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              Full Breakdown <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      </div>

      {/* Concise 2-sentence plain-English takeaway */}
      <p className="text-sm text-[var(--text-body)] leading-relaxed">{conciseSummary}</p>

      {/* Actionable guidance strip */}
      <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-primary)] leading-relaxed">
        <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px] mr-2">
          Guidance
        </span>
        {hit.hardActionAdvice}
      </div>

      {/* Expandable Full Classical Breakdown (Domain Impacts + BAV/SAV + Natal Context) */}
      {showFullDetails && (
        <div className="pt-3 border-t border-[var(--border-faint)] space-y-4">
          {hit.bluntPrediction !== conciseSummary && (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">{hit.bluntPrediction}</p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Health &amp; Body
              </div>
              <p className="text-[var(--text-body)] leading-relaxed">{hit.domainImpacts.healthAndBody}</p>
            </div>
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Career &amp; Money
              </div>
              <p className="text-[var(--text-body)] leading-relaxed">{hit.domainImpacts.careerAndMoney}</p>
            </div>
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Relationships &amp; Mind
              </div>
              <p className="text-[var(--text-body)] leading-relaxed">
                {hit.domainImpacts.relationshipsAndMind}
              </p>
            </div>
          </div>

          {hit.bhagyodayaMeta && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Functional Role &amp; D-9
                </div>
                <div className="font-medium text-[var(--text-primary)] mt-0.5">
                  {hit.bhagyodayaMeta.functionalRole} · D-9 {hit.bhagyodayaMeta.d9Dignity}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Ashtakavarga Support
                </div>
                <div className="font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
                  {hit.bhagyodayaMeta.ashtakavargaSupport}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Timing Tier
                </div>
                <div className="font-medium text-[var(--text-primary)] mt-0.5">
                  {hit.bhagyodayaMeta.transitSpeedTier}
                </div>
              </div>
            </div>
          )}

          {hit.pressurePointMeta && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Dasha Synchronization
                </div>
                <div className="text-[var(--text-primary)] mt-0.5">
                  {hit.pressurePointMeta.dashaSyncNote}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Ashtakavarga Filter
                </div>
                <div className="font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
                  {hit.pressurePointMeta.ashtakavargaFilter}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Retrograde Loop
                </div>
                <div className="text-[var(--text-primary)] mt-0.5">
                  {hit.pressurePointMeta.retrogradeLoopNote ?? 'Direct single pass'}
                </div>
              </div>
            </div>
          )}

          <div className="text-[11px] font-mono text-[var(--text-muted)]">
            Natal {hit.planet}: H{hit.natalHouseOccupied} ({hit.natalDignity})
            {hit.natalHousesRuled.length > 0 ? ` · Rules H${hit.natalHousesRuled.join(', H')}` : ''}
            {hit.isAlsoNatalLordOfZone ? ` · Also Natal Lord of ${hit.zoneName}` : ''}
          </div>
        </div>
      )}

      {/* Compact Metadata Footer */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-[var(--border-faint)] text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
        {metadataItems.map((meta, idx) => (
          <span key={idx}>{meta}</span>
        ))}
      </div>
    </article>
  );
};

export const DashaSensitiveTransitAudit: React.FC<DashaSensitiveTransitAuditProps> = ({
  evaluation,
  transitDate,
  periodStartIso,
  periodEndIso,
  onJumpToDate,
}) => {
  const mergedHits = useMemo(
    () => mergeSensitiveTransitHits(evaluation.dashaLordActiveHits),
    [evaluation.dashaLordActiveHits],
  );
  const mergedStatuses = useMemo(
    () => mergeLiveStatuses(evaluation.dashaLordLiveStatuses),
    [evaluation.dashaLordLiveStatuses],
  );
  const mergedWindows = useMemo(
    () => mergePeriodCrossingWindows(evaluation.periodTransitHitWindows),
    [evaluation.periodTransitHitWindows],
  );
  const extendedRows = useMemo(
    () =>
      buildExtendedSensitiveTableRows(evaluation.specialPointSignals ?? [], {
        transitDate,
        periodStartIso,
        periodEndIso,
      }),
    [evaluation.specialPointSignals, transitDate, periodStartIso, periodEndIso],
  );

  const [crossingFilter, setCrossingFilter] = useState<CrossingFilterId>('all');
  const [expandedWindowKeys, setExpandedWindowKeys] = useState<Record<string, boolean>>({});
  const [highlightedRowKey, setHighlightedRowKey] = useState<string | null>(null);

  const unifiedRows = useMemo<UnifiedScheduleRow[]>(
    () => [
      ...mergedWindows.map((mw) => ({
        kind: 'band' as const,
        key: `band:${mw.mergeKey}`,
        tone: mw.tone,
        statusLabel: mw.statusLabel,
        bandWindow: mw,
      })),
      ...extendedRows.map((row) => ({
        kind: 'extended' as const,
        key: `ext:${row.id}`,
        tone: row.tone,
        statusLabel: row.statusLabel,
        extendedRow: row,
      })),
    ],
    [mergedWindows, extendedRows],
  );

  const crossingCounts = useMemo(() => {
    const c: Record<CrossingFilterId, number> = {
      all: unifiedRows.length,
      supportive: 0,
      peak: 0,
      caution: 0,
      watchful: 0,
      band: mergedWindows.length,
      extended: extendedRows.length,
    };
    for (const row of unifiedRows) {
      if (row.statusLabel === 'Watchful') {
        c.watchful += 1;
      } else if (/breakthrough/i.test(row.statusLabel)) {
        c.supportive += 1;
      } else {
        c[row.tone] += 1;
      }
    }
    return c;
  }, [unifiedRows, mergedWindows.length, extendedRows.length]);

  const filteredUnifiedRows = useMemo(() => {
    if (crossingFilter === 'all') return unifiedRows;
    if (crossingFilter === 'band') return unifiedRows.filter((row) => row.kind === 'band');
    if (crossingFilter === 'extended') return unifiedRows.filter((row) => row.kind === 'extended');
    if (crossingFilter === 'watchful') {
      return unifiedRows.filter((row) => row.statusLabel === 'Watchful');
    }
    if (crossingFilter === 'caution') {
      return unifiedRows.filter((row) => row.tone === 'caution' && row.statusLabel !== 'Watchful');
    }
    if (crossingFilter === 'supportive') {
      return unifiedRows.filter(
        (row) => row.tone === 'supportive' || /breakthrough/i.test(row.statusLabel),
      );
    }
    if (crossingFilter === 'peak') {
      return unifiedRows.filter(
        (row) => row.tone === 'peak' && !/breakthrough/i.test(row.statusLabel),
      );
    }
    return unifiedRows.filter((row) => row.tone === crossingFilter);
  }, [unifiedRows, crossingFilter]);

  const filteredBandWindows = useMemo(
    () =>
      filteredUnifiedRows
        .filter((row): row is Extract<UnifiedScheduleRow, { kind: 'band' }> => row.kind === 'band')
        .map((row) => row.bandWindow),
    [filteredUnifiedRows],
  );

  const { dashaPlanetOrder, timelineItems } = useMemo(() => {
    const rankMap: Record<string, number> = { MD: 1, AD: 2, PD: 3, SD: 4 };
    const isDashaRole = (role: string) => role === 'MD' || role === 'AD' || role === 'PD' || role === 'SD';

    const planetMeta = new Map<PlanetId, { planet: PlanetId; roleLabel: string; bestRank: number }>();
    for (const s of mergedStatuses) {
      const dashaRoles = s.mergedRoles.filter(isDashaRole);
      if (dashaRoles.length === 0) continue;
      const bestRank = Math.min(...dashaRoles.map((r) => rankMap[r] ?? 99));
      planetMeta.set(s.planet, {
        planet: s.planet,
        roleLabel: s.mergedRoleLabel,
        bestRank,
      });
    }
    for (const mw of mergedWindows) {
      const dashaRoles = mw.mergedRoles.filter(isDashaRole);
      if (dashaRoles.length === 0) continue;
      if (!planetMeta.has(mw.primaryWindow.planet)) {
        const bestRank = Math.min(...dashaRoles.map((r) => rankMap[r] ?? 99));
        planetMeta.set(mw.primaryWindow.planet, {
          planet: mw.primaryWindow.planet,
          roleLabel: mw.mergedRoleLabel,
          bestRank,
        });
      }
    }

    const order = Array.from(planetMeta.values())
      .sort((a, b) => a.bestRank - b.bestRank)
      .map(({ planet, roleLabel }) => ({ planet, roleLabel }));

    const items: TimelineTransitItem[] = [];
    for (const entry of filteredUnifiedRows) {
      if (entry.kind === 'band') {
        const w = entry.bandWindow.primaryWindow;
        if (!planetMeta.has(w.planet)) continue;
        if (!onJumpToDate || !w.peakDateIso) continue;
        const isBreakthrough = /breakthrough/i.test(entry.statusLabel);
        const category: TimelineCategory = isBreakthrough
          ? 'fortune'
          : entry.tone === 'caution'
            ? 'caution'
            : entry.tone === 'peak'
              ? 'turning'
              : 'fortune';
        items.push({
          id: entry.key,
          planet: w.planet,
          roleLabel: planetMeta.get(w.planet)!.roleLabel,
          label: `${w.zoneName} (${w.referenceBasis})`,
          subLabel: w.bandLabel,
          category,
          isBreakthrough,
          isThreeActRetroLoop: Boolean(w.isThreeActRetroLoop),
          passCount: w.passCount,
          statusLabel: entry.statusLabel,
          sourceLabel: 'D-3/D-9 Band',
          startDateIso: w.startDateIso,
          endDateIso: w.endDateIso,
          peakDateIso: w.peakDateIso,
          durationDays: w.durationDays,
          tone: entry.tone,
        });
      } else {
        const row = entry.extendedRow;
        if (!planetMeta.has(row.planet)) continue;
        if (!onJumpToDate || !row.isTransitSignal || !row.peakDateIso) continue;
        const category: TimelineCategory =
          row.statusLabel === 'Watchful'
            ? 'watchful'
            : row.tone === 'caution'
              ? 'caution'
              : row.tone === 'peak'
                ? 'turning'
                : 'fortune';
        items.push({
          id: entry.key,
          planet: row.planet,
          roleLabel: planetMeta.get(row.planet)!.roleLabel,
          label: row.primaryPointLabel,
          subLabel: row.pointSubLabel,
          category,
          statusLabel: row.statusLabel,
          sourceLabel: 'Extended Point',
          startDateIso: row.windowStartIso ?? row.peakDateIso,
          endDateIso: row.windowEndIso ?? row.peakDateIso,
          peakDateIso: row.peakDateIso,
          durationDays: row.windowDurationDays,
          tone: row.tone,
        });
      }
    }

    return { dashaPlanetOrder: order, timelineItems: items };
  }, [mergedStatuses, mergedWindows, filteredUnifiedRows, onJumpToDate]);

  const { isPro } = useExperienceMode();
  const [simpleIsolatedCategory, setSimpleIsolatedCategory] = useState<TimelineCategory | null>(null);
  const [simpleShowAllWindows, setSimpleShowAllWindows] = useState(false);
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null);

  useEffect(() => {
    setSimpleIsolatedCategory(null);
    setSimpleShowAllWindows(false);
    setPendingScrollId(null);
  }, [periodStartIso, periodEndIso]);

  useEffect(() => {
    if (!pendingScrollId) return;
    const raf = window.requestAnimationFrame(() => {
      const el = document.getElementById(`simple-window-${pendingScrollId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setPendingScrollId(null);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pendingScrollId, simpleShowAllWindows]);

  const toggleWindowPrediction = (key: string) => {
    setExpandedWindowKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const { simpleEntries, simpleChartItems } = useMemo(() => {
    const rowById = new Map<string, UnifiedScheduleRow>(unifiedRows.map((r) => [r.key, r]));
    const entries = timelineItems.map((item) => {
      const row = rowById.get(item.id);
      let tailoredAdvice: string | null = null;
      let tailoredDetail: string | null = null;
      if (row?.kind === 'band') {
        const w = row.bandWindow.primaryWindow;
        const matchingHit = findMatchingActiveHit(evaluation.dashaLordActiveHits, w, transitDate);
        const copy = buildWindowPredictionCopy(w, row.bandWindow.mergedRoleLabel, matchingHit);
        tailoredAdvice = copy.advice;
        tailoredDetail = copy.takeaway;
      } else if (row?.kind === 'extended') {
        tailoredAdvice = row.extendedRow.plainAdvice;
        tailoredDetail = row.extendedRow.detail;
      }
      return buildSimpleTimelineEntry(item, { tailoredAdvice, tailoredDetail });
    });
    const chartItems: TimelineTransitItem[] = entries.map((e) => ({
      ...e.item,
      label: e.friendlyTitle,
      subLabel: '',
      statusLabel: e.friendlyType,
      isThreeActRetroLoop: false,
      passCount: undefined,
    }));
    return { simpleEntries: entries, simpleChartItems: chartItems };
  }, [timelineItems, unifiedRows, evaluation.dashaLordActiveHits, transitDate]);

  const handleSelectSimpleBar = (item: TimelineTransitItem) => {
    const entry = simpleEntries.find((e) => e.item.id === item.id);
    if (entry && !entry.isHighlight && !simpleShowAllWindows) {
      setSimpleShowAllWindows(true);
    }
    setHighlightedRowKey(item.id);
    setPendingScrollId(item.id);
  };

  if (!isPro) {
    return (
      <div className="space-y-5">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5">
          <SensitiveTransitTimelineChart
            items={simpleChartItems}
            planetOrder={dashaPlanetOrder}
            periodStartIso={periodStartIso}
            periodEndIso={periodEndIso}
            transitDate={transitDate}
            onJumpToDate={onJumpToDate}
            highlightedId={highlightedRowKey}
            onHighlightChange={setHighlightedRowKey}
            isolatedCategory={simpleIsolatedCategory}
            onIsolatedCategoryChange={setSimpleIsolatedCategory}
            onSelectBar={handleSelectSimpleBar}
            simpleMode
          />
        </section>

        <SimpleTransitTimelineGuide
          entries={simpleEntries}
          periodStartIso={periodStartIso}
          periodEndIso={periodEndIso}
          transitDate={transitDate}
          isolatedCategory={simpleIsolatedCategory}
          onIsolatedCategoryChange={setSimpleIsolatedCategory}
          showAllWindows={simpleShowAllWindows}
          onToggleShowAllWindows={setSimpleShowAllWindows}
          onJumpToDate={onJumpToDate}
          highlightedId={highlightedRowKey}
          onHighlightChange={setHighlightedRowKey}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Deduplicated Dasha-Lord Live Status Table */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Active Dasha-Lord Audit (22nd D-3 · 55th / 64th / 73rd / 88th / 108th D-9)
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Deduplicated live positions on{' '}
              <span className="font-mono text-[var(--text-primary)]">{transitDate}</span>. Shared MD/AD/PD
              lords are combined into single entries.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
              mergedHits.length > 0
                ? toneBadgeClass(mergedHits[0].tone)
                : toneBadgeClass('supportive')
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                mergedHits.length > 0 ? toneDotClass(mergedHits[0].tone) : toneDotClass('supportive')
              }`}
              aria-hidden="true"
            />
            {mergedHits.length > 0
              ? `${mergedHits.length} Active Sensitive Hit${mergedHits.length > 1 ? 's' : ''}`
              : 'All Active Lords Clear'}
          </span>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="md:hidden space-y-2.5">
          {mergedStatuses.map((row) => (
            <article
              key={`sm-${row.planet}`}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-1.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[var(--accent-primary)] mr-1.5">
                    {row.mergedRoleLabel}
                  </span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {row.planet}
                    {row.isRetrograde ? ' (R)' : ''}
                  </span>
                  <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] mt-0.5">
                    {row.transitSignName} {row.transitDegreeFormatted}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium border shrink-0 ${toneBadgeClass(row.tone)}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${toneDotClass(row.tone)}`}
                    aria-hidden="true"
                  />
                  {row.statusLabel}
                </span>
              </div>
              <div className="text-[var(--text-body)]">
                {row.uniqueHitLabels.length > 0 ? (
                  <span className="font-medium text-[var(--text-primary)]">
                    {row.uniqueHitLabels.join(' · ')}
                  </span>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    Nearest: {row.nearestZoneLabel} ({row.nearestDistanceDeg.toFixed(1)}° away)
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-3">Role &amp; Planet</th>
                <th className="py-2.5 px-3">Transit Position</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Active Hit / Nearest Sensitive Band</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {mergedStatuses.map((row) => (
                <tr key={row.planet} className="hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="font-mono text-[11px] uppercase text-[var(--accent-primary)] mr-2">
                      {row.mergedRoleLabel}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {row.planet}
                      {row.isRetrograde ? ' (R)' : ''}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                    {row.transitSignName} {row.transitDegreeFormatted}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium border ${toneBadgeClass(row.tone)}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${toneDotClass(row.tone)}`}
                        aria-hidden="true"
                      />
                      {row.statusLabel}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--text-body)]">
                    {row.uniqueHitLabels.length > 0 ? (
                      <span className="font-medium text-[var(--text-primary)]">
                        {row.uniqueHitLabels.join(' · ')}
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">
                        Nearest: {row.nearestZoneLabel}{' '}
                        <span className="font-mono tabular-nums">({row.nearestDistanceDeg.toFixed(1)}° away)</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Merged Active Hit Cards (Zero Duplication for MD & PD same planet) */}
      {mergedHits.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Active Sensitive-Zone Triggers on {transitDate}
            </h4>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {mergedHits.length} unique trigger{mergedHits.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="space-y-4">
            {mergedHits.map((item) => (
              <MergedHitCard key={item.mergeKey} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* 3. Unified Sensitive-Band Crossing & Extended Sensitive Points Schedule */}
      {unifiedRows.length === 0 ? (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Sensitive-Band Crossing Schedule ({periodStartIso} → {periodEndIso})
            </h4>
            <span className="text-xs font-mono text-[var(--text-muted)]">0 crossings</span>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            None of this period’s active Dasha lords cross a 22nd Drekkana or 55th / 64th / 73rd /
            88th / 108th Navamsha band, and no extended sensitive points trigger between{' '}
            <span className="font-mono text-[var(--text-primary)]">{periodStartIso}</span> and{' '}
            <span className="font-mono text-[var(--text-primary)]">{periodEndIso}</span>. Switch to
            a wider Mahadasha/Antardasha span or another active system to see upcoming crossings.
          </p>
        </section>
      ) : (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                Sensitive-Band Crossing Schedule ({periodStartIso} → {periodEndIso})
              </h4>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Exact dates when active Dasha lords enter a sensitive D-3 or D-9 band, plus Pushkara,
                Mrityu Bhaga, Gandanta, Special Nakshatras, Bhrigu Bindu, Yogi/Avayogi &amp; Special
                Drekkanas. Click Prediction on any row for a concise takeaway and advice.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="text-xs font-mono text-[var(--text-muted)] mr-1">
                {filteredUnifiedRows.length} entr{filteredUnifiedRows.length === 1 ? 'y' : 'ies'}
              </span>
              <button
                type="button"
                disabled={filteredBandWindows.length === 0}
                onClick={() =>
                  exportCrossingsCsv(filteredBandWindows, `${periodStartIso}-${periodEndIso}`)
                }
                title={
                  filteredBandWindows.length === 0
                    ? 'No D-3/D-9 crossing windows in the current filter'
                    : 'Export filtered D-3/D-9 crossing windows as CSV'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                CSV
              </button>
              <button
                type="button"
                disabled={filteredBandWindows.length === 0}
                onClick={() =>
                  exportCrossingsIcs(filteredBandWindows, `${periodStartIso}-${periodEndIso}`)
                }
                title={
                  filteredBandWindows.length === 0
                    ? 'No D-3/D-9 crossing windows in the current filter'
                    : 'Export filtered D-3/D-9 crossing windows as .ics calendar file'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-body)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                .ics
              </button>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter sensitive-band crossings and extended points"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'supportive', label: 'Fortune / Breakthrough' },
                { id: 'peak', label: 'Turning Point' },
                { id: 'caution', label: 'Caution' },
                { id: 'watchful', label: 'Watchful' },
                { id: 'band', label: 'D-3/D-9 Bands' },
                { id: 'extended', label: 'Extended Points' },
              ] as Array<{ id: CrossingFilterId; label: string }>
            )
              .filter((f) => f.id === 'all' || crossingCounts[f.id] > 0)
              .map((f) => {
                const isActive = crossingFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setCrossingFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {f.label}{' '}
                    <span className="font-mono tabular-nums ml-1 opacity-80">
                      ({crossingCounts[f.id]})
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Dasha-Period Transit Timeline Graph (Dasha planets only, Inspect Peak transits) */}
          <SensitiveTransitTimelineChart
            items={timelineItems}
            planetOrder={dashaPlanetOrder}
            periodStartIso={periodStartIso}
            periodEndIso={periodEndIso}
            transitDate={transitDate}
            onJumpToDate={onJumpToDate}
            highlightedId={highlightedRowKey}
            onHighlightChange={setHighlightedRowKey}
          />

          {/* Mobile Stacked Cards (< md) so Android users avoid horizontal scrolling */}
          <div className="md:hidden space-y-2.5">
            {filteredUnifiedRows.map((entry) => {
              const isOpen = !!expandedWindowKeys[entry.key];

              if (entry.kind === 'band') {
                const { primaryWindow: w, mergedRoleLabel, tone, statusLabel } = entry.bandWindow;
                const matchingHit = findMatchingActiveHit(
                  evaluation.dashaLordActiveHits,
                  w,
                  transitDate,
                );
                const predictionCopy = isOpen
                  ? buildWindowPredictionCopy(w, mergedRoleLabel, matchingHit)
                  : null;
                const canJumpPeak = Boolean(
                  onJumpToDate && w.peakDateIso && w.peakDateIso !== transitDate,
                );

                return (
                  <article
                    key={`m-${entry.key}`}
                    onMouseEnter={() => setHighlightedRowKey(entry.key)}
                    onMouseLeave={() => setHighlightedRowKey((cur) => (cur === entry.key ? null : cur))}
                    className={`rounded-xl border p-3.5 space-y-2.5 text-xs transition-colors ${
                      highlightedRowKey === entry.key
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-wash)]/50'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] uppercase text-[var(--accent-primary)]">
                            {mergedRoleLabel}
                          </span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {w.planet}
                          </span>
                        </div>
                        <div className="font-medium text-[var(--text-primary)] mt-0.5">
                          {w.zoneName} ({w.referenceBasis})
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          {w.bandLabel}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium border shrink-0 ${toneBadgeClass(tone)}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${toneDotClass(tone)}`}
                          aria-hidden="true"
                        />
                        {statusLabel}
                      </span>
                    </div>

                    <div className="font-mono tabular-nums text-[var(--text-body)] text-[11px]">
                      {w.startDateIso} → {w.endDateIso}{' '}
                      <span className="text-[var(--text-muted)]">({w.durationDays}d)</span>
                      {w.isThreeActRetroLoop && (
                        <div className="text-[10px] text-[var(--tone-warning)] font-sans mt-0.5">
                          3-Act Retrograde Loop ({w.passCount} passes)
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-[var(--border-faint)]">
                      {canJumpPeak && onJumpToDate && w.peakDateIso && (
                        <button
                          type="button"
                          onClick={() => onJumpToDate(w.peakDateIso!)}
                          className="px-3 py-2 min-h-[36px] text-[11px] font-medium border border-[var(--border-subtle)] rounded-lg text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                        >
                          Inspect Peak
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleWindowPrediction(entry.key)}
                        aria-expanded={isOpen}
                        className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] text-[11px] font-medium border border-[var(--border-subtle)] rounded-lg text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                      >
                        {isOpen ? (
                          <>
                            Hide <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </>
                        ) : (
                          <>
                            Prediction <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </div>

                    {isOpen && predictionCopy && (
                      <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-faint)] p-3 space-y-2 leading-relaxed">
                        <p className="text-[var(--text-body)]">
                          <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wider text-[10px] mr-1.5">
                            Takeaway
                          </span>
                          {predictionCopy.takeaway}
                        </p>
                        <p className="text-[var(--text-primary)]">
                          <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px] mr-1.5">
                            Advice
                          </span>
                          {predictionCopy.advice}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            downloadIcsEvent({
                              title: `${w.planet} · ${w.zoneName} (${w.referenceBasis})`,
                              description: `${predictionCopy.takeaway}\n\nAdvice: ${predictionCopy.advice}`,
                              startDate: w.peakDateIso || w.startDateIso,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                        >
                          <Calendar
                            className="w-3.5 h-3.5 text-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                          Add Peak to Calendar
                        </button>
                      </div>
                    )}
                  </article>
                );
              }

              const row = entry.extendedRow;
              const canJumpPeak = Boolean(
                onJumpToDate &&
                  row.isTransitSignal &&
                  row.peakDateIso &&
                  row.peakDateIso !== transitDate,
              );

              return (
                <article
                  key={`m-${entry.key}`}
                  onMouseEnter={() => setHighlightedRowKey(entry.key)}
                  onMouseLeave={() => setHighlightedRowKey((cur) => (cur === entry.key ? null : cur))}
                  className={`rounded-xl border p-3.5 space-y-2.5 text-xs transition-colors ${
                    highlightedRowKey === entry.key
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-wash)]/50'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {row.mergedRoleTag && (
                          <span className="font-mono text-[10px] uppercase text-[var(--accent-primary)]">
                            {row.mergedRoleTag}
                          </span>
                        )}
                        <span className="font-semibold text-[var(--text-primary)]">
                          {row.planet}
                        </span>
                      </div>
                      <div className="font-medium text-[var(--text-primary)] mt-0.5">
                        {row.primaryPointLabel}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {row.pointSubLabel}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium border ${toneBadgeClass(row.tone)}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${toneDotClass(row.tone)}`}
                          aria-hidden="true"
                        />
                        {row.statusLabel}
                      </span>
                      <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                        {row.shortCategoryLabel}
                      </div>
                    </div>
                  </div>

                  <div className="font-mono tabular-nums text-[var(--text-body)] text-[11px]">
                    {row.windowDisplay}
                    {row.windowDurationDays !== null && (
                      <span className="text-[var(--text-muted)]"> ({row.windowDurationDays}d)</span>
                    )}
                    {row.windowSubNote && (
                      <div className="text-[10px] text-[var(--text-muted)] font-sans mt-0.5">
                        {row.windowSubNote}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-[var(--border-faint)]">
                    {canJumpPeak && onJumpToDate && row.peakDateIso && (
                      <button
                        type="button"
                        onClick={() => onJumpToDate(row.peakDateIso!)}
                        className="px-3 py-2 min-h-[36px] text-[11px] font-medium border border-[var(--border-subtle)] rounded-lg text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                      >
                        Inspect Peak
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleWindowPrediction(entry.key)}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] text-[11px] font-medium border border-[var(--border-subtle)] rounded-lg text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                    >
                      {isOpen ? (
                        <>
                          Hide <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Prediction <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-faint)] p-3 space-y-2 leading-relaxed">
                      <div className="font-medium text-[var(--text-primary)]">{row.title}</div>
                      <p className="text-[var(--text-body)]">
                        <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wider text-[10px] mr-1.5">
                          Takeaway
                        </span>
                        {row.detail}
                      </p>
                      <p className="text-[var(--text-primary)]">
                        <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px] mr-1.5">
                          Advice
                        </span>
                        {row.plainAdvice}
                      </p>
                      {row.metadataItems.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono tabular-nums text-[var(--text-muted)] pt-1 border-t border-[var(--border-faint)]">
                          {row.metadataItems.map((m, i) => (
                            <span key={i}>{m}</span>
                          ))}
                        </div>
                      )}
                      {row.peakDateIso && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadIcsEvent({
                              title: `${row.planet} · ${row.primaryPointLabel}`,
                              description: `${row.detail}\n\nAdvice: ${row.plainAdvice}`,
                              startDate: row.peakDateIso!,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                        >
                          <Calendar
                            className="w-3.5 h-3.5 text-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                          Add Peak to Calendar
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= md) — Unified Sensitive-Band Crossing Schedule format */}
          <div className="hidden md:block overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Lord</th>
                  <th className="py-2.5 px-3">Sensitive Zone &amp; Band</th>
                  <th className="py-2.5 px-3">Window Dates</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 text-right">Prediction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {filteredUnifiedRows.map((entry) => {
                  const isOpen = !!expandedWindowKeys[entry.key];

                  if (entry.kind === 'band') {
                    const { primaryWindow: w, mergedRoleLabel, tone, statusLabel } =
                      entry.bandWindow;
                    const matchingHit = findMatchingActiveHit(
                      evaluation.dashaLordActiveHits,
                      w,
                      transitDate,
                    );
                    const predictionCopy = isOpen
                      ? buildWindowPredictionCopy(w, mergedRoleLabel, matchingHit)
                      : null;
                    const canJumpPeak = Boolean(
                      onJumpToDate && w.peakDateIso && w.peakDateIso !== transitDate,
                    );

                    return (
                      <React.Fragment key={entry.key}>
                        <tr
                          onMouseEnter={() => setHighlightedRowKey(entry.key)}
                          onMouseLeave={() => setHighlightedRowKey((cur) => (cur === entry.key ? null : cur))}
                          className={`transition-colors ${
                            highlightedRowKey === entry.key
                              ? 'bg-[var(--accent-wash)]/60 ring-1 ring-inset ring-[var(--accent-border)]'
                              : 'hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-mono text-[11px] uppercase text-[var(--accent-primary)] mr-1.5">
                              {mergedRoleLabel}
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">
                              {w.planet}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-[var(--text-primary)]">
                              {w.zoneName} ({w.referenceBasis})
                            </div>
                            <div className="text-[11px] font-mono text-[var(--text-muted)]">
                              {w.bandLabel}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-body)] whitespace-nowrap">
                            {w.startDateIso} → {w.endDateIso}{' '}
                            <span className="text-[var(--text-muted)]">({w.durationDays}d)</span>
                            {w.isThreeActRetroLoop && (
                              <div className="text-[10px] text-[var(--tone-warning)] font-sans">
                                3-Act Retrograde Loop ({w.passCount} passes)
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium border ${toneBadgeClass(tone)}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${toneDotClass(tone)}`}
                                aria-hidden="true"
                              />
                              {statusLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {canJumpPeak && onJumpToDate && w.peakDateIso && (
                                <button
                                  type="button"
                                  onClick={() => onJumpToDate(w.peakDateIso!)}
                                  className="px-2.5 py-1 text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                                >
                                  Inspect Peak
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleWindowPrediction(entry.key)}
                                aria-expanded={isOpen}
                                aria-label={`${isOpen ? 'Hide' : 'Show'} prediction for ${w.planet} ${w.zoneName} (${w.referenceBasis})`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                              >
                                {isOpen ? (
                                  <>
                                    Hide <ChevronDown className="w-3 h-3" aria-hidden="true" />
                                  </>
                                ) : (
                                  <>
                                    Prediction{' '}
                                    <ChevronRight className="w-3 h-3" aria-hidden="true" />
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isOpen && predictionCopy && (
                          <tr className="bg-[var(--bg-subtle)]">
                            <td colSpan={5} className="px-4 py-3 text-xs">
                              <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="space-y-1.5 max-w-3xl leading-relaxed">
                                  <p className="text-[var(--text-body)]">
                                    <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wider text-[10px] mr-2">
                                      Takeaway
                                    </span>
                                    {predictionCopy.takeaway}
                                  </p>
                                  <p className="text-[var(--text-primary)]">
                                    <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px] mr-2">
                                      Advice
                                    </span>
                                    {predictionCopy.advice}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadIcsEvent({
                                      title: `${w.planet} · ${w.zoneName} (${w.referenceBasis})`,
                                      description: `${predictionCopy.takeaway}\n\nAdvice: ${predictionCopy.advice}`,
                                      startDate: w.peakDateIso || w.startDateIso,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] shrink-0"
                                >
                                  <Calendar
                                    className="w-3.5 h-3.5 text-[var(--accent-primary)]"
                                    aria-hidden="true"
                                  />
                                  Add to Calendar
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  }

                  const row = entry.extendedRow;
                  const canJumpPeak = Boolean(
                    onJumpToDate &&
                      row.isTransitSignal &&
                      row.peakDateIso &&
                      row.peakDateIso !== transitDate,
                  );

                  return (
                    <React.Fragment key={entry.key}>
                      <tr
                        onMouseEnter={() => setHighlightedRowKey(entry.key)}
                        onMouseLeave={() => setHighlightedRowKey((cur) => (cur === entry.key ? null : cur))}
                        className={`transition-colors ${
                          highlightedRowKey === entry.key
                            ? 'bg-[var(--accent-wash)]/60 ring-1 ring-inset ring-[var(--accent-border)]'
                            : 'hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {row.mergedRoleTag && (
                            <span className="font-mono text-[11px] uppercase text-[var(--accent-primary)] mr-1.5">
                              {row.mergedRoleTag}
                            </span>
                          )}
                          <span className="font-semibold text-[var(--text-primary)]">
                            {row.planet}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[var(--text-primary)]">
                            {row.primaryPointLabel}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)]">
                            {row.pointSubLabel}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-body)] whitespace-nowrap">
                          <div>
                            {row.windowDisplay}
                            {row.windowDurationDays !== null && (
                              <span className="text-[var(--text-muted)]">
                                {' '}
                                ({row.windowDurationDays}d)
                              </span>
                            )}
                          </div>
                          {row.windowSubNote && (
                            <div className="text-[10px] text-[var(--text-muted)] font-sans">
                              {row.windowSubNote}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium border ${toneBadgeClass(row.tone)}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${toneDotClass(row.tone)}`}
                              aria-hidden="true"
                            />
                            {row.statusLabel}
                          </span>
                          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                            {row.shortCategoryLabel}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canJumpPeak && onJumpToDate && row.peakDateIso && (
                              <button
                                type="button"
                                onClick={() => onJumpToDate(row.peakDateIso!)}
                                className="px-2.5 py-1 text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                              >
                                Inspect Peak
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleWindowPrediction(entry.key)}
                              aria-expanded={isOpen}
                              aria-label={`${isOpen ? 'Hide' : 'Show'} prediction for ${row.planet} ${row.primaryPointLabel}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                            >
                              {isOpen ? (
                                <>
                                  Hide <ChevronDown className="w-3 h-3" aria-hidden="true" />
                                </>
                              ) : (
                                <>
                                  Prediction{' '}
                                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-[var(--bg-subtle)]">
                          <td colSpan={5} className="px-4 py-3 text-xs">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                              <div className="space-y-1.5 max-w-3xl leading-relaxed">
                                <div className="font-medium text-[var(--text-primary)]">
                                  {row.title}
                                </div>
                                <p className="text-[var(--text-body)]">
                                  <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wider text-[10px] mr-2">
                                    Takeaway
                                  </span>
                                  {row.detail}
                                </p>
                                <p className="text-[var(--text-primary)]">
                                  <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px] mr-2">
                                    Advice
                                  </span>
                                  {row.plainAdvice}
                                </p>
                                {row.metadataItems.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[var(--text-muted)] pt-1">
                                    {row.metadataItems.map((m, i) => (
                                      <span key={i}>{m}</span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              {row.peakDateIso && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadIcsEvent({
                                      title: `${row.planet} · ${row.primaryPointLabel}`,
                                      description: `${row.detail}\n\nAdvice: ${row.plainAdvice}`,
                                      startDate: row.peakDateIso!,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] shrink-0"
                                >
                                  <Calendar
                                    className="w-3.5 h-3.5 text-[var(--accent-primary)]"
                                    aria-hidden="true"
                                  />
                                  Add to Calendar
                                </button>
                              )}
                            </div>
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
      )}
    </div>
  );
};
