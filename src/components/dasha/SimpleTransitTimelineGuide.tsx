import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Compass,
  Lightbulb,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { PlanetId } from '../../shared/types';
import { downloadIcsEvent } from '../../utils/icsExport';
import {
  computeOverlapSegments,
  type ActiveOverlapInterval,
  type TimelineCategory,
  type TimelineTransitItem,
} from './SensitiveTransitTimelineChart';

export interface SimpleTimelineEntry {
  item: TimelineTransitItem;
  friendlyTitle: string;
  friendlyType: string;
  whatToExpect: string;
  practicalAdvice: string;
  lifeArea: string;
  planetTheme: string;
  isHighlight: boolean;
}

export interface SimpleTimelineExtraContext {
  tailoredAdvice?: string | null;
  tailoredDetail?: string | null;
}

interface SimpleTransitTimelineGuideProps {
  entries: SimpleTimelineEntry[];
  periodStartIso: string;
  periodEndIso: string;
  transitDate: string;
  isolatedCategory?: TimelineCategory | null;
  onIsolatedCategoryChange?: (cat: TimelineCategory | null) => void;
  showAllWindows: boolean;
  onToggleShowAllWindows: (next: boolean) => void;
  onJumpToDate?: (dateIso: string) => void;
  highlightedId?: string | null;
  onHighlightChange?: (id: string | null) => void;
}

interface MergedDailyStretch {
  id: string;
  category: TimelineCategory;
  friendlyType: string;
  startDateIso: string;
  endDateIso: string;
  peakDateIso: string;
  count: number;
  planets: PlanetId[];
  summary: string;
  itemIds: string[];
}

const DAY_MS = 86_400_000;
const MAX_DEFAULT_HIGHLIGHTS = 8;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const PLANET_THEMES: Record<PlanetId, string> = {
  Sun: 'confidence, leadership & visibility',
  Moon: 'mood, focus & daily rhythm',
  Mars: 'energy, drive & bold action',
  Mercury: 'communication, planning & details',
  Jupiter: 'growth, support & big-picture progress',
  Venus: 'harmony, relationships & comfort',
  Saturn: 'patience, structure & steady work',
  Rahu: 'ambition, novelty & unexpected shifts',
  Ketu: 'reflection, simplicity & letting go',
};

const JARGON_REGEX =
  /\b(navamsha|drekkana|khara|bhaga|pushkara|mrityu|gandanta|bhrigu\s*bindu|avayogi|yogi|nakshatra|pada|lagna|avastha|shadbala|bav|sav|vedha|ashtakavarga|dasha|mahadasha|antardasha|pratyantardasha|sukshma|house\s*\d+|h\d{1,2}|d-\d+|deg|°|lord|transit|retrograde|conjunction|aspect|crossing|ruler|natal|orb|midpoint|gochara|bhava|rashi|graha|karmic|karma|somatic|chart|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces|ashlesha|magha|hasta|punarvasu|revati|rohini|bharani|ashwini|krittika|mrigashira|ardra|pushya|swati|chitra|vishakha|anuradha|jyeshtha|mula|shravana|dhanishta|shatabhisha|purva|uttara|phalguna|bhadra|ashadha|md|ad|pd|sd)\b/i;

function isPlainEnglish(text: string | null | undefined): text is string {
  if (!text) return false;
  const trimmed = text.trim();
  if (trimmed.length < 18 || trimmed.length > 260) return false;
  return !JARGON_REGEX.test(trimmed);
}

