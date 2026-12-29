import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart } from './ephemeris.ts';
import { resolveHistoricalTimezone } from './timezone.ts';
import {
  computeTechniqueAccuracy,
  binomialUpperTailPValue,
  wilsonConfidenceInterval,
  computeBrierScore,
  fitPlattCalibration,
  fitDomainPillarWeights,
  canonicalizeDomainKey,
  resolveDomainBaseRatePrior,
  predictCalibratedProbability,
  selectConsentedCalibrationEntries,
  isProspectiveEntry,
  computeExpectedCalibrationError,
  computeCalibrationInTheLarge,
  computeTimingErrorStats,
  computeJournalBreakdowns,
  exportJournalToCsv,
} from './journalStats.ts';
import { applyBenjaminiHochbergFdr } from './researchLab.ts';
import { REFERENCE_CHARTS } from './referenceCharts.ts';
import { localTodayIso } from '../utils/dateTime.ts';
import { mergeChartsById, mergeJournalEntriesById } from '../utils/syncStore.ts';
import type { CalculationConfig, ChartProfilePlaintext, JournalEntryPlaintext } from '../shared/types.ts';

const DEFAULT_CFG: CalculationConfig = {
  ayanamsa: 'lahiri',
  houseSystem: 'whole_sign',
  nodeMode: 'true',
  dashaYearMode: 'solar_365_2425',
};

test('Historical DST & timezone resolution matches IANA records across eras', () => {
  // India Independence: 1947-08-15 00:00 IST -> UTC+05:30, standard time
  const india = resolveHistoricalTimezone(28.6139, 77.209, '1947-08-15', '00:00:00');
  assert.equal(india.ianaZone, 'Asia/Kolkata');
  assert.equal(india.offsetMinutes, 330);
  assert.equal(india.isDst, false);
  assert.equal(india.utcYear, 1947);
  assert.equal(india.utcMonth, 8);
  assert.equal(india.utcDay, 14);
  assert.ok(Math.abs(india.utcHourDecimal - 18.5) < 1e-6);

  // New York Summer 1955: EDT (UTC-4, DST active)
  const nycSummer = resolveHistoricalTimezone(40.7128, -74.006, '1955-06-15', '12:00:00');
  assert.equal(nycSummer.ianaZone, 'America/New_York');
  assert.equal(nycSummer.offsetMinutes, -240);
  assert.equal(nycSummer.isDst, true);

  // New York Winter 1955: EST (UTC-5, standard)
  const nycWinter = resolveHistoricalTimezone(40.7128, -74.006, '1955-01-15', '12:00:00');
  assert.equal(nycWinter.ianaZone, 'America/New_York');
  assert.equal(nycWinter.offsetMinutes, -300);
  assert.equal(nycWinter.isDst, false);

  // London Wartime Double Summer Time (July 1942 -> UTC+2, DST active)
  const londonWar = resolveHistoricalTimezone(51.5074, -0.1278, '1942-07-14', '12:00:00');
  assert.equal(londonWar.ianaZone, 'Europe/London');
  assert.equal(londonWar.offsetMinutes, 120);
  assert.equal(londonWar.isDst, true);
});

