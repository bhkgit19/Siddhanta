import type {
  CalculationConfig,
  CalibratedProbabilitySummary,
  CalibrationBin,
  ChartProfilePlaintext,
  DomainCalibrationCurve,
  JournalBreakdowns,
  JournalDimensionRow,
  JournalEntryPlaintext,
  LearnedDomainWeightsRow,
  OutcomeGrade,
  PlattCalibrationModel,
  TechniqueAccuracyRow,
  TechniqueCalibrationCurve,
} from '../shared/types.ts';

export const DEFAULT_PILLAR_WEIGHTS = {
  parashari: 0.25,
  jaimini: 0.23,
  kp: 0.28,
  transit: 0.24,
} as const;

/**
 * Deterministic short FNV-1a 32-bit hex hash for provenance tracking of engine config & pillar weights.
 */
function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function computeConfigHash(config: CalculationConfig): string {
  const canonical = [
    config.ayanamsa,
    config.houseSystem,
    config.nodeMode,
    config.dashaYearMode,
    config.vargaVariant ?? 'classical',
    config.gulikaMode ?? 'distinct_middle',
    config.jaiminiKarakaScheme ?? 'seven',
    config.kpAyanamsaVariant ?? 'kp_old',
  ].join('|');
  return `cfg_${fnv1aHex(canonical)}`;
}

export function computeWeightsHash(
  weights: { parashari: number; jaimini: number; kp: number; transit: number } = DEFAULT_PILLAR_WEIGHTS,
): string {
  const canonical = [
    weights.parashari.toFixed(3),
    weights.jaimini.toFixed(3),
    weights.kp.toFixed(3),
    weights.transit.toFixed(3),
  ].join('|');
  return `wts_${fnv1aHex(canonical)}`;
}

/**
 * Domain- and age-specific empirical base-rate priors (probability an event occurs within a 1-year window
 * without astrological timing). Keeps chance baselines realistic instead of a flat 50% coin flip.
 */
export function getDomainAgeBaseRate(domainOrCategory: string, ageYears?: number | null): number {
  const key = domainOrCategory.trim().toLowerCase();
  const age = typeof ageYears === 'number' && Number.isFinite(ageYears) ? ageYears : 32;

  if (key.includes('marriage') || key.includes('relationship') || key.includes('partner')) {
    if (age < 21) return 0.08;
    if (age <= 26) return 0.22;
    if (age <= 34) return 0.28;
    if (age <= 45) return 0.14;
    return 0.08;
  }
  if (key.includes('child') || key.includes('progeny') || key.includes('family')) {
    if (age < 22) return 0.08;
    if (age <= 35) return 0.22;
    if (age <= 42) return 0.12;
    return 0.05;
  }
  if (key.includes('career') || key.includes('authority') || key.includes('job')) {
    if (age < 22) return 0.24;
    if (age <= 38) return 0.34;
    if (age <= 55) return 0.25;
    return 0.16;
  }
  if (key.includes('property') || key.includes('home') || key.includes('vehicle')) {
    if (age < 24) return 0.1;
    if (age <= 45) return 0.2;
    return 0.14;
  }
  if (key.includes('wealth') || key.includes('finance')) {
    if (age < 25) return 0.2;
    if (age <= 55) return 0.3;
    return 0.22;
  }
  if (key.includes('travel') || key.includes('foreign') || key.includes('relocat')) {
    if (age <= 40) return 0.24;
    return 0.16;
  }
  if (key.includes('health')) {
    if (age < 35) return 0.14;
    if (age <= 55) return 0.22;
    return 0.32;
  }
  return 0.25;
}

export type CanonicalDomainKey =
  | 'career'
  | 'wealth'
  | 'marriage'
  | 'children'
  | 'health'
  | 'property'
  | 'travel'
  | 'general';

/**
 * Collapse journal categories and scanner domain ids onto one canonical domain key so
 * domain curves, domain pillar weights and base rates line up across engines
 * (e.g. "Career & Finances", "Career & Authority" and scanner id "career" all map to "career").
 */
export function canonicalizeDomainKey(domainOrCategory: string): CanonicalDomainKey {
  const key = (domainOrCategory || '').trim().toLowerCase();
  if (!key) return 'general';
  if (key.includes('marri') || key.includes('relationship') || key.includes('partner') || key.includes('love')) {
    return 'marriage';
  }
  if (key.includes('child') || key.includes('creativ') || key.includes('progeny') || key.includes('family')) {
    return 'children';
  }
  // Checked before wealth so composite labels like "Career & Finances" anchor to career.
  if (key.includes('career') || key.includes('authority') || key.includes('profession') || key.includes('job') || key.includes('work')) {
    return 'career';
  }
  if (key.includes('propert') || key.includes('home') || key.includes('asset') || key.includes('vastu')) {
    return 'property';
  }
  if (key.includes('wealth') || key.includes('financ') || key.includes('money') || key.includes('income')) {
    return 'wealth';
  }
  if (key.includes('travel') || key.includes('foreign') || key.includes('relocat') || key.includes('expans') || key.includes('learning') || key.includes('higher study')) {
    return 'travel';
  }
  if (key.includes('health') || key.includes('vital')) {
    return 'health';
  }
  return 'general';
}

/** Full-year age on a target date from YYYY-MM-DD strings; falls back to 32 for unknown dates. */
export function resolveAgeYearsAtDate(birthDateIso: string, onDateIso: string): number {
  const b = (birthDateIso || '').slice(0, 10).split('-').map(Number);
  const o = (onDateIso || '').slice(0, 10).split('-').map(Number);
  if (b.length !== 3 || o.length !== 3 || !b[0] || !o[0]) return 32;
  let age = o[0] - b[0];
  if ((o[1] ?? 1) < (b[1] ?? 1) || ((o[1] ?? 1) === (b[1] ?? 1) && (o[2] ?? 1) < (b[2] ?? 1))) {
    age -= 1;
  }
  return Math.max(0, Math.min(120, age));
}

export interface DomainBaseRatePrior {
  /** Shrunk prior probability to record when logging an uncalibrated prediction. */
  priorProbability: number;
  /** Classical age-conditioned domain base rate used as the shrinkage center. */
  classicalBaseRate: number;
  /** Raw journal hit rate for the selected domain (null when no resolved outcomes exist). */
  journalBaseRate: number | null;
  journalSampleSize: number;
  source: 'journal-shrunk' | 'classical';
  canonicalDomain: CanonicalDomainKey;
}

/**
 * Empirical-Bayes domain base-rate prior for journal logging.
 * Shrinks the resolved hit rate of the matching domain toward its age-conditioned
 * classical base rate, so uncalibrated saves no longer claim raw Score/100 probabilities.
 */
