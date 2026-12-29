import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDashaPeriodPrediction } from '../engine/ephemeris';
import type { BirthInput, CalculationConfig, DashaKpHouseGroupEval } from '../shared/types';
import {
  auditKpCuspLordshipParity,
  buildActiveGocharaContext,
  buildKpPlainEnglishTakeaway,
  filterAndSortKpDomains,
  formatInspectionDateContext,
  resolveEffectiveFriction,
} from './kpPredictionsViewModel';

const DEFAULT_CONFIG: CalculationConfig = {
  ayanamsa: 'lahiri',
  houseSystem: 'whole_sign',
  nodeMode: 'true',
  dashaYearMode: 'solar_365_2425',
  gulikaMode: 'separate_start_middle',
  vargaVariant: 'bphs_standard',
  jaiminiKarakaScheme: 'seven',
  arudhaExceptionMode: 'bphs_standard',
};

const INDIA_1947: BirthInput = {
  birthDate: '1947-08-15',
  birthTime: '00:00:00',
  latitude: 28.6139,
  longitude: 77.209,
  placeName: 'New Delhi, India',
  manualIanaZone: 'Asia/Kolkata',
  uncertaintyMinutes: 2,
};

test('formatInspectionDateContext unifies matching dates and labels divergent Snapshot vs Target Transit dates', () => {
  const same = formatInspectionDateContext('2026-12-19', '2026-12-19');
  assert.equal(same.isUnified, true);
  assert.equal(same.snapshotDate, '2026-12-19');
  assert.equal(same.targetTransitDate, '2026-12-19');
  assert.equal(same.tableTransitColumnLabel, 'Transit (2026-12-19)');

  const split = formatInspectionDateContext('2026-12-19', '2026-04-15');
  assert.equal(split.isUnified, false);
  assert.equal(split.snapshotDate, '2026-12-19');
  assert.equal(split.targetTransitDate, '2026-04-15');
  assert.equal(split.tableTransitColumnLabel, 'Target Transit (2026-04-15)');
});

test('KP engine maintains 100% Placidus cusp lordship parity between domain cards and 3-tier/4-tier table rows', async () => {
  const result3 = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Jupiter',
    pdLord: 'Saturn',
    startDateIso: '2026-01-01',
    endDateIso: '2026-06-30',
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
  });

  assert.equal(result3.kpStellarRows.length, 3);
  assert.equal(result3.kpStellarRows[2].role, 'Pratyantardasha');
  assert.deepEqual(auditKpCuspLordshipParity(result3), []);

  // Verify optional Sookshma (L4) adds a 4th stellar row with identical parity
  const result4 = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Jupiter',
    pdLord: 'Saturn',
    sdLord: 'Mercury',
    startDateIso: '2026-01-01',
    endDateIso: '2026-06-30',
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
  });

  assert.equal(result4.kpStellarRows.length, 4);
  assert.equal(result4.kpStellarRows[3].role, 'Sukshmadasha');
  assert.equal(result4.kpStellarRows[3].lord, 'Mercury');
  assert.deepEqual(auditKpCuspLordshipParity(result4), []);
});

test('Promise Strength is separated from Net Friction and non-KP citations are tagged as Cross-Check Overlay', async () => {
  const result = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Jupiter',
    pdLord: 'Saturn',
    startDateIso: '2026-01-01',
    endDateIso: '2026-06-30',
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
  });

  // Any card with counter-house hits on CSL or running Dasha lords must NOT be labeled Clear
  for (const group of result.kpHouseGroups) {
    const hasCounter =
      (group.cslNegationHits?.length ?? 0) > 0 || (group.dashaNegationLords?.length ?? 0) > 0;
    if (hasCounter) {
      assert.notEqual(
        resolveEffectiveFriction(group),
        'Clear',
        `Expected friction indicator on ${group.id} when counter-houses are present`,
      );
    }
    // Verify no non-KP citations leak into the primary KP 3-gate citations array
    for (const c of group.citations) {
      assert.ok(
        !/\b(BPHS|Jaimini)\b/i.test(c),
        `Non-KP citation leaked into KP 3-gate citations for ${group.id}: ${c}`,
      );
    }
  }

  // Spirituality carries BPHS/Jaimini strictly inside crossCheckOverlayCitations
  const spirituality = result.kpHouseGroups.find((g) => g.id === 'spirituality');
  assert.ok(spirituality);
  assert.ok(
    (spirituality.crossCheckOverlayCitations ?? []).some((c) => /BPHS|Jaimini/i.test(c)),
    'Expected BPHS/Jaimini reference in crossCheckOverlayCitations',
  );
});

