import type {
  AscendantInfo,
  AshtakavargaResult,
  BhriguBinduDetail,
  DashaSpecialPointSignal,
  FixedZodiacHit,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  SpecialDrekkanaPlacement,
  SpecialDrekkanaType,
  SpecialNakshatraCount,
  SpecialNakshatraEntry,
  SpecialNakshatraTransitMeta,
  YogiAvayogiDetail,
  ZodiacSpecialPointsBundle,
} from '../shared/types.ts';
import {
  NAKSHATRAS,
  SIGNS,
  angularDistance,
  getNakshatraInfo,
  getNavamshaSignIndex,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';

// ============================================================================
// CLASSICAL REFERENCE TABLES (EXPORTED FOR TRANSPARENT UI DISPLAY & TESTING)
// ============================================================================

/**
 * Pushkara Navamsha — 24 fixed Navamsha padas (2 per sign, 1-indexed 1..9).
 * Fire signs (Aries, Leo, Sagittarius): 7th (20°00'–23°20') & 9th (26°40'–30°00')
 * Earth signs (Taurus, Virgo, Capricorn): 3rd (06°40'–10°00') & 5th (13°20'–16°40')
 * Air signs (Gemini, Libra, Aquarius): 6th (16°40'–20°00') & 8th (23°20'–26°40')
 * Water signs (Cancer, Scorpio, Pisces): 1st (00°00'–03°20') & 3rd (06°40'–10°00')
 */
export const PUSHKARA_NAVAMSHA_PADAS: Record<number, [number, number]> = {
  0: [7, 9],
  1: [3, 5],
  2: [6, 8],
  3: [1, 3],
  4: [7, 9],
  5: [3, 5],
  6: [6, 8],
  7: [1, 3],
  8: [7, 9],
  9: [3, 5],
  10: [6, 8],
  11: [1, 3],
};

/**
 * Pushkara Bhaga — 1 exact degree per sign (0..11, Aries..Pisces).
 * Any planet or Lagna within ±1° orb gains extraordinary resilience and fortune.
 */
export const PUSHKARA_BHAGA_DEGREES: readonly number[] = [
  21, // Aries
  14, // Taurus
  18, // Gemini
  8, // Cancer
  19, // Leo
  9, // Virgo
  24, // Libra
  11, // Scorpio
  23, // Sagittarius
  14, // Capricorn
  19, // Aquarius
  9, // Pisces
];

/**
 * Mrityu Bhaga (Fatal / Critical Degrees) — Classical Phaladeepika / Jataka Parijata table
 * Index 0..11 corresponds to Aries..Pisces; active orb ±1.0°.
 */
export const MRITYU_BHAGA_TABLE: Record<PlanetId | 'Lagna', readonly number[]> = {
  Sun: [20, 9, 12, 6, 8, 24, 16, 17, 22, 2, 3, 23],
  Moon: [26, 12, 13, 25, 24, 11, 26, 14, 13, 25, 5, 12],
  Mars: [19, 28, 25, 23, 29, 28, 14, 21, 2, 15, 11, 6],
  Mercury: [15, 14, 13, 12, 8, 18, 20, 10, 21, 22, 7, 5],
  Jupiter: [19, 29, 12, 27, 6, 4, 13, 10, 17, 11, 15, 28],
  Venus: [28, 15, 11, 17, 10, 13, 4, 6, 27, 12, 29, 19],
  Saturn: [10, 4, 7, 9, 12, 16, 3, 18, 28, 14, 13, 15],
  Rahu: [14, 13, 12, 11, 24, 23, 22, 21, 10, 20, 18, 8],
  Ketu: [8, 18, 20, 10, 21, 22, 23, 24, 11, 12, 13, 14],
  Lagna: [1, 9, 22, 22, 25, 2, 4, 23, 18, 20, 24, 10],
};

/**
 * Special Drekkanas (Brihat Jataka Ch. 27 / Jataka Parijata)
 * Key format: `${signIndex}:${decanate1to3}`
 */
const SARPA_DREKKANAS = new Set(['3:2', '3:3', '7:1', '7:2', '11:3']);
const AYUDHA_DREKKANAS = new Set([
  '0:1',
  '0:3',
  '2:3',
  '4:2',
  '4:3',
  '5:2',
  '6:3',
  '8:1',
  '8:3',
  '9:3',
  '10:3',
]);
const NIGADA_DREKKANAS = new Set(['9:1', '1:2', '7:3']);
const PAKSHI_DREKKANAS = new Set(['2:2', '4:1', '6:2', '10:1']);

export const SPECIAL_DREKKANA_META: Record<
  SpecialDrekkanaType,
  {
    title: string;
    sanskritGloss: string;
    theme: string;
    dashaColoring: string;
    plainEnglish: string;
  }
> = {
  Sarpa: {
    title: 'Sarpa Drekkana (Serpent)',
    sanskritGloss: 'Entanglement & Hidden Knots',
    theme:
      'Governs complex entanglements, lingering health or emotional loops, subtle politics, and deep psychological unwinding.',
    dashaColoring:
      'Colors periods with sticky obligations, hidden agendas, or chronic friction that require calm strategy and transparent boundaries rather than reactive confrontation.',
    plainEnglish:
      'things can feel tangled or slow to untie—patience, clean paperwork, and clear personal boundaries keep you out of unnecessary drama',
  },
  Ayudha: {
    title: 'Ayudha Drekkana (Armed)',
    sanskritGloss: 'Conflict, Decisive Action & Surgery',
    theme:
      'Governs sharp assertiveness, competitive battles, legal/dispute energy, decisive cuts, and physical or surgical intervention.',
    dashaColoring:
      'Colors periods with sharp turning points, bold decisions, competitive clashes, or physical/medical procedures—rewarding disciplined courage while warning against impulsive fights.',
    plainEnglish:
      'energy runs sharp and decisive—great for cutting through deadlocks and defending your ground, while calling for care with temper, sharp tools, and avoidable disputes',
  },
  Nigada: {
    title: 'Nigada Drekkana (Fettered)',
    sanskritGloss: 'Heavy Obligations & Confinement',
    theme:
      'Governs binding commitments, debt/contractual tie-ins, restricted freedom, or duty-heavy stretches where you must honor prior promises.',
    dashaColoring:
      'Colors periods with heavy responsibilities, strict deadlines, caregiving, or feeling boxed in by contracts—easing once duties are systematically cleared.',
    plainEnglish:
      'responsibilities and commitments can feel tight or restrictive—avoid signing rigid new lock-ins until existing obligations are comfortably cleared',
  },
  Pakshi: {
    title: 'Pakshi Drekkana (Winged)',
    sanskritGloss: 'Travel, Mobility & Restless Shifts',
    theme:
      'Governs frequent movement, relocation, long-distance travel, career fluidity, and thriving through adaptability rather than staying rooted in one spot.',
    dashaColoring:
      'Colors periods with frequent travel, job or residence shifts, remote/foreign links, and sudden changes of scenery that open fresh horizons.',
    plainEnglish:
      'life tends to move fast with travel, fresh surroundings, or changing plans—staying flexible turns movement into opportunity',
  },
};

const HOUSE_THEMES_PLAIN: Record<number, string> = {
  1: 'personal identity, health, physical vitality, and bold new life directions',
  2: 'family life, personal savings, speech, and financial security',
  3: 'courage, siblings, short journeys, communication, and self-made skills',
  4: 'home, mother, property, vehicles, and inner peace of mind',
  5: 'children, creative breakthroughs, education, romance, and wise judgment',
  6: 'daily work, overcoming rivals, health recovery, and clearing debts or legal snags',
  7: 'marriage, life partner, business alliances, and public contracts',
  8: 'deep life transitions, shared finances, inheritance, research, and emotional renewal',
  9: 'good fortune, father, mentors, higher learning, and meaningful long-distance travel',
  10: 'career status, promotions, public reputation, and major authority shifts',
  11: 'income leaps, influential networks, older siblings, and long-held ambitions coming true',
  12: 'foreign residence or travel, major outlays, spiritual retreat, and releasing old chapters',
};

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const HARD_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

// ============================================================================
// FORMATTING & LOW-LEVEL DETECTORS
// ============================================================================

function formatDegMin(degInSign: number, allowThirty = false): string {
  const whole = Math.floor(degInSign + 1e-9);
  const mins = Math.round((degInSign - whole) * 60);
  let adjDeg = mins === 60 ? whole + 1 : whole;
  let adjMin = mins === 60 ? 0 : mins;
  if (!allowThirty && adjDeg >= 30) {
    adjDeg = 29;
    adjMin = 59;
  }
  return `${String(adjDeg).padStart(2, '0')}°${String(adjMin).padStart(2, '0')}'`;
}

function getNakshatraSpanLabel(nakIndex: number): string {
  const startLon = nakIndex * (360 / 27);
  const endLon = (nakIndex + 1) * (360 / 27);
  const s1 = Math.floor(startLon / 30) % 12;
  const s2 = Math.floor((endLon - 1e-6) / 30) % 12;
  if (s1 === s2) {
    return `${SIGNS[s1].english} (${formatDegMin(startLon % 30)}–${formatDegMin(
      endLon % 30 === 0 ? 30 : endLon % 30,
      true,
    )})`;
  }
  return `${SIGNS[s1].english} ${formatDegMin(startLon % 30)} → ${SIGNS[s2].english} ${formatDegMin(
    endLon % 30,
  )}`;
}

export function isPushkaraNavamsha(longitude: number): {
  active: boolean;
  padaInSign: number;
  signIndex: number;
  navamshaSignName: string;
} {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const padaInSign = Math.min(9, Math.floor(degInSign / (10 / 3)) + 1);
  const pair = PUSHKARA_NAVAMSHA_PADAS[signIndex];
  const d9SignIdx = getNavamshaSignIndex(norm);
  return {
    active: pair[0] === padaInSign || pair[1] === padaInSign,
    padaInSign,
    signIndex,
    navamshaSignName: SIGNS[d9SignIdx].english,
  };
}

export function checkPushkaraBhaga(
  longitude: number,
  orbLimitDeg = 1.0,
): { active: boolean; exactDegree: number; orbDeg: number; signIndex: number } {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const exactDegree = PUSHKARA_BHAGA_DEGREES[signIndex];
  const orbDeg = Number(Math.abs(degInSign - exactDegree).toFixed(2));
  return {
    active: orbDeg <= orbLimitDeg,
    exactDegree,
    orbDeg,
    signIndex,
  };
}

/**
 * Strict 1° ordinal Pushkara Bhaga band per classical Sanskrit usage (e.g. Aries 21st = 20°00′–21°00′).
 * Inclusive upper boundary keeps exact integer longitudes (e.g. 21.0°) active.
 */
export function checkPushkaraBhagaOrdinal(longitude: number): {
  active: boolean;
  exactDegree: number;
  bandStartDeg: number;
  bandEndDeg: number;
  bandLabel: string;
  signIndex: number;
} {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const exactDegree = PUSHKARA_BHAGA_DEGREES[signIndex];
  const bandStartDeg = Math.max(0, exactDegree - 1);
  const bandEndDeg = exactDegree;
  const bandLabel = `${formatDegMin(bandStartDeg)}–${formatDegMin(bandEndDeg)}`;
  return {
    active: degInSign >= bandStartDeg && degInSign <= bandEndDeg,
    exactDegree,
    bandStartDeg,
    bandEndDeg,
    bandLabel,
    signIndex,
  };
}

export function checkMrityuBhaga(
  target: PlanetId | 'Lagna',
  longitude: number,
  orbLimitDeg = 1.0,
): { active: boolean; exactDegree: number; orbDeg: number; signIndex: number } {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const exactDegree = MRITYU_BHAGA_TABLE[target][signIndex];
  const orbDeg = Number(Math.abs(degInSign - exactDegree).toFixed(2));
  return {
    active: orbDeg <= orbLimitDeg,
    exactDegree,
    orbDeg,
    signIndex,
  };
}

export function checkGandanta(longitude: number): {
  active: boolean;
  junctionName: string;
  side: 'Water End' | 'Fire Start' | null;
  distanceFromEdgeDeg: number;
} {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const PADA = 10 / 3; // 3°20'

  if (signIndex === 11 && degInSign >= 30 - PADA) {
    return {
      active: true,
      junctionName: 'Revati–Ashwini (Pisces/Aries)',
      side: 'Water End',
      distanceFromEdgeDeg: Number((30 - degInSign).toFixed(2)),
    };
  }
  if (signIndex === 0 && degInSign < PADA) {
    return {
      active: true,
      junctionName: 'Revati–Ashwini (Pisces/Aries)',
      side: 'Fire Start',
      distanceFromEdgeDeg: Number(degInSign.toFixed(2)),
    };
  }
  if (signIndex === 3 && degInSign >= 30 - PADA) {
    return {
      active: true,
      junctionName: 'Ashlesha–Magha (Cancer/Leo)',
      side: 'Water End',
      distanceFromEdgeDeg: Number((30 - degInSign).toFixed(2)),
    };
  }
  if (signIndex === 4 && degInSign < PADA) {
    return {
      active: true,
      junctionName: 'Ashlesha–Magha (Cancer/Leo)',
      side: 'Fire Start',
      distanceFromEdgeDeg: Number(degInSign.toFixed(2)),
    };
  }
  if (signIndex === 7 && degInSign >= 30 - PADA) {
    return {
      active: true,
      junctionName: 'Jyeshtha–Mula (Scorpio/Sagittarius)',
      side: 'Water End',
      distanceFromEdgeDeg: Number((30 - degInSign).toFixed(2)),
    };
  }
  if (signIndex === 8 && degInSign < PADA) {
    return {
      active: true,
      junctionName: 'Jyeshtha–Mula (Scorpio/Sagittarius)',
      side: 'Fire Start',
      distanceFromEdgeDeg: Number(degInSign.toFixed(2)),
    };
  }
  return { active: false, junctionName: '', side: null, distanceFromEdgeDeg: 30 };
}

export function isVargottama(longitude: number): {
  active: boolean;
  signIndex: number;
  padaInSign: number;
  modality: 'Movable' | 'Fixed' | 'Dual';
} {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const padaInSign = Math.min(9, Math.floor(degInSign / (10 / 3)) + 1);
  const d9SignIdx = getNavamshaSignIndex(norm);
  const modality: 'Movable' | 'Fixed' | 'Dual' =
    signIndex % 3 === 0 ? 'Movable' : signIndex % 3 === 1 ? 'Fixed' : 'Dual';
  return {
    active: signIndex === d9SignIdx,
    signIndex,
    padaInSign,
    modality,
  };
}

export function getSpecialDrekkanaCategories(longitude: number): {
  signIndex: number;
  decanate: 1 | 2 | 3;
  categories: SpecialDrekkanaType[];
} {
  const norm = normalizeDegrees(longitude);
  const signIndex = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  const decanate = (Math.min(2, Math.floor(degInSign / 10)) + 1) as 1 | 2 | 3;
  const key = `${signIndex}:${decanate}`;
  const categories: SpecialDrekkanaType[] = [];
  if (SARPA_DREKKANAS.has(key)) categories.push('Sarpa');
  if (AYUDHA_DREKKANAS.has(key)) categories.push('Ayudha');
  if (NIGADA_DREKKANAS.has(key)) categories.push('Nigada');
  if (PAKSHI_DREKKANAS.has(key)) categories.push('Pakshi');
  return { signIndex, decanate, categories };
}

function getParashariAspectedSigns(planetId: PlanetId, signIndex: number): number[] {
  const offsets =
    planetId === 'Mars'
      ? [3, 6, 7]
      : planetId === 'Jupiter'
        ? [4, 6, 8]
        : planetId === 'Saturn'
          ? [2, 6, 9]
          : planetId === 'Rahu' || planetId === 'Ketu'
            ? [4, 6, 8]
            : [6];
  return offsets.map((o) => (signIndex + o) % 12);
}

// ============================================================================
// MAIN NATAL BUNDLE COMPUTATION
// ============================================================================

export interface SpecialNakshatraPlanetEffect {
  headline: string;
  effect: string;
  advice: string;
  tone: 'Supportive' | 'Turning Point' | 'Watchful';
  baseScore: number;
}

/**
 * Full classical Phaladeepika & Sarvatobhadra Chakra planet-by-planet transit matrix
 * across all 6 Special Nakshatras counted from natal Moon's Janma Nakshatra (1st).
 */
export const SPECIAL_NAKSHATRA_TRANSIT_MATRIX: Record<
  SpecialNakshatraCount,
  Record<PlanetId, SpecialNakshatraPlanetEffect>
> = {
  10: {
    Jupiter: {
      headline: 'Major professional elevation, leadership roles, or recognition',
      effect:
        'Major professional elevation, new leadership roles, favorable transfers, or formal recognition for past work.',
      advice:
        'Step forward for promotions, key mandates, or respected institutional roles—your career visibility peaks cleanly here.',
      tone: 'Supportive',
      baseScore: 3,
    },
    Saturn: {
      headline: 'Heavy career workload & durable authority restructuring',
      effect:
        'Heavy workload, restructuring of career responsibilities, or slow, grinding progress that builds long-term authority.',
      advice:
        'Commit to structured execution and patience—this grind lays durable professional authority rather than quick glamour.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Rahu: {
      headline: 'Sudden career pivot, unconventional role, or foreign assignment',
      effect:
        'Sudden career pivots, unconventional roles, rapid visibility shifts, or foreign/cross-border assignments.',
      advice:
        'Vet bold career jumps carefully on paper, and leverage international, digital, or non-traditional openings decisively.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Ketu: {
      headline: 'Detachment or dissatisfaction with current career track',
      effect:
        'Detachment or sudden dissatisfaction with current work, prompting a quiet inward re-evaluation or niche specialization.',
      advice:
        'Avoid impulsive resignations out of burnout—channel dissatisfaction into specialized mastery or a deliberate career redesign.',
      tone: 'Watchful',
      baseScore: -1,
    },
    Sun: {
      headline: 'High-energy execution & authority spotlight (watch boss friction)',
      effect:
        'High-energy execution, decisive wins in competitive tasks, or sharp friction with bosses if afflicted or pride runs high.',
      advice:
        'Drive visible results boldly while keeping ego out of conversations with leadership and regulators.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Mars: {
      headline: 'Decisive competitive wins at work (guard against workplace clashes)',
      effect:
        'High-energy execution, decisive wins in competitive tasks, or friction with bosses and colleagues if impatient.',
      advice:
        'Channel drive into tough deadlines and negotiations, not confrontational standoffs with superiors.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Venus: {
      headline: 'Smooth negotiations, creative output & profitable work deals',
      effect:
        'Smooth negotiations, profitable business deals, strong creative output, and helpful networking at work.',
      advice:
        'Schedule client pitches, creative launches, and commercial negotiations during this favorable window.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Mercury: {
      headline: 'Sharp commercial negotiations & helpful workplace networking',
      effect:
        'Smooth negotiations, profitable business deals, clear proposals, and helpful networking at work.',
      advice:
        'Lock in contracts, presentations, interviews, and strategic outreach while communication lands cleanly.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Moon: {
      headline: 'Visible public focus & short-term work momentum',
      effect:
        'Brief spotlight on public responsibilities, team check-ins, and responsive decision-making at work.',
      advice:
        'Use the day to clear priority work communications and stay composed under scrutiny.',
      tone: 'Turning Point',
      baseScore: 1,
    },
  },
  16: {
    Jupiter: {
      headline: 'Resolves group conflicts & strengthens key alliances',
      effect:
        'Resolves group conflicts, strengthens business or marital alliances, and brings backing from influential networks.',
      advice:
        'Use Jupiter’s mediating grace to mend strained partnerships, finalize fair agreements, and enlist senior allies.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Saturn: {
      headline: 'Team friction, group politics & bureaucratic bottlenecks',
      effect:
        'Friction with teams, partners, or management; frustrating delays caused by group politics or bureaucratic bottlenecks.',
      advice:
        'Document every agreement cleanly, keep expectations realistic with committees, and wait out procedural bottlenecks.',
      tone: 'Watchful',
      baseScore: -2,
    },
    Rahu: {
      headline: 'Hidden agendas, sudden betrayal, or alliance disruption',
      effect:
        'Sudden betrayals, hidden agendas within a group, or abrupt breakups of partnerships and institutional alliances.',
      advice:
        'Audit partners and vendors with zero blind trust; verify motives and written clauses before sharing leverage.',
      tone: 'Watchful',
      baseScore: -3,
    },
    Ketu: {
      headline: 'Abrupt severance from a group, team, or alliance',
      effect:
        'Sudden detachment, quiet betrayal, or abrupt breakups of partnerships, teams, and institutional ties.',
      advice:
        'Protect exit clauses and let unsustainable alliances dissolve cleanly instead of forcing broken dynamics.',
      tone: 'Watchful',
      baseScore: -3,
    },
    Mars: {
      headline: 'Sharp ego clashes, heated disputes & legal/contractual friction',
      effect:
        'Sharp ego clashes, heated disputes with colleagues or partners, and potential legal or contractual friction.',
      advice:
        'Refuse reactionary arguments—respond through calm written terms and verify legal obligations carefully.',
      tone: 'Watchful',
      baseScore: -2,
    },
    Sun: {
      headline: 'Authority ego clashes & partner or institutional friction',
      effect:
        'Sharp ego clashes, heated disputes with colleagues, partners, or management, and contractual friction.',
      advice:
        'Keep tone diplomatic with leadership and partners; insisting on pride over substance escalates unnecessary conflict.',
      tone: 'Watchful',
      baseScore: -2,
    },
    Venus: {
      headline: 'Diplomatic smoothing of tensions & successful joint ventures',
      effect:
        'Diplomatic smoothing of tensions, successful joint ventures, and warmer social or team harmony.',
      advice:
        'Host collaborative discussions, reconcile misunderstandings, and advance partnership proposals now.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Mercury: {
      headline: 'Clear mediation, balanced joint ventures & team harmony',
      effect:
        'Diplomatic smoothing of tensions, constructive negotiation of joint ventures, and smoother team coordination.',
      advice:
        'Use clear written follow-ups and open dialogue to resolve lingering group friction quickly.',
      tone: 'Supportive',
      baseScore: 1,
    },
    Moon: {
      headline: 'Emotional sensitivity inside group or partner dynamics',
      effect:
        'Heightened sensitivity to team tone or partner reactions; short-lived friction if feelings go unspoken.',
      advice:
        'Pause before reacting to group chatter and keep discussions grounded in facts.',
      tone: 'Watchful',
      baseScore: -1,
    },
  },
  18: {
    Jupiter: {
      headline: 'Auspicious gatherings, expanding networks & mentor gains',
      effect:
        'Auspicious family or community gatherings, expansion of your professional network, and gains through mentors or groups.',
      advice:
        'Attend milestone gatherings, widen your circle, and collaborate actively with mentors and communities.',
      tone: 'Supportive',
      baseScore: 3,
    },
    Saturn: {
      headline: 'Structured collective gains through large organizations',
      effect:
        'Structured gains through large organizations, institutions, or long-term collective efforts; disciplined networking pays off.',
      advice:
        'Invest in institutional relationships, trade bodies, and steady long-haul group initiatives.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Rahu: {
      headline: 'Sudden visibility in large, digital, or foreign circles',
      effect:
        'Sudden visibility in large crowds, online audiences, or foreign circles—rapid collective reach and unconventional alliances.',
      advice:
        'Capitalize on wide-reach campaigns and international networks while keeping public messaging grounded.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Ketu: {
      headline: 'Feeling alienated or detached from social & professional groups',
      effect:
        'Feeling alienated from social or professional groups, preferring smaller trusted circles over noisy crowds.',
      advice:
        'Skip superficial networking events and focus on deep, quiet collaboration with a few proven allies.',
      tone: 'Watchful',
      baseScore: -1,
    },
    Venus: {
      headline: 'Celebrations, profitable group ventures & warm outreach',
      effect:
        'Celebrations, profitable group collaborations, enjoyable social gatherings, and strong marketing or outreach response.',
      advice:
        'Launch community events, campaigns, or creative collaborations while goodwill flows easily.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Mercury: {
      headline: 'Public speaking, profitable collaboration & sharp outreach',
      effect:
        'Celebrations, profitable group collaborations, effective public speaking, and successful marketing or outreach.',
      advice:
        'Publish, speak, pitch to groups, and activate referral networks during this brisk window.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Mars: {
      headline: 'Taking charge of a group (temper overly aggressive push)',
      effect:
        'Taking charge of a group or collective project; strong drive, though pushing too aggressively sparks team friction.',
      advice:
        'Lead groups decisively by rallying shared goals rather than steamrolling dissenting voices.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Sun: {
      headline: 'Commanding visibility in a group or community initiative',
      effect:
        'Taking charge of a group or project with strong authority; watch for friction if you push too forcefully in collective settings.',
      advice:
        'Share credit openly while stepping into visible community or team leadership.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Moon: {
      headline: 'Warm social connection & receptive group energy',
      effect:
        'Pleasant community interactions, family gatherings, and emotionally supportive group exchanges.',
      advice:
        'Reconnect with friends, colleagues, or family groups while rapport is naturally open.',
      tone: 'Supportive',
      baseScore: 1,
    },
  },
  22: {
    Saturn: {
      headline: 'Severe strain, loss of support, or collapse of unstable structures',
      effect:
        'Severe professional or financial strain, loss of a key support, chronic fatigue, or the forced collapse of an unstable structure.',
      advice:
        'Shore up cash reserves, cut failing commitments early, protect physical stamina, and refuse risky leverage.',
      tone: 'Watchful',
      baseScore: -4,
    },
    Rahu: {
      headline: 'Sudden setback, betrayal, reputational hit, or abrupt ending',
      effect:
        'Sudden setbacks, betrayal, reputational hits, or abrupt, unexpected endings to a job, project, or relationship.',
      advice:
        'Audit security, reputation, and hidden dependencies immediately; avoid shortcuts or shady bargains.',
      tone: 'Watchful',
      baseScore: -4,
    },
    Ketu: {
      headline: 'Abrupt unexpected ending, severance, or quiet sabotage',
      effect:
        'Sudden setbacks, betrayal, reputational hits, or abrupt, unexpected endings to a job, project, or relationship.',
      advice:
        'Keep contingency backups for critical roles and finances, and release fragile ties cleanly instead of clinging.',
      tone: 'Watchful',
      baseScore: -4,
    },
    Mars: {
      headline: 'Acute conflicts, backfiring impulses, legal trouble, or physical strain',
      effect:
        'Acute conflicts, impulsive decisions that backfire, legal or authority trouble, or physical strain and minor accidents.',
      advice:
        'Slow down physically (driving, tools, workouts), postpone heated confrontations, and double-check compliance.',
      tone: 'Watchful',
      baseScore: -3,
    },
    Sun: {
      headline: 'Authority friction, impulsive missteps, or physical exhaustion',
      effect:
        'Acute conflicts, impulsive decisions that backfire, legal or authority trouble, and dips in physical vitality.',
      advice:
        'Stay strictly compliant with bosses and institutions, avoid prideful gambles, and guard your stamina.',
      tone: 'Watchful',
      baseScore: -3,
    },
    Jupiter: {
      headline: 'Protective damage-control shield — exposes weak links safely',
      effect:
        'Acts as a damage-control shield—it rarely destroys outright, instead exposing weak links in work, money, or ties so you can cut losses safely.',
      advice:
        'Welcome uncomfortable truths Jupiter uncovers right now and repair weak foundations proactively before harsher transits arrive.',
      tone: 'Turning Point',
      baseScore: 1,
    },
    Venus: {
      headline: 'Short-lived financial leaks or friction in close relationships',
      effect:
        'Minor financial leaks, diplomatic misunderstandings, or temporary friction in close relationships (short-lived due to fast speed).',
      advice:
        'Watch discretionary spending and avoid escalating minor partner misunderstandings during this brief pass.',
      tone: 'Watchful',
      baseScore: -1,
    },
    Mercury: {
      headline: 'Short-lived miscommunications, paperwork errors, or money leaks',
      effect:
        'Minor financial leaks, miscommunications, clerical snags, or temporary friction in close ties (short-lived due to fast speed).',
      advice:
        'Proofread messages, invoices, and contracts twice before sending during this brief transit.',
      tone: 'Watchful',
      baseScore: -1,
    },
    Moon: {
      headline: 'Brief spike in emotional stress or unexpected day-to-day snag',
      effect:
        'Short-term emotional tension, fatigue, or an unexpected minor disruption over 1–2 days.',
      advice:
        'Keep schedules light and postpone irreversible choices until the Moon moves past this star.',
      tone: 'Watchful',
      baseScore: -1,
    },
  },
  25: {
    Jupiter: {
      headline: 'Deep mental clarity, emotional healing & strong intuition',
      effect:
        'Deep mental clarity, emotional healing, relief from chronic worry, and strong intuitive decision-making.',
      advice:
        'Trust calm inner judgment, invest in counsel or study, and make clear-headed long-range plans.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Saturn: {
      headline: 'Heavy mental fatigue, isolation, overthinking & disturbed sleep',
      effect:
        'Heavy mental fatigue, pessimism, isolation, overthinking, or disturbed sleep—especially intense during Sade Sati.',
      advice:
        'Protect sleep ruthlessly, stay connected with grounded friends, and refuse pessimistic tunnel vision.',
      tone: 'Watchful',
      baseScore: -3,
    },
    Rahu: {
      headline: 'Racing thoughts, irrational anxiety & obsessive mental loops',
      effect:
        'Racing thoughts, irrational anxiety, restlessness, and obsessive mental loops that magnify worst-case scenarios.',
      advice:
        'Fact-check anxious assumptions with a trusted advisor, cut late-night scrolling, and ground your daily routine.',
      tone: 'Watchful',
      baseScore: -3,
    },
    Ketu: {
      headline: 'Sudden emotional detachment & deep spiritual introspection',
      effect:
        'Sudden emotional detachment, inward withdrawal, and deep spiritual introspection or reassessment of desires.',
      advice:
        'Channel inward quiet into meditation, journaling, or therapy rather than isolating abruptly from loved ones.',
      tone: 'Turning Point',
      baseScore: -1,
    },
    Mars: {
      headline: 'Irritability, restlessness, anger spikes & mental burnout',
      effect:
        'Irritability, restlessness, sharp anger spikes, and mental burnout from pushing too hard without recovery.',
      advice:
        'Burn off excess heat through disciplined exercise and take cooling pauses before replying in frustration.',
      tone: 'Watchful',
      baseScore: -2,
    },
    Sun: {
      headline: 'Restlessness, inner pressure & mental burnout from overexertion',
      effect:
        'Irritability, restlessness, ego strain, and mental burnout from overexertion or carrying too much solo.',
      advice:
        'Delegate where possible, rest your eyes and nervous system, and avoid working past exhaustion.',
      tone: 'Watchful',
      baseScore: -2,
    },
    Venus: {
      headline: 'Emotional comfort, enjoyable relief & creative inspiration',
      effect:
        'Emotional comfort, enjoyable distractions, artistic inspiration, and calm, reassuring conversations.',
      advice:
        'Enjoy restorative hobbies, warm company, and creative work that refills your emotional reserves.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Mercury: {
      headline: 'Calm constructive talks & creative mental flow',
      effect:
        'Emotional comfort, organized mental relief, creative inspiration, and calm, constructive conversations.',
      advice:
        'Talk through lingering worries openly and capture fresh ideas through writing or planning.',
      tone: 'Supportive',
      baseScore: 1,
    },
    Moon: {
      headline: 'Heightened subconscious impressions & vivid emotional reflection',
      effect:
        'Brief wave of deep reflection, vivid dreams, or heightened emotional sensitivity.',
      advice:
        'Prioritize quiet rest and gentle self-care rather than over-scheduling.',
      tone: 'Turning Point',
      baseScore: 0,
    },
  },
  27: {
    Jupiter: {
      headline: 'Classic "coronation" transit — promotions, awards & status rise',
      effect:
        'Classic "coronation" transit—promotions, awards, public honors, or a major step up in status and influence.',
      advice:
        'Step into the spotlight with confidence—accept honors, apply for top roles, and expand your influence.',
      tone: 'Supportive',
      baseScore: 4,
    },
    Saturn: {
      headline: 'Hard-earned authority, formal recognition & senior elevation',
      effect:
        'Hard-earned authority and formal recognition after years of effort; stepping into a senior, high-responsibility role.',
      advice:
        'Claim the senior mandate you have earned and anchor it with steady, reliable leadership.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Sun: {
      headline: 'Visibility before authorities & commanding a major initiative',
      effect:
        'High visibility in front of authorities, winning a high-stakes competition, or taking command of a major initiative.',
      advice:
        'Present directly to decision-makers and own high-profile leadership opportunities cleanly.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Mars: {
      headline: 'Winning high-stakes competition & commanding bold initiatives',
      effect:
        'Visibility in front of authorities, winning a high-stakes competition, or taking command of a major initiative.',
      advice:
        'Compete boldly for top spots, bids, or promotions—decisive initiative wins recognition here.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Venus: {
      headline: 'Financial rewards, praise, social prestige & polished wins',
      effect:
        'Financial rewards, public praise, social prestige, and smooth completion of high-profile projects.',
      advice:
        'Showcase finished work, negotiate fair compensation, and enjoy well-earned social goodwill.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Mercury: {
      headline: 'Praise, rewards & smooth completion of high-profile projects',
      effect:
        'Financial rewards, praise, intellectual prestige, and smooth completion of high-profile projects.',
      advice:
        'Publish, finalize flagship deliverables, and present results to stakeholders for maximum credit.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Rahu: {
      headline: 'Sudden unconventional rise in status or foreign recognition',
      effect:
        'Sudden, unconventional rise in status, viral/public acclaim, or prominent foreign recognition.',
      advice:
        'Embrace breakthrough visibility while anchoring sudden prestige with verifiable substance.',
      tone: 'Supportive',
      baseScore: 2,
    },
    Ketu: {
      headline: 'Quiet mastery, inner fulfillment & earned spiritual/expert respect',
      effect:
        'Achieving quiet mastery, inner fulfillment, and understated respect for deep expertise rather than loud applause.',
      advice:
        'Honor the completion of a deep chapter of skill or spiritual growth before launching the next cycle.',
      tone: 'Supportive',
      baseScore: 1,
    },
    Moon: {
      headline: 'Uplifting recognition & auspicious cycle completion',
      effect:
        'Brief boost in goodwill, visibility, and emotional satisfaction right before your lunar return.',
      advice:
        'Celebrate completed milestones and set clear intentions for the new lunar cycle ahead.',
      tone: 'Supportive',
      baseScore: 1,
    },
  },
};

const SPECIAL_NAKSHATRA_DEFS: Array<{
  count: SpecialNakshatraCount;
  name: SpecialNakshatraEntry['name'];
  title: string;
  taraNumber: number;
  taraName: string;
  cycleNumber: 2 | 3;
  taraPositionNote: string;
  tone: SpecialNakshatraEntry['tone'];
  significance: string;
  transitRule: string;
  plainEnglish: (nakName: string, lord: PlanetId) => string;
}> = [
  {
    count: 10,
    name: 'Karma',
    title: '10th — Karma Nakshatra',
    taraNumber: 1,
    taraName: 'Janma',
    cycleNumber: 2,
    taraPositionNote: '1st Tara (Janma) · 2nd Cycle (Anujanma)',
    tone: 'Turning Point',
    significance:
      'Governs public duty, career trajectory, authority, and execution (1st Tara of the 2nd cycle, typically 5th sign from natal Moon).',
    transitRule:
      'Jupiter brings elevation & leadership; Saturn restructures heavy long-term authority; Rahu/Ketu trigger career pivots or detachment; Sun/Mars drive competitive execution; Venus/Mercury smooth deals. Amplified when active MD/AD lord transits here and backed by 4+ BAV bindus.',
    plainEnglish: (nakName) =>
      `Your career-switch star is ${nakName}: slow movers set major professional themes here, fast movers pin down exact turning dates, and strong Ashtakavarga support maximizes promotions.`,
  },
  {
    count: 16,
    name: 'Sanghatika',
    title: '16th — Sanghatika Nakshatra',
    taraNumber: 7,
    taraName: 'Naidhana',
    cycleNumber: 2,
    taraPositionNote: '7th Tara (Naidhana) · 2nd Cycle (Anujanma)',
    tone: 'Watchful',
    significance:
      '"Coming together" or "collision"—governs teamwork, business/marital alliances, and institutional ties (7th Naidhana Tara of 2nd cycle, usually 7th or 8th sign from Moon).',
    transitRule:
      'Saturn brings team politics/bottlenecks; Rahu/Ketu trigger hidden agendas or alliance breakups; Mars/Sun spark ego & legal clashes; Jupiter & Venus/Mercury heal and stabilize partnerships. Malefics cause far less damage with 4+ BAV bindus.',
    plainEnglish: (nakName) =>
      `Teamwork and alliances are tested around ${nakName}: keep contracts clear during harsh transits (especially if Ashtakavarga support is low), while Jupiter or Venus here mends strained ties.`,
  },
  {
    count: 18,
    name: 'Samudayika',
    title: '18th — Samudayika Nakshatra',
    taraNumber: 9,
    taraName: 'Parama Mitra',
    cycleNumber: 2,
    taraPositionNote: '9th Tara (Parama Mitra) · 2nd Cycle (Anujanma)',
    tone: 'Supportive',
    significance:
      'Represents crowds, communities, large gatherings, and collective prosperity (9th Parama Mitra Tara of 2nd cycle, typically 8th or 9th sign from Moon).',
    transitRule:
      'Jupiter expands networks & auspicious gatherings; Saturn rewards disciplined institutional gains; Rahu boosts large/foreign visibility (Ketu brings group alienation); Venus/Mercury fuel celebrations & outreach; Mars/Sun take charge. Benefics peak with 4+ BAV bindus.',
    plainEnglish: (nakName) =>
      `Your networking and community-gain star is ${nakName}: supportive planets here reward gatherings, group ventures, and public outreach—especially when backed by strong bindus.`,
  },
  {
    count: 22,
    name: 'Vainashika',
    title: '22nd — Vainashika Nakshatra',
    taraNumber: 4,
    taraName: 'Kshema',
    cycleNumber: 3,
    taraPositionNote: '4th Tara (Kshema) · 3rd Cycle — Classical Primary Destructive Trigger',
    tone: 'Watchful',
    significance:
      'Classical "star of destruction" (paralleling the 64th Navamsha, with its 4th pada being the 88th Navamsha; usually 10th or 11th sign from Moon).',
    transitRule:
      'Saturn strains work/finances & collapses fragile structures; Rahu/Ketu trigger betrayal or abrupt endings; Mars/Sun spark acute conflicts/accidents; Jupiter acts as a damage-control shield exposing weak links safely; Venus/Mercury cause brief leaks/miscommunication. Malefics soften sharply with 4+ BAV bindus; active MD/AD lord multiplies impact.',
    plainEnglish: (nakName) =>
      `Your primary caution star is ${nakName}: harsh transits here expose weak foundations (though Jupiter acts as a protective damage-control shield and strong Ashtakavarga bindus cushion the blow).`,
  },
  {
    count: 25,
    name: 'Manasa',
    title: '25th — Manasa Nakshatra',
    taraNumber: 7,
    taraName: 'Naidhana',
    cycleNumber: 3,
    taraPositionNote: '7th Tara (Naidhana) · 3rd Cycle (Trijanma)',
    tone: 'Turning Point',
    significance:
      'Directly governs emotional resilience, sleep, and the subconscious mind (7th Naidhana Tara of 3rd cycle, typically 11th or 12th sign from Moon).',
    transitRule:
      'Jupiter brings deep mental clarity & healing; Saturn triggers fatigue, pessimism & poor sleep (especially in Sade Sati); Rahu stirs racing anxiety (Ketu brings detachment/introspection); Mars/Sun spark irritability & burnout; Venus/Mercury soothe. Malefics cause far less distress with 4+ BAV bindus.',
    plainEnglish: (nakName) =>
      `Your subconscious peace star is ${nakName}: Jupiter and Venus bring genuine calm and clarity, while harsh transits make sleep protection and grounded counsel essential.`,
  },
  {
    count: 27,
    name: 'Abhisheka',
    title: '27th — Abhisheka Nakshatra',
    taraNumber: 9,
    taraName: 'Parama Mitra',
    cycleNumber: 3,
    taraPositionNote: '9th Tara (Parama Mitra) · 3rd Cycle (Immediately Before Janma)',
    tone: 'Supportive',
    significance:
      '"Anointing" or coronation star—marks peak public recognition, awards, and status elevation right before a new cycle begins (usually 12th or 1st sign from Moon).',
    transitRule:
      'Jupiter delivers classic coronation, promotions & honors; Saturn grants hard-earned senior authority; Sun/Mars win high-stakes visibility; Venus/Mercury bring rewards & prestige; Rahu lifts status unconventionally (Ketu brings quiet mastery). Multiplied by active MD/AD lord and maximized by 4+ BAV bindus.',
    plainEnglish: (nakName) =>
      `Your recognition and "coronation" star is ${nakName}: favorable planets—especially Jupiter or your active period lord backed by strong Ashtakavarga—deliver promotions, honors, and well-earned status.`,
  },
];

export function computeZodiacSpecialPoints(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
): ZodiacSpecialPointsBundle {
  const fixedZodiacHits: FixedZodiacHit[] = [];
  const pushkaraNavamshaTargets: Array<PlanetId | 'Lagna'> = [];
  const pushkaraBhagaTargets: Array<PlanetId | 'Lagna'> = [];
  const mrityuBhagaTargets: Array<PlanetId | 'Lagna'> = [];
  const gandantaTargets: Array<PlanetId | 'Lagna'> = [];
  const vargottamaTargets: Array<PlanetId | 'Lagna'> = [];

  const bodies: Array<{ target: PlanetId | 'Lagna'; longitude: number; houseLabel: string }> = [
    { target: 'Lagna', longitude: ascendant.longitude, houseLabel: 'Ascendant (1st house)' },
    ...planets.map((p) => ({
      target: p.id as PlanetId | 'Lagna',
      longitude: p.longitude,
      houseLabel: `House ${p.wholeSignHouse}`,
    })),
  ];

  for (const body of bodies) {
    const norm = normalizeDegrees(body.longitude);
    const signIndex = Math.floor(norm / 30) % 12;
    const signName = SIGNS[signIndex].english;
    const degreeInSign = norm % 30;
    const degreeFormatted = formatDegMin(degreeInSign);

    // 1. Pushkara Navamsha
    const pn = isPushkaraNavamsha(norm);
    if (pn.active) {
      pushkaraNavamshaTargets.push(body.target);
      fixedZodiacHits.push({
        pointType: 'Pushkara Navamsha',
        target: body.target,
        signIndex,
        signName,
        degreeInSign,
        degreeFormatted,
        subLabel: `Pada ${pn.padaInSign}/9 → D-9 ${pn.navamshaSignName}`,
        tone: 'Supportive',
        significance:
          'Zone of inherent nourishment and grace (24 fixed Navamshas). Even if otherwise challenged or debilitated, a planet here protects, heals, and delivers steady growth during its Dasha.',
        plainEnglishNote: `${body.target} sits in a nourishing blessing zone (${signName} ${degreeFormatted}), helping its life areas recover smoothly and grow steadily over time.`,
      });
    }

    // 2. Pushkara Bhaga (±1° orb)
    const pb = checkPushkaraBhaga(norm, 1.0);
    if (pb.active) {
      pushkaraBhagaTargets.push(body.target);
      fixedZodiacHits.push({
        pointType: 'Pushkara Bhaga',
        target: body.target,
        signIndex,
        signName,
        degreeInSign,
        degreeFormatted,
        referenceDegree: pb.exactDegree,
        orbDeg: pb.orbDeg,
        subLabel: `Exact ${pb.exactDegree}° ${signName} (orb ${pb.orbDeg.toFixed(2)}°)`,
        tone: 'Supportive',
        significance:
          'One of the 12 supreme fortune degrees of the zodiac—even more potent than Pushkara Navamsha. Grants extraordinary resilience, timely protection, and fortunate outcomes.',
        plainEnglishNote: `${body.target} sits right on a rare high-fortune degree (${pb.exactDegree}° ${signName}), lending strong protection and good luck whenever it activates.`,
      });
    }

    // 3. Mrityu Bhaga (±1° orb)
    const mb = checkMrityuBhaga(body.target, norm, 1.0);
    if (mb.active) {
      mrityuBhagaTargets.push(body.target);
      fixedZodiacHits.push({
        pointType: 'Mrityu Bhaga',
        target: body.target,
        signIndex,
        signName,
        degreeInSign,
        degreeFormatted,
        referenceDegree: mb.exactDegree,
        orbDeg: mb.orbDeg,
        subLabel: `Critical ${mb.exactDegree}° ${signName} (orb ${mb.orbDeg.toFixed(2)}°)`,
        tone: 'Watchful',
        significance:
          'Classical critical vulnerability degree (Mrityu Bhaga). Weakens a planet’s protective shield over its significations, increasing exposure to sudden setbacks, health flare-ups, or accidents during its Dasha or harsh malefic transits.',
        plainEnglishNote: `${body.target} sits on a sensitive vulnerability degree (${mb.exactDegree}° ${signName}): during its active periods or tough transits, treat health, travel safety, and big decisions with extra care instead of cutting corners.`,
      });
    }

    // 4. Gandanta (Water–Fire 3°20' edge)
    const gd = checkGandanta(norm);
    if (gd.active) {
      gandantaTargets.push(body.target);
      fixedZodiacHits.push({
        pointType: 'Gandanta',
        target: body.target,
        signIndex,
        signName,
        degreeInSign,
        degreeFormatted,
        orbDeg: gd.distanceFromEdgeDeg,
        subLabel: `${gd.junctionName} · ${gd.side} (${gd.distanceFromEdgeDeg.toFixed(2)}° from edge)`,
        tone: 'Transformative',
        significance:
          'Karmic knot spanning the last 3°20\' of Water and first 3°20\' of Fire signs. Signals intense life transitions, unfinished emotional themes, and heightened volatility—especially in early life or during its Dasha.',
        plainEnglishNote: `${body.target} sits at a deep water-to-fire turning junction (${gd.junctionName}), bringing intense personal transitions that reward patience, emotional grounding, and steady pace.`,
      });
    }

    // 5. Vargottama Navamsha
    const vg = isVargottama(norm);
    if (vg.active) {
      vargottamaTargets.push(body.target);
      fixedZodiacHits.push({
        pointType: 'Vargottama',
        target: body.target,
        signIndex,
        signName,
        degreeInSign,
        degreeFormatted,
        subLabel: `${vg.modality} Pada ${vg.padaInSign}/9 (Same sign in D-1 & D-9)`,
        tone: 'Supportive',
        significance:
          'Occupies the exact same sign in both D-1 Rashi and D-9 Navamsha. Stabilizes the planet’s promise and confers dependable strength comparable to sitting in its own sign.',
        plainEnglishNote: `${body.target} is doubled in strength (${signName} in both your birth chart and deeper destiny chart), giving its promises unusual staying power and reliability.`,
      });
    }
  }

  // ============================================================================
  // SPECIAL NAKSHATRAS FROM NATAL MOON
  // ============================================================================
  const moon = planets.find((p) => p.id === 'Moon')!;
  const janmaIdx = moon.nakshatraIndex;
  const lagnaNakIdx = Math.min(
    26,
    Math.max(0, Math.floor(normalizeDegrees(ascendant.longitude) / (360 / 27))),
  );

  const specialNakshatras: SpecialNakshatraEntry[] = SPECIAL_NAKSHATRA_DEFS.map((def) => {
    const nakshatraIndex = (janmaIdx + (def.count - 1)) % 27;
    const nak = NAKSHATRAS[nakshatraIndex];
    const startLon = nakshatraIndex * (360 / 27);
    const endLon = (nakshatraIndex + 1) * (360 / 27);
    const s1 = Math.floor(startLon / 30) % 12;
    const s2 = Math.floor((endLon - 1e-6) / 30) % 12;
    const h1 = getWholeSignHouse(s1, moon.signIndex);
    const h2 = getWholeSignHouse(s2, moon.signIndex);
    const ordinal = (n: number) =>
      n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
    const signFromMoonLabel =
      s1 === s2
        ? `${ordinal(h1)} sign from Moon`
        : `${ordinal(h1)}–${ordinal(h2)} sign from Moon`;
    const natalPlanets = planets
      .filter((p) => p.nakshatraIndex === nakshatraIndex)
      .map((p) => p.id);
    return {
      countFromMoon: def.count,
      name: def.name,
      title: def.title,
      nakshatraIndex,
      nakshatraName: nak.name,
      nakshatraLord: nak.lord,
      signSpan: getNakshatraSpanLabel(nakshatraIndex),
      taraNumber: def.taraNumber,
      taraName: def.taraName,
      cycleNumber: def.cycleNumber,
      taraPositionNote: def.taraPositionNote,
      signFromMoonLabel,
      natalPlanets,
      hasLagna: lagnaNakIdx === nakshatraIndex,
      tone: def.tone,
      significance: def.significance,
      transitRule: def.transitRule,
      plainEnglishNote: def.plainEnglish(nak.name, nak.lord),
    };
  });

  // ============================================================================
  // BHRIGU BINDU (Matches src/engine/nadi.ts exact midpoint Rahu → Moon)
  // ============================================================================
  const rahu = planets.find((p) => p.id === 'Rahu')!;
  const diffMoonRahu = normalizeDegrees(moon.longitude - rahu.longitude);
  const bbLon = normalizeDegrees(rahu.longitude + diffMoonRahu / 2);
  const bbSignIndex = Math.floor(bbLon / 30) % 12;
  const bbDegInSign = bbLon % 30;
  const bbHouse = getWholeSignHouse(bbSignIndex, ascendant.signIndex);
  const bbNakIdx = Math.min(26, Math.floor(bbLon / (360 / 27)));
  const bbPada = Math.min(4, Math.floor((bbLon % (360 / 27)) / (360 / 108)) + 1);
  const bbOppSign = (bbSignIndex + 6) % 12;
  const bbNatalNear = planets
    .filter((p) => angularDistance(p.longitude, bbLon) <= 5.0)
    .map((p) => p.id);
  const bbHouseTheme = HOUSE_THEMES_PLAIN[bbHouse] ?? 'defining personal milestones';

  const bhriguBindu: BhriguBinduDetail = {
    longitude: bbLon,
    signIndex: bbSignIndex,
    signName: SIGNS[bbSignIndex].english,
    degreeInSign: bbDegInSign,
    degreeFormatted: formatDegMin(bbDegInSign),
    houseFromLagna: bbHouse,
    nakshatraIndex: bbNakIdx,
    nakshatraName: NAKSHATRAS[bbNakIdx].name,
    pada: bbPada,
    oppositeSignIndex: bbOppSign,
    oppositeSignName: SIGNS[bbOppSign].english,
    natalPlanetsNear: bbNatalNear,
    houseThemePlain: bbHouseTheme,
    transitRule: `Whenever Jupiter, Saturn, Rahu, or Ketu transits over ${SIGNS[bbSignIndex].english} ${formatDegMin(bbDegInSign)} (or casts a Parashari aspect onto House ${bbHouse}), expect a defining, high-visibility event around ${bbHouseTheme}.`,
  };

  // ============================================================================
  // YOGI & AVAYOGI POINTS
  // ============================================================================
  const sun = planets.find((p) => p.id === 'Sun')!;
  const yogiLongitude = normalizeDegrees(sun.longitude + moon.longitude + 93 + 20 / 60);
  const yogiSignIndex = Math.floor(yogiLongitude / 30) % 12;
  const yogiNakInfo = getNakshatraInfo(yogiLongitude);
  const yogiNakIdx = yogiNakInfo.nakshatraIndex;
  const yogiPlanet = yogiNakInfo.nakshatraLord;
  const duplicateYogi = SIGNS[yogiSignIndex].lord;
  const yogiHouse = getWholeSignHouse(yogiSignIndex, ascendant.signIndex);

  // Avayogi = 6th Nakshatra inclusively from Yogi (+5 stars = +66°40')
  const avayogiLongitude = normalizeDegrees(yogiLongitude + (5 * 360) / 27);
  const avayogiSignIndex = Math.floor(avayogiLongitude / 30) % 12;
  const avayogiNakInfo = getNakshatraInfo(avayogiLongitude);
  const avayogiNakIdx = (yogiNakIdx + 5) % 27;
  const avayogiPlanet = NAKSHATRAS[avayogiNakIdx].lord;
  const avayogiHouse = getWholeSignHouse(avayogiSignIndex, ascendant.signIndex);

  const natalPlanetsInYogiNak = planets
    .filter((p) => p.nakshatraIndex === yogiNakIdx)
    .map((p) => p.id);
  const natalPlanetsInAvayogiNak = planets
    .filter((p) => p.nakshatraIndex === avayogiNakIdx)
    .map((p) => p.id);

  const yogiAvayogi: YogiAvayogiDetail = {
    yogiLongitude,
    yogiSignIndex,
    yogiSignName: SIGNS[yogiSignIndex].english,
    yogiDegreeFormatted: formatDegMin(yogiLongitude % 30),
    yogiNakshatraIndex: yogiNakIdx,
    yogiNakshatraName: NAKSHATRAS[yogiNakIdx].name,
    yogiPada: yogiNakInfo.pada,
    yogiPlanet,
    duplicateYogi,
    yogiHouseFromLagna: yogiHouse,
    avayogiLongitude,
    avayogiSignIndex,
    avayogiSignName: SIGNS[avayogiSignIndex].english,
    avayogiDegreeFormatted: formatDegMin(avayogiLongitude % 30),
    avayogiNakshatraIndex: avayogiNakIdx,
    avayogiNakshatraName: NAKSHATRAS[avayogiNakIdx].name,
    avayogiPada: avayogiNakInfo.pada,
    avayogiPlanet,
    avayogiHouseFromLagna: avayogiHouse,
    natalPlanetsInYogiNak,
    natalPlanetsInAvayogiNak,
    plainEnglishSummary: `${yogiPlanet} is your natural "flow & support" helper (Yogi planet, anchored in ${SIGNS[yogiSignIndex].english} / House ${yogiHouse}): its periods and transits over ${SIGNS[yogiSignIndex].english} ${formatDegMin(yogiLongitude % 30)} tend to bring smoother gains and timely backing. Conversely, ${avayogiPlanet} is your "speed-bump" planet (Avayogi, anchored in ${SIGNS[avayogiSignIndex].english} / House ${avayogiHouse}): expect extra friction or delays when it leads a period or gets activated by transit, so build in extra buffer.`,
  };

  // ============================================================================
  // SPECIAL DREKKANAS (Sarpa, Ayudha, Nigada, Pakshi)
  // ============================================================================
  const specialDrekkanas: SpecialDrekkanaPlacement[] = [];
  for (const body of bodies) {
    const res = getSpecialDrekkanaCategories(body.longitude);
    if (res.categories.length === 0) continue;
    const signName = SIGNS[res.signIndex].english;
    const degFormatted = formatDegMin(body.longitude % 30);
    const bodyNak = getNakshatraInfo(body.longitude);
    const metaList = res.categories.map((c) => SPECIAL_DREKKANA_META[c]);
    specialDrekkanas.push({
      target: body.target,
      longitude: body.longitude,
      signIndex: res.signIndex,
      signName,
      decanate: res.decanate,
      degreeFormatted: degFormatted,
      nakshatraIndex: bodyNak.nakshatraIndex,
      nakshatraName: bodyNak.nakshatraName,
      pada: bodyNak.pada,
      categories: res.categories,
      summary: metaList.map((m) => m.theme).join(' '),
      dashaColoring: metaList.map((m) => m.dashaColoring).join(' '),
      plainEnglishNote: `${body.target} (${signName} ${degFormatted}, ${bodyNak.nakshatraName} Pada ${bodyNak.pada}, Decanate ${res.decanate}) carries ${res.categories.join(' & ')} Drekkana coloring: ${metaList.map((m) => m.plainEnglish).join('; ')}.`,
    });
  }

  // ============================================================================
  // PLAIN-ENGLISH HIGHLIGHTS SUMMARY
  // ============================================================================
  const keyPlainHighlights: string[] = [];
  if (pushkaraBhagaTargets.length > 0 || pushkaraNavamshaTargets.length > 0) {
    const parts: string[] = [];
    if (pushkaraBhagaTargets.length > 0) {
      parts.push(`rare Pushkara Bhaga fortune degree on ${pushkaraBhagaTargets.join(', ')}`);
    }
    if (pushkaraNavamshaTargets.length > 0) {
      parts.push(`nourishing Pushkara Navamsha on ${pushkaraNavamshaTargets.join(', ')}`);
    }
    keyPlainHighlights.push(`Built-in chart protection: ${parts.join(' and ')}.`);
  }
  if (vargottamaTargets.length > 0) {
    keyPlainHighlights.push(
      `Vargottama stability: ${vargottamaTargets.join(', ')} repeat the same sign in both birth and destiny charts, anchoring steady results.`,
    );
  }
  if (mrityuBhagaTargets.length > 0) {
    keyPlainHighlights.push(
      `Sensitive degree caution (Mrityu Bhaga): ${mrityuBhagaTargets.join(', ')} sit on delicate degrees—avoid shortcuts during their active cycles.`,
    );
  }
  if (gandantaTargets.length > 0) {
    keyPlainHighlights.push(
      `Karmic transition knot (Gandanta): ${gandantaTargets.join(', ')} lie on a water–fire border, bringing memorable turning points that call for patience.`,
    );
  }
  keyPlainHighlights.push(
    `Bhrigu Bindu destiny point falls in House ${bbHouse} (${bhriguBindu.signName} ${bhriguBindu.degreeFormatted}) — slow-planet transits here spark landmark events in ${bbHouseTheme}.`,
  );
  keyPlainHighlights.push(
    `Yogi helper planet is ${yogiPlanet} (easier gains & support) while Avayogi friction planet is ${avayogiPlanet} (extra patience & buffer needed).`,
  );

  return {
    fixedZodiacHits,
    pushkaraNavamshaTargets,
    pushkaraBhagaTargets,
    mrityuBhagaTargets,
    gandantaTargets,
    vargottamaTargets,
    specialNakshatras,
    bhriguBindu,
    yogiAvayogi,
    specialDrekkanas,
    keyPlainHighlights,
    citation:
      'Phaladeepika, Jataka Parijata, Brihat Jataka Ch. 27, Bhrigu Nadi & Seshadri Iyer Yogi/Avayogi Sphuta System',
  };
}

// ============================================================================
// DASHA + LIVE TRANSIT EVALUATOR FOR EXTENDED SENSITIVE POINTS
// ============================================================================

export function evaluateDashaSpecialPointSignals(params: {
  bundle: ZodiacSpecialPointsBundle;
  mdPlanet: PlanetId;
  adPlanet: PlanetId | null;
  pdPlanet: PlanetId | null;
  sdPlanet?: PlanetId | null;
  natalPlanets: PlanetPosition[];
  transitPlanets: Array<{
    id: PlanetId;
    longitude: number;
    signIndex: number;
    signName: string;
    isRetrograde?: boolean;
  }>;
  ashtakavarga?: AshtakavargaResult;
  transitDateIso?: string;
  periodStartIso?: string;
  periodEndIso?: string;
  periodTrajectories?: Array<{
    planet: PlanetId;
    samples: Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>;
  }>;
}): { signals: DashaSpecialPointSignal[]; scoreDelta: number } {
  const {
    bundle,
    mdPlanet,
    adPlanet,
    pdPlanet,
    sdPlanet = null,
    natalPlanets,
    transitPlanets,
    ashtakavarga,
    transitDateIso,
    periodStartIso,
    periodEndIso,
    periodTrajectories = [],
  } = params;

  const signals: DashaSpecialPointSignal[] = [];
  let scoreDelta = 0;

  const activeRoles: Array<{
    role: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
    planet: PlanetId;
  }> = [{ role: 'Mahadasha', planet: mdPlanet }];
  if (adPlanet && adPlanet !== mdPlanet) {
    activeRoles.push({ role: 'Antardasha', planet: adPlanet });
  }
  if (pdPlanet && pdPlanet !== mdPlanet && pdPlanet !== adPlanet) {
    activeRoles.push({ role: 'Pratyantardasha', planet: pdPlanet });
  }
  if (sdPlanet && sdPlanet !== mdPlanet && sdPlanet !== adPlanet && sdPlanet !== pdPlanet) {
    activeRoles.push({ role: 'Sukshmadasha', planet: sdPlanet });
  }
  const activeRoleSet = new Set<PlanetId>(activeRoles.map((r) => r.planet));
  const transitById = new Map(transitPlanets.map((tp) => [tp.id, tp]));
  const natalById = new Map(natalPlanets.map((p) => [p.id, p]));
  const dateLabel = transitDateIso ?? 'Selected Date';

  // Deduplicate period trajectories per planet and ensure the live transitDate snapshot is included
  const samplesByPlanet = new Map<PlanetId, Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>>();
  for (const traj of periodTrajectories) {
    if (!traj.samples || traj.samples.length === 0) continue;
    const existing = samplesByPlanet.get(traj.planet);
    if (!existing || traj.samples.length > existing.length) {
      samplesByPlanet.set(
        traj.planet,
        [...traj.samples].sort((a, b) => a.dateIso.localeCompare(b.dateIso)),
      );
    }
  }
  if (transitDateIso) {
    for (const [pid, samples] of samplesByPlanet.entries()) {
      const liveTp = transitById.get(pid);
      if (!liveTp) continue;
      const alreadyHas = samples.some((s) => s.dateIso === transitDateIso);
      if (!alreadyHas) {
        const firstIso = samples[0]?.dateIso;
        const lastIso = samples[samples.length - 1]?.dateIso;
        if (firstIso && lastIso && transitDateIso >= firstIso && transitDateIso <= lastIso) {
          samples.push({
            dateIso: transitDateIso,
            lon: liveTp.longitude,
            isRetrograde: liveTp.isRetrograde,
          });
          samples.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
        }
      }
    }
  }

  const DAY_MS = 86_400_000;
  const computeDaysInclusive = (startIso: string, endIso: string): number => {
    const startMs = Date.parse(startIso);
    const endMs = Date.parse(endIso);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 1;
    return Math.max(1, Math.round(Math.abs(endMs - startMs) / DAY_MS) + 1);
  };

  // Natal Dasha-lord window covers the active Dasha period bounds when known
  const natalPeriodWindow: Pick<
    DashaSpecialPointSignal,
    'windowStartIso' | 'windowEndIso' | 'durationDays' | 'windowLabel'
  > =
    periodStartIso && periodEndIso
      ? {
          windowStartIso: periodStartIso,
          windowEndIso: periodEndIso,
          durationDays: computeDaysInclusive(periodStartIso, periodEndIso),
          windowLabel: 'Active Dasha Period',
        }
      : {
          windowLabel: 'Active Dasha Period',
        };

  const findTrajectoryWindow = (
    planet: PlanetId,
    predicate: (lon: number) => boolean,
    targetLon?: number,
    fallbackLabel?: string,
  ): Pick<
    DashaSpecialPointSignal,
    'windowStartIso' | 'windowEndIso' | 'peakDateIso' | 'durationDays' | 'windowLabel'
  > => {
    const samples = samplesByPlanet.get(planet);
    if (samples && samples.length > 0) {
      const runs: Array<Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>> = [];
      let current: Array<{ dateIso: string; lon: number; isRetrograde?: boolean }> = [];
      for (const s of samples) {
        if (predicate(s.lon)) {
          current.push(s);
        } else if (current.length > 0) {
          runs.push(current);
          current = [];
        }
      }
      if (current.length > 0) runs.push(current);

      if (runs.length > 0) {
        const refMs = transitDateIso ? Date.parse(transitDateIso) : NaN;
        let chosen = runs[0];
        if (Number.isFinite(refMs)) {
          const containing = runs.find(
            (r) => Date.parse(r[0].dateIso) <= refMs && refMs <= Date.parse(r[r.length - 1].dateIso),
          );
          if (containing) {
            chosen = containing;
          } else {
            let bestDist = Infinity;
            for (const r of runs) {
              const mid = r[Math.floor(r.length / 2)];
              const dist = Math.abs(Date.parse(mid.dateIso) - refMs);
              if (dist < bestDist) {
                bestDist = dist;
                chosen = r;
              }
            }
          }
        }

        const windowStartIso = chosen[0].dateIso;
        const windowEndIso = chosen[chosen.length - 1].dateIso;
        let peakDateIso = chosen[Math.floor(chosen.length / 2)].dateIso;
        if (targetLon !== undefined) {
          let bestOrb = Infinity;
          for (const s of chosen) {
            const d = angularDistance(s.lon, targetLon);
            if (d < bestOrb) {
              bestOrb = d;
              peakDateIso = s.dateIso;
            }
          }
        }
        return {
          windowStartIso,
          windowEndIso,
          peakDateIso,
          durationDays: computeDaysInclusive(windowStartIso, windowEndIso),
          windowLabel: fallbackLabel,
        };
      }
    }

    return {
      windowStartIso: transitDateIso,
      windowEndIso: transitDateIso,
      peakDateIso: transitDateIso,
      windowLabel: fallbackLabel ?? 'Transit Date Snapshot',
    };
  };

  // 1. Natal Fixed Zodiacal Degrees & Segments on active MD/AD/PD lords
  for (const { role, planet } of activeRoles) {
    const weight = role === 'Mahadasha' ? 2 : 1;
    const natalHits = bundle.fixedZodiacHits.filter((h) => h.target === planet);

    for (const hit of natalHits) {
      if (hit.pointType === 'Pushkara Bhaga') {
        scoreDelta += weight * 2;
        signals.push({
          id: `natal-pb-${role}-${planet}`,
          category: 'Fixed Segment (Natal)',
          label: `Natal Pushkara Bhaga (${hit.signName} ${hit.degreeFormatted})`,
          planet,
          roleTag: `${role} Lord`,
          tone: 'Supportive',
          headline: `${role} lord ${planet} sits on an exact Pushkara Bhaga fortune degree`,
          detail: `Natally placed at ${hit.signName} ${hit.degreeFormatted} (exact ${hit.referenceDegree}°, orb ${hit.orbDeg?.toFixed(2)}°). Even under heavy transit pressure, ${planet} carries deep built-in protection, recovery power, and fortunate timing throughout this ${role}.`,
          plainAdvice: `Trust disciplined long-term initiatives backed by ${planet}—this placement reliably cushions setbacks and rewards steady execution.`,
          scoreDelta: weight * 2,
          ...natalPeriodWindow,
        });
      } else if (hit.pointType === 'Pushkara Navamsha') {
        scoreDelta += weight;
        signals.push({
          id: `natal-pn-${role}-${planet}`,
          category: 'Fixed Segment (Natal)',
          label: `Natal Pushkara Navamsha (${hit.subLabel})`,
          planet,
          roleTag: `${role} Lord`,
          tone: 'Supportive',
          headline: `${role} lord ${planet} occupies a nourishing Pushkara Navamsha`,
          detail: `Natally at ${hit.signName} ${hit.degreeFormatted} (${hit.subLabel}). This segment heals weaknesses and stabilizes growth—even if ${planet} appears stressed in D-1, it reliably delivers protective, nourishing results during its period.`,
          plainAdvice: `Invest in sustainable skills, health recovery, and steady wealth-building—growth compounds cleanly here.`,
          scoreDelta: weight,
          ...natalPeriodWindow,
        });
      } else if (hit.pointType === 'Vargottama') {
        scoreDelta += weight;
        signals.push({
          id: `natal-vg-${role}-${planet}`,
          category: 'Fixed Segment (Natal)',
          label: `Natal Vargottama (${hit.signName} D-1 & D-9)`,
          planet,
          roleTag: `${role} Lord`,
          tone: 'Supportive',
          headline: `${role} lord ${planet} is Vargottama — doubled structural strength`,
          detail: `${planet} holds ${hit.signName} in both D-1 and D-9 (${hit.subLabel}), giving it own-sign-grade staying power. Results promised by this ${role} materialize cleanly and last.`,
          plainAdvice: `Commit to durable foundations—what you build under a Vargottama ${role} lord tends to stick.`,
          scoreDelta: weight,
          ...natalPeriodWindow,
        });
      } else if (hit.pointType === 'Mrityu Bhaga') {
        // Check if any transiting malefic is currently hitting or aspecting this natal Mrityu Bhaga planet
        const natalPos = natalById.get(planet);
        const hittingMalefics = natalPos
          ? transitPlanets.filter(
              (tp) =>
                HARD_MALEFICS.has(tp.id) &&
                (angularDistance(tp.longitude, natalPos.longitude) <= 4.0 ||
                  getParashariAspectedSigns(tp.id, tp.signIndex).includes(natalPos.signIndex)),
            )
          : [];
        const maleficHitNote =
          hittingMalefics.length > 0
            ? ` LIVE ALERT (${dateLabel}): Transiting ${hittingMalefics.map((m) => m.id).join(', ')} is directly triggering this Mrityu Bhaga planet right now—risk of sudden crisis, acute health/accident vulnerability, or abrupt breakdown in ${planet}'s houses is sharply elevated.`
            : ` While not struck by an exact malefic degree today, ${planet} cannot reliably shield its houses from carelessness during its own ${role}.`;
        const pen = hittingMalefics.length > 0 ? -(weight * 2 + 2) : -weight * 2;
        scoreDelta += pen;
        signals.push({
          id: `natal-mb-${role}-${planet}`,
          category: 'Fixed Segment (Natal)',
          label: `Natal Mrityu Bhaga (${hit.signName} ${hit.degreeFormatted})`,
          planet,
          roleTag: `${role} Lord`,
          tone: 'Watchful',
          headline: `${role} lord ${planet} sits in Mrityu Bhaga (critical vulnerability degree)`,
          detail: `Natally at ${hit.signName} ${hit.degreeFormatted} (critical ${hit.referenceDegree}°, orb ${hit.orbDeg?.toFixed(2)}°). ${planet} loses its usual protective shield over its significations.${maleficHitNote}`,
          plainAdvice: `Do not gamble with health, travel safety, or unverified contracts during this ${role}. Maintain insurance, medical checkups, and conservative cash reserves.`,
          scoreDelta: pen,
          ...natalPeriodWindow,
        });
      } else if (hit.pointType === 'Gandanta') {
        scoreDelta -= weight;
        signals.push({
          id: `natal-gd-${role}-${planet}`,
          category: 'Fixed Segment (Natal)',
          label: `Natal Gandanta (${hit.subLabel})`,
          planet,
          roleTag: `${role} Lord`,
          tone: 'Turning Point',
          headline: `${role} lord ${planet} carries a Water–Fire Gandanta karmic knot`,
          detail: `Natally at ${hit.signName} ${hit.degreeFormatted} (${hit.subLabel}). This ${role} surfaces unresolved karmic knots, high emotional volatility, and decisive life transitions that cannot be half-fixed.`,
          plainAdvice: `Expect non-linear shifts rather than smooth predictability; stay emotionally grounded and avoid burning bridges in the heat of the moment.`,
          scoreDelta: -weight,
          ...natalPeriodWindow,
        });
      }
    }

    // 2. Yogi / Avayogi Role of active MD/AD/PD lord
    if (planet === bundle.yogiAvayogi.yogiPlanet) {
      scoreDelta += weight * 2;
      signals.push({
        id: `yogi-lord-${role}-${planet}`,
        category: 'Yogi / Avayogi',
        label: `Active Yogi Planet (${planet})`,
        planet,
        roleTag: `${role} Lord`,
        tone: 'Supportive',
        headline: `${role} lord ${planet} is your natal Yogi Planet (natural flow & support)`,
        detail: `Your Yogi Point falls in ${bundle.yogiAvayogi.yogiNakshatraName} (${bundle.yogiAvayogi.yogiSignName}, H${bundle.yogiAvayogi.yogiHouseFromLagna}), making ${planet} your chart's innate abundance and timely-support conduit. Running ${planet}'s ${role} lowers resistance and attracts helpful people and opportunities.`,
        plainAdvice: `Lean forward on high-value applications, launches, and strategic partnerships during this ${role}.`,
        scoreDelta: weight * 2,
        ...natalPeriodWindow,
      });
    } else if (planet === bundle.yogiAvayogi.avayogiPlanet) {
      scoreDelta -= weight * 2;
      signals.push({
        id: `avayogi-lord-${role}-${planet}`,
        category: 'Yogi / Avayogi',
        label: `Active Avayogi Planet (${planet})`,
        planet,
        roleTag: `${role} Lord`,
        tone: 'Watchful',
        headline: `${role} lord ${planet} is your natal Avayogi Planet (persistent bottleneck)`,
        detail: `Your Avayogi Point falls in ${bundle.yogiAvayogi.avayogiNakshatraName} (${bundle.yogiAvayogi.avayogiSignName}, H${bundle.yogiAvayogi.avayogiHouseFromLagna}), making ${planet} a recurring source of friction, delays, and unforced bottlenecks. Results require noticeably more effort and double-checking.`,
        plainAdvice: `Build extra margin into budgets and timelines; expect plans driven by ${planet} to need a second pass before clearing.`,
        scoreDelta: -weight * 2,
        ...natalPeriodWindow,
      });
    }

    // 3. Special Drekkana Coloring on active MD/AD/PD lord
    const specDrek = bundle.specialDrekkanas.find((d) => d.target === planet);
    if (specDrek) {
      const hasFriction =
        specDrek.categories.includes('Sarpa') ||
        specDrek.categories.includes('Ayudha') ||
        specDrek.categories.includes('Nigada');
      const delta = hasFriction ? -1 : 0;
      scoreDelta += delta;
      signals.push({
        id: `spec-drek-${role}-${planet}`,
        category: 'Special Drekkana',
        label: `${specDrek.categories.join(' + ')} Drekkana (${specDrek.signName} Decanate ${specDrek.decanate})`,
        planet,
        roleTag: `${role} Lord`,
        tone: hasFriction ? 'Watchful' : 'Turning Point',
        headline: `${role} lord ${planet} colors this period with ${specDrek.categories.join(' & ')} Drekkana energy`,
        detail: `${specDrek.dashaColoring} (Natal placement: ${specDrek.signName} ${specDrek.degreeFormatted}).`,
        plainAdvice: specDrek.categories.includes('Pakshi')
          ? `Stay flexible with travel, shifting schedules, or relocation openings rather than clinging to rigid plans.`
          : specDrek.categories.includes('Nigada')
            ? `Avoid signing restrictive long-term lock-ins or taking on avoidable obligations until current commitments clear.`
            : specDrek.categories.includes('Ayudha')
              ? `Channel sharp focus into decisive action and clean problem-solving; guard against heated disputes, rash surgery, or physical accidents.`
              : `Insist on full transparency in deals and relationships so subtle entanglements do not linger unresolved.`,
        scoreDelta: delta,
        ...natalPeriodWindow,
      });
    }
  }

  // 4. Live Transits of MD/AD/PD lords + Slow Movers over Fixed Zodiacal Segments
  const transitCandidates = new Set<PlanetId>([
    ...activeRoleSet,
    'Jupiter',
    'Saturn',
    'Rahu',
    'Ketu',
    'Mars',
  ]);

  // Reusable period-trajectory run collector: groups contiguous samples matching a key
  // (returning null for non-matching samples) so all extended transits stay visible across
  // the full Dasha period regardless of which single transitDate is currently inspected.
  const collectTrajectoryRuns = <K extends string | number>(
    planet: PlanetId,
    matcher: (lon: number) => K | null,
  ): Array<{
    key: K;
    windowStartIso: string;
    windowEndIso: string;
    durationDays: number;
    samples: Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>;
  }> | null => {
    const samples = samplesByPlanet.get(planet);
    if (!samples || samples.length === 0) return null;
    const runs: Array<{
      key: K;
      samples: Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>;
    }> = [];
    let current: {
      key: K;
      samples: Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>;
    } | null = null;
    for (const s of samples) {
      const k = matcher(s.lon);
      if (k !== null) {
        if (current && current.key === k) {
          current.samples.push(s);
        } else {
          if (current) runs.push(current);
          current = { key: k, samples: [s] };
        }
      } else if (current) {
        runs.push(current);
        current = null;
      }
    }
    if (current) runs.push(current);
    return runs.map((r) => {
      const windowStartIso = r.samples[0].dateIso;
      const windowEndIso = r.samples[r.samples.length - 1].dateIso;
      return {
        key: r.key,
        windowStartIso,
        windowEndIso,
        durationDays: computeDaysInclusive(windowStartIso, windowEndIso),
        samples: r.samples,
      };
    });
  };

  const findClosestPeak = (
    samples: Array<{ dateIso: string; lon: number }>,
    targetLon?: number,
  ): { peakDateIso: string; peakLon: number } => {
    if (samples.length === 0) {
      return { peakDateIso: transitDateIso ?? '', peakLon: 0 };
    }
    if (targetLon === undefined) {
      const mid = samples[Math.floor(samples.length / 2)];
      return { peakDateIso: mid.dateIso, peakLon: mid.lon };
    }
    let best = samples[0];
    let bestOrb = Infinity;
    for (const s of samples) {
      const dist = angularDistance(s.lon, targetLon);
      if (dist < bestOrb) {
        bestOrb = dist;
        best = s;
      }
    }
    return { peakDateIso: best.dateIso, peakLon: best.lon };
  };

  const getTimingMeta = (windowStartIso: string, windowEndIso: string) => {
    const isActiveNow = Boolean(
      transitDateIso && windowStartIso <= transitDateIso && transitDateIso <= windowEndIso,
    );
    const isUpcoming = Boolean(transitDateIso && windowStartIso > transitDateIso);
    const isPast = Boolean(transitDateIso && windowEndIso < transitDateIso);
    const timingTag = isUpcoming ? 'Upcoming' : isPast ? 'Completed' : 'Window';
    return { isActiveNow, timingTag };
  };

  for (const pid of transitCandidates) {
    const tp = transitById.get(pid);
    if (!tp) continue;
    const isDashaLord = activeRoleSet.has(pid);
    const roleTag =
      pid === mdPlanet
        ? 'Mahadasha Transit'
        : pid === adPlanet
          ? 'Antardasha Transit'
          : pid === pdPlanet
            ? 'Pratyantardasha Transit'
            : pid === sdPlanet
              ? 'Sukshmadasha Transit'
              : 'Slow-Mover Transit';
    const degFmt = formatDegMin(tp.longitude % 30);

    // 4a. Transit Pushkara Bhaga — strict 1° ordinal degree band (e.g., Aries 21st = 20°00′–21°00′)
    const pbRuns = collectTrajectoryRuns(pid, (lon) => {
      const pb = checkPushkaraBhagaOrdinal(lon);
      return pb.active ? pb.signIndex : null;
    });
    if (pbRuns !== null) {
      for (const run of pbRuns) {
        const sIdx = run.key;
        const sName = SIGNS[sIdx].english;
        const exactDeg = PUSHKARA_BHAGA_DEGREES[sIdx];
        const bandLabel = `${formatDegMin(Math.max(0, exactDeg - 1))}–${formatDegMin(exactDeg)}`;
        const targetLon = sIdx * 30 + (exactDeg - 0.5);
        const { peakDateIso } = findClosestPeak(run.samples, targetLon);
        const { isActiveNow, timingTag } = getTimingMeta(run.windowStartIso, run.windowEndIso);
        const d = isActiveNow ? (isDashaLord ? 2 : 1) : 0;
        scoreDelta += d;
        signals.push({
          id: pbRuns.length === 1 ? `tr-pb-${pid}` : `tr-pb-${pid}-${run.windowStartIso}`,
          category: 'Fixed Segment (Transit)',
          label: `Transit Pushkara Bhaga (${sName} ${exactDeg}°)`,
          planet: pid,
          roleTag,
          tone: 'Supportive',
          headline: isActiveNow
            ? `Transiting ${pid} crosses Pushkara Bhaga (${sName} ${bandLabel})`
            : `${timingTag} Pushkara Bhaga (${sName} ${bandLabel})`,
          detail: isActiveNow
            ? `On ${dateLabel}, transiting ${pid} (${tp.signName} ${degFmt}) is inside ${sName}'s strict 1° Pushkara Bhaga degree (${bandLabel})—amplifying resilience, healing, and favorable breaks.`
            : `${timingTag} window (${run.windowStartIso} → ${run.windowEndIso}, peaking ${peakDateIso}): transiting ${pid} crosses ${sName}'s strict 1° Pushkara Bhaga degree (${bandLabel})—amplifying resilience, healing, and favorable breaks.`,
          plainAdvice: `Use this rare high-fortune transit window to lock in constructive agreements or restart stalled initiatives.`,
          scoreDelta: d,
          windowStartIso: run.windowStartIso,
          windowEndIso: run.windowEndIso,
          peakDateIso,
          durationDays: run.durationDays,
          windowLabel: `${bandLabel} (${sName})`,
        });
      }
    } else {
      const tPb = checkPushkaraBhagaOrdinal(tp.longitude);
      if (tPb.active) {
        const d = isDashaLord ? 2 : 1;
        scoreDelta += d;
        signals.push({
          id: `tr-pb-${pid}`,
          category: 'Fixed Segment (Transit)',
          label: `Transit Pushkara Bhaga (${tp.signName} ${degFmt})`,
          planet: pid,
          roleTag,
          tone: 'Supportive',
          headline: `Transiting ${pid} crosses Pushkara Bhaga (${tp.signName} ${tPb.bandLabel})`,
          detail: `On ${dateLabel}, transiting ${pid} (${tp.signName} ${degFmt}) is inside ${tp.signName}'s strict 1° Pushkara Bhaga degree (${tPb.bandLabel})—amplifying resilience, healing, and favorable breaks.`,
          plainAdvice: `Use this rare high-fortune transit window to lock in constructive agreements or restart stalled initiatives.`,
          scoreDelta: d,
          windowStartIso: transitDateIso,
          windowEndIso: transitDateIso,
          peakDateIso: transitDateIso,
          windowLabel: `${tPb.bandLabel} (${tp.signName})`,
        });
      }
    }

    // 4b. Transit Mrityu Bhaga (exact ±1° — full-period scan when trajectories exist)
    if (isDashaLord || HARD_MALEFICS.has(pid)) {
      const mbRuns = collectTrajectoryRuns(pid, (lon) => {
        const norm = normalizeDegrees(lon);
        const sIdx = Math.floor(norm / 30) % 12;
        return checkMrityuBhaga(pid, norm, 1.0).active ? sIdx : null;
      });
      if (mbRuns !== null) {
        for (const run of mbRuns) {
          const sIdx = run.key;
          const sName = SIGNS[sIdx].english;
          const exactDeg = MRITYU_BHAGA_TABLE[pid][sIdx];
          const targetLon = sIdx * 30 + exactDeg;
          const { peakDateIso } = findClosestPeak(run.samples, targetLon);
          const { isActiveNow, timingTag } = getTimingMeta(run.windowStartIso, run.windowEndIso);
          const d = isActiveNow ? (isDashaLord ? -3 : -2) : 0;
          scoreDelta += d;
          const liveMb = checkMrityuBhaga(pid, tp.longitude, 1.0);
          signals.push({
            id: mbRuns.length === 1 ? `tr-mb-${pid}` : `tr-mb-${pid}-${run.windowStartIso}`,
            category: 'Fixed Segment (Transit)',
            label: `Transit Mrityu Bhaga (${sName} ${exactDeg}°)`,
            planet: pid,
            roleTag,
            tone: 'Watchful',
            headline: isActiveNow
              ? `Transiting ${pid} enters its own Mrityu Bhaga (${exactDeg}° ${sName})`
              : `${timingTag} Mrityu Bhaga (${exactDeg}° ${sName})`,
            detail: isActiveNow
              ? `On ${dateLabel}, transiting ${pid} passes within ${liveMb.orbDeg.toFixed(2)}° of its fatal vulnerability degree (${exactDeg}° ${sName}). Expect heightened fragility, sudden errors, or health/travel snags tied to ${pid}'s significations.`
              : `${timingTag} window (${run.windowStartIso} → ${run.windowEndIso}, peaking ${peakDateIso}): transiting ${pid} crosses its vulnerability degree (${exactDeg}° ${sName} ±1°). Expect heightened fragility, sudden errors, or health/travel snags tied to ${pid}'s significations.`,
            plainAdvice: `Delay high-stakes launches or risky physical/financial moves until ${pid} clears ${exactDeg}° ${sName} by more than 1°.`,
            scoreDelta: d,
            windowStartIso: run.windowStartIso,
            windowEndIso: run.windowEndIso,
            peakDateIso,
            durationDays: run.durationDays,
            windowLabel: `±1° orb (${exactDeg}° ${sName})`,
          });
        }
      } else {
        const tMb = checkMrityuBhaga(pid, tp.longitude, 1.0);
        if (tMb.active) {
          const d = isDashaLord ? -3 : -2;
          scoreDelta += d;
          signals.push({
            id: `tr-mb-${pid}`,
            category: 'Fixed Segment (Transit)',
            label: `Transit Mrityu Bhaga (${tp.signName} ${degFmt})`,
            planet: pid,
            roleTag,
            tone: 'Watchful',
            headline: `Transiting ${pid} enters its own Mrityu Bhaga (${tMb.exactDegree}° ${tp.signName})`,
            detail: `On ${dateLabel}, transiting ${pid} passes within ${tMb.orbDeg.toFixed(2)}° of its fatal vulnerability degree (${tMb.exactDegree}° ${tp.signName}). Expect heightened fragility, sudden errors, or health/travel snags tied to ${pid}'s significations.`,
            plainAdvice: `Delay high-stakes launches or risky physical/financial moves until ${pid} clears ${tMb.exactDegree}° ${tp.signName} by more than 1°.`,
            scoreDelta: d,
            windowStartIso: transitDateIso,
            windowEndIso: transitDateIso,
            peakDateIso: transitDateIso,
            windowLabel: `±1° orb on ${dateLabel}`,
          });
        }
      }
    }

    // 4c. Transit Gandanta (3°20' Water–Fire junctions — full-period scan when trajectories exist)
    if (isDashaLord || pid === 'Saturn' || pid === 'Jupiter' || pid === 'Rahu' || pid === 'Ketu') {
      const gdRuns = collectTrajectoryRuns(pid, (lon) => {
        const g = checkGandanta(lon);
        return g.active ? g.junctionName : null;
      });
      if (gdRuns !== null) {
        for (const run of gdRuns) {
          const junctionName = run.key;
          const cuspLon = junctionName.includes('Pisces/Aries')
            ? 0
            : junctionName.includes('Cancer/Leo')
              ? 120
              : 240;
          const { peakDateIso } = findClosestPeak(run.samples, cuspLon);
          const { isActiveNow, timingTag } = getTimingMeta(run.windowStartIso, run.windowEndIso);
          const d = isActiveNow ? (isDashaLord ? -2 : -1) : 0;
          scoreDelta += d;
          const liveGd = checkGandanta(tp.longitude);
          signals.push({
            id: gdRuns.length === 1 ? `tr-gd-${pid}` : `tr-gd-${pid}-${run.windowStartIso}`,
            category: 'Fixed Segment (Transit)',
            label: `Transit Gandanta (${junctionName})`,
            planet: pid,
            roleTag,
            tone: 'Turning Point',
            headline: isActiveNow
              ? `Transiting ${pid} crosses a Water–Fire Gandanta junction (${tp.signName} ${degFmt})`
              : `${timingTag} Gandanta crossing (${junctionName})`,
            detail: isActiveNow
              ? `On ${dateLabel}, ${pid} is crossing ${junctionName} (${liveGd.distanceFromEdgeDeg.toFixed(2)}° from the sign edge). Volatile transitions, abrupt pivots, and heightened emotional intensity dominate until it settles past 3°20'.`
              : `${timingTag} window (${run.windowStartIso} → ${run.windowEndIso}, cusp peak ${peakDateIso}): ${pid} crosses ${junctionName}. Volatile transitions, abrupt pivots, and heightened emotional intensity dominate until it settles past 3°20'.`,
            plainAdvice: `Keep major decisions reversible while ${pid} straddles the Water–Fire border; let the dust settle first.`,
            scoreDelta: d,
            windowStartIso: run.windowStartIso,
            windowEndIso: run.windowEndIso,
            peakDateIso,
            durationDays: run.durationDays,
            windowLabel: 'Junction crossing',
          });
        }
      } else {
        const tGd = checkGandanta(tp.longitude);
        if (tGd.active) {
          const d = isDashaLord ? -2 : -1;
          scoreDelta += d;
          signals.push({
            id: `tr-gd-${pid}`,
            category: 'Fixed Segment (Transit)',
            label: `Transit Gandanta (${tGd.junctionName})`,
            planet: pid,
            roleTag,
            tone: 'Turning Point',
            headline: `Transiting ${pid} crosses a Water–Fire Gandanta junction (${tp.signName} ${degFmt})`,
            detail: `On ${dateLabel}, ${pid} is crossing ${tGd.junctionName} (${tGd.distanceFromEdgeDeg.toFixed(2)}° from the sign edge). Volatile transitions, abrupt pivots, and heightened emotional intensity dominate until it settles past 3°20'.`,
            plainAdvice: `Keep major decisions reversible while ${pid} straddles the Water–Fire border; let the dust settle first.`,
            scoreDelta: d,
            windowStartIso: transitDateIso,
            windowEndIso: transitDateIso,
            peakDateIso: transitDateIso,
            windowLabel: `Junction crossing on ${dateLabel}`,
          });
        }
      }
    }

    // 5. Special Nakshatras from Natal Moon (evaluated in dedicated pass below across all Slow + Fast Movers with BAV filter)
    const trNakIdx = Math.min(26, Math.max(0, Math.floor(normalizeDegrees(tp.longitude) / (360 / 27))));

    // 6. Bhrigu Bindu Transit Activation (Strict SAME 3°20' Nakshatra Pada OR Parashari aspect from matching 3°20' degree band)
    // Scans the FULL period trajectory when available so upcoming/completed passes (even when the
    // currently inspected transitDate sits in another sign) always appear in the schedule & timeline.
    if (pid === 'Jupiter' || pid === 'Saturn' || pid === 'Rahu' || pid === 'Ketu' || isDashaLord) {
      const PADA_SPAN_DEG = 10 / 3; // Exact 3°20' Nakshatra Pada span
      const bbLon = normalizeDegrees(bundle.bhriguBindu.longitude);
      const bbSignIdx = bundle.bhriguBindu.signIndex;
      const bbDegInSign = bbLon % 30;
      const bbPadaIdxInSign = Math.min(8, Math.floor(bbDegInSign / PADA_SPAN_DEG));
      const bbPadaStartDeg = bbPadaIdxInSign * PADA_SPAN_DEG;
      const bbPadaEndDeg = bbPadaStartDeg + PADA_SPAN_DEG;
      const bbPadaRangeLabel = `${formatDegMin(bbPadaStartDeg)}–${bbPadaIdxInSign === 8 ? "30°00'" : formatDegMin(bbPadaEndDeg)}`;
      const bbPadaDesc = `${bundle.bhriguBindu.nakshatraName} P${bundle.bhriguBindu.pada} (${bbPadaRangeLabel})`;

      const isInBbPadaDegBand = (lon: number): boolean => {
        const d = normalizeDegrees(lon) % 30;
        return d >= bbPadaStartDeg && (bbPadaIdxInSign === 8 ? d < 30 : d < bbPadaEndDeg);
      };

      const matchBbSignIndex = (lon: number): number | null => {
        const normLon = normalizeDegrees(lon);
        if (!isInBbPadaDegBand(normLon)) return null;
        const sIdx = Math.floor(normLon / 30) % 12;
        if (sIdx === bbSignIdx || getParashariAspectedSigns(pid, sIdx).includes(bbSignIdx)) {
          return sIdx;
        }
        return null;
      };

      const bbTone: DashaSpecialPointSignal['tone'] =
        pid === 'Jupiter' || pid === 'Venus' ? 'Supportive' : 'Turning Point';
      const planetOutcome =
        pid === 'Jupiter'
          ? `Jupiter tends to bring a fortunate milestone or expansion in ${bundle.bhriguBindu.houseThemePlain}.`
          : pid === 'Saturn'
            ? `Saturn tends to bring a durable restructuring or added responsibility in ${bundle.bhriguBindu.houseThemePlain}.`
            : pid === 'Mars'
              ? `As an active Dasha lord, Mars acts as a sharp date-trigger — sparking decisive action, urgency, or friction in ${bundle.bhriguBindu.houseThemePlain}.`
              : pid === 'Sun'
                ? `As an active Dasha lord, the Sun highlights visibility, authority, or pivotal decisions in ${bundle.bhriguBindu.houseThemePlain}.`
                : pid === 'Venus'
                  ? `As an active Dasha lord, Venus brings relationship focus, comfort, or financial movement in ${bundle.bhriguBindu.houseThemePlain}.`
                  : pid === 'Mercury'
                    ? `As an active Dasha lord, Mercury activates agreements, communication, or planning in ${bundle.bhriguBindu.houseThemePlain}.`
                    : pid === 'Moon'
                      ? `As an active Dasha lord, the Moon acts as a brief emotional/mental trigger around ${bundle.bhriguBindu.houseThemePlain}.`
                      : `${pid} tends to spark a sudden, unconventional, or turning-point shift in ${bundle.bhriguBindu.houseThemePlain}.`;

      const planetSamples = samplesByPlanet.get(pid);
      const hasSamples = Boolean(planetSamples && planetSamples.length > 0);

      if (hasSamples) {
        // Group contiguous samples that match the exact same sign + 3°20' Nakshatra Pada band
        const runs: Array<{
          signIdx: number;
          samples: Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>;
        }> = [];
        let current: {
          signIdx: number;
          samples: Array<{ dateIso: string; lon: number; isRetrograde?: boolean }>;
        } | null = null;

        for (const s of planetSamples!) {
          const matchedSign = matchBbSignIndex(s.lon);
          if (matchedSign !== null) {
            if (current && current.signIdx === matchedSign) {
              current.samples.push(s);
            } else {
              if (current) runs.push(current);
              current = { signIdx: matchedSign, samples: [s] };
            }
          } else if (current) {
            runs.push(current);
            current = null;
          }
        }
        if (current) runs.push(current);

        for (let rIdx = 0; rIdx < runs.length; rIdx++) {
          const run = runs[rIdx];
          const runSignIdx = run.signIdx;
          const runSignName = SIGNS[runSignIdx].english;
          const isSameSign = runSignIdx === bbSignIdx;
          const windowStartIso = run.samples[0].dateIso;
          const windowEndIso = run.samples[run.samples.length - 1].dateIso;
          const durationDays = computeDaysInclusive(windowStartIso, windowEndIso);

          const targetLon = isSameSign
            ? bbLon
            : normalizeDegrees(runSignIdx * 30 + bbDegInSign);
          let peakDateIso = run.samples[Math.floor(run.samples.length / 2)].dateIso;
          let bestOrb = Infinity;
          for (const s of run.samples) {
            const dist = angularDistance(s.lon, targetLon);
            if (dist < bestOrb) {
              bestOrb = dist;
              peakDateIso = s.dateIso;
            }
          }

          const isRunActiveNow = Boolean(
            transitDateIso && windowStartIso <= transitDateIso && transitDateIso <= windowEndIso,
          );
          const isUpcoming = Boolean(transitDateIso && windowStartIso > transitDateIso);
          const isPast = Boolean(transitDateIso && windowEndIso < transitDateIso);
          const timingTag = isUpcoming ? 'Upcoming' : isPast ? 'Completed' : 'Window';

          const d = isRunActiveNow ? (pid === 'Jupiter' ? 3 : isDashaLord ? 1 : 0) : 0;
          scoreDelta += d;

          const headline = isRunActiveNow
            ? isSameSign
              ? `${pid} transits your Bhrigu Bindu pada (${bbPadaDesc})`
              : `${pid} aspects your Bhrigu Bindu pada (${runSignName} ${bbPadaRangeLabel})`
            : isSameSign
              ? `${timingTag} Bhrigu Bindu pada pass (${bundle.bhriguBindu.signName} ${bbPadaRangeLabel})`
              : `${timingTag} Bhrigu Bindu aspect pass (${runSignName} ${bbPadaRangeLabel})`;

          const activationLine = isRunActiveNow
            ? isSameSign
              ? `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}) is inside your Bhrigu Bindu's exact Nakshatra Pada ${bbPadaDesc} — a key destiny point midway between your natal Moon and Rahu in House ${bundle.bhriguBindu.houseFromLagna} (${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted}).`
              : `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}) is inside the matching ${bbPadaRangeLabel} degree band casting a Parashari aspect onto your Bhrigu Bindu (${bbPadaDesc}, House ${bundle.bhriguBindu.houseFromLagna} ${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted}).`
            : isSameSign
              ? `${timingTag} window (${windowStartIso} → ${windowEndIso}, peaking ${peakDateIso}): ${pid} transits through your Bhrigu Bindu's exact Nakshatra Pada ${bbPadaDesc} in House ${bundle.bhriguBindu.houseFromLagna} (${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted}).`
              : `${timingTag} window (${windowStartIso} → ${windowEndIso}, peaking ${peakDateIso}): ${pid} crosses ${runSignName} ${bbPadaRangeLabel}, casting a Parashari aspect onto your Bhrigu Bindu (${bbPadaDesc}, House ${bundle.bhriguBindu.houseFromLagna} ${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted}).`;

          const plainAdvice = isRunActiveNow
            ? `Pay close attention now to ${bundle.bhriguBindu.houseThemePlain}—events triggered when slow planets cross Bhrigu Bindu often set the tone for the next several years.`
            : `Watch the exact ${runSignName} ${bbPadaRangeLabel} window (peaking around ${peakDateIso}) for developments in ${bundle.bhriguBindu.houseThemePlain}.`;

          signals.push({
            id: runs.length === 1 ? `tr-bb-${pid}` : `tr-bb-${pid}-${windowStartIso}`,
            category: 'Bhrigu Bindu Transit',
            label: `Bhrigu Bindu Activation (H${bundle.bhriguBindu.houseFromLagna} · ${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted} · ${bundle.bhriguBindu.nakshatraName} P${bundle.bhriguBindu.pada})`,
            planet: pid,
            roleTag,
            tone: bbTone,
            headline,
            detail: `${activationLine} ${planetOutcome}`,
            plainAdvice,
            scoreDelta: d,
            windowStartIso,
            windowEndIso,
            peakDateIso,
            durationDays,
            windowLabel: isSameSign
              ? `Pada transit (${bundle.bhriguBindu.signName} ${bbPadaRangeLabel})`
              : `Pada aspect (${runSignName} ${bbPadaRangeLabel})`,
          });
        }
      } else {
        // Snapshot-only fallback when no period trajectory samples were supplied
        const matchedSign = matchBbSignIndex(tp.longitude);
        if (matchedSign !== null) {
          const isSameSign = matchedSign === bbSignIdx;
          const distBB = angularDistance(tp.longitude, bbLon);
          const tpDegInSign = normalizeDegrees(tp.longitude) % 30;
          const degAway = isSameSign ? distBB : Math.abs(tpDegInSign - bbDegInSign);
          const d = pid === 'Jupiter' ? 3 : isDashaLord ? 1 : 0;
          scoreDelta += d;

          const headline = isSameSign
            ? `${pid} transits your Bhrigu Bindu pada (${bbPadaDesc})`
            : `${pid} aspects your Bhrigu Bindu pada (${tp.signName} ${bbPadaRangeLabel})`;

          const activationLine = isSameSign
            ? `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}, ${degAway.toFixed(1)}° from exact degree) is inside your Bhrigu Bindu's exact Nakshatra Pada ${bbPadaDesc} — a key destiny point midway between your natal Moon and Rahu in House ${bundle.bhriguBindu.houseFromLagna} (${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted}).`
            : `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}, ${degAway.toFixed(1)}° from exact aspect degree) is inside the matching ${bbPadaRangeLabel} degree band casting a Parashari aspect onto your Bhrigu Bindu (${bbPadaDesc}, House ${bundle.bhriguBindu.houseFromLagna} ${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted}).`;

          signals.push({
            id: `tr-bb-${pid}`,
            category: 'Bhrigu Bindu Transit',
            label: `Bhrigu Bindu Activation (H${bundle.bhriguBindu.houseFromLagna} · ${bundle.bhriguBindu.signName} ${bundle.bhriguBindu.degreeFormatted} · ${bundle.bhriguBindu.nakshatraName} P${bundle.bhriguBindu.pada})`,
            planet: pid,
            roleTag,
            tone: bbTone,
            headline,
            detail: `${activationLine} ${planetOutcome}`,
            plainAdvice: `Pay close attention now to ${bundle.bhriguBindu.houseThemePlain}—events triggered when slow planets cross Bhrigu Bindu often set the tone for the next several years.`,
            scoreDelta: d,
            windowStartIso: transitDateIso,
            windowEndIso: transitDateIso,
            peakDateIso: transitDateIso,
            windowLabel: isSameSign
              ? `Pada transit (${bundle.bhriguBindu.signName} ${bbPadaRangeLabel})`
              : `Pada aspect (${tp.signName} ${bbPadaRangeLabel})`,
          });
        }
      }
    }

    // 7. Yogi & Avayogi Point Transits — strict same Nakshatra Pada (exact 3°20' span, no cross-pada bleed)
    const YA_PADA_SPAN = 10 / 3;
    const fmtPadaBand = (lon: number): string => {
      const degInSign = normalizeDegrees(lon) % 30;
      const startDeg = Math.min(8, Math.floor(degInSign / YA_PADA_SPAN)) * YA_PADA_SPAN;
      const endDeg = startDeg + YA_PADA_SPAN;
      return `${formatDegMin(startDeg)}–${formatDegMin(endDeg)}`;
    };

    const yogiPadaGlobalIdx = Math.min(107, Math.max(0, Math.floor(normalizeDegrees(bundle.yogiAvayogi.yogiLongitude) / YA_PADA_SPAN)));
    const yogiPadaDesc = `${bundle.yogiAvayogi.yogiNakshatraName} P${bundle.yogiAvayogi.yogiPada}`;
    const yogiPadaBand = fmtPadaBand(bundle.yogiAvayogi.yogiLongitude);

    const yogiRuns = collectTrajectoryRuns(pid, (lon) => {
      const pIdx = Math.min(107, Math.max(0, Math.floor(normalizeDegrees(lon) / YA_PADA_SPAN)));
      return pIdx === yogiPadaGlobalIdx ? 'yogi' : null;
    });
    if (yogiRuns !== null) {
      for (const run of yogiRuns) {
        const { peakDateIso } = findClosestPeak(run.samples, bundle.yogiAvayogi.yogiLongitude);
        const { isActiveNow, timingTag } = getTimingMeta(run.windowStartIso, run.windowEndIso);
        const d = isActiveNow ? (NATURAL_BENEFICS.has(pid) || isDashaLord ? 2 : 1) : 0;
        scoreDelta += d;
        signals.push({
          id: yogiRuns.length === 1 ? `tr-yogi-${pid}` : `tr-yogi-${pid}-${run.windowStartIso}`,
          category: 'Yogi / Avayogi',
          label: `Transit over Yogi Point (${bundle.yogiAvayogi.yogiSignName} ${bundle.yogiAvayogi.yogiDegreeFormatted} · ${yogiPadaDesc})`,
          planet: pid,
          roleTag,
          tone: 'Supportive',
          headline: isActiveNow
            ? `Transiting ${pid} activates your natal Yogi Point (${yogiPadaDesc})`
            : `${timingTag} Yogi Point pada transit (${yogiPadaDesc})`,
          detail: isActiveNow
            ? `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}) is inside your Yogi Point's Nakshatra Pada ${yogiPadaDesc} (${bundle.yogiAvayogi.yogiSignName} ${yogiPadaBand}, H${bundle.yogiAvayogi.yogiHouseFromLagna})—unlocking timely opportunities, smoother financial flow, and supportive backing.`
            : `${timingTag} window (${run.windowStartIso} → ${run.windowEndIso}, peaking ${peakDateIso}): ${pid} transits your Yogi Point's Nakshatra Pada ${yogiPadaDesc} (${bundle.yogiAvayogi.yogiSignName} ${yogiPadaBand}, H${bundle.yogiAvayogi.yogiHouseFromLagna})—unlocking timely opportunities, smoother financial flow, and supportive backing.`,
          plainAdvice: `Act promptly on doors that open around House ${bundle.yogiAvayogi.yogiHouseFromLagna} matters while this Yogi pada transit is active.`,
          scoreDelta: d,
          windowStartIso: run.windowStartIso,
          windowEndIso: run.windowEndIso,
          peakDateIso,
          durationDays: run.durationDays,
          windowLabel: `Yogi ${yogiPadaDesc} (${yogiPadaBand})`,
        });
      }
    } else {
      const trPadaGlobalIdx = Math.min(107, Math.max(0, Math.floor(normalizeDegrees(tp.longitude) / YA_PADA_SPAN)));
      if (trPadaGlobalIdx === yogiPadaGlobalIdx) {
        const d = NATURAL_BENEFICS.has(pid) || isDashaLord ? 2 : 1;
        scoreDelta += d;
        signals.push({
          id: `tr-yogi-${pid}`,
          category: 'Yogi / Avayogi',
          label: `Transit over Yogi Point (${bundle.yogiAvayogi.yogiSignName} ${bundle.yogiAvayogi.yogiDegreeFormatted} · ${yogiPadaDesc})`,
          planet: pid,
          roleTag,
          tone: 'Supportive',
          headline: `Transiting ${pid} activates your natal Yogi Point (${yogiPadaDesc})`,
          detail: `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}) is inside your Yogi Point's Nakshatra Pada ${yogiPadaDesc} (${bundle.yogiAvayogi.yogiSignName} ${yogiPadaBand}, H${bundle.yogiAvayogi.yogiHouseFromLagna})—unlocking timely opportunities, smoother financial flow, and supportive backing.`,
          plainAdvice: `Act promptly on doors that open around House ${bundle.yogiAvayogi.yogiHouseFromLagna} matters while this Yogi pada transit is active.`,
          scoreDelta: d,
          windowStartIso: transitDateIso,
          windowEndIso: transitDateIso,
          peakDateIso: transitDateIso,
          windowLabel: `Yogi ${yogiPadaDesc} (${yogiPadaBand})`,
        });
      }
    }

    if (HARD_MALEFICS.has(pid) || isDashaLord) {
      const avayogiPadaGlobalIdx = Math.min(107, Math.max(0, Math.floor(normalizeDegrees(bundle.yogiAvayogi.avayogiLongitude) / YA_PADA_SPAN)));
      const avayogiPadaDesc = `${bundle.yogiAvayogi.avayogiNakshatraName} P${bundle.yogiAvayogi.avayogiPada}`;
      const avayogiPadaBand = fmtPadaBand(bundle.yogiAvayogi.avayogiLongitude);

      const avayogiRuns = collectTrajectoryRuns(pid, (lon) => {
        const pIdx = Math.min(107, Math.max(0, Math.floor(normalizeDegrees(lon) / YA_PADA_SPAN)));
        return pIdx === avayogiPadaGlobalIdx ? 'avayogi' : null;
      });
      if (avayogiRuns !== null) {
        for (const run of avayogiRuns) {
          const { peakDateIso } = findClosestPeak(run.samples, bundle.yogiAvayogi.avayogiLongitude);
          const { isActiveNow, timingTag } = getTimingMeta(run.windowStartIso, run.windowEndIso);
          const d = isActiveNow ? (isDashaLord ? -2 : -1) : 0;
          scoreDelta += d;
          signals.push({
            id: avayogiRuns.length === 1 ? `tr-avayogi-${pid}` : `tr-avayogi-${pid}-${run.windowStartIso}`,
            category: 'Yogi / Avayogi',
            label: `Transit over Avayogi Point (${bundle.yogiAvayogi.avayogiSignName} ${bundle.yogiAvayogi.avayogiDegreeFormatted} · ${avayogiPadaDesc})`,
            planet: pid,
            roleTag,
            tone: 'Watchful',
            headline: isActiveNow
              ? `Transiting ${pid} crosses your natal Avayogi Point (${avayogiPadaDesc})`
              : `${timingTag} Avayogi Point pada transit (${avayogiPadaDesc})`,
            detail: isActiveNow
              ? `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}) is inside your Avayogi Point's Nakshatra Pada ${avayogiPadaDesc} (${bundle.yogiAvayogi.avayogiSignName} ${avayogiPadaBand}, H${bundle.yogiAvayogi.avayogiHouseFromLagna})—creating unexpected delays, bottlenecks, or friction in transactions.`
              : `${timingTag} window (${run.windowStartIso} → ${run.windowEndIso}, peaking ${peakDateIso}): ${pid} transits your Avayogi Point's Nakshatra Pada ${avayogiPadaDesc} (${bundle.yogiAvayogi.avayogiSignName} ${avayogiPadaBand}, H${bundle.yogiAvayogi.avayogiHouseFromLagna})—creating unexpected delays, bottlenecks, or friction in transactions.`,
            plainAdvice: `Double-check schedules, invoices, and approvals; keep a backup plan ready instead of assuming smooth sailing.`,
            scoreDelta: d,
            windowStartIso: run.windowStartIso,
            windowEndIso: run.windowEndIso,
            peakDateIso,
            durationDays: run.durationDays,
            windowLabel: `Avayogi ${avayogiPadaDesc} (${avayogiPadaBand})`,
          });
        }
      } else {
        const trPadaGlobalIdx = Math.min(107, Math.max(0, Math.floor(normalizeDegrees(tp.longitude) / YA_PADA_SPAN)));
        if (trPadaGlobalIdx === avayogiPadaGlobalIdx) {
          const d = isDashaLord ? -2 : -1;
          scoreDelta += d;
          signals.push({
            id: `tr-avayogi-${pid}`,
            category: 'Yogi / Avayogi',
            label: `Transit over Avayogi Point (${bundle.yogiAvayogi.avayogiSignName} ${bundle.yogiAvayogi.avayogiDegreeFormatted} · ${avayogiPadaDesc})`,
            planet: pid,
            roleTag,
            tone: 'Watchful',
            headline: `Transiting ${pid} crosses your natal Avayogi Point (${avayogiPadaDesc})`,
            detail: `On ${dateLabel}, ${pid} (${tp.signName} ${degFmt}) is inside your Avayogi Point's Nakshatra Pada ${avayogiPadaDesc} (${bundle.yogiAvayogi.avayogiSignName} ${avayogiPadaBand}, H${bundle.yogiAvayogi.avayogiHouseFromLagna})—creating unexpected delays, bottlenecks, or friction in transactions.`,
            plainAdvice: `Double-check schedules, invoices, and approvals; keep a backup plan ready instead of assuming smooth sailing.`,
            scoreDelta: d,
            windowStartIso: transitDateIso,
            windowEndIso: transitDateIso,
            peakDateIso: transitDateIso,
            windowLabel: `Avayogi ${avayogiPadaDesc} (${avayogiPadaBand})`,
          });
        }
      }
    }
  }

  // 5 (Dedicated Pass). Special Nakshatras from Natal Moon (Phaladeepika & Sarvatobhadra Chakra)
  const SLOW_MOVERS = new Set<PlanetId>(['Saturn', 'Jupiter', 'Rahu', 'Ketu']);
  const DURATION_HINTS: Record<PlanetId, string> = {
    Saturn: '~1 year per Nakshatra (defines long-term theme)',
    Rahu: '~8 months per Nakshatra (defines major theme)',
    Ketu: '~8 months per Nakshatra (defines major theme)',
    Jupiter: '~4–5 months per Nakshatra (defines seasonal theme)',
    Mars: '~10–20 days per Nakshatra (exact date-trigger)',
    Sun: '~13–14 days per Nakshatra (exact date-trigger)',
    Venus: '~10–15 days per Nakshatra (exact date-trigger)',
    Mercury: '~10–20 days per Nakshatra (exact date-trigger)',
    Moon: '~1 day per Nakshatra (micro date-trigger)',
  };
  const SHORT_DURATION_HINTS: Record<PlanetId, string> = {
    Saturn: '~1 yr / star',
    Rahu: '~8 mo / star',
    Ketu: '~8 mo / star',
    Jupiter: '~4–5 mo / star',
    Mars: '~10–20d / star',
    Sun: '~13–14d / star',
    Venus: '~10–15d / star',
    Mercury: '~10–20d / star',
    Moon: '~1d / star',
  };

  const specialNakPlanets = new Set<PlanetId>([
    'Saturn',
    'Jupiter',
    'Rahu',
    'Ketu',
    'Sun',
    'Mars',
    'Venus',
    'Mercury',
    ...activeRoleSet,
  ]);

  const natalMoonPos = natalById.get('Moon');
  const activeSlowSpecialNakLabels: string[] = [];
  for (const slowPid of SLOW_MOVERS) {
    const stp = transitById.get(slowPid);
    if (!stp) continue;
    const sNakIdx = Math.min(26, Math.max(0, Math.floor(normalizeDegrees(stp.longitude) / (360 / 27))));
    const matched = bundle.specialNakshatras.find((sn) => sn.nakshatraIndex === sNakIdx);
    if (matched) {
      activeSlowSpecialNakLabels.push(`${slowPid} in ${matched.countFromMoon}th ${matched.name}`);
    }
  }

  for (const pid of specialNakPlanets) {
    const tp = transitById.get(pid);
    if (!tp) continue;
    const isSlow = SLOW_MOVERS.has(pid);
    const isDashaLord = activeRoleSet.has(pid);
    const isMdOrAdLord = pid === mdPlanet || pid === adPlanet;
    const roleTag =
      pid === mdPlanet
        ? `Mahadasha Lord · ${isSlow ? 'Slow Mover' : 'Date-Trigger'}`
        : pid === adPlanet
          ? `Antardasha Lord · ${isSlow ? 'Slow Mover' : 'Date-Trigger'}`
          : pid === pdPlanet
            ? `Pratyantardasha Lord · ${isSlow ? 'Slow Mover' : 'Date-Trigger'}`
            : pid === sdPlanet
              ? `Sukshmadasha Lord · ${isSlow ? 'Slow Mover' : 'Date-Trigger'}`
              : isSlow
                ? 'Slow Mover (Stage-Setter)'
                : 'Fast Mover (Date-Trigger)';
    const speedTier: SpecialNakshatraTransitMeta['speedTier'] = isSlow
      ? 'Slow Mover (Sets the Stage)'
      : 'Fast Mover (Exact Date-Trigger)';

    const specialRuns = collectTrajectoryRuns(pid, (lon) => {
      const nIdx = Math.min(26, Math.max(0, Math.floor(normalizeDegrees(lon) / (360 / 27))));
      const matched = bundle.specialNakshatras.find((sn) => sn.nakshatraIndex === nIdx);
      return matched ? matched.countFromMoon : null;
    });

    const entries: Array<{
      matchedSpecialNak: (typeof bundle.specialNakshatras)[number];
      runSignIndex: number;
      runSignName: string;
      runDegFmt: string;
      windowStartIso?: string;
      windowEndIso?: string;
      peakDateIso?: string;
      durationDays?: number;
      isActiveNow: boolean;
      timingTag: string;
      signalId: string;
      windowLabel: string;
    }> = [];

    if (specialRuns !== null) {
      for (const run of specialRuns) {
        const matched = bundle.specialNakshatras.find((sn) => sn.countFromMoon === run.key);
        if (!matched) continue;
        const nakMidLon = (matched.nakshatraIndex + 0.5) * (360 / 27);
        const { peakDateIso, peakLon } = findClosestPeak(run.samples, nakMidLon);
        const peakNorm = normalizeDegrees(peakLon);
        const runSignIndex = Math.floor(peakNorm / 30) % 12;
        const { isActiveNow, timingTag } = getTimingMeta(run.windowStartIso, run.windowEndIso);
        const sameCountRuns = specialRuns.filter((r) => r.key === run.key).length;
        entries.push({
          matchedSpecialNak: matched,
          runSignIndex,
          runSignName: SIGNS[runSignIndex].english,
          runDegFmt: formatDegMin(peakNorm % 30),
          windowStartIso: run.windowStartIso,
          windowEndIso: run.windowEndIso,
          peakDateIso,
          durationDays: run.durationDays,
          isActiveNow,
          timingTag,
          signalId:
            sameCountRuns === 1
              ? `tr-sn${matched.countFromMoon}-${pid}`
              : `tr-sn${matched.countFromMoon}-${pid}-${run.windowStartIso}`,
          windowLabel: SHORT_DURATION_HINTS[pid],
        });
      }
    } else {
      const trNakIdx = Math.min(26, Math.max(0, Math.floor(normalizeDegrees(tp.longitude) / (360 / 27))));
      const matched = bundle.specialNakshatras.find((sn) => sn.nakshatraIndex === trNakIdx);
      if (matched) {
        entries.push({
          matchedSpecialNak: matched,
          runSignIndex: tp.signIndex,
          runSignName: tp.signName,
          runDegFmt: formatDegMin(tp.longitude % 30),
          windowStartIso: transitDateIso,
          windowEndIso: transitDateIso,
          peakDateIso: transitDateIso,
          isActiveNow: true,
          timingTag: 'Active',
          signalId: `tr-sn${matched.countFromMoon}-${pid}`,
          windowLabel: SHORT_DURATION_HINTS[pid],
        });
      }
    }

    for (const entry of entries) {
      const { matchedSpecialNak, runSignIndex, runSignName, runDegFmt, isActiveNow, timingTag } = entry;
      const matrixEntry = SPECIAL_NAKSHATRA_TRANSIT_MATRIX[matchedSpecialNak.countFromMoon][pid];
      if (!matrixEntry) continue;

      const isPriorityDashaStar =
        matchedSpecialNak.countFromMoon === 10 ||
        matchedSpecialNak.countFromMoon === 22 ||
        matchedSpecialNak.countFromMoon === 27;

      // Ashtakavarga BAV & SAV Lookup (evaluated in the run's sign)
      const isSevenPlanet = pid !== 'Rahu' && pid !== 'Ketu';
      const bavBindus: number | null =
        ashtakavarga && isSevenPlanet
          ? (ashtakavarga.bhinna?.[pid as SevenPlanetId]?.signs?.[runSignIndex] ?? null)
          : null;
      const savBindus: number | null = ashtakavarga?.sarva?.signs?.[runSignIndex] ?? null;

      // For nodes (Rahu/Ketu), evaluate sign dispositor BAV + SAV cleanly
      const signDispositor = SIGNS[runSignIndex].lord as SevenPlanetId;
      const dispositorBav: number | null =
        ashtakavarga && !isSevenPlanet
          ? (ashtakavarga.bhinna?.[signDispositor]?.signs?.[runSignIndex] ?? null)
          : null;

      const effectiveBinduStrong =
        bavBindus !== null
          ? bavBindus >= 4
          : savBindus !== null
            ? savBindus >= 28 && (dispositorBav === null || dispositorBav >= 4)
            : null;

      const isHarshStar =
        matchedSpecialNak.countFromMoon === 16 ||
        matchedSpecialNak.countFromMoon === 22 ||
        matchedSpecialNak.countFromMoon === 25;
      const isGainStar =
        matchedSpecialNak.countFromMoon === 10 ||
        matchedSpecialNak.countFromMoon === 18 ||
        matchedSpecialNak.countFromMoon === 27;
      const isMalefic = HARD_MALEFICS.has(pid);
      const isBenefic = NATURAL_BENEFICS.has(pid);

      let adjustedScore = matrixEntry.baseScore;
      if (!isSlow && !isDashaLord) {
        adjustedScore =
          adjustedScore > 0
            ? Math.max(1, Math.round(adjustedScore / 2))
            : adjustedScore < 0
              ? Math.min(-1, Math.round(adjustedScore / 2))
              : 0;
      }

      if (isDashaLord) {
        const multBonus = isPriorityDashaStar ? (isMdOrAdLord ? 2 : 1) : 1;
        if (adjustedScore > 0) adjustedScore += multBonus;
        else if (adjustedScore < 0) adjustedScore -= multBonus;
      }

      // Ashtakavarga BAV Filter
      let ashtakavargaVerdict = 'BAV unavailable';
      let ashtakavargaSentence = '';

      if (isMalefic && isHarshStar) {
        if (effectiveBinduStrong === true) {
          if (adjustedScore < -1) {
            adjustedScore = Math.ceil(adjustedScore / 2);
          }
          ashtakavargaVerdict =
            bavBindus !== null
              ? `Cushioned (${bavBindus}/8 BAV ≥ 4 — far less damage)`
              : `Cushioned (SAV ${savBindus}, dispositor ${signDispositor} BAV ${dispositorBav}/8)`;
          ashtakavargaSentence =
            bavBindus !== null
              ? ` Ashtakavarga shield active: ${pid} carries ${bavBindus}/8 BAV bindus in ${runSignName} (4+ threshold), cutting down the harshness significantly.`
              : ` Ashtakavarga buffer active: ${runSignName} holds ${savBindus} SAV bindus (dispositor ${signDispositor} BAV ${dispositorBav}/8), cushioning the blow.`;
        } else if (effectiveBinduStrong === false) {
          if (adjustedScore < 0) adjustedScore -= 1;
          ashtakavargaVerdict =
            bavBindus !== null
              ? `Unshielded (${bavBindus}/8 BAV < 4 — sharper impact)`
              : `Unshielded (SAV ${savBindus}, dispositor ${signDispositor} BAV ${dispositorBav}/8)`;
          ashtakavargaSentence =
            bavBindus !== null
              ? ` Ashtakavarga warning: ${pid} has only ${bavBindus}/8 BAV bindus in ${runSignName} (< 4), leaving this ${matchedSpecialNak.name} transit unshielded and noticeably sharper.`
              : ` Ashtakavarga warning: low sign support (SAV ${savBindus}, dispositor ${signDispositor} BAV ${dispositorBav}/8) leaves little buffer here.`;
        }
      } else if (isBenefic && isGainStar) {
        if (effectiveBinduStrong === true) {
          adjustedScore += 1;
          ashtakavargaVerdict = `Fullest Delivery (${bavBindus}/8 BAV ≥ 4)`;
          ashtakavargaSentence = ` Ashtakavarga confirmation: ${pid} holds ${bavBindus}/8 BAV bindus in ${runSignName} (4+ threshold), unlocking the fullest results of your ${matchedSpecialNak.name} star.`;
        } else if (effectiveBinduStrong === false) {
          if (adjustedScore > 1) adjustedScore -= 1;
          ashtakavargaVerdict = `Muted / Partial (${bavBindus}/8 BAV < 4)`;
          ashtakavargaSentence = ` Ashtakavarga filter: with ${bavBindus}/8 BAV bindus in ${runSignName} (< 4), gains materialize more modestly and need extra follow-through.`;
        }
      } else if (bavBindus !== null) {
        ashtakavargaVerdict =
          bavBindus >= 4
            ? `Strong Support (${bavBindus}/8 BAV ≥ 4)`
            : `Lean Support (${bavBindus}/8 BAV < 4)`;
        ashtakavargaSentence = ` Ashtakavarga check: ${pid} carries ${bavBindus}/8 BAV bindus in ${runSignName}${savBindus !== null ? ` (SAV ${savBindus})` : ''}.`;
      } else if (savBindus !== null) {
        ashtakavargaVerdict =
          savBindus >= 28
            ? `Strong Sign SAV (${savBindus}, ${signDispositor} BAV ${dispositorBav ?? '—'}/8)`
            : `Lean Sign SAV (${savBindus}, ${signDispositor} BAV ${dispositorBav ?? '—'}/8)`;
        ashtakavargaSentence = ` Ashtakavarga check: ${runSignName} holds ${savBindus} SAV bindus (dispositor ${signDispositor} BAV ${dispositorBav ?? '—'}/8).`;
      }

      // Sade Sati check for Saturn in 25th Manasa Nakshatra
      let sadeSatiNote = '';
      if (pid === 'Saturn' && matchedSpecialNak.countFromMoon === 25 && natalMoonPos) {
        const signFromMoon = getWholeSignHouse(runSignIndex, natalMoonPos.signIndex);
        if (signFromMoon === 12 || signFromMoon === 1 || signFromMoon === 2) {
          sadeSatiNote = ` Sade Sati overlap active (Saturn in ${signFromMoon === 12 ? '12th' : signFromMoon === 1 ? '1st' : '2nd'} sign from natal Moon), intensifying emotional weight and sleep disruption.`;
        }
      }

      const dashaMultiplierNote = isDashaLord
        ? isPriorityDashaStar
          ? ` DASHA MULTIPLIER ACTIVE: ${pid} is your active ${pid === mdPlanet ? 'Mahadasha' : pid === adPlanet ? 'Antardasha' : pid === pdPlanet ? 'Pratyantardasha' : 'Sukshmadasha'} lord crossing a peak priority star (${matchedSpecialNak.countFromMoon}th ${matchedSpecialNak.name}) — impact is sharply multiplied.`
          : ` Dasha-lord alignment: ${pid} is an active period lord here, raising the likelihood of tangible events.`
        : '';

      const pairedSlowMovers = !isSlow && isActiveNow ? activeSlowSpecialNakLabels : [];
      const speedTriggerNote = isSlow
        ? ` Slow mover (${DURATION_HINTS[pid]}), setting the overarching theme.`
        : pairedSlowMovers.length > 0
          ? ` Fast date-trigger (${DURATION_HINTS[pid]}) firing alongside active slow-mover theme(s): ${pairedSlowMovers.join('; ')}.`
          : ` Short-lived date-trigger (${DURATION_HINTS[pid]}).`;

      const effectiveScoreDelta = isActiveNow ? adjustedScore : 0;
      scoreDelta += effectiveScoreDelta;

      const dateLead = isActiveNow
        ? `On ${dateLabel}, ${pid} crosses ${matchedSpecialNak.nakshatraName}`
        : `${timingTag} window (${entry.windowStartIso} → ${entry.windowEndIso}, peaking ${entry.peakDateIso}): ${pid} crosses ${matchedSpecialNak.nakshatraName}`;

      signals.push({
        id: entry.signalId,
        category: 'Special Nakshatra Transit',
        label: `${matchedSpecialNak.title} · ${matchedSpecialNak.nakshatraName} (${runSignName} ${runDegFmt})`,
        planet: pid,
        roleTag,
        tone: matrixEntry.tone,
        headline: isActiveNow
          ? `Transiting ${pid} in ${matchedSpecialNak.countFromMoon}th ${matchedSpecialNak.name}: ${matrixEntry.headline}`
          : `${timingTag} ${pid} in ${matchedSpecialNak.countFromMoon}th ${matchedSpecialNak.name}: ${matrixEntry.headline}`,
        detail: `${dateLead} (${matchedSpecialNak.taraPositionNote}, ${matchedSpecialNak.signFromMoonLabel}). ${matrixEntry.effect}${sadeSatiNote}${dashaMultiplierNote}${ashtakavargaSentence}${speedTriggerNote}`,
        plainAdvice: matrixEntry.advice,
        scoreDelta: effectiveScoreDelta,
        windowStartIso: entry.windowStartIso,
        windowEndIso: entry.windowEndIso,
        peakDateIso: entry.peakDateIso,
        durationDays: entry.durationDays,
        windowLabel: entry.windowLabel,
        specialNakshatraMeta: {
          countFromMoon: matchedSpecialNak.countFromMoon,
          nakshatraName: matchedSpecialNak.nakshatraName,
          taraPositionNote: matchedSpecialNak.taraPositionNote,
          speedTier,
          durationHint: DURATION_HINTS[pid],
          isDashaLordMultiplied: isDashaLord,
          isPriorityDashaStar,
          bavBindus,
          savBindus,
          ashtakavargaVerdict,
          pairedSlowMovers,
        },
      });
    }
  }

  // Sort watchful & high-impact signals first, cap scoreDelta cleanly (-10..+10)
  const toneRank = { Watchful: 0, 'Turning Point': 1, Supportive: 2 };
  signals.sort((a, b) => toneRank[a.tone] - toneRank[b.tone] || Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta));

  return {
    signals,
    scoreDelta: Math.max(-10, Math.min(10, scoreDelta)),
  };
}