export function resolveDomainBaseRatePrior(
  entries: JournalEntryPlaintext[],
  domainOrCategory: string,
  ageYears?: number | null,
  shrinkageStrength: number = 10,
): DomainBaseRatePrior {
  const canonicalDomain = canonicalizeDomainKey(domainOrCategory);
  const classicalBaseRate = getDomainAgeBaseRate(canonicalDomain, ageYears);
  let credit = 0;
  let n = 0;
  for (const entry of entries) {
    const y = resolveOutcomeNumeric(entry);
    if (y === null) continue;
    const keys = [entry.predictionSnapshot?.domainId, entry.category].filter(
      (k): k is string => typeof k === 'string' && k.trim().length > 0,
    );
    if (!keys.some((k) => canonicalizeDomainKey(k) === canonicalDomain)) continue;
    credit += y;
    n += 1;
  }
  const strength = Math.max(0, shrinkageStrength);
  const posterior = (credit + strength * classicalBaseRate) / (n + strength);
  return {
    priorProbability: Number(Math.min(0.95, Math.max(0.05, posterior)).toFixed(2)),
    classicalBaseRate: Number(classicalBaseRate.toFixed(3)),
    journalBaseRate: n > 0 ? Number((credit / n).toFixed(3)) : null,
    journalSampleSize: n,
    source: n > 0 ? 'journal-shrunk' : 'classical',
    canonicalDomain,
  };
}

/**
 * Resolve effective OutcomeGrade for an entry (backward-compatible with legacy status-only entries).
 */
export function resolveEntryOutcomeGrade(entry: JournalEntryPlaintext): OutcomeGrade | 'pending' {
  if (entry.status === 'pending') return 'pending';
  if (entry.outcomeGrade) return entry.outcomeGrade;
  if (entry.status === 'hit') return 'hit';
  if (entry.status === 'miss') return 'miss';
  return 'unclear';
}

/**
 * Numeric outcome credit for calibration & scoring:
 * - hit = 1.0
 * - partial = 0.5
 * - miss = 0.0
 * - no_call / unclear / pending = null (excluded from Brier/Log-Loss; abstention tracked separately)
 */
export function resolveOutcomeNumeric(entry: JournalEntryPlaintext): number | null {
  const grade = resolveEntryOutcomeGrade(entry);
  if (grade === 'hit') return 1;
  if (grade === 'partial') return 0.5;
  if (grade === 'miss') return 0;
  return null;
}

function logFactorial(n: number): number {
  let sum = 0;
  for (let i = 2; i <= n; i++) {
    sum += Math.log(i);
  }
  return sum;
}

/**
 * Exact upper-tail binomial p-value: P(X >= k) for X ~ Binomial(n, p).
 */
export function binomialUpperTailPValue(hits: number, trials: number, pChance: number): number {
  const roundedHits = Math.round(hits);
  if (trials <= 0) return 1;
  if (roundedHits <= 0) return 1;
  const p = Math.min(0.999999, Math.max(0.000001, pChance));
  const logN = logFactorial(trials);
  let probSum = 0;
  for (let k = roundedHits; k <= trials; k++) {
    const logChoose = logN - logFactorial(k) - logFactorial(trials - k);
    const logProb = logChoose + k * Math.log(p) + (trials - k) * Math.log(1 - p);
    probSum += Math.exp(logProb);
  }
  return Math.min(1, Math.max(0, Number(probSum.toFixed(4))));
}

/**
 * 95% Wilson Score confidence interval for a proportion (effectiveHits / trials).
 */
export function wilsonConfidenceInterval(
  hits: number,
  trials: number,
  z: number = 1.959964,
): { low: number; high: number } | null {
  if (trials <= 0) return null;
  const p = Math.min(1, Math.max(0, hits / trials));
  const z2 = z * z;
  const denom = 1 + z2 / trials;
  const center = (p + z2 / (2 * trials)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials * trials))) / denom;
  return {
    low: Number(Math.max(0, center - half).toFixed(4)),
    high: Number(Math.min(1, center + half).toFixed(4)),
  };
}

function sigmoid(x: number): number {
  if (x >= 0) {
    const e = Math.exp(-x);
    return 1 / (1 + e);
  }
  const e = Math.exp(x);
  return e / (1 + e);
}

/**
 * Brier score = mean((predictedProb - outcome)^2). Supports fractional Partial Hit (0.5).
 */
export function computeBrierScore(
  pairs: Array<{ prob: number; outcome: number }>,
): number | null {
  if (pairs.length === 0) return null;
  const sum = pairs.reduce((acc, item) => {
    const p = Math.min(1, Math.max(0, item.prob));
    const diff = p - item.outcome;
    return acc + diff * diff;
  }, 0);
  return Number((sum / pairs.length).toFixed(4));
}

/**
 * Log-Loss (Binary Cross-Entropy) = -mean(y*ln(p) + (1-y)*ln(1-p)).
 * Lower is better (0 = perfect, ~0.693 = 50/50 coin flip). Heavily penalizes overconfident misses.
 */
export function computeLogLoss(
  pairs: Array<{ prob: number; outcome: number }>,
): number | null {
  if (pairs.length === 0) return null;
  const eps = 1e-4;
  const sum = pairs.reduce((acc, item) => {
    const p = Math.min(1 - eps, Math.max(eps, item.prob));
    const y = Math.min(1, Math.max(0, item.outcome));
    return acc - (y * Math.log(p) + (1 - y) * Math.log(1 - p));
  }, 0);
  return Number((sum / pairs.length).toFixed(4));
}

function extractEntryRawScore(entry: JournalEntryPlaintext): number {
  if (
    typeof entry.predictionSnapshot?.rawScore === 'number' &&
    Number.isFinite(entry.predictionSnapshot.rawScore)
  ) {
    return Math.min(100, Math.max(0, entry.predictionSnapshot.rawScore));
  }
  return Math.min(100, Math.max(0, Math.round(entry.priorProbability * 100)));
}

const BIN_EDGES: Array<[number, number, string]> = [
  [0, 20, '0–20'],
  [20, 40, '20–40'],
  [40, 60, '40–60'],
  [60, 80, '60–80'],
  [80, 101, '80–100'],
];

function buildCalibrationBins(
  items: Array<{ rawScore: number; prob: number; outcome: number }>,
  fallbackProbForMid?: (midFrac: number) => number,
): CalibrationBin[] {
  return BIN_EDGES.map(([lo, hi, label]) => {
    const inBin = items.filter((d) => d.rawScore >= lo && d.rawScore < hi);
    const binCredit = inBin.reduce((acc, d) => acc + d.outcome, 0);
    const ci = wilsonConfidenceInterval(binCredit, inBin.length);
    const midFrac = (lo + Math.min(100, hi)) / 200;
    return {
      binLabel: label,
      rangeMin: lo,
      rangeMax: Math.min(100, hi),
      count: inBin.length,
      meanPredictedProb:
        inBin.length > 0
          ? Number((inBin.reduce((a, b) => a + b.prob, 0) / inBin.length).toFixed(4))
          : Number((fallbackProbForMid ? fallbackProbForMid(midFrac) : midFrac).toFixed(4)),
      observedHitRate: inBin.length > 0 ? Number((binCredit / inBin.length).toFixed(4)) : 0,
      wilsonLow: ci?.low ?? 0,
      wilsonHigh: ci?.high ?? 1,
    };
  });
}

interface LogisticSample {
  x: number;
  y: number;
}

