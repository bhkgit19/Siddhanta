import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateDashaPeriodPrediction } from './ephemeris.ts';
import {
  computeSubPratyantardashas,
  computeSubSukshmadashas,
  extractPlanetFromDashaLord,
  extractSignIndexFromDashaLord,
  findActiveSubPeriodOnDate,
  formatDashaDuration,
} from './dashaPredictions.ts';
import type { BirthInput, CalculationConfig } from '../shared/types.ts';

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

const INDIA_1947: BirthInput = {
  birthDate: '1947-08-15',
  birthTime: '00:00:00',
  latitude: 28.6139,
  longitude: 77.209,
  placeName: 'New Delhi, India',
  manualIanaZone: 'Asia/Kolkata',
  uncertaintyMinutes: 2,
};

test('extractPlanetFromDashaLord & extractSignIndexFromDashaLord handle all 13 system labels', () => {
  assert.equal(extractPlanetFromDashaLord('Jupiter'), 'Jupiter');
  assert.equal(extractPlanetFromDashaLord('Mangala (Moon)'), 'Moon');
  assert.equal(extractPlanetFromDashaLord('Sankata', 'Rahu'), 'Rahu');
  assert.equal(extractSignIndexFromDashaLord('Taurus'), 1);
  assert.equal(extractSignIndexFromDashaLord('Scorpio'), 7);
  assert.equal(extractSignIndexFromDashaLord('Pisces'), 11);
});

test('computeSubPratyantardashas produces exact contiguous PDs for Yogini, Chara & Ashtottari', async () => {
  const chart = await calculateChart(INDIA_1947, DEFAULT_CALC_CONFIG);
  const systemsToTest = ['yogini', 'chara', 'ashtottari'] as const;

  for (const sysId of systemsToTest) {
    const sys = chart.phase2.multiDasha.allSystems.find((s) => s.id === sysId);
    assert.ok(sys, `Expected system ${sysId}`);
    const maha = sys.mahadashas[1];
    assert.ok(maha && maha.children && maha.children.length > 0);
    const antar = maha.children[0];
    const pds = computeSubPratyantardashas(sys, maha, antar);
    assert.ok(pds.length >= 6, `Expected multiple PDs for ${sysId}`);
    assert.equal(pds[0].startDateIso, antar.startDateIso);
    assert.equal(pds[pds.length - 1].endDateIso, antar.endDateIso);
    assert.equal(pds[0].lord, antar.lord, `First PD of ${sysId} should start with Antardasha lord`);
  }
});

test('Vimshottari MD -> AD -> PD prediction combines KP, Naadi Transits, Jaimini & Deity remedies', async () => {
  const result = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Jupiter',
    pdLord: 'Saturn',
    startDateIso: '2026-01-01',
    endDateIso: '2026-06-30',
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
  });

  assert.equal(result.dashaSystemId, 'vimshottari');
  assert.equal(result.level, 'pratyantar');
  assert.equal(result.applicabilityStatus, 'Universal');
  assert.equal(result.kpStellarRows.length, 3);
  assert.equal(result.kpHouseGroups.length, 14);
  assert.equal(result.transitPlanets.length, 9);
  assert.ok(result.periodTransitWindows.length >= 3);
  assert.ok(result.naadiTriggers.length >= 1, 'Expected active Naadi transit linkages');
  assert.ok(result.deityAndMantras.length >= 2);
  assert.ok(result.remedies.every((r) => r.costTier === 'Free' || r.costTier === 'Low Cost'));
  assert.ok(result.citations.some((c) => c.includes('KP Reader III')));
  assert.ok(result.citations.some((c) => c.includes('Naadi Astrology: Transit Secrets')));

  // Swa-Bhukti test (MD == AD)
  const swaRes = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Mars',
    pdLord: 'Jupiter',
    startDateIso: '2025-09-10',
    endDateIso: '2026-02-05',
    transitDate: '2025-11-15',
  });
  assert.ok(
    swaRes.swaBhuktiNote && swaRes.swaBhuktiNote.includes('Swa-Bhukti Mirror Rule'),
    'Expected Swa-Bhukti Mirror Rule note when MD == AD',
  );
});

