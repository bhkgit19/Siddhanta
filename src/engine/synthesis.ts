import type {
  CalculationResult,
  DashaPeriod,
  DeityMantraRecommendation,
  GemstoneSafetyAssessment,
  KpRulingPlanetsResult,
  PlanetId,
  PlanetPosition,
  RankedRemedyEntry,
  SevenPlanetId,
  SynthesisDomainId,
  SynthesisHorizonCheckpoint,
  SynthesisRemediesPlan,
  SynthesisResult,
  SynthesisTechniqueAssessment,
  SynthesisVerdict,
  TajikaVarshaphalaResult,
  TechniqueStance,
  TransitPlanetOverlay,
  VargaId,
} from '../shared/types.ts';
import { getWholeSignHouse, SIGNS } from './parashari.ts';
import { resolveKpLords } from './kp.ts';
import { buildCanonicalKpPlanetMap } from './kpPredictiveRules.ts';
import { getJaiminiRashiAspectTargets } from './jaimini.ts';
import { buildBphsDashaAnalysis, classifyBphsFunctionalNature } from './bphsDashaRules.ts';
import { buildBnnDashaPeriodAnalysis, computeBnnNatalStructure } from './bnnRules.ts';
import { derivePrimaryIshtaDevata, PLANET_DEITY_PROFILES } from './phase4Narratives.ts';
import { computeSubPratyantardashas, extractPlanetFromDashaLord } from './dashaPredictions.ts';
import {
  evaluateDashaAndTransitSensitivity,
  getTransitSensitiveZoneLabels,
  resolveSensitivePointsFromCalc,
} from './sensitivePoints.ts';

// ============================================================================
// PHASE 5: DETERMINISTIC MULTI-BOOK SYNTHESIS & ETHICAL REMEDIES ENGINE
//
// Strictly 100% deterministic mathematics over Swiss Ephemeris outputs.
// Zero LLM calls, zero fabricated certainty, explicit "Mixed" & "Cannot be
// judged" verdicts, and Free / Low-Cost remedies strictly ranked first.
//
// Grounded in the 7 uploaded classical & modern reference texts:
//   1. Brihat Parasara Hora Sastra (G.C. Sharma, Vol. 1 & Vol. 2)
//   2. KP Reader III — Prof. K.S. Krishnamurti
//   3. KP Astrology House Groupings (Formulas) & House Groups 1
//   4. Bhrigu Nandi Nadi — R.G. Rao
//   5. Naadi Astrology: Transit Secrets — Satyanarayana Naik
//   6. Predicting Through Jaimini Chara Dasha — K.N. Rao
//   7. Tajika Nilakanthi (Varshaphala) & Jaimini Upadesha Sutras
// ============================================================================

export interface SynthesisDomainSpec {
  id: SynthesisDomainId;
  label: string;
  shortLabel: string;
  defaultQuestion: string;
  keywords: string[];
  primaryHouse: number;
  bphsKeyHouses: number[];
  domainVarga: VargaId;
  kpPrimaryCusp: number;
  kpFormulaHouses: number[];
  kpNegationHouses: number[];
  jaiminiKarakas: Array<'AK' | 'AmK' | 'BK' | 'MK' | 'PiK' | 'PK' | 'GK' | 'DK'>;
  jaiminiArudhas: string[];
  bnnKarakas: PlanetId[];
  tajikaDomainId: 'career' | 'wealth' | 'relationships' | 'health' | 'learning' | 'home';
  requiresPreciseLagna: boolean;
}

export const SYNTHESIS_DOMAINS: SynthesisDomainSpec[] = [
  {
    id: 'career_promotion',
    label: 'Career Rise, Promotion & Professional Authority',
    shortLabel: 'Career & Promotion',
    defaultQuestion: 'Are the next 12 months favorable for career advancement, promotion, or new authority?',
    keywords: [
      'career',
      'promotion',
      'job',
      'work',
      'profession',
      'authority',
      'boss',
      'office',
      'interview',
      'appraisal',
      'salary hike',
      'leadership',
      'position',
    ],
    primaryHouse: 10,
    bphsKeyHouses: [10, 6, 11, 2],
    domainVarga: 'D10',
    kpPrimaryCusp: 10,
    kpFormulaHouses: [2, 6, 10, 11],
    kpNegationHouses: [1, 5, 9],
    jaiminiKarakas: ['AmK', 'AK'],
    jaiminiArudhas: ['A10', 'AL', 'A11'],
    bnnKarakas: ['Saturn', 'Jupiter', 'Sun'],
    tajikaDomainId: 'career',
    requiresPreciseLagna: true,
  },
  {
    id: 'job_change',
    label: 'Job Change, Transfer & Role Restructuring',
    shortLabel: 'Job Change / Transfer',
    defaultQuestion: 'Will I experience a job change, transfer, or professional transition in the coming period?',
    keywords: [
      'job change',
      'switch job',
      'transfer',
      'resign',
      'new job',
      'relocate for work',
      'department',
      'restructuring',
      'career shift',
    ],
    primaryHouse: 10,
    bphsKeyHouses: [10, 3, 12],
    domainVarga: 'D10',
    kpPrimaryCusp: 10,
    kpFormulaHouses: [3, 10, 12],
    kpNegationHouses: [4, 11],
    jaiminiKarakas: ['AmK', 'BK'],
    jaiminiArudhas: ['A10', 'AL'],
    bnnKarakas: ['Saturn', 'Rahu', 'Moon'],
    tajikaDomainId: 'career',
    requiresPreciseLagna: true,
  },
  {
    id: 'business_ventures',
    label: 'Independent Business, Enterprise & Partnerships',
    shortLabel: 'Business & Ventures',
    defaultQuestion: 'Is the upcoming period supportive for starting or expanding an independent business venture?',
    keywords: [
      'business',
      'startup',
      'venture',
      'entrepreneur',
      'company',
      'client',
      'contract',
      'commerce',
      'trade',
      'partnership',
      'self-employed',
    ],
    primaryHouse: 7,
    bphsKeyHouses: [7, 10, 11, 2],
    domainVarga: 'D10',
    kpPrimaryCusp: 7,
    kpFormulaHouses: [2, 7, 10, 11],
    kpNegationHouses: [6, 8, 12],
    jaiminiKarakas: ['AmK', 'DK'],
    jaiminiArudhas: ['A7', 'A10', 'A11'],
    bnnKarakas: ['Mercury', 'Saturn', 'Venus'],
    tajikaDomainId: 'career',
    requiresPreciseLagna: true,
  },
  {
    id: 'wealth_finance',
    label: 'Wealth, Savings & Financial Gains',
    shortLabel: 'Wealth & Finance',
    defaultQuestion: 'How do dashas and transits support income growth, savings, and financial stability?',
    keywords: [
      'wealth',
      'money',
      'finance',
      'financial',
      'income',
      'savings',
      'profit',
      'investment',
      'debt',
      'loan',
      'rich',
      'prosperity',
    ],
    primaryHouse: 2,
    bphsKeyHouses: [2, 11, 5, 9],
    domainVarga: 'D2',
    kpPrimaryCusp: 2,
    kpFormulaHouses: [2, 6, 11],
    kpNegationHouses: [5, 8, 12],
    jaiminiKarakas: ['AmK', 'AK'],
    jaiminiArudhas: ['A2', 'A11', 'AL'],
    bnnKarakas: ['Venus', 'Jupiter', 'Mercury'],
    tajikaDomainId: 'wealth',
    requiresPreciseLagna: true,
  },
  {
    id: 'marriage_partnership',
    label: 'Marriage, Commitment & Relationship Harmony',
    shortLabel: 'Marriage & Relationships',
    defaultQuestion: 'Is marriage or deepening relationship commitment supported during this forecast horizon?',
    keywords: [
      'marriage',
      'marry',
      'wedding',
      'spouse',
      'wife',
      'husband',
      'relationship',
      'love',
      'partner',
      'engagement',
      'romance',
      'family life',
    ],
    primaryHouse: 7,
    bphsKeyHouses: [7, 2, 11],
    domainVarga: 'D9',
    kpPrimaryCusp: 7,
    kpFormulaHouses: [2, 7, 11],
    kpNegationHouses: [1, 6, 10],
    jaiminiKarakas: ['DK', 'AK'],
    jaiminiArudhas: ['UL', 'A7', 'AL'],
    bnnKarakas: ['Venus', 'Mars', 'Jupiter'],
    tajikaDomainId: 'relationships',
    requiresPreciseLagna: true,
  },
  {
    id: 'education_exams',
    label: 'Higher Education, Exams & Competitive Success',
    shortLabel: 'Education & Exams',
    defaultQuestion: 'Are dashas and transits favorable for higher studies, certifications, or competitive exams?',
    keywords: [
      'education',
      'study',
      'studies',
      'exam',
      'degree',
      'college',
      'university',
      'scholarship',
      'certification',
      'phd',
      'masters',
      'admission',
      'learning',
    ],
    primaryHouse: 4,
    bphsKeyHouses: [4, 5, 9, 11],
    domainVarga: 'D24',
    kpPrimaryCusp: 4,
    kpFormulaHouses: [4, 9, 11],
    kpNegationHouses: [3, 8, 12],
    jaiminiKarakas: ['PK', 'BK'],
    jaiminiArudhas: ['A4', 'A5', 'A9'],
    bnnKarakas: ['Mercury', 'Jupiter'],
    tajikaDomainId: 'learning',
    requiresPreciseLagna: true,
  },
  {
    id: 'property_home',
    label: 'Property, Home Purchase & Vehicles',
    shortLabel: 'Property & Home',
    defaultQuestion: 'Is this a supportive period for buying property, real estate, a home, or a vehicle?',
    keywords: [
      'property',
      'house',
      'home',
      'real estate',
      'land',
      'flat',
      'apartment',
      'vehicle',
      'car',
      'mortgage',
      'buy home',
      'renovation',
    ],
    primaryHouse: 4,
    bphsKeyHouses: [4, 11, 12, 2],
    domainVarga: 'D4',
    kpPrimaryCusp: 4,
    kpFormulaHouses: [4, 11, 12],
    kpNegationHouses: [3, 5, 8],
    jaiminiKarakas: ['MK', 'AK'],
    jaiminiArudhas: ['A4', 'AL'],
    bnnKarakas: ['Mars', 'Venus', 'Moon'],
    tajikaDomainId: 'home',
    requiresPreciseLagna: true,
  },
  {
    id: 'foreign_travel',
    label: 'Foreign Travel, Relocation & Overseas Settlement',
    shortLabel: 'Foreign Travel & Relocation',
    defaultQuestion: 'Are foreign travel, overseas work, visa approvals, or relocation indicated in this period?',
    keywords: [
      'foreign',
      'abroad',
      'overseas',
      'visa',
      'immigration',
      'relocate',
      'relocation',
      'travel',
      'international',
      'settle abroad',
      'migration',
    ],
    primaryHouse: 12,
    bphsKeyHouses: [9, 12, 3],
    domainVarga: 'D9',
    kpPrimaryCusp: 12,
    kpFormulaHouses: [3, 9, 12],
    kpNegationHouses: [2, 4, 11],
    jaiminiKarakas: ['BK', 'AK'],
    jaiminiArudhas: ['A9', 'A12', 'AL'],
    bnnKarakas: ['Rahu', 'Moon', 'Jupiter'],
    tajikaDomainId: 'home',
    requiresPreciseLagna: true,
  },
  {
    id: 'children_progeny',
    label: 'Children, Progeny & Creative Fulfillment',
    shortLabel: 'Children & Creativity',
    defaultQuestion: 'How do classical systems evaluate progeny, parenting milestones, or major creative works?',
    keywords: [
      'child',
      'children',
      'baby',
      'progeny',
      'pregnancy',
      'conceive',
      'son',
      'daughter',
      'parenting',
      'creative',
    ],
    primaryHouse: 5,
    bphsKeyHouses: [5, 2, 11, 9],
    domainVarga: 'D7',
    kpPrimaryCusp: 5,
    kpFormulaHouses: [2, 5, 11],
    kpNegationHouses: [1, 4, 10],
    jaiminiKarakas: ['PK', 'AK'],
    jaiminiArudhas: ['A5', 'AL'],
    bnnKarakas: ['Jupiter', 'Ketu', 'Sun'],
    tajikaDomainId: 'relationships',
    requiresPreciseLagna: true,
  },
  {
    id: 'health_wellbeing',
    label: 'Vitality, Preventive Wellbeing & Stress Recovery',
    shortLabel: 'Vitality & Wellbeing',
    defaultQuestion: 'What periods call for extra rest, preventive health routines, and stress management?',
    keywords: [
      'health',
      'vitality',
      'energy',
      'stress',
      'recovery',
      'wellbeing',
      'wellness',
      'fitness',
      'rest',
      'sleep',
      'stamina',
      'burnout',
    ],
    primaryHouse: 1,
    bphsKeyHouses: [1, 5, 9, 11],
    domainVarga: 'D1',
    kpPrimaryCusp: 1,
    kpFormulaHouses: [1, 5, 11],
    kpNegationHouses: [6, 8, 12],
    jaiminiKarakas: ['AK', 'GK'],
    jaiminiArudhas: ['AL', 'A6', 'A8'],
    bnnKarakas: ['Sun', 'Jupiter', 'Saturn'],
    tajikaDomainId: 'health',
    requiresPreciseLagna: true,
  },
];

