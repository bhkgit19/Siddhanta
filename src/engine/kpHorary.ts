import type {
  KpResult,
  KpRulingPlanetsResult,
  NodeMode,
  PlanetId,
  VimshottariResult,
} from '../shared/types.ts';
import { SIGNS, formatDms, normalizeDegrees } from './parashari.ts';
import { findPlacidusHouse, resolveKpLords } from './kp.ts';

const TARA_GRAHAS_SET = new Set<PlanetId>(['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);

/**
 * In strict KP Horary, only the 5 Tara Grahas (Mars, Mercury, Jupiter, Venus, Saturn)
 * trigger the classical retrograde-delay rule. Rahu and Ketu are always retrograde by
 * nature and never trigger retrograde denial/delay on their own.
 */
export function isClassicalRetrogradeDelayPlanet(id: PlanetId, isRetrograde: boolean): boolean {
  return TARA_GRAHAS_SET.has(id) && isRetrograde;
}

// ============================================================================
// KP HORARY PRASHNA (KP Reader VI — Prof. K.S. Krishnamurti)
// Pure deterministic TypeScript module — zero Node/LLM dependencies.
// ============================================================================

export type KpHoraryRangeId = '1-249' | '1-108' | '1-2193' | '1-27' | '1-12' | 'live';

export type KpHoraryDomainId =
  | 'job_career'
  | 'marriage_relationship'
  | 'business_partnership'
  | 'wealth_finance'
  | 'loan_recovery'
  | 'property_vehicle'
  | 'education_exam'
  | 'foreign_travel_occasional'
  | 'foreign_work_employment'
  | 'foreign_permanent_settlement'
  | 'children_pregnancy'
  | 'health_recovery'
  | 'litigation_dispute'
  | 'divorce_separation'
  | 'love_romance'
  | 'theft_missing_items'
  | 'speculation_trading'
  | 'inheritance_windfalls'
  | 'surgery_hospitalization'
  | 'siblings_contracts'
  | 'higher_studies_research'
  | 'government_tenders'
  | 'spirituality_moksha'
  | 'reputation_fame'
  | 'confinement_bail'
  | 'job_change_exit'
  | 'loan_sanction'
  | 'tax_audit_compliance'
  | 'cyber_account_recovery'
  | 'pregnancy_delivery'
  | 'parents_elder_care'
  | 'secret_enemies_sabotage'
  | 'auctions_liquidation'
  | 'pilgrimage_vows'
  | 'elections_appointments'
  | 'adoption_step_parenting'
  | 'twins_multiples'
  | 'appeals_reinstatement'
  | 'family_partition'
  | 'hidden_assets_treasure'
  | 'longevity_critical_care'
  | 'filing_signing_timing'
  | 'foreign_higher_studies'
  | 'lottery_sudden_gain'
  | 'general_wish';

export interface KpHoraryRangeSpec {
  id: KpHoraryRangeId;
  label: string;
  shortLabel: string;
  min: number;
  max: number;
  description: string;
}

export const KP_HORARY_RANGES: KpHoraryRangeSpec[] = [
  {
    id: '1-249',
    label: '1–249 · Standard KP Sub-Lord',
    shortLabel: '1–249',
    min: 1,
    max: 249,
    description: 'Classic KP Reader VI table splitting the zodiac into 249 Sub divisions across sign boundaries.',
  },
  {
    id: '1-108',
    label: '1–108 · Navamsha Horary',
    shortLabel: '1–108',
    min: 1,
    max: 108,
    description: '108 equal Navamsha divisions of 3°20′ each (popular in South Indian KP practice).',
  },
  {
    id: '1-2193',
    label: '1–2193 · Precision Sub-Sub',
    shortLabel: '1–2193',
    min: 1,
    max: 2193,
    description: 'Fine-grained KP Sub-Sub-Lord (Pratyantar) division across all 12 signs for pinpoint timing.',
  },
  {
    id: '1-27',
    label: '1–27 · Nakshatra Horary',
    shortLabel: '1–27',
    min: 1,
    max: 27,
    description: '27 equal lunar Nakshatra divisions of 13°20′ each.',
  },
  {
    id: '1-12',
    label: '1–12 · Rashi Horary',
    shortLabel: '1–12',
    min: 1,
    max: 12,
    description: '12 equal Zodiac Sign (Rashi) divisions of 30° each.',
  },
  {
    id: 'live',
    label: 'Live Moment (No Number)',
    shortLabel: 'Live',
    min: 0,
    max: 0,
    description: 'Casts the exact Placidus Lagna rising at the query moment and location.',
  },
];

export interface KpHoraryTableEntry {
  number: number;
  startLon: number;
  endLon: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  endDegreeFormatted: string;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
}

export interface KpHoraryDomainSpec {
  id: KpHoraryDomainId;
  label: string;
  primaryCusp: number; // 1..12
  secondaryCusp?: number; // optional cross-check cusp (1..12)
  favorableHouses: number[];
  negativeHouses: number[];
  contestedSupportHouses?: number[];
  dashaFocusHouses?: number[];
  karaka: PlanetId;
  keywords: string[];
  negativePhrases: string[];
  favorableLabel: string;
  negativeLabel: string;
}

export const KP_HORARY_DOMAINS: KpHoraryDomainSpec[] = [
  {
    id: 'job_career',
    label: 'Job, Career & Promotion',
    primaryCusp: 10,
    favorableHouses: [2, 6, 10, 11],
    negativeHouses: [5, 8, 9, 12],
    karaka: 'Saturn',
    keywords: [
      'job', 'career', 'workplace', 'my work', 'promotion', 'interview', 'offer', 'salary',
      'hike', 'raise', 'office', 'boss', 'employment', 'hired',
      'transfer', 'role', 'company', 'internship', 'placement', 'appraisal',
    ],
    negativePhrases: ['fired', 'laid off', 'lose my job', 'lose job', 'terminated', 'suspended'],
    favorableLabel: 'Service, authority, income & fulfillment (2, 6, 10, 11)',
    negativeLabel: 'Loss of position, exit or setback (5, 8, 9, 12)',
  },
  {
    id: 'marriage_relationship',
    label: 'Marriage & Relationships',
    primaryCusp: 7,
    favorableHouses: [2, 7, 11],
    negativeHouses: [1, 6, 10],
    karaka: 'Venus',
    keywords: [
      'marriage', 'marry', 'married', 'wedding', 'spouse', 'wife', 'husband',
      'partner', 'relationship', 'engaged', 'engagement', 'fiance', 'soulmate', 'reconcile', 'breakup',
    ],
    negativePhrases: ['divorce', 'separate', 'separation', 'breakup', 'break up', 'end marriage'],
    favorableLabel: 'Family addition, union & fulfillment (2, 7, 11)',
    negativeLabel: 'Separation, disagreement or denial of union (1, 6, 10)',
  },
  {
    id: 'business_partnership',
    label: 'Business & Partnerships',
    primaryCusp: 7,
    favorableHouses: [2, 7, 10, 11],
    negativeHouses: [5, 6, 8, 12],
    karaka: 'Mercury',
    keywords: [
      'business', 'startup', 'company', 'venture', 'client', 'deal',
      'launch', 'shop', 'store', 'trade', 'sales', 'profit', 'partnership', 'franchise',
    ],
    negativePhrases: ['shut down', 'bankrupt', 'fail', 'loss in business'],
    favorableLabel: 'Gains, deals, status & profit (2, 7, 10, 11)',
    negativeLabel: 'Competition, obstacles or capital drain (5, 6, 8, 12)',
  },
  {
    id: 'wealth_finance',
    label: 'Wealth, Income & Investments',
    primaryCusp: 2,
    favorableHouses: [2, 6, 10, 11],
    negativeHouses: [5, 8, 12],
    karaka: 'Jupiter',
    keywords: [
      'money', 'wealth', 'finance', 'financial', 'income', 'rich', 'savings',
      'profit', 'gain', 'invest', 'investment', 'bonus', 'fund',
      'win money', 'prosperity', 'afford',
    ],
    negativePhrases: ['lose money', 'loss', 'insolvent', 'debt trap'],
    favorableLabel: 'Accumulation, inflow & realized gains (2, 6, 10, 11)',
    negativeLabel: 'Unexpected expense or locked capital (5, 8, 12)',
  },
  {
    id: 'loan_recovery',
    label: 'Loans, Debt & Money Recovery',
    primaryCusp: 6,
    favorableHouses: [2, 6, 11],
    negativeHouses: [5, 8, 12],
    karaka: 'Jupiter',
    keywords: [
      'debt', 'borrow', 'credit', 'repay', 'debt recovery',
      'money back', 'owed', 'dues', 'arrears', 'loan recovery', 'repayment',
    ],
    negativePhrases: ['default', 'rejected'],
    favorableLabel: 'Sanction, recovery & net gain (2, 6, 11)',
    negativeLabel: 'Delay, write-off or outflow (5, 8, 12)',
  },
  {
    id: 'property_vehicle',
    label: 'Property, House & Vehicle',
    primaryCusp: 4,
    favorableHouses: [4, 11, 12],
    negativeHouses: [3, 5, 10],
    karaka: 'Mars',
    keywords: [
      'house', 'home', 'flat', 'apartment', 'property', 'land', 'plot', 'real estate',
      'buy home', 'car', 'vehicle', 'bike', 'rent', 'tenant', 'sell property', 'construction',
      'build', 'renovate', 'move house',
    ],
    negativePhrases: ['evict', 'lose house'],
    favorableLabel: 'Acquisition, fulfillment & investment (4, 11, 12)',
    negativeLabel: 'Denial or obstacle to acquisition (3, 5, 10)',
  },
  {
    id: 'education_exam',
    label: 'Education, Exams & Admissions',
    primaryCusp: 4,
    favorableHouses: [4, 9, 11],
    negativeHouses: [3, 6, 8, 12],
    karaka: 'Mercury',
    keywords: [
      'exam', 'test', 'study', 'studies', 'education', 'college', 'university',
      'school', 'degree', 'admission', 'scholarship', 'result', 'pass', 'grade',
      'score', 'masters', 'mba', 'course', 'certification',
    ],
    negativePhrases: ['fail', 'drop out', 'reject'],
    favorableLabel: 'Foundation, higher learning & success (4, 9, 11)',
    negativeLabel: 'Distraction, hurdle or setback (3, 6, 8, 12)',
  },
  {
    id: 'foreign_travel_occasional',
    label: 'Foreign Travel (Short Trips & Visit Visas)',
    primaryCusp: 12,
    secondaryCusp: 3,
    favorableHouses: [3, 9, 11, 12],
    negativeHouses: [8],
    dashaFocusHouses: [3, 9, 11, 12],
    karaka: 'Rahu',
    keywords: [
      'vacation abroad',
      'tourist visa',
      'visitor pass',
      'business trip',
      'conference abroad',
      'short trip',
      'return flight',
      'travel abroad',
      'trip abroad',
      'visit abroad',
      'international trip',
      'visa',
      'flight',
      'passport',
    ],
    negativePhrases: ['visa rejected', 'denied', 'cancel trip'],
    favorableLabel: 'Short overseas travel, visit visa & return trip (3, 9, 11, 12)',
    negativeLabel: 'Sudden hurdle, cancellation or delay (8)',
  },
  {
    id: 'foreign_work_employment',
    label: 'Work in Foreign Country (Overseas Job & Permits)',
    primaryCusp: 10,
    secondaryCusp: 12,
    favorableHouses: [2, 3, 6, 9, 10, 11, 12],
    negativeHouses: [8],
    dashaFocusHouses: [3, 9, 10, 11, 12],
    karaka: 'Rahu',
    keywords: [
      'foreign job',
      'work abroad',
      'work permit',
      'employment visa',
      'deputation',
      'onsite',
      'expat salary',
      'transfer abroad',
    ],
    negativePhrases: ['visa rejected', 'denied', 'revoked'],
    favorableLabel: 'Overseas career, work permit & expat gains (2, 3, 6, 9, 10, 11, 12)',
    negativeLabel: 'Sudden hurdle, stall or delay (8)',
  },
  {
    id: 'foreign_permanent_settlement',
    label: 'Permanent Foreign Settlement (PR & Domicile)',
    primaryCusp: 4,
    secondaryCusp: 12,
    favorableHouses: [3, 4, 9, 11, 12],
    negativeHouses: [6, 8],
    dashaFocusHouses: [4, 9, 11, 12],
    karaka: 'Rahu',
    keywords: [
      'permanent residency',
      'pr',
      'citizenship',
      'settle abroad',
      'migrate permanently',
      'green card',
      'golden visa',
      'relocate family',
      'relocate',
      'relocation',
      'move abroad',
      'foreign country',
      'immigration',
      'migrate',
      'emigrate',
      'domicile',
    ],
    negativePhrases: ['pr rejected', 'citizenship denied', 'refused'],
    favorableLabel: 'Permanent domicile, PR & foreign home base (3, 4, 9, 11, 12)',
    negativeLabel: 'Obstacle, dispute or sudden setback (6, 8)',
  },
  {
    id: 'children_pregnancy',
    label: 'Children & Parenthood',
    primaryCusp: 5,
    favorableHouses: [2, 5, 11],
    negativeHouses: [1, 4, 10],
    karaka: 'Jupiter',
    keywords: [
      'child', 'children', 'baby', 'conceive', 'son',
      'daughter', 'parenthood', 'ivf', 'progeny', 'birth', 'family expansion', 'have a child',
    ],
    negativePhrases: ['miscarriage', 'unable'],
    favorableLabel: 'Family growth, progeny & fulfillment (2, 5, 11)',
    negativeLabel: 'Delay or denial of conception (1, 4, 10)',
  },
  {
    id: 'health_recovery',
    label: 'Health, Vitality & Recovery',
    primaryCusp: 1,
    favorableHouses: [1, 5, 11],
    negativeHouses: [6, 8, 12],
    karaka: 'Sun',
    keywords: [
      'health', 'recovery', 'recover health', 'wellness', 'sick', 'illness', 'pain',
      'energy', 'healing', 'treatment', 'doctor', 'fit', 'wellbeing', 'get well',
    ],
    negativePhrases: ['die', 'death', 'fatal', 'terminal'],
    favorableLabel: 'Vitality, relief & recovery (1, 5, 11)',
    negativeLabel: 'Strain, care burden or hospital rest (6, 8, 12)',
  },
  {
    id: 'litigation_dispute',
    label: 'Legal Disputes & Negotiations',
    primaryCusp: 6,
    favorableHouses: [6, 10, 11],
    negativeHouses: [5, 7, 12],
    karaka: 'Saturn',
    keywords: [
      'court', 'case', 'legal', 'lawsuit', 'judge', 'lawyer', 'dispute', 'win case', 'win court',
      'settlement', 'verdict', 'conflict', 'police', 'hearing', 'arbitration', 'litigation',
    ],
    negativePhrases: ['lose case', 'guilty', 'penalty'],
    favorableLabel: 'Victory over opposition & favorable decree (6, 10, 11)',
    negativeLabel: 'Opposition advantage or loss (5, 7, 12)',
  },
  {
    id: 'divorce_separation',
    label: 'Divorce, Separation & Custody',
    primaryCusp: 7,
    favorableHouses: [5, 8, 12],
    contestedSupportHouses: [6, 10, 12],
    negativeHouses: [2, 7, 11],
    dashaFocusHouses: [6, 10, 12],
    karaka: 'Saturn',
    keywords: ['divorce', 'separation', 'custody', 'alimony', 'annulment', 'split'],
    negativePhrases: [],
    favorableLabel: 'Separation, mutual dissolution or legal exit (5, 8, 12 · contested 6, 10, 12)',
    negativeLabel: 'Continuation of bond & reunion (2, 7, 11)',
  },
  {
    id: 'love_romance',
    label: 'Love Affairs & Romance',
    primaryCusp: 5,
    favorableHouses: [5, 7, 11],
    negativeHouses: [6, 10, 12],
    dashaFocusHouses: [5, 7, 11],
    karaka: 'Venus',
    keywords: ['love', 'romance', 'crush', 'proposal', 'girlfriend', 'boyfriend', 'reconciliation'],
    negativePhrases: ['breakup', 'break up', 'reject'],
    favorableLabel: 'Affection, bonding & mutual fulfillment (5, 7, 11)',
    negativeLabel: 'Distance, obstacle or parting (6, 10, 12)',
  },
  {
    id: 'theft_missing_items',
    label: 'Theft, Missing Items & Pets',
    primaryCusp: 2,
    favorableHouses: [2, 6, 10],
    negativeHouses: [5, 8, 12],
    dashaFocusHouses: [2, 6, 11],
    karaka: 'Mercury',
    keywords: ['lost', 'stolen', 'theft', 'missing', 'wallet', 'phone', 'pet', 'recover lost', 'recover missing', 'recover stolen', 'find my'],
    negativePhrases: ['never found', 'unrecoverable'],
    favorableLabel: 'Recovery & return to possession (2, 6, 10)',
    negativeLabel: 'Loss, displacement or delay (5, 8, 12)',
  },
  {
    id: 'speculation_trading',
    label: 'Speculation, Stocks & Gambling',
    primaryCusp: 5,
    favorableHouses: [2, 5, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [2, 5, 11],
    karaka: 'Jupiter',
    keywords: ['stock', 'trading', 'intraday', 'futures', 'options', 'gambling', 'bet', 'commodity'],
    negativePhrases: ['loss', 'wiped out'],
    favorableLabel: 'Speculative flow & gain (2, 5, 11)',
    negativeLabel: 'Volatility, drawdown or expense (6, 8, 12)',
  },
  {
    id: 'inheritance_windfalls',
    label: 'Inheritance, Insurance & Windfalls',
    primaryCusp: 8,
    favorableHouses: [2, 8, 11],
    negativeHouses: [6, 12],
    dashaFocusHouses: [2, 8, 11],
    karaka: 'Saturn',
    keywords: ['inheritance', 'last will', 'will and testament', 'estate', 'insurance', 'claim', 'payout', 'refund', 'legacy'],
    negativePhrases: ['claim rejected', 'denied'],
    favorableLabel: 'Unearned gain, payout & settlement (2, 8, 11)',
    negativeLabel: 'Dispute, delay or outflow (6, 12)',
  },
  {
    id: 'surgery_hospitalization',
    label: 'Hospitalization, Surgery & Chronic Illness',
    primaryCusp: 6,
    favorableHouses: [1, 5, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [1, 5, 11],
    karaka: 'Mars',
    keywords: ['surgery', 'operation', 'hospital', 'icu', 'chronic', 'diagnosis', 'cure', 'discharge'],
    negativePhrases: [],
    favorableLabel: 'Recovery support, relief & discharge (1, 5, 11)',
    negativeLabel: 'Extended care, procedure load or rest (6, 8, 12)',
  },
  {
    id: 'siblings_contracts',
    label: 'Siblings, Contracts & Short Trips',
    primaryCusp: 3,
    favorableHouses: [3, 9, 11],
    negativeHouses: [8, 12],
    dashaFocusHouses: [3, 9, 11],
    karaka: 'Mars',
    keywords: ['sibling', 'brother', 'sister', 'contract', 'agreement', 'nda', 'freelance', 'short trip'],
    negativePhrases: ['cancel', 'breach'],
    favorableLabel: 'Execution, agreement & short travel (3, 9, 11)',
    negativeLabel: 'Friction, stall or exit (8, 12)',
  },
  {
    id: 'higher_studies_research',
    label: 'Higher Studies, Research & Guru',
    primaryCusp: 9,
    favorableHouses: [4, 9, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [4, 9, 11],
    karaka: 'Jupiter',
    keywords: ['phd', 'research', 'thesis', 'viva', 'fellowship', 'guru', 'mentor', 'publication'],
    negativePhrases: ['reject', 'drop out'],
    favorableLabel: 'Scholarship, mentorship & completion (4, 9, 11)',
    negativeLabel: 'Obstacles, revision or pause (6, 8, 12)',
  },
  {
    id: 'government_tenders',
    label: 'Government, Tenders & Authority',
    primaryCusp: 10,
    favorableHouses: [6, 10, 11],
    negativeHouses: [8, 12],
    dashaFocusHouses: [6, 10, 11],
    karaka: 'Sun',
    keywords: ['tender', 'government', 'license', 'permit', 'subsidy', 'authority', 'approval', 'govt'],
    negativePhrases: ['rejected', 'disqualified'],
    favorableLabel: 'Sanction, award & official backing (6, 10, 11)',
    negativeLabel: 'Procedural delay or refusal (8, 12)',
  },
  {
    id: 'spirituality_moksha',
    label: 'Spirituality, Ashrams & Moksha',
    primaryCusp: 12,
    favorableHouses: [5, 9, 12],
    negativeHouses: [3, 6, 10],
    dashaFocusHouses: [5, 9, 12],
    karaka: 'Ketu',
    keywords: ['spiritual', 'moksha', 'ashram', 'retreat', 'initiation', 'meditation', 'sannyas'],
    negativePhrases: [],
    favorableLabel: 'Inner depth, practice & detachment (5, 9, 12)',
    negativeLabel: 'Worldly pull & routine demands (3, 6, 10)',
  },
  {
    id: 'reputation_fame',
    label: 'Reputation, Fame & Media',
    primaryCusp: 10,
    favorableHouses: [1, 3, 10, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [1, 3, 10, 11],
    karaka: 'Sun',
    keywords: ['fame', 'award', 'reputation', 'media', 'viral', 'publicity', 'recognition', 'pr'],
    negativePhrases: ['scandal', 'defamation'],
    favorableLabel: 'Visibility, accolades & public standing (1, 3, 10, 11)',
    negativeLabel: 'Criticism, low reach or setback (6, 8, 12)',
  },
  {
    id: 'confinement_bail',
    label: 'Imprisonment, Exile & Confinement',
    primaryCusp: 12,
    favorableHouses: [8, 12],
    negativeHouses: [1, 3, 11],
    dashaFocusHouses: [1, 3, 11],
    karaka: 'Saturn',
    keywords: ['bail', 'jail', 'prison', 'arrest', 'police custody', 'judicial custody', 'confinement', 'release'],
    negativePhrases: [],
    favorableLabel: 'Restriction / confinement indicators (8, 12)',
    negativeLabel: 'Release & movement indicators (1, 3, 11)',
  },
  {
    id: 'job_change_exit',
    label: 'Job Change, Resignation & Layoffs',
    primaryCusp: 10,
    favorableHouses: [3, 5, 9, 10, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [3, 9, 10, 11],
    karaka: 'Saturn',
    keywords: ['resign', 'resignation', 'layoff', 'retrenchment', 'notice period', 'job change', 'severance'],
    negativePhrases: [],
    favorableLabel: 'Transition, role shift & forward momentum (3, 5, 9, 10, 11)',
    negativeLabel: 'Service pause, stress or sudden exit (6, 8, 12)',
  },
  {
    id: 'loan_sanction',
    label: 'Taking a Loan / Credit Approval',
    primaryCusp: 4,
    favorableHouses: [4, 6, 11],
    negativeHouses: [8, 12],
    dashaFocusHouses: [4, 6, 11],
    karaka: 'Jupiter',
    keywords: ['loan', 'loan approval', 'loan approved', 'get a loan', 'take a loan', 'personal loan', 'home loan', 'car loan', 'bank loan', 'sanction', 'mortgage', 'credit limit', 'emi', 'refinance'],
    negativePhrases: ['rejected', 'denied'],
    favorableLabel: 'Credit sanction, facility & fulfillment (4, 6, 11)',
    negativeLabel: 'Delay, holdback or outflow strain (8, 12)',
  },
  {
    id: 'tax_audit_compliance',
    label: 'Taxation, Audits & Compliance',
    primaryCusp: 8,
    favorableHouses: [6, 9, 11],
    negativeHouses: [8, 12],
    dashaFocusHouses: [6, 9, 11],
    karaka: 'Mercury',
    keywords: ['audit', 'tax', 'gst', 'scrutiny', 'compliance', 'notice', 'penalty'],
    negativePhrases: ['fine', 'demand notice'],
    favorableLabel: 'Resolution, clearance & lawful relief (6, 9, 11)',
    negativeLabel: 'Scrutiny, penalty risk or outflow (8, 12)',
  },
  {
    id: 'cyber_account_recovery',
    label: 'Tech, Cybercrime & Account Recovery',
    primaryCusp: 6,
    favorableHouses: [2, 6, 11],
    negativeHouses: [8, 12],
    dashaFocusHouses: [2, 6, 11],
    karaka: 'Mercury',
    keywords: ['hack', 'hacked', 'phishing', 'account recovery', 'chargeback', 'data loss', 'cyber', 'hacked account'],
    negativePhrases: [],
    favorableLabel: 'Access restoration, chargeback & recovery (2, 6, 11)',
    negativeLabel: 'Lockout, data disruption or loss (8, 12)',
  },
  {
    id: 'pregnancy_delivery',
    label: 'Pregnancy, Delivery & C-Section',
    primaryCusp: 5,
    favorableHouses: [1, 5, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [1, 5, 11],
    karaka: 'Jupiter',
    keywords: ['pregnancy', 'pregnant', 'delivery', 'c-section', 'conception', 'trimester', 'due date'],
    negativePhrases: [],
    favorableLabel: 'Supportive vitality, growth & arrival (1, 5, 11)',
    negativeLabel: 'Extra clinical monitoring or rest needed (6, 8, 12)',
  },
  {
    id: 'parents_elder_care',
    label: "Elderly Parents' Health & Care",
    primaryCusp: 9,
    favorableHouses: [8, 9, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [1, 5, 9, 11],
    karaka: 'Sun',
    keywords: ['father health', 'mother health', 'dad health', 'mom health', 'parents health', 'elderly parent', 'father recover', 'mother recover', 'father hospital', 'mother hospital', 'elder care', 'assisted living', 'caretaker'],
    negativePhrases: [],
    favorableLabel: 'Support, stability & care coordination (8, 9, 11)',
    negativeLabel: 'Care strain, rest or medical burden (6, 8, 12)',
  },
  {
    id: 'secret_enemies_sabotage',
    label: 'Secret Enemies, Betrayal & Sabotage',
    primaryCusp: 12,
    favorableHouses: [6, 8, 12],
    negativeHouses: [1, 7, 11],
    dashaFocusHouses: [6, 8, 12],
    karaka: 'Rahu',
    keywords: ['betrayal', 'backstabbing', 'sabotage', 'leak', 'secret enemy', 'politics'],
    negativePhrases: [],
    favorableLabel: 'Hidden opposition / friction indicators (6, 8, 12)',
    negativeLabel: 'Transparency, alliance & protection (1, 7, 11)',
  },
  {
    id: 'auctions_liquidation',
    label: 'Auctions, Bids & Asset Liquidation',
    primaryCusp: 8,
    favorableHouses: [2, 7, 10, 11],
    negativeHouses: [6, 12],
    dashaFocusHouses: [2, 10, 11],
    karaka: 'Saturn',
    keywords: ['auction', 'bid', 'liquidation', 'scrap sale', 'clearance', 'reserve price'],
    negativePhrases: [],
    favorableLabel: 'Strong bids, realization & payout (2, 7, 10, 11)',
    negativeLabel: 'Discount pressure or unsold inventory (6, 12)',
  },
  {
    id: 'pilgrimage_vows',
    label: 'Pilgrimage, Temples & Vows',
    primaryCusp: 9,
    favorableHouses: [3, 9, 12],
    negativeHouses: [6, 8],
    dashaFocusHouses: [3, 9, 12],
    karaka: 'Jupiter',
    keywords: ['pilgrimage', 'yatra', 'darshan', 'temple', 'vow', 'mannat'],
    negativePhrases: [],
    favorableLabel: 'Smooth travel, darshan & fulfillment (3, 9, 12)',
    negativeLabel: 'Schedule hurdle or delay (6, 8)',
  },
  {
    id: 'elections_appointments',
    label: 'Elections, Board Seats & Appointments',
    primaryCusp: 10,
    favorableHouses: [6, 10, 11],
    negativeHouses: [8, 12],
    dashaFocusHouses: [6, 10, 11],
    karaka: 'Sun',
    keywords: ['election', 'vote', 'board seat', 'nomination', 'appointment', 'chair'],
    negativePhrases: ['lost election', 'defeated'],
    favorableLabel: 'Victory, appointment & public mandate (6, 10, 11)',
    negativeLabel: 'Setback or withdrawal (8, 12)',
  },
  {
    id: 'adoption_step_parenting',
    label: 'Adoption & Step-Parenting',
    primaryCusp: 4,
    favorableHouses: [4, 8, 11],
    negativeHouses: [5, 12],
    dashaFocusHouses: [4, 8, 11],
    karaka: 'Jupiter',
    keywords: ['adoption', 'adopt', 'foster', 'stepchild', 'guardianship'],
    negativePhrases: [],
    favorableLabel: 'Home integration, guardianship & fulfillment (4, 8, 11)',
    negativeLabel: 'Administrative delay or pause (5, 12)',
  },
  {
    id: 'twins_multiples',
    label: 'Twins / Multiple Conception',
    primaryCusp: 5,
    favorableHouses: [2, 5, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [2, 5, 11],
    karaka: 'Jupiter',
    keywords: ['twins', 'triplets', 'multiple pregnancy', 'dual conception'],
    negativePhrases: [],
    favorableLabel: 'Family expansion & progeny indicators (2, 5, 11)',
    negativeLabel: 'Extra clinical care or delay (6, 8, 12)',
  },
  {
    id: 'appeals_reinstatement',
    label: 'Appeals, Reviews & Reinstatement',
    primaryCusp: 3,
    favorableHouses: [3, 6, 11],
    negativeHouses: [5, 12],
    dashaFocusHouses: [3, 6, 11],
    karaka: 'Saturn',
    keywords: ['appeal', 'review petition', 'reinstatement', 'revival', 'overturn'],
    negativePhrases: ['dismissed', 'rejected'],
    favorableLabel: 'Favorable review, revival & relief (3, 6, 11)',
    negativeLabel: 'Procedural stall or denial (5, 12)',
  },
  {
    id: 'family_partition',
    label: 'Family Partition & Ancestral Split',
    primaryCusp: 4,
    favorableHouses: [4, 11],
    negativeHouses: [3, 8, 12],
    dashaFocusHouses: [4, 6, 11],
    karaka: 'Mars',
    keywords: ['partition', 'ancestral split', 'family settlement', 'huf division'],
    negativePhrases: [],
    favorableLabel: 'Orderly settlement & property clarity (4, 11)',
    negativeLabel: 'Dispute friction or delayed division (3, 8, 12)',
  },
  {
    id: 'hidden_assets_treasure',
    label: 'Hidden Treasure / Buried Assets',
    primaryCusp: 4,
    favorableHouses: [2, 4, 6, 11],
    negativeHouses: [8, 12],
    dashaFocusHouses: [2, 4, 11],
    karaka: 'Jupiter',
    keywords: ['hidden asset', 'buried', 'safe deposit', 'unclaimed fund', 'treasure'],
    negativePhrases: [],
    favorableLabel: 'Discovery, recovery & claim clarity (2, 4, 6, 11)',
    negativeLabel: 'Inaccessibility or continued concealment (8, 12)',
  },
  {
    id: 'longevity_critical_care',
    label: 'Critical Care, ICU & Recovery Support',
    primaryCusp: 8,
    favorableHouses: [1, 8],
    negativeHouses: [2, 6, 7, 12],
    dashaFocusHouses: [1, 8, 11],
    karaka: 'Sun',
    keywords: ['life support', 'ventilator', 'longevity', 'critical condition', 'prognosis'],
    negativePhrases: [],
    favorableLabel: 'Resilience & stabilization indicators (1, 8 — non-diagnostic reflection)',
    negativeLabel: 'Intensive clinical care & rest indicators (2, 6, 7, 12 — consult physicians)',
  },
  {
    id: 'filing_signing_timing',
    label: 'Signing / Filing Timing (Prashna)',
    primaryCusp: 3,
    favorableHouses: [3, 9, 11],
    negativeHouses: [6, 8, 12],
    dashaFocusHouses: [3, 9, 11],
    karaka: 'Mercury',
    keywords: ['when to sign', 'filing date', 'submit application', 'muhurta prashna'],
    negativePhrases: [],
    favorableLabel: 'Smooth execution, filing & alignment (3, 9, 11)',
    negativeLabel: 'Revision, deferral or objection (6, 8, 12)',
  },
  {
    id: 'foreign_higher_studies',
    label: 'Higher Studies Abroad & Student Visa',
    primaryCusp: 9,
    secondaryCusp: 12,
    favorableHouses: [3, 4, 9, 11, 12],
    negativeHouses: [8],
    dashaFocusHouses: [3, 9, 11, 12],
    karaka: 'Jupiter',
    keywords: [
      'study abroad',
      'foreign university',
      'masters abroad',
      'ms in',
      'student visa',
      'ielts',
      'toefl',
      'gre',
      'scholarship abroad',
      'foreign education',
    ],
    negativePhrases: ['visa rejected', 'admission denied'],
    favorableLabel: 'Higher learning, foreign travel, visa & admission (3, 4, 9, 11, 12)',
    negativeLabel: 'Sudden hurdle, setback or delay (8)',
  },
  {
    id: 'lottery_sudden_gain',
    label: 'Lottery, Windfalls & Sudden Gain',
    primaryCusp: 8,
    secondaryCusp: 5,
    favorableHouses: [2, 5, 8, 11],
    negativeHouses: [6, 12],
    dashaFocusHouses: [2, 5, 8, 11],
    karaka: 'Jupiter',
    keywords: [
      'lottery',
      'jackpot',
      'raffle',
      'sweepstakes',
      'sudden gain',
      'windfall',
      'unexpected money',
      'bonus payout',
      'win prize',
    ],
    negativePhrases: [],
    favorableLabel: 'Speculation, sudden inflow & fulfillment (2, 5, 8, 11)',
    negativeLabel: 'Loss, expense or shortfall (6, 12)',
  },
  {
    id: 'general_wish',
    label: 'General Wish & Fulfillment',
    primaryCusp: 11,
    favorableHouses: [1, 2, 6, 10, 11],
    negativeHouses: [5, 8, 12],
    karaka: 'Jupiter',
    keywords: [],
    negativePhrases: [],
    favorableLabel: 'Personal initiative, action & fulfillment (1, 2, 6, 10, 11)',
    negativeLabel: 'Obstacles, uncertainty or expense (5, 8, 12)',
  },
];

// ============================================================================
// EXACT KP TABLE BUILDERS (1-249, 1-108, 1-2193, 1-27, 1-12)
// ============================================================================

const KP_SEQ: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

const TABLE_CACHE = new Map<string, KpHoraryTableEntry[]>();

function makeEntry(number: number, startDeg: number, endDeg: number): KpHoraryTableEntry {
  // Snap tiny IEEE-754 drift (e.g., 59.99999999999999 -> 60) so sign boundaries stay exact (fixes #42 Taurus 30°00'00" -> Gemini 00°00'00").
  const cleanStart = normalizeDegrees(Number(startDeg.toFixed(9)));
  const cleanEnd = endDeg >= 359.99999 ? 360 : normalizeDegrees(Number(endDeg.toFixed(9)));
  // Ceiling-round startLon at 6 decimals (with 1e-6 guard against noise on exact values) so repeating decimals
  // like 218.111111111... (#152) become 218.111112 — strictly inside the division (>= start, << end) instead of
  // rounding down into the previous Sub/Star/SSL. Preserves exact 0° and exact integers (30, 60, ...).
  const canonicalStart =
    cleanStart === 0 ? 0 : normalizeDegrees(Math.ceil(cleanStart * 1e6 - 1e-6) / 1e6);
  const roundedEnd = Number(cleanEnd.toFixed(6));
  // Derive Star, Sub, and SSL strictly from canonicalStart (the exact float stored in Cusp 1) via resolveKpLords(),
  // guaranteeing 100% parity across Preview, Step 1 Proof Chain, Query Radicality, and 12 Cusps Table for all 5 ranges.
  const startLords = resolveKpLords(canonicalStart);
  const signIndex = Math.floor(canonicalStart / 30) % 12;
  const endSignDeg = roundedEnd === 360 ? 30 : roundedEnd % 30 === 0 ? 30 : roundedEnd % 30;
  return {
    number,
    startLon: canonicalStart,
    endLon: roundedEnd,
    signIndex,
    signName: SIGNS[signIndex].english,
    degreeFormatted: formatDms(canonicalStart % 30).formatted,
    endDegreeFormatted: formatDms(endSignDeg).formatted,
    starLord: startLords.starLord,
    subLord: startLords.subLord,
    subSubLord: startLords.subSubLord,
  };
}

/**
 * Build exact deterministic KP Horary division tables for all supported number ranges.
 * - `1-249`: exact 249 Sub divisions split across sign boundaries (KP Reader VI)
 * - `1-2193`: exact 2,193 Sub-Sub divisions split across sign boundaries
 * - `1-108`: 108 equal Navamshas (3°20′ each)
 * - `1-27`: 27 equal Nakshatras (13°20′ each)
 * - `1-12`: 12 equal Rashis (30° each)
 */
export function buildKpHoraryTable(rangeId: Exclude<KpHoraryRangeId, 'live'>): KpHoraryTableEntry[] {
  const cached = TABLE_CACHE.get(rangeId);
  if (cached) return cached;

  const entries: KpHoraryTableEntry[] = [];

  if (rangeId === '1-249') {
    let idx = 1;
    for (let n = 0; n < 27; n++) {
      const startIdx = n % 9;
      let curArcMin = n * 800;
      for (let i = 0; i < 9; i++) {
        const { years } = KP_SEQ[(startIdx + i) % 9];
        const endArcMin = curArcMin + (800 * years) / 120;
        const signA = Math.floor((curArcMin + 1e-7) / 1800);
        const signB = Math.floor((endArcMin - 1e-7) / 1800);
        if (signB > signA) {
          const boundary = (signA + 1) * 1800;
          entries.push(makeEntry(idx++, curArcMin / 60, boundary / 60));
          entries.push(makeEntry(idx++, boundary / 60, endArcMin / 60));
        } else {
          entries.push(makeEntry(idx++, curArcMin / 60, endArcMin / 60));
        }
        curArcMin = endArcMin;
      }
    }
  } else if (rangeId === '1-2193') {
    let idx = 1;
    for (let n = 0; n < 27; n++) {
      const startIdx = n % 9;
      let curArcSec = n * 800 * 60;
      for (let i = 0; i < 9; i++) {
        const { lord: subLord, years: subYears } = KP_SEQ[(startIdx + i) % 9];
        const subSpan = (800 * 60 * subYears) / 120;
        let ssCur = curArcSec;
        const ssStartIdx = KP_SEQ.findIndex((s) => s.lord === subLord);
        for (let j = 0; j < 9; j++) {
          const { years: ssYears } = KP_SEQ[(ssStartIdx + j) % 9];
          const ssEnd = ssCur + (subSpan * ssYears) / 120;
          const signA = Math.floor((ssCur + 1e-5) / (30 * 3600));
          const signB = Math.floor((ssEnd - 1e-5) / (30 * 3600));
          if (signB > signA) {
            const boundary = (signA + 1) * 30 * 3600;
            entries.push(makeEntry(idx++, ssCur / 3600, boundary / 3600));
            entries.push(makeEntry(idx++, boundary / 3600, ssEnd / 3600));
          } else {
            entries.push(makeEntry(idx++, ssCur / 3600, ssEnd / 3600));
          }
          ssCur = ssEnd;
        }
        curArcSec += subSpan;
      }
    }
  } else if (rangeId === '1-108') {
    const span = 360 / 108;
    for (let i = 0; i < 108; i++) {
      entries.push(makeEntry(i + 1, i * span, (i + 1) * span));
    }
  } else if (rangeId === '1-27') {
    const span = 360 / 27;
    for (let i = 0; i < 27; i++) {
      entries.push(makeEntry(i + 1, i * span, (i + 1) * span));
    }
  } else {
    for (let i = 0; i < 12; i++) {
      entries.push(makeEntry(i + 1, i * 30, (i + 1) * 30));
    }
  }

  TABLE_CACHE.set(rangeId, entries);
  return entries;
}

export function lookupKpHorarySeed(
  rangeId: Exclude<KpHoraryRangeId, 'live'>,
  seedNumber: number,
): KpHoraryTableEntry {
  const table = buildKpHoraryTable(rangeId);
  const clamped = Math.max(1, Math.min(table.length, Math.round(seedNumber) || 1));
  return table[clamped - 1];
}

// ============================================================================
// QUESTION CLASSIFIER (Deterministic KP Domain & Polarity Router)
// ============================================================================

export interface KpHoraryQuestionClassification {
  domain: KpHoraryDomainSpec;
  matchedKeywords: string[];
  invertedPolarity: boolean;
  effectiveFavorableHouses: number[];
  effectiveNegativeHouses: number[];
  effectivePrimaryCusp: number;
  secondaryCusp: number | null;
  denialHouse12th: number;
  confidenceNote: string;
}

export function classifyKpHoraryQuestion(
  question: string,
  overrideDomain?: KpHoraryDomainId | 'auto',
): KpHoraryQuestionClassification {
  const clean = question
    .trim()
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/['’]/g, '');

  let chosen: KpHoraryDomainSpec | null = null;
  let matchedKeywords: string[] = [];

  if (overrideDomain && overrideDomain !== 'auto') {
    chosen = KP_HORARY_DOMAINS.find((d) => d.id === overrideDomain) ?? KP_HORARY_DOMAINS[KP_HORARY_DOMAINS.length - 1];
  } else if (clean) {
    // Co-occurrence rules handle natural word order (e.g. "go abroad for higher studies", "work in a foreign country")
    const hasForeign = /\b(?:abroad|foreign|overseas|international)\b/.test(clean);
    const hasStudy = /\b(?:stud(?:y|ies|ying)|higher\s+education|education|university|college|masters|ms|mba|degree|phd|scholarship|ielts|toefl|gre|student)\b/.test(clean);
    const hasSettle = /\b(?:settle|settling|permanent(?:ly)?|pr|citizenship|green\s+card|golden\s+visa|migrat(?:e|ion|ing)|immigrat(?:e|ion|ing)|emigrat(?:e|ion|ing)|relocat(?:e|ion|ing)|domicile)\b/.test(clean);
    const hasWork = /\b(?:work(?:ing)?|job|employ(?:ment|ee)?|career|salary|deputation|onsite|expat|transfer|work\s+permit)\b/.test(clean);
    const hasTrip = /\b(?:vacation|holiday|tourist|visit(?:or)?|business\s+trip|conference|short\s+trip|flight|travel(?:ing|ling)?|tour)\b/.test(clean);
    const hasParent = /\b(?:father|mother|dad|mom|parents?|elderly|grandparent)\b/.test(clean);
    const hasHealthCue = /\b(?:health|hospital|recover|recovery|surgery|operation|icu|sick|illness|treatment|care|medical|ventilator)\b/.test(clean);
    const hasAccountCue = /\b(?:hack(?:ed|ing)?|phish(?:ing)?|scam|breach|cyber|chargeback|account\s+recovery|data\s+loss|locked\s+out)\b/.test(clean);
    const hasHigherStudyCue = /\b(?:higher\s+stud(?:y|ies)|higher\s+education|phd|research|thesis|viva|fellowship|postgrad(?:uate)?|masters)\b/.test(clean);

    const pickById = (id: KpHoraryDomainId, cues: string[]) => {
      const found = KP_HORARY_DOMAINS.find((d) => d.id === id);
      if (found) {
        chosen = found;
        matchedKeywords = cues;
      }
    };

    if (hasForeign && hasStudy) {
      pickById('foreign_higher_studies', ['foreign/abroad', 'higher studies/education']);
    } else if (hasForeign && hasSettle) {
      pickById('foreign_permanent_settlement', ['foreign/abroad', 'settlement/relocation']);
    } else if (hasForeign && hasWork) {
      pickById('foreign_work_employment', ['foreign/abroad', 'work/job']);
    } else if (hasForeign && hasTrip) {
      pickById('foreign_travel_occasional', ['foreign/abroad', 'travel/visit']);
    } else if (hasParent && hasHealthCue && !/\bcustody\b/.test(clean)) {
      pickById('parents_elder_care', ['parent', 'health/care']);
    } else if (hasAccountCue) {
      pickById('cyber_account_recovery', ['cyber/account recovery']);
    } else if (hasHigherStudyCue && !/\bexam\b/.test(clean)) {
      pickById('higher_studies_research', ['higher studies/research']);
    }

    if (!chosen) {
      // Broad legacy domains get standard weight; specialized categories win ties cleanly
      const BROAD_DOMAINS = new Set<KpHoraryDomainId>([
        'job_career',
        'marriage_relationship',
        'business_partnership',
        'wealth_finance',
        'loan_recovery',
        'property_vehicle',
        'education_exam',
        'children_pregnancy',
        'health_recovery',
        'litigation_dispute',
      ]);
      let bestScore = 0;
      let bestIsSpecific = false;
      let bestHitCount = 0;
      for (const spec of KP_HORARY_DOMAINS) {
        if (spec.id === 'general_wish') continue;
        const isSpecific = !BROAD_DOMAINS.has(spec.id);
        const hits: string[] = [];
        let score = 0;
        for (const kw of spec.keywords) {
          const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = kw.includes(' ')
            ? new RegExp(escaped, 'i')
            : kw.length >= 4
              ? new RegExp(`\\b${escaped}(?:s|es|ed|ing)?\\b`, 'i')
              : new RegExp(`\\b${escaped}\\b`, 'i');
          if (re.test(clean)) {
            hits.push(kw);
            score += kw.includes(' ') ? 4 : isSpecific ? 3 : 2;
          }
        }
        if (
          score > bestScore ||
          (score > 0 && score === bestScore && isSpecific && !bestIsSpecific) ||
          (score > 0 && score === bestScore && isSpecific === bestIsSpecific && hits.length > bestHitCount)
        ) {
          bestScore = score;
          bestIsSpecific = isSpecific;
          bestHitCount = hits.length;
          chosen = spec;
          matchedKeywords = hits;
        }
      }
    }
  }

  if (!chosen) {
    chosen = KP_HORARY_DOMAINS[KP_HORARY_DOMAINS.length - 1];
  }

  const invertedPolarity = chosen.negativePhrases.some((ph) => clean.includes(ph));

  // Dual-cusp refinement for Job / Career queries (KP Reader VI: H6 = new job/service, H10 = promotion/authority)
  let effectivePrimaryCusp = chosen.primaryCusp;
  let secondaryCusp: number | null = chosen.secondaryCusp ?? null;
  let baseFav = chosen.favorableHouses;
  let baseNeg = chosen.negativeHouses;

  if (chosen.id === 'job_career' && !invertedPolarity) {
    const asksPromotion = /\b(promotion|promote|promoted|appraisal|hike|raise|rank|title)\b/i.test(clean);
    const asksNewOffer = /\b(new job|new offer|offer|interview|hired|switch|change job|job change|placement|new role|find a job|get a job(?!\s+(?:promotion|raise|hike|appraisal|title|rank)))\b/i.test(clean);

    if (asksPromotion && asksNewOffer) {
      effectivePrimaryCusp = 10;
      secondaryCusp = 6;
      baseFav = [2, 6, 10, 11];
      baseNeg = [5, 8, 9, 12];
    } else if (asksNewOffer && !asksPromotion) {
      effectivePrimaryCusp = 6;
      secondaryCusp = 10;
      baseFav = [2, 6, 10, 11];
      // For a new job/change, H9 (change/transfer) & H12 (relocation/MNC) are neutral rather than purely negating
      baseNeg = [5, 8];
    }
  }

  const effectiveFavorableHouses = invertedPolarity ? baseNeg : baseFav;
  const effectiveNegativeHouses = invertedPolarity ? baseFav : baseNeg;
  const denialHouse12th = ((effectivePrimaryCusp + 10) % 12) + 1;

  const dualNote = secondaryCusp
    ? ` Dual-cusp cross-check active: Primary H${effectivePrimaryCusp} + Secondary H${secondaryCusp}.`
    : '';
  const confidenceNote =
    overrideDomain && overrideDomain !== 'auto'
      ? `Domain manually set to ${chosen.label}.${dualNote}`
      : matchedKeywords.length > 0
        ? `Matched "${matchedKeywords.join(', ')}" → KP Primary Cusp H${effectivePrimaryCusp} (${chosen.label})${invertedPolarity ? ' [negative-event polarity inverted]' : ''}.${dualNote}`
        : `No specific domain keyword detected → evaluated via H11 (General Wish & Fulfillment).`;

  return {
    domain: chosen,
    matchedKeywords,
    invertedPolarity,
    effectiveFavorableHouses,
    effectiveNegativeHouses,
    effectivePrimaryCusp,
    secondaryCusp,
    denialHouse12th,
    confidenceNote,
  };
}

// ============================================================================
// KP HORARY JUDGMENT & ANSWER ENGINE (KP Reader VI Rules)
// ============================================================================

export type KpHoraryVerdict =
  | 'Yes — Strong Promise'
  | 'Yes — With Effort / Delay'
  | 'Conditional / Mixed'
  | 'Delayed / Unfavorable'
  | 'No — Promise Denied';

export interface KpHoraryPlanetEval {
  planet: PlanetId;
  signifiedHouses: number[];
  starLord: PlanetId;
  starHouses: number[];
  subLord: PlanetId;
  subHouses: number[];
  subStarLord: PlanetId;
  subStarHouses: number[];
  nodeAgentNotes: string[];
  favorableHits: number[];
  negativeHits: number[];
  netScore: number;
  verdict: 'Strong Yes' | 'Supportive' | 'Mixed' | 'Negative';
  isRetrograde: boolean; // True only for Tara Grahas in retrograde (never Rahu/Ketu)
  isNodeRetrogradeNote: boolean; // Informational when Star Lord is a node (Rahu/Ketu)
  starLordIsRetrograde: boolean; // True only for Tara Grahas in retrograde (never Rahu/Ketu)
  isUntenanted: boolean;
  rejectedByDenialStar: boolean;
}

export interface KpHoraryFortunaSummary {
  isDayChart: boolean;
  signName: string;
  degreeFormatted: string;
  kpHouse: number;
  signLord: PlanetId;
  starLord: PlanetId;
  subLord: PlanetId;
  alignsWithQuery: boolean;
  subLordSupports: boolean;
  statusLabel: 'Strong Support' | 'Sub Supports' | 'House Only (Sub Weak)' | 'Neutral';
  note: string;
}

export interface KpHoraryGradeRow {
  planet: PlanetId;
  grades: Array<{ house: number; grade: 'A' | 'B' | 'C' | 'D' }>;
}

export interface KpHoraryRpSlot {
  slot: string;
  planet: PlanetId;
  status: 'Clean' | 'Clean (R — Delay)' | 'Filtered';
  reason?: string;
}

export interface KpHoraryFilteredRp {
  active: PlanetId[];
  activeRetrograde: PlanetId[];
  dropped: Array<{ planet: PlanetId; reason: string }>;
  slots: KpHoraryRpSlot[];
}

export interface KpHorarySupportingCuspEval {
  house: number;
  subLord: PlanetId;
  verdict: KpHoraryPlanetEval['verdict'];
  favorableHits: number[];
}

export interface KpHoraryHouseGradeSummary {
  house: number;
  levelA: PlanetId[];
  levelB: PlanetId[];
  levelC: PlanetId[];
  levelD: PlanetId[];
}

export interface KpHoraryTransitTrigger {
  planet: 'Jupiter' | 'Sun' | 'Moon';
  date: string; // YYYY-MM-DD
  signName: string;
  starLord: PlanetId;
  subLord: PlanetId;
}

export interface KpHoraryRadicality {
  isRadical: boolean;
  ascSubLord: PlanetId;
  verdict: 'Radical (Chart Mirrors Query)' | 'Partial Link' | 'Weak Link — Verify Intent';
  note: string;
}

export interface KpHoraryProofStep {
  step: number;
  title: string;
  status: 'Favorable' | 'Mixed' | 'Caution' | 'Info';
  detail: string;
  citation: string;
}

export interface KpHoraryTimingWindow {
  id: string;
  maha: PlanetId;
  antar: PlanetId;
  pratyantar: PlanetId;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  matchedCount: number; // 1..3 lords in Fruitful Significators
  rpMatchedCount: number; // 0..3 lords in Ruling Planets
  tier: 'Prime (Fruitful + RP)' | 'Strong (Fruitful)' | 'Supportive';
  isCurrent: boolean;
  transitTrigger?: KpHoraryTransitTrigger | null;
  jupiterTrigger?: KpHoraryTransitTrigger | null;
  moonTrigger?: KpHoraryTransitTrigger | null;
}

export interface KpHoraryKarakaCheck {
  planet: PlanetId;
  roleLabel: string;
  kpHouse: number;
  signName: string;
  isRetrograde: boolean;
  conjunctWith: PlanetId[];
  status: 'Favorable' | 'Negating' | 'Neutral';
  note: string;
}

export interface KpHoraryResult {
  question: string;
  rangeId: KpHoraryRangeId;
  seedNumber: number | null;
  seedEntry: KpHoraryTableEntry | null;
  queryDate: string;
  queryTime: string;
  placeName: string;
  timezoneLabel: string;
  ayanamsaName: string;
  nodeMode: NodeMode;
  classification: KpHoraryQuestionClassification;
  kp: KpResult;
  rulingPlanets: KpRulingPlanetsResult;
  filteredRulingPlanets: KpHoraryFilteredRp;
  fortuna: KpHoraryFortunaSummary;
  karakaCheck: KpHoraryKarakaCheck;
  significatorGrades: KpHoraryGradeRow[];
  coreHouseGrades: KpHoraryHouseGradeSummary[];
  supportingCusps: KpHorarySupportingCuspEval[];
  primaryCuspSsl: {
    planet: PlanetId;
    houses: number[];
    verdict: KpHoraryPlanetEval['verdict'];
  };
  horaryMoonDashaBasis: {
    signName: string;
    degreeFormatted: string;
    nakshatraName: string;
    startingLord: PlanetId;
    openingBalance: string;
  };
  verdict: KpHoraryVerdict;
  score: number; // 0..100 Signal Index
  directAnswer: string;
  timingHint: string;
  activeHoraryDasha: {
    maha: string;
    antar: string;
    span: string;
  } | null;
  fruitfulSignificators: PlanetId[];
  rpOverlapPlanets: PlanetId[];
  timingWindows: KpHoraryTimingWindow[];
  primaryCuspSubLordEval: KpHoraryPlanetEval;
  secondaryCuspSubLordEval: KpHoraryPlanetEval | null;
  moonEval: KpHoraryPlanetEval;
  radicality: KpHoraryRadicality;
  untenantedPlanets: PlanetId[];
  punarphooFlag: boolean;
  proofSteps: KpHoraryProofStep[];
  ethicsDisclaimer: string;
}

function getHousesSignifiedByPlanet(kp: KpResult, planet: PlanetId): number[] {
  const row = kp.planets.find((p) => p.id === planet);
  return row ? [...row.signifiedHouses].sort((a, b) => a - b) : [];
}

function getUntenantedPlanets(kp: KpResult): Set<PlanetId> {
  const occupiedStars = new Set<PlanetId>(kp.planets.map((p) => p.starLord));
  const untenanted = new Set<PlanetId>();
  for (const p of kp.planets) {
    if (!occupiedStars.has(p.id)) untenanted.add(p.id);
  }
  return untenanted;
}

function evaluatePlanetForHouses(
  kp: KpResult,
  planet: PlanetId,
  favorable: number[],
  negative: number[],
  denialHouse12th: number,
  untenantedSet: Set<PlanetId>,
  invertedPolarity: boolean,
): KpHoraryPlanetEval {
  const pRow = kp.planets.find((p) => p.id === planet)!;
  const starLord = pRow.starLord;
  const subLord = pRow.subLord;
  const starRow = kp.planets.find((p) => p.id === starLord);
  const subRow = kp.planets.find((p) => p.id === subLord);
  const subStarLord = subRow?.starLord ?? subLord;

  const signifiedHouses = getHousesSignifiedByPlanet(kp, planet);
  const starHouses = getHousesSignifiedByPlanet(kp, starLord);
  const subHouses = getHousesSignifiedByPlanet(kp, subLord);
  const subStarHouses = getHousesSignifiedByPlanet(kp, subStarLord);

  // Inline Node Agent explanations whenever any planet in the 4-step chain is Rahu or Ketu
  const nodeAgentNotes: string[] = [];
  const seenNodes = new Set<PlanetId>();
  for (const cand of [planet, starLord, subLord, subStarLord]) {
    if ((cand === 'Rahu' || cand === 'Ketu') && !seenNodes.has(cand)) {
      seenNodes.add(cand);
      const nRow = kp.planets.find((p) => p.id === cand);
      if (nRow?.nodeAgentNote) {
        nodeAgentNotes.push(`${cand}: ${nRow.nodeAgentNote}`);
      }
    }
  }

  const favSet = new Set(favorable);
  const negSet = new Set(negative);
  const isUntenanted = untenantedSet.has(planet);
  // BUG FIX: Never treat Rahu/Ketu as triggering the classical retrograde-delay rule!
  const isRetrograde = isClassicalRetrogradeDelayPlanet(planet, pRow.isRetrograde);
  const starLordIsRetrograde = starRow
    ? isClassicalRetrogradeDelayPlanet(starLord, starRow.isRetrograde)
    : false;
  const isNodeRetrogradeNote = starLord === 'Rahu' || starLord === 'Ketu';

  // Full 4-Step KP Reader VI weighting:
  // Planet (0.15 / 0.25 if untenanted), Star Lord (0.40 / 0.30 if untenanted), Sub-Lord (0.25), Sub-Lord's Star Lord (0.20)
  const scoreSet = (houses: number[]) => {
    let fav = 0;
    let neg = 0;
    for (const h of houses) {
      if (favSet.has(h)) fav += 1;
      if (negSet.has(h)) neg += 1;
    }
    if (fav === 0 && neg === 0) return 0;
    return (fav - neg) / Math.max(1, fav + neg);
  };

  const wStar = isUntenanted ? 0.3 : 0.4;
  const wSelf = isUntenanted ? 0.25 : 0.15;
  const raw =
    wStar * scoreSet(starHouses) +
    wSelf * scoreSet(signifiedHouses) +
    0.25 * scoreSet(subHouses) +
    0.2 * scoreSet(subStarHouses);

  // Explicit 12th-from-primary denial check (when polarity is not already inverted)
  const starHasDenial12th = !invertedPolarity && starHouses.includes(denialHouse12th);
  const starHasFav = starHouses.some((h) => favSet.has(h));
  const rejectedByDenialStar = starHasDenial12th && !starHasFav;

  // Extra KP rule: if Sub-Lord signifies ONLY negative houses (0 favorable), sharply penalize
  const subFavCount = subHouses.filter((h) => favSet.has(h)).length;
  const subNegCount = subHouses.filter((h) => negSet.has(h)).length;
  let adjusted = raw;
  if (subFavCount === 0 && subNegCount > 0) adjusted -= 0.25;
  if (subNegCount === 0 && subFavCount > 0) adjusted += 0.2;
  if (rejectedByDenialStar) adjusted -= 0.2;

  const combinedHouses = new Set([...signifiedHouses, ...starHouses]);
  const favorableHits = favorable.filter((h) => combinedHouses.has(h));
  const negativeHits = negative.filter((h) => combinedHouses.has(h));

  const verdict: KpHoraryPlanetEval['verdict'] =
    adjusted >= 0.35
      ? 'Strong Yes'
      : adjusted >= 0.08
        ? 'Supportive'
        : adjusted > -0.2
          ? 'Mixed'
          : 'Negative';

  return {
    planet,
    signifiedHouses,
    starLord,
    starHouses,
    subLord,
    subHouses,
    subStarLord,
    subStarHouses,
    nodeAgentNotes,
    favorableHits,
    negativeHits,
    netScore: Number(adjusted.toFixed(3)),
    verdict,
    isRetrograde,
    isNodeRetrogradeNote,
    starLordIsRetrograde,
    isUntenanted,
    rejectedByDenialStar,
  };
}

function findActiveHoraryDasha(
  vimshottari: VimshottariResult,
  queryDate: string,
): KpHoraryResult['activeHoraryDasha'] {
  const targetMs = Date.parse(`${queryDate}T12:00:00Z`);
  if (!Number.isFinite(targetMs)) return null;
  for (const m of vimshottari.mahadashas) {
    const ms = Date.parse(`${m.startDateIso.slice(0, 10)}T00:00:00Z`);
    const me = Date.parse(`${m.endDateIso.slice(0, 10)}T23:59:59Z`);
    if (targetMs >= ms && targetMs <= me) {
      const antar = m.children?.find((a) => {
        const as = Date.parse(`${a.startDateIso.slice(0, 10)}T00:00:00Z`);
        const ae = Date.parse(`${a.endDateIso.slice(0, 10)}T23:59:59Z`);
        return targetMs >= as && targetMs <= ae;
      });
      return {
        maha: m.lord,
        antar: antar?.lord ?? '—',
        span: antar
          ? `${antar.startDateIso.slice(0, 10)} → ${antar.endDateIso.slice(0, 10)}`
          : `${m.startDateIso.slice(0, 10)} → ${m.endDateIso.slice(0, 10)}`,
      };
    }
  }
  return null;
}

/**
 * Scan upcoming Horary Vimshottari Pratyantar periods over the next 5 years
 * and return the top 6 candidate fructification windows where MD / AD / PD lords
 * align with Fruitful Significators and Query-Moment Ruling Planets.
 */
function buildHoraryTimingWindows(params: {
  vimshottari: VimshottariResult;
  queryDate: string;
  fruitful: PlanetId[];
  rulingPlanets: PlanetId[];
}): KpHoraryTimingWindow[] {
  const { vimshottari, queryDate, fruitful, rulingPlanets } = params;
  const nowMs = Date.parse(`${queryDate}T12:00:00Z`);
  if (!Number.isFinite(nowMs) || fruitful.length === 0) return [];
  const horizonMs = nowMs + 5 * 365.25 * 86_400_000;

  const fruitfulSet = new Set<string>(fruitful);
  const rpSet = new Set<string>(rulingPlanets);
  const candidates: KpHoraryTimingWindow[] = [];

  for (const m of vimshottari.mahadashas) {
    const mStart = Date.parse(`${m.startDateIso.slice(0, 10)}T00:00:00Z`);
    const mEnd = Date.parse(`${m.endDateIso.slice(0, 10)}T23:59:59Z`);
    if (mEnd < nowMs || mStart > horizonMs) continue;

    for (const a of m.children ?? []) {
      const aStart = Date.parse(`${a.startDateIso.slice(0, 10)}T00:00:00Z`);
      const aEnd = Date.parse(`${a.endDateIso.slice(0, 10)}T23:59:59Z`);
      if (aEnd < nowMs || aStart > horizonMs || aEnd <= aStart) continue;

      const totalAntarMs = aEnd - aStart;
      const startIdx = Math.max(0, KP_SEQ.findIndex((s) => s.lord === a.lord));
      let curMs = aStart;

      for (let i = 0; i < 9; i++) {
        const entry = KP_SEQ[(startIdx + i) % 9];
        const spanMs = (totalAntarMs * entry.years) / 120;
        const pStart = curMs;
        const pEnd = i === 8 ? aEnd : curMs + spanMs;
        curMs = pEnd;

        if (pEnd < nowMs || pStart > horizonMs) continue;

        const lords = [m.lord as PlanetId, a.lord as PlanetId, entry.lord];
        const matchedCount = lords.filter((l) => fruitfulSet.has(l)).length;
        const rpMatchedCount = lords.filter((l) => rpSet.has(l)).length;
        if (matchedCount < 2 && !(matchedCount >= 1 && rpMatchedCount >= 2)) continue;

        const tier: KpHoraryTimingWindow['tier'] =
          matchedCount >= 2 && rpMatchedCount >= 2
            ? 'Prime (Fruitful + RP)'
            : matchedCount >= 2
              ? 'Strong (Fruitful)'
              : 'Supportive';

        candidates.push({
          id: `${m.lord}-${a.lord}-${entry.lord}-${Math.round(pStart)}`,
          maha: m.lord as PlanetId,
          antar: a.lord as PlanetId,
          pratyantar: entry.lord,
          startDate: new Date(pStart).toISOString().slice(0, 10),
          endDate: new Date(pEnd).toISOString().slice(0, 10),
          matchedCount,
          rpMatchedCount,
          tier,
          isCurrent: nowMs >= pStart && nowMs <= pEnd,
        });
      }
    }
  }

  return candidates
    .sort((a, b) => {
      if (b.matchedCount !== a.matchedCount) return b.matchedCount - a.matchedCount;
      if (b.rpMatchedCount !== a.rpMatchedCount) return b.rpMatchedCount - a.rpMatchedCount;
      return a.startDate.localeCompare(b.startDate);
    })
    .slice(0, 6);
}

/**
 * Deterministic KP Horary judgment engine (KP Reader VI).
 */
export function evaluateKpHoraryJudgment(params: {
  question: string;
  overrideDomain?: KpHoraryDomainId | 'auto';
  rangeId: KpHoraryRangeId;
  seedNumber: number | null;
  seedEntry: KpHoraryTableEntry | null;
  queryDate: string;
  queryTime: string;
  placeName: string;
  timezoneLabel: string;
  ayanamsaName: string;
  nodeMode: NodeMode;
  kp: KpResult;
  rulingPlanets: KpRulingPlanetsResult;
  horaryVimshottari: VimshottariResult;
}): KpHoraryResult {
  const {
    question,
    overrideDomain,
    rangeId,
    seedNumber,
    seedEntry,
    queryDate,
    queryTime,
    placeName,
    timezoneLabel,
    ayanamsaName,
    nodeMode,
    kp,
    rulingPlanets,
    horaryVimshottari,
  } = params;

  const cleanQuestion =
    question.trim() || 'Will my current primary intention succeed favorably?';
  const classification = classifyKpHoraryQuestion(cleanQuestion, overrideDomain);
  const {
    effectivePrimaryCusp,
    secondaryCusp,
    effectiveFavorableHouses,
    effectiveNegativeHouses,
    denialHouse12th,
    invertedPolarity,
    domain,
  } = classification;

  const untenantedSet = getUntenantedPlanets(kp);
  const untenantedPlanets = Array.from(untenantedSet);

  // 0. Radicality / Authenticity check (KP Reader VI: Horary Lagna Sub-Lord & Moon connect to query)
  const ascCuspRow = kp.cusps[0];
  const ascSubLord = ascCuspRow.subLord;
  const ascSubHouses = new Set(getHousesSignifiedByPlanet(kp, ascSubLord));
  const moonRowForRad = kp.planets.find((p) => p.id === 'Moon')!;
  const moonHousesSet = new Set(moonRowForRad.signifiedHouses);
  const ascHitsQuery =
    ascSubHouses.has(effectivePrimaryCusp) ||
    effectiveFavorableHouses.some((h) => ascSubHouses.has(h));
  const moonHitsQuery =
    moonHousesSet.has(effectivePrimaryCusp) ||
    effectiveFavorableHouses.some((h) => moonHousesSet.has(h));
  const radicality: KpHoraryRadicality =
    ascHitsQuery && moonHitsQuery
      ? {
          isRadical: true,
          ascSubLord,
          verdict: 'Radical (Chart Mirrors Query)',
          note: `Both Horary Lagna Sub-Lord (${ascSubLord}) and Moon directly link with H${effectivePrimaryCusp} / [${effectiveFavorableHouses.join(', ')}] — the chart faithfully reflects the question.`,
        }
      : ascHitsQuery || moonHitsQuery
        ? {
            isRadical: true,
            ascSubLord,
            verdict: 'Partial Link',
            note: `${ascHitsQuery ? `Lagna Sub-Lord (${ascSubLord})` : 'Horary Moon'} connects with the queried houses, confirming the query is workable for judgment.`,
          }
        : {
            isRadical: false,
            ascSubLord,
            verdict: 'Weak Link — Verify Intent',
            note: `Neither Lagna Sub-Lord (${ascSubLord}) nor Moon directly links with H${effectivePrimaryCusp} / [${effectiveFavorableHouses.join(', ')}] — consider clarifying or re-asking with a focused question.`,
          };

  // 1. Primary Cusp Sub-Lord (CSL) + optional Secondary Cusp (e.g. H6 alongside H10)
  const primaryCuspRow = kp.cusps[effectivePrimaryCusp - 1];
  const cslEval = evaluatePlanetForHouses(
    kp,
    primaryCuspRow.subLord,
    effectiveFavorableHouses,
    effectiveNegativeHouses,
    denialHouse12th,
    untenantedSet,
    invertedPolarity,
  );
  const secondaryCuspRow = secondaryCusp ? kp.cusps[secondaryCusp - 1] : null;
  const secondaryCuspEval = secondaryCuspRow
    ? evaluatePlanetForHouses(
        kp,
        secondaryCuspRow.subLord,
        effectiveFavorableHouses,
        effectiveNegativeHouses,
        ((secondaryCusp! + 10) % 12) + 1,
        untenantedSet,
        invertedPolarity,
      )
    : null;

  // 1b. Horary Fortuna (Pars Fortuna / Bhagya: Asc + Moon - Sun day, Asc + Sun - Moon night)
  // Strict check: verify BOTH Fortuna's house AND Fortuna's Sub-Lord against favorable houses so it never contradicts RP filtration!
  const ascLon = kp.cusps[0].longitude;
  const sunRow = kp.planets.find((p) => p.id === 'Sun')!;
  const moonRowForFort = kp.planets.find((p) => p.id === 'Moon')!;
  const isDayChart = sunRow.kpHouse >= 7 && sunRow.kpHouse <= 12;
  const fortunaLon = isDayChart
    ? normalizeDegrees(ascLon + moonRowForFort.longitude - sunRow.longitude)
    : normalizeDegrees(ascLon + sunRow.longitude - moonRowForFort.longitude);
  const fortunaHouse = findPlacidusHouse(fortunaLon, kp.cusps.map((c) => c.longitude));
  const fortunaLords = resolveKpLords(fortunaLon);
  const houseSupports = effectiveFavorableHouses.includes(fortunaHouse);
  const subSupports = getHousesSignifiedByPlanet(kp, fortunaLords.subLord).some((h) =>
    effectiveFavorableHouses.includes(h),
  );
  const statusLabel: KpHoraryFortunaSummary['statusLabel'] =
    houseSupports && subSupports
      ? 'Strong Support'
      : subSupports
        ? 'Sub Supports'
        : houseSupports
          ? 'House Only (Sub Weak)'
          : 'Neutral';
  const fortunaAligns = houseSupports && subSupports;
  const fortuna: KpHoraryFortunaSummary = {
    isDayChart,
    signName: fortunaLords.signName,
    degreeFormatted: formatDms(fortunaLon % 30).formatted,
    kpHouse: fortunaHouse,
    signLord: fortunaLords.signLord,
    starLord: fortunaLords.starLord,
    subLord: fortunaLords.subLord,
    alignsWithQuery: fortunaAligns,
    subLordSupports: subSupports,
    statusLabel,
    note:
      statusLabel === 'Strong Support'
        ? `Fortuna sits in H${fortunaHouse} (${fortunaLords.signName}) and its Sub-Lord ${fortunaLords.subLord} signifies [${effectiveFavorableHouses.join(', ')}].`
        : statusLabel === 'House Only (Sub Weak)'
          ? `Fortuna sits in favorable H${fortunaHouse} (${fortunaLords.signName}), but its Sub-Lord ${fortunaLords.subLord} does not directly signify [${effectiveFavorableHouses.join(', ')}].`
          : statusLabel === 'Sub Supports'
            ? `Fortuna's Sub-Lord ${fortunaLords.subLord} signifies [${effectiveFavorableHouses.join(', ')}] despite sitting in H${fortunaHouse}.`
            : `Fortuna sits in H${fortunaHouse} (${fortunaLords.signName}, Sub: ${fortunaLords.subLord}) outside the primary fulfillment houses.`,
  };

  // 1c. Supporting Cusp Sub-Lords (ALL remaining favorable cusps — e.g. H2, H10, AND H11 for business!)
  const supportingHouseNums = effectiveFavorableHouses.filter(
    (h) => h !== effectivePrimaryCusp && h !== secondaryCusp,
  );
  const supportingCusps: KpHorarySupportingCuspEval[] = supportingHouseNums.map((h) => {
    const cRow = kp.cusps[h - 1];
    const ev = evaluatePlanetForHouses(
      kp,
      cRow.subLord,
      effectiveFavorableHouses,
      effectiveNegativeHouses,
      ((h + 10) % 12) + 1,
      untenantedSet,
      invertedPolarity,
    );
    return {
      house: h,
      subLord: cRow.subLord,
      verdict: ev.verdict,
      favorableHits: ev.favorableHits,
    };
  });

  // 1c-ii. Primary Cusp Sub-Sub Lord (SSL) tiebreaker for delayed/mixed promises
  const primarySslPlanet = primaryCuspRow.subSubLord;
  const primarySslEval = evaluatePlanetForHouses(
    kp,
    primarySslPlanet,
    effectiveFavorableHouses,
    effectiveNegativeHouses,
    denialHouse12th,
    untenantedSet,
    invertedPolarity,
  );
  const primaryCuspSsl = {
    planet: primarySslPlanet,
    houses: primarySslEval.signifiedHouses,
    verdict: primarySslEval.verdict,
  };

  // 1d. Natural Karaka cross-check (e.g., Putrakaraka Jupiter for H5, Kalatrakaraka Venus for H7)
  const karakaRoleMap: Partial<Record<KpHoraryDomainId, string>> = {
    children_pregnancy: 'Putrakaraka',
    marriage_relationship: 'Kalatrakaraka',
    job_career: 'Karmakaraka',
    business_partnership: 'Vyaparakaraka',
    wealth_finance: 'Dhanakaraka',
    property_vehicle: 'Bhumikaraka',
    education_exam: 'Vidyakaraka',
    health_recovery: 'Atmakaraka',
    divorce_separation: 'Separation Karaka',
    love_romance: 'Premakaraka',
    theft_missing_items: 'Lost-Item Karaka',
    speculation_trading: 'Speculation Karaka',
    inheritance_windfalls: 'Legacy Karaka',
    surgery_hospitalization: 'Surgery Karaka',
    siblings_contracts: 'Bhratrukaraka',
    higher_studies_research: 'Gurukaraka',
    government_tenders: 'Rajyakaraka',
    spirituality_moksha: 'Mokshakaraka',
    reputation_fame: 'Yashakaraka',
    confinement_bail: 'Bandhana Karaka',
    job_change_exit: 'Karmakaraka',
    loan_sanction: 'Rina Karaka',
    tax_audit_compliance: 'Compliance Karaka',
    cyber_account_recovery: 'Tech Karaka',
    pregnancy_delivery: 'Putrakaraka',
    parents_elder_care: 'Pitru/Matru Karaka',
    secret_enemies_sabotage: 'Shadow Karaka',
    auctions_liquidation: 'Liquidation Karaka',
    pilgrimage_vows: 'Dharmakaraka',
    elections_appointments: 'Rajyakaraka',
    adoption_step_parenting: 'Dattaka Karaka',
    twins_multiples: 'Putrakaraka',
    appeals_reinstatement: 'Review Karaka',
    family_partition: 'Bhumikaraka',
    hidden_assets_treasure: 'Dhanakaraka',
    longevity_critical_care: 'Vitality Karaka',
    filing_signing_timing: 'Lekhana Karaka',
    foreign_higher_studies: 'Vidya & Videsh Karaka',
    lottery_sudden_gain: 'Dhanakaraka',
    foreign_travel_occasional: 'Videsh Yatra Karaka',
    foreign_work_employment: 'Overseas Karma Karaka',
    foreign_permanent_settlement: 'Videsh Nivas Karaka',
  };
  const karakaRow = kp.planets.find((p) => p.id === domain.karaka)!;
  const karakaRetro = isClassicalRetrogradeDelayPlanet(karakaRow.id, karakaRow.isRetrograde);
  const karakaConjunct = kp.planets
    .filter((p) => p.id !== karakaRow.id && p.kpHouse === karakaRow.kpHouse)
    .map((p) => p.id);
  const karakaStatus: KpHoraryKarakaCheck['status'] = effectiveFavorableHouses.includes(karakaRow.kpHouse)
    ? 'Favorable'
    : effectiveNegativeHouses.includes(karakaRow.kpHouse)
      ? 'Negating'
      : 'Neutral';
  const karakaRoleLabel = karakaRoleMap[domain.id] ?? 'Natural Karaka';
  const karakaNote = `${karakaRoleLabel} ${karakaRow.id}${karakaRetro ? ' (R)' : ''} occupies H${karakaRow.kpHouse} (${karakaRow.signName})${
    karakaStatus === 'Favorable'
      ? `, supporting H${effectivePrimaryCusp}`
      : karakaStatus === 'Negating'
        ? `, negating H${effectivePrimaryCusp}`
        : ''
  }${karakaConjunct.length > 0 ? ` with ${karakaConjunct.join(', ')}` : ''}.`;
  const karakaCheck: KpHoraryKarakaCheck = {
    planet: karakaRow.id,
    roleLabel: karakaRoleLabel,
    kpHouse: karakaRow.kpHouse,
    signName: karakaRow.signName,
    isRetrograde: karakaRetro,
    conjunctWith: karakaConjunct,
    status: karakaStatus,
    note: karakaNote,
  };

  // 1e. Horary Moon degree / Nakshatra / opening Dasha balance (for practitioner verification)
  const horaryMoonDashaBasis = {
    signName: moonRowForFort.signName,
    degreeFormatted: moonRowForFort.degreeFormatted,
    nakshatraName: horaryVimshottari.moonNakshatra,
    startingLord: horaryVimshottari.startingLord,
    openingBalance: horaryVimshottari.balanceAtBirthFormatted,
  };

  // 2. Horary Moon confirmation (querent's mind & event ripeness)
  const moonEval = evaluatePlanetForHouses(
    kp,
    'Moon',
    effectiveFavorableHouses,
    effectiveNegativeHouses,
    denialHouse12th,
    untenantedSet,
    invertedPolarity,
  );

  // 3. Ruling Planets (RP) agreement & Fruitful Significators (filtering out denial-star planets!)
  const favHouseSignificatorSet = new Set<PlanetId>();
  for (const h of effectiveFavorableHouses) {
    const row = kp.houseSignificators[h - 1];
    if (!row) continue;
    for (const p of row.allSignificators) favHouseSignificatorSet.add(p);
  }
  const rpList = rulingPlanets.rankedRulingPlanets.map((r) => r.planet);
  const rpOverlapPlanets = rpList.filter((p) => favHouseSignificatorSet.has(p));

  const fruitfulSignificators = Array.from(favHouseSignificatorSet)
    .map((p) =>
      evaluatePlanetForHouses(
        kp,
        p,
        effectiveFavorableHouses,
        effectiveNegativeHouses,
        denialHouse12th,
        untenantedSet,
        invertedPolarity,
      ),
    )
    .filter((ev) => !ev.rejectedByDenialStar && ev.netScore >= 0.05)
    .sort((a, b) => {
      const aRp = rpList.includes(a.planet) ? 1 : 0;
      const bRp = rpList.includes(b.planet) ? 1 : 0;
      if (bRp !== aRp) return bRp - aRp;
      const aUnt = a.isUntenanted ? 1 : 0;
      const bUnt = b.isUntenanted ? 1 : 0;
      if (bUnt !== aUnt) return bUnt - aUnt;
      return b.netScore - a.netScore;
    })
    .map((ev) => ev.planet)
    .slice(0, 5);

  // 3b. RP Filtration (prune weak/unlinked RPs & RPs sitting in star/sub of retrograde Tara Grahas)
  // Also explicitly flag retrograde Tara Graha RPs themselves (e.g. Jupiter (R)) and map all 5 primary RP slots!
  const activeFilteredRp: PlanetId[] = [];
  const activeRetrogradeRp: PlanetId[] = [];
  const droppedRp: Array<{ planet: PlanetId; reason: string }> = [];
  const droppedReasonMap = new Map<PlanetId, string>();

  for (const rpPlanet of rpList) {
    const pRow = kp.planets.find((p) => p.id === rpPlanet);
    if (!pRow) continue;
    const starRow = kp.planets.find((p) => p.id === pRow.starLord);
    const subRow = kp.planets.find((p) => p.id === pRow.subLord);
    const selfRetro = isClassicalRetrogradeDelayPlanet(pRow.id, pRow.isRetrograde);
    const starRetro = Boolean(starRow && isClassicalRetrogradeDelayPlanet(starRow.id, starRow.isRetrograde));
    const subRetro = Boolean(subRow && isClassicalRetrogradeDelayPlanet(subRow.id, subRow.isRetrograde));
    if (!favHouseSignificatorSet.has(rpPlanet)) {
      const reason = `does not signify [${effectiveFavorableHouses.join(', ')}]`;
      droppedRp.push({ planet: rpPlanet, reason });
      droppedReasonMap.set(rpPlanet, reason);
    } else if (starRetro) {
      const reason = `in retrograde star of ${pRow.starLord}`;
      droppedRp.push({ planet: rpPlanet, reason });
      droppedReasonMap.set(rpPlanet, reason);
    } else if (subRetro) {
      const reason = `in retrograde sub of ${pRow.subLord}`;
      droppedRp.push({ planet: rpPlanet, reason });
      droppedReasonMap.set(rpPlanet, reason);
    } else {
      activeFilteredRp.push(rpPlanet);
      if (selfRetro) activeRetrogradeRp.push(rpPlanet);
    }
  }

  const rawSlots: Array<{ slot: string; planet: PlanetId }> = [
    { slot: 'Day Lord', planet: rulingPlanets.dayLord },
    { slot: 'Lag-Sign', planet: rulingPlanets.lagnaSignLord },
    { slot: 'Lag-Star', planet: rulingPlanets.lagnaStarLord },
    { slot: 'Mo-Sign', planet: rulingPlanets.moonSignLord },
    { slot: 'Mo-Star', planet: rulingPlanets.moonStarLord },
  ];
  const primaryPlanetSet = new Set(rawSlots.map((s) => s.planet));
  // Surface any extra query-moment RP (e.g. Lag-Sub, Mo-Sub, SSL, Rahu/Ketu agent) so ZERO planets are hidden!
  for (const r of rulingPlanets.rankedRulingPlanets) {
    if (!primaryPlanetSet.has(r.planet)) {
      primaryPlanetSet.add(r.planet);
      const shortSrc = (r.sources[0] ?? 'Extra RP')
        .replace('Lagna Sub-Lord', 'Lag-Sub')
        .replace('Moon Sub-Lord', 'Mo-Sub')
        .replace('Lagna Sub-Sub-Lord', 'Lag-SSL')
        .replace('Moon Sub-Sub-Lord', 'Mo-SSL');
      rawSlots.push({ slot: shortSrc, planet: r.planet });
    }
  }
  const slots: KpHoraryRpSlot[] = rawSlots.map((s) => {
    const reason = droppedReasonMap.get(s.planet);
    if (reason) return { ...s, status: 'Filtered', reason };
    if (activeRetrogradeRp.includes(s.planet)) {
      return { ...s, status: 'Clean (R — Delay)', reason: 'retrograde — may delay until direct' };
    }
    return { ...s, status: 'Clean' };
  });

  const filteredRulingPlanets: KpHoraryFilteredRp = {
    active: activeFilteredRp,
    activeRetrograde: activeRetrogradeRp,
    dropped: droppedRp,
    slots,
  };

  // 3c. Grade A / B / C / D Breakdown for CSL, Moon & top Fruitful Significators
  const gradeTargetPlanets = Array.from(
    new Set<PlanetId>([cslEval.planet, 'Moon', ...fruitfulSignificators]),
  ).slice(0, 6);
  const significatorGrades: KpHoraryGradeRow[] = gradeTargetPlanets.map((planet) => {
    const grades: KpHoraryGradeRow['grades'] = [];
    for (const h of effectiveFavorableHouses) {
      const row = kp.houseSignificators[h - 1];
      if (!row) continue;
      if (row.levelA.includes(planet)) grades.push({ house: h, grade: 'A' });
      else if (row.levelB.includes(planet)) grades.push({ house: h, grade: 'B' });
      else if (row.levelC.includes(planet)) grades.push({ house: h, grade: 'C' });
      else if (row.levelD.includes(planet)) grades.push({ house: h, grade: 'D' });
    }
    return { planet, grades };
  });

  // Full per-house A-B-C-D summary across ALL core favorable houses (e.g. H2, H7, H10, H11)
  const coreHouseGrades: KpHoraryHouseGradeSummary[] = effectiveFavorableHouses.map((h) => {
    const row = kp.houseSignificators[h - 1];
    return {
      house: h,
      levelA: row ? row.levelA : [],
      levelB: row ? row.levelB : [],
      levelC: row ? row.levelC : [],
      levelD: row ? row.levelD : [],
    };
  });

  // 4. Punarphoo Dosha check (Saturn-Moon link in marriage/relationship queries)
  const moonRow = kp.planets.find((p) => p.id === 'Moon')!;
  const saturnRow = kp.planets.find((p) => p.id === 'Saturn')!;
  const punarphooFlag =
    domain.id === 'marriage_relationship' &&
    (moonRow.starLord === 'Saturn' ||
      saturnRow.starLord === 'Moon' ||
      moonRow.subLord === 'Saturn' ||
      saturnRow.subLord === 'Moon' ||
      moonRow.kpHouse === saturnRow.kpHouse);

  // 5. Composite KP Signal Index (0..100 heuristic)
  const cslScore01 = Math.max(0, Math.min(1, (cslEval.netScore + 1) / 2));
  const moonScore01 = Math.max(0, Math.min(1, (moonEval.netScore + 1) / 2));
  const rpScore01 = Math.min(1, rpOverlapPlanets.length / 4);
  const rawScore = Math.round(
    (0.55 * cslScore01 + 0.25 * moonScore01 + 0.2 * rpScore01) * 100,
  );
  const retroPenalty = (cslEval.isRetrograde ? 5 : 0) + (cslEval.starLordIsRetrograde ? 6 : 0);
  const score = Math.max(5, Math.min(98, rawScore - retroPenalty - (punarphooFlag ? 4 : 0)));

  const verdict: KpHoraryVerdict =
    cslEval.verdict === 'Strong Yes' && score >= 68
      ? 'Yes — Strong Promise'
      : score >= 58 && cslEval.verdict !== 'Negative'
        ? 'Yes — With Effort / Delay'
        : score >= 44
          ? 'Conditional / Mixed'
          : score >= 30
            ? 'Delayed / Unfavorable'
            : 'No — Promise Denied';

  // 6. Active Horary Vimshottari Dasha & concrete Pratyantar fructification windows (using filtered RPs!)
  const activeHoraryDasha = findActiveHoraryDasha(horaryVimshottari, queryDate);
  const timingWindows = buildHoraryTimingWindows({
    vimshottari: horaryVimshottari,
    queryDate,
    fruitful: fruitfulSignificators,
    rulingPlanets: filteredRulingPlanets.active.length > 0 ? filteredRulingPlanets.active : rpOverlapPlanets,
  });
  const nodeStarNote = cslEval.isNodeRetrogradeNote
    ? ` (Note: ${cslEval.starLord} is a node and always retrograde — does not trigger KP retrograde-delay rule.)`
    : '';
  const retroNote =
    cslEval.isRetrograde && cslEval.starLordIsRetrograde
      ? ` Both CSL ${cslEval.planet} and Tara Graha Star Lord ${cslEval.starLord} are retrograde — expect delay until direct motion resumes.`
      : cslEval.starLordIsRetrograde
        ? ` Tara Graha Star Lord ${cslEval.starLord} is retrograde — KP Reader VI notes strong delay or revision before fructification.`
        : cslEval.isRetrograde
          ? ` Primary CSL ${cslEval.planet} is retrograde — matters typically progress after it turns direct or on a second attempt.${nodeStarNote}`
          : nodeStarNote;
  const fallbackTriggerPlanets = Array.from(
    new Set([primaryCuspRow.starLord, primaryCuspRow.subLord, cslEval.starLord, cslEval.subLord]),
  );
  const timingHint =
    fruitfulSignificators.length > 0
      ? `Favorable fructification aligns with the joint Dasha / Bhukti / Antara or Sun–Moon transit across ${fruitfulSignificators.slice(0, 4).join(', ')} (strongest RP overlap, denial-star rejected).${activeHoraryDasha ? ` Horary running period: ${activeHoraryDasha.maha}–${activeHoraryDasha.antar} (${activeHoraryDasha.span}).` : ''}${retroNote}`
      : `Few clean fruitful significators align right now; monitor when transiting Moon or Sun connects with ${fallbackTriggerPlanets.join(', ')}.${retroNote}`;

  // 7. Plain-English Direct Answer reading the user's question
  const directAnswer = (() => {
    const qShort = cleanQuestion.length > 120 ? `${cleanQuestion.slice(0, 117)}…` : cleanQuestion;
    const subFav = effectiveFavorableHouses.filter((h) => cslEval.subHouses.includes(h));
    const subNeg = effectiveNegativeHouses.filter((h) => cslEval.subHouses.includes(h));
    const subDetailParts: string[] = [];
    if (subFav.length > 0) subDetailParts.push(`favorable [${subFav.join(', ')}]`);
    if (subNeg.length > 0) subDetailParts.push(`challenging [${subNeg.join(', ')}]`);
    const subQualifierNote =
      subDetailParts.length > 0
        ? ` Sub ${cslEval.subLord} adds ${subDetailParts.join(' and ')}.`
        : '';
    const cslSummary = `H${effectivePrimaryCusp} Sub-Lord ${cslEval.planet} (in ${cslEval.starLord} star, ${cslEval.subLord} sub) connects via planet/star with favorable house(s) [${cslEval.favorableHits.join(', ') || 'none'}] and challenging house(s) [${cslEval.negativeHits.join(', ') || 'none'}].${subQualifierNote}`;
    const cleanRpList = filteredRulingPlanets.active;
    const cleanRpPhrase =
      cleanRpList.length > 0
        ? `${cleanRpList.length} clean Query-Moment Ruling Planet(s) (${cleanRpList.join(', ')})`
        : `0 clean Query-Moment Ruling Planets (${rpOverlapPlanets.length} raw overlap filtered)`;
    if (verdict === 'Yes — Strong Promise') {
      return `YES — Strong promise for "${qShort}". ${cslSummary} Both the Horary Moon (${moonEval.verdict}) and ${cleanRpPhrase} reinforce a positive outcome.`;
    }
    if (verdict === 'Yes — With Effort / Delay') {
      return `LIKELY YES (with effort or modest delay) for "${qShort}". ${cslSummary} Expect steady progress${cslEval.isRetrograde ? ' once retrograde revision clears' : ''}${punarphooFlag ? ' after overcoming initial hesitation (Saturn–Moon Punarphoo)' : ''}, supported by ${cleanRpPhrase}.`;
    }
    if (verdict === 'Conditional / Mixed') {
      return `CONDITIONAL / MIXED outlook for "${qShort}". ${cslSummary} Positive and blocking significations compete closely, so outcomes depend heavily on timing, preparation, and aligning with favorable Dasha/RP windows.`;
    }
    if (verdict === 'Delayed / Unfavorable') {
      return `DELAYED / UNFAVORABLE at this horary moment for "${qShort}". ${cslSummary} Blocking houses currently outweigh supportive houses; consider revisiting strategy or timing rather than forcing an immediate move.`;
    }
    return `NO — Promise appears denied in this horary chart for "${qShort}". ${cslSummary} Neither the primary Cusp Sub-Lord nor the Horary Moon strongly links with the required fulfillment houses ([${effectiveFavorableHouses.join(', ')}]).`;
  })();

  const proofSteps: KpHoraryProofStep[] = [
    {
      step: 1,
      title: seedEntry
        ? `Horary Seed #${seedEntry.number} (${rangeId}) → Ascendant`
        : 'Live Query-Moment Ascendant',
      status: 'Info',
      detail: seedEntry
        ? `Number ${seedEntry.number} in the ${rangeId} table sets Horary Lagna (Cusp 1) at ${seedEntry.signName} ${seedEntry.degreeFormatted} (Star: ${seedEntry.starLord}, Sub: ${seedEntry.subLord}, SSL: ${seedEntry.subSubLord}). Planets cast at ${queryDate} ${queryTime} using ${ayanamsaName}.`
        : `Placidus Lagna (Cusp 1) cast directly for ${queryDate} ${queryTime} at ${placeName} using ${ayanamsaName}.`,
      citation: 'KP Reader VI — Horary Number & Placidus Lagna Rule',
    },
    {
      step: 2,
      title: `Question Mapping → H${effectivePrimaryCusp} (${domain.label})`,
      status: 'Info',
      detail: `${classification.confidenceNote} Favorable houses: [${effectiveFavorableHouses.join(', ')}] · Negative houses: [${effectiveNegativeHouses.join(', ')}]${domain.contestedSupportHouses ? ` · Contested support: [${domain.contestedSupportHouses.join(', ')}]` : ''}${domain.dashaFocusHouses ? ` · Dasha focus: [${domain.dashaFocusHouses.join(', ')}]` : ''}.`,
      citation: 'KP Reader VI — House Groupings for Specific Queries',
    },
    {
      step: 3,
      title: `4-Step Primary CSL (H${effectivePrimaryCusp}): ${cslEval.planet}`,
      status:
        cslEval.verdict === 'Strong Yes' || cslEval.verdict === 'Supportive'
          ? 'Favorable'
          : cslEval.verdict === 'Mixed'
            ? 'Mixed'
            : 'Caution',
      detail: `1) ${cslEval.planet}${cslEval.isRetrograde ? ' (R)' : ''}${cslEval.isUntenanted ? ' (Untenanted)' : ''} → [${cslEval.signifiedHouses.join(', ') || '—'}]. 2) Star ${cslEval.starLord}${cslEval.starLordIsRetrograde ? ' (R — delay factor)' : cslEval.isNodeRetrogradeNote ? ' (Node — no retro penalty)' : ''} → [${cslEval.starHouses.join(', ') || '—'}]. 3) Sub ${cslEval.subLord} → [${cslEval.subHouses.join(', ') || '—'}]. 4) Sub's Star ${cslEval.subStarLord} → [${cslEval.subStarHouses.join(', ') || '—'}].${cslEval.nodeAgentNotes.length > 0 ? ` Node Agents: ${cslEval.nodeAgentNotes.join(' | ')}.` : ''}${secondaryCuspEval && secondaryCusp ? ` Secondary H${secondaryCusp} CSL (${secondaryCuspEval.planet}): ${secondaryCuspEval.verdict}.` : ''} ${karakaCheck.note}${cslEval.rejectedByDenialStar ? ` Warning: Star Lord activates 12th-from-primary denial house H${denialHouse12th}.` : ''} Verdict: ${cslEval.verdict}.`,
      citation: 'KP Reader VI — 4-Step Sub-Lord Promise Judgment',
    },
    {
      step: 4,
      title: `Horary Moon Confirmation (${moonEval.verdict})`,
      status:
        moonEval.verdict === 'Strong Yes' || moonEval.verdict === 'Supportive'
          ? 'Favorable'
          : moonEval.verdict === 'Mixed'
            ? 'Mixed'
            : 'Caution',
      detail: `Horary Moon occupies H${moonRow.kpHouse} in ${moonEval.starLord}${moonEval.starLordIsRetrograde ? ' (R — delay factor)' : moonEval.isNodeRetrogradeNote ? ' (Node — no retro penalty)' : ''} star and ${moonEval.subLord} sub, linking with favorable [${moonEval.favorableHits.join(', ') || 'none'}] vs negative [${moonEval.negativeHits.join(', ') || 'none'}].${effectiveNegativeHouses.includes(moonRow.kpHouse) ? ` Note: Because Moon occupies negating house H${moonRow.kpHouse}${moonRow.kpHouse === 12 ? ' (expense/loss/closure)' : ''}, expect friction, expense, or delay linked to H${moonRow.kpHouse} before final closure.` : ''}`,
      citation: 'KP Reader VI — Moon as Mind & Ripeness Indicator',
    },
    {
      step: 5,
      title: `Filtered Ruling Planets (${filteredRulingPlanets.active.length}/${rpList.length} Clean)`,
      status: filteredRulingPlanets.active.length >= 2 ? 'Favorable' : rpOverlapPlanets.length >= 2 ? 'Mixed' : 'Caution',
      detail: `Active clean RPs: ${filteredRulingPlanets.active.join(', ') || 'none'}.${filteredRulingPlanets.dropped.length > 0 ? ` Filtered out: ${filteredRulingPlanets.dropped.map((d) => `${d.planet} (${d.reason})`).join('; ')}.` : ''} Fortuna: ${fortuna.note}`,
      citation: 'KP Reader VI — Filtered Ruling Planets & Fortuna',
    },
  ];

  if (punarphooFlag) {
    proofSteps.push({
      step: 6,
      title: 'Punarphoo (Saturn–Moon Link) Flagged',
      status: 'Caution',
      detail: 'Saturn and Moon connect in star/sub/house for this marriage query — classically signals initial delays, second thoughts, or renegotiation rather than flat denial.',
      citation: 'Classical KP Punarphoo Observation',
    });
  }

  return {
    question: cleanQuestion,
    rangeId,
    seedNumber,
    seedEntry,
    queryDate,
    queryTime,
    placeName,
    timezoneLabel,
    ayanamsaName,
    nodeMode,
    classification,
    kp,
    rulingPlanets,
    filteredRulingPlanets,
    fortuna,
    karakaCheck,
    significatorGrades,
    coreHouseGrades,
    supportingCusps,
    primaryCuspSsl,
    horaryMoonDashaBasis,
    verdict,
    score,
    directAnswer,
    timingHint,
    activeHoraryDasha,
    fruitfulSignificators,
    rpOverlapPlanets,
    timingWindows,
    primaryCuspSubLordEval: cslEval,
    secondaryCuspSubLordEval: secondaryCuspEval,
    moonEval,
    radicality,
    untenantedPlanets,
    punarphooFlag,
    proofSteps,
    ethicsDisclaimer:
      'KP Horary provides deterministic Krishnamurti Paddhati rule-based reflections for clarity and timing awareness. Heuristic scores (0–100) are not calibrated probabilities and never replace medical, legal, psychological, or financial advice.',
  };
}
