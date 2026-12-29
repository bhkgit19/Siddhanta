import type {
  AscendantInfo,
  PlanetId,
  PlanetPosition,
  SarvatobhadraCell,
  SarvatobhadraDeepAnalysis,
  SarvatobhadraResult,
  SbcDomainForecast,
  SbcNatalPlanetVedhaRow,
  SbcPairCombination,
  SbcPlanetMotionEntry,
  SbcPlanetMotionState,
  SbcRayMode,
  SbcSensitiveStarEval,
  SbcSwaraAnalysis,
} from '../shared/types.ts';

const SLOW_CLIMATE_PLANETS = new Set<PlanetId>(['Saturn', 'Jupiter', 'Rahu', 'Ketu']);

const SIGN_LORDS: PlanetId[] = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

const EXALTATION_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6,
};
const DEBILITATION_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0,
};
const OWN_SIGNS: Partial<Record<PlanetId, number[]>> = {
  Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10],
};

// Classical BPHS Naisargika (natural) friendship table for transit dispositor & inimical-aspect checks
const NATURAL_FRIENDS: Partial<Record<PlanetId, Set<PlanetId>>> = {
  Sun: new Set(['Moon', 'Mars', 'Jupiter']),
  Moon: new Set(['Sun', 'Mercury']),
  Mars: new Set(['Sun', 'Moon', 'Jupiter']),
  Mercury: new Set(['Sun', 'Venus']),
  Jupiter: new Set(['Sun', 'Moon', 'Mars']),
  Venus: new Set(['Mercury', 'Saturn']),
  Saturn: new Set(['Mercury', 'Venus']),
};
const NATURAL_ENEMIES: Partial<Record<PlanetId, Set<PlanetId>>> = {
  Sun: new Set(['Venus', 'Saturn']),
  Moon: new Set([]),
  Mars: new Set(['Mercury']),
  Mercury: new Set(['Moon']),
  Jupiter: new Set(['Mercury', 'Venus']),
  Venus: new Set(['Sun', 'Moon']),
  Saturn: new Set(['Sun', 'Moon', 'Mars']),
};
const HYBRID_3_RAY_PLANETS = new Set<PlanetId>(['Sun', 'Moon', 'Rahu', 'Ketu']);

function getFriendshipModifier(
  id: PlanetId,
  lon: number,
  alreadyStrongDignity: boolean,
): { mult: number; label: string | null } {
  const signIdx = Math.floor(normDeg(lon) / 30) % 12;
  const lord = SIGN_LORDS[signIdx];
  if (!lord || lord === id || alreadyStrongDignity) return { mult: 1.0, label: null };
  if (NATURAL_FRIENDS[id]?.has(lord)) return { mult: 1.06, label: `Friend sign (Mitra: ${lord})` };
  if (NATURAL_ENEMIES[id]?.has(lord)) return { mult: 0.88, label: `Enemy sign (Shatru: ${lord})` };
  return { mult: 1.0, label: null };
}

function getInimicalTransitAspects(
  targetId: PlanetId,
  targetLon: number,
  allTransits: Array<{ id: PlanetId; longitude: number; speedLon: number }>,
): PlanetId[] {
  const enemies = NATURAL_ENEMIES[targetId];
  if (!enemies || enemies.size === 0) return [];
  const targetSign = Math.floor(normDeg(targetLon) / 30) % 12;
  const attackers: PlanetId[] = [];
  for (const other of allTransits) {
    if (other.id === targetId || !enemies.has(other.id)) continue;
    const otherSign = Math.floor(normDeg(other.longitude) / 30) % 12;
    const dist = ((targetSign - otherSign + 12) % 12) + 1;
    const castsAspect =
      dist === 7 ||
      (other.id === 'Mars' && (dist === 4 || dist === 8)) ||
      (other.id === 'Jupiter' && (dist === 5 || dist === 9)) ||
      (other.id === 'Saturn' && (dist === 3 || dist === 10));
    if (castsAspect) attackers.push(other.id);
  }
  return attackers;
}

function nak28ToNak27Approx(n28: number): number {
  if (n28 <= 20) return n28;
  if (n28 === 21) return 20; // Abhijit overlaps end of Uttara Ashadha / start of Shravana
  return n28 - 1;
}

const NAK_27_NAMES: string[] = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
  'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra',
  'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha',
  'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

function normDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function angularDist(a: number, b: number): number {
  const d = Math.abs(normDeg(a) - normDeg(b));
  return d > 180 ? 360 - d : d;
}

function getTransitDignityFactor(id: PlanetId, lon: number): { mult: number; label: string | null } {
  const signIdx = Math.floor(normDeg(lon) / 30) % 12;
  if (EXALTATION_SIGN[id] === signIdx) return { mult: 1.25, label: 'Exalted' };
  if (DEBILITATION_SIGN[id] === signIdx) return { mult: 0.78, label: 'Debilitated' };
  if (OWN_SIGNS[id]?.includes(signIdx)) return { mult: 1.12, label: 'Own sign' };
  return { mult: 1.0, label: null };
}

function isCombustTransit(id: PlanetId, lon: number, sunLon: number, isRetro: boolean): boolean {
  if (id === 'Sun' || id === 'Rahu' || id === 'Ketu') return false;
  const dist = angularDist(lon, sunLon);
  const orb =
    id === 'Moon' ? 12 :
    id === 'Mars' ? 17 :
    id === 'Mercury' ? (isRetro ? 12 : 14) :
    id === 'Jupiter' ? 11 :
    id === 'Venus' ? (isRetro ? 8 : 10) :
    15; // Saturn
  return dist <= orb;
}

function getGandantaJunction(lon: number): string | null {
  const n = normDeg(lon);
  const orb = 10 / 3; // 3°20' exact Nakshatra Pada edge
  if (n >= 360 - orb || n <= orb) return 'Revati–Ashwini Gandanta';
  if (Math.abs(n - 120) <= orb) return 'Ashlesha–Magha Gandanta';
  if (Math.abs(n - 240) <= orb) return 'Jyeshtha–Mula Gandanta';
  return null;
}

function getNak27Index(lon: number): number {
  return Math.floor(normDeg(lon) / (360 / 27)) % 27;
}

function nak27ToNak28Approx(n27: number): number {
  return n27 <= 20 ? n27 : n27 + 1;
}

/**
 * Classical Latta (Star-Kick) offsets in 27-nakshatra scheme per Narada Samhita / Muhurta Chintamani.
 * Forward kicks: Sun 12th, Mars 3rd, Jupiter 6th, Saturn 8th.
 * Backward kicks: Moon 22nd, Mercury 7th, Venus 5th, Rahu 9th.
 */
function buildLattaKickMap(
  transitPlanets: Array<{ id: PlanetId; longitude: number; speedLon: number }>,
): Map<number, string[]> {
  const forward: Partial<Record<PlanetId, number>> = { Sun: 12, Mars: 3, Jupiter: 6, Saturn: 8 };
  const backward: Partial<Record<PlanetId, number>> = { Moon: 22, Mercury: 7, Venus: 5, Rahu: 9 };
  const map = new Map<number, string[]>();
  const push = (n27: number, label: string) => {
    const arr = map.get(n27) ?? [];
    arr.push(label);
    map.set(n27, arr);
  };
  for (const tp of transitPlanets) {
    const n27 = getNak27Index(tp.longitude);
    const f = forward[tp.id];
    if (f) push((n27 + f - 1) % 27, `${tp.id} (${f}th fwd)`);
    const b = backward[tp.id];
    if (b) push((n27 - (b - 1) + 27) % 27, `${tp.id} (${b}th bwd)`);
  }
  return map;
}

// Classical approximate mean sidereal daily motion (deg/day) for speed-state classification
const MEAN_SPEED_DEG_DAY: Record<PlanetId, number> = {
  Sun: 0.9856,
  Moon: 13.176,
  Mars: 0.524,
  Mercury: 1.383,
  Jupiter: 0.083,
  Venus: 1.2,
  Saturn: 0.033,
  Rahu: 0.053,
  Ketu: 0.053,
};

// Base classical SBC potency weight (slow outer planets define major events; fast planets act as sharp triggers)
const BASE_PLANET_WEIGHT: Record<PlanetId, number> = {
  Saturn: 3.0,
  Jupiter: 3.0,
  Rahu: 2.6,
  Ketu: 2.4,
  Mars: 2.0,
  Sun: 1.6,
  Venus: 1.4,
  Mercury: 1.2,
  Moon: 1.0,
};

const NATAL_PLANET_DOMAINS: Record<PlanetId, string> = {
  Sun: 'authority, career leadership, confidence & father',
  Moon: 'mind, emotions, home & daily wellbeing',
  Mars: 'energy, initiative, courage, property & conflict',
  Mercury: 'speech, business, contracts, learning & logic',
  Jupiter: 'wisdom, growth, finances, mentors & children',
  Venus: 'relationships, harmony, comfort, art & luxury',
  Saturn: 'discipline, career foundations, delays & resilience',
  Rahu: 'ambition, foreign/tech themes & unconventional shifts',
  Ketu: 'detachment, insight, specialization & spiritual focus',
};

