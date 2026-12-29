export interface RecentRouteEntry {
  hash: string;
  label: string;
  subtitle: string;
  section: string;
  visitedAt: number;
}

export const RECENT_ROUTES_KEY = 'siddhanta_recent_routes_v1';
const MAX_RECENTS = 6;

export function loadRecentRoutes(): RecentRouteEntry[] {
  try {
    const raw = window.localStorage.getItem(RECENT_ROUTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (e): e is RecentRouteEntry =>
          Boolean(e) &&
          typeof e === 'object' &&
          typeof e.hash === 'string' &&
          e.hash.startsWith('#/') &&
          typeof e.label === 'string' &&
          typeof e.subtitle === 'string' &&
          typeof e.section === 'string' &&
          typeof e.visitedAt === 'number',
      )
      .slice(0, MAX_RECENTS);
  } catch {
    return [];
  }
}

export function saveRecentRoutes(entries: RecentRouteEntry[]): void {
  try {
    window.localStorage.setItem(RECENT_ROUTES_KEY, JSON.stringify(entries.slice(0, MAX_RECENTS)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function recordRecentRoute(entry: Omit<RecentRouteEntry, 'visitedAt'>): RecentRouteEntry[] {
  const existing = loadRecentRoutes();
  const next: RecentRouteEntry[] = [
    { ...entry, visitedAt: Date.now() },
    ...existing.filter((e) => e.hash !== entry.hash),
  ].slice(0, MAX_RECENTS);
  saveRecentRoutes(next);
  return next;
}

export function matchesRecentRoute(entry: RecentRouteEntry, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const haystack = `${entry.label} ${entry.subtitle} ${entry.section} ${entry.hash}`.toLowerCase();
  return q
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => haystack.includes(token));
}
