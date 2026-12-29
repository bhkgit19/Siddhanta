import type {
  CalculationResult,
  DashaJaiminiCharaAnalysis,
  DashaKalachakraAnalysis,
  DashaKpHouseGroupEval,
  DashaKpStellarRow,
  DashaNaadiTransitTrigger,
  DashaPeriod,
  DashaPeriodLevel,
  DashaPeriodPredictionResult,
  DashaSystemId,
  DashaTransitPlanetInfo,
  DashaTransitTimelineWindow,
  DeityMantraRecommendation,
  EthicalRemedyItem,
  KpAyanamsaVariant,
  KpRulingPlanetsResult,
  MultiDashaSystemResult,
  PlanetId,
  PlanetPosition,
  TransitPlanetOverlay,
} from '../shared/types.ts';
import {
  angularDistance,
  evaluateCombustion,
  getWholeSignHouse,
  normalizeDegrees,
  SIGNS,
} from './parashari.ts';
import { getDashaSubPeriodTemplate, type DashaSubPeriodTemplateItem } from './multiDasha.ts';
import { buildKalachakraAnalysis } from './kalachakraAnalysis.ts';
import { resolveKpLords } from './kp.ts';
import {
  buildCanonicalKpPlanetMap,
  computeWeightedHouseScore,
  detectPlanetaryWars,
  evaluateCuspalInterlinks,
  evaluateKpSignNature,
  evaluateMoonGoAheadWindow,
  TARA_GRAHAS,
} from './kpPredictiveRules.ts';
import {
  applyKpExchangeBoosts,
  buildKpAdvancedContext,
  computeKpCilAndPositionalStatus,
  computeKpFortuna,
  evaluateBadhakaMaraka,
  evaluateKpDegreeAspects,
  evaluatePunarphooDosha,
} from './kpAdvancedRules.ts';
import { resolveJaiminiSignLord } from './jaimini.ts';
import { buildJaiminiDashaAnalysis } from './jaiminiDashaAnalysis.ts';
import { derivePrimaryIshtaDevata, PLANET_DEITY_PROFILES } from './phase4Narratives.ts';
import { buildBphsDashaAnalysis } from './bphsDashaRules.ts';
import { buildBnnDashaPeriodAnalysis } from './bnnRules.ts';
import {
  type DashaLordTrajectoryInput,
  evaluateDashaAndTransitSensitivity,
  getTransitSensitiveZoneLabels,
  resolveSensitivePointsFromCalc,
} from './sensitivePoints.ts';
import { evaluateSpecialLagnaDashaTransits } from './specialLagnaTransits.ts';

