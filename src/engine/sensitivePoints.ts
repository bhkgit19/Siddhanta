import type {
  AscendantInfo,
  AshtakavargaResult,
  CalculationResult,
  DashaLordBhagyodayaMeta,
  DashaLordPressurePointMeta,
  DashaLordSensitiveTransitHit,
  DashaLordTransitStatusRow,
  DashaPeriodSensitiveTransitWindow,
  DashaSensitivePointsEvaluation,
  PlanetId,
  PlanetPosition,
  PlanetTaraSummary,
  SensitiveDivisionalPoint,
  SensitiveTransitSeverity,
  SensitiveZoneId,
  SevenPlanetId,
  TaraAndSensitivePointsResult,
  TaraChakraRow,
  TaraNakshatraSlot,
  TaraNature,
  VargaChartData,
  VargaId,
  VargaVariant,
} from '../shared/types.ts';
import {
  NAKSHATRAS,
  SIGNS,
  VIMSHOTTARI_ORDER,
  getNakshatraInfo,
  getNavamshaSignIndex,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import { ALL_PLANETS, computeVargaPlacement } from './vargas.ts';
import {
  computeZodiacSpecialPoints,
  evaluateDashaSpecialPointSignals,
} from './zodiacSpecialPoints.ts';

interface TaraMeta {
  taraNumber: number;
  name: string;
  sanskritName: string;
  englishGloss: string;
  nature: TaraNature;
  significance: string;
  predictionGuidance: string;
  plainEffect: string;
}

export const TARA_DEFINITIONS: TaraMeta[] = [
  {
    taraNumber: 1,
    name: 'Janma',
    sanskritName: 'Janma Tara',
    englishGloss: 'Birth & Self',
    nature: 'Sensitive',
    significance:
      'Governs personal identity, physical vitality, and major self-redefinition. Periods or transits here feel deeply personal—bringing fresh starts alongside heightened physical or emotional sensitivity.',
    predictionGuidance:
      'Prioritize rest, steady routines, and calm self-care during Janma Tara dashas or transits; avoid overexertion.',
    plainEffect: 'personally pivotal and sensitive—bringing fresh starts that reward extra care for your health and pace',
  },
  {
    taraNumber: 2,
    name: 'Sampat',
    sanskritName: 'Sampat Tara',
    englishGloss: 'Wealth & Prosperity',
    nature: 'Auspicious',
    significance:
      'Signifies financial accumulation, valuable assets, skill monetization, and material ease. Planets linked to Sampat Tara tend to reward effort with tangible gains and expanding resources.',
    predictionGuidance:
      'Strong window for financial planning, career negotiations, investments, and building durable prosperity.',
    plainEffect: 'naturally supportive for income growth, practical gains, and building lasting financial comfort',
  },
  {
    taraNumber: 3,
    name: 'Vipat',
    sanskritName: 'Vipat Tara',
    englishGloss: 'Obstacles & Caution',
    nature: 'Watchful',
    significance:
      'Highlights sudden hurdles, unexpected delays, miscommunication, or avoidable risks. Classical texts treat Vipat periods as lessons in foresight, careful verification, and measured risk management.',
    predictionGuidance:
      'Double-check contracts, drive/travel carefully, avoid speculative shortcuts, and keep financial buffers.',
    plainEffect: 'a watchful stretch where careful double-checking and avoiding rushed risks protect you from avoidable snags',
  },
  {
    taraNumber: 4,
    name: 'Kshema',
    sanskritName: 'Kshema Tara',
    englishGloss: 'Well-being & Peace',
    nature: 'Auspicious',
    significance:
      'Promotes physical recovery, domestic harmony, emotional stability, and protective shelter. Kshema Tara steadies turbulent charts and nourishes long-term health and peace of mind.',
    predictionGuidance:
      'Favorable for family life, healing, home upgrades, consolidating gains, and nurturing close relationships.',
    plainEffect: 'calming and protective—supporting family peace, steady recovery, and comfortable progress',
  },
  {
    taraNumber: 5,
    name: 'Pratyak',
    sanskritName: 'Pratyak Tara',
    englishGloss: 'Friction & Effort',
    nature: 'Watchful',
    significance:
      'Indicates resistance, slower timelines, opposition from peers, or inner self-doubt before breakthroughs arrive. Results come through patient persistence rather than instant ease.',
    predictionGuidance:
      'Build extra margin into schedules, stay diplomatic in disagreements, and refine plans step by step.',
    plainEffect: 'a slower, character-building rhythm where patience and quiet persistence overcome early resistance',
  },
  {
    taraNumber: 6,
    name: 'Sadhaka',
    sanskritName: 'Sadhaka Tara',
    englishGloss: 'Achievement & Mastery',
    nature: 'Auspicious',
    significance:
      'Energizes ambition, skill mastery, exams, promotions, and fulfilling long-held goals. Sadhaka Tara converts disciplined action into visible achievement and recognition.',
    predictionGuidance:
      'Ideal period to pursue challenging goals, credentials, career leaps, and dedicated personal projects.',
    plainEffect: 'highly productive for achieving goals, mastering skills, and turning steady effort into real success',
  },
  {
    taraNumber: 7,
    name: 'Naidhana',
    sanskritName: 'Naidhana (Vadha) Tara',
    englishGloss: 'Deep Reset & Closure',
    nature: 'Watchful',
    significance:
      'Marks profound endings, karmic closures, major transitions, and heightened vulnerability to burnout or abrupt change. Constructively, it clears outdated paths so truer foundations can emerge.',
    predictionGuidance:
      'Protect health and sleep, avoid unnecessary confrontation or speculative gambles, and lean on grounded counsel.',
    plainEffect: 'a deep-reset phase that closes outdated chapters and calls for extra care with health, stress, and big commitments',
  },
  {
    taraNumber: 8,
    name: 'Mitra',
    sanskritName: 'Mitra Tara',
    englishGloss: 'Allies & Cooperation',
    nature: 'Auspicious',
    significance:
      'Attracts supportive friends, mentors, fair partnerships, and helpful coincidences. Mitra Tara smooths social, professional, and collaborative endeavors.',
    predictionGuidance:
      'Lean on teamwork, mentors, networking, and cooperative agreements—goodwill opens doors cleanly.',
    plainEffect: 'warm and cooperative—bringing helpful people, supportive partnerships, and smoother teamwork',
  },
  {
    taraNumber: 9,
    name: 'Parama Mitra',
    sanskritName: 'Ati-Mitra / Parama Mitra',
    englishGloss: 'Supreme Grace & Support',
    nature: 'Auspicious',
    significance:
      'Represents highest protective support, fortunate timing, wise guidance, and smooth fruition. Planets connected to Parama Mitra act as dependable guardians across life cycles.',
    predictionGuidance:
      'Excellent period for milestone decisions, auspicious beginnings, higher learning, and expanding long-term vision.',
    plainEffect: 'exceptionally supportive—bringing timely help, clear grace, and smooth fruition for meaningful plans',
  },
];

const SPECIAL_COUNT_TAGS: Record<number, string> = {
  1: 'Janma (1st)',
  10: 'Karma (10th)',
  16: 'Sanghatika (16th)',
  18: 'Samudayika (18th)',
  19: 'Adhana (19th)',
  22: 'Vainashika (22nd)',
  25: 'Manasa (25th)',
  27: 'Abhisheka (27th)',
};

const PARYAYA_LABELS: Record<1 | 2 | 3, TaraNakshatraSlot['paryayaLabel']> = {
  1: 'Janma (1–9)',
  2: 'Anujanma (10–18)',
  3: 'Trijanma (19–27)',
};

function formatDegreeMin(deg: number): string {
  const whole = Math.floor(deg + 1e-9);
  const mins = Math.round((deg - whole) * 60);
  const adjDeg = mins === 60 ? whole + 1 : whole;
  const adjMin = mins === 60 ? 0 : mins;
  return `${String(adjDeg).padStart(2, '0')}°${String(adjMin).padStart(2, '0')}'`;
}

function isLongitudeInBand(lon: number, startLon: number, endLon: number): boolean {
  const norm = normalizeDegrees(lon);
  const start = normalizeDegrees(startLon);
  const end = normalizeDegrees(endLon);
  if (end > start) {
    return norm >= start && norm < end;
  }
  // Wrap-around case (never happens inside a single sign band, kept for safety)
  return norm >= start || norm < end;
}

/**
 * Resolves exact Nakshatra & Pada for any sensitive divisional band:
 * - For a D-9 Navamsha (3°20'), every band corresponds to exactly one Nakshatra Pada.
 * - For a D-3 Drekkana (10°00'), returns both the exact target point's Nakshatra/Pada
 *   and the 3-pada span covered by the full 10° decanate.
 */
export function describeDivisionalBandNakshatra(
  divisionalChart: 'D3' | 'D9',
  bandStartLon: number,
  bandEndLon: number,
  exactPointLon?: number,
): {
  nakshatraName: string;
  nakshatraLord: PlanetId;
  pada: number;
  nakshatraPadaLabel: string;
  nakshatraBandSpanLabel?: string;
} {
  if (divisionalChart === 'D9') {
    const mid = normalizeDegrees(bandStartLon + 10 / 6);
    const info = getNakshatraInfo(mid);
    return {
      nakshatraName: info.nakshatraName,
      nakshatraLord: info.nakshatraLord,
      pada: info.pada,
      nakshatraPadaLabel: `${info.nakshatraName} (Pada ${info.pada})`,
    };
  }
  const startInfo = getNakshatraInfo(normalizeDegrees(bandStartLon + 0.5));
  const endInfo = getNakshatraInfo(normalizeDegrees(bandEndLon - 0.5));
  const exactInfo = getNakshatraInfo(
    exactPointLon !== undefined ? exactPointLon : normalizeDegrees(bandStartLon + 5),
  );
  const bandSpan =
    startInfo.nakshatraIndex === endInfo.nakshatraIndex
      ? `${startInfo.nakshatraName} (P${startInfo.pada}–P${endInfo.pada})`
      : `${startInfo.nakshatraName} P${startInfo.pada} – ${endInfo.nakshatraName} P${endInfo.pada}`;
  return {
    nakshatraName: exactInfo.nakshatraName,
    nakshatraLord: exactInfo.nakshatraLord,
    pada: exactInfo.pada,
    nakshatraPadaLabel: `${exactInfo.nakshatraName} (Pada ${exactInfo.pada})`,
    nakshatraBandSpanLabel: bandSpan,
  };
}

function buildDrekkana22Point(
  refBasis: 'Lagna' | 'Moon',
  refLon: number,
  planets: PlanetPosition[],
  vargas: Record<VargaId, VargaChartData>,
  vargaVariant: VargaVariant,
): SensitiveDivisionalPoint {
  const normRef = normalizeDegrees(refLon);
  const targetLon = normalizeDegrees(normRef + 210); // 21 drekkanas = 210° = 7 signs + same 10° decanate
  const zodiacSignIndex = Math.floor(targetLon / 30) % 12;
  const degInSign = targetLon % 30;
  const decanateIdx = Math.min(2, Math.floor(degInSign / 10)); // 0, 1, 2
  const bandStartInSign = decanateIdx * 10;
  const bandEndInSign = bandStartInSign + 10;
  const bandStartLon = zodiacSignIndex * 30 + bandStartInSign;
  const bandEndLon = zodiacSignIndex * 30 + bandEndInSign;

  const d3Placement = computeVargaPlacement(targetLon, 'D3', vargaVariant);
  const divisionalSignIndex = d3Placement.signIndex;
  const refD3SignIndex = computeVargaPlacement(normRef, 'D3', vargaVariant).signIndex;
  const divisionalHouseFromRef = getWholeSignHouse(divisionalSignIndex, refD3SignIndex);

  const primaryLord = SIGNS[divisionalSignIndex].lord;
  const rashiLord = SIGNS[zodiacSignIndex].lord;
  const primaryLordPos = planets.find((p) => p.id === primaryLord)!;
  const rashiLordPos = planets.find((p) => p.id === rashiLord)!;

  const planetsInExactBand = planets
    .filter((p) => isLongitudeInBand(p.longitude, bandStartLon, bandEndLon))
    .map((p) => p.id);

  const planetsInDivisionalSign = ALL_PLANETS.filter(
    (pid) => vargas.D3.planets[pid].signIndex === divisionalSignIndex,
  );

  const partLabel =
    decanateIdx === 0
      ? '1st Drekkana (00°–10°)'
      : decanateIdx === 1
        ? '2nd Drekkana (10°–20°)'
        : '3rd Drekkana (20°–30°)';

  const refLabel = refBasis === 'Lagna' ? 'Ascendant (Lagna)' : 'Natal Moon';
  const occText =
    planetsInExactBand.length > 0
      ? `${planetsInExactBand.join(', ')} sit directly inside this 10° band in D-1`
      : planetsInDivisionalSign.length > 0
        ? `no planet falls in the exact 10° D-1 band, while ${planetsInDivisionalSign.join(', ')} occupy ${SIGNS[divisionalSignIndex].english} in the D-3 chart`
        : 'no natal planets occupy this band directly';

  const nakMeta = describeDivisionalBandNakshatra('D3', bandStartLon, bandEndLon, targetLon);

  return {
    id: 'drekkana_22',
    name: '22nd Drekkana (Khara)',
    sanskritName: 'Khara Drekkana (22nd Dreshkan)',
    referenceBasis: refBasis,
    offsetDegrees: 210,
    houseOffsetFromRef: 8,
    bandStartLon,
    bandEndLon,
    zodiacSignIndex,
    zodiacSignName: SIGNS[zodiacSignIndex].english,
    degreeBandFormatted: `${formatDegreeMin(bandStartInSign)} – ${formatDegreeMin(bandEndInSign)}`,
    nakshatraName: nakMeta.nakshatraName,
    nakshatraLord: nakMeta.nakshatraLord,
    pada: nakMeta.pada,
    nakshatraPadaLabel: nakMeta.nakshatraPadaLabel,
    nakshatraBandSpanLabel: nakMeta.nakshatraBandSpanLabel,
    partIndex: decanateIdx + 1,
    partLabel,
    divisionalChart: 'D3',
    divisionalSignIndex,
    divisionalSignName: SIGNS[divisionalSignIndex].english,
    divisionalHouseFromRef,
    primaryLord,
    primaryLordHouse: primaryLordPos.wholeSignHouse,
    primaryLordDignity: primaryLordPos.dignity,
    rashiLord,
    rashiLordHouse: rashiLordPos.wholeSignHouse,
    rashiLordDignity: rashiLordPos.dignity,
    planetsInExactBand,
    planetsInDivisionalSign,
    tone: 'Watchful / Transformative',
    significance:
      'Known classically as Khara ("sharp/testing"), the 22nd Drekkana is the exact decanate 210° (8th house) from the Ascendant or Moon. Its ruler (Kharesha) highlights physical fatigue, stress thresholds, sudden obstacles, and karmic tests—calling for steady health routines, careful decisions, and calm resilience whenever activated by Dasha or heavy transits.',
    predictionImpact: `From ${refLabel}, the 22nd Drekkana falls in ${SIGNS[zodiacSignIndex].english} (${formatDegreeMin(bandStartInSign)}–${formatDegreeMin(bandEndInSign)}), mapping to ${SIGNS[divisionalSignIndex].english} in D-3 (Khara Lord: ${primaryLord}, placed in House ${primaryLordPos.wholeSignHouse}, ${primaryLordPos.dignity}). In this chart, ${occText}. During ${primaryLord} Dasha/Antardasha or slow malefic transits across ${SIGNS[zodiacSignIndex].english} ${formatDegreeMin(bandStartInSign)}–${formatDegreeMin(bandEndInSign)}, pace major commitments and prioritize health and documentation.`,
    plainEnglishNote: `Whenever ${primaryLord}'s timing period runs—or heavy transits cross this sensitive zone—life asks you to slow down, look after your energy and health, and double-check major commitments rather than pushing through exhaustion.`,
    citation:
      vargaVariant === 'parivritti_jagannatha'
        ? 'BPHS Ch. 6 / Phaladeepika (22nd Drekkana · Parivritti D-3 variant)'
        : 'BPHS Ch. 6 / Phaladeepika / Uttara Kalamrita (Khara Drekkana = 8th house in D-3)',
  };
}

function buildNavamsha64Point(
  refBasis: 'Lagna' | 'Moon',
  refLon: number,
  planets: PlanetPosition[],
  vargas: Record<VargaId, VargaChartData>,
): SensitiveDivisionalPoint {
  const normRef = normalizeDegrees(refLon);
  const targetLon = normalizeDegrees(normRef + 210); // 63 navamshas = 210° = 8th sign, same 3°20' pada
  const navSpan = 30 / 9;
  const zodiacSignIndex = Math.floor(targetLon / 30) % 12;
  const degInSign = targetLon % 30;
  const padaIdx = Math.min(8, Math.floor(degInSign / navSpan)); // 0..8
  const bandStartInSign = padaIdx * navSpan;
  const bandEndInSign = bandStartInSign + navSpan;
  const bandStartLon = zodiacSignIndex * 30 + bandStartInSign;
  const bandEndLon = zodiacSignIndex * 30 + bandEndInSign;

  const refD9Sign = getNavamshaSignIndex(normRef);
  const divisionalSignIndex = getNavamshaSignIndex(targetLon); // Always (refD9Sign + 3) % 12 = 4th in D-9
  const divisionalHouseFromRef = getWholeSignHouse(divisionalSignIndex, refD9Sign); // 4

  const primaryLord = SIGNS[divisionalSignIndex].lord;
  const rashiLord = SIGNS[zodiacSignIndex].lord;
  const primaryLordPos = planets.find((p) => p.id === primaryLord)!;
  const rashiLordPos = planets.find((p) => p.id === rashiLord)!;

  const planetsInExactBand = planets
    .filter((p) => isLongitudeInBand(p.longitude, bandStartLon, bandEndLon))
    .map((p) => p.id);

  const planetsInDivisionalSign = ALL_PLANETS.filter(
    (pid) => vargas.D9.planets[pid].signIndex === divisionalSignIndex,
  );

  const refLabel = refBasis === 'Moon' ? 'Natal Moon' : 'Ascendant (Lagna)';
  const occText =
    planetsInExactBand.length > 0
      ? `${planetsInExactBand.join(', ')} sit inside this exact 3°20' zodiacal band`
      : planetsInDivisionalSign.length > 0
        ? `${planetsInDivisionalSign.join(', ')} occupy ${SIGNS[divisionalSignIndex].english} in the D-9 Navamsha chart`
        : 'no natal planets occupy this Navamsha sign directly';

  const nakMeta = describeDivisionalBandNakshatra('D9', bandStartLon, bandEndLon, targetLon);

  return {
    id: 'navamsha_64',
    name: '64th Navamsha',
    sanskritName: 'Chatusshashthi Navamsha',
    referenceBasis: refBasis,
    offsetDegrees: 210,
    houseOffsetFromRef: 8,
    bandStartLon,
    bandEndLon,
    zodiacSignIndex,
    zodiacSignName: SIGNS[zodiacSignIndex].english,
    degreeBandFormatted: `${formatDegreeMin(bandStartInSign)} – ${formatDegreeMin(bandEndInSign)}`,
    nakshatraName: nakMeta.nakshatraName,
    nakshatraLord: nakMeta.nakshatraLord,
    pada: nakMeta.pada,
    nakshatraPadaLabel: nakMeta.nakshatraPadaLabel,
    partIndex: padaIdx + 1,
    partLabel: `Navamsha Pada ${padaIdx + 1}/9`,
    divisionalChart: 'D9',
    divisionalSignIndex,
    divisionalSignName: SIGNS[divisionalSignIndex].english,
    divisionalHouseFromRef,
    primaryLord,
    primaryLordHouse: primaryLordPos.wholeSignHouse,
    primaryLordDignity: primaryLordPos.dignity,
    rashiLord,
    rashiLordHouse: rashiLordPos.wholeSignHouse,
    rashiLordDignity: rashiLordPos.dignity,
    planetsInExactBand,
    planetsInDivisionalSign,
    tone: 'Watchful / Transformative',
    significance:
      'The 64th Navamsha bridges the 8th house in Rashi (+210°) with the 4th house of inner peace and foundation in D-9. Checked first from Moon (emotional/family/health sensitivity) and also from Lagna, its ruler and transit triggers signal deep internal resets, unexpected restructuring, or periods that test patience and emotional equilibrium.',
    predictionImpact: `From ${refLabel}, the 64th Navamsha spans ${SIGNS[zodiacSignIndex].english} ${formatDegreeMin(bandStartInSign)}–${formatDegreeMin(bandEndInSign)} and maps to ${SIGNS[divisionalSignIndex].english} in D-9 (4th from D-9 ${refBasis}; Lord: ${primaryLord} in House ${primaryLordPos.wholeSignHouse}, ${primaryLordPos.dignity}). Here, ${occText}. Watch ${primaryLord} Dasha/Antardasha and slow transits (Saturn, Rahu, Ketu, Mars) across this zone as constructive times for simplification, emotional calm, and health care.`,
    plainEnglishNote: `This sensitive reset point (ruled by ${primaryLord}) marks seasons when life invites you to release outdated stress, protect your emotional peace, and avoid rushed major leaps until the dust settles.`,
    citation: 'Phaladeepika / Uttara Kalamrita / Classical Navamsha Timing (4th sign in D-9 from Moon/Lagna)',
  };
}

function buildNavamsha73Point(
  refBasis: 'Lagna' | 'Moon',
  refLon: number,
  planets: PlanetPosition[],
  vargas: Record<VargaId, VargaChartData>,
): SensitiveDivisionalPoint {
  const normRef = normalizeDegrees(refLon);
  const targetLon = normalizeDegrees(normRef + 240); // 72 navamshas = 240° = 9th sign (Trikona), same 3°20' pada
  const navSpan = 30 / 9;
  const zodiacSignIndex = Math.floor(targetLon / 30) % 12;
  const degInSign = targetLon % 30;
  const padaIdx = Math.min(8, Math.floor(degInSign / navSpan)); // 0..8
  const bandStartInSign = padaIdx * navSpan;
  const bandEndInSign = bandStartInSign + navSpan;
  const bandStartLon = zodiacSignIndex * 30 + bandStartInSign;
  const bandEndLon = zodiacSignIndex * 30 + bandEndInSign;

  const refD9Sign = getNavamshaSignIndex(normRef);
  const divisionalSignIndex = getNavamshaSignIndex(targetLon); // 72 mod 12 = 0 -> exact Return Navamsha (1st in D-9)!
  const divisionalHouseFromRef = getWholeSignHouse(divisionalSignIndex, refD9Sign); // 1

  const primaryLord = SIGNS[divisionalSignIndex].lord; // D-9 Return Navamsha Lord
  const rashiLord = SIGNS[zodiacSignIndex].lord; // 9th House (Bhagya) Lord
  const primaryLordPos = planets.find((p) => p.id === primaryLord)!;
  const rashiLordPos = planets.find((p) => p.id === rashiLord)!;

  const planetsInExactBand = planets
    .filter((p) => isLongitudeInBand(p.longitude, bandStartLon, bandEndLon))
    .map((p) => p.id);

  const planetsInDivisionalSign = ALL_PLANETS.filter(
    (pid) => vargas.D9.planets[pid].signIndex === divisionalSignIndex,
  );

  const refLabel = refBasis === 'Lagna' ? 'Ascendant (Lagna)' : 'Natal Moon';
  const occText =
    planetsInExactBand.length > 0
      ? `${planetsInExactBand.join(', ')} sit inside this exact 3°20' dharmic band`
      : planetsInDivisionalSign.length > 0
        ? `${planetsInDivisionalSign.join(', ')} occupy the return Navamsha sign ${SIGNS[divisionalSignIndex].english} in D-9`
        : 'no natal planets occupy this Navamsha sign directly';

  const nakMeta = describeDivisionalBandNakshatra('D9', bandStartLon, bandEndLon, targetLon);

  return {
    id: 'navamsha_73',
    name: '73rd Navamsha',
    sanskritName: 'Trisaptati / 73rd Navamansha',
    referenceBasis: refBasis,
    offsetDegrees: 240,
    houseOffsetFromRef: 9,
    bandStartLon,
    bandEndLon,
    zodiacSignIndex,
    zodiacSignName: SIGNS[zodiacSignIndex].english,
    degreeBandFormatted: `${formatDegreeMin(bandStartInSign)} – ${formatDegreeMin(bandEndInSign)}`,
    nakshatraName: nakMeta.nakshatraName,
    nakshatraLord: nakMeta.nakshatraLord,
    pada: nakMeta.pada,
    nakshatraPadaLabel: nakMeta.nakshatraPadaLabel,
    partIndex: padaIdx + 1,
    partLabel: `Navamsha Pada ${padaIdx + 1}/9`,
    divisionalChart: 'D9',
    divisionalSignIndex,
    divisionalSignName: SIGNS[divisionalSignIndex].english,
    divisionalHouseFromRef,
    primaryLord,
    primaryLordHouse: primaryLordPos.wholeSignHouse,
    primaryLordDignity: primaryLordPos.dignity,
    rashiLord,
    rashiLordHouse: rashiLordPos.wholeSignHouse,
    rashiLordDignity: rashiLordPos.dignity,
    planetsInExactBand,
    planetsInDivisionalSign,
    tone: 'Dharmic / Turning Point',
    significance:
      'Located 72 navamshas (+240°, exact 9th-house Trikona) ahead of the reference point, the 73rd Navamsha returns to the exact same D-9 Navamsha sign (1st in D-9). It acts as a high-resonance dharmic & destiny pivot: benefic periods or Jupiter transits here open fortune, mentorship, spiritual clarity, and long-distance breakthroughs, while harsh malefic transits can trigger decisive shifts in beliefs, elders, or career direction (12th from 10th).',
    predictionImpact: `From ${refLabel}, the 73rd Navamsha spans ${SIGNS[zodiacSignIndex].english} ${formatDegreeMin(bandStartInSign)}–${formatDegreeMin(bandEndInSign)} (9th house, Bhagya Lord ${rashiLord} in H${rashiLordPos.wholeSignHouse}) and echoes back to ${SIGNS[divisionalSignIndex].english} in D-9 (Navamsha Lord: ${primaryLord} in H${primaryLordPos.wholeSignHouse}, ${primaryLordPos.dignity}). In this chart, ${occText}. Activating ${primaryLord} or ${rashiLord} frequently marks defining course-corrections, mentors, travel, or spiritual breakthroughs.`,
    plainEnglishNote: `This destiny turning-point (linking ${rashiLord} and ${primaryLord}) highlights fortunate mentors, meaningful travel, or principled shifts in direction—especially when you stay aligned with long-term values rather than short-term noise.`,
    citation: 'Classical Navamsha & Nadi Resonance (+240° = 9th Trikona Rashi & 1st Return D-9 Sign)',
  };
}

function buildNavamshaOffsetPoint(params: {
  id: 'navamsha_55' | 'navamsha_88' | 'navamsha_108';
  padaStep: 54 | 87 | 107;
  offsetDegrees: number;
  name: string;
  sanskritName: string;
  refBasis: 'Lagna' | 'Moon';
  refLon: number;
  planets: PlanetPosition[];
  vargas: Record<VargaId, VargaChartData>;
  tone: SensitiveDivisionalPoint['tone'];
  significance: string;
  citation: string;
  makeImpact: (ctx: {
    refLabel: string;
    signName: string;
    bandFormatted: string;
    d1HouseOffset: number;
    d9SignName: string;
    d9HouseOffset: number;
    primaryLord: PlanetId;
    primaryLordPos: PlanetPosition;
    rashiLord: PlanetId;
    rashiLordPos: PlanetPosition;
    occText: string;
  }) => { predictionImpact: string; plainEnglishNote: string };
}): SensitiveDivisionalPoint {
  const {
    id,
    padaStep,
    offsetDegrees,
    name,
    sanskritName,
    refBasis,
    refLon,
    planets,
    vargas,
    tone,
    significance,
    citation,
    makeImpact,
  } = params;
  const PADA_DEG = 10 / 3;
  const normRef = normalizeDegrees(refLon);
  const refSignIdx = Math.floor(normRef / 30) % 12;
  const refPadaIdx = Math.min(107, Math.floor(normRef / PADA_DEG));
  const targetPadaIdx = (refPadaIdx + padaStep) % 108;

  const bandStartLon = normalizeDegrees(targetPadaIdx * PADA_DEG);
  const bandEndLon = normalizeDegrees((targetPadaIdx + 1) * PADA_DEG);
  const zodiacSignIndex = Math.floor(targetPadaIdx / 9) % 12;
  const padaInSign = targetPadaIdx % 9;
  const bandStartInSign = padaInSign * PADA_DEG;
  const bandEndInSign = (padaInSign + 1) * PADA_DEG;

  const sampleLon = normalizeDegrees(bandStartLon + PADA_DEG / 2);
  const divisionalSignIndex = getNavamshaSignIndex(sampleLon);
  const refD9SignIndex = getNavamshaSignIndex(normRef);
  const divisionalHouseFromRef = getWholeSignHouse(divisionalSignIndex, refD9SignIndex);
  const houseOffsetFromRef = getWholeSignHouse(zodiacSignIndex, refSignIdx);

  const primaryLord = SIGNS[divisionalSignIndex].lord;
  const rashiLord = SIGNS[zodiacSignIndex].lord;
  const primaryLordPos = planets.find((p) => p.id === primaryLord)!;
  const rashiLordPos = planets.find((p) => p.id === rashiLord)!;

  const planetsInExactBand = planets
    .filter((p) => isLongitudeInBand(p.longitude, bandStartLon, bandEndLon))
    .map((p) => p.id);
  const planetsInDivisionalSign = ALL_PLANETS.filter(
    (pid) => vargas.D9.planets[pid].signIndex === divisionalSignIndex,
  );

  const refLabel = refBasis === 'Lagna' ? 'Ascendant (Lagna)' : 'Natal Moon';
  const signName = SIGNS[zodiacSignIndex].english;
  const d9SignName = SIGNS[divisionalSignIndex].english;
  const bandFormatted = `${formatDegreeMin(bandStartInSign)} – ${formatDegreeMin(bandEndInSign)}`;
  const occText =
    planetsInExactBand.length > 0
      ? `${planetsInExactBand.join(', ')} sit inside this exact 3°20' band`
      : planetsInDivisionalSign.length > 0
        ? `${planetsInDivisionalSign.join(', ')} occupy ${d9SignName} in the D-9 Navamsha chart`
        : 'no natal planets occupy this Navamsha sign directly';

  const { predictionImpact, plainEnglishNote } = makeImpact({
    refLabel,
    signName,
    bandFormatted,
    d1HouseOffset: houseOffsetFromRef,
    d9SignName,
    d9HouseOffset: divisionalHouseFromRef,
    primaryLord,
    primaryLordPos,
    rashiLord,
    rashiLordPos,
    occText,
  });

  const nakMeta = describeDivisionalBandNakshatra('D9', bandStartLon, bandEndLon, sampleLon);

  return {
    id,
    name,
    sanskritName,
    referenceBasis: refBasis,
    offsetDegrees,
    houseOffsetFromRef,
    bandStartLon,
    bandEndLon,
    zodiacSignIndex,
    zodiacSignName: signName,
    degreeBandFormatted: bandFormatted,
    nakshatraName: nakMeta.nakshatraName,
    nakshatraLord: nakMeta.nakshatraLord,
    pada: nakMeta.pada,
    nakshatraPadaLabel: nakMeta.nakshatraPadaLabel,
    partIndex: padaInSign + 1,
    partLabel: `Navamsha Pada ${padaInSign + 1}/9`,
    divisionalChart: 'D9',
    divisionalSignIndex,
    divisionalSignName: d9SignName,
    divisionalHouseFromRef,
    primaryLord,
    primaryLordHouse: primaryLordPos.wholeSignHouse,
    primaryLordDignity: primaryLordPos.dignity,
    rashiLord,
    rashiLordHouse: rashiLordPos.wholeSignHouse,
    rashiLordDignity: rashiLordPos.dignity,
    planetsInExactBand,
    planetsInDivisionalSign,
    tone,
    significance,
    predictionImpact,
    plainEnglishNote,
    citation,
  };
}

function buildNavamsha55Point(
  refBasis: 'Lagna' | 'Moon',
  refLon: number,
  planets: PlanetPosition[],
  vargas: Record<VargaId, VargaChartData>,
): SensitiveDivisionalPoint {
  return buildNavamshaOffsetPoint({
    id: 'navamsha_55',
    padaStep: 54,
    offsetDegrees: 180,
    name: '55th Navamsha (Mirror & Maraka)',
    sanskritName: 'Panchapanchashat / 55th Navamansha',
    refBasis,
    refLon,
    planets,
    vargas,
    tone: 'Mirror / Partnership & Vitality',
    significance:
      'Counted inclusively, the 55th Navamsha sits exactly 180° ahead of your Lagna or Moon — landing in the 7th sign in D-1 and the 7th sign in D-9 for a pure double-opposition. It governs marriage, public visibility, legal/business contracts, and physical vitality (7th house Maraka sthana).',
    citation: 'Classical Navamsha Double-Opposition (+180° = 7th in D-1 & 7th in D-9)',
    makeImpact: ({ refLabel, signName, bandFormatted, d9SignName, primaryLord, primaryLordPos, occText }) => ({
      predictionImpact: `From ${refLabel}, the 55th Navamsha falls at ${signName} ${bandFormatted} (7th sign in D-1) and maps to ${d9SignName} (7th sign in D-9, lord ${primaryLord} in H${primaryLordPos.wholeSignHouse}, ${primaryLordPos.dignity}). In this chart, ${occText}. Benefic Jupiter/Venus transits here trigger marriage, partnerships, or recognition; Saturn/Mars/Rahu test alliances and vitality.`,
      plainEnglishNote: `This double-opposition point spotlights partnerships, contracts, public visibility, and physical stamina whenever slow movers or your Dasha lord cross ${signName} ${bandFormatted}.`,
    }),
  });
}

function buildNavamsha88Point(
  refBasis: 'Lagna' | 'Moon',
  refLon: number,
  planets: PlanetPosition[],
  vargas: Record<VargaId, VargaChartData>,
): SensitiveDivisionalPoint {
  return buildNavamshaOffsetPoint({
    id: 'navamsha_88',
    padaStep: 87,
    offsetDegrees: 290,
    name: '88th Navamsha (Vainashika Peak)',
    sanskritName: 'Ashtashiti / Vainashika 88th Navamansha',
    refBasis,
    refLon,
    planets,
    vargas,
    tone: 'Watchful / Transformative',
    significance:
      'Located 290° ahead (the 4th and final pada of the 22nd Vainashika Nakshatra), the 88th Navamsha always falls in the 4th sign in D-9 (striking Sukha — inner peace, home, and emotional foundation) and in the 10th or 11th sign in D-1. It marks culmination of stress, workplace/reputational friction, and domestic or mental unrest.',
    citation: 'Classical Vainashika Navamsha (+290° = 22nd Nakshatra 4th Pada · 4th Sign in D-9)',
    makeImpact: ({ refLabel, signName, bandFormatted, d1HouseOffset, d9SignName, primaryLord, primaryLordPos, occText }) => ({
      predictionImpact: `From ${refLabel}, the 88th Navamsha lands at ${signName} ${bandFormatted} (H${d1HouseOffset} in D-1) and hits ${d9SignName} (4th sign in D-9 Sukha, lord ${primaryLord} in H${primaryLordPos.wholeSignHouse}, ${primaryLordPos.dignity}). In this chart, ${occText}. Saturn/Rahu/Mars/Ketu transiting this exact 3°20' band can trigger breaking-point stress at work or home, while Jupiter acts as a protective buffer that exposes flaws so you can fix them.`,
      plainEnglishNote: `Your Vainashika stress-culmination zone sits at ${signName} ${bandFormatted} — especially sensitive from the Moon for sleep and peace of mind, and from Lagna for career or domestic stability.`,
    }),
  });
}

function buildNavamsha108Point(
  refBasis: 'Lagna' | 'Moon',
  refLon: number,
  planets: PlanetPosition[],
  vargas: Record<VargaId, VargaChartData>,
): SensitiveDivisionalPoint {
  return buildNavamshaOffsetPoint({
    id: 'navamsha_108',
    padaStep: 107,
    offsetDegrees: 356.67,
    name: '108th Navamsha (Karmic Closure)',
    sanskritName: 'Ashtottarashata / 108th Navamansha',
    refBasis,
    refLon,
    planets,
    vargas,
    tone: 'Karmic Closure / Exit',
    significance:
      'Sitting at 356°40\' ahead (the final 3°20\' Navamsha immediately before returning to your natal Lagna or Moon), the 108th Navamsha always falls in the 12th sign in D-9 (Vyaya — loss, exit, expenditure, isolation, foreign lands, and liberation). It marks endings, outlays, foreign relocation, or spiritual retreat right before a new cycle begins.',
    citation: 'Classical 108th Navamsha (+356°40\' = Final Pada · 12th Vyaya Sign in D-9)',
    makeImpact: ({ refLabel, signName, bandFormatted, d1HouseOffset, d9SignName, primaryLord, primaryLordPos, occText }) => ({
      predictionImpact: `From ${refLabel}, the 108th Navamsha spans ${signName} ${bandFormatted} (H${d1HouseOffset} in D-1) and always falls in the 12th D-9 sign ${d9SignName} (Vyaya lord ${primaryLord} in H${primaryLordPos.wholeSignHouse}, ${primaryLordPos.dignity}). In this chart, ${occText}. Transiting Jupiter brings constructive investment, foreign openings, or spiritual closure; Saturn/Rahu/Ketu/Mars bring unavoidable expenses, exits, relocation, or mental withdrawal.`,
      plainEnglishNote: `Right before planets return to your natal ${refBasis}, crossing ${signName} ${bandFormatted} closes an old chapter through expenses, foreign movement, exit, or quiet inner retreat.`,
    }),
  });
}

/**
 * Pure deterministic computation of:
 * 1. Navatara (Tara Chakra) across all 27 Nakshatras (9 Taras x 3 Paryayas) from Janma Nakshatra
 * 2. 22nd Drekkana (Khara Drekkana) from Lagna & Moon
 * 3. 55th Navamsha (Mirror & Maraka), 64th Navamsha, 73rd Navamsha (Bhagyodaya),
 *    88th Navamsha (Vainashika Peak), and 108th Navamsha (Karmic Closure) from Lagna & Moon
 */
export function computeTaraAndSensitivePoints(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  vargas: Record<VargaId, VargaChartData>,
  vargaVariant: VargaVariant = 'bphs_standard',
): TaraAndSensitivePointsResult {
  const moon = planets.find((p) => p.id === 'Moon')!;
  const janmaIdx = moon.nakshatraIndex;
  const janmaDef = NAKSHATRAS[janmaIdx];
  const janmaLordOrderIdx = VIMSHOTTARI_ORDER.indexOf(janmaDef.lord);

  // Compute Lagna nakshatra index
  const lagnaNakIdx = Math.min(26, Math.max(0, Math.floor(normalizeDegrees(ascendant.longitude) / (360 / 27))));
  const lagnaCount27 = ((lagnaNakIdx - janmaIdx + 27) % 27) + 1;
  const lagnaTaraNumber = ((lagnaCount27 - 1) % 9) + 1;
  const lagnaTaraMeta = TARA_DEFINITIONS[lagnaTaraNumber - 1];

  // Build 9 Tara rows x 3 Paryayas
  const taraRows: TaraChakraRow[] = TARA_DEFINITIONS.map((def, idx) => {
    const vimshottariLord = VIMSHOTTARI_ORDER[(janmaLordOrderIdx + idx) % 9];

    const buildSlot = (paryaya: 1 | 2 | 3): TaraNakshatraSlot => {
      const countFromJanma = (paryaya - 1) * 9 + def.taraNumber; // 1..27
      const nakshatraIndex = (janmaIdx + countFromJanma - 1) % 27;
      const nakDef = NAKSHATRAS[nakshatraIndex];
      const natalPlanets = planets
        .filter((p) => p.nakshatraIndex === nakshatraIndex)
        .map((p) => p.id);
      return {
        paryaya,
        paryayaLabel: PARYAYA_LABELS[paryaya],
        countFromJanma,
        nakshatraIndex,
        nakshatraName: nakDef.name,
        nakshatraLord: nakDef.lord,
        specialTag: SPECIAL_COUNT_TAGS[countFromJanma] ?? null,
        natalPlanets,
        hasLagna: lagnaNakIdx === nakshatraIndex,
      };
    };

    const slots: [TaraNakshatraSlot, TaraNakshatraSlot, TaraNakshatraSlot] = [
      buildSlot(1),
      buildSlot(2),
      buildSlot(3),
    ];
    const natalPlanetsInTara = slots.flatMap((s) => s.natalPlanets);
    const hasLagna = slots.some((s) => s.hasLagna);

    return {
      taraNumber: def.taraNumber,
      name: def.name,
      sanskritName: def.sanskritName,
      englishGloss: def.englishGloss,
      nature: def.nature,
      vimshottariLord,
      slots,
      natalPlanetsInTara,
      hasLagna,
      significance: def.significance,
      predictionGuidance: def.predictionGuidance,
    };
  });

  // Build per-planet Tara lookup (both natal star placement AND Vimshottari Dasha lordship Tara)
  const dashaLordToRow = new Map<PlanetId, TaraChakraRow>();
  for (const row of taraRows) {
    dashaLordToRow.set(row.vimshottariLord, row);
  }

  const planetTaraMap = {} as Record<PlanetId, PlanetTaraSummary>;
  for (const p of planets) {
    const countFromJanma = ((p.nakshatraIndex - janmaIdx + 27) % 27) + 1;
    const taraNumber = ((countFromJanma - 1) % 9) + 1;
    const paryaya = (Math.floor((countFromJanma - 1) / 9) + 1) as 1 | 2 | 3;
    const posMeta = TARA_DEFINITIONS[taraNumber - 1];
    const dashaRow = dashaLordToRow.get(p.id)!;
    const dashaMeta = TARA_DEFINITIONS[dashaRow.taraNumber - 1];

    planetTaraMap[p.id] = {
      planet: p.id,
      nakshatraName: p.nakshatraName,
      countFromJanma,
      taraNumber,
      taraName: posMeta.name,
      paryaya,
      nature: posMeta.nature,
      dashaTaraNumber: dashaRow.taraNumber,
      dashaTaraName: dashaRow.name,
      dashaTaraNature: dashaRow.nature,
      plainSummary: `${p.id} sits in ${posMeta.name} Tara (${posMeta.nature}) and rules ${dashaRow.name} Tara in your Vimshottari cycle (${dashaMeta.plainEffect}).`,
    };
  }

  const drekkana22FromLagna = buildDrekkana22Point(
    'Lagna',
    ascendant.longitude,
    planets,
    vargas,
    vargaVariant,
  );
  const drekkana22FromMoon = buildDrekkana22Point(
    'Moon',
    moon.longitude,
    planets,
    vargas,
    vargaVariant,
  );
  const navamsha55FromLagna = buildNavamsha55Point('Lagna', ascendant.longitude, planets, vargas);
  const navamsha55FromMoon = buildNavamsha55Point('Moon', moon.longitude, planets, vargas);
  const navamsha64FromMoon = buildNavamsha64Point('Moon', moon.longitude, planets, vargas);
  const navamsha64FromLagna = buildNavamsha64Point('Lagna', ascendant.longitude, planets, vargas);
  const navamsha73FromLagna = buildNavamsha73Point('Lagna', ascendant.longitude, planets, vargas);
  const navamsha73FromMoon = buildNavamsha73Point('Moon', moon.longitude, planets, vargas);
  const navamsha88FromLagna = buildNavamsha88Point('Lagna', ascendant.longitude, planets, vargas);
  const navamsha88FromMoon = buildNavamsha88Point('Moon', moon.longitude, planets, vargas);
  const navamsha108FromLagna = buildNavamsha108Point('Lagna', ascendant.longitude, planets, vargas);
  const navamsha108FromMoon = buildNavamsha108Point('Moon', moon.longitude, planets, vargas);

  const auspiciousDashaLords = taraRows
    .filter((r) => r.nature === 'Auspicious')
    .map((r) => `${r.vimshottariLord} (${r.name})`);
  const watchfulDashaLords = taraRows
    .filter((r) => r.nature === 'Watchful')
    .map((r) => `${r.vimshottariLord} (${r.name})`);

  const zodiacSpecialPoints = computeZodiacSpecialPoints(ascendant, planets);

  const keyPredictiveTakeaways: string[] = [
    `Most naturally supportive timing lords in your Tara Chakra: ${auspiciousDashaLords.join(', ')}.`,
    `Watchful timing lords asking for patience and careful planning: ${watchfulDashaLords.join(', ')}.`,
    `22nd Drekkana (Khara) from Lagna falls in ${drekkana22FromLagna.zodiacSignName} (${drekkana22FromLagna.degreeBandFormatted}) → D-3 ${drekkana22FromLagna.divisionalSignName}, ruled by ${drekkana22FromLagna.primaryLord}.`,
    `55th Navamsha (Mirror & Maraka, +180°) from Lagna sits at ${navamsha55FromLagna.zodiacSignName} (${navamsha55FromLagna.degreeBandFormatted}) → D-9 ${navamsha55FromLagna.divisionalSignName} (7th in D-1 & D-9).`,
    `64th Navamsha from Moon spans ${navamsha64FromMoon.zodiacSignName} (${navamsha64FromMoon.degreeBandFormatted}) → D-9 ${navamsha64FromMoon.divisionalSignName}, ruled by ${navamsha64FromMoon.primaryLord}.`,
    `73rd Navamsha (Bhagyodaya, +240°) from Lagna spans ${navamsha73FromLagna.zodiacSignName} (${navamsha73FromLagna.degreeBandFormatted}, 9th house) returning to D-9 ${navamsha73FromLagna.divisionalSignName}.`,
    `88th Navamsha (Vainashika Peak, +290°) from Moon lands at ${navamsha88FromMoon.zodiacSignName} (${navamsha88FromMoon.degreeBandFormatted}) → 4th sign in D-9 (${navamsha88FromMoon.divisionalSignName}), and 108th Navamsha (Karmic Closure, +356°40') from Lagna lands at ${navamsha108FromLagna.zodiacSignName} (${navamsha108FromLagna.degreeBandFormatted}) → 12th sign in D-9 (${navamsha108FromLagna.divisionalSignName}).`,
    `Bhrigu Bindu sits at ${zodiacSpecialPoints.bhriguBindu.signName} ${zodiacSpecialPoints.bhriguBindu.degreeFormatted} (House ${zodiacSpecialPoints.bhriguBindu.houseFromLagna}); Yogi Planet is ${zodiacSpecialPoints.yogiAvayogi.yogiPlanet} and Avayogi Planet is ${zodiacSpecialPoints.yogiAvayogi.avayogiPlanet}.`,
  ];

  return {
    janmaNakshatraIndex: janmaIdx,
    janmaNakshatraName: janmaDef.name,
    janmaNakshatraLord: janmaDef.lord,
    lagnaTaraNumber,
    lagnaTaraName: lagnaTaraMeta.name,
    lagnaTaraNature: lagnaTaraMeta.nature,
    taraRows,
    planetTaraMap,
    drekkana22FromLagna,
    drekkana22FromMoon,
    navamsha55FromLagna,
    navamsha55FromMoon,
    navamsha64FromMoon,
    navamsha64FromLagna,
    navamsha73FromLagna,
    navamsha73FromMoon,
    navamsha88FromLagna,
    navamsha88FromMoon,
    navamsha108FromLagna,
    navamsha108FromMoon,
    zodiacSpecialPoints,
    keyPredictiveTakeaways,
    citation:
      'BPHS Ch. 6, Phaladeepika, Jataka Parijata, Brihat Jataka Ch. 27, Bhrigu Nadi & Classical Navatara / Special Degrees / Sensitive Navamsha Timing',
  };
}

/**
 * Safely retrieves or computes Tara & Sensitive Points from any CalculationResult.
 */
export function resolveSensitivePointsFromCalc(
  calc: CalculationResult,
): TaraAndSensitivePointsResult {
  if (
    calc.phase2.sensitivePoints &&
    calc.phase2.sensitivePoints.navamsha55FromLagna &&
    calc.phase2.sensitivePoints.navamsha88FromLagna &&
    calc.phase2.sensitivePoints.navamsha108FromLagna &&
    calc.phase2.sensitivePoints.zodiacSpecialPoints?.specialNakshatras?.[0]?.taraPositionNote
  ) {
    return calc.phase2.sensitivePoints;
  }
  return computeTaraAndSensitivePoints(
    calc.ascendant,
    calc.planets,
    calc.phase2.vargas,
    calc.phase2.vargaVariant,
  );
}

export interface PlanetSensitiveRoleSummary {
  planet: PlanetId;
  taraInfo: PlanetTaraSummary;
  isKharaLordLagna: boolean;
  isKharaLordMoon: boolean;
  is64thLordMoon: boolean;
  is64thLordLagna: boolean;
  is73rdLordLagna: boolean;
  is73rdRashiLordLagna: boolean;
  occupies22ndBand: boolean;
  occupies64thBand: boolean;
  occupies73rdBand: boolean;
  hasCautionSensitivity: boolean;
  hasDharmicPivot: boolean;
  tags: string[];
  plainGuidance: string | null;
}

/**
 * Evaluates a single planet (e.g. a Dasha Lord, Antardasha Lord, Varga Lagna Lord,
 * or KP Cusp Sub-Lord) against Tara Chakra + 22nd Drekkana + 64th & 73rd Navamsha.
 */
export function evaluatePlanetSensitiveRole(
  planet: PlanetId,
  sp: TaraAndSensitivePointsResult,
): PlanetSensitiveRoleSummary {
  const taraInfo = sp.planetTaraMap[planet];
  const isKharaLordLagna = sp.drekkana22FromLagna.primaryLord === planet;
  const isKharaLordMoon = sp.drekkana22FromMoon.primaryLord === planet;
  const is64thLordMoon = sp.navamsha64FromMoon.primaryLord === planet;
  const is64thLordLagna = sp.navamsha64FromLagna.primaryLord === planet;
  const is73rdLordLagna = sp.navamsha73FromLagna.primaryLord === planet;
  const is73rdRashiLordLagna = sp.navamsha73FromLagna.rashiLord === planet;
  const occupies22ndBand =
    sp.drekkana22FromLagna.planetsInExactBand.includes(planet) ||
    sp.drekkana22FromMoon.planetsInExactBand.includes(planet);
  const occupies64thBand =
    sp.navamsha64FromMoon.planetsInExactBand.includes(planet) ||
    sp.navamsha64FromLagna.planetsInExactBand.includes(planet);
  const occupies73rdBand =
    sp.navamsha73FromLagna.planetsInExactBand.includes(planet) ||
    sp.navamsha73FromMoon.planetsInExactBand.includes(planet);

  const tags: string[] = [`${taraInfo.dashaTaraName} Tara (${taraInfo.dashaTaraNature})`];
  if (isKharaLordLagna) tags.push('22nd Drekkana Lord (Lagna)');
  else if (isKharaLordMoon) tags.push('22nd Drekkana Lord (Moon)');
  if (is64thLordMoon) tags.push('64th Navamsha Lord (Moon)');
  else if (is64thLordLagna) tags.push('64th Navamsha Lord (Lagna)');
  if (is73rdLordLagna || is73rdRashiLordLagna) tags.push('73rd Navamsha Dharma Trigger');
  if (occupies22ndBand) tags.push('Occupies 22nd Drekkana');
  if (occupies64thBand) tags.push('Occupies 64th Navamsha');
  if (occupies73rdBand) tags.push('Occupies 73rd Navamsha');

  const hasCautionSensitivity =
    taraInfo.dashaTaraNature === 'Watchful' ||
    isKharaLordLagna ||
    is64thLordMoon ||
    is64thLordLagna ||
    occupies22ndBand ||
    occupies64thBand;

  const hasDharmicPivot = is73rdLordLagna || is73rdRashiLordLagna || occupies73rdBand;

  const parts: string[] = [];
  if (isKharaLordLagna || is64thLordMoon || is64thLordLagna) {
    parts.push(
      'acts as a sensitive reset marker in your chart, so periods led by this theme reward extra rest, clear paperwork, and steady pacing',
    );
  }
  if (hasDharmicPivot) {
    parts.push(
      'connects to your 73rd Navamsha turning-point of fortune and guiding values, often opening meaningful course-corrections or helpful mentorship',
    );
  }
  if (taraInfo.dashaTaraNature === 'Auspicious') {
    const meta = TARA_DEFINITIONS[taraInfo.dashaTaraNumber - 1];
    parts.push(`moves in a ${meta.name} rhythm (${meta.plainEffect})`);
  } else if (taraInfo.dashaTaraNature === 'Watchful') {
    const meta = TARA_DEFINITIONS[taraInfo.dashaTaraNumber - 1];
    parts.push(`moves in a ${meta.name} rhythm (${meta.plainEffect})`);
  }

  return {
    planet,
    taraInfo,
    isKharaLordLagna,
    isKharaLordMoon,
    is64thLordMoon,
    is64thLordLagna,
    is73rdLordLagna,
    is73rdRashiLordLagna,
    occupies22ndBand,
    occupies64thBand,
    occupies73rdBand,
    hasCautionSensitivity,
    hasDharmicPivot,
    tags,
    plainGuidance: parts.length > 0 ? parts.join(' and ') : null,
  };
}

const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

const HOUSE_PLAIN_DOMAINS: Record<number, string> = {
  1: 'body, physical stamina, and personal credibility',
  2: 'savings, bank balance, family peace, and speech',
  3: 'courage, siblings, paperwork, and short travel',
  4: 'home, mother, property, vehicles, and peace of mind',
  5: 'children, investments, judgment, and speculation',
  6: 'debts, lawsuits, workplace rivals, and acute/chronic illness',
  7: 'spouse, marriage, business partners, and public deals',
  8: 'sudden shocks, surgery, hidden liabilities, and joint finances',
  9: 'father, bosses/mentors, fortune, legal standing, and long travel',
  10: 'career status, job security, authority, and public reputation',
  11: 'cash flow, elder siblings, and key allies',
  12: 'heavy expenses, hospitalization, isolation, foreign lands, and hidden losses',
};

interface BluntZoneProfile {
  headlineTag: string;
  coreBlow: string;
  healthAndBody: string;
  careerAndMoney: string;
  relationshipsAndMind: string;
  hardActionAdvice: string;
}

const PLANET_D22_BLUNT: Record<PlanetId, BluntZoneProfile> = {
  Sun: {
    headlineTag: 'Authority Clash, Ego Bruising & Vitality Drop',
    coreBlow:
      'Your authority, standing with superiors, and physical stamina take a direct hit. Expect harsh friction with bosses, government or tax authorities, or your father; ego-driven stands will backfire immediately and leave you exposed.',
    healthAndBody:
      'Sharp drop in stamina, inflammatory fevers, blood-pressure spikes, eye strain, or cardiac stress if you overwork.',
    careerAndMoney:
      'Public reprimands, power struggles with leadership, denied approvals, or penalties over official/tax compliance.',
    relationshipsAndMind:
      'Friction with father or elder figures; stubborn pride turns minor disagreements into lasting rifts.',
    hardActionAdvice:
      'Keep your head down with authorities, verify all tax/legal filings, refuse ego battles, and do not ignore heart, fever, or fatigue symptoms.',
  },
  Moon: {
    headlineTag: 'Emotional Ambush, Mental Exhaustion & Domestic Friction',
    coreBlow:
      'Your mental stability and domestic peace get hit hard. Anxiety, sleeplessness, emotional ambush, and poor reactive decisions spike sharply; domestic arguments or your mother’s health can suddenly demand urgent attention.',
    healthAndBody:
      'Severe sleep disruption, nervous exhaustion, digestive/fluid imbalance, chest congestion, or stress-triggered flare-ups.',
    careerAndMoney:
      'Erratic focus and panic-driven financial or career calls; careless spending or backing out of commitments under emotional pressure.',
    relationshipsAndMind:
      'Mood volatility sparks bitter household fights, feeling unsupported by family, or worrying developments around mother/home.',
    hardActionAdvice:
      'Freeze big life or financial decisions during emotional spikes, protect your sleep aggressively, and check in early on family/mother’s health.',
  },
  Mars: {
    headlineTag: 'Accident Risk, Surgery/Injury & Open Conflict',
    coreBlow:
      'One of the sharpest physical and conflict-heavy transits possible. Accident proneness, cuts, burns, surgical procedures, violent arguments, property/land fights, and impulsive blunders that cause immediate damage are all strongly elevated.',
    healthAndBody:
      'High risk of physical injury, fractures, burns, blood-pressure surges, infections, or sudden surgery; zero margin for reckless driving or ignoring pain.',
    careerAndMoney:
      'Open hostility with coworkers or competitors, property/equipment damage, abrupt deal blow-ups, and costly impulsive bets.',
    relationshipsAndMind:
      'Short fuse, harsh words that cannot be taken back, and ugly confrontations with spouse, siblings, or neighbors.',
    hardActionAdvice:
      'Drive defensively, stay away from physical/mechanical hazards, refuse to pick fights or sign heated ultimatums, and get any acute symptom checked immediately.',
  },
  Mercury: {
    headlineTag: 'Costly Paperwork Blunders, Betrayal in Speech & Nervous Burnout',
    coreBlow:
      'Your judgment, contracts, and communications become liabilities. Fine-print traps, accounting errors, broken promises, legal notices, miscommunication that triggers open conflict, or betrayal by a colleague/intermediary hit directly.',
    healthAndBody:
      'Nervous exhaustion, anxiety-driven insomnia, skin/respiratory flare-ups, or cognitive fog leading to careless errors.',
    careerAndMoney:
      'Flawed contracts, costly calculation mistakes, tech/data failures, bad trade execution, or lost money from trusting verbal assurances.',
    relationshipsAndMind:
      'Sharp arguments triggered by careless speech, gossip, or misunderstandings with siblings, friends, or partners.',
    hardActionAdvice:
      'Audit every contract, invoice, and message twice; put nothing on autopilot; stop trusting verbal promises and cut speculative trading completely.',
  },
  Jupiter: {
    headlineTag: 'False Confidence Exposed, Advisor Failure & Overextension',
    coreBlow:
      'Even Jupiter does not give you a free pass in the 22nd Drekkana. Overconfidence gets punctured, trusted mentors/advisors fail to deliver, financial overextension hurts, and shortcuts taken on ethics or compliance get exposed.',
    healthAndBody:
      'Liver, blood-sugar, metabolic, weight, or arterial/cholesterol issues surface if lifestyle has been sloppy.',
    careerAndMoney:
      'Bad advice costs real money, inflated projections collapse, and legal/compliance blind spots bring expensive delays.',
    relationshipsAndMind:
      'Disillusionment with a mentor, elder, or partner; moral preachiness alienates people who would otherwise back you.',
    hardActionAdvice:
      'Stress-test every financial assumption, distrust overly optimistic projections, schedule metabolic/liver bloodwork, and verify legal counsel independently.',
  },
  Venus: {
    headlineTag: 'Relationship Strain, Financial Bleed & Comfort Disruption',
    coreBlow:
      'Partnerships, cash reserves, and personal comforts come under hard fire. Marriage or close alliances face coldness, resentment, or trust breaches; money leaks out on repairs, vehicles, or bad indulgences; reproductive/hormonal/kidney fatigue can flare.',
    healthAndBody:
      'Hormonal, kidney/urinary, blood-sugar, throat, or exhaustion issues aggravated by poor diet or overindulgence.',
    careerAndMoney:
      'Heavy cash drain on luxuries, vehicle damage/repairs, stalled client payments, or broken business partnerships.',
    relationshipsAndMind:
      'Sharp emotional disappointment, simmering marital tension, or harsh reality checks about someone you idealized.',
    hardActionAdvice:
      'Clamp down on discretionary spending, inspect vehicles and joint accounts, address relationship grievances directly instead of hiding them, and avoid new financial entanglements.',
  },
  Saturn: {
    headlineTag: 'Grinding Hardship, Chronic Health Drag & Heavy Career Blockage',
    coreBlow:
      'A slow, punishing grind that exposes every weak foundation. Expect stubborn career blockage or humiliation, delayed income, relentless fatigue, chronic orthopedic/nerve/dental flare-ups, legal drag, and heavy isolation where nobody rescues you.',
    healthAndBody:
      'Chronic exhaustion, joint/bone/spine/dental/nerve problems, slow recovery from illness, and heavy physical wear if neglected.',
    careerAndMoney:
      'Demotion pressure, thankless overload, frozen cash flow, hostile bureaucracy, and projects stalling well past deadlines.',
    relationshipsAndMind:
      'Heavy pessimism, feeling abandoned or unfairly burdened, and cold distance in family or close ties.',
    hardActionAdvice:
      'Strip down to non-negotiable essentials, maintain strict medical/physical discipline, hoard liquidity, document everything at work, and do not quit without a signed replacement.',
  },
  Rahu: {
    headlineTag: 'Blind-Siding Shock, Fraud/Deception & Reputation Hit',
    coreBlow:
      'Sudden, ugly curveballs that come out of nowhere. High vulnerability to scams, manipulation, toxic insiders, misdiagnosed medical complaints, sudden reputation/scandal risk, and catastrophic decisions made while chasing a shortcut.',
    healthAndBody:
      'Hard-to-diagnose symptoms, allergies/toxins, severe anxiety spikes, or sudden medical scares requiring a second specialist opinion.',
    careerAndMoney:
      'Fraud, broken trust with foreign/digital contacts, abrupt job or contract rupture, and severe loss from speculative gambles.',
    relationshipsAndMind:
      'Deception, obsessive suspicion, third-party interference, or impulsive relationship breaks you later regret.',
    hardActionAdvice:
      'Assume nothing at face value, ban all high-risk bets and shady shortcuts, get second opinions on medical or legal issues, and protect your digital/financial credentials.',
  },
  Ketu: {
    headlineTag: 'Abrupt Severing, Sudden Loss & Diagnostic Blind Spots',
    coreBlow:
      'Sudden detachment and surgical cuts to what you relied on. Expect abrupt exits, loss of backing, inexplicable drop in motivation, sudden surgical/medical intervention, or a stark realization that a role or alliance is already dead.',
    healthAndBody:
      'Sudden infections, unexplained aches, surgical intervention, or misread symptoms until proper imaging/testing is done.',
    careerAndMoney:
      'Sudden withdrawal of support, unexpected termination/exit of a project, or money slipping away through sheer inattention.',
    relationshipsAndMind:
      'Cold cutoff, abrupt estrangement, and intense inner isolation even when surrounded by people.',
    hardActionAdvice:
      'Do not cling to dead arrangements, get concrete diagnostic tests instead of guessing on health, audit finances closely, and avoid burning bridges out of sudden apathy.',
  },
};

const PLANET_N64_BLUNT: Record<PlanetId, BluntZoneProfile> = {
  Sun: {
    headlineTag: 'Severe Status Blow, Elder/Father Stress & Inner Pride Shattered',
    coreBlow:
      'The 64th Navamsha hits inner foundation (4th in D-9) via 8th-house upheaval. Your reputation, authority, or confidence takes an unmistakable knock; severe friction with superiors, official scrutiny, or distressing health/domestic strain involving father or elders.',
    healthAndBody:
      'Heart/blood-pressure strain, high stress load, eyesight or feverish exhaustion that forces you to stop.',
    careerAndMoney:
      'Status setback, losing backing from top leadership, or heavy unexpected expenses tied to home, taxes, or elders.',
    relationshipsAndMind:
      'Deeply wounded pride, bitter clashes with spouse or family elders, and loss of domestic warmth.',
    hardActionAdvice:
      'Drop defensiveness with authorities, prepare cash reserves for sudden obligations, and get cardiovascular/vitality checks if under strain.',
  },
  Moon: {
    headlineTag: 'Acute Emotional Crisis, Broken Peace of Mind & Family Shock',
    coreBlow:
      'Moon in the 64th Navamsha strikes straight at the heart, home, and emotional security. Expect acute anxiety, sudden grief or domestic upheaval, harsh conflict at home, sleep collapse, or urgent concern around mother and household stability.',
    healthAndBody:
      'Emotional burnout, insomnia, chest/stomach distress, low immunity, and psychosomatic fatigue.',
    careerAndMoney:
      'Distraction and emotional distress directly undercut performance; poor judgment around property, home expenses, or family money.',
    relationshipsAndMind:
      'Raw vulnerability, sharp domestic friction, feeling emotionally cornered or betrayed by someone close.',
    hardActionAdvice:
      'Postpone irrevocable personal or property decisions, lean on one blunt grounded confidant, protect sleep, and keep emergency savings untouched.',
  },
  Mars: {
    headlineTag: 'Domestic/Marital Explosion, Accident Threat & Sudden Loss',
    coreBlow:
      'Mars crossing the 64th Navamsha is a flashpoint for ugly eruptions. Domestic or marital peace can blow up overnight, vehicles/property suffer sudden damage, and physical accidents, inflammation, or emergency surgery risk climbs sharply.',
    healthAndBody:
      'Acute injury, surgical crisis, high blood pressure, inflammatory attacks, or accidents around home/vehicles.',
    careerAndMoney:
      'Property/real-estate disputes, sudden repair bills, volatile workplace fights, and financial loss from reckless aggression.',
    relationshipsAndMind:
      'Explosive arguments with spouse or family that inflict real scars if you react in anger.',
    hardActionAdvice:
      'Walk away from heated domestic fights before crossing lines, inspect home/vehicle safety, refuse speculative risks, and never ignore acute physical warning signs.',
  },
  Mercury: {
    headlineTag: 'Legal/Document Trap, Marital Miscommunication & Financial Leak',
    coreBlow:
      'Hidden flaws in contracts, property papers, or private communications blow open. Expect painful misunderstandings with your partner, financial/accounting blunders, deceptive middlemen, or sudden legal/administrative headaches.',
    healthAndBody:
      'Acute nervous strain, migraines, gut/skin flare-ups, and mental overwhelm.',
    careerAndMoney:
      'Disputed contracts, lost deals over fine-print errors, unexpected penalties, or costly miscalculations.',
    relationshipsAndMind:
      'Sarcasm, secrecy, or careless words fracture trust inside marriage and close family.',
    hardActionAdvice:
      'Verify every document with a qualified reviewer, communicate plainly in writing, avoid gossip/secrecy at home, and keep financial records airtight.',
  },
  Jupiter: {
    headlineTag: 'Humbled Expectations, Domestic/Financial Squeeze & Trust Test',
    coreBlow:
      'Jupiter here strips away comfort illusions. Financial commitments or domestic plans hit a hard wall, a trusted elder/advisor disappoints or needs serious medical/financial care, and over-leveraged promises become heavy burdens.',
    healthAndBody:
      'Metabolic, liver, cholesterol, or weight-related warning signs demanding real lifestyle change rather than excuses.',
    careerAndMoney:
      'Tightened cash flow, stalled expansion, bad loans/guarantees coming back to bite, or costly family responsibilities.',
    relationshipsAndMind:
      'Friction over values, children, or elders; disillusionment where you expected effortless loyalty.',
    hardActionAdvice:
      'Stop guaranteeing other people’s debts, trim overextended commitments immediately, check family health proactively, and rely on hard numbers over optimism.',
  },
  Venus: {
    headlineTag: 'Marital/Partnership Crisis, Comfort Loss & Heavy Expense',
    coreBlow:
      'One of the toughest transits for relationship peace and financial comfort. Deep dissatisfaction, coldness, or betrayal themes surface in marriage/partnerships; vehicle, home, or luxury expenses drain savings; hidden resentments erupt.',
    healthAndBody:
      'Hormonal, reproductive, kidney, sugar, or exhaustion issues worsened by emotional stress.',
    careerAndMoney:
      'Business partner friction, sudden cash outflow on home/vehicles, and disappointing returns from creative or luxury ventures.',
    relationshipsAndMind:
      'Severe strain in love or marriage — unspoken resentment turns into open confrontation or withdrawal.',
    hardActionAdvice:
      'Confront relationship fractures honestly without petty retaliation, lock down joint finances and unnecessary spending, and avoid impulsive romantic or financial escapism.',
  },
  Saturn: {
    headlineTag: 'Severe Karmic Pressure, Domestic Weight & Prolonged Setback',
    coreBlow:
      'Saturn in the 64th Navamsha is one of the heaviest classical affliction transits. Expect prolonged emotional heaviness, domestic/property hardship, harsh setbacks in career or reputation, chronic health flare-ups (self or elders), and crushing delays that test your endurance.',
    healthAndBody:
      'Chronic pain, bone/joint/nerve/dental setbacks, severe fatigue, or serious elder-care health pressures.',
    careerAndMoney:
      'Heavy stagnation, loss of privilege or perks, expensive property/legal obligations, and relentless uphill work for minimal recognition.',
    relationshipsAndMind:
      'Suffocating domestic tension, coldness in marriage, grief/loss themes, and deep psychological fatigue.',
    hardActionAdvice:
      'Build maximum cash and emotional buffers, refuse risky career or real-estate gambles, stay strictly on top of medical checkups for self and elders, and endure without self-sabotage.',
  },
  Rahu: {
    headlineTag: 'Severe Shock, Hidden Betrayal & Sudden Domestic Uprooting',
    coreBlow:
      'Rahu in the 64th Navamsha brings sudden, destabilizing shocks that shatter routine security. Hidden enemies, domestic betrayal, sudden relocation/uprooting, bizarre health scares, or disastrous impulsive choices made under panic or greed.',
    healthAndBody:
      'Unusual or misdiagnosed ailments, acute anxiety/panic, toxic exposure, or sudden medical disruption.',
    careerAndMoney:
      'Scams, sudden loss of shelter/contract, abrupt organizational shakeup, or heavy loss in speculative markets.',
    relationshipsAndMind:
      'Secrecy, suspicion, shocking revelations, or third-party drama destabilizing home and marriage.',
    hardActionAdvice:
      'Cut off manipulative contacts immediately, refuse every “fast money” or opaque deal, double-verify medical diagnoses, and keep living/financial arrangements rock-solid.',
  },
  Ketu: {
    headlineTag: 'Sudden Detachment, Loss of Shelter/Peace & Abrupt Endings',
    coreBlow:
      'Ketu in the 64th Navamsha cuts away emotional and domestic crutches without warning. Expect sudden separation, property/home disruption, unexplained health or surgical episodes, and a stark sense of isolation or disillusionment.',
    healthAndBody:
      'Sudden infections, surgical or diagnostic surprises, low vitality, and neglected symptoms surfacing abruptly.',
    careerAndMoney:
      'Abrupt end of a role, lease, or backing; careless neglect of money or property causes real loss.',
    relationshipsAndMind:
      'Sudden emotional cutoff from spouse or family, feeling alienated even inside your own home.',
    hardActionAdvice:
      'Inspect property/leases/finances before neglect costs you, insist on thorough medical diagnostics, and do not sever vital family bonds in a moment of cold detachment.',
  },
};

const SLOW_MOVING_PLANETS = new Set<PlanetId>(['Saturn', 'Jupiter', 'Rahu', 'Ketu']);

const D9_EXALTATION_SIGN: Record<PlanetId, number> = {
  Sun: 0, // Aries
  Moon: 1, // Taurus
  Mars: 9, // Capricorn
  Mercury: 5, // Virgo
  Jupiter: 3, // Cancer
  Venus: 11, // Pisces
  Saturn: 6, // Libra
  Rahu: 1, // Taurus
  Ketu: 7, // Scorpio
};

const D9_DEBILITATION_SIGN: Record<PlanetId, number> = {
  Sun: 6, // Libra
  Moon: 7, // Scorpio
  Mars: 3, // Cancer
  Mercury: 11, // Pisces
  Jupiter: 9, // Capricorn
  Venus: 5, // Virgo
  Saturn: 0, // Aries
  Rahu: 7, // Scorpio
  Ketu: 1, // Taurus
};

const D9_OWN_SIGNS: Record<PlanetId, number[]> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
  Rahu: [10],
  Ketu: [7],
};

