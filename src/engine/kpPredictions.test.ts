import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateChart } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildKpGeneralPredictionsReport } from './kpPredictions.ts';

test('KP General Predictions generates 14 plain-English chapters and chronological age milestones without jargon', async () => {
  const india = REFERENCE_CHARTS[0];
  const calc = await calculateChart(
    {
      birthDate: india.birthDate,
      birthTime: india.birthTime,
      latitude: india.latitude,
      longitude: india.longitude,
      placeName: india.placeName,
      uncertaintyMinutes: 5,
    },
    { ...DEFAULT_CONFIG, ayanamsa: 'kp' },
  );

  const report = buildKpGeneralPredictionsReport(
    calc,
    india.displayName,
    india.birthDate,
    '2026-04-15',
  );

  assert.equal(report.personName, india.displayName);
  assert.equal(report.isKpAyanamsa, true);
  assert.equal(report.chapters.length, 14);
  assert.ok(report.kpCilSummary && report.kpCilSummary.length > 10);
  assert.ok(report.punarphooSummary && report.punarphooSummary.length > 10);
  assert.ok(report.badhakaMarakaSummary && report.badhakaMarakaSummary.length > 10);
  assert.ok(report.fortunaSummary && report.fortunaSummary.length > 10);
  assert.equal(report.lifeStages.length, 5);
  assert.equal(report.summaryHighlights.length, 4);
  assert.equal(report.overviewParagraphs.length, 3);
  assert.ok(report.currentChapterNote.length > 40);
  assert.ok(
    report.allMilestones.length >= 16,
    `Expected at least 16 age milestones across life stages, got ${report.allMilestones.length}`,
  );

  // Verify chronological ordering of allMilestones
  for (let i = 1; i < report.allMilestones.length; i++) {
    const prev = report.allMilestones[i - 1];
    const curr = report.allMilestones[i];
    assert.ok(
      prev.startAge <= curr.startAge,
      `Milestones must be sorted chronologically: ${prev.startAge} should be <= ${curr.startAge}`,
    );
  }

  // Verify lifeStages sum matches allMilestones
  const stageTotal = report.lifeStages.reduce((sum, s) => sum + s.milestones.length, 0);
  assert.equal(stageTotal, report.allMilestones.length);

  // Verify plain-English prose contains zero heavy KP technical jargon
  const jargonTerms = [
    'Sub-Lord',
    'Bhukti',
    'Significator',
    'Placidus',
    'Cusp',
    'Nakshatra',
    'Vimshottari',
  ];

  for (const ch of report.chapters) {
    assert.equal(ch.detailedParagraphs.length, 3, `${ch.id} should have 3 detailed paragraphs`);
    assert.ok(ch.keyHighlights.length >= 3, `${ch.id} should have >=3 highlights`);
    assert.ok(ch.thingsToWatch.length >= 2, `${ch.id} should have >=2 things to watch`);
    assert.ok(ch.practicalAdvice.length > 20, `${ch.id} should have practical advice`);
    assert.ok(ch.milestoneWindows.length >= 1, `${ch.id} should have at least 1 milestone window`);
    assert.ok(ch.technicalBasis.includes('KP Cusp'), `${ch.id} should keep KP basis in optional note`);

    const chapterProse = [
      ch.headline,
      ...ch.detailedParagraphs,
      ...ch.keyHighlights,
      ...ch.thingsToWatch,
      ch.practicalAdvice,
    ].join(' ');

    for (const term of jargonTerms) {
      assert.equal(
        chapterProse.includes(term),
        false,
        `Plain-English prose in chapter "${ch.id}" should not contain technical term "${term}"`,
      );
    }
  }

  for (const m of report.allMilestones) {
    assert.ok(m.startAge >= 0 && m.endAge >= m.startAge);
    const msProse = [m.title, m.description, m.guidance].join(' ');
    for (const term of jargonTerms) {
      assert.equal(
        msProse.includes(term),
        false,
        `Plain-English milestone "${m.id}" should not contain technical term "${term}"`,
      );
    }
  }
});