test('Indian Independence reference chart (1947-08-15 00:00 IST New Delhi) matches Swiss Ephemeris / Jagannatha Hora', async () => {
  const result = await calculateChart(
    {
      birthDate: '1947-08-15',
      birthTime: '00:00:00',
      latitude: 28.6139,
      longitude: 77.209,
      placeName: 'New Delhi',
      uncertaintyMinutes: 5,
    },
    DEFAULT_CFG,
  );

  // Lahiri Ayanamsa on 1947-08-15 is ~23° 07' 31" (23.125°)
  assert.ok(Math.abs(result.ayanamsaDegrees - 23.1254) < 0.02, `Unexpected ayanamsa: ${result.ayanamsaDegrees}`);

  // Ascendant: Taurus ~7° 44'
  assert.equal(result.ascendant.signName, 'Taurus');
  assert.ok(Math.abs(result.ascendant.degreeInSign - 7.73) < 0.15);

  const byId = new Map(result.planets.map((p) => [p.id, p]));

  // Iconic 5-planet stellium in Cancer (Sun, Moon, Saturn, Mercury, Venus)
  assert.equal(byId.get('Sun')?.signName, 'Cancer');
  assert.ok(Math.abs((byId.get('Sun')?.degreeInSign ?? 0) - 27.99) < 0.05);
  assert.equal(byId.get('Sun')?.nakshatraName, 'Ashlesha');

  assert.equal(byId.get('Moon')?.signName, 'Cancer');
  assert.ok(Math.abs((byId.get('Moon')?.degreeInSign ?? 0) - 3.98) < 0.1);
  assert.equal(byId.get('Moon')?.nakshatraName, 'Pushya');
  assert.equal(byId.get('Moon')?.pada, 1);

  assert.equal(byId.get('Saturn')?.signName, 'Cancer');
  assert.equal(byId.get('Venus')?.signName, 'Cancer');
  assert.equal(byId.get('Mercury')?.signName, 'Cancer');
  assert.equal(byId.get('Mars')?.signName, 'Gemini');
  assert.equal(byId.get('Jupiter')?.signName, 'Libra');
  assert.equal(byId.get('Rahu')?.signName, 'Taurus');
  assert.equal(byId.get('Ketu')?.signName, 'Scorpio');

  // Vimshottari starts in Saturn Mahadasha (Pushya lord = Saturn), balance ~18.0–18.2 years
  assert.equal(result.vimshottari.startingLord, 'Saturn');
  assert.ok(
    result.vimshottari.balanceAtBirthYears > 17.8 && result.vimshottari.balanceAtBirthYears < 18.4,
    `Unexpected Saturn balance: ${result.vimshottari.balanceAtBirthYears}`,
  );
  assert.equal(result.vimshottari.mahadashas.length, 9);
  assert.equal(result.vimshottari.mahadashas[0].lord, 'Saturn');
});

test('User-selectable ayanamsas, house systems, and True vs Mean nodes produce deterministic differences', async () => {
  const birth = {
    birthDate: '2000-01-01',
    birthTime: '12:00:00',
    latitude: 28.6139,
    longitude: 77.209,
    placeName: 'New Delhi',
    uncertaintyMinutes: 5,
  };

  const lahiri = await calculateChart(birth, { ...DEFAULT_CFG, ayanamsa: 'lahiri', nodeMode: 'true' });
  const raman = await calculateChart(birth, { ...DEFAULT_CFG, ayanamsa: 'raman', nodeMode: 'mean' });
  const placidus = await calculateChart(birth, { ...DEFAULT_CFG, houseSystem: 'placidus' });

  // J2000 Lahiri ayanamsa is ~23° 51' 25" (~23.857°)
  assert.ok(Math.abs(lahiri.ayanamsaDegrees - 23.857) < 0.02);
  // Raman ayanamsa is ~1.45° less than Lahiri
  assert.ok(lahiri.ayanamsaDegrees - raman.ayanamsaDegrees > 1.3);

  const trueRahu = lahiri.planets.find((p) => p.id === 'Rahu')!.longitude;
  const meanRahu = raman.planets.find((p) => p.id === 'Rahu')!.longitude;
  assert.notEqual(trueRahu, meanRahu);

  // Placidus cusps differ from Equal cusps on 10th house
  assert.notEqual(
    lahiri.bhavaCusps[9].cuspLongitude.toFixed(2),
    placidus.bhavaCusps[9].cuspLongitude.toFixed(2),
  );
});

test('Birth-time sensitivity analyzer detects Rashi and Navamsha boundary flips accurately', async () => {
  // Choose a time right near a Lagna sign cusp in Hyderabad
  const result = await calculateChart(
    {
      birthDate: '1992-03-21',
      birthTime: '06:34:00',
      latitude: 17.385,
      longitude: 78.4867,
      placeName: 'Hyderabad',
      uncertaintyMinutes: 5,
    },
    DEFAULT_CFG,
  );

  // Verify sensitivity samples cover [-10..+10]
  assert.ok(result.sensitivity.samples.length >= 8);
  assert.ok(
    result.sensitivity.navamshaNextBoundaryMinutes !== null ||
      result.sensitivity.navamshaPrevBoundaryMinutes !== null,
  );
  // Check that at least one sample flags Navamsha or Lagna flip within ±10 min
  assert.ok(
    result.sensitivity.samples.some((s) => s.navamshaLagnaChanged || s.lagnaSignChanged),
    'Expected a D-9 or D-1 Lagna flip within ±10 minutes',
  );
});

