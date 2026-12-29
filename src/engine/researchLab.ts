import type {
  BacktestCaseEvaluation,
  BacktestCohortCase,
  BacktestHoldoutMetrics,
  BacktestRunResult,
  BacktestTemporalHoldoutMetrics,
  BacktestWithinChartControlMetrics,
  CalculationResult,
  PlanetId,
  ResearchRuleDefinition,
  ResearchRulePredicate,
} from '../shared/types.ts';
import { SIGNS } from './parashari.ts';

// ============================================================================
// PHASE 7: RULE EDITOR (SOURCE & LINEAGE ATTRIBUTION) + MULTI-CHART
// BACKTESTING LAB WITH NEGATIVE CONTROL COHORTS
//
// Strictly deterministic astronomical predicate evaluation + exact two-tailed
// Fisher's Exact Test for 2x2 contingency tables (Positive vs Negative Control).
// ============================================================================

export const DEFAULT_RESEARCH_RULES: ResearchRuleDefinition[] = [
  {
    id: 'rule-bphs-10th-lord-kendra-trikona',
    title: '10th Lord in Kendra or Trikona (Career Elevation)',
    tradition: 'Parashari (BPHS)',
    lineage: 'Classical Parashari · BPHS Vol. 1 (G.C. Sharma)',
    sourceCitation: 'Brihat Parashara Hora Shastra Ch. 21 (Karma Bhava Phala) & Ch. 41',
    domain: 'career_promotion',
    enabled: true,
    isCustom: false,
    description:
      'Tests whether placing the 10th house lord in angular (1, 4, 7, 10) or trinal (5, 9) houses occurs more frequently in career-milestone charts than in matched negative controls.',
    combinator: 'ALL',
    predicates: [
      { kind: 'house_lord_in_houses', sourceHouse: 10, targetHouses: [1, 4, 5, 7, 9, 10] },
    ],
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-bphs-sav-10th-strong',
    title: '10th House Sarva Ashtakavarga ≥ 30 Bindus',
    tradition: 'Parashari (BPHS)',
    lineage: 'Classical Parashari Ashtakavarga · BPHS Vol. 2',
    sourceCitation: 'BPHS Vol. 2 Ch. 66–72 (Sarvashtakavarga House Strength ≥ 30)',
    domain: 'career_promotion',
    enabled: true,
    isCustom: false,
    description:
      'Evaluates whether charts with ≥ 30 Sarva Ashtakavarga bindus in the 10th house separate public-career positive cases from negative control cohorts.',
    combinator: 'ALL',
    predicates: [{ kind: 'sav_house_min', house: 10, minBindus: 30 }],
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-kp-7th-sublord-marriage',
    title: 'KP 7th Cusp Sub-Lord Signifies 2, 7, or 11 (Marriage Promise)',
    tradition: 'KP (Krishnamurti)',
    lineage: 'Krishnamurti Paddhati · Prof. K.S. Krishnamurti',
    sourceCitation: 'KP Reader III (Predictive Stellar Astrology) & KP House Groupings',
    domain: 'marriage_partnership',
    enabled: true,
    isCustom: false,
    description:
      'Checks whether the Placidus 7th cusp Sub-Lord connects to houses 2, 7, or 11 as a strong A–D KP significator.',
    combinator: 'ALL',
    predicates: [{ kind: 'kp_cusp_sublord_signifies', cuspHouse: 7, targetHouses: [2, 7, 11] }],
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-kp-10th-sublord-career',
    title: 'KP 10th Cusp Sub-Lord Signifies 2, 6, 10, or 11 (Career)',
    tradition: 'KP (Krishnamurti)',
    lineage: 'Krishnamurti Paddhati · Prof. K.S. Krishnamurti',
    sourceCitation: 'KP Reader III & KP House Groupings Formulas (Career: 2, 6, 10, 11)',
    domain: 'career_promotion',
    enabled: true,
    isCustom: false,
    description:
      'Checks whether the Placidus 10th cusp Sub-Lord signifies career & income houses (2, 6, 10, or 11).',
    combinator: 'ALL',
    predicates: [
      { kind: 'kp_cusp_sublord_signifies', cuspHouse: 10, targetHouses: [2, 6, 10, 11] },
    ],
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-bnn-jupiter-dignity-or-10th-aspect',
    title: 'Jupiter Strong Dignity OR Aspecting 10th House (Jeeva Support)',
    tradition: 'Nadi / Bhrigu',
    lineage: 'R.G. Rao Bhrigu Nandi Nadi (Modern Oral Lineage)',
    sourceCitation: 'Bhrigu Nandi Nadi (R.G. Rao) — Jeeva Karaka Jupiter Dignity & Trine/Karma Link',
    domain: 'wealth_finance',
    enabled: true,
    isCustom: false,
    description:
      'Tests whether Jupiter in Exalted/Moolatrikona/Own/Friend dignity OR casting full Graha Drishti on the 10th house differentiates positive vs. negative controls.',
    combinator: 'ANY',
    predicates: [
      {
        kind: 'planet_dignity',
        planet: 'Jupiter',
        dignities: ['Exalted', 'Moolatrikona', 'Own Sign', 'Great Friend', 'Friend'],
      },
      { kind: 'aspect_on_house', planet: 'Jupiter', targetHouse: 10 },
    ],
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-bphs-4th-property-sav',
    title: '4th Lord in Kendra/Trikona + 4th House SAV ≥ 28 (Property)',
    tradition: 'Parashari (BPHS)',
    lineage: 'Classical Parashari · BPHS Vol. 1 & Vol. 2',
    sourceCitation: 'BPHS Ch. 15 (Sukha Bhava) + Vol. 2 Ashtakavarga 4th House ≥ 28',
    domain: 'property_home',
    enabled: true,
    isCustom: false,
    description:
      'Compound rule requiring both 4th lord placement in an angle/trine/11th AND above-average 4th house Sarva Ashtakavarga strength.',
    combinator: 'ALL',
    predicates: [
      { kind: 'house_lord_in_houses', sourceHouse: 4, targetHouses: [1, 4, 5, 7, 9, 10, 11] },
      { kind: 'sav_house_min', house: 4, minBindus: 28 },
    ],
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
];

/**
 * Curated 44-chart Swiss Ephemeris backtesting benchmark cohort:
 * 22 Positive Event cases + 22 Matched Negative Control cases spanning diverse decades & longitudes,
 * explicitly split into Discovery (14+14) and Held-Out Validation (8+8) cohorts so researchers meet
 * the >= 20 charts/arm statistical power floor and can check out-of-sample replication.
 */
export const BUILT_IN_BACKTEST_COHORT: BacktestCohortCase[] = [
  // ================= POSITIVE COHORT — DISCOVERY (14) =================
  { id: 'bt-pos-1', label: 'Cohort Pos-01 (New Delhi 1947)', birthDate: '1947-08-15', birthTime: '00:00:00', placeName: 'New Delhi, India', latitude: 28.6139, longitude: 77.209, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Public reference chart — documented institutional milestone.', isBuiltIn: true },
  { id: 'bt-pos-2', label: 'Cohort Pos-02 (Mumbai 1978)', birthDate: '1978-04-12', birthTime: '07:15:00', placeName: 'Mumbai, India', latitude: 19.076, longitude: 72.8777, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-3', label: 'Cohort Pos-03 (Bengaluru 1982)', birthDate: '1982-11-04', birthTime: '10:20:00', placeName: 'Bengaluru, India', latitude: 12.9716, longitude: 77.5946, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-4', label: 'Cohort Pos-04 (Chennai 1985)', birthDate: '1985-02-19', birthTime: '06:45:00', placeName: 'Chennai, India', latitude: 13.0827, longitude: 80.2707, cohort: 'positive', split: 'discovery', domain: 'marriage_partnership', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-5', label: 'Cohort Pos-05 (Hyderabad 1988)', birthDate: '1988-09-22', birthTime: '14:10:00', placeName: 'Hyderabad, India', latitude: 17.385, longitude: 78.4867, cohort: 'positive', split: 'discovery', domain: 'wealth_finance', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-6', label: 'Cohort Pos-06 (Pune 1991)', birthDate: '1991-01-28', birthTime: '09:05:00', placeName: 'Pune, India', latitude: 18.5204, longitude: 73.8567, cohort: 'positive', split: 'discovery', domain: 'property_home', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-7', label: 'Cohort Pos-07 (London 1976)', birthDate: '1976-07-08', birthTime: '11:30:00', placeName: 'London, UK', latitude: 51.5072, longitude: -0.1276, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case (Northern hemisphere DST).', isBuiltIn: true },
  { id: 'bt-pos-8', label: 'Cohort Pos-08 (New York 1984)', birthDate: '1984-06-14', birthTime: '08:40:00', placeName: 'New York, USA', latitude: 40.7128, longitude: -74.006, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-9', label: 'Cohort Pos-09 (Kolkata 1973)', birthDate: '1973-03-17', birthTime: '05:50:00', placeName: 'Kolkata, India', latitude: 22.5726, longitude: 88.3639, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-10', label: 'Cohort Pos-10 (Jaipur 1980)', birthDate: '1980-10-09', birthTime: '13:20:00', placeName: 'Jaipur, India', latitude: 26.9124, longitude: 75.7873, cohort: 'positive', split: 'discovery', domain: 'wealth_finance', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-11', label: 'Cohort Pos-11 (Singapore 1987)', birthDate: '1987-05-25', birthTime: '10:05:00', placeName: 'Singapore', latitude: 1.3521, longitude: 103.8198, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-12', label: 'Cohort Pos-12 (Toronto 1989)', birthDate: '1989-12-02', birthTime: '08:15:00', placeName: 'Toronto, Canada', latitude: 43.6532, longitude: -79.3832, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-13', label: 'Cohort Pos-13 (Ahmedabad 1993)', birthDate: '1993-08-11', birthTime: '06:30:00', placeName: 'Ahmedabad, India', latitude: 23.0225, longitude: 72.5714, cohort: 'positive', split: 'discovery', domain: 'property_home', notes: 'Discovery positive benchmark case.', isBuiltIn: true },
  { id: 'bt-pos-14', label: 'Cohort Pos-14 (Sydney 1975)', birthDate: '1975-09-03', birthTime: '15:10:00', placeName: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093, cohort: 'positive', split: 'discovery', domain: 'career_promotion', notes: 'Discovery positive benchmark case (Southern hemisphere).', isBuiltIn: true },

  // ================= POSITIVE COHORT — HELD-OUT VALIDATION (8) =================
  { id: 'bt-pos-15', label: 'Holdout Pos-15 (Lucknow 1981)', birthDate: '1981-01-14', birthTime: '09:40:00', placeName: 'Lucknow, India', latitude: 26.8467, longitude: 80.9462, cohort: 'positive', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation positive case.', isBuiltIn: true },
  { id: 'bt-pos-16', label: 'Holdout Pos-16 (San Francisco 1983)', birthDate: '1983-07-22', birthTime: '11:15:00', placeName: 'San Francisco, USA', latitude: 37.7749, longitude: -122.4194, cohort: 'positive', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation positive case.', isBuiltIn: true },
  { id: 'bt-pos-17', label: 'Holdout Pos-17 (Kochi 1986)', birthDate: '1986-04-30', birthTime: '07:55:00', placeName: 'Kochi, India', latitude: 9.9312, longitude: 76.2673, cohort: 'positive', split: 'holdout', domain: 'marriage_partnership', notes: 'Held-out validation positive case.', isBuiltIn: true },
  { id: 'bt-pos-18', label: 'Holdout Pos-18 (Dubai 1990)', birthDate: '1990-11-18', birthTime: '12:25:00', placeName: 'Dubai, UAE', latitude: 25.2048, longitude: 55.2708, cohort: 'positive', split: 'holdout', domain: 'wealth_finance', notes: 'Held-out validation positive case.', isBuiltIn: true },
  { id: 'bt-pos-19', label: 'Holdout Pos-19 (Chicago 1974)', birthDate: '1974-05-06', birthTime: '10:45:00', placeName: 'Chicago, USA', latitude: 41.8781, longitude: -87.6298, cohort: 'positive', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation positive case.', isBuiltIn: true },
  { id: 'bt-pos-20', label: 'Holdout Pos-20 (Chandigarh 1994)', birthDate: '1994-02-23', birthTime: '08:10:00', placeName: 'Chandigarh, India', latitude: 30.7333, longitude: 76.7794, cohort: 'positive', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation positive case.', isBuiltIn: true },
  { id: 'bt-pos-21', label: 'Holdout Pos-21 (Tokyo 1979)', birthDate: '1979-10-29', birthTime: '14:05:00', placeName: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503, cohort: 'positive', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation positive case.', isBuiltIn: true },
  { id: 'bt-pos-22', label: 'Holdout Pos-22 (Berlin 1992)', birthDate: '1992-06-08', birthTime: '09:30:00', placeName: 'Berlin, Germany', latitude: 52.52, longitude: 13.405, cohort: 'positive', split: 'holdout', domain: 'property_home', notes: 'Held-out validation positive case.', isBuiltIn: true },

  // ================= NEGATIVE CONTROL COHORT — DISCOVERY (14) =================
  { id: 'bt-neg-1', label: 'Control Neg-01 (New Delhi 1955)', birthDate: '1955-06-15', birthTime: '16:40:00', placeName: 'New Delhi, India', latitude: 28.6139, longitude: 77.209, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-2', label: 'Control Neg-02 (Mumbai 1979)', birthDate: '1979-08-27', birthTime: '22:15:00', placeName: 'Mumbai, India', latitude: 19.076, longitude: 72.8777, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-3', label: 'Control Neg-03 (Bengaluru 1983)', birthDate: '1983-03-11', birthTime: '19:50:00', placeName: 'Bengaluru, India', latitude: 12.9716, longitude: 77.5946, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-4', label: 'Control Neg-04 (Chennai 1986)', birthDate: '1986-12-03', birthTime: '03:25:00', placeName: 'Chennai, India', latitude: 13.0827, longitude: 80.2707, cohort: 'negative_control', split: 'discovery', domain: 'marriage_partnership', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-5', label: 'Control Neg-05 (Hyderabad 1989)', birthDate: '1989-05-07', birthTime: '23:10:00', placeName: 'Hyderabad, India', latitude: 17.385, longitude: 78.4867, cohort: 'negative_control', split: 'discovery', domain: 'wealth_finance', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-6', label: 'Control Neg-06 (Pune 1992)', birthDate: '1992-03-21', birthTime: '06:02:00', placeName: 'Pune, India', latitude: 18.5204, longitude: 73.8567, cohort: 'negative_control', split: 'discovery', domain: 'property_home', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-7', label: 'Control Neg-07 (London 1977)', birthDate: '1977-10-19', birthTime: '21:15:00', placeName: 'London, UK', latitude: 51.5072, longitude: -0.1276, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-8', label: 'Control Neg-08 (New York 1985)', birthDate: '1985-11-30', birthTime: '01:55:00', placeName: 'New York, USA', latitude: 40.7128, longitude: -74.006, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-9', label: 'Control Neg-09 (Kolkata 1974)', birthDate: '1974-09-12', birthTime: '17:35:00', placeName: 'Kolkata, India', latitude: 22.5726, longitude: 88.3639, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-10', label: 'Control Neg-10 (Jaipur 1981)', birthDate: '1981-04-04', birthTime: '02:45:00', placeName: 'Jaipur, India', latitude: 26.9124, longitude: 75.7873, cohort: 'negative_control', split: 'discovery', domain: 'wealth_finance', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-11', label: 'Control Neg-11 (Singapore 1988)', birthDate: '1988-01-19', birthTime: '20:20:00', placeName: 'Singapore', latitude: 1.3521, longitude: 103.8198, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-12', label: 'Control Neg-12 (Toronto 1990)', birthDate: '1990-07-15', birthTime: '18:05:00', placeName: 'Toronto, Canada', latitude: 43.6532, longitude: -79.3832, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-13', label: 'Control Neg-13 (Ahmedabad 1994)', birthDate: '1994-05-28', birthTime: '23:40:00', placeName: 'Ahmedabad, India', latitude: 23.0225, longitude: 72.5714, cohort: 'negative_control', split: 'discovery', domain: 'property_home', notes: 'Matched discovery negative control.', isBuiltIn: true },
  { id: 'bt-neg-14', label: 'Control Neg-14 (Sydney 1976)', birthDate: '1976-02-11', birthTime: '04:30:00', placeName: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093, cohort: 'negative_control', split: 'discovery', domain: 'career_promotion', notes: 'Matched discovery negative control.', isBuiltIn: true },

  // ================= NEGATIVE CONTROL COHORT — HELD-OUT VALIDATION (8) =================
  { id: 'bt-neg-15', label: 'Holdout Neg-15 (Lucknow 1982)', birthDate: '1982-08-06', birthTime: '19:15:00', placeName: 'Lucknow, India', latitude: 26.8467, longitude: 80.9462, cohort: 'negative_control', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation negative control.', isBuiltIn: true },
  { id: 'bt-neg-16', label: 'Holdout Neg-16 (San Francisco 1984)', birthDate: '1984-01-23', birthTime: '22:50:00', placeName: 'San Francisco, USA', latitude: 37.7749, longitude: -122.4194, cohort: 'negative_control', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation negative control.', isBuiltIn: true },
  { id: 'bt-neg-17', label: 'Holdout Neg-17 (Kochi 1987)', birthDate: '1987-10-12', birthTime: '03:10:00', placeName: 'Kochi, India', latitude: 9.9312, longitude: 76.2673, cohort: 'negative_control', split: 'holdout', domain: 'marriage_partnership', notes: 'Held-out validation negative control.', isBuiltIn: true },
  { id: 'bt-neg-18', label: 'Holdout Neg-18 (Dubai 1991)', birthDate: '1991-06-29', birthTime: '21:40:00', placeName: 'Dubai, UAE', latitude: 25.2048, longitude: 55.2708, cohort: 'negative_control', split: 'holdout', domain: 'wealth_finance', notes: 'Held-out validation negative control.', isBuiltIn: true },
  { id: 'bt-neg-19', label: 'Holdout Neg-19 (Chicago 1975)', birthDate: '1975-11-08', birthTime: '02:20:00', placeName: 'Chicago, USA', latitude: 41.8781, longitude: -87.6298, cohort: 'negative_control', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation negative control.', isBuiltIn: true },
  { id: 'bt-neg-20', label: 'Holdout Neg-20 (Chandigarh 1995)', birthDate: '1995-09-14', birthTime: '17:55:00', placeName: 'Chandigarh, India', latitude: 30.7333, longitude: 76.7794, cohort: 'negative_control', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation negative control.', isBuiltIn: true },
  { id: 'bt-neg-21', label: 'Holdout Neg-21 (Tokyo 1980)', birthDate: '1980-03-03', birthTime: '00:45:00', placeName: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503, cohort: 'negative_control', split: 'holdout', domain: 'career_promotion', notes: 'Held-out validation negative control.', isBuiltIn: true },
  { id: 'bt-neg-22', label: 'Holdout Neg-22 (Berlin 1993)', birthDate: '1993-12-20', birthTime: '20:10:00', placeName: 'Berlin, Germany', latitude: 52.52, longitude: 13.405, cohort: 'negative_control', split: 'holdout', domain: 'property_home', notes: 'Held-out validation negative control.', isBuiltIn: true },
];

export function formatRulePredicate(pred: ResearchRulePredicate): string {
  switch (pred.kind) {
    case 'planet_in_houses':
      return `${pred.planet} placed in house(s) ${pred.houses.map((h) => `H${h}`).join(', ')}`;
    case 'house_lord_in_houses':
      return `Lord of H${pred.sourceHouse} placed in ${pred.targetHouses.map((h) => `H${h}`).join(', ')}`;
    case 'planet_dignity':
      return `${pred.planet} dignity in [${pred.dignities.join(', ')}]`;
    case 'aspect_on_house':
      return `${pred.planet} casts full Parashari Drishti on H${pred.targetHouse}`;
    case 'sav_house_min':
      return `H${pred.house} Sarva Ashtakavarga ≥ ${pred.minBindus} bindus`;
    case 'kp_cusp_sublord_signifies':
      return `KP H${pred.cuspHouse} Cusp Sub-Lord signifies ${pred.targetHouses
        .map((h) => `H${h}`)
        .join(', ')}`;
  }
}

export function evaluateSinglePredicate(
  pred: ResearchRulePredicate,
  chart: CalculationResult,
): { matched: boolean; detail: string } {
  const byId = new Map(chart.planets.map((p) => [p.id, p]));

  switch (pred.kind) {
    case 'planet_in_houses': {
      const p = byId.get(pred.planet);
      if (!p) return { matched: false, detail: `${pred.planet} missing` };
      const matched = pred.houses.includes(p.wholeSignHouse);
      return {
        matched,
        detail: `${pred.planet} in H${p.wholeSignHouse} (target ${pred.houses.join('/')})`,
      };
    }

    case 'house_lord_in_houses': {
      const signIdx = (chart.ascendant.signIndex + pred.sourceHouse - 1) % 12;
      const lord: PlanetId = SIGNS[signIdx].lord;
      const p = byId.get(lord);
      if (!p) return { matched: false, detail: `Lord ${lord} missing` };
      const matched = pred.targetHouses.includes(p.wholeSignHouse);
      return {
        matched,
        detail: `H${pred.sourceHouse} lord ${lord} in H${p.wholeSignHouse}`,
      };
    }

    case 'planet_dignity': {
      const p = byId.get(pred.planet);
      if (!p) return { matched: false, detail: `${pred.planet} missing` };
      const matched = pred.dignities.includes(p.dignity);
      return {
        matched,
        detail: `${pred.planet} dignity is ${p.dignity}`,
      };
    }

    case 'aspect_on_house': {
      const p = byId.get(pred.planet);
      if (!p) return { matched: false, detail: `${pred.planet} missing` };
      const matched = p.aspectsHouses.includes(pred.targetHouse);
      return {
        matched,
        detail: `${pred.planet} (H${p.wholeSignHouse}) aspects H${p.aspectsHouses.join('/')}`,
      };
    }

    case 'sav_house_min': {
      const signIdx = (chart.ascendant.signIndex + pred.house - 1) % 12;
      const bindus = chart.phase2.ashtakavarga.sarva.signs[signIdx] ?? 0;
      const matched = bindus >= pred.minBindus;
      return {
        matched,
        detail: `H${pred.house} (${SIGNS[signIdx].english}) SAV = ${bindus} (min ${pred.minBindus})`,
      };
    }

    case 'kp_cusp_sublord_signifies': {
      const cusp = chart.phase3.kp.cusps.find((c) => c.house === pred.cuspHouse);
      if (!cusp) return { matched: false, detail: `KP Cusp H${pred.cuspHouse} unavailable` };
      const subLord = cusp.subLord;
      const signified = chart.phase3.kp.houseSignificators
        .filter(
          (hs) =>
            hs.levelA.includes(subLord) ||
            hs.levelB.includes(subLord) ||
            hs.levelC.includes(subLord) ||
            hs.levelD.includes(subLord),
        )
        .map((hs) => hs.house);
      const hits = pred.targetHouses.filter((h) => signified.includes(h));
      return {
        matched: hits.length > 0,
        detail: `H${pred.cuspHouse} Sub-Lord ${subLord} signifies H${signified.join('/') || 'none'}`,
      };
    }
  }
}

export function evaluateRuleOnChart(
  rule: ResearchRuleDefinition,
  chart: CalculationResult,
): { fired: boolean; matchedPredicates: string[]; failedPredicates: string[] } {
  if (!rule.predicates || rule.predicates.length === 0) {
    return { fired: false, matchedPredicates: [], failedPredicates: ['No predicates defined'] };
  }
  const matchedPredicates: string[] = [];
  const failedPredicates: string[] = [];

  for (const pred of rule.predicates) {
    const res = evaluateSinglePredicate(pred, chart);
    if (res.matched) {
      matchedPredicates.push(res.detail);
    } else {
      failedPredicates.push(res.detail);
    }
  }

  const fired =
    rule.combinator === 'ANY'
      ? matchedPredicates.length > 0
      : failedPredicates.length === 0 && matchedPredicates.length > 0;

  return { fired, matchedPredicates, failedPredicates };
}

// ============================================================================
// EXACT TWO-TAILED FISHER'S EXACT TEST (2x2 Contingency Table)
// ============================================================================

const LOG_FACT_CACHE: number[] = [0, 0];

function logFactorial(n: number): number {
  if (n < 0) return 0;
  for (let i = LOG_FACT_CACHE.length; i <= n; i += 1) {
    LOG_FACT_CACHE[i] = LOG_FACT_CACHE[i - 1] + Math.log(i);
  }
  return LOG_FACT_CACHE[n];
}

function hypergeometricProb(a: number, b: number, c: number, d: number): number {
  const n = a + b + c + d;
  const logP =
    logFactorial(a + b) +
    logFactorial(c + d) +
    logFactorial(a + c) +
    logFactorial(b + d) -
    (logFactorial(a) + logFactorial(b) + logFactorial(c) + logFactorial(d) + logFactorial(n));
  return Math.exp(logP);
}

/**
 * Computes exact two-tailed Fisher's Exact Test p-value for:
 *   Positive Cohort:  TP (fired), FN (not fired)
 *   Negative Control: FP (fired), TN (not fired)
 */
export function computeFishersExactTwoTailedP(
  tp: number,
  fn: number,
  fp: number,
  tn: number,
): number {
  const r1 = tp + fn;
  const r2 = fp + tn;
  const c1 = tp + fp;
  const n = r1 + r2;
  if (n === 0 || r1 === 0 || r2 === 0) return 1;

  const pObs = hypergeometricProb(tp, fn, fp, tn);
  const minA = Math.max(0, c1 - r2);
  const maxA = Math.min(r1, c1);

  let pSum = 0;
  for (let a = minA; a <= maxA; a += 1) {
    const b = r1 - a;
    const c = c1 - a;
    const d = r2 - c;
    const p = hypergeometricProb(a, b, c, d);
    if (p <= pObs + 1e-12) {
      pSum += p;
    }
  }
  return Number(Math.min(1, Math.max(0, pSum)).toFixed(4));
}

/**
 * Benjamini–Hochberg step-up False Discovery Rate (FDR) adjustment across m tested rules.
 * Returns adjusted q-values aligned to the input order of raw p-values.
 */
export function applyBenjaminiHochbergFdr(pValues: number[]): number[] {
  const m = pValues.length;
  if (m === 0) return [];
  const indexed = pValues.map((p, idx) => ({
    idx,
    p: Math.min(1, Math.max(0, Number.isFinite(p) ? p : 1)),
  }));
  indexed.sort((a, b) => a.p - b.p);

  const qSorted = new Array<number>(m);
  let runningMin = 1;
  for (let i = m - 1; i >= 0; i--) {
    const rank = i + 1;
    const rawQ = (indexed[i].p * m) / rank;
    runningMin = Math.min(runningMin, rawQ);
    qSorted[i] = Number(Math.min(1, runningMin).toFixed(4));
  }

  const out = new Array<number>(m);
  for (let i = 0; i < m; i++) {
    out[indexed[i].idx] = qSorted[i];
  }
  return out;
}

export const MIN_CHARTS_PER_ARM_RECOMMENDED = 20;
export const SIGNIFICANCE_ALPHA = 0.05;

/**
 * Within-chart negative controls: for every positive chart in the cohort, compare rule firing on the true
 * chart against 3 non-event shifted Lagna frames (+3, +6, +9 signs, keeping identical ephemeris positions)
 * so house-based rules are tested against within-chart null baselines (not just external cohort differences).
 */
export function evaluateWithinChartNegativeControls(
  rule: ResearchRuleDefinition,
  positiveCharts: CalculationResult[],
): BacktestWithinChartControlMetrics | null {
  if (positiveCharts.length === 0) return null;

  let eventWindowHits = 0;
  let nonEventControlHits = 0;
  const nonEventOffsets = [3, 6, 9];
  const nonEventControlsTotal = positiveCharts.length * nonEventOffsets.length;

  for (const calc of positiveCharts) {
    if (evaluateRuleOnChart(rule, calc).fired) {
      eventWindowHits += 1;
    }

    for (const shift of nonEventOffsets) {
      const shiftedLagna = (calc.ascendant.signIndex + shift) % 12;
      const shiftedPlanets = calc.planets.map((p) => ({
        ...p,
        wholeSignHouse: ((p.signIndex - shiftedLagna + 12) % 12) + 1,
      }));
      const shiftedCalc: CalculationResult = {
        ...calc,
        ascendant: {
          ...calc.ascendant,
          signIndex: shiftedLagna,
          signName: SIGNS[shiftedLagna].english,
        },
        planets: shiftedPlanets,
      };
      if (evaluateRuleOnChart(rule, shiftedCalc).fired) {
        nonEventControlHits += 1;
      }
    }
  }

  const eventHitRate = eventWindowHits / positiveCharts.length;
  const nonEventFalsePositiveRate = nonEventControlHits / Math.max(1, nonEventControlsTotal);
  const withinChartLift =
    nonEventFalsePositiveRate > 0
      ? Number((eventHitRate / nonEventFalsePositiveRate).toFixed(2))
      : eventHitRate > 0
        ? null
        : 1;
  const fishersExactP = computeFishersExactTwoTailedP(
    eventWindowHits,
    positiveCharts.length - eventWindowHits,
    nonEventControlHits,
    nonEventControlsTotal - nonEventControlHits,
  );

  return {
    chartsEvaluated: positiveCharts.length,
    eventWindowHits,
    eventWindowsTotal: positiveCharts.length,
    nonEventControlHits,
    nonEventControlsTotal,
    eventHitRate: Number(eventHitRate.toFixed(4)),
    nonEventFalsePositiveRate: Number(nonEventFalsePositiveRate.toFixed(4)),
    withinChartLift,
    fishersExactP,
    note: `Within-chart null control (${positiveCharts.length} true charts vs. ${nonEventControlsTotal} shifted non-event frames): ${(eventHitRate * 100).toFixed(1)}% true vs. ${(nonEventFalsePositiveRate * 100).toFixed(1)}% within-chart null (Fisher p = ${fishersExactP}).`,
  };
}

/**
 * Strict temporal holdout split: partitions cohort by birthYear < cutoffYear (in-sample) vs. >= cutoffYear (out-of-time).
 */
export function computeTemporalHoldoutMetrics(
  cases: BacktestCaseEvaluation[],
  cutoffYear?: number,
): BacktestTemporalHoldoutMetrics | null {
  const dated = cases.filter(
    (c): c is BacktestCaseEvaluation & { birthYear: number } =>
      typeof c.birthYear === 'number' && Number.isFinite(c.birthYear),
  );
  if (dated.length < 4) return null;

  const sortedYears = dated.map((c) => c.birthYear).sort((a, b) => a - b);
  const resolvedCutoff =
    typeof cutoffYear === 'number' && Number.isFinite(cutoffYear)
      ? Math.round(cutoffYear)
      : sortedYears[Math.floor(sortedYears.length * 0.7)];

  const pre = dated.filter((c) => c.birthYear < resolvedCutoff);
  const post = dated.filter((c) => c.birthYear >= resolvedCutoff);
  if (pre.length < 2 || post.length < 2) return null;

  const prePos = pre.filter((c) => c.cohort === 'positive');
  const preNeg = pre.filter((c) => c.cohort === 'negative_control');
  const postPos = post.filter((c) => c.cohort === 'positive');
  const postNeg = post.filter((c) => c.cohort === 'negative_control');

  const preHit = prePos.length > 0 ? prePos.filter((c) => c.fired).length / prePos.length : null;
  const preFpr = preNeg.length > 0 ? preNeg.filter((c) => c.fired).length / preNeg.length : null;
  const postTp = postPos.filter((c) => c.fired).length;
  const postFp = postNeg.filter((c) => c.fired).length;
  const postHit = postPos.length > 0 ? postTp / postPos.length : null;
  const postFpr = postNeg.length > 0 ? postFp / postNeg.length : null;
  const postP =
    postPos.length > 0 && postNeg.length > 0
      ? computeFishersExactTwoTailedP(postTp, postPos.length - postTp, postFp, postNeg.length - postFp)
      : null;

  const holdsOutOfTime =
    postHit !== null &&
    postFpr !== null &&
    postHit > postFpr &&
    (postP === null || postP < SIGNIFICANCE_ALPHA);

  return {
    cutoffYear: resolvedCutoff,
    preCutoffCases: pre.length,
    postCutoffCases: post.length,
    preCutoffHitRate: preHit !== null ? Number(preHit.toFixed(4)) : null,
    postCutoffHitRate: postHit !== null ? Number(postHit.toFixed(4)) : null,
    preCutoffControlFpr: preFpr !== null ? Number(preFpr.toFixed(4)) : null,
    postCutoffControlFpr: postFpr !== null ? Number(postFpr.toFixed(4)) : null,
    postCutoffPValue: postP,
    holdsOutOfTime,
    note: `Temporal split at ${resolvedCutoff}: pre-${resolvedCutoff} (n=${pre.length}) hit ${preHit !== null ? `${(preHit * 100).toFixed(0)}%` : '—'} vs. post-${resolvedCutoff} out-of-time (n=${post.length}) hit ${postHit !== null ? `${(postHit * 100).toFixed(0)}%` : '—'} / ctrl ${postFpr !== null ? `${(postFpr * 100).toFixed(0)}%` : '—'}${postP !== null ? ` (p=${postP})` : ''}.`,
  };
}

export function assembleBacktestResult(
  rule: ResearchRuleDefinition,
  cases: BacktestCaseEvaluation[],
  optionsOrRanAt?:
    | string
    | {
        ranAtIso?: string;
        totalRulesTested?: number;
        temporalCutoffYear?: number;
        withinChartControlMetrics?: BacktestWithinChartControlMetrics | null;
      },
): BacktestRunResult {
  const ranAtIso =
    typeof optionsOrRanAt === 'string'
      ? optionsOrRanAt
      : (optionsOrRanAt?.ranAtIso ?? new Date().toISOString());
  const rulesTestedCount =
    typeof optionsOrRanAt === 'object' && optionsOrRanAt?.totalRulesTested
      ? Math.max(1, Math.round(optionsOrRanAt.totalRulesTested))
      : 1;
  const temporalCutoffYear =
    typeof optionsOrRanAt === 'object' ? optionsOrRanAt?.temporalCutoffYear : undefined;
  const withinChartControlMetrics =
    typeof optionsOrRanAt === 'object' ? (optionsOrRanAt?.withinChartControlMetrics ?? null) : null;

  const positives = cases.filter((c) => c.cohort === 'positive');
  const controls = cases.filter((c) => c.cohort === 'negative_control');

  const tp = positives.filter((c) => c.fired).length;
  const fn = positives.length - tp;
  const fp = controls.filter((c) => c.fired).length;
  const tn = controls.length - fp;

  const positiveHitRate = positives.length > 0 ? tp / positives.length : 0;
  const controlFalsePositiveRate = controls.length > 0 ? fp / controls.length : 0;
  const sensitivity = positiveHitRate;
  const specificity = controls.length > 0 ? tn / controls.length : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;

  const liftRatio =
    controlFalsePositiveRate > 0
      ? Number((positiveHitRate / controlFalsePositiveRate).toFixed(2))
      : positiveHitRate > 0
        ? null
        : 1;

  const oddsRatio =
    fn * fp > 0 ? Number(((tp * tn) / (fn * fp)).toFixed(2)) : null;

  const fishersExactTwoTailedP = computeFishersExactTwoTailedP(tp, fn, fp, tn);
  // Conservative single-rule BH-FDR bound when testing across a family of rulesTestedCount
  const bhFdrQValue = Number(Math.min(1, fishersExactTwoTailedP * rulesTestedCount).toFixed(4));

  // Separate held-out validation cohort evaluation if holdout cases are present
  const holdoutCases = cases.filter((c) => c.split === 'holdout');
  const holdoutPos = holdoutCases.filter((c) => c.cohort === 'positive');
  const holdoutNeg = holdoutCases.filter((c) => c.cohort === 'negative_control');
  let holdoutMetrics: BacktestHoldoutMetrics | null = null;
  if (holdoutPos.length >= 2 && holdoutNeg.length >= 2) {
    const hTp = holdoutPos.filter((c) => c.fired).length;
    const hFn = holdoutPos.length - hTp;
    const hFp = holdoutNeg.filter((c) => c.fired).length;
    const hTn = holdoutNeg.length - hFp;
    const hPosRate = hTp / holdoutPos.length;
    const hNegRate = hFp / holdoutNeg.length;
    const hP = computeFishersExactTwoTailedP(hTp, hFn, hFp, hTn);
    holdoutMetrics = {
      totalCases: holdoutCases.length,
      positiveCount: holdoutPos.length,
      controlCount: holdoutNeg.length,
      positiveHitRate: Number(hPosRate.toFixed(4)),
      controlFalsePositiveRate: Number(hNegRate.toFixed(4)),
      liftRatio: hNegRate > 0 ? Number((hPosRate / hNegRate).toFixed(2)) : hPosRate > 0 ? null : 1,
      fishersExactTwoTailedP: hP,
      replicatedAtP05: hPosRate > hNegRate && hP < SIGNIFICANCE_ALPHA,
    };
  }

  const adequatelyPowered =
    positives.length >= MIN_CHARTS_PER_ARM_RECOMMENDED &&
    controls.length >= MIN_CHARTS_PER_ARM_RECOMMENDED;
  const powerStatus: BacktestRunResult['powerStatus'] = adequatelyPowered
    ? 'Adequately Powered'
    : 'Underpowered (< 20 per arm)';
  const powerWarning = adequatelyPowered
    ? null
    : `Cohort has ${positives.length} positive and ${controls.length} negative-control chart(s). Statistical inference requires at least ${MIN_CHARTS_PER_ARM_RECOMMENDED}–30 charts per arm to avoid spurious findings.`;

  const isSignificantAtFdr05 =
    adequatelyPowered &&
    positiveHitRate > controlFalsePositiveRate &&
    fishersExactTwoTailedP < SIGNIFICANCE_ALPHA &&
    bhFdrQValue < SIGNIFICANCE_ALPHA;

  let verdict: BacktestRunResult['verdict'];
  let interpretation: string;

  if (!adequatelyPowered) {
    verdict = 'Underpowered Sample — Add More Charts';
    interpretation = `Rule fired on ${(positiveHitRate * 100).toFixed(1)}% of positive charts (n=${positives.length}) vs. ${(controlFalsePositiveRate * 100).toFixed(1)}% of controls (n=${controls.length}), Fisher p = ${fishersExactTwoTailedP}. Add at least ${MIN_CHARTS_PER_ARM_RECOMMENDED} charts per arm before claiming statistical separation.`;
  } else if (isSignificantAtFdr05) {
    verdict = 'Statistically Elevated Over Control (p < 0.05, FDR-adjusted)';
    interpretation = `Rule fired on ${(positiveHitRate * 100).toFixed(1)}% of positive charts (n=${positives.length}) vs. ${(
      controlFalsePositiveRate * 100
    ).toFixed(1)}% of negative controls (n=${controls.length}), two-tailed Fisher p = ${fishersExactTwoTailedP}, BH-FDR q = ${bhFdrQValue} across ${rulesTestedCount} rule(s).${
      holdoutMetrics
        ? ` Held-out cohort (${holdoutMetrics.positiveCount}+${holdoutMetrics.controlCount}): ${(holdoutMetrics.positiveHitRate * 100).toFixed(1)}% vs ${(holdoutMetrics.controlFalsePositiveRate * 100).toFixed(1)}% (p=${holdoutMetrics.fishersExactTwoTailedP}).`
        : ''
    }`;
  } else {
    verdict = 'No Clear Lift Over Negative Controls';
    interpretation = `Rule fired on ${(positiveHitRate * 100).toFixed(1)}% of positive charts (n=${positives.length}) vs. ${(
      controlFalsePositiveRate * 100
    ).toFixed(1)}% of negative controls (n=${controls.length}), Fisher p = ${fishersExactTwoTailedP}, BH-FDR q = ${bhFdrQValue} (threshold p & q < ${SIGNIFICANCE_ALPHA}).`;
  }

  const temporalHoldoutMetrics = computeTemporalHoldoutMetrics(cases, temporalCutoffYear);

  return {
    ruleId: rule.id,
    ruleTitle: rule.title,
    tradition: rule.tradition,
    lineage: rule.lineage,
    sourceCitation: rule.sourceCitation,
    totalCases: cases.length,
    positiveCount: positives.length,
    controlCount: controls.length,
    confusionMatrix: { tp, fn, fp, tn },
    metrics: {
      positiveHitRate: Number(positiveHitRate.toFixed(4)),
      controlFalsePositiveRate: Number(controlFalsePositiveRate.toFixed(4)),
      sensitivity: Number(sensitivity.toFixed(4)),
      specificity: Number(specificity.toFixed(4)),
      precision: Number(precision.toFixed(4)),
      liftRatio,
      oddsRatio,
      fishersExactTwoTailedP,
      bhFdrQValue,
      rulesTestedCount,
      significanceThreshold: SIGNIFICANCE_ALPHA,
      isSignificantAtFdr05,
    },
    powerStatus,
    powerWarning,
    holdoutMetrics,
    withinChartControlMetrics,
    temporalHoldoutMetrics,
    verdict,
    interpretation,
    cases,
    ranAtIso,
  };
}
