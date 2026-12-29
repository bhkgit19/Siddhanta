import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChart,
  calculateChakrasBundle,
  calculatePrashnaMuhurtaBundle,
  calculateSbcSlowMoverTimeline,
} from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { computeAllChakras, getNakshatra28Index, isPlanetStationary } from './chakras.ts';
import { computeLalKitabAnalysis, computeOptionalCrossTradition } from './ancillary.ts';
import {
  buildChakrasReading,
  buildLalKitabReading,
  buildNadiBhriguReading,
  buildSingleChakraReading,
  derivePrimaryIshtaDevata,
} from './phase4Narratives.ts';
import { normalizeDegrees } from './parashari.ts';
import type { BirthInput } from '../shared/types.ts';

function toBirthInput(ref = REFERENCE_CHARTS[0]): BirthInput {
  return {
    birthDate: ref.birthDate,
    birthTime: ref.birthTime,
    latitude: ref.latitude,
    longitude: ref.longitude,
    placeName: ref.placeName,
    uncertaintyMinutes: ref.uncertaintyMinutes,
    manualIanaZone: ref.manualIanaZone,
  };
}

test('Phase 4 Nadi & Bhrigu: BNN trines, Jupiter progression, Bhrigu Bindu midpoint, BSP & D-150 Nadiamsha', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]); // India Independence 1947-08-15 00:00:00 IST
  const result = await calculateChart(birth, DEFAULT_CONFIG);
  const { nadi } = result.phase4;

  // 4 directional trines must account for all 9 natal planets
  assert.equal(nadi.bnnDirectionalTrines.length, 4);
  const totalTrinePlanets = nadi.bnnDirectionalTrines.reduce((sum, t) => sum + t.planets.length, 0);
  assert.equal(totalTrinePlanets, 9, 'All 9 planets must appear across the 4 BNN directional trines');

  // Verify ascending degree order within each directional trine
  const degByPlanet = new Map(result.planets.map((p) => [p.id, p.degreeInSign]));
  for (const trine of nadi.bnnDirectionalTrines) {
    for (let i = 1; i < trine.planets.length; i++) {
      const prevDeg = degByPlanet.get(trine.planets[i - 1].id)!;
      const currDeg = degByPlanet.get(trine.planets[i].id)!;
      assert.ok(
        currDeg >= prevDeg,
        `Planets in ${trine.direction} trine must be sorted in ascending degree order`,
      );
    }
  }

  // Jupiter progression must cover all 12 signs (ages 1..12, 13..24, ...)
  assert.equal(nadi.jupiterProgression.length, 12);
  const natalJupiter = result.planets.find((p) => p.id === 'Jupiter')!;
  assert.equal(nadi.jupiterProgression[0].signIndex, natalJupiter.signIndex);
  assert.equal(nadi.jupiterProgression[1].signIndex, (natalJupiter.signIndex + 1) % 12);

  // Bhrigu Bindu exact Rahu -> Moon zodiacal midpoint check
  const rahu = result.planets.find((p) => p.id === 'Rahu')!;
  const moon = result.planets.find((p) => p.id === 'Moon')!;
  const expectedSpan = normalizeDegrees(moon.longitude - rahu.longitude);
  const expectedBb = normalizeDegrees(rahu.longitude + expectedSpan / 2);
  assert.ok(
    Math.abs(nadi.bhriguBindu.longitude - expectedBb) < 0.01,
    `Bhrigu Bindu ${nadi.bhriguBindu.longitude} must match exact Rahu->Moon midpoint ${expectedBb}`,
  );

  // BSP rules must all be explicitly lineage-labeled
  assert.ok(nadi.bspRules.length >= 6);
  for (const rule of [...nadi.bnnCombinations, ...nadi.bspRules, ...nadi.dhruvaChandraKala.rules]) {
    assert.ok(rule.lineage.length > 5, 'Every Nadi/Bhrigu rule must carry an explicit lineage label');
    assert.ok(rule.citation.length > 5, 'Every Nadi/Bhrigu rule must carry a source citation');
  }

  // D-150 Nadiamsha bounds for Dhruva / Chandra Kala Nadi
  assert.ok(nadi.dhruvaChandraKala.lagnaNadiamshaNumber >= 1 && nadi.dhruvaChandraKala.lagnaNadiamshaNumber <= 150);
  assert.ok(nadi.dhruvaChandraKala.moonNadiamshaNumber >= 1 && nadi.dhruvaChandraKala.moonNadiamshaNumber <= 150);
  assert.ok(nadi.dhruvaChandraKala.sunNadiamshaNumber >= 1 && nadi.dhruvaChandraKala.sunNadiamshaNumber <= 150);
});