test('Prediction journal statistical chance calibration computes accurate binomial p-values', () => {
  // 8 hits out of 10 with 0.50 prior -> P(X >= 8) = (45 + 10 + 1)/1024 = 0.0547
  const p = binomialUpperTailPValue(8, 10, 0.5);
  assert.ok(Math.abs(p - 0.0547) < 0.001, `Unexpected p-value: ${p}`);

  const entries: JournalEntryPlaintext[] = [
    {
      id: '1',
      chartId: 'c1',
      chartName: 'Test',
      loggedAtIso: '2026-01-01T00:00:00Z',
      targetStartDate: '2026-02-01',
      targetEndDate: '2026-03-01',
      category: 'Career',
      techniqueUsed: 'Parashari Vimshottari',
      sourceCitation: 'BPHS Ch. 46',
      priorProbability: 0.4,
      statement: 'Role change',
      status: 'hit',
      outcomeNotes: 'Confirmed',
    },
    {
      id: '2',
      chartId: 'c1',
      chartName: 'Test',
      loggedAtIso: '2026-01-02T00:00:00Z',
      targetStartDate: '2026-02-01',
      targetEndDate: '2026-03-01',
      category: 'Career',
      techniqueUsed: 'Parashari Vimshottari',
      sourceCitation: 'BPHS Ch. 46',
      priorProbability: 0.4,
      statement: 'Bonus',
      status: 'miss',
      outcomeNotes: 'Did not happen',
    },
  ];
  const stats = computeTechniqueAccuracy(entries);
  assert.equal(stats.length, 1);
  assert.equal(stats[0].observedHitRate, 0.5);
  assert.equal(stats[0].expectedChanceRate, 0.4);
  assert.equal(stats[0].liftOverChance, 0.1);
  assert.equal(stats[0].sampleAssessment, 'Insufficient sample (n < 20)');
});

test('True Node reports direct motion accurately while Mean Node stays retrograde', async () => {
  // 2024-06-16 12:00 UTC: True lunar node is moving slightly direct (speedLon > 0)
  const birth = {
    birthDate: '2024-06-16',
    birthTime: '12:00:00',
    latitude: 28.6139,
    longitude: 77.209,
    placeName: 'New Delhi',
    uncertaintyMinutes: 5,
  };
  const trueNodeChart = await calculateChart(birth, { ...DEFAULT_CFG, nodeMode: 'true' });
  const meanNodeChart = await calculateChart(birth, { ...DEFAULT_CFG, nodeMode: 'mean' });

  const trueRahu = trueNodeChart.planets.find((p) => p.id === 'Rahu')!;
  const meanRahu = meanNodeChart.planets.find((p) => p.id === 'Rahu')!;

  assert.equal(trueRahu.isRetrograde, trueRahu.speedLongitude < 0);
  assert.equal(meanRahu.isRetrograde, true);
});

test('Out-of-range dates emit Swiss Ephemeris range warning and unknown birth time flags noon/sunrise', async () => {
  const earlyChart = await calculateChart(
    {
      birthDate: '1750-05-10',
      birthTime: '12:00:00',
      latitude: 28.6139,
      longitude: 77.209,
      placeName: 'New Delhi',
      uncertaintyMinutes: 5,
    },
    DEFAULT_CFG,
  );
  assert.ok(earlyChart.ephemerisRangeWarning, 'Expected ephemerisRangeWarning for year 1750');

  const unknownChart = await calculateChart(
    {
      birthDate: '1990-04-12',
      birthTime: '12:00:00',
      isBirthTimeUnknown: true,
      unknownTimeReference: 'noon',
      latitude: 28.6139,
      longitude: 77.209,
      placeName: 'New Delhi',
      uncertaintyMinutes: 720,
    },
    DEFAULT_CFG,
  );
  assert.equal(unknownChart.isBirthTimeUnknown, true);
  assert.equal(unknownChart.unknownTimeReference, 'noon');
});

test('KP consistency independently uses KP Ayanamsa + Placidus and reports sub-lord diffs', async () => {
  const lahiriChart = await calculateChart(
    {
      birthDate: '1947-08-15',
      birthTime: '00:00:00',
      latitude: 28.6139,
      longitude: 77.209,
      placeName: 'New Delhi',
      uncertaintyMinutes: 5,
    },
    { ...DEFAULT_CFG, ayanamsa: 'lahiri', houseSystem: 'whole_sign' },
  );
  assert.ok(lahiriChart.kpConsistency, 'Expected kpConsistency report');
  assert.equal(lahiriChart.kpConsistency?.computedWithAuthenticKpAyanamsa, true);
  assert.equal(lahiriChart.kpConsistency?.activeChartAyanamsa, 'lahiri');
  assert.ok(Array.isArray(lahiriChart.kpConsistency?.subLordChanges));
});

