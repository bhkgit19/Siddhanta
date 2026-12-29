import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateDashaPeriodPrediction } from './ephemeris.ts';
import { evaluateSpecialLagnaDashaTransits } from './specialLagnaTransits.ts';
import { buildBphsDashaAnalysis } from './bphsDashaRules.ts';
import {
  type DashaLordTrajectoryInput,
  evaluateDashaAndTransitSensitivity,
  resolveSensitivePointsFromCalc,
} from './sensitivePoints.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { SIGNS, formatDms, getNakshatraInfo, getWholeSignHouse } from './parashari.ts';
import type {
  DashaKpStellarRow,
  DashaTransitPlanetInfo,
  PlanetId,
  TransitPlanetOverlay,
} from '../shared/types.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // Taurus Lagna! Saturn is Yogakaraka (Natural Malefic + Functional Benefic)

function makeTransitInfo(
  id: PlanetId,
  lon: number,
  lagnaSignIdx: number,
  moonSignIdx: number,
  isRetrograde = false,
): DashaTransitPlanetInfo {
  const norm = ((lon % 360) + 360) % 360;
  const signIndex = Math.floor(norm / 30) % 12;
  const nak = getNakshatraInfo(norm);
  return {
    id,
    longitude: norm,
    signIndex,
    signName: SIGNS[signIndex].english,
    degreeFormatted: formatDms(norm % 30).formatted,
    isRetrograde,
    nakshatraName: nak.nakshatraName,
    pada: nak.pada,
    kpSignLord: SIGNS[signIndex].lord,
    kpStarLord: nak.nakshatraLord,
    kpSubLord: 'Venus',
    houseFromLagna: getWholeSignHouse(signIndex, lagnaSignIdx),
    houseFromMoon: getWholeSignHouse(signIndex, moonSignIdx),
    bavBindus: 4,
    savBindus: 30,
    gocharaVerdict: 'Favorable',
    vedhaNote: null,
    sensitiveZoneHits: [],
  };
}

