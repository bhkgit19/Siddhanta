import type {
  DashaLordSensitiveTransitHit,
  DashaLordTransitStatusRow,
  DashaPeriodPredictionResult,
  DashaPeriodSensitiveTransitWindow,
  DashaSpecialPointSignal,
  PlanetId,
  SensitiveTransitSeverity,
} from '../shared/types';

export type SemanticTone = 'supportive' | 'peak' | 'caution';

export interface MergedSensitiveTransitHit {
  mergeKey: string;
  primaryHit: DashaLordSensitiveTransitHit;
  mergedRoles: string[]; // e.g. ['MD', 'PD']
  mergedRoleBadge: string; // e.g. 'Active for MD & PD: Mars'
  tone: SemanticTone;
  statusLabel: string;
  takeaway: string;
  conciseSummary: string;
  metadataItems: string[];
}

export interface MergedLiveStatusRow {
  planet: PlanetId;
  mergedRoles: string[];
  mergedRoleLabel: string; // e.g. 'MD & PD'
  transitSignName: string;
  transitDegreeFormatted: string;
  isRetrograde: boolean;
  uniqueHitLabels: string[];
  hasHarshHit: boolean;
  hasBhagyodayaHit: boolean;
  nearestZoneLabel: string;
  nearestDistanceDeg: number;
  tone: SemanticTone;
  statusLabel: string;
}

export interface MergedPeriodCrossingWindow {
  mergeKey: string;
  primaryWindow: DashaPeriodSensitiveTransitWindow;
  mergedRoles: string[];
  mergedRoleLabel: string;
  tone: SemanticTone;
  statusLabel: string;
}

export type ExtendedSignalGroupId = 'active_transit' | 'natal_strengths' | 'cautions';

export interface CompactExtendedSignal {
  id: string;
  groupId: ExtendedSignalGroupId;
  planet: PlanetId;
  mergedRoleTag: string;
  category: DashaSpecialPointSignal['category'];
  label: string;
  title: string;
  tone: SemanticTone;
  statusLabel: string;
  detail: string;
  plainAdvice: string;
  scoreDelta: number;
  metadataItems: string[];
}

export interface ExtendedSignalGroup {
  id: ExtendedSignalGroupId;
  title: string;
  subtitle: string;
  tone: SemanticTone;
  items: CompactExtendedSignal[];
}

export type ExtendedTableFilterId = 'all' | ExtendedSignalGroupId;

export interface ExtendedSensitiveTableRow extends CompactExtendedSignal {
  primaryPointLabel: string;
  pointSubLabel: string;
  shortCategoryLabel: string;
  windowDisplay: string;
  windowDurationDays: number | null;
  windowSubNote: string | null;
  windowStartIso: string | null;
  windowEndIso: string | null;
  peakDateIso: string | null;
  isTransitSignal: boolean;
}

export interface DashaBentoCardData {
  id: 'career' | 'health' | 'relationships';
  title: string;
  tone: SemanticTone;
  statusLabel: string;
  takeaway: string;
  summary: string; // Max 2 concise plain-English sentences
  meta: string;
}

export interface DashaHeroViewModel {
  verdictTone: SemanticTone;
  verdictLabel: string;
  executiveTwoSentences: string;
  bentoCards: [DashaBentoCardData, DashaBentoCardData, DashaBentoCardData];
  keyAction: string;
}

const ROLE_ORDER: Record<string, number> = {
  MD: 1,
  AD: 2,
  PD: 3,
  SD: 4,
  Transit: 5,
};

export function abbreviateDashaRole(role: string): string {
  const trimmed = role.trim();
  if (trimmed === 'Mahadasha' || trimmed.startsWith('Mahadasha ')) return 'MD';
  if (trimmed === 'Antardasha' || trimmed.startsWith('Antardasha ')) return 'AD';
  if (trimmed === 'Pratyantardasha' || trimmed.startsWith('Pratyantardasha ')) return 'PD';
  if (trimmed === 'Sukshmadasha' || trimmed.startsWith('Sukshmadasha ')) return 'SD';
  if (
    trimmed === 'Slow-Mover Transit' ||
    trimmed === 'Slow Mover (Stage-Setter)' ||
    trimmed.startsWith('Slow Mover')
  ) {
    return 'Transit';
  }
  if (trimmed === 'Fast Mover (Date-Trigger)' || trimmed.startsWith('Fast Mover')) {
    return 'Fast';
  }
  return trimmed;
}