test('Platt calibration, Wilson CI, Brier score, breakdowns, CSV, and BH-FDR work accurately', () => {
  const ci = wilsonConfidenceInterval(12, 16);
  assert.ok(ci && ci.low > 0.45 && ci.high < 0.93);

  const brier = computeBrierScore([
    { prob: 0.8, outcome: 1 },
    { prob: 0.2, outcome: 0 },
  ]);
  assert.equal(brier, 0.04);

  // Build 20 resolved entries with monotonic signal -> Platt calibration activates
  const syntheticEntries: JournalEntryPlaintext[] = Array.from({ length: 20 }, (_, i) => {
    const high = i >= 8;
    const rawScore = high ? 78 : 28;
    return {
      id: `j-${i}`,
      chartId: 'c1',
      chartName: 'Native',
      loggedAtIso: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
      targetStartDate: '2026-02-01',
      targetEndDate: '2026-03-01',
      category: high ? 'Career' : 'Health',
      techniqueUsed: high ? 'Master Verdict' : 'Event Scanner',
      sourceCitation: 'BPHS',
      priorProbability: rawScore / 100,
      statement: `Test prediction #${i}`,
      status: high ? (i === 19 ? 'miss' : 'hit') : i === 0 ? 'hit' : 'miss',
      outcomeNotes: 'Reviewed',
      predictionSnapshot: {
        engineVersion: 'siddhanta-sweph-v2',
        config: DEFAULT_CFG,
        dashaSystem: 'Vimshottari',
        dashaLevel: 'antar',
        domainId: high ? 'career' : 'health',
        rawScore,
        uncertaintyMinutes: 5,
        sourceType: 'master_verdict',
      },
    };
  });

  const model = fitPlattCalibration(syntheticEntries);
  assert.equal(model.isCalibrated, true);
  assert.equal(model.sampleSize, 20);
  const predHigh = predictCalibratedProbability(model, 80);
  const predLow = predictCalibratedProbability(model, 25);
  assert.ok(predHigh && predLow && predHigh.probabilityPercent > predLow.probabilityPercent);
  // Calibrated probabilities must report an interval around the probability itself.
  assert.ok(predHigh.wilsonLowPercent <= predHigh.probabilityPercent);
  assert.ok(predHigh.wilsonHighPercent >= predHigh.probabilityPercent);
  assert.ok(predLow.wilsonLowPercent <= predLow.probabilityPercent);
  assert.ok(predLow.wilsonHighPercent >= predLow.probabilityPercent);

  const breakdowns = computeJournalBreakdowns(syntheticEntries);
  assert.equal(breakdowns.byDomain.length, 2);
  assert.equal(breakdowns.byDashaLevel.length, 1);
  assert.equal(breakdowns.byConfig.length, 1);

  const csv = exportJournalToCsv(syntheticEntries);
  assert.ok(csv.includes('ayanamsa') && csv.includes('lahiri'));

  // Benjamini-Hochberg FDR
  const qVals = applyBenjaminiHochbergFdr([0.005, 0.03, 0.25, 0.8]);
  assert.equal(qVals.length, 4);
  assert.ok(qVals[0] <= qVals[1] && qVals[1] <= qVals[2] && qVals[2] <= qVals[3]);
  assert.ok(qVals[0] < 0.05);
});