function getD9Dignity(
  planet: PlanetId,
  navamshaSignIndex?: number,
): DashaLordBhagyodayaMeta['d9Dignity'] {
  if (navamshaSignIndex === undefined) return 'Neutral';
  if (D9_EXALTATION_SIGN[planet] === navamshaSignIndex) return 'Exalted';
  if (D9_DEBILITATION_SIGN[planet] === navamshaSignIndex) return 'Debilitated';
  if (D9_OWN_SIGNS[planet].includes(navamshaSignIndex)) return 'Own Sign';
  return 'Neutral';
}

function isNatalMoonWaxing(natalById: Map<PlanetId, PlanetPosition>): boolean | undefined {
  const moon = natalById.get('Moon');
  const sun = natalById.get('Sun');
  if (!moon || !sun) return undefined;
  const diff = normalizeDegrees(moon.longitude - sun.longitude);
  return diff < 180;
}

function classifyFunctionalRoleFor73rd(
  planet: PlanetId,
  natalPos?: PlanetPosition,
): DashaLordBhagyodayaMeta['functionalRole'] {
  if (!natalPos) return 'Mixed / Neutral';
  const houses = natalPos.lordsHouses;
  if (houses.length === 0) {
    // Nodes (Rahu/Ketu) act unconventionally; check if sitting in 6/8/12 dusthana
    return [6, 8, 12].includes(natalPos.wholeSignHouse)
      ? 'Functional Malefic (6/8/12)'
      : 'Mixed / Neutral';
  }
  const hasKendra = houses.some((h) => [4, 7, 10].includes(h));
  const hasTrikona = houses.some((h) => [5, 9].includes(h));
  const hasLagna = houses.includes(1);
  const hasDusthana = houses.some((h) => [6, 8, 12].includes(h));

  // Classical BPHS Yogakaraka: simultaneously owns a Kendra (4,7,10) and Trikona (5,9)
  if (hasKendra && hasTrikona) return 'Yogakaraka';
  // Pure Lagna lord or pure Trikona lord without 6/8/12 taint -> Functional Benefic
  if ((hasLagna || hasTrikona) && !hasDusthana) return 'Functional Benefic';
  // Functional malefic: rules 6th, 8th, or 12th (unless Lagna lord itself)
  if (hasDusthana && !hasLagna) return 'Functional Malefic (6/8/12)';
  // Non-dusthana Kendra lord of natural benefic or Lagna lord with secondary 6/8
  if (hasLagna || (hasKendra && !NATURAL_MALEFICS.has(planet))) return 'Functional Benefic';
  return 'Mixed / Neutral';
}

