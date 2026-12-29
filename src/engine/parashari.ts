import type {
  AspectRelation,
  BhavaCusp,
  DashaPeriod,
  DashaYearMode,
  DegreeParts,
  DignityLevel,
  PlanetId,
  PlanetPosition,
  VimshottariResult,
} from '../shared/types.ts';

export interface SignDefinition {
  index: number;
  english: string;
  sanskrit: string;
  short: string;
  lord: PlanetId;
  modality: 'movable' | 'fixed' | 'dual';
  element: 'fire' | 'earth' | 'air' | 'water';
}

export const SIGNS: SignDefinition[] = [
  { index: 0, english: 'Aries', sanskrit: 'Mesha', short: 'Ar', lord: 'Mars', modality: 'movable', element: 'fire' },
  { index: 1, english: 'Taurus', sanskrit: 'Vrishabha', short: 'Ta', lord: 'Venus', modality: 'fixed', element: 'earth' },
  { index: 2, english: 'Gemini', sanskrit: 'Mithuna', short: 'Ge', lord: 'Mercury', modality: 'dual', element: 'air' },
  { index: 3, english: 'Cancer', sanskrit: 'Karka', short: 'Cn', lord: 'Moon', modality: 'movable', element: 'water' },
  { index: 4, english: 'Leo', sanskrit: 'Simha', short: 'Le', lord: 'Sun', modality: 'fixed', element: 'fire' },
  { index: 5, english: 'Virgo', sanskrit: 'Kanya', short: 'Vi', lord: 'Mercury', modality: 'dual', element: 'earth' },
  { index: 6, english: 'Libra', sanskrit: 'Tula', short: 'Li', lord: 'Venus', modality: 'movable', element: 'air' },
  { index: 7, english: 'Scorpio', sanskrit: 'Vrishchika', short: 'Sc', lord: 'Mars', modality: 'fixed', element: 'water' },
  { index: 8, english: 'Sagittarius', sanskrit: 'Dhanu', short: 'Sg', lord: 'Jupiter', modality: 'dual', element: 'fire' },
  { index: 9, english: 'Capricorn', sanskrit: 'Makara', short: 'Cp', lord: 'Saturn', modality: 'movable', element: 'earth' },
  { index: 10, english: 'Aquarius', sanskrit: 'Kumbha', short: 'Aq', lord: 'Saturn', modality: 'fixed', element: 'air' },
  { index: 11, english: 'Pisces', sanskrit: 'Meena', short: 'Pi', lord: 'Jupiter', modality: 'dual', element: 'water' },
];

export const PLANET_META: Record<PlanetId, { sanskrit: string; abbr: string }> = {
  Sun: { sanskrit: 'Surya', abbr: 'Su' },
  Moon: { sanskrit: 'Chandra', abbr: 'Mo' },
  Mars: { sanskrit: 'Mangala', abbr: 'Ma' },
  Mercury: { sanskrit: 'Budha', abbr: 'Me' },
  Jupiter: { sanskrit: 'Guru', abbr: 'Ju' },
  Venus: { sanskrit: 'Shukra', abbr: 'Ve' },
  Saturn: { sanskrit: 'Shani', abbr: 'Sa' },
  Rahu: { sanskrit: 'Rahu', abbr: 'Ra' },
  Ketu: { sanskrit: 'Ketu', abbr: 'Ke' },
};

export interface NakshatraDefinition {
  index: number;
  name: string;
  lord: PlanetId;
}

export const VIMSHOTTARI_ORDER: PlanetId[] = [
  'Ketu',
  'Venus',
  'Sun',
  'Moon',
  'Mars',
  'Rahu',
  'Jupiter',
  'Saturn',
  'Mercury',
];

export const VIMSHOTTARI_YEARS: Record<PlanetId, number> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

