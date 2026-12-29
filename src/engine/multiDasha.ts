import type {
  AscendantInfo,
  DashaPeriod,
  DashaSystemId,
  DashaYearMode,
  MultiDashaBundle,
  MultiDashaSystemResult,
  PlanetId,
  PlanetPosition,
  VargaChartData,
  VargaId,
  VimshottariResult,
} from '../shared/types.ts';
import {
  SIGNS,
  VIMSHOTTARI_ORDER,
  VIMSHOTTARI_YEARS,
  getNakshatraInfo,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import { resolveJaiminiSignLord } from './jaimini.ts';

function addDays(ms: number, days: number): number {
  return ms + days * 86_400_000;
}

function fmtDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function fmtYears(years: number): string {
  const safe = Math.max(0, years);
  const wholeY = Math.floor(safe);
  const remM = (safe - wholeY) * 12;
  const wholeM = Math.floor(remM);
  const wholeD = Math.round((remM - wholeM) * 30.436875);
  return `${wholeY}y ${wholeM}m ${wholeD}d`;
}

/**
 * Shared builder for proportional Nakshatra dasha systems (Mahadasha + Antardasha).
 */
function buildNakshatraPeriods(
  sequence: Array<{ lord: string; subLabel?: string; years: number }>,
  startIdx: number,
  fracElapsed: number,
  cycleYears: number,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number,
  totalPeriodsToGenerate: number = sequence.length,
): { mahadashas: DashaPeriod[]; balanceYears: number } {
  const yearDays = yearMode === 'savana_360' ? 360 : 365.2425;
  const firstDef = sequence[startIdx];
  const balanceYears = firstDef.years * (1 - fracElapsed);
  const elapsedYears = firstDef.years * fracElapsed;

  const birthMs = Date.parse(birthUtcIso);
  let cursorMs = addDays(birthMs, -elapsedYears * yearDays);
  const mahadashas: DashaPeriod[] = [];
  const len = sequence.length;

  for (let i = 0; i < totalPeriodsToGenerate; i++) {
    const def = sequence[(startIdx + i) % len];
    const mahaDays = def.years * yearDays;
    const mahaEndMs = addDays(cursorMs, mahaDays);

    const antars: DashaPeriod[] = [];
    let aCursor = cursorMs;
    const mahaOrderIdx = (startIdx + i) % len;
    for (let j = 0; j < len; j++) {
      const aDef = sequence[(mahaOrderIdx + j) % len];
      const aDays = (mahaDays * aDef.years) / cycleYears;
      const aEnd = addDays(aCursor, aDays);
      if (aEnd > birthMs) {
        const clamped = Math.max(aCursor, birthMs);
        antars.push({
          lord: aDef.lord,
          subLabel: aDef.subLabel,
          level: 'antar',
          startDateIso: fmtDate(clamped),
          endDateIso: fmtDate(aEnd),
          startMs: clamped,
          ...(aCursor < birthMs ? { unclampedStartMs: aCursor } : {}),
          endMs: aEnd,
          durationDays: Number(((aEnd - clamped) / 86_400_000).toFixed(1)),
          isActiveNow: referenceNowMs >= clamped && referenceNowMs < aEnd,
        });
      }
      aCursor = aEnd;
    }

    const clampedStart = Math.max(cursorMs, birthMs);
    mahadashas.push({
      lord: def.lord,
      subLabel: def.subLabel,
      level: 'maha',
      startDateIso: fmtDate(clampedStart),
      endDateIso: fmtDate(mahaEndMs),
      startMs: clampedStart,
      endMs: mahaEndMs,
      durationDays: Number(((mahaEndMs - clampedStart) / 86_400_000).toFixed(1)),
      isActiveNow: referenceNowMs >= clampedStart && referenceNowMs < mahaEndMs,
      children: antars,
    });

    cursorMs = mahaEndMs;
  }

  return { mahadashas, balanceYears };
}

/**
 * 1. YOGINI DASHA (36-year cycle, repeated 3x = 108 years) per BPHS Ch. 46.
 */
const YOGINI_ORDER: Array<{ name: string; lord: PlanetId; years: number }> = [
  { name: 'Mangala', lord: 'Moon', years: 1 },
  { name: 'Pingala', lord: 'Sun', years: 2 },
  { name: 'Dhanya', lord: 'Jupiter', years: 3 },
  { name: 'Bhramari', lord: 'Mars', years: 4 },
  { name: 'Bhadrika', lord: 'Mercury', years: 5 },
  { name: 'Ulka', lord: 'Saturn', years: 6 },
  { name: 'Siddha', lord: 'Venus', years: 7 },
  { name: 'Sankata', lord: 'Rahu', years: 8 },
];

export function computeYoginiDasha(
  moonLongitude: number,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nak = getNakshatraInfo(moonLongitude);
  const modVal = (nak.nakshatraIndex + 1 + 3) % 8;
  const startIdx = modVal === 0 ? 7 : modVal - 1;

  const seq = YOGINI_ORDER.map((y) => ({
    lord: `${y.name} (${y.lord})`,
    subLabel: y.lord,
    years: y.years,
  }));
  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    seq,
    startIdx,
    nak.fractionElapsedInNakshatra,
    36,
    birthUtcIso,
    yearMode,
    referenceNowMs,
    24,
  );

  return {
    id: 'yogini',
    name: 'Yogini Dasha',
    category: 'Nakshatra (Universal)',
    cycleYears: 36,
    startingLabel: seq[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: true,
    applicabilityStatus: 'Universal',
    applicabilityCondition: 'Applies to all natal charts universally',
    applicabilityNote: 'Universal 36-year repeating Nakshatra dasha used alongside Vimshottari.',
    citation: 'BPHS Ch. 46 / Rudrayamala Tantra (Yogini Dasha — 36y cycle)',
    mahadashas,
  };
}

/**
 * 2. ASHTOTTARI DASHA (108-year cycle, 8 planets excluding Ketu) per BPHS Ch. 46.
 */
const ASHTOTTARI_ORDER: Array<{ lord: PlanetId; years: number; nakCount: number }> = [
  { lord: 'Sun', years: 6, nakCount: 4 },
  { lord: 'Moon', years: 15, nakCount: 3 },
  { lord: 'Mars', years: 8, nakCount: 4 },
  { lord: 'Mercury', years: 17, nakCount: 3 },
  { lord: 'Saturn', years: 10, nakCount: 4 },
  { lord: 'Jupiter', years: 19, nakCount: 3 },
  { lord: 'Rahu', years: 12, nakCount: 3 },
  { lord: 'Venus', years: 21, nakCount: 3 },
];

export function computeAshtottariDasha(
  moonLongitude: number,
  sunLongitude: number,
  isDayBirth: boolean,
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nakSpan = 360 / 27;
  const degFromArdra = normalizeDegrees(moonLongitude - 5 * nakSpan);
  const nakOffsetFromArdra = degFromArdra / nakSpan;

  let accum = 0;
  let startIdx = 0;
  let fracElapsed = 0;
  for (let i = 0; i < ASHTOTTARI_ORDER.length; i++) {
    const count = ASHTOTTARI_ORDER[i].nakCount;
    if (nakOffsetFromArdra < accum + count) {
      startIdx = i;
      fracElapsed = (nakOffsetFromArdra - accum) / count;
      break;
    }
    accum += count;
  }

  const moonSunArc = normalizeDegrees(moonLongitude - sunLongitude);
  const isShukla = moonSunArc < 180;
  const pakshaTimeMatch = (!isShukla && isDayBirth) || (isShukla && !isDayBirth);

  const lagnaLordId = SIGNS[ascendant.signIndex].lord;
  const lagnaLord = planets.find((p) => p.id === lagnaLordId);
  const rahu = planets.find((p) => p.id === 'Rahu');
  let rahuCondition = false;
  if (lagnaLord && rahu && rahu.signIndex !== ascendant.signIndex) {
    const rahuFromLL = getWholeSignHouse(rahu.signIndex, lagnaLord.signIndex);
    rahuCondition = [1, 4, 5, 7, 9, 10].includes(rahuFromLL);
  }

  const applicable = pakshaTimeMatch || rahuCondition;
  const applicabilityNote = applicable
    ? `Met: ${pakshaTimeMatch ? `${isShukla ? 'Shukla' : 'Krishna'} Paksha ${isDayBirth ? 'day' : 'night'} birth` : 'Rahu in Kendra/Trikona from Lagna lord (outside Lagna)'}.`
    : `Not met: ${isShukla ? 'Shukla' : 'Krishna'} Paksha ${isDayBirth ? 'day' : 'night'} birth, and Rahu is not in Kendra/Trikona from Lagna lord (${lagnaLordId}).`;

  const seq = ASHTOTTARI_ORDER.map((a) => ({ lord: a.lord, years: a.years }));
  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    seq,
    startIdx,
    fracElapsed,
    108,
    birthUtcIso,
    yearMode,
    referenceNowMs,
  );

  return {
    id: 'ashtottari',
    name: 'Ashtottari Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 108,
    startingLabel: seq[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition:
      'Krishna Paksha day birth OR Shukla Paksha night birth, OR Rahu in Kendra/Trikona from Lagna lord (not in Lagna)',
    applicabilityNote,
    citation: 'BPHS Ch. 46 (Ashtottari Dasha — 108y cycle, Ardra-start 27-nakshatra scheme)',
    mahadashas,
  };
}

/**
 * 3. KALACHAKRA DASHA (Full BPHS Ch. 46 Savya / Apasavya 8-block Navamsha-Pada wheel).
 * Every 3-nakshatra triad alternates Savya (clockwise) and Apasavya (reverse).
 * Within each triad:
 * - nak % 3 === 0 (e.g. Ashwini, Rohini) and nak % 3 === 2 (e.g. Krittika, Ardra) use Block A (rows 0..3)
 * - nak % 3 === 1 (e.g. Bharani, Pushya, Mrigashira, Anuradha) uses Block B (rows 4..7)
 * Every row sums to canonical BPHS Paramayus (100, 85, 83, or 86 years).
 */
const KC_SIGN_YEARS = [7, 16, 9, 21, 5, 9, 16, 7, 10, 4, 4, 10];

// Savya Block A (Ashwini, Krittika, Punarvasu, Ashlesha, Hasta, Swati, Moola, UAs, PBh, Rev)
const KC_SAVYA_A: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8],     // P1: Ar → Sg (100y, Deha Ar, Jeeva Sg)
  [9, 10, 11, 7, 6, 5, 3, 4, 2],   // P2: Cp → Ge (85y,  Deha Cp, Jeeva Ge)
  [1, 0, 11, 10, 9, 8, 0, 1, 2],   // P3: Ta → Ge (83y,  Deha Ta, Jeeva Ge)
  [3, 4, 5, 6, 7, 8, 9, 10, 11],   // P4: Cn → Pi (86y,  Deha Cn, Jeeva Pi)
];

