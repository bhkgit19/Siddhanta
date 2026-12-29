import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILT_IN_BACKTEST_COHORT } from './researchLab.ts';
import {
  areCohortStatesEqual,
  deleteCohortCaseFromList,
  deleteCohortGroupFromList,
  parseCohortCsv,
  parseCohortsByChartMap,
  parseSavedCohortCases,
  parseSavedEnabledIds,
  resolveSavedCohortForChart,
  updateCohortCaseInList,
  validateCohortCaseDraft,
} from './backtestCohortStore.ts';

test('validateCohortCaseDraft normalizes valid positive and negative cohort edits', () => {
  const res = validateCohortCaseDraft(
    {
      label: '  Edited Positive Benchmark  ',
      birthDate: '1984-07-19',
      birthTime: '08:45',
      placeName: 'Bengaluru, India',
      latitude: '12.9716',
      longitude: '77.5946',
      cohort: 'negative_control',
      domain: 'wealth_finance',
      notes: 'Moved from positive to negative control after fact-check.',
    },
    'bt-pos-1',
  );

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.id, 'bt-pos-1');
    assert.equal(res.value.label, 'Edited Positive Benchmark');
    assert.equal(res.value.birthTime, '08:45:00');
    assert.equal(res.value.cohort, 'negative_control');
    assert.equal(res.value.latitude, 12.9716);
    assert.equal(res.value.longitude, 77.5946);
    assert.equal(res.value.isBuiltIn, false);
  }
});

test('validateCohortCaseDraft rejects invalid dates, times, labels, and coordinates', () => {
  const badDate = validateCohortCaseDraft(
    {
      label: 'Bad Date',
      birthDate: '1990-02-30',
      birthTime: '12:00',
      placeName: 'Delhi',
      latitude: 28.6,
      longitude: 77.2,
      cohort: 'positive',
      domain: 'career_promotion',
      notes: '',
    },
    'c1',
  );
  assert.equal(badDate.ok, false);

  const badCoords = validateCohortCaseDraft(
    {
      label: 'Bad Coords',
      birthDate: '1990-02-15',
      birthTime: '12:00:00',
      placeName: 'Nowhere',
      latitude: 120,
      longitude: 77.2,
      cohort: 'negative_control',
      domain: 'career_promotion',
      notes: '',
    },
    'c2',
  );
  assert.equal(badCoords.ok, false);

  const badTime = validateCohortCaseDraft(
    {
      label: 'Bad Time',
      birthDate: '1990-02-15',
      birthTime: '25:10',
      placeName: 'Delhi',
      latitude: 28.6,
      longitude: 77.2,
      cohort: 'positive',
      domain: 'career_promotion',
      notes: '',
    },
    'c3',
  );
  assert.equal(badTime.ok, false);
});

test('update, delete single, and delete cohort group helpers operate cleanly on positive and negative cohorts', () => {
  const initial = BUILT_IN_BACKTEST_COHORT;
  const initialPos = initial.filter((c) => c.cohort === 'positive').length;
  const initialNeg = initial.filter((c) => c.cohort === 'negative_control').length;
  assert.ok(initialPos >= 20, `Expected >= 20 positive controls, got ${initialPos}`);
  assert.ok(initialNeg >= 20, `Expected >= 20 negative controls, got ${initialNeg}`);
  assert.ok(initial.some((c) => c.split === 'holdout'), 'Expected holdout cases in built-in cohort');

  const validated = validateCohortCaseDraft(
    {
      label: 'Reassigned Control Case',
      birthDate: initial[0].birthDate,
      birthTime: '00:15',
      placeName: initial[0].placeName,
      latitude: initial[0].latitude,
      longitude: initial[0].longitude,
      cohort: 'negative_control',
      domain: 'career_promotion',
      notes: 'Switched cohort',
    },
    initial[0].id,
  );
  assert.equal(validated.ok, true);
  if (!validated.ok) return;

  const updated = updateCohortCaseInList(initial, initial[0].id, validated.value);
  assert.equal(updated.length, initial.length);
  assert.equal(updated[0].label, 'Reassigned Control Case');
  assert.equal(updated[0].cohort, 'negative_control');
  assert.equal(updated.filter((c) => c.cohort === 'positive').length, initialPos - 1);
  assert.equal(updated.filter((c) => c.cohort === 'negative_control').length, initialNeg + 1);

  const afterSingleDelete = deleteCohortCaseFromList(updated, 'bt-neg-1');
  assert.equal(afterSingleDelete.length, initial.length - 1);
  assert.equal(afterSingleDelete.some((c) => c.id === 'bt-neg-1'), false);

  const afterGroupDelete = deleteCohortGroupFromList(afterSingleDelete, 'negative_control');
  assert.equal(afterGroupDelete.length, initialPos - 1);
  assert.equal(afterGroupDelete.every((c) => c.cohort === 'positive'), true);
});

