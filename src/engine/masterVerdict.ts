import type {
  CalculationResult,
  CalibratedProbabilitySummary,
  DashaPeriod,
  DashaSandhiChidraFlag,
  EventScannerDomainId,
  LearnedDomainWeightsRow,
  MultiDashaSystemResult,
  PlanetId,
  PlattCalibrationModel,
  ThreeGateAudit,
  TithiPraveshaResult,
  TransitOverlayResult,
  TransitPlanetOverlay,
  VerdictStabilityBadge,
} from '../shared/types.ts';
import { SIGNS, computeMoorthiNirnaya, getWholeSignHouse } from './parashari.ts';
import { resolveKpLords } from './kp.ts';
import {
  buildCanonicalKpPlanetMap,
  evaluateKpSignNature,
  type CanonicalKpPlanetProfile,
} from './kpPredictiveRules.ts';
import {
  computeArgalaForSign,
  evaluateKarakamshaTransitActivation,
  getJaiminiRashiAspectTargets,
} from './jaimini.ts';
import { getParashariDoubleTransitLink } from './jaiminiDashaAnalysis.ts';
import {
  computeSubPratyantardashas,
  extractPlanetFromDashaLord,
  extractSignIndexFromDashaLord,
  findActiveSubPeriodOnDate,
} from './dashaPredictions.ts';
import { detectDashaSandhiChidra } from './exactContacts.ts';
import { buildBphsDashaAnalysis } from './bphsDashaRules.ts';
import { resolveDomainPillarWeights } from './journalStats.ts';
import { evaluateBirthTimeStability } from './stability.ts';
import {
  predictCalibratedProbability,
  resolveAgeYearsAtDate,
} from './journalStats.ts';
import { localTodayIso } from '../utils/dateTime.ts';

export type MasterVerdictStatus =
  | 'Aligned Peak'
  | 'Supportive'
  | 'Conditional / Friction'
  | 'Consolidate';

export type MasterPillarStatus = 'Aligned' | 'Supportive' | 'Friction' | 'Quiet';

export type MasterConfidenceLevel = 'High' | 'Moderate' | 'Low';

export interface MasterPillarSignal {
  pillar: 'Parashari' | 'Jaimini' | 'KP' | 'Transits';
  status: MasterPillarStatus;
  score: number; // 0..100 Signal Index
  conciseSignal: string;
  auditDetail: string;
}

export interface MasterDomainVerdict {
  domainId: EventScannerDomainId;
  label: string;
  shortLabel: string;
  primaryHouse: number;
  status: MasterVerdictStatus;
  masterScore: number; // 0..100 uncalibrated Convergence Index
  /** Evidence quality, not outcome positivity: calibration, birth-time stability, agreement and friction. */
  confidence: MasterConfidenceLevel;
  confidenceReason: string;
  calibratedProbability?: CalibratedProbabilitySummary | null;
  systemsAgreeing: number; // 0..4
  plainEnglishSummary: string;
  practicalFocus: string;
  frictionNote: string | null;
  /** Jargon-free fields for Simple mode (no planets, houses, strengths, or system names). */
  simpleStatusLabel?: string;
  simpleSummary?: string;
  simpleFrictionNote?: string | null;
  pillars: MasterPillarSignal[];
  gateAudit?: ThreeGateAudit;
  bhavaBalaSummary?: string;
  kpOverlapSummary?: string;
  yogaActivationSummary?: string;
  dashaSandhiChidra?: DashaSandhiChidraFlag;
  learnedWeightsUsed?: boolean;
  pillarWeightsUsed?: { parashari: number; jaimini: number; kp: number; transit: number };
  tithiPraveshaAlignment?: string;
}

export interface MasterVerdictReport {
  targetDateIso: string;
  targetTimeStr?: string;
  observerTimezone?: string;
  hasLiveTransits: boolean;
  activeVimshottariChain: string;
  activeCharaChain: string;
  headline: string;
  executiveSynthesis: string; // 3-4 plain-English sentences
  threeThingsToday: string[];
  simpleExecutiveSynthesis?: string;
  simpleThreeThingsToday?: string[];
  stability: VerdictStabilityBadge;
  strongestDomainLabel: string;
  watchDomainLabel: string | null;
  liveSkyHeadline: string;
  domains: MasterDomainVerdict[];
  citations: string[];
}

interface MasterDomainSpec {
  id: EventScannerDomainId;
  label: string;
  shortLabel: string;
  primaryHouse: number;
  secondaryHouse: number;
  supportiveHouses: number[];
  counterHouses: number[];
  jaiminiKaraka: 'AmK' | 'DK' | 'MK' | 'PK' | 'AK';
  arudhaCode: string;
  checkFertility: boolean;
  actionAligned: string;
  actionFriction: string;
  actionConsolidate: string;
}

const MASTER_DOMAINS: MasterDomainSpec[] = [
  {
    id: 'career',
    label: 'Career & Authority',
    shortLabel: 'Career',
    primaryHouse: 10,
    secondaryHouse: 6,
    supportiveHouses: [2, 6, 10, 11],
    counterHouses: [5, 8, 12],
    jaiminiKaraka: 'AmK',
    arudhaCode: 'A10',
    checkFertility: false,
    actionAligned: 'Lean into visible leadership, role negotiations, and decisive deliverables.',
    actionFriction: 'Lock scope in writing and pace commitments before taking on extra workload.',
    actionConsolidate: 'Focus on skill deepening, quiet execution, and relationship-building at work.',
  },
  {
    id: 'wealth',
    label: 'Wealth & Finance',
    shortLabel: 'Wealth',
    primaryHouse: 2,
    secondaryHouse: 11,
    supportiveHouses: [2, 6, 10, 11],
    counterHouses: [5, 8, 12],
    jaiminiKaraka: 'AK',
    arudhaCode: 'A11',
    checkFertility: false,
    actionAligned: 'Good window to close inflows, negotiate compensation, or deploy planned capital.',
    actionFriction: 'Review fine print, cap discretionary outflows, and keep liquidity buffers intact.',
    actionConsolidate: 'Stay steady with recurring savings and routine budgeting rather than bold bets.',
  },
  {
    id: 'marriage',
    label: 'Marriage & Partnerships',
    shortLabel: 'Partnerships',
    primaryHouse: 7,
    secondaryHouse: 2,
    supportiveHouses: [2, 7, 11],
    counterHouses: [1, 6, 10],
    jaiminiKaraka: 'DK',
    arudhaCode: 'UL',
    checkFertility: false,
    actionAligned: 'Favorable tone for deepening commitments, alliances, and key client agreements.',
    actionFriction: 'Keep dialogue calm and avoid reactive expectations when schedules run tight.',
    actionConsolidate: 'Nurture trust through consistent small gestures and clear shared boundaries.',
  },
  {
    id: 'property',
    label: 'Home, Property & Assets',
    shortLabel: 'Property',
    primaryHouse: 4,
    secondaryHouse: 11,
    supportiveHouses: [4, 11, 12],
    counterHouses: [3, 5, 8],
    jaiminiKaraka: 'MK',
    arudhaCode: 'A4',
    checkFertility: true,
    actionAligned: 'Supportive climate for home upgrades, real estate decisions, or asset purchases.',
    actionFriction: 'Verify title, inspection details, and financing contingencies without rushing.',
    actionConsolidate: 'Maintain domestic comfort and shortlist long-term property options calmly.',
  },
  {
    id: 'children',
    label: 'Children & Creativity',
    shortLabel: 'Creativity',
    primaryHouse: 5,
    secondaryHouse: 2,
    supportiveHouses: [2, 5, 11],
    counterHouses: [1, 4, 10],
    jaiminiKaraka: 'PK',
    arudhaCode: 'A5',
    checkFertility: true,
    actionAligned: 'Strong creative momentum—ship original work, mentor others, or celebrate family milestones.',
    actionFriction: 'Avoid perfectionist self-criticism and allow creative or family plans extra patience.',
    actionConsolidate: 'Refine ideas quietly and invest in study, craft, or joyful routines.',
  },
  {
    id: 'travel',
    label: 'Travel, Learning & Expansion',
    shortLabel: 'Travel',
    primaryHouse: 9,
    secondaryHouse: 12,
    supportiveHouses: [3, 9, 12],
    counterHouses: [2, 4, 11],
    jaiminiKaraka: 'AK',
    arudhaCode: 'A9',
    checkFertility: false,
    actionAligned: 'Open road for long-distance travel, higher study, visas, or international reach.',
    actionFriction: 'Pad travel itineraries and paperwork timelines for minor logistical detours.',
    actionConsolidate: 'Plan future journeys and lean on mentors or structured reading.',
  },
];

