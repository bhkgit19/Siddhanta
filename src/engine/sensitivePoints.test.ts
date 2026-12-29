import test from 'node:test';
import assert from 'node:assert/strict';
import type { AscendantInfo, PlanetId, PlanetPosition } from '../shared/types.ts';
import { computeAllVargas } from './vargas.ts';
import {
  computeTaraAndSensitivePoints,
  evaluateDashaAndTransitSensitivity,
  evaluatePlanetSensitiveRole,
} from './sensitivePoints.ts';
import { getNakshatraInfo, getNavamshaSignIndex, SIGNS } from './parashari.ts';

function makePlanet(id: PlanetId, lon: number, lagnaSignIdx: number): PlanetPosition {
  const signIndex = Math.floor(lon / 30) % 12;
  const nak = getNakshatraInfo(lon);
  const d9Sign = getNavamshaSignIndex(lon);
  return {
    id,
    sanskritName: id,
    abbreviation: id.slice(0, 2),
    longitude: lon,
    latitude: 0,
    speedLongitude: 1,
    isRetrograde: false,
    signIndex,
    signName: SIGNS[signIndex].english,
    sanskritSign: SIGNS[signIndex].sanskrit,
    degreeInSign: lon % 30,
    degreeFormatted: `${(lon % 30).toFixed(2)}°`,
    nakshatraIndex: nak.nakshatraIndex,
    nakshatraName: nak.nakshatraName,
    nakshatraLord: nak.nakshatraLord,
    pada: nak.pada,
    wholeSignHouse: ((signIndex - lagnaSignIdx + 12) % 12) + 1,
    bhavaChalitHouse: ((signIndex - lagnaSignIdx + 12) % 12) + 1,
    shiftsInBhavaChalit: false,
    navamshaSignIndex: d9Sign,
    navamshaSignName: SIGNS[d9Sign].english,
    navamshaHouse: 1,
    dignity: 'Neutral',
    dignityCitation: 'Test',
    isCombust: false,
    distanceFromSunDeg: null,
    combustionOrbDeg: null,
    lordsHouses: [1],
    aspectsHouses: [7],
  };
}

function makeFixture(ascLon: number, planetLons: Record<PlanetId, number>) {
  const ascSign = Math.floor(ascLon / 30) % 12;
  const ascNak = getNakshatraInfo(ascLon);
  const ascD9 = getNavamshaSignIndex(ascLon);
  const ascendant: AscendantInfo = {
    longitude: ascLon,
    signIndex: ascSign,
    signName: SIGNS[ascSign].english,
    sanskritSign: SIGNS[ascSign].sanskrit,
    degreeInSign: ascLon % 30,
    degreeFormatted: `${(ascLon % 30).toFixed(2)}°`,
    nakshatraName: ascNak.nakshatraName,
    nakshatraLord: ascNak.nakshatraLord,
    pada: ascNak.pada,
    navamshaSignIndex: ascD9,
    navamshaSignName: SIGNS[ascD9].english,
    mcLongitude: (ascLon + 270) % 360,
  };
  const planets = (Object.keys(planetLons) as PlanetId[]).map((pid) =>
    makePlanet(pid, planetLons[pid], ascSign),
  );
  const vargas = computeAllVargas(ascLon, planetLons, 'bphs_standard');
  return { ascendant, planets, vargas };
}

test('Tara Chakra maps all 27 nakshatras into 9 Taras x 3 Paryayas from Janma Nakshatra', () => {
  // Moon at 2° Aries -> Ashwini (index 0, Ketu)
  // Sun at 15° Aries -> Bharani (index 1, Venus -> Sampat Tara, count 2)
  // Mars at 212° (Scorpio 2° -> Vishakha index 15 -> count 16 -> Naidhana Tara, Paryaya 2)
  const { ascendant, planets, vargas } = makeFixture(5, {
    Sun: 15,
    Moon: 2,
    Mars: 212,
    Mercury: 45,
    Jupiter: 95,
    Venus: 125,
    Saturn: 242,
    Rahu: 185,
    Ketu: 5,
  });

  const sp = computeTaraAndSensitivePoints(ascendant, planets, vargas, 'bphs_standard');
  assert.equal(sp.janmaNakshatraName, 'Ashwini');
  assert.equal(sp.janmaNakshatraLord, 'Ketu');
  assert.equal(sp.taraRows.length, 9);

  // Row 1 = Janma -> Ketu; Row 2 = Sampat -> Venus; Row 7 = Naidhana -> Jupiter; Row 9 = Parama Mitra -> Mercury
  assert.equal(sp.taraRows[0].name, 'Janma');
  assert.equal(sp.taraRows[0].vimshottariLord, 'Ketu');
  assert.equal(sp.taraRows[1].name, 'Sampat');
  assert.equal(sp.taraRows[1].vimshottariLord, 'Venus');
  assert.equal(sp.taraRows[1].slots[0].nakshatraName, 'Bharani');
  assert.equal(sp.taraRows[1].slots[1].nakshatraName, 'Purva Phalguni');
  assert.equal(sp.taraRows[1].slots[2].nakshatraName, 'Purva Ashadha');
  assert.equal(sp.taraRows[8].name, 'Parama Mitra');
  assert.equal(sp.taraRows[8].vimshottariLord, 'Mercury');

  // Verify Sun is in Sampat Tara (count 2, Paryaya 1)
  assert.equal(sp.planetTaraMap.Sun.taraName, 'Sampat');
  assert.equal(sp.planetTaraMap.Sun.countFromJanma, 2);
  assert.equal(sp.planetTaraMap.Sun.paryaya, 1);

  // Verify all 27 nakshatra indices appear exactly once across the 9x3 grid
  const seen = new Set<number>();
  for (const row of sp.taraRows) {
    for (const slot of row.slots) {
      seen.add(slot.nakshatraIndex);
    }
  }
  assert.equal(seen.size, 27);
});

