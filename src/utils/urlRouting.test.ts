import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ROUTE, formatRouteHash, parseRouteHash } from './urlRouting.ts';

test('formatRouteHash emits canonical hash routes for every destination', () => {
  assert.equal(formatRouteHash(DEFAULT_ROUTE), '#/today');
  assert.equal(formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chart' }), '#/chart');
  assert.equal(formatRouteHash({ ...DEFAULT_ROUTE, destination: 'dashas' }), '#/dashas');
  assert.equal(formatRouteHash({ ...DEFAULT_ROUTE, destination: 'jaimini' }), '#/jaimini');
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'readings', readingsSubTab: 'master_verdict' }),
    '#/readings/master_verdict',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'readings', readingsSubTab: 'scanner' }),
    '#/readings/scanner',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'kp', kpSubTab: 'milestones' }),
    '#/kp',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'kp', kpSubTab: 'sub_subs' }),
    '#/kp/sub_subs',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'bhrigu_nadi', bhriguNadiSubTab: 'overview' }),
    '#/bhrigu-nadi',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'bhrigu_nadi', bhriguNadiSubTab: 'transits' }),
    '#/bhrigu-nadi/transits',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chakras' }),
    '#/chakras',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'prashna' }),
    '#/prashna',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'vastu' }),
    '#/vastu',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'btr' }),
    '#/btr',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'readings', readingsSubTab: 'tajika' }),
    '#/readings/tajika',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'readings', readingsSubTab: 'tithi_pravesh' }),
    '#/readings/tithi_pravesh',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'tools', toolsSubTab: 'muhurta' }),
    '#/tools/muhurta',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'tools', toolsSubTab: 'lal_kitab' }),
    '#/tools/lal_kitab',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'tools', toolsSubTab: 'ancillary' }),
    '#/tools/ancillary',
  );
});

test('parseRouteHash parses canonical routes and friendly aliases', () => {
  assert.deepEqual(parseRouteHash('#/today'), { destination: 'today' });
  assert.deepEqual(parseRouteHash('#/chart'), { destination: 'chart', chartSubTab: 'charts' });
  assert.deepEqual(parseRouteHash('#/readings/kp'), {
    destination: 'kp',
    kpSubTab: 'milestones',
  });
  assert.deepEqual(parseRouteHash('#/readings/kp_milestones'), {
    destination: 'kp',
    kpSubTab: 'milestones',
  });
  assert.deepEqual(parseRouteHash('#/kp'), {
    destination: 'kp',
    kpSubTab: 'milestones',
  });
  assert.deepEqual(parseRouteHash('#/kp/sub-subs'), {
    destination: 'kp',
    kpSubTab: 'sub_subs',
  });
  assert.deepEqual(parseRouteHash('#/bhrigu-nadi'), {
    destination: 'bhrigu_nadi',
    bhriguNadiSubTab: 'overview',
  });
  assert.deepEqual(parseRouteHash('#/bhrigu-nadi/transits'), {
    destination: 'bhrigu_nadi',
    bhriguNadiSubTab: 'transits',
  });
  assert.deepEqual(parseRouteHash('#/bnn/trines'), {
    destination: 'bhrigu_nadi',
    bhriguNadiSubTab: 'trines',
  });
  assert.deepEqual(parseRouteHash('#/nadi/bsp'), {
    destination: 'bhrigu_nadi',
    bhriguNadiSubTab: 'bsp_nadi',
  });
  assert.deepEqual(parseRouteHash('#/readings/life-guide'), {
    destination: 'readings',
    readingsSubTab: 'life_guide',
  });
  assert.deepEqual(parseRouteHash('#/readings/master_verdict'), {
    destination: 'readings',
    readingsSubTab: 'master_verdict',
  });
  assert.deepEqual(parseRouteHash('#/readings/master-verdict'), {
    destination: 'readings',
    readingsSubTab: 'master_verdict',
  });
  assert.deepEqual(parseRouteHash('#/readings/verdict'), {
    destination: 'readings',
    readingsSubTab: 'master_verdict',
  });
  assert.deepEqual(parseRouteHash('#/chakras'), { destination: 'chakras' });
  assert.deepEqual(parseRouteHash('#/sbc'), { destination: 'chakras' });
  assert.deepEqual(parseRouteHash('#/tools/chakras'), { destination: 'chakras' });
  assert.deepEqual(parseRouteHash('#/tools/sbc'), { destination: 'chakras' });
  assert.deepEqual(parseRouteHash('#/readings/tajika'), {
    destination: 'readings',
    readingsSubTab: 'tajika',
  });
  assert.deepEqual(parseRouteHash('#/tools/tajika'), {
    destination: 'readings',
    readingsSubTab: 'tajika',
  });
  assert.deepEqual(parseRouteHash('#/readings/tp'), {
    destination: 'readings',
    readingsSubTab: 'tithi_pravesh',
  });
  assert.deepEqual(parseRouteHash('#/tools/tp'), {
    destination: 'readings',
    readingsSubTab: 'tithi_pravesh',
  });
  assert.deepEqual(parseRouteHash('#/prashna'), { destination: 'prashna' });
  assert.deepEqual(parseRouteHash('#/kp-horary'), { destination: 'prashna' });
  assert.deepEqual(parseRouteHash('#/tools/prashna'), { destination: 'prashna' });
  assert.deepEqual(parseRouteHash('#/vastu'), { destination: 'vastu' });
  assert.deepEqual(parseRouteHash('#/tools/vastu'), { destination: 'vastu' });
  assert.deepEqual(parseRouteHash('#/btr'), { destination: 'btr' });
  assert.deepEqual(parseRouteHash('#/tools/research'), { destination: 'btr' });
  assert.deepEqual(parseRouteHash('#/tools/btr'), { destination: 'btr' });
  assert.deepEqual(parseRouteHash('#/tools/muhurta'), {
    destination: 'tools',
    toolsSubTab: 'muhurta',
  });
  assert.deepEqual(parseRouteHash('#/tools/lal-kitab'), {
    destination: 'tools',
    toolsSubTab: 'lal_kitab',
  });
  assert.deepEqual(parseRouteHash('#/tools/ancillary'), {
    destination: 'tools',
    toolsSubTab: 'ancillary',
  });
  assert.deepEqual(parseRouteHash('#/tools/systems'), {
    destination: 'tools',
    toolsSubTab: 'muhurta',
  });
});

