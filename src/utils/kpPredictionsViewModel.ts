import type {
  DashaKpHouseGroupEval,
  DashaPeriodPredictionResult,
  PlanetId,
} from '../shared/types';

export type KpDomainFilter = 'all' | 'promised_active' | 'moderate' | 'watchful' | 'dormant';
export type KpDomainSort = 'strength' | 'next_trigger';

export interface KpDateContext {
  isUnified: boolean;
  snapshotDate: string;
  targetTransitDate: string;
  unifiedLabel: string;
  tableTransitColumnLabel: string;
}

export interface ActiveGocharaChip {
  planet: PlanetId;
  signName: string;
  houseFromLagna: number;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord?: PlanetId;
  isRetrograde: boolean;
  isCombust?: boolean;
  inPlanetaryWar?: boolean;
  locksActiveDashaLord: boolean;
  lockedRoleLabel: string | null;
}

export interface ActiveGocharaContext {
  transitDate: string;
  chips: ActiveGocharaChip[];
  activeLockCount: number;
  moonTodaySummary: string | null;
  sharedSummary: string;
}

export interface KpDomainCounts {
  all: number;
  promised_active: number;
  moderate: number;
  watchful: number;
  dormant: number;
}

export interface KpThreeScores {
  promise: number;
  activation: number;
  friction: number;
}

const DOMAIN_HUMAN_LABELS: Record<
  string,
  {
    noun: string;
    positiveFocus: string;
    frictionFocus: string;
    practicalAction: string;
    cautiousAction: string;
  }