test('Jaimini Chara Dasha prediction activates Rashi Dasha lens & K.N. Rao Double Transit + ethical guardrails', async () => {
  const result = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'chara',
    level: 'antar',
    mdLord: 'Sagittarius',
    adLord: 'Capricorn',
    startDateIso: '2025-08-15',
    endDateIso: '2026-08-15',
    transitDate: '2026-02-10',
  });

  assert.equal(result.jaiminiAnalysis.isRashiDasha, true);
  assert.equal(result.jaiminiAnalysis.mdSignName, 'Sagittarius');
  assert.equal(result.jaiminiAnalysis.adSignName, 'Capricorn');
  assert.ok(result.jaiminiAnalysis.doubleTransitChecks.length >= 5);
  assert.ok(result.jaiminiAnalysis.citation.includes('K.N. Rao'));

  // Ethical guardrail check: no fatalistic / harmful terms
  const serialized = JSON.stringify(result).toLowerCase();
  for (const banned of ['suicide', 'murder', 'widowhood', 'death date', 'black magic']) {
    assert.equal(serialized.includes(banned), false, `Found banned fatalistic phrase: ${banned}`);
  }
});

test('Yogini Dasha prediction resolves planetary lords from Yogini labels cleanly', async () => {
  const result = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'yogini',
    level: 'antar',
    mdLord: 'Siddha (Venus)',
    adLord: 'Sankata (Rahu)',
    startDateIso: '2025-01-01',
    endDateIso: '2027-01-01',
    transitDate: '2026-03-01',
  });

  assert.equal(result.kpStellarRows[0].lord, 'Venus');
  assert.equal(result.kpStellarRows[1].lord, 'Rahu');
  assert.ok(result.kpStellarRows[1].nodeAgentNote, 'Expected Rahu KP Node Agent note');
});

test('BPHS Vol 1 & 2 (G.C. Sharma): Yogakaraka, Avasthas, Mutual Geometry & Ashtakavarga Kakshya', async () => {
  const { classifyBphsFunctionalNature } = await import('./bphsDashaRules.ts');
  const chart = await calculateChart(INDIA_1947, DEFAULT_CALC_CONFIG);

  // India 1947 is Taurus Lagna (signIndex 1): Saturn MUST be Yogakaraka (9L+10L) per BPHS Vol 1 Ch. 34
  assert.equal(chart.ascendant.signName, 'Taurus');
  assert.equal(classifyBphsFunctionalNature('Saturn', 1, chart).nature, 'Yogakaraka');
  assert.equal(classifyBphsFunctionalNature('Mercury', 1, chart).nature, 'Functional Benefic');
  assert.equal(classifyBphsFunctionalNature('Jupiter', 1, chart).nature, 'Functional Malefic');
  assert.equal(classifyBphsFunctionalNature('Mars', 1, chart).nature, 'Maraka / Vigilance Lord');

  // Cross-check other Lagnas from BPHS Vol 1 Ch. 34
  assert.equal(classifyBphsFunctionalNature('Mars', 3, chart).nature, 'Yogakaraka'); // Cancer Lagna
  assert.equal(classifyBphsFunctionalNature('Mars', 4, chart).nature, 'Yogakaraka'); // Leo Lagna
  assert.equal(classifyBphsFunctionalNature('Saturn', 6, chart).nature, 'Yogakaraka'); // Libra Lagna
  assert.equal(classifyBphsFunctionalNature('Venus', 9, chart).nature, 'Yogakaraka'); // Capricorn Lagna
  assert.equal(classifyBphsFunctionalNature('Venus', 10, chart).nature, 'Yogakaraka'); // Aquarius Lagna

  // Full Dasha prediction with Saturn (Yogakaraka) MD -> Mercury AD -> Venus PD
  const pred = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Saturn',
    adLord: 'Mercury',
    pdLord: 'Venus',
    startDateIso: '2026-01-01',
    endDateIso: '2026-06-30',
    transitDate: '2026-04-15',
  });

  const { bphsAnalysis } = pred;
  assert.equal(bphsAnalysis.lagnaSignName, 'Taurus');
  assert.equal(bphsAnalysis.lordProfiles.length, 3);
  assert.equal(bphsAnalysis.lordProfiles[0].functionalNature, 'Yogakaraka');
  assert.ok(bphsAnalysis.lordProfiles[0].baladiYieldPct >= 5 && bphsAnalysis.lordProfiles[0].baladiYieldPct <= 100);
  assert.ok(bphsAnalysis.lordProfiles[0].shadbalaRupas !== null && bphsAnalysis.lordProfiles[0].shadbalaRupas > 0);
  assert.equal(bphsAnalysis.mutualGeometries.length, 2);
  // Saturn, Mercury, Venus all sit in Cancer in India 1947 -> 1/1 Conjunction (Same Sign)
  assert.equal(bphsAnalysis.mutualGeometries[0].signDistance, 1);
  assert.equal(bphsAnalysis.mutualGeometries[0].axisName, '1/1 Conjunction (Same Sign)');
  assert.ok(bphsAnalysis.ashtakavargaTransits.length >= 4);
  for (const av of bphsAnalysis.ashtakavargaTransits) {
    assert.ok(av.bavBindus >= 0 && av.bavBindus <= 8);
    assert.ok(av.savBindus >= 15 && av.savBindus <= 56);
    assert.ok(av.kakshyaLord.length > 0);
  }
  assert.ok(pred.citations.some((c) => c.includes('Girish Chand Sharma Vol. 1')));
  assert.ok(pred.citations.some((c) => c.includes('Girish Chand Sharma Vol. 2')));
});

