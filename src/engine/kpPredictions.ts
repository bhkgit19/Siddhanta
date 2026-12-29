import type {
  CalculationResult,
  DashaPeriod,
  KpAyanamsaVariant,
  KpCuspRow,
  KpPositionalStatusLabel,
  KpResult,
  KpRulingPlanetsResult,
  PlanetId,
  TaraAndSensitivePointsResult,
  TransitPlanetOverlay,
} from '../shared/types.ts';
import {
  evaluatePlanetSensitiveRole,
  resolveSensitivePointsFromCalc,
} from './sensitivePoints.ts';
import { resolveKpLords } from './kp.ts';
import {
  buildCanonicalKpPlanetMap,
  computeWeightedHouseScore,
  evaluateCuspalInterlinks,
  evaluateKpSignNature,
  evaluateMoonGoAheadWindow,
  type CanonicalKpPlanetProfile,
} from './kpPredictiveRules.ts';
import {
  applyKpExchangeBoosts,
  computeKpCilAndPositionalStatus,
  computeKpFortuna,
  evaluateBadhakaMaraka,
  evaluateKpDegreeAspects,
  evaluatePunarphooDosha,
} from './kpAdvancedRules.ts';
import { computeSubPratyantardashas } from './dashaPredictions.ts';
import { localTodayIso } from '../utils/dateTime.ts';

export type KpLifeStageId =
  | 'youth'
  | 'early_adult'
  | 'peak_building'
  | 'maturity'
  | 'golden_years';

export type KpPromiseTone =
  | 'Strong Natural Promise'
  | 'Steady Results with Effort'
  | 'Develops After Early Lessons';

export interface KpMilestonesOptions {
  transitOverlays?: TransitPlanetOverlay[];
  transitTime?: string;
  transitMoonSpeedLon?: number;
  rulingPlanets?: KpRulingPlanetsResult | null;
  kpAyanamsaVariant?: KpAyanamsaVariant;
  kpAyanamsaLabel?: string;
}

export interface KpAgeMilestone {
  id: string;
  stageId: KpLifeStageId;
  stageLabel: string;
  aspectId: string;
  aspectLabel: string;
  startAge: number;
  endAge: number;
  startYear: number;
  endYear: number;
  ageRangeLabel: string;
  yearRangeLabel: string;
  peakSubWindowLabel?: string;
  peakPdLord?: PlanetId;
  title: string;
  description: string;
  guidance: string;
  isCurrentWindow: boolean;
  isPastWindow: boolean;
  technicalBasis: string;
}

export interface KpLifeAspectChapter {
  id: string;
  chapterNumber: number;
  plainTitle: string;
  shortScope: string;
  promiseTone: KpPromiseTone;
  sslVerdict?: 'Confirming' | 'Mixed' | 'Negating';
  interlinkStatus?: 'Aligned' | 'Mixed Loop' | 'Self-Sabotage Loop';
  cslPositionalStatus?: KpPositionalStatusLabel;
  signFertility?: 'Fruitful' | 'Semi-Fruitful' | 'Barren / Slow Yield';
  aspectHitCount?: number;
  headline: string;
  detailedParagraphs: string[];
  keyHighlights: string[];
  thingsToWatch: string[];
  practicalAdvice: string;
  milestoneWindows: KpAgeMilestone[];
  technicalBasis: string;
}

export interface KpLiveTimingCheck {
  rpMatchedLords: PlanetId[];
  rpSummary: string;
  starSubLockDrivers: PlanetId[];
  starSubSummary: string;
  moonGoAheadStatus: string;
  moonGoAheadDetail: string;
}

export interface KpGeneralPredictionsReport {
  personName: string;
  birthYear: number;
  isKpAyanamsa: boolean;
  ayanamsaName: string;
  kpAyanamsaVariant?: KpAyanamsaVariant;
  kpAyanamsaLabel?: string;
  kpRulesSummary?: string;
  kpCilSummary?: string;
  punarphooSummary?: string;
  badhakaMarakaSummary?: string;
  fortunaSummary?: string;
  exchangeSummaries?: string[];
  liveTimingCheck?: KpLiveTimingCheck;
  overviewHeadline: string;
  overviewParagraphs: string[];
  currentChapterNote: string;
  summaryHighlights: Array<{
    label: string;
    value: string;
  }>;
  sensitiveTimingLens: Array<{
    label: string;
    highlight: string;
    guidance: string;
  }>;
  lifeStages: Array<{
    id: KpLifeStageId;
    label: string;
    ageSpan: string;
    milestones: KpAgeMilestone[];
  }>;
  allMilestones: KpAgeMilestone[];
  chapters: KpLifeAspectChapter[];
}

interface KpAspectConfig {
  id: string;
  plainTitle: string;
  shortScope: string;
  primaryCusp: number;
  secondaryCusps: number[];
  supportiveHouses: number[];
  cautionHouses: number[];
  milestoneAgeMin: number;
  milestoneAgeMax: number;
  isFertilitySensitive?: boolean;
  isWatchfulDomain?: boolean;
  isBadhakaSensitive?: boolean;
  milestoneTitleBuilder: (mode: 'strong' | 'steady' | 'caution', rank: number) => string;
  milestoneDescBuilder: (
    mode: 'strong' | 'steady' | 'caution',
    ageRange: string,
    yearRange: string,
  ) => string;
  milestoneGuidance: string;
}

const LIFE_STAGE_META: Array<{
  id: KpLifeStageId;
  label: string;
  ageSpan: string;
  minAge: number;
  maxAge: number;
}> = [
  { id: 'youth', label: 'Youth & Learning Years', ageSpan: 'Ages 0–22', minAge: 0, maxAge: 22 },
  {
    id: 'early_adult',
    label: 'Early Adulthood & Foundations',
    ageSpan: 'Ages 23–35',
    minAge: 23,
    maxAge: 35,
  },
  {
    id: 'peak_building',
    label: 'Peak Career & Family Building',
    ageSpan: 'Ages 36–50',
    minAge: 36,
    maxAge: 50,
  },
  {
    id: 'maturity',
    label: 'Maturity, Harvest & Stability',
    ageSpan: 'Ages 51–65',
    minAge: 51,
    maxAge: 65,
  },
  {
    id: 'golden_years',
    label: 'Wisdom & Golden Years',
    ageSpan: 'Ages 66+',
    minAge: 66,
    maxAge: 120,
  },
];

const SIGN_PLAIN_TEMPERAMENT: Record<number, { style: string; voice: string }> = {
  0: { style: 'direct, proactive, and quick to take action', voice: 'bold and self-starting' },
  1: { style: 'patient, steady, and focused on lasting comfort', voice: 'grounded and dependable' },
  2: { style: 'curious, expressive, and quick to adapt', voice: 'communicative and flexible' },
  3: { style: 'warm, protective, and guided by deep care', voice: 'nurturing and intuitive' },
  4: { style: 'confident, proud, and generous in leadership', voice: 'warm-hearted and dignified' },
  5: { style: 'practical, organized, and attentive to details', voice: 'analytical and helpful' },
  6: { style: 'fair-minded, gracious, and drawn to harmony', voice: 'balanced and diplomatic' },
  7: { style: 'private, focused, and deeply resilient', voice: 'determined and perceptive' },
  8: { style: 'open-hearted, principled, and forward-looking', voice: 'optimistic and ethical' },
  9: { style: 'disciplined, realistic, and built for the long run', voice: 'patient and ambitious' },
  10: { style: 'independent, inventive, and community-minded', voice: 'original and forward-thinking' },
  11: { style: 'gentle, imaginative, and deeply empathetic', voice: 'compassionate and reflective' },
};

const PLANET_PLAIN_STYLE: Record<
  PlanetId,
  {
    energy: string;
    strength: string;
    careNote: string;
  }
> = {
  Sun: {
    energy: 'leadership, self-respect, and visible recognition',
    strength: 'stepping forward with confidence and taking clear ownership',
    careNote: 'staying humble and listening to feedback from teammates or family',
  },
  Moon: {
    energy: 'emotional warmth, public connection, and comfort at home',
    strength: 'reading people well and nurturing genuine trust',
    careNote: 'keeping a calm routine so passing moods do not steer big choices',
  },
  Mars: {
    energy: 'courage, hands-on energy, and decisive action',
    strength: 'tackling tough tasks directly and protecting what matters',
    careNote: 'pausing before reacting sharply when progress feels slow',
  },
  Mercury: {
    energy: 'smart communication, learning, business sense, and versatility',
    strength: 'solving problems clearly through conversation, writing, and planning',
    careNote: 'focusing on one key priority instead of scattering energy',
  },
  Jupiter: {
    energy: 'wisdom, expansion, supportive mentors, and steady good fortune',
    strength: 'growing through honesty, teaching, and generous long-term vision',
    careNote: 'checking practical numbers before saying yes to every opportunity',
  },
  Venus: {
    energy: 'harmony, relationships, creative taste, and material comfort',
    strength: 'building warm partnerships and attracting quality into everyday life',
    careNote: 'balancing enjoyment of comforts with sensible long-term saving',
  },
  Saturn: {
    energy: 'patience, structured effort, and durable long-term achievements',
    strength: 'outlasting setbacks and building foundations that stand the test of time',
    careNote: 'avoiding self-doubt during slower seasons and remembering to rest',
  },
  Rahu: {
    energy: 'ambition, modern fields, travel, and breaking past conventional limits',
    strength: 'spotting unconventional openings and adapting quickly to change',
    careNote: 'grounding bold plans with trustworthy advice and clear paperwork',
  },
  Ketu: {
    energy: 'deep insight, quiet mastery, and letting go of unnecessary clutter',
    strength: 'focusing deeply on meaningful craft and inner peace',
    careNote: 'staying engaged with practical everyday details even when reflecting inward',
  },
};