function isSevenPlanet(planet: PlanetId): planet is SevenPlanetId {
  return planet !== 'Rahu' && planet !== 'Ketu';
}

function evaluate73rdBhagyodayaMeta(params: {
  planet: PlanetId;
  zone: SensitiveDivisionalPoint;
  natalPos?: PlanetPosition;
  natalById: Map<PlanetId, PlanetPosition>;
  ashtakavarga?: AshtakavargaResult;
}): DashaLordBhagyodayaMeta {
  const { planet, zone, natalPos, natalById, ashtakavarga } = params;
  const functionalRole = classifyFunctionalRoleFor73rd(planet, natalPos);
  const d9Dignity = getD9Dignity(planet, natalPos?.navamshaSignIndex);
  const isDebilitatedInD1OrD9 =
    natalPos?.dignity === 'Debilitated' || d9Dignity === 'Debilitated';
  const isWaxingMoon = planet === 'Moon' ? isNatalMoonWaxing(natalById) : undefined;
  const transitSpeedTier: DashaLordBhagyodayaMeta['transitSpeedTier'] = SLOW_MOVING_PLANETS.has(
    planet,
  )
    ? 'Slow Sustained Phase'
    : 'Fast Precision Date-Trigger';

  let bavBindus: number | null = null;
  let savBindus: number | null = null;
  let ashtakavargaSupport: DashaLordBhagyodayaMeta['ashtakavargaSupport'] = 'Not Provided';

  if (ashtakavarga) {
    const signIdx = zone.zodiacSignIndex;
    savBindus = ashtakavarga.sarva.signs[signIdx] ?? null;
    if (isSevenPlanet(planet)) {
      bavBindus = ashtakavarga.bhinna[planet]?.signs[signIdx] ?? null;
    } else if (isSevenPlanet(zone.rashiLord)) {
      // Rahu/Ketu have no classical 7-planet BAV; use 9th-sign SAV and note dispositor BAV cleanly via null BAV
      bavBindus = null;
    }

    if (bavBindus !== null && savBindus !== null) {
      if (bavBindus >= 4 && savBindus >= 28) {
        ashtakavargaSupport = 'Amplified (Strong BAV & SAV)';
      } else if (bavBindus <= 3 || savBindus < 25) {
        ashtakavargaSupport = 'Muted / Heavy Effort (Low Bindus)';
      } else {
        ashtakavargaSupport = 'Moderate Support';
      }
    } else if (savBindus !== null) {
      if (savBindus >= 30) ashtakavargaSupport = 'Amplified (Strong BAV & SAV)';
      else if (savBindus < 25) ashtakavargaSupport = 'Muted / Heavy Effort (Low Bindus)';
      else ashtakavargaSupport = 'Moderate Support';
    }
  }

  return {
    functionalRole,
    d9Dignity,
    isDebilitatedInD1OrD9,
    ...(isWaxingMoon !== undefined ? { isWaxingMoon } : {}),
    transitSpeedTier,
    bavBindus,
    savBindus,
    ashtakavargaSupport,
  };
}