test('R.G. Rao Bhrigu Nandi Nadi: 12-Yr Jupiter & 30-Yr Saturn Rounds, Degree Chains, Parivartana & Ethics', async () => {
  const { computeBnnNatalStructure } = await import('./bnnRules.ts');
  const chart = await calculateChart(INDIA_1947, DEFAULT_CALC_CONFIG);
  const pred = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'antar',
    mdLord: 'Mars',
    adLord: 'Jupiter',
    startDateIso: '2025-10-01',
    endDateIso: '2026-09-30',
    transitDate: '2026-04-15',
  });

  // India 1947 -> 2026-04-15 is ~78.7 yrs -> 7th Jupiter Round (12-yr) and 3rd Saturn Round (30-yr)
  assert.equal(pred.bnnAnalysis.jupiterRound.roundNumber, 7);
  assert.equal(pred.bnnAnalysis.saturnRound.roundNumber, 3);
  assert.ok(pred.bnnAnalysis.jupiterRound.roundLabel.includes('7th Jupiter Round'));
  assert.ok(pred.bnnAnalysis.saturnRound.roundLabel.includes('3rd Saturn Round'));

  // India 1947 has 5 planets in Cancer -> degreeOrderedChains must capture Cancer sorted ascending
  const cancerChain = pred.bnnAnalysis.natalStructure.degreeOrderedChains.find(
    (c) => c.signName === 'Cancer',
  );
  assert.ok(cancerChain, 'Expected Cancer degree-ordered conjunction chain on India 1947 chart');
  assert.equal(cancerChain.orderedPlanets.length, 5);
  assert.equal(pred.bnnAnalysis.natalStructure.karakaNeighborhoods.length, 5);
  assert.ok(chart.phase4.nadi.bnnStructural, 'Expected bnnStructural on Phase 4 Nadi result');

  // Verify Parivartana detection on a synthetic sign-exchange pair (Mars in Taurus <-> Venus in Aries)
  const mutated = chart.planets.map((p) => {
    if (p.id === 'Mars') return { ...p, signIndex: 1, signName: 'Taurus' };
    if (p.id === 'Venus') return { ...p, signIndex: 0, signName: 'Aries' };
    return p;
  });
  const structWithExchange = computeBnnNatalStructure(mutated);
  assert.ok(
    structWithExchange.parivartanas.some(
      (pv) =>
        (pv.planetA === 'Mars' && pv.planetB === 'Venus') ||
        (pv.planetA === 'Venus' && pv.planetB === 'Mars'),
    ),
    'Expected Mars-Venus Parivartana exchange to be detected',
  );

  // Strict ethical non-fatalistic assertion across BPHS + BNN outputs
  const serialized = JSON.stringify({
    bphs: pred.bphsAnalysis,
    bnn: pred.bnnAnalysis,
    exec: pred.executiveSummary,
  }).toLowerCase();
  for (const banned of ['early death', 'widowhood', 'suicide', 'murder', 'black magic', 'cursed']) {
    assert.equal(serialized.includes(banned), false, `Found banned fatalistic phrase: ${banned}`);
  }
});

