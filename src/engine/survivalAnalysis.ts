import type {
  CompetingRiskCause,
  CompetingRiskSummary,
  JournalEntryPlaintext,
  LogRankTestResult,
  SurvivalCurvePoint,
} from '../shared/types.ts';
import { resolveEntryOutcomeGrade } from './journalStats.ts';

interface SurvivalObservation {
  timeDays: number;
  cause: CompetingRiskCause | 'censored';
  highConviction: boolean;
}

function parseIsoUtcMs(iso: string): number {
  const clean = iso.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return Date.now();
  }
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function daysBetween(startIso: string, endIso: string): number {
  const ms = parseIsoUtcMs(endIso) - parseIsoUtcMs(startIso);
  return Math.max(1, Math.round(ms / 86_400_000));
}

/** Regularized incomplete gamma complementary Q(0.5, x/2) = erfc(sqrt(x/2)) for 1-df chi-square p-value. */
function chiSquare1DfPValue(chiSq: number): number {
  if (!Number.isFinite(chiSq) || chiSq <= 0) return 1;
  const x = Math.sqrt(chiSq / 2);
  // Abramowitz & Stegun 7.1.26 approximation for erfc(x)
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const erfc = poly * Math.exp(-x * x);
  return Math.max(0, Math.min(1, Number(erfc.toFixed(4))));
}

/**
 * Two-group Mantel-Cox log-rank test comparing time-to-event (hit) across
 * high-conviction vs. lower-conviction predictions, handling right-censoring and competing exits.
 */
function computeLogRankTest(observations: SurvivalObservation[]): LogRankTestResult | null {
  const groupA = observations.filter((o) => o.highConviction);
  const groupB = observations.filter((o) => !o.highConviction);
  if (groupA.length < 2 || groupB.length < 2) return null;

  const eventTimes = Array.from(
    new Set(observations.filter((o) => o.cause === 'hit').map((o) => o.timeDays)),
  ).sort((a, b) => a - b);

  if (eventTimes.length === 0) {
    return {
      groupALabel: 'High Conviction (≥60)',
      groupBLabel: 'Standard (<60)',
      groupAN: groupA.length,
      groupBN: groupB.length,
      groupAEvents: 0,
      groupBEvents: 0,
      chiSquare: 0,
      pValue: 1,
      note: 'No realized Hit events yet to compare survival curves across conviction bands.',
    };
  }

  let obsA = 0;
  let expA = 0;
  let varSum = 0;
  let eventsA = 0;
  let eventsB = 0;

  for (const t of eventTimes) {
    const nA = groupA.filter((o) => o.timeDays >= t).length;
    const nB = groupB.filter((o) => o.timeDays >= t).length;
    const n = nA + nB;
    if (n <= 1) continue;

    const dA = groupA.filter((o) => o.timeDays === t && o.cause === 'hit').length;
    const dB = groupB.filter((o) => o.timeDays === t && o.cause === 'hit').length;
    const d = dA + dB;
    eventsA += dA;
    eventsB += dB;
    obsA += dA;
    expA += (nA * d) / n;

    if (n > d) {
      varSum += (nA * nB * d * (n - d)) / (n * n * (n - 1));
    }
  }

  const chiSquare = varSum > 0 ? Math.pow(obsA - expA, 2) / varSum : 0;
  const pValue = chiSquare1DfPValue(chiSquare);

  return {
    groupALabel: 'High Conviction (≥60)',
    groupBLabel: 'Standard (<60)',
    groupAN: groupA.length,
    groupBN: groupB.length,
    groupAEvents: eventsA,
    groupBEvents: eventsB,
    chiSquare: Number(chiSquare.toFixed(3)),
    pValue,
    note:
      pValue < 0.05
        ? `High-conviction windows realize events faster/more frequently (χ²=${chiSquare.toFixed(2)}, p=${pValue.toFixed(3)}).`
        : `No statistically significant hazard separation yet between conviction bands (χ²=${chiSquare.toFixed(2)}, p=${pValue.toFixed(3)}).`,
  };
}

/**
 * Exact Kaplan-Meier overall event-free survival S(t) (with Greenwood 95% CI)
 * and Aalen-Johansen competing-risk Cumulative Incidence Functions (CIF_k(t))
 * for prediction journal entries:
 *  - hit (full realization)
 *  - partial (partial realization)
 *  - miss (window elapsed without realization)
 *  - no_call (abstention / unclear competing exit)
 *  - pending entries are right-censored at elapsed days up to asOfDateIso.
 */
