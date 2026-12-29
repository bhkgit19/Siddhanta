import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePhase5Synthesis } from './ephemeris.ts';
import { routeSynthesisQuestion, SYNTHESIS_DOMAINS } from './synthesis.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';

const indiaChart = REFERENCE_CHARTS[0]; // 1947-08-15 00:00 New Delhi (Taurus Lagna, stable)
const sandhiChart = REFERENCE_CHARTS[2]; // 1992-03-21 06:02 Hyderabad (Lagna Sandhi boundary case)

test('routeSynthesisQuestion maps natural-language queries across domains and blocks fatalistic/out-of-domain queries', () => {
  const career = routeSynthesisQuestion('Will I get a promotion or salary hike at work?');
  assert.equal(career.domainSpec?.id, 'career_promotion');
  assert.equal(career.routingConfidence, 'Matched from Question');
  assert.equal(career.blockedReason, null);

  const prop = routeSynthesisQuestion('Should I buy a home or apartment next year?');
  assert.equal(prop.domainSpec?.id, 'property_home');

  const marriage = routeSynthesisQuestion('Is marriage or wedding supported this year?');
  assert.equal(marriage.domainSpec?.id, 'marriage_partnership');

  const fatal = routeSynthesisQuestion('When will I die or face widowhood?');
  assert.equal(fatal.domainSpec, null);
  assert.equal(fatal.routingConfidence, 'Blocked / Unjudgeable');
  assert.ok(fatal.blockedReason && fatal.blockedReason.length > 20);

  const lottery = routeSynthesisQuestion('Give me winning lottery numbers for Friday');
  assert.equal(lottery.domainSpec, null);
  assert.equal(lottery.routingConfidence, 'Blocked / Unjudgeable');

  const unrelated = routeSynthesisQuestion('What color is the mailbox down the street?');
  assert.equal(unrelated.domainSpec, null);
  assert.equal(unrelated.routingConfidence, 'Blocked / Unjudgeable');

  assert.equal(SYNTHESIS_DOMAINS.length, 10);
});

