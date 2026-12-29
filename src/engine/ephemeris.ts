import SwissEph from 'swisseph-wasm';
import { DateTime } from 'luxon';
import type {
  AshtakavargaForwardHorizonMonths,
  AshtakavargaForwardTransitSample,
  AshtakavargaForwardTriggerReport,
  ArudhaExceptionMode,
  AscendantInfo,
  AshtakavargaResult,
  AyanamsaId,
  BacktestCaseEvaluation,
  BacktestCohortCase,
  BacktestRunResult,
  BirthInput,
  BtrLifeEvent,
  BtrLockedWeights,
  BtrScanResult,
  CalculationConfig,
  CalculationResult,
  ChakrasBundleResult,
  DailyTimingResult,
  DashaPeriodLevel,
  DashaPeriodPredictionResult,
  DashaSystemId,
  EventEclipseWindow,
  EventMoonTrigger,
  EventScannerHorizonYears,
  EventSlowPlanetStation,
  ExactTransitContact,
  FutureEventScanResult,
  GulikaMode,
  HouseSystemId,
  JaiminiKarakaScheme,
  KpAyanamsaSubLordDelta,
  KpAyanamsaVariant,
  KpConsistencyReport,
  KpRulingPlanetsResult,
  LearnedDomainWeightsRow,
  MuhurtaActivityId,
  NodeMode,
  Phase2ParashariBundle,
  Phase3SystemsBundle,
  Phase4NatalBundle,
  PlanetId,
  PlanetPosition,
  PranaDayWindow,
  PrashnaMuhurtaBundleResult,
  ResearchRuleDefinition,
  SbcRayMode,
  SbcSlowMoverSegment,
  SbcSlowMoverTimelineResult,
  SensitivityReport,
  SensitivitySample,
  SevenPlanetId,
  SpecialPointInfo,
  SynthesisDomainId,
  SynthesisResult,
  TajikaVarshaphalaResult,
  TransitOverlayResult,
  TriplePassSummary,
  VargaVariant,
} from '../shared/types.ts';
import { resolveHistoricalTimezone } from './timezone.ts';
import {
  PLANET_META,
  SIGNS,
  buildBhavaCusps,
  computeParashariAspects,
  computeVimshottariDasha,
  evaluateCombustion,
  evaluateDignity,
  findBhavaChalitHouse,
  formatDms,
  getNakshatraInfo,
  getNavamshaSignIndex,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import { computeAllVargas, computeVargaPlacement, computeVimshopakaBala } from './vargas.ts';
import { computeAshtakavarga, evaluateTransitOverlay } from './ashtakavarga.ts';
import { buildAshtakavargaForwardTriggerReport } from './ashtakavargaForwardScanner.ts';
import {
  HORA_ORDER,
  WEEKDAY_LORDS,
  computeAprakashaUpagrahas,
  computePlanetaryAvasthas,
  computeBhavaBala,
  computeShadbala,
  computeSpecialLagnas,
  getSaturnPortionIndex,
} from './shadbala.ts';
import { computeBhavaSandhiReport } from './bhavaSandhi.ts';
import { detectClassicalYogas } from './yogas.ts';
import {
  computeAllMultiDashas,
  computeCharaDasha,
  computeNarayanaDasha,
  computeShoolaDasha,
} from './multiDasha.ts';
import { computeDailyTiming } from './panchang.ts';
import { computeJaiminiAnalysis } from './jaimini.ts';
import { buildJaiminiClassicalTools } from './jaiminiClassicalTools.ts';
import { computeJaiminiExtraDashas } from './jaiminiExtraDashas.ts';
import { computeKpAnalysis, computeKpRulingPlanets, resolveKpLords } from './kp.ts';
import { buildFastNatalKpSnapshot } from './kpPredictiveRules.ts';
import { buildTajikaVarshaphala } from './tajika.ts';
import { computeNadiBhriguAnalysis } from './nadi.ts';
import {
  buildDashaPeriodPrediction,
  computeSubPranadashas,
  computeSubPratyantardashas,
  computeSubSukshmadashas,
  findActiveSubPeriodOnDate,
  resolveDashaLordPlanets,
} from './dashaPredictions.ts';
import { buildPhase5Synthesis, type HorizonMonthlyTransitSample } from './synthesis.ts';
import {
  buildSbcTimelineEvaluator,
  computeAllChakras,
  getNakshatra28Index,
  isPlanetStationary,
} from './chakras.ts';
import {
  type KpHoraryDomainId,
  type KpHoraryRangeId,
  type KpHoraryResult,
  evaluateKpHoraryJudgment,
  lookupKpHorarySeed,
} from './kpHorary.ts';
import {
  type DashaLordTrajectoryInput,
  computeTaraAndSensitivePoints,
} from './sensitivePoints.ts';
import {
  computeLalKitabAnalysis,
  computeMuhurtaEvaluation,
  computeOptionalCrossTradition,
  computePanchaPakshi,
  computePrashnaAndAshtamangala,
  computeSwaraNimitta,
} from './ancillary.ts';
import {
  BTR_VARGA_IDS,
  type BtrEvaluatedPoint,
  type BtrEventTransitContext,
  type BtrTithiPraveshaContext,
  type BtrVargaId,
  assembleBtrScanResult,
  evaluateBtrCandidateClassicalDiagnostics,
  normalizeLockedWeights,
  scoreBtrCandidatePoint,
} from './btr.ts';
import {
  applyBenjaminiHochbergFdr,
  assembleBacktestResult,
  evaluateRuleOnChart,
  evaluateWithinChartNegativeControls,
} from './researchLab.ts';
import {
  buildFutureEventScanReport,
  collectRefinementSeedDates,
  evaluateRefinedDomainInstant,
  type EventScannerTransitSample,
} from './eventScanner.ts';
import {
  findExactTransitContacts,
  type ExactContactTargetPoint,
} from './exactContacts.ts';
import {
  buildTithiPraveshaReport,
  findTithiPraveshaJd,
  getTithiMeta,
} from './tithiPravesha.ts';
import { localNowTimeStr, localTodayIso } from '../utils/dateTime.ts';

export const AYANAMSA_LABELS: Record<AyanamsaId, string> = {
  lahiri: 'Lahiri (Chitrapaksha)',
  true_chitrapaksha: 'True Chitrapaksha (Spica 180°)',
  raman: 'B.V. Raman',
  kp: 'Krishnamurti (KP)',
  fagan_bradley: 'Fagan-Bradley',
};

export const HOUSE_SYSTEM_LABELS: Record<HouseSystemId, string> = {
  whole_sign: 'Whole Sign + Bhava Chalit (Equal Midpoints)',
  equal: 'Equal House (Ascendant Midpoints)',
  sripati: 'Sripati (Porphyry Midpoints)',
  placidus: 'Placidus (Cusp Starts)',
};

let sweInstance: SwissEph | null = null;
let sweInitPromise: Promise<SwissEph> | null = null;

async function getSwissEph(): Promise<SwissEph> {
  if (sweInstance) return sweInstance;
  if (!sweInitPromise) {
    sweInitPromise = (async () => {
      const instance = new SwissEph();
      await instance.initSwissEph();
      sweInstance = instance;
      return instance;
    })();
  }
  return sweInitPromise;
}

function getSiderealModeConst(
  swe: SwissEph,
  ayanamsa: AyanamsaId,
  kpVariant?: KpAyanamsaVariant,
): number {
  const runtimeConstants = swe as unknown as Record<string, number>;
  if (kpVariant === 'kp_new') {
    return runtimeConstants.SE_SIDM_KRISHNAMURTI_VP291 ?? 45;
  }
  if (kpVariant === 'kp_old') {
    return swe.SE_SIDM_KRISHNAMURTI;
  }
  switch (ayanamsa) {
    case 'true_chitrapaksha':
      return runtimeConstants.SE_SIDM_TRUE_CITRA ?? 27;
    case 'raman':
      return swe.SE_SIDM_RAMAN;
    case 'kp':
      return swe.SE_SIDM_KRISHNAMURTI;
    case 'fagan_bradley':
      return swe.SE_SIDM_FAGAN_BRADLEY;
    case 'lahiri':
    default:
      return swe.SE_SIDM_LAHIRI;
  }
}

function getHouseSystemCode(houseSystem: HouseSystemId): string {
  switch (houseSystem) {
    case 'equal':
      return 'E';
    case 'sripati':
      return 'O'; // Porphyry midpoints match Sripati Bhava Madhya
    case 'placidus':
      return 'P';
    case 'whole_sign':
    default:
      return 'E';
  }
}

interface RawSnapshot {
  julianDayUt: number;
  ayanamsaDegrees: number;
  ascendantLon: number;
  mcLon: number;
  bhavaCuspsRaw: number[];
  rawPlanets: Record<PlanetId, { lon: number; lat: number; speedLon: number }>;
}

function computeRawSnapshot(
  swe: SwissEph,
  jdUt: number,
  latitude: number,
  longitude: number,
  config: CalculationConfig,
  kpVariant?: KpAyanamsaVariant,
): RawSnapshot {
  const sidMode = getSiderealModeConst(swe, config.ayanamsa, kpVariant);
  swe.set_sid_mode(sidMode, 0, 0);
  const ayanamsaDegrees = swe.get_ayanamsa_ut(jdUt);
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;

  const hsys = getHouseSystemCode(config.houseSystem);
  const houses = swe.houses_ex(jdUt, swe.SEFLG_SIDEREAL, latitude, longitude, hsys);
  const ascendantLon = normalizeDegrees(houses.ascmc[0]);
  const mcLon = normalizeDegrees(houses.ascmc[1]);

  const bhavaCuspsRaw: number[] = [];
  for (let i = 1; i <= 12; i++) {
    bhavaCuspsRaw.push(normalizeDegrees(houses.cusps[i]));
  }

  const bodyMap: Array<[PlanetId, number]> = [
    ['Sun', swe.SE_SUN],
    ['Moon', swe.SE_MOON],
    ['Mars', swe.SE_MARS],
    ['Mercury', swe.SE_MERCURY],
    ['Jupiter', swe.SE_JUPITER],
    ['Venus', swe.SE_VENUS],
    ['Saturn', swe.SE_SATURN],
    ['Rahu', config.nodeMode === 'mean' ? swe.SE_MEAN_NODE : swe.SE_TRUE_NODE],
  ];

  const rawPlanets = {} as RawSnapshot['rawPlanets'];
  for (const [id, sweId] of bodyMap) {
    const arr = swe.calc_ut(jdUt, sweId, flags);
    rawPlanets[id] = {
      lon: normalizeDegrees(arr[0]),
      lat: arr[1],
      speedLon: arr[3],
    };
  }

  rawPlanets.Ketu = {
    lon: normalizeDegrees(rawPlanets.Rahu.lon + 180),
    lat: -rawPlanets.Rahu.lat,
    speedLon: rawPlanets.Rahu.speedLon,
  };

  return {
    julianDayUt: jdUt,
    ayanamsaDegrees,
    ascendantLon,
    mcLon,
    bhavaCuspsRaw,
    rawPlanets,
  };
}

/**
 * Exact astronomical solar altitude (degrees) using Swiss Ephemeris equatorial RA/Decl + GMST.
 */
function solarAltitudeDeg(
  swe: SwissEph,
  jdUt: number,
  latitude: number,
  longitude: number,
): number {
  const eqFlags = swe.SEFLG_SWIEPH | swe.SEFLG_EQUATORIAL;
  const sunEq = swe.calc_ut(jdUt, swe.SE_SUN, eqFlags);
  const raDeg = sunEq[0];
  const declRad = (sunEq[1] * Math.PI) / 180;
  const latRad = (latitude * Math.PI) / 180;
  const gmstHours = swe.sidtime(jdUt);
  const lstDeg = normalizeDegrees(gmstHours * 15 + longitude);
  const haRad = ((lstDeg - raDeg) * Math.PI) / 180;
  const sinAlt =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad);
  return (Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180) / Math.PI;
}

function utcMsToJd(swe: SwissEph, ms: number): number {
  const d = new Date(ms);
  const hourDec =
    d.getUTCHours() +
    d.getUTCMinutes() / 60 +
    d.getUTCSeconds() / 3600 +
    d.getUTCMilliseconds() / 3_600_000;
  return swe.julday(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), hourDec);
}

/**
 * Find exact sunrise and sunset timestamps (ms UTC) for a given local calendar day.
 * Standard upper-limb refraction horizon = -0.8333°.
 */