// Savya Block B (Bharani, Pushya, Chitra, PAs, UBh)
const KC_SAVYA_B: number[][] = [
  [7, 6, 5, 3, 4, 2, 1, 0, 11],    // P1: Sc → Pi (100y, Deha Sc, Jeeva Pi)
  [10, 9, 8, 0, 1, 2, 3, 4, 5],    // P2: Aq → Vi (85y,  Deha Aq, Jeeva Vi)
  [6, 7, 8, 9, 10, 11, 7, 6, 5],   // P3: Li → Vi (83y,  Deha Li, Jeeva Vi)
  [3, 4, 2, 1, 0, 11, 10, 9, 8],   // P4: Cn → Sg (86y,  Deha Cn, Jeeva Sg)
];

// Apasavya sequences are the exact reverse mirror of Savya (Jeeva = first sign, Deha = last sign per BPHS Ch. 46).
// Apasavya Block A (Rohini, Ardra, Magha, UPh, Vishakha, Jyeshtha, Shravana, Shatabhisha): 86, 83, 85, 100
const KC_APASAVYA_A: number[][] = [
  [...KC_SAVYA_A[3]].reverse(),    // P1: Pi → Cn (86y,  Jeeva Pi, Deha Cn)
  [...KC_SAVYA_A[2]].reverse(),    // P2: Ge → Ta (83y,  Jeeva Ge, Deha Ta)
  [...KC_SAVYA_A[1]].reverse(),    // P3: Ge → Cp (85y,  Jeeva Ge, Deha Cp)
  [...KC_SAVYA_A[0]].reverse(),    // P4: Sg → Ar (100y, Jeeva Sg, Deha Ar)
];

// Apasavya Block B (Mrigashira, PPh, Anuradha, Dhanishta): 86, 83, 85, 100
const KC_APASAVYA_B: number[][] = [
  [...KC_SAVYA_B[3]].reverse(),    // P1: Sg → Cn (86y,  Jeeva Sg, Deha Cn)
  [...KC_SAVYA_B[2]].reverse(),    // P2: Vi → Li (83y,  Jeeva Vi, Deha Li)
  [...KC_SAVYA_B[1]].reverse(),    // P3: Vi → Aq (85y,  Jeeva Vi, Deha Aq)
  [...KC_SAVYA_B[0]].reverse(),    // P4: Pi → Sc (100y, Jeeva Pi, Deha Sc)
];

export function resolveKalachakraSequence(moonLongitude: number): {
  isSavya: boolean;
  isBlockB: boolean;
  sequence: number[];
  paramayus: number;
  dehaSignIndex: number;
  jeevaSignIndex: number;
} {
  const nak = getNakshatraInfo(moonLongitude);
  const groupIdx = Math.floor(nak.nakshatraIndex / 3);
  const isSavya = groupIdx % 2 === 0;
  const isBlockB = nak.nakshatraIndex % 3 === 1;
  const padaZero = nak.pada - 1;
  const sequence = isSavya
    ? isBlockB
      ? KC_SAVYA_B[padaZero]
      : KC_SAVYA_A[padaZero]
    : isBlockB
      ? KC_APASAVYA_B[padaZero]
      : KC_APASAVYA_A[padaZero];
  const paramayus = sequence.reduce((acc, sIdx) => acc + KC_SIGN_YEARS[sIdx], 0);
  // BPHS Ch. 46: Savya => Deha is 1st sign & Jeeva is 9th; Apasavya => Jeeva is 1st & Deha is 9th
  const dehaSignIndex = isSavya ? sequence[0] : sequence[sequence.length - 1];
  const jeevaSignIndex = isSavya ? sequence[sequence.length - 1] : sequence[0];
  return { isSavya, isBlockB, sequence, paramayus, dehaSignIndex, jeevaSignIndex };
}