function is73rdDisruptive(meta: DashaLordBhagyodayaMeta): boolean {
  return meta.functionalRole === 'Functional Malefic (6/8/12)' || meta.isDebilitatedInD1OrD9;
}

function get73rdBhagyodayaProfile(
  planet: PlanetId,
  isDisruptive: boolean,
  isWaxingMoon?: boolean,
): BluntZoneProfile {
  const cleanMap: Record<PlanetId, BluntZoneProfile> = {
    Jupiter: {
      headlineTag: 'Bhagyodaya Breakthrough — Career Elevation, Financial Windfall & Key Mentorship',
      coreBlow:
        'Jupiter transiting your 73rd Navamsha during its own Dasha is a premier Bhagyodaya (rise of fortune) trigger. Expect effortless breakthroughs, career elevation, financial windfalls, meeting a pivotal mentor, or auspicious family and spiritual milestones as your 9th house of fortune and D-9 destiny core align simultaneously.',
      healthAndBody:
        'Strong vitality, recovery, and lifted morale — simply guard against overindulgence during celebratory expansion.',
      careerAndMoney:
        'Career elevation, financial windfalls, high-level mentor backing, legal/advisory wins, or profitable overseas expansion.',
      relationshipsAndMind:
        'Auspicious family or spiritual events, warm alignment with mentors/elders, and deep confidence in your direction.',
      hardActionAdvice:
        'Move decisively on the biggest opportunity in front of you — do not play small or hesitate while a rare 12-year Bhagyodaya window is open.',
    },
    Venus: {
      headlineTag: 'Bhagyodaya Breakthrough — Effortless Elevation, Financial Windfall & Auspicious Milestones',
      coreBlow:
        'Venus transiting your 73rd Navamsha during its own Dasha triggers clean Bhagyodaya (rise of fortune): effortless breakthroughs, career elevation, financial windfalls, high-value alliances, meeting a supportive patron/mentor, or auspicious family, marriage, and spiritual celebrations.',
      healthAndBody:
        'Physical ease, refreshed stamina, and noticeable lift in day-to-day comfort and recovery.',
      careerAndMoney:
        'Financial windfalls, lucrative contracts or partnerships, career elevation, and strong backing from influential allies.',
      relationshipsAndMind:
        'Auspicious family/relationship milestones, harmony with partners and elders, and clear creative or spiritual fulfillment.',
      hardActionAdvice:
        'Lock in concrete terms while goodwill and luck are peaking — turn fortunate openings into durable assets rather than temporary luxury.',
    },
    Mercury: {
      headlineTag: 'Bhagyodaya Clarity — Smart Decisions Paying Off, Deal Wins & Academic Milestones',
      coreBlow:
        'Mercury transiting your 73rd Navamsha during its own Dasha acts as a sharp Bhagyodaya trigger: smart decisions pay off quickly, negotiations close in your favor, academic/publishing or credential milestones land cleanly, and mental clarity cuts straight through earlier confusion.',
      healthAndBody:
        'Sharp nervous vitality and clear mental focus — keep sleep steady during busy negotiations or travel.',
      careerAndMoney:
        'Successful negotiations, signed contracts, exam/publishing breakthroughs, strategic promotions, or profitable intellectual/commercial wins.',
      relationshipsAndMind:
        'Strong mental clarity, productive dialogue with mentors and partners, and resolution of lingering misunderstandings.',
      hardActionAdvice:
        'Sign the agreement, publish, submit the application, or finalize the deal while precision timing is working for you.',
    },
    Moon:
      isWaxingMoon === false
        ? {
            headlineTag: 'Waning-Moon Bhagyodaya — Situational Shift & Emotional Relief After Restlessness',
            coreBlow:
              'Moon (natal Krishna Paksha / Waning) transiting your 73rd Navamsha during its own Dasha still triggers Bhagyodaya and situational relief, though emotional restlessness or hesitation initially slows your trust in the opening. Once you act cleanly, smart decisions pay off and supportive people step in.',
            healthAndBody:
              'Gradual relief from mental fatigue and sleep strain once you stop second-guessing the shift.',
            careerAndMoney:
              'Timely support from allies, smart practical adjustments paying off, and constructive short-range deals or travel.',
            relationshipsAndMind:
              'Emotional relief after recent tension; supportive people step in, though sensitive moods still need candid boundaries.',
            hardActionAdvice:
              'Do not let waning-Moon self-doubt talk you out of a real opening — take the practical step immediately.',
          }
        : {
            headlineTag: 'Waxing-Moon Bhagyodaya — Emotional Relief, Smart Decisions & Strong Mental Clarity',
            coreBlow:
              'Waxing Moon transiting your 73rd Navamsha during its own Dasha delivers clear Bhagyodaya: smart decisions pay off, negotiations and academic/publishing milestones click into place, and a noticeable wave of emotional relief, mental clarity, and timely human support arrives.',
            healthAndBody:
              'Noticeable relief from stress, calmer sleep, and restored emotional and physical equilibrium.',
            careerAndMoney:
              'Smart decisions paying off, favorable negotiations, public/client support, and timely career or educational progress.',
            relationshipsAndMind:
              'Strong mental clarity, genuine emotional relief, and supportive people or elders stepping in when needed.',
            hardActionAdvice:
              'Trust your clear judgment here and accept timely help from allies without overcomplicating the path.',
          },
    Sun: {
      headlineTag: 'Bhagyodaya Elevation — Authority Recognition, Promotion & Leadership Rise',
      coreBlow:
        'Sun transiting your 73rd Navamsha during its own Dasha is an authoritative Bhagyodaya trigger: expect direct recognition from authorities, promotions, visible leadership roles, official approvals, or significant developments involving your father or senior institutional figures.',
      healthAndBody:
        'Strong vitality, executive confidence, and physical drive — pace blood pressure if taking on heavier command.',
      careerAndMoney:
        'Promotions, leadership mandates, government/institutional recognition, and clear elevation in status and authority.',
      relationshipsAndMind:
        'Important developments involving father, senior mentors, or institutional patrons; pride feels earned when paired with accountability.',
      hardActionAdvice:
        'Step visibly into leadership and claim the recognition you have earned, while keeping ego disciplined so authority figures stay firmly behind you.',
    },
    Saturn: {
      headlineTag: 'Durable Bhagyodaya — Earned Rise in Status, Heavy Responsibility & Long-Term Gains',
      coreBlow:
        'Saturn transiting your 73rd Navamsha during its own Dasha brings a delayed but rock-solid Bhagyodaya: a durable rise in status, heavy new responsibilities that cement your authority, structured long-term financial gains, or a strategic work-related relocation that pays off over years.',
      healthAndBody:
        'Steadier endurance than harsh Saturn transits, though heavier workload demands strict discipline around sleep, joints, and recovery.',
      careerAndMoney:
        'Delayed but durable promotion or authority rise, heavy executive responsibility, structured long-term gains, or career-advancing relocation.',
      relationshipsAndMind:
        'Sober respect from elders, institutions, and peers; relationships strengthen around dependability rather than empty charm.',
      hardActionAdvice:
        'Accept the heavier responsibility without complaining — Saturn builds your most permanent career and status foundation right here.',
    },
    Mars: {
      headlineTag: 'Bold Bhagyodaya — Decisive Trajectory Shift, Competitive/Legal Wins & Rapid Travel',
      coreBlow:
        'Mars transiting your 73rd Navamsha during its own Dasha triggers Bhagyodaya through action, not waiting: decisive, bold moves shift your trajectory rapidly — expect rapid travel, winning competitive or legal matters, and breaking ceilings, though blunt friction with elders or mentors is very possible if you push too aggressively.',
      healthAndBody:
        'High physical energy and drive — channel it cleanly to avoid rush injuries, blood-pressure spikes, or travel carelessness.',
      careerAndMoney:
        'Winning competitive or legal disputes, bold career leap, rapid travel/relocation, and decisive financial advancement.',
      relationshipsAndMind:
        'Strong conviction and courage, with real potential for sharp friction with father, bosses, or traditional mentors over how fast you move.',
      hardActionAdvice:
        'Make the bold, decisive move and press your competitive advantage, but avoid burning bridges with elders or mentors unnecessarily.',
    },
    Rahu: {
      headlineTag: 'Unconventional Bhagyodaya — Sudden Foreign Opportunities & Sharp Paradigm Shift',
      coreBlow:
        'Rahu transiting your 73rd Navamsha during its own Dasha unleashes unconventional Bhagyodaya: sudden foreign opportunities, out-of-the-box career breaks, unexpected lucky turns, or a sharp paradigm shift in your beliefs, career path, or spiritual direction that catapults you out of conventional limits.',
      healthAndBody:
        'Restless high-voltage energy — guard against travel fatigue and mental overstimulation during sudden leaps.',
      careerAndMoney:
        'Sudden foreign/overseas opportunities, unconventional luck, disruptive tech/global breaks, and rapid non-traditional advancement.',
      relationshipsAndMind:
        'Sharp paradigm shift in worldview, mentors, or life philosophy — traditional voices may resist your unconventional turn.',
      hardActionAdvice:
        'Seize the unconventional or foreign opening cleanly, while verifying contracts and legal compliance so sudden luck turns into permanent gain.',
    },
    Ketu: {
      headlineTag: 'Unconventional Bhagyodaya — Sharp Paradigm Shift, Foreign/Niche Break & Spiritual Elevation',
      coreBlow:
        'Ketu transiting your 73rd Navamsha during its own Dasha triggers unconventional Bhagyodaya: sudden foreign, research, or specialized opportunities and a sharp paradigm shift in beliefs, career path, or spiritual direction that frees you from dead-end chasing.',
      healthAndBody:
        'Heightened intuition and inner detachment — keep grounded physical routines during intense inward shifts or travel.',
      careerAndMoney:
        'Unconventional luck in niche mastery, research, foreign/remote roles, or a decisive break into an authentic independent track.',
      relationshipsAndMind:
        'Deep paradigm shift in beliefs and spiritual direction; sudden clarity about which mentors and paths truly belong to you.',
      hardActionAdvice:
        'Follow the unmistakable inner redirection and specialized opportunity without recklessly neglecting practical finances.',
    },
  };

  if (!isDisruptive) {
    return cleanMap[planet];
  }

  // Functional malefic (6th/8th/12th lord) or Debilitated in D1/D9:
  // STILL brings Bhagyodaya/fortune, BUT bluntly *through disruption* (sudden job change, unexpected move, or father/mentor friction).
  const base = cleanMap[planet];
  return {
    headlineTag: `Disruptive Bhagyodaya — Fortune Unlocked Through Shakeup (${planet})`,
    coreBlow: `${base.coreBlow} HOWEVER — do not expect a smooth, painless handout: because ${planet} carries 6th/8th/12th functional malefic weight or D1/D9 debilitation in your chart, this Bhagyodaya arrives through disruption — typically a sudden job change, an unexpected relocation, or sharp health/ideological friction with a father figure or mentor that forces the breakthrough open.`,
    healthAndBody: `${base.healthAndBody} Watch for stress-driven flare-ups or health concerns around a father figure or elder during the transition.`,
    careerAndMoney: `Breakthrough comes via disruption: ${base.careerAndMoney} Expect an abrupt job switch, forced restructuring, or unexpected move to be the exact doorway to the upgrade.`,
    relationshipsAndMind: `Expect blunt ideological or authority friction with a father figure, boss, or mentor before the new alignment settles in.`,
    hardActionAdvice: `Do not cling to the old setup when the shakeup hits — treat the sudden job change, move, or mentor clash as the catalyst unlocking your next level, while keeping cash and compliance airtight.`,
  };
}

const PLANET_N55_PROFILES: Record<PlanetId, BluntZoneProfile> = {
  Jupiter: {
    headlineTag: 'Mirror-Point Breakthrough — Marriage, Major Partnership & Public Recognition',
    coreBlow:
      'Jupiter transiting your 55th Navamsha (+180°, double-7th opposition in D-1 and D-9) is a high-probability trigger for marriage, signing major business partnerships, key client breakthroughs, or prominent public recognition.',
    healthAndBody:
      'Generally protective for vitality; watch only against overindulgence, weight/liver sluggishness, or overcommitting your schedule.',
    careerAndMoney:
      'Signing major business partnerships, landing flagship clients, legal/advisory wins, and visible public or institutional recognition.',
    relationshipsAndMind:
      'Prime trigger for marriage, formal commitment, or harmonizing a key partnership through shared growth and mutual respect.',
    hardActionAdvice:
      'Move forward on high-value alliances, client pitches, or commitment milestones — verify contract deliverables clearly so goodwill lasts.',
  },
  Venus: {
    headlineTag: 'Mirror-Point Alliance — Marriage, Client Magnetism & Partnership Deal',
    coreBlow:
      'Venus transiting your 55th Navamsha (+180°, 7th sign in both D-1 and D-9) acts as a high-probability trigger for marriage, signing major business or creative partnerships, client breakthroughs, and visible public popularity.',
    healthAndBody:
      'Good baseline vitality; pace late nights, sugar/hormonal balance, and social exhaustion.',
    careerAndMoney:
      'Lucrative partnership agreements, client breakthroughs, public goodwill, and profitable commercial or brand visibility.',
    relationshipsAndMind:
      'Strong romantic magnetism, marriage or engagement milestones, and warm reciprocity with spouse and allies.',
    hardActionAdvice:
      'Lock in partnership agreements and public launches cleanly; avoid mistaking surface charm for long-term financial reliability.',
  },
  Saturn: {
    headlineTag: 'Mirror & Maraka Test — Heavy Partnership Obligations & Vitality Strain',
    coreBlow:
      'Saturn in your 55th Navamsha (+180°, double-7th Maraka axis) delivers heavy testing of relationships and business alliances: expect delays, cold formality, added obligations toward a spouse or partner, and physical fatigue or chronic health flare-ups — especially if running a Maraka Dasha.',
    healthAndBody:
      'Physical fatigue, joint/nerve/chronic health flare-ups, or low stamina — take vitality seriously if your active Dasha carries 2nd/7th Maraka weight.',
    careerAndMoney:
      'Heavy testing of business alliances, delayed contract approvals, strict legal/compliance clauses, and added duty toward partners or clients.',
    relationshipsAndMind:
      'Relationship strain from heavy obligations, emotional distance, or unavoidable caregiving/responsibility toward a spouse or partner.',
    hardActionAdvice:
      'Do not walk away out of exhaustion, nor sign one-sided contracts; honor genuine duties calmly, tighten legal terms, and protect sleep and medical care.',
  },
  Mars: {
    headlineTag: 'Double-7th Flashpoint — Open Confrontation, Legal Friction & Acute Heat',
    coreBlow:
      'Mars in your 55th Navamsha (+180°, double-7th opposition) sparks open confrontation, ego clashes with partners or superiors, competitive or legal friction, and physical vulnerability to acute inflammation, fever, or blood-pressure spikes.',
    healthAndBody:
      'Acute inflammation, fever, migraines, blood-pressure spikes, or rush injuries driven by high-adrenaline conflict.',
    careerAndMoney:
      'Sharp legal/contract disputes, aggressive competitors, ego clashes with business partners or superiors, and combative negotiations.',
    relationshipsAndMind:
      'Direct confrontation and sharp tempers with spouse or close partners; unspoken resentment explodes into the open.',
    hardActionAdvice:
      'Channel drive into disciplined negotiation rather than personal attacks; document disputes in writing and cool down physical heat or fever promptly.',
  },
  Sun: {
    headlineTag: 'Mirror-Point Ego Clash — Confrontation with Partners/Superiors & Vitality Heat',
    coreBlow:
      'Sun crossing your 55th Navamsha (+180°, double-7th opposition) triggers open confrontation, ego clashes with partners or superiors, competitive or legal friction, and acute physical heat, inflammation, or fever if you overexert.',
    healthAndBody:
      'Acute fever, inflammation, eye/headache strain, or cardiovascular stress from relentless ego battles.',
    careerAndMoney:
      'Public visibility mixed with power struggles — ego clashes with bosses, clients, or partners over authority and credit.',
    relationshipsAndMind:
      'Pride blocks reciprocity; partner pushes back hard if you dictate terms instead of negotiating as equals.',
    hardActionAdvice:
      'Share credit cleanly and negotiate from facts rather than pride; avoid escalating legal or marital friction over wounded ego.',
  },
  Rahu: {
    headlineTag: 'Unconventional Mirror Shift — Sudden Alliances, Foreign Deals or Abrupt Breakup',
    coreBlow:
      'Rahu transiting your 55th Navamsha (+180°, double-7th axis) triggers sudden, unconventional alliances or abrupt breakups, foreign business dealings, and intense illusion or suspicion inside close relationships.',
    healthAndBody:
      'Restless nervous energy, erratic routines, or stress-linked vitality dips around public/relationship drama.',
    careerAndMoney:
      'Sudden foreign business dealings, unconventional joint ventures, or rapid viral visibility — alongside real risk of deceptive partner promises.',
    relationshipsAndMind:
      'Magnetic but destabilizing relationship turns: sudden unconventional attractions, illusions about a partner, or abrupt breakups if trust was hollow.',
    hardActionAdvice:
      'Run strict background checks on every foreign or sudden partnership, keep contracts airtight, and verify facts instead of chasing glamorous illusions.',
  },
  Ketu: {
    headlineTag: 'Mirror-Point Detachment — Abrupt Breakup, Partnership Cutoff or Foreign Deal',
    coreBlow:
      'Ketu transiting your 55th Navamsha (+180°, double-7th axis) brings sudden detachment in close relationships, abrupt breakups of hollow alliances, or unconventional foreign/niche business dealings where old expectations dissolve.',
    healthAndBody:
      'Low baseline stamina or subtle vitality dips when you ignore bodily signals during emotional withdrawal.',
    careerAndMoney:
      'Sudden exit from a stale partnership or client tie; quiet foreign, remote, or specialized contractual dealings replace conventional alliances.',
    relationshipsAndMind:
      'Stark detachment or emotional distance with spouse/partners — illusions drop away abruptly, testing whether genuine bond remains.',
    hardActionAdvice:
      'Do not ghost key partners without honest communication; wind down truly dead contracts cleanly while avoiding impulsive cutoffs in committed bonds.',
  },
  Mercury: {
    headlineTag: 'Mirror-Point Negotiation — Contracts, Public Visibility & Reciprocity Check',
    coreBlow:
      'Mercury crossing your 55th Navamsha (+180°, double-7th opposition) puts contracts, partnership terms, public communications, and mental reciprocity directly under the spotlight for a crisp short-range window.',
    healthAndBody:
      'Mental overactivity or nervous tension if juggling contentious negotiations; light vitality impact otherwise.',
    careerAndMoney:
      'Active contract negotiations, client proposals, media/public visibility, and commercial partnership terms coming up for decision.',
    relationshipsAndMind:
      'Direct conversations with spouse or partners clear the air — or expose double-talk if communication turns overly sharp.',
    hardActionAdvice:
      'Read every line of partnership contracts carefully and communicate terms plainly while this short negotiation window is live.',
  },
  Moon: {
    headlineTag: 'Mirror-Point Reciprocity — Public Reaction & Emotional Mirroring',
    coreBlow:
      'Moon crossing your 55th Navamsha (+180°, double-7th opposition) acts as a brief 1–2 day emotional mirror, heightening public responsiveness, partner mood sensitivity, and immediate feedback on how others react to you.',
    healthAndBody:
      'Brief fluctuation in hydration, sleep, or emotional stamina.',
    careerAndMoney:
      'Quick pulse-check on client sentiment, public reception, or short-range partner agreements.',
    relationshipsAndMind:
      'Heightened emotional reciprocity — you immediately feel how close partners and the public are reacting to you.',
    hardActionAdvice:
      'Listen to the immediate emotional feedback from partners without overreacting to passing mood swings.',
  },
};