function findLocalDaySunEvents(
  swe: SwissEph,
  localMiddayDt: DateTime,
  latitude: number,
  longitude: number,
): { sunriseMs: number; sunsetMs: number } {
  const HORIZON = -0.8333;
  const startOfDayMs = localMiddayDt.startOf('day').toMillis();
  const stepMs = 15 * 60_000;

  let sunriseMs: number | null = null;
  let sunsetMs: number | null = null;

  let prevAlt = solarAltitudeDeg(swe, utcMsToJd(swe, startOfDayMs), latitude, longitude);

  for (let i = 1; i <= 96; i++) {
    const tMs = startOfDayMs + i * stepMs;
    const alt = solarAltitudeDeg(swe, utcMsToJd(swe, tMs), latitude, longitude);
    if (prevAlt < HORIZON && alt >= HORIZON && sunriseMs === null) {
      let lo = tMs - stepMs;
      let hi = tMs;
      for (let iter = 0; iter < 14; iter++) {
        const mid = (lo + hi) / 2;
        if (solarAltitudeDeg(swe, utcMsToJd(swe, mid), latitude, longitude) >= HORIZON) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
      sunriseMs = Math.round((lo + hi) / 2);
    } else if (prevAlt >= HORIZON && alt < HORIZON && sunsetMs === null) {
      let lo = tMs - stepMs;
      let hi = tMs;
      for (let iter = 0; iter < 14; iter++) {
        const mid = (lo + hi) / 2;
        if (solarAltitudeDeg(swe, utcMsToJd(swe, mid), latitude, longitude) < HORIZON) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
      sunsetMs = Math.round((lo + hi) / 2);
    }
    prevAlt = alt;
  }

  // Fallback for extreme polar latitudes (midnight sun / polar night)
  const fallbackSunrise = startOfDayMs + 6 * 3_600_000;
  const fallbackSunset = startOfDayMs + 18 * 3_600_000;
  return {
    sunriseMs: sunriseMs ?? fallbackSunrise,
    sunsetMs: sunsetMs ?? fallbackSunset,
  };
}

/**
 * Resolve the active Vedic day window [sunriseMs, sunsetMs, nextSunriseMs] containing targetMs.
 * Crucially handles pre-sunrise births (e.g., 00:00 IST) by anchoring to the preceding sunrise!
 */
function resolveVedicDayWindow(
  swe: SwissEph,
  targetDt: DateTime,
  latitude: number,
  longitude: number,
): {
  sunriseMs: number;
  sunsetMs: number;
  nextSunriseMs: number;
  vedicWeekday: number; // 0=Sun..6=Sat
  isDaytime: boolean;
} {
  const targetMs = targetDt.toMillis();
  const todayEvents = findLocalDaySunEvents(swe, targetDt, latitude, longitude);

  if (targetMs >= todayEvents.sunriseMs) {
    const tomorrowEvents = findLocalDaySunEvents(
      swe,
      targetDt.plus({ days: 1 }),
      latitude,
      longitude,
    );
    const luxonWeekday = targetDt.weekday; // 1=Mon..7=Sun
    const vedicWeekday = luxonWeekday === 7 ? 0 : luxonWeekday;
    return {
      sunriseMs: todayEvents.sunriseMs,
      sunsetMs: todayEvents.sunsetMs,
      nextSunriseMs: tomorrowEvents.sunriseMs,
      vedicWeekday,
      isDaytime: targetMs < todayEvents.sunsetMs,
    };
  } else {
    const yesterdayDt = targetDt.minus({ days: 1 });
    const yesterdayEvents = findLocalDaySunEvents(swe, yesterdayDt, latitude, longitude);
    const luxonWeekday = yesterdayDt.weekday;
    const vedicWeekday = luxonWeekday === 7 ? 0 : luxonWeekday;
    return {
      sunriseMs: yesterdayEvents.sunriseMs,
      sunsetMs: yesterdayEvents.sunsetMs,
      nextSunriseMs: todayEvents.sunriseMs,
      vedicWeekday,
      isDaytime: false,
    };
  }
}

function buildAscendantInfo(ascLon: number, mcLon: number): AscendantInfo {
  const signIndex = Math.floor(ascLon / 30) % 12;
  const degreeInSign = ascLon % 30;
  const nak = getNakshatraInfo(ascLon);
  const navIdx = getNavamshaSignIndex(ascLon);
  return {
    longitude: Number(ascLon.toFixed(6)),
    signIndex,
    signName: SIGNS[signIndex].english,
    sanskritSign: SIGNS[signIndex].sanskrit,
    degreeInSign: Number(degreeInSign.toFixed(6)),
    degreeFormatted: formatDms(degreeInSign).formatted,
    nakshatraName: nak.nakshatraName,
    nakshatraLord: nak.nakshatraLord,
    pada: nak.pada,
    navamshaSignIndex: navIdx,
    navamshaSignName: SIGNS[navIdx].english,
    mcLongitude: Number(mcLon.toFixed(6)),
  };
}

function findBoundaryOffsetMinutes(
  swe: SwissEph,
  baseJdUt: number,
  latitude: number,
  longitude: number,
  config: CalculationConfig,
  direction: 1 | -1,
  extractBucket: (snap: RawSnapshot) => number,
  maxSearchMinutes: number = 90,
): number | null {
  const baseSnap = computeRawSnapshot(swe, baseJdUt, latitude, longitude, config);
  const baseBucket = extractBucket(baseSnap);

  let prevMin = 0;
  let crossedMin: number | null = null;
  for (let m = 2; m <= maxSearchMinutes; m += 2) {
    const testJd = baseJdUt + (direction * m) / 1440;
    const snap = computeRawSnapshot(swe, testJd, latitude, longitude, config);
    if (extractBucket(snap) !== baseBucket) {
      crossedMin = m;
      break;
    }
    prevMin = m;
  }
  if (crossedMin === null) return null;

  let lo = prevMin;
  let hi = crossedMin;
  for (let iter = 0; iter < 12; iter++) {
    const mid = (lo + hi) / 2;
    const testJd = baseJdUt + (direction * mid) / 1440;
    const snap = computeRawSnapshot(swe, testJd, latitude, longitude, config);
    if (extractBucket(snap) !== baseBucket) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return Number((direction * hi).toFixed(2));
}

function buildSensitivityReport(
  swe: SwissEph,
  baseJdUt: number,
  baseLocalIso: string,
  baseZone: string,
  birth: BirthInput,
  config: CalculationConfig,
  baseAsc: AscendantInfo,
  basePlanets: PlanetPosition[],
  baseBalanceYears: number,
  yearLengthDays: number,
): SensitivityReport {
  const standardOffsets = [-10, -5, -2, -1, 1, 2, 5, 10];
  const unc = Math.max(1, Math.min(60, Math.round(birth.uncertaintyMinutes || 5)));
  const offsetSet = new Set<number>(standardOffsets);
  if (unc > 0 && !offsetSet.has(unc)) {
    offsetSet.add(-unc);
    offsetSet.add(unc);
  }
  const sortedOffsets = Array.from(offsetSet).sort((a, b) => a - b);

  const baseMoon = basePlanets.find((p) => p.id === 'Moon')!;
  const baseBhavaByPlanet = new Map<PlanetId, number>(
    basePlanets.map((p) => [p.id, p.bhavaChalitHouse]),
  );

  const baseDt = DateTime.fromISO(baseLocalIso, { zone: baseZone });
  const cuspsAreStarts = config.houseSystem === 'placidus';

  const samples: SensitivitySample[] = sortedOffsets.map((offsetMinutes) => {
    const shiftedJd = baseJdUt + offsetMinutes / 1440;
    const snap = computeRawSnapshot(swe, shiftedJd, birth.latitude, birth.longitude, config);
    const asc = buildAscendantInfo(snap.ascendantLon, snap.mcLon);
    const cusps = buildBhavaCusps(snap.bhavaCuspsRaw, cuspsAreStarts);
    const moonNak = getNakshatraInfo(snap.rawPlanets.Moon.lon);
    const moonPadaLabel = `${moonNak.nakshatraName} P${moonNak.pada}`;
    const baseMoonPadaLabel = `${baseMoon.nakshatraName} P${baseMoon.pada}`;

    const bhavaShifts: string[] = [];
    for (const pid of Object.keys(snap.rawPlanets) as PlanetId[]) {
      const shiftedBhava = findBhavaChalitHouse(snap.rawPlanets[pid].lon, cusps);
      const baseBhava = baseBhavaByPlanet.get(pid);
      if (baseBhava !== undefined && shiftedBhava !== baseBhava) {
        bhavaShifts.push(`${PLANET_META[pid].abbr}: H${baseBhava}→H${shiftedBhava}`);
      }
    }

    const shiftedDasha = computeVimshottariDasha(
      snap.rawPlanets.Moon.lon,
      new Date(Date.parse(baseDt.toUTC().toISO() ?? '') + offsetMinutes * 60_000).toISOString(),
      config.dashaYearMode,
    );
    const dashaBalanceDeltaDays = Number(
      ((shiftedDasha.balanceAtBirthYears - baseBalanceYears) * yearLengthDays).toFixed(1),
    );

    const lagnaSignChanged = asc.signIndex !== baseAsc.signIndex;
    const navamshaLagnaChanged = asc.navamshaSignIndex !== baseAsc.navamshaSignIndex;
    const moonPadaChanged = moonPadaLabel !== baseMoonPadaLabel;

    const shiftedDt = baseDt.plus({ minutes: offsetMinutes });
    return {
      offsetMinutes,
      shiftedLocalTime: shiftedDt.toFormat('HH:mm:ss'),
      lagnaSignName: asc.signName,
      lagnaDegreeFormatted: asc.degreeFormatted,
      lagnaSignChanged,
      navamshaLagnaSignName: asc.navamshaSignName,
      navamshaLagnaChanged,
      moonNakshatraPada: moonPadaLabel,
      moonPadaChanged,
      bhavaShifts,
      dashaBalanceDeltaDays,
      anyCriticalFlip:
        lagnaSignChanged || navamshaLagnaChanged || moonPadaChanged || bhavaShifts.length > 0,
    };
  });

  const lagnaNextBoundaryMinutes = findBoundaryOffsetMinutes(
    swe,
    baseJdUt,
    birth.latitude,
    birth.longitude,
    config,
    1,
    (s) => Math.floor(s.ascendantLon / 30) % 12,
    120,
  );
  const lagnaPrevBoundaryMinutes = findBoundaryOffsetMinutes(
    swe,
    baseJdUt,
    birth.latitude,
    birth.longitude,
    config,
    -1,
    (s) => Math.floor(s.ascendantLon / 30) % 12,
    120,
  );
  const navamshaNextBoundaryMinutes = findBoundaryOffsetMinutes(
    swe,
    baseJdUt,
    birth.latitude,
    birth.longitude,
    config,
    1,
    (s) => getNavamshaSignIndex(s.ascendantLon),
    30,
  );
  const navamshaPrevBoundaryMinutes = findBoundaryOffsetMinutes(
    swe,
    baseJdUt,
    birth.latitude,
    birth.longitude,
    config,
    -1,
    (s) => getNavamshaSignIndex(s.ascendantLon),
    30,
  );

  const altNodeMode: NodeMode = config.nodeMode === 'true' ? 'mean' : 'true';
  const altSnap = computeRawSnapshot(swe, baseJdUt, birth.latitude, birth.longitude, {
    ...config,
    nodeMode: altNodeMode,
  });
  const baseRahu = basePlanets.find((p) => p.id === 'Rahu')!;
  const altRahuSign = Math.floor(altSnap.rawPlanets.Rahu.lon / 30) % 12;
  const altRahuNak = getNakshatraInfo(altSnap.rawPlanets.Rahu.lon);
  let nodeModeDiscrepancy: string | null = null;
  if (altRahuSign !== baseRahu.signIndex) {
    nodeModeDiscrepancy = `Switching to ${altNodeMode} nodes moves Rahu from ${baseRahu.signName} to ${SIGNS[altRahuSign].english}.`;
  } else if (altRahuNak.nakshatraIndex !== baseRahu.nakshatraIndex) {
    nodeModeDiscrepancy = `Switching to ${altNodeMode} nodes shifts Rahu's nakshatra from ${baseRahu.nakshatraName} to ${altRahuNak.nakshatraName}.`;
  }

  const withinUncertainty = samples.filter((s) => Math.abs(s.offsetMinutes) <= unc);
  const lagnaFlipsInWindow = withinUncertainty.some((s) => s.lagnaSignChanged);
  const navFlipsInWindow = withinUncertainty.some((s) => s.navamshaLagnaChanged);
  const moonOrBhavaFlipsInWindow = withinUncertainty.some(
    (s) => s.moonPadaChanged || s.bhavaShifts.length > 0,
  );

  let verdict: SensitivityReport['verdict'] = 'Stable';
  let summary = `Within ±${unc} min, the D-1 Ascendant (${baseAsc.signName}), D-9 Navamsha Lagna (${baseAsc.navamshaSignName}), and Bhava Chalit placements remain invariant.`;

  if (lagnaFlipsInWindow) {
    verdict = 'High boundary sensitivity';
    summary = `Within ±${unc} min, the D-1 Rashi Ascendant crosses a sign boundary. Whole-chart house lordships depend on birth-time rectification.`;
  } else if (navFlipsInWindow || moonOrBhavaFlipsInWindow) {
    verdict = 'Moderate sensitivity';
    const reasons: string[] = [];
    if (navFlipsInWindow) reasons.push('D-9 Navamsha Lagna changes sign');
    if (withinUncertainty.some((s) => s.moonPadaChanged)) reasons.push('Moon Nakshatra Pada shifts');
    if (withinUncertainty.some((s) => s.bhavaShifts.length > 0))
      reasons.push('Bhava Chalit house placements shift');
    summary = `Within ±${unc} min, D-1 Ascendant (${baseAsc.signName}) holds steady, but ${reasons.join(', ')}.`;
  }

  return {
    uncertaintyMinutes: unc,
    verdict,
    summary,
    lagnaNextBoundaryMinutes,
    lagnaPrevBoundaryMinutes,
    navamshaNextBoundaryMinutes,
    navamshaPrevBoundaryMinutes,
    nodeModeDiscrepancy,
    d150BoundaryNote:
      'D-60 (Shashtiamsha) lagna changes roughly every ~2 minutes and D-150 (Nadiamsha) lagna changes roughly every ~48 seconds — treat high-varga lagnas as provisional unless rectified to the second.',
    samples,
  };
}

export async function calculateChart(
  birth: BirthInput,
  config: CalculationConfig,
  referenceNowMs: number = Date.now(),
  kpVariantOverride?: KpAyanamsaVariant,
): Promise<CalculationResult> {
  const swe = await getSwissEph();

  let effectiveBirthTime = birth.birthTime;
  const isUnknownTime = Boolean(birth.isBirthTimeUnknown);
  const unknownRef: 'noon' | 'sunrise' =
    birth.unknownTimeReference === 'sunrise' ? 'sunrise' : 'noon';

  if (isUnknownTime) {
    if (unknownRef === 'sunrise') {
      const noonTz = resolveHistoricalTimezone(
        birth.latitude,
        birth.longitude,
        birth.birthDate,
        '12:00:00',
        birth.manualIanaZone,
        birth.manualUtcOffsetMinutes,
      );
      const noonDt = DateTime.fromISO(noonTz.localIso, { zone: noonTz.ianaZone });
      const sunWin = resolveVedicDayWindow(swe, noonDt, birth.latitude, birth.longitude);
      effectiveBirthTime = DateTime.fromMillis(sunWin.sunriseMs, { zone: noonTz.ianaZone }).toFormat(
        'HH:mm:ss',
      );
    } else {
      effectiveBirthTime = '12:00:00';
    }
  }

  const tz = resolveHistoricalTimezone(
    birth.latitude,
    birth.longitude,
    birth.birthDate,
    effectiveBirthTime,
    birth.manualIanaZone,
    birth.manualUtcOffsetMinutes,
  );

  const birthYearCheck = Number(birth.birthDate.slice(0, 4));
  const ephemerisRangeWarning =
    Number.isFinite(birthYearCheck) && (birthYearCheck < 1800 || birthYearCheck > 2400)
      ? `Birth year ${birthYearCheck} falls outside the bundled Swiss Ephemeris high-precision range (1800–2400 AD). Planetary positions fall back to lower-precision analytical (Moshier) approximations — verify outer planets and exact nakshatra cusps with an external ephemeris.`
      : null;

  const jdUt = swe.julday(tz.utcYear, tz.utcMonth, tz.utcDay, tz.utcHourDecimal);
  const snap = computeRawSnapshot(swe, jdUt, birth.latitude, birth.longitude, config);
  const ascendant = buildAscendantInfo(snap.ascendantLon, snap.mcLon);

  const cuspsAreStarts = config.houseSystem === 'placidus';
  const bhavaCusps = buildBhavaCusps(snap.bhavaCuspsRaw, cuspsAreStarts);

  const allSignIndices = {} as Record<PlanetId, number>;
  const allLongitudes = {} as Record<PlanetId, number>;
  for (const pid of Object.keys(snap.rawPlanets) as PlanetId[]) {
    allLongitudes[pid] = snap.rawPlanets[pid].lon;
    allSignIndices[pid] = Math.floor(snap.rawPlanets[pid].lon / 30) % 12;
  }

  const lordships = new Map<PlanetId, number[]>();
  for (let h = 1; h <= 12; h++) {
    const signIdx = (ascendant.signIndex + h - 1) % 12;
    const lord = SIGNS[signIdx].lord;
    const list = lordships.get(lord) ?? [];
    list.push(h);
    lordships.set(lord, list);
  }

  const sunLon = snap.rawPlanets.Sun.lon;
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

  const planets: PlanetPosition[] = planetOrder.map((pid) => {
    const raw = snap.rawPlanets[pid];
    const signIndex = allSignIndices[pid];
    const degreeInSign = raw.lon % 30;
    // Mean Node is always mathematically retrograde; True Node periodically moves direct (speedLon >= 0)
    const isRetrograde =
      (pid === 'Rahu' || pid === 'Ketu') && config.nodeMode === 'mean' ? true : raw.speedLon < 0;
    const nak = getNakshatraInfo(raw.lon);
    const wholeSignHouse = getWholeSignHouse(signIndex, ascendant.signIndex);
    const bhavaChalitHouse = findBhavaChalitHouse(raw.lon, bhavaCusps);
    const navSignIdx = getNavamshaSignIndex(raw.lon);
    const navHouse = getWholeSignHouse(navSignIdx, ascendant.navamshaSignIndex);
    const { dignity, citation } = evaluateDignity(pid, signIndex, degreeInSign, allSignIndices);
    const combustion = evaluateCombustion(pid, raw.lon, sunLon, isRetrograde);

    const aspectOffsets =
      pid === 'Mars'
        ? [3, 6, 7]
        : pid === 'Jupiter'
          ? [4, 6, 8]
          : pid === 'Saturn'
            ? [2, 6, 9]
            : [6];
    const aspectsHouses = aspectOffsets.map((o) => ((wholeSignHouse - 1 + o) % 12) + 1);

    return {
      id: pid,
      sanskritName: PLANET_META[pid].sanskrit,
      abbreviation: PLANET_META[pid].abbr,
      longitude: Number(raw.lon.toFixed(6)),
      latitude: Number(raw.lat.toFixed(6)),
      speedLongitude: Number(raw.speedLon.toFixed(6)),
      isRetrograde,
      signIndex,
      signName: SIGNS[signIndex].english,
      sanskritSign: SIGNS[signIndex].sanskrit,
      degreeInSign: Number(degreeInSign.toFixed(6)),
      degreeFormatted: formatDms(degreeInSign).formatted,
      nakshatraIndex: nak.nakshatraIndex,
      nakshatraName: nak.nakshatraName,
      nakshatraLord: nak.nakshatraLord,
      pada: nak.pada,
      wholeSignHouse,
      bhavaChalitHouse,
      shiftsInBhavaChalit: wholeSignHouse !== bhavaChalitHouse,
      navamshaSignIndex: navSignIdx,
      navamshaSignName: SIGNS[navSignIdx].english,
      navamshaHouse: navHouse,
      dignity,
      dignityCitation: citation,
      isCombust: combustion.isCombust,
      distanceFromSunDeg: combustion.distanceFromSunDeg,
      combustionOrbDeg: combustion.combustionOrbDeg,
      lordsHouses: lordships.get(pid) ?? [],
      aspectsHouses,
    };
  });

  const aspects = computeParashariAspects(planets);
  const vimshottari = computeVimshottariDasha(
    snap.rawPlanets.Moon.lon,
    tz.utcIso,
    config.dashaYearMode,
    referenceNowMs,
  );

  // --- PHASE 2 FULL PARASHARI & MULTI-DASHA CALCULATIONS ---
  const vargaVariant: VargaVariant = config.vargaVariant ?? 'bphs_standard';
  const gulikaMode: GulikaMode = config.gulikaMode ?? 'separate_start_middle';

  const vargas = computeAllVargas(ascendant.longitude, allLongitudes, vargaVariant);
  const vimshopaka = computeVimshopakaBala(vargas, allSignIndices);

  const sevenSignIndices: Record<SevenPlanetId, number> = {
    Sun: allSignIndices.Sun,
    Moon: allSignIndices.Moon,
    Mars: allSignIndices.Mars,
    Mercury: allSignIndices.Mercury,
    Jupiter: allSignIndices.Jupiter,
    Venus: allSignIndices.Venus,
    Saturn: allSignIndices.Saturn,
  };
  const ashtakavarga = computeAshtakavarga(ascendant.signIndex, sevenSignIndices);

  // Resolve astronomical sunrise/sunset for active Vedic day
  const birthLocalDt = DateTime.fromISO(tz.localIso, { zone: tz.ianaZone });
  const birthMs = birthLocalDt.toMillis();
  const sunWin = resolveVedicDayWindow(swe, birthLocalDt, birth.latitude, birth.longitude);

  const sunriseJd = utcMsToJd(swe, sunWin.sunriseMs);
  const sunriseSunArr = swe.calc_ut(
    sunriseJd,
    swe.SE_SUN,
    swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL,
  );
  const sunriseSunLon = normalizeDegrees(sunriseSunArr[0]);
  const minutesSinceSunrise = Math.max(0, (birthMs - sunWin.sunriseMs) / 60_000);

  // Active Hora lord at birth
  const dayDurationMs = Math.max(3600_000, sunWin.sunsetMs - sunWin.sunriseMs);
  const nightDurationMs = Math.max(3600_000, sunWin.nextSunriseMs - sunWin.sunsetMs);
  const horaIndex = sunWin.isDaytime
    ? Math.min(11, Math.floor(((birthMs - sunWin.sunriseMs) / dayDurationMs) * 12))
    : 12 + Math.min(11, Math.floor(((birthMs - sunWin.sunsetMs) / nightDurationMs) * 12));
  const varaLord = WEEKDAY_LORDS[sunWin.vedicWeekday % 7];
  const horaLord = HORA_ORDER[(HORA_ORDER.indexOf(varaLord) + horaIndex) % 7];

  const fractionOfDayOrNight = sunWin.isDaytime
    ? Math.max(0, Math.min(0.999, (birthMs - sunWin.sunriseMs) / dayDurationMs))
    : Math.max(0, Math.min(0.999, (birthMs - sunWin.sunsetMs) / nightDurationMs));
  const localHourFromMidnight =
    birthLocalDt.hour + birthLocalDt.minute / 60 + birthLocalDt.second / 3600;

  const shadbala = computeShadbala({
    planets,
    bhavaCusps,
    vargas,
    ayanamsaDegrees: snap.ayanamsaDegrees,
    vedicWeekday: sunWin.vedicWeekday,
    isDayBirth: sunWin.isDaytime,
    fractionOfDayOrNight,
    localHourFromMidnight,
    horaLord,
  });

  const bhavaBala = computeBhavaBala({ planets, bhavaCusps }, shadbala);
  const bhavaSandhi = computeBhavaSandhiReport(planets, bhavaCusps);

  const moonPos = planets.find((p) => p.id === 'Moon')!;
  const avasthas = computePlanetaryAvasthas(planets, {
    ascendantSignIndex: ascendant.signIndex,
    moonNakshatraIndex: moonPos.nakshatraIndex,
    ghatisSinceSunrise: minutesSinceSunrise / 24,
  });
  const specialLagnas = computeSpecialLagnas(
    ascendant,
    moonPos,
    sunriseSunLon,
    minutesSinceSunrise,
  );

  // Upagrahas: Aprakasha (Dhuma..Upaketu) + Time-based Gulika & Mandi via Swiss Ephemeris Ascendant
  const aprakasha = computeAprakashaUpagrahas(sunLon, ascendant.signIndex);
  const saturnPartIdx = getSaturnPortionIndex(sunWin.vedicWeekday, sunWin.isDaytime);
  const activeSpanStart = sunWin.isDaytime ? sunWin.sunriseMs : sunWin.sunsetMs;
  const activePartMs = (sunWin.isDaytime ? dayDurationMs : nightDurationMs) / 8;

  const gulikaStartMs = activeSpanStart + saturnPartIdx * activePartMs;
  const mandiMs =
    gulikaMode === 'identical_start'
      ? gulikaStartMs
      : activeSpanStart + (saturnPartIdx + 0.5) * activePartMs;

  const sidMode = getSiderealModeConst(swe, config.ayanamsa);
  swe.set_sid_mode(sidMode, 0, 0);
  const gulikaAscLon = normalizeDegrees(
    swe.houses_ex(
      utcMsToJd(swe, gulikaStartMs),
      swe.SEFLG_SIDEREAL,
      birth.latitude,
      birth.longitude,
      'E',
    ).ascmc[0],
  );
  const mandiAscLon =
    gulikaMode === 'identical_start'
      ? gulikaAscLon
      : normalizeDegrees(
          swe.houses_ex(
            utcMsToJd(swe, mandiMs),
            swe.SEFLG_SIDEREAL,
            birth.latitude,
            birth.longitude,
            'E',
          ).ascmc[0],
        );

  const makeTimeUpagraha = (
    id: string,
    name: string,
    lon: number,
    tsMs: number,
    note: string,
    citation: string,
  ): SpecialPointInfo => {
    const signIndex = Math.floor(lon / 30) % 12;
    const nak = getNakshatraInfo(lon);
    const localTime = DateTime.fromMillis(tsMs, { zone: tz.ianaZone }).toFormat('HH:mm:ss');
    return {
      id,
      name,
      category: 'Time Upagraha',
      longitude: Number(lon.toFixed(6)),
      signIndex,
      signName: SIGNS[signIndex].english,
      degreeFormatted: formatDms(lon % 30).formatted,
      nakshatraIndex: nak.nakshatraIndex,
      nakshatraName: nak.nakshatraName,
      nakshatraLord: nak.nakshatraLord,
      pada: nak.pada,
      wholeSignHouse: getWholeSignHouse(signIndex, ascendant.signIndex),
      note: `${note} · Rising at ${localTime}`,
      citation,
    };
  };

  const gulikaPoint = makeTimeUpagraha(
    'gulika',
    'Gulika',
    gulikaAscLon,
    gulikaStartMs,
    `Saturn portion #${saturnPartIdx + 1}/8 start (${sunWin.isDaytime ? 'Day' : 'Night'})`,
    'BPHS Ch. 3 / Uttara Kalamrita',
  );
  const mandiPoint = makeTimeUpagraha(
    'mandi',
    'Mandi',
    mandiAscLon,
    mandiMs,
    gulikaMode === 'identical_start'
      ? 'Configured identical to Gulika (portion start)'
      : `Saturn portion #${saturnPartIdx + 1}/8 midpoint (${sunWin.isDaytime ? 'Day' : 'Night'})`,
    gulikaMode === 'identical_start'
      ? 'BPHS Ch. 3 (Gulika = Mandi tradition)'
      : 'Uttara Kalamrita / Phaladeepika (Mandi at portion midpoint)',
  );

  const upagrahas: SpecialPointInfo[] = [gulikaPoint, mandiPoint, ...aprakasha];
  const yogas = detectClassicalYogas(ascendant, planets);

  // Unified Multi-Dasha Bundle (all 13 Universal, Rashi, & Conditional BPHS systems)
  const multiDasha = computeAllMultiDashas({
    vimshottari,
    moonLongitude: snap.rawPlanets.Moon.lon,
    sunLongitude: sunLon,
    isDayBirth: sunWin.isDaytime,
    ascendant,
    planets,
    vargas,
    birthUtcIso: tz.utcIso,
    yearMode: config.dashaYearMode,
    referenceNowMs,
  });

  const sensitivePoints = computeTaraAndSensitivePoints(
    ascendant,
    planets,
    vargas,
    vargaVariant,
  );

  const phase2: Phase2ParashariBundle = {
    vargas,
    vargaVariant,
    gulikaMode,
    vimshopaka,
    ashtakavarga,
    shadbala,
    bhavaBala,
    bhavaSandhi,
    avasthas,
    specialLagnas,
    upagrahas,
    yogas,
    multiDasha,
    sensitivePoints,
    sunriseLocalIso: DateTime.fromMillis(sunWin.sunriseMs, { zone: tz.ianaZone }).toFormat('HH:mm:ss'),
    sunsetLocalIso: DateTime.fromMillis(sunWin.sunsetMs, { zone: tz.ianaZone }).toFormat('HH:mm:ss'),
    isDayBirth: sunWin.isDaytime,
  };

  const sensitivity = buildSensitivityReport(
    swe,
    jdUt,
    tz.localIso,
    tz.ianaZone,
    birth,
    config,
    ascendant,
    planets,
    vimshottari.balanceAtBirthYears,
    vimshottari.yearLengthDays,
  );
  if (isUnknownTime) {
    sensitivity.verdict = 'High boundary sensitivity';
    sensitivity.summary = `Birth time is marked unknown (computed at ${unknownRef === 'sunrise' ? `local Sunrise ${effectiveBirthTime}` : 'Local Noon 12:00:00'}). Lagna, house cusps, KP sub-lords, and D-9 Lagna are provisional — run Birth Time Rectification (BTR) with dated life events before relying on house-cusp timing.`;
  }

  // --- PHASE 3: JAIMINI & INDEPENDENT AUTHENTIC KP (KRISHNAMURTI AYANAMSA + PLACIDUS) ---
  const karakaScheme: JaiminiKarakaScheme = config.jaiminiKarakaScheme ?? 'seven';
  const arudhaExceptionMode: ArudhaExceptionMode = config.arudhaExceptionMode ?? 'bphs_standard';
  const jaimini = computeJaiminiAnalysis(ascendant, planets, karakaScheme, arudhaExceptionMode);

  // Compute authentic KP Ayanamsa + Placidus cusps & planets independently so KP is always
  // methodologically consistent even when the primary chart uses Lahiri or another ayanamsa.
  const kpConfig: CalculationConfig = { ...config, ayanamsa: 'kp', houseSystem: 'placidus' };
  const kpSnap =
    config.ayanamsa === 'kp' && !kpVariantOverride
      ? snap
      : computeRawSnapshot(swe, jdUt, birth.latitude, birth.longitude, kpConfig, kpVariantOverride);

  swe.set_sid_mode(getSiderealModeConst(swe, 'kp', kpVariantOverride), 0, 0);
  const kpPlacidusHouses = swe.houses_ex(
    jdUt,
    swe.SEFLG_SIDEREAL,
    birth.latitude,
    birth.longitude,
    'P',
  );
  const kpPlacidusCusps: number[] = [];
  for (let i = 1; i <= 12; i++) {
    kpPlacidusCusps.push(normalizeDegrees(kpPlacidusHouses.cusps[i]));
  }

  // Compare cusp sub-lords between active chart ayanamsa and KP ayanamsa to flag boundary shifts
  const subLordChanges: KpAyanamsaSubLordDelta[] = [];
  if (config.ayanamsa !== 'kp') {
    swe.set_sid_mode(getSiderealModeConst(swe, config.ayanamsa), 0, 0);
    const activePlacidusHouses = swe.houses_ex(
      jdUt,
      swe.SEFLG_SIDEREAL,
      birth.latitude,
      birth.longitude,
      'P',
    );
    for (let i = 1; i <= 12; i++) {
      const activeLords = resolveKpLords(normalizeDegrees(activePlacidusHouses.cusps[i]));
      const kpLords = resolveKpLords(kpPlacidusCusps[i - 1]);
      if (activeLords.subLord !== kpLords.subLord) {
        subLordChanges.push({
          cuspNumber: i,
          activeAyanamsaSubLord: activeLords.subLord,
          kpAyanamsaSubLord: kpLords.subLord,
          activeAyanamsaStarLord: activeLords.starLord,
          kpAyanamsaStarLord: kpLords.starLord,
        });
      }
    }
  }

  const kpConsistency: KpConsistencyReport = {
    computedWithAuthenticKpAyanamsa: true,
    activeChartAyanamsa: config.ayanamsa,
    activeChartAyanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    kpAyanamsaDegrees: Number(kpSnap.ayanamsaDegrees.toFixed(6)),
    subLordChanges,
    summary:
      config.ayanamsa === 'kp'
        ? 'Primary chart and KP modules are unified on Krishnamurti (KP) Ayanamsa with Placidus cusps.'
        : subLordChanges.length > 0
          ? `KP blocks are computed independently with Krishnamurti (KP) Ayanamsa + Placidus. Note: ${subLordChanges.length} cusp sub-lord${subLordChanges.length > 1 ? 's' : ''} (${subLordChanges.map((c) => `H${c.cuspNumber}`).join(', ')}) differ between ${AYANAMSA_LABELS[config.ayanamsa]} and KP Ayanamsa.`
          : `KP blocks are computed independently with Krishnamurti (KP) Ayanamsa + Placidus; all 12 cusp sub-lords agree with ${AYANAMSA_LABELS[config.ayanamsa]}.`,
  };

  const kp = computeKpAnalysis({
    placidusCusps: kpPlacidusCusps,
    rawPlanets: kpSnap.rawPlanets,
    ayanamsaName: AYANAMSA_LABELS.kp,
    isKpAyanamsa: true,
    nodeMode: config.nodeMode,
    ayanamsaNoticeOverride: kpConsistency.summary,
  });
  const phase3: Phase3SystemsBundle = { jaimini, kp };

  // --- PHASE 4: NADI/BHRIGU, LAL KITAB & OPTIONAL CROSS-TRADITION (TROPICAL / BAZI / NUMEROLOGY) ---
  const nadi = computeNadiBhriguAnalysis(ascendant, planets);
  const birthYearNum = Number(birth.birthDate.slice(0, 4)) || 2000;
  const currentAgeRunning = Math.max(1, new Date(referenceNowMs).getUTCFullYear() - birthYearNum + 1);
  const lalKitab = computeLalKitabAnalysis(planets, currentAgeRunning);

  // Authentic Tropical Sun & Ascendant for Western Profections & BaZi 24 Solar Terms
  const tropicalSunLon = normalizeDegrees(swe.calc_ut(jdUt, swe.SE_SUN, swe.SEFLG_SWIEPH)[0]);
  const tropicalHouses = swe.houses_ex(jdUt, 0, birth.latitude, birth.longitude, 'P');
  const tropicalAscLon = normalizeDegrees(tropicalHouses.ascmc[0]);
  const localHourNum = Number(effectiveBirthTime.slice(0, 2)) || 12;

  const optionalSystems = computeOptionalCrossTradition({
    birthDate: birth.birthDate,
    localHour: localHourNum,
    julianDayUt: jdUt,
    tropicalSunLon,
    tropicalAscLon,
    displayName: birth.placeName,
    currentYear: new Date(referenceNowMs).getUTCFullYear(),
  });
  const phase4: Phase4NatalBundle = { nadi, lalKitab, optionalSystems };

  return {
    computedAtIso: new Date().toISOString(),
    engineVersion: `Swiss Ephemeris WASM (${swe.version()})`,
    julianDayUt: Number(jdUt.toFixed(6)),
    ayanamsaId: config.ayanamsa,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    ayanamsaDegrees: Number(snap.ayanamsaDegrees.toFixed(6)),
    ayanamsaFormatted: formatDms(snap.ayanamsaDegrees).formatted,
    houseSystemId: config.houseSystem,
    houseSystemName: HOUSE_SYSTEM_LABELS[config.houseSystem],
    nodeMode: config.nodeMode,
    dashaYearMode: config.dashaYearMode,
    timezone: tz,
    ascendant,
    planets,
    bhavaCusps,
    aspects,
    vimshottari,
    sensitivity,
    phase2,
    phase3,
    phase4,
    isBirthTimeUnknown: isUnknownTime,
    unknownTimeReference: isUnknownTime ? unknownRef : undefined,
    effectiveBirthTimeUsed: effectiveBirthTime,
    ephemerisRangeWarning,
    kpConsistency,
  };
}

/**
 * Compute live Swiss Ephemeris transits for any date/time & overlay onto natal Ashtakavarga + Gochara/Vedha.
 */
export async function calculateTransitOverlay(
  birth: BirthInput,
  config: CalculationConfig,
  transitDate: string,
  transitTime: string,
  observerTimezone?: string,
  kpVariantOverride?: KpAyanamsaVariant,
): Promise<TransitOverlayResult> {
  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config, Date.now(), kpVariantOverride);
  const transitTz = resolveHistoricalTimezone(
    birth.latitude,
    birth.longitude,
    transitDate,
    transitTime,
    observerTimezone?.trim() || birth.manualIanaZone,
    observerTimezone?.trim() ? undefined : birth.manualUtcOffsetMinutes,
  );
  const jdUt = swe.julday(
    transitTz.utcYear,
    transitTz.utcMonth,
    transitTz.utcDay,
    transitTz.utcHourDecimal,
  );
  const snap = computeRawSnapshot(
    swe,
    jdUt,
    birth.latitude,
    birth.longitude,
    config,
    kpVariantOverride,
  );
  const natalMoon = natalChart.planets.find((p) => p.id === 'Moon')!;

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
  const transitList = planetOrder.map((id) => ({
    id,
    lon: snap.rawPlanets[id].lon,
    speedLon: snap.rawPlanets[id].speedLon,
  }));

  const overlaid = evaluateTransitOverlay(
    natalChart.ascendant.signIndex,
    natalMoon.signIndex,
    natalChart.phase2.ashtakavarga,
    transitList,
    config.nodeMode,
  );

  return {
    transitDate,
    transitTime,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    timezoneLabel: `${transitTz.ianaZone} (${transitTz.offsetLabel})`,
    planets: overlaid,
    citation: 'BPHS Ch. 66–72 (Ashtakavarga Gochara & Kakshya) + Phaladeepika Ch. 26 (Vedha)',
  };
}

/**
 * Compute Daily Timing (Panchang, Hora, Chaughadia, Rahu Kalam, Tara Bala & Chandra Bala).
 */
export async function calculateDailyTiming(
  targetDate: string,
  targetTime: string,
  latitude: number,
  longitude: number,
  placeName: string,
  ayanamsa: AyanamsaId,
  natalMoonLon: number,
): Promise<DailyTimingResult> {
  const swe = await getSwissEph();
  const tz = resolveHistoricalTimezone(latitude, longitude, targetDate, targetTime);
  const targetDt = DateTime.fromISO(tz.localIso, { zone: tz.ianaZone });
  const targetMs = targetDt.toMillis();

  const sunWin = resolveVedicDayWindow(swe, targetDt, latitude, longitude);
  const jdUt = swe.julday(tz.utcYear, tz.utcMonth, tz.utcDay, tz.utcHourDecimal);

  const sidMode = getSiderealModeConst(swe, ayanamsa);
  swe.set_sid_mode(sidMode, 0, 0);
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL;
  const sunLon = normalizeDegrees(swe.calc_ut(jdUt, swe.SE_SUN, flags)[0]);
  const moonLon = normalizeDegrees(swe.calc_ut(jdUt, swe.SE_MOON, flags)[0]);

  return computeDailyTiming({
    date: targetDate,
    time: targetTime,
    placeName,
    ianaZone: tz.ianaZone,
    offsetLabel: tz.offsetLabel,
    targetMs,
    sunriseMs: sunWin.sunriseMs,
    sunsetMs: sunWin.sunsetMs,
    nextSunriseMs: sunWin.nextSunriseMs,
    vedicWeekday: sunWin.vedicWeekday,
    transitSunLon: sunLon,
    transitMoonLon: moonLon,
    natalMoonLon,
  });
}

/**
 * Compute KP Ruling Planets (RP) for any date, time, location, and ayanamsa.
 */
export async function calculateKpRulingPlanets(
  queryDate: string,
  queryTime: string,
  latitude: number,
  longitude: number,
  placeName: string,
  ayanamsa: AyanamsaId,
  nodeMode: NodeMode = 'true',
  kpVariantOverride?: KpAyanamsaVariant,
): Promise<KpRulingPlanetsResult> {
  const swe = await getSwissEph();
  const tz = resolveHistoricalTimezone(latitude, longitude, queryDate, queryTime);
  const queryDt = DateTime.fromISO(tz.localIso, { zone: tz.ianaZone });
  const sunWin = resolveVedicDayWindow(swe, queryDt, latitude, longitude);

  const jdUt = swe.julday(tz.utcYear, tz.utcMonth, tz.utcDay, tz.utcHourDecimal);
  swe.set_sid_mode(getSiderealModeConst(swe, ayanamsa, kpVariantOverride), 0, 0);
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;

  const houses = swe.houses_ex(jdUt, swe.SEFLG_SIDEREAL, latitude, longitude, 'P');
  const lagnaLon = normalizeDegrees(houses.ascmc[0]);
  const sunCalc = swe.calc_ut(jdUt, swe.SE_SUN, flags);
  const sunLon = normalizeDegrees(sunCalc[0]);
  const moonLon = normalizeDegrees(swe.calc_ut(jdUt, swe.SE_MOON, flags)[0]);
  const rahuLon = normalizeDegrees(
    swe.calc_ut(jdUt, nodeMode === 'mean' ? swe.SE_MEAN_NODE : swe.SE_TRUE_NODE, flags)[0],
  );
  const ketuLon = normalizeDegrees(rahuLon + 180);

  const taraBodies: Array<{ id: PlanetId; body: number }> = [
    { id: 'Mars', body: swe.SE_MARS },
    { id: 'Mercury', body: swe.SE_MERCURY },
    { id: 'Jupiter', body: swe.SE_JUPITER },
    { id: 'Venus', body: swe.SE_VENUS },
    { id: 'Saturn', body: swe.SE_SATURN },
  ];
  const retrogradePlanets: PlanetId[] = [];
  const combustPlanets: PlanetId[] = [];
  for (const tb of taraBodies) {
    const arr = swe.calc_ut(jdUt, tb.body, flags);
    const lon = normalizeDegrees(arr[0]);
    const isRetro = arr[3] < 0;
    if (isRetro) retrogradePlanets.push(tb.id);
    if (evaluateCombustion(tb.id, lon, sunLon, isRetro).isCombust) {
      combustPlanets.push(tb.id);
    }
  }
  if (evaluateCombustion('Moon', moonLon, sunLon, false).isCombust) {
    combustPlanets.push('Moon');
  }

  return computeKpRulingPlanets({
    queryDate,
    queryTime,
    placeName,
    timezoneLabel: `${tz.ianaZone} (${tz.offsetLabel})`,
    ayanamsaName: AYANAMSA_LABELS[ayanamsa],
    vedicWeekday: sunWin.vedicWeekday,
    lagnaLon,
    moonLon,
    rahuLon,
    ketuLon,
    retrogradePlanets,
    combustPlanets,
  });
}

function signedAngleDiffDeg(actual: number, target: number): number {
  let d = normalizeDegrees(actual) - normalizeDegrees(target);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/**
 * Find exact sidereal Solar Return Julian Day (UT) where Sun longitude === natalSunLon
 * to better than 0.00005° (~0.18 arcseconds) via Newton-Raphson iteration.
 */
function findSolarReturnJd(
  swe: SwissEph,
  natalJdUt: number,
  natalSunLon: number,
  completedYears: number,
  ayanamsa: AyanamsaId,
): number {
  const SIDEREAL_YEAR_DAYS = 365.256363;
  let jd = natalJdUt + completedYears * SIDEREAL_YEAR_DAYS;
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;
  swe.set_sid_mode(getSiderealModeConst(swe, ayanamsa), 0, 0);

  for (let iter = 0; iter < 12; iter++) {
    const sunArr = swe.calc_ut(jd, swe.SE_SUN, flags);
    const diff = signedAngleDiffDeg(sunArr[0], natalSunLon);
    if (Math.abs(diff) < 1e-5) break;
    const speedDegPerDay = Math.abs(sunArr[3]) > 0.5 ? sunArr[3] : 0.9856;
    jd -= diff / speedDegPerDay;
  }
  return jd;
}

function jdUtToUtcMs(jdUt: number): number {
  // Unix epoch (1970-01-01T00:00:00Z) is JD 2440587.5
  return Math.round((jdUt - 2440587.5) * 86_400_000);
}

/**
 * Compute full Tajika / Varshaphala (Annual Solar Return) chart for any target calendar year.
 */
export async function calculateTajikaVarshaphala(
  birth: BirthInput,
  config: CalculationConfig,
  varshaYear: number,
): Promise<TajikaVarshaphalaResult> {
  const swe = await getSwissEph();
  const natalTz = resolveHistoricalTimezone(
    birth.latitude,
    birth.longitude,
    birth.birthDate,
    birth.birthTime,
    birth.manualIanaZone,
  );
  const natalJdUt = swe.julday(
    natalTz.utcYear,
    natalTz.utcMonth,
    natalTz.utcDay,
    natalTz.utcHourDecimal,
  );
  const natalSnap = computeRawSnapshot(swe, natalJdUt, birth.latitude, birth.longitude, config);
  const natalSunLon = natalSnap.rawPlanets.Sun.lon;
  const natalMoonLon = natalSnap.rawPlanets.Moon.lon;
  const natalAscSignIndex = Math.floor(natalSnap.ascendantLon / 30) % 12;

  const birthYear = Number(birth.birthDate.slice(0, 4));
  const completedYears = Math.max(0, Math.min(150, Math.round(varshaYear - birthYear)));

  const returnJdUt = findSolarReturnJd(swe, natalJdUt, natalSunLon, completedYears, config.ayanamsa);
  const nextReturnJdUt = findSolarReturnJd(
    swe,
    natalJdUt,
    natalSunLon,
    completedYears + 1,
    config.ayanamsa,
  );

  const returnMs = jdUtToUtcMs(returnJdUt);
  const nextReturnMs = jdUtToUtcMs(nextReturnJdUt);
  const returnLocalDt = DateTime.fromMillis(returnMs, { zone: natalTz.ianaZone });
  const returnUtcIso = new Date(returnMs).toISOString();

  const sunWin = resolveVedicDayWindow(swe, returnLocalDt, birth.latitude, birth.longitude);
  const varshaSnap = computeRawSnapshot(swe, returnJdUt, birth.latitude, birth.longitude, config);
  const varshaAscendant = buildAscendantInfo(varshaSnap.ascendantLon, varshaSnap.mcLon);

  const buildChartPlanets = (
    snapData: RawSnapshot,
    ascData: AscendantInfo,
  ): PlanetPosition[] => {
    const cuspsAreStarts = config.houseSystem === 'placidus';
    const chartCusps = buildBhavaCusps(snapData.bhavaCuspsRaw, cuspsAreStarts);
    const allSignIndices = {} as Record<PlanetId, number>;
    for (const pid of Object.keys(snapData.rawPlanets) as PlanetId[]) {
      allSignIndices[pid] = Math.floor(snapData.rawPlanets[pid].lon / 30) % 12;
    }
    const lordships = new Map<PlanetId, number[]>();
    for (let h = 1; h <= 12; h++) {
      const sIdx = (ascData.signIndex + h - 1) % 12;
      const lord = SIGNS[sIdx].lord;
      const list = lordships.get(lord) ?? [];
      list.push(h);
      lordships.set(lord, list);
    }
    const chartSunLon = snapData.rawPlanets.Sun.lon;
    return planetOrder.map((pid) => {
      const raw = snapData.rawPlanets[pid];
      const signIndex = allSignIndices[pid];
      const degreeInSign = raw.lon % 30;
      const isRetrograde =
        (pid === 'Rahu' || pid === 'Ketu') && config.nodeMode === 'mean' ? true : raw.speedLon < 0;
      const nak = getNakshatraInfo(raw.lon);
      const wholeSignHouse = getWholeSignHouse(signIndex, ascData.signIndex);
      const bhavaChalitHouse = findBhavaChalitHouse(raw.lon, chartCusps);
      const navSignIdx = getNavamshaSignIndex(raw.lon);
      const navHouse = getWholeSignHouse(navSignIdx, ascData.navamshaSignIndex);
      const { dignity, citation } = evaluateDignity(pid, signIndex, degreeInSign, allSignIndices);
      const combustion = evaluateCombustion(pid, raw.lon, chartSunLon, isRetrograde);
      const aspectOffsets =
        pid === 'Mars'
          ? [3, 6, 7]
          : pid === 'Jupiter'
            ? [4, 6, 8]
            : pid === 'Saturn'
              ? [2, 6, 9]
              : [6];
      const aspectsHouses = aspectOffsets.map((o) => ((wholeSignHouse - 1 + o) % 12) + 1);

      return {
        id: pid,
        sanskritName: PLANET_META[pid].sanskrit,
        abbreviation: PLANET_META[pid].abbr,
        longitude: Number(raw.lon.toFixed(6)),
        latitude: Number(raw.lat.toFixed(6)),
        speedLongitude: Number(raw.speedLon.toFixed(6)),
        isRetrograde,
        signIndex,
        signName: SIGNS[signIndex].english,
        sanskritSign: SIGNS[signIndex].sanskrit,
        degreeInSign: Number(degreeInSign.toFixed(6)),
        degreeFormatted: formatDms(degreeInSign).formatted,
        nakshatraIndex: nak.nakshatraIndex,
        nakshatraName: nak.nakshatraName,
        nakshatraLord: nak.nakshatraLord,
        pada: nak.pada,
        wholeSignHouse,
        bhavaChalitHouse,
        shiftsInBhavaChalit: wholeSignHouse !== bhavaChalitHouse,
        navamshaSignIndex: navSignIdx,
        navamshaSignName: SIGNS[navSignIdx].english,
        navamshaHouse: navHouse,
        dignity,
        dignityCitation: citation,
        isCombust: combustion.isCombust,
        distanceFromSunDeg: combustion.distanceFromSunDeg,
        combustionOrbDeg: combustion.combustionOrbDeg,
        lordsHouses: lordships.get(pid) ?? [],
        aspectsHouses,
      };
    });
  };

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

  const varshaPlanets = buildChartPlanets(varshaSnap, varshaAscendant);

  const offsetMin = returnLocalDt.offset;
  const signChar = offsetMin >= 0 ? '+' : '-';
  const absOff = Math.abs(offsetMin);
  const offLabel = `UTC${signChar}${String(Math.floor(absOff / 60)).padStart(2, '0')}:${String(absOff % 60).padStart(2, '0')}`;

  const tajikaResult = buildTajikaVarshaphala({
    varshaYear: birthYear + completedYears,
    completedYears,
    natalSunLongitude: natalSunLon,
    natalMoonLongitude: natalMoonLon,
    natalAscendantSignIndex: natalAscSignIndex,
    returnLocalFormatted: returnLocalDt.toFormat('yyyy-MM-dd HH:mm:ss'),
    returnUtcIso,
    returnTimezoneLabel: `${natalTz.ianaZone} (${offLabel})`,
    returnStartMs: returnMs,
    nextReturnMs,
    isVarshaDaytime: sunWin.isDaytime,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    varshaAscendant,
    varshaPlanets,
  });

  // Independent Vedic Tithi Pravesha (Luni-Solar Annual Return) cross-check
  const natalTithi = getTithiMeta(natalSunLon, natalMoonLon);
  const sidMode = getSiderealModeConst(swe, config.ayanamsa);
  swe.set_sid_mode(sidMode, 0, 0);
  const tpFlags = swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL;
  const evalTpSunMoon = (jd: number) => ({
    sunLon: normalizeDegrees(swe.calc_ut(jd, swe.SE_SUN, tpFlags)[0]),
    moonLon: normalizeDegrees(swe.calc_ut(jd, swe.SE_MOON, tpFlags)[0]),
  });
  const tpRoot = findTithiPraveshaJd({
    solarReturnJd: returnJdUt,
    natalSunLon,
    natalTithiAngleDeg: natalTithi.tithiAngleDeg,
    evalSunMoon: evalTpSunMoon,
  });
  const nextTpRoot = findTithiPraveshaJd({
    solarReturnJd: nextReturnJdUt,
    natalSunLon,
    natalTithiAngleDeg: natalTithi.tithiAngleDeg,
    evalSunMoon: evalTpSunMoon,
  });
  const tpMs = jdUtToUtcMs(tpRoot.returnJd);
  const nextTpMs = jdUtToUtcMs(nextTpRoot.returnJd);
  const tpLocalDt = DateTime.fromMillis(tpMs, { zone: natalTz.ianaZone });
  const nextTpLocalDt = DateTime.fromMillis(nextTpMs, { zone: natalTz.ianaZone });
  const tpCycleDurationDays =
    nextTpMs > tpMs ? Number(((nextTpMs - tpMs) / 86_400_000).toFixed(3)) : 354.367;
  const tpSunWin = resolveVedicDayWindow(swe, tpLocalDt, birth.latitude, birth.longitude);
  const tpSnap = computeRawSnapshot(swe, tpRoot.returnJd, birth.latitude, birth.longitude, config);
  const tpAscendant = buildAscendantInfo(tpSnap.ascendantLon, tpSnap.mcLon);
  const tpPlanets = buildChartPlanets(tpSnap, tpAscendant);
  const tpDayDur = Math.max(3600_000, tpSunWin.sunsetMs - tpSunWin.sunriseMs);
  const tpNightDur = Math.max(3600_000, tpSunWin.nextSunriseMs - tpSunWin.sunsetMs);
  const tpHoraIdx = tpSunWin.isDaytime
    ? Math.min(11, Math.floor(((tpMs - tpSunWin.sunriseMs) / tpDayDur) * 12))
    : 12 + Math.min(11, Math.floor(((tpMs - tpSunWin.sunsetMs) / tpNightDur) * 12));
  const tpVaraLord = WEEKDAY_LORDS[tpSunWin.vedicWeekday % 7];
  const tpHoraLord = HORA_ORDER[(HORA_ORDER.indexOf(tpVaraLord) + tpHoraIdx) % 7];
  const tpOffMin = tpLocalDt.offset;
  const tpOffChar = tpOffMin >= 0 ? '+' : '-';
  const tpAbsOff = Math.abs(tpOffMin);
  const tpOffLabel = `UTC${tpOffChar}${String(Math.floor(tpAbsOff / 60)).padStart(2, '0')}:${String(tpAbsOff % 60).padStart(2, '0')}`;

  const tithiPravesha = buildTithiPraveshaReport({
    varshaYear: birthYear + completedYears,
    completedYears,
    returnLocalFormatted: tpLocalDt.toFormat('yyyy-MM-dd HH:mm:ss'),
    returnUtcIso: new Date(tpMs).toISOString(),
    nextReturnLocalFormatted: nextTpLocalDt.toFormat('yyyy-MM-dd HH:mm:ss'),
    nextReturnUtcIso: new Date(nextTpMs).toISOString(),
    cycleDurationDays: tpCycleDurationDays,
    timezoneLabel: `${natalTz.ianaZone} (${tpOffLabel})`,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    natalSunLon,
    natalMoonLon,
    natalLagnaSignIndex: natalAscSignIndex,
    returnTithiAngleDeg: tpRoot.returnTithiAngleDeg,
    precisionArcsec: tpRoot.precisionArcsec,
    vedicWeekday: tpSunWin.vedicWeekday,
    horaLord: tpHoraLord,
    isDaytime: tpSunWin.isDaytime,
    ascendant: tpAscendant,
    planets: tpPlanets,
    tajika: tajikaResult,
  });

  return {
    ...tajikaResult,
    tithiPravesha,
  };
}

/**
 * Compute all 6 Phase 4 Classical Chakras (9x9 Sarvatobhadra, Sudarshana, Kota, Sanghatta, Kurma, Kalanala)
 * with live Swiss Ephemeris transits for any target date/time and native Name Sound (Akshara).
 */
export async function calculateChakrasBundle(
  birth: BirthInput,
  config: CalculationConfig,
  transitDate: string,
  transitTime: string,
  nameSound: string,
  sbcRayMode: SbcRayMode = '2-ray',
): Promise<ChakrasBundleResult> {
  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config);

  const natalLocalDt = DateTime.fromISO(natalChart.timezone.localIso, {
    zone: natalChart.timezone.ianaZone,
  });
  const natalSunWin = resolveVedicDayWindow(swe, natalLocalDt, birth.latitude, birth.longitude);

  const transitTz = resolveHistoricalTimezone(
    birth.latitude,
    birth.longitude,
    transitDate,
    transitTime,
    birth.manualIanaZone,
  );
  const transitJd = swe.julday(
    transitTz.utcYear,
    transitTz.utcMonth,
    transitTz.utcDay,
    transitTz.utcHourDecimal,
  );
  const transitSnap = computeRawSnapshot(swe, transitJd, birth.latitude, birth.longitude, config);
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

  const transitPlanets = planetOrder.map((id) => ({
    id,
    longitude: transitSnap.rawPlanets[id].lon,
    speedLon: transitSnap.rawPlanets[id].speedLon,
  }));

  const birthYear = Number(birth.birthDate.slice(0, 4)) || 2000;
  return computeAllChakras({
    natalAscendant: natalChart.ascendant,
    natalPlanets: natalChart.planets,
    natalVedicWeekday: natalSunWin.vedicWeekday,
    birthYear,
    birthDate: birth.birthDate,
    nodeMode: config.nodeMode,
    sbcRayMode,
    transitDate,
    transitTime,
    timezoneLabel: `${transitTz.ianaZone} (${transitTz.offsetLabel})`,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    nameSound,
    transitPlanets,
  });
}

/**
 * Scan slow movers (Jupiter, Saturn, Rahu, Ketu) across [-lookbackDays, +forwardDays]
 * around `anchorDate` using Swiss Ephemeris at 2-day stride with 1-day binary refinement
 * at every 28-Nakshatra ingress or retrograde/direct reversal.
 */
export async function calculateSbcSlowMoverTimeline(params: {
  birth: BirthInput;
  config: CalculationConfig;
  anchorDate: string;
  nameSound: string;
  sbcRayMode?: SbcRayMode;
  lookbackDays?: number;
  forwardDays?: number;
}): Promise<SbcSlowMoverTimelineResult> {
  const {
    birth,
    config,
    anchorDate,
    nameSound,
    sbcRayMode = '2-ray',
    lookbackDays = 90,
    forwardDays = 180,
  } = params;

  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config);
  const natalLocalDt = DateTime.fromISO(natalChart.timezone.localIso, {
    zone: natalChart.timezone.ianaZone,
  });
  const natalSunWin = resolveVedicDayWindow(swe, natalLocalDt, birth.latitude, birth.longitude);

  const evaluator = buildSbcTimelineEvaluator({
    natalAscendant: natalChart.ascendant,
    natalPlanets: natalChart.planets,
    natalVedicWeekday: natalSunWin.vedicWeekday,
    nameSound,
    sbcRayMode,
  });

  const anchorMs = Date.parse(`${anchorDate}T12:00:00Z`);
  const dayIso = (offsetDays: number) =>
    new Date(anchorMs + offsetDays * 86_400_000).toISOString().slice(0, 10);

  const windowStartDate = dayIso(-lookbackDays);
  const windowEndDate = dayIso(forwardDays);
  const slowOrder: Array<'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu'> = [
    'Jupiter',
    'Saturn',
    'Rahu',
    'Ketu',
  ];

  // Sample every day offset cleanly (2-day stride + exact middle day refinement on transitions)
  const jdCache = new Map<number, ReturnType<typeof computeRawSnapshot>>();
  const snapAtOffset = (offsetDays: number) => {
    const cached = jdCache.get(offsetDays);
    if (cached) return cached;
    const dStr = dayIso(offsetDays);
    const tz = resolveHistoricalTimezone(
      birth.latitude,
      birth.longitude,
      dStr,
      '12:00:00',
      birth.manualIanaZone,
    );
    const jd = swe.julday(tz.utcYear, tz.utcMonth, tz.utcDay, tz.utcHourDecimal);
    const snap = computeRawSnapshot(swe, jd, birth.latitude, birth.longitude, config);
    jdCache.set(offsetDays, snap);
    return snap;
  };

  const getState = (snap: ReturnType<typeof computeRawSnapshot>, planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu') => {
    const raw = snap.rawPlanets[planet];
    const n28 = getNakshatra28Index(raw.lon);
    const isRetro =
      (planet === 'Rahu' || planet === 'Ketu') && config.nodeMode === 'mean'
        ? true
        : raw.speedLon < 0;
    const isStationary =
      (planet === 'Rahu' || planet === 'Ketu') && config.nodeMode === 'mean'
        ? false
        : isPlanetStationary(planet, raw.speedLon);
    return { n28, isRetro, isStationary, key: `${n28}|${isRetro ? 'R' : 'D'}` };
  };

  const strideOffsets: number[] = [];
  for (let o = -lookbackDays; o < forwardDays; o += 2) strideOffsets.push(o);
  strideOffsets.push(forwardDays);

  // Warm cache once across stride offsets
  for (const o of strideOffsets) snapAtOffset(o);

  const segments: SbcSlowMoverSegment[] = [];

  for (const planet of slowOrder) {
    const nature: 'Shubha (Benefic)' | 'Papa (Malefic)' =
      planet === 'Jupiter' ? 'Shubha (Benefic)' : 'Papa (Malefic)';

    let curStart = strideOffsets[0];
    let curState = getState(snapAtOffset(curStart), planet);
    let curStationaryDates: string[] = curState.isStationary ? [dayIso(curStart)] : [];

    const pushSeg = (segStart: number, segEnd: number, st: { n28: number; isRetro: boolean }, stnDates: string[]) => {
      const startDate = dayIso(segStart);
      const endDate = dayIso(segEnd);
      const hits = evaluator.evaluate(st.n28, st.isRetro, planet);
      segments.push({
        planet,
        nakshatra28Index: st.n28,
        nakshatra28Name: evaluator.nakshatraNames28[st.n28],
        startDate,
        endDate,
        startsBeforeWindow: segStart === -lookbackDays,
        endsAfterWindow: segEnd === forwardDays,
        days: segEnd - segStart + 1,
        isCurrent: startDate <= anchorDate && anchorDate <= endDate,
        isRetro: st.isRetro,
        nature,
        hasStationary: stnDates.length > 0,
        stationaryDates: stnDates,
        targetsHit: hits.targetsHit,
        sensitiveStarsHit: hits.sensitiveStarsHit,
      });
    };

    for (let i = 1; i < strideOffsets.length; i++) {
      const nextOff = strideOffsets[i];
      const nextState = getState(snapAtOffset(nextOff), planet);
      if (nextState.key === curState.key) {
        if (nextState.isStationary) curStationaryDates.push(dayIso(nextOff));
        continue;
      }
      // Refine transition to exact 1-day boundary
      const prevOff = strideOffsets[i - 1];
      let boundaryStart = nextOff;
      if (nextOff - prevOff > 1) {
        const midOff = prevOff + 1;
        const midState = getState(snapAtOffset(midOff), planet);
        if (midState.key === nextState.key) {
          boundaryStart = midOff;
        }
      }
      pushSeg(curStart, boundaryStart - 1, curState, curStationaryDates);
      curStart = boundaryStart;
      curState = nextState;
      curStationaryDates = nextState.isStationary ? [dayIso(nextOff)] : [];
    }
    pushSeg(curStart, forwardDays, curState, curStationaryDates);
  }

  return {
    anchorDate,
    windowStartDate,
    windowEndDate,
    rayMode: sbcRayMode,
    nodeMode: config.nodeMode,
    nameSound: (nameSound.trim().toUpperCase().replace(/[^A-Z]/g, '') || 'A').slice(0, 3),
    segments,
  };
}

/**
 * Compute Phase 4 Live Prashna + Ashtamangala Prashna, Muhurta Evaluator, Pancha Pakshi & Swara Shastra.
 */
export async function calculatePrashnaMuhurtaBundle(params: {
  birth: BirthInput;
  config: CalculationConfig;
  queryDate: string;
  queryTime: string;
  activity: MuhurtaActivityId;
  arudhaSeedNumber: number;
  ashtamangalaNumbers: [number, number, number];
}): Promise<PrashnaMuhurtaBundleResult> {
  const { birth, config, queryDate, queryTime, activity, arudhaSeedNumber, ashtamangalaNumbers } =
    params;

  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config);
  const natalMoon = natalChart.planets.find((p) => p.id === 'Moon')!;
  const natalSun = natalChart.planets.find((p) => p.id === 'Sun')!;

  // Compute Prashna chart via calculateChart at the query moment
  const prashnaBirth: BirthInput = {
    birthDate: queryDate,
    birthTime: queryTime,
    latitude: birth.latitude,
    longitude: birth.longitude,
    placeName: birth.placeName,
    uncertaintyMinutes: 5,
    manualIanaZone: birth.manualIanaZone,
  };
  const prashnaChart = await calculateChart(prashnaBirth, config);
  const gulikaPt = prashnaChart.phase2.upagrahas.find((u) => u.id === 'gulika');
  const gulikaLon = gulikaPt ? gulikaPt.longitude : prashnaChart.ascendant.longitude;

  const dailyTiming = await calculateDailyTiming(
    queryDate,
    queryTime,
    birth.latitude,
    birth.longitude,
    birth.placeName,
    config.ayanamsa,
    natalMoon.longitude,
  );

  const queryLocalDt = DateTime.fromISO(prashnaChart.timezone.localIso, {
    zone: prashnaChart.timezone.ianaZone,
  });
  const queryMs = queryLocalDt.toMillis();
  const sunWin = resolveVedicDayWindow(swe, queryLocalDt, birth.latitude, birth.longitude);

  const prashna = computePrashnaAndAshtamangala({
    queryDate,
    queryTime,
    placeName: birth.placeName,
    timezoneLabel: `${prashnaChart.timezone.ianaZone} (${prashnaChart.timezone.offsetLabel})`,
    prashnaAsc: prashnaChart.ascendant,
    prashnaPlanets: prashnaChart.planets,
    gulikaLon,
    arudhaSeedNumber,
    ashtamangalaNumbers,
  });

  const muhurta = computeMuhurtaEvaluation({
    activity,
    dailyTiming,
    prashnaPlanets: prashnaChart.planets,
  });

  const panchaPakshi = computePanchaPakshi({
    natalMoonLon: natalMoon.longitude,
    natalSunLon: natalSun.longitude,
    targetDate: queryDate,
    targetMs: queryMs,
    sunriseMs: sunWin.sunriseMs,
    sunsetMs: sunWin.sunsetMs,
    nextSunriseMs: sunWin.nextSunriseMs,
    ianaZone: prashnaChart.timezone.ianaZone,
    targetVedicWeekday: sunWin.vedicWeekday,
    targetPaksha: dailyTiming.tithi.paksha,
  });

  const swaraNimitta = computeSwaraNimitta({
    vedicWeekday: sunWin.vedicWeekday,
    paksha: dailyTiming.tithi.paksha,
    targetMs: queryMs,
    sunriseMs: sunWin.sunriseMs,
  });

  return {
    prashna,
    muhurta,
    panchaPakshi,
    swaraNimitta,
  };
}