function parseIsoUtc(dateIso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  if (!m) return Date.parse(dateIso);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatFriendlyDate(dateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  if (!m) return dateIso;
  const monthName = MONTHS[Number(m[2]) - 1] ?? m[2];
  return `${Number(m[3])} ${monthName} ${m[1]}`;
}

function formatDateSpan(startIso: string, endIso: string): string {
  if (startIso === endIso) return formatFriendlyDate(startIso);
  return `${formatFriendlyDate(startIso)} – ${formatFriendlyDate(endIso)}`;
}

/**
 * Extracts a clean, jargon-free life-area phrase from engine copy when available
 * (e.g. "in family life, personal savings, speech, and financial security").
 */
function extractPlainLifeArea(rawDetail: string | null | undefined): string | null {
  if (!rawDetail) return null;
  const m = /(?:around|in|milestone in|expansion in|themes? of)\s+([^.—;\n]{10,95})/i.exec(rawDetail);
  if (!m) return null;
  const candidate = m[1].trim().replace(/,$/, '');
  if (JARGON_REGEX.test(candidate)) return null;
  if (/^\d/.test(candidate)) return null;
  return candidate;
}

/**
 * Maps any technical transit label into plain, non-astrological English for Simple mode,
 * reusing tailored engine advice & life-area text whenever it is jargon-free.
 */
export function buildSimpleTimelineEntry(
  item: TimelineTransitItem,
  extra?: SimpleTimelineExtraContext,
): SimpleTimelineEntry {
  const raw = item.label.toLowerCase();
  const planetTheme = PLANET_THEMES[item.planet] ?? 'your current priorities';

  let friendlyTitle = 'Notable Shift';
  let lifeArea = planetTheme;
  let whatToExpect = `An important shift around ${planetTheme} asks you to stay attentive and intentional.`;
  let practicalAdvice = 'Review priorities calmly before committing to big changes.';

  if (item.isBreakthrough) {
    friendlyTitle = 'Growth with Friction';
    lifeArea = 'progress, bold decisions, and momentum';
    whatToExpect = `Strong opportunities around ${planetTheme} open up alongside temporary pressure or hurdles. Expect real progress once you handle initial pushback calmly.`;
    practicalAdvice =
      'Move forward on high-value goals, leave buffer time, and avoid arguing over minor details.';
  } else if (/bhrigu bindu/.test(raw)) {
    friendlyTitle = 'Key Destiny Moment';
    lifeArea = extractPlainLifeArea(extra?.tailoredDetail) ?? 'major turning points and long-term direction';
    whatToExpect = `Events unfolding around ${lifeArea} often set the tone for the months ahead. Meaningful news, conversations, or commitments may stand out.`;
    practicalAdvice =
      'Pay close attention to opportunities and choices that surface here—they tend to carry lasting weight.';
  } else if (/73rd|pushkara/.test(raw)) {
    friendlyTitle = 'Growth & Opportunity Window';
    lifeArea = extractPlainLifeArea(extra?.tailoredDetail) ?? `progress, support, and ${planetTheme}`;
    whatToExpect = `A supportive stretch where effort in ${lifeArea} pays off more smoothly, helpful connections show up, and plans tend to gain traction.`;
    practicalAdvice =
      'Use these dates to launch important work, have constructive discussions, or lock in positive commitments.';
  } else if (/22nd|64th/.test(raw)) {
    friendlyTitle = 'Caution Window';
    lifeArea = 'health, finances, and energy levels';
    whatToExpect =
      'A more demanding stretch where delays, misunderstandings, fatigue, or unexpected expenses are more likely if you rush.';
    practicalAdvice =
      'Slow your pace, double-check agreements and spending, protect rest, and avoid high-risk moves.';
  } else if (/mrityu/.test(raw)) {
    friendlyTitle = 'High-Sensitivity Days';
    lifeArea = `mood, safety, and ${planetTheme}`;
    whatToExpect =
      'Emotions or small frustrations can feel amplified on these dates, making impulsive reactions or rushed decisions less reliable.';
    practicalAdvice =
      'Keep your schedule light if possible, pause before reacting, and postpone optional big decisions by a day or two.';
  } else if (/gandanta/.test(raw)) {
    friendlyTitle = 'Transition & Reset Point';
    lifeArea = 'emotional balance and chapter changes';
    whatToExpect =
      'An older pattern or commitment is wrapping up while something new is still settling in—things may briefly feel unsettled.';
    practicalAdvice =
      'Let things clear before drawing firm conclusions; focus on steady routines and clear communication.';
  } else if (/88th|108th|55th/.test(raw)) {
    friendlyTitle = 'Major Turning Point';
    lifeArea = extractPlainLifeArea(extra?.tailoredDetail) ?? `direction and ${planetTheme}`;
    whatToExpect =
      'A pivot window where news, shifting goals, or new realizations can nudge you to adjust course and rethink what matters most.';
    practicalAdvice =
      'Stay flexible and observant—gather facts first, then choose the steadier long-term path.';
  } else if (/yogi/.test(raw) && !/avayogi/.test(raw)) {
    friendlyTitle = 'Supportive Influence';
    lifeArea = `ease, teamwork, and ${planetTheme}`;
    whatToExpect =
      'Conditions feel more cooperative, making routine progress and everyday problem-solving easier than usual.';
    practicalAdvice = 'Lean into teamwork, follow up on pending plans, and build on small wins.';
  } else if (/avayogi/.test(raw)) {
    friendlyTitle = 'Friction & Patience Phase';
    lifeArea = 'patience, planning, and expectations';
    whatToExpect =
      'Small obstacles or extra steps may slow things down temporarily, testing patience rather than stopping progress outright.';
    practicalAdvice =
      'Build extra time into deadlines and double-check details before handing things off.';
  } else if (/nakshatra|vainashika|sanghatika|samudayika|manasa|karma|adhana|janma/.test(raw)) {
    if (item.category === 'fortune') {
      friendlyTitle = 'Positive Flow Window';
      lifeArea = `motivation, clarity, and ${planetTheme}`;
      whatToExpect =
        'A lighter, more encouraging stretch well-suited for steady progress and positive conversations.';
      practicalAdvice = 'Prioritize meaningful tasks while energy and clarity are on your side.';
    } else if (item.category === 'caution') {
      friendlyTitle = 'Sensitive Days';
      lifeArea = 'rest, caution, and stress management';
      whatToExpect =
        'A sensitive stretch that benefits from calm pacing, extra care with health, and realistic expectations.';
      practicalAdvice = 'Keep commitments manageable and avoid forcing outcomes on tight deadlines.';
    } else {
      friendlyTitle = 'Watchful Days';
      lifeArea = `focus, pacing, and ${planetTheme}`;
      whatToExpect =
        'Day-to-day plans may need small adjustments; staying organized keeps minor bumps from turning into stress.';
      practicalAdvice = 'Confirm schedules, back up key details, and stay grounded.';
    }
  } else if (item.category === 'fortune') {
    friendlyTitle = 'Supportive Window';
    lifeArea = `momentum and ${planetTheme}`;
    whatToExpect = 'An encouraging window with smoother energy for constructive action.';
    practicalAdvice = 'Focus on important goals and meaningful conversations.';
  } else if (item.category === 'caution') {
    friendlyTitle = 'Caution Window';
    lifeArea = 'rest, finances, and careful planning';
    whatToExpect = 'Higher sensitivity asks for extra patience and careful checking.';
    practicalAdvice = 'Pace yourself and avoid rushing major commitments.';
  } else if (item.category === 'watchful') {
    friendlyTitle = 'Watchful Phase';
    lifeArea = `daily focus and ${planetTheme}`;
    whatToExpect = 'A modest heads-up window where staying organized pays off.';
    practicalAdvice = 'Keep plans simple and confirm details before moving ahead.';
  } else {
    friendlyTitle = 'Turning Point';
    lifeArea = `priorities and ${planetTheme}`;
    whatToExpect = 'A pivot point encouraging you to reassess and adjust plans thoughtfully.';
    practicalAdvice = 'Observe what shifts and respond deliberately rather than hastily.';
  }

  // Prefer tailored engine advice if it passes our strict plain-English filter
  if (isPlainEnglish(extra?.tailoredAdvice)) {
    practicalAdvice = extra!.tailoredAdvice!.trim();
  }

  const friendlyType = item.isBreakthrough
    ? 'Growth + Friction'
    : item.category === 'fortune'
      ? 'Supportive'
      : item.category === 'caution'
        ? 'Caution'
        : item.category === 'watchful'
          ? 'Watchful'
          : 'Turning Point';

  const isHighlight =
    (item.durationDays ?? 1) >= 2 ||
    Boolean(item.isBreakthrough) ||
    /bhrigu bindu/.test(raw);

  return {
    item,
    friendlyTitle,
    friendlyType,
    whatToExpect,
    practicalAdvice,
    lifeArea,
    planetTheme,
    isHighlight,
  };
}

function categoryBadgeStyle(category: TimelineCategory, isBreakthrough?: boolean): string {
  if (isBreakthrough) {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--accent-border)]';
  }
  if (category === 'fortune') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (category === 'caution') {
    return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
  if (category === 'watchful') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
}