> = {
  career: {
    noun: 'career advancement and public recognition',
    positiveFocus: 'stepping into larger responsibilities, promotions, and visible professional milestones',
    frictionFocus: 'role redefinition, competing internal expectations, or sudden pivots in direction',
    practicalAction: 'Put your strongest work forward, document measurable wins, and schedule key reviews while momentum is receptive.',
    cautiousAction: 'Verify role scope and deliverables in writing before resigning or committing to an unvetted reorganization.',
  },
  'job-change': {
    noun: 'role transitions, transfers, and structural shifts',
    positiveFocus: 'new assignments, departmental transitions, or productive relocation opportunities',
    frictionFocus: 'home-base anchors or existing obligations that slow down an immediate move',
    practicalAction: 'Explore new workflows or lateral opportunities thoughtfully while mapping transition logistics step by step.',
    cautiousAction: 'Weigh long-term stability against short-term restlessness before uprooting established routines.',
  },
  wealth: {
    noun: 'income flow, reserves, and financial growth',
    positiveFocus: 'steady earnings, clearing receivables, and structured capital accumulation',
    frictionFocus: 'unexpected outlays, tax or debt obligations, or leakage that can dilute gross gains',
    practicalAction: 'Channel incoming cash flow into dependable reserves and close pending invoicing cleanly.',
    cautiousAction: 'Keep liquidity buffers intact, audit fine print closely, and avoid leveraged or speculative commitments.',
  },
  marriage: {
    noun: 'marriage, committed partnership, and close alliances',
    positiveFocus: 'deeper commitment, warm domestic alignment, and mutually supportive agreements',
    frictionFocus: 'scheduling strain, differing priorities, or ego friction that requires patient negotiation',
    practicalAction: 'Invest unhurried time in shared plans and clear, appreciative communication with key partners.',
    cautiousAction: 'Slow down reactive debates, listen before deciding, and let small misunderstandings cool before negotiating terms.',
  },
  children: {
    noun: 'children, creative output, and mentorship',
    positiveFocus: 'joyful family milestones, expressive projects, and rewarding teaching or study',
    frictionFocus: 'competing household duties or workload demands that crowd out creative focus',
    practicalAction: 'Protect dedicated hours for creative craft, family warmth, or guiding those who look to you.',
    cautiousAction: 'Keep timelines realistic, avoid speculative risk, and give developing family or creative plans space to mature.',
  },
  property: {
    noun: 'property, home upgrades, and vehicle decisions',
    positiveFocus: 'domestic comfort, real-estate progress, lease improvements, or well-timed asset upgrades',
    frictionFocus: 'negotiation bottlenecks, competing career relocations, or extra renovation paperwork',
    practicalAction: 'Shortlist practical options, verify title and inspection records thoroughly, and negotiate from clear numbers.',
    cautiousAction: 'Pause rushed asset purchases or heavy borrowing until every legal clause and hidden maintenance cost is audited.',
  },
  education: {
    noun: 'higher study, credentials, and competitive focus',
    positiveFocus: 'structured research, exam readiness, mentorship, and completing meaningful qualifications',
    frictionFocus: 'mental fatigue, syllabus detours, or uneven study pacing',
    practicalAction: 'Anchor yourself to a consistent daily study block and seek targeted feedback from experienced mentors.',
    cautiousAction: 'Trim distractions early, build revision buffers ahead of deadlines, and avoid last-minute cramming.',
  },
  foreign: {
    noun: 'overseas opportunities, travel, and global collaboration',
    positiveFocus: 'international clients, long-distance journeys, visas, or remote cross-border projects',
    frictionFocus: 'local responsibilities or documentation delays that call for earlier planning',
    practicalAction: 'Advance international outreach and confirm travel or visa requirements well ahead of target dates.',
    cautiousAction: 'Double-check paperwork, insurance, and local commitments so cross-border plans stay smooth.',
  },
  health: {
    noun: 'physical vitality, stamina, and preventive balance',
    positiveFocus: 'steady recovery, resilient energy, and responsive wellness habits',
    frictionFocus: 'accumulated fatigue, stress sensitivity, or nagging minor ailments when rest is neglected',
    practicalAction: 'Reinforce consistent sleep, hydration, and moderate daily movement to sustain your baseline energy.',
    cautiousAction: 'Treat this window as a helpful prompt for routine checkups, ergonomic care, and unhurried recovery.',
  },
  spirituality: {
    noun: 'inner clarity, ethical grounding, and contemplative growth',
    positiveFocus: 'meaningful study, quiet reflection, mentorship, and steady peace of mind',
    frictionFocus: 'external busyness that competes with quiet daily practice',
    practicalAction: 'Keep a simple, unhurried daily anchor of reflection, gratitude, or purposeful service.',
    cautiousAction: 'Simplify your routine and protect even ten quiet minutes each morning to keep perspective steady.',
  },
  litigation: {
    noun: 'disputes, legal resolution, and competitive clearance',
    positiveFocus: 'constructive settlements, documented wins, and resolving pending disagreements cleanly',
    frictionFocus: 'escalating paperwork, protracted reviews, or avoidable friction over minor clauses',
    practicalAction: 'Keep all correspondence written and dated, lean on qualified advisors, and favor fair closure.',
    cautiousAction: 'De-escalate reactive exchanges and explore mediation before committing to lengthy formal proceedings.',
  },
  'short-travel': {
    noun: 'siblings, agreements, communications, and short journeys',
    positiveFocus: 'timely contracts, constructive sibling outreach, media work, and smooth local travel',
    frictionFocus: 'messaging mix-ups, schedule reshuffles, or extra contract revisions',
    practicalAction: 'Confirm itineraries and agreement terms clearly in writing before signing or departing.',
    cautiousAction: 'Build buffer time into travel plans and double-check fine print with a second pair of eyes.',
  },
  'sudden-events': {
    noun: 'deep research, shared assets, insurance, and unexpected turns',
    positiveFocus: 'legacy or tax settlements, breakthroughs in specialized study, and calm adaptability',
    frictionFocus: 'surprise expenses, opaque terms, or pacing shifts that require quick recalibration',
    practicalAction: 'Keep shared documentation transparent and approach deep research or legacy planning methodically.',
    cautiousAction: 'Maintain a comfortable liquidity cushion and pause before entering opaque or irreversible arrangements.',
  },
  losses: {
    noun: 'outflows, recuperation, boundaries, and quiet recovery',
    positiveFocus: 'proactive preventive care, restorative rest, and pruning unnecessary commitments or expenses',
    frictionFocus: 'budget leakage, overextension, or fatigue from neglecting recovery time',
    practicalAction: 'Schedule routine health checkups, audit recurring expenses, and protect restorative sleep.',
    cautiousAction: 'Trim avoidable spending and pace demanding workloads gently so recovery stays ahead of fatigue.',
  },
};