test('Phase 4 Chakras: 9x9 Sarvatobhadra (incl. Abhijit) + Sudarshana, Kota, Sanghatta, Kurma & Kalanala', async () => {
  // Verify Abhijit nakshatra window (276°40' to 280°53'20" -> index 21)
  assert.equal(getNakshatra28Index(278.0), 21, '278° sidereal must map to Abhijit (index 21)');
  assert.equal(getNakshatra28Index(270.0), 20, '270° sidereal must map to Uttara Ashadha (index 20)');
  assert.equal(getNakshatra28Index(285.0), 22, '285° sidereal must map to Shravana (index 22)');

  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const bundle = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN');

  // 9x9 SBC grid structure (9 rows x 9 cols = 81 cells)
  assert.equal(bundle.sarvatobhadra.grid.length, 9);
  for (const row of bundle.sarvatobhadra.grid) {
    assert.equal(row.length, 9);
  }
  const flatCells = bundle.sarvatobhadra.grid.flat();
  const nakCells = flatCells.filter((c) => c.kind === 'nakshatra');
  assert.equal(nakCells.length, 28, 'SBC perimeter must hold all 28 nakshatras including Abhijit');
  assert.ok(nakCells.some((c) => c.nakshatraIndex28 === 21), 'Abhijit cell must be present in SBC perimeter');

  // All 9 transit planets must be placed on perimeter nakshatra cells
  const placedTransits = nakCells.reduce((s, c) => s + c.transitingPlanets.length, 0);
  assert.equal(placedTransits, 9, 'All 9 transit planets must occupy SBC perimeter nakshatras');

  // 5 target Vedha rows (Janma Nakshatra, Rashi, Tithi Group, Weekday, Name Sound)
  assert.equal(bundle.sarvatobhadra.targetVedhaSummary.length, 5);

  // Sudarshana 12 aligned houses
  assert.equal(bundle.sudarshana.houses.length, 12);
  assert.ok(bundle.sudarshana.currentAgeHouse >= 1 && bundle.sudarshana.currentAgeHouse <= 12);

  // Kota Chakra: 4 fortress zones covering all 28 nakshatras
  assert.equal(bundle.kota.zones.length, 4);
  const totalKotaNaks = bundle.kota.zones.reduce((s, z) => s + z.nakshatras.length, 0);
  assert.equal(totalKotaNaks, 28, 'Kota Chakra zones must partition all 28 nakshatras');

  // Sanghatta Chakra: 6 classical sensitive offsets
  assert.equal(bundle.sanghatta.sensitivePoints.length, 6);
  assert.deepEqual(
    bundle.sanghatta.sensitivePoints.map((p) => p.offset),
    [1, 4, 10, 16, 18, 23],
  );

  // Kurma Chakra: 9 directional regions covering 27 nakshatras
  assert.equal(bundle.kurma.regions.length, 9);
  const totalKurmaNaks = bundle.kurma.regions.reduce((s, r) => s + r.nakshatras.length, 0);
  assert.equal(totalKurmaNaks, 27);

  // Kalanala Chakra: 7 solar spokes covering 28 nakshatras
  assert.equal(bundle.kalanala.spokes.length, 7);
  const totalKalanalaNaks = bundle.kalanala.spokes.reduce((s, sp) => s + sp.nakshatras.length, 0);
  assert.equal(totalKalanalaNaks, 28);
});