function mergeDailyShifts(entries: SimpleTimelineEntry[]): MergedDailyStretch[] {
  const sorted = [...entries].sort((a, b) =>
    a.item.startDateIso.localeCompare(b.item.startDateIso),
  );
  const stretches: MergedDailyStretch[] = [];

  for (const e of sorted) {
    const startMs = parseIsoUtc(e.item.startDateIso);
    const prev = stretches[stretches.length - 1];
    const prevEndMs = prev ? parseIsoUtc(prev.endDateIso) : 0;
    const gapDays = prev ? Math.round((startMs - prevEndMs) / DAY_MS) : Infinity;

    // Strictly contiguous or overlapping stretches (no empty gap days)
    if (prev && prev.category === e.item.category && gapDays <= 1) {
      if (e.item.endDateIso > prev.endDateIso) {
        prev.endDateIso = e.item.endDateIso;
        prev.peakDateIso = e.item.peakDateIso;
      }
      prev.count += 1;
      if (!prev.planets.includes(e.item.planet)) prev.planets.push(e.item.planet);
      prev.itemIds.push(e.item.id);
    } else {
      stretches.push({
        id: `stretch-${e.item.id}`,
        category: e.item.category,
        friendlyType: e.friendlyType,
        startDateIso: e.item.startDateIso,
        endDateIso: e.item.endDateIso,
        peakDateIso: e.item.peakDateIso,
        count: 1,
        planets: [e.item.planet],
        summary: e.practicalAdvice,
        itemIds: [e.item.id],
      });
    }
  }

  return stretches;
}

