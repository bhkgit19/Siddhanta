import type {
  KpCuspRow,
  KpHouseSignificatorRow,
  KpPlanetRow,
  KpResult,
  KpRulingPlanetsResult,
  NodeMode,
  PlanetId,
  SevenPlanetId,
} from '../shared/types.ts';
import { SIGNS, angularDistance, formatDms, getNakshatraInfo, normalizeDegrees } from './parashari.ts';

const KP_NODE_ASPECT_SPECS: Array<{ angle: number; name: string; orb: number }> = [
  { angle: 0, name: 'conjunct', orb: 5.0 },
  { angle: 60, name: 'sextile', orb: 3.0 },
  { angle: 90, name: 'square', orb: 4.0 },
  { angle: 120, name: 'trine', orb: 4.0 },
  { angle: 180, name: 'opposite', orb: 5.0 },
];

/**
 * Shared KP Node Agent link resolver (used by both kp.ts A–D table and kpPredictiveRules.ts scoring
 * so they remain in 100% parity):
 * - Conjoined: same Placidus house OR within tight 5.0° ecliptic orb
 * - Aspecting: Western/KP degree-based aspects (60°, 90°, 120°, 180°) within orb
 */
export function resolveKpNodeAgentLinks(params: {
  nodeId: 'Rahu' | 'Ketu';
  nodeLon: number;
  nodeKpHouse: number;
  candidates: Array<{ id: PlanetId; longitude: number; kpHouse: number }>;
}): { conjoined: PlanetId[]; aspecting: PlanetId[] } {
  const { nodeId, nodeLon, nodeKpHouse, candidates } = params;
  const conjoined: PlanetId[] = [];
  const aspecting: PlanetId[] = [];

  for (const c of candidates) {
    if (c.id === nodeId) continue;
    const dist = angularDistance(c.longitude, nodeLon);
    if (c.kpHouse === nodeKpHouse || dist <= 5.0) {
      conjoined.push(c.id);
      continue;
    }
    const isAspected = KP_NODE_ASPECT_SPECS.some(
      (spec) => spec.angle > 0 && Math.abs(dist - spec.angle) <= spec.orb,
    );
    if (isAspected) {
      aspecting.push(c.id);
    }
  }

  return { conjoined, aspecting };
}

/**
 * Vimshottari proportion table used by Krishnamurti Paddhati (KP) for 249-sub-lord division.
 * Total = 120 years across 13°20' (800') per Nakshatra.
 */
const KP_VIMSHOTTARI_SEQ: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

const NAKSHATRA_SPAN = 360 / 27; // 13.333333...°

/**
 * Resolve exact KP Sign Lord, Star (Nakshatra) Lord, Sub-Lord, and Sub-Sub-Lord for any sidereal longitude.
 */
export function resolveKpLords(longitude: number): {
  signIndex: number;
  signName: string;
  signLord: PlanetId;
  nakshatraName: string;
  pada: number;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
} {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const signLord = SIGNS[signIndex].lord;
  const nak = getNakshatraInfo(norm);
  const starLord = nak.nakshatraLord;

  const startIdx = KP_VIMSHOTTARI_SEQ.findIndex((s) => s.lord === starLord);
  const posInNak = norm - nak.nakshatraIndex * NAKSHATRA_SPAN;

  let cursor = 0;
  let subLord: PlanetId = starLord;
  let subStart = 0;
  let subSpan = NAKSHATRA_SPAN;

  // Guard against IEEE-754 ULP drift at exact degree boundaries (e.g. 33°, 60°, 180°, 300°).
  // 1e-10° ≈ 0.00000036″ — zero impact on real planets/cusps while keeping KP tables exact.
  const KP_BOUNDARY_EPS = 1e-10;

  for (let i = 0; i < 9; i++) {
    const entry = KP_VIMSHOTTARI_SEQ[(startIdx + i) % 9];
    const span = (NAKSHATRA_SPAN * entry.years) / 120;
    if (posInNak + KP_BOUNDARY_EPS < cursor + span || i === 8) {
      subLord = entry.lord;
      subStart = cursor;
      subSpan = span;
      break;
    }
    cursor += span;
  }

  // Sub-Sub-Lord (Pratyantar subdivision within the Sub)
  const subStartIdx = KP_VIMSHOTTARI_SEQ.findIndex((s) => s.lord === subLord);
  const posInSub = Math.max(0, posInNak - subStart);
  let subCursor = 0;
  let subSubLord: PlanetId = subLord;

  for (let i = 0; i < 9; i++) {
    const entry = KP_VIMSHOTTARI_SEQ[(subStartIdx + i) % 9];
    const span = (subSpan * entry.years) / 120;
    if (posInSub + KP_BOUNDARY_EPS < subCursor + span || i === 8) {
      subSubLord = entry.lord;
      break;
    }
    subCursor += span;
  }

  return {
    signIndex,
    signName: SIGNS[signIndex].english,
    signLord,
    nakshatraName: nak.nakshatraName,
    pada: nak.pada,
    starLord,
    subLord,
    subSubLord,
  };
}