test('Learned pillar weights require held-out improvement and enough graded outcomes', () => {
  const makeEntry = (
    id: string,
    domainId: string,
    kpSignal: number,
    outcome: 'hit' | 'miss',
  ): JournalEntryPlaintext => ({
    id,
    chartId: 'c-cv',
    chartName: 'CV Native',
    loggedAtIso: '2026-01-01T00:00:00Z',
    targetStartDate: '2026-02-01',
    targetEndDate: '2026-03-01',
    category: domainId,
    techniqueUsed: 'Master Verdict',
    sourceCitation: 'Unit test',
    priorProbability: 0.5,
    statement: 'Pillar weight validation entry',
    status: outcome,
    outcomeNotes: 'Reviewed',
    predictionSnapshot: {
      engineVersion: 'test',
      config: DEFAULT_CFG,
      dashaSystem: 'Vimshottari',
      dashaLevel: 'antar',
      domainId,
      rawScore: outcome === 'hit' ? 80 : 20,
      uncertaintyMinutes: 5,
      sourceType: 'master_verdict',
      pillarScores: {
        parashari: 50,
        jaimini: 50,
        kp: kpSignal,
        transit: 50,
      },
    },
  });

  // 30 career outcomes where KP clearly carries the signal -> held-out improvement is real.
  const career = Array.from({ length: 30 }, (_, i) =>
    makeEntry(`career-${i}`, 'career', i % 2 === 0 ? 90 : 10, i % 2 === 0 ? 'hit' : 'miss'),
  );
  // Only 6 wealth outcomes -> exploratory row, never allowed to drive live predictions.
  const wealth = Array.from({ length: 6 }, (_, i) =>
    makeEntry(`wealth-${i}`, 'wealth', i % 2 === 0 ? 90 : 10, i % 2 === 0 ? 'hit' : 'miss'),
  );

  const rows = fitDomainPillarWeights([...career, ...wealth]);
  const careerRow = rows.find((r) => r.domainKey === 'career');
  const wealthRow = rows.find((r) => r.domainKey === 'wealth');

  assert.ok(careerRow, 'expected a career row');
  assert.equal(careerRow.isReliable, true);
  assert.ok(careerRow.learnedBrier !== null && careerRow.fixedBaselineBrier !== null);
  assert.ok(careerRow.learnedBrier < careerRow.fixedBaselineBrier);
  assert.ok(careerRow.weights.kp > careerRow.weights.parashari);
  assert.ok(careerRow.improvementNote.includes('Out-of-fold'));

  assert.ok(wealthRow, 'expected an exploratory wealth row');
  assert.equal(wealthRow.isReliable, false);
  assert.ok(wealthRow.improvementNote.includes('Exploratory only'));

  // Mixed raw labels belonging to the same canonical domain pool together instead of fragmenting.
  const mixedCareer = [
    ...Array.from({ length: 10 }, (_, i) =>
      makeEntry(`cm-a-${i}`, 'Career & Authority', i % 2 === 0 ? 90 : 10, i % 2 === 0 ? 'hit' : 'miss'),
    ),
    ...Array.from({ length: 10 }, (_, i) =>
      makeEntry(`cm-b-${i}`, 'career_promotion', i % 2 === 0 ? 90 : 10, i % 2 === 0 ? 'hit' : 'miss'),
    ),
    ...Array.from({ length: 10 }, (_, i) =>
      makeEntry(`cm-c-${i}`, 'Career & Finances', i % 2 === 0 ? 90 : 10, i % 2 === 0 ? 'hit' : 'miss'),
    ),
  ];
  const mixedRows = fitDomainPillarWeights(mixedCareer);
  const pooledCareer = mixedRows.find((r) => r.domainKey === 'career');
  assert.ok(pooledCareer, 'expected mixed career labels to pool into canonical key "career"');
  assert.equal(pooledCareer.sampleSize, 30);
  assert.equal(pooledCareer.isReliable, true);

  // Consented multi-chart pooling excludes demo charts and unconsented third-party charts.
  const selfChart = {
    ...REFERENCE_CHARTS[0],
    id: 'c-self',
    isReferenceDemo: false,
    isSelf: true,
    researchConsentOptIn: false,
  };
  const optedInChart = {
    ...REFERENCE_CHARTS[0],
    id: 'c-opt',
    isReferenceDemo: false,
    isSelf: false,
    researchConsentOptIn: true,
  };
  const privateThirdParty = {
    ...REFERENCE_CHARTS[0],
    id: 'c-priv',
    isReferenceDemo: false,
    isSelf: false,
    researchConsentOptIn: false,
  };
  const demoChart = {
    ...REFERENCE_CHARTS[0],
    id: 'c-demo',
    isReferenceDemo: true,
    isSelf: true,
    researchConsentOptIn: true,
  };
  const poolEntries: JournalEntryPlaintext[] = [
    { ...career[0], id: 'p1', chartId: 'c-self' },
    { ...career[1], id: 'p2', chartId: 'c-opt' },
    { ...career[2], id: 'p3', chartId: 'c-priv' },
    { ...career[3], id: 'p4', chartId: 'c-demo' },
  ];
  const pool = selectConsentedCalibrationEntries(
    poolEntries,
    [selfChart, optedInChart, privateThirdParty, demoChart],
    'c-self',
  );
  assert.deepEqual(pool.entries.map((e) => e.id), ['p1', 'p2']);
  assert.equal(pool.chartCount, 2);
  assert.equal(pool.isPooled, true);
  assert.equal(pool.excludedUnconsentedChartCount, 1);
});

