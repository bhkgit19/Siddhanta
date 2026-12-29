import type {
  CalculationResult,
  DignityLevel,
  PlanetId,
  SevenPlanetId,
  SpecialPointInfo,
  TaraAndSensitivePointsResult,
  VargaChartData,
  VargaId,
  YogaResult,
} from '../shared/types.ts';
import { SIGNS, angularDistance, evaluateDignity, normalizeDegrees } from './parashari.ts';
import {
  evaluatePlanetSensitiveRole,
  resolveSensitivePointsFromCalc,
} from './sensitivePoints.ts';
import { classifyBphsFunctionalNature } from './bphsDashaRules.ts';
import {
  detectPlanetaryWars,
  planetAspectsSign,
  type PlanetaryWarStatus,
} from './kpPredictiveRules.ts';

export type PredictionThemeGroup =
  | 'Core Life & Growth'
  | 'Career & Finances'
  | 'Love, Marriage & Family'
  | 'Home, Comfort & Heritage';

export type PredictionOutlookTone =
  | 'Naturally Supportive'
  | 'Steady with Effort'
  | 'Growth Through Experience';

export interface DivisionalPredictionChapter {
  vargaId: VargaId;
  chapterNumber: number;
  themeGroup: PredictionThemeGroup;
  plainTitle: string;
  chartLabel: string;
  shortScope: string;
  outlookTone: PredictionOutlookTone;
  isActiveNow: boolean;
  headline: string;
  detailedParagraphs: string[];
  keyStrengths: string[];
  watchOuts: string[];
  practicalTip: string;
  technicalBasis: string;
  parashariSummary?: string;
}

export interface GeneralPredictionsReport {
  personName: string;
  overviewHeadline: string;
  overviewParagraphs: string[];
  currentPhaseSummary: string;
  highlightedAreas: string[];
  lifeHighlights: Array<{
    label: string;
    value: string;
  }>;
  birthPanchangSummary: string;
  parashariInsights: Array<{
    label: string;
    summary: string;
    detail: string;
  }>;
  planetaryConditionInsights: Array<{
    label: string;
    summary: string;
    detail: string;
  }>;
  sensitiveInsights: Array<{
    label: string;
    summary: string;
    detail: string;
  }>;
  chapters: DivisionalPredictionChapter[];
}

export const PREDICTION_THEME_GROUPS: PredictionThemeGroup[] = [
  'Core Life & Growth',
  'Career & Finances',
  'Love, Marriage & Family',
  'Home, Comfort & Heritage',
];

const SHODASHAVARGA_ORDER: VargaId[] = [
  'D1',
  'D9',
  'D10',
  'D2',
  'D4',
  'D7',
  'D12',
  'D3',
  'D24',
  'D16',
  'D27',
  'D30',
  'D20',
  'D40',
  'D45',
  'D60',
];

const SIGN_ELEMENTS: Record<number, 'fire' | 'earth' | 'air' | 'water'> = {
  0: 'fire',
  1: 'earth',
  2: 'air',
  3: 'water',
  4: 'fire',
  5: 'earth',
  6: 'air',
  7: 'water',
  8: 'fire',
  9: 'earth',
  10: 'air',
  11: 'water',
};

const SIGN_MODES: Record<number, 'mover' | 'builder' | 'adapter'> = {
  0: 'mover',
  1: 'builder',
  2: 'adapter',
  3: 'mover',
  4: 'builder',
  5: 'adapter',
  6: 'mover',
  7: 'builder',
  8: 'adapter',
  9: 'mover',
  10: 'builder',
  11: 'adapter',
};

const SIGN_STYLE_TRAITS: Record<
  number,
  {
    tone: string;
    personalityPhrase: string;
    approachPhrase: string;
    careStyle: string;
    workStyle: string;
    moneyStyle: string;
    homeStyle: string;
    learningStyle: string;
    spiritualStyle: string;
    energyStyle: string;
  }
> = {
  0: {
    tone: 'bold and self-starting',
    personalityPhrase: 'direct, energetic, and happiest when taking initiative rather than waiting on others',
    approachPhrase: 'jumping in quickly, learning by doing, and trusting your own courage',
    careStyle: 'protective, warm-hearted, and straightforward in how you show affection',
    workStyle: 'independent roles, fast-moving projects, or leadership where quick decisions matter',
    moneyStyle: 'active earning through bold effort, though impulse purchases benefit from a cooling-off pause',
    homeStyle: 'an active, lively household where everyone has space to move and pursue goals',
    learningStyle: 'hands-on practice, lively debate, and solving concrete challenges rather than rote memorization',
    spiritualStyle: 'active service, physical discipline, and staying true to personal honesty',
    energyStyle: 'high bursts of drive that thrive on regular movement and healthy outlets for restlessness',
  },
  1: {
    tone: 'steady and dependable',
    personalityPhrase: 'calm, grounded, and loyal—someone others rely on when life feels uncertain',
    approachPhrase: 'building patiently step by step and valuing lasting quality over quick trends',
    careStyle: 'devoted, comforting, and expressed through steady presence and practical care',
    workStyle: 'reliable organizations, finance, craft, design, or leadership built on long-term trust',
    moneyStyle: 'patient wealth building, saving steadily, and preferring tangible, secure investments',
    homeStyle: 'a peaceful, tasteful home filled with good food, comfort, and familiar routines',
    learningStyle: 'absorbing knowledge deeply at your own pace and applying it in practical, lasting ways',
    spiritualStyle: 'gratitude, nature, music, and quiet everyday consistency',
    energyStyle: 'strong physical endurance that responds best to steady sleep, wholesome food, and unhurried pacing',
  },
  2: {
    tone: 'curious and adaptable',
    personalityPhrase: 'quick-minded, expressive, and naturally able to connect different people and ideas',
    approachPhrase: 'asking good questions, staying flexible, and finding clever solutions',
    careStyle: 'friendly, communicative, and happiest when there is lively conversation and shared curiosity',
    workStyle: 'communication, teaching, writing, trade, technology, consulting, or multi-skilled roles',
    moneyStyle: 'earning from multiple skills or income streams while remembering to organize long-term savings',
    homeStyle: 'a bright, welcoming space with books, conversation, and room for hobbies or visitors',
    learningStyle: 'wide reading, discussion, writing, and picking up new tools faster than most',
    spiritualStyle: 'reading wisdom texts, thoughtful reflection, and sharing helpful ideas with others',
    energyStyle: 'an active nervous system that stays freshest when you unplug from screens and rest your mind',
  },
  3: {
    tone: 'caring and intuitive',
    personalityPhrase: 'warm, protective, and deeply tuned in to the feelings and needs of the people around you',
    approachPhrase: 'trusting your gut instincts, nurturing trust, and creating safety before taking big leaps',
    careStyle: 'deeply loyal, affectionate, and committed to making loved ones feel truly cherished',
    workStyle: 'people-centered leadership, healthcare, hospitality, counseling, real estate, or public service',
    moneyStyle: 'protecting family security first and growing resources steadily through careful stewardship',
    homeStyle: 'a warm emotional sanctuary where family bonds, memories, and hospitality come first',
    learningStyle: 'remembering stories, emotions, and real-life human contexts with remarkable clarity',
    spiritualStyle: 'heartfelt devotion, kindness toward family and guests, and quiet inner reflection',
    energyStyle: 'closely linked to emotional peace—calm surroundings and restful sleep quickly recharge your body',
  },
  4: {
    tone: 'confident and generous',
    personalityPhrase: 'warm-hearted, dignified, and naturally drawn to taking responsibility and inspiring others',
    approachPhrase: 'leading with heart, setting clear standards, and standing proudly behind your word',
    careStyle: 'generous, loyal, and deeply appreciative of mutual respect and warmth',
    workStyle: 'leadership, management, public roles, creative direction, or any field where you own the vision',
    moneyStyle: 'generous with loved ones while aiming for respectable, dignified income and status',
    homeStyle: 'a proud, sunlit home that reflects warmth, hospitality, and strong family values',
    learningStyle: 'mastering the big picture and shining when presenting, mentoring, or teaching others',
    spiritualStyle: 'living with honor, self-respect, generosity, and protecting those who depend on you',
    energyStyle: 'strong natural vitality that stays brightest when you balance hard work with play and rest',
  },
  5: {
    tone: 'thoughtful and practical',
    personalityPhrase: 'observant, helpful, and skilled at noticing details that others overlook',
    approachPhrase: 'organizing carefully, improving systems, and solving problems with calm common sense',
    careStyle: 'attentive, supportive, and shown through thoughtful everyday actions that make life easier',
    workStyle: 'analysis, healthcare, engineering, accounting, operations, editing, or specialized craft',
    moneyStyle: 'careful budgeting, sensible planning, and steady financial progress with very little waste',
    homeStyle: 'a clean, orderly, functional space where clutter stays low and daily routines run smoothly',
    learningStyle: 'structured study, clear logic, and breaking complex subjects into simple, workable steps',
    spiritualStyle: 'quiet service, everyday mindfulness, and doing ordinary duties with genuine care',
    energyStyle: 'sensitive to daily habits—clean nutrition, walking, and managing worry keep you feeling your best',
  },
  6: {
    tone: 'balanced and diplomatic',
    personalityPhrase: 'fair-minded, gracious, and naturally gifted at bringing harmony to people and surroundings',
    approachPhrase: 'weighing both sides carefully, building partnerships, and seeking win-win outcomes',
    careStyle: 'affectionate, considerate, and deeply committed to equality, companionship, and peace',
    workStyle: 'partnerships, law, negotiation, design, advisory roles, client relations, or public diplomacy',
    moneyStyle: 'growing wealth through collaborations, fair deals, and balancing enjoyment with sensible reserves',
    homeStyle: 'a harmonious, aesthetically pleasing space where beauty and calm conversation set the tone',
    learningStyle: 'comparing perspectives, discussing ideas with peers, and connecting art with logic',
    spiritualStyle: 'fairness, compassion, inner balance, and bringing peace where there is friction',
    energyStyle: 'thrives on balance—avoiding extremes in work or stress keeps your body and mood steady',
  },
  7: {
    tone: 'deep and resilient',
    personalityPhrase: 'determined, private, and quietly strong—capable of handling intense challenges without giving up',
    approachPhrase: 'looking beneath the surface, keeping your own counsel, and transforming obstacles into strength',
    careStyle: 'intensely loyal, deeply protective, and valuing complete honesty over surface-level small talk',
    workStyle: 'research, investigation, medicine, finance, strategy, crisis management, or deep specialist work',
    moneyStyle: 'resourceful with long-term planning, shared assets, or turnarounds, thriving when keeping finances private and disciplined',
    homeStyle: 'a quiet, private retreat where you can fully unwind and recharge away from outside noise',
    learningStyle: 'deep-dive research, uncovering hidden patterns, and mastering complex subjects from the ground up',
    spiritualStyle: 'inner transformation, quiet contemplation, and turning life’s deeper moments into lasting wisdom',
    energyStyle: 'deep reserves of endurance that stay healthiest when you release pent-up tension regularly',
  },
  8: {
    tone: 'optimistic and forward-looking',
    personalityPhrase: 'open-hearted, principled, and naturally drawn to learning, travel, and meaningful purpose',
    approachPhrase: 'keeping faith in the bigger picture, staying honest, and expanding your horizons',
    careStyle: 'warm, encouraging, and supportive of each other’s personal growth and freedom',
    workStyle: 'teaching, law, publishing, mentoring, global work, advisory leadership, or mission-driven ventures',
    moneyStyle: 'generous and hopeful, doing best when pairing big vision with steady, automated saving habits',
    homeStyle: 'an open, cheerful home filled with books, travel memories, and an uplifting atmosphere',
    learningStyle: 'higher learning, philosophy, big-picture synthesis, and learning directly from wise mentors or travel',
    spiritualStyle: 'living by clear ethics, seeking truth, gratitude, and sharing hope with others',
    energyStyle: 'buoyant and active, staying strongest with outdoor activity and purposeful routines',
  },
  9: {
    tone: 'disciplined and ambitious',
    personalityPhrase: 'mature, patient, and built for the long run—someone whose achievements grow stronger with age',
    approachPhrase: 'planning realistically, putting in honest effort, and respecting steady progress over shortcuts',
    careStyle: 'steadfast, responsible, and showing deep love through reliability and long-term commitment',
    workStyle: 'management, administration, engineering, institutions, long-term enterprise, or senior responsibility',
    moneyStyle: 'conservative, disciplined, and steadily accumulating lasting financial security over the years',
    homeStyle: 'a sturdy, well-built, dignified home that gives the whole family a lasting sense of stability',
    learningStyle: 'practical mastery, structured credentials, and building real-world expertise over time',
    spiritualStyle: 'quiet duty, patience, humility, and keeping promises even when no one is watching',
    energyStyle: 'steady long-distance stamina that benefits from stretching, joint care, and scheduled downtime',
  },
  10: {
    tone: 'independent and forward-thinking',
    personalityPhrase: 'original, humanitarian, and comfortable thinking ahead of the crowd',
    approachPhrase: 'looking for smarter, fairer ways to do things and valuing community as well as independence',
    careStyle: 'friendly, respectful of personal space, and built on deep friendship and shared ideals',
    workStyle: 'technology, innovation, networks, social impact, science, strategy, or large-scale organizations',
    moneyStyle: 'gains through networks, modern fields, and long-term planning rather than rigid conventional paths',
    homeStyle: 'an uncluttered, modern, or unconventional home that welcomes thoughtful friends and fresh ideas',
    learningStyle: 'systems thinking, science, social trends, and connecting ideas across different disciplines',
    spiritualStyle: 'serving the wider community, staying open-minded, and practicing calm detachment from petty drama',
    energyStyle: 'mental energy runs high—grounding routines, hydration, and regular walks keep body and mind aligned',
  },
  11: {
    tone: 'compassionate and imaginative',
    personalityPhrase: 'gentle, empathetic, and richly imaginative—often sensing the unspoken meaning in situations',
    approachPhrase: 'blending intuition with kindness and finding creative, peaceful ways through life',
    careStyle: 'tender, forgiving, and deeply devoted to emotional closeness and gentle understanding',
    workStyle: 'creative arts, healing, teaching, counseling, philanthropy, writing, or behind-the-scenes guidance',
    moneyStyle: 'generous and fluid, working best when a simple budget protects your kind-hearted nature',
    homeStyle: 'a calm, soothing, artistic sanctuary—ideally near greenery, water, or peaceful surroundings',
    learningStyle: 'visual, intuitive, and reflective learning where creativity and wisdom flow together',
    spiritualStyle: 'deep compassion, quiet meditation, forgiveness, and feeling connected to something larger than self',
    energyStyle: 'gentle and sensitive—adequate sleep, calm environments, and emotional boundaries keep you refreshed',
  },
};

const PLANET_EVERYDAY_QUALITIES: Record<
  PlanetId,
  {
    gift: string;
    theme: string;
    challenge: string;
  }
> = {
  Sun: {
    gift: 'confidence, dignity, and natural leadership',
    theme: 'personal identity, leadership, and earning respect',
    challenge: 'pride or trying to carry every responsibility alone',
  },
  Moon: {
    gift: 'emotional warmth, empathy, and strong intuition',
    theme: 'home life, emotional comfort, and close personal bonds',
    challenge: 'mood swings or taking outside stress too much to heart',
  },
  Mars: {
    gift: 'courage, determination, and hands-on action',
    theme: 'bold initiative, energy, property, and overcoming obstacles',
    challenge: 'impatience or speaking too sharply under pressure',
  },
  Mercury: {
    gift: 'clear thinking, communication, and adaptability',
    theme: 'learning, business skills, writing, and smart problem-solving',
    challenge: 'overthinking or spreading attention across too many tasks',
  },
  Jupiter: {
    gift: 'wisdom, generosity, and supportive good fortune',
    theme: 'growth, mentorship, higher learning, family blessings, and financial expansion',
    challenge: 'overcommitting or assuming everything will work out without checking details',
  },
  Venus: {
    gift: 'grace, harmony, creativity, and appreciation for comfort',
    theme: 'love, marriage, beauty, lifestyle comforts, and artistic talent',
    challenge: 'overspending on luxuries or avoiding necessary honest conversations',
  },
  Saturn: {
    gift: 'patience, endurance, and long-lasting results',
    theme: 'discipline, steady career building, responsibility, and lasting foundations',
    challenge: 'self-doubt, slow starts, or carrying too heavy a workload without rest',
  },
  Rahu: {
    gift: 'ambition, originality, and openness to foreign or unconventional paths',
    theme: 'big ambitions, modern opportunities, travel, and breaking old limits',
    challenge: 'restlessness or chasing shiny new goals too quickly',
  },
  Ketu: {
    gift: 'deep insight, quiet wisdom, and freedom from shallow distractions',
    theme: 'inner reflection, specialized mastery, and letting go of what no longer fits',
    challenge: 'feeling momentarily detached or unsure about material routines',
  },
};

const NATURAL_BENEFICS: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
const NATURAL_CHALLENGERS: PlanetId[] = ['Saturn', 'Mars', 'Rahu', 'Ketu'];

function isStrongDignity(dignity: DignityLevel): boolean {
  return dignity === 'Exalted' || dignity === 'Moolatrikona' || dignity === 'Own Sign';
}

function isSupportiveDignity(dignity: DignityLevel): boolean {
  return isStrongDignity(dignity) || dignity === 'Great Friend' || dignity === 'Friend';
}

function isTenseDignity(dignity: DignityLevel): boolean {
  return dignity === 'Debilitated' || dignity === 'Enemy' || dignity === 'Great Enemy';
}

function getPlanetsInHouses(varga: VargaChartData, houses: number[]): PlanetId[] {
  const houseSet = new Set(houses);
  return (Object.keys(varga.planets) as PlanetId[]).filter((p) =>
    houseSet.has(varga.planets[p].house),
  );
}

function getHouseLordInVarga(varga: VargaChartData, houseNumber: number): SevenPlanetId {
  const signIdx = (varga.lagnaSignIndex + houseNumber - 1) % 12;
  return SIGNS[signIdx].lord as SevenPlanetId;
}

function getWholeSignBadhakaMaraka(lagnaSignIndex: number): {
  badhakaHouse: 7 | 9 | 11;
  badhakaLord: SevenPlanetId;
  marakaLords: Set<SevenPlanetId>;
  modality: 'Movable' | 'Fixed' | 'Dual';
} {
  const mod = lagnaSignIndex % 3;
  const modality: 'Movable' | 'Fixed' | 'Dual' =
    mod === 0 ? 'Movable' : mod === 1 ? 'Fixed' : 'Dual';
  const badhakaHouse: 7 | 9 | 11 = mod === 0 ? 11 : mod === 1 ? 9 : 7;
  const badhakaLord = SIGNS[(lagnaSignIndex + badhakaHouse - 1) % 12].lord as SevenPlanetId;
  const m2 = SIGNS[(lagnaSignIndex + 1) % 12].lord as SevenPlanetId;
  const m7 = SIGNS[(lagnaSignIndex + 6) % 12].lord as SevenPlanetId;
  return {
    badhakaHouse,
    badhakaLord,
    marakaLords: new Set<SevenPlanetId>([m2, m7]),
    modality,
  };
}

function getScaledDegreeInVarga(varga: VargaChartData, planet: PlanetId, calc?: CalculationResult): number {
  const pPos = calc?.planets.find((p) => p.id === planet);
  if (!pPos) return 15;
  if (varga.id === 'D1' || varga.divisionNumber <= 1) {
    return pPos.degreeInSign;
  }
  const scaled = (pPos.degreeInSign * varga.divisionNumber) % 30;
  return scaled < 0 ? scaled + 30 : scaled;
}

function getPlanetDignityInVarga(
  varga: VargaChartData,
  planet: PlanetId,
  calc?: CalculationResult,
): DignityLevel {
  const info = varga.planets[planet];
  if (varga.id === 'D1' && calc) {
    const natal = calc.planets.find((p) => p.id === planet);
    if (natal) return natal.dignity;
  }
  const allSignIndices = {} as Record<PlanetId, number>;
  for (const p of Object.keys(varga.planets) as PlanetId[]) {
    allSignIndices[p] = varga.planets[p].signIndex;
  }
  // Use exact D-1 degree (or scaled divisional degree for D-N) so Moolatrikona/Exaltation/Debilitation boundaries are respected
  const realDeg = getScaledDegreeInVarga(varga, planet, calc);
  return evaluateDignity(planet, info.signIndex, realDeg, allSignIndices).dignity;
}