export function computeKalachakraDasha(
  moonLongitude: number,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const yearDays = yearMode === 'savana_360' ? 360 : 365.2425;
  const { isSavya, sequence, paramayus, dehaSignIndex, jeevaSignIndex } =
    resolveKalachakraSequence(moonLongitude);
  const dehaSign = SIGNS[dehaSignIndex].english;
  const jeevaSign = SIGNS[jeevaSignIndex].english;

  const navSpan = 30 / 9;
  const fracElapsedInPada = (normalizeDegrees(moonLongitude) % navSpan) / navSpan;
  const elapsedParamYears = paramayus * fracElapsedInPada;
  const balanceParamYears = paramayus - elapsedParamYears;

  const birthMs = Date.parse(birthUtcIso);
  let cursorMs = addDays(birthMs, -elapsedParamYears * yearDays);
  const mahadashas: DashaPeriod[] = [];

  // Run 2 cycles so charts with 83y/85y/86y Paramayus remain covered past the first cycle
  for (let cycle = 0; cycle < 2; cycle++) {
    for (let i = 0; i < sequence.length; i++) {
      const signIdx = sequence[i];
      const signYears = KC_SIGN_YEARS[signIdx];
      const mahaDays = signYears * yearDays;
      const mahaEndMs = addDays(cursorMs, mahaDays);

      if (mahaEndMs > birthMs) {
        const antars: DashaPeriod[] = [];
        let aCursor = cursorMs;
        for (let j = 0; j < sequence.length; j++) {
          const aSignIdx = sequence[(i + j) % sequence.length];
          const aDays = (mahaDays * KC_SIGN_YEARS[aSignIdx]) / paramayus;
          const aEnd = addDays(aCursor, aDays);
          if (aEnd > birthMs) {
            const clamped = Math.max(aCursor, birthMs);
            antars.push({
              lord: SIGNS[aSignIdx].english,
              subLabel: SIGNS[aSignIdx].sanskrit,
              level: 'antar',
              startDateIso: fmtDate(clamped),
              endDateIso: fmtDate(aEnd),
              startMs: clamped,
              ...(aCursor < birthMs ? { unclampedStartMs: aCursor } : {}),
              endMs: aEnd,
              durationDays: Number(((aEnd - clamped) / 86_400_000).toFixed(1)),
              isActiveNow: referenceNowMs >= clamped && referenceNowMs < aEnd,
            });
          }
          aCursor = aEnd;
        }

        const clampedStart = Math.max(cursorMs, birthMs);
        mahadashas.push({
          lord: SIGNS[signIdx].english,
          subLabel:
            cycle === 0
              ? `${SIGNS[signIdx].sanskrit} (${signYears}y)`
              : `${SIGNS[signIdx].sanskrit} (${signYears}y · Cycle 2)`,
          level: 'maha',
          startDateIso: fmtDate(clampedStart),
          endDateIso: fmtDate(mahaEndMs),
          startMs: clampedStart,
          endMs: mahaEndMs,
          durationDays: Number(((mahaEndMs - clampedStart) / 86_400_000).toFixed(1)),
          isActiveNow: referenceNowMs >= clampedStart && referenceNowMs < mahaEndMs,
          children: antars,
        });
      }

      cursorMs = mahaEndMs;
    }
  }

  return {
    id: 'kalachakra',
    name: 'Kalachakra Dasha',
    category: 'Nakshatra (Universal)',
    cycleYears: paramayus,
    startingLabel: mahadashas[0]?.lord ?? (isSavya ? dehaSign : jeevaSign),
    balanceAtBirthFormatted: fmtYears(balanceParamYears),
    isApplicable: true,
    applicabilityStatus: 'Universal',
    applicabilityCondition: 'Applies universally (Supreme Rashi-Nakshatra dasha per BPHS Ch. 46)',
    applicabilityNote: `${isSavya ? 'Savya (Clockwise)' : 'Apasavya (Reverse)'} · Paramayus ${paramayus}y · Deha: ${dehaSign}, Jeeva: ${jeevaSign}`,
    citation: 'BPHS Ch. 46 (Kalachakra Dasha — Savya/Apasavya 8-block Navamsha-Pada scheme)',
    extraMeta: `Deha: ${dehaSign} · Jeeva: ${jeevaSign}`,
    mahadashas,
  };
}

// --- JAIMINI RASHI DASHA HELPERS (CHARA & NARAYANA) ---

// Vishamapada (odd-footed / direct) signs per Jaimini Sutra / BPHS Ch. 46: Ar(0), Ta(1), Ge(2), Li(6), Sc(7), Sg(8)
const VISHAMAPADA_SIGNS = new Set([0, 1, 2, 6, 7, 8]);

function resolveDualSignLord(
  signIndex: number,
  planets: PlanetPosition[],
): PlanetPosition {
  const byId = new Map<PlanetId, PlanetPosition>(planets.map((p) => [p.id, p]));
  // Delegate to canonical Jaimini resolver (includes modality tie-breaker) so durations & predictions agree.
  const { lord } = resolveJaiminiSignLord(signIndex, planets);
  return byId.get(lord)!;
}

function computeRashiDashaYears(
  signIndex: number,
  planets: PlanetPosition[],
  applyExaltDebilAdjust: boolean,
): number {
  const lord = resolveDualSignLord(signIndex, planets);
  const direct = VISHAMAPADA_SIGNS.has(signIndex);

  let years: number;
  if (lord.signIndex === signIndex) {
    years = 12;
  } else {
    const steps = direct
      ? (lord.signIndex - signIndex + 12) % 12
      : (signIndex - lord.signIndex + 12) % 12;
    years = steps; // count from sign to lord minus 1 (since 1st sign = 0 steps; adjacent sign = 1 year)
  }

  if (applyExaltDebilAdjust) {
    if (lord.dignity === 'Exalted') years = Math.min(12, years + 1);
    else if (lord.dignity === 'Debilitated') years = Math.max(1, years - 1);
  }
  return Math.max(1, Math.min(12, years));
}

function compareSignStrength(
  signA: number,
  signB: number,
  planets: PlanetPosition[],
): { stronger: number; reason: string } {
  const occA = planets.filter((p) => p.signIndex === signA).length;
  const occB = planets.filter((p) => p.signIndex === signB).length;
  if (occA !== occB) {
    return occA > occB
      ? { stronger: signA, reason: `${SIGNS[signA].english} has more occupants (${occA} vs ${occB})` }
      : { stronger: signB, reason: `${SIGNS[signB].english} has more occupants (${occB} vs ${occA})` };
  }

  // Dual > Fixed > Movable
  const modScore = (s: number) =>
    SIGNS[s].modality === 'dual' ? 3 : SIGNS[s].modality === 'fixed' ? 2 : 1;
  if (modScore(signA) !== modScore(signB)) {
    return modScore(signA) > modScore(signB)
      ? { stronger: signA, reason: `${SIGNS[signA].english} (${SIGNS[signA].modality}) outranks ${SIGNS[signB].english}` }
      : { stronger: signB, reason: `${SIGNS[signB].english} (${SIGNS[signB].modality}) outranks ${SIGNS[signA].english}` };
  }

  const lordA = resolveDualSignLord(signA, planets);
  const lordB = resolveDualSignLord(signB, planets);
  return lordA.degreeInSign >= lordB.degreeInSign
    ? { stronger: signA, reason: `${SIGNS[signA].english} lord (${lordA.id}) has higher degree advancement` }
    : { stronger: signB, reason: `${SIGNS[signB].english} lord (${lordB.id}) has higher degree advancement` };
}

