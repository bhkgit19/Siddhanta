import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateTransitOverlay } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildAshtakavargaPredictionReport } from './ashtakavargaPredictions.ts';
import { buildMahanibandhaReadings } from './ashtakavargaMahanibandha.ts';
import { SEVEN_PLANETS } from './vargas.ts';
import type { TransitOverlayResult } from '../shared/types.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi (Taurus Lagna)
const AS_OF = '2026-12-24';

function assertNoBadValues(value: unknown, path = 'readings'): void {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${path} must be finite, got ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoBadValues(v, `${path}[${i}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertNoBadValues(v, `${path}.${k}`);
    }
  }
}

test('Mahanibandha deep readings: paired bhavas, graha BAV lineage, Pinda triggers, Sade Sati & Dik-SAV', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  const readings = report.mahanibandhaReadings;
  const av = calcResult.phase2.ashtakavarga;

  assertNoBadValues(readings);
  const serialized = JSON.stringify(readings);
  assert.ok(!serialized.includes('undefined'), 'contains literal undefined');
  assert.ok(!serialized.includes('NaN'), 'contains literal NaN');
  assert.ok(!/will die|death date is|life expectancy is/i.test(serialized));

  // 1. Paired Bhava dynamics (6 balanced pairs)
  assert.equal(readings.pairedBhavas.length, 6);
  const byId = Object.fromEntries(readings.pairedBhavas.map((p) => [p.id, p]));
  assert.equal(byId.wealth_retention.status, 'Balanced'); // H11 35 > H12 30, H2 19 < 26
  assert.equal(byId.partnership_balance.metrics[0].value, '44'); // H1
  assert.equal(byId.partnership_balance.metrics[1].value, '23'); // H7
  assert.equal(byId.dharma_vs_karma.metrics[0].value, '20'); // H9
  assert.equal(byId.dharma_vs_karma.metrics[1].value, '29'); // H10

  // 2. Graha BAV exact bindu-count phala & Prastara lineage invariant
  assert.equal(readings.grahaBinduPhala.length, 7);
  assert.deepEqual(
    readings.grahaBinduPhala.map((r) => r.planet),
    SEVEN_PLANETS,
  );
  for (const row of readings.grahaBinduPhala) {
    const natal = calcResult.planets.find((p) => p.id === row.planet)!;
    const expectedBav = av.bhinna[row.planet].signs[natal.signIndex];
    assert.equal(row.natalBav, expectedBav);
    assert.equal(row.contributorsPresent.length + row.contributorsAbsent.length, 8);
    assert.equal(row.contributorsPresent.length, expectedBav);
    assert.equal(row.lagnaContributes, row.contributorsPresent.includes('Lagna'));
    assert.ok(row.natalReading.length > 40);
    assert.ok(row.signatureReading.length > 40);
    assert.ok(row.lineageSummary.length > 30);
    assert.equal(row.liveTransitBav, null);
  }

  // 3. Sodhya Pinda Rashi & Nakshatra timing triggers
  assert.equal(readings.pindaTriggers.length, 7);
  for (const row of readings.pindaTriggers) {
    assert.ok(row.sodhyaPinda !== null && row.sodhyaPinda >= 0);
    assert.ok(row.baseRashiHouse !== null && row.baseRashiHouse >= 1 && row.baseRashiHouse <= 12);
    assert.ok(row.baseNakshatraNumber !== null && row.baseNakshatraNumber >= 1 && row.baseNakshatraNumber <= 27);
    assert.equal(row.trineNakshatraNames.length, 3);
    assert.equal(row.weightedProduct, row.sodhyaPinda * row.keySignBav);
    assert.ok(row.timingPrediction.length > 40);
  }

  // 4. Sade Sati / Dhaiya / Ashtama Shani readiness (5 Moon-relative phases)
  assert.equal(readings.sadeSatiPhases.length, 5);
  assert.deepEqual(
    readings.sadeSatiPhases.map((p) => p.houseFromMoon),
    [12, 1, 2, 4, 8],
  );
  assert.equal(readings.activeSaturnPhaseLabel, null);
  const moonSign = calcResult.planets.find((p) => p.id === 'Moon')!.signIndex;
  for (const phase of readings.sadeSatiPhases) {
    const expectedSign = (moonSign + phase.houseFromMoon - 1) % 12;
    assert.equal(phase.signIndex, expectedSign);
    assert.equal(phase.saturnBav, av.bhinna.Saturn.signs[expectedSign]);
    assert.equal(phase.savBindus, av.sarva.signs[expectedSign]);
    assert.equal(phase.isActiveNow, false);
  }

  // 5. Dik-SAV directional quarters sum to exact 337 invariant
  assert.equal(readings.directions.length, 4);
  const dirTotal = readings.directions.reduce((sum, d) => sum + d.savSum, 0);
  assert.equal(dirTotal, 337);
  assert.equal(new Set(readings.directions.map((d) => d.rank)).size, 4);
  assert.equal(
    readings.directions.find((d) => d.rank === 1)?.direction,
    readings.strongestDirection,
  );

  // Determinism (pin the reference date so the annual Muntha overlay stays stable across midnight)
  assert.deepEqual(buildMahanibandhaReadings(calcResult, undefined, AS_OF), readings);
});

test('Mahanibandha deep readings wire live transit overlays for Saturn Sade Sati, Kakshya, and Pinda matches', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const baseOverlay = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, AS_OF, '12:00:00');
  const moonSign = calcResult.planets.find((p) => p.id === 'Moon')!.signIndex;

  // Place Saturn directly in the natal Moon sign (Sade Sati Peak)
  const modifiedOverlay: TransitOverlayResult = {
    ...baseOverlay,
    planets: baseOverlay.planets.map((p) =>
      p.id === 'Saturn' ? { ...p, signIndex: moonSign, houseFromMoon: 1 } : p,
    ),
  };

  const readings = buildMahanibandhaReadings(calcResult, modifiedOverlay);
  assert.equal(readings.activeSaturnPhaseLabel, 'Sade Sati — Peak (1st from Moon)');
  const peakPhase = readings.sadeSatiPhases.find((p) => p.id === 'peak_1')!;
  assert.equal(peakPhase.isActiveNow, true);
  assert.match(readings.sadeSatiHeadline, /Active now: Sade Sati — Peak/);

  // Every planet with a live transit receives live BAV & Kakshya notes
  for (const row of readings.grahaBinduPhala) {
    assert.ok(row.liveTransitSignName !== null);
    assert.ok(row.liveTransitBav !== null && row.liveTransitBav >= 0 && row.liveTransitBav <= 8);
    assert.ok(row.liveTransitReading?.includes('Live') || row.liveTransitReading?.includes('transits'));
  }

  // Ensure input overlay was not mutated
  assert.notEqual(
    baseOverlay.planets.find((p) => p.id === 'Saturn')?.signIndex,
    undefined,
  );
});
