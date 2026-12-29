import test from 'node:test';
import assert from 'node:assert/strict';
import type { BtrLifeEvent } from '../shared/types.ts';
import {
  areBtrEventListsEqual,
  parseBtrEventsMap,
  resolveSavedBtrEvents,
  updateBtrEventInList,
  validateBtrEventDraft,
} from './btrEventsStore.ts';

test('validateBtrEventDraft rejects malformed dates and empty labels', () => {
  assert.notEqual(
    validateBtrEventDraft({
      dateIso: '2020-02-30',
      label: 'Impossible calendar date',
      category: 'career_promotion',
      split: 'training',
    }),
    null,
  );
  assert.notEqual(
    validateBtrEventDraft({
      dateIso: '2020-06-15',
      label: '   ',
      category: 'career_promotion',
      split: 'training',
    }),
    null,
  );
  assert.equal(
    validateBtrEventDraft({
      dateIso: '2020-06-15',
      label: 'First promotion',
      category: 'career_promotion',
      split: 'holdout',
    }),
    null,
  );
});

test('updateBtrEventInList edits an event in place and keeps chronological order', () => {
  const initial: BtrLifeEvent[] = [
    {
      id: 'ev_1',
      dateIso: '2010-05-01',
      label: 'Graduation',
      category: 'education_award',
      split: 'training',
    },
    {
      id: 'ev_2',
      dateIso: '2015-08-10',
      label: 'Promotion',
      category: 'career_promotion',
      split: 'training',
    },
  ];

  const updated = updateBtrEventInList(initial, 'ev_2', {
    dateIso: '2008-03-12',
    label: 'Relocated to new city',
    category: 'property_relocation',
    split: 'holdout',
  });

  assert.equal(updated.length, 2);
  assert.equal(updated[0].id, 'ev_2');
  assert.equal(updated[0].dateIso, '2008-03-12');
  assert.equal(updated[0].label, 'Relocated to new city');
  assert.equal(updated[0].category, 'property_relocation');
  assert.equal(updated[0].split, 'holdout');
  assert.equal(areBtrEventListsEqual(initial, updated), false);
});

test('resolveSavedBtrEvents prefers chart-stored events, then local map, then deterministic defaults', () => {
  const customA: BtrLifeEvent[] = [
    {
      id: 'custom_1',
      dateIso: '2016-04-20',
      label: 'Marriage Ceremony',
      category: 'marriage_partnership',
      split: 'training',
    },
  ];
  const customB: BtrLifeEvent[] = [
    {
      id: 'local_1',
      dateIso: '2019-11-05',
      label: 'First Home Purchase',
      category: 'property_relocation',
      split: 'holdout',
    },
  ];

  const fromChart = resolveSavedBtrEvents(
    { id: 'chart_a', birthDate: '1990-01-01', btrEvents: customA },
    { chart_a: customB },
  );
  assert.equal(fromChart.hasSavedCustomEvents, true);
  assert.equal(fromChart.events[0].id, 'custom_1');

  const fromLocal = resolveSavedBtrEvents(
    { id: 'chart_b', birthDate: '1990-01-01' },
    { chart_b: customB },
  );
  assert.equal(fromLocal.hasSavedCustomEvents, true);
  assert.equal(fromLocal.events[0].id, 'local_1');

  const fallback = resolveSavedBtrEvents(
    { id: 'chart_c', birthDate: '1990-01-01' },
    {},
  );
  assert.equal(fallback.hasSavedCustomEvents, false);
  assert.equal(fallback.events.length, 18);
});

test('parseBtrEventsMap sanitizes corrupt entries and preserves valid per-chart lists', () => {
  const raw = JSON.stringify({
    chart_1: [
      {
        id: 'ok_1',
        dateIso: '2012-09-14',
        label: 'Overseas Assignment',
        category: 'foreign_travel',
        split: 'training',
      },
      {
        id: 'bad_1',
        dateIso: 'not-a-date',
        label: 'Invalid',
        category: 'foreign_travel',
        split: 'training',
      },
    ],
    chart_empty: [{ id: 'bad_2', dateIso: '2020-99-99', label: 'Bad', category: 'unknown', split: 'training' }],
  });

  const parsed = parseBtrEventsMap(raw);
  assert.equal(Object.keys(parsed).length, 1);
  assert.equal(parsed.chart_1.length, 1);
  assert.equal(parsed.chart_1[0].label, 'Overseas Assignment');
  assert.deepEqual(parseBtrEventsMap('{broken json'), {});
});
