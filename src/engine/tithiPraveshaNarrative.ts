import type {
  CalculationResult,
  DashaPeriod,
  DignityLevel,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  TithiPraveshaResult,
  VargaId,
} from '../shared/types';
import { SIGNS, angularDistance, evaluateDignity, getWholeSignHouse, normalizeDegrees } from './parashari';
import { detectClassicalYogas } from './yogas';
import { computeVargaPlacement } from './vargas';
import { computeAshtakavarga } from './ashtakavarga';
import { computePlanetaryAvasthas } from './shadbala';

export type TithiPraveshDomainId =
  | 'career'
  | 'wealth'
  | 'relationships'
  | 'health'
  | 'home'
  | 'growth';

export interface TithiPraveshPanchangaPillar {
  id: 'vaara' | 'hora' | 'tithi' | 'nakshatra' | 'yoga';
  limb: string;
  tattva: string;
  rulerLabel: string;
  verdict: 'Strong' | 'Supportive' | 'Mixed' | 'Caution';
  summary: string;
  lifeAreaFocus: string;
}

export interface TithiAshtottariSubPeriod {
  lord: PlanetId;
  startDateIso: string;
  endDateIso: string;
  durationDays: number;
  isActiveNow: boolean;
  tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution';
}

export interface TithiAshtottariPeriod {
  lord: PlanetId;
  startDateIso: string;
  endDateIso: string;
  durationDays: number;
  isActiveNow: boolean;
  tpHouse: number;
  tpSignName: string;
  dignity: DignityLevel;
  roles: string[];
  tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution';
  headline: string;
  narrative: string;
  practicalGuidance: string;
  antardashas: TithiAshtottariSubPeriod[];
}

export interface TithiPraveshDomainPrediction {
  id: TithiPraveshDomainId;
  title: string;
  shortTitle: string;
  rating: 'Strong' | 'Supportive' | 'Mixed' | 'Caution';
  score: number;
  headline: string;
  tpDrivers: string[];
  paragraphs: string[];
  supportingSignals: string[];
  watchOutSignals: string[];
  peakWindows: string[];
  cautionWindows: string[];
  practicalGuidance: string;
  citations: string[];
}

export interface TithiPraveshAnnualReport {
  overallVerdict: 'Favorable' | 'Moderately Favorable' | 'Mixed' | 'Challenging';
  overallScore: number;
  headline: string;
  executiveSummary: string[];
  tpLagnaFromNatal: number | null;
  tithiLord: PlanetId;
  yogaName: string;
  yogaQuality: 'Auspicious' | 'Neutral' | 'Challenging';
  moonNakshatraLord: PlanetId;
  cycleDurationDays: number;
  usesExactNextReturnSpan: boolean;
  panchangaPillars: TithiPraveshPanchangaPillar[];
  supportingFactors: string[];
  challengingFactors: string[];
  dashaPeriods: TithiAshtottariPeriod[];
  keyWindows: {
    bestWindows: Array<{ lord: PlanetId; dates: string; reason: string }>;
    sensitiveWindows: Array<{ lord: PlanetId; dates: string; reason: string }>;
  };
  domainPredictions: TithiPraveshDomainPrediction[];
  methodologyNote: string;
}

/** Classical 8-planet Tithi rulers (Sanjay Rath / Muhurta Chintamani / Vedic Panchanga). */
const TITHI_LORD_CYCLE: PlanetId[] = [
  'Sun',     // 1, 9, 16, 24
  'Moon',    // 2, 10, 17, 25
  'Mars',    // 3, 11, 18, 26
  'Mercury', // 4, 12, 19, 27
  'Jupiter', // 5, 13, 20, 28
  'Venus',   // 6, 14, 21, 29
  'Saturn',  // 7, 15 (Purnima), 22
  'Rahu',    // 8, 23, 30 (Amavasya)
];

const NITYA_YOGAS: Array<{ name: string; quality: 'Auspicious' | 'Neutral' | 'Challenging'; note: string }> = [
  { name: 'Vishkambha', quality: 'Challenging', note: 'initial friction before steady footing' },
  { name: 'Priti', quality: 'Auspicious', note: 'warmth, affection, and mutual goodwill' },
  { name: 'Ayushman', quality: 'Auspicious', note: 'vitality, endurance, and sustained alliances' },
  { name: 'Saubhagya', quality: 'Auspicious', note: 'good fortune, comfort, and harmonious partnerships' },
  { name: 'Shobhana', quality: 'Auspicious', note: 'grace, aesthetic refinement, and social favor' },
  { name: 'Atiganda', quality: 'Challenging', note: 'sharp tests requiring patience and composure' },
  { name: 'Sukarma', quality: 'Auspicious', note: 'meritorious deeds, ethical growth, and solid execution' },
  { name: 'Dhriti', quality: 'Auspicious', note: 'steadfast resolve, patience, and consolidation' },
  { name: 'Shoola', quality: 'Challenging', note: 'pointed disagreements that need gentle diplomacy' },
  { name: 'Ganda', quality: 'Challenging', note: 'delicate knots in contracts or relationships' },
  { name: 'Vriddhi', quality: 'Auspicious', note: 'progressive expansion, learning, and cumulative gains' },
  { name: 'Dhruva', quality: 'Auspicious', note: 'lasting commitments, stability, and firm roots' },
  { name: 'Vyaghata', quality: 'Challenging', note: 'sudden reversals unless plans stay disciplined' },
  { name: 'Harshana', quality: 'Auspicious', note: 'cheerfulness, recognition, and pleasant milestones' },
  { name: 'Vajra', quality: 'Neutral', note: 'resilient willpower paired with bluntness' },
  { name: 'Siddhi', quality: 'Auspicious', note: 'accomplishment, mastery, and timely breakthroughs' },
  { name: 'Vyatipata', quality: 'Challenging', note: 'unpredictable shifts calling for conservative timing' },
  { name: 'Variyan', quality: 'Auspicious', note: 'ease, comfort, and diplomatic openings' },
  { name: 'Parigha', quality: 'Challenging', note: 'obstacles that yield only to patient persistence' },
  { name: 'Shiva', quality: 'Auspicious', note: 'auspicious clarity, wisdom, and benevolent support' },
  { name: 'Siddha', quality: 'Auspicious', note: 'natural competence and smooth completion of goals' },
  { name: 'Sadhya', quality: 'Auspicious', note: 'attainable ambitions through methodical effort' },
  { name: 'Shubha', quality: 'Auspicious', note: 'bright outlook, charm, and constructive support' },
  { name: 'Shukla', quality: 'Auspicious', note: 'clear intentions, learning, and refined conduct' },
  { name: 'Brahma', quality: 'Auspicious', note: 'creative insight, counsel, and dignified alliances' },
  { name: 'Indra', quality: 'Auspicious', note: 'leadership, influence, and visible stature' },
  { name: 'Vaidhriti', quality: 'Challenging', note: 'contrary currents best met with restraint and calm' },
];

/** Classical 8-planet Ashtottari Dasha cycle (108 units total). */
const ASHTOTTARI_SEQUENCE: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 15 },
  { lord: 'Mars', years: 8 },
  { lord: 'Mercury', years: 17 },
  { lord: 'Saturn', years: 10 },
  { lord: 'Jupiter', years: 19 },
  { lord: 'Rahu', years: 12 },
  { lord: 'Venus', years: 21 },
];

/**
 * Standard 27-nakshatra Ashtottari starting map (Ardra = index 5 begins Sun;
 * 4-3-4-3-3-3-4-3 = 27 nakshatras).
 */
const ASHTOTTARI_NAK_GROUPS: Array<{ lord: PlanetId; startIdx: number; count: number }> = [
  { lord: 'Sun', startIdx: 5, count: 4 },       // Ardra, Punarvasu, Pushya, Ashlesha
  { lord: 'Moon', startIdx: 9, count: 3 },      // Magha, Purva Phalguni, Uttara Phalguni
  { lord: 'Mars', startIdx: 12, count: 4 },     // Hasta, Chitra, Swati, Vishakha
  { lord: 'Mercury', startIdx: 16, count: 3 },  // Anuradha, Jyeshtha, Mula
  { lord: 'Saturn', startIdx: 19, count: 3 },   // Purva Ashadha, Uttara Ashadha, Shravana
  { lord: 'Jupiter', startIdx: 22, count: 3 },  // Dhanishta, Shatabhisha, Purva Bhadrapada
  { lord: 'Rahu', startIdx: 25, count: 4 },     // Uttara Bhadrapada, Revati, Ashwini, Bharani
  { lord: 'Venus', startIdx: 2, count: 3 },     // Krittika, Rohini, Mrigashira
];