const PLANET_N88_PROFILES: Record<PlanetId, BluntZoneProfile> = {
  Saturn: {
    headlineTag: 'Vainashika Breaking Point — Workplace Politics, Lost Support & Heavy Mental Pressure',
    coreBlow:
      'Saturn transiting your 88th Navamsha (+290°, 4th pada of the 22nd Vainashika Nakshatra, hitting D-9 4th house of Sukha and D-1 10th/11th) is a classic breaking-point transit: expect sudden workplace politics, loss of a key support system, property or vehicle headaches, and intense mental pressure.',
    healthAndBody:
      'Deep exhaustion, disrupted sleep, chest/back tightness, or stress-triggered chronic flare-ups from relentless pressure.',
    careerAndMoney:
      'Sudden workplace politics, loss of an influential backer or key support system, stalled gains, and expensive property or vehicle repairs.',
    relationshipsAndMind:
      'Severe strain on inner peace (D-9 4th house) — domestic heaviness, feeling unsupported, and carrying crushing mental weight alone.',
    hardActionAdvice:
      'Do not rely on informal promises at work; document everything, inspect property/vehicle liabilities early, protect sleep ruthlessly, and keep strong cash reserves.',
  },
  Rahu: {
    headlineTag: 'Vainashika Shockwave — Sudden Workplace Politics, Uprooted Support & Mental Storm',
    coreBlow:
      'Rahu transiting your 88th Navamsha (+290°, Vainashika Peak striking D-9 4th house of Sukha and D-1 10th/11th) triggers a classic breaking-point storm: sudden workplace politics, abrupt loss of a key support system, property/vehicle headaches, and intense mental unrest.',
    healthAndBody:
      'Acute anxiety, restless sleep, nervous overstimulation, and stress-driven physical fatigue.',
    careerAndMoney:
      'Underhanded office politics, reputational rumors, sudden restructuring that strips away familiar support, and unexpected home/vehicle expenses.',
    relationshipsAndMind:
      'Inner peace and domestic calm feel hijacked by suspicion, noise, or sudden instability at home.',
    hardActionAdvice:
      'Stay out of office cliques and rumors, refuse panicked career gambles, secure property/vehicle paperwork, and ground daily routines strictly.',
  },
  Mars: {
    headlineTag: 'Vainashika Severance — Heated Disputes, Abrupt Resignation/Transfer & Injury Risk',
    coreBlow:
      'Mars transiting your 88th Navamsha (+290°, Vainashika Peak striking D-9 4th house and D-1 10th/11th) triggers abrupt severances, heated disputes at home or work, sudden resignation or transfer, and elevated risk of minor accidents or physical injuries.',
    healthAndBody:
      'Minor accidents, cuts, burns, vehicle scrapes, inflammatory spikes, or acute stress headaches — slow down physically.',
    careerAndMoney:
      'Heated clash with management leading to sudden resignation, abrupt transfer, or broken professional tie; rushed property/vehicle disputes.',
    relationshipsAndMind:
      'Volatile domestic arguments that shred household peace in minutes if anger goes unchecked.',
    hardActionAdvice:
      'Do not quit in rage without a secured landing, drive and handle tools carefully, and de-escalate heated home/work fights before permanent severances occur.',
  },
  Ketu: {
    headlineTag: 'Vainashika Cutoff — Abrupt Severance, Sudden Exit & Domestic Unrest',
    coreBlow:
      'Ketu transiting your 88th Navamsha (+290°, Vainashika Peak hitting D-9 4th house and D-1 10th/11th) cuts ties sharply: expect abrupt severances, sudden resignation or transfer, heated or cold disputes at home or work, and risk of careless minor accidents or injuries.',
    healthAndBody:
      'Careless minor injuries, neglected aches flaring up, restless sleep, and low physical grounding.',
    careerAndMoney:
      'Sudden detachment from a role, abrupt resignation/transfer, or quiet termination of a long-standing network or income channel.',
    relationshipsAndMind:
      'Sharp alienation at home or sudden cutoff with colleagues/family when patience snaps.',
    hardActionAdvice:
      'Pause before burning bridges permanently, inspect home/vehicle maintenance so neglect does not cause accidents, and separate genuine intuition from burnout.',
  },
  Jupiter: {
    headlineTag: 'Vainashika Protective Buffer — Exposed Flaws & Necessary Course Correction',
    coreBlow:
      'Unlike malefics, Jupiter in your 88th Navamsha (+290°, Vainashika Peak) acts as a protective buffer rather than a destroyer: it exposes hidden flaws in your career, reputation, or home life so you can fix them, bringing a sobering but necessary course correction.',
    healthAndBody:
      'Manageable stress alert — highlights neglected sleep, weight, or lifestyle habits before they become serious.',
    careerAndMoney:
      'Exposes structural cracks in a role, business model, or property plan early enough for a sobering, protective course correction rather than ruin.',
    relationshipsAndMind:
      'Honest, humbling domestic or mentor conversations clear away denial and restore firmer emotional footing.',
    hardActionAdvice:
      'Welcome the uncomfortable truth Jupiter reveals here — fix the exposed flaw in work or home life immediately instead of brushing it under the rug.',
  },
  Sun: {
    headlineTag: 'Vainashika Date-Trigger — Short-Term Friction, Bad News & Ego Strain (2–5 Days)',
    coreBlow:
      'Sun as a fast mover crossing your 88th Navamsha (+290°, Vainashika Peak) creates a sharp 2–5 day spike of miscommunication, unwelcome news, authority friction, or emotional unrest — often acting as the exact date-trigger when a slow malefic is already pressuring the chart.',
    healthAndBody:
      'Brief 2–5 day spike in headaches, disturbed sleep, or stress heat.',
    careerAndMoney:
      'Sharp short-term friction with bosses, sudden critical feedback, or a brief reputational/administrative snag.',
    relationshipsAndMind:
      'Short fuse at home and bruised peace of mind over blunt criticism or unwelcome news.',
    hardActionAdvice:
      'Treat this 2–5 day window as a strict cool-off period: double-check outgoing emails, avoid confronting authorities impulsively, and delay major announcements.',
  },
  Mercury: {
    headlineTag: 'Vainashika Date-Trigger — Short-Term Miscommunication & Bad News Spike (2–5 Days)',
    coreBlow:
      'Mercury as a fast mover crossing your 88th Navamsha (+290°, Vainashika Peak) triggers a crisp 2–5 day spike of miscommunication, bad news, administrative errors, or mental friction — frequently firing as the exact date-trigger when a slow malefic is already active.',
    healthAndBody:
      'Brief nervous restlessness, mental overload, or poor sleep over annoying news.',
    careerAndMoney:
      'Misread messages, clerical/tech glitches, awkward client or manager exchanges, and short-lived operational snags.',
    relationshipsAndMind:
      'Sharp misunderstandings at home or work where tone gets misread instantly.',
    hardActionAdvice:
      'Verify every message, attachment, and travel/meeting detail during this 2–5 day spike; do not react angrily to initial bad news before verifying facts.',
  },
  Venus: {
    headlineTag: 'Vainashika Date-Trigger — Short-Term Domestic/Emotional Friction Spike (2–5 Days)',
    coreBlow:
      'Venus as a fast mover crossing your 88th Navamsha (+290°, Vainashika Peak) brings a brief 2–5 day spike of emotional friction, domestic irritation, disappointing news, or minor comfort/vehicle annoyance — often serving as the exact date-trigger under heavier slow-planet pressure.',
    healthAndBody:
      'Mild stress fatigue, disrupted rest, or comfort-eating/tension spikes for a few days.',
    careerAndMoney:
      'Minor workplace friction, delayed pleasantries or approvals, or unexpected small outlays on home/vehicle.',
    relationshipsAndMind:
      'Short-lived emotional friction, hurt feelings, or domestic tension lasting 2–5 days.',
    hardActionAdvice:
      'Keep relationship and spending reactions measured for a few days; avoid escalating minor domestic irritations into lasting grudges.',
  },
  Moon: {
    headlineTag: 'Vainashika Flash Spike — Acute Mental Unrest & Sleep Disturbance',
    coreBlow:
      'Moon crossing your 88th Navamsha (+290°, Vainashika Peak) creates a brief but sharp spike of mental unrest, miscommunication, bad news, or emotional vulnerability — often acting as the exact hourly/daily date-trigger when slow malefics are already pressuring your chart.',
    healthAndBody:
      'Brief disturbed sleep, nervous tension, and emotional exhaustion.',
    careerAndMoney:
      'Sudden frustrating news or awkward workplace exchanges that rattle focus temporarily.',
    relationshipsAndMind:
      'Direct hit to inner calm (D-9 4th house) — heightened emotional sensitivity and domestic friction.',
    hardActionAdvice:
      'Protect sleep and avoid making irrevocable decisions or firing off emotional messages while this brief Vainashika spike passes.',
  },
};

const PLANET_N108_PROFILES: Record<PlanetId, BluntZoneProfile> = {
  Jupiter: {
    headlineTag: 'Constructive Karmic Closure — Purposeful Investment, Foreign Opening & Spiritual Clarity',
    coreBlow:
      'Jupiter transiting your 108th Navamsha (+356°40′, D-9 12th house of Vyaya right before a fresh cycle) turns closure constructive: expect purposeful expenditure (investing in property, travel, charity, or education), genuine foreign opportunities, and deep spiritual clarity and peaceful closure.',
    healthAndBody:
      'Restorative when paired with rest or retreat; watch only against travel fatigue or overstretching stamina.',
    careerAndMoney:
      'Constructive capital outlay (property, education, travel, or charity), foreign or overseas opportunities, and dignified wrap-up of an old chapter before a new cycle.',
    relationshipsAndMind:
      'Deep spiritual clarity, forgiving closure on old chapters, and calm inner readiness for the new cycle ahead.',
    hardActionAdvice:
      'Direct money deliberately toward durable assets, learning, travel, or meaningful giving rather than letting funds leak aimlessly.',
  },
  Saturn: {
    headlineTag: 'Heavy Karmic Closure — Unavoidable Expenses, Isolation & Exhausting Exit',
    coreBlow:
      'Saturn transiting your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) delivers heavy, unavoidable expenses, periods of isolation, sleep disturbances, and the slow, exhausting closure of a long-term job, project, or residence right before a fresh start.',
    healthAndBody:
      'Sleep disturbances, deep fatigue, foot/joint/chronic weariness, and emotional heaviness from prolonged closure.',
    careerAndMoney:
      'Heavy unavoidable expenses, winding down a long-term job, project, or residence, and zero tolerance for financial waste before the new cycle resets.',
    relationshipsAndMind:
      'Sense of isolation, quiet grief over ending an era, and strong need to let go of what has run its course.',
    hardActionAdvice:
      'Ring-fence cash for unavoidable closing costs, prioritize disciplined sleep hygiene, and finish winding down the exhausted role or lease cleanly so your next cycle starts unburdened.',
  },
  Rahu: {
    headlineTag: 'Sudden Karmic Exit — Foreign Relocation, Hidden Losses & Intense Spiritual Pull',
    coreBlow:
      'Rahu transiting your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) triggers sudden foreign travel or relocation, risk of hidden losses or opaque outflows, detachment from old ambitions, and intense spiritual, psychological, or occult experiences.',
    healthAndBody:
      'Erratic sleep, vivid dreams, nervous restlessness, or travel/jet-lag fatigue.',
    careerAndMoney:
      'Sudden overseas travel, foreign relocation, or international assignment — paired with real exposure to hidden expenses, fine-print fees, or quiet leaks.',
    relationshipsAndMind:
      'Detachment from old status ambitions, private psychological shifts, and intense attraction to hidden knowledge or foreign environments.',
    hardActionAdvice:
      'Audit every bank statement, visa/relocation contract, and hidden fee rigorously; channel restlessness into disciplined foreign planning or grounded meditation.',
  },
  Ketu: {
    headlineTag: 'Karmic Liberation & Exit — Detachment, Foreign Move & Deep Inner Retreat',
    coreBlow:
      'Ketu transiting your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) strips away attachment to old ambitions: expect sudden foreign travel/relocation, hidden losses if finances are neglected, deep detachment, and intense spiritual or occult breakthroughs right before renewal.',
    healthAndBody:
      'Low worldly drive, disturbed sleep if ungrounded, and strong pull toward solitude and bodily rest.',
    careerAndMoney:
      'Detachment from old career ladders, quiet exit or foreign/remote transition, and silent financial leaks if you stop monitoring accounts.',
    relationshipsAndMind:
      'Profound urge to let go, retreat inward, and close the door on past karmic attachments cleanly.',
    hardActionAdvice:
      'Automate bills and lock down financial accounts so detachment does not create hidden losses; honor the quiet spiritual reset without abandoning essential duties.',
  },
  Mars: {
    headlineTag: 'Abrupt Karmic Exit — Impulsive Spending, Authority Clash & Surgical/Hospital Watch',
    coreBlow:
      'Mars transiting your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) triggers impulsive spending, sharp friction with authorities leading to an exit, and — if linked to a 6th, 8th, or 12th house Dasha — risk of minor surgical or hospital visits.',
    healthAndBody:
      'Watch closely for acute inflammation, injuries, disturbed sleep, or minor surgical/hospital visits if active Dashas engage the 6th, 8th, or 12th houses.',
    careerAndMoney:
      'Impulsive cash outflows, sudden friction with bosses or institutions triggering an exit, and costly rushed decisions.',
    relationshipsAndMind:
      'Impatience with confinement or authority; angry urge to cut loose before checking the landing.',
    hardActionAdvice:
      'Freeze impulsive purchases, do not burn bridges with authorities prematurely, and address any acute physical symptom promptly with proper medical care.',
  },
  Sun: {
    headlineTag: 'Authority Exit & Outflow — Impulsive Spending, Institutional Friction & Health Watch',
    coreBlow:
      'Sun transiting your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) triggers impulsive or status-driven spending, friction with authorities leading to an exit, and potential minor surgical/hospital visits if linked to an active 6th, 8th, or 12th house Dasha.',
    healthAndBody:
      'Vitality dip, eye/heat/sleep strain, or minor hospital/clinical follow-up when reinforced by a 6th/8th/12th Dasha.',
    careerAndMoney:
      'Friction with leadership or government/institutional rules prompting a quiet exit, plus elevated expenses right before a new cycle begins.',
    relationshipsAndMind:
      'Ego fatigue and strong urge to step back from spotlight battles and recharge privately.',
    hardActionAdvice:
      'Avoid pride-driven spending or abrupt resignations over authority friction; schedule preventive checkups and conserve energy until the new cycle opens.',
  },
  Mercury: {
    headlineTag: 'Closure Audit — Wrapping Contracts, Quiet Outlays & Mental Retreat',
    coreBlow:
      'Mercury crossing your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) focuses a brief window on closing out accounts, travel or administrative expenses, wrapping up old documents, and mentally closing past tabs before a fresh cycle begins.',
    healthAndBody:
      'Mental tiredness and busy thoughts at bedtime — schedule screen-free rest.',
    careerAndMoney:
      'Closing invoices, travel/software/legal expenses, final paperwork on ending projects, or international communications.',
    relationshipsAndMind:
      'Quiet inner review and urge to step back from noisy chatter to clear mental clutter.',
    hardActionAdvice:
      'Settle pending paperwork and subscription/tax leaks cleanly so you enter the new cycle with zero loose ends.',
  },
  Venus: {
    headlineTag: 'Closure & Outlay — Comfort/Travel Spending & Quiet Emotional Release',
    coreBlow:
      'Venus crossing your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) brings heightened spending on travel, comfort, or private pleasures alongside a quiet emotional closure on past attachments right before renewal.',
    healthAndBody:
      'Needs gentle rest and moderation in late-night indulgence.',
    careerAndMoney:
      'Elevated comfort, travel, or foreign outlays; wrapping up a creative or client cycle.',
    relationshipsAndMind:
      'Soft emotional release — letting go of lingering relationship nostalgia and craving private sanctuary.',
    hardActionAdvice:
      'Cap discretionary spending and enjoy quiet restorative rest without sliding into escapist expenses.',
  },
  Moon: {
    headlineTag: 'Pre-Reset Withdrawal — Quiet Retreat & Closing Past Emotional Doors',
    coreBlow:
      'Moon crossing your 108th Navamsha (+356°40′, D-9 12th house of Vyaya) triggers a brief, vivid urge to withdraw, retreat, and mentally close the door on past attachments right before the emotional reset of crossing your natal point.',
    healthAndBody:
      'Brief dip in social battery and deeper need for uninterrupted sleep.',
    careerAndMoney:
      'Minor routine expenditure and lower appetite for high-friction public meetings.',
    relationshipsAndMind:
      'Strong inward pull — you crave solitude to release emotional residue before starting fresh.',
    hardActionAdvice:
      'Honor the brief need for quiet solitude and defer high-stakes confrontations for 24–48 hours until the emotional reset completes.',
  },
};

const FAST_MOVING_PLANETS = new Set<PlanetId>(['Sun', 'Mercury', 'Venus', 'Moon']);
const RETRO_LOOP_PLANETS = new Set<PlanetId>(['Saturn', 'Jupiter', 'Mars']);

function getZoneShortName(zoneId: SensitiveZoneId): string {
  switch (zoneId) {
    case 'drekkana_22':
      return '22nd Drekkana (Khara)';
    case 'navamsha_55':
      return '55th Navamsha';
    case 'navamsha_64':
      return '64th Navamsha';
    case 'navamsha_73':
      return '73rd Navamsha';
    case 'navamsha_88':
      return '88th Navamsha';
    case 'navamsha_108':
      return '108th Navamsha';
  }
}

function isPressurePointZone(zoneId: SensitiveZoneId): boolean {
  return zoneId === 'navamsha_55' || zoneId === 'navamsha_88' || zoneId === 'navamsha_108';
}

function collectDashaThemeHouses(
  mdPlanet: PlanetId | undefined,
  adPlanet: PlanetId | null | undefined,
  natalById: Map<PlanetId, PlanetPosition>,
): Set<number> {
  const houses = new Set<number>();
  for (const pid of [mdPlanet, adPlanet]) {
    if (!pid) continue;
    const pos = natalById.get(pid);
    if (!pos) continue;
    houses.add(pos.wholeSignHouse);
    for (const lh of pos.lordsHouses) houses.add(lh);
  }
  return houses;
}

