import type {
  AscendantInfo,
  AshtakavargaResult,
  BtrCandidateWindow,
  BtrClassicalDiagnostics,
  BtrEventCategory,
  BtrEventKpBreakdown,
  BtrEventMatchDetail,
  BtrLifeEvent,
  BtrLockedWeights,
  BtrLooDiagnostic,
  BtrLooDropResult,
  BtrScanResult,
  CalculationResult,
  JaiminiKarakamshaInfo,
  KpAyanamsaVariant,
  LearnedDomainWeightsRow,
  MultiDashaSystemResult,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  SpecialPointInfo,
  VargaId,
} from '../shared/types.ts';
import { SIGNS, angularDistance, getWholeSignHouse, normalizeDegrees } from './parashari.ts';
import { findPlacidusHouse, resolveKpLords } from './kp.ts';
import { evaluateKpDegreeAspects } from './kpAdvancedRules.ts';
import {
  computeArgalaForSign,
  computeJaiminiAnalysis,
  evaluateKarakamshaTransitActivation,
  getJaiminiRashiAspectTargets,
  resolveJaiminiSignLord,
} from './jaimini.ts';
import { computeBirthTimeSensitiveLagnas } from './jaiminiAdvancedTools.ts';
import type { JaiminiClassicalToolsBundle } from './jaiminiClassicalTools.ts';
import {
  classifyBphsFunctionalNature,
  computePanchadhaRelationship,
} from './bphsDashaRules.ts';
import { resolveDomainPillarWeights } from './journalStats.ts';
import {
  buildFastKpCandidateContext,
  computeWeightedHouseScore,
  evaluateCuspalInterlinks,
  evaluateKpSignNature,
  type CanonicalKpPlanetProfile,
  type FastNatalPlanetSnapshot,
} from './kpPredictiveRules.ts';

// ============================================================================
// PHASE 7: COARSE-TO-FINE BIRTH TIME RECTIFICATION (BTR) ENGINE
//
// Strictly deterministic Swiss Ephemeris scoring with:
//   - Pre-run locked & hash-stamped weights (prevents post-hoc cherry picking)
//   - Training (5–15 events) + Holdout validation (5–10 events) separation
//   - 5 orthogonal tests: Vimshottari Dasha, Double Transit, D-9/D-10/D-7/D-12
//     Vargas, KP Placidus Cusp Sub-Lord, and Jaimini Chara Dasha
//   - Top-3 distinct candidate windows
//   - Leave-One-Out (LOO) sensitivity warning
//   - Explicit "Inconclusive" thresholds (never fakes false precision)
// ============================================================================

export const MIN_BTR_TRAINING_EVENTS = 5;
export const MIN_BTR_HOLDOUT_EVENTS = 5;

export const DEFAULT_BTR_LOCKED_WEIGHTS: BtrLockedWeights = {
  dasha: 25,
  transit: 20,
  vargas: 25,
  kp: 15,
  chara: 15,
};

export type BtrVargaId = Extract<
  VargaId,
  | 'D3'
  | 'D4'
  | 'D7'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D40'
  | 'D45'
  | 'D60'
>;

export const BTR_VARGA_IDS: BtrVargaId[] = [
  'D3',
  'D4',
  'D7',
  'D9',
  'D10',
  'D12',
  'D16',
  'D20',
  'D24',
  'D27',
  'D30',
  'D40',
  'D45',
  'D60',
];

export type BtrCategoryGroupName =
  | 'Marriage & Spouses'
  | 'Children & Progeny (1st–4th)'
  | 'Parents, Siblings & Extended Family'
  | 'Foreign, Relocation & Homeland'
  | 'Finance, Career & Assets'
  | 'Health, Accidents & Surgeries'
  | 'Legal & Disputes'
  | 'Education, Research & Spiritual';

export interface BtrCategorySpec {
  id: BtrEventCategory;
  group: BtrCategoryGroupName;
  label: string;
  targetHouses: number[];
  kpCuspHouse: number;
  vargaId: BtrVargaId;
  karakas: PlanetId[];
  citation: string;
}

