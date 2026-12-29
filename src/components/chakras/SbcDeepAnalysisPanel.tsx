import React, { useEffect, useState } from 'react';
import { Activity, Compass, Sparkles, Star, Type, Zap } from 'lucide-react';
import type {
  CalculationResult,
  SarvatobhadraDeepAnalysis,
  SbcDomainForecast,
  SbcSensitiveStarEval,
  SbcSwaraAnalysis,
} from '../../shared/types';
import { useExperienceMode } from '../../utils/experienceMode';
import {
  personalizeLifeDomain,
  personalizeSensitiveStar,
  type ActiveDashaSummary,
} from './sbcPersonalizer';

const PLAIN_STAR_META: Record<
  string,
  {
    title: string;
    meaning: string;
    positiveDetail: string;
    negativeDetail: string;
    mixedDetail: string;
    clearDetail: string;
  }
> = {
  janma: {
    title: 'Personal Energy & New Starts',
    meaning: 'This area reflects your overall mood, physical vitality, confidence, and how smoothly new personal plans begin.',
    positiveDetail:
      'You are likely to feel more energized, clear-headed, and supported in things you start for yourself. People tend to respond warmly to your presence, making it easier to move forward on personal goals without dragging resistance.',
    negativeDetail:
      'You may notice lower stamina, impatience, restlessness, or small delays when pushing personal plans ahead. Minor stress can feel heavier than usual, so it helps to slow down rather than forcing quick answers.',
    mixedDetail:
      'There is real momentum available for personal goals, yet it comes with moments of fatigue or second-guessing. Steady pacing and clear priorities help you capture the upside while keeping stress manageable.',
    clearDetail:
      'This personal area is quiet and steady right now. Your energy, mood, and momentum follow your everyday habits and ongoing commitments without sudden highs or lows.',
  },
  karma: {
    title: 'Career, Work & Recognition',
    meaning: 'This area shapes your job responsibilities, reputation at work, approvals, and progress toward career goals.',
    positiveDetail:
      'Doors open more easily for recognition, new responsibilities, smoother teamwork, and positive attention from managers or clients. Important work you deliver now is more likely to be noticed and rewarded.',
    negativeDetail:
      'Work can feel heavier with closer scrutiny, shifting expectations, delayed sign-offs, or friction with decision-makers. Double-check details and stay calm in tough meetings rather than reacting defensively.',
    mixedDetail:
      'Career visibility is high — meaningful growth opportunities arrive right alongside tighter accountability and higher expectations. Clear communication and reliable follow-through let you turn pressure into advancement.',
    clearDetail:
      'No strong push or pull is activating your career area right now. Work progresses steadily based on your consistent effort and existing plans.',
  },
  sanghatika: {
    title: 'Alliances, Teamwork & Partnerships',
    meaning: 'This area governs close partnerships, collaborators, professional networks, and the people you rely on.',
    positiveDetail:
      'Collaboration flows more naturally — allies, clients, and teammates are more willing to cooperate, share support, and meet you halfway. Joint projects and networking conversations tend to yield real progress.',
    negativeDetail:
      'Expect possible misunderstandings, mismatched expectations, or lukewarm follow-through from peers or partners. Avoid assuming everyone is on the same page — spell out roles and timelines clearly.',
    mixedDetail:
      'Partnerships bring genuine value and fresh ideas, though small disagreements about responsibilities or timing can pop up. Honest check-ins keep collaborations productive.',
    clearDetail:
      'Your partnerships and social circle sit in a calm, neutral phase. Relationships continue on their usual footing without unexpected shifts.',
  },
  samudayika: {
    title: 'Big Turning Points & Cumulative Progress',
    meaning: 'This area highlights times when multiple efforts come together to create larger breakthroughs or sudden shifts in direction.',
    positiveDetail:
      'Past patience and steady work begin paying off together. Supportive openings can bring welcome financial relief, stronger long-term positioning, or a noticeable step forward that improves several areas of life at once.',
    negativeDetail:
      'Plans can shift unexpectedly, bringing surprise expenses, rescheduled milestones, or sudden detours that test your flexibility. Keeping time and money buffers ready makes it much easier to adapt smoothly.',
    mixedDetail:
      'Important developments are stirring — promising breaks appear alongside moments that ask you to reorganize plans quickly. Stay adaptable and lock in concrete gains as they show up.',
    clearDetail:
      'No major turning-point pressure is active right now. Progress accumulates quietly through steady day-to-day execution.',
  },
  adhana: {
    title: 'Stamina, Recovery & Home Wellbeing',
    meaning: 'This area reflects your underlying physical resilience, digestion, rest, and overall comfort at home.',
    positiveDetail:
      'Your body tends to recover more smoothly, daily routines feel easier to sustain, and home life carries a steadier sense of comfort. This is a great stretch to build healthier sleep, exercise, or eating habits.',
    negativeDetail:
      'Physical reserves can dip more easily — tiredness, disrupted sleep, digestive sensitivity, or family health needs deserve extra attention. Pushing through late nights is likely to backfire right now.',
    mixedDetail:
      'Energy fluctuates between productive stretches and sudden tiredness. Balanced meals, regular rest, and addressing minor health signals early keep you feeling grounded.',
    clearDetail:
      'Your stamina and household wellbeing are stable and unhurried. Simple everyday routines are enough to keep you feeling well.',
  },
  vainashika: {
    title: 'Caution Zone, Risk & Unexpected Losses',
    meaning: 'This area signals where carelessness, disputes, travel snags, or hurried decisions can cause avoidable setbacks.',
    positiveDetail:
      'Helpful protection acts as a safety net right now, softening potential hassles and making it easier to resolve lingering obligations, bills, or disagreements before they grow larger.',
    negativeDetail:
      'This is an important reminder to slow down and stay alert. Avoid risky bets, heated arguments, rushed driving, or signing unclear agreements — checking fine print carefully protects both your money and peace of mind.',
    mixedDetail:
      'A mix of protection and sensitivity is active here: problems are avoidable, yet shortcuts or careless mistakes can still create friction. Stay methodical and double-check important commitments.',
    clearDetail:
      'No heightened risk signal is active in this area right now. Normal common-sense precautions are plenty to keep things running smoothly.',
  },
  manasa: {
    title: 'Mental Peace, Focus & Emotional Balance',
    meaning: 'This area reflects how calm, clear, and emotionally steady your mind feels day to day.',
    positiveDetail:
      'Thoughts feel more organized and calmer, making it easier to concentrate, sleep deeply, solve tricky problems, and trust your judgment without needless worry.',
    negativeDetail:
      'Overthinking, mental clutter, restless sleep, or taking small setbacks too personally can creep in. Stepping away from noise and simplifying your daily list brings noticeable relief.',
    mixedDetail:
      'Your mind is sharp and creative, though busy days can drain your patience quickly. Quiet breaks help you keep perspective and make thoughtful decisions.',
    clearDetail:
      'Your mental and emotional backdrop is quiet and balanced. Focus and rest stay largely shaped by your everyday schedule and habits.',
  },
  abhisheka: {
    title: 'Honors, Confidence & Breakthrough Wins',
    meaning: 'This area governs proud milestones, leadership recognition, promotions, and moments when your work earns visible respect.',
    positiveDetail:
      'A standout period for stepping forward with confidence — public praise, leadership opportunities, key approvals, or long-awaited breakthroughs are much easier to earn right now.',
    negativeDetail:
      'Status and ego can feel tested through unfair criticism, delayed credit, or tough feedback from higher-ups. Letting calm, consistent results speak for you protects your standing far better than arguing.',
    mixedDetail:
      'Strong visibility is on your side, though staying humble and well-prepared matters just as much as boldness. Earn trust through steady delivery to turn attention into lasting respect.',
    clearDetail:
      'No unusual spotlight is sitting on recognition or honors right now. Keep building your track record steadily behind the scenes.',
  },
  lagna: {
    title: 'Body, Presence & Direct Life Path',
    meaning: 'This area mirrors your physical body, outward energy, and how directly everyday events affect your personal path.',
    positiveDetail:
      'You come across more clearly and feel better aligned with your surroundings. Direct meetings, self-initiated moves, and personal decisions flow with less resistance.',
    negativeDetail:
      'Physical tension, fatigue, or friction in face-to-face dealings can show up more often. Pace your schedule, protect personal downtime, and stay grounded in practical steps.',
    mixedDetail:
      'Personal drive is strong, yet pushing non-stop can bring quick burnout. Balance assertive action with honest rest so you stay steady.',
    clearDetail:
      'Your personal path and physical presence sit on an even keel right now without strong external pressure.',
  },
  surya: {
    title: 'Authority, Government & Elder Support',
    meaning: 'This area covers willpower, confidence, official approvals, bosses, institutions, and relationships with fathers or elders.',
    positiveDetail:
      'Support from senior figures, mentors, or official bodies flows more smoothly. It is a helpful time for applications, approvals, leadership decisions, and strengthening confidence.',
    negativeDetail:
      'Expect extra care with bosses, government or legal paperwork, or health and comfort concerns around elders or father figures. Stay patient, respectful, and thorough with official filings.',
    mixedDetail:
      'Official matters and leadership duties are active — constructive outcomes come through careful preparation, patience with hierarchy, and clear documentation.',
    clearDetail:
      'Matters linked to authority, institutions, and elders are calm and uncomplicated right now.',
  },
  rashi_lord: {
    title: 'Emotional Resilience & Inner Shielding',
    meaning: 'This area reflects how well your mind and emotions cushion outside pressure during busy or demanding stretches.',
    positiveDetail:
      'Your inner resilience feels steady and well-protected right now, helping you absorb setbacks calmly and recover confidence quickly.',
    negativeDetail:
      'Emotional buffering is slightly thinner than usual, so small frustrations or stressful news can linger longer. Quiet routines and good rest help keep your balance.',
    mixedDetail:
      'Inner steadiness alternates between calm grounding and brief sensitivity. Keeping healthy boundaries helps you stay centered.',
    clearDetail:
      'Your emotional resilience is calm and unobstructed right now, following your usual daily rhythm.',
  },
};

