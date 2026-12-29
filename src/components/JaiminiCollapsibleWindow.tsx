import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface JaiminiCollapsibleWindowProps {
  title: string;
  subtitle?: string;
  summaryBadge?: string;
  badgeTone?: 'neutral' | 'positive' | 'warning' | 'accent';
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  className?: string;
  headerRight?: React.ReactNode;
}

const BADGE_CLASSES: Record<NonNullable<JaiminiCollapsibleWindowProps['badgeTone']>, string> = {
  neutral: 'text-[var(--text-muted)]',
  positive: 'text-[#4ADE80]',
  warning: 'text-[#F59E0B]',
  accent: 'text-[var(--accent-primary)]',
};

export const JaiminiCollapsibleWindow: React.FC<JaiminiCollapsibleWindowProps> = ({
  title,
  subtitle,
  summaryBadge,
  badgeTone = 'neutral',
  isOpen,
  onToggle,
  children,
  className = '',
  headerRight,
}) => {
  return (
    <section className={`bg-[var(--bg-surface)] border border-[var(--border-subtle)] ${className}`}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="flex-1 min-w-0 flex items-start sm:items-center justify-between gap-3 text-left group"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            {isOpen ? (
              <ChevronDown
                className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
            ) : (
              <ChevronRight
                className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0 mt-0.5 sm:mt-0"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors leading-snug">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {summaryBadge && (
            <span
              className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${BADGE_CLASSES[badgeTone]}`}
            >
              {summaryBadge}
            </span>
          )}
        </button>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>

      {isOpen && (
        <div className="px-4 pb-4 pt-3 sm:px-5 sm:pb-5 border-t border-[var(--border-faint)]">
          {children}
        </div>
      )}
    </section>
  );
};
