import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VASTU_PRESETS,
  evaluateVastuFloorPlan,
  normalizeCompassDeg,
  resolveEntrancePada32,
  resolveVastuDirection,
} from './vastu.ts';
import {
  MANDALA_9X9_DEVTA_GRID,
  VASTU_DEVTAS_45,
  computeAyadiShadvarga,
  evaluateBhoomiPariksha,
  evaluateMarmaDiagonals,
} from './vastuAdvanced.ts';
import { buildAstroVastuReport } from './vastuAstro.ts';
import {
  computeAstroVastuDiagnostics,
  computeAstroVastuExtended,
} from './vastuAstroAdvanced.ts';
import {
  BLUEPRINT_LAYOUTS,
  generateCustomBlueprint,
  nextBlueprintLayoutId,
} from './vastuBlueprintGenerator.ts';
import type { CalculationResult } from '../shared/types.ts';
import type { VastuSafetyAuditFlags } from '../shared/types.ts';

const NO_HAZARDS: VastuSafetyAuditFlags = {
  blockedFireEgress: false,
  poorKitchenVentilation: false,
  loadBearingWallConflict: false,
  blockedDaylightAirflow: false,
  electricalWaterHazard: false,
};

test('resolveVastuDirection maps cardinal/intercardinal sectors accurately at 0° North Up', () => {
  const center = { x: 0.5, y: 0.5 };

  // Directly above center = North (0°)
  const north = resolveVastuDirection(0.5, 0.1, center, 0);
  assert.equal(north.zone8, 'N');
  assert.equal(north.zone16, 'N');
  assert.equal(north.bearingDeg, 0);

  // Top-right = Northeast (45°)
  const ne = resolveVastuDirection(0.85, 0.15, center, 0);
  assert.equal(ne.zone8, 'NE');
  assert.equal(ne.zone16, 'NE');
  assert.equal(ne.bearingDeg, 45);

  // Bottom-right = Southeast (135°)
  const se = resolveVastuDirection(0.85, 0.85, center, 0);
  assert.equal(se.zone8, 'SE');
  assert.equal(se.zone16, 'SE');
  assert.equal(se.bearingDeg, 135);

  // Bottom-left = Southwest (225°)
  const sw = resolveVastuDirection(0.15, 0.85, center, 0);
  assert.equal(sw.zone8, 'SW');
  assert.equal(sw.zone16, 'SW');
  assert.equal(sw.bearingDeg, 225);

  // Within Brahmasthana radius (< 0.13) = CENTER
  const ctr = resolveVastuDirection(0.54, 0.48, center, 0);
  assert.equal(ctr.zone8, 'CENTER');
  assert.equal(ctr.zone16, 'CENTER');
  assert.equal(ctr.bearingDeg, null);
});

test('resolveVastuDirection rotates compass bearings properly when True North is calibrated off-axis', () => {
  const center = { x: 0.5, y: 0.5 };

  // If True North points RIGHT on the plan (northAngleDeg = 90°),
  // a point directly RIGHT of center (0.9, 0.5) must be True North (0°, zone8 = 'N'),
  // and a point straight UP of center (0.5, 0.1) must be West (270°, zone8 = 'W').
  const rightPoint = resolveVastuDirection(0.9, 0.5, center, 90);
  assert.equal(rightPoint.zone8, 'N');
  assert.equal(rightPoint.bearingDeg, 0);

  const topPoint = resolveVastuDirection(0.5, 0.1, center, 90);
  assert.equal(topPoint.zone8, 'W');
  assert.equal(topPoint.bearingDeg, 270);

  // If True North points DOWN (180°), top of plan is South (180°)
  const flipped = resolveVastuDirection(0.5, 0.1, center, 180);
  assert.equal(flipped.zone8, 'S');
  assert.equal(flipped.bearingDeg, 180);

  // Normalization wraps negative and >=360 angles cleanly
  assert.equal(normalizeCompassDeg(-30), 330);
  assert.equal(normalizeCompassDeg(725), 5);
});

