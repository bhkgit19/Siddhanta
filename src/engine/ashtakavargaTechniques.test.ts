import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAshtakavargaTriggerScan,
  calculateChart,
  calculateTransitOverlay,
} from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildAshtakavargaPredictionReport } from './ashtakavargaPredictions.ts';
import {
  buildBalancingAnalysis,
  buildConfluenceAnalysis,
  buildPavAnalysis,
  buildRemedialFocusAnalysis,
  buildZeroBinduAnalysis,
  evaluateBavSavConfluence,
} from './ashtakavargaTechniques.ts';
import {
  ASHTAKAVARGA_FORWARD_DISCLAIMER,
  buildAshtakavargaForwardTriggerReport,
} from './ashtakavargaForwardScanner.ts';
import { SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';
import type {
  AshtakavargaForwardTransitSample,
  CalculationResult,
  TransitOverlayResult,
} from '../shared/types.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi
const AS_OF = '2026-12-24';
const EXPECTED_BAV_SIGNS: Record<string, number[]> = {
  Sun: [6, 4, 4, 4, 4, 3, 3, 1, 4, 4, 5, 6],
  Moon: [6, 6, 0, 5, 2, 6, 5, 4, 3, 5, 4, 3],
  Mars: [3, 6, 2, 4, 1, 5, 2, 2, 5, 2, 3, 4],
  Mercury: [4, 7, 4, 4, 5, 4, 4, 3, 5, 2, 5, 7],
  Jupiter: [5, 6, 3, 4, 6, 4, 4, 6, 5, 5, 2, 6],
  Venus: [3, 8, 4, 4, 5, 5, 4, 5, 2, 1, 6, 5],
  Saturn: [3, 7, 2, 2, 4, 3, 3, 2, 4, 1, 4, 4],
};

function assertNoBadNumbers(value: unknown, path = 'value'): void {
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

test('PAV 8×12 matrices reproduce each planet’s BAV columns and the 337-bindu total', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const av = calcResult.phase2.ashtakavarga;
  const pav = buildPavAnalysis(av);

  assert.deepEqual(pav.contributorOrder, [...SEVEN_PLANETS, 'Lagna']);
  assert.equal(pav.signNames.length, 12);
  assert.match(pav.citation, /BPHS Ch\. 66/);

  let grandTotal = 0;
  for (const planet of SEVEN_PLANETS) {
    const matrix = pav.byPlanet[planet];
    assert.equal(matrix.planet, planet);
    assert.equal(matrix.rows.length, 8);
    assert.deepEqual(
      matrix.rows.map((row) => row.contributor),
      [...SEVEN_PLANETS, 'Lagna'],
    );
    assert.equal(matrix.checksumMatchesBav, true);
    assert.deepEqual(matrix.columnTotals, EXPECTED_BAV_SIGNS[planet]);
    assert.deepEqual(matrix.columnTotals, av.bhinna[planet].signs);
    assert.equal(matrix.grandTotal, av.bhinna[planet].total);
    assert.equal(matrix.grandTotal, matrix.columnTotals.reduce((s, v) => s + v, 0));
    assert.deepEqual(matrix.signNames, SIGNS.map((s) => s.english));

    // Row sums and direct derivation from the Kakshya contributor lists
    for (const row of matrix.rows) {
      assert.equal(row.bindusBySign.length, 12);
      assert.equal(row.total, row.bindusBySign.reduce((s, v) => s + v, 0));
      for (let signIdx = 0; signIdx < 12; signIdx++) {
        const expected = av.kakshyaMap[planet][signIdx].filter(
          (contributor) => contributor === row.contributor,
        ).length;
        assert.equal(row.bindusBySign[signIdx], expected);
      }
    }
    for (let signIdx = 0; signIdx < 12; signIdx++) {
      assert.equal(
        matrix.rows.reduce((sum, row) => sum + row.bindusBySign[signIdx], 0),
        matrix.columnTotals[signIdx],
      );
    }
    grandTotal += matrix.grandTotal;
  }
  // Classical Sarva Ashtakavarga invariant: 337 bindus across all seven matrices
  assert.equal(grandTotal, 337);
  assert.equal(grandTotal, av.sarva.total);
  assertNoBadNumbers(pav);
});

test('BAV + SAV confluence classification, score bounds and natal/live consistency', async () => {
  assert.deepEqual(evaluateBavSavConfluence(5, 30), {
    bavBand: 'High (5+)',
    savBand: 'Excellent',
    band: 'Peak Confluence',
    score: evaluateBavSavConfluence(5, 30).score,
  });
  assert.equal(evaluateBavSavConfluence(8, 40).band, 'Peak Confluence');
  assert.equal(evaluateBavSavConfluence(5, 29).band, 'Supported');
  assert.equal(evaluateBavSavConfluence(4, 30).band, 'Supported');
  assert.equal(evaluateBavSavConfluence(4, 29).band, 'Mixed');
  assert.equal(evaluateBavSavConfluence(3, 25).band, 'Mixed');
  assert.equal(evaluateBavSavConfluence(4, 20).band, 'Mixed');
  assert.equal(evaluateBavSavConfluence(2, 33).band, 'Low / Muted');
  assert.equal(evaluateBavSavConfluence(3, 24).band, 'Low / Muted');

  const peak = evaluateBavSavConfluence(8, 40);
  const weak = evaluateBavSavConfluence(0, 18);
  assert.equal(peak.score, 100);
  assert.equal(weak.score, 0);
  assert.ok(evaluateBavSavConfluence(5, 30).score > evaluateBavSavConfluence(4, 28).score);
  for (let bav = 0; bav <= 8; bav++) {
    for (let sav = 18; sav <= 40; sav++) {
      const result = evaluateBavSavConfluence(bav, sav);
      assert.ok(Number.isInteger(result.score) && result.score >= 0 && result.score <= 100);
    }
  }

  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const overlay = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, AS_OF, '12:00:00');
  const analysis = buildConfluenceAnalysis(calcResult, overlay);
  const av = calcResult.phase2.ashtakavarga;

  assert.equal(analysis.natal.length, 7);
  assert.deepEqual(
    analysis.natal.map((row) => row.planet),
    SEVEN_PLANETS,
  );
  for (const row of analysis.natal) {
    const natal = calcResult.planets.find((p) => p.id === row.planet)!;
    assert.equal(row.signIndex, natal.signIndex);
    assert.equal(row.bavBindus, av.bhinna[row.planet].signs[natal.signIndex]);
    assert.equal(row.savBindus, av.sarva.signs[natal.signIndex]);
    assert.equal(
      row.band,
      evaluateBavSavConfluence(row.bavBindus, row.savBindus).band,
    );
    assert.ok(row.score >= 0 && row.score <= 100);
  }
  assert.equal(
    analysis.natalPeakCount,
    analysis.natal.filter((row) => row.band === 'Peak Confluence').length,
  );
  assert.equal(
    analysis.natalSupportedCount,
    analysis.natal.filter((row) => row.band === 'Supported').length,
  );
  // The 1947 chart has at least one supported natal row but no full peak row
  assert.equal(analysis.natalPeakCount, 0);
  assert.equal(analysis.natalSupportedCount, 1);
  assert.equal(analysis.liveTransit.length, 7); // only the seven BAV-bearing planets carry confluence rows
  for (const row of analysis.liveTransit) {
    assert.ok(row.score >= 0 && row.score <= 100);
    assert.ok(row.bavBindus !== null);
    assert.ok(SEVEN_PLANETS.includes(row.planet));
  }
  assert.match(analysis.note, /not.*probability|ranking only/i);
  assertNoBadNumbers(analysis);
});

