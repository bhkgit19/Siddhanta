import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Compass, Search, User, X } from 'lucide-react';
import type { ChartProfilePlaintext } from '../shared/types';
import {
  buildFeatureSearchItems,
  filterFeatureSearchItems,
  type FeatureSearchHandlers,
} from '../utils/featureSearchCatalog';
import { GLOSSARY, type GlossaryKey } from './GlossaryTerm';

interface FeatureSearchBarProps extends FeatureSearchHandlers {
  charts: ChartProfilePlaintext[];
  activeChartId: string;
  onSelectChart: (chartId: string) => void;
  /** Optional ref so global Ctrl/Cmd+K shortcut can focus the inline header bar */
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

type FlatResult =
  | { kind: 'feature'; id: string; label: string; subtitle: string; section: string; action: () => void }
  | { kind: 'chart'; id: string; label: string; subtitle: string; isActive: boolean; action: () => void };

export const FeatureSearchBar: React.FC<FeatureSearchBarProps> = ({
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
  onOpenNewChart,
  inputRef: externalInputRef,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const internalRef = useRef<HTMLInputElement>(null);
  const inputRef = externalInputRef ?? internalRef;

  const catalog = useMemo(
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

  const matchedFeatures = useMemo(
    () => filterFeatureSearchItems(catalog, query, 7),
    [catalog, query],
  );

  const matchedCharts = useMemo(() => {
    if (!q) return [];
    return charts
      .filter(
        (c) =>
          c.displayName.toLowerCase().includes(q) ||
          c.placeName.toLowerCase().includes(q) ||
          c.birthDate.includes(q),
      )
      .slice(0, 3);
  }, [charts, q]);

  const matchedGlossary = useMemo(() => {
    if (!q) return [];
    const entries = Object.entries(GLOSSARY) as Array<[GlossaryKey, (typeof GLOSSARY)[GlossaryKey]]>;
    return entries
      .filter(
        ([k, entry]) =>
          k.toLowerCase().includes(q) ||
          entry.title.toLowerCase().includes(q) ||
          entry.plain.toLowerCase().includes(q),
      )
      .slice(0, 2);
  }, [q]);

  const flatResults = useMemo<FlatResult[]>(() => {
    const list: FlatResult[] = matchedFeatures.map((item) => ({
      kind: 'feature',
      id: item.id,
      label: item.label,
      subtitle: item.subtitle,
      section: item.section,
      action: item.action,
    }));
    for (const c of matchedCharts) {
      list.push({
        kind: 'chart',
        id: `chart-${c.id}`,
        label: c.displayName,
        subtitle: `${c.birthDate} · ${c.placeName}`,
        isActive: c.id === activeChartId,
        action: () => onSelectChart(c.id),
      });
    }
    return list;
  }, [matchedFeatures, matchedCharts, activeChartId, onSelectChart]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const runSelection = (item: FlatResult) => {
    item.action();
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (query) {
        setQuery('');
      } else {
        setOpen(false);
        inputRef.current?.blur();
      }
      return;
    }
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (flatResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev + 1) % flatResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev - 1 + flatResults.length) % flatResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatResults[highlightIdx] ?? flatResults[0];
      if (target) runSelection(target);
    }
  };

  const hasAny = flatResults.length > 0 || matchedGlossary.length > 0;

  return (
    <div ref={containerRef} className="relative w-44 sm:w-52 lg:w-64 shrink-0">
      <div
        className={`flex items-center gap-2 rounded-lg border px-2.5 h-9 bg-[var(--bg-subtle)] transition-colors ${
          open
            ? 'border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/30 bg-[var(--bg-surface)]'
            : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
        }`}
      >
        <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Find a feature…"
          aria-label="Search features and navigate"
          aria-expanded={open}
          aria-controls="header-feature-search-listbox"
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="hidden lg:inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text-muted)] shrink-0">
            Ctrl K
          </kbd>
        )}
      </div>

      {open && (
        <div
          id="header-feature-search-listbox"
          role="listbox"
          aria-label="Search results"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-h-[70vh] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl p-2 z-50 space-y-2"
        >
          {!hasAny && (
            <p className="py-6 px-3 text-center text-xs text-[var(--text-muted)]">
              No features matching “{query}”. Try “Ashtakavarga”, “Sarvatobhadra”, “Career”, or “Vastu”.
            </p>
          )}

          {matchedFeatures.length > 0 && (
            <div className="space-y-0.5">
              <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Compass className="w-3 h-3" aria-hidden="true" />
                {q ? 'Matching Features' : 'Quick Jump'}
              </div>
              {matchedFeatures.map((item, idx) => {
                const isHighlighted = idx === highlightIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onClick={() => runSelection(flatResults[idx])}
                    className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-[var(--accent-wash)] border border-[var(--accent-border)]'
                        : 'border border-transparent hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {item.label}
                        </span>
                        <span className="text-[9px] font-mono uppercase text-[var(--accent-primary)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded px-1 py-0.5 shrink-0">
                          {item.section}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                    <ArrowRight
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isHighlighted ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          )}

          {matchedCharts.length > 0 && (
            <div className="space-y-0.5 pt-1 border-t border-[var(--border-faint)]">
              <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <User className="w-3 h-3" aria-hidden="true" /> Charts
              </div>
              {matchedCharts.map((chart, cIdx) => {
                const flatIndex = matchedFeatures.length + cIdx;
                const isHighlighted = flatIndex === highlightIdx;
                const isActive = chart.id === activeChartId;
                return (
                  <button
                    key={chart.id}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setHighlightIdx(flatIndex)}
                    onClick={() => runSelection(flatResults[flatIndex])}
                    className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-[var(--accent-wash)] border border-[var(--accent-border)]'
                        : 'border border-transparent hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {chart.displayName}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                        {chart.birthDate} · {chart.placeName}
                      </div>
                    </div>
                    <span className="text-[10px] font-medium text-[var(--accent-primary)] shrink-0">
                      {isActive ? 'Active' : 'Switch'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {matchedGlossary.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-[var(--border-faint)]">
              <div className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <BookOpen className="w-3 h-3" aria-hidden="true" /> Glossary
              </div>
              {matchedGlossary.map(([key, entry]) => (
                <div
                  key={key}
                  className="px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
                >
                  <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {entry.title}
                  </div>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-snug mt-0.5">
                    {entry.plain}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="px-2.5 pt-1.5 border-t border-[var(--border-faint)] flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>↑↓ navigate · Enter open</span>
            <span>Esc close</span>
          </div>
        </div>
      )}
    </div>
  );
};
