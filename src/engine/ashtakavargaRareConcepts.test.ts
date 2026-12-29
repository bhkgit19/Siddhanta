import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateTransitOverlay } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildRareConcepts } from './ashtakavargaRareConcepts.ts';
import { buildAshtakavargaPredictionReport } from './ashtakavargaPredictions.ts';
import { SEVEN_PLANETS } from './vargas.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi
const AS_OF = '2026-12-24';

test('Rare Ashtakavarga concepts: D-9 AV (337), Chalita shift, Kakshya-Natha, Shodhana variants & Nodal proxy', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const sodhita = calcResult.phase2.ashtakavarga.sodhita!;
  const rare = buildRareConcepts(calcResult);

  // 1. Navamsha (D-9) AV enforces exact 337 invariant
  assert.equal(rare.navamshaAv.d9SavTotal, 337);
  assert.equal(rare.navamshaAv.planetRows.length, 7);
  assert.deepEqual(
    rare.navamshaAv.planetRows.map((r) => r.planet),
    SEVEN_PLANETS,
  );
  for (const row of rare.navamshaAv.planetRows) {
    assert.ok(row.d9OwnBav >= 0 && row.d9OwnBav <= 8);
    assert.ok(row.d1ProjectedBavOnD9Sign >= 0 && row.d1ProjectedBavOnD9Sign <= 8);
    assert.ok(row.d9Sav > 0);
  }

  // 2. Bhava Chalita vs Rashi comparison
  assert.equal(rare.bhavaChalitaCompare.shiftedCount, rare.bhavaChalitaCompare.shiftedPlanets.length);
  for (const row of rare.bhavaChalitaCompare.shiftedPlanets) {
    assert.equal(row.savDelta, row.chalitaSav - row.rashiSav);
    assert.equal(row.bavDelta, row.chalitaOwnBav - row.rashiOwnBav);
  }

  // 3. Kakshya-Natha natal audit
  assert.equal(rare.kakshyaNathaAudit.hasLiveOverlay, false);
  assert.equal(rare.kakshyaNathaAudit.rows.length, 7);
  for (const row of rare.kakshyaNathaAudit.rows) {
    assert.equal(row.context, 'natal_placement');
    assert.ok(row.reading.length > 30);
  }

  // 4. Ekadhipatya Shodhana variants reconcile BPHS default exactly
  assert.equal(rare.shodhanaVariants.variants.length, 3);
  const bphs = rare.shodhanaVariants.variants.find((v) => v.id === 'bphs')!;
  assert.equal(bphs.reducedSavTotal, sodhita.sodhitaSarva.total);
  assert.equal(bphs.deltaVsBphs, 0);
  for (const p of SEVEN_PLANETS) {
    assert.equal(bphs.pindaByPlanet[p], sodhita.pindaByPlanet[p].sodhyaPinda);
  }

  // 5. Nodal (Rahu / Ketu) South Indian / Nadi proxy overlay
  assert.equal(rare.nodalOverlay.nodes.length, 2);
  const rahu = rare.nodalOverlay.nodes.find((n) => n.node === 'Rahu')!;
  const ketu = rare.nodalOverlay.nodes.find((n) => n.node === 'Ketu')!;
  assert.equal(rahu.coRulerProxy, 'Saturn');
  assert.equal(ketu.coRulerProxy, 'Mars');
  assert.equal(rahu.liveTransitSignName, null);

  // Wired into main prediction report
  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  assert.equal(report.mahanibandhaReadings.rareConcepts.navamshaAv.d9SavTotal, 337);
});

test('Rare Ashtakavarga concepts wire live transit overlays into Kakshya-Natha and Nodal proxy', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const overlay = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, AS_OF, '12:00:00');
  const rare = buildRareConcepts(calcResult, overlay);

  assert.equal(rare.kakshyaNathaAudit.hasLiveOverlay, true);
  for (const row of rare.kakshyaNathaAudit.rows) {
    assert.equal(row.context, 'live_transit');
    assert.notEqual(row.lordTransitInDusthana, undefined);
  }

  for (const n of rare.nodalOverlay.nodes) {
    assert.ok(n.liveTransitSignName !== null);
    assert.ok(n.liveTransitSav !== null && n.liveTransitSav > 0);
    assert.ok(n.liveKakshyaLord !== null);
    assert.equal(typeof n.liveDispositorKakshyaBindu, 'boolean');
    assert.equal(typeof n.liveCoRulerKakshyaBindu, 'boolean');
    assert.ok(n.reading.includes('Live transit:'));
  }
});