/**
 * L2-regularized logistic regression (Newton-Raphson) supporting fractional y in [0, 1].
 * Regularization shrinks toward (priorA, priorB), which lets domain curves be fit as
 * hierarchical partial pooling toward the global calibration curve.
 */
function fitLogisticParams(
  samples: LogisticSample[],
  lambda: number,
  initA: number,
  initB: number,
  priorA: number = 0,
  priorB: number = 0,
): { a: number; b: number } {
  const posCount = samples.filter((d) => d.y > 0).length;
  const negCount = samples.filter((d) => d.y < 1).length;
  let a = initA;
  let b = initB;

  for (let iter = 0; iter < 30; iter++) {
    let gA = lambda * (a - priorA);
    let gB = lambda * (b - priorB);
    let hAA = lambda;
    let hBB = lambda;
    let hAB = 0;

    for (const d of samples) {
      // Laplace smoothing for extreme 0/1 targets; preserve 0.5 for partial hits
      const t = d.y === 1 ? (posCount + 1) / (posCount + 2) : d.y === 0 ? 1 / (negCount + 2) : d.y;
      const p = sigmoid(a * d.x + b);
      const diff = p - t;
      const w = Math.max(1e-6, p * (1 - p));
      gA += diff * d.x;
      gB += diff;
      hAA += w * d.x * d.x;
      hBB += w;
      hAB += w * d.x;
    }

    const det = hAA * hBB - hAB * hAB;
    if (Math.abs(det) < 1e-10) break;
    const stepA = (hBB * gA - hAB * gB) / det;
    const stepB = (-hAB * gA + hAA * gB) / det;
    a -= Math.max(-2, Math.min(2, stepA));
    b -= Math.max(-2, Math.min(2, stepB));
    if (Math.abs(stepA) < 1e-5 && Math.abs(stepB) < 1e-5) break;
  }

  return { a, b };
}

const DOMAIN_CURVE_LAMBDA = 0.5;
const MIN_DOMAIN_RELATIVE_BRIER_IMPROVEMENT = 0.02;

/**
 * Fit per-domain Platt curves shrunk toward the global curve. A domain curve is only
 * marked calibrated if its deterministic 5-fold out-of-fold Brier score beats the global
 * curve's Brier score on the same domain by at least 2% (relative).
 */