test('22nd Drekkana, 64th Navamsha, and 73rd Navamsha follow exact classical angular & divisional formulas', () => {
  // Lagna at 15° Aries (2nd decanate -> D-3 Lagna = Leo [4]; 22nd Drekkana = 10-20° Scorpio -> D-3 Pisces [11], lord Jupiter)
  // Lagna 15° Aries -> 5th Navamsha pada (13°20'–16°40') -> D-9 Lagna = Leo [4]
  //   64th Navamsha from Lagna -> 13°20'–16°40' Scorpio (+210°) -> D-9 sign = (Leo 4 + 3) = Scorpio [7], lord Mars
  //   73rd Navamsha from Lagna -> 13°20'–16°40' Sagittarius (+240°, 9th sign, rashiLord Jupiter) -> D-9 sign = Leo [4] (1st return!), lord Sun
  // Moon at 1° Aries (1st pada, D-9 Aries [0]):
  //   64th Navamsha from Moon -> 0°–3°20' Scorpio -> D-9 sign = Cancer [3] (4th from D-9 Aries), lord Moon
  //   73rd Navamsha from Moon -> 0°–3°20' Sagittarius -> D-9 sign = Aries [0] (1st return!), lord Mars
  const { ascendant, planets, vargas } = makeFixture(15, {
    Sun: 100,
    Moon: 1,
    Mars: 225, // 15° Scorpio -> right inside 22nd Drekkana (10-20° Scorpio) AND 64th Navamsha from Lagna (13°20'-16°40' Scorpio)!
    Mercury: 45,
    Jupiter: 255, // 15° Sagittarius -> right inside 73rd Navamsha from Lagna (13°20'-16°40' Sagittarius)!
    Venus: 65,
    Saturn: 211, // 1° Scorpio -> right inside 64th Navamsha from Moon (0°-3°20' Scorpio)!
    Rahu: 140,
    Ketu: 320,
  });

  const sp = computeTaraAndSensitivePoints(ascendant, planets, vargas, 'bphs_standard');

  // 22nd Drekkana from Lagna
  assert.equal(sp.drekkana22FromLagna.zodiacSignName, 'Scorpio');
  assert.equal(sp.drekkana22FromLagna.degreeBandFormatted, "10°00' – 20°00'");
  assert.equal(sp.drekkana22FromLagna.divisionalSignName, 'Pisces');
  assert.equal(sp.drekkana22FromLagna.divisionalHouseFromRef, 8);
  assert.equal(sp.drekkana22FromLagna.primaryLord, 'Jupiter');
  assert.equal(sp.drekkana22FromLagna.nakshatraName, 'Anuradha');
  assert.equal(sp.drekkana22FromLagna.pada, 4);
  assert.equal(sp.drekkana22FromLagna.nakshatraBandSpanLabel, 'Anuradha P3 – Jyeshtha P1');
  assert.deepEqual(sp.drekkana22FromLagna.planetsInExactBand, ['Mars']);

  // 64th Navamsha from Moon
  assert.equal(sp.navamsha64FromMoon.zodiacSignName, 'Scorpio');
  assert.equal(sp.navamsha64FromMoon.degreeBandFormatted, "00°00' – 03°20'");
  assert.equal(sp.navamsha64FromMoon.divisionalSignName, 'Cancer');
  assert.equal(sp.navamsha64FromMoon.divisionalHouseFromRef, 4);
  assert.equal(sp.navamsha64FromMoon.primaryLord, 'Moon');
  assert.equal(sp.navamsha64FromMoon.nakshatraName, 'Vishakha');
  assert.equal(sp.navamsha64FromMoon.pada, 4);
  assert.equal(sp.navamsha64FromMoon.nakshatraPadaLabel, 'Vishakha (Pada 4)');
  assert.deepEqual(sp.navamsha64FromMoon.planetsInExactBand, ['Saturn']);

  // 64th Navamsha from Lagna
  assert.equal(sp.navamsha64FromLagna.zodiacSignName, 'Scorpio');
  assert.equal(sp.navamsha64FromLagna.divisionalSignName, 'Scorpio');
  assert.equal(sp.navamsha64FromLagna.divisionalHouseFromRef, 4);
  assert.equal(sp.navamsha64FromLagna.primaryLord, 'Mars');
  assert.equal(sp.navamsha64FromLagna.nakshatraName, 'Anuradha');
  assert.equal(sp.navamsha64FromLagna.pada, 4);
  assert.deepEqual(sp.navamsha64FromLagna.planetsInExactBand, ['Mars']);

  // 73rd Navamsha from Lagna
  assert.equal(sp.navamsha73FromLagna.zodiacSignName, 'Sagittarius');
  assert.equal(sp.navamsha73FromLagna.houseOffsetFromRef, 9);
  assert.equal(sp.navamsha73FromLagna.divisionalSignName, 'Leo'); // Exact return to D-9 Lagna (Leo)!
  assert.equal(sp.navamsha73FromLagna.divisionalHouseFromRef, 1);
  assert.equal(sp.navamsha73FromLagna.rashiLord, 'Jupiter');
  assert.equal(sp.navamsha73FromLagna.primaryLord, 'Sun');
  assert.equal(sp.navamsha73FromLagna.nakshatraName, 'Purva Ashadha');
  assert.equal(sp.navamsha73FromLagna.pada, 1);
  assert.equal(sp.navamsha73FromLagna.nakshatraPadaLabel, 'Purva Ashadha (Pada 1)');
  assert.deepEqual(sp.navamsha73FromLagna.planetsInExactBand, ['Jupiter']);

  // 73rd Navamsha from Moon
  assert.equal(sp.navamsha73FromMoon.zodiacSignName, 'Sagittarius');
  assert.equal(sp.navamsha73FromMoon.divisionalSignName, 'Aries');
  assert.equal(sp.navamsha73FromMoon.divisionalHouseFromRef, 1);
  assert.equal(sp.navamsha73FromMoon.nakshatraName, 'Mula');
  assert.equal(sp.navamsha73FromMoon.pada, 1);
});

