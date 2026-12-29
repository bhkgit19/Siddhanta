import type {
  AscendantInfo,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  TajikaAspectRow,
  TajikaPanchadhikariRow,
  TajikaSahamRow,
  TajikaVarshaphalaResult,
} from '../shared/types.ts';
import {
  PLANET_META,
  SIGNS,
  formatDms,
  getNavamshaSignIndex,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import {
  buildTajikaAnnualNarrativeAndTimeline,
  type RawTajikaYogaInput,
} from './tajikaNarrative.ts';
import { computeVargaPlacement } from './vargas.ts';

const SEVEN_PLANETS: SevenPlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];

/**
 * Tajika Deeptamsha (Orb of influence in degrees) per Tajika Neelakanthi.
 */
const DEEPTAMSHA_ORB: Record<SevenPlanetId, number> = {
  Sun: 15,
  Moon: 12,
  Mars: 8,
  Mercury: 7,
  Jupiter: 9,
  Venus: 7,
  Saturn: 9,
};

/**
 * Mean daily speed ranking (higher = faster) for Ithasala / Easarapha / Nakta / Yamaya evaluation.
 */
const TAJIKA_SPEED_RANK: Record<SevenPlanetId, number> = {
  Moon: 7,
  Mercury: 6,
  Venus: 5,
  Sun: 4,
  Mars: 3,
  Jupiter: 2,
  Saturn: 1,
};

/**
 * Tajika Neelakanthi Trirashi Pati (Triplicity Lord) by sign (0..11) for Day & Night births.
 */
const TRIRASHI_DAY: SevenPlanetId[] = [
  'Sun', // Aries (Fire)
  'Venus', // Taurus (Earth)
  'Saturn', // Gemini (Air)
  'Venus', // Cancer (Water)
  'Jupiter', // Leo (Fire)
  'Moon', // Virgo (Earth)
  'Mercury', // Libra (Air)
  'Mars', // Scorpio (Water)
  'Saturn', // Sagittarius (Fire)
  'Mars', // Capricorn (Earth)
  'Jupiter', // Aquarius (Air)
  'Moon', // Pisces (Water)
];

const TRIRASHI_NIGHT: SevenPlanetId[] = [
  'Jupiter', // Aries
  'Moon', // Taurus
  'Mercury', // Gemini
  'Mars', // Cancer
  'Sun', // Leo
  'Venus', // Virgo
  'Saturn', // Libra
  'Venus', // Scorpio
  'Saturn', // Sagittarius
  'Mars', // Capricorn
  'Jupiter', // Aquarius
  'Moon', // Pisces
];

/**
 * Egyptian/Tajika Hadda (Terms) bounds per sign (0..11) from Tajika Neelakanthi.
 */
const TAJIKA_HADDA_BOUNDS: Array<Array<[number, SevenPlanetId]>> = [
  [[6, 'Jupiter'], [12, 'Venus'], [20, 'Mercury'], [25, 'Mars'], [30, 'Saturn']], // Aries
  [[8, 'Venus'], [14, 'Mercury'], [22, 'Jupiter'], [27, 'Saturn'], [30, 'Mars']], // Taurus
  [[6, 'Mercury'], [12, 'Jupiter'], [17, 'Venus'], [24, 'Mars'], [30, 'Saturn']], // Gemini
  [[7, 'Mars'], [13, 'Venus'], [19, 'Mercury'], [26, 'Jupiter'], [30, 'Saturn']], // Cancer
  [[6, 'Jupiter'], [11, 'Venus'], [18, 'Saturn'], [24, 'Mercury'], [30, 'Mars']], // Leo
  [[7, 'Mercury'], [17, 'Venus'], [21, 'Jupiter'], [28, 'Mars'], [30, 'Saturn']], // Virgo
  [[6, 'Saturn'], [14, 'Mercury'], [21, 'Jupiter'], [28, 'Venus'], [30, 'Mars']], // Libra
  [[7, 'Mars'], [11, 'Venus'], [19, 'Mercury'], [24, 'Jupiter'], [30, 'Saturn']], // Scorpio
  [[12, 'Jupiter'], [17, 'Venus'], [21, 'Mercury'], [26, 'Saturn'], [30, 'Mars']], // Sagittarius
  [[7, 'Mercury'], [14, 'Jupiter'], [22, 'Venus'], [26, 'Saturn'], [30, 'Mars']], // Capricorn
  [[7, 'Mercury'], [13, 'Venus'], [20, 'Jupiter'], [25, 'Mars'], [30, 'Saturn']], // Aquarius
  [[12, 'Venus'], [16, 'Jupiter'], [19, 'Mercury'], [28, 'Mars'], [30, 'Saturn']], // Pisces
];

const EXALT_DEGREES: Record<SevenPlanetId, number> = {
  Sun: 10, // 10° Aries
  Moon: 33, // 3° Taurus
  Mars: 298, // 28° Capricorn
  Mercury: 165, // 15° Virgo
  Jupiter: 95, // 5° Cancer
  Venus: 357, // 27° Pisces
  Saturn: 200, // 20° Libra
};

const TAJIKA_FRIENDS: Record<SevenPlanetId, Set<SevenPlanetId>> = {
  Sun: new Set(['Moon', 'Mars', 'Jupiter']),
  Moon: new Set(['Sun', 'Mercury']),
  Mars: new Set(['Sun', 'Moon', 'Jupiter']),
  Mercury: new Set(['Sun', 'Venus']),
  Jupiter: new Set(['Sun', 'Moon', 'Mars']),
  Venus: new Set(['Mercury', 'Saturn']),
  Saturn: new Set(['Mercury', 'Venus']),
};