function dedupeChecklistDates(list: SimpleTimelineEntry[], limit: number): SimpleTimelineEntry[] {
  const seen = new Set<string>();
  const out: SimpleTimelineEntry[] = [];
  for (const e of list) {
    const key = `${e.item.startDateIso}|${e.item.endDateIso}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}

function getTodayUtcIso(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const SimpleTransitTimelineGuide: React.FC<SimpleTransitTimelineGuideProps> = ({
  entries,
  periodStartIso,
  periodEndIso,
  transitDate,
  isolatedCategory = null,
  onIsolatedCategoryChange,
  showAllWindows,
  onToggleShowAllWindows,
  onJumpToDate,
  highlightedId,
  onHighlightChange,
}) => {
  const [showAllHighlights, setShowAllHighlights] = useState(false);
  const todayIso = useMemo(() => getTodayUtcIso(), []);
  const canJumpToday =
    Boolean(onJumpToDate) &&
    transitDate !== todayIso &&
    todayIso >= periodStartIso &&
    todayIso <= periodEndIso;

  useEffect(() => {
    setShowAllHighlights(false);
  }, [periodStartIso, periodEndIso, isolatedCategory]);
  const summary = useMemo(() => {
    const counts = { fortune: 0, turning: 0, watchful: 0, caution: 0, breakthrough: 0 };
    for (const e of entries) {
      counts[e.item.category] += 1;
      if (e.item.isBreakthrough) counts.breakthrough += 1;
    }
    const total = entries.length;
    const positiveShare = total > 0 ? counts.fortune / total : 0;
    const cautionShare = total > 0 ? (counts.caution + counts.watchful) / total : 0;

    let headlineTone = 'Balanced & Dynamic';
    let overviewParagraph =
      'This period mixes steady opportunities with a few moments that ask for patience and adjustment. Moving intentionally—pushing forward during green windows and pausing during red or orange ones—will help you get the best out of it.';
    if (total === 0) {
      headlineTone = 'Calm & Steady';
      overviewParagraph =
        'No sharp peak or high-sensitivity windows stand out in the graph for this span. Everyday routines and long-term plans can progress at a calm, even pace.';
    } else if (positiveShare >= 0.45 && cautionShare < 0.35) {
      headlineTone = 'Mostly Supportive';
      overviewParagraph =
        'Overall, the timeline leans encouraging. Supportive green windows outnumber sharper caution stretches, making this a good span for constructive progress, fresh steps, and steady confidence—while still honoring the shorter watchful dates.';
    } else if (cautionShare >= 0.48 && positiveShare < 0.25) {
      headlineTone = 'Careful & Reflective';
      overviewParagraph =
        'This span carries more watchful and caution bars than usual. Rather than bad luck, treat this as a pace-yourself window—protect your energy, double-check details and finances, and let major decisions breathe.';
    }

    // Active-right-now spotlight on selected transitDate
    const activeNow = entries.filter(
      (e) => transitDate >= e.item.startDateIso && transitDate <= e.item.endDateIso,
    );

    // Filtered entries when a color-key card or chart legend swatch is isolated
    const filtered = isolatedCategory
      ? entries.filter((e) => e.item.category === isolatedCategory)
      : entries;

    // Shared exact overlap calculation matching the chart's Overlap strip
    const startMs = parseIsoUtc(periodStartIso);
    const endMs = parseIsoUtc(periodEndIso) + DAY_MS;
    const overlapIntervals: ActiveOverlapInterval[] = filtered.map((e) => ({
      startMs: parseIsoUtc(e.item.startDateIso),
      endMs: parseIsoUtc(e.item.endDateIso) + DAY_MS,
      planet: e.item.planet,
      isCaution:
        e.item.category === 'caution' ||
        e.item.category === 'watchful' ||
        Boolean(e.item.isBreakthrough),
      isFortune: e.item.category === 'fortune',
    }));
    const overlapSegments = computeOverlapSegments(overlapIntervals, startMs, endMs)
      .sort((a, b) => {
        if (b.planetCount !== a.planetCount) return b.planetCount - a.planetCount;
        if (a.hasCollision !== b.hasCollision) return a.hasCollision ? -1 : 1;
        return b.widthPct - a.widthPct;
      })
      .slice(0, 4);

    // Split filtered entries into multi-day standout highlights vs short 1-day shifts
    const chronological = [...filtered].sort((a, b) => {
      if (a.item.startDateIso !== b.item.startDateIso) {
        return a.item.startDateIso.localeCompare(b.item.startDateIso);
      }
      return (b.item.durationDays ?? 1) - (a.item.durationDays ?? 1);
    });

    const highlights = chronological.filter((e) => e.isHighlight);
    const shortDailyEntries = chronological.filter((e) => !e.isHighlight);
    const mergedStretches = mergeDailyShifts(shortDailyEntries);

    // Pick standout deduplicated dates for the quick "How to Navigate" checklist
    const bestDates = dedupeChecklistDates(
      entries
        .filter((e) => e.item.category === 'fortune')
        .sort((a, b) => (b.item.durationDays ?? 1) - (a.item.durationDays ?? 1)),
      3,
    );
    const carefulDates = dedupeChecklistDates(
      entries
        .filter((e) => e.item.category === 'caution' || e.item.category === 'watchful')
        .sort((a, b) => {
          if (a.item.category !== b.item.category) return a.item.category === 'caution' ? -1 : 1;
          return (b.item.durationDays ?? 1) - (a.item.durationDays ?? 1);
        }),
      3,
    );
    const pivotDates = dedupeChecklistDates(
      entries
        .filter((e) => e.item.category === 'turning')
        .sort((a, b) => (b.item.durationDays ?? 1) - (a.item.durationDays ?? 1)),
      3,
    );

    // Prioritize active-now, breakthrough/longest, and upcoming highlights when capping at 8
    const orderedHighlights = [...highlights].sort((a, b) => {
      const aNow = transitDate >= a.item.startDateIso && transitDate <= a.item.endDateIso ? 1 : 0;
      const bNow = transitDate >= b.item.startDateIso && transitDate <= b.item.endDateIso ? 1 : 0;
      if (aNow !== bNow) return bNow - aNow;
      if (Boolean(a.item.isBreakthrough) !== Boolean(b.item.isBreakthrough)) {
        return a.item.isBreakthrough ? -1 : 1;
      }
      const aFuture = a.item.endDateIso >= transitDate ? 1 : 0;
      const bFuture = b.item.endDateIso >= transitDate ? 1 : 0;
      if (aFuture !== bFuture) return bFuture - aFuture;
      return a.item.startDateIso.localeCompare(b.item.startDateIso);
    });
    const visibleHighlights =
      showAllHighlights || orderedHighlights.length <= MAX_DEFAULT_HIGHLIGHTS
        ? orderedHighlights
        : orderedHighlights.slice(0, MAX_DEFAULT_HIGHLIGHTS);

    return {
      counts,
      total,
      headlineTone,
      overviewParagraph,
      activeNow,
      overlapSegments,
      chronological,
      highlights: orderedHighlights,
      visibleHighlights,
      mergedStretches,
      shortDailyCount: shortDailyEntries.length,
      bestDates,
      carefulDates,
      pivotDates,
    };
  }, [entries, periodStartIso, periodEndIso, transitDate, isolatedCategory, showAllHighlights]);

  const toggleCategory = (cat: TimelineCategory) => {
    if (!onIsolatedCategoryChange) return;
    onIsolatedCategoryChange(isolatedCategory === cat ? null : cat);
  };

  const handleSaveCalendar = (title: string, description: string, startDate: string, endDate: string) => {
    downloadIcsEvent({ title, description, startDate, endDate });
  };

  const activeNowHasPositive = summary.activeNow.some((e) => e.item.category === 'fortune');
  const activeNowHasCaution = summary.activeNow.some(
    (e) =>
      e.item.category === 'caution' ||
      e.item.category === 'watchful' ||
      Boolean(e.item.isBreakthrough),
  );
  const priorityActiveNow = useMemo(() => {
    if (summary.activeNow.length === 0) return null;
    const rank = (e: SimpleTimelineEntry) =>
      e.item.category === 'caution'
        ? 0
        : e.item.isBreakthrough
          ? 1
          : e.item.category === 'watchful'
            ? 2
            : e.item.category === 'turning'
              ? 3
              : 4;
    return [...summary.activeNow].sort((a, b) => {
      const rDiff = rank(a) - rank(b);
      if (rDiff !== 0) return rDiff;
      return (b.item.durationDays ?? 1) - (a.item.durationDays ?? 1);
    })[0];
  }, [summary.activeNow]);

  return (
    <div className="space-y-5">
      {/* 1. Active Right Now Spotlight */}
      {summary.activeNow.length > 0 && (
        <section
          aria-label={`Active timing windows on ${formatFriendlyDate(transitDate)}`}
          className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl border-l-4 border-l-[var(--accent-primary)] p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Active on {formatFriendlyDate(transitDate)}
              </h4>
            </div>
            <div className="flex items-center gap-2">
              {canJumpToday && (
                <button
                  type="button"
                  onClick={() => onJumpToDate?.(todayIso)}
                  className="px-2 py-0.5 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                >
                  Jump to Today
                </button>
              )}
              <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                {activeNowHasPositive && activeNowHasCaution
                  ? 'Mixed Energy'
                  : activeNowHasPositive
                    ? 'Supportive Day'
                    : activeNowHasCaution
                      ? 'Take It Steady'
                      : 'Turning Point'}
              </span>
            </div>
          </div>

          <p className="text-sm text-[var(--text-body)] leading-relaxed">
            {summary.activeNow.length === 1
              ? `${summary.activeNow[0].friendlyTitle} is active right now, focusing on ${summary.activeNow[0].lifeArea}.`
              : `${summary.activeNow.length} influences are active right now: ${summary.activeNow
                  .slice(0, 3)
                  .map((e) => e.friendlyTitle)
                  .join(', ')}${summary.activeNow.length > 3 ? ` +${summary.activeNow.length - 3} more` : ''}.`}{' '}
            {activeNowHasPositive && activeNowHasCaution
              ? 'Move forward selectively on high-value priorities while slowing down on risky decisions or spending.'
              : priorityActiveNow?.practicalAdvice}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {summary.activeNow.slice(0, 5).map((e) => (
              <span
                key={`now-${e.item.id}`}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${categoryBadgeStyle(
                  e.item.category,
                  e.item.isBreakthrough,
                )}`}
              >
                {e.item.planet}: {e.friendlyTitle}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* 2. Overall Period Interpretation + Clickable Color-Key Filters */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <h4 className="font-display text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              What This Timeline Means for You
            </h4>
            <p className="text-xs text-[var(--text-muted)]">
              Plain-English reading of {formatDateSpan(periodStartIso, periodEndIso)}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
            {summary.headlineTone}
          </span>
        </div>

        <p className="text-sm text-[var(--text-body)] leading-relaxed">{summary.overviewParagraph}</p>

        {/* Clickable color-key count summary synced to the chart legend */}
        {summary.total > 0 && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  {
                    cat: 'fortune' as TimelineCategory,
                    label: 'Supportive Windows',
                    count: summary.counts.fortune,
                    sub:
                      summary.counts.breakthrough > 0
                        ? `${summary.counts.breakthrough} with initial friction`
                        : null,
                    box: 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)]',
                    txt: 'text-[var(--tone-positive)]',
                  },
                  {
                    cat: 'turning' as TimelineCategory,
                    label: 'Turning Points',
                    count: summary.counts.turning,
                    sub: null,
                    box: 'border-[var(--accent-border)] bg-[var(--accent-wash)]',
                    txt: 'text-[var(--accent-primary)]',
                  },
                  {
                    cat: 'watchful' as TimelineCategory,
                    label: 'Watchful Stretches',
                    count: summary.counts.watchful,
                    sub: null,
                    box: 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]',
                    txt: 'text-[var(--tone-warning)]',
                  },
                  {
                    cat: 'caution' as TimelineCategory,
                    label: 'Caution Stretches',
                    count: summary.counts.caution,
                    sub: null,
                    box: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]',
                    txt: 'text-[var(--tone-danger)]',
                  },
                ]
              ).map((card) => {
                const isSelected = isolatedCategory === card.cat;
                const isDimmed = isolatedCategory !== null && !isSelected;
                return (
                  <button
                    key={card.cat}
                    type="button"
                    disabled={card.count === 0 || !onIsolatedCategoryChange}
                    aria-pressed={isSelected}
                    onClick={() => toggleCategory(card.cat)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-all ${card.box} ${
                      isSelected ? 'ring-2 ring-[var(--accent-primary)]' : ''
                    } ${isDimmed ? 'opacity-45' : ''} ${
                      card.count > 0 && onIsolatedCategoryChange
                        ? 'cursor-pointer hover:brightness-110'
                        : 'cursor-default'
                    }`}
                  >
                    <div className={`text-[11px] font-medium ${card.txt}`}>{card.label}</div>
                    <div className="text-lg font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {card.count}
                    </div>
                    {card.sub && (
                      <div className="text-[10px] text-[var(--accent-primary)] mt-0.5">
                        {card.sub}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            {isolatedCategory !== null && onIsolatedCategoryChange && (
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>Filtering both chart and guide by selected type.</span>
                <button
                  type="button"
                  onClick={() => onIsolatedCategoryChange(null)}
                  className="font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Show all windows
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. How to Navigate This Period (Actionable Checklist) */}
      {summary.total > 0 && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-3.5">
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            How to Navigate These Dates
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--tone-positive-border)] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--tone-positive)]">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Best Dates to Move Forward
              </div>
              {summary.bestDates.length === 0 ? (
                <p className="text-[var(--text-muted)]">No standout green windows in this span—focus on steady consistency.</p>
              ) : (
                <ul className="space-y-1.5 text-[var(--text-body)]">
                  {summary.bestDates.map((e) => (
                    <li key={`best-${e.item.id}`} className="flex items-start justify-between gap-2">
                      <span>
                        {formatDateSpan(e.item.startDateIso, e.item.endDateIso)}{' '}
                        <span className="text-[10px] text-[var(--text-muted)]">
                          ({e.item.planet}{e.item.isBreakthrough ? ' · w/ friction' : ''})
                        </span>
                      </span>
                      {onJumpToDate && (
                        <button
                          type="button"
                          onClick={() => onJumpToDate(e.item.peakDateIso)}
                          className="text-[11px] text-[var(--accent-primary)] hover:underline shrink-0"
                        >
                          View
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-primary)]">
                <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Dates to Stay Flexible
              </div>
              {summary.pivotDates.length === 0 ? (
                <p className="text-[var(--text-muted)]">No major pivot bars appear here—plans can follow a familiar track.</p>
              ) : (
                <ul className="space-y-1.5 text-[var(--text-body)]">
                  {summary.pivotDates.map((e) => (
                    <li key={`pivot-${e.item.id}`} className="flex items-start justify-between gap-2">
                      <span>
                        {formatDateSpan(e.item.startDateIso, e.item.endDateIso)}{' '}
                        <span className="text-[10px] text-[var(--text-muted)]">({e.item.planet})</span>
                      </span>
                      {onJumpToDate && (
                        <button
                          type="button"
                          onClick={() => onJumpToDate(e.item.peakDateIso)}
                          className="text-[11px] text-[var(--accent-primary)] hover:underline shrink-0"
                        >
                          View
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--tone-danger-border)] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--tone-danger)]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Dates to Slow Down &amp; Double-Check
              </div>
              {summary.carefulDates.length === 0 ? (
                <p className="text-[var(--text-muted)]">No heavy caution stretches show up—just keep normal balance.</p>
              ) : (
                <ul className="space-y-1.5 text-[var(--text-body)]">
                  {summary.carefulDates.map((e) => (
                    <li key={`care-${e.item.id}`} className="flex items-start justify-between gap-2">
                      <span>
                        {formatDateSpan(e.item.startDateIso, e.item.endDateIso)}{' '}
                        <span className="text-[10px] text-[var(--text-muted)]">({e.item.planet})</span>
                      </span>
                      {onJumpToDate && (
                        <button
                          type="button"
                          onClick={() => onJumpToDate(e.item.peakDateIso)}
                          className="text-[11px] text-[var(--accent-primary)] hover:underline shrink-0"
                        >
                          View
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 4. Standout Overlapping Dates (EXACT match with chart's Overlap strip) */}
      {summary.overlapSegments.length > 0 && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-3.5">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Standout Overlapping Dates
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Exact match with the top <span className="font-mono text-[var(--text-primary)]">Overlap</span> bar in the graph where several influences act together.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {summary.overlapSegments.map((seg) => {
              const toneLabel = seg.hasCollision
                ? 'Mixed (Opportunity + Caution)'
                : `${seg.planetCount} Influences Together`;
              const explanation = seg.hasCollision
                ? `Several influences (${seg.planets.join(', ')}) overlap here, blending real opportunities with reasons to move carefully. Great for thoughtful progress—avoid skipping double-checks.`
                : `Multiple influences (${seg.planets.join(', ')}) line up across these dates, bringing stronger focus and noticeable movement.`;
              return (
                <article
                  key={seg.id}
                  className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                      {formatDateSpan(seg.startIso, seg.endIso)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                        seg.hasCollision
                          ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                          : 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                      }`}
                    >
                      {toneLabel}
                    </span>
                  </div>
                  <p className="text-[var(--text-body)] leading-relaxed">{explanation}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-0.5">
                    {onJumpToDate && (
                      <button
                        type="button"
                        onClick={() => onJumpToDate(seg.startIso)}
                        className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        Jump to {formatFriendlyDate(seg.startIso)} →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveCalendar(
                          `Key Overlap: ${toneLabel}`,
                          explanation,
                          seg.startIso,
                          seg.endIso,
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <CalendarPlus className="w-3 h-3" aria-hidden="true" />
                      Add to Calendar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Key Multi-Day Highlights + Merged Short Daily Shifts (No 51-card wall!) */}
      {summary.chronological.length > 0 && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Key Highlights &amp; Daily Rhythm
              </h4>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Multi-day themes shown in full, with consecutive 1-day shifts grouped cleanly so the guide stays easy to scan.
              </p>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {summary.highlights.length} highlight{summary.highlights.length === 1 ? '' : 's'}
              {summary.shortDailyCount > 0 ? ` · ${summary.shortDailyCount} short shift${summary.shortDailyCount === 1 ? '' : 's'}` : ''}
            </span>
          </div>

          {/* Multi-Day Standout Cards (capped at 8 by default for long Mahadashas) */}
          {summary.visibleHighlights.length > 0 && (
            <div className="space-y-2.5">
              {summary.visibleHighlights.map((entry) => {
                const { item } = entry;
                const isHighlighted = highlightedId === item.id;
                const isCurrentDate = transitDate >= item.startDateIso && transitDate <= item.endDateIso;
                return (
                  <article
                    key={`simple-${item.id}`}
                    id={`simple-window-${item.id}`}
                    onMouseEnter={() => onHighlightChange?.(item.id)}
                    onMouseLeave={() => onHighlightChange?.(null)}
                    className={`rounded-xl border p-4 space-y-2 transition-colors scroll-mt-24 ${
                      isHighlighted
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-wash)]/40'
                        : isCurrentDate
                          ? 'border-[var(--accent-border)] bg-[var(--bg-subtle)]'
                          : 'border-[var(--border-faint)] bg-[var(--bg-subtle)]/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {entry.friendlyTitle}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${categoryBadgeStyle(
                              item.category,
                              item.isBreakthrough,
                            )}`}
                          >
                            {entry.friendlyType}
                          </span>
                          {isCurrentDate && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              Active now
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {formatDateSpan(item.startDateIso, item.endDateIso)}
                          {item.durationDays && item.durationDays > 1 ? ` · ${item.durationDays} days` : ' · 1 day'}
                          {' · '}
                          <span className="text-[var(--text-body)]">{item.planet}</span> ({entry.lifeArea})
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveCalendar(
                              `${entry.friendlyTitle} (${item.planet})`,
                              `${entry.whatToExpect}\n\nAdvice: ${entry.practicalAdvice}`,
                              item.startDateIso,
                              item.endDateIso,
                            )
                          }
                          aria-label={`Add ${entry.friendlyTitle} to calendar`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-primary)] whitespace-nowrap"
                        >
                          <CalendarPlus className="w-3 h-3" aria-hidden="true" />
                          .ics
                        </button>
                        {onJumpToDate && (
                          <button
                            type="button"
                            onClick={() => onJumpToDate(item.peakDateIso)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)] whitespace-nowrap"
                          >
                            Peak: {formatFriendlyDate(item.peakDateIso)}
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs sm:text-[13px] text-[var(--text-body)] leading-relaxed">
                      {entry.whatToExpect}
                    </p>

                    <p className="text-xs text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-faint)] rounded-lg px-3 py-2 leading-relaxed">
                      <span className="font-semibold text-[var(--accent-primary)] mr-1.5">Advice:</span>
                      {entry.practicalAdvice}
                    </p>
                  </article>
                );
              })}
              {summary.highlights.length > MAX_DEFAULT_HIGHLIGHTS && (
                <button
                  type="button"
                  aria-expanded={showAllHighlights}
                  onClick={() => setShowAllHighlights((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline pt-1"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${showAllHighlights ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                  {showAllHighlights
                    ? 'Show fewer highlights'
                    : `Show all ${summary.highlights.length} highlights`}
                </button>
              )}
            </div>
          )}

          {/* Merged Consecutive 1-Day Shifts */}
          {summary.mergedStretches.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--border-faint)]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Short Daily Shifts (Grouped)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {summary.mergedStretches.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)]">
                        {formatDateSpan(st.startDateIso, st.endDateIso)}{' '}
                        <span className="text-[10px] font-normal text-[var(--text-muted)]">
                          · {st.planets.join(', ')}
                        </span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${categoryBadgeStyle(
                          st.category,
                        )}`}
                      >
                        {st.count > 1 ? `${st.count} ${st.friendlyType}` : st.friendlyType}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-snug">{st.summary}</p>
                    {onJumpToDate && (
                      <button
                        type="button"
                        onClick={() => onJumpToDate(st.peakDateIso)}
                        className="text-[10px] font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        Inspect {formatFriendlyDate(st.peakDateIso)} →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Collapsible Full Window-by-Window List */}
          {summary.shortDailyCount > 0 && (
            <div className="pt-2 border-t border-[var(--border-faint)]">
              <button
                type="button"
                aria-expanded={showAllWindows}
                onClick={() => onToggleShowAllWindows(!showAllWindows)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showAllWindows ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
                {showAllWindows
                  ? 'Hide individual short-shift cards'
                  : `Show all ${summary.shortDailyCount} individual short shifts`}
              </button>

              {showAllWindows && (
                <div className="space-y-2 mt-3">
                  {summary.chronological
                    .filter((e) => !e.isHighlight)
                    .map((entry) => {
                      const { item } = entry;
                      const isHighlighted = highlightedId === item.id;
                      return (
                        <article
                          key={`daily-${item.id}`}
                          id={`simple-window-${item.id}`}
                          onMouseEnter={() => onHighlightChange?.(item.id)}
                          onMouseLeave={() => onHighlightChange?.(null)}
                          className={`rounded-xl border p-3 space-y-1 text-xs scroll-mt-24 transition-colors ${
                            isHighlighted
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-wash)]/40'
                              : 'border-[var(--border-faint)] bg-[var(--bg-subtle)]/70'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[var(--text-primary)]">
                                {entry.friendlyTitle}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${categoryBadgeStyle(
                                  item.category,
                                  item.isBreakthrough,
                                )}`}
                              >
                                {entry.friendlyType}
                              </span>
                              <span className="text-[var(--text-muted)]">
                                {formatDateSpan(item.startDateIso, item.endDateIso)} · {item.planet}
                              </span>
                            </div>
                            {onJumpToDate && (
                              <button
                                type="button"
                                onClick={() => onJumpToDate(item.peakDateIso)}
                                className="text-[10px] font-medium text-[var(--accent-primary)] hover:underline"
                              >
                                View
                              </button>
                            )}
                          </div>
                          <p className="text-[var(--text-body)] leading-relaxed">{entry.whatToExpect}</p>
                        </article>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Subtle Pro-mode discoverability note */}
      <p className="text-[11px] text-center text-[var(--text-muted)] pt-1">
        Showing the simplified visual timeline and plain-English guide. Switch to{' '}
        <strong className="text-[var(--text-body)]">Pro mode</strong> for sensitive-band tables, Live Gochara transits, degree ranges, Ashtakavarga, and full classical BPHS analysis.
      </p>
    </div>
  );
};