test('Bandhuka / Sevaka / Poshaka / Ghataka balancing groups sum SAV triads and honour classical order', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const balancing = buildBalancingAnalysis(calcResult);
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  assert.equal(balancing.total, 337);
  assert.equal(balancing.total, av.sarva.total);
  assert.deepEqual(
    balancing.groups.map((g) => g.id),
    ['Poshaka', 'Bandhuka', 'Sevaka', 'Ghataka'],
  );
  assert.deepEqual(
    balancing.groups.map((g) => g.purushartha),
    ['Kama', 'Dharma', 'Artha', 'Moksha'],
  );
  assert.deepEqual(
    balancing.groups.map((g) => g.houses),
    [
      [3, 7, 11],
      [1, 5, 9],
      [2, 6, 10],
      [4, 8, 12],
    ],
  );
  assert.deepEqual(
    balancing.groups.map((g) => g.classicalPriority),
    [1, 2, 3, 4],
  );
  const byId = Object.fromEntries(balancing.groups.map((g) => [g.id, g]));
  assert.equal(byId.Poshaka.binduSum, 85); // H3 27 + H7 23 + H11 35
  assert.equal(byId.Bandhuka.binduSum, 94); // H1 44 + H5 30 + H9 20
  assert.equal(byId.Sevaka.binduSum, 73); // H2 19 + H6 25 + H10 29
  assert.equal(byId.Ghataka.binduSum, 85); // H4 27 + H8 28 + H12 30
  assert.equal(Object.values(byId).reduce((s, g) => s + g.binduSum, 0), balancing.total);
  assert.equal(balancing.strongestGroup, 'Bandhuka');
  assert.equal(balancing.weakestGroup, 'Sevaka');
  assert.equal(new Set(balancing.groups.map((g) => g.rank)).size, 4);
  assert.equal(byId.Bandhuka.rank, 1);
  assert.equal(byId.Sevaka.rank, 4);
  assert.equal(byId.Ghataka.status, 'Watchful'); // at mean, not below Poshaka
  assert.ok(byId.Bandhuka.status === 'Dominant' || byId.Bandhuka.status === 'Supportive');
  assert.ok(balancing.balanceIndex >= 0 && balancing.balanceIndex <= 100);
  assert.ok(balancing.balanceSpread >= 0);

  for (const group of balancing.groups) {
    assert.equal(group.houseBindus.length, 3);
    for (const entry of group.houseBindus) {
      const signIdx = (lagnaSignIndex + entry.house - 1) % 12;
      assert.equal(entry.signIndex, signIdx);
      assert.equal(entry.signName, SIGNS[signIdx].english);
      assert.equal(entry.savBindus, av.sarva.signs[signIdx]);
    }
    assert.equal(
      group.houseBindus.reduce((sum, entry) => sum + entry.savBindus, 0),
      group.binduSum,
    );
    assert.match(group.classicalNote, /classical order/i);
    assert.ok(group.interpretation.length > 60);
  }
  assert.match(balancing.classicalOrderNote, /Poshaka > Bandhuka > Sevaka > Ghataka/);
  assert.match(balancing.classicalOrderNote, /Ghataka below Poshaka/i);
  assert.match(balancing.headline, /Bandhuka leads/);
  assertNoBadNumbers(balancing);
});

