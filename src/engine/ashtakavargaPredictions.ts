import type {
  AshtakavargaCurrentDashaNote,
  AshtakavargaFlowAnalysis,
  AshtakavargaHeuristicVerdict,
  AshtakavargaHousePrediction,
  AshtakavargaKakshyaTimingRow,
  AshtakavargaKhandaAnalysis,
  AshtakavargaKhandaSegment,
  AshtakavargaLiveTransitNote,
  AshtakavargaOverallVerdict,
  AshtakavargaPlanetBand,
  AshtakavargaPlanetPrediction,
  AshtakavargaPredictionReport,
  AshtakavargaSavBand,
  AshtakavargaTimingIndicators,
  CalculationResult,
  DashaPeriod,
  DignityLevel,
  PlanetId,
  PlanetPosition,
  SaturnRekhaNakshatraAnalysis,
  SevenPlanetId,
  TransitOverlayResult,
  TransitPlanetOverlay,
  VimshopakaPlanetRow,
} from '../shared/types.ts';
import { NAKSHATRAS, SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';
import {
  buildBalancingAnalysis,
  buildConfluenceAnalysis,
  buildPavAnalysis,
  buildRemedialFocusAnalysis,
  buildZeroBinduAnalysis,
} from './ashtakavargaTechniques.ts';
import { buildMahanibandhaReadings } from './ashtakavargaMahanibandha.ts';
import { buildExecutiveBriefing } from './ashtakavargaExecutiveBrief.ts';

/**
 * Ashtakavarga Mahanibandha prediction synthesis.
 *
 * Deterministic, classical-heuristic layer built on the existing Bhinna/Sarva
 * Ashtakavarga, Shodhana, Pinda, Kakshya, Shadbala, Bhava Bala, Vimshopaka,
 * Vimshottari and live transit data. Every numeric score is a 0..100 relative
 * signal index for explanation, NOT a calibrated probability.
 */

export interface AshtakavargaPredictionInput {
  calcResult: CalculationResult;
  asOfDateIso?: string;
  transitOverlay?: TransitOverlayResult | null;
}

const HOUSE_TOPICS: Record<number, string> = {
  1: 'body, vitality, self, status and overall prosperity',
  2: 'wealth, speech, family, savings and resources',
  3: 'siblings, courage, communication, initiative and skills',
  4: 'mother, home, property, vehicles, relatives and comforts',
  5: 'children, intellect, learning, mantra, creativity and romance',
  6: 'enemies, debts, litigation, illness, wounds and service',
  7: 'spouse, partnerships, marriage, public dealings and travel',
  8: 'longevity, vulnerability, transformation, hidden matters and inheritance',
  9: 'fortune, dharma, father, Guru, higher learning and merit',
  10: 'career, karma, authority, reputation and public achievement',
  11: 'gains, income, friends, networks and fulfillment of desires',
  12: 'expenses, losses, foreign residence, sleep and moksha',
};

const DUSTHANA_HOUSES = new Set([6, 8, 12]);

const PLANET_KARAKA: Record<SevenPlanetId, string> = {
  Sun: 'father, authority, vitality, government and self-expression',
  Moon: 'mother, mind, emotional nourishment and public life',
  Mars: 'siblings, courage, land, property, energy and competition',
  Mercury: 'intellect, speech, commerce, learning, writing and analysis',
  Jupiter: 'children, wisdom, fortune, Guru, dharma and expansion',
  Venus: 'spouse, relationships, beauty, art, comforts, vehicles and diplomacy',
  Saturn: 'longevity, discipline, karma, labor, structures, service and endurance',
};

const DIGNITY_SCORES: Record<DignityLevel, number> = {
  Exalted: 1,
  Moolatrikona: 0.9,
  'Own Sign': 0.85,
  'Great Friend': 0.74,
  Friend: 0.64,
  Neutral: 0.5,
  Enemy: 0.3,
  'Great Enemy': 0.18,
  Debilitated: 0.08,
};

const NAKSHATRA_TRINES = [0, 9, 18] as const;

const KHANDA_SCHEME_META: ReadonlyArray<{
  index: 1 | 2 | 3;
  lifePhase: 'Early life' | 'Middle life' | 'Later life';
  signIndices: number[];
}> = [
  { index: 1, lifePhase: 'Early life', signIndices: [11, 0, 1, 2] },
  { index: 2, lifePhase: 'Middle life', signIndices: [3, 4, 5, 6] },
  { index: 3, lifePhase: 'Later life', signIndices: [7, 8, 9, 10] },
];

const KAKSHYA_TIMING_REFERENCE: AshtakavargaKakshyaTimingRow[] = [
  {
    planet: 'Sun',
    bhogaKalaText: '3 days 45 ghati',
    approxDuration: '≈3d 18h per kakshya',
    note: 'Mahanibandha Ch. 4: Sun remains in one 3°45′ kakshya for 3 days 45 ghati (1 ghati = 24 min).',
  },
  {
    planet: 'Moon',
    bhogaKalaText: '12 ghati 46 pala (alt. 17 ghati)',
    approxDuration: '≈5h 06m (alt. ≈6h 48m) per kakshya',
    note: 'Fast-moving; the natal-bindu Kakshya changes within a single day.',
  },
  {
    planet: 'Mars',
    bhogaKalaText: '5 days 3 ghati 36 pala (alt. 5d 37 ghati)',
    approxDuration: '≈5d 1h 26m (alt. ≈5d 14h 48m) per kakshya',
    note: 'Classical variants exist because Mars speeds up around the Sun (combustion).',
  },
  {
    planet: 'Mercury',
    bhogaKalaText: '3 days 17 ghati (alt. 3d 45 ghati)',
    approxDuration: '≈3d 6h 48m (alt. ≈3d 18h) per kakshya',
    note: 'Short and variable because Mercury’s speed changes through the year.',
  },
  {
    planet: 'Jupiter',
    bhogaKalaText: '1 month 18 days 54 ghati (alt. 45 ghati or 56 days)',
    approxDuration: '≈49 days (variants ≈49–56 days) per kakshya',
    note: 'Slow transit; one 3°45′ kakshya spans many weeks.',
  },
  {
    planet: 'Venus',
    bhogaKalaText: '3 days 5 ghati 51 pala (alt. 3d 45 ghati)',
    approxDuration: '≈3d 2h 20m (alt. ≈3d 18h) per kakshya',
    note: 'Short and variable because Venus’s speed changes around the Sun.',
  },
  {
    planet: 'Saturn',
    bhogaKalaText: '3 months 22 days 22 ghati (alt. 3m 22d)',
    approxDuration: '≈3m 22d 9h (alt. ≈3m 22d) per kakshya',
    note: 'Slow transit; the kakshya shifts roughly every 3–4 months.',
  },
];

export const ASHTAKAVARGA_METHODOLOGY_NOTE =
  'Deterministic synthesis of the existing Bhinna/Sarva Ashtakavarga, Trikona + Ekadhipatya Shodhana, Rashi/Graha/Sodhya Pinda, Kakshya map, Shadbala, Bhava Bala, Vimshopaka, natal dignity, current Vimshottari dasha and live transit overlay. Natural benefics are Jupiter, Venus, Mercury and the waxing Moon; natural malefics are Sun, Mars, Saturn, Rahu, Ketu and the waning Moon. House scores blend SAV band (inverted for 6/8/12), reduced SAV, house-lord BAV/dignity/Pinda, Bhava Bala and occupants. Planet scores blend own-sign BAV, Sodhya Pinda rank, dignity/combustion, Shadbala, Vimshopaka and total BAV.';

export const ASHTAKAVARGA_DISCLAIMER =
  'Classical heuristic indicators derived from Ashtakavarga Mahanibandha, BPHS and Phaladeepika. Scores are 0–100 relative signal indices for explanation and comparison only — they are NOT calibrated probabilities, medical/financial advice, or deterministic predictions. Free will, effort, dasha and transits qualify every indication; treat challenging periods as calls for pacing and preparation.';

const ASHTAKAVARGA_CITATIONS = [
  'Ashtakavarga Mahanibandha (Mukunda Daivagya; Hindi comm. Suresh Chandra Mishra): Ch. 3 (SAV bands, flow, Khanda life-thirds, Lagna bindus, Saturn Rekha), Ch. 4 (Kakshya transit & bhoga-kala), Ch. 5 (Graha-janya results), Ch. 6 (Bhava-janya results).',
  'Brihat Parashara Hora Shastra (BPHS) Ch. 66–72: Bhinna & Sarva Ashtakavarga, Trikona/Ekadhipatya Shodhana, Pinda Sadhana.',
  'BPHS Ch. 27 (Shadbala, Bhava Bala) & Ch. 46 (Vimshottari Dasha).',
  'Phaladeepika Ch. 26 (Gochara & Vedha).',
];

const HOUSE_BASIS =
  'Ashtakavarga Mahanibandha Ch. 3 (SAV bands & flow) and Ch. 6 (Bhava-janya results); BPHS Ch. 66–72 (Ashtakavarga) & Ch. 27 (Bhava Bala).';

const PLANET_BASIS =
  'Ashtakavarga Mahanibandha Ch. 5 (Graha-janya results) and Ch. 4 (Kakshya); BPHS Ch. 27 (Shadbala) & Ch. 71 (Shodhana & Pinda).';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function isSevenPlanet(id: string): id is SevenPlanetId {
  return (SEVEN_PLANETS as string[]).includes(id);
}

function toSevenPlanetId(label: string | null | undefined): SevenPlanetId | null {
  if (!label) return null;
  return isSevenPlanet(label) ? label : null;
}

function findActivePeriod(periods: DashaPeriod[] | undefined, dateIso: string): DashaPeriod | null {
  if (!periods || periods.length === 0) return null;
  return (
    periods.find((p) => p.startDateIso <= dateIso && dateIso < p.endDateIso) ??
    periods.find((p) => p.startDateIso <= dateIso && dateIso <= p.endDateIso) ??
    null
  );
}

function buildBeneficMap(planets: PlanetPosition[]): Record<PlanetId, boolean> {
  const sun = planets.find((p) => p.id === 'Sun');
  const moon = planets.find((p) => p.id === 'Moon');
  let moonWaxing = true;
  if (sun && moon) {
    const separation = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
    moonWaxing = separation < 180;
  }
  const map: Record<PlanetId, boolean> = {
    Sun: false,
    Moon: moonWaxing,
    Mars: false,
    Mercury: true,
    Jupiter: true,
    Venus: true,
    Saturn: false,
    Rahu: false,
    Ketu: false,
  };
  return map;
}

function computePindaRanks(
  ashtakavarga: CalculationResult['phase2']['ashtakavarga'],
): Record<SevenPlanetId, number> | null {
  const sodhita = ashtakavarga.sodhita;
  if (!sodhita) return null;
  const sorted = [...SEVEN_PLANETS].sort((a, b) => {
    const diff = sodhita.pindaByPlanet[b].sodhyaPinda - sodhita.pindaByPlanet[a].sodhyaPinda;
    if (diff !== 0) return diff;
    return SEVEN_PLANETS.indexOf(a) - SEVEN_PLANETS.indexOf(b);
  });
  const ranks = {} as Record<SevenPlanetId, number>;
  sorted.forEach((planet, idx) => {
    ranks[planet] = idx + 1;
  });
  return ranks;
}

function computeBavTotalRanks(
  ashtakavarga: CalculationResult['phase2']['ashtakavarga'],
): Record<SevenPlanetId, number> {
  const sorted = [...SEVEN_PLANETS].sort((a, b) => {
    const diff = ashtakavarga.bhinna[b].total - ashtakavarga.bhinna[a].total;
    if (diff !== 0) return diff;
    return SEVEN_PLANETS.indexOf(a) - SEVEN_PLANETS.indexOf(b);
  });
  const ranks = {} as Record<SevenPlanetId, number>;
  sorted.forEach((planet, idx) => {
    ranks[planet] = idx + 1;
  });
  return ranks;
}

function buildFlowAnalysis(sarvaSigns: number[], lagnaSignIndex: number): AshtakavargaFlowAnalysis {
  const byHouse = (house: number): number => sarvaSigns[(lagnaSignIndex + house - 1) % 12];
  const h1 = byHouse(1);
  const h10 = byHouse(10);
  const h11 = byHouse(11);
  const h12 = byHouse(12);

  const eleventhExceedsTenth = h11 > h10;
  const twelfthBelowEleventh = h12 < h11;
  const firstExceedsTwelfth = h1 > h12;
  const favorableCount = [eleventhExceedsTenth, twelfthBelowEleventh, firstExceedsTwelfth].filter(Boolean).length;
  const status: AshtakavargaFlowAnalysis['status'] =
    favorableCount === 3 ? 'Favorable' : favorableCount >= 2 ? 'Mixed' : 'Reverse';

  const checkText =
    `H11 (${h11}) ${eleventhExceedsTenth ? '>' : '≤'} H10 (${h10}), ` +
    `H12 (${h12}) ${twelfthBelowEleventh ? '<' : '≥'} H11 (${h11}), ` +
    `H1 (${h1}) ${firstExceedsTwelfth ? '>' : '≤'} H12 (${h12}).`;

  let headline: string;
  let interpretation: string;

  if (status === 'Favorable') {
    headline = 'SAV flow favorable — gains exceed career outflow, expenses stay below gains, and the Lagna is stronger than the 12th.';
    interpretation =
      `Mahanibandha Ch. 3 reads the SAV run from the 10th to the Lagna: ${checkText} ` +
      'All three conditions hold, so the classical flow is intact: income is read as exceeding career outlay, expenditure as contained below gains, and the Lagna as stronger than the 12th. Mahanibandha associates this with a comfortable, resourceful and honoured life.';
  } else if (status === 'Mixed') {
    headline = `SAV flow mixed — ${favorableCount} of 3 classical conditions hold (${checkText})`;
    interpretation =
      `Mahanibandha Ch. 3 reads the SAV run from the 10th to the Lagna: ${checkText} ` +
      `${favorableCount} of 3 conditions hold. The flow is mixed: gains and expenses can alternate, so financial and lifestyle planning should stay conservative during weak dasha/transit periods and lean on the stronger houses of the chart.`;
  } else {
    headline = 'SAV flow reversed — incoming gains do not clearly dominate career outflow and expense; classical caution for effortful returns.';
    interpretation =
      `Mahanibandha Ch. 3 reads the SAV run from the 10th to the Lagna: ${checkText} ` +
      'Fewer than two conditions hold, reversing the classical ideal. Mahanibandha warns this can manifest as hardship, expense drain or insufficient returns for effort. Treat it as a practical call for budgeting, pacing, avoiding over-leverage and building reserves during strong periods.';
  }

  return {
    h1,
    h10,
    h11,
    h12,
    checks: { eleventhExceedsTenth, twelfthBelowEleventh, firstExceedsTwelfth },
    favorableCount,
    status,
    headline,
    interpretation,
    citation:
      'Ashtakavarga Mahanibandha (Mukunda Daivagya, comm. Suresh Chandra Mishra), Ch. 3 (verse 12 — 10th-to-Lagna SAV flow); Brahma-yamala quotation cited therein.',
  };
}

export function classifyKhandaYoga(a: number, b: number, c: number): { name: string; description: string } {
  const max = Math.max(a, b, c);
  const min = Math.min(a, b, c);

  if (max - min <= 3) {
    return {
      name: 'Bheri / Sarvanga',
      description:
        'All three life thirds are equal or nearly equal, classically read as broadly even comfort and prosperity through life (Bheri / Sarvanga yoga).',
    };
  }
  if (a < b && b < c) {
    return {
      name: 'Bahula',
      description:
        'Each later third exceeds the previous one, classically read as growing comfort and prosperity with age (Bahula yoga).',
    };
  }
  if (b > a && b > c) {
    return {
      name: 'Bhaddala',
      description:
        'The middle third is highest, classically read as an interest in music, dance and arts with prosperity in middle life (Bhaddala yoga).',
    };
  }
  if (b < a && b < c) {
    if (c >= a) {
      return {
        name: 'Damara',
        description:
          'The middle third is lowest while the later third is strong, classically read as greater comfort in later life (Damara yoga).',
      };
    }
    return {
      name: 'Veena',
      description:
        'The first third is highest, the middle lowest and the later third in between, classically read as strong early promise, a middle-life dip and moderate later life (Veena yoga).',
    };
  }
  if (a > b && b > c) {
    return {
      name: 'Airawata',
      description:
        'The first third is highest and the later third lowest, classically read as strong early life followed by a lower later share (Airawata yoga).',
    };
  }
  if (a < b && b === c) {
    return {
      name: 'Vapi',
      description:
        'The first third is smallest while the other two are equal, classically read as a smaller early share with steadier middle and later life (Vapi yoga).',
    };
  }
  return {
    name: 'Mixed / Unnamed',
    description:
      'The distribution does not match one of the named Mahanibandha patterns; read the relative khanda shares directly.',
  };
}

function buildKhandaAnalysis(
  sarvaSigns: number[],
  planets: PlanetPosition[],
  beneficMap: Record<PlanetId, boolean>,
): AshtakavargaKhandaAnalysis {
  const sums = KHANDA_SCHEME_META.map((meta) =>
    meta.signIndices.reduce((acc, signIndex) => acc + sarvaSigns[signIndex], 0),
  );
  const total = sums.reduce((acc, v) => acc + v, 0);
  const max = Math.max(...sums);
  const min = Math.min(...sums);

  const strongestSegment = (sums.indexOf(max) + 1) as 1 | 2 | 3;
  const weakestSegment = (sums.indexOf(min) + 1) as 1 | 2 | 3;

  const segments: AshtakavargaKhandaSegment[] = KHANDA_SCHEME_META.map((meta, idx) => {
    const savSum = sums[idx];
    const sharePct = total > 0 ? (savSum / total) * 100 : 0;
    const signs = meta.signIndices.map((s) => SIGNS[s].english);
    const occupants = planets.filter((p) => meta.signIndices.includes(p.signIndex));
    const beneficPlanetCount = occupants.filter((p) => beneficMap[p.id]).length;
    const maleficPlanetCount = occupants.length - beneficPlanetCount;
    const relativeBand: AshtakavargaKhandaSegment['relativeBand'] =
      max === min ? 'Balanced' : savSum === max ? 'Highest' : savSum === min ? 'Lowest' : 'Middle';

    let note: string;
    if (occupants.length === 0) {
      note = 'No classical planets occupy these signs, so the bindu total is the main indicator for this life phase.';
    } else if (beneficPlanetCount > maleficPlanetCount) {
      note = `Benefic occupancy (${beneficPlanetCount} vs ${maleficPlanetCount} malefic) supports this life phase.`;
    } else if (maleficPlanetCount > beneficPlanetCount) {
      note = `Malefic occupancy (${maleficPlanetCount} vs ${beneficPlanetCount} benefic) suggests greater friction and effort in this phase.`;
    } else {
      note = 'Mixed benefic and malefic occupancy suggests a blend of ease and effort in this phase.';
    }

    return {
      index: meta.index,
      lifePhase: meta.lifePhase,
      signs,
      savSum,
      sharePct: Math.round(sharePct * 10) / 10,
      relativeBand,
      beneficPlanetCount,
      maleficPlanetCount,
      note,
    };
  });

  const yoga = classifyKhandaYoga(sums[0], sums[1], sums[2]);
  const strongestMeta = KHANDA_SCHEME_META[strongestSegment - 1];
  const weakestMeta = KHANDA_SCHEME_META[weakestSegment - 1];

  const occupantSummary = segments
    .map(
      (seg) =>
        `${seg.lifePhase}: ${seg.beneficPlanetCount} benefic / ${seg.maleficPlanetCount} malefic occupant(s) in ${seg.signs.join('–')}`,
    )
    .join('; ');

  const headline =
    `${strongestMeta.lifePhase} (Khanda ${strongestSegment}) carries the largest SAV share ` +
    `(${sums[strongestSegment - 1]} bindus, ${((sums[strongestSegment - 1] / total) * 100).toFixed(1)}%); ` +
    `pattern: ${yoga.name}.`;

  const interpretation =
    `The Mahanibandha rashi triad divides life into early (Pisces–Gemini), middle (Cancer–Libra) and later (Scorpio–Aquarius) thirds. ` +
    `The SAV distributes ${sums[0]} / ${sums[1]} / ${sums[2]} bindus (total ${total}); the highest share falls in Khanda ${strongestSegment} ` +
    `(${strongestMeta.lifePhase}) and the lightest in Khanda ${weakestSegment} (${weakestMeta.lifePhase}). ` +
    `${yoga.description} Occupancy by life third — ${occupantSummary}. ` +
    'The khanda totals describe the relative distribution of ease and effort across the life arc, not fixed chronological events.';

  return {
    scheme:
      'Mahanibandha rashi triad: Khanda 1 = Pisces–Aries–Taurus–Gemini (early life); Khanda 2 = Cancer–Leo–Virgo–Libra (middle life); Khanda 3 = Scorpio–Sagittarius–Capricorn–Aquarius (later life).',
    segments,
    total,
    strongestSegment,
    weakestSegment,
    yogaName: yoga.name,
    yogaNameNote:
      'Mahanibandha explicitly notes that these Ashtakavarga-derived yoga names (Bahula, Bhaddala, Bheri/Sarvanga, Damara, Veena, Airawata, Vapi) do not agree with older classical texts and that the naming is disputed. Use the label as a qualitative summary of the three bindu totals, not as a standalone prediction.',
    headline,
    interpretation,
    citation:
      'Ashtakavarga Mahanibandha (Mukunda Daivagya, comm. Suresh Chandra Mishra), Ch. 3 (Khanda/Prakarana — three life thirds and 120-rekha discussion); Deva-shala, Brahma-yamala quotations cited therein.',
  };
}

interface DashaChain {
  maha: DashaPeriod | null;
  antar: DashaPeriod | null;
  pratyantar: DashaPeriod | null;
  label: string;
}

function resolveCurrentDashaChain(calcResult: CalculationResult, dateIso: string): DashaChain {
  const vimshottari = calcResult.phase2?.multiDasha?.vimshottari ?? calcResult.vimshottari;
  const maha = findActivePeriod(vimshottari?.mahadashas, dateIso);
  const antar = maha?.children ? findActivePeriod(maha.children, dateIso) : null;
  const pratyantar = antar?.children ? findActivePeriod(antar.children, dateIso) : null;
  const label = [maha?.lord, antar?.lord, pratyantar?.lord].filter(Boolean).join(' – ') || 'Unavailable';
  return { maha, antar, pratyantar, label };
}

function normalizeTo27(value: number): number {
  return ((Math.trunc(value) - 1) % 27 + 27) % 27 + 1;
}

function buildSaturnRekha(
  lagnaSignIndex: number,
  saturnSignIndex: number,
  sarvaSigns: number[],
): Omit<SaturnRekhaNakshatraAnalysis, 'activeMaleficTransitWarning'> {
  // Mahanibandha Ch. 3 (author's worked example): count SAV rekhas from the
  // Lagna sign up to (but excluding) Saturn's natal sign. If Saturn is in the
  // Lagna sign itself, fall back to that single sign so the rule stays defined.
  const rawSpan = (saturnSignIndex - lagnaSignIndex + 12) % 12;
  const spanSigns = rawSpan === 0 ? 1 : rawSpan;
  let savSum = 0;
  for (let offset = 0; offset < spanSigns; offset++) {
    savSum += sarvaSigns[(lagnaSignIndex + offset) % 12];
  }
  const weightedSum = savSum * 7;
  const rawQuotient = Math.floor(weightedSum / 27);
  const rawRemainder = weightedSum % 27;

  // The text's author (Mukunda Daivagya) explicitly reads "labdhi" (quotient)
  // as the nakshatra number, reducing it again modulo 27 when it exceeds 27.
  // Some commentators read the remainder ("shesha") instead; we expose that
  // alternate reading alongside the primary one for transparency.
  const quotientMod27 = normalizeTo27(rawQuotient);
  const remainderNakshatraNumber = normalizeTo27(rawRemainder);
  const nakshatraNumber = quotientMod27;
  const nakshatraIndex = nakshatraNumber - 1;
  const nakshatraName = NAKSHATRAS[nakshatraIndex].name;

  const trineNakshatras = NAKSHATRA_TRINES.map((offset) => {
    const idx = (nakshatraIndex + offset) % 27;
    return {
      nakshatraNumber: idx + 1,
      nakshatraIndex: idx,
      nakshatraName: NAKSHATRAS[idx].name,
    };
  });

  const sensitiveNakshatraNames = [nakshatraName, ...trineNakshatras.slice(1).map((t) => t.nakshatraName)];

  const lagnaName = SIGNS[lagnaSignIndex].english;
  const saturnName = SIGNS[saturnSignIndex].english;
  const sameSign = rawSpan === 0;

  const note =
    `Mahanibandha Ch. 3 (Shani Rekha, verse 23) as read by its author: sum the SAV rekhas from the Lagna sign up to, but excluding, Saturn's natal sign ` +
    `(${lagnaName} → ${saturnName}${sameSign ? '; Saturn is in the Lagna sign, so the Lagna sign alone is used as a fallback' : `, ${spanSigns} sign(s)`} = ${savSum}). ` +
    `Multiply by 7 (= ${weightedSum}), divide by 27 → raw quotient ${rawQuotient}, raw remainder ${rawRemainder}. ` +
    `The author reads the quotient as the nakshatra (reduced modulo 27 when >27): ${rawQuotient} → #${nakshatraNumber} ${nakshatraName}; ` +
    `its trines are #${trineNakshatras[1].nakshatraNumber} (${trineNakshatras[1].nakshatraName}) and #${trineNakshatras[2].nakshatraNumber} (${trineNakshatras[2].nakshatraName}). ` +
    `Mahanibandha notes a commentator dispute: some read the remainder instead, which would give #${remainderNakshatraNumber} ${NAKSHATRAS[remainderNakshatraNumber - 1].name}. ` +
    'Malefic transits through the primary nakshatra or its trines are classically flagged as illness/sorrow-sensitive periods; the reverse Saturn→Lagna count is also permitted by the text. ' +
    'Treat this as a vigilance indicator only — never as a prediction of harm or death.';

  return {
    lagnaSignIndex,
    lagnaSignName: lagnaName,
    saturnSignIndex,
    saturnSignName: saturnName,
    spanSigns,
    savSum,
    weightedSum,
    rawQuotient,
    rawRemainder,
    quotientMod27,
    remainderNakshatraNumber,
    remainderNakshatraName: NAKSHATRAS[remainderNakshatraNumber - 1].name,
    nakshatraNumber,
    nakshatraIndex,
    nakshatraName,
    trineNakshatras,
    sensitiveNakshatraNames,
    note,
    citation:
      'Ashtakavarga Mahanibandha (Mukunda Daivagya, comm. Suresh Chandra Mishra), Ch. 3 (Shani Rekha Nakshatra — verse 23 and the author’s commentary on labdhi vs. shesha); Brahma-yamala quotation cited therein.',
  };
}

function buildLiveTransitNotes(
  transitPlanets: TransitPlanetOverlay[] | undefined,
  beneficMap: Record<PlanetId, boolean>,
  sensitiveNakshatraNames: string[],
): AshtakavargaLiveTransitNote[] {
  if (!transitPlanets || transitPlanets.length === 0) return [];

  return transitPlanets.map((tp) => {
    const isSensitiveNakshatra = sensitiveNakshatraNames.includes(tp.nakshatraName);
    const isBenefic = beneficMap[tp.id];
    const bavText = tp.bavBindus !== null ? `${tp.bavBindus}/8 BAV` : 'nodal (no BAV)';
    const kakshyaText =
      tp.kakshyaBinduPresent === null
        ? `${tp.kakshyaLord} kakshya (node — read via dispositor)`
        : `${tp.kakshyaLord} kakshya — ${
            tp.kakshyaBinduPresent
              ? 'natal bindu present, so this kakshya can deliver results'
              : 'no natal bindu, so this kakshya is muted per Mahanibandha Ch. 4'
          }`;
    const gocharaText = `${tp.gocharaVerdict}${tp.vedhaNote ? ` (${tp.vedhaNote})` : ''}`;
    const sensitiveText =
      isSensitiveNakshatra && !isBenefic
        ? ' Malefic transit on a Saturn Rekha sensitive nakshatra — treat as a vigilance and self-care signal.'
        : isSensitiveNakshatra
          ? ' Benefic transit on a Saturn Rekha sensitive nakshatra — the classical concern is cushioned.'
          : '';

    const note =
      `${tp.id} transits ${tp.signName} (H${tp.houseFromLagna} from Lagna, H${tp.houseFromMoon} from Moon): ` +
      `${bavText}, SAV ${tp.savBindus}; ${kakshyaText}. Gochara: ${gocharaText}.${sensitiveText}`;

    return {
      planet: tp.id,
      signName: tp.signName,
      houseFromLagna: tp.houseFromLagna,
      nakshatraName: tp.nakshatraName,
      bavBindus: tp.bavBindus,
      savBindus: tp.savBindus,
      kakshyaLord: tp.kakshyaLord,
      kakshyaBinduPresent: tp.kakshyaBinduPresent,
      gocharaVerdict: tp.gocharaVerdict,
      isSensitiveNakshatra,
      note,
    };
  });
}

function buildCurrentDashaNote(
  dateIso: string,
  chain: DashaChain,
  planetPredictions: AshtakavargaPlanetPrediction[],
): AshtakavargaCurrentDashaNote {
  const mahaPlanet = toSevenPlanetId(chain.maha?.lord);
  const antarPlanet = toSevenPlanetId(chain.antar?.lord);
  const pratyantarPlanet = toSevenPlanetId(chain.pratyantar?.lord);
  const byPlanet = new Map(planetPredictions.map((p) => [p.planet, p]));
  const mahaPrediction = mahaPlanet ? byPlanet.get(mahaPlanet) ?? null : null;

  const parts: string[] = [];
  if (chain.maha) {
    parts.push(`Current Vimshottari period on ${dateIso}: ${chain.label}.`);
    if (mahaPrediction) {
      const delivery =
        mahaPrediction.strengthBand === 'Strong'
          ? 'its karakas are classically well positioned to deliver during this period'
          : mahaPrediction.strengthBand === 'Moderate'
            ? 'its karakas receive mixed support and depend on the sub-period and transits'
            : 'its karakas are under strain, so pace ambitions and rely on supporting periods';
      parts.push(
        `Mahadasha lord ${mahaPrediction.planet} carries a ${mahaPrediction.strengthBand} Ashtakavarga planet index (${mahaPrediction.verdictScore}/100 heuristic); ${delivery}.`,
      );
    } else {
      parts.push(
        `The Mahadasha lord ${chain.maha.lord} is a node; BAV scoring covers the seven planets, so read the nodal period through its dispositor, transits and the natal house it occupies.`,
      );
    }
  } else {
    parts.push(`No active Vimshottari period could be resolved for ${dateIso}.`);
  }

  if (chain.antar) {
    const antarPrediction = antarPlanet ? byPlanet.get(antarPlanet) ?? null : null;
    if (antarPrediction) {
      parts.push(
        `Antardasha lord ${antarPrediction.planet} (${antarPrediction.strengthBand}, ${antarPrediction.verdictScore}/100) colours the current sub-period through ${PLANET_KARAKA[antarPrediction.planet]}.`,
      );
    } else {
      parts.push(`Antardasha lord ${chain.antar.lord} sets the current sub-period tone.`);
    }
  }
  if (chain.pratyantar) {
    parts.push(
      pratyantarPlanet
        ? `Pratyantardasha lord ${pratyantarPlanet} sets the immediate tone through ${PLANET_KARAKA[pratyantarPlanet]}.`
        : `Pratyantardasha lord ${chain.pratyantar.lord} sets the immediate tone.`,
    );
  }

  return {
    dateIso,
    mahaLord: chain.maha?.lord ?? null,
    antarLord: chain.antar?.lord ?? null,
    pratyantarLord: chain.pratyantar?.lord ?? null,
    label: chain.label,
    mahaPlanet,
    mahaPlanetBand: mahaPrediction?.strengthBand ?? null,
    summary: parts.join(' '),
  };
}

export function buildAshtakavargaPredictionReport(
  input: AshtakavargaPredictionInput,
): AshtakavargaPredictionReport {
  const { calcResult, transitOverlay } = input;
  const asOfDateIso = input.asOfDateIso ?? new Date().toISOString().slice(0, 10);
  const ashtakavarga = calcResult.phase2.ashtakavarga;
  const sodhita = ashtakavarga.sodhita ?? null;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const planets = calcResult.planets;
  const beneficMap = buildBeneficMap(planets);
  const pindaRanks = computePindaRanks(ashtakavarga);
  const bavTotalRanks = computeBavTotalRanks(ashtakavarga);
  const shadbalaByPlanet = new Map(calcResult.phase2.shadbala.map((row) => [row.planet, row]));
  const vimshopakaByPlanet = new Map<SevenPlanetId, VimshopakaPlanetRow>(
    calcResult.phase2.vimshopaka.map((row) => [row.planet, row]),
  );
  const bhavaRows = calcResult.phase2.bhavaBala ?? [];
  const transitPlanets = transitOverlay?.planets ?? [];
  const dashaChain = resolveCurrentDashaChain(calcResult, asOfDateIso);

  const flow = buildFlowAnalysis(ashtakavarga.sarva.signs, lagnaSignIndex);
  const khanda = buildKhandaAnalysis(ashtakavarga.sarva.signs, planets, beneficMap);

  // -------------------------------------------------------------------------
  // 1. Twelve-house (Bhava-janya) predictions
  // -------------------------------------------------------------------------
  const houses: AshtakavargaHousePrediction[] = [];
  for (let house = 1; house <= 12; house++) {
    const signIndex = (lagnaSignIndex + house - 1) % 12;
    const signName = SIGNS[signIndex].english;
    const houseLord = SIGNS[signIndex].lord as SevenPlanetId;
    const houseLordPos = planets.find((p) => p.id === houseLord);
    const isDusthana = DUSTHANA_HOUSES.has(house);

    const savBindus = ashtakavarga.sarva.signs[signIndex];
    const savBand: AshtakavargaSavBand =
      savBindus >= 30 ? 'Excellent' : savBindus >= 25 ? 'Middling' : 'Lean';
    const reducedSavBindus = sodhita ? sodhita.sodhitaSarva.signs[signIndex] : null;
    const reducedSavTransitEfficacy = sodhita ? sodhita.transitEfficacyBySign[signIndex] : null;

    const lordBav = ashtakavarga.bhinna[houseLord].signs[signIndex];
    const lordPindaRow = sodhita ? sodhita.pindaByPlanet[houseLord] : null;
    const lordPinda = lordPindaRow ? lordPindaRow.sodhyaPinda : null;
    const lordPindaRank = pindaRanks ? pindaRanks[houseLord] : null;

    const occupantsPositions = planets.filter((p) => p.signIndex === signIndex);
    const occupants = occupantsPositions.map((p) => p.id);
    const beneficOccupants = occupants.filter((id) => beneficMap[id]);
    const maleficOccupants = occupants.filter((id) => !beneficMap[id]);

    const bhavaRow = bhavaRows.find((row) => row.house === house);

    const houseLordDignity: DignityLevel = houseLordPos?.dignity ?? 'Neutral';
    const houseLordIsCombust = houseLordPos?.isCombust ?? false;

    // --- SAV component (benefic houses want high bindus; dusthanas want low) ---
    const savScore = isDusthana ? clamp01((36 - savBindus) / 16) : clamp01((savBindus - 20) / 16);

    // --- Reduced SAV component relative to its own mean ---
    let reducedScore = 0.5;
    if (sodhita && reducedSavBindus !== null) {
      const mean = sodhita.sodhitaSarva.total / 12;
      if (mean > 0) {
        const rel = reducedSavBindus / mean;
        reducedScore = isDusthana ? clamp01((2 - rel) / 2) : clamp01(rel / 2);
      }
    }

    const lordBavScore = clamp01((lordBav - 1) / 6);
    const lordDignityScore = DIGNITY_SCORES[houseLordDignity];
    const pindaScore = lordPindaRank ? (7 - lordPindaRank) / 6 : 0.5;
    const bhavaScore = bhavaRow
      ? bhavaRow.strengthBand === 'Strong'
        ? 1
        : bhavaRow.strengthBand === 'Moderate'
          ? 0.6
          : 0.25
      : 0.5;

    // --- Occupant modifiers (classical benefic/malefic & dusthana reversal) ---
    let occupantDelta = 0;
    for (const occ of occupantsPositions) {
      const isBenefic = beneficMap[occ.id];
      const dScore = DIGNITY_SCORES[occ.dignity];
      const combustionFactor = occ.isCombust ? 0.5 : 1;
      if (!isDusthana) {
        if (isBenefic) {
          occupantDelta += (0.05 + 0.04 * dScore) * combustionFactor;
        } else if (dScore >= 0.8) {
          // Dignified malefic in own/exalted/moolatrikona sign acts constructively
          occupantDelta += 0.015;
        } else if (dScore >= 0.64) {
          occupantDelta -= 0.025;
        } else {
          occupantDelta -= 0.06;
        }
      } else if (!isBenefic) {
        // Malefic in 6/8/12 destroys the evil of the dusthana — classically protective
        occupantDelta += 0.06 + 0.03 * dScore;
      } else {
        // Benefic nourishes the dusthana itself — mixed signature
        occupantDelta -= 0.035 * combustionFactor;
      }
    }
    occupantDelta = Math.max(
      isDusthana ? -0.12 : -0.18,
      Math.min(isDusthana ? 0.25 : 0.2, occupantDelta),
    );

    const components: Array<{ weight: number; value: number }> = [
      { weight: 0.34, value: savScore },
      { weight: 0.18, value: lordBavScore },
      { weight: 0.12, value: lordDignityScore },
      { weight: 0.1, value: pindaScore },
    ];
    if (bhavaRow) components.push({ weight: 0.14, value: bhavaScore });
    if (sodhita) components.push({ weight: 0.12, value: reducedScore });
    const weightSum = components.reduce((sum, c) => sum + c.weight, 0);
    let baseScore = components.reduce((sum, c) => sum + c.value * c.weight, 0) / weightSum;
    baseScore += occupantDelta;
    if (houseLordIsCombust) baseScore -= 0.04;

    const verdictScore = Math.round(clamp01(baseScore) * 100);
    const verdict: AshtakavargaHeuristicVerdict =
      verdictScore >= 64 ? 'Strong' : verdictScore >= 42 ? 'Moderate' : 'Watchful';

    // --- Contextual activation lines ---
    const activations: string[] = [];
    if (dashaChain.maha?.lord === houseLord) {
      activations.push(`Current Mahadasha lord ${houseLord} directly activates this house.`);
    } else if (dashaChain.antar?.lord === houseLord) {
      activations.push(`Current Antardasha lord ${houseLord} directly activates this house.`);
    }
    const activeOccupants = occupants.filter(
      (o) => o === dashaChain.maha?.lord || o === dashaChain.antar?.lord,
    );
    if (activeOccupants.length > 0) {
      activations.push(`The current ${dashaChain.label} period activates occupant(s) ${activeOccupants.join(', ')}.`);
    }

    const lordPlacementSign = houseLordPos?.signName ?? 'an unavailable sign';
    const lordPlacementHouse = houseLordPos?.wholeSignHouse ?? 0;
    const lordPhrase = `${houseLord} in ${lordPlacementSign} (${houseLordDignity.toLowerCase()}${houseLordIsCombust ? ', combust' : ''})`;

    let headline: string;
    if (isDusthana && verdict === 'Strong') {
      headline = `Protective leanness — ${savBindus} SAV bindus (${savBand}); low bindus reduce dusthana affliction; lord ${lordPhrase}`;
    } else if (isDusthana && verdict === 'Watchful') {
      headline = `Active dusthana — ${savBindus} SAV bindus (${savBand}); elevated bindus keep this house busy; lord ${lordPhrase}`;
    } else if (verdict === 'Strong') {
      headline = `Strong support — ${savBindus} SAV bindus (${savBand}); lord ${lordPhrase}`;
    } else if (verdict === 'Moderate') {
      headline = `Mixed-to-steady — ${savBindus} SAV bindus (${savBand}); lord ${lordPhrase}`;
    } else {
      headline = `Watchful — ${savBindus} SAV bindus (${savBand}); lord ${lordPhrase}`;
    }

    // --- Interpretation prose ---
    const interpretationParts: string[] = [];
    const topicLower = HOUSE_TOPICS[house];
    if (isDusthana) {
      if (savBand === 'Lean') {
        interpretationParts.push(
          `As a dusthana (6/8/12), the lean ${savBindus} SAV bindus are classically protective: the difficult significations of ${topicLower} are kept relatively contained.`,
        );
      } else if (savBand === 'Middling') {
        interpretationParts.push(
          `As a dusthana (6/8/12), ${savBindus} SAV bindus (Middling) keep ${topicLower} manageable but active; routines and boundaries matter.`,
        );
      } else {
        interpretationParts.push(
          `As a dusthana (6/8/12), the elevated ${savBindus} SAV bindus (Excellent band) mean ${topicLower} can be persistent or busy; Mahanibandha reads high bindus in 6/8/12 as requiring vigilance rather than celebration.`,
        );
      }
    } else if (savBand === 'Excellent') {
      interpretationParts.push(
        `With ${savBindus} SAV bindus in the Excellent band (≥30), this house is classically well-endowed: ${topicLower} receive strong transit and dasha support.`,
      );
    } else if (savBand === 'Middling') {
      interpretationParts.push(
        `With ${savBindus} SAV bindus in the Middling band (25–29), this house gives steady, mixed results: ${topicLower} respond to effort, timing and dasha support.`,
      );
    } else {
      interpretationParts.push(
        `With ${savBindus} SAV bindus in the Lean band (<25), this house is lightly endowed: ${topicLower} call for patience, structure and selective effort rather than over-extension.`,
      );
    }

    if (reducedSavBindus !== null) {
      interpretationParts.push(
        `After Trikona + Ekadhipatya Shodhana the sign retains ${reducedSavBindus} reduced SAV bindus (transit efficacy index ${reducedSavTransitEfficacy ?? '-'} / 100), refining the strength of transits through ${signName}.`,
      );
    }

    let lordSentence =
      `The house lord ${houseLord} is placed in ${lordPlacementSign} (house ${lordPlacementHouse}) in ${houseLordDignity.toLowerCase()} dignity` +
      `${houseLordIsCombust ? ' and is combust' : ''}; it contributes ${lordBav}/8 BAV bindus to this house sign`;
    if (lordPinda !== null && lordPindaRank !== null) {
      lordSentence += `, with a Sodhya Pinda of ${lordPinda} (rank ${lordPindaRank}/7)`;
    }
    lordSentence += '.';
    interpretationParts.push(lordSentence);

    if (occupantsPositions.length === 0) {
      interpretationParts.push(
        `No planets occupy ${signName}, so the SAV and house-lord condition dominate the reading.`,
      );
    } else {
      const occBits: string[] = [];
      if (beneficOccupants.length > 0) occBits.push(`benefic ${beneficOccupants.join(', ')}`);
      if (maleficOccupants.length > 0) occBits.push(`malefic ${maleficOccupants.join(', ')}`);
      const dignifiedMalefics = occupantsPositions
        .filter((p) => !beneficMap[p.id] && DIGNITY_SCORES[p.dignity] >= 0.64)
        .map((p) => `${p.id} (${p.dignity.toLowerCase()})`);

      if (isDusthana) {
        interpretationParts.push(
          `Occupants of ${signName}: ${occBits.join('; ')}. ` +
            `${
              maleficOccupants.length > 0
                ? 'Malefic occupancy weakens the dusthana’s negative significations and is classically protective. '
                : ''
            }${beneficOccupants.length > 0 ? 'Benefic occupancy nourishes the dusthana itself, a mixed signature.' : ''}`.trim(),
        );
      } else if (beneficOccupants.length > 0 && maleficOccupants.length > 0) {
        interpretationParts.push(
          `Occupants of ${signName}: ${occBits.join('; ')}. The benefics support the house while the malefics add pressure and friction` +
            `${dignifiedMalefics.length > 0 ? `, although ${dignifiedMalefics.join(', ')} act with constructive discipline` : ''}.`,
        );
      } else if (beneficOccupants.length > 0) {
        interpretationParts.push(
          `Occupants of ${signName}: ${occBits.join('; ')}. Mahanibandha treats benefic occupancy as strengthening the house’s positive significations.`,
        );
      } else {
        interpretationParts.push(
          `Occupants of ${signName}: ${occBits.join('; ')}. Malefic occupancy classically strains the house` +
            `${dignifiedMalefics.length > 0 ? `, though ${dignifiedMalefics.join(', ')} act with constructive discipline rather than pure friction` : ''}.`,
        );
      }
    }

    if (bhavaRow) {
      interpretationParts.push(
        `Bhava Bala is ${bhavaRow.totalRupas.toFixed(2)} rupas (${bhavaRow.strengthBand}, rank ${bhavaRow.rank}/12), ` +
          `${
            bhavaRow.strengthBand === 'Strong'
              ? 'reinforcing the house.'
              : bhavaRow.strengthBand === 'Weak'
                ? 'leaving it reliant on dasha and transits.'
                : 'giving moderate structural support.'
          }`,
      );
    }

    if (activations.length > 0) interpretationParts.push(activations.join(' '));

    if (isDusthana) {
      if (verdict === 'Strong') {
        interpretationParts.push(
          'Practical read: keep routines, debts and health checks disciplined; the protective low-bindu signature favours prevention over reaction.',
        );
      } else if (verdict === 'Moderate') {
        interpretationParts.push(
          `Practical read: manage ${topicLower} with steady routines and avoid unnecessary confrontation or over-commitment.`,
        );
      } else {
        interpretationParts.push(
          `Practical read: because high bindus activate this dusthana, manage ${topicLower} proactively — budgeting, health checks, clear boundaries and dispute avoidance.`,
        );
      }
    } else if (verdict === 'Strong') {
      interpretationParts.push(
        `Practical read: favourable for building and leveraging this area, especially during the dasha of ${houseLord} or its occupants.`,
      );
    } else if (verdict === 'Moderate') {
      interpretationParts.push(
        `Practical read: outcomes depend on dasha, transits and effort; support this house through its lord’s periods and steady routines.`,
      );
    } else {
      interpretationParts.push(
        'Practical read: prioritise foundations and avoid over-committing; use supportive dasha/transit windows and the chart’s stronger houses for leverage.',
      );
    }

    const interpretation = interpretationParts.join(' ');

    const evidencePoints: string[] = [
      `SAV ${savBindus} bindus → ${savBand} band (≥30 excellent, 25–29 middling, <25 lean; Mahanibandha Ch. 3).`,
    ];
    if (reducedSavBindus !== null) {
      evidencePoints.push(
        `Sodhita (reduced) SAV: ${reducedSavBindus} bindus; transit efficacy ${reducedSavTransitEfficacy ?? '-'} / 100.`,
      );
    }
    evidencePoints.push(
      `House lord ${houseLord}: ${lordPlacementSign} (house ${lordPlacementHouse}), ${houseLordDignity}${houseLordIsCombust ? ', combust' : ''}; BAV in this house sign ${lordBav}/8.`,
    );
    if (lordPinda !== null && lordPindaRank !== null) {
      evidencePoints.push(`House-lord Sodhya Pinda ${lordPinda} → rank ${lordPindaRank}/7.`);
    }
    if (bhavaRow) {
      evidencePoints.push(
        `Bhava Bala ${bhavaRow.totalRupas.toFixed(2)} rupas (${bhavaRow.strengthBand}, rank ${bhavaRow.rank}/12).`,
      );
    }
    evidencePoints.push(
      occupants.length > 0
        ? `Occupants of ${signName}: ${occupants.join(', ')} (${beneficOccupants.length} benefic, ${maleficOccupants.length} malefic).`
        : `Occupants of ${signName}: none.`,
    );

    // --- Timing note ---
    const timingBits: string[] = [
      `House lord ${houseLord} dasha/antardasha periods are the primary activation windows.`,
    ];
    if ([1, 10, 11, 12].includes(house)) {
      timingBits.push(
        `SAV flow context: H10 ${flow.h10} → H11 ${flow.h11} → H12 ${flow.h12} → H1 ${flow.h1} (${flow.status}).`,
      );
    }
    if (transitOverlay) {
      const transitingHere = transitOverlay.planets.filter((tp) => tp.signIndex === signIndex);
      if (transitingHere.length > 0) {
        timingBits.push(
          `Live transit in ${signName}: ${transitingHere
            .map(
              (tp) =>
                `${tp.id} (${tp.bavBindus !== null ? `${tp.bavBindus}/8 BAV` : 'nodal'}, ${tp.savBindus} SAV, ${tp.gocharaVerdict}${
                  tp.vedhaNote ? `, ${tp.vedhaNote}` : ''
                })`,
            )
            .join('; ')}.`,
        );
      } else {
        timingBits.push(`No transiting planet currently occupies ${signName}.`);
      }
    }
    const timingNote = timingBits.join(' ');

    houses.push({
      house,
      signIndex,
      signName,
      topic: HOUSE_TOPICS[house],
      savBindus,
      savBand,
      reducedSavBindus,
      reducedSavTransitEfficacy,
      houseLord,
      houseLordPlacementSignName: lordPlacementSign,
      houseLordPlacementHouse: lordPlacementHouse,
      houseLordDignity,
      houseLordIsCombust,
      houseLordBavInHouseSign: lordBav,
      houseLordSodhyaPinda: lordPinda,
      houseLordPindaRank: lordPindaRank,
      occupants,
      beneficOccupants,
      maleficOccupants,
      bhavaBalaRupas: bhavaRow ? bhavaRow.totalRupas : null,
      bhavaBalaRank: bhavaRow ? bhavaRow.rank : null,
      bhavaBalaBand: bhavaRow ? bhavaRow.strengthBand : null,
      verdict,
      verdictScore,
      headline,
      interpretation,
      evidencePoints,
      timingNote,
      classicalBasis: HOUSE_BASIS,
    });
  }

  // -------------------------------------------------------------------------
  // 2. Seven-planet (Graha-janya) predictions
  // -------------------------------------------------------------------------
  const planetsPredictions: AshtakavargaPlanetPrediction[] = [];
  for (const planet of SEVEN_PLANETS) {
    const pos = planets.find((p) => p.id === planet);
    if (!pos) continue;
    const bav = ashtakavarga.bhinna[planet];
    const bavTotal = bav.total;
    const bavInOwnSign = bav.signs[pos.signIndex];
    const bavTotalRank = bavTotalRanks[planet];
    const pindaRow = sodhita ? sodhita.pindaByPlanet[planet] : null;
    const sodhyaPinda = pindaRow ? pindaRow.sodhyaPinda : null;
    const pindaRank = pindaRanks ? pindaRanks[planet] : null;
    const reducedTotalBindus = pindaRow ? pindaRow.reducedTotalBindus : null;
    const shadbalaRow = shadbalaByPlanet.get(planet) ?? null;
    const vimshopakaRow = vimshopakaByPlanet.get(planet) ?? null;

    const dignityRaw = DIGNITY_SCORES[pos.dignity];
    const dignityModifier: AshtakavargaPlanetPrediction['dignityModifier'] =
      pos.isCombust || dignityRaw < 0.5 ? 'Weakened' : dignityRaw >= 0.64 ? 'Strengthened' : 'Neutral';

    const bavOwnScore = clamp01(bavInOwnSign / 8);
    const pindaScore = pindaRank ? (7 - pindaRank) / 6 : 0.5;
    const dignityComponent = pos.isCombust ? dignityRaw * 0.7 : dignityRaw;
    const shadbalaScore = shadbalaRow ? clamp01((shadbalaRow.ratio - 0.6) / 0.9) : 0.5;
    const assessment = vimshopakaRow?.assessment ?? null;
    const vimshopakaScore =
      assessment === 'Ati-Purna (Very Strong)'
        ? 1
        : assessment === 'Purna (Strong)'
          ? 0.8
          : assessment === 'Madhya (Moderate)'
            ? 0.55
            : assessment === 'Alpa (Weak)'
              ? 0.25
              : 0.5;
    const bavTotalScore = clamp01((bavTotal - 39) / (56 - 39));

    let baseScore =
      bavOwnScore * 0.22 +
      pindaScore * 0.2 +
      dignityComponent * 0.22 +
      shadbalaScore * 0.18 +
      vimshopakaScore * 0.08 +
      bavTotalScore * 0.1;
    if (shadbalaRow && !shadbalaRow.meetsMinimum) baseScore -= 0.04;
    if (DUSTHANA_HOUSES.has(pos.wholeSignHouse) && beneficMap[pos.id]) baseScore -= 0.04;

    const verdictScore = Math.round(clamp01(baseScore) * 100);
    const strengthBand: AshtakavargaPlanetBand =
      verdictScore >= 66 ? 'Strong' : verdictScore >= 44 ? 'Moderate' : 'Needs Support';

    const dashaBits: string[] = [];
    if (dashaChain.maha?.lord === planet) {
      dashaBits.push(
        `Current Mahadasha lord — you are in ${planet}’s period; its ${strengthBand.toLowerCase()} score colours this entire chapter.`,
      );
    }
    if (dashaChain.antar?.lord === planet) {
      dashaBits.push(
        `Current Antardasha lord — activates ${planet}’s karakas (${PLANET_KARAKA[planet]}) now.`,
      );
    }
    if (dashaChain.pratyantar?.lord === planet) {
      dashaBits.push(`Current Pratyantardasha lord — sets the immediate tone through ${planet}’s karakas.`);
    }
    const dashaActivationNote = dashaBits.length > 0 ? dashaBits.join(' ') : null;

    let transitNote: string | null = null;
    const tp = transitPlanets.find((t) => t.id === planet);
    if (tp) {
      transitNote =
        `Live transit: ${planet} is currently in ${tp.signName} (H${tp.houseFromLagna} from Lagna, ${tp.nakshatraName}) with ` +
        `${tp.bavBindus ?? '-'}/8 transit BAV, ${tp.savBindus} SAV, kakshya lord ${tp.kakshyaLord} ` +
        `(${tp.kakshyaBinduPresent === true ? 'natal bindu present' : tp.kakshyaBinduPresent === false ? 'no natal bindu — muted kakshya' : 'bindu n/a'}), ` +
        `Gochara ${tp.gocharaVerdict}${tp.vedhaNote ? `; ${tp.vedhaNote}` : ''}.`;
    }

    const dignityModifierSentence =
      dignityModifier === 'Strengthened'
        ? 'Its dignity strengthens its capacity to deliver its karakas.'
        : dignityModifier === 'Weakened'
          ? 'Combustion or weak dignity classically weakens or delays its capacity to deliver its karakas, so results rely more on dasha, transits and conscious effort.'
          : 'Its dignity is neutral, so dasha and transit support will decide delivery.';

    const interpretationParts: string[] = [
      `${planet} occupies ${pos.signName} (house ${pos.wholeSignHouse}) in ${pos.dignity.toLowerCase()} dignity${pos.isCombust ? ' and is combust' : ''}. ${dignityModifierSentence}`,
    ];
    if (pos.lordsHouses.length > 0) {
      interpretationParts.push(
        `It rules house(s) ${pos.lordsHouses.join(', ')} from the Lagna, tying its karakas to those house matters.`,
      );
    }
    interpretationParts.push(
      `In its natal sign it holds ${bavInOwnSign}/8 BAV bindus (total BAV ${bavTotal}, rank ${bavTotalRank}/7)` +
        `${sodhyaPinda !== null ? `; Sodhya Pinda ${sodhyaPinda} (rank ${pindaRank ?? '-'}/7)` : ''}` +
        `${reducedTotalBindus !== null ? `, reduced total bindus ${reducedTotalBindus}` : ''}. ` +
        'Mahanibandha ranks planetary potency in dasha and transit from these Shodhana and Pinda figures.',
    );
    if (shadbalaRow) {
      interpretationParts.push(
        `Shadbala is ${shadbalaRow.totalRupas.toFixed(2)} rupas (${shadbalaRow.ratio.toFixed(2)}× required, rank ${shadbalaRow.rank}/7, ` +
          `${shadbalaRow.meetsMinimum ? 'meets the classical minimum' : 'below the classical minimum'})` +
          `${shadbalaRow.ishtaVerdict ? `; Ishta/Kashta verdict: ${shadbalaRow.ishtaVerdict}` : ''}.`,
      );
    }
    if (vimshopakaRow) {
      interpretationParts.push(
        `Vimshopaka Saptavarga is ${vimshopakaRow.saptavarga.toFixed(2)}/20 (${vimshopakaRow.assessment}).`,
      );
    }
    const deliveryPhrase =
      strengthBand === 'Strong'
        ? 'are classically well supported and can be expressed with confidence when its dasha or transit is active'
        : strengthBand === 'Moderate'
          ? 'receive mixed support and benefit from dasha/transit activation and consistent effort'
          : 'need extra patience, structure and support; avoid over-relying on this planet during its periods';
    interpretationParts.push(
      `Its primary karakas — ${PLANET_KARAKA[planet]} — ${deliveryPhrase}.`,
    );
    if (dashaActivationNote) interpretationParts.push(dashaActivationNote);
    if (transitNote) interpretationParts.push(transitNote);

    const headline =
      `${strengthBand} — ${bavInOwnSign}/8 BAV in ${pos.signName}` +
      `${shadbalaRow ? `, Shadbala ${shadbalaRow.ratio.toFixed(2)}× minimum` : ''}` +
      `${pindaRank ? `, Pinda rank ${pindaRank}/7` : ''}`;

    const evidencePoints: string[] = [
      `${planet} in ${pos.signName} (house ${pos.wholeSignHouse}), ${pos.dignity}${pos.isCombust ? ', combust' : ''}${pos.lordsHouses.length > 0 ? `; rules house(s) ${pos.lordsHouses.join(', ')}` : ''}.`,
      `BAV in natal sign: ${bavInOwnSign}/8; total BAV ${bavTotal} (rank ${bavTotalRank}/7).`,
    ];
    if (sodhyaPinda !== null && pindaRank !== null) {
      evidencePoints.push(
        `Sodhya Pinda ${sodhyaPinda} (rank ${pindaRank}/7)${reducedTotalBindus !== null ? `; reduced total bindus ${reducedTotalBindus}` : ''}.`,
      );
    }
    if (shadbalaRow) {
      evidencePoints.push(
        `Shadbala ${shadbalaRow.totalRupas.toFixed(2)} rupas (${shadbalaRow.ratio.toFixed(2)}× required, rank ${shadbalaRow.rank}/7, ${shadbalaRow.meetsMinimum ? 'meets minimum' : 'below minimum'}).`,
      );
    }
    if (vimshopakaRow) {
      evidencePoints.push(
        `Vimshopaka Saptavarga ${vimshopakaRow.saptavarga.toFixed(2)}/20 (${vimshopakaRow.assessment}).`,
      );
    }
    if (transitNote) evidencePoints.push(transitNote);

    planetsPredictions.push({
      planet,
      karaka: PLANET_KARAKA[planet],
      signIndex: pos.signIndex,
      signName: pos.signName,
      house: pos.wholeSignHouse,
      dignity: pos.dignity,
      isCombust: pos.isCombust,
      functionalLordships: [...pos.lordsHouses],
      bavTotal,
      bavInOwnSign,
      bavTotalRank,
      sodhyaPinda,
      pindaRank,
      reducedTotalBindus,
      shadbalaRupas: shadbalaRow ? shadbalaRow.totalRupas : null,
      shadbalaRatio: shadbalaRow ? shadbalaRow.ratio : null,
      shadbalaRank: shadbalaRow ? shadbalaRow.rank : null,
      shadbalaMeetsMinimum: shadbalaRow ? shadbalaRow.meetsMinimum : null,
      ishtaKashtaVerdict: shadbalaRow?.ishtaVerdict ?? null,
      vimshopakaSaptavarga: vimshopakaRow ? vimshopakaRow.saptavarga : null,
      vimshopakaAssessment: assessment,
      dignityModifier,
      strengthBand,
      verdictScore,
      headline,
      interpretation: interpretationParts.join(' '),
      evidencePoints,
      dashaActivationNote,
      transitNote,
      classicalBasis: PLANET_BASIS,
    });
  }

  // -------------------------------------------------------------------------
  // 3. Timing indicators (Lagna bindus, Saturn Rekha, dasha, live transits)
  // -------------------------------------------------------------------------
  const lagnaSavBindus = ashtakavarga.sarva.signs[lagnaSignIndex];
  const lagnaFructificationAge = lagnaSavBindus;
  const lagnaFructificationNote =
    `Mahanibandha Ch. 3 (verse 22) links the Lagna sign’s SAV bindu count to the age in years when classical Raja-yoga or wealth potential can begin to fructify, provided such yogas exist in the chart: ` +
    `the Lagna sign ${SIGNS[lagnaSignIndex].english} holds ${lagnaSavBindus} SAV bindus → ~${lagnaFructificationAge} years. ` +
    'If the native is past this age, read it as an already-activated baseline and pair it with the current dasha and transits.';

  const saturnPos = planets.find((p) => p.id === 'Saturn');
  const saturnSignIndex = saturnPos?.signIndex ?? lagnaSignIndex;
  const saturnRekhaBase = buildSaturnRekha(
    lagnaSignIndex,
    saturnSignIndex,
    ashtakavarga.sarva.signs,
  );
  const liveTransits = buildLiveTransitNotes(
    transitOverlay?.planets,
    beneficMap,
    saturnRekhaBase.sensitiveNakshatraNames,
  );

  const activeMaleficTransits = liveTransits.filter(
    (t) => t.isSensitiveNakshatra && !beneficMap[t.planet],
  );
  const activeMaleficTransitWarning =
    activeMaleficTransits.length > 0
      ? `Transiting ${activeMaleficTransits
          .map((t) => `${t.planet} (${t.nakshatraName})`)
          .join(', ')} currently ${activeMaleficTransits.length === 1 ? 'occupies' : 'occupy'} Saturn Rekha sensitive nakshatra(s). Mahanibandha Ch. 3 associates malefic transits on these nakshatras or their trines with illness/sorrow-sensitive periods; treat this as a pacing and self-care signal, not a prediction of harm.`
      : null;

  const saturnRekha: SaturnRekhaNakshatraAnalysis = {
    ...saturnRekhaBase,
    activeMaleficTransitWarning,
  };

  const currentDasha = buildCurrentDashaNote(asOfDateIso, dashaChain, planetsPredictions);

  const timing: AshtakavargaTimingIndicators = {
    lagnaSavBindus,
    lagnaFructificationAge,
    lagnaFructificationNote,
    saturnRekha,
    currentDasha,
    liveTransits,
    kakshyaTimingReference: KAKSHYA_TIMING_REFERENCE,
  };

  // -------------------------------------------------------------------------
  // 4. Overall classical verdict, key takeaways and narrative summary
  // -------------------------------------------------------------------------
  const meanHouseScore =
    houses.reduce((sum, h) => sum + h.verdictScore, 0) / Math.max(1, houses.length);
  const meanPlanetScore =
    planetsPredictions.reduce((sum, p) => sum + p.verdictScore, 0) /
    Math.max(1, planetsPredictions.length);
  let overallScore = meanHouseScore * 0.5 + meanPlanetScore * 0.5;
  if (flow.status === 'Favorable') overallScore += 4;
  else if (flow.status === 'Reverse') overallScore -= 4;
  const khandaSums = khanda.segments.map((s) => s.savSum);
  const khandaSpread = Math.max(...khandaSums) - Math.min(...khandaSums);
  if (khandaSpread <= 8) overallScore += 2;
  else if (khandaSpread >= 30) overallScore -= 1;
  overallScore = Math.round(clamp01(overallScore / 100) * 100);

  const overallVerdict: AshtakavargaHeuristicVerdict =
    overallScore >= 65 ? 'Strong' : overallScore >= 45 ? 'Moderate' : 'Watchful';
  const overallTitle =
    overallVerdict === 'Strong'
      ? 'Well-supported Ashtakavarga foundation'
      : overallVerdict === 'Moderate'
        ? 'Mixed but workable Ashtakavarga foundation'
        : 'Selectively supported Ashtakavarga foundation';

  const housesByScore = [...houses].sort(
    (a, b) => b.verdictScore - a.verdictScore || a.house - b.house,
  );
  const planetsByScore = [...planetsPredictions].sort(
    (a, b) => b.verdictScore - a.verdictScore || SEVEN_PLANETS.indexOf(a.planet) - SEVEN_PLANETS.indexOf(b.planet),
  );
  const topHouses = housesByScore.slice(0, 2);
  const watchHouses = [...housesByScore].reverse().slice(0, 2);
  const leadPlanets = planetsByScore.slice(0, 2);
  const supportPlanets = [...planetsByScore].reverse().slice(0, 2);

  const liveTransitFavorable = liveTransits.filter((t) => t.gocharaVerdict === 'Favorable');
  const liveTransitChallenging = liveTransits.filter((t) => t.gocharaVerdict === 'Challenging');

  const keyTakeaways: string[] = [
    `SAV flow: ${flow.headline}`,
    `Best-supported bhavas: H${topHouses[0]?.house} ${topHouses[0]?.topic} (${topHouses[0]?.verdictScore}/100) and H${topHouses[1]?.house} ${topHouses[1]?.topic} (${topHouses[1]?.verdictScore}/100).`,
    `Most watchful bhavas: H${watchHouses[0]?.house} ${watchHouses[0]?.topic} (${watchHouses[0]?.verdictScore}/100) and H${watchHouses[1]?.house} ${watchHouses[1]?.topic} (${watchHouses[1]?.verdictScore}/100).`,
    `Planetary leads: ${leadPlanets
      .map((p) => `${p.planet} (${p.strengthBand}, ${p.verdictScore}/100)`)
      .join(' and ')}; needs support: ${supportPlanets
      .map((p) => `${p.planet} (${p.verdictScore}/100)`)
      .join(' and ')}.`,
    `Khanda pattern: ${khanda.yogaName} — ${khanda.headline}`,
    `Timing: Lagna SAV ${lagnaSavBindus} bindus → classical fructification age ~${lagnaFructificationAge} years; Saturn Rekha nakshatra ${saturnRekha.nakshatraName} with trines ${saturnRekha.trineNakshatras[1].nakshatraName} and ${saturnRekha.trineNakshatras[2].nakshatraName}; current dasha ${currentDasha.label}.`,
  ];
  if (liveTransits.length > 0) {
    const favorableText =
      liveTransitFavorable.length > 0
        ? `favorable Gochara: ${liveTransitFavorable.map((t) => t.planet).join(', ')}`
        : 'no favorable Gochara flags';
    const challengingText =
      liveTransitChallenging.length > 0
        ? `challenging: ${liveTransitChallenging.map((t) => t.planet).join(', ')}`
        : 'none flagged challenging';
    keyTakeaways.push(`Live transits: ${favorableText}; ${challengingText}.`);
  }

  const overallSummary =
    `Mean bhava support index ${Math.round(meanHouseScore)}/100 and mean graha support index ${Math.round(meanPlanetScore)}/100 combine into an overall classical heuristic index of ${overallScore}/100 (${overallVerdict.toLowerCase()}). ` +
    `${flow.headline} ${khanda.headline} ` +
    `The strongest house supports are H${topHouses[0]?.house} (${topHouses[0]?.topic}) and H${topHouses[1]?.house} (${topHouses[1]?.topic}), while H${watchHouses[0]?.house} (${watchHouses[0]?.topic}) and H${watchHouses[1]?.house} (${watchHouses[1]?.topic}) call for the most patient handling. ` +
    `${leadPlanets[0]?.planet ?? '—'} and ${leadPlanets[1]?.planet ?? '—'} lead the planetary hierarchy, whereas ${supportPlanets[0]?.planet ?? '—'} and ${supportPlanets[1]?.planet ?? '—'} need support. ` +
    'Use these relative indices to see where the Ashtakavarga favours initiative and where it asks for pacing; they are not event probabilities.';

  const overall: AshtakavargaOverallVerdict = {
    verdict: overallVerdict,
    score: overallScore,
    title: overallTitle,
    summary: overallSummary,
    keyTakeaways,
  };

  // -------------------------------------------------------------------------
  // Extended Mahanibandha technique layers
  // -------------------------------------------------------------------------
  const pav = buildPavAnalysis(ashtakavarga);
  const confluence = buildConfluenceAnalysis(calcResult, transitOverlay);
  const balancing = buildBalancingAnalysis(calcResult);
  const zeroBindu = buildZeroBinduAnalysis(calcResult, transitOverlay);
  const remedialFocus = buildRemedialFocusAnalysis({
    calcResult,
    houses,
    planetPredictions: planetsPredictions,
    zeroBindu,
  });
  const mahanibandhaReadings = buildMahanibandhaReadings(calcResult, transitOverlay, asOfDateIso);

  const baseReport = {
    asOfDateIso,
    overall,
    flow,
    khanda,
    timing,
    houses,
    planets: planetsPredictions,
    pav,
    confluence,
    balancing,
    zeroBindu,
    remedialFocus,
    mahanibandhaReadings,
    citations: ASHTAKAVARGA_CITATIONS,
    disclaimer: ASHTAKAVARGA_DISCLAIMER,
    methodologyNote: ASHTAKAVARGA_METHODOLOGY_NOTE,
  };

  return {
    ...baseReport,
    executiveBriefing: buildExecutiveBriefing(baseReport),
  };
}
