import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  ChevronDown,
  ChevronRight,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type {
  DashaKpHouseGroupEval,
  DashaPeriodPredictionResult,
  KpAyanamsaVariant,
} from '../shared/types';
import {
  buildKpPlainEnglishTakeaway,
  filterAndSortKpDomains,
  formatInspectionDateContext,
  resolveEffectiveFriction,
  resolveEffectivePromiseStrength,
  resolveThreeScores,
  type KpDomainFilter,
  type KpDomainSort,
} from '../utils/kpPredictionsViewModel';

export interface SookshmaPreviewInfo {
  lord: string;
  subLabel?: string;
  startDateIso: string;
  endDateIso: string;
}

interface KpPredictionsSectionProps {
  prediction: DashaPeriodPredictionResult;
  inspectDate: string;
  includeSookshma: boolean;
  onToggleSookshma: (next: boolean) => void;
  availableSookshma: SookshmaPreviewInfo | null;
  isSookshmaTargetLocked: boolean;
  kpAyanamsaVariant?: KpAyanamsaVariant;
  onChangeKpAyanamsaVariant?: (next: KpAyanamsaVariant) => void;
  loading?: boolean;
}

const FILTER_OPTIONS: Array<{ id: KpDomainFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'promised_active', label: 'Promised + Active' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'watchful', label: 'Watchful' },
  { id: 'dormant', label: 'Dormant' },
];

function compactStatusLabel(status: DashaKpHouseGroupEval['overallStatus']): string {
  switch (status) {
    case 'High Probability (Promised + Activated)':
      return 'Promised + Active';
    case 'Active (Moderate)':
      return 'Moderate';
    case 'Watchful / Caution':
      return 'Watchful';
    default:
      return 'Dormant';
  }
}

function primaryVerdictClasses(
  status: DashaKpHouseGroupEval['overallStatus'],
  friction: 'Clear' | 'Conditional / Friction' | 'Active Contradiction',
): string {
  if (status === 'High Probability (Promised + Activated)') {
    if (friction === 'Clear') {
      return 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30';
    }
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (status === 'Active (Moderate)') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (status === 'Watchful / Caution') {
    return 'bg-[#E07A5F]/12 text-[#E07A5F] border-[#E07A5F]/35';
  }
  return 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]/80';
}

function frictionBadgeClasses(
  friction: 'Conditional / Friction' | 'Active Contradiction',
): string {
  if (friction === 'Active Contradiction') {
    return 'bg-[#E07A5F]/14 text-[#E07A5F] border-[#E07A5F]/40';
  }
  return 'bg-[#F59E0B]/12 text-[#F59E0B] border-[#F59E0B]/35';
}

function compactPromiseLabel(
  strength: 'Strong Promise' | 'Moderate Promise' | 'Conditional Promise' | 'Weak / Delayed',
): string {
  switch (strength) {
    case 'Strong Promise':
      return 'Strong';
    case 'Moderate Promise':
      return 'Moderate';
    case 'Conditional Promise':
      return 'Conditional';
    default:
      return 'Weak';
  }
}

function compactTransitLabel(
  confirmation: DashaKpHouseGroupEval['transitConfirmation'],
): string {
  switch (confirmation) {
    case 'Confirmed & Active':
      return 'Confirmed';
    case 'Partial Transit Support':
      return 'Partial';
    default:
      return 'Awaiting';
  }
}

function compactSslLabel(verdict?: DashaKpHouseGroupEval['sslClosureVerdict']): string {
  if (verdict === 'Smooth Closure') return 'SSL Smooth';
  if (verdict === 'Friction / Hurdle') return 'SSL Hurdle';
  return 'SSL Mixed';
}