const TAJIKA_ENEMIES: Record<SevenPlanetId, Set<SevenPlanetId>> = {
  Sun: new Set(['Venus', 'Saturn']),
  Moon: new Set([]),
  Mars: new Set(['Mercury']),
  Mercury: new Set(['Moon']),
  Jupiter: new Set(['Mercury', 'Venus']),
  Venus: new Set(['Sun', 'Moon']),
  Saturn: new Set(['Sun', 'Moon', 'Mars']),
};

function getHaddaLord(signIndex: number, degreeInSign: number): SevenPlanetId {
  const table = TAJIKA_HADDA_BOUNDS[signIndex];
  for (const [limit, lord] of table) {
    if (degreeInSign < limit) return lord;
  }
  return table[table.length - 1][1];
}

function getTajikaDignityScore(planet: SevenPlanetId, lord: SevenPlanetId, maxPts: number): number {
  if (planet === lord) return maxPts;
  if (TAJIKA_FRIENDS[planet].has(lord)) return maxPts * 0.75;
  if (TAJIKA_ENEMIES[planet].has(lord)) return maxPts * 0.25;
  return maxPts * 0.5;
}

/**
 * Compute Pancha-Vargiya Bala (0..20 scale per Tajika Neelakanthi) for a planet in the Varshaphala chart.
 */
function computePanchaVargiyaBala(p: PlanetPosition): {
  kshetra: number;
  uchcha: number;
  hadda: number;
  drekkana: number;
  navamsha: number;
  total: number;
} {
  const pid = p.id as SevenPlanetId;

  // 1. Kshetra Bala (max 30 raw -> /4 = 7.5)
  const signLord = SIGNS[p.signIndex].lord as SevenPlanetId;
  const kshetra = getTajikaDignityScore(pid, signLord, 30);

  // 2. Uchcha Bala (max 20 raw based on distance from debilitation point)
  const debilDeg = normalizeDegrees(EXALT_DEGREES[pid] + 180);
  let diff = Math.abs(p.longitude - debilDeg);
  if (diff > 180) diff = 360 - diff;
  const uchcha = (diff / 180) * 20;

  // 3. Hadda Bala (max 15 raw)
  const haddaLord = getHaddaLord(p.signIndex, p.degreeInSign);
  const hadda = getTajikaDignityScore(pid, haddaLord, 15);

  // 4. Drekkana Bala (max 10 raw)
  const d3Sign = computeVargaPlacement(p.longitude, 'D3').signIndex;
  const drekkana = getTajikaDignityScore(pid, SIGNS[d3Sign].lord as SevenPlanetId, 10);

  // 5. Navamsha Bala (max 5 raw)
  const d9Sign = getNavamshaSignIndex(p.longitude);
  const navamsha = getTajikaDignityScore(pid, SIGNS[d9Sign].lord as SevenPlanetId, 5);

  // Tajika Neelakanthi divides total of 80 raw points by 4 -> 0..20 Vishwa Bala scale
  const total = Number(((kshetra + uchcha + hadda + drekkana + navamsha) / 4).toFixed(2));
  return {
    kshetra: Number((kshetra / 4).toFixed(2)),
    uchcha: Number((uchcha / 4).toFixed(2)),
    hadda: Number((hadda / 4).toFixed(2)),
    drekkana: Number((drekkana / 4).toFixed(2)),
    navamsha: Number((navamsha / 4).toFixed(2)),
    total,
  };
}

/**
 * Tajika Neelakanthi Harsha Bala (0..20 scale — 4 folds of 5 points each):
 * 1. Sthana (Joy house: Sun H9, Moon H3, Mars H6, Merc H1, Jup H11, Ven H5, Sat H12)
 * 2. Uchcha/Swakshetra (Own sign, Moolatrikona, or Exalted)
 * 3. Stri-Purusha (Masculine planets Sun/Mars/Jup in odd houses/signs; feminine Moon/Ven/Sat in even; Merc both)
 * 4. Dina-Ratri (Day return: Sun/Jup/Sat; Night return: Moon/Mars/Ven; Merc in H1/both)
 */
const HARSHA_JOY_HOUSE: Record<SevenPlanetId, number> = {
  Sun: 9,
  Moon: 3,
  Mars: 6,
  Mercury: 1,
  Jupiter: 11,
  Venus: 5,
  Saturn: 12,
};

function computeHarshaBala(p: PlanetPosition, isVarshaDaytime: boolean): number {
  const pid = p.id as SevenPlanetId;
  let pts = 0;
  // 1. Sthana Bala (Joy house)
  if (p.wholeSignHouse === HARSHA_JOY_HOUSE[pid]) pts += 5;
  // 2. Uchcha / Swakshetra Bala
  if (p.dignity === 'Exalted' || p.dignity === 'Own Sign' || p.dignity === 'Moolatrikona') pts += 5;
  // 3. Stri-Purusha Bala (first 6 houses = feminine [1..6], last 6 = masculine [7..12] or odd/even sign)
  const isMascPlanet = pid === 'Sun' || pid === 'Mars' || pid === 'Jupiter';
  const isFemPlanet = pid === 'Moon' || pid === 'Venus' || pid === 'Saturn';
  const isOddSign = p.signIndex % 2 === 0;
  if (pid === 'Mercury' || (isMascPlanet && isOddSign) || (isFemPlanet && !isOddSign)) pts += 5;
  // 4. Dina-Ratri Bala
  const isDayPlanet = pid === 'Sun' || pid === 'Jupiter' || pid === 'Saturn';
  const isNightPlanet = pid === 'Moon' || pid === 'Mars' || pid === 'Venus';
  if (pid === 'Mercury' || (isVarshaDaytime && isDayPlanet) || (!isVarshaDaytime && isNightPlanet)) pts += 5;
  return pts;
}

