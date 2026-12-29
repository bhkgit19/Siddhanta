import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  BookmarkPlus,
  BookOpen,
  Briefcase,
  CalendarDays,
  Clock,
  Heart,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
} from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  DashaPeriod,
  JournalEntryPlaintext,
  LearnedDomainWeightsRow,
  PlanetId,
  PlattCalibrationModel,
  TithiPraveshaResult,
  TransitOverlayResult,
} from '../shared/types';
import { CosmicHeroCenterpiece } from './CosmicHeroCenterpiece';
import { MasterVerdictSummaryCard } from './MasterVerdictSummaryCard';
import { AccuracyScorecardCard } from './AccuracyScorecardCard';
import { GlossaryTerm } from './GlossaryTerm';
import { resolveSensitivePointsFromCalc } from '../engine/sensitivePoints';
import { buildGeneralPredictionsReport } from '../engine/vargaPredictions';
import { buildKpGeneralPredictionsReport } from '../engine/kpPredictions';
import { buildMasterVerdictReport } from '../engine/masterVerdict';
import { localTodayIso } from '../utils/dateTime';
import { useExperienceMode } from '../utils/experienceMode';

export type MainDestination =
  | 'today'
  | 'chart'
  | 'readings'
  | 'dashas'
  | 'jaimini'
  | 'kp'
  | 'bhrigu_nadi'
  | 'chakras'
  | 'prashna'
  | 'vastu'
  | 'btr'
  | 'tools';
export type ReadingsSubTab =
  | 'life_guide'
  | 'master_verdict'
  | 'kp_milestones'
  | 'scanner'
  | 'tajika'
  | 'tithi_pravesh'
  | 'synthesis';
export type LifeGuideFocus = 'career' | 'relationships';
export type ScannerFocus = 'best_dates';
export type ReadingsFocus = LifeGuideFocus | ScannerFocus;
export type SystemsFocus = 'today_timing';
export type ToolsSubTab =
  | 'muhurta'
  | 'lal_kitab'
  | 'ancillary'
  | 'sensitivity'
  | 'journal'
  | 'roadmap';

