import test from 'node:test';
import assert from 'node:assert/strict';
import type { CalculationConfig, PlanetId } from '../shared/types.ts';
import { calculateChart, calculateFutureEventScan } from './ephemeris.ts';
import {
  SCANNER_SCORE_CONFIG,
  buildFutureEventScanReport,
  classifyEventVerdict,
  collectRefinementSeedDates,
  evaluateSampleParashariSensitivity,
  formatExactDurationLabel,
  type EventScannerTransitSample,
} from './eventScanner.ts';
import { SIGNS, normalizeDegrees } from './parashari.ts';
import { resolveSensitivePointsFromCalc } from './sensitivePoints.ts';
import { REFERENCE_CHARTS } from './referenceCharts.ts';
import { MRITYU_BHAGA_TABLE, PUSHKARA_BHAGA_DEGREES } from './zodiacSpecialPoints.ts';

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

const indiaBirth = REFERENCE_CHARTS[0];

function makePlanetEntry(lon: number, speedLon = 0.5) {
  const norm = normalizeDegrees(lon);
  const signIndex = Math.floor(norm / 30) % 12;
  return {
    lon: norm,
    signIndex,
    signName: SIGNS[signIndex].english,
    speedLon,
  };
}

function buildBaselineSample(overrides: Partial<Record<PlanetId, number>> = {}): EventScannerTransitSample {
  // Neutral longitudes spread out across calm signs, overridden per test case
  const baseLons: Record<PlanetId, number> = {
    Sun: 15.0,
    Moon: 45.0,
    Mars: 75.0,
    Mercury: 105.0,
    Jupiter: 135.0,
    Venus: 165.0,
    Saturn: 195.0,
    Rahu: 225.0,
    Ketu: 45.0,
    ...overrides,
  };
  const planets = {} as EventScannerTransitSample['planets'];
  for (const pid of Object.keys(baseLons) as PlanetId[]) {
    planets[pid] = makePlanetEntry(baseLons[pid], pid === 'Rahu' || pid === 'Ketu' ? -0.05 : 0.4);
  }
  return {
    dateIso: '2027-06-15',
    monthLabel: '2027-06',
    planets,
  };
}