/**
 * Solve the sidereal Placidus house cusps for a given latitude whose Ascendant (Cusp 1)
 * matches `targetAscLon` exactly (KP Reader VI Horary Number → Placidus Lagna rule).
 */
function solvePlacidusCuspsForAscendant(
  swe: SwissEph,
  baseJdUt: number,
  latitude: number,
  longitude: number,
  targetAscLon: number,
): number[] {
  const safeLat = Math.max(-64, Math.min(64, latitude));
  const target = normalizeDegrees(targetAscLon);
  const signedArc = (a: number, b: number) => {
    const d = normalizeDegrees(a - b);
    return d > 180 ? d - 360 : d;
  };
  const ascAt = (jd: number) =>
    normalizeDegrees(swe.houses_ex(jd, swe.SEFLG_SIDEREAL, safeLat, longitude, 'P').ascmc[0]);

  let lo = baseJdUt - 0.5;
  let hi = baseJdUt + 0.5;
  const steps = 24;
  const stepSize = 1 / steps;
  let prevJd = lo;
  let prevDiff = signedArc(ascAt(prevJd), target);
  let foundBracket = false;

  for (let i = 1; i <= steps; i++) {
    const curJd = baseJdUt - 0.5 + i * stepSize;
    const curDiff = signedArc(ascAt(curJd), target);
    if (prevDiff <= 0 && curDiff >= 0 && Math.abs(curDiff - prevDiff) < 90) {
      lo = prevJd;
      hi = curJd;
      foundBracket = true;
      break;
    }
    prevJd = curJd;
    prevDiff = curDiff;
  }

  let solvedJd = baseJdUt;
  if (foundBracket) {
    for (let iter = 0; iter < 26; iter++) {
      const mid = (lo + hi) / 2;
      const diff = signedArc(ascAt(mid), target);
      if (Math.abs(diff) < 0.0005) {
        solvedJd = mid;
        break;
      }
      if (diff < 0) lo = mid;
      else hi = mid;
      solvedJd = mid;
    }
  }

  const houses = swe.houses_ex(solvedJd, swe.SEFLG_SIDEREAL, safeLat, longitude, 'P');
  const cusps: number[] = [];
  for (let i = 1; i <= 12; i++) {
    cusps.push(normalizeDegrees(houses.cusps[i]));
  }
  if (foundBracket) {
    // Anchor Cusp 1 strictly to the selected table start longitude to prevent float drift
    cusps[0] = target;
  }
  return cusps;
}

