import test from 'node:test';
import assert from 'node:assert/strict';
import type { CalculationConfig } from '../shared/types.ts';
import { calculateChart, calculateTransitOverlay } from './ephemeris.ts';
import { buildMasterVerdictReport } from './masterVerdict.ts';
import { summarizeSensitivityEnsemble } from './stability.ts';
import { REFERENCE_CHARTS } from './referenceCharts.ts';

const DEFAULT_CALC_CONFIG: CalculationConfig = {
  ayanamsa: 'lahiri',
  houseSystem: 'whole_sign',
  nodeMode: 'true',
  dashaYearMode: 'solar_365_2425',
  gulikaMode: 'separate_start_middle',
  vargaVariant: 'bphs_standard',
  jaiminiKarakaScheme: 'seven',
  arudhaExceptionMode: 'bphs_standard',
};

const indiaBirth = {
  birthDate: REFERENCE_CHARTS[0].birthDate,
  birthTime: REFERENCE_CHARTS[0].birthTime,
  latitude: REFERENCE_CHARTS[0].latitude,
  longitude: REFERENCE_CHARTS[0].longitude,
  placeName: REFERENCE_CHARTS[0].placeName,
  manualIanaZone: REFERENCE_CHARTS[0].manualIanaZone,
  uncertaintyMinutes: 5,
};

test('buildMasterVerdictReport synthesizes Parashari, Jaimini, KP, and Live Transits across all 6 life domains', async () => {
  const [natalChart, transitOverlay] = await Promise.all([
    calculateChart(indiaBirth, DEFAULT_CALC_CONFIG),
    calculateTransitOverlay(indiaBirth, DEFAULT_CALC_CONFIG, '2026-12-20', '12:00:00'),
  ]);

  const report = buildMasterVerdictReport({
    natalChart,
    transitOverlay,
    targetDateIso: '2026-12-20',
  });

  assert.equal(report.hasLiveTransits, true);
  assert.equal(report.targetDateIso, '2026-12-20');
  assert.equal(report.domains.length, 6);
  assert.ok(report.headline.length > 12);
  assert.ok(report.executiveSynthesis.length > 100);
  assert.ok(report.liveSkyHeadline.includes('Jupiter in'));
  assert.equal(report.citations.length, 4);

  for (const dom of report.domains) {
    assert.equal(dom.pillars.length, 4);
    assert.deepEqual(
      dom.pillars.map((p) => p.pillar),
      ['Parashari', 'Jaimini', 'KP', 'Transits'],
    );
    assert.ok(dom.masterScore >= 0 && dom.masterScore <= 100);
    assert.ok(dom.systemsAgreeing >= 0 && dom.systemsAgreeing <= 4);
    assert.ok(dom.plainEnglishSummary.length > 30);
    assert.ok(dom.practicalFocus.length > 20);
    assert.ok(['High', 'Moderate', 'Low'].includes(dom.confidence));
    assert.ok(dom.confidenceReason.length > 0);
    // Without an empirically calibrated model, a reading must never claim High confidence.
    assert.notEqual(dom.confidence, 'High');
  }
});

test('buildMasterVerdictReport renders coherent natal + Dasha baseline synchronously even before transits resolve', async () => {
  const natalChart = await calculateChart(indiaBirth, DEFAULT_CALC_CONFIG);
  const report = buildMasterVerdictReport({
    natalChart,
    transitOverlay: null,
    targetDateIso: '2026-12-20',
  });

  assert.equal(report.hasLiveTransits, false);
  assert.equal(report.domains.length, 6);
  assert.ok(report.executiveSynthesis.includes('Parashari'));
  assert.ok(report.executiveSynthesis.includes('Jaimini'));
  assert.ok(report.executiveSynthesis.includes('KP'));
});

