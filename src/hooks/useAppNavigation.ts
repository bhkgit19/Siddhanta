import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LifeGuideFocus,
  MainDestination,
  ReadingsFocus,
  ReadingsSubTab,
  ScannerFocus,
  SystemsFocus,
  ToolsSubTab,
} from '../components/TodayDashboard';
import {
  loadChartTabPrefs,
  saveChartTabPrefs,
  type PerChartTabPref,
} from '../utils/syncStore';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  parseRouteHash,
  type AnalysisSubTab,
  type AvInnerTabId,
  type BhriguNadiSubTab,
  type ChakraSubTab,
  type ChartSubTab,
  type DashaDeepDiveTab,
  type JaiminiSubTab,
  type KpSubTab,
  type RouteState,
} from '../utils/urlRouting';

const SCROLL_SECTION_OFFSET = 124;

function sameSubTabs(
  a: PerChartTabPref,
  b: {
    destination: MainDestination;
    readingsSubTab: ReadingsSubTab;
    toolsSubTab: ToolsSubTab;
    chartSubTab: ChartSubTab;
    analysisSubTab: AnalysisSubTab;
    avInnerTab: AvInnerTabId;
    kpSubTab: KpSubTab;
    bhriguNadiSubTab: BhriguNadiSubTab;
    dashasTab: DashaDeepDiveTab;
    jaiminiSubTab: JaiminiSubTab;
    chakraSubTab: ChakraSubTab;
  },
): boolean {
  return (
    a.destination === b.destination &&
    a.readingsSubTab === b.readingsSubTab &&
    a.toolsSubTab === b.toolsSubTab &&
    (a.chartSubTab ?? 'charts') === b.chartSubTab &&
    (a.analysisSubTab ?? 'shadbala') === b.analysisSubTab &&
    (a.avInnerTab ?? 'overview') === b.avInnerTab &&
    (a.kpSubTab ?? 'milestones') === b.kpSubTab &&
    (a.bhriguNadiSubTab ?? 'overview') === b.bhriguNadiSubTab &&
    (a.dashasTab ?? 'overview') === b.dashasTab &&
    (a.jaiminiSubTab ?? 'predictions') === b.jaiminiSubTab &&
    (a.chakraSubTab ?? 'sbc') === b.chakraSubTab
  );
}

