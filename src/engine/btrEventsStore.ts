import type { BtrEventCategory, BtrLifeEvent, ChartProfilePlaintext } from '../shared/types.ts';
import { BTR_EVENT_SPECS, getDefaultBtrEventsForChart } from './btr.ts';

export const BTR_EVENTS_STORAGE_KEY = 'siddhanta_btr_events_v1';

const VALID_CATEGORIES = new Set<string>(Object.keys(BTR_EVENT_SPECS));

export interface BtrEventDraft {
  dateIso: string;
  label: string;
  category: BtrEventCategory;
  split: 'training' | 'holdout';
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1800 || y > 2150 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateBtrEventDraft(draft: BtrEventDraft): string | null {
  if (!isValidIsoDate(draft.dateIso)) {
    return 'Enter a valid event date (YYYY-MM-DD).';
  }
  if (!draft.label.trim()) {
    return 'Enter a milestone label for this life event.';
  }
  if (!VALID_CATEGORIES.has(draft.category)) {
    return 'Select a valid event domain category.';
  }
  if (draft.split !== 'training' && draft.split !== 'holdout') {
    return 'Split must be either Training or Holdout.';
  }
  return null;
}

export function sanitizeBtrEvent(
  raw: unknown,
  fallbackIndex = 0,
): BtrLifeEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const dateIso = typeof obj.dateIso === 'string' ? obj.dateIso.trim() : '';
  const category = typeof obj.category === 'string' ? obj.category : '';
  const split = obj.split === 'holdout' ? 'holdout' : obj.split === 'training' ? 'training' : null;
  if (!isValidIsoDate(dateIso) || !VALID_CATEGORIES.has(category) || !split) {
    return null;
  }
  const cat = category as BtrEventCategory;
  const rawLabel = typeof obj.label === 'string' ? obj.label.trim() : '';
  const label = (rawLabel || BTR_EVENT_SPECS[cat].label).slice(0, 60);
  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim().slice(0, 64)
      : `ev_saved_${fallbackIndex}_${dateIso}`;
  return {
    id,
    dateIso,
    label,
    category: cat,
    split,
  };
}

export function sanitizeBtrEventList(rawList: unknown): BtrLifeEvent[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const out: BtrLifeEvent[] = [];
  for (let i = 0; i < rawList.length && out.length < 40; i++) {
    const clean = sanitizeBtrEvent(rawList[i], i);
    if (!clean) continue;
    if (seen.has(clean.id)) {
      clean.id = `${clean.id}_${i}`;
    }
    seen.add(clean.id);
    out.push(clean);
  }
  return out;
}

export function sortBtrEventsChronologically(events: BtrLifeEvent[]): BtrLifeEvent[] {
  return [...events].sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}

export function updateBtrEventInList(
  events: BtrLifeEvent[],
  eventId: string,
  draft: BtrEventDraft,
): BtrLifeEvent[] {
  const cleanLabel = draft.label.trim().slice(0, 60);
  const updated = events.map((ev) =>
    ev.id === eventId
      ? {
          ...ev,
          dateIso: draft.dateIso.trim(),
          label: cleanLabel || BTR_EVENT_SPECS[draft.category].label,
          category: draft.category,
          split: draft.split,
        }
      : ev,
  );
  return sortBtrEventsChronologically(updated);
}

export function areBtrEventListsEqual(a: BtrLifeEvent[], b: BtrLifeEvent[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      a[i].dateIso !== b[i].dateIso ||
      a[i].label !== b[i].label ||
      a[i].category !== b[i].category ||
      a[i].split !== b[i].split
    ) {
      return false;
    }
  }
  return true;
}

export function parseBtrEventsMap(rawJson: string | null): Record<string, BtrLifeEvent[]> {
  if (!rawJson) return {};
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, BtrLifeEvent[]> = {};
    for (const [chartId, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (!chartId.trim()) continue;
      const cleanList = sanitizeBtrEventList(list);
      if (cleanList.length > 0) {
        out[chartId] = cleanList;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function resolveSavedBtrEvents(
  chart: Pick<ChartProfilePlaintext, 'id' | 'birthDate' | 'btrEvents'>,
  storedMap: Record<string, BtrLifeEvent[]>,
): { events: BtrLifeEvent[]; hasSavedCustomEvents: boolean } {
  const fromChart = sanitizeBtrEventList(chart.btrEvents);
  if (fromChart.length > 0) {
    return { events: fromChart, hasSavedCustomEvents: true };
  }
  const fromLocal = sanitizeBtrEventList(storedMap[chart.id]);
  if (fromLocal.length > 0) {
    return { events: fromLocal, hasSavedCustomEvents: true };
  }
  return {
    events: getDefaultBtrEventsForChart(chart.birthDate, chart.id),
    hasSavedCustomEvents: false,
  };
}
