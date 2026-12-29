import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChart,
  calculateDailyTiming,
  calculateTransitOverlay,
} from './ephemeris.ts';
import { computeVargaPlacement, VARGA_LIST } from './vargas.ts';
import {
  computeCharaDasha,
  computeChaturashitiSamaDasha,
  computeKalachakraDasha,
  getDashaSubPeriodTemplate,
} from './multiDasha.ts';
import { computeCompatibility } from './compatibility.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import type { SevenPlanetId, VargaId } from '../shared/types.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi
const NYC_1955 = REFERENCE_CHARTS[1]; // 1955-06-15 12:00:00 EDT New York

test('Shodashavarga & D-150: all 17 vargas compute cleanly with exact BPHS spot checks', async () => {
  const res = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const vargas = res.phase2.vargas;

  assert.equal(Object.keys(vargas).length, VARGA_LIST.length);
  for (const meta of VARGA_LIST) {
    const v = vargas[meta.id as VargaId];
    assert.ok(v, `Missing varga ${meta.id}`);
    assert.ok(v.lagnaSignIndex >= 0 && v.lagnaSignIndex <= 11);
    assert.ok(v.planets.Sun.house >= 1 && v.planets.Sun.house <= 12);
  }

  // Spot-check D-2 Hora (BPHS): Taurus (even sign 1) at ~7°45' (<15°) -> Cancer (3)
  assert.equal(vargas.D2.lagnaSignIndex, 3);
  // Spot-check D-3 Drekkana (BPHS): Taurus at ~7°45' (0..10°) -> Taurus (1)
  assert.equal(vargas.D3.lagnaSignIndex, 1);
  // Spot-check D-30 Trimshamsha (BPHS): 12° Aries (odd sign, 10..18°) -> Jupiter / Sagittarius (8)
  assert.equal(computeVargaPlacement(12, 'D30').signIndex, 8);
  // Spot-check D-30 Trimshamsha (BPHS): 2° Taurus (even sign, 0..5°) -> Venus / Taurus (1)
  assert.equal(computeVargaPlacement(32, 'D30').signIndex, 1);
  // Spot-check D-60 Shashtiamsha has deity detail
  assert.ok(vargas.D60.lagnaDetail && vargas.D60.lagnaDetail.includes('#'));
  // Spot-check D-150 Nadiamsha: 0°06' Aries (movable, part 0) -> #1/150, Aries(0); 0°06' Taurus (fixed, part 0) -> #150/150, Pisces(11)
  const d150Ar = computeVargaPlacement(0.1, 'D150');
  assert.equal(d150Ar.signIndex, 0);
  assert.equal(d150Ar.detail, 'Nadiamsha #1/150');
  const d150Ta = computeVargaPlacement(30.1, 'D150');
  assert.equal(d150Ta.signIndex, 11);
  assert.equal(d150Ta.detail, 'Nadiamsha #150/150');

  // Verify Parivritti / Jagannatha variant changes D-2 / D-3 formula deterministically
  const resAlt = await calculateChart(INDIA_1947, {
    ...DEFAULT_CONFIG,
    vargaVariant: 'parivritti_jagannatha',
  });
  assert.equal(resAlt.phase2.vargas.D2.formulaCitation, 'Parivritti / Jagannatha cyclical varga variant');
});

test('Ashtakavarga mathematical invariants: exact BAV totals & SAV = 337', async () => {
  const res = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const av = res.phase2.ashtakavarga;

  const expectedTotals: Record<SevenPlanetId, number> = {
    Sun: 48,
    Moon: 49,
    Mars: 39,
    Mercury: 54,
    Jupiter: 56,
    Venus: 52,
    Saturn: 39,
  };

  for (const [planet, expected] of Object.entries(expectedTotals) as Array<[SevenPlanetId, number]>) {
    assert.equal(av.bhinna[planet].total, expected, `BAV total mismatch for ${planet}`);
    assert.equal(av.bhinna[planet].signs.length, 12);
    for (const s of av.bhinna[planet].signs) {
      assert.ok(s >= 0 && s <= 8, `BAV sign value out of range 0..8 for ${planet}: ${s}`);
    }
  }
  assert.equal(av.sarva.total, 337, 'Sarva Ashtakavarga grand total must always equal 337');

  // Verify SAV equals sum of BAV per sign
  for (let s = 0; s < 12; s++) {
    const colSum = (Object.keys(expectedTotals) as SevenPlanetId[]).reduce(
      (acc, p) => acc + av.bhinna[p].signs[s],
      0,
    );
    assert.equal(av.sarva.signs[s], colSum);
  }
});