export function useAppNavigation(
  activeChartId: string | undefined,
  /** Called when history navigation targets a different chart id encoded in the URL. Returns true if accepted. */
  onRouteChartChange?: (chartId: string) => boolean,
) {
  const [tabPrefsByChart, setTabPrefsByChart] = useState<Record<string, PerChartTabPref>>(() =>
    loadChartTabPrefs(),
  );

  const initialRoute = useMemo(
    () => (typeof window !== 'undefined' ? parseRouteHash(window.location.hash) : null),
    [],
  );

  const [destination, setDestination] = useState<MainDestination>(
    () => initialRoute?.destination ?? DEFAULT_ROUTE.destination,
  );
  const [readingsSubTab, setReadingsSubTab] = useState<ReadingsSubTab>(
    () => initialRoute?.readingsSubTab ?? DEFAULT_ROUTE.readingsSubTab,
  );
  const [toolsSubTab, setToolsSubTab] = useState<ToolsSubTab>(
    () => initialRoute?.toolsSubTab ?? DEFAULT_ROUTE.toolsSubTab,
  );
  const [chartSubTab, setChartSubTab] = useState<ChartSubTab>(
    () => initialRoute?.chartSubTab ?? 'charts',
  );
  const [analysisSubTab, setAnalysisSubTabState] = useState<AnalysisSubTab>(
    () => initialRoute?.analysisSubTab ?? 'shadbala',
  );
  const [avInnerTab, setAvInnerTabState] = useState<AvInnerTabId>(
    () => initialRoute?.avInnerTab ?? 'overview',
  );
  const [kpSubTab, setKpSubTab] = useState<KpSubTab>(
    () => initialRoute?.kpSubTab ?? 'milestones',
  );
  const [bhriguNadiSubTab, setBhriguNadiSubTab] = useState<BhriguNadiSubTab>(
    () => initialRoute?.bhriguNadiSubTab ?? 'overview',
  );
  const [dashasTab, setDashasTab] = useState<DashaDeepDiveTab>(
    () => initialRoute?.dashasTab ?? 'overview',
  );
  const [jaiminiSubTab, setJaiminiSubTab] = useState<JaiminiSubTab>(
    () => initialRoute?.jaiminiSubTab ?? 'predictions',
  );
  const [chakraSubTab, setChakraSubTab] = useState<ChakraSubTab>(
    () => initialRoute?.chakraSubTab ?? 'sbc',
  );
  const [focusSectionId, setFocusSectionId] = useState<string | null>(
    () => initialRoute?.sectionId ?? null,
  );
  const [showReadingsSummary, setShowReadingsSummary] = useState<boolean>(false);
  const [lifeGuideFocus, setLifeGuideFocus] = useState<LifeGuideFocus | null>(null);
  const [scannerFocus, setScannerFocus] = useState<ScannerFocus | null>(null);
  const [systemsFocus, setSystemsFocus] = useState<SystemsFocus | null>(null);

  const isHashChangeSyncRef = useRef(false);
  const hasSyncedInitialHashRef = useRef(false);
  const onRouteChartChangeRef = useRef(onRouteChartChange);
  useEffect(() => {
    onRouteChartChangeRef.current = onRouteChartChange;
  }, [onRouteChartChange]);

  // --- Route scroll manager -------------------------------------------------
  // Remembers scroll positions by canonical hash so Back / Forward restores the
  // exact reading position, while fresh tab changes scroll to the top and deep
  // section routes scroll to the target section after layout settles.
  const scrollByHashRef = useRef<Record<string, number>>({});
  const pendingScrollRestoreRef = useRef(false);
  const hasRunScrollEffectRef = useRef(false);

  const setAnalysisSubTab = useCallback((next: AnalysisSubTab) => {
    setFocusSectionId(null);
    setAnalysisSubTabState(next);
  }, []);

  const setAvInnerTab = useCallback((next: AvInnerTabId, sectionId?: string | null) => {
    setAvInnerTabState(next);
    setFocusSectionId(sectionId ?? null);
  }, []);

  // Persist per-chart tab preferences (including per-destination sub-tabs) whenever they change
  useEffect(() => {
    if (!activeChartId) return;
    setTabPrefsByChart((prev) => {
      const current = prev[activeChartId];
      const nextValues = {
        destination,
        readingsSubTab,
        toolsSubTab,
        chartSubTab,
        analysisSubTab,
        avInnerTab,
        kpSubTab,
        bhriguNadiSubTab,
        dashasTab,
        jaiminiSubTab,
        chakraSubTab,
      };
      if (current && sameSubTabs(current, nextValues)) {
        return prev;
      }
      const nextPref: PerChartTabPref = { ...nextValues };
      const next = { ...prev, [activeChartId]: nextPref };
      saveChartTabPrefs(next);
      return next;
    });
  }, [
    activeChartId,
    destination,
    readingsSubTab,
    toolsSubTab,
    chartSubTab,
    analysisSubTab,
    avInnerTab,
    kpSubTab,
    bhriguNadiSubTab,
    dashasTab,
    jaiminiSubTab,
    chakraSubTab,
  ]);

  const routeState: RouteState = useMemo(
    () => ({
      destination,
      readingsSubTab,
      toolsSubTab,
      chartId: activeChartId,
      chartSubTab,
      analysisSubTab,
      avInnerTab,
      kpSubTab,
      bhriguNadiSubTab,
      dashasTab,
      jaiminiSubTab,
      chakraSubTab,
      sectionId: focusSectionId ?? undefined,
    }),
    [
      destination,
      readingsSubTab,
      toolsSubTab,
      activeChartId,
      chartSubTab,
      analysisSubTab,
      avInnerTab,
      kpSubTab,
      bhriguNadiSubTab,
      dashasTab,
      jaiminiSubTab,
      chakraSubTab,
      focusSectionId,
    ],
  );

  // Keep URL hash synchronized for bookmarking, refresh persistence, and browser Back/Forward.
  // Chart id is always encoded (`?chart=<id>`) so shared links open the same chart.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const nextHash = formatRouteHash(routeState);
    if (isHashChangeSyncRef.current) {
      isHashChangeSyncRef.current = false;
      hasSyncedInitialHashRef.current = true;
      // History navigation landed on an alias or stale chart id: canonicalize in place.
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
      return;
    }
    if (!hasSyncedInitialHashRef.current) {
      hasSyncedInitialHashRef.current = true;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
      return;
    }
    if (window.location.hash !== nextHash) {
      // Remember where the reader was on the route we are leaving.
      scrollByHashRef.current[window.location.hash || '#/today'] = window.scrollY;
      window.history.pushState(null, '', nextHash);
    }
  }, [routeState]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onRouteChange = (event: Event) => {
      const parsed = parseRouteHash(window.location.hash);
      if (!parsed) return;
      const nextDest = parsed.destination ?? destination;
      const nextReadings = parsed.readingsSubTab ?? readingsSubTab;
      const nextTools = parsed.toolsSubTab ?? toolsSubTab;
      const nextChartSub = parsed.chartSubTab ?? chartSubTab;
      const nextAnalysis = parsed.analysisSubTab ?? analysisSubTab;
      const nextAvInner = parsed.avInnerTab ?? avInnerTab;
      const nextKpSub = parsed.kpSubTab ?? kpSubTab;
      const nextBhriguSub = parsed.bhriguNadiSubTab ?? bhriguNadiSubTab;
      const nextDashas = parsed.dashasTab ?? dashasTab;
      const nextJaimini = parsed.jaiminiSubTab ?? jaiminiSubTab;
      const nextChakra =
        parsed.chakraSubTab ??
        (parsed.destination === 'chakras' ? 'sbc' : chakraSubTab);
      const nextSection = parsed.sectionId ?? null;

      const routeChanged =
        nextDest !== destination ||
        nextReadings !== readingsSubTab ||
        nextTools !== toolsSubTab ||
        nextChartSub !== chartSubTab ||
        nextAnalysis !== analysisSubTab ||
        nextAvInner !== avInnerTab ||
        nextKpSub !== kpSubTab ||
        nextBhriguSub !== bhriguNadiSubTab ||
        nextDashas !== dashasTab ||
        nextJaimini !== jaiminiSubTab ||
        nextChakra !== chakraSubTab ||
        nextSection !== focusSectionId;

      const requestedChartId = parsed.chartId;
      const chartChanged = Boolean(requestedChartId && requestedChartId !== activeChartId);
      const acceptedChart =
        chartChanged && requestedChartId
          ? (onRouteChartChangeRef.current?.(requestedChartId) ?? false)
          : false;

      if (routeChanged) {
        if (event.type === 'popstate') pendingScrollRestoreRef.current = true;
        isHashChangeSyncRef.current = true;
        setLifeGuideFocus(null);
        setScannerFocus(null);
        setSystemsFocus(null);
        if (nextDest !== destination) setDestination(nextDest);
        if (nextReadings !== readingsSubTab) setReadingsSubTab(nextReadings);
        if (nextTools !== toolsSubTab) setToolsSubTab(nextTools);
        if (nextChartSub !== chartSubTab) setChartSubTab(nextChartSub);
        if (nextAnalysis !== analysisSubTab) setAnalysisSubTabState(nextAnalysis);
        if (nextAvInner !== avInnerTab) setAvInnerTabState(nextAvInner);
        if (nextKpSub !== kpSubTab) setKpSubTab(nextKpSub);
        if (nextBhriguSub !== bhriguNadiSubTab) setBhriguNadiSubTab(nextBhriguSub);
        if (nextDashas !== dashasTab) setDashasTab(nextDashas);
        if (nextJaimini !== jaiminiSubTab) setJaiminiSubTab(nextJaimini);
        if (nextChakra !== chakraSubTab) setChakraSubTab(nextChakra);
        if (nextSection !== focusSectionId) setFocusSectionId(nextSection);
        return;
      }

      if (acceptedChart) {
        // Chart-only history navigation: let the pending state update canonicalize via
        // replaceState instead of pushing a duplicate history entry.
        isHashChangeSyncRef.current = true;
        return;
      }

      // Same route reached through an alias, or with a chart id unavailable in this
      // browser: canonicalize the address bar in place without adding history.
      const canonical = formatRouteHash({
        destination: nextDest,
        readingsSubTab: nextReadings,
        toolsSubTab: nextTools,
        chartId: activeChartId,
        chartSubTab: nextChartSub,
        analysisSubTab: nextAnalysis,
        avInnerTab: nextAvInner,
        kpSubTab: nextKpSub,
        bhriguNadiSubTab: nextBhriguSub,
        dashasTab: nextDashas,
        jaiminiSubTab: nextJaimini,
        chakraSubTab: nextChakra,
        sectionId: nextSection ?? undefined,
      });
      if (window.location.hash !== canonical) {
        window.history.replaceState(null, '', canonical);
      }
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, [
    activeChartId,
    destination,
    readingsSubTab,
    toolsSubTab,
    chartSubTab,
    analysisSubTab,
    avInnerTab,
    kpSubTab,
    bhriguNadiSubTab,
    dashasTab,
    jaiminiSubTab,
    chakraSubTab,
    focusSectionId,
  ]);

  // Central scroll effect: section targets win over tab-change scroll-to-top.
  const scrollRouteKey = `${destination}|${readingsSubTab}|${toolsSubTab}|${chartSubTab}|${analysisSubTab}|${avInnerTab}|${kpSubTab}|${bhriguNadiSubTab}|${dashasTab}|${jaiminiSubTab}|${chakraSubTab}|${focusSectionId ?? ''}|${activeChartId ?? ''}`;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isFirstRun = !hasRunScrollEffectRef.current;
    hasRunScrollEffectRef.current = true;

    if (pendingScrollRestoreRef.current) {
      pendingScrollRestoreRef.current = false;
      const saved = scrollByHashRef.current[window.location.hash];
      if (typeof saved === 'number') {
        const raf = window.requestAnimationFrame(() => {
          window.scrollTo({ top: Math.max(0, saved), behavior: 'auto' });
        });
        return () => window.cancelAnimationFrame(raf);
      }
    }

    if (focusSectionId) {
      let raf1 = 0;
      let raf2 = 0;
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          const target = document.getElementById(focusSectionId);
          if (!target) return;
          const top =
            target.getBoundingClientRect().top + window.scrollY - SCROLL_SECTION_OFFSET;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    if (!isFirstRun) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [scrollRouteKey, focusSectionId]);

  const clearQuickFocus = useCallback(() => {
    setLifeGuideFocus(null);
    setScannerFocus(null);
    setSystemsFocus(null);
    setFocusSectionId(null);
  }, []);

  const restoreTabsForChart = useCallback(
    (chartId: string) => {
      const savedTabs = tabPrefsByChart[chartId];
      if (!savedTabs) return;
      setDestination(savedTabs.destination);
      setReadingsSubTab(savedTabs.readingsSubTab);
      setToolsSubTab(savedTabs.toolsSubTab);
      if (savedTabs.chartSubTab) setChartSubTab(savedTabs.chartSubTab);
      if (savedTabs.analysisSubTab) setAnalysisSubTabState(savedTabs.analysisSubTab);
      if (savedTabs.avInnerTab) setAvInnerTabState(savedTabs.avInnerTab);
      if (savedTabs.kpSubTab) setKpSubTab(savedTabs.kpSubTab);
      if (savedTabs.bhriguNadiSubTab) setBhriguNadiSubTab(savedTabs.bhriguNadiSubTab);
      if (savedTabs.dashasTab) setDashasTab(savedTabs.dashasTab);
      if (savedTabs.jaiminiSubTab) setJaiminiSubTab(savedTabs.jaiminiSubTab);
      if (savedTabs.chakraSubTab) setChakraSubTab(savedTabs.chakraSubTab);
    },
    [tabPrefsByChart],
  );

  const navigateToMain = useCallback(
    (dest: MainDestination) => {
      clearQuickFocus();
      setDestination(dest);
      if (dest === destination) window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [clearQuickFocus, destination],
  );

  const navigateToToday = useCallback(() => {
    navigateToMain('today');
  }, [navigateToMain]);

  const navigateToReadings = useCallback((subTab: ReadingsSubTab, focus?: ReadingsFocus) => {
    if (subTab === 'kp_milestones') {
      setLifeGuideFocus(null);
      setScannerFocus(null);
      setSystemsFocus(null);
      setFocusSectionId(null);
      setKpSubTab('milestones');
      setDestination('kp');
      return;
    }
    setLifeGuideFocus(
      subTab === 'life_guide' && (focus === 'career' || focus === 'relationships') ? focus : null,
    );
    setScannerFocus(subTab === 'scanner' && focus === 'best_dates' ? 'best_dates' : null);
    setSystemsFocus(null);
    setFocusSectionId(null);
    setReadingsSubTab(subTab);
    setDestination('readings');
    if (destination === 'readings' && readingsSubTab === subTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [destination, readingsSubTab]);

  const navigateToKp = useCallback((tab: KpSubTab = 'milestones') => {
    setLifeGuideFocus(null);
    setScannerFocus(null);
    setSystemsFocus(null);
    setFocusSectionId(null);
    setKpSubTab(tab);
    setDestination('kp');
  }, []);

  const navigateToDashas = useCallback(
    (tab?: DashaDeepDiveTab) => {
      clearQuickFocus();
      setDashasTab(tab ?? 'overview');
      setDestination('dashas');
    },
    [clearQuickFocus],
  );

  const navigateToJaimini = useCallback(
    (tab?: JaiminiSubTab) => {
      clearQuickFocus();
      setJaiminiSubTab(tab ?? 'predictions');
      setDestination('jaimini');
    },
    [clearQuickFocus],
  );

  const navigateToChakras = useCallback(
    (panel?: ChakraSubTab) => {
      clearQuickFocus();
      setChakraSubTab(panel ?? 'sbc');
      setDestination('chakras');
    },
    [clearQuickFocus],
  );

  const navigateToBhriguNadi = useCallback(
    (tab?: BhriguNadiSubTab) => {
      clearQuickFocus();
      setBhriguNadiSubTab(tab ?? 'overview');
      setDestination('bhrigu_nadi');
    },
    [clearQuickFocus],
  );

  const navigateToTools = useCallback((subTab: ToolsSubTab, focus?: SystemsFocus) => {
    setLifeGuideFocus(null);
    setScannerFocus(null);
    setFocusSectionId(null);
    setSystemsFocus(focus === 'today_timing' ? 'today_timing' : null);
    setToolsSubTab(subTab);
    setDestination('tools');
  }, []);

  const navigateToAnalysis = useCallback(
    (subTab: AnalysisSubTab, avTab?: AvInnerTabId, sectionId?: string) => {
      setLifeGuideFocus(null);
      setScannerFocus(null);
      setSystemsFocus(null);
      if (subTab === 'ashtakavarga') {
        setChartSubTab('ashtakavarga');
        setAvInnerTabState(avTab ?? 'overview');
        setFocusSectionId(sectionId ?? null);
        setDestination('chart');
      } else {
        setChartSubTab('analysis');
        setAnalysisSubTabState(subTab);
        setFocusSectionId(null);
        setDestination('chart');
      }
    },
    [],
  );

  const navigateToHash = useCallback((hash: string) => {
    if (typeof window === 'undefined') return;
    if (!hash || window.location.hash === hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = hash;
  }, []);

  return {
    routeState,
    destination,
    setDestination,
    readingsSubTab,
    setReadingsSubTab,
    toolsSubTab,
    setToolsSubTab,
    chartSubTab,
    setChartSubTab,
    analysisSubTab,
    setAnalysisSubTab,
    avInnerTab,
    setAvInnerTab,
    kpSubTab,
    setKpSubTab,
    bhriguNadiSubTab,
    setBhriguNadiSubTab,
    dashasTab,
    setDashasTab,
    jaiminiSubTab,
    setJaiminiSubTab,
    chakraSubTab,
    setChakraSubTab,
    focusSectionId,
    setFocusSectionId,
    showReadingsSummary,
    setShowReadingsSummary,
    lifeGuideFocus,
    setLifeGuideFocus,
    scannerFocus,
    setScannerFocus,
    systemsFocus,
    setSystemsFocus,
    clearQuickFocus,
    restoreTabsForChart,
    navigateToMain,
    navigateToToday,
    navigateToReadings,
    navigateToDashas,
    navigateToJaimini,
    navigateToChakras,
    navigateToBhriguNadi,
    navigateToTools,
    navigateToAnalysis,
    navigateToKp,
    navigateToHash,
  };
}