test('calculateFutureEventScan evaluates all 6 domains across 1y, 3y, and 5y Swiss Ephemeris horizons', async () => {
  const result3y = await calculateFutureEventScan({
    birth: {
      birthDate: indiaBirth.birthDate,
      birthTime: indiaBirth.birthTime,
      latitude: indiaBirth.latitude,
      longitude: indiaBirth.longitude,
      placeName: indiaBirth.placeName,
      manualIanaZone: indiaBirth.manualIanaZone,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CALC_CONFIG,
    startDateIso: '2026-12-20',
    horizonYears: 3,
  });

  assert.equal(result3y.horizonYears, 3);
  assert.equal(result3y.startDateIso, '2026-12-20');
  assert.equal(result3y.endDateIso, '2029-12-20');
  assert.equal(result3y.domains.length, 6);
  assert.ok(result3y.sampleCount >= 35 && result3y.sampleCount <= 45, `Unexpected sampleCount: ${result3y.sampleCount}`);
  assert.ok(result3y.overallExecutiveSynthesis.length > 80);
  assert.equal(result3y.classicalCitations.length, 4);
  assert.ok(result3y.classicalCitations[2].includes('Special Drekkanas, Special Navamshas & Sensitive Points'));

  const expectedIds = ['career', 'wealth', 'marriage', 'property', 'children', 'travel'];
  assert.deepEqual(
    result3y.domains.map((d) => d.domainId),
    expectedIds,
  );

  for (const domain of result3y.domains) {
    assert.ok(domain.cslSummary.includes(`H${domain.primaryCusp} CSL`));
    assert.ok(domain.masterForecast.split('. ').length >= 3);
    assert.equal(domain.timelineSamples.length, result3y.sampleCount);

    for (const sample of domain.timelineSamples) {
      assert.ok(sample.convergenceScore >= 0 && sample.convergenceScore <= 100);
      assert.ok(sample.systemsAgreeing >= 0 && sample.systemsAgreeing <= 4);
      assert.ok(sample.dateIso >= result3y.startDateIso && sample.dateIso <= result3y.endDateIso);
      assert.equal(typeof sample.parashariSensitiveDelta, 'number');
    }

    assert.ok(domain.peakWindows.length >= 1, `Expected windows for ${domain.domainId}`);
    assert.equal(domain.peakWindows[0].startDateIso, result3y.startDateIso);
    assert.equal(
      domain.peakWindows[domain.peakWindows.length - 1].endDateIso,
      result3y.endDateIso,
    );

    for (let i = 0; i < domain.peakWindows.length; i++) {
      const win = domain.peakWindows[i];
      assert.equal(win.systemVerdicts.length, 4);
      assert.deepEqual(
        win.systemVerdicts.map((v) => v.systemId),
        ['kp', 'jaimini', 'bphs', 'bnn'],
      );
      assert.ok(win.startDateIso <= win.peakDateIso && win.peakDateIso <= win.endDateIso);
      assert.equal(win.durationLabel, formatExactDurationLabel(win.startDateIso, win.endDateIso));
      assert.ok(win.plainEnglishTakeaway.length > 60);

      // Verify zero gaps & zero overlaps between consecutive windows
      if (i > 0) {
        const prev = domain.peakWindows[i - 1];
        const prevEndMs = Date.parse(`${prev.endDateIso}T00:00:00Z`);
        const curStartMs = Date.parse(`${win.startDateIso}T00:00:00Z`);
        assert.equal(
          Math.round((curStartMs - prevEndMs) / 86400000),
          1,
          `Gap or overlap between ${prev.endDateIso} and ${win.startDateIso} in ${domain.domainId}`,
        );
      }

      // Verify Jaimini Double Transit strictly cites Parashari aspects (5/7/9 & 3/7/10)
      const jaiminiCard = win.systemVerdicts.find((v) => v.systemId === 'jaimini');
      assert.ok(jaiminiCard?.technicalProof.includes('Parashari 5/7/9 & 3/7/10'));

      // Verify Parashari technical proof explicitly audits Sensitive Transits
      const bphsCard = win.systemVerdicts.find((v) => v.systemId === 'bphs');
      assert.ok(bphsCard?.technicalProof.includes('Sensitive Transits ('));
    }
  }
});

test('calculateFutureEventScan switches cadence cleanly between 1y (bi-weekly) and 5y (monthly)', async () => {
  const birth = {
    birthDate: indiaBirth.birthDate,
    birthTime: indiaBirth.birthTime,
    latitude: indiaBirth.latitude,
    longitude: indiaBirth.longitude,
    placeName: indiaBirth.placeName,
    manualIanaZone: indiaBirth.manualIanaZone,
    uncertaintyMinutes: 5,
  };

  const [scan1y, scan5y] = await Promise.all([
    calculateFutureEventScan({
      birth,
      config: DEFAULT_CALC_CONFIG,
      startDateIso: '2026-12-20',
      horizonYears: 1,
    }),
    calculateFutureEventScan({
      birth,
      config: DEFAULT_CALC_CONFIG,
      startDateIso: '2026-12-20',
      horizonYears: 5,
    }),
  ]);

  assert.equal(scan1y.horizonYears, 1);
  assert.ok(scan1y.sampleCadenceLabel.toLowerCase().includes('bi-weekly'));
  assert.ok(scan1y.sampleCount >= 25 && scan1y.sampleCount <= 28);

  assert.equal(scan5y.horizonYears, 5);
  assert.ok(scan5y.sampleCadenceLabel.toLowerCase().includes('monthly'));
  assert.ok(scan5y.sampleCount >= 58 && scan5y.sampleCount <= 65);
});

test('evaluateSampleParashariSensitivity scores Dasha-lord & planetary transits through 22nd/Special Drekkanas, 55th/64th/73rd/88th/108th/Pushkara Navamshas, Sensitive Points & Special Nakshatras', async () => {
  const natalChart = await calculateChart(
    {
      birthDate: indiaBirth.birthDate,
      birthTime: indiaBirth.birthTime,
      latitude: indiaBirth.latitude,
      longitude: indiaBirth.longitude,
      placeName: indiaBirth.placeName,
      manualIanaZone: indiaBirth.manualIanaZone,
      uncertaintyMinutes: 5,
    },
    DEFAULT_CALC_CONFIG,
  );
  const sp = resolveSensitivePointsFromCalc(natalChart);
  assert.ok(sp.zodiacSpecialPoints, 'Expected zodiacSpecialPoints bundle to be populated');
  const zsp = sp.zodiacSpecialPoints;

  const midBand = (startLon: number, endLon: number) =>
    normalizeDegrees(startLon + ((endLon - startLon + 360) % 360) / 2);

  // Case 1: Harsh Dasha-lord transits + Non-Dasha-lord Saturn in 88th Navamsha + Rahu in 108th Navamsha
  const d22Lon = midBand(sp.drekkana22FromLagna.bandStartLon, sp.drekkana22FromLagna.bandEndLon);
  const n88MoonLon = midBand(sp.navamsha88FromMoon.bandStartLon, sp.navamsha88FromMoon.bandEndLon);
  const n108LagnaLon = midBand(sp.navamsha108FromLagna.bandStartLon, sp.navamsha108FromLagna.bandEndLon);
  const vainashika = zsp.specialNakshatras.find((s) => s.countFromMoon === 22)!;
  const vainashikaLon = (vainashika.nakshatraIndex + 0.5) * (360 / 27);
  // Cancer 15° = 105° (Sarpa Drekkana 3:2)
  // Mars Mrityu Bhaga in Aries = MRITYU_BHAGA_TABLE.Mars[0] (19°)
  const marsMbLon = MRITYU_BHAGA_TABLE.Mars[0];

  const harshSample = buildBaselineSample({
    Mars: d22Lon, // MD Mars in 22nd Drekkana (Lagna)
    Venus: vainashikaLon, // AD Venus in 22nd Vainashika Nakshatra
    Mercury: 105.0, // PD Mercury in Cancer 15° (Sarpa Drekkana)
    Saturn: n88MoonLon, // Non-dasha slow Saturn in 88th Navamsha (Moon)
    Rahu: n108LagnaLon, // Non-dasha slow Rahu in 108th Navamsha (Lagna)
  });

  const harshEval = evaluateSampleParashariSensitivity({
    natalChart,
    sp,
    sample: harshSample,
    mdPlanet: 'Mars',
    adPlanet: 'Venus',
    pdPlanet: 'Mercury',
  });

  assert.ok(harshEval.baseDelta < -10, `Expected strong negative delta, got ${harshEval.baseDelta}`);
  assert.ok(harshEval.hits.some((h) => h.planet === 'Mars' && h.label.includes('22nd Drekkana')));
  assert.ok(harshEval.hits.some((h) => h.planet === 'Saturn' && h.label.includes('88th Navamsha')));
  assert.ok(harshEval.hits.some((h) => h.planet === 'Rahu' && h.label.includes('108th Navamsha')));
  assert.ok(harshEval.hits.some((h) => h.planet === 'Mercury' && h.label.includes('Sarpa Drekkana')));
  assert.ok(harshEval.hits.some((h) => h.planet === 'Venus' && h.category === 'Special Nakshatra' && h.label.includes('22nd')));
  assert.ok(harshEval.severeFrictionLabels.some((s) => s.includes('88th Navamsha')));
  // Verify 108th Navamsha also adds constructive travel/12th D-9 domain modifier
  assert.ok((harshEval.domainModifiers.travel?.delta ?? 0) > 0);

  // Case 2: Supportive Dasha-lord transits (73rd Bhagyodaya + Pushkara Bhaga/Navamsha + 27th Abhisheka + Jupiter in 55th Navamsha)
  const n73LagnaLon = midBand(sp.navamsha73FromLagna.bandStartLon, sp.navamsha73FromLagna.bandEndLon);
  const n55LagnaLon = midBand(sp.navamsha55FromLagna.bandStartLon, sp.navamsha55FromLagna.bandEndLon);
  const abhisheka = zsp.specialNakshatras.find((s) => s.countFromMoon === 27)!;
  const abhishekaLon = (abhisheka.nakshatraIndex + 0.5) * (360 / 27);
  // Aries 21° = Pushkara Bhaga + Pushkara Navamsha (7th pada 20°00'-23°20')
  const pushkaraExactLon = PUSHKARA_BHAGA_DEGREES[0];

  const supportiveSample = buildBaselineSample({
    Venus: n73LagnaLon, // MD Venus in 73rd Navamsha (Bhagyodaya)
    Mercury: pushkaraExactLon, // AD Mercury on Pushkara Bhaga + Pushkara Navamsha
    Sun: abhishekaLon, // PD Sun in 27th Abhisheka Nakshatra
    Jupiter: n55LagnaLon, // Non-dasha Jupiter in 55th Navamsha (Lagna)
    Mars: marsMbLon, // Non-dasha Mars in Mrityu Bhaga (check it's caught too!)
  });

  const supEval = evaluateSampleParashariSensitivity({
    natalChart,
    sp,
    sample: supportiveSample,
    mdPlanet: 'Venus',
    adPlanet: 'Mercury',
    pdPlanet: 'Sun',
  });

  assert.ok(supEval.hits.some((h) => h.planet === 'Venus' && h.label.includes('73rd Navamsha')));
  assert.ok(supEval.hits.some((h) => h.planet === 'Jupiter' && h.label.includes('55th Navamsha') && h.delta > 0));
  assert.ok(supEval.hits.some((h) => h.planet === 'Mercury' && h.label.includes('Pushkara Navamsha')));
  assert.ok(supEval.hits.some((h) => h.planet === 'Mercury' && h.label.includes('Pushkara Bhaga')));
  assert.ok(supEval.hits.some((h) => h.planet === 'Sun' && h.category === 'Special Nakshatra' && h.label.includes('27th')));
  assert.ok(supEval.hits.some((h) => h.planet === 'Mars' && h.label.includes('Mrityu Bhaga')));
  assert.ok((supEval.domainModifiers.marriage?.delta ?? 0) > 0, 'Jupiter in 55th Navamsha should boost marriage domain');
  assert.ok((supEval.domainModifiers.career?.delta ?? 0) > 0, '27th Abhisheka should boost career domain');
});

test('formatExactDurationLabel computes exact inclusive UTC calendar durations with no step-size padding', () => {
  assert.equal(formatExactDurationLabel('2027-01-15', '2027-01-15'), '1 day');
  assert.equal(formatExactDurationLabel('2026-12-20', '2027-01-16'), '28 days');
  assert.equal(formatExactDurationLabel('2026-12-20', '2027-01-19'), '1 month');
  assert.equal(formatExactDurationLabel('2027-01-01', '2027-03-31'), '3 months');
  assert.equal(formatExactDurationLabel('2027-01-17', '2027-03-13'), '1 mo 25 days');
  assert.equal(formatExactDurationLabel('2027-01-31', '2027-03-01'), '1 mo 2 days');
  assert.equal(formatExactDurationLabel('2027-01-01', '2027-12-31'), '1 yr');
  assert.equal(formatExactDurationLabel('2027-01-01', '2028-03-31'), '1 yr 3 mos');
});

test('prediction card Friction Notes cover all unfavourable Dasha-lord transits across the period and align all 4 method percentages', async () => {
  const natalChart = await calculateChart(
    {
      birthDate: indiaBirth.birthDate,
      birthTime: indiaBirth.birthTime,
      latitude: indiaBirth.latitude,
      longitude: indiaBirth.longitude,
      placeName: indiaBirth.placeName,
      manualIanaZone: indiaBirth.manualIanaZone,
      uncertaintyMinutes: 5,
    },
    DEFAULT_CALC_CONFIG,
  );
  const sp = resolveSensitivePointsFromCalc(natalChart);
  const midBand = (startLon: number, endLon: number) =>
    normalizeDegrees(startLon + ((endLon - startLon + 360) % 360) / 2);

  // Resolve active Vimshottari MD/AD/PD lords on 2027-06-15 so we target the exact running Dasha lords
  const { buildFutureEventScanReport } = await import('./eventScanner.ts');
  const { findActiveSubPeriodOnDate, extractPlanetFromDashaLord, computeSubPratyantardashas } =
    await import('./dashaPredictions.ts');

  const vim = natalChart.phase2.multiDasha.allSystems.find((s) => s.id === 'vimshottari')!;
  const md = findActiveSubPeriodOnDate(vim.mahadashas, '2027-06-15')!;
  const ad = findActiveSubPeriodOnDate(md.children!, '2027-06-15')!;
  const pds = computeSubPratyantardashas(vim, md, ad);
  const pd = findActiveSubPeriodOnDate(pds, '2027-06-15')!;
  const mdPlanet = extractPlanetFromDashaLord(md.lord, md.subLabel)!;
  const adPlanet = extractPlanetFromDashaLord(ad.lord, ad.subLabel)!;
  const pdPlanet = extractPlanetFromDashaLord(pd.lord, pd.subLabel)!;

  const d22Lon = midBand(sp.drekkana22FromLagna.bandStartLon, sp.drekkana22FromLagna.bandEndLon);
  const n88MoonLon = midBand(sp.navamsha88FromMoon.bandStartLon, sp.navamsha88FromMoon.bandEndLon);
  const vainashika = sp.zodiacSpecialPoints!.specialNakshatras.find((s) => s.countFromMoon === 22)!;
  const vainashikaLon = (vainashika.nakshatraIndex + 0.5) * (360 / 27);

  // Build 3 samples within the same short period (2027-06-01, 2027-06-15, 2027-06-29):
  // - Sample 1: MD lord in 22nd Drekkana (Lagna)
  // - Sample 2 (cleanest/peak): neutral positions
  // - Sample 3: AD lord in 88th Navamsha (Moon) & PD lord in Cancer 15° (Sarpa Drekkana) + MD in 22nd Vainashika
  const s1 = {
    ...buildBaselineSample({ [mdPlanet]: d22Lon }),
    dateIso: '2027-06-01',
    monthLabel: '2027-06',
  };
  const s2 = {
    ...buildBaselineSample({}),
    dateIso: '2027-06-15',
    monthLabel: '2027-06',
  };
  const s3Overrides: Partial<Record<PlanetId, number>> = {
    [mdPlanet]: vainashikaLon,
  };
  if (adPlanet !== mdPlanet) s3Overrides[adPlanet] = n88MoonLon;
  if (pdPlanet !== mdPlanet && pdPlanet !== adPlanet) s3Overrides[pdPlanet] = 105.0; // Cancer 15° = Sarpa Drekkana
  const s3 = {
    ...buildBaselineSample(s3Overrides),
    dateIso: '2027-06-29',
    monthLabel: '2027-06',
  };

  // Also build a clean baseline 3-sample report to verify unfavourable transits lower period percentages
  const cleanSamples = [
    { ...buildBaselineSample({}), dateIso: '2027-06-01', monthLabel: '2027-06' },
    { ...buildBaselineSample({}), dateIso: '2027-06-15', monthLabel: '2027-06' },
    { ...buildBaselineSample({}), dateIso: '2027-06-29', monthLabel: '2027-06' },
  ];

  const reportHarsh = buildFutureEventScanReport({
    natalChart,
    startDateIso: '2027-06-01',
    endDateIso: '2027-06-29',
    horizonYears: 1,
    stepDays: 14,
    ayanamsaName: 'Lahiri',
    samples: [s1, s2, s3],
  });
  const reportClean = buildFutureEventScanReport({
    natalChart,
    startDateIso: '2027-06-01',
    endDateIso: '2027-06-29',
    horizonYears: 1,
    stepDays: 14,
    ayanamsaName: 'Lahiri',
    samples: cleanSamples,
  });

  const careerHarsh = reportHarsh.domains.find((d) => d.domainId === 'career')!;
  const careerClean = reportClean.domains.find((d) => d.domainId === 'career')!;

  // Gather all Friction Notes across the period's cards
  const allFrictionText = careerHarsh.peakWindows.map((w) => w.frictionFlags.join(' ')).join(' | ');
  assert.ok(
    allFrictionText.includes('22nd Drekkana'),
    `Expected 22nd Drekkana in Friction Note, got: ${allFrictionText}`,
  );
  assert.ok(
    allFrictionText.includes('22nd'),
    `Expected 22nd Vainashika in Friction Note, got: ${allFrictionText}`,
  );
  if (adPlanet !== mdPlanet) {
    assert.ok(
      allFrictionText.includes('88th Navamsha'),
      `Expected 88th Navamsha in Friction Note, got: ${allFrictionText}`,
    );
  }
  if (pdPlanet !== mdPlanet && pdPlanet !== adPlanet) {
    assert.ok(
      allFrictionText.includes('Sarpa Drekkana'),
      `Expected Sarpa Drekkana in Friction Note, got: ${allFrictionText}`,
    );
  }

  // Verify every card's 4 method percentages match the period average of its covered samples
  for (const win of careerHarsh.peakWindows) {
    const covered = careerHarsh.timelineSamples.filter(
      (pt) => pt.dateIso >= win.startDateIso && pt.dateIso <= win.endDateIso,
    );
    assert.ok(covered.length >= 1);
    const avgOf = (vals: number[]) =>
      Math.max(0, Math.min(100, Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)));

    const kpCard = win.systemVerdicts.find((v) => v.systemId === 'kp')!;
    const jaiminiCard = win.systemVerdicts.find((v) => v.systemId === 'jaimini')!;
    const bphsCard = win.systemVerdicts.find((v) => v.systemId === 'bphs')!;
    const bnnCard = win.systemVerdicts.find((v) => v.systemId === 'bnn')!;

    assert.equal(kpCard.score, avgOf(covered.map((c) => c.kpScore)));
    assert.equal(jaiminiCard.score, avgOf(covered.map((c) => c.jaiminiScore)));
    assert.equal(bphsCard.score, avgOf(covered.map((c) => c.bphsScore)));
    assert.equal(bnnCard.score, avgOf(covered.map((c) => c.bnnScore)));
  }

  // Controlled isolation check: keep Jupiter/Saturn/Rahu/Ketu/Sun in the same sign and move
  // ONLY MD Mars onto its Mrityu Bhaga degree in Gemini (60° + MRITYU_BHAGA_TABLE.Mars[2]) vs 4° away
  const marsGeminiMb = 60 + MRITYU_BHAGA_TABLE.Mars[2];
  const marsGeminiClear = normalizeDegrees(marsGeminiMb - 4);
  const isolatedHarsh = buildFutureEventScanReport({
    natalChart,
    startDateIso: '2027-06-01',
    endDateIso: '2027-06-15',
    horizonYears: 1,
    stepDays: 14,
    ayanamsaName: 'Lahiri',
    samples: [
      { ...buildBaselineSample({ [mdPlanet]: marsGeminiMb }), dateIso: '2027-06-01', monthLabel: '2027-06' },
      { ...buildBaselineSample({ [mdPlanet]: marsGeminiMb }), dateIso: '2027-06-15', monthLabel: '2027-06' },
    ],
  });
  const isolatedClear = buildFutureEventScanReport({
    natalChart,
    startDateIso: '2027-06-01',
    endDateIso: '2027-06-15',
    horizonYears: 1,
    stepDays: 14,
    ayanamsaName: 'Lahiri',
    samples: [
      { ...buildBaselineSample({ [mdPlanet]: marsGeminiClear }), dateIso: '2027-06-01', monthLabel: '2027-06' },
      { ...buildBaselineSample({ [mdPlanet]: marsGeminiClear }), dateIso: '2027-06-15', monthLabel: '2027-06' },
    ],
  });

  const isoHarshCareer = isolatedHarsh.domains.find((d) => d.domainId === 'career')!;
  const isoClearCareer = isolatedClear.domains.find((d) => d.domainId === 'career')!;
  const avgField = (
    samples: typeof careerHarsh.timelineSamples,
    key: 'kpScore' | 'jaiminiScore' | 'bphsScore' | 'bnnScore',
  ) => samples.reduce((acc, s) => acc + s[key], 0) / samples.length;

  assert.ok(
    avgField(isoHarshCareer.timelineSamples, 'kpScore') <
      avgField(isoClearCareer.timelineSamples, 'kpScore'),
    'Expected KP percentage to decrease under unfavourable Dasha-lord transit',
  );
  assert.ok(
    avgField(isoHarshCareer.timelineSamples, 'jaiminiScore') <
      avgField(isoClearCareer.timelineSamples, 'jaiminiScore'),
    'Expected Jaimini percentage to decrease under unfavourable Dasha-lord transit',
  );
  assert.ok(
    avgField(isoHarshCareer.timelineSamples, 'bphsScore') <
      avgField(isoClearCareer.timelineSamples, 'bphsScore'),
    'Expected Parashari percentage to decrease under unfavourable Dasha-lord transit',
  );
  assert.ok(
    avgField(isoHarshCareer.timelineSamples, 'bnnScore') <
      avgField(isoClearCareer.timelineSamples, 'bnnScore'),
    'Expected BNN percentage to decrease under unfavourable Dasha-lord transit',
  );

  // Also ensure careerClean was exercised and overall harsh BPHS is strictly lower
  assert.ok(
    avgField(careerHarsh.timelineSamples, 'bphsScore') <
      avgField(careerClean.timelineSamples, 'bphsScore'),
    'Expected harsh multi-sample Parashari avg < clean baseline avg',
  );
});

