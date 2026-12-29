import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeChartTabPref } from './syncStore.ts';

test('normalizeChartTabPref migrates legacy tools sub-tabs to canonical locations', () => {
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'research' }),
    { destination: 'btr', readingsSubTab: 'life_guide', toolsSubTab: 'muhurta' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'analysis' }),
    { destination: 'chart', readingsSubTab: 'life_guide', toolsSubTab: 'muhurta' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'tajika' }),
    { destination: 'readings', readingsSubTab: 'tajika', toolsSubTab: 'muhurta' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'tithi_pravesh' }),
    { destination: 'readings', readingsSubTab: 'tithi_pravesh', toolsSubTab: 'muhurta' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'chakras' }),
    { destination: 'chakras', readingsSubTab: 'life_guide', toolsSubTab: 'muhurta' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'vastu' }),
    { destination: 'vastu', readingsSubTab: 'life_guide', toolsSubTab: 'muhurta' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'systems' }),
    { destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'muhurta' },
  );
});

test('normalizeChartTabPref preserves canonical preferences and drops invalid values', () => {
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'roadmap' }),
    { destination: 'tools', readingsSubTab: 'life_guide', toolsSubTab: 'roadmap' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'readings', readingsSubTab: 'tajika', toolsSubTab: 'research' }),
    { destination: 'readings', readingsSubTab: 'tajika', toolsSubTab: 'muhurta' },
  );
  assert.deepEqual(
    normalizeChartTabPref({ destination: 'bogus', readingsSubTab: 'bogus', toolsSubTab: 'bogus' }),
    { destination: 'today', readingsSubTab: 'life_guide', toolsSubTab: 'muhurta' },
  );
  assert.equal(normalizeChartTabPref(null), null);
  assert.equal(normalizeChartTabPref('not-an-object'), null);
});