function buildDomainCalibrationCurves(
  data: Array<LogisticSample & { domainKey: string; domainLabel: string }>,
  globalA: number,
  globalB: number,
  minDomainSampleSize: number,
): DomainCalibrationCurve[] {
  const groups = new Map<
    string,
    { labelCounts: Map<string, number>; items: LogisticSample[] }
  >();
  for (const d of data) {
    const group = groups.get(d.domainKey) ?? { labelCounts: new Map<string, number>(), items: [] };
    group.labelCounts.set(d.domainLabel, (group.labelCounts.get(d.domainLabel) ?? 0) + 1);
    group.items.push({ x: d.x, y: d.y });
    groups.set(d.domainKey, group);
  }

  const curves: DomainCalibrationCurve[] = [];
  for (const [domainKey, group] of groups.entries()) {
    const label =
      [...group.labelCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ??
      domainKey;
    const items = group.items;
    if (items.length < minDomainSampleSize) continue;
    const posCount = items.filter((d) => d.y > 0).length;
    const negCount = items.filter((d) => d.y < 1).length;
    if (posCount === 0 || negCount === 0) continue;

    const domainFit = fitLogisticParams(
      items,
      DOMAIN_CURVE_LAMBDA,
      globalA,
      globalB,
      globalA,
      globalB,
    );
    const globalBrier = computeBrierScore(
      items.map((d) => ({ prob: sigmoid(globalA * d.x + globalB), outcome: d.y })),
    );

    const folds = Math.min(5, items.length);
    const oofPairs: Array<{ prob: number; outcome: number }> = [];
    for (let fold = 0; fold < folds; fold++) {
      const train: LogisticSample[] = [];
      const test: LogisticSample[] = [];
      items.forEach((item, idx) => {
        if (idx % folds === fold) test.push(item);
        else train.push(item);
      });
      const trainPos = train.some((d) => d.y > 0);
      const trainNeg = train.some((d) => d.y < 1);
      if (train.length === 0 || !trainPos || !trainNeg) {
        for (const d of test) {
          oofPairs.push({ prob: sigmoid(globalA * d.x + globalB), outcome: d.y });
        }
        continue;
      }
      const foldFit = fitLogisticParams(
        train,
        DOMAIN_CURVE_LAMBDA,
        globalA,
        globalB,
        globalA,
        globalB,
      );
      for (const d of test) {
        oofPairs.push({ prob: sigmoid(foldFit.a * d.x + foldFit.b), outcome: d.y });
      }
    }
    const cvBrier = computeBrierScore(oofPairs);
    const isCalibrated =
      cvBrier !== null &&
      globalBrier !== null &&
      globalBrier > 0 &&
      cvBrier < globalBrier * (1 - MIN_DOMAIN_RELATIVE_BRIER_IMPROVEMENT);

    curves.push({
      domainKey,
      label,
      sampleSize: items.length,
      minSampleSize: minDomainSampleSize,
      isCalibrated,
      slopeA: Number(domainFit.a.toFixed(4)),
      interceptB: Number(domainFit.b.toFixed(4)),
      brierScore: cvBrier,
      globalBrierScoreOnDomain: globalBrier,
      summary: isCalibrated
        ? `Domain curve active on n=${items.length} (5-fold CV Brier ${cvBrier.toFixed(3)} vs global ${globalBrier.toFixed(3)} on ${label}).`
        : `Global curve retained on n=${items.length}: 5-fold domain Brier ${cvBrier !== null ? cvBrier.toFixed(3) : '—'} did not beat global ${globalBrier !== null ? globalBrier.toFixed(3) : '—'} by ${Math.round(MIN_DOMAIN_RELATIVE_BRIER_IMPROVEMENT * 100)}%.`,
    });
  }

  return curves.sort((a, b) => b.sampleSize - a.sampleSize);
}

export interface PlattFitOptions {
  /** When true, exclude entries logged strictly after `targetStartDate` to prevent hindsight bias. */
  prospectiveOnly?: boolean;
  /** When true, restrict calibration fitting to blind-graded outcomes only. */
  blindOnly?: boolean;
}

/**
 * True when an entry was logged on or before its target window opened (`targetStartDate`).
 * Falls back to `true` if either timestamp is absent/malformed so legacy records are preserved.
 */
export function isProspectiveEntry(entry: JournalEntryPlaintext): boolean {
  const loggedDate = (entry.loggedAtIso || '').slice(0, 10);
  const startDate = (entry.targetStartDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(loggedDate) || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return true;
  }
  return loggedDate <= startDate;
}

/**
 * Weighted Expected Calibration Error (ECE) across reliability bins:
 * sum((n_b / N) * |meanPredictedProb_b - observedHitRate_b|).
 */
export function computeExpectedCalibrationError(bins: CalibrationBin[]): number | null {
  const total = bins.reduce((acc, b) => acc + b.count, 0);
  if (total === 0) return null;
  const weightedGap = bins.reduce(
    (acc, b) => acc + (b.count / total) * Math.abs(b.meanPredictedProb - b.observedHitRate),
    0,
  );
  return Number(weightedGap.toFixed(4));
}

/**
 * Calibration-in-the-Large (CITL): observed mean outcome minus mean predicted probability.
 * Negative values indicate systematic overconfidence; positive values indicate underconfidence.
 */
export function computeCalibrationInTheLarge(
  pairs: Array<{ prob: number; outcome: number }>,
): number | null {
  if (pairs.length === 0) return null;
  const meanOutcome = pairs.reduce((acc, p) => acc + p.outcome, 0) / pairs.length;
  const meanProb = pairs.reduce((acc, p) => acc + p.prob, 0) / pairs.length;
  return Number((meanOutcome - meanProb).toFixed(4));
}

/**
 * Filters journal entries for prospective/blind calibration training while reporting how many
 * retrospective entries were excluded.
 */
export function filterCalibrationEntries(
  entries: JournalEntryPlaintext[],
  options: PlattFitOptions = {},
): {
  entries: JournalEntryPlaintext[];
  prospectiveCount: number;
  retrospectiveExcludedCount: number;
  blindGradedCount: number;
} {
  const prospectiveOnly = Boolean(options.prospectiveOnly);
  const blindOnly = Boolean(options.blindOnly);
  let prospectiveCount = 0;
  let retrospectiveExcludedCount = 0;
  let blindGradedCount = 0;
  const kept: JournalEntryPlaintext[] = [];

  for (const e of entries) {
    const prospective = isProspectiveEntry(e);
    if (prospective) prospectiveCount += 1;
    if (e.gradedBlind) blindGradedCount += 1;

    if (prospectiveOnly && !prospective) {
      retrospectiveExcludedCount += 1;
      continue;
    }
    if (blindOnly && !e.gradedBlind) {
      continue;
    }
    kept.push(e);
  }

  return { entries: kept, prospectiveCount, retrospectiveExcludedCount, blindGradedCount };
}

/**
 * Fits a regularized logistic (Platt) calibration curve p = sigmoid(a * (rawScore/100) + b)
 * using resolved entries (hit=1, partial=0.5, miss=0; no_call tracked as abstention),
 * reporting Brier score, Log-Loss, ECE, CITL, global reliability diagram, per-technique curves,
 * and domain-specific curves where enough resolved outcomes exist.
 */
export function fitPlattCalibration(
  entries: JournalEntryPlaintext[],
  minSampleSize: number = 15,
  minDomainSampleSize?: number,
  options?: PlattFitOptions,
): PlattCalibrationModel {
  const filtered = filterCalibrationEntries(entries, options);
  const scopedEntries = filtered.entries;
  const abstentionCount = scopedEntries.filter((e) => resolveEntryOutcomeGrade(e) === 'no_call').length;
  const partialCount = scopedEntries.filter((e) => resolveEntryOutcomeGrade(e) === 'partial').length;
  const effectiveMinDomain = minDomainSampleSize ?? Math.max(12, minSampleSize);

  const data = scopedEntries
    .map((e) => {
      const y = resolveOutcomeNumeric(e);
      if (y === null) return null;
      const rawScore = extractEntryRawScore(e);
      const domainLabel = e.category.trim() || e.predictionSnapshot?.domainId || 'General';
      return {
        entry: e,
        technique: e.techniqueUsed.trim() || 'Unspecified',
        rawScore,
        x: rawScore / 100,
        y,
        prior: Math.min(0.99, Math.max(0.01, e.priorProbability)),
        domainLabel,
        domainKey: canonicalizeDomainKey(e.predictionSnapshot?.domainId || domainLabel),
      };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

  const sampleSize = data.length;
  const creditSum = data.reduce((acc, d) => acc + d.y, 0);
  const posCount = data.filter((d) => d.y > 0).length;
  const negCount = data.filter((d) => d.y < 1).length;
  const baseRate = sampleSize > 0 ? creditSum / sampleSize : 0.5;

  const baselineBrierScore =
    sampleSize > 0
      ? computeBrierScore(data.map((d) => ({ prob: baseRate, outcome: d.y })))
      : null;
  const baselineLogLoss =
    sampleSize > 0
      ? computeLogLoss(data.map((d) => ({ prob: baseRate, outcome: d.y })))
      : null;

  const buildTechniqueCurves = (probFn: (x: number) => number): TechniqueCalibrationCurve[] => {
    const byTech = new Map<string, typeof data>();
    for (const d of data) {
      const list = byTech.get(d.technique) ?? [];
      list.push(d);
      byTech.set(d.technique, list);
    }
    const curves: TechniqueCalibrationCurve[] = [];
    for (const [technique, group] of byTech.entries()) {
      const pairs = group.map((g) => ({
        rawScore: g.rawScore,
        prob: probFn(g.x),
        outcome: g.y,
      }));
      curves.push({
        technique,
        sampleSize: group.length,
        brierScore: computeBrierScore(pairs),
        logLoss: computeLogLoss(pairs),
        bins: buildCalibrationBins(pairs, probFn),
      });
    }
    return curves.sort((a, b) => b.sampleSize - a.sampleSize);
  };

  if (sampleSize < minSampleSize || posCount === 0 || negCount === 0) {
    const rawPairs = data.map((d) => ({ rawScore: d.rawScore, prob: d.x, outcome: d.y }));
    const rawBrier = computeBrierScore(rawPairs);
    const rawLogLoss = computeLogLoss(rawPairs);
    const reliabilityBins = buildCalibrationBins(rawPairs);
    const expectedCalibrationError = computeExpectedCalibrationError(reliabilityBins);
    const calibrationInTheLarge = computeCalibrationInTheLarge(rawPairs);
    const byTechniqueCurves = buildTechniqueCurves((x) => x);

    return {
      isCalibrated: false,
      sampleSize,
      minSampleSize,
      slopeA: 0,
      interceptB: 0,
      brierScore: rawBrier,
      baselineBrierScore,
      logLoss: rawLogLoss,
      baselineLogLoss,
      expectedCalibrationError,
      calibrationInTheLarge,
      prospectiveCount: filtered.prospectiveCount,
      retrospectiveExcludedCount: filtered.retrospectiveExcludedCount,
      blindGradedCount: filtered.blindGradedCount,
      partialCount,
      abstentionCount,
      reliabilityBins,
      byTechniqueCurves,
      byDomainCurves: [],
      summary:
        sampleSize === 0
          ? `No resolved predictions yet (0/${minSampleSize}). Uncalibrated Signal Index (0–100) is displayed instead of percentages.`
          : `Collected ${sampleSize}/${minSampleSize} graded predictions (${creditSum.toFixed(1)} effective hits${partialCount ? `, ${partialCount} partial` : ''}${abstentionCount ? `, ${abstentionCount} abstained` : ''}). Resolve at least ${minSampleSize} graded entries with both hits and misses to unlock Platt probability calibration.`,
    };
  }

  // L2-regularized logistic regression via Newton-Raphson (supports fractional y in [0, 1])
  const smoothRate = (creditSum + 0.5) / (sampleSize + 1);
  const globalInitA = 1.0;
  const globalInitB = Math.log(smoothRate / (1 - smoothRate));
  const { a, b } = fitLogisticParams(data, 0.05, globalInitA, globalInitB);

  const probFn = (x: number) => sigmoid(a * x + b);
  const calibratedPairs = data.map((d) => ({
    prob: probFn(d.x),
    outcome: d.y,
    rawScore: d.rawScore,
  }));
  const brierScore = computeBrierScore(calibratedPairs);
  const logLoss = computeLogLoss(calibratedPairs);
  const reliabilityBins = buildCalibrationBins(calibratedPairs, probFn);
  const expectedCalibrationError = computeExpectedCalibrationError(reliabilityBins);
  const calibrationInTheLarge = computeCalibrationInTheLarge(calibratedPairs);
  const byTechniqueCurves = buildTechniqueCurves(probFn);
  const byDomainCurves = buildDomainCalibrationCurves(data, a, b, effectiveMinDomain);

  const skill =
    brierScore !== null && baselineBrierScore !== null && baselineBrierScore > 0
      ? Number(((1 - brierScore / baselineBrierScore) * 100).toFixed(1))
      : null;

  return {
    isCalibrated: true,
    sampleSize,
    minSampleSize,
    slopeA: Number(a.toFixed(4)),
    interceptB: Number(b.toFixed(4)),
    brierScore,
    baselineBrierScore,
    logLoss,
    baselineLogLoss,
    expectedCalibrationError,
    calibrationInTheLarge,
    prospectiveCount: filtered.prospectiveCount,
    retrospectiveExcludedCount: filtered.retrospectiveExcludedCount,
    blindGradedCount: filtered.blindGradedCount,
    partialCount,
    abstentionCount,
    reliabilityBins,
    byTechniqueCurves,
    byDomainCurves,
    summary: `Platt-calibrated from n=${sampleSize} graded entries (Brier ${brierScore?.toFixed(3) ?? '—'} vs. base ${baselineBrierScore?.toFixed(3) ?? '—'} · Log-Loss ${logLoss?.toFixed(3) ?? '—'}${expectedCalibrationError !== null ? ` · ECE ${expectedCalibrationError.toFixed(3)}` : ''}${calibrationInTheLarge !== null ? ` · CITL ${calibrationInTheLarge >= 0 ? '+' : ''}${calibrationInTheLarge.toFixed(3)}` : ''}${skill !== null ? ` · skill ${skill >= 0 ? '+' : ''}${skill}%` : ''}).`,
  };
}

interface PillarSample {
  domainKey: string;
  x: number[];
  y: number;
}

function fitPillarLogistic(
  group: PillarSample[],
  priorBeta: number[],
  lambda: number = 1.5,
): { beta: number[]; intercept: number } {
  // L2-regularized logistic regression with a Gaussian prior centered on classical weights.
  const beta = [...priorBeta];
  let intercept = -2.0;

  for (let iter = 0; iter < 60; iter++) {
    const grad = [0, 0, 0, 0];
    let gInt = 0;
    for (const row of group) {
      const z =
        intercept +
        beta[0] * row.x[0] +
        beta[1] * row.x[1] +
        beta[2] * row.x[2] +
        beta[3] * row.x[3];
      const p = sigmoid(z);
      const diff = p - row.y;
      gInt += diff;
      for (let j = 0; j < 4; j++) {
        grad[j] += diff * row.x[j];
      }
    }
    const lr = 0.08 / Math.max(1, Math.sqrt(group.length));
    intercept -= lr * (gInt + 0.1 * intercept);
    for (let j = 0; j < 4; j++) {
      const gReg = grad[j] + lambda * (beta[j] - priorBeta[j]);
      beta[j] = Math.max(0.05, beta[j] - lr * gReg);
    }
  }

  return { beta, intercept };
}

function crossValidatePillarProbabilities(
  group: PillarSample[],
  priorBeta: number[],
): number[] {
  const n = group.length;
  const predictions = new Array<number>(n).fill(0.5);
  if (n === 0) return predictions;
  const folds = Math.min(5, n);

  // Deterministic contiguous folds keep the evaluation reproducible for a given journal.
  for (let fold = 0; fold < folds; fold++) {
    const train: PillarSample[] = [];
    const testIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      if (i % folds === fold) testIndices.push(i);
      else train.push(group[i]);
    }
    if (train.length === 0) continue;
    const foldModel = fitPillarLogistic(train, priorBeta);
    for (const idx of testIndices) {
      const row = group[idx];
      const z =
        foldModel.intercept +
        foldModel.beta[0] * row.x[0] +
        foldModel.beta[1] * row.x[1] +
        foldModel.beta[2] * row.x[2] +
        foldModel.beta[3] * row.x[3];
      predictions[idx] = sigmoid(z);
    }
  }
  return predictions;
}

/**
 * Learn domain-specific pillar weights (Parashari, Jaimini, KP, Transit) from journal outcomes
 * via L2-regularized logistic regression with Bayesian shrinkage toward the prior weights.
 * Learned weights are only marked reliable when out-of-fold Brier score improves on fixed
 * defaults, preventing in-sample overfitting from being mistaken for predictive skill.
 */
export function fitDomainPillarWeights(
  entries: JournalEntryPlaintext[],
  minPerDomain: number = 8,
): LearnedDomainWeightsRow[] {
  const usable: PillarSample[] = entries
    .map((e) => {
      const y = resolveOutcomeNumeric(e);
      const ps = e.predictionSnapshot?.pillarScores;
      if (y === null || !ps) return null;
      const rawDomain = e.predictionSnapshot?.domainId || e.category || 'General';
      return {
        domainKey: canonicalizeDomainKey(rawDomain),
        x: [
          Math.min(1, Math.max(0, ps.parashari / 100)),
          Math.min(1, Math.max(0, ps.jaimini / 100)),
          Math.min(1, Math.max(0, ps.kp / 100)),
          Math.min(1, Math.max(0, ps.transit / 100)),
        ],
        y,
      };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

  if (usable.length === 0) return [];

  const groups = new Map<string, PillarSample[]>();
  groups.set('All Domains (Pooled)', usable);
  for (const item of usable) {
    const list = groups.get(item.domainKey) ?? [];
    list.push(item);
    groups.set(item.domainKey, list);
  }

  const priorBeta = [
    DEFAULT_PILLAR_WEIGHTS.parashari * 4,
    DEFAULT_PILLAR_WEIGHTS.jaimini * 4,
    DEFAULT_PILLAR_WEIGHTS.kp * 4,
    DEFAULT_PILLAR_WEIGHTS.transit * 4,
  ];
  const fixedW = [
    DEFAULT_PILLAR_WEIGHTS.parashari,
    DEFAULT_PILLAR_WEIGHTS.jaimini,
    DEFAULT_PILLAR_WEIGHTS.kp,
    DEFAULT_PILLAR_WEIGHTS.transit,
  ];

  const rows: LearnedDomainWeightsRow[] = [];
  const lambda = 1.5;

  for (const [domainKey, group] of groups.entries()) {
    if (domainKey !== 'All Domains (Pooled)' && group.length < 4) continue;

    const { beta, intercept } = fitPillarLogistic(group, priorBeta, lambda);

    // Diagonal Fisher information for approximate 95% CI half-width per pillar
    const info = [lambda, lambda, lambda, lambda];
    const learnedPairs: Array<{ prob: number; outcome: number }> = [];
    const fixedPairs: Array<{ prob: number; outcome: number }> = [];

    const oofProbs = crossValidatePillarProbabilities(group, priorBeta);

    group.forEach((row, idx) => {
      const p = sigmoid(
        intercept +
          beta[0] * row.x[0] +
          beta[1] * row.x[1] +
          beta[2] * row.x[2] +
          beta[3] * row.x[3],
      );
      const wVar = Math.max(1e-4, p * (1 - p));
      for (let j = 0; j < 4; j++) {
        info[j] += wVar * row.x[j] * row.x[j];
      }
      // Out-of-fold probabilities measure genuine generalization, not in-sample fit.
      learnedPairs.push({ prob: oofProbs[idx], outcome: row.y });
      const fixedProb =
        fixedW[0] * row.x[0] +
        fixedW[1] * row.x[1] +
        fixedW[2] * row.x[2] +
        fixedW[3] * row.x[3];
      fixedPairs.push({ prob: Math.min(0.99, Math.max(0.01, fixedProb)), outcome: row.y });
    });

    const betaSum = beta.reduce((a, b) => a + b, 0);
    const normW = beta.map((v) => Number((v / betaSum).toFixed(3)));
    const ciHalf = info.map((fi) =>
      Number(Math.min(0.35, (1.96 / Math.sqrt(fi)) / Math.max(1, betaSum)).toFixed(3)),
    );

    const learnedBrier = computeBrierScore(learnedPairs);
    const fixedBaselineBrier = computeBrierScore(fixedPairs);
    const learnedLogLoss = computeLogLoss(learnedPairs);
    const fixedBaselineLogLoss = computeLogLoss(fixedPairs);
    const brierDelta =
      learnedBrier !== null && fixedBaselineBrier !== null
        ? Number((fixedBaselineBrier - learnedBrier).toFixed(4))
        : 0;

    // Require both enough outcomes AND a held-out improvement before switching live weights.
    const isReliable =
      group.length >= minPerDomain &&
      brierDelta > 0.005 &&
      learnedBrier !== null &&
      fixedBaselineBrier !== null &&
      learnedBrier < fixedBaselineBrier;

    const improvementNote =
      group.length < minPerDomain
        ? `Exploratory only (n=${group.length}/${minPerDomain}): cross-validated Brier Δ ${brierDelta >= 0 ? '+' : ''}${brierDelta.toFixed(3)}; fixed weights remain active until enough outcomes accumulate.`
        : isReliable
          ? `Out-of-fold Brier improves by ${brierDelta.toFixed(3)} over fixed defaults (n=${group.length}); learned weights are applied.`
          : `Out-of-fold Brier does not beat fixed defaults (ΔBrier ${brierDelta >= 0 ? '+' : ''}${brierDelta.toFixed(3)}, n=${group.length}); fixed weights stay active.`;

    rows.push({
      domainKey,
      sampleSize: group.length,
      isReliable,
      weights: {
        parashari: normW[0],
        jaimini: normW[1],
        kp: normW[2],
        transit: normW[3],
      },
      ciHalfWidth: {
        parashari: ciHalf[0],
        jaimini: ciHalf[1],
        kp: ciHalf[2],
        transit: ciHalf[3],
      },
      learnedBrier,
      fixedBaselineBrier,
      learnedLogLoss,
      fixedBaselineLogLoss,
      improvementNote,
    });
  }

  return rows;
}

/**
 * Resolves the active pillar weights for a domain using L2-regularized learned weights
 * when enough graded observations exist (`isReliable === true`). Falls back to the
 * pooled reliable row, then to the caller's classical baseline weights.
 */
export function resolveDomainPillarWeights(
  domainKey: string,
  learnedRows: LearnedDomainWeightsRow[] | null | undefined,
  fallback: { parashari: number; jaimini: number; kp: number; transit: number } = DEFAULT_PILLAR_WEIGHTS,
): {
  weights: { parashari: number; jaimini: number; kp: number; transit: number };
  usedLearned: boolean;
  sourceDomainKey: string | null;
} {
  if (!learnedRows || learnedRows.length === 0) {
    return { weights: fallback, usedLearned: false, sourceDomainKey: null };
  }
  const canonicalKey = canonicalizeDomainKey(domainKey);
  const normalizedKey = domainKey.toLowerCase();
  const exact = learnedRows.find((r) => {
    if (!r.isReliable || r.domainKey === 'All Domains (Pooled)') return false;
    if (canonicalizeDomainKey(r.domainKey) === canonicalKey && canonicalKey !== 'general') {
      return true;
    }
    const rowLower = r.domainKey.toLowerCase();
    return (
      rowLower === normalizedKey ||
      rowLower.includes(normalizedKey) ||
      normalizedKey.includes(rowLower)
    );
  });
  if (exact) {
    return { weights: exact.weights, usedLearned: true, sourceDomainKey: exact.domainKey };
  }
  const pooled = learnedRows.find((r) => r.isReliable && r.domainKey === 'All Domains (Pooled)');
  if (pooled) {
    return { weights: pooled.weights, usedLearned: true, sourceDomainKey: pooled.domainKey };
  }
  return { weights: fallback, usedLearned: false, sourceDomainKey: null };
}

function logit(p: number): number {
  const safe = Math.min(0.99, Math.max(0.01, p));
  return Math.log(safe / (1 - safe));
}

export function predictCalibratedProbability(
  model: PlattCalibrationModel | null | undefined,
  rawScore: number,
  domainKey?: string | null,
  ageYears?: number | null,
): CalibratedProbabilitySummary | null {
  if (!model) return null;

  const canonicalDomain = domainKey ? canonicalizeDomainKey(domainKey) : null;
  const domainCurve =
    canonicalDomain && model.byDomainCurves
      ? model.byDomainCurves.find(
          (curve) => curve.isCalibrated && canonicalizeDomainKey(curve.domainKey) === canonicalDomain,
        )
      : undefined;

  const active = domainCurve
    ? {
        slopeA: domainCurve.slopeA,
        interceptB: domainCurve.interceptB,
        sampleSize: domainCurve.sampleSize,
        brierScore: domainCurve.brierScore,
        scope: 'domain' as const,
        domainKey: domainCurve.domainKey,
      }
    : model.isCalibrated && model.sampleSize >= model.minSampleSize
      ? {
          slopeA: model.slopeA,
          interceptB: model.interceptB,
          sampleSize: model.sampleSize,
          brierScore: model.brierScore,
          scope: 'global' as const,
          domainKey: undefined,
        }
      : null;

  if (!active) return null;

  const x = Math.min(100, Math.max(0, rawScore)) / 100;
  // Apply age-conditioned base-rate prior as a bounded log-odds shift relative to the
  // reference midpoint age (32). At age 32 or when omitted, the offset is exactly 0.
  let ageLogOddsOffset = 0;
  if (canonicalDomain && typeof ageYears === 'number' && Number.isFinite(ageYears)) {
    const ageRate = getDomainAgeBaseRate(canonicalDomain, ageYears);
    const refRate = getDomainAgeBaseRate(canonicalDomain, 32);
    ageLogOddsOffset = Math.max(-1.6, Math.min(1.6, logit(ageRate) - logit(refRate)));
  }
  const p = sigmoid(active.slopeA * x + active.interceptB + ageLogOddsOffset);
  // Wilson interval around the calibrated probability itself. This avoids presenting the
  // observed hit rate of a raw-score bin as if it were uncertainty on the calibrated estimate.
  const ci = wilsonConfidenceInterval(p * active.sampleSize, active.sampleSize);
  const low = ci?.low ?? Math.max(0, p - 0.15);
  const high = ci?.high ?? Math.min(1, p + 0.15);
  return {
    probabilityPercent: Math.round(p * 100),
    wilsonLowPercent: Math.round(low * 100),
    wilsonHighPercent: Math.round(high * 100),
    sampleSize: active.sampleSize,
    brierScore: active.brierScore,
    calibrationScope: active.scope,
    ...(active.domainKey ? { domainKey: active.domainKey } : {}),
  };
}

export function computeTechniqueAccuracy(entries: JournalEntryPlaintext[]): TechniqueAccuracyRow[] {
  const byTechnique = new Map<string, JournalEntryPlaintext[]>();
  for (const entry of entries) {
    const key = entry.techniqueUsed.trim() || 'Unspecified';
    const list = byTechnique.get(key) ?? [];
    list.push(entry);
    byTechnique.set(key, list);
  }

  const rows: TechniqueAccuracyRow[] = [];
  for (const [technique, group] of byTechnique.entries()) {
    const pendingCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'pending').length;
    const hitCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'hit').length;
    const partialCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'partial').length;
    const missCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'miss').length;
    const noCallCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'no_call').length;
    const unclearCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'unclear').length;

    const decided = group
      .map((e) => ({ entry: e, y: resolveOutcomeNumeric(e) }))
      .filter((x): x is { entry: JournalEntryPlaintext; y: number } => x.y !== null);
    const decidedCount = decided.length;

    let observedHitRate: number | null = null;
    let wilsonLow: number | null = null;
    let wilsonHigh: number | null = null;
    let brierScore: number | null = null;
    let logLoss: number | null = null;
    let expectedChanceRate: number | null = null;
    let liftOverChance: number | null = null;
    let binomialPValue: number | null = null;

    if (decidedCount > 0) {
      const creditSum = decided.reduce((acc, item) => acc + item.y, 0);
      observedHitRate = Number((creditSum / decidedCount).toFixed(4));
      const ci = wilsonConfidenceInterval(creditSum, decidedCount);
      wilsonLow = ci?.low ?? null;
      wilsonHigh = ci?.high ?? null;
      const pairs = decided.map((item) => ({
        prob: extractEntryRawScore(item.entry) / 100,
        outcome: item.y,
      }));
      brierScore = computeBrierScore(pairs);
      logLoss = computeLogLoss(pairs);
      const meanPrior =
        decided.reduce((acc, item) => acc + item.entry.priorProbability, 0) / decidedCount;
      expectedChanceRate = Number(meanPrior.toFixed(4));
      liftOverChance = Number((observedHitRate - expectedChanceRate).toFixed(4));
      binomialPValue = binomialUpperTailPValue(creditSum, decidedCount, expectedChanceRate);
    }

    const sampleAssessment: TechniqueAccuracyRow['sampleAssessment'] =
      decidedCount < 20
        ? 'Insufficient sample (n < 20)'
        : decidedCount < 50
          ? 'Preliminary (n = 20–49)'
          : 'Calibrated (n >= 50)';

    rows.push({
      technique,
      totalLogged: group.length,
      pendingCount,
      hitCount,
      partialCount,
      missCount,
      noCallCount,
      unclearCount,
      decidedCount,
      observedHitRate,
      wilsonLow,
      wilsonHigh,
      brierScore,
      logLoss,
      expectedChanceRate,
      liftOverChance,
      binomialPValue,
      sampleAssessment,
    });
  }

  return rows.sort((a, b) => b.totalLogged - a.totalLogged || a.technique.localeCompare(b.technique));
}