function evaluateVargaStrength(
  varga: VargaChartData,
  keyHouses: number[],
  karakas: PlanetId[],
  calc?: CalculationResult,
): {
  score: number;
  tone: PredictionOutlookTone;
  lagnaLord: SevenPlanetId;
  lagnaLordHouse: number;
  lagnaLordDignity: DignityLevel;
  keyHousePlanets: PlanetId[];
  beneficSupportCount: number;
  challengeCount: number;
  karakaSummary: string;
  strongestKaraka: PlanetId;
} {
  const lagnaLord = getHouseLordInVarga(varga, 1);
  const lagnaLordHouse = varga.planets[lagnaLord].house;
  const lagnaLordDignity = getPlanetDignityInVarga(varga, lagnaLord, calc);
  const d1Bm = calc ? getWholeSignBadhakaMaraka(calc.ascendant.signIndex) : null;

  let score = 50;
  // Lagna lord placement
  if ([1, 4, 5, 7, 9, 10, 11].includes(lagnaLordHouse)) score += 16;
  else if ([2, 3].includes(lagnaLordHouse)) score += 6;
  else score -= 12; // 6, 8, 12

  // Lagna lord dignity (evaluated at exact degree / scaled divisional degree)
  if (isStrongDignity(lagnaLordDignity)) score += 16;
  else if (isSupportiveDignity(lagnaLordDignity)) score += 8;
  else if (isTenseDignity(lagnaLordDignity)) score -= 12;

  // Planets occupying the key houses — weighted by Lagna-specific Functional Nature (Yogakaraka / Benefic / Malefic / Badhaka)
  const keyHousePlanets = getPlanetsInHouses(varga, keyHouses);
  let beneficSupportCount = 0;
  let challengeCount = 0;

  for (const p of keyHousePlanets) {
    if (calc) {
      const fnVarga = classifyBphsFunctionalNature(p, varga.lagnaSignIndex, calc).nature;
      const fnD1 = classifyBphsFunctionalNature(p, calc.ascendant.signIndex, calc).nature;
      if (fnVarga === 'Yogakaraka' || fnD1 === 'Yogakaraka') {
        beneficSupportCount += 1;
        score += 10;
      } else if (fnVarga === 'Functional Benefic') {
        beneficSupportCount += 1;
        score += 7;
      } else if (fnVarga === 'Functional Malefic') {
        challengeCount += 1;
        score -= 5;
      } else if (fnVarga === 'Maraka / Vigilance Lord') {
        if (NATURAL_BENEFICS.includes(p)) {
          score += 2;
        } else {
          challengeCount += 1;
          score -= 3;
        }
      } else {
        // Neutral functional lord: mild natural tendency
        if (NATURAL_BENEFICS.includes(p)) {
          beneficSupportCount += 1;
          score += 4;
        } else {
          score -= 1;
        }
      }
      if (d1Bm && p === d1Bm.badhakaLord && fnD1 !== 'Yogakaraka') {
        score -= 3;
      }
    } else {
      if (NATURAL_BENEFICS.includes(p)) {
        beneficSupportCount += 1;
        score += 7;
      } else if (NATURAL_CHALLENGERS.includes(p)) {
        challengeCount += 1;
        score -= 4;
      }
    }
  }

  // Karaka placement & comfort (at exact / scaled degree)
  let bestKaraka = karakas[0] ?? 'Jupiter';
  let bestKarakaScore = -99;
  for (const k of karakas) {
    const h = varga.planets[k].house;
    const dig = getPlanetDignityInVarga(varga, k, calc);
    let ks = 0;
    if ([1, 4, 5, 7, 9, 10, 11].includes(h)) ks += 8;
    else if ([6, 8, 12].includes(h)) ks -= 6;
    if (isStrongDignity(dig)) ks += 10;
    else if (isSupportiveDignity(dig)) ks += 5;
    else if (isTenseDignity(dig)) ks -= 6;
    if (calc) {
      const fnD1 = classifyBphsFunctionalNature(k, calc.ascendant.signIndex, calc).nature;
      if (fnD1 === 'Yogakaraka') ks += 4;
      else if (fnD1 === 'Functional Benefic') ks += 2;
    }
    score += Math.round(ks / Math.max(1, karakas.length));
    if (ks > bestKarakaScore) {
      bestKarakaScore = ks;
      bestKaraka = k;
    }
  }

  const tone: PredictionOutlookTone =
    score >= 66
      ? 'Naturally Supportive'
      : score >= 48
        ? 'Steady with Effort'
        : 'Growth Through Experience';

  const karakaSummary =
    bestKarakaScore >= 10
      ? `strong natural backing for ${PLANET_EVERYDAY_QUALITIES[bestKaraka].gift}`
      : bestKarakaScore >= 2
        ? `steady, reliable growth in ${PLANET_EVERYDAY_QUALITIES[bestKaraka].gift}`
        : `important life lessons that gradually strengthen ${PLANET_EVERYDAY_QUALITIES[bestKaraka].gift}`;

  return {
    score,
    tone,
    lagnaLord,
    lagnaLordHouse,
    lagnaLordDignity,
    keyHousePlanets,
    beneficSupportCount,
    challengeCount,
    karakaSummary,
    strongestKaraka: bestKaraka,
  };
}

function describeLordPlacementPlain(house: number, dignity: DignityLevel, areaNoun: string): string {
  const comfort = isStrongDignity(dignity)
    ? 'feels completely at home and well-supported'
    : isSupportiveDignity(dignity)
      ? 'has friendly backing and steady momentum'
      : isTenseDignity(dignity)
        ? 'asks for extra patience and conscious skill-building'
        : 'develops gradually through real-world experience';

  if ([1, 5, 9].includes(house)) {
    return `The main energy governing your ${areaNoun} ${comfort}, so your own instincts, timing, and personal values tend to open doors naturally.`;
  }
  if ([4, 7, 10].includes(house)) {
    return `The main energy governing your ${areaNoun} ${comfort}, placing this part of life front and center through visible milestones, relationships, and tangible foundations.`;
  }
  if ([2, 3, 11].includes(house)) {
    return `The main energy governing your ${areaNoun} ${comfort}, rewarding consistent effort, practical communication, and the support of well-wishers over time.`;
  }
  const bridge = isSupportiveDignity(dignity) ? 'though' : 'so';
  return `The main energy governing your ${areaNoun} ${comfort}, ${bridge} early chapters may bring extra detours or tests that ultimately make you far wiser, calmer, and more resourceful than average.`;
}

function describeTimingHighlight(
  calc: CalculationResult,
  sp: TaraAndSensitivePointsResult,
): {
  activeMahadashaLord: PlanetId | null;
  activeAntardashaLord: PlanetId | null;
  activeRangeLabel: string;
  currentPhaseSummary: string;
  activeLordsSet: Set<PlanetId>;
} {
  const vim = calc.phase2.multiDasha.vimshottari;
  const activeMaha = vim.mahadashas.find((m) => m.isActiveNow) ?? vim.mahadashas[0] ?? null;
  const activeAntar = activeMaha?.children?.find((a) => a.isActiveNow) ?? activeMaha?.children?.[0] ?? null;

  const activeMahaLord = (activeMaha?.lord as PlanetId | undefined) ?? null;
  const activeAntarLord = (activeAntar?.lord as PlanetId | undefined) ?? null;
  const activeLordsSet = new Set<PlanetId>();
  if (activeMahaLord) activeLordsSet.add(activeMahaLord);
  if (activeAntarLord) activeLordsSet.add(activeAntarLord);

  const mahaQuality = activeMahaLord ? PLANET_EVERYDAY_QUALITIES[activeMahaLord] : null;
  const antarQuality = activeAntarLord ? PLANET_EVERYDAY_QUALITIES[activeAntarLord] : null;
  const endYear = activeAntar?.endDateIso?.slice(0, 4) ?? activeMaha?.endDateIso?.slice(0, 4) ?? '';
  const activeRangeLabel = endYear ? `through ${endYear}` : 'in your current chapter';

  let currentPhaseSummary =
    'Your current life phase rewards steady focus, practical decisions, and taking care of the basics that matter most.';
  if (mahaQuality && antarQuality) {
    if (activeMahaLord === activeAntarLord) {
      currentPhaseSummary = `In your current life phase (${activeRangeLabel}), the spotlight falls squarely on ${mahaQuality.theme}. Leaning into ${mahaQuality.gift} while staying mindful of ${mahaQuality.challenge} will help you make the most of this period.`;
    } else {
      currentPhaseSummary = `Your broader life chapter highlights ${mahaQuality.theme}, while the nearer sub-period (${activeRangeLabel}) brings extra focus to ${antarQuality.theme}. Pairing ${mahaQuality.gift} with ${antarQuality.gift} creates your smoothest path forward right now.`;
    }
  }

  // Enrich with Tara Chakra & 22nd/64th/73rd sensitive-point timing context in plain English
  const primaryRole = activeAntarLord
    ? evaluatePlanetSensitiveRole(activeAntarLord, sp)
    : activeMahaLord
      ? evaluatePlanetSensitiveRole(activeMahaLord, sp)
      : null;
  const mahaRole = activeMahaLord ? evaluatePlanetSensitiveRole(activeMahaLord, sp) : null;

  if (primaryRole) {
    const taraToneNote =
      primaryRole.taraInfo.dashaTaraNature === 'Auspicious'
        ? `Your birth-star rhythm (${primaryRole.taraInfo.dashaTaraName} Tara) adds helpful momentum right now, making steady initiative pay off more smoothly.`
        : primaryRole.taraInfo.dashaTaraNature === 'Watchful'
          ? `Because this sub-period moves through a more watchful birth-star rhythm (${primaryRole.taraInfo.dashaTaraName} Tara), keeping calm schedules, health rest, and double-checked plans protects your peace.`
          : `Because this phase sits close to your core birth-star rhythm (${primaryRole.taraInfo.dashaTaraName} Tara), personal choices carry extra weight—move at a thoughtful, grounded pace.`;

    const specialHints: string[] = [];
    if (
      primaryRole.isKharaLordLagna ||
      mahaRole?.isKharaLordLagna ||
      primaryRole.is64thLordMoon ||
      mahaRole?.is64thLordMoon
    ) {
      specialHints.push(
        'It also touches one of your chart’s deeper reset points (22nd Drekkana / 64th Navamsha), so prioritizing rest, clear paperwork, and emotional steadiness turns pressure into lasting strength.',
      );
    }
    if (primaryRole.hasDharmicPivot || mahaRole?.hasDharmicPivot) {
      specialHints.push(
        'At the same time, your 73rd Navamsha turning-point is active, opening the door to wise guidance, meaningful course-corrections, or a fortunate step forward.',
      );
    }
    currentPhaseSummary = `${currentPhaseSummary} ${taraToneNote}${specialHints.length > 0 ? ` ${specialHints.join(' ')}` : ''}`;
  }

  // Enrich active life season with running planets' Yoga activation, stamina, Avastha mood & cusp-junction care
  const activeFocusLord = activeAntarLord ?? activeMahaLord;
  if (activeFocusLord) {
    const activePhaseAddons: string[] = [];
    const activeYogas = (calc.phase2.yogas ?? []).filter(
      (y) =>
        y.isPresent &&
        y.category !== 'Dosha / Caution' &&
        !/kemadruma|shakata/i.test(y.name) &&
        y.involvedPlanets.some((ip) => activeLordsSet.has(ip)),
    );
    if (activeYogas.length > 0) {
      activePhaseAddons.push(
        `This season activates supportive chart combinations (${activeYogas
          .slice(0, 2)
          .map((y) => y.name)
          .join(', ')}), rewarding confident, consistent follow-through.`,
      );
    }
    const focusShadbala = calc.phase2.shadbala.find((s) => s.planet === activeFocusLord);
    const focusAvastha = calc.phase2.avasthas.find((a) => a.planet === activeFocusLord);
    const focusSandhi = calc.phase2.bhavaSandhi?.byPlanet?.[activeFocusLord];
    const focusPos = calc.planets.find((p) => p.id === activeFocusLord);
    const focusFn = classifyBphsFunctionalNature(activeFocusLord, calc.ascendant.signIndex, calc);
    const focusWars = detectPlanetaryWars(calc.planets);
    const focusWar = focusWars.get(activeFocusLord);
    const bm = getWholeSignBadhakaMaraka(calc.ascendant.signIndex);

    if (focusFn.nature === 'Yogakaraka') {
      activePhaseAddons.push(
        'Your current timing ruler is one of your chart’s strongest all-around allies, favoring bold, structured steps forward.',
      );
    } else if (activeFocusLord === bm.badhakaLord) {
      activePhaseAddons.push(
        'Because this timing ruler also tests patience through occasional detours, leaving buffer time and double-checking logistics keeps progress smooth.',
      );
    }

    if (focusPos && focusPos.isCombust) {
      activePhaseAddons.push(
        'With your current timing planet sitting close to the Sun, pacing your energy and avoiding burnout protects clarity.',
      );
    } else if (focusWar?.isDefeated) {
      activePhaseAddons.push(
        'Competing demands can tug at your focus in this season—choosing one clear priority at a time resolves tension cleanly.',
      );
    } else if (focusPos && focusPos.isRetrograde && activeFocusLord !== 'Rahu' && activeFocusLord !== 'Ketu') {
      activePhaseAddons.push(
        'Revisiting earlier plans or taking an unconventional second pass often unlocks the best results during this chapter.',
      );
    }

    if (focusShadbala && focusShadbala.ratio >= 1.25 && focusAvastha?.baladi.startsWith('Yuva')) {
      activePhaseAddons.push(
        'Your active timing ruler carries strong stamina and peak readiness, helping well-prepared efforts show visible traction.',
      );
    } else if (
      (focusShadbala && !focusShadbala.meetsMinimum) ||
      focusAvastha?.baladi.startsWith('Mrita') ||
      focusAvastha?.baladi.startsWith('Vriddha') ||
      focusSandhi?.isSandhi
    ) {
      activePhaseAddons.push(
        'Because your current timing ruler operates at a gentler, quieter pace, steady groundwork and patience bring far better results than rushing.',
      );
    }
    if (activePhaseAddons.length > 0) {
      currentPhaseSummary = `${currentPhaseSummary} ${activePhaseAddons.slice(0, 3).join(' ')}`;
    }
  }

  return {
    activeMahadashaLord: activeMahaLord,
    activeAntardashaLord: activeAntarLord,
    activeRangeLabel,
    currentPhaseSummary,
    activeLordsSet,
  };
}

function withArticle(phrase: string, capitalize = false): string {
  const art = /^[aeiou]/i.test(phrase.trim()) ? 'an' : 'a';
  return `${capitalize ? art[0].toUpperCase() + art.slice(1) : art} ${phrase}`;
}

function buildD1Chapter(
  calc: CalculationResult,
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const moonInfo = calc.planets.find((p) => p.id === 'Moon');
  const sunInfo = calc.planets.find((p) => p.id === 'Sun');
  const moonTrait = SIGN_STYLE_TRAITS[moonInfo?.signIndex ?? 0];
  const sunTrait = SIGN_STYLE_TRAITS[sunInfo?.signIndex ?? 0];
  const ev = evaluateVargaStrength(varga, [1, 5, 9, 10], ['Sun', 'Moon', 'Jupiter'], calc);
  const strongestShadbala = calc.phase2.shadbala[0]?.planet ?? ev.strongestKaraka;
  const topGift = PLANET_EVERYDAY_QUALITIES[strongestShadbala];
  const activeNow = activeLords.has(ev.lagnaLord) || activeLords.has('Sun') || activeLords.has('Moon');

  const headline = `At heart you are ${lagnaTrait.tone}, blending ${withArticle(moonTrait.tone)} emotional nature with quiet strength in ${topGift.gift}.`;

  const p1 = `On a day-to-day level, people experience you as ${lagnaTrait.personalityPhrase}. When facing an important decision or new beginning, your instinct is ${lagnaTrait.approachPhrase}. Because your emotional nature is ${moonTrait.tone}, you feel most at peace when your outer commitments stay aligned with what genuinely feels right inside.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'overall life path')} Meanwhile, your core drive is ${sunTrait.tone}, which steadily nudges you toward ${topGift.theme}. Over the course of your life, you tend to gain the greatest momentum when you focus on one meaningful priority at a time rather than trying to please everyone at once.`;
  const p3 = `Your standout natural asset across the birth chart is ${topGift.gift}. Whenever life feels noisy or stretched thin, returning to your natural rhythm—honoring both your practical goals and your emotional need for ${moonTrait.tone} balance—quickly restores your clarity and confidence.`;

  return {
    vargaId: 'D1',
    chapterNumber: 1,
    themeGroup: 'Core Life & Growth',
    plainTitle: 'Personality & Overall Life Path',
    chartLabel: 'Main Birth Chart (D-1)',
    shortScope: 'Who you are at heart, your natural strengths, and your overall life direction',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Naturally ${lagnaTrait.tone} when stepping into new chapters`,
      `Strong personal gift for ${topGift.gift}`,
      `Inner compass guided by ${withArticle(moonTrait.tone)} sense of what matters`,
    ],
    watchOuts: [
      `Guard against ${topGift.challenge} during high-pressure seasons`,
      'Avoid judging your timeline against other people—your rhythm builds best on your own terms',
    ],
    practicalTip: `Give your best daily hours to activities that use ${topGift.gift}, and protect quiet space to recharge your emotional batteries.`,
    technicalBasis: `D-1 rising in ${varga.lagnaSignName}; chart ruler ${ev.lagnaLord} sits in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); strongest planet by overall strength is ${strongestShadbala}.`,
  };
}

function buildD2Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  // In standard BPHS D-2 (Cancer = Moon Hora, Leo = Sun Hora), count self-effort vs supportive wealth planets
  const sunHoraCount = (Object.keys(varga.planets) as PlanetId[]).filter(
    (p) => varga.planets[p].signIndex === 4,
  ).length;
  const moonHoraCount = (Object.keys(varga.planets) as PlanetId[]).filter(
    (p) => varga.planets[p].signIndex === 3,
  ).length;
  const ev = evaluateVargaStrength(varga, [1, 2, 11], ['Jupiter', 'Venus', 'Mercury'], calc);
  const activeNow = activeLords.has('Jupiter') || activeLords.has('Venus') || activeLords.has(ev.lagnaLord);

  const styleLine =
    sunHoraCount > moonHoraCount + 1
      ? 'You are primarily a self-made earner—wealth grows strongest through your own initiative, leadership, and active effort.'
      : moonHoraCount > sunHoraCount + 1
        ? 'Your finances thrive through steady saving, goodwill, family support, and collaborative or service-oriented income.'
        : 'You carry a healthy blend of self-made earning drive and steady, relationship-supported financial stability.';

  const p1 = `${styleLine} Your natural financial temperament leans toward ${lagnaTrait.moneyStyle}. Rather than relying on pure luck, your prosperity improves noticeably whenever your income matches work you genuinely respect.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'wealth and financial comfort')} Across life, your money pattern shows ${ev.karakaSummary}. Periods of major financial uplift tend to follow moments when you organize your accounts clearly, negotiate your fair worth, and invest patiently in skills or durable assets.`;
  const p3 = `Financial peace comes easiest when you keep a clear separation between everyday living funds, family reserves, and long-term growth money. Steady habits beat dramatic gambles every single time in this chart.`;

  return {
    vargaId: 'D2',
    chapterNumber: 4,
    themeGroup: 'Career & Finances',
    plainTitle: 'Money, Savings & Financial Style',
    chartLabel: 'Wealth Chart (D-2)',
    shortScope: 'How you earn, save, and build lasting financial comfort',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline: styleLine,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      sunHoraCount >= moonHoraCount
        ? 'Strong self-reliance and ability to generate income through direct effort'
        : 'Natural knack for nurturing goodwill and steady, dependable resources',
      `Financial comfort supported by ${ev.karakaSummary}`,
      'Ability to build security progressively when following a clear saving plan',
    ],
    watchOuts: [
      'Avoid rushed financial commitments or lending without clear written terms',
      'Keep an emergency buffer so unexpected expenses never disrupt long-term investments',
    ],
    practicalTip: 'Automate your savings right after income arrives so wealth grows quietly in the background without daily willpower.',
    technicalBasis: `D-2 rising in ${varga.lagnaSignName}; ${sunHoraCount} placements in solar/self-effort half vs. ${moonHoraCount} in lunar/supportive half; wealth ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse}.`,
  };
}

function buildD3Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 3, 11], ['Mars', 'Mercury', 'Jupiter'], calc);
  const marsHouse = varga.planets.Mars.house;
  const activeNow = activeLords.has('Mars') || activeLords.has(ev.lagnaLord);

  const courageNote = [1, 3, 6, 10, 11].includes(marsHouse)
    ? 'You have strong backbone when life calls for action—once you commit to a goal, you rarely back down easily.'
    : 'Your courage is thoughtful rather than impulsive—you prefer preparing well and choosing the right moment before acting.';

  const p1 = `${courageNote} Your everyday style of taking initiative is ${lagnaTrait.tone}, which shows up in ${lagnaTrait.approachPhrase}. People around you notice that you bring real follow-through when a project truly sparks your interest.`;
  const p2 = `In relationships with siblings, close cousins, and day-to-day teammates, ${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'sibling bonds and personal initiative')} Even if sibling personalities differ, open and respectful communication keeps the bond meaningful over the long haul.`;
  const p3 = `Your hands-on skills, hobbies, and communication abilities are underrated assets. Setting aside regular time for a craft, sport, writing, or personal side-project sharpens your confidence and opens unexpected doors.`;

  return {
    vargaId: 'D3',
    chapterNumber: 8,
    themeGroup: 'Core Life & Growth',
    plainTitle: 'Courage, Initiative & Siblings',
    chartLabel: 'Initiative & Siblings Chart (D-3)',
    shortScope: 'Drive, willpower, personal skills, and bonds with brothers, sisters, and peers',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline: courageNote,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Personal initiative that feels ${lagnaTrait.tone}`,
      `Supported by ${ev.karakaSummary}`,
      'Practical ability to turn everyday skills and hobbies into real confidence',
    ],
    watchOuts: [
      'Avoid letting small misunderstandings with siblings or peers linger unspoken',
      'Pace your energy on new projects so enthusiasm carries all the way to completion',
    ],
    practicalTip: 'Keep one personal skill or creative hobby active each week—it fuels both your courage and your mood.',
    technicalBasis: `D-3 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); initiative significator Mars in house ${marsHouse}.`,
  };
}