test('evaluateVastuFloorPlan scores classical placements and keeps remedies strictly non-structural first', () => {
  const res = evaluateVastuFloorPlan({
    northAngleDeg: 0,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 'w1', type: 'water_underground', label: 'NE Water', x: 0.84, y: 0.16 },
      { id: 'k1', type: 'kitchen', label: 'SE Kitchen', x: 0.84, y: 0.84 },
      { id: 'b1', type: 'master_bedroom', label: 'SW Master', x: 0.16, y: 0.84 },
      { id: 't1', type: 'toilet_bath', label: 'NE Toilet', x: 0.82, y: 0.18 },
    ],
    safetyFlags: NO_HAZARDS,
  });

  assert.equal(res.safetyOverrideActive, false);
  const byId = new Map(res.markerEvaluations.map((m) => [m.id, m]));
  assert.equal(byId.get('w1')?.verdict, 'Auspicious');
  assert.equal(byId.get('k1')?.verdict, 'Auspicious');
  assert.equal(byId.get('b1')?.verdict, 'Auspicious');
  assert.equal(byId.get('t1')?.verdict, 'Imbalanced');

  // Strict non-structural-first and monotonic tier ordering (Tier 0 <= 1 <= 2 <= 3 <= 4)
  assert.ok(res.remedies.length >= 3, 'Expected tiered remedies for imbalanced NE toilet');
  let seenStructural = false;
  for (let i = 0; i < res.remedies.length; i += 1) {
    const r = res.remedies[i];
    if (i > 0) {
      assert.ok(
        res.remedies[i - 1].tier <= r.tier,
        `Remedies out of ascending tier order at index ${i}`,
      );
    }
    if (r.isStructural) {
      seenStructural = true;
      assert.equal(r.tier, 4, 'Structural reference must strictly live in Tier 4');
    } else {
      assert.equal(seenStructural, false, 'Non-structural remedy must never follow structural ref');
    }
  }
});

test('Hard Safety Override unconditionally overrides Vastu rules and suppresses structural demolition refs', () => {
  const res = evaluateVastuFloorPlan({
    northAngleDeg: 0,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 'e1', type: 'fire_exit', label: 'Rear Exit', x: 0.85, y: 0.15 },
      { id: 'k1', type: 'kitchen', label: 'SE Kitchen', x: 0.84, y: 0.84 },
      { id: 't1', type: 'toilet_bath', label: 'Center Bath', x: 0.5, y: 0.52 },
    ],
    safetyFlags: {
      blockedFireEgress: true,
      poorKitchenVentilation: true,
      loadBearingWallConflict: true,
      blockedDaylightAirflow: false,
      electricalWaterHazard: false,
    },
  });

  assert.equal(res.safetyOverrideActive, true);
  assert.equal(res.overallVerdict, 'Safety Action Required First');
  assert.equal(res.activeSafetyHazards.length, 3);
  assert.equal(res.brahmasthanaStatus, 'Safety / Heavy Load Alert');

  // Even a classically "SE" kitchen must be overridden when gas ventilation is unsafe —
  // AND its pure directional alignment score stays preserved separately!
  const kitchenEval = res.markerEvaluations.find((m) => m.id === 'k1');
  assert.equal(kitchenEval?.verdict, 'Safety Override Active');
  assert.equal(kitchenEval?.directionalVerdict, 'Auspicious');
  assert.equal(kitchenEval?.directionalScore, 92);
  assert.ok(kitchenEval?.safetyOverrideNote?.includes('HARD SAFETY OVERRIDE'));

  // Tier 0 safety overrides must strictly lead remedies
  assert.equal(res.remedies[0].tier, 0);
  assert.equal(res.remedies[1].tier, 0);
  assert.equal(res.remedies[2].tier, 0);

  // When loadBearingWallConflict is checked, Tier 4 structural reference is suppressed completely
  assert.equal(
    res.remedies.some((r) => r.isStructural),
    false,
    'Structural reference should be suppressed when load-bearing conflict is active',
  );
});