function buildDimensionRows(
  entries: JournalEntryPlaintext[],
  keyFn: (e: JournalEntryPlaintext) => string,
): JournalDimensionRow[] {
  const map = new Map<string, JournalEntryPlaintext[]>();
  for (const entry of entries) {
    const key = keyFn(entry).trim() || 'Unspecified';
    const list = map.get(key) ?? [];
    list.push(entry);
    map.set(key, list);
  }
  const rows: JournalDimensionRow[] = [];
  for (const [key, group] of map.entries()) {
    const decided = group
      .map((e) => ({ entry: e, y: resolveOutcomeNumeric(e) }))
      .filter((x): x is { entry: JournalEntryPlaintext; y: number } => x.y !== null);
    const hitCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'hit').length;
    const partialCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'partial').length;
    const missCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'miss').length;
    const noCallCount = group.filter((e) => resolveEntryOutcomeGrade(e) === 'no_call').length;
    const creditSum = decided.reduce((acc, item) => acc + item.y, 0);
    const ci = wilsonConfidenceInterval(creditSum, decided.length);
    const pairs = decided.map((item) => ({
      prob: extractEntryRawScore(item.entry) / 100,
      outcome: item.y,
    }));
    const brierScore = computeBrierScore(pairs);
    const logLoss = computeLogLoss(pairs);
    rows.push({
      key,
      label: key,
      totalLogged: group.length,
      decidedCount: decided.length,
      hitCount,
      partialCount,
      missCount,
      noCallCount,
      observedHitRate: decided.length > 0 ? Number((creditSum / decided.length).toFixed(4)) : null,
      wilsonLow: ci?.low ?? null,
      wilsonHigh: ci?.high ?? null,
      brierScore,
      logLoss,
    });
  }
  return rows.sort((a, b) => b.decidedCount - a.decidedCount || b.totalLogged - a.totalLogged);
}

