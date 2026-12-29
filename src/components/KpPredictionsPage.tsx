import { useEffect, useMemo, useState } from 'react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  JournalEntryPlaintext,
  KpAyanamsaVariant,
  KpRulingPlanetsResult,
  TransitOverlayResult,
} from '../shared/types';
import {
  buildKpGeneralPredictionsReport,
  type KpAgeMilestone,
  type KpLifeAspectChapter,
} from '../engine/kpPredictions';
import { localNowTimeStr, localTodayIso } from '../utils/dateTime';
import {
  computeConfigHash,
  computeWeightsHash,
  DEFAULT_PILLAR_WEIGHTS,
  resolveAgeYearsAtDate,
  resolveDomainBaseRatePrior,
} from '../engine/journalStats';
import { getCachedKpLive, setCachedKpLive } from './kp/kpExport';
import { KpSensitiveLensSection } from './kp/KpSensitiveLensSection';
import { KpMilestonesTimeline } from './kp/KpMilestonesTimeline';
import { KpChaptersSection } from './kp/KpChaptersSection';

interface KpPredictionsPageProps {
  activeChart: ChartProfilePlaintext;
  calcResult: CalculationResult;
  config?: CalculationConfig;
  asOfDateIso?: string;
  asOfTimeStr?: string;
  observerTimezone?: string;
  /** Journal outcomes used to anchor uncalibrated saves to domain base rates. */
  journalEntries?: JournalEntryPlaintext[];
  onUpdateConfig: (patch: Partial<CalculationConfig>) => void;
  onCreateJournalEntry: (
    entry: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void>;
}

interface LiveKpCachePayload {
  variantCalc: CalculationResult | null;
  liveTransits: TransitOverlayResult | null;
  liveRp: KpRulingPlanetsResult | null;
}

function journalCategoryForAspect(aspectId: string): string {
  switch (aspectId) {
    case 'career':
    case 'money':
      return 'Career & Finances';
    case 'marriage':
    case 'children':
      return 'Marriage & Family';
    case 'health':
      return 'Health & Vitality';
    case 'education':
      return 'Education & Learning';
    case 'home':
      return 'Home & Property';
    case 'foreign':
      return 'Travel & Relocation';
    case 'short-travel':
      return 'Communication & Contracts';
    case 'litigation':
      return 'Negotiations & Disputes';
    case 'sudden-events':
      return 'Research & Shared Finances';
    case 'losses':
      return 'Rest & Budget Planning';
    default:
      return 'KP Life Guide';
  }
}

export function KpPredictionsPage({
  activeChart,
  calcResult,
  config,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  journalEntries = [],
  onUpdateConfig,
  onCreateJournalEntry,
}: KpPredictionsPageProps) {
  const [savedItems, setSavedItems] = useState<Record<string, boolean>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [kpAyanamsaVariant, setKpAyanamsaVariant] = useState<KpAyanamsaVariant>(
    config?.kpAyanamsaVariant ?? 'kp_old',
  );
  useEffect(() => {
    setKpAyanamsaVariant(config?.kpAyanamsaVariant ?? 'kp_old');
  }, [config?.kpAyanamsaVariant]);
  const [variantCalc, setVariantCalc] = useState<CalculationResult | null>(null);
  const [liveTransits, setLiveTransits] = useState<TransitOverlayResult | null>(null);
  const [liveRp, setLiveRp] = useState<KpRulingPlanetsResult | null>(null);
  const [loadingLive, setLoadingLive] = useState<boolean>(false);
  const [liveSyncWarning, setLiveSyncWarning] = useState<string | null>(null);
  const referenceDate = asOfDateIso ?? localTodayIso(observerTimezone);
  const referenceTime = asOfTimeStr ?? localNowTimeStr(observerTimezone);
  const referenceMinuteKey = referenceTime.slice(0, 5);

  useEffect(() => {
    setSavedItems({});
  }, [activeChart.id]);

  const cfgAyanamsa = config?.ayanamsa ?? 'kp';
  const cfgHouseSystem = config?.houseSystem ?? 'placidus';
  const cfgNodeMode = config?.nodeMode ?? 'true';
  const cfgDashaYearMode = config?.dashaYearMode ?? 'solar_365_2425';
  const cfgGulikaMode = config?.gulikaMode ?? 'separate_start_middle';
  const cfgKpVariant = config?.kpAyanamsaVariant ?? 'kp_old';

  // Fetch optional KP New (NKPA) chart variant + live transits + live Ruling Planets with client-side cache
  useEffect(() => {
    const controller = new AbortController();
    const effectiveConfig: CalculationConfig = {
      ayanamsa: cfgAyanamsa,
      houseSystem: cfgHouseSystem,
      nodeMode: cfgNodeMode,
      dashaYearMode: cfgDashaYearMode,
      gulikaMode: cfgGulikaMode,
      kpAyanamsaVariant: cfgKpVariant,
    };
    const cacheKey = JSON.stringify([
      activeChart.id,
      activeChart.birthDate,
      activeChart.birthTime,
      activeChart.latitude,
      activeChart.longitude,
      cfgAyanamsa,
      cfgHouseSystem,
      cfgNodeMode,
      cfgDashaYearMode,
      cfgGulikaMode,
      kpAyanamsaVariant,
      referenceDate,
      referenceMinuteKey,
      observerTimezone ?? '',
    ]);

    const cached = getCachedKpLive<LiveKpCachePayload>(cacheKey);
    if (cached) {
      setVariantCalc(cached.variantCalc);
      setLiveTransits(cached.liveTransits);
      setLiveRp(cached.liveRp);
      setLiveSyncWarning(null);
      setLoadingLive(false);
      return;
    }

    const birthPayload = {
      birthDate: activeChart.birthDate,
      birthTime: activeChart.birthTime,
      latitude: activeChart.latitude,
      longitude: activeChart.longitude,
      placeName: activeChart.placeName,
      uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
      manualIanaZone: activeChart.manualIanaZone,
      manualUtcOffsetMinutes: activeChart.manualUtcOffsetMinutes,
    };
    const alreadyMatchesVariant =
      kpAyanamsaVariant === 'kp_new' &&
      cfgAyanamsa === 'kp' &&
      cfgKpVariant === 'kp_new';

    async function loadLiveKp() {
      setLoadingLive(true);
      setLiveSyncWarning(null);
      try {
        const calcPromise =
          kpAyanamsaVariant === 'kp_new' && !alreadyMatchesVariant
            ? fetch('/api/ephemeris/calculate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                  birth: birthPayload,
                  config: effectiveConfig,
                  kpAyanamsaVariant,
                }),
              }).then((r) => (r.ok ? (r.json() as Promise<CalculationResult>) : null))
            : Promise.resolve(null);

        const transitsPromise = fetch('/api/ephemeris/transits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            birth: birthPayload,
            config: effectiveConfig,
            transitDate: referenceDate,
            transitTime: referenceTime,
            observerTimezone,
            kpAyanamsaVariant,
          }),
        }).then((r) => (r.ok ? (r.json() as Promise<TransitOverlayResult>) : null));

        const rpPromise = fetch('/api/ephemeris/kp-ruling-planets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            queryDate: referenceDate,
            queryTime: referenceTime,
            latitude: activeChart.latitude,
            longitude: activeChart.longitude,
            placeName: activeChart.placeName,
            ayanamsa: 'kp',
            nodeMode: effectiveConfig.nodeMode,
            kpAyanamsaVariant,
          }),
        }).then((r) => (r.ok ? (r.json() as Promise<KpRulingPlanetsResult>) : null));

        const [calcOut, trOut, rpOut] = await Promise.all([
          calcPromise.catch(() => null),
          transitsPromise.catch(() => null),
          rpPromise.catch(() => null),
        ]);
        if (controller.signal.aborted) return;
        setVariantCalc(calcOut);
        setLiveTransits(trOut);
        setLiveRp(rpOut);
        if (trOut && rpOut && (kpAyanamsaVariant !== 'kp_new' || alreadyMatchesVariant || calcOut)) {
          setCachedKpLive<LiveKpCachePayload>(cacheKey, {
            variantCalc: calcOut,
            liveTransits: trOut,
            liveRp: rpOut,
          });
        }
        if (!trOut && !rpOut) {
          setLiveSyncWarning('Live transits and Ruling Planets could not be refreshed.');
        } else if (!trOut) {
          setLiveSyncWarning('Live transits could not be refreshed.');
        } else if (!rpOut) {
          setLiveSyncWarning('Live Ruling Planets could not be refreshed.');
        }
      } finally {
        if (!controller.signal.aborted) setLoadingLive(false);
      }
    }

    void loadLiveKp();
    return () => {
      controller.abort();
    };
  }, [
    activeChart.id,
    activeChart.birthDate,
    activeChart.birthTime,
    activeChart.latitude,
    activeChart.longitude,
    activeChart.placeName,
    activeChart.uncertaintyMinutes,
    activeChart.manualIanaZone,
    activeChart.manualUtcOffsetMinutes,
    cfgAyanamsa,
    cfgHouseSystem,
    cfgNodeMode,
    cfgDashaYearMode,
    cfgGulikaMode,
    cfgKpVariant,
    kpAyanamsaVariant,
    referenceDate,
    referenceMinuteKey,
    observerTimezone,
  ]);

  const effectiveCalc = kpAyanamsaVariant === 'kp_new' && variantCalc ? variantCalc : calcResult;
  const kpAyanamsaLabel =
    kpAyanamsaVariant === 'kp_new' ? 'KP New (NKPA / VP291)' : 'KP Old (Krishnamurti)';
  const transitMoonSpeedLon = liveTransits?.planets.find((p) => p.id === 'Moon')?.speedLongitude;

  const report = useMemo(
    () =>
      buildKpGeneralPredictionsReport(
        effectiveCalc,
        activeChart.displayName,
        activeChart.birthDate,
        referenceDate,
        {
          transitOverlays: liveTransits?.planets,
          transitTime: referenceTime,
          transitMoonSpeedLon,
          rulingPlanets: liveRp,
          kpAyanamsaVariant,
          kpAyanamsaLabel,
        },
      ),
    [
      effectiveCalc,
      activeChart.displayName,
      activeChart.birthDate,
      referenceDate,
      referenceTime,
      transitMoonSpeedLon,
      liveTransits,
      liveRp,
      kpAyanamsaVariant,
      kpAyanamsaLabel,
    ],
  );

  async function handleSaveMilestoneToJournal(m: KpAgeMilestone) {
    const key = `ms:${m.id}`;
    setSavingKey(key);
    try {
      const category = journalCategoryForAspect(m.aspectId);
      const targetStartDate = `${m.startYear}-01-01`;
      const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, targetStartDate);
      const baseRatePrior = resolveDomainBaseRatePrior(journalEntries, category, ageYears);
      const effectiveConfig: CalculationConfig = config ?? {
        ayanamsa: effectiveCalc.ayanamsaId,
        houseSystem: effectiveCalc.houseSystemId,
        nodeMode: effectiveCalc.nodeMode,
        dashaYearMode: effectiveCalc.dashaYearMode,
        gulikaMode: effectiveCalc.phase2.gulikaMode,
        kpAyanamsaVariant,
      };
      await onCreateJournalEntry({
        chartId: activeChart.id,
        chartName: activeChart.displayName,
        targetStartDate,
        targetEndDate: `${m.endYear}-12-31`,
        category,
        techniqueUsed: 'KP Age-by-Age Life Milestone',
        sourceCitation: `${m.ageRangeLabel} (${m.yearRangeLabel}) · ${m.technicalBasis}`,
        priorProbability: baseRatePrior.priorProbability,
        statement: `${m.title} (${m.ageRangeLabel}, ${m.yearRangeLabel}): ${m.description}`,
        predictionSnapshot: {
          engineVersion: effectiveCalc.engineVersion || 'siddhanta-sweph-v2',
          config: effectiveConfig,
          configHash: computeConfigHash(effectiveConfig),
          weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
          uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
          domainId: m.id,
          sourceType: 'kp_milestone',
          asOfIso: referenceDate,
        },
      });
      setSavedItems((prev) => ({ ...prev, [key]: true }));
    } finally {
      setSavingKey(null);
    }
  }

  async function handleSaveChapterToJournal(ch: KpLifeAspectChapter) {
    const key = `ch:${ch.id}`;
    setSavingKey(key);
    try {
      const today = referenceDate;
      const nextYear = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
      const category = journalCategoryForAspect(ch.id);
      const ageYears = resolveAgeYearsAtDate(activeChart.birthDate, today);
      const baseRatePrior = resolveDomainBaseRatePrior(journalEntries, category, ageYears);
      const effectiveConfig: CalculationConfig = config ?? {
        ayanamsa: effectiveCalc.ayanamsaId,
        houseSystem: effectiveCalc.houseSystemId,
        nodeMode: effectiveCalc.nodeMode,
        dashaYearMode: effectiveCalc.dashaYearMode,
        gulikaMode: effectiveCalc.phase2.gulikaMode,
        kpAyanamsaVariant,
      };
      await onCreateJournalEntry({
        chartId: activeChart.id,
        chartName: activeChart.displayName,
        targetStartDate: today,
        targetEndDate: nextYear,
        category,
        techniqueUsed: 'KP Plain-English Life Chapter',
        sourceCitation: ch.technicalBasis,
        priorProbability: baseRatePrior.priorProbability,
        statement: `${ch.plainTitle}: ${ch.headline} ${ch.practicalAdvice}`,
        predictionSnapshot: {
          engineVersion: effectiveCalc.engineVersion || 'siddhanta-sweph-v2',
          config: effectiveConfig,
          configHash: computeConfigHash(effectiveConfig),
          weightsHash: computeWeightsHash(DEFAULT_PILLAR_WEIGHTS),
          uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
          domainId: `chapter:${ch.id}`,
          sourceType: 'kp_milestone',
          asOfIso: referenceDate,
        },
      });
      setSavedItems((prev) => ({ ...prev, [key]: true }));
    } finally {
      setSavingKey(null);
    }
  }

  function scrollToElement(elementId: string) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - 112), behavior: 'smooth' });
  }

  return (
    <div className="space-y-8">
      {/* Editorial Hero & Plain-English KP Life Overview */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-9 space-y-7">
        <div className="space-y-2.5">
          <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Plain-English KP Life Guide</span>
            <span aria-hidden="true">·</span>
            <span>{report.chapters.length} Major Life Areas</span>
            <span aria-hidden="true">·</span>
            <span>{report.allMilestones.length} Age-by-Age Milestones</span>
            <span aria-hidden="true">·</span>
            <span>{kpAyanamsaLabel}</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] text-balance leading-tight">
            KP Predictions &amp; Life Milestones for {report.personName}
          </h2>
          <p className="font-display text-xl italic text-[var(--accent-primary)] max-w-[66ch] leading-snug">
            {report.overviewHeadline}
          </p>
        </div>

        {/* KP Ayanamsa Consistency, KP Old/New Switch & Sub-Lord Boundary Audit Bar */}
        <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {report.isKpAyanamsa ? (
              <div className="text-[var(--tone-positive)] font-medium">
                Calculated with {kpAyanamsaLabel} + Placidus cusps · Authentic KP house boundaries and life timing active.
              </div>
            ) : (
              <div className="text-[var(--text-body)] leading-relaxed">
                {effectiveCalc.kpConsistency
                  ? effectiveCalc.kpConsistency.summary
                  : `KP blocks are independently computed with ${kpAyanamsaLabel} + Placidus while your chart remains in ${report.ayanamsaName}.`}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                role="group"
                aria-label="KP Ayanamsa Variant"
                className="inline-flex rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <button
                  type="button"
                  aria-pressed={kpAyanamsaVariant === 'kp_old'}
                  onClick={() => setKpAyanamsaVariant('kp_old')}
                  className={`px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    kpAyanamsaVariant === 'kp_old'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  KP Old
                </button>
                <button
                  type="button"
                  aria-pressed={kpAyanamsaVariant === 'kp_new'}
                  onClick={() => setKpAyanamsaVariant('kp_new')}
                  className={`px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    kpAyanamsaVariant === 'kp_new'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  KP New
                </button>
              </div>
              {!report.isKpAyanamsa && (
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ ayanamsa: 'kp', houseSystem: 'placidus' })}
                  className="px-3 py-1 rounded-lg font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap shrink-0"
                >
                  Switch to KP + Placidus
                </button>
              )}
            </div>
          </div>

          {effectiveCalc.kpConsistency && effectiveCalc.kpConsistency.subLordChanges.length > 0 && (
            <div className="pt-1.5 border-t border-[var(--border-faint)] text-[11px] text-[var(--text-muted)] leading-relaxed">
              Sub-Lord sensitivity vs active settings ({effectiveCalc.kpConsistency.subLordChanges.length}{' '}
              shift{effectiveCalc.kpConsistency.subLordChanges.length === 1 ? '' : 's'}):{' '}
              {effectiveCalc.kpConsistency.subLordChanges
                .slice(0, 4)
                .map((d) => `Cusp ${d.cuspNumber} (${d.activeAyanamsaSubLord} → ${d.kpAyanamsaSubLord})`)
                .join(' · ')}
            </div>
          )}
        </div>

        {/* Summary Snapshot Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 border-t border-b border-[var(--border-subtle)] py-5">
          {report.summaryHighlights.map((item) => (
            <div key={item.label} className="space-y-1 min-w-0">
              <div className="text-xs text-[var(--text-muted)]">{item.label}</div>
              <div className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {/* Overview Reading Paragraphs */}
        <div className="space-y-4 max-w-[70ch] text-[15px] leading-[1.78] text-[var(--text-body)]">
          {report.overviewParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        {/* Current Life Chapter Box + Live KP Timing Check */}
        <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Your Current Life Season
            </h3>
            {loadingLive ? (
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                Syncing live sky &amp; Ruling Planets…
              </span>
            ) : liveSyncWarning ? (
              <span className="text-[11px] text-[var(--tone-warning)]">{liveSyncWarning}</span>
            ) : null}
          </div>
          <p className="text-[15px] leading-[1.75] text-[var(--text-body)] max-w-[72ch]">
            {report.currentChapterNote}
          </p>
          {report.liveTimingCheck && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-[var(--border-faint)] text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-[var(--text-primary)]">Ruling Planets Today</div>
                <div className="text-[var(--text-body)] leading-relaxed">
                  {report.liveTimingCheck.rpSummary}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="font-semibold text-[var(--text-primary)]">Active Transit Alignment</div>
                <div className="text-[var(--text-body)] leading-relaxed">
                  {report.liveTimingCheck.starSubSummary}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="font-semibold text-[var(--text-primary)]">Lunar Go-Ahead Rhythm</div>
                <div className="text-[var(--accent-primary)] font-medium">
                  {report.liveTimingCheck.moonGoAheadStatus}
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  {report.liveTimingCheck.moonGoAheadDetail}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Simple/Pro Gated Tara Chakra & Sensitive Turning Points Lens */}
        <KpSensitiveLensSection items={report.sensitiveTimingLens} />
      </section>

      {/* Age-by-Age Life Milestones Timeline */}
      <KpMilestonesTimeline
        chartId={activeChart.id}
        chartName={activeChart.displayName}
        report={report}
        journalEntries={journalEntries}
        savedItems={savedItems}
        savingKey={savingKey}
        onSaveMilestone={handleSaveMilestoneToJournal}
        onJumpToChapter={(aspectId) => scrollToElement(`kp-chapter-${aspectId}`)}
      />

      {/* Responsive Chapter Navigation + 14 Detailed Chapters */}
      <KpChaptersSection
        chartId={activeChart.id}
        chapters={report.chapters}
        journalEntries={journalEntries}
        savedItems={savedItems}
        savingKey={savingKey}
        onSaveChapter={handleSaveChapterToJournal}
        onScrollToElement={scrollToElement}
      />
    </div>
  );
}