test('collectRefinementSeedDates gathers prioritized, deduplicated in-window boundary dates', () => {
  const seeds = collectRefinementSeedDates({
    windowStartIso: '2027-01-01',
    windowEndIso: '2027-06-30',
    stationDates: ['2027-03-14', '2026-12-20'],
    eclipseDates: ['2027-02-06', '2027-03-14'], // duplicate with station
    contactDates: ['2027-05-02', '2027-08-10'],
    dashaBoundaryDates: ['2027-01-19', '2027-04-08', '2027-02-06'],
    maxSeeds: 4,
  });

  assert.deepEqual(seeds, ['2027-01-19', '2027-02-06', '2027-03-14', '2027-05-02']);
});

test('SCANNER_SCORE_CONFIG stays normalized and classifyEventVerdict enforces unified rules', () => {
  const w = SCANNER_SCORE_CONFIG.fallbackWeights;
  const sum = w.parashari + w.jaimini + w.kp + w.transit;
  assert.ok(Math.abs(sum - 1) < 1e-9, `Fallback weights must sum to 1, got ${sum}`);
  assert.ok(SCANNER_SCORE_CONFIG.gateCaps.promise < SCANNER_SCORE_CONFIG.gateCaps.activation);
  assert.ok(SCANNER_SCORE_CONFIG.gateCaps.activation < SCANNER_SCORE_CONFIG.gateCaps.sandhi);
  assert.ok(SCANNER_SCORE_CONFIG.thresholds.peak > SCANNER_SCORE_CONFIG.thresholds.strong);

  const base = {
    systemsAgreeing: 3,
    convergenceScore: 76,
    frictionCount: 0,
    hasSevereDashaTransit: false,
    natalPromisePassed: true,
    activationPassed: true,
    isSandhiOrChidra: false,
    kpStatus: 'Confirmed' as const,
    bphsStatus: 'Supportive' as const,
  };
  assert.equal(classifyEventVerdict(base), 'Peak Convergence');
  assert.equal(
    classifyEventVerdict({ ...base, hasSevereDashaTransit: true }),
    'Conditional / Friction',
  );
  assert.equal(
    classifyEventVerdict({ ...base, bphsStatus: 'Mixed / Friction', frictionCount: 1 }),
    'Conditional / Friction',
  );
  assert.equal(
    classifyEventVerdict({ ...base, isSandhiOrChidra: true }),
    'Conditional / Friction',
  );
  assert.equal(
    classifyEventVerdict({ ...base, convergenceScore: 65, systemsAgreeing: 2 }),
    'Strong Window',
  );
  assert.equal(
    classifyEventVerdict({ ...base, convergenceScore: 48, systemsAgreeing: 1 }),
    'Background / Prep',
  );
});