/**
 * Tripataki Chakra Vedha (Tajika Neelakanthi) on Varsha Moon:
 * Maps 4-fold progression of planets from Varsha Moon's sign to detect benefic vs malefic piercing.
 */
function evaluateTripatakiVedha(
  varshaMoon: PlanetPosition,
  sevenPos: PlanetPosition[],
  completedYears: number,
): { beneficVedha: PlanetId[]; maleficVedha: PlanetId[] } {
  const beneficVedha: PlanetId[] = [];
  const maleficVedha: PlanetId[] = [];
  // Tripataki cyclic progression: Moon moves 1 sign/year (mod 9 or 12); planets at 1st/5th/7th/9th from progressed Moon cast Vedha
  const moonProgSign = (varshaMoon.signIndex + Math.max(0, completedYears)) % 12;
  const vedhaOffsets = new Set([1, 5, 7, 9]);
  for (const p of sevenPos) {
    if (p.id === 'Moon') continue;
    const dist = getWholeSignHouse(p.signIndex, moonProgSign);
    if (!vedhaOffsets.has(dist)) continue;
    if (p.id === 'Jupiter' || p.id === 'Venus' || p.id === 'Mercury') {
      beneficVedha.push(p.id);
    } else {
      maleficVedha.push(p.id);
    }
  }
  return { beneficVedha, maleficVedha };
}

/**
 * Tajika aspect relationship between two signs (1-based distance from sign A to sign B):
 * - Friendly / Openly Friendly: 3, 11 (Sextile 60°), 5, 9 (Trine 120°)
 * - Inimical / Openly Inimical: 1 (Conjunction 0°), 4, 10 (Square 90°), 7 (Opposition 180°)
 * - Neutral (No Tajika aspect): 2, 6, 8, 12
 */
function getTajikaAspectKind(
  signA: number,
  signB: number,
): { hasAspect: boolean; kind: 'Conjunction' | 'Sextile' | 'Square' | 'Trine' | 'Opposition' | 'None'; nature: 'Friendly' | 'Inimical' | 'Neutral' } {
  const houseDist = ((signB - signA + 12) % 12) + 1;
  if (houseDist === 1) return { hasAspect: true, kind: 'Conjunction', nature: 'Inimical' };
  if (houseDist === 7) return { hasAspect: true, kind: 'Opposition', nature: 'Inimical' };
  if (houseDist === 4 || houseDist === 10) return { hasAspect: true, kind: 'Square', nature: 'Inimical' };
  if (houseDist === 5 || houseDist === 9) return { hasAspect: true, kind: 'Trine', nature: 'Friendly' };
  if (houseDist === 3 || houseDist === 11) return { hasAspect: true, kind: 'Sextile', nature: 'Friendly' };
  return { hasAspect: false, kind: 'None', nature: 'Neutral' };
}

/**
 * Compute a Tajika Saham (Arabic/Sensitive Part) with Tajika Neelakanthi Day/Night formula & +30° rule.
 * Formula: (A - B + Asc). Add 30° if Ascendant is NOT situated between B and A going zodiacally from B -> A.
 */
function computeSaham(
  name: string,
  domain: string,
  lonA: number,
  lonB: number,
  ascLon: number,
  varshaAscSignIndex: number,
  formulaLabel: string,
): TajikaSahamRow {
  const a = normalizeDegrees(lonA);
  const b = normalizeDegrees(lonB);
  const asc = normalizeDegrees(ascLon);

  let raw = normalizeDegrees(a - b + asc);
  // Check if Asc lies in the zodiacal arc from B to A
  const arcBA = normalizeDegrees(a - b);
  const arcBAsc = normalizeDegrees(asc - b);
  const ascBetween = arcBAsc <= arcBA;
  if (!ascBetween) {
    raw = normalizeDegrees(raw + 30);
  }

  const signIndex = Math.floor(raw / 30) % 12;
  const house = getWholeSignHouse(signIndex, varshaAscSignIndex);
  return {
    name,
    domain,
    longitude: Number(raw.toFixed(6)),
    signIndex,
    signName: SIGNS[signIndex].english,
    degreeFormatted: formatDms(raw % 30).formatted,
    varshaHouse: house,
    lord: SIGNS[signIndex].lord,
    formulaUsed: `${formulaLabel}${ascBetween ? '' : ' (+30° rule)'}`,
  };
}

/**
 * Muntha house placement classical summary per Tajika Neelakanthi.
 */