test('Predictive sensitivity evaluation flags Dasha lordships, Tara Bala, and transit contacts cleanly', () => {
  const { ascendant, planets, vargas } = makeFixture(15, {
    Sun: 100,
    Moon: 1,
    Mars: 225,
    Mercury: 45,
    Jupiter: 255,
    Venus: 65,
    Saturn: 211,
    Rahu: 140,
    Ketu: 320,
  });
  const sp = computeTaraAndSensitivePoints(ascendant, planets, vargas, 'bphs_standard');

  // Jupiter is both 22nd Drekkana lord (Lagna) AND 73rd Navamsha Rashi lord + occupant, and rules Naidhana Tara (7th from Ketu)
  const jupRole = evaluatePlanetSensitiveRole('Jupiter', sp);
  assert.equal(jupRole.isKharaLordLagna, true);
  assert.equal(jupRole.is73rdRashiLordLagna, true);
  assert.equal(jupRole.occupies73rdBand, true);
  assert.equal(jupRole.taraInfo.dashaTaraName, 'Naidhana');

  // Evaluate Dasha with Saturn transiting 22nd Drekkana (225°) and Jupiter transiting 73rd Navamsha (255°)
  const evalRes = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet: 'Venus', // Sampat Tara (Auspicious)
    adPlanet: 'Jupiter', // Naidhana Tara + 22nd Drekkana lord + 73rd Navamsha pivot
    transitPlanets: [
      { id: 'Saturn', longitude: 225 },
      { id: 'Jupiter', longitude: 255 },
    ],
  });

  assert.equal(evalRes.mdTaraName, 'Sampat');
  assert.equal(evalRes.adTaraName, 'Naidhana');
  assert.ok(evalRes.activeTriggers.some((t) => t.pointLabel === '22nd Drekkana Transit'));
  assert.ok(
    evalRes.activeTriggers.some((t) => t.pointLabel.includes('73rd Navamsha')) &&
      evalRes.dashaLordActiveHits.some((h) => h.planet === 'Jupiter' && h.zoneId === 'navamsha_73'),
  );
  assert.ok(evalRes.scoreDelta >= -18 && evalRes.scoreDelta <= 10);
});

