import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateTransitOverlay } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildSpecializedTechniques } from './ashtakavargaSpecialized.ts';
import { buildAshtakavargaPredictionReport } from './ashtakavargaPredictions.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi
const AS_OF = '2026-12-24';

test('Specialized Ashtakavarga techniques: micro-kakshyas, karaka counting, modality quads, AV marga, Paka Lagna & Medini', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const spec = buildSpecializedTechniques(calcResult);

  // 1. Sun & Moon Micro-Kakshya Timing
  assert.equal(spec.microKakshyaTiming.length, 2);
  assert.deepEqual(
    spec.microKakshyaTiming.map((r) => r.planet),
    ['Sun', 'Moon'],
  );
  for (const r of spec.microKakshyaTiming) {
    assert.ok(r.degToNextBoundary > 0 && r.degToNextBoundary <= 3.75);
    assert.ok(r.estTimeToNext.length > 0);
  }

  // 2. Karaka counting (non-fatalistic care windows + santana + vivaha)
  assert.equal(spec.karakaCounting.length, 5);
  assert.deepEqual(
    spec.karakaCounting.map((r) => r.id),
    ['father', 'mother', 'siblings', 'santana', 'vivaha'],
  );
  const serializedKaraka = JSON.stringify(spec.karakaCounting);
  assert.ok(!/will die|death date|death of/i.test(serializedKaraka));

  // 3. Modality quads (Kendra 1-4-7-10, Panapara 2-5-8-11, Apoklima 3-6-9-12) = exact 337
  assert.equal(spec.modalityQuads.length, 3);
  assert.equal(spec.modalityTotal, 337);
  assert.equal(
    spec.modalityQuads.reduce((s, q) => s + q.savSum, 0),
    337,
  );
  assert.equal(new Set(spec.modalityQuads.map((q) => q.rank)).size, 3);

  // 4. Ashtakavarga Marga (joint Saturn + Moon BAV)
  assert.equal(spec.ashtakavargaMarga.length, 5);
  for (const m of spec.ashtakavargaMarga) {
    assert.equal(m.combinedBav, m.saturnBav + m.moonBav);
    assert.ok(m.combinedBav >= 0 && m.combinedBav <= 16);
  }

  // 5. Paka Lagna covers all 12 signs
  assert.equal(spec.pakaLagna.signs.length, 12);
  assert.equal(spec.pakaLagna.lagnaLord, 'Venus');

  // 6. Medini disclaimer forbids financial advice
  assert.match(spec.mediniLens.disclaimer, /NEVER financial/i);

  // Wired into full prediction report
  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  assert.equal(report.mahanibandhaReadings.rareConcepts.specialized.modalityTotal, 337);
});

test('Specialized Ashtakavarga techniques wire live transits for micro-kakshyas, Paka Lagna & Medini', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const overlay = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, AS_OF, '12:00:00');
  const spec = buildSpecializedTechniques(calcResult, overlay);

  for (const r of spec.microKakshyaTiming) {
    assert.equal(r.context, 'live_transit');
  }
  assert.ok(spec.pakaLagna.liveSignName !== null);
  assert.ok(spec.pakaLagna.liveSav !== null && spec.pakaLagna.liveSav > 0);
  assert.equal(spec.mediniLens.hasLiveTransits, true);
  assert.ok(spec.mediniLens.jupiterSav !== null && spec.mediniLens.saturnSav !== null);
  assert.ok(spec.mediniLens.mercuryKakshyaFlip !== null);
});
