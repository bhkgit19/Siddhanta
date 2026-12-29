import type {
  BacktestCohortCase,
  ChartProfilePlaintext,
  ResearchRuleDomain,
} from '../shared/types.ts';

export const BACKTEST_COHORT_STORAGE_KEY = 'siddhanta_backtest_cohort_v1';
export const BACKTEST_ENABLED_STORAGE_KEY = 'siddhanta_backtest_cohort_enabled_v1';
export const BACKTEST_COHORTS_BY_CHART_STORAGE_KEY = 'siddhanta_backtest_cohorts_by_chart_v1';

const MAX_COHORT_CASES = 40;

const VALID_DOMAINS = new Set<ResearchRuleDomain>([
  'career_promotion',
  'marriage_partnership',
  'wealth_finance',
  'property_home',
  'foreign_travel',
  'education_exams',
  'children_progeny',
  'health_wellbeing',
]);

export interface CohortCaseFormDraft {
  label: string;
  birthDate: string;
  birthTime: string;
  placeName: string;
  latitude: string | number;
  longitude: string | number;
  cohort: 'positive' | 'negative_control';
  domain: ResearchRuleDomain;
  notes: string;
}

export interface SavedChartCohortRecord {
  cases: BacktestCohortCase[];
  enabledIds: string[];
}

export type CohortValidationResult =
  | { ok: true; value: BacktestCohortCase }
  | { ok: false; error: string };

function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

function normalizeBirthTime(raw: string): string | null {
  const trimmed = raw.trim();
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = match[3] !== undefined ? Number(match[3]) : 0;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) return null;
  return `${match[1]}:${match[2]}:${String(ss).padStart(2, '0')}`;
}

export function validateCohortCaseDraft(
  draft: CohortCaseFormDraft,
  id: string,
): CohortValidationResult {
  const label = draft.label.trim().slice(0, 80);
  if (!label) {
    return { ok: false, error: 'Enter a chart label (for example, "Case 01 — Promotion 2018").' };
  }

  const birthDate = draft.birthDate.trim();
  if (!isValidIsoDate(birthDate)) {
    return { ok: false, error: 'Birth date must be a valid YYYY-MM-DD calendar date.' };
  }

  const birthTime = normalizeBirthTime(draft.birthTime);
  if (!birthTime) {
    return { ok: false, error: 'Birth time must be valid 24-hour HH:mm or HH:mm:ss.' };
  }

  const latitude = Number(draft.latitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { ok: false, error: 'Latitude must be a number between -90 and 90.' };
  }

  const longitude = Number(draft.longitude);
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, error: 'Longitude must be a number between -180 and 180.' };
  }

  const cohort: 'positive' | 'negative_control' =
    draft.cohort === 'negative_control' ? 'negative_control' : 'positive';
  const domain: ResearchRuleDomain = VALID_DOMAINS.has(draft.domain)
    ? draft.domain
    : 'career_promotion';
  const placeName = draft.placeName.trim().slice(0, 100) || 'Custom Coordinates';
  const notes = draft.notes.trim().slice(0, 160);

  return {
    ok: true,
    value: {
      id,
      label,
      birthDate,
      birthTime,
      placeName,
      latitude: Number(latitude.toFixed(4)),
      longitude: Number(longitude.toFixed(4)),
      cohort,
      domain,
      notes,
      isBuiltIn: false,
    },
  };
}

export function sanitizeCohortCaseList(rawList: unknown): BacktestCohortCase[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const valid: BacktestCohortCase[] = [];
  for (let i = 0; i < rawList.length && valid.length < MAX_COHORT_CASES; i += 1) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : '';
    if (!rawId) continue;
    const id = seen.has(rawId) ? `${rawId}_${i}` : rawId;
    const check = validateCohortCaseDraft(
      {
        label: typeof obj.label === 'string' ? obj.label : '',
        birthDate: typeof obj.birthDate === 'string' ? obj.birthDate : '',
        birthTime: typeof obj.birthTime === 'string' ? obj.birthTime : '',
        placeName: typeof obj.placeName === 'string' ? obj.placeName : '',
        latitude: Number(obj.latitude),
        longitude: Number(obj.longitude),
        cohort: obj.cohort === 'negative_control' ? 'negative_control' : 'positive',
        domain: (obj.domain as ResearchRuleDomain) ?? 'career_promotion',
        notes: typeof obj.notes === 'string' ? obj.notes : '',
      },
      id,
    );
    if (check.ok) {
      seen.add(id);
      valid.push({
        ...check.value,
        isBuiltIn: Boolean(obj.isBuiltIn),
      });
    }
  }
  return valid;
}