function getPlainStatusLabel(status: SbcSensitiveStarEval['status']): string {
  switch (status) {
    case 'Protected (Shubha)':
      return 'Supportive';
    case 'Afflicted (Papa)':
      return 'Needs Care';
    case 'Mixed Vedha':
      return 'Mixed';
    default:
      return 'Calm';
  }
}

function getPlainSensitiveStarCard(st: SbcSensitiveStarEval): {
  title: string;
  meaning: string;
  statusLabel: string;
  prediction: string;
} {
  const meta = PLAIN_STAR_META[st.id] ?? {
    title: st.role,
    meaning: `This area focuses on ${st.lifeDomain}.`,
    positiveDetail: 'Supportive influences help this area move forward more smoothly right now.',
    negativeDetail: 'Challenging influences ask for patience, careful planning, and steadier pacing here.',
    mixedDetail: 'Both supportive and challenging energies are active here, calling for balanced judgment.',
    clearDetail: 'This area is calm and steady right now without strong active pressure.',
  };

  const leadParts: string[] = [];
  if (st.directOccupants.length > 0) {
    leadParts.push(
      st.directOccupants.length > 1
        ? 'Multiple strong, direct influences are sitting right on this area at the moment, making its themes extra noticeable in your everyday life.'
        : 'A strong, direct influence is sitting right on this area at the moment, making its themes extra noticeable in your everyday life.',
    );
  } else if (st.beneficVedha.length > 0 || st.maleficVedha.length > 0) {
    const hasBen = st.beneficVedha.length > 0;
    const hasMal = st.maleficVedha.length > 0;
    if (hasBen && hasMal) {
      leadParts.push(
        'Both helpful, supportive energy and testing, demanding pressure are reaching this area at the same time.',
      );
    } else if (hasBen) {
      leadParts.push('Helpful, supportive energy is flowing steadily into this area right now.');
    } else if (hasMal) {
      leadParts.push('Testing, demanding energy is focused on this area right now.');
    }
  }

  const body =
    st.status === 'Protected (Shubha)'
      ? meta.positiveDetail
      : st.status === 'Afflicted (Papa)'
        ? meta.negativeDetail
        : st.status === 'Mixed Vedha'
          ? meta.mixedDetail
          : meta.clearDetail;

  // Add plain-English pacing hint (zero Sanskrit words, zero planet names)
  const hasStn = st.directOccupants.some((o) => o.motionState.startsWith('Stambhana')) ||
    st.beneficVedha.some((s) => s.includes('Stambhana')) ||
    st.maleficVedha.some((s) => s.includes('Stambhana'));
  const hasRetro = st.directOccupants.some((o) => o.motionState.startsWith('Vakra')) ||
    st.beneficVedha.some((s) => s.includes('Vakra')) ||
    st.maleficVedha.some((s) => s.includes('Vakra'));
  const pacingHint = hasStn
    ? ' Timing feels sharp and decisive right now, locking events in quickly.'
    : hasRetro
      ? ' Results here may arrive indirectly — after a pause, delay, or second attempt.'
      : '';
  const multiStrikeHint = st.prediction.includes('Multi-Latta Red Flag')
    ? ' Multiple cautionary timing signals overlap on this exact area right now — slow down and double-check decisions.'
    : '';
  const extraSimpleNotes: string[] = [];
  if (st.prediction.includes('Gandanta alert')) {
    extraSimpleNotes.push('Transitions here feel extra sharp and unpredictable right now.');
  }
  if (st.prediction.includes('Trishula caution')) {
    extraSimpleNotes.push('Seasonal caution pressure also touches this theme.');
  }
  if (st.prediction.includes('Kota inner-fort alert')) {
    extraSimpleNotes.push('Inner resilience feels thinner right now — prioritize rest and calm pacing.');
  }
  if (st.prediction.includes('Navamsha exact pada')) {
    extraSimpleNotes.push('Timing is unusually precise here — small choices carry outsized weight.');
  }
  const extraStr = extraSimpleNotes.length > 0 ? ` ${extraSimpleNotes.join(' ')}` : '';

  return {
    title: meta.title,
    meaning: meta.meaning,
    statusLabel: getPlainStatusLabel(st.status),
    prediction: (leadParts.length > 0 ? `${leadParts.join(' ')} ${body}` : body) + pacingHint + multiStrikeHint + extraStr,
  };
}