test('All built-in VASTU_PRESETS evaluate cleanly and natal chart harmony attaches when Ascendant is provided', () => {
  for (const preset of VASTU_PRESETS) {
    const res = evaluateVastuFloorPlan({
      northAngleDeg: preset.northAngleDeg,
      center: preset.center,
      markers: preset.markers,
      safetyFlags: preset.safetyFlags,
      ascendant: {
        longitude: 135.4,
        signIndex: 4,
        signName: 'Leo',
        sanskritSign: 'Simha',
        degreeInSign: 15.4,
        degreeFormatted: "15°24'00\"",
        nakshatraName: 'Purva Phalguni',
        nakshatraLord: 'Venus',
        pada: 1,
        navamshaSignIndex: 4,
        navamshaSignName: 'Leo',
        mcLongitude: 45.2,
      },
    });
    assert.equal(res.markerEvaluations.length, preset.markers.length);
    assert.equal(res.elementBalance.length, 5);
    assert.ok(res.personalChartHarmony);
    assert.equal(res.personalChartHarmony?.lagnaSign, 'Leo');
    assert.equal(res.personalChartHarmony?.primaryElement, 'Fire (Agni)');
  }
});

test('Batch 1: 16-zone toilet scoring distinguishes SSW (Disposal) from SW (Stability) and NE (Clarity)', () => {
  const res = evaluateVastuFloorPlan({
    northAngleDeg: 0,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 't-ssw', type: 'toilet_bath', label: 'SSW Bath', x: 0.34, y: 0.88 }, // ~202.5° SSW
      { id: 't-wnw', type: 'toilet_bath', label: 'WNW Bath', x: 0.12, y: 0.34 }, // ~292.5° WNW
      { id: 't-ne', type: 'toilet_bath', label: 'NE Bath', x: 0.85, y: 0.15 }, // 45° NE
      { id: 't-sw', type: 'toilet_bath', label: 'SW Bath', x: 0.15, y: 0.85 }, // 225° SW
    ],
    safetyFlags: NO_HAZARDS,
  });

  const byId = new Map(res.markerEvaluations.map((m) => [m.id, m]));
  assert.equal(byId.get('t-ssw')?.zone16, 'SSW');
  assert.equal(byId.get('t-ssw')?.directionalVerdict, 'Auspicious');
  assert.equal(byId.get('t-wnw')?.zone16, 'WNW');
  assert.equal(byId.get('t-wnw')?.directionalVerdict, 'Auspicious');
  assert.equal(byId.get('t-ne')?.directionalVerdict, 'Imbalanced');
  assert.equal(byId.get('t-sw')?.directionalVerdict, 'Imbalanced');

  // Remedy grouping must include BOTH imbalanced toilets instead of silently dropping the 2nd!
  const tier1Toilet = res.remedies.find((r) => r.id === 'tier1-toilet_bath');
  assert.ok(tier1Toilet);
  assert.ok(tier1Toilet!.relatedZone.includes('NE Bath'));
  assert.ok(tier1Toilet!.relatedZone.includes('SW Bath'));
});

test('Batch 1: 32-Pada Dwara resolves classical auspicious and caution entrance padas accurately', () => {
  const n4 = resolveEntrancePada32(354);
  const n5 = resolveEntrancePada32(4);
  const e3 = resolveEntrancePada32(72); // offset -18° -> t = 0.338 -> E3 (Jayanta)
  const e4 = resolveEntrancePada32(84);
  const s4 = resolveEntrancePada32(174);
  const w4 = resolveEntrancePada32(264);
  const s8 = resolveEntrancePada32(220);

  assert.equal(n4?.code, 'N4');
  assert.equal(n4?.deity, 'Bhallata');
  assert.equal(n4?.quality, 'Auspicious');
  assert.equal(n5?.code, 'N5');
  assert.equal(n5?.deity, 'Soma');
  assert.equal(e3?.code, 'E3');
  assert.equal(e4?.code, 'E4');
  assert.equal(s4?.code, 'S4');
  assert.equal(w4?.code, 'W4');
  assert.equal(s8?.code, 'S8');
  assert.equal(s8?.quality, 'Caution');
});