export function sanitizeEnabledIdsForCases(
  rawEnabled: unknown,
  cases: BacktestCohortCase[],
): string[] {
  const validIds = new Set(cases.map((c) => c.id));
  if (!Array.isArray(rawEnabled)) {
    return cases.map((c) => c.id);
  }
  return Array.from(
    new Set(rawEnabled.filter((id): id is string => typeof id === 'string' && validIds.has(id))),
  );
}

export function updateCohortCaseInList(
  cases: BacktestCohortCase[],
  id: string,
  updated: BacktestCohortCase,
): BacktestCohortCase[] {
  return cases.map((item) => (item.id === id ? { ...updated, id } : item));
}

export function deleteCohortCaseFromList(
  cases: BacktestCohortCase[],
  id: string,
): BacktestCohortCase[] {
  return cases.filter((item) => item.id !== id);
}

export function deleteCohortGroupFromList(
  cases: BacktestCohortCase[],
  cohort: 'positive' | 'negative_control',
): BacktestCohortCase[] {
  return cases.filter((item) => item.cohort !== cohort);
}

export function parseSavedCohortCases(
  rawJson: string | null,
  fallback: BacktestCohortCase[],
): BacktestCohortCase[] {
  if (rawJson === null) return fallback;
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return fallback;
    return sanitizeCohortCaseList(parsed);
  } catch {
    return fallback;
  }
}

export function parseSavedEnabledIds(
  rawJson: string | null,
  cases: BacktestCohortCase[],
): Set<string> {
  const validIds = new Set(cases.map((c) => c.id));
  if (rawJson === null) return validIds;
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return validIds;
    return new Set(sanitizeEnabledIdsForCases(parsed, cases));
  } catch {
    return validIds;
  }
}