function getPlainDomainPrediction(df: SbcDomainForecast): string {
  const isQuiet = df.keyTriggers.length === 0;
  if (isQuiet) {
    return `No strong shifts are highlighting ${df.domainTitle.toLowerCase()} right now — things continue smoothly based on your ongoing efforts and routines.`;
  }
  const positive = df.outlook === 'Favorable' || df.outlook === 'Supportive';
  const negative = df.outlook === 'Caution' || df.outlook === 'Watchful';

  let base = '';
  switch (df.id) {
    case 'career':
      base = positive
        ? 'A strong window for recognition, leadership opportunities, visible progress, and positive support from seniors or decision-makers.'
        : negative
          ? 'Expect closer scrutiny, shifting priorities, slower approvals, or extra friction at work if you push too hard right now.'
          : 'Opportunities and visibility arrive alongside higher accountability. Following through cleanly turns pressure into lasting progress.';
      break;
    case 'wealth':
      base = positive
        ? 'Smooth conditions for cash flow, constructive financial agreements, and getting good value from thoughtful purchases or investments.'
        : negative
          ? 'Watch out for unexpected expenses, delayed payments, budget leaks, or lower returns than hoped.'
          : 'Money moves actively in both directions — earning or settlement opportunities come alongside surprise costs, so spend deliberately.';
      break;
    case 'health':
      base = positive
        ? 'Steadier energy, smoother recovery, and lighter friction in your daily routines.'
        : negative
          ? 'Lower stamina, fatigue, stress, or extra travel sensitivity call for calm pacing and good rest.'
          : 'Balanced physical resilience where consistent sleep, nutrition, and sensible pacing easily offset day-to-day pressure.';
      break;
    case 'relationships':
      base = positive
        ? 'Warmth at home, smoother partnerships, helpful allies, and easier conversations or reconciliation.'
        : negative
          ? 'Minor friction at home or mismatched expectations with partners and peers may surface — stay patient and listen first.'
          : 'An active period socially and at home: meaningful connection comes easily when expectations stay clear and honest.';
      break;
    case 'mind':
      base = positive
        ? 'Clear thinking, creative focus, better rest, and calm, grounded confidence.'
        : negative
          ? 'Overthinking, restlessness, mental fatigue, or dwelling on small setbacks can build up if your schedule is too crowded.'
          : 'Mental energy shifts day to day — quiet focus brings sharp insight, while packed schedules can drain you quickly.';
      break;
    case 'reputation':
      base = positive
        ? 'Smooth public perception, lower risk of disputes, and a supportive climate for announcements, branding, or agreements.'
        : negative
          ? 'Be extra careful with rumors, paperwork, legal or compliance details, and how written messages may be read.'
          : 'Visibility puts extra attention on your words and documents — clarity and precision protect goodwill.';
      break;
  }

  // Surface active specialized rules in plain English (zero planet/nakshatra/sign/Sanskrit words)
  const extra: string[] = [];
  if (df.detailedPrediction.includes('Multi-Latta red flag')) {
    extra.push('Multiple overlapping caution signals hit this area right now — slow down and double-check decisions.');
  }
  if (df.detailedPrediction.includes('Gandanta volatility')) {
    extra.push('Transitions here feel extra sharp and unpredictable right now — stay flexible.');
  }
  if (df.detailedPrediction.includes('Trishula caution')) {
    extra.push('Seasonal caution pressure is also active on this theme.');
  }
  if (df.detailedPrediction.includes('Kota inner-fort alert')) {
    extra.push('Inner resilience runs thinner right now — prioritize rest and calm pacing.');
  }
  if (df.detailedPrediction.includes('Corner-pada long diagonal')) {
    extra.push('A wider ripple effect links visibility, reputation, and major plans together right now.');
  }
  if (df.detailedPrediction.includes('Navamsha exact pada')) {
    extra.push('Timing is unusually precise here — small choices carry outsized weight.');
  }
  if (df.detailedPrediction.includes('Stambhana lock-in')) {
    extra.push('Timing feels sharp and decisive, locking results in quickly.');
  } else if (df.detailedPrediction.includes('Vakra pacing')) {
    extra.push('Results may arrive indirectly — after a pause, delay, or second attempt.');
  }

  return extra.length > 0 ? `${base} ${extra.join(' ')}` : base;
}