export function formatInspectionDateContext(
  inspectDate: string,
  transitDate: string,
): KpDateContext {
  const cleanInspect = inspectDate.trim();
  const cleanTransit = transitDate.trim();
  const isUnified = !cleanInspect || cleanInspect === cleanTransit;
  if (isUnified) {
    return {
      isUnified: true,
      snapshotDate: cleanTransit,
      targetTransitDate: cleanTransit,
      unifiedLabel: `Inspection & Transit Date: ${cleanTransit}`,
      tableTransitColumnLabel: `Transit (${cleanTransit})`,
    };
  }
  return {
    isUnified: false,
    snapshotDate: cleanInspect,
    targetTransitDate: cleanTransit,
    unifiedLabel: `Snapshot ${cleanInspect} · Target Transit ${cleanTransit}`,
    tableTransitColumnLabel: `Target Transit (${cleanTransit})`,
  };
}

export function buildActiveGocharaContext(
  prediction: DashaPeriodPredictionResult,
): ActiveGocharaContext {
  const activeRolesByPlanet = new Map<PlanetId, string[]>();
  for (const row of prediction.kpStellarRows) {
    const abbr =
      row.role === 'Mahadasha'
        ? 'MD'
        : row.role === 'Antardasha'
          ? 'AD'
          : row.role === 'Pratyantardasha'
            ? 'PD'
            : 'SD';
    const existing = activeRolesByPlanet.get(row.lord) ?? [];
    if (!existing.includes(abbr)) existing.push(abbr);
    activeRolesByPlanet.set(row.lord, existing);
  }

  const keyPlanets: PlanetId[] = ['Saturn', 'Jupiter', 'Rahu', 'Ketu', 'Sun', 'Moon'];
  const transitById = new Map(prediction.transitPlanets.map((t) => [t.id, t]));

  const chips: ActiveGocharaChip[] = [];
  for (const pid of keyPlanets) {
    const tp = transitById.get(pid);
    if (!tp) continue;
    const starRoles = activeRolesByPlanet.get(tp.kpStarLord) ?? [];
    const subRoles = activeRolesByPlanet.get(tp.kpSubLord) ?? [];
    const combinedRoles = Array.from(new Set([...starRoles, ...subRoles]));
    const locksActiveDashaLord = combinedRoles.length > 0;
    const lockedRoleLabel = locksActiveDashaLord
      ? `Locks ${combinedRoles.join('/')}`
      : null;

    chips.push({
      planet: pid,
      signName: tp.signName,
      houseFromLagna: tp.houseFromLagna,
      starLord: tp.kpStarLord,
      subLord: tp.kpSubLord,
      subSubLord: tp.kpSubSubLord,
      isRetrograde: tp.isRetrograde,
      isCombust: tp.isCombust,
      inPlanetaryWar: tp.inPlanetaryWar,
      locksActiveDashaLord,
      lockedRoleLabel,
    });
  }

  const moonTp = transitById.get('Moon');
  const moonTodaySummary = moonTp
    ? `Moon in ${moonTp.signName} · ${moonTp.kpStarLord}★ / ${moonTp.kpSubLord} / ${moonTp.kpSubSubLord ?? moonTp.kpSubLord}`
    : null;

  const slowLockedChips = chips.filter((c) => c.planet !== 'Moon' && c.locksActiveDashaLord);
  const allLockedChips = chips.filter((c) => c.locksActiveDashaLord);
  const sharedSummary =
    slowLockedChips.length > 0
      ? `${slowLockedChips.map((c) => c.planet).join(', ')} currently cross the KP star or sub of your active dasha lords on ${prediction.transitDate}; Moon sets the day-level execution trigger while each card below isolates its own cusp delta and blockers.`
      : `Slow planets on ${prediction.transitDate} sit outside direct MD/AD/PD star–sub locks (house placement alone is background noise in KP); each card below shows its unique cusp promise, friction, Moon Go-Ahead, and next shift date.`;

  return {
    transitDate: prediction.transitDate,
    chips,
    activeLockCount: allLockedChips.length,
    moonTodaySummary,
    sharedSummary,
  };
}