test('Active Gochara Context deduplicates transit prose and plain-English takeaways stay within 5-6 sentences', async () => {
  const result = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Jupiter',
    pdLord: 'Saturn',
    startDateIso: '2026-01-01',
    endDateIso: '2026-06-30',
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
  });

  const ctx = buildActiveGocharaContext(result);
  assert.equal(ctx.transitDate, '2026-04-15');
  assert.equal(ctx.chips.length, 6);
  assert.deepEqual(
    ctx.chips.map((c) => c.planet),
    ['Saturn', 'Jupiter', 'Rahu', 'Ketu', 'Sun', 'Moon'],
  );
  assert.ok(ctx.moonTodaySummary && ctx.moonTodaySummary.startsWith('Moon in '));

  for (const group of result.kpHouseGroups) {
    const takeaway = buildKpPlainEnglishTakeaway(group, result);
    const sentences = takeaway
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    assert.ok(
      sentences.length >= 5 && sentences.length <= 6,
      `Expected 5-6 sentences for ${group.id}, got ${sentences.length}: ${takeaway}`,
    );
    // Ensure shared transit boilerplate is not repeated inside domain cards
    assert.ok(
      !/Slow transits on \d{4}-\d{2}-\d{2} have not yet locked/i.test(takeaway),
      `Repeated Gochara boilerplate found in ${group.id}`,
    );
  }
});

test('filterAndSortKpDomains computes exact filter counts and sorts cleanly by Strength and Next Trigger', () => {
  const mkGroup = (
    id: string,
    status: DashaKpHouseGroupEval['overallStatus'],
    dashaScore: number,
    netFriction: 'Clear' | 'Conditional / Friction' | 'Active Contradiction',
    transitConfirmation: DashaKpHouseGroupEval['transitConfirmation'],
    nextTriggerDate: string,
  ): DashaKpHouseGroupEval => ({
    id,
    domain: id,
    formulaHouses: [2, 6, 10, 11],
    negationHouses: [5, 8, 12],
    primaryCusp: 2,
    primaryCuspSubLord: 'Jupiter',
    cslPositiveHits: [2, 11],
    cslNegationHits: netFriction === 'Clear' ? [] : [8],
    natalPromise: 'Promised',
    promiseStrength: netFriction === 'Clear' ? 'Strong Promise' : 'Conditional Promise',
    netFriction,
    natalPromiseDetail: '',
    dashaMatchLords: ['MD Jupiter (H2,11)'],
    dashaNegationLords: netFriction === 'Clear' ? [] : ['AD Saturn (H8)'],
    dashaScore,
    transitConfirmation,
    transitTriggerDetail: '',
    nextTriggerDate,
    nextTriggerLabel: `Shift ~${nextTriggerDate}`,
    overallStatus: status,
    predictionText: '',
    citations: ['KP Reader III'],
    crossCheckOverlayCitations: [],
  });

  const sample = [
    mkGroup('dormant-early', 'Low / Dormant', 15, 'Clear', 'Awaiting Transit Trigger', '2026-02-01'),
    mkGroup(
      'active-friction',
      'High Probability (Promised + Activated)',
      82,
      'Conditional / Friction',
      'Partial Transit Support',
      '2026-05-10',
    ),
    mkGroup(
      'active-clear',
      'High Probability (Promised + Activated)',
      75,
      'Clear',
      'Confirmed & Active',
      '2026-04-15',
    ),
    mkGroup('watchful-one', 'Watchful / Caution', 30, 'Active Contradiction', 'Awaiting Transit Trigger', '2026-03-01'),
    mkGroup('moderate-one', 'Active (Moderate)', 58, 'Clear', 'Partial Transit Support', '2026-02-20'),
  ];

  const byStrength = filterAndSortKpDomains(sample, 'all', 'strength');
  assert.deepEqual(byStrength.counts, {
    all: 5,
    promised_active: 2,
    moderate: 1,
    watchful: 1,
    dormant: 1,
  });
  // Clean Clear Promised + Active ranks ahead of Conditional/Friction Promised + Active
  assert.equal(byStrength.items[0].id, 'active-clear');
  assert.equal(byStrength.items[1].id, 'active-friction');
  assert.equal(byStrength.items[2].id, 'moderate-one');
  assert.equal(byStrength.items[3].id, 'watchful-one');
  assert.equal(byStrength.items[4].id, 'dormant-early');

  // Filter strictly to Promised + Active
  const onlyPromised = filterAndSortKpDomains(sample, 'promised_active', 'strength');
  assert.equal(onlyPromised.items.length, 2);

  // Sort by Next Trigger puts Confirmed & Active first, then Partial earliest date, then Awaiting earliest date
  const byTrigger = filterAndSortKpDomains(sample, 'all', 'next_trigger');
  assert.equal(byTrigger.items[0].id, 'active-clear');
  assert.equal(byTrigger.items[1].id, 'moderate-one');
  assert.equal(byTrigger.items[2].id, 'active-friction');
  assert.equal(byTrigger.items[3].id, 'dormant-early');
  assert.equal(byTrigger.items[4].id, 'watchful-one');
});