export const KpPredictionsSection: React.FC<KpPredictionsSectionProps> = ({
  prediction,
  inspectDate,
  includeSookshma,
  onToggleSookshma,
  availableSookshma,
  isSookshmaTargetLocked,
  kpAyanamsaVariant = 'kp_old',
  onChangeKpAyanamsaVariant,
  loading = false,
}) => {
  const [activeFilter, setActiveFilter] = useState<KpDomainFilter>('all');
  const [sortBy, setSortBy] = useState<KpDomainSort>('strength');
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [rulingPlanetsOpen, setRulingPlanetsOpen] = useState(false);
  const [anchorsOpen, setAnchorsOpen] = useState(false);
  const [cilOpen, setCilOpen] = useState(false);

  const dateCtx = useMemo(
    () => formatInspectionDateContext(inspectDate, prediction.transitDate),
    [inspectDate, prediction.transitDate],
  );

  const { items: visibleGroups, counts } = useMemo(
    () => filterAndSortKpDomains(prediction.kpHouseGroups, activeFilter, sortBy),
    [prediction.kpHouseGroups, activeFilter, sortBy],
  );

  function toggleCardDrawer(id: string) {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const hasSookshmaRow = prediction.kpStellarRows.some((r) => r.role === 'Sukshmadasha');
  const sookshmaToggleDisabled = isSookshmaTargetLocked || (!availableSookshma && !hasSookshmaRow);
  const rp = prediction.kpRulingPlanets;
  const filteredRps = rp?.filteredRulingPlanets ?? rp?.rankedRulingPlanets ?? [];
  const excludedRetro = rp?.excludedRetrogradePlanets ?? [];
  const excludedRetroStar = rp?.excludedRetroStarPlanets ?? [];
  const excludedCombust = rp?.excludedCombustPlanets ?? [];
  const nodeSubPlanets = rp?.nodeSubstitutionPlanets ?? [];

  return (
    <section
      aria-label="KP 3-Tier Predictions"
      className="scroll-mt-28 bg-[var(--bg-surface)] border border-[var(--border-subtle)]/80 p-5 sm:p-6 space-y-5"
    >
      {/* 1. UNIFIED / EXPLICIT DATE HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 pb-4 border-b border-[var(--border-faint)]">
        <div className="space-y-1">
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            KP 3-Tier Promises &amp; Life-Domain House Groupings
          </h3>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            14-domain KP verification across Cusp Sub-Lord &amp; SSL, Degree Aspects &amp; Transit
            Hits, Star/Sign Exchanges, Punarphoo, Badhaka/Maraka, Fortuna, and Live Ruling Planets.
          </p>
        </div>

        {/* Explicit Snapshot Date vs Target Transit Date + KP Old / KP New (NKPA) Switch */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onChangeKpAyanamsaVariant && (
            <div
              role="group"
              aria-label="KP Ayanamsa variant"
              className="inline-flex border border-[var(--border-subtle)]/80 bg-[var(--bg-subtle)] p-0.5 text-[11px]"
            >
              {(
                [
                  { id: 'kp_old', label: 'KP Old' },
                  { id: 'kp_new', label: 'KP New (NKPA)' },
                ] as Array<{ id: KpAyanamsaVariant; label: string }>
              ).map((opt) => {
                const selected = kpAyanamsaVariant === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={loading}
                    onClick={() => onChangeKpAyanamsaVariant(opt.id)}
                    className={`px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                    title={
                      opt.id === 'kp_new'
                        ? 'Krishnamurti New Ayanamsa (Swiss Ephemeris VP291)'
                        : 'Original Krishnamurti (KP) Ayanamsa'
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {dateCtx.isUnified ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)]/80 text-[11px] whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span className="text-[var(--text-muted)]">Snapshot &amp; Transit</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                {dateCtx.targetTransitDate}
              </span>
            </div>
          ) : (
            <>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)]/75 text-[11px] whitespace-nowrap">
                <span className="text-[var(--text-muted)]">Snapshot Date</span>
                <span className="font-mono tabular-nums text-[var(--text-primary)]">
                  {dateCtx.snapshotDate}
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[11px] whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span className="text-[var(--text-muted)]">Target Transit Date</span>
                <span className="font-mono tabular-nums font-semibold text-[var(--accent-primary)]">
                  {dateCtx.targetTransitDate}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 2. COLLAPSIBLE LIVE RULING PLANETS & KP ANCHORS (Active Gochara stays active in background calculations) */}
      {(rp || prediction.kpAdvancedContext) && (
        <div className="bg-[var(--bg-subtle)]/80 border border-[var(--border-subtle)]/70 p-4 space-y-2.5">
          {rp && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={rulingPlanetsOpen}
                onClick={() => setRulingPlanetsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
              >
                {rulingPlanetsOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                )}
                <Sparkles className="w-3 h-3 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span>Live Ruling Planets ({rp.queryDate})</span>
                <span className="font-mono tabular-nums text-[var(--accent-primary)] ml-1">
                  {filteredRps
                    .slice(0, 4)
                    .map((r) => r.planet)
                    .join(' · ') || 'None unfiltered'}
                </span>
              </button>

              {(excludedRetro.length > 0 ||
                excludedRetroStar.length > 0 ||
                excludedCombust.length > 0) && (
                <span className="text-[10px] font-mono tabular-nums text-[#F59E0B]">
                  {[
                    excludedRetro.length > 0 ? `Excl. Retro: ${excludedRetro.join(', ')}` : '',
                    excludedRetroStar.length > 0
                      ? `Excl. Retro-Star: ${excludedRetroStar.join(', ')}`
                      : '',
                    excludedCombust.length > 0
                      ? `Excl. Combust: ${excludedCombust.join(', ')}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>

            {rulingPlanetsOpen && (
              <div className="mt-3 pt-3 border-t border-[var(--border-faint)] grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Moment Factors ({rp.queryDate} {rp.queryTime})
                  </div>
                  <div className="font-mono tabular-nums text-[var(--text-body)] space-y-1">
                    <div>
                      <span className="text-[var(--text-muted)]">Lagna:</span> {rp.lagnaSignName}{' '}
                      {rp.lagnaDegreeFormatted} ({rp.lagnaSignLord} / {rp.lagnaStarLord}★ /{' '}
                      {rp.lagnaSubLord}
                      {rp.lagnaSubSubLord ? ` / ${rp.lagnaSubSubLord} SSL` : ''})
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Moon:</span> {rp.moonSignName}{' '}
                      {rp.moonDegreeFormatted} ({rp.moonSignLord} / {rp.moonStarLord}★ /{' '}
                      {rp.moonSubLord}
                      {rp.moonSubSubLord ? ` / ${rp.moonSubSubLord} SSL` : ''})
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Vara Day Lord:</span>{' '}
                      <span className="text-[var(--text-primary)] font-semibold">{rp.dayLord}</span>
                      {nodeSubPlanets.length > 0 && (
                        <span className="ml-2 text-[var(--accent-primary)]">
                          · Active Node Sub: {nodeSubPlanets.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Filtered Active RPs (Retro, Retro-Star &amp; Combust Removed + Nodes)
                  </div>
                  <div className="space-y-1">
                    {filteredRps.length > 0 ? (
                      filteredRps.map((item) => (
                        <div
                          key={item.planet}
                          className="flex flex-wrap items-baseline justify-between gap-2 font-mono tabular-nums"
                        >
                          <span className="text-[var(--text-primary)] font-semibold">
                            {item.planet}{' '}
                            <span className="text-[var(--accent-primary)] font-normal">
                              (wt {item.score})
                            </span>
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {item.sources.join(' · ')}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-[var(--text-muted)]">
                        All primary RP candidates are currently retrograde or combust.
                      </div>
                    )}
                    {rp.nodeSubstitutions.length > 0 && (
                      <div className="pt-1 text-[10px] text-[var(--text-muted)]">
                        {rp.nodeSubstitutions.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsible Classical KP Anchors Bar (Fortuna, Punarphoo, Badhaka/Maraka, Exchanges, Hits) */}
        {prediction.kpAdvancedContext && (
          <div className={rp ? 'pt-2.5 border-t border-[var(--border-faint)]' : ''}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={anchorsOpen}
                onClick={() => setAnchorsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
              >
                {anchorsOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                )}
                <span>Classical KP Anchors</span>
                <span className="font-mono tabular-nums text-[var(--accent-primary)] ml-1">
                  Fortuna H{prediction.kpAdvancedContext.fortuna.kpHouse}
                  {' · '}
                  Badhaka H{prediction.kpAdvancedContext.badhakaMaraka.badhakaHouse} (
                  {prediction.kpAdvancedContext.badhakaMaraka.badhakaLord})
                  {prediction.kpAdvancedContext.punarphoo.isPresent
                    ? ` · Punarphoo (${prediction.kpAdvancedContext.punarphoo.severity})`
                    : ''}
                </span>
              </button>

              <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                {prediction.kpAdvancedContext.liveTransitHitCount} transit hit
                {prediction.kpAdvancedContext.liveTransitHitCount === 1 ? '' : 's'}
                {prediction.kpAdvancedContext.starExchanges.length > 0
                  ? ` · ${prediction.kpAdvancedContext.starExchanges.length} star exch.`
                  : ''}
                {prediction.kpAdvancedContext.signExchanges.length > 0
                  ? ` · ${prediction.kpAdvancedContext.signExchanges.length} sign exch.`
                  : ''}
              </span>
            </div>

            {anchorsOpen && (
              <div className="mt-3 pt-3 border-t border-[var(--border-faint)] grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                <div className="space-y-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
                      Part of Fortune (Fortuna)
                    </span>
                    <span className="text-[var(--text-body)]">
                      {prediction.kpAdvancedContext.fortuna.summary}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
                      Punarphoo Dosha (Saturn–Moon)
                    </span>
                    <span
                      className={
                        prediction.kpAdvancedContext.punarphoo.isPresent
                          ? 'text-[#F59E0B]'
                          : 'text-[var(--text-body)]'
                      }
                    >
                      {prediction.kpAdvancedContext.punarphoo.summary}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
                      Badhaka &amp; Maraka Lords
                    </span>
                    <span className="text-[var(--text-body)]">
                      {prediction.kpAdvancedContext.badhakaMaraka.summary}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
                      Mutual Star &amp; Sign Exchanges
                    </span>
                    <span className="text-[var(--text-body)]">
                      {prediction.kpAdvancedContext.starExchanges.length === 0 &&
                      prediction.kpAdvancedContext.signExchanges.length === 0
                        ? 'No mutual star-lord or sign Parivartana exchanges detected.'
                        : [
                            ...prediction.kpAdvancedContext.starExchanges.map((e) => e.summary),
                            ...prediction.kpAdvancedContext.signExchanges.map((e) => e.summary),
                          ].join(' ')}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsible 12-Cusp CIL (Khullar) Matrix & Positional Status (PS) */}
        {prediction.kpCilMatrix && (
          <div className="pt-2.5 border-t border-[var(--border-faint)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={cilOpen}
                onClick={() => setCilOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
              >
                {cilOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                )}
                <span>12-Cusp CIL Matrix &amp; Positional Status</span>
                <span className="font-mono tabular-nums text-[var(--text-muted)] ml-1">
                  {prediction.kpCilMatrix.positionalStatuses.filter((p) => p.status !== 'Tenanted').length}
                  /9 direct PS
                </span>
              </button>
              <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                {prediction.kpAyanamsaLabel ?? 'KP Old (Krishnamurti Original)'}
              </span>
            </div>

            {cilOpen && (
              <div className="mt-3 pt-3 border-t border-[var(--border-faint)] space-y-3 text-[11px]">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {prediction.kpCilMatrix.cuspInterlinks.map((row) => (
                    <div
                      key={row.house}
                      className="bg-[var(--bg-surface)]/80 border border-[var(--border-faint)] px-2.5 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-1 font-mono tabular-nums">
                        <span className="font-semibold text-[var(--text-primary)]">
                          C{row.house} CSL {row.subLord}
                        </span>
                        <span
                          className={`text-[10px] ${
                            row.cslPositionalStatus === 'Tenanted'
                              ? 'text-[var(--text-muted)]'
                              : 'text-[var(--accent-primary)] font-semibold'
                          }`}
                        >
                          {row.cslPositionalStatus === 'Self-Tenanted (Own Star)'
                            ? 'Own★'
                            : row.cslPositionalStatus === 'Untenanted (Direct)'
                              ? 'Unten.'
                              : 'Ten.'}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-[var(--text-body)] truncate">
                        H{row.linkedHouses.join(', ') || '—'} · SSL {row.subSubLord}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] leading-relaxed">
                  Direct Positional Status planets:{' '}
                  {prediction.kpCilMatrix.positionalStatuses
                    .filter((p) => p.status !== 'Tenanted')
                    .map((p) => `${p.planet} (${p.status === 'Self-Tenanted (Own Star)' ? 'Own-Star' : 'Untenanted'})`)
                    .join(' · ') || 'None (all planets tenanted).'}
                </div>
              </div>
            )}
          </div>
        )}
        </div>
      )}

      {/* 3. COMPACT FILTER & SORT BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter KP life domains"
          className="flex flex-wrap items-center gap-1.5"
        >
          {FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.id;
            const count = counts[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveFilter(opt.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]/75 hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono tabular-nums text-[10px] px-1 py-0.2 ${
                    isActive
                      ? 'bg-black/20 text-[var(--accent-ink)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-2 self-start md:self-auto">
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
            <ArrowUpDown className="w-3 h-3" aria-hidden="true" /> Sort:
          </span>
          <div
            role="group"
            aria-label="Sort KP life domains"
            className="inline-flex border border-[var(--border-subtle)]/80 bg-[var(--bg-subtle)] p-0.5"
          >
            {(
              [
                { id: 'strength', label: 'Strength' },
                { id: 'next_trigger', label: 'Next Trigger' },
              ] as Array<{ id: KpDomainSort; label: string }>
            ).map((option) => {
              const selected = sortBy === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSortBy(option.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    selected
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. 2-COLUMN BENTO GRID OF KP LIFE-DOMAIN CARDS */}
      {visibleGroups.length === 0 ? (
        <div className="border border-[var(--border-subtle)]/70 bg-[var(--bg-subtle)]/60 p-6 text-center space-y-2">
          <p className="text-sm text-[var(--text-body)]">
            No KP life domains match the selected filter for this period.
          </p>
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            Show all {counts.all} domains
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleGroups.map((group) => {
            const friction = resolveEffectiveFriction(group);
            const promiseStrength = resolveEffectivePromiseStrength(group);
            const scores = resolveThreeScores(group);
            const isDrawerOpen = Boolean(expandedCards[group.id]);
            const takeaway = buildKpPlainEnglishTakeaway(group, prediction);
            const hasCrossCheck = (group.crossCheckOverlayCitations?.length ?? 0) > 0;
            const totalRoles = prediction.kpStellarRows.length;
            const moonActiveToday = group.moonGoAhead?.status === 'Go-Ahead Active Today';

            return (
              <article
                key={group.id}
                className="border border-[var(--border-subtle)]/70 bg-[var(--bg-subtle)]/75 p-5 flex flex-col justify-between gap-4 transition-colors hover:border-[var(--border-subtle)]"
              >
                <div className="space-y-3.5">
                  {/* Card Header: Domain Title + Separate Verdict & Friction Indicators */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <h4 className="font-display text-[17px] font-semibold text-[var(--text-primary)] leading-snug">
                        {group.domain}
                      </h4>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                        {group.uniqueCuspDelta ??
                          `Cusp ${group.primaryCusp} CSL ${group.primaryCuspSubLord}${
                            group.primaryCuspSubSubLord ? ` / SSL ${group.primaryCuspSubSubLord}` : ''
                          }`}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold border whitespace-nowrap ${primaryVerdictClasses(
                          group.overallStatus,
                          friction,
                        )}`}
                      >
                        {compactStatusLabel(group.overallStatus)}
                      </span>
                      {friction !== 'Clear' && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold border whitespace-nowrap ${frictionBadgeClasses(
                            friction,
                          )}`}
                          title={group.frictionNote ?? 'Active counter-house friction present'}
                        >
                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                          {friction}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 3 Separate 0-100 Score Gates: Promise | Activation | Friction */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-[var(--bg-surface)]/80 border border-[var(--border-faint)] px-2.5 py-2 space-y-0.5">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Promise
                        </span>
                        <span
                          className={`text-xs font-mono tabular-nums font-semibold ${
                            scores.promise >= 65
                              ? 'text-[#4ADE80]'
                              : scores.promise >= 45
                                ? 'text-[var(--accent-primary)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {scores.promise}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                        {compactPromiseLabel(promiseStrength)}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] truncate">
                        C{group.primaryCusp} · {group.primaryCuspSubLord}
                        {group.primaryCuspSubSubLord ? `/${group.primaryCuspSubSubLord}` : ''}
                      </div>
                    </div>

                    <div className="bg-[var(--bg-surface)]/80 border border-[var(--border-faint)] px-2.5 py-2 space-y-0.5">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Activation
                        </span>
                        <span
                          className={`text-xs font-mono tabular-nums font-semibold ${
                            scores.activation >= 60
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {scores.activation}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] font-medium truncate ${
                          group.transitConfirmation === 'Confirmed & Active'
                            ? 'text-[#4ADE80]'
                            : group.transitConfirmation === 'Partial Transit Support'
                              ? 'text-[var(--accent-primary)]'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {compactTransitLabel(group.transitConfirmation)}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] truncate">
                        {group.dashaMatchLords.length}/{totalRoles} lords
                        {group.rulingPlanetConfirmed ? ' · RP✓' : ''}
                      </div>
                    </div>

                    <div className="bg-[var(--bg-surface)]/80 border border-[var(--border-faint)] px-2.5 py-2 space-y-0.5">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Friction
                        </span>
                        <span
                          className={`text-xs font-mono tabular-nums font-semibold ${
                            scores.friction >= 50
                              ? 'text-[#E07A5F]'
                              : scores.friction >= 25
                                ? 'text-[#F59E0B]'
                                : 'text-[#4ADE80]'
                          }`}
                        >
                          {scores.friction}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] font-medium truncate ${
                          group.hasDelayReworkTag
                            ? 'text-[#F59E0B]'
                            : friction === 'Active Contradiction'
                              ? 'text-[#E07A5F]'
                              : friction === 'Conditional / Friction'
                                ? 'text-[#F59E0B]'
                                : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {group.hasDelayReworkTag
                          ? 'Delay / Rework'
                          : friction === 'Clear'
                            ? 'Clear'
                            : friction === 'Conditional / Friction'
                              ? 'Conditional'
                              : 'Contradiction'}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] truncate">
                        {compactSslLabel(group.sslClosureVerdict)}
                        {group.signFertilityTag === 'Barren / Slow Yield' ? ' · Dry' : ''}
                      </div>
                    </div>
                  </div>

                  {/* Crisp Unboxed Diagnostic Line: Blocked By OR Pacing / Moon Go-Ahead Execution Window */}
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[11px] pt-1 border-t border-[var(--border-faint)]">
                    {group.blockedByReason &&
                    group.overallStatus !== 'High Probability (Promised + Activated)' ? (
                      <div className="text-[var(--text-body)] leading-snug">
                        <span className="font-semibold text-[#F59E0B]">Blocked by:</span>{' '}
                        <span>{group.blockedByReason.replace(/^Delay \/ Rework — /, '')}</span>
                      </div>
                    ) : group.blockedByReason &&
                      group.overallStatus === 'High Probability (Promised + Activated)' ? (
                      <div className="text-[var(--text-body)] leading-snug">
                        <span className="font-semibold text-[#F59E0B]">Pacing:</span>{' '}
                        <span>{group.blockedByReason.replace(/^Delay \/ Rework — /, '')}</span>
                        {group.moonGoAhead?.nextWindowLabel ? (
                          <span className="font-mono tabular-nums text-[var(--accent-primary)]">
                            {' '}
                            · {group.moonGoAhead.nextWindowLabel}
                          </span>
                        ) : null}
                      </div>
                    ) : moonActiveToday ? (
                      <div className="text-[var(--text-body)] leading-snug">
                        <span className="font-semibold text-[#4ADE80]">Moon Go-Ahead:</span>{' '}
                        <span className="font-mono tabular-nums">
                          {group.moonGoAhead?.nextWindowLabel}
                        </span>
                        {group.rulingPlanetConfirmed ? (
                          <span className="text-[var(--accent-primary)]"> · RP Confirmed</span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="text-[var(--text-muted)] leading-snug">
                        <span className="font-semibold text-[var(--text-primary)]">
                          Execution Window:
                        </span>{' '}
                        <span className="font-mono tabular-nums text-[var(--text-body)]">
                          {group.moonGoAhead?.nextWindowLabel ??
                            group.nextTriggerLabel ??
                            `Shift ${prediction.endDateIso}`}
                        </span>
                        {group.rulingPlanetConfirmed ? (
                          <span className="text-[var(--accent-primary)]"> · RP Confirmed</span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  {/* 5–6 Sentence Plain-English Takeaway */}
                  <p className="text-xs sm:text-[13px] text-[var(--text-body)] leading-relaxed">
                    {takeaway}
                  </p>
                </div>

                {/* Collapsible "Significator & Source Details" Drawer */}
                <div className="pt-2.5 border-t border-[var(--border-faint)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-expanded={isDrawerOpen}
                      onClick={() => toggleCardDrawer(group.id)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent-primary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {isDrawerOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>Significator &amp; Source Details</span>
                    </button>

                    <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                      {group.cuspalInterlinkStatus && group.cuspalInterlinkStatus !== 'Aligned' && (
                        <span
                          className={
                            group.cuspalInterlinkStatus === 'Self-Sabotage Loop'
                              ? 'text-[#E07A5F] font-semibold'
                              : 'text-[#F59E0B]'
                          }
                        >
                          {group.cuspalInterlinkStatus}
                        </span>
                      )}
                      {hasCrossCheck && (
                        <span className="px-1.5 py-0.5 text-[10px] font-sans font-medium bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]/75">
                          Cross-Check Overlay
                        </span>
                      )}
                    </div>
                  </div>

                  {isDrawerOpen && (
                    <div className="bg-[var(--bg-surface)]/80 border border-[var(--border-faint)] p-3.5 space-y-2 text-[11px] text-[var(--text-muted)]">
                      <div>
                        <span className="font-semibold text-[var(--text-primary)]">
                          House Formula (6-8-12 / 2-7-12 Matrix):
                        </span>{' '}
                        <span className="font-mono tabular-nums text-[var(--text-body)]">
                          Positive H[{group.formulaHouses.join(', ')}]
                          {(group.negationHouses?.length ?? 0) > 0
                            ? ` · Denial H[${group.negationHouses!.join(', ')}]`
                            : ' · No denial houses'}
                        </span>
                      </div>

                      <div>
                        <span className="font-semibold text-[var(--text-primary)]">
                          Natal Cusp CSL &amp; SSL Tie-Breaker:
                        </span>{' '}
                        <span className="text-[var(--text-body)]">{group.natalPromiseDetail}</span>
                        {group.sslClosureNote && (
                          <div className="mt-0.5 text-[var(--text-muted)]">
                            <span className="font-mono text-[var(--accent-primary)]">
                              SSL {group.primaryCuspSubSubLord} ({group.sslClosureVerdict}):
                            </span>{' '}
                            {group.sslClosureNote}
                          </div>
                        )}
                      </div>

                      {(group.tenantLandlordNote || group.signNatureNote) && (
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">
                            Tenant-Landlord &amp; Sign Nature:
                          </span>{' '}
                          <span className="text-[var(--text-body)]">
                            {group.primaryCuspOccupancy ? `${group.primaryCuspOccupancy}. ` : ''}
                            {group.tenantLandlordNote ?? ''}
                          </span>
                          {group.signNatureNote && (
                            <div className="mt-0.5 text-[var(--text-muted)]">
                              <span className="font-mono text-[var(--text-primary)]">
                                {group.signFertilityTag} · {group.signModalityTag}:
                              </span>{' '}
                              {group.signNatureNote}
                            </div>
                          )}
                        </div>
                      )}

                      {group.cuspalInterlinkNote && (
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">
                            Cuspal Interlinks ({group.cuspalInterlinkStatus}):
                          </span>{' '}
                          <span className="text-[var(--text-body)]">
                            {group.cuspalInterlinkNote}
                          </span>
                        </div>
                      )}

                      <div>
                        <span className="font-semibold text-[var(--text-primary)]">
                          4-Step Weighted Dasha ({scores.activation}/100):
                        </span>{' '}
                        <span className="font-mono tabular-nums text-[var(--text-body)]">
                          {group.dashaMatchLords.length > 0
                            ? group.dashaMatchLords.join(' · ')
                            : 'No direct positive match in running lords.'}
                        </span>
                      </div>

                      {(group.dashaNegationLords?.length ?? 0) > 0 && (
                        <div>
                          <span className="font-semibold text-[#F59E0B]">
                            Counter-House Friction ({scores.friction}/100):
                          </span>{' '}
                          <span className="font-mono tabular-nums text-[var(--text-body)]">
                            {group.dashaNegationLords!.join(' · ')}
                          </span>
                          {group.frictionNote ? (
                            <span className="text-[var(--text-muted)]"> — {group.frictionNote}</span>
                          ) : null}
                        </div>
                      )}

                      {(group.deliveryModifiers?.length ?? 0) > 0 && (
                        <div>
                          <span className="font-semibold text-[#F59E0B]">
                            Delivery Modifiers (Retrograde / Combustion / Graha Yuddha):
                          </span>{' '}
                          <span className="text-[var(--text-body)]">
                            {group.deliveryModifiers!.join(' · ')}
                          </span>
                        </div>
                      )}

                      <div>
                        <span className="font-semibold text-[var(--text-primary)]">
                          Strict Star–Sub–SSL Gochara ({dateCtx.targetTransitDate}):
                        </span>{' '}
                        <span className="text-[var(--text-body)]">
                          {group.transitTriggerDetail}
                        </span>
                        {group.moonGoAhead && (
                          <div className="mt-0.5 text-[var(--text-muted)]">
                            <span className="font-semibold text-[var(--accent-primary)]">
                              Moon Go-Ahead:
                            </span>{' '}
                            {group.moonGoAhead.detail}
                          </div>
                        )}
                      </div>

                      {(group.degreeAspectSummary ||
                        group.punarphooNote ||
                        group.badhakaMarakaNote ||
                        group.exchangeBoostNote ||
                        group.fortunaLinkNote ||
                        group.cilSummary ||
                        group.swaBhuktiAdjustmentNote ||
                        group.dualLordshipAdjustmentNote) && (
                        <div className="pt-1.5 border-t border-[var(--border-faint)] space-y-1.5">
                          {group.cilSummary && (
                            <div>
                              <span className="font-semibold text-[var(--text-primary)]">
                                CIL / Positional Status:
                              </span>{' '}
                              <span className="text-[var(--text-body)]">
                                {group.cilSummary}
                              </span>
                            </div>
                          )}
                          {(group.swaBhuktiAdjustmentNote || group.dualLordshipAdjustmentNote) && (
                            <div>
                              <span className="font-semibold text-[var(--accent-primary)]">
                                Period Filter Scoring:
                              </span>{' '}
                              <span className="text-[var(--text-body)]">
                                {[group.swaBhuktiAdjustmentNote, group.dualLordshipAdjustmentNote]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </div>
                          )}
                          {group.degreeAspectSummary && (
                            <div>
                              <span className="font-semibold text-[var(--text-primary)]">
                                Degree Aspects &amp; Transit Hits:
                              </span>{' '}
                              <span className="text-[var(--text-body)]">
                                {group.degreeAspectSummary}
                              </span>
                            </div>
                          )}
                          {group.exchangeBoostNote && (
                            <div>
                              <span className="font-semibold text-[var(--accent-primary)]">
                                Star / Sign Exchange Boost:
                              </span>{' '}
                              <span className="text-[var(--text-body)]">
                                {group.exchangeBoostNote}
                              </span>
                            </div>
                          )}
                          {group.punarphooNote && (
                            <div>
                              <span className="font-semibold text-[#F59E0B]">
                                Punarphoo Dosha:
                              </span>{' '}
                              <span className="text-[var(--text-body)]">{group.punarphooNote}</span>
                            </div>
                          )}
                          {group.badhakaMarakaNote && (
                            <div>
                              <span className="font-semibold text-[#F59E0B]">
                                Badhaka / Maraka Pacing:
                              </span>{' '}
                              <span className="text-[var(--text-body)]">
                                {group.badhakaMarakaNote}
                              </span>
                            </div>
                          )}
                          {group.fortunaLinkNote && (
                            <div>
                              <span className="font-semibold text-[#4ADE80]">
                                Fortuna Anchor:
                              </span>{' '}
                              <span className="text-[var(--text-body)]">
                                {group.fortunaLinkNote}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="pt-1.5 border-t border-[var(--border-faint)] space-y-1">
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">
                            KP Sources:
                          </span>{' '}
                          <span>{group.citations.join(' · ')}</span>
                        </div>

                        {hasCrossCheck && (
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[var(--bg-subtle)] text-[var(--accent-primary)] border border-[var(--border-subtle)]">
                              Cross-Check Overlay
                            </span>
                            <span className="text-[var(--text-body)]">
                              {group.crossCheckOverlayCitations!.join(' · ')} (supplementary non-KP
                              reference; excluded from the KP verdict)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 5. KP 3-TIER STELLAR SIGNIFICATORS TABLE (WITH 4-STEP RANKS, SSL & OPTIONAL SOOKSHMA) */}
      <div className="space-y-3 pt-4 border-t border-[var(--border-faint)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              KP 3-Tier Stellar Significators (Planet → Star → Sub → SSL)
            </h4>
            <p className="text-[11px] text-[var(--text-muted)]">
              4-Step weighted Placidus lordships (S1 Star Occ &gt; S2 Self Occ &gt; S3 Star Own &gt;
              S4 Self Own) match all domain cards above 1:1.
            </p>
          </div>

          <button
            type="button"
            aria-pressed={includeSookshma || hasSookshmaRow}
            disabled={sookshmaToggleDisabled || loading}
            onClick={() => onToggleSookshma(!includeSookshma)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors self-start sm:self-auto ${
              includeSookshma || hasSookshmaRow
                ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]/80 hover:text-[var(--text-primary)]'
            } disabled:opacity-60 disabled:cursor-not-allowed`}
            title={
              isSookshmaTargetLocked
                ? 'Sookshma (L4) is already the selected Dasha level.'
                : availableSookshma
                  ? `Toggle active Sookshma Dasha (${availableSookshma.lord}, ${availableSookshma.startDateIso} to ${availableSookshma.endDateIso})`
                  : 'No Sookshma sub-period overlaps this target transit date.'
            }
          >
            {loading && includeSookshma ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {includeSookshma || hasSookshmaRow ? 'Sookshma (L4) Included' : 'Include Sookshma (L4)'}
              {availableSookshma ? ` · ${availableSookshma.lord}` : ''}
            </span>
          </button>
        </div>

        <div className="overflow-x-auto border border-[var(--border-subtle)]/75">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)]/80 text-[var(--text-muted)]">
                <th className="py-2.5 px-3">Role &amp; Lord</th>
                <th className="py-2.5 px-3">KP House &amp; Cusp Owns</th>
                <th className="py-2.5 px-3">Star Lord (S1/S3)</th>
                <th className="py-2.5 px-3">Sub-Lord / SSL</th>
                <th className="py-2.5 px-3">4-Step Signified Houses</th>
                <th className="py-2.5 px-3 font-mono tabular-nums">
                  {dateCtx.tableTransitColumnLabel}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {prediction.kpStellarRows.map((row) => {
                const isNode = row.lord === 'Rahu' || row.lord === 'Ketu';
                const natalFlags: string[] = [];
                if (row.isNatalRetrograde) natalFlags.push('Natal [R]');
                if (row.isNatalCombust) natalFlags.push('Combust');
                if (row.isNatalWarDefeated) natalFlags.push('War-Defeated');

                const transitFlags: string[] = [];
                if (row.isTransitRetrograde && !isNode) transitFlags.push('[R]');
                if (row.isTransitCombust) transitFlags.push('[C]');
                if (row.isTransitWarDefeated) transitFlags.push('[W]');

                return (
                  <tr
                    key={`${row.role}-${row.lord}`}
                    className="align-top hover:bg-[var(--bg-elevated)]/70"
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {row.role}: {row.lord}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {row.parashariDignity}
                        {natalFlags.length > 0 && (
                          <span className="ml-1.5 font-mono text-[10px] text-[#F59E0B]">
                            · {natalFlags.join(' · ')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-primary)]">
                      <div>
                        H{row.kpHouse}
                        {isNode ? (
                          <span className="text-[var(--text-muted)]"> (KP agent)</span>
                        ) : row.ownedHouses.length > 0 ? (
                          <span className="text-[var(--text-muted)]">
                            {' '}
                            (owns H{row.ownedHouses.join(',')})
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]"> (no cusp)</span>
                        )}
                      </div>
                      {row.fourStepHierarchy?.isUntenanted && (
                        <div className="text-[10px] font-sans text-[var(--accent-primary)]">
                          Untenanted (self-acting)
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--accent-primary)]">
                      {row.starLord} → H{row.starLordHouses.join(',') || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-primary)]">
                      <div>
                        {row.subLord} → H{row.subLordHouses.join(',') || '—'}
                      </div>
                      {row.subSubLord && (
                        <div className="text-[10px] text-[var(--text-muted)]">
                          SSL {row.subSubLord}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      <div className="font-semibold text-[var(--text-primary)]">
                        H{row.combinedSignifiedHouses.join(', ')}
                      </div>
                      {row.fourStepHierarchy && (
                        <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                          S1 H{row.fourStepHierarchy.step1StarOccupant.join(',') || '—'} · S2 H
                          {row.fourStepHierarchy.step2SelfOccupant.join(',') || '—'}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-primary)]">
                      <div className="font-mono tabular-nums">
                        {row.transitSignName} (H{row.transitHouseFromLagna})
                        {transitFlags.length > 0 ? (
                          <span className="ml-1 text-[#F59E0B]">{transitFlags.join(' ')}</span>
                        ) : null}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                        {row.transitSignLord}/{row.transitStarLord}★/{row.transitSubLord}
                        {row.transitSubSubLord ? `/${row.transitSubSubLord}` : ''}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {prediction.kpStellarRows.some((r) => r.nodeAgentNote) && (
          <div className="bg-[var(--bg-subtle)]/75 border border-[var(--border-subtle)]/70 p-3 space-y-1 text-xs text-[var(--text-body)]">
            {prediction.kpStellarRows
              .filter((r) => r.nodeAgentNote)
              .map((r) => (
                <div key={`node-${r.role}`}>{r.nodeAgentNote}</div>
              ))}
          </div>
        )}
      </div>
    </section>
  );
};