test('Batch 1: rectangular plot dimensions adjust bearings and proximity alerts catch electrical/septic conflicts', () => {
  const center = { x: 0.5, y: 0.5 };
  const sq = resolveVastuDirection(0.8, 0.2, center, 0, { width: 40, length: 40, unit: 'ft' });
  const rect = resolveVastuDirection(0.8, 0.2, center, 0, { width: 20, length: 80, unit: 'ft' });
  assert.equal(sq.bearingDeg, 45);
  assert.ok(rect.bearingDeg !== null && rect.bearingDeg < 20, `Expected narrower bearing on 20x80 plot, got ${rect.bearingDeg}`);

  const proxRes = evaluateVastuFloorPlan({
    northAngleDeg: 0,
    center,
    markers: [
      { id: 'w1', type: 'water_underground', label: 'NE Sump', x: 0.8, y: 0.2 },
      { id: 'e1', type: 'electrical_panel', label: 'Meter Board', x: 0.76, y: 0.22 },
      { id: 'sp1', type: 'septic_tank', label: 'Septic Pit', x: 0.7, y: 0.25 },
    ],
    safetyFlags: NO_HAZARDS,
  });

  assert.equal(proxRes.safetyOverrideActive, true);
  assert.equal(proxRes.proximityAlerts.length, 2);
  assert.ok(proxRes.remedies.some((r) => r.tier === 0 && r.title.includes('Electrical–Water')));
  assert.ok(proxRes.remedies.some((r) => r.tier === 0 && r.title.includes('Septic–Sump')));
  assert.equal(proxRes.zone16Balance.length, 16);
});

test('Batch 2: 9x9 Paramashayika Mandala covers 81 cells with exactly 45 unique Devtas', () => {
  assert.equal(MANDALA_9X9_DEVTA_GRID.length, 9);
  const seen = new Set<string>();
  for (const row of MANDALA_9X9_DEVTA_GRID) {
    assert.equal(row.length, 9);
    for (const id of row) {
      assert.ok(VASTU_DEVTAS_45[id], `Missing Devta metadata for ${id}`);
      seen.add(id);
    }
  }
  assert.equal(seen.size, 45);
});

test('Batch 2: Marma diagonal check, Ayadi Shadvarga remainders, and Bhoomi Pariksha findings', () => {
  const res = evaluateVastuFloorPlan({
    northAngleDeg: 0,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 'ctr-st', type: 'staircase', label: 'Center Stairs', x: 0.52, y: 0.51 },
      { id: 'diag-wc', type: 'toilet_bath', label: 'NW-SE Diag Bath', x: 0.3, y: 0.3 },
      { id: 'clear-bed', type: 'master_bedroom', label: 'SW Bed', x: 0.2, y: 0.8 },
    ],
    safetyFlags: NO_HAZARDS,
  });

  const marma = evaluateMarmaDiagonals(res.markerEvaluations, { x: 0.5, y: 0.5 });
  assert.equal(marma.length, 2);
  assert.equal(marma.find((a) => a.markerId === 'ctr-st')?.kind, 'Mahamarma (Center Intersection)');
  assert.equal(marma.find((a) => a.markerId === 'diag-wc')?.kind, 'Primary Diagonal (NE–SW / NW–SE)');

  const ayadiFt = computeAyadiShadvarga({ width: 30, length: 45, unit: 'ft' });
  assert.equal(ayadiFt.widthHasta, 20);
  assert.equal(ayadiFt.lengthHasta, 30);
  assert.ok(ayadiFt.aya.value >= 1 && ayadiFt.aya.value <= 12);
  assert.ok(ayadiFt.vyaya.value >= 1 && ayadiFt.vyaya.value <= 10);
  assert.ok(ayadiFt.yoni.value >= 1 && ayadiFt.yoni.value <= 8);
  assert.ok(ayadiFt.nakshatra.index >= 1 && ayadiFt.nakshatra.index <= 27);
  assert.ok(ayadiFt.vara.index >= 1 && ayadiFt.vara.index <= 7);
  assert.ok(ayadiFt.tithi.value >= 1 && ayadiFt.tithi.value <= 30);
  assert.ok(ayadiFt.ayus >= 1 && ayadiFt.ayus <= 100);

  const site = evaluateBhoomiPariksha({
    slopeDir: 'ne_n_e',
    veethiShoola: 's_sw_w',
    waterNearby: 'ne_n_e',
    tallMassNearby: 'sw_s_w',
  });
  assert.equal(site.length, 4);
  assert.equal(site.find((f) => f.label.includes('Road Hit'))?.status, 'Attention Needed');
});

