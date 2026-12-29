import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import {
  GRAHA_GUNAKARA,
  RASHI_GUNAKARA,
  buildChhidraPoornaAnalysis,
  buildGunakaraAnalysis,
  buildKakshyaYogaPindaAnalysis,
  buildLagnaBavAnalysis,
  buildSamudayaAnalysis,
} from './ashtakavargaAdvancedRules.ts';
import { buildAshtakavargaPredictionReport } from './ashtakavargaPredictions.ts';
import { SEVEN_PLANETS } from './vargas.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi (Taurus Lagna)
const AS_OF = '2026-12-24';

function assertFinite(value: unknown, path = 'root'): void {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${path} must be finite, got ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertFinite(v, `${path}[${i}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertFinite(v, `${path}.${k}`);
    }
  }
}

test('Samudaya Ashtakavarga computes exact collective BAV group totals and house averages', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const samudaya = buildSamudayaAnalysis(calcResult);

  assert.equal(samudaya.groups.length, 5);
  const byId = Object.fromEntries(samudaya.groups.map((g) => [g.id, g]));
  assert.equal(byId.benefics.total, 162); // Jup 56 + Ven 52 + Mer 54
  assert.equal(byId.malefics.total, 126); // Sun 48 + Mar 39 + Sat 39
  assert.equal(byId.luminaries.total, 97); // Sun 48 + Mon 49
  assert.equal(byId.dharma_wealth.total, 108); // Jup 56 + Ven 52
  assert.equal(byId.action_career.total, 78); // Mar 39 + Sat 39
  assert.equal(samudaya.beneficVsMaleficDelta, 36);

  for (const group of samudaya.groups) {
    assert.equal(group.signs.length, 12);
    assert.equal(group.signs.reduce((s, v) => s + v, 0), group.total);
    assert.ok(group.prediction.length > 50);
  }
  assertFinite(samudaya);
});

test('Lagna Ashtakavarga (BPHS Ch. 66) enforces exact 49-bindu invariant and 386 study sum', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const lagnaBav = buildLagnaBavAnalysis(calcResult);

  assert.equal(lagnaBav.rows.length, 8);
  assert.equal(lagnaBav.columnTotals.length, 12);
  assert.equal(lagnaBav.grandTotal, 49);
  assert.equal(lagnaBav.combinedWithSavTotal, 386); // 337 + 49
  assert.equal(
    lagnaBav.rows.reduce((s, r) => s + r.total, 0),
    49,
  );
  for (let s = 0; s < 12; s++) {
    assert.equal(
      lagnaBav.rows.reduce((sum, r) => sum + r.bindusBySign[s], 0),
      lagnaBav.columnTotals[s],
    );
    assert.ok(lagnaBav.columnTotals[s] >= 0 && lagnaBav.columnTotals[s] <= 8);
  }
  assert.equal(lagnaBav.natalLagnaSignName, 'Taurus');
  assert.equal(lagnaBav.natalLagnaBindus, lagnaBav.columnTotals[1]);
  assertFinite(lagnaBav);
});

test('Chhidra (0-bindu) vs Poorna (8-bindu) detects exact extreme cells on 1947 reference chart', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const lagnaBav = buildLagnaBavAnalysis(calcResult);
  const cp = buildChhidraPoornaAnalysis(calcResult, lagnaBav);

  assert.ok(
    cp.chhidraCells.some((c) => c.series === 'Moon' && c.signName === 'Gemini' && c.bindus === 0),
    'expected Moon → Gemini Chhidra (0)',
  );
  assert.ok(
    cp.poornaCells.some((c) => c.series === 'Venus' && c.signName === 'Taurus' && c.bindus === 8),
    'expected Venus → Taurus Poorna (8)',
  );
  assert.match(cp.guidance, /over-extension|restraint|burnout/i);
  assertFinite(cp);
});

test('Rashi & Graha Gunakara multipliers match BPHS Ch. 71 exactly and reconcile Shodhya Pinda', async () => {
  assert.deepEqual(RASHI_GUNAKARA, [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12]);
  assert.deepEqual(GRAHA_GUNAKARA, {
    Sun: 5,
    Moon: 5,
    Mars: 8,
    Mercury: 5,
    Jupiter: 10,
    Venus: 7,
    Saturn: 5,
  });

  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const g = buildGunakaraAnalysis(calcResult);
  const sodhita = calcResult.phase2.ashtakavarga.sodhita!;

  assert.equal(g.rashiMultipliers.length, 12);
  assert.equal(g.grahaMultipliers.length, 7);
  assert.equal(g.planetRows.length, 7);

  for (const row of g.planetRows) {
    const ref = sodhita.pindaByPlanet[row.planet];
    assert.equal(row.rashiPinda, ref.rashiPinda);
    assert.equal(row.grahaPinda, ref.grahaPinda);
    assert.equal(row.sodhyaPinda, ref.sodhyaPinda);
    assert.equal(row.rashiPinda + row.grahaPinda, row.sodhyaPinda);
  }
  assertFinite(g);
});

test('Kakshya-Pinda & Yoga-Pinda produce deterministic ranked potency scores and wire into report', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const kyp = buildKakshyaYogaPindaAnalysis(calcResult);

  assert.equal(kyp.rows.length, 7);
  assert.deepEqual(
    kyp.rows.map((r) => r.planet),
    SEVEN_PLANETS,
  );
  assert.equal(new Set(kyp.rows.map((r) => r.kakshyaPindaRank)).size, 7);
  assert.equal(new Set(kyp.rows.map((r) => r.yogaPindaRank)).size, 7);
  for (const row of kyp.rows) {
    assert.ok(row.kakshyaPinda > 0);
    assert.ok(row.yogaPinda >= 0);
    assert.ok(row.reading.length > 40);
  }
  assert.deepEqual(buildKakshyaYogaPindaAnalysis(calcResult), kyp);

  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  assert.equal(report.mahanibandhaReadings.lagnaBav.grandTotal, 49);
  assert.equal(report.mahanibandhaReadings.samudaya.beneficVsMaleficDelta, 36);
  assert.equal(report.mahanibandhaReadings.gunakaraBreakdown.planetRows.length, 7);
  assert.equal(report.mahanibandhaReadings.kakshyaYogaPinda.rows.length, 7);
  assertFinite(report.mahanibandhaReadings);
});