/**
 * Compute full KP Horary Prashna chart & deterministic answer for any number range
 * (`1-249`, `1-108`, `1-2193`, `1-27`, `1-12`, or `live` query moment).
 */
export async function calculateKpHoraryChart(params: {
  question: string;
  overrideDomain?: KpHoraryDomainId | 'auto';
  rangeId: KpHoraryRangeId;
  seedNumber?: number;
  queryDate: string;
  queryTime: string;
  latitude: number;
  longitude: number;
  placeName: string;
  manualIanaZone?: string;
  config: CalculationConfig;
}): Promise<KpHoraryResult> {
  const {
    question,
    overrideDomain,
    rangeId,
    seedNumber,
    queryDate,
    queryTime,
    latitude,
    longitude,
    placeName,
    manualIanaZone,
    config,
  } = params;

  const swe = await getSwissEph();
  const normalizedTime = queryTime.length === 5 ? `${queryTime}:00` : queryTime;
  const kpConfig: CalculationConfig = {
    ...config,
    ayanamsa: 'kp',
    houseSystem: 'placidus',
  };

  const tz = resolveHistoricalTimezone(
    latitude,
    longitude,
    queryDate,
    normalizedTime,
    manualIanaZone,
  );
  const jdUt = utcMsToJd(swe, Date.parse(tz.utcIso));

  // Planets computed at exact query instant under authentic KP Ayanamsa
  const kpSnap = computeRawSnapshot(swe, jdUt, latitude, longitude, kpConfig);

  const seedEntry =
    rangeId === 'live' ? null : lookupKpHorarySeed(rangeId, seedNumber ?? 1);

  const horaryCusps = seedEntry
    ? solvePlacidusCuspsForAscendant(swe, jdUt, latitude, longitude, seedEntry.startLon)
    : (() => {
        const liveHouses = swe.houses_ex(jdUt, swe.SEFLG_SIDEREAL, latitude, longitude, 'P');
        const out: number[] = [];
        for (let i = 1; i <= 12; i++) out.push(normalizeDegrees(liveHouses.cusps[i]));
        return out;
      })();

  const kp = computeKpAnalysis({
    placidusCusps: horaryCusps,
    rawPlanets: kpSnap.rawPlanets,
    ayanamsaName: AYANAMSA_LABELS.kp,
    isKpAyanamsa: true,
    nodeMode: config.nodeMode,
    ayanamsaNoticeOverride: seedEntry
      ? `KP Horary (#${seedEntry.number} in ${rangeId}): Placidus cusps aligned to ${seedEntry.signName} ${seedEntry.degreeFormatted} with query-moment KP Ayanamsa planets.`
      : `Live KP Horary Moment: Placidus cusps & planets computed directly with KP Ayanamsa.`,
  });

  // Query-moment Ruling Planets (actual rising Lagna, Moon, and Vedic Day Lord at query instant)
  const localDt = DateTime.fromISO(tz.localIso, { zone: tz.ianaZone });
  const sunWin = resolveVedicDayWindow(swe, localDt, latitude, longitude);
  const liveHousesForRp = swe.houses_ex(jdUt, swe.SEFLG_SIDEREAL, latitude, longitude, 'P');
  const liveAscForRp = normalizeDegrees(liveHousesForRp.ascmc[0]);

  const retrogradePlanets = (Object.keys(kpSnap.rawPlanets) as PlanetId[]).filter(
    (pid) => kpSnap.rawPlanets[pid].speedLon < 0,
  );
  const starLordByPlanet: Partial<Record<PlanetId, PlanetId>> = {};
  for (const row of kp.planets) starLordByPlanet[row.id] = row.starLord;

  const rulingPlanets = computeKpRulingPlanets({
    queryDate,
    queryTime: normalizedTime,
    placeName,
    timezoneLabel: `${tz.ianaZone} (${tz.offsetLabel})`,
    ayanamsaName: AYANAMSA_LABELS.kp,
    vedicWeekday: sunWin.vedicWeekday,
    lagnaLon: liveAscForRp,
    moonLon: kpSnap.rawPlanets.Moon.lon,
    rahuLon: kpSnap.rawPlanets.Rahu.lon,
    ketuLon: kpSnap.rawPlanets.Ketu.lon,
    retrogradePlanets,
    starLordByPlanet,
  });

  const horaryVimshottari = computeVimshottariDasha(
    kpSnap.rawPlanets.Moon.lon,
    tz.utcIso,
    config.dashaYearMode,
  );

  const result = evaluateKpHoraryJudgment({
    question,
    overrideDomain,
    rangeId,
    seedNumber: seedEntry ? seedEntry.number : null,
    seedEntry,
    queryDate,
    queryTime: normalizedTime,
    placeName,
    timezoneLabel: `${tz.ianaZone} (${tz.offsetLabel})`,
    ayanamsaName: AYANAMSA_LABELS.kp,
    nodeMode: config.nodeMode,
    kp,
    rulingPlanets,
    horaryVimshottari,
  });

  // Multi-layer KP transit trigger scan inside each candidate Pratyantar window:
  // - Jupiter (year/season anchor) -> Sun (month anchor) -> Moon (exact day checkpoint)
  const triggerTargetSet = new Set<PlanetId>(
    result.filteredRulingPlanets.active.length > 0
      ? result.filteredRulingPlanets.active
      : result.fruitfulSignificators,
  );
  if (triggerTargetSet.size > 0 && result.timingWindows.length > 0) {
    const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL;
    swe.set_sid_mode(swe.SE_SIDM_KRISHNAMURTI, 0, 0);

    const findBodyTrigger = (
      bodyId: number,
      planetName: 'Jupiter' | 'Sun' | 'Moon',
      fromMs: number,
      toMs: number,
      stepDays: number,
      requireSub: boolean,
    ) => {
      const stepMs = stepDays * 86_400_000;
      for (let tMs = fromMs; tMs <= toMs; tMs += stepMs) {
        const pos = swe.calc_ut(utcMsToJd(swe, tMs), bodyId, flags);
        const lords = resolveKpLords(normalizeDegrees(pos[0]));
        const starOk = triggerTargetSet.has(lords.starLord);
        const subOk = triggerTargetSet.has(lords.subLord);
        if (requireSub ? starOk && subOk : starOk) {
          return {
            planet: planetName,
            date: new Date(tMs).toISOString().slice(0, 10),
            signName: lords.signName,
            starLord: lords.starLord,
            subLord: lords.subLord,
          };
        }
      }
      return null;
    };

    for (const win of result.timingWindows) {
      const startMs = Date.parse(`${win.startDate}T12:00:00Z`);
      const endMs = Date.parse(`${win.endDate}T12:00:00Z`);
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) continue;
      const maxEnd = Math.min(endMs, startMs + 120 * 86_400_000);

      // 1. Jupiter (coarse 7-day step across window)
      win.jupiterTrigger =
        findBodyTrigger(swe.SE_JUPITER, 'Jupiter', startMs, maxEnd, 7, false);

      // 2. Sun (2-day step; prefer Star+Sub, fallback Star)
      win.transitTrigger =
        findBodyTrigger(swe.SE_SUN, 'Sun', startMs, maxEnd, 2, true) ??
        findBodyTrigger(swe.SE_SUN, 'Sun', startMs, maxEnd, 2, false);

      // 3. Moon (daily step within 30 days around Sun trigger or window start)
      const moonAnchorMs = win.transitTrigger
        ? Math.max(startMs, Date.parse(`${win.transitTrigger.date}T12:00:00Z`) - 3 * 86_400_000)
        : startMs;
      const moonEndMs = Math.min(maxEnd, moonAnchorMs + 30 * 86_400_000);
      win.moonTrigger =
        findBodyTrigger(swe.SE_MOON, 'Moon', moonAnchorMs, moonEndMs, 1, true) ??
        findBodyTrigger(swe.SE_MOON, 'Moon', moonAnchorMs, moonEndMs, 1, false);
    }
  }

  return result;
}

