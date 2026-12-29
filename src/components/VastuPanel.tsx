import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Download,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  RotateCcw,
} from 'lucide-react';
import type {
  CalculationResult,
  TransitPlanetOverlay,
  VastuFeatureType,
  VastuMarkerInput,
  VastuPlotDimensions,
  VastuSafetyAuditFlags,
  VastuZone8,
} from '../shared/types';
import {
  SAFETY_HAZARD_SPECS,
  VASTU_ENTRANCE_PADAS_32,
  VASTU_FEATURES,
  VASTU_PRESETS,
  evaluateVastuFloorPlan,
} from '../engine/vastu';
import {
  ORIENTATION_GUIDANCE,
  ZONE_COLOR_LIGHTING_GUIDE,
} from '../engine/vastuAdvanced';
import { buildAstroVastuReport } from '../engine/vastuAstro';
import {
  computeAstroVastuDiagnostics,
  computeAstroVastuExtended,
} from '../engine/vastuAstroAdvanced';
import {
  BLUEPRINT_LAYOUTS,
  generateCustomBlueprint,
  nextBlueprintLayoutId,
  type BlueprintLayoutId,
  type CustomBlueprintConfig,
} from '../engine/vastuBlueprintGenerator';
import { localTodayIso } from '../utils/dateTime';
import { VastuFloorPlanCanvas } from './VastuFloorPlanCanvas';
import { VastuMandalaSiteTab } from './VastuMandalaSiteTab';
import { VastuAstroTab } from './VastuAstroTab';

interface VastuPanelProps {
  calcResult: CalculationResult | null;
  chartId?: string;
  asOfDateIso?: string;
  transitSunSignIndex?: number | null;
  transitPlanets?: TransitPlanetOverlay[] | null;
}

type VastuSubTab = 'floorplan' | 'mandala' | 'astro' | 'orientation' | 'remedies';

interface PersistedVastuState {
  northAngleDeg: number;
  center: { x: number; y: number };
  plotDimensions: VastuPlotDimensions;
  markers: VastuMarkerInput[];
  safetyFlags: VastuSafetyAuditFlags;
  useCustomBlueprint?: boolean;
  customConfig?: CustomBlueprintConfig;
  customFloorMarkers?: Record<number, VastuMarkerInput[]>;
  activeFloorIndex?: number;
}

const DEFAULT_CUSTOM_CONFIG: CustomBlueprintConfig = {
  bedrooms: 3,
  floors: 2,
  layoutId: 'classic_vastu',
};

function storageKeyForChart(chartId?: string): string {
  return `siddhanta_vastu_v1_${chartId || 'default'}`;
}

