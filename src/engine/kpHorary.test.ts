import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKpHoraryTable,
  classifyKpHoraryQuestion,
  isClassicalRetrogradeDelayPlanet,
  lookupKpHorarySeed,
} from './kpHorary.ts';
import { calculateKpHoraryChart } from './ephemeris.ts';
import { resolveKpLords } from './kp.ts';
import { DEFAULT_CONFIG } from './referenceCharts.ts';

test('KP Horary division tables match exact classical counts and cover 0°..360°', () => {
  const t249 = buildKpHoraryTable('1-249');
  const t2193 = buildKpHoraryTable('1-2193');
  const t108 = buildKpHoraryTable('1-108');
  const t27 = buildKpHoraryTable('1-27');
  const t12 = buildKpHoraryTable('1-12');

  assert.equal(t249.length, 249, 'Standard KP Horary table must have exactly 249 entries');
  assert.equal(t2193.length, 2193, 'Precision KP Sub-Sub table must have exactly 2193 entries');
  assert.equal(t108.length, 108, 'Navamsha table must have exactly 108 entries');
  assert.equal(t27.length, 27, 'Nakshatra table must have exactly 27 entries');
  assert.equal(t12.length, 12, 'Rashi table must have exactly 12 entries');

  for (const tbl of [t249, t2193, t108, t27, t12]) {
    assert.equal(tbl[0].startLon, 0);
    assert.equal(tbl[tbl.length - 1].endLon, 360);
    assert.equal(tbl[0].number, 1);
    assert.equal(tbl[tbl.length - 1].number, tbl.length);
  }

  // Every single entry across all 5 tables (2,589 total) must agree 100% with resolveKpLords(startLon)
  for (const rangeId of ['1-249', '1-2193', '1-108', '1-27', '1-12'] as const) {
    const tbl = buildKpHoraryTable(rangeId);
    for (const e of tbl) {
      assert.ok(!e.degreeFormatted.startsWith('30'), `${rangeId} #${e.number} must not display 30°`);
      const lords = resolveKpLords(e.startLon);
      assert.equal(e.starLord, lords.starLord, `${rangeId} #${e.number} starLord mismatch`);
      assert.equal(e.subLord, lords.subLord, `${rangeId} #${e.number} subLord mismatch`);
      assert.equal(e.subSubLord, lords.subSubLord, `${rangeId} #${e.number} subSubLord mismatch`);
      if (rangeId === '1-249' || rangeId === '1-2193') {
        const span = e.endLon === 360 ? 360 - e.startLon : (e.endLon - e.startLon + 360) % 360;
        const mid = resolveKpLords(e.startLon + span / 2);
        assert.equal(e.starLord, mid.starLord, `${rangeId} #${e.number} midpoint starLord mismatch`);
        assert.equal(e.subLord, mid.subLord, `${rangeId} #${e.number} midpoint subLord mismatch`);
        if (rangeId === '1-2193') {
          assert.equal(e.subSubLord, mid.subSubLord, `${rangeId} #${e.number} midpoint ssl mismatch`);
        }
      }
    }
  }

  // Spot-check #1 in 1-249 (Aries 0°00', Ketu/Ketu) and #249 (Pisces, Mercury/Saturn)
  const first = lookupKpHorarySeed('1-249', 1);
  assert.equal(first.signName, 'Aries');
  assert.equal(first.starLord, 'Ketu');
  assert.equal(first.subLord, 'Ketu');

  const last = lookupKpHorarySeed('1-249', 249);
  assert.equal(last.signName, 'Pisces');
  assert.equal(last.starLord, 'Mercury');
  assert.equal(last.subLord, 'Saturn');
});