function buildRashiDashaPeriods(
  signSequence: number[],
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number,
  applyExaltDebilAdjust: boolean,
): { mahadashas: DashaPeriod[]; totalCycleYears: number } {
  const yearDays = yearMode === 'savana_360' ? 360 : 365.2425;
  const birthMs = Date.parse(birthUtcIso);
  let cursorMs = birthMs;
  const mahadashas: DashaPeriod[] = [];
  let totalCycleYears = 0;

  // Generate 2 full cycles (~120-160y) so life span is fully covered
  const durations = signSequence.map((s) =>
    computeRashiDashaYears(s, planets, applyExaltDebilAdjust),
  );
  totalCycleYears = durations.reduce((a, b) => a + b, 0);

  for (let cycle = 0; cycle < 2; cycle++) {
    for (let i = 0; i < 12; i++) {
      const signIdx = signSequence[i];
      const yrs = cycle === 0 ? durations[i] : Math.max(1, 12 - durations[i]);
      const mahaDays = yrs * yearDays;
      const mahaEndMs = addDays(cursorMs, mahaDays);

      // 12 equal Antardashas starting from sign (or next sign) following sign's direct/reverse polarity
      const antarDirect = VISHAMAPADA_SIGNS.has(signIdx);
      const antars: DashaPeriod[] = [];
      const antarDays = mahaDays / 12;
      let aCursor = cursorMs;
      for (let j = 0; j < 12; j++) {
        const step = j + 1;
        const aSignIdx = antarDirect
          ? (signIdx + step) % 12
          : (signIdx - step + 12) % 12;
        const aEnd = addDays(aCursor, antarDays);
        antars.push({
          lord: SIGNS[aSignIdx].english,
          subLabel: SIGNS[aSignIdx].sanskrit,
          level: 'antar',
          startDateIso: fmtDate(aCursor),
          endDateIso: fmtDate(aEnd),
          startMs: aCursor,
          endMs: aEnd,
          durationDays: Number(antarDays.toFixed(1)),
          isActiveNow: referenceNowMs >= aCursor && referenceNowMs < aEnd,
        });
        aCursor = aEnd;
      }

      mahadashas.push({
        lord: SIGNS[signIdx].english,
        subLabel:
          cycle === 0
            ? `${SIGNS[signIdx].sanskrit} (${yrs}y)`
            : `${SIGNS[signIdx].sanskrit} · C2 (${yrs}y)`,
        level: 'maha',
        startDateIso: fmtDate(cursorMs),
        endDateIso: fmtDate(mahaEndMs),
        startMs: cursorMs,
        endMs: mahaEndMs,
        durationDays: Number(mahaDays.toFixed(1)),
        isActiveNow: referenceNowMs >= cursorMs && referenceNowMs < mahaEndMs,
        children: antars,
      });

      cursorMs = mahaEndMs;
    }
  }

  return { mahadashas, totalCycleYears };
}

/**
 * 4. CHARA DASHA (Jaimini / K.N. Rao BPHS Ch. 46 standard).
 */
export function computeCharaDasha(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const lagnaSign = ascendant.signIndex;
  const ninthSign = (lagnaSign + 8) % 12;
  const isDirect = VISHAMAPADA_SIGNS.has(ninthSign);

  const seq: number[] = [];
  for (let i = 0; i < 12; i++) {
    seq.push(isDirect ? (lagnaSign + i) % 12 : (lagnaSign - i + 12) % 12);
  }

  const { mahadashas, totalCycleYears } = buildRashiDashaPeriods(
    seq,
    planets,
    birthUtcIso,
    yearMode,
    referenceNowMs,
    false, // K.N. Rao BPHS standard omits ±1 exaltation/debilitation adjustment
  );

  return {
    id: 'chara',
    name: 'Chara Dasha (Jaimini)',
    category: 'Rashi (Jaimini)',
    cycleYears: totalCycleYears,
    startingLabel: SIGNS[lagnaSign].english,
    balanceAtBirthFormatted: `${computeRashiDashaYears(lagnaSign, planets, false)}y 0m 0d`,
    isApplicable: true,
    applicabilityStatus: 'Universal',
    applicabilityCondition: 'Applies to all natal charts universally (Jaimini Rashi Dasha)',
    applicabilityNote: `Starts from Lagna (${SIGNS[lagnaSign].english}) · ${isDirect ? 'Direct' : 'Reverse'} progression (9th sign ${SIGNS[ninthSign].english}).`,
    citation: 'BPHS Ch. 46 / Jaimini Sutras (K.N. Rao Chara Dasha standard)',
    mahadashas,
  };
}

/**
 * 5. NARAYANA DASHA (Jaimini Padakrama Rashi Dasha) per BPHS Ch. 46.
 */
export function computeNarayanaDasha(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const h1Sign = ascendant.signIndex;
  const h7Sign = (ascendant.signIndex + 6) % 12;
  const strengthWin = compareSignStrength(h1Sign, h7Sign, planets);
  const startSign = strengthWin.stronger;

  // Direction is determined by the 9th sign from the initiating sign
  const ninthFromStart = (startSign + 8) % 12;
  const isDirect = VISHAMAPADA_SIGNS.has(ninthFromStart);
  const dir = isDirect ? 1 : -1;
  const mod = SIGNS[startSign].modality;

  const seq: number[] = [];
  if (mod === 'movable') {
    for (let i = 0; i < 12; i++) {
      seq.push((startSign + dir * i + 120) % 12);
    }
  } else if (mod === 'fixed') {
    // Jump every 6th sign (step ±5)
    for (let i = 0; i < 12; i++) {
      seq.push((startSign + dir * i * 5 + 120) % 12);
    }
  } else {
    // Dual sign Padakrama triad progression: (0,4,8), (9,1,5), (6,10,2), (3,7,11) forward/reverse
    const offsets = [0, 4, 8, 9, 1, 5, 6, 10, 2, 3, 7, 11];
    for (const off of offsets) {
      seq.push((startSign + dir * off + 120) % 12);
    }
  }

  const { mahadashas, totalCycleYears } = buildRashiDashaPeriods(
    seq,
    planets,
    birthUtcIso,
    yearMode,
    referenceNowMs,
    true, // BPHS / Sanjay Rath Narayana includes ±1 exaltation/debilitation adjustment
  );

  return {
    id: 'narayana',
    name: 'Narayana Dasha (Jaimini)',
    category: 'Rashi (Jaimini)',
    cycleYears: totalCycleYears,
    startingLabel: SIGNS[startSign].english,
    balanceAtBirthFormatted: `${computeRashiDashaYears(startSign, planets, true)}y 0m 0d`,
    isApplicable: true,
    applicabilityStatus: 'Universal',
    applicabilityCondition: 'Applies universally (Padakrama Phalita Rashi Dasha)',
    applicabilityNote: `Initiated from ${startSign === h1Sign ? '1st house' : '7th house'} (${SIGNS[startSign].english}): ${strengthWin.reason} · ${mod} ${isDirect ? 'direct' : 'reverse'} order.`,
    citation: 'BPHS Ch. 46 (Narayana / Padakrama Dasha)',
    mahadashas,
  };
}