test('All Dashas scan MD/AD/PD lords across period span for 22nd Drekkana, 64th & 73rd Navamsha and emit live hits on peak dates', async () => {
  // Use a 1-year Sun AD / Mercury PD window where fast/medium planets are guaranteed to cross all 3 sensitive bands
  const pred = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Sun',
    pdLord: 'Mercury',
    startDateIso: '2026-01-01',
    endDateIso: '2026-12-31',
    transitDate: '2026-06-15',
  });

  assert.ok(pred.sensitivePointsEval, 'Expected sensitivePointsEval on Dasha prediction');
  assert.equal(pred.sensitivePointsEval.dashaLordLiveStatuses.length, 3);
  assert.ok(
    pred.sensitivePointsEval.periodTransitHitWindows.length >= 2,
    'Expected Sun/Mercury/Mars to cross 22nd/64th/73rd bands over a full year',
  );

  // Jump to the exact peakDateIso of the first 22nd Drekkana or 64th Navamsha crossing window
  const targetWin =
    pred.sensitivePointsEval.periodTransitHitWindows.find(
      (w) => w.zoneId === 'drekkana_22' || w.zoneId === 'navamsha_64',
    ) ?? pred.sensitivePointsEval.periodTransitHitWindows[0];

  const liveHitPred = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Sun',
    pdLord: 'Mercury',
    startDateIso: '2026-01-01',
    endDateIso: '2026-12-31',
    transitDate: targetWin.peakDateIso,
  });

  assert.ok(
    liveHitPred.sensitivePointsEval && liveHitPred.sensitivePointsEval.dashaLordActiveHits.length >= 1,
    `Expected live active hit when inspecting peak date ${targetWin.peakDateIso} for ${targetWin.planet} in ${targetWin.zoneName}`,
  );
  const matchingHit = liveHitPred.sensitivePointsEval.dashaLordActiveHits.find(
    (h) => h.planet === targetWin.planet && h.zoneId === targetWin.zoneId,
  );
  assert.ok(matchingHit, 'Expected live hit to match the detected window planet and zone');
  assert.ok(matchingHit.bluntPrediction.length > 80);
  assert.ok(liveHitPred.sensitivePointsEval.bluntVerdictBanner);

  // Verify the matching transit planet also displays its sensitiveZoneHits badge
  const tp = liveHitPred.transitPlanets.find((p) => p.id === targetWin.planet);
  assert.ok(tp && tp.sensitiveZoneHits && tp.sensitiveZoneHits.length > 0);

  // Verify Yogini and Chara Dasha also populate live MD/AD statuses cleanly
  const yoginiPred = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'yogini',
    level: 'antar',
    mdLord: 'Pingala (Sun)',
    adLord: 'Bhadrika (Mercury)',
    startDateIso: '2026-01-01',
    endDateIso: '2026-12-31',
    transitDate: targetWin.peakDateIso,
  });
  assert.equal(yoginiPred.sensitivePointsEval?.dashaLordLiveStatuses.length, 2);
  assert.ok((yoginiPred.sensitivePointsEval?.periodTransitHitWindows.length ?? 0) >= 1);

  const charaPred = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'chara',
    level: 'antar',
    mdLord: 'Leo', // Lord = Sun
    adLord: 'Virgo', // Lord = Mercury
    startDateIso: '2026-01-01',
    endDateIso: '2026-12-31',
    transitDate: targetWin.peakDateIso,
  });
  assert.equal(charaPred.sensitivePointsEval?.dashaLordLiveStatuses.length, 2);
  assert.equal(charaPred.sensitivePointsEval?.dashaLordLiveStatuses[0].planet, 'Sun');
  assert.equal(charaPred.sensitivePointsEval?.dashaLordLiveStatuses[1].planet, 'Mercury');

  // Strict ethical guardrail check across all blunt text
  const serialized = JSON.stringify({ liveHitPred, yoginiPred, charaPred }).toLowerCase();
  for (const banned of ['early death', 'widowhood', 'suicide', 'murder', 'black magic', 'cursed']) {
    assert.equal(serialized.includes(banned), false, `Found banned fatalistic phrase: ${banned}`);
  }
});