test('zero-bindu analysis detects cells and reports active malefic transits strictly as vigilance', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const analysis = buildZeroBinduAnalysis(calcResult);
  assert.equal(analysis.cells.length, 1);
  const cell = analysis.cells[0];
  assert.equal(cell.planet, 'Moon');
  assert.equal(cell.signIndex, 2);
  assert.equal(cell.signName, 'Gemini');
  assert.equal(cell.houseFromLagna, 2);
  assert.equal(cell.isOwnNatalSign, false);
  assert.deepEqual(analysis.zeroSignIndices, [2]);
  assert.deepEqual(analysis.zeroSignIndicesByPlanet.Moon, [2]);
  assert.equal(analysis.zeroSignIndicesByPlanet.Sun.length, 0);
  assert.equal(analysis.activeTransitTriggers.length, 0);
  assert.match(analysis.vigilanceNote, /not “curses”/);
  assert.match(analysis.vigilanceNote, /Never use this section to predict death, illness/i);

  // Synthetic live overlay: Mars (natural malefic) transits Gemini, a zero-bindu sign for Moon
  const baseOverlay = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, AS_OF, '12:00:00');
  const marsRow = baseOverlay.planets.find((p) => p.id === 'Mars')!;
  const overlay: TransitOverlayResult = {
    ...baseOverlay,
    transitDate: AS_OF,
    planets: baseOverlay.planets.map((p) =>
      p.id === 'Mars' ? { ...marsRow, signIndex: 2, signName: 'Gemini', houseFromLagna: 2 } : p,
    ),
  };
  const triggered = buildZeroBinduAnalysis(calcResult, overlay);
  assert.ok(triggered.activeTransitTriggers.length >= 1);
  const marsTrigger = triggered.activeTransitTriggers.find((t) => t.transitPlanet === 'Mars')!;
  assert.deepEqual(marsTrigger.zeroBinduPlanets, ['Moon']);
  assert.equal(marsTrigger.signName, 'Gemini');
  assert.equal(marsTrigger.houseFromLagna, 2);
  assert.equal(marsTrigger.isLive, true);
  assert.equal(marsTrigger.sourceDateIso, AS_OF);
  assert.match(marsTrigger.note, /vigilance and self-care flag/i);
  assert.match(marsTrigger.note, /not a prediction of harm, illness or death/i);

  // Secondary zero-bindu trigger: Saturn (natural malefic) transits Cancer (sign 3),
  // which is both owned by and natally occupied by Moon (zero-bindu planet for Gemini).
  const saturnRow = baseOverlay.planets.find((p) => p.id === 'Saturn')!;
  const secondaryOverlay: TransitOverlayResult = {
    ...baseOverlay,
    transitDate: AS_OF,
    planets: baseOverlay.planets.map((p) =>
      p.id === 'Saturn' ? { ...saturnRow, signIndex: 3, signName: 'Cancer', houseFromLagna: 3 } : p,
    ),
  };
  const secondaryResult = buildZeroBinduAnalysis(calcResult, secondaryOverlay);
  const saturnSecondary = secondaryResult.secondaryTransitTriggers.find(
    (t) => t.transitPlanet === 'Saturn' && t.signIndex === 3,
  );
  assert.ok(saturnSecondary, 'expected secondary trigger for Saturn in Cancer');
  assert.equal(saturnSecondary.relationType, 'owned_and_occupied');
  assert.deepEqual(saturnSecondary.affectedPlanets, ['Moon']);
  assert.deepEqual(saturnSecondary.zeroBinduTargetSigns, ['Moon→Gemini']);
  assert.match(saturnSecondary.note, /never a prediction of harm, illness or death/i);
  assert.ok(
    !secondaryResult.activeTransitTriggers.some(
      (t) => t.transitPlanet === 'Saturn' && t.signIndex === 3,
    ),
  );
  assertNoBadNumbers(secondaryResult);
  assertNoBadNumbers(triggered);
});

