import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleSlash,
  Info,
  Sparkles,
  User,
} from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  DashaPeriod,
  DashaSystemId,
  JournalEntryPlaintext,
  KalachakraGatiType,
  LearnedDomainWeightsRow,
  MultiDashaBundle,
  MultiDashaSystemResult,
  PlattCalibrationModel,
} from '../shared/types';
import { localTodayIso } from '../utils/dateTime';
import { useExperienceMode } from '../utils/experienceMode';
import {
  computeSubPratyantardashas,
  computeSubSukshmadashas,
  findActiveSubPeriodOnDate,
  formatDashaDuration,
} from '../engine/dashaPredictions';
import { resolveKalachakraSequence } from '../engine/multiDasha';
import { classifyKalachakraGati } from '../engine/kalachakraAnalysis';
import { normalizeDegrees, SIGNS } from '../engine/parashari';
import {
  DashaPredictionPanel,
  type DashaDeepDiveTab,
  type SelectedDashaTarget,
} from './DashaPredictionPanel';

interface DashaTimelineProps {
  multiDasha: MultiDashaBundle;
  calcResult?: CalculationResult;
  activeChart?: ChartProfilePlaintext;
  config?: CalculationConfig;
  initialTab?: DashaDeepDiveTab;
  /** Controlled active deep-dive tab (route-backed). */
  activeTab?: DashaDeepDiveTab;
  onTabChange?: (tab: DashaDeepDiveTab) => void;
  asOfDateIso?: string;
  asOfTimeStr?: string;
  observerTimezone?: string;
  calibrationModel?: PlattCalibrationModel | null;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  journalEntries?: JournalEntryPlaintext[];
  onOpenJaimini?: () => void;
  onCreateJournalEntry?: (
    draft: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void> | void;
}

type ApplicabilityFilter = 'all' | 'applicable' | 'conditional';

function findActivePeriodOnDate(
  system: MultiDashaSystemResult,
  dateIso: string,
): {
  maha: DashaPeriod | null;
  antar: DashaPeriod | null;
  pratyantar: DashaPeriod | null;
  sukshma: DashaPeriod | null;
} {
  const maha = findActiveSubPeriodOnDate(system.mahadashas, dateIso);
  const antar = maha?.children ? findActiveSubPeriodOnDate(maha.children, dateIso) : null;
  let pratyantar: DashaPeriod | null = null;
  let sukshma: DashaPeriod | null = null;
  if (maha && antar) {
    const pds = computeSubPratyantardashas(system, maha, antar);
    pratyantar = findActiveSubPeriodOnDate(pds, dateIso);
    if (pratyantar) {
      const sds = computeSubSukshmadashas(system, maha, antar, pratyantar);
      sukshma = findActiveSubPeriodOnDate(sds, dateIso);
    }
  }
  return { maha, antar, pratyantar, sukshma };
}

function getGatiBadgeClasses(type: KalachakraGatiType): string {
  if (type === 'Simhavalokana') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  if (type === 'Markati') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)]';
}

function getGatiShortLabel(type: KalachakraGatiType): string {
  if (type === 'Simhavalokana') return 'Simha';
  if (type === 'Markati') return 'Markati';
  if (type === 'Manduka') return 'Manduka';
  return '';
}

const SIGN_NAME_TO_INDEX = new Map<string, number>(
  SIGNS.map((s, idx) => [s.english.toLowerCase(), idx]),
);

function resolvePeriodGati(
  periods: DashaPeriod[],
  idx: number,
  isSavya: boolean,
): KalachakraGatiType | null {
  if (idx <= 0) return null;
  const prevIdx = SIGN_NAME_TO_INDEX.get(periods[idx - 1].lord.toLowerCase());
  const currIdx = SIGN_NAME_TO_INDEX.get(periods[idx].lord.toLowerCase());
  if (prevIdx === undefined || currIdx === undefined) return null;
  let prevDelta: number | null = isSavya ? 1 : -1;
  if (idx >= 2) {
    const ppIdx = SIGN_NAME_TO_INDEX.get(periods[idx - 2].lord.toLowerCase());
    if (ppIdx !== undefined) {
      const pDiff = (prevIdx - ppIdx + 12) % 12;
      prevDelta = pDiff === 1 ? 1 : pDiff === 11 ? -1 : null;
    }
  }
  const gati = classifyKalachakraGati(prevIdx, currIdx, prevDelta);
  return gati === 'Regular' ? null : gati;
}

function getGridColsClass(system: MultiDashaSystemResult): string {
  const count = system.mahadashas.length;
  if (system.category === 'Rashi (Jaimini)') {
    return 'lg:grid-cols-4 xl:grid-cols-6';
  }
  if (count === 7) {
    return 'lg:grid-cols-4 xl:grid-cols-7';
  }
  if (count === 8 || count === 16 || count === 24) {
    return 'lg:grid-cols-4 xl:grid-cols-8';
  }
  return 'lg:grid-cols-5 xl:grid-cols-9';
}

