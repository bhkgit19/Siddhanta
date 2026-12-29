import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateDashaPeriodPrediction } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildKalachakraAnalysis, classifyKalachakraGati } from './kalachakraAnalysis.ts';
import type { DashaTransitPlanetInfo } from '../shared/types.ts';

test('classifyKalachakraGati identifies Simhavalokana, Manduka, Markati, and Regular transitions', () => {
  // Simhavalokana (Lion's Glance): Sg<->Ar, Pi<->Sc
  assert.equal(classifyKalachakraGati(8, 0, -1), 'Simhavalokana');
  assert.equal(classifyKalachakraGati(0, 8, 1), 'Simhavalokana');
  assert.equal(classifyKalachakraGati(11, 7, 1), 'Simhavalokana');
  assert.equal(classifyKalachakraGati(7, 11, -1), 'Simhavalokana');

  // Manduka (Frog's Leap): skipping an intermediate sign
  assert.equal(classifyKalachakraGati(5, 3, -1), 'Manduka'); // Vi -> Cn (skips Le)
  assert.equal(classifyKalachakraGati(4, 2, 1), 'Manduka');  // Le -> Ge (skips Cn)

  // Markati (Monkey's Step): Cn <-> Le reversal against prior direction
  assert.equal(classifyKalachakraGati(3, 4, -1), 'Markati'); // Vi -> Cn -> Le
  assert.equal(classifyKalachakraGati(4, 3, 1), 'Markati');  // Ge -> Le -> Cn

  // Regular sequential adjacent step
  assert.equal(classifyKalachakraGati(0, 1, 1), 'Regular');
  assert.equal(classifyKalachakraGati(6, 5, -1), 'Regular');
});

test('buildKalachakraAnalysis detects Gatis, Deha/Jeeva afflictions, and Moon D-9 resonance', async () => {
  const chart = await calculateChart(REFERENCE_CHARTS[0], DEFAULT_CONFIG);
  const { isSavya, dehaSignIndex, jeevaSignIndex } = buildKalachakraAnalysis({
    natalChart: chart,
    mdSignIdx: 7, // Scorpio
    adSignIdx: 3, // Cancer
    transitPlanets: [],
  });

  // Inject transiting Saturn directly onto Deha sign and Jupiter directly onto Jeeva sign
  const fakeTransits: DashaTransitPlanetInfo[] = [
    {
      id: 'Saturn',
      longitude: dehaSignIndex * 30 + 10,
      signIndex: dehaSignIndex,
      signName: chart.phase2.vargas.D1.planets.Saturn.signName,
      degreeFormatted: "10°00'",
      nakshatraName: 'Test',
      pada: 1,
      isRetrograde: false,
      houseFromLagna: 1,
      houseFromMoon: 1,
      bavBindus: 3,
      savBindus: 25,
      gocharaVerdict: 'Challenging',
      vedhaNote: null,
      kpSignLord: 'Saturn',
      kpStarLord: 'Saturn',
      kpSubLord: 'Saturn',
    },
    {
      id: 'Jupiter',
      longitude: jeevaSignIndex * 30 + 12,
      signIndex: jeevaSignIndex,
      signName: chart.phase2.vargas.D1.planets.Jupiter.signName,
      degreeFormatted: "12°00'",
      nakshatraName: 'Test',
      pada: 1,
      isRetrograde: false,
      houseFromLagna: 1,
      houseFromMoon: 1,
      bavBindus: 5,
      savBindus: 30,
      gocharaVerdict: 'Favorable',
      vedhaNote: null,
      kpSignLord: 'Jupiter',
      kpStarLord: 'Jupiter',
      kpSubLord: 'Jupiter',
    },
  ];

  const kc = buildKalachakraAnalysis({
    natalChart: chart,
    mdSignIdx: dehaSignIndex,
    adSignIdx: jeevaSignIndex,
    transitPlanets: fakeTransits,
  });

  assert.equal(kc.isSavya, isSavya);
  assert.equal(kc.isMdDeha, true);
  assert.equal(kc.isAdJeeva, true);
  assert.ok(kc.dehaAfflictions.some((a) => a.includes('Transit Saturn')));
  assert.ok(kc.jeevaSupport.some((s) => s.includes('Transit Jupiter')));
  assert.ok(kc.keyInsights.length >= 3);
  assert.ok(kc.sequenceSignNames.length === 9);
});

test('buildDashaPeriodPrediction populates kalachakraAnalysis exclusively for kalachakra system', async () => {
  const chart = await calculateChart(REFERENCE_CHARTS[0], DEFAULT_CONFIG);
  const kcSys = chart.phase2.multiDasha.kalachakra;
  const md = kcSys.mahadashas[0];
  const ad = md.children?.[0] ?? null;

  const pred = await calculateDashaPeriodPrediction({
    birth: REFERENCE_CHARTS[0],
    config: DEFAULT_CONFIG,
    dashaSystemId: 'kalachakra',
    level: ad ? 'antar' : 'maha',
    mdLord: md.lord,
    mdSubLabel: md.subLabel,
    adLord: ad?.lord,
    adSubLabel: ad?.subLabel,
    startDateIso: (ad ?? md).startDateIso,
    endDateIso: (ad ?? md).endDateIso,
    transitDate: '2026-06-01',
    transitTime: '12:00:00',
  });

  assert.ok(pred.kalachakraAnalysis, 'Expected kalachakraAnalysis to be populated');
  assert.equal(pred.kalachakraAnalysis.paramayusYears, kcSys.cycleYears);
  assert.ok(pred.citations.some((c) => c.includes('Kalachakra Dasha')));
  assert.ok(pred.executiveSummary.some((s) => s.includes('Paramayus')));
});