export const BTR_EVENT_SPECS: Record<BtrEventCategory, BtrCategorySpec> = {
  // --- Marriage & Spouses ---
  engagement_relationship: {
    id: 'engagement_relationship',
    group: 'Marriage & Spouses',
    label: 'Engagement / Betrothal / Relationship Start',
    targetHouses: [5, 7, 11],
    kpCuspHouse: 5,
    vargaId: 'D9',
    karakas: ['Venus', 'Moon', 'Jupiter'],
    citation: 'KP Reader III (5, 7, 11 Romance & Betrothal) & D-9 Navamsha',
  },
  marriage_partnership: {
    id: 'marriage_partnership',
    group: 'Marriage & Spouses',
    label: 'First Marriage / Committed Partnership',
    targetHouses: [7, 2, 11],
    kpCuspHouse: 7,
    vargaId: 'D9',
    karakas: ['Venus', 'Jupiter'],
    citation: 'BPHS Ch. 18 & D-9 Navamsha · KP 7th Cusp (2, 7, 11)',
  },
  second_marriage: {
    id: 'second_marriage',
    group: 'Marriage & Spouses',
    label: 'Second Marriage / Remarriage',
    targetHouses: [9, 2, 11, 7],
    kpCuspHouse: 9,
    vargaId: 'D9',
    karakas: ['Venus', 'Jupiter', 'Mercury'],
    citation: 'KP Reader III (2, 7, 9, 11 Second Marriage — 3rd from 7th) & BPHS D-9 Navamsha',
  },
  third_marriage: {
    id: 'third_marriage',
    group: 'Marriage & Spouses',
    label: 'Third Marriage / Subsequent Union',
    targetHouses: [11, 2, 7, 9],
    kpCuspHouse: 11,
    vargaId: 'D9',
    karakas: ['Venus', 'Jupiter', 'Mercury'],
    citation: 'BPHS Bhavat-Bhavam (3rd from 9th = 11th House) & D-9 Navamsha · KP 11th Cusp',
  },
  spouse_milestone: {
    id: 'spouse_milestone',
    group: 'Marriage & Spouses',
    label: 'Spouse — Major Career / Health / Life Event',
    targetHouses: [7, 4, 1, 2],
    kpCuspHouse: 7,
    vargaId: 'D9',
    karakas: ['Venus', 'Jupiter'],
    citation: 'BPHS D-9 Navamsha · Bhavat-Bhavam 10th/7th/8th from 7th (H4, H1, H2)',
  },
  divorce_separation: {
    id: 'divorce_separation',
    group: 'Marriage & Spouses',
    label: 'Divorce / Separation / Marital Crisis',
    targetHouses: [6, 8, 12, 7],
    kpCuspHouse: 6,
    vargaId: 'D9',
    karakas: ['Mars', 'Saturn', 'Rahu', 'Ketu'],
    citation: 'KP Reader III (1, 6, 10 / 6, 8, 12 negation of 7th) & D-9 Navamsha',
  },
  first_spouse_death: {
    id: 'first_spouse_death',
    group: 'Marriage & Spouses',
    label: 'Death / Bereavement of First Spouse',
    targetHouses: [2, 8, 6, 1],
    kpCuspHouse: 2,
    vargaId: 'D9',
    karakas: ['Saturn', 'Mars', 'Ketu', 'Venus'],
    citation: 'BPHS Ch. 18 & D-9 Navamsha · Bhavat-Bhavam 8th/2nd/12th/7th from 7th (H2, H8, H6, H1)',
  },
  second_spouse_death: {
    id: 'second_spouse_death',
    group: 'Marriage & Spouses',
    label: 'Death / Bereavement of Second Spouse',
    targetHouses: [4, 10, 8, 3],
    kpCuspHouse: 4,
    vargaId: 'D9',
    karakas: ['Saturn', 'Mars', 'Ketu', 'Venus'],
    citation: 'BPHS D-9 Navamsha · Bhavat-Bhavam 8th/2nd/12th/7th from 9th (H4, H10, H8, H3)',
  },
  in_laws_event: {
    id: 'in_laws_event',
    group: 'Marriage & Spouses',
    label: 'In-Laws — Major Milestone / Bereavement',
    targetHouses: [8, 10, 3, 2],
    kpCuspHouse: 8,
    vargaId: 'D9',
    karakas: ['Saturn', 'Moon', 'Sun'],
    citation: 'BPHS Bhavat-Bhavam (2nd/4th/9th from 7th = H8, H10, H3) & D-9 Navamsha',
  },

  // --- Children & Progeny (1st–4th) ---
  first_child_birth: {
    id: 'first_child_birth',
    group: 'Children & Progeny (1st–4th)',
    label: 'Birth of First Child',
    targetHouses: [5, 2, 11],
    kpCuspHouse: 5,
    vargaId: 'D7',
    karakas: ['Jupiter'],
    citation: 'BPHS Ch. 16 & D-7 Saptamsha (5th = 1st Child) · KP 5th Cusp (2, 5, 11)',
  },
  first_child_death: {
    id: 'first_child_death',
    group: 'Children & Progeny (1st–4th)',
    label: 'Death / Bereavement of First Child',
    targetHouses: [5, 12, 4, 6],
    kpCuspHouse: 5,
    vargaId: 'D7',
    karakas: ['Saturn', 'Ketu', 'Mars'],
    citation: 'BPHS D-7 Saptamsha · Bhavat-Bhavam 8th/12th/2nd from 5th (H12, H4, H6) · KP 5th Cusp',
  },
  second_child_birth: {
    id: 'second_child_birth',
    group: 'Children & Progeny (1st–4th)',
    label: 'Birth of Second Child',
    targetHouses: [7, 5, 2, 11],
    kpCuspHouse: 7,
    vargaId: 'D7',
    karakas: ['Jupiter'],
    citation: 'BPHS D-7 Saptamsha & KP Reader III (3rd from 5th = 7th House for 2nd Child; 2, 5, 7, 11)',
  },
  second_child_death: {
    id: 'second_child_death',
    group: 'Children & Progeny (1st–4th)',
    label: 'Death / Bereavement of Second Child',
    targetHouses: [7, 2, 6, 8],
    kpCuspHouse: 7,
    vargaId: 'D7',
    karakas: ['Saturn', 'Ketu', 'Mars'],
    citation: 'BPHS D-7 Saptamsha · Bhavat-Bhavam 8th/12th/2nd from 7th (H2, H6, H8) · KP 7th Cusp',
  },
  third_child_birth: {
    id: 'third_child_birth',
    group: 'Children & Progeny (1st–4th)',
    label: 'Birth of Third Child',
    targetHouses: [9, 5, 2, 11],
    kpCuspHouse: 9,
    vargaId: 'D7',
    karakas: ['Jupiter'],
    citation: 'BPHS D-7 Saptamsha & KP Reader III (3rd from 7th = 9th House for 3rd Child; 2, 5, 9, 11)',
  },
  third_child_death: {
    id: 'third_child_death',
    group: 'Children & Progeny (1st–4th)',
    label: 'Death / Bereavement of Third Child',
    targetHouses: [9, 4, 8, 10],
    kpCuspHouse: 9,
    vargaId: 'D7',
    karakas: ['Saturn', 'Ketu', 'Mars'],
    citation: 'BPHS D-7 Saptamsha · Bhavat-Bhavam 8th/12th/2nd from 9th (H4, H8, H10) · KP 9th Cusp',
  },
  fourth_child_birth: {
    id: 'fourth_child_birth',
    group: 'Children & Progeny (1st–4th)',
    label: 'Birth of Fourth Child',
    targetHouses: [11, 5, 2, 9],
    kpCuspHouse: 11,
    vargaId: 'D7',
    karakas: ['Jupiter'],
    citation: 'BPHS D-7 Saptamsha & KP Reader III (3rd from 9th = 11th House for 4th Child; 2, 5, 11)',
  },
  fourth_child_death: {
    id: 'fourth_child_death',
    group: 'Children & Progeny (1st–4th)',
    label: 'Death / Bereavement of Fourth Child',
    targetHouses: [11, 6, 10, 12],
    kpCuspHouse: 11,
    vargaId: 'D7',
    karakas: ['Saturn', 'Ketu', 'Mars'],
    citation: 'BPHS D-7 Saptamsha · Bhavat-Bhavam 8th/12th/2nd from 11th (H6, H10, H12) · KP 11th Cusp',
  },
  children_progeny: {
    id: 'children_progeny',
    group: 'Children & Progeny (1st–4th)',
    label: 'Birth of Child / Progeny (General)',
    targetHouses: [5, 2, 11],
    kpCuspHouse: 5,
    vargaId: 'D7',
    karakas: ['Jupiter'],
    citation: 'BPHS Ch. 16 & D-7 Saptamsha · KP 5th Cusp (2, 5, 11)',
  },
  child_loss_crisis: {
    id: 'child_loss_crisis',
    group: 'Children & Progeny (1st–4th)',
    label: 'Child Bereavement / Miscarriage / Pregnancy Loss',
    targetHouses: [5, 8, 12, 4],
    kpCuspHouse: 5,
    vargaId: 'D7',
    karakas: ['Saturn', 'Ketu', 'Mars'],
    citation: 'BPHS D-7 Saptamsha & 8th/12th from 5th (12th/4th) · KP 5th Cusp',
  },
  child_marriage_grandchild: {
    id: 'child_marriage_grandchild',
    group: 'Children & Progeny (1st–4th)',
    label: 'Child’s Marriage / Birth of Grandchild',
    targetHouses: [9, 11, 5, 2],
    kpCuspHouse: 11,
    vargaId: 'D7',
    karakas: ['Jupiter', 'Venus'],
    citation: 'BPHS D-7 Saptamsha · Bhavat-Bhavam 5th/7th from 5th (H9 Grandchild, H11 Child Marriage)',
  },
  child_adoption: {
    id: 'child_adoption',
    group: 'Children & Progeny (1st–4th)',
    label: 'Child Adoption / Legal Guardianship',
    targetHouses: [5, 11, 4, 9],
    kpCuspHouse: 5,
    vargaId: 'D7',
    karakas: ['Jupiter', 'Saturn', 'Mercury'],
    citation: 'BPHS Ch. 16 (Dattaka Putra) & D-7 Saptamsha · KP 5th/11th Cusp',
  },

  // --- Parents, Siblings & Extended Family ---
  younger_sibling_birth: {
    id: 'younger_sibling_birth',
    group: 'Parents, Siblings & Extended Family',
    label: 'Birth of Younger Sibling',
    targetHouses: [3, 5, 11],
    kpCuspHouse: 3,
    vargaId: 'D3',
    karakas: ['Mars', 'Mercury'],
    citation: 'BPHS Ch. 14 & D-3 Drekkana (3rd House = Younger Co-born) · KP 3rd Cusp',
  },
  younger_sibling_death: {
    id: 'younger_sibling_death',
    group: 'Parents, Siblings & Extended Family',
    label: 'Death / Bereavement of Younger Sibling',
    targetHouses: [10, 2, 3, 8],
    kpCuspHouse: 10,
    vargaId: 'D3',
    karakas: ['Mars', 'Saturn', 'Rahu'],
    citation: 'BPHS D-3 Drekkana · Bhavat-Bhavam 8th/12th from 3rd (H10, H2)',
  },
  elder_sibling_event: {
    id: 'elder_sibling_event',
    group: 'Parents, Siblings & Extended Family',
    label: 'Elder Sibling — Major Milestone / Marriage',
    targetHouses: [11, 5, 3],
    kpCuspHouse: 11,
    vargaId: 'D3',
    karakas: ['Jupiter', 'Mars'],
    citation: 'BPHS Ch. 22 & D-3 Drekkana (11th House = Elder Co-born) · KP 11th Cusp',
  },
  elder_sibling_death: {
    id: 'elder_sibling_death',
    group: 'Parents, Siblings & Extended Family',
    label: 'Death / Bereavement of Elder Sibling',
    targetHouses: [6, 10, 11, 12],
    kpCuspHouse: 6,
    vargaId: 'D3',
    karakas: ['Saturn', 'Mars', 'Ketu'],
    citation: 'BPHS D-3 Drekkana · Bhavat-Bhavam 8th/12th/2nd from 11th (H6, H10, H12)',
  },
  sibling_birth: {
    id: 'sibling_birth',
    group: 'Parents, Siblings & Extended Family',
    label: 'Birth of Sibling / Sibling Milestone (General)',
    targetHouses: [3, 11, 5],
    kpCuspHouse: 3,
    vargaId: 'D3',
    karakas: ['Mars', 'Jupiter'],
    citation: 'BPHS Ch. 14 & D-3 Drekkana (Sahaja Bhava) · KP 3rd Cusp (3, 11)',
  },
  sibling_loss_death: {
    id: 'sibling_loss_death',
    group: 'Parents, Siblings & Extended Family',
    label: 'Death / Severe Crisis of Sibling (General)',
    targetHouses: [3, 10, 8, 2],
    kpCuspHouse: 3,
    vargaId: 'D3',
    karakas: ['Mars', 'Saturn', 'Rahu'],
    citation: 'BPHS D-3 Drekkana · Bhavat-Bhavam 8th/12th from 3rd (H10, H2)',
  },
  mother_event: {
    id: 'mother_event',
    group: 'Parents, Siblings & Extended Family',
    label: 'Mother — Milestone / Health / Major Case',
    targetHouses: [4, 6, 8, 10],
    kpCuspHouse: 4,
    vargaId: 'D12',
    karakas: ['Moon'],
    citation: 'BPHS Ch. 15 (Matru Bhava) & D-12 Dwadashamsha · KP 4th Cusp',
  },
  mother_death_loss: {
    id: 'mother_death_loss',
    group: 'Parents, Siblings & Extended Family',
    label: 'Death / Bereavement of Mother',
    targetHouses: [4, 11, 3, 10],
    kpCuspHouse: 4,
    vargaId: 'D12',
    karakas: ['Moon', 'Saturn'],
    citation: 'BPHS D-12 Dwadashamsha · Bhavat-Bhavam 8th/12th/7th from 4th (H11, H3, H10)',
  },
  father_event: {
    id: 'father_event',
    group: 'Parents, Siblings & Extended Family',
    label: 'Father — Milestone / Health / Major Case',
    targetHouses: [9, 10, 6, 8],
    kpCuspHouse: 9,
    vargaId: 'D12',
    karakas: ['Sun'],
    citation: 'BPHS Ch. 20 (Pitru Bhava) & D-12 Dwadashamsha · KP 9th Cusp',
  },
  father_death_loss: {
    id: 'father_death_loss',
    group: 'Parents, Siblings & Extended Family',
    label: 'Death / Bereavement of Father',
    targetHouses: [9, 4, 8, 3],
    kpCuspHouse: 9,
    vargaId: 'D12',
    karakas: ['Sun', 'Saturn'],
    citation: 'BPHS D-12 Dwadashamsha · Bhavat-Bhavam 8th/12th/7th from 9th (H4, H8, H3)',
  },
  maternal_grandparent_death: {
    id: 'maternal_grandparent_death',
    group: 'Parents, Siblings & Extended Family',
    label: 'Maternal Grandparent / Maternal Lineage Event (D-40)',
    targetHouses: [7, 12, 4, 10],
    kpCuspHouse: 7,
    vargaId: 'D40',
    karakas: ['Moon', 'Saturn'],
    citation: 'BPHS Ch. 6 & D-40 Khavedamsha (Maternal Lineage) · 4th/9th from 4th (H7, H12)',
  },
  paternal_grandparent_death: {
    id: 'paternal_grandparent_death',
    group: 'Parents, Siblings & Extended Family',
    label: 'Paternal Grandparent / Paternal Lineage Event (D-45)',
    targetHouses: [5, 12, 9, 4],
    kpCuspHouse: 5,
    vargaId: 'D45',
    karakas: ['Sun', 'Jupiter', 'Saturn'],
    citation: 'BPHS Ch. 6 & D-45 Akshavedamsha (Paternal Lineage) · 9th/4th from 9th (H5, H12)',
  },
  parents_lineage: {
    id: 'parents_lineage',
    group: 'Parents, Siblings & Extended Family',
    label: 'Parents / Family Lineage Milestone',
    targetHouses: [4, 9, 10],
    kpCuspHouse: 9,
    vargaId: 'D12',
    karakas: ['Sun', 'Moon'],
    citation: 'BPHS Ch. 15 & D-12 Dwadashamsha · Pitru/Matru Bhava',
  },
  family_member_death: {
    id: 'family_member_death',
    group: 'Parents, Siblings & Extended Family',
    label: 'Death of Close Family Member / Elder',
    targetHouses: [8, 12, 2, 7],
    kpCuspHouse: 8,
    vargaId: 'D12',
    karakas: ['Saturn', 'Ketu', 'Moon'],
    citation: 'BPHS Ch. 19 (Randhra/Bereavement) & D-12 Dwadashamsha · KP 8th Cusp',
  },

  // --- Foreign, Relocation & Homeland ---
  foreign_job_career: {
    id: 'foreign_job_career',
    group: 'Foreign, Relocation & Homeland',
    label: 'Job / Career in Foreign Land',
    targetHouses: [10, 12, 9, 6],
    kpCuspHouse: 10,
    vargaId: 'D10',
    karakas: ['Rahu', 'Saturn', 'Sun'],
    citation: 'KP Reader III (3, 9, 12 + 2, 6, 10 Overseas Career) & D-10 Dashamsha',
  },
  foreign_study_education: {
    id: 'foreign_study_education',
    group: 'Foreign, Relocation & Homeland',
    label: 'Study / Higher Education in Foreign Land',
    targetHouses: [9, 12, 4, 5],
    kpCuspHouse: 9,
    vargaId: 'D24',
    karakas: ['Rahu', 'Mercury', 'Jupiter'],
    citation: 'KP Reader III (4, 9, 11, 12 Foreign Study) & D-24 Chaturvimshamsha',
  },
  return_to_homeland: {
    id: 'return_to_homeland',
    group: 'Foreign, Relocation & Homeland',
    label: 'Return to Homeland / Repatriation',
    targetHouses: [4, 2, 11],
    kpCuspHouse: 4,
    vargaId: 'D4',
    karakas: ['Moon', 'Venus', 'Mars'],
    citation: 'KP Reader III (2, 4, 11 Return Home / Negation of 12th) & D-4 Chaturthamsha',
  },
  visa_pr_citizenship: {
    id: 'visa_pr_citizenship',
    group: 'Foreign, Relocation & Homeland',
    label: 'Visa Approval / PR / Foreign Citizenship',
    targetHouses: [12, 9, 3, 11],
    kpCuspHouse: 12,
    vargaId: 'D4',
    karakas: ['Rahu', 'Saturn', 'Jupiter'],
    citation: 'KP 12th Cusp (3, 9, 11, 12 Permanent Settlement) & D-4 Chaturthamsha',
  },
  foreign_travel: {
    id: 'foreign_travel',
    group: 'Foreign, Relocation & Homeland',
    label: 'Foreign Travel / Immigration / Residency',
    targetHouses: [9, 12, 3],
    kpCuspHouse: 12,
    vargaId: 'D9',
    karakas: ['Rahu', 'Saturn', 'Moon'],
    citation: 'KP Reader III (3, 9, 12 Foreign Travel) · BPHS 9th/12th Travel',
  },

  // --- Finance, Career & Assets ---
  first_job_start: {
    id: 'first_job_start',
    group: 'Finance, Career & Assets',
    label: 'First Job / Career Start',
    targetHouses: [6, 10, 2, 11],
    kpCuspHouse: 6,
    vargaId: 'D10',
    karakas: ['Saturn', 'Sun', 'Mercury'],
    citation: 'KP Reader III (2, 6, 10, 11 First Employment) & D-10 Dashamsha',
  },
  career_promotion: {
    id: 'career_promotion',
    group: 'Finance, Career & Assets',
    label: 'Career / Promotion / New Office',
    targetHouses: [10, 6, 11, 2],
    kpCuspHouse: 10,
    vargaId: 'D10',
    karakas: ['Sun', 'Saturn', 'Mercury'],
    citation: 'BPHS Ch. 21 & D-10 Dashamsha · KP 10th Cusp (2, 6, 10, 11)',
  },
  job_change_transfer: {
    id: 'job_change_transfer',
    group: 'Finance, Career & Assets',
    label: 'Job Change / Transfer / Work Relocation',
    targetHouses: [3, 10, 9, 5],
    kpCuspHouse: 3,
    vargaId: 'D10',
    karakas: ['Saturn', 'Mercury', 'Rahu'],
    citation: 'KP 3rd/10th Cusp (3, 5, 9, 10 Transfer & Role Shift) & D-10 Dashamsha',
  },
  business_launch: {
    id: 'business_launch',
    group: 'Finance, Career & Assets',
    label: 'Business Launch / Startup / Self-Employment',
    targetHouses: [7, 10, 11, 2],
    kpCuspHouse: 7,
    vargaId: 'D10',
    karakas: ['Mercury', 'Saturn', 'Jupiter'],
    citation: 'KP Reader III (2, 7, 10, 11 Independent Business) & D-10 Dashamsha',
  },
  govt_service_authority: {
    id: 'govt_service_authority',
    group: 'Finance, Career & Assets',
    label: 'Government Service / Authority / Public Office',
    targetHouses: [10, 6, 1, 9],
    kpCuspHouse: 10,
    vargaId: 'D10',
    karakas: ['Sun', 'Mars', 'Jupiter'],
    citation: 'BPHS Ch. 21 (Rajya/Authority) & D-10 Dashamsha · KP 10th Cusp',
  },
  job_loss_setback: {
    id: 'job_loss_setback',
    group: 'Finance, Career & Assets',
    label: 'Job Loss / Career Setback / Business Closure',
    targetHouses: [8, 12, 6, 10],
    kpCuspHouse: 8,
    vargaId: 'D10',
    karakas: ['Saturn', 'Rahu', 'Ketu'],
    citation: 'BPHS D-10 Dashamsha (8th/12th from 10th) · KP 8th/12th Cusp',
  },
  retirement_pension: {
    id: 'retirement_pension',
    group: 'Finance, Career & Assets',
    label: 'Retirement / Pension / End of Active Career',
    targetHouses: [12, 8, 10, 2],
    kpCuspHouse: 12,
    vargaId: 'D10',
    karakas: ['Saturn', 'Ketu', 'Jupiter'],
    citation: 'KP Reader III (8, 9, 12 Retirement & 2, 8, 11 Pension) & D-10 Dashamsha',
  },
  financial_gain: {
    id: 'financial_gain',
    group: 'Finance, Career & Assets',
    label: 'Financial Gain / Windfall / Major Bonus',
    targetHouses: [2, 11, 5, 9],
    kpCuspHouse: 11,
    vargaId: 'D4',
    karakas: ['Jupiter', 'Venus'],
    citation: 'BPHS Ch. 13 & 22 (Dhana/Labha) & D-4 Chaturthamsha · KP 11th Cusp (2, 6, 11)',
  },
  financial_loss: {
    id: 'financial_loss',
    group: 'Finance, Career & Assets',
    label: 'Financial Loss / Heavy Debt / Bankruptcy',
    targetHouses: [12, 8, 6, 2],
    kpCuspHouse: 12,
    vargaId: 'D30',
    karakas: ['Saturn', 'Rahu', 'Mars'],
    citation: 'BPHS Ch. 23 (Vyaya Bhava) & D-30 Trimshamsha · KP 12th Cusp (6, 8, 12)',
  },
  major_loan_mortgage: {
    id: 'major_loan_mortgage',
    group: 'Finance, Career & Assets',
    label: 'Major Loan / Mortgage / Debt Milestone',
    targetHouses: [6, 4, 8, 11],
    kpCuspHouse: 6,
    vargaId: 'D4',
    karakas: ['Saturn', 'Mars', 'Venus'],
    citation: 'KP Reader III (6th Cusp Loan Approval: 2, 6, 11 + 4th Mortgage) & D-4 Chaturthamsha',
  },
  inheritance_legacy: {
    id: 'inheritance_legacy',
    group: 'Finance, Career & Assets',
    label: 'Inheritance / Insurance / Ancestral Asset',
    targetHouses: [8, 2, 11, 9],
    kpCuspHouse: 8,
    vargaId: 'D12',
    karakas: ['Saturn', 'Jupiter'],
    citation: 'BPHS Ch. 19 (Randhra/Legacy) & D-12 Dwadashamsha · KP 8th Cusp (2, 8, 11)',
  },
  property_relocation: {
    id: 'property_relocation',
    group: 'Finance, Career & Assets',
    label: 'Property Purchase / Home / Relocation',
    targetHouses: [4, 11, 2, 12],
    kpCuspHouse: 4,
    vargaId: 'D4',
    karakas: ['Mars', 'Venus', 'Moon'],
    citation: 'BPHS Ch. 15 & D-4 Chaturthamsha (Fixed Assets) · KP 4th Cusp (4, 11, 12)',
  },
  property_sale_moveout: {
    id: 'property_sale_moveout',
    group: 'Finance, Career & Assets',
    label: 'Property Sale / Moving Out of Home',
    targetHouses: [3, 5, 12, 11],
    kpCuspHouse: 4,
    vargaId: 'D4',
    karakas: ['Mars', 'Saturn'],
    citation: 'KP 4th Cusp (3, 5, 10, 11 Property Sale — 12th from 4th) & D-4 Chaturthamsha',
  },
  vehicle_purchase: {
    id: 'vehicle_purchase',
    group: 'Finance, Career & Assets',
    label: 'Vehicle Purchase / Conveyance',
    targetHouses: [4, 11, 2],
    kpCuspHouse: 4,
    vargaId: 'D16',
    karakas: ['Venus', 'Mars'],
    citation: 'BPHS Ch. 6 & D-16 Shodashamsha (Vahana) · KP 4th Cusp (4, 11)',
  },
  public_award_recognition: {
    id: 'public_award_recognition',
    group: 'Finance, Career & Assets',
    label: 'Public Recognition / Major Award / Honor',
    targetHouses: [11, 10, 1, 5],
    kpCuspHouse: 11,
    vargaId: 'D10',
    karakas: ['Sun', 'Jupiter', 'Venus'],
    citation: 'BPHS Ch. 21 & 22 (Kirti/Labha) & D-10 Dashamsha · KP 11th Cusp',
  },

  // --- Health, Accidents & Surgeries ---
  accident_injury: {
    id: 'accident_injury',
    group: 'Health, Accidents & Surgeries',
    label: 'Accident / Physical Injury / Fracture',
    targetHouses: [6, 8, 12, 1],
    kpCuspHouse: 8,
    vargaId: 'D30',
    karakas: ['Mars', 'Rahu', 'Ketu'],
    citation: 'BPHS D-30 Trimshamsha (Arishta) · KP 8th Cusp (1, 6, 8, 12)',
  },
  vehicle_accident: {
    id: 'vehicle_accident',
    group: 'Health, Accidents & Surgeries',
    label: 'Vehicle / Road Accident (D-16)',
    targetHouses: [4, 8, 12, 6],
    kpCuspHouse: 4,
    vargaId: 'D16',
    karakas: ['Mars', 'Venus', 'Rahu'],
    citation: 'BPHS Ch. 6 & D-16 Shodashamsha (Conveyance Mishaps) · KP 4th/8th Cusp',
  },
  surgery_hospitalization: {
    id: 'surgery_hospitalization',
    group: 'Health, Accidents & Surgeries',
    label: 'Surgery / Major Hospitalization',
    targetHouses: [8, 12, 6, 1],
    kpCuspHouse: 8,
    vargaId: 'D30',
    karakas: ['Mars', 'Ketu', 'Saturn'],
    citation: 'BPHS D-30 Trimshamsha · KP 8th/12th Cusp (Surgery & Hospitalization)',
  },
  health_surgery: {
    id: 'health_surgery',
    group: 'Health, Accidents & Surgeries',
    label: 'Health Diagnosis / Illness / Recovery',
    targetHouses: [1, 6, 8, 12],
    kpCuspHouse: 6,
    vargaId: 'D30',
    karakas: ['Sun', 'Mars', 'Saturn'],
    citation: 'BPHS Ch. 17 (Roga Bhava) & D-30 Trimshamsha · KP 6th Cusp',
  },
  chronic_illness_burnout: {
    id: 'chronic_illness_burnout',
    group: 'Health, Accidents & Surgeries',
    label: 'Chronic Illness / Mental Stress / Burnout',
    targetHouses: [6, 8, 12, 1],
    kpCuspHouse: 6,
    vargaId: 'D27',
    karakas: ['Moon', 'Saturn', 'Rahu'],
    citation: 'BPHS Ch. 6 & D-27 Bhamsha (Physical/Mental Stamina) · KP 6th/12th Cusp',
  },
  sudden_crisis_escape: {
    id: 'sudden_crisis_escape',
    group: 'Health, Accidents & Surgeries',
    label: 'Near-Death Escape / Sudden Crisis / Calamity',
    targetHouses: [8, 12, 1, 9],
    kpCuspHouse: 8,
    vargaId: 'D30',
    karakas: ['Mars', 'Ketu', 'Saturn', 'Jupiter'],
    citation: 'BPHS Ch. 19 (Randhra/Arishta) & D-30 Trimshamsha · KP 8th Cusp',
  },

  // --- Legal & Disputes ---
  legal_case_loss: {
    id: 'legal_case_loss',
    group: 'Legal & Disputes',
    label: 'Legal Case / Litigation / Court Loss',
    targetHouses: [6, 8, 12, 7],
    kpCuspHouse: 6,
    vargaId: 'D30',
    karakas: ['Saturn', 'Mars', 'Rahu'],
    citation: 'BPHS Ch. 17 & D-30 Trimshamsha · KP 6th/12th Cusp (Litigation & Adverse Verdict)',
  },
  legal_victory_settlement: {
    id: 'legal_victory_settlement',
    group: 'Legal & Disputes',
    label: 'Legal Victory / Acquittal / Settlement',
    targetHouses: [6, 11, 10, 9],
    kpCuspHouse: 6,
    vargaId: 'D9',
    karakas: ['Jupiter', 'Sun', 'Mars'],
    citation: 'KP Reader III (6, 10, 11 Legal Success) & D-9 Navamsha (Dharma)',
  },

  // --- Education, Research & Spiritual ---
  education_award: {
    id: 'education_award',
    group: 'Education, Research & Spiritual',
    label: 'Education / Degree / Academic Award',
    targetHouses: [4, 5, 9, 11],
    kpCuspHouse: 4,
    vargaId: 'D24',
    karakas: ['Mercury', 'Jupiter'],
    citation: 'BPHS Ch. 6 & D-24 Chaturvimshamsha (Siddhamsha) · KP 4th/9th Cusp',
  },
  competitive_exam_success: {
    id: 'competitive_exam_success',
    group: 'Education, Research & Spiritual',
    label: 'Competitive Exam / Scholarship / Licensure',
    targetHouses: [6, 4, 9, 11],
    kpCuspHouse: 6,
    vargaId: 'D24',
    karakas: ['Mercury', 'Jupiter', 'Mars'],
    citation: 'KP Reader III (4, 6, 9, 11 Competitive Exams) & D-24 Chaturvimshamsha',
  },
  publication_creative_patent: {
    id: 'publication_creative_patent',
    group: 'Education, Research & Spiritual',
    label: 'Publication / Book / Patent / Research Milestone',
    targetHouses: [3, 5, 9, 11],
    kpCuspHouse: 3,
    vargaId: 'D24',
    karakas: ['Mercury', 'Jupiter', 'Venus'],
    citation: 'BPHS 3rd/5th/9th Vidya & D-24 Chaturvimshamsha · KP 3rd Cusp',
  },
  spiritual_pilgrimage: {
    id: 'spiritual_pilgrimage',
    group: 'Education, Research & Spiritual',
    label: 'Spiritual Initiation / Pilgrimage / Guru',
    targetHouses: [9, 5, 12, 8],
    kpCuspHouse: 9,
    vargaId: 'D20',
    karakas: ['Jupiter', 'Ketu'],
    citation: 'BPHS Ch. 6 & D-20 Vimshamsha (Upasana) · KP 9th/12th Cusp',
  },
  life_turning_point_d60: {
    id: 'life_turning_point_d60',
    group: 'Education, Research & Spiritual',
    label: 'Major Fate / Karmic Turning Point (D-60)',
    targetHouses: [1, 8, 9, 12],
    kpCuspHouse: 1,
    vargaId: 'D60',
    karakas: ['Saturn', 'Jupiter', 'Rahu', 'Ketu'],
    citation: 'BPHS Ch. 6 & D-60 Shashtiamsha (~2m Lagna cusp — past-life karmic turning point)',
  },
};