test('KP Horary question classifier routes domains and handles negative polarity', () => {
  // Rahu/Ketu must NEVER trigger classical KP retrograde-delay rule!
  assert.equal(isClassicalRetrogradeDelayPlanet('Ketu', true), false);
  assert.equal(isClassicalRetrogradeDelayPlanet('Rahu', true), false);
  assert.equal(isClassicalRetrogradeDelayPlanet('Jupiter', true), true);
  assert.equal(isClassicalRetrogradeDelayPlanet('Jupiter', false), false);
  assert.equal(isClassicalRetrogradeDelayPlanet('Sun', true), false);
  assert.equal(isClassicalRetrogradeDelayPlanet('Moon', true), false);

  const job = classifyKpHoraryQuestion('Will I get a job promotion soon?');
  assert.equal(job.domain.id, 'job_career');
  assert.equal(job.effectivePrimaryCusp, 10);
  assert.equal(job.secondaryCusp, null);
  assert.equal(job.denialHouse12th, 9, '12th from H10 job is H9');
  assert.equal(job.invertedPolarity, false);

  const combo = classifyKpHoraryQuestion('Will I get a job promotion or new offer soon?');
  assert.equal(combo.effectivePrimaryCusp, 10);
  assert.equal(combo.secondaryCusp, 6, 'Combined promotion + offer cross-checks H6');

  const newOffer = classifyKpHoraryQuestion('Will I get a new job offer soon?');
  assert.equal(newOffer.effectivePrimaryCusp, 6, 'New job offer uses H6 as primary cusp');
  assert.equal(newOffer.secondaryCusp, 10);
  assert.ok(!newOffer.effectiveNegativeHouses.includes(9), 'H9 change is neutral for new job');

  const marriage = classifyKpHoraryQuestion('When will I get married?');
  assert.equal(marriage.domain.id, 'marriage_relationship');
  assert.equal(marriage.effectivePrimaryCusp, 7);
  assert.equal(marriage.denialHouse12th, 6, '12th from H7 marriage is H6');
  assert.deepEqual(marriage.effectiveFavorableHouses, [2, 7, 11]);

  const divorce = classifyKpHoraryQuestion('Will we get a divorce?');
  assert.equal(divorce.domain.id, 'divorce_separation');
  assert.deepEqual(divorce.effectiveFavorableHouses, [5, 8, 12]);
  assert.deepEqual(divorce.effectiveNegativeHouses, [2, 7, 11]);

  const prop = classifyKpHoraryQuestion('Will I buy a house this year?');
  assert.equal(prop.domain.id, 'property_vehicle');
  assert.equal(prop.effectivePrimaryCusp, 4);

  const fShort = classifyKpHoraryQuestion('Will my tourist visa and business trip conference abroad happen?');
  assert.equal(fShort.domain.id, 'foreign_travel_occasional');
  assert.equal(fShort.effectivePrimaryCusp, 12);
  assert.equal(fShort.secondaryCusp, 3);

  const fWork = classifyKpHoraryQuestion('Will my work permit and employment visa for a foreign job succeed?');
  assert.equal(fWork.domain.id, 'foreign_work_employment');
  assert.equal(fWork.effectivePrimaryCusp, 10);
  assert.equal(fWork.secondaryCusp, 12);

  const fSettle = classifyKpHoraryQuestion('Will I get permanent residency PR and settle abroad?');
  assert.equal(fSettle.domain.id, 'foreign_permanent_settlement');
  assert.equal(fSettle.effectivePrimaryCusp, 4);
  assert.equal(fSettle.secondaryCusp, 12);

  const exam = classifyKpHoraryQuestion('Will I pass my MBA exam?');
  assert.equal(exam.domain.id, 'education_exam');

  const fallback = classifyKpHoraryQuestion('Will things work out?');
  assert.equal(fallback.domain.id, 'general_wish');
  assert.equal(fallback.effectivePrimaryCusp, 11);

  // Verify all 12 newly added categories resolve accurately via override and keywords
  assert.equal(classifyKpHoraryQuestion('Who will get child custody and alimony?', 'auto').domain.id, 'divorce_separation');
  assert.equal(classifyKpHoraryQuestion('Will I get a reconciliation with my romance?', 'auto').domain.id, 'love_romance');
  assert.equal(classifyKpHoraryQuestion('Where is my stolen wallet and missing phone?', 'auto').domain.id, 'theft_missing_items');
  assert.equal(classifyKpHoraryQuestion('Will intraday stock trading or options work?', 'auto').domain.id, 'speculation_trading');
  assert.equal(classifyKpHoraryQuestion('Will my windfall payout or legacy come through?', 'auto').domain.id, 'inheritance_windfalls');
  assert.equal(classifyKpHoraryQuestion('When will hospital discharge happen after operation?', 'auto').domain.id, 'surgery_hospitalization');
  assert.equal(classifyKpHoraryQuestion('Will my brother sign the freelance agreement and NDA?', 'auto').domain.id, 'siblings_contracts');
  assert.equal(classifyKpHoraryQuestion('Will my thesis viva and fellowship publication succeed?', 'auto').domain.id, 'higher_studies_research');
  assert.equal(classifyKpHoraryQuestion('Will I win the government tender and license permit?', 'auto').domain.id, 'government_tenders');
  assert.equal(classifyKpHoraryQuestion('Will I attend the ashram meditation retreat?', 'auto').domain.id, 'spirituality_moksha');
  assert.equal(classifyKpHoraryQuestion('Will I win the award and media recognition?', 'auto').domain.id, 'reputation_fame');
  assert.equal(classifyKpHoraryQuestion('When will bail release happen from jail?', 'auto').domain.id, 'confinement_bail');
  const divOverride = classifyKpHoraryQuestion('Will the separation be finalized?', 'divorce_separation');
  assert.deepEqual(divOverride.effectiveFavorableHouses, [5, 8, 12]);
  assert.deepEqual(divOverride.effectiveNegativeHouses, [2, 7, 11]);
  assert.deepEqual(divOverride.domain.contestedSupportHouses, [6, 10, 12]);
  assert.deepEqual(divOverride.domain.dashaFocusHouses, [6, 10, 12]);

  // Verify the 10 additional categories
  assert.equal(classifyKpHoraryQuestion('Should I submit my resignation during notice period?', 'auto').domain.id, 'job_change_exit');
  assert.equal(classifyKpHoraryQuestion('When will my loan approval and refinance happen?', 'auto').domain.id, 'loan_sanction');
  assert.equal(classifyKpHoraryQuestion('Will my GST compliance scrutiny notice resolve?', 'auto').domain.id, 'tax_audit_compliance');
  assert.equal(classifyKpHoraryQuestion('Can I get account recovery after a phishing cyber attack?', 'auto').domain.id, 'cyber_account_recovery');
  assert.equal(classifyKpHoraryQuestion('Will I recover my hacked bank account?', 'auto').domain.id, 'cyber_account_recovery');
  assert.equal(classifyKpHoraryQuestion('Will my tax audit clear?', 'auto').domain.id, 'tax_audit_compliance');
  assert.equal(classifyKpHoraryQuestion('Will I win the election?', 'auto').domain.id, 'elections_appointments');
  assert.equal(classifyKpHoraryQuestion('Will I resign from my job?', 'auto').domain.id, 'job_change_exit');
  assert.equal(classifyKpHoraryQuestion('Will I win the lottery?', 'auto').domain.id, 'lottery_sudden_gain');
  assert.equal(classifyKpHoraryQuestion('Will I get my inheritance?', 'auto').domain.id, 'inheritance_windfalls');
  assert.equal(classifyKpHoraryQuestion('Will my surgery go well?', 'auto').domain.id, 'surgery_hospitalization');
  assert.equal(classifyKpHoraryQuestion('Will my loan be approved?', 'auto').domain.id, 'loan_sanction');
  assert.equal(classifyKpHoraryQuestion('Will I adopt a baby?', 'auto').domain.id, 'adoption_step_parenting');
  assert.equal(classifyKpHoraryQuestion('Will I win my appeal in court?', 'auto').domain.id, 'appeals_reinstatement');
  assert.equal(classifyKpHoraryQuestion('Will I win custody of my child?', 'auto').domain.id, 'divorce_separation');
  assert.equal(classifyKpHoraryQuestion('Will I fall in love?', 'auto').domain.id, 'love_romance');
  assert.equal(classifyKpHoraryQuestion('Will I relocate to a foreign country?', 'auto').domain.id, 'foreign_permanent_settlement');
  assert.equal(classifyKpHoraryQuestion('Will I get a visa for UK?', 'auto').domain.id, 'foreign_travel_occasional');
  assert.equal(classifyKpHoraryQuestion('Will I go abroad for higher studies?', 'auto').domain.id, 'foreign_higher_studies');
  assert.equal(classifyKpHoraryQuestion('Will I work in a foreign country?', 'auto').domain.id, 'foreign_work_employment');
  assert.equal(classifyKpHoraryQuestion('Will I settle in a foreign country permanently?', 'auto').domain.id, 'foreign_permanent_settlement');
  assert.equal(classifyKpHoraryQuestion('Will I go abroad for a vacation?', 'auto').domain.id, 'foreign_travel_occasional');
  assert.equal(classifyKpHoraryQuestion("How is my father's health?", 'auto').domain.id, 'parents_elder_care');
  assert.equal(classifyKpHoraryQuestion('Will the delivery and c-section due date go smoothly?', 'auto').domain.id, 'pregnancy_delivery');
  assert.equal(classifyKpHoraryQuestion('How is my father health and elder care plan?', 'auto').domain.id, 'parents_elder_care');
  assert.equal(classifyKpHoraryQuestion('Is there betrayal or sabotage from a secret enemy?', 'auto').domain.id, 'secret_enemies_sabotage');
  assert.equal(classifyKpHoraryQuestion('Will the auction bid meet the reserve price?', 'auto').domain.id, 'auctions_liquidation');
  assert.equal(classifyKpHoraryQuestion('When will my temple yatra and darshan pilgrimage happen?', 'auto').domain.id, 'pilgrimage_vows');
  assert.equal(classifyKpHoraryQuestion('Will my board seat nomination and appointment succeed?', 'auto').domain.id, 'elections_appointments');

  // Verify the 7 additional categories
  assert.equal(classifyKpHoraryQuestion('Will our adoption and guardianship process succeed?', 'auto').domain.id, 'adoption_step_parenting');
  assert.equal(classifyKpHoraryQuestion('Could this be twins or a multiple pregnancy?', 'auto').domain.id, 'twins_multiples');
  assert.equal(classifyKpHoraryQuestion('Will my review petition appeal lead to reinstatement?', 'auto').domain.id, 'appeals_reinstatement');
  assert.equal(classifyKpHoraryQuestion('When will the ancestral split and HUF division settle?', 'auto').domain.id, 'family_partition');
  assert.equal(classifyKpHoraryQuestion('Will we locate the unclaimed fund or safe deposit?', 'auto').domain.id, 'hidden_assets_treasure');
  assert.equal(classifyKpHoraryQuestion('What is the critical condition stabilization outlook on ventilator?', 'auto').domain.id, 'longevity_critical_care');
  assert.equal(classifyKpHoraryQuestion('When to sign and submit application for the filing date?', 'auto').domain.id, 'filing_signing_timing');

  // Verify the 2 dual-cusp categories (foreign_higher_studies & lottery_sudden_gain)
  const fhs = classifyKpHoraryQuestion('Will my student visa for MS in a foreign university after IELTS succeed?', 'auto');
  assert.equal(fhs.domain.id, 'foreign_higher_studies');
  assert.equal(fhs.effectivePrimaryCusp, 9);
  assert.equal(fhs.secondaryCusp, 12);
  const lsg = classifyKpHoraryQuestion('Will I win the jackpot raffle or sudden gain windfall?', 'auto');
  assert.equal(lsg.domain.id, 'lottery_sudden_gain');
  assert.equal(lsg.effectivePrimaryCusp, 8);
  assert.equal(lsg.secondaryCusp, 5);
});

