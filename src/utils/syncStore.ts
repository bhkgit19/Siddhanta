import type {
  CalculationConfig,
  ChartProfilePlaintext,
  JournalEntryPlaintext,
  OutcomeGrade,
  PredictionStatus,
} from '../shared/types';

export const PENDING_CLOUD_WRITES_KEY = 'siddhanta_pending_cloud_writes_v1';
export const LAST_ACTIVE_CHART_KEY = 'siddhanta_last_active_chart_id_v1';
export const CHART_TAB_PREFS_KEY = 'siddhanta_chart_tabs_v1';
export const ONBOARDING_DISMISSED_KEY = 'siddhanta_onboarding_dismissed_v1';

export type PendingCloudWrite =
  | {
      id: string;
      kind: 'upsert_chart';
      queuedAtIso: string;
      chart: ChartProfilePlaintext;
    }
  | {
      id: string;
      kind: 'delete_chart';
      queuedAtIso: string;
      chartId: string;
    }
  | {
      id: string;
      kind: 'create_journal';
      queuedAtIso: string;
      entry: JournalEntryPlaintext;
    }
  | {
      id: string;
      kind: 'resolve_journal';
      queuedAtIso: string;
      entryId: string;
      status: Exclude<PredictionStatus, 'pending'>;
      outcomeGrade?: OutcomeGrade;
      gradedBlind?: boolean;
      actualEventDate?: string;
      outcomeNotes: string;
    }
  | {
      id: string;
      kind: 'update_journal';
      queuedAtIso: string;
      entry: JournalEntryPlaintext;
    }
  | {
      id: string;
      kind: 'delete_journal';
      queuedAtIso: string;
      entryId: string;
    };

export interface PerChartTabPref {
  destination:
    | 'today'
    | 'chart'
    | 'readings'
    | 'dashas'
    | 'jaimini'
    | 'kp'
    | 'bhrigu_nadi'
    | 'chakras'
    | 'prashna'
    | 'vastu'
    | 'btr'
    | 'tools';
  readingsSubTab:
    | 'life_guide'
    | 'master_verdict'
    | 'kp_milestones'
    | 'scanner'
    | 'tajika'
    | 'tithi_pravesh'
    | 'synthesis';
  toolsSubTab:
    | 'muhurta'
    | 'lal_kitab'
    | 'ancillary'
    | 'sensitivity'
    | 'journal'
    | 'roadmap';
  /** Per-destination sub-tab memory (restored when switching charts or reloading). */
  chartSubTab?: 'charts' | 'analysis' | 'ashtakavarga';
  analysisSubTab?: 'ashtakavarga' | 'shadbala' | 'yogas' | 'compatibility' | 'daily';
  avInnerTab?: 'overview' | 'houses_planets' | 'tables' | 'deep' | 'diagnostics';
  kpSubTab?: 'milestones' | 'sub_subs';
  bhriguNadiSubTab?: 'overview' | 'transits' | 'trines' | 'progression' | 'bsp_nadi';
  dashasTab?: 'overview' | 'bphs-transits' | 'kp' | 'timeline';
  jaiminiSubTab?: 'predictions' | 'foundations' | 'argala' | 'dashas';
  chakraSubTab?: 'sbc' | 'sudarshana' | 'kota' | 'sanghatta' | 'kurma' | 'kalanala';
}

const TAB_PREF_DESTINATIONS = new Set<PerChartTabPref['destination']>([
  'today',
  'chart',
  'readings',
  'dashas',
  'jaimini',
  'kp',
  'bhrigu_nadi',
  'chakras',
  'prashna',
  'vastu',
  'btr',
  'tools',
]);

const TAB_PREF_READINGS = new Set<PerChartTabPref['readingsSubTab']>([
  'life_guide',
  'master_verdict',
  'kp_milestones',
  'scanner',
  'tajika',
  'tithi_pravesh',
  'synthesis',
]);

const TAB_PREF_TOOLS = new Set<PerChartTabPref['toolsSubTab']>([
  'muhurta',
  'lal_kitab',
  'ancillary',
  'sensitivity',
  'journal',
  'roadmap',
]);

/**
 * Legacy tool sub-tabs that used to live under `destination: 'tools'` before those
 * features were promoted to first-class destinations. Older saved chart preferences
 * are migrated so restorable tabs never reopen a dead route.
 */
const LEGACY_TOOLS_PREF_MIGRATION: Record<
  string,
  {
    destination: PerChartTabPref['destination'];
    readingsSubTab?: PerChartTabPref['readingsSubTab'];
  }
> = {
  analysis: { destination: 'chart' },
  tajika: { destination: 'readings', readingsSubTab: 'tajika' },
  tithi_pravesh: { destination: 'readings', readingsSubTab: 'tithi_pravesh' },
  chakras: { destination: 'chakras' },
  vastu: { destination: 'vastu' },
  research: { destination: 'btr' },
  systems: { destination: 'tools' },
};