export function resolveEffectiveFriction(
  group: DashaKpHouseGroupEval,
): 'Clear' | 'Conditional / Friction' | 'Active Contradiction' {
  if (group.netFriction) return group.netFriction;
  if (group.overallStatus === 'Watchful / Caution') return 'Active Contradiction';
  if ((group.cslNegationHits?.length ?? 0) > 0 || (group.dashaNegationLords?.length ?? 0) > 0) {
    return 'Conditional / Friction';
  }
  return 'Clear';
}

export function resolveEffectivePromiseStrength(
  group: DashaKpHouseGroupEval,
): 'Strong Promise' | 'Moderate Promise' | 'Conditional Promise' | 'Weak / Delayed' {
  if (group.promiseStrength) return group.promiseStrength;
  if (group.natalPromise === 'Promised') {
    return (group.cslNegationHits?.length ?? 0) > 0 ? 'Conditional Promise' : 'Strong Promise';
  }
  if (group.natalPromise === 'Mixed / Conditional') return 'Conditional Promise';
  return 'Weak / Delayed';
}

export function resolveThreeScores(group: DashaKpHouseGroupEval): KpThreeScores {
  const promise =
    typeof group.promiseScore === 'number'
      ? Math.max(0, Math.min(100, Math.round(group.promiseScore)))
      : group.natalPromise === 'Promised'
        ? 78
        : group.natalPromise === 'Mixed / Conditional'
          ? 52
          : 22;

  const activation =
    typeof group.activationScore === 'number'
      ? Math.max(0, Math.min(100, Math.round(group.activationScore)))
      : Math.max(0, Math.min(100, Math.round(group.dashaScore)));

  const friction =
    typeof group.frictionScore === 'number'
      ? Math.max(0, Math.min(100, Math.round(group.frictionScore)))
      : resolveEffectiveFriction(group) === 'Active Contradiction'
        ? 72
        : resolveEffectiveFriction(group) === 'Conditional / Friction'
          ? 38
          : 6;

  return { promise, activation, friction };
}

export function getFilterBucket(
  group: DashaKpHouseGroupEval,
): Exclude<KpDomainFilter, 'all'> {
  switch (group.overallStatus) {
    case 'High Probability (Promised + Activated)':
      return 'promised_active';
    case 'Active (Moderate)':
      return 'moderate';
    case 'Watchful / Caution':
      return 'watchful';
    default:
      return 'dormant';
  }
}