export const DashaTimeline: React.FC<DashaTimelineProps> = ({
  multiDasha,
  calcResult,
  activeChart,
  config,
  initialTab,
  activeTab: controlledActiveTab,
  onTabChange,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  calibrationModel,
  learnedDomainWeights,
  journalEntries = [],
  onOpenJaimini,
  onCreateJournalEntry,
}) => {
  const { isPro } = useExperienceMode();
  const todayIso = useMemo(
    () => asOfDateIso ?? localTodayIso(observerTimezone),
    [asOfDateIso, observerTimezone],
  );
  const [selectedSystem, setSelectedSystem] = useState<DashaSystemId>('vimshottari');
  const [filterMode, setFilterMode] = useState<ApplicabilityFilter>('all');
  const [inspectDate, setInspectDate] = useState<string>(todayIso);
  const [selectedMahaIdx, setSelectedMahaIdx] = useState<number | null>(null);
  const [expandedAntarKey, setExpandedAntarKey] = useState<string | null>(null);
  const [expandedPratyantarKey, setExpandedPratyantarKey] = useState<string | null>(null);
  const [manualTarget, setManualTarget] = useState<SelectedDashaTarget | null>(null);
  const [localActiveTab, setLocalActiveTab] = useState<DashaDeepDiveTab>(
    controlledActiveTab ?? initialTab ?? 'overview',
  );
  const activeTab = controlledActiveTab ?? localActiveTab;
  const setActiveTab = (next: DashaDeepDiveTab) => {
    if (onTabChange) onTabChange(next);
    else setLocalActiveTab(next);
  };
  const [showApplicabilityDrawer, setShowApplicabilityDrawer] = useState(false);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setInspectDate(todayIso);
  }, [todayIso]);

  useEffect(() => {
    if (controlledActiveTab === undefined && initialTab) {
      setLocalActiveTab(initialTab);
    }
  }, [initialTab, controlledActiveTab]);

  const allSystems = multiDasha.allSystems;
  const dropdownSystems = useMemo(
    () => allSystems.filter((sys) => sys.category !== 'Rashi (Jaimini)'),
    [allSystems],
  );

  const summaryStats = useMemo(() => {
    const applicable = allSystems.filter((s) => s.isApplicable);
    const conditionalTriggered = allSystems.filter(
      (s) => s.applicabilityStatus === 'Applicable',
    );
    const notApplicable = allSystems.filter((s) => !s.isApplicable);
    const universal = allSystems.filter((s) => s.applicabilityStatus === 'Universal');
    return {
      total: allSystems.length,
      applicableCount: applicable.length,
      universalCount: universal.length,
      conditionalTriggered,
      notApplicableCount: notApplicable.length,
    };
  }, [allSystems]);

  const filteredSystems = useMemo(() => {
    if (filterMode === 'applicable') {
      return allSystems.filter((s) => s.isApplicable);
    }
    if (filterMode === 'conditional') {
      return allSystems.filter((s) => s.category === 'Nakshatra (Conditional)');
    }
    return allSystems;
  }, [allSystems, filterMode]);

  const currentSystem = useMemo(
    () => allSystems.find((s) => s.id === selectedSystem) ?? allSystems[0],
    [allSystems, selectedSystem],
  );

  const kalachakraMeta = useMemo(() => {
    if (currentSystem.id !== 'kalachakra' || !calcResult) return null;
    const moon = calcResult.planets.find((p) => p.id === 'Moon');
    if (!moon) return null;
    const seq = resolveKalachakraSequence(moon.longitude);
    const moonD9SignIndex = Math.floor(normalizeDegrees(moon.longitude) / (30 / 9)) % 12;
    return {
      isSavya: seq.isSavya,
      blockLabel: `${seq.isSavya ? 'Savya' : 'Apasavya'} Block ${seq.isBlockB ? 'B' : 'A'}`,
      directionLabel: seq.isSavya ? 'Savya (Clockwise)' : 'Apasavya (Reverse)',
      paramayus: seq.paramayus,
      dehaSignName: SIGNS[seq.dehaSignIndex].english,
      jeevaSignName: SIGNS[seq.jeevaSignIndex].english,
      moonD9SignName: SIGNS[moonD9SignIndex].english,
    };
  }, [currentSystem.id, calcResult]);

  const syncedSnapshots = useMemo(() => {
    return filteredSystems.map((sys) => {
      const hit = findActivePeriodOnDate(sys, inspectDate);
      return {
        system: sys,
        maha: hit.maha,
        antar: hit.antar,
        pratyantar: hit.pratyantar,
        sukshma: hit.sukshma,
      };
    });
  }, [filteredSystems, inspectDate]);

  const resolvedMahaIdx = useMemo(() => {
    if (selectedMahaIdx !== null && currentSystem.mahadashas[selectedMahaIdx]) {
      return selectedMahaIdx;
    }
    const matchIdx = currentSystem.mahadashas.findIndex(
      (m) => inspectDate >= m.startDateIso && inspectDate < m.endDateIso,
    );
    return matchIdx >= 0 ? matchIdx : 0;
  }, [selectedMahaIdx, currentSystem, inspectDate]);

  const activeMaha: DashaPeriod | undefined =
    currentSystem.mahadashas[resolvedMahaIdx] ?? currentSystem.mahadashas[0];

  const defaultTarget = useMemo<SelectedDashaTarget | null>(() => {
    const hit = findActivePeriodOnDate(currentSystem, inspectDate);
    const maha = hit.maha ?? activeMaha ?? currentSystem.mahadashas[0];
    if (!maha) return null;
    const antar = hit.antar ?? maha.children?.[0] ?? null;
    const pratyantar = hit.pratyantar ?? null;

    if (pratyantar && antar) {
      return {
        dashaSystemId: currentSystem.id,
        level: 'pratyantar',
        mdLord: maha.lord,
        mdSubLabel: maha.subLabel,
        adLord: antar.lord,
        adSubLabel: antar.subLabel,
        pdLord: pratyantar.lord,
        pdSubLabel: pratyantar.subLabel,
        startDateIso: pratyantar.startDateIso,
        endDateIso: pratyantar.endDateIso,
      };
    }
    if (antar) {
      return {
        dashaSystemId: currentSystem.id,
        level: 'antar',
        mdLord: maha.lord,
        mdSubLabel: maha.subLabel,
        adLord: antar.lord,
        adSubLabel: antar.subLabel,
        startDateIso: antar.startDateIso,
        endDateIso: antar.endDateIso,
      };
    }
    return {
      dashaSystemId: currentSystem.id,
      level: 'maha',
      mdLord: maha.lord,
      mdSubLabel: maha.subLabel,
      startDateIso: maha.startDateIso,
      endDateIso: maha.endDateIso,
    };
  }, [currentSystem, inspectDate, activeMaha]);

  const activePredictionTarget: SelectedDashaTarget | null =
    manualTarget && manualTarget.dashaSystemId === currentSystem.id
      ? manualTarget
      : defaultTarget;

  const flatAntars = useMemo(() => {
    const list: Array<{ maha: DashaPeriod; mahaIdx: number; antar: DashaPeriod }> = [];
    currentSystem.mahadashas.forEach((maha, mahaIdx) => {
      for (const antar of maha.children ?? []) {
        list.push({ maha, mahaIdx, antar });
      }
    });
    return list;
  }, [currentSystem]);

  const currentAntarIndex = useMemo(() => {
    if (!activePredictionTarget) return -1;
    return flatAntars.findIndex(
      (item) =>
        item.maha.lord === activePredictionTarget.mdLord &&
        ((activePredictionTarget.adLord &&
          item.antar.lord === activePredictionTarget.adLord &&
          activePredictionTarget.startDateIso >= item.antar.startDateIso &&
          activePredictionTarget.startDateIso < item.antar.endDateIso) ||
          (!activePredictionTarget.adLord &&
            activePredictionTarget.startDateIso === item.maha.startDateIso)),
    );
  }, [flatAntars, activePredictionTarget]);

  const handleStepAntar = (delta: -1 | 1) => {
    if (flatAntars.length === 0) return;
    const baseIdx = currentAntarIndex >= 0 ? currentAntarIndex : 0;
    const nextIdx = baseIdx + delta;
    if (nextIdx < 0 || nextIdx >= flatAntars.length) return;
    const next = flatAntars[nextIdx];
    setSelectedMahaIdx(next.mahaIdx);
    setExpandedAntarKey(null);
    setExpandedPratyantarKey(null);
    setManualTarget({
      dashaSystemId: currentSystem.id,
      level: 'antar',
      mdLord: next.maha.lord,
      mdSubLabel: next.maha.subLabel,
      adLord: next.antar.lord,
      adSubLabel: next.antar.subLabel,
      startDateIso: next.antar.startDateIso,
      endDateIso: next.antar.endDateIso,
    });
  };

  const resolveSubPeriodsForDate = useMemo(() => {
    return (dateIso: string) => {
      const hit = findActivePeriodOnDate(currentSystem, dateIso);
      const ad = hit.antar
        ? {
            lord: hit.antar.lord,
            subLabel: hit.antar.subLabel,
            startDateIso: hit.antar.startDateIso,
            endDateIso: hit.antar.endDateIso,
          }
        : null;
      const pd = hit.pratyantar
        ? {
            lord: hit.pratyantar.lord,
            subLabel: hit.pratyantar.subLabel,
            startDateIso: hit.pratyantar.startDateIso,
            endDateIso: hit.pratyantar.endDateIso,
          }
        : null;
      const sd = hit.sukshma
        ? {
            lord: hit.sukshma.lord,
            subLabel: hit.sukshma.subLabel,
            startDateIso: hit.sukshma.startDateIso,
            endDateIso: hit.sukshma.endDateIso,
          }
        : null;
      return { ad, pd, sd };
    };
  }, [currentSystem]);

  function scrollToTop() {
    const el = topAnchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - 88), behavior: 'smooth' });
  }

  function handleSelectSystem(id: DashaSystemId, switchToOverview = false) {
    setSelectedSystem(id);
    setSelectedMahaIdx(null);
    setExpandedAntarKey(null);
    setExpandedPratyantarKey(null);
    setManualTarget(null);
    if (switchToOverview) {
      setActiveTab('overview');
      scrollToTop();
    }
  }

  function handlePredictMaha(maha: DashaPeriod, idx: number, switchToOverview = false) {
    setSelectedMahaIdx(idx);
    setExpandedAntarKey(null);
    setExpandedPratyantarKey(null);
    setManualTarget({
      dashaSystemId: currentSystem.id,
      level: 'maha',
      mdLord: maha.lord,
      mdSubLabel: maha.subLabel,
      startDateIso: maha.startDateIso,
      endDateIso: maha.endDateIso,
    });
    if (switchToOverview) {
      setActiveTab('overview');
      scrollToTop();
    }
  }

  function handlePredictAntar(maha: DashaPeriod, antar: DashaPeriod) {
    setManualTarget({
      dashaSystemId: currentSystem.id,
      level: 'antar',
      mdLord: maha.lord,
      mdSubLabel: maha.subLabel,
      adLord: antar.lord,
      adSubLabel: antar.subLabel,
      startDateIso: antar.startDateIso,
      endDateIso: antar.endDateIso,
    });
    setActiveTab('overview');
    scrollToTop();
  }

  function handlePredictPratyantar(maha: DashaPeriod, antar: DashaPeriod, prat: DashaPeriod) {
    setManualTarget({
      dashaSystemId: currentSystem.id,
      level: 'pratyantar',
      mdLord: maha.lord,
      mdSubLabel: maha.subLabel,
      adLord: antar.lord,
      adSubLabel: antar.subLabel,
      pdLord: prat.lord,
      pdSubLabel: prat.subLabel,
      startDateIso: prat.startDateIso,
      endDateIso: prat.endDateIso,
    });
    setActiveTab('overview');
    scrollToTop();
  }

  function handlePredictSukshma(
    maha: DashaPeriod,
    antar: DashaPeriod,
    prat: DashaPeriod,
    sukshma: DashaPeriod,
  ) {
    setManualTarget({
      dashaSystemId: currentSystem.id,
      level: 'sukshma',
      mdLord: maha.lord,
      mdSubLabel: maha.subLabel,
      adLord: antar.lord,
      adSubLabel: antar.subLabel,
      pdLord: prat.lord,
      pdSubLabel: prat.subLabel,
      sdLord: sukshma.lord,
      sdSubLabel: sukshma.subLabel,
      startDateIso: sukshma.startDateIso,
      endDateIso: sukshma.endDateIso,
    });
    setActiveTab('overview');
    scrollToTop();
  }

  const isTargetMatch = (
    level: 'maha' | 'antar' | 'pratyantar' | 'sukshma',
    startIso: string,
    endIso: string,
    lord: string,
  ): boolean => {
    if (!activePredictionTarget || activePredictionTarget.dashaSystemId !== currentSystem.id) {
      return false;
    }
    if (activePredictionTarget.level !== level) return false;
    if (
      activePredictionTarget.startDateIso !== startIso ||
      activePredictionTarget.endDateIso !== endIso
    ) {
      return false;
    }
    if (level === 'maha') return activePredictionTarget.mdLord === lord;
    if (level === 'antar') return activePredictionTarget.adLord === lord;
    if (level === 'pratyantar') return activePredictionTarget.pdLord === lord;
    return activePredictionTarget.sdLord === lord;
  };

  // =========================================================================
  // TAB 5 SLOT: SELECTED SYSTEM PERIOD SELECTOR (MD->AD->PD->SD) + ALL 13 SYSTEMS
  // =========================================================================
  const timelineSystemsContent = (
    <div className="space-y-6">
      {/* 5A. Selected System Mahadasha -> Antardasha -> Pratyantardasha -> Sukshma Dasha */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 pb-4 border-b border-[var(--border-faint)]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                {currentSystem.name}{' '}
                <span className="font-mono text-sm text-[var(--text-muted)]">
                  ({currentSystem.cycleYears}y)
                </span>
              </h3>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium border ${
                  currentSystem.applicabilityStatus === 'Applicable'
                    ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                    : currentSystem.applicabilityStatus === 'Universal'
                      ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                      : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                }`}
              >
                {currentSystem.applicabilityStatus}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{currentSystem.applicabilityNote}</p>
          </div>
          <div className="text-xs font-mono text-[var(--text-muted)] whitespace-nowrap">
            Click any MD, AD, PD, or SD to load its full reading
          </div>
        </div>

        {/* Kalachakra Metadata Strip */}
        {kalachakraMeta && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--accent-primary)]">
                {kalachakraMeta.blockLabel}
              </span>
              <span className="text-[var(--text-muted)]">· {kalachakraMeta.directionLabel}</span>
              <span className="px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px] bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)] font-semibold">
                Paramayus {kalachakraMeta.paramayus}y
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]">
                Deha: {kalachakraMeta.dehaSignName}
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]">
                Jeeva: {kalachakraMeta.jeevaSignName}
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface)] text-[var(--text-body)] border border-[var(--border-subtle)]">
                Moon D-9: {kalachakraMeta.moonD9SignName}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="text-[var(--text-muted)] uppercase tracking-wider mr-0.5">Gati:</span>
              <span className={`px-1.5 py-0.5 rounded border ${getGatiBadgeClasses('Simhavalokana')}`}>
                Simha
              </span>
              <span className={`px-1.5 py-0.5 rounded border ${getGatiBadgeClasses('Markati')}`}>
                Markati
              </span>
              <span className={`px-1.5 py-0.5 rounded border ${getGatiBadgeClasses('Manduka')}`}>
                Manduka
              </span>
            </div>
          </div>
        )}

        {/* Mahadasha Selector Grid */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            1. Select Mahadasha ({currentSystem.mahadashas.length} periods)
          </div>
          <div className={`grid grid-cols-2 sm:grid-cols-3 ${getGridColsClass(currentSystem)} gap-2`}>
            {currentSystem.mahadashas.map((md, idx) => {
              const isSelected = idx === resolvedMahaIdx;
              const isDateHit = inspectDate >= md.startDateIso && inspectDate < md.endDateIso;
              const isCycle2 = Boolean(md.subLabel?.includes('Cycle 2'));
              const isKcDeha = kalachakraMeta?.dehaSignName === md.lord;
              const isKcJeeva = kalachakraMeta?.jeevaSignName === md.lord;
              const isKcD9 = kalachakraMeta?.moonD9SignName === md.lord;
              const kcGati = kalachakraMeta
                ? resolvePeriodGati(currentSystem.mahadashas, idx, kalachakraMeta.isSavya)
                : null;
              return (
                <button
                  key={`${md.lord}-${md.startDateIso}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedMahaIdx(idx);
                    setExpandedAntarKey(null);
                    setExpandedPratyantarKey(null);
                  }}
                  className={`p-2.5 text-left border transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-body)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {md.lord}
                    </span>
                    {isDateHit && (
                      <span
                        className="w-2 h-2 rounded-full bg-[var(--accent-primary)] shrink-0 now-beam-pulse"
                        title="Active on inspect date"
                      />
                    )}
                  </div>
                  {md.subLabel && (
                    <div className="text-[10px] text-[var(--text-muted)] truncate">
                      {md.subLabel.replace(' · Cycle 2', '')}
                    </div>
                  )}
                  {(isKcDeha || isKcJeeva || isKcD9 || kcGati || isCycle2) && (
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      {isKcDeha && (
                        <span className="px-1 py-0 rounded text-[9px] font-mono bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]">
                          Deha
                        </span>
                      )}
                      {isKcJeeva && (
                        <span className="px-1 py-0 rounded text-[9px] font-mono bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]">
                          Jeeva
                        </span>
                      )}
                      {isKcD9 && (
                        <span
                          title="Matches Moon D-9 Navamsha"
                          className="px-1 py-0 rounded text-[9px] font-mono bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                        >
                          D-9
                        </span>
                      )}
                      {kcGati && (
                        <span
                          title={`${kcGati} Gati transition`}
                          className={`px-1 py-0 rounded text-[9px] font-mono border ${getGatiBadgeClasses(kcGati)}`}
                        >
                          {getGatiShortLabel(kcGati)}
                        </span>
                      )}
                      {isCycle2 && (
                        <span className="px-1 py-0 rounded text-[9px] font-mono bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                          C2
                        </span>
                      )}
                    </div>
                  )}
                  <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] mt-1">
                    {md.startDateIso.slice(0, 4)}–{md.endDateIso.slice(0, 4)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Antardasha -> Pratyantardasha -> Sukshma Dasha Drill-Down Table */}
        {activeMaha && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                2. {activeMaha.lord} Mahadasha Sub-Periods ({activeMaha.startDateIso} →{' '}
                {activeMaha.endDateIso})
              </div>
              {activeChart && config && (
                <button
                  type="button"
                  onClick={() => handlePredictMaha(activeMaha, resolvedMahaIdx, true)}
                  className="px-2.5 py-1 text-[11px] font-medium border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)]"
                >
                  Predict {activeMaha.lord} MD
                </button>
              )}
            </div>

            <div className="overflow-x-auto border border-[var(--border-subtle)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-3">Antardasha (L2)</th>
                    <th className="py-2.5 px-3">Date Span</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3 text-right">Drill-Down / Predict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {(activeMaha.children ?? []).map((ad, adIdx, adArr) => {
                    const antarKey = `${activeMaha.lord}-${ad.lord}-${ad.startDateIso}-${adIdx}`;
                    const isExpanded = expandedAntarKey === antarKey;
                    const isDateHit = inspectDate >= ad.startDateIso && inspectDate < ad.endDateIso;
                    const isPredictingAd = isTargetMatch('antar', ad.startDateIso, ad.endDateIso, ad.lord);
                    const isAdDeha = kalachakraMeta?.dehaSignName === ad.lord;
                    const isAdJeeva = kalachakraMeta?.jeevaSignName === ad.lord;
                    const adGati = kalachakraMeta
                      ? resolvePeriodGati(adArr, adIdx, kalachakraMeta.isSavya)
                      : null;
                    const pds = isExpanded
                      ? computeSubPratyantardashas(currentSystem, activeMaha, ad)
                      : [];

                    return (
                      <React.Fragment key={antarKey}>
                        <tr
                          className={
                            isPredictingAd
                              ? 'bg-[var(--accent-wash)]'
                              : isDateHit
                                ? 'bg-[var(--tone-positive-bg)]/50'
                                : 'hover:bg-[var(--bg-elevated)]'
                          }
                        >
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedAntarKey(isExpanded ? null : antarKey);
                                setExpandedPratyantarKey(null);
                              }}
                              className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                              )}
                              <span>
                                {activeMaha.lord} → {ad.lord}
                              </span>
                              {ad.subLabel && (
                                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                  ({ad.subLabel})
                                </span>
                              )}
                              {isAdDeha && (
                                <span className="px-1.5 py-0 rounded text-[9px] font-mono bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]">
                                  Deha
                                </span>
                              )}
                              {isAdJeeva && (
                                <span className="px-1.5 py-0 rounded text-[9px] font-mono bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]">
                                  Jeeva
                                </span>
                              )}
                              {adGati && (
                                <span
                                  title={`${adGati} Gati transition`}
                                  className={`px-1.5 py-0 rounded text-[9px] font-mono border ${getGatiBadgeClasses(adGati)}`}
                                >
                                  {getGatiShortLabel(adGati)}
                                </span>
                              )}
                              {isDateHit && (
                                <span className="ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]">
                                  Active
                                </span>
                              )}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-body)] whitespace-nowrap">
                            {ad.startDateIso} → {ad.endDateIso}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                            {formatDashaDuration(ad.durationDays)}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedAntarKey(isExpanded ? null : antarKey);
                                setExpandedPratyantarKey(null);
                              }}
                              className="px-2 py-1 text-[11px] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              {isExpanded ? 'Hide PD' : 'PD (L3)'}
                            </button>
                            {activeChart && config && (
                              <button
                                type="button"
                                onClick={() => handlePredictAntar(activeMaha, ad)}
                                className="px-2.5 py-1 text-[11px] font-medium border border-[var(--accent-border)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)]"
                              >
                                Predict AD
                              </button>
                            )}
                          </td>
                        </tr>

                        {/* Level 3: Pratyantardasha + Level 4: Sukshma Dasha */}
                        {isExpanded && (
                          <tr>
                            <td colSpan={4} className="bg-[var(--bg-subtle)] p-3">
                              <div className="space-y-2 pl-3 border-l-2 border-[var(--accent-border)]">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                                  Pratyantardasha (L3) under {activeMaha.lord} → {ad.lord}
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {pds.map((pd, pdIdx) => {
                                    const pdKey = `${antarKey}-pd-${pd.lord}-${pdIdx}`;
                                    const isPdExpanded = expandedPratyantarKey === pdKey;
                                    const isPdHit =
                                      inspectDate >= pd.startDateIso && inspectDate < pd.endDateIso;
                                    const sds = isPdExpanded
                                      ? computeSubSukshmadashas(currentSystem, activeMaha, ad, pd)
                                      : [];

                                    return (
                                      <div
                                        key={pdKey}
                                        className={`border p-2.5 space-y-2 ${
                                          isPdHit
                                            ? 'bg-[var(--accent-wash)] border-[var(--accent-border)]'
                                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-semibold text-xs text-[var(--text-primary)]">
                                            {pd.lord}
                                            {pd.subLabel ? ` (${pd.subLabel})` : ''}
                                          </span>
                                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                            {formatDashaDuration(pd.durationDays)}
                                          </span>
                                        </div>
                                        <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                          {pd.startDateIso} → {pd.endDateIso}
                                        </div>
                                        <div className="flex items-center justify-between gap-2 pt-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedPratyantarKey(isPdExpanded ? null : pdKey)
                                            }
                                            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
                                          >
                                            {isPdExpanded ? 'Hide Sukshma' : 'Sukshma (L4)'}
                                          </button>
                                          {activeChart && config && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handlePredictPratyantar(activeMaha, ad, pd)
                                              }
                                              className="px-2 py-0.5 text-[11px] font-medium border border-[var(--accent-border)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)]"
                                            >
                                              Predict PD
                                            </button>
                                          )}
                                        </div>

                                        {/* Level 4: Sukshma Dasha List */}
                                        {isPdExpanded && sds.length > 0 && (
                                          <div className="pt-2 mt-1 border-t border-[var(--border-faint)] space-y-1">
                                            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                                              Sukshma Dasha (L4)
                                            </div>
                                            <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
                                              {sds.map((sd, sdIdx) => {
                                                const isSdHit =
                                                  inspectDate >= sd.startDateIso &&
                                                  inspectDate <= sd.endDateIso;
                                                return (
                                                  <div
                                                    key={`${pdKey}-sd-${sd.lord}-${sdIdx}`}
                                                    className={`flex items-center justify-between gap-2 px-2 py-1 text-[11px] border ${
                                                      isSdHit
                                                        ? 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)]'
                                                        : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                                                    }`}
                                                  >
                                                    <div className="min-w-0">
                                                      <span className="font-medium text-[var(--text-primary)]">
                                                        {sd.lord}
                                                      </span>
                                                      <span className="ml-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                                                        {sd.startDateIso.slice(5)}–{sd.endDateIso.slice(5)} (
                                                        {formatDashaDuration(sd.durationDays)})
                                                      </span>
                                                    </div>
                                                    {activeChart && config && (
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          handlePredictSukshma(activeMaha, ad, pd, sd)
                                                        }
                                                        className="text-[10px] font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap shrink-0"
                                                      >
                                                        Predict
                                                      </button>
                                                    )}
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 5B. All 13 Classical Dasha Systems Synchronized Comparison Table */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              All {summaryStats.total} Classical Dasha Systems — Synchronized Snapshot
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Compare active MD / AD / PD / SD periods across every Parashari &amp; Jaimini system on{' '}
              <span className="font-mono text-[var(--text-primary)]">{inspectDate}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-subtle)] p-1 border border-[var(--border-subtle)]">
            {(
              [
                { id: 'all', label: `All (${summaryStats.total})` },
                { id: 'applicable', label: `Applicable (${summaryStats.applicableCount})` },
                { id: 'conditional', label: 'Conditional (8)' },
              ] as Array<{ id: ApplicabilityFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                  filterMode === opt.id
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-3">Dasha System</th>
                <th className="py-2.5 px-3">Applicability</th>
                <th className="py-2.5 px-3">Classical Rule &amp; Chart Evaluation</th>
                <th className="py-2.5 px-3">Active on {inspectDate}</th>
                <th className="py-2.5 px-3">Mahadasha Span</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {syncedSnapshots.map(({ system, maha, antar, pratyantar, sukshma }) => {
                const isSelected = system.id === selectedSystem;
                const activeChain = maha
                  ? [maha.lord, antar?.lord, pratyantar?.lord].filter(Boolean).join(' / ')
                  : 'Outside cycle';
                return (
                  <tr
                    key={system.id}
                    className={
                      isSelected
                        ? 'bg-[var(--accent-wash)]'
                        : system.isApplicable
                          ? 'hover:bg-[var(--bg-elevated)]'
                          : 'bg-[var(--bg-subtle)]/60 hover:bg-[var(--bg-elevated)]'
                    }
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {system.name}{' '}
                        <span className="font-mono font-normal text-[var(--text-muted)]">
                          ({system.cycleYears}y)
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{system.category}</div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {system.applicabilityStatus === 'Universal' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          Universal
                        </span>
                      )}
                      {system.applicabilityStatus === 'Applicable' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Applicable
                        </span>
                      )}
                      {system.applicabilityStatus === 'Not Applicable' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                          <CircleSlash className="w-3 h-3" aria-hidden="true" />
                          Not Applicable
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 min-w-[240px] max-w-md">
                      <div
                        className={
                          system.isApplicable
                            ? 'text-[var(--text-body)] leading-snug'
                            : 'text-[var(--text-muted)] leading-snug'
                        }
                      >
                        {system.applicabilityNote}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                        Rule: {system.applicabilityCondition}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      <div
                        className={`font-semibold ${
                          system.isApplicable
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {activeChain}
                      </div>
                      {sukshma && (
                        <div className="text-[11px] text-[var(--accent-primary)] mt-0.5">
                          SD: {sukshma.lord} ({formatDashaDuration(sukshma.durationDays)})
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {maha ? `${maha.startDateIso} → ${maha.endDateIso}` : '—'}
                    </td>

                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSelectSystem(system.id, true)}
                        className={`px-2.5 py-1 text-xs font-medium border ${
                          isSelected
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {isSelected ? 'Active' : 'Predict'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );

  return (
    <div ref={topAnchorRef} className="space-y-6">
      {/* =====================================================================
          TIER 1A — COMPACT STICKY CONTROL STRIP (Profile + System + Date + Applicability)
         ===================================================================== */}
      <div className="sticky top-[57px] z-20 bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Profile + System Selector + Inspect Date */}
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {activeChart?.displayName && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--bg-subtle)] border border-[var(--border-faint)] text-xs text-[var(--text-primary)]">
                <User className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span className="font-medium truncate max-w-[160px] sm:max-w-[220px]">
                  {activeChart.displayName}
                </span>
              </div>
            )}

            <label className="inline-flex items-center gap-1.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs">
              <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] hidden sm:inline">
                System
              </span>
              <select
                value={selectedSystem}
                onChange={(e) => handleSelectSystem(e.target.value as DashaSystemId)}
                aria-label="Active Dasha System"
                className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none pr-1"
              >
                {dropdownSystems.map((sys) => (
                  <option key={sys.id} value={sys.id}>
                    {isPro
                      ? `${sys.name} (${sys.cycleYears}y) · ${sys.applicabilityStatus}`
                      : sys.name}
                  </option>
                ))}
                {!dropdownSystems.some((sys) => sys.id === selectedSystem) && (
                  <optgroup label="Active Jaimini Rashi">
                    <option value={currentSystem.id}>
                      {isPro
                        ? `${currentSystem.name} (${currentSystem.cycleYears}y) · ${currentSystem.applicabilityStatus}`
                        : currentSystem.name}
                    </option>
                  </optgroup>
                )}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] hidden sm:inline">
                Inspect
              </span>
              <input
                type="date"
                value={inspectDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setInspectDate(e.target.value);
                    setSelectedMahaIdx(null);
                    setManualTarget(null);
                  }
                }}
                aria-label="Inspect Dasha Date"
                className="bg-transparent font-mono tabular-nums text-xs text-[var(--text-primary)] focus:outline-none"
              />
            </label>

            {inspectDate !== todayIso && (
              <button
                type="button"
                onClick={() => {
                  setInspectDate(todayIso);
                  setSelectedMahaIdx(null);
                  setManualTarget(null);
                }}
                className="px-2.5 py-1.5 text-xs font-medium border border-[var(--border-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)] whitespace-nowrap"
              >
                Today
              </button>
            )}
          </div>

          {/* Right: Compact 13-System Applicability Popover Toggle (Pro mode only) */}
          {isPro && (
          <button
            type="button"
            onClick={() => setShowApplicabilityDrawer((v) => !v)}
            aria-expanded={showApplicabilityDrawer}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            <span className="w-2 h-2 rounded-full bg-[var(--tone-positive)]" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {summaryStats.applicableCount}/{summaryStats.total} Active
            </span>
            <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            {showApplicabilityDrawer ? (
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>
          )}
        </div>

        {/* Collapsible Applicability Info Drawer (Holds Conditional Pills & Research Note) */}
        {isPro && showApplicabilityDrawer && (
          <div className="px-4 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-3 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  Applicable Systems ({summaryStats.applicableCount}/{summaryStats.total})
                </div>
                <p className="text-[var(--text-body)] leading-relaxed">
                  {summaryStats.universalCount} Universal systems plus{' '}
                  {summaryStats.conditionalTriggered.length} chart-specific Conditional Nakshatra
                  system{summaryStats.conditionalTriggered.length === 1 ? '' : 's'} meet BPHS rules
                  for this chart.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                  Triggered Conditional Dashas
                </div>
                {summaryStats.conditionalTriggered.length === 0 ? (
                  <p className="text-[var(--text-muted)]">
                    No conditional Nakshatra Dasha rules triggered; rely on Universal systems.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {summaryStats.conditionalTriggered.map((sys) => (
                      <button
                        key={sys.id}
                        type="button"
                        onClick={() => {
                          handleSelectSystem(sys.id);
                          setShowApplicabilityDrawer(false);
                        }}
                        className={`px-2 py-0.5 text-[11px] font-medium border transition-colors ${
                          selectedSystem === sys.id
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-surface)] text-[var(--tone-positive)] border-[var(--tone-positive-border)] hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {sys.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {summaryStats.notApplicableCount} Not Applicable (Research Access)
                </div>
                <p className="text-[var(--text-muted)] leading-relaxed">
                  Non-applicable systems remain available in the dropdown and in{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('timeline');
                      setShowApplicabilityDrawer(false);
                    }}
                    className="text-[var(--accent-primary)] underline"
                  >
                    Timeline &amp; Systems
                  </button>{' '}
                  for comparative research, clearly flagged per BPHS.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          TIER 1B + TIER 2 (5 TABS) + TIER 3 (TECHNICAL AUDIT)
         ===================================================================== */}
      {activeChart && config && activePredictionTarget ? (
        <DashaPredictionPanel
          activeChart={activeChart}
          config={config}
          calcResult={calcResult}
          target={activePredictionTarget}
          inspectDate={inspectDate}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenJaimini={onOpenJaimini}
          onInspectPeakDate={(dateIso) => {
            setInspectDate(dateIso);
            setSelectedMahaIdx(null);
            setManualTarget(null);
            setActiveTab('overview');
            scrollToTop();
          }}
          onPrevAntar={currentAntarIndex > 0 ? () => handleStepAntar(-1) : undefined}
          onNextAntar={
            currentAntarIndex >= 0 && currentAntarIndex < flatAntars.length - 1
              ? () => handleStepAntar(1)
              : undefined
          }
          resolveSubPeriodsForDate={resolveSubPeriodsForDate}
          timelineSystemsSlot={timelineSystemsContent}
          totalSystemsCount={summaryStats.total}
          asOfDateIso={asOfDateIso}
          asOfTimeStr={asOfTimeStr}
          observerTimezone={observerTimezone}
          calibrationModel={calibrationModel}
          learnedDomainWeights={learnedDomainWeights}
          journalEntries={journalEntries}
          onCreateJournalEntry={onCreateJournalEntry}
        />
      ) : (
        timelineSystemsContent
      )}
    </div>
  );
};
