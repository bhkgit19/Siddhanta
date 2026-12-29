import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  Compass,
  FileText,
  HelpCircle,
  Home,
  Layers,
  Link2,
  Loader2,
  Lock,
  LogIn,
  Moon,
  Orbit,
  Pencil,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Star,
  SunMedium,
  Target,
  Wrench,
  X,
} from 'lucide-react';
import type {
  BacktestCohortCase,
  BtrLifeEvent,
  CalculationConfig,
  ChartProfilePlaintext,
  ChartStyle,
  JournalEntryPlaintext,
  OutcomeGrade,
  PlanetId,
  PredictionStatus,
  VargaId,
} from './shared/types';
import { VARGA_LIST } from './engine/vargas';
import { DEFAULT_CONFIG, REFERENCE_CHARTS } from './engine/referenceCharts';
import {
  fitDomainPillarWeights,
  fitPlattCalibration,
  selectConsentedCalibrationEntries,
} from './engine/journalStats';
import { BTR_EVENTS_STORAGE_KEY, sanitizeBtrEventList } from './engine/btrEventsStore';
import {
  BACKTEST_COHORTS_BY_CHART_STORAGE_KEY,
  sanitizeCohortCaseList,
  sanitizeEnabledIdsForCases,
} from './engine/backtestCohortStore';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './firebase/client';
import {
  createEncryptedJournalEntry,
  createUserProfile,
  deleteEncryptedChart,
  deleteEncryptedJournalEntry,
  fetchUserProfile,
  listEncryptedCharts,
  listEncryptedJournalEntries,
  resolveEncryptedJournalEntry,
  saveEncryptedChart,
  updateEncryptedJournalEntry,
  type UserPreferencesDoc,
} from './firebase/repository';
import { createVaultMetadata, unlockVaultWithMetadata } from './crypto/vault';
import type {
  MainDestination,
  ReadingsSubTab,
  ToolsSubTab,
} from './components/TodayDashboard';
import { OfflineIndicator } from './components/OfflineIndicator';

// Heavy destinations, panel libraries and overlays are split into on-demand chunks.
// They still share the exact same props and behaviour; only their load timing changes.
const TodayDashboard = React.lazy(() =>
  import('./components/TodayDashboard').then((m) => ({ default: m.TodayDashboard })),
);
const MasterVerdictSummaryCard = React.lazy(() =>
  import('./components/MasterVerdictSummaryCard').then((m) => ({
    default: m.MasterVerdictSummaryCard,
  })),
);
const AccuracyScorecardCard = React.lazy(() =>
  import('./components/AccuracyScorecardCard').then((m) => ({
    default: m.AccuracyScorecardCard,
  })),
);
const VedicChartSvg = React.lazy(() =>
  import('./components/VedicChartSvg').then((m) => ({ default: m.VedicChartSvg })),
);
const PlanetsTable = React.lazy(() =>
  import('./components/PlanetsTable').then((m) => ({ default: m.PlanetsTable })),
);
const DashaTimeline = React.lazy(() =>
  import('./components/DashaTimeline').then((m) => ({ default: m.DashaTimeline })),
);
const SensitivityPanel = React.lazy(() =>
  import('./components/SensitivityPanel').then((m) => ({ default: m.SensitivityPanel })),
);
const PredictionJournal = React.lazy(() =>
  import('./components/PredictionJournal').then((m) => ({ default: m.PredictionJournal })),
);
const NewChartModal = React.lazy(() =>
  import('./components/NewChartModal').then((m) => ({ default: m.NewChartModal })),
);
const VaultDrawer = React.lazy(() =>
  import('./components/VaultDrawer').then((m) => ({ default: m.VaultDrawer })),
);
const RoadmapView = React.lazy(() =>
  import('./components/RoadmapView').then((m) => ({ default: m.RoadmapView })),
);
const VargaMatrixPanel = React.lazy(() =>
  import('./components/VargaMatrixPanel').then((m) => ({ default: m.VargaMatrixPanel })),
);
const SelectedPlanetInspector = React.lazy(() =>
  import('./components/SelectedPlanetInspector').then((m) => ({
    default: m.SelectedPlanetInspector,
  })),
);
const AnalysisHub = React.lazy(() =>
  import('./components/AnalysisHub').then((m) => ({ default: m.AnalysisHub })),
);
const AncillaryPanel = React.lazy(() =>
  import('./components/AncillaryPanel').then((m) => ({ default: m.AncillaryPanel })),
);
const TajikaPanel = React.lazy(() =>
  import('./components/TajikaPanel').then((m) => ({ default: m.TajikaPanel })),
);
const TithiPraveshaPanel = React.lazy(() =>
  import('./components/TithiPraveshaPanel').then((m) => ({ default: m.TithiPraveshaPanel })),
);
const ChakrasPanel = React.lazy(() =>
  import('./components/ChakrasPanel').then((m) => ({ default: m.ChakrasPanel })),
);
const JaiminiHub = React.lazy(() =>
  import('./components/JaiminiHub').then((m) => ({ default: m.JaiminiHub })),
);
const SynthesisPanel = React.lazy(() =>
  import('./components/SynthesisPanel').then((m) => ({ default: m.SynthesisPanel })),
);
const VastuPanel = React.lazy(() =>
  import('./components/VastuPanel').then((m) => ({ default: m.VastuPanel })),
);
const BirthDataEditorCard = React.lazy(() =>
  import('./components/BirthDataEditorCard').then((m) => ({ default: m.BirthDataEditorCard })),
);
const ResearchLabHub = React.lazy(() =>
  import('./components/ResearchLabHub').then((m) => ({ default: m.ResearchLabHub })),
);
const KpHoraryPanel = React.lazy(() =>
  import('./components/KpHoraryPanel').then((m) => ({ default: m.KpHoraryPanel })),
);
const KpAstrologyHub = React.lazy(() =>
  import('./components/KpAstrologyHub').then((m) => ({ default: m.KpAstrologyHub })),
);
const BhriguNadiHub = React.lazy(() =>
  import('./components/BhriguNadiHub').then((m) => ({ default: m.BhriguNadiHub })),
);
const GeneralPredictionsPage = React.lazy(() =>
  import('./components/GeneralPredictionsPage').then((m) => ({ default: m.GeneralPredictionsPage })),
);
const KpPredictionsPage = React.lazy(() =>
  import('./components/KpPredictionsPage').then((m) => ({ default: m.KpPredictionsPage })),
);
const EventTimingScannerSection = React.lazy(() =>
  import('./components/EventTimingScannerSection').then((m) => ({
    default: m.EventTimingScannerSection,
  })),
);
const TaraSensitivePointsPanel = React.lazy(() =>
  import('./components/TaraSensitivePointsPanel').then((m) => ({
    default: m.TaraSensitivePointsPanel,
  })),
);
const ProfileSettingsDrawer = React.lazy(() =>
  import('./components/ProfileSettingsDrawer').then((m) => ({ default: m.ProfileSettingsDrawer })),
);
const OnboardingWizard = React.lazy(() =>
  import('./components/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard })),
);
const ConsultationReportModal = React.lazy(() =>
  import('./components/ConsultationReportModal').then((m) => ({
    default: m.ConsultationReportModal,
  })),
);
const QuickSearchModal = React.lazy(() =>
  import('./components/QuickSearchModal').then((m) => ({ default: m.QuickSearchModal })),
);
import { FeatureSearchBar } from './components/FeatureSearchBar';
import { HeaderNavMenu, NAV_SUBTITLES } from './components/HeaderNavMenu';
import { DesktopSidebarNav } from './components/DesktopSidebarNav';
import { useExperienceMode } from './utils/experienceMode';
import {
  applyDarkTheme,
  isLightTheme,
  loadLastDarkTheme,
  loadSavedDarkTheme,
  type DarkThemeId,
} from './theme/themes';
import { formatAsOfSummary } from './utils/dateTime';
import {
  enqueuePendingWrite,
  LAST_ACTIVE_CHART_KEY,
  loadPendingWrites,
  mergeChartsById,
  mergeJournalEntriesById,
  ONBOARDING_DISMISSED_KEY,
  PENDING_CLOUD_WRITES_KEY,
  savePendingWrites,
  type PendingCloudWrite,
} from './utils/syncStore';
import { useI18n } from './i18n/I18nContext';
import { useAppNavigation } from './hooks/useAppNavigation';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  parseRouteHash,
  type RouteState,
} from './utils/urlRouting';
import { handleRovingTabKeyDown } from './utils/tabA11y';
import { interceptNavClick } from './utils/anchorNav';
import { getDeepSectionLink } from './utils/ashtakavargaSections';
import { buildBreadcrumbs, describeRoute } from './utils/routeBreadcrumbs';
import {
  loadRecentRoutes,
  matchesRecentRoute,
  recordRecentRoute,
  type RecentRouteEntry,
} from './utils/recentRoutes';
import { useMidnightClock } from './hooks/useMidnightClock';
import { useChartCalculations } from './hooks/useChartCalculations';
import { useLocalResearchStores } from './hooks/useLocalResearchStores';

const LOCAL_CHARTS_KEY = 'siddhanta_local_charts_v1';
const LOCAL_JOURNAL_KEY = 'siddhanta_local_journal_v1';
const CLEAR_LOCAL_ON_LOCK_KEY = 'siddhanta_clear_local_on_lock_v1';

function LazyViewFallback({ label = 'Loading view…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 flex items-center justify-center gap-2 text-sm text-[var(--text-muted)]"
    >
      <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
      {label}
    </div>
  );
}

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const PRIMARY_NAV: Array<{
  id: MainDestination;
  label: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'today', label: 'Today', Icon: SunMedium },
  { id: 'chart', label: 'Parashari', Icon: Compass },
  { id: 'readings', label: 'Readings', Icon: BookOpen },
  { id: 'dashas', label: 'Dashas', Icon: Clock },
  { id: 'jaimini', label: 'Jaimini', Icon: Sparkles },
  { id: 'kp', label: 'KP Astrology', Icon: Star },
  { id: 'bhrigu_nadi', label: 'Bhrigu Nadi', Icon: Layers },
  { id: 'chakras', label: 'Chakras', Icon: Orbit },
  { id: 'prashna', label: 'Prashna', Icon: HelpCircle },
  { id: 'vastu', label: 'Vastu', Icon: Home },
  { id: 'btr', label: 'BTR', Icon: Target },
  { id: 'tools', label: 'Tools', Icon: Wrench },
];

const MOBILE_BOTTOM_NAV_IDS = new Set<MainDestination>([
  'today',
  'chart',
  'readings',
  'dashas',
]);

// Destination routes tucked behind the mobile "More" tab so no page is off-map.
const MOBILE_MORE_NAV_IDS = new Set<MainDestination>([
  'jaimini',
  'kp',
  'bhrigu_nadi',
  'chakras',
  'prashna',
  'vastu',
  'btr',
  'tools',
]);

const MOBILE_NAV_LABELS: Partial<Record<MainDestination, string>> = {
  chart: 'Parashari',
  kp: 'KP',
  bhrigu_nadi: 'Bhrigu',
};

const READINGS_TABS: Array<{ id: ReadingsSubTab; label: string }> = [
  { id: 'life_guide', label: 'Life Guide' },
  { id: 'master_verdict', label: 'Current Master Verdict' },
  { id: 'scanner', label: 'Event Scanner' },
  { id: 'tajika', label: 'Tajika' },
  { id: 'tithi_pravesh', label: 'Tithi Pravesh' },
  { id: 'synthesis', label: 'Synthesis & Remedies' },
];

const ANCILLARY_EXTRA_TABS: Array<'pakshi' | 'optional'> = ['pakshi', 'optional'];

const TOOLS_TABS: Array<{ id: ToolsSubTab; label: string }> = [
  { id: 'muhurta', label: 'Muhurta' },
  { id: 'lal_kitab', label: 'Lal Kitab' },
  { id: 'ancillary', label: 'Ancillary Systems' },
  { id: 'sensitivity', label: 'Time Sensitivity' },
  { id: 'journal', label: 'Journal' },
];

function formatFriendlyCalcError(raw: string): { summary: string; detail: string } {
  const lower = raw.toLowerCase();
  if (lower.includes('cannot find module') || lower.includes('err_module_not_found')) {
    return {
      summary:
        'The calculation server appears to be running an older build. Please refresh the page or try again shortly.',
      detail: raw,
    };
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('offline')
  ) {
    return {
      summary:
        'We couldn’t reach the calculation service right now. Check your internet connection and tap Retry.',
      detail: raw,
    };
  }
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('aborted')) {
    return {
      summary:
        'The ephemeris calculation took longer than expected. Tap Retry to run it again.',
      detail: raw,
    };
  }
  if (lower.includes('invalid') && (lower.includes('date') || lower.includes('time'))) {
    return {
      summary:
        'Please double-check this chart’s birth date, time, or place coordinates and try again.',
      detail: raw,
    };
  }
  return {
    summary:
      'Something interrupted the chart calculation. Tap Retry Calculation to try again.',
    detail: raw,
  };
}

const AYANAMSA_SHORT: Record<CalculationConfig['ayanamsa'], string> = {
  lahiri: 'Lahiri',
  true_chitrapaksha: 'True Chitrapaksha',
  raman: 'B.V. Raman',
  kp: 'KP Ayanamsa',
  fagan_bradley: 'Fagan-Bradley',
};

