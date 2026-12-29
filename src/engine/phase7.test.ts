import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BTR_CATEGORY_GROUPS,
  BTR_EVENT_SPECS,
  DEFAULT_BTR_LOCKED_WEIGHTS,
  computeLockedWeightsHash,
  getDefaultBtrEventsForChart,
  normalizeLockedWeights,
} from './btr.ts';
import {
  BUILT_IN_BACKTEST_COHORT,
  DEFAULT_RESEARCH_RULES,
  computeFishersExactTwoTailedP,
  evaluateRuleOnChart,
} from './researchLab.ts';
import {
  calculateBirthTimeRectification,
  calculateChart,
  runMultiChartBacktest,
} from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';

test('BTR pre-run locked weights normalize to 100 and produce deterministic lock hashes', () => {
  const norm = normalizeLockedWeights({ dasha: 10, transit: 10, vargas: 10, kp: 10, chara: 10 });
  const sum = norm.dasha + norm.transit + norm.vargas + norm.kp + norm.chara;
  assert.equal(sum, 100);
  const h1 = computeLockedWeightsHash(DEFAULT_BTR_LOCKED_WEIGHTS);
  const h2 = computeLockedWeightsHash({ ...DEFAULT_BTR_LOCKED_WEIGHTS });
  assert.equal(h1, h2);
  assert.ok(h1.startsWith('LOCK-'));
});

