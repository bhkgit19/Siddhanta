import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFeatureSearchItems, filterFeatureSearchItems } from './featureSearchCatalog.ts';
import { DEEP_SECTION_LINKS } from './ashtakavargaSections.ts';
import { buildBreadcrumbs } from './routeBreadcrumbs.ts';
import { DEFAULT_ROUTE, formatRouteHash, parseRouteHash, type RouteState } from './urlRouting.ts';

function catalogSpy() {
  const calls: string[] = [];
  const handlers = {
    onNavigateMain: (dest: string) => calls.push(`main:${dest}`),
    onNavigateReadings: (tab: string) => calls.push(`readings:${tab}`),
    onNavigateDashas: (tab?: string) => calls.push(`dashas:${tab}`),
    onNavigateTools: (tab: string) => calls.push(`tools:${tab}`),
    onNavigateAnalysis: (sub: string, av?: string, sec?: string) =>
      calls.push(`analysis:${sub}:${av ?? ''}:${sec ?? ''}`),
    onNavigateKp: (tab?: string) => calls.push(`kp:${tab}`),
    onNavigateJaimini: (tab?: string) => calls.push(`jaimini:${tab}`),
    onNavigateChakras: (panel?: string) => calls.push(`chakras:${panel}`),
    onNavigateBhriguNadi: (tab?: string) => calls.push(`bhrigu:${tab}`),
    onOpenNewChart: () => calls.push('new-chart'),
  };
  return { calls, handlers };
}

test('catalog covers all 14 Ashtakavarga deep sections from the shared registry', () => {
  assert.equal(DEEP_SECTION_LINKS.length, 14);
  const { calls, handlers } = catalogSpy();
  const items = buildFeatureSearchItems(handlers);
  for (const link of DEEP_SECTION_LINKS) {
    const item = items.find((i) => i.id === `dest-av-deep-${link.id}`);
    assert.ok(item, `missing deep section entry ${link.id}`);
    item!.action();
    assert.equal(calls[calls.length - 1], `analysis:ashtakavarga:deep:${link.id}`);
  }
});

test('catalog entries match route-addressable tabs for every hub', () => {
  const { calls, handlers } = catalogSpy();
  const items = buildFeatureSearchItems(handlers);
  const ids = new Set(items.map((i) => i.id));
  // unique ids
  assert.equal(ids.size, items.length);

  const expectations: Array<[string, string]> = [
    ['dest-dashas-tab-bphs-transits', 'dashas:bphs-transits'],
    ['dest-dashas-tab-kp', 'dashas:kp'],
    ['dest-dashas-tab-timeline', 'dashas:timeline'],
    ['dest-jaimini-tab-foundations', 'jaimini:foundations'],
    ['dest-jaimini-tab-argala', 'jaimini:argala'],
    ['dest-jaimini-tab-dashas', 'jaimini:dashas'],
    ['dest-chakra-tab-sbc', 'chakras:sbc'],
    ['dest-chakra-tab-sudarshana', 'chakras:sudarshana'],
    ['dest-chakra-tab-kota', 'chakras:kota'],
    ['dest-chakra-tab-sanghatta', 'chakras:sanghatta'],
    ['dest-chakra-tab-kurma', 'chakras:kurma'],
    ['dest-chakra-tab-kalanala', 'chakras:kalanala'],
    ['dest-kp-tab-sub_subs', 'kp:sub_subs'],
    ['dest-bhrigu-tab-bsp_nadi', 'bhrigu:bsp_nadi'],
    ['dest-analysis-tab-yogas', 'analysis:yogas::'],
    ['dest-av-inner-tables', 'analysis:ashtakavarga:tables:'],
    ['dest-av-inner-diagnostics', 'analysis:ashtakavarga:diagnostics:'],
  ];
  for (const [id, expected] of expectations) {
    const item = items.find((i) => i.id === id);
    assert.ok(item, `missing catalog entry ${id}`);
    item!.action();
    assert.equal(calls[calls.length - 1], expected, id);
  }
});

test('search finds deep sections and hub tabs by keyword', () => {
  const { handlers } = catalogSpy();
  const items = buildFeatureSearchItems(handlers);
  const lagna = filterFeatureSearchItems(items, 'lagna bav');
  assert.ok(lagna.some((i) => i.id === 'dest-av-deep-av-lagna-bav'));
  const chhidra = filterFeatureSearchItems(items, 'chhidra');
  assert.ok(chhidra.some((i) => i.id === 'dest-av-deep-av-chhidra-poorna'));
  const kalanala = filterFeatureSearchItems(items, 'kalanala');
  assert.ok(kalanala.some((i) => i.id === 'dest-chakra-tab-kalanala'));
  const timeline = filterFeatureSearchItems(items, 'dasha timeline');
  assert.ok(timeline.some((i) => i.id === 'dest-dashas-tab-timeline'));
});

test('breadcrumbs derive a clickable trail from route state', () => {
  const deepRoute: RouteState = {
    ...DEFAULT_ROUTE,
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'deep',
    sectionId: 'av-lagna-bav',
  };
  const crumbs = buildBreadcrumbs(deepRoute);
  assert.deepEqual(
    crumbs.map((c) => c.label),
    ['Parashari', 'Ashtakavarga', 'Deep & Specialized', 'Lagna BAV'],
  );
  assert.ok(crumbs[0].patch);
  assert.equal(crumbs[crumbs.length - 1].patch, null);
  // Parent patch navigates back to the hub
  const backToAshtakavarga = { ...deepRoute, ...crumbs[1].patch } as RouteState;
  assert.equal(
    formatRouteHash(backToAshtakavarga),
    '#/chart/ashtakavarga',
  );
  // Canonical parse round-trip (default sub-tabs are omitted by the parser)
  const expectedParsed: Partial<RouteState> = {
    destination: 'chart',
    chartSubTab: 'ashtakavarga',
    avInnerTab: 'deep',
    sectionId: 'av-lagna-bav',
  };
  assert.deepEqual(parseRouteHash(formatRouteHash(deepRoute)), expectedParsed);
  // Simple destinations collapse to a single current-page crumb
  assert.deepEqual(
    buildBreadcrumbs({ ...DEFAULT_ROUTE, destination: 'today' }).map((c) => c.label),
    ['Today'],
  );
  assert.deepEqual(
    buildBreadcrumbs({
      ...DEFAULT_ROUTE,
      destination: 'jaimini',
      jaiminiSubTab: 'argala',
    }).map((c) => c.label),
    ['Jaimini', 'Argala & Aspects'],
  );
  assert.deepEqual(
    buildBreadcrumbs({
      ...DEFAULT_ROUTE,
      destination: 'dashas',
      dashasTab: 'bphs-transits',
    }).map((c) => c.label),
    ['Dashas', 'BPHS & Transits'],
  );
});