export function filterAndSortKpDomains(
  groups: DashaKpHouseGroupEval[],
  filter: KpDomainFilter,
  sortBy: KpDomainSort,
): { items: DashaKpHouseGroupEval[]; counts: KpDomainCounts } {
  const counts: KpDomainCounts = {
    all: groups.length,
    promised_active: 0,
    moderate: 0,
    watchful: 0,
    dormant: 0,
  };

  for (const g of groups) {
    counts[getFilterBucket(g)] += 1;
  }

  const filtered =
    filter === 'all' ? [...groups] : groups.filter((g) => getFilterBucket(g) === filter);

  const statusRank: Record<DashaKpHouseGroupEval['overallStatus'], number> = {
    'High Probability (Promised + Activated)': 0,
    'Active (Moderate)': 1,
    'Watchful / Caution': 2,
    'Low / Dormant': 3,
  };

  const frictionRank: Record<'Clear' | 'Conditional / Friction' | 'Active Contradiction', number> = {
    Clear: 0,
    'Conditional / Friction': 1,
    'Active Contradiction': 2,
  };

  const transitRank: Record<DashaKpHouseGroupEval['transitConfirmation'], number> = {
    'Confirmed & Active': 0,
    'Partial Transit Support': 1,
    'Awaiting Transit Trigger': 2,
  };

  if (sortBy === 'strength') {
    filtered.sort((a, b) => {
      const sDiff = statusRank[a.overallStatus] - statusRank[b.overallStatus];
      if (sDiff !== 0) return sDiff;
      const fDiff =
        frictionRank[resolveEffectiveFriction(a)] - frictionRank[resolveEffectiveFriction(b)];
      if (fDiff !== 0) return fDiff;
      const scoresA = resolveThreeScores(a);
      const scoresB = resolveThreeScores(b);
      const aDiff = scoresB.activation - scoresA.activation;
      if (aDiff !== 0) return aDiff;
      const pDiff = scoresB.promise - scoresA.promise;
      if (pDiff !== 0) return pDiff;
      const frDiff = scoresA.friction - scoresB.friction;
      if (frDiff !== 0) return frDiff;
      return (b.cslPositiveHits?.length ?? 0) - (a.cslPositiveHits?.length ?? 0);
    });
  } else {
    filtered.sort((a, b) => {
      const tDiff = transitRank[a.transitConfirmation] - transitRank[b.transitConfirmation];
      if (tDiff !== 0) return tDiff;
      const moonA = a.moonGoAhead?.status === 'Go-Ahead Active Today' ? 0 : 1;
      const moonB = b.moonGoAhead?.status === 'Go-Ahead Active Today' ? 0 : 1;
      if (moonA !== moonB) return moonA - moonB;
      const dateA = a.nextTriggerDate ?? '9999-12-31';
      const dateB = b.nextTriggerDate ?? '9999-12-31';
      const dateDiff = dateA.localeCompare(dateB);
      if (dateDiff !== 0) return dateDiff;
      return resolveThreeScores(b).activation - resolveThreeScores(a).activation;
    });
  }

  return { items: filtered, counts };
}

/**
 * Synthesizes a calm, grounded 5–6 sentence plain-English takeaway per KP domain card.
 * Weaves in Cusp SSL closure smoothness, 4-step activation, Delay/Rework modifiers,
 * Cuspal Interlinks, and Moon's day-level Go-Ahead while keeping raw house chains in the drawer.
 */
