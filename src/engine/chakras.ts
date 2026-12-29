import type {
  AscendantInfo,
  ChakrasBundleResult,
  KalanalaChakraResult,
  KotaChakraResult,
  KurmaChakraResult,
  PlanetId,
  PlanetPosition,
  SanghattaChakraResult,
  SarvatobhadraCell,
  SarvatobhadraResult,
  SbcRayMode,
  SudarshanaHouseRow,
} from '../shared/types.ts';
import { NAKSHATRAS, SIGNS, normalizeDegrees } from './parashari.ts';
import { WEEKDAY_LORDS } from './shadbala.ts';
import { computeSarvatobhadraDeepAnalysis } from './sbcDeepAnalysis.ts';

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const SLOW_CLIMATE_PLANETS = new Set<PlanetId>(['Saturn', 'Jupiter', 'Rahu', 'Ketu']);

/**
 * Classical stationary (Stambhana) speed thresholds in degrees/day.
 * Sun and Moon never turn stationary.
 */
export function isPlanetStationary(id: PlanetId, speedLon: number): boolean {
  const abs = Math.abs(speedLon);
  switch (id) {
    case 'Saturn': return abs <= 0.015;
    case 'Jupiter': return abs <= 0.02;
    case 'Mars': return abs <= 0.05;
    case 'Venus': return abs <= 0.05;
    case 'Mercury': return abs <= 0.08;
    case 'Rahu':
    case 'Ketu':
      return abs <= 0.005;
    default:
      return false;
  }
}

/**
 * 28 Nakshatras including Abhijit (inserted at index 21 between Uttara Ashadha [20] and Shravana [22]).
 */
export const NAKSHATRAS_28: string[] = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
  'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra',
  'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha',
  'Abhijit',
  'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

/**
 * Map sidereal longitude (0..360) to 28-nakshatra index (0..27) where Abhijit spans
 * 276°40' (4th pada of Uttara Ashadha) to 280°53'20" (first 1/15th of Shravana) per Narada Samhita.
 */
export function getNakshatra28Index(longitude: number): number {
  const norm = normalizeDegrees(longitude);
  if (norm >= 276.666667 && norm < 280.888889) {
    return 21; // Abhijit
  }
  const idx27 = Math.floor(norm / (360 / 27)) % 27;
  return idx27 <= 20 ? idx27 : idx27 + 1;
}

const TITHI_GROUPS: Array<'Nanda' | 'Bhadra' | 'Jaya' | 'Rikta' | 'Purna'> = [
  'Nanda', 'Bhadra', 'Jaya', 'Rikta', 'Purna',
];