test('Phase 7 Coarse-to-Fine BTR runs Swiss Ephemeris scan with Top-3 windows, LOO diagnostic & Inconclusive guardrails', async () => {
  const india = REFERENCE_CHARTS[0];
  const fullEvents = getDefaultBtrEventsForChart(india.birthDate, india.id);
  assert.equal(fullEvents.filter((e) => e.split === 'training').length, 10);
  assert.equal(fullEvents.filter((e) => e.split === 'holdout').length, 8);

  const scan = await calculateBirthTimeRectification({
    birth: {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    events: fullEvents,
    weights: DEFAULT_BTR_LOCKED_WEIGHTS,
    radiusMinutes: 24,
  });

  assert.ok(scan.searchWindow.totalCandidatesEvaluated >= 13);
  assert.ok(scan.topWindows.length >= 2 && scan.topWindows.length <= 3);
  assert.equal(scan.leaveOneOut.influentialEvents.length, 10);
  assert.ok(scan.lockStamp.weightHash.startsWith('LOCK-'));
  assert.ok(scan.scoreCurve.length === scan.searchWindow.totalCandidatesEvaluated);

  assert.equal(scan.eventCounts.minRecommendedTraining, 5);
  assert.equal(scan.eventCounts.minRecommendedHoldout, 5);

  // Underpowered event list (<5 training or <5 holdout) MUST return Inconclusive
  const tinyScan = await calculateBirthTimeRectification({
    birth: {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    events: fullEvents.slice(0, 4),
    weights: DEFAULT_BTR_LOCKED_WEIGHTS,
    radiusMinutes: 16,
  });

  assert.equal(tinyScan.status, 'Inconclusive');
  assert.ok(
    tinyScan.inconclusiveReasons.some((r) => r.includes('Training set') && r.includes('5–15')),
  );
  assert.ok(
    tinyScan.inconclusiveReasons.some((r) => r.includes('Holdout validation set') && r.includes('5–10')),
  );

  // Exactly 5 training + 5 holdout satisfies the minimum-count guardrails
  const fiveByFiveEvents = [
    ...fullEvents.filter((e) => e.split === 'training').slice(0, 5),
    ...fullEvents.filter((e) => e.split === 'holdout').slice(0, 5),
  ];
  const fiveByFiveScan = await calculateBirthTimeRectification({
    birth: {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    events: fiveByFiveEvents,
    weights: DEFAULT_BTR_LOCKED_WEIGHTS,
    radiusMinutes: 10,
  });
  assert.equal(fiveByFiveScan.eventCounts.training, 5);
  assert.equal(fiveByFiveScan.eventCounts.holdout, 5);
  assert.equal(
    fiveByFiveScan.inconclusiveReasons.some(
      (r) => r.includes('Training set') || r.includes('Holdout validation set'),
    ),
    false,
  );

  // Narrow ±5 min and ±10 min search windows use sub-minute (30s) fine precision
  const narrow5 = await calculateBirthTimeRectification({
    birth: {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    events: fullEvents,
    weights: DEFAULT_BTR_LOCKED_WEIGHTS,
    radiusMinutes: 5,
  });
  assert.equal(narrow5.searchWindow.radiusMinutes, 5);
  assert.equal(narrow5.searchWindow.coarseStepMinutes, 1);
  assert.ok(Math.abs(narrow5.searchWindow.fineStepMinutes - 5 / 60) < 1e-4);
  assert.ok(narrow5.scoreCurve.every((p) => p.offsetMinutes >= -5 && p.offsetMinutes <= 5));
  assert.ok(narrow5.topWindows.length >= 2 && narrow5.topWindows.length <= 3);

  const narrow10 = await calculateBirthTimeRectification({
    birth: {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    events: fullEvents,
    weights: DEFAULT_BTR_LOCKED_WEIGHTS,
    radiusMinutes: 10,
  });
  assert.equal(narrow10.searchWindow.radiusMinutes, 10);
  assert.equal(narrow10.searchWindow.coarseStepMinutes, 1);
  assert.ok(Math.abs(narrow10.searchWindow.fineStepMinutes - 5 / 60) < 1e-4);
  assert.ok(narrow10.scoreCurve.every((p) => p.offsetMinutes >= -10 && p.offsetMinutes <= 10));

  // Verify all 68 expanded BTR categories (sequential 1st-4th children, 2nd/3rd marriage, 1st/2nd spouse death, D-40/D-45/D-60)
  const allCats = Object.keys(BTR_EVENT_SPECS);
  assert.equal(allCats.length, 68);
  assert.equal(BTR_CATEGORY_GROUPS.length, 8);
  assert.equal(
    BTR_CATEGORY_GROUPS.reduce((sum, g) => sum + g.categories.length, 0),
    allCats.length,
  );
  const expandedEvents = [
    { id: 'c1', dateIso: '1952-03-10', category: 'foreign_study_education' as const, label: 'Masters Degree Abroad', split: 'training' as const },
    { id: 'c2', dateIso: '1955-08-19', category: 'first_child_birth' as const, label: 'Birth of First Child', split: 'training' as const },
    { id: 'c3', dateIso: '1958-11-04', category: 'second_child_birth' as const, label: 'Birth of Second Child', split: 'training' as const },
    { id: 'c4', dateIso: '1962-07-12', category: 'third_child_death' as const, label: 'Loss of Third Child', split: 'training' as const },
    { id: 'c5', dateIso: '1965-02-20', category: 'fourth_child_birth' as const, label: 'Birth of Fourth Child', split: 'training' as const },
    { id: 'c6', dateIso: '1968-05-14', category: 'first_spouse_death' as const, label: 'Bereavement of First Spouse', split: 'training' as const },
    { id: 'c7', dateIso: '1972-09-01', category: 'second_marriage' as const, label: 'Second Marriage', split: 'training' as const },
    { id: 'c8', dateIso: '1976-12-18', category: 'second_spouse_death' as const, label: 'Bereavement of Second Spouse', split: 'training' as const },
    { id: 'c9', dateIso: '1980-04-22', category: 'maternal_grandparent_death' as const, label: 'Maternal Grandparent Loss', split: 'holdout' as const },
    { id: 'c10', dateIso: '1984-06-15', category: 'paternal_grandparent_death' as const, label: 'Paternal Grandparent Loss', split: 'holdout' as const },
    { id: 'c11', dateIso: '1988-10-08', category: 'life_turning_point_d60' as const, label: 'Major Fate Turning Point', split: 'holdout' as const },
    { id: 'c12', dateIso: '1992-01-30', category: 'vehicle_accident' as const, label: 'Road Accident', split: 'holdout' as const },
    { id: 'c13', dateIso: '1995-04-12', category: 'chronic_illness_burnout' as const, label: 'Chronic Fatigue', split: 'holdout' as const },
    { id: 'c14', dateIso: '1998-09-25', category: 'legal_case_loss' as const, label: 'Court Verdict', split: 'holdout' as const },
    { id: 'c15', dateIso: '1950-06-11', category: 'younger_sibling_birth' as const, label: 'Younger Sibling Born', split: 'training' as const },
    { id: 'c16', dateIso: '2001-03-19', category: 'return_to_homeland' as const, label: 'Return Home', split: 'holdout' as const },
    { id: 'c17', dateIso: '2004-11-08', category: 'spiritual_pilgrimage' as const, label: 'Pilgrimage', split: 'holdout' as const },
    { id: 'c18', dateIso: '2007-07-01', category: 'retirement_pension' as const, label: 'Career Retirement', split: 'holdout' as const },
  ];
  const expandedScan = await calculateBirthTimeRectification({
    birth: {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    events: expandedEvents,
    weights: DEFAULT_BTR_LOCKED_WEIGHTS,
    radiusMinutes: 5,
  });
  assert.equal(expandedScan.topWindows[0].eventMatches.length, expandedEvents.length);
  for (const varga of ['D3', 'D4', 'D7', 'D9', 'D10', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']) {
    assert.ok(
      expandedScan.topWindows[0].eventMatches.some((m) => m.evidenceSummary.includes(varga)),
      `Expected ${varga} in BTR evidence summary`,
    );
  }

  // Verify classical KP predictive rules are wired into BTR candidate windows & per-event breakdowns
  const topWin = expandedScan.topWindows[0];
  assert.ok(topWin.lagnaStarLord && topWin.lagnaSubLord && topWin.lagnaSubSubLord);
  assert.ok(topWin.kpAuditSummary && topWin.kpAuditSummary.includes('SSL confirmed'));
  for (const evMatch of topWin.eventMatches) {
    assert.ok(evMatch.kpBreakdown, `Missing kpBreakdown on ${evMatch.eventId}`);
    assert.ok(evMatch.kpBreakdown.csl && evMatch.kpBreakdown.ssl);
    assert.ok(['Confirming', 'Mixed', 'Negating'].includes(evMatch.kpBreakdown.sslVerdict));
    assert.ok(
      ['Empty — Lord Primary', 'Occupied — Tenants Primary'].includes(
        evMatch.kpBreakdown.tenantLandlordStatus,
      ),
    );
    assert.ok(
      ['Aligned', 'Mixed Loop', 'Self-Sabotage Loop'].includes(
        evMatch.kpBreakdown.cuspalInterlinkStatus,
      ),
    );
    assert.equal(typeof evMatch.kpBreakdown.transitStarSubLocked, 'boolean');
    assert.equal(typeof evMatch.kpBreakdown.moonGoAheadMatched, 'boolean');
    assert.ok(
      evMatch.components.kp >= 5 && evMatch.components.kp <= 100,
      `KP BTR score out of bounds on ${evMatch.eventId}: ${evMatch.components.kp}`,
    );
  }
});

test('Rule Editor predicate evaluator executes all deterministic rule types on a Swiss Ephemeris chart', async () => {
  const india = REFERENCE_CHARTS[0];
  const chart = await calculateChart(
    {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    DEFAULT_CONFIG,
  );

  for (const rule of DEFAULT_RESEARCH_RULES) {
    const ev = evaluateRuleOnChart(rule, chart);
    assert.equal(typeof ev.fired, 'boolean');
    assert.ok(ev.matchedPredicates.length + ev.failedPredicates.length === rule.predicates.length);
  }
});

test('Exact two-tailed Fisher Exact Test matches exact mathematical benchmarks', () => {
  // Perfectly identical rates (4/8 vs 4/8) => p = 1.0
  assert.equal(computeFishersExactTwoTailedP(4, 4, 4, 4), 1);

  // Perfect separation (8/8 vs 0/8) => exact two-tailed p = 2 / C(16, 8) = 2 / 12870 ≈ 0.000155 -> rounds to 0.0002
  const pSep = computeFishersExactTwoTailedP(8, 0, 0, 8);
  assert.ok(pSep > 0 && pSep < 0.001, `Expected p < 0.001, got ${pSep}`);
});

test('Multi-Chart Backtesting Lab evaluates Positive & Negative Control cohorts with exact confusion matrix invariants', async () => {
  const sampleCohort = [
    ...BUILT_IN_BACKTEST_COHORT.filter((c) => c.cohort === 'positive').slice(0, 4),
    ...BUILT_IN_BACKTEST_COHORT.filter((c) => c.cohort === 'negative_control').slice(0, 4),
  ];
  const rule = DEFAULT_RESEARCH_RULES[0];
  const res = await runMultiChartBacktest({
    rule,
    cohortCases: sampleCohort,
    config: DEFAULT_CONFIG,
  });

  assert.equal(res.totalCases, 8);
  assert.equal(res.positiveCount, 4);
  assert.equal(res.controlCount, 4);
  assert.equal(res.confusionMatrix.tp + res.confusionMatrix.fn, 4);
  assert.equal(res.confusionMatrix.fp + res.confusionMatrix.tn, 4);
  assert.ok(res.metrics.fishersExactTwoTailedP >= 0 && res.metrics.fishersExactTwoTailedP <= 1);
  assert.equal(res.cases.length, 8);
});

test('BTR post-holdout classical diagnostics compute Pranapada, Kunda, Gulika, UL & Narayana hits', async () => {
  const { evaluateBtrCandidateClassicalDiagnostics } = await import('./btr.ts');
  const { computeNarayanaDasha } = await import('./multiDasha.ts');
  const { calculateChart } = await import('./ephemeris.ts');

  const chart = await calculateChart(
    {
      birthDate: '1947-08-15',
      birthTime: '00:00:00',
      latitude: 28.6139,
      longitude: 77.209,
      placeName: 'New Delhi, India',
      uncertaintyMinutes: 5,
    },
    DEFAULT_CONFIG,
  );
  const narayana = computeNarayanaDasha(
    chart.ascendant,
    chart.planets,
    '1947-08-14T18:30:00.000Z',
    'solar_365_2425',
  );
  const gulika = chart.phase2.upagrahas.find((u) => u.id === 'gulika');

  const diag = evaluateBtrCandidateClassicalDiagnostics({
    candidateAscendant: chart.ascendant,
    planets: chart.planets,
    specialLagnas: chart.phase2.specialLagnas,
    gulikaSignIndex: gulika ? gulika.signIndex : null,
    narayanaDasha: narayana,
    events: [
      { id: 'e1', dateIso: '1970-06-15', category: 'career_promotion', label: 'Career', split: 'training' },
      { id: 'e2', dateIso: '1975-03-10', category: 'marriage_partnership', label: 'Marriage', split: 'holdout' },
    ],
  });

  assert.ok(diag.pranapadaSign.length > 0);
  assert.ok(diag.kundaSign.length > 0);
  assert.ok(diag.upapadaSign.length > 0);
  assert.equal(diag.ulMarriageTotal, 1);
  assert.equal(diag.narayanaTotal, 2);
  assert.ok(diag.summary.includes('PP '));
  assert.ok(diag.summary.includes('UL '));
  assert.ok(diag.summary.includes('Narayana '));
});