const PLANET_IDS: PlanetId[] = [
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

const DESTINY_MODIFIERS = new Set<PlanetId>(['Rahu', 'Ketu', 'Mars', 'Moon']);

const EXALTATION_SIGN: Record<PlanetId, number> = {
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

const OWN_SIGNS: Record<PlanetId, number[]> = {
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

const ETHICS_NOTE =
  'Constructive Jyotish Guidance (per Satyanarayana Naik, Naadi Transit Secrets p. 10 & classical ethics): All sensitive or challenging combinations are framed as awareness, health vigilance, patience, and careful planning—never fatalism. Free and low-cost devotional, charitable, and behavioral remedies are always ranked first.';

// ============================================================================
// LABEL & ON-DEMAND PRATYANTARDASHA HELPERS (ALL 13 DASHA SYSTEMS)
// ============================================================================

export function extractPlanetFromDashaLord(lordLabel: string, subLabel?: string): PlanetId | null {
  const candidates = [subLabel ?? '', lordLabel];
  for (const text of candidates) {
    for (const pid of PLANET_IDS) {
      if (new RegExp(`\\b${pid}\\b`, 'i').test(text)) {
        return pid;
      }
    }
  }
  return null;
}

export function extractSignIndexFromDashaLord(lordLabel: string): number | null {
  const clean = lordLabel.trim().toLowerCase();
  for (let i = 0; i < SIGNS.length; i++) {
    if (
      clean === SIGNS[i].english.toLowerCase() ||
      clean.startsWith(SIGNS[i].english.toLowerCase()) ||
      clean.includes(SIGNS[i].sanskrit.toLowerCase())
    ) {
      return i;
    }
  }
  return null;
}

export function formatDashaDuration(durationDays: number): string {
  if (!Number.isFinite(durationDays) || durationDays <= 0) return '<1h';
  if (durationDays < 1) {
    const hours = durationDays * 24;
    if (hours < 1) {
      return `${Math.max(1, Math.round(hours * 60))}m`;
    }
    return `${hours.toFixed(1)}h`;
  }
  return `${durationDays.toFixed(1)}d`;
}

export function findActiveSubPeriodOnDate(
  periods: DashaPeriod[],
  dateIso: string,
): DashaPeriod | null {
  if (!periods || periods.length === 0) return null;
  const noonMs = Date.parse(`${dateIso}T12:00:00.000Z`);
  if (Number.isFinite(noonMs)) {
    const exact = periods.find(
      (p) =>
        typeof p.startMs === 'number' &&
        typeof p.endMs === 'number' &&
        noonMs >= p.startMs &&
        noonMs < p.endMs,
    );
    if (exact) return exact;
  }
  const byRange = periods.find((p) => dateIso >= p.startDateIso && dateIso < p.endDateIso);
  if (byRange) return byRange;
  // Sub-day periods that both start and end on dateIso
  return periods.find((p) => dateIso >= p.startDateIso && dateIso <= p.endDateIso) ?? null;
}

function subdivideDashaPeriod(
  template: DashaSubPeriodTemplateItem[],
  parent: DashaPeriod,
  level: 'pratyantar' | 'sukshma' | 'prana',
  referenceNowMs: number,
): DashaPeriod[] {
  if (!template || template.length === 0) return [];

  const matchIdx = template.findIndex(
    (s) =>
      s.lord === parent.lord &&
      (!parent.subLabel || !s.subLabel || s.subLabel === parent.subLabel),
  );
  const startIdx =
    matchIdx >= 0
      ? matchIdx
      : template.findIndex((s) => s.lord.toLowerCase() === parent.lord.toLowerCase());

  const rotated =
    startIdx >= 0
      ? [...template.slice(startIdx), ...template.slice(0, startIdx)]
      : [...template];

  const totalWeight = rotated.reduce((acc, item) => acc + Math.max(0, item.weight), 0);
  if (totalWeight <= 0) return [];

  const clampedStartMs =
    typeof parent.startMs === 'number' && Number.isFinite(parent.startMs)
      ? parent.startMs
      : Date.parse(parent.startDateIso);
  const fullStartMs =
    typeof parent.unclampedStartMs === 'number' &&
    Number.isFinite(parent.unclampedStartMs) &&
    parent.unclampedStartMs < clampedStartMs
      ? parent.unclampedStartMs
      : clampedStartMs;
  const parentEndMs =
    typeof parent.endMs === 'number' && Number.isFinite(parent.endMs)
      ? parent.endMs
      : Date.parse(parent.endDateIso);
  const fullSpanMs = Math.max(parentEndMs - fullStartMs, 60_000);

  let cursor = fullStartMs;
  const result: DashaPeriod[] = [];
  for (let idx = 0; idx < rotated.length; idx++) {
    const item = rotated[idx];
    const share = item.weight / totalWeight;
    const isLast = idx === rotated.length - 1;
    const endMs = isLast ? parentEndMs : cursor + fullSpanMs * share;
    if (endMs > clampedStartMs) {
      const effectiveStartMs = Math.max(cursor, clampedStartMs);
      const startIso = new Date(Math.round(effectiveStartMs)).toISOString().slice(0, 10);
      const endIso = new Date(Math.round(endMs)).toISOString().slice(0, 10);
      const rawDays = Math.max(0, (endMs - effectiveStartMs) / 86_400_000);
      const durationDays = Number(rawDays.toFixed(rawDays < 10 ? 2 : 1));
      result.push({
        lord: item.lord,
        subLabel: item.subLabel,
        level,
        startDateIso: startIso,
        endDateIso: endIso,
        startMs: effectiveStartMs,
        ...(cursor < clampedStartMs ? { unclampedStartMs: cursor } : {}),
        endMs,
        durationDays,
        isActiveNow: referenceNowMs >= effectiveStartMs && referenceNowMs < endMs,
      });
    }
    cursor = endMs;
  }
  return result;
}

/**
 * Computes Pratyantardasha (PD) sub-periods for ANY of the 13 Dasha systems on demand.
 * - For Vimshottari (where `antar.children` are already precomputed), returns `antar.children`.
 * - For all other 12 systems (Yogini, Ashtottari, Shodashottari, Dwadashottari, Panchottari,
 *   Shatabdika, Chaturashiti Sama, Dwisaptati Sama, Shashtihayani, Kalachakra, Chara, Narayana),
 *   uses the exact canonical ordered sub-period sequence & duration weights rotated to start
 *   from `antar`, keeping total duration exact to the millisecond.
 */
export function computeSubPratyantardashas(
  system: MultiDashaSystemResult,
  maha: DashaPeriod,
  antar: DashaPeriod,
  referenceNowMs: number = Date.now(),
): DashaPeriod[] {
  if (antar.children && antar.children.length > 0) {
    return antar.children;
  }

  const template = getDashaSubPeriodTemplate(system, maha);
  return subdivideDashaPeriod(template, antar, 'pratyantar', referenceNowMs);
}

/**
 * Computes Sukshma Dasha (Level 4, under Pratyantardasha) sub-periods for ANY of the 13 Dasha systems.
 * Uses the exact canonical ordered sequence & classical duration weights for each system rotated to
 * start from `pratyantar`, preserving exact millisecond contiguity across all sub-periods.
 */
export function computeSubSukshmadashas(
  system: MultiDashaSystemResult,
  maha: DashaPeriod,
  _antar: DashaPeriod,
  pratyantar: DashaPeriod,
  referenceNowMs: number = Date.now(),
): DashaPeriod[] {
  if (pratyantar.children && pratyantar.children.length > 0) {
    return pratyantar.children;
  }

  const template = getDashaSubPeriodTemplate(system, maha);
  return subdivideDashaPeriod(template, pratyantar, 'sukshma', referenceNowMs);
}

/**
 * Computes Prana Dasha (Level 5, under Sukshmadasha) sub-periods for narrowing top candidate windows to days/hours.
 * Strictly invoked on peak windows rather than during broad multi-year scanning.
 */
export function computeSubPranadashas(
  system: MultiDashaSystemResult,
  maha: DashaPeriod,
  _antar: DashaPeriod,
  _pratyantar: DashaPeriod,
  sukshma: DashaPeriod,
  referenceNowMs: number = Date.now(),
): DashaPeriod[] {
  if (sukshma.children && sukshma.children.length > 0) {
    return sukshma.children;
  }
  const template = getDashaSubPeriodTemplate(system, maha);
  return subdivideDashaPeriod(template, sukshma, 'prana', referenceNowMs);
}

// ============================================================================
// PARASHARI & JAIMINI SIGN-LORD HELPERS
// ============================================================================

function getJaiminiStrongerSignLord(signIndex: number, chart: CalculationResult): PlanetId {
  // Canonical Jaimini dual-lord resolver for Scorpio (Mars/Ketu) and Aquarius (Saturn/Rahu)
  return resolveJaiminiSignLord(signIndex, chart.planets).lord;
}

/**
 * Resolves the active Mahadasha, Antardasha, Pratyantardasha, and Sukshmadasha planetary lords
 * for ANY of the 13 Dasha systems (Nakshatra, Yogini, or Rashi/Jaimini/Kalachakra).
 */
export function resolveDashaLordPlanets(params: {
  natalChart: CalculationResult;
  dashaSystemId: DashaSystemId;
  mdLordRaw: string;
  mdSubLabel?: string;
  adLordRaw?: string;
  adSubLabel?: string;
  pdLordRaw?: string;
  pdSubLabel?: string;
  sdLordRaw?: string;
  sdSubLabel?: string;
}): {
  isRashiDasha: boolean;
  mdSignIdx: number | null;
  adSignIdx: number | null;
  pdSignIdx: number | null;
  sdSignIdx: number | null;
  mdPlanet: PlanetId;
  adPlanet: PlanetId | null;
  pdPlanet: PlanetId | null;
  sdPlanet: PlanetId | null;
} {
  const {
    natalChart,
    dashaSystemId,
    mdLordRaw,
    mdSubLabel,
    adLordRaw,
    adSubLabel,
    pdLordRaw,
    pdSubLabel,
    sdLordRaw,
    sdSubLabel,
  } = params;
  const sysMeta = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === dashaSystemId);
  const dashaCategory = sysMeta?.category ?? 'Nakshatra (Universal)';
  const isRashiDasha =
    dashaCategory === 'Rashi (Jaimini)' ||
    dashaSystemId === 'chara' ||
    dashaSystemId === 'narayana' ||
    dashaSystemId === 'shoola' ||
    dashaSystemId === 'kalachakra';

  const mdSignIdx = isRashiDasha ? extractSignIndexFromDashaLord(mdLordRaw) : null;
  const adSignIdx = isRashiDasha && adLordRaw ? extractSignIndexFromDashaLord(adLordRaw) : null;
  const pdSignIdx = isRashiDasha && pdLordRaw ? extractSignIndexFromDashaLord(pdLordRaw) : null;
  const sdSignIdx = isRashiDasha && sdLordRaw ? extractSignIndexFromDashaLord(sdLordRaw) : null;

  const mdPlanet: PlanetId =
    extractPlanetFromDashaLord(mdLordRaw, mdSubLabel) ??
    (mdSignIdx !== null ? getJaiminiStrongerSignLord(mdSignIdx, natalChart) : 'Sun');
  const adPlanet: PlanetId | null = adLordRaw
    ? extractPlanetFromDashaLord(adLordRaw, adSubLabel) ??
      (adSignIdx !== null ? getJaiminiStrongerSignLord(adSignIdx, natalChart) : null)
    : null;
  const pdPlanet: PlanetId | null = pdLordRaw
    ? extractPlanetFromDashaLord(pdLordRaw, pdSubLabel) ??
      (pdSignIdx !== null ? getJaiminiStrongerSignLord(pdSignIdx, natalChart) : null)
    : null;
  const sdPlanet: PlanetId | null = sdLordRaw
    ? extractPlanetFromDashaLord(sdLordRaw, sdSubLabel) ??
      (sdSignIdx !== null ? getJaiminiStrongerSignLord(sdSignIdx, natalChart) : null)
    : null;

  return {
    isRashiDasha,
    mdSignIdx,
    adSignIdx,
    pdSignIdx,
    sdSignIdx,
    mdPlanet,
    adPlanet,
    pdPlanet,
    sdPlanet,
  };
}

function getParashariAspectedSigns(planetId: PlanetId, signIndex: number): number[] {
  const offsets =
    planetId === 'Mars'
      ? [3, 6, 7]
      : planetId === 'Jupiter'
        ? [4, 6, 8]
        : planetId === 'Saturn'
          ? [2, 6, 9]
          : [6];
  return offsets.map((o) => (signIndex + o) % 12);
}

function getSignRelation(fromSign: number, toSign: number): number {
  return ((toSign - fromSign + 12) % 12) + 1; // 1..12
}

// ============================================================================
// KP HOUSE GROUPING DEFINITIONS (KP HOUSE GROUPINGS + HOUSE GROUPS 1 + KP READER III)
// ============================================================================

interface KpDomainFormula {
  id: string;
  domain: string;
  primaryCusp: number;
  formulaHouses: number[];
  negationHouses: number[];
  cautionOnly?: boolean;
  positiveNarrative: string;
  moderateNarrative: string;
  cautionNarrative: string;
  dormantNarrative: string;
  citations: string[];
  crossCheckOverlayCitations?: string[];
}

const KP_DOMAIN_FORMULAS: KpDomainFormula[] = [
  {
    id: 'career',
    domain: 'Career Rise, Promotion & Profession',
    primaryCusp: 10,
    formulaHouses: [2, 6, 10, 11],
    negationHouses: [5, 8, 12],
    positiveNarrative:
      'Strong alignment of the 2-6-10-11 career growth houses supports new responsibilities, interviews, promotion, and steady professional recognition.',
    moderateNarrative:
      'Career matters move forward constructively, though measurable breakthroughs rely on consistent follow-through and aligning major pitches with supportive transit windows.',
    cautionNarrative:
      'Disruptive counter-houses (5, 8, 12) are active alongside career houses—avoid impulsive resignations and verify role expectations in writing before switching.',
    dormantNarrative:
      'Routine professional maintenance takes priority over dramatic career leaps during this specific sub-period.',
    citations: [
      'KP House Groupings (Service/Promotion: 2, 6, 10, 11; 10th CSL)',
      'KP Reader III — Prof. K.S. Krishnamurti (Profession & Gochara)',
    ],
  },
  {
    id: 'job-change',
    domain: 'Role Change, Transfer & Restructuring',
    primaryCusp: 10,
    formulaHouses: [3, 10, 12],
    negationHouses: [4, 11],
    positiveNarrative:
      'The 3-10-12 relocation/restructuring combination is active, signaling potential transfer, department shift, remote/away-from-home assignment, or fresh professional chapter.',
    moderateNarrative:
      'Subtle shifts in workflow, team structure, or commuting/travel routines may emerge; evaluate whether a change improves long-term stability.',
    cautionNarrative:
      'Home-anchoring houses pull against sudden movement—plan transfers thoughtfully rather than rushing.',
    dormantNarrative:
      'Minimal pressure for job transfers or geographic relocation in this sub-period.',
    citations: [
      'KP House Groupings (Transfer / Change of Place: 3, 10, 12)',
      'House Groups 1 (Job Change & Relocation)',
    ],
  },
  {
    id: 'wealth',
    domain: 'Wealth, Income & Financial Gains',
    primaryCusp: 2,
    formulaHouses: [2, 6, 10, 11],
    negationHouses: [5, 8, 12],
    positiveNarrative:
      'Wealth and fulfillment houses (2, 6, 10, 11) are jointly activated—favorable for salary/business inflows, clearing receivables, and building structured savings.',
    moderateNarrative:
      'Cash flow stays serviceable with selective gains; pair income efforts with disciplined budgeting to retain profits.',
    cautionNarrative:
      'Expenditure/outflow houses (5, 8, 12) appear prominently—prioritize liquidity, avoid speculative leverage, and review contracts before committing capital.',
    dormantNarrative:
      'Financial conditions remain largely steady without major windfalls or unexpected cash swings.',
    citations: [
      'KP House Groupings (Monetary Gains: 2, 6, 11; Expense: 5, 8, 12)',
      'KP Reader III — Finance & Dasha-Bhukti',
    ],
  },
  {
    id: 'marriage',
    domain: 'Marriage, Partnership & Relationships',
    primaryCusp: 7,
    formulaHouses: [2, 7, 11],
    negationHouses: [1, 6, 10, 12],
    positiveNarrative:
      'The classical 2-7-11 partnership triad is well-signified, favoring marriage discussions, commitment milestones, domestic warmth, or constructive business alliances.',
    moderateNarrative:
      'Relational harmony is reachable through open dialogue and shared routines, though timelines for major commitments may unfold gradually.',
    cautionNarrative:
      'Houses 1, 6, 10, or 12 intersect the 7th-cusp axis—practice patience, avoid ego-driven debates, and nurture mutual listening to keep partnerships balanced.',
    dormantNarrative:
      'Relationships stay quiet and predictable while attention concentrates on other life priorities.',
    citations: [
      'KP Reader III — Marriage (2, 7, 11 Significators & 7th CSL)',
      'KP House Groupings (Marriage & Partnership Harmony)',
    ],
  },
  {
    id: 'children',
    domain: 'Children, Creativity & Learning Projects',
    primaryCusp: 5,
    formulaHouses: [2, 5, 11],
    negationHouses: [1, 4, 10],
    positiveNarrative:
      'Houses 2, 5, and 11 support joyful milestones around children, creative output, teaching, mentoring, or well-researched artistic endeavors.',
    moderateNarrative:
      'Creative ideas and family-centered planning show steady progress when approached with patience.',
    cautionNarrative:
      'Houses 1, 4, or 10 temper immediate 5th-house fruition—avoid hasty speculative bets and give creative or family plans extra time to mature.',
    dormantNarrative:
      'Fifth-house themes remain in the background during this period.',
    citations: [
      'KP Reader III — Progeny & 5th Cusp (2, 5, 11)',
      'House Groups 1 (Children & Creativity)',
    ],
  },
  {
    id: 'property',
    domain: 'Property, Home & Vehicle Acquisition',
    primaryCusp: 4,
    formulaHouses: [4, 11, 12],
    negationHouses: [3, 5, 10],
    positiveNarrative:
      'The 4-11-12 acquisition group is active—favorable for home improvements, real-estate negotiations, lease upgrades, or acquiring a vehicle with proper due diligence.',
    moderateNarrative:
      'Domestic planning and property research progress constructively; finalize paperwork only after verifying all titles and terms.',
    cautionNarrative:
      'Dispersal houses (3, 5, 10) appear against the 4th cusp—defer rushed property sales or heavy home loans unless thoroughly audited.',
    dormantNarrative:
      'Home, property, and vehicle matters remain stable without major transactions.',
    citations: [
      'KP House Groupings (Purchase of Property / Vehicle: 4, 11, 12)',
      'KP Reader III — Fixed Assets & 4th CSL',
    ],
  },
  {
    id: 'education',
    domain: 'Education, Competitive Exams & Research',
    primaryCusp: 4,
    formulaHouses: [4, 9, 11],
    negationHouses: [3, 8],
    positiveNarrative:
      'Houses 4, 9, and 11 (supported by 6th for competitive edge) point toward focused study, credential completion, academic recognition, and deep research mastery.',
    moderateNarrative:
      'Learning outcomes reward structured study schedules and mentorship; double-check exam timelines and submissions.',
    cautionNarrative:
      'Distractions or syllabus bottlenecks (3, 8) call for disciplined revision habits and avoiding last-minute cramming.',
    dormantNarrative:
      'Formal academic milestones are not the primary focus of this sub-period.',
    citations: [
      'KP House Groupings (Higher Education: 4, 9, 11; Competitive Success: 1, 6, 11)',
      'House Groups 1 (Education & Research)',
    ],
  },
  {
    id: 'foreign',
    domain: 'Foreign Travel & Overseas Opportunities',
    primaryCusp: 12,
    formulaHouses: [3, 9, 12],
    negationHouses: [2, 4, 11],
    positiveNarrative:
      'The 3-9-12 long-distance combination is strongly lit—favoring international travel, overseas clients, visas, global collaboration, or pilgrimage.',
    moderateNarrative:
      'Cross-border communications, remote international work, or travel planning gain momentum with some administrative steps.',
    cautionNarrative:
      'Domestic ties (2, 4) create competing responsibilities—plan itineraries early and keep travel documentation spotless.',
    dormantNarrative:
      'Activity stays mostly anchored closer to home rather than long-distance relocation.',
    citations: [
      'KP House Groupings (Foreign Travel / Overseas Stay: 3, 9, 12)',
      'KP Reader III — Overseas Journeys & 12th CSL',
    ],
  },
  {
    id: 'health',
    domain: 'Health Vitality & Preventive Vigilance',
    primaryCusp: 1,
    formulaHouses: [1, 5, 11],
    negationHouses: [6, 8, 12],
    positiveNarrative:
      'Recovery and vitality houses (1, 5, 11) prevail—favorable for stamina, recuperation, fitness habits, and responsive wellness routines.',
    moderateNarrative:
      'General vitality is workable; balance work demands with consistent sleep, hydration, and light daily movement.',
    cautionNarrative:
      'Houses 6, 8, or 12 are activated alongside the Ascendant axis—treat this as a constructive cue for routine checkups, stress hygiene, ergonomic care, and unhurried travel.',
    dormantNarrative:
      'No pronounced health shift; maintain regular preventive wellness habits.',
    citations: [
      'KP House Groupings (Recovery & Vitality: 1, 5, 11; Vigilance: 1, 6, 8, 12)',
      'KP Reader III — Health & Recovery Timing',
    ],
  },
  {
    id: 'spirituality',
    domain: 'Spiritual Growth, Mentorship & Dharma',
    primaryCusp: 9,
    formulaHouses: [1, 5, 9, 11, 12],
    negationHouses: [],
    positiveNarrative:
      'Dharmic and contemplative houses (5, 9, 12) harmonize—an uplifting period for mantra practice, scripture study, mentorship, charitable seva, and inner clarity.',
    moderateNarrative:
      'Quiet reflection and ethical discipline bring disproportionate peace of mind amid worldly schedules.',
    cautionNarrative:
      'External busyness may compete with reflection—keep a simple 10-minute daily grounding practice.',
    dormantNarrative:
      'Practical worldly responsibilities take center stage, complemented by simple daily gratitude.',
    citations: [
      'KP House Groupings (Spiritual Inclination & Pilgrimage: 5, 9, 12)',
      'KP Reader III — 9th & 12th Cusp Dharma Significators',
    ],
    crossCheckOverlayCitations: ['BPHS Ch. 46 & Jaimini Upadesha Sutras'],
  },
  {
    id: 'litigation',
    domain: 'Litigation, Disputes & Legal Resolution',
    primaryCusp: 6,
    formulaHouses: [6, 11],
    negationHouses: [5, 8, 12],
    positiveNarrative:
      'The 6-11 competitive resolution combination is well-signified—favoring constructive settlements, regulatory clearances, and winning well-documented disputes.',
    moderateNarrative:
      'Disputes and service-level disagreements can be navigated steadily with clear written records and patient negotiation.',
    cautionNarrative:
      'Counter-houses (5, 8, 12) pull against the 6th cusp—favor mediation, careful documentation, and avoiding avoidable legal escalation.',
    dormantNarrative:
      'Legal conflicts and formal disputes stay quiet during this sub-period.',
    citations: [
      'KP House Groupings (Litigation Victory / Settlement: 6, 11; Loss/Escalation: 5, 8, 12)',
      'KP Reader III — 6th Cusp Competition & Disputes',
    ],
  },
  {
    id: 'short-travel',
    domain: 'Siblings, Contracts & Short Travel',
    primaryCusp: 3,
    formulaHouses: [3, 9, 11],
    negationHouses: [2, 8, 12],
    positiveNarrative:
      'Houses 3, 9, and 11 support brisk communications, signed agreements, constructive sibling ties, media output, and productive short journeys.',
    moderateNarrative:
      'Contracts, outreach, and short trips move ahead steadily once terms and schedules are double-checked.',
    cautionNarrative:
      'Houses 2, 8, or 12 intersect the 3rd cusp—read contract clauses carefully and leave buffer time for local travel or messaging.',
    dormantNarrative:
      'Short journeys, siblings, and routine agreements remain calm in the background.',
    citations: [
      'KP House Groupings (Contracts, Communications & Short Travel: 3, 9, 11)',
      'KP Reader III — 3rd Cusp Agreements & Siblings',
    ],
  },
  {
    id: 'sudden-events',
    domain: 'Sudden Events, Inheritance & Occult',
    primaryCusp: 8,
    formulaHouses: [2, 8, 11],
    negationHouses: [1, 7, 12],
    positiveNarrative:
      'The 2-8-11 axis highlights deep research, insurance/tax settlements, family-legacy clarity, occult/esoteric insight, and unexpected constructive turns.',
    moderateNarrative:
      'Behind-the-scenes financial or research breakthroughs develop gradually; handle shared assets transparently.',
    cautionNarrative:
      'Houses 1, 7, or 12 intersect the 8th cusp—keep emergency reserves handy, avoid opaque agreements, and pace high-stakes changes carefully.',
    dormantNarrative:
      'Unplanned disruptions and inheritance/research themes remain subdued in this window.',
    citations: [
      'KP House Groupings (Inheritance, Insurance & Unearned Gains: 2, 8, 11)',
      'KP Reader III — 8th Cusp Transformation & Research',
    ],
  },
  {
    id: 'losses',
    domain: 'Losses, Hospitalization & Quiet Recovery',
    primaryCusp: 12,
    formulaHouses: [6, 8, 12],
    negationHouses: [1, 5, 11],
    positiveNarrative:
      'Houses 6, 8, and 12 are strongly activated—treat this constructively as a cue for preventive medical checkups, rest/retreat, expense control, and clear energy boundaries.',
    moderateNarrative:
      'Background expenses, solitude, or recuperation needs rise mildly; structured sleep and audited budgets keep things comfortable.',
    cautionNarrative:
      'Elevated 12th-house sensitivity calls for proactive wellness care, cautious spending, and avoiding unnecessary strain or rushed travel.',
    dormantNarrative:
      'Outflows, isolation, and clinical-care themes stay low and easily managed.',
    citations: [
      'KP House Groupings (Expense, Retreat & Clinical Recovery: 6, 8, 12)',
      'KP Reader III — 12th Cusp Investment, Rest & Care',
    ],
  },
];

// ============================================================================
// MAIN PREDICTION BUILDER
// ============================================================================

export interface BuildDashaPredictionInput {
  natalChart: CalculationResult;
  birthDateIso?: string;
  dashaSystemId: DashaSystemId;
  level: DashaPeriodLevel;
  mdLordRaw: string;
  mdSubLabel?: string;
  adLordRaw?: string;
  adSubLabel?: string;
  pdLordRaw?: string;
  pdSubLabel?: string;
  sdLordRaw?: string;
  sdSubLabel?: string;
  startDateIso: string;
  endDateIso: string;
  transitDate: string;
  transitTime: string;
  ayanamsaName: string;
  timezoneLabel: string;
  transitOverlays: TransitPlanetOverlay[];
  transitMoonSpeedLon?: number;
  kpRulingPlanets?: KpRulingPlanetsResult;
  kpAyanamsaVariant?: KpAyanamsaVariant;
  kpAyanamsaLabel?: string;
  periodTransitCheckpoints: Array<{
    phaseLabel: string;
    dateIso: string;
    dateRange: string;
    planets: Record<PlanetId, { lon: number; speedLon: number }>;
  }>;
  dashaLordTrajectories?: DashaLordTrajectoryInput[];
}

export function buildDashaPeriodPrediction(
  input: BuildDashaPredictionInput,
): DashaPeriodPredictionResult {
  const {
    natalChart,
    birthDateIso,
    dashaSystemId,
    level,
    mdLordRaw,
    mdSubLabel,
    adLordRaw,
    adSubLabel,
    pdLordRaw,
    pdSubLabel,
    sdLordRaw,
    sdSubLabel,
    startDateIso,
    endDateIso,
    transitDate,
    transitTime,
    ayanamsaName,
    timezoneLabel,
    transitOverlays,
    transitMoonSpeedLon = 13.176,
    kpRulingPlanets,
    kpAyanamsaVariant,
    kpAyanamsaLabel,
    periodTransitCheckpoints,
    dashaLordTrajectories = [],
  } = input;

  // 1. Locate system metadata & applicability
  const sysMeta = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === dashaSystemId);
  const dashaSystemName = sysMeta?.name ?? dashaSystemId;
  const dashaCategory = sysMeta?.category ?? 'Nakshatra (Universal)';
  const isApplicable = sysMeta?.isApplicable ?? true;
  const applicabilityStatus = sysMeta?.applicabilityStatus ?? 'Universal';
  const applicabilityNote =
    sysMeta?.applicabilityNote ??
    'Evaluated using classical Dasha rules crossed with KP, Naadi, and Jaimini transits.';

  // 2. Build enriched transit planet list (with KP Sign/Star/Sub/SSL, Combustion, Graha Yuddha & Sensitive Zones)
  const natalSensitivePoints = resolveSensitivePointsFromCalc(natalChart);
  const transitSunOverlay = transitOverlays.find((o) => o.id === 'Sun');
  const transitSunLon = transitSunOverlay?.longitude ?? 0;
  const transitWars = detectPlanetaryWars(
    transitOverlays.map((o) => ({ id: o.id, longitude: o.longitude })),
  );

  const transitPlanets: DashaTransitPlanetInfo[] = transitOverlays.map((ov) => {
    const kp = resolveKpLords(ov.longitude);
    const sensitiveZoneHits = getTransitSensitiveZoneLabels(ov.longitude, natalSensitivePoints);
    const combust = evaluateCombustion(ov.id, ov.longitude, transitSunLon, ov.isRetrograde);
    const warInfo = transitWars.get(ov.id);
    return {
      id: ov.id,
      longitude: ov.longitude,
      signIndex: ov.signIndex,
      signName: ov.signName,
      degreeFormatted: ov.degreeFormatted,
      isRetrograde: ov.isRetrograde,
      isCombust: combust.isCombust,
      inPlanetaryWar: Boolean(warInfo?.isDefeated),
      planetaryWarNote: warInfo?.note ?? null,
      nakshatraName: ov.nakshatraName,
      pada: ov.pada,
      kpSignLord: kp.signLord,
      kpStarLord: kp.starLord,
      kpSubLord: kp.subLord,
      kpSubSubLord: kp.subSubLord,
      houseFromLagna: ov.houseFromLagna,
      houseFromMoon: ov.houseFromMoon,
      bavBindus: ov.bavBindus,
      savBindus: ov.savBindus,
      gocharaVerdict: ov.gocharaVerdict,
      vedhaNote: ov.vedhaNote,
      sensitiveZoneHits,
    };
  });
  const transitById = new Map<PlanetId, DashaTransitPlanetInfo>(
    transitPlanets.map((tp) => [tp.id, tp]),
  );
  const natalById = new Map<PlanetId, PlanetPosition>(natalChart.planets.map((p) => [p.id, p]));

  // 3. Resolve MD / AD / PD / SD lords & signs (shared helper across all 13 Dasha systems)
  const {
    isRashiDasha,
    mdSignIdx,
    adSignIdx,
    pdSignIdx,
    sdSignIdx,
    mdPlanet,
    adPlanet,
    pdPlanet,
    sdPlanet,
  } = resolveDashaLordPlanets({
    natalChart,
    dashaSystemId,
    mdLordRaw,
    mdSubLabel,
    adLordRaw,
    adSubLabel,
    pdLordRaw,
    pdSubLabel,
    sdLordRaw,
    sdSubLabel,
  });

  const formatDashaPart = (raw: string, sub?: string): string => {
    if (!sub || raw.toLowerCase().includes(sub.toLowerCase())) return raw;
    return sub.includes('(') ? `${raw} · ${sub}` : `${raw} (${sub})`;
  };
  const mdLabel = formatDashaPart(mdLordRaw, mdSubLabel);
  const adLabel = adLordRaw ? formatDashaPart(adLordRaw, adSubLabel) : null;
  const pdLabel = pdLordRaw ? formatDashaPart(pdLordRaw, pdSubLabel) : null;
  const sdLabel = sdLordRaw ? formatDashaPart(sdLordRaw, sdSubLabel) : null;
  const periodLabel = [mdLabel, adLabel, pdLabel, sdLabel].filter(Boolean).join(' → ');

  // 4. KP 3-Tier Stellar Breakdown for Active Lords (KP Reader III + 4-Step Hierarchy + 2-Step Node Agent)
  // Single canonical resolver guarantees 100% identical Placidus cusp lordships & signified houses
  // between the 3-Tier Stellar Significators table and every KP domain card.
  const { profiles: canonicalKpByPlanet, occupantsByHouse } = buildCanonicalKpPlanetMap(natalChart);
  const { starExchanges, signExchanges, exchangePartners } = applyKpExchangeBoosts(
    canonicalKpByPlanet,
    natalChart,
  );
  const kpCilMatrix = computeKpCilAndPositionalStatus(natalChart, canonicalKpByPlanet);
  const psByPlanet = new Map(kpCilMatrix.positionalStatuses.map((p) => [p.planet, p.status]));
  const cilByHouse = new Map(kpCilMatrix.cuspInterlinks.map((c) => [c.house, c]));
  const punarphoo = evaluatePunarphooDosha(natalChart, canonicalKpByPlanet);
  const badhakaMaraka = evaluateBadhakaMaraka(natalChart);

  function buildStellarRow(
    role: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha',
    lord: PlanetId,
    rawLabel: string,
  ): DashaKpStellarRow {
    const canon = canonicalKpByPlanet.get(lord)!;
    const transitP = transitById.get(lord);

    const transitSignName = transitP?.signName ?? 'Unknown';
    const transitHouseFromLagna = transitP?.houseFromLagna ?? 1;
    const transitSignLord = transitP?.kpSignLord ?? lord;
    const transitStarLord = transitP?.kpStarLord ?? lord;
    const transitSubLord = transitP?.kpSubLord ?? lord;
    const transitSubSubLord = transitP?.kpSubSubLord ?? transitSubLord;
    const isTransitRetrograde = transitP?.isRetrograde ?? false;
    const isTransitCombust = transitP?.isCombust ?? false;
    const isTransitWarDefeated = transitP?.inPlanetaryWar ?? false;

    const retroNote =
      isTransitRetrograde && lord !== 'Rahu' && lord !== 'Ketu'
        ? ' (Retrograde in transit — results unfold after review/second pass)'
        : '';

    const summary = `${lord} (Source: H${canon.kpHouse}${canon.ownedHouses.length ? `, owns H${canon.ownedHouses.join(',')}` : ''}) acts predominantly through Star Lord ${canon.starLord} (H${canon.starLordHouses.join(',') || '—'}) with Sub-Lord ${canon.subLord} (H${canon.subLordHouses.join(',') || '—'}) & SSL ${canon.subSubLord}. In transit on ${transitDate}, ${lord} moves through ${transitSignName} (H${transitHouseFromLagna}) in ${transitSignLord}/${transitStarLord}/${transitSubLord}/${transitSubSubLord}${retroNote}.`;

    return {
      role,
      lord,
      rawLabel,
      kpHouse: canon.kpHouse,
      ownedHouses: canon.ownedHouses,
      starLord: canon.starLord,
      starLordHouses: canon.starLordHouses,
      subLord: canon.subLord,
      subLordHouses: canon.subLordHouses,
      subSubLord: canon.subSubLord,
      combinedSignifiedHouses: canon.combinedSignifiedHouses,
      fourStepHierarchy: canon.fourStepHierarchy,
      nodeAgentNote: canon.nodeAgentNote,
      nodeAgentResolution: canon.nodeAgentResolution,
      isNatalRetrograde: canon.isNatalRetrograde,
      isNatalCombust: canon.isNatalCombust,
      isNatalWarDefeated: canon.isNatalWarDefeated,
      parashariDignity: canon.parashariDignity,
      transitSignName,
      transitHouseFromLagna,
      transitSignLord,
      transitStarLord,
      transitSubLord,
      transitSubSubLord,
      isTransitRetrograde,
      isTransitCombust,
      isTransitWarDefeated,
      summary,
    };
  }

  const kpStellarRows: DashaKpStellarRow[] = [buildStellarRow('Mahadasha', mdPlanet, mdLabel)];
  if (adPlanet && adLabel) {
    kpStellarRows.push(buildStellarRow('Antardasha', adPlanet, adLabel));
  }
  if (pdPlanet && pdLabel) {
    kpStellarRows.push(buildStellarRow('Pratyantardasha', pdPlanet, pdLabel));
  }
  if (sdPlanet && sdLabel) {
    kpStellarRows.push(buildStellarRow('Sukshmadasha', sdPlanet, sdLabel));
  }

  const activeLordIds = Array.from(new Set(kpStellarRows.map((r) => r.lord)));

  // Swa-Bhukti Mirror Rule (KP Reader III pp. 476–479)
  let swaBhuktiNote: string | null = null;
  if (adPlanet && mdPlanet === adPlanet) {
    swaBhuktiNote = pdPlanet
      ? `Swa-Bhukti Mirror Rule (KP Reader III, pp. 476–479): Because ${mdPlanet} is running its own Antardasha (${mdPlanet}–${adPlanet}), the current ${pdPlanet} Pratyantardasha serves as a preview of the exact themes that ${pdPlanet}'s full Antardasha will deliver later inside this ${mdPlanet} Mahadasha.`
      : `Swa-Bhukti Mirror Rule (KP Reader III, pp. 476–479): During ${mdPlanet}–${adPlanet} (own Bhukti), inspect each Pratyantardasha sub-period to preview what that planet's full Antardasha will bring across the broader ${mdPlanet} Mahadasha.`;
  }

  // Dual-Lordship Rule (KP Reader III pp. 182, 239, 471)
  let dualLordshipNote: string | null = null;
  const mdHouses = new Set(kpStellarRows[0].combinedSignifiedHouses);
  const mdHasGrowth = [2, 6, 10, 11].some((h) => mdHouses.has(h));
  const mdHasChallenge = [8, 12].some((h) => mdHouses.has(h));
  if (mdHasGrowth && mdHasChallenge && adPlanet) {
    const adRow = kpStellarRows[1];
    const adFav = adRow.combinedSignifiedHouses.filter((h) => [2, 6, 10, 11, 7, 9].includes(h));
    const adChal = adRow.combinedSignifiedHouses.filter((h) => [6, 8, 12].includes(h));
    dualLordshipNote = `Dual-Lordship Filter (KP Reader III, p. 182 & 239): Mahadasha lord ${mdPlanet} signifies both expansion houses and 8th/12th restructuring houses. Therefore Antardasha lord ${adPlanet} (signifying H${adRow.combinedSignifiedHouses.join(',')}) decides the tilt—${
      adFav.length >= adChal.length
        ? `highlighting the constructive growth side (H${adFav.join(',')}) while keeping 8/12 adjustments manageable.`
        : `bringing careful consolidation, behind-the-scenes work, or expense discipline (H${adChal.join(',')}) into focus.`
    }`;
  }

  // 5. Evaluate all 10 KP House Grouping Domains (CSL + SSL + 4-Step Hierarchy + Tenant-Landlord
  //    + Sign Fertility + Cuspal Interlinks + Strict Star/Sub/SSL Gochara + Moon Go-Ahead + 3-Score Split)
  const kpCuspsByHouse = new Map(natalChart.phase3.kp.cusps.map((c) => [c.house, c]));
  const ascCusp = kpCuspsByHouse.get(1);
  const ascCsl: PlanetId = ascCusp?.subLord ?? SIGNS[natalChart.ascendant.signIndex].lord;
  const natalMoonKp = canonicalKpByPlanet.get('Moon');
  const moonSubLord: PlanetId = natalMoonKp?.subLord ?? 'Moon';
  const transitMoon = transitById.get('Moon');
  const filteredRpSet = new Set<PlanetId>([
    ...(kpRulingPlanets?.filteredRulingPlanets ?? kpRulingPlanets?.rankedRulingPlanets ?? []).map(
      (r) => r.planet,
    ),
    ...(kpRulingPlanets?.nodeSubstitutionPlanets ?? []),
  ]);

  const keyTransitCheckIds: PlanetId[] = Array.from(
    new Set<PlanetId>([
      'Jupiter',
      'Saturn',
      'Sun',
      'Mars',
      'Venus',
      'Mercury',
      'Rahu',
      'Ketu',
      ...activeLordIds,
    ]),
  );

  const kpFortuna = computeKpFortuna({
    natalChart,
    transitOverlays,
    activeLordIds,
  });
  const fortunaLordSet = new Set<PlanetId>([
    kpFortuna.signLord,
    kpFortuna.starLord,
    kpFortuna.subLord,
  ]);
  const fortunaHasSupportiveTransit = kpFortuna.activeTransitHits.some(
    (h) => h.nature === 'Supportive',
  );
  const natalDegreePlanetList = natalChart.planets.map((p) => ({
    id: p.id,
    longitude: p.longitude,
  }));
  const transitDegreePlanetList = transitOverlays
    .filter((t) =>
      ['Jupiter', 'Saturn', 'Sun', 'Mars', 'Venus', 'Mercury', 'Rahu', 'Ketu'].includes(t.id),
    )
    .map((t) => ({ id: t.id, longitude: t.longitude }));
  let totalCuspAspectCount = 0;
  let totalLiveTransitHitCount = kpFortuna.activeTransitHits.length;
  const gainFortunaDomains = new Set<string>([
    'career',
    'wealth',
    'property',
    'children',
    'marriage',
    'foreign',
    'education',
    'short-travel',
    'litigation',
  ]);
  const obstacleSensitiveDomains = new Set<string>([
    'health',
    'litigation',
    'sudden-events',
    'losses',
  ]);
  const growthBadhakaDomains = new Set<string>(['marriage', 'career', 'wealth', 'property']);

  const kpHouseGroups: DashaKpHouseGroupEval[] = KP_DOMAIN_FORMULAS.map((formula) => {
    const cusp = kpCuspsByHouse.get(formula.primaryCusp);
    const primaryCsl: PlanetId =
      cusp?.subLord ?? SIGNS[(natalChart.ascendant.signIndex + formula.primaryCusp - 1) % 12].lord;
    const primarySsl: PlanetId = cusp?.subSubLord ?? primaryCsl;
    const cslCanon = canonicalKpByPlanet.get(primaryCsl)!;
    const sslCanon = canonicalKpByPlanet.get(primarySsl)!;

    const cslHouses = cslCanon.combinedSignifiedHouses;
    const sslHouses = sslCanon.combinedSignifiedHouses;

    const cslPosHits = formula.formulaHouses.filter((h) => cslHouses.includes(h));
    const cslNegHits = formula.negationHouses.filter((h) => cslHouses.includes(h));
    const sslPosHits = formula.formulaHouses.filter((h) => sslHouses.includes(h));
    const sslNegHits = formula.negationHouses.filter((h) => sslHouses.includes(h));

    // Weighted 4-Step Significator strengths for CSL & SSL
    const cslPosWeight = computeWeightedHouseScore(cslCanon, formula.formulaHouses);
    const cslNegWeight = computeWeightedHouseScore(cslCanon, formula.negationHouses);
    const sslPosWeight = computeWeightedHouseScore(sslCanon, formula.formulaHouses);
    const sslNegWeight = computeWeightedHouseScore(sslCanon, formula.negationHouses);

    // SSL Closure Tie-Breaker
    let sslClosureVerdict: NonNullable<DashaKpHouseGroupEval['sslClosureVerdict']>;
    let sslClosureNote: string;
    if (sslPosHits.length > 0 && sslNegHits.length === 0) {
      sslClosureVerdict = 'Smooth Closure';
      sslClosureNote = `Cusp ${formula.primaryCusp} SSL ${primarySsl} confirms H${sslPosHits.join(',')} cleanly without counter-house drag — smooth final sign-off.`;
    } else if (sslNegHits.length > 0 && (sslPosHits.length === 0 || sslNegWeight > sslPosWeight)) {
      sslClosureVerdict = 'Friction / Hurdle';
      sslClosureNote = `Cusp ${formula.primaryCusp} SSL ${primarySsl} leans into counter-H${sslNegHits.join(',')} — expect late-stage revisions, extra verification, or conditional terms before closing.`;
    } else {
      sslClosureVerdict = 'Negotiated / Mixed';
      sslClosureNote = `Cusp ${formula.primaryCusp} SSL ${primarySsl} blends ${sslPosHits.length ? `+H${sslPosHits.join(',')}` : 'neutral'} ${sslNegHits.length ? `with −H${sslNegHits.join(',')}` : ''} — closes cleanly after deliberate negotiation.`;
    }

    // Tenant-Landlord Rule (Empty House vs Occupied House Check)
    const primaryCuspOccupants = occupantsByHouse.get(formula.primaryCusp) ?? [];
    const primaryCuspOccupancy: NonNullable<DashaKpHouseGroupEval['primaryCuspOccupancy']> =
      primaryCuspOccupants.length === 0 ? 'Empty — Lord Primary' : 'Occupied — Tenants Primary';
    const cuspLord = cusp?.signLord ?? SIGNS[(natalChart.ascendant.signIndex + formula.primaryCusp - 1) % 12].lord;
    const tenantLandlordNote =
      primaryCuspOccupants.length === 0
        ? `House ${formula.primaryCusp} has no occupants (empty) — cusp lord ${cuspLord} acts as primary landlord with full delivery authority.`
        : `House ${formula.primaryCusp} is occupied by ${primaryCuspOccupants.join(', ')} — tenants & planets in their stars override bare lord ${cuspLord}.`;

    // Fruitful vs Barren Sign Cross-Check (CSL natal sign + primary cusp sign)
    const cslSignNature = evaluateKpSignNature(cslCanon.natalSignIndex);
    const cuspSignNature = evaluateKpSignNature(cusp?.signIndex ?? cslCanon.natalSignIndex);
    const signFertilityTag =
      cslSignNature.fertility === 'Barren / Slow Yield' ||
      (formula.id === 'children' && cuspSignNature.fertility === 'Barren / Slow Yield')
        ? 'Barren / Slow Yield'
        : cslSignNature.fertility;
    const signModalityTag = cslSignNature.modality;
    const isFertilitySensitiveDomain = ['children', 'property', 'marriage', 'wealth'].includes(
      formula.id,
    );
    const signNatureNote = `${cslSignNature.summary}${
      isFertilitySensitiveDomain && signFertilityTag === 'Barren / Slow Yield'
        ? ' Especially noticeable in tangible domains (children, real estate, contracts), slowing physical pace even when house numbers align.'
        : ''
    }`;

    // Cuspal Interlinks (Ascendant CSL + Moon Sub-Lord + Domain CSL Self-Sabotage Check)
    const interlink = evaluateCuspalInterlinks({
      domainId: formula.id,
      primaryCusp: formula.primaryCusp,
      formulaHouses: formula.formulaHouses,
      negationHouses: formula.negationHouses,
      ascCsl,
      moonSubLord,
      domainCsl: primaryCsl,
      profiles: canonicalKpByPlanet,
    });

    // Natal Promise classification (backward-compatible bucket + 4-step weighted promiseScore)
    let natalPromise: DashaKpHouseGroupEval['natalPromise'];
    if (cslPosHits.length >= 2 || (cslPosHits.length >= 1 && cslNegHits.length === 0)) {
      natalPromise = 'Promised';
    } else if (cslPosHits.length >= 1) {
      natalPromise = 'Mixed / Conditional';
    } else {
      natalPromise = 'Weak / Delayed';
    }

    let promiseStrength: NonNullable<DashaKpHouseGroupEval['promiseStrength']>;
    if (cslPosHits.length >= 2 && cslNegHits.length === 0 && sslClosureVerdict !== 'Friction / Hurdle') {
      promiseStrength = 'Strong Promise';
    } else if (cslPosHits.length >= 2 && (cslNegHits.length > 0 || sslClosureVerdict === 'Friction / Hurdle')) {
      promiseStrength = 'Conditional Promise';
    } else if (cslPosHits.length === 1 && cslNegHits.length === 0) {
      promiseStrength = sslClosureVerdict === 'Friction / Hurdle' ? 'Conditional Promise' : 'Moderate Promise';
    } else if (cslPosHits.length >= 1) {
      promiseStrength = 'Conditional Promise';
    } else {
      promiseStrength = 'Weak / Delayed';
    }

    // Western / KP Degree Aspects & Live Transit Hit Theory (Placidus Cusp + CSL)
    const cuspLon = cusp?.longitude ?? normalizeDegrees((natalChart.ascendant.longitude + (formula.primaryCusp - 1) * 30));
    const cslLon = natalById.get(primaryCsl)?.longitude;
    const natalCuspAspects = evaluateKpDegreeAspects({
      targetLon: cuspLon,
      targetLabel: `Cusp ${formula.primaryCusp}`,
      planets: natalDegreePlanetList,
      isTransit: false,
    });
    const natalCslAspects =
      cslLon !== undefined
        ? evaluateKpDegreeAspects({
            targetLon: cslLon,
            targetLabel: `CSL ${primaryCsl}`,
            planets: natalDegreePlanetList,
            excludePlanet: primaryCsl,
            isTransit: false,
          })
        : [];
    const degreeAspectHits = [...natalCuspAspects, ...natalCslAspects].slice(0, 6);
    totalCuspAspectCount += natalCuspAspects.length;

    const transitCuspHits = evaluateKpDegreeAspects({
      targetLon: cuspLon,
      targetLabel: `Cusp ${formula.primaryCusp}`,
      planets: transitDegreePlanetList,
      isTransit: true,
    });
    const transitCslHits =
      cslLon !== undefined
        ? evaluateKpDegreeAspects({
            targetLon: cslLon,
            targetLabel: `CSL ${primaryCsl}`,
            planets: transitDegreePlanetList,
            isTransit: true,
          })
        : [];
    const transitDegreeHits = [...transitCuspHits, ...transitCslHits].slice(0, 6);
    totalLiveTransitHitCount += transitDegreeHits.length;

    const natalSupCount = natalCuspAspects.filter((a) => a.nature === 'Supportive').length;
    const natalTenseCount = degreeAspectHits.filter((a) => a.nature === 'Tense').length;
    const transitSupCount = transitDegreeHits.filter((a) => a.nature === 'Supportive').length;
    const transitTenseCount = transitDegreeHits.filter((a) => a.nature === 'Tense').length;

    const degreeAspectSummaryParts: string[] = [];
    if (natalCuspAspects.length > 0) {
      degreeAspectSummaryParts.push(`Natal: ${natalCuspAspects.slice(0, 2).map((a) => a.summary).join('; ')}`);
    }
    if (transitDegreeHits.length > 0) {
      degreeAspectSummaryParts.push(`Transit hit: ${transitDegreeHits.slice(0, 2).map((a) => a.summary).join('; ')}`);
    }
    const degreeAspectSummary =
      degreeAspectSummaryParts.length > 0 ? degreeAspectSummaryParts.join(' · ') : null;

    // Star / Sign Exchange boost notes touching CSL, SSL, or active MD/AD lords
    const exchangeNoteParts: string[] = [];
    const cslEx = exchangePartners.get(primaryCsl);
    if (cslEx) exchangeNoteParts.push(`CSL ${primaryCsl}: ${cslEx.notes.join(', ')}`);
    if (primarySsl !== primaryCsl) {
      const sslEx = exchangePartners.get(primarySsl);
      if (sslEx) exchangeNoteParts.push(`SSL ${primarySsl}: ${sslEx.notes.join(', ')}`);
    }
    for (const row of kpStellarRows.slice(0, 2)) {
      if (row.lord === primaryCsl || row.lord === primarySsl) continue;
      const rEx = exchangePartners.get(row.lord);
      if (rEx) exchangeNoteParts.push(`${row.role.slice(0, 2).toUpperCase()} ${row.lord}: ${rEx.notes.join(', ')}`);
    }
    const exchangeBoostNote =
      exchangeNoteParts.length > 0 ? exchangeNoteParts.join(' · ') : null;

    // Punarphoo Dosha adjustment (Marriage primary; Contracts/Short-travel if Sat/Mon engaged)
    let punarphooNote: string | null = null;
    let punarphooPromisePenalty = 0;
    let punarphooFrictionPenalty = 0;
    if (punarphoo.isPresent && formula.id === 'marriage') {
      punarphooPromisePenalty =
        punarphoo.severity === 'Strong' ? 10 : punarphoo.severity === 'Moderate' ? 7 : 4;
      punarphooFrictionPenalty =
        punarphoo.severity === 'Strong' ? 22 : punarphoo.severity === 'Moderate' ? 16 : 10;
      punarphooNote = punarphoo.summary;
    } else if (
      punarphoo.isPresent &&
      formula.id === 'short-travel' &&
      (primaryCsl === 'Saturn' ||
        primaryCsl === 'Moon' ||
        activeLordIds.includes('Saturn') ||
        activeLordIds.includes('Moon'))
    ) {
      punarphooFrictionPenalty = punarphoo.severity === 'Strong' ? 10 : 6;
      punarphooNote = `Punarphoo (${punarphoo.severity}) influences Saturn/Moon contract pacing — allow extra review cycles before finalizing agreements.`;
    }

    // Badhaka & Maraka obstacle/pacing sensitivity (non-fatalistic)
    const cslIsBadhaka = primaryCsl === badhakaMaraka.badhakaLord;
    const sslIsBadhaka = primarySsl === badhakaMaraka.badhakaLord;
    const activeBadhaka = activeLordIds.includes(badhakaMaraka.badhakaLord);
    const cslIsMaraka = badhakaMaraka.marakaLords.includes(primaryCsl);
    const activeMaraka = activeLordIds.some((id) => badhakaMaraka.marakaLords.includes(id));

    let badhakaMarakaFriction = 0;
    let badhakaMarakaNote: string | null = null;
    if (obstacleSensitiveDomains.has(formula.id)) {
      const bmParts: string[] = [];
      if (cslIsBadhaka || sslIsBadhaka || activeBadhaka) {
        badhakaMarakaFriction += 10;
        bmParts.push(`Badhaka H${badhakaMaraka.badhakaHouse} (${badhakaMaraka.badhakaLord})`);
      }
      if (cslIsMaraka || activeMaraka) {
        badhakaMarakaFriction += 8;
        bmParts.push(`Maraka H2/H7 (${badhakaMaraka.marakaLords.join('/')})`);
      }
      if (bmParts.length > 0) {
        badhakaMarakaFriction = Math.min(16, badhakaMarakaFriction);
        badhakaMarakaNote = `${bmParts.join(' & ')} active — heighten procedural care, preventive wellness, and pacing checkpoints.`;
      }
    } else if (growthBadhakaDomains.has(formula.id)) {
      const bmParts: string[] = [];
      if (cslIsBadhaka || activeBadhaka) {
        badhakaMarakaFriction += 6;
        bmParts.push(`Badhaka H${badhakaMaraka.badhakaHouse} (${badhakaMaraka.badhakaLord})`);
      }
      if (formula.id === 'marriage' && cslIsMaraka) {
        badhakaMarakaFriction += 4;
        bmParts.push(`Maraka-axis lord ${primaryCsl}`);
      }
      if (bmParts.length > 0) {
        badhakaMarakaNote = `${bmParts.join(' · ')} touches this domain — expect occasional detours or extra negotiation before milestones settle.`;
      }
    }

    // Fortuna (Part of Fortune) confirmation check
    const cslLinkedFortuna =
      fortunaLordSet.has(primaryCsl) ||
      fortunaLordSet.has(primarySsl) ||
      cslCanon.kpHouse === kpFortuna.kpHouse;
    const isFortunaDomain = gainFortunaDomains.has(formula.id);
    const fortunaPromiseBonus = isFortunaDomain && cslLinkedFortuna ? 4 : 0;
    const fortunaActivationBonus =
      isFortunaDomain &&
      (kpFortuna.dashaAlignmentLords.length > 0 || fortunaHasSupportiveTransit)
        ? 6
        : 0;
    const fortunaLinkNote =
      isFortunaDomain && (cslLinkedFortuna || fortunaActivationBonus > 0)
        ? `Fortuna H${kpFortuna.kpHouse} (${kpFortuna.starLord}★/${kpFortuna.subLord})${
            cslLinkedFortuna ? ` links Cusp ${formula.primaryCusp} CSL/house` : ''
          }${
            fortunaActivationBonus > 0
              ? `${cslLinkedFortuna ? ' · ' : ' '}activated via ${
                  kpFortuna.dashaAlignmentLords.length > 0
                    ? `Dasha ${kpFortuna.dashaAlignmentLords.join('/')}`
                    : 'supportive transit hit'
                }`
              : ''
          }.`
        : null;

    // CIL Positional Status (PS) & Swa-Bhukti / Dual-Lordship numerical scoring adjustments
    const cslPositionalStatus = psByPlanet.get(primaryCsl) ?? 'Tenanted';
    const cilRow = cilByHouse.get(formula.primaryCusp);
    const cilSummary = cilRow?.summary ?? null;
    const psPromiseBonus =
      cslPositionalStatus === 'Self-Tenanted (Own Star)'
        ? 4
        : cslPositionalStatus === 'Untenanted (Direct)'
          ? 3
          : 0;
    const psActivationBonus =
      cslPositionalStatus === 'Self-Tenanted (Own Star)'
        ? 3
        : cslPositionalStatus === 'Untenanted (Direct)'
          ? 2
          : 0;

    // Swa-Bhukti Mirror Rule numerical tilt (PD previews future ADs inside own Bhukti)
    let swaBhuktiActivationAdj = 0;
    let swaBhuktiAdjustmentNote: string | null = null;
    if (adPlanet && mdPlanet === adPlanet && pdPlanet) {
      const pdRow = kpStellarRows.find((r) => r.role === 'Pratyantardasha');
      if (pdRow) {
        const pdPos = formula.formulaHouses.filter((h) => pdRow.combinedSignifiedHouses.includes(h));
        const pdNeg = formula.negationHouses.filter((h) => pdRow.combinedSignifiedHouses.includes(h));
        if (pdPos.length > pdNeg.length) {
          swaBhuktiActivationAdj = 6;
          swaBhuktiAdjustmentNote = `Swa-Bhukti PD ${pdPlanet} previews H${pdPos.join(',')} support (+6 activation).`;
        } else if (pdNeg.length > pdPos.length) {
          swaBhuktiActivationAdj = -6;
          swaBhuktiAdjustmentNote = `Swa-Bhukti PD ${pdPlanet} previews counter-H${pdNeg.join(',')} pull (−6 activation).`;
        }
      }
    }

    // Dual-Lordship Filter numerical tilt (MD mixes growth + 8/12, AD decides the tilt)
    let dualPromiseAdj = 0;
    let dualActivationAdj = 0;
    let dualFrictionAdj = 0;
    let dualLordshipAdjustmentNote: string | null = null;
    if (mdHasGrowth && mdHasChallenge && adPlanet) {
      const adRow = kpStellarRows[1];
      const adFav = adRow.combinedSignifiedHouses.filter((h) => [2, 6, 10, 11, 7, 9].includes(h));
      const adChal = adRow.combinedSignifiedHouses.filter((h) => [6, 8, 12].includes(h));
      const isRestructureDomain = ['sudden-events', 'losses', 'spirituality'].includes(formula.id);
      if (adFav.length >= adChal.length) {
        if (!isRestructureDomain) {
          dualPromiseAdj = 5;
          dualActivationAdj = 5;
          dualFrictionAdj = -4;
          dualLordshipAdjustmentNote = `Dual-Lordship AD ${adPlanet} favors growth H${adFav.join(',')} (+5 promise/activation, −4 friction).`;
        }
      } else if (isRestructureDomain) {
        dualActivationAdj = 5;
        dualLordshipAdjustmentNote = `Dual-Lordship AD ${adPlanet} emphasizes H${adChal.join(',')} focus (+5 activation).`;
      } else {
        dualPromiseAdj = -4;
        dualFrictionAdj = 7;
        dualLordshipAdjustmentNote = `Dual-Lordship AD ${adPlanet} emphasizes 8/12 discipline H${adChal.join(',')} (−4 promise, +7 friction).`;
      }
    }

    // Promise Score (0..100): Natal CSL + SSL + 4-step weights + sign nature + degree aspects + Punarphoo + Fortuna + PS + Dual-Lordship
    let rawPromise =
      cslPosHits.length === 0
        ? 18
        : Math.min(82, 34 + Math.round(cslPosWeight * 7.2));
    if (sslClosureVerdict === 'Smooth Closure') rawPromise += 12;
    else if (sslClosureVerdict === 'Friction / Hurdle') rawPromise -= 14;
    if (cslNegWeight > 0) rawPromise -= Math.min(20, Math.round(cslNegWeight * 3.5));
    if (isFertilitySensitiveDomain && signFertilityTag === 'Barren / Slow Yield') rawPromise -= 8;
    else if (isFertilitySensitiveDomain && signFertilityTag === 'Fruitful') rawPromise += 5;
    rawPromise += Math.min(6, natalSupCount * 3);
    rawPromise -= Math.min(6, natalTenseCount * 3);
    rawPromise -= punarphooPromisePenalty;
    rawPromise += fortunaPromiseBonus;
    rawPromise += psPromiseBonus;
    rawPromise += dualPromiseAdj;
    const promiseScore = Math.max(8, Math.min(98, rawPromise));

    const cslOwnedPart =
      cslCanon.ownedHouses.length > 0 ? `, owns H${cslCanon.ownedHouses.join(',')}` : '';
    const natalPromiseDetail = `Cusp ${formula.primaryCusp} CSL ${primaryCsl} (H${cslCanon.kpHouse}${cslOwnedPart}; Star ${cslCanon.starLord}) signifies H${cslHouses.join(',') || '—'} → +[${cslPosHits.join(',') || 'none'}]${
      cslNegHits.length > 0 ? ` vs −[${cslNegHits.join(',')}]` : ''
    } · SSL ${primarySsl} (${sslClosureVerdict}).`;

    // Joint Dasha Timing Score across MD (+ AD + PD + optional SD) using 4-Step Hierarchy weights
    const dashaMatchLords: string[] = [];
    const dashaNegationLords: string[] = [];
    let weightedHits = 0;
    let maxWeight = 0;
    let negHitsTotal = 0;
    let dashaNegWeightSum = 0;
    const groupSignificators = new Set<PlanetId>([primaryCsl]);

    // Gather natal planets that strongly signify this house group via 4-step canonical hierarchy
    for (const pid of PLANET_IDS) {
      const pCanon = canonicalKpByPlanet.get(pid);
      if (!pCanon) continue;
      const matchCount = formula.formulaHouses.filter((h) =>
        pCanon.combinedSignifiedHouses.includes(h),
      ).length;
      if (pCanon.combinedSignifiedHouses.includes(formula.primaryCusp) || matchCount >= 2) {
        groupSignificators.add(pid);
      }
    }

    kpStellarRows.forEach((row, idx) => {
      const roleWeight =
        kpStellarRows.length >= 4
          ? idx === 0
            ? 35
            : idx === 1
              ? 30
              : idx === 2
                ? 20
                : 15
          : idx === 0
            ? 40
            : idx === 1
              ? 35
              : 25;
      maxWeight += roleWeight;
      const pCanon = canonicalKpByPlanet.get(row.lord)!;
      const allHits = formula.formulaHouses.filter((h) => row.combinedSignifiedHouses.includes(h));
      const negHits = formula.negationHouses.filter((h) => row.combinedSignifiedHouses.includes(h));
      const subHits = formula.formulaHouses.filter((h) => row.subLordHouses.includes(h));

      const roleAbbr =
        row.role === 'Mahadasha'
          ? 'MD'
          : row.role === 'Antardasha'
            ? 'AD'
            : row.role === 'Pratyantardasha'
              ? 'PD'
              : 'SD';

      if (negHits.length > 0) {
        dashaNegationLords.push(`${roleAbbr} ${row.lord} (H${negHits.join(',')})`);
        dashaNegWeightSum += computeWeightedHouseScore(pCanon, negHits);
      }

      if (negHits.length >= 2 && allHits.length === 0) {
        negHitsTotal += 1;
      } else if (negHits.length > allHits.length) {
        negHitsTotal += 0.5;
      }

      if (allHits.length > 0) {
        // Strict 4-Step Hierarchy Weighting (Step 1: 4.0 -> Step 4: 0.77..2.25)
        const posWeight = computeWeightedHouseScore(pCanon, allHits);
        const tierFactor = Math.min(1, posWeight / 6.2); // Step-1+2 reaches ~1.0; bare Step-4 occupied is ~0.12
        const subBoost = subHits.length > 0 ? 0.2 : 0;
        const effectiveRatio = Math.min(1, 0.28 + tierFactor * 0.62 + subBoost);
        weightedHits += roleWeight * effectiveRatio;
        dashaMatchLords.push(`${roleAbbr} ${row.lord} (H${allHits.join(',')})`);
      }
    });

    const dashaScore = maxWeight > 0 ? Math.round((weightedHits / maxWeight) * 100) : 0;

    // Strict KP Gochara Verification (Star + Sub + Sub-Sub; bare house occupancy is background noise!)
    const confirmingTransits: string[] = [];
    const partialTransits: string[] = [];
    const backgroundHouseOnlyTransits: string[] = [];

    for (const tid of keyTransitCheckIds) {
      const tp = transitById.get(tid);
      if (!tp) continue;
      const starProfile = canonicalKpByPlanet.get(tp.kpStarLord);
      const subProfile = canonicalKpByPlanet.get(tp.kpSubLord);
      const sslProfile = tp.kpSubSubLord ? canonicalKpByPlanet.get(tp.kpSubSubLord) : undefined;

      const starSignifiesTarget = Boolean(
        starProfile && formula.formulaHouses.some((h) => starProfile.combinedSignifiedHouses.includes(h)),
      );
      const subSignifiesTarget = Boolean(
        subProfile && formula.formulaHouses.some((h) => subProfile.combinedSignifiedHouses.includes(h)),
      );
      const sslSignifiesTarget = Boolean(
        sslProfile && formula.formulaHouses.some((h) => sslProfile.combinedSignifiedHouses.includes(h)),
      );
      const hitsActiveLord =
        activeLordIds.includes(tp.kpStarLord) || activeLordIds.includes(tp.kpSubLord);
      const hitsGroupSig =
        groupSignificators.has(tp.kpStarLord) || groupSignificators.has(tp.kpSubLord);
      const inTargetHouse = formula.formulaHouses.includes(tp.houseFromLagna);

      // True KP Gochara Lock: Star-Lord AND Sub-Lord both connect to target domain + active Dasha lord
      // Expanded to all KP transit drivers (Jupiter/Saturn/Sun macro + Mars/Venus/Mercury/Rahu/Ketu timing triggers)
      const isMacroDriver = tid === 'Jupiter' || tid === 'Saturn' || tid === 'Sun';
      if (hitsActiveLord && starSignifiesTarget && subSignifiesTarget) {
        const retroTag = tp.isRetrograde && tid !== 'Rahu' && tid !== 'Ketu' ? ' [Retro — review pass]' : '';
        const sslTag = sslSignifiesTarget && tp.kpSubSubLord ? `/${tp.kpSubSubLord} SSL✓` : '';
        confirmingTransits.push(
          `Tr. ${tid} in ${tp.signName} (${tp.kpStarLord}★/${tp.kpSubLord} sub${sslTag})${isMacroDriver ? '' : ' [fast/node]'}${retroTag}`,
        );
      } else if (
        (hitsActiveLord && hitsGroupSig && (starSignifiesTarget || subSignifiesTarget)) ||
        (isMacroDriver && starSignifiesTarget && subSignifiesTarget)
      ) {
        partialTransits.push(
          `Tr. ${tid} (${tp.kpStarLord}★/${tp.kpSubLord} sub)`,
        );
      } else if (inTargetHouse && (tid === 'Jupiter' || tid === 'Saturn')) {
        // Explicit KP filter: bare house placement without star+sub signification is background noise
        backgroundHouseOnlyTransits.push(`Tr. ${tid} in H${tp.houseFromLagna} (star/sub lacks H${formula.primaryCusp})`);
      }
    }

    let transitConfirmation: DashaKpHouseGroupEval['transitConfirmation'];
    let transitTriggerDetail: string;
    const hasMacroConfirming = confirmingTransits.some(
      (s) => s.startsWith('Tr. Jupiter') || s.startsWith('Tr. Saturn') || s.startsWith('Tr. Sun'),
    );
    if (confirmingTransits.length > 0) {
      transitConfirmation = 'Confirmed & Active';
      transitTriggerDetail = `Strict KP Star+Sub lock via ${confirmingTransits.slice(0, 2).join('; ')}.`;
    } else if (partialTransits.length > 0) {
      transitConfirmation = 'Partial Transit Support';
      transitTriggerDetail = `Partial Star/Sub support via ${partialTransits.slice(0, 2).join('; ')} — awaiting full Star+Sub alignment with MD/AD/PD.`;
    } else {
      transitConfirmation = 'Awaiting Transit Trigger';
      transitTriggerDetail =
        backgroundHouseOnlyTransits.length > 0
          ? `House transit alone is background noise (${backgroundHouseOnlyTransits[0]}); awaiting Star+Sub alignment on Cusp ${formula.primaryCusp} (${primaryCsl}).`
          : `No KP Star+Sub lock on Cusp ${formula.primaryCusp} (${primaryCsl}) for ${transitDate}.`;
    }

    // Moon's Day-Level "Go-Ahead" Window (Execution-day trigger inside active AD/PD)
    const moonGoAhead = evaluateMoonGoAheadWindow({
      transitDate,
      transitTime,
      moonLon: transitMoon?.longitude ?? 0,
      moonSpeedLon: transitMoonSpeedLon,
      activeLordIds,
      groupSignificators,
      dashaScore,
    });

    // Ruling Planets confirmation check (post Retrograde, Retro-Star, Combust filter + Node Substitutes)
    const rulingPlanetConfirmed =
      filteredRpSet.has(primaryCsl) ||
      filteredRpSet.has(primarySsl) ||
      Array.from(groupSignificators).some((s) => filteredRpSet.has(s) && activeLordIds.includes(s));

    if (transitConfirmation === 'Awaiting Transit Trigger' && transitSupCount > 0) {
      transitConfirmation = 'Partial Transit Support';
      transitTriggerDetail = `Degree-hit trigger: ${transitDegreeHits.find((h) => h.nature === 'Supportive')?.summary ?? transitDegreeHits[0].summary}.`;
    } else if (transitDegreeHits.length > 0) {
      transitTriggerDetail = `${transitTriggerDetail} Exact degree hit: ${transitDegreeHits[0].summary}.`;
    }

    // Activation Score (0..100): Clock turned on? (Weighted MD/AD/PD/SD + Transit Star/Sub/SSL + Moon Go-Ahead + RP + Transit Degree Hit + Fortuna + PS + Swa-Bhukti + Dual-Lordship)
    const transitPoints =
      transitConfirmation === 'Confirmed & Active'
        ? hasMacroConfirming
          ? 24
          : 18
        : transitConfirmation === 'Partial Transit Support'
          ? 12
          : 0;
    const moonPoints = moonGoAhead.status === 'Go-Ahead Active Today' ? 6 : 0;
    const rpPoints = rulingPlanetConfirmed ? 4 : 0;
    const transitHitPoints = Math.min(10, transitSupCount * 6);
    const activationScore = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          dashaScore * 0.68 +
            transitPoints +
            moonPoints +
            rpPoints +
            transitHitPoints +
            fortunaActivationBonus +
            psActivationBonus +
            swaBhuktiActivationAdj +
            dualActivationAdj,
        ),
      ),
    );

    // Delivery Modifiers: Retrograde (re-opening / revision) + Combustion + Graha Yuddha (Delay / Rework)
    const deliveryModifiers: string[] = [];
    let deliveryFrictionPenalty = 0;
    let hasDelayReworkTag = false;

    if (cslCanon.isNatalRetrograde) {
      deliveryModifiers.push(`CSL ${primaryCsl} natal retrograde — second-pass closure / revision`);
      deliveryFrictionPenalty += 10;
    }
    if (cslCanon.isNatalCombust) {
      deliveryModifiers.push(`CSL ${primaryCsl} combust — slower delivery / rework`);
      deliveryFrictionPenalty += 12;
      hasDelayReworkTag = true;
    }
    if (cslCanon.isNatalWarDefeated) {
      deliveryModifiers.push(`CSL ${primaryCsl} defeated in Planetary War — delay / rework`);
      deliveryFrictionPenalty += 14;
      hasDelayReworkTag = true;
    }
    if (sslCanon.isNatalCombust && primarySsl !== primaryCsl) {
      deliveryModifiers.push(`SSL ${primarySsl} combust — extra sign-off steps`);
      deliveryFrictionPenalty += 8;
      hasDelayReworkTag = true;
    }

    // Check AD and PD (and SD) lords for retrograde, combustion, or Planetary War
    for (const row of kpStellarRows) {
      const roleAbbr =
        row.role === 'Mahadasha'
          ? 'MD'
          : row.role === 'Antardasha'
            ? 'AD'
            : row.role === 'Pratyantardasha'
              ? 'PD'
              : 'SD';
      const isAdOrPd = row.role === 'Antardasha' || row.role === 'Pratyantardasha';
      const isTara = TARA_GRAHAS.includes(row.lord);

      if (isTara && (row.isTransitRetrograde || (isAdOrPd && row.isNatalRetrograde))) {
        const tag = `${roleAbbr} ${row.lord} retrograde — re-negotiations / callbacks`;
        if (!deliveryModifiers.includes(tag)) {
          deliveryModifiers.push(tag);
          deliveryFrictionPenalty += isAdOrPd ? 12 : 7;
          hasDelayReworkTag = true;
        }
      }
      if (row.isTransitCombust || (isAdOrPd && row.isNatalCombust)) {
        const tag = `${roleAbbr} ${row.lord} combust — Delay / Rework`;
        if (!deliveryModifiers.includes(tag)) {
          deliveryModifiers.push(tag);
          deliveryFrictionPenalty += 11;
          hasDelayReworkTag = true;
        }
      }
      if (row.isTransitWarDefeated || row.isNatalWarDefeated) {
        const tag = `${roleAbbr} ${row.lord} defeated in Graha Yuddha — Delay / Rework`;
        if (!deliveryModifiers.includes(tag)) {
          deliveryModifiers.push(tag);
          deliveryFrictionPenalty += 12;
          hasDelayReworkTag = true;
        }
      }
    }

    if (punarphoo.isPresent && formula.id === 'marriage' && punarphoo.severity !== 'Mild') {
      deliveryModifiers.push(`Punarphoo (${punarphoo.severity}) — commitment vetting / review cycle`);
      hasDelayReworkTag = true;
    }

    // Friction Score (0..100): Denial matrix + SSL hurdle + Retrograde/Combustion/War + Cuspal Interlink + Degree Aspects + Punarphoo + Badhaka/Maraka
    const natalAspectFriction = Math.min(12, natalTenseCount * 5);
    const transitAspectFriction = Math.min(14, transitTenseCount * 7);
    const rawFriction =
      Math.round(cslNegWeight * 7.5) +
      Math.round(sslNegWeight * 4.5) +
      Math.round(dashaNegWeightSum * 3.8) +
      deliveryFrictionPenalty +
      interlink.penalty +
      natalAspectFriction +
      transitAspectFriction +
      punarphooFrictionPenalty +
      badhakaMarakaFriction +
      dualFrictionAdj +
      (sslClosureVerdict === 'Friction / Hurdle' ? 10 : 0);
    const frictionScore = Math.max(0, Math.min(100, rawFriction));

    // Scan period checkpoints for earliest upcoming Star+Sub Gochara trigger date
    let nextTriggerDate: string | null = null;
    let nextTriggerLabel = `Window end ${endDateIso}`;

    if (transitConfirmation === 'Confirmed & Active') {
      nextTriggerDate = transitDate;
      nextTriggerLabel =
        moonGoAhead.status === 'Go-Ahead Active Today'
          ? `Active + Moon Go-Ahead`
          : `Active ${transitDate}`;
    } else {
      const futureCheckpoints = periodTransitCheckpoints
        .filter((cp) => cp.dateIso >= transitDate)
        .sort((a, b) => a.dateIso.localeCompare(b.dateIso));

      for (const cp of futureCheckpoints) {
        const triggerDrivers: PlanetId[] = ['Jupiter', 'Saturn', 'Sun', ...activeLordIds];
        let matchedPlanet: PlanetId | null = null;
        for (const pid of triggerDrivers) {
          const pos = cp.planets[pid];
          if (!pos) continue;
          const kpL = resolveKpLords(pos.lon);
          const starProf = canonicalKpByPlanet.get(kpL.starLord);
          const subProf = canonicalKpByPlanet.get(kpL.subLord);
          const starHit = Boolean(
            starProf && formula.formulaHouses.some((h) => starProf.combinedSignifiedHouses.includes(h)),
          );
          const subHit = Boolean(
            subProf && formula.formulaHouses.some((h) => subProf.combinedSignifiedHouses.includes(h)),
          );
          const hitsActive = activeLordIds.includes(kpL.starLord) || activeLordIds.includes(kpL.subLord);
          if (starHit && subHit && hitsActive) {
            matchedPlanet = pid;
            break;
          }
        }
        if (matchedPlanet) {
          nextTriggerDate = cp.dateIso;
          nextTriggerLabel = `${matchedPlanet} shift ~${cp.dateIso}`;
          break;
        }
      }

      if (!nextTriggerDate && transitConfirmation === 'Partial Transit Support') {
        nextTriggerDate = transitDate;
        nextTriggerLabel =
          moonGoAhead.status === 'Upcoming Execution Window'
            ? moonGoAhead.nextWindowLabel
            : `Partial ${transitDate}`;
      } else if (!nextTriggerDate) {
        nextTriggerDate = endDateIso;
        nextTriggerLabel = `Next pass > ${endDateIso}`;
      }
    }

    // Overall Domain Status (uses stricter Promise + Activation + Friction synthesis)
    let overallStatus: DashaKpHouseGroupEval['overallStatus'];
    let predictionText: string;

    if (
      (negHitsTotal >= 1 && (dashaScore < 45 || formula.id === 'health')) ||
      (frictionScore >= 65 && promiseScore < 50) ||
      (formula.id === 'losses' && natalPromise === 'Promised' && dashaScore >= 50 && transitConfirmation !== 'Awaiting Transit Trigger')
    ) {
      overallStatus = 'Watchful / Caution';
      predictionText = formula.id === 'losses' ? formula.positiveNarrative : formula.cautionNarrative;
    } else if (
      natalPromise === 'Promised' &&
      dashaScore >= 55 &&
      transitConfirmation !== 'Awaiting Transit Trigger' &&
      sslClosureVerdict !== 'Friction / Hurdle'
    ) {
      overallStatus = 'High Probability (Promised + Activated)';
      predictionText = formula.positiveNarrative;
    } else if (dashaScore >= 40 && natalPromise !== 'Weak / Delayed') {
      overallStatus = 'Active (Moderate)';
      predictionText = formula.moderateNarrative;
    } else if (negHitsTotal >= 0.5 && dashaScore < 35) {
      overallStatus = 'Watchful / Caution';
      predictionText = formula.cautionNarrative;
    } else {
      overallStatus = 'Low / Dormant';
      predictionText = formula.dormantNarrative;
    }

    // Net Friction classification (explicitly independent of green/high-probability promise)
    let netFriction: NonNullable<DashaKpHouseGroupEval['netFriction']>;
    let frictionNote: string | null = null;
    if (
      overallStatus === 'Watchful / Caution' ||
      negHitsTotal >= 1 ||
      interlink.status === 'Self-Sabotage Loop' ||
      (cslNegHits.length > 0 && cslNegHits.length >= cslPosHits.length)
    ) {
      netFriction = 'Active Contradiction';
      const parts: string[] = [];
      if (cslNegHits.length > 0) parts.push(`Cusp ${formula.primaryCusp} CSL carries counter-H${cslNegHits.join(',')}`);
      if (sslNegHits.length > 0) parts.push(`SSL ${primarySsl} adds counter-H${sslNegHits.join(',')}`);
      if (dashaNegationLords.length > 0) parts.push(`Dasha friction via ${dashaNegationLords.slice(0, 2).join(', ')}`);
      if (interlink.status === 'Self-Sabotage Loop') parts.push('Asc/Moon cuspal loop opposition');
      frictionNote = parts.join(' · ') || `Counter-houses H${formula.negationHouses.join(',')} outweigh supportive flow.`;
    } else if (
      cslNegHits.length > 0 ||
      sslNegHits.length > 0 ||
      dashaNegationLords.length > 0 ||
      deliveryModifiers.length > 0 ||
      interlink.status === 'Mixed Loop'
    ) {
      netFriction = 'Conditional / Friction';
      const parts: string[] = [];
      if (cslNegHits.length > 0) parts.push(`CSL ${primaryCsl} mixes counter-H${cslNegHits.join(',')}`);
      if (sslNegHits.length > 0) parts.push(`SSL ${primarySsl} touches −H${sslNegHits.join(',')}`);
      if (dashaNegationLords.length > 0) parts.push(`running lords touch −H (${dashaNegationLords.slice(0, 2).join(', ')})`);
      if (deliveryModifiers.length > 0) parts.push(deliveryModifiers[0]);
      frictionNote = parts.join(' · ');
    } else {
      netFriction = 'Clear';
    }

    // Crisp "Blocked By" diagnostic whenever a card is Dormant, Watchful, or throttled despite Dasha overlap
    let blockedByReason: string | null = null;
    if (overallStatus !== 'High Probability (Promised + Activated)') {
      if (natalPromise === 'Weak / Delayed') {
        blockedByReason = `Cusp ${formula.primaryCusp} CSL ${primaryCsl} lacks H${formula.formulaHouses.join('/')}`;
      } else if (sslClosureVerdict === 'Friction / Hurdle') {
        blockedByReason = `Cusp ${formula.primaryCusp} SSL ${primarySsl} negates via H${sslNegHits.join(',')}`;
      } else if (interlink.status === 'Self-Sabotage Loop') {
        blockedByReason = `Cuspal interlink conflict — Asc/Moon CSL opposes H${formula.primaryCusp}`;
      } else if (transitConfirmation === 'Awaiting Transit Trigger') {
        blockedByReason = `Transit star–sub lacks H${formula.primaryCusp} alignment`;
      } else if (dashaScore < 40) {
        const pdRow = kpStellarRows.find((r) => r.role === 'Pratyantardasha');
        blockedByReason = pdRow
          ? `Awaiting PD switch — PD ${pdRow.lord} lacks H${formula.formulaHouses.join('/')}`
          : `Awaiting stronger AD/PD alignment (${dashaScore}%)`;
      } else if (hasDelayReworkTag && deliveryModifiers.length > 0) {
        blockedByReason = `Delay / Rework — ${deliveryModifiers[0]}`;
      } else if (cslNegHits.length > 0 || dashaNegationLords.length > 0) {
        blockedByReason = `Counter-houses H${(cslNegHits.length > 0 ? cslNegHits : formula.negationHouses).join(',')} dilute ${dashaScore}% Dasha overlap`;
      }
    } else if (hasDelayReworkTag && deliveryModifiers.length > 0) {
      blockedByReason = `Delay / Rework — ${deliveryModifiers[0]}`;
    }

    const posDelta = cslPosHits.length > 0 ? `+H${cslPosHits.join(',')}` : '+none';
    const negDelta = cslNegHits.length > 0 ? ` vs −H${cslNegHits.join(',')}` : ' (no CSL negation)';
    const uniqueCuspDelta = `Cusp ${formula.primaryCusp} CSL ${primaryCsl} / SSL ${primarySsl}: ${posDelta}${negDelta}`;

    return {
      id: formula.id,
      domain: formula.domain,
      formulaHouses: formula.formulaHouses,
      negationHouses: formula.negationHouses,
      primaryCusp: formula.primaryCusp,
      primaryCuspSubLord: primaryCsl,
      primaryCuspSubSubLord: primarySsl,
      cslStarLord: cslCanon.starLord,
      cslOwnedHouses: cslCanon.ownedHouses,
      cslSignifiedHouses: cslHouses,
      cslPositiveHits: cslPosHits,
      cslNegationHits: cslNegHits,
      sslSignifiedHouses: sslHouses,
      sslPositiveHits: sslPosHits,
      sslNegationHits: sslNegHits,
      sslClosureVerdict,
      sslClosureNote,
      primaryCuspOccupancy,
      primaryCuspOccupants,
      tenantLandlordNote,
      signFertilityTag,
      signModalityTag,
      signNatureNote,
      cuspalInterlinkStatus: interlink.status,
      cuspalInterlinkNote: interlink.note,
      deliveryModifiers,
      hasDelayReworkTag,
      moonGoAhead,
      rulingPlanetConfirmed,
      promiseScore,
      activationScore,
      frictionScore,
      blockedByReason,
      natalPromise,
      promiseStrength,
      netFriction,
      frictionNote,
      natalPromiseDetail,
      dashaMatchLords,
      dashaNegationLords,
      dashaScore,
      transitConfirmation,
      transitTriggerDetail,
      uniqueCuspDelta,
      nextTriggerDate,
      nextTriggerLabel,
      overallStatus,
      predictionText,
      citations: formula.citations,
      crossCheckOverlayCitations: formula.crossCheckOverlayCitations ?? [],
      degreeAspectHits,
      transitDegreeHits,
      degreeAspectSummary,
      punarphooNote,
      badhakaMarakaNote,
      exchangeBoostNote,
      fortunaLinkNote,
      cslPositionalStatus,
      cilSummary,
      swaBhuktiAdjustmentNote,
      dualLordshipAdjustmentNote,
    };
  });

  const kpAdvancedContext = buildKpAdvancedContext({
    fortuna: kpFortuna,
    punarphoo,
    badhakaMaraka,
    starExchanges,
    signExchanges,
    cuspAspectCount: totalCuspAspectCount,
    liveTransitHitCount: totalLiveTransitHitCount,
  });

  // Sort domains so highest-priority & watchful domains surface first
  const statusRank: Record<DashaKpHouseGroupEval['overallStatus'], number> = {
    'High Probability (Promised + Activated)': 0,
    'Active (Moderate)': 1,
    'Watchful / Caution': 2,
    'Low / Dormant': 3,
  };
  kpHouseGroups.sort(
    (a, b) =>
      statusRank[a.overallStatus] - statusRank[b.overallStatus] ||
      (b.activationScore ?? b.dashaScore) - (a.activationScore ?? a.dashaScore),
  );

  // 6. Naadi Astrology: Transit Secrets & Bhrigu Nandi Nadi (Satyanarayana Naik + R.G. Rao)
  const naadiTriggers: DashaNaadiTransitTrigger[] = [];
  const slowNaadiPlanets: PlanetId[] = ['Jupiter', 'Saturn', 'Rahu', 'Ketu'];
  const fastNaadiPlanets: PlanetId[] =
    level === 'maha' ? ['Sun'] : ['Sun', 'Mars', 'Mercury', 'Venus'];
  const naadiInspectList: PlanetId[] = [...slowNaadiPlanets, ...fastNaadiPlanets];

  const jupTransit = transitById.get('Jupiter');
  const satTransit = transitById.get('Saturn');
  const rahuTransit = transitById.get('Rahu');
  const ketuTransit = transitById.get('Ketu');

  // Helper to check simultaneous Jup+Sat link (Naadi Transit Secrets p. 128, 153, 279, 650)
  const jupSatInTrineOrSame =
    jupTransit &&
    satTransit &&
    [1, 5, 9, 7].includes(getSignRelation(jupTransit.signIndex, satTransit.signIndex));

  function interpretNaadiPair(
    trId: PlanetId,
    natalTarget: PlanetId,
    relLabel: DashaNaadiTransitTrigger['linkageType'],
    isApproaching: boolean | null,
  ): { title: string; prediction: string; tone: DashaNaadiTransitTrigger['tone']; citation: string } {
    const approachNote =
      isApproaching === true
        ? ' (exact degree is approaching — peak momentum building)'
        : isApproaching === false
          ? ' (exact degree is separating — integrating completed developments)'
          : '';

    if (trId === 'Jupiter') {
      const map: Record<PlanetId, { title: string; text: string; tone: DashaNaadiTransitTrigger['tone'] }> = {
        Saturn: {
          title: 'Dharmakarmadhi Yoga — Jupiter Links Natal Saturn',
          text: `Transiting Jupiter (Jeeva) activates natal Saturn (Karma) via ${relLabel}${approachNote}. Classic Naadi marker for career expansion, promotion, meaningful new duties, and recognition for honest work.`,
          tone: 'Favorable',
        },
        Venus: {
          title: 'Jiva–Shukra Activation — Harmony, Wealth & Celebrations',
          text: `Transiting Jupiter links natal Venus via ${relLabel}${approachNote}. Supports financial relief, artistic/domestic comforts, family celebrations, and relationship harmony.`,
          tone: 'Favorable',
        },
        Sun: {
          title: 'Jivatma Sammelanam — Authority, Mentors & Visibility',
          text: `Transiting Jupiter illuminates natal Sun via ${relLabel}${approachNote}. Favors institutional recognition, supportive elders/superiors, leadership confidence, and honorable visibility.`,
          tone: 'Favorable',
        },
        Mercury: {
          title: 'Vidyalabha & Vyapara — Intellect, Study & Commerce',
          text: `Transiting Jupiter connects to natal Mercury via ${relLabel}${approachNote}. Productive for interviews, contracts, publishing, education, advisory work, and landed or commercial progress.`,
          tone: 'Favorable',
        },
        Jupiter: {
          title: 'Jivoddhara — Self-Development & Mentor Blessings',
          text: `Transiting Jupiter links natal Jupiter via ${relLabel}${approachNote}. Brings personal renewal, ethical clarity, family goodwill, and constructive guidance from teachers.`,
          tone: 'Favorable',
        },
        Moon: {
          title: 'Jiva–Chandra Movement — Travel, Relocation & Fresh Chapter',
          text: `Transiting Jupiter links natal Moon via ${relLabel}${approachNote}. Encourages beneficial travel, change of residence or role, emotional uplift, and maternal/family support.`,
          tone: 'Productive',
        },
        Mars: {
          title: 'Guru–Mangala Initiative — Courageous Execution',
          text: `Transiting Jupiter guides natal Mars via ${relLabel}${approachNote}. Channels ambition into disciplined technical, real-estate, or leadership action while tempering impulsiveness.`,
          tone: 'Productive',
        },
        Rahu: {
          title: 'Guru–Rahu Expansion — Unconventional & Foreign Reach',
          text: `Transiting Jupiter links natal Rahu via ${relLabel}${approachNote}. Opens foreign, cross-cultural, or modern-tech opportunities—ground big ambitions with transparent facts.`,
          tone: 'Mixed',
        },
        Ketu: {
          title: 'Guru–Ketu Insight — Deep Research & Spiritual Wisdom',
          text: `Transiting Jupiter links natal Ketu via ${relLabel}${approachNote}. Excellent for specialized study, legal/medical/analytic mastery, pilgrimage, and meditative depth.`,
          tone: 'Productive',
        },
      };
      const m = map[natalTarget];
      return {
        title: m.title,
        prediction: m.text,
        tone: m.tone,
        citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 5, Transits of Jupiter) & R.G. Rao BNN',
      };
    }

    if (trId === 'Saturn') {
      const map: Record<PlanetId, { title: string; text: string; tone: DashaNaadiTransitTrigger['tone'] }> = {
        Jupiter: {
          title: 'Udyogabhivraddhi — Saturn Stabilizes Natal Jupiter',
          text: `Transiting Saturn (Karma) links natal Jupiter (Jeeva) via ${relLabel}${approachNote}. Hallmark Naadi window for career consolidation, higher responsibility, earned status, and practical wisdom.`,
          tone: 'Favorable',
        },
        Venus: {
          title: 'Sukhakarma & Sampatti — Structured Assets & Commitment',
          text: `Transiting Saturn activates natal Venus via ${relLabel}${approachNote}. Rewards organized financial building, steady property/asset growth, and mature relational commitment.`,
          tone: 'Productive',
        },
        Mercury: {
          title: 'Karma–Buddhi — Practical Skill & Commercial Discipline',
          text: `Transiting Saturn links natal Mercury via ${relLabel}${approachNote}. Productive for methodical learning, technical certification, auditing, and dependable business communications.`,
          tone: 'Productive',
        },
        Sun: {
          title: 'Shani–Surya Duty — Humble Leadership & Patience',
          text: `Transiting Saturn links natal Sun via ${relLabel}${approachNote}. Demands patient compliance with rules, respect for elders/institutions, and steady effort without ego friction.`,
          tone: 'Mixed',
        },
        Moon: {
          title: 'Shani–Chandra Restructuring — Focus & Emotional Steadiness',
          text: `Transiting Saturn links natal Moon via ${relLabel}${approachNote}. Signals heavier responsibilities, place/routine adjustments, and a call for calm rest and steady emotional boundaries.`,
          tone: 'Caution',
        },
        Saturn: {
          title: 'Karmic Checkpoint — Saturn Links Natal Saturn',
          text: `Transiting Saturn activates natal Saturn via ${relLabel}${approachNote}. A milestone audit of long-term work structures—rewarding perseverance and pruning unsustainable obligations.`,
          tone: 'Mixed',
        },
        Mars: {
          title: 'Shani–Mangala Discipline — Measured Effort',
          text: `Transiting Saturn links natal Mars via ${relLabel}${approachNote}. Pace physical exertion and technical projects carefully; steady engineering beats rushed force.`,
          tone: 'Caution',
        },
        Rahu: {
          title: 'Shani–Rahu Ambition — Unconventional Work Channels',
          text: `Transiting Saturn links natal Rahu via ${relLabel}${approachNote}. Brings intense drive toward international, digital, or large-scale roles—verify compliance and avoid shortcuts.`,
          tone: 'Mixed',
        },
        Ketu: {
          title: 'Shani–Ketu Specialization — Quiet Mastery & Detachment',
          text: `Transiting Saturn links natal Ketu via ${relLabel}${approachNote}. Favors niche technical/research work or service while encouraging patience around sudden workplace delays.`,
          tone: 'Mixed',
        },
      };
      const m = map[natalTarget];
      return {
        title: m.title,
        prediction: m.text,
        tone: m.tone,
        citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 6, Transits of Saturn) & R.G. Rao BNN',
      };
    }

    if (trId === 'Rahu') {
      return {
        title: `Rahu Transit Activates Natal ${natalTarget} (${relLabel})`,
        prediction: `Transiting Rahu links natal ${natalTarget} via ${relLabel}${approachNote}. Amplifies unconventional ambition, foreign/digital exposure, and rapid shifts in ${natalTarget}'s karaka domain; verify details and avoid over-promising.`,
        tone: natalTarget === 'Moon' || natalTarget === 'Sun' ? 'Caution' : 'Mixed',
        citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 7, Transits of Rahu)',
      };
    }

    if (trId === 'Ketu') {
      return {
        title: `Ketu Transit Activates Natal ${natalTarget} (${relLabel})`,
        prediction: `Transiting Ketu links natal ${natalTarget} via ${relLabel}${approachNote}. Prompts inward reflection, niche specialization (research, law, medicine, coding, or contemplative study), and letting go of cluttered routines around ${natalTarget}'s significations.`,
        tone: natalTarget === 'Jupiter' ? 'Productive' : 'Mixed',
        citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 8, Transits of Ketu)',
      };
    }

    // Fast secondary triggers (Ch. 4, pp. 11–37)
    const fastRole: Record<string, string> = {
      Sun: 'month-level visibility, official approvals, and authority',
      Mars: 'decisive action, energy, technical execution, and courage',
      Mercury: 'interviews, paperwork, trade, and analytical breakthroughs',
      Venus: 'financial settlement, harmony, comforts, and cordial partnerships',
    };
    return {
      title: `Secondary Fast Trigger: ${trId} Over Natal ${natalTarget}`,
      prediction: `Transiting ${trId} links natal ${natalTarget} via ${relLabel}${approachNote}, acting as a timing spark for ${fastRole[trId] ?? 'short-term developments'} within the wider slow-planet backdrop.`,
      tone: trId === 'Mars' ? 'Mixed' : 'Productive',
      citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 4, Fast-Moving Planet Triggers)',
    };
  }

  for (const trId of naadiInspectList) {
    const tp = transitById.get(trId);
    if (!tp) continue;

    // 1. Conjunction (1st), Trine (5th/9th), Opposition (7th), Push/Pull (2nd/12th)
    const sameSignTargets: PlanetPosition[] = [];
    const trineTargets: PlanetPosition[] = [];
    const oppTargets: PlanetPosition[] = [];
    const pushTargets: PlanetPosition[] = [];
    const pullTargets: PlanetPosition[] = [];

    for (const np of natalChart.planets) {
      const rel = getSignRelation(tp.signIndex, np.signIndex);
      if (rel === 1) sameSignTargets.push(np);
      else if (rel === 5 || rel === 9) trineTargets.push(np);
      else if (rel === 7) oppTargets.push(np);
      else if (rel === 2) pushTargets.push(np);
      else if (rel === 12) pullTargets.push(np);
    }

    // Destiny modifiers linked in transit or natal trines
    const linkedModifiers = Array.from(
      new Set<PlanetId>([
        ...sameSignTargets.filter((p) => DESTINY_MODIFIERS.has(p.id)).map((p) => p.id),
        ...trineTargets.filter((p) => DESTINY_MODIFIERS.has(p.id)).map((p) => p.id),
      ]),
    ).filter((id) => id !== trId);

    const simultaneousNotes: string[] = [];
    if ((trId === 'Jupiter' || trId === 'Saturn') && jupSatInTrineOrSame) {
      simultaneousNotes.push(
        `Simultaneous Jupiter (${jupTransit?.signName}) & Saturn (${satTransit?.signName}) link active (Naadi p. 128/650: Karma + Jeeva jointly deliver results).`,
      );
    }
    if (trId === 'Rahu' && ketuTransit) {
      const ketuSignNatals = natalChart.planets
        .filter((p) => p.signIndex === ketuTransit.signIndex)
        .map((p) => p.id);
      if (ketuSignNatals.length > 0) {
        simultaneousNotes.push(
          `Opposite-Axis Rule (p. 76/370): Ketu in ${ketuTransit.signName} simultaneously links natal ${ketuSignNatals.join(', ')}.`,
        );
      }
    }

    // Emit Conjunction triggers (highest priority)
    if (sameSignTargets.length > 0) {
      const primary =
        sameSignTargets.find((p) => activeLordIds.includes(p.id)) ??
        sameSignTargets.find((p) => p.id === 'Jupiter' || p.id === 'Saturn' || p.id === 'Venus' || p.id === 'Sun') ??
        sameSignTargets[0];
      const isApproaching =
        trId === 'Rahu' || trId === 'Ketu' || tp.isRetrograde
          ? tp.longitude % 30 >= primary.degreeInSign
          : tp.longitude % 30 <= primary.degreeInSign;
      const interp = interpretNaadiPair(trId, primary.id, 'Conjunction (Same Sign)', isApproaching);
      naadiTriggers.push({
        id: `naadi-${trId}-conj-${primary.id}`,
        transitPlanet: trId,
        transitSignName: tp.signName,
        transitDegree: tp.degreeFormatted,
        isRetrograde: tp.isRetrograde,
        linkageType: 'Conjunction (Same Sign)',
        natalTargetPlanets: sameSignTargets.map((p) => p.id),
        destinyModifiers: linkedModifiers,
        simultaneousTransits: simultaneousNotes,
        tone: interp.tone,
        title: interp.title,
        prediction: interp.prediction,
        citation: interp.citation,
      });
    }

    // Emit Directional Trine (5th/9th) triggers for slow planets (or fast planets hitting active MD/AD/PD lords)
    const relevantTrines = slowNaadiPlanets.includes(trId)
      ? trineTargets
      : trineTargets.filter((p) => activeLordIds.includes(p.id));
    if (relevantTrines.length > 0) {
      const primary =
        relevantTrines.find((p) => activeLordIds.includes(p.id)) ??
        relevantTrines.find((p) => p.id === 'Saturn' || p.id === 'Jupiter' || p.id === 'Venus' || p.id === 'Sun') ??
        relevantTrines[0];
      const interp = interpretNaadiPair(trId, primary.id, 'Directional Trine (5th/9th)', null);
      naadiTriggers.push({
        id: `naadi-${trId}-trine-${primary.id}`,
        transitPlanet: trId,
        transitSignName: tp.signName,
        transitDegree: tp.degreeFormatted,
        isRetrograde: tp.isRetrograde,
        linkageType: 'Directional Trine (5th/9th)',
        natalTargetPlanets: relevantTrines.map((p) => p.id),
        destinyModifiers: linkedModifiers,
        simultaneousTransits: simultaneousNotes,
        tone: interp.tone,
        title: interp.title,
        prediction: interp.prediction,
        citation: interp.citation,
      });
    }

    // Emit Opposition (7th) for slow planets when hitting key Karakas or active Dasha lords
    if (slowNaadiPlanets.includes(trId) && oppTargets.length > 0) {
      const primary =
        oppTargets.find((p) => activeLordIds.includes(p.id)) ??
        oppTargets.find((p) => ['Jupiter', 'Saturn', 'Venus', 'Sun', 'Moon'].includes(p.id));
      if (primary) {
        const interp = interpretNaadiPair(trId, primary.id, 'Opposition (7th Axis)', null);
        naadiTriggers.push({
          id: `naadi-${trId}-opp-${primary.id}`,
          transitPlanet: trId,
          transitSignName: tp.signName,
          transitDegree: tp.degreeFormatted,
          isRetrograde: tp.isRetrograde,
          linkageType: 'Opposition (7th Axis)',
          natalTargetPlanets: oppTargets.map((p) => p.id),
          destinyModifiers: linkedModifiers,
          simultaneousTransits: simultaneousNotes,
          tone: interp.tone,
          title: interp.title,
          prediction: interp.prediction,
          citation: interp.citation,
        });
      }
    }

    // Retrograde Rear-Sign Rule (Rule 3 & Rule 8, pp. 3–4) for non-nodal retrograde slow/action planets
    if (tp.isRetrograde && trId !== 'Rahu' && trId !== 'Ketu' && pullTargets.length > 0) {
      const rearSignName = SIGNS[(tp.signIndex + 11) % 12].english;
      naadiTriggers.push({
        id: `naadi-${trId}-retro-rear`,
        transitPlanet: trId,
        transitSignName: tp.signName,
        transitDegree: tp.degreeFormatted,
        isRetrograde: true,
        linkageType: 'Retrograde Rear-Sign',
        natalTargetPlanets: pullTargets.map((p) => p.id),
        destinyModifiers: linkedModifiers,
        simultaneousTransits: [],
        tone: 'Mixed',
        title: `Retrograde Rear-Sign Activation: ${trId} Reaches Back to ${rearSignName}`,
        prediction: `Because transiting ${trId} is retrograde in ${tp.signName}, classical Naadi rules (Rule 3 & Rule 8, pp. 3–4) extend its influence back into the previous sign (${rearSignName}), re-activating natal ${pullTargets.map((p) => p.id).join(', ')} for review, refinement, or delayed completion.`,
        citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 2, Rules 3 & 8)',
      });
    }

    // Own / Exalted Karaka Sign Rule (Rule 11 Rider, p. 5 & p. 643) for Jupiter & Saturn
    if (trId === 'Jupiter' || trId === 'Saturn') {
      const signLord = SIGNS[tp.signIndex].lord;
      const isOwnOrExalted =
        OWN_SIGNS[trId].includes(tp.signIndex) || EXALTATION_SIGN[trId] === tp.signIndex;
      if (isOwnOrExalted) {
        naadiTriggers.push({
          id: `naadi-${trId}-dignity-sign`,
          transitPlanet: trId,
          transitSignName: tp.signName,
          transitDegree: tp.degreeFormatted,
          isRetrograde: tp.isRetrograde,
          linkageType: 'Own/Exalted Karaka Sign',
          natalTargetPlanets: [trId],
          destinyModifiers: [],
          simultaneousTransits: simultaneousNotes,
          tone: 'Favorable',
          title: `Dignified Transit: ${trId} in ${OWN_SIGNS[trId].includes(tp.signIndex) ? 'Own' : 'Exalted'} Sign (${tp.signName})`,
          prediction: `Per Naadi Rule 11 Rider (p. 5), ${trId} transiting its own or exalted sign (${tp.signName}) delivers unusually clear, reliable ${trId === 'Jupiter' ? 'growth, wisdom, and auspicious milestones' : 'career durability, discipline, and lasting results'} even without a direct natal planet conjunction.`,
          citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 2, Rule 11 Rider)',
        });
      } else if (trId === 'Jupiter' && (signLord === 'Venus' || signLord === 'Saturn')) {
        // Jupiter transiting Venus/Saturn's own signs
        naadiTriggers.push({
          id: `naadi-jup-karaka-sign-${signLord}`,
          transitPlanet: 'Jupiter',
          transitSignName: tp.signName,
          transitDegree: tp.degreeFormatted,
          isRetrograde: tp.isRetrograde,
          linkageType: 'Own/Exalted Karaka Sign',
          natalTargetPlanets: [signLord],
          destinyModifiers: [],
          simultaneousTransits: simultaneousNotes,
          tone: 'Productive',
          title: `Karaka-Sign Link: Jupiter in ${signLord}'s Sign (${tp.signName})`,
          prediction: `Transiting Jupiter in ${tp.signName} activates ${signLord}'s domain (${signLord === 'Venus' ? 'relationships, comforts, and finance' : 'career structure, duty, and steady advancement'}) via Sign-Lord Karaka resonance.`,
          citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Rule 11 Rider & Ch. 5)',
        });
      }

      // Natal-Transit Parivartana (Exchange) Rule (Rules 5–7, pp. 3–4, Ch. 3 p. 7)
      const signLordNatal = natalById.get(signLord);
      if (signLord !== trId && signLordNatal && OWN_SIGNS[trId].includes(signLordNatal.signIndex)) {
        naadiTriggers.push({
          id: `naadi-${trId}-exchange-${signLord}`,
          transitPlanet: trId,
          transitSignName: tp.signName,
          transitDegree: tp.degreeFormatted,
          isRetrograde: tp.isRetrograde,
          linkageType: 'Natal-Transit Exchange',
          natalTargetPlanets: [signLord],
          destinyModifiers: [],
          simultaneousTransits: [],
          tone: 'Productive',
          title: `Natal–Transit Exchange (Parivartana): Tr. ${trId} ↔ Natal ${signLord}`,
          prediction: `Transiting ${trId} occupies ${signLord}'s sign (${tp.signName}) while natal ${signLord} sits in ${trId}'s own sign (${signLordNatal.signName}). Per Naadi Rules 5–7 (pp. 3–4), this exchange blends both planets' significations and delivers sequential developments.`,
          citation: 'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Ch. 2, Rules 5–7)',
        });
      }
    }

    // Forward Push (2nd) if slow planet has no conjunction/trine yet and pushes a major Karaka
    if (
      (trId === 'Jupiter' || trId === 'Saturn') &&
      sameSignTargets.length === 0 &&
      trineTargets.length === 0 &&
      pushTargets.length > 0
    ) {
      const primary = pushTargets[0];
      const interp = interpretNaadiPair(trId, primary.id, 'Forward Push (2nd)', null);
      naadiTriggers.push({
        id: `naadi-${trId}-push-${primary.id}`,
        transitPlanet: trId,
        transitSignName: tp.signName,
        transitDegree: tp.degreeFormatted,
        isRetrograde: tp.isRetrograde,
        linkageType: 'Forward Push (2nd)',
        natalTargetPlanets: pushTargets.map((p) => p.id),
        destinyModifiers: linkedModifiers,
        simultaneousTransits: simultaneousNotes,
        tone: interp.tone,
        title: `Forward Push (2nd Sign): ${interp.title}`,
        prediction: interp.prediction,
        citation: interp.citation,
      });
    }
  }

  // Bhrigu Bindu Transit Activation Check (Strict SAME 3°20' Nakshatra Pada OR matching aspect degree band)
  const bhriguBindu = natalChart.phase4.nadi.bhriguBindu;
  const bbPadaSpan = 10 / 3; // Exact 3°20' Nakshatra Pada span
  const bbDegInSign = normalizeDegrees(bhriguBindu.longitude) % 30;
  const bbPadaIdxInSign = Math.min(8, Math.floor(bbDegInSign / bbPadaSpan));
  const bbPadaStartDeg = bbPadaIdxInSign * bbPadaSpan;
  const bbPadaEndDeg = bbPadaStartDeg + bbPadaSpan;
  const isInBbPada = (lon: number) => {
    const d = normalizeDegrees(lon) % 30;
    return d >= bbPadaStartDeg && (bbPadaIdxInSign === 8 ? d < 30 : d < bbPadaEndDeg);
  };
  const bbCandidates = Array.from(
    new Set<PlanetId>(
      (['Jupiter', 'Saturn', 'Rahu', 'Ketu', 'Sun', mdPlanet, adPlanet, pdPlanet, sdPlanet] as Array<
        PlanetId | null | undefined
      >).filter((p): p is PlanetId => Boolean(p)),
    ),
  );
  const bbHits: string[] = [];
  for (const tid of bbCandidates) {
    const tp = transitById.get(tid);
    if (!tp) continue;
    const aspectsBB =
      tid !== 'Sun' && getParashariAspectedSigns(tid, tp.signIndex).includes(bhriguBindu.signIndex);
    if (tp.signIndex === bhriguBindu.signIndex && isInBbPada(tp.longitude)) {
      bbHits.push(`Transiting ${tid} (${tp.signName} ${tp.degreeFormatted}) occupies Bhrigu Bindu's exact Nakshatra Pada`);
    } else if (aspectsBB && isInBbPada(tp.longitude)) {
      bbHits.push(`Transiting ${tid} (${tp.signName} ${tp.degreeFormatted}) aspects Bhrigu Bindu's exact Nakshatra Pada (H${bhriguBindu.houseFromLagna} ${bhriguBindu.signName})`);
    }
  }
  const bhriguBinduTransitNote =
    bbHits.length > 0
      ? `Bhrigu Bindu (${bhriguBindu.signName} ${bhriguBindu.degreeFormatted}, H${bhriguBindu.houseFromLagna}) is actively triggered on ${transitDate}: ${bbHits.join('; ')} — marking a defining life-event window aligned with House ${bhriguBindu.houseFromLagna} (Bhrigu Nandi Nadi).`
      : `Bhrigu Bindu sits at ${bhriguBindu.signName} ${bhriguBindu.degreeFormatted} (H${bhriguBindu.houseFromLagna}); no slow planet or active Dasha lord occupies its exact Nakshatra Pada or aspects it from the matching 3°20' degree band on ${transitDate}, so standard Dasha–Gochara rules govern the day.`;

  // 7. K.N. Rao Jaimini Chara Dasha & Double Transit Analysis
  const mdNatalSignIdx =
    mdSignIdx !== null ? mdSignIdx : natalById.get(mdPlanet)?.signIndex ?? natalChart.ascendant.signIndex;
  const adNatalSignIdx =
    adSignIdx !== null
      ? adSignIdx
      : adPlanet
        ? natalById.get(adPlanet)?.signIndex ?? null
        : null;
  const pdNatalSignIdx =
    pdSignIdx !== null
      ? pdSignIdx
      : pdPlanet
        ? natalById.get(pdPlanet)?.signIndex ?? null
        : null;
  const sdNatalSignIdx =
    sdSignIdx !== null
      ? sdSignIdx
      : sdPlanet
        ? natalById.get(sdPlanet)?.signIndex ?? null
        : null;

  const mdSignLord = getJaiminiStrongerSignLord(mdNatalSignIdx, natalChart);
  const adSignLord = adNatalSignIdx !== null ? getJaiminiStrongerSignLord(adNatalSignIdx, natalChart) : null;

  const jaiminiAnalysis: DashaJaiminiCharaAnalysis = buildJaiminiDashaAnalysis({
    natalChart,
    natalById,
    isRashiDasha,
    mdPlanet,
    adPlanet,
    mdNatalSignIdx,
    adNatalSignIdx,
    pdNatalSignIdx,
    sdNatalSignIdx,
    mdSignLord,
    adSignLord,
    jupTransit,
    satTransit,
    transitPlanets,
    transitDate,
  });

  const kalachakraAnalysis: DashaKalachakraAnalysis | undefined =
    dashaSystemId === 'kalachakra'
      ? buildKalachakraAnalysis({
          natalChart,
          mdSignIdx: mdNatalSignIdx,
          adSignIdx: adNatalSignIdx,
          transitPlanets,
        })
      : undefined;

  const confirmedDtCount = jaiminiAnalysis.doubleTransitChecks.filter((d) => d.confirmed).length;
  const lagnaIdx = natalChart.ascendant.signIndex;

  // 8. Multi-Point Period Transit Shifts Timeline (Jupiter/Saturn/Rahu/Ketu across [start, end])
  const periodTransitWindows: DashaTransitTimelineWindow[] = periodTransitCheckpoints.map((cp, idx) => {
    const jSignIdx = Math.floor(normalizeDegrees(cp.planets.Jupiter.lon) / 30) % 12;
    const sSignIdx = Math.floor(normalizeDegrees(cp.planets.Saturn.lon) / 30) % 12;
    const rSignIdx = Math.floor(normalizeDegrees(cp.planets.Rahu.lon) / 30) % 12;
    const kSignIdx = Math.floor(normalizeDegrees(cp.planets.Ketu.lon) / 30) % 12;

    const prev = idx > 0 ? periodTransitCheckpoints[idx - 1] : null;
    const shifts: string[] = [];
    if (prev) {
      const prevJ = Math.floor(normalizeDegrees(prev.planets.Jupiter.lon) / 30) % 12;
      const prevS = Math.floor(normalizeDegrees(prev.planets.Saturn.lon) / 30) % 12;
      const prevR = Math.floor(normalizeDegrees(prev.planets.Rahu.lon) / 30) % 12;
      if (prevJ !== jSignIdx) shifts.push(`Jupiter shifts into ${SIGNS[jSignIdx].english}`);
      if (prevS !== sSignIdx) shifts.push(`Saturn shifts into ${SIGNS[sSignIdx].english}`);
      if (prevR !== rSignIdx) shifts.push(`Rahu–Ketu axis shifts to ${SIGNS[rSignIdx].english}/${SIGNS[kSignIdx].english}`);
    }

    const jHouse = getWholeSignHouse(jSignIdx, lagnaIdx);
    const sHouse = getWholeSignHouse(sSignIdx, lagnaIdx);
    const jGood = [1, 2, 5, 7, 9, 10, 11].includes(jHouse);
    const sGood = [3, 6, 10, 11].includes(sHouse);

    const keyShiftNote =
      shifts.length > 0
        ? `${shifts.join('; ')}. Jupiter activates H${jHouse} while Saturn structures H${sHouse}.`
        : `Jupiter in ${SIGNS[jSignIdx].english} (H${jHouse}) & Saturn in ${SIGNS[sSignIdx].english} (H${sHouse}); Rahu–Ketu across ${SIGNS[rSignIdx].english}/${SIGNS[kSignIdx].english}.`;

    const tone: DashaTransitTimelineWindow['tone'] =
      jGood && sGood ? 'Favorable' : jGood || sGood ? 'Productive' : 'Mixed';

    return {
      phaseLabel: cp.phaseLabel,
      dateIso: cp.dateIso,
      dateRange: cp.dateRange,
      jupiterSign: `${SIGNS[jSignIdx].english} (H${jHouse})`,
      saturnSign: `${SIGNS[sSignIdx].english} (H${sHouse})`,
      rahuSign: `${SIGNS[rSignIdx].english} (H${getWholeSignHouse(rSignIdx, lagnaIdx)})`,
      ketuSign: `${SIGNS[kSignIdx].english} (H${getWholeSignHouse(kSignIdx, lagnaIdx)})`,
      keyShiftNote,
      tone,
    };
  });

  // 8b. BPHS Vol 1 & Vol 2 (G.C. Sharma) Classical Dasha, Functional Lordship, Avastha & Ashtakavarga Synthesis
  const bphsAnalysis = buildBphsDashaAnalysis({
    natalChart,
    level,
    mdPlanet,
    adPlanet,
    pdPlanet,
    sdPlanet,
    transitOverlays,
    transitPlanets,
    transitDate,
  });

  // 8c. R.G. Rao Bhrigu Nandi Nadi (BNN) Transit Rounds (12-yr Jupiter & 30-yr Saturn) + Natal Structure
  const resolvedBirthDateIso = birthDateIso ?? natalChart.timezone.localIso.slice(0, 10);
  const bnnAnalysis = buildBnnDashaPeriodAnalysis({
    natalPlanets: natalChart.planets,
    transitPlanets,
    birthDateIso: resolvedBirthDateIso,
    transitDateIso: transitDate,
    existingStructure: natalChart.phase4.nadi.bnnStructural,
  });

  // 8d. Tara Chakra (Navatara), 22nd Drekkana (Khara), 64th Navamsha & 73rd Navamsha Evaluation
  // Checks ALL active MD, AD, PD & SD lords both on live transitDate AND across [startDateIso, endDateIso]
  const sensitivePointsEval = evaluateDashaAndTransitSensitivity({
    sp: natalSensitivePoints,
    mdPlanet,
    adPlanet,
    pdPlanet,
    sdPlanet,
    natalPlanets: natalChart.planets,
    ashtakavarga: natalChart.phase2.ashtakavarga,
    transitPlanets: transitPlanets.map((tp) => ({
      id: tp.id,
      longitude: tp.longitude,
      isRetrograde: tp.isRetrograde,
    })),
    transitDateIso: transitDate,
    periodStartIso: startDateIso,
    periodEndIso: endDateIso,
    periodTrajectories: dashaLordTrajectories,
  });

  // 8e. Special Lagna Transit Amplifier (Hora, Ghatika, Indu, Varnada Lagna — MD & AD lords)
  const specialLagnaTransitEval = evaluateSpecialLagnaDashaTransits({
    natalChart,
    mdPlanet,
    adPlanet,
    transitPlanets,
    dashaLordTrajectories,
    bphsAnalysis,
    kpStellarRows,
    natalSensitivePoints,
    sensitivePointsEval,
    transitDate,
  });

  // 9. Overall Score, Verdict, Synergy & Executive Summary
  const highDomains = kpHouseGroups.filter(
    (g) => g.overallStatus === 'High Probability (Promised + Activated)',
  );
  const activeDomains = kpHouseGroups.filter((g) => g.overallStatus === 'Active (Moderate)');
  const cautionDomains = kpHouseGroups.filter((g) => g.overallStatus === 'Watchful / Caution');

  const favorableNaadi = naadiTriggers.filter(
    (t) => t.tone === 'Favorable' || t.tone === 'Productive',
  ).length;
  const cautionNaadi = naadiTriggers.filter((t) => t.tone === 'Caution').length;

  const favGochara = transitPlanets.filter(
    (tp) => ['Jupiter', 'Saturn', 'Sun', 'Venus', 'Mercury'].includes(tp.id) && tp.gocharaVerdict === 'Favorable',
  ).length;

  const rawScore =
    50 +
    highDomains.length * 8 +
    activeDomains.length * 3 -
    cautionDomains.length * 6 +
    favorableNaadi * 3 -
    cautionNaadi * 5 +
    confirmedDtCount * 4 +
    favGochara * 2 +
    bphsAnalysis.bphsScoreDelta +
    sensitivePointsEval.scoreDelta +
    specialLagnaTransitEval.scoreDelta;
  const overallScore = Math.max(12, Math.min(95, Math.round(rawScore)));

  const overallVerdict: DashaPeriodPredictionResult['overallVerdict'] =
    overallScore >= 72
      ? 'Favorable'
      : overallScore >= 58
        ? 'Moderately Favorable'
        : overallScore >= 42
          ? 'Mixed'
          : 'Challenging';

  const topDomainNames = (highDomains.length > 0 ? highDomains : activeDomains)
    .slice(0, 2)
    .map((d) => d.domain.split(',')[0]);
  const primaryActiveSensitiveHit = sensitivePointsEval.dashaLordActiveHits[0] ?? null;
  const headline = primaryActiveSensitiveHit
    ? `${periodLabel} (${dashaSystemName}): ${overallVerdict} — ${primaryActiveSensitiveHit.dashaRole} Lord ${primaryActiveSensitiveHit.planet} Transiting ${primaryActiveSensitiveHit.zoneName} (${primaryActiveSensitiveHit.referenceBasis})`
    : topDomainNames.length > 0
      ? `${periodLabel} (${dashaSystemName}): ${overallVerdict} window led by ${topDomainNames.join(' & ')}`
      : `${periodLabel} (${dashaSystemName}): ${overallVerdict} period focused on consolidation and steady discipline`;

  // Golden Dasha-Transit Synergy Note (BPHS Vol 2, KP Reader III p. 10, Naadi Transit Secrets Ch. 3 & R.G. Rao BNN)
  const mdNatalDignity = natalById.get(mdPlanet)?.dignity ?? 'Neutral';
  const mdBphs = bphsAnalysis.lordProfiles[0];
  const shortText = (s: string) => s.replace(/\s*\([^)]*\)/g, '').trim();
  const transitAgreeCount = kpHouseGroups.filter(
    (g) => g.transitConfirmation === 'Confirmed & Active',
  ).length;
  const sensitiveSynergySuffix =
    sensitivePointsEval.dashaLordActiveHits.length > 0
      ? ` CRITICAL TRANSIT OVERLAY: ${sensitivePointsEval.dashaLordActiveHits
          .map((h) => `${h.dashaRole} lord ${h.planet} inside ${h.zoneName} (${h.referenceBasis})`)
          .join('; ')}.`
      : sensitivePointsEval.periodTransitHitWindows.length > 0
        ? ` Period Sensitive Transit Scan: ${sensitivePointsEval.periodTransitHitWindows.length} direct 22nd/64th/73rd crossing(s) by active ${sdPlanet ? 'MD/AD/PD/SD' : 'MD/AD/PD'} lords detected inside ${startDateIso} → ${endDateIso}.`
        : '';
  const specialLagnaSuffix = specialLagnaTransitEval.concisePointer
    ? ` ${specialLagnaTransitEval.concisePointer}`
    : '';
  const dashaTransitSynergyNote = `Multi-Book Dasha–Transit Agreement (BPHS Vol. 1–2, KP Reader III, Naadi Transit Secrets & R.G. Rao BNN): ${mdPlanet} (${mdBphs.functionalNature} for ${bphsAnalysis.lagnaSignName} Lagna, ${mdNatalDignity}, ${shortText(mdBphs.baladi)} Avastha, ${sensitivePointsEval.mdTaraName} Tara) sets the period capacity. On ${transitDate}, ${transitAgreeCount} KP life-domain(s) show Gochara star-sub confirmation, ${naadiTriggers.length} Naadi linkage(s) are active (${shortText(bnnAnalysis.jupiterRound.roundLabel)} & ${shortText(bnnAnalysis.saturnRound.roundLabel)}), and K.N. Rao Double Transit confirms ${confirmedDtCount} key house(s).${sensitiveSynergySuffix}${specialLagnaSuffix}`;

  const topExtendedSignals = (sensitivePointsEval.specialPointSignals ?? []).slice(0, 2);
  const cleanApplicabilityNote = applicabilityNote.replace(/\.+$/, '');
  const executiveSummary: string[] = [
    ...(sensitivePointsEval.bluntVerdictBanner ? [sensitivePointsEval.bluntVerdictBanner] : []),
    ...sensitivePointsEval.dashaLordActiveHits
      .slice(0, 2)
      .map((h) => `${h.headline}: ${h.bluntPrediction}`),
    ...(topExtendedSignals.length > 0
      ? [
          `Special Degrees, Lunar Switches & Sphutas: ${topExtendedSignals
            .map((s) => `${s.headline} (${s.label})`)
            .join('; ')}.`,
        ]
      : []),
    !isApplicable
      ? `Applicability Caution: ${dashaSystemName} is marked "${applicabilityStatus}" for this chart (${cleanApplicabilityNote}). Treat these results strictly as comparative research alongside an Applicable/Universal system like Vimshottari or Chara Dasha.`
      : `${dashaSystemName} is ${applicabilityStatus} for this nativity (${cleanApplicabilityNote}).`,
    `Parashari Classical Lens (BPHS Vol. 1 & 2, G.C. Sharma): ${bphsAnalysis.summary}`,
    ...(sensitivePointsEval.dashaLordActiveHits.length === 0 ? [sensitivePointsEval.summary] : []),
    highDomains.length > 0
      ? `Strongest KP Promises & Timing: ${highDomains.slice(0, 3).map((d) => `${d.domain} (H${d.formulaHouses.join(',')})`).join('; ')}.`
      : `Moderate KP Activation: ${activeDomains.slice(0, 3).map((d) => d.domain).join('; ') || 'Steady maintenance across primary life domains'}.`,
    naadiTriggers.length > 0
      ? `Bhrigu Nandi Nadi & Naadi Transit Secrets (${transitDate}): ${naadiTriggers[0].title} — ${bnnAnalysis.summary}`
      : `Bhrigu Nandi Nadi Transit Rounds (${transitDate}): ${bnnAnalysis.summary}`,
    cautionDomains.length > 0
      ? `Hard Risk Domains: ${cautionDomains.slice(0, 2).map((d) => d.domain).join(' and ')} show active resistance — tighten contracts, protect health, and cut avoidable exposure.`
      : sensitivePointsEval.dashaLordActiveHits.some(
            (h) => h.zoneId === 'drekkana_22' || h.zoneId === 'navamsha_64',
          )
        ? `Do Not Be Fooled by Quiet KP Scores: Even where KP domains look calm, an active Dasha lord inside the 22nd Drekkana or 64th Navamsha still brings abrupt health, financial, or domestic hits.`
        : `Balanced Pacing: No severe multi-factor friction clusters appear on ${transitDate}; steady execution yields reliable progress.`,
  ];

  // 10. Classical Deity, Mantra & Ethical Remedies (Free / Low-Cost First)
  const primaryIshta = derivePrimaryIshtaDevata(natalChart.phase3.jaimini);
  const activePeriodPlanet: PlanetId = sdPlanet ?? pdPlanet ?? adPlanet ?? mdPlanet;
  const activeProfile = PLANET_DEITY_PROFILES[activePeriodPlanet];

  // Choose protective/shanti planet if a challenging transit or MD/AD lord needs balancing
  const shantiPlanet: PlanetId =
    cautionNaadi > 0
      ? (naadiTriggers.find((t) => t.tone === 'Caution')?.transitPlanet ?? mdPlanet)
      : mdPlanet !== activePeriodPlanet
        ? mdPlanet
        : 'Saturn';
  const shantiProfile = PLANET_DEITY_PROFILES[shantiPlanet];

  const deityAndMantras: DeityMantraRecommendation[] = [
    primaryIshta,
    {
      role: 'System Adhi-Devata',
      deity: activeProfile.adhiDevata,
      planetBasis: activePeriodPlanet,
      derivationRule: `Governs the active ${level === 'sukshma' ? 'Sukshma Dasha' : level === 'pratyantar' ? 'Pratyantardasha' : level === 'antar' ? 'Antardasha' : 'Mahadasha'} lord (${activePeriodPlanet}) in ${dashaSystemName}.`,
      mantraDevanagari: activeProfile.mantraDevanagari,
      mantraTransliteration: activeProfile.mantraTransliteration,
      meaning: activeProfile.meaning,
      practiceProtocol: `Chant 11, 27, or 108 times calmly on ${activeProfile.vrataDay}, or daily at dawn before beginning key work.`,
      citation: activeProfile.citation,
    },
    ...(shantiPlanet !== activePeriodPlanet
      ? [
          {
            role: 'Protective / Shanti Deity' as const,
            deity: shantiProfile.ishtaForm,
            planetBasis: shantiPlanet,
            derivationRule:
              cautionNaadi > 0
                ? `Harmonizes the active ${shantiPlanet} Naadi transit pressure observed on ${transitDate}.`
                : `Anchors the overarching Mahadasha lord (${shantiPlanet}) throughout ${startDateIso} to ${endDateIso}.`,
            mantraDevanagari: shantiProfile.mantraDevanagari,
            mantraTransliteration: shantiProfile.mantraTransliteration,
            meaning: shantiProfile.meaning,
            practiceProtocol: `Observe quiet devotion or simple lamp lighting on ${shantiProfile.vrataDay}.`,
            citation: shantiProfile.citation,
          },
        ]
      : []),
  ];

  const remedies: EthicalRemedyItem[] = [
    {
      category: 'Mantra & Prayer',
      costTier: 'Free',
      title: `Daily ${activePeriodPlanet} Period Mantra & Gratitude`,
      action: `Recite "${activeProfile.mantraTransliteration}" (${activeProfile.mantraDevanagari}) 11 or 27 times quietly each morning, pairing prayer with clear daily intention.`,
      targetBasis: `Active ${level} lord ${activePeriodPlanet} (${periodLabel})`,
      traditionalBasis: 'Sound resonance and Sattvic focus align the mind with the running Dasha planet.',
      citation: activeProfile.citation,
    },
    {
      category: 'Behavioral / Seva',
      costTier: 'Free',
      title: `Constructive ${activePeriodPlanet} Alignment Practice`,
      action: activeProfile.behavioralSeva,
      targetBasis: `Karaka harmony for ${activePeriodPlanet}`,
      traditionalBasis: 'Classical Jyotish & Bhrigu Nandi Nadi emphasize righteous conduct (Achara) as the highest Upaya.',
      citation: 'BPHS Ch. 84 & Bhrigu Nandi Nadi',
    },
    {
      category: 'Charity (Dana)',
      costTier: 'Low Cost',
      title: `${activePeriodPlanet} Weekday Dana (Simple Service)`,
      action: activeProfile.danaAction,
      targetBasis: `Supports ${activePeriodPlanet} and relieves transit friction`,
      traditionalBasis: 'Selfless modest charity on the planet’s weekday softens material attachment and stress.',
      citation: 'BPHS Ch. 84 (Graha Shanti Dana)',
    },
    {
      category: 'Traditional Upaya',
      costTier: 'Free',
      title: `Transit Grounding for ${shantiPlanet}`,
      action: shantiProfile.lalKitabUpaya,
      targetBasis: `Harmonizes ${shantiPlanet} transit / Mahadasha backdrop`,
      traditionalBasis: 'Simple household and ethical habits require zero expensive rituals or gemstones.',
      citation: shantiProfile.citation,
    },
  ];

  if (kalachakraAnalysis) {
    for (const note of kalachakraAnalysis.keyInsights) {
      executiveSummary.push(note);
    }
  }

  const citations = [
    'Brihat Parasara Hora Sastra — Girish Chand Sharma Vol. 1 (Ch. 34 Functional Lordships/Yogakarakas, Ch. 35–42 Yogas & Ch. 45 Planetary Avasthas)',
    'Brihat Parasara Hora Sastra — Girish Chand Sharma Vol. 2 (Ch. 47–60 Mahadasha/Antardasha Phala, Paka/Bhoga & Ch. 66–72 Ashtakavarga Transit Bindus & Kakshya)',
    'R.G. Rao — Bhrigu Nandi Nadi (Karakatwa Neighborhoods 12–1–2–7 & 1–5–9, Parivartana, Degree-Order Chains, 12-Yr Jupiter & 30-Yr Saturn Transit Rounds)',
    'Satyanarayana Naik — Naadi Astrology: Transit Secrets (Slow/Fast Linkages, Retrograde Rear-Sign, Parivartana, Simultaneous Transits & Dasha Synergy)',
    'Prof. K.S. Krishnamurti — KP Reader III: Predictive Stellar Astrology (3-Tier Stellar Significators, Dual-Lordship, Swa-Bhukti & Gochara Agreement)',
    'KP Astrology House Groupings & Formulas + House Groups 1 (Life-Domain House Formulas)',
    'K.N. Rao — Predicting Through Jaimini Chara Dasha (Chara Karakas, Rashi Drishti, Arudha Padas & Jupiter–Saturn Double Transit)',
    'Classical Navatara (Tara Chakra), 22nd Drekkana (Khara), 55th/64th/73rd/88th/108th Navamshas, Fixed Zodiacal Degrees (Pushkara, Mrityu Bhaga, Gandanta, Vargottama), Special Nakshatras, Bhrigu Bindu, Yogi/Avayogi Sphutas & Special Drekkanas (Sarpa, Ayudha, Nigada, Pakshi)',
    'BPHS Ch. 5 & Uttara Kalamrita Ch. 4 (Special Lagna Transit Amplification: Hora, Ghatika, Indu & Varnada Lagna)',
    ...(kalachakraAnalysis
      ? ['BPHS Ch. 46 (Kalachakra Dasha: Savya/Apasavya, Deha/Jeeva, Manduka/Markati/Simhavalokana Gatis)']
      : []),
  ];

  return {
    dashaSystemId,
    dashaSystemName,
    dashaCategory,
    isApplicable,
    applicabilityStatus,
    applicabilityNote,
    level,
    periodLabel,
    mdLabel,
    adLabel,
    pdLabel,
    sdLabel,
    startDateIso,
    endDateIso,
    transitDate,
    transitTime,
    ayanamsaName,
    timezoneLabel,
    overallVerdict,
    overallScore,
    headline,
    executiveSummary,
    dashaTransitSynergyNote,
    swaBhuktiNote,
    dualLordshipNote,
    bphsAnalysis,
    bnnAnalysis,
    kpStellarRows,
    kpHouseGroups,
    kpRulingPlanets,
    kpAdvancedContext,
    kpCilMatrix,
    kpAyanamsaVariant: kpAyanamsaVariant ?? 'kp_old',
    kpAyanamsaLabel: kpAyanamsaLabel ?? 'KP Old (Krishnamurti Original)',
    naadiTriggers,
    bhriguBinduTransitNote,
    jaiminiAnalysis,
    ...(kalachakraAnalysis ? { kalachakraAnalysis } : {}),
    sensitivePointsEval,
    specialLagnaTransitEval,
    transitPlanets,
    periodTransitWindows,
    deityAndMantras,
    remedies,
    citations,
    ethicsNote: ETHICS_NOTE,
  };
}