test('parseRouteHash gracefully ignores empty, legacy anchor, or unknown routes', () => {
  assert.equal(parseRouteHash(''), null);
  assert.equal(parseRouteHash('#'), null);
  assert.equal(parseRouteHash('#top'), null);
  assert.equal(parseRouteHash('#/unknown'), null);
  // Unknown sub-tab still preserves valid top-level destination
  assert.deepEqual(parseRouteHash('#/tools/nonexistent'), { destination: 'tools' });
  assert.deepEqual(parseRouteHash('#/readings/nonexistent'), { destination: 'readings' });
});

test('deep Analysis & Ashtakavarga routes format, parse, and support friendly shortcuts', () => {
  assert.equal(
    formatRouteHash({
      ...DEFAULT_ROUTE,
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: 'overview',
    }),
    '#/chart/ashtakavarga',
  );
  assert.equal(
    formatRouteHash({
      ...DEFAULT_ROUTE,
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: 'deep',
      sectionId: 'av-lagna-bav',
    }),
    '#/chart/ashtakavarga/deep/av-lagna-bav',
  );
  assert.equal(
    formatRouteHash({
      ...DEFAULT_ROUTE,
      destination: 'chart',
      chartSubTab: 'analysis',
      analysisSubTab: 'shadbala',
    }),
    '#/chart/analysis/shadbala',
  );

  // Legacy #/tools/analysis/ashtakavarga/... and #/ashtakavarga/... resolve cleanly to Parashari -> Ashtakavarga
  assert.deepEqual(parseRouteHash('#/tools/analysis/ashtakavarga/deep/av-lagna-bav'), {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'deep',
    sectionId: 'av-lagna-bav',
  });
  assert.deepEqual(parseRouteHash('#/tools/ashtakavarga/deep/av-lagna-bav'), {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'deep',
    sectionId: 'av-lagna-bav',
  });
  assert.deepEqual(parseRouteHash('#/tools/ashtakavarga/houses-planets'), {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'houses_planets',
  });
  assert.deepEqual(parseRouteHash('#/tools/roadmap'), {
    destination: 'tools',
    toolsSubTab: 'roadmap',
  });
  assert.deepEqual(parseRouteHash('#/ashtakavarga/deep/lagna-bav'), {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'deep',
    sectionId: 'av-lagna-bav',
  });
  assert.deepEqual(parseRouteHash('#/lagna-bav'), {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'deep',
    sectionId: 'av-lagna-bav',
  });
  assert.deepEqual(parseRouteHash('#/chart/ashtakavarga/deep/av-lagna-bav'), {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'deep',
    sectionId: 'av-lagna-bav',
  });
  assert.deepEqual(parseRouteHash('#/shadbala'), {
    destination: 'chart',
    chartSubTab: 'analysis',
    analysisSubTab: 'shadbala',
  });
  assert.deepEqual(parseRouteHash('#/yogas'), {
    destination: 'chart',
    chartSubTab: 'analysis',
    analysisSubTab: 'yogas',
  });
  assert.deepEqual(parseRouteHash('#/parashari'), {
    destination: 'chart',
    chartSubTab: 'charts',
  });
  assert.deepEqual(parseRouteHash('#/parashari/analysis/yogas'), {
    destination: 'chart',
    chartSubTab: 'analysis',
    analysisSubTab: 'yogas',
  });
  assert.deepEqual(parseRouteHash('#/tools/analysis/ashtakavarga/houses-planets'), {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'houses_planets',
  });
});