test('MD / AD / PD lords transiting 22nd Drekkana, 64th Navamsha, or 73rd Navamsha emit unvarnished hits and period crossing windows', () => {
  // Lagna 15° Aries -> 22nd Drekkana (Lagna) = 10-20° Scorpio (220-230°), D-3 Pisces (lord Jupiter)
  // Lagna 15° Aries -> 64th Navamsha (Lagna) = 13°20'-16°40' Scorpio (223.33-226.67°), D-9 Scorpio (lord Mars)
  // Moon 1° Aries   -> 64th Navamsha (Moon)  = 0°-3°20' Scorpio (210-213.33°), D-9 Cancer (lord Moon)
  // Lagna 15° Aries -> 73rd Navamsha (Lagna) = 13°20'-16°40' Sagittarius (253.33-256.67°), D-9 Leo (lord Sun)
  const { ascendant, planets, vargas } = makeFixture(15, {
    Sun: 100,
    Moon: 1,
    Mars: 225,
    Mercury: 45,
    Jupiter: 255,
    Venus: 65,
    Saturn: 211,
    Rahu: 140,
    Ketu: 320,
  });
  const sp = computeTaraAndSensitivePoints(ascendant, planets, vargas, 'bphs_standard');

  // Test ALL 3 levels with fast + slow planets:
  // MD = Jupiter (retrograde at 224.5° -> hits 22nd Drekkana Lagna AND 64th Navamsha Lagna, AND Jupiter is natal 22nd Drekkana lord!)
  // AD = Moon (at 211.5° -> hits 64th Navamsha Moon)
  // PD = Mercury (at 255.0° -> hits 73rd Navamsha Lagna)
  const evalRes = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet: 'Jupiter',
    adPlanet: 'Moon',
    pdPlanet: 'Mercury',
    natalPlanets: planets,
    transitDateIso: '2026-05-15',
    transitPlanets: [
      { id: 'Jupiter', longitude: 224.5, isRetrograde: true },
      { id: 'Moon', longitude: 211.5, isRetrograde: false },
      { id: 'Mercury', longitude: 255.0, isRetrograde: false },
      { id: 'Saturn', longitude: 35, isRetrograde: false },
    ],
    periodTrajectories: [
      {
        dashaRole: 'Pratyantardasha',
        planet: 'Mercury',
        samples: [
          { dateIso: '2026-05-10', lon: 249.0, isRetrograde: false },
          { dateIso: '2026-05-14', lon: 254.0, isRetrograde: false },
          { dateIso: '2026-05-15', lon: 255.0, isRetrograde: false },
          { dateIso: '2026-05-16', lon: 256.2, isRetrograde: false },
          { dateIso: '2026-05-19', lon: 260.0, isRetrograde: false },
        ],
      },
      {
        dashaRole: 'Mahadasha',
        planet: 'Jupiter',
        samples: [
          { dateIso: '2026-05-01', lon: 222.0, isRetrograde: true },
          { dateIso: '2026-05-15', lon: 224.5, isRetrograde: true },
          { dateIso: '2026-05-30', lon: 221.0, isRetrograde: true },
        ],
      },
    ],
  });

  assert.equal(evalRes.dashaLordLiveStatuses.length, 3);
  assert.ok(evalRes.dashaLordActiveHits.length >= 4, 'Expected MD (22nd+64th), AD (64th Moon), and PD (73rd) hits');
  assert.ok(evalRes.bluntVerdictBanner && evalRes.bluntVerdictBanner.length > 40);

  // Verify MD Jupiter hit flags retrograde + natal zone lord double trigger + Severe Warning
  const jupD22Hit = evalRes.dashaLordActiveHits.find(
    (h) => h.dashaRole === 'Mahadasha' && h.planet === 'Jupiter' && h.zoneId === 'drekkana_22',
  );
  assert.ok(jupD22Hit, 'Expected MD Jupiter 22nd Drekkana hit');
  assert.equal(jupD22Hit.isRetrograde, true);
  assert.equal(jupD22Hit.isAlsoNatalLordOfZone, true);
  assert.equal(jupD22Hit.severity, 'Severe Warning');
  assert.ok(jupD22Hit.bluntPrediction.length > 100);
  assert.ok(jupD22Hit.domainImpacts.healthAndBody.length > 30);
  assert.ok(jupD22Hit.domainImpacts.careerAndMoney.length > 30);
  assert.ok(jupD22Hit.domainImpacts.relationshipsAndMind.length > 30);
  assert.ok(jupD22Hit.hardActionAdvice.length > 30);

  // Verify fast planet AD Moon hit on 64th Navamsha from Moon
  const moonN64Hit = evalRes.dashaLordActiveHits.find(
    (h) => h.dashaRole === 'Antardasha' && h.planet === 'Moon' && h.zoneId === 'navamsha_64' && h.referenceBasis === 'Moon',
  );
  assert.ok(moonN64Hit, 'Expected AD Moon 64th Navamsha (Moon) hit');

  // Verify fast planet PD Mercury hit on 73rd Navamsha from Lagna
  const mercN73Hit = evalRes.dashaLordActiveHits.find(
    (h) => h.dashaRole === 'Pratyantardasha' && h.planet === 'Mercury' && h.zoneId === 'navamsha_73',
  );
  assert.ok(mercN73Hit, 'Expected PD Mercury 73rd Navamsha hit');
  assert.equal(mercN73Hit.severity, 'Bhagyodaya Trigger');
  assert.equal(mercN73Hit.bhagyodayaMeta?.transitSpeedTier, 'Fast Precision Date-Trigger');

  // Verify period crossing windows grouped cleanly from trajectories
  const mercWin = evalRes.periodTransitHitWindows.find(
    (w) => w.planet === 'Mercury' && w.zoneId === 'navamsha_73',
  );
  assert.ok(mercWin, 'Expected Mercury 73rd Navamsha crossing window');
  assert.equal(mercWin.startDateIso, '2026-05-14');
  assert.equal(mercWin.endDateIso, '2026-05-16');

  const jupWin = evalRes.periodTransitHitWindows.find(
    (w) => w.planet === 'Jupiter' && w.zoneId === 'drekkana_22',
  );
  assert.ok(jupWin, 'Expected Jupiter 22nd Drekkana crossing window');
  assert.equal(jupWin.hasRetrogradePass, true);

  // Verify score penalty reflects active harsh hits
  assert.ok(evalRes.scoreDelta <= -10, `Expected sharp score penalty, got ${evalRes.scoreDelta}`);

  // Ethical guardrail check: zero banned strings even in blunt prose
  const serialized = JSON.stringify(evalRes).toLowerCase();
  for (const banned of ['suicide', 'murder', 'widowhood', 'death date', 'early death', 'black magic', 'cursed']) {
    assert.equal(serialized.includes(banned), false, `Found banned phrase: ${banned}`);
  }
});