export function normalizeChartTabPref(raw: unknown): PerChartTabPref | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  let destination: PerChartTabPref['destination'] =
    typeof candidate.destination === 'string' &&
    TAB_PREF_DESTINATIONS.has(candidate.destination as PerChartTabPref['destination'])
      ? (candidate.destination as PerChartTabPref['destination'])
      : 'today';
  let readingsSubTab: PerChartTabPref['readingsSubTab'] =
    typeof candidate.readingsSubTab === 'string' &&
    TAB_PREF_READINGS.has(candidate.readingsSubTab as PerChartTabPref['readingsSubTab'])
      ? (candidate.readingsSubTab as PerChartTabPref['readingsSubTab'])
      : 'life_guide';
  const rawTools = typeof candidate.toolsSubTab === 'string' ? candidate.toolsSubTab : 'muhurta';
  let toolsSubTab = rawTools as PerChartTabPref['toolsSubTab'];

  if (destination === 'tools' && rawTools in LEGACY_TOOLS_PREF_MIGRATION) {
    const migration = LEGACY_TOOLS_PREF_MIGRATION[rawTools];
    destination = migration.destination;
    if (migration.readingsSubTab) readingsSubTab = migration.readingsSubTab;
    toolsSubTab = 'muhurta';
  }
  if (!TAB_PREF_TOOLS.has(toolsSubTab)) toolsSubTab = 'muhurta';

  const clean: PerChartTabPref = { destination, readingsSubTab, toolsSubTab };
  const optionalKeys: Array<{
    key: keyof PerChartTabPref & string;
    allowed: Set<string>;
  }> = [
    { key: 'chartSubTab', allowed: new Set(['charts', 'analysis', 'ashtakavarga']) },
    { key: 'analysisSubTab', allowed: new Set(['ashtakavarga', 'shadbala', 'yogas', 'compatibility', 'daily']) },
    { key: 'avInnerTab', allowed: new Set(['overview', 'houses_planets', 'tables', 'deep', 'diagnostics']) },
    { key: 'kpSubTab', allowed: new Set(['milestones', 'sub_subs']) },
    { key: 'bhriguNadiSubTab', allowed: new Set(['overview', 'transits', 'trines', 'progression', 'bsp_nadi']) },
    { key: 'dashasTab', allowed: new Set(['overview', 'bphs-transits', 'kp', 'timeline']) },
    { key: 'jaiminiSubTab', allowed: new Set(['predictions', 'foundations', 'argala', 'dashas']) },
    { key: 'chakraSubTab', allowed: new Set(['sbc', 'sudarshana', 'kota', 'sanghatta', 'kurma', 'kalanala']) },
  ];
  for (const { key, allowed } of optionalKeys) {
    const value = candidate[key];
    if (typeof value === 'string' && allowed.has(value)) {
      (clean as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return clean;
}

function isoTimeMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Non-destructive merge of local and cloud charts keyed by id.
 * - Never discards non-empty local charts when cloud returns empty.
 * - Keeps the newer updatedAtIso copy when both exist.
 * - Returns both the merged list and local-only/newer-local charts that should be uploaded to cloud.
 */
export function mergeChartsById(
  localCharts: ChartProfilePlaintext[],
  cloudCharts: ChartProfilePlaintext[],
): {
  merged: ChartProfilePlaintext[];
  toUploadToCloud: ChartProfilePlaintext[];
} {
  const byId = new Map<string, ChartProfilePlaintext>();
  const toUploadToCloud: ChartProfilePlaintext[] = [];

  for (const c of cloudCharts) {
    byId.set(c.id, c);
  }

  for (const local of localCharts) {
    const cloud = byId.get(local.id);
    if (!cloud) {
      byId.set(local.id, local);
      toUploadToCloud.push(local);
      continue;
    }
    const localMs = isoTimeMs(local.updatedAtIso || local.createdAtIso);
    const cloudMs = isoTimeMs(cloud.updatedAtIso || cloud.createdAtIso);
    if (localMs > cloudMs) {
      byId.set(local.id, local);
      toUploadToCloud.push(local);
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    (b.updatedAtIso || b.createdAtIso).localeCompare(a.updatedAtIso || a.createdAtIso),
  );
  return { merged, toUploadToCloud };
}

/**
 * Non-destructive merge of local and cloud journal entries keyed by id.
 * - Never overwrites non-empty local entries with empty cloud or demo seed entries.
 * - Prefers resolved entries over pending entries, and newer resolvedAtIso/loggedAtIso timestamps.
 */
export function mergeJournalEntriesById(
  localEntries: JournalEntryPlaintext[],
  cloudEntries: JournalEntryPlaintext[],
): {
  merged: JournalEntryPlaintext[];
  toUploadToCloud: JournalEntryPlaintext[];
} {
  const byId = new Map<string, JournalEntryPlaintext>();
  const toUploadToCloud: JournalEntryPlaintext[] = [];

  for (const e of cloudEntries) {
    byId.set(e.id, e);
  }

  for (const local of localEntries) {
    const cloud = byId.get(local.id);
    if (!cloud) {
      byId.set(local.id, local);
      toUploadToCloud.push(local);
      continue;
    }
    const localResolved = local.status !== 'pending';
    const cloudResolved = cloud.status !== 'pending';
    const localMs = isoTimeMs(local.updatedAtIso || local.resolvedAtIso || local.loggedAtIso);
    const cloudMs = isoTimeMs(cloud.updatedAtIso || cloud.resolvedAtIso || cloud.loggedAtIso);

    if ((localResolved && !cloudResolved) || localMs > cloudMs) {
      byId.set(local.id, {
        ...cloud,
        ...local,
        predictionSnapshot: local.predictionSnapshot ?? cloud.predictionSnapshot,
      });
      toUploadToCloud.push(local);
    } else if (!cloud.predictionSnapshot && local.predictionSnapshot) {
      byId.set(local.id, {
        ...cloud,
        predictionSnapshot: local.predictionSnapshot,
      });
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    b.loggedAtIso.localeCompare(a.loggedAtIso),
  );
  return { merged, toUploadToCloud };
}

export function loadPendingWrites(): PendingCloudWrite[] {
  try {
    const raw = window.localStorage.getItem(PENDING_CLOUD_WRITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingCloudWrite[]) : [];
  } catch {
    return [];
  }
}

export function savePendingWrites(queue: PendingCloudWrite[]): void {
  try {
    window.localStorage.setItem(PENDING_CLOUD_WRITES_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueuePendingWrite(
  existing: PendingCloudWrite[],
  item: PendingCloudWrite,
): PendingCloudWrite[] {
  // Deduplicate repeated writes for the same entity while preserving order
  const filtered = existing.filter((prev) => {
    if (item.kind === 'upsert_chart' && prev.kind === 'upsert_chart') {
      return prev.chart.id !== item.chart.id;
    }
    if (item.kind === 'delete_chart' && (prev.kind === 'delete_chart' || prev.kind === 'upsert_chart')) {
      const prevId = prev.kind === 'delete_chart' ? prev.chartId : prev.chart.id;
      return prevId !== item.chartId;
    }
    if (item.kind === 'resolve_journal' && prev.kind === 'resolve_journal') {
      return prev.entryId !== item.entryId;
    }
    if (item.kind === 'update_journal' && prev.kind === 'update_journal') {
      return prev.entry.id !== item.entry.id;
    }
    if (
      item.kind === 'delete_journal' &&
      (prev.kind === 'delete_journal' ||
        prev.kind === 'create_journal' ||
        prev.kind === 'update_journal' ||
        prev.kind === 'resolve_journal')
    ) {
      const prevId =
        prev.kind === 'create_journal' || prev.kind === 'update_journal'
          ? prev.entry.id
          : prev.entryId;
      return prevId !== item.entryId;
    }
    return prev.id !== item.id;
  });
  const next = [...filtered, item];
  savePendingWrites(next);
  return next;
}

export function computeCalcCacheKey(
  chart: ChartProfilePlaintext,
  cfg: CalculationConfig,
  uncMinutes: number,
): string {
  return [
    chart.id,
    chart.birthDate,
    chart.birthTime,
    chart.latitude.toFixed(5),
    chart.longitude.toFixed(5),
    chart.manualIanaZone ?? '',
    chart.manualUtcOffsetMinutes ?? '',
    chart.isBirthTimeUnknown ? 'unk' : 'exact',
    chart.unknownTimeReference ?? 'noon',
    uncMinutes,
    cfg.ayanamsa,
    cfg.houseSystem,
    cfg.nodeMode,
    cfg.dashaYearMode,
    cfg.kpAyanamsaVariant ?? 'kp_old',
  ].join('|');
}

export function loadChartTabPrefs(): Record<string, PerChartTabPref> {
  try {
    const raw = window.localStorage.getItem(CHART_TAB_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: Record<string, PerChartTabPref> = {};
    for (const [chartId, pref] of Object.entries(parsed as Record<string, unknown>)) {
      const clean = normalizeChartTabPref(pref);
      if (clean) normalized[chartId] = clean;
    }
    return normalized;
  } catch {
    return {};
  }
}

export function saveChartTabPrefs(prefs: Record<string, PerChartTabPref>): void {
  try {
    window.localStorage.setItem(CHART_TAB_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