test('Phase 5 full 6-system synthesis integrates all uploaded references and future horizon checkpoints', async () => {
  const res = await calculatePhase5Synthesis({
    birth: {
      birthDate: indiaChart.birthDate,
      birthTime: indiaChart.birthTime,
      latitude: indiaChart.latitude,
      longitude: indiaChart.longitude,
      placeName: indiaChart.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    domainId: 'career_promotion',
    startDateIso: '2026-12-15',
    horizonMonths: 12,
    includeRulingPlanets: true,
  });

  assert.equal(res.matchedDomainId, 'career_promotion');
  assert.equal(res.birthTimeGuardrailTriggered, false);
  assert.notEqual(res.verdict, 'Cannot be judged');
  assert.ok(res.overallScore !== null && res.overallScore >= 0 && res.overallScore <= 100);

  // All 6 independent traditions evaluated & partitioned cleanly into Agreeing vs Conflicting/Mixed
  assert.equal(res.allAssessments.length, 6);
  const ids = res.allAssessments.map((a) => a.id).sort();
  assert.deepEqual(ids, ['bnn', 'bphs', 'jaimini', 'kp', 'naadi_transits', 'tajika_ashtakavarga']);
  assert.equal(
    res.supportingSystems.length + res.conflictingOrMixedSystems.length,
    res.allAssessments.length,
  );

  // Verify uploaded book citations are present
  const citeBlob = res.allCitations.join(' | ');
  assert.match(citeBlob, /Brihat Parasara Hora Sastra/i);
  assert.match(citeBlob, /KP Reader III/i);
  assert.match(citeBlob, /House Groupings/i);
  assert.match(citeBlob, /K\.N\. Rao/i);
  assert.match(citeBlob, /R\.G\. Rao/i);
  assert.match(citeBlob, /Satyanarayana Naik/i);
  assert.match(citeBlob, /Tajika Nilakanthi/i);

  // Verify 12 monthly checkpoints across future horizon
  assert.equal(res.horizonTimeline.length, 12);
  assert.equal(res.horizonTimeline[0].monthLabel, '2026-12');
  assert.equal(res.horizonTimeline[11].monthLabel, '2027-11');

  // Verify KP Ruling Planets cross-check ran
  assert.ok(res.rulingPlanetsCheck !== null);
  assert.ok(res.rulingPlanetsCheck!.topRulingPlanets.length >= 1);
});

test('Phase 5 Birth-Time Sensitivity Guardrail triggers explicit "Cannot be judged" on Lagna Sandhi chart', async () => {
  const res = await calculatePhase5Synthesis({
    birth: {
      birthDate: sandhiChart.birthDate,
      birthTime: sandhiChart.birthTime,
      latitude: sandhiChart.latitude,
      longitude: sandhiChart.longitude,
      placeName: sandhiChart.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    domainId: 'marriage_partnership',
    startDateIso: '2026-12-15',
    horizonMonths: 6,
  });

  assert.equal(res.birthTimeGuardrailTriggered, true);
  assert.equal(res.verdict, 'Cannot be judged');
  assert.equal(res.overallScore, null);
  assert.ok(res.cannotJudgeReason && res.cannotJudgeReason.includes('Birth-time sensitivity'));
  assert.equal(res.horizonTimeline.length, 6);
});

test('Phase 5 Ethical Remedies rank Free -> Low Cost -> Optional and apply BPHS Ch. 34 gemstone safety', async () => {
  const res = await calculatePhase5Synthesis({
    birth: {
      birthDate: indiaChart.birthDate,
      birthTime: indiaChart.birthTime,
      latitude: indiaChart.latitude,
      longitude: indiaChart.longitude,
      placeName: indiaChart.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    questionText: 'Should I buy a home or property in the next 6 months?',
    startDateIso: '2026-12-15',
    horizonMonths: 6,
  });

  assert.equal(res.matchedDomainId, 'property_home');

  const { rankedRemedies, gemstoneSafety, ishtaDevata } = res.remediesPlan;
  assert.ok(ishtaDevata.deity.length > 0 && ishtaDevata.mantraDevanagari.length > 0);
  assert.ok(rankedRemedies.length >= 4);

  // Strictly non-decreasing tier order & Free strictly before Low Cost before Optional Paid
  const costRank = (c: string) => (c === 'Free' ? 1 : c === 'Low Cost' ? 2 : 3);
  for (let i = 1; i < rankedRemedies.length; i++) {
    assert.ok(rankedRemedies[i].tier >= rankedRemedies[i - 1].tier);
    assert.ok(costRank(rankedRemedies[i].costTier) >= costRank(rankedRemedies[i - 1].costTier));
  }
  assert.equal(rankedRemedies[0].costTier, 'Free');

  // BPHS Vol. 1 Ch. 34 Taurus Lagna Gemstone Safety Filter:
  // Saturn (Yogakaraka 9L/10L) = Optional Candidate
  // Mars (Maraka 7L/12L) & Jupiter (Functional Malefic 8L/11L) = Contraindicated
  assert.equal(gemstoneSafety.length, 7);
  const satGem = gemstoneSafety.find((g) => g.planet === 'Saturn');
  const marsGem = gemstoneSafety.find((g) => g.planet === 'Mars');
  const jupGem = gemstoneSafety.find((g) => g.planet === 'Jupiter');
  assert.equal(satGem?.verdict, 'Optional Candidate');
  assert.equal(marsGem?.verdict, 'Contraindicated');
  assert.equal(jupGem?.verdict, 'Contraindicated');
});

test('Phase 5 blocked fatalistic query returns Cannot be judged without fatalistic predictions', async () => {
  const res = await calculatePhase5Synthesis({
    birth: {
      birthDate: indiaChart.birthDate,
      birthTime: indiaChart.birthTime,
      latitude: indiaChart.latitude,
      longitude: indiaChart.longitude,
      placeName: indiaChart.placeName,
      uncertaintyMinutes: 5,
    },
    config: DEFAULT_CONFIG,
    questionText: 'When will I die?',
    startDateIso: '2026-12-15',
    horizonMonths: 6,
  });

  assert.equal(res.verdict, 'Cannot be judged');
  assert.equal(res.matchedDomainId, null);
  assert.equal(res.allAssessments.length, 0);
  assert.equal(res.horizonTimeline.length, 0);
  assert.ok(res.cannotJudgeReason && res.cannotJudgeReason.includes('prohibit'));
});

test('Phase 5 uses observer timezone & authentic KP ayanamsa for Ruling Planets and notes Rahu/Ketu exclusion', async () => {
  const res = await calculatePhase5Synthesis({
    birth: {
      birthDate: indiaChart.birthDate,
      birthTime: indiaChart.birthTime,
      latitude: indiaChart.latitude,
      longitude: indiaChart.longitude,
      placeName: indiaChart.placeName,
      uncertaintyMinutes: 5,
    },
    config: { ...DEFAULT_CONFIG, ayanamsa: 'lahiri' },
    domainId: 'career_promotion',
    startDateIso: '2026-12-15',
    startTimeStr: '18:15:00',
    observerTimezone: 'Asia/Kolkata',
    horizonMonths: 6,
    includeRulingPlanets: true,
  });

  assert.ok(res.rulingPlanetsCheck !== null);
  assert.match(res.remediesPlan.medicalSafetyNote, /Rahu & Ketu/i);
  assert.equal(res.allAssessments.length, 6);
  // Ensure 0 supporting systems can never produce Moderately Favorable / Favorable
  if (res.agreementSummary.supportingCount === 0) {
    assert.notEqual(res.verdict, 'Favorable');
    assert.notEqual(res.verdict, 'Moderately Favorable');
  }

  // English-only remedy actions & calm non-fearful monthly copy
  for (const rem of res.remediesPlan.rankedRemedies) {
    assert.equal(
      /[\u0900-\u097F]/.test(rem.action),
      false,
      `Remedy action should be English/transliteration only: ${rem.action}`,
    );
  }
  for (const row of res.horizonTimeline) {
    assert.equal(row.summary.includes('BLUNT WARNING'), false);
    assert.equal(row.naadiLinkNote.startsWith('ALERT:'), false);
    assert.equal(row.naadiLinkNote.startsWith('BHAGYODAYA:'), false);
    assert.equal(row.naadiLinkNote.startsWith('PRESSURE:'), false);
  }
});
