import type {
  CalculationResult,
  DashaBphsAnalysis,
  DashaPatiGocharaTrigger,
  DashaPeriod,
  DashaSandhiChidraFlag,
  EventDetectedWindow,
  EventDomainScanReport,
  EventEclipseWindow,
  EventMoonTrigger,
  EventScannerDomainId,
  EventScannerHorizonYears,
  EventSlowPlanetStation,
  EventSystemGateStatus,
  EventSystemVerdictCard,
  EventTimelineSamplePoint,
  EventWindowMasterVerdict,
  FutureEventScanResult,
  LearnedDomainWeightsRow,
  LookElsewhereNullSummary,
  MultiDashaSystemResult,
  ParashariSensitiveTransitHit,
  PlanetId,
  SensitiveDivisionalPoint,
  SevenPlanetId,
  TaraAndSensitivePointsResult,
  ThreeGateAudit,
  TithiPraveshaResult,
} from '../shared/types.ts';
import { SIGNS, getNakshatraInfo, getWholeSignHouse, normalizeDegrees } from './parashari.ts';
import { evaluateBirthTimeStability } from './stability.ts';
import { resolveKpLords } from './kp.ts';
import {
  buildCanonicalKpPlanetMap,
  evaluateKpSignNature,
  type CanonicalKpPlanetProfile,
} from './kpPredictiveRules.ts';
import {
  computeArgalaForSign,
  detectCharaKarakaReplacements,
  evaluateKarakamshaTransitActivation,
  getJaiminiRashiAspectTargets,
  getPlanetArgalaWeight,
  resolveJaiminiSignLord,
} from './jaimini.ts';
import {
  computeDivisionalArudhasAndUlSequence,
  type DivisionalArudhaAndUlBundle,
} from './jaiminiAdvancedTools.ts';
import { getParashariDoubleTransitLink } from './jaiminiDashaAnalysis.ts';
import { buildBphsDashaAnalysis } from './bphsDashaRules.ts';
import { resolveDomainPillarWeights } from './journalStats.ts';
import {
  evaluateDashaAndTransitSensitivity,
  resolveSensitivePointsFromCalc,
} from './sensitivePoints.ts';
import {
  getSpecialDrekkanaCategories,
  isPushkaraNavamsha,
  isVargottama,
} from './zodiacSpecialPoints.ts';
import {
  computeSubPratyantardashas,
  extractPlanetFromDashaLord,
  extractSignIndexFromDashaLord,
  findActiveSubPeriodOnDate,
} from './dashaPredictions.ts';
import { detectDashaSandhiChidra, evaluateDashaPatiGochara } from './exactContacts.ts';
import { applyBenjaminiHochbergFdr } from './researchLab.ts';

export interface EventScannerTransitSample {
  dateIso: string;
  monthLabel: string;
  planets: Record<
    PlanetId,
    {
      lon: number;
      signIndex: number;
      signName: string;
      speedLon: number;
    }
  >;
}

interface DomainSpec {
  id: EventScannerDomainId;
  label: string;
  shortLabel: string;
  primaryCusp: number;
  secondaryCusp?: number;
  supportiveHouses: number[];
  counterHouses: number[];
  jaiminiKaraka: 'AmK' | 'DK' | 'MK' | 'PK' | 'AK';
  jaiminiArudhaCodes: string[];
  bnnKarakas: PlanetId[];
  checkFertility: boolean;
  practicalOutcome: string;
  frictionAdvice: string;
}

export const EVENT_SCANNER_DOMAINS: DomainSpec[] = [
  {
    id: 'career',
    label: 'Career & Authority',
    shortLabel: 'Career',
    primaryCusp: 10,
    secondaryCusp: 6,
    supportiveHouses: [2, 6, 10, 11],
    counterHouses: [5, 8, 12],
    jaiminiKaraka: 'AmK',
    jaiminiArudhaCodes: ['A10', 'AL'],
    bnnKarakas: ['Saturn', 'Sun', 'Jupiter'],
    checkFertility: false,
    practicalOutcome: 'role elevation, leadership visibility, promotions, or major professional commitments',
    frictionAdvice: 'confirm written scope and avoid impulsive resignation or over-promising under pressure',
  },
  {
    id: 'wealth',
    label: 'Wealth & Finance',
    shortLabel: 'Wealth',
    primaryCusp: 2,
    secondaryCusp: 11,
    supportiveHouses: [2, 6, 10, 11],
    counterHouses: [5, 8, 12],
    jaiminiKaraka: 'AK',
    jaiminiArudhaCodes: ['A11', 'AL'],
    bnnKarakas: ['Jupiter', 'Venus', 'Mercury'],
    checkFertility: false,
    practicalOutcome: 'income growth, capital inflow, asset accumulation, or strong financial closures',
    frictionAdvice: 'cap speculative exposure and verify tax, fee, or liquidity buffers before locking capital',
  },
  {
    id: 'marriage',
    label: 'Marriage & Partnerships',
    shortLabel: 'Marriage',
    primaryCusp: 7,
    secondaryCusp: 2,
    supportiveHouses: [2, 7, 11],
    counterHouses: [1, 6, 10],
    jaiminiKaraka: 'DK',
    jaiminiArudhaCodes: ['UL', 'A7'],
    bnnKarakas: ['Venus', 'Jupiter', 'Mars'],
    checkFertility: false,
    practicalOutcome: 'marriage milestones, committed alliances, or high-trust partnership agreements',
    frictionAdvice: 'prioritize calm expectations and clear contractual/emotional alignment before finalizing terms',
  },
  {
    id: 'property',
    label: 'Property & Vehicles',
    shortLabel: 'Property',
    primaryCusp: 4,
    secondaryCusp: 11,
    supportiveHouses: [4, 11, 12],
    counterHouses: [3, 5, 8],
    jaiminiKaraka: 'MK',
    jaiminiArudhaCodes: ['A4', 'AL'],
    bnnKarakas: ['Mars', 'Venus', 'Saturn'],
    checkFertility: true,
    practicalOutcome: 'real estate acquisition, home upgrades, lease closure, or vehicle purchases',
    frictionAdvice: 'double-check title documentation, inspection reports, and financing contingencies',
  },
  {
    id: 'children',
    label: 'Children & Creativity',
    shortLabel: 'Children',
    primaryCusp: 5,
    secondaryCusp: 2,
    supportiveHouses: [2, 5, 11],
    counterHouses: [1, 4, 10],
    jaiminiKaraka: 'PK',
    jaiminiArudhaCodes: ['A5', 'AL'],
    bnnKarakas: ['Jupiter', 'Sun', 'Moon'],
    checkFertility: true,
    practicalOutcome: 'children’s milestones, conception/family expansion, creative launches, or advisory recognition',
    frictionAdvice: 'allow patient timelines and steady support rather than forcing rushed milestones',
  },
  {
    id: 'travel',
    label: 'Foreign Travel & Relocation',
    shortLabel: 'Travel',
    primaryCusp: 12,
    secondaryCusp: 9,
    supportiveHouses: [3, 9, 12],
    counterHouses: [2, 4, 11],
    jaiminiKaraka: 'AK',
    jaiminiArudhaCodes: ['A9', 'AL'],
    bnnKarakas: ['Rahu', 'Saturn', 'Moon'],
    checkFertility: false,
    practicalOutcome: 'international travel, cross-border assignments, visas, or residential relocation',
    frictionAdvice: 'build schedule buffers for paperwork, visa timing, or itinerary adjustments',
  },
];

const CHANDRA_GOCHARA_FAVORABLE: Record<PlanetId, Set<number>> = {
  Sun: new Set([3, 6, 10, 11]),
  Moon: new Set([1, 3, 6, 7, 10, 11]),
  Mars: new Set([3, 6, 11]),
  Mercury: new Set([2, 4, 6, 8, 10, 11]),
  Jupiter: new Set([2, 5, 7, 9, 11]),
  Venus: new Set([1, 2, 3, 4, 5, 8, 9, 11, 12]),
  Saturn: new Set([3, 6, 11]),
  Rahu: new Set([3, 6, 11]),
  Ketu: new Set([3, 6, 11]),
};

const PLANET_DEBILITATION_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 6, // Libra
  Moon: 7, // Scorpio
  Mars: 3, // Cancer
  Mercury: 11, // Pisces
  Jupiter: 9, // Capricorn
  Venus: 5, // Virgo
  Saturn: 0, // Aries
};

const ACTIVE_DASHA_ROLES = new Set<string>(['MD', 'AD', 'PD']);
const HARD_MALEFIC_PLANETS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);
const SLOW_MOVING_GRAHAS = new Set<PlanetId>(['Saturn', 'Jupiter', 'Rahu', 'Ketu']);
const FAST_PRESSURE_PLANETS: PlanetId[] = ['Mars', 'Sun', 'Venus', 'Mercury'];

function isUnfavourableDashaLordTransit(
  hit: ParashariSensitiveTransitHit,
  domainId: EventScannerDomainId,
): boolean {
  if (!ACTIVE_DASHA_ROLES.has(hit.role)) return false;
  if (hit.category === 'Tara Bala') return false;
  if (hit.tone !== 'Watchful' && hit.delta >= 0) return false;
  // 108th Navamsha (12th D-9 Vyaya) supports foreign travel/relocation even while creating outlays elsewhere
  if (domainId === 'travel' && hit.label.includes('108th Navamsha')) return false;
  return true;
}