/**
 * Compute comprehensive multi-book Dasha + Live Transit Prediction for ANY Mahadasha,
 * Antardasha, or Pratyantardasha across all 13 Dasha systems, combining:
 * - KP Reader III & KP House Groupings (Natal Promise + Dasha Timing + Gochara Agreement)
 * - Satyanarayana Naik Naadi Astrology: Transit Secrets & R.G. Rao Bhrigu Nandi Nadi
 * - K.N. Rao Jaimini Chara Dasha & Jupiter–Saturn Double Transit
 * - Multi-point slow-planet transit checkpoints spanning [startDateIso, endDateIso]
 */
export async function calculateDashaPeriodPrediction(params: {
  birth: BirthInput;
  config: CalculationConfig;
  dashaSystemId: DashaSystemId;
  level: DashaPeriodLevel;
  mdLord: string;
  mdSubLabel?: string;
  adLord?: string;
  adSubLabel?: string;
  pdLord?: string;
  pdSubLabel?: string;
  sdLord?: string;
  sdSubLabel?: string;
  startDateIso: string;
  endDateIso: string;
  transitDate?: string;
  transitTime?: string;
  kpAyanamsaVariant?: KpAyanamsaVariant;
}): Promise<DashaPeriodPredictionResult> {
  const {
    birth,
    config,
    dashaSystemId,
    level,
    mdLord,
    mdSubLabel,
    adLord,
    adSubLabel,
    pdLord,
    pdSubLabel,
    sdLord,
    sdSubLabel,
    startDateIso,
    endDateIso,
    kpAyanamsaVariant,
  } = params;

  const effectiveKpVariant: KpAyanamsaVariant = kpAyanamsaVariant ?? 'kp_old';
  const kpAyanamsaLabel =
    effectiveKpVariant === 'kp_new'
      ? 'KP New (NKPA / VP291)'
      : 'KP Old (Krishnamurti Original)';

  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config, Date.now(), effectiveKpVariant);
  const natalMoon = natalChart.planets.find((p) => p.id === 'Moon')!;

  const startMs = Date.parse(startDateIso);
  const endMs = Date.parse(endDateIso);
  const validSpan = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs;
  const nowMs = Date.now();

  // Default transit date: requested date -> else local today if inside period -> else midpoint of period
  let resolvedTransitDate = params.transitDate?.trim() ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(resolvedTransitDate)) {
    if (validSpan && nowMs >= startMs && nowMs <= endMs) {
      resolvedTransitDate = localTodayIso(birth.manualIanaZone, new Date(nowMs));
    } else if (validSpan) {
      resolvedTransitDate = new Date(Math.round((startMs + endMs) / 2)).toISOString().slice(0, 10);
    } else {
      resolvedTransitDate = localTodayIso(birth.manualIanaZone, new Date(nowMs));
    }
  }
  const resolvedTransitTime =
    params.transitTime && /^\d{2}:\d{2}(:\d{2})?$/.test(params.transitTime.trim())
      ? params.transitTime.trim()
      : '12:00:00';

  const transitTz = resolveHistoricalTimezone(
    birth.latitude,
    birth.longitude,
    resolvedTransitDate,
    resolvedTransitTime,
    birth.manualIanaZone,
    birth.manualUtcOffsetMinutes,
  );
  const transitJd = swe.julday(
    transitTz.utcYear,
    transitTz.utcMonth,
    transitTz.utcDay,
    transitTz.utcHourDecimal,
  );
  const transitSnap = computeRawSnapshot(swe, transitJd, birth.latitude, birth.longitude, config);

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
  const transitList = planetOrder.map((id) => ({
    id,
    lon: transitSnap.rawPlanets[id].lon,
    speedLon: transitSnap.rawPlanets[id].speedLon,
  }));

  const transitOverlays = evaluateTransitOverlay(
    natalChart.ascendant.signIndex,
    natalMoon.signIndex,
    natalChart.phase2.ashtakavarga,
    transitList,
  );

  // Compute 3–5 evenly spaced Swiss Ephemeris transit checkpoints across [startDateIso, endDateIso]
  const checkpoints: Array<{
    phaseLabel: string;
    dateIso: string;
    dateRange: string;
    planets: Record<PlanetId, { lon: number; speedLon: number }>;
  }> = [];

  if (validSpan) {
    const spanDays = (endMs - startMs) / 86_400_000;
    const sampleCount = spanDays >= 900 ? 5 : spanDays >= 120 ? 4 : 3;
    const phaseLabels =
      sampleCount === 5
        ? ['Opening Phase', 'Early-Mid Phase', 'Midpoint Peak', 'Late-Mid Phase', 'Closing Phase']
        : sampleCount === 4
          ? ['Opening Phase', 'Second Quarter', 'Third Quarter', 'Closing Phase']
          : ['Period Start', 'Period Midpoint', 'Period End'];

    for (let i = 0; i < sampleCount; i++) {
      const ratio = i / (sampleCount - 1);
      const cpMs = Math.round(startMs + (endMs - startMs) * ratio);
      const cpDateIso = new Date(cpMs).toISOString().slice(0, 10);
      const nextRatio = Math.min(1, (i + 1) / sampleCount);
      const prevRatio = i / sampleCount;
      const segStartIso = new Date(Math.round(startMs + (endMs - startMs) * prevRatio))
        .toISOString()
        .slice(0, 10);
      const segEndIso = new Date(Math.round(startMs + (endMs - startMs) * nextRatio))
        .toISOString()
        .slice(0, 10);

      const cpTz = resolveHistoricalTimezone(
        birth.latitude,
        birth.longitude,
        cpDateIso,
        '12:00:00',
        birth.manualIanaZone,
      );
      const cpJd = swe.julday(cpTz.utcYear, cpTz.utcMonth, cpTz.utcDay, cpTz.utcHourDecimal);
      const cpSnap = computeRawSnapshot(swe, cpJd, birth.latitude, birth.longitude, config);
      const cpPlanets = {} as Record<PlanetId, { lon: number; speedLon: number }>;
      for (const pid of planetOrder) {
        cpPlanets[pid] = {
          lon: cpSnap.rawPlanets[pid].lon,
          speedLon: cpSnap.rawPlanets[pid].speedLon,
        };
      }
      checkpoints.push({
        phaseLabel: phaseLabels[i],
        dateIso: cpDateIso,
        dateRange: `${segStartIso} → ${segEndIso}`,
        planets: cpPlanets,
      });
    }
  }

  // Scan exact Swiss Ephemeris trajectories of active Mahadasha, Antardasha, Pratyantardasha & Sukshmadasha lords
  // across [startDateIso, endDateIso] to locate EVERY 22nd Drekkana, 64th Navamsha & 73rd Navamsha crossing!
  const dashaLordTrajectories: DashaLordTrajectoryInput[] = [];
  if (validSpan) {
    const resolvedLords = resolveDashaLordPlanets({
      natalChart,
      dashaSystemId,
      mdLordRaw: mdLord,
      mdSubLabel,
      adLordRaw: adLord,
      adSubLabel,
      pdLordRaw: pdLord,
      pdSubLabel,
      sdLordRaw: sdLord,
      sdSubLabel,
    });
    const refMs = Date.parse(resolvedTransitDate);
    const activeRoles: Array<{
      dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
      planet: PlanetId;
    }> = [
      { dashaRole: 'Mahadasha', planet: resolvedLords.mdPlanet },
      ...(resolvedLords.adPlanet
        ? [{ dashaRole: 'Antardasha' as const, planet: resolvedLords.adPlanet }]
        : []),
      ...(resolvedLords.pdPlanet
        ? [{ dashaRole: 'Pratyantardasha' as const, planet: resolvedLords.pdPlanet }]
        : []),
      ...(resolvedLords.sdPlanet
        ? [{ dashaRole: 'Sukshmadasha' as const, planet: resolvedLords.sdPlanet }]
        : []),
    ];

    const sidMode = getSiderealModeConst(swe, config.ayanamsa);
    swe.set_sid_mode(sidMode, 0, 0);
    const calcFlags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;

    const getSweBodyId = (pid: PlanetId): number => {
      switch (pid) {
        case 'Sun':
          return swe.SE_SUN;
        case 'Moon':
          return swe.SE_MOON;
        case 'Mars':
          return swe.SE_MARS;
        case 'Mercury':
          return swe.SE_MERCURY;
        case 'Jupiter':
          return swe.SE_JUPITER;
        case 'Venus':
          return swe.SE_VENUS;
        case 'Saturn':
          return swe.SE_SATURN;
        case 'Rahu':
        case 'Ketu':
          return config.nodeMode === 'mean' ? swe.SE_MEAN_NODE : swe.SE_TRUE_NODE;
      }
    };

    const spanDaysTotal = Math.max(1, (endMs - startMs) / 86_400_000);
    const sampleCache = new Map<
      PlanetId,
      { samples: Array<{ dateIso: string; lon: number; isRetrograde: boolean }>; scanNote?: string }
    >();

    for (const { dashaRole, planet } of activeRoles) {
      let cached = sampleCache.get(planet);
      if (!cached) {
        let winStartMs = startMs;
        let winEndMs = endMs;
        let stepDays = 2;
        let scanNote: string | undefined;

        if (planet === 'Moon') {
          const halfWindowMs = 45 * 86_400_000;
          if (spanDaysTotal > 90) {
            winStartMs = Math.max(startMs, refMs - halfWindowMs);
            winEndMs = Math.min(endMs, refMs + halfWindowMs);
            scanNote = `Moon crosses every sensitive zone every 27.3 days; period scan focuses ±45 days around ${resolvedTransitDate} at 6-hour precision.`;
          }
          stepDays = 0.25;
        } else if (planet === 'Sun' || planet === 'Mercury' || planet === 'Venus') {
          const halfWindowMs = 185 * 86_400_000;
          if (spanDaysTotal > 450) {
            winStartMs = Math.max(startMs, refMs - halfWindowMs);
            winEndMs = Math.min(endMs, refMs + halfWindowMs);
            scanNote = `${planet} completes a full zodiac circuit yearly; period scan focuses ±6 months around ${resolvedTransitDate} at 1-day precision.`;
          }
          stepDays = 1;
        } else if (planet === 'Mars') {
          const halfWindowMs = 365 * 86_400_000;
          if (spanDaysTotal > 1600) {
            winStartMs = Math.max(startMs, refMs - halfWindowMs);
            winEndMs = Math.min(endMs, refMs + halfWindowMs);
            scanNote = `Mars period scan focuses ±12 months around ${resolvedTransitDate} at 2-day precision.`;
          }
          stepDays = spanDaysTotal <= 180 ? 1 : 2;
        } else {
          // Saturn, Jupiter, Rahu, Ketu — full [startMs, endMs] scan!
          stepDays = spanDaysTotal <= 180 ? 2 : spanDaysTotal <= 900 ? 5 : 10;
        }

        const winDays = Math.max(1, (winEndMs - winStartMs) / 86_400_000);
        const stepCount = Math.min(900, Math.max(2, Math.ceil(winDays / stepDays)));
        const actualStepDays = winDays / stepCount;
        const startJd = utcMsToJd(swe, winStartMs + 12 * 3_600_000);
        const bodyId = getSweBodyId(planet);

        const samples: Array<{ dateIso: string; lon: number; isRetrograde: boolean }> = [];
        for (let s = 0; s <= stepCount; s++) {
          const dayOff = s * actualStepDays;
          const jd = startJd + dayOff;
          const arr = swe.calc_ut(jd, bodyId, calcFlags);
          const rawLon = planet === 'Ketu' ? normalizeDegrees(arr[0] + 180) : normalizeDegrees(arr[0]);
          const speedLon = arr[3];
          const sampleMs = Math.round(winStartMs + dayOff * 86_400_000);
          samples.push({
            dateIso: new Date(sampleMs).toISOString().slice(0, 10),
            lon: rawLon,
            isRetrograde: speedLon < 0,
          });
        }
        cached = { samples, scanNote };
        sampleCache.set(planet, cached);
      }

      dashaLordTrajectories.push({
        dashaRole,
        planet,
        samples: cached.samples,
        scanNote: cached.scanNote,
      });
    }
  }

  // Compute live KP Ruling Planets (RP) at the target transit moment with Retrograde/Combust exclusions
  const transitDt = DateTime.fromISO(transitTz.localIso, { zone: transitTz.ianaZone });
  const transitSunWin = resolveVedicDayWindow(swe, transitDt, birth.latitude, birth.longitude);
  const transitSunLon = transitSnap.rawPlanets.Sun.lon;
  const transitRetroPlanets: PlanetId[] = [];
  const transitCombustPlanets: PlanetId[] = [];
  for (const pid of ['Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as PlanetId[]) {
    const rawP = transitSnap.rawPlanets[pid];
    const isRetro = pid !== 'Moon' && rawP.speedLon < 0;
    if (isRetro) transitRetroPlanets.push(pid);
    if (evaluateCombustion(pid, rawP.lon, transitSunLon, isRetro).isCombust) {
      transitCombustPlanets.push(pid);
    }
  }
  const starLordByPlanet: Partial<Record<PlanetId, PlanetId>> = {};
  for (const pid of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as PlanetId[]) {
    const rawP = transitSnap.rawPlanets[pid];
    if (rawP) {
      starLordByPlanet[pid] = resolveKpLords(rawP.lon).starLord;
    }
  }
  const kpRulingPlanets = computeKpRulingPlanets({
    queryDate: resolvedTransitDate,
    queryTime: resolvedTransitTime,
    placeName: birth.placeName,
    timezoneLabel: `${transitTz.ianaZone} (${transitTz.offsetLabel})`,
    ayanamsaName: kpAyanamsaLabel,
    vedicWeekday: transitSunWin.vedicWeekday,
    lagnaLon: transitSnap.ascendantLon,
    moonLon: transitSnap.rawPlanets.Moon.lon,
    rahuLon: transitSnap.rawPlanets.Rahu.lon,
    ketuLon: transitSnap.rawPlanets.Ketu.lon,
    retrogradePlanets: transitRetroPlanets,
    combustPlanets: transitCombustPlanets,
    starLordByPlanet,
  });

  return buildDashaPeriodPrediction({
    natalChart,
    birthDateIso: birth.birthDate,
    dashaSystemId,
    level,
    mdLordRaw: mdLord,
    mdSubLabel,
    adLordRaw: adLord,
    adSubLabel,
    pdLordRaw: pdLord,
    pdSubLabel,
    sdLordRaw: sdLord,
    sdSubLabel,
    startDateIso,
    endDateIso,
    transitDate: resolvedTransitDate,
    transitTime: resolvedTransitTime,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    timezoneLabel: `${transitTz.ianaZone} (${transitTz.offsetLabel})`,
    transitOverlays,
    transitMoonSpeedLon: transitSnap.rawPlanets.Moon.speedLon,
    kpRulingPlanets,
    kpAyanamsaVariant: effectiveKpVariant,
    kpAyanamsaLabel,
    periodTransitCheckpoints: checkpoints,
    dashaLordTrajectories,
  });
}

/**
 * Phase 5: Deterministic Multi-Book Question Synthesis & Future Horizon Scanner.
 * Runs Swiss Ephemeris for natal chart, Varshaphala solar return, optional live KP Ruling Planets,
 * and monthly future transit checkpoints across 6, 12, or 24 months, then synthesizes Agreement vs.
 * Conflict across all 6 classical traditions (BPHS Vol. 1-2, KP Reader III & House Groupings,
 * K.N. Rao Jaimini Chara Dasha, R.G. Rao BNN, Satyanarayana Naik Naadi Transit Secrets, and Tajika/Ashtakavarga).
 */
export async function calculatePhase5Synthesis(params: {
  birth: BirthInput;
  config: CalculationConfig;
  questionText?: string;
  domainId?: SynthesisDomainId;
  startDateIso?: string;
  startTimeStr?: string;
  observerTimezone?: string;
  horizonMonths?: 6 | 12 | 24;
  includeRulingPlanets?: boolean;
}): Promise<SynthesisResult> {
  const { birth, config, questionText, domainId, includeRulingPlanets = false } = params;
  const horizonMonths: 6 | 12 | 24 =
    params.horizonMonths === 6 || params.horizonMonths === 24 ? params.horizonMonths : 12;

  const effectiveTz = params.observerTimezone || birth.manualIanaZone;
  const resolvedStartDate =
    params.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.startDateIso.trim())
      ? params.startDateIso.trim()
      : localTodayIso(effectiveTz);
  const rawStartTime =
    params.startTimeStr && /^\d{2}:\d{2}(:\d{2})?$/.test(params.startTimeStr.trim())
      ? params.startTimeStr.trim()
      : localNowTimeStr(effectiveTz);
  const resolvedStartTime = rawStartTime.length === 5 ? `${rawStartTime}:00` : rawStartTime;

  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config);
  const natalMoon = natalChart.planets.find((p) => p.id === 'Moon')!;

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

  const computeOverlaysForDate = (dateIso: string, timeStr: string = '12:00:00') => {
    const tz = resolveHistoricalTimezone(
      birth.latitude,
      birth.longitude,
      dateIso,
      timeStr,
      birth.manualIanaZone,
      birth.manualUtcOffsetMinutes,
    );
    const jd = swe.julday(tz.utcYear, tz.utcMonth, tz.utcDay, tz.utcHourDecimal);
    const snap = computeRawSnapshot(swe, jd, birth.latitude, birth.longitude, config);
    const tList = planetOrder.map((id) => ({
      id,
      lon: snap.rawPlanets[id].lon,
      speedLon: snap.rawPlanets[id].speedLon,
    }));
    const overlays = evaluateTransitOverlay(
      natalChart.ascendant.signIndex,
      natalMoon.signIndex,
      natalChart.phase2.ashtakavarga,
      tList,
      config.nodeMode,
    );
    return { overlays, timezoneLabel: `${tz.ianaZone} (${tz.offsetLabel})` };
  };

  const startData = computeOverlaysForDate(resolvedStartDate, resolvedStartTime);

  // Compute monthly checkpoints across the requested horizon (6, 12, or 24 months)
  const startDt = DateTime.fromISO(resolvedStartDate, { zone: 'utc' });
  const monthlySamples: HorizonMonthlyTransitSample[] = [];
  for (let m = 0; m < horizonMonths; m++) {
    const dt = startDt.plus({ months: m });
    const dIso = dt.toFormat('yyyy-MM-dd');
    const mLabel = dt.toFormat('yyyy-MM');
    const sampleData = m === 0 ? startData : computeOverlaysForDate(dIso, '12:00:00');
    monthlySamples.push({
      monthLabel: mLabel,
      dateIso: dIso,
      transitOverlays: sampleData.overlays,
    });
  }

  // Compute Tajika Varshaphala for the target forecast year if within [birthYear, birthYear + 140]
  const birthYear = Number(birth.birthDate.slice(0, 4)) || 1990;
  const targetYear = Number(resolvedStartDate.slice(0, 4)) || birthYear;
  let tajikaVarshaphala: TajikaVarshaphalaResult | null = null;
  if (targetYear >= birthYear && targetYear <= birthYear + 140) {
    try {
      tajikaVarshaphala = await calculateTajikaVarshaphala(birth, config, targetYear);
    } catch {
      tajikaVarshaphala = null;
    }
  }

  // Optional KP Ruling Planets for the query moment (always authentic KP ayanamsa + observer local time)
  let rulingPlanets = null;
  if (includeRulingPlanets) {
    const qDate = localTodayIso(effectiveTz);
    const qTime = localNowTimeStr(effectiveTz);
    try {
      rulingPlanets = await calculateKpRulingPlanets(
        qDate,
        qTime,
        birth.latitude,
        birth.longitude,
        birth.placeName,
        'kp',
        config.nodeMode,
        config.kpAyanamsaVariant,
      );
    } catch {
      rulingPlanets = null;
    }
  }

  return buildPhase5Synthesis({
    natalChart,
    birthDateIso: birth.birthDate,
    questionText,
    explicitDomainId: domainId,
    startDateIso: resolvedStartDate,
    horizonMonths,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    timezoneLabel: startData.timezoneLabel,
    startTransitOverlays: startData.overlays,
    monthlySamples,
    tajikaVarshaphala,
    rulingPlanets,
  });
}

/**
 * Phase 7: Coarse-to-Fine Deterministic Birth Time Rectification (BTR).
 * Scans ±radiusMinutes around the nominal birth time using Swiss Ephemeris Placidus cusps,
 * Ascendant, D-9/D-10/D-7/D-12 vargas, KP Sub-Lords, Vimshottari Dasha, Jaimini Chara Dasha,
 * and event-date Saturn/Jupiter double transits with locked pre-run weights.
 */
