import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkGandanta,
  checkMrityuBhaga,
  checkPushkaraBhaga,
  computeZodiacSpecialPoints,
  evaluateDashaSpecialPointSignals,
  getSpecialDrekkanaCategories,
  isPushkaraNavamsha,
  isVargottama,
} from './zodiacSpecialPoints.ts';
import { calculateChart } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildGeneralPredictionsReport } from './vargaPredictions.ts';
import { buildKpGeneralPredictionsReport } from './kpPredictions.ts';
import { resolveSensitivePointsFromCalc } from './sensitivePoints.ts';
import { NAKSHATRAS, SIGNS, normalizeDegrees } from './parashari.ts';
import type { AscendantInfo, AshtakavargaResult, PlanetId, PlanetPosition } from '../shared/types.ts';

function makePlanet(id: PlanetId, lon: number, ascSignIndex = 0): PlanetPosition {
  const norm = normalizeDegrees(lon);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const nakIdx = Math.min(26, Math.floor(norm / (360 / 27)));
  return {
    id,
    longitude: norm,
    signIndex,
    signName: SIGNS[signIndex].english,
    degreeInSign: degInSign,
    degreeFormatted: `${degInSign.toFixed(1)}°`,
    nakshatraIndex: nakIdx,
    nakshatraName: NAKSHATRAS[nakIdx].name,
    nakshatraLord: NAKSHATRAS[nakIdx].lord,
    pada: 1,
    wholeSignHouse: ((signIndex - ascSignIndex + 12) % 12) + 1,
    isRetrograde: false,
    isCombust: false,
    dignity: 'Neutral',
  } as unknown as PlanetPosition;
}

test('Pushkara Navamsha matches all 24 fixed Navamshas (2 per sign across 4 elements)', () => {
  // Fire (Aries): 7th (20°–23°20') and 9th (26°40'–30°)
  assert.equal(isPushkaraNavamsha(21.0).active, true);
  assert.equal(isPushkaraNavamsha(28.0).active, true);
  assert.equal(isPushkaraNavamsha(5.0).active, false);

  // Earth (Taurus = 30°..60°): 3rd (6°40'–10°) and 5th (13°20'–16°40')
  assert.equal(isPushkaraNavamsha(38.0).active, true);
  assert.equal(isPushkaraNavamsha(45.0).active, true);
  assert.equal(isPushkaraNavamsha(31.0).active, false);

  // Air (Gemini = 60°..90°): 6th (16°40'–20°) and 8th (23°20'–26°40')
  assert.equal(isPushkaraNavamsha(78.0).active, true);
  assert.equal(isPushkaraNavamsha(85.0).active, true);
  assert.equal(isPushkaraNavamsha(65.0).active, false);

  // Water (Cancer = 90°..120°): 1st (0°–3°20') and 3rd (6°40'–10°)
  assert.equal(isPushkaraNavamsha(91.5).active, true);
  assert.equal(isPushkaraNavamsha(98.0).active, true);
  assert.equal(isPushkaraNavamsha(105.0).active, false);
});

test('Pushkara Bhaga detects exact degrees within ±1° orb (21° Aries, 14° Taurus, 18° Gemini)', () => {
  assert.equal(checkPushkaraBhaga(21.0).active, true);
  assert.equal(checkPushkaraBhaga(21.95).active, true);
  assert.equal(checkPushkaraBhaga(22.1).active, false);

  assert.equal(checkPushkaraBhaga(30 + 14.0).active, true); // 14° Taurus
  assert.equal(checkPushkaraBhaga(60 + 18.0).active, true); // 18° Gemini
});

test('Mrityu Bhaga detects classical fatal degrees within ±1° orb (Sun 20° Aries, Moon 26° Aries)', () => {
  assert.equal(checkMrityuBhaga('Sun', 20.0).active, true);
  assert.equal(checkMrityuBhaga('Sun', 20.8).active, true);
  assert.equal(checkMrityuBhaga('Sun', 21.5).active, false);

  assert.equal(checkMrityuBhaga('Moon', 26.0).active, true);
  assert.equal(checkMrityuBhaga('Moon', 24.5).active, false);
  assert.equal(checkMrityuBhaga('Lagna', 1.0).active, true);
});

test('Gandanta detects all 3 Water–Fire 3°20′ junctions and excludes non-junctions', () => {
  assert.equal(checkGandanta(358.5).active, true); // Late Pisces (Revati)
  assert.equal(checkGandanta(1.5).active, true); // Early Aries (Ashwini)
  assert.equal(checkGandanta(118.0).active, true); // Late Cancer (Ashlesha)
  assert.equal(checkGandanta(121.0).active, true); // Early Leo (Magha)
  assert.equal(checkGandanta(238.0).active, true); // Late Scorpio (Jyeshtha)
  assert.equal(checkGandanta(241.5).active, true); // Early Sagittarius (Mula)

  assert.equal(checkGandanta(15.0).active, false);
  assert.equal(checkGandanta(60.5).active, false); // Earth–Air border is NOT Gandanta
});

