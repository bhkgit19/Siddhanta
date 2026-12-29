import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  Compass,
  Download,
  Link2,
  Loader2,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  exportAshtakavargaGridCsv,
  exportAshtakavargaHousesCsv,
} from './ashtakavarga/ashtakavargaExports';
import type {
  AshtakavargaHousePrediction,
  AshtakavargaKhandaSegment,
  AshtakavargaPlanetPrediction,
  AshtakavargaSavBand,
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  TransitOverlayResult,
} from '../shared/types';
import { buildAshtakavargaPredictionReport } from '../engine/ashtakavargaPredictions';
import { AshtakavargaExtendedSections } from './AshtakavargaExtendedSections';
import { AshtakavargaDeepReadings } from './AshtakavargaDeepReadings';
import { AshtakavargaSavBarChart } from './AshtakavargaSavBarChart';
import { AshtakavargaExecutiveBrief } from './AshtakavargaExecutiveBrief';
import { GlossaryTerm } from './GlossaryTerm';
import { useExperienceMode } from '../utils/experienceMode';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  type AvInnerTabId,
} from '../utils/urlRouting';
import { DEEP_SECTION_ID_SET, DEEP_SECTION_LINKS } from '../utils/ashtakavargaSections';
import { handleRovingTabKeyDown, tabDomId, tabPanelDomId } from '../utils/tabA11y';
import { interceptNavClick } from '../utils/anchorNav';

type HouseFilterId = 'all' | 'strong' | 'moderate' | 'watchful' | 'kendra_trikona' | 'dusthana';
type PlanetFilterId = 'all' | 'strong' | 'moderate' | 'support';
const AV_TAB_PREFIX = 'av-inner';
const KENDRA_TRIKONA_HOUSES = new Set([1, 4, 5, 7, 9, 10]);
const DUSTHANA_HOUSES_UI = new Set([6, 8, 12]);

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const ms = Date.parse(`${baseIso}T12:00:00Z`);
  if (!Number.isFinite(ms)) return baseIso;
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface AshtakavargaPredictionPanelProps {
  calcResult: CalculationResult;
  transitOverlay: TransitOverlayResult | null;
  transitLoading?: boolean;
  asOfDateIso?: string;
  transitDate?: string;
  transitTime?: string;
  onTransitDateChange?: (nextDate: string) => void;
  onTransitTimeChange?: (nextTime: string) => void;
  coreTablesSlot?: React.ReactNode;
  activeChart?: ChartProfilePlaintext;
  config?: CalculationConfig;
  activeInnerTab?: AvInnerTabId;
  onInnerTabChange?: (next: AvInnerTabId, sectionId?: string | null) => void;
  focusSectionId?: string | null;
}

function verdictBadgeClasses(verdict: 'Strong' | 'Moderate' | 'Watchful' | 'Needs Support'): string {
  if (verdict === 'Strong') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (verdict === 'Moderate') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

function savBandTextClass(band: AshtakavargaSavBand): string {
  if (band === 'Excellent') return 'text-[var(--tone-positive)]';
  if (band === 'Middling') return 'text-[var(--accent-primary)]';
  return 'text-[var(--text-muted)]';
}

function flowStatusBadgeClasses(status: 'Favorable' | 'Mixed' | 'Reverse'): string {
  if (status === 'Favorable') return verdictBadgeClasses('Strong');
  if (status === 'Mixed') return verdictBadgeClasses('Moderate');
  return verdictBadgeClasses('Watchful');
}

function khandaBandBadgeClasses(band: AshtakavargaKhandaSegment['relativeBand']): string {
  if (band === 'Highest' || band === 'Balanced') return verdictBadgeClasses('Strong');
  if (band === 'Middle') return verdictBadgeClasses('Moderate');
  return 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]';
}

function gocharaTextClass(verdict: 'Favorable' | 'Neutral' | 'Challenging'): string {
  if (verdict === 'Favorable') return 'text-[var(--tone-positive)]';
  if (verdict === 'Challenging') return 'text-[var(--tone-warning)]';
  return 'text-[var(--text-muted)]';
}

const Metric: React.FC<{
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}> = ({ label, value, valueClass }) => (
  <div className="bg-[var(--bg-surface)] border border-[var(--border-faint)] px-2 py-1.5 min-w-0">
    <div className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">{label}</div>
    <div className={`mt-0.5 break-words ${valueClass ?? 'text-[var(--text-primary)]'}`}>{value}</div>
  </div>
);