test('parseSavedCohortCases and parseSavedEnabledIds persist user deletions including empty cohort arrays', () => {
  const subset = BUILT_IN_BACKTEST_COHORT.slice(0, 3);
  const parsed = parseSavedCohortCases(JSON.stringify(subset), BUILT_IN_BACKTEST_COHORT);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].id, subset[0].id);

  const parsedEmpty = parseSavedCohortCases(JSON.stringify([]), BUILT_IN_BACKTEST_COHORT);
  assert.equal(parsedEmpty.length, 0);

  assert.equal(parseSavedCohortCases(null, BUILT_IN_BACKTEST_COHORT).length, BUILT_IN_BACKTEST_COHORT.length);
  assert.equal(parseSavedCohortCases('{bad json', BUILT_IN_BACKTEST_COHORT).length, BUILT_IN_BACKTEST_COHORT.length);

  const enabled = parseSavedEnabledIds(JSON.stringify([subset[0].id, 'deleted-id']), subset);
  assert.equal(enabled.size, 1);
  assert.equal(enabled.has(subset[0].id), true);
});

test('per-chart cohort resolution isolates cohorts across charts and detects unsaved diffs', () => {
  const chartACohort = BUILT_IN_BACKTEST_COHORT.slice(0, 4);
  const chartBCohort = BUILT_IN_BACKTEST_COHORT.slice(8, 11);

  const storedMap = parseCohortsByChartMap(
    JSON.stringify({
      chart_a: { cases: chartACohort, enabledIds: [chartACohort[0].id, chartACohort[2].id] },
      chart_empty: { cases: [], enabledIds: [] },
    }),
  );

  // Chart A resolves from per-chart local map
  const resolvedA = resolveSavedCohortForChart(
    { id: 'chart_a' },
    storedMap,
    BUILT_IN_BACKTEST_COHORT,
  );
  assert.equal(resolvedA.hasSavedCustomCohort, true);
  assert.equal(resolvedA.cases.length, 4);
  assert.deepEqual(resolvedA.enabledIds, [chartACohort[0].id, chartACohort[2].id]);

  // Chart B resolves directly from embedded chart profile (cloud-synced / encrypted chart)
  const resolvedB = resolveSavedCohortForChart(
    {
      id: 'chart_b',
      backtestCohort: chartBCohort,
      backtestEnabledCaseIds: [chartBCohort[1].id],
    },
    storedMap,
    BUILT_IN_BACKTEST_COHORT,
  );
  assert.equal(resolvedB.hasSavedCustomCohort, true);
  assert.equal(resolvedB.cases.length, 3);
  assert.deepEqual(resolvedB.enabledIds, [chartBCohort[1].id]);

  // Chart with no saved cohort falls back cleanly to defaults
  const resolvedDefault = resolveSavedCohortForChart(
    { id: 'chart_fresh' },
    storedMap,
    BUILT_IN_BACKTEST_COHORT,
  );
  assert.equal(resolvedDefault.hasSavedCustomCohort, false);
  assert.equal(resolvedDefault.cases.length, BUILT_IN_BACKTEST_COHORT.length);

  // Saved empty cohort is respected (not overwritten by defaults)
  const resolvedEmpty = resolveSavedCohortForChart(
    { id: 'chart_empty' },
    storedMap,
    BUILT_IN_BACKTEST_COHORT,
  );
  assert.equal(resolvedEmpty.hasSavedCustomCohort, true);
  assert.equal(resolvedEmpty.cases.length, 0);

  // Equality check detects checkbox or case edits
  assert.equal(
    areCohortStatesEqual(resolvedA.cases, new Set(resolvedA.enabledIds), resolvedA.cases, resolvedA.enabledIds),
    true,
  );
  assert.equal(
    areCohortStatesEqual(resolvedA.cases, new Set([chartACohort[0].id]), resolvedA.cases, resolvedA.enabledIds),
    false,
  );
});

test('parseCohortCsv parses valid quoted rows, holdout split, and reports invalid rows', () => {
  const csv = [
    'label,birthDate,birthTime,latitude,longitude,cohort,split,domain,placeName,notes',
    '"Case 01, Promotion",1986-04-12,07:35,17.385,78.4867,positive,holdout,career_promotion,"Hyderabad, India","Verified record"',
    'Control 01,1988-09-03,21:15:30,28.6139,77.209,negative_control,discovery,career_promotion,"New Delhi, India",Matched control',
    'Bad Row,1990-99-99,08:00,12.0,77.0,positive,discovery,career_promotion,Test,Invalid date',
  ].join('\n');

  const res = parseCohortCsv(csv, 'testcsv');
  assert.equal(res.cases.length, 2);
  assert.equal(res.errors.length, 1);
  assert.equal(res.cases[0].label, 'Case 01, Promotion');
  assert.equal(res.cases[0].placeName, 'Hyderabad, India');
  assert.equal(res.cases[0].split, 'holdout');
  assert.equal(res.cases[0].isBuiltIn, false);
  assert.equal(res.cases[1].cohort, 'negative_control');
  assert.equal(res.cases[1].birthTime, '21:15:30');
  assert.match(res.errors[0], /Row 4/);

  const missingCols = parseCohortCsv('name,dob\nAlice,1990-01-01');
  assert.equal(missingCols.cases.length, 0);
  assert.match(missingCols.errors[0], /Missing required CSV columns/);
});