test('73rd Navamsha Bhagyodaya rules: Yogakaraka vs 6/8/12 & D9 debilitation, Lagna vs Moon, Speed, Waxing Moon & Ashtakavarga BAV/SAV', () => {
  // Lagna 15° Aries -> 73rd Navamsha (Lagna) = Sagittarius (signIndex 8) 13°20'-16°40' (253.33-256.67°)
  // Moon 1° Aries   -> 73rd Navamsha (Moon)  = Sagittarius (signIndex 8) 0°00'-03°20' (240.00-243.33°)
  // Sun at 260° vs Moon at 1° -> (1 - 260 + 360) = 101° < 180° -> Waxing Moon (Shukla Paksha)!
  const { ascendant, planets, vargas } = makeFixture(15, {
    Sun: 260,
    Moon: 1,
    Mars: 95,
    Mercury: 45,
    Jupiter: 255,
    Venus: 65,
    Saturn: 211,
    Rahu: 140,
    Ketu: 320,
  });

  // Configure realistic functional roles & D9 dignities for testing:
  // Saturn = Yogakaraka (owns H9 & H10), D9 Exalted (Libra = 6)
  // Jupiter = Functional Malefic (owns H8 & H12), D9 Debilitated (Capricorn = 9)
  // Moon = Functional Benefic (owns H4), Waxing
  const customPlanets = planets.map((p) => {
    if (p.id === 'Saturn') return { ...p, lordsHouses: [9, 10], navamshaSignIndex: 6 };
    if (p.id === 'Jupiter') return { ...p, lordsHouses: [8, 12], navamshaSignIndex: 9 };
    if (p.id === 'Moon') return { ...p, lordsHouses: [4] };
    return p;
  });

  const sp = computeTaraAndSensitivePoints(ascendant, customPlanets, vargas, 'bphs_standard');

  // Construct strong Ashtakavarga for Sagittarius (signIndex 8): SAV = 33, Saturn BAV = 5, Moon BAV = 2 (low!)
  const makeSigns = (val8: number) => Array.from({ length: 12 }, (_, i) => (i === 8 ? val8 : 4));
  const ashtakavarga = {
    bhinna: {
      Sun: { signs: makeSigns(5), total: 48 },
      Moon: { signs: makeSigns(2), total: 46 }, // Low BAV (2 <= 3) -> Muted / Heavy Effort
      Mars: { signs: makeSigns(4), total: 48 },
      Mercury: { signs: makeSigns(5), total: 49 },
      Jupiter: { signs: makeSigns(5), total: 49 },
      Venus: { signs: makeSigns(5), total: 49 },
      Saturn: { signs: makeSigns(5), total: 49 }, // Strong BAV (5 >= 4) + SAV 33 -> Amplified!
    },
    sarva: { signs: Array.from({ length: 12 }, (_, i) => (i === 8 ? 33 : 28)), total: 337 },
    kakshyaMap: {
      Sun: {},
      Moon: {},
      Mars: {},
      Mercury: {},
      Jupiter: {},
      Venus: {},
      Saturn: {},
    },
    citation: 'Test',
  };

  // Case 1: Yogakaraka Saturn (MD) in 73rd Navamsha (Lagna) + Waxing Moon (PD) in 73rd Navamsha (Moon)
  const cleanEval = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet: 'Saturn',
    adPlanet: 'Venus',
    pdPlanet: 'Moon',
    natalPlanets: customPlanets,
    ashtakavarga,
    transitDateIso: '2026-07-01',
    transitPlanets: [
      { id: 'Saturn', longitude: 255.0, isRetrograde: true }, // 73rd Lagna
      { id: 'Venus', longitude: 45.0, isRetrograde: false },
      { id: 'Moon', longitude: 241.5, isRetrograde: false }, // 73rd Moon
    ],
  });

  const satHit = cleanEval.dashaLordActiveHits.find((h) => h.planet === 'Saturn');
  assert.ok(satHit, 'Expected Saturn MD 73rd Navamsha (Lagna) hit');
  assert.equal(satHit.severity, 'Bhagyodaya Trigger');
  assert.equal(satHit.bhagyodayaMeta?.functionalRole, 'Yogakaraka');
  assert.equal(satHit.bhagyodayaMeta?.d9Dignity, 'Exalted');
  assert.equal(satHit.bhagyodayaMeta?.transitSpeedTier, 'Slow Sustained Phase');
  assert.equal(satHit.bhagyodayaMeta?.bavBindus, 5);
  assert.equal(satHit.bhagyodayaMeta?.savBindus, 33);
  assert.equal(satHit.bhagyodayaMeta?.ashtakavargaSupport, 'Amplified (Strong BAV & SAV)');
  assert.ok(satHit.bluntPrediction.includes('tangible, external events'));
  assert.ok(satHit.bluntPrediction.includes('SLOW-MOVER SUSTAINED PHASE'));
  assert.ok(satHit.bluntPrediction.includes('ASHTAKAVARGA AMPLIFIED'));

  const moonHit = cleanEval.dashaLordActiveHits.find((h) => h.planet === 'Moon');
  assert.ok(moonHit, 'Expected Moon PD 73rd Navamsha (Moon) hit');
  assert.equal(moonHit.bhagyodayaMeta?.isWaxingMoon, true);
  assert.equal(moonHit.bhagyodayaMeta?.transitSpeedTier, 'Fast Precision Date-Trigger');
  assert.equal(moonHit.bhagyodayaMeta?.ashtakavargaSupport, 'Muted / Heavy Effort (Low Bindus)');
  assert.ok(moonHit.bluntPrediction.includes('internal and situational shifts'));
  assert.ok(moonHit.bluntPrediction.includes('FAST-MOVER PRECISION DATE-TRIGGER'));
  assert.ok(moonHit.bluntPrediction.includes('ASHTAKAVARGA MUTED'));
  assert.ok(cleanEval.bluntVerdictBanner?.includes('BHAGYODAYA (RISE OF FORTUNE) TRIGGER'));
  assert.ok(cleanEval.scoreDelta >= 8, `Expected positive Bhagyodaya score boost, got ${cleanEval.scoreDelta}`);

  // Case 2: Functional Malefic (8/12) + D9 Debilitated Jupiter in 73rd Navamsha -> Disruptive Bhagyodaya
  const disruptiveEval = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet: 'Jupiter',
    natalPlanets: customPlanets,
    ashtakavarga,
    transitDateIso: '2026-07-01',
    transitPlanets: [{ id: 'Jupiter', longitude: 255.0, isRetrograde: false }],
  });
  const jupHit = disruptiveEval.dashaLordActiveHits.find((h) => h.planet === 'Jupiter');
  assert.ok(jupHit, 'Expected Jupiter MD 73rd Navamsha hit');
  assert.equal(jupHit.severity, 'Disruptive Bhagyodaya');
  assert.equal(jupHit.bhagyodayaMeta?.functionalRole, 'Functional Malefic (6/8/12)');
  assert.equal(jupHit.bhagyodayaMeta?.d9Dignity, 'Debilitated');
  assert.equal(jupHit.bhagyodayaMeta?.isDebilitatedInD1OrD9, true);
  assert.ok(jupHit.bluntPrediction.includes('through disruption'));
  assert.ok(disruptiveEval.bluntVerdictBanner?.includes('DISRUPTIVE BHAGYODAYA TRIGGER'));
});