test('targeted remedial focus maps weak contributors to free/low-cost ethical remedies', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  const focus = report.remedialFocus;

  assert.ok(focus.entries.length >= 1);
  assert.ok(focus.focusPlanets.length >= 1 && focus.focusPlanets.length <= 3);
  assert.deepEqual(focus.focusPlanets, ['Saturn', 'Mercury', 'Jupiter']);

  // Sorted by descending priority score, deterministic tie-break
  for (let i = 1; i < focus.entries.length; i++) {
    assert.ok(focus.entries[i - 1].priorityScore >= focus.entries[i].priorityScore);
  }
  const saturn = focus.entries.find((e) => e.planet === 'Saturn')!;
  assert.equal(saturn.priority, 'High');
  assert.equal(saturn.priorityScore, 84);
  assert.ok(saturn.reasons.some((reason) => /Lowest|rank 7|Pinda|SAV|BAV/i.test(reason)));

  for (const entry of focus.entries) {
    assert.ok(SEVEN_PLANETS.includes(entry.planet));
    assert.ok(entry.priorityScore >= 0 && entry.priorityScore <= 100);
    assert.ok(entry.reasons.length >= 1);
    assert.ok(entry.remedies.length === 3);
    assert.equal(entry.remedies[0].costTier, 'Free');
    assert.equal(entry.remedies[1].costTier, 'Free');
    assert.equal(entry.remedies[2].costTier, 'Low Cost');
    assert.equal(entry.remedies[0].category, 'Mantra & Prayer');
    assert.equal(entry.remedies[1].category, 'Behavioral / Seva');
    assert.equal(entry.remedies[2].category, 'Charity (Dana)');
    for (const remedy of entry.remedies) {
      assert.ok(remedy.citation.length > 0);
      assert.ok(remedy.targetBasis.includes(entry.planet));
      assert.ok(remedy.traditionalBasis.length > 10);
      assert.ok(!/gemstone|buy|purchase/i.test(remedy.action));
    }
    assert.match(entry.citation, /Mahanibandha Ch\. 5–6/);
    assert.ok(entry.rationale.length > 50);
  }
  assert.match(focus.ethicsNote, /No gemstones/i);
  assert.match(focus.ethicsNote, /not guaranteed fixes/i);
  assert.match(focus.summary, /free mantra and seva first/i);

  // Pure builder equals report composition and does not mutate input
  const before = JSON.stringify(calcResult.phase2.ashtakavarga);
  const rebuilt = buildRemedialFocusAnalysis({
    calcResult,
    houses: report.houses,
    planetPredictions: report.planets,
    zeroBindu: report.zeroBindu,
  });
  assert.deepEqual(rebuilt, focus);
  assert.equal(JSON.stringify(calcResult.phase2.ashtakavarga), before);
  assertNoBadNumbers(focus);
});