const PAIR_YOGA_DEFS: Array<{
  pair: [PlanetId, PlanetId];
  comboName: string;
  tone: SbcPairCombination['tone'];
  interpretation: string;
}> = [
  {
    pair: ['Saturn', 'Rahu'],
    comboName: 'Shani–Rahu Restructuring',
    tone: 'Caution',
    interpretation:
      'Sustained pressure meets sudden unpredictability: expect systemic restructuring, sharp pivots, or breaking out of rigid routines—avoid shortcuts and keep written backups.',
  },
  {
    pair: ['Saturn', 'Mars'],
    comboName: 'Shani–Mangal Friction',
    tone: 'Caution',
    interpretation:
      'Heavy resistance meets fiery drive: high risk of frustration, disputes, overwork, or physical strain. Channel energy into patient, methodical effort instead of forcing speed.',
  },
  {
    pair: ['Jupiter', 'Venus'],
    comboName: 'Guru–Shukra Blessing',
    tone: 'Favorable',
    interpretation:
      'Double benefic grace: strongly supports agreements, partnerships, marriage/family warmth, creative success, financial ease, and goodwill from mentors or allies.',
  },
  {
    pair: ['Jupiter', 'Saturn'],
    comboName: 'Guru–Shani Karma Yoga',
    tone: 'Mixed',
    interpretation:
      'Expansion meets discipline: classic timing for durable career milestones, promotions earned through effort, property commitments, and mature long-term decisions.',
  },
  {
    pair: ['Jupiter', 'Mercury'],
    comboName: 'Guru–Budha Wisdom Link',
    tone: 'Favorable',
    interpretation:
      'Sharpens judgment, negotiations, contracts, writing, exams, and smart financial planning—ideal for finalizing well-researched deals.',
  },
  {
    pair: ['Sun', 'Rahu'],
    comboName: 'Surya–Rahu Scrutiny',
    tone: 'Caution',
    interpretation:
      'Visibility with eclipse-like volatility: watch ego clashes with authority figures, reputation sensitivity, or abrupt policy/role changes.',
  },
  {
    pair: ['Mars', 'Rahu'],
    comboName: 'Mangal–Rahu Surge',
    tone: 'Caution',
    interpretation:
      'Bold impulsivity and rapid turns: favors decisive breakthroughs only when tempered with caution around travel, machinery, surgery, and heated arguments.',
  },
  {
    pair: ['Moon', 'Saturn'],
    comboName: 'Chandra–Shani Heaviness',
    tone: 'Caution',
    interpretation:
      'Heightens fatigue, sober reflection, or emotional distance—protect sleep, lean on trusted routines, and avoid reading permanent doom into a passing dip.',
  },
  {
    pair: ['Moon', 'Jupiter'],
    comboName: 'Chandra–Guru Gajakesari Ray',
    tone: 'Favorable',
    interpretation:
      'Warmth, reassurance, and clear intuition: cushions stress cleanly and invites supportive family news or constructive advice.',
  },
];

export function classifySbcMotion(
  id: PlanetId,
  speedLon: number,
  isRetro: boolean,
  isStationary: boolean,
): { motionState: SbcPlanetMotionState; multiplier: number; impactNote: string } {
  if (isStationary) {
    return {
      motionState: 'Stambhana (Stationary)',
      multiplier: 1.8,
      impactNote: 'Pinpoint peak intensity — events triggered by this planet lock in sharply around this date.',
    };
  }
  if (isRetro) {
    return {
      motionState: 'Vakra (Retrograde)',
      multiplier: 1.4,
      impactNote: 'Right diagonal ray dominates — expect delays, revisions, returns to past themes, or second chances.',
    };
  }
  if (id === 'Sun' || id === 'Moon') {
    const ratio = Math.abs(speedLon) / MEAN_SPEED_DEG_DAY[id];
    if (ratio >= 1.04) {
      return {
        motionState: 'Sheeghra (Fast)',
        multiplier: 1.1,
        impactNote: 'Swift trigger moving faster than average — quick day-level delivery.',
      };
    }
    return {
      motionState: 'Sama (Normal)',
      multiplier: 1.0,
      impactNote: 'Steady daily motion delivering timely, clean triggers.',
    };
  }
  const ratio = Math.abs(speedLon) / MEAN_SPEED_DEG_DAY[id];
  if (ratio >= 1.35) {
    return {
      motionState: 'Atichara (Accelerated)',
      multiplier: 1.25,
      impactNote: 'Accelerated motion — sudden leaps, rushed developments, or early arrivals of results.',
    };
  }
  if (ratio >= 1.12) {
    return {
      motionState: 'Sheeghra (Fast)',
      multiplier: 1.1,
      impactNote: 'Above-average speed — crisper, more noticeable short-term execution.',
    };
  }
  if (ratio <= 0.65) {
    return {
      motionState: 'Manda (Slow)',
      multiplier: 1.2,
      impactNote: 'Lingering slow motion — prolonged, persistent influence on pierced stars.',
    };
  }
  return {
    motionState: 'Sama (Normal)',
    multiplier: 1.0,
    impactNote: 'Balanced average motion delivering steady, predictable results.',
  };
}

function getStatusFromLists(
  benCount: number,
  malCount: number,
): 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear' {
  if (benCount > 0 && malCount > 0) return 'Mixed Vedha';
  if (benCount > 0) return 'Protected (Shubha)';
  if (malCount > 0) return 'Afflicted (Papa)';
  return 'Clear';
}

function extractVowelFromName(
  rawName: string,
): { vowelChar: string; matchLabel: string; isInitialVowel: boolean } | null {
  const upper = rawName.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (!upper) return null;
  const twoCharVowels: Array<[string, string]> = [
    ['AA', 'Aa'],
    ['EE', 'Ee'],
    ['OO', 'Oo'],
    ['AI', 'Ai'],
    ['AU', 'Au'],
    ['RI', 'Ri'],
    ['AM', 'Am'],
    ['AH', 'Ah'],
  ];
  for (const [pat, label] of twoCharVowels) {
    if (upper.startsWith(pat)) return { vowelChar: pat, matchLabel: label, isInitialVowel: true };
  }
  // Check first vowel anywhere in name if consonant-initial
  const m = /(AA|EE|OO|AI|AU|RI|[AEIOU])/.exec(upper);
  if (!m) return null;
  const token = m[1];
  const map: Record<string, string> = {
    A: 'A',
    AA: 'Aa',
    E: 'E',
    EE: 'Ee',
    I: 'I',
    O: 'O',
    OO: 'Oo',
    U: 'U',
    AI: 'Ai',
    AU: 'Au',
    RI: 'Ri',
  };
  return { vowelChar: token, matchLabel: map[token] ?? token, isInitialVowel: m.index === 0 };
}

function findPairsInPlanetSet(
  targetLabel: string,
  presentPlanets: Set<PlanetId>,
  idPrefix: string,
): SbcPairCombination[] {
  if (presentPlanets.size < 2) return [];
  const found: SbcPairCombination[] = [];
  for (const def of PAIR_YOGA_DEFS) {
    const [a, b] = def.pair;
    if (presentPlanets.has(a) && presentPlanets.has(b)) {
      found.push({
        id: `${idPrefix}-${a}-${b}`,
        targetLabel,
        planets: [a, b],
        comboName: def.comboName,
        tone: def.tone,
        interpretation: `${def.interpretation} (Both ${a} & ${b} converge on ${targetLabel}.)`,
      });
    }
  }
  return found;
}

export interface ComputeSbcDeepInput {
  grid: SarvatobhadraCell[][];
  nakshatraNames28: string[];
  getNak28: (lon: number) => number;
  natalAscendant: AscendantInfo;
  natalPlanets: PlanetPosition[];
  transitPlanets: Array<{ id: PlanetId; longitude: number; speedLon: number }>;
  nodeMode: 'true' | 'mean';
  transitMoonWaxing: boolean;
  mercuryAfflicted: boolean;
  isTransitBenefic: (id: PlanetId) => boolean;
  isStationaryFn: (id: PlanetId, speedLon: number) => boolean;
  janmaNak28: number;
  nameSound: string;
  targetVedhaSummary: SarvatobhadraResult['targetVedhaSummary'];
  sbcRayMode?: SbcRayMode;
}

