import type { MouseEvent } from 'react';

/** True for an unmodified primary-button click (so modified clicks open a new tab). */
export function isPlainLeftClick(e: MouseEvent<HTMLElement>): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * SPA navigation for real `<a href="#/...">` anchors: plain clicks are
 * intercepted and routed through React state, while Ctrl/Cmd/Shift/middle
 * clicks keep the browser's native new-tab behaviour.
 */
export function interceptNavClick(e: MouseEvent<HTMLElement>, navigate: () => void): void {
  if (e.defaultPrevented || !isPlainLeftClick(e)) return;
  e.preventDefault();
  navigate();
}