const MUNTHA_HOUSE_VERDICTS: Record<number, { quality: 'Favorable' | 'Mixed' | 'Challenging'; note: string }> = {
  1: { quality: 'Favorable', note: 'Strong personal vitality, initiative, and public recognition.' },
  2: { quality: 'Favorable', note: 'Financial gains, family stability, and resource accumulation.' },
  3: { quality: 'Favorable', note: 'Courage, productive travel, communication, and sibling support.' },
  4: { quality: 'Challenging', note: 'Domestic restlessness or property expenses; manage stress carefully.' },
  5: { quality: 'Favorable', note: 'Intellectual clarity, creative achievement, and educational progress.' },
  6: { quality: 'Challenging', note: 'Heightened competition, workload friction, or minor health vigilance.' },
  7: { quality: 'Challenging', note: 'Partnership adjustments or travel pressures; diplomacy advised.' },
  8: { quality: 'Challenging', note: 'Delays, sudden transitions, or chronic fatigue; conservative pacing advised.' },
  9: { quality: 'Favorable', note: 'Fortune, mentorship, institutional favor, and long-distance opportunity.' },
  10: { quality: 'Favorable', note: 'Career advancement, authority, and visible professional milestones.' },
  11: { quality: 'Favorable', note: 'Fulfillment of ambitions, income growth, and supportive alliances.' },
  12: { quality: 'Challenging', note: 'Elevated expenditure, relocation, or withdrawal for restructuring.' },
};

/**
 * Assemble complete deterministic Tajika / Varshaphala analysis from an exact Solar Return chart.
 */