function getPlainSwaraSummary(sw: SbcSwaraAnalysis): string {
  const afflicted =
    sw.consonantStatus === 'Afflicted (Papa)' || sw.vowelStatus === 'Afflicted (Papa)';
  const protectedClean = sw.consonantStatus === 'Protected (Shubha)';
  const mixed =
    sw.consonantStatus === 'Mixed Vedha' || sw.vowelStatus === 'Mixed Vedha';

  if (afflicted) {
    return `Your name vibration ("${sw.nameSound}") is going through a sensitive phase — take extra care with public messaging, paperwork, and important commitments linked to your name or brand.`;
  }
  if (protectedClean) {
    return `Your name vibration ("${sw.nameSound}") is well supported right now — a great window for public visibility, announcements, signing agreements, and strengthening your reputation.`;
  }
  if (mixed) {
    return `Your name vibration ("${sw.nameSound}") brings both high visibility and a need for careful wording — double-check tone and written details before sharing.`;
  }
  return `Your name vibration ("${sw.nameSound}") is calm and steady right now — a low-noise backdrop for everyday communication and reputation.`;
}

interface SbcDeepAnalysisPanelProps {
  analysis: SarvatobhadraDeepAnalysis;
  sbcMode: 'natal' | 'transit';
  transitDate: string;
  selectedNakshatraName?: string | null;
  onSelectNakshatra?: (nakshatra28Name: string) => void;
  calcResult?: CalculationResult;
  activeDasha?: ActiveDashaSummary | null;
}

type SbcDeepTab = 'domains' | 'stars' | 'motion' | 'swara';

function toneClasses(
  tone: 'Favorable' | 'Supportive' | 'Mixed' | 'Watchful' | 'Caution' | 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear',
): string {
  switch (tone) {
    case 'Favorable':
    case 'Protected (Shubha)':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Supportive':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Mixed':
    case 'Mixed Vedha':
    case 'Watchful':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    case 'Caution':
    case 'Afflicted (Papa)':
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
    default:
      return 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]';
  }
}

