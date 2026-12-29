import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import type {
  ArudhaExceptionMode,
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  DashaPeriod,
  DashaPeriodPredictionResult,
  JaiminiArudhaLiveInsight,
  JaiminiKarakaScheme,
  MultiDashaSystemResult,
  TransitOverlayResult,
} from '../shared/types';
import { buildJaiminiClassicalExtras } from '../engine/jaiminiClassicalExtras';
import {
  computeSubPratyantardashas,
  computeSubSukshmadashas,
} from '../engine/dashaPredictions';
import {
  buildJaiminiLifePredictionsFromDasha,
  buildJaiminiLifePredictionsFromResult,
} from '../engine/jaiminiLifePredictions';
import { buildJaiminiDashaAdLifePredictions } from '../engine/jaiminiDashaAdPredictions';
import { JaiminiCollapsibleWindow } from './JaiminiCollapsibleWindow';
import { JaiminiLifeAspectsAccordion } from './JaiminiLifeAspectsAccordion';
import {
  JaiminiArgalaAspectsTab,
  JaiminiDashasToolsTab,
  JaiminiFoundationsTab,
} from './JaiminiHubTabs';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  type JaiminiSubTab,
} from '../utils/urlRouting';
import { handleRovingTabKeyDown } from '../utils/tabA11y';
import { interceptNavClick } from '../utils/anchorNav';

export type JaiminiRashiDashaKey =
  | 'chara'
  | 'narayana'
  | 'shoola'
  | 'sudasa'
  | 'mandooka'
  | 'drig'
  | 'trikona'
  | 'sthira'
  | 'niryana_shoola'
  | 'pada'
  | 'navamsha'
  | 'lagnamsaka'
  | 'yogardha'
  | 'varnada'
  | 'kendraadi';

type HubSubTab = JaiminiSubTab;

interface JaiminiHubProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  calcResult: CalculationResult;
  asOfDateIso: string;
  transitOverlay: TransitOverlayResult | null;
  onUpdateConfig: (patch: Partial<CalculationConfig>) => void;
  /** Controlled active sub-tab (route-backed). */
  subTab?: JaiminiSubTab;
  onSubTabChange?: (next: JaiminiSubTab) => void;
}

const CORE_DASHA_META: Array<{
  id: 'chara' | 'narayana' | 'shoola';
  label: string;
  focus: string;
}> = [
  { id: 'chara', label: 'Chara Dasha (K.N. Rao)', focus: 'All-purpose life timing & Raja Yogas' },
  {
    id: 'narayana',
    label: 'Narayana Dasha (Padakrama)',
    focus: 'Circumstances, direction & public manifestation',
  },
  { id: 'shoola', label: 'Shoola Dasha', focus: 'Vitality, transformation & resilience pacing' },
];

const HUB_TABS: Array<{ id: HubSubTab; label: string }> = [
  { id: 'predictions', label: 'Predictions' },
  { id: 'foundations', label: 'Foundations' },
  { id: 'argala', label: 'Argala & Aspects' },
  { id: 'dashas', label: 'Dashas & Tools' },
];

const DEFAULT_OPEN_STATE: Record<HubSubTab, Record<string, boolean>> = {
  predictions: {
    dashaPredictions: true,
    natalPromise: false,
    doubleTransit: false,
    rajaYogas: false,
    activeKarakas: false,
    activeArudhas: false,
    liveTransitArgala: false,
  },
  foundations: {
    karakas: true,
    karakaTieCascade: false,
    arudhas: false,
    kartari: false,
    divisionalArudhas: false,
    karakamsha: false,
  },
  argala: {
    periodArgalaAudit: true,
    argalaExplorer: false,
    extendedKarakaArgala: false,
    rashiDrishti: false,
  },
  dashas: {
    dashaCrossCheck: true,
    allExtraDashas: false,
    regionalVariants: false,
    specialLagnas: false,
    classicalTools: false,
    longevityAndBtrLagnas: false,
  },
};

function getInsightToneClass(tone: JaiminiArudhaLiveInsight['tone']): string {
  if (tone === 'supportive') return 'text-[#4ADE80]';
  if (tone === 'watchful') return 'text-[#F59E0B]';
  return 'text-[var(--accent-primary)]';
}