test('Shadbala, Vimshopaka Bala, Avasthas, Special Lagnas & Upagrahas (India 1947 night birth)', async () => {
  const res = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const p2 = res.phase2;

  // India 1947-08-15 00:00 IST is a night birth (anchored to Aug 14 sunrise)
  assert.equal(p2.isDayBirth, false);

  // Shadbala 7 planets, non-NaN positive totals, ranked 1..7
  assert.equal(p2.shadbala.length, 7);
  const ranks = new Set(p2.shadbala.map((r) => r.rank));
  assert.equal(ranks.size, 7);
  for (const row of p2.shadbala) {
    assert.ok(Number.isFinite(row.totalRupas) && row.totalRupas > 0);
    assert.ok(Number.isFinite(row.totalVirupas) && row.totalVirupas > 0);
  }

  // Vimshopaka Bala bounded 0..20
  assert.equal(p2.vimshopaka.length, 7);
  for (const v of p2.vimshopaka) {
    assert.ok(v.shadvarga > 0 && v.shadvarga <= 20);
    assert.ok(v.shodashavarga > 0 && v.shodashavarga <= 20);
  }

  // Avasthas cover all 9 grahas
  assert.equal(p2.avasthas.length, 9);

  // Special Lagnas: 5 points (BL, HL, GL, Indu, Varnada)
  assert.equal(p2.specialLagnas.length, 5);

  // Upagrahas: Gulika + Mandi + 5 Aprakasha (Dhuma..Upaketu) = 7
  assert.equal(p2.upagrahas.length, 7);
  for (const pt of [...p2.specialLagnas, ...p2.upagrahas]) {
    assert.ok(pt.nakshatraName && pt.nakshatraName.length > 0, `Missing nakshatraName on ${pt.id}`);
    assert.ok(pt.nakshatraLord && pt.nakshatraLord.length > 0, `Missing nakshatraLord on ${pt.id}`);
    assert.ok(pt.pada && pt.pada >= 1 && pt.pada <= 4, `Invalid pada on ${pt.id}: ${pt.pada}`);
  }
  const gulika = p2.upagrahas.find((u) => u.id === 'gulika')!;
  const mandi = p2.upagrahas.find((u) => u.id === 'mandi')!;
  assert.notEqual(gulika.longitude, mandi.longitude, 'Default Uttara Kalamrita mode separates Gulika & Mandi');

  const resIdentical = await calculateChart(INDIA_1947, {
    ...DEFAULT_CONFIG,
    gulikaMode: 'identical_start',
  });
  const g2 = resIdentical.phase2.upagrahas.find((u) => u.id === 'gulika')!;
  const m2 = resIdentical.phase2.upagrahas.find((u) => u.id === 'mandi')!;
  assert.equal(g2.longitude, m2.longitude, 'BPHS identical_start mode aligns Gulika & Mandi');
});