function clamp(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

function resolveDashaChain(
  system: MultiDashaSystemResult | undefined,
  dateIso: string,
): { md: DashaPeriod | null; ad: DashaPeriod | null; pd: DashaPeriod | null; label: string } {
  if (!system) return { md: null, ad: null, pd: null, label: '—' };
  const md = findActiveSubPeriodOnDate(system.mahadashas, dateIso) ?? system.mahadashas[0] ?? null;
  const ad = md?.children ? findActiveSubPeriodOnDate(md.children, dateIso) : null;
  let pd: DashaPeriod | null = null;
  if (md && ad) {
    const pds = computeSubPratyantardashas(system, md, ad);
    pd = findActiveSubPeriodOnDate(pds, dateIso);
  }
  const parts = [md?.lord, ad?.lord, pd?.lord].filter(Boolean);
  return { md, ad, pd, label: parts.length > 0 ? parts.join(' · ') : '—' };
}

function scoreKpProfile(
  profile: CanonicalKpPlanetProfile | undefined,
  supportive: Set<number>,
  counter: Set<number>,
): { pos: number; neg: number; posHouses: number[]; negHouses: number[] } {
  if (!profile) return { pos: 0, neg: 0, posHouses: [], negHouses: [] };
  let pos = 0;
  let neg = 0;
  const posSet = new Set<number>();
  const negSet = new Set<number>();
  for (const wh of profile.fourStepHierarchy.weightedHouses) {
    if (supportive.has(wh.house)) {
      pos += wh.weight;
      posSet.add(wh.house);
    }
    if (counter.has(wh.house)) {
      neg += wh.weight * 0.85;
      negSet.add(wh.house);
    }
  }
  if (profile.isNatalWarDefeated) pos *= 0.85;
  return {
    pos,
    neg,
    posHouses: Array.from(posSet).sort((a, b) => a - b),
    negHouses: Array.from(negSet).sort((a, b) => a - b),
  };
}

function toPillarStatus(score: number, hasFriction: boolean): MasterPillarStatus {
  if (score >= 70 && !hasFriction) return 'Aligned';
  if (hasFriction && score >= 48) return 'Friction';
  if (score >= 54) return 'Supportive';
  if (hasFriction) return 'Friction';
  return 'Quiet';
}

/**
 * Pure deterministic synthesizer unifying Parashari (BPHS), Jaimini, KP 4-Step Stellar,
 * and Live Transits (Gochara + Double Transit + SAV/BAV) into ONE coherent 6-domain Master Verdict.
 */
export function buildMasterVerdictReport(params: {
  natalChart: CalculationResult;
  transitOverlay?: TransitOverlayResult | null;
  targetDateIso?: string;
  targetTimeStr?: string;
  observerTimezone?: string;
  birthDateIso?: string;
  calibrationModel?: PlattCalibrationModel | null;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  tithiPravesha?: TithiPraveshaResult | null;
}): MasterVerdictReport {
  const {
    natalChart,
    transitOverlay = null,
    birthDateIso,
    calibrationModel = null,
    learnedDomainWeights = null,
    tithiPravesha = null,
  } = params;
  const targetDateIso =
    params.targetDateIso ??
    transitOverlay?.transitDate ??
    localTodayIso(params.observerTimezone ?? natalChart.timezone.ianaZone);
  const ageYearsAtTarget = birthDateIso
    ? resolveAgeYearsAtDate(birthDateIso, targetDateIso)
    : null;
  const stability = evaluateBirthTimeStability(natalChart);

  const lagnaIdx = natalChart.ascendant.signIndex;
  const natalById = new Map(natalChart.planets.map((p) => [p.id, p]));
  const { profiles: kpProfiles } = buildCanonicalKpPlanetMap(natalChart);

  const vimSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari');
  const charaSystem = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'chara');
  const vim = resolveDashaChain(vimSystem, targetDateIso);
  const chara = resolveDashaChain(charaSystem, targetDateIso);

  const mdPlanet = vim.md ? extractPlanetFromDashaLord(vim.md.lord, vim.md.subLabel) : null;
  const adPlanet = vim.ad ? extractPlanetFromDashaLord(vim.ad.lord, vim.ad.subLabel) : null;
  const pdPlanet = vim.pd ? extractPlanetFromDashaLord(vim.pd.lord, vim.pd.subLabel) : null;
  const activeVimPlanets = [mdPlanet, adPlanet, pdPlanet].filter((p): p is PlanetId => Boolean(p));
  const dashaSandhiChidra = detectDashaSandhiChidra(vim.md, vim.ad, targetDateIso);

  const shadbalaById = new Map(natalChart.phase2.shadbala.map((r) => [r.planet, r]));
  const bhavaBalaByHouse = new Map((natalChart.phase2.bhavaBala ?? []).map((b) => [b.house, b]));
  const sodhita = natalChart.phase2.ashtakavarga.sodhita;
  const presentYogas = natalChart.phase2.yogas.filter((y) => y.isPresent);

  // Jaimini Raja Yoga check: AK+AmK, AK+PK, or AmK+DK mutual association/Rashi Drishti
  const ckMap = new Map(natalChart.phase3.jaimini.charaKarakas.map((c) => [c.code, c]));
  const jaiminiRajaPairs: Array<{ label: string; signs: [number, number] }> = [];
  const checkJaiminiPair = (aCode: 'AK' | 'AmK', bCode: 'AmK' | 'PK' | 'DK') => {
    const a = ckMap.get(aCode);
    const b = ckMap.get(bCode);
    if (!a || !b) return;
    if (a.signIndex === b.signIndex || getJaiminiRashiAspectTargets(a.signIndex).includes(b.signIndex)) {
      jaiminiRajaPairs.push({ label: `${aCode}–${bCode} (${a.planet}/${b.planet})`, signs: [a.signIndex, b.signIndex] });
    }
  };
  checkJaiminiPair('AK', 'AmK');
  checkJaiminiPair('AK', 'PK');
  checkJaiminiPair('AmK', 'DK');

  const charaMdIdx = chara.md ? extractSignIndexFromDashaLord(chara.md.lord) : null;
  const charaAdIdx = chara.ad ? extractSignIndexFromDashaLord(chara.ad.lord) : null;

  const transitById = new Map<PlanetId, TransitPlanetOverlay>();
  if (transitOverlay) {
    for (const tp of transitOverlay.planets) {
      transitById.set(tp.id, tp);
    }
  }
  const jupT = transitById.get('Jupiter');
  const satT = transitById.get('Saturn');
  const moonT = transitById.get('Moon');
  const rahuT = transitById.get('Rahu');
  const ketuT = transitById.get('Ketu');
  const sunT = transitById.get('Sun');
  const hasLiveTransits = Boolean(jupT && satT);
  const natalMoonPos = natalById.get('Moon');
  const ghatikaLagna = natalChart.phase2.specialLagnas.find((s) => s.id === 'ghatika_lagna');
  const induLagna = natalChart.phase2.specialLagnas.find((s) => s.id === 'indu_lagna');

  // Build BPHS Vol 1 & 2 Dasha analysis (functional lordships, Avasthas, mutual axis, yogas, Kakshya) ONCE
  const bphsDashaAnalysis = mdPlanet
    ? buildBphsDashaAnalysis({
        natalChart,
        level: pdPlanet ? 'pratyantar' : adPlanet ? 'antar' : 'maha',
        mdPlanet,
        adPlanet,
        pdPlanet,
        transitOverlays: transitOverlay?.planets ?? [],
        transitPlanets: [],
        transitDate: targetDateIso,
      })
    : null;

  const domains: MasterDomainVerdict[] = MASTER_DOMAINS.map((spec) => {
    const supportiveSet = new Set(spec.supportiveHouses);
    const counterSet = new Set(spec.counterHouses);
    const primarySignIdx = (lagnaIdx + spec.primaryHouse - 1) % 12;
    const secondarySignIdx = (lagnaIdx + spec.secondaryHouse - 1) % 12;
    const primarySignName = SIGNS[primarySignIdx].english;
    const primaryLord = SIGNS[primarySignIdx].lord;
    const houseLordOf = (h: number): PlanetId => SIGNS[(lagnaIdx + h - 1) % 12].lord;
    const supportiveLords = new Set(spec.supportiveHouses.map(houseLordOf));
    const counterLords = new Set(spec.counterHouses.map(houseLordOf));

    const frictionNotes: string[] = [];

    // -------------------------------------------------------------------------
    // 1. PARASHARI (BPHS): Bhava Bala + Ishta/Kashta + House Lord + Active Dasha + Yogas
    // -------------------------------------------------------------------------
    let paraRaw = 40;
    const paraHits: string[] = [];
    let paraCounterHits = 0;

    const bhavaRow = bhavaBalaByHouse.get(spec.primaryHouse);
    let bhavaBalaSummary = `H${spec.primaryHouse} ${primarySignName}`;
    if (bhavaRow) {
      bhavaBalaSummary = `H${spec.primaryHouse} Bhava Bala ${bhavaRow.totalRupas.toFixed(1)} Rupas (${bhavaRow.strengthBand}, #${bhavaRow.rank}/12)`;
      if (bhavaRow.strengthBand === 'Strong') {
        paraRaw += 8;
        paraHits.push(`Strong H${spec.primaryHouse} Bhava (${bhavaRow.totalRupas.toFixed(1)}R)`);
      } else if (bhavaRow.strengthBand === 'Weak') {
        paraRaw -= 10;
        paraCounterHits += 1;
        frictionNotes.push(`Weak H${spec.primaryHouse} Bhava Bala (${bhavaRow.totalRupas.toFixed(1)} Rupas) limits house delivery.`);
      }
    }

    const primaryLordPos = natalById.get(primaryLord);
    const primaryLordShad = shadbalaById.get(primaryLord as never);
    if (primaryLordPos) {
      if (
        primaryLordPos.dignity === 'Exalted' ||
        primaryLordPos.dignity === 'Moolatrikona' ||
        primaryLordPos.dignity === 'Own Sign'
      ) {
        paraRaw += 12;
        paraHits.push(`H${spec.primaryHouse} lord ${primaryLord} ${primaryLordPos.dignity.toLowerCase()}`);
      } else if (primaryLordPos.dignity === 'Debilitated') {
        paraRaw -= 10;
        paraCounterHits += 1;
      }
      if (supportiveSet.has(primaryLordPos.wholeSignHouse)) {
        paraRaw += 6;
      }
    }
    if (primaryLordShad?.netIshtaKashta !== undefined) {
      if (primaryLordShad.netIshtaKashta >= 8) paraRaw += 5;
      else if (primaryLordShad.netIshtaKashta <= -8) {
        paraRaw -= 6;
        paraCounterHits += 1;
      }
    }

    const roleWeights: Array<{ planet: PlanetId | null; role: string; w: number }> = [
      { planet: mdPlanet, role: 'MD', w: 16 },
      { planet: adPlanet, role: 'AD', w: 12 },
      { planet: pdPlanet, role: 'PD', w: 7 },
    ];
    let dashaDirectSupport = 0;
    for (const rw of roleWeights) {
      if (!rw.planet) continue;
      const pPos = natalById.get(rw.planet);
      if (!pPos) continue;
      const pShad = shadbalaById.get(rw.planet as never);
      const ishtaMod =
        pShad?.netIshtaKashta !== undefined
          ? pShad.netIshtaKashta >= 8
            ? 1.15
            : pShad.netIshtaKashta <= -8
              ? 0.72
              : 1.0
          : 1.0;

      const sandhiRow = natalChart.phase2.bhavaSandhi?.byPlanet?.[rw.planet];
      const sandhiMod = sandhiRow ? sandhiRow.deliveryFactor : 1.0;

      const isSup = supportiveLords.has(rw.planet) || supportiveSet.has(pPos.wholeSignHouse);
      if (isSup) {
        paraRaw += rw.w * ishtaMod * sandhiMod;
        dashaDirectSupport += rw.w;
        const yieldTag = pShad?.ishtaVerdict === 'Friction-Prone' ? ' [high Kashta]' : '';
        const sandhiTag = sandhiRow?.isSandhi ? ` [${sandhiRow.band}]` : '';
        paraHits.push(`${rw.role} ${rw.planet} (H${pPos.wholeSignHouse}${yieldTag}${sandhiTag})`);
      } else if (counterLords.has(rw.planet) && counterSet.has(pPos.wholeSignHouse)) {
        paraRaw -= rw.w * 0.4;
        paraCounterHits += 1;
      }
      if (pShad?.ishtaVerdict === 'Friction-Prone' && (rw.role === 'MD' || rw.role === 'AD')) {
        paraRaw -= 4;
      }
      if (sandhiRow?.isSandhi && (rw.role === 'MD' || rw.role === 'AD')) {
        paraRaw += sandhiRow.penaltyPoints * 0.5;
        frictionNotes.push(
          `${rw.role} ${rw.planet} is in ${sandhiRow.band} (${sandhiRow.distanceToBoundaryDeg}° from H${sandhiRow.nearestBoundaryHouse} edge) — delivery softened.`,
        );
      }
    }

    // Active BPHS Yoga Activation (running MD/AD/PD lord participates in a present natal Yoga)
    const activeBphsYogas = presentYogas.filter((y) =>
      y.involvedPlanets.some((ip) => activeVimPlanets.includes(ip)) &&
      (y.involvedPlanets.includes(primaryLord) ||
        y.category === 'Raja Yoga' ||
        y.category === 'Dhana Yoga' ||
        y.category === 'Pancha Mahapurusha' ||
        y.category === 'Lunar Yoga'),
    );
    const isCautionYoga = (name: string) =>
      /kemadruma|arishta|daridra|shakata|grahana|vish|angarak|mangal.*dosha|kuja.*dosha|kalasarpa/i.test(name);
    const activeBeneficYogas = activeBphsYogas.filter((y) => !isCautionYoga(y.name));
    const activeArishtaYogas = presentYogas.filter(
      (y) =>
        isCautionYoga(y.name) &&
        y.involvedPlanets.some((ip) => ip === mdPlanet || ip === adPlanet),
    );
    if (activeBeneficYogas.length > 0) {
      paraRaw += Math.min(10, activeBeneficYogas.length * 5);
      paraHits.push(`Yoga active: ${activeBeneficYogas[0].name}`);
    }
    if (activeArishtaYogas.length > 0) {
      paraRaw -= 6;
      paraCounterHits += 1;
    }

    // Blend BPHS Vol 1 & 2 dasha rules analysis (functional nature, Avasthas, mutual axis, yogas)
    let bphsRuleNote = '';
    if (bphsDashaAnalysis) {
      paraRaw += Math.round(bphsDashaAnalysis.bphsScoreDelta * 0.45);
      const axis = bphsDashaAnalysis.mutualGeometries[0];
      const trigNames = bphsDashaAnalysis.triggeredYogas.slice(0, 2).map((y) => y.name);
      if (trigNames.length > 0 && activeBeneficYogas.length === 0) {
        paraRaw += Math.min(6, trigNames.length * 3);
        paraHits.push(`BPHS Yoga: ${trigNames[0]}`);
      }
      bphsRuleNote = ` · BPHS Rules ${bphsDashaAnalysis.bphsScoreDelta >= 0 ? '+' : ''}${bphsDashaAnalysis.bphsScoreDelta}${axis ? ` (${axis.axisName.replace(/\s*\([^)]*\)/g, '')})` : ''}`;
    }

    // Domain-specific Special Lagna activation: Ghatika Lagna (authority -> career), Indu Lagna (prosperity -> wealth)
    const activeDashaSigns = activeVimPlanets
      .map((pid) => natalById.get(pid)?.signIndex)
      .filter((s): s is number => typeof s === 'number');
    if (spec.id === 'career' && ghatikaLagna) {
      const glActivated =
        activeDashaSigns.includes(ghatikaLagna.signIndex) ||
        jupT?.signIndex === ghatikaLagna.signIndex;
      if (glActivated) {
        paraRaw += 3;
        paraHits.push(`Ghatika Lagna (${ghatikaLagna.signName}) activated`);
      }
    } else if (spec.id === 'wealth' && induLagna) {
      const ilActivated =
        activeDashaSigns.includes(induLagna.signIndex) ||
        jupT?.signIndex === induLagna.signIndex;
      if (ilActivated) {
        paraRaw += 3;
        paraHits.push(`Indu Lagna (${induLagna.signName}) activated`);
      }
    }

    const paraScore = clamp(paraRaw);
    const paraFriction = paraCounterHits >= 2;
    if (paraFriction) {
      frictionNotes.push(`Parashari counter-house Dasha / Kashta friction asks for measured pacing.`);
    }
    const paraPillar: MasterPillarSignal = {
      pillar: 'Parashari',
      status: toPillarStatus(paraScore, paraFriction),
      score: paraScore,
      conciseSignal:
        paraHits.length > 0
          ? paraHits.slice(0, 2).join(' · ')
          : `H${spec.primaryHouse} lord ${primaryLord} in H${primaryLordPos?.wholeSignHouse ?? spec.primaryHouse}`,
      auditDetail: `${bhavaBalaSummary} · Lord ${primaryLord} ${primaryLordPos?.dignity ?? ''}${primaryLordShad?.ishtaVerdict ? ` (${primaryLordShad.ishtaVerdict}, Ishta ${primaryLordShad.ishtaPhala}/Kashta ${primaryLordShad.kashtaPhala})` : ''} · Active Vimshottari ${vim.label}${activeBeneficYogas.length > 0 ? ` · Yogas: ${activeBeneficYogas.slice(0, 2).map((y) => y.name).join(', ')}` : ''}${bphsRuleNote}`,
    };

    // -------------------------------------------------------------------------
    // 2. JAIMINI: Chara Karaka Rashi Drishti + Arudha + Argala + Jaimini Raja Yoga
    // -------------------------------------------------------------------------
    const karaka = natalChart.phase3.jaimini.charaKarakas.find(
      (ck) => ck.code === spec.jaiminiKaraka,
    );
    const arudha = natalChart.phase3.jaimini.arudhaPadas.find((a) => a.code === spec.arudhaCode);
    const argalaEntries =
      natalChart.phase3.jaimini.argalaBySign?.[primarySignIdx] ??
      computeArgalaForSign(primarySignIdx, natalChart.planets);
    const primaryArg = argalaEntries.filter(
      (e) => e.argalaHouseOffset === 2 || e.argalaHouseOffset === 4 || e.argalaHouseOffset === 11,
    );
    const argSupport = primaryArg.filter(
      (e) => e.status === 'Unobstructed' || e.status === 'Net Active',
    ).length;
    const argObstructed = primaryArg.filter((e) => e.status === 'Obstructed').length;
    const virodhaFriction = argObstructed > argSupport;

    let jaiminiRaw = 38;
    const jaiminiParts: string[] = [];
    let jaiminiRajaActivated: string | null = null;

    if (karaka && charaMdIdx !== null) {
      const mdAspects = getJaiminiRashiAspectTargets(charaMdIdx);
      const adAspects = charaAdIdx !== null ? getJaiminiRashiAspectTargets(charaAdIdx) : [];
      if (karaka.signIndex === charaMdIdx || mdAspects.includes(karaka.signIndex)) {
        jaiminiRaw += 20;
        jaiminiParts.push(`${karaka.code} (${karaka.planet}) links Chara MD`);
      } else if (
        charaAdIdx !== null &&
        (karaka.signIndex === charaAdIdx || adAspects.includes(karaka.signIndex))
      ) {
        jaiminiRaw += 13;
        jaiminiParts.push(`${karaka.code} (${karaka.planet}) links Chara AD`);
      }

      // Check Jaimini Raja Yoga activation by Chara MD/AD sign
      for (const pair of jaiminiRajaPairs) {
        const hitsMd =
          pair.signs.includes(charaMdIdx) ||
          pair.signs.some((s) => mdAspects.includes(s));
        const hitsAd =
          charaAdIdx !== null &&
          (pair.signs.includes(charaAdIdx) || pair.signs.some((s) => adAspects.includes(s)));
        if (hitsMd || hitsAd) {
          jaiminiRaw += hitsMd ? 8 : 5;
          jaiminiRajaActivated = `Jaimini Raja Yoga ${pair.label} active`;
          jaiminiParts.push(jaiminiRajaActivated);
          break;
        }
      }
    }

    if (arudha && charaMdIdx !== null) {
      const rel = getWholeSignHouse(arudha.padaSignIndex, charaMdIdx);
      if ([1, 5, 9, 10, 11].includes(rel)) {
        jaiminiRaw += 13;
        jaiminiParts.push(`${arudha.code} (${arudha.padaSignName}) in ${rel}th from Chara MD`);
      }
    }

    if (argSupport > argObstructed) {
      jaiminiRaw += 11;
      jaiminiParts.push(`Net supportive Argala on ${primarySignName}`);
    } else if (virodhaFriction) {
      jaiminiRaw -= 12;
      frictionNotes.push(`Jaimini Virodha Argala on H${spec.primaryHouse} (${primarySignName}) adds rework.`);
    }

    // Karakamsha / Atmakaraka transit activation (live Jupiter & Saturn over KL / AK)
    const klInfo = natalChart.phase3.jaimini.karakamsha;
    let klNote = '';
    if (jupT && satT && klInfo) {
      const akNatal = natalById.get(klInfo.atmakaraka);
      const klAct = evaluateKarakamshaTransitActivation({
        karakamsha: klInfo,
        atmakarakaNatalSignIndex: akNatal ? akNatal.signIndex : null,
        jupiterTransitSignIndex: jupT.signIndex,
        saturnTransitSignIndex: satT.signIndex,
        domainId: spec.id,
      });
      jaiminiRaw += klAct.scoreDelta;
      klNote = ` | ${klAct.summary}`;
      if (klAct.hasStrongActivation) {
        jaiminiParts.push(klAct.signals[0]);
      }
    }

    const jaiminiScore = clamp(jaiminiRaw);
    const jaiminiPillar: MasterPillarSignal = {
      pillar: 'Jaimini',
      status: toPillarStatus(jaiminiScore, virodhaFriction),
      score: jaiminiScore,
      conciseSignal:
        jaiminiParts.length > 0
          ? jaiminiParts[0]
          : `Chara ${chara.label} · ${karaka?.code ?? 'AK'} ${karaka?.planet ?? ''}`,
      auditDetail: `Chara ${chara.label} | ${karaka?.code ?? 'AK'} ${karaka?.planet ?? ''} | ${arudha?.code ?? ''} ${arudha?.padaSignName ?? ''} | Argala ${argSupport} support vs ${argObstructed} obstructed${jaiminiRajaActivated ? ` | ${jaiminiRajaActivated}` : ''}${klNote}`,
    };

    // -------------------------------------------------------------------------
    // 3. KP 4-STEP STELLAR: Cusp Sub-Lord + Weighted Significator-Overlap Gate (A–D)
    // -------------------------------------------------------------------------
    const cusp = natalChart.phase3.kp.cusps.find((c) => c.house === spec.primaryHouse);
    const cslPlanet: PlanetId = cusp?.subLord ?? primaryLord;
    const sslPlanet: PlanetId = cusp?.subSubLord ?? cslPlanet;
    const cslEval = scoreKpProfile(kpProfiles.get(cslPlanet), supportiveSet, counterSet);
    const sslEval = scoreKpProfile(kpProfiles.get(sslPlanet), supportiveSet, counterSet);
    const mdKp = scoreKpProfile(mdPlanet ? kpProfiles.get(mdPlanet) : undefined, supportiveSet, counterSet);
    const adKp = scoreKpProfile(adPlanet ? kpProfiles.get(adPlanet) : undefined, supportiveSet, counterSet);
    const pdKp = scoreKpProfile(pdPlanet ? kpProfiles.get(pdPlanet) : undefined, supportiveSet, counterSet);

    // Explicit KP A/B/C/D significator-overlap check for target cusp
    const targetHouseSig = natalChart.phase3.kp.houseSignificators.find(
      (hs) => hs.house === spec.primaryHouse,
    );
    const sigTierWeight = (p: PlanetId | null): { tier: string | null; weight: number } => {
      if (!p || !targetHouseSig) return { tier: null, weight: 0 };
      if (targetHouseSig.levelA.includes(p)) return { tier: 'A', weight: 4 };
      if (targetHouseSig.levelB.includes(p)) return { tier: 'B', weight: 3 };
      if (targetHouseSig.levelC.includes(p)) return { tier: 'C', weight: 2 };
      if (targetHouseSig.levelD.includes(p)) return { tier: 'D', weight: 1 };
      return { tier: null, weight: 0 };
    };
    const mdSig = sigTierWeight(mdPlanet);
    const adSig = sigTierWeight(adPlanet);
    const pdSig = sigTierWeight(pdPlanet);
    const cslSig = sigTierWeight(cslPlanet);
    const kpOverlapScore = mdSig.weight * 0.45 + adSig.weight * 0.35 + pdSig.weight * 0.2;
    const kpOverlapParts = [
      mdPlanet && mdSig.tier ? `MD ${mdPlanet}[${mdSig.tier}]` : null,
      adPlanet && adSig.tier ? `AD ${adPlanet}[${adSig.tier}]` : null,
      pdPlanet && pdSig.tier ? `PD ${pdPlanet}[${pdSig.tier}]` : null,
    ].filter((s): s is string => Boolean(s));

    const cslPos = natalById.get(cslPlanet);
    const cslSignNature = cslPos ? evaluateKpSignNature(cslPos.signIndex) : null;
    const cslInFruitfulSign = cslSignNature?.fertility === 'Fruitful';
    const cslIsSignificatorAndFruitful = (cslSig.weight > 0 || cslEval.pos >= 2) && cslInFruitfulSign;

    const dashaPos = mdKp.pos * 0.45 + adKp.pos * 0.35 + pdKp.pos * 0.2;
    const dashaNeg = mdKp.neg * 0.45 + adKp.neg * 0.35 + pdKp.neg * 0.2;

    let kpRaw =
      32 +
      Math.min(24, cslEval.pos * 3.0) +
      Math.min(8, sslEval.pos * 1.2) +
      Math.min(24, dashaPos * 4.0) +
      Math.min(12, kpOverlapScore * 3.5);
    kpRaw -= Math.min(18, cslEval.neg * 2.0 + dashaNeg * 2.4);

    if (cslIsSignificatorAndFruitful) kpRaw += 5;
    if (kpOverlapParts.length === 0) kpRaw -= 7; // Convergence penalty when no active dasha lord represents target cusp A–D

    if (spec.checkFertility && cusp) {
      const signNature = evaluateKpSignNature(cusp.signIndex);
      if (signNature.fertility === 'Fruitful') kpRaw += 4;
      else if (signNature.fertility === 'Barren / Slow Yield') kpRaw -= 4;
    }

    const kpScore = clamp(kpRaw);
    const kpMatched = Array.from(new Set([...mdKp.posHouses, ...adKp.posHouses, ...pdKp.posHouses])).sort(
      (a, b) => a - b,
    );
    const kpNegMatched = Array.from(
      new Set([...cslEval.negHouses, ...mdKp.negHouses, ...adKp.negHouses]),
    ).sort((a, b) => a - b);
    const kpFriction =
      (dashaNeg >= 3.0 && dashaNeg >= dashaPos * 0.72) ||
      (cslEval.neg > 0 && cslEval.neg >= cslEval.pos * 0.75);

    const kpOverlapSummary =
      kpOverlapParts.length > 0
        ? `H${spec.primaryHouse} A–D overlap: ${kpOverlapParts.join(', ')}${cslIsSignificatorAndFruitful ? ' · Fruitful CSL' : ''}`
        : `No direct MD/AD/PD overlap in H${spec.primaryHouse} A–D significators`;

    if (kpFriction) {
      frictionNotes.push(
        `KP counter-houses (${kpNegMatched.map((h) => `H${h}`).join(', ') || 'CSL friction'}) require tighter verification.`,
      );
    }

    const kpPillar: MasterPillarSignal = {
      pillar: 'KP',
      status: toPillarStatus(kpScore, kpFriction),
      score: kpScore,
      conciseSignal:
        kpOverlapParts.length > 0
          ? `H${spec.primaryHouse} CSL ${cslPlanet} · ${kpOverlapParts.slice(0, 2).join(', ')}`
          : kpMatched.length > 0
            ? `H${spec.primaryHouse} CSL ${cslPlanet} · Dasha activates ${kpMatched.map((h) => `H${h}`).join(', ')}`
            : `H${spec.primaryHouse} CSL ${cslPlanet} · SSL ${sslPlanet}`,
      auditDetail: `H${spec.primaryHouse} CSL ${cslPlanet} (pos H${cslEval.posHouses.join(',') || '—'} / counter H${cslEval.negHouses.join(',') || '—'}${cslSignNature ? `, ${cslSignNature.fertility}` : ''}) · ${kpOverlapSummary} · SSL ${sslPlanet}`,
    };

    // -------------------------------------------------------------------------
    // 4. LIVE TRANSITS: Double Transit + Sodhita Transit Efficacy + KP Gochara Locks
    // -------------------------------------------------------------------------
    let transitScore = 48;
    let transitFriction = false;
    let transitConcise = 'Awaiting live ephemeris overlay';
    let transitAudit = 'Natal Ashtakavarga baseline active; live transits syncing.';

    if (jupT && satT) {
      let tRaw = 30;
      const jupPrimary = getParashariDoubleTransitLink('Jupiter', jupT.signIndex, primarySignIdx);
      const satPrimary = getParashariDoubleTransitLink('Saturn', satT.signIndex, primarySignIdx);
      const dtPrimary = Boolean(jupPrimary && satPrimary);

      const jupSec = getParashariDoubleTransitLink('Jupiter', jupT.signIndex, secondarySignIdx);
      const satSec = getParashariDoubleTransitLink('Saturn', satT.signIndex, secondarySignIdx);
      const dtSec = Boolean(jupSec && satSec);

      if (dtPrimary) tRaw += 38;
      else if (dtSec) tRaw += 26;
      else if (jupPrimary || satPrimary) tRaw += 16;
      else if (jupSec || satSec) tRaw += 9;

      // Domain-specific KP Gochara star/sub lock onto THIS domain's CSL or house lord
      const domainLockTargets = new Set<PlanetId>([cslPlanet, primaryLord]);
      const domainGocharaLocks: string[] = [];
      for (const tp of [jupT, satT, rahuT, ketuT, sunT]) {
        if (!tp) continue;
        const kl = resolveKpLords(tp.longitude);
        if (domainLockTargets.has(kl.starLord)) {
          domainGocharaLocks.push(`${tp.id}→${kl.starLord}★`);
        } else if (domainLockTargets.has(kl.subLord)) {
          domainGocharaLocks.push(`${tp.id}→${kl.subLord} sub`);
        }
      }
      tRaw += Math.min(16, domainGocharaLocks.length * 8);

      // Raw Ashtakavarga BAV/SAV check
      const jBav = jupT.bavBindus ?? 4;
      const sBav = satT.bavBindus ?? 4;
      if (jBav >= 5) tRaw += 5;
      else if (jBav <= 2) tRaw -= 5;
      if (sBav >= 5) tRaw += 4;
      else if (sBav <= 2) tRaw -= 5;
      if (jupT.gocharaVerdict === 'Favorable') tRaw += 3;

      // Separate Sodhita Ashtakavarga transit efficacy + Pinda Sadhana (Rashi & Graha Pinda)
      let sodhitaNote = '';
      if (sodhita) {
        const effPrimary = sodhita.transitEfficacyBySign[primarySignIdx] ?? 50;
        const effJup = sodhita.transitEfficacyBySign[jupT.signIndex] ?? 50;
        const avgEff = Math.round((effPrimary + effJup) / 2);
        if (avgEff >= 68) tRaw += 6;
        else if (avgEff <= 30) tRaw -= 6;
        const jupPinda = sodhita.pindaByPlanet?.Jupiter;
        const satPinda = sodhita.pindaByPlanet?.Saturn;
        let pindaNote = '';
        if (jupPinda && satPinda) {
          const avgSodhya = Math.round((jupPinda.sodhyaPinda + satPinda.sodhyaPinda) / 2);
          if (avgSodhya >= 160) tRaw += 4;
          else if (avgSodhya <= 85) tRaw -= 4;
          pindaNote = ` · Pinda Jup R:${jupPinda.rashiPinda}/G:${jupPinda.grahaPinda}, Sat R:${satPinda.rashiPinda}/G:${satPinda.grahaPinda}`;
        }
        sodhitaNote = ` | Sodhita Efficacy ${avgEff}/100 (H${spec.primaryHouse} ${sodhita.sodhitaSarva.signs[primarySignIdx]} reduced bindus)${pindaNote}`;
      }

      // Previously orphaned classical overlays: Saturn cycles (Sade Sati / Ashtama / Kantaka Shani),
      // Chandra Bala, and Moorthi Nirnaya (bounded weights so they refine rather than swamp the verdict).
      const classicalOverlayNotes: string[] = [];
      if (natalMoonPos) {
        const satFromMoon = getWholeSignHouse(satT.signIndex, natalMoonPos.signIndex);
        if (satFromMoon === 12) {
          tRaw -= 2;
          classicalOverlayNotes.push('Sade Sati (Rising · 12th from Moon)');
        } else if (satFromMoon === 1) {
          tRaw -= 4;
          classicalOverlayNotes.push('Sade Sati (Peak · 1st from Moon)');
          frictionNotes.push('Sade Sati peak calls for patience, discipline, and steady pacing.');
        } else if (satFromMoon === 2) {
          tRaw -= 2;
          classicalOverlayNotes.push('Sade Sati (Setting · 2nd from Moon)');
        } else if (satFromMoon === 8) {
          tRaw -= 4;
          classicalOverlayNotes.push('Ashtama Shani (8th from Moon)');
          frictionNotes.push('Ashtama Shani asks for measured buffers and careful follow-through.');
        } else if (satFromMoon === 4 || satFromMoon === 10) {
          tRaw -= 2;
          classicalOverlayNotes.push(`Kantaka Shani (${satFromMoon}th from Moon)`);
        }

        if (moonT) {
          const moonFromMoon = getWholeSignHouse(moonT.signIndex, natalMoonPos.signIndex);
          if (moonFromMoon === 1 || moonFromMoon === 3 || moonFromMoon === 6 || moonFromMoon === 7 || moonFromMoon === 10 || moonFromMoon === 11) {
            tRaw += 2;
            classicalOverlayNotes.push(`Chandra Bala H${moonFromMoon} (Supportive)`);
          } else if (moonFromMoon === 4 || moonFromMoon === 8 || moonFromMoon === 12) {
            tRaw -= 2;
            classicalOverlayNotes.push(`Chandra Bala H${moonFromMoon} (Watchful)`);
          }

          const moorthi = computeMoorthiNirnaya(natalMoonPos.signIndex, moonT.signIndex);
          const boundedMoorthiDelta =
            moorthi.murti === 'Gold'
              ? 2
              : moorthi.murti === 'Silver'
                ? 1
                : moorthi.murti === 'Copper'
                  ? 0
                  : -1;
          tRaw += boundedMoorthiDelta;
          classicalOverlayNotes.push(`Moorthi: ${moorthi.murti} (${moorthi.sanskrit})`);
        }
      }
      const classicalOverlaySuffix =
        classicalOverlayNotes.length > 0 ? ` | ${classicalOverlayNotes.join(' · ')}` : '';

      transitScore = clamp(tRaw);
      transitFriction =
        (jupT.gocharaVerdict === 'Challenging' && satT.gocharaVerdict === 'Challenging') ||
        (jBav <= 2 && sBav <= 2);

      if (transitFriction) {
        frictionNotes.push(
          `Low transit bindus (Jup ${jBav}/8, Sat ${sBav}/8) slow external delivery.`,
        );
      }

      transitConcise = dtPrimary
        ? `Double Transit CONFIRMED on H${spec.primaryHouse} (${primarySignName})`
        : dtSec
          ? `Double Transit CONFIRMED on H${spec.secondaryHouse}`
          : jupPrimary || satPrimary
            ? `${jupPrimary ? `Jupiter ${jupPrimary}` : `Saturn ${satPrimary}`} on H${spec.primaryHouse}`
            : domainGocharaLocks.length > 0
              ? `Transit locks H${spec.primaryHouse} lord/CSL (${domainGocharaLocks.slice(0, 2).join(', ')})`
              : jupSec || satSec
                ? `${jupSec ? `Jupiter` : `Saturn`} primes secondary H${spec.secondaryHouse}`
                : `No direct Jupiter/Saturn Parashari lock on H${spec.primaryHouse} (${primarySignName})`;

      transitAudit = `Parashari Double Transit H${spec.primaryHouse} (${primarySignName}): Jup ${jupPrimary ?? 'none'}, Sat ${satPrimary ?? 'none'} | Domain CSL/Lord KP Locks: ${domainGocharaLocks.join(', ') || 'None'} | Jup ${jupT.signName} (BAV ${jBav}/8, SAV ${jupT.savBindus}) · Sat ${satT.signName} (BAV ${sBav}/8, SAV ${satT.savBindus})${sodhitaNote}${classicalOverlaySuffix}`;
    }

    const transitPillar: MasterPillarSignal = {
      pillar: 'Transits',
      status: hasLiveTransits ? toPillarStatus(transitScore, transitFriction) : 'Quiet',
      score: transitScore,
      conciseSignal: transitConcise,
      auditDetail: transitAudit,
    };

    // -------------------------------------------------------------------------
    // STRICT THREE-GATE AUDIT (Promise -> Activation -> Trigger)
    // -------------------------------------------------------------------------
    const bhavaStrengthScore = bhavaRow
      ? bhavaRow.strengthBand === 'Strong'
        ? 82
        : bhavaRow.strengthBand === 'Moderate'
          ? 62
          : 34
      : 60;
    const cslPromiseScore = clamp(
      48 + cslEval.pos * 10 - cslEval.neg * 8 + (cslIsSignificatorAndFruitful ? 10 : 0),
    );
    const promiseScore = Math.round(bhavaStrengthScore * 0.5 + cslPromiseScore * 0.5);
    const promisePassed = promiseScore >= 44 && !(bhavaRow?.strengthBand === 'Weak' && cslEval.pos < 1.5);

    const activationScore = clamp(
      34 +
        Math.min(26, dashaDirectSupport) +
        Math.min(20, kpOverlapScore * 6) +
        (activeBeneficYogas.length > 0 ? 12 : 0) +
        (jaiminiRajaActivated ? 10 : 0) +
        (jaiminiScore >= 58 ? 8 : 0),
    );
    const activationPassed =
      activationScore >= 46 && (dashaDirectSupport > 0 || kpOverlapParts.length > 0 || jaiminiScore >= 58);

    const triggerScore = hasLiveTransits ? transitScore : 50;
    const triggerPassed = !hasLiveTransits || transitScore >= 52;

    const pillars = [paraPillar, jaiminiPillar, kpPillar, transitPillar];
    const activePillars = hasLiveTransits ? pillars : pillars.slice(0, 3);
    const systemsAgreeing = activePillars.filter(
      (p) => p.status === 'Aligned' || p.status === 'Supportive',
    ).length;

    // Learned domain-specific pillar weights (falls back cleanly to classical defaults when sample size is low)
    const fallbackWeights = hasLiveTransits
      ? { parashari: 0.25, jaimini: 0.23, kp: 0.28, transit: 0.24 }
      : { parashari: 0.34, jaimini: 0.3, kp: 0.36, transit: 0 };
    const resolvedW = resolveDomainPillarWeights(spec.label, learnedDomainWeights, fallbackWeights);
    const activeW = hasLiveTransits
      ? resolvedW.weights
      : (() => {
          const sum3 = Math.max(0.01, resolvedW.weights.parashari + resolvedW.weights.jaimini + resolvedW.weights.kp);
          return {
            parashari: resolvedW.weights.parashari / sum3,
            jaimini: resolvedW.weights.jaimini / sum3,
            kp: resolvedW.weights.kp / sum3,
            transit: 0,
          };
        })();

    const weightedScore = hasLiveTransits
      ? paraScore * activeW.parashari +
        jaiminiScore * activeW.jaimini +
        kpScore * activeW.kp +
        transitScore * activeW.transit
      : paraScore * activeW.parashari +
        jaiminiScore * activeW.jaimini +
        kpScore * activeW.kp;

    // Tithi Pravesha independent annual cross-check
    let tithiPraveshaDelta = 0;
    let tithiPraveshaAlignment: string | undefined;
    if (tithiPravesha) {
      const agr = tithiPravesha.tajikaCrossCheck.agreementLevel;
      if (agr === 'Aligned') tithiPraveshaDelta += 4;
      else if (agr === 'Divergent') tithiPraveshaDelta -= 3;
      const vaaraMatchesDomain =
        tithiPravesha.vaaraLord === primaryLord ||
        tithiPravesha.vaaraLordHouse === spec.primaryHouse ||
        supportiveSet.has(tithiPravesha.vaaraLordHouse);
      if (vaaraMatchesDomain) tithiPraveshaDelta += 2;
      tithiPraveshaAlignment = `TP ${tithiPravesha.varshaYear}: ${agr} vs Tajika · Varesha ${tithiPravesha.vaaraLord} (H${tithiPravesha.vaaraLordHouse})`;
    }

    // Agreement is already reflected in the weighted pillar average, and birth-time
    // instability is epistemic uncertainty — NOT a negative outcome signal. Keep the
    // point score unbiased so calibration curves stay honest; reflect instability via
    // confidence capping and status caution instead.
    const preCapScore = clamp(weightedScore + tithiPraveshaDelta);
    let masterScore = preCapScore;
    let cappedByGate: ThreeGateAudit['cappedByGate'] = 'None';

    if (!promisePassed && masterScore > 48) {
      masterScore = 48;
      cappedByGate = 'Natal Promise Gate';
    } else if (!activationPassed && masterScore > 58) {
      masterScore = 58;
      cappedByGate = 'Dasha/Yoga Activation Gate';
    } else if (dashaSandhiChidra.isSandhiOrChidra && masterScore > 64) {
      masterScore = 64;
      cappedByGate = 'Dasha Sandhi/Chidra Variance Cap';
    }

    if (dashaSandhiChidra.isSandhiOrChidra && dashaSandhiChidra.note) {
      frictionNotes.push(dashaSandhiChidra.note);
    }

    const gateAudit: ThreeGateAudit = {
      promisePassed,
      promiseScore,
      promiseReason: promisePassed
        ? `${bhavaBalaSummary} & CSL ${cslPlanet} uphold natal promise.`
        : `Weak natal promise (${bhavaBalaSummary}, CSL ${cslPlanet}) caps maximum verdict.`,
      activationPassed,
      activationScore,
      activationReason: activationPassed
        ? `Active dashas/yogas engage H${spec.primaryHouse} (${kpOverlapParts.length > 0 ? kpOverlapParts.join(', ') : vim.label}).`
        : `Dormant dasha/yoga activation for H${spec.primaryHouse} — transit triggers alone cannot force peak results.`,
      triggerPassed,
      triggerScore,
      triggerReason: hasLiveTransits
        ? transitConcise
        : 'Natal-only mode (no live transit trigger overlay).',
      cappedByGate,
      preCapScore,
      postCapScore: masterScore,
    };

    const bphsTriggeredNames = bphsDashaAnalysis
      ? bphsDashaAnalysis.triggeredYogas.slice(0, 2).map((y) => y.name)
      : [];
    const combinedYogaNames = Array.from(
      new Set([...activeBeneficYogas.slice(0, 2).map((y) => y.name), ...bphsTriggeredNames]),
    );
    const yogaActivationSummary =
      combinedYogaNames.length > 0 || jaiminiRajaActivated
        ? [...combinedYogaNames, ...(jaiminiRajaActivated ? [jaiminiRajaActivated] : [])].join(' · ')
        : 'No major natal Raja/Dhana Yoga directly triggered by running MD/AD';

    let status: MasterVerdictStatus;
    if (
      systemsAgreeing >= 3 &&
      masterScore >= 68 &&
      frictionNotes.length === 0 &&
      stability.status === 'Holds' &&
      promisePassed &&
      activationPassed &&
      !dashaSandhiChidra.isSandhiOrChidra
    ) {
      status = 'Aligned Peak';
    } else if (
      frictionNotes.length >= 2 ||
      (kpFriction && masterScore >= 52) ||
      (virodhaFriction && masterScore >= 52) ||
      dashaSandhiChidra.isSandhiOrChidra
    ) {
      status = 'Conditional / Friction';
    } else if (systemsAgreeing >= 2 && masterScore >= 56 && promisePassed) {
      status =
        stability.status === 'Flips — Rectify First' || stability.status === 'Birth Time Unknown'
          ? 'Conditional / Friction'
          : 'Supportive';
    } else {
      status = 'Consolidate';
    }

    const calibratedProbability = predictCalibratedProbability(
      calibrationModel,
      masterScore,
      spec.id,
      ageYearsAtTarget,
    );

    // Evidence-quality confidence: uncalibrated readings can never be "High", and weak
    // cross-system agreement, birth-time instability, or active friction lowers confidence.
    let confidencePoints = 2;
    const confidenceReasons: string[] = [];
    if (calibratedProbability) {
      const ciWidth =
        calibratedProbability.wilsonHighPercent - calibratedProbability.wilsonLowPercent;
      confidenceReasons.push(
        calibratedProbability.calibrationScope === 'domain'
          ? `domain-calibrated on ${calibratedProbability.sampleSize} graded ${spec.shortLabel.toLowerCase()} outcomes (95% CI width ${ciWidth} pts)`
          : `calibrated on ${calibratedProbability.sampleSize} graded outcomes (95% CI width ${ciWidth} pts)`,
      );
      if (ciWidth <= 28) confidencePoints += 1;
      else if (ciWidth >= 45) confidencePoints -= 1;
    } else {
      const seen = calibrationModel?.sampleSize ?? 0;
      const needed = calibrationModel?.minSampleSize ?? 15;
      confidenceReasons.push(
        seen > 0
          ? `uncalibrated: ${seen}/${needed} graded outcomes needed for probability calibration`
          : `uncalibrated heuristic: log ${needed}+ graded outcomes to unlock probability calibration`,
      );
    }

    if (stability.status === 'Holds') {
      confidencePoints += 1;
    } else {
      confidencePoints -=
        stability.status === 'Birth Time Unknown' || stability.status === 'Flips — Rectify First'
          ? 2
          : 1;
      confidenceReasons.push(
        stability.ensemble && stability.ensemble.totalSamples > 1
          ? `${stability.label} (${stability.ensemble.overallHoldCount}/${stability.ensemble.totalSamples} samples stable)`
          : stability.label,
      );
    }

    if (systemsAgreeing >= 3) confidencePoints += 1;
    else if (systemsAgreeing <= 1) confidencePoints -= 2;
    else confidencePoints -= 1;
    confidenceReasons.push(`${systemsAgreeing}/${activePillars.length} pillars agree`);

    if (frictionNotes.length > 0) {
      confidencePoints -= 1;
      confidenceReasons.push(`${frictionNotes.length} active friction flag${frictionNotes.length === 1 ? '' : 's'}`);
    }
    if (dashaSandhiChidra.isSandhiOrChidra) {
      confidencePoints -= 1;
    }

    const isSevereBirthTimeUncertainty =
      stability.status === 'Birth Time Unknown' ||
      stability.status === 'Flips — Rectify First';
    const confidence: MasterConfidenceLevel =
      isSevereBirthTimeUncertainty
        ? 'Low'
        : calibratedProbability && confidencePoints >= 4
          ? 'High'
          : confidencePoints >= 2
            ? 'Moderate'
            : 'Low';
    const confidenceReason = confidenceReasons.join('; ');

    // Lead prose with the strongest domain-distinct pillar (preferring non-generic house/karaka/DT signal)
    const sortedPillars = [...activePillars].sort((a, b) => b.score - a.score);
    const leadPillar = sortedPillars[0];
    const secondPillar = sortedPillars[1];
    const agreeingList = activePillars
      .filter((p) => p.status === 'Aligned' || p.status === 'Supportive')
      .map((p) => p.pillar);

    const formatList = (items: string[]): string => {
      if (items.length <= 1) return items[0] ?? '';
      if (items.length === 2) return `${items[0]} and ${items[1]}`;
      return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
    };

    const leadVerb = leadPillar.pillar === 'Transits' ? 'open' : 'opens';

    const plainEnglishSummary =
      status === 'Aligned Peak'
        ? `${formatList(agreeingList)} align cleanly across all three gates (Promise, Activation, Trigger): ${leadPillar.conciseSignal}, reinforced by ${secondPillar.conciseSignal}.`
        : status === 'Supportive'
          ? `${formatList(agreeingList) || leadPillar.pillar} offer steady backing (${leadPillar.conciseSignal}) with low active resistance.`
          : status === 'Conditional / Friction'
            ? `${leadPillar.pillar} ${leadVerb} momentum (${leadPillar.conciseSignal}), tempered by ${
                dashaSandhiChidra.isSandhiOrChidra
                  ? `${dashaSandhiChidra.kind} transition variance`
                  : kpFriction
                    ? `KP counter-houses (${kpNegMatched.map((h) => `H${h}`).join(', ')})`
                    : virodhaFriction
                      ? `Virodha Argala on H${spec.primaryHouse}`
                      : stability.downgradedConfidence
                        ? stability.label.toLowerCase()
                        : 'cross-system friction'
              }.`
            : cappedByGate !== 'None'
              ? `Signal capped by ${cappedByGate} (${leadPillar.conciseSignal})—focus on steady groundwork until natal activation matures.`
              : `Quieter signal across the four traditions (${leadPillar.conciseSignal})—best used for steady groundwork before the next transit trigger.`;

    const practicalFocus =
      status === 'Aligned Peak' || status === 'Supportive'
        ? spec.actionAligned
        : status === 'Conditional / Friction'
          ? spec.actionFriction
          : spec.actionConsolidate;

    const simpleStatusLabel =
      status === 'Aligned Peak'
        ? 'Strong Tailwind'
        : status === 'Supportive'
          ? 'Supportive'
          : status === 'Conditional / Friction'
            ? 'Mixed — Go Careful'
            : 'Steady Groundwork';

    const simpleSummary =
      status === 'Aligned Peak'
        ? 'Everything aligns smoothly here — a strong time to move meaningful plans forward.'
        : status === 'Supportive'
          ? 'Quiet, reliable tailwinds support steady progress here with little resistance.'
          : status === 'Conditional / Friction'
            ? 'There is real movement here, though mixed timing means double-checking details before committing.'
            : 'A calmer, lower-key stretch here — best used for planning, care, and small steady steps.';

    const simpleFrictionNote =
      frictionNotes.length > 0
        ? 'Take your time with big decisions and double-check details before locking plans in.'
        : stability.status === 'Flips — Rectify First' || stability.status === 'Birth Time Unknown'
          ? 'Exact birth time is still unverified, so treat timing cues as a gentle guide.'
          : null;

    return {
      domainId: spec.id,
      label: spec.label,
      shortLabel: spec.shortLabel,
      primaryHouse: spec.primaryHouse,
      status,
      masterScore,
      confidence,
      confidenceReason,
      calibratedProbability,
      systemsAgreeing,
      plainEnglishSummary,
      practicalFocus,
      frictionNote:
        frictionNotes[0] ??
        (stability.status === 'Flips — Rectify First' || stability.status === 'Birth Time Unknown'
          ? stability.label
          : null),
      simpleStatusLabel,
      simpleSummary,
      simpleFrictionNote,
      pillars,
      gateAudit,
      bhavaBalaSummary,
      kpOverlapSummary,
      yogaActivationSummary,
      dashaSandhiChidra,
      learnedWeightsUsed: resolvedW.usedLearned,
      pillarWeightsUsed: activeW,
      tithiPraveshaAlignment,
    };
  });

  const ranked = [...domains].sort((a, b) => b.masterScore - a.masterScore);
  const lead = ranked[0];
  const runnerUp = ranked[1];
  const watchDomain =
    domains.find((d) => d.status === 'Conditional / Friction') ??
    ranked[ranked.length - 1] ??
    null;

  const alignedCount = domains.filter(
    (d) => d.status === 'Aligned Peak' || d.status === 'Supportive',
  ).length;
  const frictionCount = domains.filter((d) => d.status === 'Conditional / Friction').length;

  const headline =
    stability.status === 'Birth Time Unknown'
      ? `${lead.label} leads (provisional — birth time unknown)`
      : lead.status === 'Aligned Peak'
        ? `${lead.label} leads today’s cross-system alignment`
        : lead.status === 'Supportive'
          ? `Steady momentum centered on ${lead.label}`
          : `Consolidation phase—focus effort selectively on ${lead.label}`;

  const leadScoreLabel = lead.calibratedProbability
    ? `Signal Index ${lead.masterScore}/100 · Calibrated ~${lead.calibratedProbability.probabilityPercent}% (95% CI ${lead.calibratedProbability.wilsonLowPercent}–${lead.calibratedProbability.wilsonHighPercent}%, n=${lead.calibratedProbability.sampleSize})`
    : `Signal Index ${lead.masterScore}/100`;

  const s1 = `Synthesizing Parashari (${vim.label}), Jaimini (${chara.label}), KP 4-Step Stellar, and ${
    hasLiveTransits ? `live ${targetDateIso} transits` : 'your natal framework'
  } places your strongest signal on ${lead.label} (${leadScoreLabel} · ${lead.systemsAgreeing}/${hasLiveTransits ? 4 : 3} systems)${
    runnerUp ? `, with secondary support in ${runnerUp.label}` : ''
  }.`;
  const s2 = stability.downgradedConfidence
    ? `Confidence is moderated because ${stability.label}. ${
        alignedCount >= 3
          ? `Otherwise, ${alignedCount} of 6 life areas lean constructive.`
          : 'Focus selectively on your top 1–2 areas until birth time is rectified.'
      }`
    : alignedCount >= 3
      ? `Overall climate leans constructive across ${alignedCount} of 6 core life domains, rewarding proactive execution over waiting on the sidelines.`
      : `Signals are selective rather than broad—channel energy into your top 1–2 highlighted domains instead of spreading effort thin.`;
  const watchReason = (watchDomain?.frictionNote ?? 'counter-house pacing').replace(/\.$/, '');
  const s3 =
    frictionCount > 0 && watchDomain
      ? `Watch for mixed cross-signals in ${watchDomain.label} (${watchReason}), where deliberate verification prevents unnecessary rework.`
      : `Low active friction across the four traditions keeps day-to-day commitments clear and well-paced.`;

  const liveSkyHeadline =
    jupT && satT
      ? `Jupiter in ${jupT.signName}${jupT.isRetrograde ? ' (R)' : ''} · Saturn in ${satT.signName}${satT.isRetrograde ? ' (R)' : ''}${
          rahuT ? ` · Rahu in ${rahuT.signName}${rahuT.isRetrograde ? ' (R)' : ' (Direct)'}` : ''
        }`
      : `Vimshottari ${vim.label} · Chara ${chara.label}`;

  // Plain-language "3 things to know today" summary with zero untranslated jargon
  const threeThingsToday: string[] = [
    `Best focus today — ${lead.label}: ${lead.practicalFocus}`,
    watchDomain && watchDomain.domainId !== lead.domainId
      ? `Be extra deliberate with ${watchDomain.label}: ${watchDomain.practicalFocus}`
      : `Steady pacing: ${runnerUp ? runnerUp.practicalFocus : 'Keep commitments structured and unhurried.'}`,
    stability.downgradedConfidence
      ? `Chart timing note: ${stability.label} — verify exact birth time in Birth Time Rectification for sharper house-level timing.`
      : `Current life chapter: ${mdPlanet ?? 'Active planetary cycle'}${adPlanet ? ` with ${adPlanet} sub-theme` : ''}${jupT ? ` while Jupiter moves through ${jupT.signName}` : ''}.`,
  ];

  // Strictly non-technical Simple-mode copy (no planet names, houses, signs, scores, or system jargon)
  const simpleThreeThingsToday: string[] = [
    `Focus your energy on ${lead.label}: ${lead.practicalFocus}`,
    watchDomain && watchDomain.domainId !== lead.domainId
      ? `Go slowly with ${watchDomain.label}: ${watchDomain.practicalFocus}`
      : `Keep a steady pace: ${runnerUp ? runnerUp.practicalFocus : 'Keep commitments simple and unhurried.'}`,
    stability.downgradedConfidence
      ? 'Your birth time is still unverified, so treat timing cues gently until confirmed.'
      : alignedCount >= 3
        ? 'Overall momentum is encouraging — say yes to clear priorities and keep routines light.'
        : 'Energy is best spent selectively — focus on 1–2 priorities rather than trying to do everything at once.',
  ];

  const simpleExecutiveSynthesis =
    alignedCount >= 3
      ? `Overall outlook leans positive across ${alignedCount} of 6 life areas, with ${lead.label} leading the way${
          runnerUp ? ` and ${runnerUp.label} close behind` : ''
        }.${
          frictionCount > 0 && watchDomain
            ? ` Move thoughtfully in ${watchDomain.label}, where patience pays off.`
            : ' Day-to-day commitments look smooth and well-paced.'
        }`
      : `This is a more selective period — put your best energy into ${lead.label}${
          runnerUp ? ` and ${runnerUp.label}` : ''
        } instead of spreading yourself thin.${
          frictionCount > 0 && watchDomain
            ? ` Take extra care with ${watchDomain.label} and verify details before committing.`
            : ''
        }`;

  return {
    targetDateIso,
    targetTimeStr: params.targetTimeStr ?? transitOverlay?.transitTime,
    observerTimezone: params.observerTimezone,
    hasLiveTransits,
    activeVimshottariChain: vim.label,
    activeCharaChain: chara.label,
    headline,
    executiveSynthesis: `${s1} ${s2} ${s3}`,
    threeThingsToday,
    simpleExecutiveSynthesis,
    simpleThreeThingsToday,
    stability,
    strongestDomainLabel: lead.label,
    watchDomainLabel: watchDomain && watchDomain.status === 'Conditional / Friction' ? watchDomain.label : null,
    liveSkyHeadline,
    domains,
    citations: [
      'Parashari (BPHS): Whole-Sign House Lordship, Planetary Dignity & Vimshottari MD/AD/PD',
      'Jaimini Upadesha Sutras: Chara Dasha, Chara Karaka Rashi Drishti, Arudha Padas & Argala vs. Virodha Argala',
      'Krishnamurti Paddhati (KP): Authentic KP Ayanamsa Placidus Cusp Sub-Lord & SSL, 4-Step Weighted Significators & Rahu/Ketu Agent Resolution',
      'Live Transits (Gochara): Strictly Parashari K.N. Rao Double Transit (Jup 1/5/7/9 · Sat 1/3/7/10), Ashtakavarga SAV/BAV & KP Star-Sub Locks',
    ],
  };
}
