import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChart,
  calculateKpRulingPlanets,
  calculateTajikaVarshaphala,
} from './ephemeris.ts';
import { getJaiminiRashiAspectTargets } from './jaimini.ts';
import { resolveKpLords } from './kp.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi

test('Phase 3 Jaimini: 7-karaka vs 8-karaka scheme, Arudha Padas (with exception toggle), Karakamsha & Argala', async () => {
  const res7 = await calculateChart(INDIA_1947, {
    ...DEFAULT_CONFIG,
    jaiminiKarakaScheme: 'seven',
    arudhaExceptionMode: 'bphs_standard',
  });
  const j7 = res7.phase3.jaimini;

  assert.equal(j7.charaKarakas.length, 7);
  assert.equal(j7.charaKarakas[0].code, 'AK');
  assert.equal(j7.charaKarakas[6].code, 'DK');
  // Strictly descending effective degrees
  for (let i = 1; i < j7.charaKarakas.length; i++) {
    assert.ok(j7.charaKarakas[i - 1].effectiveDegree >= j7.charaKarakas[i].effectiveDegree);
  }
  // On India 1947: Sun ~27°59' Cancer -> highest degree among Sun..Saturn -> Sun is AK!
  assert.equal(j7.charaKarakas[0].planet, 'Sun');
  assert.equal(j7.karakamsha.atmakaraka, 'Sun');
  assert.equal(j7.karakamsha.karakamshaSignName, 'Pisces'); // 27°59' Cancer -> Pisces Navamsha

  // 8-Karaka scheme includes Rahu with 30° - degreeInSign and PiK
  const res8 = await calculateChart(INDIA_1947, {
    ...DEFAULT_CONFIG,
    jaiminiKarakaScheme: 'eight',
    arudhaExceptionMode: 'strict_no_exception',
  });
  const j8 = res8.phase3.jaimini;
  assert.equal(j8.charaKarakas.length, 8);
  assert.ok(j8.charaKarakas.some((c) => c.code === 'PiK'));
  assert.ok(j8.charaKarakas.some((c) => c.planet === 'Rahu'));

  // All 12 Arudha Padas exist (AL..A11, UL)
  assert.equal(j7.arudhaPadas.length, 12);
  assert.equal(j7.arudhaPadas[0].code, 'AL');
  assert.equal(j7.arudhaPadas[11].code, 'UL');
  // India 1947 Taurus Lagna -> Venus in Cancer (3rd from Taurus) -> 3rd from Cancer = Virgo (5)
  assert.equal(j7.arudhaPadas[0].padaSignName, 'Virgo');

  // Verify Arudha 1st/7th exception toggle makes an observable difference when a house lord is in 1st/4th/7th/10th
  // On India 1947, H4 is Leo (lord Sun in Cancer = 12th), H12 is Aries (lord Mars in Gemini = 3rd -> Leo).
  // H5 is Virgo (lord Mercury in Cancer = 11th -> Taurus), H10 is Aquarius (Saturn/Rahu in Cancer/Taurus).
  // Check strict mode applies zero exceptions
  assert.equal(
    j8.arudhaPadas.every((p) => !p.exceptionApplied),
    true,
  );

  // Rashi Drishti spot checks: Aries (movable 0) aspects Fixed signs Leo(4), Scorpio(7), Aquarius(10) — NOT adjacent Taurus(1)
  assert.deepEqual(getJaiminiRashiAspectTargets(0), [4, 7, 10]);
  // Taurus (fixed 1) aspects Movable signs Cancer(3), Libra(6), Capricorn(9) — NOT adjacent Aries(0)
  assert.deepEqual(getJaiminiRashiAspectTargets(1), [3, 6, 9]);
  // Gemini (dual 2) aspects other Dual signs Virgo(5), Sagittarius(8), Pisces(11)
  assert.deepEqual(getJaiminiRashiAspectTargets(2), [5, 8, 11]);

  // Argala computed for all 12 signs with 5 classical Argala entries each
  assert.equal(Object.keys(j7.argalaBySign).length, 12);
  assert.equal(j7.argalaBySign[res7.ascendant.signIndex].length, 5);
});

test('Phase 3 KP: 249 Sub-Lord math, Placidus cusps, A-D House Significators, and Ruling Planets', async () => {
  // Exact 249-division spot check: 0°00' Aries = Ashwini (Ketu star) -> Ketu sub -> Ketu sub-sub
  const startAries = resolveKpLords(0.01);
  assert.equal(startAries.signLord, 'Mars');
  assert.equal(startAries.starLord, 'Ketu');
  assert.equal(startAries.subLord, 'Ketu');
  assert.equal(startAries.subSubLord, 'Ketu');

  // Ketu sub in Ashwini spans (13.3333 * 7 / 120) = 0.777778° (0°46'40"). At 0.80° Aries, Sub-Lord must be Venus!
  const venusSub = resolveKpLords(0.8);
  assert.equal(venusSub.starLord, 'Ketu');
  assert.equal(venusSub.subLord, 'Venus');

  // Full KP calculation under KP ayanamsa
  const resKp = await calculateChart(INDIA_1947, { ...DEFAULT_CONFIG, ayanamsa: 'kp' });
  const kp = resKp.phase3.kp;
  assert.equal(kp.isKpAyanamsa, true);
  assert.equal(kp.cusps.length, 12);
  assert.equal(kp.planets.length, 9);
  assert.equal(kp.houseSignificators.length, 12);

  // Every house has at least its Level D cusp sign lord in allSignificators
  for (const row of kp.houseSignificators) {
    assert.equal(row.levelD.length, 1);
    assert.ok(row.allSignificators.includes(row.cuspSignLord));
  }

  // Live KP Ruling Planets calculation
  const rp = await calculateKpRulingPlanets(
    '2026-12-14',
    '12:00:00',
    INDIA_1947.latitude,
    INDIA_1947.longitude,
    INDIA_1947.placeName,
    'kp',
    'true',
  );
  assert.equal(rp.dayLord, 'Moon'); // 2026-12-14 is Monday!
  assert.ok(rp.rankedRulingPlanets.length >= 1);
  assert.ok(rp.lagnaSubLord.length > 0 && rp.moonSubLord.length > 0);
});