test('Phase 4 Ancillary: Prashna, Ashtamangala, Muhurta, Lal Kitab, Pancha Pakshi, Swara & Optional Systems', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const natal = await calculateChart(birth, DEFAULT_CONFIG);

  // Lal Kitab: 12 Kalapurusha houses preserving all 9 planets across Varshaphal shifts
  const lkAge35 = computeLalKitabAnalysis(natal.planets, 35);
  assert.equal(lkAge35.natalHouses.length, 12);
  const natalCount = lkAge35.natalHouses.reduce((s, h) => s + h.natalPlanets.length, 0);
  const varshaCount = lkAge35.natalHouses.reduce((s, h) => s + h.varshaShiftedPlanets.length, 0);
  assert.equal(natalCount, 9, 'Lal Kitab natal houses must preserve all 9 planets');
  assert.equal(varshaCount, 9, 'Lal Kitab Varshaphal house shifts must preserve all 9 planets');
  assert.equal(lkAge35.cycleYear, ((35 - 1) % 12) + 1);
  assert.ok(lkAge35.karmicDebts.length >= 4);

  // Prashna + Ashtamangala + Muhurta + Pancha Pakshi + Swara live bundle
  const pmBundle = await calculatePrashnaMuhurtaBundle({
    birth,
    config: DEFAULT_CONFIG,
    queryDate: '2026-08-15',
    queryTime: '10:30:00',
    activity: 'business',
    arudhaSeedNumber: 25,
    ashtamangalaNumbers: [3, 5, 7],
  });

  // Ashtamangala 3-cowrie Sankhya must equal 357 for [3,5,7]
  assert.equal(pmBundle.prashna.ashtamangala.sankhya, 357);
  assert.equal(pmBundle.prashna.ashtamangala.pastDigit, 3);
  assert.equal(pmBundle.prashna.ashtamangala.presentDigit, 5);
  assert.equal(pmBundle.prashna.ashtamangala.futureDigit, 7);

  // Muhurta must evaluate all 6 Panchanga/Lagna Shuddhi checks
  assert.equal(pmBundle.muhurta.checks.length, 6);
  assert.equal(pmBundle.muhurta.maxScore, 6);
  assert.ok(pmBundle.muhurta.score >= 0 && pmBundle.muhurta.score <= 6);

  // Pancha Pakshi: 5 Day Yamas + 5 Night Yamas with all 5 bird states
  assert.equal(pmBundle.panchaPakshi.dayYamas.length, 5);
  assert.equal(pmBundle.panchaPakshi.nightYamas.length, 5);
  const dayActivities = new Set(pmBundle.panchaPakshi.dayYamas.map((y) => y.activity));
  assert.equal(dayActivities.size, 5, 'Day Yamas must cover all 5 Pancha Pakshi states');

  // Swara & Nimitta
  assert.ok(pmBundle.swaraNimitta.nimittaChecklist.length >= 4);
  assert.ok(
    pmBundle.swaraNimitta.currentEstimatedSwara.includes('Ida') ||
      pmBundle.swaraNimitta.currentEstimatedSwara.includes('Pingala'),
  );

  // Optional Cross-Tradition: Numerology (1947-08-15 -> day 15 => Mulank 6; 1+9+4+7+0+8+1+5=35 => Bhagyank 8)
  const opt = natal.phase4.optionalSystems;
  assert.equal(opt.numerology.mulankBirthNumber, 6, 'Day 15 reduces to Mulank 6');
  assert.equal(opt.numerology.bhagyankDestinyNumber, 8, '1947-08-15 sums to 35 -> Bhagyank 8');

  // Western Traditional Profections: tropical Sun on Aug 15 must be Leo
  assert.equal(opt.western.tropicalSunSign, 'Leo', 'August 15 tropical Sun must be in Leo');
  assert.ok(opt.western.profectionHouse >= 1 && opt.western.profectionHouse <= 12);

  // BaZi Four Pillars: 8 characters (4 Stems + 4 Branches) summing to 8 element counts
  const elementTotal = Object.values(opt.bazi.elementCounts).reduce((a, b) => a + b, 0);
  assert.equal(elementTotal, 8, 'BaZi Four Pillars (4 Stems + 4 Branches) must total 8 elements');
  assert.equal(opt.bazi.yearPillar.animal, 'Pig', '1947 after Lichun is the Year of the Fire Pig (Ding-Hai)');

  // Verify Chaldean name recompute changes Chaldean number cleanly
  const optName = computeOptionalCrossTradition({
    birthDate: birth.birthDate,
    localHour: 0,
    displayName: 'Bharat',
    tropicalSunLon: 141.5,
    tropicalAscLon: 75.0,
    julianDayUt: natal.julianDayUt,
    currentYear: 2026,
  });
  assert.ok(optName.numerology.chaldeanNameNumber > 0);
  assert.ok(optName.numerology.chaldeanReduced >= 1 && optName.numerology.chaldeanReduced <= 9);
});