const HousePredictionCard: React.FC<{
  house: AshtakavargaHousePrediction;
  expandedByDefault: boolean;
}> = ({ house, expandedByDefault }) => (
  <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3">
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        <span className="font-mono text-xs font-semibold rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-1 text-[var(--text-primary)] shrink-0">
          H{house.house}
        </span>
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-[var(--text-primary)] capitalize leading-snug">
            {house.topic}
          </h4>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {house.signName} · Lord {house.houseLord} in {house.houseLordPlacementSignName} (H
            {house.houseLordPlacementHouse})
          </div>
        </div>
      </div>
      <div className="text-right shrink-0">
        <span
          className={`inline-block rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${verdictBadgeClasses(house.verdict)}`}
        >
          {house.verdict}
        </span>
        <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] mt-1">
          {house.verdictScore}/100 index
        </div>
      </div>
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono tabular-nums text-[10px]">
      <Metric
        label="SAV"
        value={`${house.savBindus} · ${house.savBand}`}
        valueClass={savBandTextClass(house.savBand)}
      />
      <Metric
        label="Reduced SAV"
        value={
          house.reducedSavBindus !== null
            ? `${house.reducedSavBindus} bindus · ${house.reducedSavTransitEfficacy ?? '-'}/100 efficacy`
            : '—'
        }
      />
      <Metric
        label="Lord BAV · Pinda"
        value={`${house.houseLordBavInHouseSign}/8 · ${house.houseLordSodhyaPinda ?? '—'}${
          house.houseLordPindaRank ? ` (#${house.houseLordPindaRank}/7)` : ''
        }`}
      />
      <Metric
        label="Occupants"
        value={house.occupants.length > 0 ? house.occupants.join(', ') : 'None'}
      />
    </div>

    <p className="text-xs font-medium text-[var(--text-primary)] leading-snug">{house.headline}</p>

    <div className="text-[11px] text-[var(--text-muted)] flex items-start gap-1.5 leading-snug">
      <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-primary)]" />
      <span>{house.timingNote}</span>
    </div>

    <details
      key={`hd-${house.house}-${expandedByDefault}`}
      open={expandedByDefault}
      className="text-[11px] text-[var(--text-muted)] border-t border-[var(--border-faint)] pt-2"
    >
      <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
        Full reading, evidence &amp; classical basis
      </summary>
      <p className="mt-2 text-xs text-[var(--text-primary)] leading-relaxed">
        {house.interpretation}
      </p>
      <ul className="mt-2 space-y-1 list-disc pl-4">
        {house.evidencePoints.map((point, idx) => (
          <li key={idx}>{point}</li>
        ))}
      </ul>
      <p className="mt-2 leading-relaxed">{house.classicalBasis}</p>
    </details>
  </article>
);

const PlanetPredictionCard: React.FC<{
  planet: AshtakavargaPlanetPrediction;
  expandedByDefault: boolean;
}> = ({ planet, expandedByDefault }) => (
  <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] leading-tight">
          {planet.planet}
          <span className="ml-2 align-middle rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-normal text-[var(--text-muted)]">
            {planet.signName} · H{planet.house}
          </span>
        </h4>
        <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">{planet.karaka}</p>
      </div>
      <div className="text-right shrink-0">
        <span
          className={`inline-block rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${verdictBadgeClasses(planet.strengthBand)}`}
        >
          {planet.strengthBand}
        </span>
        <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] mt-1">
          {planet.verdictScore}/100 index
        </div>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums text-[10px]">
      <Metric
        label="BAV in natal sign · total"
        value={`${planet.bavInOwnSign}/8 · ${planet.bavTotal} (rank ${planet.bavTotalRank}/7)`}
      />
      <Metric
        label="Sodhya Pinda"
        value={
          planet.sodhyaPinda !== null
            ? `${planet.sodhyaPinda} (rank ${planet.pindaRank ?? '-'}/7)${
                planet.reducedTotalBindus !== null ? ` · ${planet.reducedTotalBindus} reduced bindus` : ''
              }`
            : '—'
        }
      />
      <Metric
        label="Dignity modifier"
        value={`${planet.dignity}${planet.isCombust ? ' · combust' : ''} → ${planet.dignityModifier}`}
      />
      <Metric
        label="Shadbala · Vimshopaka"
        value={
          planet.shadbalaRupas !== null
            ? `${planet.shadbalaRupas.toFixed(2)} rupas (${planet.shadbalaRatio?.toFixed(2)}×, rank ${
                planet.shadbalaRank ?? '-'
              }/7)${
                planet.vimshopakaSaptavarga !== null
                  ? ` · Saptavarga ${planet.vimshopakaSaptavarga.toFixed(2)}/20`
                  : ''
              }`
            : planet.vimshopakaSaptavarga !== null
              ? `Saptavarga ${planet.vimshopakaSaptavarga.toFixed(2)}/20`
              : '—'
        }
      />
    </div>

    <p className="text-xs font-medium text-[var(--text-primary)] leading-snug">{planet.headline}</p>

    {planet.dashaActivationNote && (
      <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-3 py-2 text-[11px] text-[var(--text-primary)] leading-snug">
        <span className="font-semibold text-[var(--accent-primary)]">Dasha activation: </span>
        {planet.dashaActivationNote}
      </div>
    )}

    <details
      key={`pd-${planet.planet}-${expandedByDefault}`}
      open={expandedByDefault}
      className="text-[11px] text-[var(--text-muted)] border-t border-[var(--border-faint)] pt-2"
    >
      <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
        Full reading, evidence &amp; classical basis
      </summary>
      <p className="mt-2 text-xs text-[var(--text-primary)] leading-relaxed">
        {planet.interpretation}
      </p>
      <ul className="mt-2 space-y-1 list-disc pl-4">
        {planet.evidencePoints.map((point, idx) => (
          <li key={idx}>{point}</li>
        ))}
      </ul>
      <p className="mt-2 leading-relaxed">{planet.classicalBasis}</p>
    </details>
  </article>
);

export const AshtakavargaPredictionPanel: React.FC<AshtakavargaPredictionPanelProps> = ({
  calcResult,
  transitOverlay,
  transitLoading = false,
  asOfDateIso,
  transitDate,
  transitTime,
  onTransitDateChange,
  onTransitTimeChange,
  coreTablesSlot,
  activeChart,
  config,
  activeInnerTab: controlledInnerTab,
  onInnerTabChange,
  focusSectionId,
}) => {
  const { isPro } = useExperienceMode();
  const [localInnerTab, setLocalInnerTab] = useState<AvInnerTabId>('overview');
  const activeInnerTab = controlledInnerTab ?? localInnerTab;
  const setActiveInnerTab = (next: AvInnerTabId, sectionId?: string | null) => {
    if (onInnerTabChange) onInnerTabChange(next, sectionId);
    else setLocalInnerTab(next);
  };
  const [showProInSimple, setShowProInSimple] = useState(false);
  const [copiedDeepLink, setCopiedDeepLink] = useState(false);
  const canShowDeepContent = isPro || showProInSimple;

  // Auto-reveal Pro deep content for direct section URLs (e.g. #/chart/ashtakavarga/deep/av-lagna-bav).
  // Scrolling to the section is handled centrally by the route scroll manager in useAppNavigation.
  useEffect(() => {
    if (!focusSectionId) return;
    if (activeInnerTab === 'deep' && DEEP_SECTION_ID_SET.has(focusSectionId) && !isPro) {
      setShowProInSimple(true);
    }
  }, [focusSectionId, activeInnerTab, isPro]);

  const handleCopyDeepLink = async () => {
    // Build the canonical share URL explicitly so the active chart, inner tab and
    // section are included even before the URL-sync effect has flushed.
    const hash = formatRouteHash({
      ...DEFAULT_ROUTE,
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: activeInnerTab,
      sectionId: focusSectionId ?? undefined,
      chartId: activeChart?.id,
    });
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedDeepLink(true);
      window.setTimeout(() => setCopiedDeepLink(false), 2000);
    } catch {
      setCopiedDeepLink(false);
    }
  };

  const report = useMemo(
    () =>
      buildAshtakavargaPredictionReport({
        calcResult,
        transitOverlay,
        asOfDateIso,
      }),
    [calcResult, transitOverlay, asOfDateIso],
  );

  const { overall, flow, khanda, timing } = report;
  const [houseFilter, setHouseFilter] = useState<HouseFilterId>('all');
  const [planetFilter, setPlanetFilter] = useState<PlanetFilterId>('all');
  const [expandAllCards, setExpandAllCards] = useState<boolean>(isPro);

  const planetCounts = useMemo(
    () => ({
      all: report.planets.length,
      strong: report.planets.filter((p) => p.strengthBand === 'Strong').length,
      moderate: report.planets.filter((p) => p.strengthBand === 'Moderate').length,
      support: report.planets.filter((p) => p.strengthBand === 'Needs Support').length,
    }),
    [report.planets],
  );

  const filteredPlanets = useMemo(() => {
    if (planetFilter === 'all') return report.planets;
    if (planetFilter === 'strong') return report.planets.filter((p) => p.strengthBand === 'Strong');
    if (planetFilter === 'moderate') return report.planets.filter((p) => p.strengthBand === 'Moderate');
    return report.planets.filter((p) => p.strengthBand === 'Needs Support');
  }, [report.planets, planetFilter]);

  const houseCounts = useMemo(
    () => ({
      all: report.houses.length,
      strong: report.houses.filter((h) => h.verdict === 'Strong').length,
      moderate: report.houses.filter((h) => h.verdict === 'Moderate').length,
      watchful: report.houses.filter((h) => h.verdict === 'Watchful').length,
      kendra_trikona: report.houses.filter((h) => KENDRA_TRIKONA_HOUSES.has(h.house)).length,
      dusthana: report.houses.filter((h) => DUSTHANA_HOUSES_UI.has(h.house)).length,
    }),
    [report.houses],
  );

  const filteredHouses = useMemo(() => {
    if (houseFilter === 'all') return report.houses;
    if (houseFilter === 'strong') return report.houses.filter((h) => h.verdict === 'Strong');
    if (houseFilter === 'moderate') return report.houses.filter((h) => h.verdict === 'Moderate');
    if (houseFilter === 'watchful') return report.houses.filter((h) => h.verdict === 'Watchful');
    if (houseFilter === 'kendra_trikona') {
      return report.houses.filter((h) => KENDRA_TRIKONA_HOUSES.has(h.house));
    }
    return report.houses.filter((h) => DUSTHANA_HOUSES_UI.has(h.house));
  }, [report.houses, houseFilter]);

  const innerTabs: Array<{ id: AvInnerTabId; label: string }> = [
    { id: 'overview', label: 'Overview & Arc' },
    { id: 'houses_planets', label: 'Houses & Planets' },
    { id: 'tables', label: 'Core Tables' },
    { id: 'deep', label: 'Deep & Specialized' },
    { id: 'diagnostics', label: 'Diagnostics & Scanner' },
  ];

  const maxKhandaSum = Math.max(...khanda.segments.map((seg) => seg.savSum), 1);
  const flowCells = [
    { label: 'H10 Career', value: flow.h10 },
    { label: 'H11 Gains', value: flow.h11 },
    { label: 'H12 Expense', value: flow.h12 },
    { label: 'H1 Self', value: flow.h1 },
  ];
  const flowChecks = [
    {
      ok: flow.checks.eleventhExceedsTenth,
      label: `H11 (${flow.h11}) > H10 (${flow.h10})`,
    },
    {
      ok: flow.checks.twelfthBelowEleventh,
      label: `H12 (${flow.h12}) < H11 (${flow.h11})`,
    },
    {
      ok: flow.checks.firstExceedsTwelfth,
      label: `H1 (${flow.h1}) > H12 (${flow.h12})`,
    },
  ];

  return (
    <section
      aria-label="Ashtakavarga Mahanibandha prediction synthesis"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
    >
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            <Sparkles className="w-3.5 h-3.5" />
            Ashtakavarga Mahanibandha · Classical Heuristic Synthesis
          </div>
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-1">
            Mahanibandha Prediction Synthesis
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
            Detailed Bhava-janya and Graha-janya readings from SAV bands &amp; flow, Trikona/Ekadhipatya
            Shodhana, Pinda, Khanda life-thirds, Kakshya, natal dignity, current Vimshottari dasha and live
            transits.
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            As of {report.asOfDateIso} · Current dasha: {timing.currentDasha.label}
          </p>
        </div>
        <div className="flex items-center gap-4 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-4 py-3 min-w-[230px]">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Overall Classical Index
            </div>
            <div className="font-mono tabular-nums text-3xl font-semibold text-[var(--text-primary)] leading-none mt-1">
              {overall.score}
              <span className="text-sm text-[var(--text-muted)]">/100</span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] mt-1">
              relative signal — not a probability
            </div>
          </div>
          <span
            className={`ml-auto text-[11px] font-semibold border px-2 py-1 ${verdictBadgeClasses(overall.verdict)}`}
          >
            {overall.verdict}
          </span>
        </div>
      </div>

      <div className="px-5 py-3 bg-[var(--bg-subtle)] border-b border-[var(--border-faint)] flex gap-2.5 items-start">
        <ShieldAlert className="w-4 h-4 text-[var(--tone-warning)] shrink-0 mt-0.5" />
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{report.disclaimer}</p>
      </div>

      {/* Sticky Transit Toolbar + 5 Clean Inner Sub-Tabs */}
      <div className="sticky top-0 z-20 bg-[var(--bg-surface)]/95 backdrop-blur border-b border-[var(--border-subtle)] px-5 py-2.5 space-y-2.5">
        {onTransitDateChange && onTransitTimeChange && transitDate && transitTime && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Transit Snapshot
              </span>
              <input
                type="date"
                aria-label="Transit Date"
                value={transitDate}
                onChange={(e) => onTransitDateChange(e.target.value)}
                className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-mono text-[var(--text-primary)]"
              />
              <input
                type="time"
                aria-label="Transit Local Time"
                value={transitTime}
                onChange={(e) => onTransitTimeChange(e.target.value)}
                className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-mono text-[var(--text-primary)]"
              />
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Quick transit date presets">
                {(
                  [
                    { label: 'Today', date: todayIso() },
                    { label: '+7d', date: shiftIsoDate(transitDate, 7) },
                    { label: '+30d', date: shiftIsoDate(transitDate, 30) },
                    { label: '+90d', date: shiftIsoDate(transitDate, 90) },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onTransitDateChange(preset.date)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-medium border transition-colors ${
                      transitDate === preset.date
                        ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  exportAshtakavargaGridCsv(
                    report,
                    activeChart?.displayName?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'chart',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] whitespace-nowrap"
                title="Download BAV, SAV & Lagna BAV CSV"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                Grid CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  exportAshtakavargaHousesCsv(
                    report,
                    activeChart?.displayName?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'chart',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] whitespace-nowrap"
                title="Download 12-House Summary CSV"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                Houses CSV
              </button>
              {transitLoading ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2.5 py-1 text-[var(--accent-primary)] font-medium">
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  Updating…
                </span>
              ) : transitOverlay ? (
                <span className="rounded-lg border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-2 py-0.5 font-mono text-[10px] text-[var(--tone-positive)]">
                  Live: {transitOverlay.transitDate}
                </span>
              ) : null}
            </div>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Ashtakavarga sections"
          onKeyDown={handleRovingTabKeyDown}
          className="flex items-center gap-1 overflow-x-auto pb-0.5"
        >
          {innerTabs.map((tab) => {
            const active = activeInnerTab === tab.id;
            return (
              <a
                key={tab.id}
                id={tabDomId(AV_TAB_PREFIX, tab.id)}
                href={formatRouteHash({
                  ...DEFAULT_ROUTE,
                  destination: 'chart',
                  chartSubTab: 'ashtakavarga',
                  avInnerTab: tab.id,
                  chartId: activeChart?.id,
                })}
                role="tab"
                aria-selected={active}
                aria-controls={tabPanelDomId(AV_TAB_PREFIX, tab.id)}
                tabIndex={active ? 0 : -1}
                onClick={(e) => interceptNavClick(e, () => setActiveInnerTab(tab.id))}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </a>
            );
          })}
        </div>
      </div>

      <div
        id={tabPanelDomId(AV_TAB_PREFIX, activeInnerTab)}
        role="tabpanel"
        aria-labelledby={tabDomId(AV_TAB_PREFIX, activeInnerTab)}
        tabIndex={0}
        aria-busy={transitLoading}
        className={`p-5 space-y-6 scroll-mt-32 transition-opacity focus:outline-none ${transitLoading ? 'opacity-85' : 'opacity-100'}`}
      >
        {activeInnerTab === 'overview' && (
          <>
        {/* Complete Executive Briefing & Eye-Opening Takeaways */}
        <AshtakavargaExecutiveBrief
          briefing={report.executiveBriefing}
          onJumpTab={(tab) => setActiveInnerTab(tab)}
        />

        {/* Glanceable 12-House SAV Bar Chart */}
        <AshtakavargaSavBarChart houses={report.houses} />

        {/* Overall summary + key takeaways (collapsed classical log for reference) */}
        <details className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
          <summary className="cursor-pointer text-xs font-semibold text-[var(--text-primary)] select-none">
            Compact classical score summary ({overall.score}/100 · {overall.verdict}) &amp; baseline
            takeaways
          </summary>
          <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr] mt-3">
            <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
                <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {overall.title}
                </h3>
              </div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed mt-2">{overall.summary}</p>
            </div>
            <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-surface)] p-4">
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Baseline Takeaways
              </h3>
              <ul className="mt-2 space-y-1.5">
                {overall.keyTakeaways.map((takeaway, idx) => (
                  <li
                    key={idx}
                    className="flex gap-2 text-xs text-[var(--text-primary)] leading-snug"
                  >
                    <Check className="w-3.5 h-3.5 text-[var(--tone-positive)] shrink-0 mt-0.5" />
                    <span>{takeaway}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>

        {/* Paired Life-Phase Summary Strip: Khanda (Rashi-triad) vs Vayavya (House-based) */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Life-Phase Momentum — Khanda vs. Vayavya Comparison
            </h3>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              Both sum to 337 SAV bindus
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 text-xs">
            <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-surface)] p-3 space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-primary)]">
                Mahanibandha Khanda (Rashi Triads · {khanda.yogaName})
              </div>
              <div className="font-mono text-[11px] text-[var(--text-primary)]">
                {khanda.segments
                  .map((s) => `${s.lifePhase}: ${s.savSum} (${s.sharePct}%)`)
                  .join(' · ')}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-surface)] p-3 space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-primary)]">
                Vayavya Age Spans (H1–4 / H5–8 / H9–12)
              </div>
              <div className="font-mono text-[11px] text-[var(--text-primary)]">
                {report.mahanibandhaReadings.vayavya.segments
                  .map((s) => `${s.ageRange}: ${s.savSum} (${s.sharePct}%)`)
                  .join(' · ')}
              </div>
            </div>
          </div>
        </div>

        {/* SAV flow + Khanda life thirds */}
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-2 border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[var(--accent-primary)]" />
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  SAV Flow (10th → Lagna)
                </h3>
              </div>
              <span
                className={`border px-1.5 py-0.5 text-[10px] font-semibold ${flowStatusBadgeClasses(flow.status)}`}
              >
                {flow.status}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums text-center">
              {flowCells.map((cell) => (
                <div
                  key={cell.label}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-1.5 py-2"
                >
                  <div className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                    {cell.label}
                  </div>
                  <div className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                    {cell.value}
                  </div>
                </div>
              ))}
            </div>
            <ul className="space-y-1">
              {flowChecks.map((check) => (
                <li key={check.label} className="flex items-center gap-2 text-[11px]">
                  {check.ok ? (
                    <Check className="w-3.5 h-3.5 text-[var(--tone-positive)] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--tone-warning)] shrink-0" />
                  )}
                  <span className="font-mono text-[var(--text-primary)]">{check.label}</span>
                  <span className="text-[var(--text-muted)]">{check.ok ? 'holds' : 'not met'}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">{flow.interpretation}</p>
            <p className="text-[10px] text-[var(--text-muted)] leading-snug">{flow.citation}</p>
          </div>

          <div className="lg:col-span-3 border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Khanda Life Thirds (SAV × Rashi Triad)
                </h3>
              </div>
              <span className="border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                {khanda.yogaName} pattern
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {khanda.segments.map((seg) => (
                <div
                  key={seg.index}
                  className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      Khanda {seg.index} · {seg.lifePhase}
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 text-[9px] font-semibold ${khandaBandBadgeClasses(seg.relativeBand)}`}
                    >
                      {seg.relativeBand}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-2xl font-semibold text-[var(--text-primary)]">
                    {seg.savSum}
                    <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">bindus</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {seg.sharePct}% of {khanda.total} · {seg.signs.join(', ')}
                  </div>
                  <div className="h-1.5 bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-primary)]"
                      style={{ width: `${Math.round((seg.savSum / maxKhandaSum) * 100)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {seg.beneficPlanetCount} benefic · {seg.maleficPlanetCount} malefic occupant(s)
                  </div>
                  <p className="text-[11px] text-[var(--text-primary)] leading-snug">{seg.note}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">{khanda.interpretation}</p>
            <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">{khanda.yogaNameNote}</p>
            <p className="text-[10px] text-[var(--text-muted)] leading-snug">{khanda.citation}</p>
          </div>
        </div>

        {/* Timing indicator cards */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="border border-[var(--border-subtle)] p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Lagna Bindu Fructification Age
              </h3>
            </div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono tabular-nums text-3xl font-semibold text-[var(--accent-primary)]">
                ~{timing.lagnaFructificationAge}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                years · Lagna sign SAV = {timing.lagnaSavBindus} bindus
              </span>
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">
              {timing.lagnaFructificationNote}
            </p>
          </div>

          <div className="border border-[var(--border-subtle)] p-4 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--tone-warning)]" />
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Saturn Rekha Nakshatra
                </h3>
              </div>
              <span className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-mono text-[var(--text-muted)]">
                sensitivity indicator
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-display text-xl font-semibold text-[var(--text-primary)]">
                {timing.saturnRekha.nakshatraName}
              </span>
              <span className="font-mono text-xs text-[var(--text-muted)]">
                #{timing.saturnRekha.nakshatraNumber} of 27 · trines:{' '}
                {timing.saturnRekha.trineNakshatras
                  .slice(1)
                  .map((t) => `${t.nakshatraName} (#${t.nakshatraNumber})`)
                  .join(', ')}
              </span>
            </div>
            <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-2.5 py-1.5 space-y-0.5">
              <div>
                {timing.saturnRekha.lagnaSignName} → before {timing.saturnRekha.saturnSignName} (
                {timing.saturnRekha.spanSigns} signs) = {timing.saturnRekha.savSum} bindus × 7 ={' '}
                {timing.saturnRekha.weightedSum} ÷ 27 → quotient {timing.saturnRekha.rawQuotient} mod 27 → #
                {timing.saturnRekha.nakshatraNumber} {timing.saturnRekha.nakshatraName}
              </div>
              <div className="text-[10px]">
                Author’s preferred labdhi (quotient) reading. Alternate shesha (remainder{' '}
                {timing.saturnRekha.rawRemainder}) reading: #
                {timing.saturnRekha.remainderNakshatraNumber} {timing.saturnRekha.remainderNakshatraName}.
              </div>
            </div>
            {timing.saturnRekha.activeMaleficTransitWarning ? (
              <div className="border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 py-2 text-[11px] text-[var(--tone-warning)] leading-snug">
                {timing.saturnRekha.activeMaleficTransitWarning}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">
                {transitOverlay
                  ? 'No malefic transit is currently on these sensitive nakshatras.'
                  : 'Live transit overlay not loaded yet for this date.'}
              </p>
            )}
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">
              Mahanibandha’s author reads the quotient (labdhi) as the nakshatra; some commentators read the
              remainder instead. Malefic transits through the primary nakshatra or its trines are classically
              flagged as illness/sorrow-sensitive periods. Treat this as a vigilance indicator only — never as a
              prediction of harm or death.
            </p>
            <details className="text-[11px] text-[var(--text-muted)]">
              <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
                Full rule, worked method &amp; citation
              </summary>
              <p className="mt-2 leading-relaxed text-[var(--text-primary)]">{timing.saturnRekha.note}</p>
              <p className="mt-1.5 leading-snug">{timing.saturnRekha.citation}</p>
            </details>
          </div>

          <div className="border border-[var(--border-subtle)] p-4 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[var(--accent-primary)]" />
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Current Dasha Activation
                </h3>
              </div>
              {timing.currentDasha.mahaPlanetBand && (
                <span
                  className={`border px-1.5 py-0.5 text-[10px] font-semibold ${verdictBadgeClasses(timing.currentDasha.mahaPlanetBand)}`}
                >
                  MD lord: {timing.currentDasha.mahaPlanetBand}
                </span>
              )}
            </div>
            <div className="font-mono text-sm font-semibold text-[var(--accent-primary)]">
              {timing.currentDasha.label}
            </div>
            <p className="text-xs text-[var(--text-primary)] leading-relaxed">
              {timing.currentDasha.summary}
            </p>
          </div>

          <div className="border border-[var(--border-subtle)] p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Live Transit &amp; Kakshya Notes
              </h3>
            </div>
            {transitLoading && timing.liveTransits.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Loading live transit overlay…</p>
            ) : timing.liveTransits.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No live transit overlay is loaded for this date. Use the transit date controls below to
                compute it.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {timing.liveTransits.map((transit) => (
                  <li
                    key={transit.planet}
                    className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-2.5 py-2 text-[11px] leading-snug"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {transit.planet}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {transit.signName} · H{transit.houseFromLagna} · {transit.nakshatraName}
                      </span>
                      <span className={`font-semibold ${gocharaTextClass(transit.gocharaVerdict)}`}>
                        {transit.gocharaVerdict}
                      </span>
                      {transit.isSensitiveNakshatra && (
                        <span className="border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-1.5 text-[9px] font-semibold text-[var(--tone-warning)]">
                          Saturn Rekha nakshatra
                        </span>
                      )}
                    </div>
                    <p className="text-[var(--text-muted)] mt-0.5">{transit.note}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
              Kakshya rule (Mahanibandha Ch. 4): a transit gives results mainly in kakshyas where that planet
              contributed a bindu in its own BAV; results are weak if the planet is debilitated, combust or in
              an enemy sign, even when the kakshya bindu is present.
            </p>
          </div>
        </div>

        {/* Kakshya bhoga-kala reference */}
        <details className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
          <summary className="cursor-pointer text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2 select-none">
            <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            Kakshya Bhoga-kala Reference (Mahanibandha Ch. 4) — classical transit-duration context
          </summary>
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 px-3">Graha</th>
                  <th className="py-2 px-3">Classical Bhoga-kala (text)</th>
                  <th className="py-2 px-3">Approximate per 3°45′ kakshya</th>
                  <th className="py-2 px-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {timing.kakshyaTimingReference.map((row) => (
                  <tr key={row.planet}>
                    <td className="py-2 px-3 font-semibold text-[var(--text-primary)]">
                      {row.planet}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-primary)]">
                      {row.bhogaKalaText}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-[var(--accent-primary)]">
                      {row.approxDuration}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-[var(--text-muted)]">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-[var(--text-muted)] mt-2 leading-relaxed">
            Approximate classical durations for one 3°45′ kakshya; variants exist because planetary speed
            changes with combustion and retrogression. Use this as qualitative transit-duration context, not
            as precise promise timing.
          </p>
        </details>
          </>
        )}

        {/* Deep & Specialized Tab (Progressive Disclosure in Simple Mode) */}
        {activeInnerTab === 'deep' && (
          <>
            {!canShowDeepContent ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 space-y-3 text-center">
                <Sparkles className="w-5 h-5 text-[var(--accent-primary)] mx-auto" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Deep &amp; Specialized Ashtakavarga Techniques
                </h3>
                <p className="text-xs text-[var(--text-muted)] max-w-xl mx-auto leading-relaxed">
                  You’re in <strong>Simple View</strong>, so advanced classical matrices (Paired
                  Bhavas, Lagna BAV 49, Samudaya, Chhidra/Poorna, Gunakaras, Vayavya, Prasna,
                  Varshaphala, Navamsha D-9 AV, Shodhana Variants, Micro-Kakshyas &amp; Medini Lens)
                  are neatly tucked away. Switch to Pro View anytime or reveal them here for this session.
                </p>
                <button
                  type="button"
                  aria-expanded={showProInSimple}
                  onClick={() => setShowProInSimple(true)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:opacity-90"
                >
                  Show all Pro techniques
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {!isPro && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs">
                    <span className="text-[var(--text-muted)]">
                      Showing full Pro Ashtakavarga techniques in Simple View.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowProInSimple(false)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                    >
                      Hide Pro techniques
                    </button>
                  </div>
                )}
                <nav
                  aria-label="Jump to deep Ashtakavarga section"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mr-1">
                      Jump:
                    </span>
                    {DEEP_SECTION_LINKS.map((link) => {
                      const isFocused = focusSectionId === link.id;
                      return (
                        <a
                          key={link.id}
                          href={formatRouteHash({
                            ...DEFAULT_ROUTE,
                            destination: 'chart',
                            chartSubTab: 'ashtakavarga',
                            avInnerTab: 'deep',
                            sectionId: link.id,
                            chartId: activeChart?.id,
                          })}
                          aria-current={isFocused ? 'location' : undefined}
                          onClick={(e) =>
                            interceptNavClick(e, () => setActiveInnerTab('deep', link.id))
                          }
                          className={`rounded-md px-2 py-0.5 text-[11px] border transition-colors cursor-pointer ${
                            isFocused
                              ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)] font-medium'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                          }`}
                        >
                          {link.label}
                        </a>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyDeepLink()}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-border)] cursor-pointer shrink-0"
                    title="Copy direct shareable link to this Ashtakavarga view"
                  >
                    {copiedDeepLink ? (
                      <>
                        <Check className="w-3 h-3 text-[var(--tone-positive)]" aria-hidden="true" />
                        Link Copied
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3 h-3" aria-hidden="true" />
                        Copy Link
                      </>
                    )}
                  </button>
                </nav>
                <AshtakavargaDeepReadings readings={report.mahanibandhaReadings} />
              </div>
            )}
          </>
        )}

        {/* Core Raw Tables Tab */}
        {activeInnerTab === 'tables' && (
          <div className="space-y-6">
            {coreTablesSlot ?? (
              <p className="text-xs text-[var(--text-muted)]">
                Core BAV/SAV, Sodhita, and Live Transit tables are unavailable.
              </p>
            )}
          </div>
        )}

        {/* Houses & Planets Tab */}
        {activeInnerTab === 'houses_planets' && (
          <div className="space-y-6">
        <div id="av-houses" className="scroll-mt-32">
          <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Bhava-janya Predictions — Twelve Houses
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
                Mahanibandha Ch. 6 house topics with Ch. 3 SAV bands. Benefic houses (1, 2, 3, 4, 5, 7, 9, 10,
                11) benefit from high bindus; dusthanas (6, 8, 12) are read inversely, so lean bindus are
                classically protective and high bindus call for vigilance. The text gives &gt;28 (other opinion
                &gt;30) as excellent, 25–30 as middling and &lt;25 as inferior; this report applies the conservative
                ≥30 / 25–29 / &lt;25 thresholds shown below — a 28–29 bindu sign is treated as upper-middling.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
              <span className="border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-1.5 py-0.5 text-[var(--tone-positive)]">
                SAV ≥30 Excellent
              </span>
              <span className="border border-[var(--accent-border)] bg-[var(--accent-wash)] px-1.5 py-0.5 text-[var(--accent-primary)]">
                25–29 Middling
              </span>
              <span className="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[var(--text-muted)]">
                &lt;25 Lean
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter Bhava-janya house cards"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'strong', label: 'Strong' },
                  { id: 'moderate', label: 'Moderate' },
                  { id: 'watchful', label: 'Watchful' },
                  { id: 'kendra_trikona', label: 'Kendra & Trikona' },
                  { id: 'dusthana', label: 'Dusthana (6/8/12)' },
                ] as Array<{ id: HouseFilterId; label: string }>
              )
                .filter((f) => f.id === 'all' || houseCounts[f.id] > 0)
                .map((f) => {
                  const active = houseFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setHouseFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {f.label}{' '}
                      <span className="font-mono tabular-nums ml-1 opacity-80">
                        ({houseCounts[f.id]})
                      </span>
                    </button>
                  );
                })}
            </div>
            <button
              type="button"
              aria-pressed={expandAllCards}
              onClick={() => setExpandAllCards((v) => !v)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] whitespace-nowrap"
            >
              {expandAllCards ? 'Collapse all readings' : 'Expand all readings'}
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredHouses.map((house) => (
              <HousePredictionCard
                key={house.house}
                house={house}
                expandedByDefault={expandAllCards}
              />
            ))}
          </div>
        </div>

        {/* Planet predictions */}
        <div id="av-planets" className="scroll-mt-32">
          <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
                Graha-janya Predictions — Seven Planets
                <GlossaryTerm termKey="sodhya_pinda" label="Pinda?" className="text-xs font-sans font-normal" />
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
                Mahanibandha Ch. 5 planetary karakas combined with Ch. 4{' '}
                <GlossaryTerm termKey="kakshya" label="Kakshya" />, Shodhana &amp; Sodhya Pinda
                ranks, dignity, Shadbala, Vimshopaka, and live dasha/transit activation.
              </p>
            </div>
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter Graha-janya planet cards"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'strong', label: 'Strong' },
                  { id: 'moderate', label: 'Moderate' },
                  { id: 'support', label: 'Needs Support' },
                ] as Array<{ id: PlanetFilterId; label: string }>
              )
                .filter((f) => f.id === 'all' || planetCounts[f.id] > 0)
                .map((f) => {
                  const active = planetFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPlanetFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {f.label}{' '}
                      <span className="font-mono tabular-nums ml-1 opacity-80">
                        ({planetCounts[f.id]})
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredPlanets.map((planet) => (
              <PlanetPredictionCard
                key={planet.planet}
                planet={planet}
                expandedByDefault={expandAllCards}
              />
            ))}
          </div>
        </div>
          </div>
        )}

        {/* Extended Mahanibandha technique layers */}
        {activeInnerTab === 'diagnostics' && (
          <div id="av-diagnostics" className="scroll-mt-32">
            <AshtakavargaExtendedSections
              report={report}
              activeChart={activeChart}
              config={config}
              asOfDateIso={asOfDateIso}
            />
          </div>
        )}

        {/* Citations & methodology */}
        <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
          <div className="flex items-start gap-2">
            <BookOpen className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-semibold text-[var(--text-primary)]">Classical Citations</h4>
              <ul className="mt-1 space-y-1 text-[11px] text-[var(--text-muted)] list-disc pl-4 leading-relaxed">
                {report.citations.map((citation, idx) => (
                  <li key={idx}>{citation}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            <span className="font-semibold text-[var(--text-primary)]">Methodology: </span>
            {report.methodologyNote}
          </p>
          <div className="flex items-start gap-2 rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 py-2">
            <AlertTriangle className="w-4 h-4 text-[var(--tone-warning)] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[var(--tone-warning)] leading-relaxed">
              Uncalibrated classical heuristic. These indices are not journal-calibrated probabilities and
              should not be read as medical, legal, financial or life-and-death predictions. Use them to
              identify where Ashtakavarga support is relatively strong or effortful, and pair them with
              dasha, transit and practical judgement.
            </p>
          </div>
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            >
              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              Back to top
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