test('Vargottama detects 1st of Movable, 5th of Fixed, and 9th of Dual signs', () => {
  assert.equal(isVargottama(1.5).active, true); // Aries 1st pada
  assert.equal(isVargottama(30 + 15.0).active, true); // Taurus 5th pada
  assert.equal(isVargottama(60 + 28.0).active, true); // Gemini 9th pada
  assert.equal(isVargottama(15.0).active, false); // Aries 5th pada
});

test('Special Drekkanas classify Sarpa, Ayudha, Nigada, and Pakshi accurately', () => {
  assert.deepEqual(getSpecialDrekkanaCategories(90 + 15).categories, ['Sarpa']); // Cancer 2nd
  assert.deepEqual(getSpecialDrekkanaCategories(5).categories, ['Ayudha']); // Aries 1st
  assert.deepEqual(getSpecialDrekkanaCategories(270 + 5).categories, ['Nigada']); // Capricorn 1st
  assert.deepEqual(getSpecialDrekkanaCategories(60 + 15).categories, ['Pakshi']); // Gemini 2nd
});

test('computeZodiacSpecialPoints computes exact Special Nakshatras, Bhrigu Bindu, Yogi & Avayogi', () => {
  const asc: AscendantInfo = {
    longitude: 1.0, // Aries 1° (Vargottama + Gandanta + Lagna Mrityu Bhaga)
    signIndex: 0,
    signName: 'Aries',
    sanskritSign: 'Mesha',
    degreeInSign: 1.0,
    degreeFormatted: '01°00\'',
    nakshatraName: 'Ashwini',
    nakshatraLord: 'Ketu',
    pada: 1,
    navamshaSignIndex: 0,
    navamshaSignName: 'Aries',
    mcLongitude: 271.0,
  };
  const planets: PlanetPosition[] = [
    makePlanet('Sun', 20.0), // 20° Aries (Mrityu Bhaga + Pushkara Bhaga within 1°)
    makePlanet('Moon', 5.0), // Ashwini (index 0)
    makePlanet('Mars', 95.0), // Cancer 5°
    makePlanet('Mercury', 60 + 15.0), // Gemini 15° (Pakshi)
    makePlanet('Jupiter', 30 + 14.0), // Taurus 14° (Pushkara Bhaga + Pushkara Navamsha + Vargottama)
    makePlanet('Venus', 110.0), // Cancer 20° (Sarpa)
    makePlanet('Saturn', 275.0), // Capricorn 5° (Nigada)
    makePlanet('Rahu', 305.0), // Aquarius 5°
    makePlanet('Ketu', 125.0), // Leo 5°
  ];

  const bundle = computeZodiacSpecialPoints(asc, planets);

  // Special Nakshatras from Moon in Ashwini (idx 0): 10th=Magha(9), 16th=Vishakha(15), 18th=Jyeshtha(17), 22nd=Shravana(21), 25th=Purva Bhadrapada(24), 27th=Revati(26)
  assert.equal(bundle.specialNakshatras.length, 6);
  const byCount = new Map(bundle.specialNakshatras.map((s) => [s.countFromMoon, s]));
  assert.equal(byCount.get(10)?.nakshatraIndex, 9);
  assert.equal(byCount.get(16)?.nakshatraIndex, 15);
  assert.equal(byCount.get(18)?.nakshatraIndex, 17);
  assert.equal(byCount.get(22)?.nakshatraIndex, 21);
  assert.equal(byCount.get(25)?.nakshatraIndex, 24);
  assert.equal(byCount.get(27)?.nakshatraIndex, 26);

  // Bhrigu Bindu = Rahu (305) + normalizeDegrees(5 - 305)/2 = 305 + 60/2 = 335° (Pisces 5°)
  assert.ok(Math.abs(bundle.bhriguBindu.longitude - 335.0) < 1e-6);
  assert.equal(bundle.bhriguBindu.signIndex, 11);

  // Yogi Point = Sun (20) + Moon (5) + 93.333333... = 118.3333° (Cancer 28°20', Ashlesha idx 8 -> lord Mercury, Pada 4)
  assert.ok(Math.abs(bundle.yogiAvayogi.yogiLongitude - (20 + 5 + 93 + 20 / 60)) < 1e-6);
  assert.equal(bundle.yogiAvayogi.yogiNakshatraIndex, 8);
  assert.equal(bundle.yogiAvayogi.yogiPada, 4);
  assert.equal(bundle.yogiAvayogi.yogiPlanet, 'Mercury');
  // Avayogi = 6th inclusively from idx 8 = (8 + 5) % 27 = 13 (Chitra -> Mars, Pada 4)
  assert.equal(bundle.yogiAvayogi.avayogiNakshatraIndex, 13);
  assert.equal(bundle.yogiAvayogi.avayogiPada, 4);
  assert.equal(bundle.yogiAvayogi.avayogiPlanet, 'Mars');

  // Every Special Drekkana placement must carry valid Nakshatra name & Pada (1..4)
  assert.ok(bundle.specialDrekkanas.length >= 3);
  for (const sd of bundle.specialDrekkanas) {
    assert.ok(sd.nakshatraName && sd.nakshatraName.length > 0, `Missing nakshatraName on Special Drekkana ${sd.target}`);
    assert.ok(sd.pada && sd.pada >= 1 && sd.pada <= 4, `Invalid pada on Special Drekkana ${sd.target}: ${sd.pada}`);
  }

  // Evaluate Dasha + Live Transits firing Bhrigu Bindu aspect, 22nd Vainashika, 27th Abhisheka, Yogi, Mrityu Bhaga
  const ev = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Sun', // Natal Mrityu Bhaga + Pushkara Bhaga
    adPlanet: 'Mercury', // Natal Yogi + Pakshi Drekkana
    pdPlanet: 'Mars', // Natal Avayogi
    natalPlanets: planets,
    transitPlanets: [
      // Jupiter in Scorpio (sign 7) casts 5th Parashari aspect onto Pisces (sign 11 = Bhrigu Bindu)
      { id: 'Jupiter', longitude: 215.0, signIndex: 7, signName: 'Scorpio' },
      // Saturn in Shravana (idx 21 = 22nd Vainashika) at 285°
      { id: 'Saturn', longitude: 285.0, signIndex: 9, signName: 'Capricorn' },
      // Venus in Revati (idx 26 = 27th Abhisheka) at 355°
      { id: 'Venus', longitude: 355.0, signIndex: 11, signName: 'Pisces' },
      // Mars transiting over natal Sun (20° Aries) hitting Mrityu Bhaga
      { id: 'Mars', longitude: 20.5, signIndex: 0, signName: 'Aries' },
    ],
    transitDateIso: '2026-04-01',
  });

  assert.ok(ev.signals.some((s) => s.category === 'Bhrigu Bindu Transit' && s.planet === 'Jupiter'));
  assert.ok(ev.signals.some((s) => s.category === 'Special Nakshatra Transit' && /22nd.*Vainashika/.test(s.label)));
  assert.ok(ev.signals.some((s) => s.category === 'Special Nakshatra Transit' && s.planet === 'Venus' && /27th.*Abhisheka/.test(s.label)));
  assert.ok(ev.signals.some((s) => s.category === 'Yogi / Avayogi' && s.planet === 'Mercury'));
  assert.ok(ev.signals.some((s) => s.category === 'Fixed Segment (Natal)' && s.label.includes('Mrityu Bhaga')));
  assert.ok(ev.signals.some((s) => s.category === 'Special Drekkana' && s.planet === 'Mercury'));
});