export const NAKSHATRAS: NakshatraDefinition[] = [
  'Ashwini',
  'Bharani',
  'Krittika',
  'Rohini',
  'Mrigashira',
  'Ardra',
  'Punarvasu',
  'Pushya',
  'Ashlesha',
  'Magha',
  'Purva Phalguni',
  'Uttara Phalguni',
  'Hasta',
  'Chitra',
  'Swati',
  'Vishakha',
  'Anuradha',
  'Jyeshtha',
  'Mula',
  'Purva Ashadha',
  'Uttara Ashadha',
  'Shravana',
  'Dhanishta',
  'Shatabhisha',
  'Purva Bhadrapada',
  'Uttara Bhadrapada',
  'Revati',
].map((name, index) => ({
  index,
  name,
  lord: VIMSHOTTARI_ORDER[index % 9],
}));

export function normalizeDegrees(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function angularDistance(degA: number, degB: number): number {
  const diff = Math.abs(normalizeDegrees(degA) - normalizeDegrees(degB));
  return diff > 180 ? 360 - diff : diff;
}

export function formatDms(degValue: number): DegreeParts {
  const abs = Math.abs(degValue);
  let degrees = Math.floor(abs);
  const remMin = (abs - degrees) * 60;
  let minutes = Math.floor(remMin);
  let seconds = Math.round((remMin - minutes) * 60);
  if (seconds === 60) {
    seconds = 0;
    minutes += 1;
  }
  if (minutes === 60) {
    minutes = 0;
    degrees += 1;
  }
  const signPrefix = degValue < 0 ? '-' : '';
  return {
    degrees,
    minutes,
    seconds,
    formatted: `${signPrefix}${String(degrees).padStart(2, '0')}° ${String(minutes).padStart(2, '0')}' ${String(seconds).padStart(2, '0')}"`,
  };
}

export function getNakshatraInfo(longitude: number): {
  nakshatraIndex: number;
  nakshatraName: string;
  nakshatraLord: PlanetId;
  pada: number;
  fractionElapsedInNakshatra: number;
} {
  const norm = normalizeDegrees(longitude);
  const nakSpan = 360 / 27; // 13°20'
  const rawIndex = Math.floor(norm / nakSpan);
  const nakshatraIndex = Math.min(26, Math.max(0, rawIndex));
  const degInNak = norm - nakshatraIndex * nakSpan;
  const fractionElapsedInNakshatra = degInNak / nakSpan;
  const pada = Math.min(4, Math.floor(fractionElapsedInNakshatra * 4) + 1);
  const def = NAKSHATRAS[nakshatraIndex];
  return {
    nakshatraIndex,
    nakshatraName: def.name,
    nakshatraLord: def.lord,
    pada,
    fractionElapsedInNakshatra,
  };
}

/**
 * Standard Parashari Navamsha (D-9) per BPHS Ch. 6:
 * Fire signs (0,4,8) start at Aries (0)
 * Earth signs (1,5,9) start at Capricorn (9)
 * Air signs (2,6,10) start at Libra (6)
 * Water signs (3,7,11) start at Cancer (3)
 * Equivalent to continuous 3°20' zodiacal divisions from 0° Aries!
 */
export function getNavamshaSignIndex(longitude: number): number {
  const norm = normalizeDegrees(longitude);
  const navSpan = 30 / 9; // 3°20'
  return Math.floor(norm / navSpan) % 12;
}

export function getWholeSignHouse(signIndex: number, lagnaSignIndex: number): number {
  return ((signIndex - lagnaSignIndex + 12) % 12) + 1;
}

/**
 * Natural planetary friendships (Naisargika Maitri) per BPHS Ch. 3.
 */
const NATURAL_FRIENDS: Record<PlanetId, PlanetId[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
  Rahu: ['Venus', 'Saturn', 'Mercury'],
  Ketu: ['Mars', 'Jupiter', 'Sun'],
};

const NATURAL_ENEMIES: Record<PlanetId, PlanetId[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
  Rahu: ['Sun', 'Moon', 'Mars'],
  Ketu: ['Mercury', 'Venus', 'Saturn'],
};

interface DignityRule {
  exaltedSign: number;
  debilitatedSign: number;
  moolatrikonaSign: number;
  moolatrikonaStart: number;
  moolatrikonaEnd: number;
  ownSigns: number[];
}

const DIGNITY_RULES: Partial<Record<PlanetId, DignityRule>> = {
  Sun: { exaltedSign: 0, debilitatedSign: 6, moolatrikonaSign: 4, moolatrikonaStart: 0, moolatrikonaEnd: 20, ownSigns: [4] },
  Moon: { exaltedSign: 1, debilitatedSign: 7, moolatrikonaSign: 1, moolatrikonaStart: 3, moolatrikonaEnd: 30, ownSigns: [3] },
  Mars: { exaltedSign: 9, debilitatedSign: 3, moolatrikonaSign: 0, moolatrikonaStart: 0, moolatrikonaEnd: 12, ownSigns: [0, 7] },
  Mercury: { exaltedSign: 5, debilitatedSign: 11, moolatrikonaSign: 5, moolatrikonaStart: 15, moolatrikonaEnd: 20, ownSigns: [2, 5] },
  Jupiter: { exaltedSign: 3, debilitatedSign: 9, moolatrikonaSign: 8, moolatrikonaStart: 0, moolatrikonaEnd: 10, ownSigns: [8, 11] },
  Venus: { exaltedSign: 11, debilitatedSign: 5, moolatrikonaSign: 6, moolatrikonaStart: 0, moolatrikonaEnd: 15, ownSigns: [1, 6] },
  Saturn: { exaltedSign: 6, debilitatedSign: 0, moolatrikonaSign: 10, moolatrikonaStart: 0, moolatrikonaEnd: 20, ownSigns: [9, 10] },
  // Classical Parashari opinion (BPHS): Rahu exalted in Taurus/Gemini, Ketu in Scorpio/Sagittarius.
  // Using Taurus (1) / Scorpio (7) per BPHS Ch. 3 majority tradition, cited explicitly.
  Rahu: { exaltedSign: 1, debilitatedSign: 7, moolatrikonaSign: 5, moolatrikonaStart: 0, moolatrikonaEnd: 30, ownSigns: [10] },
  Ketu: { exaltedSign: 7, debilitatedSign: 1, moolatrikonaSign: 11, moolatrikonaStart: 0, moolatrikonaEnd: 30, ownSigns: [7] },
};

export function getSignDignityHint(
  planet: PlanetId,
  signIndex: number,
): 'Exalted' | 'Own Sign' | 'Debilitated' | null {
  const rule = DIGNITY_RULES[planet];
  if (!rule) return null;
  if (signIndex === rule.exaltedSign) return 'Exalted';
  if (signIndex === rule.debilitatedSign) return 'Debilitated';
  if (rule.ownSigns.includes(signIndex)) return 'Own Sign';
  return null;
}

export function evaluateDignity(
  planet: PlanetId,
  signIndex: number,
  degreeInSign: number,
  allSignIndices: Record<PlanetId, number>,
): { dignity: DignityLevel; citation: string } {
  const rule = DIGNITY_RULES[planet];
  if (rule) {
    // Moon in Taurus: 0..3° Exalted, 3..30° Moolatrikona; Mercury in Virgo: 0..15° Exalted, 15..20° Moolatrikona, 20..30° Own
    if (planet === 'Moon' && signIndex === 1) {
      if (degreeInSign <= 3) {
        return { dignity: 'Exalted', citation: 'BPHS Ch. 3 (Moon 0°–3° Taurus Uccha)' };
      }
      return { dignity: 'Moolatrikona', citation: 'BPHS Ch. 3 (Moon 3°–30° Taurus Moolatrikona)' };
    }
    if (planet === 'Mercury' && signIndex === 5) {
      if (degreeInSign <= 15) {
        return { dignity: 'Exalted', citation: 'BPHS Ch. 3 (Mercury 0°–15° Virgo Uccha)' };
      }
      if (degreeInSign <= 20) {
        return { dignity: 'Moolatrikona', citation: 'BPHS Ch. 3 (Mercury 15°–20° Virgo Moolatrikona)' };
      }
      return { dignity: 'Own Sign', citation: 'BPHS Ch. 3 (Mercury 20°–30° Virgo Swakshetra)' };
    }
    if (signIndex === rule.exaltedSign) {
      const note = planet === 'Rahu' || planet === 'Ketu'
        ? 'BPHS Ch. 3 (Taurus/Scorpio node exaltation tradition; Gemini/Sagittarius also cited)'
        : 'BPHS Ch. 3 (Uccha / Exaltation)';
      return { dignity: 'Exalted', citation: note };
    }
    if (signIndex === rule.debilitatedSign) {
      return { dignity: 'Debilitated', citation: 'BPHS Ch. 3 (Neecha / Debilitation)' };
    }
    if (
      signIndex === rule.moolatrikonaSign &&
      degreeInSign >= rule.moolatrikonaStart &&
      degreeInSign <= rule.moolatrikonaEnd
    ) {
      return { dignity: 'Moolatrikona', citation: 'BPHS Ch. 3 (Moolatrikona)' };
    }
    if (rule.ownSigns.includes(signIndex)) {
      return { dignity: 'Own Sign', citation: 'BPHS Ch. 3 (Swakshetra)' };
    }
  }

  // Panchadha Maitri (5-fold compound friendship with sign lord)
  const signLord = SIGNS[signIndex].lord;
  if (signLord === planet) {
    return { dignity: 'Own Sign', citation: 'BPHS Ch. 3 (Swakshetra)' };
  }

  const naturalScore = NATURAL_FRIENDS[planet].includes(signLord)
    ? 1
    : NATURAL_ENEMIES[planet].includes(signLord)
      ? -1
      : 0;

  const lordSign = allSignIndices[signLord];
  const houseDist = ((lordSign - signIndex + 12) % 12) + 1;
  // Temporary friend (Tatkalika Mitra): houses 2, 3, 4, 10, 11, 12 from planet
  const tempScore = [2, 3, 4, 10, 11, 12].includes(houseDist) ? 1 : -1;
  const total = naturalScore + tempScore;

  if (total === 2) return { dignity: 'Great Friend', citation: 'BPHS Ch. 3 (Panchadha Maitri: Adhi Mitra)' };
  if (total === 1) return { dignity: 'Friend', citation: 'BPHS Ch. 3 (Panchadha Maitri: Mitra)' };
  if (total === 0) return { dignity: 'Neutral', citation: 'BPHS Ch. 3 (Panchadha Maitri: Sama)' };
  if (total === -1) return { dignity: 'Enemy', citation: 'BPHS Ch. 3 (Panchadha Maitri: Shatru)' };
  return { dignity: 'Great Enemy', citation: 'BPHS Ch. 3 (Panchadha Maitri: Adhi Shatru)' };
}

/**
 * Surya Siddhanta / BPHS combustion orbs (Asta).
 */
export function evaluateCombustion(
  planet: PlanetId,
  planetLon: number,
  sunLon: number,
  isRetrograde: boolean,
): { isCombust: boolean; distanceFromSunDeg: number | null; combustionOrbDeg: number | null } {
  if (planet === 'Sun' || planet === 'Rahu' || planet === 'Ketu') {
    return { isCombust: false, distanceFromSunDeg: null, combustionOrbDeg: null };
  }
  const orbs: Record<string, number> = {
    Moon: 12,
    Mars: 17,
    Mercury: isRetrograde ? 12 : 14,
    Jupiter: 11,
    Venus: isRetrograde ? 8 : 10,
    Saturn: 15,
  };
  const orb = orbs[planet];
  const dist = angularDistance(planetLon, sunLon);
  return {
    isCombust: dist <= orb,
    distanceFromSunDeg: Number(dist.toFixed(2)),
    combustionOrbDeg: orb,
  };
}

/**
 * Determine if longitude lies in cyclic arc [start, end) modulo 360.
 */
function isLongitudeInArc(lon: number, start: number, end: number): boolean {
  const nLon = normalizeDegrees(lon);
  const nStart = normalizeDegrees(start);
  const nEnd = normalizeDegrees(end);
  if (nStart <= nEnd) {
    return nLon >= nStart && nLon < nEnd;
  }
  return nLon >= nStart || nLon < nEnd;
}

function circularMidpoint(a: number, b: number): number {
  const na = normalizeDegrees(a);
  const nb = normalizeDegrees(b);
  const diff = (nb - na + 360) % 360;
  return normalizeDegrees(na + diff / 2);
}

/**
 * Build Bhava Chalit cusps and boundaries.
 * - For Placidus: cusps are house starts (KP/Western convention).
 * - For Whole Sign / Equal / Sripati (Porphyry): cusps are Bhava Madhyas (midpoints),
 *   so boundaries (Sandhis) sit midway between adjacent Bhava Madhyas.
 */
export function buildBhavaCusps(
  rawCusps1To12: number[],
  cuspsAreStarts: boolean,
): BhavaCusp[] {
  const cusps = rawCusps1To12.map(normalizeDegrees);
  const result: BhavaCusp[] = [];

  for (let i = 0; i < 12; i++) {
    const prev = cusps[(i + 11) % 12];
    const curr = cusps[i];
    const next = cusps[(i + 1) % 12];
    const startBoundary = cuspsAreStarts ? curr : circularMidpoint(prev, curr);
    const endBoundary = cuspsAreStarts ? next : circularMidpoint(curr, next);
    const signIndex = Math.floor(curr / 30) % 12;
    result.push({
      houseNumber: i + 1,
      cuspLongitude: curr,
      signIndex,
      signName: SIGNS[signIndex].english,
      degreeInSignFormatted: formatDms(curr % 30).formatted,
      startBoundary,
      endBoundary,
      lord: SIGNS[signIndex].lord,
    });
  }
  return result;
}

export function findBhavaChalitHouse(longitude: number, bhavaCusps: BhavaCusp[]): number {
  for (const cusp of bhavaCusps) {
    if (isLongitudeInArc(longitude, cusp.startBoundary, cusp.endBoundary)) {
      return cusp.houseNumber;
    }
  }
  return 1;
}

/**
 * Parashari Graha Drishti (Full planetary aspects per BPHS Ch. 26).
 */
export function computeParashariAspects(planets: PlanetPosition[]): AspectRelation[] {
  const relations: AspectRelation[] = [];
  for (const p of planets) {
    const offsets: Array<{ offset: number; label: AspectRelation['aspectType'] }> = [
      { offset: 6, label: '7th (Full)' },
    ];
    if (p.id === 'Mars') {
      offsets.push({ offset: 3, label: '4th (Mars Special)' }, { offset: 7, label: '8th (Mars Special)' });
    } else if (p.id === 'Jupiter') {
      offsets.push({ offset: 4, label: '5th (Jupiter Special)' }, { offset: 8, label: '9th (Jupiter Special)' });
    } else if (p.id === 'Saturn') {
      offsets.push({ offset: 2, label: '3rd (Saturn Special)' }, { offset: 9, label: '10th (Saturn Special)' });
    }

    for (const item of offsets) {
      const toHouse = ((p.wholeSignHouse - 1 + item.offset) % 12) + 1;
      const targets = planets
        .filter((other) => other.id !== p.id && other.wholeSignHouse === toHouse)
        .map((other) => other.id);
      relations.push({
        fromPlanet: p.id,
        fromHouse: p.wholeSignHouse,
        toHouse,
        aspectType: item.label,
        targetPlanets: targets,
        citation: 'BPHS Ch. 26 (Graha Drishti)',
      });
    }
  }
  return relations;
}

function addDaysToUtcMs(startMs: number, days: number): number {
  return startMs + days * 86_400_000;
}

function formatDateIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Vimshottari Dasha (Maha / Antar / Pratyantar) per BPHS Ch. 46.
 * Supports both 365.2425-day tropical/solar year (default) and 360-day Savana year.
 */
export function computeVimshottariDasha(
  moonLongitude: number,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): VimshottariResult {
  const yearLengthDays = yearMode === 'savana_360' ? 360 : 365.2425;
  const nakInfo = getNakshatraInfo(moonLongitude);
  const startLord = nakInfo.nakshatraLord;
  const startIdx = VIMSHOTTARI_ORDER.indexOf(startLord);

  const fullStartYears = VIMSHOTTARI_YEARS[startLord];
  const fractionRemaining = 1 - nakInfo.fractionElapsedInNakshatra;
  const balanceYears = fullStartYears * fractionRemaining;
  const elapsedYears = fullStartYears * nakInfo.fractionElapsedInNakshatra;

  const birthMs = Date.parse(birthUtcIso);
  // Anchor the theoretical start of the first Mahadasha before birth so Antardasha/Pratyantardasha boundaries match classical proportioning
  const firstMahaStartMs = addDaysToUtcMs(birthMs, -elapsedYears * yearLengthDays);

  const mahadashas: DashaPeriod[] = [];
  let cursorMs = firstMahaStartMs;

  for (let i = 0; i < 9; i++) {
    const mahaLord = VIMSHOTTARI_ORDER[(startIdx + i) % 9];
    const mahaYears = VIMSHOTTARI_YEARS[mahaLord];
    const mahaDays = mahaYears * yearLengthDays;
    const mahaEndMs = addDaysToUtcMs(cursorMs, mahaDays);

    // Build 9 Antardashas inside this Mahadasha
    const antardashas: DashaPeriod[] = [];
    const mahaLordOrderIdx = VIMSHOTTARI_ORDER.indexOf(mahaLord);
    let antarCursorMs = cursorMs;

    for (let j = 0; j < 9; j++) {
      const antarLord = VIMSHOTTARI_ORDER[(mahaLordOrderIdx + j) % 9];
      const antarYears = (mahaYears * VIMSHOTTARI_YEARS[antarLord]) / 120;
      const antarDays = antarYears * yearLengthDays;
      const antarEndMs = addDaysToUtcMs(antarCursorMs, antarDays);

      // Build 9 Pratyantardashas inside this Antardasha
      const pratyantars: DashaPeriod[] = [];
      const antarLordOrderIdx = VIMSHOTTARI_ORDER.indexOf(antarLord);
      let pratCursorMs = antarCursorMs;
      for (let k = 0; k < 9; k++) {
        const pratLord = VIMSHOTTARI_ORDER[(antarLordOrderIdx + k) % 9];
        const pratDays = (antarDays * VIMSHOTTARI_YEARS[pratLord]) / 120;
        const pratEndMs = addDaysToUtcMs(pratCursorMs, pratDays);
        if (pratEndMs > birthMs) {
          const clampedStart = Math.max(pratCursorMs, birthMs);
          pratyantars.push({
            lord: pratLord,
            level: 'pratyantar',
            startDateIso: formatDateIso(clampedStart),
            endDateIso: formatDateIso(pratEndMs),
            startMs: clampedStart,
            ...(pratCursorMs < birthMs ? { unclampedStartMs: pratCursorMs } : {}),
            endMs: pratEndMs,
            durationDays: Number(((pratEndMs - clampedStart) / 86_400_000).toFixed(2)),
            isActiveNow: referenceNowMs >= clampedStart && referenceNowMs < pratEndMs,
          });
        }
        pratCursorMs = pratEndMs;
      }

      if (antarEndMs > birthMs) {
        const clampedStart = Math.max(antarCursorMs, birthMs);
        antardashas.push({
          lord: antarLord,
          level: 'antar',
          startDateIso: formatDateIso(clampedStart),
          endDateIso: formatDateIso(antarEndMs),
          startMs: clampedStart,
          endMs: antarEndMs,
          durationDays: Number(((antarEndMs - clampedStart) / 86_400_000).toFixed(1)),
          isActiveNow: referenceNowMs >= clampedStart && referenceNowMs < antarEndMs,
          children: pratyantars,
        });
      }
      antarCursorMs = antarEndMs;
    }

    const clampedMahaStart = Math.max(cursorMs, birthMs);
    mahadashas.push({
      lord: mahaLord,
      level: 'maha',
      startDateIso: formatDateIso(clampedMahaStart),
      endDateIso: formatDateIso(mahaEndMs),
      startMs: clampedMahaStart,
      endMs: mahaEndMs,
      durationDays: Number(((mahaEndMs - clampedMahaStart) / 86_400_000).toFixed(1)),
      isActiveNow: referenceNowMs >= clampedMahaStart && referenceNowMs < mahaEndMs,
      children: antardashas,
    });

    cursorMs = mahaEndMs;
  }

  const wholeY = Math.floor(balanceYears);
  const remMonths = (balanceYears - wholeY) * 12;
  const wholeM = Math.floor(remMonths);
  const wholeD = Math.round((remMonths - wholeM) * 30.436875);

  return {
    moonNakshatra: `${nakInfo.nakshatraName} (Pada ${nakInfo.pada})`,
    startingLord: startLord,
    balanceAtBirthYears: Number(balanceYears.toFixed(4)),
    balanceAtBirthFormatted: `${wholeY}y ${wholeM}m ${wholeD}d`,
    yearLengthDays,
    citation:
      yearMode === 'savana_360'
        ? 'BPHS Ch. 46 (Vimshottari Dasha — 360-day Savana year convention)'
        : 'BPHS Ch. 46 (Vimshottari Dasha — 365.2425-day Solar calendar year)',
    mahadashas,
  };
}

export type MoorthiGrade = 'Gold' | 'Silver' | 'Copper' | 'Iron';

export interface MoorthiNirnayaResult {
  murti: MoorthiGrade;
  sanskrit: 'Swarna' | 'Rajata' | 'Tamra' | 'Loha';
  houseFromMoon: number;
  scoreDelta: number;
  summary: string;
  citation: string;
}

/**
 * Classical Moorthi Nirnaya for major slow-planet sign ingresses (Jupiter, Saturn, Rahu/Ketu):
 * classifies the transit Moon's whole-sign house from the natal Moon at the exact moment of ingress.
 * - Gold (Swarna): 1, 6, 11
 * - Silver (Rajata): 2, 5, 9
 * - Copper (Tamra): 3, 7, 10
 * - Iron (Loha): 4, 8, 12
 */
export function computeMoorthiNirnaya(
  natalMoonSignIndex: number,
  ingressMoonSignIndex: number,
): MoorthiNirnayaResult {
  const houseFromMoon = getWholeSignHouse(ingressMoonSignIndex, natalMoonSignIndex);
  if (houseFromMoon === 1 || houseFromMoon === 6 || houseFromMoon === 11) {
    return {
      murti: 'Gold',
      sanskrit: 'Swarna',
      houseFromMoon,
      scoreDelta: 4,
      summary: `Gold (Swarna) Murti — ingress Moon in H${houseFromMoon} from natal Moon strongly supports smooth progress.`,
      citation: 'Phaladeepika Ch. 26 (Moorthi Nirnaya)',
    };
  }
  if (houseFromMoon === 2 || houseFromMoon === 5 || houseFromMoon === 9) {
    return {
      murti: 'Silver',
      sanskrit: 'Rajata',
      houseFromMoon,
      scoreDelta: 2,
      summary: `Silver (Rajata) Murti — ingress Moon in H${houseFromMoon} from natal Moon offers constructive, steady backing.`,
      citation: 'Phaladeepika Ch. 26 (Moorthi Nirnaya)',
    };
  }
  if (houseFromMoon === 3 || houseFromMoon === 7 || houseFromMoon === 10) {
    return {
      murti: 'Copper',
      sanskrit: 'Tamra',
      houseFromMoon,
      scoreDelta: 0,
      summary: `Copper (Tamra) Murti — ingress Moon in H${houseFromMoon} from natal Moon brings mixed results requiring steady effort.`,
      citation: 'Phaladeepika Ch. 26 (Moorthi Nirnaya)',
    };
  }
  return {
    murti: 'Iron',
    sanskrit: 'Loha',
    houseFromMoon,
    scoreDelta: -3,
    summary: `Iron (Loha) Murti — ingress Moon in H${houseFromMoon} from natal Moon calls for patience, discipline, and buffers.`,
    citation: 'Phaladeepika Ch. 26 (Moorthi Nirnaya)',
  };
}