test('buildMasterVerdictReport lowers confidence (not outcome positivity) when birth time is unknown', async () => {
  const unknownBirth = {
    ...indiaBirth,
    isBirthTimeUnknown: true,
    unknownTimeReference: 'noon' as const,
  };
  const [knownChart, unknownChart] = await Promise.all([
    calculateChart(indiaBirth, DEFAULT_CALC_CONFIG),
    calculateChart(unknownBirth, DEFAULT_CALC_CONFIG),
  ]);
  // Copy identical planetary placements onto unknown-birth flag to isolate the uncertainty effect.
  const isolatedUnknownChart = {
    ...knownChart,
    isBirthTimeUnknown: true,
    unknownTimeReference: 'noon' as const,
  };
  const knownReport = buildMasterVerdictReport({
    natalChart: knownChart,
    transitOverlay: null,
    targetDateIso: '2026-12-20',
  });
  const unknownReport = buildMasterVerdictReport({
    natalChart: isolatedUnknownChart,
    transitOverlay: null,
    targetDateIso: '2026-12-20',
  });

  // Sanity check that an unknown-birth chart itself calculates cleanly.
  assert.equal(unknownChart.isBirthTimeUnknown, true);

  for (let i = 0; i < knownReport.domains.length; i++) {
    const k = knownReport.domains[i];
    const u = unknownReport.domains[i];
    assert.equal(
      u.masterScore,
      k.masterScore,
      `Expected ${k.domainId} score to remain unbiased under birth-time uncertainty`,
    );
    assert.equal(u.confidence, 'Low');
  }
});

test('summarizeSensitivityEnsemble reports exact hold counts and rates within ±uncertaintyMinutes', () => {
  const baseSample = {
    shiftedLocalTime: '00:00:00',
    lagnaSignName: 'Taurus',
    lagnaDegreeFormatted: '7°44′',
    lagnaSignChanged: false,
    navamshaLagnaSignName: 'Pisces',
    navamshaLagnaChanged: false,
    moonNakshatraPada: 'Pushya 2',
    moonPadaChanged: false,
    bhavaShifts: [] as string[],
    dashaBalanceDeltaDays: 0,
    anyCriticalFlip: false,
  };

  const ens = summarizeSensitivityEnsemble({
    uncertaintyMinutes: 5,
    verdict: 'Moderate sensitivity',
    summary: 'test',
    lagnaNextBoundaryMinutes: 20,
    lagnaPrevBoundaryMinutes: 20,
    navamshaNextBoundaryMinutes: 4,
    navamshaPrevBoundaryMinutes: 10,
    nodeModeDiscrepancy: null,
    samples: [
      { ...baseSample, offsetMinutes: -10, lagnaSignChanged: true, anyCriticalFlip: true }, // outside ±5m
      { ...baseSample, offsetMinutes: -5, dashaBalanceDeltaDays: -2.5 },
      { ...baseSample, offsetMinutes: 0 },
      { ...baseSample, offsetMinutes: 5, navamshaLagnaChanged: true, bhavaShifts: ['Moon H3->H4'], anyCriticalFlip: true, dashaBalanceDeltaDays: 3.2 },
    ],
  });

  assert.equal(ens.totalSamples, 3);
  assert.equal(ens.lagnaHoldCount, 3);
  assert.equal(ens.navamshaHoldCount, 2);
  assert.equal(ens.bhavaHoldCount, 2);
  assert.equal(ens.overallHoldCount, 2);
  assert.equal(ens.maxDashaBalanceDeltaDays, 3.2);
  assert.match(ens.verdictLabel, /Flips in 1\/3 samples/);
});

test('buildMasterVerdictReport wires Sade Sati / Ashtama Shani, Chandra Bala & Moorthi Nirnaya into transit audit', async () => {
  const [natalChart, transitOverlay] = await Promise.all([
    calculateChart(indiaBirth, DEFAULT_CALC_CONFIG),
    calculateTransitOverlay(indiaBirth, DEFAULT_CALC_CONFIG, '2026-12-20', '12:00:00'),
  ]);
  const natalMoonSign = natalChart.planets.find((p) => p.id === 'Moon')!.signIndex;
  // Force transit Saturn directly over natal Moon (Sade Sati Peak) and transit Moon in natal Moon sign (Gold Murti + Supportive Chandra Bala)
  const patchedOverlay = {
    ...transitOverlay,
    planets: transitOverlay.planets.map((tp) =>
      tp.id === 'Saturn'
        ? { ...tp, signIndex: natalMoonSign, signName: 'Cancer' }
        : tp.id === 'Moon'
          ? { ...tp, signIndex: natalMoonSign, signName: 'Cancer' }
          : tp,
    ),
  };

  const report = buildMasterVerdictReport({
    natalChart,
    transitOverlay: patchedOverlay,
    targetDateIso: '2026-12-20',
  });
  const transitAudit = report.domains[0].pillars.find((p) => p.pillar === 'Transits')!.auditDetail;
  assert.match(transitAudit, /Sade Sati \(Peak/);
  assert.match(transitAudit, /Chandra Bala H1 \(Supportive\)/);
  assert.match(transitAudit, /Moorthi: Gold \(Swarna\)/);
});