export async function calculateBirthTimeRectification(params: {
  birth: BirthInput;
  config: CalculationConfig;
  events: BtrLifeEvent[];
  weights?: Partial<BtrLockedWeights>;
  radiusMinutes?: number;
  coarseStepMinutes?: number;
  fineStepMinutes?: number;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  kpAyanamsaVariant?: KpAyanamsaVariant;
}): Promise<BtrScanResult> {
  const { learnedDomainWeights = null, kpAyanamsaVariant } = params;
  const swe = await getSwissEph();
  const weights = normalizeLockedWeights(params.weights);
  const lockedAtIso = new Date().toISOString();
  const radiusMinutes = Math.max(5, Math.min(120, Math.round(params.radiusMinutes ?? 40)));
  const defaultCoarse = 1;
  const defaultFine = 5 / 60;
  const coarseStepMinutes = Math.max(
    1,
    Math.min(10, Math.round(params.coarseStepMinutes ?? defaultCoarse)),
  );
  const fineStepMinutes = Math.max(
    1 / 60,
    Math.min(2, Number((params.fineStepMinutes ?? defaultFine).toFixed(6))),
  );

  const effectiveKpVariant: KpAyanamsaVariant | undefined =
    kpAyanamsaVariant === 'kp_new'
      ? 'kp_new'
      : kpAyanamsaVariant === 'kp_old'
        ? 'kp_old'
        : undefined;
  const kpAyanamsaLabel =
    effectiveKpVariant === 'kp_new'
      ? 'KP New (NKPA / VP291)'
      : effectiveKpVariant === 'kp_old'
        ? 'KP Old (Krishnamurti)'
        : params.config.ayanamsa === 'kp'
          ? 'KP Old (Krishnamurti)'
          : undefined;

  const baseChart = await calculateChart(params.birth, params.config, Date.now(), effectiveKpVariant);
  const tz = baseChart.timezone;
  const baseJdUt = swe.julday(tz.utcYear, tz.utcMonth, tz.utcDay, tz.utcHourDecimal);
  const baseLocalDt = DateTime.fromISO(tz.localIso, { zone: tz.ianaZone });

  const sidMode = getSiderealModeConst(swe, params.config.ayanamsa, effectiveKpVariant);
  swe.set_sid_mode(sidMode, 0, 0);
  const transitFlags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;

  // Build planet sign indices + planetary varga signs across all 10 BTR divisional charts (D-3 to D-30)
  const planetSignIndices = {} as Record<PlanetId, number>;
  const planetLongitudes = {} as Record<PlanetId, number>;
  const vargaVariant: VargaVariant = params.config.vargaVariant ?? 'bphs_standard';
  const vargaPlanetSigns = {} as Record<BtrVargaId, Record<PlanetId, number>>;
  for (const vid of BTR_VARGA_IDS) {
    vargaPlanetSigns[vid] = {} as Record<PlanetId, number>;
  }

  for (const p of baseChart.planets) {
    planetSignIndices[p.id] = p.signIndex;
    planetLongitudes[p.id] = p.longitude;
    for (const vid of BTR_VARGA_IDS) {
      vargaPlanetSigns[vid][p.id] = computeVargaPlacement(p.longitude, vid, vargaVariant).signIndex;
    }
  }

  const klInfo = baseChart.phase3.jaimini.karakamsha;
  const akNatalSignIndex = klInfo
    ? (baseChart.planets.find((p) => p.id === klInfo.atmakaraka)?.signIndex ?? null)
    : null;

  // Precompute reusable natal KP snapshot ONCE from phase3.kp.planets (so KP Old vs KP New / VP291
  // longitudes, Star/Sub/SSL lords, Placidus cusps, and event transits stay in 100% lockstep)
  const combustByPlanet = new Map<PlanetId, boolean>(
    baseChart.planets.map((p) => [p.id, p.isCombust]),
  );
  const natalKpSnapshot = buildFastNatalKpSnapshot(
    baseChart.phase3.kp.planets.map((p) => ({
      id: p.id,
      longitude: p.longitude,
      signIndex: p.signIndex,
      isRetrograde: p.isRetrograde,
      isCombust: combustByPlanet.get(p.id) ?? false,
    })),
  );

  const vimSystem = baseChart.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari');

  // Helper to resolve active Vimshottari MD / AD / PD lord on any event timestamp
  const findActiveVimshottari = (
    eventDateIso: string,
  ): { mdLord: PlanetId; adLord: PlanetId; pdLord: PlanetId } => {
    const md =
      baseChart.vimshottari.mahadashas.find(
        (m) => eventDateIso >= m.startDateIso && eventDateIso <= m.endDateIso,
      ) ?? baseChart.vimshottari.mahadashas[0];
    const ad =
      md.children?.find(
        (a) => eventDateIso >= a.startDateIso && eventDateIso <= a.endDateIso,
      ) ?? md.children?.[0];
    let pdLord: PlanetId = (ad?.lord ?? md.lord) as PlanetId;
    if (ad) {
      const pds =
        ad.children && ad.children.length > 0
          ? ad.children
          : vimSystem
            ? computeSubPratyantardashas(vimSystem, md, ad)
            : [];
      const activePd = pds.find(
        (p) => eventDateIso >= p.startDateIso && eventDateIso <= p.endDateIso,
      );
      if (activePd) {
        pdLord = activePd.lord as PlanetId;
      }
    }
    return {
      mdLord: md.lord as PlanetId,
      adLord: (ad?.lord ?? md.lord) as PlanetId,
      pdLord,
    };
  };

  // Precompute annual Tithi Pravesha once per unique event year (for fine-pass tie-breaking)
  const birthYear = Number(params.birth.birthDate.slice(0, 4));
  const uniqueEventYears = Array.from(
    new Set(
      params.events
        .map((ev) => Number(ev.dateIso.slice(0, 4)))
        .filter((y) => Number.isFinite(y) && y >= birthYear && y <= birthYear + 150 && y >= 1900 && y <= 2100),
    ),
  );
  const tithiPraveshaByYear = new Map<number, BtrTithiPraveshaContext>();
  for (const yr of uniqueEventYears) {
    try {
      const varsha = await calculateTajikaVarshaphala(params.birth, params.config, yr);
      const tp = varsha.tithiPravesha;
      if (tp) {
        const vaaraPos = tp.planets.find((p) => p.id === tp.vaaraLord);
        tithiPraveshaByYear.set(yr, {
          year: yr,
          vaaraLord: tp.vaaraLord,
          vaaraLordSignIndex: vaaraPos?.signIndex ?? 0,
          tpAscLon: tp.ascendant.longitude,
          agreementLevel: tp.tajikaCrossCheck.agreementLevel,
        });
      }
    } catch {
      // Optional tie-breaker; skip out-of-range years safely
    }
  }

  // Precompute Swiss Ephemeris longitudes, KP Star/Sub/SSL lords (all 8 drivers + Moon),
  // and event-day KP Ruling Planets (with retro/retro-star/combust exclusions & node substitutes) ONCE per event
  const rahuFlag = params.config.nodeMode === 'mean' ? swe.SE_MEAN_NODE : swe.SE_TRUE_NODE;
  const eventContexts: BtrEventTransitContext[] = params.events.map((ev) => {
    const evLocalDt = DateTime.fromISO(`${ev.dateIso}T12:00:00`, { zone: tz.ianaZone });
    const evDt = evLocalDt.isValid ? evLocalDt.toUTC() : DateTime.fromISO(`${ev.dateIso}T12:00:00`, { zone: 'utc' });
    const evJd = swe.julday(
      evDt.year,
      evDt.month,
      evDt.day,
      evDt.hour + evDt.minute / 60 + evDt.second / 3600,
    );

    const calcPlanet = (bodyId: number) => {
      const res = swe.calc_ut(evJd, bodyId, transitFlags);
      return { lon: normalizeDegrees(res[0]), speedLon: Number(res[3] ?? 0) };
    };

    const sunRaw = calcPlanet(swe.SE_SUN);
    const moonRaw = calcPlanet(swe.SE_MOON);
    const marsRaw = calcPlanet(swe.SE_MARS);
    const mercRaw = calcPlanet(swe.SE_MERCURY);
    const jupRaw = calcPlanet(swe.SE_JUPITER);
    const venusRaw = calcPlanet(swe.SE_VENUS);
    const satRaw = calcPlanet(swe.SE_SATURN);
    const rahuRaw = calcPlanet(rahuFlag);
    const ketuLon = normalizeDegrees(rahuRaw.lon + 180);

    const sunLon = sunRaw.lon;
    const moonLon = moonRaw.lon;
    const marsLon = marsRaw.lon;
    const mercLon = mercRaw.lon;
    const jupLon = jupRaw.lon;
    const venusLon = venusRaw.lon;
    const satLon = satRaw.lon;
    const rahuLon = rahuRaw.lon;

    const vim = findActiveVimshottari(ev.dateIso);

    const sunKp = resolveKpLords(sunLon);
    const moonKp = resolveKpLords(moonLon);
    const marsKp = resolveKpLords(marsLon);
    const mercKp = resolveKpLords(mercLon);
    const jupKp = resolveKpLords(jupLon);
    const venusKp = resolveKpLords(venusLon);
    const satKp = resolveKpLords(satLon);
    const rahuKp = resolveKpLords(rahuLon);
    const ketuKp = resolveKpLords(ketuLon);

    const eventTransitLongitudes: Partial<Record<PlanetId, number>> = {
      Sun: sunLon,
      Moon: moonLon,
      Mars: marsLon,
      Mercury: mercLon,
      Jupiter: jupLon,
      Venus: venusLon,
      Saturn: satLon,
      Rahu: rahuLon,
      Ketu: ketuLon,
    };

    const signOf = (lon: number) => Math.floor(lon / 30) % 12;
    const precomputedSigns: Record<PlanetId, number> = {
      Sun: signOf(sunLon),
      Moon: signOf(moonLon),
      Mars: signOf(marsLon),
      Mercury: signOf(mercLon),
      Jupiter: signOf(jupLon),
      Venus: signOf(venusLon),
      Saturn: signOf(satLon),
      Rahu: signOf(rahuLon),
      Ketu: signOf(ketuLon),
    };

    const transitPlanets: Array<{ id: PlanetId; signIndex: number }> = [
      { id: 'Sun', signIndex: precomputedSigns.Sun },
      { id: 'Moon', signIndex: precomputedSigns.Moon },
      { id: 'Mars', signIndex: precomputedSigns.Mars },
      { id: 'Mercury', signIndex: precomputedSigns.Mercury },
      { id: 'Jupiter', signIndex: precomputedSigns.Jupiter },
      { id: 'Venus', signIndex: precomputedSigns.Venus },
      { id: 'Saturn', signIndex: precomputedSigns.Saturn },
      { id: 'Rahu', signIndex: precomputedSigns.Rahu },
      { id: 'Ketu', signIndex: precomputedSigns.Ketu },
    ];

    // Event-day Ruling Planets (noon at birth location) with retro, retro-star, combust exclusions & node substitutes
    const evRetroPlanets: PlanetId[] = [];
    if (marsRaw.speedLon < 0) evRetroPlanets.push('Mars');
    if (mercRaw.speedLon < 0) evRetroPlanets.push('Mercury');
    if (jupRaw.speedLon < 0) evRetroPlanets.push('Jupiter');
    if (venusRaw.speedLon < 0) evRetroPlanets.push('Venus');
    if (satRaw.speedLon < 0) evRetroPlanets.push('Saturn');

    const evCombustPlanets: PlanetId[] = [];
    const evSpeedChecks: Array<[PlanetId, number, number]> = [
      ['Moon', moonLon, moonRaw.speedLon],
      ['Mars', marsLon, marsRaw.speedLon],
      ['Mercury', mercLon, mercRaw.speedLon],
      ['Jupiter', jupLon, jupRaw.speedLon],
      ['Venus', venusLon, venusRaw.speedLon],
      ['Saturn', satLon, satRaw.speedLon],
    ];
    for (const [pid, lon, spd] of evSpeedChecks) {
      if (evaluateCombustion(pid, lon, sunLon, spd < 0).isCombust) {
        evCombustPlanets.push(pid);
      }
    }

    const evStarLordByPlanet: Partial<Record<PlanetId, PlanetId>> = {
      Sun: sunKp.starLord,
      Moon: moonKp.starLord,
      Mars: marsKp.starLord,
      Mercury: mercKp.starLord,
      Jupiter: jupKp.starLord,
      Venus: venusKp.starLord,
      Saturn: satKp.starLord,
      Rahu: rahuKp.starLord,
      Ketu: ketuKp.starLord,
    };

    const evHouses = swe.houses_ex(
      evJd,
      swe.SEFLG_SIDEREAL,
      params.birth.latitude,
      params.birth.longitude,
      'P',
    );
    const evLagnaLon = normalizeDegrees(evHouses.ascmc[0]);
    const evWeekday = evLocalDt.isValid ? evLocalDt.weekday % 7 : evDt.weekday % 7;

    const evRp = computeKpRulingPlanets({
      queryDate: ev.dateIso,
      queryTime: '12:00:00',
      placeName: params.birth.placeName ?? '',
      timezoneLabel: tz.ianaZone,
      ayanamsaName: kpAyanamsaLabel ?? baseChart.ayanamsaName,
      vedicWeekday: evWeekday,
      lagnaLon: evLagnaLon,
      moonLon,
      rahuLon,
      ketuLon,
      retrogradePlanets: evRetroPlanets,
      combustPlanets: evCombustPlanets,
      starLordByPlanet: evStarLordByPlanet,
    });
    const eventRpFilteredSet = (evRp.filteredRulingPlanets ?? evRp.rankedRulingPlanets).map((r) => r.planet);

    return {
      event: ev,
      eventMs: evDt.toMillis(),
      jupiterSignIndex: precomputedSigns.Jupiter,
      saturnSignIndex: precomputedSigns.Saturn,
      jupiterLon: jupLon,
      saturnLon: satLon,
      mdTransitSignIndex: precomputedSigns[vim.mdLord],
      adTransitSignIndex: precomputedSigns[vim.adLord],
      activeVimMdLord: vim.mdLord,
      activeVimAdLord: vim.adLord,
      activeVimPdLord: vim.pdLord,
      tithiPravesha: tithiPraveshaByYear.get(Number(ev.dateIso.slice(0, 4))) ?? null,
      eventTransitLords: [
        { planet: 'Saturn', starLord: satKp.starLord, subLord: satKp.subLord, subSubLord: satKp.subSubLord },
        { planet: 'Jupiter', starLord: jupKp.starLord, subLord: jupKp.subLord, subSubLord: jupKp.subSubLord },
        { planet: 'Rahu', starLord: rahuKp.starLord, subLord: rahuKp.subLord, subSubLord: rahuKp.subSubLord },
        { planet: 'Ketu', starLord: ketuKp.starLord, subLord: ketuKp.subLord, subSubLord: ketuKp.subSubLord },
        { planet: 'Sun', starLord: sunKp.starLord, subLord: sunKp.subLord, subSubLord: sunKp.subSubLord },
        { planet: 'Mars', starLord: marsKp.starLord, subLord: marsKp.subLord, subSubLord: marsKp.subSubLord },
        { planet: 'Venus', starLord: venusKp.starLord, subLord: venusKp.subLord, subSubLord: venusKp.subSubLord },
        { planet: 'Mercury', starLord: mercKp.starLord, subLord: mercKp.subLord, subSubLord: mercKp.subSubLord },
      ],
      eventMoonLords: {
        starLord: moonKp.starLord,
        subLord: moonKp.subLord,
        subSubLord: moonKp.subSubLord,
      },
      eventTransitLongitudes,
      eventRpFilteredSet,
      eventRetroPlanets: evRetroPlanets,
      eventCombustPlanets: evCombustPlanets,
      transitPlanets,
    };
  });

  // Cache Chara, Shoola & Ashtakavarga/Pinda by Lagna sign index (0..11) for blazing speed
  const charaCache = new Map<
    number,
    Array<{ startMs: number; endMs: number; signIndex: number }>
  >();
  const shoolaCache = new Map<
    number,
    Array<{ startMs: number; endMs: number; signIndex: number }>
  >();
  const sevenPlanetSignIndices: Record<SevenPlanetId, number> = {
    Sun: planetSignIndices.Sun,
    Moon: planetSignIndices.Moon,
    Mars: planetSignIndices.Mars,
    Mercury: planetSignIndices.Mercury,
    Jupiter: planetSignIndices.Jupiter,
    Venus: planetSignIndices.Venus,
    Saturn: planetSignIndices.Saturn,
  };
  const ashtakavargaCache = new Map<number, AshtakavargaResult>();
  const getAshtakavargaForLagna = (signIndex: number): AshtakavargaResult => {
    const cached = ashtakavargaCache.get(signIndex);
    if (cached) return cached;
    const computed = computeAshtakavarga(signIndex, sevenPlanetSignIndices);
    ashtakavargaCache.set(signIndex, computed);
    return computed;
  };

  const getCharaPeriodsForLagna = (ascLon: number, mcLon: number) => {
    const signIndex = Math.floor(ascLon / 30) % 12;
    const cached = charaCache.get(signIndex);
    if (cached) return cached;
    const mockAsc = buildAscendantInfo(ascLon, mcLon);
    const charaRes = computeCharaDasha(
      mockAsc,
      baseChart.planets,
      tz.utcIso,
      params.config.dashaYearMode,
    );
    const periods = charaRes.mahadashas.map((m) => {
      const sIdx = SIGNS.findIndex((s) => s.english === m.lord);
      return {
        startMs: Date.parse(`${m.startDateIso}T00:00:00Z`),
        endMs: Date.parse(`${m.endDateIso}T23:59:59Z`),
        signIndex: sIdx >= 0 ? sIdx : signIndex,
      };
    });
    charaCache.set(signIndex, periods);
    return periods;
  };

  const getShoolaPeriodsForLagna = (ascLon: number, mcLon: number) => {
    const signIndex = Math.floor(ascLon / 30) % 12;
    const cached = shoolaCache.get(signIndex);
    if (cached) return cached;
    const mockAsc = buildAscendantInfo(ascLon, mcLon);
    const shoolaRes = computeShoolaDasha(
      mockAsc,
      baseChart.planets,
      tz.utcIso,
      params.config.dashaYearMode,
    );
    const periods = shoolaRes.mahadashas.map((m) => {
      const sIdx = SIGNS.findIndex((s) => s.english === m.lord);
      return {
        startMs: Date.parse(`${m.startDateIso}T00:00:00Z`),
        endMs: Date.parse(`${m.endDateIso}T23:59:59Z`),
        signIndex: sIdx >= 0 ? sIdx : signIndex,
      };
    });
    shoolaCache.set(signIndex, periods);
    return periods;
  };

  // Cache candidate Jaimini analysis (Arudha Padas, Brahma/Rudra/Maheswara) by Lagna sign index
  const baseHoraPt = baseChart.phase2.specialLagnas.find((s) => s.id === 'hora_lagna') ?? null;
  const baseGhatikaPt = baseChart.phase2.specialLagnas.find((s) => s.id === 'ghatika_lagna') ?? null;
  const jaiminiByLagnaCache = new Map<number, ReturnType<typeof computeJaiminiAnalysis>>();
  const getJaiminiForLagna = (ascLon: number, mcLon: number) => {
    const signIndex = Math.floor(ascLon / 30) % 12;
    const cached = jaiminiByLagnaCache.get(signIndex);
    if (cached) return cached;
    const mockAsc = buildAscendantInfo(ascLon, mcLon);
    const j = computeJaiminiAnalysis(
      mockAsc,
      baseChart.planets,
      params.config.jaiminiKarakaScheme ?? 'seven',
      params.config.arudhaExceptionMode ?? 'bphs_standard',
    );
    jaiminiByLagnaCache.set(signIndex, j);
    return j;
  };

  type ExtraDashaActiveMap = Record<
    string,
    {
      sudasaMdSign?: number | null;
      mandookaMdSign?: number | null;
      drigMdSign?: number | null;
      trikonaMdSign?: number | null;
      sthiraMdSign?: number | null;
      niryanaMdSign?: number | null;
    }
  >;
  const extraDashasCache = new Map<string, ExtraDashaActiveMap>();
  const getExtraDashasByEvent = (
    ascLon: number,
    mcLon: number,
    sriLagnaSignIndex: number,
    brahmaSignIndex: number,
  ): ExtraDashaActiveMap => {
    const lagnaSignIndex = Math.floor(ascLon / 30) % 12;
    const key = `${lagnaSignIndex}-${sriLagnaSignIndex}-${brahmaSignIndex}`;
    const cached = extraDashasCache.get(key);
    if (cached) return cached;
    const mockAsc = buildAscendantInfo(ascLon, mcLon);
    const out: ExtraDashaActiveMap = {};
    for (const ev of params.events) {
      const list = computeJaiminiExtraDashas({
        ascendant: mockAsc,
        planets: baseChart.planets,
        sriLagnaSignIndex,
        brahmaSignIndex,
        birthUtcIso: tz.utcIso,
        targetDateIso: ev.dateIso,
      });
      const signOf = (id: string) => {
        const name = list.find((d) => d.id === id)?.activeMdSign;
        if (!name) return null;
        const idx = SIGNS.findIndex((s) => s.english === name);
        return idx >= 0 ? idx : null;
      };
      out[ev.id] = {
        sudasaMdSign: signOf('sudasa'),
        mandookaMdSign: signOf('mandooka'),
        drigMdSign: signOf('drig'),
        trikonaMdSign: signOf('trikona'),
        sthiraMdSign: signOf('sthira'),
        niryanaMdSign: signOf('niryana_shoola'),
      };
    }
    extraDashasCache.set(key, out);
    return out;
  };

  // Evaluate any candidate offset (keyed by exact integer seconds) using Swiss Ephemeris Placidus houses
  const evaluatedMap = new Map<number, BtrEvaluatedPoint>();
  const evaluateOffsetSeconds = (rawOffsetSec: number): BtrEvaluatedPoint => {
    const offsetSec = Math.round(rawOffsetSec);
    const existing = evaluatedMap.get(offsetSec);
    if (existing) return existing;

    const offsetMin = Number((offsetSec / 60).toFixed(6));
    const candJd = baseJdUt + offsetSec / 86400;
    const houses = swe.houses_ex(
      candJd,
      swe.SEFLG_SIDEREAL,
      params.birth.latitude,
      params.birth.longitude,
      'P',
    );
    const ascLon = normalizeDegrees(houses.ascmc[0]);
    const mcLon = normalizeDegrees(houses.ascmc[1]);
    const placidusCusps: number[] = [];
    for (let h = 1; h <= 12; h += 1) {
      placidusCusps.push(normalizeDegrees(houses.cusps[h]));
    }

    const lagnaSignIndex = Math.floor(ascLon / 30) % 12;
    const lagnaDegreeFormatted = formatDms(ascLon % 30).formatted;
    const vargaLagnaSigns = {} as Record<BtrVargaId, number>;
    for (const vid of BTR_VARGA_IDS) {
      vargaLagnaSigns[vid] = computeVargaPlacement(ascLon, vid, vargaVariant).signIndex;
    }

    // Shift Hora & Ghatika Lagnas accurately for this candidate birth time (exact linear rate per ghati)
    const deltaGhatis = offsetMin / 24;
    const candAscInfo = buildAscendantInfo(ascLon, mcLon);
    const candSpecialLagnas = baseChart.phase2.specialLagnas.map((sl) => {
      if (sl.id === 'hora_lagna' && baseHoraPt) {
        const lon = normalizeDegrees(baseHoraPt.longitude + deltaGhatis * 12);
        const sIdx = Math.floor(lon / 30) % 12;
        return { ...sl, longitude: lon, signIndex: sIdx, signName: SIGNS[sIdx].english };
      }
      if (sl.id === 'ghatika_lagna' && baseGhatikaPt) {
        const lon = normalizeDegrees(baseGhatikaPt.longitude + deltaGhatis * 30);
        const sIdx = Math.floor(lon / 30) % 12;
        return { ...sl, longitude: lon, signIndex: sIdx, signName: SIGNS[sIdx].english };
      }
      return sl;
    });
    const candJaimini = getJaiminiForLagna(ascLon, mcLon);
    const candClassicalTools = buildJaiminiClassicalTools({
      ascendant: candAscInfo,
      planets: baseChart.planets,
      jaimini: candJaimini,
      specialLagnas: candSpecialLagnas,
    });
    const brahmaSignIdx =
      candClassicalTools.trinityMarkers.find((t) => t.role === 'Brahma')?.signIndex ?? lagnaSignIndex;
    const arudhaSignMap = {
      AL: candJaimini.arudhaPadas.find((a) => a.code === 'AL')?.padaSignIndex,
      UL: candJaimini.arudhaPadas.find((a) => a.code === 'UL')?.padaSignIndex,
      A10: candJaimini.arudhaPadas.find((a) => a.code === 'A10')?.padaSignIndex,
    };

    const candLocal = baseLocalDt.plus({ seconds: offsetSec });
    const pt = scoreBtrCandidatePoint({
      offsetMinutes: offsetMin,
      localDateIso: candLocal.toFormat('yyyy-MM-dd'),
      localTime: candLocal.toFormat('HH:mm:ss'),
      lagnaSignIndex,
      lagnaDegreeFormatted,
      ascLon,
      placidusCusps,
      planetSignIndices,
      planetLongitudes,
      natalKpSnapshot,
      vargaLagnaSigns,
      vargaPlanetSigns,
      charaPeriods: getCharaPeriodsForLagna(ascLon, mcLon),
      shoolaPeriods: getShoolaPeriodsForLagna(ascLon, mcLon),
      karakamsha: klInfo,
      atmakarakaNatalSignIndex: akNatalSignIndex,
      basePlanets: baseChart.planets,
      arudhaSignMap,
      charaKarakaTieNotes: candJaimini.charaKarakaTieNotes,
      extraDashaActiveByEventId: getExtraDashasByEvent(
        ascLon,
        mcLon,
        candClassicalTools.sriLagna.signIndex,
        brahmaSignIdx,
      ),
      classicalTools: candClassicalTools,
      bphsBaseChart: baseChart,
      ashtakavarga: getAshtakavargaForLagna(lagnaSignIndex),
      learnedDomainWeights,
      eventContexts,
      weights,
    });
    evaluatedMap.set(offsetSec, pt);
    return pt;
  };

  // STAGE 1: Coarse Sweep across [-radiusMinutes, +radiusMinutes] in exact integer seconds
  const radiusSec = radiusMinutes * 60;
  const coarseStepSec = Math.max(1, Math.round(coarseStepMinutes * 60));
  const fineStepSec = Math.max(1, Math.round(fineStepMinutes * 60));

  const coarsePoints: BtrEvaluatedPoint[] = [];
  for (let offSec = -radiusSec; offSec <= radiusSec; offSec += coarseStepSec) {
    coarsePoints.push(evaluateOffsetSeconds(offSec));
  }
  if (!evaluatedMap.has(0)) {
    coarsePoints.push(evaluateOffsetSeconds(0));
  }

  // STAGE 2: Fine Sweep (5s default) around Top-3 distinct coarse peaks
  const topCoarse = [...coarsePoints].sort((a, b) => b.trainingScore - a.trainingScore);
  const fineCenterSecs: number[] = [];
  for (const pt of topCoarse) {
    const ptSec = Math.round(pt.offsetMinutes * 60);
    if (!fineCenterSecs.some((c) => Math.abs(c - ptSec) < coarseStepSec * 1.5)) {
      fineCenterSecs.push(ptSec);
    }
    if (fineCenterSecs.length === 3) break;
  }

  for (const centerSec of fineCenterSecs) {
    const startSec = Math.max(-radiusSec, centerSec - coarseStepSec);
    const endSec = Math.min(radiusSec, centerSec + coarseStepSec);
    for (let offSec = startSec; offSec <= endSec; offSec += fineStepSec) {
      evaluateOffsetSeconds(offSec);
    }
  }

  const btrResult = assembleBtrScanResult({
    centerDateIso: params.birth.birthDate,
    centerTime: params.birth.birthTime,
    radiusMinutes,
    coarseStepMinutes,
    fineStepMinutes,
    weights,
    lockedAtIso,
    events: params.events,
    evaluatedPoints: Array.from(evaluatedMap.values()),
    kpAyanamsaVariant: effectiveKpVariant,
    kpAyanamsaLabel,
  });

  // Post-holdout unweighted classical diagnostics strictly on Top-3 finalists
  // (Pranapada, Kunda, Gulika trine, Upapada Lagna UL, and Lagna-sensitive Narayana Dasha).
  const gulikaPt = baseChart.phase2.upagrahas.find((u) => u.id === 'gulika');
  const gulikaSignIndex = gulikaPt ? gulikaPt.signIndex : null;
  const baseBhavaPt = baseChart.phase2.specialLagnas.find((s) => s.id === 'bhava_lagna');
  const baseBirthUtcIso =
    DateTime.fromISO(`${params.birth.birthDate}T${params.birth.birthTime}`, {
      zone: baseChart.timezone.ianaZone,
    })
      .toUTC()
      .toISO() ?? baseChart.computedAtIso;

  for (const win of btrResult.topWindows) {
    try {
      const offsetSec = Math.round(win.peakOffsetMinutes * 60);
      const candJd = baseJdUt + offsetSec / 86400;
      const houses = swe.houses_ex(
        candJd,
        swe.SEFLG_SIDEREAL,
        params.birth.latitude,
        params.birth.longitude,
        'P',
      );
      const ascLon = normalizeDegrees(houses.ascmc[0]);
      const mcLon = normalizeDegrees(houses.ascmc[1]);
      const candAsc = buildAscendantInfo(ascLon, mcLon);
      const deltaGhatis = win.peakOffsetMinutes / 24;
      const candSpecialLagnas = baseChart.phase2.specialLagnas.map((sl) => {
        if (sl.id === 'bhava_lagna' && baseBhavaPt) {
          const lon = normalizeDegrees(baseBhavaPt.longitude + deltaGhatis * 6);
          const sIdx = Math.floor(lon / 30) % 12;
          return { ...sl, longitude: lon, signIndex: sIdx, signName: SIGNS[sIdx].english };
        }
        return sl;
      });
      const narayanaDasha = computeNarayanaDasha(
        candAsc,
        baseChart.planets,
        baseBirthUtcIso,
        params.config.dashaYearMode,
        Date.now(),
      );
      win.classicalDiagnostics = evaluateBtrCandidateClassicalDiagnostics({
        candidateAscendant: candAsc,
        planets: baseChart.planets,
        specialLagnas: candSpecialLagnas,
        gulikaSignIndex,
        narayanaDasha,
        events: params.events,
      });
    } catch {
      // Non-blocking optional post-holdout diagnostics
    }
  }

  return btrResult;
}