/**
 * 5b. SHOOLA DASHA (Jaimini longevity, resilience & high-attention transition cycle).
 * Fixed 9 years per sign (108-year 12-sign cycle). Starts from the stronger of the
 * 1st (Lagna) or 7th house. Direct if starting sign is odd (Aries..Aquarius),
 * reverse if even (Taurus..Pisces). 12 equal Antardashas of 9 months each.
 * Framed strictly as vitality & health-attention pacing — never fatalistic.
 */
export function computeShoolaDasha(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const h1Sign = ascendant.signIndex;
  const h7Sign = (ascendant.signIndex + 6) % 12;
  const strengthWin = compareSignStrength(h1Sign, h7Sign, planets);
  const startSign = strengthWin.stronger;
  const isOddStart = startSign % 2 === 0; // 0=Aries(odd), 1=Taurus(even), ...
  const dir = isOddStart ? 1 : -1;
  const yearDays = yearMode === 'savana_360' ? 360 : 365.2425;
  const mahaDays = 9 * yearDays;
  const antarDays = mahaDays / 12;

  const birthMs = Date.parse(birthUtcIso);
  let cursorMs = birthMs;
  const mahadashas: DashaPeriod[] = [];

  for (let i = 0; i < 12; i++) {
    const signIdx = (startSign + dir * i + 120) % 12;
    const mahaEndMs = addDays(cursorMs, mahaDays);

    const antars: DashaPeriod[] = [];
    let aCursor = cursorMs;
    for (let j = 0; j < 12; j++) {
      const aSignIdx = (signIdx + dir * j + 120) % 12;
      const aEnd = addDays(aCursor, antarDays);
      antars.push({
        lord: SIGNS[aSignIdx].english,
        subLabel: SIGNS[aSignIdx].sanskrit,
        level: 'antar',
        startDateIso: fmtDate(aCursor),
        endDateIso: fmtDate(aEnd),
        startMs: aCursor,
        endMs: aEnd,
        durationDays: Number(antarDays.toFixed(1)),
        isActiveNow: referenceNowMs >= aCursor && referenceNowMs < aEnd,
      });
      aCursor = aEnd;
    }

    mahadashas.push({
      lord: SIGNS[signIdx].english,
      subLabel: `${SIGNS[signIdx].sanskrit} (9y)`,
      level: 'maha',
      startDateIso: fmtDate(cursorMs),
      endDateIso: fmtDate(mahaEndMs),
      startMs: cursorMs,
      endMs: mahaEndMs,
      durationDays: Number(mahaDays.toFixed(1)),
      isActiveNow: referenceNowMs >= cursorMs && referenceNowMs < mahaEndMs,
      children: antars,
    });
    cursorMs = mahaEndMs;
  }

  return {
    id: 'shoola',
    name: 'Shoola Dasha (Jaimini)',
    category: 'Rashi (Jaimini)',
    cycleYears: 108,
    startingLabel: SIGNS[startSign].english,
    balanceAtBirthFormatted: '9y 0m 0d',
    isApplicable: true,
    applicabilityStatus: 'Universal',
    applicabilityCondition: 'Applies universally (fixed 9y/sign Jaimini vitality & transition cycle)',
    applicabilityNote: `Initiated from ${startSign === h1Sign ? '1st house' : '7th house'} (${SIGNS[startSign].english}): ${strengthWin.reason} · ${isOddStart ? 'Odd/Direct' : 'Even/Reverse'} order. Framed strictly for vitality, preventive health vigilance, and life-transition planning — never fatalism.`,
    citation: 'Jaimini Upadesha Sutras Ch. 2.1 (Shoola Dasha — vitality & resilience cycle)',
    mahadashas,
  };
}

// --- 7 ADDITIONAL CLASSICAL BPHS CH. 46 CONDITIONAL NAKSHATRA DASHAS ---

/**
 * 6. SHODASHOTTARI DASHA (116y, 8 planets excluding Rahu).
 * Condition (BPHS Ch. 46): Lagna in Moon's Hora during Krishna Paksha OR Lagna in Sun's Hora during Shukla Paksha.
 */
const SHODASHOTTARI_ORDER: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Sun', years: 11 },
  { lord: 'Mars', years: 12 },
  { lord: 'Jupiter', years: 13 },
  { lord: 'Saturn', years: 14 },
  { lord: 'Ketu', years: 15 },
  { lord: 'Moon', years: 16 },
  { lord: 'Mercury', years: 17 },
  { lord: 'Venus', years: 18 },
];

export function computeShodashottariDasha(
  moonLongitude: number,
  sunLongitude: number,
  ascendant: AscendantInfo,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nak = getNakshatraInfo(moonLongitude);
  // Count forward from Pushya (index 7)
  const countFromPushya = (nak.nakshatraIndex - 7 + 27) % 27;
  const startIdx = countFromPushya % 8;

  const isShukla = normalizeDegrees(moonLongitude - sunLongitude) < 180;
  const isOddLagna = ascendant.signIndex % 2 === 0;
  const firstHalf = ascendant.degreeInSign < 15;
  const isSunHora = isOddLagna ? firstHalf : !firstHalf;

  const applicable = (isShukla && isSunHora) || (!isShukla && !isSunHora);
  const horaLabel = isSunHora ? 'Sun Hora (Leo)' : 'Moon Hora (Cancer)';
  const pakshaLabel = isShukla ? 'Shukla Paksha' : 'Krishna Paksha';

  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    SHODASHOTTARI_ORDER,
    startIdx,
    nak.fractionElapsedInNakshatra,
    116,
    birthUtcIso,
    yearMode,
    referenceNowMs,
  );

  return {
    id: 'shodashottari',
    name: 'Shodashottari Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 116,
    startingLabel: SHODASHOTTARI_ORDER[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition: 'Lagna in Sun Hora during Shukla Paksha OR Moon Hora during Krishna Paksha',
    applicabilityNote: applicable
      ? `Met: ${pakshaLabel} birth with Lagna in ${horaLabel}.`
      : `Not met: ${pakshaLabel} birth, but Lagna is in ${horaLabel}.`,
    citation: 'BPHS Ch. 46 (Shodashottari Dasha — 116y cycle from Pushya)',
    mahadashas,
  };
}

/**
 * 7. DWADASHOTTARI DASHA (112y, 8 planets excluding Venus).
 * Condition (BPHS Ch. 46): Lagna in Venus's Navamsha (Taurus or Libra in D-9).
 */
