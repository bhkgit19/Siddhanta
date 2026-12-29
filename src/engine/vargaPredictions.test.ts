import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateChart } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import {
  PREDICTION_THEME_GROUPS,
  buildGeneralPredictionsReport,
} from './vargaPredictions.ts';

test('General Predictions engine generates 16 detailed plain-English divisional chart chapters without jargon', async () => {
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
    DEFAULT_CONFIG,
  );

  const report = buildGeneralPredictionsReport(calc, india.displayName);

  assert.equal(report.personName, india.displayName);
  assert.equal(report.chapters.length, 16);
  assert.equal(report.lifeHighlights.length, 4);
  assert.ok(report.overviewParagraphs.length === 3);
  assert.ok(report.currentPhaseSummary.length > 40);

  const vargaIds = report.chapters.map((c) => c.vargaId);
  for (const expected of [
    'D1',
    'D2',
    'D3',
    'D4',
    'D7',
    'D9',
    'D10',
    'D12',
    'D16',
    'D20',
    'D24',
    'D27',
    'D30',
    'D40',
    'D45',
    'D60',
  ]) {
    assert.ok(vargaIds.includes(expected as (typeof vargaIds)[number]), `Missing ${expected}`);
  }

  assert.equal(report.parashariInsights.length, 7);
  assert.equal(report.planetaryConditionInsights.length, 4);
  assert.ok(report.birthPanchangSummary.includes('Birth'));
  assert.ok(calc.phase2.avasthas.every((a) => Boolean(a.lajjitadi) && Boolean(a.sayanadi)));

  // Every chapter must have 3 descriptive paragraphs, strengths, watch-outs, tip, and zero heavy Sanskrit jargon in body prose
  const jargonTerms = ['Vimshopaka', 'Shadbala', 'Ashtakavarga', 'Sub-Lord', 'Moolatrikona', 'Navamsha', 'Dashamsha', 'Shashtiamsha'];
  for (const ch of report.chapters) {
    assert.equal(ch.detailedParagraphs.length, 3, `${ch.vargaId} should have 3 paragraphs`);
    assert.ok(ch.keyStrengths.length >= 3, `${ch.vargaId} should have >=3 strengths`);
    assert.ok(ch.watchOuts.length >= 2, `${ch.vargaId} should have >=2 watch-outs`);
    assert.ok(ch.practicalTip.length > 25, `${ch.vargaId} should have an actionable tip`);
    assert.ok(ch.parashariSummary && ch.parashariSummary.includes('SAV H'), `${ch.vargaId} should include SAV summary`);
    assert.ok(ch.technicalBasis.includes('Avasthas'), `${ch.vargaId} should include Avasthas in technicalBasis`);
    assert.ok(ch.technicalBasis.includes('Shadbala & Vimshopaka'), `${ch.vargaId} should include Shadbala & Vimshopaka`);
    assert.ok(ch.technicalBasis.includes('Functional Role'), `${ch.vargaId} should include Lagna-specific Functional Role`);
    if (ch.vargaId === 'D60') {
      assert.ok(ch.technicalBasis.includes('D-60 Deities'), 'D60 should include D-60 Deities');
      assert.ok(ch.technicalBasis.includes('D-150 Nadiamsha'), 'D60 should include D-150 Nadiamsha');
    } else if (ch.vargaId !== 'D1') {
      assert.ok(ch.technicalBasis.includes('Cross-Chart Dignity'), `${ch.vargaId} should include Cross-Chart Dignity`);
    }
    assert.ok(PREDICTION_THEME_GROUPS.includes(ch.themeGroup));

    const prose = [ch.headline, ...ch.detailedParagraphs, ch.practicalTip].join(' ');
    for (const term of jargonTerms) {
      assert.equal(
        prose.includes(term),
        false,
        `Plain-English prose in ${ch.vargaId} should not contain technical term "${term}"`,
      );
    }
  }
});

test('General Predictions dynamically differ between two distinct birth charts', async () => {
  const chartA = REFERENCE_CHARTS[0];
  const chartB = REFERENCE_CHARTS[1];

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
      DEFAULT_CONFIG,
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
      DEFAULT_CONFIG,
    ),
  ]);

  const reportA = buildGeneralPredictionsReport(calcA, chartA.displayName);
  const reportB = buildGeneralPredictionsReport(calcB, chartB.displayName);

  assert.notEqual(reportA.overviewHeadline, reportB.overviewHeadline);
  const diffCount = reportA.chapters.filter(
    (ch, idx) => ch.headline !== reportB.chapters[idx].headline,
  ).length;
  assert.ok(diffCount >= 10, `Expected at least 10 distinct divisional headlines across different charts, got ${diffCount}`);
});