test('End-to-end birth chart calculation integrates zodiacSpecialPoints cleanly across Predictions & KP without banned words', async () => {
  const ref = REFERENCE_CHARTS[0];
  const calc = await calculateChart(
    {
      birthDate: ref.birthDate,
      birthTime: ref.birthTime,
      latitude: ref.latitude,
      longitude: ref.longitude,
      placeName: ref.placeName,
      uncertaintyMinutes: 5,
    },
    DEFAULT_CONFIG,
  );
  const sp = resolveSensitivePointsFromCalc(calc);

  assert.ok(sp.zodiacSpecialPoints, 'zodiacSpecialPoints must be populated');
  assert.equal(sp.zodiacSpecialPoints.specialNakshatras.length, 6);
  // Bhrigu Bindu matches nadi.ts exactly
  assert.ok(
    Math.abs(sp.zodiacSpecialPoints.bhriguBindu.longitude - calc.phase4.nadi.bhriguBindu.longitude) <
      1e-6,
  );

  const general = buildGeneralPredictionsReport(calc, ref.displayName);
  assert.ok(general.sensitiveInsights.length >= 8);

  const kpReport = buildKpGeneralPredictionsReport(calc, ref.birthDate, ref.displayName, '2026-04-01');
  assert.ok(kpReport.sensitiveTimingLens.length >= 6);

  // Ethical guardrail check
  const allText = JSON.stringify({ general, kpReport, sp }).toLowerCase();
  for (const banned of ['suicide', 'murder', 'widowhood', 'death date', 'early death', 'black magic', 'cursed']) {
    assert.equal(allText.includes(banned), false, `Found banned phrase: ${banned}`);
  }
});