test('forward trigger scanner combines Vimshottari dasha with high-bindu transits deterministically', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const scan = await calculateAshtakavargaTriggerScan({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
    startDateIso: AS_OF,
    horizonMonths: 12,
    cadenceDays: 5,
  });

  assertNoBadNumbers(scan);
  assert.ok(!JSON.stringify(scan).includes('undefined'));
  assert.equal(scan.startDateIso, AS_OF);
  assert.equal(scan.horizonMonths, 12);
  assert.equal(scan.cadenceDays, 5);
  assert.ok(scan.sampleCount >= 70);
  assert.equal(scan.disclaimer, ASHTAKAVARGA_FORWARD_DISCLAIMER);
  assert.match(scan.disclaimer, /not calibrated probabilities/i);
  assert.match(scan.methodologyNote, /MD\/AD\/PD|Mahadasha–Antardasha–Pratyantardasha/);
  assert.match(scan.thresholdsNote, /40% average of the top three/);
  assert.ok(scan.citations.length >= 3);

  assert.ok(scan.windows.length >= 1);
  assert.ok(scan.peakWindows.length >= 1);
  assert.equal(scan.bestWindow?.id, scan.peakWindows[0].id);

  const seenIds = new Set<string>();
  for (const win of scan.windows) {
    assert.ok(!seenIds.has(win.id), `duplicate window id ${win.id}`);
    seenIds.add(win.id);
    assert.ok(win.startDateIso >= scan.startDateIso);
    assert.ok(win.endDateIso <= scan.endDateIso);
    assert.ok(win.peakDateIso >= win.startDateIso && win.peakDateIso <= win.endDateIso);
    assert.ok(win.durationDays >= 1);
    assert.ok(win.score >= 48 && win.score <= 100);
    assert.ok(win.band === 'Peak Trigger' || win.band === 'Supported Trigger');
    assert.ok(win.dashaAlignmentCount >= 1);
    assert.ok(win.highBinduTransitCount >= 1);
    assert.ok(win.activeDashaPlanets.length >= 1);
    assert.ok(win.peakTransits.length >= 1);
    assert.ok(win.evidence.length >= 4);
    assert.match(win.guidance, /not a guarantee/i);
    assert.ok(win.peakTransits.some((t) => t.isDashaRelevant));
    for (const transit of win.peakTransits) {
      assert.ok(transit.savBindus >= 0);
      assert.ok(transit.bavBindus === null || (transit.bavBindus >= 0 && transit.bavBindus <= 8));
      assert.ok(transit.houseFromLagna >= 1 && transit.houseFromLagna <= 12);
    }
    if (win.zeroBinduWarning) {
      assert.match(win.zeroBinduWarning, /vigilance\/self-care flag/i);
      assert.match(win.zeroBinduWarning, /not a prediction of harm/i);
    }
  }
  // Windows listed chronologically; peak windows sorted by descending index
  for (let i = 1; i < scan.windows.length; i++) {
    assert.ok(scan.windows[i - 1].startDateIso <= scan.windows[i].startDateIso);
  }
  for (let i = 1; i < scan.peakWindows.length; i++) {
    assert.ok(scan.peakWindows[i - 1].score >= scan.peakWindows[i].score);
  }

  // Determinism of the pure builder with real sampled transits
  const second = await calculateAshtakavargaTriggerScan({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
    startDateIso: AS_OF,
    horizonMonths: 12,
    cadenceDays: 5,
  });
  assert.deepEqual(second, scan);

  // Pure builder edge case: empty samples produce a neutral, non-fatalistic summary
  const empty = buildAshtakavargaForwardTriggerReport({
    calcResult,
    samples: [] as AshtakavargaForwardTransitSample[],
    startDateIso: AS_OF,
    endDateIso: '2027-06-24',
    horizonMonths: 6,
    cadenceDays: 5,
  });
  assert.equal(empty.sampleCount, 0);
  assert.equal(empty.windows.length, 0);
  assert.equal(empty.bestWindow, null);
  assert.match(empty.summary, /not a negative chart/i);
  assert.match(empty.headline, /No dasha-aligned/i);
  assertNoBadNumbers(empty);
});