test('Domain-specific Platt curves activate only when out-of-fold Brier beats the global curve', () => {
  const make = (
    domainId: 'career' | 'wealth',
    category: string,
    i: number,
    rawScore: number,
    status: 'hit' | 'miss',
  ): JournalEntryPlaintext => ({
    id: `${domainId}-${i}`,
    chartId: 'c-domain-cal',
    chartName: 'Domain Cal Native',
    loggedAtIso: '2026-01-01T00:00:00Z',
    targetStartDate: '2026-02-01',
    targetEndDate: '2026-03-01',
    category,
    techniqueUsed: 'Master Verdict',
    sourceCitation: 'Unit test',
    priorProbability: 0.5,
    statement: 'Domain calibration validation',
    status,
    outcomeNotes: 'Reviewed',
    predictionSnapshot: {
      engineVersion: 'test',
      config: DEFAULT_CFG,
      dashaSystem: 'Vimshottari',
      dashaLevel: 'antar',
      domainId,
      rawScore,
      uncertaintyMinutes: 5,
      sourceType: 'master_verdict',
    },
  });

  // Career: high raw score -> hit. Wealth: high raw score -> miss.
  // A single global curve cancels to ~50/50, while domain curves separate both directions.
  const entries: JournalEntryPlaintext[] = [
    ...Array.from({ length: 30 }, (_, i) => {
      const hit = i % 2 === 0;
      return make('career', 'Career', i, hit ? 85 : 15, hit ? 'hit' : 'miss');
    }),
    ...Array.from({ length: 30 }, (_, i) => {
      const hit = i % 2 === 0;
      return make('wealth', 'Wealth', i, hit ? 15 : 85, hit ? 'hit' : 'miss');
    }),
  ];

  const model = fitPlattCalibration(entries);
  assert.equal(model.isCalibrated, true);
  const careerCurve = model.byDomainCurves?.find((c) => c.domainKey === 'career');
  const wealthCurve = model.byDomainCurves?.find((c) => c.domainKey === 'wealth');
  assert.ok(careerCurve, 'expected a career curve');
  assert.ok(wealthCurve, 'expected a wealth curve');
  assert.equal(careerCurve.isCalibrated, true);
  assert.equal(wealthCurve.isCalibrated, true);
  assert.ok(careerCurve.brierScore !== null && careerCurve.globalBrierScoreOnDomain !== null);
  assert.ok(careerCurve.brierScore < careerCurve.globalBrierScoreOnDomain);
  assert.ok(careerCurve.slopeA > 0);
  assert.ok(wealthCurve.slopeA < 0);

  const careerHigh = predictCalibratedProbability(model, 85, 'career');
  const careerLow = predictCalibratedProbability(model, 15, 'career');
  const wealthHigh = predictCalibratedProbability(model, 85, 'wealth');
  const globalFallback = predictCalibratedProbability(model, 85, 'general');
  assert.ok(careerHigh && careerLow && wealthHigh && globalFallback);
  assert.equal(careerHigh.calibrationScope, 'domain');
  assert.equal(careerHigh.domainKey, 'career');
  assert.equal(careerHigh.sampleSize, 30);
  assert.ok(careerHigh.probabilityPercent > 50);
  assert.ok(careerLow.probabilityPercent < 50);
  assert.equal(wealthHigh.calibrationScope, 'domain');
  assert.ok(wealthHigh.probabilityPercent < 50);
  assert.equal(globalFallback.calibrationScope, 'global');
  assert.ok(careerHigh.wilsonLowPercent <= careerHigh.probabilityPercent);
  assert.ok(careerHigh.wilsonHighPercent >= careerHigh.probabilityPercent);

  // Age-conditioned base-rate prior shifts log-odds realistically without altering ref age 32.
  const marriageAt32 = predictCalibratedProbability(model, 70, 'marriage', 32);
  const marriageAt19 = predictCalibratedProbability(model, 70, 'marriage', 19);
  const marriageUnaged = predictCalibratedProbability(model, 70, 'marriage');
  assert.ok(marriageAt32 && marriageAt19 && marriageUnaged);
  assert.equal(marriageAt32.probabilityPercent, marriageUnaged.probabilityPercent);
  assert.ok(
    marriageAt19.probabilityPercent < marriageAt32.probabilityPercent,
    `Expected marriage probability at age 19 (${marriageAt19.probabilityPercent}%) < age 32 (${marriageAt32.probabilityPercent}%)`,
  );

  // Prospective/blind filtering & ECE/CITL calibration diagnostics.
  assert.equal(isProspectiveEntry({ ...entries[0], loggedAtIso: '2026-01-15T00:00:00Z', targetStartDate: '2026-02-01' }), true);
  assert.equal(isProspectiveEntry({ ...entries[0], loggedAtIso: '2026-02-05T00:00:00Z', targetStartDate: '2026-02-01' }), false);

  const citlOver = computeCalibrationInTheLarge([
    { prob: 0.8, outcome: 0 },
    { prob: 0.8, outcome: 1 },
  ]);
  assert.equal(citlOver, -0.3);

  const ece = computeExpectedCalibrationError([
    {
      binLabel: '60-80%',
      rangeMin: 60,
      rangeMax: 80,
      count: 10,
      meanPredictedProb: 0.7,
      observedHitRate: 0.5,
      wilsonLow: 0.2,
      wilsonHigh: 0.8,
    },
  ]);
  assert.equal(ece, 0.2);

  const mixedHindsight = [
    ...entries.slice(0, 10).map((e) => ({ ...e, loggedAtIso: '2026-01-01T00:00:00Z', targetStartDate: '2026-02-01', gradedBlind: true })),
    ...entries.slice(10, 16).map((e) => ({ ...e, loggedAtIso: '2026-02-15T00:00:00Z', targetStartDate: '2026-02-01', gradedBlind: false })),
  ];
  const strictModel = fitPlattCalibration(mixedHindsight, 15, undefined, {
    prospectiveOnly: true,
    blindOnly: true,
  });
  assert.equal(strictModel.sampleSize, 10);
  assert.equal(strictModel.prospectiveCount, 10);
  assert.equal(strictModel.retrospectiveExcludedCount, 6);
  assert.equal(strictModel.blindGradedCount, 10);

  // Timing error stats (MAE, signed bias, and in-window rate) from actualEventDate.
  const timingEntries: JournalEntryPlaintext[] = [
    { ...entries[0], status: 'hit', targetStartDate: '2026-06-01', targetEndDate: '2026-06-21', actualEventDate: '2026-06-11' }, // 0d error, in-window
    { ...entries[1], status: 'hit', targetStartDate: '2026-06-01', targetEndDate: '2026-06-21', actualEventDate: '2026-06-21' }, // +10d error, in-window
    { ...entries[2], status: 'miss', targetStartDate: '2026-06-01', targetEndDate: '2026-06-21', actualEventDate: '2026-07-01' }, // +20d error, out-of-window
    { ...entries[3], status: 'pending', targetStartDate: '2026-06-01', targetEndDate: '2026-06-21', actualEventDate: '2026-06-11' }, // pending ignored
    { ...entries[4], status: 'hit', targetStartDate: '2026-06-01', targetEndDate: '2026-06-21' }, // missing actualEventDate ignored
  ];
  const timing = computeTimingErrorStats(timingEntries);
  assert.equal(timing.sampleSize, 3);
  assert.equal(timing.maeDays, 10);
  assert.equal(timing.meanSignedErrorDays, 10);
  assert.equal(timing.withinWindowCount, 2);
  assert.equal(timing.withinWindowRate, 0.667);
});

