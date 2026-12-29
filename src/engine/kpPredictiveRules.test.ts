import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateDashaPeriodPrediction } from './ephemeris.ts';
import { computeKpRulingPlanets, resolveKpLords } from './kp.ts';
import {
  buildCanonicalKpPlanetMap,
  computeWeightedHouseScore,
  detectPlanetaryWars,
  evaluateCuspalInterlinks,
  evaluateKpSignNature,
  evaluateMoonGoAheadWindow,
  planetAspectsSign,
} from './kpPredictiveRules.ts';
import type { BirthInput, CalculationConfig, PlanetId } from '../shared/types.ts';

const DEFAULT_CONFIG: CalculationConfig = {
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

test('detectPlanetaryWars detects <= 1° Tara Graha wars, respects Venus victory rule, and ignores luminaries/nodes', () => {
  const wars = detectPlanetaryWars([
    { id: 'Sun', longitude: 120.0 },
    { id: 'Mars', longitude: 120.2 }, // Within 0.2° of Sun, NOT a war (Sun is not a Tara Graha)
    { id: 'Venus', longitude: 45.6 },
    { id: 'Saturn', longitude: 45.1 }, // Within 0.5° of Venus -> Venus always prevails
    { id: 'Jupiter', longitude: 210.0 },
    { id: 'Mercury', longitude: 211.4 }, // 1.4° apart -> no war
    { id: 'Rahu', longitude: 210.1 }, // Node -> excluded
  ]);

  assert.equal(wars.has('Sun'), false);
  assert.equal(wars.has('Mars'), false);
  assert.equal(wars.has('Jupiter'), false);
  assert.equal(wars.has('Mercury'), false);
  assert.equal(wars.has('Rahu'), false);

  const venusWar = wars.get('Venus');
  const saturnWar = wars.get('Saturn');
  assert.ok(venusWar && saturnWar);
  assert.equal(venusWar.isDefeated, false);
  assert.equal(saturnWar.isDefeated, true);
  assert.equal(saturnWar.opponent, 'Venus');
  assert.ok(saturnWar.separationDeg <= 1.0);
});

test('evaluateKpSignNature classifies Fruitful, Barren, Semi-Fruitful signs and Modalities accurately', () => {
  const cancer = evaluateKpSignNature(3);
  assert.equal(cancer.fertility, 'Fruitful');
  assert.equal(cancer.modality, 'Movable (Fast Start)');

  const scorpio = evaluateKpSignNature(7);
  assert.equal(scorpio.fertility, 'Fruitful');
  assert.equal(scorpio.modality, 'Fixed (Steady / Slow)');

  const pisces = evaluateKpSignNature(11);
  assert.equal(pisces.fertility, 'Fruitful');
  assert.equal(pisces.modality, 'Dual (Negotiated)');

  for (const idx of [0, 2, 4, 5]) {
    assert.equal(evaluateKpSignNature(idx).fertility, 'Barren / Slow Yield');
  }

  assert.equal(evaluateKpSignNature(1).fertility, 'Semi-Fruitful'); // Taurus
  assert.equal(evaluateKpSignNature(6).fertility, 'Semi-Fruitful'); // Libra
});

test('planetAspectsSign implements Parashari special aspects for Mars, Jupiter, and Saturn', () => {
  assert.equal(planetAspectsSign('Mars', 0, 3), true); // 4th aspect Aries -> Cancer
  assert.equal(planetAspectsSign('Mars', 0, 7), true); // 8th aspect Aries -> Scorpio
  assert.equal(planetAspectsSign('Mars', 0, 4), false);

  assert.equal(planetAspectsSign('Jupiter', 0, 4), true); // 5th aspect Aries -> Leo
  assert.equal(planetAspectsSign('Jupiter', 0, 8), true); // 9th aspect Aries -> Sagittarius

  assert.equal(planetAspectsSign('Saturn', 0, 2), true); // 3rd aspect Aries -> Gemini
  assert.equal(planetAspectsSign('Saturn', 0, 9), true); // 10th aspect Aries -> Capricorn

  assert.equal(planetAspectsSign('Venus', 0, 6), true); // 7th aspect
  assert.equal(planetAspectsSign('Rahu', 0, 6), false);
});

test('buildCanonicalKpPlanetMap enforces 4-Step hierarchy, Tenant-Landlord weighting, and 2-Step Node Agent resolution', async () => {
  const chart = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const { profiles, occupantsByHouse } = buildCanonicalKpPlanetMap(chart);

  assert.equal(profiles.size, 9);

  // Rahu and Ketu must NEVER be scored as raw cusp owners
  const rahu = profiles.get('Rahu')!;
  const ketu = profiles.get('Ketu')!;
  assert.deepEqual(rahu.ownedHouses, []);
  assert.deepEqual(ketu.ownedHouses, []);
  assert.ok(rahu.nodeAgentResolution);
  assert.ok(ketu.nodeAgentResolution);
  assert.ok(rahu.nodeAgentNote && rahu.nodeAgentNote.includes('2-Step Node Agent Rule'));
  assert.ok(rahu.combinedSignifiedHouses.length > 0);

  // 4-Step weighting: Step 1 (star occupant) must carry higher weight than Step 4 (occupied house bare ownership)
  for (const [, profile] of profiles) {
    const h1 = profile.fourStepHierarchy.step1StarOccupant[0];
    if (h1) {
      const w1 = profile.fourStepHierarchy.weightedHouses.find((w) => w.house === h1);
      assert.ok(w1 && w1.weight >= 4.0, `Expected Step-1 weight >= 4.0 for ${profile.id}`);
    }
    for (const wh of profile.fourStepHierarchy.weightedHouses) {
      if (wh.rank === 4 && (occupantsByHouse.get(wh.house)?.length ?? 0) > 0) {
        assert.ok(
          wh.weight < 1.0,
          `Expected occupied Step-4 bare ownership to be attenuated below 1.0 for ${profile.id} H${wh.house}`,
        );
      }
      if (wh.viaEmptyHouse) {
        assert.equal(
          occupantsByHouse.get(wh.house)?.length ?? 0,
          0,
          `viaEmptyHouse flagged on occupied house H${wh.house}`,
        );
      }
    }
    // Weighted score helper returns non-negative deterministic sum
    assert.ok(computeWeightedHouseScore(profile, profile.combinedSignifiedHouses) > 0);
  }
});

test('evaluateCuspalInterlinks detects Aligned vs Self-Sabotage Loop cleanly', async () => {
  const chart = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const { profiles } = buildCanonicalKpPlanetMap(chart);

  const ascProfile = profiles.get('Sun')!;
  const mockProfiles = new Map(profiles);
  // Create a synthetic self-sabotage scenario where Asc CSL and Moon Sub-Lord exclusively signify counter-houses [5, 8, 12]
  mockProfiles.set('Sun', {
    ...ascProfile,
    combinedSignifiedHouses: [5, 8, 12],
  });
  mockProfiles.set('Moon', {
    ...profiles.get('Moon')!,
    combinedSignifiedHouses: [8, 12],
  });
  mockProfiles.set('Saturn', {
    ...profiles.get('Saturn')!,
    combinedSignifiedHouses: [6, 10, 12],
  });

  const sabotage = evaluateCuspalInterlinks({
    domainId: 'career',
    primaryCusp: 10,
    formulaHouses: [2, 6, 10, 11],
    negationHouses: [5, 8, 12],
    ascCsl: 'Sun',
    moonSubLord: 'Moon',
    domainCsl: 'Saturn',
    profiles: mockProfiles,
  });
  assert.equal(sabotage.status, 'Self-Sabotage Loop');
  assert.ok(sabotage.penalty >= 15);

  // Aligned scenario where Asc CSL and Moon Sub-Lord carry only supportive houses
  mockProfiles.set('Sun', { ...ascProfile, combinedSignifiedHouses: [2, 10, 11] });
  mockProfiles.set('Moon', { ...profiles.get('Moon')!, combinedSignifiedHouses: [6, 10] });
  const aligned = evaluateCuspalInterlinks({
    domainId: 'career',
    primaryCusp: 10,
    formulaHouses: [2, 6, 10, 11],
    negationHouses: [5, 8, 12],
    ascCsl: 'Sun',
    moonSubLord: 'Moon',
    domainCsl: 'Saturn',
    profiles: mockProfiles,
  });
  assert.equal(aligned.status, 'Aligned');
  assert.equal(aligned.penalty, 0);
});

test('evaluateMoonGoAheadWindow identifies active today, upcoming window, and awaiting dasha states', () => {
  const moonLon = 42.5; // Taurus
  const nowLords = resolveKpLords(moonLon);

  const active = evaluateMoonGoAheadWindow({
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
    moonLon,
    moonSpeedLon: 13.2,
    activeLordIds: [nowLords.starLord],
    groupSignificators: new Set<PlanetId>([nowLords.starLord, nowLords.subLord]),
    dashaScore: 70,
  });
  assert.equal(active.status, 'Go-Ahead Active Today');
  assert.equal(active.nextWindowLabel, 'Go-Ahead 2026-04-15');

  const awaitingDasha = evaluateMoonGoAheadWindow({
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
    moonLon,
    moonSpeedLon: 13.2,
    activeLordIds: [nowLords.starLord],
    groupSignificators: new Set<PlanetId>([nowLords.starLord, nowLords.subLord]),
    dashaScore: 10,
  });
  assert.equal(awaitingDasha.status, 'Awaiting Dasha/Cusp Alignment');

  // Force current lords NOT in groupSignificators so it projects forward in 2h steps
  const allOther: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'].filter(
    (p) => p !== nowLords.starLord && p !== nowLords.subLord,
  ) as PlanetId[];
  const upcoming = evaluateMoonGoAheadWindow({
    transitDate: '2026-04-15',
    transitTime: '12:00:00',
    moonLon,
    moonSpeedLon: 13.5,
    activeLordIds: [allOther[0]],
    groupSignificators: new Set<PlanetId>(allOther),
    dashaScore: 65,
  });
  assert.equal(upcoming.status, 'Upcoming Execution Window');
  assert.ok(upcoming.nextWindowLabel.startsWith('Moon '));
});