test('chart id round-trips through hash routes as ?chart=<id>', () => {
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'today', chartId: 'ref-india-1947' }),
    '#/today?chart=ref-india-1947',
  );
  assert.equal(
    formatRouteHash({
      ...DEFAULT_ROUTE,
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: 'deep',
      sectionId: 'av-lagna-bav',
      chartId: 'chart user/1',
    }),
    '#/chart/ashtakavarga/deep/av-lagna-bav?chart=chart%20user%2F1',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'tools', toolsSubTab: 'roadmap', chartId: 'ref-nyc-dst-1955' }),
    '#/tools/roadmap?chart=ref-nyc-dst-1955',
  );

  assert.deepEqual(
    parseRouteHash('#/chart/ashtakavarga/deep/av-lagna-bav?chart=ref-nyc-dst-1955'),
    {
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: 'deep',
      sectionId: 'av-lagna-bav',
      chartId: 'ref-nyc-dst-1955',
    },
  );
  // Chart ids keep their original casing; only the route path is normalized.
  assert.deepEqual(parseRouteHash('#/Chart/Analysis/Shadbala?chart=My_Chart-AbC'), {
    destination: 'chart',
    chartSubTab: 'analysis',
    analysisSubTab: 'shadbala',
    chartId: 'My_Chart-AbC',
  });
  assert.deepEqual(
    parseRouteHash('#/chart/ashtakavarga/deep/av-lagna-bav?chart=chart%20user%2F1'),
    {
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: 'deep',
      sectionId: 'av-lagna-bav',
      chartId: 'chart user/1',
    },
  );
  // Unknown query params are ignored; routes without ?chart stay chart-agnostic.
  assert.deepEqual(parseRouteHash('#/today?foo=1'), { destination: 'today' });
  assert.deepEqual(parseRouteHash('#/today?chart='), { destination: 'today' });
});

