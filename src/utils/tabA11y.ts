import type { KeyboardEvent } from 'react';

/**
 * ARIA tabs keyboard interaction: Left/Right arrows move between tabs
 * (wrapping), Home/End jump to first/last, and focus follows activation.
 * Attach to the element with `role="tablist"` and give each tab
 * `role="tab"`, `aria-selected`, `tabIndex`, `id` and `aria-controls`.
 */
export function handleRovingTabKeyDown(e: KeyboardEvent<HTMLElement>): void {
  const key = e.key;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') return;
  const tablist = e.currentTarget;
  const tabs = Array.from(tablist.querySelectorAll<HTMLElement>('[role="tab"]')).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true',
  );
  if (tabs.length === 0) return;

  let idx = tabs.indexOf(document.activeElement as HTMLElement);
  if (idx < 0) idx = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  if (idx < 0) idx = 0;

  let nextIdx = idx;
  if (key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
  else if (key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
  else if (key === 'Home') nextIdx = 0;
  else nextIdx = tabs.length - 1;

  e.preventDefault();
  const next = tabs[nextIdx];
  next.focus();
  // Activate the focused tab (automatic activation pattern).
  next.click();
}

export function tabDomId(prefix: string, id: string): string {
  return `${prefix}-tab-${id}`;
}

export function tabPanelDomId(prefix: string, id: string): string {
  return `${prefix}-panel-${id}`;
}