test('55th, 88th, and 108th Navamshas: exact geometry (including 356°40′ wrap-around), D-1 & D-9 houses', () => {
  // Lagna = 15° Aries (pada 4, 13°20'-16°40', D-9 Leo = signIndex 4)
  // Moon  = 1° Aries  (pada 0,  0°00'-03°20', D-9 Aries = signIndex 0) -> tests 108th wrap-around to Pisces 26°40'-30°00'!
  const { ascendant, planets, vargas } = makeFixture(15, {
    Sun: 100,
    Moon: 1,
    Mars: 95,
    Mercury: 45,
    Jupiter: 255,
    Venus: 65,
    Saturn: 211,
    Rahu: 140,
    Ketu: 320,
  });

  const sp = computeTaraAndSensitivePoints(ascendant, planets, vargas, 'bphs_standard');

  // 1. 55th Navamsha (+180°): D-1 7th sign, D-9 7th sign
  assert.equal(sp.navamsha55FromLagna.zodiacSignIndex, 6); // Libra (7th from Aries)
  assert.equal(sp.navamsha55FromLagna.divisionalHouseFromRef, 7); // 7th in D-9
  assert.equal(sp.navamsha55FromLagna.divisionalSignIndex, (4 + 6) % 12); // Aquarius
  assert.equal(sp.navamsha55FromMoon.zodiacSignIndex, 6); // Libra
  assert.equal(sp.navamsha55FromMoon.divisionalHouseFromRef, 7); // Libra (7th from Aries D-9)

  // 2. 88th Navamsha (+290°, 4th pada of 22nd Vainashika Nakshatra): ALWAYS 4th sign in D-9, 10th or 11th in D-1
  // From Lagna (pada 4): (4 + 87) % 108 = 91 -> 91 * 3.3333° = 303.333° -> Aquarius (11th sign, index 10)!
  // From Moon  (pada 0): (0 + 87) % 108 = 87 -> 87 * 3.3333° = 290.000° -> Capricorn (10th sign, index 9)!
  assert.equal(sp.navamsha88FromLagna.zodiacSignIndex, 10); // Aquarius (11th)
  assert.equal(sp.navamsha88FromLagna.divisionalHouseFromRef, 4); // Always 4th in D-9
  assert.equal(sp.navamsha88FromMoon.zodiacSignIndex, 9); // Capricorn (10th)
  assert.equal(sp.navamsha88FromMoon.divisionalHouseFromRef, 4); // Always 4th in D-9 (Cancer)

  // 3. 108th Navamsha (+356°40′): ALWAYS 12th sign in D-9!
  // From Lagna (pada 4 = 13°20'-16°40' Aries): (4 + 107) % 108 = 3 -> Aries 10°00'-13°20' (same sign, just behind natal), D-9 = Cancer (12th from Leo)!
  // From Moon  (pada 0 = 0°00'-03°20' Aries):  (0 + 107) % 108 = 107 -> Pisces 26°40'-30°00' (12th sign in D-1!), D-9 = Pisces (12th from Aries)!
  assert.equal(sp.navamsha108FromLagna.zodiacSignIndex, 0); // Aries (just behind Lagna)
  assert.equal(sp.navamsha108FromLagna.divisionalHouseFromRef, 12);
  assert.equal(sp.navamsha108FromMoon.zodiacSignIndex, 11); // Pisces (12th sign!)
  assert.equal(sp.navamsha108FromMoon.divisionalHouseFromRef, 12);
  assert.equal(sp.navamsha108FromMoon.divisionalSignIndex, 11); // Pisces in D-9

  // Verify Nakshatra & Pada populated across 55th, 88th, and 108th Navamshas (both Lagna & Moon)
  for (const pt of [
    sp.navamsha55FromLagna,
    sp.navamsha55FromMoon,
    sp.navamsha88FromLagna,
    sp.navamsha88FromMoon,
    sp.navamsha108FromLagna,
    sp.navamsha108FromMoon,
  ]) {
    assert.ok(pt.nakshatraName && pt.nakshatraName.length > 0, `Missing nakshatraName on ${pt.name}`);
    assert.ok(pt.pada && pt.pada >= 1 && pt.pada <= 4, `Invalid pada on ${pt.name}`);
    assert.ok(
      pt.nakshatraPadaLabel && pt.nakshatraPadaLabel.includes(`(Pada ${pt.pada})`),
      `Invalid nakshatraPadaLabel on ${pt.name}: ${pt.nakshatraPadaLabel}`,
    );
  }
});