test('Classical Yoga detection on India 1947 detects Budhaditya & Gajakesari with citations', async () => {
  const res = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const yogas = res.phase2.yogas;

  // Sun & Mercury are conjoined in Cancer -> Budhaditya Yoga must be detected
  const budhaditya = yogas.find((y) => y.id === 'budhaditya');
  assert.ok(budhaditya, 'Budhaditya Yoga should be detected in India 1947 chart');
  assert.ok(budhaditya.citation.includes('Phaladeepika'));

  // Moon in Cancer & Jupiter in Libra (4th from Moon) -> Gajakesari Yoga must be detected
  const gajakesari = yogas.find((y) => y.id === 'gajakesari');
  assert.ok(gajakesari, 'Gajakesari Yoga should be detected (Jupiter in Libra, 4th from Cancer Moon)');

  // Taurus Lagna -> Saturn owns H9 & H10 -> Yogakaraka Saturn must be detected
  const ykSaturn = yogas.find((y) => y.id === 'yogakaraka_saturn');
  assert.ok(ykSaturn, 'Saturn should be detected as Yogakaraka for Taurus Lagna');

  // Every yoga must carry a non-empty citation
  for (const y of yogas) {
    assert.ok(y.citation.length > 4);
  }
});

test('Multi-Dasha engine: all 14 systems, Chara, Narayana & Shoola, and per-chart applicability evaluation', async () => {
  const {
    computeAshtottariDasha,
    computeChaturashitiSamaDasha,
    computeDwadashottariDasha,
    computeDwisaptatiSamaDasha,
    computePanchottariDasha,
    computeShashtihayaniDasha,
    computeShatabdikaDasha,
    computeShodashottariDasha,
  } = await import('./multiDasha.ts');

  const res = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const md = res.phase2.multiDasha;

  // All 14 systems present with consistent metadata (including Shoola Dasha)
  assert.equal(md.allSystems.length, 14);
  for (const sys of md.allSystems) {
    assert.ok(sys.mahadashas.length >= 7, `${sys.name} should have at least 7 mahadashas`);
    assert.ok(sys.applicabilityCondition.length > 10, `${sys.name} missing applicabilityCondition`);
    assert.ok(sys.applicabilityNote.length > 10, `${sys.name} missing applicabilityNote`);
    assert.ok(['Universal', 'Applicable', 'Not Applicable'].includes(sys.applicabilityStatus));
  }

  // Yogini
  assert.equal(md.yogini.cycleYears, 36);
  assert.equal(md.yogini.mahadashas.length, 24);
  assert.equal(md.yogini.isApplicable, true);
  assert.equal(md.yogini.applicabilityStatus, 'Universal');
  // India 1947 Moon is in Pushya (nak index 7 -> #8): (8 + 3) % 8 = 3 -> Dhanya (Jupiter)!
  assert.equal(md.yogini.startingLabel, 'Dhanya (Jupiter)');

  // Kalachakra for Pushya (Savya Block B, index 7 -> group 2 -> Savya, 7 % 3 === 1): Paramayus in {83, 85, 86, 100}
  assert.ok([83, 85, 86, 100].includes(md.kalachakra.cycleYears));
  assert.ok(md.kalachakra.applicabilityNote.includes('Savya'));
  assert.equal(md.kalachakra.isApplicable, true);

  // Jaimini Chara & Narayana (Universal Rashi Dashas)
  assert.equal(md.chara.isApplicable, true);
  assert.equal(md.chara.applicabilityStatus, 'Universal');
  assert.equal(md.chara.mahadashas.length, 24);
  assert.equal(md.chara.startingLabel, 'Taurus'); // Starts from Taurus Lagna on India 1947

  assert.equal(md.narayana.isApplicable, true);
  assert.equal(md.narayana.applicabilityStatus, 'Universal');
  assert.equal(md.narayana.mahadashas.length, 24);
  assert.ok(md.narayana.startingLabel === 'Taurus' || md.narayana.startingLabel === 'Scorpio');

  // Cycle years for all 8 conditional BPHS Ch. 46 Nakshatra dashas
  assert.equal(md.ashtottari.cycleYears, 108);
  assert.equal(md.shodashottari.cycleYears, 116);
  assert.equal(md.dwadashottari.cycleYears, 112);
  assert.equal(md.panchottari.cycleYears, 105);
  assert.equal(md.shatabdika.cycleYears, 100);
  assert.equal(md.chaturashitiSama.cycleYears, 84);
  assert.equal(md.dwisaptatiSama.cycleYears, 72);
  assert.equal(md.shashtihayani.cycleYears, 60);

  // India 1947 real-chart applicability verification:
  // Taurus Lagna (~7°45' -> Moon Hora) + Krishna Paksha Moon -> Shodashottari IS Applicable!
  assert.equal(md.shodashottari.isApplicable, true);
  assert.equal(md.shodashottari.applicabilityStatus, 'Applicable');
  // Sun is in H3 (Cancer), not H1 -> Shashtihayani Not Applicable
  assert.equal(md.shashtihayani.isApplicable, false);
  assert.equal(md.shashtihayani.applicabilityStatus, 'Not Applicable');
  // D-1 Taurus vs D-9 Pisces -> Shatabdika (Vargottama) Not Applicable
  assert.equal(md.shatabdika.isApplicable, false);
  // 10th lord Saturn in H3 (Cancer) -> Chaturashiti Sama Not Applicable
  assert.equal(md.chaturashitiSama.isApplicable, false);

  // Direct positive-condition tests proving every single conditional BPHS rule triggers Applicable = true
  const baseAsc = res.ascendant;
  const basePlanets = res.planets;
  const birthUtc = res.timezone.utcIso;

  // 1) Ashtottari: Krishna Paksha daytime birth
  const ashDay = computeAshtottariDasha(
    res.planets.find((p) => p.id === 'Moon')!.longitude,
    res.planets.find((p) => p.id === 'Sun')!.longitude,
    true, // daytime + Krishna Paksha -> Applicable
    baseAsc,
    basePlanets,
    birthUtc,
    'solar_365_2425',
  );
  assert.equal(ashDay.isApplicable, true);
  assert.equal(ashDay.applicabilityStatus, 'Applicable');

  // 2) Shodashottari: Shukla Paksha + Sun Hora (odd sign < 15°)
  const shodShukla = computeShodashottariDasha(
    120, // Moon ahead of Sun by 60° -> Shukla
    60,
    { ...baseAsc, signIndex: 0, signName: 'Aries', degreeInSign: 5 },
    birthUtc,
    'solar_365_2425',
  );
  assert.equal(shodShukla.isApplicable, true);

  // 3) Dwadashottari: D-9 Navamsha Lagna in Libra (6)
  const dwadPos = computeDwadashottariDasha(
    100,
    { ...baseAsc, navamshaSignIndex: 6, navamshaSignName: 'Libra' },
    birthUtc,
    'solar_365_2425',
  );
  assert.equal(dwadPos.isApplicable, true);

  // 4) Panchottari: Cancer (3) in both D-1 and D-12
  const panchPos = computePanchottariDasha(
    100,
    { ...baseAsc, signIndex: 3, signName: 'Cancer' },
    3,
    birthUtc,
    'solar_365_2425',
  );
  assert.equal(panchPos.isApplicable, true);

  // 5) Shatabdika: Vargottama Lagna (D-1 == D-9)
  const shatPos = computeShatabdikaDasha(
    100,
    { ...baseAsc, signIndex: 1, signName: 'Taurus', navamshaSignIndex: 1, navamshaSignName: 'Taurus' },
    birthUtc,
    'solar_365_2425',
  );
  assert.equal(shatPos.isApplicable, true);

  // 6) Chaturashiti Sama: 10th lord (Saturn for Taurus Lagna) in H10
  const planets10In10 = basePlanets.map((p) =>
    p.id === 'Saturn' ? { ...p, wholeSignHouse: 10, signIndex: 10, signName: 'Aquarius' } : p,
  );
  const chatPos = computeChaturashitiSamaDasha(100, baseAsc, planets10In10, birthUtc, 'solar_365_2425');
  assert.equal(chatPos.isApplicable, true);

  // 7) Dwisaptati Sama: Lagna lord (Venus for Taurus) in H7
  const planetsLagnaIn7 = basePlanets.map((p) =>
    p.id === 'Venus' ? { ...p, wholeSignHouse: 7, signIndex: 7, signName: 'Scorpio' } : p,
  );
  const dwiPos = computeDwisaptatiSamaDasha(100, baseAsc, planetsLagnaIn7, birthUtc, 'solar_365_2425');
  assert.equal(dwiPos.isApplicable, true);

  // 8) Shashtihayani: Sun in H1
  const planetsSunIn1 = basePlanets.map((p) =>
    p.id === 'Sun' ? { ...p, wholeSignHouse: 1, signIndex: 1, signName: 'Taurus' } : p,
  );
  const shashPos = computeShashtihayaniDasha(100, planetsSunIn1, birthUtc, 'solar_365_2425');
  assert.equal(shashPos.isApplicable, true);
});