export function formatMergedRoles(roles: string[]): string {
  const unique = Array.from(new Set(roles)).sort(
    (a, b) => (ROLE_ORDER[a] ?? 99) - (ROLE_ORDER[b] ?? 99),
  );
  if (unique.length === 0) return '';
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} & ${unique[1]}`;
  return `${unique.slice(0, -1).join(', ')} & ${unique[unique.length - 1]}`;
}

export function getSeverityTone(severity: SensitiveTransitSeverity): SemanticTone {
  if (severity === 'Bhagyodaya Trigger') return 'supportive';
  if (severity === 'Disruptive Bhagyodaya' || severity === 'Sharp Turning Point') return 'peak';
  return 'caution';
}

export function getSeverityShortLabel(severity: SensitiveTransitSeverity): string {
  switch (severity) {
    case 'Bhagyodaya Trigger':
      return 'Peak Fortune';
    case 'Disruptive Bhagyodaya':
      return 'Breakthrough + Friction';
    case 'Sharp Turning Point':
      return 'Turning Point';
    case 'High Alert':
      return 'High Caution';
    case 'Severe Warning':
      return 'Critical Caution';
  }
}

const ABBREV_REGEX =
  /(?:\b(?:Vol|Ch|No|Tr|Dr|St|Prof|vs|approx|yrs|pp|p|e\.g|i\.e)|\b[A-Z])\.$/;

export function trimToMaxSentences(text: string, maxSentences: number = 2): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '.' || ch === '!' || ch === '?') {
      const next = cleaned[i + 1];
      const afterSpace = cleaned[i + 2];
      const isEnd = i === cleaned.length - 1;
      const isBoundary =
        isEnd ||
        (next === ' ' &&
          afterSpace !== undefined &&
          /[A-Z0-9"“'(]/.test(afterSpace));

      if (isBoundary) {
        const candidate = cleaned.slice(start, i + 1).trim();
        if (ch === '.' && !isEnd && ABBREV_REGEX.test(candidate)) {
          continue;
        }
        sentences.push(candidate);
        start = i + 2;
        if (sentences.length >= maxSentences) break;
      }
    }
  }

  if (sentences.length === 0) return cleaned;
  return sentences.join(' ');
}

function deriveHitTakeaway(hit: DashaLordSensitiveTransitHit): string {
  if (hit.severity === 'Bhagyodaya Trigger') {
    return `${hit.zoneName} Fortune Surge`;
  }
  if (hit.severity === 'Disruptive Bhagyodaya') {
    return `Breakthrough With Friction`;
  }
  if (hit.zoneId === 'navamsha_55') {
    return `Partnership & Vitality Mirror`;
  }
  if (hit.zoneId === 'navamsha_88') {
    return `Sudden Pivot Pressure Point`;
  }
  if (hit.zoneId === 'navamsha_108') {
    return `Karmic Cycle Closure`;
  }
  if (hit.zoneId === 'drekkana_22') {
    return `Physical & Stress Vulnerability`;
  }
  return `High-Tension Karmic Trigger`;
}

function buildHitMetadata(hit: DashaLordSensitiveTransitHit): string[] {
  const items: string[] = [
    `${hit.transitSignName} ${hit.transitDegreeFormatted}${hit.isRetrograde ? ' (R)' : ''}`,
    `Band ${hit.bandDegreeRange}`,
    `${hit.divisionalChart}: ${hit.divisionalSignName}`,
  ];
  if (hit.bhagyodayaMeta?.bavBindus !== null && hit.bhagyodayaMeta?.bavBindus !== undefined) {
    items.push(
      `BAV ${hit.bhagyodayaMeta.bavBindus}${hit.bhagyodayaMeta.savBindus !== null ? ` / SAV ${hit.bhagyodayaMeta.savBindus}` : ''}`,
    );
  } else if (
    hit.pressurePointMeta?.bavBindus !== null &&
    hit.pressurePointMeta?.bavBindus !== undefined
  ) {
    items.push(
      `BAV ${hit.pressurePointMeta.bavBindus}${hit.pressurePointMeta.savBindus !== null ? ` / SAV ${hit.pressurePointMeta.savBindus}` : ''}`,
    );
  }
  return items;
}

/**
 * Deduplicates identical transit hits when MD, AD, PD, or SD share the same planet
 * crossing the exact same sensitive band (e.g., MD Mars & PD Mars hitting 73rd Navamsha Moon).
 */
export function mergeSensitiveTransitHits(
  hits: DashaLordSensitiveTransitHit[],
): MergedSensitiveTransitHit[] {
  const map = new Map<
    string,
    { primaryHit: DashaLordSensitiveTransitHit; roles: string[] }
  >();

  for (const hit of hits) {
    const key = [
      hit.planet,
      hit.zoneId,
      hit.referenceBasis,
      hit.bandZodiacSign,
      hit.bandDegreeRange,
    ].join('|');
    const shortRole = abbreviateDashaRole(hit.dashaRole);
    const existing = map.get(key);
    if (existing) {
      if (!existing.roles.includes(shortRole)) {
        existing.roles.push(shortRole);
      }
    } else {
      map.set(key, { primaryHit: hit, roles: [shortRole] });
    }
  }

  return Array.from(map.entries()).map(([mergeKey, entry]) => {
    const sortedRoles = Array.from(new Set(entry.roles)).sort(
      (a, b) => (ROLE_ORDER[a] ?? 99) - (ROLE_ORDER[b] ?? 99),
    );
    const formattedRoles = formatMergedRoles(sortedRoles);
    const tone = getSeverityTone(entry.primaryHit.severity);
    return {
      mergeKey,
      primaryHit: entry.primaryHit,
      mergedRoles: sortedRoles,
      mergedRoleBadge: `Active for ${formattedRoles}: ${entry.primaryHit.planet}`,
      tone,
      statusLabel: getSeverityShortLabel(entry.primaryHit.severity),
      takeaway: deriveHitTakeaway(entry.primaryHit),
      conciseSummary: trimToMaxSentences(entry.primaryHit.bluntPrediction, 2),
      metadataItems: buildHitMetadata(entry.primaryHit),
    };
  });
}

/**
 * Merges Dasha-lord live status rows when the same planet holds multiple roles (e.g. MD & PD Mars).
 */
export function mergeLiveStatuses(
  statuses: DashaLordTransitStatusRow[],
): MergedLiveStatusRow[] {
  const map = new Map<
    PlanetId,
    {
      row: DashaLordTransitStatusRow;
      roles: string[];
      hits: DashaLordSensitiveTransitHit[];
    }
  >();

  for (const row of statuses) {
    const shortRole = abbreviateDashaRole(row.dashaRole);
    const existing = map.get(row.planet);
    if (existing) {
      if (!existing.roles.includes(shortRole)) {
        existing.roles.push(shortRole);
      }
      for (const h of row.activeHits) {
        const dup = existing.hits.some(
          (x) => x.zoneId === h.zoneId && x.referenceBasis === h.referenceBasis,
        );
        if (!dup) existing.hits.push(h);
      }
    } else {
      map.set(row.planet, {
        row,
        roles: [shortRole],
        hits: [...row.activeHits],
      });
    }
  }

  return Array.from(map.values()).map(({ row, roles, hits }) => {
    const sortedRoles = Array.from(new Set(roles)).sort(
      (a, b) => (ROLE_ORDER[a] ?? 99) - (ROLE_ORDER[b] ?? 99),
    );
    const uniqueHitLabels = hits.map((h) => `${h.zoneName} (${h.referenceBasis})`);
    const hasHarshHit = hits.some(
      (h) => h.severity === 'Severe Warning' || h.severity === 'High Alert',
    );
    const hasBhagyodayaHit = hits.some(
      (h) => h.severity === 'Bhagyodaya Trigger' || h.severity === 'Disruptive Bhagyodaya',
    );
    const tone: SemanticTone = hasHarshHit
      ? 'caution'
      : hasBhagyodayaHit
        ? 'peak'
        : hits.length > 0
          ? 'peak'
          : 'supportive';
    const statusLabel = hasHarshHit
      ? 'Caution Zone'
      : hasBhagyodayaHit
        ? 'Peak Activation'
        : hits.length > 0
          ? 'Pressure Point'
          : 'Clear';

    return {
      planet: row.planet,
      mergedRoles: sortedRoles,
      mergedRoleLabel: formatMergedRoles(sortedRoles),
      transitSignName: row.transitSignName,
      transitDegreeFormatted: row.transitDegreeFormatted,
      isRetrograde: row.isRetrograde,
      uniqueHitLabels,
      hasHarshHit,
      hasBhagyodayaHit,
      nearestZoneLabel: row.nearestZoneLabel,
      nearestDistanceDeg: row.nearestDistanceDeg,
      tone,
      statusLabel,
    };
  });
}

/**
 * Deduplicates period crossing windows when MD and AD/PD/SD share the same planet and crossing window.
 */
export function mergePeriodCrossingWindows(
  windows: DashaPeriodSensitiveTransitWindow[],
): MergedPeriodCrossingWindow[] {
  const map = new Map<
    string,
    { primaryWindow: DashaPeriodSensitiveTransitWindow; roles: string[] }
  >();

  for (const w of windows) {
    const key = [w.planet, w.zoneId, w.referenceBasis, w.startDateIso, w.endDateIso].join('|');
    const shortRole = abbreviateDashaRole(w.dashaRole);
    const existing = map.get(key);
    if (existing) {
      if (!existing.roles.includes(shortRole)) {
        existing.roles.push(shortRole);
      }
    } else {
      map.set(key, { primaryWindow: w, roles: [shortRole] });
    }
  }

  return Array.from(map.entries()).map(([mergeKey, entry]) => {
    const sortedRoles = Array.from(new Set(entry.roles)).sort(
      (a, b) => (ROLE_ORDER[a] ?? 99) - (ROLE_ORDER[b] ?? 99),
    );
    return {
      mergeKey,
      primaryWindow: entry.primaryWindow,
      mergedRoles: sortedRoles,
      mergedRoleLabel: formatMergedRoles(sortedRoles),
      tone: getSeverityTone(entry.primaryWindow.severity),
      statusLabel: getSeverityShortLabel(entry.primaryWindow.severity),
    };
  });
}

function classifyExtendedSignalGroup(sig: DashaSpecialPointSignal): ExtendedSignalGroupId {
  if (
    sig.category === 'Fixed Segment (Transit)' ||
    sig.category === 'Special Nakshatra Transit' ||
    sig.category === 'Bhrigu Bindu Transit'
  ) {
    return 'active_transit';
  }
  if (sig.tone === 'Supportive') {
    return 'natal_strengths';
  }
  return 'cautions';
}

function mapSignalTone(tone: DashaSpecialPointSignal['tone']): SemanticTone {
  if (tone === 'Supportive') return 'supportive';
  if (tone === 'Turning Point') return 'peak';
  return 'caution';
}

/**
 * Deduplicates Extended Sensitive Point signals (merging identical MD/PD hits)
 * and partitions them into 3 clean accordion groups:
 * 1) Active Transit Hits, 2) Natal Strengths, 3) Cautions / Bottlenecks.
 */
export function groupExtendedSensitiveSignals(
  signals: DashaSpecialPointSignal[],
): ExtendedSignalGroup[] {
  const dedupMap = new Map<
    string,
    { signal: DashaSpecialPointSignal; roleTags: string[] }
  >();

  for (const sig of signals) {
    const key = `${sig.planet}|${sig.category}|${sig.label}|${sig.headline}|${sig.windowStartIso ?? ''}|${sig.windowEndIso ?? ''}`;
    const existing = dedupMap.get(key);
    if (existing) {
      if (sig.roleTag && !existing.roleTags.includes(sig.roleTag)) {
        existing.roleTags.push(sig.roleTag);
      }
    } else {
      dedupMap.set(key, {
        signal: sig,
        roleTags: sig.roleTag ? [sig.roleTag] : [],
      });
    }
  }

  const buckets: Record<ExtendedSignalGroupId, CompactExtendedSignal[]> = {
    active_transit: [],
    natal_strengths: [],
    cautions: [],
  };

  for (const { signal, roleTags } of dedupMap.values()) {
    const groupId = classifyExtendedSignalGroup(signal);
    const mergedRoleTag = formatMergedRoles(roleTags.map(abbreviateDashaRole));
    const meta: string[] = [signal.category];
    if (signal.specialNakshatraMeta) {
      const m = signal.specialNakshatraMeta;
      meta.push(`#${m.countFromMoon} ${m.nakshatraName}`);
      meta.push(m.taraPositionNote);
      if (m.bavBindus !== null) {
        meta.push(`BAV ${m.bavBindus}${m.savBindus !== null ? ` / SAV ${m.savBindus}` : ''}`);
      }
    }
    if (signal.scoreDelta !== 0) {
      meta.push(`Impact ${signal.scoreDelta > 0 ? '+' : ''}${signal.scoreDelta}`);
    }

    buckets[groupId].push({
      id: signal.id,
      groupId,
      planet: signal.planet,
      mergedRoleTag,
      category: signal.category,
      label: signal.label,
      title: signal.headline,
      tone: mapSignalTone(signal.tone),
      statusLabel:
        signal.tone === 'Supportive'
          ? 'Supportive'
          : signal.tone === 'Turning Point'
            ? 'Peak / Pivot'
            : 'Watchful',
      detail: signal.detail,
      plainAdvice: signal.plainAdvice,
      scoreDelta: signal.scoreDelta,
      metadataItems: meta,
    });
  }

  const groups: ExtendedSignalGroup[] = [
    {
      id: 'active_transit',
      title: 'Active Transit Hits',
      subtitle: 'Live transits crossing Special Nakshatras, Bhrigu Bindu, or Fixed Zodiacal degrees',
      tone: 'peak',
      items: buckets.active_transit,
    },
    {
      id: 'natal_strengths',
      title: 'Natal Strengths',
      subtitle: 'Pushkara Navamsha, Pushkara Bhaga, Yogi, and protective natal placements active in this Dasha',
      tone: 'supportive',
      items: buckets.natal_strengths,
    },
    {
      id: 'cautions',
      title: 'Cautions & Bottlenecks',
      subtitle: 'Mrityu Bhaga, Gandanta, Avayogi, and Special Drekkana points requiring calm pacing',
      tone: 'caution',
      items: buckets.cautions,
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}

function splitLabelAndParenMeta(label: string): { primary: string; paren: string | null } {
  const trimmed = label.trim();
  if (!trimmed.endsWith(')')) return { primary: trimmed, paren: null };
  // Walk backwards to find the matching opening parenthesis for the trailing ')'
  let depth = 0;
  let openIdx = -1;
  for (let i = trimmed.length - 1; i >= 0; i--) {
    if (trimmed[i] === ')') depth++;
    else if (trimmed[i] === '(') {
      depth--;
      if (depth === 0) {
        openIdx = i;
        break;
      }
    }
  }
  if (openIdx <= 0) return { primary: trimmed, paren: null };
  const primary = trimmed.slice(0, openIdx).trim();
  const paren = trimmed.slice(openIdx + 1, -1).trim();
  if (!primary || !paren) return { primary: trimmed, paren: null };
  return { primary, paren };
}

function getShortCategoryLabel(category: DashaSpecialPointSignal['category'], isTransit: boolean): string {
  switch (category) {
    case 'Special Nakshatra Transit':
      return 'Special Nakshatra';
    case 'Bhrigu Bindu Transit':
      return 'Bhrigu Bindu';
    case 'Fixed Segment (Transit)':
      return 'Transit Point';
    case 'Fixed Segment (Natal)':
      return 'Natal Point';
    case 'Yogi / Avayogi':
      return isTransit ? 'Yogi Transit' : 'Yogi / Avayogi';
    case 'Special Drekkana':
      return 'Special Drekkana';
  }
}

/**
 * Deduplicates Extended Sensitive Points & Special Nakshatra signals into flat,
 * tabular rows mirroring the Sensitive-Band Crossing Schedule table structure.
 */
export function buildExtendedSensitiveTableRows(
  signals: DashaSpecialPointSignal[],
  options?: {
    transitDate?: string;
    periodStartIso?: string;
    periodEndIso?: string;
  },
): ExtendedSensitiveTableRow[] {
  const dedupMap = new Map<
    string,
    { signal: DashaSpecialPointSignal; roleTags: string[] }
  >();

  for (const sig of signals) {
    const key = `${sig.planet}|${sig.category}|${sig.label}|${sig.headline}|${sig.windowStartIso ?? ''}|${sig.windowEndIso ?? ''}`;
    const existing = dedupMap.get(key);
    if (existing) {
      if (sig.roleTag && !existing.roleTags.includes(sig.roleTag)) {
        existing.roleTags.push(sig.roleTag);
      }
    } else {
      dedupMap.set(key, {
        signal: sig,
        roleTags: sig.roleTag ? [sig.roleTag] : [],
      });
    }
  }

  const rows: ExtendedSensitiveTableRow[] = [];

  for (const { signal, roleTags } of dedupMap.values()) {
    const isTransitSignal =
      signal.category === 'Fixed Segment (Transit)' ||
      signal.category === 'Special Nakshatra Transit' ||
      signal.category === 'Bhrigu Bindu Transit' ||
      signal.label.startsWith('Transit ') ||
      signal.roleTag.includes('Transit');

    const groupId: ExtendedSignalGroupId = isTransitSignal
      ? 'active_transit'
      : signal.tone === 'Supportive'
        ? 'natal_strengths'
        : 'cautions';

    const mergedRoleTag = formatMergedRoles(roleTags.map(abbreviateDashaRole));
    const { primary, paren } = splitLabelAndParenMeta(signal.label);

    const subParts: string[] = [];
    if (paren && paren.toLowerCase() !== signal.planet.toLowerCase()) {
      subParts.push(paren);
    } else if (signal.category === 'Yogi / Avayogi' && !isTransitSignal) {
      subParts.push(
        signal.tone === 'Supportive'
          ? 'Natal Yogi Flow & Support Lord'
          : 'Natal Avayogi Friction Lord',
      );
    }
    if (signal.specialNakshatraMeta) {
      const m = signal.specialNakshatraMeta;
      subParts.push(m.taraPositionNote);
      if (m.bavBindus !== null) {
        subParts.push(`BAV ${m.bavBindus}/8`);
      } else if (m.savBindus !== null) {
        subParts.push(`SAV ${m.savBindus}`);
      }
    }
    const pointSubLabel = subParts.join(' · ') || signal.category;

    const meta: string[] = [signal.category];
    if (signal.specialNakshatraMeta) {
      const m = signal.specialNakshatraMeta;
      meta.push(`#${m.countFromMoon} ${m.nakshatraName}`);
      meta.push(m.taraPositionNote);
      meta.push(m.speedTier);
      if (m.bavBindus !== null) {
        meta.push(`BAV ${m.bavBindus}${m.savBindus !== null ? ` / SAV ${m.savBindus}` : ''}`);
      } else if (m.savBindus !== null) {
        meta.push(`SAV ${m.savBindus}`);
      }
      if (m.ashtakavargaVerdict && m.ashtakavargaVerdict !== 'BAV unavailable') {
        meta.push(m.ashtakavargaVerdict);
      }
    }
    if (signal.scoreDelta !== 0) {
      meta.push(`Impact ${signal.scoreDelta > 0 ? '+' : ''}${signal.scoreDelta}`);
    }

    const startIso = signal.windowStartIso ?? (!isTransitSignal ? options?.periodStartIso : undefined);
    const endIso = signal.windowEndIso ?? (!isTransitSignal ? options?.periodEndIso : undefined);
    let windowDisplay: string;
    let windowDurationDays: number | null = signal.durationDays ?? null;
    let windowSubNote: string | null = signal.windowLabel ?? null;

    if (startIso && endIso && startIso !== endIso) {
      windowDisplay = `${startIso} → ${endIso}`;
      if (windowDurationDays === null) {
        const sMs = Date.parse(startIso);
        const eMs = Date.parse(endIso);
        if (Number.isFinite(sMs) && Number.isFinite(eMs)) {
          windowDurationDays = Math.max(1, Math.round(Math.abs(eMs - sMs) / 86_400_000) + 1);
        }
      }
      // Strip redundant "on YYYY-MM-DD" suffix when a full crossing date range is already shown
      if (windowSubNote) {
        if (/^Active on \d{4}-\d{2}-\d{2}$/i.test(windowSubNote)) {
          windowSubNote = 'Crossing window';
        } else {
          windowSubNote = windowSubNote.replace(/\s+on\s+\d{4}-\d{2}-\d{2}$/i, '').trim() || null;
        }
      }
    } else if (startIso) {
      windowDisplay = `Active ${startIso}`;
      windowDurationDays = null;
      if (windowSubNote) {
        windowSubNote = windowSubNote.replace(/\s+on\s+\d{4}-\d{2}-\d{2}$/i, '').trim() || null;
      }
    } else if (options?.transitDate && isTransitSignal) {
      windowDisplay = `Active ${options.transitDate}`;
      windowDurationDays = null;
    } else {
      windowDisplay = 'Active Dasha Period';
      windowDurationDays = null;
      windowSubNote = null;
    }

    if (windowSubNote && windowSubNote === windowDisplay) {
      windowSubNote = null;
    }

    rows.push({
      id: signal.id,
      groupId,
      planet: signal.planet,
      mergedRoleTag,
      category: signal.category,
      label: signal.label,
      primaryPointLabel: primary,
      pointSubLabel,
      shortCategoryLabel: getShortCategoryLabel(signal.category, isTransitSignal),
      title: signal.headline,
      tone: mapSignalTone(signal.tone),
      statusLabel:
        signal.tone === 'Supportive'
          ? 'Supportive'
          : signal.tone === 'Turning Point'
            ? 'Peak / Pivot'
            : 'Watchful',
      detail: signal.detail,
      plainAdvice: signal.plainAdvice,
      scoreDelta: signal.scoreDelta,
      metadataItems: meta,
      windowDisplay,
      windowDurationDays,
      windowSubNote,
      windowStartIso: startIso ?? (isTransitSignal ? (signal.peakDateIso ?? options?.transitDate ?? null) : null),
      windowEndIso: endIso ?? startIso ?? (isTransitSignal ? (signal.peakDateIso ?? options?.transitDate ?? null) : null),
      peakDateIso: isTransitSignal ? (signal.peakDateIso ?? startIso ?? null) : null,
      isTransitSignal,
    });
  }

  const groupOrder: Record<ExtendedSignalGroupId, number> = {
    active_transit: 0,
    cautions: 1,
    natal_strengths: 2,
  };
  const toneOrder: Record<SemanticTone, number> = {
    caution: 0,
    peak: 1,
    supportive: 2,
  };

  rows.sort(
    (a, b) =>
      groupOrder[a.groupId] - groupOrder[b.groupId] ||
      toneOrder[a.tone] - toneOrder[b.tone] ||
      Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta),
  );

  return rows;
}