function buildD4Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 4, 9, 11], ['Moon', 'Mars', 'Venus'], calc);
  const foreignPull = getPlanetsInHouses(varga, [9, 12]).length >= 2;
  const activeNow = activeLords.has('Moon') || activeLords.has('Mars') || activeLords.has(ev.lagnaLord);

  const locationTheme = foreignPull
    ? 'Your fortune often brightens through travel, relocation, or building a life away from your birthplace.'
    : 'You tend to build deep, lasting comfort through strong roots, steady property choices, and a peaceful home base.';

  const p1 = `${locationTheme} Ideally, you thrive in ${lagnaTrait.homeStyle}. Your surroundings have a bigger effect on your happiness than you might realize—when your living space feels calm and settled, almost every other area of life improves alongside it.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'home, property, and lasting fortune')} When it comes to owning property or land, your chart reflects ${ev.karakaSummary}. Taking time to inspect paperwork, location quality, and long-term affordability ensures your real-estate decisions become genuine pillars of security.`;
  const p3 = `True good fortune in your life is closely tied to inner peace at home. Investing in a comfortable, well-lit, clutter-free living space—whether owned or rented—pays back daily dividends in clarity and family harmony.`;

  return {
    vargaId: 'D4',
    chapterNumber: 5,
    themeGroup: 'Home, Comfort & Heritage',
    plainTitle: 'Home, Property & Settled Fortune',
    chartLabel: 'Home & Assets Chart (D-4)',
    shortScope: 'Real estate, living environment, relocation vs. roots, and lasting peace of mind',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline: locationTheme,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Strong appreciation for ${lagnaTrait.homeStyle}`,
      `Asset and home stability backed by ${ev.karakaSummary}`,
      foreignPull
        ? 'Adaptability to thrive across new cities or distant lands'
        : 'Ability to build dependable long-term roots and family security',
    ],
    watchOuts: [
      'Never rush major property, lease, or relocation decisions under emotional pressure',
      'Double-check legal documents and hidden maintenance costs before buying fixed assets',
    ],
    practicalTip: 'Keep the heart of your home tidy, airy, and welcoming—your outer space directly mirrors your inner calm.',
    technicalBasis: `D-4 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); key home/fortune houses hold ${ev.keyHousePlanets.join(', ') || 'clean open space'}.`,
  };
}

function buildD7Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 5, 9, 11], ['Jupiter', 'Moon', 'Venus'], calc);
  const activeNow = activeLords.has('Jupiter') || activeLords.has(ev.lagnaLord);

  const headline = `Your nurturing and creative side is ${lagnaTrait.tone}, bringing genuine warmth to parenting, mentoring, and the legacy you leave behind.`;

  const p1 = `In matters of children, family continuity, and creative pride, your natural style is ${lagnaTrait.careStyle}. Whether raising children, guiding younger relatives, or pouring your heart into creative work that outlives you, you care deeply about passing along strong values and genuine encouragement.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'children and creative joy')} Your chart points to ${ev.karakaSummary}, suggesting that joyful memories with children or younger generations become one of the most rewarding chapters of your life as time unfolds.`;
  const p3 = `Children and mentees respond best to your warmth when you balance guidance with room for them to discover their own voice. Celebrating small everyday milestones together builds a bond that stays close well into adulthood.`;

  return {
    vargaId: 'D7',
    chapterNumber: 6,
    themeGroup: 'Love, Marriage & Family',
    plainTitle: 'Children, Parenting & Creative Legacy',
    chartLabel: 'Progeny & Legacy Chart (D-7)',
    shortScope: 'Joy from children, parenting style, mentoring, and lasting creative fulfillment',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `${withArticle(lagnaTrait.tone, true)} approach to nurturing and mentoring`,
      `Family warmth supported by ${ev.karakaSummary}`,
      'Ability to pass down meaningful values, humor, and life skills',
    ],
    watchOuts: [
      'Avoid worrying excessively about outcomes you cannot control—trust steady guidance',
      'Give children or loved ones space to learn from small mistakes without harsh self-criticism',
    ],
    practicalTip: 'Create simple, repeatable family rituals—shared meals, stories, or weekend outings—that build lifelong emotional warmth.',
    technicalBasis: `D-7 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); progeny significator Jupiter in house ${varga.planets.Jupiter.house}.`,
  };
}

function buildD9Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const partnerSignIdx = (varga.lagnaSignIndex + 6) % 12;
  const partnerTrait = SIGN_STYLE_TRAITS[partnerSignIdx];
  const ev = evaluateVargaStrength(varga, [1, 7, 9, 11], ['Venus', 'Jupiter'], calc);
  const seventhLord = getHouseLordInVarga(varga, 7);
  const activeNow =
    activeLords.has('Venus') ||
    activeLords.has('Jupiter') ||
    activeLords.has(ev.lagnaLord) ||
    activeLords.has(seventhLord);

  const headline = `Partnership works best for you when ${lagnaTrait.tone} commitment meets a partner who brings ${partnerTrait.tone} balance—and your life tends to mature gracefully after your early thirties.`;

  const p1 = `In marriage and deep long-term partnerships, you are ${lagnaTrait.careStyle}. You naturally connect best with a partner who is ${partnerTrait.tone}—someone whose strengths complement yours rather than mirroring every habit. Mutual respect, emotional honesty, and shared life direction matter far more to you than fleeting excitement.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'marriage and inner life purpose')} Beyond romance, this chart also shows how your overall fortune ripens in the second half of life. With ${ev.karakaSummary}, your clarity about who you are and what truly brings happiness tends to deepen noticeably as the years progress.`;
  const p3 = `Lasting harmony in partnership grows through small, consistent acts of kindness—listening without rushing to fix things, honoring each other’s personal space, and making major decisions as a genuine team.`;

  return {
    vargaId: 'D9',
    chapterNumber: 2,
    themeGroup: 'Love, Marriage & Family',
    plainTitle: 'Marriage, Partnership & Later-Life Fortune',
    chartLabel: 'Marriage & Destiny Chart (D-9)',
    shortScope: 'Relationship harmony, partner qualities, and how your luck matures with age',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Deep appreciation for loyal, ${lagnaTrait.tone} partnership`,
      `Long-term harmony backed by ${ev.karakaSummary}`,
      'Wisdom and inner poise that steadily strengthen your second half of life',
    ],
    watchOuts: [
      'Avoid expecting a partner to read your mind—share needs gently and directly',
      'Do not let busy work schedules crowd out relaxed, unhurried time together',
    ],
    practicalTip: 'Invest in friendship inside your marriage or closest partnership—laughter and honest check-ins keep love resilient.',
    technicalBasis: `D-9 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); 7th ruler ${seventhLord} in house ${varga.planets[seventhLord].house}.`,
  };
}

function buildD10Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 10, 11, 6, 7], ['Saturn', 'Sun', 'Mercury'], calc);
  const servicePlanets = getPlanetsInHouses(varga, [6, 10]).length;
  const businessPlanets = getPlanetsInHouses(varga, [7, 11, 3]).length;
  const tenthLord = getHouseLordInVarga(varga, 10);
  const activeNow =
    activeLords.has('Saturn') ||
    activeLords.has('Sun') ||
    activeLords.has(ev.lagnaLord) ||
    activeLords.has(tenthLord);

  const workMode =
    businessPlanets > servicePlanets
      ? 'You have strong potential for independent consulting, business ownership, or flexible roles where you control your own direction.'
      : servicePlanets > businessPlanets
        ? 'You shine in structured leadership, respected institutions, or specialized professions where expertise and steady execution earn promotion.'
        : 'You can succeed both in respected organizations and in independent ventures—many people with this balance build authority inside a career before launching something of their own.';

  const headline = `Your professional path thrives on ${lagnaTrait.workStyle}, with reputation built steadily through reliability and real results.`;

  const p1 = `${workMode} In the workplace, you are naturally suited to ${lagnaTrait.workStyle}. Colleagues and clients respect you most when you stay true to your ${lagnaTrait.tone} working style rather than trying to copy louder or flashier peers.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'career growth and public reputation')} Your career chart highlights ${ev.karakaSummary}. Meaningful promotions, recognition, or turning points usually arrive after you demonstrate consistent dependability over a sustained stretch of time.`;
  const p3 = `To reach your highest professional ceiling, choose work that solves real problems and lets your judgment shine. Maintaining clean professional relationships and upgrading one high-value skill every couple of years keeps your career resilient through changing markets.`;

  return {
    vargaId: 'D10',
    chapterNumber: 3,
    themeGroup: 'Career & Finances',
    plainTitle: 'Career, Profession & Public Reputation',
    chartLabel: 'Career Chart (D-10)',
    shortScope: 'Work style, ideal career paths, leadership, and long-term public standing',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Well-suited to ${lagnaTrait.workStyle}`,
      `Career credibility backed by ${ev.karakaSummary}`,
      'Ability to build lasting respect through steady follow-through',
    ],
    watchOuts: [
      'Avoid staying too long in roles that drain your energy without teaching you anything new',
      'Keep workplace communication clear and documented so your contributions get proper credit',
    ],
    practicalTip: 'Focus on becoming the person others trust with important responsibilities—reputation compounds faster than shortcuts.',
    technicalBasis: `D-10 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); 10th ruler ${tenthLord} in house ${varga.planets[tenthLord].house}.`,
  };
}

function buildD12Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 4, 9, 10], ['Sun', 'Moon'], calc);
  const activeNow = activeLords.has('Sun') || activeLords.has('Moon') || activeLords.has(ev.lagnaLord);

  const headline = `Your family roots give you ${withArticle(lagnaTrait.tone)} sense of duty and heritage, shaping the core values you carry into adulthood.`;

  const p1 = `Looking at your parents, upbringing, and ancestral background, your household imprint feels ${lagnaTrait.tone}. Even if your own life path looks quite different from your parents’ generation, the quiet habits of resilience, care, and responsibility you absorbed growing up continue to guide your choices.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'parental bonds and family lineage')} With ${ev.karakaSummary}, your relationship with your mother and father holds important lessons in gratitude, mutual understanding, and caring for elders with dignity.`;
  const p3 = `Honoring the positive traditions of your family—while gently choosing healthier patterns wherever past generations struggled—brings deep emotional grounding and quiet peace of mind.`;

  return {
    vargaId: 'D12',
    chapterNumber: 7,
    themeGroup: 'Home, Comfort & Heritage',
    plainTitle: 'Parents, Upbringing & Family Roots',
    chartLabel: 'Parents & Lineage Chart (D-12)',
    shortScope: 'Relationship with parents, early home values, and ancestral strengths',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Deeply rooted, ${lagnaTrait.tone} family values`,
      `Lineage support reflected in ${ev.karakaSummary}`,
      'Strong sense of loyalty and care toward elders and family heritage',
    ],
    watchOuts: [
      'Remember you can honor your parents deeply while still making independent adult choices',
      'Stay proactive about parents’ comfort and check-ins rather than waiting for emergencies',
    ],
    practicalTip: 'Preserve a few treasured family stories, recipes, or memories—staying connected to your roots strengthens your sense of belonging.',
    technicalBasis: `D-12 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); Sun in house ${varga.planets.Sun.house}, Moon in house ${varga.planets.Moon.house}.`,
  };
}

function buildD16Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 4, 11], ['Venus', 'Moon'], calc);
  const activeNow = activeLords.has('Venus') || activeLords.has('Moon') || activeLords.has(ev.lagnaLord);

  const headline = `Everyday happiness comes to you through ${lagnaTrait.tone} comforts, reliable travel, and surroundings that feel genuinely peaceful.`;

  const p1 = `This chart looks at everyday comforts, vehicles, conveniences, and simple inner contentment. Your taste leans toward ${lagnaTrait.homeStyle}, and you appreciate practical conveniences that save time and make daily life gentler for you and your family.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'everyday comforts and vehicles')} With ${ev.karakaSummary}, you tend to enjoy upgrading your lifestyle gradually—choosing dependable vehicles, comfortable furnishings, and enjoyable travel rather than empty showiness.`;
  const p3 = `Real contentment does not depend on owning the most expensive things; it comes from enjoying what you have without rushing, maintaining your vehicles and home well, and giving yourself permission to relax without guilt.`;

  return {
    vargaId: 'D16',
    chapterNumber: 10,
    themeGroup: 'Home, Comfort & Heritage',
    plainTitle: 'Comforts, Vehicles & Everyday Joy',
    chartLabel: 'Comforts & Vehicles Chart (D-16)',
    shortScope: 'Quality of daily life, vehicles, travel comfort, and simple happiness',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Clear, ${lagnaTrait.tone} taste in comfort and living spaces`,
      `Everyday ease supported by ${ev.karakaSummary}`,
      'Ability to find real joy in simple, well-kept surroundings and smooth travel',
    ],
    watchOuts: [
      'Avoid buying vehicles or big lifestyle upgrades purely to impress others',
      'Stay calm and unhurried while driving or commuting—patience protects both safety and mood',
    ],
    practicalTip: 'Invest in quality for things you use every single day—a good mattress, comfortable shoes, and a well-maintained vehicle.',
    technicalBasis: `D-16 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); comfort significator Venus in house ${varga.planets.Venus.house}.`,
  };
}

function buildD20Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 5, 9, 12], ['Jupiter', 'Ketu', 'Moon'], calc);
  const activeNow = activeLords.has('Jupiter') || activeLords.has('Ketu') || activeLords.has(ev.lagnaLord);

  const headline = `Your inner peace and spiritual grounding grow naturally through ${lagnaTrait.spiritualStyle}.`;

  const p1 = `Everyone has a different way of finding calm, meaning, and quiet faith during life’s ups and downs. For you, spiritual fulfillment comes most naturally through ${lagnaTrait.spiritualStyle}. You are less interested in hollow rituals and far more moved by sincerity, kindness, and lived truth.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'inner peace and spiritual growth')} Supported by ${ev.karakaSummary}, your sense of deeper meaning tends to deepen naturally with age—especially during quiet retreats, meaningful conversations, or moments of helping others without expecting applause.`;
  const p3 = `Even ten minutes of quiet reflection, prayer, gratitude, or a peaceful morning walk can reset your whole week. When your inner life feels centered, outside worries shrink back to manageable size.`;

  return {
    vargaId: 'D20',
    chapterNumber: 13,
    themeGroup: 'Core Life & Growth',
    plainTitle: 'Inner Peace, Faith & Personal Values',
    chartLabel: 'Spiritual Growth Chart (D-20)',
    shortScope: 'What brings you quiet peace, personal faith, and deeper meaning',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Authentic spiritual connection through ${lagnaTrait.spiritualStyle}`,
      `Inner resilience supported by ${ev.karakaSummary}`,
      'Ability to draw comfort and clarity from quiet reflection during stressful times',
    ],
    watchOuts: [
      'Avoid letting everyday busyness squeeze out all quiet time for reflection',
      'Trust simple, sincere inner practices rather than chasing complicated or fear-based promises',
    ],
    practicalTip: 'Keep a short daily anchor—five quiet minutes of gratitude, breath, or prayer before checking messages.',
    technicalBasis: `D-20 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); Jupiter in house ${varga.planets.Jupiter.house}, Ketu in house ${varga.planets.Ketu.house}.`,
  };
}

function buildD24Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 4, 5, 9], ['Mercury', 'Jupiter'], calc);
  const activeNow = activeLords.has('Mercury') || activeLords.has('Jupiter') || activeLords.has(ev.lagnaLord);

  const headline = `You learn best through ${lagnaTrait.learningStyle}, making lifelong curiosity one of your quiet superpowers.`;

  const p1 = `In education, formal qualifications, and practical mastery, your mind works best through ${lagnaTrait.learningStyle}. When a subject genuinely catches your interest, you can absorb complex ideas and turn them into useful, real-world judgment.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'education and intellectual mastery')} Your learning chart shows ${ev.karakaSummary}. Whether through university degrees, specialized certifications, or self-directed study later in adulthood, your education keeps paying dividends long after school ends.`;
  const p3 = `Do not underestimate your capacity to pick up new skills at any stage of life. Teaching or explaining what you know to someone else is often the fastest way to cement your own mastery.`;

  return {
    vargaId: 'D24',
    chapterNumber: 9,
    themeGroup: 'Career & Finances',
    plainTitle: 'Education, Learning & Mastery',
    chartLabel: 'Education Chart (D-24)',
    shortScope: 'How you learn best, academic strengths, and lifelong skill-building',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Natural learning rhythm built around ${lagnaTrait.learningStyle}`,
      `Intellectual growth backed by ${ev.karakaSummary}`,
      'Strong ability to apply knowledge practically rather than leaving it as dry theory',
    ],
    watchOuts: [
      'Avoid studying passively for hours without breaks—active recall and real examples suit you better',
      'Do not let early academic setbacks define you; your real mastery grows through steady curiosity',
    ],
    practicalTip: 'Pick one meaningful skill or book topic each quarter and apply what you learn directly to daily life or work.',
    technicalBasis: `D-24 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); Mercury in house ${varga.planets.Mercury.house}, Jupiter in house ${varga.planets.Jupiter.house}.`,
  };
}

function buildD27Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 5, 9, 10], ['Sun', 'Mars', 'Moon'], calc);
  const element = SIGN_ELEMENTS[varga.lagnaSignIndex];
  const activeNow = activeLords.has('Sun') || activeLords.has('Mars') || activeLords.has(ev.lagnaLord);

  const elementCare =
    element === 'fire'
      ? 'cooling hydration, regular movement, and stepping back before burnout sets in'
      : element === 'earth'
        ? 'consistent daily walking, lighter evening meals, and keeping joints supple'
        : element === 'air'
          ? 'steady sleep times, warm nourishing food, and quiet breaks from mental overload'
          : 'emotional calm, gentle cardio, and protecting your rest when caring for others';

  const headline = `Your physical stamina is ${lagnaTrait.tone}, and your body responds best to ${elementCare}.`;

  const p1 = `This chart looks at physical stamina, resilience, and everyday energy levels. Your body naturally shows ${lagnaTrait.energyStyle}. Rather than ignoring small warning signs until exhaustion hits, listening early to tiredness or tension keeps your strength remarkably dependable.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'physical vitality and stamina')} With ${ev.karakaSummary}, your energy rebounds quickly whenever you combine sensible daily movement, regular meal times, and restorative sleep.`;
  const p3 = `Small, sustainable health routines outperform extreme crash diets or sporadic intense workouts. Treating sleep and daily movement as non-negotiable appointments protects your energy for everything else you love.`;

  return {
    vargaId: 'D27',
    chapterNumber: 11,
    themeGroup: 'Core Life & Growth',
    plainTitle: 'Physical Stamina & Everyday Energy',
    chartLabel: 'Vitality Chart (D-27)',
    shortScope: 'Natural energy reserves, recovery speed, and healthy daily habits',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Reliable vitality supported by ${ev.karakaSummary}`,
      `Clear body signals that respond well to ${elementCare}`,
      'Strong recovery capacity when daily routines stay consistent',
    ],
    watchOuts: [
      'Avoid pushing through prolonged sleep deprivation or skipping regular meals during busy weeks',
      'Remember that this is lifestyle guidance, not medical advice—always rely on qualified doctors for health care',
    ],
    practicalTip: `Anchor your week around ${elementCare} so your energy stays steady instead of swinging between highs and crashes.`,
    technicalBasis: `D-27 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); Sun in house ${varga.planets.Sun.house}, Mars in house ${varga.planets.Mars.house}.`,
  };
}