test('forward builder merges adjacent candidate samples and flags zero-bindu vigilance using synthetic transits', async () => {
  const calcResult: CalculationResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  // Pick a natal sign where Moon has Peak Confluence (BAV >=5, SAV >=30)
  let peakSignIdx = -1;
  for (let signIdx = 0; signIdx < 12; signIdx++) {
    const confluence = evaluateBavSavConfluence(av.bhinna.Moon.signs[signIdx], av.sarva.signs[signIdx]);
    if (confluence.band === 'Peak Confluence') {
      peakSignIdx = signIdx;
      break;
    }
  }
  assert.ok(peakSignIdx >= 0, 'expected at least one peak confluence Moon sign');

  // Put all planets in peakSignIdx, which makes the sample strongly qualified.
  const makeSample = (dateIso: string): AshtakavargaForwardTransitSample => {
    const planets = {} as AshtakavargaForwardTransitSample['planets'];
    const ids = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as const;
    for (const id of ids) {
      planets[id] = {
        longitude: peakSignIdx * 30 + 12,
        signIndex: peakSignIdx,
        speedLongitude: 1,
      };
    }
    return { dateIso, planets };
  };

  const report = buildAshtakavargaForwardTriggerReport({
    calcResult,
    samples: [
      makeSample('2027-01-01'),
      makeSample('2027-01-03'),
      makeSample('2027-01-05'),
      makeSample('2027-03-01'), // isolated later candidate
    ],
    startDateIso: '2027-01-01',
    endDateIso: '2027-03-31',
    horizonMonths: 6,
    cadenceDays: 5,
  });

  assert.ok(report.windows.length >= 1);
  const first = report.windows[0];
  assert.equal(first.startDateIso, '2027-01-01');
  assert.equal(first.endDateIso, '2027-01-05');
  assert.equal(first.durationDays, 5);
  assert.equal(first.peakDateIso, '2027-01-01');
  assert.equal(first.band, 'Peak Trigger');
  assert.ok(first.score >= 64 && first.score <= 100);
  assert.equal(first.activeDashaPlanets.includes('Mars'), true); // Mars MD on 2027-01-01
  assert.ok(first.peakTransits.length > 0);
  assert.ok(first.evidence.some((line) => line.includes('Vimshottari chain at peak')));

  // Gemini holds the Moon's only zero-bindu cell in this chart.
  // Keep Mars (active MD lord) in the peak sign so the dasha alignment still
  // qualifies, and let natural malefic Saturn cross Gemini to trigger the flag.
  const geminiIdx = 2;
  assert.equal(av.bhinna.Moon.signs[geminiIdx], 0);
  const zeroSample = makeSample('2027-01-03');
  zeroSample.planets.Saturn = {
    longitude: geminiIdx * 30 + 5,
    signIndex: geminiIdx,
    speedLongitude: 0.05,
  };
  const zeroReport = buildAshtakavargaForwardTriggerReport({
    calcResult,
    samples: [zeroSample],
    startDateIso: '2027-01-03',
    endDateIso: '2027-01-03',
    horizonMonths: 6,
    cadenceDays: 5,
  });
  const zeroWindow = zeroReport.windows[0];
  assert.ok(zeroWindow);
  assert.ok(zeroWindow.zeroBinduWarning);
  assert.match(
    zeroWindow.zeroBinduWarning!,
    /Malefic transit\(s\) through zero-bindu sign\(s\) at peak: Saturn in Gemini/,
  );
  assert.match(zeroWindow.zeroBinduWarning!, /vigilance\/self-care flag/i);
  assert.match(zeroWindow.zeroBinduWarning!, /not a prediction of harm/i);
  // lagna house of the peak sign is reflected in transit rows
  const peakSignHouse = ((peakSignIdx - lagnaSignIndex + 12) % 12) + 1;
  assert.equal(first.peakTransits[0].houseFromLagna, peakSignHouse);
  // The warning captures the low-confluence malefic transit even though the
  // peak transit list prioritises dasha-aligned and high-confluence rows.
  assert.match(zeroWindow.zeroBinduWarning!, /Saturn in Gemini \(zero-bindu for Moon\)/);
  assert.ok(!zeroWindow.peakTransits.some((t) => t.planet === 'Saturn' && t.signName === 'Gemini'));
});
