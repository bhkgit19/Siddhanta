import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ArrowRight, User, Compass, BookOpen, Clock } from 'lucide-react';
import type { ChartProfilePlaintext } from '../shared/types';
import type {
  MainDestination,
  ReadingsSubTab,
  ToolsSubTab,
} from './TodayDashboard';
import { GLOSSARY, type GlossaryKey } from './GlossaryTerm';
import { useModalA11y } from '../utils/useModalA11y';
import {
  buildFeatureSearchItems,
  filterFeatureSearchItems,
} from '../utils/featureSearchCatalog';
import type { RecentRouteEntry } from '../utils/recentRoutes';
import { matchesRecentRoute } from '../utils/recentRoutes';
import type {
  AnalysisSubTab,
  AvInnerTabId,
  BhriguNadiSubTab,
  ChakraSubTab,
  DashaDeepDiveTab,
  JaiminiSubTab,
  KpSubTab,
} from '../utils/urlRouting';

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  charts: ChartProfilePlaintext[];
  activeChartId: string;
  onSelectChart: (chartId: string) => void;
  onNavigateMain: (dest: MainDestination) => void;
  onNavigateReadings: (tab: ReadingsSubTab) => void;
  onNavigateDashas: (tab?: DashaDeepDiveTab) => void;
  onNavigateTools: (tab: ToolsSubTab) => void;
  onNavigateAnalysis?: (subTab: AnalysisSubTab, avTab?: AvInnerTabId, sectionId?: string) => void;
  onNavigateKp?: (tab?: KpSubTab) => void;
  onNavigateJaimini?: (tab?: JaiminiSubTab) => void;
  onNavigateChakras?: (panel?: ChakraSubTab) => void;
  onNavigateBhriguNadi?: (tab?: BhriguNadiSubTab) => void;
  onNavigateHash?: (hash: string) => void;
  recentRoutes?: RecentRouteEntry[];
  onOpenNewChart: () => void;
}

interface SearchDestinationItem {
  id: string;
  label: string;
  subtitle: string;
  keywords: string;
  action: () => void;
}