export function computeJournalBreakdowns(entries: JournalEntryPlaintext[]): JournalBreakdowns {
  const byTechnique = computeTechniqueAccuracy(entries);
  const byDomain = buildDimensionRows(entries, (e) => e.category || 'General');
  const byDashaLevel = buildDimensionRows(
    entries,
    (e) => e.predictionSnapshot?.dashaLevel || 'MD / AD (Unspecified)',
  );
  const byConfig = buildDimensionRows(entries, (e) => {
    const cfg = e.predictionSnapshot?.config;
    if (!cfg) return 'Uncaptured / Manual';
    const hash = e.predictionSnapshot?.configHash ?? computeConfigHash(cfg);
    return `${cfg.ayanamsa} · ${cfg.houseSystem} · ${cfg.nodeMode} (${hash})`;
  });

  const calibration = fitPlattCalibration(entries);
  const learnedDomainWeights = fitDomainPillarWeights(entries);

  const decided = entries
    .map((e) => ({ entry: e, y: resolveOutcomeNumeric(e) }))
    .filter((x): x is { entry: JournalEntryPlaintext; y: number } => x.y !== null);
  const overallHits = entries.filter((e) => resolveEntryOutcomeGrade(e) === 'hit').length;
  const overallPartials = entries.filter((e) => resolveEntryOutcomeGrade(e) === 'partial').length;
  const overallNoCalls = entries.filter((e) => resolveEntryOutcomeGrade(e) === 'no_call').length;
  const creditSum = decided.reduce((acc, item) => acc + item.y, 0);
  const overallCi = wilsonConfidenceInterval(creditSum, decided.length);
  const pairs = decided.map((item) => ({
    prob: extractEntryRawScore(item.entry) / 100,
    outcome: item.y,
  }));
  const overallBrierScore = computeBrierScore(pairs);
  const overallLogLoss = computeLogLoss(pairs);

  return {
    byTechnique,
    byDomain,
    byDashaLevel,
    byConfig,
    learnedDomainWeights,
    calibration,
    overallDecided: decided.length,
    overallHits,
    overallPartials,
    overallNoCalls,
    overallHitRate: decided.length > 0 ? Number((creditSum / decided.length).toFixed(4)) : null,
    overallWilsonLow: overallCi?.low ?? null,
    overallWilsonHigh: overallCi?.high ?? null,
    overallBrierScore,
    overallLogLoss,
  };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportJournalToCsv(entries: JournalEntryPlaintext[]): string {
  const headers = [
    'id',
    'chartName',
    'loggedAtIso',
    'targetStartDate',
    'targetEndDate',
    'category',
    'techniqueUsed',
    'direction',
    'status',
    'outcomeGrade',
    'gradedBlind',
    'rawScore',
    'priorProbability',
    'engineVersion',
    'configHash',
    'weightsHash',
    'ayanamsa',
    'houseSystem',
    'nodeMode',
    'dashaSystem',
    'dashaLevel',
    'uncertaintyMinutes',
    'statement',
    'outcomeNotes',
    'resolvedAtIso',
  ];

  const lines = [headers.join(',')];
  for (const e of entries) {
    const snap = e.predictionSnapshot;
    const row = [
      e.id,
      e.chartName,
      e.loggedAtIso,
      e.targetStartDate,
      e.targetEndDate,
      e.category,
      e.techniqueUsed,
      e.direction ?? '',
      e.status,
      resolveEntryOutcomeGrade(e),
      e.gradedBlind ? 'true' : 'false',
      snap?.rawScore ?? '',
      e.priorProbability,
      snap?.engineVersion ?? '',
      snap?.configHash ?? (snap?.config ? computeConfigHash(snap.config) : ''),
      snap?.weightsHash ?? '',
      snap?.config?.ayanamsa ?? '',
      snap?.config?.houseSystem ?? '',
      snap?.config?.nodeMode ?? '',
      snap?.dashaSystem ?? '',
      snap?.dashaLevel ?? '',
      snap?.uncertaintyMinutes ?? '',
      e.statement,
      e.outcomeNotes,
      e.resolvedAtIso ?? '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export interface ConsentedCalibrationPool {
  entries: JournalEntryPlaintext[];
  chartIds: string[];
  chartCount: number;
  excludedUnconsentedChartCount: number;
  isPooled: boolean;
}

/**
 * Selects journal entries eligible for hierarchical Platt calibration & learned pillar-weight
 * pooling across charts while honoring explicit privacy/consent boundaries:
 * - Includes personal `isSelf` charts (non-demo).
 * - Includes third-party charts ONLY when `researchConsentOptIn === true`.
 * - Includes the currently active personal chart for its own calibration (never `isReferenceDemo`).
 * - Always excludes demo/reference charts so synthetic rows cannot pollute empirical curves.
 */
export function selectConsentedCalibrationEntries(
  allEntries: JournalEntryPlaintext[],
  allCharts: ChartProfilePlaintext[],
  activeChartId?: string | null,
): ConsentedCalibrationPool {
  const eligibleChartIds = new Set<string>();
  const excludedIds = new Set<string>();

  for (const chart of allCharts) {
    if (chart.isReferenceDemo) continue;
    if (chart.isSelf || chart.researchConsentOptIn || chart.id === activeChartId) {
      eligibleChartIds.add(chart.id);
    } else {
      excludedIds.add(chart.id);
    }
  }

  const pooledEntries = allEntries.filter((entry) => eligibleChartIds.has(entry.chartId));
  const usedChartIds = Array.from(new Set(pooledEntries.map((e) => e.chartId)));

  return {
    entries: pooledEntries,
    chartIds: usedChartIds,
    chartCount: usedChartIds.length,
    excludedUnconsentedChartCount: excludedIds.size,
    isPooled: usedChartIds.length > 1,
  };
}

export interface TimingErrorStats {
  sampleSize: number;
  /** Mean absolute error in days between actualEventDate and target window midpoint. */
  maeDays: number | null;
  /** Signed mean error in days (positive = occurred later than predicted midpoint). */
  meanSignedErrorDays: number | null;
  withinWindowCount: number;
  withinWindowRate: number | null;
}

function parseUtcDayMs(iso: string | undefined): number | null {
  const s = (iso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Measures timing accuracy across resolved entries carrying an `actualEventDate`:
 * - MAE in days relative to the predicted window midpoint `(targetStartDate + targetEndDate) / 2`
 * - Signed mean bias in days (positive = events happened later than predicted)
 * - Rate of events falling strictly inside `[targetStartDate, targetEndDate]`
 */
export function computeTimingErrorStats(entries: JournalEntryPlaintext[]): TimingErrorStats {
  const MS_PER_DAY = 86_400_000;
  let sampleSize = 0;
  let absErrSum = 0;
  let signedErrSum = 0;
  let withinWindowCount = 0;

  for (const e of entries) {
    if (e.status === 'pending' || !e.actualEventDate) continue;
    const actualMs = parseUtcDayMs(e.actualEventDate);
    const startMs = parseUtcDayMs(e.targetStartDate);
    const endMs = parseUtcDayMs(e.targetEndDate);
    if (actualMs === null || startMs === null || endMs === null) continue;

    const midMs = (startMs + endMs) / 2;
    const signedDays = (actualMs - midMs) / MS_PER_DAY;
    signedErrSum += signedDays;
    absErrSum += Math.abs(signedDays);
    if (actualMs >= Math.min(startMs, endMs) && actualMs <= Math.max(startMs, endMs)) {
      withinWindowCount += 1;
    }
    sampleSize += 1;
  }

  if (sampleSize === 0) {
    return {
      sampleSize: 0,
      maeDays: null,
      meanSignedErrorDays: null,
      withinWindowCount: 0,
      withinWindowRate: null,
    };
  }

  return {
    sampleSize,
    maeDays: Number((absErrSum / sampleSize).toFixed(1)),
    meanSignedErrorDays: Number((signedErrSum / sampleSize).toFixed(1)),
    withinWindowCount,
    withinWindowRate: Number((withinWindowCount / sampleSize).toFixed(3)),
  };
}