test('Compatibility (Ashtakoota + Dashakoota), Transits, and Daily Timing', async () => {
  const chartA = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const chartB = await calculateChart(NYC_1955, DEFAULT_CONFIG);

  const compat = computeCompatibility(
    { name: INDIA_1947.displayName, lagnaSignIndex: chartA.ascendant.signIndex, planets: chartA.planets },
    { name: NYC_1955.displayName, lagnaSignIndex: chartB.ascendant.signIndex, planets: chartB.planets },
  );
  assert.equal(compat.ashtakootaMax, 36);
  assert.ok(compat.ashtakootaTotal >= 0 && compat.ashtakootaTotal <= 36);
  assert.equal(compat.ashtakootaRows.length, 8);
  assert.equal(compat.dashakootaRows.length, 10);

  // Transit overlay
  const transit = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, '2026-12-14', '12:00:00');
  assert.equal(transit.planets.length, 9);
  for (const tp of transit.planets) {
    assert.ok(tp.houseFromLagna >= 1 && tp.houseFromLagna <= 12);
    assert.ok(tp.savBindus >= 10 && tp.savBindus <= 55);
  }

  // Daily Timing (Panchang, Hora, Chaughadia, Tara/Chandra Bala)
  const natalMoon = chartA.planets.find((p) => p.id === 'Moon')!;
  const daily = await calculateDailyTiming(
    '2026-12-14',
    '10:30:00',
    INDIA_1947.latitude,
    INDIA_1947.longitude,
    INDIA_1947.placeName,
    'lahiri',
    natalMoon.longitude,
  );
  assert.equal(daily.horas.length, 24);
  assert.equal(daily.chaughadia.length, 16);
  assert.ok(daily.tithi.number >= 1 && daily.tithi.number <= 30);
  assert.ok(daily.taraBala.taraNumber >= 1 && daily.taraBala.taraNumber <= 9);
  assert.ok(daily.chandraBala.houseFromNatalMoon >= 1 && daily.chandraBala.houseFromNatalMoon <= 12);
});