const SEVEN_PLANETS: SevenPlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const WAR_CANDIDATES: SevenPlanetId[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const NATURAL_MALEFICS = new Set<PlanetId>(['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu']);

const NATURAL_FRIENDS: Record<SevenPlanetId, Set<SevenPlanetId>> = {
  Sun: new Set(['Moon', 'Mars', 'Jupiter']),
  Moon: new Set(['Sun', 'Mercury']),
  Mars: new Set(['Sun', 'Moon', 'Jupiter']),
  Mercury: new Set(['Sun', 'Venus']),
  Jupiter: new Set(['Sun', 'Moon', 'Mars']),
  Venus: new Set(['Mercury', 'Saturn']),
  Saturn: new Set(['Mercury', 'Venus']),
};

const NATURAL_ENEMIES: Record<SevenPlanetId, Set<SevenPlanetId>> = {
  Sun: new Set(['Venus', 'Saturn']),
  Moon: new Set([]),
  Mars: new Set(['Mercury']),
  Mercury: new Set(['Moon']),
  Jupiter: new Set(['Mercury', 'Venus']),
  Venus: new Set(['Sun', 'Moon']),
  Saturn: new Set(['Sun', 'Moon', 'Mars']),
};

/** Classical Digbala peak houses (BPHS Ch. 27). */
const DIGBALA_PEAK_HOUSE: Record<SevenPlanetId, number> = {
  Jupiter: 1,
  Mercury: 1,
  Sun: 10,
  Mars: 10,
  Saturn: 7,
  Moon: 4,
  Venus: 4,
};

/** Classical Pushkara Navamsha padas per sign (1-indexed navamsha segments within each sign: 0..8). */
const PUSHKARA_NAVAMSHA_SEGMENTS: Record<'fire' | 'earth' | 'air' | 'water', number[]> = {
  fire: [6, 8],  // 20°00'-23°20' (Libra) & 26°40'-30°00' (Sagittarius)
  earth: [2, 4], // 6°40'-10°00' (Pisces) & 13°20'-16°40' (Taurus)
  air: [5, 7],   // 16°40'-20°00' (Pisces) & 23°20'-26°40' (Taurus)
  water: [0, 2], // 0°00'-3°20' (Cancer) & 6°40'-10°00' (Virgo)
};

const NATAL_LAGNA_ACTIVATION_NOTES: Record<number, { arena: string; tone: 'growth' | 'mixed' | 'recalibrate' }> = {
  1: { arena: 'personal reinvention, vitality, and direct self-initiated milestones', tone: 'growth' },
  2: { arena: 'family wealth, savings, speech, and stabilizing core resources', tone: 'growth' },
  3: { arena: 'courage, skill-building, communications, and self-driven initiatives', tone: 'mixed' },
  4: { arena: 'home, property, emotional roots, and inner contentment', tone: 'growth' },
  5: { arena: 'creativity, intellect, children, investments, and merit-based breakthroughs', tone: 'growth' },
  6: { arena: 'daily work discipline, service, health management, and overcoming rivals or debt', tone: 'recalibrate' },
  7: { arena: 'partnerships, marriage, contracts, and public-facing collaborations', tone: 'growth' },
  8: { arena: 'deep transformation, research, shared finances, and careful restructuring', tone: 'recalibrate' },
  9: { arena: 'dharma, fortune, mentors, higher learning, and meaningful long-distance travel', tone: 'growth' },
  10: { arena: 'career advancement, public visibility, leadership, and professional authority', tone: 'growth' },
  11: { arena: 'income expansion, influential networks, and fulfillment of long-term aims', tone: 'growth' },
  12: { arena: 'retreat, foreign connections, spiritual reflection, and mindful release of overhead', tone: 'recalibrate' },
};

const HOUSE_THEMES: Record<number, string> = {
  1: 'self, vitality, and personal initiative',
  2: 'savings, speech, and family security',
  3: 'effort, skills, communication, and short journeys',
  4: 'home, comfort, property, and peace of mind',
  5: 'creativity, discernment, children, and speculative gains',
  6: 'service, routine, health maintenance, and overcoming competition',
  7: 'partnerships, marriage, clients, and agreements',
  8: 'transformation, hidden work, research, and shared resources',
  9: 'fortune, mentorship, ethics, and long-distance travel',
  10: 'career, reputation, authority, and visible achievements',
  11: 'gains, networks, mentors, and realized ambitions',
  12: 'foreign links, introspection, expenses, and spiritual closure',
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function getTithiLord(tithiIndex: number): PlanetId {
  if (tithiIndex === 30) return 'Rahu';
  if (tithiIndex === 15) return 'Saturn';
  const offset = tithiIndex <= 15 ? (tithiIndex - 1) % 8 : (tithiIndex - 16) % 8;
  return TITHI_LORD_CYCLE[offset] ?? 'Sun';
}

/** 5th Panchanga Limb: Karana (60 half-tithis of 6° each, used internally for execution quality). */
function evaluateKarana(tithiAngleDeg: number): {
  name: string;
  quality: 'Supportive' | 'Challenging';
  delta: number;
} {
  const halfIdx = Math.min(59, Math.floor(normalizeDegrees(tithiAngleDeg) / 6)); // 0..59
  if (halfIdx === 0) return { name: 'Kimstughna', quality: 'Supportive', delta: 2 };
  if (halfIdx === 57) return { name: 'Shakuni', quality: 'Challenging', delta: -3 };
  if (halfIdx === 58) return { name: 'Chatushpada', quality: 'Challenging', delta: -2 };
  if (halfIdx === 59) return { name: 'Naga', quality: 'Challenging', delta: -3 };
  const movableNames = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)'] as const;
  const movableIdx = (halfIdx - 1) % 7;
  const name = movableNames[movableIdx];
  if (name === 'Vishti (Bhadra)') {
    return { name, quality: 'Challenging', delta: -4 };
  }
  return { name, quality: 'Supportive', delta: 2 };
}

function getDignityDelta(dignity: DignityLevel): number {
  switch (dignity) {
    case 'Exalted':
      return 14;
    case 'Moolatrikona':
      return 11;
    case 'Own Sign':
      return 10;
    case 'Great Friend':
      return 6;
    case 'Friend':
      return 3;
    case 'Neutral':
      return 0;
    case 'Enemy':
      return -5;
    case 'Great Enemy':
      return -9;
    case 'Debilitated':
      return -14;
    default:
      return 0;
  }
}

function getHouseDelta(house: number): number {
  if ([1, 5, 9, 10, 11].includes(house)) return 10;
  if ([2, 4, 7].includes(house)) return 6;
  if (house === 3) return 1;
  if (house === 6) return -5;
  if (house === 12) return -7;
  if (house === 8) return -10;
  return 0;
}

function getHouseLord(house: number, lagnaSignIndex: number): SevenPlanetId {
  const signIdx = (lagnaSignIndex + house - 1) % 12;
  return SIGNS[signIdx].lord as SevenPlanetId;
}

function getHousesOwnedBy(planet: PlanetId, lagnaSignIndex: number): number[] {
  const owned: number[] = [];
  for (let h = 1; h <= 12; h += 1) {
    if (getHouseLord(h, lagnaSignIndex) === planet) {
      owned.push(h);
    }
  }
  return owned;
}

/** Complete BPHS functional classification for a Lagna (Yogakaraka, Benefic, Kendradhipati, Badhaka, Maraka). */
interface FunctionalProfile {
  isYogakaraka: boolean;
  isFunctionalBenefic: boolean;
  isFunctionalMalefic: boolean;
  hasKendradhipatiDosha: boolean;
  isBadhakesha: boolean;
  isMaraka: boolean;
}

function evaluateFunctionalProfile(planet: PlanetId, lagnaSignIndex: number): FunctionalProfile {
  const owned = getHousesOwnedBy(planet, lagnaSignIndex);
  const ownsTrikona = owned.some((h) => h === 1 || h === 5 || h === 9);
  const ownsKendra = owned.some((h) => h === 4 || h === 7 || h === 10);
  const ownsDusthana = owned.some((h) => h === 6 || h === 8 || h === 12);
  const ownsTrikaOr3 = owned.some((h) => h === 3 || h === 6 || h === 11);

  const isYogakaraka =
    owned.length === 2 &&
    owned.some((h) => h === 4 || h === 7 || h === 10) &&
    owned.some((h) => h === 5 || h === 9);

  const modality = SIGNS[lagnaSignIndex].modality;
  const badhakaHouse = modality === 'movable' ? 11 : modality === 'fixed' ? 9 : 7;
  const isBadhakesha = owned.includes(badhakaHouse);
  const isMaraka = owned.includes(2) || owned.includes(7);

  const isNaturalBenefic = planet === 'Jupiter' || planet === 'Venus' || planet === 'Mercury' || planet === 'Moon';
  const hasKendradhipatiDosha = isNaturalBenefic && ownsKendra && !ownsTrikona;

  const isFunctionalBenefic =
    isYogakaraka ||
    ownsTrikona ||
    (!isNaturalBenefic && ownsKendra && !ownsDusthana);

  const isFunctionalMalefic =
    !isYogakaraka &&
    !ownsTrikona &&
    (ownsDusthana || ownsTrikaOr3);

  return {
    isYogakaraka,
    isFunctionalBenefic,
    isFunctionalMalefic,
    hasKendradhipatiDosha,
    isBadhakesha,
    isMaraka,
  };
}

function isBeneficPlanet(p: PlanetPosition, sunLon: number, lagnaSignIndex: number): boolean {
  const fp = evaluateFunctionalProfile(p.id, lagnaSignIndex);
  if (fp.isYogakaraka) return true;
  if (p.id === 'Jupiter' || p.id === 'Venus') return !fp.isFunctionalMalefic;
  if (p.id === 'Moon') {
    const phase = normalizeDegrees(p.longitude - sunLon);
    return phase >= 60 && phase <= 300;
  }
  if (p.id === 'Mercury') return !fp.isFunctionalMalefic;
  return fp.isFunctionalBenefic;
}

/** Classical Parashari Graha Drishti (whole-sign aspect from planet's house to targetHouse). */
function planetAspectsHouse(p: PlanetPosition, targetHouse: number): boolean {
  const diff = ((targetHouse - p.wholeSignHouse + 12) % 12) + 1;
  if (diff === 7) return true;
  if (p.id === 'Mars' && (diff === 4 || diff === 8)) return true;
  if (p.id === 'Jupiter' && (diff === 5 || diff === 9)) return true;
  if (p.id === 'Saturn' && (diff === 3 || diff === 10)) return true;
  if ((p.id === 'Rahu' || p.id === 'Ketu') && (diff === 5 || diff === 9)) return true;
  return false;
}

/** Panchadha Maitri (5-Fold Compound Friendship = Permanent Naisargika + Temporary Tatkalika). */
function evaluatePanchadhaMaitri(
  a: PlanetId,
  b: PlanetId,
  planetMap: Map<PlanetId, PlanetPosition>,
): 'Great Friend' | 'Friend' | 'Neutral' | 'Enemy' | 'Great Enemy' {
  if (a === b) return 'Great Friend';
  if (a === 'Rahu' || a === 'Ketu' || b === 'Rahu' || b === 'Ketu') return 'Neutral';
  const sa = a as SevenPlanetId;
  const sb = b as SevenPlanetId;
  const permScore = NATURAL_FRIENDS[sa].has(sb) ? 1 : NATURAL_ENEMIES[sa].has(sb) ? -1 : 0;

  const posA = planetMap.get(a);
  const posB = planetMap.get(b);
  let tempScore = 0;
  if (posA && posB) {
    const dist = getWholeSignHouse(posB.signIndex, posA.signIndex);
    // Tatkalika friends: 2, 3, 4, 10, 11, 12 from planet; enemies: 1, 5, 6, 7, 8, 9
    tempScore = [2, 3, 4, 10, 11, 12].includes(dist) ? 1 : -1;
  }
  const sum = permScore + tempScore;
  if (sum >= 2) return 'Great Friend';
  if (sum === 1) return 'Friend';
  if (sum === 0) return 'Neutral';
  if (sum === -1) return 'Enemy';
  return 'Great Enemy';
}

function getDigbalaDelta(p: PlanetPosition): number {
  if (p.id === 'Rahu' || p.id === 'Ketu') return 0;
  const peak = DIGBALA_PEAK_HOUSE[p.id as SevenPlanetId];
  const opposite = ((peak + 5) % 12) + 1;
  if (p.wholeSignHouse === peak) return 5;
  if (p.wholeSignHouse === opposite) return -3;
  return 0;
}

function isInGandanta(signIndex: number, degreeInSign: number): boolean {
  const waterEnd = (signIndex === 3 || signIndex === 7 || signIndex === 11) && degreeInSign >= 26.6667;
  const fireStart = (signIndex === 4 || signIndex === 8 || signIndex === 0) && degreeInSign <= 3.3333;
  return waterEnd || fireStart;
}

function isInRashiSandhi(degreeInSign: number): boolean {
  return degreeInSign <= 1.0 || degreeInSign >= 29.0;
}

function isPushkaraNavamsha(signIndex: number, degreeInSign: number): boolean {
  const element = SIGNS[signIndex].element;
  const seg = Math.min(8, Math.floor(degreeInSign / (30 / 9)));
  return PUSHKARA_NAVAMSHA_SEGMENTS[element].includes(seg);
}

/** Detect mutual sign exchanges (Parivartana Yogas) among TP house lords. */
interface ParivartanaLink {
  planetA: SevenPlanetId;
  planetB: SevenPlanetId;
  houseA: number;
  houseB: number;
  kind: 'Maha' | 'Kahala' | 'Dainya';
}

function detectParivartanaYogas(
  planetMap: Map<PlanetId, PlanetPosition>,
  lagnaSignIndex: number,
): ParivartanaLink[] {
  const found: ParivartanaLink[] = [];
  const seen = new Set<string>();
  for (const pA of SEVEN_PLANETS) {
    const posA = planetMap.get(pA);
    if (!posA) continue;
    const dispA = SIGNS[posA.signIndex].lord as SevenPlanetId;
    if (dispA === pA) continue;
    const posB = planetMap.get(dispA);
    if (!posB) continue;
    const dispB = SIGNS[posB.signIndex].lord as SevenPlanetId;
    if (dispB !== pA) continue;
    const key = [pA, dispA].sort().join('-');
    if (seen.has(key)) continue;
    seen.add(key);

    const hA = posA.wholeSignHouse;
    const hB = posB.wholeSignHouse;
    const dusthana = [6, 8, 12];
    const kind: ParivartanaLink['kind'] =
      dusthana.includes(hA) || dusthana.includes(hB)
        ? 'Dainya'
        : hA === 3 || hB === 3
          ? 'Kahala'
          : 'Maha';
    found.push({
      planetA: pA,
      planetB: dispA,
      houseA: getWholeSignHouse(posA.signIndex, lagnaSignIndex),
      houseB: getWholeSignHouse(posB.signIndex, lagnaSignIndex),
      kind,
    });
  }
  return found;
}

/** Detect Shubha Kartari / Paapa Kartari hemming around any TP house. */
function evaluateKartariForHouse(
  targetHouse: number,
  planets: PlanetPosition[],
  sunLon: number,
  lagnaSignIndex: number,
): 'Shubha' | 'Paapa' | 'None' {
  const prevHouse = targetHouse === 1 ? 12 : targetHouse - 1;
  const nextHouse = targetHouse === 12 ? 1 : targetHouse + 1;
  const prevPlanets = planets.filter((p) => p.wholeSignHouse === prevHouse);
  const nextPlanets = planets.filter((p) => p.wholeSignHouse === nextHouse);
  if (prevPlanets.length === 0 || nextPlanets.length === 0) return 'None';

  const prevAllMalefic = prevPlanets.every((p) => NATURAL_MALEFICS.has(p.id));
  const nextAllMalefic = nextPlanets.every((p) => NATURAL_MALEFICS.has(p.id));
  if (prevAllMalefic && nextAllMalefic) return 'Paapa';

  const prevAllBenefic = prevPlanets.every((p) => isBeneficPlanet(p, sunLon, lagnaSignIndex));
  const nextAllBenefic = nextPlanets.every((p) => isBeneficPlanet(p, sunLon, lagnaSignIndex));
  if (prevAllBenefic && nextAllBenefic) return 'Shubha';

  return 'None';
}

/** Detect Graha Yuddha (Planetary War within 1° between non-luminary visible planets). */
function detectPlanetaryWarLosers(planetMap: Map<PlanetId, PlanetPosition>): Set<PlanetId> {
  const losers = new Set<PlanetId>();
  for (let i = 0; i < WAR_CANDIDATES.length; i += 1) {
    for (let j = i + 1; j < WAR_CANDIDATES.length; j += 1) {
      const a = planetMap.get(WAR_CANDIDATES[i]);
      const b = planetMap.get(WAR_CANDIDATES[j]);
      if (!a || !b) continue;
      if (angularDistance(a.longitude, b.longitude) <= 1.0) {
        // Traditional longitude-lead convention (lower longitude wins except Venus override)
        if (a.id === 'Venus') {
          losers.add(b.id);
        } else if (b.id === 'Venus') {
          losers.add(a.id);
        } else if (a.longitude <= b.longitude) {
          losers.add(b.id);
        } else {
          losers.add(a.id);
        }
      }
    }
  }
  return losers;
}

/** Evaluate a planet's dignity inside a specific TP Divisional Chart (D-9, D-10, D-2, D-4). */
function evaluateTpVargaStrength(
  planet: PlanetPosition,
  vargaId: VargaId,
  allTpPlanets: PlanetPosition[],
  tpAscLon: number,
): { delta: number; isVargottama: boolean; isPushkara: boolean } {
  const allVargaSigns = {} as Record<PlanetId, number>;
  for (const p of allTpPlanets) {
    allVargaSigns[p.id] = computeVargaPlacement(p.longitude, vargaId).signIndex;
  }
  const pVargaSign = allVargaSigns[planet.id];
  const ascVargaSign = computeVargaPlacement(tpAscLon, vargaId).signIndex;
  const vargaHouse = getWholeSignHouse(pVargaSign, ascVargaSign);
  const { dignity } = evaluateDignity(planet.id, pVargaSign, 15, allVargaSigns);

  const isVargottama = vargaId === 'D9' && pVargaSign === planet.signIndex;
  const isPushkara = vargaId === 'D9' && isPushkaraNavamsha(planet.signIndex, planet.degreeInSign);

  let delta = Math.round(getDignityDelta(dignity) * 0.35 + getHouseDelta(vargaHouse) * 0.25);
  if (isVargottama) delta += 5;
  if (isPushkara) delta += 3;
  return { delta, isVargottama, isPushkara };
}

/** Locate active Natal Vimshottari Mahadasha and Antardasha at a given ISO date. */
function findActiveNatalVimshottari(
  natalCalcResult: CalculationResult | null | undefined,
  refDateIso: string,
): { md: DashaPeriod | null; ad: DashaPeriod | null } {
  const periods = natalCalcResult?.vimshottari?.mahadashas ?? [];
  const md =
    periods.find(
      (p) => refDateIso >= p.startDateIso.slice(0, 10) && refDateIso <= p.endDateIso.slice(0, 10),
    ) ?? null;
  const ad =
    md?.children?.find(
      (c) => refDateIso >= c.startDateIso.slice(0, 10) && refDateIso <= c.endDateIso.slice(0, 10),
    ) ?? null;
  return { md, ad };
}

function formatDateIso(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatWindowRange(startIso: string, endIso: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = (iso: string) => {
    const [, m, d] = iso.split('-').map(Number);
    if (!m || !d) return iso;
    return `${months[m - 1]} ${d}`;
  };
  return `${fmt(startIso)}–${fmt(endIso)}`;
}

function parseTpLagnaFromNatal(tp: TithiPraveshaResult): number | null {
  if (typeof tp.tpLagnaFromNatal === 'number' && tp.tpLagnaFromNatal >= 1 && tp.tpLagnaFromNatal <= 12) {
    return tp.tpLagnaFromNatal;
  }
  for (const obs of tp.keyObservations) {
    const match = obs.match(/\(natal H(\d{1,2})\)/i);
    if (match) {
      const n = Number(match[1]);
      if (n >= 1 && n <= 12) return n;
    }
  }
  return null;
}

function scoreToRating(score: number): 'Strong' | 'Supportive' | 'Mixed' | 'Caution' {
  if (score >= 70) return 'Strong';
  if (score >= 56) return 'Supportive';
  if (score >= 43) return 'Mixed';
  return 'Caution';
}

function scoreToVerdict(score: number): TithiPraveshAnnualReport['overallVerdict'] {
  if (score >= 70) return 'Favorable';
  if (score >= 56) return 'Moderately Favorable';
  if (score >= 44) return 'Mixed';
  return 'Challenging';
}

function computeCompressedTithiAshtottari(params: {
  tp: TithiPraveshaResult;
  moonPos: PlanetPosition | undefined;
  lagnaSignIndex: number;
  tithiLord: PlanetId;
  sunLon: number;
  warLosers: Set<PlanetId>;
  bavByPlanet: Record<SevenPlanetId, { signs: number[]; total: number }>;
  asOfDateIso?: string;
  activeNatalMdLord?: string | null;
  activeNatalAdLord?: string | null;
}): {
  periods: TithiAshtottariPeriod[];
  cycleDurationDays: number;
  usesExactNextReturnSpan: boolean;
} {
  const {
    tp,
    moonPos,
    lagnaSignIndex,
    tithiLord,
    sunLon,
    warLosers,
    bavByPlanet,
    asOfDateIso,
    activeNatalMdLord,
    activeNatalAdLord,
  } = params;

  const startMs = Date.parse(tp.returnUtcIso) || Date.UTC(tp.varshaYear, 0, 1);
  const msPerDay = 86_400_000;

  // Compress across the EXACT span until the next Tithi Pravesh instant when available
  // (naturally handles both ~354-day standard years and ~384-day Adhika Masa leap years).
  const parsedNextMs = tp.nextReturnUtcIso ? Date.parse(tp.nextReturnUtcIso) : NaN;
  const hasExactNext = Number.isFinite(parsedNextMs) && parsedNextMs > startMs + 300 * msPerDay;
  const exactEndMs = hasExactNext
    ? parsedNextMs
    : startMs + Math.round((tp.cycleDurationDays ?? 354.367) * msPerDay);
  const totalSpanMs = exactEndMs - startMs;
  const cycleDurationDays = Number((totalSpanMs / msPerDay).toFixed(2));

  const moonNakIdx = moonPos?.nakshatraIndex ?? 5;
  const moonLon = moonPos?.longitude ?? 70;
  const nakSpan = 360 / 27;
  const fracInNak = (((normalizeDegrees(moonLon) % nakSpan) + nakSpan) % nakSpan) / nakSpan;

  // Locate starting Ashtottari group for TP Moon's Nakshatra
  let startLord: PlanetId = 'Sun';
  let balanceFraction = 1 - fracInNak;
  for (const grp of ASHTOTTARI_NAK_GROUPS) {
    for (let offset = 0; offset < grp.count; offset += 1) {
      const idx = (grp.startIdx + offset) % 27;
      if (idx === moonNakIdx) {
        startLord = grp.lord;
        const elapsedAcrossGroup = (offset + fracInNak) / grp.count;
        balanceFraction = Math.max(0.08, Math.min(1, 1 - elapsedAcrossGroup));
        break;
      }
    }
  }

  const startSeqIdx = Math.max(
    0,
    ASHTOTTARI_SEQUENCE.findIndex((s) => s.lord === startLord),
  );

  // Ordered 8-planet weights compressed proportionally across [startMs, exactEndMs]
  const ordered: Array<{ lord: PlanetId; rawUnits: number; seqIdx: number }> = [];
  for (let i = 0; i < ASHTOTTARI_SEQUENCE.length; i += 1) {
    const seqIdx = (startSeqIdx + i) % ASHTOTTARI_SEQUENCE.length;
    const entry = ASHTOTTARI_SEQUENCE[seqIdx];
    const units = i === 0 ? entry.years * balanceFraction : entry.years;
    ordered.push({ lord: entry.lord, rawUnits: units, seqIdx });
  }
  const totalUnits = ordered.reduce((sum, x) => sum + x.rawUnits, 0) || 108;

  const refIso = asOfDateIso || new Date().toISOString().slice(0, 10);
  const lagnaLord = getHouseLord(1, lagnaSignIndex);

  const scorePlanetForDasha = (lord: PlanetId): number => {
    const p = tp.planets.find((pl) => pl.id === lord);
    const tpHouse = p?.wholeSignHouse ?? 1;
    const dignity = p?.dignity ?? 'Neutral';
    const fp = evaluateFunctionalProfile(lord, lagnaSignIndex);

    let sc = 52 + getHouseDelta(tpHouse) + getDignityDelta(dignity);
    if (lord === tp.vaaraLord) sc += 6;
    if (lord === tp.horaLord) sc += 4;
    if (lord === tithiLord) sc += 3;
    if (fp.isYogakaraka) sc += 7;
    else if (fp.isFunctionalBenefic) sc += 3;
    if (fp.isBadhakesha) sc -= 3;
    if (p) {
      sc += getDigbalaDelta(p);
      if (isBeneficPlanet(p, sunLon, lagnaSignIndex)) sc += 3;
      if (p.isCombust) sc -= 7;
      if (warLosers.has(lord)) sc -= 6;
      if (isInRashiSandhi(p.degreeInSign)) sc -= 3;
      if (lord !== 'Rahu' && lord !== 'Ketu') {
        const bav = bavByPlanet[lord as SevenPlanetId]?.signs?.[p.signIndex] ?? 4;
        if (bav >= 5) sc += 4;
        else if (bav <= 2) sc -= 4;
      }
      if (p.isRetrograde && lord !== 'Rahu') {
        sc += p.dignity === 'Debilitated' ? 3 : -2;
      }
    }
    if (activeNatalMdLord === lord || activeNatalAdLord === lord) sc += 4;
    return sc;
  };

  let cursorMs = startMs;
  const periods = ordered.map((item, idx) => {
    const segStartMs = cursorMs;
    const segMs = (item.rawUnits / totalUnits) * totalSpanMs;
    const segEndMs = idx === ordered.length - 1 ? exactEndMs : Math.round(cursorMs + segMs);
    cursorMs = segEndMs;

    const startDateIso = formatDateIso(segStartMs);
    const endDateIso = formatDateIso(segEndMs);
    const actualDays = Math.max(1, Math.round((segEndMs - segStartMs) / msPerDay));
    const isActiveNow = refIso >= startDateIso && refIso <= endDateIso;

    const p = tp.planets.find((pl) => pl.id === item.lord);
    const tpHouse = p?.wholeSignHouse ?? 1;
    const tpSignName = p?.signName ?? tp.ascendant.signName;
    const dignity = p?.dignity ?? 'Neutral';
    const ownedHouses = getHousesOwnedBy(item.lord, lagnaSignIndex);

    const roles: string[] = [];
    if (item.lord === tp.vaaraLord) roles.push('Varesha (Year Lord)');
    if (item.lord === tp.horaLord) roles.push('Hora Lord');
    if (item.lord === tithiLord) roles.push('Tithi Lord');
    if (item.lord === lagnaLord) roles.push('TP Lagna Lord');
    if (ownedHouses.length > 0) {
      roles.push(`Rules TP ${ownedHouses.map((h) => `H${h}`).join(' & ')}`);
    } else {
      roles.push('Shadow Node (amplifies house lord)');
    }

    const score = scorePlanetForDasha(item.lord);
    const tone: TithiAshtottariPeriod['tone'] =
      score >= 68 ? 'Favorable' : score >= 55 ? 'Productive' : score >= 43 ? 'Mixed' : 'Caution';

    // Compute compressed Antardasha sub-periods inside this Mahadasha (used internally for finer timing)
    const antardashas: TithiAshtottariSubPeriod[] = [];
    let subCursorMs = segStartMs;
    const mdSpanMs = Math.max(msPerDay, segEndMs - segStartMs);
    for (let s = 0; s < ASHTOTTARI_SEQUENCE.length; s += 1) {
      const subEntry = ASHTOTTARI_SEQUENCE[(item.seqIdx + s) % ASHTOTTARI_SEQUENCE.length];
      const subStartMs = subCursorMs;
      const subEndMs =
        s === ASHTOTTARI_SEQUENCE.length - 1
          ? segEndMs
          : Math.round(subCursorMs + (subEntry.years / 108) * mdSpanMs);
      subCursorMs = subEndMs;
      const subStartIso = formatDateIso(subStartMs);
      const subEndIso = formatDateIso(subEndMs);
      const subScore = Math.round(score * 0.45 + scorePlanetForDasha(subEntry.lord) * 0.55);
      const subTone: TithiAshtottariSubPeriod['tone'] =
        subScore >= 68 ? 'Favorable' : subScore >= 55 ? 'Productive' : subScore >= 43 ? 'Mixed' : 'Caution';
      antardashas.push({
        lord: subEntry.lord,
        startDateIso: subStartIso,
        endDateIso: subEndIso,
        durationDays: Math.max(1, Math.round((subEndMs - subStartMs) / msPerDay)),
        isActiveNow: refIso >= subStartIso && refIso <= subEndIso,
        tone: subTone,
      });
    }

    const houseFocus = HOUSE_THEMES[tpHouse] ?? 'annual milestones';
    const headline =
      tone === 'Favorable'
        ? `Strong activation of ${houseFocus}`
        : tone === 'Productive'
          ? `Steady progress through ${houseFocus}`
          : tone === 'Mixed'
            ? `Balancing gains and adjustments in ${houseFocus}`
            : `Measured pacing needed around ${houseFocus}`;

    const rolePhrase =
      item.lord === tp.vaaraLord
        ? `As your Tithi Pravesh Year Lord (Varesha), ${item.lord} delivers the central promise of the year directly during this phase.`
        : item.lord === tp.horaLord
          ? `As the Hora Lord of the return moment, ${item.lord} accelerates day-to-day execution, work output, and tangible financial decisions.`
          : item.lord === tithiLord
            ? `As your natal Tithi Lord (Jala Tattva), ${item.lord} heightens relational dynamics, emotional tone, and personal fulfillment.`
            : `${item.lord} operates from TP H${tpHouse} (${tpSignName}, ${dignity})${ownedHouses.length ? `, linking ${ownedHouses.map((h) => `H${h}`).join(' and ')}` : ''}.`;

    const conditionNote = p?.isCombust
      ? ' Because it is close to the Sun, avoid rushing public commitments or ego-driven negotiations.'
      : p?.isRetrograde && item.lord !== 'Rahu'
        ? ' Retrograde motion favors revisiting unfinished projects, renegotiating terms, and refining strategy over launching cold.'
        : dignity === 'Exalted' || dignity === 'Own Sign' || dignity === 'Moolatrikona'
          ? ` Strong dignity (${dignity}) gives clear leverage and visible results.`
          : dignity === 'Debilitated' || dignity === 'Great Enemy'
            ? ` Vulnerable dignity (${dignity}) favors preparation, double-checking details, and leaning on trusted allies.`
            : '';

    const narrative = `${rolePhrase} Placed in TP House ${tpHouse} (${tpSignName}), this ${actualDays}-day window highlights ${houseFocus}.${conditionNote}`;

    const practicalGuidance =
      tone === 'Favorable'
        ? `Prioritize key launches, decisions, and visible outreach tied to ${houseFocus} while momentum is cleanly behind you.`
        : tone === 'Productive'
          ? `Keep consistent daily cadence on ${houseFocus}; incremental follow-through converts well here.`
          : tone === 'Mixed'
            ? `Separate high-priority commitments from distractions; confirm terms in writing before finalizing.`
            : `Treat this window as a consolidation and risk-management phase—protect health, cash flow, and key relationships rather than forcing breakthroughs.`;

    return {
      lord: item.lord,
      startDateIso,
      endDateIso,
      durationDays: actualDays,
      isActiveNow,
      tpHouse,
      tpSignName,
      dignity,
      roles,
      tone,
      headline,
      narrative,
      practicalGuidance,
      antardashas,
    };
  });

  return {
    periods,
    cycleDurationDays,
    usesExactNextReturnSpan: hasExactNext,
  };
}

/**
 * Pure classical Tithi Pravesha Annual Narrative & 6-Domain Life Prediction Engine.
 * Internally synthesizes:
 * - 5 Panchanga limbs (Vaara/Varesha, Hora, Tithi, Nakshatra, Nitya Yoga + Karana)
 * - Exact-span Compressed Tithi Ashtottari Dasha & Antardasha until the next Tithi Pravesh
 * - Classical Parashari Yogas, Parivartana exchanges, Kartari hemming & Graha Yuddha
 * - Full Functional Lordship (Yogakaraka, Badhakesha, Maraka, Kendradhipati) & Panchadha Maitri
 * - TP Divisional Charts (D-9 Navamsha/Vargottama/Pushkara, D-10, D-2, D-4)
 * - Digbala, Planetary Avasthas (Baladi/Lajjitadi), Rashi Sandhi/Gandanta & Chandra Lagna
 * - TP Ashtakavarga (SAV/BAV) & Natal Chart + Active Vimshottari Mahadasha/Antardasha cross-check
 */
export function buildTithiPraveshaAnnualReport(
  tp: TithiPraveshaResult,
  options?: {
    asOfDateIso?: string;
    natalCalcResult?: CalculationResult | null;
  },
): TithiPraveshAnnualReport {
  const lagnaSignIndex = tp.ascendant.signIndex;
  const lagnaLord = getHouseLord(1, lagnaSignIndex);
  const planetMap = new Map<PlanetId, PlanetPosition>();
  for (const p of tp.planets) {
    planetMap.set(p.id, p);
  }

  const sunPos = planetMap.get('Sun');
  const moonPos = planetMap.get('Moon');
  const sunLon = sunPos?.longitude ?? 0;
  const moonLon = moonPos?.longitude ?? 0;
  const moonSignIndex = moonPos?.signIndex ?? lagnaSignIndex;

  // --- Silent Parashari Computation Layer (never dumped as raw clutter on the page) ---
  const sevenSigns = {} as Record<SevenPlanetId, number>;
  for (const sp of SEVEN_PLANETS) {
    sevenSigns[sp] = planetMap.get(sp)?.signIndex ?? 0;
  }
  const tpAshtakavarga = computeAshtakavarga(lagnaSignIndex, sevenSigns);
  const tpYogas = detectClassicalYogas(tp.ascendant, tp.planets).filter((y) => y.isPresent);
  const tpParivartanas = detectParivartanaYogas(planetMap, lagnaSignIndex);
  const tpWarLosers = detectPlanetaryWarLosers(planetMap);
  const tpAvasthas = computePlanetaryAvasthas(tp.planets, {
    ascendantSignIndex: lagnaSignIndex,
    moonNakshatraIndex: moonPos?.nakshatraIndex,
  });
  const avasthaByPlanet = new Map(tpAvasthas.map((a) => [a.planet, a]));
  const karana = evaluateKarana(tp.returnTithiAngleDeg);

  const natalCalc = options?.natalCalcResult ?? null;
  const natalPlanetMap = new Map<PlanetId, PlanetPosition>(
    (natalCalc?.planets ?? []).map((p) => [p.id, p]),
  );
  const natalSav = natalCalc?.phase2?.ashtakavarga?.sarva?.signs ?? null;
  const refDateIso = options?.asOfDateIso || tp.returnUtcIso.slice(0, 10);
  const { md: activeNatalMd, ad: activeNatalAd } = findActiveNatalVimshottari(natalCalc, refDateIso);

  // Evaluate planetary condition modifier combining Avastha, Digbala, Sandhi/Gandanta, War, Varga & Natal support
  const silentPlanetBonus = (
    p: PlanetPosition | undefined,
    domainVarga: VargaId,
  ): { delta: number; natalEcho: boolean } => {
    if (!p) return { delta: 0, natalEcho: false };
    let delta = 0;

    // 1. Digbala
    delta += getDigbalaDelta(p);

    // 2. Planetary Avastha (Baladi & Lajjitadi)
    const av = avasthaByPlanet.get(p.id);
    if (av) {
      if (av.baladi.startsWith('Yuva')) delta += 3;
      else if (av.baladi.startsWith('Vriddha')) delta -= 2;
      else if (av.baladi.startsWith('Mrita')) delta -= 4;
      const laj = av.lajjitadi ?? '';
      if (laj.includes('Garvita') || laj.includes('Mudita')) delta += 3;
      if (laj.includes('Lajjita') || laj.includes('Kshobhita') || laj.includes('Trasta')) {
        delta -= 3;
      }
    }

    // 3. Rashi Sandhi & Gandanta vulnerability
    if (isInGandanta(p.signIndex, p.degreeInSign)) delta -= 4;
    else if (isInRashiSandhi(p.degreeInSign)) delta -= 2;

    // 4. Graha Yuddha (Planetary War)
    if (tpWarLosers.has(p.id)) delta -= 5;

    // 5. TP Divisional Chart dignity (D-9 Vargottama/Pushkara + domain-specific varga)
    const d9Eval = evaluateTpVargaStrength(p, 'D9', tp.planets, tp.ascendant.longitude);
    delta += Math.round(d9Eval.delta * 0.45);
    if (domainVarga !== 'D9') {
      const domVargaEval = evaluateTpVargaStrength(p, domainVarga, tp.planets, tp.ascendant.longitude);
      delta += Math.round(domVargaEval.delta * 0.55);
    }

    // 6. TP BAV bindus for this planet's current TP sign
    if (p.id !== 'Rahu' && p.id !== 'Ketu') {
      const bav = tpAshtakavarga.bhinna[p.id as SevenPlanetId]?.signs?.[p.signIndex] ?? 4;
      if (bav >= 5) delta += 3;
      else if (bav <= 2) delta -= 3;
    }

    // 7. Natal chart cross-check (natal dignity, natal SAV at TP sign, active Vimshottari resonance)
    let natalEcho = false;
    const natalP = natalPlanetMap.get(p.id);
    if (natalP) {
      const nDig = getDignityDelta(natalP.dignity);
      const nHouse = getHouseDelta(natalP.wholeSignHouse);
      delta += Math.round((nDig + nHouse) * 0.15);
    }
    if (natalSav) {
      const nSavAtTpSign = natalSav[p.signIndex] ?? 28;
      if (nSavAtTpSign >= 31) delta += 2;
      else if (nSavAtTpSign <= 24) delta -= 2;
    }
    if (activeNatalMd?.lord === p.id) {
      delta += 4;
      natalEcho = true;
    } else if (activeNatalAd?.lord === p.id) {
      delta += 2;
      natalEcho = true;
    }

    return { delta, natalEcho };
  };

  // --- 1. Five Panchanga Limbs (enhanced silently with Panchadha Maitri & Karana) ---
  const vaaraPos = planetMap.get(tp.vaaraLord);
  const horaPos = planetMap.get(tp.horaLord);
  const lagnaLordPos = planetMap.get(lagnaLord);
  const tithiLord = getTithiLord(tp.natalTithiIndex);
  const tithiLordPos = planetMap.get(tithiLord);
  const moonNakLord = moonPos?.nakshatraLord ?? 'Moon';
  const moonNakLordPos = planetMap.get(moonNakLord);

  const yogaAngle = normalizeDegrees(sunLon + moonLon);
  const yogaIdx = Math.min(26, Math.floor(yogaAngle / (360 / 27)));
  const nityaYoga = NITYA_YOGAS[yogaIdx] ?? NITYA_YOGAS[0];

  const horaCompound = evaluatePanchadhaMaitri(tp.vaaraLord, tp.horaLord, planetMap);
  const tithiCompound = evaluatePanchadhaMaitri(tp.vaaraLord, tithiLord, planetMap);
  const horaHarmonyLabel =
    horaCompound === 'Great Friend' || horaCompound === 'Friend'
      ? 'Friendly'
      : horaCompound === 'Enemy' || horaCompound === 'Great Enemy'
        ? 'Tense'
        : 'Neutral';

  const vaaraSilent = silentPlanetBonus(vaaraPos, 'D10');
  const horaSilent = silentPlanetBonus(horaPos, 'D2');
  const tithiSilent = silentPlanetBonus(tithiLordPos, 'D9');
  const moonSilent = silentPlanetBonus(moonPos, 'D9');
  const lagnaKartari = evaluateKartariForHouse(1, tp.planets, sunLon, lagnaSignIndex);
  const lagnaGandantaPenalty = isInGandanta(tp.ascendant.signIndex, tp.ascendant.degreeInSign)
    ? -4
    : isInRashiSandhi(tp.ascendant.degreeInSign)
      ? -2
      : 0;

  const vaaraScore = clamp(
    54 +
      getHouseDelta(tp.vaaraLordHouse) +
      getDignityDelta((vaaraPos?.dignity ?? 'Neutral') as DignityLevel) +
      vaaraSilent.delta +
      karana.delta +
      (vaaraPos?.isCombust ? -8 : 0),
    15,
    96,
  );
  const horaScore = clamp(
    54 +
      getHouseDelta(horaPos?.wholeSignHouse ?? 1) +
      getDignityDelta((horaPos?.dignity ?? 'Neutral') as DignityLevel) +
      horaSilent.delta +
      (horaHarmonyLabel === 'Friendly' ? 6 : horaHarmonyLabel === 'Tense' ? -6 : 0) +
      (horaPos?.isCombust ? -6 : 0),
    15,
    95,
  );
  const tithiScore = clamp(
    54 +
      getHouseDelta(tithiLordPos?.wholeSignHouse ?? 1) +
      getDignityDelta((tithiLordPos?.dignity ?? 'Neutral') as DignityLevel) +
      tithiSilent.delta +
      (tithiCompound === 'Great Friend' || tithiCompound === 'Friend' ? 4 : tithiCompound === 'Great Enemy' ? -4 : 0) +
      (tithiLordPos?.isCombust ? -6 : 0),
    15,
    95,
  );
  const nakScore = clamp(
    54 +
      getHouseDelta(moonPos?.wholeSignHouse ?? 1) * 0.7 +
      getDignityDelta((moonPos?.dignity ?? 'Neutral') as DignityLevel) * 0.6 +
      getHouseDelta(moonNakLordPos?.wholeSignHouse ?? 1) * 0.45 +
      moonSilent.delta * 0.6,
    15,
    95,
  );
  const yogaScore = nityaYoga.quality === 'Auspicious' ? 74 : nityaYoga.quality === 'Neutral' ? 56 : 38;

  const panchangaPillars: TithiPraveshPanchangaPillar[] = [
    {
      id: 'vaara',
      limb: 'Vaara · Varesha (Year Lord)',
      tattva: 'Agni (Fire · Vitality & Action)',
      rulerLabel: `${tp.vaaraLord} · H${tp.vaaraLordHouse} (${tp.vaaraLordSign}, ${tp.vaaraLordDignity})`,
      verdict: scoreToRating(vaaraScore),
      summary: `Rules your overall executive strength and momentum this year. Placed in TP H${tp.vaaraLordHouse} (${HOUSE_THEMES[tp.vaaraLordHouse]}), ${tp.vaaraLord} sets the primary stage where effort pays off${vaaraPos?.isCombust ? ' (tempered by combustion — pace ambition steadily)' : ''}.`,
      lifeAreaFocus: 'Overall Year Tone, Career & Vitality',
    },
    {
      id: 'hora',
      limb: 'Hora Lord (Return Hour)',
      tattva: 'Execution & Material Flow',
      rulerLabel: `${tp.horaLord} · H${horaPos?.wholeSignHouse ?? '—'} (${horaPos?.signName ?? '—'}, ${horaPos?.dignity ?? 'Neutral'})`,
      verdict: scoreToRating(horaScore),
      summary: `${tp.horaLord} governs how work converts into tangible rewards and stands ${horaHarmonyLabel.toLowerCase()} with Varesha ${tp.vaaraLord}. Placement in TP H${horaPos?.wholeSignHouse ?? 1} directs daily productivity toward ${HOUSE_THEMES[horaPos?.wholeSignHouse ?? 1]}.`,
      lifeAreaFocus: 'Work Rhythm, Income & Assets',
    },
    {
      id: 'tithi',
      limb: 'Tithi Lord (Lunar Phase)',
      tattva: 'Jala (Water · Happiness & Bonds)',
      rulerLabel: `${tithiLord} · H${tithiLordPos?.wholeSignHouse ?? '—'} (${tithiLordPos?.signName ?? '—'}, ${tithiLordPos?.dignity ?? 'Neutral'})`,
      verdict: scoreToRating(tithiScore),
      summary: `Your natal ${tp.natalTithiName} is ruled by ${tithiLord} in TP H${tithiLordPos?.wholeSignHouse ?? 1}. In Tithi Pravesh, the Tithi Lord steers emotional fulfillment, harmony in close relationships, and personal prosperity.`,
      lifeAreaFocus: 'Relationships, Harmony & Prosperity',
    },
    {
      id: 'nakshatra',
      limb: 'TP Moon & Nakshatra',
      tattva: 'Vayu (Air · Mind & Health)',
      rulerLabel: `${moonPos?.nakshatraName ?? '—'} (Lord: ${moonNakLord}) · Moon H${moonPos?.wholeSignHouse ?? '—'}`,
      verdict: scoreToRating(nakScore),
      summary: `TP Moon sits in H${moonPos?.wholeSignHouse ?? 1} (${moonPos?.signName ?? '—'}, ${moonPos?.dignity ?? 'Neutral'}) under ${moonNakLord}'s star, shaping emotional steadiness, sleep/health rhythms, and mental clarity.`,
      lifeAreaFocus: 'Health, Mental Clarity & Peace',
    },
    {
      id: 'yoga',
      limb: `Nitya Yoga · ${nityaYoga.name}`,
      tattva: 'Akasha (Ether · Alliances & Union)',
      rulerLabel: `${nityaYoga.name} (${nityaYoga.quality})`,
      verdict: scoreToRating(yogaScore),
      summary: `Formed by the Sun–Moon angular sum at the return instant, ${nityaYoga.name} Yoga carries ${nityaYoga.note} across partnerships, collaborations, and long-term commitments.`,
      lifeAreaFocus: 'Partnerships, Binding Agreements & Cohesion',
    },
  ];

  // --- 2. Compressed Tithi Ashtottari Dasha until exact next Tithi Pravesh ---
  const {
    periods: dashaPeriods,
    cycleDurationDays,
    usesExactNextReturnSpan,
  } = computeCompressedTithiAshtottari({
    tp,
    moonPos,
    lagnaSignIndex,
    tithiLord,
    sunLon,
    warLosers: tpWarLosers,
    bavByPlanet: tpAshtakavarga.bhinna,
    asOfDateIso: options?.asOfDateIso,
    activeNatalMdLord: activeNatalMd?.lord ?? null,
    activeNatalAdLord: activeNatalAd?.lord ?? null,
  });

  const bestWindows = dashaPeriods
    .filter((d) => d.tone === 'Favorable' || d.tone === 'Productive')
    .slice(0, 3)
    .map((d) => ({
      lord: d.lord,
      dates: formatWindowRange(d.startDateIso, d.endDateIso),
      reason: `TP H${d.tpHouse} (${d.dignity}) — ${d.headline.toLowerCase()}`,
    }));

  const sensitiveWindows = dashaPeriods
    .filter((d) => d.tone === 'Caution' || d.tone === 'Mixed')
    .slice(0, 3)
    .map((d) => ({
      lord: d.lord,
      dates: formatWindowRange(d.startDateIso, d.endDateIso),
      reason: `TP H${d.tpHouse} (${d.dignity}) — ${d.headline.toLowerCase()}`,
    }));

  // Helper to evaluate any TP house (including silent SAV, Chandra Lagna, Kartari, Yogas, Parivartana)
  const inspectHouse = (house: number) => {
    const signIndex = (lagnaSignIndex + house - 1) % 12;
    const lord = SIGNS[signIndex].lord as SevenPlanetId;
    const lordPos = planetMap.get(lord);
    const occupants = tp.planets.filter((p) => p.wholeSignHouse === house);
    const aspecting = tp.planets.filter(
      (p) => p.wholeSignHouse !== house && planetAspectsHouse(p, house),
    );
    const beneficOccupants = occupants.filter((p) => isBeneficPlanet(p, sunLon, lagnaSignIndex));
    const maleficOccupants = occupants.filter((p) => !isBeneficPlanet(p, sunLon, lagnaSignIndex));
    const beneficAspects = aspecting.filter((p) => isBeneficPlanet(p, sunLon, lagnaSignIndex));
    const maleficAspects = aspecting.filter((p) => !isBeneficPlanet(p, sunLon, lagnaSignIndex));
    const savBindus = tpAshtakavarga.sarva.signs[signIndex] ?? 28;
    const kartari = evaluateKartariForHouse(house, tp.planets, sunLon, lagnaSignIndex);

    // Chandra Lagna equivalent house check (house counted from TP Moon's sign)
    const chandraSignIdx = (moonSignIndex + house - 1) % 12;
    const chandraLord = SIGNS[chandraSignIdx].lord as SevenPlanetId;
    const chandraLordPos = planetMap.get(chandraLord);

    return {
      house,
      signIndex,
      lord,
      lordPos,
      occupants,
      aspecting,
      beneficOccupants,
      maleficOccupants,
      beneficAspects,
      maleficAspects,
      savBindus,
      kartari,
      chandraLordPos,
    };
  };

  // Use BOTH compressed Mahadasha AND Antardasha sub-windows to find concrete timing dates
  const findWindowsForPlanets = (targetPlanets: Set<PlanetId>) => {
    const matchingMd = dashaPeriods.filter((d) => targetPlanets.has(d.lord));
    const peak: string[] = matchingMd
      .filter((d) => d.tone === 'Favorable' || d.tone === 'Productive')
      .slice(0, 2)
      .map((d) => `${d.lord} (${formatWindowRange(d.startDateIso, d.endDateIso)})`);
    const caution: string[] = matchingMd
      .filter((d) => d.tone === 'Caution' || d.tone === 'Mixed')
      .slice(0, 2)
      .map((d) => `${d.lord} (${formatWindowRange(d.startDateIso, d.endDateIso)})`);

    // Supplement with sharp compressed Antardasha sub-windows if Mahadasha matches were sparse
    if (peak.length < 2) {
      for (const md of dashaPeriods) {
        if (peak.length >= 2) break;
        const sub = md.antardashas.find(
          (a) =>
            targetPlanets.has(a.lord) &&
            a.lord !== md.lord &&
            (a.tone === 'Favorable' || a.tone === 'Productive'),
        );
        if (sub) {
          peak.push(`${md.lord}/${sub.lord} (${formatWindowRange(sub.startDateIso, sub.endDateIso)})`);
        }
      }
    }
    if (caution.length < 2) {
      for (const md of dashaPeriods) {
        if (caution.length >= 2) break;
        const sub = md.antardashas.find(
          (a) => targetPlanets.has(a.lord) && a.lord !== md.lord && a.tone === 'Caution',
        );
        if (sub) {
          caution.push(`${md.lord}/${sub.lord} (${formatWindowRange(sub.startDateIso, sub.endDateIso)})`);
        }
      }
    }

    return { peak, caution };
  };

  const tpLagnaFromNatal = parseTpLagnaFromNatal(tp);

  // --- 3. Six Detailed Life-Area Predictions (powered silently by all Parashari rules) ---
  const buildDomain = (spec: {
    id: TithiPraveshDomainId;
    title: string;
    shortTitle: string;
    primaryHouse: number;
    secondaryHouses: number[];
    karakas: PlanetId[];
    domainVarga: VargaId;
    specialCheck: () => {
      delta: number;
      drivers: string[];
      supports: string[];
      watches: string[];
      extraParagraph: string;
      guidanceStrong: string;
      guidanceMixed: string;
      guidanceCaution: string;
      citations: string[];
    };
  }): TithiPraveshDomainPrediction => {
    const primary = inspectHouse(spec.primaryHouse);
    const secondaries = spec.secondaryHouses.map(inspectHouse);
    const special = spec.specialCheck();

    let score = 52 + special.delta;
    const supports: string[] = [...special.supports];
    const watches: string[] = [...special.watches];
    const drivers: string[] = [`TP H${spec.primaryHouse} (${primary.lord})`, ...special.drivers];

    const domainHouses = new Set<number>([spec.primaryHouse, ...spec.secondaryHouses]);

    // Primary house lord evaluation + silent functional / divisional / Avastha / Digbala / Natal check
    const lordFp = evaluateFunctionalProfile(primary.lord, lagnaSignIndex);
    if (primary.lordPos) {
      const hDelta = getHouseDelta(primary.lordPos.wholeSignHouse);
      const dDelta = getDignityDelta(primary.lordPos.dignity);
      const silent = silentPlanetBonus(primary.lordPos, spec.domainVarga);

      score += Math.round(hDelta * 0.85 + dDelta * 0.75 + silent.delta * 0.55);
      if (lordFp.isYogakaraka) score += 5;
      if (lordFp.hasKendradhipatiDosha) score -= 2;
      if (lordFp.isBadhakesha) score -= 3;
      if (spec.id === 'health' && lordFp.isMaraka) score -= 3;

      if (primary.lordPos.isCombust) {
        score -= 7;
        watches.push(`TP H${spec.primaryHouse} lord ${primary.lord} is combust (reduced outward leverage)`);
      }
      if (hDelta >= 6 || dDelta >= 6) {
        supports.push(
          `TP H${spec.primaryHouse} lord ${primary.lord} well placed in H${primary.lordPos.wholeSignHouse} (${primary.lordPos.dignity})`,
        );
      } else if (hDelta <= -5 || dDelta <= -5) {
        watches.push(
          `TP H${spec.primaryHouse} lord ${primary.lord} in H${primary.lordPos.wholeSignHouse} (${primary.lordPos.dignity}) calls for extra care`,
        );
      }
      if (primary.lord === tp.vaaraLord) {
        score += 7;
        supports.push(`Varesha ${tp.vaaraLord} directly rules TP H${spec.primaryHouse}`);
      }
      if (primary.lord === tp.horaLord) {
        score += 5;
        supports.push(`Hora Lord ${tp.horaLord} directly rules TP H${spec.primaryHouse}`);
      }
      if (silent.natalEcho) {
        supports.push(`Your current long-term life cycle echoes ${primary.lord}, amplifying tangible results here`);
      }
    }

    // Silent TP Ashtakavarga SAV weighting on primary house
    if (primary.savBindus >= 31) score += 5;
    else if (primary.savBindus <= 24) score -= 5;

    // Silent Kartari hemming on primary house
    if (primary.kartari === 'Shubha') score += 4;
    else if (primary.kartari === 'Paapa') score -= 4;

    // Silent Chandra Lagna (TP Moon-as-Lagna) confirmation
    if (primary.chandraLordPos) {
      const chHouseFromMoon = getWholeSignHouse(primary.chandraLordPos.signIndex, moonSignIndex);
      score += Math.round((getHouseDelta(chHouseFromMoon) + getDignityDelta(primary.chandraLordPos.dignity)) * 0.18);
    }

    // Silent Classical Yogas & Parivartana Yogas touching this domain's houses or primary lord
    let domainBeneficYogaHits = 0;
    let domainDoshaHits = 0;
    for (const y of tpYogas) {
      const touches =
        y.housesInvolved.some((h) => domainHouses.has(h)) ||
        y.involvedPlanets.includes(primary.lord) ||
        spec.karakas.some((k) => y.involvedPlanets.includes(k));
      if (!touches) continue;
      if (y.category === 'Dosha / Caution') {
        domainDoshaHits += 1;
      } else {
        domainBeneficYogaHits += 1;
      }
    }
    score += Math.min(8, domainBeneficYogaHits * 3) - Math.min(6, domainDoshaHits * 3);

    for (const pv of tpParivartanas) {
      if (domainHouses.has(pv.houseA) || domainHouses.has(pv.houseB)) {
        if (pv.kind === 'Maha') score += 5;
        else if (pv.kind === 'Kahala') score += 2;
        else score -= 4;
      }
    }

    // Occupants of primary house
    if (primary.beneficOccupants.length > 0) {
      score += primary.beneficOccupants.length * 6;
      supports.push(
        `Benefic presence in TP H${spec.primaryHouse}: ${primary.beneficOccupants.map((p) => p.id).join(', ')}`,
      );
    }
    if (primary.maleficOccupants.length > 0) {
      const isUpachaya = [3, 6, 10, 11].includes(spec.primaryHouse);
      score += isUpachaya ? 2 : -primary.maleficOccupants.length * 6;
      if (isUpachaya) {
        supports.push(
          `Active drive in TP H${spec.primaryHouse} via ${primary.maleficOccupants.map((p) => p.id).join(', ')}`,
        );
      } else {
        watches.push(
          `Malefic pressure in TP H${spec.primaryHouse}: ${primary.maleficOccupants.map((p) => p.id).join(', ')}`,
        );
      }
    }

    // Vedic Graha Drishti on primary house
    if (primary.beneficAspects.some((p) => p.id === 'Jupiter')) {
      score += 6;
      supports.push(`Jupiter casts protective Vedic Drishti onto TP H${spec.primaryHouse}`);
    } else if (primary.beneficAspects.length > 0) {
      score += 3;
      supports.push(
        `Supportive aspect on TP H${spec.primaryHouse} from ${primary.beneficAspects.map((p) => p.id).join(', ')}`,
      );
    }
    if (primary.maleficAspects.length >= 2) {
      score -= 6;
      watches.push(
        `Heavy malefic aspects on TP H${spec.primaryHouse} (${primary.maleficAspects.map((p) => p.id).join(', ')})`,
      );
    }

    // Secondary house support (lighter weight)
    for (const sec of secondaries) {
      if (sec.lordPos) {
        score += Math.round(
          getHouseDelta(sec.lordPos.wholeSignHouse) * 0.3 + getDignityDelta(sec.lordPos.dignity) * 0.25,
        );
      }
    }

    // Karaka check (with silent divisional + Natal + Avastha modifier)
    for (const kId of spec.karakas) {
      const kPos = planetMap.get(kId);
      if (!kPos) continue;
      const kSilent = silentPlanetBonus(kPos, spec.domainVarga);
      const kDelta = Math.round(
        getHouseDelta(kPos.wholeSignHouse) * 0.32 +
          getDignityDelta(kPos.dignity) * 0.32 +
          kSilent.delta * 0.25,
      );
      score += kDelta;
      if (kDelta >= 5) {
        supports.push(`Karaka ${kId} stands strong in TP H${kPos.wholeSignHouse} (${kPos.dignity})`);
      } else if (kDelta <= -5) {
        watches.push(`Karaka ${kId} in TP H${kPos.wholeSignHouse} (${kPos.dignity}) needs deliberate pacing`);
      }
    }

    // Natal Lagna link bonus if this domain matches the natal house rising as TP Lagna
    if (tpLagnaFromNatal && (tpLagnaFromNatal === spec.primaryHouse || spec.secondaryHouses.includes(tpLagnaFromNatal))) {
      score += 4;
      supports.push(`TP Lagna activates your natal H${tpLagnaFromNatal}, spotlighting this arena all year`);
    }

    // Relevant planets for compressed Tithi Ashtottari timing windows & active-dasha weighting
    const relevantPlanets = new Set<PlanetId>([
      primary.lord,
      ...primary.occupants.map((p) => p.id),
      ...spec.karakas,
      ...secondaries.map((s) => s.lord),
    ]);
    const activePeriod = dashaPeriods.find((d) => d.isActiveNow);
    const activeSub = activePeriod?.antardashas.find((a) => a.isActiveNow);
    if (activePeriod && relevantPlanets.has(activePeriod.lord)) {
      score += activePeriod.tone === 'Favorable' || activePeriod.tone === 'Productive' ? 3 : activePeriod.tone === 'Caution' ? -3 : 0;
    }
    if (activeSub && relevantPlanets.has(activeSub.lord)) {
      score += activeSub.tone === 'Favorable' ? 2 : activeSub.tone === 'Caution' ? -2 : 0;
    }

    score = clamp(score, 18, 96);
    const rating = scoreToRating(score);
    const { peak, caution } = findWindowsForPlanets(relevantPlanets);

    const occSentence =
      primary.occupants.length > 0
        ? `TP House ${spec.primaryHouse} hosts ${primary.occupants
            .map((p) => `${p.id} (${p.dignity}${p.isRetrograde ? ', R' : ''})`)
            .join(' and ')}.`
        : `TP House ${spec.primaryHouse} has no direct occupants, placing full weight on its lord ${primary.lord} and aspects.`;

    const lordSentence = primary.lordPos
      ? `Its lord ${primary.lord} is positioned in TP H${primary.lordPos.wholeSignHouse} (${primary.lordPos.signName}, ${primary.lordPos.dignity}), linking ${HOUSE_THEMES[spec.primaryHouse]} with ${HOUSE_THEMES[primary.lordPos.wholeSignHouse]}.`
      : '';

    const aspectSentence =
      primary.aspecting.length > 0
        ? `Vedic Graha Drishti reaches this house from ${primary.aspecting.map((p) => p.id).join(', ')}, coloring how events materialize.`
        : '';

    const para1 = `${occSentence} ${lordSentence} ${aspectSentence}`.trim();
    const para2 = special.extraParagraph;

    const headline =
      rating === 'Strong'
        ? `High-momentum annual outlook with clear Tithi Pravesh backing`
        : rating === 'Supportive'
          ? `Constructive year with steady, earned progress`
          : rating === 'Mixed'
            ? `Selective openings paired with mid-year recalibrations`
            : `Consolidation year — protect foundations and pace big moves`;

    const practicalGuidance =
      rating === 'Strong' || rating === 'Supportive'
        ? special.guidanceStrong
        : rating === 'Mixed'
          ? special.guidanceMixed
          : special.guidanceCaution;

    return {
      id: spec.id,
      title: spec.title,
      shortTitle: spec.shortTitle,
      rating,
      score,
      headline,
      tpDrivers: Array.from(new Set(drivers)).slice(0, 4),
      paragraphs: [para1, para2].filter(Boolean),
      supportingSignals: Array.from(new Set(supports)).slice(0, 4),
      watchOutSignals: Array.from(new Set(watches)).slice(0, 4),
      peakWindows: peak,
      cautionWindows: caution,
      practicalGuidance,
      citations: special.citations,
    };
  };

  const domainPredictions: TithiPraveshDomainPrediction[] = [
    buildDomain({
      id: 'career',
      title: 'Career, Status & Authority',
      shortTitle: 'Career & Work',
      primaryHouse: 10,
      secondaryHouses: [1, 6],
      karakas: ['Sun', 'Saturn'],
      domainVarga: 'D10',
      specialCheck: () => {
        let delta = karana.delta;
        const drivers: string[] = [`Varesha ${tp.vaaraLord} (H${tp.vaaraLordHouse})`, `Hora ${tp.horaLord}`];
        const supports: string[] = [];
        const watches: string[] = [];

        if ([1, 9, 10, 11].includes(tp.vaaraLordHouse)) {
          delta += 7;
          supports.push(`Varesha ${tp.vaaraLord} in TP H${tp.vaaraLordHouse} boosts visibility and career authority`);
        } else if ([8, 12].includes(tp.vaaraLordHouse)) {
          delta -= 5;
          watches.push(`Varesha ${tp.vaaraLord} in TP H${tp.vaaraLordHouse} favors behind-the-scenes work over public leaps`);
        }

        if (horaHarmonyLabel === 'Friendly') {
          delta += 4;
          supports.push(`Hora Lord ${tp.horaLord} cooperates smoothly with Varesha ${tp.vaaraLord}`);
        } else if (horaHarmonyLabel === 'Tense') {
          delta -= 4;
          watches.push(`Hora Lord ${tp.horaLord} creates friction with Varesha ${tp.vaaraLord} in daily execution`);
        }

        const extraParagraph = `In Tithi Pravesh, your Year Lord (Varesha) ${tp.vaaraLord} in TP H${tp.vaaraLordHouse} (${tp.vaaraLordSign}) and Hora Lord ${tp.horaLord} in TP H${horaPos?.wholeSignHouse ?? 1} act as the dual engine of professional momentum. ${
          horaHarmonyLabel === 'Friendly'
            ? 'Because Varesha and Hora Lord harmonize well in this return chart, strategic goals and day-to-day execution reinforce each other across the year.'
            : horaHarmonyLabel === 'Tense'
              ? 'Because Varesha and Hora Lord pull in contrasting directions, you will get the best career results by separating long-term strategy from short-term operational noise.'
              : 'Steady consistency between your role responsibilities and measurable deliverables will matter more than sudden risky pivots.'
        }`;

        return {
          delta,
          drivers,
          supports,
          watches,
          extraParagraph,
          guidanceStrong: 'Step into visible ownership, negotiate scope or promotions during supportive Tithi Dasha windows, and document outcomes clearly.',
          guidanceMixed: 'Focus on sharpening core deliverables and building alliances with decision-makers before attempting major role switches.',
          guidanceCaution: 'Avoid impulsive resignations or office confrontations; use this cycle to upgrade skills, clean up systems, and position for next year.',
          citations: ['Tithi Pravesha (Varesha & Hora Career Execution)', 'Parashari TP 10th Bhava & D-10 Synthesis'],
        };
      },
    }),

    buildDomain({
      id: 'wealth',
      title: 'Finances, Income & Assets',
      shortTitle: 'Finances',
      primaryHouse: 11,
      secondaryHouses: [2, 5],
      karakas: ['Jupiter'],
      domainVarga: 'D2',
      specialCheck: () => {
        let delta = 0;
        const drivers: string[] = [`Hora ${tp.horaLord} (H${horaPos?.wholeSignHouse ?? '—'})`, 'TP H2 & H11'];
        const supports: string[] = [];
        const watches: string[] = [];

        if (horaPos && [1, 2, 5, 9, 10, 11].includes(horaPos.wholeSignHouse)) {
          delta += 7;
          supports.push(`Hora Lord ${tp.horaLord} in TP H${horaPos.wholeSignHouse} strengthens cash flow and asset accumulation`);
        } else if (horaPos && [6, 8, 12].includes(horaPos.wholeSignHouse)) {
          delta -= 6;
          watches.push(`Hora Lord ${tp.horaLord} in TP H${horaPos.wholeSignHouse} warns against unplanned expenses or tight liquidity`);
        }

        const h2Lord = getHouseLord(2, lagnaSignIndex);
        const h11Lord = getHouseLord(11, lagnaSignIndex);
        const h2Pos = planetMap.get(h2Lord);
        const h11Pos = planetMap.get(h11Lord);
        if (h2Pos && h11Pos && h2Pos.wholeSignHouse === h11Pos.wholeSignHouse) {
          delta += 6;
          supports.push(`Dhana conjunction of TP 2nd lord (${h2Lord}) and 11th lord (${h11Lord}) in H${h2Pos.wholeSignHouse}`);
        }

        const extraParagraph = `Tithi Pravesh places special emphasis on the Hora Lord (${tp.horaLord}, ruling financial rhythm) alongside the TP 2nd house of reserves (lord ${h2Lord}) and 11th house of income (lord ${h11Lord}). ${
          horaPos && [1, 2, 5, 9, 10, 11].includes(horaPos.wholeSignHouse)
            ? `With ${tp.horaLord} well situated in TP H${horaPos.wholeSignHouse}, disciplined saving, recurring income streams, and sensible asset building are favored.`
            : `With ${tp.horaLord} in TP H${horaPos?.wholeSignHouse ?? 1}, keep an explicit buffer for recurring obligations and review large purchases or speculative commitments twice.`
        }`;

        return {
          delta,
          drivers,
          supports,
          watches,
          extraParagraph,
          guidanceStrong: 'Channel income gains into durable savings or compounding assets during your peak Tithi Dasha windows.',
          guidanceMixed: 'Prioritize recurring income stability over high-beta speculation, and lock in clear budgets before expanding fixed costs.',
          guidanceCaution: 'Audit recurring outflows, avoid unnecessary leverage or lending, and keep emergency liquidity prioritized.',
          citations: ['Tithi Pravesha (Hora Lord Dhana Principle)', 'Parashari TP 2nd/11th & D-2 Synthesis'],
        };
      },
    }),

    buildDomain({
      id: 'relationships',
      title: 'Relationships, Marriage & Partnerships',
      shortTitle: 'Relationships',
      primaryHouse: 7,
      secondaryHouses: [2, 5],
      karakas: ['Venus'],
      domainVarga: 'D9',
      specialCheck: () => {
        let delta = 0;
        const drivers: string[] = [`Tithi Lord ${tithiLord}`, `${nityaYoga.name} Yoga`];
        const supports: string[] = [];
        const watches: string[] = [];

        if (tithiLordPos && [1, 2, 4, 5, 7, 9, 11].includes(tithiLordPos.wholeSignHouse)) {
          delta += 7;
          supports.push(`Tithi Lord ${tithiLord} (Jala Tattva) in TP H${tithiLordPos.wholeSignHouse} nurtures emotional harmony`);
        } else if (tithiLordPos && [6, 8, 12].includes(tithiLordPos.wholeSignHouse)) {
          delta -= 6;
          watches.push(`Tithi Lord ${tithiLord} in TP H${tithiLordPos.wholeSignHouse} asks for extra patience and honest communication`);
        }

        if (nityaYoga.quality === 'Auspicious') {
          delta += 6;
          supports.push(`Auspicious ${nityaYoga.name} Nitya Yoga (Akasha Tattva) supports lasting bonds and agreements`);
        } else if (nityaYoga.quality === 'Challenging') {
          delta -= 5;
          watches.push(`${nityaYoga.name} Nitya Yoga highlights ${nityaYoga.note} in close alliances`);
        }

        const extraParagraph = `In classical Tithi Pravesh, relationships and emotional fulfillment are governed jointly by the Tithi Lord (${tithiLord}, Jala/Water Tattva) and the return Nitya Yoga (${nityaYoga.name}, Akasha/Ether Tattva) alongside the TP 7th house. ${
          nityaYoga.quality === 'Auspicious'
            ? `${nityaYoga.name} Yoga brings ${nityaYoga.note}, helping partners and collaborators meet halfway when intentions are voiced clearly.`
            : `${nityaYoga.name} Yoga signals ${nityaYoga.note}, making transparent expectations and unhurried dialogue essential before making binding commitments.`
        }`;

        return {
          delta,
          drivers,
          supports,
          watches,
          extraParagraph,
          guidanceStrong: 'Invest quality time in your closest bonds, celebrate shared milestones, and formalize mutually beneficial partnerships.',
          guidanceMixed: 'Listen closely before reacting during busy stretches; schedule intentional check-ins so small misunderstandings do not linger.',
          guidanceCaution: 'Avoid ultimatums or hasty partnership agreements during caution windows—focus on empathy, boundaries, and steady trust-building.',
          citations: ['Tithi Pravesha (Tithi/Jala & Yoga/Akasha Principle)', 'Parashari TP 7th Bhava & D-9 Synthesis'],
        };
      },
    }),

    buildDomain({
      id: 'health',
      title: 'Health, Vitality & Peace of Mind',
      shortTitle: 'Health & Mind',
      primaryHouse: 1,
      secondaryHouses: [6, 8],
      karakas: ['Moon', 'Sun'],
      domainVarga: 'D9',
      specialCheck: () => {
        let delta = lagnaGandantaPenalty + (lagnaKartari === 'Shubha' ? 4 : lagnaKartari === 'Paapa' ? -5 : 0);
        const drivers: string[] = [
          `TP Lagna (${lagnaLord})`,
          `Moon H${moonPos?.wholeSignHouse ?? '—'}`,
          `Varesha ${tp.vaaraLord}`,
        ];
        const supports: string[] = [];
        const watches: string[] = [];

        if (moonPos && [1, 4, 5, 7, 9, 10, 11].includes(moonPos.wholeSignHouse)) {
          delta += 6;
          supports.push(`TP Moon in H${moonPos.wholeSignHouse} (${moonPos.dignity}) steadies mental calm and recovery`);
        } else if (moonPos && [6, 8, 12].includes(moonPos.wholeSignHouse)) {
          delta -= 7;
          watches.push(`TP Moon in H${moonPos.wholeSignHouse} increases sensitivity to stress, fatigue, or irregular sleep`);
        }

        if (lagnaLordPos && [6, 8, 12].includes(lagnaLordPos.wholeSignHouse)) {
          delta -= 6;
          watches.push(`TP Lagna lord ${lagnaLord} in H${lagnaLordPos.wholeSignHouse} calls for consistent preventive self-care`);
        } else if (lagnaLordPos && [1, 4, 5, 9, 10, 11].includes(lagnaLordPos.wholeSignHouse)) {
          delta += 5;
          supports.push(`TP Lagna lord ${lagnaLord} in H${lagnaLordPos.wholeSignHouse} supports resilient physical energy`);
        }

        const extraParagraph = `Physical vitality in Tithi Pravesh flows from the Vaara Lord (Agni Tattva, ${tp.vaaraLord}) and TP Lagna lord (${lagnaLord}), while mental clarity and nervous-system calm stem from the TP Moon (${moonPos?.signName ?? '—'}, ${moonPos?.nakshatraName ?? '—'}) and its star lord (${moonNakLord}, Vayu Tattva). ${
          moonPos && [6, 8, 12].includes(moonPos.wholeSignHouse)
            ? 'Because the TP Moon occupies a sensitive house, protecting sleep hygiene, hydration, and downtime will noticeably improve your whole year.'
            : 'With grounded daily habits, your baseline stamina and emotional equilibrium remain dependable across the year.'
        }`;

        return {
          delta,
          drivers,
          supports,
          watches,
          extraParagraph,
          guidanceStrong: 'Build on steady energy with regular movement, outdoor light, and preventive checkups to sustain high performance.',
          guidanceMixed: 'Watch for burnout during back-to-back deadlines; protect sleep consistency and build brief daily recovery rituals.',
          guidanceCaution: 'Keep schedules realistic, avoid skipping meals or rest, and address minor stress or physical symptoms early.',
          citations: ['Tithi Pravesha (Vaara/Agni & Nakshatra/Vayu Health Rule)', 'Parashari TP Lagna & Moon Evaluation'],
        };
      },
    }),

    buildDomain({
      id: 'home',
      title: 'Home, Family & Inner Comfort',
      shortTitle: 'Home & Family',
      primaryHouse: 4,
      secondaryHouses: [2],
      karakas: ['Moon', 'Venus'],
      domainVarga: 'D4',
      specialCheck: () => {
        let delta = 0;
        const h4 = inspectHouse(4);
        const drivers: string[] = [`TP H4 (${h4.lord})`, `Tithi Lord ${tithiLord}`];
        const supports: string[] = [];
        const watches: string[] = [];

        if (h4.lordPos && [1, 4, 5, 9, 10, 11].includes(h4.lordPos.wholeSignHouse)) {
          delta += 5;
          supports.push(`TP 4th lord ${h4.lord} in H${h4.lordPos.wholeSignHouse} favors domestic stability and home upgrades`);
        } else if (h4.lordPos && [8, 12].includes(h4.lordPos.wholeSignHouse)) {
          delta -= 5;
          watches.push(`TP 4th lord ${h4.lord} in H${h4.lordPos.wholeSignHouse} suggests travel, relocation, or home maintenance`);
        }

        const extraParagraph = `Domestic serenity, living environment, and family rhythm are read from TP House 4 (Sukha Bhava, lord ${h4.lord}) together with the Moon and Tithi Lord (${tithiLord}). ${
          h4.beneficOccupants.length > 0 || h4.beneficAspects.length > 0
            ? 'Benefic influence on the 4th house brings warmth at home, constructive family gatherings, or satisfying improvements to your living space.'
            : h4.maleficOccupants.length > 0
              ? 'Active planetary intensity in the 4th house can indicate renovations, relocation planning, or juggling work demands with home responsibilities.'
              : 'The home front stays largely calm when you keep domestic routines organized and communicate plans ahead of time.'
        }`;

        return {
          delta,
          drivers,
          supports,
          watches,
          extraParagraph,
          guidanceStrong: 'Favorable cycle for upgrading living spaces, strengthening family ties, or evaluating well-researched property decisions.',
          guidanceMixed: 'Balance outside commitments with protected family time; budget a small reserve for household upkeep.',
          guidanceCaution: 'Defer major real-estate or renovation leaps until paperwork and timelines are thoroughly verified.',
          citations: ['Tithi Pravesha (Sukha Bhava & Jala Tattva)', 'Parashari TP 4th Bhava & D-4 Synthesis'],
        };
      },
    }),

    buildDomain({
      id: 'growth',
      title: 'Learning, Travel & Spiritual Growth',
      shortTitle: 'Growth & Travel',
      primaryHouse: 9,
      secondaryHouses: [5, 12],
      karakas: ['Jupiter', 'Ketu'],
      domainVarga: 'D9',
      specialCheck: () => {
        let delta = 0;
        const h9 = inspectHouse(9);
        const h12 = inspectHouse(12);
        const drivers: string[] = [`TP H9 (${h9.lord})`, 'Jupiter & Ketu'];
        const supports: string[] = [];
        const watches: string[] = [];

        if (h9.lordPos && [1, 5, 9, 10, 11].includes(h9.lordPos.wholeSignHouse)) {
          delta += 6;
          supports.push(`TP 9th lord ${h9.lord} in H${h9.lordPos.wholeSignHouse} opens mentorship, study, and fortunate journeys`);
        }
        if (h12.occupants.length > 0) {
          supports.push(
            `TP 12th house activity (${h12.occupants.map((p) => p.id).join(', ')}) highlights foreign links, retreats, or inward study`,
          );
        }

        const extraParagraph = `Dharma, higher learning, mentors, and long-distance travel flow from TP House 9 (lord ${h9.lord}), supported by the 5th house of discernment and 12th house of foreign/spiritual horizons. ${
          tpLagnaFromNatal && [5, 9, 12].includes(tpLagnaFromNatal)
            ? `Because your TP Lagna rises in your natal H${tpLagnaFromNatal}, personal growth, philosophical clarity, or meaningful travel sits near the center of this year's story.`
            : 'Intentional study, wise counsel, and reflective pauses will help you turn this year’s experiences into lasting wisdom.'
        }`;

        return {
          delta,
          drivers,
          supports,
          watches,
          extraParagraph,
          guidanceStrong: 'Say yes to structured learning, trusted mentors, publishing/teaching, or purposeful travel aligned with long-term values.',
          guidanceMixed: 'Pick one focused area of study or spiritual practice rather than scattering curiosity across too many directions.',
          guidanceCaution: 'Double-check travel logistics and academic/legal details, and lean on grounded daily reflection when uncertain.',
          citations: ['Tithi Pravesha (Dharma Trikona H1/H5/H9)', 'Parashari TP 9th/12th & D-9 Synthesis'],
        };
      },
    }),
  ];

  // --- 4. Overall Synthesis ---
  const avgDomainScore =
    domainPredictions.reduce((sum, d) => sum + d.score, 0) / Math.max(1, domainPredictions.length);
  const avgPanchanga = (vaaraScore * 1.4 + horaScore + tithiScore + nakScore + yogaScore * 0.8) / 5.2;
  const overallScore = clamp(avgDomainScore * 0.55 + avgPanchanga * 0.45, 22, 95);
  const overallVerdict = scoreToVerdict(overallScore);

  const strongestDomain = [...domainPredictions].sort((a, b) => b.score - a.score)[0];
  const mostSensitiveDomain = [...domainPredictions].sort((a, b) => a.score - b.score)[0];
  const natalArena = tpLagnaFromNatal ? NATAL_LAGNA_ACTIVATION_NOTES[tpLagnaFromNatal] : null;

  const headline =
    overallVerdict === 'Favorable'
      ? `Varesha ${tp.vaaraLord} anchors a bright, constructive luni-solar year led by ${strongestDomain.shortTitle}`
      : overallVerdict === 'Moderately Favorable'
        ? `Steady growth ahead under Varesha ${tp.vaaraLord}, with standout support in ${strongestDomain.shortTitle}`
        : overallVerdict === 'Mixed'
          ? `A year of targeted wins in ${strongestDomain.shortTitle} balanced by mindful pacing in ${mostSensitiveDomain.shortTitle}`
          : `A restructuring luni-solar cycle under ${tp.vaaraLord} — prioritize consolidation and steady habits`;

  const executiveSummary: string[] = [
    `Your ${tp.varshaYear}–${tp.varshaYear + 1} Tithi Pravesh (Year #${tp.completedYears + 1}) begins on ${tp.returnLocalFormatted} under ${tp.vaaraName}, crowning ${tp.vaaraLord} as Year Lord (Varesha) in TP House ${tp.vaaraLordHouse} (${tp.vaaraLordSign}, ${tp.vaaraLordDignity}) with ${tp.horaLord} as Hora Lord. ${
      natalArena && tpLagnaFromNatal
        ? `With TP Lagna rising in ${tp.ascendant.signName} (your natal House ${tpLagnaFromNatal}), the year naturally spotlights ${natalArena.arena}.`
        : `With TP Lagna rising in ${tp.ascendant.signName} (${tp.ascendant.nakshatraName}), your personal initiatives take center stage.`
    }`,
    `Across the Panchanga foundations, your natal ${tp.natalTithiName} is steered by Tithi Lord ${tithiLord} (H${tithiLordPos?.wholeSignHouse ?? 1}) alongside ${nityaYoga.name} Nitya Yoga (${nityaYoga.quality.toLowerCase()}). Among the six life areas, ${strongestDomain.title} (${strongestDomain.rating}) offers your clearest tailwinds, while ${mostSensitiveDomain.title} (${mostSensitiveDomain.rating}) benefits most from steady pacing and clear boundaries.`,
  ];

  const supportingFactors: string[] = [];
  const challengingFactors: string[] = [];

  for (const pillar of panchangaPillars) {
    if (pillar.verdict === 'Strong' || pillar.verdict === 'Supportive') {
      supportingFactors.push(`${pillar.limb}: ${pillar.rulerLabel}`);
    } else if (pillar.verdict === 'Caution') {
      challengingFactors.push(`${pillar.limb}: ${pillar.rulerLabel}`);
    }
  }
  if (tp.tajikaCrossCheck.agreementLevel === 'Aligned') {
    supportingFactors.push(`Independent Tajika Solar Return confirms this year's direction (${tp.tajikaCrossCheck.yearLordHarmony} lord harmony).`);
  } else if (tp.tajikaCrossCheck.agreementLevel === 'Divergent') {
    challengingFactors.push(`Tajika Solar Return pulls in a different direction — pace major bets and check Vimshottari Dasha.`);
  }
  if (supportingFactors.length === 0) {
    supportingFactors.push(`Strongest domain support centers on ${strongestDomain.title} (${strongestDomain.score}/100).`);
  }
  if (challengingFactors.length === 0) {
    challengingFactors.push(`Keep steady discipline in ${mostSensitiveDomain.title} during mixed Tithi Ashtottari phases.`);
  }

  return {
    overallVerdict,
    overallScore,
    headline,
    executiveSummary,
    tpLagnaFromNatal,
    tithiLord,
    yogaName: nityaYoga.name,
    yogaQuality: nityaYoga.quality,
    moonNakshatraLord: moonNakLord,
    cycleDurationDays,
    usesExactNextReturnSpan,
    panchangaPillars,
    supportingFactors: supportingFactors.slice(0, 4),
    challengingFactors: challengingFactors.slice(0, 4),
    dashaPeriods,
    keyWindows: {
      bestWindows,
      sensitiveWindows,
    },
    domainPredictions,
    methodologyNote:
      'Built from classical Vedic Tithi Pravesh and Parashari principles: Panchanga limbs, TP Lagna vs. Natal Lagna activation, compressed Tithi Ashtottari Dasha & Antardasha through the next Tithi Pravesh return, plus under-the-hood Parashari Yogas, functional lordships, Panchadha Maitri, TP divisional dignity (D-9/D-10/D-2/D-4), Ashtakavarga, Digbala, Avasthas, Chandra Lagna, and natal Vimshottari cross-checks.',
  };
}