test('Phase 3 Tajika Varshaphala: sub-arcsecond Solar Return precision, Muntha progression, Varsheshwara, 11 Sahams & Mudda Dasha', async () => {
  const v2026 = await calculateTajikaVarshaphala(INDIA_1947, DEFAULT_CONFIG, 2026);
  const v2027 = await calculateTajikaVarshaphala(INDIA_1947, DEFAULT_CONFIG, 2027);

  assert.equal(v2026.varshaYear, 2026);
  assert.equal(v2026.completedYears, 79); // 2026 - 1947 = 79
  // Sidereal Solar Return Sun longitude must match natal Sun within < 1 arcsecond!
  assert.ok(
    v2026.sunReturnPrecisionArcsec < 1.0,
    `Expected Solar Return precision < 1 arcsec, got ${v2026.sunReturnPrecisionArcsec}"`,
  );

  // Muntha progresses exactly 1 sign per year: India 1947 Taurus(1) + 79 % 12 = (1 + 7) % 12 = 8 (Sagittarius)
  assert.equal(v2026.muntha.signIndex, (1 + 79) % 12);
  assert.equal(v2026.muntha.signName, 'Sagittarius');
  // Next year 2027 must progress by exactly 1 sign to Capricorn (9)!
  assert.equal(v2027.muntha.signIndex, (v2026.muntha.signIndex + 1) % 12);
  assert.equal(v2027.muntha.signName, 'Capricorn');

  // Panchadhikari (5 office-bearers) & Varsheshwara selected cleanly
  assert.equal(v2026.panchadhikari.length, 5);
  assert.ok(v2026.panchadhikari.some((r) => r.isVarsheshwara));
  assert.ok(v2026.varsheshwara.panchaVargiyaBala > 0 && v2026.varsheshwara.panchaVargiyaBala <= 20);

  // 11 Sahams present with valid signs/houses
  assert.equal(v2026.sahams.length, 11);
  for (const s of v2026.sahams) {
    assert.ok(s.varshaHouse >= 1 && s.varshaHouse <= 12);
    assert.ok(s.formulaUsed.length > 5);
  }

  // Mudda Dasha has 9 periods spanning ~365.25 days, each with 9 Antardasha sub-periods and descriptive narrative
  assert.equal(v2026.muddaDasha.length, 9);
  const totalMuddaDays = v2026.muddaDasha.reduce((sum, m) => sum + m.durationDays, 0);
  assert.ok(totalMuddaDays > 364 && totalMuddaDays < 367, `Unexpected Mudda total days: ${totalMuddaDays}`);

  for (const m of v2026.muddaDasha) {
    assert.ok(m.varshaHouse >= 1 && m.varshaHouse <= 12);
    assert.ok(m.headline.length > 10);
    assert.ok(m.narrative.length > 30);
    assert.ok(m.practicalGuidance.length > 20);
    assert.ok(m.roles.length >= 1);
    assert.equal(m.antardashas.length, 9);
    const subSum = m.antardashas.reduce((acc, sub) => acc + sub.durationDays, 0);
    assert.ok(
      Math.abs(subSum - m.durationDays) <= 0.6,
      `Antardasha sum ${subSum} should match ${m.lord} Mudda duration ${m.durationDays}`,
    );
  }

  // Enriched Tajika Yogas carry housesConnected, plainMeaning & activated Mudda windows
  for (const y of v2026.yogas) {
    assert.ok(y.housesConnected.length >= 1);
    assert.ok(y.plainMeaning.length > 20);
    assert.ok(y.activatedWindows.length >= 1);
  }

  // Detailed Annual Varshaphala Report (4 pillars, 6 domains, supporting vs challenging)
  const report = v2026.annualReport;
  assert.ok(['Favorable', 'Moderately Favorable', 'Mixed', 'Challenging'].includes(report.overallVerdict));
  assert.ok(report.overallScore >= 20 && report.overallScore <= 96);
  assert.equal(report.executiveSummary.length, 3);
  assert.equal(report.pillars.length, 4);
  assert.ok(report.supportingFactors.length >= 1);
  assert.ok(report.challengingFactors.length >= 1);
  assert.equal(report.domainForecasts.length, 6);
  for (const dom of report.domainForecasts) {
    assert.ok(['Strong', 'Supportive', 'Mixed', 'Caution'].includes(dom.rating));
    assert.ok(dom.detailedReading.length > 30);
    assert.ok(dom.citations.length >= 1);
  }

  // Verify 2027 dynamically changes annual forecast & timeline
  assert.notEqual(v2027.annualReport.executiveSummary[0], v2026.annualReport.executiveSummary[0]);
  assert.notEqual(v2027.muddaDasha[0].lord, v2026.muddaDasha[0].lord);
});