test('computeKpRulingPlanets filters retrograde and combust planets into excluded lists and filteredRulingPlanets', () => {
  const rp = computeKpRulingPlanets({
    queryDate: '2026-04-15',
    queryTime: '12:00:00',
    placeName: 'New Delhi, India',
    timezoneLabel: 'UTC+05:30',
    ayanamsaName: 'Lahiri',
    vedicWeekday: 3, // Wednesday -> Mercury
    lagnaLon: 102.5,
    moonLon: 335.2,
    rahuLon: 318.0,
    ketuLon: 138.0,
    retrogradePlanets: ['Mercury', 'Saturn'],
    combustPlanets: ['Jupiter'],
  });

  assert.deepEqual([...(rp.excludedRetrogradePlanets ?? [])].sort(), ['Mercury', 'Saturn']);
  assert.deepEqual(rp.excludedCombustPlanets, ['Jupiter']);
  assert.ok(rp.filteredRulingPlanets);
  for (const row of rp.filteredRulingPlanets) {
    assert.notEqual(row.planet, 'Mercury');
    assert.notEqual(row.planet, 'Saturn');
    assert.notEqual(row.planet, 'Jupiter');
  }
});

test('End-to-end calculateDashaPeriodPrediction populates all classical KP predictive rule fields cleanly', async () => {
  const pred = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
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

  // Live Ruling Planets attached at transit moment
  assert.ok(pred.kpRulingPlanets);
  assert.ok(Array.isArray(pred.kpRulingPlanets.filteredRulingPlanets));
  assert.ok(Array.isArray(pred.kpRulingPlanets.excludedRetrogradePlanets));
  assert.ok(Array.isArray(pred.kpRulingPlanets.excludedCombustPlanets));

  // Career denial matrix updated to [5, 8, 12]
  const career = pred.kpHouseGroups.find((g) => g.id === 'career');
  assert.ok(career);
  assert.deepEqual(career.negationHouses, [5, 8, 12]);

  // Every domain card has 3 separate 0-100 scores, SSL tie-breaker, occupancy, sign nature, cuspal interlinks, and Moon Go-Ahead
  for (const group of pred.kpHouseGroups) {
    assert.ok(
      typeof group.promiseScore === 'number' && group.promiseScore >= 0 && group.promiseScore <= 100,
      `Invalid promiseScore on ${group.id}`,
    );
    assert.ok(
      typeof group.activationScore === 'number' &&
        group.activationScore >= 0 &&
        group.activationScore <= 100,
      `Invalid activationScore on ${group.id}`,
    );
    assert.ok(
      typeof group.frictionScore === 'number' && group.frictionScore >= 0 && group.frictionScore <= 100,
      `Invalid frictionScore on ${group.id}`,
    );
    assert.ok(group.primaryCuspSubSubLord, `Missing SSL on ${group.id}`);
    assert.ok(group.sslClosureVerdict, `Missing sslClosureVerdict on ${group.id}`);
    assert.ok(group.primaryCuspOccupancy, `Missing primaryCuspOccupancy on ${group.id}`);
    assert.ok(group.signFertilityTag, `Missing signFertilityTag on ${group.id}`);
    assert.ok(group.signModalityTag, `Missing signModalityTag on ${group.id}`);
    assert.ok(group.cuspalInterlinkStatus, `Missing cuspalInterlinkStatus on ${group.id}`);
    assert.ok(group.moonGoAhead, `Missing moonGoAhead on ${group.id}`);

    // Any Dormant or Watchful domain must explain WHY via blockedByReason
    if (
      group.overallStatus === 'Low / Dormant' ||
      group.overallStatus === 'Watchful / Caution'
    ) {
      assert.ok(
        group.blockedByReason && group.blockedByReason.trim().length > 0,
        `Expected non-empty blockedByReason on ${group.id} (${group.overallStatus})`,
      );
    }
  }

  // Every 3-tier stellar row carries 4-step hierarchy and SSL
  for (const row of pred.kpStellarRows) {
    assert.ok(row.subSubLord, `Missing subSubLord on ${row.role}`);
    assert.ok(row.transitSubSubLord, `Missing transitSubSubLord on ${row.role}`);
    assert.ok(row.fourStepHierarchy, `Missing fourStepHierarchy on ${row.role}`);
  }
});