test('computeSubSukshmadashas computes exact canonical contiguous Level-4 Sukshma Dashas across all 13 systems', async () => {
  const chart = await calculateChart(INDIA_1947, DEFAULT_CALC_CONFIG);
  const expectedCounts: Record<string, number> = {
    vimshottari: 9,
    yogini: 8,
    ashtottari: 8,
    kalachakra: 9,
    chara: 12,
    narayana: 12,
    shoola: 12,
    shodashottari: 8,
    dwadashottari: 8,
    panchottari: 7,
    shatabdika: 7,
    chaturashiti_sama: 7,
    dwisaptati_sama: 8,
    shashtihayani: 8,
  };

  assert.equal(chart.phase2.multiDasha.allSystems.length, 14);

  for (const sys of chart.phase2.multiDasha.allSystems) {
    const expected = expectedCounts[sys.id];
    assert.ok(expected, `Unexpected system id: ${sys.id}`);

    // Verify both opening birth-clamped Mahadasha (index 0) and a full Mahadasha (index 1)
    for (const mahaIdx of [0, 1]) {
      const maha = sys.mahadashas[mahaIdx];
      assert.ok(maha && maha.children && maha.children.length > 0, `Missing antars for ${sys.id}[${mahaIdx}]`);
      const antar = maha.children[0];
      const pds = computeSubPratyantardashas(sys, maha, antar);
      const isClampedAd =
        typeof antar.unclampedStartMs === 'number' ||
        (mahaIdx === 0 && antar.children && antar.children.length > 0);
      if (isClampedAd) {
        assert.ok(
          pds.length >= 1 && pds.length <= expected,
          `Expected 1..${expected} birth-clamped PDs for ${sys.id}[${mahaIdx}], got ${pds.length}`,
        );
      } else {
        assert.equal(
          pds.length,
          expected,
          `Expected ${expected} Pratyantardashas for ${sys.id}[${mahaIdx}], got ${pds.length}`,
        );
      }

      const prat = pds[0];
      const sds = computeSubSukshmadashas(sys, maha, antar, prat);
      const isClampedPd = typeof prat.unclampedStartMs === 'number';
      if (isClampedPd) {
        assert.ok(
          sds.length >= 1 && sds.length <= expected,
          `Expected 1..${expected} birth-clamped Sukshma Dashas for ${sys.id}[${mahaIdx}], got ${sds.length}`,
        );
      } else {
        assert.equal(
          sds.length,
          expected,
          `Expected ${expected} Sukshma Dashas for ${sys.id}[${mahaIdx}], got ${sds.length}`,
        );
        assert.equal(sds[0].lord, prat.lord, `First Sukshma lord must equal PD lord for ${sys.id}`);
      }
      assert.equal(sds[0].startMs, prat.startMs, `First Sukshma startMs must match PD startMs for ${sys.id}`);
      assert.equal(
        sds[sds.length - 1].endMs,
        prat.endMs,
        `Last Sukshma endMs must match PD endMs for ${sys.id}`,
      );

      for (let i = 0; i < sds.length; i++) {
        assert.equal(sds[i].level, 'sukshma');
        assert.ok(sds[i].durationDays > 0, `Sukshma durationDays must be positive for ${sys.id}`);
        if (i + 1 < sds.length) {
          assert.equal(
            sds[i].endMs,
            sds[i + 1].startMs,
            `Sukshma periods must be millisecond-contiguous for ${sys.id}`,
          );
        }
      }

      // Verify findActiveSubPeriodOnDate resolves a Sukshma on the midpoint date
      const midDateIso = new Date(
        Math.round(((prat.startMs ?? Date.parse(prat.startDateIso)) + (prat.endMs ?? Date.parse(prat.endDateIso))) / 2),
      )
        .toISOString()
        .slice(0, 10);
      const activeSd = findActiveSubPeriodOnDate(sds, midDateIso);
      assert.ok(activeSd, `Expected active Sukshma on midpoint ${midDateIso} for ${sys.id}`);
    }
  }

  // Verify sub-day duration formatting
  assert.equal(formatDashaDuration(0.5), '12.0h');
  assert.equal(formatDashaDuration(0.02), '29m');
  assert.equal(formatDashaDuration(4.25), '4.3d');
});