/**
 * Determine which Placidus house (1..12) a sidereal longitude falls inside.
 * Placidus cusps represent the exact START of each house (Cusp N to Cusp N+1).
 */
export function findPlacidusHouse(longitude: number, placidusCusps: number[]): number {
  const norm = normalizeDegrees(longitude);
  for (let i = 0; i < 12; i++) {
    const start = normalizeDegrees(placidusCusps[i]);
    const end = normalizeDegrees(placidusCusps[(i + 1) % 12]);
    if (start < end) {
      if (norm >= start && norm < end) return i + 1;
    } else {
      // Wraps across 360° -> 0°
      if (norm >= start || norm < end) return i + 1;
    }
  }
  return 1;
}

/**
 * Compute full Krishnamurti Paddhati (KP) analysis from exact Swiss Ephemeris Placidus cusps and sidereal planets.
 */
export function computeKpAnalysis(params: {
  placidusCusps: number[]; // length 12 (cusps 1..12)
  rawPlanets: Record<PlanetId, { lon: number; speedLon: number }>;
  ayanamsaName: string;
  isKpAyanamsa: boolean;
  nodeMode?: NodeMode;
  ayanamsaNoticeOverride?: string;
}): KpResult {
  const { placidusCusps, rawPlanets, ayanamsaName, isKpAyanamsa, nodeMode = 'true', ayanamsaNoticeOverride } = params;

  // 1. 12 Placidus Cusps with Sign / Star / Sub / Sub-Sub lords
  const cusps: KpCuspRow[] = placidusCusps.map((lon, idx) => {
    const norm = normalizeDegrees(lon);
    const lords = resolveKpLords(norm);
    return {
      house: idx + 1,
      longitude: Number(norm.toFixed(6)),
      signIndex: lords.signIndex,
      signName: lords.signName,
      degreeFormatted: formatDms(norm % 30).formatted,
      nakshatraName: lords.nakshatraName,
      pada: lords.pada,
      signLord: lords.signLord,
      starLord: lords.starLord,
      subLord: lords.subLord,
      subSubLord: lords.subSubLord,
    };
  });

  // 2. Planet placements & Star/Sub hierarchy
  const planetOrder: PlanetId[] = [
    'Sun',
    'Moon',
    'Mars',
    'Mercury',
    'Jupiter',
    'Venus',
    'Saturn',
    'Rahu',
    'Ketu',
  ];

  const basePlanets = planetOrder.map((id) => {
    const raw = rawPlanets[id];
    const norm = normalizeDegrees(raw.lon);
    const lords = resolveKpLords(norm);
    const kpHouse = findPlacidusHouse(norm, placidusCusps);
    return {
      id,
      longitude: Number(norm.toFixed(6)),
      isRetrograde: (id === 'Rahu' || id === 'Ketu') && nodeMode === 'mean' ? true : raw.speedLon < 0,
      signIndex: lords.signIndex,
      signName: lords.signName,
      degreeFormatted: formatDms(norm % 30).formatted,
      nakshatraName: lords.nakshatraName,
      pada: lords.pada,
      kpHouse,
      signLord: lords.signLord,
      starLord: lords.starLord,
      subLord: lords.subLord,
      subSubLord: lords.subSubLord,
    };
  });

  // Houses owned by each planet via Placidus cusp sign lords
  const ownedHousesByPlanet = new Map<PlanetId, number[]>();
  for (const id of planetOrder) ownedHousesByPlanet.set(id, []);
  for (const cusp of cusps) {
    ownedHousesByPlanet.get(cusp.signLord)?.push(cusp.house);
  }

  // Planets occupying each Placidus house
  const occupantsByHouse = new Map<number, PlanetId[]>();
  for (let h = 1; h <= 12; h++) occupantsByHouse.set(h, []);
  for (const p of basePlanets) {
    occupantsByHouse.get(p.kpHouse)?.push(p.id);
  }

  // 3. 4-Level KP House Significators (A, B, C, D) per KP Readers I–VI
  const houseSignificators: KpHouseSignificatorRow[] = cusps.map((cusp) => {
    const levelB = occupantsByHouse.get(cusp.house) ?? [];
    const levelBSet = new Set<PlanetId>(levelB);

    // Level A: planets positioned in the Star (Nakshatra) of any occupant (Level B) of this house
    const levelA = basePlanets
      .filter((p) => levelBSet.has(p.starLord))
      .map((p) => p.id);

    // Level D: sign lord of the house cusp
    const levelD: PlanetId[] = [cusp.signLord];

    // Level C: planets positioned in the Star of the cusp sign lord (Level D)
    const levelC = basePlanets
      .filter((p) => p.starLord === cusp.signLord)
      .map((p) => p.id);

    // Ordered deduplicated combined list (A -> B -> C -> D priority)
    const allOrdered: PlanetId[] = [];
    for (const p of [...levelA, ...levelB, ...levelC, ...levelD]) {
      if (!allOrdered.includes(p)) allOrdered.push(p);
    }

    return {
      house: cusp.house,
      cuspSignName: cusp.signName,
      cuspSignLord: cusp.signLord,
      cuspSubLord: cusp.subLord,
      levelA,
      levelB,
      levelC,
      levelD,
      allSignificators: allOrdered,
    };
  });

  // 4. Planet-centric signification summary (houses signified via Star Lord + own occupation/ownership + Node agent)
  const planets: KpPlanetRow[] = basePlanets.map((p) => {
    const starPlanet = basePlanets.find((x) => x.id === p.starLord)!;
    const starHouses = Array.from(
      new Set<number>([starPlanet.kpHouse, ...(ownedHousesByPlanet.get(starPlanet.id) ?? [])]),
    ).sort((a, b) => a - b);

    const ownHouses = Array.from(
      new Set<number>([p.kpHouse, ...(ownedHousesByPlanet.get(p.id) ?? [])]),
    ).sort((a, b) => a - b);

    // Rahu & Ketu act as agents for their sign lord, tight-orb/same-house conjoined planets & degree-aspecting planets
    let nodeAgentNote: string | null = null;
    const agentHouses: number[] = [];
    if (p.id === 'Rahu' || p.id === 'Ketu') {
      const signLordPos = basePlanets.find((x) => x.id === p.signLord)!;
      agentHouses.push(signLordPos.kpHouse, ...(ownedHousesByPlanet.get(p.signLord) ?? []));
      const { conjoined, aspecting } = resolveKpNodeAgentLinks({
        nodeId: p.id,
        nodeLon: p.longitude,
        nodeKpHouse: p.kpHouse,
        candidates: basePlanets.map((x) => ({
          id: x.id,
          longitude: x.longitude,
          kpHouse: x.kpHouse,
        })),
      });
      for (const conjId of conjoined) {
        const conjPos = basePlanets.find((x) => x.id === conjId);
        if (conjPos) agentHouses.push(conjPos.kpHouse, ...(ownedHousesByPlanet.get(conjId) ?? []));
      }
      for (const aspId of aspecting) {
        const aspPos = basePlanets.find((x) => x.id === aspId);
        if (aspPos) agentHouses.push(aspPos.kpHouse, ...(ownedHousesByPlanet.get(aspId) ?? []));
      }
      const parts: string[] = [];
      if (conjoined.length > 0) parts.push(`conjunct/same-house ${conjoined.join(', ')}`);
      if (aspecting.length > 0) parts.push(`degree-aspected by ${aspecting.join(', ')}`);
      parts.push(`sign-lord ${p.signLord}`);
      nodeAgentNote = `Agent for ${parts.join(' · ')}`;
    }

    const combined = Array.from(new Set<number>([...starHouses, ...ownHouses, ...agentHouses])).sort(
      (a, b) => a - b,
    );

    return {
      ...p,
      ownedHouses: ownedHousesByPlanet.get(p.id) ?? [],
      starLordHouses: starHouses,
      ownHouses,
      signifiedHouses: combined,
      nodeAgentNote,
    };
  });

  return {
    ayanamsaName,
    isKpAyanamsa,
    ayanamsaNotice:
      ayanamsaNoticeOverride ??
      (isKpAyanamsa
        ? 'Using authentic Krishnamurti (KP) Ayanamsa with exact Placidus house cusps.'
        : `Currently computed with ${ayanamsaName} Ayanamsa & Placidus cusps. Traditional KP practice recommends switching to Krishnamurti (KP) Ayanamsa.`),
    cusps,
    planets,
    houseSignificators,
    citation: 'KP Readers I–VI (Prof. K.S. Krishnamurti — Placidus Cuspal Sub-Lords & A–D Significators)',
  };
}