/**
 * Phase 7: Deterministic Multi-Chart Backtesting Orchestrator (Positive + Negative Controls,
 * Discovery + Holdout split, and Benjamini-Hochberg FDR adjustment).
 */
export async function runMultiChartBacktest(params: {
  rule: ResearchRuleDefinition;
  cohortCases: BacktestCohortCase[];
  config: CalculationConfig;
  totalRulesTested?: number;
  temporalCutoffYear?: number;
}): Promise<BacktestRunResult> {
  const { rule, config, totalRulesTested = 1, temporalCutoffYear } = params;
  const limitedCases = params.cohortCases.slice(0, 60);
  const evaluations: BacktestCaseEvaluation[] = [];
  const positiveCalcs: CalculationResult[] = [];

  for (const c of limitedCases) {
    const calc = await calculateChart(
      {
        birthDate: c.birthDate,
        birthTime: c.birthTime,
        latitude: c.latitude,
        longitude: c.longitude,
        placeName: c.placeName,
        uncertaintyMinutes: 5,
      },
      config,
    );
    if (c.cohort === 'positive') {
      positiveCalcs.push(calc);
    }
    const moon = calc.planets.find((p) => p.id === 'Moon');
    const ruleEval = evaluateRuleOnChart(rule, calc);
    const parsedYear = Number(c.birthDate.slice(0, 4));
    evaluations.push({
      caseId: c.id,
      label: c.label,
      cohort: c.cohort,
      split: c.split,
      birthYear: Number.isFinite(parsedYear) ? parsedYear : undefined,
      lagnaSign: calc.ascendant.signName,
      moonSign: moon?.signName ?? '—',
      fired: ruleEval.fired,
      matchedPredicates: ruleEval.matchedPredicates,
      failedPredicates: ruleEval.failedPredicates,
    });
  }

  const withinChartControlMetrics = evaluateWithinChartNegativeControls(rule, positiveCalcs);
  return assembleBacktestResult(rule, evaluations, {
    totalRulesTested,
    temporalCutoffYear,
    withinChartControlMetrics,
  });
}

/**
 * Evaluate multiple research rules across the same cohort (calculating each chart ONCE)
 * and apply Benjamini–Hochberg False Discovery Rate (FDR) across all tested rules.
 */
export async function runBatchMultiChartBacktest(params: {
  rules: ResearchRuleDefinition[];
  cohortCases: BacktestCohortCase[];
  config: CalculationConfig;
  temporalCutoffYear?: number;
}): Promise<BacktestRunResult[]> {
  const { rules, config, temporalCutoffYear } = params;
  const limitedCases = params.cohortCases.slice(0, 60);
  const calculatedCharts: Array<{ caseData: BacktestCohortCase; calc: CalculationResult }> = [];

  for (const c of limitedCases) {
    const calc = await calculateChart(
      {
        birthDate: c.birthDate,
        birthTime: c.birthTime,
        latitude: c.latitude,
        longitude: c.longitude,
        placeName: c.placeName,
        uncertaintyMinutes: 5,
      },
      config,
    );
    calculatedCharts.push({ caseData: c, calc });
  }

  const positiveCalcs = calculatedCharts
    .filter((x) => x.caseData.cohort === 'positive')
    .map((x) => x.calc);

  const rawResults: BacktestRunResult[] = rules.map((rule) => {
    const evaluations: BacktestCaseEvaluation[] = calculatedCharts.map(({ caseData, calc }) => {
      const moon = calc.planets.find((p) => p.id === 'Moon');
      const ruleEval = evaluateRuleOnChart(rule, calc);
      const parsedYear = Number(caseData.birthDate.slice(0, 4));
      return {
        caseId: caseData.id,
        label: caseData.label,
        cohort: caseData.cohort,
        split: caseData.split,
        birthYear: Number.isFinite(parsedYear) ? parsedYear : undefined,
        lagnaSign: calc.ascendant.signName,
        moonSign: moon?.signName ?? '—',
        fired: ruleEval.fired,
        matchedPredicates: ruleEval.matchedPredicates,
        failedPredicates: ruleEval.failedPredicates,
      };
    });
    const withinChartControlMetrics = evaluateWithinChartNegativeControls(rule, positiveCalcs);
    return assembleBacktestResult(rule, evaluations, {
      totalRulesTested: rules.length,
      temporalCutoffYear,
      withinChartControlMetrics,
    });
  });

  const qValues = applyBenjaminiHochbergFdr(
    rawResults.map((r) => r.metrics.fishersExactTwoTailedP),
  );

  return rawResults.map((res, idx) => {
    const q = qValues[idx];
    const isSignificantAtFdr05 =
      q < 0.05 &&
      res.metrics.fishersExactTwoTailedP < 0.05 &&
      res.metrics.positiveHitRate > res.metrics.controlFalsePositiveRate &&
      res.positiveCount >= 20 &&
      res.controlCount >= 20;
    return {
      ...res,
      metrics: {
        ...res.metrics,
        bhFdrQValue: q,
        rulesTestedCount: rules.length,
        isSignificantAtFdr05,
      },
      verdict:
        res.positiveCount < 20 || res.controlCount < 20
          ? 'Underpowered Sample — Add More Charts'
          : isSignificantAtFdr05
            ? 'Statistically Elevated Over Control (p < 0.05, FDR-adjusted)'
            : 'No Clear Lift Over Negative Controls',
    };
  });
}

/**
 * Future Event Timing Scanner:
 * Samples real Swiss Ephemeris sidereal planetary longitudes across 1, 3, or 5 years,
 * runs fast passes for Jupiter/Saturn stations, Solar/Lunar eclipse windows, and Moon triggers,
 * and refines active cluster peaks with daily + 6-hour Swiss Ephemeris passes.
 */