export function buildKpPlainEnglishTakeaway(
  group: DashaKpHouseGroupEval,
  prediction: DashaPeriodPredictionResult,
): string {
  const copy = DOMAIN_HUMAN_LABELS[group.id] ?? {
    noun: group.domain.toLowerCase(),
    positiveFocus: 'constructive forward movement in this area',
    frictionFocus: 'competing obligations or pacing adjustments',
    practicalAction: 'Take steady, practical steps while tracking upcoming shift dates.',
    cautiousAction: 'Verify details carefully before making irreversible commitments.',
  };

  const promiseStrength = resolveEffectivePromiseStrength(group);
  const netFriction = resolveEffectiveFriction(group);
  const scores = resolveThreeScores(group);
  const csl = group.primaryCuspSubLord;
  const ssl = group.primaryCuspSubSubLord ?? csl;
  const starLord = group.cslStarLord ?? csl;

  // Sentence 1: Natal promise + SSL closure smoothness & sign pacing
  const sslClause =
    group.sslClosureVerdict === 'Smooth Closure'
      ? `with sub-sub-lord ${ssl} favoring clean closure`
      : group.sslClosureVerdict === 'Friction / Hurdle'
        ? promiseStrength === 'Conditional Promise'
          ? `while sub-sub-lord ${ssl} adds closing paperwork and extra checks`
          : `though sub-sub-lord ${ssl} adds closing paperwork and extra checks`
        : `with sub-sub-lord ${ssl} calling for measured negotiation`;

  let s1: string;
  if (promiseStrength === 'Strong Promise') {
    s1 = `Your birth chart holds a clear, unobstructed foundation for ${copy.noun} through ${csl} via ${starLord}, ${sslClause}.`;
  } else if (promiseStrength === 'Moderate Promise') {
    s1 = `Your chart offers a steady, workable foundation for ${copy.noun} through ${csl}, ${sslClause}.`;
  } else if (promiseStrength === 'Conditional Promise') {
    s1 = `Your chart supports ${copy.noun} through ${csl}, though counter-currents mean results arrive with trade-offs ${sslClause}.`;
  } else {
    s1 = `This area of ${copy.noun} is not a headline natal driver right now, as ${csl} channels most of its weight elsewhere ${sslClause}.`;
  }

  // Sentence 2: Weighted 4-Step Dasha Activation + Delay / Rework modifier awareness
  const activeCount = group.dashaMatchLords.length;
  const delaySuffix = group.hasDelayReworkTag
    ? ', though retrograde or combust timing points to callbacks, revisions, or second-pass closure'
    : '';
  let s2: string;
  if (scores.activation >= 65) {
    s2 = `Current dasha activation scores ${scores.activation}/100, with ${activeCount > 1 ? 'multiple active period lords' : 'your running period lord'} opening the door for ${copy.positiveFocus}${delaySuffix}.`;
  } else if (scores.activation >= 40) {
    s2 = `Your running dasha provides moderate activation at ${scores.activation}/100, keeping ${copy.positiveFocus} reachable through steady follow-through${delaySuffix}.`;
  } else if (scores.activation > 0) {
    s2 = `Dasha activation sits at a modest ${scores.activation}/100, pointing to gradual background preparation rather than immediate breakthroughs${delaySuffix}.`;
  } else {
    s2 = `Your active period lords place minimal weight here (${scores.activation}/100), keeping this theme quiet while other priorities lead.`;
  }

  // Sentence 3: Honest Promise vs Friction & Cuspal Interlink reconciliation
  let s3: string;
  if (group.cuspalInterlinkStatus === 'Self-Sabotage Loop') {
    s3 = `A cuspal interlink loop between your rising sign, Moon, and this cusp creates internal hesitation and ${copy.frictionFocus}, so structure decisions deliberately before acting.`;
  } else if (netFriction === 'Clear') {
    const fertilityNote =
      group.signFertilityTag === 'Barren / Slow Yield' &&
      ['children', 'property', 'marriage', 'wealth'].includes(group.id)
        ? ', though the dry sign pacing favors patient persistence over rushed timelines'
        : '';
    s3 = `No active counter-house contradictions interfere with this cusp or your running lords, allowing effort to translate cleanly into tangible outcomes${fertilityNote}.`;
  } else if (netFriction === 'Conditional / Friction') {
    s3 = `Even with underlying promise, active counter-currents (friction ${scores.friction}/100) introduce ${copy.frictionFocus}, so treat green lights as conditional rather than effortless.`;
  } else {
    s3 = `Active counter-currents (friction ${scores.friction}/100) directly tug against this cusp right now, heightening ${copy.frictionFocus} and rewarding measured pacing over speed.`;
  }

  // Sentence 4: Strict Star+Sub Gochara + Day-Level Moon Go-Ahead (or exact blocker)
  const nextLabel = group.nextTriggerLabel ?? `window ending ${prediction.endDateIso}`;
  let s4: string;
  if (
    group.transitConfirmation === 'Confirmed & Active' &&
    group.moonGoAhead?.status === 'Go-Ahead Active Today'
  ) {
    s4 = `Cusp ${group.primaryCusp} (${csl}) receives live star–sub confirmation and a Moon Go-Ahead window on ${prediction.transitDate}, making today directly responsive for action.`;
  } else if (group.transitConfirmation === 'Confirmed & Active') {
    const moonHint = group.moonGoAhead?.nextWindowLabel
      ? `, with the next crisp lunar execution trigger near ${group.moonGoAhead.nextWindowLabel}`
      : '';
    s4 = `Cusp ${group.primaryCusp} (${csl}) receives live star–sub confirmation on ${prediction.transitDate}${moonHint}.`;
  } else if (group.transitConfirmation === 'Partial Transit Support') {
    const moonHint =
      group.moonGoAhead?.status === 'Go-Ahead Active Today'
        ? ' with a helpful lunar micro-window today'
        : `, with fuller traction aligning around ${nextLabel}`;
    s4 = `Cusp ${group.primaryCusp} (${csl}) draws partial sky lift on ${prediction.transitDate}${moonHint}.`;
  } else {
    s4 = `Cusp ${group.primaryCusp} (${csl}) has not yet received a direct star–sub sky lock on ${prediction.transitDate}, pointing toward clearer movement near ${nextLabel}.`;
  }

  // Sentence 5: Grounded everyday guidance
  const s5 =
    netFriction === 'Active Contradiction' || group.overallStatus === 'Watchful / Caution'
      ? copy.cautiousAction
      : copy.practicalAction;

  // Sentence 6: Domain-aware pacing posture (strictly 1 concise sentence)
  let s6 = '';
  if (netFriction === 'Active Contradiction') {
    s6 = ` Treat ${copy.noun} as a staged negotiation rather than a single leap while opposing cusp currents remain active.`;
  } else if (group.hasDelayReworkTag) {
    s6 = ` Expect an extra review cycle or follow-up pass before terms lock in permanently, and use it to tighten details.`;
  } else if (netFriction === 'Conditional / Friction') {
    s6 = ` Balancing momentum with clear checkpoints ensures you keep the gains while softening side friction.`;
  } else if (group.overallStatus === 'High Probability (Promised + Activated)') {
    s6 = ` Clear, unhurried follow-through helps you capture the full upside of this unobstructed window.`;
  }

  return `${s1} ${s2} ${s3} ${s4} ${s5}${s6}`.trim();
}