const PROHIBITED_QUERY_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(die|death|longevity|lifespan|when will .* die|maraka death|widow|widower|suicide|kill|murder|fatal accident)\b/i,
    reason:
      'Classical Jyotish ethics (Satyanarayana Naik, Naadi Transit Secrets p. 10; BPHS ethical tradition) strictly prohibit predicting death, lifespan limits, widowhood, or fatalistic harm. For vitality and preventive rest windows, select the Vitality & Wellbeing domain instead.',
  },
  {
    pattern: /\b(lottery|jackpot|casino|betting|gamble|stock tip|exact stock price|crypto price|winning number)\b/i,
    reason:
      'Astrology cannot deterministically predict lottery numbers, gambling outcomes, or exact market prices. For long-term financial discipline and cashflow windows, select the Wealth & Finance domain.',
  },
  {
    pattern: /\b(black magic|curse|hex|vashikaran|tantra attack|evil eye)\b/i,
    reason:
      'Siddhanta follows strictly verifiable, non-fear-based Jyotish principles and does not diagnose curses, hexes, or supernatural attacks.',
  },
  {
    pattern: /\b(diagnose|cancer|tumor|prescribe medicine|stop medication|cure disease)\b/i,
    reason:
      'Astrology never substitutes for licensed medical diagnosis or treatment. Consult a qualified physician for medical conditions; Siddhanta only evaluates general stress-pacing and rest windows.',
  },
];