test('Batch 3: Astro-Vastu computes Navagraha rows, SAV directional triads, Dasha zone highlight & solar cycle', () => {
  const evalRes = evaluateVastuFloorPlan({
    northAngleDeg: 0,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 'w1', type: 'water_underground', label: 'NE Sump', x: 0.85, y: 0.15 },
      { id: 'b1', type: 'master_bedroom', label: 'SW Master', x: 0.15, y: 0.85 },
      { id: 'k1', type: 'kitchen', label: 'SE Kitchen', x: 0.85, y: 0.85 },
    ],
    safetyFlags: NO_HAZARDS,
  });

  const mockCalc = {
    ascendant: { signIndex: 6, signName: 'Libra' }, // Libra Lagna -> Saturn is Yogakaraka!
    planets: [
      { id: 'Sun', signIndex: 4, signName: 'Leo', wholeSignHouse: 11, dignity: 'Own', isRetrograde: false, isCombust: false },
      { id: 'Jupiter', signIndex: 3, signName: 'Cancer', wholeSignHouse: 10, dignity: 'Exalted', isRetrograde: false, isCombust: false },
      { id: 'Saturn', signIndex: 11, signName: 'Pisces', wholeSignHouse: 6, dignity: 'Neutral', isRetrograde: true, isCombust: false },
      { id: 'Rahu', signIndex: 10, signName: 'Aquarius', wholeSignHouse: 5, dignity: 'Neutral', isRetrograde: true, isCombust: false },
    ],
    phase2: {
      ashtakavarga: {
        sarva: { signs: [30, 26, 28, 32, 31, 25, 27, 29, 30, 24, 27, 28], total: 337 },
      },
      shadbala: [
        { planet: 'Sun', ratio: 1.35 },
        { planet: 'Jupiter', ratio: 1.25 },
        { planet: 'Saturn', ratio: 0.78 },
      ],
    },
    vimshottari: {
      mahadashas: [
        {
          lord: 'Jupiter',
          level: 'maha',
          startDateIso: '2020-01-01',
          endDateIso: '2036-01-01',
          durationDays: 5844,
          isActiveNow: true,
          children: [
            {
              lord: 'Saturn',
              level: 'antar',
              startDateIso: '2025-01-01',
              endDateIso: '2028-01-01',
              durationDays: 1095,
              isActiveNow: true,
            },
          ],
        },
      ],
    },
  } as unknown as CalculationResult;

  const report = buildAstroVastuReport({
    calcResult: mockCalc,
    markerEvaluations: evalRes.markerEvaluations,
    referenceDateIso: '2026-12-26',
  });

  assert.equal(report.navagrahaRows.length, 4);
  const jupRow = report.navagrahaRows.find((r) => r.planet === 'Jupiter');
  assert.equal(jupRow?.zone, 'NE');
  assert.equal(jupRow?.chartTone, 'Strong');
  assert.equal(jupRow?.floorPlanMarkers[0]?.label, 'NE Sump');

  // Functional role & Rahu dispositor check
  const satRow = report.navagrahaRows.find((r) => r.planet === 'Saturn');
  assert.equal(satRow?.functionalRole, 'Yogakaraka');
  const rahuRow = report.navagrahaRows.find((r) => r.planet === 'Rahu');
  assert.ok(rahuRow?.dispositorNote?.includes('Saturn'));

  // Zero double-counting of NE Sump across primary SAV triads
  assert.equal(report.savDirections.length, 4);
  const east = report.savDirections.find((d) => d.direction === 'East');
  const north = report.savDirections.find((d) => d.direction === 'North');
  assert.equal(east?.savTotal, 91); // 30 + 31 + 30
  assert.equal(east?.tier, 'Strongest');
  assert.equal(east?.markersInDirection.length, 0);
  assert.equal(north?.markersInDirection.length, 0);
  assert.ok(east?.adjacentCornerMarkers.some((m) => m.includes('NE Sump')));
  assert.ok(north?.adjacentCornerMarkers.some((m) => m.includes('NE Sump')));

  // 12-Rashi × 16-Zone Kaal Purusha map
  assert.equal(report.rashiZone16Rows.length, 12);
  assert.equal(report.rashiZone16Rows.find((r) => r.signName === 'Libra')?.houseFromLagna, 1);

  // Dec 26 falls in Dhanurmas (Sun in Sagittarius), NOT Awake!
  assert.equal(report.vastuPurushaCycle.isKharmas, true);
  assert.ok(report.vastuPurushaCycle.state.startsWith('Kharmas'));

  // Ephemeris Capricorn Sun sign switches cleanly to Awake
  const capReport = buildAstroVastuReport({
    calcResult: mockCalc,
    markerEvaluations: evalRes.markerEvaluations,
    referenceDateIso: '2027-01-20',
    transitSunSignIndex: 9,
  });
  assert.equal(capReport.vastuPurushaCycle.isKharmas, false);
  assert.ok(capReport.vastuPurushaCycle.state.startsWith('Awake'));

  assert.equal(report.activeDasha?.mdLord, 'Jupiter');
  assert.equal(report.activeDasha?.adLord, 'Saturn');
  assert.equal(report.activeDasha?.highlightedZone, 'NE');

  const diag = computeAstroVastuDiagnostics({
    calcResult: {
      ...mockCalc,
      phase2: {
        ...mockCalc.phase2,
        ashtakavarga: {
          ...mockCalc.phase2.ashtakavarga,
          bhinna: {
            Sun: { signs: [6, 4, 3, 5, 6, 4, 2, 4, 5, 3, 4, 2], total: 48 },
            Moon: { signs: [5, 4, 4, 6, 4, 3, 5, 3, 4, 4, 4, 3], total: 49 },
            Mars: { signs: [4, 3, 5, 2, 4, 3, 2, 5, 4, 3, 2, 2], total: 39 },
            Mercury: { signs: [5, 5, 6, 4, 4, 5, 5, 4, 4, 4, 4, 4], total: 54 },
            Jupiter: { signs: [6, 5, 4, 6, 5, 4, 4, 5, 6, 3, 4, 4], total: 56 },
            Venus: { signs: [4, 5, 5, 4, 4, 3, 5, 4, 5, 4, 4, 5], total: 52 },
            Saturn: { signs: [3, 4, 4, 2, 3, 4, 5, 3, 3, 4, 2, 2], total: 39 },
          },
        },
      },
    } as unknown as CalculationResult,
    markerEvaluations: [
      ...evalRes.markerEvaluations,
      {
        id: 'dsk1',
        type: 'work_desk',
        typeLabel: 'Home Office / Work Desk',
        label: 'Study Desk',
        x: 0.85,
        y: 0.15,
        bearingDeg: 45,
        zone8: 'NE',
        zone16: 'NE',
        zoneName: 'Northeast',
        zone16Attribute: 'Clarity & Wisdom',
        element: 'Water (Jala)',
        verdict: 'Acceptable',
        directionalVerdict: 'Acceptable',
        score: 74,
        directionalScore: 74,
        idealZones: ['N', 'E', 'W'],
        idealZones16: ['N', 'ENE', 'E', 'WSW', 'W'],
        entrancePada32: null,
        rationale: 'Test',
        safetyOverrideNote: null,
        citation: 'Test',
      },
    ],
    referenceDateIso: '2026-12-26',
  });
  assert.equal(diag.dashaCompass.length, 2);
  assert.equal(diag.dashaCompass[0].lord, 'Jupiter');
  assert.equal(diag.dashaCompass[0].occupiedZone, 'NW');
  assert.equal(diag.goalActivators.length, 5);
  assert.equal(diag.bavDirectionalPeaks.length, 7);

  const extended = computeAstroVastuExtended({
    calcResult: {
      ...mockCalc,
      planets: [
        ...mockCalc.planets,
        { id: 'Moon', signIndex: 11, signName: 'Pisces', wholeSignHouse: 6, dignity: 'Neutral', isRetrograde: false, isCombust: false },
      ],
      phase2: {
        ...mockCalc.phase2,
        shadbala: [
          { planet: 'Sun', ratio: 1.35, digBala: 48.2 },
          { planet: 'Jupiter', ratio: 1.25, digBala: 55.4 },
          { planet: 'Saturn', ratio: 0.78, digBala: 20.1 },
        ],
        vargas: {
          D4: {
            lagnaSignIndex: 0,
            lagnaSignName: 'Aries',
            planets: {
              Moon: { signIndex: 3, signName: 'Cancer', house: 4 },
            },
          },
        },
      },
    } as unknown as CalculationResult,
    markerEvaluations: evalRes.markerEvaluations,
    diagnostics: diag,
    safetyOverrideActive: false,
    referenceDateIso: '2026-12-26',
    transitPlanets: [
      { id: 'Saturn', signIndex: 11, signName: 'Pisces', isRetrograde: false },
      { id: 'Jupiter', signIndex: 3, signName: 'Cancer', isRetrograde: true },
    ] as any,
  });

  assert.equal(extended.liveTransits.length, 2);
  assert.ok(extended.liveTransits.find((t) => t.planet === 'Saturn')?.specialPhase?.includes('Sade Sati'));
  assert.equal(extended.d4Harmony?.d4LagnaSign, 'Aries');
  assert.equal(extended.headRotation.headDirection, 'North'); // Dec 26 = Sagittarius (Winter)
  assert.equal(extended.digBalaDishaShoola.digBalaWinners[0].planet, 'Jupiter');
  assert.ok(extended.top5Checklist.length >= 2 && extended.top5Checklist.length <= 5);
});