test('Step 2 classical additions: Gandamoola Nakshatra, Moorthi Nirnaya & Chara Karaka Replacement', async () => {
  const { detectClassicalYogas } = await import('./yogas.ts');
  const { computeMoorthiNirnaya } = await import('./parashari.ts');
  const { detectCharaKarakaReplacements } = await import('./jaimini.ts');

  const chart = await calculateChart(INDIA_1947, DEFAULT_CONFIG);

  // Gandamoola detection: shift Moon into core Ashwini (1.5°) vs non-Gandamoola Pushya
  const gandamoolaPlanets = chart.planets.map((p) =>
    p.id === 'Moon'
      ? { ...p, longitude: 1.5, signIndex: 0, signName: 'Aries', nakshatraName: 'Ashwini', pada: 1 }
      : p,
  );
  const gmYogas = detectClassicalYogas(chart.ascendant, gandamoolaPlanets);
  const gm = gmYogas.find((y) => y.id === 'gandamoola_nakshatra');
  assert.ok(gm, 'Expected Gandamoola Nakshatra yoga for Ashwini Moon');
  assert.ok(gm.name.includes('Core Junction'));
  assert.ok(gm.effectSummary.includes('Not a fatalistic') || gm.effectSummary.includes('rather than fixed adversity'));

  const pushyaYogas = detectClassicalYogas(chart.ascendant, chart.planets);
  assert.equal(pushyaYogas.some((y) => y.id === 'gandamoola_nakshatra'), false);

  // Moorthi Nirnaya: all 4 metallic grades from natal Moon Cancer (signIndex 3)
  assert.equal(computeMoorthiNirnaya(3, 3).murti, 'Gold'); // H1
  assert.equal(computeMoorthiNirnaya(3, 4).murti, 'Silver'); // H2
  assert.equal(computeMoorthiNirnaya(3, 5).murti, 'Copper'); // H3
  assert.equal(computeMoorthiNirnaya(3, 6).murti, 'Iron'); // H4

  // Chara Karaka Replacement: force near-exact degree tie between first two ranked karakas
  const karakas = chart.phase3.jaimini.charaKarakas.map((k, idx) =>
    idx === 1 ? { ...k, effectiveDegree: chart.phase3.jaimini.charaKarakas[0].effectiveDegree - 0.02 } : k,
  );
  const replacements = detectCharaKarakaReplacements(karakas, 'seven', 0.05);
  assert.ok(replacements.length >= 1);
  assert.equal(replacements[0].primaryRole, karakas[0].code);
  assert.equal(replacements[0].replacedRole, karakas[1].code);
  assert.ok(replacements[0].degreeGapDeg <= 0.05);
});