function buildD30Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 5, 9, 11], ['Saturn', 'Mars', 'Jupiter'], calc);
  const mode = SIGN_MODES[varga.lagnaSignIndex];
  const activeNow = activeLords.has('Saturn') || activeLords.has('Mars') || activeLords.has(ev.lagnaLord);

  const stressHabit =
    mode === 'mover'
      ? 'acting too fast when frustrated or taking on too many battles at once'
      : mode === 'builder'
        ? 'holding on to stubborn habits or carrying quiet stress longer than necessary'
        : 'overanalyzing setbacks or letting outside opinions shake your confidence';

  const headline = `You bounce back from setbacks by staying ${lagnaTrait.tone}, and your biggest safeguard is watching out for ${stressHabit}.`;

  const p1 = `Every life includes unexpected bumps, delays, and testing seasons—this chart simply highlights where stress tends to creep in and how you overcome it. Under pressure, your main blind spot can be ${stressHabit}. Simply recognizing that pattern early removes half its sting.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'resilience through life’s challenges')} Supported by ${ev.karakaSummary}, you possess quiet staying power that helps you turn temporary detours into wiser boundaries and stronger judgment.`;
  const p3 = `You protect yourself best from avoidable headaches through ordinary practical habits: double-checking agreements, keeping calm in disagreements, choosing trustworthy company, and pausing overnight before reacting to upsetting news.`;

  return {
    vargaId: 'D30',
    chapterNumber: 12,
    themeGroup: 'Core Life & Growth',
    plainTitle: 'Navigating Challenges & Resilience',
    chartLabel: 'Resilience Chart (D-30)',
    shortScope: 'Common stress triggers, hidden blind spots, and how you bounce back stronger',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Calm, ${lagnaTrait.tone} capacity to recover from setbacks`,
      `Protective judgment supported by ${ev.karakaSummary}`,
      'Ability to turn tough lessons into clearer boundaries and lasting maturity',
    ],
    watchOuts: [
      `Catch yourself early whenever you slip into ${stressHabit}`,
      'Avoid signing rushed commitments or making major life changes while feeling angry or exhausted',
    ],
    practicalTip: 'Use a 24-hour cooling-off rule for tense messages or unexpected disputes—calm patience almost always protects your best interests.',
    technicalBasis: `D-30 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); Saturn in house ${varga.planets.Saturn.house}, Jupiter in house ${varga.planets.Jupiter.house}.`,
  };
}

function buildD40Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 4, 9, 11], ['Moon', 'Jupiter', 'Venus'], calc);
  const activeNow = activeLords.has('Moon') || activeLords.has(ev.lagnaLord);

  const headline = `Your maternal family heritage and subtle emotional grace carry ${withArticle(lagnaTrait.tone)} tone that quietly supports your peace of mind.`;

  const p1 = `This subtle divisional chart reflects emotional blessings, intuitive comfort, and gentle qualities passed down through your mother’s side of the family. Its tone is ${lagnaTrait.tone}, giving you an understated ability to sense the emotional climate of a room and bring reassurance when people feel unsettled.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'maternal blessings and emotional fortune')} With ${ev.karakaSummary}, moments of unexpected grace often arrive when you stay patient, nurture close family ties, and trust quiet goodwill over noisy competition.`;
  const p3 = `Caring for your emotional well-being—through warmth, forgiveness, and surrounding yourself with kind-hearted people—keeps this quiet reservoir of good fortune flowing smoothly.`;

  return {
    vargaId: 'D40',
    chapterNumber: 14,
    themeGroup: 'Home, Comfort & Heritage',
    plainTitle: 'Maternal Heritage & Emotional Grace',
    chartLabel: 'Maternal Lineage Chart (D-40)',
    shortScope: 'Subtle emotional strengths, maternal blessings, and quiet good fortune',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Gentle, ${lagnaTrait.tone} emotional wisdom inherited from family roots`,
      `Quiet good fortune reflected in ${ev.karakaSummary}`,
      'Natural warmth that helps others feel safe and understood',
    ],
    watchOuts: [
      'Avoid absorbing other people’s worries as if they were all yours to carry',
      'Let go of old family grievances gently so they do not weigh down the present',
    ],
    practicalTip: 'Offer a small act of kindness or appreciation to maternal elders or nurturing figures in your life—it deepens emotional peace.',
    technicalBasis: `D-40 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); Moon in house ${varga.planets.Moon.house}.`,
  };
}