function fmtSigned(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

export const SbcDeepAnalysisPanel: React.FC<SbcDeepAnalysisPanelProps> = ({
  analysis,
  sbcMode,
  transitDate,
  selectedNakshatraName = null,
  onSelectNakshatra,
  calcResult,
  activeDasha = null,
}) => {
  const { isPro, setMode } = useExperienceMode();
  const [activeTab, setActiveTab] = useState<SbcDeepTab>('domains');
  const modeLabel = sbcMode === 'natal' ? 'Natal' : 'Transit';

  useEffect(() => {
    if (!isPro && activeTab === 'motion') {
      setActiveTab('domains');
    }
  }, [isPro, activeTab]);

  const tabs: Array<{
    id: SbcDeepTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number | null;
  }> = isPro
    ? [
        { id: 'domains', label: 'Life Domains', icon: Compass, count: analysis.domainForecasts.length },
        { id: 'stars', label: 'Sensitive Stars', icon: Star, count: analysis.sensitiveStars.length },
        {
          id: 'motion',
          label: 'Motion & Pair Yogas',
          icon: Zap,
          count: analysis.pairCombinations.length || null,
        },
        { id: 'swara', label: 'Swara & Natal Stars', icon: Type, count: analysis.natalPlanetVedha.length },
      ]
    : [
        { id: 'domains', label: 'Life Domains', icon: Compass, count: analysis.domainForecasts.length },
        { id: 'stars', label: 'Sensitive Stars', icon: Star, count: analysis.sensitiveStars.length },
        { id: 'swara', label: 'Name Sound', icon: Type, count: null },
      ];

  const canSpotlight = Boolean(onSelectNakshatra);

  return (
    <section
      aria-label="Detailed Sarvatobhadra Chakra Analysis"
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 border-b border-[var(--border-faint)] pb-3.5">
        <div className="space-y-1">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            Deep {modeLabel} Sarvatobhadra Forecast ({transitDate})
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {isPro
              ? 'Specific predictions using direct occupation (Samyukta), 10 sensitive Tara stars, 6 motion states (Gati), pairwise Vedha yogas, Swara/Akshara vowels, and natal planet stars.'
              : 'Plain-language forecast across six key life areas and your name vibration.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums shrink-0">
          <span className="px-2.5 py-1 rounded-lg border bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)] font-semibold">
            {analysis.overallIntensityLabel}
          </span>
          {isPro && (
            <span
              className={`px-2.5 py-1 rounded-lg border font-semibold ${
                analysis.totalWeightedScore > 0
                  ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                  : analysis.totalWeightedScore < 0
                    ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
              }`}
            >
              Weighted {fmtSigned(analysis.totalWeightedScore)}
            </span>
          )}
        </div>
      </div>

      {/* Direct Occupation Banner (Pro only) */}
      {isPro && analysis.directOccupationsSummary.length > 0 && (
        <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
          <span className="font-semibold uppercase tracking-wider text-[10px] text-[var(--accent-primary)] mr-2">
            Direct Occupation (×1.5 Weight)
          </span>
          {analysis.directOccupationsSummary.join(' · ')}
        </div>
      )}

      {/* Classical Confirmation Strip (Multi-Latta, Trishula & Kota) */}
      {(analysis.multiLattaAlerts?.length || analysis.trishulaConfirmation || analysis.kotaConfirmation) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
          {analysis.kotaConfirmation && (
            <div
              className={`rounded-xl border px-3 py-2 space-y-0.5 ${
                analysis.kotaConfirmation.verdict === 'Well Protected'
                  ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                  : analysis.kotaConfirmation.verdict === 'Alert — Malefics Inside Fort'
                    ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                    : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
              }`}
            >
              <div className="font-mono text-[10px] uppercase tracking-wider font-semibold">
                {isPro ? 'Kota Fortress Check' : 'Protection Shield'}
              </div>
              <div className="text-[var(--text-primary)] leading-snug">
                {isPro
                  ? `${analysis.kotaConfirmation.verdict} — ${analysis.kotaConfirmation.summary}`
                  : analysis.kotaConfirmation.verdict === 'Well Protected'
                    ? 'Strong protective cushion around your core wellbeing right now.'
                    : analysis.kotaConfirmation.verdict === 'Mixed Defense'
                      ? 'Moderate shielding — steady routines keep pressure manageable.'
                      : 'Core protection feels thinner right now — pace stress and rest well.'}
              </div>
            </div>
          )}

          {analysis.trishulaConfirmation && (
            <div
              className={`rounded-xl border px-3 py-2 space-y-0.5 ${
                analysis.trishulaConfirmation.janmaHit
                  ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                  : analysis.trishulaConfirmation.otherHits.length > 0
                    ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                    : 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
              }`}
            >
              <div className="font-mono text-[10px] uppercase tracking-wider font-semibold">
                {isPro ? 'Trishula Solar Check' : 'Seasonal Caution Check'}
              </div>
              <div className="text-[var(--text-primary)] leading-snug">
                {isPro
                  ? analysis.trishulaConfirmation.summary
                  : analysis.trishulaConfirmation.janmaHit
                    ? 'Heightened caution window — avoid impulsive decisions and double-check travel or big steps.'
                    : analysis.trishulaConfirmation.otherHits.length > 0
                      ? 'Mild watchfulness on work and risk areas — stay methodical.'
                      : 'Clear of seasonal caution pressure right now.'}
              </div>
            </div>
          )}

          <div
            className={`rounded-xl border px-3 py-2 space-y-0.5 ${
              (analysis.multiLattaAlerts?.length ?? 0) > 0
                ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-faint)]'
            }`}
          >
            <div className="font-mono text-[10px] uppercase tracking-wider font-semibold">
              {isPro ? 'Multi-Latta Strike Check' : 'Overlapping Caution Check'}
            </div>
            <div className="text-[var(--text-primary)] leading-snug">
              {(analysis.multiLattaAlerts?.length ?? 0) > 0
                ? isPro
                  ? analysis.multiLattaAlerts!.join(' ')
                  : `${analysis.multiLattaAlerts!.length} sensitive area${analysis.multiLattaAlerts!.length > 1 ? 's show' : ' shows'} overlapping caution signals right now — review highlighted cards carefully.`
                : isPro
                  ? 'No 2+ simultaneous Latta strikes on your sensitive stars.'
                  : 'No overlapping red-flag pressure clusters right now.'}
            </div>
          </div>
        </div>
      )}

      {/* Batch B: Corner Pada Long-Diagonal & Navamsha-Level Pada-to-Pada Vedha (Pro only) */}
      {isPro &&
        ((analysis.cornerPadaVedhas?.length ?? 0) > 0 ||
          (analysis.navamshaPadaVedhas?.length ?? 0) > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-[11px]">
            {(analysis.cornerPadaVedhas?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-3.5 py-2.5 space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[var(--accent-primary)]">
                  Corner Pada Long-Diagonal Vedha ({analysis.cornerPadaVedhas!.length})
                </div>
                <ul className="space-y-1 text-[var(--text-primary)]">
                  {analysis.cornerPadaVedhas!.map((cp) => (
                    <li key={`${cp.planet}-${cp.nakshatraName}-${cp.pada}`} className="leading-snug">
                      <span
                        className={
                          cp.nature.startsWith('Shubha')
                            ? 'text-[var(--tone-positive)] font-semibold'
                            : 'text-[var(--tone-danger)] font-semibold'
                        }
                      >
                        {cp.planet}
                      </span>{' '}
                      <span className="text-[var(--text-body)]">— {cp.diagonalNote}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(analysis.navamshaPadaVedhas?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[var(--accent-primary)]">
                  Navamsha (Pada-to-Pada) Front Vedha ({analysis.navamshaPadaVedhas!.length})
                </div>
                <ul className="space-y-1 text-[var(--text-primary)] max-h-36 overflow-y-auto pr-1">
                  {analysis.navamshaPadaVedhas!.map((nv) => (
                    <li key={`${nv.planet}-${nv.sourceLabel}`} className="leading-snug">
                      <span
                        className={
                          nv.nature.startsWith('Shubha')
                            ? 'text-[var(--tone-positive)] font-semibold'
                            : 'text-[var(--tone-danger)] font-semibold'
                        }
                      >
                        {nv.planet}
                      </span>{' '}
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        ({nv.sourceLabel} → {nv.targetLabel})
                      </span>
                      {nv.hitsNatalExactPada && (
                        <span className="ml-1 px-1 py-0 rounded text-[9px] font-mono font-bold bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]">
                          EXACT
                        </span>
                      )}
                      {nv.navamshaSignReceivesVedha && (
                        <span className="ml-1 px-1 py-0 rounded text-[9px] font-mono bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                          D-9+
                        </span>
                      )}
                      <div className="text-[10px] text-[var(--text-muted)]">{nv.note}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

      {/* Sub-Tabs */}
      <div
        role="tablist"
        aria-label="Sarvatobhadra Deep Analysis Sections"
        className="flex flex-wrap items-center gap-1.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`px-1.5 py-0 rounded font-mono text-[10px] ${
                    active
                      ? 'bg-[var(--bg-surface)]/20 text-[var(--accent-ink)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-faint)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: 6 Specific Life-Domain Forecasts */}
      {activeTab === 'domains' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {analysis.domainForecasts.map((df) => {
            const isQuiet = df.keyTriggers.length === 0;
            const personal = personalizeLifeDomain(df, analysis, calcResult, activeDasha);
            return (
              <article
                key={df.id}
                className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
                        {df.domainTitle}
                      </h4>
                      {isPro && personal && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wide border ${
                            personal.priorityTier === 'Highest'
                              ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)] font-bold'
                              : personal.priorityTier === 'High'
                                ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {personal.priorityTier} Priority
                        </span>
                      )}
                      {!isPro && personal?.personalLabelPlain && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wide border bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]">
                          {personal.personalLabelPlain}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isPro && (
                        <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                          {fmtSigned(df.weightedScore)}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                          isQuiet
                            ? 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                            : toneClasses(df.outlook)
                        }`}
                      >
                        {isQuiet ? 'Quiet' : df.outlook}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--text-body)] leading-relaxed">
                    {isPro ? df.detailedPrediction : getPlainDomainPrediction(df)}
                  </p>

                  {personal && (
                    isPro ? (
                      personal.proTags.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {personal.proTags.map((tag, idx) => (
                            <span
                              key={`${df.id}-pt-${idx}`}
                              className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )
                    ) : (
                      <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-faint)] px-3 py-2 text-[11px] text-[var(--text-primary)] leading-relaxed">
                        <span className="font-semibold text-[var(--accent-primary)] mr-1.5">
                          For your chart:
                        </span>
                        {personal.personalParagraphPlain}
                      </div>
                    )
                  )}

                  {isPro && df.keyTriggers.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {df.keyTriggers.map((trig, idx) => (
                        <span
                          key={`${df.id}-t-${idx}`}
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-faint)]"
                        >
                          {trig}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-faint)] rounded-lg px-2.5 py-2 leading-snug">
                  <span className="font-semibold text-[var(--accent-primary)] mr-1.5">Action:</span>
                  {df.actionAdvice}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {/* TAB 2: 10 Classical Sensitive Stars */}
      {activeTab === 'stars' && (
        <div className="space-y-2">
          {canSpotlight && (
            <p className="text-[11px] text-[var(--text-muted)]">
              {isPro
                ? 'Click any star card to select and spotlight its cell on the 9×9 Sarvatobhadra grid above.'
                : 'Click any card to highlight its spot on the 9×9 chart above.'}
            </p>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {analysis.sensitiveStars.map((st) => {
              const isSelected = selectedNakshatraName === st.nakshatra28Name;
              const plain = !isPro ? getPlainSensitiveStarCard(st) : null;
              const personal = personalizeSensitiveStar(st, calcResult, activeDasha);
              return (
                <article
                  key={st.id}
                  onClick={canSpotlight ? () => onSelectNakshatra?.(st.nakshatra28Name) : undefined}
                  onKeyDown={
                    canSpotlight
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectNakshatra?.(st.nakshatra28Name);
                          }
                        }
                      : undefined
                  }
                  role={canSpotlight ? 'button' : undefined}
                  tabIndex={canSpotlight ? 0 : undefined}
                  aria-pressed={canSpotlight ? isSelected : undefined}
                  className={`rounded-xl border p-4 space-y-2.5 text-xs transition-colors flex flex-col justify-between ${
                    canSpotlight ? 'cursor-pointer hover:border-[var(--accent-border)]' : ''
                  } ${
                    isSelected
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] ring-1 ring-inset ring-[var(--accent-primary)]'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[var(--text-primary)] text-[13px] flex flex-wrap items-center gap-1.5">
                          {plain ? (
                            <span>{plain.title}</span>
                          ) : (
                            <span>
                              {st.role} —{' '}
                              <span className="text-[var(--accent-primary)]">{st.nakshatra28Name}</span>
                            </span>
                          )}
                          {isPro && personal && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wide border ${
                                personal.priorityTier === 'Highest'
                                  ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)] font-bold'
                                  : personal.priorityTier === 'High'
                                    ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                              }`}
                            >
                              {personal.priorityTier} Priority
                            </span>
                          )}
                          {!isPro && personal?.personalLabelPlain && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wide border bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]">
                              {personal.personalLabelPlain}
                            </span>
                          )}
                        </div>
                        {isPro ? (
                          <div className="text-[10px] font-mono text-[var(--text-muted)]">
                            {st.countLabel} · {st.lifeDomain}
                          </div>
                        ) : (
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                            {plain!.meaning}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isPro && (
                          <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                            {fmtSigned(st.weightedScore)}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${toneClasses(
                            st.status,
                          )}`}
                        >
                          {plain ? plain.statusLabel : st.status}
                        </span>
                      </div>
                    </div>

                    <p className="text-[var(--text-body)] leading-relaxed">
                      {plain ? plain.prediction : st.prediction}
                    </p>

                    {personal && (
                      isPro ? (
                        personal.proTags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {personal.proTags.map((tag, idx) => (
                              <span
                                key={`${st.id}-pt-${idx}`}
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )
                      ) : (
                        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-faint)] px-3 py-2 text-[11px] text-[var(--text-primary)] leading-relaxed">
                          <span className="font-semibold text-[var(--accent-primary)] mr-1.5">
                            For your chart:
                          </span>
                          {personal.personalParagraphPlain}
                        </div>
                      )
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] border-t border-[var(--border-faint)] pt-2">
                    <span>
                      <strong className="text-[var(--text-primary)]">
                        {isPro ? 'Guidance:' : 'What to do:'}
                      </strong>{' '}
                      {st.advice}
                    </span>
                    {canSpotlight && (
                      <span className="font-mono text-[10px] text-[var(--accent-primary)] shrink-0">
                        {isSelected ? 'Highlighted' : 'Highlight ↑'}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Planet Motion States (Gati) & Pairwise Vedha Yogas (Pro only) */}
      {isPro && activeTab === 'motion' && (
        <div className="space-y-4">
          {analysis.pairCombinations.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                Active Cross-Piercing Planetary Pair Yogas
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {analysis.pairCombinations.map((pc) => (
                  <div
                    key={pc.id}
                    className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {pc.comboName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${toneClasses(
                          pc.tone,
                        )}`}
                      >
                        {pc.planets.join(' + ')}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)]">
                      Target: {pc.targetLabel}
                    </div>
                    <p className="text-[var(--text-body)] leading-relaxed">{pc.interpretation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mobile stacked cards for Motion States */}
          <div className="md:hidden space-y-2.5 text-xs">
            {analysis.planetMotions.map((pm) => (
              <article
                key={pm.planet}
                className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[var(--text-primary)]">{pm.planet}</span>
                    <span className="text-[var(--text-muted)]"> · {pm.nakshatra28Name}</span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                      pm.isStationary
                        ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                        : pm.isRetrograde
                          ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-body)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {pm.motionState}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  <span>{pm.speedDegPerDay} °/d</span>
                  <span className="text-[var(--accent-primary)] font-semibold">{pm.rayWeight}×</span>
                  <span
                    className={
                      pm.nature === 'Shubha (Benefic)'
                        ? 'text-[var(--tone-positive)] font-sans font-medium'
                        : 'text-[var(--tone-danger)] font-sans font-medium'
                    }
                  >
                    {pm.nature}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-body)]">{pm.activeRaysLabel}</div>
                <div className="text-[10px] text-[var(--text-muted)]">{pm.natureReason} · {pm.impactNote}</div>
              </article>
            ))}
          </div>

          {/* Desktop table for Motion States */}
          <div className="hidden md:block overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 px-3">Planet</th>
                  <th className="py-2 px-3">28-Star Position</th>
                  <th className="py-2 px-3">Motion (Gati)</th>
                  <th className="py-2 px-3 text-right">Speed (°/d)</th>
                  <th className="py-2 px-3 text-center">Weight</th>
                  <th className="py-2 px-3">Nature &amp; Rays</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {analysis.planetMotions.map((pm) => (
                  <tr key={pm.planet} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {pm.planet}
                    </td>
                    <td className="py-2 px-3 text-[var(--text-body)] whitespace-nowrap">
                      {pm.nakshatra28Name}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        title={pm.impactNote}
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                          pm.isStationary
                            ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                            : pm.isRetrograde
                              ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-body)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {pm.motionState}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-right text-[var(--text-body)] whitespace-nowrap">
                      {pm.speedDegPerDay}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-center text-[var(--accent-primary)] font-semibold">
                      {pm.rayWeight}×
                    </td>
                    <td className="py-2 px-3 text-[11px] text-[var(--text-body)]">
                      <span
                        className={
                          pm.nature === 'Shubha (Benefic)'
                            ? 'text-[var(--tone-positive)] font-medium'
                            : 'text-[var(--tone-danger)] font-medium'
                        }
                      >
                        {pm.nature}
                      </span>
                      <span className="text-[var(--text-muted)]"> · {pm.activeRaysLabel}</span>
                      <div className="text-[10px] text-[var(--text-muted)]">{pm.natureReason}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Swara (Vowel), Name Sound & All 9 Natal Planet Stars */}
      {activeTab === 'swara' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <article className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  {isPro ? 'Akshara (Name Syllable):' : 'Name Sound:'} &ldquo;{analysis.swaraAnalysis.nameSound}&rdquo;
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${toneClasses(
                    analysis.swaraAnalysis.consonantStatus,
                  )}`}
                >
                  {isPro
                    ? analysis.swaraAnalysis.consonantStatus
                    : analysis.swaraAnalysis.consonantStatus.split(' ')[0]}
                </span>
              </div>
              {isPro && (
                <>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Grid cell: {analysis.swaraAnalysis.matchedSyllableLabel}
                  </div>
                  <div className="text-[11px] text-[var(--text-body)]">
                    Shubha: {analysis.swaraAnalysis.consonantBenefics.join(', ') || 'None'} · Papa:{' '}
                    {analysis.swaraAnalysis.consonantMalefics.join(', ') || 'None'}
                  </div>
                </>
              )}
            </article>

            <article className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  {isPro ? 'Swara (Core Vowel):' : 'Core Vowel:'} {analysis.swaraAnalysis.vowelLabel ?? 'Unmatched'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${toneClasses(
                    analysis.swaraAnalysis.vowelStatus,
                  )}`}
                >
                  {isPro
                    ? analysis.swaraAnalysis.vowelStatus
                    : analysis.swaraAnalysis.vowelStatus.split(' ')[0]}
                </span>
              </div>
              {isPro && (
                <div className="text-[11px] text-[var(--text-body)]">
                  Shubha: {analysis.swaraAnalysis.vowelBenefics.join(', ') || 'None'} · Papa:{' '}
                  {analysis.swaraAnalysis.vowelMalefics.join(', ') || 'None'}
                </div>
              )}
            </article>
          </div>

          <p className="text-xs text-[var(--text-body)] bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl px-3.5 py-2.5 leading-relaxed">
            {isPro
              ? analysis.swaraAnalysis.interpretation
              : getPlainSwaraSummary(analysis.swaraAnalysis)}
          </p>

          {isPro && (
            <>
              {canSpotlight && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Click any natal planet row to select and spotlight its 28-star cell on the 9×9 grid above.
                </p>
              )}

              {/* Mobile stacked cards for Natal Planet Stars */}
              <div className="md:hidden space-y-2.5 text-xs">
                {analysis.natalPlanetVedha.map((row) => {
                  const isSelected = selectedNakshatraName === row.nakshatra28Name;
                  return (
                    <article
                      key={row.planet}
                      onClick={canSpotlight ? () => onSelectNakshatra?.(row.nakshatra28Name) : undefined}
                      onKeyDown={
                        canSpotlight
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectNakshatra?.(row.nakshatra28Name);
                              }
                            }
                          : undefined
                      }
                      role={canSpotlight ? 'button' : undefined}
                      tabIndex={canSpotlight ? 0 : undefined}
                      aria-pressed={canSpotlight ? isSelected : undefined}
                      className={`rounded-xl border p-3.5 space-y-1.5 transition-colors ${
                        canSpotlight ? 'cursor-pointer' : ''
                      } ${
                        isSelected
                          ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] ring-1 ring-inset ring-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">{row.planet}</span>
                          <span className="text-[var(--text-muted)]"> · {row.nakshatra28Name}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                            {fmtSigned(row.weightedScore)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${toneClasses(
                              row.status,
                            )}`}
                          >
                            {row.status}
                          </span>
                        </div>
                      </div>
                      <div className="text-[11px] text-[var(--text-body)]">{row.effectSummary}</div>
                      {(row.directOccupants.length > 0 ||
                        row.beneficVedha.length > 0 ||
                        row.maleficVedha.length > 0) && (
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">
                          {row.directOccupants.length > 0
                            ? `Direct: ${row.directOccupants.join(', ')} · `
                            : ''}
                          +{row.beneficVedha.join(', ') || '0'} / -{row.maleficVedha.join(', ') || '0'}
                        </div>
                      )}
                      {canSpotlight && (
                        <div className="text-[10px] font-mono text-[var(--accent-primary)] text-right">
                          {isSelected ? 'Highlighted' : 'Spotlight ↑'}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Desktop table for Natal Planet Stars */}
              <div className="hidden md:block overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 px-3">Natal Planet</th>
                      <th className="py-2 px-3">Natal 28-Star</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-center">Score</th>
                      <th className="py-2 px-3">Direct / Rays &amp; Life Impact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {analysis.natalPlanetVedha.map((row) => {
                      const isSelected = selectedNakshatraName === row.nakshatra28Name;
                      return (
                        <tr
                          key={row.planet}
                          onClick={canSpotlight ? () => onSelectNakshatra?.(row.nakshatra28Name) : undefined}
                          className={`transition-colors ${
                            canSpotlight ? 'cursor-pointer' : ''
                          } ${
                            isSelected
                              ? 'bg-[var(--accent-wash)]'
                              : 'hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <td className="py-2 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                            {row.planet}
                          </td>
                          <td className="py-2 px-3 text-[var(--text-body)] whitespace-nowrap">
                            <span className={isSelected ? 'text-[var(--accent-primary)] font-medium' : ''}>
                              {row.nakshatra28Name}
                            </span>
                            {canSpotlight && (
                              <span className="ml-1.5 text-[10px] font-mono text-[var(--accent-primary)]">
                                {isSelected ? '●' : '↑'}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${toneClasses(
                                row.status,
                              )}`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-center text-[var(--text-primary)]">
                            {fmtSigned(row.weightedScore)}
                          </td>
                          <td className="py-2 px-3 text-[11px] text-[var(--text-body)]">
                            <div>{row.effectSummary}</div>
                            {(row.directOccupants.length > 0 ||
                              row.beneficVedha.length > 0 ||
                              row.maleficVedha.length > 0) && (
                              <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                                {row.directOccupants.length > 0
                                  ? `Direct: ${row.directOccupants.join(', ')} · `
                                  : ''}
                                +{row.beneficVedha.join(', ') || '0'} / -{row.maleficVedha.join(', ') || '0'}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Subtle Simple -> Pro switcher hint */}
      {!isPro && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[11px] text-[var(--text-muted)]">
          <span>
            Showing Simple view without technical scores or tables. Switch to Pro mode for the detailed inspector, 5-pillar summary, Motion States &amp; Pair Yogas, Natal Planet Stars &amp; 180-day shift timeline.
          </span>
          <button
            type="button"
            onClick={() => setMode('pro')}
            className="rounded-lg px-2.5 py-1 text-[11px] font-medium border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] hover:opacity-90 transition-opacity cursor-pointer shrink-0"
          >
            Open Pro Mode
          </button>
        </div>
      )}
    </section>
  );
};