test('55th, 88th, 108th predictive rules: Dasha Synchronization, Ashtakavarga BAV Filter, Jupiter 88th buffer & 3-Act Retrograde Loops', () => {
  const { ascendant, planets, vargas } = makeFixture(15, {
    Sun: 100,
    Moon: 1,
    Mars: 95,
    Mercury: 45,
    Jupiter: 255,
    Venus: 65,
    Saturn: 211,
    Rahu: 140,
    Ketu: 320,
  });

  // Customize natal house ownerships so we can test Dasha Synchronization cleanly:
  // MD = Venus owns H7 (matches 55th!), does NOT own H4/10/11/6/8/12 (unbacked for 88th/108th!)
  // AD = Mercury owns H3 & H5 (unbacked for 88th/108th!)
  const customPlanets = planets.map((p) => {
    if (p.id === 'Venus') return { ...p, wholeSignHouse: 7, lordsHouses: [2, 7] };
    if (p.id === 'Mercury') return { ...p, wholeSignHouse: 3, lordsHouses: [3, 5] };
    if (p.id === 'Mars') return { ...p, wholeSignHouse: 8, lordsHouses: [8, 12] };
    return p;
  });

  const sp = computeTaraAndSensitivePoints(ascendant, customPlanets, vargas, 'bphs_standard');

  // Ashtakavarga:
  // Libra (index 6, 55th Navamsha): Jupiter BAV = 5 (4+ -> Maximized!)
  // Capricorn (index 9, 88th Moon): Saturn BAV = 2 (0-2 -> Sharpened Friction!), Jupiter BAV = 5 (4+ -> Cushioned!)
  // Pisces (index 11, 108th Moon): Saturn BAV = 5 (4+ -> Cushioned!), Mars BAV = 1 (0-2 -> Sharpened!)
  const makeRow = (overrides: Record<number, number>) =>
    Array.from({ length: 12 }, (_, i) => overrides[i] ?? 3);

  const ashtakavarga = {
    bhinna: {
      Sun: { signs: makeRow({}), total: 36 },
      Moon: { signs: makeRow({}), total: 36 },
      Mars: { signs: makeRow({ 11: 1 }), total: 34 },
      Mercury: { signs: makeRow({}), total: 36 },
      Jupiter: { signs: makeRow({ 6: 5, 9: 5, 11: 5 }), total: 42 },
      Venus: { signs: makeRow({ 6: 5 }), total: 38 },
      Saturn: { signs: makeRow({ 9: 2, 11: 5 }), total: 37 },
    },
    sarva: { signs: Array.from({ length: 12 }, () => 29), total: 348 },
    kakshyaMap: { Sun: {}, Moon: {}, Mars: {}, Mercury: {}, Jupiter: {}, Venus: {}, Saturn: {} },
    citation: 'Test',
  };

  // Evaluate Venus MD / Mercury AD with:
  // - Slow-mover Jupiter in 55th Navamsha (Libra 15° = 195°, BAV 5 -> Dasha-Synchronized + Maximized 4+ BAV!)
  // - Slow-mover Saturn (retrograde!) in 88th Navamsha from Moon (Capricorn 21° = 291°, BAV 2 -> Unbacked background rough patch + Sharpened 0-2 BAV + 3-Act Retro Loop!)
  // - Fast-mover Mercury (AD lord!) in 88th Navamsha from Lagna (Aquarius 4.5° = 304.5° -> Date-Trigger Alert because slow malefic Saturn is active!)
  const eval1 = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet: 'Venus',
    adPlanet: 'Mercury',
    natalPlanets: customPlanets,
    ashtakavarga,
    transitDateIso: '2026-08-10',
    transitPlanets: [
      { id: 'Venus', longitude: 65.0, isRetrograde: false },
      { id: 'Mercury', longitude: 304.5, isRetrograde: false }, // 88th Lagna (303.33-306.67)
      { id: 'Jupiter', longitude: 195.0, isRetrograde: false }, // 55th Lagna (193.33-196.67)
      { id: 'Saturn', longitude: 291.5, isRetrograde: true }, // 88th Moon (290.0-293.33)
    ],
    periodTrajectories: [
      {
        dashaRole: 'Mahadasha',
        planet: 'Saturn',
        samples: [
          // Pass 1 (Direct)
          { dateIso: '2026-06-01', lon: 289.0, isRetrograde: false },
          { dateIso: '2026-06-15', lon: 291.5, isRetrograde: false },
          { dateIso: '2026-07-01', lon: 294.5, isRetrograde: false },
          // Pass 2 (Retrograde)
          { dateIso: '2026-08-10', lon: 291.5, isRetrograde: true },
          { dateIso: '2026-09-01', lon: 289.0, isRetrograde: true },
          // Pass 3 (Direct final resolution)
          { dateIso: '2026-10-15', lon: 291.5, isRetrograde: false },
          { dateIso: '2026-11-01', lon: 295.0, isRetrograde: false },
        ],
      },
    ],
  });

  // Verify slow-mover Jupiter in 55th Navamsha is Dasha-Synchronized (Venus MD owns H7!) + 4+ BAV Maximized
  const jup55 = eval1.backgroundSlowMoverHits?.find(
    (h) => h.planet === 'Jupiter' && h.zoneId === 'navamsha_55',
  );
  assert.ok(jup55, 'Expected slow-mover Jupiter 55th Navamsha hit');
  assert.equal(jup55.pressurePointMeta?.dashaSynchronized, true);
  assert.equal(jup55.pressurePointMeta?.ashtakavargaFilter, 'Cushioned / Maximized (4+ BAV)');
  assert.ok(jup55.bluntPrediction.includes('marriage'));

  // Verify slow-mover Saturn in 88th Navamsha (Moon) is Unbacked by Venus/Mercury MD/AD + 0-2 BAV Sharpened + 3-Act Retro Loop
  const sat88 = eval1.backgroundSlowMoverHits?.find(
    (h) => h.planet === 'Saturn' && h.zoneId === 'navamsha_88' && h.referenceBasis === 'Moon',
  );
  assert.ok(sat88, 'Expected slow-mover Saturn 88th Navamsha (Moon) hit');
  assert.equal(sat88.pressurePointMeta?.dashaSynchronized, false);
  assert.equal(sat88.pressurePointMeta?.ashtakavargaFilter, 'Sharpened Friction (0–2 BAV)');
  assert.ok(sat88.pressurePointMeta?.retrogradeLoopNote?.includes('3-Act Retrograde Loop'));
  assert.ok(sat88.bluntPrediction.includes('NOTORIOUSLY SENSITIVE'));

  // Verify fast-mover AD Mercury in 88th Navamsha triggers Date-Trigger Alert when slow malefic Saturn is active
  const merc88 = eval1.dashaLordActiveHits.find(
    (h) => h.planet === 'Mercury' && h.zoneId === 'navamsha_88',
  );
  assert.ok(merc88, 'Expected AD Mercury 88th Navamsha hit');
  assert.ok(merc88.bluntPrediction.includes('DATE-TRIGGER ALERT'));

  // Verify 3-Act Retrograde Loop detection across the 3 Saturn trajectory passes
  const satLoopWins = eval1.periodTransitHitWindows.filter(
    (w) => w.planet === 'Saturn' && w.zoneId === 'navamsha_88' && w.referenceBasis === 'Moon',
  );
  assert.equal(satLoopWins.length, 3, 'Expected 3 distinct passes (Direct -> Retro -> Direct)');
  assert.equal(satLoopWins[0].isThreeActRetroLoop, true);
  assert.equal(satLoopWins[0].passCount, 3);
  assert.ok(satLoopWins[0].bluntBrief.includes('3-Act Retrograde Loop'));

  // Case B: Jupiter in 88th Navamsha acts as protective buffer + Mars in 108th Navamsha under 8/12 Mars MD flags 6/8/12 surgical/hospital watch
  const eval2 = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet: 'Mars',
    adPlanet: 'Jupiter',
    natalPlanets: customPlanets,
    ashtakavarga,
    transitDateIso: '2026-08-10',
    transitPlanets: [
      { id: 'Mars', longitude: 358.0, isRetrograde: false }, // 108th Moon (356.67-360.0)
      { id: 'Jupiter', longitude: 291.5, isRetrograde: false }, // 88th Moon (protective buffer!)
    ],
  });

  const jup88 = eval2.dashaLordActiveHits.find(
    (h) => h.planet === 'Jupiter' && h.zoneId === 'navamsha_88',
  );
  assert.ok(jup88, 'Expected AD Jupiter 88th Navamsha hit');
  assert.equal(jup88.severity, 'Sharp Turning Point');
  assert.ok(jup88.bluntPrediction.includes('protective buffer'));

  const mars108 = eval2.dashaLordActiveHits.find(
    (h) => h.planet === 'Mars' && h.zoneId === 'navamsha_108' && h.referenceBasis === 'Moon',
  );
  assert.ok(mars108, 'Expected MD Mars 108th Navamsha (Moon) hit');
  assert.equal(mars108.pressurePointMeta?.ashtakavargaFilter, 'Sharpened Friction (0–2 BAV)');
  assert.ok(mars108.bluntPrediction.includes('6TH/8TH/12TH DASHA LINK'));

  // Ethical guardrail check on all new prose
  const serialized = JSON.stringify({ eval1, eval2 }).toLowerCase();
  for (const banned of ['suicide', 'murder', 'widowhood', 'death date', 'early death', 'black magic', 'cursed']) {
    assert.equal(serialized.includes(banned), false, `Found banned phrase: ${banned}`);
  }
});