function buildD45Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 5, 9, 10], ['Sun', 'Jupiter', 'Saturn'], calc);
  const activeNow = activeLords.has('Sun') || activeLords.has(ev.lagnaLord);

  const headline = `Your personal character and paternal heritage are anchored in ${lagnaTrait.tone} integrity that earns lasting respect over time.`;

  const p1 = `This chart highlights inner character, ethical backbone, and qualities carried from your father’s side of the family. Its ${lagnaTrait.tone} nature shows that people remember you not just for what you achieve, but for how fairly and honorably you treat others along the way.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'personal integrity and paternal heritage')} Backed by ${ev.karakaSummary}, your long-term standing grows strongest whenever your daily actions match your stated principles—even when shortcuts look tempting.`;
  const p3 = `Over the years, your word becomes one of your most valuable assets. Standing firm on honesty, keeping promises, and mentoring younger people with fairness leaves a legacy others genuinely admire.`;

  return {
    vargaId: 'D45',
    chapterNumber: 15,
    themeGroup: 'Home, Comfort & Heritage',
    plainTitle: 'Character, Integrity & Paternal Heritage',
    chartLabel: 'Character & Paternal Chart (D-45)',
    shortScope: 'Moral compass, trustworthiness, long-term respect, and paternal strengths',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Steadfast, ${lagnaTrait.tone} sense of personal honor and fairness`,
      `Lasting respect supported by ${ev.karakaSummary}`,
      'Trustworthiness that strengthens both career and family leadership',
    ],
    watchOuts: [
      'Avoid being overly harsh on yourself or others when honest mistakes happen',
      'Stay open to feedback so strong principles never turn into rigidity',
    ],
    practicalTip: 'When a choice feels blurry, pick the option you will still feel proud explaining five years from now.',
    technicalBasis: `D-45 rising in ${varga.lagnaSignName}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}); Sun in house ${varga.planets.Sun.house}.`,
  };
}

function buildD60Chapter(
  varga: VargaChartData,
  activeLords: Set<PlanetId>,
  calc: CalculationResult,
): DivisionalPredictionChapter {
  const lagnaTrait = SIGN_STYLE_TRAITS[varga.lagnaSignIndex];
  const ev = evaluateVargaStrength(varga, [1, 5, 9, 10], ['Jupiter', 'Saturn', 'Moon'], calc);
  const isBeneficPortion = varga.lagnaDetail?.toLowerCase().includes('benefic') ?? false;
  const activeNow = activeLords.has(ev.lagnaLord) || activeLords.has('Jupiter') || activeLords.has('Saturn');

  const deeperTone = isBeneficPortion
    ? 'Beneath the surface of daily life, you carry a noticeably protective, grace-filled undercurrent that tends to open timely exits whenever life feels stuck.'
    : 'Your deeper life journey is one of deliberate mastery—meaning key turning points arrive to strip away what is temporary and awaken real inner strength.';

  const p1 = `${deeperTone} This finest-grain chart speaks to your deeper life lessons and the quiet instincts you seemed to arrive with from early childhood. Its ${lagnaTrait.tone} tone suggests that your biggest breakthroughs happen when you stop forcing someone else’s script and trust your own mature wisdom.`;
  const p2 = `${describeLordPlacementPlain(ev.lagnaLordHouse, ev.lagnaLordDignity, 'deeper life purpose')} With ${ev.karakaSummary}, major turning points in your story—even ones that feel surprising at first—tend to redirect you toward deeper peace, truer priorities, and more authentic work and relationships.`;
  const p3 = `Because this chart shifts quickly with birth time (roughly every two minutes), treat its finest nuances as a gentle mirror for self-reflection unless your birth time has been carefully verified. Its core takeaway is simple: live consciously, act with kindness, and let every season make you wiser.`;

  return {
    vargaId: 'D60',
    chapterNumber: 16,
    themeGroup: 'Core Life & Growth',
    plainTitle: 'Deeper Life Lessons & Turning Points',
    chartLabel: 'Deep Destiny Chart (D-60)',
    shortScope: 'Core life themes, quiet turning points, and how wisdom deepens across your journey',
    outlookTone: ev.tone,
    isActiveNow: activeNow,
    headline: deeperTone,
    detailedParagraphs: [p1, p2, p3],
    keyStrengths: [
      `Deep inner intuition with ${withArticle(lagnaTrait.tone)} personal compass`,
      `Long-range growth supported by ${ev.karakaSummary}`,
      isBeneficPortion
        ? 'Timely protection and helpful people appearing at pivotal moments'
        : 'Remarkable capacity to transform turning points into lasting wisdom',
    ],
    watchOuts: [
      'Avoid over-interpreting fine-grain details if your recorded birth time could be off by more than 2 minutes',
      'Resist fatalistic thinking—free will, good habits, and kindness always shape how any chapter unfolds',
    ],
    practicalTip: 'Look back at past turning points that once felt uncertain—notice how they guided you toward the wisdom you rely on today.',
    technicalBasis: `D-60 rising in ${varga.lagnaSignName}${varga.lagnaDetail ? ` (${varga.lagnaDetail})` : ''}; ruler ${ev.lagnaLord} in house ${ev.lagnaLordHouse} (${ev.lagnaLordDignity}). Sensitive to ±2 min birth-time shifts.`,
  };
}

function enrichChapterWithSensitivePoints(
  ch: DivisionalPredictionChapter,
  varga: VargaChartData,
  sp: TaraAndSensitivePointsResult,
): DivisionalPredictionChapter {
  const lagnaLord = SIGNS[varga.lagnaSignIndex].lord;
  const role = evaluatePlanetSensitiveRole(lagnaLord, sp);
  const zsp = sp.zodiacSpecialPoints;
  const nextParagraphs = [...ch.detailedParagraphs];
  const nextStrengths = [...ch.keyStrengths];
  const nextWatchOuts = [...ch.watchOuts];
  const extraBasis: string[] = [];

  const appendToThird = (sentence: string) => {
    const idx = nextParagraphs.length - 1;
    if (idx >= 0) {
      nextParagraphs[idx] = `${nextParagraphs[idx]} ${sentence}`;
    }
  };

  if (ch.vargaId === 'D1') {
    const bbNote = zsp
      ? ` A major lifelong turning point sits in your House ${zsp.bhriguBindu.houseFromLagna} (${zsp.bhriguBindu.houseThemePlain}), which comes alive whenever slow-moving planets pass over that area.`
      : '';
    appendToThird(
      `Your birth-star rhythm sets ${withArticle(sp.lagnaTaraNature.toLowerCase())} personal backdrop, while your deeper fortune turning-point rewards staying true to long-term values and trustworthy mentors.${bbNote}`,
    );
    if (zsp) {
      if (zsp.pushkaraBhagaTargets.length > 0 || zsp.pushkaraNavamshaTargets.length > 0) {
        const blessed = Array.from(
          new Set([...zsp.pushkaraBhagaTargets, ...zsp.pushkaraNavamshaTargets]),
        );
        nextStrengths.push(
          `Built-in protective grace (Pushkara degrees) supporting ${blessed.slice(0, 4).join(', ')} through life’s ups and downs`,
        );
      }
      if (zsp.vargottamaTargets.length > 0) {
        nextStrengths.push(
          `Steadfast staying power (Vargottama) anchoring ${zsp.vargottamaTargets.slice(0, 4).join(', ')} across both your outer and inner charts`,
        );
      }
      if (zsp.mrityuBhagaTargets.length > 0) {
        nextWatchOuts.push(
          `Take extra care with health, travel safety, and key commitments during periods led by ${zsp.mrityuBhagaTargets.join(', ')} (sensitive Mrityu Bhaga degree)`,
        );
      }
      if (zsp.gandantaTargets.length > 0) {
        nextWatchOuts.push(
          `Give yourself patience during intense emotional or life-direction transitions tied to ${zsp.gandantaTargets.join(', ')} (water–fire Gandanta junction)`,
        );
      }
      extraBasis.push(
        `Bhrigu Bindu: ${zsp.bhriguBindu.signName} ${zsp.bhriguBindu.degreeFormatted} (H${zsp.bhriguBindu.houseFromLagna}); Yogi: ${zsp.yogiAvayogi.yogiPlanet}, Avayogi: ${zsp.yogiAvayogi.avayogiPlanet}.`,
      );
    }
    extraBasis.push(
      `Tara Chakra: Lagna in ${sp.lagnaTaraName} Tara (${sp.lagnaTaraNature}); 73rd Navamsha in ${sp.navamsha73FromLagna.zodiacSignName} (D-9 ${sp.navamsha73FromLagna.divisionalSignName}).`,
    );
  } else if (ch.vargaId === 'D3') {
    const specSummary =
      zsp && zsp.specialDrekkanas.length > 0
        ? ` Your chart’s special effort signatures (${Array.from(
            new Set(zsp.specialDrekkanas.flatMap((d) => d.categories)),
          ).join(', ')}) add extra flavor to how you handle movement, responsibilities, and decisive action.`
        : '';
    appendToThird(
      `Whenever your chart’s sharper energy-reset phase comes around, pacing major commitments, resting well, and double-checking details keeps your courage working for you rather than burning you out.${specSummary}`,
    );
    nextWatchOuts.push(
      `During busy stretches tied to your 22nd Drekkana ruler (${sp.drekkana22FromLagna.primaryLord}), guard against overwork and verify important agreements patiently`,
    );
    extraBasis.push(
      `22nd Drekkana (Khara): ${sp.drekkana22FromLagna.zodiacSignName} ${sp.drekkana22FromLagna.degreeBandFormatted} → D-3 ${sp.drekkana22FromLagna.divisionalSignName} (Lord: ${sp.drekkana22FromLagna.primaryLord}).`,
    );
  } else if (ch.vargaId === 'D9') {
    appendToThird(
      `Your deeper chart balances three key turning points: a partnership mirror point that spotlights marriage and commitments, an emotional reset point inviting calm listening rather than rushed reactions, and a rise-of-fortune point that rewards shared values and honest dedication.`,
    );
    nextStrengths.push(
      `73rd Navamsha fortune resonance connecting ${sp.navamsha73FromLagna.rashiLord} and ${sp.navamsha73FromLagna.primaryLord} for lasting alignment`,
    );
    nextWatchOuts.push(
      `During emotional reset phases linked to ${sp.navamsha64FromMoon.primaryLord} (64th Navamsha) or partnership tests at ${sp.navamsha55FromLagna.zodiacSignName} (55th Navamsha), choose calm dialogue over rushed reactions`,
    );
    extraBasis.push(
      `55th Navamsha (Lagna): ${sp.navamsha55FromLagna.zodiacSignName}; 64th Navamsha (Moon): D-9 ${sp.navamsha64FromMoon.divisionalSignName} (${sp.navamsha64FromMoon.primaryLord}); 73rd Navamsha (Lagna): ${sp.navamsha73FromLagna.zodiacSignName} / D-9 ${sp.navamsha73FromLagna.divisionalSignName}.`,
    );
  } else if (ch.vargaId === 'D10') {
    if (zsp) {
      const karmaNak = zsp.specialNakshatras.find((n) => n.countFromMoon === 10);
      const abhishekaNak = zsp.specialNakshatras.find((n) => n.countFromMoon === 27);
      appendToThird(
        `In career timing, major public milestones often gather when slow planets pass through your career-switch star (${karmaNak?.nakshatraName ?? '10th star'}) or your recognition star (${abhishekaNak?.nakshatraName ?? '27th star'}), while periods led by your natural helper planet (${zsp.yogiAvayogi.yogiPlanet}) tend to open doors more smoothly.`,
      );
      nextStrengths.push(
        `Career elevation and recognition switch activated via ${abhishekaNak?.nakshatraName ?? '27th Abhisheka'} & ${karmaNak?.nakshatraName ?? '10th Karma'} stars`,
      );
      nextWatchOuts.push(
        `During work stress peaks tied to your 88th Navamsha (${sp.navamsha88FromLagna.zodiacSignName}) or ${zsp.yogiAvayogi.avayogiPlanet} (Avayogi), stay diplomatic and avoid abrupt workplace clashes`,
      );
      extraBasis.push(
        `Special Stars: 10th Karma (${karmaNak?.nakshatraName}), 27th Abhisheka (${abhishekaNak?.nakshatraName}); 88th Navamsha: ${sp.navamsha88FromLagna.zodiacSignName}.`,
      );
    }
  } else if (ch.vargaId === 'D27' || ch.vargaId === 'D30') {
    const vainashika = zsp?.specialNakshatras.find((n) => n.countFromMoon === 22);
    const manasa = zsp?.specialNakshatras.find((n) => n.countFromMoon === 25);
    nextWatchOuts.push(
      `Stay extra consistent with sleep, stress recovery, and routine check-ins during periods linked to ${sp.drekkana22FromLagna.primaryLord} (22nd Drekkana), ${sp.navamsha64FromMoon.primaryLord} (64th Navamsha), or your 88th/108th closure zones`,
    );
    if (vainashika && manasa) {
      appendToThird(
        `Protecting your peace of mind is easiest when you notice emotional fatigue early—especially during heavy transit passages over your ${manasa.nakshatraName} (mental peace) or ${vainashika.nakshatraName} (caution) birth-star switches.`,
      );
      extraBasis.push(
        `22nd Vainashika Star: ${vainashika.nakshatraName}; 25th Manasa Star: ${manasa.nakshatraName}; 88th/108th Navamsha: ${sp.navamsha88FromMoon.zodiacSignName} / ${sp.navamsha108FromLagna.zodiacSignName}.`,
      );
    }
    extraBasis.push(
      `Sensitive resilience markers: 22nd Drekkana lord ${sp.drekkana22FromLagna.primaryLord}; 64th Navamsha lord ${sp.navamsha64FromMoon.primaryLord}.`,
    );
  } else if (role.isKharaLordLagna || role.is64thLordMoon) {
    nextWatchOuts.push(
      `Because this area’s main rhythm ties into a sensitive turning point (${role.isKharaLordLagna ? '22nd Drekkana' : '64th Navamsha'}), steady pacing and careful checks protect long-term results`,
    );
    extraBasis.push(`Key ruler ${lagnaLord}: ${role.tags.join(' · ')}.`);
  } else if (role.hasDharmicPivot) {
    nextStrengths.push(
      `Supported by your 73rd Navamsha turning point, which brings timely clarity and principled breakthroughs in this area`,
    );
    extraBasis.push(`Key ruler ${lagnaLord}: ${role.tags.join(' · ')}.`);
  } else if (role.taraInfo.dashaTaraNature === 'Auspicious') {
    nextStrengths.push(
      `Naturally aided by a supportive ${role.taraInfo.dashaTaraName} Tara rhythm when its timing periods unfold`,
    );
    extraBasis.push(`Ruler ${lagnaLord} Tara: ${role.taraInfo.dashaTaraName} (${role.taraInfo.dashaTaraNature}).`);
  }

  // Ruler-specific Fixed Zodiacal / Yogi-Avayogi / Special Drekkana enrichments for every chapter
  if (zsp) {
    const rulerFixed = zsp.fixedZodiacHits.filter((h) => h.target === lagnaLord);
    if (
      rulerFixed.some(
        (h) =>
          h.pointType === 'Pushkara Bhaga' ||
          h.pointType === 'Pushkara Navamsha' ||
          h.pointType === 'Vargottama',
      )
    ) {
      const types = rulerFixed
        .filter((h) => h.tone === 'Supportive')
        .map((h) => h.pointType)
        .join(' + ');
      nextStrengths.push(
        `This area’s guiding planet (${lagnaLord}) sits in a protective ${types} zone, giving steady resilience and dependable long-term growth`,
      );
    }
    if (rulerFixed.some((h) => h.pointType === 'Mrityu Bhaga' || h.pointType === 'Gandanta')) {
      const types = rulerFixed
        .filter((h) => h.pointType === 'Mrityu Bhaga' || h.pointType === 'Gandanta')
        .map((h) => h.pointType)
        .join(' + ');
      nextWatchOuts.push(
        `Because ${lagnaLord} carries a delicate ${types} placement, avoid shortcuts or rushed bets when this life area heats up`,
      );
    }
    if (lagnaLord === zsp.yogiAvayogi.yogiPlanet) {
      nextStrengths.push(
        `Directly backed by your chart’s Yogi helper planet (${lagnaLord}), making supportive people and openings easier to attract here`,
      );
    } else if (lagnaLord === zsp.yogiAvayogi.avayogiPlanet) {
      nextWatchOuts.push(
        `Because ${lagnaLord} acts as your Avayogi "speed-bump" planet, plan extra time and patience so minor delays never derail your goals`,
      );
    }
  }

  return {
    ...ch,
    detailedParagraphs: nextParagraphs,
    keyStrengths: nextStrengths,
    watchOuts: nextWatchOuts,
    technicalBasis:
      extraBasis.length > 0 ? `${ch.technicalBasis} ${extraBasis.join(' ')}` : ch.technicalBasis,
  };
}

// --- PARASHARI 7-LAYER SYNTHESIS (YOGAS, ASHTAKAVARGA, SHADBALA/VIMSHOPAKA, BHAVA BALA/SANDHI, AVASTHAS, SPECIAL LAGNAS/UPAGRAHAS, BIRTH PANCHANG & DAY/NIGHT) ---

const VARA_NAMES_PLAIN = [
  'Sunday (Ravivara)',
  'Monday (Somavara)',
  'Tuesday (Mangalavara)',
  'Wednesday (Budhavara)',
  'Thursday (Guruvara)',
  'Friday (Shukravara)',
  'Saturday (Shanivara)',
];
const VARA_LORDS: SevenPlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];
const TITHI_NAMES_LIST = [
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashthi',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dwadashi',
  'Trayodashi',
  'Chaturdashi',
  'Purnima',
];
const NITYA_YOGA_DEFS: Array<{ name: string; nature: 'Auspicious' | 'Neutral' | 'Inauspicious' }> = [
  { name: 'Vishkambha', nature: 'Inauspicious' },
  { name: 'Priti', nature: 'Auspicious' },
  { name: 'Ayushman', nature: 'Auspicious' },
  { name: 'Saubhagya', nature: 'Auspicious' },
  { name: 'Shobhana', nature: 'Auspicious' },
  { name: 'Atiganda', nature: 'Inauspicious' },
  { name: 'Sukarma', nature: 'Auspicious' },
  { name: 'Dhriti', nature: 'Auspicious' },
  { name: 'Shula', nature: 'Inauspicious' },
  { name: 'Ganda', nature: 'Inauspicious' },
  { name: 'Vriddhi', nature: 'Auspicious' },
  { name: 'Dhruva', nature: 'Auspicious' },
  { name: 'Vyaghata', nature: 'Inauspicious' },
  { name: 'Harshana', nature: 'Auspicious' },
  { name: 'Vajra', nature: 'Inauspicious' },
  { name: 'Siddhi', nature: 'Auspicious' },
  { name: 'Vyatipata', nature: 'Inauspicious' },
  { name: 'Variyan', nature: 'Auspicious' },
  { name: 'Parigha', nature: 'Inauspicious' },
  { name: 'Shiva', nature: 'Auspicious' },
  { name: 'Siddha', nature: 'Auspicious' },
  { name: 'Sadhya', nature: 'Auspicious' },
  { name: 'Shubha', nature: 'Auspicious' },
  { name: 'Shukla', nature: 'Auspicious' },
  { name: 'Brahma', nature: 'Auspicious' },
  { name: 'Indra', nature: 'Auspicious' },
  { name: 'Vaidhriti', nature: 'Inauspicious' },
];
const MOVABLE_KARANA_LIST = [
  'Bava',
  'Balava',
  'Kaulava',
  'Taitila',
  'Gara',
  'Vanija',
  'Vishti (Bhadra)',
];

interface BirthPanchangProfile {
  isDayBirth: boolean;
  varaName: string;
  varaLord: SevenPlanetId;
  paksha: 'Shukla' | 'Krishna';
  tithiNumber: number;
  tithiName: string;
  tithiGroup: 'Nanda (Joyful)' | 'Bhadra (Steady)' | 'Jaya (Driven)' | 'Rikta (Detached / Reflective)' | 'Purna (Complete)';
  nityaYogaName: string;
  nityaYogaNature: 'Auspicious' | 'Neutral' | 'Inauspicious';
  karanaName: string;
  karanaType: 'Movable' | 'Fixed';
  moonNakshatra: string;
  dayNightFavored: Set<PlanetId>;
  dayNightSubdued: Set<PlanetId>;
  summaryLine: string;
}

function computeBirthPanchang(calc: CalculationResult): BirthPanchangProfile {
  const sun = calc.planets.find((p) => p.id === 'Sun');
  const moon = calc.planets.find((p) => p.id === 'Moon');
  const sunLon = sun?.longitude ?? 0;
  const moonLon = moon?.longitude ?? 0;
  const isDayBirth = calc.phase2.isDayBirth;

  // Derive Vedic weekday from local birth date, rolling back 1 day if born before local sunrise
  const localIso = calc.timezone.localIso || '';
  const datePart = localIso.slice(0, 10);
  const birthTimePart = localIso.slice(11, 19); // HH:mm:ss
  const sunriseTimePart =
    calc.phase2.sunriseLocalIso && calc.phase2.sunriseLocalIso.includes('T')
      ? calc.phase2.sunriseLocalIso.slice(11, 19)
      : (calc.phase2.sunriseLocalIso || '06:00:00').slice(0, 8);
  const [y, m, d] = datePart.split('-').map(Number);
  const civilDayIdx =
    Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
      ? new Date(Date.UTC(y, m - 1, d)).getUTCDay()
      : 0;
  const bornBeforeSunrise =
    !isDayBirth &&
    birthTimePart.length >= 5 &&
    sunriseTimePart.length >= 5 &&
    birthTimePart < sunriseTimePart;
  const varaIdx = ((bornBeforeSunrise ? civilDayIdx - 1 : civilDayIdx) % 7 + 7) % 7;
  const varaName = VARA_NAMES_PLAIN[varaIdx];
  const varaLord = VARA_LORDS[varaIdx];

  const diff = normalizeDegrees(moonLon - sunLon);
  const tithiIndex0 = Math.floor(diff / 12); // 0..29
  const paksha: 'Shukla' | 'Krishna' = tithiIndex0 < 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = tithiIndex0 % 15; // 0..14
  const tithiName = tithiIndex0 === 29 ? 'Amavasya' : TITHI_NAMES_LIST[tithiInPaksha];
  const groupMod = tithiInPaksha % 5;
  const tithiGroup: BirthPanchangProfile['tithiGroup'] =
    groupMod === 0
      ? 'Nanda (Joyful)'
      : groupMod === 1
        ? 'Bhadra (Steady)'
        : groupMod === 2
          ? 'Jaya (Driven)'
          : groupMod === 3
            ? 'Rikta (Detached / Reflective)'
            : 'Purna (Complete)';

  const yogaSum = normalizeDegrees(sunLon + moonLon);
  const yogaIdx = Math.min(26, Math.floor(yogaSum / (360 / 27)));
  const yogaDef = NITYA_YOGA_DEFS[yogaIdx];

  const karanaNum = Math.floor(diff / 6) + 1;
  let karanaName = '';
  let karanaType: 'Movable' | 'Fixed' = 'Movable';
  if (karanaNum === 1) {
    karanaName = 'Kimstughna';
    karanaType = 'Fixed';
  } else if (karanaNum === 58) {
    karanaName = 'Shakuni';
    karanaType = 'Fixed';
  } else if (karanaNum === 59) {
    karanaName = 'Chatushpada';
    karanaType = 'Fixed';
  } else if (karanaNum === 60) {
    karanaName = 'Naga';
    karanaType = 'Fixed';
  } else {
    karanaName = MOVABLE_KARANA_LIST[(karanaNum - 2) % 7];
  }

  // Classical BPHS Day/Night (Natonnata) planetary strength rule
  const dayNightFavored = new Set<PlanetId>(
    isDayBirth ? ['Sun', 'Jupiter', 'Saturn'] : ['Moon', 'Mars', 'Venus'],
  );
  const dayNightSubdued = new Set<PlanetId>(
    isDayBirth ? ['Moon', 'Mars', 'Venus'] : ['Sun', 'Jupiter', 'Saturn'],
  );

  const moonNak = moon ? `${moon.nakshatraName} (Pada ${moon.pada})` : 'Natal Moon Star';
  const summaryLine = `${isDayBirth ? 'Day Birth' : 'Night Birth'} · ${varaName} (Lord: ${varaLord}) · ${paksha} ${tithiName} · ${yogaDef.name} Yoga · ${karanaName} Karana`;

  return {
    isDayBirth,
    varaName,
    varaLord,
    paksha,
    tithiNumber: tithiIndex0 + 1,
    tithiName,
    tithiGroup,
    nityaYogaName: yogaDef.name,
    nityaYogaNature: yogaDef.nature,
    karanaName,
    karanaType,
    moonNakshatra: moonNak,
    dayNightFavored,
    dayNightSubdued,
    summaryLine,
  };
}

interface VargaDomainProfile {
  anchorHouses: number[];
  primaryKarakas: PlanetId[];
  specialLagnaIds: string[];
  yogaMatcher: (y: YogaResult) => boolean;
}

const VARGA_DOMAIN_PROFILES: Record<VargaId, VargaDomainProfile> = {
  D1: {
    anchorHouses: [1],
    primaryKarakas: ['Sun', 'Moon', 'Jupiter'],
    specialLagnaIds: ['bhava_lagna'],
    yogaMatcher: (y) =>
      y.category === 'Pancha Mahapurusha' ||
      y.category === 'Raja Yoga' ||
      y.id === 'gajakesari' ||
      y.id === 'budhaditya' ||
      y.id === 'kalasarpa_yoga' ||
      y.id === 'kemadruma' ||
      y.housesInvolved.includes(1),
  },
  D2: {
    anchorHouses: [2, 11],
    primaryKarakas: ['Jupiter', 'Venus', 'Mercury'],
    specialLagnaIds: ['hora_lagna', 'indu_lagna'],
    yogaMatcher: (y) =>
      y.category === 'Dhana Yoga' ||
      y.id === 'sunapha' ||
      y.id === 'durudhara' ||
      y.id === 'chandra_mangala' ||
      y.id === 'shakata' ||
      y.housesInvolved.includes(2) ||
      y.housesInvolved.includes(11),
  },
  D3: {
    anchorHouses: [3],
    primaryKarakas: ['Mars', 'Mercury', 'Jupiter'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.id === 'ruchaka' ||
      y.id === 'viparita_6' ||
      y.housesInvolved.includes(3),
  },
  D4: {
    anchorHouses: [4],
    primaryKarakas: ['Moon', 'Mars', 'Venus'],
    specialLagnaIds: ['indu_lagna', 'hora_lagna'],
    yogaMatcher: (y) =>
      y.category === 'Dhana Yoga' ||
      y.id === 'malavya' ||
      y.id === 'durudhara' ||
      y.id === 'shakata' ||
      y.housesInvolved.includes(4),
  },
  D7: {
    anchorHouses: [5],
    primaryKarakas: ['Jupiter', 'Moon', 'Venus'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.id === 'hamsa' ||
      y.id === 'gajakesari' ||
      y.housesInvolved.includes(5),
  },
  D9: {
    anchorHouses: [7, 9],
    primaryKarakas: ['Venus', 'Jupiter'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.id === 'mangal_dosha' ||
      y.id === 'malavya' ||
      y.id === 'dharma_karmadhipati' ||
      y.id === 'gajakesari' ||
      y.housesInvolved.includes(7),
  },
  D10: {
    anchorHouses: [10],
    primaryKarakas: ['Saturn', 'Sun', 'Mercury'],
    specialLagnaIds: ['ghatika_lagna', 'varnada_lagna'],
    yogaMatcher: (y) =>
      y.category === 'Raja Yoga' ||
      y.category === 'Pancha Mahapurusha' ||
      y.id === 'amala_yoga' ||
      y.id === 'budhaditya' ||
      y.id === 'adhi_yoga' ||
      y.housesInvolved.includes(10),
  },
  D12: {
    anchorHouses: [4, 9],
    primaryKarakas: ['Sun', 'Moon'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.category === 'Solar Yoga' ||
      y.category === 'Lunar Yoga' ||
      y.housesInvolved.includes(4) ||
      y.housesInvolved.includes(9),
  },
  D16: {
    anchorHouses: [4],
    primaryKarakas: ['Venus', 'Moon'],
    specialLagnaIds: ['hora_lagna', 'indu_lagna'],
    yogaMatcher: (y) =>
      y.id === 'malavya' ||
      y.id === 'durudhara' ||
      y.category === 'Dhana Yoga' ||
      y.housesInvolved.includes(4),
  },
  D20: {
    anchorHouses: [9, 12],
    primaryKarakas: ['Jupiter', 'Ketu', 'Moon'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.id === 'hamsa' ||
      y.id === 'viparita_12' ||
      y.id === 'kalasarpa_yoga' ||
      y.housesInvolved.includes(9) ||
      y.housesInvolved.includes(12),
  },
  D24: {
    anchorHouses: [4, 5],
    primaryKarakas: ['Mercury', 'Jupiter'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.id === 'budhaditya' ||
      y.id === 'bhadra' ||
      y.id === 'hamsa' ||
      y.id === 'gajakesari' ||
      y.housesInvolved.includes(5),
  },
  D27: {
    anchorHouses: [1, 6],
    primaryKarakas: ['Sun', 'Mars', 'Moon'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.id === 'ruchaka' ||
      y.id === 'viparita_6' ||
      y.id === 'ubhayachari' ||
      y.housesInvolved.includes(6),
  },
  D30: {
    anchorHouses: [6, 8],
    primaryKarakas: ['Saturn', 'Mars', 'Jupiter'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.category === 'Viparita / Cancellation' ||
      y.id === 'kalasarpa_yoga' ||
      y.id === 'shasha' ||
      y.housesInvolved.includes(8),
  },
  D40: {
    anchorHouses: [4],
    primaryKarakas: ['Moon', 'Jupiter', 'Venus'],
    specialLagnaIds: [],
    yogaMatcher: (y) =>
      y.id === 'gajakesari' ||
      y.id === 'durudhara' ||
      y.id === 'kemadruma' ||
      y.housesInvolved.includes(4),
  },
  D45: {
    anchorHouses: [9],
    primaryKarakas: ['Sun', 'Jupiter', 'Saturn'],
    specialLagnaIds: ['ghatika_lagna'],
    yogaMatcher: (y) =>
      y.id === 'dharma_karmadhipati' ||
      y.category === 'Solar Yoga' ||
      y.category === 'Raja Yoga' ||
      y.housesInvolved.includes(9),
  },
  D60: {
    anchorHouses: [1, 9, 12],
    primaryKarakas: ['Jupiter', 'Saturn', 'Moon'],
    specialLagnaIds: ['bhava_lagna'],
    yogaMatcher: (y) =>
      y.category === 'Viparita / Cancellation' ||
      y.category === 'Pancha Mahapurusha' ||
      y.id === 'kalasarpa_yoga',
  },
  D150: {
    anchorHouses: [1],
    primaryKarakas: ['Jupiter', 'Saturn', 'Moon'],
    specialLagnaIds: [],
    yogaMatcher: () => false,
  },
};

function isCautionOrDoshaYoga(y: YogaResult): boolean {
  return (
    y.category === 'Dosha / Caution' ||
    y.id === 'kemadruma' ||
    y.id === 'shakata'
  );
}

function isMitigatedCautionYoga(y: YogaResult): boolean {
  return /mitigated|cancelled|bhanga|partial/i.test(y.name);
}

function toneToBaseScore(tone: PredictionOutlookTone): number {
  if (tone === 'Naturally Supportive') return 70;
  if (tone === 'Steady with Effort') return 56;
  return 42;
}

function scoreToOutlookTone(score: number): PredictionOutlookTone {
  if (score >= 66) return 'Naturally Supportive';
  if (score >= 48) return 'Steady with Effort';
  return 'Growth Through Experience';
}

function enrichChapterWithParashari(
  ch: DivisionalPredictionChapter,
  varga: VargaChartData,
  calc: CalculationResult,
  panchang: BirthPanchangProfile,
): DivisionalPredictionChapter {
  const domain = VARGA_DOMAIN_PROFILES[ch.vargaId];
  const lagnaLord = SIGNS[varga.lagnaSignIndex].lord as SevenPlanetId;
  const ascSign = calc.ascendant.signIndex;
  const primaryHouse = domain.anchorHouses[0] ?? 1;
  const primaryHouseSign = (ascSign + primaryHouse - 1) % 12;
  const d1LagnaLord = calc.planets.find((p) => p.id === lagnaLord);

  const nextParagraphs = [...ch.detailedParagraphs];
  const nextStrengths = [...ch.keyStrengths];
  const nextWatchOuts = [...ch.watchOuts];
  const summaryChips: string[] = [];
  const extraBasis: string[] = [];
  let delta = 0;

  const appendToSecond = (sentence: string) => {
    const idx = Math.min(1, nextParagraphs.length - 1);
    if (idx >= 0) {
      nextParagraphs[idx] = `${nextParagraphs[idx]} ${sentence}`;
    }
  };

  // 1. YOGAS & DOSHAS (phase2.yogas)
  const presentYogas = (calc.phase2.yogas ?? []).filter((y) => y.isPresent);
  const matchedYogas = presentYogas.filter(
    (y) => domain.yogaMatcher(y) || y.involvedPlanets.includes(lagnaLord),
  );
  const supportiveYogas = matchedYogas.filter(
    (y) => !isCautionOrDoshaYoga(y) && y.category !== 'Viparita / Cancellation',
  );
  const resilienceYogas = matchedYogas.filter((y) => y.category === 'Viparita / Cancellation');
  const cautionYogas = matchedYogas.filter((y) => isCautionOrDoshaYoga(y));

  if (supportiveYogas.length > 0) {
    delta += Math.min(9, supportiveYogas.length * 4 + 1);
    const names = supportiveYogas.slice(0, 2).map((y) => y.name);
    summaryChips.push(`Yogas: ${names.join(', ')}`);
    extraBasis.push(`Supportive Yogas: ${supportiveYogas.slice(0, 3).map((y) => y.name).join(', ')}.`);
    nextStrengths.push(
      `Backed by notable chart combinations (${names.join(' & ')}) that elevate long-term results in this area`,
    );
  }
  if (resilienceYogas.length > 0) {
    delta += 4;
    const rName = resilienceYogas[0].name;
    summaryChips.push(`Resilience: ${rName}`);
    extraBasis.push(`Cancellation / Resilience Yoga: ${rName}.`);
    nextStrengths.push(
      `Built-in comeback strength (${rName}) that turns early hurdles into durable wisdom and late-stage wins`,
    );
  }
  if (cautionYogas.length > 0) {
    const unmitigated = cautionYogas.filter((y) => !isMitigatedCautionYoga(y));
    delta -= unmitigated.length > 0 ? 5 : 1;
    const cYoga = unmitigated[0] ?? cautionYogas[0];
    summaryChips.push(`Watch: ${cYoga.name}`);
    extraBasis.push(`Caution / Dosha pattern: ${cYoga.name} (${cYoga.conditionSummary})`);
    if (cYoga.id === 'mangal_dosha') {
      nextWatchOuts.push(
        isMitigatedCautionYoga(cYoga)
          ? 'Strong passion and independence in partnerships are well-balanced overall—channel that drive into shared goals rather than debating small issues'
          : 'High passion and directness in close relationships call for patient listening, calm conflict habits, and honoring mutual space',
      );
    } else if (cYoga.id === 'kalasarpa_yoga') {
      nextWatchOuts.push(
        'Life momentum can feel all-or-nothing at turning points; steady daily routines and patient pacing turn intense drive into lasting achievement',
      );
    } else {
      nextWatchOuts.push(
        `Because ${cYoga.name} touches this life area, keeping supportive allies and steady reserves protects your momentum`,
      );
    }
  }

  // 2. ASHTAKAVARGA (SAV / BAV / KAKSHYA)
  const av = calc.phase2.ashtakavarga;
  const savBindus = av?.sarva?.signs?.[primaryHouseSign] ?? 28;
  const bavBindus =
    d1LagnaLord && av?.bhinna?.[lagnaLord]
      ? av.bhinna[lagnaLord].signs[d1LagnaLord.signIndex]
      : null;
  const kakshyaLords =
    d1LagnaLord && av?.kakshyaMap?.[lagnaLord]
      ? av.kakshyaMap[lagnaLord][d1LagnaLord.signIndex] ?? []
      : [];
  if (savBindus >= 30) delta += 5;
  else if (savBindus <= 24) delta -= 4;
  if (bavBindus !== null) {
    if (bavBindus >= 5) delta += 3;
    else if (bavBindus <= 2) delta -= 3;
  }
  summaryChips.push(
    `SAV H${primaryHouse}: ${savBindus}${bavBindus !== null ? ` · BAV ${lagnaLord}: ${bavBindus}/8` : ''}`,
  );
  extraBasis.push(
    `Ashtakavarga: H${primaryHouse} SAV ${savBindus} pts${
      bavBindus !== null ? `, ${lagnaLord} BAV ${bavBindus}/8 (Kakshya contributors: ${kakshyaLords.length > 0 ? kakshyaLords.join(', ') : 'none'})` : ''
    }.`,
  );

  // 3. FULL SHADBALA & VIMSHOPAKA
  const sbRow = calc.phase2.shadbala.find((s) => s.planet === lagnaLord);
  const vmRow = calc.phase2.vimshopaka.find((v) => v.planet === lagnaLord);
  if (sbRow) {
    if (sbRow.ratio >= 1.25) delta += 4;
    else if (!sbRow.meetsMinimum) delta -= 4;
    if (sbRow.ishtaVerdict === 'Benefic-Yielding') delta += 2;
    else if (sbRow.ishtaVerdict === 'Friction-Prone') delta -= 2;
  }
  if (vmRow) {
    if (vmRow.assessment.startsWith('Ati-Purna') || vmRow.assessment.startsWith('Purna')) delta += 3;
    else if (vmRow.assessment.startsWith('Alpa')) delta -= 3;
  }
  if (sbRow || vmRow) {
    summaryChips.push(
      `${lagnaLord} Strength: ${sbRow ? `${sbRow.totalRupas.toFixed(1)}R (#${sbRow.rank})` : '—'}${vmRow ? ` · ${vmRow.shodashavarga.toFixed(1)}/20` : ''}`,
    );
    extraBasis.push(
      `Shadbala & Vimshopaka (${lagnaLord}): ${
        sbRow
          ? `${sbRow.totalRupas.toFixed(2)}/${sbRow.requiredRupas.toFixed(1)} Rupas (ratio ${sbRow.ratio.toFixed(2)}, rank #${sbRow.rank}${sbRow.ishtaVerdict ? `, ${sbRow.ishtaVerdict}` : ''})`
          : 'n/a'
      }${vmRow ? `; Shodashavarga Vimshopaka ${vmRow.shodashavarga.toFixed(1)}/20 (${vmRow.assessment})` : ''}.`,
    );
  }

  // 4. BHAVA BALA & BHAVA SANDHI
  const bbRow = calc.phase2.bhavaBala?.find((b) => b.house === primaryHouse);
  const sandhiRow = calc.phase2.bhavaSandhi?.byPlanet?.[lagnaLord];
  if (bbRow) {
    if (bbRow.strengthBand === 'Strong') delta += 3;
    else if (bbRow.strengthBand === 'Weak') delta -= 3;
    summaryChips.push(`H${primaryHouse} House Power: ${bbRow.strengthBand} (#${bbRow.rank})`);
    extraBasis.push(
      `Bhava Bala: H${primaryHouse} ranked #${bbRow.rank}/12 (${bbRow.totalRupas.toFixed(2)} Rupas, ${bbRow.strengthBand}).`,
    );
  }
  if (sandhiRow?.isSandhi) {
    delta -= 3;
    summaryChips.push(`Sandhi: ${lagnaLord} (${sandhiRow.distanceToBoundaryDeg.toFixed(1)}° edge)`);
    extraBasis.push(
      `Bhava Sandhi: ${lagnaLord} lies ${sandhiRow.distanceToBoundaryDeg.toFixed(1)}° from house cusp edge (${sandhiRow.band}, delivery ${(sandhiRow.deliveryFactor * 100).toFixed(0)}%).`,
    );
    nextWatchOuts.push(
      `Because this area’s main ruler sits near a house boundary, major initiatives benefit from clearer written boundaries and a patient second pass`,
    );
  }

  // 5. PLANETARY AVASTHAS (Baladi, Jagradadi, Deeptadi, Lajjitadi, Sayanadi)
  const avRow = calc.phase2.avasthas.find((a) => a.planet === lagnaLord);
  if (avRow) {
    if (avRow.baladi.startsWith('Yuva')) delta += 2;
    else if (avRow.baladi.startsWith('Vriddha') || avRow.baladi.startsWith('Mrita')) delta -= 3;
    if (avRow.jagradadi.startsWith('Jagrat')) delta += 2;
    else if (avRow.jagradadi.startsWith('Sushupti')) delta -= 2;
    if (avRow.lajjitadi?.startsWith('Garvita') || avRow.lajjitadi?.startsWith('Mudita')) delta += 2;
    else if (
      avRow.lajjitadi?.startsWith('Lajjita') ||
      avRow.lajjitadi?.startsWith('Kshobhita') ||
      avRow.lajjitadi?.startsWith('Trasta')
    ) {
      delta -= 2;
    }
    if (avRow.sayanadiTone === 'Supportive') delta += 2;
    else if (avRow.sayanadiTone === 'Restful / Cautious') delta -= 1;

    extraBasis.push(
      `Avasthas (${lagnaLord}): ${avRow.baladi}, ${avRow.jagradadi}, ${avRow.deeptadi}${avRow.lajjitadi ? `, ${avRow.lajjitadi}` : ''}${avRow.sayanadi ? `, ${avRow.sayanadi}` : ''}.`,
    );
  }

  // 6. SPECIAL LAGNAS & UPAGRAHAS
  const matchingSpecialLagnas: SpecialPointInfo[] = (calc.phase2.specialLagnas ?? []).filter((sl) =>
    domain.specialLagnaIds.includes(sl.id),
  );
  if (matchingSpecialLagnas.length > 0) {
    const slNotes: string[] = [];
    for (const sl of matchingSpecialLagnas) {
      const occupants = calc.planets.filter((p) => p.signIndex === sl.signIndex);
      const hasBeneficOrRuler = occupants.some(
        (p) => NATURAL_BENEFICS.includes(p.id) || p.id === lagnaLord,
      );
      if (hasBeneficOrRuler) delta += 3;
      slNotes.push(
        `${sl.name} in ${sl.signName} H${sl.wholeSignHouse}${occupants.length > 0 ? ` (${occupants.map((o) => o.id).join(', ')})` : ''}`,
      );
    }
    summaryChips.push(`Special Lagna: ${matchingSpecialLagnas.map((s) => s.name).join(', ')}`);
    extraBasis.push(`Special Lagnas: ${slNotes.join('; ')}.`);
  }

  const anchorHouseSet = new Set(domain.anchorHouses);
  const upagrahaHits = (calc.phase2.upagrahas ?? []).filter(
    (u) =>
      anchorHouseSet.has(u.wholeSignHouse) ||
      (d1LagnaLord && u.signIndex === d1LagnaLord.signIndex),
  );
  const heavyUpagraha = upagrahaHits.find(
    (u) => u.id === 'gulika' || u.id === 'mandi' || u.id === 'dhuma',
  );
  if (heavyUpagraha) {
    delta -= 3;
    summaryChips.push(`Upagraha: ${heavyUpagraha.name} H${heavyUpagraha.wholeSignHouse}`);
    extraBasis.push(
      `Upagraha contact: ${heavyUpagraha.name} in ${heavyUpagraha.signName} (H${heavyUpagraha.wholeSignHouse}) intersects this life domain.`,
    );
    nextWatchOuts.push(
      `Avoid cutting corners or acting under fatigue here—clear routines and quiet self-discipline neutralize subtle hidden friction`,
    );
  }

  // 7. BIRTH PANCHANG & DAY/NIGHT STRENGTH
  const dayNightFavored = panchang.dayNightFavored.has(lagnaLord);
  const dayNightSubdued = panchang.dayNightSubdued.has(lagnaLord);
  const isVaraLord = lagnaLord === panchang.varaLord;
  if (dayNightFavored) delta += 2;
  else if (dayNightSubdued) delta -= 1;
  if (isVaraLord) {
    delta += 2;
    nextStrengths.push(
      `Supported directly by your birth-weekday ruler (${panchang.varaLord}), adding natural ease and recognition in this chapter`,
    );
  }
  if (ch.vargaId === 'D1') {
    extraBasis.push(`Birth Panchang: ${panchang.summaryLine}.`);
  } else if (dayNightFavored || isVaraLord) {
    extraBasis.push(
      `Day/Night & Vara: ${panchang.isDayBirth ? 'Day' : 'Night'} birth ${dayNightFavored ? `favors ${lagnaLord}` : 'balances'} ${lagnaLord}${isVaraLord ? ' (Birth Vara Lord)' : ''}.`,
    );
  }

  // Plain-English synthesis sentence added cleanly to paragraph 2 (strictly zero banned jargon!)
  const plainCues: string[] = [];
  if (savBindus >= 30 && (!bbRow || bbRow.strengthBand !== 'Weak')) {
    plainCues.push('this area enjoys generous built-in foundation support');
  } else if (savBindus <= 24 || bbRow?.strengthBand === 'Weak') {
    plainCues.push('this area starts with a leaner natural reserve that strengthens noticeably through steady habits');
  }
  if (sbRow && sbRow.ratio >= 1.25 && (!vmRow || !vmRow.assessment.startsWith('Alpa'))) {
    plainCues.push('its guiding planet brings high stamina and dependable follow-through across your life');
  } else if ((sbRow && !sbRow.meetsMinimum) || vmRow?.assessment.startsWith('Alpa')) {
    plainCues.push('its guiding planet prefers gradual skill-building over rushed leaps');
  }
  if (avRow) {
    if (avRow.baladi.startsWith('Yuva') && avRow.jagradadi.startsWith('Jagrat')) {
      plainCues.push('its energy feels wide-awake and ready to deliver clear milestones');
    } else if (avRow.baladi.startsWith('Vriddha') || avRow.baladi.startsWith('Mrita') || avRow.jagradadi.startsWith('Sushupti')) {
      plainCues.push('its results tend to ripen slowly and quietly rather than all at once');
    }
  }
  if (ch.vargaId === 'D1') {
    plainCues.push(
      `being born during the ${panchang.isDayBirth ? 'daytime' : 'nighttime'} on a ${panchang.varaName.split(' ')[0]} lends a ${panchang.isDayBirth ? 'clear, outward-facing steadiness' : 'deep, intuitive emotional resonance'} to your natural rhythm`,
    );
  }
  if (plainCues.length > 0) {
    const joined = plainCues.slice(0, 2).join(', while ');
    appendToSecond(`Beneath the surface, ${joined}.`);
  }

  // Re-score outlookTone using the clamped 7-layer Parashari delta
  const clampedDelta = Math.max(-16, Math.min(16, delta));
  const adjustedScore = toneToBaseScore(ch.outlookTone) + clampedDelta;
  const nextTone = scoreToOutlookTone(adjustedScore);

  return {
    ...ch,
    outlookTone: nextTone,
    detailedParagraphs: nextParagraphs,
    keyStrengths: nextStrengths,
    watchOuts: nextWatchOuts,
    parashariSummary: summaryChips.slice(0, 5).join(' · '),
    technicalBasis:
      extraBasis.length > 0 ? `${ch.technicalBasis} ${extraBasis.join(' ')}` : ch.technicalBasis,
  };
}