function getTithiGroup(sunLon: number, moonLon: number): 'Nanda' | 'Bhadra' | 'Jaya' | 'Rikta' | 'Purna' {
  const diff = normalizeDegrees(moonLon - sunLon);
  const tithiNum = Math.floor(diff / 12) + 1; // 1..30
  const idx = ((tithiNum - 1) % 5);
  return TITHI_GROUPS[idx];
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Authentic 9×9 Sarvatobhadra Chakra static template per Narada Samhita / Phaladeepika.
 * Outer ring (row 0, col 8, row 8, col 0): 4 corner vowels + 28 Nakshatras starting East (col 8, rows 1..7 = Krittika..Ashlesha)
 * Wait: Classical SBC places:
 * - Top row (North, row 0, cols 1..7): Dhanishta(23), Shatabhisha(24), Purva Bhadra(25), Uttara Bhadra(26), Revati(27), Ashwini(0), Bharani(1)
 * - Right col (East, col 8, rows 1..7): Krittika(2), Rohini(3), Mrigashira(4), Ardra(5), Punarvasu(6), Pushya(7), Ashlesha(8)
 * - Bottom row (South, row 8, cols 7..1): Magha(9), P.Phalguni(10), U.Phalguni(11), Hasta(12), Chitra(13), Swati(14), Vishakha(15)
 * - Left col (West, col 0, rows 7..1): Anuradha(16), Jyeshtha(17), Mula(18), P.Ashadha(19), U.Ashadha(20), Abhijit(21), Shravana(22)
 */
interface StaticCellDef {
  kind: SarvatobhadraCell['kind'];
  label: string;
  subLabel?: string;
  nakshatraIndex28?: number;
  rashiIndex?: number;
  tithiGroup?: 'Nanda' | 'Bhadra' | 'Jaya' | 'Rikta' | 'Purna';
  varaIndex?: number;
  sounds?: string[];
}

function buildStaticSbcTemplate(): StaticCellDef[][] {
  const grid: StaticCellDef[][] = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => ({ kind: 'center', label: '' })),
  );

  // Corners (4 Vowels)
  grid[0][0] = { kind: 'vowel', label: 'Ee', subLabel: 'Long Ee', sounds: ['EE', 'I'] };
  grid[0][8] = { kind: 'vowel', label: 'A', subLabel: 'Short A', sounds: ['A'] };
  grid[8][8] = { kind: 'vowel', label: 'Aa', subLabel: 'Long Aa', sounds: ['AA'] };
  grid[8][0] = { kind: 'vowel', label: 'I', subLabel: 'Short I', sounds: ['I'] };

  // Unambiguous classical short labels for all 28 Nakshatras (incl. Abhijit)
  const NAK_28_SHORT: string[] = [
    'Ashwi', 'Bhara', 'Kritt', 'Rohin', 'Mriga', 'Ardra', 'Punar',
    'Pushy', 'Ashle', 'Magha', 'P.Pha', 'U.Pha', 'Hasta', 'Chitr',
    'Swati', 'Visha', 'Anura', 'Jyesh', 'Mula', 'P.Ash', 'U.Ash',
    'Abhij',
    'Shrav', 'Dhani', 'Shata', 'P.Bha', 'U.Bha', 'Revat',
  ];

  // 28 Nakshatras around the perimeter
  const topNaks = [23, 24, 25, 26, 27, 0, 1];
  for (let i = 0; i < 7; i++) {
    const idx = topNaks[i];
    grid[0][i + 1] = { kind: 'nakshatra', label: NAK_28_SHORT[idx], subLabel: NAKSHATRAS_28[idx], nakshatraIndex28: idx };
  }
  const rightNaks = [2, 3, 4, 5, 6, 7, 8];
  for (let i = 0; i < 7; i++) {
    const idx = rightNaks[i];
    grid[i + 1][8] = { kind: 'nakshatra', label: NAK_28_SHORT[idx], subLabel: NAKSHATRAS_28[idx], nakshatraIndex28: idx };
  }
  const bottomNaks = [9, 10, 11, 12, 13, 14, 15];
  for (let i = 0; i < 7; i++) {
    const idx = bottomNaks[i];
    grid[8][7 - i] = { kind: 'nakshatra', label: NAK_28_SHORT[idx], subLabel: NAKSHATRAS_28[idx], nakshatraIndex28: idx };
  }
  const leftNaks = [16, 17, 18, 19, 20, 21, 22];
  for (let i = 0; i < 7; i++) {
    const idx = leftNaks[i];
    grid[7 - i][0] = { kind: 'nakshatra', label: NAK_28_SHORT[idx], subLabel: NAKSHATRAS_28[idx], nakshatraIndex28: idx };
  }

  // Ring 2 (rows 1 & 7, cols 1 & 7): 4 inner-corner Vowels + 20 Consonants (Aksharas)
  grid[1][1] = { kind: 'vowel', label: 'Oo', subLabel: 'Long Oo', sounds: ['OO', 'U'] };
  grid[1][7] = { kind: 'vowel', label: 'U', subLabel: 'Short U', sounds: ['U'] };
  grid[7][7] = { kind: 'vowel', label: 'Ri', subLabel: 'Vocalic Ri', sounds: ['RI', 'R'] };
  grid[7][1] = { kind: 'vowel', label: 'Rii', subLabel: 'Long Rii', sounds: ['RII'] };

  const topCons: Array<[string, string[]]> = [
    ['Ga', ['GA', 'G']], ['Sa', ['SA', 'S']], ['Da', ['DA', 'D']], ['Cha', ['CHA', 'CH']], ['La', ['LA', 'L']],
  ];
  for (let i = 0; i < 5; i++) {
    grid[1][i + 2] = { kind: 'consonant', label: topCons[i][0], sounds: topCons[i][1] };
  }

  const rightCons: Array<[string, string[]]> = [
    ['A/Va', ['VA', 'V', 'W']], ['Ka', ['KA', 'K']], ['Ha', ['HA', 'H']], ['Da/Dh', ['DHA', 'DH']], ['Ma', ['MA', 'M']],
  ];
  for (let i = 0; i < 5; i++) {
    grid[i + 2][7] = { kind: 'consonant', label: rightCons[i][0], sounds: rightCons[i][1] };
  }

  const bottomCons: Array<[string, string[]]> = [
    ['Ta', ['TA', 'T']], ['Pa', ['PA', 'P']], ['Ra', ['RA', 'R']], ['Tha', ['THA']], ['Na', ['NA', 'N']],
  ];
  for (let i = 0; i < 5; i++) {
    grid[7][6 - i] = { kind: 'consonant', label: bottomCons[i][0], sounds: bottomCons[i][1] };
  }

  const leftCons: Array<[string, string[]]> = [
    ['Na/Ny', ['NYA', 'N']], ['Ya', ['YA', 'Y']], ['Bha', ['BHA', 'BH', 'B']], ['Ja', ['JA', 'J']], ['Kha', ['KHA', 'KH']],
  ];
  for (let i = 0; i < 5; i++) {
    grid[6 - i][1] = { kind: 'consonant', label: leftCons[i][0], sounds: leftCons[i][1] };
  }

  // Ring 3 (rows 2 & 6, cols 2 & 6): 4 diagonal Vowels + 12 Rashis (Signs)
  grid[2][2] = { kind: 'vowel', label: 'Lri', subLabel: 'Vocalic Lri', sounds: ['LRI'] };
  grid[2][6] = { kind: 'vowel', label: 'E', subLabel: 'Vowel E', sounds: ['E'] };
  grid[6][6] = { kind: 'vowel', label: 'Ai', subLabel: 'Diphthong Ai', sounds: ['AI'] };
  grid[6][2] = { kind: 'vowel', label: 'O', subLabel: 'Vowel O', sounds: ['O'] };

  // 12 Rashis (3 on each side: Top = Aquarius, Pisces, Aries; Right = Taurus, Gemini, Cancer; Bottom = Leo, Virgo, Libra; Left = Scorpio, Sagittarius, Capricorn)
  const rashiCoords: Array<[number, number, number]> = [
    [2, 3, 10], [2, 4, 11], [2, 5, 0], // Aqu, Pis, Ari
    [3, 6, 1], [4, 6, 2], [5, 6, 3],   // Tau, Gem, Can
    [6, 5, 4], [6, 4, 5], [6, 3, 6],   // Leo, Vir, Lib
    [5, 2, 7], [4, 2, 8], [3, 2, 9],   // Sco, Sag, Cap
  ];
  for (const [r, c, sIdx] of rashiCoords) {
    grid[r][c] = { kind: 'rashi', label: SIGNS[sIdx].english.slice(0, 3), subLabel: SIGNS[sIdx].english, rashiIndex: sIdx };
  }

  // Ring 4 (rows 3..5, cols 3..5): 4 Vowels at corners, 4 Tithi/Vara sides, Center = Purna + Sat/Fri
  grid[3][3] = { kind: 'vowel', label: 'Au', subLabel: 'Diphthong Au', sounds: ['AU'] };
  grid[3][5] = { kind: 'vowel', label: 'Am', subLabel: 'Anusvara Am', sounds: ['AM'] };
  grid[5][5] = { kind: 'vowel', label: 'Ah', subLabel: 'Visarga Ah', sounds: ['AH'] };
  grid[5][3] = { kind: 'vowel', label: 'Lrii', subLabel: 'Long Lrii', sounds: ['LRII'] };

  grid[3][4] = { kind: 'tithi', label: 'Nanda', subLabel: 'Sun / Tue', tithiGroup: 'Nanda', varaIndex: 0 };
  grid[4][5] = { kind: 'tithi', label: 'Bhadra', subLabel: 'Mon / Wed', tithiGroup: 'Bhadra', varaIndex: 1 };
  grid[5][4] = { kind: 'tithi', label: 'Jaya', subLabel: 'Thu', tithiGroup: 'Jaya', varaIndex: 4 };
  grid[4][3] = { kind: 'tithi', label: 'Rikta', subLabel: 'Fri', tithiGroup: 'Rikta', varaIndex: 5 };
  grid[4][4] = { kind: 'center', label: 'Purna', subLabel: 'Sat · Core', tithiGroup: 'Purna', varaIndex: 6 };

  return grid;
}

/**
 * Compute 3-directional Vedha coordinates cast by a planet placed on a perimeter Nakshatra cell (r, c):
 * - Front (Sammukha): perpendicular straight line across the 9x9 grid
 * - Left (Vama): 45° diagonal to the planet's left (active in direct motion)
 * - Right (Dakshina): 45° diagonal to the planet's right (active in retrograde motion)
 */
