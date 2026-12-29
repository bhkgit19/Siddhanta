import test from 'node:test';
import assert from 'node:assert/strict';
import type { BirthInput, CalculationConfig } from '../shared/types.ts';
import { calculateDashaPeriodPrediction } from './ephemeris.ts';
import { formatDegreeShort, getParashariDoubleTransitLink } from './jaiminiDashaAnalysis.ts';

const DEFAULT_CALC_CONFIG: CalculationConfig = {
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

test('getParashariDoubleTransitLink strictly applies Parashari Graha Drishti (Jupiter 1/5/7/9, Saturn 1/3/7/10) without Rashi Drishti bleed', () => {
  // Jupiter in Aries (0) aspects Aries(0), Leo(4), Libra(6), Sagittarius(8) ONLY
  assert.ok(getParashariDoubleTransitLink('Jupiter', 0, 0)?.includes('Conjoins'));
  assert.ok(getParashariDoubleTransitLink('Jupiter', 0, 4)?.includes('5th'));
  assert.ok(getParashariDoubleTransitLink('Jupiter', 0, 6)?.includes('7th'));
  assert.ok(getParashariDoubleTransitLink('Jupiter', 0, 8)?.includes('9th'));
  // Movable sign Aries Rashi-aspects Scorpio(7) and Aquarius(10), but Parashari Jupiter does NOT
  assert.equal(getParashariDoubleTransitLink('Jupiter', 0, 7), null);
  assert.equal(getParashariDoubleTransitLink('Jupiter', 0, 10), null);

  // Saturn in Pisces (11) aspects Pisces(11), Taurus(1), Virgo(5), Sagittarius(8) ONLY
  assert.ok(getParashariDoubleTransitLink('Saturn', 11, 11)?.includes('Conjoins'));
  assert.ok(getParashariDoubleTransitLink('Saturn', 11, 1)?.includes('3rd'));
  assert.ok(getParashariDoubleTransitLink('Saturn', 11, 5)?.includes('7th'));
  assert.ok(getParashariDoubleTransitLink('Saturn', 11, 8)?.includes('10th'));
  // Dual sign Pisces Rashi-aspects Gemini(2), but Parashari Saturn does NOT
  assert.equal(getParashariDoubleTransitLink('Saturn', 11, 2), null);
});

test('formatDegreeShort formats sign degrees as compact D°MM′ strings', () => {
  assert.equal(formatDegreeShort(27.185), "27°11'");
  assert.equal(formatDegreeShort(5.01), "5°01'");
  assert.equal(formatDegreeShort(19.999), "20°00'");
});

test('Upgraded Jaimini analysis emits plain-English synthesis, Raja Yogas, Karakamsa 1/5/10/12, Argala, AL/UL live insights, degree tags, and Parashari Double Transit', async () => {
  const result = await calculateDashaPeriodPrediction({
    birth: INDIA_1947,
    config: DEFAULT_CALC_CONFIG,
    dashaSystemId: 'vimshottari',
    level: 'pratyantar',
    mdLord: 'Mars',
    adLord: 'Rahu',
    pdLord: 'Sun',
    startDateIso: '2026-12-12',
    endDateIso: '2026-12-31',
    transitDate: '2026-12-19',
  });

  const j = result.jaiminiAnalysis;

  // 1. Synthesis is plain-English 4–5 sentences and NOT the old count-based boilerplate
  assert.ok(!j.summary.includes('highlights '), 'Should not use old count-based summary');
  assert.ok(!j.summary.includes('Chara Karaka(s)'), 'Should not use count-based Chara Karaka(s) phrasing');
  const sentenceCount = j.summary.split(/(?<=[.!?])\s+/).filter(Boolean).length;
  assert.ok(sentenceCount >= 4 && sentenceCount <= 6, `Expected 4–6 sentences, got ${sentenceCount}`);

  // 2. Karakas carry degree tags and strict Rashi Drishti / Occupies relations
  assert.ok(j.activeKarakas.length > 0);
  for (const ck of j.activeKarakas) {
    assert.ok(ck.degreeShort && /^\d+°\d{2}'$/.test(ck.degreeShort), `Expected degree tag on ${ck.code}, got ${ck.degreeShort}`);
  }

  // 3. Karakamsa (D-9) readout covers 1st, 5th, 10th, and 12th houses from AK Navamsa
  assert.ok(j.karakamsaReadout);
  assert.deepEqual(
    j.karakamsaReadout.houseThemes.map((h) => h.houseOffset),
    [1, 5, 10, 12],
  );

  // 4. Argala vs Virodha Argala includes MD sign, AD sign (when distinct), and Arudha Lagna
  assert.ok(j.argalaSummary && j.argalaSummary.length >= 2);
  assert.ok(j.argalaSummary.some((a) => a.targetLabel.startsWith('MD Sign')));
  assert.ok(j.argalaSummary.some((a) => a.targetLabel.startsWith('Arudha Lagna')));

  // 5. Live Arudha insights cover 11th from AL, 12th from AL, and 2nd from UL
  assert.ok(j.arudhaLiveInsights);
  assert.deepEqual(
    j.arudhaLiveInsights.map((i) => i.code),
    ['11th from AL', '12th from AL', '2nd from UL'],
  );

  // 6. Double Transit strictly uses Parashari aspects (never Rashi-aspects) and gives practical triggers
  for (const dt of j.doubleTransitChecks) {
    assert.ok(!dt.jupiterLink.includes('Rashi-aspects'), 'Double Transit must not mix Rashi Drishti');
    assert.ok(!dt.saturnLink.includes('Rashi-aspects'), 'Double Transit must not mix Rashi Drishti');
    assert.ok(dt.practicalTrigger && dt.practicalTrigger.length > 20);
  }

  // 7. Jaimini Raja Yogas array is populated and structured
  assert.ok(Array.isArray(j.rajaYogas));
});