test('Custom Blueprint Generator handles 1-6 bedrooms, 1-4 floors, and 3 switchable layouts', () => {
  for (const layout of BLUEPRINT_LAYOUTS) {
    for (let bedrooms = 1; bedrooms <= 6; bedrooms += 1) {
      for (let floors = 1; floors <= 4; floors += 1) {
        const plans = generateCustomBlueprint({ bedrooms, floors, layoutId: layout.id });
        assert.equal(plans.length, floors);

        let totalBedMarkers = 0;
        for (const fl of plans) {
          assert.ok(fl.rooms.length >= 2, `Expected rooms on floor ${fl.floorIndex}`);
          for (const r of fl.rooms) {
            assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0);
            assert.ok(r.x + r.w <= 1.005, `Room ${r.id} exceeds width`);
            assert.ok(r.y + r.h <= 1.005, `Room ${r.id} exceeds height`);
          }
          totalBedMarkers += fl.markers.filter(
            (m) => m.type === 'master_bedroom' || m.type === 'guest_bedroom',
          ).length;
        }
        assert.equal(totalBedMarkers, bedrooms, `${layout.id} ${bedrooms}BHK ${floors}F bedroom mismatch`);
        assert.ok(plans[0].markers.some((m) => m.type === 'main_entrance'));
        if (floors > 1) {
          assert.ok(plans[0].markers.some((m) => m.type === 'staircase'));
          assert.ok(plans[floors - 1].markers.some((m) => m.type === 'water_overhead'));
        }
      }
    }
  }

  assert.equal(nextBlueprintLayoutId('classic_vastu'), 'open_courtyard');
  assert.equal(nextBlueprintLayoutId('open_courtyard'), 'linear_duplex');
  assert.equal(nextBlueprintLayoutId('linear_duplex'), 'classic_vastu');
});