test('Special Lagna Dasha transits detect Same Sign, Cross-Sign Same Nakshatra, Peak ±2-3° Window, and reconcile Natural/Functional & Tara tensions', async () => {
  const natalChart = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const lagnaIdx = natalChart.ascendant.signIndex; // Taurus (1)
  const moonIdx = natalChart.planets.find((p) => p.id === 'Moon')!.signIndex;
  const sp = resolveSensitivePointsFromCalc(natalChart);

  // Inspect actual Special Lagnas on India 1947:
  // Hora Lagna (Aquarius ~2°43', Dhanishta P3)
  // Indu Lagna (Taurus ~3°59', Krittika P3 — note Krittika spans Aries 26°40'-30° and Taurus 0°-10°!)
  // Varnada Lagna (Aries ~7°43', Ashwini P3)
  const hora = natalChart.phase2.specialLagnas.find((s) => s.id === 'hora_lagna')!;
  const indu = natalChart.phase2.specialLagnas.find((s) => s.id === 'indu_lagna')!;
  assert.ok(hora && indu);

  // Place MD Saturn within 1.5° of Hora Lagna (Same Sign + Same Nakshatra + Tight Core ±2° Peak Window!)
  // Place AD Jupiter at 28.5° Aries (Aries, Krittika P1 -> DIFFERENT sign from Taurus Indu Lagna, but SAME NAKSHATRA Krittika!)
  const satLon = hora.longitude + 1.5;
  const jupLon = 28.5; // Krittika Pada 1 in Aries (cross-sign Same Nakshatra match with Indu Lagna in Taurus Krittika!)

  const planetLons: Record<PlanetId, number> = {
    Sun: 120,
    Moon: 140,
    Mars: 160,
    Mercury: 180,
    Jupiter: jupLon,
    Venus: 200,
    Saturn: satLon,
    Rahu: 240,
    Ketu: 60,
  };

  const transitPlanets: DashaTransitPlanetInfo[] = (Object.keys(planetLons) as PlanetId[]).map((pid) =>
    makeTransitInfo(pid, planetLons[pid], lagnaIdx, moonIdx, pid === 'Saturn'),
  );
  const transitOverlays: TransitPlanetOverlay[] = transitPlanets.map((tp) => ({
    ...tp,
    speedLongitude: tp.isRetrograde ? -0.05 : 0.2,
    nakshatraIndex: getNakshatraInfo(tp.longitude).nakshatraIndex,
    nakshatraLord: tp.kpStarLord,
    kakshyaLord: 'Saturn',
    kakshyaBinduPresent: true,
  }));

  const bphsAnalysis = buildBphsDashaAnalysis({
    natalChart,
    level: 'antar',
    mdPlanet: 'Saturn',
    adPlanet: 'Jupiter',
    pdPlanet: null,
    sdPlanet: null,
    transitOverlays,
    transitPlanets,
    transitDate: '2026-04-15',
  });

  const sensitivePointsEval = evaluateDashaAndTransitSensitivity({
    sp,
    mdPlanet: 'Saturn',
    adPlanet: 'Jupiter',
    natalPlanets: natalChart.planets,
    ashtakavarga: natalChart.phase2.ashtakavarga,
    transitPlanets: transitPlanets.map((tp) => ({
      id: tp.id,
      longitude: tp.longitude,
      isRetrograde: tp.isRetrograde,
    })),
    transitDateIso: '2026-04-15',
  });

  const kpStellarRows: DashaKpStellarRow[] = [
    {
      role: 'Mahadasha',
      lord: 'Saturn',
      rawLabel: 'Saturn',
      kpHouse: 3,
      ownedHouses: [9, 10],
      starLord: 'Mercury',
      starLordHouses: [2, 3, 5],
      subLord: 'Venus',
      subLordHouses: [1, 3, 6],
      combinedSignifiedHouses: [1, 2, 3, 5, 9, 10],
      parashariDignity: 'Enemy',
      transitSignName: 'Aquarius',
      transitHouseFromLagna: 10,
      transitSignLord: 'Saturn',
      transitStarLord: 'Mars',
      transitSubLord: 'Venus',
      isTransitRetrograde: true,
      summary: 'Saturn KP summary',
      nodeAgentNote: null,
    },
    {
      role: 'Antardasha',
      lord: 'Jupiter',
      rawLabel: 'Jupiter',
      kpHouse: 6,
      ownedHouses: [8, 11],
      starLord: 'Rahu',
      starLordHouses: [1, 6],
      subLord: 'Saturn',
      subLordHouses: [3, 9, 10],
      combinedSignifiedHouses: [6, 8, 11],
      parashariDignity: 'Enemy',
      transitSignName: 'Aries',
      transitHouseFromLagna: 12,
      transitSignLord: 'Mars',
      transitStarLord: 'Sun',
      transitSubLord: 'Venus',
      isTransitRetrograde: false,
      summary: 'Jupiter KP summary',
      nodeAgentNote: null,
    },
  ];

  const trajectories: DashaLordTrajectoryInput[] = [
    {
      dashaRole: 'Mahadasha',
      planet: 'Saturn',
      samples: [
        { dateIso: '2026-03-01', lon: hora.longitude - 5.0, isRetrograde: false },
        { dateIso: '2026-04-01', lon: hora.longitude - 2.2, isRetrograde: false },
        { dateIso: '2026-04-15', lon: hora.longitude + 1.5, isRetrograde: true },
        { dateIso: '2026-04-28', lon: hora.longitude + 0.4, isRetrograde: true },
        { dateIso: '2026-05-20', lon: hora.longitude + 4.5, isRetrograde: false },
      ],
    },
    {
      dashaRole: 'Antardasha',
      planet: 'Jupiter',
      samples: [
        { dateIso: '2026-04-10', lon: 28.0, isRetrograde: false },
        { dateIso: '2026-04-15', lon: 28.5, isRetrograde: false },
      ],
    },
  ];

  const evalRes = evaluateSpecialLagnaDashaTransits({
    natalChart,
    mdPlanet: 'Saturn',
    adPlanet: 'Jupiter',
    transitPlanets,
    dashaLordTrajectories: trajectories,
    bphsAnalysis,
    kpStellarRows,
    natalSensitivePoints: sp,
    sensitivePointsEval,
    transitDate: '2026-04-15',
  });

  // 1. Both MD Saturn -> Hora Lagna AND AD Jupiter -> Indu Lagna (cross-sign Same Nakshatra!) must trigger
  assert.equal(evalRes.hasLiveActivation, true);
  assert.equal(evalRes.hasLivePeakWindow, true);
  assert.ok(evalRes.scoreDelta >= -3 && evalRes.scoreDelta <= 6, 'Score delta must stay bounded as amplifier');

  const satHora = evalRes.activations.find(
    (a) => a.planet === 'Saturn' && a.specialLagnaId === 'hora_lagna',
  );
  assert.ok(satHora, 'Expected MD Saturn activation on Hora Lagna');
  assert.equal(satHora.status, 'Active Now');
  assert.equal(satHora.matchType, 'Same Sign & Same Nakshatra');
  assert.equal(satHora.isLivePeakWindow, true);
  assert.equal(satHora.liveOrbDeg, 1.5);
  assert.equal(satHora.peakWindows.length, 1);
  assert.equal(satHora.peakWindows[0].closestDateIso, '2026-04-28');
  assert.equal(satHora.peakWindows[0].isTightCore, true);
  assert.equal(satHora.peakWindows[0].hasRetrogradePass, true);

  // All 7 technical layers populated
  assert.ok(satHora.layers.d1NatalPromise.includes('Saturn'));
  assert.ok(satHora.layers.naturalVsFunctional.includes('Natural Malefic') && satHora.layers.naturalVsFunctional.includes('Yogakaraka'));
  assert.ok(satHora.layers.strengthAndAvastha.includes('Shadbala'));
  assert.ok(satHora.layers.divisionalSupport.includes('D-9'));
  assert.ok(satHora.layers.ashtakavargaAndGochara.includes('BAV'));
  assert.ok(satHora.layers.taraAndSensitivePoints.includes('Tara'));
  assert.ok(satHora.layers.kpAndDashaAlignment.includes('KP Star Lord'));

  // Explicit tension reconciliation: Yogakaraka Saturn (Functional Benefic / Natural Malefic) + Retrograde
  assert.ok(
    satHora.tensionReconciliations.some((t) => /Functional Benefic \/ Natural Malefic/i.test(t)),
    'Must explicitly reconcile Functional Benefic / Natural Malefic tension for Yogakaraka Saturn',
  );
  assert.ok(
    satHora.tensionReconciliations.some((t) => /Retrograde/i.test(t)),
    'Must explicitly flag Retrograde re-visitation tension',
  );

  // Cross-sign Same Nakshatra check: AD Jupiter in Aries Krittika -> Taurus Indu Lagna (Krittika)!
  const jupIndu = evalRes.activations.find(
    (a) => a.planet === 'Jupiter' && a.specialLagnaId === 'indu_lagna',
  );
  assert.ok(jupIndu, 'Expected cross-sign Same Nakshatra activation for AD Jupiter over Indu Lagna (Krittika)');
  assert.equal(jupIndu.matchType, 'Same Nakshatra');
  assert.ok(
    jupIndu.tensionReconciliations.some((t) => /Natural Benefic \/ Functional/i.test(t)),
    'Must reconcile Natural Benefic / Functional Malefic tension for Jupiter in Taurus Lagna',
  );

  // Verify Bhava Lagna is NOT included (strictly Hora, Ghatika, Indu, Varnada)
  assert.equal(
    evalRes.activations.some((a) => (a.specialLagnaId as string) === 'bhava_lagna'),
    false,
  );
});