export interface CuspParityIssue {
  domainId: string;
  planet: PlanetId;
  reason: string;
}

/**
 * Verifies that any Cusp Sub-Lord appearing in both a domain card and the 3-Tier Stellar Significators
 * table reports identical KP Placidus ownedHouses and combinedSignifiedHouses.
 */
export function auditKpCuspLordshipParity(
  prediction: DashaPeriodPredictionResult,
): CuspParityIssue[] {
  const issues: CuspParityIssue[] = [];
  const tableByPlanet = new Map(prediction.kpStellarRows.map((r) => [r.lord, r]));

  for (const group of prediction.kpHouseGroups) {
    const row = tableByPlanet.get(group.primaryCuspSubLord);
    if (!row) continue;

    if (group.cslOwnedHouses) {
      const a = [...group.cslOwnedHouses].sort((x, y) => x - y).join(',');
      const b = [...row.ownedHouses].sort((x, y) => x - y).join(',');
      if (a !== b) {
        issues.push({
          domainId: group.id,
          planet: group.primaryCuspSubLord,
          reason: `ownedHouses mismatch: card [${a}] vs table [${b}]`,
        });
      }
    }

    if (group.cslSignifiedHouses) {
      const a = [...group.cslSignifiedHouses].sort((x, y) => x - y).join(',');
      const b = [...row.combinedSignifiedHouses].sort((x, y) => x - y).join(',');
      if (a !== b) {
        issues.push({
          domainId: group.id,
          planet: group.primaryCuspSubLord,
          reason: `signifiedHouses mismatch: card [${a}] vs table [${b}]`,
        });
      }
    }
  }

  return issues;
}