const DWADASHOTTARI_ORDER: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Sun', years: 7 },
  { lord: 'Jupiter', years: 9 },
  { lord: 'Ketu', years: 11 },
  { lord: 'Mercury', years: 13 },
  { lord: 'Rahu', years: 15 },
  { lord: 'Mars', years: 17 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Moon', years: 21 },
];

export function computeDwadashottariDasha(
  moonLongitude: number,
  ascendant: AscendantInfo,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nak = getNakshatraInfo(moonLongitude);
  // Count backward from Revati (index 26) to birth nakshatra
  const countBackFromRevati = (26 - nak.nakshatraIndex + 27) % 27;
  const startIdx = countBackFromRevati % 8;

  const d9Sign = ascendant.navamshaSignIndex;
  const applicable = d9Sign === 1 || d9Sign === 6; // Taurus or Libra

  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    DWADASHOTTARI_ORDER,
    startIdx,
    nak.fractionElapsedInNakshatra,
    112,
    birthUtcIso,
    yearMode,
    referenceNowMs,
  );

  return {
    id: 'dwadashottari',
    name: 'Dwadashottari Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 112,
    startingLabel: DWADASHOTTARI_ORDER[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition: 'D-9 Navamsha Lagna in Taurus or Libra (Venusian Navamsha)',
    applicabilityNote: applicable
      ? `Met: D-9 Navamsha Lagna is ${ascendant.navamshaSignName} (ruled by Venus).`
      : `Not met: D-9 Navamsha Lagna is ${ascendant.navamshaSignName} (requires Taurus or Libra).`,
    citation: 'BPHS Ch. 46 (Dwadashottari Dasha — 112y cycle from Revati reverse)',
    mahadashas,
  };
}

/**
 * 8. PANCHOTTARI DASHA (105y, 7 planets Sun..Saturn).
 * Condition (BPHS Ch. 46): Cancer Lagna in both D-1 (Rashi) and D-12 (Dwadashamsha).
 */
const PANCHOTTARI_ORDER: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Sun', years: 12 },
  { lord: 'Mercury', years: 13 },
  { lord: 'Saturn', years: 14 },
  { lord: 'Mars', years: 15 },
  { lord: 'Venus', years: 16 },
  { lord: 'Moon', years: 17 },
  { lord: 'Jupiter', years: 18 },
];

export function computePanchottariDasha(
  moonLongitude: number,
  ascendant: AscendantInfo,
  d12LagnaSignIndex: number,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nak = getNakshatraInfo(moonLongitude);
  // Count forward from Anuradha (index 16)
  const countFromAnuradha = (nak.nakshatraIndex - 16 + 27) % 27;
  const startIdx = countFromAnuradha % 7;

  const applicable = ascendant.signIndex === 3 && d12LagnaSignIndex === 3;

  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    PANCHOTTARI_ORDER,
    startIdx,
    nak.fractionElapsedInNakshatra,
    105,
    birthUtcIso,
    yearMode,
    referenceNowMs,
  );

  return {
    id: 'panchottari',
    name: 'Panchottari Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 105,
    startingLabel: PANCHOTTARI_ORDER[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition: 'Cancer Lagna in both D-1 (Rashi) and D-12 (Dwadashamsha)',
    applicabilityNote: applicable
      ? 'Met: Both D-1 Lagna and D-12 Dwadashamsha Lagna are Cancer.'
      : `Not met: D-1 Lagna is ${ascendant.signName} and D-12 Lagna is ${SIGNS[d12LagnaSignIndex].english}.`,
    citation: 'BPHS Ch. 46 (Panchottari Dasha — 105y cycle from Anuradha)',
    mahadashas,
  };
}

/**
 * 9. SHATABDIKA DASHA (100y, 7 planets Sun..Saturn).
 * Condition (BPHS Ch. 46): Vargottama Lagna (D-1 sign == D-9 sign).
 */
const SHATABDIKA_ORDER: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Sun', years: 5 },
  { lord: 'Moon', years: 5 },
  { lord: 'Venus', years: 10 },
  { lord: 'Mercury', years: 10 },
  { lord: 'Jupiter', years: 20 },
  { lord: 'Mars', years: 20 },
  { lord: 'Saturn', years: 30 },
];

export function computeShatabdikaDasha(
  moonLongitude: number,
  ascendant: AscendantInfo,
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nak = getNakshatraInfo(moonLongitude);
  // Count forward from Revati (index 26)
  const countFromRevati = (nak.nakshatraIndex - 26 + 27) % 27;
  const startIdx = countFromRevati % 7;

  const applicable = ascendant.signIndex === ascendant.navamshaSignIndex;

  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    SHATABDIKA_ORDER,
    startIdx,
    nak.fractionElapsedInNakshatra,
    100,
    birthUtcIso,
    yearMode,
    referenceNowMs,
  );

  return {
    id: 'shatabdika',
    name: 'Shatabdika Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 100,
    startingLabel: SHATABDIKA_ORDER[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition: 'Vargottama Lagna (D-1 Lagna sign equals D-9 Navamsha Lagna sign)',
    applicabilityNote: applicable
      ? `Met: Lagna is Vargottama in ${ascendant.signName} (both D-1 and D-9).`
      : `Not met: D-1 Lagna is ${ascendant.signName}, while D-9 Lagna is ${ascendant.navamshaSignName}.`,
    citation: 'BPHS Ch. 46 (Shatabdika Dasha — 100y cycle from Revati)',
    mahadashas,
  };
}

/**
 * 10. CHATURASHITI SAMA DASHA (84y, 7 planets × 12 years).
 * Condition (BPHS Ch. 46): 10th house lord placed in the 10th house.
 */
const CHATURASHITI_ORDER: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Sun', years: 12 },
  { lord: 'Moon', years: 12 },
  { lord: 'Mars', years: 12 },
  { lord: 'Mercury', years: 12 },
  { lord: 'Jupiter', years: 12 },
  { lord: 'Venus', years: 12 },
  { lord: 'Saturn', years: 12 },
];

export function computeChaturashitiSamaDasha(
  moonLongitude: number,
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nak = getNakshatraInfo(moonLongitude);
  // Count forward from Swati (index 14)
  const countFromSwati = (nak.nakshatraIndex - 14 + 27) % 27;
  const startIdx = countFromSwati % 7;

  const tenthSign = (ascendant.signIndex + 9) % 12;
  const tenthLordId = SIGNS[tenthSign].lord;
  const tenthLord = planets.find((p) => p.id === tenthLordId)!;
  const applicable = tenthLord.wholeSignHouse === 10;

  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    CHATURASHITI_ORDER,
    startIdx,
    nak.fractionElapsedInNakshatra,
    84,
    birthUtcIso,
    yearMode,
    referenceNowMs,
    14, // 2 cycles = 168y so lifespans past 84y (minus birth elapsed balance) remain covered
  );

  return {
    id: 'chaturashiti_sama',
    name: 'Chaturashiti Sama Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 84,
    startingLabel: CHATURASHITI_ORDER[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition: '10th house lord placed in the 10th house',
    applicabilityNote: applicable
      ? `Met: 10th lord ${tenthLordId} occupies H10 (${tenthLord.signName}).`
      : `Not met: 10th lord ${tenthLordId} is in H${tenthLord.wholeSignHouse} (${tenthLord.signName}), not H10.`,
    citation: 'BPHS Ch. 46 (Chaturashiti Sama Dasha — 84y cycle from Swati)',
    mahadashas,
  };
}

