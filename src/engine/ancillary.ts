import { DateTime } from 'luxon';
import type {
  AscendantInfo,
  DailyTimingResult,
  LalKitabResult,
  MuhurtaActivityId,
  MuhurtaEvaluationResult,
  OptionalCrossTraditionResult,
  PanchaPakshiResult,
  PlanetId,
  PlanetPosition,
  PrashnaAshtamangalaResult,
  SevenPlanetId,
  SwaraNimittaResult,
} from '../shared/types.ts';
import {
  NAKSHATRAS,
  SIGNS,
  formatDms,
  getNakshatraInfo,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';

// ============================================================================
// 1. LAL KITAB (Kalapurusha Fixed Houses, 12-Year Varshaphal Table, Sleeping Planets & Rins)
// ============================================================================

const LAL_KITAB_PAKKA_GHAR: Record<number, { planet: string; nature: string }> = {
  1: { planet: 'Sun', nature: 'Throne (Simhasana) — self, vitality & honor' },
  2: { planet: 'Jupiter', nature: 'Temple (Dharmasthan) — wealth, family & counsel' },
  3: { planet: 'Mars', nature: 'Valor — courage, siblings & communication' },
  4: { planet: 'Moon', nature: 'Mother & Comfort — home, vehicle & peace' },
  5: { planet: 'Jupiter', nature: 'Progeny & Intellect — learning & legacy' },
  6: { planet: 'Mercury / Ketu', nature: 'Patala — service, maternal lineage & rivals' },
  7: { planet: 'Venus / Mercury', nature: 'Grihastha — marriage, contracts & trade' },
  8: { planet: 'Saturn / Mars', nature: 'Mysterious Depth — longevity & hidden shifts' },
  9: { planet: 'Jupiter', nature: 'Buzurgi — fortune, elders & ancestors' },
  10: { planet: 'Saturn', nature: 'Karma — profession, craft & public work' },
  11: { planet: 'Jupiter', nature: 'Aamadani — income, friends & fulfillment' },
  12: { planet: 'Rahu', nature: 'Shayya / Vyaya — rest, foreign ties & expenditure' },
};

/**
 * Authentic Lal Kitab Varshaphal 12-Year Annual House-Shift Table (Pt. Roop Chand Joshi).
 * Given natal house h (1..12) and cycle year y (1..12 = ((age - 1) % 12) + 1),
 * returns the destination house (1..12) for that running year.
 */
const LK_VARSHA_TABLE: number[][] = [
  // Row index = natal house (0..11), Col index = cycle year (0..11)
  [1, 4, 9, 10, 11, 3, 2, 5, 6, 8, 7, 12], // H1
  [2, 7, 5, 8, 12, 9, 11, 10, 4, 3, 6, 1], // H2
  [3, 9, 12, 5, 4, 1, 8, 2, 10, 11, 7, 6], // H3
  [4, 2, 10, 12, 6, 8, 5, 9, 1, 7, 11, 3], // H4
  [5, 11, 7, 2, 9, 4, 10, 1, 8, 6, 3, 12], // H5
  [6, 12, 11, 7, 1, 10, 3, 8, 9, 4, 2, 5], // H6
  [7, 6, 3, 9, 8, 12, 1, 4, 11, 5, 10, 2], // H7
  [8, 1, 6, 4, 2, 7, 12, 11, 5, 10, 9, 3], // H8
  [9, 5, 4, 11, 10, 2, 7, 6, 3, 12, 1, 8], // H9
  [10, 8, 1, 3, 5, 11, 4, 12, 7, 2, 6, 9], // H10
  [11, 3, 8, 6, 7, 5, 9, 12, 2, 1, 4, 10], // H11
  [12, 10, 2, 1, 3, 6, 9, 7, 12, 5, 8, 4], // H12
];

// Lal Kitab directional aspect targets: which house awakens which house
const LK_ASPECT_FROM_HOUSE: Record<number, number[]> = {
  1: [7],
  2: [6],
  3: [9, 11],
  4: [10],
  5: [9],
  6: [12],
  7: [1],
  8: [2],
  9: [3, 5],
  10: [4],
  11: [3],
  12: [6],
};

export function computeLalKitabAnalysis(
  planets: PlanetPosition[],
  varshaphalAge: number,
): LalKitabResult {
  const safeAge = Math.max(1, Math.min(120, Math.round(varshaphalAge)));
  const cycleYear = ((safeAge - 1) % 12) + 1;

  const natalByHouse = new Map<number, PlanetId[]>();
  const varshaByHouse = new Map<number, PlanetId[]>();
  for (let h = 1; h <= 12; h++) {
    natalByHouse.set(h, []);
    varshaByHouse.set(h, []);
  }

  for (const p of planets) {
    const h = p.wholeSignHouse;
    natalByHouse.get(h)!.push(p.id);
    const shiftedHouse = LK_VARSHA_TABLE[h - 1][cycleYear - 1];
    varshaByHouse.get(shiftedHouse)!.push(p.id);
  }

  const natalHouses = Array.from({ length: 12 }, (_, idx) => {
    const h = idx + 1;
    return {
      house: h,
      naturalSign: SIGNS[idx].english, // Kalapurusha fixed signs Aries..Pisces
      pakkaGharPlanet: LAL_KITAB_PAKKA_GHAR[h].planet,
      natalPlanets: natalByHouse.get(h)!,
      varshaShiftedPlanets: varshaByHouse.get(h)!,
      houseNature: LAL_KITAB_PAKKA_GHAR[h].nature,
    };
  });

  // Soya Hua Graha (Sleeping Planets): planet in a house receiving no Lal Kitab planetary aspect from its aspecting source house
  const sleepingPlanets: LalKitabResult['sleepingPlanets'] = [];
  for (const p of planets) {
    const targetH = p.wholeSignHouse;
    const sources: number[] = [];
    for (const [srcStr, targets] of Object.entries(LK_ASPECT_FROM_HOUSE)) {
      if (targets.includes(targetH)) sources.push(Number(srcStr));
    }
    const hasAspectingPlanet = sources.some((srcH) => (natalByHouse.get(srcH)?.length ?? 0) > 0);
    if (!hasAspectingPlanet) {
      sleepingPlanets.push({
        planet: p.id,
        house: targetH,
        reason: `No natal planet sits in Lal Kitab aspecting house(s) ${sources.map((h) => `H${h}`).join('/')} to awaken ${p.id} in H${targetH}.`,
      });
    }
  }

  // Classical Lal Kitab Rin (Karmic Debt) checks — non-fearful, ethical framing
  const inHouse = (id: PlanetId, houses: number[]) => {
    const p = planets.find((x) => x.id === id);
    return p ? houses.includes(p.wholeSignHouse) : false;
  };

  const pitraRin = inHouse('Mercury', [2, 5, 9, 12]) || inHouse('Venus', [2, 5, 9, 12]) || inHouse('Rahu', [2, 5, 9, 12]);
  const swaRin = inHouse('Venus', [5]) || inHouse('Saturn', [5]) || inHouse('Rahu', [5]) || inHouse('Ketu', [5]);
  const matriRin = inHouse('Ketu', [4]);
  const striRin = inHouse('Sun', [2, 7]) || inHouse('Moon', [2, 7]) || inHouse('Rahu', [2, 7]);
  const relativesRin = inHouse('Mercury', [1, 8]) || inHouse('Ketu', [1, 8]);

  const karmicDebts: LalKitabResult['karmicDebts'] = [
    {
      name: 'Pitra Rin (Ancestral / Lineage Responsibility)',
      detected: pitraRin,
      trigger: 'Mercury, Venus, or Rahu in H2, H5, H9, or H12 (Kalapurusha Jupiter houses).',
      ethicalRemedyNote: 'Practice gratitude toward elders/teachers and support community education or ethical charity within your means.',
    },
    {
      name: 'Swa Rin (Self / Integrity Responsibility)',
      detected: swaRin,
      trigger: 'Venus, Saturn, Rahu, or Ketu in H5.',
      ethicalRemedyNote: 'Keep promises faithfully, avoid shortcuts in learning/speculation, and cultivate disciplined daily ethics.',
    },
    {
      name: 'Matri Rin (Maternal / Domestic Harmony)',
      detected: matriRin,
      trigger: 'Ketu in H4.',
      ethicalRemedyNote: 'Honor maternal elders, care for household well-being, and avoid neglecting emotional duties at home.',
    },
    {
      name: 'Stri Rin (Partnership Fairness)',
      detected: striRin,
      trigger: 'Sun, Moon, or Rahu in H2 or H7.',
      ethicalRemedyNote: 'Prioritize mutual respect, transparent speech, and fairness in marriage and business partnerships.',
    },
    {
      name: 'Relatives / Community Rin',
      detected: relativesRin,
      trigger: 'Mercury or Ketu in H1 or H8.',
      ethicalRemedyNote: 'Avoid harsh gossip and offer practical assistance to siblings or neighbors in need.',
    },
  ];

  return {
    varshaphalAge: safeAge,
    cycleYear,
    natalHouses,
    sleepingPlanets,
    karmicDebts,
    citation: 'Lal Kitab (Pt. Roop Chand Joshi) — Kalapurusha Pakka Ghar, Varshaphal Table & Rin Principles',
  };
}

// ============================================================================
// 2. PANCHA PAKSHI (Tamil Siddha Five-Bird System)
// ============================================================================

type PakshiBird = PanchaPakshiResult['birthBird'];
type PakshiAct = PanchaPakshiResult['dayYamas'][number]['activity'];

const BIRDS: PakshiBird[] = ['Vulture', 'Owl', 'Crow', 'Cock', 'Peacock'];

function getBirthBird(nakshatraIndex: number, paksha: 'Shukla' | 'Krishna'): PakshiBird {
  // Classical Tamil Pancha Pakshi mapping across 27 Nakshatras
  // Shukla: 0-4 Vulture, 5-10 Owl, 11-15 Crow, 16-20 Cock, 21-26 Peacock
  // Krishna: reversed order (Peacock, Cock, Crow, Owl, Vulture)
  let bucket = 0;
  if (nakshatraIndex <= 4) bucket = 0;
  else if (nakshatraIndex <= 10) bucket = 1;
  else if (nakshatraIndex <= 15) bucket = 2;
  else if (nakshatraIndex <= 20) bucket = 3;
  else bucket = 4;

  return paksha === 'Shukla' ? BIRDS[bucket] : BIRDS[4 - bucket];
}

// Activity cycle order per Tamil Pancha Pakshi Shastra
const SHUKLA_DAY_CYCLE: PakshiAct[] = ['Eat', 'Walk', 'Rule', 'Sleep', 'Die'];
const SHUKLA_NIGHT_CYCLE: PakshiAct[] = ['Eat', 'Rule', 'Die', 'Walk', 'Sleep'];
const KRISHNA_DAY_CYCLE: PakshiAct[] = ['Eat', 'Die', 'Sleep', 'Rule', 'Walk'];
const KRISHNA_NIGHT_CYCLE: PakshiAct[] = ['Eat', 'Sleep', 'Walk', 'Die', 'Rule'];

const ACT_STRENGTH: Record<PakshiAct, PanchaPakshiResult['dayYamas'][number]['strength']> = {
  Rule: 'Peak',
  Eat: 'Good',
  Walk: 'Neutral',
  Sleep: 'Weak',
  Die: 'Avoid',
};

export function computePanchaPakshi(params: {
  natalMoonLon: number;
  natalSunLon: number;
  targetDate: string;
  targetMs: number;
  sunriseMs: number;
  sunsetMs: number;
  nextSunriseMs: number;
  ianaZone: string;
  targetVedicWeekday: number; // 0..6
  targetPaksha: 'Shukla' | 'Krishna';
}): PanchaPakshiResult {
  const {
    natalMoonLon,
    natalSunLon,
    targetDate,
    targetMs,
    sunriseMs,
    sunsetMs,
    nextSunriseMs,
    ianaZone,
    targetVedicWeekday,
    targetPaksha,
  } = params;

  const natalNak = getNakshatraInfo(natalMoonLon);
  const natalDiff = normalizeDegrees(natalMoonLon - natalSunLon);
  const birthPaksha: 'Shukla' | 'Krishna' = natalDiff < 180 ? 'Shukla' : 'Krishna';
  const birthBird = getBirthBird(natalNak.nakshatraIndex, birthPaksha);
  const birdIdx = BIRDS.indexOf(birthBird);

  // Starting bird index by weekday for Shukla / Krishna
  const weekdayShift = (targetVedicWeekday * 2 + (targetPaksha === 'Krishna' ? 2 : 0)) % 5;
  const dayCycle = targetPaksha === 'Shukla' ? SHUKLA_DAY_CYCLE : KRISHNA_DAY_CYCLE;
  const nightCycle = targetPaksha === 'Shukla' ? SHUKLA_NIGHT_CYCLE : KRISHNA_NIGHT_CYCLE;

  const buildYamas = (
    startMs: number,
    endMs: number,
    cycle: PakshiAct[],
    offsetBonus: number,
  ): PanchaPakshiResult['dayYamas'] => {
    const span = (endMs - startMs) / 5;
    return Array.from({ length: 5 }, (_, y) => {
      const sMs = startMs + y * span;
      const eMs = y === 4 ? endMs : startMs + (y + 1) * span;
      const act = cycle[(y + birdIdx + weekdayShift + offsetBonus) % 5];
      return {
        yama: y + 1,
        startLocal: DateTime.fromMillis(sMs, { zone: ianaZone }).toFormat('HH:mm'),
        endLocal: DateTime.fromMillis(eMs, { zone: ianaZone }).toFormat('HH:mm'),
        activity: act,
        strength: ACT_STRENGTH[act],
        isCurrent: targetMs >= sMs && targetMs < eMs,
      };
    });
  };

  return {
    birthBird,
    birthPaksha,
    birthNakshatra: natalNak.nakshatraName,
    targetDate,
    dayYamas: buildYamas(sunriseMs, sunsetMs, dayCycle, 0),
    nightYamas: buildYamas(sunsetMs, nextSunriseMs, nightCycle, 2),
    citation: 'Tamil Siddha Pancha Pakshi Shastra — 5-Bird Yama Activity Table',
  };
}

// ============================================================================
// 3. SWARA SHASTRA & NIMITTA (Shiva Swarodaya & Brihat Samhita)
// ============================================================================

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function computeSwaraNimitta(params: {
  vedicWeekday: number; // 0..6
  paksha: 'Shukla' | 'Krishna';
  targetMs: number;
  sunriseMs: number;
}): SwaraNimittaResult {
  const { vedicWeekday, paksha, targetMs, sunriseMs } = params;

  // Shiva Swarodaya rule:
  // Shukla Paksha: Mon(1), Wed(3), Thu(4), Fri(5) -> Ida (Left) at sunrise; Sun(0), Tue(2), Sat(6) -> Pingala (Right)
  // Krishna Paksha: Sun(0), Tue(2), Sat(6) -> Pingala (or Ida reversed on select days; classical Shiva Swarodaya reverses Paksha rhythm)
  const shuklaIdaDays = new Set([1, 3, 4, 5]);
  const sunriseIsIda = paksha === 'Shukla' ? shuklaIdaDays.has(vedicWeekday) : !shuklaIdaDays.has(vedicWeekday);
  const sunriseSwara: SwaraNimittaResult['sunriseSwara'] = sunriseIsIda
    ? 'Ida (Left / Lunar)'
    : 'Pingala (Right / Solar)';

  const minutesSinceSunrise = Math.max(0, (targetMs - sunriseMs) / 60_000);
  const hourBlock = Math.floor(minutesSinceSunrise / 60);
  const currentIsIda = hourBlock % 2 === 0 ? sunriseIsIda : !sunriseIsIda;
  const currentEstimatedSwara: SwaraNimittaResult['currentEstimatedSwara'] = currentIsIda
    ? 'Ida (Left / Lunar)'
    : 'Pingala (Right / Solar)';

  // Classical 5-Tattva cycle within each 60-minute Swara:
  // Vayu (8m), Tejas (12m), Prithvi (20m), Jala (16m), Akasha (4m) = 60m
  const minInHour = minutesSinceSunrise % 60;
  let currentTattva: SwaraNimittaResult['currentTattva'];
  if (minInHour < 8) currentTattva = 'Vayu (Air)';
  else if (minInHour < 20) currentTattva = 'Tejas (Fire)';
  else if (minInHour < 40) currentTattva = 'Prithvi (Earth)';
  else if (minInHour < 56) currentTattva = 'Jala (Water)';
  else currentTattva = 'Akasha (Ether)';

  const guidance = currentIsIda
    ? `Ida (Lunar/Left) favors calm, enduring work—study, reconciliation, contracts, healing, and planning (${currentTattva} tattva).`
    : `Pingala (Solar/Right) favors dynamic, decisive action—debates, travel, physical vigor, and challenging negotiations (${currentTattva} tattva).`;

  return {
    vedicWeekday: WEEKDAY_NAMES[vedicWeekday],
    paksha,
    sunriseSwara,
    currentEstimatedSwara,
    currentTattva,
    guidance,
    nimittaChecklist: [
      {
        category: 'Sound & Speech (Shabda Nimitta)',
        auspiciousSign: 'Clear bells, musical tones, welcoming words, or calm affirmations at query onset.',
        cautionSign: 'Harsh arguing, breaking glass, or abrupt interruptions during the question.',
        citation: 'Prashna Marga Ch. 4 & Brihat Samhita',
      },
      {
        category: 'Direction & Approach (Dik Nimitta)',
        auspiciousSign: 'Querent approaches from East, North, or North-East with composed posture.',
        cautionSign: 'Approach from South-West with agitation or stumbling.',
        citation: 'Prashna Marga Ch. 4',
      },
      {
        category: 'Physical / Lamp Flame (Dipa Nimitta)',
        auspiciousSign: 'Steady upright flame, clear sky, gentle breeze from North/East.',
        cautionSign: 'Flickering smoky flame, sudden dust gust, or unexpected electrical flicker.',
        citation: 'Prashna Marga Ch. 5',
      },
      {
        category: 'Body Touch & Posture (Anga Sparsa)',
        auspiciousSign: 'Touching head, heart, or right side with open palms while framing the question.',
        cautionSign: 'Rubbing feet, lower back, or clenched posture suggesting obstacles or delay.',
        citation: 'Prashna Marga Ch. 4',
      },
    ],
    citation: 'Shiva Swarodaya (Swara & Pancha-Tattva Cycle) + Prashna Marga (Nimitta)',
  };
}

// ============================================================================
// 4. PRASHNA & ASHTAMANGALA PRASHNA (Prashna Marga)
// ============================================================================

export function computePrashnaAndAshtamangala(params: {
  queryDate: string;
  queryTime: string;
  placeName: string;
  timezoneLabel: string;
  prashnaAsc: AscendantInfo;
  prashnaPlanets: PlanetPosition[];
  gulikaLon: number;
  arudhaSeedNumber: number; // 1..108
  ashtamangalaNumbers: [number, number, number]; // each 1..8
}): PrashnaAshtamangalaResult {
  const {
    queryDate,
    queryTime,
    placeName,
    timezoneLabel,
    prashnaAsc,
    prashnaPlanets,
    gulikaLon,
    arudhaSeedNumber,
    ashtamangalaNumbers,
  } = params;

  const lagnaLord = SIGNS[prashnaAsc.signIndex].lord;
  const lagnaLordPos = prashnaPlanets.find((p) => p.id === lagnaLord)!;
  const moonPos = prashnaPlanets.find((p) => p.id === 'Moon')!;
  const jupPos = prashnaPlanets.find((p) => p.id === 'Jupiter')!;

  const safeSeed = Math.max(1, Math.min(108, Math.round(arudhaSeedNumber)));
  const arudhaSignIdx = (safeSeed - 1) % 12;
  const arudhaSign = SIGNS[arudhaSignIdx].english;

  const keyRules: string[] = [];
  let score = 0;

  if ([1, 4, 5, 7, 9, 10, 11].includes(lagnaLordPos.wholeSignHouse)) {
    score += 2;
    keyRules.push(`Prashna Lagna Lord ${lagnaLord} occupies strong H${lagnaLordPos.wholeSignHouse} (${lagnaLordPos.signName}).`);
  } else {
    score -= 1.5;
    keyRules.push(`Prashna Lagna Lord ${lagnaLord} sits in dusthana H${lagnaLordPos.wholeSignHouse}, indicating obstacles or rework.`);
  }

  if ([1, 2, 4, 5, 7, 9, 10, 11].includes(moonPos.wholeSignHouse)) {
    score += 1.5;
    keyRules.push(`Prashna Moon in H${moonPos.wholeSignHouse} (${moonPos.nakshatraName}) supports clarity and movement.`);
  } else {
    score -= 1.5;
    keyRules.push(`Prashna Moon in H${moonPos.wholeSignHouse} advises patience before acting.`);
  }

  if ([1, 4, 5, 7, 9, 10, 11].includes(jupPos.wholeSignHouse)) {
    score += 1;
    keyRules.push(`Jupiter in H${jupPos.wholeSignHouse} lends protective grace to the query.`);
  }

  const verdict: PrashnaAshtamangalaResult['verdict'] =
    score >= 2.5 ? 'Favorable' : score >= 0 ? 'Mixed / Effort Needed' : 'Challenging / Delayed';

  const verdictSummary =
    verdict === 'Favorable'
      ? `Prashna Lagna (${prashnaAsc.signName}) and Moon (${moonPos.signName}) indicate constructive momentum toward a positive resolution.`
      : verdict === 'Mixed / Effort Needed'
        ? `Indicators show partial support alongside hurdles—outcome depends on deliberate timing and careful follow-through.`
        : `Dusthana placements of Lagna Lord or Moon signal delays, hidden factors, or a need to revise the plan.`;

  // Ashtamangala Sankhya & Trisputa (Prashna Marga Ch. 3)
  const [n1, n2, n3] = ashtamangalaNumbers.map((n) => Math.max(1, Math.min(8, Math.round(n)))) as [number, number, number];
  const sankhya = n1 * 100 + n2 * 10 + n3;
  const trisputaLon = normalizeDegrees(prashnaAsc.longitude + moonPos.longitude + gulikaLon);
  const trisputaSignIdx = Math.floor(trisputaLon / 30) % 12;
  const swarnaIdx = (sankhya - 1) % 12;

  const digitMeaning = (d: number) =>
    d === 1 || d === 4 || d === 5 || d === 8
      ? 'strong / active'
      : d === 2 || d === 7
        ? 'supportive / relational'
        : 'testing / transitional';

  return {
    queryDate,
    queryTime,
    placeName,
    timezoneLabel,
    prashnaLagnaSign: prashnaAsc.signName,
    prashnaLagnaDegree: prashnaAsc.degreeFormatted,
    prashnaLagnaLord: lagnaLord,
    prashnaMoonSign: moonPos.signName,
    prashnaMoonNakshatra: `${moonPos.nakshatraName} P${moonPos.pada}`,
    arudhaSeedNumber: safeSeed,
    arudhaSign,
    lagnaLordHouse: lagnaLordPos.wholeSignHouse,
    moonHouse: moonPos.wholeSignHouse,
    verdict,
    verdictSummary,
    keyRules,
    ashtamangala: {
      numbers: [n1, n2, n3],
      sankhya,
      pastDigit: n1,
      presentDigit: n2,
      futureDigit: n3,
      trisputaSign: SIGNS[trisputaSignIdx].english,
      trisputaDegree: formatDms(trisputaLon % 30).formatted,
      swarnaArudhaSign: SIGNS[swarnaIdx].english,
      reading: `Ashtamangala Sankhya ${sankhya} shows a ${digitMeaning(n1)} past foundation (${n1}), ${digitMeaning(n2)} present condition (${n2}), and ${digitMeaning(n3)} future trajectory (${n3}). Trisputa (Lagna + Moon + Gulika) falls in ${SIGNS[trisputaSignIdx].english}.`,
      citation: 'Prashna Marga Ch. 3 (Kerala Ashtamangala & Trisputa)',
    },
    citation: 'Prashna Marga (Harihara) — Prashna Lagna, Arudha & Ashtamangala',
  };
}

// ============================================================================
// 5. MUHURTA EVALUATOR (Muhurta Chintamani)
// ============================================================================

const ACTIVITY_META: Record<
  MuhurtaActivityId,
  { label: string; goodNakshatras: string[]; goodDays: string[] }
> = {
  business: {
    label: 'Business Launch / Commerce',
    goodNakshatras: ['Ashwini', 'Rohini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Anuradha', 'Shravana', 'Revati'],
    goodDays: ['Wednesday', 'Thursday', 'Friday', 'Monday', 'Sunday'],
  },
  travel: {
    label: 'Travel / Journey',
    goodNakshatras: ['Ashwini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Hasta', 'Anuradha', 'Shravana', 'Dhanishta', 'Revati'],
    goodDays: ['Monday', 'Wednesday', 'Thursday', 'Friday'],
  },
  marriage: {
    label: 'Marriage / Alliance',
    goodNakshatras: ['Rohini', 'Mrigashira', 'Magha', 'Uttara Phalguni', 'Hasta', 'Swati', 'Anuradha', 'Mula', 'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati'],
    goodDays: ['Monday', 'Wednesday', 'Thursday', 'Friday'],
  },
  education: {
    label: 'Education / Study Start',
    goodNakshatras: ['Ashwini', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Revati'],
    goodDays: ['Wednesday', 'Thursday', 'Monday', 'Friday'],
  },
  property: {
    label: 'Property / Griha Pravesh',
    goodNakshatras: ['Rohini', 'Mrigashira', 'Uttara Phalguni', 'Chitra', 'Anuradha', 'Uttara Ashadha', 'Dhanishta', 'Uttara Bhadrapada', 'Revati'],
    goodDays: ['Monday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  },
  medical: {
    label: 'Medical / Treatment Start',
    goodNakshatras: ['Ashwini', 'Rohini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Anuradha', 'Shravana', 'Revati'],
    goodDays: ['Sunday', 'Monday', 'Wednesday', 'Thursday', 'Friday'],
  },
};

export function computeMuhurtaEvaluation(params: {
  activity: MuhurtaActivityId;
  dailyTiming: DailyTimingResult;
  prashnaPlanets: PlanetPosition[];
}): MuhurtaEvaluationResult {
  const { activity, dailyTiming, prashnaPlanets } = params;
  const meta = ACTIVITY_META[activity];
  const checks: MuhurtaEvaluationResult['checks'] = [];
  let score = 0;
  const maxScore = 6;

  // 1. Tithi check (avoid Rikta 4/9/14 & Amavasya 30 for auspicious starts)
  const riktaTithis = new Set([4, 9, 14, 19, 24, 29, 30]);
  const tithiOk = !riktaTithis.has(dailyTiming.tithi.number);
  if (tithiOk) score += 1;
  checks.push({
    factor: 'Tithi (Lunar Day)',
    observed: `${dailyTiming.tithi.paksha} ${dailyTiming.tithi.name} (#${dailyTiming.tithi.number})`,
    status: tithiOk ? 'Pass' : 'Caution',
    note: tithiOk ? 'Non-Rikta Tithi suitable for constructive undertakings.' : 'Rikta/Amavasya Tithi — traditionally avoided for auspicious beginnings.',
    citation: 'Muhurta Chintamani — Shubhashubha Prakarana',
  });

  // 2. Vara (Weekday)
  const varaOk = meta.goodDays.includes(dailyTiming.vara.name);
  if (varaOk) score += 1;
  checks.push({
    factor: 'Vara (Weekday)',
    observed: `${dailyTiming.vara.name} (${dailyTiming.vara.lord})`,
    status: varaOk ? 'Pass' : 'Neutral',
    note: varaOk ? `Recommended weekday for ${meta.label}.` : `Secondary weekday for ${meta.label}; rely on strong Hora/Lagna.`,
    citation: 'Muhurta Chintamani — Vara Phala',
  });

  // 3. Nakshatra suitability
  const nakOk = meta.goodNakshatras.includes(dailyTiming.nakshatra.name);
  if (nakOk) score += 1;
  checks.push({
    factor: 'Nakshatra Suitability',
    observed: `${dailyTiming.nakshatra.name} P${dailyTiming.nakshatra.pada}`,
    status: nakOk ? 'Pass' : 'Caution',
    note: nakOk ? `${dailyTiming.nakshatra.name} is classically approved for ${meta.label}.` : `${dailyTiming.nakshatra.name} is not in the primary list for ${meta.label}.`,
    citation: 'Muhurta Chintamani — Nakshatra Adhyaya',
  });

  // 4. Tara Bala (Personal to Native)
  const taraOk = dailyTiming.taraBala.quality === 'Favorable';
  if (taraOk) score += 1;
  checks.push({
    factor: 'Tara Bala (Personal)',
    observed: `${dailyTiming.taraBala.taraName} (${dailyTiming.taraBala.quality})`,
    status: taraOk ? 'Pass' : dailyTiming.taraBala.quality === 'Mixed' ? 'Neutral' : 'Caution',
    note: dailyTiming.taraBala.note,
    citation: 'Muhurta Chintamani — Tara Bala',
  });

  // 5. Chandra Bala (Personal)
  const chandraOk = dailyTiming.chandraBala.quality === 'Favorable';
  if (chandraOk) score += 1;
  checks.push({
    factor: 'Chandra Bala (Personal)',
    observed: `Transit Moon H${dailyTiming.chandraBala.houseFromNatalMoon} from Natal Moon (${dailyTiming.chandraBala.quality})`,
    status: chandraOk ? 'Pass' : 'Caution',
    note: dailyTiming.chandraBala.note,
    citation: 'Muhurta Chintamani — Chandra Bala',
  });

  // 6. Lagna Shuddhi (8th house free of malefics)
  const maleficsIn8 = prashnaPlanets.filter(
    (p) => p.wholeSignHouse === 8 && ['Saturn', 'Mars', 'Sun', 'Rahu', 'Ketu'].includes(p.id),
  );
  const lagnaClean = maleficsIn8.length === 0;
  if (lagnaClean) score += 1;
  checks.push({
    factor: 'Lagna Shuddhi (Clean 8th House)',
    observed: lagnaClean ? 'No malefics in Muhurta H8' : `Malefic(s) in H8: ${maleficsIn8.map((m) => m.id).join(', ')}`,
    status: lagnaClean ? 'Pass' : 'Caution',
    note: lagnaClean ? '8th house is clear of malefics (Ashtama Shuddhi satisfied).' : 'Malefic presence in the 8th house weakens electional stability.',
    citation: 'Muhurta Chintamani — Lagna Shuddhi',
  });

  const verdict: MuhurtaEvaluationResult['verdict'] =
    score >= 5 ? 'Auspicious' : score >= 3 ? 'Acceptable (With Precautions)' : 'Avoid / Unfavorable';

  return {
    activity,
    activityLabel: meta.label,
    date: dailyTiming.date,
    time: dailyTiming.time,
    score,
    maxScore,
    verdict,
    checks,
    citation: 'Muhurta Chintamani (Daivajna Rama) — Panchanga & Lagna Shuddhi',
  };
}

// ============================================================================
// 6. OPTIONAL COMPARATIVE SYSTEMS: NUMEROLOGY, WESTERN PROFECTIONS & BAZI
// ============================================================================

const CHALDEAN_MAP: Record<string, number> = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
};

const NUM_PLANETS: Record<number, string> = {
  1: 'Sun', 2: 'Moon', 3: 'Jupiter', 4: 'Rahu (Uranus)',
  5: 'Mercury', 6: 'Venus', 7: 'Ketu (Neptune)', 8: 'Saturn', 9: 'Mars',
};

function reduceToDigit(n: number): number {
  let v = Math.abs(Math.round(n));
  while (v > 9) {
    v = String(v)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }
  return v || 1;
}

const PROFECTION_THEMES: Record<number, string> = {
  1: 'Self, body, vitality & personal identity',
  2: 'Resources, income, savings & self-worth',
  3: 'Communication, writing, siblings & short trips',
  4: 'Home, family roots, real estate & private life',
  5: 'Creativity, joy, children & speculative ventures',
  6: 'Daily labor, health routines, service & discipline',
  7: 'Marriage, committed partnerships & contracts',
  8: 'Shared resources, transitions & debt/tax clearance',
  9: 'Higher education, publishing, long travel & philosophy',
  10: 'Career, public reputation, leadership & honors',
  11: 'Alliances, networks, patronage & long-term gains',
  12: 'Retreat, behind-the-scenes prep, closure & reflection',
};

const HEAVENLY_STEMS: Array<{ name: string; element: 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water' }> = [
  { name: 'Jia (Yang Wood)', element: 'Wood' },
  { name: 'Yi (Yin Wood)', element: 'Wood' },
  { name: 'Bing (Yang Fire)', element: 'Fire' },
  { name: 'Ding (Yin Fire)', element: 'Fire' },
  { name: 'Wu (Yang Earth)', element: 'Earth' },
  { name: 'Ji (Yin Earth)', element: 'Earth' },
  { name: 'Geng (Yang Metal)', element: 'Metal' },
  { name: 'Xin (Yin Metal)', element: 'Metal' },
  { name: 'Ren (Yang Water)', element: 'Water' },
  { name: 'Gui (Yin Water)', element: 'Water' },
];

const EARTHLY_BRANCHES: Array<{ name: string; animal: string; element: 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water' }> = [
  { name: 'Zi', animal: 'Rat', element: 'Water' },
  { name: 'Chou', animal: 'Ox', element: 'Earth' },
  { name: 'Yin', animal: 'Tiger', element: 'Wood' },
  { name: 'Mao', animal: 'Rabbit', element: 'Wood' },
  { name: 'Chen', animal: 'Dragon', element: 'Earth' },
  { name: 'Si', animal: 'Snake', element: 'Fire' },
  { name: 'Wu', animal: 'Horse', element: 'Fire' },
  { name: 'Wei', animal: 'Goat', element: 'Earth' },
  { name: 'Shen', animal: 'Monkey', element: 'Metal' },
  { name: 'You', animal: 'Rooster', element: 'Metal' },
  { name: 'Xu', animal: 'Dog', element: 'Earth' },
  { name: 'Hai', animal: 'Pig', element: 'Water' },
];

export function computeOptionalCrossTradition(params: {
  birthDate: string; // YYYY-MM-DD
  localHour: number; // 0..23
  julianDayUt: number;
  tropicalSunLon: number;
  tropicalAscLon: number;
  displayName?: string;
  currentYear?: number;
}): OptionalCrossTraditionResult {
  const {
    birthDate,
    localHour,
    julianDayUt,
    tropicalSunLon,
    tropicalAscLon,
    displayName = 'Native',
    currentYear = new Date().getFullYear(),
  } = params;

  const [bYear, bMonth, bDay] = birthDate.split('-').map(Number);

  // 1. Numerology (Vedic / Chaldean)
  const mulank = reduceToDigit(bDay);
  const bhagyank = reduceToDigit(
    String(bYear).split('').reduce((a, c) => a + Number(c), 0) +
      String(bMonth).split('').reduce((a, c) => a + Number(c), 0) +
      String(bDay).split('').reduce((a, c) => a + Number(c), 0),
  );
  const cleanName = displayName.toUpperCase().replace(/[^A-Z]/g, '');
  const chaldeanRaw = cleanName
    .split('')
    .reduce((sum, ch) => sum + (CHALDEAN_MAP[ch] ?? 0), 0);
  const chaldeanReduced = reduceToDigit(chaldeanRaw || mulank);
  const personalYear = reduceToDigit(bDay + bMonth + currentYear);

  // 2. Western Traditional (Hellenistic Annual Profections + Tropical Positions)
  const age = Math.max(0, currentYear - bYear);
  const profectionHouse = (age % 12) + 1;
  const tropAscSignIdx = Math.floor(normalizeDegrees(tropicalAscLon) / 30) % 12;
  const tropSunSignIdx = Math.floor(normalizeDegrees(tropicalSunLon) / 30) % 12;
  const profectionSignIdx = (tropAscSignIdx + profectionHouse - 1) % 12;
  const timeLord = SIGNS[profectionSignIdx].lord as SevenPlanetId;

  // 3. BaZi (Four Pillars of Destiny — strictly astronomical Solar Term Jieqi & JDN sexagenary)
  // Lichun (Start of Spring) is Tropical Sun = 315° (15° Aquarius).
  const tropSun = normalizeDegrees(tropicalSunLon);
  const baziYear = bMonth <= 2 && tropSun < 315 && tropSun > 260 ? bYear - 1 : bYear;
  const yearStemIdx = ((baziYear - 4) % 10 + 10) % 10;
  const yearBranchIdx = ((baziYear - 4) % 12 + 12) % 12;

  // Month branch from 12 Jie solar terms starting at 315° (Yin / Tiger = index 2)
  const solarMonthOffset = Math.floor(normalizeDegrees(tropSun - 315) / 30); // 0..11
  const monthBranchIdx = (2 + solarMonthOffset) % 12;
  // Five Tigers Month Stem rule: (yearStem % 5) * 2 + 2
  const monthStemIdx = (((yearStemIdx % 5) * 2 + 2) + solarMonthOffset) % 10;

  // Day Pillar from Julian Day Number (at local noon convention: Math.floor(jd + 0.5))
  const jdn = Math.floor(julianDayUt + 0.5);
  const dayCycle = ((jdn + 49) % 60 + 60) % 60;
  const dayStemIdx = dayCycle % 10;
  const dayBranchIdx = dayCycle % 12;

  // Hour Pillar: 2-hour Chinese double-hours (Zi = 23:00–00:59)
  const hourBranchIdx = Math.floor(((localHour + 1) % 24) / 2);
  // Five Rats Hour Stem rule: (dayStem % 5) * 2
  const hourStemIdx = (((dayStemIdx % 5) * 2) + hourBranchIdx) % 10;

  const makePillar = (sIdx: number, bIdx: number) => ({
    stem: HEAVENLY_STEMS[sIdx].name,
    branch: EARTHLY_BRANCHES[bIdx].name,
    animal: EARTHLY_BRANCHES[bIdx].animal,
    element: `${HEAVENLY_STEMS[sIdx].element} / ${EARTHLY_BRANCHES[bIdx].element}`,
  });

  const elementCounts: Record<'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water', number> = {
    Wood: 0,
    Fire: 0,
    Earth: 0,
    Metal: 0,
    Water: 0,
  };
  for (const s of [yearStemIdx, monthStemIdx, dayStemIdx, hourStemIdx]) {
    elementCounts[HEAVENLY_STEMS[s].element] += 1;
  }
  for (const b of [yearBranchIdx, monthBranchIdx, dayBranchIdx, hourBranchIdx]) {
    elementCounts[EARTHLY_BRANCHES[b].element] += 1;
  }

  return {
    numerology: {
      mulankBirthNumber: mulank,
      mulankPlanet: NUM_PLANETS[mulank],
      bhagyankDestinyNumber: bhagyank,
      bhagyankPlanet: NUM_PLANETS[bhagyank],
      chaldeanNameNumber: chaldeanRaw,
      chaldeanReduced,
      personalYearNumber: personalYear,
      summary: `Birth Number ${mulank} (${NUM_PLANETS[mulank]}) paired with Destiny Number ${bhagyank} (${NUM_PLANETS[bhagyank]}); ${currentYear} runs Personal Year ${personalYear} (${NUM_PLANETS[personalYear]}).`,
      citation: 'Vedic Ank Jyotish & Chaldean Compound Numerology (Optional Comparative Module)',
    },
    western: {
      age,
      profectionHouse,
      profectionSign: SIGNS[profectionSignIdx].english,
      timeLord,
      tropicalSunSign: SIGNS[tropSunSignIdx].english,
      tropicalSunDegree: formatDms(tropSun % 30).formatted,
      tropicalAscSign: SIGNS[tropAscSignIdx].english,
      tropicalAscDegree: formatDms(normalizeDegrees(tropicalAscLon) % 30).formatted,
      profectionTheme: PROFECTION_THEMES[profectionHouse],
      citation: 'Hellenistic Annual Profections (Vettius Valens / Dorotheus — Tropical Optional Module)',
    },
    bazi: {
      yearPillar: makePillar(yearStemIdx, yearBranchIdx),
      monthPillar: makePillar(monthStemIdx, monthBranchIdx),
      dayPillar: makePillar(dayStemIdx, dayBranchIdx),
      hourPillar: makePillar(hourStemIdx, hourBranchIdx),
      dayMaster: HEAVENLY_STEMS[dayStemIdx].name,
      elementCounts,
      summary: `Day Master is ${HEAVENLY_STEMS[dayStemIdx].name} born in the ${EARTHLY_BRANCHES[monthBranchIdx].animal} solar month (${EARTHLY_BRANCHES[monthBranchIdx].name}) of the ${EARTHLY_BRANCHES[yearBranchIdx].animal} year.`,
      citation: 'Four Pillars of Destiny (Ziping BaZi — Astronomical 24 Solar Terms / Jieqi Optional Module)',
    },
  };
}