test('Sukshma Dasha (Level 4) prediction wires 4th lord into KP Stellar, BPHS, Jaimini & Sensitive Points across Vimshottari, Yogini & Chara', async () => {
  const vimSd = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'sukshma',
    mdLord: 'Saturn',
    adLord: 'Mercury',
    pdLord: 'Venus',
    sdLord: 'Jupiter',
    startDateIso: '2026-04-01',
    endDateIso: '2026-04-20',
    transitDate: '2026-04-10',
  });

  assert.equal(vimSd.level, 'sukshma');
  assert.equal(vimSd.sdLabel, 'Jupiter');
  assert.ok(vimSd.periodLabel.includes('Jupiter'));
  assert.equal(vimSd.kpStellarRows.length, 4);
  assert.equal(vimSd.kpStellarRows[3].role, 'Sukshmadasha');
  assert.equal(vimSd.kpStellarRows[3].lord, 'Jupiter');
  assert.equal(vimSd.bphsAnalysis.lordProfiles.length, 4);
  assert.equal(vimSd.bphsAnalysis.lordProfiles[3].role, 'Sukshmadasha');
  assert.equal(vimSd.bphsAnalysis.mutualGeometries.length, 3);
  assert.ok(vimSd.bphsAnalysis.mutualGeometries[2].pairLabel.includes('Pratyantardasha'));
  assert.equal(vimSd.sensitivePointsEval?.dashaLordLiveStatuses.length, 4);
  assert.equal(vimSd.sensitivePointsEval?.dashaLordLiveStatuses[3].dashaRole, 'Sukshmadasha');
  assert.ok(vimSd.sensitivePointsEval?.sdTaraName);

  const yoginiSd = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'yogini',
    level: 'sukshma',
    mdLord: 'Siddha (Venus)',
    adLord: 'Sankata (Rahu)',
    pdLord: 'Pingala (Sun)',
    sdLord: 'Bhadrika (Mercury)',
    startDateIso: '2026-04-01',
    endDateIso: '2026-04-12',
    transitDate: '2026-04-06',
  });
  assert.equal(yoginiSd.kpStellarRows.length, 4);
  assert.equal(yoginiSd.kpStellarRows[3].lord, 'Mercury');
  assert.equal(yoginiSd.sensitivePointsEval?.dashaLordLiveStatuses.length, 4);

  const charaSd = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'chara',
    level: 'sukshma',
    mdLord: 'Sagittarius',
    adLord: 'Capricorn',
    pdLord: 'Aquarius',
    sdLord: 'Pisces',
    startDateIso: '2026-04-01',
    endDateIso: '2026-04-10',
    transitDate: '2026-04-05',
  });
  assert.equal(charaSd.jaiminiAnalysis.isRashiDasha, true);
  assert.equal(charaSd.jaiminiAnalysis.sdSignName, 'Pisces');
  assert.equal(charaSd.kpStellarRows.length, 4);
  assert.equal(charaSd.kpStellarRows[3].lord, 'Jupiter');
});



