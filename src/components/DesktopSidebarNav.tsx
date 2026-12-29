import React from 'react';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { MainDestination } from './TodayDashboard';
import type { HeaderNavItem } from './HeaderNavMenu';
import { interceptNavClick } from '../utils/anchorNav';

const SIDEBAR_GROUPS: Array<{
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
    id: 'systems',
    label: 'Systems',
    ids: ['jaimini', 'kp', 'bhrigu_nadi', 'chakras'],
  },
  {
    id: 'tools',
    label: 'Practical Tools',
    ids: ['prashna', 'vastu', 'btr', 'tools'],
  },
];

interface DesktopSidebarNavProps {
  items: HeaderNavItem[];
  activeDestination: MainDestination;
  collapsed: boolean;
  onToggleCollapse: () => void;
  recentDestinations?: MainDestination[];
  getHref: (dest: MainDestination) => string;
  onSelect: (dest: MainDestination) => void;
}

export const DesktopSidebarNav: React.FC<DesktopSidebarNavProps> = ({
  items,
  activeDestination,
  collapsed,
  onToggleCollapse,
  recentDestinations = [],
  getHref,
  onSelect,
}) => {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const recentItems = recentDestinations
    .filter((id) => id !== activeDestination && itemById.has(id))
    .slice(0, 3)
    .map((id) => itemById.get(id)!);

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className={`hidden lg:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 sticky top-16 h-[calc(100dvh-4rem)] transition-[width] duration-200 ease-out select-none print:hidden ${
        collapsed ? 'w-[68px]' : 'w-[228px]'
      }`}
    >
      {/* Top Collapse Toggle */}
      <div
        className={`flex items-center px-3 pt-3 pb-2 border-b border-[var(--border-faint)] ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            Navigation
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar navigation' : 'Collapse sidebar navigation'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" aria-hidden={true} />
          ) : (
            <ChevronLeft className="w-4 h-4" aria-hidden={true} />
          )}
        </button>
      </div>

      {/* Grouped Navigation Bands */}
      <nav aria-label="Sidebar destinations" className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        {SIDEBAR_GROUPS.map((group) => {
          const groupItems = group.ids
            .map((id) => itemById.get(id))
            .filter((i): i is HeaderNavItem => Boolean(i));
          if (groupItems.length === 0) return null;

          return (
            <div key={group.id} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                  {group.label}
                </div>
              )}
              {groupItems.map((item) => {
                const active = item.id === activeDestination;
                const Icon = item.Icon;
                const displayLabel = item.id === 'prashna' ? 'KP Horary' : item.label;
                return (
                  <a
                    key={item.id}
                    href={getHref(item.id)}
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? displayLabel : undefined}
                    title={collapsed ? displayLabel : undefined}
                    onClick={(e) => interceptNavClick(e, () => onSelect(item.id))}
                    className={`group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium no-underline transition-colors ${
                      collapsed ? 'justify-center px-0' : ''
                    } ${
                      active
                        ? 'bg-[var(--accent-wash)] text-[var(--text-primary)] border border-[var(--accent-border)] font-semibold'
                        : 'text-[var(--text-muted)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        active
                          ? 'text-[var(--accent-primary)]'
                          : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                      }`}
                      aria-hidden={true}
                    />
                    {!collapsed && <span className="truncate">{displayLabel}</span>}
                  </a>
                );
              })}
            </div>
          );
        })}

        {/* Recent Pages Quick Jump (Expanded mode only) */}
        {!collapsed && recentItems.length > 0 && (
          <div className="pt-3 mt-3 border-t border-[var(--border-faint)] space-y-1">
            <div className="flex items-center gap-1.5 px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              <Clock className="w-3 h-3" aria-hidden={true} />
              Recent
            </div>
            {recentItems.map((item) => (
              <a
                key={`recent-${item.id}`}
                href={getHref(item.id)}
                onClick={(e) => interceptNavClick(e, () => onSelect(item.id))}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] no-underline transition-colors truncate"
              >
                <span className="w-1 h-1 rounded-full bg-[var(--accent-primary)] shrink-0 opacity-70" />
                <span className="truncate">{item.id === 'prashna' ? 'KP Horary' : item.label}</span>
              </a>
            ))}
          </div>
        )}
      </nav>
    </aside>
  );
};