test('Special Nakshatras enforce exact Tara/Cycle positions, planet-by-planet matrix, fast date-triggers, Dasha multiplier, and 4+ BAV bindu filter', () => {
  const asc: AscendantInfo = {
    longitude: 10.0,
    signIndex: 0,
    signName: 'Aries',
    sanskritSign: 'Mesha',
    degreeInSign: 10.0,
    degreeFormatted: '10°00\'',
    nakshatraName: 'Ashwini',
    nakshatraLord: 'Ketu',
    pada: 4,
    navamshaSignIndex: 3,
    navamshaSignName: 'Cancer',
    mcLongitude: 280.0,
  };
  const planets: PlanetPosition[] = [
    makePlanet('Sun', 15.0),
    makePlanet('Moon', 5.0), // Ashwini (idx 0, Aries sign 0)
    makePlanet('Mars', 95.0),
    makePlanet('Mercury', 45.0),
    makePlanet('Jupiter', 125.0),
    makePlanet('Venus', 75.0),
    makePlanet('Saturn', 275.0),
    makePlanet('Rahu', 305.0),
    makePlanet('Ketu', 125.0),
  ];

  const bundle = computeZodiacSpecialPoints(asc, planets);
  const byCount = new Map(bundle.specialNakshatras.map((s) => [s.countFromMoon, s]));

  // Verify exact Tara & Cycle metadata
  assert.equal(byCount.get(10)?.taraName, 'Janma');
  assert.equal(byCount.get(10)?.cycleNumber, 2);
  assert.equal(byCount.get(16)?.taraName, 'Naidhana');
  assert.equal(byCount.get(16)?.cycleNumber, 2);
  assert.equal(byCount.get(18)?.taraName, 'Parama Mitra');
  assert.equal(byCount.get(18)?.cycleNumber, 2);
  assert.equal(byCount.get(22)?.taraName, 'Kshema');
  assert.equal(byCount.get(22)?.cycleNumber, 3);
  assert.equal(byCount.get(25)?.taraName, 'Naidhana');
  assert.equal(byCount.get(25)?.cycleNumber, 3);
  assert.equal(byCount.get(27)?.taraName, 'Parama Mitra');
  assert.equal(byCount.get(27)?.cycleNumber, 3);

  const makeAshtakavarga = (satCapBav: number, jupPisBav: number): AshtakavargaResult =>
    ({
      bhinna: {
        Sun: { signs: Array(12).fill(4), total: 48 },
        Moon: { signs: Array(12).fill(4), total: 48 },
        Mars: { signs: Array(12).fill(4), total: 48 },
        Mercury: { signs: Array(12).fill(4), total: 48 },
        Jupiter: { signs: Array.from({ length: 12 }, (_, i) => (i === 11 ? jupPisBav : 4)), total: 48 },
        Venus: { signs: Array(12).fill(5), total: 60 },
        Saturn: { signs: Array.from({ length: 12 }, (_, i) => (i === 9 ? satCapBav : 4)), total: 48 },
      },
      sarva: { signs: Array(12).fill(28), total: 337 },
      citation: 'Test BAV',
    }) as unknown as AshtakavargaResult;

  // Case A: Saturn in 22nd Vainashika (Shravana = Capricorn, sign 9) with LOW BAV (2) vs HIGH BAV (5)
  // Plus Venus (fast mover) in 27th Abhisheka (Revati = Pisces, sign 11) + Jupiter in 27th Abhisheka
  const commonTransits = [
    { id: 'Saturn' as PlanetId, longitude: 285.0, signIndex: 9, signName: 'Capricorn' }, // Shravana (22nd)
    { id: 'Jupiter' as PlanetId, longitude: 350.0, signIndex: 11, signName: 'Pisces' }, // Revati (27th)
    { id: 'Venus' as PlanetId, longitude: 355.0, signIndex: 11, signName: 'Pisces' }, // Revati (27th, fast mover!)
  ];

  const lowBavEval = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Saturn', // Active MD lord in 22nd Vainashika -> Dasha multiplier!
    adPlanet: 'Jupiter', // Active AD lord in 27th Abhisheka -> Dasha multiplier!
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: commonTransits,
    ashtakavarga: makeAshtakavarga(2, 2),
    transitDateIso: '2026-04-01',
  });

  const highBavEval = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Saturn',
    adPlanet: 'Jupiter',
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: commonTransits,
    ashtakavarga: makeAshtakavarga(5, 5),
    transitDateIso: '2026-04-01',
  });

  const satLow = lowBavEval.signals.find((s) => s.id === 'tr-sn22-Saturn');
  const satHigh = highBavEval.signals.find((s) => s.id === 'tr-sn22-Saturn');
  assert.ok(satLow?.specialNakshatraMeta && satHigh?.specialNakshatraMeta);
  assert.equal(satLow.specialNakshatraMeta.speedTier, 'Slow Mover (Sets the Stage)');
  assert.equal(satLow.specialNakshatraMeta.isDashaLordMultiplied, true);
  assert.equal(satLow.specialNakshatraMeta.isPriorityDashaStar, true);
  assert.match(satLow.specialNakshatraMeta.ashtakavargaVerdict, /Unshielded/);
  assert.match(satHigh.specialNakshatraMeta.ashtakavargaVerdict, /Cushioned/);
  assert.ok(
    satHigh.scoreDelta > satLow.scoreDelta,
    `4+ BAV Saturn (${satHigh.scoreDelta}) must cause far less damage than <4 BAV Saturn (${satLow.scoreDelta})`,
  );

  const jupLow = lowBavEval.signals.find((s) => s.id === 'tr-sn27-Jupiter');
  const jupHigh = highBavEval.signals.find((s) => s.id === 'tr-sn27-Jupiter');
  assert.ok(jupLow?.specialNakshatraMeta && jupHigh?.specialNakshatraMeta);
  assert.match(jupHigh.specialNakshatraMeta.ashtakavargaVerdict, /Fullest Delivery/);
  assert.match(jupLow.specialNakshatraMeta.ashtakavargaVerdict, /Muted/);
  assert.ok(
    jupHigh.scoreDelta > jupLow.scoreDelta,
    `4+ BAV Jupiter (${jupHigh.scoreDelta}) must beat <4 BAV Jupiter (${jupLow.scoreDelta})`,
  );

  // Fast mover Venus MUST fire as an Exact Date-Trigger and reference active slow movers
  const venFast = highBavEval.signals.find((s) => s.id === 'tr-sn27-Venus');
  assert.ok(venFast?.specialNakshatraMeta, 'Fast mover Venus in 27th Abhisheka must be evaluated');
  assert.equal(venFast.specialNakshatraMeta.speedTier, 'Fast Mover (Exact Date-Trigger)');
  assert.ok(venFast.specialNakshatraMeta.pairedSlowMovers.length >= 2);

  // Jupiter in 22nd Vainashika acts as damage-control shield (not destroyer)
  const jupShieldEval = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Sun',
    adPlanet: null,
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Jupiter', longitude: 285.0, signIndex: 9, signName: 'Capricorn' }, // Shravana (22nd)
      { id: 'Saturn', longitude: 331.0, signIndex: 11, signName: 'Pisces' }, // Purva Bhadrapada (25th, 12th sign from Aries Moon = Sade Sati!)
    ],
    ashtakavarga: makeAshtakavarga(3, 5),
    transitDateIso: '2026-04-01',
  });
  const jup22 = jupShieldEval.signals.find((s) => s.id === 'tr-sn22-Jupiter');
  assert.ok(jup22 && /damage-control shield/i.test(jup22.detail));
  const sat25 = jupShieldEval.signals.find((s) => s.id === 'tr-sn25-Saturn');
  assert.ok(sat25 && /Sade Sati/i.test(sat25.detail));
});