function evaluatePressurePointMeta(params: {
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha' | 'Slow-Mover Transit';
  planet: PlanetId;
  zone: SensitiveDivisionalPoint;
  isRetrograde: boolean;
  mdPlanet?: PlanetId;
  adPlanet?: PlanetId | null;
  natalById: Map<PlanetId, PlanetPosition>;
  ashtakavarga?: AshtakavargaResult;
  passCount?: number;
}): DashaLordPressurePointMeta {
  const {
    dashaRole,
    planet,
    zone,
    isRetrograde,
    mdPlanet,
    adPlanet,
    natalById,
    ashtakavarga,
    passCount,
  } = params;

  const dashaHouses = collectDashaThemeHouses(mdPlanet, adPlanet, natalById);
  const mdAdLabel = adPlanet ? `${mdPlanet ?? 'MD'}/${adPlanet}` : `${mdPlanet ?? 'active'}`;

  let dashaSynchronized = false;
  let dashaSyncNote = '';

  if (dashaRole !== 'Slow-Mover Transit') {
    dashaSynchronized = true;
    dashaSyncNote = `Dasha-Synchronized (${dashaRole} lord ${planet} itself is transiting this ${getZoneShortName(zone.id)} band — full event-delivery authority is active).`;
  } else {
    const themeTargets: Record<'navamsha_55' | 'navamsha_88' | 'navamsha_108', number[]> = {
      navamsha_55: [7, 2, 11],
      navamsha_88: [4, 10, 11, 6, 8, 12],
      navamsha_108: [12, 8, 6, 9],
    };
    const key = zone.id as 'navamsha_55' | 'navamsha_88' | 'navamsha_108';
    const matched = themeTargets[key].filter((h) => dashaHouses.has(h));
    const bonusSync =
      key === 'navamsha_55' && (mdPlanet === 'Venus' || adPlanet === 'Venus' || mdPlanet === 'Jupiter' || adPlanet === 'Jupiter');

    if (matched.length > 0 || bonusSync) {
      dashaSynchronized = true;
      const houseText =
        matched.length > 0
          ? `active ${mdAdLabel} Dasha activates H${matched.join('/H')}`
          : `active ${mdAdLabel} Dasha naturally promises partnership/alliance themes`;
      dashaSyncNote = `Dasha-Synchronized Major Trigger: ${houseText}, directly backing this slow-mover ${planet} transit through your ${getZoneShortName(zone.id)} to deliver tangible life events.`;
    } else {
      dashaSynchronized = false;
      dashaSyncNote = `Unbacked Background Transit (Temporary Rough Patch): Active ${mdAdLabel} Dasha does not strongly promise this ${getZoneShortName(zone.id)} theme, so even a slow ${planet} crossing here registers mainly as a manageable rough patch or background adjustment rather than a major irreversible event.`;
    }
  }

  // Ashtakavarga BAV Filter
  let bavBindus: number | null = null;
  let savBindus: number | null = null;
  let ashtakavargaFilter: DashaLordPressurePointMeta['ashtakavargaFilter'] = 'Not Provided';

  if (ashtakavarga) {
    savBindus = ashtakavarga.sarva?.signs?.[zone.zodiacSignIndex] ?? null;
    if (planet !== 'Rahu' && planet !== 'Ketu') {
      const bavRow = ashtakavarga.bhinna?.[planet as SevenPlanetId]?.signs;
      if (bavRow) {
        bavBindus = bavRow[zone.zodiacSignIndex] ?? null;
      }
    }
    if (bavBindus !== null) {
      if (bavBindus >= 4) {
        ashtakavargaFilter = 'Cushioned / Maximized (4+ BAV)';
      } else if (bavBindus <= 2) {
        ashtakavargaFilter = 'Sharpened Friction (0–2 BAV)';
      } else {
        ashtakavargaFilter = 'Moderate (3 BAV)';
      }
    } else if (savBindus !== null) {
      ashtakavargaFilter = 'SAV-Based Support';
    }
  }

  // Retrograde Loop (3-Act Trigger)
  let retrogradeLoopNote: string | null = null;
  if (RETRO_LOOP_PLANETS.has(planet) && (isRetrograde || (passCount !== undefined && passCount >= 2))) {
    retrogradeLoopNote = `3-Act Retrograde Loop (${planet} crossing this 3°20' window via Direct → Retrograde → Direct${passCount && passCount >= 2 ? `, ${passCount} passes detected` : ''}): Act 1 = Initial Trigger → Act 2 = Internal Review / Delay → Act 3 = Final Resolution.`;
  }

  return {
    dashaSynchronized,
    dashaSyncNote,
    bavBindus,
    savBindus,
    ashtakavargaFilter,
    retrogradeLoopNote,
  };
}

export function getAllSensitiveZones(sp: TaraAndSensitivePointsResult): SensitiveDivisionalPoint[] {
  return [
    sp.drekkana22FromLagna,
    sp.drekkana22FromMoon,
    sp.navamsha55FromLagna,
    sp.navamsha55FromMoon,
    sp.navamsha64FromMoon,
    sp.navamsha64FromLagna,
    sp.navamsha73FromLagna,
    sp.navamsha73FromMoon,
    sp.navamsha88FromLagna,
    sp.navamsha88FromMoon,
    sp.navamsha108FromLagna,
    sp.navamsha108FromMoon,
  ];
}

export function getTransitSensitiveZoneLabels(
  longitude: number,
  sp: TaraAndSensitivePointsResult,
): string[] {
  const hits: string[] = [];
  for (const z of getAllSensitiveZones(sp)) {
    if (isLongitudeInBand(longitude, z.bandStartLon, z.bandEndLon)) {
      const shortZone =
        z.id === 'drekkana_22'
          ? '22nd D-3'
          : z.id === 'navamsha_55'
            ? '55th D-9'
            : z.id === 'navamsha_64'
              ? '64th D-9'
              : z.id === 'navamsha_73'
                ? '73rd D-9'
                : z.id === 'navamsha_88'
                  ? '88th D-9'
                  : '108th D-9';
      hits.push(`${shortZone} (${z.referenceBasis})`);
    }
  }
  return hits;
}

function distanceToBandDegrees(lon: number, startLon: number, endLon: number): number {
  if (isLongitudeInBand(lon, startLon, endLon)) return 0;
  const norm = normalizeDegrees(lon);
  const dStart = Math.abs(norm - normalizeDegrees(startLon));
  const dEnd = Math.abs(norm - normalizeDegrees(endLon));
  const wrapStart = Math.min(dStart, 360 - dStart);
  const wrapEnd = Math.min(dEnd, 360 - dEnd);
  return Number(Math.min(wrapStart, wrapEnd).toFixed(2));
}

function describeRuledHouses(houses: number[]): string {
  if (houses.length === 0) return 'nodal karmic axis (acting as agent for its sign/conjunct lords)';
  return houses
    .map((h) => `H${h} (${HOUSE_PLAIN_DOMAINS[h] ?? 'life affairs'})`)
    .join(' and ');
}

function resolveZoneProfile(params: {
  zoneId: SensitiveZoneId;
  planet: PlanetId;
  disruptive73: boolean;
  isWaxingMoon?: boolean;
}): BluntZoneProfile {
  const { zoneId, planet, disruptive73, isWaxingMoon } = params;
  switch (zoneId) {
    case 'drekkana_22':
      return PLANET_D22_BLUNT[planet];
    case 'navamsha_55':
      return PLANET_N55_PROFILES[planet];
    case 'navamsha_64':
      return PLANET_N64_BLUNT[planet];
    case 'navamsha_73':
      return get73rdBhagyodayaProfile(planet, disruptive73, isWaxingMoon);
    case 'navamsha_88':
      return PLANET_N88_PROFILES[planet];
    case 'navamsha_108':
      return PLANET_N108_PROFILES[planet];
  }
}

function resolveZoneSeverity(params: {
  zoneId: SensitiveZoneId;
  planet: PlanetId;
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha' | 'Slow-Mover Transit';
  isAlsoNatalLordOfZone: boolean;
  isRetrograde: boolean;
  disruptive73: boolean;
  pressureMeta?: DashaLordPressurePointMeta;
}): SensitiveTransitSeverity {
  const {
    zoneId,
    planet,
    dashaRole,
    isAlsoNatalLordOfZone,
    isRetrograde,
    disruptive73,
    pressureMeta,
  } = params;

  if (zoneId === 'navamsha_73') {
    return disruptive73 ? 'Disruptive Bhagyodaya' : 'Bhagyodaya Trigger';
  }
  if (zoneId === 'drekkana_22' || zoneId === 'navamsha_64') {
    return dashaRole === 'Mahadasha' || isAlsoNatalLordOfZone || isRetrograde
      ? 'Severe Warning'
      : 'High Alert';
  }
  if (zoneId === 'navamsha_55') {
    if (planet === 'Jupiter' || planet === 'Venus') {
      return pressureMeta?.dashaSynchronized ? 'Bhagyodaya Trigger' : 'Sharp Turning Point';
    }
    if (planet === 'Saturn' || planet === 'Mars' || planet === 'Rahu') {
      if (pressureMeta && !pressureMeta.dashaSynchronized) return 'Sharp Turning Point';
      return dashaRole === 'Mahadasha' || isRetrograde || pressureMeta?.ashtakavargaFilter === 'Sharpened Friction (0–2 BAV)'
        ? 'Severe Warning'
        : 'High Alert';
    }
    return 'Sharp Turning Point';
  }
  if (zoneId === 'navamsha_88') {
    if (planet === 'Jupiter') return 'Sharp Turning Point'; // protective buffer
    if (pressureMeta && !pressureMeta.dashaSynchronized) return 'Sharp Turning Point';
    if (planet === 'Saturn' || planet === 'Rahu' || planet === 'Mars' || planet === 'Ketu') {
      if (pressureMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)') {
        return 'High Alert';
      }
      return 'Severe Warning';
    }
    return 'High Alert';
  }
  // navamsha_108
  if (planet === 'Jupiter') return 'Sharp Turning Point';
  if (pressureMeta && !pressureMeta.dashaSynchronized) return 'Sharp Turning Point';
  if (planet === 'Saturn' || planet === 'Rahu' || planet === 'Ketu' || planet === 'Mars') {
    if (pressureMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)') {
      return 'High Alert';
    }
    return dashaRole === 'Mahadasha' || planet === 'Saturn' || isRetrograde
      ? 'Severe Warning'
      : 'High Alert';
  }
  return 'Sharp Turning Point';
}

function buildDashaLordSensitiveHit(params: {
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha' | 'Slow-Mover Transit';
  planet: PlanetId;
  zone: SensitiveDivisionalPoint;
  transitLon: number;
  isRetrograde: boolean;
  natalPos?: PlanetPosition;
  natalById: Map<PlanetId, PlanetPosition>;
  ashtakavarga?: AshtakavargaResult;
  mdPlanet?: PlanetId;
  adPlanet?: PlanetId | null;
  hasActiveSlowMaleficOnChart?: boolean;
}): DashaLordSensitiveTransitHit {
  const {
    dashaRole,
    planet,
    zone,
    transitLon,
    isRetrograde,
    natalPos,
    natalById,
    ashtakavarga,
    mdPlanet,
    adPlanet,
    hasActiveSlowMaleficOnChart = false,
  } = params;
  const normLon = normalizeDegrees(transitLon);
  const transitSignIdx = Math.floor(normLon / 30) % 12;
  const transitSignName = SIGNS[transitSignIdx].english;
  const transitDegreeFormatted = formatDegreeMin(normLon % 30);

  const isAlsoNatalLordOfZone =
    zone.primaryLord === planet || (zone.id === 'navamsha_73' && zone.rashiLord === planet);
  const natalHousesRuled = natalPos?.lordsHouses ?? [];
  const natalHouseOccupied = natalPos?.wholeSignHouse ?? 1;
  const natalDignity = natalPos?.dignity ?? 'Neutral';

  const bhagyodayaMeta =
    zone.id === 'navamsha_73'
      ? evaluate73rdBhagyodayaMeta({ planet, zone, natalPos, natalById, ashtakavarga })
      : undefined;
  const disruptive73 = bhagyodayaMeta ? is73rdDisruptive(bhagyodayaMeta) : false;

  const pressurePointMeta = isPressurePointZone(zone.id)
    ? evaluatePressurePointMeta({
        dashaRole,
        planet,
        zone,
        isRetrograde,
        mdPlanet,
        adPlanet,
        natalById,
        ashtakavarga,
      })
    : undefined;

  const profile = resolveZoneProfile({
    zoneId: zone.id,
    planet,
    disruptive73,
    isWaxingMoon: bhagyodayaMeta?.isWaxingMoon,
  });

  const severity = resolveZoneSeverity({
    zoneId: zone.id,
    planet,
    dashaRole,
    isAlsoNatalLordOfZone,
    isRetrograde,
    disruptive73,
    pressureMeta: pressurePointMeta,
  });

  let bluntPrediction: string;
  if (zone.id === 'navamsha_73' && bhagyodayaMeta) {
    const role73Phrase =
      dashaRole === 'Mahadasha'
        ? `Because ${planet} is your running Mahadasha lord transiting your 73rd Navamsha (+240° from ${zone.referenceBasis}), the natal promise of your entire multi-year chapter simultaneously activates your 9th house of fortune (D-1) and returns straight to your D-9 ${zone.referenceBasis} core (${zone.divisionalSignName}).`
        : dashaRole === 'Antardasha'
          ? `Because ${planet} is your active Antardasha (Bhukti) lord transiting your 73rd Navamsha (+240° from ${zone.referenceBasis}), it unlocks a primary Bhagyodaya (rise of fortune) trigger linking your D-1 9th house of luck with your D-9 ${zone.referenceBasis} core (${zone.divisionalSignName}).`
          : dashaRole === 'Pratyantardasha'
            ? `Because ${planet} is your active Pratyantardasha lord transiting your 73rd Navamsha (+240° from ${zone.referenceBasis}), it acts as an immediate Bhagyodaya activation connecting your 9th house of fortune directly to your D-9 ${zone.referenceBasis} core (${zone.divisionalSignName}).`
            : `Because ${planet} is your active Sukshmadasha lord transiting your 73rd Navamsha (+240° from ${zone.referenceBasis}), it pinpoints an ultra-short-range day-level Bhagyodaya spark connecting your D-1 9th house with your D-9 ${zone.referenceBasis} core (${zone.divisionalSignName}).`;

    const ref73Phrase =
      zone.referenceBasis === 'Lagna'
        ? `From Natal Lagna (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 ${zone.divisionalSignName}): produces tangible, external events — job offers, promotions, relocation, or concrete financial gains.`
        : `From Natal Moon (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 ${zone.divisionalSignName}): produces internal and situational shifts — sudden relief from stress, supportive people stepping in, and clear mental peace.`;

    const speedPhrase =
      bhagyodayaMeta.transitSpeedTier === 'Slow Sustained Phase'
        ? `SLOW-MOVER SUSTAINED PHASE: ${planet} spends weeks to months inside this single 3°20' Navamsha${isRetrograde && planet !== 'Rahu' && planet !== 'Ketu' ? ' — and its retrograde pass extends this even further —' : ''} creating a sustained, defining phase of life rather than a fleeting spark.`
        : `FAST-MOVER PRECISION DATE-TRIGGER: ${planet} passes through this 3°20' window in just a few days${isRetrograde ? ' (extended by retrograde motion)' : ''}, acting as a precision date-trigger for a concrete event (signing a contract, receiving an offer, or a sudden breakthrough realization) inside your broader Dasha.`;

    const dignityRolePhrase =
      bhagyodayaMeta.functionalRole === 'Yogakaraka'
        ? `FUNCTIONAL POWER (Yogakaraka · D-1 ${natalDignity} / D-9 ${bhagyodayaMeta.d9Dignity}): Because ${planet} is a Yogakaraka for your Lagna, this 73rd Navamsha crossing delivers clean, high-magnitude Bhagyodaya results.`
        : disruptive73
          ? `FUNCTIONAL / DIGNITY MODIFIER (${bhagyodayaMeta.functionalRole} · D-1 ${natalDignity} / D-9 ${bhagyodayaMeta.d9Dignity}): Because ${planet} carries 6th/8th/12th functional malefic lordship or D-1/D-9 debilitation, fortune still lands — but via disruption (sudden job change, unexpected move, or friction with a father figure/mentor).`
          : `FUNCTIONAL ROLE (${bhagyodayaMeta.functionalRole} · D-1 ${natalDignity} / D-9 ${bhagyodayaMeta.d9Dignity}): ${natalPos ? `Sits in House ${natalHouseOccupied} and governs ${describeRuledHouses(natalHousesRuled)} — those exact domains receive the Bhagyodaya lift.` : 'Supports clean forward momentum.'}`;

    let avPhrase = '';
    if (bhagyodayaMeta.savBindus !== null) {
      const bavText =
        bhagyodayaMeta.bavBindus !== null ? `BAV ${bhagyodayaMeta.bavBindus}/8, ` : '';
      if (bhagyodayaMeta.ashtakavargaSupport === 'Amplified (Strong BAV & SAV)') {
        avPhrase = `ASHTAKAVARGA AMPLIFIED (${bavText}9th-Sign SAV ${bhagyodayaMeta.savBindus}): Strong bindus significantly magnify this rise of fortune and help breakthroughs land cleanly.`;
      } else if (bhagyodayaMeta.ashtakavargaSupport === 'Muted / Heavy Effort (Low Bindus)') {
        avPhrase = `ASHTAKAVARGA MUTED (${bavText}9th-Sign SAV ${bhagyodayaMeta.savBindus}): Low bindus bluntly mute effortless luck here — expect heavier personal effort to unlock the breakthrough instead of easy handouts.`;
      } else {
        avPhrase = `ASHTAKAVARGA MODERATE (${bavText}9th-Sign SAV ${bhagyodayaMeta.savBindus}): Steady baseline support — results materialize reliably when backed by disciplined execution.`;
      }
    }

    const natalLordNote = isAlsoNatalLordOfZone
      ? `NATAL 73RD-ZONE RULER: ${planet} also rules this natal 73rd Navamsha point, making the timing unmistakable.`
      : '';

    bluntPrediction = [
      role73Phrase,
      profile.coreBlow,
      ref73Phrase,
      dignityRolePhrase,
      speedPhrase,
      avPhrase,
      natalLordNote,
    ]
      .filter(Boolean)
      .join(' ');
  } else if (isPressurePointZone(zone.id) && pressurePointMeta) {
    const dashaHouses = collectDashaThemeHouses(mdPlanet, adPlanet, natalById);
    const refBasisPhrase =
      zone.id === 'navamsha_55'
        ? zone.referenceBasis === 'Lagna'
          ? `FROM NATAL LAGNA (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 ${zone.divisionalSignName}, double-7th opposition): manifests as concrete external events — signed or contested contracts, spouse's developments, public standing, and physical vitality.`
          : `FROM NATAL MOON (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 ${zone.divisionalSignName}, double-7th opposition): hits emotional reciprocity directly — how you feel about close others and how your spouse, partners, or the public react to you.`
        : zone.id === 'navamsha_88'
          ? zone.referenceBasis === 'Moon'
            ? `FROM NATAL MOON (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 4th house ${zone.divisionalSignName}): NOTORIOUSLY SENSITIVE — directly disturbs mental peace, sleep, and emotional security.`
            : `FROM NATAL LAGNA (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 4th house ${zone.divisionalSignName}): manifests externally through career setbacks, reputational friction, domestic disruptions, or physical strain.`
          : zone.referenceBasis === 'Lagna'
            ? `FROM NATAL LAGNA (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 12th house ${zone.divisionalSignName}): triggers physical relocation, concrete financial outflows, or the clear end of a life chapter before a fresh start.`
            : `FROM NATAL MOON (${zone.zodiacSignName} ${zone.degreeBandFormatted} → D-9 12th house ${zone.divisionalSignName}): creates a strong inner urge to withdraw, retreat, or mentally close the door on past attachments right before the emotional reset of crossing your natal Moon.`;

    const specialContextNotes: string[] = [];
    if (zone.id === 'navamsha_55' && planet === 'Saturn' && (dashaHouses.has(2) || dashaHouses.has(7))) {
      specialContextNotes.push(
        `MARAKA DASHA REINFORCEMENT: Your active Dasha engages the 2nd/7th Maraka houses while Saturn sits in the 55th Navamsha — do not brush off chronic fatigue, lingering symptoms, or partner health/obligation pressure.`,
      );
    }
    if (
      zone.id === 'navamsha_108' &&
      (planet === 'Mars' || planet === 'Sun') &&
      (dashaHouses.has(6) || dashaHouses.has(8) || dashaHouses.has(12))
    ) {
      specialContextNotes.push(
        `6TH/8TH/12TH DASHA LINK: Active Dasha engages 6th/8th/12th houses while ${planet} crosses your 108th Navamsha — stay alert for minor surgical/hospital visits, institutional friction leading to an exit, or sudden bills.`,
      );
    }
    if (zone.id === 'navamsha_88' && FAST_MOVING_PLANETS.has(planet) && hasActiveSlowMaleficOnChart) {
      specialContextNotes.push(
        `DATE-TRIGGER ALERT: Because a slow malefic is already pressuring a sensitive Navamsha in your chart right now, this fast ${planet} crossing over the 88th Navamsha can act as the exact 2–5 day date-trigger for bad news or sharp friction.`,
      );
    }

    // Ashtakavarga BAV Filter phrase
    let bavFilterPhrase = '';
    if (pressurePointMeta.bavBindus !== null) {
      const savPart =
        pressurePointMeta.savBindus !== null ? ` (Sign SAV ${pressurePointMeta.savBindus})` : '';
      if (pressurePointMeta.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)') {
        bavFilterPhrase =
          zone.id === 'navamsha_55'
            ? `ASHTAKAVARGA FILTER (BAV ${pressurePointMeta.bavBindus}/8${savPart}): 4+ BAV bindus maximize partnership gains, client breakthroughs, and public visibility — or noticeably cushion heavy partner friction.`
            : `ASHTAKAVARGA FILTER (BAV ${pressurePointMeta.bavBindus}/8${savPart}): 4+ BAV bindus act as a strong shock absorber, cushioning this ${getZoneShortName(zone.id)} pressure into a manageable transition rather than an unmitigated crisis.`;
      } else if (pressurePointMeta.ashtakavargaFilter === 'Sharpened Friction (0–2 BAV)') {
        bavFilterPhrase = `ASHTAKAVARGA FILTER (BAV ${pressurePointMeta.bavBindus}/8${savPart}): Low 0–2 BAV bindus bluntly sharpen friction and strip away easy buffers — do not expect luck to bail out carelessness here.`;
      } else {
        bavFilterPhrase = `ASHTAKAVARGA FILTER (BAV ${pressurePointMeta.bavBindus}/8${savPart}): Moderate bindu strength — outcomes follow preparation and discipline closely.`;
      }
    } else if (pressurePointMeta.savBindus !== null) {
      bavFilterPhrase = `ASHTAKAVARGA SAV CONTEXT (Sign SAV ${pressurePointMeta.savBindus}): ${
        pressurePointMeta.savBindus >= 28
          ? 'Solid sign SAV (28+) provides meaningful external cushion for this nodal crossing.'
          : 'Sub-28 sign SAV offers thinner external cushion, sharpening nodal disruption.'
      }`;
    }

    const natalLinkPhrase = natalPos
      ? `In your birth chart, ${planet} sits in House ${natalHouseOccupied} (${natalDignity}) and governs ${describeRuledHouses(natalHousesRuled)}.`
      : '';

    bluntPrediction = [
      pressurePointMeta.dashaSyncNote,
      profile.coreBlow,
      refBasisPhrase,
      ...specialContextNotes,
      bavFilterPhrase,
      pressurePointMeta.retrogradeLoopNote ?? '',
      natalLinkPhrase,
    ]
      .filter(Boolean)
      .join(' ');
  } else {
    const roleWeightPhrase =
      dashaRole === 'Mahadasha'
        ? `Because ${planet} is your running Mahadasha lord, this is NOT a minor background transit — the primary time-lord governing your entire multi-year chapter is walking straight through your ${zone.name} (from ${zone.referenceBasis}).`
        : dashaRole === 'Antardasha'
          ? `Because ${planet} is your active Antardasha (Bhukti) lord, it has direct executive power to deliver concrete fallout while transiting your ${zone.name} (from ${zone.referenceBasis}).`
          : dashaRole === 'Pratyantardasha'
            ? `Because ${planet} is your active Pratyantardasha lord, this crossing acts as an immediate short-range trigger — expect sharp, fast-moving fallout within days to weeks while it stays inside your ${zone.name} (from ${zone.referenceBasis}).`
            : `Because ${planet} is your active Sukshmadasha lord, this crossing acts as a pinpoint day-level spark — watch for abrupt micro-events, sudden news, or acute friction while it stays inside your ${zone.name} (from ${zone.referenceBasis}).`;

    const refFocusPhrase =
      zone.referenceBasis === 'Lagna'
        ? `Measured from your Lagna (${zone.zodiacSignName} ${zone.degreeBandFormatted} → ${zone.divisionalChart} ${zone.divisionalSignName}), the impact hits outward physical reality directly: body, health, career standing, and visible circumstances.`
        : `Measured from your Natal Moon (${zone.zodiacSignName} ${zone.degreeBandFormatted} → ${zone.divisionalChart} ${zone.divisionalSignName}), the impact strikes straight at mental stability, sleep, domestic peace, mother/family affairs, and emotional judgment.`;

    const natalLinkPhrase = natalPos
      ? `In your birth chart, ${planet} sits in House ${natalHouseOccupied} (${natalDignity}) and governs ${describeRuledHouses(natalHousesRuled)} — those exact life areas take the brunt of this transit.`
      : '';

    const escalationParts: string[] = [];
    if (isRetrograde && planet !== 'Rahu' && planet !== 'Ketu') {
      escalationParts.push(
        `RETROGRADE DOUBLE-PASS: ${planet} is retrograde inside this exact band, meaning the crisis, blockage, or hard decision stalls here and hits more than once before finally clearing.`,
      );
    }
    if (isAlsoNatalLordOfZone) {
      escalationParts.push(
        `NATAL ZONE-LORD DOUBLE TRIGGER: ${planet} is ALSO the natal ruler of this ${zone.name} in your birth chart, stripping away buffers and making the result unmistakable.`,
      );
    }
    if (['Debilitated', 'Great Enemy', 'Enemy'].includes(natalDignity)) {
      escalationParts.push(
        `WEAK NATAL DIGNITY (${natalDignity}): Because ${planet} is already compromised at birth, it cannot absorb pressure easily — expect sharper fallout unless you defend aggressively.`,
      );
    }

    bluntPrediction = [
      roleWeightPhrase,
      profile.coreBlow,
      refFocusPhrase,
      natalLinkPhrase,
      ...escalationParts,
    ]
      .filter(Boolean)
      .join(' ');
  }

  const zoneShort = getZoneShortName(zone.id);
  const rolePrefix =
    dashaRole === 'Slow-Mover Transit'
      ? `Slow-Mover ${planet}`
      : `${dashaRole} Lord ${planet}`;

  const headline = `${rolePrefix} Transiting ${zoneShort} (${zone.referenceBasis}) — ${profile.headlineTag}`;

  return {
    id: `${dashaRole.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${planet}-${zone.id}-${zone.referenceBasis.toLowerCase()}`,
    dashaRole,
    planet,
    zoneId: zone.id,
    zoneName: zoneShort,
    referenceBasis: zone.referenceBasis,
    bandZodiacSign: zone.zodiacSignName,
    bandDegreeRange: zone.degreeBandFormatted,
    divisionalSignName: zone.divisionalSignName,
    divisionalChart: zone.divisionalChart,
    transitSignName,
    transitDegreeFormatted,
    isRetrograde,
    isAlsoNatalLordOfZone,
    natalHousesRuled,
    natalHouseOccupied,
    natalDignity,
    severity,
    ...(bhagyodayaMeta ? { bhagyodayaMeta } : {}),
    ...(pressurePointMeta ? { pressurePointMeta } : {}),
    headline,
    bluntPrediction,
    domainImpacts: {
      healthAndBody: profile.healthAndBody,
      careerAndMoney: profile.careerAndMoney,
      relationshipsAndMind: profile.relationshipsAndMind,
    },
    hardActionAdvice: profile.hardActionAdvice,
  };
}