export const BTR_CATEGORY_GROUPS: Array<{
  group: BtrCategoryGroupName;
  categories: BtrEventCategory[];
}> = (
  [
    'Marriage & Spouses',
    'Children & Progeny (1st–4th)',
    'Parents, Siblings & Extended Family',
    'Foreign, Relocation & Homeland',
    'Finance, Career & Assets',
    'Health, Accidents & Surgeries',
    'Legal & Disputes',
    'Education, Research & Spiritual',
  ] as BtrCategoryGroupName[]
).map((group) => ({
  group,
  categories: (Object.values(BTR_EVENT_SPECS) as BtrCategorySpec[])
    .filter((spec) => spec.group === group)
    .map((spec) => spec.id),
}));

export function normalizeLockedWeights(raw?: Partial<BtrLockedWeights>): BtrLockedWeights {
  const base: BtrLockedWeights = {
    dasha: Math.max(0, Number(raw?.dasha ?? DEFAULT_BTR_LOCKED_WEIGHTS.dasha) || 0),
    transit: Math.max(0, Number(raw?.transit ?? DEFAULT_BTR_LOCKED_WEIGHTS.transit) || 0),
    vargas: Math.max(0, Number(raw?.vargas ?? DEFAULT_BTR_LOCKED_WEIGHTS.vargas) || 0),
    kp: Math.max(0, Number(raw?.kp ?? DEFAULT_BTR_LOCKED_WEIGHTS.kp) || 0),
    chara: Math.max(0, Number(raw?.chara ?? DEFAULT_BTR_LOCKED_WEIGHTS.chara) || 0),
  };
  const sum = base.dasha + base.transit + base.vargas + base.kp + base.chara;
  if (sum <= 0) return { ...DEFAULT_BTR_LOCKED_WEIGHTS };
  const scale = 100 / sum;
  const dasha = Math.round(base.dasha * scale);
  const transit = Math.round(base.transit * scale);
  const vargas = Math.round(base.vargas * scale);
  const kp = Math.round(base.kp * scale);
  const chara = Math.max(0, 100 - dasha - transit - vargas - kp);
  return { dasha, transit, vargas, kp, chara };
}

/**
 * Deterministic 32-bit FNV-1a lock hash proving pre-run weights were sealed before scanning.
 */
export function computeLockedWeightsHash(weights: BtrLockedWeights): string {
  const canonical = `dasha=${weights.dasha}|transit=${weights.transit}|vargas=${weights.vargas}|kp=${weights.kp}|chara=${weights.chara}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `LOCK-${(h >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

/**
 * Generates an initial suite of 10 training + 8 holdout life events for immediate
 * BTR exploration (historical milestones for India 1947; editable age-scaled events for any chart).
 */
export function getDefaultBtrEventsForChart(birthDateIso: string, chartId?: string): BtrLifeEvent[] {
  if (chartId === 'ref-india-1947' || birthDateIso === '1947-08-15') {
    return [
      // 10 Training Events
      { id: 'ind-t1', dateIso: '1950-01-26', category: 'career_promotion', label: 'Republic Constitution Adopted', split: 'training' },
      { id: 'ind-t2', dateIso: '1956-11-01', category: 'property_relocation', label: 'States Reorganisation Act', split: 'training' },
      { id: 'ind-t3', dateIso: '1962-10-20', category: 'health_surgery', label: '1962 Border Crisis Stress', split: 'training' },
      { id: 'ind-t4', dateIso: '1966-01-24', category: 'parents_lineage', label: 'Leadership Transition (1966)', split: 'training' },
      { id: 'ind-t5', dateIso: '1971-12-16', category: 'career_promotion', label: '1971 Strategic Victory', split: 'training' },
      { id: 'ind-t6', dateIso: '1974-05-18', category: 'education_award', label: 'Pokhran-I Scientific Milestone', split: 'training' },
      { id: 'ind-t7', dateIso: '1975-06-25', category: 'health_surgery', label: '1975 Emergency Crisis', split: 'training' },
      { id: 'ind-t8', dateIso: '1983-06-25', category: 'children_progeny', label: '1983 Global Sporting Triumph', split: 'training' },
      { id: 'ind-t9', dateIso: '1991-07-24', category: 'marriage_partnership', label: '1991 Economic Liberalization Pact', split: 'training' },
      { id: 'ind-t10', dateIso: '1998-05-11', category: 'foreign_travel', label: '1998 Global Strategic Shift', split: 'training' },
      // 8 Holdout Validation Events
      { id: 'ind-h1', dateIso: '1952-04-17', category: 'career_promotion', label: 'First Elected Lok Sabha', split: 'holdout' },
      { id: 'ind-h2', dateIso: '1969-07-19', category: 'property_relocation', label: 'Banking Sector Restructuring', split: 'holdout' },
      { id: 'ind-h3', dateIso: '1984-10-31', category: 'parents_lineage', label: '1984 National Leadership Loss', split: 'holdout' },
      { id: 'ind-h4', dateIso: '1999-07-26', category: 'health_surgery', label: '1999 Kargil Resolution', split: 'holdout' },
      { id: 'ind-h5', dateIso: '2008-10-22', category: 'education_award', label: 'Chandrayaan-1 Lunar Launch', split: 'holdout' },
      { id: 'ind-h6', dateIso: '2014-05-26', category: 'career_promotion', label: '2014 General Mandate Shift', split: 'holdout' },
      { id: 'ind-h7', dateIso: '2019-05-30', category: 'marriage_partnership', label: '2019 Mandate Continuity', split: 'holdout' },
      { id: 'ind-h8', dateIso: '2023-08-23', category: 'foreign_travel', label: 'Chandrayaan-3 South Pole Landing', split: 'holdout' },
    ];
  }

  const birthYear = Math.max(1900, Math.min(2020, Number(birthDateIso.slice(0, 4)) || 1990));
  const clampedYear = (age: number) => Math.min(2026, birthYear + age);

  return [
    // 10 Training Events
    { id: 'ev-t1', dateIso: `${clampedYear(18)}-06-15`, category: 'education_award', label: 'University Admission / Exam Milestone', split: 'training' },
    { id: 'ev-t2', dateIso: `${clampedYear(21)}-05-20`, category: 'education_award', label: 'Undergraduate Degree Awarded', split: 'training' },
    { id: 'ev-t3', dateIso: `${clampedYear(22)}-08-10`, category: 'career_promotion', label: 'First Career Role / Appointment', split: 'training' },
    { id: 'ev-t4', dateIso: `${clampedYear(24)}-03-14`, category: 'foreign_travel', label: 'Long-Distance Move or Foreign Trip', split: 'training' },
    { id: 'ev-t5', dateIso: `${clampedYear(26)}-11-18`, category: 'marriage_partnership', label: 'Marriage / Committed Partnership', split: 'training' },
    { id: 'ev-t6', dateIso: `${clampedYear(27)}-09-05`, category: 'career_promotion', label: 'Major Promotion / Role Expansion', split: 'training' },
    { id: 'ev-t7', dateIso: `${clampedYear(29)}-04-22`, category: 'children_progeny', label: 'Birth of First Child / Creative Milestone', split: 'training' },
    { id: 'ev-t8', dateIso: `${clampedYear(30)}-10-12`, category: 'property_relocation', label: 'Home Purchase / Major Residence Move', split: 'training' },
    { id: 'ev-t9', dateIso: `${clampedYear(31)}-07-19`, category: 'parents_lineage', label: 'Family / Parental Milestone', split: 'training' },
    { id: 'ev-t10', dateIso: `${clampedYear(33)}-02-08`, category: 'health_surgery', label: 'Health Treatment or Recovery Window', split: 'training' },
    // 8 Holdout Validation Events
    { id: 'ev-h1', dateIso: `${clampedYear(16)}-05-12`, category: 'education_award', label: 'Secondary Board Distinction', split: 'holdout' },
    { id: 'ev-h2', dateIso: `${clampedYear(23)}-10-01`, category: 'property_relocation', label: 'Independent Residence Move', split: 'holdout' },
    { id: 'ev-h3', dateIso: `${clampedYear(25)}-04-15`, category: 'career_promotion', label: 'Job Change / New Organization', split: 'holdout' },
    { id: 'ev-h4', dateIso: `${clampedYear(28)}-06-20`, category: 'foreign_travel', label: 'Overseas Conference / Travel', split: 'holdout' },
    { id: 'ev-h5', dateIso: `${clampedYear(30)}-01-25`, category: 'marriage_partnership', label: 'Key Partnership Milestone', split: 'holdout' },
    { id: 'ev-h6', dateIso: `${clampedYear(32)}-08-14`, category: 'career_promotion', label: 'Senior Leadership Milestone', split: 'holdout' },
    { id: 'ev-h7', dateIso: `${clampedYear(33)}-11-04`, category: 'parents_lineage', label: 'Parental Relocation / Support', split: 'holdout' },
    { id: 'ev-h8', dateIso: `${clampedYear(34)}-09-18`, category: 'children_progeny', label: 'Family Growth / Mentoring Milestone', split: 'holdout' },
  ];
}

export interface BtrTithiPraveshaContext {
  year: number;
  vaaraLord: SevenPlanetId;
  vaaraLordSignIndex: number;
  tpAscLon: number;
  agreementLevel: 'Aligned' | 'Partially Aligned' | 'Divergent' | string;
}

export interface BtrEventTransitContext {
  event: BtrLifeEvent;
  eventMs: number;
  jupiterSignIndex: number;
  saturnSignIndex: number;
  jupiterLon?: number;
  saturnLon?: number;
  mdTransitSignIndex?: number;
  adTransitSignIndex?: number;
  activeVimMdLord: PlanetId;
  activeVimAdLord: PlanetId;
  activeVimPdLord?: PlanetId;
  tithiPravesha?: BtrTithiPraveshaContext | null;
  eventTransitLords?: Array<{
    planet: PlanetId;
    starLord: PlanetId;
    subLord: PlanetId;
    subSubLord: PlanetId;
  }>;
  eventMoonLords?: {
    starLord: PlanetId;
    subLord: PlanetId;
    subSubLord: PlanetId;
  };
  eventTransitLongitudes?: Partial<Record<PlanetId, number>>;
  eventRpFilteredSet?: PlanetId[];
  eventRetroPlanets?: PlanetId[];
  eventCombustPlanets?: PlanetId[];
  transitPlanets?: Array<{ id: PlanetId; signIndex: number }>;
}

/**
 * Classical KP 6-8-12 / 2-7-12 denial matrices per BTR event category.
 * Candidate birth times whose Cusp CSL/SSL strongly signify denial houses for an event
 * that actually occurred are penalized cleanly.
 */
export function getBtrNegationHouses(
  category: BtrEventCategory,
  primaryCusp: number,
): number[] {
  switch (category) {
    case 'engagement_relationship':
    case 'marriage_partnership':
    case 'second_marriage':
    case 'third_marriage':
    case 'spouse_milestone':
      return [1, 6, 10, 12];
    case 'divorce_separation':
      return [2, 7, 11];
    case 'first_child_birth':
    case 'second_child_birth':
    case 'third_child_birth':
    case 'fourth_child_birth':
    case 'children_progeny':
    case 'child_adoption':
      return [1, 4, 10];
    case 'first_job_start':
    case 'career_promotion':
    case 'business_launch':
    case 'govt_service_authority':
    case 'public_award_recognition':
    case 'financial_gain':
      return [5, 8, 12];
    case 'job_loss_setback':
    case 'financial_loss':
      return [2, 6, 10, 11];
    case 'property_relocation':
    case 'vehicle_purchase':
      return [3, 5, 10];
    case 'property_sale_moveout':
      return [4, 11];
    case 'foreign_job_career':
    case 'foreign_study_education':
    case 'visa_pr_citizenship':
    case 'foreign_travel':
      return [2, 4, 11];
    case 'return_to_homeland':
      return [3, 9, 12];
    case 'education_award':
    case 'competitive_exam_success':
      return [3, 8, 12];
    case 'accident_injury':
    case 'vehicle_accident':
    case 'surgery_hospitalization':
    case 'health_surgery':
    case 'chronic_illness_burnout':
      return [5, 11];
    case 'legal_victory_settlement':
      return [5, 8, 12];
    case 'legal_case_loss':
      return [6, 10, 11];
    default: {
      // Universal KP Bhavat-Bhavam negation: 12th from the event's primary cusp
      const twelfthFromCusp = ((primaryCusp + 10) % 12) + 1;
      return [twelfthFromCusp];
    }
  }
}

const FERTILITY_SENSITIVE_BTR_CATEGORIES = new Set<BtrEventCategory>([
  'first_child_birth',
  'second_child_birth',
  'third_child_birth',
  'fourth_child_birth',
  'children_progeny',
  'marriage_partnership',
  'property_relocation',
  'financial_gain',
]);

const PUNARPHOO_DELAY_PASS_CATEGORIES = new Set<BtrEventCategory>([
  'divorce_separation',
  'second_marriage',
  'third_marriage',
]);

const PUNARPHOO_COMMITMENT_CATEGORIES = new Set<BtrEventCategory>([
  'engagement_relationship',
  'marriage_partnership',
  'spouse_milestone',
]);

const BADHAKA_MARAKA_EXTRA_CATEGORIES = new Set<BtrEventCategory>([
  'legal_case_loss',
  'legal_victory_settlement',
  'job_loss_setback',
  'financial_loss',
]);

/** Fast mutual Nakshatra (Star-Lord) & Rashi (Sign) Parivartana booster matching kpAdvancedRules.ts. */
function applyFastKpExchangeBoosts(
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>,
  natalSnapshot: FastNatalPlanetSnapshot[],
): Set<PlanetId> {
  const exchanged = new Set<PlanetId>();
  const allIds = Array.from(profiles.keys());
  const snapById = new Map<PlanetId, FastNatalPlanetSnapshot>(natalSnapshot.map((s) => [s.id, s]));

  const boostHouse = (
    profile: CanonicalKpPlanetProfile,
    house: number,
    rank: 1 | 2 | 3 | 4,
    weight: number,
  ) => {
    const existing = profile.fourStepHierarchy.weightedHouses.find((w) => w.house === house);
    if (existing) {
      if (weight > existing.weight) {
        existing.weight = Number(weight.toFixed(2));
        if (rank < existing.rank) existing.rank = rank;
      }
    } else {
      profile.fourStepHierarchy.weightedHouses.push({
        house,
        rank,
        weight: Number(weight.toFixed(2)),
        viaEmptyHouse: false,
      });
    }
  };

  for (let i = 0; i < allIds.length; i += 1) {
    for (let j = i + 1; j < allIds.length; j += 1) {
      const a = allIds[i];
      const b = allIds[j];
      const pA = profiles.get(a);
      const pB = profiles.get(b);
      if (!pA || !pB) continue;

      // 1. Mutual Nakshatra (Star-Lord) Exchange
      if (pA.starLord === b && pB.starLord === a) {
        const aOcc = pA.kpHouse;
        const bOcc = pB.kpHouse;
        const aOwn = [...pA.ownedHouses];
        const bOwn = [...pB.ownedHouses];
        boostHouse(pA, bOcc, 1, 3.6);
        bOwn.forEach((h) => boostHouse(pA, h, 2, 2.35));
        boostHouse(pB, aOcc, 1, 3.6);
        aOwn.forEach((h) => boostHouse(pB, h, 2, 2.35));
        pA.combinedSignifiedHouses = pA.fourStepHierarchy.weightedHouses.map((w) => w.house);
        pB.combinedSignifiedHouses = pB.fourStepHierarchy.weightedHouses.map((w) => w.house);
        exchanged.add(a);
        exchanged.add(b);
      }

      // 2. Mutual Sign (Rashi) Parivartana (7 classical planets)
      if (a !== 'Rahu' && a !== 'Ketu' && b !== 'Rahu' && b !== 'Ketu') {
        const sA = snapById.get(a);
        const sB = snapById.get(b);
        if (sA && sB && sA.signIndex !== sB.signIndex) {
          if (SIGNS[sA.signIndex].lord === b && SIGNS[sB.signIndex].lord === a) {
            const aOcc = pA.kpHouse;
            const bOcc = pB.kpHouse;
            const aOwn = [...pA.ownedHouses];
            const bOwn = [...pB.ownedHouses];
            boostHouse(pA, bOcc, 2, 2.5);
            bOwn.forEach((h) => boostHouse(pA, h, 3, 2.0));
            boostHouse(pB, aOcc, 2, 2.5);
            aOwn.forEach((h) => boostHouse(pB, h, 3, 2.0));
            pA.combinedSignifiedHouses = pA.fourStepHierarchy.weightedHouses.map((w) => w.house);
            pB.combinedSignifiedHouses = pB.fourStepHierarchy.weightedHouses.map((w) => w.house);
            exchanged.add(a);
            exchanged.add(b);
          }
        }
      }
    }
  }
  return exchanged;
}

export interface BtrEvaluatedPoint {
  offsetMinutes: number;
  localDateIso: string;
  localTime: string;
  lagnaSignIndex: number;
  lagnaSign: string;
  lagnaDegreeFormatted: string;
  lagnaStarLord?: PlanetId;
  lagnaSubLord?: PlanetId;
  lagnaSubSubLord?: PlanetId;
  kpAuditSummary?: string;
  bhavaSandhiCount?: number;
  exactContactHits?: number;
  shoolaHits?: number;
  argalaHits?: number;
  extraDashaHits?: number;
  yogadaCount?: number;
  bphsHits?: number;
  pindaSummary?: string;
  tithiPraveshaHits?: number;
  learnedWeightsApplied?: boolean;
  featureAuditSummary?: string;
  d9SignIndex: number;
  d9Sign: string;
  d10SignIndex: number;
  d10Sign: string;
  d7SignIndex: number;
  d7Sign: string;
  d12SignIndex: number;
  d12Sign: string;
  trainingScore: number;
  holdoutScore: number;
  combinedScore: number;
  componentAverages: {
    dasha: number;
    transit: number;
    vargas: number;
    kp: number;
    chara: number;
  };
  eventMatches: BtrEventMatchDetail[];
}

function getPlanetHouseConnections(
  planet: PlanetId,
  lagnaSignIndex: number,
  planetSignIndices: Record<PlanetId, number>,
): Set<number> {
  const houses = new Set<number>();
  const pSign = planetSignIndices[planet];
  if (pSign !== undefined) {
    houses.add(getWholeSignHouse(pSign, lagnaSignIndex));
  }
  for (let h = 1; h <= 12; h += 1) {
    const signIdx = (lagnaSignIndex + h - 1) % 12;
    if (SIGNS[signIdx].lord === planet) {
      houses.add(h);
    }
  }
  return houses;
}

function planetAspectsHouse(
  planet: PlanetId,
  fromHouse: number,
  targetHouse: number,
): boolean {
  const offsets =
    planet === 'Mars'
      ? [3, 6, 7]
      : planet === 'Jupiter'
        ? [4, 6, 8]
        : planet === 'Saturn'
          ? [2, 6, 9]
          : [6];
  return offsets.some((o) => ((fromHouse - 1 + o) % 12) + 1 === targetHouse);
}

function circularDistDeg(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 360) + 360) % 360);
  return diff > 180 ? 360 - diff : diff;
}