test('Bhrigu Bindu aspect window isolates the exact Nakshatra Pada degree band (not the full 375-day sign transit)', () => {
  // Bhrigu Bindu = Rahu + normalizeDegrees(Moon - Rahu) / 2
  // Rahu at 119.9667° (Cancer 29°58'), Moon at 120.0° (Leo 0°00') -> midpoint 119.9833° (Cancer 29°59', Ashlesha P4, 26°40'–30°00')
  const asc: AscendantInfo = {
    longitude: 90.0,
    signIndex: 3,
    signName: 'Cancer',
    sanskritSign: 'Karka',
    degreeInSign: 0,
    degreeFormatted: "0°00'",
    nakshatraName: 'Punarvasu',
    nakshatraLord: 'Jupiter',
    pada: 4,
    navamshaSignIndex: 3,
    navamshaSignName: 'Cancer',
    mcLongitude: 0.0,
  };
  const planets: PlanetPosition[] = [
    makePlanet('Sun', 20),
    makePlanet('Moon', 120),
    makePlanet('Mars', 45),
    makePlanet('Mercury', 10),
    makePlanet('Jupiter', 200),
    makePlanet('Venus', 300),
    makePlanet('Saturn', 270),
    makePlanet('Rahu', 119.9667),
    makePlanet('Ketu', 299.9667),
  ];

  const bundle = computeZodiacSpecialPoints(asc, planets);

  assert.equal(bundle.bhriguBindu.signIndex, 3); // Cancer
  assert.equal(bundle.bhriguBindu.pada, 4);

  // Build 375-day daily Jupiter trajectory through Pisces (330° -> 359.99°)
  const startMs = Date.UTC(2034, 2, 27); // 2034-03-27
  const samples: Array<{ dateIso: string; lon: number }> = [];
  for (let i = 0; i < 375; i++) {
    const d = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
    const lon = 330 + (i / 374) * 29.99;
    samples.push({ dateIso: d, lon });
  }

  const ev = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Venus',
    adPlanet: 'Jupiter',
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Jupiter', longitude: 341.9833, signIndex: 11, signName: 'Pisces' }, // Pisces 11°59'
    ],
    transitDateIso: '2034-10-23',
    periodTrajectories: [{ planet: 'Jupiter', samples }],
  });

  const bbSig = ev.signals.find((s) => s.id === 'tr-bb-Jupiter');
  assert.ok(bbSig, 'Expected Bhrigu Bindu aspect signal for Jupiter');
  assert.ok(
    (bbSig.durationDays ?? 999) < 60,
    `Expected tight pada window (<60d), got ${bbSig.durationDays}d (${bbSig.windowStartIso} -> ${bbSig.windowEndIso})`,
  );
  assert.ok(bbSig.windowLabel?.includes("26°40'–30°00'"), `Unexpected windowLabel: ${bbSig.windowLabel}`);
  assert.equal(bbSig.peakDateIso, samples[samples.length - 1].dateIso);

  // If the period trajectory never enters Pisces 26°40'–30°00', no misleading snapshot signal is emitted
  const shortSamples = samples.slice(0, 180); // Pisces 0° -> ~14.4°
  const evShort = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Venus',
    adPlanet: 'Jupiter',
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Jupiter', longitude: 341.9833, signIndex: 11, signName: 'Pisces' },
    ],
    transitDateIso: shortSamples[shortSamples.length - 1].dateIso,
    periodTrajectories: [{ planet: 'Jupiter', samples: shortSamples }],
  });
  assert.equal(
    evShort.signals.some((s) => s.id === 'tr-bb-Jupiter'),
    false,
    'Should not emit Bhrigu Bindu window when trajectory never touches the pada band',
  );

  // Snapshot-only test: Jupiter at Cancer 00°51' (29°08' away from Cancer 29°59') must NOT trigger Bhrigu Bindu
  const evTooFar = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Mars',
    adPlanet: 'Jupiter',
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Jupiter', longitude: 90.85, signIndex: 3, signName: 'Cancer' }, // Cancer 00°51'
    ],
    transitDateIso: '2025-11-01',
  });
  assert.equal(
    evTooFar.signals.some((s) => s.id === 'tr-bb-Jupiter'),
    false,
    'Cancer 00°51 vs Cancer 29°59 (29°08 apart) must not trigger Bhrigu Bindu',
  );

  // Strict SAME Nakshatra Pada check: Jupiter in Leo 02°33' (Magha P1) is NOT in Ashlesha P4 (Cancer 26°40'–30°00')
  const evDiffPada = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Mars',
    adPlanet: 'Jupiter',
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Jupiter', longitude: 122.55, signIndex: 4, signName: 'Leo' }, // Leo 02°33' (Magha P1)
    ],
    transitDateIso: '2026-12-27',
  });
  assert.equal(
    evDiffPada.signals.some((s) => s.id === 'tr-bb-Jupiter'),
    false,
    'Leo 02°33 (Magha P1) must NOT trigger Bhrigu Bindu in Cancer 29°59 (Ashlesha P4)',
  );

  // Same Nakshatra Pada check: Jupiter at Cancer 27°17' (Ashlesha P4) MUST trigger with exact +3 score
  const evSamePada = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Mars',
    adPlanet: 'Jupiter',
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Jupiter', longitude: 117.2833, signIndex: 3, signName: 'Cancer' }, // Cancer 27°17' (Ashlesha P4)
    ],
    transitDateIso: '2026-10-15',
  });
  const bbSamePada = evSamePada.signals.find((s) => s.id === 'tr-bb-Jupiter');
  assert.ok(bbSamePada, 'Cancer 27°17 inside Ashlesha P4 must trigger Bhrigu Bindu');
  assert.match(bbSamePada.headline, /Ashlesha P4/);
  assert.ok(bbSamePada.scoreDelta === 3);

  // Full-period scan test: even when inspecting 2027-09-26 (Jupiter in Leo, outside Cancer),
  // BOTH the Oct 2026 AND June 2027 Ashlesha P4 (Cancer 26°40'–30°00') passes must appear!
  const multiSamples: Array<{ dateIso: string; lon: number }> = [
    // Pass 1: Oct 2026
    { dateIso: '2026-10-10', lon: 117.0 },
    { dateIso: '2026-10-20', lon: 119.9 },
    // Out in Leo
    { dateIso: '2026-12-27', lon: 122.55 },
    // Pass 2: June 2027 (retrograde/direct re-entry into Ashlesha P4)
    { dateIso: '2027-06-10', lon: 118.2 },
    { dateIso: '2027-06-22', lon: 119.95 },
    // Back in Leo on inspected date 2027-09-26
    { dateIso: '2027-09-26', lon: 135.0 },
  ];
  const evFullScan = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Rahu',
    adPlanet: 'Jupiter',
    pdPlanet: 'Sun',
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Jupiter', longitude: 135.0, signIndex: 4, signName: 'Leo' }, // Leo 15° on 2027-09-26
    ],
    transitDateIso: '2027-09-26',
    periodTrajectories: [{ planet: 'Jupiter', samples: multiSamples }],
  });
  const jupBbRuns = evFullScan.signals.filter(
    (s) => s.category === 'Bhrigu Bindu Transit' && s.planet === 'Jupiter',
  );
  assert.equal(jupBbRuns.length, 2, `Expected both Oct 2026 and June 2027 passes, got ${jupBbRuns.length}`);
  assert.equal(jupBbRuns[0].windowStartIso, '2026-10-10');
  assert.equal(jupBbRuns[1].windowStartIso, '2027-06-10');
  assert.equal(jupBbRuns[0].scoreDelta, 0);
  assert.equal(jupBbRuns[1].scoreDelta, 0);

  // Active Dasha lord Mars crossing Ashlesha P4 (Cancer 26°40'–30°00') MUST emit Bhrigu Bindu Activation
  const marsSamples: Array<{ dateIso: string; lon: number }> = [
    { dateIso: '2028-10-08', lon: 116.8 }, // Cancer 26°48' (Ashlesha P4)
    { dateIso: '2028-10-13', lon: 119.9 }, // Cancer 29°54' (Ashlesha P4)
    { dateIso: '2028-10-15', lon: 120.8 }, // Leo 00°48' (Magha P1)
  ];
  const evMarsBb = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Mars',
    adPlanet: 'Ketu',
    pdPlanet: 'Mercury',
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Mars', longitude: 119.2, signIndex: 3, signName: 'Cancer' },
    ],
    transitDateIso: '2028-10-12',
    periodTrajectories: [{ planet: 'Mars', samples: marsSamples }],
  });
  const marsBb = evMarsBb.signals.find((s) => s.id === 'tr-bb-Mars');
  assert.ok(marsBb, 'Active MD Mars crossing Ashlesha P4 must emit Bhrigu Bindu Activation');
  assert.equal(marsBb.windowStartIso, '2028-10-08');
  assert.equal(marsBb.windowEndIso, '2028-10-13');
  assert.match(marsBb.detail, /Mars acts as a sharp date-trigger/i);
  assert.equal(marsBb.scoreDelta, 1);
});