export interface DashaLordTrajectoryInput {
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
  planet: PlanetId;
  samples: Array<{ dateIso: string; lon: number; isRetrograde: boolean }>;
  scanNote?: string;
}

function scanTrajectoriesForSensitiveWindows(
  sp: TaraAndSensitivePointsResult,
  trajectories: DashaLordTrajectoryInput[],
  natalById: Map<PlanetId, PlanetPosition>,
  transitDateIso?: string,
  ashtakavarga?: AshtakavargaResult,
  mdPlanet?: PlanetId,
  adPlanet?: PlanetId | null,
): DashaPeriodSensitiveTransitWindow[] {
  const zones = getAllSensitiveZones(sp);
  const windows: DashaPeriodSensitiveTransitWindow[] = [];

  for (const traj of trajectories) {
    if (traj.samples.length === 0) continue;
    const natalPos = natalById.get(traj.planet);

    for (const zone of zones) {
      let activeStartIdx: number | null = null;
      let hasRetro = false;

      const closeWindow = (startIdx: number, endIdx: number) => {
        const startIso = traj.samples[startIdx].dateIso;
        const endIso = traj.samples[endIdx].dateIso;
        const midIdx = Math.floor((startIdx + endIdx) / 2);
        const peakDateIso = traj.samples[midIdx].dateIso;
        const msSpan = Math.max(0, Date.parse(endIso) - Date.parse(startIso));
        const durationDays = Math.max(1, Math.round(msSpan / 86_400_000) + 1);

        const bhagMeta =
          zone.id === 'navamsha_73'
            ? evaluate73rdBhagyodayaMeta({
                planet: traj.planet,
                zone,
                natalPos,
                natalById,
                ashtakavarga,
              })
            : undefined;
        const disruptive73 = bhagMeta ? is73rdDisruptive(bhagMeta) : false;

        const pressureMeta = isPressurePointZone(zone.id)
          ? evaluatePressurePointMeta({
              dashaRole: traj.dashaRole,
              planet: traj.planet,
              zone,
              isRetrograde: hasRetro && traj.planet !== 'Rahu' && traj.planet !== 'Ketu',
              mdPlanet,
              adPlanet,
              natalById,
              ashtakavarga,
            })
          : undefined;

        const profile = resolveZoneProfile({
          zoneId: zone.id,
          planet: traj.planet,
          disruptive73,
          isWaxingMoon: bhagMeta?.isWaxingMoon,
        });

        const isNatalLord =
          zone.primaryLord === traj.planet ||
          (zone.id === 'navamsha_73' && zone.rashiLord === traj.planet);

        const effectiveRetro = hasRetro && traj.planet !== 'Rahu' && traj.planet !== 'Ketu';

        const severity = resolveZoneSeverity({
          zoneId: zone.id,
          planet: traj.planet,
          dashaRole: traj.dashaRole,
          isAlsoNatalLordOfZone: isNatalLord,
          isRetrograde: effectiveRetro,
          disruptive73,
          pressureMeta,
        });

        const zoneShort = getZoneShortName(zone.id);

        const retroSuffix = effectiveRetro
          ? zone.id === 'navamsha_73'
            ? ' Retrograde pass extends this defining phase.'
            : isPressurePointZone(zone.id) && RETRO_LOOP_PLANETS.has(traj.planet)
              ? ' 3-Act Retrograde Loop (Act 1: Initial Trigger → Act 2: Internal Review / Delay → Act 3: Final Resolution).'
              : ' Includes retrograde stall/double-pass.'
          : '';
        const avSuffix =
          zone.id === 'navamsha_73' && bhagMeta
            ? ` ${bhagMeta.transitSpeedTier}${
                bhagMeta.savBindus !== null
                  ? ` · ${bhagMeta.bavBindus !== null ? `BAV ${bhagMeta.bavBindus}/8, ` : ''}SAV ${bhagMeta.savBindus}`
                  : ''
              }.`
            : pressureMeta && pressureMeta.bavBindus !== null
              ? ` BAV ${pressureMeta.bavBindus}/8 (${pressureMeta.ashtakavargaFilter}).`
              : '';

        windows.push({
          id: `${traj.dashaRole}-${traj.planet}-${zone.id}-${zone.referenceBasis}-${startIso}`,
          dashaRole: traj.dashaRole,
          planet: traj.planet,
          zoneId: zone.id,
          zoneName: zoneShort,
          referenceBasis: zone.referenceBasis,
          startDateIso: startIso,
          endDateIso: endIso,
          peakDateIso,
          durationDays,
          hasRetrogradePass: effectiveRetro,
          severity,
          bandLabel: `${zone.zodiacSignName} ${zone.degreeBandFormatted}`,
          bluntBrief: `${profile.headlineTag}. ${profile.coreBlow.split('. ')[0].replace(/\.+$/, '')}.${retroSuffix}${avSuffix}`,
        });
      };

      for (let i = 0; i < traj.samples.length; i++) {
        const s = traj.samples[i];
        const inBand = isLongitudeInBand(s.lon, zone.bandStartLon, zone.bandEndLon);
        if (inBand) {
          if (activeStartIdx === null) {
            activeStartIdx = i;
            hasRetro = s.isRetrograde;
          } else if (s.isRetrograde) {
            hasRetro = true;
          }
        } else if (activeStartIdx !== null) {
          closeWindow(activeStartIdx, i - 1);
          activeStartIdx = null;
          hasRetro = false;
        }
      }
      if (activeStartIdx !== null) {
        closeWindow(activeStartIdx, traj.samples.length - 1);
      }
    }
  }

  // Detect 3-Act Retrograde Loops (Saturn, Jupiter, Mars hitting the same 3°20' window across multiple passes)
  const grouped = new Map<string, DashaPeriodSensitiveTransitWindow[]>();
  for (const w of windows) {
    if (!RETRO_LOOP_PLANETS.has(w.planet)) continue;
    const key = `${w.dashaRole}:${w.planet}:${w.zoneId}:${w.referenceBasis}`;
    const list = grouped.get(key) ?? [];
    list.push(w);
    grouped.set(key, list);
  }
  for (const group of grouped.values()) {
    const hasRetroInGroup = group.some((w) => w.hasRetrogradePass);
    // For Saturn/Jupiter/Mars, multiple passes within ~420 days or a retrograde pass signals a 3-act loop
    if (group.length >= 2 || hasRetroInGroup) {
      const sortedGroup = [...group].sort((a, b) => a.startDateIso.localeCompare(b.startDateIso));
      const spanDays =
        sortedGroup.length >= 2
          ? Math.abs(
              Date.parse(sortedGroup[sortedGroup.length - 1].startDateIso) -
                Date.parse(sortedGroup[0].startDateIso),
            ) / 86_400_000
          : 0;
      const isClusterLoop = hasRetroInGroup || (sortedGroup.length >= 2 && spanDays <= 450);
      if (isClusterLoop) {
        const passTotal = Math.max(sortedGroup.length, hasRetroInGroup ? 2 : sortedGroup.length);
        for (const w of sortedGroup) {
          w.passCount = passTotal;
          w.isThreeActRetroLoop = true;
          if (!w.bluntBrief.includes('3-Act Retrograde Loop')) {
            w.bluntBrief = `${w.bluntBrief} 3-Act Retrograde Loop (${passTotal} passes: Act 1 Initial Trigger → Act 2 Internal Review / Delay → Act 3 Final Resolution).`;
          }
        }
      }
    }
  }

  // Sort chronologically; if > 24 windows, keep nearest around transitDateIso
  windows.sort((a, b) => a.startDateIso.localeCompare(b.startDateIso));
  if (windows.length <= 24) return windows;

  const refMs = transitDateIso ? Date.parse(transitDateIso) : Date.now();
  return [...windows]
    .sort((a, b) => {
      const da = Math.abs(Date.parse(a.peakDateIso) - refMs);
      const db = Math.abs(Date.parse(b.peakDateIso) - refMs);
      return da - db;
    })
    .slice(0, 24)
    .sort((a, b) => a.startDateIso.localeCompare(b.startDateIso));
}

/**
 * Evaluates active Dasha lords (Mahadasha, Antardasha, Pratyantardasha) & live transiting planets
 * against Tara Chakra, 22nd Drekkana, 55th, 64th, 73rd, 88th, and 108th Navamshas —
 * including Dasha synchronization, 3-act retrograde loops, Ashtakavarga BAV filters, and blunt forecasts.
 */