/**
 * 11. DWISAPTATI SAMA DASHA (72y, 8 planets × 9 years excluding Ketu).
 * Condition (BPHS Ch. 46): Lagna lord in 7th house OR 7th lord in 1st house (Lagna).
 */
const DWISAPTATI_ORDER: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Sun', years: 9 },
  { lord: 'Moon', years: 9 },
  { lord: 'Mars', years: 9 },
  { lord: 'Mercury', years: 9 },
  { lord: 'Jupiter', years: 9 },
  { lord: 'Venus', years: 9 },
  { lord: 'Saturn', years: 9 },
  { lord: 'Rahu', years: 9 },
];

export function computeDwisaptatiSamaDasha(
  moonLongitude: number,
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nak = getNakshatraInfo(moonLongitude);
  // Count forward from Mula (index 18)
  const countFromMula = (nak.nakshatraIndex - 18 + 27) % 27;
  const startIdx = countFromMula % 8;

  const lagnaLordId = SIGNS[ascendant.signIndex].lord;
  const seventhLordId = SIGNS[(ascendant.signIndex + 6) % 12].lord;
  const lagnaLord = planets.find((p) => p.id === lagnaLordId)!;
  const seventhLord = planets.find((p) => p.id === seventhLordId)!;
  const applicable = lagnaLord.wholeSignHouse === 7 || seventhLord.wholeSignHouse === 1;

  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    DWISAPTATI_ORDER,
    startIdx,
    nak.fractionElapsedInNakshatra,
    72,
    birthUtcIso,
    yearMode,
    referenceNowMs,
    16, // 2 cycles = 144y
  );

  return {
    id: 'dwisaptati_sama',
    name: 'Dwisaptati Sama Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 72,
    startingLabel: DWISAPTATI_ORDER[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition: 'Lagna lord in 7th house OR 7th lord in 1st house (Lagna)',
    applicabilityNote: applicable
      ? `Met: ${lagnaLord.wholeSignHouse === 7 ? `Lagna lord ${lagnaLordId} is in H7` : `7th lord ${seventhLordId} is in H1`}.`
      : `Not met: Lagna lord ${lagnaLordId} is in H${lagnaLord.wholeSignHouse} and 7th lord ${seventhLordId} is in H${seventhLord.wholeSignHouse}.`,
    citation: 'BPHS Ch. 46 (Dwisaptati Sama Dasha — 72y cycle from Mula)',
    mahadashas,
  };
}

/**
 * 12. SHASHTIHAYANI DASHA (60y, 8 planets excluding Ketu: 10,10,10,6,6,6,6,6).
 * Condition (BPHS Ch. 46): Sun placed in the 1st house (Lagna).
 */
const SHASHTIHAYANI_ORDER: Array<{ lord: PlanetId; years: number; nakCount: number }> = [
  { lord: 'Jupiter', years: 10, nakCount: 3 }, // Ashwini, Bharani, Krittika
  { lord: 'Sun', years: 10, nakCount: 4 }, // Rohini, Mrigashira, Ardra, Punarvasu
  { lord: 'Mars', years: 10, nakCount: 3 }, // Pushya, Ashlesha, Magha
  { lord: 'Moon', years: 6, nakCount: 4 }, // P.Phal, U.Phal, Hasta, Chitra
  { lord: 'Mercury', years: 6, nakCount: 3 }, // Swati, Vishakha, Anuradha
  { lord: 'Venus', years: 6, nakCount: 4 }, // Jyeshtha, Mula, P.Ash, U.Ash
  { lord: 'Saturn', years: 6, nakCount: 3 }, // Shravana, Dhanishta, Shatabhisha
  { lord: 'Rahu', years: 6, nakCount: 3 }, // P.Bhadra, U.Bhadra, Revati
];

export function computeShashtihayaniDasha(
  moonLongitude: number,
  planets: PlanetPosition[],
  birthUtcIso: string,
  yearMode: DashaYearMode,
  referenceNowMs: number = Date.now(),
): MultiDashaSystemResult {
  const nakSpan = 360 / 27;
  const nakFloat = normalizeDegrees(moonLongitude) / nakSpan;

  let accum = 0;
  let startIdx = 0;
  let fracElapsed = 0;
  for (let i = 0; i < SHASHTIHAYANI_ORDER.length; i++) {
    const count = SHASHTIHAYANI_ORDER[i].nakCount;
    if (nakFloat < accum + count) {
      startIdx = i;
      fracElapsed = (nakFloat - accum) / count;
      break;
    }
    accum += count;
  }

  const sun = planets.find((p) => p.id === 'Sun')!;
  const applicable = sun.wholeSignHouse === 1;

  const seq = SHASHTIHAYANI_ORDER.map((s) => ({ lord: s.lord, years: s.years }));
  const { mahadashas, balanceYears } = buildNakshatraPeriods(
    seq,
    startIdx,
    fracElapsed,
    60,
    birthUtcIso,
    yearMode,
    referenceNowMs,
    16, // 2 cycles = 120y
  );

  return {
    id: 'shashtihayani',
    name: 'Shashtihayani Dasha',
    category: 'Nakshatra (Conditional)',
    cycleYears: 60,
    startingLabel: seq[startIdx].lord,
    balanceAtBirthFormatted: fmtYears(balanceYears),
    isApplicable: applicable,
    applicabilityStatus: applicable ? 'Applicable' : 'Not Applicable',
    applicabilityCondition: 'Sun placed in the 1st house (Lagna)',
    applicabilityNote: applicable
      ? `Met: Sun occupies H1 (${sun.signName}).`
      : `Not met: Sun is in H${sun.wholeSignHouse} (${sun.signName}), requires Sun in H1.`,
    citation: 'BPHS Ch. 46 (Shashtihayani Dasha — 60y cycle from Ashwini)',
    mahadashas,
  };
}

/**
 * Assemble all 13 Parashari & Jaimini Dasha systems into one unified bundle with applicability evaluations.
 */
