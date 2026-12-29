import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateTransitOverlay } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import {
  ASHTAKAVARGA_DISCLAIMER,
  buildAshtakavargaPredictionReport,
  classifyKhandaYoga,
} from './ashtakavargaPredictions.ts';
import { NAKSHATRAS, SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';
import type {
  AshtakavargaPredictionReport,
  CalculationResult,
  TransitOverlayResult,
} from '../shared/types.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi
const AS_OF = '2026-12-24';

function assertNoBadNumbers(value: unknown, path = 'report'): void {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${path} must be finite, got ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, idx) => assertNoBadNumbers(entry, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      assertNoBadNumbers(entry, `${path}.${key}`);
    }
  }
}

function assertNoPlaceholderText(report: AshtakavargaPredictionReport): void {
  const serialized = JSON.stringify(report);
  assert.ok(!serialized.includes('undefined'), 'report contains literal "undefined"');
  assert.ok(!serialized.includes('NaN'), 'report contains literal "NaN"');
}

function verdictForScore(score: number): 'Strong' | 'Moderate' | 'Watchful' {
  return score >= 64 ? 'Strong' : score >= 42 ? 'Moderate' : 'Watchful';
}

test('Ashtakavarga Mahanibandha report: houses, planets, flow, khanda and timing invariants', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  assertNoBadNumbers(report);
  assertNoPlaceholderText(report);
  assert.equal(report.asOfDateIso, AS_OF);
  assert.equal(report.houses.length, 12);
  assert.equal(report.planets.length, 7);
  assert.equal(report.citations.length, 4);
  assert.equal(report.disclaimer, ASHTAKAVARGA_DISCLAIMER);
  assert.match(report.disclaimer, /NOT calibrated probabilities/i);
  assert.match(report.methodologyNote, /Bhinna\/Sarva Ashtakavarga/);

  // --- Twelve bhava predictions ---
  const expectedHouseSav = [44, 19, 27, 27, 30, 25, 23, 28, 20, 29, 35, 30];
  const seenHouses = new Set<number>();
  report.houses.forEach((house, idx) => {
    assert.equal(house.house, idx + 1);
    seenHouses.add(house.house);
    assert.equal(house.signIndex, (lagnaSignIndex + house.house - 1) % 12);
    assert.equal(house.signName, SIGNS[house.signIndex].english);
    assert.equal(house.savBindus, av.sarva.signs[house.signIndex]);
    assert.equal(house.savBindus, expectedHouseSav[idx]);
    assert.equal(
      house.savBand,
      house.savBindus >= 30 ? 'Excellent' : house.savBindus >= 25 ? 'Middling' : 'Lean',
    );
    assert.ok(Number.isInteger(house.verdictScore) && house.verdictScore >= 0 && house.verdictScore <= 100);
    assert.equal(house.verdict, verdictForScore(house.verdictScore));
    assert.ok(house.interpretation.length > 80);
    assert.ok(house.evidencePoints.length >= 4);
    assert.ok(house.timingNote.length > 20);
    assert.match(house.classicalBasis, /Mahanibandha Ch\. 3/);
    assert.match(house.classicalBasis, /Ch\. 6/);
    assert.ok(house.bhavaBalaRupas !== null && house.bhavaBalaRupas > 0);
  });
  assert.equal(seenHouses.size, 12);

  // Dusthana reading and house-lord BAV wiring
  const house9 = report.houses[8];
  assert.equal(house9.signIndex, 9); // Capricorn from Taurus Lagna
  assert.equal(house9.savBindus, 20);
  assert.equal(house9.savBand, 'Lean');
  for (const house of report.houses) {
    assert.equal(house.houseLordBavInHouseSign, av.bhinna[house.houseLord].signs[house.signIndex]);
    if (av.sodhita) {
      assert.equal(house.reducedSavBindus, av.sodhita.sodhitaSarva.signs[house.signIndex]);
      assert.equal(house.houseLordSodhyaPinda, av.sodhita.pindaByPlanet[house.houseLord].sodhyaPinda);
    }
  }

  // --- Seven graha predictions ---
  assert.deepEqual(
    report.planets.map((p) => p.planet),
    SEVEN_PLANETS,
  );
  for (const planet of report.planets) {
    const natal = calcResult.planets.find((p) => p.id === planet.planet);
    assert.ok(natal, `missing natal planet ${planet.planet}`);
    assert.equal(planet.signIndex, natal.signIndex);
    assert.equal(planet.bavInOwnSign, av.bhinna[planet.planet].signs[natal.signIndex]);
    assert.equal(planet.bavTotal, av.bhinna[planet.planet].total);
    assert.ok(planet.verdictScore >= 0 && planet.verdictScore <= 100);
    assert.equal(
      planet.strengthBand,
      planet.verdictScore >= 66 ? 'Strong' : planet.verdictScore >= 44 ? 'Moderate' : 'Needs Support',
    );
    assert.ok(planet.karaka.length > 10);
    assert.ok(planet.interpretation.length > 80);
    assert.ok(planet.evidencePoints.length >= 2);
    assert.match(planet.classicalBasis, /Mahanibandha Ch\. 5/);
  }
  const mars = report.planets.find((p) => p.planet === 'Mars')!;
  assert.ok(mars.dashaActivationNote?.includes('Mahadasha'));
  const sun = report.planets.find((p) => p.planet === 'Sun')!;
  assert.ok(sun.dashaActivationNote?.includes('Pratyantardasha'));

  // --- SAV flow (10th → 11th → 12th → Lagna) ---
  assert.equal(report.flow.h1, 44);
  assert.equal(report.flow.h10, 29);
  assert.equal(report.flow.h11, 35);
  assert.equal(report.flow.h12, 30);
  assert.equal(report.flow.checks.eleventhExceedsTenth, true);
  assert.equal(report.flow.checks.twelfthBelowEleventh, true);
  assert.equal(report.flow.checks.firstExceedsTwelfth, true);
  assert.equal(report.flow.favorableCount, 3);
  assert.equal(report.flow.status, 'Favorable');
  assert.match(report.flow.citation, /Ch\. 3/);

  // --- Khanda life thirds (Pisces–Gemini / Cancer–Libra / Scorpio–Aquarius) ---
  assert.equal(report.khanda.total, 337);
  assert.deepEqual(
    report.khanda.segments.map((s) => s.savSum),
    [128, 109, 100],
  );
  assert.deepEqual(
    report.khanda.segments.map((s) => s.lifePhase),
    ['Early life', 'Middle life', 'Later life'],
  );
  assert.deepEqual(report.khanda.segments[0].signs, ['Pisces', 'Aries', 'Taurus', 'Gemini']);
  assert.equal(
    report.khanda.segments.reduce((sum, seg) => sum + seg.savSum, 0),
    av.sarva.total,
  );
  assert.equal(report.khanda.strongestSegment, 1);
  assert.equal(report.khanda.weakestSegment, 3);
  assert.equal(report.khanda.yogaName, 'Airawata');
  assert.match(report.khanda.yogaNameNote, /disputed/i);

  // --- Timing: Lagna bindu age, Saturn Rekha, current dasha ---
  assert.equal(report.timing.lagnaSavBindus, 44);
  assert.equal(report.timing.lagnaFructificationAge, 44);
  assert.match(report.timing.lagnaFructificationNote, /verse|22|fructify/i);

  const sr = report.timing.saturnRekha;
  assert.equal(sr.lagnaSignName, 'Taurus');
  assert.equal(sr.saturnSignName, 'Cancer');
  assert.equal(sr.spanSigns, 2); // Taurus + Gemini, excluding Saturn's Cancer per author's worked method
  assert.equal(sr.savSum, 44 + 19);
  assert.equal(sr.weightedSum, 63 * 7);
  assert.equal(sr.rawQuotient, 16);
  assert.equal(sr.rawRemainder, 9);
  assert.equal(sr.quotientMod27, 16);
  assert.equal(sr.nakshatraNumber, 16);
  assert.equal(sr.nakshatraName, 'Vishakha');
  assert.equal(sr.remainderNakshatraNumber, 9);
  assert.equal(sr.remainderNakshatraName, NAKSHATRAS[8].name);
  assert.deepEqual(
    sr.trineNakshatras.map((t) => t.nakshatraName),
    ['Vishakha', 'Purva Bhadrapada', 'Punarvasu'],
  );
  assert.deepEqual(sr.sensitiveNakshatraNames, ['Vishakha', 'Purva Bhadrapada', 'Punarvasu']);
  assert.match(sr.note, /excluding,? Saturn/i);
  assert.match(sr.note, /quotient/i);
  assert.match(sr.note, /never as a prediction of harm or death/i);
  assert.match(sr.citation, /verse 23/);

  assert.equal(report.timing.currentDasha.dateIso, AS_OF);
  assert.equal(report.timing.currentDasha.mahaLord, 'Mars');
  assert.equal(report.timing.currentDasha.antarLord, 'Rahu');
  assert.equal(report.timing.currentDasha.pratyantarLord, 'Sun');
  assert.equal(report.timing.currentDasha.label, 'Mars – Rahu – Sun');
  assert.equal(report.timing.currentDasha.mahaPlanet, 'Mars');
  assert.equal(report.timing.currentDasha.mahaPlanetBand, mars.strengthBand);
  assert.ok(report.timing.currentDasha.summary.includes('Mahadasha lord Mars'));
  assert.equal(report.timing.liveTransits.length, 0);
  assert.equal(report.timing.kakshyaTimingReference.length, 7);
  assert.deepEqual(
    report.timing.kakshyaTimingReference.map((row) => row.planet),
    SEVEN_PLANETS,
  );

  // --- Overall summary ---
  assert.ok(report.overall.score >= 0 && report.overall.score <= 100);
  assert.equal(report.overall.verdict, verdictForScore(report.overall.score));
  assert.ok(report.overall.keyTakeaways.length >= 6);
  assert.ok(report.overall.keyTakeaways.some((line) => line.includes('Saturn Rekha nakshatra Vishakha')));
  assert.ok(report.overall.keyTakeaways.some((line) => line.includes('fructification age ~44 years')));

  // Determinism
  const second = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  assert.deepEqual(second, report);
});