test('Kalachakra Dasha implements full Savya/Apasavya A/B blocks, Apasavya Deha/Jeeva inversion, Cycle 2 wrap, and exact PD template rotation', () => {
  const birth = '1990-01-01T00:00:00.000Z';

  // 1. Ashwini P1 (0.1°, Savya Block A, ~3% elapsed): Ar -> Sg (100y), Deha: Aries, Jeeva: Sagittarius
  const asw1 = computeKalachakraDasha(0.1, birth, 'solar_365_2425');
  assert.equal(asw1.cycleYears, 100);
  assert.ok(asw1.applicabilityNote.includes('Savya'));
  assert.ok(asw1.applicabilityNote.includes('Deha: Aries, Jeeva: Sagittarius'));
  assert.equal(asw1.mahadashas[0].lord, 'Aries');

  // 2. Bharani P1 (13.4°, Savya Block B, ~2% elapsed): Sc -> Pi (100y), Deha: Scorpio, Jeeva: Pisces
  const bha1 = computeKalachakraDasha(13.4, birth, 'solar_365_2425');
  assert.equal(bha1.cycleYears, 100);
  assert.ok(bha1.applicabilityNote.includes('Savya'));
  assert.ok(bha1.applicabilityNote.includes('Deha: Scorpio, Jeeva: Pisces'));
  assert.equal(bha1.mahadashas[0].lord, 'Scorpio');

  // 3. Bharani P3 (21.0°, Savya Block B): Li -> Vi (83y), Deha: Libra, Jeeva: Virgo
  const bha3 = computeKalachakraDasha(21.0, birth, 'solar_365_2425');
  assert.equal(bha3.cycleYears, 83);
  assert.ok(bha3.applicabilityNote.includes('Deha: Libra, Jeeva: Virgo'));

  // 4. Rohini P1 (41.0°, Apasavya Block A): Pi -> Cn (86y), INVERTED => Deha: Cancer, Jeeva: Pisces
  const roh1 = computeKalachakraDasha(41.0, birth, 'solar_365_2425');
  assert.equal(roh1.cycleYears, 86);
  assert.ok(roh1.applicabilityNote.includes('Apasavya'));
  assert.ok(roh1.applicabilityNote.includes('Deha: Cancer, Jeeva: Pisces'));
  // Cycle 2 wrap extends beyond the first 86y cycle
  assert.ok(roh1.mahadashas.some((m) => m.subLabel?.includes('Cycle 2')));
  // PD template on birth-clamped opening Mahadasha must rotate to start at its own MD sign
  const openingMd = roh1.mahadashas[0];
  const openingTpl = getDashaSubPeriodTemplate(roh1, openingMd);
  assert.equal(openingTpl.length, 9);
  assert.equal(openingTpl[0].lord, openingMd.lord);

  // 5. Mrigashira P2 (57.0°, Apasavya Block B): Vi -> Li (83y), INVERTED => Deha: Libra, Jeeva: Virgo
  const mri2 = computeKalachakraDasha(57.0, birth, 'solar_365_2425');
  assert.equal(mri2.cycleYears, 83);
  assert.ok(mri2.applicabilityNote.includes('Apasavya'));
  assert.ok(mri2.applicabilityNote.includes('Deha: Libra, Jeeva: Virgo'));
});

