import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { evaluateTransitOverlay } from './ashtakavarga.ts';
import { buildLagnaBavAnalysis } from './ashtakavargaAdvancedRules.ts';
import {
  buildHouseContributorDiagnostics,
  buildPrasnaAnalysis,
  buildVarshaphalaOverlay,
  buildVayavyaAnalysis,
} from './ashtakavargaExtensions.ts';
import { buildAshtakavargaPredictionReport } from './ashtakavargaPredictions.ts';
import { SEVEN_PLANETS } from './vargas.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi (Taurus Lagna)
const AS_OF = '2026-12-24';

test('Vayavya age-span mapping (#4) sums house bands to exact 337 invariant', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const v = buildVayavyaAnalysis(calcResult);

  assert.equal(v.segments.length, 3);
  assert.equal(v.total, 337);
  // Taurus Lagna SAV: H1..H12 = [44, 19, 27, 27, 30, 25, 23, 28, 20, 29, 35, 30]
  assert.deepEqual(
    v.segments.map((s) => s.savSum),
    [117, 106, 114],
  );
  assert.equal(v.strongestId, 'early');
  assert.equal(v.weakestId, 'middle');
  assert.equal(v.segments.reduce((sum, s) => sum + s.savSum, 0), 337);
});

test('Prasna timing (#5b) computes Lagna BAV and Lagna-lord to Karyesha arc bindus for all 12 houses', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const lagnaBav = buildLagnaBavAnalysis(calcResult);
  const prasna = buildPrasnaAnalysis(calcResult, lagnaBav);

  assert.equal(prasna.houses.length, 12);
  assert.equal(prasna.lagnaLord, 'Venus');
  assert.equal(prasna.lagnaBavAtAscendant, lagnaBav.natalLagnaBindus);

  const h7 = prasna.houses.find((h) => h.house === 7)!;
  assert.equal(h7.karyesha, 'Mars');
  assert.ok(h7.bindusBetweenArc > 0);
  const h10 = prasna.houses.find((h) => h.house === 10)!;
  assert.equal(h10.karyesha, 'Saturn');
  assert.ok(h10.reading.length > 40);
});

test('House-level Prastara contributor cross-check (#6) audits pillars and lean (<25 SAV) houses', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const items = buildHouseContributorDiagnostics(calcResult);
  const audited = new Set(items.map((i) => i.house));

  for (const h of [2, 4, 5, 7, 9, 10]) {
    assert.ok(audited.has(h), `expected house H${h} in Prastara diagnostics`);
  }
  for (const item of items) {
    assert.equal(Object.keys(item.bavByPlanet).length, SEVEN_PLANETS.length);
    assert.ok(item.diagnosticReading.length > 40);
  }
});

test('Varshaphala Muntha AV overlay (#7) computes exact annual Muntha progression and natal overlay', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const v = buildVarshaphalaOverlay(calcResult, AS_OF);

  // 1947-08-15 -> 2026-12-24 = 79 completed years (Year 80)
  assert.equal(v.completedYears, 79);
  assert.equal(v.yearNumber, 80);
  // Taurus (1) + 79 = 80 mod 12 = 8 (Sagittarius, H8 from Taurus)
  assert.equal(v.munthaSignIndex, 8);
  assert.equal(v.munthaSignName, 'Sagittarius');
  assert.equal(v.munthaHouseFromNatalLagna, 8);
  assert.equal(v.munthaLord, 'Jupiter');
  assert.equal(v.munthaSavBindus, calcResult.phase2.ashtakavarga.sarva.signs[8]);
  assert.equal(v.munthaLordBavInMuntha, calcResult.phase2.ashtakavarga.bhinna.Jupiter.signs[8]);

  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  assert.equal(report.mahanibandhaReadings.varshaphalaOverlay.munthaSignName, 'Sagittarius');
  assert.equal(report.mahanibandhaReadings.vayavya.total, 337);
  assert.equal(report.mahanibandhaReadings.prasna.houses.length, 12);
});

test('Gochara Vedha override (#8) resists Vedha when BAV >= 5 and SAV >= 30, keeps Neutral otherwise', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSign = calcResult.ascendant.signIndex;
  const moonSign = calcResult.planets.find((p) => p.id === 'Moon')!.signIndex; // Cancer (3)

  // Sun favorable from Moon (3): H3 = Virgo (5, SAV=25 -> <30), H6 = Sag (8, SAV=20), H10 = Aries (0, SAV=30, Sun BAV=6 >=5!), H11 = Taurus (1, SAV=44, Sun BAV=4)
  // For Sun in H10 (Aries, sign 0): Vedha house is H4 from Moon = Libra (sign 6).
  assert.ok(av.bhinna.Sun.signs[0] >= 5 && av.sarva.signs[0] >= 30, 'expected Sun in Aries >=5 BAV and >=30 SAV');

  const overridden = evaluateTransitOverlay(lagnaSign, moonSign, av, [
    { id: 'Sun', lon: 0 * 30 + 10, speedLon: 1 }, // Aries (H10 from Moon, BAV 6, SAV 30)
    { id: 'Mars', lon: 6 * 30 + 10, speedLon: 0.5 }, // Libra (H4 from Moon -> obstructs Sun H10)
  ]);
  const sunOver = overridden.find((p) => p.id === 'Sun')!;
  assert.equal(sunOver.gocharaVerdict, 'Favorable');
  assert.match(sunOver.vedhaNote ?? '', /overridden via AV strength/i);

  // Sun in H11 (Taurus, sign 1): BAV=4 (<5), SAV=44. Vedha house is H5 = Scorpio (sign 7).
  assert.equal(av.bhinna.Sun.signs[1], 4);
  const blocked = evaluateTransitOverlay(lagnaSign, moonSign, av, [
    { id: 'Sun', lon: 1 * 30 + 10, speedLon: 1 }, // Taurus (H11 from Moon, BAV 4, SAV 44)
    { id: 'Mars', lon: 7 * 30 + 10, speedLon: 0.5 }, // Scorpio (H5 from Moon -> obstructs Sun H11)
  ]);
  const sunBlocked = blocked.find((p) => p.id === 'Sun')!;
  assert.equal(sunBlocked.gocharaVerdict, 'Neutral');
  assert.match(sunBlocked.vedhaNote ?? '', /Vedha from H5/);
  assert.ok(!(sunBlocked.vedhaNote ?? '').includes('overridden'));
});