test('Yogi and Avayogi point transits strictly match only the exact 3°20′ Nakshatra Pada', () => {
  const asc: AscendantInfo = {
    longitude: 90.0,
    signIndex: 3,
    signName: 'Cancer',
    sanskritSign: 'Karka',
    degreeInSign: 0,
    degreeFormatted: "0°00'",
    nakshatraName: 'Punarvasu',
    nakshatraLord: 'Jupiter',
    pada: 4,
    navamshaSignIndex: 3,
    navamshaSignName: 'Cancer',
    mcLongitude: 0.0,
  };
  // Sun 20° + Moon 5° + 93°20' = 118°20' (Cancer 28°20', Ashlesha P4: 116°40'–120°00')
  // Avayogi = Yogi + 66°40' = 185°00' (Libra 5°00', Chitra P4: 183°20'–186°40')
  const planets: PlanetPosition[] = [
    makePlanet('Sun', 20.0),
    makePlanet('Moon', 5.0),
    makePlanet('Mars', 10.0),
    makePlanet('Mercury', 110.0),
    makePlanet('Jupiter', 60.0),
    makePlanet('Venus', 40.0),
    makePlanet('Saturn', 200.0),
    makePlanet('Rahu', 300.0),
    makePlanet('Ketu', 120.0),
  ];
  const bundle = computeZodiacSpecialPoints(asc, planets);
  assert.equal(bundle.yogiAvayogi.yogiPada, 4);
  assert.equal(bundle.yogiAvayogi.avayogiPada, 4);

  // Sweep Mercury through Ashlesha P3 (outside!) -> P4 (inside!) -> Magha P1 (within 3.5° but outside pada!)
  const yogiSweep = [
    { dateIso: '2038-03-20', lon: 115.5 }, // Ashlesha P3 (must NOT trigger)
    { dateIso: '2038-03-23', lon: 116.7 }, // Ashlesha P4 (start)
    { dateIso: '2038-03-26', lon: 118.3 }, // Ashlesha P4 (peak)
    { dateIso: '2038-03-28', lon: 119.9 }, // Ashlesha P4 (end)
    { dateIso: '2038-03-30', lon: 120.5 }, // Magha P1 (must NOT trigger despite <3.5° distance!)
  ];
  // Sweep Saturn through Chitra P3 (outside!) -> P4 (inside!) -> Swati P1 (outside!)
  const avayogiSweep = [
    { dateIso: '2038-03-20', lon: 182.5 }, // Chitra P3 (must NOT trigger)
    { dateIso: '2038-03-24', lon: 183.5 }, // Chitra P4 (start)
    { dateIso: '2038-03-27', lon: 185.0 }, // Chitra P4 (peak)
    { dateIso: '2038-03-29', lon: 186.5 }, // Chitra P4 (end)
    { dateIso: '2038-03-31', lon: 187.5 }, // Swati P1 (must NOT trigger despite <3.5° distance!)
  ];

  const ev = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Venus',
    adPlanet: 'Mercury',
    pdPlanet: 'Saturn',
    natalPlanets: planets,
    transitPlanets: [
      { id: 'Mercury', longitude: 118.3, signIndex: 3, signName: 'Cancer' },
      { id: 'Saturn', longitude: 185.0, signIndex: 6, signName: 'Libra' },
    ],
    transitDateIso: '2038-03-26',
    periodTrajectories: [
      { planet: 'Mercury', samples: yogiSweep },
      { planet: 'Saturn', samples: avayogiSweep },
    ],
  });

  const yogiSig = ev.signals.find((s) => s.id === 'tr-yogi-Mercury');
  assert.ok(yogiSig, 'Expected Yogi Point pada transit for Mercury');
  assert.equal(yogiSig.windowStartIso, '2038-03-23');
  assert.equal(yogiSig.windowEndIso, '2038-03-28');
  assert.match(yogiSig.windowLabel ?? '', /P4/);

  const avayogiSig = ev.signals.find((s) => s.id === 'tr-avayogi-Saturn');
  assert.ok(avayogiSig, 'Expected Avayogi Point pada transit for Saturn');
  assert.equal(avayogiSig.windowStartIso, '2038-03-24');
  assert.equal(avayogiSig.windowEndIso, '2038-03-29');
  assert.match(avayogiSig.windowLabel ?? '', /P4/);
});