export function computeSarvatobhadraDeepAnalysis(
  input: ComputeSbcDeepInput,
): SarvatobhadraDeepAnalysis {
  const {
    grid,
    nakshatraNames28,
    getNak28,
    natalAscendant,
    natalPlanets,
    transitPlanets,
    nodeMode,
    transitMoonWaxing,
    mercuryAfflicted,
    isTransitBenefic,
    isStationaryFn,
    janmaNak28,
    nameSound,
    targetVedhaSummary,
    sbcRayMode = '2-ray',
  } = input;

  // Build planet motion map (with dignity, combustion & Gandanta modifiers)
  const transitSunLon = transitPlanets.find((tp) => tp.id === 'Sun')?.longitude ?? 0;
  const gandantaByPlanet = new Map<PlanetId, string>();
  const lattaKickMap = buildLattaKickMap(transitPlanets);

  const motionByPlanet = new Map<PlanetId, SbcPlanetMotionEntry>();
  const planetMotions: SbcPlanetMotionEntry[] = transitPlanets.map((tp) => {
    const isRetro =
      (tp.id === 'Rahu' || tp.id === 'Ketu') && nodeMode === 'mean' ? true : tp.speedLon < 0;
    const isStationary =
      (tp.id === 'Rahu' || tp.id === 'Ketu') && nodeMode === 'mean'
        ? false
        : isStationaryFn(tp.id, tp.speedLon);
    const { motionState, multiplier, impactNote } = classifySbcMotion(
      tp.id,
      tp.speedLon,
      isRetro,
      isStationary,
    );
    const n28 = getNak28(tp.longitude);
    const isBen = isTransitBenefic(tp.id);
    const nature: 'Shubha (Benefic)' | 'Papa (Malefic)' = isBen
      ? 'Shubha (Benefic)'
      : 'Papa (Malefic)';
    const reasonParts: string[] = [];
    if (tp.id === 'Moon') {
      reasonParts.push(
        transitMoonWaxing
          ? 'Waxing Moon (Shukla Paksha) acts as Shubha'
          : 'Waning Moon (Krishna Paksha) acts as Papa',
      );
    } else if (tp.id === 'Mercury') {
      reasonParts.push(
        mercuryAfflicted
          ? 'Conjunct a malefic (≤8°) — temporarily acts as Papa'
          : 'Unafflicted Mercury acts as Shubha',
      );
    } else {
      reasonParts.push(isBen ? 'Natural benefic' : 'Natural malefic');
    }

    const dignity = getTransitDignityFactor(tp.id, tp.longitude);
    if (dignity.label) reasonParts.push(dignity.label);

    const friendship = getFriendshipModifier(tp.id, tp.longitude, dignity.mult > 1.0);
    if (friendship.label) reasonParts.push(friendship.label);

    const inimicalAspectors = getInimicalTransitAspects(tp.id, tp.longitude, transitPlanets);
    const enemyAspectMult = inimicalAspectors.length > 0 ? 0.9 : 1.0;
    if (inimicalAspectors.length > 0) {
      reasonParts.push(`Aspected by enemy ${inimicalAspectors.join('/')}`);
    }

    const combust = isCombustTransit(tp.id, tp.longitude, transitSunLon, isRetro);
    const combMult = combust ? 0.72 : 1.0;
    if (combust) reasonParts.push('Combust (Astangata)');

    const gandantaLabel = getGandantaJunction(tp.longitude);
    if (gandantaLabel) {
      gandantaByPlanet.set(tp.id, gandantaLabel);
      reasonParts.push(gandantaLabel);
    }

    const rayWeight = Number(
      (BASE_PLANET_WEIGHT[tp.id] * multiplier * dignity.mult * friendship.mult * enemyAspectMult * combMult).toFixed(2),
    );
    const entry: SbcPlanetMotionEntry = {
      planet: tp.id,
      nakshatra28Index: n28,
      nakshatra28Name: nakshatraNames28[n28],
      speedDegPerDay: Number(tp.speedLon.toFixed(4)),
      motionState,
      rayWeight,
      nature,
      natureReason: reasonParts.join(' · '),
      activeRaysLabel:
        sbcRayMode === '3-ray' || (sbcRayMode === 'hybrid-3-ray' && HYBRID_3_RAY_PLANETS.has(tp.id))
          ? sbcRayMode === 'hybrid-3-ray'
            ? 'Front + Left + Right (Hybrid 3-Ray)'
            : 'Front + Left + Right (Full 3-Ray)'
          : isRetro
            ? 'Front + Right (Retrograde)'
            : 'Front + Left (Direct)',
      isSlowClimate: SLOW_CLIMATE_PLANETS.has(tp.id),
      isStationary,
      isRetrograde: isRetro,
      impactNote: gandantaLabel ? `${impactNote} Crossing ${gandantaLabel} — heightened volatility.` : impactNote,
    };
    motionByPlanet.set(tp.id, entry);
    return entry;
  });

  // Helper: locate cell for a given 28-nakshatra index
  const nakCellMap = new Map<number, SarvatobhadraCell>();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const idx = grid[r][c].nakshatraIndex28;
      if (idx !== undefined) nakCellMap.set(idx, grid[r][c]);
    }
  }

  // Evaluate any 28-nakshatra index (Direct Occupation x1.5 + incoming Vedha rays weighted by motion)
  const evalNak28 = (n28: number) => {
    const cell = nakCellMap.get(n28);
    const directOccupants = (cell?.transitingPlanets ?? []).map((p) => {
      const m = motionByPlanet.get(p)!;
      return {
        planet: p,
        nature: m.nature,
        motionState: m.motionState,
      };
    });

    const beneficVedha: string[] = [];
    const maleficVedha: string[] = [];
    const allPlanetsHere = new Set<PlanetId>();
    let weightedScore = 0;

    for (const occ of directOccupants) {
      const m = motionByPlanet.get(occ.planet)!;
      const w = m.rayWeight * 1.5; // Direct occupation (Samyukta) is stronger than projected ray
      weightedScore += occ.nature === 'Shubha (Benefic)' ? w : -w;
      allPlanetsHere.add(occ.planet);
    }

    const seenRay = new Set<string>();
    for (const v of cell?.vedhaFrom ?? []) {
      const m = motionByPlanet.get(v.planet);
      if (!m) continue;
      const shortRay = v.ray.split(' ')[0];
      const stnFlag = m.isStationary ? ', Stambhana' : m.isRetrograde ? ', Vakra' : '';
      const key = `${v.planet}-${shortRay}`;
      if (seenRay.has(key)) continue;
      seenRay.add(key);
      allPlanetsHere.add(v.planet);
      const label = `${v.planet} (${shortRay}${stnFlag})`;
      if (v.nature === 'Shubha (Benefic)') {
        beneficVedha.push(label);
        weightedScore += m.rayWeight;
      } else {
        maleficVedha.push(label);
        weightedScore -= m.rayWeight;
      }
    }

    const occBen = directOccupants.filter((o) => o.nature === 'Shubha (Benefic)').length;
    const occMal = directOccupants.filter((o) => o.nature === 'Papa (Malefic)').length;
    const status = getStatusFromLists(beneficVedha.length + occBen, maleficVedha.length + occMal);

    return {
      cell,
      directOccupants,
      beneficVedha,
      maleficVedha,
      allPlanetsHere,
      weightedScore: Number(weightedScore.toFixed(1)),
      status,
    };
  };

  // Update the 5 main targetVedhaSummary rows with directOccupants, status (incl. Samyukta), & weightedScore
  const directOccupationsSummary: string[] = [];
  for (const row of targetVedhaSummary) {
    let score = 0;
    const occSet = new Set<PlanetId>();
    let occBen = 0;
    let occMal = 0;
    const seen = new Set<string>();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = grid[r][c];
        const isMatch =
          (row.target === 'Janma Nakshatra' && cell.nakshatraIndex28 === janmaNak28) ||
          (row.target === 'Janma Rashi' && cell.subLabel === row.label) ||
          (row.target === 'Janma Tithi Group' && cell.tithiGroup === row.label) ||
          (row.target === 'Janma Weekday' && cell.natalTags.some((t) => t.startsWith('Janma Vara'))) ||
          (row.target === 'Name Sound (Akshara)' && cell.natalTags.some((t) => t.startsWith('Name Sound')));
        if (!isMatch) continue;
        for (const p of cell.transitingPlanets) {
          if (occSet.has(p)) continue;
          occSet.add(p);
          const m = motionByPlanet.get(p);
          if (m) {
            if (m.nature === 'Shubha (Benefic)') occBen++;
            else occMal++;
            score += (m.nature === 'Shubha (Benefic)' ? 1 : -1) * m.rayWeight * 1.5;
          }
        }
        for (const v of cell.vedhaFrom) {
          const k = `${v.planet}-${v.ray}`;
          if (seen.has(k)) continue;
          seen.add(k);
          const m = motionByPlanet.get(v.planet);
          if (m) {
            score += (v.nature === 'Shubha (Benefic)' ? 1 : -1) * m.rayWeight;
          }
        }
      }
    }
    row.directOccupants = Array.from(occSet);
    row.weightedScore = Number(score.toFixed(1));
    row.status = getStatusFromLists(
      row.beneficVedha.length + occBen,
      row.maleficVedha.length + occMal,
    );
    if (row.directOccupants.length > 0) {
      directOccupationsSummary.push(
        `${row.directOccupants.join(', ')} directly occupies ${row.target} (${row.label})`,
      );
    }
  }

  // 11 Classic SBC Sensitive Stars (28-Nakshatra Scheme + Lagna + Sun + Janma Rashi Lord)
  const lagnaNak28 = getNak28(natalAscendant.longitude);
  const sunPos = natalPlanets.find((p) => p.id === 'Sun');
  const sunNak28 = sunPos ? getNak28(sunPos.longitude) : janmaNak28;
  const moonPos = natalPlanets.find((p) => p.id === 'Moon');
  const moonNak27 = moonPos ? getNak27Index(moonPos.longitude) : 0;
  const rashiLordId = moonPos ? SIGN_LORDS[moonPos.signIndex] : 'Moon';
  const rashiLordPos = natalPlanets.find((p) => p.id === rashiLordId);
  const rashiLordNak28 = rashiLordPos ? getNak28(rashiLordPos.longitude) : janmaNak28;
  const vainashika27Idx = (moonNak27 + 21) % 27;
  const vainashika27As28 = nak27ToNak28Approx(vainashika27Idx);

  const starSpecs: Array<{
    id: string;
    role: string;
    countLabel: string;
    n28: number;
    lifeDomain: string;
    benEffect: string;
    malEffect: string;
    adviceBen: string;
    adviceMal: string;
  }> = [
    {
      id: 'janma',
      role: 'Janma',
      countLabel: '1st from Moon',
      n28: janmaNak28,
      lifeDomain: 'self, body, vitality & personal beginnings',
      benEffect: 'boosts confidence, physical ease, clarity, and personal momentum',
      malEffect: 'signals bodily strain, acute stress, restlessness, or personal delays',
      adviceBen: 'Start visible personal goals while clarity and energy are high.',
      adviceMal: 'Protect sleep, pace commitments, and avoid overexerting physically.',
    },
    {
      id: 'karma',
      role: 'Karma',
      countLabel: '10th from Moon',
      n28: (janmaNak28 + 9) % 28,
      lifeDomain: 'career, promotion, status & public duty',
      benEffect: 'opens doors to recognition, responsibility upgrades, and smooth execution at work',
      malEffect: 'creates workplace friction, heavier scrutiny, shifting bosses, or stalled deliverables',
      adviceBen: 'Present major work, pitch leadership, or lock in career milestones now.',
      adviceMal: 'Document decisions clearly, meet deadlines early, and stay diplomatic with authority.',
    },
    {
      id: 'sanghatika',
      role: 'Sanghatika',
      countLabel: '16th from Moon',
      n28: (janmaNak28 + 15) % 28,
      lifeDomain: 'alliances, partnerships, network & community',
      benEffect: 'brings cooperative allies, fruitful collaborations, and helpful social support',
      malEffect: 'brings team friction, unmet expectations with peers, or network misunderstandings',
      adviceBen: 'Reach out to key partners, clients, and collaborators for joint wins.',
      adviceMal: 'Clarify roles and terms in writing before trusting verbal promises.',
    },
    {
      id: 'samudayika',
      role: 'Samudayika',
      countLabel: '18th from Moon',
      n28: (janmaNak28 + 17) % 28,
      lifeDomain: 'cumulative fortune & major turning events',
      benEffect: 'triggers notable positive breaks where multiple efforts pay off together',
      malEffect: 'can trigger abrupt turning points, unexpected expenses, or sudden plan reversals',
      adviceBen: 'Consolidate gains and build long-term reserves around active opportunities.',
      adviceMal: 'Maintain financial and schedule buffers against sudden changes.',
    },
    {
      id: 'adhana',
      role: 'Adhana',
      countLabel: '19th from Moon',
      n28: (janmaNak28 + 18) % 28,
      lifeDomain: 'vitality, immune resilience & domestic wellbeing',
      benEffect: 'supports recovery, physical comfort, and steadier household wellbeing',
      malEffect: 'lowers stamina and calls for extra care with digestion, rest, and family health',
      adviceBen: 'Reinforce healthy routines and schedule preventive check-ups smoothly.',
      adviceMal: 'Prioritize nutrition, rest, and cautious pacing over late nights.',
    },
    {
      id: 'vainashika',
      role: 'Vainashika',
      countLabel: '23rd from Moon (28-star)',
      n28: (janmaNak28 + 22) % 28,
      lifeDomain: 'acute risk, losses, accidents & sharp obstacles',
      benEffect: 'acts as damage-control grace, softening potential losses or legal snags',
      malEffect: 'primary SBC danger marker: watch unexpected losses, disputes, travel risks, or injury caution',
      adviceBen: 'Resolve lingering liabilities proactively while protection buffers risk.',
      adviceMal: 'Avoid speculative bets, risky driving, or escalated confrontations; double-check contracts.',
    },
    {
      id: 'manasa',
      role: 'Manasa',
      countLabel: '25th from Moon',
      n28: (janmaNak28 + 24) % 28,
      lifeDomain: 'mental peace, stress load & intuition',
      benEffect: 'brings calm judgment, emotional reassurance, and clear creative thinking',
      malEffect: 'amplifies overthinking, anxiety, sleep disruption, or reactive mood swings',
      adviceBen: 'Ideal for strategy, study, writing, and calm life planning.',
      adviceMal: 'Pause before reacting to tense messages; simplify daily commitments.',
    },
    {
      id: 'abhisheka',
      role: 'Raj / Abhisheka',
      countLabel: '27th from Moon',
      n28: (janmaNak28 + 26) % 28,
      lifeDomain: 'honors, authority, breakthroughs & crowning success',
      benEffect: 'classic coronation ray: supports leadership wins, public honors, and long-awaited breakthroughs',
      malEffect: 'puts pressure on prestige or authority—extra humility and integrity protect standing',
      adviceBen: 'Step forward visibly; sign important mandates or launch flagship initiatives.',
      adviceMal: 'Keep ego low and let consistent results speak instead of chasing approval.',
    },
    {
      id: 'lagna',
      role: 'Lagna Star',
      countLabel: 'Natal Ascendant',
      n28: lagnaNak28,
      lifeDomain: 'physical body, appearance & direct life path',
      benEffect: 'enhances presence, vitality, and smoother personal alignment with surroundings',
      malEffect: 'adds physical tension, fatigue, or friction in direct day-to-day dealings',
      adviceBen: 'Favor direct personal meetings and self-initiated moves.',
      adviceMal: 'Conserve energy and stay grounded in practical routines.',
    },
    {
      id: 'surya',
      role: 'Surya Star',
      countLabel: 'Natal Sun',
      n28: sunNak28,
      lifeDomain: 'confidence, government, authority & father',
      benEffect: 'strengthens willpower, backing from superiors, and official approvals',
      malEffect: 'brings tension with bosses/institutions or health care for elders/father',
      adviceBen: 'Advance government, legal, or senior-management requests cleanly.',
      adviceMal: 'Check official filings carefully and avoid unnecessary friction with authorities.',
    },
    {
      id: 'rashi_lord',
      role: 'Rashi Lord Star',
      countLabel: `Moon-Sign Lord (${rashiLordId})`,
      n28: rashiLordNak28,
      lifeDomain: 'emotional resilience & Moon-sign protection',
      benEffect: 'strengthens your Moon sign’s ability to absorb outside pressure calmly',
      malEffect: 'weakens emotional buffering — small external stresses register more noticeably',
      adviceBen: 'Lean into steady, supportive routines while emotional grounding is strong.',
      adviceMal: 'Give yourself extra rest and avoid taking stressful news personally.',
    },
  ];

  const pairCombinations: SbcPairCombination[] = [];
  const multiLattaAlerts: string[] = [];
  const sensitiveStars: SbcSensitiveStarEval[] = starSpecs.map((spec) => {
    const ev = evalNak28(spec.n28);
    const nName = nakshatraNames28[spec.n28];
    const occParts = ev.directOccupants.map((o) =>
      `${o.planet} (${o.nature.split(' ')[0]}, ${o.motionState.split(' ')[0]})`,
    );
    const leadParts: string[] = [];
    if (occParts.length > 0) leadParts.push(`Directly occupied by ${occParts.join(', ')}`);
    if (ev.beneficVedha.length > 0) leadParts.push(`Shubha rays from ${ev.beneficVedha.join(', ')}`);
    if (ev.maleficVedha.length > 0) leadParts.push(`Papa rays from ${ev.maleficVedha.join(', ')}`);

    // Latta (Star-Kick) check on ALL 11 sensitive stars + multi-Latta (2+) red-flag escalation
    const targetN27 =
      spec.id === 'janma'
        ? moonNak27
        : spec.id === 'karma'
          ? (moonNak27 + 9) % 27
          : spec.id === 'vainashika'
            ? vainashika27Idx
            : nak28ToNak27Approx(spec.n28);
    const lattaHits = lattaKickMap.get(targetN27) ?? [];
    const lattaPenalty =
      lattaHits.length >= 2 ? lattaHits.length * 1.25 : lattaHits.length === 1 ? 0.5 : 0;
    const adjustedScore = Number((ev.weightedScore - lattaPenalty).toFixed(1));
    const finalStatus: SbcSensitiveStarEval['status'] =
      lattaHits.length >= 2 && ev.status === 'Clear'
        ? 'Afflicted (Papa)'
        : lattaHits.length >= 2 && ev.status === 'Protected (Shubha)'
          ? 'Mixed Vedha'
          : ev.status;

    const outcome =
      finalStatus === 'Protected (Shubha)'
        ? spec.benEffect
        : finalStatus === 'Afflicted (Papa)'
          ? spec.malEffect
          : finalStatus === 'Mixed Vedha'
            ? `mixed dynamic: ${spec.benEffect}, while also managing ${spec.malEffect}`
            : `unobstructed baseline around ${spec.lifeDomain}`;

    const advice =
      finalStatus === 'Afflicted (Papa)'
        ? spec.adviceMal
        : finalStatus === 'Mixed Vedha'
          ? `${spec.adviceBen} At the same time, ${spec.adviceMal.charAt(0).toLowerCase()}${spec.adviceMal.slice(1)}`
          : spec.adviceBen;

    const extraClassicalNotes: string[] = [];
    // Delivery style phrasing (Stambhana / Vakra / Atichara)
    const stnHere = Array.from(ev.allPlanetsHere).filter((p) => motionByPlanet.get(p)?.isStationary);
    const vakraHere = Array.from(ev.allPlanetsHere).filter(
      (p) => !motionByPlanet.get(p)?.isStationary && motionByPlanet.get(p)?.isRetrograde,
    );
    const atiHere = Array.from(ev.allPlanetsHere).filter(
      (p) => motionByPlanet.get(p)?.motionState === 'Atichara (Accelerated)',
    );
    if (stnHere.length > 0) {
      extraClassicalNotes.push(`Delivery: Stambhana lock-in (${stnHere.join(', ')}) — sharpest timing peak.`);
    } else if (vakraHere.length > 0) {
      extraClassicalNotes.push(
        `Delivery: Vakra pacing (${vakraHere.join(', ')}) — results arrive after pauses, revisions, or second attempts.`,
      );
    } else if (atiHere.length > 0) {
      extraClassicalNotes.push(
        `Delivery: Atichara pace (${atiHere.join(', ')}) — fast-moving or ahead-of-schedule outcomes.`,
      );
    }

    // Gandanta junction flag
    const gandantaHits = Array.from(ev.allPlanetsHere)
      .map((p) => (gandantaByPlanet.has(p) ? `${p} (${gandantaByPlanet.get(p)})` : null))
      .filter(Boolean);
    if (gandantaHits.length > 0) {
      extraClassicalNotes.push(`Gandanta alert: ${gandantaHits.join(', ')} — sharper volatility.`);
    }

    if (lattaHits.length >= 2) {
      const msg = `Multi-Latta red flag (${lattaHits.length} kicks) on ${spec.role} (${nName}): ${lattaHits.join(', ')}.`;
      multiLattaAlerts.push(msg);
      extraClassicalNotes.push(`Multi-Latta Red Flag (${lattaHits.length} strikes): ${lattaHits.join(', ')} — heightened caution even if Vedha looks mixed.`);
    } else if (lattaHits.length === 1) {
      extraClassicalNotes.push(`Latta kick confirmed: ${lattaHits[0]}.`);
    }

    // 27-star 22nd Vainashika cross-check when different from 28-star 23rd
    if (spec.id === 'vainashika' && vainashika27As28 !== spec.n28) {
      const altEv = evalNak28(vainashika27As28);
      if (altEv.status !== 'Clear') {
        extraClassicalNotes.push(
          `27-star 22nd Vainashika (${nakshatraNames28[vainashika27As28]}) is also ${altEv.status}.`,
        );
      }
    }

    const basePrediction =
      leadParts.length > 0
        ? `${leadParts.join(' · ')} on ${nName} — ${outcome}.`
        : `No active occupation or Vedha on ${nName} — ${outcome}.`;
    const prediction =
      extraClassicalNotes.length > 0
        ? `${basePrediction} ${extraClassicalNotes.join(' ')}`
        : basePrediction;

    // Detect pairwise combinations on high-value stars
    if (['janma', 'karma', 'vainashika', 'samudayika', 'abhisheka', 'sanghatika'].includes(spec.id)) {
      pairCombinations.push(
        ...findPairsInPlanetSet(`${spec.role} (${nName})`, ev.allPlanetsHere, `star-${spec.id}`),
      );
    }

    return {
      id: spec.id,
      role: spec.role,
      countLabel: spec.countLabel,
      nakshatra28Index: spec.n28,
      nakshatra28Name: nName,
      lifeDomain: spec.lifeDomain,
      directOccupants: ev.directOccupants,
      beneficVedha: ev.beneficVedha,
      maleficVedha: ev.maleficVedha,
      weightedScore: adjustedScore,
      status: finalStatus,
      prediction,
      advice,
    };
  });

  // Also detect pairwise combinations on non-nakshatra natal pillars (Rashi, Tithi, Vara, Name Sound)
  for (const p of targetVedhaSummary) {
    if (p.target === 'Janma Nakshatra') continue;
    const pSet = new Set<PlanetId>();
    for (const d of p.directOccupants ?? []) pSet.add(d);
    for (const b of p.beneficVedha) pSet.add(b.split(' ')[0] as PlanetId);
    for (const m of p.maleficVedha) pSet.add(m.split(' ')[0] as PlanetId);
    pairCombinations.push(
      ...findPairsInPlanetSet(`${p.target} (${p.label})`, pSet, `pillar-${p.target.replace(/\W+/g, '')}`),
    );
  }

  // Swara (Vowel) & Akshara (Consonant) Analysis
  const soundCells = grid.flat().filter((c) => c.natalTags.some((t) => t.startsWith('Name Sound')));
  const consBen = new Set<string>();
  const consMal = new Set<string>();
  for (const cell of soundCells) {
    for (const v of cell.vedhaFrom) {
      const tag = `${v.planet} (${v.ray.split(' ')[0]})`;
      if (v.nature === 'Shubha (Benefic)') consBen.add(tag);
      else consMal.add(tag);
    }
  }
  const consonantStatus = getStatusFromLists(consBen.size, consMal.size);

  const vowelInfo = extractVowelFromName(nameSound);
  let vowelLabel: string | null = null;
  const vowBen = new Set<string>();
  const vowMal = new Set<string>();
  if (vowelInfo) {
    const vowelCell = grid
      .flat()
      .find(
        (c) =>
          c.kind === 'vowel' &&
          c.label.toUpperCase() === vowelInfo.matchLabel.toUpperCase(),
      );
    if (vowelCell) {
      vowelLabel = `${vowelCell.label}${vowelCell.subLabel ? ` (${vowelCell.subLabel})` : ''}`;
      for (const v of vowelCell.vedhaFrom) {
        const tag = `${v.planet} (${v.ray.split(' ')[0]})`;
        if (v.nature === 'Shubha (Benefic)') vowBen.add(tag);
        else vowMal.add(tag);
      }
    }
  }
  const vowelStatus = getStatusFromLists(vowBen.size, vowMal.size);
  const swaraNotes: string[] = [];
  const upperSound = nameSound.trim().toUpperCase();
  if (upperSound.startsWith('SH')) {
    swaraNotes.push(
      `Note: "${nameSound}" (${upperSound.startsWith('SHR') ? 'SHR' : 'SH'}) uses the Sa cell as an approximate Latin mapping — verify against your traditional Devanagari syllable (Sha/Shra).`,
    );
  }
  if (vowelInfo) {
    swaraNotes.push(
      vowelInfo.isInitialVowel
        ? `Swara matched via initial vowel "${vowelInfo.matchLabel}".`
        : `Swara matched via embedded first vowel "${vowelInfo.matchLabel}" inside "${nameSound}" (secondary to the consonant Akshara).`,
    );
  } else {
    swaraNotes.push(
      `No vowel appeared in the "${nameSound}" sound prefix — only the consonant Akshara cell was evaluated.`,
    );
  }

  const baseSwaraText =
    consonantStatus === 'Afflicted (Papa)' || vowelStatus === 'Afflicted (Papa)'
      ? `Your name syllable ("${nameSound}") or core vowel (${vowelLabel ?? 'Swara'}) receives malefic Vedha — watch miscommunication, public scrutiny, or reputation sensitivity around brand/name-linked commitments.`
      : consonantStatus === 'Protected (Shubha)'
        ? `Your name syllable ("${nameSound}") is cleanly supported by Shubha Vedha — strong window for public visibility, announcements, contracts, and reputation growth.`
        : consonantStatus === 'Mixed Vedha' || vowelStatus === 'Mixed Vedha'
          ? `Active mixed Vedha on "${nameSound}" brings high visibility alongside careful messaging needs — double-check tone and written agreements.`
          : `Both your name syllable ("${nameSound}") and vowel (${vowelLabel ?? 'Swara'}) are unobstructed — steady, low-noise reputation baseline.`;

  const swaraAnalysis: SbcSwaraAnalysis = {
    nameSound,
    matchedSyllableLabel: soundCells.map((c) => c.label).join(', ') || nameSound,
    consonantStatus,
    consonantBenefics: Array.from(consBen),
    consonantMalefics: Array.from(consMal),
    vowelChar: vowelInfo?.vowelChar ?? null,
    vowelLabel,
    vowelStatus,
    vowelBenefics: Array.from(vowBen),
    vowelMalefics: Array.from(vowMal),
    interpretation: `${baseSwaraText} ${swaraNotes.join(' ')}`,
  };

  // Natal Planet Nakshatra Vedha Check (all 9 natal planets)
  const natalPlanetVedha: SbcNatalPlanetVedhaRow[] = natalPlanets.map((np) => {
    const n28 = getNak28(np.longitude);
    const ev = evalNak28(n28);
    const occNames = ev.directOccupants.map((o) => o.planet);
    const domain = NATAL_PLANET_DOMAINS[np.id];
    const effectSummary =
      ev.status === 'Protected (Shubha)'
        ? `Supports ${domain} smoothly.`
        : ev.status === 'Afflicted (Papa)'
          ? `Puts temporary strain or delays on ${domain}.`
          : ev.status === 'Mixed Vedha'
            ? `Mixes progress and friction around ${domain}.`
            : `Clear baseline for ${domain}.`;
    return {
      planet: np.id,
      nakshatra28Name: nakshatraNames28[n28],
      directOccupants: occNames,
      beneficVedha: ev.beneficVedha,
      maleficVedha: ev.maleficVedha,
      weightedScore: ev.weightedScore,
      status: ev.status,
      effectSummary,
    };
  });

  // Synthesize 6 Specific Life-Domain Forecasts
  const starById = new Map<string, SbcSensitiveStarEval>(sensitiveStars.map((s) => [s.id, s]));
  const pillarByTarget = new Map(targetVedhaSummary.map((p) => [p.target, p]));
  const natalStarByPlanet = new Map<PlanetId, SbcNatalPlanetVedhaRow>(
    natalPlanetVedha.map((r) => [r.planet, r]),
  );

  // Resolve whole-sign house lords from this chart's Lagna
  const findHouseLord = (house: number): PlanetId | null => {
    const match = natalPlanets.find((p) => (p.lordsHouses ?? []).includes(house));
    return match?.id ?? null;
  };

  const domainNatalPlanets: Record<SbcDomainForecast['id'], PlanetId[]> = {
    career: Array.from(new Set(['Saturn', 'Sun', findHouseLord(10)].filter(Boolean) as PlanetId[])),
    wealth: Array.from(
      new Set(['Jupiter', findHouseLord(2), findHouseLord(11)].filter(Boolean) as PlanetId[]),
    ),
    health: Array.from(new Set(['Sun', 'Moon', findHouseLord(1)].filter(Boolean) as PlanetId[])),
    relationships: Array.from(
      new Set(['Venus', 'Jupiter', findHouseLord(7)].filter(Boolean) as PlanetId[]),
    ),
    mind: Array.from(new Set(['Moon', 'Mercury', findHouseLord(4)].filter(Boolean) as PlanetId[])),
    reputation: Array.from(
      new Set(['Sun', 'Mercury', findHouseLord(9), findHouseLord(10)].filter(Boolean) as PlanetId[]),
    ),
  };

  const scoreToOutlook = (s: number): SbcDomainForecast['outlook'] => {
    if (s >= 4.0) return 'Favorable';
    if (s >= 1.5) return 'Supportive';
    if (s <= -4.0) return 'Caution';
    if (s <= -1.5) return 'Watchful';
    return 'Mixed';
  };

  const buildTriggers = (
    stars: SbcSensitiveStarEval[],
    pillars: Array<SarvatobhadraResult['targetVedhaSummary'][number] | undefined>,
    natalRows: SbcNatalPlanetVedhaRow[],
    extraTriggers: string[],
  ): string[] => {
    const out: string[] = [];
    for (const st of stars) {
      if (st.directOccupants.length > 0) {
        out.push(`${st.directOccupants.map((o) => o.planet).join('/')} ON ${st.role} (${st.nakshatra28Name})`);
      }
      if (st.beneficVedha.length > 0) {
        out.push(`${st.role}: +${st.beneficVedha.slice(0, 2).join(', ')}`);
      }
      if (st.maleficVedha.length > 0) {
        out.push(`${st.role}: -${st.maleficVedha.slice(0, 2).join(', ')}`);
      }
    }
    for (const p of pillars) {
      if (!p) continue;
      if ((p.directOccupants?.length ?? 0) > 0) {
        out.push(`${p.directOccupants!.join('/')} ON ${p.target} (${p.label})`);
      }
      if (p.beneficVedha.length > 0) out.push(`${p.target}: +${p.beneficVedha.slice(0, 1).join(', ')}`);
      if (p.maleficVedha.length > 0) out.push(`${p.target}: -${p.maleficVedha.slice(0, 1).join(', ')}`);
    }
    for (const nr of natalRows) {
      if (nr.directOccupants.length > 0) {
        out.push(`${nr.directOccupants.join('/')} ON Natal ${nr.planet}`);
      } else if (nr.beneficVedha.length > 0 || nr.maleficVedha.length > 0) {
        out.push(
          `Natal ${nr.planet}: ${nr.beneficVedha.length > 0 ? `+${nr.beneficVedha.length}` : ''}${
            nr.beneficVedha.length > 0 && nr.maleficVedha.length > 0 ? '/' : ''
          }${nr.maleficVedha.length > 0 ? `-${nr.maleficVedha.length}` : ''}`,
        );
      }
    }
    for (const ex of extraTriggers) out.push(ex);
    return out.slice(0, 8);
  };

  const makeDomain = (
    id: SbcDomainForecast['id'],
    domainTitle: string,
    starIds: string[],
    pillarTargets: Array<SarvatobhadraResult['targetVedhaSummary'][number]['target']>,
    posText: string,
    negText: string,
    mixText: string,
    posAdvice: string,
    negAdvice: string,
    includeSwaraVowel = false,
  ): SbcDomainForecast => {
    const stars = starIds.map((sid) => starById.get(sid)!).filter(Boolean);
    const pillars = pillarTargets.map((t) => pillarByTarget.get(t)).filter(Boolean);
    const natalRows = domainNatalPlanets[id]
      .map((pid) => natalStarByPlanet.get(pid))
      .filter((r): r is SbcNatalPlanetVedhaRow => Boolean(r));

    const extraTriggers: string[] = [];
    let swaraScore = 0;
    if (includeSwaraVowel && swaraAnalysis.vowelLabel) {
      const vBen = swaraAnalysis.vowelBenefics.length;
      const vMal = swaraAnalysis.vowelMalefics.length;
      swaraScore = (vBen - vMal) * 1.2;
      if (vBen > 0) extraTriggers.push(`Swara (${swaraAnalysis.vowelLabel}): +${vBen}`);
      if (vMal > 0) extraTriggers.push(`Swara (${swaraAnalysis.vowelLabel}): -${vMal}`);
    }

    // Match active pairwise Vedha yogas landing on this domain's stars or pillars
    const targetKeywords = [
      ...stars.map((s) => `${s.role} (`),
      ...pillars.filter(Boolean).map((p) => `${p!.target} (`),
    ];
    const matchingPairs = pairCombinations.filter((pc) =>
      targetKeywords.some((kw) => pc.targetLabel.startsWith(kw)),
    );
    for (const pc of matchingPairs.slice(0, 2)) {
      extraTriggers.push(`Yoga: ${pc.comboName}`);
    }

    const natalContribution = natalRows.reduce((acc, r) => acc + r.weightedScore * 0.5, 0);
    const score = Number(
      (
        stars.reduce((acc, st) => acc + st.weightedScore, 0) +
        pillars.reduce((acc, p) => acc + (p?.weightedScore ?? 0), 0) +
        natalContribution +
        swaraScore
      ).toFixed(1),
    );
    const outlook = scoreToOutlook(score);
    const triggers = buildTriggers(stars, pillars, natalRows, extraTriggers);
    const hasActivity = triggers.length > 0;

    const pairNote =
      hasActivity && matchingPairs.length > 0
        ? ` Active convergence: ${matchingPairs
            .slice(0, 2)
            .map((pc) => `${pc.comboName} on ${pc.targetLabel}`)
            .join('; ')}.`
        : '';

    const detailedPrediction = !hasActivity
      ? `No major Vedha or direct occupation touches ${domainTitle.toLowerCase()} markers right now — progress follows your existing Dasha and daily effort.`
      : `${
          outlook === 'Favorable' || outlook === 'Supportive'
            ? posText
            : outlook === 'Caution' || outlook === 'Watchful'
              ? negText
              : mixText
        }${pairNote}`;
    const actionAdvice =
      outlook === 'Caution' || outlook === 'Watchful' ? negAdvice : posAdvice;

    return {
      id,
      domainTitle,
      outlook,
      weightedScore: score,
      keyTriggers: triggers,
      detailedPrediction,
      actionAdvice,
    };
  };

  const domainForecasts: SbcDomainForecast[] = [
    makeDomain(
      'career',
      'Career, Status & Recognition',
      ['karma', 'abhisheka', 'surya'],
      ['Name Sound (Akshara)'],
      'Strong benefic rays illuminate your Karma (10th), Abhisheka (27th), and/or authority markers — prime window for promotions, leadership proposals, visible deliverables, and positive backing from superiors.',
      'Malefic rays press on your Karma, authority, or name-linked stars — expect heavier scrutiny, shifting priorities, slower approvals, or friction with bosses if pushing aggressively.',
      'Active push-pull in career: real visibility and opportunities arrive alongside tighter accountability. Deliver cleanly on commitments to convert pressure into advancement.',
      'Lead important presentations, formalize promotions, and publish key work while backing is strong.',
      'Put agreements in writing, double-check official submissions, and stay patient in hierarchy discussions.',
    ),
    makeDomain(
      'wealth',
      'Wealth, Cash Flow & Assets',
      ['samudayika'],
      ['Janma Tithi Group'],
      'Supportive Shubha rays bless your Tithi Group and Samudayika fortune star — smoother inflows, constructive financial agreements, and better value from purchases or investments.',
      'Papa rays pierce your Tithi Group or cumulative-fortune star — watch unexpected expenses, delayed receivables, budget leaks, or lower comfort returns.',
      'Money moves actively in both directions: opportunities to earn or settle dues coexist with surprise outflows. Keep spending deliberate.',
      'Lock in sound contracts, collect pending invoices, and earmark surplus into safe reserves.',
      'Pause speculative bets, verify invoices twice, and maintain extra cash cushion.',
    ),
    makeDomain(
      'health',
      'Health, Vitality & Safety',
      ['janma', 'adhana', 'vainashika', 'lagna'],
      ['Janma Weekday'],
      'Protective rays cushion your bodily, Adhana, and Weekday vitality markers — steadier stamina, smoother recovery, and lower friction on daily routines.',
      'Sharp malefic rays hit your bodily or Vainashika danger markers — heightened fatigue, acute stress, inflammation, or accident/travel sensitivity call for calm pacing.',
      'Moderate physical resilience where rest and preventive habits easily offset active pressure.',
      'Anchor consistent exercise, sleep, and preventive check-ups while recovery power is strong.',
      'Avoid risky travel or overexertion, prioritize deep sleep, and address minor symptoms promptly.',
    ),
    makeDomain(
      'relationships',
      'Relationships, Family & Partnerships',
      ['sanghatika'],
      ['Janma Rashi'],
      'Benefic support across your Rashi and Sanghatika (16th) stars nurtures warmth at home, smoother partnerships, cooperative allies, and easier reconciliation.',
      'Afflicting rays on your Rashi or alliance star may stir domestic tension, emotional distance, or unmet expectations with partners/peers.',
      'Dynamic social and family period: meaningful bonding is possible as long as expectations stay transparent.',
      'Invest in key conversations, collaborative deals, and quality family time.',
      'Listen first, clarify terms in writing, and avoid reacting sharply to passing misunderstandings.',
    ),
    makeDomain(
      'mind',
      'Mind, Focus & Emotional Clarity',
      ['manasa', 'janma', 'rashi_lord'],
      ['Janma Rashi'],
      'Your Manasa (25th) and lunar pillars enjoy calm benefic flow — crisp judgment, creative focus, good sleep quality, and grounded confidence.',
      'Pressure on your Manasa or Janma star can amplify overthinking, restlessness, mental fatigue, or pessimism about minor setbacks.',
      'Fluctuating mental energy: quiet focus unlocks insight, though crowded schedules can quickly feel draining.',
      'Use this clarity for strategic planning, study, writing, and long-horizon decisions.',
      'Simplify your calendar, reduce late-night screen load, and wait 24 hours before reactive replies.',
    ),
    makeDomain(
      'reputation',
      'Reputation, Legal & External Scrutiny',
      ['vainashika', 'abhisheka'],
      ['Name Sound (Akshara)'],
      'Your Akshara/Swara name markers are well-shielded — smooth public perception, lower dispute risk, and favorable reception for announcements or branding.',
      'Papa rays pierce your Name Sound, Swara vowel, or Vainashika star — watch rumors, legal/compliance friction, misread messages, or unwanted scrutiny.',
      'High visibility puts extra spotlight on words and paperwork; precision preserves goodwill.',
      'Launch announcements, negotiate terms, and grow public visibility with confidence.',
      'Review legal/written copy closely, avoid public arguments, and keep documentation airtight.',
      true,
    ),
  ];

  // Aggregate total weighted score (5 pillars + 0.25 * 10 sensitive stars — matches overallIntensityLabel)
  const pillarWeightedSum = targetVedhaSummary.reduce((acc, p) => acc + (p.weightedScore ?? 0), 0);
  const starWeightedSum = sensitiveStars.reduce((acc, s) => acc + s.weightedScore, 0);
  const totalWeightedScore = Number((pillarWeightedSum + starWeightedSum * 0.25).toFixed(1));
  const absTotal =
    Math.abs(pillarWeightedSum) +
    sensitiveStars.reduce((acc, s) => acc + Math.abs(s.weightedScore), 0) * 0.25;
  const stationaryCount = planetMotions.filter((m) => m.isStationary).length;
  const overallIntensityLabel: SarvatobhadraDeepAnalysis['overallIntensityLabel'] =
    stationaryCount >= 2 || absTotal >= 20
      ? 'High Intensity'
      : stationaryCount >= 1 || absTotal >= 12
        ? 'Elevated'
        : absTotal >= 5
          ? 'Moderate'
          : 'Calm';

  // Trishula Chakra Confirmation (1st, 9th, 15th, 21st stars from transiting Sun in 27-star scheme)
  const sunN27 = getNak27Index(transitSunLon);
  const trishulaOffsets = [0, 8, 14, 20];
  const trishulaIndices = trishulaOffsets.map((off) => (sunN27 + off) % 27);
  const trishulaSet = new Set(trishulaIndices);
  const cautionStars = trishulaIndices.map((idx, i) => `${NAK_27_NAMES[idx]} (${trishulaOffsets[i] + 1}${trishulaOffsets[i] === 0 ? 'st' : 'th'})`);
  const trishulaJanmaHit = trishulaSet.has(moonNak27);
  const trishulaOtherHits: string[] = [];
  if (trishulaSet.has((moonNak27 + 9) % 27)) trishulaOtherHits.push('Karma (10th)');
  if (trishulaSet.has(vainashika27Idx)) trishulaOtherHits.push('Vainashika (22nd)');
  const trishulaConfirmation: NonNullable<SarvatobhadraDeepAnalysis['trishulaConfirmation']> = {
    sunStarName: NAK_27_NAMES[sunN27],
    cautionStars,
    janmaHit: trishulaJanmaHit,
    otherHits: trishulaOtherHits,
    summary: trishulaJanmaHit
      ? `Caution: Janma Nakshatra (${NAK_27_NAMES[moonNak27]}) sits on a Trishula spoke from transiting Sun (${NAK_27_NAMES[sunN27]}).`
      : trishulaOtherHits.length > 0
        ? `Watchful: Trishula from Sun (${NAK_27_NAMES[sunN27]}) touches ${trishulaOtherHits.join(' & ')}.`
        : `Clear: Janma, Karma & Vainashika avoid the 4 Trishula caution stars from transiting Sun (${NAK_27_NAMES[sunN27]}).`,
  };

  const SIGN_NAMES_EN = [
    'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
  ];

  // Exact 8 Corner-Adjacent Pada Long-Diagonal Vedhas (passes corner vowel -> inner diagonals -> Purna -> opposite corner)
  const cornerSpecs: Array<{
    n27: number;
    pada: number;
    cornerVowel: string;
    oppositeCornerVowel: string;
  }> = [
    { n27: 21, pada: 4, cornerVowel: 'Ee', oppositeCornerVowel: 'Aa' }, // Shravana P4 -> [0][0]
    { n27: 22, pada: 1, cornerVowel: 'Ee', oppositeCornerVowel: 'Aa' }, // Dhanishta P1 -> [0][0]
    { n27: 1, pada: 4, cornerVowel: 'A', oppositeCornerVowel: 'I' },    // Bharani P4 -> [0][8]
    { n27: 2, pada: 1, cornerVowel: 'A', oppositeCornerVowel: 'I' },    // Krittika P1 -> [0][8]
    { n27: 8, pada: 4, cornerVowel: 'Aa', oppositeCornerVowel: 'Ee' },  // Ashlesha P4 -> [8][8]
    { n27: 9, pada: 1, cornerVowel: 'Aa', oppositeCornerVowel: 'Ee' },  // Magha P1 -> [8][8]
    { n27: 15, pada: 4, cornerVowel: 'I', oppositeCornerVowel: 'A' },   // Vishakha P4 -> [8][0]
    { n27: 16, pada: 1, cornerVowel: 'I', oppositeCornerVowel: 'A' },   // Anuradha P1 -> [8][0]
  ];

  const getPada = (lon: number): number => (Math.floor(normDeg(lon) / (360 / 108)) % 4) + 1;
  const getNavamshaSignIdx = (lon: number): number => Math.floor(normDeg(lon) / (360 / 108)) % 12;

  const cornerPadaVedhas: NonNullable<SarvatobhadraDeepAnalysis['cornerPadaVedhas']> = [];
  for (const tp of transitPlanets) {
    const n27 = getNak27Index(tp.longitude);
    const pada = getPada(tp.longitude);
    const match = cornerSpecs.find((cs) => cs.n27 === n27 && cs.pada === pada);
    if (!match) continue;
    const nature = isTransitBenefic(tp.id) ? 'Shubha (Benefic)' : 'Papa (Malefic)';
    cornerPadaVedhas.push({
      planet: tp.id,
      nature,
      nakshatraName: NAK_27_NAMES[n27],
      pada,
      cornerVowel: match.cornerVowel,
      oppositeCornerVowel: match.oppositeCornerVowel,
      hitsCenterPurna: true,
      diagonalNote: `${tp.id} (${NAK_27_NAMES[n27]} P${pada}) triggers the ${match.cornerVowel} → Purna → ${match.oppositeCornerVowel} long diagonal across the entire square.`,
    });
  }

  // Exact Navamsha-Level (Pada-to-Pada) Front Mirror Vedha across opposite perimeter cells
  const cellByCoord = (r: number, c: number) => grid[r]?.[c];
  const rashiHasVedha = new Set<number>();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = grid[r][c];
      if (cell.rashiIndex !== undefined && cell.vedhaFrom.length > 0) {
        rashiHasVedha.add(cell.rashiIndex);
      }
    }
  }

  const natalExactPadas: Array<{ label: string; n28: number; pada: number }> = [];
  if (moonPos) natalExactPadas.push({ label: 'Janma Nakshatra', n28: janmaNak28, pada: getPada(moonPos.longitude) });
  natalExactPadas.push({ label: 'Lagna Star', n28: lagnaNak28, pada: getPada(natalAscendant.longitude) });
  if (sunPos) natalExactPadas.push({ label: 'Surya Star', n28: sunNak28, pada: getPada(sunPos.longitude) });

  const navamshaPadaVedhas: NonNullable<SarvatobhadraDeepAnalysis['navamshaPadaVedhas']> = [];
  for (const tp of transitPlanets) {
    const srcN28 = getNak28(tp.longitude);
    const srcCell = nakCellMap.get(srcN28);
    if (!srcCell) continue;
    const oppR = srcCell.row === 0 ? 8 : srcCell.row === 8 ? 0 : srcCell.row;
    const oppC = srcCell.col === 0 ? 8 : srcCell.col === 8 ? 0 : srcCell.col;
    const oppCell = cellByCoord(oppR, oppC);
    if (!oppCell || oppCell.nakshatraIndex28 === undefined) continue;

    const srcPada = getPada(tp.longitude);
    const targetPada = 5 - srcPada; // Classical mirror: P1 <-> P4, P2 <-> P3
    const d9Idx = getNavamshaSignIdx(tp.longitude);
    const d9SignName = SIGN_NAMES_EN[d9Idx];
    const d9Hit = rashiHasVedha.has(d9Idx);
    const exactMatch = natalExactPadas.find(
      (np) => np.n28 === oppCell.nakshatraIndex28 && np.pada === targetPada,
    );
    const srcName = nakshatraNames28[srcN28];
    const tgtName = nakshatraNames28[oppCell.nakshatraIndex28];
    const nature = isTransitBenefic(tp.id) ? 'Shubha (Benefic)' : 'Papa (Malefic)';

    // Include notable hits (exact natal pada match, Navamsha sign receiving Vedha, or slow/outer planets)
    if (exactMatch || d9Hit || SLOW_CLIMATE_PLANETS.has(tp.id)) {
      navamshaPadaVedhas.push({
        planet: tp.id,
        nature,
        sourceLabel: `${srcName} P${srcPada}`,
        targetLabel: `${tgtName} P${targetPada}`,
        navamshaSign: d9SignName,
        navamshaSignReceivesVedha: d9Hit,
        hitsNatalExactPada: exactMatch ? `${exactMatch.label} (${tgtName} P${targetPada})` : null,
        note: exactMatch
          ? `Exact Pada strike on your ${exactMatch.label} (${tgtName} P${targetPada})${d9Hit ? ` · amplified (D-9 ${d9SignName} also under Vedha)` : ''}.`
          : d9Hit
            ? `Mirror Front Vedha onto ${tgtName} P${targetPada}, amplified because D-9 ${d9SignName} also receives SBC Vedha.`
            : `Slow-mover mirror Front Vedha from ${srcName} P${srcPada} onto ${tgtName} P${targetPada} (D-9 ${d9SignName}).`,
      });
    }
  }

  // Unified Cross-Enrichment Pass: wire Trishula, Corner Pada, Navamsha Exact Pada, Multi-Latta,
  // Gandanta, Delivery Pacing, and Dignity/Combustion/Friendship notes into BOTH Sensitive Stars & Life Domains.
  const modifierHintsForPlanets = (planets: PlanetId[]): string[] => {
    const notes: string[] = [];
    for (const p of planets) {
      const m = motionByPlanet.get(p);
      if (!m) continue;
      const flags: string[] = [];
      if (m.natureReason.includes('Exalted')) flags.push('exalted');
      if (m.natureReason.includes('Debilitated')) flags.push('debilitated');
      if (m.natureReason.includes('Combust')) flags.push('combust');
      if (m.natureReason.includes('Enemy sign')) flags.push('enemy sign');
      if (m.natureReason.includes('Aspected by enemy')) flags.push('enemy aspect');
      if (flags.length > 0) notes.push(`${p} (${flags.join(', ')})`);
    }
    return notes.slice(0, 3);
  };

  for (const st of sensitiveStars) {
    const notes: string[] = [];
    const starPlanets = Array.from(
      new Set<PlanetId>([
        ...st.directOccupants.map((o) => o.planet),
        ...st.beneficVedha.map((s) => s.split(' ')[0] as PlanetId),
        ...st.maleficVedha.map((s) => s.split(' ')[0] as PlanetId),
      ]),
    );

    const modHints = modifierHintsForPlanets(starPlanets);
    if (modHints.length > 0) {
      notes.push(`Strength context: ${modHints.join('; ')}.`);
    }

    // Trishula hit on Janma / Karma / Vainashika
    if (
      (st.id === 'janma' && trishulaConfirmation.janmaHit) ||
      (st.id === 'karma' && trishulaConfirmation.otherHits.some((h) => h.startsWith('Karma'))) ||
      (st.id === 'vainashika' && trishulaConfirmation.otherHits.some((h) => h.startsWith('Vainashika')))
    ) {
      st.weightedScore = Number((st.weightedScore - 0.75).toFixed(1));
      notes.push(`Trishula caution active from transiting Sun (${trishulaConfirmation.sunStarName}).`);
    }

    // Navamsha Exact Pada Strike on Janma / Lagna / Surya
    const exactNv = navamshaPadaVedhas.filter((nv) => {
      if (!nv.hitsNatalExactPada) return false;
      if (st.id === 'janma') return nv.hitsNatalExactPada.startsWith('Janma');
      if (st.id === 'lagna') return nv.hitsNatalExactPada.startsWith('Lagna');
      if (st.id === 'surya') return nv.hitsNatalExactPada.startsWith('Surya');
      return false;
    });
    if (exactNv.length > 0) {
      for (const nv of exactNv) {
        const delta = nv.nature === 'Shubha (Benefic)' ? 0.75 : -0.75;
        st.weightedScore = Number((st.weightedScore + delta).toFixed(1));
      }
      notes.push(
        `Navamsha exact pada: ${exactNv.map((n) => `${n.planet}${n.navamshaSignReceivesVedha ? ' (D-9+)' : ''}`).join(', ')}.`,
      );
    }

    if (notes.length > 0) {
      st.prediction = `${st.prediction} ${notes.join(' ')}`;
    }
  }

  // Propagate ALL active rules into the 6 Life Domains
  const domainStarMap: Record<SbcDomainForecast['id'], string[]> = {
    career: ['karma', 'abhisheka', 'surya'],
    wealth: ['samudayika'],
    health: ['janma', 'adhana', 'vainashika', 'lagna'],
    relationships: ['sanghatika'],
    mind: ['manasa', 'janma', 'rashi_lord'],
    reputation: ['vainashika', 'abhisheka'],
  };

  for (const df of domainForecasts) {
    const dStars = domainStarMap[df.id].map((id) => starById.get(id)).filter((s): s is SbcSensitiveStarEval => Boolean(s));
    const notes: string[] = [];
    const extraTrig: string[] = [];
    let adj = 0;

    // 1. Multi-Latta overlap on any star in this domain
    const multiHits = dStars.filter((s) => s.prediction.includes('Multi-Latta Red Flag'));
    if (multiHits.length > 0) {
      adj -= 1.0 * multiHits.length;
      extraTrig.push(`Multi-Latta (${multiHits.map((s) => s.role).join('/')})`);
      notes.push(`Multi-Latta red flag active on ${multiHits.map((s) => s.role).join(', ')}.`);
    }

    // 2. Gandanta alert on any star in this domain
    const gandantaStars = dStars.filter((s) => s.prediction.includes('Gandanta alert'));
    if (gandantaStars.length > 0) {
      extraTrig.push('Gandanta');
      notes.push(`Gandanta volatility affects ${gandantaStars.map((s) => s.role).join(', ')}.`);
    }

    // 3. Trishula Solar Caution
    const trishulaHitDomain =
      (df.id === 'health' && trishulaConfirmation.janmaHit) ||
      (df.id === 'mind' && trishulaConfirmation.janmaHit) ||
      (df.id === 'career' && trishulaConfirmation.otherHits.some((h) => h.startsWith('Karma'))) ||
      ((df.id === 'reputation' || df.id === 'health') &&
        trishulaConfirmation.otherHits.some((h) => h.startsWith('Vainashika')));
    if (trishulaHitDomain) {
      adj -= 0.75;
      extraTrig.push('Trishula');
      notes.push(`Trishula caution active from transiting Sun.`);
    }

    // 4. Corner Pada Long-Diagonal (sweeps corner vowels A/Aa/I/Ee + central Purna)
    if ((df.id === 'reputation' || df.id === 'career') && cornerPadaVedhas.length > 0) {
      extraTrig.push('Corner Diagonal');
      notes.push(
        `Corner-pada long diagonal active (${cornerPadaVedhas.map((c) => `${c.planet} ${c.cornerVowel}→Purna`).join(', ')}).`,
      );
    }

    // 5. Navamsha Exact Pada Strike
    const dExactNv = navamshaPadaVedhas.filter((nv) => {
      if (!nv.hitsNatalExactPada) return false;
      if (df.id === 'health') return nv.hitsNatalExactPada.startsWith('Janma') || nv.hitsNatalExactPada.startsWith('Lagna');
      if (df.id === 'mind') return nv.hitsNatalExactPada.startsWith('Janma');
      if (df.id === 'career') return nv.hitsNatalExactPada.startsWith('Surya');
      return false;
    });
    if (dExactNv.length > 0) {
      extraTrig.push('D-9 Exact Pada');
      notes.push(`Navamsha exact pada strike (${dExactNv.map((n) => n.planet).join(', ')}).`);
    }

    // 6. Delivery pacing (Stambhana / Vakra / Atichara)
    const hasStn = dStars.some(
      (s) =>
        s.directOccupants.some((o) => o.motionState.startsWith('Stambhana')) ||
        s.beneficVedha.some((t) => t.includes('Stambhana')) ||
        s.maleficVedha.some((t) => t.includes('Stambhana')),
    );
    const hasVakra = dStars.some(
      (s) =>
        s.directOccupants.some((o) => o.motionState.startsWith('Vakra')) ||
        s.beneficVedha.some((t) => t.includes('Vakra')) ||
        s.maleficVedha.some((t) => t.includes('Vakra')),
    );
    if (hasStn) notes.push('Delivery: Stambhana lock-in peaks timing sharply.');
    else if (hasVakra) notes.push('Delivery: Vakra pacing — expect pauses, revisions, or second attempts.');

    // 7. Dignity / Combustion / Friendship context
    const domainPlanets = Array.from(
      new Set<PlanetId>(
        dStars.flatMap((s) => [
          ...s.directOccupants.map((o) => o.planet),
          ...s.beneficVedha.map((t) => t.split(' ')[0] as PlanetId),
          ...s.maleficVedha.map((t) => t.split(' ')[0] as PlanetId),
        ]),
      ),
    );
    const dModHints = modifierHintsForPlanets(domainPlanets);
    if (dModHints.length > 0) {
      notes.push(`Strength context: ${dModHints.join('; ')}.`);
    }

    if (adj !== 0) {
      df.weightedScore = Number((df.weightedScore + adj).toFixed(1));
      df.outlook = scoreToOutlook(df.weightedScore);
    }
    if (extraTrig.length > 0) {
      df.keyTriggers = Array.from(new Set([...df.keyTriggers, ...extraTrig])).slice(0, 8);
    }
    if (notes.length > 0) {
      df.detailedPrediction = `${df.detailedPrediction} ${notes.join(' ')}`;
    }
  }

  // Recompute aggregate score & intensity AFTER all rule enrichments
  const finalTotalWeightedScore = Number(
    (
      pillarWeightedSum +
      sensitiveStars.reduce((acc, s) => acc + s.weightedScore, 0) * 0.25
    ).toFixed(1),
  );
  const finalAbsTotal =
    Math.abs(pillarWeightedSum) +
    sensitiveStars.reduce((acc, s) => acc + Math.abs(s.weightedScore), 0) * 0.25;
  const finalIntensityLabel: SarvatobhadraDeepAnalysis['overallIntensityLabel'] =
    stationaryCount >= 2 || finalAbsTotal >= 20
      ? 'High Intensity'
      : stationaryCount >= 1 || finalAbsTotal >= 12
        ? 'Elevated'
        : finalAbsTotal >= 5
          ? 'Moderate'
          : 'Calm';

  return {
    totalWeightedScore: finalTotalWeightedScore,
    overallIntensityLabel: finalIntensityLabel,
    planetMotions,
    sensitiveStars,
    pairCombinations: pairCombinations.slice(0, 12),
    domainForecasts,
    natalPlanetVedha,
    swaraAnalysis,
    directOccupationsSummary,
    multiLattaAlerts,
    trishulaConfirmation,
    cornerPadaVedhas,
    navamshaPadaVedhas,
  };
}
