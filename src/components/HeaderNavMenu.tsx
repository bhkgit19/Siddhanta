import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Menu } from 'lucide-react';
import type { MainDestination } from './TodayDashboard';
import { DEFAULT_ROUTE, formatRouteHash } from '../utils/urlRouting';
import { interceptNavClick } from '../utils/anchorNav';

export interface HeaderNavItem {
  id: MainDestination;
  label: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  subtitle?: string;
}

export const NAV_SUBTITLES: Record<MainDestination, string> = {
  today: 'Daily brief & quick overview',
  chart: 'Charts, Vargas, Analysis & Ashtakavarga',
  readings: 'Life Guide, Master Verdict, Scanner, Tajika & Remedies',
  dashas: 'Vimshottari, Yogini, BPHS & transits',
  jaimini: 'Chara Karakas, Arudhas & Dashas',
  kp: 'KP Milestones & Sub-Lords / Sub-Subs',
  bhrigu_nadi: 'Bhrigu Bindu, BNN, Jupiter, BSP & D-150',
  chakras: '9×9 Sarvatobhadra, Sudarshana & 4 more',
  prashna: 'KP Horary question reading (1–249 / 1–2193)',
  vastu: 'Directional energy & 32-pada floor plan',
  btr: 'Birth-time rectification & backtest lab',
  tools: 'Muhurta, Lal Kitab, Ancillary, Sensitivity & Journal',
};

/** Menu destinations grouped so the 12-destination list scans in three clear bands. */
const NAV_MENU_GROUPS: Array<{
  id: string;
  label: string;
  ids: MainDestination[];
}> = [
  {
    id: 'core',
    label: 'Core',
    ids: ['today', 'chart', 'readings', 'dashas'],
  },
  {
    id: 'predictive',
    label: 'Predictive systems',
    ids: ['jaimini', 'kp', 'bhrigu_nadi', 'chakras', 'prashna', 'vastu'],
  },
  {
    id: 'reference',
    label: 'Reference & Tools',
    ids: ['btr', 'tools'],
  },
];

interface HeaderNavMenuProps {
  items: HeaderNavItem[];
  activeDestination: MainDestination;
  onSelect: (dest: MainDestination) => void;
  /** Optional href builder (so the active chart id is preserved in new-tab links). */
  getHref?: (dest: MainDestination) => string;
}

export const HeaderNavMenu: React.FC<HeaderNavMenuProps> = ({
  items,
  activeDestination,
  onSelect,
  getHref,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const activeItem = items.find((i) => i.id === activeDestination) ?? items[0];

  const groupedItems = NAV_MENU_GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => group.ids.includes(item.id)),
  }));
  const knownIds = new Set(NAV_MENU_GROUPS.flatMap((g) => g.ids));
  const ungrouped = items.filter((item) => !knownIds.has(item.id));
  if (ungrouped.length > 0) {
    groupedItems.push({ id: 'other', label: 'More', ids: [], items: ungrouped });
  }
  const visibleGroups = groupedItems.filter((group) => group.items.length > 0);
  const flatItems = visibleGroups.flatMap((group) => group.items);
  const idxById = new Map(flatItems.map((item, idx) => [item.id, idx]));

  const focusItemAt = (idx: number) => {
    const count = flatItems.length;
    if (count === 0) return;
    const next = ((idx % count) + count) % count;
    itemRefs.current[next]?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selectItem = (item: HeaderNavItem) => {
    setOpen(false);
    onSelect(item.id);
    // Keep keyboard users anchored to the trigger after the menu closes.
    window.requestAnimationFrame(() => buttonRef.current?.focus());
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const count = flatItems.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusItemAt(idx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusItemAt(idx - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusItemAt(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusItemAt(count - 1);
    } else if (e.key === 'Tab') {
      // Contain focus inside the menu instead of letting Tab escape to the page.
      e.preventDefault();
      focusItemAt(e.shiftKey ? idx - 1 : idx + 1);
    }
  };

  const hrefFor = (dest: MainDestination): string =>
    getHref ? getHref(dest) : formatRouteHash({ ...DEFAULT_ROUTE, destination: dest });

  return (
    <div ref={containerRef} className="relative lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="primary-nav-menu"
        aria-label={
          open
            ? `Navigation menu expanded — current page: ${activeItem?.label ?? 'Menu'}. Use arrow keys or Tab to browse, Escape to close.`
            : `Navigation menu — current page: ${activeItem?.label ?? 'Menu'}`
        }
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              window.requestAnimationFrame(() => {
                const activeIdx = idxById.get(activeDestination) ?? 0;
                focusItemAt(activeIdx);
              });
            }
            return next;
          });
        }}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px] sm:min-h-[38px] ${
          open
            ? 'bg-[var(--accent-wash)] border-[var(--accent-border)] text-[var(--text-primary)]'
            : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
        }`}
      >
        <Menu className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden={true} />
        {/* Below sm the trigger shows the current destination instead of the word "Menu" */}
        <span className="sm:hidden max-w-[96px] truncate text-[var(--text-primary)]">
          {activeItem?.label ?? 'Menu'}
        </span>
        <span className="hidden sm:inline">Menu</span>
        <span className="hidden sm:inline-block text-[11px] font-normal text-[var(--text-muted)] border-l border-[var(--border-subtle)] pl-2">
          {activeItem?.label}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden={true}
        />
      </button>

      {open && (
        <div
          id="primary-nav-menu"
          role="menu"
          aria-label="Primary navigation menu"
          className="absolute left-0 mt-2 w-72 max-h-[80dvh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-1.5 z-50"
        >
          {visibleGroups.map((group) => (
            <div
              key={group.id}
              role="group"
              aria-labelledby={`nav-group-${group.id}`}
              className="py-1 first:pt-0 last:pb-0 [&+&]:border-t [&+&]:border-[var(--border-faint)]"
            >
              <div
                id={`nav-group-${group.id}`}
                role="presentation"
                className="px-3 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                {group.label}
              </div>
              {group.items.map((item) => {
                const idx = idxById.get(item.id) ?? 0;
                const active = item.id === activeDestination;
                const ItemIcon = item.Icon;
                return (
                  <a
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    href={hrefFor(item.id)}
                    role="menuitem"
                    tabIndex={idx === 0 ? 0 : -1}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) =>
                      interceptNavClick(e, () => {
                        selectItem(item);
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Spacebar') {
                        e.preventDefault();
                        selectItem(item);
                        return;
                      }
                      handleMenuKeyDown(e, idx);
                    }}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer outline-none no-underline focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                      active
                        ? 'bg-[var(--accent-wash)] text-[var(--text-primary)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <ItemIcon className="w-4 h-4" aria-hidden={true} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-tight truncate">
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)] leading-snug truncate mt-0.5">
                        {item.subtitle ?? NAV_SUBTITLES[item.id]}
                      </span>
                    </span>
                    {active && (
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0"
                        aria-hidden={true}
                      />
                    )}
                  </a>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