test('BNN scorer applies 7th opposite, retrograde Vakra prev-sign, degree-sequence, and 12-yr progression', async () => {
  const natalChart = await calculateChart(
    {
      birthDate: indiaBirth.birthDate,
      birthTime: indiaBirth.birthTime,
      latitude: indiaBirth.latitude,
      longitude: indiaBirth.longitude,
      placeName: indiaBirth.placeName,
      manualIanaZone: indiaBirth.manualIanaZone,
      uncertaintyMinutes: 5,
    },
    DEFAULT_CALC_CONFIG,
  );
  const satNatal = natalChart.planets.find((p) => p.id === 'Saturn')!;
  const satSign = satNatal.signIndex;
  const satLon = satNatal.longitude;

  // Case A: Jupiter in same sign, approaching degree (applying) vs well past (separating)
  const applyingSample = buildBaselineSample({
    Jupiter: satSign * 30 + Math.max(0.5, (satLon % 30) - 2),
  });
  const separatingSample = buildBaselineSample({
    Jupiter: satSign * 30 + Math.min(29.5, (satLon % 30) + 8),
  });
  // Case B: Jupiter retrograde in sign AFTER Saturn (Vakra previous-sign hits Saturn)
  const vakraSample = buildBaselineSample();
  const nextSign = (satSign + 1) % 12;
  vakraSample.planets.Jupiter = makePlanetEntry(nextSign * 30 + 5, -0.12);
  // Direct Jupiter in that same nextSign should NOT trigger Vakra prev-sign
  const directNextSample = buildBaselineSample();
  directNextSample.planets.Jupiter = makePlanetEntry(nextSign * 30 + 5, 0.12);
  // Case C: Jupiter in 7th opposite sign from natal Saturn
  const oppSign = (satSign + 6) % 12;
  const oppSample = buildBaselineSample({
    Jupiter: oppSign * 30 + 10,
  });

  const runSingle = (sample: EventScannerTransitSample, birthDateIso?: string) =>
    buildFutureEventScanReport({
      natalChart,
      startDateIso: sample.dateIso,
      endDateIso: sample.dateIso,
      horizonYears: 1,
      stepDays: 14,
      ayanamsaName: 'Lahiri',
      samples: [sample],
      birthDateIso,
    }).domains.find((d) => d.domainId === 'career')!.peakWindows[0]
      .systemVerdicts.find((v) => v.systemId === 'bnn')!;

  const bnnApplying = runSingle(applyingSample, indiaBirth.birthDate);
  const bnnSeparating = runSingle(separatingSample, indiaBirth.birthDate);
  const bnnVakra = runSingle(vakraSample, indiaBirth.birthDate);
  const bnnDirectNext = runSingle(directNextSample, indiaBirth.birthDate);
  const bnnOpp = runSingle(oppSample, indiaBirth.birthDate);

  assert.ok(
    bnnApplying.score >= bnnSeparating.score,
    `Expected applying (${bnnApplying.score}) >= separating (${bnnSeparating.score})`,
  );
  assert.ok(
    bnnSeparating.technicalProof.includes('(separating)'),
    `Expected separating note in proof: ${bnnSeparating.technicalProof}`,
  );
  assert.ok(
    bnnVakra.technicalProof.includes('(Vakra prev-sign)'),
    `Expected Vakra prev-sign in proof: ${bnnVakra.technicalProof}`,
  );
  assert.ok(
    !bnnDirectNext.technicalProof.includes('(Vakra prev-sign)'),
    `Direct Jupiter should not claim Vakra prev-sign: ${bnnDirectNext.technicalProof}`,
  );
  assert.ok(
    bnnOpp.technicalProof.includes('7th Opposite'),
    `Expected 7th Opposite link in proof: ${bnnOpp.technicalProof}`,
  );
});