function isSevereDashaLordTransitHit(hit: ParashariSensitiveTransitHit): boolean {
  if (!ACTIVE_DASHA_ROLES.has(hit.role)) return false;
  if (hit.category === 'Tara Bala') return false;
  if (
    hit.label.includes('22nd Drekkana') ||
    hit.label.includes('64th Navamsha') ||
    hit.label.includes('88th Navamsha') ||
    hit.label.includes('55th Navamsha') ||
    hit.label.includes('108th Navamsha') ||
    hit.label.includes('Mrityu Bhaga') ||
    hit.label.includes('Gandanta') ||
    hit.label.includes('Avayogi') ||
    hit.label.includes('Debilitated')
  ) {
    return true;
  }
  return hit.delta <= -2.5;
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

function formatOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function isLonInBand(lon: number, startLon: number, endLon: number): boolean {
  const norm = normalizeDegrees(lon);
  const start = normalizeDegrees(startLon);
  const end = normalizeDegrees(endLon);
  if (end > start) return norm >= start && norm < end;
  return norm >= start || norm < end;
}

function getTransitBavBindus(
  natalChart: CalculationResult,
  planet: PlanetId,
  signIndex: number,
): number | null {
  if (planet === 'Rahu' || planet === 'Ketu') return null;
  return natalChart.phase2.ashtakavarga.bhinna?.[planet as SevenPlanetId]?.signs?.[signIndex] ?? null;
}

export interface SampleParashariSensitivityContext {
  baseDelta: number;
  hits: ParashariSensitiveTransitHit[];
  severeFrictionLabels: string[];
  domainModifiers: Partial<Record<EventScannerDomainId, { delta: number; notes: string[] }>>;
}

/**
 * Evaluates active Vimshottari MD/AD/PD lords' AND general planetary transits across:
 * 1. Special Drekkanas (22nd Khara + Sarpa, Ayudha, Nigada, Pakshi)
 * 2. Special Navamshas (55th, 64th, 73rd Bhagyodaya, 88th Vainashika, 108th Karmic Closure,
 *    plus Pushkara Navamsha & Vargottama)
 * 3. Other Sensitive Points (Pushkara Bhaga, Mrityu Bhaga, Gandanta, Yogi/Avayogi, Bhrigu Bindu, Tara Bala)
 * 4. Special Nakshatras from Natal Moon (10th Karma, 16th Sanghatika, 18th Samudayika,
 *    22nd Vainashika, 25th Manasa, 27th Abhisheka with Ashtakavarga BAV cushioning)
 *
 * Precomputed once per date sample and reused across all 6 life domains.
 */
export function evaluateSampleParashariSensitivity(params: {
  natalChart: CalculationResult;
  sp: TaraAndSensitivePointsResult;
  sample: EventScannerTransitSample;
  mdPlanet: PlanetId | null;
  adPlanet: PlanetId | null;
  pdPlanet: PlanetId | null;
}): SampleParashariSensitivityContext {
  const { natalChart, sp, sample, mdPlanet, adPlanet, pdPlanet } = params;
  const hits: ParashariSensitiveTransitHit[] = [];
  const severeFrictionLabels: string[] = [];
  const domainModifiers: Partial<Record<EventScannerDomainId, { delta: number; notes: string[] }>> = {};

  const addDomainMod = (domainId: EventScannerDomainId, delta: number, note: string) => {
    const existing = domainModifiers[domainId] ?? { delta: 0, notes: [] };
    existing.delta += delta;
    if (note && !existing.notes.includes(note)) existing.notes.push(note);
    domainModifiers[domainId] = existing;
  };

  if (!mdPlanet) {
    return { baseDelta: 0, hits, severeFrictionLabels, domainModifiers };
  }

  const allPlanetIds: PlanetId[] = [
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

  const transitPlanets = allPlanetIds.map((id) => ({
    id,
    longitude: sample.planets[id].lon,
    isRetrograde: sample.planets[id].speedLon < 0,
  }));

  const sensEval = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet,
    adPlanet,
    pdPlanet,
    natalPlanets: natalChart.planets,
    ashtakavarga: natalChart.phase2.ashtakavarga,
    transitPlanets,
    transitDateIso: sample.dateIso,
  });

  const activeDashaRoles: Array<{ role: 'MD' | 'AD' | 'PD'; mult: number; planet: PlanetId }> = [
    { role: 'MD', mult: 1.0, planet: mdPlanet },
  ];
  if (adPlanet && adPlanet !== mdPlanet) {
    activeDashaRoles.push({ role: 'AD', mult: 0.72, planet: adPlanet });
  }
  if (pdPlanet && pdPlanet !== mdPlanet && pdPlanet !== adPlanet) {
    activeDashaRoles.push({ role: 'PD', mult: 0.48, planet: pdPlanet });
  }
  const activeDashaSet = new Set<PlanetId>(activeDashaRoles.map((r) => r.planet));
  const roleShort = (dashaRole: string): string =>
    dashaRole === 'Mahadasha'
      ? 'MD'
      : dashaRole === 'Antardasha'
        ? 'AD'
        : dashaRole === 'Pratyantardasha'
          ? 'PD'
          : dashaRole === 'Slow-Mover Transit'
            ? 'Slow Transit'
            : 'Transit';
  const roleMult = (dashaRole: string): number =>
    dashaRole === 'Mahadasha'
      ? 1.0
      : dashaRole === 'Antardasha'
        ? 0.72
        : dashaRole === 'Pratyantardasha'
          ? 0.48
          : 0.55;

  let baseDelta = 0;

  // ---------------------------------------------------------------------------
  // 1. NAVATARA (TARA BALA) OF ACTIVE MD / AD / PD LORDS
  // ---------------------------------------------------------------------------
  if (sensEval.mdTaraNature === 'Auspicious') {
    baseDelta += 2.5;
    hits.push({
      category: 'Tara Bala',
      planet: mdPlanet,
      role: 'MD',
      label: `${sensEval.mdTaraName} Tara`,
      tone: 'Supportive',
      delta: 2.5,
      note: `MD ${mdPlanet} runs in auspicious ${sensEval.mdTaraName} Tara.`,
    });
  } else if (sensEval.mdTaraNature === 'Watchful') {
    baseDelta -= 2.5;
    hits.push({
      category: 'Tara Bala',
      planet: mdPlanet,
      role: 'MD',
      label: `${sensEval.mdTaraName} Tara`,
      tone: 'Watchful',
      delta: -2.5,
      note: `MD ${mdPlanet} runs in watchful ${sensEval.mdTaraName} Tara.`,
    });
  }
  if (adPlanet && sensEval.adTaraName) {
    if (sensEval.adTaraNature === 'Auspicious') {
      baseDelta += 1.5;
      hits.push({
        category: 'Tara Bala',
        planet: adPlanet,
        role: 'AD',
        label: `${sensEval.adTaraName} Tara`,
        tone: 'Supportive',
        delta: 1.5,
        note: `AD ${adPlanet} activates auspicious ${sensEval.adTaraName} Tara.`,
      });
    } else if (sensEval.adTaraNature === 'Watchful') {
      baseDelta -= 1.5;
      hits.push({
        category: 'Tara Bala',
        planet: adPlanet,
        role: 'AD',
        label: `${sensEval.adTaraName} Tara`,
        tone: 'Watchful',
        delta: -1.5,
        note: `AD ${adPlanet} activates watchful ${sensEval.adTaraName} Tara.`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. ACTIVE DASHA-LORD TRANSITS THROUGH 22ND DREKKANA & 55TH/64TH/73RD/88TH/108TH NAVAMSHAS
  // ---------------------------------------------------------------------------
  const seenZoneHits = new Set<string>();
  for (const h of sensEval.dashaLordActiveHits) {
    const key = `${h.planet}:${h.zoneId}:${h.referenceBasis}`;
    if (seenZoneHits.has(key)) continue;
    seenZoneHits.add(key);

    const mult = roleMult(h.dashaRole);
    const rTag = roleShort(h.dashaRole);
    const bavFilter = h.pressurePointMeta?.ashtakavargaFilter;
    const isCushioned = bavFilter === 'Cushioned / Maximized (4+ BAV)';
    const isSharpened = bavFilter === 'Sharpened Friction (0–2 BAV)';
    let delta = 0;
    let tone: ParashariSensitiveTransitHit['tone'] = 'Watchful';
    const category: ParashariSensitiveTransitHit['category'] =
      h.zoneId === 'drekkana_22' ? 'Special Drekkana' : 'Special Navamsha';

    if (h.zoneId === 'drekkana_22' || h.zoneId === 'navamsha_64') {
      delta = -(7.0 * mult) - (h.isAlsoNatalLordOfZone ? 1.5 : 0) - (h.isRetrograde && h.planet !== 'Rahu' && h.planet !== 'Ketu' ? 1.0 : 0);
      tone = 'Watchful';
      severeFrictionLabels.push(`${rTag} ${h.planet} in ${h.zoneName} (${h.referenceBasis})`);
    } else if (h.zoneId === 'navamsha_73') {
      const disruptive = h.severity === 'Disruptive Bhagyodaya';
      delta = disruptive ? 2.5 * mult : 7.0 * mult;
      if (!disruptive && h.bhagyodayaMeta?.ashtakavargaSupport === 'Amplified (Strong BAV & SAV)') {
        delta += 1.5;
      }
      tone = disruptive ? 'Turning Point' : 'Supportive';
    } else if (h.zoneId === 'navamsha_55') {
      if (h.planet === 'Jupiter' || h.planet === 'Venus') {
        delta = 5.0 * mult + (isCushioned ? 1.5 : 0);
        tone = 'Supportive';
        addDomainMod('marriage', 2.5, `${rTag} ${h.planet} in 55th Navamsha boosts partnerships`);
      } else if (HARD_MALEFIC_PLANETS.has(h.planet)) {
        delta = -(5.0 * mult) + (isCushioned ? 2.0 : 0) - (isSharpened ? 1.5 : 0);
        delta = Math.min(-1.0, delta);
        tone = 'Watchful';
        severeFrictionLabels.push(`${rTag} ${h.planet} in 55th Navamsha (${h.referenceBasis})`);
        addDomainMod('marriage', -2.0, `${rTag} ${h.planet} tests 55th Navamsha alliance axis`);
      } else {
        delta = 1.0 * mult;
        tone = 'Turning Point';
      }
    } else if (h.zoneId === 'navamsha_88') {
      if (h.planet === 'Jupiter') {
        delta = -(isSharpened ? 2.0 : 1.0);
        tone = 'Turning Point';
      } else {
        delta =
          -(6.5 * mult) -
          (h.referenceBasis === 'Moon' ? 1.0 : 0) +
          (isCushioned ? 2.5 : 0) -
          (isSharpened ? 1.5 : 0);
        delta = Math.min(-1.5, delta);
        tone = 'Watchful';
        severeFrictionLabels.push(`${rTag} ${h.planet} in 88th Navamsha (${h.referenceBasis})`);
      }
    } else if (h.zoneId === 'navamsha_108') {
      if (h.planet === 'Jupiter') {
        delta = 2.5 * mult + (isCushioned ? 1.0 : 0);
        tone = 'Supportive';
        addDomainMod('travel', 2.5, `${rTag} Jupiter in 108th Navamsha opens foreign/retreat path`);
      } else {
        delta = -(4.5 * mult) + (isCushioned ? 2.0 : 0) - (isSharpened ? 1.5 : 0);
        delta = Math.min(-1.0, delta);
        tone = 'Watchful';
        if (HARD_MALEFIC_PLANETS.has(h.planet)) {
          severeFrictionLabels.push(`${rTag} ${h.planet} in 108th Navamsha (${h.referenceBasis})`);
        }
        // 108th Navamsha = 12th D-9 Vyaya: supports foreign travel/relocation even while creating outlays elsewhere
        addDomainMod('travel', 5.0, `${rTag} ${h.planet} in 108th Navamsha activates foreign/12th D-9 movement`);
      }
    }

    delta = Number(delta.toFixed(1));
    baseDelta += delta;
    hits.push({
      category,
      planet: h.planet,
      role: rTag,
      label: `${h.zoneName} (${h.referenceBasis})`,
      tone,
      delta,
      note: h.headline,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. NON-DASHA-LORD PLANETARY TRANSITS THROUGH 55TH, 88TH, 108TH (AND SLOW 22ND/64TH/73RD)
  // ---------------------------------------------------------------------------
  // 3a. Slow movers (Saturn, Jupiter, Rahu, Ketu) crossing 55th, 88th, or 108th Navamsha
  for (const h of sensEval.backgroundSlowMoverHits ?? []) {
    const key = `${h.planet}:${h.zoneId}:${h.referenceBasis}`;
    if (seenZoneHits.has(key)) continue;
    seenZoneHits.add(key);

    const isSynced = Boolean(h.pressurePointMeta?.dashaSynchronized);
    const bavFilter = h.pressurePointMeta?.ashtakavargaFilter;
    const isCushioned = bavFilter === 'Cushioned / Maximized (4+ BAV)';
    const isSharpened = bavFilter === 'Sharpened Friction (0–2 BAV)';
    const syncMult = isSynced ? 1.25 : 0.9;

    let delta = 0;
    let tone: ParashariSensitiveTransitHit['tone'] = 'Watchful';
    if (h.zoneId === 'navamsha_55') {
      if (h.planet === 'Jupiter') {
        delta = 3.5 * syncMult + (isCushioned ? 1.0 : 0);
        tone = 'Supportive';
        addDomainMod('marriage', 2.0, `Transiting Jupiter in 55th Navamsha supports partnerships`);
      } else {
        delta = -(3.5 * syncMult) + (isCushioned ? 1.5 : 0) - (isSharpened ? 1.0 : 0);
        delta = Math.min(-1.0, delta);
        tone = 'Watchful';
        if (isSynced || isSharpened) {
          severeFrictionLabels.push(`${h.planet} in 55th Navamsha (${h.referenceBasis})`);
        }
        addDomainMod('marriage', -1.5, `${h.planet} in 55th Navamsha pressures partnership axis`);
      }
    } else if (h.zoneId === 'navamsha_88') {
      if (h.planet === 'Jupiter') {
        delta = -1.0;
        tone = 'Turning Point';
      } else {
        delta =
          -(4.5 * syncMult) -
          (h.referenceBasis === 'Moon' ? 0.5 : 0) +
          (isCushioned ? 2.0 : 0) -
          (isSharpened ? 1.5 : 0);
        delta = Math.min(-1.5, delta);
        tone = 'Watchful';
        severeFrictionLabels.push(`${h.planet} in 88th Navamsha (${h.referenceBasis})`);
      }
    } else if (h.zoneId === 'navamsha_108') {
      if (h.planet === 'Jupiter') {
        delta = 2.0 * syncMult;
        tone = 'Supportive';
        addDomainMod('travel', 2.0, `Jupiter in 108th Navamsha supports foreign/closure shift`);
      } else {
        delta = -(3.5 * syncMult) + (isCushioned ? 1.5 : 0) - (isSharpened ? 1.0 : 0);
        delta = Math.min(-1.0, delta);
        tone = 'Watchful';
        if (isSynced || isSharpened) {
          severeFrictionLabels.push(`${h.planet} in 108th Navamsha (${h.referenceBasis})`);
        }
        addDomainMod('travel', 4.0, `${h.planet} in 108th Navamsha triggers foreign/relocation push`);
      }
    }

    delta = Number(delta.toFixed(1));
    baseDelta += delta;
    hits.push({
      category: 'Special Navamsha',
      planet: h.planet,
      role: isSynced ? 'Synced Slow' : 'Slow Transit',
      label: `${h.zoneName} (${h.referenceBasis})`,
      tone,
      delta,
      note: h.headline,
    });
  }

  // 3b. Fast-moving planets (Mars, Sun, Venus, Mercury) crossing 55th, 88th, or 108th Navamsha
  const pressureNavZones: SensitiveDivisionalPoint[] = [
    sp.navamsha55FromLagna,
    sp.navamsha55FromMoon,
    sp.navamsha88FromLagna,
    sp.navamsha88FromMoon,
    sp.navamsha108FromLagna,
    sp.navamsha108FromMoon,
  ];
  for (const pid of FAST_PRESSURE_PLANETS) {
    if (activeDashaSet.has(pid)) continue;
    const tp = sample.planets[pid];
    const bav = getTransitBavBindus(natalChart, pid, tp.signIndex);
    const cushioned = bav !== null && bav >= 4;
    for (const z of pressureNavZones) {
      if (!isLonInBand(tp.lon, z.bandStartLon, z.bandEndLon)) continue;
      const key = `${pid}:${z.id}:${z.referenceBasis}`;
      if (seenZoneHits.has(key)) continue;
      seenZoneHits.add(key);

      let delta = 0;
      let tone: ParashariSensitiveTransitHit['tone'] = 'Turning Point';
      if (z.id === 'navamsha_55') {
        if (pid === 'Venus') {
          delta = cushioned ? 2.5 : 1.5;
          tone = 'Supportive';
          addDomainMod('marriage', 1.5, `Transiting Venus in 55th Navamsha aids harmony`);
        } else if (pid === 'Mars' || pid === 'Sun') {
          delta = cushioned ? -1.0 : -2.0;
          tone = 'Watchful';
        }
      } else if (z.id === 'navamsha_88') {
        delta = pid === 'Mars' || pid === 'Sun' ? (cushioned ? -1.5 : -2.5) : cushioned ? -0.5 : -1.0;
        tone = 'Watchful';
      } else if (z.id === 'navamsha_108') {
        delta = pid === 'Mars' || pid === 'Sun' ? (cushioned ? -1.0 : -2.0) : -0.5;
        tone = 'Watchful';
        addDomainMod('travel', 2.0, `${pid} crosses 108th Navamsha (12th D-9 travel trigger)`);
      }

      if (delta !== 0) {
        delta = Number(delta.toFixed(1));
        baseDelta += delta;
        hits.push({
          category: 'Special Navamsha',
          planet: pid,
          role: 'Transit',
          label: `${z.name.split(' (')[0]} (${z.referenceBasis})`,
          tone,
          delta,
          note: `Transiting ${pid} crosses ${z.name} (${z.referenceBasis}).`,
        });
      }
    }
  }

  // 3c. Slow movers (Saturn, Rahu, Ketu, Jupiter, Mars) crossing 22nd Drekkana, 64th, or 73rd Navamsha
  const coreSlowZones: SensitiveDivisionalPoint[] = [
    sp.drekkana22FromLagna,
    sp.drekkana22FromMoon,
    sp.navamsha64FromMoon,
    sp.navamsha64FromLagna,
    sp.navamsha73FromLagna,
    sp.navamsha73FromMoon,
  ];
  for (const pid of ['Saturn', 'Jupiter', 'Rahu', 'Ketu', 'Mars'] as PlanetId[]) {
    if (activeDashaSet.has(pid)) continue;
    const tp = sample.planets[pid];
    const bav = getTransitBavBindus(natalChart, pid, tp.signIndex);
    const cushioned = bav !== null && bav >= 4;
    for (const z of coreSlowZones) {
      if (!isLonInBand(tp.lon, z.bandStartLon, z.bandEndLon)) continue;
      const key = `${pid}:${z.id}:${z.referenceBasis}`;
      if (seenZoneHits.has(key)) continue;
      seenZoneHits.add(key);

      if (z.id === 'navamsha_73' && pid === 'Jupiter') {
        const delta = cushioned ? 4.0 : 3.0;
        baseDelta += delta;
        hits.push({
          category: 'Special Navamsha',
          planet: pid,
          role: 'Slow Transit',
          label: `73rd Navamsha (${z.referenceBasis})`,
          tone: 'Supportive',
          delta,
          note: `Transiting Jupiter activates 73rd Bhagyodaya Navamsha (${z.referenceBasis}).`,
        });
      } else if ((z.id === 'drekkana_22' || z.id === 'navamsha_64') && HARD_MALEFIC_PLANETS.has(pid)) {
        const isSlow = SLOW_MOVING_GRAHAS.has(pid);
        const delta = isSlow ? (cushioned ? -2.0 : -3.5) : cushioned ? -1.0 : -2.0;
        baseDelta += delta;
        if (isSlow && !cushioned) {
          severeFrictionLabels.push(`${pid} in ${z.name.split(' (')[0]} (${z.referenceBasis})`);
        }
        hits.push({
          category: z.id === 'drekkana_22' ? 'Special Drekkana' : 'Special Navamsha',
          planet: pid,
          role: isSlow ? 'Slow Transit' : 'Transit',
          label: `${z.name.split(' (')[0]} (${z.referenceBasis})`,
          tone: 'Watchful',
          delta,
          note: `Transiting ${pid} crosses ${z.name} (${z.referenceBasis}).`,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. ACTIVE DASHA-LORD TRANSITS THROUGH SPECIAL DREKKANAS (SARPA/AYUDHA/NIGADA/PAKSHI)
  //    + PUSHKARA NAVAMSHA & VARGOTTAMA NAVAMSHA
  // ---------------------------------------------------------------------------
  for (const { role, mult, planet } of activeDashaRoles) {
    const tp = sample.planets[planet];
    const bav = getTransitBavBindus(natalChart, planet, tp.signIndex);
    const sav = natalChart.phase2.ashtakavarga.sarva.signs[tp.signIndex] ?? 28;
    const cushioned = bav !== null ? bav >= 4 : sav >= 28;

    // 4a. Special Drekkanas (Brihat Jataka Ch. 27)
    const drek = getSpecialDrekkanaCategories(tp.lon);
    for (const cat of drek.categories) {
      if (cat === 'Pakshi') {
        addDomainMod('travel', Number((3.0 * mult).toFixed(1)), `${role} ${planet} transits Pakshi (Winged) Drekkana`);
        hits.push({
          category: 'Special Drekkana',
          planet,
          role,
          label: `Pakshi Drekkana (${tp.signName} D-${drek.decanate})`,
          tone: 'Turning Point',
          delta: 0,
          note: `${role} ${planet} transits Pakshi (Winged) Drekkana — favors mobility & travel.`,
        });
      } else {
        const rawPen = -(2.8 * mult);
        const delta = Number((cushioned ? rawPen * 0.6 : rawPen).toFixed(1));
        baseDelta += delta;
        hits.push({
          category: 'Special Drekkana',
          planet,
          role,
          label: `${cat} Drekkana (${tp.signName} D-${drek.decanate})`,
          tone: 'Watchful',
          delta,
          note: `${role} ${planet} transits ${cat} Drekkana (${cushioned ? 'BAV-cushioned' : 'friction-prone'}).`,
        });
      }
    }

    // 4b. Pushkara Navamsha (24 nourishing padas)
    const pn = isPushkaraNavamsha(tp.lon);
    if (pn.active) {
      const delta = Number((3.5 * mult).toFixed(1));
      baseDelta += delta;
      hits.push({
        category: 'Special Navamsha',
        planet,
        role,
        label: `Pushkara Navamsha (D-9 ${pn.navamshaSignName})`,
        tone: 'Supportive',
        delta,
        note: `${role} ${planet} transits Pushkara Navamsha (${tp.signName} P${pn.padaInSign} → D-9 ${pn.navamshaSignName}).`,
      });
    }

    // 4c. Vargottama Navamsha
    const vg = isVargottama(tp.lon);
    if (vg.active) {
      const delta = Number((2.5 * mult).toFixed(1));
      baseDelta += delta;
      hits.push({
        category: 'Special Navamsha',
        planet,
        role,
        label: `Vargottama (${tp.signName} D-1/D-9)`,
        tone: 'Supportive',
        delta,
        note: `${role} ${planet} transits Vargottama (${tp.signName} P${vg.padaInSign}), strengthening stability.`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 5. OTHER SENSITIVE POINTS & SPECIAL NAKSHATRAS (FROM CANONICAL ZODIAC SPECIAL POINTS)
  // ---------------------------------------------------------------------------
  for (const sig of sensEval.specialPointSignals ?? []) {
    const isDashaLord = activeDashaSet.has(sig.planet);
    const rTag =
      sig.planet === mdPlanet
        ? 'MD'
        : sig.planet === adPlanet
          ? 'AD'
          : sig.planet === pdPlanet
            ? 'PD'
            : SLOW_MOVING_GRAHAS.has(sig.planet)
              ? 'Slow Transit'
              : 'Transit';
    const mult =
      rTag === 'MD' ? 1.0 : rTag === 'AD' ? 0.72 : rTag === 'PD' ? 0.48 : 0.55;

    if (sig.category === 'Fixed Segment (Transit)') {
      if (sig.id.startsWith('tr-pb-')) {
        const delta = Number((isDashaLord ? 4.0 * mult : 1.5).toFixed(1));
        baseDelta += delta;
        hits.push({
          category: 'Sensitive Point',
          planet: sig.planet,
          role: rTag,
          label: sig.label.replace('Transit ', ''),
          tone: 'Supportive',
          delta,
          note: sig.headline,
        });
      } else if (sig.id.startsWith('tr-mb-')) {
        const delta = Number((isDashaLord ? -5.5 * mult : -2.5).toFixed(1));
        baseDelta += delta;
        severeFrictionLabels.push(`${rTag} ${sig.planet} in Mrityu Bhaga`);
        hits.push({
          category: 'Sensitive Point',
          planet: sig.planet,
          role: rTag,
          label: sig.label.replace('Transit ', ''),
          tone: 'Watchful',
          delta,
          note: sig.headline,
        });
      } else if (sig.id.startsWith('tr-gd-')) {
        const delta = Number((isDashaLord ? -3.5 * mult : -1.5).toFixed(1));
        baseDelta += delta;
        if (isDashaLord) severeFrictionLabels.push(`${rTag} ${sig.planet} in Gandanta`);
        hits.push({
          category: 'Sensitive Point',
          planet: sig.planet,
          role: rTag,
          label: sig.label.replace('Transit ', ''),
          tone: 'Watchful',
          delta,
          note: sig.headline,
        });
      }
    } else if (sig.category === 'Yogi / Avayogi' && sig.id.startsWith('tr-')) {
      const isYogi = sig.id.startsWith('tr-yogi-');
      const delta = Number((isYogi ? (isDashaLord ? 3.2 * mult : 1.5) : isDashaLord ? -3.2 * mult : -1.5).toFixed(1));
      baseDelta += delta;
      if (!isYogi && isDashaLord) {
        severeFrictionLabels.push(`${rTag} ${sig.planet} over Avayogi Point`);
      }
      hits.push({
        category: 'Sensitive Point',
        planet: sig.planet,
        role: rTag,
        label: isYogi ? 'Yogi Point Transit' : 'Avayogi Point Transit',
        tone: isYogi ? 'Supportive' : 'Watchful',
        delta,
        note: sig.headline,
      });
    } else if (sig.category === 'Bhrigu Bindu Transit' && (sig.planet === 'Jupiter' || isDashaLord)) {
      const delta = Number((sig.planet === 'Jupiter' ? 2.5 : 1.5 * mult).toFixed(1));
      baseDelta += delta;
      hits.push({
        category: 'Sensitive Point',
        planet: sig.planet,
        role: rTag,
        label: 'Bhrigu Bindu Transit',
        tone: sig.tone,
        delta,
        note: sig.headline,
      });
    } else if (sig.category === 'Special Nakshatra Transit' && sig.specialNakshatraMeta) {
      const meta = sig.specialNakshatraMeta;
      const isSlow = SLOW_MOVING_GRAHAS.has(sig.planet);
      if (!isDashaLord && !isSlow) continue; // Keep fast non-dasha star noise out of multi-year Parashari baseline

      const scale = isDashaLord ? 1.2 : 0.65;
      const delta = Number((sig.scoreDelta * scale).toFixed(1));
      baseDelta += delta;

      if (meta.countFromMoon === 10 && delta > 0) {
        addDomainMod('career', 1.5, `${rTag} ${sig.planet} in 10th Karma Nakshatra`);
      } else if (meta.countFromMoon === 27 && delta > 0) {
        addDomainMod('career', 2.0, `${rTag} ${sig.planet} in 27th Abhisheka (Coronation)`);
        addDomainMod('wealth', 1.5, `${rTag} ${sig.planet} in 27th Abhisheka`);
      } else if (meta.countFromMoon === 18 && delta > 0) {
        addDomainMod('wealth', 1.5, `${rTag} ${sig.planet} in 18th Samudayika (Collective Gains)`);
      } else if (meta.countFromMoon === 16) {
        addDomainMod(
          'marriage',
          delta < 0 ? -1.5 : 1.5,
          `${rTag} ${sig.planet} in 16th Sanghatika (${delta < 0 ? 'alliance tension' : 'alliance healing'})`,
        );
      }

      const ord = formatOrdinal(meta.countFromMoon);
      const starShortName = sig.label.split(' — ')[1]?.split(' ·')[0] ?? 'Special Star';
      if ((meta.countFromMoon === 22 || meta.countFromMoon === 16 || meta.countFromMoon === 25) && delta <= -2.5) {
        severeFrictionLabels.push(`${rTag} ${sig.planet} in ${ord} ${starShortName}`);
      }

      hits.push({
        category: 'Special Nakshatra',
        planet: sig.planet,
        role: rTag,
        label: `${ord} ${starShortName} (${meta.nakshatraName})`.trim(),
        tone: sig.tone,
        delta,
        note: `${sig.headline} [${meta.ashtakavargaVerdict}]`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 6. ACTIVE DASHA-LORD UNFAVOURABLE GOCHARA & BAV CHECKS
  //    (Debilitated Sign Transit, Low Bhinnashtakavarga 0–2/8, & Unfavourable 6/8/12 from Moon)
  // ---------------------------------------------------------------------------
  const natalMoonSignIdx =
    natalChart.planets.find((p) => p.id === 'Moon')?.signIndex ?? natalChart.ascendant.signIndex;

  for (const { role, mult, planet } of activeDashaRoles) {
    const tp = sample.planets[planet];
    const bav = getTransitBavBindus(natalChart, planet, tp.signIndex);
    const cushioned = bav !== null && bav >= 4;

    // 6a. Debilitated Transit Sign (Neecha Gochara)
    if (PLANET_DEBILITATION_SIGN[planet] === tp.signIndex) {
      const delta = Number((-(3.2 * mult)).toFixed(1));
      baseDelta += delta;
      severeFrictionLabels.push(`${role} ${planet} debilitated in ${tp.signName}`);
      hits.push({
        category: 'Gochara / BAV',
        planet,
        role,
        label: `Debilitated in ${tp.signName}`,
        tone: 'Watchful',
        delta,
        note: `${role} ${planet} transits its debilitation sign ${tp.signName}, weakening delivery.`,
      });
    }

    // 6b. Low Bhinnashtakavarga Bindu Transit (0–2 / 8)
    if (bav !== null && bav <= 2) {
      const rawPen = bav <= 1 ? -3.4 : -2.2;
      const delta = Number((rawPen * mult).toFixed(1));
      baseDelta += delta;
      if (bav <= 1 || role === 'MD') {
        severeFrictionLabels.push(`${role} ${planet} in low-BAV ${tp.signName} (${bav}/8)`);
      }
      hits.push({
        category: 'Gochara / BAV',
        planet,
        role,
        label: `Low BAV ${bav}/8 (${tp.signName})`,
        tone: 'Watchful',
        delta,
        note: `${role} ${planet} transits ${tp.signName} with only ${bav}/8 Bhinnashtakavarga bindus.`,
      });
    }

    // 6c. Unfavourable Chandra Gochara (Dusthana 6th/8th/12th from Natal Moon when NOT favorable)
    const hFromMoon = getWholeSignHouse(tp.signIndex, natalMoonSignIdx);
    const isDusthana = hFromMoon === 6 || hFromMoon === 8 || hFromMoon === 12;
    const isFavorableGochara = CHANDRA_GOCHARA_FAVORABLE[planet].has(hFromMoon);
    if (isDusthana && !isFavorableGochara) {
      const rawPen = hFromMoon === 8 ? -3.0 : -2.0;
      const delta = Number((rawPen * mult * (cushioned ? 0.55 : 1)).toFixed(1));
      baseDelta += delta;
      if (hFromMoon === 8 && !cushioned && (role === 'MD' || role === 'AD')) {
        severeFrictionLabels.push(`${role} ${planet} in H8 from Moon (${tp.signName})`);
      }
      hits.push({
        category: 'Gochara / BAV',
        planet,
        role,
        label: `H${hFromMoon} from Moon (${tp.signName})`,
        tone: 'Watchful',
        delta,
        note: `${role} ${planet} transits unfavourable ${hFromMoon}th house from Natal Moon in ${tp.signName}${cushioned ? ' (BAV-cushioned)' : ''}.`,
      });
    }
  }

  // Sort highest absolute impact first for clean compact rendering
  hits.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return {
    baseDelta,
    hits,
    severeFrictionLabels: Array.from(new Set(severeFrictionLabels)),
    domainModifiers,
  };
}

function formatMonthDayShort(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[(m || 1) - 1] ?? 'Jan'} ${d || 1}`;
}

function formatDateRangeShort(startIso: string, endIso: string): string {
  const fmt = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[(m || 1) - 1] ?? 'Jan'} ${d || 1}, ${y}`;
  };
  if (startIso === endIso) return fmt(startIso);
  return `${fmt(startIso)} – ${fmt(endIso)}`;
}

function parseIsoUtcParts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return { y: y || 2000, m: m || 1, d: d || 1 };
}

function addDaysIsoUtc(iso: string, deltaDays: number): string {
  const { y, m, d } = parseIsoUtcParts(iso);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function addMonthsClampedUtc(baseY: number, baseM: number, baseD: number, addM: number): number {
  const targetMonthIdx = baseM - 1 + addM;
  const ty = baseY + Math.floor(targetMonthIdx / 12);
  const tm0 = ((targetMonthIdx % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(ty, tm0 + 1, 0)).getUTCDate();
  return Date.UTC(ty, tm0, Math.min(baseD, maxDay));
}

/**
 * Computes the exact inclusive calendar duration between startIso and endIso
 * using pure UTC calendar math (no step-size padding and no DST drift).
 */
export function formatExactDurationLabel(startIso: string, endIso: string): string {
  const s = parseIsoUtcParts(startIso);
  const e = parseIsoUtcParts(endIso);
  const startMs = Date.UTC(s.y, s.m - 1, s.d);
  const endMs = Date.UTC(e.y, e.m - 1, e.d);
  if (endMs < startMs) return '1 day';

  const totalDays = Math.round((endMs - startMs) / 86400000) + 1;
  if (totalDays < 30) {
    return totalDays === 1 ? '1 day' : `${totalDays} days`;
  }

  const endExclusiveMs = Date.UTC(e.y, e.m - 1, e.d + 1);
  const endExclusive = new Date(endExclusiveMs);
  const ey = endExclusive.getUTCFullYear();
  const em = endExclusive.getUTCMonth() + 1;

  let totalMonths = (ey - s.y) * 12 + (em - s.m);
  let anchorMs = addMonthsClampedUtc(s.y, s.m, s.d, totalMonths);
  if (anchorMs > endExclusiveMs) {
    totalMonths -= 1;
    anchorMs = addMonthsClampedUtc(s.y, s.m, s.d, totalMonths);
  }
  const remDays = Math.round((endExclusiveMs - anchorMs) / 86400000);

  if (totalMonths <= 0) {
    return `${totalDays} days`;
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(years === 1 ? '1 yr' : `${years} yrs`);
  if (months > 0) {
    if (years === 0 && remDays === 0) {
      parts.push(months === 1 ? '1 month' : `${months} months`);
    } else {
      parts.push(months === 1 ? '1 mo' : `${months} mos`);
    }
  }
  if (remDays > 0 && years === 0) {
    parts.push(remDays === 1 ? '1 day' : `${remDays} days`);
  }
  return parts.join(' ');
}

function resolvePeriodChainOnDate(
  system: MultiDashaSystemResult | undefined,
  dateIso: string,
): {
  md: DashaPeriod | null;
  ad: DashaPeriod | null;
  pd: DashaPeriod | null;
  chainLabel: string;
} {
  if (!system) {
    return { md: null, ad: null, pd: null, chainLabel: '—' };
  }
  const md = findActiveSubPeriodOnDate(system.mahadashas, dateIso);
  const ad = md?.children ? findActiveSubPeriodOnDate(md.children, dateIso) : null;
  let pd: DashaPeriod | null = null;
  if (md && ad) {
    const pds = computeSubPratyantardashas(system, md, ad);
    pd = findActiveSubPeriodOnDate(pds, dateIso);
  }
  const parts = [md?.lord, ad?.lord, pd?.lord].filter(Boolean);
  return {
    md,
    ad,
    pd,
    chainLabel: parts.length > 0 ? parts.join(' → ') : '—',
  };
}

/**
 * Compute weighted 4-step KP match for a planet against supportive & counter houses.
 */
function scorePlanetKp4Step(
  profile: CanonicalKpPlanetProfile | undefined,
  supportive: Set<number>,
  counter: Set<number>,
): { posWeight: number; negWeight: number; matchedPos: number[]; matchedNeg: number[] } {
  if (!profile) return { posWeight: 0, negWeight: 0, matchedPos: [], matchedNeg: [] };
  const h = profile.fourStepHierarchy;
  // Classical 4-step rank weights with Tenant-Landlord empty-house adjustment from weightedHouses
  let posWeight = 0;
  let negWeight = 0;
  const posSet = new Set<number>();
  const negSet = new Set<number>();

  for (const wh of h.weightedHouses) {
    const w = wh.weight;
    if (supportive.has(wh.house)) {
      posWeight += w;
      posSet.add(wh.house);
    }
    if (counter.has(wh.house)) {
      negWeight += w * 0.85;
      negSet.add(wh.house);
    }
  }

  // Slight damping if defeated in Graha Yuddha or natal combust
  if (profile.isNatalWarDefeated) posWeight *= 0.85;

  return {
    posWeight,
    negWeight,
    matchedPos: Array.from(posSet).sort((a, b) => a - b),
    matchedNeg: Array.from(negSet).sort((a, b) => a - b),
  };
}

/**
 * Evaluate static Natal Promise for a domain (KP CSL + SSL + Sign Fertility + Bhava Bala + Ishta/Kashta Phala).
 */
function evaluateDomainNatalPromise(
  natalChart: CalculationResult,
  kpProfiles: Map<PlanetId, CanonicalKpPlanetProfile>,
  spec: DomainSpec,
): {
  promiseScore: number;
  verdict: EventDomainScanReport['natalPromiseVerdict'];
  note: string;
  cslSummary: string;
  cslPlanet: PlanetId;
  sslPlanet: PlanetId;
  natalCounterFriction: boolean;
  bhavaStrengthBand: 'Strong' | 'Moderate' | 'Weak';
  cslIsFruitfulSignificator: boolean;
  promisePassed: boolean;
} {
  const supportiveSet = new Set(spec.supportiveHouses);
  const counterSet = new Set(spec.counterHouses);
  const cusp = natalChart.phase3.kp.cusps.find((c) => c.house === spec.primaryCusp);
  const cslPlanet: PlanetId = cusp?.subLord ?? 'Jupiter';
  const sslPlanet: PlanetId = cusp?.subSubLord ?? cslPlanet;
  const cslProfile = kpProfiles.get(cslPlanet);
  const sslProfile = kpProfiles.get(sslPlanet);

  const cslScore = scorePlanetKp4Step(cslProfile, supportiveSet, counterSet);
  const sslScore = scorePlanetKp4Step(sslProfile, supportiveSet, counterSet);

  let raw = 46;
  raw += Math.min(32, cslScore.posWeight * 3.6);
  raw += Math.min(14, sslScore.posWeight * 1.8);
  raw -= Math.min(24, cslScore.negWeight * 2.5);
  raw -= Math.min(10, sslScore.negWeight * 1.1);

  // Bhava Bala (BPHS Ch. 27) + Primary House Lord Ishta/Kashta Phala gate
  const bhavaRow = natalChart.phase2.bhavaBala?.find((b) => b.house === spec.primaryCusp);
  const bhavaStrengthBand: 'Strong' | 'Moderate' | 'Weak' = bhavaRow?.strengthBand ?? 'Moderate';
  let bhavaTag = '';
  if (bhavaRow) {
    bhavaTag = ` · Bhava Bala ${bhavaRow.totalRupas.toFixed(1)}R (${bhavaRow.strengthBand})`;
    if (bhavaRow.strengthBand === 'Strong') raw += 6;
    else if (bhavaRow.strengthBand === 'Weak') raw -= 10;
    const lordShad = natalChart.phase2.shadbala.find((s) => s.planet === bhavaRow.lord);
    if (lordShad?.netIshtaKashta !== undefined) {
      if (lordShad.netIshtaKashta >= 8) raw += 4;
      else if (lordShad.netIshtaKashta <= -8) raw -= 5;
    }
  }

  // CSL fruitful sign & significator check
  const cslNatalPos = natalChart.planets.find((p) => p.id === cslPlanet);
  const cslSignNature = cslNatalPos ? evaluateKpSignNature(cslNatalPos.signIndex) : null;
  const targetHouseSig = natalChart.phase3.kp.houseSignificators.find(
    (hs) => hs.house === spec.primaryCusp,
  );
  const cslIsSig =
    Boolean(
      targetHouseSig &&
        (targetHouseSig.levelA.includes(cslPlanet) ||
          targetHouseSig.levelB.includes(cslPlanet) ||
          targetHouseSig.levelC.includes(cslPlanet) ||
          targetHouseSig.levelD.includes(cslPlanet)),
    ) || cslScore.posWeight >= 2;
  const cslIsFruitfulSignificator = cslIsSig && cslSignNature?.fertility === 'Fruitful';
  if (cslIsFruitfulSignificator) raw += 4;

  let fertilityTag = '';
  if (spec.checkFertility && cusp) {
    const signNature = evaluateKpSignNature(cusp.signIndex);
    if (signNature.fertility === 'Fruitful') {
      raw += 5;
      fertilityTag = ` · Fruitful cusp sign (${cusp.signName})`;
    } else if (signNature.fertility === 'Barren / Slow Yield') {
      raw -= 5;
      fertilityTag = ` · Barren cusp sign (${cusp.signName})`;
    }
  }

  const promiseScore = clampScore(raw);
  const natalCounterFriction =
    cslScore.matchedNeg.length > 0 && cslScore.negWeight >= cslScore.posWeight * 0.65;
  const promisePassed =
    promiseScore >= 44 && !(bhavaStrengthBand === 'Weak' && cslScore.posWeight < 1.5);

  const verdict: EventDomainScanReport['natalPromiseVerdict'] =
    promiseScore >= 66 && !natalCounterFriction && bhavaStrengthBand !== 'Weak'
      ? 'Strong Natal Promise'
      : promiseScore >= 48
        ? 'Moderate / Conditional'
        : 'Requires Effort / Mixed';

  const cslSummary = `H${spec.primaryCusp} CSL ${cslPlanet} (H${cslScore.matchedPos.join(',') || '—'}${
    cslScore.matchedNeg.length ? ` / counter H${cslScore.matchedNeg.join(',')}` : ''
  }) · SSL ${sslPlanet}${fertilityTag}${bhavaTag}`;

  const note =
    verdict === 'Strong Natal Promise'
      ? `Your natal ${spec.primaryCusp}th Cusp Sub-Lord (${cslPlanet}) with SSL ${sslPlanet}${bhavaRow ? ` and ${bhavaRow.strengthBand.toLowerCase()} H${spec.primaryCusp} Bhava Bala (${bhavaRow.totalRupas.toFixed(1)} Rupas)` : ''} cleanly connects supportive houses (${cslScore.matchedPos.map((h) => `H${h}`).join(', ') || `H${spec.primaryCusp}`}), so strong Dasha and transit convergence translates readily into real-world results.`
      : verdict === 'Moderate / Conditional'
        ? `Your ${spec.primaryCusp}th Cusp Sub-Lord (${cslPlanet}) promises results when timed cleanly, though ${
            bhavaStrengthBand === 'Weak'
              ? `lower H${spec.primaryCusp} Bhava Bala (${bhavaRow?.totalRupas.toFixed(1)} Rupas) moderates ceiling strength`
              : cslScore.matchedNeg.length > 0
                ? `counter-house links (H${cslScore.matchedNeg.join(', H')}) add negotiation steps`
                : `multi-system transit reinforcement is needed to move plans over the line`
          }.`
        : `Your ${spec.primaryCusp}th Cusp Sub-Lord (${cslPlanet}) and house strength carry mixed natal links, meaning the Natal Promise Gate caps speculative peaks until high-conviction Dasha activation arrives.`;

  return {
    promiseScore,
    verdict,
    note,
    cslSummary,
    cslPlanet,
    sslPlanet,
    natalCounterFriction,
    bhavaStrengthBand,
    cslIsFruitfulSignificator,
    promisePassed,
  };
}

/**
 * Evaluate all 4 classical systems on a single date sample for a given life domain.
 */
export const SCANNER_SCORE_CONFIG = {
  fallbackWeights: { parashari: 0.22, jaimini: 0.28, kp: 0.3, transit: 0.2 },
  consensusBonus: { all4: 10, three: 6, twoConfirmed: 4 },
  gateCaps: { promise: 50, activation: 59, sandhi: 66 },
  thresholds: { peak: 72, strong: 60, frictionBg: 54 },
  coreFrictionMinShare: 0.35,
} as const;

export function classifyEventVerdict(params: {
  systemsAgreeing: number;
  convergenceScore: number;
  frictionCount: number;
  hasSevereDashaTransit: boolean;
  natalPromisePassed: boolean;
  activationPassed: boolean;
  isSandhiOrChidra: boolean;
  kpStatus: EventSystemGateStatus;
  bphsStatus: EventSystemGateStatus;
}): EventWindowMasterVerdict {
  const {
    systemsAgreeing,
    convergenceScore,
    frictionCount,
    hasSevereDashaTransit,
    natalPromisePassed,
    activationPassed,
    isSandhiOrChidra,
    kpStatus,
    bphsStatus,
  } = params;
  const { peak, strong, frictionBg } = SCANNER_SCORE_CONFIG.thresholds;

  if (
    systemsAgreeing >= 3 &&
    convergenceScore >= peak &&
    frictionCount <= 1 &&
    !hasSevereDashaTransit &&
    !(frictionCount >= 1 && (kpStatus === 'Mixed / Friction' || bphsStatus === 'Mixed / Friction')) &&
    natalPromisePassed &&
    activationPassed &&
    !isSandhiOrChidra
  ) {
    return 'Peak Convergence';
  }
  if (
    isSandhiOrChidra ||
    (systemsAgreeing >= 2 &&
      convergenceScore >= strong &&
      (frictionCount >= 2 || hasSevereDashaTransit)) ||
    (convergenceScore >= strong &&
      (kpStatus === 'Mixed / Friction' || bphsStatus === 'Mixed / Friction') &&
      frictionCount >= 1)
  ) {
    return 'Conditional / Friction';
  }
  if (systemsAgreeing >= 2 && convergenceScore >= strong && natalPromisePassed) {
    return 'Strong Window';
  }
  if (convergenceScore >= frictionBg && frictionCount >= 1) {
    return 'Conditional / Friction';
  }
  return 'Background / Prep';
}

function evaluateSampleForDomain(params: {
  natalChart: CalculationResult;
  kpProfiles: Map<PlanetId, CanonicalKpPlanetProfile>;
  spec: DomainSpec;
  natalPromise: ReturnType<typeof evaluateDomainNatalPromise>;
  sample: EventScannerTransitSample;
  vim: ReturnType<typeof resolvePeriodChainOnDate>;
  chara: ReturnType<typeof resolvePeriodChainOnDate>;
  parashariSensitivity: SampleParashariSensitivityContext;
  bphsDashaAnalysis?: DashaBphsAnalysis | null;
  domainWeights?: { parashari: number; jaimini: number; kp: number; transit: number } | null;
  tithiPraveshaDelta?: number;
  birthDateIso?: string;
  divisionalArudhas?: DivisionalArudhaAndUlBundle | null;
}): {
  point: EventTimelineSamplePoint;
  verdicts: EventSystemVerdictCard[];
  frictionFlags: string[];
  parashariSensitiveDelta: number;
  parashariSensitiveHits: ParashariSensitiveTransitHit[];
  unfavourableDashaHits: ParashariSensitiveTransitHit[];
  severeSlowMoverHits: ParashariSensitiveTransitHit[];
  bphsLowBavOrCounter: boolean;
  systemFriction: {
    kp: boolean;
    jaimini: boolean;
    bphs: boolean;
    bnn: boolean;
  };
  dtConfirmedAny: boolean;
  dashaPatiTriggers: DashaPatiGocharaTrigger[];
  dashaSandhiChidra: DashaSandhiChidraFlag;
  activationScore: number;
  activationPassed: boolean;
  kpOverlapCount: number;
} {
  const {
    natalChart,
    kpProfiles,
    spec,
    natalPromise,
    sample,
    vim,
    chara,
    parashariSensitivity,
    bphsDashaAnalysis = null,
    domainWeights = null,
    tithiPraveshaDelta = 0,
    birthDateIso,
    divisionalArudhas = null,
  } = params;
  const supportiveSet = new Set(spec.supportiveHouses);
  const counterSet = new Set(spec.counterHouses);
  const lagnaIdx = natalChart.ascendant.signIndex;
  const moonSignIdx = natalChart.planets.find((p) => p.id === 'Moon')?.signIndex ?? lagnaIdx;

  const mdPlanet = vim.md ? extractPlanetFromDashaLord(vim.md.lord, vim.md.subLabel) : null;
  const adPlanet = vim.ad ? extractPlanetFromDashaLord(vim.ad.lord, vim.ad.subLabel) : null;
  const pdPlanet = vim.pd ? extractPlanetFromDashaLord(vim.pd.lord, vim.pd.subLabel) : null;
  const activeDashaPlanets = [mdPlanet, adPlanet, pdPlanet].filter(
    (p): p is PlanetId => Boolean(p),
  );

  const jupT = sample.planets.Jupiter;
  const satT = sample.planets.Saturn;
  const rahuT = sample.planets.Rahu;
  const ketuT = sample.planets.Ketu;
  const sunT = sample.planets.Sun;

  const frictionFlags: string[] = [];

  // Pre-resolve active Dasha-lord unfavourable transits & slow-mover pressure for this sample
  // so all four classical systems reflect live Dasha-lord transit afflictions consistently
  const unfavourableDashaHits = parashariSensitivity.hits.filter((h) =>
    isUnfavourableDashaLordTransit(h, spec.id),
  );
  const severeSlowMoverHits = parashariSensitivity.hits.filter(
    (h) =>
      !ACTIVE_DASHA_ROLES.has(h.role) &&
      (h.role === 'Slow Transit' || h.role === 'Synced Slow') &&
      h.tone === 'Watchful' &&
      h.delta <= -2.0 &&
      !(spec.id === 'travel' && h.label.includes('108th Navamsha')),
  );
  const negativeDashaTransitSum = unfavourableDashaHits.reduce(
    (acc, h) => acc + Math.min(0, h.delta),
    0,
  );
  // Proportional delivery damping when active MD/AD/PD lords transit unfavourable zones
  const kpDashaTransitDeliveryDrag = Math.max(-10, Math.round(negativeDashaTransitSum * 0.28));
  const jaiminiDashaTransitDeliveryDrag = Math.max(-8, Math.round(negativeDashaTransitSum * 0.22));
  const bnnDashaTransitDeliveryDrag = Math.max(-8, Math.round(negativeDashaTransitSum * 0.22));

  // ---------------------------------------------------------------------------
  // SYSTEM 1: KP 4-STEP STELLAR (Promise + Weighted MD/AD/PD + Gochara Star/Sub)
  // ---------------------------------------------------------------------------
  const mdEval = scorePlanetKp4Step(mdPlanet ? kpProfiles.get(mdPlanet) : undefined, supportiveSet, counterSet);
  const adEval = scorePlanetKp4Step(adPlanet ? kpProfiles.get(adPlanet) : undefined, supportiveSet, counterSet);
  const pdEval = scorePlanetKp4Step(pdPlanet ? kpProfiles.get(pdPlanet) : undefined, supportiveSet, counterSet);

  const dashaPosScore = mdEval.posWeight * 0.45 + adEval.posWeight * 0.35 + pdEval.posWeight * 0.2;
  const dashaNegScore = mdEval.negWeight * 0.45 + adEval.negWeight * 0.35 + pdEval.negWeight * 0.2;

  // Live KP Gochara Star-Lord / Sub-Lord lock onto active Dasha lords or domain CSL
  const targetLocks = new Set<PlanetId>([...activeDashaPlanets, natalPromise.cslPlanet]);
  const gocharaHits: string[] = [];
  for (const tp of [
    { id: 'Jupiter' as PlanetId, lon: jupT.lon },
    { id: 'Saturn' as PlanetId, lon: satT.lon },
    { id: 'Rahu' as PlanetId, lon: rahuT.lon },
    { id: 'Ketu' as PlanetId, lon: ketuT.lon },
    { id: 'Sun' as PlanetId, lon: sunT.lon },
  ]) {
    const lords = resolveKpLords(tp.lon);
    if (targetLocks.has(lords.starLord) || targetLocks.has(lords.subLord)) {
      const hitLord = targetLocks.has(lords.starLord) ? lords.starLord : lords.subLord;
      const tier = targetLocks.has(lords.starLord) ? 'star' : 'sub';
      gocharaHits.push(`${tp.id}→${hitLord} (${tier})`);
    }
  }

  // Evaluate active MD/AD/PD lords' own live KP Gochara Star-Lord significators
  let kpDashaTransitAdj = 0;
  const kpGocharaDragNotes: string[] = [];
  const kpDashaRolePairs: Array<{ role: 'MD' | 'AD' | 'PD'; planet: PlanetId | null; weight: number }> = [
    { role: 'MD', planet: mdPlanet, weight: 1.0 },
    { role: 'AD', planet: adPlanet, weight: 0.7 },
    { role: 'PD', planet: pdPlanet, weight: 0.45 },
  ];
  const seenKpRolePlanets = new Set<PlanetId>();
  for (const item of kpDashaRolePairs) {
    if (!item.planet || seenKpRolePlanets.has(item.planet)) continue;
    seenKpRolePlanets.add(item.planet);
    const transitLords = resolveKpLords(sample.planets[item.planet].lon);
    const starEval = scorePlanetKp4Step(
      kpProfiles.get(transitLords.starLord),
      supportiveSet,
      counterSet,
    );
    if (starEval.negWeight > starEval.posWeight && starEval.negWeight >= 1.5) {
      kpDashaTransitAdj -= 4.5 * item.weight;
      kpGocharaDragNotes.push(
        `${item.role} ${item.planet} transits ${transitLords.starLord} star (counter H${starEval.matchedNeg.join(',')})`,
      );
    } else if (starEval.posWeight >= 2.0 && starEval.posWeight > starEval.negWeight) {
      kpDashaTransitAdj += 2.2 * item.weight;
    }
  }
  kpDashaTransitAdj = Math.max(-10, Math.min(6, kpDashaTransitAdj));

  // KP A–D Significator-Overlap Gate for target cusp (MD/AD/PD lords in target cusp's A/B/C/D significators)
  const targetHouseSig = natalChart.phase3.kp.houseSignificators.find(
    (hs) => hs.house === spec.primaryCusp,
  );
  const sigTier = (p: PlanetId | null): { tier: string | null; w: number } => {
    if (!p || !targetHouseSig) return { tier: null, w: 0 };
    if (targetHouseSig.levelA.includes(p)) return { tier: 'A', w: 4 };
    if (targetHouseSig.levelB.includes(p)) return { tier: 'B', w: 3 };
    if (targetHouseSig.levelC.includes(p)) return { tier: 'C', w: 2 };
    if (targetHouseSig.levelD.includes(p)) return { tier: 'D', w: 1 };
    return { tier: null, w: 0 };
  };
  const mdSig = sigTier(mdPlanet);
  const adSig = sigTier(adPlanet);
  const pdSig = sigTier(pdPlanet);
  const kpOverlapWeight = mdSig.w * 0.45 + adSig.w * 0.35 + pdSig.w * 0.2;
  const kpOverlapLabels = [
    mdPlanet && mdSig.tier ? `MD ${mdPlanet}[${mdSig.tier}]` : null,
    adPlanet && adSig.tier ? `AD ${adPlanet}[${adSig.tier}]` : null,
    pdPlanet && pdSig.tier ? `PD ${pdPlanet}[${pdSig.tier}]` : null,
  ].filter((x): x is string => Boolean(x));

  let kpRaw =
    natalPromise.promiseScore * 0.34 +
    Math.min(36, dashaPosScore * 5.2) +
    Math.min(18, gocharaHits.length * 7.0) +
    Math.min(12, kpOverlapWeight * 3.4) +
    (natalPromise.cslIsFruitfulSignificator ? 4 : 0) +
    (kpOverlapLabels.length === 0 ? -6 : 0) +
    kpDashaTransitAdj +
    kpDashaTransitDeliveryDrag;
  kpRaw -= Math.min(22, dashaNegScore * 3.0);
  const kpScore = clampScore(kpRaw);

  const kpFriction =
    (dashaNegScore >= 3.2 && dashaNegScore >= dashaPosScore * 0.72) ||
    natalPromise.natalCounterFriction ||
    kpDashaTransitAdj <= -4.5;
  const kpMatchedHouses = Array.from(
    new Set([...mdEval.matchedPos, ...adEval.matchedPos, ...pdEval.matchedPos]),
  ).sort((a, b) => a - b);
  const kpNegHouses = Array.from(
    new Set([...mdEval.matchedNeg, ...adEval.matchedNeg, ...pdEval.matchedNeg]),
  ).sort((a, b) => a - b);

  let kpStatus: EventSystemGateStatus;
  if (kpScore >= 68 && !kpFriction) kpStatus = 'Confirmed';
  else if (kpScore >= 54 && kpFriction) kpStatus = 'Mixed / Friction';
  else if (kpScore >= 52) kpStatus = 'Supportive';
  else if (kpFriction && kpScore >= 40) kpStatus = 'Mixed / Friction';
  else kpStatus = 'Dormant';

  const kpFrictionParts: string[] = [];
  if (
    (dashaNegScore >= 3.2 && dashaNegScore >= dashaPosScore * 0.72) ||
    natalPromise.natalCounterFriction
  ) {
    kpFrictionParts.push(
      `KP counter-houses (${kpNegHouses.map((h) => `H${h}`).join(', ') || 'CSL friction'}) run alongside active lords.`,
    );
  }
  if (kpGocharaDragNotes.length > 0 && kpDashaTransitAdj <= -4.5) {
    kpFrictionParts.push(`KP Gochara drag: ${kpGocharaDragNotes.join('; ')}.`);
  }
  const kpFrictionNote = kpFrictionParts.length > 0 ? kpFrictionParts.join(' ') : null;
  if (kpFrictionNote) frictionFlags.push(kpFrictionNote);

  const kpCard: EventSystemVerdictCard = {
    systemId: 'kp',
    systemName: 'KP 4-Step Stellar',
    status: kpStatus,
    score: kpScore,
    shortSignal:
      kpOverlapLabels.length > 0
        ? `H${spec.primaryCusp} A–D overlap: ${kpOverlapLabels.slice(0, 2).join(', ')}${gocharaHits.length ? ` · ${gocharaHits.length} Gochara lock${gocharaHits.length > 1 ? 's' : ''}` : ''}`
        : kpMatchedHouses.length > 0
          ? `MD/AD/PD activate ${kpMatchedHouses.map((h) => `H${h}`).join(', ')}${gocharaHits.length ? ` · ${gocharaHits.length} Gochara star/sub lock${gocharaHits.length > 1 ? 's' : ''}` : ''}`
          : `Weak house overlap for ${spec.shortLabel} (${vim.chainLabel})`,
    technicalProof: `${natalPromise.cslSummary} | H${spec.primaryCusp} A–D Significators: ${kpOverlapLabels.join(', ') || 'None'} | Dasha ${vim.chainLabel} (pos ${dashaPosScore.toFixed(1)}, neg ${dashaNegScore.toFixed(1)}) | Gochara: ${gocharaHits.slice(0, 3).join(', ') || 'No direct star/sub lock'}${kpDashaTransitAdj !== 0 ? ` | Dasha Gochara ${kpDashaTransitAdj > 0 ? `+${kpDashaTransitAdj.toFixed(1)}` : kpDashaTransitAdj.toFixed(1)}` : ''}`,
    frictionNote: kpFrictionNote,
  };

  // ---------------------------------------------------------------------------
  // SYSTEM 2: JAIMINI & K.N. RAO DOUBLE TRANSIT (Strict Parashari + All 10 Classic Concepts)
  // ---------------------------------------------------------------------------
  const primaryHouseSignIdx = (lagnaIdx + spec.primaryCusp - 1) % 12;
  const secondaryHouseSignIdx = spec.secondaryCusp
    ? (lagnaIdx + spec.secondaryCusp - 1) % 12
    : null;
  const charaMdIdx = chara.md ? extractSignIndexFromDashaLord(chara.md.lord) : null;
  const charaAdIdx = chara.ad ? extractSignIndexFromDashaLord(chara.ad.lord) : null;
  const charaPdIdx = chara.pd ? extractSignIndexFromDashaLord(chara.pd.lord) : null; // Concept #4
  const jaiminiExtraNotes: string[] = [];

  const primaryArudha = natalChart.phase3.jaimini.arudhaPadas.find(
    (a) => a.code === spec.jaiminiArudhaCodes[0],
  );
  const arudhaLagna = natalChart.phase3.jaimini.arudhaPadas.find((a) => a.code === 'AL');
  const domainKaraka = natalChart.phase3.jaimini.charaKarakas.find(
    (ck) => ck.code === spec.jaiminiKaraka,
  );
  const primaryHouseLordObj = resolveJaiminiSignLord(primaryHouseSignIdx, natalChart.planets);
  const primaryHouseLordPos = natalChart.planets.find((p) => p.id === primaryHouseLordObj.lord);

  // Concept #1: Double Transit onto primary house, secondary house, house lord, Arudha Pada & Karaka
  const jupPrimary = getParashariDoubleTransitLink('Jupiter', jupT.signIndex, primaryHouseSignIdx);
  const satPrimary = getParashariDoubleTransitLink('Saturn', satT.signIndex, primaryHouseSignIdx);
  const dtPrimaryConfirmed = Boolean(jupPrimary && satPrimary);

  const jupSec =
    secondaryHouseSignIdx !== null
      ? getParashariDoubleTransitLink('Jupiter', jupT.signIndex, secondaryHouseSignIdx)
      : null;
  const satSec =
    secondaryHouseSignIdx !== null
      ? getParashariDoubleTransitLink('Saturn', satT.signIndex, secondaryHouseSignIdx)
      : null;
  const dtSecConfirmed = Boolean(jupSec && satSec);

  const dtHouseLordConfirmed = Boolean(
    primaryHouseLordPos &&
      getParashariDoubleTransitLink('Jupiter', jupT.signIndex, primaryHouseLordPos.signIndex) &&
      getParashariDoubleTransitLink('Saturn', satT.signIndex, primaryHouseLordPos.signIndex),
  );
  const dtArudhaConfirmed = Boolean(
    primaryArudha &&
      getParashariDoubleTransitLink('Jupiter', jupT.signIndex, primaryArudha.padaSignIndex) &&
      getParashariDoubleTransitLink('Saturn', satT.signIndex, primaryArudha.padaSignIndex),
  );
  const dtKarakaConfirmed = Boolean(
    domainKaraka &&
      getParashariDoubleTransitLink('Jupiter', jupT.signIndex, domainKaraka.signIndex) &&
      getParashariDoubleTransitLink('Saturn', satT.signIndex, domainKaraka.signIndex),
  );
  if (dtArudhaConfirmed && primaryArudha) {
    jaiminiExtraNotes.push(`DT on ${primaryArudha.code}`);
  }
  if (dtKarakaConfirmed && domainKaraka) {
    jaiminiExtraNotes.push(`DT on ${domainKaraka.code}`);
  }
  if (dtHouseLordConfirmed && primaryHouseLordPos) {
    jaiminiExtraNotes.push(`DT on H${spec.primaryCusp} lord ${primaryHouseLordObj.lord}`);
  }

  const dtCharaMdConfirmed =
    charaMdIdx !== null &&
    Boolean(
      getParashariDoubleTransitLink('Jupiter', jupT.signIndex, charaMdIdx) &&
        getParashariDoubleTransitLink('Saturn', satT.signIndex, charaMdIdx),
    );
  const dtCharaAdConfirmed =
    charaAdIdx !== null &&
    Boolean(
      getParashariDoubleTransitLink('Jupiter', jupT.signIndex, charaAdIdx) &&
        getParashariDoubleTransitLink('Saturn', satT.signIndex, charaAdIdx),
    );

  // Concept #8: Chara Karaka Replacement detection (near-tie Sthira substitute)
  const ckReplacements = detectCharaKarakaReplacements(natalChart.phase3.jaimini.charaKarakas);
  const domReplacement = ckReplacements.find(
    (ev) => ev.primaryRole === spec.jaiminiKaraka || ev.replacedRole === spec.jaiminiKaraka,
  );
  const replacementSubPos = domReplacement
    ? natalChart.planets.find((p) => p.id === domReplacement.sthiraSubstitute)
    : undefined;
  if (domReplacement) {
    jaiminiExtraNotes.push(
      `Karaka replacement: ${domReplacement.sthiraSubstitute} substitutes for ${spec.jaiminiKaraka}`,
    );
  }

  // Chara Karaka Rashi Drishti onto active Chara MD / AD / PD sign
  let karakaLinkNote = '';
  let karakaBonus = 0;
  const karakaSignsToCheck = [
    ...(domainKaraka ? [domainKaraka.signIndex] : []),
    ...(replacementSubPos ? [replacementSubPos.signIndex] : []),
  ];
  if (karakaSignsToCheck.length > 0 && charaMdIdx !== null) {
    const mdAspects = getJaiminiRashiAspectTargets(charaMdIdx);
    const adAspects = charaAdIdx !== null ? getJaiminiRashiAspectTargets(charaAdIdx) : [];
    const pdAspects = charaPdIdx !== null ? getJaiminiRashiAspectTargets(charaPdIdx) : [];
    const hitsMd = karakaSignsToCheck.some((s) => s === charaMdIdx || mdAspects.includes(s));
    const hitsAd =
      charaAdIdx !== null &&
      karakaSignsToCheck.some((s) => s === charaAdIdx || adAspects.includes(s));
    const hitsPd =
      charaPdIdx !== null &&
      karakaSignsToCheck.some((s) => s === charaPdIdx || pdAspects.includes(s));
    if (hitsMd) {
      karakaBonus += 12;
      karakaLinkNote = `${domainKaraka?.code ?? spec.jaiminiKaraka} (${domainKaraka?.planet ?? domReplacement?.sthiraSubstitute}) links Chara MD (${SIGNS[charaMdIdx].english})`;
    } else if (hitsAd) {
      karakaBonus += 8;
      karakaLinkNote = `${domainKaraka?.code ?? spec.jaiminiKaraka} links Chara AD (${SIGNS[charaAdIdx!].english})`;
    }
    // Concept #4: Chara PD alignment
    if (hitsPd && charaPdIdx !== null) {
      karakaBonus += 4;
      jaiminiExtraNotes.push(`Chara PD ${SIGNS[charaPdIdx].short} links ${spec.jaiminiKaraka}`);
    }
  }
  if (charaPdIdx !== null) {
    const pdAsp = getJaiminiRashiAspectTargets(charaPdIdx);
    if (
      charaPdIdx === primaryHouseSignIdx ||
      pdAsp.includes(primaryHouseSignIdx) ||
      (primaryArudha &&
        (charaPdIdx === primaryArudha.padaSignIndex || pdAsp.includes(primaryArudha.padaSignIndex)))
    ) {
      karakaBonus += 3;
      jaiminiExtraNotes.push(`Chara PD ${SIGNS[charaPdIdx].short} activates H${spec.primaryCusp}/${primaryArudha?.code ?? ''}`);
    }
  }

  // Concept #2 & #9: Chara Dasha Sign Lord Placement (K.N. Rao #1 rule) + Dual-Lordship Exception
  let charaLordBonus = 0;
  if (charaMdIdx !== null) {
    const mdLordInfo = resolveJaiminiSignLord(charaMdIdx, natalChart.planets);
    const mdLordPos = natalChart.planets.find((p) => p.id === mdLordInfo.lord);
    if (charaMdIdx === 7 || charaMdIdx === 10) {
      jaiminiExtraNotes.push(`Dual-lord ${SIGNS[charaMdIdx].short}: ${mdLordInfo.lord}`);
    }
    if (mdLordPos) {
      const hFromLagna = getWholeSignHouse(mdLordPos.signIndex, lagnaIdx);
      const hFromDomain = getWholeSignHouse(mdLordPos.signIndex, primaryHouseSignIdx);
      if ([1, 5, 9, 10, 11].includes(hFromDomain)) {
        charaLordBonus += 5;
        jaiminiExtraNotes.push(`Chara MD lord ${mdLordInfo.lord} in ${hFromDomain}th from H${spec.primaryCusp}`);
      } else if ([6, 8, 12].includes(hFromLagna)) {
        charaLordBonus -= 4;
        jaiminiExtraNotes.push(`Chara MD lord ${mdLordInfo.lord} in dusthana H${hFromLagna}`);
      }
    }
  }
  if (charaAdIdx !== null) {
    const adLordInfo = resolveJaiminiSignLord(charaAdIdx, natalChart.planets);
    const adLordPos = natalChart.planets.find((p) => p.id === adLordInfo.lord);
    if (charaAdIdx === 7 || charaAdIdx === 10) {
      jaiminiExtraNotes.push(`AD dual-lord ${SIGNS[charaAdIdx].short}: ${adLordInfo.lord}`);
    }
    if (adLordPos) {
      const hAdFromLagna = getWholeSignHouse(adLordPos.signIndex, lagnaIdx);
      const hAdFromDomain = getWholeSignHouse(adLordPos.signIndex, primaryHouseSignIdx);
      if ([1, 5, 9, 10, 11].includes(hAdFromDomain)) charaLordBonus += 2.5;
      else if ([6, 8, 12].includes(hAdFromLagna)) charaLordBonus -= 2;
    }
  }
  const dtCharaPdConfirmed =
    charaPdIdx !== null &&
    Boolean(
      getParashariDoubleTransitLink('Jupiter', jupT.signIndex, charaPdIdx) &&
        getParashariDoubleTransitLink('Saturn', satT.signIndex, charaPdIdx),
    );
  if (dtCharaPdConfirmed) {
    charaLordBonus += 2;
    jaiminiExtraNotes.push(`DT on Chara PD ${SIGNS[charaPdIdx!].short}`);
  }

  // Concept #3: Jaimini Rashi Drishti of Transiting Jupiter & Saturn onto Domain Arudha & Chara MD
  let rashiDrishtiBonus = 0;
  const jupRashiAsp = getJaiminiRashiAspectTargets(jupT.signIndex);
  const satRashiAsp = getJaiminiRashiAspectTargets(satT.signIndex);
  if (primaryArudha) {
    const jOnAr = jupT.signIndex === primaryArudha.padaSignIndex || jupRashiAsp.includes(primaryArudha.padaSignIndex);
    const sOnAr = satT.signIndex === primaryArudha.padaSignIndex || satRashiAsp.includes(primaryArudha.padaSignIndex);
    if (jOnAr && sOnAr) {
      rashiDrishtiBonus += 6;
      jaiminiExtraNotes.push(`Rashi Drishti Jup+Sat on ${primaryArudha.code}`);
    } else if (jOnAr) {
      rashiDrishtiBonus += 3;
      jaiminiExtraNotes.push(`Rashi Drishti Jup on ${primaryArudha.code}`);
    }
  }
  if (charaMdIdx !== null && (jupT.signIndex === charaMdIdx || jupRashiAsp.includes(charaMdIdx))) {
    rashiDrishtiBonus += 2;
  }
  // Live transiting domain Karaka casting Rashi Drishti onto domain Arudha or primary house
  if (domainKaraka) {
    const dkLiveSign = sample.planets[domainKaraka.planet].signIndex;
    const dkLiveAsp = getJaiminiRashiAspectTargets(dkLiveSign);
    if (
      dkLiveSign === primaryHouseSignIdx ||
      dkLiveAsp.includes(primaryHouseSignIdx) ||
      (primaryArudha &&
        (dkLiveSign === primaryArudha.padaSignIndex || dkLiveAsp.includes(primaryArudha.padaSignIndex)))
    ) {
      rashiDrishtiBonus += 2;
      jaiminiExtraNotes.push(`Live ${domainKaraka.code} links H${spec.primaryCusp}/${primaryArudha?.code ?? ''}`);
    }
  }
  // Chara MD sign Argala support check
  if (charaMdIdx !== null) {
    const mdArgala =
      natalChart.phase3.jaimini.argalaBySign?.[charaMdIdx] ??
      computeArgalaForSign(charaMdIdx, natalChart.planets);
    const mdArgPrim = mdArgala.filter(
      (e) => e.argalaHouseOffset === 2 || e.argalaHouseOffset === 4 || e.argalaHouseOffset === 11,
    );
    const mdSup = mdArgPrim.filter((e) => e.status === 'Unobstructed' || e.status === 'Net Active').length;
    const mdObs = mdArgPrim.filter((e) => e.status === 'Obstructed').length;
    if (mdSup > mdObs) rashiDrishtiBonus += 2;
    else if (mdObs > mdSup) rashiDrishtiBonus -= 1.5;
  }

  // Arudha Pada alignment with Chara MD / AD + Concept #5: 12th from Arudha & 2nd from UL
  let arudhaBonus = 0;
  let arudhaLossFriction = false;
  if (charaMdIdx !== null) {
    for (const code of spec.jaiminiArudhaCodes) {
      const ap = natalChart.phase3.jaimini.arudhaPadas.find((a) => a.code === code);
      if (!ap) continue;
      const relMd = getWholeSignHouse(ap.padaSignIndex, charaMdIdx);
      if ([1, 5, 9, 10, 11].includes(relMd)) {
        arudhaBonus = Math.max(arudhaBonus, 7);
      } else if (relMd === 6 || relMd === 8 || relMd === 12) {
        arudhaBonus -= 3;
      }
      if (charaAdIdx !== null) {
        const relAd = getWholeSignHouse(ap.padaSignIndex, charaAdIdx);
        if ([1, 5, 9, 10, 11].includes(relAd)) arudhaBonus = Math.max(arudhaBonus, 4);
        else if (relAd === 6 || relAd === 8 || relAd === 12) arudhaBonus -= 2;
      }
    }
  }
  if (primaryArudha) {
    const twelfthFromArudha = (primaryArudha.padaSignIndex + 11) % 12;
    if (charaMdIdx === twelfthFromArudha || satT.signIndex === twelfthFromArudha) {
      arudhaLossFriction = true;
      arudhaBonus -= 4;
      jaiminiExtraNotes.push(`12th from ${primaryArudha.code} triggered`);
    }
    if (primaryArudha.code === 'UL') {
      const secondFromUl = (primaryArudha.padaSignIndex + 1) % 12;
      if (jupT.signIndex === secondFromUl || charaMdIdx === secondFromUl || charaAdIdx === secondFromUl) {
        arudhaBonus += 5;
        jaiminiExtraNotes.push('2nd from UL sustained');
      }
    }
  }

  // Concept #6: Natal Karaka → AL / Lagna / Primary House & KL → Arudha Rashi Drishti
  const klInfo = natalChart.phase3.jaimini.karakamsha;
  let natalJaiminiLinkBonus = 0;
  if (domainKaraka) {
    const dkAsp = getJaiminiRashiAspectTargets(domainKaraka.signIndex);
    if (
      domainKaraka.signIndex === primaryHouseSignIdx ||
      dkAsp.includes(primaryHouseSignIdx) ||
      (arudhaLagna && (domainKaraka.signIndex === arudhaLagna.padaSignIndex || dkAsp.includes(arudhaLagna.padaSignIndex)))
    ) {
      natalJaiminiLinkBonus += 3;
    }
  }
  if (klInfo && primaryArudha) {
    const klAsp = getJaiminiRashiAspectTargets(klInfo.karakamshaSignIndex);
    if (
      klInfo.karakamshaSignIndex === primaryArudha.padaSignIndex ||
      klAsp.includes(primaryArudha.padaSignIndex)
    ) {
      natalJaiminiLinkBonus += 2;
    }
  }

  // Concept #7: Other Jaimini Rashi Dashas (Narayana / Yogardha / Sthira / Shoola)
  let otherRashiBonus = 0;
  const matchedRashiSystems: string[] = [];
  for (const rId of ['narayana', 'yogardha', 'sthira', 'shoola'] as const) {
    const rSys = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === rId);
    if (!rSys) continue;
    const rChain = resolvePeriodChainOnDate(rSys, sample.dateIso);
    const rSign = rChain.md ? extractSignIndexFromDashaLord(rChain.md.lord) : null;
    const rAdSign = rChain.ad ? extractSignIndexFromDashaLord(rChain.ad.lord) : null;
    if (rSign !== null) {
      const rAsp = getJaiminiRashiAspectTargets(rSign);
      const linksDomain =
        rSign === primaryHouseSignIdx ||
        rAsp.includes(primaryHouseSignIdx) ||
        (primaryArudha &&
          (rSign === primaryArudha.padaSignIndex || rAsp.includes(primaryArudha.padaSignIndex)));
      if (linksDomain) {
        matchedRashiSystems.push(rId[0].toUpperCase() + rId.slice(1));
      }
    }
    if (rAdSign !== null) {
      const rAdAsp = getJaiminiRashiAspectTargets(rAdSign);
      if (
        rAdSign === primaryHouseSignIdx ||
        rAdAsp.includes(primaryHouseSignIdx) ||
        (primaryArudha &&
          (rAdSign === primaryArudha.padaSignIndex || rAdAsp.includes(primaryArudha.padaSignIndex)))
      ) {
        otherRashiBonus += 1;
      }
    }
  }
  if (matchedRashiSystems.length > 0) {
    otherRashiBonus = Math.min(7, otherRashiBonus + matchedRashiSystems.length * 2.5);
    jaiminiExtraNotes.push(`Rashi Dashas: ${matchedRashiSystems.join('/')}`);
  }

  // Concept #10: Divisional Arudhas (D-10 A10₁₀ / D-9 UL₉ / D-7 A5₇) & Svamsha (D-9 AK sign)
  let divArudhaBonus = 0;
  if (divisionalArudhas) {
    const targetVarga: 'D10' | 'D9' | 'D7' =
      spec.id === 'career' || spec.id === 'wealth'
        ? 'D10'
        : spec.id === 'children'
          ? 'D7'
          : 'D9';
    const targetCode =
      spec.id === 'career'
        ? 'A10₁₀'
        : spec.id === 'wealth'
          ? 'A11₁₀'
          : spec.id === 'children'
            ? 'A5₇'
            : spec.id === 'travel'
              ? 'A9₉'
              : 'UL₉';
    const vChart = divisionalArudhas.charts.find((c) => c.varga === targetVarga);
    const vPada = vChart?.keyPadas.find((kp) => kp.code === targetCode);
    if (vPada) {
      const jHits = jupT.signIndex === vPada.padaSignIndex || jupRashiAsp.includes(vPada.padaSignIndex);
      const sHits = satT.signIndex === vPada.padaSignIndex || satRashiAsp.includes(vPada.padaSignIndex);
      if (jHits && sHits) {
        divArudhaBonus += 5;
        jaiminiExtraNotes.push(`Jup+Sat on ${vPada.code}`);
      } else if (jHits) {
        divArudhaBonus += 2.5;
        jaiminiExtraNotes.push(`Jup on ${vPada.code}`);
      }
      if (charaMdIdx !== null && charaMdIdx === vPada.padaSignIndex) {
        divArudhaBonus += 2;
        jaiminiExtraNotes.push(`Chara MD in ${vPada.code}`);
      }
    }
  }
  const akNatal = klInfo ? natalChart.planets.find((p) => p.id === klInfo.atmakaraka) : undefined;
  if (akNatal && typeof akNatal.navamshaSignIndex === 'number') {
    if (
      jupT.signIndex === akNatal.navamshaSignIndex ||
      jupRashiAsp.includes(akNatal.navamshaSignIndex)
    ) {
      divArudhaBonus += 2;
      jaiminiExtraNotes.push('Jup links Svamsha (D-9 AK)');
    }
  }

  // Argala vs. Virodha Argala (2, 4, 11, 5th support vs 12, 10, 3, 9th obstruction) — benefic/malefic weighted
  const argalaEntries =
    natalChart.phase3.jaimini.argalaBySign?.[primaryHouseSignIdx] ??
    computeArgalaForSign(primaryHouseSignIdx, natalChart.planets);
  const primaryArgala = argalaEntries.filter(
    (e) => e.argalaHouseOffset === 2 || e.argalaHouseOffset === 4 || e.argalaHouseOffset === 11,
  );
  const argSupport = primaryArgala.filter(
    (e) => e.status === 'Unobstructed' || e.status === 'Net Active',
  ).length;
  const argObstructed = primaryArgala.filter((e) => e.status === 'Obstructed').length;
  const sumPlanetsWeight = (offsets: number[]): number =>
    offsets.reduce((sum, off) => {
      const targetSign = (primaryHouseSignIdx + off - 1) % 12;
      const w = natalChart.planets
        .filter((p) => p.signIndex === targetSign)
        .reduce((acc, p) => acc + Math.max(0.5, getPlanetArgalaWeight(p).weight), 0);
      return sum + w;
    }, 0);
  const argSupportWeight = sumPlanetsWeight([2, 4, 11, 5]);
  const argObstructWeight = sumPlanetsWeight([12, 10, 3, 9]);
  const fifthSign = (primaryHouseSignIdx + 4) % 12;
  const thirdSign = (primaryHouseSignIdx + 2) % 12;
  const weightedSupport = natalChart.planets
    .filter((p) => p.signIndex === fifthSign)
    .reduce((acc, p) => acc + (getPlanetArgalaWeight(p).weight > 0 ? 1 : 0), 0);
  const papaThird = natalChart.planets.some(
    (p) => p.signIndex === thirdSign && (p.id === 'Saturn' || p.id === 'Mars' || p.id === 'Rahu' || p.id === 'Ketu'),
  );
  const virodhaFriction =
    argObstructed > argSupport || argObstructWeight > argSupportWeight * 1.2;
  if (weightedSupport > 0) jaiminiExtraNotes.push('5th Argala support');
  if (papaThird) jaiminiExtraNotes.push('3rd Papa Argala');

  // Live Jaimini transit quality check on Double Transit triggers & domain Chara Karaka
  const BNN_J_STRONG = new Set([3, 8, 11]);
  const BNN_S_STRONG = new Set([6, 9, 10]);
  let jaiminiTransitDrag = 0;
  let jaiminiTransitBoost = 0;
  const jaiminiTransitNotes: string[] = [];
  if (PLANET_DEBILITATION_SIGN.Jupiter === jupT.signIndex) {
    jaiminiTransitDrag += 5;
    jaiminiTransitNotes.push('Jupiter debilitated in transit');
  } else if (BNN_J_STRONG.has(jupT.signIndex)) {
    jaiminiTransitBoost += 3;
  }
  if (PLANET_DEBILITATION_SIGN.Saturn === satT.signIndex) {
    jaiminiTransitDrag += 5;
    jaiminiTransitNotes.push('Saturn debilitated in transit');
  } else if (BNN_S_STRONG.has(satT.signIndex)) {
    jaiminiTransitBoost += 2;
  }
  if (domainKaraka) {
    const dkTransit = sample.planets[domainKaraka.planet];
    if (PLANET_DEBILITATION_SIGN[domainKaraka.planet] === dkTransit.signIndex) {
      jaiminiTransitDrag += 4;
      jaiminiTransitNotes.push(`${domainKaraka.code} (${domainKaraka.planet}) debilitated in transit`);
    } else if (charaMdIdx !== null) {
      const dkFromCharaMd = getWholeSignHouse(dkTransit.signIndex, charaMdIdx);
      if (dkFromCharaMd === 8 || dkFromCharaMd === 12) {
        jaiminiTransitDrag += 3;
        jaiminiTransitNotes.push(`${domainKaraka.code} (${domainKaraka.planet}) in H${dkFromCharaMd} from Chara MD`);
      }
    }
  }
  jaiminiTransitDrag = Math.min(12, jaiminiTransitDrag);

  // Jaimini Raja Yoga activation (AK+AmK, AK+PK, AmK+DK engaged by Chara MD/AD)
  const ckByCode = new Map(natalChart.phase3.jaimini.charaKarakas.map((ck) => [ck.code, ck]));
  let jaiminiRajaBonus = 0;
  let jaiminiRajaNote = '';
  if (charaMdIdx !== null) {
    const mdAsp = getJaiminiRashiAspectTargets(charaMdIdx);
    const adAsp = charaAdIdx !== null ? getJaiminiRashiAspectTargets(charaAdIdx) : [];
    const rajaPairs: Array<['AK' | 'AmK', 'AmK' | 'PK' | 'DK']> = [
      ['AK', 'AmK'],
      ['AK', 'PK'],
      ['AmK', 'DK'],
    ];
    for (const [cA, cB] of rajaPairs) {
      const a = ckByCode.get(cA);
      const b = ckByCode.get(cB);
      if (!a || !b) continue;
      const connected =
        a.signIndex === b.signIndex || getJaiminiRashiAspectTargets(a.signIndex).includes(b.signIndex);
      if (!connected) continue;
      const activeMd =
        a.signIndex === charaMdIdx ||
        b.signIndex === charaMdIdx ||
        mdAsp.includes(a.signIndex) ||
        mdAsp.includes(b.signIndex);
      const activeAd =
        charaAdIdx !== null &&
        (a.signIndex === charaAdIdx ||
          b.signIndex === charaAdIdx ||
          adAsp.includes(a.signIndex) ||
          adAsp.includes(b.signIndex));
      if (activeMd || activeAd) {
        jaiminiRajaBonus = activeMd ? 6 : 4;
        jaiminiRajaNote = `Jaimini Raja Yoga (${cA}–${cB})`;
        break;
      }
    }
  }

  // Karakamsha / Atmakaraka transit activation (Jupiter & Saturn over KL / AK)
  const klActivation = klInfo
    ? evaluateKarakamshaTransitActivation({
        karakamsha: klInfo,
        atmakarakaNatalSignIndex: akNatal ? akNatal.signIndex : null,
        jupiterTransitSignIndex: jupT.signIndex,
        saturnTransitSignIndex: satT.signIndex,
        domainId: spec.id,
      })
    : null;

  let jaiminiRaw =
    24 +
    karakaBonus +
    arudhaBonus +
    charaLordBonus +
    rashiDrishtiBonus +
    natalJaiminiLinkBonus +
    otherRashiBonus +
    divArudhaBonus +
    jaiminiRajaBonus +
    jaiminiTransitBoost +
    (klActivation ? klActivation.scoreDelta : 0) -
    jaiminiTransitDrag +
    jaiminiDashaTransitDeliveryDrag;
  if (dtPrimaryConfirmed) jaiminiRaw += 30;
  else if (dtSecConfirmed || dtHouseLordConfirmed) jaiminiRaw += 22;
  else if (dtArudhaConfirmed || dtKarakaConfirmed) jaiminiRaw += 18;
  else if (jupPrimary || satPrimary) jaiminiRaw += 12;
  if (dtCharaMdConfirmed) jaiminiRaw += 8;
  else if (dtCharaAdConfirmed) jaiminiRaw += 4;
  if (argSupportWeight > argObstructWeight) jaiminiRaw += 5;
  if (weightedSupport > 0) jaiminiRaw += 2;
  if (papaThird) jaiminiRaw -= 2;
  if (virodhaFriction) jaiminiRaw -= 9;

  // Retrograde Double Transit re-trigger intensification (Jup/Sat revisiting active axis)
  const anyDtConfirmed =
    dtPrimaryConfirmed || dtSecConfirmed || dtHouseLordConfirmed || dtArudhaConfirmed || dtKarakaConfirmed;
  if (anyDtConfirmed && (jupT.speedLon < 0 || satT.speedLon < 0)) {
    jaiminiRaw += 2;
    jaiminiExtraNotes.push('DT retrograde revisit');
  }

  // Soft-knee ceiling above 85 so strong vs extraordinary windows stay distinguishable
  const dampedJaiminiRaw = jaiminiRaw > 85 ? 85 + (jaiminiRaw - 85) * 0.45 : jaiminiRaw;
  const jaiminiScore = clampScore(dampedJaiminiRaw);
  const jaiminiHasFriction = virodhaFriction || arudhaLossFriction || jaiminiTransitDrag >= 6;
  let jaiminiStatus: EventSystemGateStatus;
  if (anyDtConfirmed && jaiminiScore >= 68 && !jaiminiHasFriction) {
    jaiminiStatus = 'Confirmed';
  } else if (jaiminiHasFriction && jaiminiScore >= 48) {
    jaiminiStatus = 'Mixed / Friction';
  } else if (jaiminiScore >= 52) {
    jaiminiStatus = 'Supportive';
  } else {
    jaiminiStatus = 'Dormant';
  }

  const jaiminiFrictionParts: string[] = [];
  if (virodhaFriction) {
    jaiminiFrictionParts.push(
      `Virodha Argala obstructs H${spec.primaryCusp} (${SIGNS[primaryHouseSignIdx].english}), requiring deliberate follow-through.`,
    );
  }
  if (arudhaLossFriction && primaryArudha) {
    jaiminiFrictionParts.push(`12th from ${primaryArudha.code} activated — watch for expenses, distance, or restructuring.`);
  }
  if (jaiminiTransitDrag >= 6 && jaiminiTransitNotes.length > 0) {
    jaiminiFrictionParts.push(`Jaimini transit drag: ${jaiminiTransitNotes.join('; ')}.`);
  }
  const jaiminiFrictionNote = jaiminiFrictionParts.length > 0 ? jaiminiFrictionParts.join(' ') : null;
  if (jaiminiFrictionNote) frictionFlags.push(jaiminiFrictionNote);

  const jaiminiSignal = dtPrimaryConfirmed
    ? `Double Transit CONFIRMED on H${spec.primaryCusp} (${SIGNS[primaryHouseSignIdx].english})${karakaLinkNote ? ` · ${karakaLinkNote}` : ''}`
    : dtHouseLordConfirmed
      ? `Double Transit CONFIRMED on H${spec.primaryCusp} lord ${primaryHouseLordObj.lord}`
      : dtArudhaConfirmed && primaryArudha
        ? `Double Transit CONFIRMED on ${primaryArudha.code} (${primaryArudha.padaSignName})`
        : dtSecConfirmed && secondaryHouseSignIdx !== null
          ? `Double Transit CONFIRMED on H${spec.secondaryCusp} (${SIGNS[secondaryHouseSignIdx].english})`
          : jupPrimary || satPrimary
            ? `Single Parashari transit on H${spec.primaryCusp} (${jupPrimary ? 'Jupiter' : 'Saturn'})${karakaLinkNote ? ` · ${karakaLinkNote}` : ''}`
            : karakaLinkNote || `Chara ${chara.chainLabel} — awaiting Jupiter/Saturn Parashari convergence`;

  const jaiminiCard: EventSystemVerdictCard = {
    systemId: 'jaimini',
    systemName: 'Jaimini & Double Transit',
    status: jaiminiStatus,
    score: jaiminiScore,
    shortSignal: jaiminiSignal,
    technicalProof: `H${spec.primaryCusp} (${SIGNS[primaryHouseSignIdx].english}): Jup ${jupPrimary ?? 'none'}, Sat ${satPrimary ?? 'none'} (Parashari 5/7/9 & 3/7/10) | Chara ${chara.chainLabel} | Argala ${argSupport} support vs ${argObstructed} obstructed${jaiminiExtraNotes.length ? ` | ${jaiminiExtraNotes.join(' · ')}` : ''}${klActivation ? ` | ${klActivation.summary}` : ''}${jaiminiTransitNotes.length ? ` | Transit drag: ${jaiminiTransitNotes.join(', ')}` : ''}`,
    frictionNote: jaiminiFrictionNote,
  };

  // ---------------------------------------------------------------------------
  // SYSTEM 3: PARASHARI BPHS (Dasha House Lordship + SAV/BAV + Chandra Gochara)
  // ---------------------------------------------------------------------------
  const natalById = new Map(natalChart.planets.map((p) => [p.id, p]));
  const houseSignLord = (hNum: number): PlanetId => SIGNS[(lagnaIdx + hNum - 1) % 12].lord;
  const supportiveLords = new Set(spec.supportiveHouses.map(houseSignLord));
  const counterLords = new Set(spec.counterHouses.map(houseSignLord));

  let bphsRaw = 36;
  const bphsReasons: string[] = [];
  const dashaRoleWeights: Array<{ planet: PlanetId | null; role: string; w: number }> = [
    { planet: mdPlanet, role: 'MD', w: 18 },
    { planet: adPlanet, role: 'AD', w: 14 },
    { planet: pdPlanet, role: 'PD', w: 8 },
  ];

  const shadbalaById = new Map(natalChart.phase2.shadbala.map((r) => [r.planet, r]));
  const avasthaById = new Map(natalChart.phase2.avasthas.map((r) => [r.planet, r]));
  const vimshopakaById = new Map(natalChart.phase2.vimshopaka.map((r) => [r.planet, r]));
  const DOMAIN_VARGA_ID: Record<EventScannerDomainId, 'D10' | 'D2' | 'D9' | 'D4' | 'D7'> = {
    career: 'D10',
    wealth: 'D2',
    marriage: 'D9',
    property: 'D4',
    children: 'D7',
    travel: 'D9',
  };
  const BPHS_STRONG_SIGNS: Partial<Record<PlanetId, Set<number>>> = {
    Sun: new Set([0, 4]),
    Moon: new Set([1, 3]),
    Mars: new Set([0, 7, 9]),
    Mercury: new Set([2, 5]),
    Jupiter: new Set([3, 8, 11]),
    Venus: new Set([1, 6, 11]),
    Saturn: new Set([6, 9, 10]),
  };
  const BPHS_DEBIL_SIGNS: Partial<Record<PlanetId, number>> = {
    Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0,
  };
  const bphsExtraNotes: string[] = [];
  let bphsCounterHits = 0;
  let bphsDashaDirectSupport = 0;
  let vimshopakaSum = 0;
  let vimshopakaCount = 0;
  for (const dr of dashaRoleWeights) {
    if (!dr.planet) continue;
    const pPos = natalById.get(dr.planet);
    if (!pPos) continue;
    const pShad = shadbalaById.get(dr.planet as SevenPlanetId);
    const ishtaMod =
      pShad?.netIshtaKashta !== undefined
        ? pShad.netIshtaKashta >= 8
          ? 1.12
          : pShad.netIshtaKashta <= -8
            ? 0.78
            : 1.0
        : 1.0;

    // Shadbala total ratio (required Rupas delivery check)
    if (pShad && (dr.role === 'MD' || dr.role === 'AD')) {
      if (pShad.ratio >= 1.25) bphsRaw += 2;
      else if (pShad.ratio < 1.0) bphsRaw -= 2.5;
    }

    // Planetary Avasthas (Baladi / Jagradadi / Deeptadi — BPHS Ch. 45)
    const pAv = avasthaById.get(dr.planet);
    if (pAv && (dr.role === 'MD' || dr.role === 'AD')) {
      const strongAv = pAv.baladi === 'Yuva (Youthful)' || pAv.jagradadi === 'Jagrat (Awake)';
      const weakAv = pAv.baladi === 'Mrita (Dormant)' || pAv.jagradadi === 'Sushupti (Sleeping)';
      if (strongAv && !weakAv) bphsRaw += 2;
      else if (weakAv) bphsRaw -= 2;
      if (/deepta|swastha|mudita|shanta/i.test(pAv.deeptadi)) bphsRaw += 0.75;
      else if (/deena|khala|vikala|bheeta/i.test(pAv.deeptadi)) bphsRaw -= 0.75;
    }

    // Accumulate Vimshopaka Bala (Shodashavarga / 20)
    const pVim = vimshopakaById.get(dr.planet as SevenPlanetId);
    if (pVim && (dr.role === 'MD' || dr.role === 'AD')) {
      vimshopakaSum += pVim.shodashavarga;
      vimshopakaCount += 1;
    }

    const sandhiRow = natalChart.phase2.bhavaSandhi?.byPlanet?.[dr.planet];
    const sandhiMod = sandhiRow ? sandhiRow.deliveryFactor : 1.0;

    let isSupLord = supportiveLords.has(dr.planet);
    let isSupOcc = supportiveSet.has(pPos.wholeSignHouse);

    // Rahu/Ketu dispositor & conjoined-planet inheritance (BPHS: Shanivad Rahu, Kujavad Ketu + agents)
    if ((dr.planet === 'Rahu' || dr.planet === 'Ketu') && !isSupLord && !isSupOcc) {
      const dispId = SIGNS[pPos.signIndex]?.lord as PlanetId | undefined;
      if (dispId) {
        const dispPos = natalById.get(dispId);
        if (supportiveLords.has(dispId) || (dispPos && supportiveSet.has(dispPos.wholeSignHouse))) {
          isSupLord = true;
          bphsReasons.push(`${dr.role} ${dr.planet} (via dispositor ${dispId})`);
        }
        if (dr.role === 'MD' || dr.role === 'AD') {
          if (BPHS_STRONG_SIGNS[dispId]?.has(dispPos?.signIndex ?? -1)) bphsRaw += 1.5;
          else if (BPHS_DEBIL_SIGNS[dispId] === dispPos?.signIndex) bphsRaw -= 1.5;
        }
      }
      if (!isSupLord) {
        const conjAgent = natalChart.planets.find(
          (cp) =>
            cp.id !== dr.planet &&
            cp.signIndex === pPos.signIndex &&
            (supportiveLords.has(cp.id) || supportiveSet.has(cp.wholeSignHouse)),
        );
        if (conjAgent) {
          isSupLord = true;
          bphsReasons.push(`${dr.role} ${dr.planet} (via conj ${conjAgent.id})`);
        }
      }
    }

    if (isSupLord || isSupOcc) {
      bphsRaw += dr.w * ishtaMod * sandhiMod;
      bphsDashaDirectSupport += dr.w;
      const sandhiTag = sandhiRow?.isSandhi ? ` [${sandhiRow.band}]` : '';
      if (!bphsReasons.some((r) => r.startsWith(`${dr.role} ${dr.planet}`))) {
        bphsReasons.push(`${dr.role} ${dr.planet} (H${pPos.wholeSignHouse}${sandhiTag})`);
      }
    }
    if (sandhiRow?.isSandhi && (dr.role === 'MD' || dr.role === 'AD')) {
      bphsRaw += sandhiRow.penaltyPoints * 0.5;
    }
    if (
      pPos.dignity === 'Exalted' ||
      pPos.dignity === 'Moolatrikona' ||
      pPos.dignity === 'Own Sign'
    ) {
      bphsRaw += dr.w * 0.18;
    } else if (pPos.dignity === 'Debilitated') {
      bphsRaw -= dr.w * 0.25;
      bphsCounterHits += 1;
    } else if (pPos.dignity === 'Enemy' || pPos.dignity === 'Great Enemy') {
      bphsRaw -= dr.role === 'PD' ? 0.75 : 1.5;
    }
    if (pPos.isCombust && (dr.role === 'MD' || dr.role === 'AD')) {
      bphsRaw -= 2.5;
    }
    // Retrograde Chesta strength bonus (nodes always retrograde, excluded)
    if (
      pPos.isRetrograde &&
      dr.planet !== 'Rahu' &&
      dr.planet !== 'Ketu' &&
      (dr.role === 'MD' || dr.role === 'AD')
    ) {
      bphsRaw += 1.0;
      bphsExtraNotes.push(`${dr.role} ${dr.planet} (R Chesta)`);
    }
    // Planetary War (Graha-Yuddha): within 1° of Mars/Mercury/Jupiter/Venus/Saturn natally
    if (
      (dr.role === 'MD' || dr.role === 'AD') &&
      dr.planet !== 'Sun' &&
      dr.planet !== 'Moon' &&
      dr.planet !== 'Rahu' &&
      dr.planet !== 'Ketu'
    ) {
      const warRival = natalChart.planets.find((op) => {
        if (
          op.id === dr.planet ||
          op.id === 'Sun' ||
          op.id === 'Moon' ||
          op.id === 'Rahu' ||
          op.id === 'Ketu'
        ) {
          return false;
        }
        const diff = Math.abs(normalizeDegrees(op.longitude - pPos.longitude));
        const orb = diff > 180 ? 360 - diff : diff;
        return orb <= 1.0;
      });
      if (warRival) {
        const lostWar = pPos.longitude < warRival.longitude;
        bphsRaw += lostWar ? -2 : 1;
        bphsExtraNotes.push(`War: ${dr.planet} vs ${warRival.id}${lostWar ? ' (drag)' : ' (edge)'}`);
      }
    }
    // Lagna-specific Badhaka & Maraka lord activation on MD/AD
    if (dr.role === 'MD' || dr.role === 'AD') {
      const lagnaModality = SIGNS[lagnaIdx]?.modality;
      const badhakaHouse = lagnaModality === 'movable' ? 11 : lagnaModality === 'fixed' ? 9 : 7;
      const badhakaLord = houseSignLord(badhakaHouse);
      const maraka2Lord = houseSignLord(2);
      const maraka7Lord = houseSignLord(7);
      if (dr.planet === badhakaLord && !supportiveLords.has(dr.planet)) {
        bphsRaw -= 2;
        bphsExtraNotes.push(`Badhaka ${dr.planet} (H${badhakaHouse})`);
      } else if (
        (dr.planet === maraka2Lord && spec.id !== 'wealth') ||
        (dr.planet === maraka7Lord && spec.id !== 'marriage')
      ) {
        if (!supportiveLords.has(dr.planet)) {
          bphsRaw -= 1.25;
        }
      }
    }
    if (pShad?.ishtaVerdict === 'Friction-Prone' && (dr.role === 'MD' || dr.role === 'AD')) {
      bphsRaw -= 3.5;
    }
    if (counterLords.has(dr.planet) && !isSupLord && counterSet.has(pPos.wholeSignHouse)) {
      bphsRaw -= dr.w * 0.35;
      bphsCounterHits += 1;
    }
  }

  // Per-window Domain Bhava Bala (primary & secondary cusps — BPHS Ch. 27)
  const domBhavaRow = natalChart.phase2.bhavaBala?.find((b) => b.house === spec.primaryCusp);
  if (domBhavaRow) {
    if (domBhavaRow.strengthBand === 'Strong') {
      bphsRaw += 2;
      bphsExtraNotes.push(`H${spec.primaryCusp} Bhava Strong`);
    } else if (domBhavaRow.strengthBand === 'Weak') {
      bphsRaw -= 2;
      bphsExtraNotes.push(`H${spec.primaryCusp} Bhava Weak`);
    }
  }
  if (spec.secondaryCusp) {
    const secBhavaRow = natalChart.phase2.bhavaBala?.find((b) => b.house === spec.secondaryCusp);
    if (secBhavaRow?.strengthBand === 'Strong') bphsRaw += 1;
    else if (secBhavaRow?.strengthBand === 'Weak') bphsRaw -= 1;
  }

  // Average Vimshopaka bonus/drag for active MD/AD
  if (vimshopakaCount > 0) {
    const avgVim = vimshopakaSum / vimshopakaCount;
    if (avgVim >= 14) {
      bphsRaw += 2;
      bphsExtraNotes.push(`Vimshopaka ${avgVim.toFixed(1)}/20`);
    } else if (avgVim <= 8) {
      bphsRaw -= 2;
      bphsExtraNotes.push(`Low Vimshopaka ${avgVim.toFixed(1)}/20`);
    }
  }

  // Domain Varga + Navamsha (D-9) confirmation for active MD & AD lords
  const vargaId = DOMAIN_VARGA_ID[spec.id];
  for (const [role, pId, wt] of [
    ['MD', mdPlanet, 2.5],
    ['AD', adPlanet, 1.5],
  ] as const) {
    if (!pId) continue;
    const vPlanet = natalChart.phase2.vargas?.[vargaId]?.planets?.[pId];
    if (vPlanet) {
      if (BPHS_STRONG_SIGNS[pId]?.has(vPlanet.signIndex)) {
        bphsRaw += wt;
        bphsExtraNotes.push(`${role} ${pId} strong in ${vargaId}`);
      } else if (BPHS_DEBIL_SIGNS[pId] === vPlanet.signIndex) {
        bphsRaw -= wt * 0.8;
        bphsExtraNotes.push(`${role} ${pId} debilitated in ${vargaId}`);
      }
    }
    if (vargaId !== 'D9') {
      const d9P = natalChart.phase2.vargas?.D9?.planets?.[pId];
      if (d9P) {
        if (BPHS_STRONG_SIGNS[pId]?.has(d9P.signIndex)) {
          bphsRaw += role === 'MD' ? 1.5 : 1.0;
        } else if (BPHS_DEBIL_SIGNS[pId] === d9P.signIndex) {
          bphsRaw -= role === 'MD' ? 1.5 : 1.0;
        }
      }
    }
  }

  // BPHS Yoga Activation (Benefic boost + Malefic Yoga / Dosha penalty)
  const MALEFIC_YOGA_RE = /kemadruma|arishta|daridra|shakata|grahana|vish|angarak/i;
  const activeBeneficYogas = natalChart.phase2.yogas.filter(
    (y) =>
      y.isPresent &&
      !MALEFIC_YOGA_RE.test(y.name) &&
      y.involvedPlanets.some((ip) => activeDashaPlanets.includes(ip)),
  );
  if (activeBeneficYogas.length > 0) {
    bphsRaw += Math.min(7, activeBeneficYogas.length * 3.5);
  }
  const activeMaleficYogas = natalChart.phase2.yogas.filter(
    (y) =>
      y.isPresent &&
      MALEFIC_YOGA_RE.test(y.name) &&
      y.involvedPlanets.some((ip) => ip === mdPlanet || ip === adPlanet),
  );
  if (activeMaleficYogas.length > 0) {
    bphsRaw -= Math.min(5, activeMaleficYogas.length * 2.5);
    bphsExtraNotes.push(`Active Dosha: ${activeMaleficYogas[0].name}`);
  }

  // Yogini Dasha cross-confirmation (MD + AD)
  const yoginiSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'yogini');
  if (yoginiSystem) {
    const yoginiChain = resolvePeriodChainOnDate(yoginiSystem, sample.dateIso);
    const yoginiLord = yoginiChain.md
      ? extractPlanetFromDashaLord(yoginiChain.md.lord, yoginiChain.md.subLabel)
      : null;
    if (yoginiLord) {
      const yPos = natalById.get(yoginiLord);
      if (supportiveLords.has(yoginiLord) || (yPos && supportiveSet.has(yPos.wholeSignHouse))) {
        bphsRaw += 3;
        bphsExtraNotes.push(`Yogini ${yoginiLord} aligned`);
      }
    }
    const yoginiAdLord = yoginiChain.ad
      ? extractPlanetFromDashaLord(yoginiChain.ad.lord, yoginiChain.ad.subLabel)
      : null;
    if (yoginiAdLord) {
      const yAdPos = natalById.get(yoginiAdLord);
      if (supportiveLords.has(yoginiAdLord) || (yAdPos && supportiveSet.has(yAdPos.wholeSignHouse))) {
        bphsRaw += 1.5;
      }
    }
  }

  // Ashtakavarga SAV/BAV + separate Sodhita Ashtakavarga transit efficacy signal
  const savArr = natalChart.phase2.ashtakavarga.sarva.signs;
  const jupSav = savArr[jupT.signIndex] ?? 28;
  const satSav = savArr[satT.signIndex] ?? 28;
  const jupBav = natalChart.phase2.ashtakavarga.bhinna.Jupiter?.signs[jupT.signIndex] ?? 4;
  const satBav = natalChart.phase2.ashtakavarga.bhinna.Saturn?.signs[satT.signIndex] ?? 4;

  if (bphsDashaAnalysis) {
    bphsRaw += Math.round(bphsDashaAnalysis.bphsScoreDelta * 0.4);
    if (activeBeneficYogas.length === 0 && bphsDashaAnalysis.triggeredYogas.length > 0) {
      bphsRaw += Math.min(5, bphsDashaAnalysis.triggeredYogas.length * 2.5);
    }
  }

  const sodhita = natalChart.phase2.ashtakavarga.sodhita;
  let sodhitaEfficacyNote = '';
  if (sodhita) {
    const effPrimary = sodhita.transitEfficacyBySign[primaryHouseSignIdx] ?? 50;
    const effJup = sodhita.transitEfficacyBySign[jupT.signIndex] ?? 50;
    const avgSodhitaEff = Math.round((effPrimary + effJup) / 2);
    if (avgSodhitaEff >= 68) bphsRaw += 4;
    else if (avgSodhitaEff <= 30) bphsRaw -= 5;
    const jupPinda = sodhita.pindaByPlanet?.Jupiter;
    const satPinda = sodhita.pindaByPlanet?.Saturn;
    let pindaNote = '';
    if (jupPinda && satPinda) {
      const avgSodhya = Math.round((jupPinda.sodhyaPinda + satPinda.sodhyaPinda) / 2);
      if (avgSodhya >= 160) bphsRaw += 3;
      else if (avgSodhya <= 85) bphsRaw -= 3;
      pindaNote = ` · Pinda Jup ${jupPinda.rashiPinda}/${jupPinda.grahaPinda}`;
    }
    sodhitaEfficacyNote = ` · Sodhita Efficacy ${avgSodhitaEff}/100${pindaNote}`;
  }

  const jupFromMoon = getWholeSignHouse(jupT.signIndex, moonSignIdx);
  const satFromMoon = getWholeSignHouse(satT.signIndex, moonSignIdx);
  const jupChandraGood = CHANDRA_GOCHARA_FAVORABLE.Jupiter.has(jupFromMoon);
  const satChandraGood = CHANDRA_GOCHARA_FAVORABLE.Saturn.has(satFromMoon);

  // Classical Gochara Vedha (obstruction from Moon)
  const JUP_VEDHA_FROM_MOON: Record<number, number> = { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 };
  const SAT_VEDHA_FROM_MOON: Record<number, number> = { 3: 12, 6: 9, 11: 5 };
  const checkVedhaObstructed = (
    movingPlanet: 'Jupiter' | 'Saturn',
    vedhaHouse: number | undefined,
  ): boolean => {
    if (!vedhaHouse) return false;
    for (const [pid, tp] of Object.entries(sample.planets) as Array<[PlanetId, { signIndex: number }]>) {
      if (pid === movingPlanet) continue;
      if (movingPlanet === 'Saturn' && pid === 'Sun') continue; // classical Sun–Saturn exception
      const pHouse = getWholeSignHouse(tp.signIndex, moonSignIdx);
      if (pHouse === vedhaHouse) return true;
    }
    return false;
  };
  const jupVedhaBlocked = jupChandraGood && checkVedhaObstructed('Jupiter', JUP_VEDHA_FROM_MOON[jupFromMoon]);
  const satVedhaBlocked = satChandraGood && checkVedhaObstructed('Saturn', SAT_VEDHA_FROM_MOON[satFromMoon]);

  if (jupBav >= 5 || jupSav >= 30) bphsRaw += 9;
  else if (jupBav <= 2 || jupSav < 24) bphsRaw -= 6;
  if (satBav >= 5 || satSav >= 30) bphsRaw += 6;
  else if (satBav <= 2 || satSav < 24) bphsRaw -= 6;
  if (jupChandraGood) bphsRaw += jupVedhaBlocked ? 2 : 7;
  if (satChandraGood) bphsRaw += satVedhaBlocked ? 1.5 : 5;
  if (jupVedhaBlocked) bphsExtraNotes.push(`Jup Vedha blocked`);
  if (satVedhaBlocked) bphsExtraNotes.push(`Sat Vedha blocked`);

  // Ashtakavarga Kakshya (3°45' sub-lord bindu 1 vs 0) for Jupiter & Saturn
  const KAKSHYA_ORDER = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon', 'Lagna'];
  const checkKakshyaBindu = (planet: 'Jupiter' | 'Saturn', lon: number, signIdx: number): boolean | null => {
    const kList = natalChart.phase2.ashtakavarga.kakshyaMap?.[planet]?.[signIdx];
    if (!kList) return null;
    const degInSign = ((lon % 30) + 30) % 30;
    const kIdx = Math.min(7, Math.floor(degInSign / 3.75));
    const kLord = KAKSHYA_ORDER[kIdx];
    return kList.includes(kLord);
  };
  const jupKakshya = checkKakshyaBindu('Jupiter', jupT.lon, jupT.signIndex);
  const satKakshya = checkKakshyaBindu('Saturn', satT.lon, satT.signIndex);
  if (jupKakshya === true) { bphsRaw += 4; bphsExtraNotes.push('Jup Kakshya=1'); }
  else if (jupKakshya === false) { bphsRaw -= 4; bphsExtraNotes.push('Jup Kakshya=0'); }
  if (satKakshya === true) { bphsRaw += 2.5; bphsExtraNotes.push('Sat Kakshya=1'); }
  else if (satKakshya === false) { bphsRaw -= 2.5; bphsExtraNotes.push('Sat Kakshya=0'); }

  // Sade Sati (Rising 12th / Peak 1st / Setting 2nd), Ashtama (8th) & Ardhastama (4th), cushioned by satBav >= 5
  if (satBav < 5) {
    if (satFromMoon === 1 || satFromMoon === 8) {
      bphsRaw -= 4;
      bphsExtraNotes.push(satFromMoon === 1 ? 'Sade Sati Peak' : 'Ashtama Shani');
    } else if (satFromMoon === 12 || satFromMoon === 2) {
      bphsRaw -= 2.5;
      bphsExtraNotes.push(satFromMoon === 12 ? 'Sade Sati Rising' : 'Sade Sati Setting');
    } else if (satFromMoon === 4) {
      bphsRaw -= 2.5;
      bphsExtraNotes.push('Ardhastama Shani');
    }
  }

  // Moorthi Nirnaya (Gold / Silver / Copper / Iron Foot from natal Moon)
  const moorthiScore = (hFromMoon: number): { label: string; delta: number } => {
    if (hFromMoon === 1 || hFromMoon === 6 || hFromMoon === 11) return { label: 'Gold', delta: 1.5 };
    if (hFromMoon === 2 || hFromMoon === 5 || hFromMoon === 9) return { label: 'Silver', delta: 0.75 };
    if (hFromMoon === 3 || hFromMoon === 7 || hFromMoon === 10) return { label: 'Copper', delta: 0 };
    return { label: 'Iron', delta: -1.25 };
  };
  const jupMoorthi = moorthiScore(jupFromMoon);
  const satMoorthi = moorthiScore(satFromMoon);
  bphsRaw += jupMoorthi.delta + satMoorthi.delta;
  if (jupMoorthi.label === 'Gold' || satMoorthi.label === 'Iron') {
    bphsExtraNotes.push(`Moorthi Jup:${jupMoorthi.label}/Sat:${satMoorthi.label}`);
  }

  // House-specific Karaka own transit BAV (primary & secondary Karakas — BPHS method)
  const DOMAIN_KARAKA_BAV_PLANET: Record<EventScannerDomainId, SevenPlanetId> = {
    career: 'Sun',
    wealth: 'Jupiter',
    marriage: 'Venus',
    property: 'Mars',
    children: 'Jupiter',
    travel: 'Saturn',
  };
  const DOMAIN_SEC_KARAKA_BAV: Partial<Record<EventScannerDomainId, SevenPlanetId>> = {
    wealth: 'Mercury',
    property: 'Moon',
    children: 'Sun',
  };
  const domKarakaP = DOMAIN_KARAKA_BAV_PLANET[spec.id];
  if (domKarakaP !== 'Jupiter' && domKarakaP !== 'Saturn') {
    const kSign = sample.planets[domKarakaP].signIndex;
    const kBav = natalChart.phase2.ashtakavarga.bhinna[domKarakaP]?.signs[kSign] ?? 4;
    if (kBav >= 5) {
      bphsRaw += 2.5;
      bphsExtraNotes.push(`${domKarakaP} BAV ${kBav}/8`);
    } else if (kBav <= 2) {
      bphsRaw -= 2.5;
      bphsExtraNotes.push(`${domKarakaP} low BAV ${kBav}/8`);
    }
  }
  const secKarakaP = DOMAIN_SEC_KARAKA_BAV[spec.id];
  if (secKarakaP) {
    const skSign = sample.planets[secKarakaP].signIndex;
    const skBav = natalChart.phase2.ashtakavarga.bhinna[secKarakaP]?.signs[skSign] ?? 4;
    if (skBav >= 5) bphsRaw += 1.5;
    else if (skBav <= 2) bphsRaw -= 1.5;
  }

  // Sun / Mars / Mercury / Venus Gochara (fast triggers from natal Moon) with classical Vedha check
  const FAST_VEDHA: Record<'Sun' | 'Mars' | 'Mercury' | 'Venus', Record<number, number>> = {
    Sun: { 3: 9, 6: 12, 10: 4, 11: 5 },
    Mars: { 3: 12, 6: 9, 11: 5 },
    Mercury: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
    Venus: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3 },
  };
  let fastGocharaFav = 0;
  for (const fp of ['Sun', 'Mars', 'Mercury', 'Venus'] as const) {
    const fh = getWholeSignHouse(sample.planets[fp].signIndex, moonSignIdx);
    if (!CHANDRA_GOCHARA_FAVORABLE[fp].has(fh)) continue;
    const vh = FAST_VEDHA[fp][fh];
    const obstructed =
      Boolean(vh) &&
      (Object.entries(sample.planets) as Array<[PlanetId, { signIndex: number }]>).some(([pid, tp]) => {
        if (pid === fp) return false;
        if (fp === 'Sun' && pid === 'Saturn') return false;
        if (fp === 'Mercury' && pid === 'Moon') return false;
        return getWholeSignHouse(tp.signIndex, moonSignIdx) === vh;
      });
    if (!obstructed) fastGocharaFav += 1;
  }
  if (fastGocharaFav >= 3) {
    bphsRaw += 3;
    bphsExtraNotes.push(`Fast Gochara ${fastGocharaFav}/4 fav`);
  } else if (fastGocharaFav === 2) {
    bphsRaw += 1.25;
  } else if (fastGocharaFav === 0) {
    bphsRaw -= 1.5;
  }

  // Explicit Dasha-pati Gochara & Nakshatra activation triggers
  const dashaPatiEval = evaluateDashaPatiGochara({
    natalPlanets: natalChart.planets,
    natalLagnaSignIndex: lagnaIdx,
    targetHouse: spec.primaryCusp,
    dashaLords: { md: mdPlanet, ad: adPlanet, pd: pdPlanet },
    transitPositions: sample.planets,
  });
  bphsRaw += Math.round(dashaPatiEval.netScoreDelta * 0.45);

  // Soft-knee damping curve above 85 (replaces hard 90 cap so strong vs. extraordinary stay distinguishable)
  if (bphsRaw > 85) {
    bphsRaw = 85 + (bphsRaw - 85) * 0.45;
  }

  // Integrate Dasha-lord & planetary transits through Special Drekkanas, Special Navamshas
  // (55th/64th/73rd/88th/108th/Pushkara/Vargottama), Sensitive Points, Special Nakshatras & Gochara/BAV
  const domSensMod = parashariSensitivity.domainModifiers[spec.id];
  const rawSensitiveDelta = parashariSensitivity.baseDelta + (domSensMod?.delta ?? 0);
  const clampedSensitiveDelta = Math.max(-34, Math.min(16, Math.round(rawSensitiveDelta)));
  bphsRaw += clampedSensitiveDelta;

  const topSensHits = parashariSensitivity.hits.slice(0, 8);
  const topSensHighlights = topSensHits
    .filter((h) => h.category !== 'Tara Bala')
    .slice(0, 3)
    .map((h) => `${h.role} ${h.planet}→${h.label}`);
  const leadSensTag = topSensHighlights[0] ?? null;

  const bphsScore = clampScore(bphsRaw);
  const hasSevereDashaTransit = unfavourableDashaHits.some(isSevereDashaLordTransitHit);
  const hasSensitiveTransitFriction =
    hasSevereDashaTransit ||
    severeSlowMoverHits.length > 0 ||
    unfavourableDashaHits.length >= 2 ||
    clampedSensitiveDelta <= -6;
  const bphsLowBavOrCounter =
    jupBav <= 1 || (jupBav <= 2 && satBav <= 2) || bphsCounterHits >= 2;
  const bphsFriction = bphsLowBavOrCounter || hasSensitiveTransitFriction;

  let bphsStatus: EventSystemGateStatus;
  if (bphsScore >= 68 && !bphsFriction) bphsStatus = 'Confirmed';
  else if (bphsFriction && bphsScore >= 46) bphsStatus = 'Mixed / Friction';
  else if (bphsScore >= 52) bphsStatus = 'Supportive';
  else bphsStatus = 'Dormant';

  const frictionPieces: string[] = [];
  if (unfavourableDashaHits.length > 0) {
    frictionPieces.push(
      `Unfavourable Dasha-lord transits: ${unfavourableDashaHits
        .map((h) => `${h.role} ${h.planet} → ${h.label}`)
        .join('; ')}.`,
    );
  }
  if (severeSlowMoverHits.length > 0) {
    frictionPieces.push(
      `Slow-mover transit pressure: ${severeSlowMoverHits
        .map((h) => `${h.planet} → ${h.label}`)
        .join('; ')}.`,
    );
  }
  if (bphsLowBavOrCounter) {
    frictionPieces.push(
      `Low transit Ashtakavarga bindus (Jup ${jupBav}/8, Sat ${satBav}/8) or functional counter-lordships temper pace.`,
    );
  }
  if (frictionPieces.length === 0 && bphsFriction) {
    frictionPieces.push(
      `Watchful sensitive-zone/special-nakshatra transits (${clampedSensitiveDelta} pts) call for extra care.`,
    );
  }
  const bphsFrictionNote = frictionPieces.length > 0 ? frictionPieces.join(' ') : null;
  if (bphsFrictionNote) frictionFlags.push(bphsFrictionNote);

  const sensProofSummary =
    topSensHits.length > 0
      ? `Sensitive Transits (${clampedSensitiveDelta >= 0 ? `+${clampedSensitiveDelta}` : clampedSensitiveDelta} pts): ${topSensHits
          .map((h) => `${h.role} ${h.planet} ${h.label} (${h.delta >= 0 ? `+${h.delta}` : h.delta})`)
          .join('; ')}${domSensMod?.notes.length ? ` | Domain: ${domSensMod.notes.join('; ')}` : ''}`
      : 'Sensitive Transits (0 pts): Active Dasha lords & slow movers clear of 22nd D-3, 55th/64th/73rd/88th/108th D-9, Mrityu/Gandanta & Special Nakshatras';

  const bphsCard: EventSystemVerdictCard = {
    systemId: 'bphs',
    systemName: 'Parashari (BPHS & SAV)',
    status: bphsStatus,
    score: bphsScore,
    shortSignal:
      bphsReasons.length > 0
        ? `${bphsReasons.slice(0, 2).join(' + ')} · Jup BAV ${jupBav}/8${leadSensTag ? ` · ${leadSensTag}` : ` (SAV ${jupSav})`}`
        : leadSensTag
          ? `${leadSensTag} · Jup H${jupFromMoon} & Sat H${satFromMoon} from Moon`
          : `Moderate Dasha alignment · Jup H${jupFromMoon} & Sat H${satFromMoon} from Moon`,
    technicalProof: `Vimshottari ${vim.chainLabel} | Jup in ${jupT.signName} (BAV ${jupBav}/8, SAV ${jupSav}, H${jupFromMoon} from Moon) | Sat in ${satT.signName} (BAV ${satBav}/8, SAV ${satSav}, H${satFromMoon} from Moon)${sodhitaEfficacyNote}${bphsExtraNotes.length > 0 ? ` | ${bphsExtraNotes.join(' · ')}` : ''}${activeBeneficYogas.length > 0 ? ` | Active Yogas: ${activeBeneficYogas.slice(0, 2).map((y) => y.name).join(', ')}` : ''}${jaiminiRajaNote ? ` | ${jaiminiRajaNote}` : ''} | ${sensProofSummary}`,
    frictionNote: bphsFrictionNote,
  };

  // ---------------------------------------------------------------------------
  // SYSTEM 4: BHRIGU NANDI NADI (R.G. Rao 1-5-9 / 2nd / 7th, Retrograde Prev-Sign,
  // Degree-Sequence, Parivartana, Jeeva-Karma, BB, 12-Yr Progression & All-Karaka Nodes)
  // ---------------------------------------------------------------------------
  const BNN_STRONG_SIGNS: Partial<Record<PlanetId, Set<number>>> = {
    Jupiter: new Set([3, 8, 11]), // Cancer (exalt), Sagittarius & Pisces (own)
    Saturn: new Set([6, 9, 10]), // Libra (exalt), Capricorn & Aquarius (own)
  };
  const BNN_ENEMY_SIGNS: Partial<Record<PlanetId, Set<number>>> = {
    Jupiter: new Set([1, 2, 5, 6]), // Taurus, Gemini, Virgo, Libra
    Saturn: new Set([3, 4, 7]), // Cancer, Leo, Scorpio
  };
  const BNN_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury']);
  const BNN_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu']);
  let bnnRaw = 26;
  const bnnLinks: string[] = [];
  const isNadiLink = (transitSign: number, natalSign: number): string | null => {
    const dist = ((natalSign - transitSign + 12) % 12) + 1; // 1=conj, 5/9=trine, 2=forward push, 7=opposite axis
    if (dist === 1) return 'Conjoins';
    if (dist === 5 || dist === 9) return 'Trines (1-5-9)';
    if (dist === 2) return '2nd Forward Push';
    if (dist === 7) return '7th Opposite';
    return null;
  };

  // Detect natal sign exchanges (Parivartana): planet A in B's sign and B in A's sign
  const natalExchangeSign = new Map<PlanetId, number>();
  const signRuledPlanets: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  for (let i = 0; i < signRuledPlanets.length; i++) {
    const pA = signRuledPlanets[i];
    const posA = natalById.get(pA);
    if (!posA) continue;
    const lordOfA = SIGNS[posA.signIndex]?.lord as PlanetId | undefined;
    if (!lordOfA || lordOfA === pA) continue;
    const posB = natalById.get(lordOfA);
    if (!posB) continue;
    const lordOfB = SIGNS[posB.signIndex]?.lord as PlanetId | undefined;
    if (lordOfB === pA) {
      natalExchangeSign.set(pA, posB.signIndex);
      natalExchangeSign.set(lordOfA, posA.signIndex);
    }
  }
  const getNatalEffectiveSigns = (pid: PlanetId, primarySign: number): number[] => {
    const ex = natalExchangeSign.get(pid);
    return ex !== undefined && ex !== primarySign ? [primarySign, ex] : [primarySign];
  };

  // Retrograde planets in classical BNN also activate the previous sign (Vakra rule)
  const jupTransSigns: Array<{ sign: number; mult: number; tag: string }> = [
    { sign: jupT.signIndex, mult: 1.0, tag: '' },
    ...(jupT.speedLon < 0 ? [{ sign: (jupT.signIndex + 11) % 12, mult: 0.6, tag: ' (Vakra prev-sign)' }] : []),
  ];
  const satTransSigns: Array<{ sign: number; mult: number; tag: string }> = [
    { sign: satT.signIndex, mult: 1.0, tag: '' },
    ...(satT.speedLon < 0 ? [{ sign: (satT.signIndex + 11) % 12, mult: 0.6, tag: ' (Vakra prev-sign)' }] : []),
  ];

  // Degree-sequence weighting for exact same-sign conjunction (applying vs separated)
  const sameSignSeqMult = (transitLon: number, natalLon: number): { mult: number; note: string } => {
    const tDeg = transitLon % 30;
    const nDeg = natalLon % 30;
    if (tDeg <= nDeg + 1.5) return { mult: 1.0, note: '' }; // approaching / exact
    return { mult: 0.65, note: ' (separating)' };
  };

  const scorePlanetVsKaraka = (
    planetName: 'Jup' | 'Sat',
    planetId: 'Jupiter' | 'Saturn',
    transitLon: number,
    transitEntries: Array<{ sign: number; mult: number; tag: string }>,
    karakaId: PlanetId,
    karakaSign: number,
    karakaLon: number,
    isPrimary: boolean,
    isExchangeCopy: boolean,
  ) => {
    let bestPts = 0;
    let bestLabel = '';
    for (const te of transitEntries) {
      const link = isNadiLink(te.sign, karakaSign);
      if (!link) continue;
      let base = 0;
      if (planetName === 'Jup') {
        base =
          link === 'Conjoins' || link === 'Trines (1-5-9)'
            ? isPrimary ? 16 : 10
            : link === '2nd Forward Push'
              ? isPrimary ? 10 : 6
              : isPrimary ? 7 : 4;
      } else {
        base =
          link === 'Conjoins' || link === 'Trines (1-5-9)'
            ? isPrimary ? 12 : 8
            : link === '2nd Forward Push'
              ? isPrimary ? 8 : 5
              : isPrimary ? 5 : 3;
      }
      const seq = link === 'Conjoins' && !te.tag ? sameSignSeqMult(transitLon, karakaLon) : { mult: 1.0, note: '' };
      const exMult = isExchangeCopy ? 0.75 : 1.0;
      let pts = Math.round(base * te.mult * seq.mult * exMult);
      if (PLANET_DEBILITATION_SIGN[planetId] === te.sign) pts -= 3;
      else if (BNN_STRONG_SIGNS[planetId]?.has(te.sign)) pts += 3;
      else if (BNN_ENEMY_SIGNS[planetId]?.has(te.sign)) pts -= 2;
      if (pts > bestPts) {
        bestPts = pts;
        bestLabel = `${planetName} ${link} natal ${karakaId}${isExchangeCopy ? ' (Parivartana)' : ''}${te.tag}${seq.note}`;
      }
    }
    if (bestPts > 0) {
      bnnRaw += bestPts;
      bnnLinks.push(bestLabel);
    }
  };

  for (let kIdx = 0; kIdx < spec.bnnKarakas.length; kIdx++) {
    const karakaId = spec.bnnKarakas[kIdx];
    const natalK = natalById.get(karakaId);
    if (!natalK) continue;
    const isPrimary = kIdx === 0;
    const effSigns = getNatalEffectiveSigns(karakaId, natalK.signIndex);
    for (let sIdx = 0; sIdx < effSigns.length; sIdx++) {
      const sVal = effSigns[sIdx];
      const isEx = sIdx > 0;
      scorePlanetVsKaraka('Jup', 'Jupiter', jupT.lon, jupTransSigns, karakaId, sVal, natalK.longitude, isPrimary, isEx);
      scorePlanetVsKaraka('Sat', 'Saturn', satT.lon, satTransSigns, karakaId, sVal, natalK.longitude, isPrimary, isEx);
    }
  }

  // Jeeva (Jupiter) <-> Karma (Saturn) mutual activation bonus
  const natalSat = natalById.get('Saturn');
  const natalJup = natalById.get('Jupiter');
  const jkMutual =
    (natalSat && isNadiLink(jupT.signIndex, natalSat.signIndex) !== null) ||
    (natalJup && isNadiLink(satT.signIndex, natalJup.signIndex) !== null);
  if (jkMutual) {
    bnnRaw += 8;
    bnnLinks.push('Jeeva–Karma (Jup↔Sat) mutual link');
  }

  // 12th-house past/separating check, Natal Karaka Neighbor Quality (1-5-9 & 2nd) & 2nd/12th Kartari
  const primaryBnnPos = natalById.get(spec.bnnKarakas[0]);
  if (primaryBnnPos) {
    const jDistFromNatal = ((jupT.signIndex - primaryBnnPos.signIndex + 12) % 12) + 1;
    const sDistFromNatal = ((satT.signIndex - primaryBnnPos.signIndex + 12) % 12) + 1;
    if (jDistFromNatal === 2) {
      bnnRaw -= 2;
      bnnLinks.push(`Jup past natal ${spec.bnnKarakas[0]} (separating)`);
    }
    if (sDistFromNatal === 2) {
      bnnRaw -= 1.5;
      bnnLinks.push(`Sat past natal ${spec.bnnKarakas[0]} (separating)`);
    }

    // Benefic vs Malefic neighbors in 1-5-9 trines & 2nd forward sign around primary Karaka
    let benefNeighbors = 0;
    let malefNeighbors = 0;
    for (const p of natalChart.planets) {
      if (p.id === primaryBnnPos.id) continue;
      const d = ((p.signIndex - primaryBnnPos.signIndex + 12) % 12) + 1;
      if (d === 1 || d === 5 || d === 9 || d === 2) {
        if (BNN_BENEFICS.has(p.id)) benefNeighbors += 1;
        else if (p.id === 'Saturn' || p.id === 'Rahu' || p.id === 'Ketu') malefNeighbors += 1;
      }
    }
    const neighborMod = Math.max(-4, Math.min(4, (benefNeighbors - malefNeighbors) * 1.5));
    bnnRaw += neighborMod;

    // 2nd/12th Kartari hemming around primary natal Karaka
    const flank12 = (primaryBnnPos.signIndex + 11) % 12;
    const flank2 = (primaryBnnPos.signIndex + 1) % 12;
    const hasBen12 = natalChart.planets.some((p) => p.signIndex === flank12 && BNN_BENEFICS.has(p.id));
    const hasBen2 = natalChart.planets.some((p) => p.signIndex === flank2 && BNN_BENEFICS.has(p.id));
    const hasMal12 = natalChart.planets.some((p) => p.signIndex === flank12 && BNN_MALEFICS.has(p.id));
    const hasMal2 = natalChart.planets.some((p) => p.signIndex === flank2 && BNN_MALEFICS.has(p.id));
    if (hasBen12 && hasBen2) {
      bnnRaw += 3.5;
      bnnLinks.push(`Shubhakartari on natal ${spec.bnnKarakas[0]}`);
    } else if (hasMal12 && hasMal2) {
      bnnRaw -= 3.5;
      bnnLinks.push(`Papakartari on natal ${spec.bnnKarakas[0]}`);
    }
  }

  // 12-Year Jupiter Progression & 30-Year Saturn Progression + BSP Age Triggers
  let ageYearsBnn: number | null = null;
  if (birthDateIso) {
    const birthMs = Date.parse(`${birthDateIso.slice(0, 10)}T00:00:00Z`);
    const sampleMs = Date.parse(`${sample.dateIso.slice(0, 10)}T00:00:00Z`);
    if (Number.isFinite(birthMs) && Number.isFinite(sampleMs) && sampleMs >= birthMs) {
      ageYearsBnn = Math.floor((sampleMs - birthMs) / (365.2425 * 86400000));
    }
  }
  if (ageYearsBnn !== null && natalChart.phase4?.nadi?.jupiterProgression?.length) {
    const progRow = natalChart.phase4.nadi.jupiterProgression.find((row) =>
      row.ages.includes(ageYearsBnn!),
    );
    if (progRow) {
      const hitProgKaraka = spec.bnnKarakas.find((kId) => {
        const nk = natalById.get(kId);
        return nk && isNadiLink(progRow.signIndex, nk.signIndex) !== null;
      });
      if (hitProgKaraka) {
        bnnRaw += 9;
        bnnLinks.push(`12-yr Prog Jup (${progRow.signName}) links ${hitProgKaraka}`);
      }
    }
  }
  if (ageYearsBnn !== null && natalSat) {
    const progSatSign = (natalSat.signIndex + Math.floor((ageYearsBnn % 30) / 2.5)) % 12;
    const hitProgSatKaraka = spec.bnnKarakas.find((kId) => {
      const nk = natalById.get(kId);
      return nk && isNadiLink(progSatSign, nk.signIndex) !== null;
    });
    if (hitProgSatKaraka) {
      bnnRaw += 5;
      bnnLinks.push(`30-yr Prog Sat (${SIGNS[progSatSign].english}) links ${hitProgSatKaraka}`);
    }
  }
  if (ageYearsBnn !== null && natalChart.phase4?.nadi?.bspRules?.length) {
    const matchedBsp = natalChart.phase4.nadi.bspRules.find((rule) => {
      const nums = (rule.triggerDetail.match(/\b\d{1,2}\b/g) ?? []).map(Number);
      const ageMatch = nums.includes(ageYearsBnn!);
      const karakaMatch = rule.planets.some((rp) => spec.bnnKarakas.includes(rp));
      return ageMatch && karakaMatch;
    });
    if (matchedBsp) {
      bnnRaw += 4;
      bnnLinks.push(`BSP age ${ageYearsBnn} trigger`);
    }
  }

  // Bhrigu Bindu activation (Jupiter + Saturn + Rahu/Ketu)
  const bbSignIdx = natalChart.phase4?.nadi?.bhriguBindu?.signIndex;
  let bnnDragNotes: string[] = [];
  if (typeof bbSignIdx === 'number') {
    const jBb = isNadiLink(jupT.signIndex, bbSignIdx);
    if (jBb === 'Conjoins' || jBb === 'Trines (1-5-9)') {
      bnnRaw += 10;
      bnnLinks.push(`Jup ${jBb} Bhrigu Bindu`);
    }
    const sBb = isNadiLink(satT.signIndex, bbSignIdx);
    if (sBb === 'Conjoins' || sBb === 'Trines (1-5-9)') {
      bnnRaw += 6;
      bnnLinks.push(`Sat ${sBb} Bhrigu Bindu${satT.speedLon < 0 ? ' (R)' : ''}`);
    }
    const nBb = rahuT.signIndex === bbSignIdx || ketuT.signIndex === bbSignIdx;
    if (nBb) {
      if (spec.id === 'travel') {
        bnnRaw += 4;
        bnnLinks.push('Rahu/Ketu triggers Bhrigu Bindu (foreign shift)');
      } else {
        bnnRaw -= 4;
        bnnDragNotes.push('Rahu/Ketu crosses Bhrigu Bindu — expect sudden turns.');
      }
    }
  }

  // Rahu/Ketu across ALL domain Karakas (positive foreign trigger for travel; caution elsewhere)
  let nodalPenaltyTotal = 0;
  for (let kIdx = 0; kIdx < spec.bnnKarakas.length; kIdx++) {
    const kId = spec.bnnKarakas[kIdx];
    const kPos = natalById.get(kId);
    if (!kPos) continue;
    const conj = rahuT.signIndex === kPos.signIndex || ketuT.signIndex === kPos.signIndex;
    const trine =
      !conj &&
      (isNadiLink(rahuT.signIndex, kPos.signIndex) === 'Trines (1-5-9)' ||
        isNadiLink(ketuT.signIndex, kPos.signIndex) === 'Trines (1-5-9)');
    if (spec.id === 'travel') {
      if (conj || trine) {
        bnnRaw += conj ? 4 : 2;
        bnnLinks.push(`Nodes ${conj ? 'conjoin' : 'trine'} ${kId} (foreign shift)`);
        break;
      }
    } else if (conj) {
      nodalPenaltyTotal += kIdx === 0 ? 7 : 4;
      bnnDragNotes.push(`Nodal transit over natal ${kId} brings sudden pivots—stay flexible.`);
    } else if (trine) {
      nodalPenaltyTotal += kIdx === 0 ? 3 : 2;
    }
  }
  bnnRaw -= Math.min(12, nodalPenaltyTotal);

  // Node Direction (rare Direct motion) & Nodal Transit Dispositor strength
  if (rahuT.speedLon >= 0) {
    if (spec.id === 'travel') {
      bnnRaw += 2;
      bnnLinks.push('Nodes Direct (foreign breakthrough)');
    } else {
      bnnRaw -= 2;
      bnnDragNotes.push('Rahu/Ketu stationing direct — expect sudden shifts.');
    }
  }
  const rahuDispId = SIGNS[rahuT.signIndex]?.lord as PlanetId | undefined;
  if (rahuDispId && rahuDispId !== 'Rahu' && rahuDispId !== 'Ketu') {
    const rDispT = sample.planets[rahuDispId];
    if (PLANET_DEBILITATION_SIGN[rahuDispId] === rDispT.signIndex) {
      bnnRaw -= 2;
    } else if (BNN_STRONG_SIGNS[rahuDispId]?.has(rDispT.signIndex)) {
      bnnRaw += 2;
    }
  }

  // Check if active MD/AD lord is a domain Karaka currently afflicted by Rahu/Ketu conjunction or debilitation in transit
  const bnnKarakaSet = new Set<PlanetId>(spec.bnnKarakas);
  for (const dl of [mdPlanet, adPlanet]) {
    if (!dl || !bnnKarakaSet.has(dl) || dl === 'Rahu' || dl === 'Ketu') continue;
    const dlT = sample.planets[dl];
    if (
      (dlT.signIndex === rahuT.signIndex || dlT.signIndex === ketuT.signIndex) &&
      spec.id !== 'travel'
    ) {
      bnnRaw -= 5;
      bnnDragNotes.push(`Transiting Karaka ${dl} conjoins Rahu/Ketu axis.`);
    } else if (PLANET_DEBILITATION_SIGN[dl] === dlT.signIndex) {
      bnnRaw -= 4;
    }
  }
  bnnDragNotes = Array.from(new Set(bnnDragNotes));

  bnnRaw += bnnDashaTransitDeliveryDrag;
  // Soft-knee damping curve above 85 so peak windows stay cleanly separated
  const dampedBnnRaw = bnnRaw > 85 ? 85 + (bnnRaw - 85) * 0.45 : bnnRaw;
  const bnnScore = clampScore(dampedBnnRaw);
  const bnnFriction = bnnDragNotes.length > 0;
  let bnnStatus: EventSystemGateStatus;
  if (bnnScore >= 68 && !bnnFriction) bnnStatus = 'Confirmed';
  else if (bnnFriction && bnnScore >= 50) bnnStatus = 'Mixed / Friction';
  else if (bnnScore >= 50) bnnStatus = 'Supportive';
  else bnnStatus = 'Dormant';

  const bnnFrictionNote = bnnFriction ? bnnDragNotes.join(' ') : null;
  if (bnnFrictionNote) frictionFlags.push(bnnFrictionNote);

  const bnnCard: EventSystemVerdictCard = {
    systemId: 'bnn',
    systemName: 'Bhrigu Nandi Nadi',
    status: bnnStatus,
    score: bnnScore,
    shortSignal:
      bnnLinks.length > 0
        ? bnnLinks.slice(0, 2).join(' · ')
        : `No 1-5-9/2/7 link onto natal ${spec.bnnKarakas.slice(0, 2).join('/')}`,
    technicalProof: `12-yr Jup (${jupT.signName}${jupT.speedLon < 0 ? ' R' : ''}) & 30-yr Sat (${satT.signName}${satT.speedLon < 0 ? ' R' : ''}) vs Karakas (${spec.bnnKarakas.join(', ')}): ${bnnLinks.join('; ') || 'Background transit'}`,
    frictionNote: bnnFrictionNote,
  };

  // ---------------------------------------------------------------------------
  // APPLYING VS. SEPARATING EXACT-ORB ASPECT MOTION WEIGHTING (SPEED-AWARE)
  // ---------------------------------------------------------------------------
  // Uses planetary speedLon to reward tight applying aspects to domain Karakas/Cusp
  // and slightly discount wide separating aspects, improving peak date precision.
  const evaluateExactAspectMotion = (
    transitLon: number,
    transitSpeed: number,
    targetLon: number,
    aspectAngles: number[],
    maxOrbDeg: number,
  ): number => {
    let best = 0;
    for (const angle of aspectAngles) {
      const exactPoint = normalizeDegrees(targetLon + angle);
      let diff = normalizeDegrees(exactPoint - transitLon);
      if (diff > 180) diff -= 360; // positive = transit still approaching exactPoint when moving direct
      const orb = Math.abs(diff);
      if (orb > maxOrbDeg) continue;
      const tightness = 1 - orb / maxOrbDeg; // 0..1
      const isApplying =
        Math.abs(transitSpeed) < 0.002
          ? true // stationary exact hit is extra potent
          : (transitSpeed > 0 && diff > 0) || (transitSpeed < 0 && diff < 0);
      const val = isApplying ? 2.6 * tightness : -1.0 * (1 - tightness);
      if (Math.abs(val) > Math.abs(best)) best = val;
    }
    return best;
  };

  const primaryCuspLon =
    natalChart.phase3.kp.cusps.find((c) => c.house === spec.primaryCusp)?.longitude ??
    normalizeDegrees((natalChart.ascendant.signIndex + spec.primaryCusp - 1) * 30 + 15);
  const primaryKarakaLon = natalById.get(spec.bnnKarakas[0])?.longitude ?? primaryCuspLon;

  const jupMotionCusp = evaluateExactAspectMotion(
    jupT.lon,
    jupT.speedLon,
    primaryCuspLon,
    [0, 120, 180, 240],
    8,
  );
  const jupMotionKaraka = evaluateExactAspectMotion(
    jupT.lon,
    jupT.speedLon,
    primaryKarakaLon,
    [0, 120, 240],
    8,
  );
  const satMotionCusp = evaluateExactAspectMotion(
    satT.lon,
    satT.speedLon,
    primaryCuspLon,
    [0, 60, 180, 270],
    6,
  );
  const aspectMotionDelta = Math.max(
    -3,
    Math.min(4, Math.round((jupMotionCusp + jupMotionKaraka * 0.7 + satMotionCusp * 0.6) * 10) / 10),
  );

  // ---------------------------------------------------------------------------
  // MASTER CONVERGENCE INDEX & VERDICT
  // ---------------------------------------------------------------------------
  const verdicts = [kpCard, jaiminiCard, bphsCard, bnnCard];
  const systemsAgreeing = verdicts.filter(
    (v) => v.status === 'Confirmed' || v.status === 'Supportive',
  ).length;
  const confirmedCount = verdicts.filter((v) => v.status === 'Confirmed').length;

  // Dasha Sandhi / Chidra & Three-Gate Activation evaluation
  const dashaSandhiChidra = detectDashaSandhiChidra(vim.md, vim.ad, sample.dateIso);
  const activationScore = clampScore(
    32 +
      Math.min(26, bphsDashaDirectSupport) +
      Math.min(22, kpOverlapWeight * 6) +
      (activeBeneficYogas.length > 0 ? 10 : 0) +
      (jaiminiRajaBonus > 0 ? 8 : 0) +
      (karakaBonus > 0 ? 10 : 0),
  );
  const activationPassed =
    activationScore >= 46 &&
    (bphsDashaDirectSupport > 0 || kpOverlapLabels.length > 0 || karakaBonus > 0);

  // Weighted master signal index: uses learned domain weights when reliable, otherwise SCANNER_SCORE_CONFIG.fallbackWeights
  const w = domainWeights ?? SCANNER_SCORE_CONFIG.fallbackWeights;
  const weightedBase =
    kpScore * w.kp +
    jaiminiScore * w.jaimini +
    bphsScore * w.parashari +
    bnnScore * w.transit;
  const consensusBonus =
    systemsAgreeing === 4
      ? SCANNER_SCORE_CONFIG.consensusBonus.all4
      : systemsAgreeing === 3
        ? SCANNER_SCORE_CONFIG.consensusBonus.three
        : confirmedCount >= 2
          ? SCANNER_SCORE_CONFIG.consensusBonus.twoConfirmed
          : 0;
  let convergenceScore = clampScore(
    weightedBase + consensusBonus + aspectMotionDelta + tithiPraveshaDelta,
  );

  // Enforce Promise -> Activation -> Trigger cap at sample level too
  const { promise: promiseCap, activation: activationCap, sandhi: sandhiCap } =
    SCANNER_SCORE_CONFIG.gateCaps;
  if (!natalPromise.promisePassed && convergenceScore > promiseCap) {
    convergenceScore = promiseCap;
  } else if (!activationPassed && convergenceScore > activationCap) {
    convergenceScore = activationCap;
  } else if (dashaSandhiChidra.isSandhiOrChidra && convergenceScore > sandhiCap) {
    convergenceScore = sandhiCap;
  }

  const hasFriction = frictionFlags.length > 0 || dashaSandhiChidra.isSandhiOrChidra;
  const verdict = classifyEventVerdict({
    systemsAgreeing,
    convergenceScore,
    frictionCount: frictionFlags.length,
    hasSevereDashaTransit: severeSlowMoverHits.length > 0,
    natalPromisePassed: natalPromise.promisePassed,
    activationPassed,
    isSandhiOrChidra: dashaSandhiChidra.isSandhiOrChidra,
    kpStatus,
    bphsStatus: bphsCard.status,
  });

  return {
    point: {
      dateIso: sample.dateIso,
      monthLabel: sample.monthLabel,
      vimshottariChain: vim.chainLabel,
      charaChain: chara.chainLabel,
      convergenceScore,
      systemsAgreeing,
      verdict,
      hasFriction,
      kpScore,
      jaiminiScore,
      bphsScore,
      bnnScore,
      jupiterSign: jupT.signName,
      saturnSign: satT.signName,
      parashariSensitiveDelta: clampedSensitiveDelta,
      parashariTransitHighlights: topSensHighlights,
      aspectMotionDelta,
    },
    verdicts,
    frictionFlags,
    parashariSensitiveDelta: clampedSensitiveDelta,
    parashariSensitiveHits: parashariSensitivity.hits,
    unfavourableDashaHits,
    severeSlowMoverHits,
    bphsLowBavOrCounter,
    systemFriction: {
      kp: kpFriction,
      jaimini: jaiminiHasFriction,
      bphs: bphsFriction,
      bnn: bnnFriction,
    },
    dtConfirmedAny: dtPrimaryConfirmed || dtSecConfirmed,
    dashaPatiTriggers: dashaPatiEval.triggers,
    dashaSandhiChidra,
    activationScore,
    activationPassed,
    kpOverlapCount: kpOverlapLabels.length,
  };
}

function buildWindowTakeaway(
  spec: DomainSpec,
  peakVerdict: EventWindowMasterVerdict,
  systemsAgreeing: number,
  verdicts: EventSystemVerdictCard[],
  frictionFlags: string[],
  dateRangeLabel: string,
): { headline: string; plainEnglishTakeaway: string } {
  const agreeingNames = verdicts
    .filter((v) => v.status === 'Confirmed' || v.status === 'Supportive')
    .map((v) => v.systemName.split(' ')[0]);
  const topSystem = [...verdicts].sort((a, b) => b.score - a.score)[0];

  const headline =
    peakVerdict === 'Peak Convergence'
      ? `High-conviction ${spec.shortLabel.toLowerCase()} convergence (${systemsAgreeing}/4 systems)`
      : peakVerdict === 'Strong Window'
        ? `Supportive ${spec.shortLabel.toLowerCase()} window led by ${topSystem.systemName}`
        : peakVerdict === 'Background / Prep'
          ? `Quieter ${spec.shortLabel.toLowerCase()} consolidation & preparation phase`
          : `Active ${spec.shortLabel.toLowerCase()} push with friction checkpoints`;

  const s1 =
    peakVerdict === 'Peak Convergence'
      ? `Between ${dateRangeLabel}, ${systemsAgreeing} of 4 classical systems (${agreeingNames.join(', ')}) align simultaneously for ${spec.practicalOutcome}.`
      : peakVerdict === 'Strong Window'
        ? `Across ${dateRangeLabel}, ${agreeingNames.join(' and ')} open a constructive corridor for ${spec.practicalOutcome}.`
        : peakVerdict === 'Background / Prep'
          ? `Between ${dateRangeLabel}, multi-system timing signals stay below peak breakout thresholds for ${spec.practicalOutcome}, favoring steady groundwork and quiet consolidation.`
          : `During ${dateRangeLabel}, strong momentum appears for ${spec.practicalOutcome}, but opposing factors ask for tighter execution discipline.`;

  const s2 =
    peakVerdict === 'Background / Prep'
      ? `${topSystem.systemName} carries the clearest baseline (${topSystem.shortSignal}), while other traditions remain in background mode.`
      : `${topSystem.systemName} leads this window (${topSystem.shortSignal}), backed by ${
          verdicts.find((v) => v.systemId !== topSystem.systemId && v.score >= 52)?.shortSignal ??
          'steady background transit support'
        }.`;

  const s3 =
    frictionFlags.length > 0
      ? `Watch for friction: ${spec.frictionAdvice}.`
      : peakVerdict === 'Background / Prep'
        ? `Use this lower-noise stretch to prepare plans and build readiness ahead of your next strong convergence corridor.`
        : `Low counter-house resistance makes this an ideal window to finalize commitments and step forward decisively.`;

  return {
    headline,
    plainEnglishTakeaway: `${s1} ${s2} ${s3}`,
  };
}

function rankWindowsByConviction(windows: EventDetectedWindow[]): EventDetectedWindow[] {
  const rank = (v: EventWindowMasterVerdict) =>
    v === 'Peak Convergence' ? 3 : v === 'Strong Window' ? 2 : v === 'Conditional / Friction' ? 1 : 0;
  return [...windows].sort((a, b) => {
    if (rank(b.verdict) !== rank(a.verdict)) return rank(b.verdict) - rank(a.verdict);
    if (b.convergenceScore !== a.convergenceScore) {
      return b.convergenceScore - a.convergenceScore;
    }
    return a.startDateIso.localeCompare(b.startDateIso);
  });
}

function buildDomainMasterForecast(params: {
  spec: DomainSpec;
  horizonYears: EventScannerHorizonYears;
  natalPromise: ReturnType<typeof evaluateDomainNatalPromise>;
  windows: EventDetectedWindow[];
  startDateIso: string;
  endDateIso: string;
}): string {
  const { spec, horizonYears, natalPromise, windows, startDateIso, endDateIso } = params;
  const actionable = rankWindowsByConviction(
    windows.filter((w) => w.verdict !== 'Background / Prep'),
  );
  const best = actionable[0] ?? null;
  const peakCount = actionable.filter((w) => w.verdict === 'Peak Convergence').length;
  const frictionCount = actionable.filter((w) => w.verdict === 'Conditional / Friction').length;

  const promisePhrase =
    natalPromise.verdict === 'Strong Natal Promise'
      ? 'a strong natal promise'
      : natalPromise.verdict === 'Moderate / Conditional'
        ? 'a moderate, conditional natal promise'
        : 'a mixed natal promise that rewards persistence';

  const s1 = `Over the next ${horizonYears} year${horizonYears > 1 ? 's' : ''} (${startDateIso.slice(0, 4)}–${endDateIso.slice(0, 4)}), your ${spec.label.toLowerCase()} outlook rests on ${promisePhrase} (${natalPromise.cslPlanet} as H${spec.primaryCusp} Cusp Sub-Lord).`;

  if (!best) {
    const s2 = `Across all sampled dates, no single window reaches multi-system convergence above the action threshold, pointing to gradual, self-paced progress rather than abrupt external turning points.`;
    const s3 = `Use this quieter cycle to build foundations, refine skills, and strengthen readiness before Jupiter and Saturn next align over your H${spec.primaryCusp} axis.`;
    const s4 = `Inspecting individual Pratyantardasha shifts or extending the horizon to 5 years will reveal the next major planetary handoff.`;
    return `${s1} ${s2} ${s3} ${s4}`;
  }

  const s2 = `The standout corridor arrives around ${formatDateRangeShort(best.startDateIso, best.endDateIso)} (peaking near ${best.peakDateIso}), where ${best.systemsAgreeing}/4 classical traditions align at Signal Index ${best.convergenceScore}/100 under ${best.vimshottariChain}.`;
  const s3 =
    peakCount > 1
      ? `You have ${peakCount} high-conviction peak windows across this horizon—ideal for sequencing major commitments rather than rushing everything into one month.`
      : `Outside this lead corridor, ${actionable.length - 1 > 0 ? `${actionable.length - 1} secondary active window${actionable.length - 1 > 1 ? 's' : ''} provide useful follow-through checkpoints` : 'the surrounding months work best for preparation and groundwork'}.`;
  const s4 =
    frictionCount > 0 || best.frictionFlags.length > 0
      ? `Because counter-house or Argala friction surfaces during parts of the scan, ${spec.frictionAdvice}.`
      : `With minimal classical obstruction across KP, Jaimini, BPHS, and Nadi, well-prepared moves during your peak dates face unusually clear tailwinds.`;

  return `${s1} ${s2} ${s3} ${s4}`;
}

/**
 * Evaluates a single high-resolution transit instant (daily or 6-hour refinement pass)
 * for a given domain, returning its convergence score plus whether transiting Moon
 * hits a domain-specific trigger (supportive house or CSL star/sub lock).
 */
export function evaluateRefinedDomainInstant(params: {
  natalChart: CalculationResult;
  domainId: EventScannerDomainId;
  sample: EventScannerTransitSample;
}): {
  convergenceScore: number;
  systemsAgreeing: number;
  moonTrigger: EventMoonTrigger | null;
} {
  const { natalChart, domainId, sample } = params;
  const spec = EVENT_SCANNER_DOMAINS.find((d) => d.id === domainId) ?? EVENT_SCANNER_DOMAINS[0];
  const { profiles: kpProfiles } = buildCanonicalKpPlanetMap(natalChart);
  const vimSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari');
  const charaSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'chara');
  const sp = resolveSensitivePointsFromCalc(natalChart);
  const divisionalArudhas = computeDivisionalArudhasAndUlSequence(
    natalChart.ascendant,
    natalChart.planets,
    natalChart.phase3.jaimini,
  );
  const natalPromise = evaluateDomainNatalPromise(natalChart, kpProfiles, spec);

  const vim = resolvePeriodChainOnDate(vimSystem, sample.dateIso);
  const chara = resolvePeriodChainOnDate(charaSystem, sample.dateIso);
  const mdPlanet = vim.md ? extractPlanetFromDashaLord(vim.md.lord, vim.md.subLabel) : null;
  const adPlanet = vim.ad ? extractPlanetFromDashaLord(vim.ad.lord, vim.ad.subLabel) : null;
  const pdPlanet = vim.pd ? extractPlanetFromDashaLord(vim.pd.lord, vim.pd.subLabel) : null;

  const parashariSensitivity = evaluateSampleParashariSensitivity({
    natalChart,
    sp,
    sample,
    mdPlanet,
    adPlanet,
    pdPlanet,
  });

  const evalRes = evaluateSampleForDomain({
    natalChart,
    kpProfiles,
    spec,
    natalPromise,
    sample,
    vim,
    chara,
    parashariSensitivity,
    divisionalArudhas,
  });

  // Fast Moon trigger detection: Moon transiting primary/supportive house AND in star/sub of CSL or MD/AD lord
  const moonT = sample.planets.Moon;
  const moonHouseFromLagna = getWholeSignHouse(moonT.signIndex, natalChart.ascendant.signIndex);
  const moonNak = getNakshatraInfo(moonT.lon);
  const moonKp = resolveKpLords(moonT.lon);
  const triggerLords = new Set<PlanetId>([natalPromise.cslPlanet]);
  if (mdPlanet) triggerLords.add(mdPlanet);
  if (adPlanet) triggerLords.add(adPlanet);

  let moonTrigger: EventMoonTrigger | null = null;
  if (
    moonHouseFromLagna === spec.primaryCusp ||
    (spec.supportiveHouses.includes(moonHouseFromLagna) &&
      (triggerLords.has(moonKp.starLord) || triggerLords.has(moonKp.subLord)))
  ) {
    const reasons: string[] = [];
    if (moonHouseFromLagna === spec.primaryCusp) {
      reasons.push(`Moon transits H${spec.primaryCusp} (${moonT.signName})`);
    } else {
      reasons.push(`Moon in supportive H${moonHouseFromLagna} (${moonT.signName})`);
    }
    if (triggerLords.has(moonKp.starLord)) {
      reasons.push(`Star of ${moonKp.starLord}`);
    } else if (triggerLords.has(moonKp.subLord)) {
      reasons.push(`Sub of ${moonKp.subLord}`);
    }
    moonTrigger = {
      dateIso: sample.dateIso,
      signName: moonT.signName,
      nakshatraName: moonNak.nakshatraName,
      reason: reasons.join(' · '),
    };
  }

  return {
    convergenceScore: evalRes.point.convergenceScore,
    systemsAgreeing: evalRes.point.systemsAgreeing,
    moonTrigger,
  };
}

/**
 * Pure deterministic 4-System Future Event Timing Scanner.
 * Evaluates all 6 life domains across pre-computed Swiss Ephemeris transit samples.
 */
export function buildFutureEventScanReport(params: {
  natalChart: CalculationResult;
  startDateIso: string;
  endDateIso: string;
  horizonYears: EventScannerHorizonYears;
  stepDays: number;
  ayanamsaName: string;
  samples: EventScannerTransitSample[];
  slowPlanetStations?: EventSlowPlanetStation[];
  eclipseWindows?: EventEclipseWindow[];
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  tithiPravesha?: TithiPraveshaResult | null;
  birthDateIso?: string;
}): FutureEventScanResult {
  const {
    natalChart,
    startDateIso,
    endDateIso,
    horizonYears,
    ayanamsaName,
    samples,
    slowPlanetStations = [],
    eclipseWindows = [],
    learnedDomainWeights = null,
    tithiPravesha = null,
    birthDateIso,
  } = params;
  const birthTimeStability = evaluateBirthTimeStability(natalChart);

  const { profiles: kpProfiles } = buildCanonicalKpPlanetMap(natalChart);
  const vimSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari');
  const charaSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'chara');
  const sp = resolveSensitivePointsFromCalc(natalChart);
  const divisionalArudhas = computeDivisionalArudhasAndUlSequence(
    natalChart.ascendant,
    natalChart.planets,
    natalChart.phase3.jaimini,
  );

  // Cache BPHS Vol 1 & 2 dasha rules analysis per distinct MD/AD/PD triplet for fast scanning
  const bphsTripletCache = new Map<string, DashaBphsAnalysis>();

  // Precompute Dasha chains and Parashari sensitive-zone/navamsha/drekkana/nakshatra transits ONCE per sample date
  const precomputedSamples = samples.map((sample) => {
    const vim = resolvePeriodChainOnDate(vimSystem, sample.dateIso);
    const chara = resolvePeriodChainOnDate(charaSystem, sample.dateIso);
    const mdPlanet = vim.md ? extractPlanetFromDashaLord(vim.md.lord, vim.md.subLabel) : null;
    const adPlanet = vim.ad ? extractPlanetFromDashaLord(vim.ad.lord, vim.ad.subLabel) : null;
    const pdPlanet = vim.pd ? extractPlanetFromDashaLord(vim.pd.lord, vim.pd.subLabel) : null;
    const parashariSensitivity = evaluateSampleParashariSensitivity({
      natalChart,
      sp,
      sample,
      mdPlanet,
      adPlanet,
      pdPlanet,
    });
    let bphsDashaAnalysis: DashaBphsAnalysis | null = null;
    if (mdPlanet) {
      const key = `${mdPlanet}-${adPlanet ?? ''}-${pdPlanet ?? ''}`;
      let cached = bphsTripletCache.get(key);
      if (!cached) {
        cached = buildBphsDashaAnalysis({
          natalChart,
          level: pdPlanet ? 'pratyantar' : adPlanet ? 'antar' : 'maha',
          mdPlanet,
          adPlanet,
          pdPlanet,
          transitOverlays: [],
          transitPlanets: [],
          transitDate: sample.dateIso,
        });
        bphsTripletCache.set(key, cached);
      }
      bphsDashaAnalysis = cached;
    }
    return { sample, vim, chara, parashariSensitivity, bphsDashaAnalysis };
  });

  const domainMetaList = EVENT_SCANNER_DOMAINS.map((spec) => {
    const natalPromise = evaluateDomainNatalPromise(natalChart, kpProfiles, spec);
    const resolvedW = resolveDomainPillarWeights(
      spec.label,
      learnedDomainWeights,
      SCANNER_SCORE_CONFIG.fallbackWeights,
    );
    const primaryLord = SIGNS[(natalChart.ascendant.signIndex + spec.primaryCusp - 1) % 12].lord;
    let activeTpDelta = 0;
    let tpStartIso = startDateIso;
    let tpEndIso = addDaysIsoUtc(startDateIso, 365);
    let tithiPraveshaAlignment: string | undefined;
    if (tithiPravesha) {
      const agr = tithiPravesha.tajikaCrossCheck.agreementLevel;
      if (agr === 'Aligned') activeTpDelta += 3;
      else if (agr === 'Divergent') activeTpDelta -= 3;
      if (
        tithiPravesha.vaaraLord === primaryLord ||
        tithiPravesha.vaaraLordHouse === spec.primaryCusp ||
        spec.supportiveHouses.includes(tithiPravesha.vaaraLordHouse)
      ) {
        activeTpDelta += 2;
      }
      tpStartIso = tithiPravesha.returnUtcIso?.slice(0, 10) || startDateIso;
      tpEndIso = tithiPravesha.nextReturnUtcIso?.slice(0, 10) || addDaysIsoUtc(tpStartIso, 365);
      tithiPraveshaAlignment = `TP ${tithiPravesha.varshaYear}: ${agr} vs Tajika · Varesha ${tithiPravesha.vaaraLord} (H${tithiPravesha.vaaraLordHouse})`;
    }
    const tpDeltaForDate = (dateIso: string): number =>
      tithiPravesha && dateIso >= tpStartIso && dateIso < tpEndIso ? activeTpDelta : 0;

    return { spec, natalPromise, resolvedW, tpDeltaForDate, tithiPraveshaAlignment };
  });

  const domains: EventDomainScanReport[] = domainMetaList.map(
    ({ spec, natalPromise, resolvedW, tpDeltaForDate, tithiPraveshaAlignment }) => {
      const evaluated = precomputedSamples.map(
        ({ sample, vim, chara, parashariSensitivity, bphsDashaAnalysis }) => ({
          sample,
          ...evaluateSampleForDomain({
            natalChart,
            kpProfiles,
            spec,
            natalPromise,
            sample,
            vim,
            chara,
            parashariSensitivity,
            bphsDashaAnalysis,
            domainWeights: resolvedW.usedLearned ? resolvedW.weights : null,
            tithiPraveshaDelta: tpDeltaForDate(sample.dateIso),
            birthDateIso,
            divisionalArudhas,
          }),
        }),
      );

    const timelineSamples = evaluated.map((e) => e.point);

    // Partition ALL sampled dates chronologically into contiguous, gap-free windows
    // spanning 100% of [startDateIso .. endDateIso] (including Background / Prep phases).
    type EvaluatedItem = (typeof evaluated)[number];
    const clusters: EvaluatedItem[][] = [];
    let currentCluster: EvaluatedItem[] = [];
    const mdAdKey = (chain: string): string => chain.split(' → ').slice(0, 2).join(' → ');

    for (const item of evaluated) {
      if (currentCluster.length > 0) {
        const prev = currentCluster[currentCluster.length - 1];
        const verdictChanged = prev.point.verdict !== item.point.verdict;
        const antarChanged =
          mdAdKey(prev.point.vimshottariChain) !== mdAdKey(item.point.vimshottariChain);
        const spanDays =
          (Date.parse(item.sample.dateIso) - Date.parse(currentCluster[0].sample.dateIso)) /
          86400000;
        if (verdictChanged || antarChanged || spanDays > 210) {
          clusters.push(currentCluster);
          currentCluster = [];
        }
      }
      currentCluster.push(item);
    }
    if (currentCluster.length > 0) clusters.push(currentCluster);

    const allWindows: EventDetectedWindow[] = clusters.map((cluster, idx) => {
      // Pick the peak sample (highest convergenceScore, tie-break by systemsAgreeing)
      const peakItem = [...cluster].sort((a, b) => {
        if (b.point.convergenceScore !== a.point.convergenceScore) {
          return b.point.convergenceScore - a.point.convergenceScore;
        }
        return b.point.systemsAgreeing - a.point.systemsAgreeing;
      })[0];

      const startIso = idx === 0 ? startDateIso : cluster[0].sample.dateIso;
      const nextClusterStart = clusters[idx + 1]?.[0]?.sample.dateIso;
      const rawEndIso = nextClusterStart ? addDaysIsoUtc(nextClusterStart, -1) : endDateIso;
      const endIso = rawEndIso < startIso ? startIso : rawEndIso;
      const dateRangeLabel = formatDateRangeShort(startIso, endIso);
      const firstSampleIso = cluster[0].sample.dateIso;
      const lastSampleIso = cluster[cluster.length - 1].sample.dateIso;

      const formatTransitSpan = (firstDate: string, lastDate: string): string => {
        if (cluster.length <= 1) return '';
        if (firstDate === firstSampleIso && lastDate === lastSampleIso) return ' (full period)';
        if (firstDate === lastDate) return ` (${formatMonthDayShort(firstDate)})`;
        return ` (${formatMonthDayShort(firstDate)}–${formatMonthDayShort(lastDate)})`;
      };

      // 1. Aggregate ALL unfavourable Dasha-lord transits occurring at any date in this period
      type PeriodTransitAcc = {
        hit: ParashariSensitiveTransitHit;
        firstDate: string;
        lastDate: string;
        count: number;
        worstDelta: number;
      };
      const dashaTransitMap = new Map<string, PeriodTransitAcc>();
      const slowTransitMap = new Map<string, PeriodTransitAcc>();
      const allPeriodSensMap = new Map<string, PeriodTransitAcc>();
      let samplesWithDashaTransitFriction = 0;

      const normalizeTransitLabel = (label: string): string =>
        label.replace(/\s+\d{1,2}°\d{2}'/g, '');

      for (const item of cluster) {
        if (item.unfavourableDashaHits.length > 0) samplesWithDashaTransitFriction += 1;

        for (const h of item.unfavourableDashaHits) {
          const cleanLabel = normalizeTransitLabel(h.label);
          const key = `${h.role}|${h.planet}|${cleanLabel}`;
          const prev = dashaTransitMap.get(key);
          if (!prev) {
            dashaTransitMap.set(key, {
              hit: { ...h, label: cleanLabel },
              firstDate: item.sample.dateIso,
              lastDate: item.sample.dateIso,
              count: 1,
              worstDelta: h.delta,
            });
          } else {
            prev.lastDate = item.sample.dateIso;
            prev.count += 1;
            if (h.delta < prev.worstDelta) prev.worstDelta = h.delta;
          }
        }

        for (const h of item.severeSlowMoverHits) {
          const cleanLabel = normalizeTransitLabel(h.label);
          const key = `${h.planet}|${cleanLabel}`;
          const prev = slowTransitMap.get(key);
          if (!prev) {
            slowTransitMap.set(key, {
              hit: { ...h, label: cleanLabel },
              firstDate: item.sample.dateIso,
              lastDate: item.sample.dateIso,
              count: 1,
              worstDelta: h.delta,
            });
          } else {
            prev.lastDate = item.sample.dateIso;
            prev.count += 1;
            if (h.delta < prev.worstDelta) prev.worstDelta = h.delta;
          }
        }

        for (const h of item.parashariSensitiveHits) {
          const cleanLabel = normalizeTransitLabel(h.label);
          const key = `${h.role}|${h.planet}|${cleanLabel}`;
          const prev = allPeriodSensMap.get(key);
          if (!prev) {
            allPeriodSensMap.set(key, {
              hit: { ...h, label: cleanLabel },
              firstDate: item.sample.dateIso,
              lastDate: item.sample.dateIso,
              count: 1,
              worstDelta: h.delta,
            });
          } else {
            prev.lastDate = item.sample.dateIso;
            prev.count += 1;
            if (Math.abs(h.delta) > Math.abs(prev.worstDelta)) prev.worstDelta = h.delta;
          }
        }
      }

      const roleOrder = (r: string) => (r === 'MD' ? 0 : r === 'AD' ? 1 : r === 'PD' ? 2 : 3);
      const sortedDashaTransits = Array.from(dashaTransitMap.values()).sort((a, b) => {
        if (roleOrder(a.hit.role) !== roleOrder(b.hit.role)) {
          return roleOrder(a.hit.role) - roleOrder(b.hit.role);
        }
        if (a.firstDate !== b.firstDate) return a.firstDate.localeCompare(b.firstDate);
        return a.worstDelta - b.worstDelta;
      });
      const sortedSlowTransits = Array.from(slowTransitMap.values()).sort((a, b) => {
        if (a.firstDate !== b.firstDate) return a.firstDate.localeCompare(b.firstDate);
        return a.worstDelta - b.worstDelta;
      });

      // Collect deduplicated individual friction sentences across KP, Jaimini, and BNN
      const splitUniqueSentences = (rawNotes: Array<string | null | undefined>): string[] => {
        const out: string[] = [];
        const seen = new Set<string>();
        for (const raw of rawNotes) {
          if (!raw) continue;
          const parts = raw.split(/(?<=\.)\s+/).map((s) => s.trim()).filter(Boolean);
          for (const part of parts) {
            if (!seen.has(part)) {
              seen.add(part);
              out.push(part);
            }
          }
        }
        return out;
      };

      const rawKpSentences = splitUniqueSentences(
        cluster.map((c) => c.verdicts.find((v) => v.systemId === 'kp')?.frictionNote),
      );
      // Merge multiple KP counter-house sentences into one unified counter-house list if present
      const kpCounterHouseNums = new Set<number>();
      let hasKpCounterCsl = false;
      const kpOtherSentences: string[] = [];
      for (const s of rawKpSentences) {
        if (s.startsWith('KP counter-houses (')) {
          if (s.includes('CSL friction')) hasKpCounterCsl = true;
          const matches = s.match(/H(\d+)/g) ?? [];
          for (const m of matches) kpCounterHouseNums.add(Number(m.slice(1)));
        } else {
          kpOtherSentences.push(s);
        }
      }
      const kpPeriodNotes: string[] = [];
      if (kpCounterHouseNums.size > 0 || hasKpCounterCsl) {
        const sortedH = Array.from(kpCounterHouseNums).sort((a, b) => a - b);
        kpPeriodNotes.push(
          `KP counter-houses (${sortedH.length ? sortedH.map((h) => `H${h}`).join(', ') : 'CSL friction'}) run alongside active lords.`,
        );
      }
      kpPeriodNotes.push(...kpOtherSentences);

      const jaiminiPeriodNotes = splitUniqueSentences(
        cluster.map((c) => c.verdicts.find((v) => v.systemId === 'jaimini')?.frictionNote),
      );
      const bnnPeriodNotes = splitUniqueSentences(
        cluster.map((c) => c.verdicts.find((v) => v.systemId === 'bnn')?.frictionNote),
      );
      const anyLowBavOrCounter = cluster.some((c) => c.bphsLowBavOrCounter);

      const periodFrictionFlags: string[] = [];
      let periodBphsDashaNote: string | null = null;
      if (sortedDashaTransits.length > 0) {
        periodBphsDashaNote = `Unfavourable Dasha-lord transits: ${sortedDashaTransits
          .map(
            (e) =>
              `${e.hit.role} ${e.hit.planet} → ${e.hit.label}${formatTransitSpan(e.firstDate, e.lastDate)}`,
          )
          .join('; ')}.`;
        periodFrictionFlags.push(periodBphsDashaNote);
      }
      if (sortedSlowTransits.length > 0) {
        periodFrictionFlags.push(
          `Slow-mover transit pressure: ${sortedSlowTransits
            .map(
              (e) =>
                `${e.hit.planet} → ${e.hit.label}${formatTransitSpan(e.firstDate, e.lastDate)}`,
            )
            .join('; ')}.`,
        );
      }
      if (anyLowBavOrCounter) {
        periodFrictionFlags.push(
          'Low transit Ashtakavarga bindus or functional counter-lordships temper pace during part of this period.',
        );
      }
      for (const note of [...kpPeriodNotes, ...jaiminiPeriodNotes, ...bnnPeriodNotes]) {
        if (!periodFrictionFlags.includes(note)) periodFrictionFlags.push(note);
      }

      // 2. Calculate Period-Wide Percentages & Statuses for ALL FOUR Methods across `cluster`
      const avgSystemScore = (sysId: EventSystemVerdictCard['systemId']) => {
        const scores = cluster.map(
          (item) => item.verdicts.find((v) => v.systemId === sysId)?.score ?? 0,
        );
        const avg = clampScore(scores.reduce((acc, s) => acc + s, 0) / scores.length);
        const min = Math.min(...scores);
        const max = Math.max(...scores);
        return { avg, min, max };
      };

      const kpStats = avgSystemScore('kp');
      const jaiminiStats = avgSystemScore('jaimini');
      const bphsStats = avgSystemScore('bphs');
      const bnnStats = avgSystemScore('bnn');

      const periodSensDelta = Math.round(
        cluster.reduce((acc, c) => acc + c.parashariSensitiveDelta, 0) / cluster.length,
      );

      const kpPeriodFriction =
        cluster.filter((c) => c.systemFriction.kp).length >= Math.ceil(cluster.length * 0.4);
      const jaiminiPeriodFriction =
        cluster.filter((c) => c.systemFriction.jaimini).length >= Math.ceil(cluster.length * 0.4);
      const jaiminiPeriodDtConfirmed =
        cluster.filter((c) => c.dtConfirmedAny).length >= Math.ceil(cluster.length * 0.5);
      const hasSeverePeriodDashaTransit = sortedDashaTransits.some((e) =>
        isSevereDashaLordTransitHit(e.hit),
      );
      const bphsPeriodFriction =
        hasSeverePeriodDashaTransit ||
        sortedSlowTransits.length > 0 ||
        anyLowBavOrCounter ||
        samplesWithDashaTransitFriction >= Math.ceil(cluster.length * 0.35) ||
        periodSensDelta <= -4;
      const bnnPeriodFriction =
        cluster.filter((c) => c.systemFriction.bnn).length >= Math.ceil(cluster.length * 0.4);

      const kpPeriodStatus: EventSystemGateStatus =
        kpStats.avg >= 68 && !kpPeriodFriction
          ? 'Confirmed'
          : kpStats.avg >= 54 && kpPeriodFriction
            ? 'Mixed / Friction'
            : kpStats.avg >= 52
              ? 'Supportive'
              : kpPeriodFriction && kpStats.avg >= 40
                ? 'Mixed / Friction'
                : 'Dormant';

      const jaiminiPeriodStatus: EventSystemGateStatus =
        jaiminiPeriodDtConfirmed && jaiminiStats.avg >= 68 && !jaiminiPeriodFriction
          ? 'Confirmed'
          : jaiminiPeriodFriction && jaiminiStats.avg >= 48
            ? 'Mixed / Friction'
            : jaiminiStats.avg >= 52
              ? 'Supportive'
              : 'Dormant';

      const bphsPeriodStatus: EventSystemGateStatus =
        bphsStats.avg >= 68 && !bphsPeriodFriction
          ? 'Confirmed'
          : bphsPeriodFriction && bphsStats.avg >= 46
            ? 'Mixed / Friction'
            : bphsStats.avg >= 52
              ? 'Supportive'
              : 'Dormant';

      const bnnPeriodStatus: EventSystemGateStatus =
        bnnStats.avg >= 68 && !bnnPeriodFriction
          ? 'Confirmed'
          : bnnPeriodFriction && bnnStats.avg >= 50
            ? 'Mixed / Friction'
            : bnnStats.avg >= 50
              ? 'Supportive'
              : 'Dormant';

      const rangePrefix = (stats: { avg: number; min: number; max: number }) =>
        cluster.length > 1
          ? `Period avg ${stats.avg}% (range ${stats.min}%–${stats.max}% across ${cluster.length} checkpoints) | `
          : '';

      const periodVerdicts: EventSystemVerdictCard[] = peakItem.verdicts.map((baseCard) => {
        if (baseCard.systemId === 'kp') {
          return {
            ...baseCard,
            score: kpStats.avg,
            status: kpPeriodStatus,
            technicalProof: `${rangePrefix(kpStats)}${baseCard.technicalProof}`,
            frictionNote: kpPeriodNotes.join(' ') || null,
          };
        }
        if (baseCard.systemId === 'jaimini') {
          return {
            ...baseCard,
            score: jaiminiStats.avg,
            status: jaiminiPeriodStatus,
            technicalProof: `${rangePrefix(jaiminiStats)}${baseCard.technicalProof}`,
            frictionNote: jaiminiPeriodNotes.join(' ') || null,
          };
        }
        if (baseCard.systemId === 'bphs') {
          return {
            ...baseCard,
            score: bphsStats.avg,
            status: bphsPeriodStatus,
            technicalProof: `${rangePrefix(bphsStats)}${baseCard.technicalProof}`,
            frictionNote: periodBphsDashaNote ?? baseCard.frictionNote,
          };
        }
        return {
          ...baseCard,
          score: bnnStats.avg,
          status: bnnPeriodStatus,
          technicalProof: `${rangePrefix(bnnStats)}${baseCard.technicalProof}`,
          frictionNote: bnnPeriodNotes.join(' ') || null,
        };
      });

      const periodSystemsAgreeing = periodVerdicts.filter(
        (v) => v.status === 'Confirmed' || v.status === 'Supportive',
      ).length;
      const periodConfirmedCount = periodVerdicts.filter((v) => v.status === 'Confirmed').length;

      const periodW = resolvedW.usedLearned
        ? resolvedW.weights
        : SCANNER_SCORE_CONFIG.fallbackWeights;
      const periodWeightedBase =
        kpStats.avg * periodW.kp +
        jaiminiStats.avg * periodW.jaimini +
        bphsStats.avg * periodW.parashari +
        bnnStats.avg * periodW.transit;
      const periodConsensusBonus =
        periodSystemsAgreeing === 4
          ? SCANNER_SCORE_CONFIG.consensusBonus.all4
          : periodSystemsAgreeing === 3
            ? SCANNER_SCORE_CONFIG.consensusBonus.three
            : periodConfirmedCount >= 2
              ? SCANNER_SCORE_CONFIG.consensusBonus.twoConfirmed
              : 0;
      const preCapPeriodScore = clampScore(periodWeightedBase + periodConsensusBonus);

      // Aggregate Dasha-pati Gochara triggers & Dasha Sandhi/Chidra across the window
      const dashaPatiMap = new Map<string, DashaPatiGocharaTrigger>();
      for (const item of cluster) {
        for (const trig of item.dashaPatiTriggers) {
          const k = `${trig.dashaLevel}|${trig.lord}|${trig.triggerKind}|${trig.transitingPlanet}`;
          if (!dashaPatiMap.has(k)) dashaPatiMap.set(k, trig);
        }
      }
      const periodDashaPatiTriggers = Array.from(dashaPatiMap.values()).slice(0, 6);

      const peakSandhi =
        peakItem.dashaSandhiChidra.isSandhiOrChidra
          ? peakItem.dashaSandhiChidra
          : cluster.find((c) => c.dashaSandhiChidra.isSandhiOrChidra)?.dashaSandhiChidra ??
            peakItem.dashaSandhiChidra;

      if (peakSandhi.isSandhiOrChidra && peakSandhi.note && !periodFrictionFlags.includes(peakSandhi.note)) {
        periodFrictionFlags.push(peakSandhi.note);
      }

      // Strict Three-Gate Cap (Promise -> Activation -> Trigger) for this window
      const avgActivationScore = Math.round(
        cluster.reduce((acc, c) => acc + c.activationScore, 0) / cluster.length,
      );
      const periodActivationPassed =
        cluster.filter((c) => c.activationPassed).length >= Math.ceil(cluster.length * 0.4);
      const triggerScore = Math.round((jaiminiStats.avg + bnnStats.avg) / 2);
      const triggerPassed = triggerScore >= 52 || jaiminiPeriodDtConfirmed;

      const { promise: pCap, activation: aCap, sandhi: sCap } = SCANNER_SCORE_CONFIG.gateCaps;
      let periodConvergenceScore = preCapPeriodScore;
      let cappedByGate: ThreeGateAudit['cappedByGate'] = 'None';
      if (!natalPromise.promisePassed && periodConvergenceScore > pCap) {
        periodConvergenceScore = pCap;
        cappedByGate = 'Natal Promise Gate';
      } else if (!periodActivationPassed && periodConvergenceScore > aCap) {
        periodConvergenceScore = aCap;
        cappedByGate = 'Dasha/Yoga Activation Gate';
      } else if (peakSandhi.isSandhiOrChidra && periodConvergenceScore > sCap) {
        periodConvergenceScore = sCap;
        cappedByGate = 'Dasha Sandhi/Chidra Variance Cap';
      }

      const gateAudit: ThreeGateAudit = {
        promisePassed: natalPromise.promisePassed,
        promiseScore: natalPromise.promiseScore,
        promiseReason: natalPromise.promisePassed
          ? `${natalPromise.cslSummary} supports natal delivery.`
          : `Weak natal promise (${natalPromise.bhavaStrengthBand} Bhava Bala / mixed CSL) caps window ceiling.`,
        activationPassed: periodActivationPassed,
        activationScore: avgActivationScore,
        activationReason: periodActivationPassed
          ? `Running dasha & KP/Yoga activation engage H${spec.primaryCusp}.`
          : `Dormant dasha/KP activation for H${spec.primaryCusp} — transits alone cannot force peak convergence.`,
        triggerPassed,
        triggerScore,
        triggerReason: jaiminiPeriodDtConfirmed
          ? `Double Transit & BNN trigger active on H${spec.primaryCusp}.`
          : `Transit trigger index ${triggerScore}/100.`,
        cappedByGate,
        preCapScore: preCapPeriodScore,
        postCapScore: periodConvergenceScore,
      };

      // Peak-neighborhood / persistent friction count (avoids letting 2 transient blips across a 7-month cluster demote an entire clean window)
      const peakFlagSet = new Set(peakItem.frictionFlags);
      const flagPresenceCount = new Map<string, number>();
      for (const item of cluster) {
        const uniq = new Set(item.frictionFlags);
        for (const f of uniq) {
          flagPresenceCount.set(f, (flagPresenceCount.get(f) ?? 0) + 1);
        }
      }
      const minPersistentSamples = Math.max(
        1,
        Math.ceil(cluster.length * SCANNER_SCORE_CONFIG.coreFrictionMinShare),
      );
      const coreFrictionCount = Array.from(flagPresenceCount.entries()).filter(
        ([flag, cnt]) => peakFlagSet.has(flag) || cnt >= minPersistentSamples,
      ).length;

      const periodVerdict = classifyEventVerdict({
        systemsAgreeing: periodSystemsAgreeing,
        convergenceScore: periodConvergenceScore,
        frictionCount: coreFrictionCount,
        hasSevereDashaTransit: hasSeverePeriodDashaTransit,
        natalPromisePassed: natalPromise.promisePassed,
        activationPassed: periodActivationPassed,
        isSandhiOrChidra: peakSandhi.isSandhiOrChidra,
        kpStatus: kpPeriodStatus,
        bphsStatus: bphsPeriodStatus,
      });

      // Period-wide sensitive transit list for Technical Proof drawer (deduplicated with date spans)
      const periodSensitiveHits: ParashariSensitiveTransitHit[] = Array.from(
        allPeriodSensMap.values(),
      )
        .sort((a, b) => Math.abs(b.worstDelta) - Math.abs(a.worstDelta))
        .map((e) => ({
          ...e.hit,
          label: `${e.hit.label}${formatTransitSpan(e.firstDate, e.lastDate)}`,
          delta: e.worstDelta,
        }));

      const { headline, plainEnglishTakeaway } = buildWindowTakeaway(
        spec,
        periodVerdict,
        periodSystemsAgreeing,
        periodVerdicts,
        periodFrictionFlags,
        dateRangeLabel,
      );

      const stationsInWindow = slowPlanetStations.filter(
        (st) => st.dateIso >= startIso && st.dateIso <= endIso,
      );
      const eclipsesInWindow = eclipseWindows.filter(
        (ec) => ec.dateIso >= startIso && ec.dateIso <= endIso,
      );

      return {
        id: `${spec.id}-${startIso}`,
        domainId: spec.id,
        startDateIso: startIso,
        endDateIso: endIso,
        peakDateIso: peakItem.sample.dateIso,
        peakPrecisionLabel: 'Coarse sample peak (window start–peak–end)',
        durationLabel: formatExactDurationLabel(startIso, endIso),
        verdict: periodVerdict,
        convergenceScore: periodConvergenceScore,
        systemsAgreeing: periodSystemsAgreeing,
        vimshottariChain: peakItem.point.vimshottariChain,
        charaChain: peakItem.point.charaChain,
        headline,
        plainEnglishTakeaway,
        frictionFlags: periodFrictionFlags,
        systemVerdicts: periodVerdicts,
        jupiterSignAtPeak: peakItem.sample.planets.Jupiter.signName,
        saturnSignAtPeak: peakItem.sample.planets.Saturn.signName,
        rahuSignAtPeak: peakItem.sample.planets.Rahu.signName,
        parashariSensitiveDeltaAtPeak: periodSensDelta,
        parashariSensitiveHitsAtPeak: periodSensitiveHits,
        stationsInWindow: stationsInWindow.length > 0 ? stationsInWindow : undefined,
        eclipsesInWindow: eclipsesInWindow.length > 0 ? eclipsesInWindow : undefined,
        dashaPatiTriggers: periodDashaPatiTriggers.length > 0 ? periodDashaPatiTriggers : undefined,
        dashaSandhiChidra: peakSandhi.isSandhiOrChidra ? peakSandhi : undefined,
        gateAudit,
      };
    });

    // Chronological next peak window (preferring Peak Convergence or Strong Window, then Conditional)
    const chronoStrong = allWindows.filter(
      (w) => w.verdict === 'Peak Convergence' || w.verdict === 'Strong Window',
    );
    const chronoActionable = allWindows.filter((w) => w.verdict !== 'Background / Prep');
    const nextPeakWindow = chronoStrong[0] ?? chronoActionable[0] ?? allWindows[0] ?? null;

    const masterForecast = buildDomainMasterForecast({
      spec,
      horizonYears,
      natalPromise,
      windows: allWindows,
      startDateIso,
      endDateIso,
    });

    return {
      domainId: spec.id,
      label: spec.label,
      shortLabel: spec.shortLabel,
      primaryCusp: spec.primaryCusp,
      supportiveHouses: spec.supportiveHouses,
      counterHouses: spec.counterHouses,
      natalPromiseVerdict: natalPromise.verdict,
      natalPromiseNote: natalPromise.note,
      cslSummary: natalPromise.cslSummary,
      masterForecast,
      peakWindows: allWindows,
      nextPeakWindow,
      peakConvergenceCount: allWindows.filter((w) => w.verdict === 'Peak Convergence').length,
      strongWindowCount: allWindows.filter((w) => w.verdict === 'Strong Window').length,
      frictionWindowCount: allWindows.filter((w) => w.verdict === 'Conditional / Friction').length,
      learnedWeightsUsed: resolvedW.usedLearned,
      tithiPraveshaAlignment,
      timelineSamples,
    };
  });

  // ---------------------------------------------------------------------------
  // WITHIN-CHART PERCENTILE RANK & CIRCULAR-SHIFT LOOK-ELSEWHERE NULL MODEL
  // ---------------------------------------------------------------------------
  const allChartWindows: EventDetectedWindow[] = domains.flatMap((d) => d.peakWindows);
  if (allChartWindows.length > 0) {
    const sortedScores = allChartWindows.map((w) => w.convergenceScore).sort((a, b) => a - b);
    for (const w of allChartWindows) {
      const belowOrEqual = sortedScores.filter((s) => s <= w.convergenceScore).length;
      const pct = Math.max(
        1,
        Math.min(100, Math.round((belowOrEqual / sortedScores.length) * 100)),
      );
      w.chartPercentileRank = pct;
      w.chartRankLabel =
        pct >= 50
          ? `Top ${Math.max(1, 100 - pct + 1)}% of windows`
          : `Lower ${pct}% of windows`;
    }
  }

  // Circular-shift permutation null model: shifts the transit timeline relative to fixed natal/dasha timelines
  // using zero extra Swiss Ephemeris calls, measuring how high convergence scores reach by chance across all 6 domains.
  const nSamples = precomputedSamples.length;
  let nullModelSummary: LookElsewhereNullSummary | undefined;
  if (nSamples >= 6 && allChartWindows.length > 0) {
    const maxShifts = Math.min(24, nSamples - 1);
    const shiftStep = Math.max(1, Math.floor((nSamples - 1) / maxShifts));
    const shifts: number[] = [];
    for (let s = 1; s < nSamples && shifts.length < maxShifts; s += shiftStep) {
      shifts.push(s);
    }

    const nullMaxScores: number[] = [];
    const allNullWindowScores: number[] = [];

    for (const offset of shifts) {
      let shiftMax = 0;
      for (const meta of domainMetaList) {
        const { spec, natalPromise, resolvedW, tpDeltaForDate } = meta;
        // Sample every 2nd checkpoint in the circular shift with full evaluator parity
        for (let i = 0; i < nSamples; i += 2) {
          const base = precomputedSamples[i];
          const shiftedTransit = precomputedSamples[(i + offset) % nSamples];
          const ev = evaluateSampleForDomain({
            natalChart,
            kpProfiles,
            spec,
            natalPromise,
            sample: {
              ...shiftedTransit.sample,
              dateIso: base.sample.dateIso,
              monthLabel: base.sample.monthLabel,
            },
            vim: base.vim,
            chara: base.chara,
            parashariSensitivity: shiftedTransit.parashariSensitivity,
            bphsDashaAnalysis: base.bphsDashaAnalysis,
            domainWeights: resolvedW.usedLearned ? resolvedW.weights : null,
            tithiPraveshaDelta: tpDeltaForDate(base.sample.dateIso),
            birthDateIso,
            divisionalArudhas,
          });
          allNullWindowScores.push(ev.point.convergenceScore);
          if (ev.point.convergenceScore > shiftMax) {
            shiftMax = ev.point.convergenceScore;
          }
        }
      }
      nullMaxScores.push(shiftMax);
    }

    const sortedNullMax = [...nullMaxScores].sort((a, b) => a - b);
    const expectedNullMaxScore = Math.round(
      sortedNullMax.reduce((acc, v) => acc + v, 0) / Math.max(1, sortedNullMax.length),
    );
    const nullP95Score =
      sortedNullMax[Math.min(sortedNullMax.length - 1, Math.floor(sortedNullMax.length * 0.95))] ??
      expectedNullMaxScore;
    const observedMaxScore = Math.max(...allChartWindows.map((w) => w.convergenceScore));
    const globalExceed = sortedNullMax.filter((v) => v >= observedMaxScore).length;
    const globalEmpiricalPValue = Number(
      ((globalExceed + 1) / (sortedNullMax.length + 1)).toFixed(4),
    );

    // Per-window empirical p-value against pooled circular-shift null scores + BH-FDR q-value
    const rawPs = allChartWindows.map((w) => {
      const exceed = allNullWindowScores.filter((v) => v >= w.convergenceScore).length;
      return (exceed + 1) / (allNullWindowScores.length + 1);
    });
    const bhQs = applyBenjaminiHochbergFdr(rawPs);
    let significantWindowsCount = 0;
    allChartWindows.forEach((w, idx) => {
      w.nullEmpiricalPValue = Number(rawPs[idx].toFixed(4));
      w.nullBhFdrQValue = Number(bhQs[idx].toFixed(4));
      if (bhQs[idx] <= 0.1) significantWindowsCount += 1;
    });

    nullModelSummary = {
      permutationCount: shifts.length,
      expectedNullMaxScore,
      nullP95Score,
      observedMaxScore,
      globalEmpiricalPValue,
      significantWindowsCount,
      note: `Circular-shift null (${shifts.length} shifts across 6 domains): expected chance max ${expectedNullMaxScore}/100 (95th pct ${nullP95Score}/100) vs. observed peak ${observedMaxScore}/100 (global p = ${globalEmpiricalPValue.toFixed(3)}).`,
    };
  }

  // Build overall executive synthesis across all 6 domains using each domain's highest-conviction active window
  const rankedDomainLeads = domains
    .map((d) => {
      const topWin = rankWindowsByConviction(
        d.peakWindows.filter((w) => w.verdict !== 'Background / Prep'),
      )[0];
      return { domain: d, topWin };
    })
    .filter((entry): entry is { domain: EventDomainScanReport; topWin: EventDetectedWindow } =>
      Boolean(entry.topWin),
    )
    .sort((a, b) => b.topWin.convergenceScore - a.topWin.convergenceScore);

  const lead = rankedDomainLeads[0];
  const second = rankedDomainLeads[1];
  const stabilityCaveat = birthTimeStability.downgradedConfidence
    ? ` Note: ${birthTimeStability.label}.`
    : '';
  const overallExecutiveSynthesis = lead
    ? `Across ${horizonYears} year${horizonYears > 1 ? 's' : ''} (${startDateIso} to ${endDateIso}), your strongest multi-system convergence centers on ${lead.domain.label} (window ${lead.topWin.startDateIso} – ${lead.topWin.endDateIso}, peaking near ${lead.topWin.peakDateIso} at Signal Index ${lead.topWin.convergenceScore}/100 across ${lead.topWin.systemsAgreeing}/4 traditions)${
        second
          ? `, followed closely by ${second.domain.label} around ${second.topWin.peakDateIso}`
          : ''
      }.${stabilityCaveat} Select any life domain below to review every chronological timing window, refined peak dates, stations, eclipses, and the 4-system convergence matrix.`
    : `Across ${horizonYears} year${horizonYears > 1 ? 's' : ''} (${startDateIso} to ${endDateIso}), planetary transits favor steady consolidation across all six domains without sudden multi-system spikes.${stabilityCaveat} Select any domain below to inspect subtle Pratyantardasha shifts or switch to a 5-year horizon to catch the next Jupiter–Saturn cycle shift.`;

  return {
    startDateIso,
    endDateIso,
    horizonYears,
    sampleCount: samples.length,
    sampleCadenceLabel:
      horizonYears === 1 ? 'Bi-weekly Swiss Ephemeris scan' : 'Monthly Swiss Ephemeris scan',
    ayanamsaName,
    overallExecutiveSynthesis,
    birthTimeStability,
    nullModelSummary,
    slowPlanetStations,
    eclipseWindows,
    domains,
    classicalCitations: [
      'Krishnamurti Paddhati (KP Reader Vol. 1–6): Placidus Cusp Sub-Lord & SSL, A–D Significator-Overlap Gate, 4-Step Hierarchy, Rahu/Ketu Agent Resolution & Gochara Star-Sub locks',
      'Jaimini Upadesha Sutras Ch. 1 & K.N. Rao Double Transit: Strictly Parashari Jupiter (1/5/7/9) & Saturn (1/3/7/10) convergence, Chara Karaka Rashi Drishti, Jaimini Raja Yogas & Argala vs. Virodha Argala',
      'Brihat Parashara Hora Shastra (BPHS Ch. 27 & 66–72), Phaladeepika & Brihat Jataka: Bhava Bala, Ishta/Kashta Phala, Vimshottari MD/AD/PD + Dasha-pati Gochara, Dasha Sandhi/Chidra, Sodhita Ashtakavarga (Trikona + Ekadhipatya Shodhana & Pinda Sadhana), plus Special Drekkanas, Special Navamshas & Sensitive Points',
      'Bhrigu Nandi Nadi (R.G. Rao): 12-Year Jupiter & 30-Year Saturn 1-5-9 trinal karaka rounds & Bhrigu Bindu transit triggers',
    ],
    computedAtIso: new Date().toISOString(),
  };
}

export interface RefinementSeedInput {
  windowStartIso: string;
  windowEndIso: string;
  /** Vimshottari MD/AD/PD transition ISO dates inside the scan horizon. */
  dashaBoundaryDates: string[];
  /** Exact Jupiter/Saturn station dates. */
  stationDates: string[];
  /** Exact root-found transit contact & nakshatra-crossing dates. */
  contactDates: string[];
  /** Exact solar/lunar eclipse peak dates. */
  eclipseDates: string[];
  /** Upper bound on seed dates evaluated per peak window (default 24). */
  maxSeeds?: number;
}

/**
 * Collects unique exact ephemeris & dasha boundary dates inside `[windowStartIso, windowEndIso]`
 * so peak refinement cannot miss short Pratyantar Dashas, stations, eclipses, or exact
 * natal cusp contacts that fall between coarse 28–30 day grid samples.
 *
 * Priority order: stations/eclipses -> exact contacts -> dasha transitions.
 */
export function collectRefinementSeedDates(input: RefinementSeedInput): string[] {
  const {
    windowStartIso,
    windowEndIso,
    dashaBoundaryDates,
    stationDates,
    contactDates,
    eclipseDates,
    maxSeeds = 24,
  } = input;

  const picked = new Set<string>();
  const addGroup = (dates: string[]) => {
    for (const raw of dates) {
      if (picked.size >= maxSeeds) break;
      const d = raw.slice(0, 10);
      if (d.length === 10 && d >= windowStartIso && d <= windowEndIso) {
        picked.add(d);
      }
    }
  };

  addGroup(stationDates);
  addGroup(eclipseDates);
  addGroup(contactDates);
  addGroup(dashaBoundaryDates);

  return Array.from(picked).sort();
}