export function computeCompetingRiskAnalysis(
  entries: JournalEntryPlaintext[],
  asOfDateIso: string,
): CompetingRiskSummary {
  const observations: SurvivalObservation[] = [];
  let censoredCount = 0;

  const causeCounts: Record<CompetingRiskCause, number> = {
    hit: 0,
    partial: 0,
    miss: 0,
    no_call: 0,
  };

  for (const e of entries) {
    const startIso = e.targetStartDate || e.loggedAtIso.slice(0, 10);
    const endIso = e.targetEndDate || startIso;
    const rawScore = e.predictionSnapshot?.rawScore ?? Math.round((e.priorProbability ?? 0.5) * 100);
    const highConviction = rawScore >= 60;

    if (e.status === 'pending') {
      const elapsed = daysBetween(startIso, asOfDateIso > startIso ? asOfDateIso : startIso);
      const maxWindow = daysBetween(startIso, endIso);
      observations.push({
        timeDays: Math.min(elapsed, maxWindow),
        cause: 'censored',
        highConviction,
      });
      censoredCount += 1;
      continue;
    }

    const grade = resolveEntryOutcomeGrade(e);
    const resolvedIso = e.resolvedAtIso ? e.resolvedAtIso.slice(0, 10) : endIso;
    const eventTime = daysBetween(startIso, resolvedIso > startIso ? resolvedIso : endIso);

    if (grade === 'hit') {
      causeCounts.hit += 1;
      observations.push({ timeDays: eventTime, cause: 'hit', highConviction });
    } else if (grade === 'partial') {
      causeCounts.partial += 1;
      observations.push({ timeDays: eventTime, cause: 'partial', highConviction });
    } else if (grade === 'miss') {
      causeCounts.miss += 1;
      observations.push({ timeDays: eventTime, cause: 'miss', highConviction });
    } else {
      causeCounts.no_call += 1;
      observations.push({ timeDays: eventTime, cause: 'no_call', highConviction });
    }
  }

  const totalCount = observations.length;
  const maxFollowUpDays =
    totalCount > 0 ? Math.max(...observations.map((o) => o.timeDays)) : 0;

  if (totalCount === 0) {
    return {
      totalObservations: 0,
      censoredCount: 0,
      causeCounts,
      medianEventFreeDays: null,
      maxFollowUpDays: 0,
      finalCifHit: 0,
      finalCifPartial: 0,
      finalCifMiss: 0,
      finalCifNoCall: 0,
      curve: [],
      logRank: null,
      summary: 'Log predictions to build Kaplan-Meier survival and Aalen-Johansen competing-risk curves.',
    };
  }

  const uniqueTimes = Array.from(new Set(observations.map((o) => o.timeDays))).sort((a, b) => a - b);

  let sOverall = 1.0;
  let greenwoodSum = 0;
  let cifHit = 0;
  let cifPartial = 0;
  let cifMiss = 0;
  let cifNoCall = 0;
  let medianEventFreeDays: number | null = null;

  const curve: SurvivalCurvePoint[] = [
    {
      day: 0,
      atRisk: totalCount,
      survivalOverall: 1,
      survivalCiLow: 1,
      survivalCiHigh: 1,
      cifHit: 0,
      cifPartial: 0,
      cifMiss: 0,
      cifNoCall: 0,
    },
  ];

  for (const t of uniqueTimes) {
    const atRisk = observations.filter((o) => o.timeDays >= t).length;
    if (atRisk <= 0) continue;

    const dHit = observations.filter((o) => o.timeDays === t && o.cause === 'hit').length;
    const dPartial = observations.filter((o) => o.timeDays === t && o.cause === 'partial').length;
    const dMiss = observations.filter((o) => o.timeDays === t && o.cause === 'miss').length;
    const dNoCall = observations.filter((o) => o.timeDays === t && o.cause === 'no_call').length;
    const dTotal = dHit + dPartial + dMiss + dNoCall;

    if (dTotal === 0) {
      // Pure censoring step
      continue;
    }

    const sPrev = sOverall;
    cifHit += (sPrev * dHit) / atRisk;
    cifPartial += (sPrev * dPartial) / atRisk;
    cifMiss += (sPrev * dMiss) / atRisk;
    cifNoCall += (sPrev * dNoCall) / atRisk;

    sOverall = sPrev * (1 - dTotal / atRisk);
    if (atRisk > dTotal) {
      greenwoodSum += dTotal / (atRisk * (atRisk - dTotal));
    }

    if (medianEventFreeDays === null && sOverall <= 0.5) {
      medianEventFreeDays = t;
    }

    const se = sOverall * Math.sqrt(Math.max(0, greenwoodSum));
    curve.push({
      day: t,
      atRisk,
      survivalOverall: Number(sOverall.toFixed(4)),
      survivalCiLow: Number(Math.max(0, sOverall - 1.96 * se).toFixed(4)),
      survivalCiHigh: Number(Math.min(1, sOverall + 1.96 * se).toFixed(4)),
      cifHit: Number(cifHit.toFixed(4)),
      cifPartial: Number(cifPartial.toFixed(4)),
      cifMiss: Number(cifMiss.toFixed(4)),
      cifNoCall: Number(cifNoCall.toFixed(4)),
    });
  }

  const logRank = computeLogRankTest(observations);

  const summary =
    causeCounts.hit + causeCounts.partial + causeCounts.miss + causeCounts.no_call === 0
      ? `${censoredCount} open prediction(s) currently right-censored across up to ${maxFollowUpDays}d follow-up.`
      : `Aalen-Johansen CIF at ${maxFollowUpDays}d: Hit ${(cifHit * 100).toFixed(1)}%, Partial ${(cifPartial * 100).toFixed(1)}%, Miss ${(cifMiss * 100).toFixed(1)}%, No-Call ${(cifNoCall * 100).toFixed(1)}% (${censoredCount} censored).${
          medianEventFreeDays !== null ? ` Median time to outcome: ${medianEventFreeDays}d.` : ''
        }`;

  return {
    totalObservations: totalCount,
    censoredCount,
    causeCounts,
    medianEventFreeDays,
    maxFollowUpDays,
    finalCifHit: Number(cifHit.toFixed(4)),
    finalCifPartial: Number(cifPartial.toFixed(4)),
    finalCifMiss: Number(cifMiss.toFixed(4)),
    finalCifNoCall: Number(cifNoCall.toFixed(4)),
    curve,
    logRank,
    summary,
  };
}