test('KP General Predictions and age milestones differ meaningfully across distinct birth charts', async () => {
  const chartA = REFERENCE_CHARTS[0];
  const chartB = REFERENCE_CHARTS[1];
  const kpConfig = { ...DEFAULT_CONFIG, ayanamsa: 'kp' as const };

  const [calcA, calcB] = await Promise.all([
    calculateChart(
      {
        birthDate: chartA.birthDate,
        birthTime: chartA.birthTime,
        latitude: chartA.latitude,
        longitude: chartA.longitude,
        placeName: chartA.placeName,
        uncertaintyMinutes: 5,
      },
      kpConfig,
    ),
    calculateChart(
      {
        birthDate: chartB.birthDate,
        birthTime: chartB.birthTime,
        latitude: chartB.latitude,
        longitude: chartB.longitude,
        placeName: chartB.placeName,
        uncertaintyMinutes: 5,
      },
      kpConfig,
    ),
  ]);

  const reportA = buildKpGeneralPredictionsReport(calcA, chartA.displayName, chartA.birthDate, '2026-04-15');
  const reportB = buildKpGeneralPredictionsReport(calcB, chartB.displayName, chartB.birthDate, '2026-04-15');

  assert.notEqual(reportA.overviewHeadline, reportB.overviewHeadline);
  const diffChapters = reportA.chapters.filter(
    (ch, idx) => ch.headline !== reportB.chapters[idx].headline,
  ).length;
  assert.ok(
    diffChapters >= 6,
    `Expected at least 6 distinct KP chapter headlines across different charts, got ${diffChapters}`,
  );

  const ageSigA = reportA.allMilestones.map((m) => `${m.aspectId}:${m.startAge}-${m.endAge}`).join('|');
  const ageSigB = reportB.allMilestones.map((m) => `${m.aspectId}:${m.startAge}-${m.endAge}`).join('|');
  assert.notEqual(ageSigA, ageSigB, 'Milestone age windows should differ between distinct charts');
});

test('KP live timing check uses dynamic active houses, observer time, and Moon speedLongitude', async () => {
  const india = REFERENCE_CHARTS[0];
  const kpConfig = { ...DEFAULT_CONFIG, ayanamsa: 'kp' as const };
  const birth = {
    birthDate: india.birthDate,
    birthTime: india.birthTime,
    latitude: india.latitude,
    longitude: india.longitude,
    placeName: india.placeName,
    uncertaintyMinutes: 5,
  };
  const { calculateTransitOverlay } = await import('./ephemeris.ts');
  const [calc, transits] = await Promise.all([
    calculateChart(birth, kpConfig),
    calculateTransitOverlay(birth, kpConfig, '2026-04-15', '18:30:00', 'Asia/Kolkata'),
  ]);

  const moon = transits.planets.find((p) => p.id === 'Moon');
  assert.ok(moon && Number.isFinite(moon.speedLongitude), 'Transit Moon must expose speedLongitude');

  const report = buildKpGeneralPredictionsReport(calc, india.displayName, india.birthDate, '2026-04-15', {
    transitOverlays: transits.planets,
    transitTime: '18:30:00',
    transitMoonSpeedLon: moon.speedLongitude,
  });

  assert.ok(report.liveTimingCheck, 'Expected liveTimingCheck when transits are supplied');
  assert.match(
    report.liveTimingCheck.starSubSummary,
    /\(H\d+(?:, H\d+)*\)/,
    'Expected starSubSummary to cite dynamically derived active houses',
  );
  assert.ok(
    report.liveTimingCheck.moonGoAheadStatus.length > 0 &&
      report.liveTimingCheck.moonGoAheadDetail.length > 0,
  );
});

test('KP Milestones copy uses correct articles, 6 special stars, and no 30°00′ boundary labels', async () => {
  const kpConfig = { ...DEFAULT_CONFIG, ayanamsa: 'kp' as const };
  for (const ref of REFERENCE_CHARTS.slice(0, 2)) {
    const calc = await calculateChart(
      {
        birthDate: ref.birthDate,
        birthTime: ref.birthTime,
        latitude: ref.latitude,
        longitude: ref.longitude,
        placeName: ref.placeName,
        uncertaintyMinutes: 5,
      },
      kpConfig,
    );
    const report = buildKpGeneralPredictionsReport(calc, ref.displayName, ref.birthDate, '2026-04-15');
    assert.equal(report.currentChapterNote.includes('Leaning on '), false);

    const allHeadlines = [report.overviewHeadline, ...report.chapters.map((c) => c.headline)].join(' | ');
    assert.equal(
      /\b[aA]\s+(?:original|optimistic|analytical|intuitive)\b/.test(allHeadlines),
      false,
      `Found vowel article mismatch in headlines: ${allHeadlines}`,
    );

    const starLens = report.sensitiveTimingLens.find((l) => l.label.startsWith('Special Lunar Star Switches'));
    assert.ok(starLens);
    assert.equal(starLens.highlight.split(' · ').length, 6, 'Expected all 6 counted stars in highlight');

    const bbLens = report.sensitiveTimingLens.find((l) => l.label.startsWith('Bhrigu Bindu'));
    assert.ok(bbLens);
    assert.equal(bbLens.guidance.includes("30°00'"), false, 'Bhrigu Bindu must never display 30°00′');
  }
});