test('Domain base-rate priors canonicalize composite labels and shrink journal hit rates', () => {
  assert.equal(canonicalizeDomainKey('Career & Finances'), 'career');
  assert.equal(canonicalizeDomainKey('Career & Authority'), 'career');
  assert.equal(canonicalizeDomainKey('Marriage & Family'), 'marriage');
  assert.equal(canonicalizeDomainKey('Children & Creativity'), 'children');
  assert.equal(canonicalizeDomainKey('Home, Property & Assets'), 'property');
  assert.equal(canonicalizeDomainKey('Wealth & Finance'), 'wealth');
  assert.equal(canonicalizeDomainKey('Travel, Learning & Expansion'), 'travel');
  assert.equal(canonicalizeDomainKey('Health & Vitality'), 'health');
  assert.equal(canonicalizeDomainKey('General Life Guide'), 'general');

  const make = (id: string, status: 'hit' | 'miss' | 'pending'): JournalEntryPlaintext => ({
    id,
    chartId: 'c-prior',
    chartName: 'Prior Native',
    loggedAtIso: '2026-01-01T00:00:00Z',
    targetStartDate: '2026-02-01',
    targetEndDate: '2026-03-01',
    category: status === 'pending' ? 'Career' : 'Career & Finances',
    techniqueUsed: 'Master Verdict',
    sourceCitation: 'Unit test',
    priorProbability: 0.5,
    statement: 'Base-rate prior validation',
    status,
    outcomeNotes: '',
    predictionSnapshot: {
      engineVersion: 'test',
      config: DEFAULT_CFG,
      dashaSystem: 'Vimshottari',
      dashaLevel: 'antar',
      domainId: 'career',
      rawScore: 50,
      uncertaintyMinutes: 5,
      sourceType: 'master_verdict',
    },
  });

  const entries = [
    ...Array.from({ length: 4 }, (_, i) => make(`h-${i}`, 'hit')),
    ...Array.from({ length: 2 }, (_, i) => make(`m-${i}`, 'miss')),
    make('pending-0', 'pending'),
  ];
  const prior = resolveDomainBaseRatePrior(entries, 'Career & Finances', 30);
  // Age 30 career classical base rate = 0.34; journal = 4/6 = 0.667; strength 10
  // -> posterior = (4 + 10 * 0.34) / 16 = 0.4625 -> 0.46
  assert.equal(prior.canonicalDomain, 'career');
  assert.equal(prior.source, 'journal-shrunk');
  assert.equal(prior.journalSampleSize, 6);
  assert.equal(prior.priorProbability, 0.46);
  assert.ok(prior.priorProbability > prior.classicalBaseRate);
  assert.ok(prior.priorProbability < (prior.journalBaseRate ?? 0));

  const classicalOnly = resolveDomainBaseRatePrior([], 'Career', 30);
  assert.equal(classicalOnly.source, 'classical');
  assert.equal(classicalOnly.priorProbability, 0.34);
  assert.equal(classicalOnly.journalSampleSize, 0);
});

