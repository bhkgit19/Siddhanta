import type {
  AshtakavargaContributorId,
  AshtakavargaDirectionQuarter,
  AshtakavargaGrahaBinduPhala,
  AshtakavargaMahanibandhaReadings,
  AshtakavargaPairedBhavaReading,
  AshtakavargaPindaTriggerRow,
  AshtakavargaSadeSatiPhaseRow,
  CalculationResult,
  SevenPlanetId,
  TransitOverlayResult,
} from '../shared/types.ts';
import { NAKSHATRAS, SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';
import {
  buildChhidraPoornaAnalysis,
  buildGunakaraAnalysis,
  buildKakshyaYogaPindaAnalysis,
  buildLagnaBavAnalysis,
  buildSamudayaAnalysis,
} from './ashtakavargaAdvancedRules.ts';
import {
  buildHouseContributorDiagnostics,
  buildPrasnaAnalysis,
  buildVarshaphalaOverlay,
  buildVayavyaAnalysis,
} from './ashtakavargaExtensions.ts';
import { buildRareConcepts } from './ashtakavargaRareConcepts.ts';

/**
 * Detailed Ashtakavarga Mahanibandha classical interpretations:
 * 1. Paired Bhava Dynamics (SAV house-to-house balances — Ch. 3 & Ch. 6)
 * 2. Graha BAV 0–8 Exact Bindu-Count Phala & Prastara Contributor Lineage (Ch. 5)
 * 3. Sodhya Pinda Rashi / Nakshatra Timing Triggers (Ch. 5 & BPHS Ch. 71–72)
 * 4. Ashtakavarga-Modulated Sade Sati / Dhaiya / Ashtama Shani Readiness (Ch. 4 & 6)
 * 5. Dik-SAV Directional Quarters (East / South / West / North — Ch. 3 & 6)
 *
 * Pure, deterministic, ethical/non-fatalistic classical guidance.
 */

const CONTRIBUTOR_ORDER: AshtakavargaContributorId[] = [...SEVEN_PLANETS, 'Lagna'];

function normalizeMod12(value: number): number {
  const n = Math.trunc(value);
  return ((n - 1) % 12 + 12) % 12; // 0-indexed sign index 0..11
}

function normalizeMod27(value: number): number {
  const n = Math.trunc(value);
  return ((n - 1) % 27 + 27) % 27; // 0-indexed nakshatra index 0..26
}

function wholeSignHouse(signIndex: number, lagnaSignIndex: number): number {
  return ((signIndex - lagnaSignIndex + 12) % 12) + 1;
}

function savAtHouse(sarvaSigns: number[], lagnaSignIndex: number, house: number): number {
  return sarvaSigns[(lagnaSignIndex + house - 1) % 12];
}

function buildBeneficSet(calcResult: CalculationResult): Set<AshtakavargaContributorId> {
  const sun = calcResult.planets.find((p) => p.id === 'Sun');
  const moon = calcResult.planets.find((p) => p.id === 'Moon');
  let moonWaxing = true;
  if (sun && moon) {
    const separation = (((moon.longitude - sun.longitude) % 360) + 360) % 360;
    moonWaxing = separation < 180;
  }
  const set = new Set<AshtakavargaContributorId>(['Jupiter', 'Venus', 'Mercury', 'Lagna']);
  if (moonWaxing) set.add('Moon');
  return set;
}

// ============================================================================
// 1. Paired Bhava Dynamics (Mahanibandha Ch. 3 & Ch. 6)
// ============================================================================

function buildPairedBhavaReadings(
  sarvaSigns: number[],
  lagnaSignIndex: number,
): AshtakavargaPairedBhavaReading[] {
  const h = (n: number) => savAtHouse(sarvaSigns, lagnaSignIndex, n);
  const h1 = h(1);
  const h2 = h(2);
  const h4 = h(4);
  const h5 = h(5);
  const h6 = h(6);
  const h7 = h(7);
  const h8 = h(8);
  const h9 = h(9);
  const h10 = h(10);
  const h11 = h(11);
  const h12 = h(12);
  const h3 = h(3);

  // 1. Wealth Retention: H2 (savings) + H11 (gains) vs H12 (expense)
  const earnVsSpend = h11 - h12;
  const saveVsSpend = h2 - h12;
  const wealthStatus: AshtakavargaPairedBhavaReading['status'] =
    h11 > h12 && h2 >= 26
      ? 'Favorable'
      : h11 >= h12 || h2 >= h12
        ? 'Balanced'
        : 'Effortful';

  // 2. Kendra vs Trikona Balance
  const kendraAvg = (h1 + h4 + h7 + h10) / 4;
  const trikonaAvg = (h1 + h5 + h9) / 3;
  const ktDiff = kendraAvg - trikonaAvg;
  const ktStatus: AshtakavargaPairedBhavaReading['status'] =
    kendraAvg >= 28 && trikonaAvg >= 28
      ? 'Favorable'
      : Math.abs(ktDiff) <= 4
        ? 'Balanced'
        : 'Effortful';

  // 3. Upachaya Growth Engine (H3, H6, H10, H11)
  const upachayaSum = h3 + h6 + h10 + h11;
  const upachayaAvg = upachayaSum / 4;
  const upachayaStatus: AshtakavargaPairedBhavaReading['status'] =
    upachayaAvg >= 30 ? 'Favorable' : upachayaAvg >= 26 ? 'Balanced' : 'Effortful';

  // 4. Peace vs Friction (H4 vs H6 & H8)
  const avgFriction = (h6 + h8) / 2;
  const peaceMargin = h4 - avgFriction;
  const peaceStatus: AshtakavargaPairedBhavaReading['status'] =
    h4 >= 28 && peaceMargin >= 0
      ? 'Favorable'
      : peaceMargin >= -3
        ? 'Balanced'
        : 'Effortful';

  // 5. Partnership Equilibrium (H1 vs H7)
  const partnerDiff = h7 - h1;
  const partnerStatus: AshtakavargaPairedBhavaReading['status'] =
    h1 >= 27 && h7 >= 27
      ? 'Favorable'
      : Math.abs(partnerDiff) <= 6
        ? 'Balanced'
        : 'Effortful';

  // 6. Dharma vs Karma (H9 vs H10)
  const dkDiff = h9 - h10;
  const dkStatus: AshtakavargaPairedBhavaReading['status'] =
    h9 >= 28 && h10 >= 28
      ? 'Favorable'
      : Math.abs(dkDiff) <= 5
        ? 'Balanced'
        : 'Effortful';

  return [
    {
      id: 'wealth_retention',
      title: 'Wealth Generation vs Retention',
      formulaLabel: 'H2 (savings) & H11 (gains) vs H12 (outflow)',
      status: wealthStatus,
      headline:
        wealthStatus === 'Favorable'
          ? 'Income stream outpaces outflow with workable savings foundation.'
          : wealthStatus === 'Balanced'
            ? 'Gains and expenses stay close — retention depends on conscious habit.'
            : 'Outflow pressure exceeds raw saving/earning houses — guard reserves early.',
      prediction:
        `H11 holds ${h11} SAV bindus against ${h12} in H12 (net flow ${earnVsSpend >= 0 ? '+' : ''}${earnVsSpend}), while H2 holds ${h2} bindus (vs H12: ${saveVsSpend >= 0 ? '+' : ''}${saveVsSpend}). ` +
        (h11 > h12
          ? 'Because gains exceed expense, income tends to replenish reserves naturally during supportive dashas. '
          : 'Because H12 equals or exceeds H11, cash flow can feel porous unless automatic saving and careful expense boundaries are maintained. ') +
        (h2 >= 28
          ? 'Strong H2 bindus support accumulating durable assets and family financial stability.'
          : h2 >= 24
            ? 'Moderate H2 bindus indicate savings grow steadily through disciplined budgeting rather than windfalls.'
            : 'Lean H2 bindus favor simple, liquid reserves and avoiding speculative commitments.'),
      advice:
        wealthStatus === 'Favorable'
          ? 'Automate long-term investing during strong Jupiter/Venus transits through H2, H11, or Lagna.'
          : 'Set fixed savings transfers right after income arrives and audit recurring H12 costs quarterly.',
      metrics: [
        { label: 'H2 Savings', value: `${h2}` },
        { label: 'H11 Gains', value: `${h11}` },
        { label: 'H12 Outflow', value: `${h12}` },
      ],
    },
    {
      id: 'kendra_trikona',
      title: 'Kendra Action vs Trikona Grace',
      formulaLabel: 'Avg(H1, H4, H7, H10) vs Avg(H1, H5, H9)',
      status: ktStatus,
      headline:
        kendraAvg >= 28 && trikonaAvg >= 28
          ? 'Both outer visibility (Kendra) and inner fortune (Trikona) are well endowed.'
          : ktDiff > 4
            ? 'Kendra action leads — results come through visible effort and execution.'
            : ktDiff < -4
              ? 'Trikona grace leads — counsel, learning, and fortune carry momentum.'
              : 'Balanced rhythm between personal initiative and supportive timing.',
      prediction:
        `The four Kendra pillars average ${kendraAvg.toFixed(1)} SAV bindus (H1 ${h1}, H4 ${h4}, H7 ${h7}, H10 ${h10}), while the three Trikona houses average ${trikonaAvg.toFixed(1)} (H1 ${h1}, H5 ${h5}, H9 ${h9}). ` +
        (kendraAvg > trikonaAvg + 3
          ? 'This chart tends to earn breakthroughs through concrete work, visible leadership, home/career foundations, and partnerships rather than passive luck.'
          : trikonaAvg > kendraAvg + 3
            ? 'Dharmic backing, education, mentors, and well-timed opportunities soften life’s friction and open doors even before heavy effort.'
            : 'Action and opportunity are evenly matched: disciplined execution reliably meets supportive circumstances.'),
      advice:
        kendraAvg > trikonaAvg + 3
          ? 'Invest steadily in H5/H9 practices — study, mentorship, ethics — to multiply what your Kendra effort builds.'
          : 'Pair H5/H9 insight with scheduled Kendra deadlines so promising ideas become tangible outcomes.',
      metrics: [
        { label: 'Kendra Avg', value: kendraAvg.toFixed(1) },
        { label: 'Trikona Avg', value: trikonaAvg.toFixed(1) },
        { label: 'Delta', value: `${ktDiff >= 0 ? '+' : ''}${ktDiff.toFixed(1)}` },
      ],
    },
    {
      id: 'upachaya_growth',
      title: 'Upachaya Growth Engine',
      formulaLabel: 'H3 (courage) + H6 (persistence) + H10 (karma) + H11 (gains)',
      status: upachayaStatus,
      headline:
        upachayaStatus === 'Favorable'
          ? 'Strong self-made growth curve — resilience and returns compound with age.'
          : upachayaStatus === 'Balanced'
            ? 'Steady Upachaya houses reward consistent skill-building over time.'
            : 'Lighter Upachaya base — thrive through specialization rather than brute volume.',
      prediction:
        `Your Upachaya growth houses total ${upachayaSum} SAV bindus (avg ${upachayaAvg.toFixed(1)}: H3 ${h3}, H6 ${h6}, H10 ${h10}, H11 ${h11}). ` +
        (upachayaAvg >= 30
          ? 'Mahanibandha associates strong Upachaya bindus with rising capability, competitive stamina, and improving gains as experience accumulates across decades.'
          : upachayaAvg >= 26
            ? 'Moderate Upachaya bindus reward repeatable systems, steady career positioning, and measured ambition rather than rapid gambles.'
            : 'Because Upachaya totals are lean, growth favours deep mastery, strategic alliances, and lean environments over heavy competition or over-work.'),
      advice:
        'Note: in H6, high bindus signify active competition and workload — channel them into skill mastery and service rather than avoidable conflict.',
      metrics: [
        { label: 'Total', value: `${upachayaSum}` },
        { label: 'Average', value: upachayaAvg.toFixed(1) },
        { label: 'H3 / H11', value: `${h3} / ${h11}` },
      ],
    },
    {
      id: 'peace_vs_friction',
      title: 'Domestic Peace vs Life Friction',
      formulaLabel: 'H4 (home & peace) vs Avg(H6 disputes, H8 turbulence)',
      status: peaceStatus,
      headline:
        peaceStatus === 'Favorable'
          ? 'Inner contentment and home support outweigh daily friction.'
          : peaceStatus === 'Balanced'
            ? 'Peace and demands run evenly — routines keep stress manageable.'
            : 'Friction houses carry more bindus than H4 — protect rest and boundaries.',
      prediction:
        `H4 carries ${h4} SAV bindus compared to H6 (${h6}) and H8 (${h8}) averaging ${avgFriction.toFixed(1)} (margin ${peaceMargin >= 0 ? '+' : ''}${peaceMargin.toFixed(1)}). ` +
        (peaceMargin >= 2
          ? 'A stronger H4 cushions challenging phases, providing emotional steadiness, domestic shelter, and faster recovery after setbacks.'
          : peaceMargin >= -3
            ? 'Emotional comfort stays workable when daily obligations (H6) and sudden changes (H8) are paced carefully with regular rest.'
            : 'Because H6/H8 carry heavier bindu weight than H4, work pressure or unexpected transitions can spill into domestic calm if left unchecked.'),
      advice:
        'Build a deliberate recovery sanctuary — sleep hygiene, uncluttered living space, and calm boundaries around work hours.',
      metrics: [
        { label: 'H4 Peace', value: `${h4}` },
        { label: 'H6 Grind', value: `${h6}` },
        { label: 'H8 Change', value: `${h8}` },
      ],
    },
    {
      id: 'partnership_balance',
      title: 'Self vs Partnership Equilibrium',
      formulaLabel: 'H1 (self & autonomy) vs H7 (spouse & partnerships)',
      status: partnerStatus,
      headline:
        partnerStatus === 'Favorable'
          ? 'Strong mutual capacity — both individuality and partnership thrive.'
          : partnerDiff > 6
            ? 'H7 leads H1 — partnerships, clients, or spouse strongly shape life direction.'
            : partnerDiff < -6
              ? 'H1 leads H7 — strong personal agency; relationships need conscious mutuality.'
              : 'Comparable self and partner support foster balanced give-and-take.',
      prediction:
        `Lagna (H1) holds ${h1} SAV bindus while the 7th house holds ${h7} (H7 − H1 = ${partnerDiff >= 0 ? '+' : ''}${partnerDiff}). ` +
        (Math.abs(partnerDiff) <= 5
          ? 'Near-equal bindus between self and partner houses describe balanced mutual respect and healthy negotiation when both parties communicate plainly.'
          : partnerDiff > 5
            ? 'Higher H7 bindus show significant growth coming through marriage, collaborations, advisory roles, and public-facing agreements.'
            : 'Higher H1 bindus highlight self-direction and independence; enduring partnerships flourish when you make deliberate space for the partner’s pace and priorities.'),
      advice:
        'Check Venus’s and the 7th lord’s BAV before major agreements; strong mutual expectation-setting multiplies H7 support.',
      metrics: [
        { label: 'H1 Self', value: `${h1}` },
        { label: 'H7 Partner', value: `${h7}` },
        { label: 'H7 − H1', value: `${partnerDiff >= 0 ? '+' : ''}${partnerDiff}` },
      ],
    },
    {
      id: 'dharma_vs_karma',
      title: 'Fortune (Dharma) vs Effort (Karma)',
      formulaLabel: 'H9 (fortune, mentors, ethics) vs H10 (career, authority)',
      status: dkStatus,
      headline:
        h9 >= 28 && h10 >= 28
          ? 'Rare dual strength — ethical alignment and career execution reinforce each other.'
          : dkDiff > 5
            ? 'H9 leads H10 — wisdom, mentors, and righteous timing guide career steps.'
            : dkDiff < -5
              ? 'H10 leads H9 — tangible output and professional persistence create your own fortune.'
              : 'Balanced alignment between principle and professional effort.',
      prediction:
        `H9 carries ${h9} SAV bindus while H10 carries ${h10} (H9 − H10 = ${dkDiff >= 0 ? '+' : ''}${dkDiff}). ` +
        (dkDiff > 4
          ? 'Stronger H9 bindus indicate career clarity arrives through teachers, higher study, travel, and value-driven choices rather than purely transactional climbing.'
          : dkDiff < -4
            ? 'Stronger H10 bindus indicate authority and reputation are earned visibly through steady execution, responsibility, and public accountability.'
            : 'Close H9 and H10 totals create a practical bridge between integrity and measurable professional standing.'),
      advice:
        'Schedule big career pivots during periods when the H9 or H10 lord is active in dasha and supported by ≥4 BAV in transit.',
      metrics: [
        { label: 'H9 Dharma', value: `${h9}` },
        { label: 'H10 Karma', value: `${h10}` },
        { label: 'H9 − H10', value: `${dkDiff >= 0 ? '+' : ''}${dkDiff}` },
      ],
    },
  ];
}

// ============================================================================
// 2. Graha BAV 0–8 Exact Bindu-Count Phala & Prastara Lineage (Ch. 5)
// ============================================================================

const SIGNATURE_HOUSE_BY_PLANET: Record<SevenPlanetId, { house: number; topic: string }> = {
  Sun: { house: 10, topic: 'career, authority & visibility' },
  Moon: { house: 4, topic: 'mother, home & emotional peace' },
  Mars: { house: 3, topic: 'courage, siblings & initiative' },
  Mercury: { house: 2, topic: 'speech, intellect & family wealth' },
  Jupiter: { house: 5, topic: 'children, wisdom & discernment' },
  Venus: { house: 7, topic: 'spouse, marriage & harmony' },
  Saturn: { house: 11, topic: 'long-term gains, persistence & networks' },
};

const BINDUS_TIER_LABEL = (bav: number): string => {
  if (bav >= 7) return 'Exceptional (7–8)';
  if (bav >= 5) return 'Strong (5–6)';
  if (bav === 4) return 'Balanced (4)';
  if (bav === 3) return 'Modest (3)';
  if (bav >= 1) return 'Lean (1–2)';
  return 'Zero Bindus (0)';
};

const GRAHA_BINDU_READINGS: Record<
  SevenPlanetId,
  { high: string; mid: string; low: string; zero: string }
> = {
  Sun: {
    high: 'High solar bindus classically grant vitality, respected authority, clear leadership, supportive seniors or father-figures, and strong public recognition.',
    mid: 'Balanced solar bindus sustain steady confidence, workable rapport with institutions, and earned responsibility without extreme highs or lows.',
    low: 'Lean solar bindus suggest vitality and recognition come through patient pacing, clear boundaries with authority, and careful attention to energy reserves.',
    zero: 'Zero solar bindus call for humble ego management, steady health routines, and patience when seeking recognition from institutions or seniors.',
  },
  Moon: {
    high: 'High lunar bindus nourish emotional poise, supportive domestic ties, adaptability, creative intuition, and welcoming public reception.',
    mid: 'Balanced lunar bindus give responsive emotional balance; mood and domestic comfort reflect the surrounding dasha and daily sleep/routine.',
    low: 'Lean lunar bindus indicate greater sensitivity to stress, shifts in home life, or unsettled routines; calm anchoring habits pay large dividends.',
    zero: 'Zero lunar bindus flag heightened emotional sensitivity in this sign — prioritize sleep, nourishing meals, and steady emotional support rather than hasty decisions.',
  },
  Mars: {
    high: 'High martial bindus channel into decisive courage, property/land readiness, athletic vigor, protective loyalty, and effective execution under pressure.',
    mid: 'Balanced martial bindus offer dependable drive and practical problem-solving when directed toward clear, constructive targets.',
    low: 'Lean martial bindus suggest pacing physical exertion, double-checking property or contractual terms, and avoiding reactive arguments.',
    zero: 'Zero martial bindus call for calm temper control, defensive safety margins in travel or physical work, and patience in disputes or real-estate timing.',
  },
  Mercury: {
    high: 'High mercurial bindus sharpen analytical speech, commercial acumen, teaching/writing skill, agile negotiation, and productive trade networks.',
    mid: 'Balanced mercurial bindus support reliable communication, structured study, and practical administrative execution.',
    low: 'Lean mercurial bindus encourage written verification of contracts, clear speech under pressure, and focused study rather than multitasking.',
    zero: 'Zero mercurial bindus flag potential miscommunication or rushed paperwork in this sign — verify details twice and keep commitments simple.',
  },
  Jupiter: {
    high: 'High jovian bindus signify classical grace: wise counsel, auspicious expansion, educational growth, ethical standing, and protection through difficult cycles.',
    mid: 'Balanced jovian bindus sustain dependable optimism, steady learning, and measured progress when supported by practical discipline.',
    low: 'Lean jovian bindus suggest fortune grows slowly through self-education, realistic budgeting, and choosing trustworthy mentors carefully.',
    zero: 'Zero jovian bindus call for humility, grounded financial planning, and avoiding over-optimistic promises while cultivating genuine wisdom.',
  },
  Venus: {
    high: 'High venusian bindus favor relational warmth, artistic taste, financial comfort, harmonious negotiations, and gracious living standards.',
    mid: 'Balanced venusian bindus support steady affection, balanced spending, and fair compromise across partnerships.',
    low: 'Lean venusian bindus encourage deliberate care in relationship communication, modest lifestyle choices, and realistic expectations in comfort or luxury.',
    zero: 'Zero venusian bindus indicate muted natural ease in romance or comforts here — nurture kindness, patience, and transparent values with partners.',
  },
  Saturn: {
    high: 'High saturnian bindus reward disciplined endurance, structural mastery, reliable career longevity, fair leadership over teams, and calm crisis handling.',
    mid: 'Balanced saturnian bindus provide steady work capacity where consistent daily effort produces dependable, lasting results.',
    low: 'Lean saturnian bindus ask for extra margin on deadlines, joint/fatigue care, respectful patience with delays, and lean debt management.',
    zero: 'Zero saturnian bindus signal slow, demanding terrain in this sign — keep schedules realistic, honor rest, and build patiently without shortcuts.',
  },
};

function selectBinduReading(planet: SevenPlanetId, bav: number): string {
  const bank = GRAHA_BINDU_READINGS[planet];
  if (bav === 0) return bank.zero;
  if (bav <= 2) return bank.low;
  if (bav <= 4) return bank.mid;
  return bank.high;
}

function buildGrahaBinduPhala(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaGrahaBinduPhala[] {
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const beneficSet = buildBeneficSet(calcResult);

  return SEVEN_PLANETS.map((planet) => {
    const pos = calcResult.planets.find((p) => p.id === planet);
    const natalSignIndex = pos?.signIndex ?? lagnaSignIndex;
    const natalSignName = SIGNS[natalSignIndex].english;
    const natalHouse = wholeSignHouse(natalSignIndex, lagnaSignIndex);
    const natalBav = av.bhinna[planet].signs[natalSignIndex];

    const sigMeta = SIGNATURE_HOUSE_BY_PLANET[planet];
    const sigSignIndex = (lagnaSignIndex + sigMeta.house - 1) % 12;
    const signatureSignName = SIGNS[sigSignIndex].english;
    const signatureBav = av.bhinna[planet].signs[sigSignIndex];

    const rawContributors = (av.kakshyaMap[planet]?.[natalSignIndex] ?? []) as AshtakavargaContributorId[];
    const presentSet = new Set<AshtakavargaContributorId>(rawContributors);
    const contributorsPresent = CONTRIBUTOR_ORDER.filter((c) => presentSet.has(c));
    const contributorsAbsent = CONTRIBUTOR_ORDER.filter((c) => !presentSet.has(c));
    const lagnaContributes = presentSet.has('Lagna');
    const beneficContributorsCount = contributorsPresent.filter((c) => beneficSet.has(c)).length;
    const maleficContributorsCount = contributorsPresent.length - beneficContributorsCount;

    const lineageParts: string[] = [];
    if (contributorsPresent.length > 0) {
      lineageParts.push(
        `Backed in ${natalSignName} by ${contributorsPresent.join(', ')} (${beneficContributorsCount} benefic / ${maleficContributorsCount} malefic contributor${contributorsPresent.length === 1 ? '' : 's'}).`,
      );
    } else {
      lineageParts.push(`No contributor adds a bindu to ${planet} in ${natalSignName}.`);
    }
    if (contributorsAbsent.length > 0) {
      lineageParts.push(`Withheld by ${contributorsAbsent.join(', ')}.`);
    }
    lineageParts.push(
      lagnaContributes
        ? 'Lagna contributes a bindu here — personal initiative directly activates these results.'
        : 'Lagna withholds a bindu here — results ripen more smoothly via timing, mentors, and steady persistence than solo push.',
    );

    let liveTransitSignName: string | null = null;
    let liveTransitBav: number | null = null;
    let liveTransitReading: string | null = null;
    let liveKakshyaNote: string | null = null;

    const tp = transitOverlay?.planets.find((p) => p.id === planet);
    if (tp && tp.bavBindus !== null) {
      liveTransitSignName = tp.signName;
      liveTransitBav = tp.bavBindus;
      liveTransitReading = `${planet} transits ${tp.signName} (H${tp.houseFromLagna}) with ${tp.bavBindus}/8 BAV (${BINDUS_TIER_LABEL(tp.bavBindus)}): ${selectBinduReading(planet, tp.bavBindus)}`;
      liveKakshyaNote =
        tp.kakshyaBinduPresent === true
          ? `Active ${tp.kakshyaLord} kakshya holds a natal bindu — current sub-transit can deliver concrete results.`
          : tp.kakshyaBinduPresent === false
            ? `Active ${tp.kakshyaLord} kakshya has no natal bindu — results remain quieter until the next bindu-bearing kakshya.`
            : null;
    }

    return {
      planet,
      natalSignName,
      natalHouse,
      natalBav,
      natalTierLabel: BINDUS_TIER_LABEL(natalBav),
      natalReading: selectBinduReading(planet, natalBav),
      signatureHouse: sigMeta.house,
      signatureHouseTopic: sigMeta.topic,
      signatureSignName,
      signatureBav,
      signatureReading: `In H${sigMeta.house} ${signatureSignName} (${sigMeta.topic}), ${planet} gives ${signatureBav}/8 BAV (${BINDUS_TIER_LABEL(signatureBav)}). ${selectBinduReading(planet, signatureBav)}`,
      contributorsPresent,
      contributorsAbsent,
      lagnaContributes,
      beneficContributorsCount,
      maleficContributorsCount,
      lineageSummary: lineageParts.join(' '),
      liveTransitSignName,
      liveTransitBav,
      liveTransitReading,
      liveKakshyaNote,
    };
  });
}

// ============================================================================
// 3. Sodhya Pinda Rashi & Nakshatra Timing Triggers (BPHS Ch. 71–72)
// ============================================================================

const PINDA_KEY_HOUSE_META: Record<SevenPlanetId, { house: number; label: string }> = {
  Sun: { house: 9, label: 'H9 Father, Authority & Dharma' },
  Moon: { house: 4, label: 'H4 Mother, Home & Mind' },
  Mars: { house: 3, label: 'H3 Courage, Siblings & Land' },
  Mercury: { house: 5, label: 'H5 Intellect, Speech & Learning' },
  Jupiter: { house: 5, label: 'H5 Children, Wisdom & Fortune' },
  Venus: { house: 7, label: 'H7 Marriage, Spouse & Comforts' },
  Saturn: { house: 8, label: 'H8 Resilience & Transformation' },
};

function buildPindaTriggers(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaPindaTriggerRow[] {
  const av = calcResult.phase2.ashtakavarga;
  const sodhita = av.sodhita ?? null;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  return SEVEN_PLANETS.map((planet) => {
    const meta = PINDA_KEY_HOUSE_META[planet];
    const keySignIndex = (lagnaSignIndex + meta.house - 1) % 12;
    const keySignName = SIGNS[keySignIndex].english;
    const keySignBav = av.bhinna[planet].signs[keySignIndex];
    const sodhyaPinda = sodhita ? sodhita.pindaByPlanet[planet].sodhyaPinda : null;

    if (sodhyaPinda === null) {
      return {
        planet,
        sodhyaPinda: null,
        baseRashiSignName: null,
        baseRashiHouse: null,
        baseNakshatraNumber: null,
        baseNakshatraName: null,
        trineNakshatraNames: [],
        keyHouse: meta.house,
        keyHouseLabel: meta.label,
        keySignName,
        keySignBav,
        weightedProduct: null,
        weightedRashiSignName: null,
        weightedRashiHouse: null,
        weightedNakshatraNumber: null,
        weightedNakshatraName: null,
        liveMatchingTransits: [],
        timingPrediction: `Shodhana data unavailable to compute Sodhya Pinda triggers for ${planet}.`,
      };
    }

    const baseRashiIdx = sodhyaPinda === 0 ? 0 : normalizeMod12(sodhyaPinda);
    const baseRashiSignName = SIGNS[baseRashiIdx].english;
    const baseRashiHouse = wholeSignHouse(baseRashiIdx, lagnaSignIndex);

    const baseNakIdx = sodhyaPinda === 0 ? 0 : normalizeMod27(sodhyaPinda);
    const baseNakshatraNumber = baseNakIdx + 1;
    const baseNakshatraName = NAKSHATRAS[baseNakIdx].name;
    const trineNakIndices = [baseNakIdx, (baseNakIdx + 9) % 27, (baseNakIdx + 18) % 27];
    const trineNakshatraNames = trineNakIndices.map((idx) => NAKSHATRAS[idx].name);

    const weightedProduct = sodhyaPinda * keySignBav;
    const weightedRashiIdx = weightedProduct > 0 ? normalizeMod12(weightedProduct) : null;
    const weightedRashiSignName = weightedRashiIdx !== null ? SIGNS[weightedRashiIdx].english : null;
    const weightedRashiHouse =
      weightedRashiIdx !== null ? wholeSignHouse(weightedRashiIdx, lagnaSignIndex) : null;

    const weightedNakIdx = weightedProduct > 0 ? normalizeMod27(weightedProduct) : null;
    const weightedNakshatraNumber = weightedNakIdx !== null ? weightedNakIdx + 1 : null;
    const weightedNakshatraName = weightedNakIdx !== null ? NAKSHATRAS[weightedNakIdx].name : null;

    const liveMatchingTransits: string[] = [];
    if (transitOverlay) {
      for (const tp of transitOverlay.planets) {
        const isTriggerPlanet = tp.id === 'Jupiter' || tp.id === 'Saturn' || tp.id === planet;
        if (!isTriggerPlanet) continue;
        if (tp.signIndex === baseRashiIdx) {
          liveMatchingTransits.push(`${tp.id} in Base Pinda sign (${baseRashiSignName})`);
        }
        if (weightedRashiIdx !== null && tp.signIndex === weightedRashiIdx && weightedRashiIdx !== baseRashiIdx) {
          liveMatchingTransits.push(`${tp.id} in Weighted Pinda sign (${weightedRashiSignName})`);
        }
        if (trineNakshatraNames.includes(tp.nakshatraName)) {
          liveMatchingTransits.push(`${tp.id} in Pinda trine nakshatra (${tp.nakshatraName})`);
        }
      }
    }

    const timingPrediction =
      weightedRashiSignName && weightedNakshatraName
        ? `Base Pinda (${sodhyaPinda}) points to ${baseRashiSignName} (H${baseRashiHouse}) and ${baseNakshatraName} (trines: ${trineNakshatraNames.slice(1).join(', ')}). Weighted with ${meta.label} (${keySignName}, ${keySignBav}/8 BAV → ${weightedProduct}), classic fructification windows highlight Jupiter/Saturn transits crossing ${weightedRashiSignName} (H${weightedRashiHouse}) or ${weightedNakshatraName} (#${weightedNakshatraNumber}).`
        : `Base Pinda (${sodhyaPinda}) points to ${baseRashiSignName} (H${baseRashiHouse}) and ${baseNakshatraName}. Because ${planet} holds 0/8 BAV in ${keySignName} (${meta.label}), the weighted product is 0 — read timing via Base Pinda trines and the planet's dasha instead.`;

    return {
      planet,
      sodhyaPinda,
      baseRashiSignName,
      baseRashiHouse,
      baseNakshatraNumber,
      baseNakshatraName,
      trineNakshatraNames,
      keyHouse: meta.house,
      keyHouseLabel: meta.label,
      keySignName,
      keySignBav,
      weightedProduct,
      weightedRashiSignName,
      weightedRashiHouse,
      weightedNakshatraNumber,
      weightedNakshatraName,
      liveMatchingTransits,
      timingPrediction,
    };
  });
}

// ============================================================================
// 4. Ashtakavarga-Modulated Sade Sati / Dhaiya / Ashtama Shani (Ch. 4 & 6)
// ============================================================================

function buildSadeSatiReadiness(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): {
  headline: string;
  activeLabel: string | null;
  phases: AshtakavargaSadeSatiPhaseRow[];
} {
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const moonSignIndex = calcResult.planets.find((p) => p.id === 'Moon')?.signIndex ?? lagnaSignIndex;
  const liveSaturn = transitOverlay?.planets.find((p) => p.id === 'Saturn') ?? null;

  const definitions: Array<{
    id: AshtakavargaSadeSatiPhaseRow['id'];
    label: string;
    houseFromMoon: number;
  }> = [
    { id: 'rising_12', label: 'Sade Sati — Rising (12th from Moon)', houseFromMoon: 12 },
    { id: 'peak_1', label: 'Sade Sati — Peak (1st from Moon)', houseFromMoon: 1 },
    { id: 'setting_2', label: 'Sade Sati — Setting (2nd from Moon)', houseFromMoon: 2 },
    { id: 'dhaiya_4', label: 'Ardhashtama / Dhaiya (4th from Moon)', houseFromMoon: 4 },
    { id: 'ashtama_8', label: 'Ashtama Shani (8th from Moon)', houseFromMoon: 8 },
  ];

  let activeLabel: string | null = null;

  const phases: AshtakavargaSadeSatiPhaseRow[] = definitions.map((def) => {
    const signIndex = (moonSignIndex + def.houseFromMoon - 1) % 12;
    const signName = SIGNS[signIndex].english;
    const houseFromLagna = wholeSignHouse(signIndex, lagnaSignIndex);
    const saturnBav = av.bhinna.Saturn.signs[signIndex];
    const savBindus = av.sarva.signs[signIndex];
    const isActiveNow = Boolean(liveSaturn && liveSaturn.signIndex === signIndex);
    if (isActiveNow) activeLabel = def.label;

    const readiness: AshtakavargaSadeSatiPhaseRow['readiness'] =
      saturnBav >= 4 && savBindus >= 28
        ? 'Constructive'
        : saturnBav <= 2 || savBindus < 24
          ? 'Pacing Needed'
          : 'Mixed';

    const reading =
      readiness === 'Constructive'
        ? `Strong Ashtakavarga buffer (${saturnBav}/8 Saturn BAV, ${savBindus} SAV): classically softens Saturn’s pressure and turns discipline into tangible career or structural growth.`
        : readiness === 'Mixed'
          ? `Moderate buffer (${saturnBav}/8 Saturn BAV, ${savBindus} SAV): expects steady responsibility, realistic pacing, and patience — delays resolve into durable foundations.`
          : `Lean buffer (${saturnBav}/8 Saturn BAV, ${savBindus} SAV): classically asks for lighter commitments, consistent health/sleep routines, financial reserves, and steady patience rather than big gambles.`;

    return {
      id: def.id,
      label: def.label,
      houseFromMoon: def.houseFromMoon,
      signIndex,
      signName,
      houseFromLagna,
      saturnBav,
      savBindus,
      readiness,
      isActiveNow,
      reading,
    };
  });

  const constructiveCount = phases.filter((p) => p.readiness === 'Constructive').length;
  const pacingCount = phases.filter((p) => p.readiness === 'Pacing Needed').length;

  let headline: string;
  if (activeLabel) {
    const activePhase = phases.find((p) => p.isActiveNow)!;
    headline = `Active now: ${activeLabel} in ${activePhase.signName} — ${activePhase.readiness} (${activePhase.saturnBav}/8 Saturn BAV · ${activePhase.savBindus} SAV).`;
  } else if (liveSaturn) {
    headline = `Saturn is currently in ${liveSaturn.signName} (H${liveSaturn.houseFromMoon} from Moon) — outside Sade Sati, Dhaiya, and Ashtama Shani. Across those 5 phases, ${constructiveCount} read Constructive and ${pacingCount} need extra pacing.`;
  } else {
    headline = `Readiness across your 5 key Saturn-from-Moon phases: ${constructiveCount} Constructive, ${pacingCount} Pacing Needed. Load a live transit overlay to check active status.`;
  }

  return { headline, activeLabel, phases };
}

// ============================================================================
// 5. Dik-SAV Directional Quarters (Mahanibandha Ch. 3 & 6)
// ============================================================================

function buildDirections(
  sarvaSigns: number[],
  lagnaSignIndex: number,
): {
  directions: AshtakavargaDirectionQuarter[];
  strongestDirection: 'East' | 'South' | 'West' | 'North';
  summary: string;
} {
  const total = sarvaSigns.reduce((sum, v) => sum + v, 0) || 337;
  const raw: Array<{
    direction: 'East' | 'South' | 'West' | 'North';
    element: 'Fire' | 'Earth' | 'Air' | 'Water';
    signIndices: [number, number, number];
    context: string;
  }> = [
    {
      direction: 'East',
      element: 'Fire',
      signIndices: [0, 4, 8],
      context: 'Initiative, leadership visibility, beginnings, and sunrise energy.',
    },
    {
      direction: 'South',
      element: 'Earth',
      signIndices: [1, 5, 9],
      context: 'Practical enterprise, durable assets, craftsmanship, and structured execution.',
    },
    {
      direction: 'West',
      element: 'Air',
      signIndices: [2, 6, 10],
      context: 'Trade, partnerships, networks, intellectual exchange, and collaborative reach.',
    },
    {
      direction: 'North',
      element: 'Water',
      signIndices: [3, 7, 11],
      context: 'Emotional sanctuary, research, healing, intuition, and restorative prosperity.',
    },
  ];

  const sums = raw.map((item) => ({
    ...item,
    savSum: item.signIndices.reduce((acc, idx) => acc + sarvaSigns[idx], 0),
  }));
  const ranked = [...sums].sort((a, b) => b.savSum - a.savSum);
  const rankMap = new Map(ranked.map((item, i) => [item.direction, i + 1]));

  const directions: AshtakavargaDirectionQuarter[] = sums.map((item) => {
    const rank = rankMap.get(item.direction) ?? 4;
    const sharePct = Math.round((item.savSum / total) * 1000) / 10;
    const houseNumbers = item.signIndices.map((idx) =>
      wholeSignHouse(idx, lagnaSignIndex),
    ) as [number, number, number];
    return {
      direction: item.direction,
      element: item.element,
      signs: item.signIndices.map((idx) => SIGNS[idx].english) as [string, string, string],
      savSum: item.savSum,
      sharePct,
      rank,
      houseNumbers,
      reading:
        rank === 1
          ? `Highest directional SAV (${item.savSum} bindus, ${sharePct}%). ${item.context} Traditional orientation for key workspace or career direction.`
          : rank === 4
            ? `Lightest directional SAV (${item.savSum} bindus, ${sharePct}%). ${item.context} Still workable with conscious planning.`
            : `${item.savSum} bindus (${sharePct}% of ${total}). ${item.context}`,
    };
  });

  const strongestDirection = ranked[0].direction;
  const weakestDirection = ranked[ranked.length - 1].direction;
  const summary =
    `Traditional Dik-SAV sums the three signs of each elemental direction (${total} bindus total): ` +
    `${strongestDirection} leads at ${ranked[0].savSum} bindus (${((ranked[0].savSum / total) * 100).toFixed(1)}%), while ${weakestDirection} is lightest at ${ranked[ranked.length - 1].savSum}. ` +
    'Treat this as traditional directional context for workspace orientation or relocation curiosity — never as a rigid rule.';

  return { directions, strongestDirection, summary };
}

// ============================================================================
// Public Builder
// ============================================================================

export function buildMahanibandhaReadings(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
  asOfDateIso?: string,
): AshtakavargaMahanibandhaReadings {
  const sarvaSigns = calcResult.phase2.ashtakavarga.sarva.signs;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const effectiveDateIso =
    asOfDateIso ?? transitOverlay?.transitDate ?? new Date().toISOString().slice(0, 10);

  const pairedBhavas = buildPairedBhavaReadings(sarvaSigns, lagnaSignIndex);
  const grahaBinduPhala = buildGrahaBinduPhala(calcResult, transitOverlay);
  const pindaTriggers = buildPindaTriggers(calcResult, transitOverlay);
  const sadeSati = buildSadeSatiReadiness(calcResult, transitOverlay);
  const dik = buildDirections(sarvaSigns, lagnaSignIndex);

  const samudaya = buildSamudayaAnalysis(calcResult);
  const lagnaBav = buildLagnaBavAnalysis(calcResult);
  const chhidraPoorna = buildChhidraPoornaAnalysis(calcResult, lagnaBav);
  const gunakaraBreakdown = buildGunakaraAnalysis(calcResult);
  const kakshyaYogaPinda = buildKakshyaYogaPindaAnalysis(calcResult);
  const vayavya = buildVayavyaAnalysis(calcResult);
  const prasna = buildPrasnaAnalysis(calcResult, lagnaBav);
  const houseContributors = buildHouseContributorDiagnostics(calcResult);
  const varshaphalaOverlay = buildVarshaphalaOverlay(calcResult, effectiveDateIso);
  const rareConcepts = buildRareConcepts(calcResult, transitOverlay);

  const favPairs = pairedBhavas.filter((p) => p.status === 'Favorable').length;
  const activePindaCount = pindaTriggers.filter((r) => r.liveMatchingTransits.length > 0).length;
  const headline =
    `${favPairs}/6 paired Bhava balances favourable · Strongest direction: ${dik.strongestDirection}` +
    (sadeSati.activeLabel ? ` · ${sadeSati.activeLabel}` : '') +
    (activePindaCount > 0 ? ` · ${activePindaCount} Pinda trigger(s) active now` : '') +
    '.';

  return {
    pairedBhavas,
    grahaBinduPhala,
    pindaTriggers,
    sadeSatiHeadline: sadeSati.headline,
    sadeSatiPhases: sadeSati.phases,
    activeSaturnPhaseLabel: sadeSati.activeLabel,
    directions: dik.directions,
    strongestDirection: dik.strongestDirection,
    directionalSummary: dik.summary,
    samudaya,
    lagnaBav,
    chhidraPoorna,
    gunakaraBreakdown,
    kakshyaYogaPinda,
    vayavya,
    prasna,
    houseContributors,
    varshaphalaOverlay,
    rareConcepts,
    headline,
    citation:
      'Ashtakavarga Mahanibandha (Mukunda Daivagya, Ch. 3–6: Bhava balance, exact BAV bindu phala, Prastara contributor lineage, Dik-SAV quarters & Saturn transit buffers); BPHS Ch. 66–72 (Sodhya Pinda Rashi/Nakshatra fructification).',
  };
}