test('Swa-Bhukti (MD == AD) deduplicates Special Lagna cards and end-to-end calculateDashaPeriodPrediction integrates cleanly without duplicate copy', async () => {
  const result = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'antar',
    mdLord: 'Saturn',
    adLord: 'Saturn',
    startDateIso: '2024-01-01',
    endDateIso: '2026-12-31',
    transitDate: '2024-02-15',
    transitTime: '12:00:00',
  });

  const slEval = result.specialLagnaTransitEval;
  assert.ok(slEval, 'specialLagnaTransitEval must be populated on DashaPeriodPredictionResult');
  assert.ok(slEval.checkedLords.length === 2);

  // During 2024-2026 Saturn transits Aquarius (India 1947 Hora Lagna = Aquarius 02°43'!)
  const horaAct = slEval.activations.find((a) => a.specialLagnaId === 'hora_lagna');
  assert.ok(horaAct, 'Expected Saturn transiting Aquarius Hora Lagna during 2024-2026 period');
  assert.equal(
    horaAct.dashaRole,
    'Mahadasha & Antardasha',
    'Swa-Bhukti must merge MD and AD into one deduplicated card',
  );

  // Zero duplicate copy check: executiveSummary must NOT duplicate narrativeInterpretation
  const joinedSummary = result.executiveSummary.join(' ');
  assert.equal(
    joinedSummary.includes(horaAct.narrativeInterpretation),
    false,
    'Narrative interpretation must not be duplicated inside executiveSummary',
  );

  // Ensure every activation id is unique
  const ids = new Set(slEval.activations.map((a) => a.id));
  assert.equal(ids.size, slEval.activations.length);
});