function pickKpDomain(
  prediction: DashaPeriodPredictionResult,
  keywords: string[],
) {
  for (const k of keywords) {
    const found = prediction.kpHouseGroups.find((g) =>
      `${g.domain} H${g.formulaHouses.join(',')}`.toLowerCase().includes(k),
    );
    if (found) return found;
  }
  return undefined;
}

function formatKpStatusPhrase(
  status: DashaPeriodPredictionResult['kpHouseGroups'][number]['overallStatus'],
): string {
  switch (status) {
    case 'High Probability (Promised + Activated)':
      return 'is strongly activated';
    case 'Active (Moderate)':
      return 'shows steady moderate momentum';
    case 'Watchful / Caution':
      return 'calls for measured caution';
    default:
      return 'remains quiet in the background';
  }
}

function verdictToTone(
  verdict: DashaPeriodPredictionResult['overallVerdict'],
): SemanticTone {
  if (verdict === 'Favorable') return 'supportive';
  if (verdict === 'Moderately Favorable' || verdict === 'Mixed') return 'peak';
  return 'caution';
}

function kpStatusToTone(
  status: DashaPeriodPredictionResult['kpHouseGroups'][number]['overallStatus'],
): SemanticTone {
  if (status === 'High Probability (Promised + Activated)') return 'supportive';
  if (status === 'Active (Moderate)') return 'peak';
  if (status === 'Watchful / Caution') return 'caution';
  return 'peak';
}