test('Khanda yoga classifier matches the Mahanibandha patterns', () => {
  assert.equal(classifyKhandaYoga(100, 110, 120).name, 'Bahula');
  assert.equal(classifyKhandaYoga(110, 120, 100).name, 'Bhaddala');
  assert.equal(classifyKhandaYoga(110, 111, 112).name, 'Bheri / Sarvanga');
  assert.equal(classifyKhandaYoga(110, 100, 115).name, 'Damara');
  assert.equal(classifyKhandaYoga(120, 100, 110).name, 'Veena');
  assert.equal(classifyKhandaYoga(120, 110, 100).name, 'Airawata');
  assert.equal(classifyKhandaYoga(100, 110, 110).name, 'Vapi');
  assert.equal(classifyKhandaYoga(100, 125, 105).name, 'Bhaddala');
  assert.equal(classifyKhandaYoga(110, 100, 100).name, 'Mixed / Unnamed');
});

test('Saturn Rekha uses the author’s quotient method and the remainder variant is tracked transparently', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  const sr = report.timing.saturnRekha;

  // 63 × 7 = 441 = 27 × 16 + 9 -> author's labdhi = 16 (Vishakha), shesha = 9 (Ashlesha)
  assert.equal(sr.rawQuotient, 16);
  assert.equal(sr.rawRemainder, 9);
  assert.equal(sr.nakshatraName, 'Vishakha');
  assert.equal(sr.remainderNakshatraName, 'Ashlesha');
  assert.notEqual(sr.nakshatraName, sr.remainderNakshatraName);
  assert.match(sr.note, /commentator dispute/i);
  assert.match(sr.note, /remainder/i);

  // Edge case: Saturn in the Lagna sign must remain finite and defined.
  const saturn = calcResult.planets.find((p) => p.id === 'Saturn')!;
  const modified: CalculationResult = {
    ...calcResult,
    planets: calcResult.planets.map((p) =>
      p.id === 'Saturn' ? { ...p, signIndex: calcResult.ascendant.signIndex } : p,
    ),
  };
  const modifiedReport = buildAshtakavargaPredictionReport({
    calcResult: modified,
    asOfDateIso: AS_OF,
  });
  assert.equal(saturn.id, 'Saturn');
  assert.equal(modifiedReport.timing.saturnRekha.spanSigns, 1);
  assert.equal(
    modifiedReport.timing.saturnRekha.savSum,
    calcResult.phase2.ashtakavarga.sarva.signs[calcResult.ascendant.signIndex],
  );
  assert.ok(
    modifiedReport.timing.saturnRekha.nakshatraNumber >= 1 &&
      modifiedReport.timing.saturnRekha.nakshatraNumber <= 27,
  );
  assert.match(modifiedReport.timing.saturnRekha.note, /Saturn is in the Lagna sign/i);
  assertNoBadNumbers(modifiedReport);
});