test('Phase 4 Interpretive Readings: Nadi, Chakras & Lal Kitab narratives, timelines, Deity/Mantras & ethical remedies', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const natal = await calculateChart(birth, DEFAULT_CONFIG);
  const chakrasBundle = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN');
  const lkAge80 = computeLalKitabAnalysis(natal.planets, 80);

  // Classical Ishta Devata derivation from 12th from Karakamsha
  const ishta = derivePrimaryIshtaDevata(natal.phase3.jaimini);
  assert.equal(ishta.role, 'Primary Ishta Devata');
  assert.ok(ishta.mantraDevanagari.includes('ॐ'), 'Ishta mantra must include authentic Devanagari Om');
  assert.ok(ishta.mantraTransliteration.includes('Om'), 'Ishta mantra must include readable transliteration');
  assert.ok(ishta.derivationRule.includes('Karakamsha'), 'Ishta derivation must cite Karakamsha');

  // Nadi & Bhrigu descriptive reading
  const nadiRead = buildNadiBhriguReading({
    nadi: natal.phase4.nadi,
    planets: natal.planets,
    ascendant: natal.ascendant,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    selectedAge: 80,
    nativeName: 'India Independence',
  });
  assert.ok(nadiRead.executiveOverview.length >= 3);
  assert.equal(nadiRead.domainPredictions.length, 6);
  assert.ok(nadiRead.timeline.length >= 6, 'Nadi timeline must cover 6 upcoming progression ages + BSP triggers');
  assert.equal(nadiRead.deityAndMantras.length, 3);
  assert.ok(nadiRead.remedies.every((r) => r.costTier === 'Free' || r.costTier === 'Low Cost'));

  // Chakras descriptive reading
  const chakrasRead = buildChakrasReading({
    bundle: chakrasBundle,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.ok(chakrasRead.executiveOverview.length >= 3);
  assert.equal(chakrasRead.domainPredictions.length, 6);
  assert.equal(chakrasRead.timeline.length, 6, 'Sudarshana timeline must cover 6 rolling annual houses');
  assert.equal(chakrasRead.deityAndMantras.length, 3);
  assert.ok(chakrasRead.deityAndMantras.some((d) => d.derivationRule.includes('Kota Swami')));

  // Lal Kitab descriptive reading
  const lkRead = buildLalKitabReading({
    lalKitab: lkAge80,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.ok(lkRead.executiveOverview.length >= 3);
  assert.equal(lkRead.domainPredictions.length, 5);
  assert.equal(lkRead.timeline.length, 6, 'Lal Kitab timeline must cover 6 consecutive Varshaphal years');
  assert.equal(lkRead.deityAndMantras.length, 3);
  assert.ok(lkRead.remedies.some((r) => r.category === 'Traditional Upaya'));
});

test('Chakras Batch 1: English-only SBC grid, True-Node direct ray, waning Moon nature, and birthday-aware Sudarshana age', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]); // 1947-08-15
  const natal = await calculateChart(birth, DEFAULT_CONFIG);
  const transitPlanets = [
    { id: 'Sun' as const, longitude: 120, speedLon: 1 },
    { id: 'Moon' as const, longitude: 15, speedLon: 13 }, // Waning Moon (Moon - Sun = 255 deg >= 180)
    { id: 'Mars' as const, longitude: 20, speedLon: 0.5 },
    { id: 'Mercury' as const, longitude: 122, speedLon: 1 }, // Conjunct Sun (2 deg) -> afflicted
    { id: 'Jupiter' as const, longitude: 95, speedLon: 0.1 },
    { id: 'Venus' as const, longitude: 160, speedLon: 1.2 },
    { id: 'Saturn' as const, longitude: 340, speedLon: 0.05 },
    { id: 'Rahu' as const, longitude: 330, speedLon: 0.03 }, // Direct True Node!
    { id: 'Ketu' as const, longitude: 150, speedLon: 0.03 },
  ];

  const meanRes = computeAllChakras({
    natalAscendant: natal.ascendant,
    natalPlanets: natal.planets,
    natalVedicWeekday: 5, // Friday (1947-08-15)
    birthYear: 1947,
    birthDate: '1947-08-15',
    nodeMode: 'mean',
    transitDate: '2026-08-14', // One day BEFORE 79th birthday -> 78 completed -> running age 79
    transitTime: '12:00:00',
    timezoneLabel: 'IST',
    ayanamsaName: 'Lahiri',
    nameSound: 'IN',
    transitPlanets,
  });

  const trueRes = computeAllChakras({
    natalAscendant: natal.ascendant,
    natalPlanets: natal.planets,
    natalVedicWeekday: 5, // Friday (1947-08-15)
    birthYear: 1947,
    birthDate: '1947-08-15',
    nodeMode: 'true',
    transitDate: '2026-08-16', // One day AFTER 79th birthday -> 79 completed -> running age 80
    transitTime: '12:00:00',
    timezoneLabel: 'IST',
    ayanamsaName: 'Lahiri',
    nameSound: 'IN',
    transitPlanets,
  });

  // 1. Zero Devanagari anywhere in SBC labels/subLabels
  const devanagariRe = /[\u0900-\u097F]/;
  for (const cell of trueRes.sarvatobhadra.grid.flat()) {
    assert.ok(!devanagariRe.test(cell.label), `Unexpected Devanagari in cell label: ${cell.label}`);
    assert.ok(!devanagariRe.test(cell.subLabel ?? ''), `Unexpected Devanagari in cell subLabel: ${cell.subLabel}`);
  }

  // 2. Mean-node Rahu always casts Right (Retrograde); direct True-Node Rahu casts Left (Direct)
  const meanRahuRays = new Set(
    meanRes.sarvatobhadra.grid.flat().flatMap((c) => c.vedhaFrom.filter((v) => v.planet === 'Rahu').map((v) => v.ray)),
  );
  const trueRahuRays = new Set(
    trueRes.sarvatobhadra.grid.flat().flatMap((c) => c.vedhaFrom.filter((v) => v.planet === 'Rahu').map((v) => v.ray)),
  );
  assert.ok(meanRahuRays.has('Right (Retrograde)'));
  assert.ok(!meanRahuRays.has('Left (Direct)'));
  assert.ok(trueRahuRays.has('Left (Direct)'));
  assert.ok(!trueRahuRays.has('Right (Retrograde)'));

  // 3. Waning Moon & Sun-afflicted Mercury both classified Papa (Malefic)
  const moonNatures = new Set(
    trueRes.sarvatobhadra.grid.flat().flatMap((c) => c.vedhaFrom.filter((v) => v.planet === 'Moon').map((v) => v.nature)),
  );
  const merNatures = new Set(
    trueRes.sarvatobhadra.grid.flat().flatMap((c) => c.vedhaFrom.filter((v) => v.planet === 'Mercury').map((v) => v.nature)),
  );
  assert.deepEqual([...moonNatures], ['Papa (Malefic)']);
  assert.deepEqual([...merNatures], ['Papa (Malefic)']);

  // 4. Birthday-aware Sudarshana running age
  assert.equal(meanRes.sudarshana.currentAge, 79, 'Before Aug 15 birthday in 2026 -> running year 79');
  assert.equal(trueRes.sudarshana.currentAge, 80, 'After Aug 15 birthday in 2026 -> running year 80');
});