function isKpStronglyActivated(
  status?: DashaPeriodPredictionResult['kpHouseGroups'][number]['overallStatus'],
): boolean {
  return status === 'High Probability (Promised + Activated)';
}

function formatKpHouses(houses: number[]): string {
  return `H${houses.join(',')}`;
}

/**
 * Builds the Tier 1 Hero 2-sentence executive summary, 3-column Bento cards,
 * and 1-line Key Action strip WITHOUT duplicating prose from detailed tabs.
 */
export function buildDashaHeroViewModel(
  prediction: DashaPeriodPredictionResult,
): DashaHeroViewModel {
  const verdictTone = verdictToTone(prediction.overallVerdict);
  const mergedHits = mergeSensitiveTransitHits(
    prediction.sensitivePointsEval?.dashaLordActiveHits ?? [],
  );
  const specialLagnaActivations = prediction.specialLagnaTransitEval?.activations ?? [];
  const liveSpecialLagnaHits = specialLagnaActivations.filter((a) => a.status === 'Active Now');

  const activeLordChain = [
    prediction.mdLabel,
    prediction.adLabel,
    prediction.pdLabel,
    prediction.sdLabel,
  ]
    .filter(Boolean)
    .join(' → ');

  const strongDomains = prediction.kpHouseGroups
    .filter((g) => isKpStronglyActivated(g.overallStatus))
    .map((g) => g.domain.split('&')[0].trim());

  const bhagyodayaHits = mergedHits.filter(
    (h) =>
      h.primaryHit.severity === 'Bhagyodaya Trigger' ||
      h.primaryHit.severity === 'Disruptive Bhagyodaya',
  );
  const warningHits = mergedHits.filter(
    (h) =>
      h.primaryHit.severity === 'Severe Warning' || h.primaryHit.severity === 'High Alert',
  );

  // Sentence 1: Period tone + top focus areas (concise, plain English, zero verbatim copies)
  const focusPhrase =
    strongDomains.length > 0
      ? `strongest momentum centers on ${strongDomains.slice(0, 2).join(' and ')}`
      : `progress builds steadily through disciplined pacing across core life areas`;
  const sentence1 = `${activeLordChain} carries a ${prediction.overallVerdict.toLowerCase()} ${prediction.overallScore}/100 alignment where ${focusPhrase}.`;

  // Sentence 2: Highest-priority live transit trigger or baseline classical posture
  let sentence2: string;
  if (warningHits.length > 0 && bhagyodayaHits.length > 0) {
    sentence2 = `On ${prediction.transitDate}, ${bhagyodayaHits[0].primaryHit.planet}'s ${bhagyodayaHits[0].primaryHit.zoneName} breakthrough overlaps with a ${warningHits[0].primaryHit.zoneName} caution window—advance decisively while protecting health and contracts.`;
  } else if (bhagyodayaHits.length > 0) {
    const h = bhagyodayaHits[0];
    sentence2 = `On ${prediction.transitDate}, ${h.mergedRoleBadge.replace('Active for ', '')} activates the ${h.primaryHit.zoneName} (${h.primaryHit.referenceBasis}), creating a high-leverage window for fortune and visible breakthroughs.`;
  } else if (warningHits.length > 0) {
    const h = warningHits[0];
    sentence2 = `On ${prediction.transitDate}, ${h.mergedRoleBadge.replace('Active for ', '')} crosses the sensitive ${h.primaryHit.zoneName} (${h.primaryHit.referenceBasis}), favoring conservative decisions, rest, and careful verification.`;
  } else if (liveSpecialLagnaHits.length > 0) {
    const sl = liveSpecialLagnaHits[0];
    const orbText = sl.liveOrbDeg !== null ? ` (${sl.liveOrbDeg.toFixed(1)}° orb)` : '';
    sentence2 = `Live ${sl.planet} transit over ${sl.specialLagnaName}${orbText} amplifies timing results in this window—see the tabs below for exact orb, BAV, and Tara proofs.`;
  } else {
    const tara = prediction.sensitivePointsEval?.mdTaraName;
    const taraSnippet = tara ? ` under ${tara} Tara` : '';
    sentence2 = `No harsh D-3/D-9 alert band is triggered on ${prediction.transitDate}${taraSnippet}, letting classical Parashari, KP, and Naadi promises unfold cleanly.`;
  }

  // Bento Card 1: Career & Money
  const careerKp = pickKpDomain(prediction, ['career', 'profession', 'wealth', 'finance', 'business']);
  const careerSpecialLagna = liveSpecialLagnaHits.find(
    (h) =>
      h.specialLagnaId === 'hora_lagna' ||
      h.specialLagnaId === 'ghatika_lagna' ||
      h.specialLagnaId === 'indu_lagna',
  );
  const doubleTransitConfirmed = prediction.jaiminiAnalysis.doubleTransitChecks.some(
    (c) => c.confirmed,
  );
  const careerTone: SemanticTone =
    warningHits.length > 0 && !isKpStronglyActivated(careerKp?.overallStatus)
      ? 'caution'
      : bhagyodayaHits.length > 0 || careerSpecialLagna || isKpStronglyActivated(careerKp?.overallStatus)
        ? 'supportive'
        : careerKp
          ? kpStatusToTone(careerKp.overallStatus)
          : verdictTone;
  const careerTakeaway =
    careerTone === 'supportive'
      ? careerSpecialLagna
        ? `${careerSpecialLagna.specialLagnaName} Boost`
        : 'Strong Growth & Income Flow'
      : careerTone === 'caution'
        ? 'Protect Capital & Pace Risk'
        : 'Steady, Selective Progress';
  const careerSummary = (() => {
    const s1 = careerKp
      ? `${careerKp.domain} (${formatKpHouses(careerKp.formulaHouses)}) ${formatKpStatusPhrase(careerKp.overallStatus)} in this dasha chain.`
      : `Work and finances respond best to methodical execution during ${prediction.mdLabel} Mahadasha.`;
    const s2 = careerSpecialLagna
      ? `${careerSpecialLagna.planet} activating ${careerSpecialLagna.specialLagnaName} sharpens visible opportunity and income timing.`
      : bhagyodayaHits.length > 0
        ? `Active ${bhagyodayaHits[0].primaryHit.zoneName} alignment backs career visibility and well-timed expansion.`
        : warningHits.length > 0
          ? `Double-check contracts and avoid rushed financial commitments while sensitive bands remain active.`
          : `Prioritize high-conviction deliverables where natal house promises and Ashtakavarga bindus align.`;
    return trimToMaxSentences(`${s1} ${s2}`, 2);
  })();
  const careerMeta = [
    careerKp ? `KP ${formatKpHouses(careerKp.formulaHouses)}` : `Score ${prediction.overallScore}/100`,
    careerSpecialLagna
      ? `${careerSpecialLagna.specialLagnaName}${careerSpecialLagna.liveOrbDeg !== null ? ` ${careerSpecialLagna.liveOrbDeg.toFixed(1)}°` : ''}`
      : null,
    doubleTransitConfirmed ? 'Double Transit Confirmed' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Bento Card 2: Health & Body
  const healthKp = pickKpDomain(prediction, ['health', 'vitality', 'well', 'longevity']);
  const harshHealthHit = warningHits.find(
    (h) =>
      h.primaryHit.zoneId === 'drekkana_22' ||
      h.primaryHit.zoneId === 'navamsha_64' ||
      h.primaryHit.zoneId === 'navamsha_55',
  );
  const mdTaraNature = prediction.sensitivePointsEval?.mdTaraNature ?? 'Auspicious';
  const mdProfile = prediction.bphsAnalysis.lordProfiles[0];
  const healthTone: SemanticTone = harshHealthHit
    ? 'caution'
    : mdTaraNature === 'Watchful' || healthKp?.overallStatus === 'Watchful / Caution'
      ? 'peak'
      : 'supportive';
  const healthTakeaway =
    healthTone === 'caution'
      ? 'Prioritize Rest & Recovery'
      : healthTone === 'peak'
        ? 'Steady Rhythm, Avoid Burnout'
        : 'Resilient Physical Vitality';
  const healthSummary = (() => {
    if (harshHealthHit) {
      return trimToMaxSentences(
        `${harshHealthHit.primaryHit.planet} in the ${harshHealthHit.primaryHit.zoneName} raises physical sensitivity and stress load. Protect sleep, avoid overexertion, and address minor symptoms promptly.`,
        2,
      );
    }
    const s1 =
      mdTaraNature === 'Watchful'
        ? `${prediction.sensitivePointsEval?.mdTaraName ?? 'Current'} Tara calls for measured pacing and consistent daily routines.`
        : `Physical stamina stays generally well supported across this period's planetary balance.`;
    const s2 = mdProfile?.isCombust
      ? `Because ${mdProfile.lord} is combust natally, manage heat, fatigue, and nervous tension proactively.`
      : `Regular sleep, hydration, and moderate movement keep energy steady through transit shifts.`;
    return trimToMaxSentences(`${s1} ${s2}`, 2);
  })();
  const healthMeta = [
    prediction.sensitivePointsEval?.mdTaraName
      ? `${prediction.sensitivePointsEval.mdTaraName} Tara`
      : null,
    harshHealthHit ? `${harshHealthHit.primaryHit.zoneName} Alert` : 'D-3/D-9 Clear',
    mdProfile?.shadbalaRupas !== null && mdProfile?.shadbalaRupas !== undefined
      ? `MD ${mdProfile.shadbalaRupas.toFixed(1)} Rupas`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Bento Card 3: Relationships & Mind
  const relKp = pickKpDomain(prediction, ['marriage', 'spouse', 'relationship', 'partner', 'love', 'family']);
  const mirrorHit = mergedHits.find((h) => h.primaryHit.zoneId === 'navamsha_55');
  const primaryGeom = prediction.bphsAnalysis.mutualGeometries[0];
  const mutualAxis = primaryGeom?.axisName ?? 'Balanced Axis';
  const isTestingAxis = mutualAxis.includes('6/8') || mutualAxis.includes('2/12');
  const isTrineAxis = mutualAxis.includes('5/9') || mutualAxis.includes('1/1');
  const relTone: SemanticTone =
    mirrorHit && mirrorHit.tone === 'caution'
      ? 'caution'
      : isTestingAxis
        ? 'peak'
        : isKpStronglyActivated(relKp?.overallStatus) || isTrineAxis
          ? 'supportive'
          : 'peak';
  const relTakeaway =
    relTone === 'supportive'
      ? 'Harmonious Ties & Clear Mind'
      : relTone === 'caution'
        ? 'Patience in Close Partnerships'
        : 'Mindful Dialogue & Balance';
  const relSummary = (() => {
    if (mirrorHit) {
      return trimToMaxSentences(
        `${mirrorHit.primaryHit.planet} activating the 55th Navamsha spotlights partnerships and emotional reciprocity. Communicate plainly and let important relationship agreements settle without haste.`,
        2,
      );
    }
    const s1 = relKp
      ? `${relKp.domain} (${formatKpHouses(relKp.formulaHouses)}) ${formatKpStatusPhrase(relKp.overallStatus)} during this cycle.`
      : `MD–AD geometry (${mutualAxis}) sets the emotional cadence between personal goals and close ties.`;
    const s2 = isTestingAxis
      ? `Expect occasional friction in expectations; patience and listening prevent small misunderstandings from lingering.`
      : `Supportive allies, mentors, and family conversations respond well to calm, transparent communication.`;
    return trimToMaxSentences(`${s1} ${s2}`, 2);
  })();
  const relMeta = [
    primaryGeom ? `MD–AD ${mutualAxis.split(' ')[0]}` : null,
    relKp ? `KP ${formatKpHouses(relKp.formulaHouses)}` : null,
    mirrorHit ? '55th D-9 Active' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // 1-Line Key Action Strip (distinct from detailed card Guidance — zero duplicate text)
  const keyAction = (() => {
    if (warningHits.length > 0) {
      const w = warningHits[0].primaryHit;
      return `Slow down high-stakes commitments, protect rest, and double-check details while ${w.planet} passes your ${w.zoneName} (${w.referenceBasis}).`;
    }
    if (bhagyodayaHits.length > 0) {
      const b = bhagyodayaHits[0].primaryHit;
      return `Channel this high-leverage ${b.zoneName} (${b.referenceBasis}) window toward your highest-priority career, learning, or milestone decision.`;
    }
    if (liveSpecialLagnaHits.length > 0 && liveSpecialLagnaHits[0].isLivePeakWindow) {
      const sl = liveSpecialLagnaHits[0];
      const orbStr = sl.liveOrbDeg !== null ? `${sl.liveOrbDeg.toFixed(1)}° ` : '';
      return `Use this tight ${orbStr}${sl.specialLagnaName} window to advance key proposals while keeping pacing realistic.`;
    }
    if (prediction.remedies.length > 0) {
      return `Anchor this phase with steady discipline around ${strongDomains[0] ?? 'core responsibilities'} and explore the free remedies under Overview.`;
    }
    return `Focus effort on ${strongDomains[0] ?? 'core responsibilities'} and verify major decisions against live Ashtakavarga support.`;
  })();

  return {
    verdictTone,
    verdictLabel: `${prediction.overallVerdict} (${prediction.overallScore}/100)`,
    executiveTwoSentences: trimToMaxSentences(`${sentence1} ${sentence2}`, 2),
    bentoCards: [
      {
        id: 'career',
        title: 'Career & Money',
        tone: careerTone,
        statusLabel:
          careerTone === 'supportive'
            ? 'Supportive'
            : careerTone === 'peak'
              ? 'Mixed / Active'
              : 'Watchful',
        takeaway: careerTakeaway,
        summary: careerSummary,
        meta: careerMeta,
      },
      {
        id: 'health',
        title: 'Health & Body',
        tone: healthTone,
        statusLabel:
          healthTone === 'supportive'
            ? 'Supportive'
            : healthTone === 'peak'
              ? 'Pace Effort'
              : 'Caution',
        takeaway: healthTakeaway,
        summary: healthSummary,
        meta: healthMeta,
      },
      {
        id: 'relationships',
        title: 'Relationships & Mind',
        tone: relTone,
        statusLabel:
          relTone === 'supportive'
            ? 'Harmonious'
            : relTone === 'peak'
              ? 'Adjusting'
              : 'Watchful',
        takeaway: relTakeaway,
        summary: relSummary,
        meta: relMeta,
      },
    ],
    keyAction,
  };
}