test('KP Horary end-to-end Swiss Ephemeris chart aligns Cusp 1 to chosen seed and produces structured proof', async () => {
  const seed42 = lookupKpHorarySeed('1-249', 42);
  const res249 = await calculateKpHoraryChart({
    question: 'Will I get a job promotion soon?',
    rangeId: '1-249',
    seedNumber: 42,
    queryDate: '2026-12-25',
    queryTime: '11:30:00',
    latitude: 28.6139,
    longitude: 77.209,
    placeName: 'New Delhi, India',
    config: DEFAULT_CONFIG,
  });

  assert.equal(res249.seedNumber, 42);
  assert.ok(Math.abs(res249.kp.cusps[0].longitude - seed42.startLon) < 0.001);
  assert.equal(res249.kp.cusps.length, 12);
  assert.equal(res249.kp.planets.length, 9);
  assert.equal(res249.kp.houseSignificators.length, 12);
  assert.ok(res249.score >= 5 && res249.score <= 98);
  assert.ok(res249.directAnswer.includes('job promotion'));
  assert.ok(res249.proofSteps.length >= 5);
  assert.ok(res249.rulingPlanets.rankedRulingPlanets.length >= 3);
  assert.ok(res249.radicality && typeof res249.radicality.isRadical === 'boolean');
  assert.ok(Array.isArray(res249.untenantedPlanets));
  assert.equal(typeof res249.primaryCuspSubLordEval.starLordIsRetrograde, 'boolean');
  assert.equal(typeof res249.primaryCuspSubLordEval.isUntenanted, 'boolean');
  assert.ok(res249.primaryCuspSubLordEval.subStarLord);
  assert.ok(Array.isArray(res249.primaryCuspSubLordEval.subStarHouses));
  assert.ok(Array.isArray(res249.primaryCuspSubLordEval.nodeAgentNotes));
  assert.ok(res249.fortuna && res249.fortuna.kpHouse >= 1 && res249.fortuna.kpHouse <= 12);
  assert.ok(typeof res249.fortuna.subLordSupports === 'boolean');
  assert.ok(res249.fortuna.statusLabel);
  assert.ok(res249.filteredRulingPlanets && Array.isArray(res249.filteredRulingPlanets.active));
  assert.ok(res249.filteredRulingPlanets.slots.length >= 5, 'All 5 primary RP slots (+ any extra active RP) must be exposed');
  // Every Active Clean RP must be visible in the displayed pills!
  const slotPlanetSet = new Set(res249.filteredRulingPlanets.slots.map((s) => s.planet));
  for (const activeP of res249.filteredRulingPlanets.active) {
    assert.ok(slotPlanetSet.has(activeP), `Active Clean RP "${activeP}" must appear in slots`);
  }
  assert.ok(Array.isArray(res249.supportingCusps));
  assert.ok(Array.isArray(res249.coreHouseGrades) && res249.coreHouseGrades.length === res249.classification.effectiveFavorableHouses.length);
  assert.ok(res249.primaryCuspSsl && res249.primaryCuspSsl.planet === res249.kp.cusps[res249.classification.effectivePrimaryCusp - 1].subSubLord);
  // Seed #94 SSL must strictly match H1 SSL in the 12-Cusp table!
  const seed94 = lookupKpHorarySeed('1-249', 94);
  const res94 = await calculateKpHoraryChart({
    question: 'Will my business partnership be profitable?',
    rangeId: '1-249',
    seedNumber: 94,
    queryDate: '2026-12-25',
    queryTime: '18:39:33',
    latitude: 17.385,
    longitude: 78.4867,
    placeName: 'Hyderabad, India',
    manualIanaZone: 'Asia/Kolkata',
    config: DEFAULT_CONFIG,
  });
  assert.equal(seed94.subSubLord, res94.kp.cusps[0].subSubLord, 'Seed #94 SSL must match H1 SSL in 12 Cusps table');
  assert.ok(res94.supportingCusps.some((c) => c.house === 11), 'Business profitability must include H11 CSL badge');
  assert.ok(res94.directAnswer.includes('Sub Saturn adds'), 'Direct answer must reflect Sub Saturn qualifier houses');

  // Seed #152 (Scorpio 08° 06' 40") regression: Preview, Step 1, Query Radicality, and H1 in 12 Cusps must all agree (Saturn / Venus / Venus)!
  const seed152 = lookupKpHorarySeed('1-249', 152);
  assert.equal(seed152.signName, 'Scorpio');
  assert.equal(seed152.degreeFormatted, `08° 06' 40"`);
  assert.equal(seed152.starLord, 'Saturn');
  assert.equal(seed152.subLord, 'Venus');
  assert.equal(seed152.subSubLord, 'Venus');
  const res152 = await calculateKpHoraryChart({
    question: 'Will my business partnership be profitable?',
    rangeId: '1-249',
    seedNumber: 152,
    queryDate: '2026-12-25',
    queryTime: '18:48:26',
    latitude: 17.385,
    longitude: 78.4867,
    placeName: 'Hyderabad, India',
    manualIanaZone: 'Asia/Kolkata',
    config: DEFAULT_CONFIG,
  });
  assert.equal(res152.kp.cusps[0].starLord, seed152.starLord);
  assert.equal(res152.kp.cusps[0].subLord, seed152.subLord);
  assert.equal(res152.kp.cusps[0].subSubLord, seed152.subSubLord);
  assert.equal(res152.radicality.ascSubLord, seed152.subLord);
  assert.ok(res152.proofSteps[0].detail.includes('Star: Saturn, Sub: Venus, SSL: Venus'));

  // Seed #132 (Libra 10° 26' 40", Children & Parenthood): verify Putrakaraka check & Step 4 retrograde Star Lord note
  const res132 = await calculateKpHoraryChart({
    question: 'When will I have a child?',
    rangeId: '1-249',
    seedNumber: 132,
    queryDate: '2026-12-25',
    queryTime: '19:00:17',
    latitude: 17.385,
    longitude: 78.4867,
    placeName: 'Hyderabad, India',
    manualIanaZone: 'Asia/Kolkata',
    config: DEFAULT_CONFIG,
  });
  assert.equal(res132.karakaCheck.planet, 'Jupiter');
  assert.equal(res132.karakaCheck.roleLabel, 'Putrakaraka');
  assert.equal(res132.karakaCheck.kpHouse, 10);
  assert.equal(res132.karakaCheck.isRetrograde, true);
  assert.equal(res132.karakaCheck.status, 'Negating');
  assert.ok(res132.karakaCheck.conjunctWith.includes('Ketu'));
  assert.ok(res132.proofSteps[2].detail.includes('Putrakaraka Jupiter (R) occupies H10'));
  assert.ok(res132.proofSteps[3].detail.includes('Jupiter (R — delay factor) star'));

  // Seed #77 (Cancer 19° 20' 00", Legal Disputes): top summary must use filtered clean RPs, Step 4 notes H12 negating occupation
  const res77 = await calculateKpHoraryChart({
    question: 'When will i win my court case?',
    rangeId: '1-249',
    seedNumber: 77,
    queryDate: '2026-12-25',
    queryTime: '19:10:34',
    latitude: 17.385,
    longitude: 78.4867,
    placeName: 'Hyderabad, India',
    manualIanaZone: 'Asia/Kolkata',
    config: DEFAULT_CONFIG,
  });
  assert.equal(res77.filteredRulingPlanets.active.length, 2);
  assert.ok(res77.directAnswer.includes('2 clean Query-Moment Ruling Planet(s) (Jupiter, Mars)'), `Got: ${res77.directAnswer}`);
  assert.ok(res77.proofSteps[3].detail.includes('Moon occupies negating house H12'), `Got: ${res77.proofSteps[3].detail}`);

  // Seed #206 (Capricorn 26° 06' 40", Foreign Permanent Settlement): verify dual-cusp [6, 8] in Step 2 and deduplicated fallback triggers
  const res206 = await calculateKpHoraryChart({
    question: 'Will I settle abroad with permanent residency PR?',
    rangeId: '1-249',
    seedNumber: 206,
    queryDate: '2026-12-25',
    queryTime: '19:20:09',
    latitude: 17.385,
    longitude: 78.4867,
    placeName: 'Hyderabad, India',
    manualIanaZone: 'Asia/Kolkata',
    config: DEFAULT_CONFIG,
  });
  assert.equal(res206.classification.domain.id, 'foreign_permanent_settlement');
  assert.equal(res206.classification.effectivePrimaryCusp, 4);
  assert.equal(res206.classification.secondaryCusp, 12);
  assert.ok(res206.proofSteps[1].detail.includes('Negative houses: [6, 8]'));
  assert.ok(!res206.timingHint.includes('Sun and Sun'), `Duplicate planet in timingHint: ${res206.timingHint}`);
  assert.ok(res249.horaryMoonDashaBasis.openingBalance.length > 0);
  assert.ok(Array.isArray(res249.significatorGrades) && res249.significatorGrades.length >= 1);
  if (
    res249.primaryCuspSubLordEval.starLord === 'Ketu' ||
    res249.primaryCuspSubLordEval.starLord === 'Rahu'
  ) {
    assert.equal(res249.primaryCuspSubLordEval.starLordIsRetrograde, false);
    assert.equal(res249.primaryCuspSubLordEval.isNodeRetrogradeNote, true);
  }
  assert.ok(Array.isArray(res249.timingWindows));
  assert.ok(res249.timingWindows.length <= 6);
  for (const w of res249.timingWindows) {
    assert.match(w.startDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(w.endDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(w.startDate <= w.endDate);
    assert.ok(w.matchedCount >= 1);
  }

  const res108 = await calculateKpHoraryChart({
    question: 'When will I get married?',
    rangeId: '1-108',
    seedNumber: 55,
    queryDate: '2026-12-25',
    queryTime: '11:30:00',
    latitude: 28.6139,
    longitude: 77.209,
    placeName: 'New Delhi, India',
    config: DEFAULT_CONFIG,
  });
  const seed55 = lookupKpHorarySeed('1-108', 55);
  assert.ok(Math.abs(res108.kp.cusps[0].longitude - seed55.startLon) < 0.001);

  const resLive = await calculateKpHoraryChart({
    question: 'Will my business partnership succeed?',
    rangeId: 'live',
    queryDate: '2026-12-25',
    queryTime: '11:30:00',
    latitude: 28.6139,
    longitude: 77.209,
    placeName: 'New Delhi, India',
    config: DEFAULT_CONFIG,
  });
  assert.equal(resLive.seedNumber, null);
  assert.equal(resLive.seedEntry, null);
  assert.equal(resLive.classification.domain.id, 'business_partnership');
});