export function buildTajikaVarshaphala(params: {
  varshaYear: number;
  completedYears: number;
  natalSunLongitude: number;
  natalMoonLongitude: number;
  natalAscendantSignIndex: number;
  returnLocalFormatted: string;
  returnUtcIso: string;
  returnTimezoneLabel: string;
  returnStartMs: number;
  nextReturnMs: number;
  isVarshaDaytime: boolean;
  ayanamsaName: string;
  varshaAscendant: AscendantInfo;
  varshaPlanets: PlanetPosition[];
}): TajikaVarshaphalaResult {
  const {
    varshaYear,
    completedYears,
    natalSunLongitude,
    natalMoonLongitude,
    natalAscendantSignIndex,
    returnLocalFormatted,
    returnUtcIso,
    returnTimezoneLabel,
    returnStartMs,
    nextReturnMs,
    isVarshaDaytime,
    ayanamsaName,
    varshaAscendant,
    varshaPlanets,
  } = params;

  const varshaSun = varshaPlanets.find((p) => p.id === 'Sun')!;
  const varshaMoon = varshaPlanets.find((p) => p.id === 'Moon')!;
  const varshaMercury = varshaPlanets.find((p) => p.id === 'Mercury')!;
  const varshaJupiter = varshaPlanets.find((p) => p.id === 'Jupiter')!;
  const varshaVenus = varshaPlanets.find((p) => p.id === 'Venus')!;
  const varshaSaturn = varshaPlanets.find((p) => p.id === 'Saturn')!;

  // Sun return residual arcseconds
  let sunDeltaDeg = Math.abs(varshaSun.longitude - natalSunLongitude);
  if (sunDeltaDeg > 180) sunDeltaDeg = 360 - sunDeltaDeg;

  // 1. Muntha
  const munthaSignIndex = (natalAscendantSignIndex + Math.max(0, completedYears)) % 12;
  const munthaHouse = getWholeSignHouse(munthaSignIndex, varshaAscendant.signIndex);
  const munthaLord = SIGNS[munthaSignIndex].lord as SevenPlanetId;
  const munthaInfo = MUNTHA_HOUSE_VERDICTS[munthaHouse];

  // 2. Pancha-Vargiya Bala & Harsha Bala for all 7 planets
  const pvbMap = new Map<SevenPlanetId, ReturnType<typeof computePanchaVargiyaBala>>();
  const harshaBalaMap = new Map<SevenPlanetId, number>();
  const pvbByPlanet = {} as Record<SevenPlanetId, number>;
  for (const pid of SEVEN_PLANETS) {
    const pos = varshaPlanets.find((p) => p.id === pid)!;
    const pvb = computePanchaVargiyaBala(pos);
    pvbMap.set(pid, pvb);
    pvbByPlanet[pid] = pvb.total;
    harshaBalaMap.set(pid, computeHarshaBala(pos, isVarshaDaytime));
  }

  // 3. Panchadhikari (5 Office-Bearers) & Varsheshwara (Lord of the Year)
  const birthLagnaLord = SIGNS[natalAscendantSignIndex].lord as SevenPlanetId;
  const varshaLagnaLord = SIGNS[varshaAscendant.signIndex].lord as SevenPlanetId;
  const trirashiLord = isVarshaDaytime
    ? TRIRASHI_DAY[varshaAscendant.signIndex]
    : TRIRASHI_NIGHT[varshaAscendant.signIndex];
  const dinRatriLord = (isVarshaDaytime ? SIGNS[varshaSun.signIndex].lord : SIGNS[varshaMoon.signIndex].lord) as SevenPlanetId;

  const officeDefs: Array<{ office: string; planet: SevenPlanetId }> = [
    { office: 'Muntha Lord (Munthesha)', planet: munthaLord },
    { office: 'Birth Lagna Lord (Janma Lagnesha)', planet: birthLagnaLord },
    { office: 'Varsha Lagna Lord (Varsha Lagnesha)', planet: varshaLagnaLord },
    { office: `Trirashi Pati (${isVarshaDaytime ? 'Day' : 'Night'})`, planet: trirashiLord },
    { office: `Din-Ratri Pati (${isVarshaDaytime ? 'Sun Sign Lord' : 'Moon Sign Lord'})`, planet: dinRatriLord },
  ];

  const panchadhikari: TajikaPanchadhikariRow[] = officeDefs.map((o) => {
    const pos = varshaPlanets.find((p) => p.id === o.planet)!;
    const pvb = pvbMap.get(o.planet)!;
    const aspToLagna = getTajikaAspectKind(pos.signIndex, varshaAscendant.signIndex);
    return {
      office: o.office,
      planet: o.planet,
      varshaHouse: pos.wholeSignHouse,
      varshaSignName: pos.signName,
      aspectsVarshaLagna: aspToLagna.hasAspect,
      aspectType: aspToLagna.kind,
      panchaVargiyaBala: pvb.total,
      isVarsheshwara: false,
    };
  });

  // Varsheshwara selection per Tajika Neelakanthi: strongest among Panchadhikari who aspects Varsha Lagna;
  // fallback to Muntha lord or overall strongest Panchadhikari if none aspects Lagna.
  const aspectingCandidates = panchadhikari.filter((r) => r.aspectsVarshaLagna);
  const pool = aspectingCandidates.length > 0 ? aspectingCandidates : panchadhikari;
  const winner = [...pool].sort((a, b) => b.panchaVargiyaBala - a.panchaVargiyaBala)[0];
  for (const row of panchadhikari) {
    if (row.planet === winner.planet) row.isVarsheshwara = true;
  }

  // 4. Essential Sahams (Day/Night reversal per Tajika Neelakanthi)
  const ascLon = varshaAscendant.longitude;
  const varshaAscSign = varshaAscendant.signIndex;
  const varshaMars = varshaPlanets.find((p) => p.id === 'Mars')!;

  const punyaSaham = computeSaham(
    'Punya Saham',
    'Fortune, merit & general prosperity',
    isVarshaDaytime ? varshaMoon.longitude : varshaSun.longitude,
    isVarshaDaytime ? varshaSun.longitude : varshaMoon.longitude,
    ascLon,
    varshaAscSign,
    isVarshaDaytime ? 'Moon − Sun + Lagna' : 'Sun − Moon + Lagna',
  );

  const sahams: TajikaSahamRow[] = [
    punyaSaham,
    computeSaham(
      'Vidya Saham',
      'Learning, scholarship & wisdom',
      isVarshaDaytime ? varshaSun.longitude : varshaMoon.longitude,
      isVarshaDaytime ? varshaMoon.longitude : varshaSun.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Sun − Moon + Lagna' : 'Moon − Sun + Lagna',
    ),
    computeSaham(
      'Yashas Saham',
      'Fame, public honors & reputation',
      isVarshaDaytime ? varshaJupiter.longitude : punyaSaham.longitude,
      isVarshaDaytime ? punyaSaham.longitude : varshaJupiter.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Jupiter − Punya + Lagna' : 'Punya − Jupiter + Lagna',
    ),
    computeSaham(
      'Karma Saham',
      'Vocation, enterprise & concrete deeds',
      isVarshaDaytime ? varshaMars.longitude : varshaMercury.longitude,
      isVarshaDaytime ? varshaMercury.longitude : varshaMars.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Mars − Mercury + Lagna' : 'Mercury − Mars + Lagna',
    ),
    computeSaham(
      'Vivaha Saham',
      'Marriage, alliances & partnerships',
      isVarshaDaytime ? varshaVenus.longitude : varshaSaturn.longitude,
      isVarshaDaytime ? varshaSaturn.longitude : varshaVenus.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Venus − Saturn + Lagna' : 'Saturn − Venus + Lagna',
    ),
    computeSaham(
      'Mitra Saham',
      'Allies, friends & supporters',
      isVarshaDaytime ? varshaJupiter.longitude : varshaVenus.longitude,
      isVarshaDaytime ? varshaVenus.longitude : varshaJupiter.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Jupiter − Venus + Lagna' : 'Venus − Jupiter + Lagna',
    ),
    computeSaham(
      'Rajya Saham',
      'State favor, leadership & status',
      isVarshaDaytime ? varshaSaturn.longitude : varshaSun.longitude,
      isVarshaDaytime ? varshaSun.longitude : varshaSaturn.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Saturn − Sun + Lagna' : 'Sun − Saturn + Lagna',
    ),
    computeSaham(
      'Mahatmya Saham',
      'Dignity, eminence & personal stature',
      isVarshaDaytime ? punyaSaham.longitude : varshaMars.longitude,
      isVarshaDaytime ? varshaMars.longitude : punyaSaham.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Punya − Mars + Lagna' : 'Mars − Punya + Lagna',
    ),
    computeSaham(
      'Artha Saham',
      'Material wealth, savings & financial reserves',
      isVarshaDaytime ? varshaJupiter.longitude : varshaMoon.longitude,
      isVarshaDaytime ? varshaMoon.longitude : varshaJupiter.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Jupiter − Moon + Lagna' : 'Moon − Jupiter + Lagna',
    ),
    computeSaham(
      'Roga Saham',
      'Health vigilance, recovery & bodily resilience',
      isVarshaDaytime ? varshaSaturn.longitude : varshaMoon.longitude,
      isVarshaDaytime ? varshaMoon.longitude : varshaSaturn.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Saturn − Moon + Lagna' : 'Moon − Saturn + Lagna',
    ),
    computeSaham(
      'Paradesha Saham',
      'Long-distance travel, relocation & foreign links',
      isVarshaDaytime ? varshaSaturn.longitude : varshaMars.longitude,
      isVarshaDaytime ? varshaMars.longitude : varshaSaturn.longitude,
      ascLon,
      varshaAscSign,
      isVarshaDaytime ? 'Saturn − Mars + Lagna' : 'Mars − Saturn + Lagna',
    ),
  ];

  // 5. Pairwise Tajika Aspects & Classical Yogas (Ithasala, Easarapha, Kamboola, Nakta, Yamaya)
  const aspects: TajikaAspectRow[] = [];
  const rawYogas: RawTajikaYogaInput[] = [];

  const sevenPos = SEVEN_PLANETS.map((id) => varshaPlanets.find((p) => p.id === id)!);
  const ithasalaPairs: Array<{ fast: PlanetPosition; slow: PlanetPosition; aspectKind: string; orbGap: number }> = [];

  for (let i = 0; i < sevenPos.length; i++) {
    for (let j = i + 1; j < sevenPos.length; j++) {
      const p1 = sevenPos[i];
      const p2 = sevenPos[j];
      const asp = getTajikaAspectKind(p1.signIndex, p2.signIndex);
      if (!asp.hasAspect) continue;

      const meanOrb = (DEEPTAMSHA_ORB[p1.id as SevenPlanetId] + DEEPTAMSHA_ORB[p2.id as SevenPlanetId]) / 2;
      const degDiff = Math.abs(p1.degreeInSign - p2.degreeInSign);
      if (degDiff > meanOrb) continue;

      const fast =
        TAJIKA_SPEED_RANK[p1.id as SevenPlanetId] > TAJIKA_SPEED_RANK[p2.id as SevenPlanetId]
          ? p1
          : p2;
      const slow = fast.id === p1.id ? p2 : p1;

      // Retrograde-aware applying direction (Tajika Neelakanthi):
      // Direct fast applies when fast < slow; retrograde fast applies backward when fast > slow.
      const isApplying =
        !fast.isRetrograde && !slow.isRetrograde
          ? fast.degreeInSign <= slow.degreeInSign
          : fast.isRetrograde && !slow.isRetrograde
            ? fast.degreeInSign >= slow.degreeInSign
            : !fast.isRetrograde && slow.isRetrograde
              ? fast.degreeInSign <= slow.degreeInSign
              : fast.degreeInSign >= slow.degreeInSign;
      const state: TajikaAspectRow['state'] = isApplying ? 'Applying (Ithasala)' : 'Separating (Easarapha)';

      aspects.push({
        planetA: fast.id,
        planetB: slow.id,
        aspectKind: asp.kind,
        nature: asp.nature,
        degreeGap: Number(degDiff.toFixed(2)),
        allowedOrb: Number(meanOrb.toFixed(2)),
        state,
      });

      if (isApplying) {
        ithasalaPairs.push({ fast, slow, aspectKind: asp.kind, orbGap: degDiff });
        const subtype =
          degDiff <= 1 ? 'Muthasila (Exact <= 1°)' : degDiff <= meanOrb ? 'Vartamana Ithasala' : 'Ithasala';
        rawYogas.push({
          name: `Ithasala Yoga (${fast.id} → ${slow.id})`,
          type: 'Ithasala',
          planets: [fast.id, slow.id],
          summary: `${subtype} via ${asp.kind} (${asp.nature}): faster ${fast.id} (${fast.degreeFormatted}${fast.isRetrograde ? ', R' : ''}) applies to slower ${slow.id} (${slow.degreeFormatted}${slow.isRetrograde ? ', R' : ''}), orb ${degDiff.toFixed(2)}° ≤ ${meanOrb.toFixed(1)}°.`,
          verdict: asp.nature === 'Friendly' ? 'Favorable' : 'Mixed',
          citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Ithasala)',
        });

        // Radda Yoga: Ithasala weakened by combustion, debilitation, or cadent dusthana placement
        const fastWeak = fast.isCombust || fast.dignity === 'Debilitated' || [6, 8, 12].includes(fast.wholeSignHouse);
        const slowWeak = slow.isCombust || slow.dignity === 'Debilitated' || [6, 8, 12].includes(slow.wholeSignHouse);
        if (fastWeak && slowWeak) {
          rawYogas.push({
            name: `Durapha / Radda Yoga (${fast.id}–${slow.id})`,
            type: 'Radda',
            planets: [fast.id, slow.id],
            summary: `Both applying planets (${fast.id} and ${slow.id}) face combustion, debilitation, or dusthana pressure, cancelling easy fulfillment and requiring patient rework.`,
            verdict: 'Challenging',
            citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Radda / Durapha)',
          });
        } else if (fastWeak && !slowWeak && (slow.dignity === 'Exalted' || slow.dignity === 'Own Sign' || (pvbMap.get(slow.id as SevenPlanetId)?.total ?? 0) >= 12)) {
          rawYogas.push({
            name: `Duhphali Kuttha (${fast.id} → ${slow.id})`,
            type: 'Duhphali Kuttha',
            planets: [fast.id, slow.id],
            summary: `Weaker faster ${fast.id} applies to strong slower ${slow.id} — initial hurdles yield to earned progress through steady persistence.`,
            verdict: 'Mixed',
            citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Duhphali Kuttha)',
          });
        } else if (
          !fastWeak &&
          !slowWeak &&
          [1, 2, 4, 5, 7, 8, 10, 11].includes(fast.wholeSignHouse) &&
          [1, 2, 4, 5, 7, 8, 10, 11].includes(slow.wholeSignHouse) &&
          (fast.id === varshaLagnaLord || slow.id === varshaLagnaLord || fast.id === winner.planet || slow.id === winner.planet)
        ) {
          rawYogas.push({
            name: `Kuttha Yoga (${fast.id}–${slow.id})`,
            type: 'Kuttha',
            planets: [fast.id, slow.id],
            summary: `Strong key annual rulers (${fast.id} & ${slow.id}) placed in Kendras/Panapharas form an unimpeded Ithasala, fortifying visible accomplishment.`,
            verdict: 'Favorable',
            citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Kuttha)',
          });
        }
      } else {
        rawYogas.push({
          name: `Easarapha Yoga (${fast.id} / ${slow.id})`,
          type: 'Easarapha',
          planets: [fast.id, slow.id],
          summary: `Separating ${asp.kind}: faster ${fast.id} (${fast.degreeFormatted}) has moved past slower ${slow.id} (${slow.degreeFormatted}) by ${degDiff.toFixed(2)}°. Indicates diminishing or already-passed momentum.`,
          verdict: 'Challenging',
          citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Easarapha)',
        });
      }
    }
  }

  // Ikkabala & Induvara Yogas (distribution of all 7 planets across Kendras/Panapharas vs Apoklimas)
  const kendraPanaphara = new Set([1, 2, 4, 5, 7, 8, 10, 11]);
  const apoklima = new Set([3, 6, 9, 12]);
  if (sevenPos.every((p) => kendraPanaphara.has(p.wholeSignHouse))) {
    rawYogas.push({
      name: 'Ikkabala Yoga (All 7 Planets in Kendras/Panapharas)',
      type: 'Ikkabala',
      planets: SEVEN_PLANETS,
      summary: 'All seven classical planets occupy Kendras or Panapharas in the Varsha chart, signaling strong fortune, ease of execution, and tangible annual rewards.',
      verdict: 'Favorable',
      citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Ikkabala)',
    });
  } else if (sevenPos.every((p) => apoklima.has(p.wholeSignHouse))) {
    rawYogas.push({
      name: 'Induvara Yoga (All 7 Planets in Apoklimas)',
      type: 'Induvara',
      planets: SEVEN_PLANETS,
      summary: 'All seven classical planets occupy Apoklima houses (3, 6, 9, 12), indicating delayed results, heavier effort, and a year best spent consolidating.',
      verdict: 'Challenging',
      citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Induvara)',
    });
  }

  // Manau Yoga: Mars or Saturn casting a close inimical aspect (1/4/7/10) onto an active Ithasala planet
  for (const ip of ithasalaPairs) {
    const spoiler = sevenPos.find((m) => {
      if (m.id !== 'Mars' && m.id !== 'Saturn') return false;
      if (m.id === ip.fast.id || m.id === ip.slow.id) return false;
      const aspF = getTajikaAspectKind(m.signIndex, ip.fast.signIndex);
      const aspS = getTajikaAspectKind(m.signIndex, ip.slow.signIndex);
      const hitsFast = aspF.hasAspect && aspF.nature === 'Inimical' && Math.abs(m.degreeInSign - ip.fast.degreeInSign) <= 8;
      const hitsSlow = aspS.hasAspect && aspS.nature === 'Inimical' && Math.abs(m.degreeInSign - ip.slow.degreeInSign) <= 8;
      return hitsFast || hitsSlow;
    });
    if (spoiler) {
      rawYogas.push({
        name: `Manau Yoga (${spoiler.id} obstructs ${ip.fast.id}–${ip.slow.id})`,
        type: 'Manau',
        planets: [spoiler.id, ip.fast.id, ip.slow.id],
        summary: `Malefic ${spoiler.id} casts a tight inimical aspect onto the ${ip.fast.id}–${ip.slow.id} Ithasala, introducing late friction or external interference before completion.`,
        verdict: 'Challenging',
        citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Manau)',
      });
      break;
    }
  }

  // Tambira Yoga: Faster planet at >=29° about to enter next sign and immediately form an Ithasala there
  for (const fast of sevenPos) {
    if (fast.degreeInSign < 29 || fast.isRetrograde) continue;
    const nextSign = (fast.signIndex + 1) % 12;
    const target = sevenPos.find((slow) => {
      if (slow.id === fast.id) return false;
      if (TAJIKA_SPEED_RANK[fast.id as SevenPlanetId] <= TAJIKA_SPEED_RANK[slow.id as SevenPlanetId]) return false;
      const asp = getTajikaAspectKind(nextSign, slow.signIndex);
      return asp.hasAspect && slow.degreeInSign <= 8;
    });
    if (target) {
      rawYogas.push({
        name: `Tambira Yoga (${fast.id} entering ${SIGNS[nextSign].english} → ${target.id})`,
        type: 'Tambira',
        planets: [fast.id, target.id],
        summary: `${fast.id} at ${fast.degreeFormatted} is about to enter ${SIGNS[nextSign].english} and immediately form an applying aspect with ${target.id}, bringing breakthroughs after an initial transition.`,
        verdict: 'Favorable',
        citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Tambira)',
      });
      break;
    }
  }

  // Kamboola Yoga: Moon forms an Ithasala with either planet of an existing Ithasala pair
  const moonIthasalaTargets = new Set<PlanetId>(
    ithasalaPairs
      .filter((ip) => ip.fast.id === 'Moon' || ip.slow.id === 'Moon')
      .map((ip) => (ip.fast.id === 'Moon' ? ip.slow.id : ip.fast.id)),
  );
  for (const ip of ithasalaPairs) {
    if (ip.fast.id === 'Moon' || ip.slow.id === 'Moon') continue;
    if (moonIthasalaTargets.has(ip.fast.id) || moonIthasalaTargets.has(ip.slow.id)) {
      rawYogas.push({
        name: `Kamboola Yoga (Moon + ${ip.fast.id} + ${ip.slow.id})`,
        type: 'Kamboola',
        planets: ['Moon', ip.fast.id, ip.slow.id],
        summary: `Moon reinforces the ${ip.fast.id}–${ip.slow.id} Ithasala via direct applying aspect, strengthening accomplishment of the houses involved.`,
        verdict: 'Favorable',
        citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Kamboola)',
      });
      break;
    }
  }

  // Nakta Yoga (Transfer of light): two non-aspecting planets connected by a faster planet separating from one and applying to the other
  for (const fast of sevenPos) {
    const sepFrom = aspects.find((a) => a.planetA === fast.id && a.state === 'Separating (Easarapha)');
    const appTo = aspects.find((a) => a.planetA === fast.id && a.state === 'Applying (Ithasala)');
    if (sepFrom && appTo && sepFrom.planetB !== appTo.planetB) {
      const pB1 = varshaPlanets.find((p) => p.id === sepFrom.planetB)!;
      const pB2 = varshaPlanets.find((p) => p.id === appTo.planetB)!;
      if (!getTajikaAspectKind(pB1.signIndex, pB2.signIndex).hasAspect) {
        rawYogas.push({
          name: `Nakta Yoga (${fast.id} bridges ${pB1.id} → ${pB2.id})`,
          type: 'Nakta',
          planets: [fast.id, pB1.id, pB2.id],
          summary: `Faster ${fast.id} separates from ${pB1.id} and applies to ${pB2.id}, transferring light between two otherwise unaspected planets (intermediary mediation).`,
          verdict: 'Favorable',
          citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Nakta)',
        });
        break;
      }
    }
  }

  // Yamaya Yoga (Collection of light): slower planet receives applying Ithasalas from two unaspected faster planets
  for (const slow of sevenPos) {
    const incoming = ithasalaPairs.filter((ip) => ip.slow.id === slow.id);
    if (incoming.length >= 2) {
      const a = incoming[0].fast;
      const b = incoming[1].fast;
      if (!getTajikaAspectKind(a.signIndex, b.signIndex).hasAspect) {
        rawYogas.push({
          name: `Yamaya Yoga (${slow.id} collects ${a.id} & ${b.id})`,
          type: 'Yamaya',
          planets: [slow.id, a.id, b.id],
          summary: `Slower ${slow.id} receives applying Ithasalas from both ${a.id} and ${b.id}, uniting two unaspected significators via a senior authority or mediator.`,
          verdict: 'Favorable',
          citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya (Yamaya)',
        });
        break;
      }
    }
  }

  const tripatakiVedha = evaluateTripatakiVedha(varshaMoon, sevenPos, completedYears);

  const munthaSummary = {
    signIndex: munthaSignIndex,
    signName: SIGNS[munthaSignIndex].english,
    sanskritSign: SIGNS[munthaSignIndex].sanskrit,
    varshaHouse: munthaHouse,
    lord: munthaLord,
    quality: munthaInfo.quality,
    note: munthaInfo.note,
  };

  const varsheshwaraSummary = {
    planet: winner.planet,
    office: winner.office,
    panchaVargiyaBala: winner.panchaVargiyaBala,
    aspectsVarshaLagna: winner.aspectsVarshaLagna,
    rationale: winner.aspectsVarshaLagna
      ? `${winner.planet} (${winner.office}) leads the Panchadhikari with ${winner.panchaVargiyaBala}/20 Pancha-Vargiya Bala while aspecting Varsha Lagna (${winner.aspectType}).`
      : `${winner.planet} (${winner.office}) holds the highest Pancha-Vargiya Bala (${winner.panchaVargiyaBala}/20) among the five office-bearers.`,
  };

  // 6. Detailed Descriptive Varshaphala Narrative, 6-Domain Forecast & Mudda Dasha / Antardasha Timeline
  const { enrichedYogas, muddaDasha, annualReport } = buildTajikaAnnualNarrativeAndTimeline({
    varshaYear,
    completedYears,
    natalAscendantSignIndex,
    natalMoonLongitude,
    returnStartMs,
    nextReturnMs,
    isVarshaDaytime,
    varshaAscendant,
    varshaPlanets,
    muntha: munthaSummary,
    varsheshwara: varsheshwaraSummary,
    panchadhikari,
    sahams,
    aspects,
    rawYogas,
    pvbMap,
    harshaBalaMap,
    tripatakiVedha,
  });

  // Keep PlanetMeta reference clean
  void PLANET_META;

  return {
    varshaYear,
    completedYears,
    solarReturnLocalFormatted: returnLocalFormatted,
    solarReturnUtcIso: returnUtcIso,
    timezoneLabel: returnTimezoneLabel,
    ayanamsaName,
    natalSunLongitude: Number(natalSunLongitude.toFixed(6)),
    returnSunLongitude: Number(varshaSun.longitude.toFixed(6)),
    sunReturnPrecisionArcsec: Number((sunDeltaDeg * 3600).toFixed(2)),
    isVarshaDaytime,
    varshaAscendant,
    varshaPlanets,
    muntha: munthaSummary,
    varsheshwara: varsheshwaraSummary,
    panchadhikari,
    panchaVargiyaBalaByPlanet: pvbByPlanet,
    sahams,
    aspects,
    yogas: enrichedYogas,
    muddaDasha,
    annualReport,
    citation: 'Tajika Neelakanthi (Varshaphala — Solar Return, Muntha, Panchadhikari, Sahams, Shodashayogas, Harsha Bala, Tripataki, Patyayini & Mudda Dasha)',
  };
}