interface TodayDashboardProps {
  activeChart: ChartProfilePlaintext;
  calcResult: CalculationResult;
  config?: CalculationConfig;
  asOfDateIso?: string;
  asOfTimeStr?: string;
  observerTimezone?: string;
  liveTransitOverlay?: TransitOverlayResult | null;
  liveTransitLoading?: boolean;
  journalEntries?: JournalEntryPlaintext[];
  calibrationModel?: PlattCalibrationModel | null;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  tithiPravesha?: TithiPraveshaResult | null;
  onCreateJournalEntry?: (
    draft: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void> | void;
  onNavigateChart: (focusPlanet?: PlanetId) => void;
  onNavigateReadings: (subTab: ReadingsSubTab, focus?: ReadingsFocus) => void;
  onNavigateDashas: (initialTab?: 'overview') => void;
  onNavigateTools: (subTab: ToolsSubTab, focus?: SystemsFocus) => void;
  onNavigateBtr: () => void;
  onOpenSettings: () => void;
}

function formatShortDate(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const m = Number(parts[1]) - 1;
  return `${months[m] ?? parts[1]} ${Number(parts[2])}, ${parts[0]}`;
}

function findActiveDashaChain(
  mahadashas: DashaPeriod[],
  todayIso: string,
): {
  md: DashaPeriod | null;
  ad: DashaPeriod | null;
  pd: DashaPeriod | null;
} {
  const md =
    mahadashas.find((m) => m.startDateIso <= todayIso && m.endDateIso >= todayIso) ??
    mahadashas.find((m) => m.isActiveNow) ??
    mahadashas[0] ??
    null;
  const ad =
    md?.children?.find((a) => a.startDateIso <= todayIso && a.endDateIso >= todayIso) ??
    md?.children?.find((a) => a.isActiveNow) ??
    md?.children?.[0] ??
    null;
  const pd =
    ad?.children?.find((p) => p.startDateIso <= todayIso && p.endDateIso >= todayIso) ??
    ad?.children?.find((p) => p.isActiveNow) ??
    null;
  return { md, ad, pd };
}

function shortChartName(displayName: string): string {
  return displayName.replace(/\s*\(Reference Chart\)\s*/i, '').trim();
}

const SEASON_THEME_LABELS: Record<string, { title: string; summary: string }> = {
  Sun: {
    title: 'Visibility & Direction',
    summary: 'A stretch centered on confidence, leadership, and clarifying what matters most.',
  },
  Moon: {
    title: 'Home, Care & Emotional Balance',
    summary: 'A season focused on inner calm, family ties, and listening closely to your intuition.',
  },
  Mars: {
    title: 'Action, Courage & Momentum',
    summary: 'A brisk chapter favoring decisive effort, physical energy, and clearing bottlenecks.',
  },
  Mercury: {
    title: 'Learning, Ideas & Connection',
    summary: 'A nimble period for communication, skill-building, business moves, and smart planning.',
  },
  Jupiter: {
    title: 'Growth, Wisdom & Expansion',
    summary: 'A broadening chapter supporting learning, mentorship, optimism, and meaningful progress.',
  },
  Venus: {
    title: 'Relationships, Comfort & Craft',
    summary: 'A warmer season highlighting partnerships, creativity, harmony, and steady rewards.',
  },
  Saturn: {
    title: 'Structure & Long-Term Building',
    summary: 'A grounded chapter rewarding patience, discipline, and durable foundations.',
  },
  Rahu: {
    title: 'Ambition & New Horizons',
    summary: 'An unconventional stretch inviting bold experiments, fresh paths, and big breakthroughs.',
  },
  Ketu: {
    title: 'Simplicity, Reflection & Insight',
    summary: 'A quiet, clearing phase for letting go of clutter and deepening inner clarity.',
  },
};

const QUICK_ACTION_CLASS =
  'inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)] transition-colors min-h-[38px]';

export function TodayDashboard({
  activeChart,
  calcResult,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  liveTransitOverlay = null,
  liveTransitLoading = false,
  journalEntries = [],
  calibrationModel = null,
  learnedDomainWeights = null,
  tithiPravesha = null,
  onCreateJournalEntry,
  onNavigateChart,
  onNavigateReadings,
  onNavigateDashas,
  onNavigateTools,
  onNavigateBtr,
  onOpenSettings,
}: TodayDashboardProps) {
  const cleanName = shortChartName(activeChart.displayName);
  const effectiveTodayIso = asOfDateIso ?? localTodayIso(observerTimezone);
  const { isPro } = useExperienceMode();

  const dueJournalEntries = useMemo(
    () =>
      journalEntries
        .filter((e) => e.status === 'pending' && e.targetEndDate <= effectiveTodayIso)
        .sort((a, b) => a.targetEndDate.localeCompare(b.targetEndDate)),
    [journalEntries, effectiveTodayIso],
  );

  const moon = useMemo(
    () => calcResult.planets.find((p) => p.id === 'Moon') ?? null,
    [calcResult.planets],
  );
  const sun = useMemo(
    () => calcResult.planets.find((p) => p.id === 'Sun') ?? null,
    [calcResult.planets],
  );

  const activeDasha = useMemo(
    () => findActiveDashaChain(calcResult.vimshottari.mahadashas, effectiveTodayIso),
    [calcResult.vimshottari.mahadashas, effectiveTodayIso],
  );

  const sensitivePoints = useMemo(
    () => resolveSensitivePointsFromCalc(calcResult),
    [calcResult],
  );

  const generalReport = useMemo(
    () => buildGeneralPredictionsReport(calcResult, activeChart.displayName),
    [calcResult, activeChart.displayName],
  );

  const kpReport = useMemo(
    () =>
      buildKpGeneralPredictionsReport(
        calcResult,
        activeChart.displayName,
        activeChart.birthDate,
        effectiveTodayIso,
      ),
    [calcResult, activeChart.displayName, activeChart.birthDate, effectiveTodayIso],
  );

  const quickVerdict = useMemo(
    () =>
      buildMasterVerdictReport({
        natalChart: calcResult,
        transitOverlay: liveTransitOverlay,
        targetDateIso: effectiveTodayIso,
        targetTimeStr: asOfTimeStr,
        observerTimezone,
        birthDateIso: activeChart.birthDate,
        calibrationModel,
        learnedDomainWeights,
        tithiPravesha,
      }),
    [
      calcResult,
      liveTransitOverlay,
      effectiveTodayIso,
      asOfTimeStr,
      observerTimezone,
      calibrationModel,
      learnedDomainWeights,
      tithiPravesha,
    ],
  );

  const nextMilestone = useMemo(() => {
    const currentYear = Number(effectiveTodayIso.slice(0, 4)) || new Date().getFullYear();
    const upcoming = kpReport.allMilestones.find((m) => {
      const endYearStr = m.yearRangeLabel.split('–')[1] ?? m.yearRangeLabel;
      const endYear = Number(endYearStr);
      return Number.isFinite(endYear) && endYear >= currentYear;
    });
    return upcoming ?? kpReport.allMilestones[0] ?? null;
  }, [kpReport.allMilestones, effectiveTodayIso]);

  const activeMdLordTara = useMemo(() => {
    if (!activeDasha.md) return null;
    const lordId = activeDasha.md.lord as PlanetId;
    return sensitivePoints.planetTaraMap[lordId] ?? null;
  }, [activeDasha.md, sensitivePoints.planetTaraMap]);

  const zodiacSpecial = sensitivePoints.zodiacSpecialPoints;

  const fixedHighlights = useMemo(() => {
    if (!zodiacSpecial) return [];
    const lines: Array<{ label: string; value: string; tone: string }> = [];
    if (zodiacSpecial.vargottamaTargets.length > 0) {
      lines.push({
        label: 'Vargottama',
        value: zodiacSpecial.vargottamaTargets.join(', '),
        tone: 'text-[var(--tone-positive)]',
      });
    }
    if (
      zodiacSpecial.pushkaraBhagaTargets.length > 0 ||
      zodiacSpecial.pushkaraNavamshaTargets.length > 0
    ) {
      const combined = Array.from(
        new Set([
          ...zodiacSpecial.pushkaraBhagaTargets,
          ...zodiacSpecial.pushkaraNavamshaTargets,
        ]),
      );
      lines.push({
        label: 'Pushkara Grace',
        value: combined.join(', '),
        tone: 'text-[var(--tone-positive)]',
      });
    }
    if (zodiacSpecial.gandantaTargets.length > 0) {
      lines.push({
        label: 'Gandanta Knot',
        value: zodiacSpecial.gandantaTargets.join(', '),
        tone: 'text-[var(--tone-warning)]',
      });
    }
    if (zodiacSpecial.mrityuBhagaTargets.length > 0) {
      lines.push({
        label: 'Mrityu Bhaga',
        value: zodiacSpecial.mrityuBhagaTargets.join(', '),
        tone: 'text-[var(--tone-danger)]',
      });
    }
    return lines;
  }, [zodiacSpecial]);

  return (
    <div className="space-y-6 serene-enter">
      {/* Birth-time and ephemeris caveats stay visible, but only when they apply. */}
      {activeChart.isBirthTimeUnknown && (
        <div
          role="note"
          className="rounded-2xl bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[var(--tone-warning)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">
                Birth Time Unknown ({activeChart.unknownTimeReference === 'sunrise' ? 'Sunrise' : 'Local Noon'} Reference Chart)
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                Planetary signs and Moon Nakshatra are reliable, while Ascendant (Lagna), house
                placements, and divisional charts are provisional until rectified.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateBtr}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] shrink-0"
          >
            Rectify Birth Time
          </button>
        </div>
      )}