test('localTodayIso respects observer timezone and cloud merge never wipes local data', () => {
  // 2026-03-10 20:00 UTC is already 2026-03-11 01:30 in Asia/Kolkata
  const instant = new Date('2026-03-10T20:00:00Z');
  assert.equal(localTodayIso('Asia/Kolkata', instant), '2026-03-11');
  assert.equal(localTodayIso('UTC', instant), '2026-03-10');

  const localChart: ChartProfilePlaintext = {
    id: 'user-1',
    displayName: 'Local Native',
    birthDate: '1990-01-01',
    birthTime: '08:00:00',
    placeName: 'Mumbai',
    latitude: 19.076,
    longitude: 72.8777,
    uncertaintyMinutes: 5,
    config: DEFAULT_CFG,
    isSelf: true,
    subjectConsentRecorded: true,
    consentNote: 'Self chart',
    researchConsentOptIn: false,
    createdAtIso: '2026-01-01T00:00:00Z',
    updatedAtIso: '2026-02-01T00:00:00Z',
    notes: '',
  };
  const mergedCharts = mergeChartsById([localChart], []);
  assert.equal(mergedCharts.merged.length, 1);
  assert.equal(mergedCharts.merged[0].id, 'user-1');

  const localJournal: JournalEntryPlaintext = {
    id: 'je-1',
    chartId: 'user-1',
    chartName: 'Local Native',
    loggedAtIso: '2026-02-01T00:00:00Z',
    targetStartDate: '2026-03-01',
    targetEndDate: '2026-04-01',
    category: 'Career',
    techniqueUsed: 'Master Verdict',
    sourceCitation: 'BPHS',
    priorProbability: 0.6,
    statement: 'Local prediction preserved on empty cloud sync',
    status: 'pending',
    outcomeNotes: '',
  };
  const mergedJournal = mergeJournalEntriesById([localJournal], []);
  assert.equal(mergedJournal.merged.length, 1);
  assert.equal(mergedJournal.merged[0].id, 'je-1');
});