const KP_ASPECT_CONFIGS: KpAspectConfig[] = [
  {
    id: 'personality',
    plainTitle: 'Personality, Confidence & Overall Life Direction',
    shortScope: 'How you meet the world, make decisions, and shape your personal path',
    primaryCusp: 1,
    secondaryCusps: [5, 9],
    supportiveHouses: [1, 5, 9, 11],
    cautionHouses: [6, 8, 12],
    milestoneAgeMin: 16,
    milestoneAgeMax: 72,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Personal Reset & Inner Strengthening Phase'
        : rank === 0
          ? 'Defining Step Into Personal Independence'
          : 'Fresh Chapter of Personal Confidence & Direction',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Between ${ageRange} (${yearRange}), life gently nudges you to shed outdated habits and rethink what truly makes you feel grounded. Although this phase may feel stretching at first, it clears the deck for a calmer, truer next chapter.`
        : `During ${ageRange} (${yearRange}), your personal sense of direction comes into sharp focus. Decisions you make here—about who you want to become and where you want to invest your energy—tend to shape the next several years positively.`,
    milestoneGuidance: 'Trust your own steady pace and invest in habits that make you feel centered.',
  },
  {
    id: 'education',
    plainTitle: 'Education, Skills & Lifelong Learning',
    shortScope: 'Schooling, college, exams, certifications, and how your mind masters new subjects',
    primaryCusp: 4,
    secondaryCusps: [9, 5],
    supportiveHouses: [4, 5, 9, 11],
    cautionHouses: [3, 8, 12],
    milestoneAgeMin: 14,
    milestoneAgeMax: 30,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Change of Study Path or Extra Academic Effort'
        : rank === 0
          ? 'Key Academic Milestone, Exam or College Step'
          : 'Higher Learning, Specialization or Skill Breakthrough',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Around ${ageRange} (${yearRange}), your studies or training may require extra persistence or a practical shift in subject focus. Staying organized and asking for good mentorship turns early friction into genuine mastery.`
        : `Between ${ageRange} (${yearRange}), learning and qualifications receive clear support. This is a strong window for passing important exams, earning a degree or certification, or discovering a subject that unlocks future career doors.`,
    milestoneGuidance: 'Pair structured study routines with practical, hands-on examples.',
  },
  {
    id: 'career',
    plainTitle: 'Career, Work Life & Public Reputation',
    shortScope: 'Job vs. business fit, promotions, leadership, and long-term professional growth',
    primaryCusp: 10,
    secondaryCusps: [6, 2, 11],
    supportiveHouses: [2, 6, 10, 11, 7],
    cautionHouses: [5, 8, 12],
    milestoneAgeMin: 21,
    milestoneAgeMax: 60,
    isBadhakaSensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Career Pivot, Role Change or Workplace Transition'
        : rank === 0
          ? 'Strong Career Takeoff or First Major Breakthrough'
          : rank === 1
            ? 'Promotion, Leadership Step or Professional Expansion'
            : 'Peak Recognition & Senior Authority Window',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `During ${ageRange} (${yearRange}), workplace changes, restructuring, or a desire for better alignment can prompt a meaningful career pivot. Keep your skills sharp and avoid burning bridges—transitions here often lead to healthier long-term roles.`
        : `Between ${ageRange} (${yearRange}), your work efforts align with visible progress. This window strongly favors stepping into bigger responsibilities, earning recognition, launching a new professional chapter, or seeing steady effort rewarded.`,
    milestoneGuidance: 'Build reliable relationships at work and keep clear records of your achievements.',
  },
  {
    id: 'money',
    plainTitle: 'Money, Savings & Financial Security',
    shortScope: 'Earning flow, savings habits, major gains, and building lasting comfort',
    primaryCusp: 2,
    secondaryCusps: [11, 6],
    supportiveHouses: [2, 6, 10, 11],
    cautionHouses: [5, 8, 12],
    milestoneAgeMin: 24,
    milestoneAgeMax: 68,
    isFertilitySensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Higher Expenses or Careful Financial Consolidation'
        : rank === 0
          ? 'Noticeable Income Rise & Early Financial Footing'
          : 'Major Financial Upswing & Wealth Consolidation',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Around ${ageRange} (${yearRange}), family costs, investments, or unexpected expenses call for conservative budgeting. Avoiding risky shortcuts and keeping an emergency cushion keeps your long-term finances safe.`
        : `During ${ageRange} (${yearRange}), your earning power and ability to save receive a welcome lift. Smart budgeting, steady investments, or paying down older commitments during these years can noticeably strengthen your long-term comfort.`,
    milestoneGuidance: 'Automate monthly savings and favor steady, well-understood investments over hype.',
  },
  {
    id: 'marriage',
    plainTitle: 'Love, Marriage & Long-Term Partnership',
    shortScope: 'Relationship harmony, marriage timing, partner dynamics, and emotional bond',
    primaryCusp: 7,
    secondaryCusps: [2, 11, 5],
    supportiveHouses: [2, 7, 11, 5],
    cautionHouses: [1, 6, 10, 12],
    milestoneAgeMin: 21,
    milestoneAgeMax: 42,
    isFertilitySensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Relationship Adjustment & Deeper Understanding Phase'
        : rank === 0
          ? 'Primary Window for Marriage or Committed Partnership'
          : 'Deepening Partnership & Shared Family Milestone',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Between ${ageRange} (${yearRange}), close relationships ask for extra patience, honest listening, and realistic expectations. Taking time to talk openly rather than bottling up frustrations strengthens mutual trust.`
        : `During ${ageRange} (${yearRange}), timing is especially warm for meeting a meaningful partner, formalizing a marriage or committed union, or moving into a happier, more settled chapter together.`,
    milestoneGuidance: 'Value emotional kindness, shared daily respect, and calm communication above perfection.',
  },
  {
    id: 'children',
    plainTitle: 'Children, Parenting & Family Joy',
    shortScope: 'Family expansion, warmth with children, and pride in the next generation',
    primaryCusp: 5,
    secondaryCusps: [2, 11],
    supportiveHouses: [2, 5, 11],
    cautionHouses: [1, 4, 10, 12],
    milestoneAgeMin: 24,
    milestoneAgeMax: 45,
    isFertilitySensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Extra Care & Patience Around Family Planning or Parenting'
        : rank === 0
          ? 'Favorable Window for Birth of a Child or Family Expansion'
          : 'Joyful Parenting Milestone or Pride in Children’s Progress',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Around ${ageRange} (${yearRange}), family responsibilities or planning around children may take extra patience and attentive care. Steady support from loved ones and practical planning help smooth out any delays.`
        : `Between ${ageRange} (${yearRange}), family warmth and creative fulfillment brighten noticeably. This is a supportive window for welcoming a child, celebrating a child’s achievements, or enjoying closer bonds with younger family members.`,
    milestoneGuidance: 'Consistent warmth and simple shared routines matter more to children than grand gestures.',
  },
  {
    id: 'home',
    plainTitle: 'Home, Property & Vehicles',
    shortScope: 'Buying or upgrading a home, settling comfortably, vehicles, and peace at home',
    primaryCusp: 4,
    secondaryCusps: [11, 2],
    supportiveHouses: [4, 11, 2],
    cautionHouses: [3, 5, 12],
    milestoneAgeMin: 26,
    milestoneAgeMax: 65,
    isFertilitySensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Move, Residence Shift or Home Reorganization'
        : rank === 0
          ? 'Strong Window for Buying a Home, Property or Vehicle'
          : 'Home Upgrade, Renovation or Settled Domestic Comfort',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `During ${ageRange} (${yearRange}), a change of residence, temporary relocation, or home maintenance project is likely. Reading leases or property documents carefully ensures the move brings long-term ease.`
        : `Between ${ageRange} (${yearRange}), conditions align nicely for buying property, upgrading your living space, acquiring a dependable vehicle, or creating a much calmer, happier home atmosphere.`,
    milestoneGuidance: 'Always verify property paperwork thoroughly and choose comfort and location over flash.',
  },
  {
    id: 'foreign',
    plainTitle: 'Travel, Relocation & Life Abroad',
    shortScope: 'Long-distance journeys, studying or working overseas, and settling in a new place',
    primaryCusp: 12,
    secondaryCusps: [9, 3],
    supportiveHouses: [3, 9, 12, 11],
    cautionHouses: [2, 4],
    milestoneAgeMin: 18,
    milestoneAgeMax: 62,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Pull Toward Home Roots or Return From Afar'
        : rank === 0
          ? 'Opening for Overseas Study, Travel or Work Abroad'
          : 'Major Relocation, Foreign Journey or Cross-Border Opportunity',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Around ${ageRange} (${yearRange}), ties to home, family, or familiar surroundings feel stronger—often corresponding to returning home, anchoring locally, or pausing long-distance moves.`
        : `During ${ageRange} (${yearRange}), horizons widen noticeably. This window supports meaningful travel, overseas education or career assignments, visa or relocation progress, or working closely with people in distant places.`,
    milestoneGuidance: 'Keep travel documents organized and research local living costs well ahead of any big move.',
  },
  {
    id: 'health',
    plainTitle: 'Health, Stamina & Everyday Well-Being',
    shortScope: 'Natural energy reserves, stress patterns, recovery speed, and healthy lifestyle habits',
    primaryCusp: 1,
    secondaryCusps: [6, 5, 11],
    supportiveHouses: [1, 5, 11],
    cautionHouses: [6, 8, 12],
    milestoneAgeMin: 25,
    milestoneAgeMax: 78,
    isBadhakaSensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Slow Down & Prioritize Health Checkups & Rest'
        : rank === 0
          ? 'Renewed Energy & Healthy Lifestyle Reset'
          : 'Steady Vitality & Physical Recovery Window',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Between ${ageRange} (${yearRange}), busy workloads or stress can wear down your reserves if you ignore early tiredness. Prioritizing regular sleep, gentle daily exercise, and routine doctor checkups protects your well-being smoothly.`
        : `During ${ageRange} (${yearRange}), your natural recovery and physical rhythm feel well-supported. Building simple, enjoyable health habits here—like daily walks and regular sleep—pays off for years afterward.`,
    milestoneGuidance: 'Treat routine checkups, hydration, and restful sleep as non-negotiable everyday care.',
  },
  {
    id: 'later_life',
    plainTitle: 'Inner Peace, Mentors & Later-Life Fulfillment',
    shortScope: 'Wisdom, guidance from mentors, community respect, and contentment in mature years',
    primaryCusp: 9,
    secondaryCusps: [11, 12, 4],
    supportiveHouses: [5, 9, 11, 12, 4],
    cautionHouses: [6, 8],
    milestoneAgeMin: 48,
    milestoneAgeMax: 84,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Simplifying Commitments & Choosing Quiet Priorities'
        : rank === 0
          ? 'Rewarding Phase of Mentorship, Travel & Respect'
          : 'Peaceful Later-Life Contentment & Inner Clarity',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Around ${ageRange} (${yearRange}), you feel ready to trim away draining obligations and focus only on relationships and routines that bring genuine peace.`
        : `Between ${ageRange} (${yearRange}), life settles into a deeply meaningful rhythm. Meaningful travel, sharing hard-earned wisdom with younger generations, spiritual reflection, and quiet satisfaction come to the forefront.`,
    milestoneGuidance: 'Stay socially connected, share your experience generously, and protect time for quiet joy.',
  },
  {
    id: 'short-travel',
    plainTitle: 'Siblings, Agreements & Short Journeys',
    shortScope: 'Everyday negotiations, written agreements, communication skills, and nearby moves',
    primaryCusp: 3,
    secondaryCusps: [9, 11],
    supportiveHouses: [3, 9, 11, 2],
    cautionHouses: [6, 8, 12],
    milestoneAgeMin: 16,
    milestoneAgeMax: 65,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Contract Review & Clearer Agreements Needed'
        : rank === 0
          ? 'Fresh Initiative, Agreement or Helpful Short Move'
          : 'Productive Networking, Writing & Local Opportunity',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Around ${ageRange} (${yearRange}), written terms, schedules, or sibling coordination may call for patient clarification. Double-checking fine print early prevents needless back-and-forth later.`
        : `Between ${ageRange} (${yearRange}), initiative, practical teamwork, and communication flow cleanly. It favors signing sound agreements, launching a side project, short business trips, or deepening sibling ties.`,
    milestoneGuidance: 'Put important promises in writing and confirm expectations calmly before committing.',
  },
  {
    id: 'litigation',
    plainTitle: 'Disputes, Negotiations & Fair Resolution',
    shortScope: 'Problem-solving under pressure, clearing debts, resolving friction, and fair agreements',
    primaryCusp: 6,
    secondaryCusps: [11, 10],
    supportiveHouses: [6, 10, 11, 1],
    cautionHouses: [5, 8, 12],
    milestoneAgeMin: 24,
    milestoneAgeMax: 68,
    isWatchfulDomain: true,
    isBadhakaSensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Careful Boundary Setting & Dispute Caution'
        : rank === 0
          ? 'Resolving Pending Disputes & Clearing Obligations'
          : 'Practical Breakthrough in Negotiations or Loans',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `During ${ageRange} (${yearRange}), disagreements or paperwork friction benefit from measured advice and calm documentation. Avoid escalating minor issues emotionally—steady facts resolve things fastest.`
        : `Between ${ageRange} (${yearRange}), focused effort helps untangle old delays, settle lingering disagreements fairly, clear obligations, or win practical support through disciplined preparation.`,
    milestoneGuidance: 'Keep calm records, seek qualified advice for legal matters, and favor fair settlements over pride.',
  },
  {
    id: 'sudden-events',
    plainTitle: 'Research, Shared Finances & Unexpected Turns',
    shortScope: 'Deep investigation, joint assets, insurance, inheritances, and adapting to surprises',
    primaryCusp: 8,
    secondaryCusps: [2, 11],
    supportiveHouses: [8, 2, 11, 9],
    cautionHouses: [1, 6, 12],
    milestoneAgeMin: 25,
    milestoneAgeMax: 72,
    isWatchfulDomain: true,
    isBadhakaSensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Plan Ahead for Sudden Shifts & Shared Obligations'
        : rank === 0
          ? 'Deep Breakthrough in Research or Joint Finances'
          : 'Meaningful Transition & Shared Asset Resolution',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Around ${ageRange} (${yearRange}), sudden schedule changes or shared money duties call for flexibility and solid reserves. Reviewing insurance, backups, and joint agreements brings real peace of mind.`
        : `During ${ageRange} (${yearRange}), behind-the-scenes research, specialized skills, or shared financial matters move forward productively. Quiet investigation uncovers practical answers others overlook.`,
    milestoneGuidance: 'Maintain a calm emergency buffer and review shared accounts or policies once a year.',
  },
  {
    id: 'losses',
    plainTitle: 'Rest, Recovery, Solitude & Unplanned Costs',
    shortScope: 'Letting go of clutter, mindful spending, restorative breaks, and quiet personal renewal',
    primaryCusp: 12,
    secondaryCusps: [6, 8],
    supportiveHouses: [12, 9, 4, 11],
    cautionHouses: [6, 8],
    milestoneAgeMin: 22,
    milestoneAgeMax: 78,
    isWatchfulDomain: true,
    isBadhakaSensitive: true,
    milestoneTitleBuilder: (mode, rank) =>
      mode === 'caution'
        ? 'Mindful Budget & Extra Rest Window'
        : rank === 0
          ? 'Quiet Renewal, Retreat or Charitable Chapter'
          : 'Peaceful Simplification & Closing Old Chapters',
    milestoneDescBuilder: (mode, ageRange, yearRange) =>
      mode === 'caution'
        ? `Between ${ageRange} (${yearRange}), extra outlays, travel costs, or the need for recovery time can stretch energy if you overbook yourself. Protecting sleep and tracking monthly spending restores balance swiftly.`
        : `During ${ageRange} (${yearRange}), stepping back from noise helps you recharge deeply. Meaningful charitable acts, restorative breaks, quiet study, or closing outdated commitments make room for lighter years ahead.`,
    milestoneGuidance: 'Budget intentionally for rest and travel, and treat quiet downtime as genuine self-care.',
  },
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortMonthYear(iso: string): string {
  const [y, m] = iso.split('-').map((n) => Number(n) || 1);
  return `${SHORT_MONTHS[Math.max(0, Math.min(11, m - 1))]} ${y}`;
}

function getCusp(kp: KpResult, house: number): KpCuspRow {
  return kp.cusps.find((c) => c.house === house) ?? kp.cusps[0];
}

function getStageForAge(midAge: number): { id: KpLifeStageId; label: string } {
  const found =
    LIFE_STAGE_META.find((s) => midAge >= s.minAge && midAge <= s.maxAge) ??
    LIFE_STAGE_META[LIFE_STAGE_META.length - 1];
  return { id: found.id, label: found.label };
}

function parseIsoYearFrac(iso: string): number {
  const [y, m, d] = iso.split('-').map((n) => Number(n) || 1);
  return y + (m - 1) / 12 + (d - 1) / 365.25;
}

function getPositionalStatus(
  profile: CanonicalKpPlanetProfile | undefined,
  pid: PlanetId,
): KpPositionalStatusLabel {
  if (!profile) return 'Tenanted';
  if (profile.starLord === pid) return 'Self-Tenanted (Own Star)';
  if (profile.fourStepHierarchy.isUntenanted) return 'Untenanted (Direct)';
  return 'Tenanted';
}

interface CuspPromiseEvaluation {
  tone: KpPromiseTone;
  subLord: PlanetId;
  subSubLord: PlanetId;
  sslVerdict: 'Confirming' | 'Mixed' | 'Negating';
  interlinkStatus: 'Aligned' | 'Mixed Loop' | 'Self-Sabotage Loop';
  cslPositionalStatus: KpPositionalStatusLabel;
  signFertility: 'Fruitful' | 'Semi-Fruitful' | 'Barren / Slow Yield';
  signModality: ReturnType<typeof evaluateKpSignNature>['modality'];
  subLordProfile: CanonicalKpPlanetProfile | undefined;
  cslPosWeight: number;
  cslNegWeight: number;
  aspectHitCount: number;
  aspectSummaryNote: string;
  deliveryNotes: string[];
  hasExchange: boolean;
  cuspSignIndex: number;
  cuspSignName: string;
}

function evaluateCuspPromiseAdvanced(params: {
  kp: KpResult;
  calc: CalculationResult;
  cfg: KpAspectConfig;
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>;
  ascCsl: PlanetId;
  moonSubLord: PlanetId;
  exchangePartners: Map<PlanetId, { starPartner?: PlanetId; signPartner?: PlanetId; notes: string[] }>;
}): CuspPromiseEvaluation {
  const { kp, calc, cfg, profiles, ascCsl, moonSubLord, exchangePartners } = params;
  const cusp = getCusp(kp, cfg.primaryCusp);
  const subLordProfile = profiles.get(cusp.subLord);
  const sslProfile = profiles.get(cusp.subSubLord);

  const negationHouses = cfg.cautionHouses.filter((h) => !cfg.supportiveHouses.includes(h));

  // 1. 4-Step Weighted CSL Score (includes Tenant-Landlord, Node Agents & Exchange Boosts)
  const cslPosWeight = subLordProfile
    ? computeWeightedHouseScore(subLordProfile, cfg.supportiveHouses)
    : 0;
  const cslNegWeight = subLordProfile
    ? computeWeightedHouseScore(subLordProfile, negationHouses)
    : 0;

  // 2. SSL Fine Confirmation / Denial
  const sslPosW = sslProfile ? computeWeightedHouseScore(sslProfile, cfg.supportiveHouses) : 0;
  const sslNegW = sslProfile ? computeWeightedHouseScore(sslProfile, negationHouses) : 0;
  const sslVerdict: CuspPromiseEvaluation['sslVerdict'] =
    sslPosW > 0 && sslPosW >= sslNegW
      ? 'Confirming'
      : sslNegW > sslPosW && sslPosW === 0
        ? 'Negating'
        : 'Mixed';

  // 3. Cuspal Interlinks (Asc CSL + Moon Sub + Domain CSL)
  const interlink = evaluateCuspalInterlinks({
    domainId: cfg.id,
    primaryCusp: cfg.primaryCusp,
    formulaHouses: cfg.supportiveHouses,
    negationHouses,
    ascCsl,
    moonSubLord,
    domainCsl: cusp.subLord,
    profiles,
  });

  // 4. Positional Status (Own-Star / Untenanted / Tenanted)
  const cslPositionalStatus = getPositionalStatus(subLordProfile, cusp.subLord);
  const psDelta =
    cslPositionalStatus === 'Self-Tenanted (Own Star)'
      ? 0.9
      : cslPositionalStatus === 'Untenanted (Direct)'
        ? 0.6
        : 0;

  // 5. Sign Fertility & Modality
  const signNature = evaluateKpSignNature(cusp.signIndex);
  const fertilityDelta = cfg.isFertilitySensitive
    ? signNature.fertility === 'Fruitful'
      ? 0.6
      : signNature.fertility === 'Barren / Slow Yield'
        ? -0.6
        : 0
    : 0;

  // 6. Western / KP Degree Aspects onto Primary Cusp & CSL
  const natalPlanetsForAspects = kp.planets.map((p) => ({ id: p.id, longitude: p.longitude }));
  const cuspAspectHits = evaluateKpDegreeAspects({
    targetLon: cusp.longitude,
    targetLabel: `H${cfg.primaryCusp}`,
    planets: natalPlanetsForAspects,
    isTransit: false,
  });
  const cslRow = kp.planets.find((p) => p.id === cusp.subLord);
  const cslAspectHits = cslRow
    ? evaluateKpDegreeAspects({
        targetLon: cslRow.longitude,
        targetLabel: cusp.subLord,
        planets: natalPlanetsForAspects,
        excludePlanet: cusp.subLord,
        isTransit: false,
      })
    : [];
  const allAspectHits = [...cuspAspectHits, ...cslAspectHits];
  let aspectDelta = 0;
  for (const hit of allAspectHits.slice(0, 4)) {
    if (hit.nature === 'Supportive') aspectDelta += cfg.isWatchfulDomain ? -0.35 : 0.4;
    else if (hit.nature === 'Tense') aspectDelta += cfg.isWatchfulDomain ? 0.35 : -0.4;
  }
  aspectDelta = Math.max(-1.0, Math.min(1.0, aspectDelta));
  const aspectSummaryNote =
    allAspectHits.length > 0
      ? allAspectHits
          .slice(0, 2)
          .map((h) => h.summary)
          .join('; ')
      : 'no tight major degree aspects';

  // 7. KP Delivery Modifiers (Retrograde / Combustion / Graha Yuddha)
  const deliveryNotes: string[] = [];
  let deliveryDelta = 0;
  const isNode = cusp.subLord === 'Rahu' || cusp.subLord === 'Ketu';
  if (subLordProfile && !isNode) {
    if (subLordProfile.isNatalRetrograde) {
      deliveryNotes.push('retrograde review pace');
      deliveryDelta -= 0.35;
    }
    if (subLordProfile.isNatalCombust) {
      deliveryNotes.push('quiet behind-the-scenes build');
      deliveryDelta -= 0.45;
    }
    if (subLordProfile.isNatalWarDefeated) {
      deliveryNotes.push('extra patience during competing priorities');
      deliveryDelta -= 0.4;
    }
  }

  // 8. Exchange participation check (house boosts already applied to profiles)
  const hasExchange = exchangePartners.has(cusp.subLord);

  const sslDelta = sslVerdict === 'Confirming' ? 1.2 : sslVerdict === 'Negating' ? -1.2 : 0;
  const interlinkDelta =
    interlink.status === 'Aligned' ? 0.8 : interlink.status === 'Self-Sabotage Loop' ? -1.0 : -0.25;

  const netScore =
    cslPosWeight -
    cslNegWeight * 0.75 +
    sslDelta +
    interlinkDelta +
    psDelta +
    fertilityDelta +
    aspectDelta +
    deliveryDelta;

  const tone: KpPromiseTone =
    netScore >= 4.0
      ? 'Strong Natural Promise'
      : netScore >= 0.8
        ? 'Steady Results with Effort'
        : 'Develops After Early Lessons';

  return {
    tone,
    subLord: cusp.subLord,
    subSubLord: cusp.subSubLord,
    sslVerdict,
    interlinkStatus: interlink.status,
    cslPositionalStatus,
    signFertility: signNature.fertility,
    signModality: signNature.modality,
    subLordProfile,
    cslPosWeight,
    cslNegWeight,
    aspectHitCount: allAspectHits.length,
    aspectSummaryNote,
    deliveryNotes,
    hasExchange,
    cuspSignIndex: cusp.signIndex,
    cuspSignName: cusp.signName,
  };
}

interface FlatAntarWindow {
  mahaLord: PlanetId;
  antarLord: PlanetId;
  mahaPeriod: DashaPeriod;
  antarPeriod: DashaPeriod;
  startDateIso: string;
  endDateIso: string;
  startAge: number;
  endAge: number;
  midAge: number;
  startYear: number;
  endYear: number;
  isCurrentWindow: boolean;
  isPastWindow: boolean;
}

function flattenAntardashaWindows(
  mahadashas: DashaPeriod[],
  birthDateIso: string,
  referenceDateIso: string,
): FlatAntarWindow[] {
  const birthFrac = parseIsoYearFrac(birthDateIso);
  const refFrac = parseIsoYearFrac(referenceDateIso);
  const result: FlatAntarWindow[] = [];

  for (const maha of mahadashas) {
    const mahaLord = maha.lord as PlanetId;
    const children = maha.children && maha.children.length > 0 ? maha.children : [maha];
    for (const antar of children) {
      const antarLord = antar.lord as PlanetId;
      const startFrac = parseIsoYearFrac(antar.startDateIso);
      const endFrac = parseIsoYearFrac(antar.endDateIso);
      const startAge = Math.max(0, Math.floor(startFrac - birthFrac));
      const endAge = Math.max(startAge, Math.round(endFrac - birthFrac));
      if (startAge > 85) continue;
      const midAge = (startAge + endAge) / 2;
      result.push({
        mahaLord,
        antarLord,
        mahaPeriod: maha,
        antarPeriod: antar,
        startDateIso: antar.startDateIso,
        endDateIso: antar.endDateIso,
        startAge,
        endAge,
        midAge,
        startYear: Number(antar.startDateIso.slice(0, 4)) || Math.floor(startFrac),
        endYear: Number(antar.endDateIso.slice(0, 4)) || Math.ceil(endFrac),
        isCurrentWindow: Boolean(antar.isActiveNow) || (refFrac >= startFrac && refFrac <= endFrac),
        isPastWindow: endFrac < refFrac,
      });
    }
  }
  return result;
}

function scoreWindowWeighted(params: {
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>;
  mahaLord: PlanetId;
  antarLord: PlanetId;
  targetHouses: number[];
  fortunaLords: Set<PlanetId>;
}): { score: number; isSwaBhukti: boolean; hasDualLordship: boolean; fortunaAligned: boolean } {
  const { profiles, mahaLord, antarLord, targetHouses, fortunaLords } = params;
  const mahaP = profiles.get(mahaLord);
  const antarP = profiles.get(antarLord);

  const mahaW = mahaP ? computeWeightedHouseScore(mahaP, targetHouses) : 0;
  const antarW = antarP ? computeWeightedHouseScore(antarP, targetHouses) : 0;

  // Swa-Bhukti Mirror (MD === AD) & Dual-Lordship Filter (MD signifies both growth 2/6/10/11 & 8/12)
  const isSwaBhukti = mahaLord === antarLord;
  const hasDualLordship = Boolean(
    mahaP &&
      computeWeightedHouseScore(mahaP, [2, 6, 10, 11]) >= 2.0 &&
      computeWeightedHouseScore(mahaP, [8, 12]) >= 2.0,
  );
  const wMaha = hasDualLordship ? 0.35 : isSwaBhukti ? 0.42 : 0.48;
  const wAntar = hasDualLordship ? 0.65 : isSwaBhukti ? 0.58 : 0.52;

  const jointBonus = mahaW >= 1.5 && antarW >= 1.5 ? 2.4 : 0;
  const fortunaAligned = fortunaLords.has(mahaLord) || fortunaLords.has(antarLord);
  const fortunaBonus = fortunaAligned ? 0.7 : 0;

  return {
    score: jointBonus + mahaW * wMaha + antarW * wAntar + fortunaBonus,
    isSwaBhukti,
    hasDualLordship,
    fortunaAligned,
  };
}

function pickMilestonesForAspect(params: {
  calc: CalculationResult;
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>;
  windows: FlatAntarWindow[];
  cfg: KpAspectConfig;
  sp: TaraAndSensitivePointsResult;
  fortunaLords: Set<PlanetId>;
  badhakaLord: PlanetId;
  marakaLords: Set<PlanetId>;
  hasPunarphoo: boolean;
  punarphooSeverity: string;
}): KpAgeMilestone[] {
  const {
    calc,
    profiles,
    windows,
    cfg,
    sp,
    fortunaLords,
    badhakaLord,
    marakaLords,
    hasPunarphoo,
    punarphooSeverity,
  } = params;

  const inRange = windows.filter(
    (w) => w.endAge >= cfg.milestoneAgeMin && w.startAge <= cfg.milestoneAgeMax && w.endAge > w.startAge,
  );
  if (inRange.length === 0) return [];

  const vimSystem = calc.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari');
  const zsp = sp.zodiacSpecialPoints;

  const scored = inRange.map((w) => {
    const mahaRole = evaluatePlanetSensitiveRole(w.mahaLord, sp);
    const antarRole = evaluatePlanetSensitiveRole(w.antarLord, sp);
    const yogiBonus =
      zsp && (w.antarLord === zsp.yogiAvayogi.yogiPlanet || w.mahaLord === zsp.yogiAvayogi.yogiPlanet)
        ? 0.9
        : 0;
    const pushkaraBonus =
      zsp &&
      (zsp.pushkaraBhagaTargets.includes(w.antarLord) ||
        zsp.pushkaraNavamshaTargets.includes(w.antarLord) ||
        zsp.vargottamaTargets.includes(w.antarLord))
        ? 0.6
        : 0;
    const avayogiWatch =
      zsp &&
      (w.antarLord === zsp.yogiAvayogi.avayogiPlanet ||
        w.mahaLord === zsp.yogiAvayogi.avayogiPlanet)
        ? 0.9
        : 0;
    const mrityuGandantaWatch =
      zsp &&
      (zsp.mrityuBhagaTargets.includes(w.antarLord) || zsp.gandantaTargets.includes(w.antarLord))
        ? 0.8
        : 0;
    const taraPosBonus =
      (mahaRole.taraInfo.dashaTaraNature === 'Auspicious' ? 0.6 : 0) +
      (antarRole.taraInfo.dashaTaraNature === 'Auspicious' ? 0.8 : 0) +
      (antarRole.hasDharmicPivot || mahaRole.hasDharmicPivot ? 0.5 : 0) +
      yogiBonus +
      pushkaraBonus;
    const sensitiveCautionBonus =
      (antarRole.taraInfo.dashaTaraNature === 'Watchful' ? 0.8 : 0) +
      (antarRole.isKharaLordLagna || antarRole.is64thLordMoon ? 0.9 : 0) +
      (mahaRole.isKharaLordLagna || mahaRole.is64thLordMoon ? 0.5 : 0) +
      avayogiWatch +
      mrityuGandantaWatch;

    const badhakaHit = Boolean(
      cfg.isBadhakaSensitive &&
      (w.mahaLord === badhakaLord ||
        w.antarLord === badhakaLord ||
        marakaLords.has(w.mahaLord) ||
        marakaLords.has(w.antarLord)),
    );

    const posEval = scoreWindowWeighted({
      profiles,
      mahaLord: w.mahaLord,
      antarLord: w.antarLord,
      targetHouses: cfg.supportiveHouses,
      fortunaLords,
    });
    const cautEval = scoreWindowWeighted({
      profiles,
      mahaLord: w.mahaLord,
      antarLord: w.antarLord,
      targetHouses: cfg.cautionHouses,
      fortunaLords,
    });

    const negationPenalty = cautEval.score * 0.45;
    const posScore = posEval.score + taraPosBonus - negationPenalty;
    const cautScore = cautEval.score + sensitiveCautionBonus + (badhakaHit ? 0.7 : 0);

    return {
      w,
      posScore,
      cautScore,
      mahaRole,
      antarRole,
      isSwaBhukti: posEval.isSwaBhukti,
      hasDualLordship: posEval.hasDualLordship,
      fortunaAligned: posEval.fortunaAligned,
      badhakaHit,
    };
  });

  const posSorted = [...scored].sort((a, b) => b.posScore - a.posScore);
  const selected: Array<{
    w: FlatAntarWindow;
    mode: 'strong' | 'steady' | 'caution';
    rank: number;
    mahaRole: ReturnType<typeof evaluatePlanetSensitiveRole>;
    antarRole: ReturnType<typeof evaluatePlanetSensitiveRole>;
    isSwaBhukti: boolean;
    hasDualLordship: boolean;
    fortunaAligned: boolean;
    badhakaHit: boolean;
  }> = [];

  const spanYears = cfg.milestoneAgeMax - cfg.milestoneAgeMin;
  const maxPositive = spanYears >= 35 ? 3 : 2;
  const minPositiveGap = 4;
  const minCautionGap = 2;

  for (const item of posSorted) {
    if (selected.length >= maxPositive) break;
    if (item.posScore <= 0) break;
    const tooClose = selected.some((s) => Math.abs(s.w.midAge - item.w.midAge) < minPositiveGap);
    if (tooClose) continue;
    selected.push({
      w: item.w,
      mode: item.posScore >= 6.5 && item.posScore > item.cautScore ? 'strong' : 'steady',
      rank: selected.length,
      mahaRole: item.mahaRole,
      antarRole: item.antarRole,
      isSwaBhukti: item.isSwaBhukti,
      hasDualLordship: item.hasDualLordship,
      fortunaAligned: item.fortunaAligned,
      badhakaHit: item.badhakaHit,
    });
  }

  const cautSorted = [...scored].sort((a, b) => b.cautScore - a.cautScore);
  const topCaution = cautSorted.find(
    (item) =>
      item.cautScore >= 5.5 &&
      item.cautScore > item.posScore &&
      selected.every((s) => Math.abs(s.w.midAge - item.w.midAge) >= minCautionGap),
  );
  if (
    topCaution &&
    (cfg.id === 'career' ||
      cfg.id === 'health' ||
      cfg.id === 'money' ||
      cfg.id === 'home' ||
      cfg.isWatchfulDomain)
  ) {
    selected.push({
      w: topCaution.w,
      mode: 'caution',
      rank: selected.length,
      mahaRole: topCaution.mahaRole,
      antarRole: topCaution.antarRole,
      isSwaBhukti: topCaution.isSwaBhukti,
      hasDualLordship: topCaution.hasDualLordship,
      fortunaAligned: topCaution.fortunaAligned,
      badhakaHit: topCaution.badhakaHit,
    });
  }

  selected.sort((a, b) => a.w.startAge - b.w.startAge);

  return selected.map((item, idx) => {
    const {
      w,
      mode,
      mahaRole,
      antarRole,
      isSwaBhukti,
      hasDualLordship,
      fortunaAligned,
      badhakaHit,
    } = item;
    const ageRangeLabel =
      w.startAge === w.endAge ? `Age ${w.startAge}` : `Ages ${w.startAge}–${w.endAge}`;
    const yearRangeLabel =
      w.startYear === w.endYear ? `${w.startYear}` : `${w.startYear}–${w.endYear}`;
    const stage = getStageForAge(w.midAge);

    // Pinpoint peak Pratyantardasha (level-3) sub-window inside this MD–AD window
    let peakSubWindowLabel: string | undefined;
    let peakPdLord: PlanetId | undefined;
    if (vimSystem) {
      const pds = computeSubPratyantardashas(vimSystem, w.mahaPeriod, w.antarPeriod);
      const targetHousesForPd = mode === 'caution' ? cfg.cautionHouses : cfg.supportiveHouses;
      let bestPd: DashaPeriod | null = null;
      let bestPdW = -1;
      for (const pd of pds) {
        const pdProf = profiles.get(pd.lord as PlanetId);
        const pw = pdProf ? computeWeightedHouseScore(pdProf, targetHousesForPd) : 0;
        if (pw > bestPdW) {
          bestPdW = pw;
          bestPd = pd;
        }
      }
      if (bestPd && bestPdW > 0) {
        peakPdLord = bestPd.lord as PlanetId;
        const sLbl = formatShortMonthYear(bestPd.startDateIso);
        const eLbl = formatShortMonthYear(bestPd.endDateIso);
        peakSubWindowLabel = sLbl === eLbl ? sLbl : `${sLbl}–${eLbl}`;
      }
    }

    const baseDesc = cfg.milestoneDescBuilder(mode, ageRangeLabel, yearRangeLabel);
    const sensitiveAdds: string[] = [];

    if (peakSubWindowLabel) {
      sensitiveAdds.push(
        `Within this span, the sharpest focal window lands around ${peakSubWindowLabel}.`,
      );
    }
    if (antarRole.isKharaLordLagna || antarRole.is64thLordMoon) {
      sensitiveAdds.push(
        `Because this window also activates a sensitive reset point (${antarRole.isKharaLordLagna ? '22nd Drekkana' : '64th Navamsha'}), pacing yourself, protecting rest, and checking details carefully will keep results steady.`,
      );
    } else if (antarRole.hasDharmicPivot) {
      sensitiveAdds.push(
        `This window aligns with your 73rd Navamsha turning point, adding timely guidance, meaningful shifts in direction, or fortunate support.`,
      );
    } else if (antarRole.taraInfo.dashaTaraNature === 'Auspicious') {
      sensitiveAdds.push(
        `A supportive ${antarRole.taraInfo.dashaTaraName} birth-star rhythm makes progress flow with fewer unnecessary hurdles.`,
      );
    } else if (antarRole.taraInfo.dashaTaraNature === 'Watchful') {
      sensitiveAdds.push(
        `Moving through a watchful ${antarRole.taraInfo.dashaTaraName} birth-star rhythm means patient preparation pays off far better than rushing.`,
      );
    }

    if (fortunaAligned && mode !== 'caution') {
      sensitiveAdds.push(
        'This season also lights up your natural good-fortune point, adding smoother timing and timely openings.',
      );
    }
    if (cfg.id === 'marriage' && hasPunarphoo) {
      sensitiveAdds.push(
        'Because your chart carries a thoughtful Saturn–Moon pacing pattern, taking time to know a partner deeply or revisiting plans before formalizing often produces stronger lasting commitment.',
      );
    }
    if (isSwaBhukti) {
      sensitiveAdds.push(
        'Because the main and shorter cycles share the same ruling planet here, finer sub-windows decide when results actually click.',
      );
    } else if (hasDualLordship) {
      sensitiveAdds.push(
        'With mixed themes in the broader cycle, the shorter sub-period steers whether these years feel expansive or reflective.',
      );
    }
    if (badhakaHit && mode === 'caution') {
      sensitiveAdds.push(
        'Extra patience, routine checkups, and clean backups keep temporary slowdowns easy to manage.',
      );
    }

    if (zsp) {
      if (w.antarLord === zsp.yogiAvayogi.yogiPlanet) {
        sensitiveAdds.push(
          `Your natural Yogi helper planet (${w.antarLord}) leads this sub-chapter, making supportive people and timely gains noticeably easier to attract.`,
        );
      } else if (w.antarLord === zsp.yogiAvayogi.avayogiPlanet) {
        sensitiveAdds.push(
          `Because your Avayogi friction planet (${w.antarLord}) runs this sub-chapter, building extra patience and schedule margin prevents small delays from snowballing.`,
        );
      }
      if (zsp.mrityuBhagaTargets.includes(w.antarLord)) {
        sensitiveAdds.push(
          `With ${w.antarLord} on a delicate degree (Mrityu Bhaga), double-check safety, health routines, and fine print during these years.`,
        );
      } else if (
        zsp.pushkaraBhagaTargets.includes(w.antarLord) ||
        zsp.pushkaraNavamshaTargets.includes(w.antarLord)
      ) {
        sensitiveAdds.push(
          `A nourishing Pushkara blessing on ${w.antarLord} adds quiet resilience and recovery power throughout this window.`,
        );
      }
      const antarDrek = zsp.specialDrekkanas.find((d) => d.target === w.antarLord);
      if (antarDrek) {
        sensitiveAdds.push(
          `Its ${antarDrek.categories.join(' & ')} Drekkana coloring adds a distinct flavor: ${antarDrek.plainEnglishNote.split(': ')[1] ?? antarDrek.summary}`,
        );
      }
    }

    const extraBasisBits = [
      `Tara: ${mahaRole.taraInfo.dashaTaraName}/${antarRole.taraInfo.dashaTaraName}`,
      ...(peakPdLord && peakSubWindowLabel ? [`PD: ${peakPdLord} (${peakSubWindowLabel})`] : []),
      ...(isSwaBhukti ? ['Swa-Bhukti'] : []),
      ...(hasDualLordship ? ['Dual-Lordship'] : []),
      ...(fortunaAligned ? ['Fortuna-linked'] : []),
      ...(cfg.id === 'marriage' && hasPunarphoo ? [`Punarphoo (${punarphooSeverity})`] : []),
      ...(badhakaHit ? ['Badhaka/Maraka cue'] : []),
      ...(antarRole.isKharaLordLagna || mahaRole.isKharaLordLagna ? ['22nd D-3'] : []),
      ...(antarRole.is64thLordMoon || mahaRole.is64thLordMoon ? ['64th D-9'] : []),
      ...(antarRole.hasDharmicPivot || mahaRole.hasDharmicPivot ? ['73rd D-9'] : []),
      ...(zsp && w.antarLord === zsp.yogiAvayogi.yogiPlanet ? ['Yogi'] : []),
      ...(zsp && w.antarLord === zsp.yogiAvayogi.avayogiPlanet ? ['Avayogi'] : []),
      ...(zsp && zsp.mrityuBhagaTargets.includes(w.antarLord) ? ['Mrityu Bhaga'] : []),
    ];

    return {
      id: `kp-ms-${cfg.id}-${idx}-${w.startYear}`,
      stageId: stage.id,
      stageLabel: stage.label,
      aspectId: cfg.id,
      aspectLabel: cfg.plainTitle,
      startAge: w.startAge,
      endAge: w.endAge,
      startYear: w.startYear,
      endYear: w.endYear,
      ageRangeLabel,
      yearRangeLabel,
      peakSubWindowLabel,
      peakPdLord,
      title: cfg.milestoneTitleBuilder(mode, idx),
      description: sensitiveAdds.length > 0 ? `${baseDesc} ${sensitiveAdds.join(' ')}` : baseDesc,
      guidance: cfg.milestoneGuidance,
      isCurrentWindow: w.isCurrentWindow,
      isPastWindow: w.isPastWindow,
      technicalBasis: `KP Dasha–Bhukti: ${w.mahaLord}–${w.antarLord} (${w.startDateIso.slice(0, 7)} to ${w.endDateIso.slice(0, 7)}) activating cusp ${cfg.primaryCusp} themes · ${extraBasisBits.join(' · ')}.`,
    };
  });
}

function withArticle(phrase: string): string {
  const trimmed = phrase.trim();
  const article = /^[aeiou]/i.test(trimmed) ? 'an' : 'a';
  return `${article} ${trimmed}`;
}

function capitalizeFirst(text: string): string {
  return text.length > 0 ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function buildAspectNarrative(
  cfg: KpAspectConfig,
  promise: CuspPromiseEvaluation,
  milestones: KpAgeMilestone[],
  hasPunarphoo: boolean,
): {
  headline: string;
  detailedParagraphs: string[];
  keyHighlights: string[];
  thingsToWatch: string[];
  practicalAdvice: string;
} {
  const signTrait = SIGN_PLAIN_TEMPERAMENT[promise.cuspSignIndex];
  const subStyle = PLANET_PLAIN_STYLE[promise.subLord];
  const starLord = promise.subLordProfile?.starLord ?? promise.subLord;
  const starStyle = PLANET_PLAIN_STYLE[starLord];
  const firstWindow = milestones[0];
  const secondWindow = milestones[1];

  const timingSentence = firstWindow
    ? secondWindow
      ? `In terms of life timing, your chart highlights standout milestone windows around ${firstWindow.ageRangeLabel} (${firstWindow.yearRangeLabel}) and again around ${secondWindow.ageRangeLabel} (${secondWindow.yearRangeLabel}).`
      : `In terms of life timing, a notable turning point in this area opens around ${firstWindow.ageRangeLabel} (${firstWindow.yearRangeLabel}).`
    : 'Progress in this area unfolds steadily over time rather than depending on a single brief date.';

  const promiseOpening =
    promise.tone === 'Strong Natural Promise'
      ? 'This area carries clear, natural backing in your chart—meaning opportunities tend to open smoothly when you take steady action.'
      : promise.tone === 'Steady Results with Effort'
        ? 'This area brings dependable, rewarding results as you put in consistent effort and learn from real-world experience.'
        : 'This area starts with a few extra tests or delays early on, yet those very lessons build lasting wisdom and stronger long-term outcomes.';

  let areaFlavor = `Your day-to-day approach here is ${signTrait.style}, and progress comes naturally through ${subStyle.energy}.`;
  let extraNuance = `Behind the scenes, you are guided by ${starStyle.energy}, which shapes the deeper outcomes you experience over time.`;

  const hSet = new Set(promise.subLordProfile?.combinedSignifiedHouses ?? []);

  if (cfg.id === 'career') {
    const favorsBusiness = hSet.has(7) && !hSet.has(6);
    const favorsJob = hSet.has(6) && !hSet.has(7);
    areaFlavor = favorsBusiness
      ? `Your work profile leans naturally toward independent ventures, consulting, partnerships, or roles where you have clear autonomy. Your working style is ${signTrait.style}.`
      : favorsJob
        ? `You tend to grow most reliably in structured careers, respected organizations, or specialized service roles where expertise earns steady promotion. Your working style is ${signTrait.style}.`
        : `You have the versatility to succeed both inside structured organizations and in independent work of your own—often building strong credentials first and expanding into greater independence later. Your style is ${signTrait.style}.`;
    extraNuance = `Professional recognition grows fastest when you lean on ${subStyle.strength} while letting ${starStyle.energy} steer your longer-term career choices.`;
  } else if (cfg.id === 'marriage') {
    const loveLean = hSet.has(5);
    areaFlavor = loveLean
      ? `There is a warm inclination toward personal choice, heartfelt attraction, or getting to know a partner deeply before making a lifelong commitment. In love, your nature is ${signTrait.style}.`
      : `You tend to value trust, family harmony, and practical compatibility when choosing a life partner—often appreciating steady commitment over fleeting drama. In relationships, your nature is ${signTrait.style}.`;
    extraNuance = hasPunarphoo
      ? `With a thoughtful Saturn–Moon pacing pattern active, partnerships often grow strongest after careful vetting, patience, or revisiting early plans. A fulfilling bond thrives when you bring ${subStyle.strength} into everyday home life.`
      : `A fulfilling partnership thrives when you bring ${subStyle.strength} into everyday home life and give room for ${starStyle.energy}.`;
  } else if (cfg.id === 'money') {
    const multipleStreams = hSet.has(11) && hSet.has(2);
    areaFlavor = multipleStreams
      ? `Your financial outlook favors building comfortable reserves and even developing more than one stream of income over time. With money, you tend to be ${signTrait.style}.`
      : `Your finances strengthen steadily through regular work, careful planning, and avoiding impulsive expenses. With money, you tend to be ${signTrait.style}.`;
    extraNuance = `Financial ease grows noticeably when you apply ${subStyle.strength} and stay mindful of ${starStyle.careNote}.`;
  } else if (cfg.id === 'foreign') {
    const strongForeign = hSet.has(12) && (hSet.has(9) || hSet.has(3));
    areaFlavor = strongForeign
      ? `Long-distance travel, studying or working abroad, or building connections across borders shows up as a genuine life theme for you. When exploring new places, you are ${signTrait.style}.`
      : `While meaningful trips and distant opportunities can certainly appear at key ages, your heart also appreciates familiar roots and strong ties close to home. When traveling, you are ${signTrait.style}.`;
    extraNuance = `Journeys and relocations prove most rewarding when they serve ${subStyle.energy} and broaden your perspective through ${starStyle.energy}.`;
  } else if (cfg.id === 'home') {
    areaFlavor = `Your ideal living space reflects a ${signTrait.voice} rhythm—a place that feels genuinely yours rather than merely built for show. In home and property matters, you are ${signTrait.style}.`;
    extraNuance = `Owning or upgrading a home goes smoothest when you rely on ${subStyle.strength} and take practical care with budgets, locations, and legal checks.`;
  } else if (cfg.id === 'education') {
    areaFlavor = `Your learning style is ${signTrait.style}, meaning knowledge sticks best when you connect concepts to real life rather than memorizing dry facts.`;
    extraNuance = `Academic progress and skill mastery blossom when you lean into ${subStyle.strength} and follow subjects tied to ${starStyle.energy}.`;
  } else if (cfg.id === 'children') {
    areaFlavor = `With children and younger family members, your natural way of caring is ${signTrait.style}. You care deeply about giving the next generation both warmth and practical life values.`;
    extraNuance = `Family joy deepens as you combine ${subStyle.strength} with patient encouragement during each stage of growing up.`;
  } else if (cfg.id === 'health') {
    areaFlavor = `Your everyday vitality follows a ${signTrait.voice} pattern—your body communicates clearly when your schedule is balanced versus when stress is piling up.`;
    extraNuance = `Long-term wellness benefits most from consistent everyday habits and remembering ${subStyle.careNote}. Remember that astrology offers lifestyle reflection, never medical advice—always consult qualified doctors for health decisions.`;
  } else if (cfg.id === 'later_life') {
    areaFlavor = `As life matures, your inner compass becomes increasingly ${signTrait.voice}, drawing comfort from real wisdom, sincere friendships, and living by clear values.`;
    extraNuance = `Mentors, meaningful travel, and quiet reflection tied to ${starStyle.energy} bring some of the richest satisfaction of your mature years.`;
  } else if (cfg.id === 'short-travel') {
    areaFlavor = `In everyday conversations, negotiations, and short trips, your style is ${signTrait.style}. Clear writing and steady follow-up bring out your best results.`;
    extraNuance = `Agreements and local ventures move smoothest when paired with ${subStyle.strength} and grounded planning around ${starStyle.energy}.`;
  } else if (cfg.id === 'litigation') {
    areaFlavor = `When handling disagreements, deadlines, or formal negotiations, your instinct is ${signTrait.style}. Measured facts and calm boundaries serve you far better than rushing.`;
    extraNuance = `Long-standing issues settle more fairly when you lean on ${subStyle.strength} and consult qualified advisors whenever paperwork feels complex.`;
  } else if (cfg.id === 'sudden-events') {
    areaFlavor = `When facing unexpected shifts or digging into complex topics, your temperament is ${signTrait.style}. You handle surprises best with quiet preparation and clear backup plans.`;
    extraNuance = `Research, shared assets, and major transitions reward steady patience grounded in ${subStyle.strength} and transparent agreements.`;
  } else if (cfg.id === 'losses') {
    areaFlavor = `Your pattern around rest, privacy, and winding down busy cycles is ${signTrait.style}. Intentional downtime keeps your mood steady and prevents unnecessary burnout.`;
    extraNuance = `Mindful budgeting, generous giving, and regular restorative breaks linked to ${subStyle.energy} turn quiet phases into deep inner renewal.`;
  }

  const paceSuffix =
    cfg.isFertilitySensitive && promise.signFertility === 'Fruitful'
      ? ' Natural growth here unfolds generously when nurtured.'
      : cfg.isFertilitySensitive && promise.signFertility === 'Barren / Slow Yield'
        ? ' Progress favors patience and steady cultivation over quick expectations.'
        : '';

  const headline = `${cfg.plainTitle.split(',')[0]} unfolds in ${withArticle(signTrait.voice)} way, shaped by ${subStyle.energy}.`;
  const p1 = `${promiseOpening} ${areaFlavor}${paceSuffix}`;
  const p2 = `${extraNuance} ${timingSentence}`;
  const p3 = `To bring out the happiest results in this part of life, focus on ${subStyle.strength}, while ${subStyle.careNote}. Steady, grounded choices always amplify your chart’s best timing windows.`;

  const keyHighlights = [
    `Natural inclination toward ${subStyle.energy}`,
    `Best results come from ${subStyle.strength}`,
    firstWindow
      ? `Key timing spotlight around ${firstWindow.ageRangeLabel} (${firstWindow.yearRangeLabel})`
      : 'Steady progress through patient, consistent steps',
  ];
  if (promise.cslPositionalStatus !== 'Tenanted') {
    keyHighlights.push('Direct, self-driven delivery gives clearer follow-through in this area');
  }
  if (promise.hasExchange) {
    keyHighlights.push('Mutual planetary cooperation strengthens opportunities here over time');
  }

  const thingsToWatch = [
    `Make a steady habit of ${subStyle.careNote}`,
    `During busy turning points, remember ${starStyle.careNote}`,
  ];
  if (promise.deliveryNotes.length > 0) {
    thingsToWatch.push(
      `Expect results to ripen best with ${promise.deliveryNotes.join(' and ')}`,
    );
  }
  if (promise.interlinkStatus === 'Self-Sabotage Loop') {
    thingsToWatch.push(
      'Pause before overcommitting here—clear priorities keep competing goals from cancelling each other out',
    );
  }

  return {
    headline,
    detailedParagraphs: [p1, p2, p3],
    keyHighlights,
    thingsToWatch,
    practicalAdvice: cfg.milestoneGuidance,
  };
}

/**
 * Generates a complete, plain-English General Predictions & Age-Milestone report
 * grounded deterministically in all 14 Krishnamurti Paddhati (KP) dimensions:
 * 4-Step Weighted Hierarchy, Tenant-Landlord & Node Agents, SSL confirmation,
 * 12-Cusp CIL & Positional Status, Fruitful/Barren sign nature, Star/Sign Exchanges,
 * Degree Aspects, Punarphoo Dosha, Badhaka/Maraka, Fortuna, PD peak timing,
 * Swa-Bhukti/Dual-Lordship tilts, Delivery Modifiers, 14 dedicated life areas,
 * and optional live Ruling Planets / 8-driver Star-Sub / Moon Go-Ahead checks.
 */
export function buildKpGeneralPredictionsReport(
  calc: CalculationResult,
  personName: string,
  birthDateIso: string,
  referenceDateIso = localTodayIso(),
  options?: KpMilestonesOptions,
): KpGeneralPredictionsReport {
  const kp = calc.phase3.kp;
  const vim = calc.phase2.multiDasha.vimshottari;
  const sp = resolveSensitivePointsFromCalc(calc);
  const birthYear = Number(birthDateIso.slice(0, 4)) || 1990;
  const windows = flattenAntardashaWindows(vim.mahadashas, birthDateIso, referenceDateIso);
  const currentWin = windows.find((w) => w.isCurrentWindow) ?? windows[0];

  // 1. Canonical KP 4-Step Hierarchy + Node Agent Links + Exchange Boosts
  const { profiles } = buildCanonicalKpPlanetMap(calc);
  const exchangeRes = applyKpExchangeBoosts(profiles, calc);
  const cilMatrix = computeKpCilAndPositionalStatus(calc, profiles);
  const punarphoo = evaluatePunarphooDosha(calc, profiles);
  const badhakaMaraka = evaluateBadhakaMaraka(calc);

  const ascCusp = getCusp(kp, 1);
  const moonKpRow = kp.planets.find((p) => p.id === 'Moon');
  const ascCsl = ascCusp.subLord;
  const moonSubLord = moonKpRow?.subLord ?? 'Moon';

  const activeLordIds: PlanetId[] = currentWin
    ? Array.from(new Set<PlanetId>([currentWin.mahaLord, currentWin.antarLord]))
    : [];

  const fortuna = computeKpFortuna({
    natalChart: calc,
    transitOverlays: options?.transitOverlays ?? [],
    activeLordIds,
  });
  const fortunaLordSet = new Set<PlanetId>([fortuna.signLord, fortuna.starLord, fortuna.subLord]);
  const marakaLordSet = new Set<PlanetId>(badhakaMaraka.marakaLords);

  // 2. Build all 14 Plain-English Life Chapters
  const chapters: KpLifeAspectChapter[] = KP_ASPECT_CONFIGS.map((cfg, idx) => {
    const promise = evaluateCuspPromiseAdvanced({
      kp,
      calc,
      cfg,
      profiles,
      ascCsl,
      moonSubLord,
      exchangePartners: exchangeRes.exchangePartners,
    });

    const milestones = pickMilestonesForAspect({
      calc,
      profiles,
      windows,
      cfg,
      sp,
      fortunaLords: fortunaLordSet,
      badhakaLord: badhakaMaraka.badhakaLord,
      marakaLords: marakaLordSet,
      hasPunarphoo: punarphoo.isPresent,
      punarphooSeverity: punarphoo.severity,
    });

    const narrative = buildAspectNarrative(cfg, promise, milestones, punarphoo.isPresent);
    const subRole = evaluatePlanetSensitiveRole(promise.subLord, sp);

    const zsp = sp.zodiacSpecialPoints;
    const keyHighlights = [...narrative.keyHighlights];
    const thingsToWatch = [...narrative.thingsToWatch];

    if (subRole.hasDharmicPivot) {
      keyHighlights.push(
        `Connected to your 73rd Navamsha turning point—meaning mentors, clear values, or timely breaks often open doors here`,
      );
    } else if (subRole.taraInfo.dashaTaraNature === 'Auspicious') {
      keyHighlights.push(
        `Backed by a supportive ${subRole.taraInfo.dashaTaraName} birth-star rhythm during its active timing periods`,
      );
    }
    if (fortunaLordSet.has(promise.subLord)) {
      keyHighlights.push(
        'Connected to your natural good-fortune point, adding smoother openings when you act steadily',
      );
    }
    if (zsp) {
      if (promise.subLord === zsp.yogiAvayogi.yogiPlanet) {
        keyHighlights.push(
          `Guided by your Yogi helper planet (${promise.subLord}), which eases practical growth and attracts timely support`,
        );
      }
      if (
        zsp.pushkaraBhagaTargets.includes(promise.subLord) ||
        zsp.pushkaraNavamshaTargets.includes(promise.subLord) ||
        zsp.vargottamaTargets.includes(promise.subLord)
      ) {
        keyHighlights.push(
          `This area’s ruling planet (${promise.subLord}) holds a protective Pushkara/Vargottama degree, stabilizing long-term outcomes`,
        );
      }
      if (promise.subLord === zsp.yogiAvayogi.avayogiPlanet) {
        thingsToWatch.push(
          `Because your Avayogi friction planet (${promise.subLord}) governs this domain, allow extra lead time and patience before expecting final approvals`,
        );
      }
      if (
        zsp.mrityuBhagaTargets.includes(promise.subLord) ||
        zsp.gandantaTargets.includes(promise.subLord)
      ) {
        thingsToWatch.push(
          `Because ${promise.subLord} sits on a sensitive zodiacal degree (Mrityu Bhaga/Gandanta), avoid shortcuts and double-check details whenever big choices arise here`,
        );
      }
    }
    if (subRole.isKharaLordLagna || subRole.is64thLordMoon) {
      thingsToWatch.push(
        `Because this life area links to a sensitive turning point (${subRole.isKharaLordLagna ? '22nd Drekkana' : '64th Navamsha'}), steady pacing and careful checks protect your progress`,
      );
    }
    if (cfg.id === 'marriage' && punarphoo.isPresent) {
      thingsToWatch.push(
        'Give relationships room to mature naturally—thoughtful vetting and calm communication strengthen long-term bonds',
      );
    }

    const starLord = promise.subLordProfile?.starLord ?? promise.subLord;
    const weightedHouses =
      promise.subLordProfile?.combinedSignifiedHouses.join(', ') ?? '—';
    const extraTech = [
      `SSL ${promise.subSubLord} (${promise.sslVerdict})`,
      `CIL: ${promise.interlinkStatus}`,
      `PS: ${promise.cslPositionalStatus}`,
      `Sign: ${promise.signFertility} / ${promise.signModality}`,
      `Aspects: ${promise.aspectSummaryNote}`,
      ...(promise.hasExchange ? ['Exchange partner boosted'] : []),
      ...(cfg.id === 'marriage' && punarphoo.isPresent ? [`Punarphoo: ${punarphoo.severity}`] : []),
    ];
    const technicalBasis = `KP Cusp ${cfg.primaryCusp} (${promise.cuspSignName}) Sub-Lord is ${promise.subLord} (Star Lord: ${starLord}; ${subRole.tags.join(', ')}), signifying houses ${weightedHouses} · ${extraTech.join(' · ')}.`;

    return {
      id: cfg.id,
      chapterNumber: idx + 1,
      plainTitle: cfg.plainTitle,
      shortScope: cfg.shortScope,
      promiseTone: promise.tone,
      sslVerdict: promise.sslVerdict,
      interlinkStatus: promise.interlinkStatus,
      cslPositionalStatus: promise.cslPositionalStatus,
      signFertility: promise.signFertility,
      aspectHitCount: promise.aspectHitCount,
      headline: narrative.headline,
      detailedParagraphs: narrative.detailedParagraphs,
      keyHighlights,
      thingsToWatch,
      practicalAdvice: narrative.practicalAdvice,
      milestoneWindows: milestones,
      technicalBasis,
    };
  });

  // Collect all chronological milestones, deduplicate consecutive identical dasha boilerplate, and group by 5 life stages
  const rawMilestones = chapters
    .flatMap((ch) => ch.milestoneWindows)
    .sort((a, b) => a.startAge - b.startAge || a.endAge - b.endAge);

  const dashaKeyFor = (m: KpAgeMilestone): string => {
    const match = m.technicalBasis.match(/KP Dasha–Bhukti: ([^()]+)/);
    return match ? `${match[1].trim()}|${m.startYear}-${m.endYear}` : `${m.startYear}-${m.endYear}`;
  };
  const sharedDashaSeen = new Set<string>();
  const allMilestones = rawMilestones.map((m) => {
    const key = dashaKeyFor(m);
    if (!sharedDashaSeen.has(key)) {
      sharedDashaSeen.add(key);
      return m;
    }
    const splitMarker = /(?=(?:Because this window also activates|This window aligns with your 73rd|A supportive .+ birth-star rhythm|Moving through a watchful .+ birth-star rhythm))/;
    const parts = m.description.split(splitMarker);
    if (parts.length < 2) return m;
    return {
      ...m,
      description: `${parts[0].trim()} Shares the same underlying timing rhythm and sensitive-point cues noted earlier in this period.`,
    };
  });

  const lifeStages = LIFE_STAGE_META.map((stage) => ({
    id: stage.id,
    label: stage.label,
    ageSpan: stage.ageSpan,
    milestones: allMilestones.filter((m) => m.stageId === stage.id),
  }));

  // 3. Optional Live Timing Check (RP + 8-driver Star-Sub locks + Moon Go-Ahead) on Current Life Season
  let liveTimingCheck: KpLiveTimingCheck | undefined;
  if (currentWin && (options?.rulingPlanets || (options?.transitOverlays && options.transitOverlays.length > 0))) {
    const activeSet = new Set<PlanetId>(activeLordIds);
    const rpFiltered = (options.rulingPlanets?.filteredRulingPlanets ??
      options.rulingPlanets?.rankedRulingPlanets ??
      []).map((r) => r.planet);
    const rpMatchedLords = Array.from(new Set(rpFiltered.filter((p) => activeSet.has(p))));
    const rpSummary = options.rulingPlanets
      ? rpMatchedLords.length > 0
        ? `Ruling Planets agree with your current cycle (${rpMatchedLords.join(', ')}).`
        : `Active Ruling Planets today: ${rpFiltered.slice(0, 4).join(', ') || '—'}.`
      : 'Ruling Planets check ready once live timing loads.';

    const starSubLockDrivers: PlanetId[] = [];
    const moonOverlay = options.transitOverlays?.find((t) => t.id === 'Moon');
    const drivers = (options.transitOverlays ?? []).filter((t) => t.id !== 'Moon');

    // Derive active houses dynamically from the current MD–AD lords' weighted house emphasis
    const curMahaProf = profiles.get(currentWin.mahaLord);
    const curAntarProf = profiles.get(currentWin.antarLord);
    const houseRankings: Array<{ house: number; weight: number }> = [];
    for (let h = 1; h <= 12; h++) {
      const mW = curMahaProf ? computeWeightedHouseScore(curMahaProf, [h]) : 0;
      const aW = curAntarProf ? computeWeightedHouseScore(curAntarProf, [h]) : 0;
      const combined = mW * 0.48 + aW * 0.52;
      if (combined > 0) houseRankings.push({ house: h, weight: combined });
    }
    houseRankings.sort((a, b) => b.weight - a.weight);
    const strongActiveHouses = houseRankings
      .filter((r) => r.weight >= 1.5)
      .slice(0, 3)
      .map((r) => r.house);
    const targetActiveHouses =
      strongActiveHouses.length > 0
        ? strongActiveHouses
        : houseRankings.length > 0
          ? houseRankings.slice(0, 3).map((r) => r.house)
          : [1, 10, 11];

    const currentSigs = new Set<PlanetId>(activeLordIds);
    for (const [pid, prof] of profiles.entries()) {
      if (computeWeightedHouseScore(prof, targetActiveHouses) >= 4.0) {
        currentSigs.add(pid);
      }
    }
    for (const tr of drivers) {
      const lords = resolveKpLords(tr.longitude);
      if (currentSigs.has(lords.starLord) && currentSigs.has(lords.subLord)) {
        starSubLockDrivers.push(tr.id);
      }
    }
    const starSubSummary =
      drivers.length > 0
        ? starSubLockDrivers.length > 0
          ? `${starSubLockDrivers.join(', ')} align closely with your active season (H${targetActiveHouses.join(', H')}) right now.`
          : `No exact multi-level transit locks on your active season (H${targetActiveHouses.join(', H')}) today—steady everyday pacing applies.`
        : 'Live transit check pending.';

    const activeEval = scoreWindowWeighted({
      profiles,
      mahaLord: currentWin.mahaLord,
      antarLord: currentWin.antarLord,
      targetHouses: targetActiveHouses,
      fortunaLords: fortunaLordSet,
    });
    const curMahaRoleForScore = evaluatePlanetSensitiveRole(currentWin.mahaLord, sp);
    const curAntarRoleForScore = evaluatePlanetSensitiveRole(currentWin.antarLord, sp);
    const taraDelta =
      (curAntarRoleForScore.taraInfo.dashaTaraNature === 'Auspicious'
        ? 10
        : curAntarRoleForScore.taraInfo.dashaTaraNature === 'Watchful'
          ? -8
          : 0) +
      (curMahaRoleForScore.taraInfo.dashaTaraNature === 'Auspicious'
        ? 6
        : curMahaRoleForScore.taraInfo.dashaTaraNature === 'Watchful'
          ? -4
          : 0);
    const dynamicDashaScore = Math.max(
      10,
      Math.min(100, Math.round(activeEval.score * 9 + taraDelta)),
    );

    const moonWin = moonOverlay
      ? evaluateMoonGoAheadWindow({
          transitDate: referenceDateIso,
          transitTime: options.transitTime ?? '12:00:00',
          moonLon: moonOverlay.longitude,
          moonSpeedLon: options.transitMoonSpeedLon ?? moonOverlay.speedLongitude ?? 13.176,
          activeLordIds,
          groupSignificators: currentSigs,
          dashaScore: dynamicDashaScore,
        })
      : null;

    liveTimingCheck = {
      rpMatchedLords,
      rpSummary,
      starSubLockDrivers,
      starSubSummary,
      moonGoAheadStatus: moonWin?.status ?? 'Awaiting Live Sky',
      moonGoAheadDetail: moonWin?.nextWindowLabel ?? 'Checking Moon rhythm',
    };
  }

  // Active current phase plain-English summary enriched with Tara Chakra & all sensitive points
  const zsp = sp.zodiacSpecialPoints;
  const currentMahaStyle = currentWin ? PLANET_PLAIN_STYLE[currentWin.mahaLord] : null;
  const currentAntarStyle = currentWin ? PLANET_PLAIN_STYLE[currentWin.antarLord] : null;
  const currentMahaRole = currentWin ? evaluatePlanetSensitiveRole(currentWin.mahaLord, sp) : null;
  const currentAntarRole = currentWin ? evaluatePlanetSensitiveRole(currentWin.antarLord, sp) : null;

  let currentChapterNote =
    currentWin && currentMahaStyle && currentAntarStyle
      ? `Right now (Ages ${currentWin.startAge}–${currentWin.endAge}, ${currentWin.startYear}–${currentWin.endYear}), your broader life season emphasizes ${currentMahaStyle.energy}, while this shorter sub-chapter puts everyday focus on ${currentAntarStyle.energy}. You get the most from this period by ${currentAntarStyle.strength}, while ${currentMahaStyle.careNote}.`
      : 'Your current life chapter rewards patient planning, steady focus, and caring for everyday priorities.';

  if (currentAntarRole && currentMahaRole && currentWin) {
    const taraSentence =
      currentAntarRole.taraInfo.dashaTaraNature === 'Auspicious'
        ? `Your Tara Chakra rhythm (${currentAntarRole.taraInfo.dashaTaraName} Tara) adds smooth backing right now.`
        : currentAntarRole.taraInfo.dashaTaraNature === 'Watchful'
          ? `Your Tara Chakra places this sub-period in ${currentAntarRole.taraInfo.dashaTaraName} Tara—so patient pacing, clear agreements, and good rest serve you best.`
          : `Your Tara Chakra places this sub-period in ${currentAntarRole.taraInfo.dashaTaraName} Tara, making personal health and grounded decisions especially rewarding.`;
    const pivotNotes: string[] = [];
    if (
      currentAntarRole.isKharaLordLagna ||
      currentMahaRole.isKharaLordLagna ||
      currentAntarRole.is64thLordMoon ||
      currentMahaRole.is64thLordMoon
    ) {
      pivotNotes.push(
        'A sensitive reset point (22nd Drekkana / 64th Navamsha) is active, encouraging calm self-care and avoiding rushed risks.',
      );
    }
    if (currentAntarRole.hasDharmicPivot || currentMahaRole.hasDharmicPivot) {
      pivotNotes.push(
        'Your 73rd Navamsha fortune pivot is also awake, supporting helpful mentors and meaningful shifts in direction.',
      );
    }
    if (currentWin.mahaLord === currentWin.antarLord) {
      pivotNotes.push(
        'Both your main and shorter cycles share the same ruling planet right now, making smaller seasonal shifts more decisive.',
      );
    }
    if (zsp) {
      if (
        currentWin.antarLord === zsp.yogiAvayogi.yogiPlanet ||
        currentWin.mahaLord === zsp.yogiAvayogi.yogiPlanet
      ) {
        pivotNotes.push(
          `Your Yogi helper planet (${zsp.yogiAvayogi.yogiPlanet}) is active now, smoothing practical progress and timely backing.`,
        );
      } else if (
        currentWin.antarLord === zsp.yogiAvayogi.avayogiPlanet ||
        currentWin.mahaLord === zsp.yogiAvayogi.avayogiPlanet
      ) {
        pivotNotes.push(
          `Your Avayogi speed-bump planet (${zsp.yogiAvayogi.avayogiPlanet}) is active now—expect minor delays and keep clean backup plans.`,
        );
      }
      if (
        zsp.mrityuBhagaTargets.includes(currentWin.antarLord) ||
        zsp.gandantaTargets.includes(currentWin.antarLord)
      ) {
        pivotNotes.push(
          `Because ${currentWin.antarLord} sits on a sensitive degree (Mrityu Bhaga/Gandanta), steady health habits and careful verification protect you best.`,
        );
      }
    }
    currentChapterNote = `${currentChapterNote} ${taraSentence}${pivotNotes.length > 0 ? ` ${pivotNotes.join(' ')}` : ''}`;
  }

  const c1Trait = SIGN_PLAIN_TEMPERAMENT[ascCusp.signIndex];
  const careerCh = chapters.find((c) => c.id === 'career')!;
  const moneyCh = chapters.find((c) => c.id === 'money')!;
  const marriageCh = chapters.find((c) => c.id === 'marriage')!;
  const strongAreas = chapters
    .filter((c) => c.promiseTone === 'Strong Natural Promise')
    .slice(0, 3)
    .map((c) => c.plainTitle.split(',')[0].toLowerCase());

  const overviewHeadline = `${capitalizeFirst(withArticle(c1Trait.voice))} life story with clear turning points mapped across 14 everyday life areas from youth through mature years.`;

  const overviewParagraphs = [
    `Krishnamurti Paddhati (KP) astrology focuses on two very practical questions: what each area of life genuinely promises, and at which ages those milestones are most likely to unfold. Overall, your personal style is ${c1Trait.style}.`,
    `${
      strongAreas.length > 0
        ? `Your chart shows especially clear natural support in ${strongAreas.join(', ')}. `
        : 'Across the main pillars of life, your chart rewards patient effort, practical planning, and steady follow-through. '
    }${careerCh.milestoneWindows[0] ? `Noticeable career momentum gathers around ${careerCh.milestoneWindows[0].ageRangeLabel} (${careerCh.milestoneWindows[0].yearRangeLabel}), ` : ''}${
      marriageCh.milestoneWindows[0]
        ? `while partnership timing shines warmly around ${marriageCh.milestoneWindows[0].ageRangeLabel} (${marriageCh.milestoneWindows[0].yearRangeLabel}).`
        : 'while personal relationships deepen steadily through mutual trust.'
    }`,
    `Every milestone window below now integrates weighted 4-step house rankings, direct-delivery checks, mutual planetary exchanges, fine sub-period focus windows, degree aspects, Saturn–Moon relationship pacing, natural good-fortune timing, Tara Chakra, sensitive Navamshas, and fixed blessing/watchout degrees so each chapter stays grounded and actionable.`,
  ];

  const summaryHighlights = [
    {
      label: 'Personal Approach',
      value: `${c1Trait.voice.charAt(0).toUpperCase() + c1Trait.voice.slice(1)}`,
    },
    {
      label: 'Career Outlook',
      value: careerCh.milestoneWindows[0]
        ? `${careerCh.promiseTone} · Key window ${careerCh.milestoneWindows[0].ageRangeLabel}`
        : careerCh.promiseTone,
    },
    {
      label: 'Financial Outlook',
      value: moneyCh.milestoneWindows[0]
        ? `${moneyCh.promiseTone} · Upswing ${moneyCh.milestoneWindows[0].ageRangeLabel}`
        : moneyCh.promiseTone,
    },
    {
      label: 'Love & Marriage',
      value: marriageCh.milestoneWindows[0]
        ? `${marriageCh.promiseTone} · Window ${marriageCh.milestoneWindows[0].ageRangeLabel}`
        : marriageCh.promiseTone,
    },
  ];

  const supportiveLords = sp.taraRows
    .filter((r) => r.nature === 'Auspicious')
    .map((r) => `${r.vimshottariLord} (${r.name})`)
    .slice(0, 3);

  const specialNakHighlight = zsp
    ? zsp.specialNakshatras
        .map((n) => {
          const ord =
            n.countFromMoon === 22 ? '22nd' : `${n.countFromMoon}th`;
          return `${ord} ${n.nakshatraName}`;
        })
        .join(' · ')
    : '';
  const specialNakCount = zsp?.specialNakshatras.length ?? 0;
  const blessedBodies = zsp
    ? Array.from(
        new Set([
          ...zsp.pushkaraBhagaTargets,
          ...zsp.pushkaraNavamshaTargets,
          ...zsp.vargottamaTargets,
        ]),
      )
    : [];
  const carefulBodies = zsp
    ? Array.from(new Set([...zsp.mrityuBhagaTargets, ...zsp.gandantaTargets]))
    : [];
  const exchangeSummaries = [
    ...exchangeRes.starExchanges.map((e) => e.summary),
    ...exchangeRes.signExchanges.map((e) => e.summary),
  ];

  const sensitiveTimingLens = [
    {
      label: 'Best-Flowing Tara Periods',
      highlight: supportiveLords.join(' · '),
      guidance: `Milestones falling under ${supportiveLords.join(', ')} move with extra natural support from your birth star (${sp.janmaNakshatraName}).`,
    },
    {
      label: '22nd D-3 · 64th, 88th & 108th Care',
      highlight: `${sp.drekkana22FromLagna.primaryLord} (22nd) · ${sp.navamsha64FromMoon.primaryLord} (64th) · ${sp.navamsha88FromMoon.zodiacSignName} (88th)`,
      guidance: `When timing periods or slow transits touch these stress and closure zones, steady sleep, careful paperwork, and unhurried choices protect your peace.`,
    },
    {
      label: '55th Partnership & 73rd Fortune Pivots',
      highlight: `55th ${sp.navamsha55FromLagna.zodiacSignName} · 73rd ${sp.navamsha73FromLagna.zodiacSignName}`,
      guidance: `The 55th Navamsha spotlights marriage, contracts, and public visibility, while the 73rd opens breakthrough fortune, mentors, and purposeful upgrades.`,
    },
    {
      label: 'Fortuna, Punarphoo & Obstacle Cues',
      highlight: `Fortuna H${fortuna.kpHouse} (${fortuna.signName}) · Punarphoo ${punarphoo.severity}`,
      guidance: `Your Part of Fortune highlights natural ease in house ${fortuna.kpHouse} (${fortuna.starLord}/${fortuna.subLord}). ${punarphoo.isPresent ? `Saturn–Moon pacing suggests thoughtful vetting in commitments.` : `No classic Saturn–Moon delay pattern appears.`} Badhaka H${badhakaMaraka.badhakaHouse} (${badhakaMaraka.badhakaLord}) is treated strictly as a constructive pacing cue.`,
    },
    {
      label: '12-House Interlinks & Exchanges',
      highlight: `${cilMatrix.positionalStatuses.filter((p) => p.status !== 'Tenanted').length}/9 Direct PS · ${exchangeSummaries.length} Exchange${exchangeSummaries.length === 1 ? '' : 's'}`,
      guidance:
        exchangeSummaries.length > 0
          ? exchangeSummaries[0]
          : 'No mutual star or sign exchanges detected; 4-step house rankings carry direct priority across all 14 areas.',
    },
    ...(zsp
      ? [
          {
            label: 'Fixed Zodiacal Blessings & Watchouts',
            highlight:
              blessedBodies.length > 0
                ? `Blessed: ${blessedBodies.slice(0, 4).join(', ')}${carefulBodies.length > 0 ? ` · Care: ${carefulBodies.slice(0, 3).join(', ')}` : ''}`
                : carefulBodies.length > 0
                  ? `Extra care: ${carefulBodies.join(', ')}`
                  : 'Evenly balanced degrees',
            guidance:
              blessedBodies.length > 0
                ? `Pushkara & Vargottama planets (${blessedBodies.join(', ')}) add lasting resilience during their ages.${carefulBodies.length > 0 ? ` Meanwhile, Mrityu Bhaga/Gandanta on ${carefulBodies.join(', ')} calls for steady safety and patience.` : ''}`
                : `No heavy fixed-degree extremes sit on your planets, so steady effort and clear pacing remain your cleanest compass.`,
          },
          {
            label: `Special Lunar Star Switches (${specialNakCount} Counted Stars)`,
            highlight: specialNakHighlight || '—',
            guidance: `Slow planets set the overarching theme across all ${specialNakCount} counted lunar stars from your birth star (Karma, Sanghatika, Samudayika, Vainashika, Manasa, and Abhisheka), while fast planets trigger exact dates—multiplied by your active period lord and filtered by 4+ Ashtakavarga strength.`,
          },
          {
            label: 'Bhrigu Bindu & Yogi / Avayogi Flow',
            highlight: `BB H${zsp.bhriguBindu.houseFromLagna} (${zsp.bhriguBindu.signName}) · Yogi ${zsp.yogiAvayogi.yogiPlanet} / Avayogi ${zsp.yogiAvayogi.avayogiPlanet}`,
            guidance: `Slow planets crossing ${zsp.bhriguBindu.signName} ${zsp.bhriguBindu.degreeFormatted} spark landmark shifts in ${zsp.bhriguBindu.houseThemePlain}. ${zsp.yogiAvayogi.yogiPlanet} smooths gains, while ${zsp.yogiAvayogi.avayogiPlanet} brings manageable speed bumps.`,
          },
        ]
      : []),
  ];

  return {
    personName,
    birthYear,
    isKpAyanamsa: kp.isKpAyanamsa,
    ayanamsaName: kp.ayanamsaName,
    kpAyanamsaVariant: options?.kpAyanamsaVariant,
    kpAyanamsaLabel: options?.kpAyanamsaLabel,
    kpRulesSummary:
      '4-Step Weighted Hierarchy · Node Agents · SSL · 12-Cusp CIL & PS · Fruitful/Barren Signs · Star/Sign Exchanges · Degree Aspects · Punarphoo · Badhaka/Maraka · Fortuna · PD Peak Windows · Swa-Bhukti/Dual · Delivery Modifiers',
    kpCilSummary: cilMatrix.summary,
    punarphooSummary: punarphoo.summary,
    badhakaMarakaSummary: badhakaMaraka.summary,
    fortunaSummary: fortuna.summary,
    exchangeSummaries,
    liveTimingCheck,
    overviewHeadline,
    overviewParagraphs,
    currentChapterNote,
    summaryHighlights,
    sensitiveTimingLens,
    lifeStages,
    allMilestones,
    chapters,
  };
}