test('Chakras strict scoping: SBC reading shows only Sarvatobhadra; other chakras own their own predictions & timeline', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const natal = await calculateChart(birth, DEFAULT_CONFIG);
  const bundle = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN');

  const stringifyReading = (r: ReturnType<typeof buildSingleChakraReading>) =>
    [
      r.systemTitle,
      r.subtitle,
      r.headline,
      ...r.executiveOverview,
      ...r.supportingFactors,
      ...r.watchOutFactors,
      ...r.domainPredictions.map((d) => `${d.domain} ${d.ruleBasis} ${d.interpretation}`),
      ...r.deityAndMantras.map((d) => d.derivationRule),
      ...r.remedies.map((rem) => `${rem.title} ${rem.action} ${rem.targetBasis}`),
    ].join(' ');

  const sbcRead = buildSingleChakraReading({
    chakra: 'sbc',
    bundle,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.equal(sbcRead.domainPredictions.length, 5, 'SBC must have exactly 5 pillar predictions');
  assert.equal(sbcRead.timeline.length, 0, 'SBC must not show Sudarshana 6-year timeline');
  const sbcText = stringifyReading(sbcRead);
  for (const forbidden of ['Sudarshana', 'Kota', 'Sanghatta', 'Kurma', 'Kalanala']) {
    assert.ok(!sbcText.includes(forbidden), `SBC reading must not leak "${forbidden}"`);
  }

  const sudRead = buildSingleChakraReading({
    chakra: 'sudarshana',
    bundle,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.equal(sudRead.timeline.length, 6, 'Sudarshana owns the 6-year rolling timeline');
  const sudText = stringifyReading(sudRead);
  for (const forbidden of ['Sarvatobhadra', 'Kota', 'Sanghatta', 'Kurma', 'Kalanala']) {
    assert.ok(!sudText.includes(forbidden), `Sudarshana reading must not leak "${forbidden}"`);
  }

  const kotaRead = buildSingleChakraReading({
    chakra: 'kota',
    bundle,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.equal(kotaRead.domainPredictions.length, 4);
  assert.equal(kotaRead.timeline.length, 0);

  const sangRead = buildSingleChakraReading({
    chakra: 'sanghatta',
    bundle,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.equal(sangRead.domainPredictions.length, 6);
  assert.equal(sangRead.timeline.length, 0);

  const kurmaRead = buildSingleChakraReading({
    chakra: 'kurma',
    bundle,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.equal(kurmaRead.domainPredictions.length, 9);
  assert.equal(kurmaRead.timeline.length, 0);

  const kalaRead = buildSingleChakraReading({
    chakra: 'kalanala',
    bundle,
    natalPlanets: natal.planets,
    jaimini: natal.phase3.jaimini,
    birthYear: 1947,
    nativeName: 'India Independence',
  });
  assert.equal(kalaRead.domainPredictions.length, 7);
  assert.equal(kalaRead.timeline.length, 0);
});

test('SBC 5-pillar rules: Stambhana stationary, Vedha Bhanga net balance, climate/trigger, and 3-of-5 convergence', async () => {
  assert.equal(isPlanetStationary('Saturn', 0.008), true);
  assert.equal(isPlanetStationary('Saturn', 0.08), false);
  assert.equal(isPlanetStationary('Jupiter', 0.015), true);
  assert.equal(isPlanetStationary('Sun', 0.0), false);
  assert.equal(isPlanetStationary('Moon', 0.0), false);

  const birth = toBirthInput(REFERENCE_CHARTS[0]); // 1947-08-15
  const natal = await calculateChart(birth, DEFAULT_CONFIG);
  const res = computeAllChakras({
    natalAscendant: natal.ascendant,
    natalPlanets: natal.planets,
    natalVedicWeekday: 5,
    birthYear: 1947,
    birthDate: '1947-08-15',
    nodeMode: 'true',
    transitDate: '2026-08-15',
    transitTime: '12:00:00',
    timezoneLabel: 'IST',
    ayanamsaName: 'Lahiri',
    nameSound: 'IN',
    transitPlanets: [
      { id: 'Sun', longitude: 120, speedLon: 1 },
      { id: 'Moon', longitude: 15, speedLon: 13 },
      { id: 'Mars', longitude: 20, speedLon: 0.02 }, // Stationary Mars
      { id: 'Mercury', longitude: 150, speedLon: 1 },
      { id: 'Jupiter', longitude: 95, speedLon: 0.01 }, // Stationary Jupiter
      { id: 'Venus', longitude: 160, speedLon: 1.2 },
      { id: 'Saturn', longitude: 340, speedLon: 0.005 }, // Stationary Saturn
      { id: 'Rahu', longitude: 330, speedLon: 0.03 },
      { id: 'Ketu', longitude: 150, speedLon: 0.03 },
    ],
  });

  const sbc = res.sarvatobhadra;
  assert.ok(sbc.stationaryPlanets?.includes('Saturn'));
  assert.ok(sbc.stationaryPlanets?.includes('Jupiter'));
  assert.ok(sbc.stationaryPlanets?.includes('Mars'));
  assert.ok(!sbc.stationaryPlanets?.includes('Sun'));
  assert.ok(!sbc.stationaryPlanets?.includes('Moon'));

  for (const row of sbc.targetVedhaSummary) {
    assert.equal(row.netBalance, row.beneficVedha.length - row.maleficVedha.length);
    assert.equal(row.vedhaBhanga, row.beneficVedha.length > 0 && row.maleficVedha.length > 0);
    if (row.vedhaBhanga) {
      assert.ok(row.vedhaBhangaNote?.includes('Vedha Bhanga'));
    }
    assert.ok(Array.isArray(row.climatePlanets));
    assert.ok(Array.isArray(row.triggerPlanets));
  }

  assert.ok(sbc.convergence);
  const conv = sbc.convergence;
  assert.equal(conv.beneficCount + conv.maleficCount + conv.mixedCount + conv.clearCount, 5);
  assert.equal(conv.rule3of5Triggered, conv.beneficCount >= 3 || conv.maleficCount >= 3);
});

test('SBC Batch 1: direct occupation updates pillar status & convergence, Swara/Akshara reports SH/vowel nuance', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const natal = await calculateChart(birth, DEFAULT_CONFIG);
  const moonLon = natal.planets.find((p) => p.id === 'Moon')!.longitude;

  // Put Saturn directly on Janma Nakshatra (moonLon) with no retrograde noise
  const res = computeAllChakras({
    natalAscendant: natal.ascendant,
    natalPlanets: natal.planets,
    natalVedicWeekday: 5,
    birthYear: 1947,
    birthDate: '1947-08-15',
    nodeMode: 'true',
    transitDate: '2026-08-15',
    transitTime: '12:00:00',
    timezoneLabel: 'IST',
    ayanamsaName: 'Lahiri',
    nameSound: 'SHR',
    transitPlanets: [
      { id: 'Sun', longitude: 120, speedLon: 1 },
      { id: 'Moon', longitude: 15, speedLon: 13 },
      { id: 'Mars', longitude: 20, speedLon: 0.6 },
      { id: 'Mercury', longitude: 150, speedLon: 1 },
      { id: 'Jupiter', longitude: 220, speedLon: 0.1 },
      { id: 'Venus', longitude: 160, speedLon: 1.2 },
      { id: 'Saturn', longitude: moonLon, speedLon: 0.04 }, // Directly occupies Janma Nakshatra
      { id: 'Rahu', longitude: 330, speedLon: -0.05 },
      { id: 'Ketu', longitude: 150, speedLon: -0.05 },
    ],
  });

  const janmaRow = res.sarvatobhadra.targetVedhaSummary.find((r) => r.target === 'Janma Nakshatra')!;
  assert.ok(janmaRow.directOccupants?.includes('Saturn'), 'Saturn must be listed in directOccupants');
  assert.ok(!janmaRow.directOccupants?.includes('Jupiter'), 'Jupiter must not occupy Janma Nakshatra in this test');
  assert.notEqual(janmaRow.status, 'Clear', 'Directly occupied Janma Nakshatra must never stay Clear');
  if (janmaRow.beneficVedha.length === 0) {
    assert.equal(janmaRow.status, 'Afflicted (Papa)');
  }

  // Also test mixed direct occupation (Saturn + Jupiter both on Janma Nakshatra)
  const mixedRes = computeAllChakras({
    natalAscendant: natal.ascendant,
    natalPlanets: natal.planets,
    natalVedicWeekday: 5,
    birthYear: 1947,
    birthDate: '1947-08-15',
    nodeMode: 'true',
    transitDate: '2026-08-15',
    transitTime: '12:00:00',
    timezoneLabel: 'IST',
    ayanamsaName: 'Lahiri',
    nameSound: 'RA',
    transitPlanets: [
      { id: 'Sun', longitude: 120, speedLon: 1 },
      { id: 'Moon', longitude: 15, speedLon: 13 },
      { id: 'Mars', longitude: 20, speedLon: 0.6 },
      { id: 'Mercury', longitude: 150, speedLon: 1 },
      { id: 'Jupiter', longitude: moonLon, speedLon: 0.1 }, // Directly occupies alongside Saturn
      { id: 'Venus', longitude: 160, speedLon: 1.2 },
      { id: 'Saturn', longitude: moonLon, speedLon: 0.04 },
      { id: 'Rahu', longitude: 330, speedLon: -0.05 },
      { id: 'Ketu', longitude: 150, speedLon: -0.05 },
    ],
  });
  const mixedJanma = mixedRes.sarvatobhadra.targetVedhaSummary.find((r) => r.target === 'Janma Nakshatra')!;
  assert.equal(mixedJanma.status, 'Mixed Vedha', 'Saturn + Jupiter direct occupation must yield Mixed Vedha');
  assert.match(mixedRes.sarvatobhadra.deepAnalysis!.swaraAnalysis.interpretation, /embedded first vowel/i);

  const conv = res.sarvatobhadra.convergence!;
  assert.equal(conv.beneficCount + conv.maleficCount + conv.mixedCount + conv.clearCount, 5);
  assert.equal(
    conv.beneficCount,
    res.sarvatobhadra.targetVedhaSummary.filter((t) => t.status === 'Protected (Shubha)').length,
  );
  assert.equal(
    conv.maleficCount,
    res.sarvatobhadra.targetVedhaSummary.filter((t) => t.status === 'Afflicted (Papa)').length,
  );

  const sw = res.sarvatobhadra.deepAnalysis!.swaraAnalysis;
  assert.match(sw.interpretation, /approximate Latin mapping/i);
  assert.match(sw.interpretation, /No vowel appeared/i);
});

test('SBC Batch 3: 3-Ray lineage projects all 3 directions and 180-day slow-mover timeline returns valid segments', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const res2 = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN', '2-ray');
  const res3 = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN', '3-ray');

  assert.equal(res2.sarvatobhadra.rayMode, '2-ray');
  assert.equal(res3.sarvatobhadra.rayMode, '3-ray');

  const countRays = (b: typeof res2) =>
    b.sarvatobhadra.grid.flat().reduce((acc, cell) => acc + cell.vedhaFrom.length, 0);
  assert.ok(countRays(res3) > countRays(res2), '3-ray mode must project strictly more Vedha rays than 2-ray mode');

  // Sun (always direct) should cast BOTH Left and Right in 3-ray mode
  const sunRays3 = new Set(
    res3.sarvatobhadra.grid.flat().flatMap((c) => c.vedhaFrom.filter((v) => v.planet === 'Sun').map((v) => v.ray)),
  );
  assert.ok(sunRays3.has('Front (Straight)'));
  assert.ok(sunRays3.has('Left (Direct)'));
  assert.ok(sunRays3.has('Right (Retrograde)'));

  assert.match(res3.sarvatobhadra.deepAnalysis!.planetMotions[0].activeRaysLabel, /Full 3-Ray/);

  const timeline = await calculateSbcSlowMoverTimeline({
    birth,
    config: DEFAULT_CONFIG,
    anchorDate: '2026-08-15',
    nameSound: 'IN',
    sbcRayMode: '3-ray',
    lookbackDays: 90,
    forwardDays: 180,
  });

  assert.equal(timeline.rayMode, '3-ray');
  assert.equal(timeline.anchorDate, '2026-08-15');
  for (const planet of ['Jupiter', 'Saturn', 'Rahu', 'Ketu'] as const) {
    const segs = timeline.segments.filter((s) => s.planet === planet);
    assert.ok(segs.length >= 1, `Expected at least 1 segment for ${planet}`);
    assert.equal(segs.filter((s) => s.isCurrent).length, 1, `Expected exactly 1 active segment for ${planet}`);
    for (const s of segs) {
      assert.ok(s.startDate <= s.endDate, `Segment startDate must be <= endDate for ${planet}`);
      assert.ok(s.days >= 1);
    }
  }
});

test('SBC Batch 2: Rashi Lord star, transit dignity/combustion/Gandanta, Latta kick, and delivery phrasing', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]); // 1947-08-15
  const natal = await calculateChart(birth, DEFAULT_CONFIG);
  const res = computeAllChakras({
    natalAscendant: natal.ascendant,
    natalPlanets: natal.planets,
    natalVedicWeekday: 5,
    birthYear: 1947,
    birthDate: '1947-08-15',
    nodeMode: 'true',
    transitDate: '2026-08-15',
    transitTime: '12:00:00',
    timezoneLabel: 'IST',
    ayanamsaName: 'Lahiri',
    nameSound: 'IN',
    transitPlanets: [
      { id: 'Sun', longitude: 121, speedLon: 1 }, // Ashlesha–Magha Gandanta + Leo Own sign
      { id: 'Moon', longitude: 15, speedLon: 13 },
      { id: 'Mars', longitude: 20, speedLon: 0.6 },
      { id: 'Mercury', longitude: 125, speedLon: 1 }, // Combust Mercury (4° from Sun)
      { id: 'Jupiter', longitude: 95, speedLon: 0.1 }, // Exalted Jupiter in Cancer
      { id: 'Venus', longitude: 160, speedLon: 1.2 },
      { id: 'Saturn', longitude: 340, speedLon: -0.02 }, // Retrograde Saturn
      { id: 'Rahu', longitude: 330, speedLon: -0.05 },
      { id: 'Ketu', longitude: 150, speedLon: -0.05 },
    ],
  });

  const deep = res.sarvatobhadra.deepAnalysis!;
  assert.equal(deep.sensitiveStars.length, 11, 'Expected 11 sensitive stars including Rashi Lord Star');
  assert.ok(deep.sensitiveStars.some((s) => s.id === 'rashi_lord'), 'Rashi Lord Star must be present');

  const sunMotion = deep.planetMotions.find((m) => m.planet === 'Sun')!;
  const merMotion = deep.planetMotions.find((m) => m.planet === 'Mercury')!;
  const jupMotion = deep.planetMotions.find((m) => m.planet === 'Jupiter')!;
  assert.match(sunMotion.natureReason, /Own sign/);
  assert.match(sunMotion.natureReason, /Gandanta/);
  assert.match(merMotion.natureReason, /Combust/);
  assert.match(jupMotion.natureReason, /Exalted/);
  assert.ok(deep.sensitiveStars.some((s) => /Delivery:|Gandanta|Latta/.test(s.prediction)));
});

test('SBC Batch A: hybrid-3-ray mode, Trishula & Kota confirmations, and friendship modifier', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const res2 = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN', '2-ray');
  const resHybrid = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN', 'hybrid-3-ray');
  const res3 = await calculateChakrasBundle(birth, DEFAULT_CONFIG, '2026-08-15', '12:00:00', 'IN', '3-ray');

  const countRays = (b: typeof res2) =>
    b.sarvatobhadra.grid.flat().reduce((acc, c) => acc + c.vedhaFrom.length, 0);
  assert.equal(resHybrid.sarvatobhadra.rayMode, 'hybrid-3-ray');
  assert.ok(countRays(resHybrid) > countRays(res2), 'Hybrid 3-ray should project more rays than 2-ray');
  assert.ok(countRays(res3) >= countRays(resHybrid), 'Full 3-ray should project >= rays than Hybrid 3-ray');

  const deep = resHybrid.sarvatobhadra.deepAnalysis!;
  assert.ok(deep.trishulaConfirmation, 'trishulaConfirmation must be present');
  assert.equal(deep.trishulaConfirmation!.cautionStars.length, 4);
  assert.ok(deep.kotaConfirmation, 'kotaConfirmation must be attached from Kota Chakra');
  assert.ok(Array.isArray(deep.multiLattaAlerts));
});

test('SBC Batch B: Corner Pada long-diagonal Vedha and Navamsha Pada-to-Pada mirror Vedha', async () => {
  const birth = toBirthInput(REFERENCE_CHARTS[0]);
  const natal = await calculateChart(birth, DEFAULT_CONFIG);
  // Put Sun at 27.5° (Krittika Pada 1 -> corner-adjacent to [0][8] 'A', opposite Shravana P4)
  const res = computeAllChakras({
    natalAscendant: natal.ascendant,
    natalPlanets: natal.planets,
    natalVedicWeekday: 5,
    birthYear: 1947,
    birthDate: '1947-08-15',
    nodeMode: 'true',
    transitDate: '2026-08-15',
    transitTime: '12:00:00',
    timezoneLabel: 'IST',
    ayanamsaName: 'Lahiri',
    nameSound: 'IN',
    transitPlanets: [
      { id: 'Sun', longitude: 27.5, speedLon: 1 }, // Krittika P1 (26°40' - 30°00')
      { id: 'Moon', longitude: 121.0, speedLon: 13 }, // Magha P1 (120°00' - 123°20')
      { id: 'Mars', longitude: 215, speedLon: 0.6 },
      { id: 'Mercury', longitude: 150, speedLon: 1 },
      { id: 'Jupiter', longitude: 95, speedLon: 0.1 },
      { id: 'Venus', longitude: 160, speedLon: 1.2 },
      { id: 'Saturn', longitude: 340, speedLon: -0.02 },
      { id: 'Rahu', longitude: 330, speedLon: -0.05 },
      { id: 'Ketu', longitude: 150, speedLon: -0.05 },
    ],
  });

  const deep = res.sarvatobhadra.deepAnalysis!;
  assert.ok(deep.cornerPadaVedhas && deep.cornerPadaVedhas.length >= 2, 'Expected Krittika P1 & Magha P1 corner diagonals');
  const sunCorner = deep.cornerPadaVedhas!.find((c) => c.planet === 'Sun')!;
  assert.equal(sunCorner.nakshatraName, 'Krittika');
  assert.equal(sunCorner.pada, 1);
  assert.equal(sunCorner.cornerVowel, 'A');
  assert.equal(sunCorner.oppositeCornerVowel, 'I');
  assert.equal(sunCorner.hitsCenterPurna, true);

  assert.ok(Array.isArray(deep.navamshaPadaVedhas));
  assert.ok(deep.navamshaPadaVedhas!.length >= 1, 'Expected at least 1 Navamsha Pada-to-Pada mirror Vedha');
});