test('Multi-dasha audit fixes: Chaturashiti 2 cycles, unclamped birth-AD PD slicing, and Jaimini dual-lord parity', async () => {
  const { computeSubPratyantardashas } = await import('./dashaPredictions.ts');
  const { resolveJaiminiSignLord } = await import('./jaimini.ts');
  const birth = '1990-01-01T00:00:00.000Z';
  const chart = await calculateChart(INDIA_1947, DEFAULT_CONFIG);

  // 1. Chaturashiti Sama generates 2 full cycles (14 Mahadashas = 168y)
  const chat = computeChaturashitiSamaDasha(100, chart.ascendant, chart.planets, birth, 'solar_365_2425');
  assert.equal(chat.mahadashas.length, 14);
  const totalDays = chat.mahadashas.reduce((acc, m) => acc + m.durationDays, 0);
  assert.ok(totalDays > 150 * 365, `Expected >150y coverage, got ${totalDays / 365}y`);

  // 2. Birth-clamped opening AD stores unclampedStartMs and slices PDs from the full AD span
  const kc = computeKalachakraDasha(41.0, birth, 'solar_365_2425');
  const kcOpenMd = kc.mahadashas[0];
  const kcOpenAd = kcOpenMd.children![0];
  assert.ok(
    typeof kcOpenAd.unclampedStartMs === 'number' && kcOpenAd.unclampedStartMs < kcOpenAd.startMs!,
    'Expected birth-clamped Kalachakra opening AD to preserve unclampedStartMs',
  );
  const kcPds = computeSubPratyantardashas(kc, kcOpenMd, kcOpenAd);
  assert.ok(kcPds.length >= 1 && kcPds.length < 9, `Expected pre-birth PDs trimmed, got ${kcPds.length}`);
  assert.equal(kcPds[0].startMs, kcOpenAd.startMs);
  assert.equal(kcPds[kcPds.length - 1].endMs, kcOpenAd.endMs);

  // 3. Chara Dasha dual-lord tie-break agrees with resolveJaiminiSignLord (modality tie-breaker)
  // Place Scorpio's Mars in Gemini (dual, 1 occ) and Ketu in Aries (movable, 1 occ), both outside Scorpio (7)
  // Give Ketu higher degreeInSign so degree-only would wrongly pick Ketu instead of Mars!
  const tiedPlanets = chart.planets.map((p) => {
    if (p.id === 'Mars') return { ...p, signIndex: 2, signName: 'Gemini', degreeInSign: 5, wholeSignHouse: 3 };
    if (p.id === 'Ketu') return { ...p, signIndex: 0, signName: 'Aries', degreeInSign: 25, wholeSignHouse: 1 };
    if (p.signIndex === 2 || p.signIndex === 0) return { ...p, signIndex: 4, signName: 'Leo', wholeSignHouse: 5 };
    return p;
  });
  assert.equal(resolveJaiminiSignLord(7, tiedPlanets).lord, 'Mars');
  const charaTied = computeCharaDasha(chart.ascendant, tiedPlanets, birth, 'solar_365_2425');
  const scorpioMd = charaTied.mahadashas.find((m) => m.lord === 'Scorpio' && !m.subLabel?.includes('C2'))!;
  // Scorpio (odd-footed / direct): Mars in Gemini (2) -> (2 - 7 + 12) % 12 = 7 years (Ketu in Aries would give 5y!)
  const expectedDays = 7 * 365.2425;
  assert.ok(Math.abs(scorpioMd.durationDays - expectedDays) < 1, `Expected 7y (~${expectedDays}d), got ${scorpioMd.durationDays}d`);
});
