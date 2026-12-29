import type {
  EventSystemGateStatus,
  EventWindowMasterVerdict,
} from '../../shared/types';

export type WindowFilter = 'all' | 'peak' | 'strong' | 'friction' | 'prep';
export type WindowSort = 'chronological' | 'conviction';

export function formatShortDate(iso: string): string {
  const parts = iso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return iso;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${months[(parts[1] || 1) - 1] ?? 'Jan'} ${parts[2] || 1}, ${parts[0]}`;
}

export function verdictColorClasses(verdict: EventWindowMasterVerdict): {
  text: string;
  dot: string;
  bar: string;
  border: string;
} {
  switch (verdict) {
    case 'Peak Convergence':
      return {
        text: 'text-[#16A34A]',
        dot: 'bg-[#16A34A]',
        bar: 'bg-[#16A34A]/85 hover:bg-[#16A34A]',
        border: 'border-[#15803D]/60',
      };
    case 'Strong Window':
      return {
        text: 'text-[#6EE7B7]',
        dot: 'bg-[#6EE7B7]',
        bar: 'bg-[#6EE7B7]/80 hover:bg-[#6EE7B7]',
        border: 'border-[#6EE7B7]/45',
      };
    case 'Conditional / Friction':
      return {
        text: 'text-[var(--tone-warning)]',
        dot: 'bg-[var(--tone-warning)]',
        bar: 'bg-[var(--tone-warning)]/75 hover:bg-[var(--tone-warning)]',
        border: 'border-[var(--tone-warning-border)]',
      };
    default:
      return {
        text: 'text-[var(--text-muted)]',
        dot: 'bg-[var(--text-muted)]/60',
        bar: 'bg-[var(--border-subtle)] hover:bg-[var(--text-muted)]/50',
        border: 'border-[var(--border-subtle)]',
      };
  }
}

export function gateStatusColor(status: EventSystemGateStatus): { dot: string; text: string } {
  switch (status) {
    case 'Confirmed':
      return { dot: 'bg-[#16A34A]', text: 'text-[#16A34A]' };
    case 'Supportive':
      return { dot: 'bg-[#6EE7B7]', text: 'text-[#6EE7B7]' };
    case 'Mixed / Friction':
      return { dot: 'bg-[var(--tone-warning)]', text: 'text-[var(--tone-warning)]' };
    default:
      return { dot: 'bg-[var(--text-muted)]/50', text: 'text-[var(--text-muted)]' };
  }
}

/**
 * Colors timeline bars & heatmap cells strictly by numeric score threshold
 * so a 60+ or 72+ bar always matches the legend scale shown directly above it.
 */
export function scoreBandColorClasses(score: number): {
  bar: string;
  cell: string;
  label: 'Peak' | 'Strong' | 'Moderate' | 'Quiet';
} {
  if (score >= 72) {
    return {
      bar: 'bg-[#16A34A]/90 hover:bg-[#16A34A]',
      cell: 'bg-[#16A34A]/90 hover:bg-[#16A34A]',
      label: 'Peak',
    };
  }
  if (score >= 60) {
    return {
      bar: 'bg-[#6EE7B7]/85 hover:bg-[#6EE7B7]',
      cell: 'bg-[#6EE7B7]/85 hover:bg-[#6EE7B7]',
      label: 'Strong',
    };
  }
  if (score >= 45) {
    return {
      bar: 'bg-[var(--tone-warning)]/80 hover:bg-[var(--tone-warning)]',
      cell: 'bg-[var(--tone-warning)]/75 hover:bg-[var(--tone-warning)]',
      label: 'Moderate',
    };
  }
  return {
    bar: 'bg-[var(--border-subtle)] hover:bg-[var(--text-muted)]/50',
    cell: 'bg-[var(--border-subtle)]/75 hover:bg-[var(--text-muted)]/50',
    label: 'Quiet',
  };
}