export function QuickSearchModal({
  open,
  onClose,
  charts,
  activeChartId,
  onSelectChart,
  onNavigateMain,
  onNavigateReadings,
  onNavigateDashas,
  onNavigateTools,
  onNavigateAnalysis,
  onNavigateKp,
  onNavigateJaimini,
  onNavigateChakras,
  onNavigateBhriguNadi,
  onNavigateHash,
  recentRoutes = [],
  onOpenNewChart,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useModalA11y(open, onClose);

  useEffect(() => {
    if (open) {
      setQuery('');
      setHighlightIdx(0);
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const destinations = useMemo(
    () =>
      buildFeatureSearchItems({
        onNavigateMain,
        onNavigateReadings,
        onNavigateDashas,
        onNavigateTools,
        onNavigateAnalysis,
        onNavigateKp,
        onNavigateJaimini,
        onNavigateChakras,
        onNavigateBhriguNadi,
        onOpenNewChart,
      }),
    [
      onNavigateAnalysis,
      onNavigateBhriguNadi,
      onNavigateChakras,
      onNavigateDashas,
      onNavigateJaimini,
      onNavigateKp,
      onNavigateMain,
      onNavigateReadings,
      onNavigateTools,
      onOpenNewChart,
    ],
  );

  const q = query.trim().toLowerCase();

  const matchedRecents = useMemo(() => {
    if (!recentRoutes.length) return [];
    return recentRoutes.filter((entry) => matchesRecentRoute(entry, query)).slice(0, 5);
  }, [recentRoutes, query]);

  const openRecent = (entry: RecentRouteEntry) => {
    if (onNavigateHash) onNavigateHash(entry.hash);
    else window.location.hash = entry.hash;
    onClose();
  };

  const matchedCharts = useMemo(() => {
    if (!q) return charts.slice(0, 4);
    return charts.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.placeName.toLowerCase().includes(q) ||
        c.birthDate.includes(q),
    );
  }, [charts, q]);

  const matchedDestinations = useMemo(
    () => filterFeatureSearchItems(destinations, query, 6),
    [destinations, q, query],
  );

  const flatActions = useMemo(
    () => [
      ...matchedCharts.map((c) => () => onSelectChart(c.id)),
      ...matchedDestinations.map((d) => d.action),
    ],
    [matchedCharts, matchedDestinations, onSelectChart],
  );

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  const matchedGlossary = useMemo(() => {
    const entries = Object.entries(GLOSSARY) as Array<[GlossaryKey, (typeof GLOSSARY)[GlossaryKey]]>;
    if (!q) return entries.slice(0, 3);
    return entries.filter(
      ([k, entry]) =>
        k.toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.plain.toLowerCase().includes(q),
    );
  }, [q]);

  const hasAnyResult =
    matchedCharts.length > 0 || matchedDestinations.length > 0 || matchedGlossary.length > 0;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center bg-black/70 p-4 pt-14 sm:pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (flatActions.length === 0) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightIdx((p) => (p + 1) % flatActions.length);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightIdx((p) => (p - 1 + flatActions.length) % flatActions.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const fn = flatActions[highlightIdx] ?? flatActions[0];
                if (fn) {
                  fn();
                  onClose();
                }
              }
            }}
            placeholder="Jump to a chart, feature, tool, or Vedic term…"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results */}
        <div className="overflow-y-auto p-3 space-y-4">
          {!hasAnyResult && (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">
              No matches for “{query}”. Try searching for “career”, “journal”, “shadbala”, or a chart name.
            </p>
          )}

          {matchedRecents.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Clock className="w-3 h-3" aria-hidden="true" /> {q ? 'Matching Recents' : 'Recents'}
              </div>
              {matchedRecents.map((entry) => (
                <button
                  key={entry.hash}
                  type="button"
                  onClick={() => openRecent(entry)}
                  className="w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 transition-colors hover:bg-[var(--bg-elevated)] border border-transparent"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {entry.label}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {entry.subtitle}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] shrink-0">
                    {entry.section}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedCharts.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <User className="w-3 h-3" aria-hidden="true" /> Charts
              </div>
              {matchedCharts.map((chart) => {
                const isActive = chart.id === activeChartId;
                return (
                  <button
                    key={chart.id}
                    type="button"
                    onClick={() => {
                      onSelectChart(chart.id);
                      onClose();
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-wash)] border border-[var(--accent-border)]'
                        : 'hover:bg-[var(--bg-elevated)] border border-transparent'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {chart.displayName}
                      </div>
                      <div className="text-xs font-mono text-[var(--text-muted)] truncate">
                        {chart.birthDate} · {chart.placeName}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-[var(--accent-primary)] shrink-0">
                      {isActive ? 'Active' : 'Switch'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {matchedDestinations.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Compass className="w-3 h-3" aria-hidden="true" /> Features &amp; Views
              </div>
              {matchedDestinations.map((dest, dIdx) => {
                const isHighlighted = matchedCharts.length + dIdx === highlightIdx;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onMouseEnter={() => setHighlightIdx(matchedCharts.length + dIdx)}
                    onClick={() => {
                      dest.action();
                      onClose();
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                      isHighlighted
                        ? 'bg-[var(--accent-wash)] border border-[var(--accent-border)]'
                        : 'hover:bg-[var(--bg-elevated)] border border-transparent'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)]">
                        {dest.label}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">{dest.subtitle}</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}

          {matchedGlossary.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <BookOpen className="w-3 h-3" aria-hidden="true" /> Glossary
              </div>
              {matchedGlossary.map(([key, entry]) => (
                <div
                  key={key}
                  className="px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-1"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)] flex items-baseline justify-between gap-2">
                    <span>{entry.title}</span>
                    {entry.citation && (
                      <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                        {entry.citation}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {entry.plain}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Tip: Press Ctrl+K / ⌘K anytime to open search</span>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Esc to close
          </button>
        </div>
      </div>
    </div>
  );
}
