import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidLocale, LOCALE_OPTIONS, TRANSLATIONS } from './translations.ts';

test('English is the sole configured locale with complete graha and rashi tables', () => {
  assert.deepEqual(LOCALE_OPTIONS.map((o) => o.id), ['en']);
  const en = TRANSLATIONS.en;
  assert.equal(Object.keys(en.grahas).length, 9);
  assert.equal(en.rashis.length, 12);
  for (const rashi of en.rashis) {
    assert.ok(rashi.trim().length > 0);
  }
});

test('isValidLocale accepts only English', () => {
  assert.equal(isValidLocale('en'), true);
  assert.equal(isValidLocale('te'), false);
  assert.equal(isValidLocale('hi'), false);
  assert.equal(isValidLocale('ta'), false);
  assert.equal(isValidLocale(null), false);
});