function traceRay(
  startR: number,
  startC: number,
  dr: number,
  dc: number,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  let r = startR + dr;
  let c = startC + dc;
  while (r >= 0 && r < 9 && c >= 0 && c < 9) {
    pts.push([r, c]);
    r += dr;
    c += dc;
  }
  return pts;
}

function getVedhaRaysForPerimeterCell(
  r: number,
  c: number,
): {
  front: Array<[number, number]>;
  left: Array<[number, number]>;
  right: Array<[number, number]>;
} {
  if (r === 0) {
    // Top edge facing downward (+1, 0); left looking inward is +col (+1, +1), right is -col (+1, -1)
    return {
      front: traceRay(r, c, 1, 0),
      left: traceRay(r, c, 1, 1),
      right: traceRay(r, c, 1, -1),
    };
  }
  if (c === 8) {
    // Right edge facing left (0, -1); left looking inward is +row (+1, -1), right is -row (-1, -1)
    return {
      front: traceRay(r, c, 0, -1),
      left: traceRay(r, c, 1, -1),
      right: traceRay(r, c, -1, -1),
    };
  }
  if (r === 8) {
    // Bottom edge facing up (-1, 0); left looking inward is -col (-1, -1), right is +col (-1, +1)
    return {
      front: traceRay(r, c, -1, 0),
      left: traceRay(r, c, -1, -1),
      right: traceRay(r, c, -1, 1),
    };
  }
  // Left edge (c === 0) facing right (0, +1); left looking inward is -row (-1, +1), right is +row (+1, +1)
  return {
    front: traceRay(r, c, 0, 1),
    left: traceRay(r, c, -1, 1),
    right: traceRay(r, c, 1, 1),
  };
}

function matchWeekdayCell(varaIndex: number, r: number, c: number): boolean {
  // Sun(0) & Tue(2) -> [3][4]; Mon(1) & Wed(3) -> [4][5]; Thu(4) -> [5][4]; Fri(5) -> [4][3]; Sat(6) -> [4][4]
  if ((varaIndex === 0 || varaIndex === 2) && r === 3 && c === 4) return true;
  if ((varaIndex === 1 || varaIndex === 3) && r === 4 && c === 5) return true;
  if (varaIndex === 4 && r === 5 && c === 4) return true;
  if (varaIndex === 5 && r === 4 && c === 3) return true;
  if (varaIndex === 6 && r === 4 && c === 4) return true;
  return false;
}

/**
 * Compute all 6 Classical Chakras with live Swiss Ephemeris transit positions:
 * 1. 9x9 Sarvatobhadra Chakra (transit Vedha on Nakshatra, Rashi, Tithi, Vara, Name Sound)
 * 2. Sudarshana Chakra (Lagna + Chandra + Surya rings + Sudarshana Dasha age)
 * 3. Kota Chakra (4 fortress zones + Kota Swami & Kota Pala)
 * 4. Sanghatta Chakra (sensitive nakshatra offsets)
 * 5. Kurma Chakra (9 directional tortoise regions)
 * 6. Kalanala Chakra (7-spoke Sun-based vedha)
 */