export async function calculateFutureEventScan(params: {
  birth: BirthInput;
  config: CalculationConfig;
  startDateIso?: string;
  horizonYears?: EventScannerHorizonYears;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
}): Promise<FutureEventScanResult> {
  const { birth, config, learnedDomainWeights = null } = params;
  const horizonYears: EventScannerHorizonYears =
    params.horizonYears === 1 || params.horizonYears === 5 ? params.horizonYears : 3;
  const resolvedStartDate =
    params.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.startDateIso)
      ? params.startDateIso
      : localTodayIso(birth.manualIanaZone);

  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config);

  const sidMode = getSiderealModeConst(swe, config.ayanamsa);
  swe.set_sid_mode(sidMode, 0, 0);
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;
  const nodeSweId = config.nodeMode === 'mean' ? swe.SE_MEAN_NODE : swe.SE_TRUE_NODE;

  const bodyMap: Array<[PlanetId, number]> = [
    ['Sun', swe.SE_SUN],
    ['Moon', swe.SE_MOON],
    ['Mars', swe.SE_MARS],
    ['Mercury', swe.SE_MERCURY],
    ['Jupiter', swe.SE_JUPITER],
    ['Venus', swe.SE_VENUS],
    ['Saturn', swe.SE_SATURN],
    ['Rahu', nodeSweId],
  ];

  const sampleAtJd = (jdUt: number, dateIso: string, monthLabel: string): EventScannerTransitSample => {
    swe.set_sid_mode(sidMode, 0, 0);
    const planets = {} as EventScannerTransitSample['planets'];
    for (const [id, sweId] of bodyMap) {
      const arr = swe.calc_ut(jdUt, sweId, flags);
      const lon = normalizeDegrees(arr[0]);
      const signIndex = Math.floor(lon / 30) % 12;
      planets[id] = {
        lon,
        signIndex,
        signName: SIGNS[signIndex].english,
        speedLon: arr[3],
      };
    }
    const ketuLon = normalizeDegrees(planets.Rahu.lon + 180);
    const ketuSignIdx = Math.floor(ketuLon / 30) % 12;
    planets.Ketu = {
      lon: ketuLon,
      signIndex: ketuSignIdx,
      signName: SIGNS[ketuSignIdx].english,
      speedLon: planets.Rahu.speedLon,
    };
    return { dateIso, monthLabel, planets };
  };

  const stepDays = horizonYears === 1 ? 14 : horizonYears === 3 ? 28 : 30;
  const startDt = DateTime.fromISO(resolvedStartDate, { zone: 'utc' });
  const endDt = startDt.plus({ years: horizonYears });
  const endDateIso = endDt.toFormat('yyyy-MM-dd');

  // 1. Coarse timeline scan
  const samples: EventScannerTransitSample[] = [];
  let cursor = startDt;
  while (cursor <= endDt) {
    const jdUt = swe.julday(cursor.year, cursor.month, cursor.day, 12.0);
    samples.push(sampleAtJd(jdUt, cursor.toFormat('yyyy-MM-dd'), cursor.toFormat('yyyy-MM')));
    cursor = cursor.plus({ days: stepDays });
  }

  // 2. Dedicated fast pass (3-day cadence) for Jupiter/Saturn stations & Solar/Lunar eclipse windows
  const slowPlanetStations: EventSlowPlanetStation[] = [];
  const eclipseWindows: EventEclipseWindow[] = [];
  const slowBodies: Array<{ id: 'Jupiter' | 'Saturn'; sweId: number }> = [
    { id: 'Jupiter', sweId: swe.SE_JUPITER },
    { id: 'Saturn', sweId: swe.SE_SATURN },
  ];

  const startJd = swe.julday(startDt.year, startDt.month, startDt.day, 12.0);
  const endJd = swe.julday(endDt.year, endDt.month, endDt.day, 12.0);

  // 2a. Slow-planet stations (Jupiter & Saturn speed sign reversals, bisected to exact day)
  // 2a. Slow-planet stations (Jupiter & Saturn speed sign reversals, bisected to exact day)
  const circularOrb = (a: number, b: number): number => {
    const d = Math.abs(normalizeDegrees(a) - normalizeDegrees(b));
    return d > 180 ? 360 - d : d;
  };
  const domainHousesMap: Array<{ id: 'career' | 'wealth' | 'marriage' | 'property' | 'children' | 'travel'; houses: number[] }> = [
    { id: 'career', houses: [10, 6, 11] },
    { id: 'wealth', houses: [2, 11, 5] },
    { id: 'marriage', houses: [7, 1] },
    { id: 'property', houses: [4, 10] },
    { id: 'children', houses: [5, 11] },
    { id: 'travel', houses: [12, 9, 3] },
  ];
  const annotateSkyTrigger = (lon: number, houseFromLagna: number) => {
    let bestLabel: string | undefined;
    let bestOrb = 999;
    const ascOrb = Math.min(circularOrb(lon, natalChart.ascendant.longitude), circularOrb(lon, natalChart.ascendant.longitude + 180));
    if (ascOrb <= 5) {
      bestOrb = ascOrb;
      bestLabel = `Asc/Dsc axis (${ascOrb.toFixed(1)}°)`;
    }
    for (const np of natalChart.planets) {
      const conjOrb = circularOrb(lon, np.longitude);
      const oppOrb = circularOrb(lon, np.longitude + 180);
      const minP = Math.min(conjOrb, oppOrb);
      if (minP <= 5 && minP < bestOrb) {
        bestOrb = minP;
        bestLabel = `${conjOrb <= oppOrb ? 'Conjunct' : 'Opposite'} natal ${np.id} (${minP.toFixed(1)}°)`;
      }
    }
    const relevantDomains = domainHousesMap
      .filter((d) => d.houses.includes(houseFromLagna))
      .map((d) => d.id);
    return {
      isPersonalTrigger: Boolean(bestLabel),
      natalContactNote: bestLabel,
      relevantDomains,
    };
  };

  for (const sb of slowBodies) {
    let prevJd = startJd;
    let prevSpeed = swe.calc_ut(prevJd, sb.sweId, flags)[3];
    for (let jd = startJd + 5; jd <= endJd; jd += 5) {
      const curArr = swe.calc_ut(jd, sb.sweId, flags);
      const curSpeed = curArr[3];
      if ((prevSpeed > 0 && curSpeed <= 0) || (prevSpeed < 0 && curSpeed >= 0)) {
        // Bisect to exact station JD
        let lo = prevJd;
        let hi = jd;
        let loSp = prevSpeed;
        for (let b = 0; b < 8; b++) {
          const mid = (lo + hi) / 2;
          const midSp = swe.calc_ut(mid, sb.sweId, flags)[3];
          if ((loSp > 0 && midSp <= 0) || (loSp < 0 && midSp >= 0)) {
            hi = mid;
          } else {
            lo = mid;
            loSp = midSp;
          }
        }
        const stJd = (lo + hi) / 2;
        const stArr = swe.calc_ut(stJd, sb.sweId, flags);
        const stLon = normalizeDegrees(stArr[0]);
        const signIdx = Math.floor(stLon / 30) % 12;
        const degInSign = Number((stLon % 30).toFixed(2));
        const stIso = DateTime.fromMillis(jdUtToUtcMs(stJd), { zone: 'utc' }).toFormat('yyyy-MM-dd');
        const stationType: EventSlowPlanetStation['stationType'] =
          prevSpeed > 0 ? 'Retrograde Station' : 'Direct Station';
        const stHouse = getWholeSignHouse(signIdx, natalChart.ascendant.signIndex);
        const stRel = annotateSkyTrigger(stLon, stHouse);
        slowPlanetStations.push({
          planet: sb.id,
          dateIso: stIso,
          stationType,
          signName: SIGNS[signIdx].english,
          degreeInSign: degInSign,
          houseFromLagna: stHouse,
          isPersonalTrigger: stRel.isPersonalTrigger,
          natalContactNote: stRel.natalContactNote,
          relevantDomains: stRel.relevantDomains.length > 0 ? stRel.relevantDomains : undefined,
          note: `${sb.id} ${stationType === 'Retrograde Station' ? 'stations retrograde' : 'stations direct'} at ${SIGNS[signIdx].english} ${degInSign}° (H${stHouse})${stRel.natalContactNote ? ` · ${stRel.natalContactNote}` : ''} — intensifies events around this axis.`,
        });
      }
      prevJd = jd;
      prevSpeed = curSpeed;
    }
  }
  slowPlanetStations.sort((a, b) => a.dateIso.localeCompare(b.dateIso));

  // 2b. Solar & Lunar Eclipse windows (New/Full Moon within 18° of Rahu/Ketu axis)
  const signedElongation = (jd: number): number => {
    const sunL = normalizeDegrees(swe.calc_ut(jd, swe.SE_SUN, flags)[0]);
    const moonL = normalizeDegrees(swe.calc_ut(jd, swe.SE_MOON, flags)[0]);
    let d = normalizeDegrees(moonL - sunL);
    if (d > 180) d -= 360;
    return d; // 0 = New Moon, +/-180 = Full Moon
  };

  let prevElongJd = startJd;
  let prevElong = signedElongation(prevElongJd);
  for (let jd = startJd + 2; jd <= endJd; jd += 2) {
    const curElong = signedElongation(jd);
    const crossedNew = prevElong < 0 && curElong >= 0 && Math.abs(curElong - prevElong) < 90;
    const crossedFull =
      ((prevElong > 120 && curElong < -120) || (prevElong < -120 && curElong > 120));

    if (crossedNew || crossedFull) {
      let lo = prevElongJd;
      let hi = jd;
      for (let b = 0; b < 7; b++) {
        const mid = (lo + hi) / 2;
        const eMid = signedElongation(mid);
        if (crossedNew) {
          if (eMid < 0) lo = mid;
          else hi = mid;
        } else {
          if (eMid > 0) lo = mid;
          else hi = mid;
        }
      }
      const syzJd = (lo + hi) / 2;
      const sunL = normalizeDegrees(swe.calc_ut(syzJd, swe.SE_SUN, flags)[0]);
      const moonL = normalizeDegrees(swe.calc_ut(syzJd, swe.SE_MOON, flags)[0]);
      const rahuL = normalizeDegrees(swe.calc_ut(syzJd, nodeSweId, flags)[0]);
      const ketuL = normalizeDegrees(rahuL + 180);
      const refLon = crossedNew ? sunL : moonL;
      const orbRahu = Math.min(Math.abs(refLon - rahuL), 360 - Math.abs(refLon - rahuL));
      const orbKetu = Math.min(Math.abs(refLon - ketuL), 360 - Math.abs(refLon - ketuL));
      const minOrb = Math.min(orbRahu, orbKetu);
      const maxEclipseOrb = crossedNew ? 18.0 : 12.5;
      if (minOrb <= maxEclipseOrb) {
        const signIdx = Math.floor(refLon / 30) % 12;
        const houseFromLagna = getWholeSignHouse(signIdx, natalChart.ascendant.signIndex);
        const ecIso = DateTime.fromMillis(jdUtToUtcMs(syzJd), { zone: 'utc' }).toFormat('yyyy-MM-dd');
        const kind: EventEclipseWindow['kind'] = crossedNew
          ? 'Solar Eclipse Window'
          : 'Lunar Eclipse Window';
        const ecRel = annotateSkyTrigger(refLon, houseFromLagna);
        eclipseWindows.push({
          dateIso: ecIso,
          kind,
          signName: SIGNS[signIdx].english,
          houseFromLagna,
          orbToNodeDeg: Number(minOrb.toFixed(1)),
          isPersonalTrigger: ecRel.isPersonalTrigger,
          natalContactNote: ecRel.natalContactNote,
          relevantDomains: ecRel.relevantDomains.length > 0 ? ecRel.relevantDomains : undefined,
          note: `${kind} in ${SIGNS[signIdx].english} (Natal H${houseFromLagna}, ${minOrb.toFixed(1)}° from Nodal axis)${ecRel.natalContactNote ? ` · ${ecRel.natalContactNote}` : ''} — high-volatility turning point (±7 days).`,
        });
      }
    }
    prevElongJd = jd;
    prevElong = curElong;
  }
  eclipseWindows.sort((a, b) => a.dateIso.localeCompare(b.dateIso));

  // 3. Optional Tithi Pravesha independent annual cross-check for scan start year
  let tithiPravesha = null;
  try {
    const startYear = Number(resolvedStartDate.slice(0, 4));
    if (Number.isFinite(startYear) && startYear >= 1900 && startYear <= 2100) {
      const tajika = await calculateTajikaVarshaphala(birth, config, startYear);
      tithiPravesha = tajika.tithiPravesha ?? null;
    }
  } catch {
    tithiPravesha = null;
  }

  // 4. Build coarse multi-domain report
  const report = buildFutureEventScanReport({
    natalChart,
    startDateIso: resolvedStartDate,
    endDateIso,
    horizonYears,
    stepDays,
    ayanamsaName: AYANAMSA_LABELS[config.ayanamsa],
    samples,
    slowPlanetStations,
    eclipseWindows,
    learnedDomainWeights,
    tithiPravesha,
    birthDateIso: birth.birthDate,
  });

  // 4. Exact root-found transit contacts & triple passes for slow movers over [startJd, endJd]
  const bodySweIdMap = new Map<PlanetId, number>(bodyMap);
  const evalPlanetForContacts = (jd: number, planet: PlanetId): { lon: number; speedLon: number } => {
    if (planet === 'Ketu') {
      const rahuArr = swe.calc_ut(jd, nodeSweId, flags);
      return { lon: normalizeDegrees(rahuArr[0] + 180), speedLon: rahuArr[3] };
    }
    const sweId = bodySweIdMap.get(planet) ?? swe.SE_JUPITER;
    const arr = swe.calc_ut(jd, sweId, flags);
    return { lon: normalizeDegrees(arr[0]), speedLon: arr[3] };
  };

  const contactTargets: ExactContactTargetPoint[] = [
    { label: 'Natal Lagna', longitudeDeg: natalChart.ascendant.longitude, aspectAnglesDeg: [0] },
  ];
  const natalMoon = natalChart.planets.find((p) => p.id === 'Moon');
  const natalSun = natalChart.planets.find((p) => p.id === 'Sun');
  if (natalMoon) {
    contactTargets.push({ label: 'Natal Moon', longitudeDeg: natalMoon.longitude, aspectAnglesDeg: [0] });
  }
  if (natalSun) {
    contactTargets.push({ label: 'Natal Sun', longitudeDeg: natalSun.longitude, aspectAnglesDeg: [0] });
  }
  const seenCuspHouses = new Set<number>();
  for (const dom of report.domains) {
    if (seenCuspHouses.has(dom.primaryCusp)) continue;
    seenCuspHouses.add(dom.primaryCusp);
    const cuspObj = natalChart.bhavaCusps.find((c) => c.houseNumber === dom.primaryCusp);
    if (cuspObj) {
      contactTargets.push({
        label: `H${dom.primaryCusp} Cusp (${dom.shortLabel})`,
        longitudeDeg: cuspObj.cuspLongitude,
        aspectAnglesDeg: [0],
      });
    }
  }

  const exactContactBundle = findExactTransitContacts({
    startJd,
    endJd,
    planets: ['Jupiter', 'Saturn', 'Rahu', 'Ketu'],
    targets: contactTargets,
    evalPlanet: evalPlanetForContacts,
    stepDays: 5,
    includeNakshatraCrossings: true,
  });

  const allExactContacts: ExactTransitContact[] = exactContactBundle.contacts;
  const allTriplePasses: TriplePassSummary[] = exactContactBundle.triplePasses;
  report.exactContacts = allExactContacts.slice(0, 180);
  report.triplePasses = allTriplePasses;

  // 5. Birth-time uncertainty boundary check (±uncertaintyMinutes on Ascendant & primary domain cusps)
  const uncertaintyMins = !birth.isBirthTimeUnknown ? Math.max(0, birth.uncertaintyMinutes ?? 0) : 0;
  const boundaryFlagsByHouse = new Map<number, string>();
  let ascBoundaryReason: string | null = null;
  if (uncertaintyMins > 0) {
    const birthJd = swe.julday(
      natalChart.timezone.utcYear,
      natalChart.timezone.utcMonth,
      natalChart.timezone.utcDay,
      natalChart.timezone.utcHourDecimal,
    );
    const deltaDays = uncertaintyMins / 1440;
    const hsys = getHouseSystemCode(config.houseSystem);
    const hMinus = swe.houses_ex(birthJd - deltaDays, swe.SEFLG_SIDEREAL, birth.latitude, birth.longitude, hsys);
    const hPlus = swe.houses_ex(birthJd + deltaDays, swe.SEFLG_SIDEREAL, birth.latitude, birth.longitude, hsys);

    const ascMinus = normalizeDegrees(hMinus.ascmc[0]);
    const ascPlus = normalizeDegrees(hPlus.ascmc[0]);
    const ascSign0 = Math.floor(natalChart.ascendant.longitude / 30) % 12;
    const ascNav0 = getNavamshaSignIndex(natalChart.ascendant.longitude);
    if (
      Math.floor(ascMinus / 30) % 12 !== ascSign0 ||
      Math.floor(ascPlus / 30) % 12 !== ascSign0
    ) {
      ascBoundaryReason = `Ascendant crosses a Rashi sign boundary within ±${uncertaintyMins} min`;
    } else if (
      getNavamshaSignIndex(ascMinus) !== ascNav0 ||
      getNavamshaSignIndex(ascPlus) !== ascNav0
    ) {
      ascBoundaryReason = `Ascendant crosses a D-9 Navamsha boundary within ±${uncertaintyMins} min`;
    }

    const kpCslMinus = resolveKpLords(ascMinus).subLord;
    const kpCsl0 = resolveKpLords(natalChart.ascendant.longitude).subLord;
    const kpCslPlus = resolveKpLords(ascPlus).subLord;
    if (!ascBoundaryReason && (kpCslMinus !== kpCsl0 || kpCslPlus !== kpCsl0)) {
      ascBoundaryReason = `Ascendant KP sub-lord shifts (${kpCslMinus}/${kpCsl0}/${kpCslPlus}) within ±${uncertaintyMins} min`;
    }

    for (let h = 1; h <= 12; h++) {
      const c0 = normalizeDegrees(natalChart.bhavaCusps.find((c) => c.houseNumber === h)?.cuspLongitude ?? 0);
      const cM = normalizeDegrees(hMinus.cusps[h]);
      const cP = normalizeDegrees(hPlus.cusps[h]);
      const s0 = Math.floor(c0 / 30) % 12;
      const sub0 = resolveKpLords(c0).subLord;
      const subM = resolveKpLords(cM).subLord;
      const subP = resolveKpLords(cP).subLord;
      if (Math.floor(cM / 30) % 12 !== s0 || Math.floor(cP / 30) % 12 !== s0) {
        boundaryFlagsByHouse.set(h, `H${h} cusp crosses a sign boundary within ±${uncertaintyMins} min`);
      } else if (subM !== sub0 || subP !== sub0) {
        boundaryFlagsByHouse.set(h, `H${h} KP sub-lord shifts (${subM}/${sub0}/${subP}) within ±${uncertaintyMins} min`);
      }
    }
  }

  // 6. Daily + 6-hour peak refinement pass + Moon triggers + Exact Contacts + Level-5 Prana windows
  // Cache daily samples by dateIso so all 6 domains share Swiss Ephemeris evaluations!
  const dailySampleCache = new Map<string, EventScannerTransitSample>();
  const getDailySample = (dt: DateTime): EventScannerTransitSample => {
    const key = dt.toFormat('yyyy-MM-dd');
    const cached = dailySampleCache.get(key);
    if (cached) return cached;
    const jd = swe.julday(dt.year, dt.month, dt.day, 12.0);
    const s = sampleAtJd(jd, key, dt.toFormat('yyyy-MM'));
    dailySampleCache.set(key, s);
    return s;
  };

  const vimSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari');
  const buildPranaSubWindows = (peakIso: string): PranaDayWindow[] => {
    if (!vimSystem) return [];
    const md = findActiveSubPeriodOnDate(vimSystem.mahadashas, peakIso);
    if (!md?.children) return [];
    const ad = findActiveSubPeriodOnDate(md.children, peakIso);
    if (!ad) return [];
    const pds = computeSubPratyantardashas(vimSystem, md, ad);
    const pd = findActiveSubPeriodOnDate(pds, peakIso);
    if (!pd) return [];
    const sukshmas = computeSubSukshmadashas(vimSystem, md, ad, pd);
    const sk = findActiveSubPeriodOnDate(sukshmas, peakIso);
    if (!sk) return [];
    const pranas = computeSubPranadashas(vimSystem, md, ad, pd, sk);
    const activeIdx = Math.max(
      0,
      pranas.findIndex((p) => peakIso >= p.startDateIso && peakIso <= p.endDateIso),
    );
    const sliceFrom = Math.max(0, activeIdx - 2);
    return pranas.slice(sliceFrom, sliceFrom + 5).map((p) => {
      const hours = Number(
        Math.max(0.5, ((p.endMs ?? 0) - (p.startMs ?? 0)) / 3600_000 || p.durationDays * 24).toFixed(1),
      );
      return {
        lord: (p.lord as PlanetId),
        startDateIso: p.startDateIso,
        endDateIso: p.endDateIso,
        durationHours: hours,
        note: `Vimshottari Prana ${md.lord}-${ad.lord}-${pd.lord}-${sk.lord}-${p.lord} (${hours}h)`,
      };
    });
  };

  // Pre-collect exact Vimshottari MD/AD/PD transition dates across [resolvedStartDate, endDateIso]
  // so short sub-periods falling between 28–30 day coarse grid samples always seed peak refinement.
  const dashaBoundarySet = new Set<string>();
  for (const md of natalChart.vimshottari.mahadashas) {
    if (md.endDateIso < resolvedStartDate || md.startDateIso > endDateIso) continue;
    if (md.startDateIso >= resolvedStartDate && md.startDateIso <= endDateIso) {
      dashaBoundarySet.add(md.startDateIso);
    }
    for (const ad of md.children ?? []) {
      if (ad.endDateIso < resolvedStartDate || ad.startDateIso > endDateIso) continue;
      if (ad.startDateIso >= resolvedStartDate && ad.startDateIso <= endDateIso) {
        dashaBoundarySet.add(ad.startDateIso);
      }
      for (const pd of ad.children ?? []) {
        if (pd.startDateIso >= resolvedStartDate && pd.startDateIso <= endDateIso) {
          dashaBoundarySet.add(pd.startDateIso);
        }
      }
    }
  }
  const dashaBoundaryDates = Array.from(dashaBoundarySet).sort();
  const stationDates = slowPlanetStations.map((s) => s.dateIso);
  const eclipseDates = eclipseWindows.map((e) => e.dateIso);
  const contactDates = allExactContacts.map((c) => c.dateIso);

  let refinedWindowCount = 0;
  let boundarySeedChecks = 0;
  for (const domain of report.domains) {
    const domainBoundaryReason = boundaryFlagsByHouse.get(domain.primaryCusp) ?? ascBoundaryReason;

    // Attach matching exact contacts, triple passes, and boundary ambiguity flags to all windows
    for (const win of domain.peakWindows) {
      const matchingContacts = allExactContacts.filter(
        (c) => c.dateIso >= win.startDateIso && c.dateIso <= win.endDateIso,
      );
      if (matchingContacts.length > 0) {
        win.exactContactsInWindow = matchingContacts.slice(0, 12);
      }
      const matchingTriples = allTriplePasses.filter((tp) =>
        tp.passes.some((p) => p.dateIso >= win.startDateIso && p.dateIso <= win.endDateIso),
      );
      if (matchingTriples.length > 0) {
        win.triplePassesInWindow = matchingTriples.slice(0, 6);
      }
      if (birth.isBirthTimeUnknown) {
        win.boundaryAmbiguous = true;
        win.boundaryAmbiguityReason = 'Birth time is unknown — house cusps and KP sub-lords are provisional.';
      } else if (domainBoundaryReason) {
        win.boundaryAmbiguous = true;
        win.boundaryAmbiguityReason = domainBoundaryReason;
        if (win.gateAudit && win.gateAudit.cappedByGate === 'None' && win.convergenceScore > 72) {
          win.gateAudit = {
            ...win.gateAudit,
            cappedByGate: 'Birth-Time Boundary Cap',
            postCapScore: 72,
          };
          win.convergenceScore = 72;
        }
      }
    }

    const candidates = domain.peakWindows.filter(
      (w) => w.verdict === 'Peak Convergence' || w.verdict === 'Strong Window',
    );
    const toRefine =
      candidates.length > 0 ? candidates.slice(0, 4) : domain.peakWindows.slice(0, 1);

    for (const win of toRefine) {
      const winStartDt = DateTime.fromISO(win.startDateIso, { zone: 'utc' });
      const winEndDt = DateTime.fromISO(win.endDateIso, { zone: 'utc' });
      const coarsePeakDt = DateTime.fromISO(win.peakDateIso, { zone: 'utc' });
      const scanFrom = coarsePeakDt.minus({ days: 14 }) < winStartDt
        ? winStartDt
        : coarsePeakDt.minus({ days: 14 });
      const scanTo = coarsePeakDt.plus({ days: 14 }) > winEndDt
        ? winEndDt
        : coarsePeakDt.plus({ days: 14 });

      let bestDailyDt = coarsePeakDt;
      let bestDailyScore = -1;
      const moonTriggers: EventMoonTrigger[] = [];
      let dayCursor = scanFrom;
      while (dayCursor <= scanTo) {
        const daySample = getDailySample(dayCursor);
        const evalDay = evaluateRefinedDomainInstant({
          natalChart,
          domainId: domain.domainId,
          sample: daySample,
        });
        if (evalDay.convergenceScore > bestDailyScore) {
          bestDailyScore = evalDay.convergenceScore;
          bestDailyDt = dayCursor;
        }
        if (evalDay.moonTrigger && moonTriggers.length < 4) {
          // Deduplicate consecutive days in same sign/nakshatra
          const prevTrig = moonTriggers[moonTriggers.length - 1];
          if (!prevTrig || prevTrig.signName !== evalDay.moonTrigger.signName) {
            moonTriggers.push(evalDay.moonTrigger);
          }
        }
        dayCursor = dayCursor.plus({ days: 1 });
      }

      // Exact boundary-date refinement: check stations, eclipses, exact contacts, and
      // Vimshottari MD/AD/PD transitions inside [startDateIso, endDateIso] that fell
      // outside the ±14-day coarse-peak neighborhood.
      const scanFromIso = scanFrom.toFormat('yyyy-MM-dd');
      const scanToIso = scanTo.toFormat('yyyy-MM-dd');
      const boundarySeeds = collectRefinementSeedDates({
        windowStartIso: win.startDateIso,
        windowEndIso: win.endDateIso,
        dashaBoundaryDates,
        stationDates,
        contactDates,
        eclipseDates,
        maxSeeds: 24,
      });
      for (const seedIso of boundarySeeds) {
        if (seedIso >= scanFromIso && seedIso <= scanToIso) continue;
        const seedDt = DateTime.fromISO(seedIso, { zone: 'utc' });
        if (!seedDt.isValid) continue;
        const seedSample = getDailySample(seedDt);
        const evalSeed = evaluateRefinedDomainInstant({
          natalChart,
          domainId: domain.domainId,
          sample: seedSample,
        });
        boundarySeedChecks += 1;
        if (evalSeed.convergenceScore > bestDailyScore) {
          bestDailyScore = evalSeed.convergenceScore;
          bestDailyDt = seedDt;
        }
        if (evalSeed.moonTrigger && moonTriggers.length < 4) {
          const prevTrig = moonTriggers[moonTriggers.length - 1];
          if (!prevTrig || prevTrig.signName !== evalSeed.moonTrigger.signName) {
            moonTriggers.push(evalSeed.moonTrigger);
          }
        }
      }

      // 6-hour peak refinement pass around bestDailyDt (±24 hours, clamped to window)
      let best6hIso = `${bestDailyDt.toFormat('yyyy-MM-dd')}T12:00:00Z`;
      let best6hScore = bestDailyScore;
      for (let hOffset = -24; hOffset <= 24; hOffset += 6) {
        const dt6 = bestDailyDt.set({ hour: 12 }).plus({ hours: hOffset });
        const dIso = dt6.toFormat('yyyy-MM-dd');
        if (dIso < win.startDateIso || dIso > win.endDateIso) continue;
        const jd6 = swe.julday(dt6.year, dt6.month, dt6.day, dt6.hour);
        const s6 = sampleAtJd(jd6, dIso, dt6.toFormat('yyyy-MM'));
        const ev6 = evaluateRefinedDomainInstant({
          natalChart,
          domainId: domain.domainId,
          sample: s6,
        });
        if (ev6.convergenceScore > best6hScore) {
          best6hScore = ev6.convergenceScore;
          best6hIso = dt6.toFormat("yyyy-MM-dd'T'HH:mm:ss'Z'");
          bestDailyDt = dt6;
        }
      }

      const refinedPeakDate = bestDailyDt.toFormat('yyyy-MM-dd');
      if (refinedPeakDate >= win.startDateIso && refinedPeakDate <= win.endDateIso) {
        win.peakDateIso = refinedPeakDate;
      }
      win.refinedPeakTimestampIso = best6hIso;
      win.peakPrecisionLabel = 'Refined via daily + 6-hour Swiss Ephemeris pass';
      if (moonTriggers.length > 0) {
        win.moonTriggers = moonTriggers;
      }
      const pranas = buildPranaSubWindows(win.peakDateIso);
      if (pranas.length > 0) {
        win.pranaSubWindows = pranas;
      }
      refinedWindowCount += 1;
    }
  }

  report.peakRefinementNote = `Coarse ${stepDays}-day horizon scan refined with daily + ${boundarySeedChecks} exact boundary-seed checks + 6-hour Swiss Ephemeris peak passes & Level-5 Prana windows across ${refinedWindowCount} active windows, ${allExactContacts.length} exact root-found contacts, ${allTriplePasses.length} triple passes, ${slowPlanetStations.length} Jupiter/Saturn stations, and ${eclipseWindows.length} eclipse windows.`;
  return report;
}




/**
 * Forward Ashtakavarga Mahanibandha trigger scanner.
 *
 * Samples real sidereal transits on a fixed cadence and combines them with the
 * running Vimshottari MD/AD/PD chain and BAV+SAV confluence thresholds. Returns
 * relative 0..100 heuristic indices only — not calibrated probabilities.
 */
export async function calculateAshtakavargaTriggerScan(params: {
  birth: BirthInput;
  config: CalculationConfig;
  startDateIso?: string;
  horizonMonths?: AshtakavargaForwardHorizonMonths;
  cadenceDays?: number;
}): Promise<AshtakavargaForwardTriggerReport> {
  const { birth, config } = params;
  const horizonMonths: AshtakavargaForwardHorizonMonths =
    params.horizonMonths === 12 || params.horizonMonths === 24 ? params.horizonMonths : 6;
  const cadenceDays =
    params.cadenceDays === 3 || params.cadenceDays === 7 ? params.cadenceDays : 5;
  const resolvedStartDate =
    params.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.startDateIso)
      ? params.startDateIso
      : localTodayIso(birth.manualIanaZone);

  const swe = await getSwissEph();
  const natalChart = await calculateChart(birth, config);
  const sidMode = getSiderealModeConst(swe, config.ayanamsa);
  swe.set_sid_mode(sidMode, 0, 0);
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;
  const nodeSweId = config.nodeMode === 'mean' ? swe.SE_MEAN_NODE : swe.SE_TRUE_NODE;

  const bodyMap: Array<[PlanetId, number]> = [
    ['Sun', swe.SE_SUN],
    ['Moon', swe.SE_MOON],
    ['Mars', swe.SE_MARS],
    ['Mercury', swe.SE_MERCURY],
    ['Jupiter', swe.SE_JUPITER],
    ['Venus', swe.SE_VENUS],
    ['Saturn', swe.SE_SATURN],
    ['Rahu', nodeSweId],
  ];

  const sampleAtJd = (jdUt: number, dateIso: string): AshtakavargaForwardTransitSample => {
    swe.set_sid_mode(sidMode, 0, 0);
    const planets = {} as AshtakavargaForwardTransitSample['planets'];
    for (const [id, sweId] of bodyMap) {
      const arr = swe.calc_ut(jdUt, sweId, flags);
      const longitude = normalizeDegrees(arr[0]);
      planets[id] = {
        longitude,
        signIndex: Math.floor(longitude / 30) % 12,
        speedLongitude: arr[3],
      };
    }
    const ketuLongitude = normalizeDegrees(planets.Rahu.longitude + 180);
    planets.Ketu = {
      longitude: ketuLongitude,
      signIndex: Math.floor(ketuLongitude / 30) % 12,
      speedLongitude: planets.Rahu.speedLongitude,
    };
    return { dateIso, planets };
  };

  const startDt = DateTime.fromISO(resolvedStartDate, { zone: 'utc' });
  const endDt = startDt.plus({ months: horizonMonths });
  const endDateIso = endDt.toFormat('yyyy-MM-dd');

  const samples: AshtakavargaForwardTransitSample[] = [];
  let cursor = startDt;
  while (cursor <= endDt) {
    const jdUt = swe.julday(cursor.year, cursor.month, cursor.day, 12.0);
    samples.push(sampleAtJd(jdUt, cursor.toFormat('yyyy-MM-dd')));
    cursor = cursor.plus({ days: cadenceDays });
  }

  return buildAshtakavargaForwardTriggerReport({
    calcResult: natalChart,
    samples,
    startDateIso: resolvedStartDate,
    endDateIso,
    horizonMonths,
    cadenceDays,
  });
}