export function routeSynthesisQuestion(
  questionText?: string,
  explicitDomainId?: SynthesisDomainId,
): {
  domainSpec: SynthesisDomainSpec | null;
  questionText: string;
  routingConfidence: SynthesisResult['routingConfidence'];
  blockedReason: string | null;
} {
  const cleanText = (questionText ?? '').trim();

  // Hard ethical guardrail runs EVEN if a domain pill was also selected
  if (cleanText.length > 0) {
    for (const rule of PROHIBITED_QUERY_RULES) {
      if (rule.pattern.test(cleanText)) {
        return {
          domainSpec: null,
          questionText: cleanText,
          routingConfidence: 'Blocked / Unjudgeable',
          blockedReason: rule.reason,
        };
      }
    }
  }

  if (explicitDomainId) {
    const found = SYNTHESIS_DOMAINS.find((d) => d.id === explicitDomainId) ?? null;
    if (found) {
      return {
        domainSpec: found,
        questionText: cleanText || found.defaultQuestion,
        routingConfidence: 'Explicit Selection',
        blockedReason: null,
      };
    }
  }

  if (!cleanText) {
    const def = SYNTHESIS_DOMAINS[0];
    return {
      domainSpec: def,
      questionText: def.defaultQuestion,
      routingConfidence: 'Explicit Selection',
      blockedReason: null,
    };
  }

  const lower = cleanText.toLowerCase();
  let bestSpec: SynthesisDomainSpec | null = null;
  let bestScore = 0;

  for (const spec of SYNTHESIS_DOMAINS) {
    let score = 0;
    for (const kw of spec.keywords) {
      if (lower.includes(kw)) {
        // Multi-word keywords carry higher specificity
        score += kw.includes(' ') ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestSpec = spec;
    }
  }

  if (!bestSpec || bestScore === 0) {
    return {
      domainSpec: null,
      questionText: cleanText,
      routingConfidence: 'Blocked / Unjudgeable',
      blockedReason:
        'This question could not be mapped reliably to a classical Jyotish house-and-karaka domain. Choose one of the 10 structured domains (Career, Job Change, Business, Wealth, Marriage, Education, Property, Foreign Travel, Children, or Vitality) or phrase your question around a clear life area.',
    };
  }

  return {
    domainSpec: bestSpec,
    questionText: cleanText,
    routingConfidence: 'Matched from Question',
    blockedReason: null,
  };
}

// ============================================================================
// ACTIVE DASHA LOOKUP FOR ANY TARGET DATE (VIMSHOTTARI, CHARA, YOGINI)
// ============================================================================

export function findPeriodAtDate(periods: DashaPeriod[], dateIso: string): DashaPeriod | null {
  if (!periods || periods.length === 0) return null;
  for (const p of periods) {
    if (dateIso >= p.startDateIso && dateIso < p.endDateIso) {
      return p;
    }
  }
  if (dateIso < periods[0].startDateIso) return periods[0];
  return periods[periods.length - 1];
}

export function resolveActiveDashasAtDate(chart: CalculationResult, dateIso: string): {
  vimMd: DashaPeriod | null;
  vimAd: DashaPeriod | null;
  vimPd: DashaPeriod | null;
  vimLabel: string;
  charaMd: DashaPeriod | null;
  charaAd: DashaPeriod | null;
  charaLabel: string;
  yoginiLabel: string;
  applicableConditionals: string[];
} {
  const vimSystem = chart.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari');
  const vimMds = chart.vimshottari.mahadashas;
  const vimMd = findPeriodAtDate(vimMds, dateIso);
  const vimAd = vimMd?.children ? findPeriodAtDate(vimMd.children, dateIso) : null;
  let vimPd: DashaPeriod | null = null;
  if (vimMd && vimAd) {
    const pds =
      vimAd.children && vimAd.children.length > 0
        ? vimAd.children
        : vimSystem
          ? computeSubPratyantardashas(vimSystem, vimMd, vimAd)
          : [];
    vimPd = findPeriodAtDate(pds, dateIso);
  }
  const vimLabel = [vimMd?.lord, vimAd?.lord, vimPd?.lord].filter(Boolean).join(' → ') || 'N/A';

  const charaMds = chart.phase2.multiDasha.chara.mahadashas;
  const charaMd = findPeriodAtDate(charaMds, dateIso);
  const charaAd = charaMd?.children ? findPeriodAtDate(charaMd.children, dateIso) : null;
  const charaLabel = [charaMd?.lord, charaAd?.lord].filter(Boolean).join(' → ') || 'N/A';

  const yoginiMds = chart.phase2.multiDasha.yogini.mahadashas;
  const yoginiMd = findPeriodAtDate(yoginiMds, dateIso);
  const yoginiAd = yoginiMd?.children ? findPeriodAtDate(yoginiMd.children, dateIso) : null;
  const formatYogini = (p: { lord: string; subLabel?: string } | null | undefined) => {
    if (!p) return null;
    if (!p.subLabel || p.lord.includes(p.subLabel)) return p.lord;
    return `${p.lord} (${p.subLabel})`;
  };
  const yoginiLabel =
    [formatYogini(yoginiMd), formatYogini(yoginiAd)].filter(Boolean).join(' → ') || 'N/A';

  const applicableConditionals = chart.phase2.multiDasha.allSystems
    .filter((s) => s.category === 'Nakshatra (Conditional)' && s.isApplicable)
    .map((s) => {
      const md = findPeriodAtDate(s.mahadashas, dateIso);
      return md ? `${s.name}: ${md.lord} MD` : s.name;
    });

  return {
    vimMd,
    vimAd,
    vimPd,
    vimLabel,
    charaMd,
    charaAd,
    charaLabel,
    yoginiLabel,
    applicableConditionals,
  };
}

function scoreToStance(score: number): TechniqueStance {
  if (score >= 62) return 'Supports';
  if (score >= 44) return 'Mixed';
  return 'Conflicts / Cautions';
}

function getSignDist(fromSign: number, toSign: number): number {
  return ((toSign - fromSign + 12) % 12) + 1;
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

function signIndexFromName(label: string): number {
  const lower = label.trim().toLowerCase();
  const idx = SIGNS.findIndex(
    (s) => lower.startsWith(s.english.toLowerCase()) || lower.includes(s.sanskrit.toLowerCase()),
  );
  return idx >= 0 ? idx : 0;
}

// ============================================================================
// RANKED ETHICAL REMEDIES & GEMSTONE SAFETY ENGINE (TIER 1 -> TIER 5)
// ============================================================================

const GEMSTONE_CATALOG: Record<
  SevenPlanetId,
  { gem: string; sanskrit: string; freeAlt: string }
> = {
  Sun: {
    gem: 'Ruby',
    sanskrit: 'Manikya',
    freeAlt: 'Sunrise water offering (Surya Arghya) and Aditya Hridayam / Om Ghrinih Suryaya Namah',
  },
  Moon: {
    gem: 'Natural Pearl',
    sanskrit: 'Moti / Mukta',
    freeAlt: 'Monday calm meditation, caring for mother/elders, and Om Som Somaya Namah',
  },
  Mars: {
    gem: 'Red Coral',
    sanskrit: 'Moonga / Pravala',
    freeAlt: 'Tuesday Hanuman Chalisa, disciplined exercise, and donating red lentils',
  },
  Mercury: {
    gem: 'Emerald',
    sanskrit: 'Panna / Marakata',
    freeAlt: 'Wednesday Vishnu Sahasranama, truthful speech, and gifting books to students',
  },
  Jupiter: {
    gem: 'Yellow Sapphire',
    sanskrit: 'Pukhraj / Pushparaga',
    freeAlt: 'Thursday Dakshinamurthy / Om Brim Brihaspataye Namah and supporting teachers/libraries',
  },
  Venus: {
    gem: 'Diamond / White Sapphire',
    sanskrit: 'Heera / Vajra',
    freeAlt: 'Friday dusk lamp, gratitude, respectful speech, and donating rice/nourishment',
  },
  Saturn: {
    gem: 'Blue Sapphire',
    sanskrit: 'Neelam / Indraneela',
    freeAlt: 'Saturday sesame-oil lamp, Hanuman Chalisa, and fair service/meals for laborers and elders',
  },
};

export function buildEthicalRemediesPlan(params: {
  natalChart: CalculationResult;
  domainSpec: SynthesisDomainSpec | null;
  activeVimMdLord: PlanetId | null;
  activeVimAdLord: PlanetId | null;
}): SynthesisRemediesPlan {
  const { natalChart, domainSpec, activeVimMdLord, activeVimAdLord } = params;
  const lagnaSignIndex = natalChart.ascendant.signIndex;
  const lagnaSignName = natalChart.ascendant.signName;

  // 1. Primary Ishta Devata from 12th from Karakamsha (Jaimini Upadesha Sutras 1.2.72-79)
  const ishtaDevata = derivePrimaryIshtaDevata(natalChart.phase3.jaimini);

  // 2. Supporting Deities: Domain Karaka + Active Mahadasha / Antardasha Lord
  const supportingDeities: DeityMantraRecommendation[] = [];
  const seenPlanets = new Set<PlanetId>([ishtaDevata.planetBasis]);

  const addSupportingDeity = (
    role: DeityMantraRecommendation['role'],
    planet: PlanetId,
    derivationRule: string,
  ) => {
    if (seenPlanets.has(planet)) return;
    seenPlanets.add(planet);
    const prof = PLANET_DEITY_PROFILES[planet];
    supportingDeities.push({
      role,
      deity: prof.adhiDevata,
      planetBasis: planet,
      derivationRule,
      mantraDevanagari: prof.mantraDevanagari,
      mantraTransliteration: prof.mantraTransliteration,
      meaning: prof.meaning,
      practiceProtocol: `Chant 27 or 108 times calmly; special observance on ${prof.vrataDay}.`,
      citation: prof.citation,
    });
  };

  if (domainSpec && domainSpec.bnnKarakas[0]) {
    const dk = domainSpec.bnnKarakas[0];
    addSupportingDeity(
      'System Adhi-Devata',
      dk,
      `${dk} is the primary classical Karaka for ${domainSpec.shortLabel} across BPHS and Bhrigu Nandi Nadi.`,
    );
  }
  if (activeVimMdLord) {
    addSupportingDeity(
      'Protective / Shanti Deity',
      activeVimMdLord,
      `Active Vimshottari Mahadasha lord (${activeVimMdLord}) sets the overarching karmic climate during the queried horizon.`,
    );
  }
  if (activeVimAdLord && supportingDeities.length < 2) {
    addSupportingDeity(
      'Protective / Shanti Deity',
      activeVimAdLord,
      `Active Vimshottari Antardasha lord (${activeVimAdLord}) triggers near-term events in this window.`,
    );
  }

  // 3. Evaluate all 7 classical planets for Gemstone Safety strictly via BPHS Vol. 1 Ch. 34 Functional Nature
  const sevenPlanets: SevenPlanetId[] = [
    'Sun',
    'Moon',
    'Mars',
    'Mercury',
    'Jupiter',
    'Venus',
    'Saturn',
  ];

  const gemstoneSafety: GemstoneSafetyAssessment[] = sevenPlanets.map((pid) => {
    const func = classifyBphsFunctionalNature(pid, lagnaSignIndex, natalChart);
    const pos = natalChart.planets.find((p) => p.id === pid);
    const owned = pos?.lordsHouses ?? [];
    const cat = GEMSTONE_CATALOG[pid];

    const isTrikonaOrLagna = owned.some((h) => h === 1 || h === 5 || h === 9);
    const isDusthana = owned.some((h) => h === 6 || h === 8 || h === 12);
    const isMaraka = func.nature === 'Maraka / Vigilance Lord';
    const isPlacedDusthana = Boolean(pos && [6, 8, 12].includes(pos.wholeSignHouse));
    const isDebilitated = pos?.dignity === 'Debilitated';
    const isCombust = Boolean(pos?.isCombust);
    const placementCaveats: string[] = [];
    if (isPlacedDusthana && pos) placementCaveats.push(`placed in H${pos.wholeSignHouse}`);
    if (isDebilitated) placementCaveats.push('debilitated in D-1');
    if (isCombust) placementCaveats.push('combust');

    let verdict: GemstoneSafetyAssessment['verdict'] = 'Not Recommended (Use Charity/Mantra)';
    let rationale = '';

    if (func.nature === 'Yogakaraka') {
      verdict = 'Optional Candidate';
      rationale = `${pid} is a Yogakaraka for ${lagnaSignName} Lagna (rules H${owned.join('/H')})${placementCaveats.length > 0 ? ` — note: ${placementCaveats.join(', ')}, so test cautiously or prefer free mantra` : ''}. Strictly optional; free mantra and ethical conduct remain primary.`;
    } else if (func.nature === 'Functional Benefic' && isTrikonaOrLagna && !isDusthana) {
      if (isPlacedDusthana || isCombust) {
        verdict = 'Not Recommended (Use Charity/Mantra)';
        rationale = `${pid} rules auspicious house(s) (H${owned.join('/H')}) for ${lagnaSignName} Lagna, but is ${placementCaveats.join(' and ')}. Prefer free mantra and Seva instead of strengthening a strained placement with a stone.`;
      } else {
        verdict = 'Optional Candidate';
        rationale = `${pid} rules auspicious Lagna/Trikona house(s) (H${owned.join('/H')}) without Dusthana lordship for ${lagnaSignName} Lagna${isDebilitated ? ' (note: debilitated in D-1 — confirm personally before considering a stone)' : ''}. Optional only if personally desired—never mandatory.`;
      }
    } else if (func.nature === 'Functional Benefic' && isTrikonaOrLagna && isDusthana) {
      verdict = 'Not Recommended (Use Charity/Mantra)';
      rationale = `Although ${pid} rules a Lagna/Trikona house (H${owned.join('/H')}), it also carries a Dusthana lordship (H6/H8/H12) for ${lagnaSignName} Lagna. Prefer free mantra and Seva instead of strengthening Dusthana effects.`;
    } else if (isMaraka || func.nature === 'Functional Malefic') {
      verdict = 'Contraindicated';
      rationale = `${pid} acts as ${func.nature} (H${owned.join('/H')}) for ${lagnaSignName} Lagna per BPHS Vol. 1 Ch. 34. Classical rule: pacify functional malefics/Marakas through Charity (Dana) and Mantra rather than amplifying them with a gemstone.`;
    } else {
      verdict = 'Not Recommended (Use Charity/Mantra)';
      rationale = `${pid} holds Neutral/Mixed lordship (H${owned.join('/H')}) for ${lagnaSignName} Lagna. Free devotional practice and discipline offer safer, zero-cost alignment.`;
    }

    return {
      planet: pid,
      gemstoneName: cat.gem,
      sanskritName: cat.sanskrit,
      functionalNature: func.nature,
      verdict,
      rationale,
      preferredFreeAlternative: cat.freeAlt,
      citation: 'BPHS Vol. 1 Ch. 34 (Functional Lordships) & Classical Ratna-Pariksha Safety Filter',
    };
  });

  // 4. Assemble Strictly Ranked Remedies (Tier 1 Free -> Tier 2 Free -> Tier 3 Free/Low Cost -> Tier 4 Low Cost -> Tier 5 Optional)
  const rankedRemedies: RankedRemedyEntry[] = [];

  // Tier 1: Free Devotion & Mantra
  rankedRemedies.push({
    id: 'tier1-ishta',
    tier: 1,
    tierLabel: 'Tier 1 · Free Devotion & Mantra',
    costTier: 'Free',
    category: 'Mantra & Prayer',
    title: `Daily Ishta Devata Japa — ${ishtaDevata.deity}`,
    planetBasis: ishtaDevata.planetBasis,
    action: `Chant "${ishtaDevata.mantraTransliteration}" 27 or 108 times calmly at dawn.`,
    rationale: ishtaDevata.derivationRule,
    citation: ishtaDevata.citation,
  });

  const focusPlanet: PlanetId =
    activeVimAdLord ?? activeVimMdLord ?? domainSpec?.bnnKarakas[0] ?? ishtaDevata.planetBasis;
  const focusProf = PLANET_DEITY_PROFILES[focusPlanet];
  if (focusPlanet !== ishtaDevata.planetBasis) {
    rankedRemedies.push({
      id: 'tier1-dasha-mantra',
      tier: 1,
      tierLabel: 'Tier 1 · Free Devotion & Mantra',
      costTier: 'Free',
      category: 'Mantra & Prayer',
      title: `Period Harmonizing Mantra — ${focusProf.adhiDevata} (${focusPlanet})`,
      planetBasis: focusPlanet,
      action: `Recite "${focusProf.mantraTransliteration}" for 5–10 minutes with steady breath.`,
      rationale: `Directly harmonizes ${focusPlanet}, which actively shapes the queried forecast horizon.`,
      citation: focusProf.citation,
    });
  }

  // Tier 2: Free Behavioral Karma & Seva
  const domainKaraka: PlanetId = domainSpec?.bnnKarakas[0] ?? focusPlanet;
  const dkProf = PLANET_DEITY_PROFILES[domainKaraka];
  rankedRemedies.push({
    id: 'tier2-seva-domain',
    tier: 2,
    tierLabel: 'Tier 2 · Free Behavioral Seva',
    costTier: 'Free',
    category: 'Behavioral / Seva',
    title: `${domainKaraka} Karmic Conduct & Seva`,
    planetBasis: domainKaraka,
    action: dkProf.behavioralSeva,
    rationale: `Per R.G. Rao (BNN) and classical Karma Yoga, aligning everyday conduct with ${domainKaraka}'s dharmic significations yields durable results at zero cost.`,
    citation: 'Bhrigu Nandi Nadi (R.G. Rao) & BPHS Vol. 2 Ch. 84 Ethical Conduct',
  });

  if (activeVimMdLord && activeVimMdLord !== domainKaraka) {
    const mdProf = PLANET_DEITY_PROFILES[activeVimMdLord];
    rankedRemedies.push({
      id: 'tier2-seva-md',
      tier: 2,
      tierLabel: 'Tier 2 · Free Behavioral Seva',
      costTier: 'Free',
      category: 'Behavioral / Seva',
      title: `Mahadasha Discipline (${activeVimMdLord})`,
      planetBasis: activeVimMdLord,
      action: mdProf.lalKitabUpaya,
      rationale: `Simple daily alignment tailored to Mahadasha lord ${activeVimMdLord} without expensive rituals.`,
      citation: 'Lal Kitab Practical Upaya & Classical Behavioral Ethics',
    });
  }

  // Tier 3: Free / Low-Cost Fasting (Vrata) & Weekly Routine
  const lagnaBenefic =
    gemstoneSafety.find((g) => g.verdict === 'Optional Candidate')?.planet ??
    (ishtaDevata.planetBasis as SevenPlanetId);
  const vrataPlanet: PlanetId = lagnaBenefic;
  const vrataProf = PLANET_DEITY_PROFILES[vrataPlanet];
  rankedRemedies.push({
    id: 'tier3-vrata',
    tier: 3,
    tierLabel: 'Tier 3 · Free / Low-Cost Vrata',
    costTier: 'Free',
    category: 'Fasting (Vrata)',
    title: `Gentle Weekly Observance — ${vrataProf.vrataDay}`,
    planetBasis: vrataPlanet,
    action: `Observe a calm sattvic meal, screen-free reflection hour, or gentle observance on ${vrataProf.vrataDay}.`,
    rationale: `Strengthens ${vrataPlanet}'s positive functional role for ${lagnaSignName} Lagna through rhythm and mindfulness.`,
    safetyNote:
      'Health safety first: never skip meals or fast if pregnant, diabetic, on regular medication, or medically advised against fasting—use quiet reflection or gratitude journaling instead.',
    citation: 'BPHS Vol. 2 Ch. 84 (Vrata & Shanti Observances)',
  });

  // Tier 4: Low-Cost Charity (Dana) — specifically aimed at functional malefics / Marakas or active pressure planets!
  const maleficOrMaraka = gemstoneSafety.find(
    (g) => g.verdict === 'Contraindicated' && (g.planet === activeVimMdLord || g.planet === activeVimAdLord),
  ) ?? gemstoneSafety.find((g) => g.verdict === 'Contraindicated');
  const danaPlanet: PlanetId = maleficOrMaraka?.planet ?? focusPlanet;
  const danaProf = PLANET_DEITY_PROFILES[danaPlanet];
  rankedRemedies.push({
    id: 'tier4-dana',
    tier: 4,
    tierLabel: 'Tier 4 · Low-Cost Charity (Dana)',
    costTier: 'Low Cost',
    category: 'Charity (Dana)',
    title: `Targeted Pacification Charity (Dana) for ${danaPlanet}`,
    planetBasis: danaPlanet,
    action: danaProf.danaAction,
    rationale: maleficOrMaraka
      ? `${danaPlanet} acts as ${maleficOrMaraka.functionalNature} for ${lagnaSignName} Lagna. Classical Jyotish prescribes humble charity (Dana) rather than gemstones to pacify functional malefics.`
      : `Modest charitable giving channels ${danaPlanet}'s energy constructively toward those in genuine need.`,
    citation: 'BPHS Vol. 2 Ch. 84 (Graha Shanti Dana)',
  });

  // Tier 5: Optional Gemstone Advisory (prioritize Yogakaraka → Lagna lord → active MD/AD benefic; strictly LAST)
  const optionalCandidates = gemstoneSafety.filter((g) => g.verdict === 'Optional Candidate');
  const candidateRank = (g: GemstoneSafetyAssessment): number => {
    const owned = natalChart.planets.find((p) => p.id === g.planet)?.lordsHouses ?? [];
    if (g.functionalNature === 'Yogakaraka') return 0;
    if (owned.includes(1)) return 1;
    if (g.planet === activeVimMdLord || g.planet === activeVimAdLord) return 2;
    return 3;
  };
  optionalCandidates.sort((a, b) => candidateRank(a) - candidateRank(b));
  const bestGemCandidate = optionalCandidates[0];
  if (bestGemCandidate) {
    rankedRemedies.push({
      id: 'tier5-gem-optional',
      tier: 5,
      tierLabel: 'Tier 5 · Optional Gemstone Advisory',
      costTier: 'Optional / Paid (Never Required)',
      category: 'Gemstone Advisory',
      title: `Strictly Optional: ${bestGemCandidate.gemstoneName} (${bestGemCandidate.sanskritName}) for ${bestGemCandidate.planet}`,
      planetBasis: bestGemCandidate.planet,
      action: `Only if personally interested and financially comfortable, ${bestGemCandidate.gemstoneName} aligns with ${bestGemCandidate.planet} (${bestGemCandidate.functionalNature} for ${lagnaSignName} Lagna). Avoid stones for contraindicated planets listed in the safety table below.`,
      rationale: bestGemCandidate.rationale,
      safetyNote:
        'Zero-pressure guarantee: Gemstones are completely optional and never required for good outcomes. Free mantra, ethical conduct, and charitable service in Tiers 1–4 are classically sufficient.',
      citation: bestGemCandidate.citation,
    });
  }

  return {
    ishtaDevata,
    supportingDeities,
    rankedRemedies,
    gemstoneSafety,
    antiExploitationPledge:
      'Ethical Remedies Guarantee: Free and low-cost practices (mantra, ethical seva, mindful routine, dignified charity) are strictly ranked first. No expensive ritual, yantra, or gemstone is ever mandatory, and no prediction is ever used to create fear.',
    medicalSafetyNote:
      'Never fast if medically contraindicated, and never replace qualified medical, legal, or financial counsel with astrological remedies. Shadow nodes (Rahu & Ketu) are excluded from gemstone screening and always pacified through free Mantra and humble Charity (Dana).',
  };
}

// ============================================================================
// MAIN PHASE 5 MULTI-BOOK SYNTHESIS BUILDER
// ============================================================================

export interface HorizonMonthlyTransitSample {
  monthLabel: string;
  dateIso: string;
  transitOverlays: TransitPlanetOverlay[];
}

export function buildPhase5Synthesis(params: {
  natalChart: CalculationResult;
  birthDateIso: string;
  questionText?: string;
  explicitDomainId?: SynthesisDomainId;
  startDateIso: string;
  horizonMonths: 6 | 12 | 24;
  ayanamsaName: string;
  timezoneLabel: string;
  startTransitOverlays: TransitPlanetOverlay[];
  monthlySamples: HorizonMonthlyTransitSample[];
  tajikaVarshaphala: TajikaVarshaphalaResult | null;
  rulingPlanets: KpRulingPlanetsResult | null;
}): SynthesisResult {
  const {
    natalChart,
    birthDateIso,
    questionText,
    explicitDomainId,
    startDateIso,
    horizonMonths,
    ayanamsaName,
    timezoneLabel,
    startTransitOverlays,
    monthlySamples,
    tajikaVarshaphala,
    rulingPlanets,
  } = params;

  const endDateIso =
    monthlySamples.length > 0 ? monthlySamples[monthlySamples.length - 1].dateIso : startDateIso;
  const routed = routeSynthesisQuestion(questionText, explicitDomainId);
  const activeDashas = resolveActiveDashasAtDate(natalChart, startDateIso);

  const vimMdPlanet = activeDashas.vimMd
    ? extractPlanetFromDashaLord(activeDashas.vimMd.lord, activeDashas.vimMd.subLabel)
    : null;
  const vimAdPlanet = activeDashas.vimAd
    ? extractPlanetFromDashaLord(activeDashas.vimAd.lord, activeDashas.vimAd.subLabel)
    : null;
  const vimPdPlanet = activeDashas.vimPd
    ? extractPlanetFromDashaLord(activeDashas.vimPd.lord, activeDashas.vimPd.subLabel)
    : null;

  const remediesPlan = buildEthicalRemediesPlan({
    natalChart,
    domainSpec: routed.domainSpec,
    activeVimMdLord: vimMdPlanet,
    activeVimAdLord: vimAdPlanet,
  });

  const queryId = `syn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ethicsDisclaimer =
    'Deterministic Synthesis Ethics: Every system assessment is computed strictly from Swiss Ephemeris longitudes and cited classical rules—never LLM text generation. Conflicting traditions are shown side by side rather than hidden, and uncertain birth times trigger an explicit "Cannot be judged" guardrail.';

  // --- CASE A: PROHIBITED OR UNROUTABLE QUESTION -> "Cannot be judged" ---
  if (!routed.domainSpec || routed.blockedReason) {
    return {
      queryId,
      questionText: routed.questionText,
      matchedDomainId: null,
      matchedDomainLabel: 'Outside Classical Domain / Ethical Guardrail',
      routingConfidence: 'Blocked / Unjudgeable',
      startDateIso,
      endDateIso,
      horizonMonths,
      ayanamsaName,
      timezoneLabel,
      verdict: 'Cannot be judged',
      verdictReason:
        routed.blockedReason ??
        'Unable to map this question reliably to a classical Jyotish house-and-karaka domain.',
      cannotJudgeReason:
        routed.blockedReason ??
        'Unable to map this question reliably to a classical Jyotish house-and-karaka domain.',
      birthTimeGuardrailTriggered: false,
      birthTimeSensitivityNote: natalChart.sensitivity.summary,
      overallScore: null,
      agreementSummary: {
        supportingCount: 0,
        mixedCount: 0,
        conflictingCount: 0,
        inconclusiveCount: 6,
        consensusLabel: 'Cannot Be Judged Reliably',
        agreementNarrative:
          routed.blockedReason ??
          'Select one of the 10 structured classical life domains to run the 6-system deterministic synthesis.',
      },
      supportingSystems: [],
      conflictingOrMixedSystems: [],
      allAssessments: [],
      activeDashaSnapshot: {
        vimshottari: activeDashas.vimLabel,
        chara: activeDashas.charaLabel,
        yogini: activeDashas.yoginiLabel,
        applicableConditionalDashas: activeDashas.applicableConditionals,
      },
      rulingPlanetsCheck: null,
      horizonTimeline: [],
      peakWindows: [],
      cautionWindows: [],
      remediesPlan,
      allCitations: [
        'Satyanarayana Naik — Naadi Astrology: Transit Secrets (p. 10, Constructive Non-Fatalistic Ethics)',
        'Brihat Parasara Hora Sastra (G.C. Sharma, Vol. 1 & Vol. 2)',
        'Jaimini Upadesha Sutras 1.2.72–79 (Ishta Devata)',
      ],
      ethicsDisclaimer,
    };
  }

  const spec = routed.domainSpec;
  const byNatalId = new Map<PlanetId, PlanetPosition>(natalChart.planets.map((p) => [p.id, p]));
  const byTransitId = new Map<PlanetId, TransitPlanetOverlay>(
    startTransitOverlays.map((t) => [t.id, t]),
  );

  // Build DashaTransitPlanetInfo array for reusing BPHS & BNN engines
  const startTransitInfos = startTransitOverlays.map((ov) => {
    const kpLords = resolveKpLords(ov.longitude);
    return {
      id: ov.id,
      longitude: ov.longitude,
      signIndex: ov.signIndex,
      signName: ov.signName,
      degreeFormatted: ov.degreeFormatted,
      isRetrograde: ov.isRetrograde,
      nakshatraName: ov.nakshatraName,
      pada: ov.pada,
      kpSignLord: kpLords.signLord,
      kpStarLord: kpLords.starLord,
      kpSubLord: kpLords.subLord,
      houseFromLagna: ov.houseFromLagna,
      houseFromMoon: ov.houseFromMoon,
      bavBindus: ov.bavBindus,
      savBindus: ov.savBindus,
      gocharaVerdict: ov.gocharaVerdict,
      vedhaNote: ov.vedhaNote,
    };
  });

  // =========================================================================
  // SYSTEM 1: PARASHARI (BPHS VOL. 1 & VOL. 2 — GIRISH CHAND SHARMA)
  // =========================================================================
  const primaryHouseSignIdx = (natalChart.ascendant.signIndex + spec.primaryHouse - 1) % 12;
  const primaryHouseLord = SIGNS[primaryHouseSignIdx].lord;
  const primaryLordPos = byNatalId.get(primaryHouseLord);
  const primaryLordShadbala = natalChart.phase2.shadbala.find((s) => s.planet === primaryHouseLord);
  const domainVargaChart = natalChart.phase2.vargas[spec.domainVarga];
  const primaryLordVargaHouse = domainVargaChart?.planets[primaryHouseLord]?.house ?? null;

  const bphsDasha = buildBphsDashaAnalysis({
    natalChart,
    level: vimPdPlanet ? 'pratyantar' : vimAdPlanet ? 'antar' : 'maha',
    mdPlanet: vimMdPlanet ?? primaryHouseLord,
    adPlanet: vimAdPlanet,
    pdPlanet: vimPdPlanet,
    transitDate: startDateIso,
    transitOverlays: startTransitOverlays,
    transitPlanets: startTransitInfos,
  });

  const natalSensitivePoints = resolveSensitivePointsFromCalc(natalChart);
  const synthSensitiveEval = vimMdPlanet
    ? evaluateDashaAndTransitSensitivity({
        sp: natalSensitivePoints,
        mdPlanet: vimMdPlanet,
        adPlanet: vimAdPlanet,
        pdPlanet: vimPdPlanet,
        natalPlanets: natalChart.planets,
        ashtakavarga: natalChart.phase2.ashtakavarga,
        transitPlanets: startTransitInfos.map((tp) => ({
          id: tp.id,
          longitude: tp.longitude,
          isRetrograde: tp.isRetrograde,
        })),
        transitDateIso: startDateIso,
      })
    : null;

  const hasDirectSensitiveHit = (synthSensitiveEval?.dashaLordActiveHits.length ?? 0) > 0;
  let bphsScore =
    54 +
    bphsDasha.bphsScoreDelta +
    (hasDirectSensitiveHit
      ? (synthSensitiveEval?.scoreDelta ?? 0)
      : Math.round((synthSensitiveEval?.scoreDelta ?? 0) * 0.5));
  if (primaryLordPos) {
    if (['Exalted', 'Moolatrikona', 'Own Sign', 'Great Friend'].includes(primaryLordPos.dignity)) {
      bphsScore += 10;
    } else if (['Debilitated', 'Great Enemy'].includes(primaryLordPos.dignity)) {
      bphsScore -= 10;
    }
    if ([1, 2, 4, 5, 7, 9, 10, 11].includes(primaryLordPos.wholeSignHouse)) bphsScore += 5;
    if ([6, 8, 12].includes(primaryLordPos.wholeSignHouse) && !spec.bphsKeyHouses.includes(primaryLordPos.wholeSignHouse)) {
      bphsScore -= 7;
    }
  }
  if (primaryLordShadbala?.meetsMinimum) bphsScore += 5;
  if (primaryLordVargaHouse && [1, 4, 5, 7, 9, 10, 11].includes(primaryLordVargaHouse)) bphsScore += 5;
  // Check if active Vimshottari MD or AD connects to domain key houses
  const activeBphsConnects = [vimMdPlanet, vimAdPlanet].some((pid) => {
    if (!pid) return false;
    const p = byNatalId.get(pid);
    if (!p) return false;
    return (
      spec.bphsKeyHouses.includes(p.wholeSignHouse) ||
      p.lordsHouses.some((h) => spec.bphsKeyHouses.includes(h))
    );
  });
  if (activeBphsConnects) bphsScore += 7;
  else bphsScore -= 5;
  bphsScore = Math.max(12, Math.min(95, Math.round(bphsScore)));

  const bphsEvidence: string[] = [
    `Primary house H${spec.primaryHouse} lord ${primaryHouseLord} sits in H${primaryLordPos?.wholeSignHouse ?? '?'} (${primaryLordPos?.dignity ?? 'Neutral'})${primaryLordShadbala ? ` with Shadbala ratio ${primaryLordShadbala.ratio.toFixed(2)}×` : ''}.`,
    `${domainVargaChart?.name ?? spec.domainVarga} check: ${primaryHouseLord} occupies H${primaryLordVargaHouse ?? '?'} in ${spec.domainVarga}.`,
    bphsDasha.summary,
    ...(synthSensitiveEval ? [synthSensitiveEval.summary] : []),
    ...(synthSensitiveEval?.dashaLordActiveHits.slice(0, 2).map((h) => `${h.headline}: ${h.bluntPrediction}`) ?? []),
  ];
  const bphsWeakLords = bphsDasha.lordProfiles.filter(
    (lp) => lp.functionalNature === 'Maraka / Vigilance Lord' || lp.functionalNature === 'Functional Malefic' || lp.deliveryStrengthScore < 45,
  );
  const watchfulSensitive = synthSensitiveEval?.activeTriggers.filter((t) => t.tone === 'Watchful') ?? [];
  const primarySynthHit = synthSensitiveEval?.dashaLordActiveHits[0] ?? null;
  const bphsCaveat = primarySynthHit
    ? `BLUNT SENSITIVE TRANSIT WARNING: ${primarySynthHit.headline}. ${primarySynthHit.hardActionAdvice}`
    : bphsWeakLords.length > 0
      ? `Active period includes ${bphsWeakLords.map((l) => `${l.lord} (${l.functionalNature}, ${l.baladi})`).join(', ')}, tempering effortless delivery and demanding disciplined execution.`
      : watchfulSensitive.length > 0
        ? `Tara Chakra / sensitive-point warning: ${watchfulSensitive[0].note}`
        : null;

  const bphsAssessment: SynthesisTechniqueAssessment = {
    id: 'bphs',
    systemName: 'Parashari Classical (BPHS)',
    traditionLabel: 'BPHS Vol. 1 & 2 · G.C. Sharma',
    stance: scoreToStance(bphsScore),
    score: bphsScore,
    headline:
      bphsScore >= 62
        ? `H${spec.primaryHouse} lord ${primaryHouseLord} & active Vimshottari (${activeDashas.vimLabel}) support ${spec.shortLabel}`
        : bphsScore >= 44
          ? `Mixed Parashari capacity: H${spec.primaryHouse} promise meets testing Dasha/Avastha pacing`
          : `Parashari caution: active Dasha functional nature or H${spec.primaryHouse} strength urges careful consolidation`,
    evidencePoints: bphsEvidence,
    conflictOrCaveat: bphsCaveat,
    citations: [
      'Brihat Parasara Hora Sastra Vol. 1 (G.C. Sharma) — Ch. 34 Functional Lordships & Ch. 45 Avasthas',
      'Brihat Parasara Hora Sastra Vol. 2 (G.C. Sharma) — Ch. 52–60 Dasha Effects & Ch. 66–72 Ashtakavarga',
      'Classical Navatara (Tara Chakra), 22nd Drekkana (Khara), 64th Navamsha & 73rd Navamsha Timing',
    ],
  };

  // =========================================================================
  // SYSTEM 2: KP STELLAR & HOUSE GROUPINGS (CANONICAL 4-STEP HIERARCHY)
  // =========================================================================
  const { profiles: kpCanonicalProfiles } = buildCanonicalKpPlanetMap(natalChart);
  const getKpSigHouses = (pid: PlanetId): number[] =>
    kpCanonicalProfiles.get(pid)?.combinedSignifiedHouses ??
    natalChart.phase3.kp.planets.find((p) => p.id === pid)?.signifiedHouses ??
    [];

  const kpCusp = natalChart.phase3.kp.cusps.find((c) => c.house === spec.kpPrimaryCusp);
  const cslPlanet = kpCusp?.subLord ?? primaryHouseLord;
  const cslHouses = getKpSigHouses(cslPlanet);
  const cslPosHits = cslHouses.filter((h) => spec.kpFormulaHouses.includes(h));
  const cslNegHits = cslHouses.filter((h) => spec.kpNegationHouses.includes(h));

  const kpNatalPromised = cslPosHits.length > 0 && cslPosHits.length >= cslNegHits.length;
  const kpNatalMixed = cslPosHits.length > 0 && cslNegHits.length > cslPosHits.length;

  // Check DBA (Vimshottari MD, AD, PD) significator overlap with formulaHouses
  const dbaLords: Array<{ role: string; planet: PlanetId }> = [];
  if (vimMdPlanet) dbaLords.push({ role: 'MD', planet: vimMdPlanet });
  if (vimAdPlanet) dbaLords.push({ role: 'AD', planet: vimAdPlanet });
  if (vimPdPlanet) dbaLords.push({ role: 'PD', planet: vimPdPlanet });

  const kpDbaMatches: string[] = [];
  const kpDbaNegations: string[] = [];
  for (const item of dbaLords) {
    const houses = getKpSigHouses(item.planet);
    if (houses.length === 0) continue;
    const hits = houses.filter((h) => spec.kpFormulaHouses.includes(h));
    const negs = houses.filter((h) => spec.kpNegationHouses.includes(h));
    if (hits.length > 0) kpDbaMatches.push(`${item.role} ${item.planet} (H${hits.join(',')})`);
    if (negs.length > 0 && hits.length === 0) kpDbaNegations.push(`${item.role} ${item.planet} (H${negs.join(',')})`);
  }

  // Gochara Star-Lord AND Sub-Lord confirmation for MD/AD/Sun/Jupiter (strict KP parity with monthly timeline)
  const transitCheckPlanets: PlanetId[] = Array.from(
    new Set([vimMdPlanet, vimAdPlanet, 'Jupiter', 'Sun'].filter(Boolean) as PlanetId[]),
  );
  const kpTransitHits: string[] = [];
  for (const tp of transitCheckPlanets) {
    const tInfo = startTransitInfos.find((t) => t.id === tp);
    if (!tInfo) continue;
    const starMatches = getKpSigHouses(tInfo.kpStarLord).some((h) =>
      spec.kpFormulaHouses.includes(h),
    );
    const subMatches = getKpSigHouses(tInfo.kpSubLord).some((h) =>
      spec.kpFormulaHouses.includes(h),
    );
    if (starMatches && subMatches) {
      kpTransitHits.push(`${tp} in ${tInfo.kpStarLord}★/${tInfo.kpSubLord} sub`);
    }
  }

  // Optional Query-Moment Ruling Planets cross-check
  let rulingPlanetsCheck: SynthesisResult['rulingPlanetsCheck'] = null;
  let rpBonus = 0;
  if (rulingPlanets) {
    const topRps = rulingPlanets.rankedRulingPlanets.slice(0, 4).map((r) => r.planet);
    const domainSignificators = new Set<PlanetId>();
    for (const h of spec.kpFormulaHouses) {
      const hs = natalChart.phase3.kp.houseSignificators.find((r) => r.house === h);
      hs?.allSignificators.forEach((p) => domainSignificators.add(p));
    }
    const overlap = topRps.filter((p) => domainSignificators.has(p));
    if (overlap.length >= 2) rpBonus = 6;
    else if (overlap.length === 0) rpBonus = -4;
    rulingPlanetsCheck = {
      included: true,
      queryMomentLabel: `${rulingPlanets.queryDate} ${rulingPlanets.queryTime} (${rulingPlanets.timezoneLabel})`,
      topRulingPlanets: topRps,
      overlapWithDomainSignificators: overlap,
      note:
        overlap.length >= 2
          ? `Query-moment Ruling Planets (${topRps.join(', ')}) strongly reinforce ${spec.shortLabel} significators (${overlap.join(', ')}) per KP Reader III.`
          : overlap.length === 1
            ? `Partial RP overlap via ${overlap[0]}; confirms gradual timing rather than immediate delivery.`
            : `Query-moment Ruling Planets (${topRps.join(', ')}) do not directly echo the ${spec.kpFormulaHouses.join('-')} significators right now.`,
    };
  }

  let kpScore = 48;
  if (kpNatalPromised) kpScore += 18;
  else if (kpNatalMixed) kpScore += 4;
  else kpScore -= 16;

  kpScore += Math.min(18, kpDbaMatches.length * 7);
  kpScore -= Math.min(14, kpDbaNegations.length * 6);
  kpScore += Math.min(10, kpTransitHits.length * 4);
  kpScore += rpBonus;
  kpScore = Math.max(12, Math.min(96, Math.round(kpScore)));

  const kpEvidence: string[] = [
    `Primary Cusp H${spec.kpPrimaryCusp} Sub-Lord (${cslPlanet}) signifies H${cslHouses.join(',') || '—'} against formula [${spec.kpFormulaHouses.join('-')}] (matches: ${cslPosHits.length > 0 ? `H${cslPosHits.join(',')}` : 'none'}; negators [${spec.kpNegationHouses.join('-')}]: ${cslNegHits.length > 0 ? `H${cslNegHits.join(',')}` : 'none'}).`,
    `Active DBA significators supporting [${spec.kpFormulaHouses.join('-')}]: ${kpDbaMatches.length > 0 ? kpDbaMatches.join('; ') : 'None of the active MD/AD/PD lords directly signify the formula houses'}.`,
    `KP Gochara confirmation on ${startDateIso}: ${kpTransitHits.length > 0 ? kpTransitHits.join('; ') : 'Awaiting stronger transit Star/Sub-lord alignment'}.`,
  ];

  const kpCaveat = !kpNatalPromised
    ? `KP Reader III rule: H${spec.kpPrimaryCusp} CSL (${cslPlanet}) shows ${kpNatalMixed ? 'competing negation houses' : 'limited natal promise'} for [${spec.kpFormulaHouses.join('-')}], so results require stronger effort or narrower timing windows.`
    : kpDbaNegations.length > 0
      ? `Negation-linked DBA lord(s) active (${kpDbaNegations.join(', ')})—check monthly checkpoints for cleaner transit alignment.`
      : null;

  const kpAssessment: SynthesisTechniqueAssessment = {
    id: 'kp',
    systemName: 'KP Stellar & House Groupings',
    traditionLabel: 'KP Reader III · House Groupings Formulas',
    stance: scoreToStance(kpScore),
    score: kpScore,
    headline: kpNatalPromised && kpDbaMatches.length >= 2
      ? `H${spec.kpPrimaryCusp} CSL (${cslPlanet}) promises [${spec.kpFormulaHouses.join('-')}] & active DBA activates it`
      : !kpNatalPromised
        ? `H${spec.kpPrimaryCusp} CSL (${cslPlanet}) indicates conditional or negated natal promise`
        : `Natal promise exists, with mixed DBA/Gochara timing alignment`,
    evidencePoints: kpEvidence,
    conflictOrCaveat: kpCaveat,
    citations: [
      'KP Reader III — Prof. K.S. Krishnamurti (Cuspal Sub-Lord Promise, DBA & Gochara)',
      `KP Astrology House Groupings Formulas (${spec.shortLabel}: ${spec.kpFormulaHouses.join('-')} vs. ${spec.kpNegationHouses.join('-')})`,
    ],
  };

  // =========================================================================
  // SYSTEM 3: JAIMINI CHARA DASHA & DOUBLE TRANSIT (K.N. RAO)
  // =========================================================================
  const charaMdSignIdx = activeDashas.charaMd ? signIndexFromName(activeDashas.charaMd.lord) : natalChart.ascendant.signIndex;
  const charaAdSignIdx = activeDashas.charaAd ? signIndexFromName(activeDashas.charaAd.lord) : null;
  const charaMdAspects = getJaiminiRashiAspectTargets(charaMdSignIdx);
  const charaAdAspects = charaAdSignIdx !== null ? getJaiminiRashiAspectTargets(charaAdSignIdx) : [];

  const linkedKarakas: string[] = [];
  for (const code of spec.jaiminiKarakas) {
    const ck = natalChart.phase3.jaimini.charaKarakas.find((k) => k.code === code);
    if (!ck) continue;
    const linkedMd = ck.signIndex === charaMdSignIdx || charaMdAspects.includes(ck.signIndex);
    const linkedAd =
      charaAdSignIdx !== null && (ck.signIndex === charaAdSignIdx || charaAdAspects.includes(ck.signIndex));
    if (linkedMd || linkedAd) {
      const via = [linkedMd ? `MD ${SIGNS[charaMdSignIdx].english}` : null, linkedAd ? `AD ${SIGNS[charaAdSignIdx!].english}` : null]
        .filter(Boolean)
        .join(' & ');
      linkedKarakas.push(`${ck.code} (${ck.planet} in ${ck.signName}) via ${via}`);
    }
  }

  const linkedArudhas: string[] = [];
  for (const arCode of spec.jaiminiArudhas) {
    const ap = natalChart.phase3.jaimini.arudhaPadas.find((a) => a.code === arCode);
    if (!ap) continue;
    const distFromMd = getSignDist(charaMdSignIdx, ap.padaSignIndex);
    if ([1, 4, 5, 7, 9, 10, 11].includes(distFromMd) || charaMdAspects.includes(ap.padaSignIndex)) {
      linkedArudhas.push(`${ap.code} in ${ap.padaSignName} (${distFromMd}th from Chara MD)`);
    }
  }

  // K.N. Rao Double Transit check on primary house & primary house lord
  const jupT = byTransitId.get('Jupiter');
  const satT = byTransitId.get('Saturn');
  const jupHitsPrimary =
    jupT !== undefined &&
    (jupT.signIndex === primaryHouseSignIdx ||
      getParashariAspectedSigns('Jupiter', jupT.signIndex).includes(primaryHouseSignIdx) ||
      (primaryLordPos !== undefined &&
        (jupT.signIndex === primaryLordPos.signIndex ||
          getParashariAspectedSigns('Jupiter', jupT.signIndex).includes(primaryLordPos.signIndex))));
  const satHitsPrimary =
    satT !== undefined &&
    (satT.signIndex === primaryHouseSignIdx ||
      getParashariAspectedSigns('Saturn', satT.signIndex).includes(primaryHouseSignIdx) ||
      (primaryLordPos !== undefined &&
        (satT.signIndex === primaryLordPos.signIndex ||
          getParashariAspectedSigns('Saturn', satT.signIndex).includes(primaryLordPos.signIndex))));
  const doubleTransitConfirmed = jupHitsPrimary && satHitsPrimary;

  let jaiminiScore = 44;
  jaiminiScore += Math.min(24, linkedKarakas.length * 14);
  jaiminiScore += Math.min(12, linkedArudhas.length * 6);
  if (doubleTransitConfirmed) jaiminiScore += 14;
  else if (jupHitsPrimary || satHitsPrimary) jaiminiScore += 5;
  else jaiminiScore -= 6;
  jaiminiScore = Math.max(18, Math.min(95, Math.round(jaiminiScore)));

  const jaiminiAssessment: SynthesisTechniqueAssessment = {
    id: 'jaimini',
    systemName: 'Jaimini Chara Dasha & Double Transit',
    traditionLabel: 'K.N. Rao · Predicting Through Jaimini Chara Dasha',
    stance: scoreToStance(jaiminiScore),
    score: jaiminiScore,
    headline: doubleTransitConfirmed && linkedKarakas.length > 0
      ? `Chara Dasha (${activeDashas.charaLabel}) + K.N. Rao Double Transit confirm H${spec.primaryHouse}`
      : linkedKarakas.length > 0
        ? `Chara Dasha (${activeDashas.charaLabel}) activates ${spec.jaiminiKarakas.join('/')} without full Double Transit yet`
        : `Chara Dasha (${activeDashas.charaLabel}) places primary focus on other life areas`,
    evidencePoints: [
      `Active Jaimini Chara Dasha on ${startDateIso}: ${activeDashas.charaLabel}.`,
      `Domain Chara Karaka activations (${spec.jaiminiKarakas.join(', ')}): ${linkedKarakas.length > 0 ? linkedKarakas.join('; ') : 'No direct occupation or Rashi Drishti from active Chara MD/AD'}.`,
      `Arudha Pada resonance (${spec.jaiminiArudhas.join(', ')}): ${linkedArudhas.length > 0 ? linkedArudhas.join('; ') : 'Indirect alignment only'}.`,
      `K.N. Rao Double Transit on H${spec.primaryHouse} (${SIGNS[primaryHouseSignIdx].english}) / lord ${primaryHouseLord}: Jupiter ${jupHitsPrimary ? 'links' : 'does not link'} · Saturn ${satHitsPrimary ? 'links' : 'does not link'} → ${doubleTransitConfirmed ? 'Double Transit CONFIRMED' : 'Partial / Not yet double-confirmed'}.`,
    ],
    conflictOrCaveat: !doubleTransitConfirmed
      ? `K.N. Rao emphasizes simultaneous Jupiter & Saturn influence (Double Transit) for major events; check the future horizon table below for months when both align.`
      : null,
    citations: [
      'K.N. Rao — Predicting Through Jaimini Chara Dasha (Chara Karakas, Rashi Drishti & Double Transit)',
      'Jaimini Upadesha Sutras (Chara Karakas & Arudha Padas)',
    ],
  };

  // =========================================================================
  // SYSTEM 4: BHRIGU NANDI NADI (R.G. RAO)
  // =========================================================================
  const bnnPeriod = buildBnnDashaPeriodAnalysis({
    natalPlanets: natalChart.planets,
    birthDateIso,
    transitDateIso: startDateIso,
    transitPlanets: startTransitInfos,
  });
  const bnnStruct = natalChart.phase4.nadi.bnnStructural ?? computeBnnNatalStructure(natalChart.planets);

  // Check if Jupiter Round or Saturn Round contacts any of the domain's BNN Karakas
  const jupContactedDomain = bnnPeriod.jupiterRound.contactedNatalKarakas.filter((c) =>
    spec.bnnKarakas.includes(c.planet),
  );
  const satContactedDomain = bnnPeriod.saturnRound.contactedNatalKarakas.filter((c) =>
    spec.bnnKarakas.includes(c.planet),
  );
  // Also check natal neighborhood of primary BNN karaka
  const primaryBnnKaraka = spec.bnnKarakas[0];
  const karakaHood = bnnStruct.karakaNeighborhoods.find((k) => k.karaka === primaryBnnKaraka);
  const beneficNeighbors = karakaHood
    ? [...karakaHood.conjunct, ...karakaHood.trinalPartners, ...karakaHood.secondAhead].filter((p) =>
        ['Jupiter', 'Venus', 'Mercury', 'Moon', 'Sun'].includes(p),
      )
    : [];
  const hardNeighbors = karakaHood
    ? [...karakaHood.conjunct, ...karakaHood.twelfthBehind].filter((p) => ['Rahu', 'Ketu', 'Mars'].includes(p))
    : [];

  let bnnScore = 50;
  bnnScore += Math.min(20, jupContactedDomain.length * 12);
  bnnScore += Math.min(16, satContactedDomain.length * 10);
  bnnScore += Math.min(10, beneficNeighbors.length * 4);
  bnnScore -= Math.min(12, hardNeighbors.length * 5);
  if (bnnStruct.parivartanas.some((pv) => spec.bnnKarakas.includes(pv.planetA) || spec.bnnKarakas.includes(pv.planetB))) {
    bnnScore += 6;
  }
  bnnScore = Math.max(20, Math.min(94, Math.round(bnnScore)));

  const bnnAssessment: SynthesisTechniqueAssessment = {
    id: 'bnn',
    systemName: 'Bhrigu Nandi Nadi (R.G. Rao)',
    traditionLabel: 'R.G. Rao · 12-Yr Jupiter & 30-Yr Saturn Rounds',
    stance: scoreToStance(bnnScore),
    score: bnnScore,
    headline:
      jupContactedDomain.length > 0 || satContactedDomain.length > 0
        ? `${bnnPeriod.jupiterRound.roundLabel} & ${bnnPeriod.saturnRound.roundLabel} activate ${spec.bnnKarakas.join('/')}`
        : `Natal ${primaryBnnKaraka} neighborhood sets baseline while transit rounds focus on companion Karakas`,
    evidencePoints: [
      `${bnnPeriod.jupiterRound.roundLabel} (${bnnPeriod.jupiterRound.transitSignName}): ${jupContactedDomain.length > 0 ? `Activates ${jupContactedDomain.map((c) => `${c.planet} (${c.relation})`).join(', ')}` : 'No direct 1-5-9/2/7 contact on primary domain Karakas on start date'}.`,
      `${bnnPeriod.saturnRound.roundLabel} (${bnnPeriod.saturnRound.transitSignName}): ${satContactedDomain.length > 0 ? `Activates ${satContactedDomain.map((c) => `${c.planet} (${c.relation})`).join(', ')}` : 'Operates on secondary Karakas on start date'}.`,
      karakaHood
        ? `Natal ${primaryBnnKaraka} (${karakaHood.karakaTitle}) in ${karakaHood.signName}: ${karakaHood.summary}`
        : bnnStruct.saturnVocationProfile,
    ],
    conflictOrCaveat:
      hardNeighbors.length > 0
        ? `Natal ${primaryBnnKaraka} carries ${hardNeighbors.join('/')} pressure (R.G. Rao Destiny Modifier), rewarding patient, self-made execution over shortcuts.`
        : null,
    citations: [
      'R.G. Rao — Bhrigu Nandi Nadi (12-Year Jupiter & 30-Year Saturn Rounds, Karaka Neighborhoods & Parivartana)',
    ],
  };

  // =========================================================================
  // SYSTEM 5: NAADI ASTROLOGY: TRANSIT SECRETS (SATYANARAYANA NAIK)
  // =========================================================================
  const slowIds: PlanetId[] = ['Jupiter', 'Saturn', 'Rahu', 'Ketu'];
  const beneficLinks: string[] = [];
  const modifierLinks: string[] = [];

  for (const tid of slowIds) {
    const t = byTransitId.get(tid);
    if (!t) continue;
    for (const nk of spec.bnnKarakas) {
      const natalP = byNatalId.get(nk);
      if (!natalP) continue;
      const dist = getSignDist(t.signIndex, natalP.signIndex);
      let relName: string | null = null;
      if (dist === 1) relName = 'Conjunction (1st)';
      else if (dist === 5 || dist === 9) relName = 'Directional Trine (5th/9th)';
      else if (dist === 7) relName = '7th Axis Opposition';
      else if (dist === 2) relName = '2nd Forward Push';
      else if (dist === 12) relName = '12th Rear Pull';
      else if (t.isRetrograde && getSignDist((t.signIndex + 11) % 12, natalP.signIndex) === 1) {
        relName = 'Retrograde Rear-Sign Reach';
      }

      if (relName) {
        const desc = `Transit ${tid}${t.isRetrograde ? ' (R)' : ''} in ${t.signName} → Natal ${nk} (${relName})`;
        if (tid === 'Jupiter' || (tid === 'Saturn' && (dist === 1 || dist === 5 || dist === 9 || dist === 2))) {
          beneficLinks.push(desc);
        } else {
          modifierLinks.push(desc);
        }
      }
    }
  }

  let naadiScore = 50 + Math.min(28, beneficLinks.length * 10) - Math.min(20, modifierLinks.length * 7);
  if (beneficLinks.length >= 2 && modifierLinks.length === 0) naadiScore += 8;
  naadiScore = Math.max(18, Math.min(94, Math.round(naadiScore)));

  const naadiAssessment: SynthesisTechniqueAssessment = {
    id: 'naadi_transits',
    systemName: 'Naadi Transit Secrets',
    traditionLabel: 'Satyanarayana Naik · Simultaneous Slow-Planet Linkages',
    stance: scoreToStance(naadiScore),
    score: naadiScore,
    headline:
      beneficLinks.length > 0 && modifierLinks.length === 0
        ? `${beneficLinks.length} supportive slow-planet linkage(s) activate ${spec.bnnKarakas.join('/')}`
        : beneficLinks.length > 0 && modifierLinks.length > 0
          ? `Mixed Naadi transits: growth linkages coexist with Rahu/Ketu/Saturn adjustment cues`
          : modifierLinks.length > 0
            ? `Rahu/Ketu/Retrograde Destiny Modifiers urge measured pacing on ${spec.shortLabel}`
            : `Slow-planet Naadi transits are quiet on ${startDateIso}; check upcoming monthly shifts`,
    evidencePoints: [
      `Supportive slow-planet contacts on ${startDateIso}: ${beneficLinks.length > 0 ? beneficLinks.join('; ') : 'None directly active on start date'}.`,
      `Destiny Modifier / testing linkages (Rahu, Ketu, 12th/7th): ${modifierLinks.length > 0 ? modifierLinks.join('; ') : 'Clear of nodal/testing overlays on start date'}.`,
      `Bhrigu Bindu (${natalChart.phase4.nadi.bhriguBindu.signName} ${natalChart.phase4.nadi.bhriguBindu.degreeFormatted}) serves as an extra milestone trigger whenever Jupiter or Saturn crosses ${natalChart.phase4.nadi.bhriguBindu.signName}.`,
    ],
    conflictOrCaveat:
      modifierLinks.length > 0
        ? `Per Satyanarayana Naik (Naadi Transit Secrets), nodal or 12th-house contacts modify the path—verify paperwork, avoid haste, and treat shifts as constructive redirection.`
        : null,
    citations: [
      'Satyanarayana Naik — Naadi Astrology: Transit Secrets (1-5-9, 2/12, Retrograde Rear-Sign & Destiny Modifiers)',
    ],
  };

  // =========================================================================
  // SYSTEM 6: TAJIKA VARSHAPHALA & ASHTAKAVARGA GOCHARA
  // =========================================================================
  const tajikaDomain = tajikaVarshaphala?.annualReport.domainForecasts.find(
    (d) => d.id === spec.tajikaDomainId,
  );
  const jupBav = jupT?.bavBindus ?? 4;
  const satBav = satT?.bavBindus ?? 4;
  const jupSav = jupT?.savBindus ?? 28;
  const satSav = satT?.savBindus ?? 28;

  let tajikaScore = 50;
  if (tajikaDomain) {
    if (tajikaDomain.rating === 'Strong') tajikaScore += 22;
    else if (tajikaDomain.rating === 'Supportive') tajikaScore += 12;
    else if (tajikaDomain.rating === 'Caution') tajikaScore -= 16;
  }
  if (jupBav >= 5) tajikaScore += 8;
  else if (jupBav <= 3) tajikaScore -= 7;
  if (satBav >= 5) tajikaScore += 6;
  else if (satBav <= 2) tajikaScore -= 7;
  if (jupSav >= 30) tajikaScore += 4;
  if (jupT?.vedhaNote || satT?.vedhaNote) tajikaScore -= 6;
  tajikaScore = Math.max(16, Math.min(95, Math.round(tajikaScore)));

  const tajikaAssessment: SynthesisTechniqueAssessment = {
    id: 'tajika_ashtakavarga',
    systemName: 'Tajika Varshaphala & Ashtakavarga',
    traditionLabel: 'Tajika Nilakanthi · BPHS Ch. 66–72 Gochara',
    stance: scoreToStance(tajikaScore),
    score: tajikaScore,
    headline: tajikaDomain
      ? `${tajikaVarshaphala?.varshaYear} Varshaphala rates ${tajikaDomain.title} as "${tajikaDomain.rating}" (Jupiter BAV ${jupBav}/8, Saturn BAV ${satBav}/8)`
      : `Ashtakavarga transit support: Jupiter BAV ${jupBav}/8 (SAV ${jupSav}), Saturn BAV ${satBav}/8 (SAV ${satSav})`,
    evidencePoints: [
      tajikaVarshaphala
        ? `Varshaphala ${tajikaVarshaphala.varshaYear}: Varsheshwara ${tajikaVarshaphala.varsheshwara.planet} (PVB ${tajikaVarshaphala.varsheshwara.panchaVargiyaBala.toFixed(1)}), Muntha in ${tajikaVarshaphala.muntha.signName} (H${tajikaVarshaphala.muntha.varshaHouse}, ${tajikaVarshaphala.muntha.quality}).`
        : 'Annual Solar Return chart unavailable for requested year; evaluating Ashtakavarga Gochara directly.',
      tajikaDomain
        ? `Annual domain reading: ${tajikaDomain.headline}`
        : `Jupiter transits ${jupT?.signName ?? '—'} (BAV ${jupBav}/8, SAV ${jupSav}) and Saturn transits ${satT?.signName ?? '—'} (BAV ${satBav}/8, SAV ${satSav}).`,
      `Ashtakavarga Gochara (BPHS Ch. 66–72): Jupiter BAV ${jupBav}/8 (SAV ${jupSav}, ${jupT?.gocharaVerdict ?? 'Neutral'})${jupT?.vedhaNote ? ` · ${jupT.vedhaNote}` : ''}; Saturn BAV ${satBav}/8 (SAV ${satSav}, ${satT?.gocharaVerdict ?? 'Neutral'})${satT?.vedhaNote ? ` · ${satT.vedhaNote}` : ''}.`,
    ],
    conflictOrCaveat:
      jupBav <= 3 || satBav <= 2 || Boolean(jupT?.vedhaNote)
        ? `Low Ashtakavarga Bindus (≤3) or active Gochara Vedha can delay external ease even when Dasha promise is strong.`
        : null,
    citations: [
      'Tajika Nilakanthi (Varshaphala Varsheshwara, Muntha, Sahams & Tajika Yogas)',
      'Brihat Parasara Hora Sastra Vol. 2 Ch. 66–72 (Ashtakavarga BAV/SAV) & Phaladeepika Ch. 26 (Vedha)',
    ],
  };

  // =========================================================================
  // FUTURE HORIZON MONTHLY TIMELINE SCANNER (6 / 12 / 24 MONTHS)
  // =========================================================================
  const horizonTimeline: SynthesisHorizonCheckpoint[] = monthlySamples.map((sample) => {
    const dash = resolveActiveDashasAtDate(natalChart, sample.dateIso);
    const mdP = dash.vimMd ? extractPlanetFromDashaLord(dash.vimMd.lord, dash.vimMd.subLabel) : null;
    const adP = dash.vimAd ? extractPlanetFromDashaLord(dash.vimAd.lord, dash.vimAd.subLabel) : null;
    const pdP = dash.vimPd ? extractPlanetFromDashaLord(dash.vimPd.lord, dash.vimPd.subLabel) : null;
    const mById = new Map<PlanetId, TransitPlanetOverlay>(sample.transitOverlays.map((o) => [o.id, o]));
    const jup = mById.get('Jupiter');
    const sat = mById.get('Saturn');
    const rahu = mById.get('Rahu');

    // Check if active Vimshottari MD, AD, or PD lord transits 22nd Drekkana or 55th/64th/73rd/88th/108th Navamsha this month
    const monthlySensitiveHits: string[] = [];
    let monthlySevereHit = false;
    let monthlyPressureHit = false;
    let monthlyBhagyodayaHit = false;
    for (const [roleTag, pid] of [
      ['MD', mdP],
      ['AD', adP],
      ['PD', pdP],
    ] as Array<[string, PlanetId | null]>) {
      if (!pid) continue;
      const ov = mById.get(pid);
      if (!ov) continue;
      const zHits = getTransitSensitiveZoneLabels(ov.longitude, natalSensitivePoints);
      for (const zh of zHits) {
        monthlySensitiveHits.push(`${roleTag} ${pid} in ${zh}`);
        if (zh.startsWith('22nd') || zh.startsWith('64th') || (zh.startsWith('88th') && pid !== 'Jupiter')) {
          monthlySevereHit = true;
        } else if (zh.startsWith('73rd')) {
          monthlyBhagyodayaHit = true;
        } else {
          monthlyPressureHit = true;
        }
      }
    }

    // Check KP Gochara Star/Sub match for Jupiter or active AD lord
    const kpCheckIds = Array.from(new Set(['Jupiter', adP, mdP].filter(Boolean) as PlanetId[]));
    let kpTransitMatch = false;
    for (const pid of kpCheckIds) {
      const ov = mById.get(pid);
      if (!ov) continue;
      const kl = resolveKpLords(ov.longitude);
      const starH = getKpSigHouses(kl.starLord);
      const subH = getKpSigHouses(kl.subLord);
      if (
        starH.some((h) => spec.kpFormulaHouses.includes(h)) &&
        subH.some((h) => spec.kpFormulaHouses.includes(h))
      ) {
        kpTransitMatch = true;
        break;
      }
    }

    // Check K.N. Rao Double Transit on primary house or primary house lord
    const jHit =
      jup !== undefined &&
      (jup.signIndex === primaryHouseSignIdx ||
        getParashariAspectedSigns('Jupiter', jup.signIndex).includes(primaryHouseSignIdx) ||
        (primaryLordPos !== undefined &&
          (jup.signIndex === primaryLordPos.signIndex ||
            getParashariAspectedSigns('Jupiter', jup.signIndex).includes(primaryLordPos.signIndex))));
    const sHit =
      sat !== undefined &&
      (sat.signIndex === primaryHouseSignIdx ||
        getParashariAspectedSigns('Saturn', sat.signIndex).includes(primaryHouseSignIdx) ||
        (primaryLordPos !== undefined &&
          (sat.signIndex === primaryLordPos.signIndex ||
            getParashariAspectedSigns('Saturn', sat.signIndex).includes(primaryLordPos.signIndex))));
    const doubleTransitActive = jHit && sHit;

    // Check Naadi slow-planet contact onto domain BNN karakas
    let naadiPos = 0;
    let naadiHard = 0;
    for (const nk of spec.bnnKarakas) {
      const np = byNatalId.get(nk);
      if (!np) continue;
      if (jup && [1, 2, 5, 7, 9].includes(getSignDist(jup.signIndex, np.signIndex))) naadiPos++;
      if (sat && [1, 5, 9, 2].includes(getSignDist(sat.signIndex, np.signIndex))) naadiPos++;
      if (rahu && [1, 5, 9, 7, 12].includes(getSignDist(rahu.signIndex, np.signIndex))) naadiHard++;
    }

    // Check active Vimshottari AD KP overlap using canonical 4-step hierarchy
    const adMatchesDomain = Boolean(
      adP && getKpSigHouses(adP).some((h) => spec.kpFormulaHouses.includes(h)),
    );

    const jb = jup?.bavBindus ?? 4;
    const sb = sat?.bavBindus ?? 4;

    let wScore = 48;
    if (adMatchesDomain) wScore += 12;
    if (kpTransitMatch) wScore += 12;
    if (doubleTransitActive) wScore += 12;
    else if (jHit || sHit) wScore += 4;
    if (jb >= 5) wScore += 6;
    else if (jb <= 3) wScore -= 5;
    if (sb >= 5) wScore += 4;
    else if (sb <= 2) wScore -= 5;
    wScore += Math.min(10, naadiPos * 5);
    wScore -= Math.min(10, naadiHard * 5);
    if (monthlySevereHit) wScore -= 16;
    else if (monthlyBhagyodayaHit) wScore += 7;
    else if (monthlyPressureHit) wScore -= 5;
    wScore = Math.max(12, Math.min(96, Math.round(wScore)));

    const rating: SynthesisHorizonCheckpoint['rating'] =
      monthlySevereHit && wScore < 58
        ? 'Caution'
        : wScore >= 72
          ? 'Peak Window'
          : wScore >= 58
            ? 'Supportive'
            : wScore >= 44
              ? 'Mixed'
              : 'Caution';

    const naadiLinkNote =
      monthlySevereHit
        ? `Sensitive zone: ${monthlySensitiveHits.slice(0, 2).join('; ')}`
        : monthlyBhagyodayaHit
          ? `Fortune pivot: ${monthlySensitiveHits.slice(0, 2).join('; ')}`
          : monthlyPressureHit
            ? `Pressure point: ${monthlySensitiveHits.slice(0, 2).join('; ')}`
            : naadiPos > 0 && naadiHard === 0
              ? `Jupiter/Saturn link ${spec.bnnKarakas[0]}`
              : naadiPos > 0 && naadiHard > 0
                ? `Support + Rahu modifier`
                : naadiHard > 0
                  ? `Nodal adjustment active`
                  : `Quiet slow-planet phase`;

    const summary =
      monthlySevereHit
        ? `Extra pacing cue (${monthlySensitiveHits.join('; ')}): Active Dasha lord crosses a sensitive turning point (22nd Drekkana, 64th Navamsha, or 88th Navamsha). Prioritize steady health routines, clear documentation, and unhurried choices before making large commitments.`
        : monthlyBhagyodayaHit
          ? `73rd Navamsha Fortune Pivot (${monthlySensitiveHits.join('; ')}): Supportive rise-of-fortune window aligning your D-1 9th house of luck with your D-9 destiny core—strong timing for thoughtful growth steps.`
          : monthlyPressureHit
            ? `Navamsha Checkpoint (${monthlySensitiveHits.join('; ')}): Active Dasha lord activates your 55th (partnership), 88th (course correction), or 108th (closure) Navamsha—verify alliances, budgets, and transition plans carefully.`
            : rating === 'Peak Window'
              ? `Strong convergence (${doubleTransitActive ? 'Double Transit + ' : ''}${kpTransitMatch ? 'KP Gochara + ' : ''}active ${dash.vimLabel})—ideal window for decisive action.`
              : rating === 'Supportive'
                ? `Constructive momentum under ${dash.vimLabel}; Jupiter in ${jup?.signName ?? '—'} (BAV ${jb}/8) supports steady execution.`
                : rating === 'Mixed'
                  ? `Split signals—advance preparations and documentation while verifying commitments carefully.`
                  : `Consolidation & steadiness month—avoid impulsive leaps and protect liquidity, rest, and core routines.`;

    return {
      monthLabel: sample.monthLabel,
      dateIso: sample.dateIso,
      vimshottariLabel: dash.vimLabel,
      charaLabel: dash.charaLabel,
      jupiterSign: `${jup?.signName ?? '—'}${jup?.isRetrograde ? ' (R)' : ''}`,
      saturnSign: `${sat?.signName ?? '—'}${sat?.isRetrograde ? ' (R)' : ''}`,
      rahuSign: rahu?.signName ?? '—',
      kpTransitMatch,
      doubleTransitActive,
      bavScoreNote: `Jup ${jb}/8 · Sat ${sb}/8`,
      naadiLinkNote,
      windowScore: wScore,
      rating,
      summary,
    };
  });

  const peakWindows = horizonTimeline
    .filter((w) => w.rating === 'Peak Window' || w.rating === 'Supportive')
    .sort((a, b) => b.windowScore - a.windowScore)
    .slice(0, 3)
    .map((w) => {
      const parts = [
        w.vimshottariLabel && w.vimshottariLabel !== '—' ? w.vimshottariLabel : null,
        w.bavScoreNote,
        w.doubleTransitActive ? 'Double Transit' : null,
        w.kpTransitMatch ? 'KP Gochara' : null,
      ].filter(Boolean);
      return {
        monthLabel: w.monthLabel,
        reason: `${w.rating} (${w.windowScore}/100): ${parts.join(' · ')}`,
      };
    });

  const cautionWindows = horizonTimeline
    .filter((w) => w.rating === 'Caution' || w.rating === 'Mixed')
    .sort((a, b) => a.windowScore - b.windowScore)
    .slice(0, 3)
    .map((w) => {
      const parts = [
        w.vimshottariLabel && w.vimshottariLabel !== '—' ? w.vimshottariLabel : null,
        w.naadiLinkNote,
      ].filter(Boolean);
      return {
        monthLabel: w.monthLabel,
        reason: `${w.rating} (${w.windowScore}/100): ${parts.join(' · ')}`,
      };
    });

  // =========================================================================
  // CROSS-SYSTEM AGREEMENT VS. CONFLICT ARBITRATION & GUARDRAIL
  // =========================================================================
  const allAssessments: SynthesisTechniqueAssessment[] = [
    bphsAssessment,
    kpAssessment,
    jaiminiAssessment,
    bnnAssessment,
    naadiAssessment,
    tajikaAssessment,
  ];

  const supportingSystems = allAssessments.filter((a) => a.stance === 'Supports');
  const conflictingOrMixedSystems = allAssessments.filter((a) => a.stance !== 'Supports');

  const supportingCount = supportingSystems.length;
  const mixedCount = allAssessments.filter((a) => a.stance === 'Mixed').length;
  const conflictingCount = allAssessments.filter((a) => a.stance === 'Conflicts / Cautions').length;
  const inconclusiveCount = allAssessments.filter((a) => a.stance === 'Inconclusive').length;

  const avgScore = Math.round(
    allAssessments.reduce((acc, a) => acc + a.score, 0) / allAssessments.length,
  );

  // Birth-Time Sensitivity Guardrail:
  // If D-1 Lagna crosses a sign boundary within ±uncertaintyMinutes, house-based systems
  // (Parashari functional lordships, KP Cuspal Sub-Lords, Divisional charts, Arudhas) flip!
  const birthTimeGuardrailTriggered =
    spec.requiresPreciseLagna && natalChart.sensitivity.verdict === 'High boundary sensitivity';

  let verdict: SynthesisVerdict;
  let verdictReason: string;
  let cannotJudgeReason: string | null = null;
  let consensusLabel: SynthesisResult['agreementSummary']['consensusLabel'];
  let agreementNarrative: string;

  if (birthTimeGuardrailTriggered) {
    verdict = 'Cannot be judged';
    cannotJudgeReason = `Birth-time sensitivity guardrail triggered: ${natalChart.sensitivity.summary} Because ${spec.shortLabel} relies on exact D-1 house lordships, KP Cuspal Sub-Lords, and ${spec.domainVarga}, Siddhanta refuses to fabricate false certainty until the birth time is verified or rectified. The provisional 6-system breakdown below assumes the unrectified input time.`;
    verdictReason = cannotJudgeReason;
    consensusLabel = 'Cannot Be Judged Reliably';
    agreementNarrative = `Provisional count at unrectified time shows ${supportingCount} supporting, ${mixedCount} mixed, and ${conflictingCount} cautioning systems, but D-1 Lagna boundary uncertainty overrides a final verdict.`;
  } else if (
    (supportingCount >= 2 && conflictingCount >= 2) ||
    (supportingCount === conflictingCount && supportingCount >= 1) ||
    (supportingCount === 0 && conflictingCount <= 1 && avgScore >= 44) ||
    (avgScore >= 45 && avgScore <= 57)
  ) {
    verdict = 'Mixed';
    consensusLabel = 'Split / Conflicting Signals';
    verdictReason = `Cross-system signals are genuinely split (${supportingCount} supporting, ${mixedCount} mixed, ${conflictingCount} cautioning). Rather than masking the disagreement, inspect the Agreement vs. Conflict breakdown and target the specific peak months below.`;
    agreementNarrative = `${supportingSystems.map((s) => s.systemName).join(', ') || 'No system'} favor ${spec.shortLabel}, while ${conflictingOrMixedSystems.map((s) => s.systemName).join(', ')} urge caution or conditional pacing.`;
  } else if (supportingCount >= 4 && avgScore >= 66) {
    verdict = 'Favorable';
    consensusLabel = 'Strong Cross-System Agreement';
    verdictReason = `Strong multi-tradition alignment (${supportingCount} of 6 classical systems supporting, composite ${avgScore}/100) backs ${spec.shortLabel} across this ${horizonMonths}-month horizon.`;
    agreementNarrative = `${supportingSystems.map((s) => s.systemName).join(', ')} converge positively, with ${conflictingCount === 0 ? 'no major opposing system' : `${conflictingCount} system(s) noting secondary caveats`}.`;
  } else if (supportingCount >= 3 || (supportingCount >= 1 && avgScore >= 58)) {
    verdict = 'Moderately Favorable';
    consensusLabel = 'Moderate Agreement';
    verdictReason = `Constructive net lean (${supportingCount} supporting, ${mixedCount} mixed, ${conflictingCount} cautioning; composite ${avgScore}/100). Progress is achievable when timed with the supportive monthly windows.`;
    agreementNarrative = `Majority support comes from ${supportingSystems.map((s) => s.systemName).join(', ') || 'balanced mid-range indicators'}, tempered by practical caveats in ${conflictingOrMixedSystems.map((s) => s.systemName).join(', ') || 'none'}.`;
  } else {
    verdict = 'Challenging';
    consensusLabel = conflictingCount >= 4 ? 'Strong Cross-System Agreement' : 'Split / Conflicting Signals';
    verdictReason = `Multiple classical systems (${conflictingCount} cautioning, ${mixedCount} mixed; composite ${avgScore}/100) recommend patience, preparation, and consolidation on ${spec.shortLabel} rather than forced expansion right now.`;
    agreementNarrative = `Cautionary signals dominate across ${conflictingOrMixedSystems.map((s) => s.systemName).join(', ')}. Use this phase for groundwork and ethical self-alignment.`;
  }

  const allCitations = Array.from(
    new Set([
      ...allAssessments.flatMap((a) => a.citations),
      remediesPlan.ishtaDevata.citation,
      'BPHS Vol. 2 Ch. 84 (Ethical Shanti, Mantra & Dana)',
    ]),
  );

  return {
    queryId,
    questionText: routed.questionText,
    matchedDomainId: spec.id,
    matchedDomainLabel: spec.label,
    routingConfidence: routed.routingConfidence,
    startDateIso,
    endDateIso,
    horizonMonths,
    ayanamsaName,
    timezoneLabel,
    verdict,
    verdictReason,
    cannotJudgeReason,
    birthTimeGuardrailTriggered,
    birthTimeSensitivityNote: natalChart.sensitivity.summary,
    overallScore: birthTimeGuardrailTriggered ? null : avgScore,
    agreementSummary: {
      supportingCount,
      mixedCount,
      conflictingCount,
      inconclusiveCount,
      consensusLabel,
      agreementNarrative,
    },
    supportingSystems,
    conflictingOrMixedSystems,
    allAssessments,
    activeDashaSnapshot: {
      vimshottari: activeDashas.vimLabel,
      chara: activeDashas.charaLabel,
      yogini: activeDashas.yoginiLabel,
      applicableConditionalDashas: activeDashas.applicableConditionals,
    },
    rulingPlanetsCheck,
    horizonTimeline,
    peakWindows,
    cautionWindows,
    remediesPlan,
    allCitations,
    ethicsDisclaimer,
  };
}