export function computeAllChakras(params: {
  natalAscendant: AscendantInfo;
  natalPlanets: PlanetPosition[];
  natalVedicWeekday: number; // 0..6
  birthYear: number;
  birthDate?: string;
  nodeMode?: 'true' | 'mean';
  sbcRayMode?: SbcRayMode;
  transitDate: string;
  transitTime: string;
  timezoneLabel: string;
  ayanamsaName: string;
  nameSound: string;
  transitPlanets: Array<{ id: PlanetId; longitude: number; speedLon: number }>;
}): ChakrasBundleResult {
  const {
    natalAscendant,
    natalPlanets,
    natalVedicWeekday,
    birthYear,
    birthDate,
    nodeMode = 'mean',
    sbcRayMode = '2-ray',
    transitDate,
    transitTime,
    timezoneLabel,
    ayanamsaName,
    nameSound,
    transitPlanets,
  } = params;

  // Dynamic benefic classification for transiting planets:
  // - Moon is benefic when waxing (Shukla Paksha: 0 <= Moon - Sun < 180)
  // - Mercury is benefic unless closely conjunct (<= 8 deg) a malefic
  const transitSunObj = transitPlanets.find((tp) => tp.id === 'Sun');
  const transitMoonObj = transitPlanets.find((tp) => tp.id === 'Moon');
  const transitMoonWaxing =
    transitSunObj && transitMoonObj
      ? normalizeDegrees(transitMoonObj.longitude - transitSunObj.longitude) < 180
      : true;
  const transitMaleficBase = new Set<PlanetId>(['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu']);
  if (!transitMoonWaxing) transitMaleficBase.add('Moon');
  const transitMerObj = transitPlanets.find((tp) => tp.id === 'Mercury');
  const mercuryAfflicted = Boolean(
    transitMerObj &&
      transitPlanets.some(
        (tp) =>
          transitMaleficBase.has(tp.id) &&
          Math.abs(((tp.longitude - transitMerObj.longitude + 540) % 360) - 180) <= 8,
      ),
  );
  const transitBenefics = new Set<PlanetId>(['Jupiter', 'Venus']);
  if (transitMoonWaxing) transitBenefics.add('Moon');
  if (!mercuryAfflicted) transitBenefics.add('Mercury');
  const isTransitBenefic = (id: PlanetId): boolean =>
    transitBenefics.size > 0 ? transitBenefics.has(id) : NATURAL_BENEFICS.has(id);

  const natalMoon = natalPlanets.find((p) => p.id === 'Moon')!;
  const natalSun = natalPlanets.find((p) => p.id === 'Sun')!;
  const janmaNak28 = getNakshatra28Index(natalMoon.longitude);
  const janmaRashi = natalMoon.signIndex;
  const janmaTithiGroup = getTithiGroup(natalSun.longitude, natalMoon.longitude);
  const cleanSound = (nameSound.trim().toUpperCase().replace(/[^A-Z]/g, '') || 'A').slice(0, 3);

  // --- 1. 9x9 SARVATOBHADRA CHAKRA ---
  const staticTpl = buildStaticSbcTemplate();
  const grid: SarvatobhadraCell[][] = staticTpl.map((rowArr, r) =>
    rowArr.map((def, c) => {
      const natalTags: string[] = [];
      if (def.nakshatraIndex28 === janmaNak28) natalTags.push('Janma Nakshatra');
      if (def.rashiIndex === janmaRashi) natalTags.push('Janma Rashi');
      if (def.tithiGroup === janmaTithiGroup) natalTags.push(`Janma Tithi (${janmaTithiGroup})`);
      if (matchWeekdayCell(natalVedicWeekday, r, c)) natalTags.push(`Janma Vara (${WEEKDAY_SHORT[natalVedicWeekday]})`);

      if (def.sounds && def.sounds.some((s) => cleanSound.startsWith(s) || s.startsWith(cleanSound.slice(0, 1)))) {
        // Match best syllable: prefer exact 2-char match or 1-char initial
        const exact2 = def.sounds.some((s) => cleanSound.length >= 2 && cleanSound.startsWith(s) && s.length >= 2);
        const exact1 = def.sounds.some((s) => s === cleanSound.slice(0, 1));
        if (exact2 || exact1) {
          natalTags.push(`Name Sound (${cleanSound})`);
        }
      }

      return {
        row: r,
        col: c,
        kind: def.kind,
        label: def.label,
        subLabel: def.subLabel,
        nakshatraIndex28: def.nakshatraIndex28,
        rashiIndex: def.rashiIndex,
        tithiGroup: def.tithiGroup,
        varaIndex: def.varaIndex,
        transitingPlanets: [],
        vedhaFrom: [],
        isNatalHighlight: natalTags.length > 0,
        natalTags,
      };
    }),
  );

  // Ensure at least one sound cell highlights if cleanSound didn't match exact syllable
  const hasSoundCell = grid.some((row) => row.some((cell) => cell.natalTags.some((t) => t.startsWith('Name Sound'))));
  if (!hasSoundCell) {
    const firstChar = cleanSound.slice(0, 1);
    outerSound: for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const sounds = staticTpl[r][c].sounds;
        if (sounds && sounds.some((s) => s.startsWith(firstChar))) {
          grid[r][c].natalTags.push(`Name Sound (${cleanSound})`);
          grid[r][c].isNatalHighlight = true;
          break outerSound;
        }
      }
    }
  }

  // Place transiting planets on their 28-nakshatra perimeter cells and project Vedha rays
  const nakCoordMap = new Map<number, [number, number]>();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const nIdx = grid[r][c].nakshatraIndex28;
      if (nIdx !== undefined) nakCoordMap.set(nIdx, [r, c]);
    }
  }

  const stationaryPlanets: PlanetId[] = [];
  for (const tp of transitPlanets) {
    const n28 = getNakshatra28Index(tp.longitude);
    const coord = nakCoordMap.get(n28);
    if (!coord) continue;
    const [pr, pc] = coord;
    grid[pr][pc].transitingPlanets.push(tp.id);

    const isRetro =
      (tp.id === 'Rahu' || tp.id === 'Ketu') && nodeMode === 'mean' ? true : tp.speedLon < 0;
    const isStationary =
      (tp.id === 'Rahu' || tp.id === 'Ketu') && nodeMode === 'mean'
        ? false
        : isPlanetStationary(tp.id, tp.speedLon);
    if (isStationary) stationaryPlanets.push(tp.id);

    const nature: 'Shubha (Benefic)' | 'Papa (Malefic)' = isTransitBenefic(tp.id)
      ? 'Shubha (Benefic)'
      : 'Papa (Malefic)';
    const rays = getVedhaRaysForPerimeterCell(pr, pc);

    // '2-ray' (Motion-dependent): Front + Left (Direct) OR Right (Retrograde)
    // '3-ray' (Full Tri-Vedha): Front + Left + Right regardless of motion
    // 'hybrid-3-ray': Sun/Moon/Rahu/Ketu get all 3 rays; Mars..Saturn follow motion-based 2-ray
    const useAllThree =
      sbcRayMode === '3-ray' ||
      (sbcRayMode === 'hybrid-3-ray' &&
        (tp.id === 'Sun' || tp.id === 'Moon' || tp.id === 'Rahu' || tp.id === 'Ketu'));
    const activeRayList: Array<{
      rayName: 'Front (Straight)' | 'Left (Direct)' | 'Right (Retrograde)';
      coords: Array<[number, number]>;
    }> = useAllThree
      ? [
          { rayName: 'Front (Straight)', coords: rays.front },
          { rayName: 'Left (Direct)', coords: rays.left },
          { rayName: 'Right (Retrograde)', coords: rays.right },
        ]
      : [
          { rayName: 'Front (Straight)', coords: rays.front },
          isRetro
            ? { rayName: 'Right (Retrograde)', coords: rays.right }
            : { rayName: 'Left (Direct)', coords: rays.left },
        ];

    for (const activeRay of activeRayList) {
      for (const [vr, vc] of activeRay.coords) {
        grid[vr][vc].vedhaFrom.push({
          planet: tp.id,
          ray: activeRay.rayName,
          nature,
          isStationary,
        });
      }
    }
  }

  // Summarize Vedha on the 5 classical native targets
  const summarizeTarget = (
    target: SarvatobhadraResult['targetVedhaSummary'][number]['target'],
    label: string,
    predicate: (cell: SarvatobhadraCell) => boolean,
  ): SarvatobhadraResult['targetVedhaSummary'][number] => {
    const benefics = new Set<string>();
    const malefics = new Set<string>();
    const benPlanets = new Set<PlanetId>();
    const malPlanets = new Set<PlanetId>();
    const climate = new Set<string>();
    const trigger = new Set<string>();
    let hasStambhana = false;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = grid[r][c];
        if (!predicate(cell)) continue;
        for (const v of cell.vedhaFrom) {
          const stnTag = v.isStationary ? ', Stambhana' : '';
          const tag = `${v.planet} (${v.ray.split(' ')[0]}${stnTag})`;
          if (v.isStationary) hasStambhana = true;
          if (v.nature === 'Shubha (Benefic)') {
            benefics.add(tag);
            benPlanets.add(v.planet);
          } else {
            malefics.add(tag);
            malPlanets.add(v.planet);
          }
          if (SLOW_CLIMATE_PLANETS.has(v.planet)) climate.add(v.planet);
          else trigger.add(v.planet);
        }
      }
    }
    const beneficVedha = Array.from(benefics);
    const maleficVedha = Array.from(malefics);
    const netBalance = beneficVedha.length - maleficVedha.length;
    const vedhaBhanga = beneficVedha.length > 0 && maleficVedha.length > 0;
    let status: 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear' = 'Clear';
    if (vedhaBhanga) status = 'Mixed Vedha';
    else if (beneficVedha.length > 0) status = 'Protected (Shubha)';
    else if (maleficVedha.length > 0) status = 'Afflicted (Papa)';

    let vedhaBhangaNote: string | undefined;
    if (vedhaBhanga) {
      if (benPlanets.has('Jupiter') && malPlanets.has('Saturn')) {
        vedhaBhangaNote = 'Vedha Bhanga: Jupiter buffers Saturn’s restructuring into manageable, constructive effort.';
      } else if (benPlanets.has('Jupiter')) {
        vedhaBhangaNote = 'Vedha Bhanga: Jupiter cushions concurrent malefic pressure on this pillar.';
      } else {
        vedhaBhangaNote = 'Vedha Bhanga: Benefic ray(s) partially soften concurrent malefic pressure.';
      }
    }

    return {
      target,
      label,
      beneficVedha,
      maleficVedha,
      status,
      netBalance,
      vedhaBhanga,
      vedhaBhangaNote,
      climatePlanets: Array.from(climate),
      triggerPlanets: Array.from(trigger),
      hasStambhana,
    };
  };

  const targetVedhaSummary = [
    summarizeTarget('Janma Nakshatra', NAKSHATRAS_28[janmaNak28], (c) => c.nakshatraIndex28 === janmaNak28),
    summarizeTarget('Janma Rashi', SIGNS[janmaRashi].english, (c) => c.rashiIndex === janmaRashi),
    summarizeTarget('Janma Tithi Group', janmaTithiGroup, (c) => c.tithiGroup === janmaTithiGroup),
    summarizeTarget('Janma Weekday', WEEKDAY_NAMES[natalVedicWeekday], (c) => matchWeekdayCell(natalVedicWeekday, c.row, c.col)),
    summarizeTarget('Name Sound (Akshara)', cleanSound, (c) => c.natalTags.some((t) => t.startsWith('Name Sound'))),
  ];

  const deepAnalysis = computeSarvatobhadraDeepAnalysis({
    grid,
    nakshatraNames28: NAKSHATRAS_28,
    getNak28: getNakshatra28Index,
    natalAscendant,
    natalPlanets,
    transitPlanets,
    nodeMode,
    transitMoonWaxing,
    mercuryAfflicted,
    isTransitBenefic,
    isStationaryFn: isPlanetStationary,
    janmaNak28,
    nameSound: cleanSound,
    targetVedhaSummary,
    sbcRayMode,
  });

  // Compute 3-of-5 convergence AFTER deepAnalysis updates direct-occupation (Samyukta) statuses & weightedScores
  const beneficCount = targetVedhaSummary.filter((t) => t.status === 'Protected (Shubha)').length;
  const maleficCount = targetVedhaSummary.filter((t) => t.status === 'Afflicted (Papa)').length;
  const mixedCount = targetVedhaSummary.filter((t) => t.status === 'Mixed Vedha').length;
  const clearCount = targetVedhaSummary.filter((t) => t.status === 'Clear').length;
  const rule3of5Triggered = beneficCount >= 3 || maleficCount >= 3;
  const direction: NonNullable<SarvatobhadraResult['convergence']>['direction'] =
    maleficCount >= 3
      ? 'Malefic Pressure (3+ of 5)'
      : beneficCount >= 3
        ? 'Benefic Surge (3+ of 5)'
        : 'Balanced / Watch';

  const tiltedMixed = targetVedhaSummary
    .filter((t) => t.status === 'Mixed Vedha' && Math.abs(t.weightedScore ?? 0) >= 3.5)
    .map((t) => {
      const ws = t.weightedScore ?? 0;
      const sign = ws > 0 ? `+${ws}` : `${ws}`;
      return `${t.target} tilts ${ws > 0 ? 'supportive' : 'pressured'} (${sign})`;
    });
  const directOnlyPillars = targetVedhaSummary
    .filter(
      (t) =>
        (t.directOccupants?.length ?? 0) > 0 &&
        t.beneficVedha.length === 0 &&
        t.maleficVedha.length === 0,
    )
    .map((t) => `${t.target} (${t.directOccupants!.join('/')})`);

  const baseConvergenceSummary =
    maleficCount >= 3
      ? `${maleficCount} of 5 pillars receive Papa Vedha or malefic occupation — 3-of-5 convergence active. Cross-check slow movers, Dasha, and BAV bindus.`
      : beneficCount >= 3
        ? `${beneficCount} of 5 pillars receive Shubha Vedha or benefic occupation — 3-of-5 benefic convergence active. Favorable window for supported actions.`
        : `${beneficCount} protected, ${mixedCount} mixed (Vedha Bhanga), ${maleficCount} afflicted, ${clearCount} clear — below the 3-of-5 event threshold.`;
  const extraConvergenceNotes: string[] = [];
  if (tiltedMixed.length > 0) {
    extraConvergenceNotes.push(`Weighted tilt on mixed pillars: ${tiltedMixed.join('; ')}.`);
  }
  if (directOnlyPillars.length > 0) {
    extraConvergenceNotes.push(`Direct occupation (Samyukta) active on ${directOnlyPillars.join(', ')}.`);
  }
  const convergenceSummary =
    extraConvergenceNotes.length > 0
      ? `${baseConvergenceSummary} ${extraConvergenceNotes.join(' ')}`
      : baseConvergenceSummary;

  const sarvatobhadra: SarvatobhadraResult = {
    grid,
    rayMode: sbcRayMode,
    natalMarkers: {
      janmaNakshatra: NAKSHATRAS_28[janmaNak28],
      janmaRashi: SIGNS[janmaRashi].english,
      janmaTithiGroup,
      janmaVara: WEEKDAY_NAMES[natalVedicWeekday],
      nameSound: cleanSound,
    },
    stationaryPlanets,
    targetVedhaSummary,
    convergence: {
      beneficCount,
      maleficCount,
      mixedCount,
      clearCount,
      rule3of5Triggered,
      direction,
      summary: convergenceSummary,
    },
    deepAnalysis,
    citation: `Narada Samhita / Phaladeepika — 9×9 Sarvatobhadra Chakra (28 Nakshatras incl. Abhijit, ${
      sbcRayMode === '3-ray'
        ? 'Full 3-Ray Tri-Vedha'
        : sbcRayMode === 'hybrid-3-ray'
          ? 'Hybrid 3-Ray (Luminaries/Nodes 3-Ray)'
          : '2-Ray Motion Vedha'
    }, 11 Sensitive Stars, Motion States, Latta & Swara)`,
  };

  // --- 2. SUDARSHANA CHAKRA (BPHS Ch. 67) ---
  const [tY, tM, tD] = transitDate.split('-').map(Number);
  const targetYear = Number.isFinite(tY) ? tY : new Date().getFullYear();
  let completedYears = targetYear - birthYear;
  if (birthDate) {
    const [, bM, bD] = birthDate.split('-').map(Number);
    if (
      Number.isFinite(bM) &&
      Number.isFinite(tM) &&
      (tM < bM || (tM === bM && Number.isFinite(bD) && Number.isFinite(tD) && tD < bD))
    ) {
      completedYears -= 1;
    }
  }
  const currentAge = Math.max(1, completedYears + 1);
  const currentAgeHouse = ((currentAge - 1) % 12) + 1;

  const sudarshanaHouses: SudarshanaHouseRow[] = [];
  for (let h = 1; h <= 12; h++) {
    const lSign = (natalAscendant.signIndex + h - 1) % 12;
    const cSign = (natalMoon.signIndex + h - 1) % 12;
    const sSign = (natalSun.signIndex + h - 1) % 12;
    sudarshanaHouses.push({
      house: h,
      lagnaSign: SIGNS[lSign].english,
      lagnaPlanets: natalPlanets.filter((p) => p.signIndex === lSign).map((p) => p.id),
      chandraSign: SIGNS[cSign].english,
      chandraPlanets: natalPlanets.filter((p) => p.signIndex === cSign).map((p) => p.id),
      suryaSign: SIGNS[sSign].english,
      suryaPlanets: natalPlanets.filter((p) => p.signIndex === sSign).map((p) => p.id),
      activeAges: [0, 12, 24, 36, 48, 60, 72, 84].map((base) => base + h),
    });
  }

  // --- 3. KOTA CHAKRA (Narada Samhita — 28 Nakshatras mapped into 4 fortress rings from Janma Nakshatra) ---
  const kotaSwami = SIGNS[janmaRashi].lord;
  const kotaPala = WEEKDAY_LORDS[natalVedicWeekday];
  const stambhaIndices = [0, 1, 2, 3].map((o) => (janmaNak28 + o) % 28);
  const madhyaIndices = [4, 5, 6, 7].map((o) => (janmaNak28 + o) % 28);
  const prakaraIndices = [8, 9, 10, 11, 12, 13, 14, 15].map((o) => (janmaNak28 + o) % 28);
  const bahyaIndices = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27].map((o) => (janmaNak28 + o) % 28);

  const mapKotaZone = (
    zone: KotaChakraResult['zones'][number]['zone'],
    indices: number[],
    riskNote: string,
  ): KotaChakraResult['zones'][number] => {
    const idxSet = new Set(indices);
    const transiting = transitPlanets
      .filter((tp) => idxSet.has(getNakshatra28Index(tp.longitude)))
      .map((tp) => ({
        planet: tp.id,
        nakshatra: NAKSHATRAS_28[getNakshatra28Index(tp.longitude)],
        nature: (isTransitBenefic(tp.id) ? 'Benefic' : 'Malefic') as 'Benefic' | 'Malefic',
      }));
    return {
      zone,
      nakshatras: indices.map((i) => NAKSHATRAS_28[i]),
      transitingPlanets: transiting,
      riskNote,
    };
  };

  const kotaZones = [
    mapKotaZone('Stambha (Inner Pillar)', stambhaIndices, 'Core vulnerability zone — malefics here signal acute stress or health caution; benefics protect strongly.'),
    mapKotaZone('Madhya (Inner Fort)', madhyaIndices, 'Inner defenses — malefic transits test resilience and demand vigilance.'),
    mapKotaZone('Prakara (Fort Wall)', prakaraIndices, 'Outer ramparts — competitive friction and boundary management.'),
    mapKotaZone('Bahya (Exterior)', bahyaIndices, 'Outside the fort — malefics here cause minimal threat; benefics expand external reach.'),
  ];

  const innerMalefics = [...kotaZones[0].transitingPlanets, ...kotaZones[1].transitingPlanets].filter(
    (t) => t.nature === 'Malefic',
  );
  const innerBenefics = [...kotaZones[0].transitingPlanets, ...kotaZones[1].transitingPlanets].filter(
    (t) => t.nature === 'Benefic',
  );

  const kotaVerdict: KotaChakraResult['verdict'] =
    innerMalefics.length > 0 && innerBenefics.length === 0
      ? 'Alert — Malefics Inside Fort'
      : innerMalefics.length > 0
        ? 'Mixed Defense'
        : 'Well Protected';

  const kota: KotaChakraResult = {
    kotaSwami,
    kotaPala,
    zones: kotaZones,
    verdict: kotaVerdict,
    summary:
      innerMalefics.length > 0
        ? `${innerMalefics.map((m) => m.planet).join(', ')} currently transit the inner fort (Stambha/Madhya)${innerBenefics.length > 0 ? `, cushioned by benefic ${innerBenefics.map((b) => b.planet).join(', ')}` : ''}.`
        : 'No malefic planets occupy the Stambha or Madhya inner fortress on this date.',
    citation: 'Narada Samhita / Muhurta Chintamani — Kota Chakra',
  };

  // Attach Kota Chakra confirmation summary directly into SBC deep analysis (and enrich Health/Mind/Janma/Adhana!)
  if (sarvatobhadra.deepAnalysis) {
    sarvatobhadra.deepAnalysis.kotaConfirmation = {
      verdict: kota.verdict,
      kotaSwami: kota.kotaSwami,
      kotaPala: kota.kotaPala,
      summary: kota.summary,
    };
    if (kota.verdict === 'Alert — Malefics Inside Fort') {
      for (const st of sarvatobhadra.deepAnalysis.sensitiveStars) {
        if (st.id === 'janma' || st.id === 'adhana' || st.id === 'rashi_lord') {
          st.weightedScore = Number((st.weightedScore - 0.75).toFixed(1));
          st.prediction = `${st.prediction} Kota inner-fort alert: ${innerMalefics.map((m) => m.planet).join(', ')} inside inner defenses.`;
        }
      }
      for (const df of sarvatobhadra.deepAnalysis.domainForecasts) {
        if (df.id === 'health' || df.id === 'mind') {
          df.weightedScore = Number((df.weightedScore - 0.75).toFixed(1));
          df.keyTriggers = Array.from(new Set([...df.keyTriggers, 'Kota Alert'])).slice(0, 8);
          df.detailedPrediction = `${df.detailedPrediction} Kota inner-fort alert calls for extra pacing and rest.`;
        }
      }
    }
  }

  // --- 4. SANGHATTA CHAKRA (Sensitive offsets from Janma Nakshatra: 1, 4, 10, 16, 18, 23) ---
  const janmaNak27 = natalMoon.nakshatraIndex;
  const sanghattaDefs = [
    { offset: 1, name: 'Janma (1st)' },
    { offset: 4, name: 'Jati / Kshema (4th)' },
    { offset: 10, name: 'Karma (10th)' },
    { offset: 16, name: 'Sanghatta (16th)' },
    { offset: 18, name: 'Samudayika (18th)' },
    { offset: 23, name: 'Vinasha (23rd)' },
  ];

  const sensitivePoints: SanghattaChakraResult['sensitivePoints'] = sanghattaDefs.map((def) => {
    const targetIdx = (janmaNak27 + def.offset - 1) % 27;
    const hitPlanets = transitPlanets
      .filter((tp) => Math.floor(normalizeDegrees(tp.longitude) / (360 / 27)) % 27 === targetIdx)
      .map((tp) => tp.id);
    const hasMalefic = hitPlanets.some((p) => !isTransitBenefic(p));
    const hasBenefic = hitPlanets.some((p) => isTransitBenefic(p));
    const status = hasMalefic
      ? 'Afflicted by Malefic'
      : hasBenefic
        ? 'Supported by Benefic'
        : 'Clear';
    return {
      offset: def.offset,
      name: def.name,
      nakshatraName: NAKSHATRAS[targetIdx].name,
      transitingPlanets: hitPlanets,
      status,
    };
  });

  const afflictedSanghatta = sensitivePoints.filter((s) => s.status === 'Afflicted by Malefic');
  const sanghatta: SanghattaChakraResult = {
    janmaNakshatra: NAKSHATRAS[janmaNak27].name,
    sensitivePoints,
    summary:
      afflictedSanghatta.length > 0
        ? `Malefic transit pressure on ${afflictedSanghatta.map((s) => `${s.name} (${s.nakshatraName})`).join(', ')}.`
        : 'All six Sanghatta sensitive nakshatras are free from malefic transit affliction.',
    citation: 'Narada Samhita / Brihat Samhita — Sanghatta Nakshatra Chakra',
  };

  // --- 5. KURMA CHAKRA (Brihat Samhita Ch. 14 — 9 directional regions of 3 nakshatras starting from Krittika) ---
  const kurmaDefs = [
    { direction: 'Center (Madhya)', bodyPart: 'Belly / Core', startOffset: 2 }, // Krittika, Rohini, Mrigashira
    { direction: 'East (Purva)', bodyPart: 'Face', startOffset: 5 }, // Ardra, Punarvasu, Pushya
    { direction: 'South-East (Agneya)', bodyPart: 'Right Foreleg', startOffset: 8 }, // Ashlesha, Magha, P.Phalguni
    { direction: 'South (Dakshina)', bodyPart: 'Right Flank', startOffset: 11 }, // U.Phalguni, Hasta, Chitra
    { direction: 'South-West (Nairritya)', bodyPart: 'Right Hindleg', startOffset: 14 }, // Swati, Vishakha, Anuradha
    { direction: 'West (Paschima)', bodyPart: 'Tail', startOffset: 17 }, // Jyeshtha, Mula, P.Ashadha
    { direction: 'North-West (Vayavya)', bodyPart: 'Left Hindleg', startOffset: 20 }, // U.Ashadha, Shravana, Dhanishta
    { direction: 'North (Uttara)', bodyPart: 'Left Flank', startOffset: 23 }, // Shatabhisha, P.Bhadra, U.Bhadra
    { direction: 'North-East (Ishanya)', bodyPart: 'Left Foreleg', startOffset: 26 }, // Revati, Ashwini, Bharani
  ];

  const kurmaRegions = kurmaDefs.map((k) => {
    const idxs = [k.startOffset % 27, (k.startOffset + 1) % 27, (k.startOffset + 2) % 27];
    const idxSet = new Set(idxs);
    return {
      direction: k.direction,
      bodyPart: k.bodyPart,
      nakshatras: idxs.map((i) => NAKSHATRAS[i].name),
      natalPlanets: natalPlanets.filter((p) => idxSet.has(p.nakshatraIndex)).map((p) => p.id),
      transitPlanets: transitPlanets
        .filter((tp) => idxSet.has(Math.floor(normalizeDegrees(tp.longitude) / (360 / 27)) % 27))
        .map((tp) => tp.id),
    };
  });

  const kurma: KurmaChakraResult = {
    regions: kurmaRegions,
    citation: 'Brihat Samhita Ch. 14 (Varahamihira) — Kurma Vibhaga Chakra',
  };

  // --- 6. KALANALA CHAKRA (7-spoke Sun Nakshatra Vedha wheel) ---
  const transitSun = transitPlanets.find((tp) => tp.id === 'Sun')!;
  const sunNak28 = getNakshatra28Index(transitSun.longitude);
  const kalanalaSpokes: KalanalaChakraResult['spokes'] = [];

  for (let spoke = 0; spoke < 7; spoke++) {
    const idxs = [
      (sunNak28 + spoke) % 28,
      (sunNak28 + spoke + 7) % 28,
      (sunNak28 + spoke + 14) % 28,
      (sunNak28 + spoke + 21) % 28,
    ];
    const idxSet = new Set(idxs);
    const hits = transitPlanets
      .filter((tp) => idxSet.has(getNakshatra28Index(tp.longitude)))
      .map((tp) => tp.id);
    const touchesJanma = idxSet.has(janmaNak28);
    kalanalaSpokes.push({
      spoke: spoke + 1,
      nakshatras: idxs.map((i) => NAKSHATRAS_28[i]),
      transitingPlanets: hits,
      vedhaActive: touchesJanma && hits.some((p) => !isTransitBenefic(p)),
      note: touchesJanma
        ? hits.some((p) => !isTransitBenefic(p))
          ? `Includes Janma Nakshatra (${NAKSHATRAS_28[janmaNak28]}) with malefic Kalanala spoke Vedha — caution in travel & disputes.`
          : `Includes Janma Nakshatra (${NAKSHATRAS_28[janmaNak28]}) without malefic spoke affliction.`
        : hits.length > 0
          ? `Active transit spoke (${hits.join(', ')}).`
          : 'Quiet spoke.',
    });
  }

  const kalanala: KalanalaChakraResult = {
    sunNakshatra: NAKSHATRAS_28[sunNak28],
    spokes: kalanalaSpokes,
    citation: 'Narada Samhita / Muhurta Chintamani — Kalanala (7-Spoke Solar) Chakra',
  };

  return {
    transitDate,
    transitTime,
    timezoneLabel,
    ayanamsaName,
    nameSound: cleanSound,
    sarvatobhadra,
    sudarshana: {
      houses: sudarshanaHouses,
      currentAgeHouse,
      currentAge,
      citation: 'BPHS Ch. 67 — Sudarshana Chakra & Annual Dasha',
    },
    kota,
    sanghatta,
    kurma,
    kalanala,
  };
}