export function evaluateDashaAndTransitSensitivity(params: {
  sp: TaraAndSensitivePointsResult;
  mdPlanet: PlanetId;
  adPlanet?: PlanetId | null;
  pdPlanet?: PlanetId | null;
  sdPlanet?: PlanetId | null;
  natalPlanets?: PlanetPosition[];
  ashtakavarga?: AshtakavargaResult;
  transitPlanets?: Array<{ id: PlanetId; longitude: number; isRetrograde?: boolean }>;
  transitDateIso?: string;
  periodStartIso?: string;
  periodEndIso?: string;
  periodTrajectories?: DashaLordTrajectoryInput[];
}): DashaSensitivePointsEvaluation {
  const {
    sp,
    mdPlanet,
    adPlanet = null,
    pdPlanet = null,
    sdPlanet = null,
    natalPlanets = [],
    ashtakavarga,
    transitPlanets = [],
    transitDateIso,
    periodStartIso,
    periodEndIso,
    periodTrajectories = [],
  } = params;

  const mdRole = evaluatePlanetSensitiveRole(mdPlanet, sp);
  const adRole = adPlanet ? evaluatePlanetSensitiveRole(adPlanet, sp) : null;
  const pdRole = pdPlanet ? evaluatePlanetSensitiveRole(pdPlanet, sp) : null;
  const sdRole = sdPlanet ? evaluatePlanetSensitiveRole(sdPlanet, sp) : null;

  const natalById = new Map<PlanetId, PlanetPosition>(natalPlanets.map((p) => [p.id, p]));
  const transitById = new Map(transitPlanets.map((tp) => [tp.id, tp]));

  const activeTriggers: DashaSensitivePointsEvaluation['activeTriggers'] = [];
  let scoreDelta = 0;

  // 1. Evaluate MD / AD / PD Tara Bala
  if (mdRole.taraInfo.dashaTaraNature === 'Auspicious') {
    scoreDelta += 4;
    activeTriggers.push({
      pointLabel: `Mahadasha ${mdRole.taraInfo.dashaTaraName} Tara`,
      triggerType: 'Dasha Lord',
      planet: mdPlanet,
      tone: 'Supportive',
      note: `${mdPlanet} rules ${mdRole.taraInfo.dashaTaraName} Tara (Auspicious), lending supportive flow across the Mahadasha.`,
    });
  } else if (mdRole.taraInfo.dashaTaraNature === 'Watchful') {
    scoreDelta -= 4;
    activeTriggers.push({
      pointLabel: `Mahadasha ${mdRole.taraInfo.dashaTaraName} Tara`,
      triggerType: 'Dasha Lord',
      planet: mdPlanet,
      tone: 'Watchful',
      note: `${mdPlanet} rules ${mdRole.taraInfo.dashaTaraName} Tara (Watchful) — expect recurring hurdles, friction, and little room for reckless moves.`,
    });
  }

  if (adRole && adPlanet) {
    if (adRole.taraInfo.dashaTaraNature === 'Auspicious') {
      scoreDelta += 3;
      activeTriggers.push({
        pointLabel: `Antardasha ${adRole.taraInfo.dashaTaraName} Tara`,
        triggerType: 'Dasha Lord',
        planet: adPlanet,
        tone: 'Supportive',
        note: `${adPlanet} activates ${adRole.taraInfo.dashaTaraName} Tara (Auspicious) during this sub-period.`,
      });
    } else if (adRole.taraInfo.dashaTaraNature === 'Watchful') {
      scoreDelta -= 3;
      activeTriggers.push({
        pointLabel: `Antardasha ${adRole.taraInfo.dashaTaraName} Tara`,
        triggerType: 'Dasha Lord',
        planet: adPlanet,
        tone: 'Watchful',
        note: `${adPlanet} activates ${adRole.taraInfo.dashaTaraName} Tara (Watchful) — delays, pushback, and stress spikes hit quickly if you cut corners.`,
      });
    }
  }

  if (pdRole && pdPlanet && pdRole.taraInfo.dashaTaraNature === 'Watchful') {
    scoreDelta -= 2;
    activeTriggers.push({
      pointLabel: `Pratyantardasha ${pdRole.taraInfo.dashaTaraName} Tara`,
      triggerType: 'Dasha Lord',
      planet: pdPlanet,
      tone: 'Watchful',
      note: `${pdPlanet} activates ${pdRole.taraInfo.dashaTaraName} Tara (Watchful) — short-range setbacks or sharp irritation flare easily during this PD.`,
    });
  }

  if (sdRole && sdPlanet && sdRole.taraInfo.dashaTaraNature === 'Watchful') {
    scoreDelta -= 1;
    activeTriggers.push({
      pointLabel: `Sukshmadasha ${sdRole.taraInfo.dashaTaraName} Tara`,
      triggerType: 'Dasha Lord',
      planet: sdPlanet,
      tone: 'Watchful',
      note: `${sdPlanet} activates ${sdRole.taraInfo.dashaTaraName} Tara (Watchful) — brief day-level friction or minor delays can surface during this Sukshma window.`,
    });
  }

  // 2. Check natal 22nd Drekkana, 64th Navamsha, 73rd Navamsha lordships/occupancy on active dasha lords
  const checkedRoles: Array<{
    roleLabel: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
    role: PlanetSensitiveRoleSummary;
  }> = [
    { roleLabel: 'Mahadasha', role: mdRole },
    ...(adRole ? [{ roleLabel: 'Antardasha' as const, role: adRole }] : []),
    ...(pdRole ? [{ roleLabel: 'Pratyantardasha' as const, role: pdRole }] : []),
    ...(sdRole ? [{ roleLabel: 'Sukshmadasha' as const, role: sdRole }] : []),
  ];

  const seenKeys = new Set<string>();
  for (const { roleLabel, role } of checkedRoles) {
    if (role.isKharaLordLagna || role.isKharaLordMoon || role.occupies22ndBand) {
      const k = `d22:${role.planet}`;
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        scoreDelta -= 3;
        activeTriggers.push({
          pointLabel: '22nd Drekkana (Khara)',
          triggerType:
            role.isKharaLordLagna || role.isKharaLordMoon ? 'Dasha Lord' : 'Natal Occupant',
          planet: role.planet,
          tone: 'Watchful',
          note: `${roleLabel} lord ${role.planet} ${
            role.isKharaLordLagna || role.isKharaLordMoon
              ? 'is your natal 22nd Drekkana (Khara) lord'
              : 'sits directly inside your natal 22nd Drekkana'
          } — this planet naturally delivers physical fatigue, sudden obstacles, health scares, or sharp setbacks when activated.`,
        });
      }
    }
    if (role.is64thLordMoon || role.is64thLordLagna || role.occupies64thBand) {
      const k = `n64:${role.planet}`;
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        scoreDelta -= 3;
        activeTriggers.push({
          pointLabel: '64th Navamsha',
          triggerType:
            role.is64thLordMoon || role.is64thLordLagna ? 'Dasha Lord' : 'Natal Occupant',
          planet: role.planet,
          tone: 'Watchful',
          note: `${roleLabel} lord ${role.planet} is natally tied to your 64th Navamsha — expect real pressure on emotional peace, domestic stability, health, or entrenched comforts.`,
        });
      }
    }
    if (role.hasDharmicPivot) {
      const k = `n73:${role.planet}`;
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        const natPos = natalById.get(role.planet);
        const meta73 = evaluate73rdBhagyodayaMeta({
          planet: role.planet,
          zone: sp.navamsha73FromLagna,
          natalPos: natPos,
          natalById,
          ashtakavarga,
        });
        const disruptive = is73rdDisruptive(meta73);
        scoreDelta += disruptive ? 1 : 3;
        activeTriggers.push({
          pointLabel: '73rd Navamsha (Bhagyodaya Point)',
          triggerType: role.occupies73rdBand ? 'Natal Occupant' : 'Dasha Lord',
          planet: role.planet,
          tone: disruptive ? 'Dharmic Pivot' : 'Supportive',
          note: disruptive
            ? `${roleLabel} lord ${role.planet} ties to your natal 73rd Navamsha (${meta73.functionalRole}) — fortune and breakthrough unlock via disruption (sudden role change, move, or mentor friction).`
            : `${roleLabel} lord ${role.planet} activates your natal 73rd Navamsha (9th house of fortune returning to D-9 Lagna/Moon) — prime Bhagyodaya potential during this Dasha.`,
        });
      }
    }
  }

  // Pre-check whether any slow malefic (Saturn, Rahu, Ketu, Mars) is currently inside a harsh sensitive zone
  const allZones = getAllSensitiveZones(sp);
  const slowMalefics = new Set<PlanetId>(['Saturn', 'Rahu', 'Ketu', 'Mars']);
  const harshZoneIds = new Set<SensitiveZoneId>([
    'drekkana_22',
    'navamsha_64',
    'navamsha_88',
    'navamsha_108',
  ]);
  const hasActiveSlowMaleficOnChart = transitPlanets.some(
    (tp) =>
      slowMalefics.has(tp.id) &&
      allZones.some(
        (z) => harshZoneIds.has(z.id) && isLongitudeInBand(tp.longitude, z.bandStartLon, z.bandEndLon),
      ),
  );

  // 3. DIRECT CHECK: Are Mahadasha, Antardasha, or Pratyantardasha lords transiting
  //    22nd Drekkana, 55th, 64th, 73rd, 88th, or 108th Navamsha RIGHT NOW?
  const dashaLordLiveStatuses: DashaLordTransitStatusRow[] = [];
  const dashaLordActiveHits: DashaLordSensitiveTransitHit[] = [];
  const dashaLordIdSet = new Set<PlanetId>(checkedRoles.map((r) => r.role.planet));

  for (const { roleLabel, role } of checkedRoles) {
    const tp = transitById.get(role.planet);
    if (!tp) continue;

    const normLon = normalizeDegrees(tp.longitude);
    const tSignIdx = Math.floor(normLon / 30) % 12;
    const tSignName = SIGNS[tSignIdx].english;
    const tDegFormatted = formatDegreeMin(normLon % 30);
    const isRetro = Boolean(tp.isRetrograde);
    const natalPos = natalById.get(role.planet);

    const hitsForRole: DashaLordSensitiveTransitHit[] = [];
    let nearestZoneLabel = '';
    let nearestDistanceDeg = 180;

    for (const zone of allZones) {
      const dist = distanceToBandDegrees(normLon, zone.bandStartLon, zone.bandEndLon);
      const zoneShort = getZoneShortName(zone.id);
      if (dist < nearestDistanceDeg) {
        nearestDistanceDeg = dist;
        nearestZoneLabel = `${zoneShort} (${zone.referenceBasis}, ${zone.zodiacSignName} ${zone.degreeBandFormatted})`;
      }

      if (dist === 0) {
        const hit = buildDashaLordSensitiveHit({
          dashaRole: roleLabel,
          planet: role.planet,
          zone,
          transitLon: normLon,
          isRetrograde: isRetro,
          natalPos,
          natalById,
          ashtakavarga,
          mdPlanet,
          adPlanet,
          hasActiveSlowMaleficOnChart,
        });
        hitsForRole.push(hit);
        dashaLordActiveHits.push(hit);

        const baseWeight =
          roleLabel === 'Mahadasha'
            ? 9
            : roleLabel === 'Antardasha'
              ? 7
              : roleLabel === 'Pratyantardasha'
                ? 5
                : 3;
        if (zone.id === 'drekkana_22' || zone.id === 'navamsha_64') {
          const penalty =
            baseWeight +
            (hit.isRetrograde && role.planet !== 'Rahu' && role.planet !== 'Ketu' ? 2 : 0) +
            (hit.isAlsoNatalLordOfZone ? 2 : 0);
          scoreDelta -= penalty;
        } else if (zone.id === 'navamsha_73') {
          const meta = hit.bhagyodayaMeta;
          const isDisruptive = hit.severity === 'Disruptive Bhagyodaya';
          let boost = isDisruptive
            ? 2
            : roleLabel === 'Mahadasha'
              ? 8
              : roleLabel === 'Antardasha'
                ? 6
                : roleLabel === 'Pratyantardasha'
                  ? 4
                  : 3;
          if (!isDisruptive && meta?.functionalRole === 'Yogakaraka') boost += 2;
          if (meta?.ashtakavargaSupport === 'Amplified (Strong BAV & SAV)') boost += 2;
          else if (meta?.ashtakavargaSupport === 'Muted / Heavy Effort (Low Bindus)') boost -= 2;
          scoreDelta += Math.max(0, boost);
        } else if (zone.id === 'navamsha_55') {
          const pMeta = hit.pressurePointMeta;
          if (role.planet === 'Jupiter' || role.planet === 'Venus') {
            let boost =
              roleLabel === 'Mahadasha'
                ? 6
                : roleLabel === 'Antardasha'
                  ? 5
                  : roleLabel === 'Pratyantardasha'
                    ? 3
                    : 2;
            if (pMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)') boost += 2;
            scoreDelta += boost;
          } else if (role.planet === 'Saturn' || role.planet === 'Mars' || role.planet === 'Sun' || role.planet === 'Rahu' || role.planet === 'Ketu') {
            let penalty =
              roleLabel === 'Mahadasha'
                ? 6
                : roleLabel === 'Antardasha'
                  ? 5
                  : roleLabel === 'Pratyantardasha'
                    ? 3
                    : 2;
            if (pMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)') penalty = Math.max(1, penalty - 2);
            else if (pMeta?.ashtakavargaFilter === 'Sharpened Friction (0–2 BAV)') penalty += 2;
            scoreDelta -= penalty;
          }
        } else if (zone.id === 'navamsha_88') {
          const pMeta = hit.pressurePointMeta;
          if (role.planet === 'Jupiter') {
            scoreDelta -= pMeta?.ashtakavargaFilter === 'Sharpened Friction (0–2 BAV)' ? 2 : 1;
          } else {
            let penalty =
              role.planet === 'Saturn' || role.planet === 'Rahu' || role.planet === 'Mars' || role.planet === 'Ketu'
                ? baseWeight
                : Math.max(3, baseWeight - 2);
            if (zone.referenceBasis === 'Moon') penalty += 1; // notoriously sensitive from Moon
            if (pMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)') penalty = Math.max(2, penalty - 3);
            else if (pMeta?.ashtakavargaFilter === 'Sharpened Friction (0–2 BAV)') penalty += 2;
            scoreDelta -= penalty;
          }
        } else if (zone.id === 'navamsha_108') {
          const pMeta = hit.pressurePointMeta;
          if (role.planet === 'Jupiter') {
            scoreDelta += pMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)' ? 3 : 1;
          } else {
            let penalty =
              role.planet === 'Saturn' || role.planet === 'Rahu' || role.planet === 'Ketu'
                ? Math.max(4, baseWeight - 1)
                : Math.max(3, baseWeight - 3);
            if (pMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)') penalty = Math.max(1, penalty - 3);
            else if (pMeta?.ashtakavargaFilter === 'Sharpened Friction (0–2 BAV)') penalty += 2;
            scoreDelta -= penalty;
          }
        }

        const triggerTone: 'Supportive' | 'Dharmic Pivot' | 'Watchful' =
          hit.zoneId === 'navamsha_73'
            ? hit.severity === 'Bhagyodaya Trigger'
              ? 'Supportive'
              : 'Dharmic Pivot'
            : hit.zoneId === 'navamsha_55' && (role.planet === 'Jupiter' || role.planet === 'Venus')
              ? 'Supportive'
              : (hit.zoneId === 'navamsha_88' || hit.zoneId === 'navamsha_108') && role.planet === 'Jupiter'
                ? 'Dharmic Pivot'
                : 'Watchful';

        activeTriggers.push({
          pointLabel: `${roleLabel} Lord → ${hit.zoneName} (${hit.referenceBasis})`,
          triggerType: 'Transit Contact',
          planet: role.planet,
          tone: triggerTone,
          note: `${hit.headline}. ${hit.bluntPrediction}`,
        });
      }
    }

    dashaLordLiveStatuses.push({
      dashaRole: roleLabel,
      planet: role.planet,
      transitSignName: tSignName,
      transitDegreeFormatted: tDegFormatted,
      isRetrograde: isRetro,
      activeHits: hitsForRole,
      nearestZoneLabel,
      nearestDistanceDeg,
    });
  }

  // 4. Secondary check: Non-Dasha-lord slow movers (Saturn, Jupiter, Rahu, Ketu) & Mars
  //    Full pressure-point hit cards for slow movers crossing 55th, 88th, or 108th Navamsha!
  const backgroundSlowMoverHits: DashaLordSensitiveTransitHit[] = [];
  const slowOrSharp = new Set<PlanetId>(['Saturn', 'Jupiter', 'Rahu', 'Ketu', 'Mars']);
  const pressureZones = [
    sp.navamsha55FromLagna,
    sp.navamsha55FromMoon,
    sp.navamsha88FromLagna,
    sp.navamsha88FromMoon,
    sp.navamsha108FromLagna,
    sp.navamsha108FromMoon,
  ];

  for (const tp of transitPlanets) {
    if (!slowOrSharp.has(tp.id) || dashaLordIdSet.has(tp.id)) continue;
    const isBenefic = tp.id === 'Jupiter';
    const isSlowMover = SLOW_MOVING_PLANETS.has(tp.id);

    // 4a. Pressure points (55th, 88th, 108th) for slow movers (Saturn, Jupiter, Rahu, Ketu)
    if (isSlowMover) {
      for (const pz of pressureZones) {
        if (isLongitudeInBand(tp.longitude, pz.bandStartLon, pz.bandEndLon)) {
          const hit = buildDashaLordSensitiveHit({
            dashaRole: 'Slow-Mover Transit',
            planet: tp.id,
            zone: pz,
            transitLon: tp.longitude,
            isRetrograde: Boolean(tp.isRetrograde),
            natalPos: natalById.get(tp.id),
            natalById,
            ashtakavarga,
            mdPlanet,
            adPlanet,
            hasActiveSlowMaleficOnChart,
          });
          backgroundSlowMoverHits.push(hit);

          const pMeta = hit.pressurePointMeta;
          const synced = pMeta?.dashaSynchronized ?? false;
          const cushioned = pMeta?.ashtakavargaFilter === 'Cushioned / Maximized (4+ BAV)';
          const sharpened = pMeta?.ashtakavargaFilter === 'Sharpened Friction (0–2 BAV)';

          if (pz.id === 'navamsha_55') {
            if (isBenefic) {
              scoreDelta += synced ? (cushioned ? 5 : 4) : 2;
            } else {
              let pen = synced ? 4 : 2;
              if (cushioned) pen = Math.max(1, pen - 1);
              else if (sharpened) pen += 1;
              scoreDelta -= pen;
            }
          } else if (pz.id === 'navamsha_88') {
            if (isBenefic) {
              scoreDelta -= synced ? 1 : 0;
            } else {
              let pen = synced ? 5 : 2;
              if (cushioned) pen = Math.max(1, pen - 2);
              else if (sharpened) pen += 2;
              scoreDelta -= pen;
            }
          } else if (pz.id === 'navamsha_108') {
            if (isBenefic) {
              scoreDelta += synced ? 2 : 1;
            } else {
              let pen = synced ? 4 : 2;
              if (cushioned) pen = Math.max(1, pen - 2);
              else if (sharpened) pen += 1;
              scoreDelta -= pen;
            }
          }

          activeTriggers.push({
            pointLabel: `Slow-Mover ${tp.id} → ${hit.zoneName} (${hit.referenceBasis})`,
            triggerType: 'Transit Contact',
            planet: tp.id,
            tone:
              pz.id === 'navamsha_55' && isBenefic
                ? 'Supportive'
                : isBenefic
                  ? 'Dharmic Pivot'
                  : 'Watchful',
            note: `${hit.headline}. ${hit.bluntPrediction}`,
          });
        }
      }
    }

    // 4b. Background 22nd / 64th / 73rd triggers
    if (
      isLongitudeInBand(
        tp.longitude,
        sp.drekkana22FromLagna.bandStartLon,
        sp.drekkana22FromLagna.bandEndLon,
      ) ||
      isLongitudeInBand(
        tp.longitude,
        sp.drekkana22FromMoon.bandStartLon,
        sp.drekkana22FromMoon.bandEndLon,
      )
    ) {
      scoreDelta += isBenefic ? 0 : -4;
      activeTriggers.push({
        pointLabel: '22nd Drekkana Transit',
        triggerType: 'Transit Contact',
        planet: tp.id,
        tone: isBenefic ? 'Dharmic Pivot' : 'Watchful',
        note: isBenefic
          ? `Background transiting Jupiter crosses your 22nd Drekkana — cushions catastrophic ruin, though financial or metabolic overconfidence still gets tested.`
          : `Background transiting ${tp.id} crosses your 22nd Drekkana (${sp.drekkana22FromLagna.zodiacSignName} ${sp.drekkana22FromLagna.degreeBandFormatted}) — real risk of fatigue, sudden obstacles, medical strain, or sharp setbacks even though ${tp.id} is not an active MD/AD/PD lord.`,
      });
    }

    if (
      isLongitudeInBand(
        tp.longitude,
        sp.navamsha64FromMoon.bandStartLon,
        sp.navamsha64FromMoon.bandEndLon,
      ) ||
      isLongitudeInBand(
        tp.longitude,
        sp.navamsha64FromLagna.bandStartLon,
        sp.navamsha64FromLagna.bandEndLon,
      )
    ) {
      scoreDelta += isBenefic ? 0 : -4;
      activeTriggers.push({
        pointLabel: '64th Navamsha Transit',
        triggerType: 'Transit Contact',
        planet: tp.id,
        tone: isBenefic ? 'Dharmic Pivot' : 'Watchful',
        note: isBenefic
          ? `Background transiting Jupiter touches your 64th Navamsha — softens emotional shock, though overstretched family or financial promises still get called out.`
          : `Background transiting ${tp.id} crosses your 64th Navamsha — heavy emotional/domestic pressure, unexpected reversals, or health vulnerability in the background.`,
      });
    }

    if (
      isLongitudeInBand(
        tp.longitude,
        sp.navamsha73FromLagna.bandStartLon,
        sp.navamsha73FromLagna.bandEndLon,
      ) ||
      isLongitudeInBand(
        tp.longitude,
        sp.navamsha73FromMoon.bandStartLon,
        sp.navamsha73FromMoon.bandEndLon,
      )
    ) {
      scoreDelta += isBenefic ? 3 : -2;
      activeTriggers.push({
        pointLabel: '73rd Navamsha Transit',
        triggerType: 'Transit Contact',
        planet: tp.id,
        tone: isBenefic ? 'Supportive' : 'Watchful',
        note: isBenefic
          ? `Background transiting Jupiter illuminates your 73rd Navamsha (${sp.navamsha73FromLagna.zodiacSignName}) — opens real mentorship, travel, and destiny advancement if you outgrow stale roles.`
          : `Background transiting ${tp.id} hits your 73rd Navamsha (${sp.navamsha73FromLagna.zodiacSignName}) — pressure on bosses, father, luck, or career stability (12th from 10th).`,
      });
    }
  }

  // 5. Scan full period trajectories for MD / AD / PD lords crossing all 6 sensitive zones inside [start, end]
  const periodTransitHitWindows = scanTrajectoriesForSensitiveWindows(
    sp,
    periodTrajectories,
    natalById,
    transitDateIso,
    ashtakavarga,
    mdPlanet,
    adPlanet,
  );
  const scanNotes = periodTrajectories
    .map((t) => t.scanNote)
    .filter((n): n is string => Boolean(n));
  const periodScanNote = scanNotes.length > 0 ? Array.from(new Set(scanNotes)).join(' ') : null;

  // 6. Evaluate Extended Zodiac Special Points (Fixed Segments, Special Nakshatras, Bhrigu Bindu, Yogi/Avayogi, Special Drekkanas)
  const enrichedTransits = transitPlanets.map((tp) => {
    const norm = normalizeDegrees(tp.longitude);
    const signIndex = Math.floor(norm / 30) % 12;
    return {
      id: tp.id,
      longitude: norm,
      signIndex,
      signName: SIGNS[signIndex].english,
      isRetrograde: tp.isRetrograde,
    };
  });

  const specialPointEval = sp.zodiacSpecialPoints
    ? evaluateDashaSpecialPointSignals({
        bundle: sp.zodiacSpecialPoints,
        mdPlanet,
        adPlanet,
        pdPlanet,
        sdPlanet,
        natalPlanets,
        transitPlanets: enrichedTransits,
        ashtakavarga,
        transitDateIso,
        periodStartIso,
        periodEndIso,
        periodTrajectories,
      })
    : { signals: [], scoreDelta: 0 };

  const specialPointSignals = specialPointEval.signals;
  scoreDelta += specialPointEval.scoreDelta;

  for (const sig of specialPointSignals.slice(0, 6)) {
    activeTriggers.push({
      pointLabel: sig.label,
      triggerType: sig.category.includes('Transit') ? 'Transit Contact' : 'Dasha Lord',
      planet: sig.planet,
      tone:
        sig.tone === 'Supportive'
          ? 'Supportive'
          : sig.tone === 'Turning Point'
            ? 'Dharmic Pivot'
            : 'Watchful',
      note: `${sig.headline}. ${sig.detail}`,
    });
  }

  // Clamp score delta honestly (-18 to +14)
  scoreDelta = Math.max(-18, Math.min(14, scoreDelta));

  // Build top-level verdict banner
  let bluntVerdictBanner: string | null = null;
  const syncedSlowHits = backgroundSlowMoverHits.filter(
    (h) => h.pressurePointMeta?.dashaSynchronized,
  );

  if (dashaLordActiveHits.length > 0) {
    const severeHits = dashaLordActiveHits.filter(
      (h) =>
        h.zoneId === 'drekkana_22' ||
        h.zoneId === 'navamsha_64' ||
        (h.zoneId === 'navamsha_88' && h.planet !== 'Jupiter') ||
        (h.zoneId === 'navamsha_108' && h.severity === 'Severe Warning') ||
        (h.zoneId === 'navamsha_55' && h.severity === 'Severe Warning'),
    );
    const bhagyodayaHits = dashaLordActiveHits.filter((h) => h.zoneId === 'navamsha_73');
    const pressureHits = dashaLordActiveHits.filter(
      (h) => isPressurePointZone(h.zoneId) && !severeHits.includes(h),
    );

    if (severeHits.length > 0) {
      const hitList = severeHits
        .map((h) => `${h.dashaRole} lord ${h.planet} in ${h.zoneName} (${h.referenceBasis})`)
        .join('; ');
      const bhagTail =
        bhagyodayaHits.length > 0
          ? ` Concurrent 73rd Navamsha Bhagyodaya also firing (${bhagyodayaHits.map((b) => `${b.dashaRole} ${b.planet}`).join(', ')}).`
          : '';
      bluntVerdictBanner = `DIRECT SENSITIVE TRANSIT WARNING (${transitDateIso ?? 'Selected Date'}): ${hitList}. Do not treat this as a normal stretch — active time-lord transits over 22nd Drekkana, 64th, 88th Vainashika, or heavy 55th/108th Navamshas deliver blunt setbacks, workplace/domestic disruption, health strain, or sudden friction if you stay careless.${bhagTail}`;
    } else if (bhagyodayaHits.length > 0) {
      const hitList = bhagyodayaHits
        .map((h) => `${h.dashaRole} lord ${h.planet} in 73rd Navamsha (${h.referenceBasis})`)
        .join('; ');
      const anyDisruptive = bhagyodayaHits.some((h) => h.severity === 'Disruptive Bhagyodaya');
      bluntVerdictBanner = anyDisruptive
        ? `DISRUPTIVE BHAGYODAYA TRIGGER (${transitDateIso ?? 'Selected Date'}): ${hitList}. Primary 9th-house + D-9 destiny breakthrough is active, but because a 6th/8th/12th functional malefic or D-1/D-9 debilitated lord drives it, fortune unlocks through a shakeup (sudden job change, unexpected move, or mentor/elder friction).`
        : `BHAGYODAYA (RISE OF FORTUNE) TRIGGER (${transitDateIso ?? 'Selected Date'}): ${hitList}. Your active Dasha lord aligns simultaneously with your D-1 9th house of fortune and D-9 core destiny point — prime breakthrough and grace window.`;
    } else if (pressureHits.length > 0) {
      const hitList = pressureHits
        .map((h) => `${h.dashaRole} lord ${h.planet} in ${h.zoneName} (${h.referenceBasis})`)
        .join('; ');
      bluntVerdictBanner = `SENSITIVE NAVAMSHA PRESSURE POINT ACTIVE (${transitDateIso ?? 'Selected Date'}): ${hitList}. Dasha-backed activation of your 55th (Mirror/Partnership), 88th (Vainashika), or 108th (Karmic Closure) Navamsha is live — verify contracts, domestic peace, and BAV bindu cushion closely.`;
    }
  } else if (syncedSlowHits.length > 0) {
    const hitList = syncedSlowHits
      .map((h) => `${h.planet} in ${h.zoneName} (${h.referenceBasis})`)
      .join('; ');
    bluntVerdictBanner = `DASHA-SYNCHRONIZED SLOW-MOVER PRESSURE POINT (${transitDateIso ?? 'Selected Date'}): ${hitList}. Active MD/AD theme backs this slow-planet Navamsha crossing to deliver concrete life events rather than a passing mood.`;
  } else if (periodTransitHitWindows.length > 0) {
    const severeWindows = periodTransitHitWindows.filter(
      (w) =>
        w.zoneId === 'drekkana_22' ||
        w.zoneId === 'navamsha_64' ||
        (w.zoneId === 'navamsha_88' && w.planet !== 'Jupiter'),
    );
    const bhagWindows = periodTransitHitWindows.filter((w) => w.zoneId === 'navamsha_73');
    const pressureWindows = periodTransitHitWindows.filter(
      (w) => isPressurePointZone(w.zoneId) && !severeWindows.includes(w),
    );
    const firstKey = severeWindows[0] ?? pressureWindows[0] ?? periodTransitHitWindows[0];
    const bannerTiersLabel = sdRole ? 'MD/AD/PD/SD' : 'MD/AD/PD';
    bluntVerdictBanner =
      severeWindows.length > 0
        ? `PERIOD TRANSIT ALERT: Active ${bannerTiersLabel} lords are clear on ${transitDateIso ?? 'this date'}, but ${periodTransitHitWindows.length} direct sensitive crossing(s) occur inside this Dasha window (${severeWindows.length} harsh in 22nd/64th/88th${pressureWindows.length > 0 ? `, ${pressureWindows.length} in 55th/108th` : ''}${bhagWindows.length > 0 ? `, ${bhagWindows.length} in 73rd Bhagyodaya` : ''}) — starting with ${firstKey.dashaRole} lord ${firstKey.planet} crossing ${firstKey.zoneName} (${firstKey.referenceBasis}) on ${firstKey.startDateIso} → ${firstKey.endDateIso}.`
        : pressureWindows.length > 0
          ? `UPCOMING PRESSURE-POINT CROSSINGS: Active ${bannerTiersLabel} lords are clear on ${transitDateIso ?? 'this date'}, with ${periodTransitHitWindows.length} sensitive crossing(s) scheduled inside this period — starting with ${firstKey.dashaRole} lord ${firstKey.planet} crossing ${firstKey.zoneName} (${firstKey.referenceBasis}) on ${firstKey.startDateIso} → ${firstKey.endDateIso}.`
          : `UPCOMING BHAGYODAYA WINDOW(S): Active ${bannerTiersLabel} lords are clear on ${transitDateIso ?? 'this date'}, with ${bhagWindows.length} direct 73rd Navamsha rise-of-fortune crossing(s) scheduled inside this period — starting with ${firstKey.dashaRole} lord ${firstKey.planet} (${firstKey.referenceBasis}) on ${firstKey.startDateIso} → ${firstKey.endDateIso}.`;
  }

  const watchfulCount = activeTriggers.filter((t) => t.tone === 'Watchful').length;
  const supportiveCount = activeTriggers.filter(
    (t) => t.tone === 'Supportive' || t.tone === 'Dharmic Pivot',
  ).length;
  const summaryTiersLabel = sdRole ? 'MD/AD/PD/SD' : 'MD/AD/PD';

  const summary =
    dashaLordActiveHits.length > 0
      ? `${dashaLordActiveHits.some((h) => h.zoneId !== 'navamsha_73') ? 'BLUNT DASHA-LORD TRANSIT ALERT' : '73RD NAVAMSHA BHAGYODAYA ACTIVE'}: ${dashaLordActiveHits
          .map((h) => `${h.dashaRole} lord ${h.planet} is directly transiting your ${h.zoneName} (${h.referenceBasis}, ${h.bandZodiacSign} ${h.bandDegreeRange})`)
          .join('; ')}. ${dashaLordActiveHits[0].headline}.`
      : backgroundSlowMoverHits.length > 0
        ? `SLOW-MOVER NAVAMSHA AUDIT: ${backgroundSlowMoverHits
            .map((h) => `${h.planet} in ${h.zoneName} (${h.referenceBasis}${h.pressurePointMeta?.dashaSynchronized ? ', Dasha-synchronized' : ', unbacked background'})`)
            .join('; ')}.`
        : periodTransitHitWindows.length > 0
          ? `Tara Chakra (${mdPlanet}: ${mdRole.taraInfo.dashaTaraName} Tara${adRole ? `; ${adPlanet}: ${adRole.taraInfo.dashaTaraName} Tara` : ''}) + Sensitive Transit Audit: Active ${summaryTiersLabel} lords are clear on ${transitDateIso ?? 'selected date'}, but ${periodTransitHitWindows.length} direct crossing(s) of 22nd Drekkana / 55th / 64th / 73rd / 88th / 108th Navamshas occur during this Dasha window.`
          : activeTriggers.length === 0
            ? `Tara Chakra (${mdPlanet} in ${mdRole.taraInfo.dashaTaraName} Tara${adRole ? `, ${adPlanet} in ${adRole.taraInfo.dashaTaraName} Tara` : ''}) shows clear transit passage for active ${summaryTiersLabel} lords across 22nd Drekkana and the 55th, 64th, 73rd, 88th, and 108th Navamshas.`
            : `Tara Chakra & Sensitive Points (${mdPlanet}: ${mdRole.taraInfo.dashaTaraName} Tara${adRole ? `; ${adPlanet}: ${adRole.taraInfo.dashaTaraName} Tara` : ''}): ${supportiveCount} supportive/dharmic signal(s) and ${watchfulCount} watchful trigger(s). Active ${summaryTiersLabel} lords are clear of sensitive bands on ${transitDateIso ?? 'selected date'}.`;

  return {
    mdTaraName: mdRole.taraInfo.dashaTaraName,
    mdTaraNature: mdRole.taraInfo.dashaTaraNature,
    adTaraName: adRole ? adRole.taraInfo.dashaTaraName : null,
    adTaraNature: adRole ? adRole.taraInfo.dashaTaraNature : null,
    pdTaraName: pdRole ? pdRole.taraInfo.dashaTaraName : null,
    pdTaraNature: pdRole ? pdRole.taraInfo.dashaTaraNature : null,
    sdTaraName: sdRole ? sdRole.taraInfo.dashaTaraName : null,
    sdTaraNature: sdRole ? sdRole.taraInfo.dashaTaraNature : null,
    activeTriggers,
    dashaLordLiveStatuses,
    dashaLordActiveHits,
    backgroundSlowMoverHits,
    periodTransitHitWindows,
    specialPointSignals,
    periodScanNote,
    bluntVerdictBanner,
    scoreDelta,
    summary,
  };
}


