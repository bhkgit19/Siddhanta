import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChart, calculateTransitOverlay } from './ephemeris.ts';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './referenceCharts.ts';
import { buildAshtakavargaPredictionReport } from './ashtakavargaPredictions.ts';

const INDIA_1947 = REFERENCE_CHARTS[0]; // 1947-08-15 00:00:00 IST New Delhi
const AS_OF = '2026-12-24';

test('Executive Briefing synthesizes all Ashtakavarga layers cleanly with zero bad values or fatalism', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const report = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  const brief = report.executiveBriefing;

  assert.ok(brief.archetypeTitle.length > 8);
  assert.ok(brief.archetypeStory.length > 100);
  assert.equal(brief.coreSignals.length, 6);
  assert.equal(brief.pillars.length, 4);
  assert.deepEqual(
    brief.pillars.map((p) => p.id),
    ['career_wealth', 'love_partnerships', 'vitality_peace', 'timing_momentum'],
  );
  assert.ok(brief.eyeOpeners.length >= 4);
  assert.equal(brief.actionTakeaways.length, 5);
  assert.ok(brief.watchNowStrip.length >= 1);

  // Must surface the 1947 chart's exact Poorna (Venus 8) + Chhidra (Moon 0) paradox
  const cpCard = brief.eyeOpeners.find((e) => e.id === 'chhidra-poorna');
  assert.ok(cpCard, 'expected Chhidra/Poorna paradox eye-opener');
  assert.match(cpCard.insight, /Venus.*Taurus/i);
  assert.match(cpCard.insight, /Moon.*Gemini/i);

  const serialized = JSON.stringify(brief);
  assert.ok(!serialized.includes('undefined'), 'contains literal undefined');
  assert.ok(!serialized.includes('NaN'), 'contains literal NaN');
  assert.ok(!/will die|death date|life expectancy is/i.test(serialized));

  // Determinism
  const second = buildAshtakavargaPredictionReport({ calcResult, asOfDateIso: AS_OF });
  assert.deepEqual(second.executiveBriefing, brief);
});

test('Executive Briefing integrates live transit overlays into watch-now strip and Active Now eye-opener', async () => {
  const calcResult = await calculateChart(INDIA_1947, DEFAULT_CONFIG);
  const overlay = await calculateTransitOverlay(INDIA_1947, DEFAULT_CONFIG, AS_OF, '12:00:00');
  const report = buildAshtakavargaPredictionReport({
    calcResult,
    asOfDateIso: AS_OF,
    transitOverlay: overlay,
  });
  const brief = report.executiveBriefing;

  assert.ok(brief.eyeOpeners.some((e) => e.id === 'live-sky-now'));
  assert.ok(
    brief.watchNowStrip.some((line) => line.includes('Paka Lagna:') || line.includes('confluence')),
  );
});