export function parseCohortsByChartMap(
  rawJson: string | null,
): Record<string, SavedChartCohortRecord> {
  if (!rawJson) return {};
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, SavedChartCohortRecord> = {};
    for (const [chartId, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!chartId.trim() || !entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      if (!Array.isArray(rec.cases)) continue;
      const cleanCases = sanitizeCohortCaseList(rec.cases);
      const cleanEnabledIds = sanitizeEnabledIdsForCases(rec.enabledIds, cleanCases);
      out[chartId] = {
        cases: cleanCases,
        enabledIds: cleanEnabledIds,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function resolveSavedCohortForChart(
  chart: Pick<ChartProfilePlaintext, 'id' | 'backtestCohort' | 'backtestEnabledCaseIds'>,
  storedMap: Record<string, SavedChartCohortRecord>,
  fallbackCases: BacktestCohortCase[],
): {
  cases: BacktestCohortCase[];
  enabledIds: string[];
  hasSavedCustomCohort: boolean;
} {
  if (Array.isArray(chart.backtestCohort)) {
    const cleanCases = sanitizeCohortCaseList(chart.backtestCohort);
    const cleanEnabled = sanitizeEnabledIdsForCases(chart.backtestEnabledCaseIds, cleanCases);
    return {
      cases: cleanCases,
      enabledIds: cleanEnabled,
      hasSavedCustomCohort: true,
    };
  }
  if (Object.prototype.hasOwnProperty.call(storedMap, chart.id)) {
    const rec = storedMap[chart.id];
    const cleanCases = sanitizeCohortCaseList(rec.cases);
    const cleanEnabled = sanitizeEnabledIdsForCases(rec.enabledIds, cleanCases);
    return {
      cases: cleanCases,
      enabledIds: cleanEnabled,
      hasSavedCustomCohort: true,
    };
  }
  return {
    cases: fallbackCases,
    enabledIds: fallbackCases.map((c) => c.id),
    hasSavedCustomCohort: false,
  };
}

export function areCohortStatesEqual(
  casesA: BacktestCohortCase[],
  enabledA: Set<string>,
  casesB: BacktestCohortCase[],
  enabledB: string[],
): boolean {
  if (casesA.length !== casesB.length) return false;
  if (enabledA.size !== enabledB.length) return false;
  for (const id of enabledB) {
    if (!enabledA.has(id)) return false;
  }
  for (let i = 0; i < casesA.length; i += 1) {
    const a = casesA[i];
    const b = casesB[i];
    if (
      a.id !== b.id ||
      a.label !== b.label ||
      a.birthDate !== b.birthDate ||
      a.birthTime !== b.birthTime ||
      a.placeName !== b.placeName ||
      a.latitude !== b.latitude ||
      a.longitude !== b.longitude ||
      a.cohort !== b.cohort ||
      a.domain !== b.domain ||
      a.notes !== b.notes
    ) {
      return false;
    }
  }
  return true;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export interface CohortCsvImportResult {
  cases: BacktestCohortCase[];
  errors: string[];
}

/**
 * Parses a CSV file of real dated cohort charts into validated `BacktestCohortCase[]`.
 * Required headers (case-insensitive): `label,birthDate,birthTime,latitude,longitude`.
 * Optional headers: `cohort` (`positive` | `negative_control`), `split` (`discovery` | `holdout`),
 * `domain`, `placeName`, `notes`.
 */
export function parseCohortCsv(
  csvText: string,
  idPrefix: string = 'csv',
): CohortCsvImportResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      cases: [],
      errors: ['CSV must include a header row and at least one data row.'],
    };
  }

  const rawHeaders = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const colIdx = (names: string[]): number =>
    rawHeaders.findIndex((h) => names.includes(h));

  const iLabel = colIdx(['label', 'name', 'chart']);
  const iDate = colIdx(['birthdate', 'date', 'dob']);
  const iTime = colIdx(['birthtime', 'time', 'tob']);
  const iLat = colIdx(['latitude', 'lat']);
  const iLon = colIdx(['longitude', 'lon', 'lng']);
  const iCohort = colIdx(['cohort', 'group', 'outcome']);
  const iSplit = colIdx(['split', 'fold']);
  const iDomain = colIdx(['domain', 'category']);
  const iPlace = colIdx(['placename', 'place', 'city']);
  const iNotes = colIdx(['notes', 'source', 'citation']);

  if (iLabel < 0 || iDate < 0 || iTime < 0 || iLat < 0 || iLon < 0) {
    return {
      cases: [],
      errors: [
        'Missing required CSV columns: label, birthDate, birthTime, latitude, longitude.',
      ],
    };
  }

  const cases: BacktestCohortCase[] = [];
  const errors: string[] = [];

  for (let row = 1; row < lines.length && cases.length < MAX_COHORT_CASES; row += 1) {
    const cells = splitCsvLine(lines[row]);
    const rawCohort = iCohort >= 0 ? (cells[iCohort] ?? '').toLowerCase() : 'positive';
    const cohort: 'positive' | 'negative_control' =
      rawCohort.includes('neg') || rawCohort.includes('ctrl') || rawCohort.includes('control')
        ? 'negative_control'
        : 'positive';
    const rawSplit = iSplit >= 0 ? (cells[iSplit] ?? '').toLowerCase() : 'discovery';
    const split: 'discovery' | 'holdout' = rawSplit.includes('hold') ? 'holdout' : 'discovery';
    const rawDomain = (iDomain >= 0 ? cells[iDomain] : 'career_promotion') as ResearchRuleDomain;

    const draft: CohortCaseFormDraft = {
      label: cells[iLabel] ?? '',
      birthDate: cells[iDate] ?? '',
      birthTime: cells[iTime] ?? '',
      placeName: iPlace >= 0 ? (cells[iPlace] ?? '') : '',
      latitude: cells[iLat] ?? '',
      longitude: cells[iLon] ?? '',
      cohort,
      domain: rawDomain,
      notes: iNotes >= 0 ? (cells[iNotes] ?? '') : '',
    };

    const validated = validateCohortCaseDraft(draft, `${idPrefix}_${Date.now()}_${row}`);
    if (!validated.ok) {
      errors.push(`Row ${row + 1}: ${validated.error}`);
      continue;
    }
    cases.push({ ...validated.value, split, isBuiltIn: false });
  }

  return { cases, errors };
}