/**
 * Lightweight, reusable evaluator for scanning slow movers (Jupiter, Saturn, Rahu, Ketu)
 * across the 9×9 Sarvatobhadra Chakra over multi-month timelines.
 * Reuses the exact same static grid, Name Sound fallback, 10 sensitive stars, and ray geometry.
 */
export function buildSbcTimelineEvaluator(params: {
  natalAscendant: AscendantInfo;
  natalPlanets: PlanetPosition[];
  natalVedicWeekday: number;
  nameSound: string;
  sbcRayMode?: SbcRayMode;
}): {
  evaluate: (
    nakshatra28Index: number,
    isRetro: boolean,
    planet?: PlanetId,
  ) => { targetsHit: string[]; sensitiveStarsHit: string[] };
  nakshatraNames28: string[];
} {
  const { natalAscendant, natalPlanets, natalVedicWeekday, nameSound, sbcRayMode = '2-ray' } = params;
  const natalMoon = natalPlanets.find((p) => p.id === 'Moon')!;
  const natalSun = natalPlanets.find((p) => p.id === 'Sun')!;
  const janmaNak28 = getNakshatra28Index(natalMoon.longitude);
  const janmaRashi = natalMoon.signIndex;
  const janmaTithiGroup = getTithiGroup(natalSun.longitude, natalMoon.longitude);
  const lagnaNak28 = getNakshatra28Index(natalAscendant.longitude);
  const sunNak28 = getNakshatra28Index(natalSun.longitude);
  const cleanSound = (nameSound.trim().toUpperCase().replace(/[^A-Z]/g, '') || 'A').slice(0, 3);

  const staticTpl = buildStaticSbcTemplate();
  const nakCoordMap = new Map<number, [number, number]>();
  const targetTags: string[][][] = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => []),
  );
  let hasSoundCell = false;

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const def = staticTpl[r][c];
      if (def.nakshatraIndex28 !== undefined) nakCoordMap.set(def.nakshatraIndex28, [r, c]);
      if (def.nakshatraIndex28 === janmaNak28) targetTags[r][c].push('Janma Nakshatra');
      if (def.rashiIndex === janmaRashi) targetTags[r][c].push('Janma Rashi');
      if (def.tithiGroup === janmaTithiGroup) targetTags[r][c].push('Janma Tithi');
      if (matchWeekdayCell(natalVedicWeekday, r, c)) targetTags[r][c].push('Janma Vara');
      if (
        def.sounds &&
        def.sounds.some((s) => cleanSound.startsWith(s) || s.startsWith(cleanSound.slice(0, 1)))
      ) {
        const exact2 = def.sounds.some((s) => cleanSound.length >= 2 && cleanSound.startsWith(s) && s.length >= 2);
        const exact1 = def.sounds.some((s) => s === cleanSound.slice(0, 1));
        if (exact2 || exact1) {
          targetTags[r][c].push('Name Sound');
          hasSoundCell = true;
        }
      }
    }
  }
  if (!hasSoundCell) {
    const firstChar = cleanSound.slice(0, 1);
    outer: for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const sounds = staticTpl[r][c].sounds;
        if (sounds && sounds.some((s) => s.startsWith(firstChar))) {
          targetTags[r][c].push('Name Sound');
          break outer;
        }
      }
    }
  }

  const starRolesByNak28 = new Map<number, string[]>();
  const addStar = (n28: number, role: string) => {
    const list = starRolesByNak28.get(n28) ?? [];
    list.push(role);
    starRolesByNak28.set(n28, list);
  };
  addStar(janmaNak28, 'Janma');
  addStar((janmaNak28 + 9) % 28, 'Karma');
  addStar((janmaNak28 + 15) % 28, 'Sanghatika');
  addStar((janmaNak28 + 17) % 28, 'Samudayika');
  addStar((janmaNak28 + 18) % 28, 'Adhana');
  addStar((janmaNak28 + 22) % 28, 'Vainashika');
  addStar((janmaNak28 + 24) % 28, 'Manasa');
  addStar((janmaNak28 + 26) % 28, 'Abhisheka');
  addStar(lagnaNak28, 'Lagna');
  addStar(sunNak28, 'Surya');

  const evaluate = (nakshatra28Index: number, isRetro: boolean, planet?: PlanetId) => {
    const coord = nakCoordMap.get(nakshatra28Index);
    if (!coord) return { targetsHit: [] as string[], sensitiveStarsHit: [] as string[] };
    const [pr, pc] = coord;
    const rays = getVedhaRaysForPerimeterCell(pr, pc);
    const useAllThree =
      sbcRayMode === '3-ray' ||
      (sbcRayMode === 'hybrid-3-ray' &&
        (planet === 'Sun' || planet === 'Moon' || planet === 'Rahu' || planet === 'Ketu'));
    const activeRayList: Array<{ label: string; coords: Array<[number, number]> }> = useAllThree
      ? [
          { label: 'Front', coords: rays.front },
          { label: 'Left', coords: rays.left },
          { label: 'Right', coords: rays.right },
        ]
      : [
          { label: 'Front', coords: rays.front },
          isRetro
            ? { label: 'Right', coords: rays.right }
            : { label: 'Left', coords: rays.left },
        ];

    const targets = new Set<string>();
    const stars = new Set<string>();

    // Direct occupation
    for (const t of targetTags[pr][pc]) targets.add(`${t} (Occ)`);
    for (const s of starRolesByNak28.get(nakshatra28Index) ?? []) stars.add(`${s} (Occ)`);

    // Projected Vedha rays
    for (const ray of activeRayList) {
      for (const [vr, vc] of ray.coords) {
        for (const t of targetTags[vr][vc]) targets.add(`${t} (${ray.label})`);
        const hitNak = staticTpl[vr][vc].nakshatraIndex28;
        if (hitNak !== undefined) {
          for (const s of starRolesByNak28.get(hitNak) ?? []) stars.add(`${s} (${ray.label})`);
        }
      }
    }

    return {
      targetsHit: Array.from(targets),
      sensitiveStarsHit: Array.from(stars),
    };
  };

  return { evaluate, nakshatraNames28: NAKSHATRAS_28 };
}