/**
 * Compute KP Ruling Planets (RP) for any moment & location.
 */
export function computeKpRulingPlanets(params: {
  queryDate: string;
  queryTime: string;
  placeName: string;
  timezoneLabel: string;
  ayanamsaName: string;
  vedicWeekday: number; // 0=Sun..6=Sat
  lagnaLon: number;
  moonLon: number;
  rahuLon: number;
  ketuLon: number;
  retrogradePlanets?: PlanetId[];
  combustPlanets?: PlanetId[];
  starLordByPlanet?: Partial<Record<PlanetId, PlanetId>>;
}): KpRulingPlanetsResult {
  const weekdayLords: SevenPlanetId[] = [
    'Sun',
    'Moon',
    'Mars',
    'Mercury',
    'Jupiter',
    'Venus',
    'Saturn',
  ];
  const dayLord: PlanetId = weekdayLords[params.vedicWeekday % 7];
  const lagna = resolveKpLords(params.lagnaLon);
  const moon = resolveKpLords(params.moonLon);
  const rahu = resolveKpLords(params.rahuLon);
  const ketu = resolveKpLords(params.ketuLon);

  const factors: Array<{ factor: string; planet: PlanetId; weight: number }> = [
    { factor: 'Lagna Star Lord', planet: lagna.starLord, weight: 5 },
    { factor: 'Lagna Sign Lord', planet: lagna.signLord, weight: 4 },
    { factor: 'Moon Star Lord', planet: moon.starLord, weight: 3 },
    { factor: 'Moon Sign Lord', planet: moon.signLord, weight: 2 },
    { factor: 'Day Lord (Vara)', planet: dayLord, weight: 1 },
    { factor: 'Lagna Sub-Lord', planet: lagna.subLord, weight: 2 },
    { factor: 'Moon Sub-Lord', planet: moon.subLord, weight: 1 },
    { factor: 'Lagna Sub-Sub-Lord', planet: lagna.subSubLord, weight: 1 },
    { factor: 'Moon Sub-Sub-Lord', planet: moon.subSubLord, weight: 0.5 },
  ];

  // Count frequency and weighted strength across all RP factors
  const map = new Map<PlanetId, { count: number; score: number; sources: string[] }>();
  for (const f of factors) {
    const prev = map.get(f.planet) ?? { count: 0, score: 0, sources: [] };
    prev.count += 1;
    prev.score = Number((prev.score + f.weight).toFixed(2));
    prev.sources.push(f.factor);
    map.set(f.planet, prev);
  }

  // Classical KP Ruling Planet Exclusions:
  // 1. Self-retrograde Tara Grahas
  // 2. Combust planets
  // 3. Planets sitting in the star of a retrograde Tara Graha (KP Reader VI rule)
  const retroSet = new Set<PlanetId>(
    (params.retrogradePlanets ?? []).filter((p) => p !== 'Rahu' && p !== 'Ketu'),
  );
  const combustSet = new Set<PlanetId>(params.combustPlanets ?? []);
  const starMap = params.starLordByPlanet ?? {};

  // Check if Rahu or Ketu acts as agent for any core RP (including filtered-out RPs)
  const coreSet = new Set<PlanetId>(map.keys());
  const nodeSubstitutions: string[] = [];
  const nodeSubstitutionPlanets: PlanetId[] = [];
  const nodeSubEntries: Array<{ planet: PlanetId; count: number; score: number; sources: string[] }> = [];

  if (coreSet.has(rahu.signLord) || coreSet.has(rahu.starLord)) {
    const targets = Array.from(new Set([rahu.signLord, rahu.starLord].filter((x) => coreSet.has(x))));
    nodeSubstitutions.push(
      `Rahu (${rahu.signName}, star of ${rahu.starLord}) represents RP ${targets.join(' / ')}`,
    );
    nodeSubstitutionPlanets.push('Rahu');
    if (!map.has('Rahu') && !retroSet.has(rahu.starLord)) {
      nodeSubEntries.push({
        planet: 'Rahu',
        count: targets.length,
        score: 2,
        sources: [`Node Substitute for ${targets.join('/')}`],
      });
    }
  }
  if (coreSet.has(ketu.signLord) || coreSet.has(ketu.starLord)) {
    const targets = Array.from(new Set([ketu.signLord, ketu.starLord].filter((x) => coreSet.has(x))));
    nodeSubstitutions.push(
      `Ketu (${ketu.signName}, star of ${ketu.starLord}) represents RP ${targets.join(' / ')}`,
    );
    nodeSubstitutionPlanets.push('Ketu');
    if (!map.has('Ketu') && !retroSet.has(ketu.starLord)) {
      nodeSubEntries.push({
        planet: 'Ketu',
        count: targets.length,
        score: 2,
        sources: [`Node Substitute for ${targets.join('/')}`],
      });
    }
  }

  const ranked = Array.from(map.entries())
    .map(([planet, stats]) => ({
      planet,
      count: stats.count,
      score: stats.score,
      sources: stats.sources,
    }))
    .sort((a, b) => b.score - a.score || b.count - a.count);

  const excludedRetrogradePlanets = ranked
    .filter((r) => retroSet.has(r.planet))
    .map((r) => r.planet);
  const excludedRetroStarPlanets = ranked
    .filter((r) => {
      if (retroSet.has(r.planet)) return false;
      const sl = starMap[r.planet];
      return Boolean(sl && retroSet.has(sl));
    })
    .map((r) => r.planet);
  const excludedCombustPlanets = ranked
    .filter((r) => combustSet.has(r.planet))
    .map((r) => r.planet);

  const retroStarSet = new Set<PlanetId>(excludedRetroStarPlanets);

  const coreFiltered = ranked.filter(
    (r) => !retroSet.has(r.planet) && !retroStarSet.has(r.planet) && !combustSet.has(r.planet),
  );
  const filteredWithNodes = [...coreFiltered, ...nodeSubEntries].sort(
    (a, b) => b.score - a.score || b.count - a.count,
  );

  return {
    queryDate: params.queryDate,
    queryTime: params.queryTime,
    placeName: params.placeName,
    timezoneLabel: params.timezoneLabel,
    ayanamsaName: params.ayanamsaName,
    dayLord,
    lagnaSignName: lagna.signName,
    lagnaDegreeFormatted: formatDms(normalizeDegrees(params.lagnaLon) % 30).formatted,
    lagnaSignLord: lagna.signLord,
    lagnaStarLord: lagna.starLord,
    lagnaSubLord: lagna.subLord,
    lagnaSubSubLord: lagna.subSubLord,
    moonSignName: moon.signName,
    moonDegreeFormatted: formatDms(normalizeDegrees(params.moonLon) % 30).formatted,
    moonSignLord: moon.signLord,
    moonStarLord: moon.starLord,
    moonSubLord: moon.subLord,
    moonSubSubLord: moon.subSubLord,
    rankedRulingPlanets: ranked,
    excludedRetrogradePlanets,
    excludedRetroStarPlanets,
    excludedCombustPlanets,
    nodeSubstitutionPlanets,
    filteredRulingPlanets: filteredWithNodes.length > 0 ? filteredWithNodes : ranked,
    nodeSubstitutions,
    citation: 'KP Reader VI (Ruling Planets — Lagna, Moon SSL & Vara with Retrograde, Retro-Star, Combust Exclusions & Node Substitutes)',
  };
}