export const JaiminiHub: React.FC<JaiminiHubProps> = ({
  activeChart,
  config,
  calcResult,
  asOfDateIso,
  transitOverlay,
  onUpdateConfig,
  subTab: controlledSubTab,
  onSubTabChange,
}) => {
  const [localActiveTab, setLocalActiveTab] = useState<JaiminiSubTab>('predictions');
  const activeTab = controlledSubTab ?? localActiveTab;
  const setActiveTab = (next: JaiminiSubTab) => {
    if (onSubTabChange) onSubTabChange(next);
    else setLocalActiveTab(next);
  };
  const [selectedSystem, setSelectedSystem] = useState<JaiminiRashiDashaKey>('chara');
  const [selectedMdIndex, setSelectedMdIndex] = useState<number | null>(null);
  const [selectedAdIndex, setSelectedAdIndex] = useState<number | null>(null);
  const [selectedPdIndex, setSelectedPdIndex] = useState<number | null>(null);
  const [selectedSdIndex, setSelectedSdIndex] = useState<number | null>(null);
  const [showSubPeriods, setShowSubPeriods] = useState<boolean>(false);

  const [openByTab, setOpenByTab] =
    useState<Record<HubSubTab, Record<string, boolean>>>(DEFAULT_OPEN_STATE);

  const [periodPrediction, setPeriodPrediction] = useState<DashaPeriodPredictionResult | null>(
    null,
  );
  const [predictionLoading, setPredictionLoading] = useState<boolean>(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);

  const jaimini = calcResult.phase3.jaimini;
  const multiDasha = calcResult.phase2.multiDasha;
  const alPada = useMemo(
    () => jaimini.arudhaPadas.find((p) => p.code === 'AL') ?? jaimini.arudhaPadas[0],
    [jaimini.arudhaPadas],
  );
  const ulPada = useMemo(
    () => jaimini.arudhaPadas.find((p) => p.code === 'UL') ?? jaimini.arudhaPadas[11],
    [jaimini.arudhaPadas],
  );

  const baseTransitPlanets = useMemo(
    () => (transitOverlay?.planets ?? []).map((p) => ({ id: p.id, signIndex: p.signIndex })),
    [transitOverlay],
  );

  const isCoreSystem =
    selectedSystem === 'chara' || selectedSystem === 'narayana' || selectedSystem === 'shoola';

  const coreSystemResult: MultiDashaSystemResult | null = useMemo(() => {
    if (!isCoreSystem) return null;
    if (selectedSystem === 'chara') return multiDasha.chara ?? null;
    if (selectedSystem === 'narayana') return multiDasha.narayana ?? null;
    return multiDasha.shoola ?? null;
  }, [isCoreSystem, selectedSystem, multiDasha]);

  // Reset sub-period state when switching systems or charts
  useEffect(() => {
    setSelectedMdIndex(null);
    setSelectedAdIndex(null);
    setSelectedPdIndex(null);
    setSelectedSdIndex(null);
    setShowSubPeriods(false);
    setPeriodPrediction(null);
    setPredictionError(null);
  }, [selectedSystem, activeChart.id]);

  // Active MD / AD / PD / SD for core Rashi Dashas
  const activeCoreMd: DashaPeriod | null = useMemo(() => {
    if (!coreSystemResult || coreSystemResult.mahadashas.length === 0) return null;
    if (selectedMdIndex !== null && coreSystemResult.mahadashas[selectedMdIndex]) {
      return coreSystemResult.mahadashas[selectedMdIndex];
    }
    return (
      coreSystemResult.mahadashas.find(
        (m) => m.startDateIso <= asOfDateIso && m.endDateIso >= asOfDateIso,
      ) ??
      coreSystemResult.mahadashas.find((m) => m.isActiveNow) ??
      coreSystemResult.mahadashas[0]
    );
  }, [coreSystemResult, selectedMdIndex, asOfDateIso]);

  const activeCoreAd: DashaPeriod | null = useMemo(() => {
    const children = activeCoreMd?.children ?? [];
    if (children.length === 0) return null;
    if (selectedAdIndex !== null && children[selectedAdIndex]) {
      return children[selectedAdIndex];
    }
    return (
      children.find((a) => a.startDateIso <= asOfDateIso && a.endDateIso >= asOfDateIso) ??
      children.find((a) => a.isActiveNow) ??
      children[0]
    );
  }, [activeCoreMd, selectedAdIndex, asOfDateIso]);

  const corePratyantardashas: DashaPeriod[] = useMemo(() => {
    if (!coreSystemResult || !activeCoreMd || !activeCoreAd) return [];
    return computeSubPratyantardashas(coreSystemResult, activeCoreMd, activeCoreAd);
  }, [coreSystemResult, activeCoreMd, activeCoreAd]);

  const activeCorePd: DashaPeriod | null = useMemo(() => {
    if (corePratyantardashas.length === 0 || selectedPdIndex === null) return null;
    return corePratyantardashas[selectedPdIndex] ?? null;
  }, [corePratyantardashas, selectedPdIndex]);

  const coreSukshmadashas: DashaPeriod[] = useMemo(() => {
    if (!coreSystemResult || !activeCoreMd || !activeCoreAd || !activeCorePd) return [];
    return computeSubSukshmadashas(coreSystemResult, activeCoreMd, activeCoreAd, activeCorePd);
  }, [coreSystemResult, activeCoreMd, activeCoreAd, activeCorePd]);

  const activeCoreSd: DashaPeriod | null = useMemo(() => {
    if (coreSukshmadashas.length === 0 || selectedSdIndex === null) return null;
    return coreSukshmadashas[selectedSdIndex] ?? null;
  }, [coreSukshmadashas, selectedSdIndex]);

  // Fetch server-computed deep Jaimini period prediction for core systems
  useEffect(() => {
    if (!isCoreSystem || !activeCoreMd) return;
    const controller = new AbortController();

    async function load() {
      setPredictionLoading(true);
      setPredictionError(null);
      try {
        const res = await fetch('/api/ephemeris/dasha-prediction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            birth: {
              birthDate: activeChart.birthDate,
              birthTime: activeChart.birthTime,
              latitude: activeChart.latitude,
              longitude: activeChart.longitude,
              placeName: activeChart.placeName,
              manualIanaZone: activeChart.manualIanaZone,
              uncertaintyMinutes: activeChart.uncertaintyMinutes,
            },
            config,
            dashaSystemId: selectedSystem,
            level: activeCoreSd
              ? 'sukshma'
              : activeCorePd
                ? 'pratyantar'
                : activeCoreAd
                  ? 'antar'
                  : 'maha',
            mdLord: activeCoreMd!.lord,
            adLord: activeCoreAd?.lord,
            pdLord: activeCorePd?.lord,
            sdLord: activeCoreSd?.lord,
            startDateIso:
              activeCoreSd?.startDateIso ??
              activeCorePd?.startDateIso ??
              activeCoreAd?.startDateIso ??
              activeCoreMd!.startDateIso,
            endDateIso:
              activeCoreSd?.endDateIso ??
              activeCorePd?.endDateIso ??
              activeCoreAd?.endDateIso ??
              activeCoreMd!.endDateIso,
            transitDate: asOfDateIso,
            transitTime: '12:00:00',
          }),
        });
        if (!res.ok) throw new Error(`Prediction request failed (${res.status})`);
        const data = (await res.json()) as DashaPeriodPredictionResult;
        setPeriodPrediction(data);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setPredictionError((err as Error).message || 'Could not load period prediction.');
        }
      } finally {
        setPredictionLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [
    isCoreSystem,
    selectedSystem,
    activeCoreMd,
    activeCoreAd,
    activeCorePd,
    activeCoreSd,
    activeChart,
    config,
    asOfDateIso,
  ]);

  // Prefer live transit planets from periodPrediction when available, otherwise transitOverlay
  const effectiveTransitPlanets = useMemo(() => {
    const ppPlanets = isCoreSystem ? periodPrediction?.transitPlanets : undefined;
    if (ppPlanets && ppPlanets.length > 0) {
      return ppPlanets.map((p) => ({ id: p.id, signIndex: p.signIndex }));
    }
    return baseTransitPlanets;
  }, [isCoreSystem, periodPrediction?.transitPlanets, baseTransitPlanets]);

  const transitJupiterSignIndex =
    effectiveTransitPlanets.find((p) => p.id === 'Jupiter')?.signIndex ?? null;
  const transitSaturnSignIndex =
    effectiveTransitPlanets.find((p) => p.id === 'Saturn')?.signIndex ?? null;

  // Single classical/advanced extras computation shared across ALL 4 tabs!
  const extras = useMemo(
    () =>
      buildJaiminiClassicalExtras({
        jaimini,
        ascendant: calcResult.ascendant,
        planets: calcResult.planets,
        specialLagnas: calcResult.phase2.specialLagnas,
        specialLagnaTransitEval: isCoreSystem
          ? (periodPrediction?.specialLagnaTransitEval ?? null)
          : null,
        multiDasha,
        birthUtcIso: calcResult.timezone.utcIso,
        targetDateIso: asOfDateIso,
        activeCharaMdSignName: isCoreSystem
          ? (periodPrediction?.jaiminiAnalysis?.mdSignName ?? activeCoreMd?.lord ?? null)
          : null,
        transitJupiterSignIndex,
        transitSaturnSignIndex,
        transitPlanets: effectiveTransitPlanets,
      }),
    [
      jaimini,
      calcResult.ascendant,
      calcResult.planets,
      calcResult.phase2.specialLagnas,
      calcResult.timezone.utcIso,
      isCoreSystem,
      periodPrediction?.specialLagnaTransitEval,
      periodPrediction?.jaiminiAnalysis?.mdSignName,
      multiDasha,
      asOfDateIso,
      activeCoreMd?.lord,
      transitJupiterSignIndex,
      transitSaturnSignIndex,
      effectiveTransitPlanets,
    ],
  );

  // Resolve non-core selected dasha metadata
  const activeNonCoreEntry = useMemo(() => {
    if (isCoreSystem) return null;
    const from6 = extras.extraDashas.find((d) => d.id === selectedSystem);
    if (from6) return from6;
    return extras.advancedTools.extraRashiDashas6.find((d) => d.id === selectedSystem) ?? null;
  }, [isCoreSystem, selectedSystem, extras]);

  const periodAnalysis = isCoreSystem ? (periodPrediction?.jaiminiAnalysis ?? null) : null;

  const activeSystemLabel = isCoreSystem
    ? (CORE_DASHA_META.find((m) => m.id === selectedSystem)?.label ?? selectedSystem)
    : (activeNonCoreEntry?.name ?? selectedSystem);

  const activeMdSign = isCoreSystem
    ? (periodAnalysis?.mdSignName ?? activeCoreMd?.lord ?? null)
    : (activeNonCoreEntry?.activeMdSign ?? activeNonCoreEntry?.startingSign ?? null);

  const activeAdSign = isCoreSystem
    ? (periodAnalysis?.adSignName ?? activeCoreAd?.lord ?? activeCoreMd?.lord ?? null)
    : (activeNonCoreEntry?.activeAdSign ?? activeNonCoreEntry?.activeMdSign ?? null);

  const activeRangeLabel = isCoreSystem
    ? activeCoreSd
      ? `${activeCoreSd.startDateIso} → ${activeCoreSd.endDateIso}`
      : activeCorePd
        ? `${activeCorePd.startDateIso} → ${activeCorePd.endDateIso}`
        : activeCoreAd
          ? `${activeCoreAd.startDateIso} → ${activeCoreAd.endDateIso}`
          : activeCoreMd
            ? `${activeCoreMd.startDateIso} → ${activeCoreMd.endDateIso}`
            : null
    : (activeNonCoreEntry?.activeRange ?? null);

  // Single unified 8-aspect predictions array controlled by Period / Natal toggle
  const natalLifePredictions = useMemo(
    () =>
      buildJaiminiLifePredictionsFromResult({
        jaimini,
        ascendant: calcResult.ascendant,
        planets: calcResult.planets,
        extras,
      }),
    [jaimini, calcResult.ascendant, calcResult.planets, extras],
  );

  const periodLifePredictions = useMemo(() => {
    if (periodAnalysis) {
      return buildJaiminiLifePredictionsFromDasha({
        analysis: periodAnalysis,
        transitDate: asOfDateIso,
        extras,
      });
    }
    return buildJaiminiDashaAdLifePredictions({
      systemName: activeSystemLabel,
      mdSignName: activeMdSign,
      adSignName: activeAdSign,
      periodRange: activeRangeLabel,
      ascendant: calcResult.ascendant,
      planets: calcResult.planets,
      jaimini,
      transitPlanets: effectiveTransitPlanets,
      extras,
    });
  }, [
    periodAnalysis,
    asOfDateIso,
    extras,
    activeSystemLabel,
    activeMdSign,
    activeAdSign,
    activeRangeLabel,
    calcResult.ascendant,
    calcResult.planets,
    jaimini,
    effectiveTransitPlanets,
  ]);

  const dashaSupportiveCount = periodLifePredictions.filter(
    (p) => p.tone === 'positive' || p.tone === 'supportive',
  ).length;
  const natalSupportiveCount = natalLifePredictions.filter(
    (p) => p.tone === 'positive' || p.tone === 'supportive',
  ).length;

  // Unified Double Transit & Raja Yogas (single canonical source — prefer server analysis for core systems)
  const doubleTransitChecks = periodAnalysis?.doubleTransitChecks ?? extras.doubleTransitChecks;
  const confirmedDtCount = doubleTransitChecks.filter((d) => d.confirmed).length;

  const rajaYogas = periodAnalysis?.rajaYogas ?? extras.rajaYogas;
  const activeRajaYogas = rajaYogas.filter((r) => r.isActivatedNow);
  const standbyRajaYogas = rajaYogas.filter((r) => !r.isActivatedNow && r.isNatalMutual);
  const gkNote = periodAnalysis?.rajayogaNotes.find((n) => n.startsWith('Gnatikaraka')) ?? null;

  const toggleTabSection = (key: string) => {
    setOpenByTab((prev) => ({
      ...prev,
      [activeTab]: {
        ...prev[activeTab],
        [key]: !prev[activeTab][key],
      },
    }));
  };

  const setTabAll = (open: boolean) => {
    setOpenByTab((prev) => {
      const next: Record<string, boolean> = {};
      for (const k of Object.keys(prev[activeTab])) {
        next[k] = open;
      }
      return { ...prev, [activeTab]: next };
    });
  };

  const currentOpen = openByTab[activeTab];

  return (
    <div className="space-y-4">
      {/* =====================================================================
          SINGLE UNIFIED HEADER & CONTROLS BAR (no duplicate headers anywhere)
         ===================================================================== */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 md:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden />
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
                Jaimini Astrology
              </h2>
            </div>
            <p className="text-xs font-mono text-[var(--text-muted)]">
              AK: <span className="text-[var(--text-primary)]">{jaimini.karakamsha.atmakaraka}</span>{' '}
              · KL:{' '}
              <span className="text-[var(--accent-primary)]">
                {jaimini.karakamsha.karakamshaSignName}
              </span>{' '}
              · AL: <span className="text-[var(--text-primary)]">{alPada.padaSignName}</span> · UL:{' '}
              <span className="text-[var(--text-primary)]">{ulPada.padaSignName}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">
                Rashi Dasha (15)
              </span>
              <select
                id="jaimini-rashi-dasha-select"
                aria-label="Rashi Dasha System"
                value={selectedSystem}
                onChange={(e) => setSelectedSystem(e.target.value as JaiminiRashiDashaKey)}
                className="bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-[var(--text-primary)] text-xs font-medium px-2.5 py-1.5 focus:outline-none focus:border-[var(--accent-primary)]"
              >
                <optgroup label="Core Ephemeris Rashi Dashas (3)">
                  {CORE_DASHA_META.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Classical Jaimini Dashas (6)">
                  {extras.extraDashas.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.activeMdSign ?? d.startingSign})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Extended Rashi Dashas (6)">
                  {extras.advancedTools.extraRashiDashas6.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.activeMdSign ?? d.startingSign})
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">Karakas</span>
              <select
                aria-label="Chara Karaka Scheme"
                value={jaimini.karakaScheme}
                onChange={(e) =>
                  onUpdateConfig({ jaiminiKarakaScheme: e.target.value as JaiminiKarakaScheme })
                }
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="seven">7 (K.N. Rao)</option>
                <option value="eight">8 (incl. Rahu)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">
                Arudha Exception
              </span>
              <select
                aria-label="Arudha 1st/7th Exception"
                value={jaimini.arudhaExceptionMode}
                onChange={(e) =>
                  onUpdateConfig({ arudhaExceptionMode: e.target.value as ArudhaExceptionMode })
                }
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="bphs_standard">BPHS (10th Shift)</option>
                <option value="strict_no_exception">Strict Literal</option>
              </select>
            </label>
          </div>
        </div>

        {/* Compact Active Dasha Timeline Strip */}
        {isCoreSystem && coreSystemResult && activeCoreMd && (
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeSystemLabel}
                </span>{' '}
                <span className="font-mono text-[var(--accent-primary)]">
                  {activeCoreMd.lord}
                  {activeCoreAd ? ` / ${activeCoreAd.lord}` : ''}
                  {activeCorePd ? ` / ${activeCorePd.lord}` : ''}
                  {activeCoreSd ? ` / ${activeCoreSd.lord}` : ''}
                </span>{' '}
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  ({activeRangeLabel})
                </span>
              </div>

              {corePratyantardashas.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSubPeriods((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-primary)] hover:underline"
                >
                  {showSubPeriods ? (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden />
                  )}
                  {showSubPeriods ? 'Hide PD / SD' : 'Refine PD / SD'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {coreSystemResult.mahadashas.map((md, idx) => {
                const isSelected =
                  activeCoreMd.lord === md.lord && activeCoreMd.startDateIso === md.startDateIso;
                const isCurrent = md.startDateIso <= asOfDateIso && md.endDateIso >= asOfDateIso;
                return (
                  <button
                    key={`${md.lord}-${md.startDateIso}`}
                    type="button"
                    onClick={() => {
                      setSelectedMdIndex(idx);
                      setSelectedAdIndex(null);
                      setSelectedPdIndex(null);
                      setSelectedSdIndex(null);
                    }}
                    className={`px-2 py-0.5 text-[11px] font-mono border transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-primary)] text-[var(--bg-canvas)] border-[var(--accent-primary)] font-semibold'
                        : isCurrent
                          ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border-[var(--accent-border)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-faint)] hover:border-[var(--accent-border)]'
                    }`}
                  >
                    {md.lord.slice(0, 3)} {md.startDateIso.slice(0, 4)}
                  </button>
                );
              })}
            </div>

            {activeCoreMd.children && activeCoreMd.children.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--border-faint)]">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-1">
                  AD:
                </span>
                {activeCoreMd.children.map((ad, idx) => {
                  const isSelected =
                    activeCoreAd?.lord === ad.lord &&
                    activeCoreAd?.startDateIso === ad.startDateIso;
                  return (
                    <button
                      key={`${ad.lord}-${ad.startDateIso}`}
                      type="button"
                      onClick={() => {
                        setSelectedAdIndex(idx);
                        setSelectedPdIndex(null);
                        setSelectedSdIndex(null);
                      }}
                      className={`px-1.5 py-0.5 text-[10px] font-mono border transition-colors ${
                        isSelected
                          ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] border-[var(--accent-primary)] font-semibold'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-faint)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {ad.lord.slice(0, 3)} {ad.startDateIso.slice(2, 7)}
                    </button>
                  );
                })}
              </div>
            )}

            {showSubPeriods && corePratyantardashas.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[var(--border-faint)]">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-1">
                    PD:
                  </span>
                  {corePratyantardashas.map((pd, idx) => {
                    const isSelected =
                      activeCorePd?.lord === pd.lord &&
                      activeCorePd?.startDateIso === pd.startDateIso;
                    return (
                      <button
                        key={`${pd.lord}-${pd.startDateIso}`}
                        type="button"
                        onClick={() => {
                          setSelectedPdIndex(idx);
                          setSelectedSdIndex(null);
                        }}
                        className={`px-1.5 py-0.5 text-[10px] font-mono border transition-colors ${
                          isSelected
                            ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] border-[var(--accent-primary)] font-semibold'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-faint)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {pd.lord.slice(0, 3)} {pd.startDateIso.slice(2, 7)}
                      </button>
                    );
                  })}
                  {activeCorePd && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPdIndex(null);
                        setSelectedSdIndex(null);
                      }}
                      className="ml-1 text-[10px] text-[var(--accent-primary)] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {activeCorePd && coreSukshmadashas.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-1">
                      SD:
                    </span>
                    {coreSukshmadashas.map((sd, idx) => {
                      const isSelected =
                        activeCoreSd?.lord === sd.lord &&
                        activeCoreSd?.startDateIso === sd.startDateIso;
                      return (
                        <button
                          key={`${sd.lord}-${sd.startDateIso}`}
                          type="button"
                          onClick={() => setSelectedSdIndex(idx)}
                          className={`px-1.5 py-0.5 text-[10px] font-mono border transition-colors ${
                            isSelected
                              ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] border-[var(--accent-primary)] font-semibold'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-faint)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {sd.lord.slice(0, 3)} {sd.startDateIso.slice(5)}
                        </button>
                      );
                    })}
                    {activeCoreSd && (
                      <button
                        type="button"
                        onClick={() => setSelectedSdIndex(null)}
                        className="ml-1 text-[10px] text-[var(--accent-primary)] hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {!isCoreSystem && activeNonCoreEntry && (
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3.5 py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <div>
              <span className="font-semibold text-[var(--text-primary)]">
                {activeNonCoreEntry.name}
              </span>{' '}
              <span className="font-mono text-[var(--accent-primary)]">
                {activeNonCoreEntry.activeMdSign
                  ? `${activeNonCoreEntry.activeMdSign}${activeNonCoreEntry.activeAdSign ? ` / ${activeNonCoreEntry.activeAdSign}` : ''}`
                  : activeNonCoreEntry.startingSign}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {' '}
                · {activeNonCoreEntry.focus} ({activeNonCoreEntry.directionNote})
              </span>
            </div>
            {activeNonCoreEntry.activeRange && (
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                {activeNonCoreEntry.activeRange}
              </span>
            )}
          </div>
        )}

        {/* Sub-Tab Bar + Scoped Expand/Collapse Control */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-faint)]">
          <div
            role="tablist"
            aria-label="Jaimini Hub Sections"
            onKeyDown={handleRovingTabKeyDown}
            className="flex flex-wrap items-center gap-1 bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]"
          >
            {HUB_TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <a
                  key={t.id}
                  id={`jaimini-tab-${t.id}`}
                  href={formatRouteHash({
                    ...DEFAULT_ROUTE,
                    destination: 'jaimini',
                    jaiminiSubTab: t.id,
                    chartId: activeChart.id,
                  })}
                  role="tab"
                  aria-selected={active}
                  aria-controls={`jaimini-panel-${t.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={(e) => interceptNavClick(e, () => setActiveTab(t.id))}
                  className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </a>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setTabAll(true)}
              className="text-[var(--accent-primary)] hover:underline underline-offset-4"
            >
              Expand all
            </button>
            <span className="text-[var(--text-muted)]">·</span>
            <button
              type="button"
              onClick={() => setTabAll(false)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              Collapse all
            </button>
          </div>
        </div>
      </section>

      <div
        role="tabpanel"
        id={`jaimini-panel-${activeTab}`}
        aria-labelledby={`jaimini-tab-${activeTab}`}
        tabIndex={0}
        className="focus:outline-none space-y-3"
      >
      {/* =====================================================================
          TAB 1 — PREDICTIONS (Synthesis, 1 unified 8-aspect list, DT, RY, live)
         ===================================================================== */}
      {activeTab === 'predictions' && (
        <div className="space-y-3">
          {/* Executive Synthesis Banner */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {activeSystemLabel} Dasha Synthesis
                {activeMdSign ? ` · ${activeMdSign}${activeAdSign ? ` / ${activeAdSign}` : ''}` : ''} · {asOfDateIso}
              </span>
              {predictionLoading && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" />
                  Refreshing period data…
                </span>
              )}
            </div>
            {predictionError && (
              <p className="text-xs text-[#F59E0B]">{predictionError}</p>
            )}
            <p className="text-xs sm:text-[13px] text-[var(--text-body)] leading-relaxed">
              {periodAnalysis
                ? periodAnalysis.summary
                : (activeNonCoreEntry?.interpretation ??
                  `Showing natal and live-transit Jaimini predictions synchronized to ${activeSystemLabel}.`)}
            </p>
            {periodAnalysis &&
              (periodAnalysis.mdSignLordReason || periodAnalysis.adSignLordReason) &&
              (periodAnalysis.mdSignName === 'Scorpio' ||
                periodAnalysis.mdSignName === 'Aquarius' ||
                periodAnalysis.adSignName === 'Scorpio' ||
                periodAnalysis.adSignName === 'Aquarius') && (
                <p className="text-[11px] text-[var(--accent-primary)] pt-1">
                  Dual-lordship:{' '}
                  {[
                    (periodAnalysis.mdSignName === 'Scorpio' ||
                      periodAnalysis.mdSignName === 'Aquarius') &&
                      periodAnalysis.mdSignLordReason &&
                      `MD ${periodAnalysis.mdSignName} → ${periodAnalysis.mdSignLord} (${periodAnalysis.mdSignLordReason})`,
                    (periodAnalysis.adSignName === 'Scorpio' ||
                      periodAnalysis.adSignName === 'Aquarius') &&
                      periodAnalysis.adSignLordReason &&
                      `AD ${periodAnalysis.adSignName} → ${periodAnalysis.adSignLord} (${periodAnalysis.adSignLordReason})`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
          </section>

          {/* Dasha–Antardasha Predictions (8 Life Areas) — Open by default */}
          <JaiminiCollapsibleWindow
            title="Dasha–Antardasha Predictions (8 Life Areas)"
            subtitle={`${activeSystemLabel}: ${activeMdSign ?? '—'}${activeAdSign ? ` / ${activeAdSign}` : ''}${activeRangeLabel ? ` · ${activeRangeLabel}` : ''}`}
            summaryBadge={`${dashaSupportiveCount}/8 supportive`}
            badgeTone="positive"
            isOpen={Boolean(currentOpen.dashaPredictions)}
            onToggle={() => toggleTabSection('dashaPredictions')}
          >
            <JaiminiLifeAspectsAccordion
              predictions={periodLifePredictions}
              contextLabel={`${activeSystemLabel} · ${activeMdSign ?? '—'}${activeAdSign ? `/${activeAdSign}` : ''}`}
            />
          </JaiminiCollapsibleWindow>

          {/* Natal Life-Aspect Promise (8 Areas) — Separate baseline reference */}
          <JaiminiCollapsibleWindow
            title="Natal Life-Aspect Promise (8 Areas)"
            subtitle={`Lifetime chart baseline (${jaimini.charaKarakas.length}-Karaka Scheme)`}
            summaryBadge={`${natalSupportiveCount}/8 supportive`}
            badgeTone="accent"
            isOpen={Boolean(currentOpen.natalPromise)}
            onToggle={() => toggleTabSection('natalPromise')}
          >
            <JaiminiLifeAspectsAccordion
              predictions={natalLifePredictions}
              contextLabel={`Natal Promise · ${jaimini.charaKarakas.length}-Karaka Scheme`}
            />
          </JaiminiCollapsibleWindow>

          {/* K.N. Rao Double Transit (rendered ONCE) */}
          <JaiminiCollapsibleWindow
            title={`K.N. Rao Double Transit (${asOfDateIso})`}
            subtitle="Parashari aspects (Jupiter 5/7/9 · Saturn 3/7/10)"
            summaryBadge={
              confirmedDtCount > 0 ? `${confirmedDtCount} confirmed` : 'Partial / pending'
            }
            badgeTone={confirmedDtCount > 0 ? 'positive' : 'neutral'}
            isOpen={Boolean(currentOpen.doubleTransit)}
            onToggle={() => toggleTabSection('doubleTransit')}
          >
            <div className="space-y-2 text-xs">
              {doubleTransitChecks.map((dt) => (
                <div
                  key={dt.target}
                  className={`p-3 border ${
                    dt.confirmed
                      ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{dt.target}</span>
                    <span
                      className={`text-[11px] font-mono font-semibold ${
                        dt.confirmed ? 'text-[#4ADE80]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {dt.confirmed ? 'CONFIRMED' : 'Partial / Pending'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-1">
                    Jupiter: {dt.jupiterLink} · Saturn: {dt.saturnLink}
                  </div>
                  {dt.confirmed && dt.practicalTrigger && (
                    <p className="text-[11px] text-[var(--text-body)] mt-1.5 pt-1.5 border-t border-[#4ADE80]/20 leading-relaxed">
                      {dt.practicalTrigger}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </JaiminiCollapsibleWindow>

          {/* Jaimini Raja Yogas (rendered ONCE) */}
          {(activeRajaYogas.length > 0 || standbyRajaYogas.length > 0 || gkNote) && (
            <JaiminiCollapsibleWindow
              title="Jaimini Raja Yogas"
              subtitle="AK+AmK, AK+PK, AmK+DK mutual combinations & Gnatikaraka notes"
              summaryBadge={
                activeRajaYogas.length > 0
                  ? `${activeRajaYogas.length} active`
                  : `${standbyRajaYogas.length} standby`
              }
              badgeTone={activeRajaYogas.length > 0 ? 'positive' : gkNote ? 'warning' : 'neutral'}
              isOpen={Boolean(currentOpen.rajaYogas)}
              onToggle={() => toggleTabSection('rajaYogas')}
            >
              <div className="space-y-3 text-xs">
                {activeRajaYogas.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {activeRajaYogas.map((ry) => (
                      <div
                        key={`${ry.pair}-${ry.connectionType}`}
                        className="bg-[#4ADE80]/10 border border-[#4ADE80]/30 p-3 space-y-1"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {ry.pair} · {ry.planets[0]} + {ry.planets[1]}
                          </span>
                          <span className="text-[11px] font-mono text-[#4ADE80]">
                            {ry.connectionType} · Active
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                          {ry.meaning}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No AK+AmK, AK+PK, or AmK+DK Raja Yoga is directly triggered right now.
                  </p>
                )}

                {standbyRajaYogas.length > 0 && (
                  <div className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-faint)]">
                    <span className="text-[var(--accent-primary)] font-medium">
                      Natal yogas on standby:
                    </span>{' '}
                    {standbyRajaYogas
                      .map(
                        (ry) => `${ry.pair} (${ry.planets[0]}+${ry.planets[1]} via ${ry.connectionType})`,
                      )
                      .join(' · ')}
                  </div>
                )}

                {gkNote && (
                  <div className="text-[11px] text-[#F59E0B] pt-2 border-t border-[var(--border-faint)]">
                    {gkNote}
                  </div>
                )}
              </div>
            </JaiminiCollapsibleWindow>
          )}

          {/* Active Period Triggers (core systems only) */}
          {periodAnalysis && (
            <>
              <JaiminiCollapsibleWindow
                title="Activated Chara Karakas (Rashi Drishti)"
                subtitle="Karakas occupying or aspecting the active Dasha sign(s)"
                summaryBadge={`${periodAnalysis.activeKarakas.length} activated`}
                badgeTone={periodAnalysis.activeKarakas.length > 0 ? 'accent' : 'neutral'}
                isOpen={Boolean(currentOpen.activeKarakas)}
                onToggle={() => toggleTabSection('activeKarakas')}
              >
                {periodAnalysis.activeKarakas.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    No Chara Karakas directly occupy or cast Rashi Drishti onto the active Dasha
                    sign(s).
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border-faint)] border border-[var(--border-faint)] bg-[var(--bg-subtle)]">
                    {periodAnalysis.activeKarakas.map((ck) => (
                      <li key={`${ck.code}-${ck.planet}`} className="p-3 space-y-1 text-xs">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {ck.code} · {ck.planet}{' '}
                            {ck.degreeShort && (
                              <span className="font-mono font-normal text-[11px] text-[var(--text-muted)]">
                                {ck.degreeShort}
                              </span>
                            )}{' '}
                            <span className="font-normal text-[11px] text-[var(--text-muted)]">
                              ({ck.title})
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                            {ck.relation}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                          {ck.meaning}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </JaiminiCollapsibleWindow>

              <JaiminiCollapsibleWindow
                title="Key Arudha Links & Live AL / UL Flow"
                subtitle={`Counted from ${periodAnalysis.mdSignName}`}
                summaryBadge={`${periodAnalysis.activeArudhas.length} linked`}
                badgeTone="accent"
                isOpen={Boolean(currentOpen.activeArudhas)}
                onToggle={() => toggleTabSection('activeArudhas')}
              >
                <div className="space-y-3 text-xs">
                  {periodAnalysis.activeArudhas.length > 0 && (
                    <div className="divide-y divide-[var(--border-faint)] border border-[var(--border-faint)] bg-[var(--bg-subtle)]">
                      {periodAnalysis.activeArudhas.map((ap) => (
                        <div
                          key={ap.code}
                          className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
                        >
                          <span className="font-semibold text-[var(--text-primary)]">
                            {ap.code}{' '}
                            <span className="font-normal text-[11px] text-[var(--text-muted)]">
                              · {ap.name.split('(')[0].trim()}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {ap.relation}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {periodAnalysis.arudhaLiveInsights &&
                    periodAnalysis.arudhaLiveInsights.length > 0 && (
                      <div className="divide-y divide-[var(--border-faint)] border border-[var(--border-faint)] bg-[var(--bg-subtle)]">
                        {periodAnalysis.arudhaLiveInsights.map((item) => (
                          <div key={item.code} className="p-2.5 space-y-0.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="font-semibold text-[var(--text-primary)]">
                                {item.code} · {item.domain}
                              </span>
                              <span
                                className={`font-mono text-[11px] ${getInsightToneClass(item.tone)}`}
                              >
                                {item.signName}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                              {item.impact}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              </JaiminiCollapsibleWindow>
            </>
          )}

          {/* Live Transit Rashi Drishti & Argala (rendered ONCE) */}
          {extras.liveTransitRashiArgala.length > 0 && (
            <JaiminiCollapsibleWindow
              title={`Live Transit Rashi Drishti & Argala (${asOfDateIso})`}
              subtitle="Transiting planets occupying, aspecting, and casting weighted Argala onto MD, AL, UL & KL"
              summaryBadge={`${extras.liveTransitRashiArgala.length} targets`}
              badgeTone={
                extras.liveTransitRashiArgala.some(
                  (t) => t.transitArgalaVerdict === 'Net Supportive',
                )
                  ? 'positive'
                  : 'accent'
              }
              isOpen={Boolean(currentOpen.liveTransitArgala)}
              onToggle={() => toggleTabSection('liveTransitArgala')}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {extras.liveTransitRashiArgala.map((item) => (
                  <div
                    key={item.targetLabel}
                    className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {item.targetLabel} ({item.signName})
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          item.transitArgalaVerdict === 'Net Supportive'
                            ? 'text-[#4ADE80]'
                            : item.transitArgalaVerdict === 'Obstructed'
                              ? 'text-[#F59E0B]'
                              : 'text-[var(--accent-primary)]'
                        }`}
                      >
                        {item.transitArgalaVerdict} · {item.transitArgalaNature} (
                        {item.transitArgalaNetWeight >= 0 ? '+' : ''}
                        {item.transitArgalaNetWeight})
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                ))}
              </div>
            </JaiminiCollapsibleWindow>
          )}
        </div>
      )}

      {/* TAB 2 — FOUNDATIONS */}
      {activeTab === 'foundations' && (
        <JaiminiFoundationsTab
          jaimini={jaimini}
          extras={extras}
          openState={currentOpen}
          onToggle={toggleTabSection}
        />
      )}

      {/* TAB 3 — ARGALA & ASPECTS */}
      {activeTab === 'argala' && (
        <JaiminiArgalaAspectsTab
          jaimini={jaimini}
          ascendant={calcResult.ascendant}
          extras={extras}
          periodAnalysis={periodAnalysis}
          openState={currentOpen}
          onToggle={toggleTabSection}
        />
      )}

      {/* TAB 4 — DASHAS & CLASSICAL TOOLS */}
      {activeTab === 'dashas' && (
        <JaiminiDashasToolsTab
          extras={extras}
          openState={currentOpen}
          onToggle={toggleTabSection}
        />
      )}
      </div>
    </div>
  );
};