      {calcResult.ephemerisRangeWarning && (
        <div
          role="note"
          className="rounded-2xl bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-4 flex items-start gap-3 text-xs text-[var(--text-secondary)]"
        >
          <AlertTriangle className="w-4 h-4 text-[var(--tone-warning)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{calcResult.ephemerisRangeWarning}</span>
        </div>
      )}

      {dueJournalEntries.length > 0 && (
        <section
          aria-label="Predictions due for review"
          className="rounded-2xl bg-[var(--accent-wash)] border border-[var(--accent-border)] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <BellRing className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                {dueJournalEntries.length} prediction{dueJournalEntries.length === 1 ? '' : 's'} due for review
              </span>
              <span className="text-[var(--text-secondary)]"> — mark outcomes in the Journal to keep calibration honest.</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTools('journal')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-ink)] text-xs font-semibold shrink-0"
          >
            Review now <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Compact hero: one clear starting point plus plain-language quick checks. */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl px-6 py-7 sm:px-8 lg:px-10 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-7 lg:gap-10 items-center">
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                {isPro && (
                  <>
                    <GlossaryTerm termKey="ayanamsa" label={calcResult.ayanamsaName} />
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-mono tabular-nums text-[var(--text-primary)]">
                  {formatShortDate(activeChart.birthDate)} ·{' '}
                  {activeChart.isBirthTimeUnknown ? 'Time unknown' : activeChart.birthTime.slice(0, 5)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeChart.placeName}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-tight text-[var(--text-primary)] leading-[1.08]">
                Your Cosmic Blueprint, {cleanName}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[var(--text-muted)] max-w-[52ch]">
                Your sidereal natal sky and current planetary season, translated into clear next steps.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateChart()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-ink)] text-sm font-semibold hover:bg-[var(--accent-primary-hover)] transition-colors min-h-[44px]"
              >
                Explore Full Chart
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors min-h-[44px]"
              >
                <SlidersHorizontal className="w-4 h-4 text-[var(--accent-secondary)]" aria-hidden="true" />
                Switch Chart &amp; Presets
              </button>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Quick checks
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => onNavigateReadings('life_guide', 'career')} className={QUICK_ACTION_CLASS}>
                  <Briefcase className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  Career &amp; Work
                </button>
                <button type="button" onClick={() => onNavigateReadings('life_guide', 'relationships')} className={QUICK_ACTION_CLASS}>
                  <Heart className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  Relationships
                </button>
                <button type="button" onClick={() => onNavigateReadings('scanner', 'best_dates')} className={QUICK_ACTION_CLASS}>
                  <CalendarDays className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  Best Dates Ahead
                </button>
                <button type="button" onClick={() => onNavigateTools('muhurta')} className={QUICK_ACTION_CLASS}>
                  <SunMedium className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  Today’s Timing
                </button>
                <button type="button" onClick={() => onNavigateTools('journal')} className={QUICK_ACTION_CLASS}>
                  <BookmarkPlus className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  Log a Prediction
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-center lg:justify-end">
            <CosmicHeroCenterpiece
              ascendant={calcResult.ascendant}
              planets={calcResult.planets}
              onSelectPlanet={(planet) => onNavigateChart(planet)}
            />
          </div>
        </div>
      </section>

      {/* One plain-language daily brief. */}
      <section
        aria-label="Three things to know today"
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-primary)]">
              Plain-English brief · {formatShortDate(effectiveTodayIso)}
            </p>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
              3 Things to Know Today
            </h2>
          </div>
          <span className="text-xs text-[var(--text-muted)]">Action-first · No jargon</span>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(isPro ? quickVerdict.threeThingsToday : (quickVerdict.simpleThreeThingsToday ?? quickVerdict.threeThingsToday)).map((item, idx) => (
            <li
              key={idx}
              className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 flex items-start gap-3"
            >
              <span className="font-mono text-xs font-semibold text-[var(--accent-primary)] shrink-0 mt-0.5">
                0{idx + 1}
              </span>
              <p className="text-sm text-[var(--text-body)] leading-relaxed">{item}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Natal core + active season, side by side. */}
      <section aria-label="Core cosmic insights" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              {isPro ? 'Your Sidereal Triad' : 'Your Core Signs'}
            </h2>
            {isPro && (
              <span className="text-xs text-[var(--text-muted)] whitespace-nowrap shrink-0">
                Lagna · Chandra · Surya
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
            <div className="py-3 sm:py-1 sm:pr-5 first:pt-0">
              <div className="text-[11px] font-medium text-[var(--accent-secondary)] tracking-wide uppercase">
                Rising
              </div>
              <div className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-1">
                {calcResult.ascendant.signName}
              </div>
              {isPro ? (
                <>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-1">
                    {calcResult.ascendant.degreeFormatted} · {calcResult.ascendant.nakshatraName} P
                    {calcResult.ascendant.pada}
                  </div>
                  <div className="text-sm text-[var(--text-body)] mt-2 leading-relaxed">
                    Navamsha rises in {calcResult.ascendant.navamshaSignName}.
                  </div>
                </>
              ) : (
                <div className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
                  First impression &amp; personal path
                </div>
              )}
            </div>

            <div className="py-3 sm:py-1 sm:px-5">
              <div className="text-[11px] font-medium text-[var(--accent-secondary)] tracking-wide uppercase">
                Moon
              </div>
              <div className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-1">
                {moon?.signName ?? '—'}
              </div>
              {isPro ? (
                <>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-1">
                    {moon ? `${moon.degreeFormatted} · ${moon.nakshatraName} P${moon.pada}` : '—'}
                  </div>
                  <div className="text-sm text-[var(--text-body)] mt-2 leading-relaxed">
                    {moon ? `House ${moon.wholeSignHouse} · ${moon.dignity}.` : '—'}
                  </div>
                </>
              ) : (
                <div className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
                  Emotions &amp; daily rhythm
                </div>
              )}
            </div>

            <div className="py-3 sm:py-1 sm:pl-5 last:pb-0">
              <div className="text-[11px] font-medium text-[var(--accent-secondary)] tracking-wide uppercase">
                Sun
              </div>
              <div className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-1">
                {sun?.signName ?? '—'}
              </div>
              {isPro ? (
                <>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-1">
                    {sun ? `${sun.degreeFormatted} · ${sun.nakshatraName} P${sun.pada}` : '—'}
                  </div>
                  <div className="text-sm text-[var(--text-body)] mt-2 leading-relaxed">
                    {sun ? `House ${sun.wholeSignHouse} · ${sun.dignity}.` : '—'}
                  </div>
                </>
              ) : (
                <div className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
                  Core drive &amp; energy
                </div>
              )}
            </div>
          </div>

          <div className={`pt-4 border-t border-[var(--border-subtle)] flex items-center gap-4 ${isPro ? 'justify-between' : 'justify-end'}`}>
            {isPro && (
              <span className="text-xs text-[var(--text-muted)]">
                Time sensitivity:{' '}
                <span
                  className={
                    calcResult.sensitivity.verdict === 'High boundary sensitivity'
                      ? 'font-medium text-[var(--tone-danger)]'
                      : calcResult.sensitivity.verdict === 'Moderate sensitivity'
                        ? 'font-medium text-[var(--tone-warning)]'
                        : 'font-medium text-[var(--tone-positive)]'
                  }
                >
                  {calcResult.sensitivity.verdict}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigateChart()}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
            >
              {isPro ? 'Inspect Planets & Vargas' : 'Explore Full Chart'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        <article className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Active Timing Season
              </h2>
              <Clock className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" aria-hidden="true" />
            </div>

            {activeDasha.md ? (
              isPro ? (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      <GlossaryTerm termKey="vimshottari" label="Vimshottari Mahadasha" />
                    </div>
                    <div className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-0.5">
                      {activeDasha.md.lord}
                      {activeDasha.ad ? (
                        <span className="text-[var(--accent-primary)]"> · {activeDasha.ad.lord}</span>
                      ) : null}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-1">
                      {activeDasha.ad
                        ? `Antardasha ${formatShortDate(activeDasha.ad.startDateIso)} — ${formatShortDate(activeDasha.ad.endDateIso)}`
                        : `${formatShortDate(activeDasha.md.startDateIso)} — ${formatShortDate(activeDasha.md.endDateIso)}`}
                    </div>
                  </div>

                  {activeMdLordTara && (
                    <p className="text-sm text-[var(--text-body)] leading-relaxed">
                      <span className="font-medium text-[var(--text-primary)]">
                        {activeMdLordTara.dashaTaraName} Tara ({activeMdLordTara.dashaTaraNature}):
                      </span>{' '}
                      {activeDasha.md.lord} sets the backdrop from {activeMdLordTara.nakshatraName},
                      aligning this chapter with its natal house promise.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    Current Chapter
                  </div>
                  <div className="font-display text-2xl sm:text-[26px] font-semibold text-[var(--text-primary)] leading-snug">
                    {SEASON_THEME_LABELS[activeDasha.md.lord]?.title ?? 'Steady Personal Growth'}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {activeDasha.ad
                      ? `${formatShortDate(activeDasha.ad.startDateIso)} — ${formatShortDate(activeDasha.ad.endDateIso)}`
                      : `${formatShortDate(activeDasha.md.startDateIso)} — ${formatShortDate(activeDasha.md.endDateIso)}`}
                  </div>
                  <p className="text-sm text-[var(--text-body)] leading-relaxed">
                    {SEASON_THEME_LABELS[activeDasha.md.lord]?.summary ??
                      'A steady season to focus on what matters most and build lasting habits.'}
                  </p>
                </div>
              )
            ) : (
              <p className="text-sm text-[var(--text-muted)]">
                Explore all classical Dasha systems and transit activations.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">
              {isPro ? '13 Dasha systems & transit audit' : 'View full timeline'}
            </span>
            <button
              type="button"
              onClick={() => onNavigateDashas('overview')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
            >
              Open Dashas
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>
      </section>

      {/* Unified Master Verdict (compact domain cards; details expand in place). */}
      <MasterVerdictSummaryCard
        activeChart={activeChart}
        calcResult={calcResult}
        transitOverlay={liveTransitOverlay}
        transitLoading={liveTransitLoading}
        asOfDateIso={effectiveTodayIso}
        asOfTimeStr={asOfTimeStr}
        observerTimezone={observerTimezone}
        calibrationModel={calibrationModel}
        learnedDomainWeights={learnedDomainWeights}
        journalEntries={journalEntries}
        tithiPravesha={tithiPravesha}
        context="today"
        onOpenReadings={() => onNavigateReadings('life_guide')}
        onOpenEventScanner={() => onNavigateReadings('scanner')}
        onOpenBtr={onNavigateBtr}
        onCreateJournalEntry={onCreateJournalEntry}
      />

      {(isPro || journalEntries.length > 0) && (
        <AccuracyScorecardCard
          entries={journalEntries}
          onOpenJournal={() => onNavigateTools('journal')}
        />
      )}

      {/* Technical anchors and long-form reading teasers are Pro-only; navigation remains in the header. */}
      {isPro && (
        <section
          aria-label="Readings and karmic anchors"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          <article className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Life Readings &amp; Milestones
                </h2>
                <BookOpen className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" aria-hidden="true" />
              </div>

              <p className="font-display text-lg italic text-[var(--text-primary)] leading-snug">
                “{generalReport.overviewHeadline}”
              </p>

              {nextMilestone && (
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-1">
                  <div className="text-xs font-medium text-[var(--accent-secondary)] tabular-nums">
                    Featured KP Milestone · {nextMilestone.ageRangeLabel} ({nextMilestone.yearRangeLabel})
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {nextMilestone.title}
                  </div>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed line-clamp-2">
                    {nextMilestone.description}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => onNavigateReadings('life_guide')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
              >
                Read Life Guide
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateReadings('kp_milestones')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                Age-by-Age KP Timeline
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>

          <article className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Karmic Anchors &amp; Sensitive Degrees
                </h2>
                <Sparkles className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" aria-hidden="true" />
              </div>

              <dl className="divide-y divide-[var(--border-subtle)] text-sm">
                {zodiacSpecial && (
                  <>
                    <div className="py-2.5 first:pt-0 flex flex-wrap items-baseline justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Bhrigu Bindu</dt>
                      <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                        {zodiacSpecial.bhriguBindu.signName}{' '}
                        {zodiacSpecial.bhriguBindu.degreeFormatted} · House{' '}
                        {zodiacSpecial.bhriguBindu.houseFromLagna}
                      </dd>
                    </div>
                    <div className="py-2.5 flex flex-wrap items-baseline justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Yogi &amp; Avayogi</dt>
                      <dd className="text-[var(--text-primary)]">
                        <span className="font-medium text-[var(--tone-positive)]">
                          {zodiacSpecial.yogiAvayogi.yogiPlanet}
                        </span>{' '}
                        <span className="text-[var(--text-muted)]">(growth)</span> ·{' '}
                        <span className="font-medium text-[var(--tone-danger)]">
                          {zodiacSpecial.yogiAvayogi.avayogiPlanet}
                        </span>{' '}
                        <span className="text-[var(--text-muted)]">(caution)</span>
                      </dd>
                    </div>
                  </>
                )}
                <div className="py-2.5 flex flex-wrap items-baseline justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">
                    <GlossaryTerm termKey="sensitive_navamsha" label="73rd Navamsha (Bhagyodaya)" />
                  </dt>
                  <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                    {sensitivePoints.navamsha73FromLagna.zodiacSignName} ·{' '}
                    {sensitivePoints.navamsha73FromLagna.degreeBandFormatted}
                  </dd>
                </div>
                {fixedHighlights.slice(0, 2).map((item) => (
                  <div
                    key={item.label}
                    className="py-2.5 last:pb-0 flex flex-wrap items-baseline justify-between gap-2"
                  >
                    <dt className="text-[var(--text-muted)]">
                      {item.label === 'Vargottama' ? (
                        <GlossaryTerm termKey="vargottama" label="Vargottama" />
                      ) : (
                        item.label
                      )}
                    </dt>
                    <dd className={`font-medium ${item.tone}`}>{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
              <span className="text-xs text-[var(--text-muted)]">
                Tara Chakra · 22nd D3 · 55th/64th/73rd/88th/108th D9
              </span>
              <button
                type="button"
                onClick={() => onNavigateChart()}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors shrink-0"
              >
                View All Points
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        </section>
      )}
    </div>
  );
}