test('Pushkara Bhaga transits enforce strict 1° ordinal degree band (excludes +0.5° past degree)', () => {
  const asc: AscendantInfo = {
    longitude: 90.0,
    signIndex: 3,
    signName: 'Cancer',
    sanskritSign: 'Karka',
    degreeInSign: 0,
    degreeFormatted: "0°00'",
    nakshatraName: 'Punarvasu',
    nakshatraLord: 'Jupiter',
    pada: 4,
    navamshaSignIndex: 3,
    navamshaSignName: 'Cancer',
    mcLongitude: 0.0,
  };
  const planets: PlanetPosition[] = [
    makePlanet('Sun', 20.0),
    makePlanet('Moon', 5.0),
    makePlanet('Mars', 10.0),
    makePlanet('Mercury', 110.0),
    makePlanet('Jupiter', 60.0),
    makePlanet('Venus', 40.0),
    makePlanet('Saturn', 200.0),
    makePlanet('Rahu', 300.0),
    makePlanet('Ketu', 120.0),
  ];
  const bundle = computeZodiacSpecialPoints(asc, planets);

  // Sagittarius 23rd Pushkara Bhaga => strict 1° ordinal band 22°00'–23°00' (262°–263°)
  const sgSamples = [
    { dateIso: '2038-02-17', lon: 261.8 }, // 21°48' (outside)
    { dateIso: '2038-02-18', lon: 262.1 }, // 22°06' (inside)
    { dateIso: '2038-02-19', lon: 262.9 }, // 22°54' (inside)
    { dateIso: '2038-02-20', lon: 263.4 }, // 23°24' (must NOT trigger under strict 1° ordinal rule!)
  ];
  const ev = evaluateDashaSpecialPointSignals({
    bundle,
    mdPlanet: 'Venus',
    adPlanet: null,
    pdPlanet: null,
    natalPlanets: planets,
    transitPlanets: [{ id: 'Venus', longitude: 262.5, signIndex: 8, signName: 'Sagittarius' }],
    transitDateIso: '2038-02-18',
    periodTrajectories: [{ planet: 'Venus', samples: sgSamples }],
  });
  const pbSig = ev.signals.find((s) => s.id === 'tr-pb-Venus');
  assert.ok(pbSig, 'Expected Pushkara Bhaga signal for Venus in 22°–23° Sagittarius');
  assert.equal(pbSig.windowStartIso, '2038-02-18');
  assert.equal(pbSig.windowEndIso, '2038-02-19');
  assert.match(pbSig.windowLabel ?? '', /22°00′–23°00′|22°00'–23°00'/);
});