export function computeAllMultiDashas(params: {
  vimshottari: VimshottariResult;
  moonLongitude: number;
  sunLongitude: number;
  isDayBirth: boolean;
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  vargas: Record<VargaId, VargaChartData>;
  birthUtcIso: string;
  yearMode: DashaYearMode;
  referenceNowMs?: number;
}): MultiDashaBundle {
  const refNow = params.referenceNowMs ?? Date.now();
  const v = params.vimshottari;

  const vimAsSystem: MultiDashaSystemResult = {
    id: 'vimshottari',
    name: 'Vimshottari Dasha',
    category: 'Nakshatra (Universal)',
    cycleYears: 120,
    startingLabel: v.startingLord,
    balanceAtBirthFormatted: v.balanceAtBirthFormatted,
    isApplicable: true,
    applicabilityStatus: 'Universal',
    applicabilityCondition: 'Applies to all natal charts universally (Primary Kali Yuga Dasha)',
    applicabilityNote: `Universal baseline · Moon in ${v.moonNakshatra} (${v.yearLengthDays}d year).`,
    citation: v.citation,
    mahadashas: v.mahadashas,
  };

  const yogini = computeYoginiDasha(params.moonLongitude, params.birthUtcIso, params.yearMode, refNow);
  const ashtottari = computeAshtottariDasha(
    params.moonLongitude,
    params.sunLongitude,
    params.isDayBirth,
    params.ascendant,
    params.planets,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const kalachakra = computeKalachakraDasha(
    params.moonLongitude,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const chara = computeCharaDasha(
    params.ascendant,
    params.planets,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const narayana = computeNarayanaDasha(
    params.ascendant,
    params.planets,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const shodashottari = computeShodashottariDasha(
    params.moonLongitude,
    params.sunLongitude,
    params.ascendant,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const dwadashottari = computeDwadashottariDasha(
    params.moonLongitude,
    params.ascendant,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const panchottari = computePanchottariDasha(
    params.moonLongitude,
    params.ascendant,
    params.vargas.D12.lagnaSignIndex,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const shatabdika = computeShatabdikaDasha(
    params.moonLongitude,
    params.ascendant,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const chaturashitiSama = computeChaturashitiSamaDasha(
    params.moonLongitude,
    params.ascendant,
    params.planets,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const dwisaptatiSama = computeDwisaptatiSamaDasha(
    params.moonLongitude,
    params.ascendant,
    params.planets,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const shashtihayani = computeShashtihayaniDasha(
    params.moonLongitude,
    params.planets,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );
  const shoola = computeShoolaDasha(
    params.ascendant,
    params.planets,
    params.birthUtcIso,
    params.yearMode,
    refNow,
  );

  const allSystems: MultiDashaSystemResult[] = [
    vimAsSystem,
    yogini,
    kalachakra,
    chara,
    narayana,
    shoola,
    ashtottari,
    shodashottari,
    dwadashottari,
    panchottari,
    shatabdika,
    chaturashitiSama,
    dwisaptatiSama,
    shashtihayani,
  ];

  // Keep reference type usage clean
  const _checkId: DashaSystemId = allSystems[0].id;
  void _checkId;

  return {
    vimshottari: v,
    yogini,
    ashtottari,
    kalachakra,
    chara,
    narayana,
    shoola,
    shodashottari,
    dwadashottari,
    panchottari,
    shatabdika,
    chaturashitiSama,
    dwisaptatiSama,
    shashtihayani,
    allSystems,
  };
}

export interface DashaSubPeriodTemplateItem {
  lord: string;
  subLabel?: string;
  weight: number;
}

/**
 * Returns the canonical ordered sub-period sequence and exact classical duration weights
 * for ANY of the 13 Dasha systems, unaffected by birth-date clamping on the opening Mahadasha.
 * Used for both Pratyantardasha (Level 3) and Sukshma Dasha (Level 4) subdivision.
 */
export function getDashaSubPeriodTemplate(
  system: MultiDashaSystemResult,
  maha: DashaPeriod,
): DashaSubPeriodTemplateItem[] {
  switch (system.id) {
    case 'vimshottari':
      return VIMSHOTTARI_ORDER.map((lord) => ({
        lord,
        weight: VIMSHOTTARI_YEARS[lord],
      }));
    case 'yogini':
      return YOGINI_ORDER.map((y) => ({
        lord: `${y.name} (${y.lord})`,
        subLabel: y.lord,
        weight: y.years,
      }));
    case 'ashtottari':
      return ASHTOTTARI_ORDER.map((a) => ({ lord: a.lord, weight: a.years }));
    case 'shodashottari':
      return SHODASHOTTARI_ORDER.map((s) => ({ lord: s.lord, weight: s.years }));
    case 'dwadashottari':
      return DWADASHOTTARI_ORDER.map((d) => ({ lord: d.lord, weight: d.years }));
    case 'panchottari':
      return PANCHOTTARI_ORDER.map((p) => ({ lord: p.lord, weight: p.years }));
    case 'shatabdika':
      return SHATABDIKA_ORDER.map((s) => ({ lord: s.lord, weight: s.years }));
    case 'chaturashiti_sama':
      return CHATURASHITI_ORDER.map((c) => ({ lord: c.lord, weight: c.years }));
    case 'dwisaptati_sama':
      return DWISAPTATI_ORDER.map((d) => ({ lord: d.lord, weight: d.years }));
    case 'shashtihayani':
      return SHASHTIHAYANI_ORDER.map((s) => ({ lord: s.lord, weight: s.years }));
    case 'kalachakra': {
      // If this Mahadasha already has all 9 Antardashas, use it directly.
      // For a birth-clamped opening Mahadasha (< 9 Antardashas), reconstruct its exact rotated
      // 9-slot sequence by matching its surviving Antardasha suffix against a full 9-slot Mahadasha
      // (avoiding the bug of starting PD/SD from the NEXT Mahadasha's sign).
      let ordered: DashaPeriod[];
      if (maha.children && maha.children.length === 9) {
        ordered = maha.children;
      } else {
        const ref = system.mahadashas.find((m) => m.children && m.children.length === 9)?.children;
        const suffix = maha.children ?? [];
        if (ref && ref.length === 9 && suffix.length > 0) {
          let matchStart = -1;
          for (let start = 0; start < 9; start++) {
            let ok = true;
            for (let k = 0; k < suffix.length; k++) {
              const refIdx = (start + (9 - suffix.length) + k) % 9;
              if (ref[refIdx].lord.trim().toLowerCase() !== suffix[k].lord.trim().toLowerCase()) {
                ok = false;
                break;
              }
            }
            if (ok) {
              matchStart = start;
              break;
            }
          }
          ordered =
            matchStart >= 0
              ? Array.from({ length: 9 }, (_, i) => ref[(matchStart + i) % 9])
              : suffix;
        } else {
          ordered = suffix;
        }
      }
      return ordered.map((child) => {
        const sIdx = SIGNS.findIndex(
          (s) => s.english.toLowerCase() === child.lord.trim().toLowerCase(),
        );
        return {
          lord: child.lord,
          subLabel: child.subLabel,
          weight: sIdx >= 0 ? KC_SIGN_YEARS[sIdx] : Math.max(1, child.durationDays),
        };
      });
    }
    case 'chara':
    case 'narayana':
    case 'shoola': {
      // 12 equal signs following the exact direct/reverse polarity of this Mahadasha's children
      if (maha.children && maha.children.length === 12) {
        return maha.children.map((child) => ({
          lord: child.lord,
          subLabel: child.subLabel,
          weight: 1,
        }));
      }
      const mahaSignIdx = SIGNS.findIndex(
        (s) => s.english.toLowerCase() === maha.lord.trim().toLowerCase(),
      );
      const baseIdx = mahaSignIdx >= 0 ? mahaSignIdx : 0;
      const direct = VISHAMAPADA_SIGNS.has(baseIdx);
      const items: DashaSubPeriodTemplateItem[] = [];
      for (let j = 0; j < 12; j++) {
        const sIdx = direct ? (baseIdx + j + 1) % 12 : (baseIdx - j - 1 + 12) % 12;
        items.push({
          lord: SIGNS[sIdx].english,
          subLabel: SIGNS[sIdx].sanskrit,
          weight: 1,
        });
      }
      return items;
    }
  }
}