function circularMidpointDeg(a: number, b: number): number {
  const diff = (((b - a) % 360) + 360) % 360;
  return (((a + diff / 2) % 360) + 360) % 360;
}

/** Minimum circular distance from a longitude to any candidate Placidus Bhava boundary. */
function minPlacidusBoundaryDistDeg(lon: number, placidusCusps: number[]): number {
  if (placidusCusps.length < 12) {
    const degInSign = ((lon % 30) + 30) % 30;
    return Math.min(degInSign, 30 - degInSign);
  }
  let minDist = 180;
  for (let i = 0; i < 12; i += 1) {
    const prev = placidusCusps[(i + 11) % 12];
    const curr = placidusCusps[i];
    const startEdge = circularMidpointDeg(prev, curr);
    const d = circularDistDeg(lon, startEdge);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

/** Continuous sub-degree orb bonus (0..1) for major exact transit aspects (0°/60°/90°/120°/180°). */
function exactAspectOrbStrength(
  transitLon: number,
  targetLon: number,
  planet: 'Jupiter' | 'Saturn',
): number {
  const angles = planet === 'Jupiter' ? [0, 120, 180, 240] : [0, 60, 90, 180, 270];
  let bestOrb = 180;
  for (const ang of angles) {
    const orb = circularDistDeg(transitLon, (targetLon + ang) % 360);
    if (orb < bestOrb) bestOrb = orb;
  }
  if (bestOrb > 5.0) return 0;
  return Number((1 - bestOrb / 5.0).toFixed(3));
}

const SHOOLA_RELEVANT_BTR_CATEGORIES = new Set<BtrEventCategory>([
  'accident_injury',
  'vehicle_accident',
  'surgery_hospitalization',
  'health_surgery',
  'chronic_illness_burnout',
  'sudden_crisis_escape',
  'divorce_separation',
  'legal_case_loss',
  'child_loss_crisis',
  'mother_death_loss',
  'father_death_loss',
  'sibling_loss_death',
  'family_member_death',
  'first_spouse_death',
  'second_spouse_death',
  'first_child_death',
  'second_child_death',
  'third_child_death',
  'fourth_child_death',
  'younger_sibling_death',
  'elder_sibling_death',
  'maternal_grandparent_death',
  'paternal_grandparent_death',
]);

function mapBtrCategoryToDomainKey(cat: BtrEventCategory): string {
  if (SHOOLA_RELEVANT_BTR_CATEGORIES.has(cat)) return 'health';
  if (cat.includes('marriage') || cat.includes('engagement') || cat.includes('spouse')) return 'marriage';
  if (cat.includes('career') || cat.includes('business') || cat.includes('promotion') || cat.includes('job')) return 'career';
  if (cat.includes('financial') || cat.includes('wealth') || cat.includes('inheritance')) return 'wealth';
  if (cat.includes('property') || cat.includes('home') || cat.includes('vehicle')) return 'property_home';
  return 'career';
}

/**
 * Deterministic 5-channel scorer for a single candidate birth-time snapshot.
 * Every channel depends genuinely on Ascendant / Placidus Cusps / Divisional Lagnas
 * so shifting birth time produces crisp, astronomically meaningful score profiles.
 */
export function scoreBtrCandidatePoint(params: {
  offsetMinutes: number;
  localDateIso: string;
  localTime: string;
  lagnaSignIndex: number;
  lagnaDegreeFormatted: string;
  ascLon?: number;
  placidusCusps: number[]; // 12 longitudes (H1..H12)
  planetSignIndices: Record<PlanetId, number>;
  planetLongitudes?: Record<PlanetId, number>;
  natalKpSnapshot?: FastNatalPlanetSnapshot[];
  vargaLagnaSigns: Record<BtrVargaId, number>;
  vargaPlanetSigns: Record<BtrVargaId, Record<PlanetId, number>>;
  charaPeriods: Array<{ startMs: number; endMs: number; signIndex: number }>;
  shoolaPeriods?: Array<{ startMs: number; endMs: number; signIndex: number }>;
  karakamsha?: JaiminiKarakamshaInfo;
  atmakarakaNatalSignIndex?: number | null;
  basePlanets?: PlanetPosition[];
  arudhaSignMap?: { AL?: number; UL?: number; A10?: number };
  charaKarakaTieNotes?: string[];
  extraDashaActiveByEventId?: Record<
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
  classicalTools?: JaiminiClassicalToolsBundle | null;
  bphsBaseChart?: CalculationResult;
  ashtakavarga?: AshtakavargaResult;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  eventContexts: BtrEventTransitContext[];
  weights: BtrLockedWeights;
}): BtrEvaluatedPoint {
  const {
    offsetMinutes,
    localDateIso,
    localTime,
    lagnaSignIndex,
    lagnaDegreeFormatted,
    ascLon,
    placidusCusps,
    planetSignIndices,
    planetLongitudes,
    natalKpSnapshot,
    vargaLagnaSigns,
    vargaPlanetSigns,
    charaPeriods,
    shoolaPeriods,
    karakamsha,
    atmakarakaNatalSignIndex,
    basePlanets,
    arudhaSignMap,
    charaKarakaTieNotes,
    extraDashaActiveByEventId,
    classicalTools,
    bphsBaseChart,
    ashtakavarga,
    learnedDomainWeights,
    eventContexts,
    weights,
  } = params;

  // Build candidate minute's true Placidus KP 4-step significator context ONCE per offset
  const kpCtx =
    natalKpSnapshot && natalKpSnapshot.length > 0
      ? buildFastKpCandidateContext(placidusCusps, natalKpSnapshot)
      : null;

  // Apply fast mutual Star-Lord & Sign Parivartana exchange boosts inside candidate KP context
  const kpExchangePartners =
    kpCtx && natalKpSnapshot ? applyFastKpExchangeBoosts(kpCtx.profiles, natalKpSnapshot) : new Set<PlanetId>();

  // Precompute Positional Status (Own-Star / Untenanted / Tenanted) & 12-Cusp CIL matrix summary
  const psByPlanet = new Map<PlanetId, 'Self-Tenanted (Own Star)' | 'Untenanted (Direct)' | 'Tenanted'>();
  let cil12AlignedCount = 0;
  if (kpCtx) {
    for (const [pid, prof] of kpCtx.profiles.entries()) {
      if (prof.starLord === pid) {
        psByPlanet.set(pid, 'Self-Tenanted (Own Star)');
      } else if (prof.fourStepHierarchy.isUntenanted) {
        psByPlanet.set(pid, 'Untenanted (Direct)');
      } else {
        psByPlanet.set(pid, 'Tenanted');
      }
    }
    for (const c of kpCtx.cuspLords) {
      const h = c.house;
      const cslP = kpCtx.profiles.get(c.subLord);
      if (!cslP) continue;
      const posH = [h, ((h - 1 + 4) % 12) + 1, ((h - 1 + 8) % 12) + 1, ((h - 1 + 10) % 12) + 1];
      const negH = [((h - 1 + 11) % 12) + 1, ((h - 1 + 5) % 12) + 1, ((h - 1 + 7) % 12) + 1].filter(
        (x) => !posH.includes(x),
      );
      if (computeWeightedHouseScore(cslP, posH) >= computeWeightedHouseScore(cslP, negH) && computeWeightedHouseScore(cslP, posH) > 0) {
        cil12AlignedCount += 1;
      }
    }
  }

  // Precompute candidate-offset Punarphoo Dosha (Saturn–Moon + 7th CSL link)
  let hasPunarphoo = false;
  if (kpCtx) {
    const moonKp = kpCtx.profiles.get('Moon');
    const satKp = kpCtx.profiles.get('Saturn');
    const c7 = kpCtx.cuspLords[6];
    if (moonKp && satKp) {
      hasPunarphoo =
        moonKp.starLord === 'Saturn' ||
        satKp.starLord === 'Moon' ||
        moonKp.subLord === 'Saturn' ||
        satKp.subLord === 'Moon' ||
        moonKp.kpHouse === satKp.kpHouse ||
        moonKp.natalSignIndex === satKp.natalSignIndex ||
        Boolean(c7 && (c7.subLord === 'Saturn' || c7.subLord === 'Moon') && (c7.starLord === 'Saturn' || c7.starLord === 'Moon'));
    }
  }

  // Precompute candidate-offset Badhaka & Maraka lords from Placidus cusps
  const badhakaHouse = lagnaSignIndex % 3 === 0 ? 11 : lagnaSignIndex % 3 === 1 ? 9 : 7;
  const badhakaLord: PlanetId = resolveKpLords(placidusCusps[badhakaHouse - 1] ?? 0).signLord;
  const marakaLords = new Set<PlanetId>([
    resolveKpLords(placidusCusps[1] ?? 0).signLord,
    resolveKpLords(placidusCusps[6] ?? 0).signLord,
  ]);

  // Precompute candidate-offset Part of Fortune (Fortuna) day/night formula
  const natalSnapById = new Map<PlanetId, FastNatalPlanetSnapshot>(
    (natalKpSnapshot ?? []).map((s) => [s.id, s]),
  );
  const natalAspectPlanets = (natalKpSnapshot ?? []).map((s) => ({ id: s.id, longitude: s.longitude }));

  // Precompute Bhava Sandhi boundary distances for every planet under candidate Placidus cusps
  const sandhiDeliveryByPlanet = new Map<PlanetId, number>();
  let bhavaSandhiCount = 0;
  if (planetLongitudes) {
    for (const pid of Object.keys(planetLongitudes) as PlanetId[]) {
      const dist = minPlacidusBoundaryDistDeg(planetLongitudes[pid], placidusCusps);
      if (dist <= 0.5) {
        sandhiDeliveryByPlanet.set(pid, 0.86);
        bhavaSandhiCount += 1;
      } else if (dist <= 1.5) {
        sandhiDeliveryByPlanet.set(pid, 0.93);
        bhavaSandhiCount += 1;
      } else if (dist <= 3.0) {
        sandhiDeliveryByPlanet.set(pid, 0.97);
      } else {
        sandhiDeliveryByPlanet.set(pid, 1.0);
      }
    }
  }
  const candAscLon = ascLon ?? placidusCusps[0] ?? 0;
  const lagnaEdgeDist = minPlacidusBoundaryDistDeg(candAscLon, placidusCusps);
  const lagnaSandhiClear = lagnaEdgeDist > 1.5;

  const sunNatalLon = planetLongitudes?.Sun ?? natalSnapById.get('Sun')?.longitude;
  const moonNatalLon = planetLongitudes?.Moon ?? natalSnapById.get('Moon')?.longitude;
  let fortunaLon: number | null = null;
  let fortunaLords: ReturnType<typeof resolveKpLords> | null = null;
  if (sunNatalLon !== undefined && moonNatalLon !== undefined && placidusCusps.length === 12) {
    const sunPlacidusHouse = findPlacidusHouse(sunNatalLon, placidusCusps);
    const isDayChart = sunPlacidusHouse >= 7 && sunPlacidusHouse <= 12;
    fortunaLon = normalizeDegrees(
      isDayChart ? candAscLon + moonNatalLon - sunNatalLon : candAscLon + sunNatalLon - moonNatalLon,
    );
    fortunaLords = resolveKpLords(fortunaLon);
  }

  let exactContactHits = 0;
  let shoolaHits = 0;
  let argalaHits = 0;
  let transitRashiArgalaHits = 0;
  let extraDashaHits = 0;
  let derivedLagnaHits = 0;
  let brmHits = 0;
  let dashaGocharaHits = 0;
  let karakamshaHits = 0;
  let bphsHits = 0;
  let tithiPraveshaHits = 0;
  let learnedWeightsApplied = false;

  const natalArgalaInput: Array<{ id: PlanetId; signIndex: number }> = (
    Object.keys(planetSignIndices) as PlanetId[]
  ).map((id) => ({ id, signIndex: planetSignIndices[id] }));

  // Precompute candidate Lagna Yogada strength once per candidate offset (HL/GL shift rapidly with time)
  const yogadas = classicalTools?.yogadas ?? [];
  const hasMaharajaYogada = yogadas.some((y) => y.tier === 'Maharaja Yogada');
  const hasKevalaYogada = yogadas.some((y) => y.tier === 'Kevala Yogada');
  const hasStandardYogada = yogadas.some((y) => y.tier === 'Yogada');
  const sriLagnaObj = classicalTools?.derivedLagnas.find((l) => l.id === 'sri_lagna') ?? null;
  const pakaLagnaObj = classicalTools?.derivedLagnas.find((l) => l.id === 'paka_lagna') ?? null;
  const bhogaLagnaObj = classicalTools?.derivedLagnas.find((l) => l.id === 'bhoga_lagna') ?? null;
  const rudraMarker = classicalTools?.trinityMarkers.find((t) => t.role === 'Rudra') ?? null;
  const maheswaraMarker = classicalTools?.trinityMarkers.find((t) => t.role === 'Maheswara') ?? null;
  const allKlHouses = classicalTools?.allKarakamshaHouses ?? [];

  // Precompute weighted natal Argala summary on candidate Lagna, AL, and UL once per offset
  const lagnaArgalaEntries = computeArgalaForSign(lagnaSignIndex, natalArgalaInput);
  const lagnaArgalaNet = lagnaArgalaEntries.reduce((acc, e) => acc + (e.netWeight ?? 0), 0);
  const lagnaHasShubhaActive = lagnaArgalaEntries.some(
    (e) => e.status === 'Net Active' && e.argalaNature === 'Shubha',
  );
  const alArgalaEntries =
    arudhaSignMap?.AL !== undefined ? computeArgalaForSign(arudhaSignMap.AL, natalArgalaInput) : [];
  const ulArgalaEntries =
    arudhaSignMap?.UL !== undefined ? computeArgalaForSign(arudhaSignMap.UL, natalArgalaInput) : [];

  // Lagna-shifted lightweight CalculationResult view for BPHS functional lordship/yoga rules
  const bphsLagnaChart: CalculationResult | null = bphsBaseChart
    ? {
        ...bphsBaseChart,
        ascendant: { ...bphsBaseChart.ascendant, signIndex: lagnaSignIndex, signName: SIGNS[lagnaSignIndex].english },
        planets: bphsBaseChart.planets.map((p) => ({
          ...p,
          wholeSignHouse: getWholeSignHouse(p.signIndex, lagnaSignIndex),
        })),
      }
    : null;
  const bphsPlanetById = bphsLagnaChart
    ? new Map<PlanetId, PlanetPosition>(bphsLagnaChart.planets.map((p) => [p.id, p]))
    : null;
  const bphsNatureCache = new Map<PlanetId, ReturnType<typeof classifyBphsFunctionalNature>['nature']>();
  const getBphsNature = (pid: PlanetId) => {
    if (!bphsLagnaChart) return null;
    const hit = bphsNatureCache.get(pid);
    if (hit) return hit;
    const nature = classifyBphsFunctionalNature(pid, lagnaSignIndex, bphsLagnaChart).nature;
    bphsNatureCache.set(pid, nature);
    return nature;
  };
  const kendraLordsSet = new Set([1, 4, 7, 10].map((kh) => SIGNS[(lagnaSignIndex + kh - 1) % 12].lord));
  const trikonaLordsSet = new Set([1, 5, 9].map((th) => SIGNS[(lagnaSignIndex + th - 1) % 12].lord));

  // Precompute Pinda Sadhana (Jupiter & Saturn Sodhya Pinda) for this candidate Lagna sign
  const sodhita = ashtakavarga?.sodhita;
  const jupPinda = sodhita?.pindaByPlanet?.Jupiter;
  const satPinda = sodhita?.pindaByPlanet?.Saturn;
  const avgSodhyaPinda =
    jupPinda && satPinda
      ? Math.round((jupPinda.sodhyaPinda + satPinda.sodhyaPinda) / 2)
      : null;
  const sodhitaMeanSav =
    sodhita && sodhita.sodhitaSarva.signs.length === 12
      ? sodhita.sodhitaSarva.signs.reduce((a, b) => a + b, 0) / 12
      : null;
  const pindaSummary =
    jupPinda && satPinda
      ? `Jup R:${jupPinda.rashiPinda}/G:${jupPinda.grahaPinda} · Sat R:${satPinda.rashiPinda}/G:${satPinda.grahaPinda}`
      : undefined;

  const ascInfoFallback = resolveKpLords(placidusCusps[0] ?? 0);
  const lagnaStarLord = kpCtx?.ascStarLord ?? ascInfoFallback.starLord;
  const lagnaSubLord = kpCtx?.ascCsl ?? ascInfoFallback.subLord;
  const lagnaSubSubLord = kpCtx?.ascSsl ?? ascInfoFallback.subSubLord;

  let sslConfirmCount = 0;
  let starSubLockCount = 0;
  let sabotageCount = 0;
  let rpMatchCount = 0;
  let degreeHitEventCount = 0;
  let fortunaMatchCount = 0;
  let psStrongCount = 0;

  const eventMatches: BtrEventMatchDetail[] = eventContexts.map((ctx) => {
    const spec = BTR_EVENT_SPECS[ctx.event.category];
    const targets = spec.targetHouses;

    // 1. Vimshottari Dasha Channel (MD + AD lordships, Dasha-pati Gochara & Bhava Sandhi damping)
    const mdHouses = getPlanetHouseConnections(ctx.activeVimMdLord, lagnaSignIndex, planetSignIndices);
    const adHouses = getPlanetHouseConnections(ctx.activeVimAdLord, lagnaSignIndex, planetSignIndices);
    const mdHits = targets.filter((h) => mdHouses.has(h)).length;
    const adHits = targets.filter((h) => adHouses.has(h)).length;
    let dashaRaw =
      (mdHits > 0 ? 42 + Math.min(18, (mdHits - 1) * 12) : 12) +
      (adHits > 0 ? 32 + Math.min(8, (adHits - 1) * 8) : 6);

    // Dasha-pati Gochara: reward candidate Lagna where active MD/AD lords transit or aspect target houses
    let dashaGocharaHit = false;
    if (ctx.mdTransitSignIndex !== undefined) {
      const mdTrHouse = getWholeSignHouse(ctx.mdTransitSignIndex, lagnaSignIndex);
      if (targets.some((h) => h === mdTrHouse || planetAspectsHouse(ctx.activeVimMdLord, mdTrHouse, h))) {
        dashaRaw += 7;
        dashaGocharaHit = true;
      }
    }
    if (ctx.adTransitSignIndex !== undefined) {
      const adTrHouse = getWholeSignHouse(ctx.adTransitSignIndex, lagnaSignIndex);
      if (targets.some((h) => h === adTrHouse || planetAspectsHouse(ctx.activeVimAdLord, adTrHouse, h))) {
        dashaRaw += 5;
        dashaGocharaHit = true;
      }
    }
    if (dashaGocharaHit) dashaGocharaHits += 1;

    // BPHS Functional Lordship, Raja Yoga pairing & Panchadha Maitri (Lagna-sensitive)
    let bphsToken = '';
    if (bphsLagnaChart && bphsPlanetById) {
      const mdNature = getBphsNature(ctx.activeVimMdLord);
      const adNature = getBphsNature(ctx.activeVimAdLord);
      const isAdverse =
        SHOOLA_RELEVANT_BTR_CATEGORIES.has(ctx.event.category) ||
        ctx.event.category.includes('loss') ||
        ctx.event.category.includes('divorce') ||
        ctx.event.category.includes('bankrupt') ||
        ctx.event.category.includes('demotion');
      let bphsDelta = 0;
      if (isAdverse) {
        if (mdNature === 'Functional Malefic' || mdNature === 'Maraka / Vigilance Lord') bphsDelta += 3;
        if (adNature === 'Functional Malefic' || adNature === 'Maraka / Vigilance Lord') bphsDelta += 2;
      } else {
        if (mdNature === 'Yogakaraka') bphsDelta += 4;
        else if (mdNature === 'Functional Benefic') bphsDelta += 2;
        if (adNature === 'Yogakaraka') bphsDelta += 3;
        else if (adNature === 'Functional Benefic') bphsDelta += 2;
      }
      const rajaPair =
        (kendraLordsSet.has(ctx.activeVimMdLord) && trikonaLordsSet.has(ctx.activeVimAdLord)) ||
        (trikonaLordsSet.has(ctx.activeVimMdLord) && kendraLordsSet.has(ctx.activeVimAdLord));
      if (rajaPair && !isAdverse) bphsDelta += 3;
      const mdPos = bphsPlanetById.get(ctx.activeVimMdLord);
      const adPos = bphsPlanetById.get(ctx.activeVimAdLord);
      if (mdPos && adPos) {
        const rel = computePanchadhaRelationship(mdPos, adPos);
        if (rel.startsWith('Adhi Mitra') || rel.startsWith('Mitra')) {
          bphsDelta += isAdverse ? -1 : 2;
        } else if (rel.startsWith('Adhi Shatru') || rel.startsWith('Shatru')) {
          bphsDelta += isAdverse ? 2 : -2;
        }
      }
      if (bphsDelta > 0) bphsHits += 1;
      dashaRaw += Math.max(-4, Math.min(8, bphsDelta));
      bphsToken = ` · BPHS ${bphsDelta >= 0 ? `+${bphsDelta}` : bphsDelta}`;
    }

    // Bhava Sandhi damping for active MD/AD lords under candidate Placidus boundaries
    const mdSandhiFactor = sandhiDeliveryByPlanet.get(ctx.activeVimMdLord) ?? 1.0;
    const adSandhiFactor = sandhiDeliveryByPlanet.get(ctx.activeVimAdLord) ?? 1.0;
    const dashaScore = Math.max(
      5,
      Math.min(100, Math.round(dashaRaw * (mdSandhiFactor * 0.6 + adSandhiFactor * 0.4))),
    );

    // 2. Transit Channel (K.N. Rao Double Transit + Exact Contact Orb Proximity to Candidate Ascendant & Event Cusp)
    const jupHouse = getWholeSignHouse(ctx.jupiterSignIndex, lagnaSignIndex);
    const satHouse = getWholeSignHouse(ctx.saturnSignIndex, lagnaSignIndex);
    const jupHits = targets.some((h) => h === jupHouse || planetAspectsHouse('Jupiter', jupHouse, h));
    const satHits = targets.some((h) => h === satHouse || planetAspectsHouse('Saturn', satHouse, h));
    let exactOrbBonus = 0;
    if (ctx.jupiterLon !== undefined || ctx.saturnLon !== undefined) {
      const eventCuspLon = placidusCusps[spec.kpCuspHouse - 1] ?? candAscLon;
      const jupOrb =
        ctx.jupiterLon !== undefined
          ? Math.max(
              exactAspectOrbStrength(ctx.jupiterLon, candAscLon, 'Jupiter'),
              exactAspectOrbStrength(ctx.jupiterLon, eventCuspLon, 'Jupiter'),
            )
          : 0;
      const satOrb =
        ctx.saturnLon !== undefined
          ? Math.max(
              exactAspectOrbStrength(ctx.saturnLon, candAscLon, 'Saturn'),
              exactAspectOrbStrength(ctx.saturnLon, eventCuspLon, 'Saturn'),
            )
          : 0;
      const bestOrb = Math.max(jupOrb, satOrb);
      if (bestOrb > 0) {
        exactOrbBonus = Math.round(bestOrb * 10);
        if (bestOrb >= 0.4) exactContactHits += 1;
      }
    }
    // Pinda Sadhana & Sodhita SAV target-house transit efficacy (cached per Lagna sign)
    let pindaDelta = 0;
    if (avgSodhyaPinda !== null) {
      pindaDelta += avgSodhyaPinda >= 160 ? 3 : avgSodhyaPinda <= 85 ? -3 : 0;
    }
    if (sodhita && sodhitaMeanSav !== null && targets.length > 0) {
      const targetAvg =
        targets.reduce(
          (sum, h) => sum + (sodhita.sodhitaSarva.signs[(lagnaSignIndex + h - 1) % 12] ?? 0),
          0,
        ) / targets.length;
      if (targetAvg >= sodhitaMeanSav + 2.5) pindaDelta += 2;
      else if (targetAvg <= sodhitaMeanSav - 2.5) pindaDelta -= 2;
    }

    // Tithi Pravesha fine-pass tie-breaker (candidate offset shifts TP Ascendant ~1° per 4m)
    let tpDelta = 0;
    let tpToken = '';
    if (ctx.tithiPravesha) {
      const tp = ctx.tithiPravesha;
      const candTpAscLon = (((tp.tpAscLon + offsetMinutes * 0.25) % 360) + 360) % 360;
      const candTpAscSign = Math.floor(candTpAscLon / 30) % 12;
      const vaaraHouseFromTp = getWholeSignHouse(tp.vaaraLordSignIndex, candTpAscSign);
      const vaaraHouseFromNatal = getWholeSignHouse(tp.vaaraLordSignIndex, lagnaSignIndex);
      const hitsFromTp = targets.some(
        (h) => h === vaaraHouseFromTp || planetAspectsHouse(tp.vaaraLord, vaaraHouseFromTp, h),
      );
      const hitsFromNatal = targets.some(
        (h) =>
          h === vaaraHouseFromNatal || planetAspectsHouse(tp.vaaraLord, vaaraHouseFromNatal, h),
      );
      if (hitsFromTp) tpDelta += 3;
      if (hitsFromNatal) tpDelta += 2;
      if (tp.agreementLevel === 'Aligned' && (hitsFromTp || hitsFromNatal)) tpDelta += 2;
      else if (tp.agreementLevel === 'Divergent') tpDelta -= 2;
      if (hitsFromTp || hitsFromNatal) {
        tithiPraveshaHits += 1;
        tpToken = ` · TP ${tp.vaaraLord} H${vaaraHouseFromTp}`;
      }
    }

    const transitScore = Math.max(
      5,
      Math.min(
        100,
        (jupHits && satHits ? 90 : jupHits ? 58 : satHits ? 50 : 16) +
          exactOrbBonus +
          pindaDelta +
          tpDelta,
      ),
    );

    // 3. Divisional Varga Channel (D-9 / D-10 / D-7 / D-12 Lagna & MD/AD lord alignment in target Varga)
    const vargaLagna = vargaLagnaSigns[spec.vargaId];
    const vargaPlanets = vargaPlanetSigns[spec.vargaId];
    const mdVargaHouse = getWholeSignHouse(vargaPlanets[ctx.activeVimMdLord], vargaLagna);
    const adVargaHouse = getWholeSignHouse(vargaPlanets[ctx.activeVimAdLord], vargaLagna);
    const karakaVargaHit = spec.karakas.some((k) => {
      const kh = getWholeSignHouse(vargaPlanets[k], vargaLagna);
      return [1, 4, 5, 7, 9, 10, 11].includes(kh);
    });
    const vargaCoreHouses = [1, 5, 7, 9, 10, 11, ...targets];
    const mdVargaHit = vargaCoreHouses.includes(mdVargaHouse);
    const adVargaHit = vargaCoreHouses.includes(adVargaHouse);
    const vargasScore = Math.min(
      100,
      (mdVargaHit ? 42 : 12) + (adVargaHit ? 36 : 10) + (karakaVargaHit ? 22 : 4),
    );

    // 4. Classical KP Channel (Placidus 4-Step Hierarchy, Cusp CSL + SSL Tie-Breaker,
    //    Tenant-Landlord Occupancy, 2-Step Node Agents, Denial Matrix, Cuspal Interlinks,
    //    Fruitful/Barren Sign, & Event-Day Star-Sub-SSL / Moon Go-Ahead Confirmation)
    const cuspLon = placidusCusps[spec.kpCuspHouse - 1] ?? 0;
    const cuspInfo = resolveKpLords(cuspLon);
    let kpScore: number;
    let kpBreakdown: BtrEventKpBreakdown | undefined;

    if (kpCtx) {
      const negationHouses = getBtrNegationHouses(ctx.event.category, spec.kpCuspHouse).filter(
        (h) => !targets.includes(h),
      );
      const cslProfile = kpCtx.profiles.get(cuspInfo.subLord);
      const sslProfile = kpCtx.profiles.get(cuspInfo.subSubLord);
      const starProfile = kpCtx.profiles.get(cuspInfo.starLord);

      // (a) 4-Step Weighted CSL Promise vs Denial Matrix
      const cslPosW = cslProfile ? computeWeightedHouseScore(cslProfile, targets) : 0;
      const cslNegW = cslProfile ? computeWeightedHouseScore(cslProfile, negationHouses) : 0;
      const starPosW = starProfile ? computeWeightedHouseScore(starProfile, targets) : 0;

      // (b) Sub-Minute Cusp SSL Tie-Breaker (shifts every ~15–60 seconds of birth time!)
      const sslPosW = sslProfile ? computeWeightedHouseScore(sslProfile, targets) : 0;
      const sslNegW = sslProfile ? computeWeightedHouseScore(sslProfile, negationHouses) : 0;
      const sslVerdict: BtrEventKpBreakdown['sslVerdict'] =
        sslPosW > 0 && sslPosW >= sslNegW
          ? 'Confirming'
          : sslNegW > sslPosW && sslPosW === 0
            ? 'Negating'
            : 'Mixed';
      if (sslVerdict === 'Confirming') sslConfirmCount += 1;

      // (c) Tenant-Landlord Occupancy Check on Event Primary Cusp
      const cuspOccupants = kpCtx.occupantsByHouse.get(spec.kpCuspHouse) ?? [];
      const tenantLandlordStatus: BtrEventKpBreakdown['tenantLandlordStatus'] =
        cuspOccupants.length === 0 ? 'Empty — Lord Primary' : 'Occupied — Tenants Primary';

      // (d) Cuspal Interlinks (Ascendant CSL + Moon Sub-Lord + Event Cusp CSL)
      const interlink = evaluateCuspalInterlinks({
        domainId: ctx.event.category,
        primaryCusp: spec.kpCuspHouse,
        formulaHouses: targets,
        negationHouses,
        ascCsl: kpCtx.ascCsl,
        moonSubLord: kpCtx.moonSubLord,
        domainCsl: cuspInfo.subLord,
        profiles: kpCtx.profiles,
      });
      if (interlink.status === 'Self-Sabotage Loop') sabotageCount += 1;

      // (e) Fruitful vs Barren Sign Check on Candidate Cusp
      const signNature = evaluateKpSignNature(cuspInfo.signIndex);
      const fertilityDelta = FERTILITY_SENSITIVE_BTR_CATEGORIES.has(ctx.event.category)
        ? signNature.fertility === 'Fruitful'
          ? 4
          : signNature.fertility === 'Barren / Slow Yield'
            ? -4
            : 0
        : 0;

      // (f) 4-Step Event-Day Dasha (MD / AD / PD) Alignment with Swa-Bhukti Mirror & Dual-Lordship Filters
      const mdProf = kpCtx.profiles.get(ctx.activeVimMdLord);
      const adProf = kpCtx.profiles.get(ctx.activeVimAdLord);
      const pdProf = ctx.activeVimPdLord ? kpCtx.profiles.get(ctx.activeVimPdLord) : undefined;
      const isSwaBhukti = Boolean(ctx.activeVimPdLord && ctx.activeVimMdLord === ctx.activeVimAdLord);
      const hasDualLordship = Boolean(
        mdProf &&
          computeWeightedHouseScore(mdProf, [2, 6, 10, 11]) >= 2.0 &&
          computeWeightedHouseScore(mdProf, [8, 12]) >= 2.0,
      );
      const wMd = isSwaBhukti && hasDualLordship ? 0.3 : hasDualLordship ? 0.35 : isSwaBhukti ? 0.4 : 0.45;
      const wAd = isSwaBhukti && hasDualLordship ? 0.4 : hasDualLordship ? 0.45 : isSwaBhukti ? 0.25 : 0.35;
      const wPd = isSwaBhukti && hasDualLordship ? 0.3 : hasDualLordship ? 0.2 : isSwaBhukti ? 0.35 : 0.2;
      const swaBhuktiDualNote =
        isSwaBhukti && hasDualLordship
          ? 'Swa-Bhukti + Dual-Lordship'
          : isSwaBhukti
            ? 'Swa-Bhukti (PD tilt)'
            : hasDualLordship
              ? 'Dual-Lordship (AD tilt)'
              : undefined;

      const dashaPosW =
        (mdProf ? computeWeightedHouseScore(mdProf, targets) * wMd : 0) +
        (adProf ? computeWeightedHouseScore(adProf, targets) * wAd : 0) +
        (pdProf ? computeWeightedHouseScore(pdProf, targets) * wPd : 0);

      // (g) Strict Event-Day Star-Sub-SSL Transit Lock (all 8 non-Moon drivers) & Moon Go-Ahead
      const eventSignificators = new Set<PlanetId>();
      for (const [pid, prof] of kpCtx.profiles.entries()) {
        const pPos = computeWeightedHouseScore(prof, targets);
        const pNeg = computeWeightedHouseScore(prof, negationHouses);
        if (pPos >= 3.0 && pPos > pNeg) {
          eventSignificators.add(pid);
        }
      }
      const activeEventLords = [
        ctx.activeVimMdLord,
        ctx.activeVimAdLord,
        ...(ctx.activeVimPdLord ? [ctx.activeVimPdLord] : []),
      ];
      const cuspKeyLords = new Set<PlanetId>([cuspInfo.subLord, cuspInfo.subSubLord]);

      const transitStarSubLocked = Boolean(
        ctx.eventTransitLords?.some((tr) => {
          const starSig = eventSignificators.has(tr.starLord);
          const subSig = eventSignificators.has(tr.subLord);
          const locksDashaOrCusp =
            activeEventLords.includes(tr.starLord) ||
            activeEventLords.includes(tr.subLord) ||
            cuspKeyLords.has(tr.starLord) ||
            cuspKeyLords.has(tr.subLord);
          return starSig && subSig && locksDashaOrCusp;
        }),
      );
      if (transitStarSubLocked) starSubLockCount += 1;

      const moonGoAheadMatched = Boolean(
        ctx.eventMoonLords &&
          eventSignificators.has(ctx.eventMoonLords.starLord) &&
          (activeEventLords.includes(ctx.eventMoonLords.subLord) ||
            cuspKeyLords.has(ctx.eventMoonLords.subLord) ||
            (eventSignificators.has(ctx.eventMoonLords.subLord) &&
              eventSignificators.has(ctx.eventMoonLords.subSubLord))),
      );

      // (h) Candidate Ascendant CSL/SSL Resonance with Strong Event Significators or Active Lords
      const lagnaResonance =
        eventSignificators.has(kpCtx.ascCsl) ||
        activeEventLords.includes(kpCtx.ascCsl) ||
        eventSignificators.has(kpCtx.ascSsl)
          ? 5
          : 0;

      // (i) Positional Status (PS) of Event CSL
      const cslPositionalStatus = psByPlanet.get(cuspInfo.subLord) ?? 'Tenanted';
      const psDelta =
        cslPositionalStatus === 'Self-Tenanted (Own Star)'
          ? 4
          : cslPositionalStatus === 'Untenanted (Direct)'
            ? 3
            : 0;
      if (psDelta > 0) psStrongCount += 1;

      // (j) Star-Exchange / Sign Parivartana Participation Flag (house boosts already applied to profiles)
      const exchangeApplied =
        kpExchangePartners.has(cuspInfo.subLord) ||
        kpExchangePartners.has(ctx.activeVimMdLord) ||
        kpExchangePartners.has(ctx.activeVimAdLord);

      // (k) Event-Day KP Ruling Planets (RP) Verification (includes Lagna/Moon SSLs, retro-star exclusions & node substitutes)
      let rpMatched = false;
      let rpDelta = 0;
      if (ctx.eventRpFilteredSet && ctx.eventRpFilteredSet.length > 0) {
        const rpSet = new Set<PlanetId>(ctx.eventRpFilteredSet);
        const cslRpHit = rpSet.has(cuspInfo.subLord) || rpSet.has(cuspInfo.subSubLord);
        const lagnaRpHit =
          rpSet.has(lagnaStarLord) || rpSet.has(lagnaSubLord) || rpSet.has(lagnaSubSubLord);
        rpMatched = cslRpHit || lagnaRpHit;
        if (rpMatched) {
          rpMatchCount += 1;
          rpDelta = Math.min(5, (cslRpHit ? 4 : 0) + (lagnaRpHit ? 2 : 0));
        }
      }

      // (l) Western / KP Degree Aspects (Natal) & Transit Degree Hits onto Candidate Cusp & CSL
      const isAdverseEvent =
        SHOOLA_RELEVANT_BTR_CATEGORIES.has(ctx.event.category) ||
        ctx.event.category === 'legal_case_loss' ||
        ctx.event.category === 'job_loss_setback' ||
        ctx.event.category === 'financial_loss';
      let degreeAspectHitCount = 0;
      let transitDegreeHitCount = 0;
      let degreeAspectDelta = 0;
      if (natalAspectPlanets.length > 0) {
        const natalHits = evaluateKpDegreeAspects({
          targetLon: cuspLon,
          targetLabel: `H${spec.kpCuspHouse}`,
          planets: natalAspectPlanets,
          isTransit: false,
        });
        degreeAspectHitCount = natalHits.length;
        for (const h of natalHits.slice(0, 3)) {
          if (h.nature === 'Supportive') degreeAspectDelta += isAdverseEvent ? -1 : 1.5;
          else if (h.nature === 'Tense') degreeAspectDelta += isAdverseEvent ? 1.5 : -1;
        }
      }
      const evTransitList: Array<{ id: PlanetId; longitude: number }> = [];
      if (ctx.eventTransitLongitudes) {
        for (const pid of Object.keys(ctx.eventTransitLongitudes) as PlanetId[]) {
          const lon = ctx.eventTransitLongitudes[pid];
          if (lon !== undefined) evTransitList.push({ id: pid, longitude: lon });
        }
      }
      if (evTransitList.length > 0) {
        const trCuspHits = evaluateKpDegreeAspects({
          targetLon: cuspLon,
          targetLabel: `H${spec.kpCuspHouse}`,
          planets: evTransitList,
          isTransit: true,
        });
        const cslSnap = natalSnapById.get(cuspInfo.subLord);
        const trCslHits = cslSnap
          ? evaluateKpDegreeAspects({
              targetLon: cslSnap.longitude,
              targetLabel: cuspInfo.subLord,
              planets: evTransitList,
              isTransit: true,
            })
          : [];
        transitDegreeHitCount = trCuspHits.length + trCslHits.length;
        for (const h of [...trCuspHits.slice(0, 2), ...trCslHits.slice(0, 2)]) {
          if (h.nature === 'Supportive') degreeAspectDelta += isAdverseEvent ? -1 : 2;
          else if (h.nature === 'Tense') degreeAspectDelta += isAdverseEvent ? 2 : -1;
        }
      }
      if (degreeAspectHitCount > 0 || transitDegreeHitCount > 0) {
        degreeHitEventCount += 1;
      }
      const clampedDegreeDelta = Math.max(-5, Math.min(6, Math.round(degreeAspectDelta)));

      // (m) Punarphoo Dosha (Saturn–Moon) for marriage, commitment & delay/re-negotiation categories
      let punarphooApplied = false;
      let punarphooDelta = 0;
      if (hasPunarphoo && PUNARPHOO_DELAY_PASS_CATEGORIES.has(ctx.event.category)) {
        punarphooApplied = true;
        punarphooDelta = 2;
      } else if (hasPunarphoo && PUNARPHOO_COMMITMENT_CATEGORIES.has(ctx.event.category)) {
        punarphooApplied = true;
        punarphooDelta = -1;
      }

      // (n) Badhaka & Maraka rules (non-fatalistic confirmation for obstacle/health/litigation/bereavement events)
      let badhakaMarakaApplied = false;
      let badhakaMarakaDelta = 0;
      const isBadhakaCategory =
        SHOOLA_RELEVANT_BTR_CATEGORIES.has(ctx.event.category) ||
        BADHAKA_MARAKA_EXTRA_CATEGORIES.has(ctx.event.category);
      if (isBadhakaCategory) {
        const eventKeyLords: PlanetId[] = [cuspInfo.subLord, cuspInfo.subSubLord, ...activeEventLords];
        if (eventKeyLords.some((p) => p === badhakaLord || marakaLords.has(p))) {
          badhakaMarakaApplied = true;
          badhakaMarakaDelta = 4;
        }
      }

      // (o) Part of Fortune (Fortuna) Transit Degree Hit or CSL/Dasha Lord Resonance
      let fortunaMatched = false;
      let fortunaDelta = 0;
      if (fortunaLon !== null && fortunaLords) {
        const lordLinked =
          fortunaLords.starLord === cuspInfo.subLord ||
          fortunaLords.subLord === cuspInfo.subLord ||
          activeEventLords.includes(fortunaLords.starLord) ||
          activeEventLords.includes(fortunaLords.subLord);
        const transitHit = evTransitList.some((tr) => {
          const dist = angularDistance(tr.longitude, fortunaLon!);
          return [0, 60, 90, 120, 180].some(
            (ang) => Math.abs(dist - ang) <= (ang === 0 || ang === 180 ? 3.5 : 2.5),
          );
        });
        if (lordLinked || transitHit) {
          fortunaMatched = true;
          fortunaDelta = 4;
          fortunaMatchCount += 1;
        }
      }

      // (p) KP Delivery Modifiers (Natal Retrograde / Combustion / Graha Yuddha defeat)
      let deliveryPenalty = 0;
      const isDelayOrChronic =
        PUNARPHOO_DELAY_PASS_CATEGORIES.has(ctx.event.category) ||
        ctx.event.category === 'chronic_illness_burnout' ||
        ctx.event.category === 'return_to_homeland';
      const isNode = (p: PlanetId) => p === 'Rahu' || p === 'Ketu';
      if (cslProfile && !isNode(cuspInfo.subLord)) {
        if (cslProfile.isNatalRetrograde && !isDelayOrChronic) deliveryPenalty += 2;
        if (cslProfile.isNatalCombust) deliveryPenalty += 2;
        if (cslProfile.isNatalWarDefeated) deliveryPenalty += 2;
      }
      if (mdProf && !isNode(ctx.activeVimMdLord)) {
        if (mdProf.isNatalCombust) deliveryPenalty += 1;
        if (mdProf.isNatalWarDefeated) deliveryPenalty += 1;
      }
      if (adProf && !isNode(ctx.activeVimAdLord)) {
        if (adProf.isNatalCombust) deliveryPenalty += 1;
        if (adProf.isNatalWarDefeated) deliveryPenalty += 1;
      }
      const deliveryModifierPenalty = Math.min(6, deliveryPenalty);

      // Combine all classical KP BTR components into a crisp 0..100 score
      const cslBase = cslPosW > 0 ? Math.min(44, Math.round(22 + cslPosW * 4.0)) : 8;
      const starBoost = starPosW > 0 ? Math.min(11, Math.round(4 + starPosW * 1.3)) : 0;
      const sslDelta =
        sslVerdict === 'Confirming' ? 12 : sslVerdict === 'Negating' ? -12 : 3;
      const denialPenalty =
        cslNegW > cslPosW ? Math.min(18, Math.round((cslNegW - cslPosW) * 3.2)) : Math.min(6, Math.round(cslNegW * 0.8));
      const interlinkDelta =
        interlink.status === 'Aligned' ? 5 : interlink.status === 'Self-Sabotage Loop' ? -11 : -3;
      const dashaPlacidusBoost = Math.min(13, Math.round(dashaPosW * 2.1));
      const transitBoost = (transitStarSubLocked ? 7 : 0) + (moonGoAheadMatched ? 5 : 0);

      kpScore = Math.max(
        5,
        Math.min(
          100,
          Math.round(
            cslBase +
              starBoost +
              sslDelta +
              interlinkDelta +
              fertilityDelta +
              dashaPlacidusBoost +
              transitBoost +
              lagnaResonance +
              psDelta +
              rpDelta +
              clampedDegreeDelta +
              punarphooDelta +
              badhakaMarakaDelta +
              fortunaDelta -
              denialPenalty -
              deliveryModifierPenalty,
          ),
        ),
      );

      const noteParts: string[] = [
        `CSL ${cuspInfo.subLord} (+${cslPosW.toFixed(1)} / −${cslNegW.toFixed(1)})`,
        `SSL ${cuspInfo.subSubLord} (${sslVerdict})`,
        interlink.status,
      ];
      if (cslPositionalStatus !== 'Tenanted') noteParts.push(cslPositionalStatus);
      if (rpMatched) noteParts.push('RP ✓');
      if (transitStarSubLocked) noteParts.push('Star–Sub Gochara ✓');
      if (moonGoAheadMatched) noteParts.push('Moon Go-Ahead ✓');
      if (transitDegreeHitCount > 0) noteParts.push(`TrHit ${transitDegreeHitCount}`);
      if (fortunaMatched) noteParts.push('Fortuna ✓');
      if (exchangeApplied) noteParts.push('Exchange ✓');
      if (punarphooApplied) noteParts.push('Punarphoo');
      if (badhakaMarakaApplied) noteParts.push('Badhaka/Maraka');
      if (swaBhuktiDualNote) noteParts.push(swaBhuktiDualNote);
      if (deliveryModifierPenalty > 0) noteParts.push(`Deliv −${deliveryModifierPenalty}`);

      kpBreakdown = {
        cuspHouse: spec.kpCuspHouse,
        csl: cuspInfo.subLord,
        ssl: cuspInfo.subSubLord,
        sslVerdict,
        cslPositiveWeight: Number(cslPosW.toFixed(2)),
        cslNegationWeight: Number(cslNegW.toFixed(2)),
        tenantLandlordStatus,
        cuspalInterlinkStatus: interlink.status,
        transitStarSubLocked,
        moonGoAheadMatched,
        signFertility: signNature.fertility,
        cslPositionalStatus,
        rpMatched,
        degreeAspectHitCount,
        transitDegreeHitCount,
        punarphooApplied,
        badhakaMarakaApplied,
        fortunaMatched,
        exchangeApplied,
        deliveryModifierPenalty: deliveryModifierPenalty > 0 ? deliveryModifierPenalty : undefined,
        swaBhuktiDualNote,
        note: noteParts.join(' · '),
      };
    } else {
      // Lightweight fallback when called directly without natalKpSnapshot
      const subLordHouses = getPlanetHouseConnections(
        cuspInfo.subLord,
        lagnaSignIndex,
        planetSignIndices,
      );
      const starLordHouses = getPlanetHouseConnections(
        cuspInfo.starLord,
        lagnaSignIndex,
        planetSignIndices,
      );
      const subMatches = targets.filter((h) => subLordHouses.has(h)).length;
      const starMatches = targets.filter((h) => starLordHouses.has(h)).length;
      kpScore = Math.min(
        100,
        (subMatches > 0 ? 55 + Math.min(20, (subMatches - 1) * 15) : 14) +
          (starMatches > 0 ? 25 : 6),
      );
    }

    // 5. Jaimini Chara Dasha Channel (+ dual lordship, Argala weighting, live transit Rashi Drishti/Argala,
    //    6 extra Rashi Dashas, all 12 KL houses, Sri/Paka/Bhoga Lagnas, BRM markers, Yogadas & Shoola)
    const activeChara = charaPeriods.find(
      (p) => ctx.eventMs >= p.startMs && ctx.eventMs < p.endMs,
    );
    let charaScore = 30;
    const jaiminiBonusTags: string[] = [];
    let jaiminiExtraBonus = 0;
    const evCat = ctx.event.category;
    const evDomain = mapBtrCategoryToDomainKey(evCat);
    const isWealthOrCareer =
      evDomain === 'wealth' ||
      evDomain === 'career' ||
      evCat === 'public_award_recognition' ||
      evCat === 'govt_service_authority';
    const isMarriage = evDomain === 'marriage';
    const isHealthOrCrisis = SHOOLA_RELEVANT_BTR_CATEGORIES.has(evCat);
    const isSpiritualOrStudy =
      evCat === 'education_award' ||
      evCat === 'competitive_exam_success' ||
      evCat === 'foreign_study_education';
    const isSuddenOrMove =
      evCat === 'property_relocation' ||
      evCat === 'property_sale_moveout' ||
      evCat === 'foreign_travel' ||
      evCat === 'visa_pr_citizenship' ||
      evCat === 'return_to_homeland';

    if (activeChara) {
      const charaHouse = getWholeSignHouse(activeChara.signIndex, lagnaSignIndex);
      const charaLord = basePlanets
        ? resolveJaiminiSignLord(activeChara.signIndex, basePlanets).lord
        : SIGNS[activeChara.signIndex].lord;
      const charaLordHouses = getPlanetHouseConnections(
        charaLord,
        lagnaSignIndex,
        planetSignIndices,
      );
      const signDirect = targets.includes(charaHouse) || [1, 5, 9, 10].includes(charaHouse);
      const lordDirect = targets.some((h) => charaLordHouses.has(h));
      charaScore = signDirect && lordDirect ? 88 : signDirect ? 64 : lordDirect ? 52 : 20;

      // 5a. Dignity-weighted Shubha vs Papa Argala onto active Chara MD sign & Lagna
      const mdArgala = computeArgalaForSign(activeChara.signIndex, natalArgalaInput);
      const mdShubhaNet = mdArgala.some(
        (e) => e.status === 'Net Active' && e.argalaNature === 'Shubha' && (e.netWeight ?? 0) > 0,
      );
      const mdPapaHeavy = mdArgala.some(
        (e) => e.status === 'Net Active' && e.argalaNature === 'Papa' && (e.netWeight ?? 0) >= 1.2,
      );
      const refArudhaActive = isMarriage
        ? ulArgalaEntries.some((e) => e.status === 'Net Active' && e.argalaNature === 'Shubha')
        : isWealthOrCareer
          ? alArgalaEntries.some((e) => e.status === 'Net Active' && e.argalaNature === 'Shubha')
          : false;
      if (mdShubhaNet || lagnaHasShubhaActive || refArudhaActive) {
        jaiminiExtraBonus += mdShubhaNet ? 2 : 1;
        if (refArudhaActive) jaiminiExtraBonus += 1;
        argalaHits += 1;
        jaiminiBonusTags.push('Arg+');
      } else if (mdPapaHeavy && lagnaArgalaNet < -0.5) {
        jaiminiExtraBonus -= 2;
      }

      // 5b. Live transit Rashi Drishti & transit Argala onto active Chara MD, AL, UL, and KL
      if (ctx.transitPlanets && ctx.transitPlanets.length > 0) {
        const focusSignIdx = isMarriage && arudhaSignMap?.UL !== undefined
          ? arudhaSignMap.UL
          : isWealthOrCareer && arudhaSignMap?.AL !== undefined
            ? arudhaSignMap.AL
            : activeChara.signIndex;
        const focusAspects = new Set(getJaiminiRashiAspectTargets(focusSignIdx));
        const liveOccOrAsp = ctx.transitPlanets.filter(
          (tp) =>
            (tp.id === 'Jupiter' || tp.id === 'Saturn' || tp.id === 'Rahu' || tp.id === 'Ketu') &&
            (tp.signIndex === focusSignIdx || focusAspects.has(tp.signIndex)),
        );
        const trArgala = computeArgalaForSign(focusSignIdx, ctx.transitPlanets);
        const trNet = trArgala
          .filter((e) => e.argalaHouseOffset === 2 || e.argalaHouseOffset === 4 || e.argalaHouseOffset === 11)
          .reduce((s, e) => s + (e.netWeight ?? 0), 0);
        if (liveOccOrAsp.length >= 2 || trNet > 0.75) {
          jaiminiExtraBonus += liveOccOrAsp.length >= 2 && trNet > 0.75 ? 3 : 2;
          transitRashiArgalaHits += 1;
          jaiminiBonusTags.push('TrRD');
        }
      }
    }

    // 5c. Karakamsha / Atmakaraka transit activation + all 12 KL houses alignment
    if (karakamsha) {
      const klAct = evaluateKarakamshaTransitActivation({
        karakamsha,
        atmakarakaNatalSignIndex: atmakarakaNatalSignIndex ?? null,
        jupiterTransitSignIndex: ctx.jupiterSignIndex,
        saturnTransitSignIndex: ctx.saturnSignIndex,
        domainId: evDomain,
      });
      const lagnaFromKl = getWholeSignHouse(lagnaSignIndex, karakamsha.karakamshaSignIndex);
      const klLagnaBonus = [1, 5, 7, 9, 10].includes(lagnaFromKl) ? 4 : 0;
      charaScore += Math.max(-4, Math.min(6, Math.round(klAct.scoreDelta * 0.5))) + klLagnaBonus;

      // Check domain-specific houses among all 12 KL houses (omitted 2/3/4/6/7/8/11 now included)
      if (allKlHouses.length === 12) {
        const domainKlOffsets = isMarriage
          ? [7, 2]
          : isWealthOrCareer
            ? [2, 10, 11]
            : isHealthOrCrisis
              ? [6, 8]
              : isSpiritualOrStudy
                ? [4, 5, 9, 12]
                : [3, 4, 11];
        const klOccupied = domainKlOffsets.some((off) =>
          allKlHouses.some(
            (h) => h.houseOffset === off && (h.planetsD9.length > 0 || h.planetsD1.length > 0),
          ),
        );
        if (klOccupied && domainKlOffsets.includes(lagnaFromKl)) {
          jaiminiExtraBonus += 2;
        }
      }
      if (klAct.hasStrongActivation || klLagnaBonus > 0) karakamshaHits += 1;
    }

    // 5d. Additional 6 Jaimini Rashi Dashas (Sudasa, Mandooka, Drig, Trikona, Sthira, Niryana Shoola)
    const activeExtra = extraDashaActiveByEventId?.[ctx.event.id];
    if (activeExtra) {
      let extraHit = false;
      const checkSign = (signIdx: number | null | undefined, allowedHouses: number[]) => {
        if (signIdx === null || signIdx === undefined) return false;
        const h = getWholeSignHouse(signIdx, lagnaSignIndex);
        return targets.includes(h) || allowedHouses.includes(h);
      };
      if (isWealthOrCareer && checkSign(activeExtra.sudasaMdSign, [1, 2, 5, 9, 10, 11])) {
        jaiminiExtraBonus += 3;
        extraHit = true;
        jaiminiBonusTags.push('Sudasa');
      }
      if ((isMarriage || isWealthOrCareer || isSpiritualOrStudy) && checkSign(activeExtra.trikonaMdSign, [1, 5, 9])) {
        jaiminiExtraBonus += 2;
        extraHit = true;
      }
      if (isSuddenOrMove && checkSign(activeExtra.mandookaMdSign, [3, 4, 7, 9, 12])) {
        jaiminiExtraBonus += 2;
        extraHit = true;
        jaiminiBonusTags.push('Mandooka');
      }
      if (isSpiritualOrStudy && checkSign(activeExtra.drigMdSign, [5, 9, 12])) {
        jaiminiExtraBonus += 2;
        extraHit = true;
        jaiminiBonusTags.push('Drig');
      }
      if (isHealthOrCrisis) {
        if (checkSign(activeExtra.niryanaMdSign, [1, 6, 7, 8])) {
          jaiminiExtraBonus += 3;
          extraHit = true;
          jaiminiBonusTags.push('NShoola');
        } else if (checkSign(activeExtra.sthiraMdSign, [1, 6, 8])) {
          jaiminiExtraBonus += 2;
          extraHit = true;
          jaiminiBonusTags.push('Sthira');
        }
      }
      if (extraHit) extraDashaHits += 1;
    }

    // 5e. Sri / Paka / Bhoga Lagnas, Formal Yogadas & Brahma / Rudra / Maheswara markers
    if (sriLagnaObj && (isWealthOrCareer || isMarriage)) {
      const slHouse = getWholeSignHouse(sriLagnaObj.signIndex, lagnaSignIndex);
      if (targets.includes(slHouse) || [1, 2, 5, 9, 10, 11].includes(slHouse)) {
        jaiminiExtraBonus += 2;
        derivedLagnaHits += 1;
      }
    }
    if ((pakaLagnaObj || bhogaLagnaObj) && isWealthOrCareer) {
      const pakaH = pakaLagnaObj ? getWholeSignHouse(pakaLagnaObj.signIndex, lagnaSignIndex) : -1;
      const bhogaH = bhogaLagnaObj ? getWholeSignHouse(bhogaLagnaObj.signIndex, lagnaSignIndex) : -1;
      if (targets.includes(pakaH) || targets.includes(bhogaH) || [1, 5, 9, 10, 11].includes(pakaH)) {
        jaiminiExtraBonus += 1;
        derivedLagnaHits += 1;
      }
    }
    if (isWealthOrCareer) {
      if (hasMaharajaYogada) {
        jaiminiExtraBonus += 3;
        jaiminiBonusTags.push('MYog');
      } else if (hasKevalaYogada || hasStandardYogada) {
        jaiminiExtraBonus += 2;
        jaiminiBonusTags.push('Yog');
      }
    }
    if (isHealthOrCrisis && (rudraMarker || maheswaraMarker)) {
      const rudraH = rudraMarker ? getWholeSignHouse(rudraMarker.signIndex, lagnaSignIndex) : -1;
      const mahH = maheswaraMarker ? getWholeSignHouse(maheswaraMarker.signIndex, lagnaSignIndex) : -1;
      if (
        targets.includes(rudraH) ||
        targets.includes(mahH) ||
        [6, 8, 12].includes(rudraH) ||
        ctx.saturnSignIndex === rudraMarker?.signIndex
      ) {
        jaiminiExtraBonus += 2;
        brmHits += 1;
        jaiminiBonusTags.push('BRM');
      }
    }

    // Cap additive bonus spread cleanly so Jaimini remains balanced against other 4 BTR channels
    charaScore += Math.max(-3, Math.min(12, jaiminiExtraBonus));

    // Shoola Dasha vitality/transition check for health, surgery, injury & crisis events (with dual lordship)
    let shoolaToken = '';
    if (shoolaPeriods && isHealthOrCrisis) {
      const activeShoola = shoolaPeriods.find(
        (p) => ctx.eventMs >= p.startMs && ctx.eventMs < p.endMs,
      );
      if (activeShoola) {
        const shoolaHouse = getWholeSignHouse(activeShoola.signIndex, lagnaSignIndex);
        const shoolaLord = basePlanets
          ? resolveJaiminiSignLord(activeShoola.signIndex, basePlanets).lord
          : SIGNS[activeShoola.signIndex].lord;
        const shoolaLordHouses = getPlanetHouseConnections(
          shoolaLord,
          lagnaSignIndex,
          planetSignIndices,
        );
        if (targets.includes(shoolaHouse) || [1, 6, 7, 8].includes(shoolaHouse)) {
          charaScore += 8;
          shoolaHits += 1;
          shoolaToken = ` · Shoola ${SIGNS[activeShoola.signIndex].english}`;
        } else if (targets.some((h) => shoolaLordHouses.has(h))) {
          charaScore += 4;
          shoolaHits += 1;
          shoolaToken = ` · Shoola Lord H${shoolaHouse}`;
        }
      }
    }
    if (jaiminiBonusTags.length > 0) {
      shoolaToken += ` · ${Array.from(new Set(jaiminiBonusTags)).slice(0, 3).join('/')}`;
    }

    charaScore = Math.max(5, Math.min(100, charaScore));

    // Blend reliable learned domain weights (35%) with user's locked weights (65%) when available
    let effectiveWeights = weights;
    if (learnedDomainWeights && learnedDomainWeights.length > 0) {
      const domainKey = mapBtrCategoryToDomainKey(ctx.event.category);
      const resolved = resolveDomainPillarWeights(domainKey, learnedDomainWeights, {
        parashari: 0.25,
        jaimini: 0.23,
        kp: 0.28,
        transit: 0.24,
      });
      if (resolved.usedLearned) {
        learnedWeightsApplied = true;
        const baseSum = Math.max(
          1,
          weights.dasha + weights.transit + weights.vargas + weights.kp + weights.chara,
        );
        const mapped = {
          dasha: resolved.weights.parashari * 0.65 * baseSum,
          vargas: resolved.weights.parashari * 0.35 * baseSum,
          transit: resolved.weights.transit * baseSum,
          kp: resolved.weights.kp * baseSum,
          chara: resolved.weights.jaimini * baseSum,
        };
        effectiveWeights = {
          dasha: weights.dasha * 0.65 + mapped.dasha * 0.35,
          transit: weights.transit * 0.65 + mapped.transit * 0.35,
          vargas: weights.vargas * 0.65 + mapped.vargas * 0.35,
          kp: weights.kp * 0.65 + mapped.kp * 0.35,
          chara: weights.chara * 0.65 + mapped.chara * 0.35,
        };
      }
    }

    const totalWeight = Math.max(
      1,
      effectiveWeights.dasha +
        effectiveWeights.transit +
        effectiveWeights.vargas +
        effectiveWeights.kp +
        effectiveWeights.chara,
    );
    const weightedScore = Math.round(
      (dashaScore * effectiveWeights.dasha +
        transitScore * effectiveWeights.transit +
        vargasScore * effectiveWeights.vargas +
        kpScore * effectiveWeights.kp +
        charaScore * effectiveWeights.chara) /
        totalWeight,
    );

    const kpEvidenceToken = kpBreakdown
      ? `KP H${spec.kpCuspHouse} ${cuspInfo.subLord}/${cuspInfo.subSubLord} (${kpScore}${kpBreakdown.sslVerdict === 'Confirming' ? ' · SSL✓' : kpBreakdown.sslVerdict === 'Negating' ? ' · SSL✗' : ''})`
      : `KP H${spec.kpCuspHouse} Sub ${cuspInfo.subLord} (${kpScore})`;

    const evidenceParts = [
      `Vim ${ctx.activeVimMdLord}/${ctx.activeVimAdLord}${ctx.activeVimPdLord ? `/${ctx.activeVimPdLord}` : ''} (${dashaScore}${bphsToken})`,
      `2xTransit Jup H${jupHouse}/Sat H${satHouse} (${transitScore}${tpToken})`,
      `${spec.vargaId} ${SIGNS[vargaLagna].english} (${vargasScore})`,
      kpEvidenceToken,
      `Chara (${charaScore})${shoolaToken}`,
    ];

    return {
      eventId: ctx.event.id,
      dateIso: ctx.event.dateIso,
      label: ctx.event.label,
      category: ctx.event.category,
      split: ctx.event.split,
      score: weightedScore,
      components: {
        dasha: dashaScore,
        transit: transitScore,
        vargas: vargasScore,
        kp: kpScore,
        chara: charaScore,
      },
      kpBreakdown,
      evidenceSummary: evidenceParts.join(' · '),
    };
  });

  const trainMatches = eventMatches.filter((m) => m.split === 'training');
  const holdoutMatches = eventMatches.filter((m) => m.split === 'holdout');

  const avg = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : 0;

  const trainingScore = avg(trainMatches.map((m) => m.score));
  const holdoutScore = avg(holdoutMatches.map((m) => m.score));
  const combinedScore =
    trainMatches.length > 0 && holdoutMatches.length > 0
      ? Number((trainingScore * 0.55 + holdoutScore * 0.45).toFixed(1))
      : trainMatches.length > 0
        ? trainingScore
        : holdoutScore;

  const kpAuditSummary = kpCtx
    ? `Lagna ${lagnaStarLord}★/${lagnaSubLord}/${lagnaSubSubLord} · ${sslConfirmCount}/${eventMatches.length} SSL confirmed · ${starSubLockCount} Star–Sub locks · RP ${rpMatchCount}/${eventMatches.length} · DegHits ${degreeHitEventCount} · PS ${psStrongCount} · Fortuna ${fortunaMatchCount} · 12C CIL ${cil12AlignedCount}/12${sabotageCount > 0 ? ` · ${sabotageCount} loop conflict${sabotageCount === 1 ? '' : 's'}` : ' · 0 loop conflicts'}`
    : undefined;

  const featureSummaryParts: string[] = [];
  if (planetLongitudes) {
    featureSummaryParts.push(
      `Sandhi ${bhavaSandhiCount} planet${bhavaSandhiCount === 1 ? '' : 's'}${lagnaSandhiClear ? '' : ' (Lagna edge)'}`,
    );
  }
  if (dashaGocharaHits > 0) featureSummaryParts.push(`Dasha Gochara ${dashaGocharaHits}/${eventMatches.length}`);
  if (exactContactHits > 0) featureSummaryParts.push(`Exact Orb ${exactContactHits}`);
  if (karakamshaHits > 0) featureSummaryParts.push(`KL ${karakamshaHits}`);
  if (shoolaHits > 0) featureSummaryParts.push(`Shoola ${shoolaHits}`);
  if (argalaHits > 0) featureSummaryParts.push(`Argala ${argalaHits}`);
  if (transitRashiArgalaHits > 0) featureSummaryParts.push(`TrRD ${transitRashiArgalaHits}`);
  if (extraDashaHits > 0) featureSummaryParts.push(`JDasha ${extraDashaHits}`);
  if (derivedLagnaHits > 0) featureSummaryParts.push(`SL/PL ${derivedLagnaHits}`);
  if (yogadas.length > 0) featureSummaryParts.push(`Yogada ${yogadas.length}`);
  if (brmHits > 0) featureSummaryParts.push(`BRM ${brmHits}`);
  if (charaKarakaTieNotes && charaKarakaTieNotes.length > 0) {
    featureSummaryParts.push(`CK Tie`);
  }
  if (bphsHits > 0) featureSummaryParts.push(`BPHS ${bphsHits}/${eventMatches.length}`);
  if (jupPinda && satPinda) featureSummaryParts.push(`Pinda J:${jupPinda.sodhyaPinda}/S:${satPinda.sodhyaPinda}`);
  if (tithiPraveshaHits > 0) featureSummaryParts.push(`TP ${tithiPraveshaHits}/${eventMatches.length}`);
  if (learnedWeightsApplied) featureSummaryParts.push('Learned Wts');
  const featureAuditSummary =
    featureSummaryParts.length > 0 ? featureSummaryParts.join(' · ') : undefined;

  return {
    offsetMinutes,
    localDateIso,
    localTime,
    lagnaSignIndex,
    lagnaSign: SIGNS[lagnaSignIndex].english,
    lagnaDegreeFormatted,
    lagnaStarLord,
    lagnaSubLord,
    lagnaSubSubLord,
    kpAuditSummary,
    bhavaSandhiCount: planetLongitudes ? bhavaSandhiCount : undefined,
    exactContactHits: exactContactHits > 0 ? exactContactHits : undefined,
    shoolaHits: shoolaHits > 0 ? shoolaHits : undefined,
    argalaHits: argalaHits > 0 ? argalaHits : undefined,
    extraDashaHits: extraDashaHits > 0 ? extraDashaHits : undefined,
    yogadaCount: yogadas.length > 0 ? yogadas.length : undefined,
    bphsHits: bphsHits > 0 ? bphsHits : undefined,
    pindaSummary,
    tithiPraveshaHits: tithiPraveshaHits > 0 ? tithiPraveshaHits : undefined,
    learnedWeightsApplied: learnedWeightsApplied || undefined,
    featureAuditSummary,
    d9SignIndex: vargaLagnaSigns.D9,
    d9Sign: SIGNS[vargaLagnaSigns.D9].english,
    d10SignIndex: vargaLagnaSigns.D10,
    d10Sign: SIGNS[vargaLagnaSigns.D10].english,
    d7SignIndex: vargaLagnaSigns.D7,
    d7Sign: SIGNS[vargaLagnaSigns.D7].english,
    d12SignIndex: vargaLagnaSigns.D12,
    d12Sign: SIGNS[vargaLagnaSigns.D12].english,
    trainingScore,
    holdoutScore,
    combinedScore,
    componentAverages: {
      dasha: avg(eventMatches.map((m) => m.components.dasha)),
      transit: avg(eventMatches.map((m) => m.components.transit)),
      vargas: avg(eventMatches.map((m) => m.components.vargas)),
      kp: avg(eventMatches.map((m) => m.components.kp)),
      chara: avg(eventMatches.map((m) => m.components.chara)),
    },
    eventMatches,
  };
}

/**
 * Leave-One-Out (LOO) Sensitivity Analysis:
 * Drops each training event individually and checks whether the #1 training peak shifts
 * to a different window (> 3 minutes away). Flags fragile rectifications honestly.
 */
export function computeLeaveOneOutSensitivity(
  points: BtrEvaluatedPoint[],
  trainingEvents: BtrLifeEvent[],
): BtrLooDiagnostic {
  if (points.length === 0 || trainingEvents.length < 2) {
    return {
      isSensitive: true,
      flipsCount: 0,
      summary: 'Need at least 2 training events to compute Leave-One-Out sensitivity.',
      influentialEvents: [],
    };
  }

  // Baseline top-1 peak on full training set
  const bestBaseline = [...points].sort((a, b) => b.trainingScore - a.trainingScore)[0];
  const baselineOffset = bestBaseline.offsetMinutes;

  const drops: BtrLooDropResult[] = trainingEvents.map((dropped) => {
    let bestPoint = points[0];
    let bestScore = -1;
    for (const pt of points) {
      const remaining = pt.eventMatches.filter(
        (m) => m.split === 'training' && m.eventId !== dropped.id,
      );
      const score =
        remaining.length > 0
          ? remaining.reduce((acc, m) => acc + m.score, 0) / remaining.length
          : 0;
      if (score > bestScore) {
        bestScore = score;
        bestPoint = pt;
      }
    }
    const shiftMinutes = Number(Math.abs(bestPoint.offsetMinutes - baselineOffset).toFixed(1));
    return {
      droppedEventId: dropped.id,
      droppedEventLabel: dropped.label,
      originalTopOffsetMin: baselineOffset,
      newTopOffsetMin: bestPoint.offsetMinutes,
      shiftMinutes,
      flippedWindow: shiftMinutes > 3,
    };
  });

  const influential = drops.filter((d) => d.flippedWindow);
  const flipsCount = influential.length;
  const isSensitive = flipsCount > 0;

  const summary = isSensitive
    ? `Leave-One-Out warning: dropping ${flipsCount} single training event(s) shifts the #1 peak by >3 minutes (${influential
        .slice(0, 2)
        .map((e) => e.droppedEventLabel)
        .join(', ')}). Treat rectification window cautiously.`
    : `Stable under Leave-One-Out testing: dropping any single training event keeps the #1 candidate peak within ±3 minutes (${baselineOffset >= 0 ? `+${baselineOffset}` : baselineOffset}m).`;

  return {
    isSensitive,
    flipsCount,
    summary,
    influentialEvents: drops,
  };
}

/**
 * Selects Top-3 distinct candidate windows (separated by at least 4 minutes) and applies
 * strict "Inconclusive" methodological thresholds.
 */
export function assembleBtrScanResult(params: {
  centerDateIso: string;
  centerTime: string;
  radiusMinutes: number;
  coarseStepMinutes: number;
  fineStepMinutes: number;
  weights: BtrLockedWeights;
  lockedAtIso: string;
  events: BtrLifeEvent[];
  evaluatedPoints: BtrEvaluatedPoint[];
  kpAyanamsaVariant?: KpAyanamsaVariant;
  kpAyanamsaLabel?: string;
}): BtrScanResult {
  const {
    centerDateIso,
    centerTime,
    radiusMinutes,
    coarseStepMinutes,
    fineStepMinutes,
    weights,
    lockedAtIso,
    events,
    evaluatedPoints,
    kpAyanamsaVariant,
    kpAyanamsaLabel,
  } = params;

  const trainingEvents = events.filter((e) => e.split === 'training');
  const holdoutEvents = events.filter((e) => e.split === 'holdout');

  const sortedByScore = [...evaluatedPoints].sort((a, b) => {
    if (b.trainingScore !== a.trainingScore) return b.trainingScore - a.trainingScore;
    return b.holdoutScore - a.holdoutScore;
  });

  const minPeakSeparation = radiusMinutes <= 5 ? 2 : radiusMinutes <= 10 ? 3 : 5;
  const windowHalfSpan = radiusMinutes <= 5 ? 1 : radiusMinutes <= 10 ? 1.5 : 2.5;

  const selectedPeaks: BtrEvaluatedPoint[] = [];
  for (const pt of sortedByScore) {
    const tooClose = selectedPeaks.some(
      (existing) => Math.abs(existing.offsetMinutes - pt.offsetMinutes) < minPeakSeparation,
    );
    if (!tooClose) {
      selectedPeaks.push(pt);
    }
    if (selectedPeaks.length === 3) break;
  }

  // Fallback if search window was very narrow
  if (selectedPeaks.length === 0 && evaluatedPoints.length > 0) {
    selectedPeaks.push(evaluatedPoints[0]);
  }

  const orderedByOffset = [...evaluatedPoints].sort((a, b) => a.offsetMinutes - b.offsetMinutes);

  const sortedByCombined = [...evaluatedPoints].sort((a, b) => b.combinedScore - a.combinedScore);
  const medianCombined =
    sortedByCombined.length > 0
      ? sortedByCombined[Math.floor(sortedByCombined.length / 2)].combinedScore
      : 0;

  const topWindows: BtrCandidateWindow[] = selectedPeaks.map((peak, idx) => {
    // Window spans contiguous points within ±windowHalfSpan around peak that stay within 4 pts of peak score
    const nearby = orderedByOffset.filter(
      (p) =>
        Math.abs(p.offsetMinutes - peak.offsetMinutes) <= windowHalfSpan &&
        p.trainingScore >= peak.trainingScore - 4,
    );
    const startPt = nearby[0] ?? peak;
    const endPt = nearby[nearby.length - 1] ?? peak;

    const totalEval = evaluatedPoints.length;
    const betterCount = evaluatedPoints.filter((p) => p.combinedScore > peak.combinedScore).length;
    const topPct = totalEval > 1 ? Math.max(1, Math.round(((betterCount + 1) / totalEval) * 100)) : 100;
    const deltaMedian = Number((peak.combinedScore - medianCombined).toFixed(1));
    const rankLabel =
      totalEval >= 8
        ? `Top ${topPct}% of tested times`
        : `${deltaMedian >= 0 ? '+' : ''}${deltaMedian} vs median`;

    return {
      rank: idx + 1,
      windowStartTime: startPt.localTime,
      windowEndTime: endPt.localTime,
      peakTime: peak.localTime,
      peakDateIso: peak.localDateIso,
      peakOffsetMinutes: peak.offsetMinutes,
      lagnaSign: peak.lagnaSign,
      lagnaDegreeFormatted: peak.lagnaDegreeFormatted,
      lagnaStarLord: peak.lagnaStarLord,
      lagnaSubLord: peak.lagnaSubLord,
      lagnaSubSubLord: peak.lagnaSubSubLord,
      kpAuditSummary: peak.kpAuditSummary,
      rankLabel,
      bhavaSandhiCount: peak.bhavaSandhiCount,
      exactContactHits: peak.exactContactHits,
      shoolaHits: peak.shoolaHits,
      bphsHits: peak.bphsHits,
      pindaSummary: peak.pindaSummary,
      tithiPraveshaHits: peak.tithiPraveshaHits,
      learnedWeightsApplied: peak.learnedWeightsApplied,
      featureAuditSummary: peak.featureAuditSummary,
      d9Sign: peak.d9Sign,
      d10Sign: peak.d10Sign,
      d7Sign: peak.d7Sign,
      d12Sign: peak.d12Sign,
      trainingScore: peak.trainingScore,
      holdoutScore: peak.holdoutScore,
      combinedScore: peak.combinedScore,
      componentAverages: peak.componentAverages,
      eventMatches: peak.eventMatches,
    };
  });

  const leaveOneOut = computeLeaveOneOutSensitivity(evaluatedPoints, trainingEvents);

  const top1 = topWindows[0];
  const top2 = topWindows[1];
  const separationMarginPct =
    top1 && top2 && top1.combinedScore > 0
      ? Number(
          (((top1.combinedScore - top2.combinedScore) / top1.combinedScore) * 100).toFixed(1),
        )
      : top1
        ? 100
        : 0;

  // Strict "Inconclusive" Threshold Guardrails
  const inconclusiveReasons: string[] = [];
  if (trainingEvents.length < MIN_BTR_TRAINING_EVENTS) {
    inconclusiveReasons.push(
      `Training set has ${trainingEvents.length} event(s); protocol requires ${MIN_BTR_TRAINING_EVENTS}–15 training events.`,
    );
  }
  if (holdoutEvents.length < MIN_BTR_HOLDOUT_EVENTS) {
    inconclusiveReasons.push(
      `Holdout validation set has ${holdoutEvents.length} event(s); protocol requires ${MIN_BTR_HOLDOUT_EVENTS}–10 unseen holdout events.`,
    );
  }
  if (top1) {
    if (holdoutEvents.length > 0 && top1.holdoutScore < 42) {
      inconclusiveReasons.push(
        `Holdout validation score (${top1.holdoutScore}/100) fell below the 42.0 generalization floor.`,
      );
    }
    if (
      trainingEvents.length > 0 &&
      holdoutEvents.length > 0 &&
      Math.abs(top1.trainingScore - top1.holdoutScore) > 26
    ) {
      inconclusiveReasons.push(
        `Large gap between training (${top1.trainingScore}) and holdout (${top1.holdoutScore}) scores suggests overfitting.`,
      );
    }
    if (top2 && separationMarginPct < 3.5) {
      inconclusiveReasons.push(
        `Top two candidate windows are separated by only ${separationMarginPct}% (< 3.5% threshold)—multiple times fit comparably well.`,
      );
    }
  } else {
    inconclusiveReasons.push('No valid candidate points were evaluated.');
  }

  if (leaveOneOut.flipsCount >= 2) {
    inconclusiveReasons.push(
      `Leave-One-Out sensitivity failed: dropping single training events flipped the #1 peak ${leaveOneOut.flipsCount} times.`,
    );
  }

  const status: BtrScanResult['status'] =
    inconclusiveReasons.length > 0 ? 'Inconclusive' : 'Candidate Window Identified';

  const scoreCurve = orderedByOffset.map((p) => ({
    offsetMinutes: p.offsetMinutes,
    localTime: p.localTime,
    trainingScore: p.trainingScore,
    holdoutScore: p.holdoutScore,
    lagnaSign: p.lagnaSign,
    d9Sign: p.d9Sign,
  }));

  return {
    status,
    inconclusiveReasons,
    lockStamp: {
      weights,
      weightHash: computeLockedWeightsHash(weights),
      lockedAtIso,
    },
    searchWindow: {
      centerDateIso,
      centerTime,
      radiusMinutes,
      coarseStepMinutes,
      fineStepMinutes,
      totalCandidatesEvaluated: evaluatedPoints.length,
    },
    eventCounts: {
      training: trainingEvents.length,
      holdout: holdoutEvents.length,
      minRecommendedTraining: MIN_BTR_TRAINING_EVENTS,
      minRecommendedHoldout: MIN_BTR_HOLDOUT_EVENTS,
    },
    separationMarginPct,
    topWindows,
    scoreCurve,
    leaveOneOut,
    learnedWeightsApplied: evaluatedPoints.some((p) => p.learnedWeightsApplied) || undefined,
    kpAyanamsaVariant,
    kpAyanamsaLabel,
    kpFeatureSummary:
      'RP (incl. SSL/Retro-Star/Nodes) · Degree Aspects & Transit Hits · Star/Sign Exchange · 12C CIL & PS · Punarphoo · Badhaka/Maraka · Fortuna · 8-Driver Star–Sub · Swa-Bhukti/Dual · Delivery Modifiers',
    methodologyNote:
      'Coarse-to-fine deterministic Swiss Ephemeris scan with pre-run locked weights, full KP Reader I–VI rules (RP, degree hits, exchanges, 12-cusp CIL & Positional Status, Punarphoo, Badhaka/Maraka, Fortuna, 8-driver Star–Sub locks, Swa-Bhukti/Dual tilts, delivery modifiers), BPHS dasha activation, Pinda Sadhana, Tithi Pravesha tie-breaking, holdout separation, and leave-one-out sensitivity checks. Always report Inconclusive when candidate separation or holdout confirmation fails.',
    citations: [
      'BPHS Vol. 1–2 (G.C. Sharma) — Vargas (D-9, D-10, D-7, D-12) & Vimshottari Dasha',
      'KP Readers I–VI (Prof. K.S. Krishnamurti) — Placidus 4-Step Significators, Cusp Sub-Lord & Sub-Sub-Lord (SSL), Ruling Planets, Node Agents, Star/Sign Exchanges, Positional Status, 12-Cusp CIL, Degree Aspects, Punarphoo, Badhaka/Maraka, Fortuna & 8-Driver Star–Sub Transit Lock',
      'K.N. Rao — Predicting Through Jaimini Chara Dasha & Double Transit',
      'Out-of-Sample Holdout & Leave-One-Out Cross-Validation Protocol',
    ],
  };
}

const MARRIAGE_UL_CATEGORIES = new Set<BtrEventCategory>([
  'engagement_relationship',
  'marriage_partnership',
  'second_marriage',
  'third_marriage',
  'divorce_separation',
]);

/**
 * Post-holdout classical BTR confirmation diagnostics run strictly on finalized Top-3
 * candidate windows (unweighted so fast-moving points cannot overfit the locked training score):
 * - Pranapada Lagna (BPHS Ch. 3) & Kunda (81× Ascendant)
 * - Gulika trine / 7th check (Prasna Marga)
 * - Upapada Lagna (UL) check on marriage/relationship/separation events
 * - Jaimini Narayana Dasha cross-check on all dated life events
 */
export function evaluateBtrCandidateClassicalDiagnostics(params: {
  candidateAscendant: AscendantInfo;
  planets: PlanetPosition[];
  specialLagnas?: SpecialPointInfo[];
  gulikaSignIndex?: number | null;
  narayanaDasha: MultiDashaSystemResult;
  events: BtrLifeEvent[];
}): BtrClassicalDiagnostics {
  const {
    candidateAscendant,
    planets,
    specialLagnas,
    gulikaSignIndex = null,
    narayanaDasha,
    events,
  } = params;

  const moonPos = planets.find((p) => p.id === 'Moon');
  const sensitiveLagnas = computeBirthTimeSensitiveLagnas(
    candidateAscendant,
    planets,
    specialLagnas,
  );
  const pp = sensitiveLagnas.find((l) => l.id === 'pranapada')!;
  const kunda = sensitiveLagnas.find((l) => l.id === 'kunda')!;
  const pranapadaAligned = pp.rectificationStatus === 'Aligned';
  const kundaAligned = kunda.rectificationStatus === 'Aligned';

  // Gulika trine / 7th alignment (Prasna Marga)
  let gulikaSign: string | null = null;
  let gulikaAligned = false;
  let gulikaNote = 'Gulika position unavailable';
  if (gulikaSignIndex !== null && gulikaSignIndex >= 0 && gulikaSignIndex < 12) {
    gulikaSign = SIGNS[gulikaSignIndex].english;
    const hFromLagna = getWholeSignHouse(gulikaSignIndex, candidateAscendant.signIndex);
    const hFromMoon = moonPos ? getWholeSignHouse(gulikaSignIndex, moonPos.signIndex) : 0;
    gulikaAligned = [1, 5, 7, 9].includes(hFromLagna) || [1, 5, 7, 9].includes(hFromMoon);
    gulikaNote = gulikaAligned
      ? `Gulika in ${gulikaSign} (H${hFromLagna} Lagna / H${hFromMoon} Moon) aligns with trine/7th band`
      : `Gulika in ${gulikaSign} (H${hFromLagna} Lagna / H${hFromMoon} Moon)`;
  }

  // Upapada Lagna (UL) from candidate Lagna
  const jaimini = computeJaiminiAnalysis(candidateAscendant, planets, 'seven', 'bphs_standard');
  const ul = jaimini.arudhaPadas.find((a) => a.code === 'UL');
  const ulSignIdx = ul ? ul.padaSignIndex : (candidateAscendant.signIndex + 11) % 12;
  const ulHouse = ul ? ul.padaHouseFromLagna : 12;
  const upapadaSign = ul ? ul.padaSignName : SIGNS[ulSignIdx].english;
  const ulSustenanceIdx = (ulSignIdx + 1) % 12; // 2nd from UL
  const ulDisruptionIdx = (ulSignIdx + 7) % 12; // 8th from UL

  const parseSignIdxFromLabel = (label: string): number | null => {
    const idx = SIGNS.findIndex((s) =>
      label.toLowerCase().startsWith(s.english.toLowerCase()),
    );
    return idx >= 0 ? idx : null;
  };

  let narayanaHits = 0;
  let ulMarriageHits = 0;
  let ulMarriageTotal = 0;

  for (const ev of events) {
    const spec = BTR_EVENT_SPECS[ev.category];
    const md = narayanaDasha.mahadashas.find(
      (m) => ev.dateIso >= m.startDateIso && ev.dateIso <= m.endDateIso,
    );
    const ad = md?.children?.find(
      (a) => ev.dateIso >= a.startDateIso && ev.dateIso <= a.endDateIso,
    );
    const activeSigns = [
      md ? parseSignIdxFromLabel(md.lord) : null,
      ad ? parseSignIdxFromLabel(ad.lord) : null,
    ].filter((s): s is number => s !== null);

    if (activeSigns.length > 0 && spec) {
      const targetHit = activeSigns.some((sIdx) => {
        const h = getWholeSignHouse(sIdx, candidateAscendant.signIndex);
        if (spec.targetHouses.includes(h)) return true;
        const aspTargets = getJaiminiRashiAspectTargets(sIdx);
        return spec.targetHouses.some((th) =>
          aspTargets.includes((candidateAscendant.signIndex + th - 1) % 12),
        );
      });
      if (targetHit) narayanaHits += 1;
    }

    if (MARRIAGE_UL_CATEGORIES.has(ev.category)) {
      ulMarriageTotal += 1;
      const ulTargets =
        ev.category === 'divorce_separation'
          ? [ulSignIdx, ulDisruptionIdx]
          : [ulSignIdx, ulSustenanceIdx];
      const hitUl = activeSigns.some(
        (sIdx) =>
          ulTargets.includes(sIdx) ||
          getJaiminiRashiAspectTargets(sIdx).some((t) => ulTargets.includes(t)),
      );
      if (hitUl) ulMarriageHits += 1;
    }
  }

  const parts = [
    `PP ${pp.signName} (${pranapadaAligned ? 'aligned' : 'check'})`,
    `Kunda ${kunda.signName} (${kundaAligned ? 'aligned' : 'neutral'})`,
    gulikaSign ? `Gulika ${gulikaSign} (${gulikaAligned ? 'trine/7th' : 'off-axis'})` : null,
    `UL ${upapadaSign} (H${ulHouse})${ulMarriageTotal > 0 ? ` ${ulMarriageHits}/${ulMarriageTotal}` : ''}`,
    `Narayana ${narayanaHits}/${events.length}`,
  ].filter(Boolean);

  return {
    pranapadaSign: pp.signName,
    pranapadaAligned,
    pranapadaNote: pp.rectificationNote,
    kundaSign: kunda.signName,
    kundaAligned,
    kundaNote: kunda.rectificationNote,
    gulikaSign,
    gulikaAligned,
    gulikaNote,
    upapadaSign,
    upapadaHouse: ulHouse,
    ulMarriageHits,
    ulMarriageTotal,
    narayanaHits,
    narayanaTotal: events.length,
    summary: parts.join(' · '),
  };
}