function loadSavedVastuState(chartId?: string): PersistedVastuState | null {
  try {
    const raw = window.localStorage.getItem(storageKeyForChart(chartId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedVastuState>;
    if (!Array.isArray(parsed.markers) || !parsed.center || typeof parsed.northAngleDeg !== 'number') {
      return null;
    }
    return {
      northAngleDeg: parsed.northAngleDeg,
      center: parsed.center,
      plotDimensions: parsed.plotDimensions ?? { width: 40, length: 40, unit: 'ft' },
      markers: parsed.markers,
      safetyFlags: parsed.safetyFlags ?? {
        blockedFireEgress: false,
        poorKitchenVentilation: false,
        loadBearingWallConflict: false,
        blockedDaylightAirflow: false,
        electricalWaterHazard: false,
      },
      useCustomBlueprint: Boolean(parsed.useCustomBlueprint),
      customConfig: parsed.customConfig ?? DEFAULT_CUSTOM_CONFIG,
      customFloorMarkers: parsed.customFloorMarkers,
      activeFloorIndex: typeof parsed.activeFloorIndex === 'number' ? parsed.activeFloorIndex : 0,
    };
  } catch {
    return null;
  }
}

const FEATURE_ORDER: VastuFeatureType[] = [
  'main_entrance',
  'kitchen',
  'master_bedroom',
  'guest_bedroom',
  'dining_room',
  'work_desk',
  'cash_locker',
  'water_underground',
  'water_overhead',
  'toilet_bath',
  'septic_tank',
  'electrical_panel',
  'pooja_room',
  'living_room',
  'staircase',
  'balcony_window',
  'fire_exit',
];

const SHORT_TOOL_LABELS: Record<VastuFeatureType, string> = {
  main_entrance: 'Main Entrance',
  kitchen: 'Kitchen / Stove',
  master_bedroom: 'Master Bed',
  guest_bedroom: 'Guest / Study',
  dining_room: 'Dining Area',
  work_desk: 'Work Desk',
  cash_locker: 'Safe / Locker',
  water_underground: 'Sump / Water',
  water_overhead: 'Overhead Tank',
  toilet_bath: 'Toilet / Bath',
  septic_tank: 'Septic Tank',
  electrical_panel: 'Electrical Panel',
  pooja_room: 'Pooja / Study',
  living_room: 'Living Hall',
  staircase: 'Staircase',
  balcony_window: 'Balcony / Vent',
  fire_exit: 'Fire Exit',
};

function verdictColorClass(verdict: string): string {
  switch (verdict) {
    case 'Auspicious':
    case 'Well Aligned':
    case 'Open & Clear':
      return 'text-[#16A34A]';
    case 'Balanced':
    case 'Acceptable':
    case 'Balanced with Minor Adjustments':
      return 'text-[#6EE7B7]';
    case 'Imbalanced':
    case 'Needs Non-Structural Harmonizing':
    case 'Attention Needed':
    case 'Occupied — Keep Light & Uncluttered':
      return 'text-[var(--tone-warning)]';
    case 'Safety Override Active':
    case 'Safety Action Required First':
    case 'Safety / Heavy Load Alert':
      return 'text-[var(--tone-danger)]';
    default:
      return 'text-[var(--text-muted)]';
  }
}

export const VastuPanel: React.FC<VastuPanelProps> = ({
  calcResult,
  chartId,
  asOfDateIso,
  transitSunSignIndex = null,
  transitPlanets = null,
}) => {
  const initialPreset = VASTU_PRESETS[0];
  const savedInit = useMemo(() => loadSavedVastuState(chartId), [chartId]);

  const [subTab, setSubTab] = useState<VastuSubTab>('floorplan');
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [northAngleDeg, setNorthAngleDeg] = useState<number>(
    savedInit?.northAngleDeg ?? initialPreset.northAngleDeg,
  );
  const [center, setCenter] = useState<{ x: number; y: number }>(
    savedInit?.center ? { ...savedInit.center } : { ...initialPreset.center },
  );
  const [plotDimensions, setPlotDimensions] = useState<VastuPlotDimensions>(
    savedInit?.plotDimensions ?? { width: 40, length: 40, unit: 'ft' },
  );
  const [markers, setMarkers] = useState<VastuMarkerInput[]>(
    savedInit?.markers
      ? savedInit.markers.map((m) => ({ ...m }))
      : initialPreset.markers.map((m) => ({ ...m })),
  );
  const [useCustomBlueprint, setUseCustomBlueprint] = useState<boolean>(
    savedInit?.useCustomBlueprint ?? false,
  );
  const [customConfig, setCustomConfig] = useState<CustomBlueprintConfig>(
    savedInit?.customConfig ?? DEFAULT_CUSTOM_CONFIG,
  );
  const [activeFloorIndex, setActiveFloorIndex] = useState<number>(
    savedInit?.activeFloorIndex ?? 0,
  );
  const [customFloorMarkers, setCustomFloorMarkers] = useState<Record<number, VastuMarkerInput[]>>(
    () => {
      if (savedInit?.customFloorMarkers) return savedInit.customFloorMarkers;
      const gen = generateCustomBlueprint(savedInit?.customConfig ?? DEFAULT_CUSTOM_CONFIG);
      const map: Record<number, VastuMarkerInput[]> = {};
      for (const fl of gen) map[fl.floorIndex] = fl.markers.map((m) => ({ ...m }));
      return map;
    },
  );
  const [safetyFlags, setSafetyFlags] = useState<VastuSafetyAuditFlags>(
    savedInit?.safetyFlags ? { ...savedInit.safetyFlags } : { ...initialPreset.safetyFlags },
  );

  const generatedFloors = useMemo(
    () => generateCustomBlueprint(customConfig),
    [customConfig],
  );
  const safeFloorIndex = Math.min(activeFloorIndex, Math.max(0, generatedFloors.length - 1));
  const activeGeneratedFloor = generatedFloors[safeFloorIndex] ?? generatedFloors[0];
  const activeLayoutMeta =
    BLUEPRINT_LAYOUTS.find((l) => l.id === customConfig.layoutId) ?? BLUEPRINT_LAYOUTS[0];

  const activeMarkers = useCustomBlueprint && !uploadedImageUrl
    ? customFloorMarkers[safeFloorIndex] ?? activeGeneratedFloor.markers
    : markers;

  function setActiveMarkers(
    updater: VastuMarkerInput[] | ((prev: VastuMarkerInput[]) => VastuMarkerInput[]),
  ) {
    if (useCustomBlueprint && !uploadedImageUrl) {
      setCustomFloorMarkers((prev) => {
        const cur = prev[safeFloorIndex] ?? activeGeneratedFloor.markers;
        const next = typeof updater === 'function' ? updater(cur) : updater;
        return { ...prev, [safeFloorIndex]: next };
      });
    } else {
      setMarkers((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    }
  }

  function applyCustomConfig(nextCfg: CustomBlueprintConfig) {
    const nextPlans = generateCustomBlueprint(nextCfg);
    const map: Record<number, VastuMarkerInput[]> = {};
    for (const fl of nextPlans) map[fl.floorIndex] = fl.markers.map((m) => ({ ...m }));
    setCustomConfig(nextCfg);
    setCustomFloorMarkers(map);
    const nextFloorIdx = Math.min(safeFloorIndex, Math.max(0, nextPlans.length - 1));
    setActiveFloorIndex(nextFloorIdx);
    setSelectedMarkerId(map[nextFloorIdx]?.[0]?.id ?? null);
    setUseCustomBlueprint(true);
    setInteractionMode('place_marker');
  }

  const [activeFeatureTool, setActiveFeatureTool] = useState<VastuFeatureType>('kitchen');
  const [customMarkerLabel, setCustomMarkerLabel] = useState<string>('');
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(
    (savedInit?.markers ?? initialPreset.markers)[0]?.id ?? null,
  );
  const [interactionMode, setInteractionMode] = useState<'place_marker' | 'set_center'>(
    'place_marker',
  );
  const [showSpokes, setShowSpokes] = useState<boolean>(true);
  const [show16Zones, setShow16Zones] = useState<boolean>(false);
  const [showMandala, setShowMandala] = useState<boolean>(false);
  const [showMarma, setShowMarma] = useState<boolean>(false);
  const [showDashaZone, setShowDashaZone] = useState<boolean>(true);
  const [showTransitsOnPlan, setShowTransitsOnPlan] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Restore saved floor plan when switching chart profiles
  const loadedChartRef = useRef<string | undefined>(chartId);
  useEffect(() => {
    if (loadedChartRef.current === chartId) return;
    loadedChartRef.current = chartId;
    const saved = loadSavedVastuState(chartId);
    if (saved) {
      setNorthAngleDeg(saved.northAngleDeg);
      setCenter({ ...saved.center });
      setPlotDimensions({ ...saved.plotDimensions });
      setMarkers(saved.markers.map((m) => ({ ...m })));
      setSafetyFlags({ ...saved.safetyFlags });
      setUseCustomBlueprint(Boolean(saved.useCustomBlueprint));
      if (saved.customConfig) setCustomConfig(saved.customConfig);
      if (saved.customFloorMarkers) setCustomFloorMarkers(saved.customFloorMarkers);
      if (typeof saved.activeFloorIndex === 'number') setActiveFloorIndex(saved.activeFloorIndex);
      setSelectedMarkerId(saved.markers[0]?.id ?? null);
    } else {
      setNorthAngleDeg(initialPreset.northAngleDeg);
      setCenter({ ...initialPreset.center });
      setPlotDimensions({ width: 40, length: 40, unit: 'ft' });
      setMarkers(initialPreset.markers.map((m) => ({ ...m })));
      setSafetyFlags({ ...initialPreset.safetyFlags });
      setUseCustomBlueprint(false);
      setActiveFloorIndex(0);
      setSelectedMarkerId(initialPreset.markers[0]?.id ?? null);
    }
  }, [chartId, initialPreset]);

  // Auto-save floor plan per chart profile
  useEffect(() => {
    try {
      const payload: PersistedVastuState = {
        northAngleDeg,
        center,
        plotDimensions,
        markers,
        safetyFlags,
        useCustomBlueprint,
        customConfig,
        customFloorMarkers,
        activeFloorIndex: safeFloorIndex,
      };
      window.localStorage.setItem(storageKeyForChart(chartId), JSON.stringify(payload));
    } catch {
      // Ignore quota/storage errors cleanly
    }
  }, [
    chartId,
    northAngleDeg,
    center,
    plotDimensions,
    markers,
    safetyFlags,
    useCustomBlueprint,
    customConfig,
    customFloorMarkers,
    safeFloorIndex,
  ]);

  const evaluation = useMemo(
    () =>
      evaluateVastuFloorPlan({
        northAngleDeg,
        center,
        plotDimensions,
        markers: activeMarkers,
        safetyFlags,
        ascendant: calcResult?.ascendant,
        planets: calcResult?.planets,
      }),
    [
      northAngleDeg,
      center,
      plotDimensions,
      activeMarkers,
      safetyFlags,
      calcResult?.ascendant,
      calcResult?.planets,
    ],
  );

  const astroVastu = useMemo(() => {
    if (!calcResult) return null;
    return buildAstroVastuReport({
      calcResult,
      markerEvaluations: evaluation.markerEvaluations,
      referenceDateIso: asOfDateIso ?? localTodayIso(),
      transitSunSignIndex,
    });
  }, [calcResult, evaluation.markerEvaluations, asOfDateIso, transitSunSignIndex]);

  const astroVastuDiagnostics = useMemo(() => {
    if (!calcResult) return null;
    return computeAstroVastuDiagnostics({
      calcResult,
      markerEvaluations: evaluation.markerEvaluations,
      referenceDateIso: asOfDateIso ?? localTodayIso(),
    });
  }, [calcResult, evaluation.markerEvaluations, asOfDateIso]);

  const astroVastuExtended = useMemo(() => {
    if (!calcResult || !astroVastuDiagnostics) return null;
    return computeAstroVastuExtended({
      calcResult,
      markerEvaluations: evaluation.markerEvaluations,
      diagnostics: astroVastuDiagnostics,
      safetyOverrideActive: evaluation.safetyOverrideActive,
      referenceDateIso: asOfDateIso ?? localTodayIso(),
      transitPlanets,
    });
  }, [
    calcResult,
    astroVastuDiagnostics,
    evaluation.markerEvaluations,
    evaluation.safetyOverrideActive,
    asOfDateIso,
    transitPlanets,
  ]);

  const [overrideHighlightZone, setOverrideHighlightZone] = useState<VastuZone8 | null>(null);

  function handleMoveMarker(id: string, x: number, y: number) {
    setActiveMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, x, y } : m)));
  }

  function handleRenameMarker(id: string, label: string) {
    setActiveMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, label } : m)));
  }

  function handleResetSavedPlan() {
    try {
      window.localStorage.removeItem(storageKeyForChart(chartId));
    } catch {
      // ignore
    }
    setUseCustomBlueprint(false);
    setCustomConfig(DEFAULT_CUSTOM_CONFIG);
    setActiveFloorIndex(0);
    loadPreset(initialPreset.id);
    setPlotDimensions({ width: 40, length: 40, unit: 'ft' });
  }

  function handleExportJson() {
    const payload = {
      exportedAtIso: new Date().toISOString(),
      blueprintMode: useCustomBlueprint ? 'custom' : activePresetId,
      customConfig: useCustomBlueprint ? customConfig : null,
      activeFloor: useCustomBlueprint ? activeGeneratedFloor.floorName : 'Single Plan',
      evaluation,
      astroVastu,
      astroVastuDiagnostics,
      astroVastuExtended,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `siddhanta-vastu-audit-${localTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function loadPreset(presetId: string) {
    const found = VASTU_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setUseCustomBlueprint(false);
    setActivePresetId(found.id);
    setNorthAngleDeg(found.northAngleDeg);
    setCenter({ ...found.center });
    setMarkers(found.markers.map((m) => ({ ...m })));
    setSafetyFlags({ ...found.safetyFlags });
    setSelectedMarkerId(found.markers[0]?.id ?? null);
    setInteractionMode('place_marker');
  }

  function handleUploadPlan(e: React.ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a PNG, JPG, WebP, or SVG floor-plan image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Floor-plan image must be under 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedImageUrl(reader.result);
        setUploadedFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleClearUploadedPlan() {
    setUploadedImageUrl(null);
    setUploadedFileName(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleCanvasClick(x: number, y: number) {
    if (interactionMode === 'set_center') {
      setCenter({ x, y });
      setInteractionMode('place_marker');
      return;
    }
    const spec = VASTU_FEATURES[activeFeatureTool];
    const cleanLabel = customMarkerLabel.trim() || spec.label.split(' (')[0];
    const nextId = `vm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextMarker: VastuMarkerInput = {
      id: nextId,
      type: activeFeatureTool,
      label: cleanLabel,
      x,
      y,
    };
    setActiveMarkers((prev) => [...prev, nextMarker]);
    setSelectedMarkerId(nextId);
    setCustomMarkerLabel('');
  }

  function handleRemoveMarker(id: string) {
    setActiveMarkers((prev) => prev.filter((m) => m.id !== id));
    if (selectedMarkerId === id) {
      setSelectedMarkerId(null);
    }
  }

  function handleClearAllMarkers() {
    setActiveMarkers([]);
    setSelectedMarkerId(null);
  }

  function toggleSafetyFlag(key: keyof VastuSafetyAuditFlags) {
    setSafetyFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const selectedEvaluation = useMemo(
    () => evaluation.markerEvaluations.find((m) => m.id === selectedMarkerId) ?? null,
    [evaluation.markerEvaluations, selectedMarkerId],
  );

  return (
    <div className="space-y-6">
      {/* Phase 6 Header & Hard Safety Override Policy Banner */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl">
            <div className="text-xs font-mono text-[var(--text-muted)]">
              Phase 6 · Brihat Samhita Ch. 53 · Mayamata · Life-Safety Precedence
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] mt-0.5">
              Vastu Floor-Plan &amp; Safety-First Workbench
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 leading-relaxed">
              Upload any floor plan or calibrate a preset blueprint to True North, map functional
              rooms across 8 and 16 directional sectors, and receive strictly non-structural
              remedies ranked by effort and cost.
            </p>
          </div>

          <div className="text-left sm:text-right shrink-0 space-y-2">
            <div>
              <div className="text-[11px] font-mono text-[var(--text-muted)]">VERDICT</div>
              <div className={`text-sm font-semibold ${verdictColorClass(evaluation.overallVerdict)}`}>
                {evaluation.overallVerdict}
              </div>
              <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                Directional {evaluation.directionalAlignmentScore}/100 · {evaluation.markerEvaluations.length} Zones
                {evaluation.safetyOverrideActive ? ' · Safety Alert' : ''}
              </div>
            </div>
            <div className="flex flex-wrap sm:justify-end gap-1.5 print:hidden">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Printer className="w-3 h-3" aria-hidden="true" />
                Print
              </button>
              <button
                type="button"
                onClick={handleResetSavedPlan}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-[var(--text-muted)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:text-[var(--tone-danger)]"
                title="Clear auto-saved floor plan for this chart and restore default preset"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset Saved
              </button>
            </div>
          </div>
        </div>

        {/* Hard Safety Override Banner (Escalates automatically when any safety hazard or proximity alert is flagged) */}
        <div
          role={evaluation.safetyOverrideActive ? 'alert' : 'note'}
          className={`p-3.5 border text-xs leading-relaxed flex items-start gap-3 ${
            evaluation.safetyOverrideActive
              ? 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)] text-[var(--tone-danger)]'
              : 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
          }`}
        >
          {evaluation.safetyOverrideActive ? (
            <ShieldAlert className="w-4 h-4 text-[var(--tone-danger)] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[var(--tone-positive)] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="min-w-0 space-y-1">
            <div className="font-semibold">
              {evaluation.safetyOverrideActive
                ? `Hard Safety Override Active (${
                    evaluation.activeSafetyHazards.length + evaluation.proximityAlerts.length
                  } life-safety condition${
                    evaluation.activeSafetyHazards.length + evaluation.proximityAlerts.length > 1
                      ? 's'
                      : ''
                  } flagged)`
                : 'Hard Safety Override Enforced · Zero Life-Safety Conflicts Flagged'}
            </div>
            <p>{evaluation.safetyPolicyStatement}</p>
            {evaluation.safetyOverrideActive && (
              <div className="pt-1 font-medium text-[var(--tone-danger)]">
                Active overrides:{' '}
                {[
                  ...evaluation.activeSafetyHazards.map((h) => h.title),
                  ...evaluation.proximityAlerts.map((a) => a.title),
                ].join(' · ')}
              </div>
            )}
          </div>
        </div>

        {/* Responsive Sub-Tab Switcher (single-row swipe strip on mobile, inline on desktop) */}
        <div className="flex overflow-x-auto no-scrollbar lg:inline-flex w-full lg:w-auto bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)] gap-1">
          <button
            type="button"
            onClick={() => setSubTab('floorplan')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-0 ${
              subTab === 'floorplan'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Floor Plan &amp; Zone Map
          </button>
          <button
            type="button"
            onClick={() => setSubTab('mandala')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-0 ${
              subTab === 'mandala'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Mandala &amp; Site
          </button>
          <button
            type="button"
            onClick={() => setSubTab('astro')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-0 ${
              subTab === 'astro'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Astro-Vastu
          </button>
          <button
            type="button"
            onClick={() => setSubTab('orientation')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-0 ${
              subTab === 'orientation'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Orientation &amp; Palette
          </button>
          <button
            type="button"
            onClick={() => setSubTab('remedies')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-0 ${
              subTab === 'remedies'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Non-Structural Remedies ({evaluation.remedies.length})
          </button>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: FLOOR PLAN, COMPASS CALIBRATION & ZONE MAPPING             */}
      {/* ===================================================================== */}
      {subTab === 'floorplan' && (
        <div key="vastu-floorplan" className="space-y-6 serene-enter">
          {/* Preset Switcher + Custom Blueprint + Client-Side Floor Plan Upload */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[var(--text-muted)] mr-1">Blueprint:</span>
                {VASTU_PRESETS.map((preset) => {
                  const active = !useCustomBlueprint && activePresetId === preset.id && !uploadedImageUrl;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        handleClearUploadedPlan();
                        loadPreset(preset.id);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {preset.name.split(' (')[0]}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    handleClearUploadedPlan();
                    setUseCustomBlueprint(true);
                    const flMarkers = customFloorMarkers[safeFloorIndex] ?? activeGeneratedFloor.markers;
                    setSelectedMarkerId(flMarkers[0]?.id ?? null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                    useCustomBlueprint && !uploadedImageUrl
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)] font-semibold'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--accent-border)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  Custom Blueprint ({customConfig.bedrooms}BHK · {customConfig.floors}F)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleUploadPlan}
                  className="sr-only"
                  id="vastu-floorplan-upload"
                />
                <label
                  htmlFor="vastu-floorplan-upload"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Upload Floor Plan
                </label>
                {uploadedFileName && (
                  <button
                    type="button"
                    onClick={handleClearUploadedPlan}
                    className="px-2.5 py-1.5 text-xs text-[var(--tone-danger)] border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] hover:bg-[var(--tone-danger-bg)] whitespace-nowrap"
                  >
                    Clear ({uploadedFileName.slice(0, 18)})
                  </button>
                )}
              </div>
            </div>

            {useCustomBlueprint && !uploadedImageUrl && (
              <div className="pt-3 border-t border-[var(--border-faint)] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    {/* Bedrooms selector (1-6) */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[var(--text-muted)] font-medium">Bedrooms:</span>
                      <div className="inline-flex border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => applyCustomConfig({ ...customConfig, bedrooms: n })}
                            className={`px-2.5 py-1 font-mono text-xs transition-colors ${
                              customConfig.bedrooms === n
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Floors selector (1-4) */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[var(--text-muted)] font-medium">Floors:</span>
                      <div className="inline-flex border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {[1, 2, 3, 4].map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => applyCustomConfig({ ...customConfig, floors: f })}
                            className={`px-2.5 py-1 font-mono text-xs transition-colors ${
                              customConfig.floors === f
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Switch Layout Button */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">
                      {activeLayoutMeta.subtitle}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        applyCustomConfig({
                          ...customConfig,
                          layoutId: nextBlueprintLayoutId(customConfig.layoutId as BlueprintLayoutId),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium border border-[var(--accent-primary)] bg-[var(--accent-wash)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Switch Layout ({activeLayoutMeta.index + 1}/{BLUEPRINT_LAYOUTS.length}:{' '}
                      {activeLayoutMeta.label})
                    </button>
                  </div>
                </div>

                {/* Multi-Floor Plan Switcher */}
                {generatedFloors.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[var(--text-muted)] font-medium">View Floor:</span>
                    {generatedFloors.map((fl) => {
                      const active = fl.floorIndex === safeFloorIndex;
                      const pinCount = (customFloorMarkers[fl.floorIndex] ?? fl.markers).length;
                      return (
                        <button
                          key={fl.floorIndex}
                          type="button"
                          onClick={() => {
                            setActiveFloorIndex(fl.floorIndex);
                            const nextPins = customFloorMarkers[fl.floorIndex] ?? fl.markers;
                            setSelectedMarkerId(nextPins[0]?.id ?? null);
                          }}
                          className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)] font-semibold'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          {fl.floorName}{' '}
                          <span className="font-mono text-[10px] opacity-80">({pinCount} pins)</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {uploadError && (
            <div
              role="alert"
              className="bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] px-4 py-2.5 text-xs text-[var(--tone-danger)]"
            >
              {uploadError}
            </div>
          )}

          {/* Main Interactive Split: Floor-Plan Stage + Controls */}
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] gap-6 items-start">
            {/* LEFT: Interactive Floor-Plan SVG + Compass Calibration */}
            <div className="space-y-4">
              <VastuFloorPlanCanvas
                presetId={activePresetId}
                customRooms={useCustomBlueprint && !uploadedImageUrl ? activeGeneratedFloor.rooms : null}
                uploadedImageUrl={uploadedImageUrl}
                northAngleDeg={northAngleDeg}
                center={center}
                plotDimensions={plotDimensions}
                evaluations={evaluation.markerEvaluations}
                selectedMarkerId={selectedMarkerId}
                interactionMode={interactionMode}
                activeFeatureLabel={VASTU_FEATURES[activeFeatureTool].label}
                showSpokes={showSpokes}
                show16Zones={show16Zones}
                showMandala={showMandala}
                showMarma={showMarma}
                highlightZone={
                  overrideHighlightZone ??
                  (showDashaZone ? astroVastu?.activeDasha?.highlightedZone ?? null : null)
                }
                transitBadges={
                  showTransitsOnPlan && astroVastuExtended
                    ? astroVastuExtended.liveTransits.map((t) => ({
                        zone: t.zone8,
                        label: t.planet.slice(0, 2) + (t.isRetrograde ? '®' : ''),
                        isSpecial: Boolean(t.specialPhase),
                      }))
                    : []
                }
                onCanvasClick={handleCanvasClick}
                onSelectMarker={(id) => setSelectedMarkerId(id)}
                onMoveMarker={handleMoveMarker}
              />

              {/* Compass & Grid Calibration Strip */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                      <Compass className="w-4 h-4 text-[var(--tone-danger)] shrink-0" aria-hidden="true" />
                      <span>True North Compass Calibration</span>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                      {evaluation.northDirectionLabel}
                    </div>
                  </div>
                  <svg
                    viewBox="0 0 44 44"
                    className="w-11 h-11 shrink-0"
                    aria-hidden="true"
                  >
                    <circle cx="22" cy="22" r="20" fill="var(--bg-canvas)" stroke="var(--border-subtle)" strokeWidth="1.2" />
                    <g transform={`translate(22, 22) rotate(${northAngleDeg})`}>
                      <polygon points="0,-15 4,-2 0,-5 -4,-2" fill="var(--tone-danger)" />
                      <polygon points="0,15 4,2 0,5 -4,2" fill="var(--text-muted)" />
                      <circle cx="0" cy="0" r="2" fill="var(--text-primary)" />
                    </g>
                  </svg>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <label htmlFor="vastu-north-slider" className="text-xs text-[var(--text-muted)] shrink-0">
                      North Angle
                    </label>
                    <input
                      id="vastu-north-slider"
                      type="range"
                      min={0}
                      max={359}
                      step={1}
                      value={Math.round(northAngleDeg)}
                      onChange={(e) => setNorthAngleDeg(Number(e.target.value))}
                      className="flex-1 accent-[var(--accent-primary)]"
                    />
                    <span className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)] w-10 text-right">
                      {Math.round(northAngleDeg)}°
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: '0° N Up', deg: 0 },
                      { label: '45° N NE', deg: 45 },
                      { label: '90° N Right', deg: 90 },
                      { label: '180° N Down', deg: 180 },
                      { label: '270° N Left', deg: 270 },
                    ].map((btn) => (
                      <button
                        key={btn.deg}
                        type="button"
                        onClick={() => setNorthAngleDeg(btn.deg)}
                        className={`px-2.5 py-1 text-[11px] font-mono border transition-colors ${
                          Math.round(northAngleDeg) === btn.deg
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Plot Aspect Ratio (Rectangular Bearings) + Brahmasthana & Overlay Toggles */}
                <div className="pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-[var(--text-muted)] font-medium">Plot Size:</span>
                  <label className="inline-flex items-center gap-1">
                    <span className="text-[11px] text-[var(--text-muted)]">W</span>
                    <input
                      type="number"
                      min={5}
                      max={500}
                      value={plotDimensions.width}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val > 0) {
                          setPlotDimensions((p) => ({ ...p, width: Math.min(500, Math.max(5, val)) }));
                        }
                      }}
                      className="w-16 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <span className="text-[11px] text-[var(--text-muted)]">L</span>
                    <input
                      type="number"
                      min={5}
                      max={500}
                      value={plotDimensions.length}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val > 0) {
                          setPlotDimensions((p) => ({ ...p, length: Math.min(500, Math.max(5, val)) }));
                        }
                      }}
                      className="w-16 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <select
                    aria-label="Plot dimension unit"
                    value={plotDimensions.unit}
                    onChange={(e) =>
                      setPlotDimensions((p) => ({ ...p, unit: e.target.value === 'm' ? 'm' : 'ft' }))
                    }
                    className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
                  >
                    <option value="ft">ft</option>
                    <option value="m">m</option>
                  </select>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Ratio {(Math.max(plotDimensions.width, plotDimensions.length) / Math.min(plotDimensions.width, plotDimensions.length)).toFixed(2)}:1
                  </span>
                </div>

                <div className="pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setInteractionMode((m) =>
                          m === 'set_center' ? 'place_marker' : 'set_center',
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                        interactionMode === 'set_center'
                          ? 'bg-[var(--tone-danger)] text-[var(--accent-ink)] border-[var(--tone-danger)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                      {interactionMode === 'set_center'
                        ? 'Click Plan to Set Center'
                        : 'Set Brahmasthana Center'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCenter({ x: 0.5, y: 0.5 })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[var(--text-muted)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      Reset Center
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showSpokes}
                        onChange={(e) => setShowSpokes(e.target.checked)}
                        className="accent-[var(--accent-primary)]"
                      />
                      8-Zone Spokes
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={show16Zones}
                        onChange={(e) => setShow16Zones(e.target.checked)}
                        className="accent-[var(--accent-primary)]"
                      />
                      16-Zone Map
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showMandala}
                        onChange={(e) => setShowMandala(e.target.checked)}
                        className="accent-[var(--accent-primary)]"
                      />
                      9×9 Mandala
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showMarma}
                        onChange={(e) => setShowMarma(e.target.checked)}
                        className="accent-[var(--accent-primary)]"
                      />
                      Marma Diagonals
                    </label>
                    {astroVastu?.activeDasha && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showDashaZone}
                          onChange={(e) => {
                            setShowDashaZone(e.target.checked);
                            if (!e.target.checked) setOverrideHighlightZone(null);
                          }}
                          className="accent-[var(--accent-primary)]"
                        />
                        {overrideHighlightZone
                          ? `Highlight Zone (${overrideHighlightZone})`
                          : `Dasha Zone (${astroVastu.activeDasha.highlightedZone})`}
                      </label>
                    )}
                    {astroVastuExtended && astroVastuExtended.liveTransits.length > 0 && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showTransitsOnPlan}
                          onChange={(e) => setShowTransitsOnPlan(e.target.checked)}
                          className="accent-[var(--accent-primary)]"
                        />
                        Live Transits
                      </label>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Zone Placement Palette + Selected Pin Inspector + Life-Safety Audit */}
            <div className="space-y-4">
              {/* Room / Feature Placement Palette */}
              <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Map Rooms &amp; Utilities
                  </h3>
                  {activeMarkers.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllMarkers}
                      className="text-[11px] text-[var(--tone-danger)] hover:underline"
                    >
                      Clear all markers
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {FEATURE_ORDER.map((type) => {
                    const spec = VASTU_FEATURES[type];
                    const active = activeFeatureTool === type && interactionMode === 'place_marker';
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setActiveFeatureTool(type);
                          setInteractionMode('place_marker');
                        }}
                        className={`text-left px-2.5 py-2 border text-xs transition-colors ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <div className="font-mono text-[10px] opacity-80">{spec.shortAbbr}</div>
                        <div className="font-medium truncate">
                          {SHORT_TOOL_LABELS[type]}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <label className="block pt-1">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Optional custom pin label (next click on floor plan)
                  </span>
                  <input
                    type="text"
                    value={customMarkerLabel}
                    onChange={(e) => setCustomMarkerLabel(e.target.value)}
                    placeholder={`e.g., ${VASTU_FEATURES[activeFeatureTool].label.split(' (')[0]}`}
                    maxLength={40}
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </label>

                {/* Active Pin Inspector (with inline rename) */}
                {selectedEvaluation && (
                  <div className="pt-3 border-t border-[var(--border-faint)] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        aria-label="Edit selected pin label"
                        value={selectedEvaluation.label}
                        onChange={(e) => handleRenameMarker(selectedEvaluation.id, e.target.value)}
                        maxLength={40}
                        className="flex-1 min-w-0 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1 text-xs font-semibold text-[var(--text-primary)]"
                      />
                      <span className="text-[11px] font-mono text-[var(--text-muted)] whitespace-nowrap">
                        {selectedEvaluation.zone16}
                        {selectedEvaluation.bearingDeg !== null
                          ? ` · ${selectedEvaluation.bearingDeg}°`
                          : ''}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${selectedEvaluation.label}`}
                        onClick={() => handleRemoveMarker(selectedEvaluation.id)}
                        className="text-[var(--text-muted)] hover:text-[var(--tone-danger)] p-0.5 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className={`font-semibold ${verdictColorClass(selectedEvaluation.verdict)}`}>
                      {selectedEvaluation.verdict}
                      {selectedEvaluation.verdict === 'Safety Override Active'
                        ? ` (Directional: ${selectedEvaluation.directionalVerdict})`
                        : ''}
                      {' · '}Ideal 16-Zone: {selectedEvaluation.idealZones16.slice(0, 4).join(', ')}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      16-Zone attribute: <span className="text-[var(--text-primary)] font-medium">{selectedEvaluation.zone16Attribute}</span>
                      {selectedEvaluation.entrancePada32
                        ? ` · 32-Pada Dwara: ${selectedEvaluation.entrancePada32.code} (${selectedEvaluation.entrancePada32.deity})`
                        : ''}
                    </div>
                    <p className="text-[var(--text-muted)] leading-relaxed">{selectedEvaluation.rationale}</p>
                    {selectedEvaluation.safetyOverrideNote && (
                      <p className="text-[var(--tone-danger)] font-medium leading-relaxed">
                        {selectedEvaluation.safetyOverrideNote}
                      </p>
                    )}
                    {/* Touch-friendly nudge controls for positioning pins accurately on small screens */}
                    <div className="pt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-mono text-[var(--text-muted)] mr-1">
                        Nudge pin:
                      </span>
                      {(
                        [
                          { label: '← W', dx: -0.025, dy: 0 },
                          { label: '↑ N', dx: 0, dy: -0.025 },
                          { label: '↓ S', dx: 0, dy: 0.025 },
                          { label: '→ E', dx: 0.025, dy: 0 },
                        ] as const
                      ).map((dir) => (
                        <button
                          key={dir.label}
                          type="button"
                          onClick={() =>
                            handleMoveMarker(
                              selectedEvaluation.id,
                              Number(Math.max(0.03, Math.min(0.97, selectedEvaluation.x + dir.dx)).toFixed(3)),
                              Number(Math.max(0.03, Math.min(0.97, selectedEvaluation.y + dir.dy)).toFixed(3)),
                            )
                          }
                          className="min-h-[38px] min-w-[44px] px-2 font-mono text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] active:bg-[var(--accent-wash)] transition-colors"
                        >
                          {dir.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Life-Safety Audit Checklist (Hard Override Controls) */}
              <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Life-Safety Override Audit
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Check any real-world building safety condition present or contemplated. Flagged
                    items unconditionally override Vastu recommendations.
                  </p>
                </div>

                <div className="space-y-2">
                  {SAFETY_HAZARD_SPECS.map((h) => {
                    const checked = safetyFlags[h.key];
                    return (
                      <label
                        key={h.key}
                        className={`flex items-start gap-2.5 p-2.5 border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)] text-[var(--tone-danger)]'
                            : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSafetyFlag(h.key)}
                          className="mt-0.5 accent-[var(--tone-danger)] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold">{h.title}</div>
                          <div className="text-[11px] opacity-85 mt-0.5">{h.shortLabel}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>

          {/* Summary Headline + Brahmasthana & 5-Element Pancha-Mahabhuta Balance */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Pancha-Mahabhuta (5-Element) &amp; Brahmasthana Audit
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{evaluation.summaryHeadline}</p>
              </div>
              <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                Auspicious {evaluation.summaryCounts.auspicious} · Acceptable{' '}
                {evaluation.summaryCounts.acceptable} · Imbalanced{' '}
                {evaluation.summaryCounts.imbalanced}
                {evaluation.summaryCounts.safetyOverridden > 0
                  ? ` · Safety Override ${evaluation.summaryCounts.safetyOverridden}`
                  : ''}
              </div>
            </div>

            <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className="font-semibold text-[var(--text-primary)]">Brahmasthana (Center): </span>
                <span className={`font-semibold ${verdictColorClass(evaluation.brahmasthanaStatus)}`}>
                  {evaluation.brahmasthanaStatus}
                </span>
                <span className="text-[var(--text-muted)]"> — {evaluation.brahmasthanaNote}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {evaluation.elementBalance.map((row) => (
                <div key={row.element} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 space-y-1">
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">{row.zones}</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{row.element}</div>
                  <div className={`text-[11px] font-semibold ${verdictColorClass(row.status)}`}>
                    {row.status} ({row.markerCount})
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">{row.note}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 32-Pada Main Entrance (Dwara) Analyzer */}
          {evaluation.entrancePadas.length > 0 && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    32-Pada Main Entrance (Dwara) Analyzer
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Brihat Samhita Ch. 53 · Mayamata Ch. 24 — Exact perimeter entrance deity mapping from calibrated True North.
                  </p>
                </div>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  Best classic padas: N3–N5 · E3–E4 · S3–S4 · W3–W5
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {evaluation.entrancePadas.map((item) => {
                  const p = item.pada;
                  const toneClass =
                    p.quality === 'Auspicious'
                      ? 'bg-[#15803D]/20 border-[#15803D]/60 text-[#16A34A]'
                      : p.quality === 'Mixed'
                        ? 'bg-[#6EE7B7]/15 border-[#6EE7B7]/45 text-[#6EE7B7]'
                        : 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)] text-[var(--tone-warning)]';
                  return (
                    <article key={item.markerId} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-sm text-[var(--text-primary)]">{p.code}</span>
                          <span className="text-[var(--text-muted)]"> · {p.deity} ({item.label})</span>
                        </div>
                        <span className={`px-2 py-0.5 border font-semibold text-[11px] ${toneClass}`}>
                          {p.quality}
                        </span>
                      </div>
                      <p className="text-[var(--text-primary)] leading-relaxed">{p.effect}</p>
                      <p className="text-[var(--text-muted)] leading-relaxed">
                        <strong className="text-[var(--text-primary)]">Non-structural tip:</strong> {p.nonStructuralTip}
                      </p>
                      <div className="text-[10px] font-mono text-[var(--text-muted)]">{p.citation}</div>
                    </article>
                  );
                })}
              </div>

              <details className="pt-2 border-t border-[var(--border-faint)] text-xs">
                <summary className="cursor-pointer font-medium text-[var(--accent-primary)] hover:underline">
                  View complete 32-Pada reference table (N1–N8, E1–E8, S1–S8, W1–W8)
                </summary>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3">
                  {(['N', 'E', 'S', 'W'] as const).map((wall) => (
                    <div key={wall} className="border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                      <div className="font-mono font-semibold text-[var(--text-primary)] border-b border-[var(--border-faint)] pb-1">
                        {wall === 'N' ? 'North (W→E)' : wall === 'E' ? 'East (N→S)' : wall === 'S' ? 'South (E→W)' : 'West (S→N)'}
                      </div>
                      {VASTU_ENTRANCE_PADAS_32[wall].map((p) => {
                        const isActive = evaluation.entrancePadas.some((e) => e.pada.code === p.code);
                        return (
                          <div
                            key={p.code}
                            className={`flex items-center justify-between gap-2 px-1.5 py-0.5 text-[11px] ${
                              isActive ? 'bg-[var(--accent-wash)] border border-[var(--accent-border)] font-semibold' : ''
                            }`}
                          >
                            <span className="font-mono text-[var(--text-primary)]">
                              {p.code} <span className="font-sans font-normal text-[var(--text-muted)]">{p.deity}</span>
                            </span>
                            <span
                              className={
                                p.quality === 'Auspicious'
                                  ? 'text-[#16A34A] font-medium'
                                  : p.quality === 'Mixed'
                                    ? 'text-[#6EE7B7]'
                                    : 'text-[var(--tone-warning)]'
                              }
                            >
                              {p.quality}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </details>
            </section>
          )}

          {/* 16-Zone Sub-Sector Balance Strip */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                16-Zone Sub-Sector Balance (NNE–NNW)
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                Distinguishes Disposal (SSW), Detox (WNW), Churning (ESE), Health (NNE) &amp; Savings (WSW)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {evaluation.zone16Balance.map((z) => (
                <div
                  key={z.zone}
                  className={`border p-2.5 space-y-0.5 text-[11px] ${
                    z.status === 'Attention Needed'
                      ? 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)]'
                      : z.status === 'Balanced'
                        ? 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-[var(--text-primary)]">{z.zone}</span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">{z.markerCount}</span>
                  </div>
                  <div className="font-medium text-[var(--text-primary)] leading-tight truncate" title={z.attribute}>
                    {z.attribute}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] truncate" title={z.labels.join(', ')}>
                    {z.labels.length > 0 ? z.labels.join(', ') : '—'}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Mapped Directional Zones Evaluation Table */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Calibrated Directional Zone Table
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                Exact bearing relative to calibrated True North ({Math.round(northAngleDeg)}°)
              </span>
            </div>
            {evaluation.markerEvaluations.length === 0 ? (
              <div className="p-6 text-xs text-[var(--text-muted)] text-center">
                No room markers placed yet. Select a room tool above and click anywhere on the floor
                plan to map its exact Vastu sector.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">Room / Feature</th>
                      <th className="py-2.5 px-3">Sector (8 / 16)</th>
                      <th className="py-2.5 px-3 text-right">Bearing</th>
                      <th className="py-2.5 px-3">Verdict</th>
                      <th className="py-2.5 px-3">Classical Assessment</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {evaluation.markerEvaluations.map((ev) => (
                      <tr
                        key={ev.id}
                        className={`hover:bg-[var(--bg-elevated)] ${
                          selectedMarkerId === ev.id ? 'bg-[var(--accent-wash)]/60' : ''
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-[var(--text-primary)]">{ev.label}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">{ev.typeLabel}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap text-[var(--text-primary)]">
                          {ev.zone8} · {ev.zone16}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {ev.bearingDeg !== null ? `${ev.bearingDeg.toFixed(1)}°` : 'Center'}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-semibold whitespace-nowrap ${verdictColorClass(
                            ev.verdict,
                          )}`}
                        >
                          {ev.verdict}
                        </td>
                        <td className="py-2.5 px-3 text-[var(--text-muted)] max-w-md">
                          <div>{ev.rationale}</div>
                          {ev.safetyOverrideNote && (
                            <div className="text-[var(--tone-danger)] font-medium mt-1">
                              {ev.safetyOverrideNote}
                            </div>
                          )}
                          <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                            {ev.citation}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedMarkerId(ev.id)}
                            className="text-[var(--accent-primary)] hover:underline font-medium"
                          >
                            Focus
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveMarker(ev.id)}
                            className="text-[var(--tone-danger)] hover:underline"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Optional Natal Chart Tattva Context */}
          {evaluation.personalChartHarmony && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-1.5">
              <div className="text-xs font-mono text-[var(--text-muted)]">
                Active Natal Chart Context · Lagna {evaluation.personalChartHarmony.lagnaSign} ·
                Moon {evaluation.personalChartHarmony.moonSign} ·{' '}
                {evaluation.personalChartHarmony.primaryElement}
              </div>
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Personal Directional Affinity:{' '}
                {evaluation.personalChartHarmony.favorableFacingZones}
              </h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                {evaluation.personalChartHarmony.note}
              </p>
            </section>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: 45 DEVTAS MANDALA, MARMA, SHAPES, AYADI & BHOOMI PARIKSHA */}
      {/* ===================================================================== */}
      {subTab === 'mandala' && (
        <div key="vastu-mandala" className="serene-enter">
          <VastuMandalaSiteTab
            plotDimensions={plotDimensions}
            center={center}
            evaluations={evaluation.markerEvaluations}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2b: ASTRO-VASTU (NAVAGRAHA, SAV TRIADS, DASHA & SOLAR CYCLE)  */}
      {/* ===================================================================== */}
      {subTab === 'astro' && (
        astroVastu && calcResult ? (
          <div key="vastu-astro" className="serene-enter">
            <VastuAstroTab
              report={astroVastu}
              diagnostics={astroVastuDiagnostics}
              extended={astroVastuExtended}
              lagnaSign={calcResult.ascendant.signName}
              moonSign={calcResult.planets.find((p) => p.id === 'Moon')?.signName ?? '—'}
              onHighlightZoneOnPlan={(zone) => {
                setOverrideHighlightZone(zone);
                setShowDashaZone(true);
                setSubTab('floorplan');
              }}
            />
          </div>
        ) : (
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-xs text-[var(--text-muted)]">
            Load or calculate a natal chart profile to unlock the Navagraha directional matrix, Ashtakavarga SAV directional triads, and active Dasha zone highlights.
          </section>
        )
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: ORIENTATION MATRIX & PANCHA-TATTVA COLOR / LIGHTING GUIDE  */}
      {/* ===================================================================== */}
      {subTab === 'orientation' && (
        <div key="vastu-orientation" className="space-y-6 serene-enter">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Daily Activity Orientation Matrix
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Simple zero-cost body and furniture facing habits. Always keep ventilation, exits, and ergonomics primary.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-4">Activity</th>
                    <th className="py-2.5 px-3">Best Direction</th>
                    <th className="py-2.5 px-3">Workable</th>
                    <th className="py-2.5 px-3">Avoid If Practical</th>
                    <th className="py-2.5 px-4">Practical Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {ORIENTATION_GUIDANCE.map((row) => (
                    <tr key={row.activity} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2.5 px-4 font-semibold text-[var(--text-primary)]">{row.activity}</td>
                      <td className="py-2.5 px-3 font-medium text-[#16A34A] whitespace-nowrap">{row.best}</td>
                      <td className="py-2.5 px-3 text-[#6EE7B7] whitespace-nowrap">{row.secondary}</td>
                      <td className="py-2.5 px-3 text-[var(--tone-warning)] whitespace-nowrap">{row.avoid}</td>
                      <td className="py-2.5 px-4 text-[var(--text-muted)]">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Pancha-Tattva Color, Lighting (Kelvin) &amp; Material Guide
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Practical non-structural paint, lighting temperature, and natural material harmonies—zero expensive pyramids or commercial gadgets.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {ZONE_COLOR_LIGHTING_GUIDE.map((z) => (
                <article key={z.zone} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="font-semibold text-sm text-[var(--text-primary)]">{z.label}</h4>
                    <span className="font-mono text-[10px] text-[var(--accent-primary)]">{z.element}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {z.colors.map((c) => (
                      <span key={c} className="px-2 py-0.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-primary)]">
                        {c}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    <strong className="text-[var(--text-primary)]">Lighting:</strong> {z.kelvin}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    <strong className="text-[var(--text-primary)]">Materials:</strong> {z.materials}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 4: EFFORT- & COST-RANKED REMEDIES (NON-STRUCTURAL FIRST)      */}
      {/* ===================================================================== */}
      {subTab === 'remedies' && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-faint)] pb-4">
            <div className="max-w-3xl">
              <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Effort- &amp; Cost-Ranked Vastu Remedies (Strictly Non-Structural First)
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                Ordered deterministically from <strong>Tier 0 (Mandatory Life Safety)</strong> →{' '}
                <strong>Tier 1 (Free Daily Habits)</strong> →{' '}
                <strong>Tier 2 (Low-Cost Elemental/Lighting)</strong> →{' '}
                <strong>Tier 3 (Portable Furniture Shift)</strong> →{' '}
                <strong>Tier 4 (Structural Reference Only for New Builds)</strong>. No demolition
                pressure and no fear-based commercial gadgets.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('floorplan')}
              className="px-3 py-1.5 text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              Back to Floor Plan
            </button>
          </div>

          {evaluation.remedies.length === 0 ? (
            <div className="p-6 bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] text-xs text-[var(--tone-positive)]">
              All mapped zones are classically well-aligned with zero life-safety flags. Maintain
              cleanliness, natural cross-ventilation, and uncluttered pathways.
            </div>
          ) : (
            <div className="space-y-3">
              {evaluation.remedies.map((rem) => {
                const isSafety = rem.tier === 0;
                const isStructural = rem.isStructural;
                return (
                  <article
                    key={rem.id}
                    className={`p-4 border space-y-2 ${
                      isSafety
                        ? 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)]'
                        : isStructural
                          ? 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-[11px] font-mono">
                        <span
                          className={`font-semibold ${
                            isSafety
                              ? 'text-[var(--tone-danger)]'
                              : isStructural
                                ? 'text-[var(--tone-warning)]'
                                : 'text-[var(--tone-positive)]'
                          }`}
                        >
                          {rem.tierLabel}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {' '}
                          · {rem.effortLevel} · {rem.costTier} ·{' '}
                          {isStructural ? 'Structural Ref Only' : 'Non-Structural'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {rem.relatedZone}
                      </span>
                    </div>

                    <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {rem.title}
                    </h4>

                    <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                      {rem.action}
                    </p>

                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">{rem.rationale}</p>

                    <div className="pt-2 border-t border-[var(--border-faint)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span
                        className={
                          isSafety || isStructural
                            ? 'font-semibold text-[var(--tone-danger)]'
                            : 'text-[var(--tone-positive)] font-medium'
                        }
                      >
                        Safety Guardrail: {rem.safetyGuardrail}
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">{rem.citation}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Classical Citations Footer */}
          <div className="pt-3 border-t border-[var(--border-faint)] text-[11px] text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-primary)]">References: </span>
            {evaluation.citations.join(' · ')}
          </div>
        </section>
      )}
    </div>
  );
};