const HOUSE_SHORT: Record<CalculationConfig['houseSystem'], string> = {
  whole_sign: 'Whole Sign',
  equal: 'Equal',
  sripati: 'Sripati',
  placidus: 'Placidus',
};

export default function App() {
  const { t } = useI18n();
  const [darkTheme, setDarkTheme] = useState<DarkThemeId>(() => loadSavedDarkTheme());
  const [clearLocalOnLock, setClearLocalOnLock] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(CLEAR_LOCAL_ON_LOCK_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CLEAR_LOCAL_ON_LOCK_KEY, clearLocalOnLock ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [clearLocalOnLock]);

  useEffect(() => {
    applyDarkTheme(darkTheme);
  }, [darkTheme]);

  const [chartStyle, setChartStyle] = useState<ChartStyle>('north');
  const [secondaryDivision, setSecondaryDivision] = useState<'bhava' | VargaId>('D9');
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetId | null>(null);

  // Charts state: default to saved user charts, never force returning users to demo data
  const [userCharts, setUserCharts] = useState<ChartProfilePlaintext[]>(() =>
    loadLocal<ChartProfilePlaintext[]>(LOCAL_CHARTS_KEY, []),
  );
  const allCharts = useMemo(() => [...userCharts, ...REFERENCE_CHARTS], [userCharts]);

  const [activeChartId, setActiveChartId] = useState<string>(() => {
    const savedLocalCharts = loadLocal<ChartProfilePlaintext[]>(LOCAL_CHARTS_KEY, []);
    const allInit = [...savedLocalCharts, ...REFERENCE_CHARTS];
    // A shared/bookmarked link encodes the chart id (`?chart=<id>`); prefer it when available.
    const route = typeof window !== 'undefined' ? parseRouteHash(window.location.hash) : null;
    if (route?.chartId && allInit.some((c) => c.id === route.chartId)) return route.chartId;
    try {
      const lastId = window.localStorage.getItem(LAST_ACTIVE_CHART_KEY);
      if (lastId && allInit.some((c) => c.id === lastId)) return lastId;
    } catch {
      // Ignore storage access errors
    }
    if (savedLocalCharts.length > 0) return savedLocalCharts[0].id;
    return REFERENCE_CHARTS[0].id;
  });

  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const activeChart = useMemo(
    () => allCharts.find((c) => c.id === activeChartId) ?? allCharts[0],
    [allCharts, activeChartId],
  );

  // Persist last active chart ID
  useEffect(() => {
    if (!activeChart?.id) return;
    try {
      window.localStorage.setItem(LAST_ACTIVE_CHART_KEY, activeChart.id);
    } catch {
      // Ignore
    }
  }, [activeChart?.id]);

  // Accept a chart switch coming from browser history / a shared URL without overwriting
  // the route tabs that came with that URL (unlike handleSelectChart, which restores tabs).
  const handleRouteChartChange = useCallback(
    (nextChartId: string): boolean => {
      const target = allCharts.find((c) => c.id === nextChartId);
      if (!target) return false;
      setActiveChartId(target.id);
      setUncertaintyOverride(null);
      setSelectedPlanet(null);
      setEditBirthOpen(false);
      if (target.config) {
        setConfigState({ ...DEFAULT_CONFIG, ...target.config });
      }
      return true;
    },
    [allCharts],
  );

  // Navigation state, per-chart tab memory, and hash routing
  const {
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
    lifeGuideFocus,
    setLifeGuideFocus,
    scannerFocus,
    setScannerFocus,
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
  } = useAppNavigation(activeChart?.id, handleRouteChartChange);

  // Global "As of" date/time & observer timezone with automatic midnight rollover
  const {
    observerTimezone,
    asOfMode,
    setAsOfMode,
    asOfDateIso,
    setAsOfDateIso,
    asOfTimeStr,
    setAsOfTimeStr,
    asOfEditorOpen,
    setAsOfEditorOpen,
    syncLiveClock,
  } = useMidnightClock();

  // Calculation config (restored from per-chart config when switching charts)
  const [config, setConfigState] = useState<CalculationConfig>(() => {
    const initial = allCharts.find((c) => c.id === activeChartId);
    return initial?.config ? { ...DEFAULT_CONFIG, ...initial.config } : { ...DEFAULT_CONFIG };
  });
  const [uncertaintyOverride, setUncertaintyOverride] = useState<number | null>(null);

  // Ephemeris calculation, live transit overlay & optional Tithi Pravesha cross-check
  const {
    calcResult,
    matchingCalcResult,
    calcLoading,
    calcError,
    setCalcRetryNonce,
    liveAnnouncement,
    matchingTransitOverlay,
    liveTransitLoading,
    activeTithiPravesha,
  } = useChartCalculations({
    activeChart,
    config,
    uncertaintyOverride,
    asOfDateIso,
    asOfTimeStr,
    observerTimezone,
  });

  // Per-chart localStorage stores for BTR events and Backtesting Lab cohorts
  const {
    btrEventsByChartId,
    setBtrEventsByChartId,
    activeChartBtrEvents,
    backtestCohortsByChartId,
    setBacktestCohortsByChartId,
    activeChartBacktestCohort,
  } = useLocalResearchStores(activeChart);

  // Prediction Journal — starts empty (NO fake demo SEED_JOURNAL_ENTRIES)
  const [journalEntries, setJournalEntries] = useState<JournalEntryPlaintext[]>(() =>
    loadLocal<JournalEntryPlaintext[]>(LOCAL_JOURNAL_KEY, []),
  );

  // Strictly scope predictions to the currently active chart so entries never leak across charts
  const activeChartJournalEntries = useMemo(
    () =>
      activeChart
        ? journalEntries.filter((entry) => entry.chartId === activeChart.id)
        : [],
    [journalEntries, activeChart],
  );

  // Hierarchical calibration pool: combines non-demo `isSelf` + explicitly research-opted-in
  // charts (plus active chart) so calibration reaches statistical power faster without exposing
  // other charts' entries in the UI or violating third-party consent.
  const calibrationPool = useMemo(
    () => selectConsentedCalibrationEntries(journalEntries, allCharts, activeChart?.id),
    [journalEntries, allCharts, activeChart?.id],
  );

  const calibrationModel = useMemo(
    () => fitPlattCalibration(calibrationPool.entries),
    [calibrationPool.entries],
  );

  const learnedDomainWeights = useMemo(
    () => fitDomainPillarWeights(calibrationPool.entries),
    [calibrationPool.entries],
  );

  // Modals & Drawers
  const [newChartOpen, setNewChartOpen] = useState(false);
  const [editBirthOpen, setEditBirthOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [vaultDrawerOpen, setVaultDrawerOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const headerSearchInputRef = useRef<HTMLInputElement>(null);

  // Close the mobile "More" sheet whenever navigation lands somewhere new.
  useEffect(() => {
    setMobileMoreOpen(false);
  }, [destination]);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMoreOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMoreOpen]);

  const { mode: experienceMode, setMode: setExperienceMode } = useExperienceMode();
  const [chartSectionsOpen, setChartSectionsOpen] = useState<{
    vargas: boolean;
    tara: boolean;
    cusps: boolean;
  }>(() => ({
    vargas: experienceMode === 'pro',
    tara: experienceMode === 'pro',
    cusps: experienceMode === 'pro',
  }));

  useEffect(() => {
    const expandAll = experienceMode === 'pro';
    setChartSectionsOpen({ vargas: expandAll, tara: expandAll, cusps: expandAll });
  }, [experienceMode]);

  const jumpToChartSection = useCallback(
    (section: 'diagrams' | 'planets' | 'vargas' | 'tara' | 'cusps') => {
      if (section === 'vargas' || section === 'tara' || section === 'cusps') {
        setChartSectionsOpen((prev) => ({ ...prev, [section]: true }));
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const el = document.getElementById(`chart-section-${section}`);
          if (!el) return;
          const top = el.getBoundingClientRect().top + window.scrollY - 124;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        });
      });
    },
    [],
  );

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth >= 640 && headerSearchInputRef.current) {
          headerSearchInputRef.current.focus();
          headerSearchInputRef.current.select();
        } else {
          setQuickSearchOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  // Firebase Auth, Client-Side Vault, Safe Merge Confirmation & Offline Queue
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<UserPreferencesDoc | null>(null);
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [pendingWrites, setPendingWrites] = useState<PendingCloudWrite[]>(() =>
    loadPendingWrites(),
  );
  const [pendingCloudMerge, setPendingCloudMerge] = useState<{
    uid: string;
    key: CryptoKey;
    cloudCharts: ChartProfilePlaintext[];
    cloudEntries: JournalEntryPlaintext[];
  } | null>(null);

  // Keep refs to latest local charts & journal for safe non-destructive cloud merge
  const userChartsRef = useRef(userCharts);
  const journalEntriesRef = useRef(journalEntries);
  useEffect(() => {
    userChartsRef.current = userCharts;
  }, [userCharts]);
  useEffect(() => {
    journalEntriesRef.current = journalEntries;
  }, [journalEntries]);

  // Helper to update config AND save it on the active personal chart
  const updateConfig = useCallback(
    (updater: CalculationConfig | ((prev: CalculationConfig) => CalculationConfig)) => {
      setConfigState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (activeChart && !activeChart.isReferenceDemo) {
          const updatedChart: ChartProfilePlaintext = {
            ...activeChart,
            config: next,
            updatedAtIso: new Date().toISOString(),
          };
          setUserCharts((list) => list.map((c) => (c.id === updatedChart.id ? updatedChart : c)));
        }
        return next;
      });
    },
    [activeChart],
  );

  // Switch active chart: restore its saved config & remembered tabs
  const handleSelectChart = useCallback(
    (nextChartId: string) => {
      const target = allCharts.find((c) => c.id === nextChartId);
      if (!target) return;
      setActiveChartId(target.id);
      setUncertaintyOverride(null);
      setSelectedPlanet(null);
      setEditBirthOpen(false);
      if (target.config) {
        setConfigState({ ...DEFAULT_CONFIG, ...target.config });
      }
      restoreTabsForChart(target.id);
    },
    [allCharts, restoreTabsForChart],
  );

  // Boot Firestore connectivity check and auth subscription
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setVaultKey(null);
      setPendingCloudMerge(null);
      if (nextUser) {
        try {
          const profile = await fetchUserProfile(nextUser.uid);
          setCloudProfile(profile);
          if (profile) {
            setChartStyle(profile.defaultChartStyle);
          }
        } catch {
          setCloudProfile(null);
        }
      } else {
        setCloudProfile(null);
      }
    });
    return unsub;
  }, []);

  // Always persist local charts & journal to localStorage as safe offline backup
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_CHARTS_KEY, JSON.stringify(userCharts));
    } catch {
      // Ignore storage quota errors
    }
  }, [userCharts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_JOURNAL_KEY, JSON.stringify(journalEntries));
    } catch {
      // Ignore storage quota errors
    }
  }, [journalEntries]);

  // Helper: execute pending offline writes against cloud vault
  const flushPendingWrites = useCallback(
    async (uid: string, key: CryptoKey, queueOverride?: PendingCloudWrite[]) => {
      const currentQueue = queueOverride ?? pendingWrites;
      if (currentQueue.length === 0) return;
      const remaining: PendingCloudWrite[] = [];
      for (const item of currentQueue) {
        try {
          if (item.kind === 'upsert_chart') {
            await saveEncryptedChart(uid, key, item.chart);
          } else if (item.kind === 'delete_chart') {
            await deleteEncryptedChart(uid, item.chartId);
          } else if (item.kind === 'create_journal') {
            await createEncryptedJournalEntry(uid, key, item.entry);
          } else if (item.kind === 'resolve_journal') {
            await resolveEncryptedJournalEntry(
              uid,
              key,
              item.entryId,
              item.outcomeGrade ?? item.status,
              item.outcomeNotes,
              item.gradedBlind,
              item.actualEventDate,
            );
          } else if (item.kind === 'update_journal') {
            await updateEncryptedJournalEntry(uid, key, item.entry);
          } else if (item.kind === 'delete_journal') {
            await deleteEncryptedJournalEntry(uid, item.entryId);
          }
        } catch {
          remaining.push(item);
        }
      }
      setPendingWrites(remaining);
      savePendingWrites(remaining);
      if (remaining.length === 0) {
        setSyncNotice('All queued changes synced to encrypted cloud vault.');
      } else {
        setSyncNotice(
          `${remaining.length} change${remaining.length === 1 ? '' : 's'} still queued locally.`,
        );
      }
    },
    [pendingWrites],
  );

  // Execute confirmed non-destructive merge of cloud + local records
  const applyNonDestructiveCloudMerge = useCallback(
    async (
      uid: string,
      key: CryptoKey,
      cloudCharts: ChartProfilePlaintext[],
      cloudEntries: JournalEntryPlaintext[],
    ) => {
      const chartMerge = mergeChartsById(userChartsRef.current, cloudCharts);
      const journalMerge = mergeJournalEntriesById(journalEntriesRef.current, cloudEntries);

      setUserCharts(chartMerge.merged);
      setJournalEntries(journalMerge.merged);

      // Push any local-only or newer local charts/entries to cloud; queue failures locally
      let nextQueue = [...pendingWrites];
      for (const chart of chartMerge.toUploadToCloud) {
        try {
          await saveEncryptedChart(uid, key, chart);
        } catch {
          nextQueue = enqueuePendingWrite(nextQueue, {
            id: `q_chart_${chart.id}_${Date.now()}`,
            kind: 'upsert_chart',
            queuedAtIso: new Date().toISOString(),
            chart,
          });
        }
      }
      const ownedIds = new Set(chartMerge.merged.map((c) => c.id));
      const cloudEntryById = new Map(cloudEntries.map((e) => [e.id, e]));
      for (const entry of journalMerge.toUploadToCloud) {
        if (!ownedIds.has(entry.chartId)) continue;
        const cloudEntry = cloudEntryById.get(entry.id);
        const existsInCloud = Boolean(cloudEntry);
        try {
          if (existsInCloud) {
            // Respect Firestore terminal-state lock: never update an already-resolved cloud record
            if (cloudEntry!.status === 'pending') {
              await updateEncryptedJournalEntry(uid, key, entry);
              if (entry.status !== 'pending') {
                await resolveEncryptedJournalEntry(
                  uid,
                  key,
                  entry.id,
                  entry.outcomeGrade ?? entry.status,
                  entry.outcomeNotes,
                  entry.gradedBlind,
                  entry.actualEventDate,
                );
              }
            }
          } else {
            await createEncryptedJournalEntry(uid, key, entry);
            if (entry.status !== 'pending') {
              await resolveEncryptedJournalEntry(
                uid,
                key,
                entry.id,
                entry.outcomeGrade ?? entry.status,
                entry.outcomeNotes,
                entry.gradedBlind,
                entry.actualEventDate,
              );
            }
          }
        } catch {
          nextQueue = enqueuePendingWrite(nextQueue, {
            id: `q_j_${entry.id}_${Date.now()}`,
            kind: existsInCloud ? 'update_journal' : 'create_journal',
            queuedAtIso: new Date().toISOString(),
            entry,
          });
        }
      }
      setPendingWrites(nextQueue);
      savePendingWrites(nextQueue);
      await flushPendingWrites(uid, key, nextQueue);
      setPendingCloudMerge(null);
      setSyncNotice(
        `Encrypted vault merged safely (${chartMerge.merged.length} charts, ${journalMerge.merged.length} journal entries).`,
      );
    },
    [pendingWrites, flushPendingWrites],
  );

  // Sync encrypted cloud records once vault is unlocked — NEVER wipes local data
  const syncFromCloud = useCallback(
    async (uid: string, key: CryptoKey) => {
      const cloudCharts = await listEncryptedCharts(uid, key);
      const nameMap = new Map<string, string>(
        [...cloudCharts, ...userChartsRef.current, ...REFERENCE_CHARTS].map((c) => [
          c.id,
          c.displayName,
        ]),
      );
      const cloudEntries = await listEncryptedJournalEntries(uid, key, nameMap);

      const hasLocalData =
        userChartsRef.current.length > 0 || journalEntriesRef.current.length > 0;
      const hasCloudData = cloudCharts.length > 0 || cloudEntries.length > 0;

      if (hasLocalData && hasCloudData) {
        // Confirm before first merge when both local and cloud have data
        setPendingCloudMerge({ uid, key, cloudCharts, cloudEntries });
        setSyncNotice('Confirm cloud merge to combine local and encrypted vault records.');
        return;
      }

      await applyNonDestructiveCloudMerge(uid, key, cloudCharts, cloudEntries);
    },
    [applyNonDestructiveCloudMerge],
  );

  async function handleCreateVault(passphrase: string) {
    if (!user) return;
    const { key, metadata } = await createVaultMetadata(passphrase);
    await createUserProfile(user.uid, metadata, {
      defaultChartStyle: chartStyle,
      defaultAyanamsa: config.ayanamsa,
      defaultHouseSystem: config.houseSystem,
      defaultNodeMode: config.nodeMode,
    });
    setCloudProfile({
      ownerId: user.uid,
      ...metadata,
      defaultChartStyle: chartStyle,
      defaultAyanamsa: config.ayanamsa,
      defaultHouseSystem: config.houseSystem,
      defaultNodeMode: config.nodeMode,
    });
    setVaultKey(key);
    // Upload existing local charts/journal into brand-new vault safely
    await applyNonDestructiveCloudMerge(user.uid, key, [], []);
    setSyncNotice('Encrypted vault initialized and local data backed up.');
  }

  async function handleUnlockVault(passphrase: string) {
    if (!user || !cloudProfile) return;
    const key = await unlockVaultWithMetadata(passphrase, cloudProfile);
    setVaultKey(key);
    await syncFromCloud(user.uid, key);
  }

  // Safe chart write: ALWAYS succeeds locally even if cloud write fails (queues failed write)
  async function persistChartWithFallback(chart: ChartProfilePlaintext) {
    if (user && vaultKey) {
      try {
        await saveEncryptedChart(user.uid, vaultKey, chart);
      } catch {
        setPendingWrites((prev) =>
          enqueuePendingWrite(prev, {
            id: `q_chart_${chart.id}_${Date.now()}`,
            kind: 'upsert_chart',
            queuedAtIso: new Date().toISOString(),
            chart,
          }),
        );
        setSyncNotice('Saved locally · queued for cloud sync when connection restores.');
      }
    }
  }

  async function handleSaveChart(chart: ChartProfilePlaintext) {
    setUserCharts((prev) => [chart, ...prev.filter((c) => c.id !== chart.id)]);
    setActiveChartId(chart.id);
    setConfigState({ ...DEFAULT_CONFIG, ...chart.config });
    setUncertaintyOverride(null);
    setEditBirthOpen(false);
    setDestination('today');
    setOnboardingDismissed(true);
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // Ignore
    }
    await persistChartWithFallback(chart);
  }

  async function handleSaveEditedChart(updated: ChartProfilePlaintext, _asNewCopy: boolean) {
    setUserCharts((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      if (exists) {
        return prev.map((c) => (c.id === updated.id ? updated : c));
      }
      return [updated, ...prev];
    });
    setActiveChartId(updated.id);
    setUncertaintyOverride(null);
    setEditBirthOpen(false);
    await persistChartWithFallback(updated);
  }

  async function handleSaveBtrEventsForChart(chartId: string, rawEvents: BtrLifeEvent[]) {
    const cleanEvents = sanitizeBtrEventList(rawEvents);
    setBtrEventsByChartId((prev) => ({ ...prev, [chartId]: cleanEvents }));

    const existingUserChart = userCharts.find((c) => c.id === chartId);
    if (existingUserChart) {
      const updatedChart: ChartProfilePlaintext = {
        ...existingUserChart,
        btrEvents: cleanEvents,
        updatedAtIso: new Date().toISOString(),
      };
      setUserCharts((prev) => prev.map((c) => (c.id === chartId ? updatedChart : c)));
      await persistChartWithFallback(updatedChart);
    }
  }

  async function handleSaveBacktestCohortForChart(
    chartId: string,
    rawCases: BacktestCohortCase[],
    rawEnabledIds: string[],
  ) {
    const cleanCases = sanitizeCohortCaseList(rawCases);
    const cleanEnabledIds = sanitizeEnabledIdsForCases(rawEnabledIds, cleanCases);
    setBacktestCohortsByChartId((prev) => ({
      ...prev,
      [chartId]: { cases: cleanCases, enabledIds: cleanEnabledIds },
    }));

    const existingUserChart = userCharts.find((c) => c.id === chartId);
    if (existingUserChart) {
      const updatedChart: ChartProfilePlaintext = {
        ...existingUserChart,
        backtestCohort: cleanCases,
        backtestEnabledCaseIds: cleanEnabledIds,
        updatedAtIso: new Date().toISOString(),
      };
      setUserCharts((prev) => prev.map((c) => (c.id === chartId ? updatedChart : c)));
      await persistChartWithFallback(updatedChart);
    }
  }

  async function handleApplyRectifiedTime(dateIso: string, timeStr: string) {
    if (!activeChart) return;
    const isRef = Boolean(activeChart.isReferenceDemo);
    const nowIso = new Date().toISOString();
    const carriedBtrEvents = activeChartBtrEvents.hasSavedCustomEvents
      ? activeChartBtrEvents.events
      : activeChart.btrEvents;
    const carriedBacktestCohort = activeChartBacktestCohort.hasSavedCustomCohort
      ? activeChartBacktestCohort.cases
      : activeChart.backtestCohort;
    const carriedBacktestEnabled = activeChartBacktestCohort.hasSavedCustomCohort
      ? activeChartBacktestCohort.enabledIds
      : activeChart.backtestEnabledCaseIds;
    const updated: ChartProfilePlaintext = {
      ...activeChart,
      id: isRef
        ? `chart_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        : activeChart.id,
      displayName: isRef
        ? `${activeChart.displayName.replace(/\s*\(Reference Chart\)/, '')} (Rectified)`
        : activeChart.displayName,
      birthDate: dateIso,
      birthTime: timeStr.length === 5 ? `${timeStr}:00` : timeStr,
      isBirthTimeUnknown: false,
      uncertaintyMinutes: 2,
      btrEvents: carriedBtrEvents,
      backtestCohort: carriedBacktestCohort,
      backtestEnabledCaseIds: carriedBacktestEnabled,
      isReferenceDemo: false,
      createdAtIso: isRef ? nowIso : activeChart.createdAtIso,
      updatedAtIso: nowIso,
    };
    if (carriedBtrEvents && carriedBtrEvents.length > 0) {
      setBtrEventsByChartId((prev) => ({ ...prev, [updated.id]: carriedBtrEvents }));
    }
    if (carriedBacktestCohort) {
      setBacktestCohortsByChartId((prev) => ({
        ...prev,
        [updated.id]: {
          cases: carriedBacktestCohort,
          enabledIds: carriedBacktestEnabled ?? carriedBacktestCohort.map((c) => c.id),
        },
      }));
    }
    await handleSaveEditedChart(updated, isRef);
  }

  async function handleDeleteChart(chartId: string) {
    const remainingUserCharts = userCharts.filter((c) => c.id !== chartId);
    setUserCharts(remainingUserCharts);
    if (activeChartId === chartId) {
      // Pick next user chart first; only fall back to reference chart if no user charts remain
      const nextId =
        remainingUserCharts.length > 0 ? remainingUserCharts[0].id : REFERENCE_CHARTS[0].id;
      setActiveChartId(nextId);
    }
    if (user && vaultKey) {
      try {
        await deleteEncryptedChart(user.uid, chartId);
      } catch {
        setPendingWrites((prev) =>
          enqueuePendingWrite(prev, {
            id: `q_del_${chartId}_${Date.now()}`,
            kind: 'delete_chart',
            queuedAtIso: new Date().toISOString(),
            chartId,
          }),
        );
        setSyncNotice('Deleted locally · cloud deletion queued for retry.');
      }
    }
  }

  async function handleCreateJournalEntry(
    draft: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) {
    const newEntry: JournalEntryPlaintext = {
      ...draft,
      id: `pred_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      loggedAtIso: new Date().toISOString(),
      status: 'pending',
      outcomeNotes: '',
    };

    // Always save locally immediately
    setJournalEntries((prev) => [newEntry, ...prev]);

    const isCloudOwnedChart = userCharts.some((c) => c.id === draft.chartId);
    if (user && vaultKey && isCloudOwnedChart) {
      try {
        await createEncryptedJournalEntry(user.uid, vaultKey, newEntry);
      } catch {
        setPendingWrites((prev) =>
          enqueuePendingWrite(prev, {
            id: `q_j_${newEntry.id}_${Date.now()}`,
            kind: 'create_journal',
            queuedAtIso: new Date().toISOString(),
            entry: newEntry,
          }),
        );
        setSyncNotice('Prediction logged locally · queued for cloud sync.');
      }
    }
  }

  async function handleResolveJournalEntry(
    entryId: string,
    statusOrGrade: Exclude<PredictionStatus, 'pending'> | OutcomeGrade,
    outcomeNotes: string,
    gradedBlind?: boolean,
    actualEventDate?: string,
  ) {
    const status: Exclude<PredictionStatus, 'pending'> =
      statusOrGrade === 'hit' || statusOrGrade === 'miss' || statusOrGrade === 'unclear'
        ? statusOrGrade
        : 'unclear';
    const outcomeGrade: OutcomeGrade = statusOrGrade;
    const target = journalEntries.find((e) => e.id === entryId);
    if (!target || target.status !== 'pending') return;
    const resolvedAtIso = new Date().toISOString();
    const cleanActualDate =
      actualEventDate && /^\d{4}-\d{2}-\d{2}$/.test(actualEventDate.trim())
        ? actualEventDate.trim()
        : undefined;
    setJournalEntries((prev) =>
      prev.map((item) =>
        item.id === entryId
          ? {
              ...item,
              status,
              outcomeGrade,
              gradedBlind,
              actualEventDate: cleanActualDate,
              outcomeNotes,
              resolvedAtIso,
              updatedAtIso: resolvedAtIso,
            }
          : item,
      ),
    );

    const isCloudOwnedChart = target ? userCharts.some((c) => c.id === target.chartId) : false;
    if (user && vaultKey && isCloudOwnedChart) {
      try {
        await resolveEncryptedJournalEntry(
          user.uid,
          vaultKey,
          entryId,
          outcomeGrade,
          outcomeNotes,
          gradedBlind,
          cleanActualDate,
        );
      } catch {
        setPendingWrites((prev) =>
          enqueuePendingWrite(prev, {
            id: `q_res_${entryId}_${Date.now()}`,
            kind: 'resolve_journal',
            queuedAtIso: new Date().toISOString(),
            entryId,
            status,
            outcomeGrade,
            gradedBlind,
            actualEventDate: cleanActualDate,
            outcomeNotes,
          }),
        );
        setSyncNotice('Outcome recorded locally · queued for cloud sync.');
      }
    }
  }

  async function handleUpdateJournalEntry(
    entryId: string,
    updates: Pick<
      JournalEntryPlaintext,
      | 'category'
      | 'direction'
      | 'techniqueUsed'
      | 'sourceCitation'
      | 'targetStartDate'
      | 'targetEndDate'
      | 'priorProbability'
      | 'statement'
    >,
  ) {
    const target = journalEntries.find((e) => e.id === entryId);
    if (!target || target.status !== 'pending') return;
    const nowIso = new Date().toISOString();
    const updatedEntry: JournalEntryPlaintext = {
      ...target,
      ...updates,
      updatedAtIso: nowIso,
      predictionSnapshot: target.predictionSnapshot
        ? {
            ...target.predictionSnapshot,
            rawScore:
              target.predictionSnapshot.sourceType === 'manual'
                ? Math.round(updates.priorProbability * 100)
                : target.predictionSnapshot.rawScore,
          }
        : undefined,
    };

    setJournalEntries((prev) => prev.map((item) => (item.id === entryId ? updatedEntry : item)));

    const isCloudOwnedChart = userCharts.some((c) => c.id === target.chartId);
    if (user && vaultKey && isCloudOwnedChart) {
      try {
        await updateEncryptedJournalEntry(user.uid, vaultKey, updatedEntry);
      } catch {
        setPendingWrites((prev) =>
          enqueuePendingWrite(prev, {
            id: `q_upd_j_${entryId}_${Date.now()}`,
            kind: 'update_journal',
            queuedAtIso: nowIso,
            entry: updatedEntry,
          }),
        );
        setSyncNotice('Prediction updated locally · queued for cloud sync.');
      }
    }
  }

  async function handleDeleteJournalEntry(entryId: string) {
    const target = journalEntries.find((e) => e.id === entryId);
    if (!target) return;
    setJournalEntries((prev) => prev.filter((item) => item.id !== entryId));

    const isCloudOwnedChart = userCharts.some((c) => c.id === target.chartId);
    if (user && vaultKey && isCloudOwnedChart) {
      try {
        await deleteEncryptedJournalEntry(user.uid, entryId);
      } catch {
        setPendingWrites((prev) =>
          enqueuePendingWrite(prev, {
            id: `q_del_j_${entryId}_${Date.now()}`,
            kind: 'delete_journal',
            queuedAtIso: new Date().toISOString(),
            entryId,
          }),
        );
        setSyncNotice('Prediction deleted locally · cloud deletion queued for retry.');
      }
    }
  }

  const clearLocalPlaintextCaches = useCallback(() => {
    try {
      window.localStorage.removeItem(LOCAL_CHARTS_KEY);
      window.localStorage.removeItem(LOCAL_JOURNAL_KEY);
      window.localStorage.removeItem(BTR_EVENTS_STORAGE_KEY);
      window.localStorage.removeItem(BACKTEST_COHORTS_BY_CHART_STORAGE_KEY);
      window.localStorage.removeItem(PENDING_CLOUD_WRITES_KEY);
      window.localStorage.removeItem(LAST_ACTIVE_CHART_KEY);
    } catch {
      // Ignore storage errors
    }
    setUserCharts([]);
    setJournalEntries([]);
    setBtrEventsByChartId({});
    setBacktestCohortsByChartId({});
    setPendingWrites([]);
    setActiveChartId(REFERENCE_CHARTS[0].id);
    setSyncNotice('Local plaintext cache cleared from this browser.');
  }, [setBtrEventsByChartId, setBacktestCohortsByChartId]);

  const navigateToChart = (focusPlanet?: PlanetId) => {
    clearQuickFocus();
    if (focusPlanet) setSelectedPlanet(focusPlanet);
    setDestination('chart');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Route-derived breadcrumb trail (e.g. Parashari › Ashtakavarga › Deep › Lagna BAV)
  const breadcrumbs = useMemo(() => buildBreadcrumbs(routeState), [routeState]);

  const applyRoutePatch = useCallback(
    (patch: Partial<RouteState>) => {
      setLifeGuideFocus(null);
      setScannerFocus(null);
      if (patch.destination) setDestination(patch.destination);
      if (patch.readingsSubTab) setReadingsSubTab(patch.readingsSubTab);
      if (patch.toolsSubTab) setToolsSubTab(patch.toolsSubTab);
      if (patch.chartSubTab) setChartSubTab(patch.chartSubTab);
      if (patch.analysisSubTab) setAnalysisSubTab(patch.analysisSubTab);
      if (patch.avInnerTab) setAvInnerTab(patch.avInnerTab, patch.sectionId ?? null);
      else if ('sectionId' in patch) setFocusSectionId(patch.sectionId ?? null);
      if (patch.kpSubTab) setKpSubTab(patch.kpSubTab);
      if (patch.bhriguNadiSubTab) setBhriguNadiSubTab(patch.bhriguNadiSubTab);
      if (patch.dashasTab) setDashasTab(patch.dashasTab);
      if (patch.jaiminiSubTab) setJaiminiSubTab(patch.jaiminiSubTab);
      if (patch.chakraSubTab) setChakraSubTab(patch.chakraSubTab);
    },
    [
      setAnalysisSubTab,
      setAvInnerTab,
      setBhriguNadiSubTab,
      setChakraSubTab,
      setChartSubTab,
      setDashasTab,
      setDestination,
      setFocusSectionId,
      setJaiminiSubTab,
      setKpSubTab,
      setReadingsSubTab,
      setToolsSubTab,
    ],
  );

  // Recent routes for the Ctrl+K palette and Today "Continue" strip.
  const [recentRoutes, setRecentRoutes] = useState<RecentRouteEntry[]>(() => loadRecentRoutes());
  const recentRouteKey = `${destination}|${readingsSubTab}|${toolsSubTab}|${chartSubTab}|${analysisSubTab}|${avInnerTab}|${kpSubTab}|${bhriguNadiSubTab}|${dashasTab}|${jaiminiSubTab}|${chakraSubTab}|${focusSectionId ?? ''}|${activeChart?.id ?? ''}`;
  useEffect(() => {
    const { label, subtitle, section } = describeRoute(routeState);
    const hash = formatRouteHash(routeState);
    setRecentRoutes((prev) => {
      if (prev[0]?.hash === hash) return prev;
      return recordRecentRoute({ hash, label, subtitle, section });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentRouteKey]);

  const hrefForDest = useCallback(
    (dest: MainDestination) =>
      formatRouteHash({
        ...DEFAULT_ROUTE,
        destination: dest,
        chartId: activeChart?.id,
      }),
    [activeChart?.id],
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('siddhanta_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const toggleSidebarCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('siddhanta_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // Ignore storage errors in privacy mode
      }
      return next;
    });
  }, []);

  const recentDestinations = useMemo<MainDestination[]>(() => {
    const seen = new Set<MainDestination>();
    const out: MainDestination[] = [];
    for (const entry of recentRoutes) {
      const parsed = parseRouteHash(entry.hash);
      const dest = parsed?.destination;
      if (dest && !seen.has(dest)) {
        seen.add(dest);
        out.push(dest);
      }
      if (out.length >= 4) break;
    }
    return out;
  }, [recentRoutes]);

  const [copiedLink, setCopiedLink] = useState(false);
  const handleCopyCurrentLink = useCallback(() => {
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(window.location.href);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  }, []);

  const sidebarNavItems = useMemo(
    () =>
      PRIMARY_NAV.map((item) => ({
        ...item,
        label: t.nav[item.id],
      })),
    [t.nav],
  );

  const showOnboarding = userCharts.length === 0 && !onboardingDismissed;

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">
      {/* Screen-reader live region for recalculation announcements */}
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Top Navigation Bar with Persistent Feature Search */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-subtle)] pt-[env(safe-area-inset-top)] print:hidden">
        <div className="w-full px-3 sm:px-6 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-5">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <a
              href="#/today"
              onClick={(e) => {
                e.preventDefault();
                navigateToToday();
              }}
              className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Siddhanta
            </a>

            <HeaderNavMenu
              items={PRIMARY_NAV.map((item) => ({
                ...item,
                label: t.nav[item.id],
              }))}
              activeDestination={destination}
              getHref={hrefForDest}
              onSelect={(dest) => {
                navigateToMain(dest);
              }}
            />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:block">
              <FeatureSearchBar
                charts={allCharts}
                activeChartId={activeChart?.id ?? REFERENCE_CHARTS[0].id}
                onSelectChart={handleSelectChart}
                onNavigateMain={(dest) => {
                  navigateToMain(dest);
                }}
                onNavigateReadings={navigateToReadings}
                onNavigateDashas={navigateToDashas}
                onNavigateTools={navigateToTools}
                onNavigateAnalysis={navigateToAnalysis}
                onNavigateKp={navigateToKp}
                onNavigateJaimini={navigateToJaimini}
                onNavigateChakras={navigateToChakras}
                onNavigateBhriguNadi={navigateToBhriguNadi}
                onOpenNewChart={() => setNewChartOpen(true)}
                inputRef={headerSearchInputRef}
              />
            </div>

            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              aria-label="Search features"
              className="sm:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
            >
              <Search className="w-4 h-4 text-[var(--accent-secondary)]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                setDarkTheme((cur) =>
                  isLightTheme(cur) ? loadLastDarkTheme() : 'manuscript',
                )
              }
              title={
                isLightTheme(darkTheme)
                  ? 'Switch to dark theme'
                  : 'Switch to Vedic Manuscript theme'
              }
              aria-label={
                isLightTheme(darkTheme)
                  ? 'Switch to dark theme'
                  : 'Switch to Vedic Manuscript theme'
              }
              className="inline-flex items-center gap-1.5 h-10 sm:h-[38px] px-2.5 sm:px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              {isLightTheme(darkTheme) ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Dark</span>
                </>
              ) : (
                <>
                  <ScrollText className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Manuscript</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setVaultDrawerOpen(true)}
              title={
                !user
                  ? 'Sign in to access & sync your saved charts'
                  : vaultKey
                    ? `Signed in (${user.email ?? 'Account'}) · Vault unlocked`
                    : `Signed in (${user.email ?? 'Account'}) · Unlock vault to sync charts`
              }
              aria-label={
                !user
                  ? 'Sign in to sync saved charts'
                  : vaultKey
                    ? 'Open synced vault'
                    : 'Unlock encrypted vault'
              }
              className={`inline-flex items-center gap-1.5 h-10 sm:h-[38px] px-2.5 sm:px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                user && vaultKey
                  ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] hover:brightness-110'
                  : user
                    ? 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] hover:brightness-110'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)]'
              }`}
            >
              {!user ? (
                <>
                  <LogIn className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign in</span>
                </>
              ) : vaultKey ? (
                <>
                  <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Synced</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Unlock</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNewChartOpen(true)}
              className="px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[42px] sm:min-h-[38px]"
            >
              New Chart
            </button>
          </div>
        </div>
      </header>

      {/* Body Layout: Collapsible Desktop Left Sidebar + Main Canvas */}
      <div className="flex-1 flex min-w-0">
        <DesktopSidebarNav
          items={sidebarNavItems}
          activeDestination={destination}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapse}
          recentDestinations={recentDestinations}
          getHref={hrefForDest}
          onSelect={(dest) => {
            navigateToMain(dest);
          }}
        />

      {/* Main Generous Airy Canvas */}
      <main className="flex-1 min-w-0 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
        {/* Safe Cloud Merge Confirmation Banner (when both local and cloud have data) */}
        {pendingCloudMerge && (
          <section
            role="alertdialog"
            aria-label="Confirm encrypted cloud vault merge"
            className="bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3 text-xs">
              <ShieldAlert className="w-5 h-5 text-[var(--tone-warning)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-semibold text-[var(--text-primary)]">
                  Confirm non-destructive cloud merge
                </div>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  You have {userCharts.length} local chart{userCharts.length === 1 ? '' : 's'} &amp;{' '}
                  {journalEntries.length} local journal entr{journalEntries.length === 1 ? 'y' : 'ies'},
                  and your cloud vault has {pendingCloudMerge.cloudCharts.length} chart
                  {pendingCloudMerge.cloudCharts.length === 1 ? '' : 's'} &amp;{' '}
                  {pendingCloudMerge.cloudEntries.length} journal entr
                  {pendingCloudMerge.cloudEntries.length === 1 ? 'y' : 'ies'}. Merging combines both by
                  ID and newest timestamp without deleting local records.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingCloudMerge(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                Keep Local Only
              </button>
              <button
                type="button"
                onClick={() =>
                  void applyNonDestructiveCloudMerge(
                    pendingCloudMerge.uid,
                    pendingCloudMerge.key,
                    pendingCloudMerge.cloudCharts,
                    pendingCloudMerge.cloudEntries,
                  )
                }
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)]"
              >
                Merge Safely
              </button>
            </div>
          </section>
        )}

        {/* First-time Onboarding Banner (shown only when user has no personal charts yet) */}
        {showOnboarding && destination === 'today' && (
          <React.Suspense fallback={null}>
            <OnboardingWizard
              defaultConfig={config}
              onOpenNewChart={() => setNewChartOpen(true)}
              onExploreDemoChart={(demoId) => {
                handleSelectChart(demoId);
                setOnboardingDismissed(true);
                try {
                  window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
                } catch {
                  // Ignore
                }
              }}
              onDismiss={() => {
                setOnboardingDismissed(true);
                try {
                  window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
                } catch {
                  // Ignore
                }
              }}
            />
          </React.Suspense>
        )}

        {/* Always-Visible Active Chart, System Settings & Global "As Of" Context Strip */}
        {activeChart && !(destination === 'tools' && toolsSubTab === 'roadmap') && (
          <section
            aria-label="Active chart and calculation context"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl px-5 py-4 sm:px-6 sm:py-4 space-y-3.5 print:hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {allCharts.length > 1 ? (
                    <label className="relative inline-flex items-center max-w-full">
                      <span className="sr-only">Switch active birth chart</span>
                      <select
                        value={activeChart.id}
                        onChange={(e) => handleSelectChart(e.target.value)}
                        className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] bg-transparent pr-7 py-0.5 leading-tight rounded-md hover:text-[var(--accent-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] cursor-pointer w-full max-w-full sm:w-auto sm:max-w-[560px] truncate"
                      >
                        {userCharts.length > 0 && (
                          <optgroup label="Your Charts">
                            {userCharts.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.displayName}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Demo Reference Charts">
                          {REFERENCE_CHARTS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.displayName}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </label>
                  ) : (
                    <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] leading-tight truncate">
                      {activeChart.displayName}
                    </h1>
                  )}
                  {activeChart.isReferenceDemo && (
                    <span className="text-[11px] font-medium text-[var(--accent-secondary)]">
                      · Demo Chart
                    </span>
                  )}
                  {activeChart.isBirthTimeUnknown && (
                    <span className="text-[11px] font-medium text-[var(--tone-warning)]">
                      · Birth Time Unknown ({activeChart.unknownTimeReference ?? 'noon'})
                    </span>
                  )}
                </div>

                {/* Visible Active System & As-Of Metadata Strip */}
                <div className="mt-1 text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono tabular-nums text-[var(--text-primary)]">
                    {activeChart.birthDate}{' '}
                    {activeChart.isBirthTimeUnknown ? '(Unverified)' : activeChart.birthTime.slice(0, 5)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeChart.placeName}</span>
                  {(experienceMode === 'pro' || destination !== 'today') && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => setSettingsDrawerOpen(true)}
                        className="text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] underline decoration-dotted underline-offset-4 transition-colors"
                      >
                        {AYANAMSA_SHORT[config.ayanamsa]} · {HOUSE_SHORT[config.houseSystem]} ·{' '}
                        {config.nodeMode === 'true' ? 'True Nodes' : 'Mean Nodes'}
                      </button>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setAsOfEditorOpen((v) => !v)}
                    className="inline-flex items-center gap-1 font-mono tabular-nums text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>
                      {formatAsOfSummary(asOfDateIso, asOfTimeStr, observerTimezone, asOfMode === 'live')}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Simple vs. Pro View Mode Segmented Switch */}
                <div
                  role="group"
                  aria-label="Display complexity mode"
                  className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={experienceMode === 'simple'}
                    onClick={() => setExperienceMode('simple')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap min-h-[32px] ${
                      experienceMode === 'simple'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Simple
                  </button>
                  <button
                    type="button"
                    aria-pressed={experienceMode === 'pro'}
                    onClick={() => setExperienceMode('pro')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap min-h-[32px] ${
                      experienceMode === 'pro'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Pro
                  </button>
                </div>

                {destination === 'chart' && (
                  <button
                    type="button"
                    onClick={() => setEditBirthOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[36px] ${
                      editBirthOpen
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)] font-semibold'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    {editBirthOpen ? 'Close Editor' : 'Edit Birth Data'}
                  </button>
                )}
                {matchingCalcResult && (
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors min-h-[36px]"
                  >
                    <FileText className="w-3.5 h-3.5 text-[var(--accent-secondary)]" aria-hidden="true" />
                    Report / PDF
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSettingsDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors min-h-[36px]"
                >
                  <SlidersHorizontal
                    className="w-3.5 h-3.5 text-[var(--accent-secondary)]"
                    aria-hidden="true"
                  />
                  Profiles &amp; Settings
                </button>
              </div>
            </div>

            {/* Global "As of" Date/Time Popover Row */}
            {asOfEditorOpen && (
              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-end gap-3 text-xs">
                <label className="block">
                  <span className="text-[11px] text-[var(--text-muted)]">As-of Date (Local)</span>
                  <input
                    type="date"
                    value={asOfDateIso}
                    onChange={(e) => {
                      setAsOfMode('custom');
                      setAsOfDateIso(e.target.value);
                    }}
                    className="mt-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono tabular-nums text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-[var(--text-muted)]">As-of Time</span>
                  <input
                    type="time"
                    step={1}
                    value={asOfTimeStr}
                    onChange={(e) => {
                      setAsOfMode('custom');
                      const val = e.target.value;
                      setAsOfTimeStr(val.length === 5 ? `${val}:00` : val);
                    }}
                    className="mt-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono tabular-nums text-[var(--text-primary)]"
                  />
                </label>
                <div className="text-[11px] text-[var(--text-muted)] pb-2">
                  Observer TZ: <span className="font-mono text-[var(--text-primary)]">{observerTimezone}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAsOfMode('live');
                    syncLiveClock();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)] font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset to Live Now
                </button>
                <button
                  type="button"
                  onClick={() => setAsOfEditorOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Done
                </button>
              </div>
            )}

          </section>
        )}

        {/* Route-derived clickable breadcrumb (e.g. Parashari › Ashtakavarga › Deep › Lagna BAV) */}
        {activeChart && (
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center justify-between gap-2 print:hidden"
          >
            <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] sm:text-xs text-[var(--text-muted)]">
              {breadcrumbs.map((crumb, idx) => {
                const patch = crumb.patch;
                return (
                  <li key={crumb.key} className="inline-flex items-center gap-1.5 min-w-0">
                    {idx > 0 && (
                      <ChevronRight className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                    )}
                    {patch ? (
                      <a
                        href={formatRouteHash({
                          ...routeState,
                          ...patch,
                          chartId: activeChart.id,
                        })}
                        onClick={(e) => interceptNavClick(e, () => applyRoutePatch(patch))}
                        className="rounded px-1 py-0.5 -mx-1 hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                      >
                        {crumb.label}
                      </a>
                    ) : (
                      <span
                        aria-current="page"
                        className="px-1 py-0.5 -mx-1 font-medium text-[var(--text-primary)] truncate max-w-[60vw]"
                      >
                        {crumb.label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            {destination !== 'today' && (
              <button
                type="button"
                onClick={handleCopyCurrentLink}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-border)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                title="Copy direct link to this view"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3 h-3 text-[var(--tone-positive)]" aria-hidden="true" />
                    <span className="text-[var(--tone-positive)]">Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3 h-3" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            )}
          </nav>
        )}

        {/* Sticky contextual sub-navigation for Readings & Tools */}
        {activeChart &&
          (destination === 'readings' ||
            (destination === 'tools' && toolsSubTab !== 'roadmap')) && (
            <div className="sticky top-14 sm:top-16 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 bg-[var(--bg-canvas)]/95 backdrop-blur-md border-b border-[var(--border-faint)] print:hidden">
              {destination === 'readings' && (
                <div
                  role="tablist"
                  aria-label="Readings sections"
                  onKeyDown={handleRovingTabKeyDown}
                  className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {READINGS_TABS.map((tab) => {
                    const active = readingsSubTab === tab.id;
                    return (
                      <a
                        key={tab.id}
                        id={`readings-tab-${tab.id}`}
                        href={formatRouteHash({
                          ...routeState,
                          destination: 'readings',
                          readingsSubTab: tab.id,
                          sectionId: undefined,
                          chartId: activeChart.id,
                        })}
                        role="tab"
                        aria-selected={active}
                        aria-controls={`readings-panel-${tab.id}`}
                        tabIndex={active ? 0 : -1}
                        onClick={(e) =>
                          interceptNavClick(e, () => {
                            clearQuickFocus();
                            setReadingsSubTab(tab.id);
                          })
                        }
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors min-h-[42px] sm:min-h-[38px] whitespace-nowrap shrink-0 inline-flex items-center cursor-pointer no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {t.readingsTabs[tab.id]}
                      </a>
                    );
                  })}
                </div>
              )}
              {destination === 'tools' && toolsSubTab !== 'roadmap' && (
                <div
                  role="tablist"
                  aria-label="Specialist tools"
                  onKeyDown={handleRovingTabKeyDown}
                  className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {TOOLS_TABS.map((tab) => {
                    const active = toolsSubTab === tab.id;
                    return (
                      <a
                        key={tab.id}
                        id={`tools-tab-${tab.id}`}
                        href={formatRouteHash({
                          ...routeState,
                          destination: 'tools',
                          toolsSubTab: tab.id,
                          sectionId: undefined,
                          chartId: activeChart.id,
                        })}
                        role="tab"
                        aria-selected={active}
                        aria-controls={`tools-panel-${tab.id}`}
                        tabIndex={active ? 0 : -1}
                        onClick={(e) =>
                          interceptNavClick(e, () => {
                            clearQuickFocus();
                            setToolsSubTab(tab.id);
                          })
                        }
                        className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors min-h-[42px] sm:min-h-[38px] whitespace-nowrap shrink-0 inline-flex items-center cursor-pointer no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {t.toolsTabs[tab.id]}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        {/* Visible Recalculating Bar (even when a previous result exists) */}
        {calcLoading && activeChart && !(destination === 'tools' && toolsSubTab === 'roadmap') && (
          <div
            role="status"
            className="bg-[var(--accent-wash)] border border-[var(--accent-border)] rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-[var(--accent-primary)]"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>
              Recalculating Swiss Ephemeris positions for <strong>{activeChart.displayName}</strong>…
            </span>
          </div>
        )}

        {/* Inline Birth Data Editor on Chart Page */}
        {destination === 'chart' && activeChart && editBirthOpen && (
          <BirthDataEditorCard
            chart={activeChart}
            activeConfig={config}
            onSaveEdit={handleSaveEditedChart}
            onCancel={() => setEditBirthOpen(false)}
          />
        )}

        {/* Friendly Error Banner with Retry Button & Collapsible Technical Details */}
        {calcError && !(destination === 'tools' && toolsSubTab === 'roadmap') && (() => {
          const friendly = formatFriendlyCalcError(calcError);
          return (
            <div
              role="alert"
              className="bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] rounded-xl p-4 space-y-2.5 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--tone-danger)]" aria-hidden="true" />
                  <span className="text-[var(--text-primary)] leading-relaxed">
                    {friendly.summary}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCalcRetryNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--bg-surface)] border border-[var(--tone-danger-border)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shrink-0 min-h-[36px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry Calculation
                </button>
              </div>
              <details className="text-xs text-[var(--text-muted)] pl-7">
                <summary className="cursor-pointer select-none hover:text-[var(--text-primary)]">
                  Show technical details
                </summary>
                <p className="mt-1.5 font-mono text-[11px] break-words text-[var(--tone-danger)]">
                  {friendly.detail}
                </p>
              </details>
            </div>
          );
        })()}

        {/* Shimmer Skeleton while initial calculation or switched-chart calculation runs */}
        {calcLoading &&
          !matchingCalcResult &&
          !(
            destination === 'tools' &&
            (toolsSubTab === 'roadmap' || toolsSubTab === 'journal')
          ) && (
            <div className="space-y-6">
              <div className="h-[340px] rounded-3xl border border-[var(--border-subtle)] serene-skeleton" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-[240px] rounded-2xl border border-[var(--border-subtle)] serene-skeleton" />
                <div className="h-[240px] rounded-2xl border border-[var(--border-subtle)] serene-skeleton" />
              </div>
            </div>
          )}

        {/* Content container dims slightly while recalculating same chart with updated config */}
        <div
          className={
            calcLoading && matchingCalcResult
              ? 'opacity-65 pointer-events-none transition-opacity'
              : 'transition-opacity'
          }
        >
          <React.Suspense fallback={<LazyViewFallback label="Loading workspace…" />}>
          {/* DESTINATION 1: TODAY */}
          {destination === 'today' && activeChart && matchingCalcResult && (
            <div className="space-y-4">
              {recentRoutes.filter(
                (entry) => entry.hash !== formatRouteHash(routeState),
              ).length > 0 && (
                <section
                  aria-label="Continue where you left off"
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 space-y-1.5 print:hidden"
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Clock className="w-3 h-3" aria-hidden="true" /> Recents · Continue where you left off
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {recentRoutes
                      .filter((entry) => entry.hash !== formatRouteHash(routeState))
                      .slice(0, experienceMode === 'pro' ? 6 : 3)
                      .map((entry) => (
                        <a
                          key={entry.hash}
                          href={entry.hash}
                          title={`${entry.subtitle} · ${entry.section}`}
                          onClick={(e) => interceptNavClick(e, () => navigateToHash(entry.hash))}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)] transition-colors no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                        >
                          <span className="truncate max-w-[42vw] sm:max-w-[260px]">{entry.label}</span>
                          <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] shrink-0">
                            {entry.section}
                          </span>
                        </a>
                      ))}
                  </div>
                </section>
              )}
              <TodayDashboard
                activeChart={activeChart}
                calcResult={matchingCalcResult}
                config={config}
                asOfDateIso={asOfDateIso}
                asOfTimeStr={asOfTimeStr}
                observerTimezone={observerTimezone}
                liveTransitOverlay={matchingTransitOverlay}
                liveTransitLoading={liveTransitLoading}
                journalEntries={activeChartJournalEntries}
                calibrationModel={calibrationModel}
                learnedDomainWeights={learnedDomainWeights}
                tithiPravesha={activeTithiPravesha}
                onCreateJournalEntry={handleCreateJournalEntry}
                onNavigateChart={navigateToChart}
                onNavigateReadings={navigateToReadings}
                onNavigateDashas={navigateToDashas}
                onNavigateTools={navigateToTools}
                onNavigateBtr={() => navigateToMain('btr')}
                onOpenSettings={() => setSettingsDrawerOpen(true)}
              />
            </div>
          )}

          {/* DESTINATION 2: PARASHARI (Charts & Vargas + Parashari Analysis) */}
          {destination === 'chart' && matchingCalcResult && (
            <div className="space-y-6 serene-enter">
              <div
                role="tablist"
                aria-label="Parashari sections"
                onKeyDown={handleRovingTabKeyDown}
                className="flex flex-nowrap sm:flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)] max-w-full overflow-x-auto no-scrollbar sm:w-fit print:hidden"
              >
                {(
                  [
                    { id: 'charts', label: 'Charts & Vargas' },
                    { id: 'analysis', label: 'Parashari Analysis' },
                    { id: 'ashtakavarga', label: 'Ashtakavarga' },
                  ] as const
                ).map((tab) => {
                  const active = chartSubTab === tab.id;
                  return (
                    <a
                      key={tab.id}
                      id={`parashari-tab-${tab.id}`}
                      href={formatRouteHash({
                        ...routeState,
                        destination: 'chart',
                        chartSubTab: tab.id,
                        sectionId: undefined,
                        chartId: activeChart?.id,
                      })}
                      role="tab"
                      aria-selected={active}
                      aria-controls={`parashari-panel-${tab.id}`}
                      tabIndex={active ? 0 : -1}
                      onClick={(e) =>
                        interceptNavClick(e, () => {
                          clearQuickFocus();
                          setChartSubTab(tab.id);
                        })
                      }
                      className={`rounded-lg px-3.5 py-2 sm:py-1.5 text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-0 transition-colors cursor-pointer no-underline inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.label}
                    </a>
                  );
                })}
              </div>

              <div
                role="tabpanel"
                id={`parashari-panel-${chartSubTab}`}
                aria-labelledby={`parashari-tab-${chartSubTab}`}
                tabIndex={0}
                className="focus:outline-none space-y-6"
              >
              {chartSubTab === 'analysis' && activeChart && (
                <AnalysisHub
                  mode="strength"
                  activeChart={activeChart}
                  allCharts={allCharts}
                  config={config}
                  calcResult={matchingCalcResult}
                  asOfDateIso={asOfDateIso}
                  subTab={analysisSubTab}
                  onSubTabChange={setAnalysisSubTab}
                  avInnerTab={avInnerTab}
                  onAvInnerTabChange={setAvInnerTab}
                  focusSectionId={focusSectionId}
                />
              )}

              {chartSubTab === 'ashtakavarga' && activeChart && (
                <AnalysisHub
                  mode="ashtakavarga"
                  activeChart={activeChart}
                  allCharts={allCharts}
                  config={config}
                  calcResult={matchingCalcResult}
                  asOfDateIso={asOfDateIso}
                  subTab="ashtakavarga"
                  avInnerTab={avInnerTab}
                  onAvInnerTabChange={setAvInnerTab}
                  focusSectionId={focusSectionId}
                />
              )}

              {chartSubTab === 'charts' && (() => {
                const isSimple = experienceMode === 'simple';
                return (
                <div className="space-y-6">
              {/* Sticky Quick-Jump Bar (Pro only) */}
              {!isSimple && (
                <nav
                  aria-label="Chart sections"
                  className="sticky top-14 sm:top-16 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 bg-[var(--bg-canvas)]/92 backdrop-blur-md border-b border-[var(--border-faint)] flex flex-wrap items-center justify-between gap-2 print:hidden"
                >
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {(
                      [
                        { id: 'diagrams', label: 'Charts' },
                        { id: 'planets', label: 'Planets' },
                        { id: 'vargas', label: 'Vargas & Lagnas' },
                        { id: 'tara', label: 'Tara & Points' },
                        { id: 'cusps', label: 'Cusps & Aspects' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToChartSection(item.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] transition-colors whitespace-nowrap shrink-0"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <span className="hidden md:inline text-[11px] text-[var(--text-muted)]">
                    Pro view · all sections expanded
                  </span>
                </nav>
              )}

              <div
                id="chart-section-diagrams"
                className="scroll-mt-32 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    <span className="font-mono text-[var(--text-primary)]">®</span> Retrograde
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <span className="font-mono text-[var(--text-primary)]">*</span> Combust
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <span className="font-mono text-[var(--tone-warning)]">†</span> Bhava shift
                  </span>
                  {!isSimple && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => navigateToTools('sensitivity')}
                        className="text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] underline underline-offset-4"
                      >
                        ±{matchingCalcResult.sensitivity.uncertaintyMinutes}m sensitivity
                      </button>
                      {config.houseSystem !== 'whole_sign' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            D-1 is sign-based; {HOUSE_SHORT[config.houseSystem]} cusps apply to Bhava Chalit &amp; KP
                          </span>
                        </>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Chart layout style"
                    className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl border border-[var(--border-subtle)]"
                  >
                    {(
                      [
                        { id: 'north', label: 'North' },
                        { id: 'south', label: 'South' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={chartStyle === opt.id}
                        onClick={() => setChartStyle(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          chartStyle === opt.id
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl border border-[var(--border-subtle)]">
                    {(['D9', 'D10', 'D60', 'D150', 'bhava'] as const).map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => setSecondaryDivision(quick)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          secondaryDivision === quick
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {quick === 'bhava' ? 'Bhava Chalit' : quick}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <span className="sr-only">Select divisional chart</span>
                    <select
                      aria-label="Select divisional chart"
                      value={secondaryDivision}
                      onChange={(e) => setSecondaryDivision(e.target.value as 'bhava' | VargaId)}
                      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)]"
                    >
                      <option value="bhava">Bhava Chalit</option>
                      {VARGA_LIST.filter((v) => v.id !== 'D1').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} — {v.domain.split(',')[0]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <VedicChartSvg
                  style={chartStyle}
                  division="d1"
                  title="Rashi (D-1)"
                  subtitle={`Whole Sign · ${matchingCalcResult.ascendant.signName} ${matchingCalcResult.ascendant.degreeFormatted}`}
                  ascendant={matchingCalcResult.ascendant}
                  planets={matchingCalcResult.planets}
                  selectedPlanet={selectedPlanet}
                  onSelectPlanet={setSelectedPlanet}
                />

                {secondaryDivision === 'bhava' ? (
                  <VedicChartSvg
                    style={chartStyle}
                    division="bhava"
                    title="Bhava Chalit"
                    subtitle={matchingCalcResult.houseSystemName}
                    ascendant={matchingCalcResult.ascendant}
                    planets={matchingCalcResult.planets}
                    selectedPlanet={selectedPlanet}
                    onSelectPlanet={setSelectedPlanet}
                  />
                ) : (
                  (() => {
                    const vd = matchingCalcResult.phase2.vargas[secondaryDivision];
                    return (
                      <VedicChartSvg
                        style={chartStyle}
                        division="varga"
                        vargaData={vd}
                        title={vd.name}
                        subtitle={`${vd.formulaCitation} · Lagna ${vd.lagnaSignName}`}
                        ascendant={matchingCalcResult.ascendant}
                        planets={matchingCalcResult.planets}
                        selectedPlanet={selectedPlanet}
                        onSelectPlanet={setSelectedPlanet}
                      />
                    );
                  })()
                )}
              </div>

              {selectedPlanet && (
                <SelectedPlanetInspector
                  calcResult={matchingCalcResult}
                  planetId={selectedPlanet}
                  onClose={() => setSelectedPlanet(null)}
                />
              )}

              <div id="chart-section-planets" className="scroll-mt-32">
                <PlanetsTable
                  ascendant={matchingCalcResult.ascendant}
                  planets={matchingCalcResult.planets}
                  nodeMode={config.nodeMode}
                  bhavaSandhi={matchingCalcResult.phase2.bhavaSandhi}
                  kpPlanets={matchingCalcResult.phase3.kp.planets}
                  defaultShowKp={experienceMode === 'pro'}
                  selectedPlanet={selectedPlanet}
                  onSelectPlanet={setSelectedPlanet}
                />
              </div>

              {isSimple ? (
                <div className="space-y-4">
                  <VargaMatrixPanel
                    onlyAvasthas
                    phase2={matchingCalcResult.phase2}
                    activeVargaId={secondaryDivision === 'bhava' ? 'D9' : secondaryDivision}
                    onSelectVarga={(vid) => setSecondaryDivision(vid === 'D1' ? 'D9' : vid)}
                    selectedPlanet={selectedPlanet}
                    onSelectPlanet={setSelectedPlanet}
                  />
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-[var(--text-muted)]">
                      Shodashavarga sign matrix, Special Lagnas &amp; Upagrahas, Tara Chakra &amp; Sensitive Points, and House Cusps &amp; Graha Drishti are shown in <strong className="text-[var(--text-primary)]">Pro</strong> mode.
                    </span>
                    <button
                      type="button"
                      onClick={() => setExperienceMode('pro')}
                      className="px-3.5 py-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer shrink-0"
                    >
                      Switch to Pro
                    </button>
                  </div>
                </div>
              ) : (
                <>
              <div id="chart-section-vargas" className="scroll-mt-32 space-y-4">
                <button
                  type="button"
                  onClick={() =>
                    setChartSectionsOpen((prev) => ({ ...prev, vargas: !prev.vargas }))
                  }
                  aria-expanded={chartSectionsOpen.vargas}
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {chartSectionsOpen.vargas ? (
                      <ChevronDown className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-display text-lg font-semibold text-[var(--text-primary)] truncate">
                      Shodashavarga, Special Lagnas &amp; Avasthas
                    </span>
                    <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                      16 Vargas + D-150 · Upagrahas · BPHS Ch. 45
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[var(--accent-primary)] shrink-0">
                    {chartSectionsOpen.vargas ? 'Hide' : 'Show'}
                  </span>
                </button>
                {chartSectionsOpen.vargas && (
                  <VargaMatrixPanel
                    phase2={matchingCalcResult.phase2}
                    activeVargaId={secondaryDivision === 'bhava' ? 'D9' : secondaryDivision}
                    onSelectVarga={(vid) => setSecondaryDivision(vid === 'D1' ? 'D9' : vid)}
                    selectedPlanet={selectedPlanet}
                    onSelectPlanet={setSelectedPlanet}
                  />
                )}
              </div>

              <div id="chart-section-tara" className="scroll-mt-32 space-y-4">
                <button
                  type="button"
                  onClick={() =>
                    setChartSectionsOpen((prev) => ({ ...prev, tara: !prev.tara }))
                  }
                  aria-expanded={chartSectionsOpen.tara}
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {chartSectionsOpen.tara ? (
                      <ChevronDown className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-display text-lg font-semibold text-[var(--text-primary)] truncate">
                      Tara Chakra &amp; Sensitive Points
                    </span>
                    <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                      Navatara · 22nd Drekkana · 55th–108th Navamshas · Sphutas
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[var(--accent-primary)] shrink-0">
                    {chartSectionsOpen.tara ? 'Hide' : 'Show'}
                  </span>
                </button>
                {chartSectionsOpen.tara && (
                  <TaraSensitivePointsPanel
                    calcResult={matchingCalcResult}
                    selectedPlanet={selectedPlanet}
                    onSelectPlanet={setSelectedPlanet}
                    onSelectVarga={(vid) => setSecondaryDivision(vid === 'D1' ? 'D9' : vid)}
                  />
                )}
              </div>

              <div id="chart-section-cusps" className="scroll-mt-32 space-y-4">
                <button
                  type="button"
                  onClick={() =>
                    setChartSectionsOpen((prev) => ({ ...prev, cusps: !prev.cusps }))
                  }
                  aria-expanded={chartSectionsOpen.cusps}
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {chartSectionsOpen.cusps ? (
                      <ChevronDown className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-display text-lg font-semibold text-[var(--text-primary)] truncate">
                      House Cusps &amp; Parashari Graha Drishti
                    </span>
                    <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                      {matchingCalcResult.houseSystemName} · BPHS Ch. 26
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[var(--accent-primary)] shrink-0">
                    {chartSectionsOpen.cusps ? 'Hide' : 'Show'}
                  </span>
                </button>
                {chartSectionsOpen.cusps && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
                    <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      House Cusps · {matchingCalcResult.houseSystemName}
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                          <th className="py-2.5 px-5">House</th>
                          <th className="py-2.5 px-3">Sign</th>
                          <th className="py-2.5 px-3 text-right">Cusp / Madhya</th>
                          <th className="py-2.5 px-5">Sign Lord</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-faint)]">
                        {matchingCalcResult.bhavaCusps.map((c) => (
                          <tr key={c.houseNumber} className="hover:bg-[var(--bg-elevated)]">
                            <td className="py-2.5 px-5 font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                              H{c.houseNumber}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--text-primary)]">{c.signName}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-primary)]">
                              {c.degreeInSignFormatted}
                            </td>
                            <td className="py-2.5 px-5 text-[var(--text-muted)]">{c.lord}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      Parashari Graha Drishti (Full Aspects)
                    </h3>
                    <span className="text-xs text-[var(--text-muted)]">BPHS Ch. 26</span>
                  </div>
                  <div className="max-h-[400px] overflow-y-auto divide-y divide-[var(--border-faint)]">
                    {matchingCalcResult.aspects.map((asp, idx) => (
                      <div
                        key={`${asp.fromPlanet}-${asp.toHouse}-${idx}`}
                        className={`px-6 py-3 flex items-center justify-between gap-3 text-xs ${
                          selectedPlanet === asp.fromPlanet ? 'bg-[var(--accent-wash)]' : ''
                        }`}
                      >
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {asp.fromPlanet}
                          </span>{' '}
                          <span className="font-mono text-[var(--text-muted)]">
                            (H{asp.fromHouse})
                          </span>{' '}
                          <span className="text-[var(--text-muted)]">→</span>{' '}
                          <span className="font-mono font-semibold text-[var(--accent-primary)]">
                            H{asp.toHouse}
                          </span>{' '}
                          <span className="text-[var(--text-muted)]">· {asp.aspectType}</span>
                        </div>
                        <div className="font-mono text-[var(--text-muted)] text-right">
                          {asp.targetPlanets.length > 0
                            ? `Aspects: ${asp.targetPlanets.join(', ')}`
                            : 'Empty house'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
                )}
              </div>
                </>
              )}
                </div>
                );
              })()}
            </div>
            </div>
          )}

          {/* DESTINATION 3: READINGS */}
          {destination === 'readings' && activeChart && matchingCalcResult && (
            <div className="serene-enter space-y-4">
              <div
                role="tabpanel"
                id={`readings-panel-${readingsSubTab}`}
                aria-labelledby={`readings-tab-${readingsSubTab}`}
                tabIndex={0}
                className="focus:outline-none space-y-4"
              >
              {readingsSubTab === 'life_guide' && (
                <GeneralPredictionsPage
                  activeChart={activeChart}
                  calcResult={matchingCalcResult}
                  config={config}
                  asOfDateIso={asOfDateIso}
                  journalEntries={activeChartJournalEntries}
                  focusedTopic={lifeGuideFocus}
                  onClearFocus={() => setLifeGuideFocus(null)}
                  onBackToToday={navigateToToday}
                  onCreateJournalEntry={handleCreateJournalEntry}
                />
              )}
              {readingsSubTab === 'master_verdict' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                    <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                      {experienceMode === 'pro'
                        ? 'Current Master Verdict & Accuracy Summary'
                        : 'Current Life Outlook'}
                    </h2>
                    {experienceMode === 'pro' && (
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        {asOfDateIso} · {activeChartJournalEntries.length} logged
                      </span>
                    )}
                  </div>
                  <MasterVerdictSummaryCard
                    activeChart={activeChart}
                    calcResult={matchingCalcResult}
                    config={config}
                    transitOverlay={matchingTransitOverlay}
                    transitLoading={liveTransitLoading}
                    asOfDateIso={asOfDateIso}
                    asOfTimeStr={asOfTimeStr}
                    observerTimezone={observerTimezone}
                    calibrationModel={calibrationModel}
                    learnedDomainWeights={learnedDomainWeights}
                    journalEntries={activeChartJournalEntries}
                    tithiPravesha={activeTithiPravesha}
                    context="readings"
                    onOpenDashas={() => navigateToDashas('overview')}
                    onOpenEventScanner={() => navigateToReadings('scanner')}
                    onOpenBtr={() => navigateToMain('btr')}
                    onCreateJournalEntry={handleCreateJournalEntry}
                  />
                  <AccuracyScorecardCard
                    entries={activeChartJournalEntries}
                    onOpenJournal={() => navigateToTools('journal')}
                    compact
                  />
                  {experienceMode === 'simple' && (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-[var(--text-muted)]">
                        Switch to <strong className="text-[var(--text-primary)]">Pro</strong> mode for 4-system convergence scores, Promise/Activation/Trigger gates, live planetary transits, technical audits, and Brier/Wilson calibration stats.
                      </span>
                      <button
                        type="button"
                        onClick={() => setExperienceMode('pro')}
                        className="px-3.5 py-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer shrink-0"
                      >
                        Switch to Pro
                      </button>
                    </div>
                  )}
                </div>
              )}
              {readingsSubTab === 'kp_milestones' && (
                <KpPredictionsPage
                  activeChart={activeChart}
                  calcResult={matchingCalcResult}
                  config={config}
                  asOfDateIso={asOfDateIso}
                  asOfTimeStr={asOfTimeStr}
                  observerTimezone={observerTimezone}
                  journalEntries={activeChartJournalEntries}
                  onUpdateConfig={(patch) => updateConfig((prev) => ({ ...prev, ...patch }))}
                  onCreateJournalEntry={handleCreateJournalEntry}
                />
              )}
              {readingsSubTab === 'tajika' && (
                <TajikaPanel
                  activeChart={activeChart}
                  config={config}
                  chartStyle={chartStyle}
                  asOfDateIso={asOfDateIso}
                />
              )}
              {readingsSubTab === 'tithi_pravesh' && (
                <TithiPraveshaPanel
                  activeChart={activeChart}
                  config={config}
                  chartStyle={chartStyle}
                  asOfDateIso={asOfDateIso}
                  natalCalcResult={matchingCalcResult}
                />
              )}
              {readingsSubTab === 'scanner' && (
                <EventTimingScannerSection
                  activeChart={activeChart}
                  config={config}
                  initialStartDate={asOfDateIso}
                  observerTimezone={observerTimezone}
                  calibrationModel={calibrationModel}
                  learnedDomainWeights={learnedDomainWeights}
                  journalEntries={activeChartJournalEntries}
                  focusedMode={scannerFocus}
                  onClearFocus={() => setScannerFocus(null)}
                  onBackToToday={navigateToToday}
                  onInspectPeakDate={(dateIso) => {
                    setAsOfMode('custom');
                    setAsOfDateIso(dateIso);
                    navigateToDashas('overview');
                  }}
                  onCreateJournalEntry={handleCreateJournalEntry}
                />
              )}
              {readingsSubTab === 'synthesis' && (
                <SynthesisPanel
                  activeChart={activeChart}
                  config={config}
                  calcResult={matchingCalcResult}
                  asOfDateIso={asOfDateIso}
                  asOfTimeStr={asOfTimeStr}
                  observerTimezone={observerTimezone}
                  journalEntries={activeChartJournalEntries}
                  onOpenSensitivity={() => navigateToTools('sensitivity')}
                  onCreateJournalEntry={handleCreateJournalEntry}
                />
              )}
              </div>
            </div>
          )}

          {/* DESTINATION 4: DASHAS */}
          {destination === 'dashas' && matchingCalcResult && (
            <div className="serene-enter">
              <DashaTimeline
                multiDasha={matchingCalcResult.phase2.multiDasha}
                calcResult={matchingCalcResult}
                activeChart={activeChart}
                config={config}
                asOfDateIso={asOfDateIso}
                asOfTimeStr={asOfTimeStr}
                observerTimezone={observerTimezone}
                calibrationModel={calibrationModel}
                learnedDomainWeights={learnedDomainWeights}
                journalEntries={activeChartJournalEntries}
                activeTab={dashasTab}
                onTabChange={setDashasTab}
                onOpenJaimini={() => navigateToJaimini('predictions')}
                onCreateJournalEntry={handleCreateJournalEntry}
              />
            </div>
          )}

          {/* DESTINATION 5: JAIMINI */}
          {destination === 'jaimini' && activeChart && matchingCalcResult && (
            <div className="serene-enter">
              <JaiminiHub
                activeChart={activeChart}
                config={config}
                calcResult={matchingCalcResult}
                asOfDateIso={asOfDateIso}
                transitOverlay={matchingTransitOverlay}
                subTab={jaiminiSubTab}
                onSubTabChange={setJaiminiSubTab}
                onUpdateConfig={(patch) => updateConfig((prev) => ({ ...prev, ...patch }))}
              />
            </div>
          )}

          {/* DESTINATION 7: KP ASTROLOGY (Milestones + Sub-Lords & Sub-Subs) */}
          {destination === 'kp' && activeChart && matchingCalcResult && (
            <div className="serene-enter">
              <KpAstrologyHub
                activeChart={activeChart}
                calcResult={matchingCalcResult}
                config={config}
                asOfDateIso={asOfDateIso}
                asOfTimeStr={asOfTimeStr}
                observerTimezone={observerTimezone}
                journalEntries={activeChartJournalEntries}
                subTab={kpSubTab}
                onSubTabChange={setKpSubTab}
                onUpdateConfig={(patch) => updateConfig((prev) => ({ ...prev, ...patch }))}
                onCreateJournalEntry={handleCreateJournalEntry}
              />
            </div>
          )}

          {/* DESTINATION 8: BHRIGU NADI (Unified BNN + Nadi + BSP + Deva Keralam) */}
          {destination === 'bhrigu_nadi' && activeChart && matchingCalcResult && (
            <div className="serene-enter">
              <BhriguNadiHub
                activeChart={activeChart}
                config={config}
                calcResult={matchingCalcResult}
                asOfDateIso={asOfDateIso}
                subTab={bhriguNadiSubTab}
                onSubTabChange={setBhriguNadiSubTab}
              />
            </div>
          )}

          {/* DESTINATION 9: CHAKRAS (Promoted Main Menu Tab) */}
          {destination === 'chakras' && activeChart && matchingCalcResult && (
            <div className="serene-enter">
              <ChakrasPanel
                activeChart={activeChart}
                config={config}
                calcResult={matchingCalcResult}
                subPanel={chakraSubTab}
                onSubPanelChange={setChakraSubTab}
              />
            </div>
          )}

          {/* DESTINATION 8: KP HORARY PRASHNA (Promoted Main Menu Tab) */}
          {destination === 'prashna' && activeChart && (
            <div className="serene-enter">
              <KpHoraryPanel
                activeChart={activeChart}
                config={config}
                queryDate={asOfDateIso}
                queryTime={asOfTimeStr.length === 5 ? `${asOfTimeStr}:00` : asOfTimeStr}
                onUseNow={() => {
                  const now = new Date();
                  const nextDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                  const nextTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
                  setAsOfDateIso(nextDate);
                  setAsOfTimeStr(nextTime);
                }}
              />
            </div>
          )}

          {/* DESTINATION 8: VASTU (Promoted Main Menu Tab) */}
          {destination === 'vastu' && (
            <div className="serene-enter">
              <VastuPanel
                calcResult={matchingCalcResult}
                chartId={activeChart?.id}
                asOfDateIso={asOfDateIso}
                transitSunSignIndex={
                  matchingTransitOverlay?.planets.find((p) => p.id === 'Sun')?.signIndex ?? null
                }
                transitPlanets={matchingTransitOverlay?.planets ?? null}
              />
            </div>
          )}

          {/* DESTINATION 9: BTR & BACKTEST LAB (Promoted Main Menu Tab) */}
          {destination === 'btr' && activeChart && (
            <div className="serene-enter space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs">
                <span className="text-[var(--text-muted)]">
                  Testing small birth-time shifts before locking rectification?
                </span>
                <a
                  href={formatRouteHash({
                    ...DEFAULT_ROUTE,
                    destination: 'tools',
                    toolsSubTab: 'sensitivity',
                    chartId: activeChart.id,
                  })}
                  onClick={(e) => interceptNavClick(e, () => navigateToTools('sensitivity'))}
                  className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-primary)] hover:underline no-underline whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  Open Time Sensitivity (± min)
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
              <ResearchLabHub
                activeChart={activeChart}
                allCharts={allCharts}
                config={config}
                calcResult={matchingCalcResult}
                learnedDomainWeights={learnedDomainWeights}
                savedBtrEvents={activeChartBtrEvents.events}
                hasSavedBtrEvents={activeChartBtrEvents.hasSavedCustomEvents}
                onSaveBtrEventsForChart={handleSaveBtrEventsForChart}
                savedBacktestCohort={activeChartBacktestCohort.cases}
                savedBacktestEnabledIds={activeChartBacktestCohort.enabledIds}
                hasSavedBacktestCohort={activeChartBacktestCohort.hasSavedCustomCohort}
                onSaveBacktestCohortForChart={handleSaveBacktestCohortForChart}
                onApplyRectifiedTime={handleApplyRectifiedTime}
              />
            </div>
          )}

          {/* DESTINATION 10: TOOLS */}
          {destination === 'tools' && (
            <div className="serene-enter">
              <div
                role="tabpanel"
                id={`tools-panel-${toolsSubTab}`}
                aria-labelledby={
                  toolsSubTab === 'roadmap' ? undefined : `tools-tab-${toolsSubTab}`
                }
                tabIndex={0}
                className="focus:outline-none space-y-6"
              >
              {toolsSubTab === 'muhurta' && activeChart && matchingCalcResult && (
                <AncillaryPanel
                  activeChart={activeChart}
                  config={config}
                  calcResult={matchingCalcResult}
                  focusedTab="muhurta"
                  initialDate={asOfDateIso}
                  initialTime={asOfTimeStr}
                />
              )}
              {toolsSubTab === 'lal_kitab' && activeChart && matchingCalcResult && (
                <AncillaryPanel
                  activeChart={activeChart}
                  config={config}
                  calcResult={matchingCalcResult}
                  focusedTab="lalkitab"
                  initialDate={asOfDateIso}
                  initialTime={asOfTimeStr}
                />
              )}
              {toolsSubTab === 'ancillary' && activeChart && matchingCalcResult && (
                <AncillaryPanel
                  activeChart={activeChart}
                  config={config}
                  calcResult={matchingCalcResult}
                  allowedTabs={ANCILLARY_EXTRA_TABS}
                  initialDate={asOfDateIso}
                  initialTime={asOfTimeStr}
                />
              )}
              {toolsSubTab === 'sensitivity' && matchingCalcResult && (
                <SensitivityPanel
                  report={matchingCalcResult.sensitivity}
                  onChangeUncertainty={(mins) => setUncertaintyOverride(mins)}
                  isRecalculating={calcLoading}
                />
              )}
              {toolsSubTab === 'journal' && (
                <PredictionJournal
                  charts={allCharts}
                  activeChartId={activeChart?.id ?? REFERENCE_CHARTS[0].id}
                  entries={activeChartJournalEntries}
                  onCreateEntry={handleCreateJournalEntry}
                  onUpdateEntry={handleUpdateJournalEntry}
                  onDeleteEntry={handleDeleteJournalEntry}
                  onResolveEntry={handleResolveJournalEntry}
                />
              )}
              {toolsSubTab === 'roadmap' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl px-6 py-4">
                    <div
                      role="tablist"
                      aria-label="Specialist tools"
                      onKeyDown={handleRovingTabKeyDown}
                      className="flex flex-wrap items-center gap-2"
                    >
                      {TOOLS_TABS.map((tab) => {
                        const active = toolsSubTab === tab.id;
                        return (
                          <a
                            key={tab.id}
                            id={`roadmap-tools-tab-${tab.id}`}
                            href={formatRouteHash({
                              ...routeState,
                              destination: 'tools',
                              toolsSubTab: tab.id,
                              sectionId: undefined,
                              chartId: activeChart?.id,
                            })}
                            role="tab"
                            aria-selected={active}
                            aria-controls={`tools-panel-${tab.id}`}
                            tabIndex={active ? 0 : -1}
                            onClick={(e) => interceptNavClick(e, () => setToolsSubTab(tab.id))}
                            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer no-underline inline-flex items-center ${
                              active
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {t.toolsTabs[tab.id]}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                  <RoadmapView />
                </div>
              )}
              </div>
            </div>
          )}
          </React.Suspense>
        </div>
      </main>
      </div>

      {/* Reproducibility Footer & Limitations Disclaimer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-5 px-4 sm:px-6 lg:px-8 text-xs text-[var(--text-muted)] print:hidden">
        <div className="max-w-[1280px] mx-auto space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Siddhanta · Classical Sidereal Astrology Workbench</span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <a
                href={formatRouteHash({
                  ...DEFAULT_ROUTE,
                  destination: 'tools',
                  toolsSubTab: 'roadmap',
                  chartId: activeChart?.id,
                })}
                onClick={(e) => interceptNavClick(e, () => navigateToTools('roadmap'))}
                className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)] underline-offset-2 hover:underline transition-colors"
              >
                Roadmap
              </a>
            </div>
            {matchingCalcResult ? (
              <span className="font-mono tabular-nums text-[11px]">
                Calculated {matchingCalcResult.computedAtIso.slice(0, 19).replace('T', ' ')} UTC ·{' '}
                {matchingCalcResult.engineVersion} · {AYANAMSA_SHORT[config.ayanamsa]} ·{' '}
                {HOUSE_SHORT[config.houseSystem]} ·{' '}
                {config.nodeMode === 'true' ? 'True Nodes' : 'Mean Nodes'}
              </span>
            ) : (
              <span>Swiss Ephemeris Precision · Private Local &amp; Encrypted Sync</span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]/85 leading-relaxed">
            Limitations: Siddhanta provides deterministic astronomical computations and traditional
            Vedic interpretive heuristics for reflection and research. Heuristic Signal Indices
            (0–100) are not calibrated probabilities unless backed by logged empirical outcomes. Not
            a substitute for medical, legal, psychological, or financial advice.
          </p>
        </div>
      </footer>

      {/* Profiles, Color Theme & Calculation Settings Slide-Over Drawer */}
      {settingsDrawerOpen && (
        <React.Suspense fallback={null}>
          <ProfileSettingsDrawer
            open={settingsDrawerOpen}
            onClose={() => setSettingsDrawerOpen(false)}
            activeTheme={darkTheme}
            onChangeTheme={setDarkTheme}
            allCharts={allCharts}
            activeChartId={activeChart?.id ?? REFERENCE_CHARTS[0].id}
            onSelectChart={handleSelectChart}
            onDeleteChart={(id) => void handleDeleteChart(id)}
            onOpenNewChart={() => setNewChartOpen(true)}
            chartStyle={chartStyle}
            onChangeChartStyle={setChartStyle}
            config={config}
            onChangeConfig={updateConfig}
            authReady={authReady}
            user={user}
            vaultUnlocked={Boolean(vaultKey)}
            syncNotice={syncNotice}
            onOpenVaultDrawer={() => setVaultDrawerOpen(true)}
            onOpenRoadmap={() => navigateToTools('roadmap')}
          />
        </React.Suspense>
      )}

      {/* New Chart Modal */}
      {newChartOpen && (
        <React.Suspense fallback={null}>
          <NewChartModal
            open={newChartOpen}
            onClose={() => setNewChartOpen(false)}
            defaultConfig={config}
            onSaveChart={handleSaveChart}
          />
        </React.Suspense>
      )}

      {/* Encrypted Vault Drawer */}
      {vaultDrawerOpen && (
        <React.Suspense fallback={null}>
          <VaultDrawer
            open={vaultDrawerOpen}
            onClose={() => setVaultDrawerOpen(false)}
            user={user}
            hasCloudVaultMeta={Boolean(cloudProfile)}
            vaultUnlocked={Boolean(vaultKey)}
            pendingWriteCount={pendingWrites.length}
            clearLocalOnLock={clearLocalOnLock}
            onToggleClearLocalOnLock={setClearLocalOnLock}
            onClearLocalCache={clearLocalPlaintextCaches}
            onRetryPendingWrites={
              user && vaultKey ? () => flushPendingWrites(user.uid, vaultKey) : undefined
            }
            onGoogleSignIn={async () => {
              await signInWithGoogle();
            }}
            onSignOut={async () => {
              await signOutUser();
              setVaultKey(null);
              setPendingCloudMerge(null);
              if (clearLocalOnLock) {
                clearLocalPlaintextCaches();
              } else {
                setSyncNotice(null);
              }
            }}
            onCreateVault={handleCreateVault}
            onUnlockVault={handleUnlockVault}
            onLockVault={() => {
              setVaultKey(null);
              if (clearLocalOnLock) {
                clearLocalPlaintextCaches();
              } else {
                setSyncNotice('Vault locked.');
              }
            }}
          />
        </React.Suspense>
      )}

      {/* Printable / Shareable Consultation Summary Modal */}
      {reportModalOpen && activeChart && matchingCalcResult && (
        <React.Suspense fallback={null}>
          <ConsultationReportModal
            open={reportModalOpen}
            onClose={() => setReportModalOpen(false)}
            activeChart={activeChart}
            calcResult={matchingCalcResult}
            config={config}
            transitOverlay={matchingTransitOverlay}
            asOfDateIso={asOfDateIso}
            asOfTimeStr={asOfTimeStr}
            observerTimezone={observerTimezone}
            journalEntries={activeChartJournalEntries}
          />
        </React.Suspense>
      )}

      {/* Quick Search Command Palette (Ctrl/Cmd + K) */}
      {quickSearchOpen && (
        <React.Suspense fallback={null}>
          <QuickSearchModal
            open={quickSearchOpen}
            onClose={() => setQuickSearchOpen(false)}
            charts={allCharts}
            activeChartId={activeChart?.id ?? REFERENCE_CHARTS[0].id}
            onSelectChart={handleSelectChart}
            onNavigateMain={(dest) => {
              navigateToMain(dest);
            }}
            onNavigateReadings={navigateToReadings}
            onNavigateDashas={navigateToDashas}
            onNavigateTools={navigateToTools}
            onNavigateAnalysis={navigateToAnalysis}
            onNavigateKp={navigateToKp}
            onNavigateJaimini={navigateToJaimini}
            onNavigateChakras={navigateToChakras}
            onNavigateBhriguNadi={navigateToBhriguNadi}
            onNavigateHash={navigateToHash}
            recentRoutes={recentRoutes}
            onOpenNewChart={() => setNewChartOpen(true)}
          />
        </React.Suspense>
      )}

      {/* Offline Status Banner */}
      <OfflineIndicator />

      {/* Mobile "More" destination sheet (opens from the bottom nav) */}
      {mobileMoreOpen && (
        <div className="md:hidden">
          <div
            className="fixed inset-0 z-40 bg-black/40"
            aria-hidden="true"
            onClick={() => setMobileMoreOpen(false)}
          />
          <div
            id="mobile-more-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="More destinations"
            className="fixed left-3 right-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl p-2 max-h-[68dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between px-2 pt-1 pb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                More destinations
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close more destinations"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1">
              {PRIMARY_NAV.filter((item) => MOBILE_MORE_NAV_IDS.has(item.id)).map((item) => {
                const active = destination === item.id;
                const ItemIcon = item.Icon;
                return (
                  <a
                    key={item.id}
                    href={formatRouteHash({
                      ...DEFAULT_ROUTE,
                      destination: item.id,
                      chartId: activeChart?.id,
                    })}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) =>
                      interceptNavClick(e, () => {
                        navigateToMain(item.id);
                        setMobileMoreOpen(false);
                      })
                    }
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors cursor-pointer no-underline min-h-[48px] ${
                      active
                        ? 'bg-[var(--accent-wash)] text-[var(--text-primary)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <ItemIcon className="w-4 h-4" aria-hidden={true} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-tight truncate">
                        {t.nav[item.id]}
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)] leading-snug truncate mt-0.5">
                        {NAV_SUBTITLES[item.id]}
                      </span>
                    </span>
                    {active && (
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0"
                        aria-hidden={true}
                      />
                    )}
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Thumb-Friendly Mobile Bottom Tab Bar (< md viewports) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        <div className="grid grid-cols-5 h-16">
          {PRIMARY_NAV.filter((item) => MOBILE_BOTTOM_NAV_IDS.has(item.id)).map((item) => {
            const active = destination === item.id;
            const NavIcon = item.Icon;
            return (
              <a
                key={item.id}
                href={formatRouteHash({
                  ...DEFAULT_ROUTE,
                  destination: item.id,
                  chartId: activeChart?.id,
                })}
                onClick={(e) => interceptNavClick(e, () => navigateToMain(item.id))}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] no-underline transition-colors ${
                  active
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <NavIcon className="w-5 h-5" aria-hidden={true} />
                <span className="text-[11px] font-medium leading-none truncate max-w-full px-0.5">
                  {MOBILE_NAV_LABELS[item.id] ?? t.nav[item.id]}
                </span>
              </a>
            );
          })}
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={mobileMoreOpen}
            aria-controls="mobile-more-sheet"
            aria-label={
              MOBILE_MORE_NAV_IDS.has(destination)
                ? `More destinations — current page: ${t.nav[destination]}`
                : 'More destinations'
            }
            aria-current={MOBILE_MORE_NAV_IDS.has(destination) ? 'true' : undefined}
            onClick={() => setMobileMoreOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
              MOBILE_MORE_NAV_IDS.has(destination)
                ? 'text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="w-5 h-5" aria-hidden={true} />
            <span className="text-[11px] font-medium leading-none">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