test('Live transit overlay populates Gochara/Kakshya notes and Saturn Rekha vigilance without mutating inputs', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const overlay = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, AS_OF, '12:00:00');
  const overlaySnapshot = JSON.stringify(overlay);

  const report = buildAshtakavargaPredictionReport({
    calcResult,
    asOfDateIso: AS_OF,
    transitOverlay: overlay,
  });
  assert.equal(report.timing.liveTransits.length, overlay.planets.length);
  assert.equal(report.timing.liveTransits.length, 9);
  for (const note of report.timing.liveTransits) {
    assert.ok(note.note.includes('Gochara:'));
    assert.ok(note.note.includes('kakshya'));
    assert.ok(note.savBindus > 0);
  }
  const sunPrediction = report.planets.find((p) => p.planet === 'Sun')!;
  assert.ok(sunPrediction.transitNote?.includes('Live transit'));
  assert.ok(sunPrediction.evidencePoints.some((e) => e.includes('Live transit')));

  // Inject a malefic into the primary Saturn Rekha nakshatra.
  const sensitiveName = report.timing.saturnRekha.nakshatraName;
  const sun = overlay.planets.find((p) => p.id === 'Sun')!;
  const maleficOverlay: TransitOverlayResult = {
    ...overlay,
    planets: [{ ...sun, nakshatraName: sensitiveName, gocharaVerdict: 'Challenging' }],
  };
  const maleficReport = buildAshtakavargaPredictionReport({
    calcResult,
    asOfDateIso: AS_OF,
    transitOverlay: maleficOverlay,
  });
  assert.equal(maleficReport.timing.liveTransits.length, 1);
  assert.equal(maleficReport.timing.liveTransits[0].isSensitiveNakshatra, true);
  assert.ok(maleficReport.timing.saturnRekha.activeMaleficTransitWarning?.includes('Sun'));
  assert.ok(maleficReport.timing.saturnRekha.activeMaleficTransitWarning?.includes('not a prediction of harm'));

  // A benefic on the same nakshatra is cushioned and must not raise the malefic warning.
  const jupiter = overlay.planets.find((p) => p.id === 'Jupiter')!;
  const beneficOverlay: TransitOverlayResult = {
    ...overlay,
    planets: [{ ...jupiter, nakshatraName: sensitiveName }],
  };
  const beneficReport = buildAshtakavargaPredictionReport({
    calcResult,
    asOfDateIso: AS_OF,
    transitOverlay: beneficOverlay,
  });
  assert.equal(beneficReport.timing.liveTransits[0].isSensitiveNakshatra, true);
  assert.equal(beneficReport.timing.saturnRekha.activeMaleficTransitWarning, null);
  assert.ok(beneficReport.timing.liveTransits[0].note.includes('cushioned'));

  // Inputs must not be mutated.
  assert.equal(JSON.stringify(overlay), overlaySnapshot);
});