test('dashas, jaimini and chakra sub-tab routes format, parse and accept aliases', () => {
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'dashas', dashasTab: 'overview' }),
    '#/dashas',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'dashas', dashasTab: 'bphs-transits' }),
    '#/dashas/bphs-transits',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'dashas', dashasTab: 'kp' }),
    '#/dashas/kp',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'dashas', dashasTab: 'timeline' }),
    '#/dashas/timeline',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'jaimini', jaiminiSubTab: 'predictions' }),
    '#/jaimini',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'jaimini', jaiminiSubTab: 'foundations' }),
    '#/jaimini/foundations',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'jaimini', jaiminiSubTab: 'argala' }),
    '#/jaimini/argala',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'jaimini', jaiminiSubTab: 'dashas' }),
    '#/jaimini/dashas',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chakras', chakraSubTab: 'sbc' }),
    '#/chakras',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chakras', chakraSubTab: 'sudarshana' }),
    '#/chakras/sudarshana',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chakras', chakraSubTab: 'kota' }),
    '#/chakras/kota',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chakras', chakraSubTab: 'sanghatta' }),
    '#/chakras/sanghatta',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chakras', chakraSubTab: 'kurma' }),
    '#/chakras/kurma',
  );
  assert.equal(
    formatRouteHash({ ...DEFAULT_ROUTE, destination: 'chakras', chakraSubTab: 'kalanala' }),
    '#/chakras/kalanala',
  );

  assert.deepEqual(parseRouteHash('#/dashas'), { destination: 'dashas', dashasTab: 'overview' });
  assert.deepEqual(parseRouteHash('#/dashas/bphs-transits'), {
    destination: 'dashas',
    dashasTab: 'bphs-transits',
  });
  assert.deepEqual(parseRouteHash('#/dashas/bphs_transits'), {
    destination: 'dashas',
    dashasTab: 'bphs-transits',
  });
  assert.deepEqual(parseRouteHash('#/dashas/transits'), {
    destination: 'dashas',
    dashasTab: 'bphs-transits',
  });
  assert.deepEqual(parseRouteHash('#/dashas/timeline'), {
    destination: 'dashas',
    dashasTab: 'timeline',
  });
  assert.deepEqual(parseRouteHash('#/jaimini'), {
    destination: 'jaimini',
    jaiminiSubTab: 'predictions',
  });
  assert.deepEqual(parseRouteHash('#/jaimini/foundations'), {
    destination: 'jaimini',
    jaiminiSubTab: 'foundations',
  });
  assert.deepEqual(parseRouteHash('#/jaimini/argala-aspects'), {
    destination: 'jaimini',
    jaiminiSubTab: 'argala',
  });
  assert.deepEqual(parseRouteHash('#/jaimini/dashas'), {
    destination: 'jaimini',
    jaiminiSubTab: 'dashas',
  });
  assert.deepEqual(parseRouteHash('#/jaimini/tools'), {
    destination: 'jaimini',
    jaiminiSubTab: 'dashas',
  });
  assert.deepEqual(parseRouteHash('#/chakras'), {
    destination: 'chakras',
  });
  assert.deepEqual(parseRouteHash('#/chakras/sarvatobhadra'), {
    destination: 'chakras',
  });
  assert.deepEqual(parseRouteHash('#/chakras/sudarshana'), {
    destination: 'chakras',
    chakraSubTab: 'sudarshana',
  });
  assert.deepEqual(parseRouteHash('#/chakras/kota'), {
    destination: 'chakras',
    chakraSubTab: 'kota',
  });
  assert.deepEqual(parseRouteHash('#/chakras/sanghata'), {
    destination: 'chakras',
    chakraSubTab: 'sanghatta',
  });
  assert.deepEqual(parseRouteHash('#/chakras/kurma'), {
    destination: 'chakras',
    chakraSubTab: 'kurma',
  });
  assert.deepEqual(parseRouteHash('#/chakras/kalanala'), {
    destination: 'chakras',
    chakraSubTab: 'kalanala',
  });
  // Legacy aliases resolve to the promoted destinations
  assert.deepEqual(parseRouteHash('#/sbc'), {
    destination: 'chakras',
  });
  assert.deepEqual(parseRouteHash('#/tools/chakras/kota'), {
    destination: 'chakras',
    chakraSubTab: 'kota',
  });
  assert.deepEqual(parseRouteHash('#/sarvatobhadra/kurma'), {
    destination: 'chakras',
    chakraSubTab: 'kurma',
  });
  // Chart id round-trips with new tabs
  assert.equal(
    formatRouteHash({
      ...DEFAULT_ROUTE,
      destination: 'jaimini',
      jaiminiSubTab: 'argala',
      chartId: 'ref-nyc-dst-1955',
    }),
    '#/jaimini/argala?chart=ref-nyc-dst-1955',
  );
  assert.deepEqual(parseRouteHash('#/dashas/kp?chart=ref-nyc-dst-1955'), {
    destination: 'dashas',
    dashasTab: 'kp',
    chartId: 'ref-nyc-dst-1955',
  });
});

test('legacy tool routes resolve to canonical first-class destinations', () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ['#/tools/research', { destination: 'btr' }],
    ['#/tools/btr', { destination: 'btr' }],
    ['#/tools/backtest', { destination: 'btr' }],
    ['#/tools/analysis', { destination: 'chart', chartSubTab: 'analysis', analysisSubTab: 'shadbala' }],
    ['#/tools/tajika', { destination: 'readings', readingsSubTab: 'tajika' }],
    ['#/tools/tithi_pravesh', { destination: 'readings', readingsSubTab: 'tithi_pravesh' }],
    ['#/tools/chakras', { destination: 'chakras' }],
    ['#/tools/vastu', { destination: 'vastu' }],
    ['#/tools/systems', { destination: 'tools', toolsSubTab: 'muhurta' }],
    ['#/tools/roadmap', { destination: 'tools', toolsSubTab: 'roadmap' }],
  ];
  for (const [hash, expected] of cases) {
    assert.deepEqual(parseRouteHash(hash), expected, hash);
  }
});