function buildParashariInsights(
  calc: CalculationResult,
  panchang: BirthPanchangProfile,
): GeneralPredictionsReport['parashariInsights'] {
  // 1. Yogas & Doshas
  const presentYogas = (calc.phase2.yogas ?? []).filter((y) => y.isPresent);
  const supportiveYogas = presentYogas.filter((y) => !isCautionOrDoshaYoga(y));
  const doshas = presentYogas.filter((y) => isCautionOrDoshaYoga(y));
  const topYogaNames = supportiveYogas.slice(0, 4).map((y) => y.name);
  const doshaSummary =
    doshas.length > 0
      ? ` Watchful notes: ${doshas.map((d) => d.name).join(', ')}.`
      : ' No major Mangal Dosha or Kalasarpa nodal hemming detected.';

  // 2. Ashtakavarga SAV / BAV / Kakshya
  const savSigns = calc.phase2.ashtakavarga?.sarva?.signs ?? [];
  const ascSign = calc.ascendant.signIndex;
  const houseSavList = Array.from({ length: 12 }, (_, idx) => {
    const h = idx + 1;
    const sIdx = (ascSign + idx) % 12;
    return { house: h, sign: SIGNS[sIdx].english, sav: savSigns[sIdx] ?? 28 };
  });
  const topSav = [...houseSavList].sort((a, b) => b.sav - a.sav).slice(0, 3);
  const lowSav = [...houseSavList].sort((a, b) => a.sav - b.sav).slice(0, 2);
  const strongBavPlanets = (['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as SevenPlanetId[])
    .map((pid) => {
      const p = calc.planets.find((pl) => pl.id === pid);
      const pts = p ? calc.phase2.ashtakavarga?.bhinna?.[pid]?.signs?.[p.signIndex] ?? 0 : 0;
      const kakshyas = p ? calc.phase2.ashtakavarga?.kakshyaMap?.[pid]?.[p.signIndex]?.length ?? 0 : 0;
      return { pid, pts, kakshyas };
    })
    .filter((r) => r.pts >= 5);

  // 3. Full Shadbala & Vimshopaka
  const sbRanked = [...calc.phase2.shadbala].sort((a, b) => a.rank - b.rank);
  const sbTop = sbRanked.slice(0, 2);
  const sbDeficient = sbRanked.filter((s) => !s.meetsMinimum);
  const vmTop = [...calc.phase2.vimshopaka]
    .sort((a, b) => b.shodashavarga - a.shodashavarga)
    .slice(0, 2);

  // 4. Bhava Bala & Bhava Sandhi
  const bbRanked = [...(calc.phase2.bhavaBala ?? [])].sort((a, b) => a.rank - b.rank);
  const topHouses = bbRanked.slice(0, 3);
  const weakHouses = bbRanked.filter((b) => b.strengthBand === 'Weak').slice(0, 2);
  const sandhiPlanets = calc.phase2.bhavaSandhi?.affectedPlanets ?? [];

  // 5. Planetary Avasthas (5 systems)
  const yuvaJagrat = calc.phase2.avasthas
    .filter(
      (a) =>
        (a.baladi.startsWith('Yuva') && !a.jagradadi.startsWith('Sushupti')) ||
        (a.jagradadi.startsWith('Jagrat') &&
          !a.baladi.startsWith('Mrita') &&
          !a.baladi.startsWith('Vriddha')),
    )
    .slice(0, 3)
    .map((a) => `${a.planet} (${a.baladi.split(' ')[0]}/${a.jagradadi.split(' ')[0]})`);
  const quietAvasthas = calc.phase2.avasthas
    .filter(
      (a) =>
        a.baladi.startsWith('Vriddha') ||
        a.baladi.startsWith('Mrita') ||
        a.lajjitadi?.startsWith('Lajjita') ||
        a.lajjitadi?.startsWith('Kshobhita') ||
        a.lajjitadi?.startsWith('Trasta'),
    )
    .slice(0, 3)
    .map(
      (a) =>
        `${a.planet} (${a.lajjitadi ? a.lajjitadi.split(' ')[0] : a.baladi.split(' ')[0]}${a.sayanadi ? `/${a.sayanadi.split(' ')[0]}` : ''})`,
    );

  // 6. Special Lagnas & Upagrahas
  const slList = calc.phase2.specialLagnas ?? [];
  const hl = slList.find((s) => s.id === 'hora_lagna');
  const gl = slList.find((s) => s.id === 'ghatika_lagna');
  const il = slList.find((s) => s.id === 'indu_lagna');
  const gulika = calc.phase2.upagrahas?.find((u) => u.id === 'gulika');
  const mandi = calc.phase2.upagrahas?.find((u) => u.id === 'mandi');
  const dhuma = calc.phase2.upagrahas?.find((u) => u.id === 'dhuma');

  // 7. Birth Panchang & Day/Night Strength
  const dayFavList = Array.from(panchang.dayNightFavored).join(', ');

  return [
    {
      label: 'Classical Yogas & Doshas',
      summary:
        topYogaNames.length > 0
          ? `${supportiveYogas.length} supportive · ${topYogaNames.slice(0, 2).join(' · ')}`
          : 'Balanced planetary patterns',
      detail: `${
        topYogaNames.length > 0
          ? `Active highlights: ${topYogaNames.join(', ')}.`
          : 'Your chart relies on steady everyday planetary dignity rather than extreme rare combinations.'
      }${doshaSummary}`,
    },
    {
      label: 'Ashtakavarga Support (SAV · BAV · Kakshya)',
      summary: `Strongest: ${topSav.map((t) => `H${t.house} (${t.sav})`).join(' · ')}`,
      detail: `Highest natural house reserves sit in ${topSav.map((t) => `House ${t.house} (${t.sav} SAV)`).join(', ')}, while ${lowSav.map((l) => `House ${l.house} (${l.sav})`).join(' & ')} reward conscious effort. ${
        strongBavPlanets.length > 0
          ? `Standout individual backing (5+ BAV): ${strongBavPlanets.map((b) => `${b.pid} (${b.pts}/8)`).join(', ')}.`
          : 'Individual planet bindus are evenly spread across signs.'
      }`,
    },
    {
      label: 'Full Shadbala & Vimshopaka Strength',
      summary: `Top: ${sbTop.map((s) => `${s.planet} (${s.totalRupas.toFixed(1)}R)`).join(' · ')} · Varga: ${vmTop[0] ? `${vmTop[0].planet} ${vmTop[0].shodashavarga.toFixed(1)}/20` : '—'}`,
      detail: `${sbTop.map((s) => `${s.planet} (${s.ratio.toFixed(2)}× min${s.ishtaVerdict ? `, ${s.ishtaVerdict}` : ''})`).join(' and ')} lead overall six-fold stamina, and ${vmTop.map((v) => `${v.planet} (${v.assessment})`).join(', ')} lead across 16 divisional charts.${
        sbDeficient.length > 0
          ? ` Below minimum threshold (needs patient pacing): ${sbDeficient.map((d) => `${d.planet} (${d.ratio.toFixed(2)}×)`).join(', ')}.`
          : ' All seven visible planets meet classical minimum stamina.'
      }`,
    },
    {
      label: 'House Power (Bhava Bala & Sandhi)',
      summary:
        topHouses.length > 0
          ? `Top Houses: ${topHouses.map((h) => `H${h.house} (${h.totalRupas.toFixed(1)}R)`).join(' · ')}`
          : 'House power computed',
      detail: `${
        topHouses.length > 0
          ? `Your strongest life pillars are Houses ${topHouses.map((h) => `${h.house} (${h.signName})`).join(', ')}`
          : 'House strength is evenly distributed'
      }${
        weakHouses.length > 0
          ? `; Houses ${weakHouses.map((h) => h.house).join(' & ')} build gradually`
          : ''
      }. ${
        sandhiPlanets.length > 0
          ? `Boundary-junction care (Bhava Sandhi): ${sandhiPlanets.join(', ')} sit near cusp edges, rewarding clear commitments.`
          : 'No planets sit on fragile house-cusp boundaries.'
      }`,
    },
    {
      label: 'Planetary Avasthas (All 5 States)',
      summary:
        yuvaJagrat.length > 0
          ? `Awake / Peak: ${yuvaJagrat.slice(0, 2).join(' · ')}`
          : 'Measured maturation pace',
      detail: `Baladi, Jagradadi, Deeptadi, Lajjitadi, and Sayanadi states are factored into every chapter. ${
        yuvaJagrat.length > 0 ? `Most expressive planets: ${yuvaJagrat.join(', ')}.` : ''
      } ${
        quietAvasthas.length > 0
          ? `Slower or reflective moods: ${quietAvasthas.join(', ')}.`
          : 'No major distressed planetary moods stand out.'
      }`.trim(),
    },
    {
      label: 'Special Lagnas & Upagrahas',
      summary: [
        hl ? `Hora H${hl.wholeSignHouse}` : '',
        gl ? `Ghatika H${gl.wholeSignHouse}` : '',
        il ? `Indu H${il.wholeSignHouse}` : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'Special reference points active',
      detail: `${[
        hl ? `Hora Lagna (${hl.signName} H${hl.wholeSignHouse}) & Indu Lagna (${il?.signName ?? '—'} H${il?.wholeSignHouse ?? '—'}) inform financial flow` : '',
        gl ? `Ghatika Lagna (${gl.signName} H${gl.wholeSignHouse}) informs status and leadership` : '',
        gulika ? `Gulika (H${gulika.wholeSignHouse})${mandi && mandi.wholeSignHouse !== gulika.wholeSignHouse ? ` / Mandi (H${mandi.wholeSignHouse})` : ''}${dhuma ? ` & Dhuma (H${dhuma.wholeSignHouse})` : ''} flag houses that thrive on mindful discipline` : '',
      ]
        .filter(Boolean)
        .join('; ')}.`,
    },
    {
      label: 'Birth Panchang & Day/Night Rhythm',
      summary: `${panchang.isDayBirth ? 'Day Birth' : 'Night Birth'} · ${panchang.paksha} ${panchang.tithiName} · ${panchang.varaName.split(' ')[0]}`,
      detail: `${panchang.summaryLine}. ${panchang.tithiGroup} lunar day with ${panchang.nityaYogaName} (${panchang.nityaYogaNature}) Yoga and ${panchang.karanaName} Karana. ${panchang.isDayBirth ? 'Daytime' : 'Nighttime'} birth naturally strengthens ${dayFavList}, while Mercury stays versatile.`,
    },
  ];
}

// --- PLANETARY CONDITIONS, LORDSHIPS & CROSS-CHART RULES ---

const SEVEN_VISIBLE_PLANETS: SevenPlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];
const ALL_NINE_PLANETS: PlanetId[] = [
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

interface ParivartanaPair {
  planetA: SevenPlanetId;
  planetB: SevenPlanetId;
  houseA: number;
  houseB: number;
  kind: 'Maha' | 'Kahala' | 'Dainya';
}

interface TightConjunctionPair {
  planetA: PlanetId;
  planetB: PlanetId;
  orbDeg: number;
  signName: string;
  house: number;
}

interface PlanetaryConditionContext {
  wars: Map<PlanetId, PlanetaryWarStatus>;
  badhakaMaraka: ReturnType<typeof getWholeSignBadhakaMaraka>;
  d1FunctionalNature: Record<PlanetId, ReturnType<typeof classifyBphsFunctionalNature>['nature']>;
  yogakarakas: PlanetId[];
  retrogradePlanets: PlanetId[];
  combustPlanets: Array<{ id: PlanetId; distDeg: number }>;
  d1Parivartanas: ParivartanaPair[];
  tightConjunctions: TightConjunctionPair[];
  d60LagnaDetail: string;
  d60LagnaIsBenefic: boolean;
  d60BeneficCount: number;
  d60TotalCount: number;
  d150LagnaSignName: string;
  d150LagnaSignIndex: number;
  d150LagnaDetail: string;
  d150HarmoniousWithD1D9: boolean;
}

function classifyParivartanaKind(houseA: number, houseB: number): 'Maha' | 'Kahala' | 'Dainya' {
  const dusthanas = new Set([6, 8, 12]);
  if (dusthanas.has(houseA) || dusthanas.has(houseB)) return 'Dainya';
  const auspicious = new Set([1, 2, 4, 5, 7, 9, 10, 11]);
  if (auspicious.has(houseA) && auspicious.has(houseB)) return 'Maha';
  return 'Kahala';
}

function detectVargaParivartanas(varga: VargaChartData): ParivartanaPair[] {
  const pairs: ParivartanaPair[] = [];
  for (let i = 0; i < SEVEN_VISIBLE_PLANETS.length; i++) {
    for (let j = i + 1; j < SEVEN_VISIBLE_PLANETS.length; j++) {
      const a = SEVEN_VISIBLE_PLANETS[i];
      const b = SEVEN_VISIBLE_PLANETS[j];
      const pA = varga.planets[a];
      const pB = varga.planets[b];
      if (!pA || !pB) continue;
      if (SIGNS[pA.signIndex].lord === b && SIGNS[pB.signIndex].lord === a) {
        pairs.push({
          planetA: a,
          planetB: b,
          houseA: pA.house,
          houseB: pB.house,
          kind: classifyParivartanaKind(pA.house, pB.house),
        });
      }
    }
  }
  return pairs;
}

function dignityTier(d: DignityLevel): number {
  if (d === 'Exalted') return 5;
  if (d === 'Moolatrikona' || d === 'Own Sign') return 4;
  if (d === 'Great Friend' || d === 'Friend') return 3;
  if (d === 'Neutral') return 2;
  if (d === 'Enemy' || d === 'Great Enemy') return 1;
  return 0; // Debilitated
}

function buildPlanetaryConditionContext(calc: CalculationResult): PlanetaryConditionContext {
  const wars = detectPlanetaryWars(calc.planets);
  const badhakaMaraka = getWholeSignBadhakaMaraka(calc.ascendant.signIndex);
  const d1FunctionalNature = {} as Record<
    PlanetId,
    ReturnType<typeof classifyBphsFunctionalNature>['nature']
  >;
  const yogakarakas: PlanetId[] = [];
  for (const pid of ALL_NINE_PLANETS) {
    const nature = classifyBphsFunctionalNature(pid, calc.ascendant.signIndex, calc).nature;
    d1FunctionalNature[pid] = nature;
    if (nature === 'Yogakaraka') yogakarakas.push(pid);
  }

  const retrogradePlanets = calc.planets
    .filter((p) => p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu')
    .map((p) => p.id);
  const combustPlanets = calc.planets
    .filter((p) => p.isCombust)
    .map((p) => ({ id: p.id, distDeg: p.distanceFromSunDeg ?? 0 }));

  const d1Parivartanas = detectVargaParivartanas(calc.phase2.vargas.D1);

  const tightConjunctions: TightConjunctionPair[] = [];
  for (let i = 0; i < calc.planets.length; i++) {
    for (let j = i + 1; j < calc.planets.length; j++) {
      const a = calc.planets[i];
      const b = calc.planets[j];
      if (a.signIndex !== b.signIndex) continue;
      const orb = angularDistance(a.longitude, b.longitude);
      if (orb <= 6.0) {
        tightConjunctions.push({
          planetA: a.id,
          planetB: b.id,
          orbDeg: Number(orb.toFixed(1)),
          signName: a.signName,
          house: a.wholeSignHouse,
        });
      }
    }
  }

  const d60 = calc.phase2.vargas.D60;
  const d60LagnaDetail = d60?.lagnaDetail ?? 'D-60 Deity';
  const d60LagnaIsBenefic = d60LagnaDetail.toLowerCase().includes('benefic');
  let d60BeneficCount = 0;
  let d60TotalCount = 0;
  if (d60) {
    for (const pid of SEVEN_VISIBLE_PLANETS) {
      const det = d60.planets[pid]?.detail ?? '';
      if (det) {
        d60TotalCount += 1;
        if (det.toLowerCase().includes('benefic')) d60BeneficCount += 1;
      }
    }
  }

  const d150 = calc.phase2.vargas.D150;
  const d150LagnaSignIndex = d150?.lagnaSignIndex ?? calc.ascendant.signIndex;
  const d150LagnaSignName = d150?.lagnaSignName ?? calc.ascendant.signName;
  const d150LagnaDetail = d150?.lagnaDetail ?? 'Nadiamsha';
  const d150El = SIGN_ELEMENTS[d150LagnaSignIndex];
  const d1El = SIGN_ELEMENTS[calc.ascendant.signIndex];
  const d9El = SIGN_ELEMENTS[calc.phase2.vargas.D9.lagnaSignIndex];
  const d150HarmoniousWithD1D9 = d150El === d1El || d150El === d9El;

  return {
    wars,
    badhakaMaraka,
    d1FunctionalNature,
    yogakarakas,
    retrogradePlanets,
    combustPlanets,
    d1Parivartanas,
    tightConjunctions,
    d60LagnaDetail,
    d60LagnaIsBenefic,
    d60BeneficCount,
    d60TotalCount,
    d150LagnaSignName,
    d150LagnaSignIndex,
    d150LagnaDetail,
    d150HarmoniousWithD1D9,
  };
}

function enrichChapterWithPlanetaryConditions(
  ch: DivisionalPredictionChapter,
  varga: VargaChartData,
  calc: CalculationResult,
  ctx: PlanetaryConditionContext,
): DivisionalPredictionChapter {
  const domain = VARGA_DOMAIN_PROFILES[ch.vargaId];
  const lagnaLord = SIGNS[varga.lagnaSignIndex].lord as SevenPlanetId;
  const primaryHouse = domain.anchorHouses[0] ?? 1;
  const primaryHouseSign = (calc.ascendant.signIndex + primaryHouse - 1) % 12;
  const d1LagnaLord = calc.planets.find((p) => p.id === lagnaLord);

  const nextParagraphs = [...ch.detailedParagraphs];
  const nextStrengths = [...ch.keyStrengths];
  const nextWatchOuts = [...ch.watchOuts];
  const extraChips: string[] = [];
  const extraBasis: string[] = [];
  let delta = 0;

  const appendToThird = (sentence: string) => {
    const idx = nextParagraphs.length - 1;
    if (idx >= 0) {
      nextParagraphs[idx] = `${nextParagraphs[idx]} ${sentence}`;
    }
  };

  // 1. FUNCTIONAL NATURE (Yogakaraka / Functional Benefic / Malefic / Badhaka / Maraka)
  const d1Nature = ctx.d1FunctionalNature[lagnaLord];
  const vargaNature = classifyBphsFunctionalNature(lagnaLord, varga.lagnaSignIndex, calc).nature;
  const isBadhaka = lagnaLord === ctx.badhakaMaraka.badhakaLord;
  const isMaraka = ctx.badhakaMaraka.marakaLords.has(lagnaLord);
  const isVitalityChapter = ch.vargaId === 'D1' || ch.vargaId === 'D27' || ch.vargaId === 'D30';

  if (d1Nature === 'Yogakaraka' || vargaNature === 'Yogakaraka') {
    delta += 5;
    extraChips.push(`Role: ${lagnaLord} Yogakaraka`);
    nextStrengths.push(
      `Guided by a premier helper planet (${lagnaLord}) for your rising sign, aligning ambition and timing smoothly`,
    );
  } else if (d1Nature === 'Functional Benefic') {
    delta += 2;
  } else if (d1Nature === 'Functional Malefic') {
    delta -= 3;
  }

  if (isBadhaka && d1Nature !== 'Yogakaraka') {
    delta -= 3;
    extraChips.push(`Badhaka cue: ${lagnaLord}`);
    nextWatchOuts.push(
      'Occasional detours or unexpected timing delays can test patience here—buffer your schedule and verify details calmly',
    );
  }
  if (isMaraka && isVitalityChapter) {
    delta -= 2;
    nextWatchOuts.push(
      'Respect early fatigue signals and keep preventive rest routines steady when this life area gets demanding',
    );
  }
  extraBasis.push(
    `Functional Role (${lagnaLord}): D-1 ${d1Nature}, ${ch.vargaId} ${vargaNature}${isBadhaka ? ' · Badhaka lord' : ''}${isMaraka ? ' · Maraka lord' : ''}.`,
  );

  // 2. RETROGRADE, COMBUSTION & GRAHA YUDDHA (PLANETARY WAR)
  const condTags: string[] = [];
  const primaryKaraka = domain.primaryKarakas[0];
  const d1Karaka = primaryKaraka ? calc.planets.find((p) => p.id === primaryKaraka) : undefined;

  if (d1LagnaLord) {
    const war = ctx.wars.get(lagnaLord);
    if (d1LagnaLord.isRetrograde) {
      delta += isStrongDignity(d1LagnaLord.dignity) ? 1 : -1;
      condTags.push(`${lagnaLord} Retrograde`);
      nextStrengths.push(
        'Strong capacity to rethink, refine, and find unconventional solutions when standard paths feel narrow',
      );
    }
    if (d1LagnaLord.isCombust) {
      delta -= 4;
      condTags.push(
        `${lagnaLord} Combust${d1LagnaLord.distanceFromSunDeg != null ? ` (${d1LagnaLord.distanceFromSunDeg.toFixed(1)}°)` : ''}`,
      );
      nextWatchOuts.push(
        'Protect against burnout or over-identifying with quick results—quiet, behind-the-scenes consistency works better than pushing too hard',
      );
    }
    if (war) {
      if (war.isDefeated) {
        delta -= 5;
        condTags.push(`${lagnaLord} Graha Yuddha (yielded to ${war.opponent}, ${war.separationDeg.toFixed(2)}°)`);
        nextWatchOuts.push(
          'Competing priorities can tug your attention in two directions here—choose one clear goal at a time rather than fighting on multiple fronts',
        );
      } else {
        delta += 3;
        condTags.push(`${lagnaLord} Graha Yuddha winner vs ${war.opponent}`);
        nextStrengths.push(
          'Decisive competitive stamina that helps you hold your ground cleanly during high-stakes moments',
        );
      }
    }
  }
  if (d1Karaka && d1Karaka.id !== lagnaLord) {
    if (d1Karaka.isCombust) {
      delta -= 2;
      condTags.push(`Karaka ${d1Karaka.id} Combust`);
    }
    const kWar = ctx.wars.get(d1Karaka.id);
    if (kWar?.isDefeated) {
      delta -= 2;
      condTags.push(`Karaka ${d1Karaka.id} in Planetary War`);
    }
  }
  if (condTags.length > 0) {
    extraChips.push(condTags[0]);
    extraBasis.push(`Planetary Conditions: ${condTags.join('; ')}.`);
  }

  // 3. ASPECTS (DRISHTI), TIGHT CONJUNCTIONS & MUTUAL EXCHANGES (PARIVARTANA)
  // 3a. Divisional & D-1 Aspects onto Lagna & Lagna Lord
  const vargaAspectsLagna: PlanetId[] = [];
  const vargaAspectsLord: PlanetId[] = [];
  const vargaLordSign = varga.planets[lagnaLord].signIndex;
  for (const pid of ALL_NINE_PLANETS) {
    const pSign = varga.planets[pid]?.signIndex;
    if (pSign === undefined) continue;
    if (planetAspectsSign(pid, pSign, varga.lagnaSignIndex)) vargaAspectsLagna.push(pid);
    if (pid !== lagnaLord && planetAspectsSign(pid, pSign, vargaLordSign)) vargaAspectsLord.push(pid);
  }
  const d1AspectsAnchor = calc.planets
    .filter((p) => planetAspectsSign(p.id, p.signIndex, primaryHouseSign))
    .map((p) => p.id);

  const allAspectors = Array.from(new Set([...vargaAspectsLagna, ...vargaAspectsLord, ...d1AspectsAnchor]));
  const beneficAspectors = allAspectors.filter(
    (p) =>
      p === 'Jupiter' ||
      p === 'Venus' ||
      ctx.d1FunctionalNature[p] === 'Yogakaraka' ||
      ctx.d1FunctionalNature[p] === 'Functional Benefic',
  );
  const tenseAspectors = allAspectors.filter(
    (p) =>
      (p === 'Saturn' || p === 'Mars' || p === 'Rahu' || p === 'Ketu') &&
      ctx.d1FunctionalNature[p] !== 'Yogakaraka' &&
      ctx.d1FunctionalNature[p] !== 'Functional Benefic',
  );
  if (beneficAspectors.length > 0) {
    delta += Math.min(4, beneficAspectors.length * 2);
  }
  if (tenseAspectors.length >= 2 && beneficAspectors.length === 0) {
    delta -= 3;
  }

  // 3b. Tight D-1 Conjunctions (<= 6°) & Divisional Conjunctions
  const tightHits = ctx.tightConjunctions.filter(
    (tc) =>
      tc.planetA === lagnaLord ||
      tc.planetB === lagnaLord ||
      tc.house === primaryHouse,
  );
  for (const tc of tightHits.slice(0, 2)) {
    const partner = tc.planetA === lagnaLord ? tc.planetB : tc.planetA;
    if (
      partner === 'Jupiter' ||
      partner === 'Venus' ||
      ctx.d1FunctionalNature[partner] === 'Yogakaraka'
    ) {
      delta += 3;
    } else if (
      partner === 'Rahu' ||
      partner === 'Ketu' ||
      partner === 'Saturn' ||
      partner === 'Mars'
    ) {
      delta -= 2;
    }
  }
  const vargaCoOccupants = ALL_NINE_PLANETS.filter(
    (pid) => pid !== lagnaLord && varga.planets[pid]?.signIndex === vargaLordSign,
  );

  // 3c. Mutual Sign Exchanges (Parivartana) in D-1 and Divisional Chart
  const vargaParivartanas = ch.vargaId === 'D1' ? ctx.d1Parivartanas : detectVargaParivartanas(varga);
  const relevantD1Exch = ctx.d1Parivartanas.filter(
    (ex) =>
      ex.planetA === lagnaLord ||
      ex.planetB === lagnaLord ||
      domain.anchorHouses.includes(ex.houseA) ||
      domain.anchorHouses.includes(ex.houseB),
  );
  const relevantVargaExch = vargaParivartanas.filter(
    (ex) => ex.planetA === lagnaLord || ex.planetB === lagnaLord || ex.houseA === 1 || ex.houseB === 1,
  );
  const topExchange = relevantVargaExch[0] ?? relevantD1Exch[0] ?? null;
  if (topExchange) {
    if (topExchange.kind === 'Maha') {
      delta += 6;
      nextStrengths.push(
        `Mutual planet-to-planet cooperation (${topExchange.planetA} ↔ ${topExchange.planetB}) creates strong give-and-take backing in this area`,
      );
    } else if (topExchange.kind === 'Kahala') {
      delta += 3;
    } else {
      delta += 1;
      nextWatchOuts.push(
        'Growth in this area can feel linked to resolving an intertwined responsibility—patience and clear boundaries pay off',
      );
    }
    extraChips.push(`Exchange: ${topExchange.planetA}↔${topExchange.planetB} (${topExchange.kind})`);
  }

  const aspectBasisParts: string[] = [];
  if (vargaAspectsLagna.length > 0) aspectBasisParts.push(`${ch.vargaId} H1 aspected by ${vargaAspectsLagna.join(', ')}`);
  if (d1AspectsAnchor.length > 0) aspectBasisParts.push(`D-1 H${primaryHouse} aspected by ${d1AspectsAnchor.join(', ')}`);
  if (tightHits.length > 0) {
    aspectBasisParts.push(
      `Tight D-1 conjunction: ${tightHits.map((t) => `${t.planetA}–${t.planetB} (${t.orbDeg}°)`).join(', ')}`,
    );
  }
  if (vargaCoOccupants.length > 0) {
    aspectBasisParts.push(`${ch.vargaId} ${lagnaLord} conjoined ${vargaCoOccupants.join(', ')}`);
  }
  if (topExchange) {
    aspectBasisParts.push(
      `Parivartana (${topExchange.kind}): ${topExchange.planetA} (H${topExchange.houseA}) ↔ ${topExchange.planetB} (H${topExchange.houseB})`,
    );
  }
  if (aspectBasisParts.length > 0) {
    extraBasis.push(`Drishti & Conjunctions: ${aspectBasisParts.join('; ')}.`);
  }

  // 4. CROSS-CHART DIGNITY (D-1 ↔ Divisional), D-60 DEITIES & D-150 NADIAMSHA
  const realVargaDeg = getScaledDegreeInVarga(varga, lagnaLord, calc);
  const vargaDig = getPlanetDignityInVarga(varga, lagnaLord, calc);
  const d1Dig = d1LagnaLord?.dignity ?? vargaDig;
  const vTier = dignityTier(vargaDig);
  const d1Tier = dignityTier(d1Dig);

  if (ch.vargaId !== 'D1') {
    if (d1Tier >= 4 && vTier >= 4) {
      delta += 4;
      extraChips.push(`D-1↔${ch.vargaId}: Double-Strong`);
      nextStrengths.push(
        'Consistent strength across both your main birth chart and this specialized chart gives dependable long-term traction',
      );
    } else if (d1Tier <= 2 && vTier >= 3) {
      delta += 4;
      extraChips.push(`D-1→${ch.vargaId}: Upgraded`);
      nextStrengths.push(
        'Even where early surface conditions look modest, inner support strengthens markedly with maturity and steady effort',
      );
    } else if (d1Tier >= 4 && vTier <= 1) {
      delta -= 4;
      extraChips.push(`D-1→${ch.vargaId}: Softened`);
      nextWatchOuts.push(
        'Outer opportunities look brighter than automatic follow-through here—staying disciplined behind the scenes protects results',
      );
    }
    extraBasis.push(
      `Cross-Chart Dignity (${lagnaLord}): D-1 ${d1Dig} → ${ch.vargaId} ${vargaDig} (scaled ${realVargaDeg.toFixed(1)}°).`,
    );
  } else {
    extraBasis.push(
      `D-1 Exact Degree (${lagnaLord}): ${realVargaDeg.toFixed(2)}° (${d1Dig}); D-150 Nadiamsha: ${ctx.d150LagnaSignName} (${ctx.d150LagnaDetail}).`,
    );
  }

  // D-60 Deity nuance for every chapter's ruler + full D-60 & D-150 synthesis on D-60 chapter
  const d60RulerDetail = calc.phase2.vargas.D60?.planets[lagnaLord]?.detail ?? '';
  if (d60RulerDetail) {
    const isBen = d60RulerDetail.toLowerCase().includes('benefic');
    delta += isBen ? 2 : -1;
    if (ch.vargaId !== 'D60') {
      extraBasis.push(`D-60 Deity (${lagnaLord}): ${d60RulerDetail}.`);
    }
  }

  if (ch.vargaId === 'D60') {
    const d1Lord = SIGNS[calc.ascendant.signIndex].lord as SevenPlanetId;
    const d60D1LordDet = calc.phase2.vargas.D60?.planets[d1Lord]?.detail ?? '';
    const d60MoonDet = calc.phase2.vargas.D60?.planets.Moon?.detail ?? '';
    const d150Moon = calc.phase2.vargas.D150?.planets.Moon;
    const d150D1Lord = calc.phase2.vargas.D150?.planets[d1Lord];

    if (ctx.d60LagnaIsBenefic && ctx.d60BeneficCount >= 4) {
      delta += 5;
    } else if (!ctx.d60LagnaIsBenefic && ctx.d60BeneficCount <= 2) {
      delta -= 3;
    }
    if (ctx.d150HarmoniousWithD1D9) {
      delta += 2;
    }

    extraChips.push(`D-60: ${ctx.d60LagnaDetail}`);
    extraChips.push(`D-150: ${ctx.d150LagnaDetail}`);
    extraBasis.push(
      `D-60 Deities: Lagna ${ctx.d60LagnaDetail}; D-60 Ruler ${lagnaLord} ${d60RulerDetail || '—'}; D-1 Ruler ${d1Lord} ${d60D1LordDet || '—'}; Moon ${d60MoonDet || '—'} (${ctx.d60BeneficCount}/${ctx.d60TotalCount} visible planets in Benefic portions).`,
    );
    extraBasis.push(
      `D-150 Nadiamsha: Lagna ${ctx.d150LagnaSignName} (${ctx.d150LagnaDetail}${ctx.d150HarmoniousWithD1D9 ? ', element-aligned with D-1/D-9' : ''}); ${d1Lord} ${d150D1Lord?.detail ?? '—'}; Moon ${d150Moon?.detail ?? '—'}.`,
    );

    const fineToneSentence =
      ctx.d60BeneficCount >= 4
        ? `Across your finest sub-divisions, most of your guiding planets sit in supportive, grace-filled portions—reinforcing resilience and quiet inner harmony.`
        : `Across your finest sub-divisions, several guiding planets sit in sharpening, growth-oriented portions—showing a life shaped by conscious effort, deeper self-awareness, and hard-earned wisdom.`;
    appendToThird(fineToneSentence);
  } else {
    // Concise plain-English reflection sentence (strictly zero banned jargon!)
    const conditionCues: string[] = [];
    if (d1Nature === 'Yogakaraka' || vargaNature === 'Yogakaraka') {
      conditionCues.push('this area is steered by one of your chart’s strongest all-around allies');
    } else if (topExchange && topExchange.kind === 'Maha') {
      conditionCues.push('a rare mutual sign exchange lends cooperative give-and-take support here');
    } else if (beneficAspectors.length > 0 && tenseAspectors.length === 0) {
      conditionCues.push('helpful planetary aspects add steady perspective and timely backing');
    }

    if (d1LagnaLord?.isCombust) {
      conditionCues.push('pacing yourself calmly prevents burnout when stakes rise');
    } else if (ctx.wars.get(lagnaLord)?.isDefeated) {
      conditionCues.push('picking one clear priority at a time resolves competing pulls');
    } else if (d1LagnaLord?.isRetrograde) {
      conditionCues.push('revisiting plans thoughtfully or taking an original route brings stronger outcomes');
    }

    if (conditionCues.length > 0) {
      appendToThird(`At a finer level, ${conditionCues.slice(0, 2).join(', and ')}.`);
    }
  }

  // Re-score outlookTone cleanly using clamped planetary-condition delta
  const clampedDelta = Math.max(-14, Math.min(14, delta));
  const adjustedScore = toneToBaseScore(ch.outlookTone) + clampedDelta;
  const nextTone = scoreToOutlookTone(adjustedScore);

  const combinedSummary = [ch.parashariSummary, ...extraChips].filter(Boolean).slice(0, 6).join(' · ');

  return {
    ...ch,
    outlookTone: nextTone,
    detailedParagraphs: nextParagraphs,
    keyStrengths: nextStrengths,
    watchOuts: nextWatchOuts,
    parashariSummary: combinedSummary,
    technicalBasis:
      extraBasis.length > 0 ? `${ch.technicalBasis} ${extraBasis.join(' ')}` : ch.technicalBasis,
  };
}

function buildPlanetaryConditionInsights(
  calc: CalculationResult,
  ctx: PlanetaryConditionContext,
): GeneralPredictionsReport['planetaryConditionInsights'] {
  // 1. Functional Nature, Yogakaraka, Badhaka & Maraka
  const funcBenefics = SEVEN_VISIBLE_PLANETS.filter(
    (p) => ctx.d1FunctionalNature[p] === 'Functional Benefic',
  );
  const funcMalefics = SEVEN_VISIBLE_PLANETS.filter(
    (p) => ctx.d1FunctionalNature[p] === 'Functional Malefic',
  );
  const marakaList = Array.from(ctx.badhakaMaraka.marakaLords);

  // 2. Retrograde, Combustion & Planetary War
  const warEntries = Array.from(ctx.wars.values()).filter((w) => !w.isDefeated);
  const condSummaryParts: string[] = [];
  if (ctx.retrogradePlanets.length > 0) condSummaryParts.push(`Retro: ${ctx.retrogradePlanets.join(', ')}`);
  if (ctx.combustPlanets.length > 0) condSummaryParts.push(`Combust: ${ctx.combustPlanets.map((c) => c.id).join(', ')}`);
  if (warEntries.length > 0) condSummaryParts.push(`War: ${warEntries.map((w) => `${w.planet} vs ${w.opponent}`).join(', ')}`);

  // 3. Aspects, Tight Conjunctions & Exchanges
  const exchList = ctx.d1Parivartanas.map(
    (e) => `${e.planetA}↔${e.planetB} (${e.kind}, H${e.houseA}/H${e.houseB})`,
  );
  const tightList = ctx.tightConjunctions
    .slice(0, 3)
    .map((t) => `${t.planetA}–${t.planetB} (${t.orbDeg}° in ${t.signName})`);
  const d1LagnaAspectors = calc.planets
    .filter((p) => planetAspectsSign(p.id, p.signIndex, calc.ascendant.signIndex))
    .map((p) => p.id);

  // 4. Cross-Chart Dignity, D-60 Deities & D-150 Nadiamsha
  const upgradedCount = SHODASHAVARGA_ORDER.filter((vid) => {
    if (vid === 'D1') return false;
    const v = calc.phase2.vargas[vid];
    const lord = SIGNS[v.lagnaSignIndex].lord as SevenPlanetId;
    const d1p = calc.planets.find((p) => p.id === lord);
    if (!d1p) return false;
    return dignityTier(getPlanetDignityInVarga(v, lord, calc)) > dignityTier(d1p.dignity);
  }).length;

  return [
    {
      label: 'Lagna-Specific Roles (Yogakaraka · Badhaka · Maraka)',
      summary: `${
        ctx.yogakarakas.length > 0 ? `Yogakaraka: ${ctx.yogakarakas.join(', ')}` : `Key Allies: ${funcBenefics.slice(0, 2).join(', ') || 'Balanced'}`
      } · Badhaka H${ctx.badhakaMaraka.badhakaHouse} (${ctx.badhakaMaraka.badhakaLord})`,
      detail: `For ${calc.ascendant.signName} (${ctx.badhakaMaraka.modality}) rising, scoring uses Lagna-specific lordships rather than generic natural labels: Benefics (${funcBenefics.join(', ') || '—'}), Watchful/Malefic (${funcMalefics.join(', ') || '—'}), Badhaka (${ctx.badhakaMaraka.badhakaLord}), and preventive-care Maraka cues (${marakaList.join(', ')}).`,
    },
    {
      label: 'Planetary Conditions (Retrograde · Combustion · War)',
      summary: condSummaryParts.length > 0 ? condSummaryParts.join(' · ') : 'No combustion or planetary wars',
      detail: `${
        ctx.retrogradePlanets.length > 0
          ? `Retrograde (${ctx.retrogradePlanets.join(', ')}) rewards thoughtful review and unconventional solutions.`
          : 'All five visible non-luminary planets move direct.'
      } ${
        ctx.combustPlanets.length > 0
          ? `Combust (${ctx.combustPlanets.map((c) => `${c.id} ${c.distDeg.toFixed(1)}°`).join(', ')}) calls for calm pacing to avoid burnout.`
          : 'No planets are combust near the Sun.'
      } ${
        warEntries.length > 0
          ? `Graha Yuddha (≤1°): ${warEntries.map((w) => `${w.planet} prevails over ${w.opponent} (${w.separationDeg.toFixed(2)}°)`).join('; ')}.`
          : 'No Tara Graha planetary wars.'
      }`.trim(),
    },
    {
      label: 'Aspects (Drishti), Tight Conjunctions & Exchanges',
      summary:
        exchList.length > 0
          ? `Exchange: ${exchList[0]}`
          : tightList.length > 0
            ? `Tight: ${tightList[0]}`
            : `Lagna aspected by ${d1LagnaAspectors.join(', ') || 'none'}`,
      detail: `Both D-1 and divisional aspects, tight natal conjunctions (≤6°), and mutual sign exchanges adjust chapter scores. ${
        exchList.length > 0 ? `Parivartana exchanges: ${exchList.join('; ')}.` : 'No D-1 mutual sign exchanges.'
      } ${
        tightList.length > 0 ? `Tight conjunctions: ${tightList.join(', ')}.` : 'No tight ≤6° conjunctions.'
      }`.trim(),
    },
    {
      label: 'Cross-Chart Dignity, D-60 Deities & D-150 Nadiamsha',
      summary: `D-60: ${ctx.d60LagnaDetail} · D-150: ${ctx.d150LagnaSignName} (${ctx.d150LagnaDetail})`,
      detail: `Divisional dignities use real scaled degrees (preserving exact Moolatrikona & exaltation bounds) and cross-check D-1 strength (${upgradedCount} charts upgrade beneath the surface). D-60 shows ${ctx.d60BeneficCount}/${ctx.d60TotalCount} visible planets in Benefic deities; D-150 Nadiamsha is ${ctx.d150HarmoniousWithD1D9 ? 'element-aligned with D-1/D-9' : 'distinct (verify exact birth minute)'}.`,
    },
  ];
}

/**
 * Generates a complete, jargon-free General Predictions report covering all 16
 * Parashari divisional charts (D-1 through D-60), written in clear everyday English
 * and informed by all 7 core Parashari strength/yoga/panchang layers,
 * Lagna-specific functional roles, planetary conditions, Drishti/Parivartana,
 * real-degree cross-chart dignity, D-60 deities, D-150 Nadiamsha, and
 * Tara Chakra / Sensitive Points.
 */
export function buildGeneralPredictionsReport(
  calc: CalculationResult,
  personName: string,
): GeneralPredictionsReport {
  const sp = resolveSensitivePointsFromCalc(calc);
  const zsp = sp.zodiacSpecialPoints;
  const birthPanchang = computeBirthPanchang(calc);
  const conditionCtx = buildPlanetaryConditionContext(calc);
  const timing = describeTimingHighlight(calc, sp);
  const vargas = calc.phase2.vargas;

  const builders: Record<VargaId, () => DivisionalPredictionChapter> = {
    D1: () => buildD1Chapter(calc, vargas.D1, timing.activeLordsSet),
    D2: () => buildD2Chapter(vargas.D2, timing.activeLordsSet, calc),
    D3: () => buildD3Chapter(vargas.D3, timing.activeLordsSet, calc),
    D4: () => buildD4Chapter(vargas.D4, timing.activeLordsSet, calc),
    D7: () => buildD7Chapter(vargas.D7, timing.activeLordsSet, calc),
    D9: () => buildD9Chapter(vargas.D9, timing.activeLordsSet, calc),
    D10: () => buildD10Chapter(vargas.D10, timing.activeLordsSet, calc),
    D12: () => buildD12Chapter(vargas.D12, timing.activeLordsSet, calc),
    D16: () => buildD16Chapter(vargas.D16, timing.activeLordsSet, calc),
    D20: () => buildD20Chapter(vargas.D20, timing.activeLordsSet, calc),
    D24: () => buildD24Chapter(vargas.D24, timing.activeLordsSet, calc),
    D27: () => buildD27Chapter(vargas.D27, timing.activeLordsSet, calc),
    D30: () => buildD30Chapter(vargas.D30, timing.activeLordsSet, calc),
    D40: () => buildD40Chapter(vargas.D40, timing.activeLordsSet, calc),
    D45: () => buildD45Chapter(vargas.D45, timing.activeLordsSet, calc),
    D60: () => buildD60Chapter(vargas.D60, timing.activeLordsSet, calc),
    D150: () => buildD60Chapter(vargas.D60, timing.activeLordsSet, calc),
  };

  const chapters = SHODASHAVARGA_ORDER.map((vid, idx) => {
    const built = builders[vid]();
    const withSensitive = enrichChapterWithSensitivePoints(built, vargas[vid], sp);
    const withParashari = enrichChapterWithParashari(withSensitive, vargas[vid], calc, birthPanchang);
    const enriched = enrichChapterWithPlanetaryConditions(withParashari, vargas[vid], calc, conditionCtx);
    return {
      ...enriched,
      chapterNumber: idx + 1,
    };
  });

  const d1Trait = SIGN_STYLE_TRAITS[vargas.D1.lagnaSignIndex];
  const d9Trait = SIGN_STYLE_TRAITS[vargas.D9.lagnaSignIndex];
  const d10Trait = SIGN_STYLE_TRAITS[vargas.D10.lagnaSignIndex];
  const strongestShadbala = calc.phase2.shadbala[0]?.planet ?? 'Jupiter';
  const topGift = PLANET_EVERYDAY_QUALITIES[strongestShadbala];

  const supportiveChapters = chapters.filter((c) => c.outlookTone === 'Naturally Supportive');
  const activeChapters = chapters.filter((c) => c.isActiveNow);
  const highlightedAreas = (activeChapters.length > 0 ? activeChapters : supportiveChapters)
    .slice(0, 4)
    .map((c) => c.plainTitle);

  const sameWorkAndLoveSign = vargas.D10.lagnaSignIndex === vargas.D9.lagnaSignIndex;
  const overviewHeadline = sameWorkAndLoveSign
    ? `A ${d1Trait.tone} life path where both your career and your closest relationships share a ${d10Trait.tone} spirit.`
    : `A ${d1Trait.tone} life path whose work leans toward ${d10Trait.tone} progress and whose relationships thrive on ${d9Trait.tone} commitment.`;

  const overviewParagraphs = [
    `Taken together, all sixteen life charts paint a coherent picture of someone who is ${d1Trait.personalityPhrase}. Your greatest natural strength across the chart is ${topGift.gift}, which acts like a dependable anchor whenever you step into unfamiliar territory.`,
    `In career and finances, you do best when your daily work focuses on ${d10Trait.workStyle}${
      sameWorkAndLoveSign
        ? ', while bringing that same heartfelt sincerity into your home and closest relationships.'
        : `, while letting your personal life rest on ${d9Trait.tone} loyalty and emotional peace at home.`
    } ${
      supportiveChapters.length > 0
        ? `Your most naturally supportive life areas right now include ${supportiveChapters
            .slice(0, 3)
            .map((c) => c.plainTitle.toLowerCase())
            .join(', ')}.`
        : 'Most of your major life chapters reward steady patience, practical planning, and learning from real experience.'
    }`,
    `Every section below translates one specialized chart into plain, everyday language—weighed against your classical chart combinations, house reserves, planetary stamina and moods, special reference points, birth-day rhythm, and sensitive turning points.`,
  ];

  const lifeHighlights = [
    {
      label: 'Core Nature',
      value: d1Trait.tone.charAt(0).toUpperCase() + d1Trait.tone.slice(1),
    },
    {
      label: 'Natural Gift',
      value: topGift.gift.charAt(0).toUpperCase() + topGift.gift.slice(1),
    },
    {
      label: 'Work Style',
      value: d10Trait.tone.charAt(0).toUpperCase() + d10Trait.tone.slice(1),
    },
    {
      label: 'Relationship Style',
      value: d9Trait.tone.charAt(0).toUpperCase() + d9Trait.tone.slice(1),
    },
  ];

  const parashariInsights = buildParashariInsights(calc, birthPanchang);

  const auspiciousTaras = sp.taraRows
    .filter((r) => r.nature === 'Auspicious')
    .map((r) => `${r.vimshottariLord} (${r.name})`)
    .slice(0, 3);
  const watchfulTaras = sp.taraRows
    .filter((r) => r.nature === 'Watchful')
    .map((r) => `${r.vimshottariLord} (${r.name})`);

  const blessedTargets = zsp
    ? Array.from(
        new Set([
          ...zsp.pushkaraBhagaTargets,
          ...zsp.pushkaraNavamshaTargets,
          ...zsp.vargottamaTargets,
        ]),
      )
    : [];
  const watchTargets = zsp
    ? Array.from(new Set([...zsp.mrityuBhagaTargets, ...zsp.gandantaTargets]))
    : [];
  const karmaNak = zsp?.specialNakshatras.find((n) => n.countFromMoon === 10);
  const vainashikaNak = zsp?.specialNakshatras.find((n) => n.countFromMoon === 22);
  const abhishekaNak = zsp?.specialNakshatras.find((n) => n.countFromMoon === 27);
  const specDrekTypes = zsp
    ? Array.from(new Set(zsp.specialDrekkanas.flatMap((d) => d.categories)))
    : [];

  const sensitiveInsights = [
    {
      label: 'Tara Chakra Rhythm',
      summary: `Best flow: ${auspiciousTaras.join(', ')}`,
      detail: `Starting from ${sp.janmaNakshatraName}, periods led by ${auspiciousTaras.join(', ')} tend to open doors smoothly, while ${watchfulTaras.join(', ')} reward extra patience and steady routines.`,
    },
    {
      label: '22nd Drekkana & 64th Navamsha (Energy & Reset Care)',
      summary: `${sp.drekkana22FromLagna.primaryLord} (22nd D-3) · ${sp.navamsha64FromMoon.primaryLord} (64th D-9)`,
      detail: `${sp.drekkana22FromLagna.plainEnglishNote} Meanwhile, emotional resets center around ${sp.navamsha64FromMoon.zodiacSignName} (${sp.navamsha64FromMoon.primaryLord}).`,
    },
    {
      label: '55th, 88th & 108th Navamshas (Partnerships, Stress & Closure)',
      summary: `55th ${sp.navamsha55FromLagna.zodiacSignName} · 88th ${sp.navamsha88FromMoon.zodiacSignName} · 108th ${sp.navamsha108FromLagna.zodiacSignName}`,
      detail: `Your 55th Navamsha spotlights marriage and partnerships, your 88th marks peak stress moments where calm pacing matters most, and your 108th closes out old chapters through expenses, travel, or quiet retreat.`,
    },
    {
      label: '73rd Navamsha (Rise of Fortune & Purpose Pivot)',
      summary: `${sp.navamsha73FromLagna.zodiacSignName} → D-9 ${sp.navamsha73FromLagna.divisionalSignName} (${sp.navamsha73FromLagna.rashiLord} / ${sp.navamsha73FromLagna.primaryLord})`,
      detail: sp.navamsha73FromLagna.plainEnglishNote,
    },
    ...(zsp
      ? [
          {
            label: 'Protective Zodiacal Degrees (Pushkara & Vargottama)',
            summary:
              blessedTargets.length > 0
                ? `Blessed: ${blessedTargets.join(', ')}`
                : 'Balanced degree spread',
            detail:
              blessedTargets.length > 0
                ? `${blessedTargets.join(', ')} ${blessedTargets.length === 1 ? 'sits' : 'sit'} in naturally nourishing or doubled-strength zones (${[
                    zsp.pushkaraBhagaTargets.length > 0
                      ? `Pushkara Bhaga: ${zsp.pushkaraBhagaTargets.join(', ')}`
                      : '',
                    zsp.pushkaraNavamshaTargets.length > 0
                      ? `Pushkara Navamsha: ${zsp.pushkaraNavamshaTargets.join(', ')}`
                      : '',
                    zsp.vargottamaTargets.length > 0
                      ? `Vargottama: ${zsp.vargottamaTargets.join(', ')}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join('; ')}), helping their life themes recover cleanly and grow steadily.`
                : 'Your planets sit across regular zodiacal degrees without extreme fixed clusters, so steady personal habits and Dasha timing carry the main weight.',
          },
          {
            label: 'Delicate Degrees (Mrityu Bhaga & Gandanta Care)',
            summary:
              watchTargets.length > 0
                ? `Extra care: ${watchTargets.join(', ')}`
                : 'No natal Mrityu Bhaga or Gandanta knots',
            detail:
              watchTargets.length > 0
                ? [
                    zsp.mrityuBhagaTargets.length > 0
                      ? `${zsp.mrityuBhagaTargets.join(', ')} ${zsp.mrityuBhagaTargets.length === 1 ? 'sits' : 'sit'} on a delicate vulnerability degree (Mrityu Bhaga)—treat health, driving, and major paperwork cautiously during ${zsp.mrityuBhagaTargets.length === 1 ? 'its' : 'their'} periods.`
                      : '',
                    zsp.gandantaTargets.length > 0
                      ? `${zsp.gandantaTargets.join(', ')} ${zsp.gandantaTargets.length === 1 ? 'lies' : 'lie'} on a water–fire transition border (Gandanta), bringing vivid emotional turning points that soften with patience.`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                : 'None of your natal planets or Ascendant sit in Mrityu Bhaga or Gandanta knots—giving your baseline chart clean structural stability.',
          },
          {
            label: 'Special Lunar Star Switches (10th · 16th · 18th · 22nd · 25th · 27th)',
            summary: `Career: ${karmaNak?.nakshatraName ?? '—'} · Honor: ${abhishekaNak?.nakshatraName ?? '—'} · Caution: ${vainashikaNak?.nakshatraName ?? '—'}`,
            detail: `Slow planets (Saturn, Jupiter, Rahu, Ketu) set the broad season when crossing ${karmaNak?.nakshatraName ?? 'your 10th career star'}, ${abhishekaNak?.nakshatraName ?? 'your 27th recognition star'}, or ${vainashikaNak?.nakshatraName ?? 'your 22nd caution star'}, while fast planets pin down exact turning dates. Effects multiply when your active period lord crosses these stars, and strong chart strength (4+ Ashtakavarga points) cushions harsh transits and maximizes positive breakthroughs.`,
          },
          {
            label: 'Bhrigu Bindu, Yogi/Avayogi & Special Drekkanas',
            summary: `BB House ${zsp.bhriguBindu.houseFromLagna} (${zsp.bhriguBindu.signName}) · Yogi ${zsp.yogiAvayogi.yogiPlanet} / Avayogi ${zsp.yogiAvayogi.avayogiPlanet}`,
            detail: `Slow transits over your Bhrigu Bindu (${zsp.bhriguBindu.signName} ${zsp.bhriguBindu.degreeFormatted}) trigger landmark shifts in ${zsp.bhriguBindu.houseThemePlain}. ${zsp.yogiAvayogi.yogiPlanet} acts as your natural helper while ${zsp.yogiAvayogi.avayogiPlanet} brings slower friction.${
              specDrekTypes.length > 0
                ? ` Special Drekkana tones present: ${specDrekTypes.join(', ')}.`
                : ''
            }`,
          },
        ]
      : []),
  ];

  const planetaryConditionInsights = buildPlanetaryConditionInsights(calc, conditionCtx);

  return {
    personName,
    overviewHeadline,
    overviewParagraphs,
    currentPhaseSummary: timing.currentPhaseSummary,
    highlightedAreas,
    lifeHighlights,
    birthPanchangSummary: birthPanchang.summaryLine,
    parashariInsights,
    planetaryConditionInsights,
    sensitiveInsights,
    chapters,
  };
}
