import type {
  AscendantInfo,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  TajikaAnnualReport,
  TajikaAspectRow,
  TajikaDomainForecast,
  TajikaMuddaAntardasha,
  TajikaMuddaPeriod,
  TajikaPanchadhikariRow,
  TajikaPillarSummary,
  TajikaSahamRow,
  TajikaYogaRow,
} from '../shared/types.ts';
import { SIGNS, getNakshatraInfo, getWholeSignHouse } from './parashari.ts';

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Sun', 'Rahu', 'Ketu']);

const VIM_SEQ: Array<{ lord: PlanetId; years: number }> = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

const HOUSE_THEMES: Record<number, { short: string; area: string }> = {
  1: { short: 'self & vitality', area: 'personal direction, health, and visibility' },
  2: { short: 'wealth & family', area: 'finances, speech, savings, and family matters' },
  3: { short: 'effort & communication', area: 'initiative, short travel, writing, and courage' },
  4: { short: 'home & peace', area: 'home life, property, vehicles, and emotional stability' },
  5: { short: 'intellect & creativity', area: 'learning, creative output, romance, and children' },
  6: { short: 'work & hurdles', area: 'daily workload, competition, debts, and health vigilance' },
  7: { short: 'partnerships', area: 'marriage, business alliances, contracts, and public dealings' },
  8: { short: 'transitions', area: 'sudden shifts, research, shared finances, and careful pacing' },
  9: { short: 'fortune & dharma', area: 'luck, mentors, higher studies, and long-distance travel' },
  10: { short: 'career & status', area: 'profession, authority, recognition, and public standing' },
  11: { short: 'gains & ambitions', area: 'income growth, networks, allies, and fulfilled goals' },
  12: { short: 'expenses & retreat', area: 'outflows, foreign links, rest, and letting go of old patterns' },
};

const VARSHA_FROM_NATAL_LAGNA: Record<
  number,
  { quality: 'Favorable' | 'Supportive' | 'Mixed' | 'Challenging'; label: string; note: string }
> = {
  1: {
    quality: 'Favorable',
    label: 'Same as Natal Lagna (Renewal)',
    note: 'Direct personal alignment with the natal blueprint—a year of self-assertion, health focus, and fresh starts.',
  },
  2: {
    quality: 'Supportive',
    label: '2nd from Natal Lagna (Resources)',
    note: 'Turns annual attention toward income, family obligations, and building financial security.',
  },
  3: {
    quality: 'Supportive',
    label: '3rd from Natal Lagna (Enterprise)',
    note: 'Rewards self-effort, communication, skill-building, and purposeful travel.',
  },
  4: {
    quality: 'Mixed',
    label: '4th from Natal Lagna (Home & Foundations)',
    note: 'Centers the year on domestic responsibilities, property, or emotional recalibration.',
  },
  5: {
    quality: 'Favorable',
    label: '5th from Natal Lagna (Trikona — Creativity)',
    note: 'Supports clarity of judgment, education, creative milestones, and advisory success.',
  },
  6: {
    quality: 'Challenging',
    label: '6th from Natal Lagna (Dusthana — Service & Friction)',
    note: 'Heightens competition, routine demands, or health discipline; steady effort prevails over shortcuts.',
  },
  7: {
    quality: 'Mixed',
    label: '7th from Natal Lagna (Partnerships)',
    note: 'Puts relationships, negotiations, and external collaborations at the center of the year.',
  },
  8: {
    quality: 'Challenging',
    label: '8th from Natal Lagna (Dusthana — Transformation)',
    note: 'Signals behind-the-scenes restructuring, delays, or unforeseen shifts requiring patience and reserves.',
  },
  9: {
    quality: 'Favorable',
    label: '9th from Natal Lagna (Trikona — Fortune)',
    note: 'Broadens horizons through guidance, higher study, travel, and timely institutional support.',
  },
  10: {
    quality: 'Favorable',
    label: '10th from Natal Lagna (Karma Kendra)',
    note: 'Strong career visibility, leadership responsibilities, and tangible professional milestones.',
  },
  11: {
    quality: 'Favorable',
    label: '11th from Natal Lagna (Labha — Fulfillment)',
    note: 'Favors material gains, wider networks, and realizing goals seeded in earlier years.',
  },
  12: {
    quality: 'Challenging',
    label: '12th from Natal Lagna (Dusthana — Expenditure & Closure)',
    note: 'Encourages prudent spending, foreign or solitary work, and wrapping up unfinished chapters.',
  },
};

function ordinal(h: number): string {
  if (h === 1) return '1st';
  if (h === 2) return '2nd';
  if (h === 3) return '3rd';
  return `${h}th`;
}

function titleCaseTheme(text: string): string {
  return text.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function formatDateWindow(startIso: string, endIso: string): string {
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (!y || !m || !d) return iso;
    return `${months[m - 1]} ${d}, ${y}`;
  };
  return `${fmt(startIso)} – ${fmt(endIso)}`;
}

function describePvb(pvb: number): {
  band: 'Ati-Balavan (Very Strong)' | 'Purna Bala (Strong)' | 'Madhya Bala (Moderate)' | 'Alpa Bala (Weak)';
  short: string;
  score: number;
} {
  if (pvb >= 15) return { band: 'Ati-Balavan (Very Strong)', short: 'very strong', score: 2 };
  if (pvb >= 10) return { band: 'Purna Bala (Strong)', short: 'strong', score: 1 };
  if (pvb >= 5) return { band: 'Madhya Bala (Moderate)', short: 'moderate', score: 0 };
  return { band: 'Alpa Bala (Weak)', short: 'weak', score: -1.5 };
}

function getVarshaHousesOwned(planet: PlanetId, varshaAscSignIndex: number): number[] {
  const owned: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const signIdx = (varshaAscSignIndex + h - 1) % 12;
    if (SIGNS[signIdx].lord === planet) {
      owned.push(h);
    }
  }
  return owned;
}

function getHouseClassScore(house: number): number {
  if ([1, 5, 9, 10, 11].includes(house)) return 1.5;
  if ([2, 3, 4, 7].includes(house)) return 0.5;
  return -1.5; // 6, 8, 12
}

function getPlanetEffectivePvb(
  planet: PlanetId,
  varshaPlanets: PlanetPosition[],
  pvbMap: Map<SevenPlanetId, { total: number }>,
): { directPvb: number | null; effectivePvb: number; note: string } {
  if (planet !== 'Rahu' && planet !== 'Ketu') {
    const val = pvbMap.get(planet)?.total ?? 8;
    return {
      directPvb: val,
      effectivePvb: val,
      note: `${val.toFixed(2)}/20 PVB (${describePvb(val).short})`,
    };
  }
  const pos = varshaPlanets.find((p) => p.id === planet);
  const disp = pos ? (SIGNS[pos.signIndex].lord as SevenPlanetId) : 'Saturn';
  const dispPvb = pvbMap.get(disp)?.total ?? 8;
  return {
    directPvb: null,
    effectivePvb: dispPvb,
    note: `channelling sign lord ${disp} (${dispPvb.toFixed(2)}/20 PVB)`,
  };
}

export interface RawTajikaYogaInput {
  name: string;
  type: TajikaYogaRow['type'];
  planets: PlanetId[];
  summary: string;
  verdict: TajikaYogaRow['verdict'];
  citation: string;
}

/**
 * Compute detailed Mudda Dasha + 9 Mudda Antardashas per period, enriched Tajika Yogas,
 * and a comprehensive deterministic Annual Varshaphala Narrative & 6-Domain Forecast.
 */
export function buildTajikaAnnualNarrativeAndTimeline(params: {
  varshaYear: number;
  completedYears: number;
  natalAscendantSignIndex: number;
  natalMoonLongitude: number;
  returnStartMs: number;
  nextReturnMs: number;
  isVarshaDaytime: boolean;
  varshaAscendant: AscendantInfo;
  varshaPlanets: PlanetPosition[];
  muntha: {
    signIndex: number;
    signName: string;
    sanskritSign: string;
    varshaHouse: number;
    lord: SevenPlanetId;
    quality: 'Favorable' | 'Mixed' | 'Challenging';
    note: string;
  };
  varsheshwara: {
    planet: SevenPlanetId;
    office: string;
    panchaVargiyaBala: number;
    aspectsVarshaLagna: boolean;
    rationale: string;
  };
  panchadhikari: TajikaPanchadhikariRow[];
  sahams: TajikaSahamRow[];
  aspects: TajikaAspectRow[];
  rawYogas: RawTajikaYogaInput[];
  pvbMap: Map<SevenPlanetId, { total: number }>;
  harshaBalaMap?: Map<SevenPlanetId, number>;
  tripatakiVedha?: { beneficVedha: PlanetId[]; maleficVedha: PlanetId[] };
}): {
  enrichedYogas: TajikaYogaRow[];
  muddaDasha: TajikaMuddaPeriod[];
  annualReport: TajikaAnnualReport;
} {
  const {
    varshaYear,
    natalAscendantSignIndex,
    natalMoonLongitude,
    returnStartMs,
    nextReturnMs,
    varshaAscendant,
    varshaPlanets,
    muntha,
    varsheshwara,
    panchadhikari,
    sahams,
    aspects,
    rawYogas,
    pvbMap,
    harshaBalaMap,
    tripatakiVedha,
  } = params;

  const planetMap = new Map<PlanetId, PlanetPosition>();
  for (const p of varshaPlanets) planetMap.set(p.id, p);

  const varshaLagnaLord = SIGNS[varshaAscendant.signIndex].lord as SevenPlanetId;
  const birthLagnaLord = SIGNS[natalAscendantSignIndex].lord as SevenPlanetId;
  const varshaHouseFromNatal = getWholeSignHouse(varshaAscendant.signIndex, natalAscendantSignIndex);

  // 1. Compute raw Mudda Dasha time spans first so both Yogas and Domains can reference exact dates
  const natalNak = getNakshatraInfo(natalMoonLongitude);
  const baseIdx = VIM_SEQ.findIndex((v) => v.lord === natalNak.nakshatraLord);
  const startIdx = (baseIdx + Math.max(0, params.completedYears)) % 9;
  const totalYearMs = Math.max(365 * 86_400_000, nextReturnMs - returnStartMs);
  const nowMs = Date.now();

  interface RawMuddaSpan {
    lord: PlanetId;
    startMs: number;
    endMs: number;
    startDateIso: string;
    endDateIso: string;
    durationDays: number;
    isActiveNow: boolean;
    windowLabel: string;
  }

  const rawSpans: RawMuddaSpan[] = [];
  let cursor = returnStartMs;
  for (let i = 0; i < 9; i++) {
    const entry = VIM_SEQ[(startIdx + i) % 9];
    const spanMs = (totalYearMs * entry.years) / 120;
    const endMs = i === 8 ? nextReturnMs : cursor + spanMs;
    const startDateIso = new Date(cursor).toISOString().slice(0, 10);
    const endDateIso = new Date(endMs).toISOString().slice(0, 10);
    rawSpans.push({
      lord: entry.lord,
      startMs: cursor,
      endMs,
      startDateIso,
      endDateIso,
      durationDays: Number(((endMs - cursor) / 86_400_000).toFixed(1)),
      isActiveNow: nowMs >= cursor && nowMs < endMs,
      windowLabel: formatDateWindow(startDateIso, endDateIso),
    });
    cursor = endMs;
  }

  const spanByLord = new Map<PlanetId, RawMuddaSpan>();
  for (const sp of rawSpans) spanByLord.set(sp.lord, sp);

  // 1b. Compressed Patyayini Dasha (Tajika Neelakanthi — 7 planets ordered by degree-in-sign across exact solar year)
  interface PatyayiniSpan {
    lord: SevenPlanetId;
    startMs: number;
    endMs: number;
    startDateIso: string;
    endDateIso: string;
    isActiveNow: boolean;
  }
  const sevenForPatyayini = (['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as SevenPlanetId[])
    .map((id) => ({ id, deg: planetMap.get(id)?.degreeInSign ?? 0 }))
    .sort((a, b) => a.deg - b.deg);
  const patyayiniWeights = sevenForPatyayini.map((item, idx) => ({
    lord: item.id,
    weight: Math.max(0.5, idx === 0 ? item.deg : item.deg - sevenForPatyayini[idx - 1].deg),
  }));
  const patyayiniSum = patyayiniWeights.reduce((acc, w) => acc + w.weight, 0) || 30;
  const patyayiniSpans: PatyayiniSpan[] = [];
  let patCursor = returnStartMs;
  for (let i = 0; i < patyayiniWeights.length; i += 1) {
    const w = patyayiniWeights[i];
    const endMs =
      i === patyayiniWeights.length - 1 ? nextReturnMs : patCursor + (totalYearMs * w.weight) / patyayiniSum;
    patyayiniSpans.push({
      lord: w.lord,
      startMs: patCursor,
      endMs,
      startDateIso: new Date(patCursor).toISOString().slice(0, 10),
      endDateIso: new Date(endMs).toISOString().slice(0, 10),
      isActiveNow: nowMs >= patCursor && nowMs < endMs,
    });
    patCursor = endMs;
  }
  const activePatyayiniLord = patyayiniSpans.find((ps) => ps.isActiveNow)?.lord ?? null;

  const isConstructiveYoga = (y: { type: TajikaYogaRow['type'] }) =>
    y.type === 'Ithasala' ||
    y.type === 'Kamboola' ||
    y.type === 'Nakta' ||
    y.type === 'Yamaya' ||
    y.type === 'Ikkabala' ||
    y.type === 'Tambira' ||
    y.type === 'Kuttha';

  const isObstructiveYoga = (y: { type: TajikaYogaRow['type'] }) =>
    y.type === 'Easarapha' ||
    y.type === 'Induvara' ||
    y.type === 'Manau' ||
    y.type === 'Radda' ||
    y.type === 'Durapha';

  // 2. Enrich Tajika Yogas with houses connected, plain-English meaning, and activated Mudda windows
  const enrichedYogas: TajikaYogaRow[] = rawYogas.map((y) => {
    const houseSet = new Set<number>();
    for (const pid of y.planets) {
      const pos = planetMap.get(pid);
      if (pos) houseSet.add(pos.wholeSignHouse);
      for (const h of getVarshaHousesOwned(pid, varshaAscendant.signIndex)) {
        houseSet.add(h);
      }
    }
    const housesConnected = Array.from(houseSet).sort((a, b) => a - b);
    const themes = housesConnected
      .slice(0, 3)
      .map((h) => `${ordinal(h)} (${HOUSE_THEMES[h].short})`)
      .join(', ');

    let plainMeaning = '';
    if (y.type === 'Ithasala') {
      const natureText =
        y.verdict === 'Favorable'
          ? 'This applying friendly connection builds concrete momentum toward completion during the year'
          : 'This applying hard aspect pushes matters to a head—results materialize through active effort and friction';
      plainMeaning = `${natureText}, directly linking ${themes || 'key annual houses'}.`;
    } else if (y.type === 'Easarapha') {
      plainMeaning = `Because the faster planet is separating, initial momentum around ${themes || 'these houses'} tends to taper off, face late delays, or reflect an issue already passing its peak.`;
    } else if (y.type === 'Kamboola') {
      plainMeaning = `The Moon acts as a catalyst reinforcing this Ithasala—significantly boosting timely support, emotional clarity, and fulfillment across ${themes}.`;
    } else if (y.type === 'Nakta') {
      plainMeaning = `An intermediary planet bridges two otherwise unconnected houses (${themes}), meaning breakthroughs arrive through a third party, referral, or mediation.`;
    } else if (y.type === 'Yamaya') {
      plainMeaning = `A slower senior planet gathers applying energy from two faster planets across ${themes}, showing resolution through institutional approval or experienced leadership.`;
    } else if (y.type === 'Ikkabala') {
      plainMeaning = 'All seven classical planets sit in Kendras or Panapharas—an auspicious annual configuration supporting smooth progress and strong follow-through.';
    } else if (y.type === 'Induvara') {
      plainMeaning = 'All seven classical planets fall in Apoklima houses—results come gradually through patient groundwork rather than instant breakthroughs.';
    } else if (y.type === 'Manau') {
      plainMeaning = `External friction or a malefic interruption tests the applying momentum across ${themes}, rewarding calm persistence and contingency planning.`;
    } else if (y.type === 'Radda' || y.type === 'Durapha') {
      plainMeaning = `Weakness or combustion dampens this applying link across ${themes}—re-verify timelines and avoid over-promising early.`;
    } else if (y.type === 'Tambira') {
      plainMeaning = `A sign change right ahead unlocks fresh applying support across ${themes} after an initial transitional phase.`;
    } else if (y.type === 'Kuttha') {
      plainMeaning = `Well-placed key rulers reinforce each other across ${themes}, turning planned initiatives into durable milestones.`;
    } else {
      plainMeaning = `Mixed strength in this applying formation across ${themes} means steady effort converts initial hurdles into earned progress.`;
    }

    const activatedWindows = y.planets
      .slice(0, 3)
      .map((pid) => {
        const sp = spanByLord.get(pid);
        return sp ? `${pid} Mudda (${sp.windowLabel})` : null;
      })
      .filter((s): s is string => Boolean(s));

    return {
      ...y,
      housesConnected,
      plainMeaning,
      activatedWindows,
    };
  });

  // 3. Build Detailed Mudda Dasha + Mudda Antardashas
  const muddaDasha: TajikaMuddaPeriod[] = rawSpans.map((sp) => {
    const pos = planetMap.get(sp.lord)!;
    const ownedHouses = getVarshaHousesOwned(sp.lord, varshaAscendant.signIndex);
    const pvbInfo = getPlanetEffectivePvb(sp.lord, varshaPlanets, pvbMap);

    // Roles in Varsha chart
    const roles: string[] = [];
    if (sp.lord === varsheshwara.planet) roles.push('Varsheshwara (Year Lord)');
    if (sp.lord === varshaLagnaLord) roles.push('Varsha Lagna Lord');
    if (sp.lord === muntha.lord) roles.push('Munthesha');
    if (sp.lord === birthLagnaLord) roles.push('Natal Lagna Lord');
    for (const row of panchadhikari) {
      if (row.planet === sp.lord && row.office.startsWith('Trirashi')) {
        roles.push('Trirashi Pati');
      }
    }
    if (ownedHouses.length > 0) {
      roles.push(`Rules ${ownedHouses.map((h) => `H${h}`).join(' & ')}`);
    } else {
      roles.push('Shadow Node (Chhaya Graha)');
    }

    // Active Tajika Yogas (prioritize favorable/applying yogas before separating Easarapha) & Activated Sahams
    const yogaPriority = (y: TajikaYogaRow): number => {
      if (y.type === 'Kamboola') return 0;
      if (y.type === 'Ithasala' && y.verdict === 'Favorable') return 1;
      if (y.type === 'Nakta' || y.type === 'Yamaya') return 2;
      if (y.type === 'Ithasala') return 3;
      return 4; // Easarapha
    };
    const periodYogas = enrichedYogas
      .filter((y) => y.planets.includes(sp.lord))
      .sort((a, b) => yogaPriority(a) - yogaPriority(b));
    const activeYogaLabels = periodYogas.map((y) => `${y.type}: ${y.planets.join('–')}`);
    const activatedSahams = sahams
      .filter((s) => s.lord === sp.lord || s.signIndex === pos.signIndex)
      .map((s) => `${s.name} (H${s.varshaHouse})`);

    // Deterministic scoring for period tone (PVB + Harsha Bala + Combustion/Retro + Muntha + Shodashayogas + Patyayini)
    let score = 0;
    score += describePvb(pvbInfo.effectivePvb).score;
    score += getHouseClassScore(pos.wholeSignHouse);
    if (sp.lord !== 'Rahu' && sp.lord !== 'Ketu') {
      const hb = harshaBalaMap?.get(sp.lord as SevenPlanetId) ?? 10;
      if (hb >= 15) score += 0.8;
      else if (hb <= 5) score -= 0.6;
    }
    if (pos.isCombust) score -= 0.9;
    if (pos.isRetrograde && sp.lord !== 'Rahu' && sp.lord !== 'Ketu') score -= 0.3;
    if (sp.lord === varsheshwara.planet) score += 1.5;
    if (sp.lord === varshaLagnaLord) score += 1;
    if (sp.lord === activePatyayiniLord) score += 0.5;
    if (ownedHouses.some((h) => [1, 5, 9, 10, 11].includes(h))) score += 0.75;
    if (ownedHouses.length > 0 && ownedHouses.every((h) => [6, 8, 12].includes(h))) score -= 1.25;
    if (pos.signIndex === muntha.signIndex) {
      score += muntha.quality === 'Favorable' ? 1 : -0.75;
    }
    const favorableYogas = periodYogas.filter((y) => isConstructiveYoga(y) && y.verdict === 'Favorable').length;
    const challengingYogas = periodYogas.filter((y) => isObstructiveYoga(y) || y.verdict === 'Challenging').length;
    score += favorableYogas * 0.9 - challengingYogas * 0.75;

    let tone: TajikaMuddaPeriod['tone'];
    if (score >= 2.2) tone = 'Favorable';
    else if (score >= 0.6) tone = 'Productive';
    else if (score >= -0.8) tone = 'Mixed';
    else tone = 'Caution';

    const placedTheme = HOUSE_THEMES[pos.wholeSignHouse];
    const placedThemeTitle = titleCaseTheme(placedTheme.short);
    const ownedThemesText =
      ownedHouses.length > 0
        ? ownedHouses.map((h) => `${ordinal(h)} house (${HOUSE_THEMES[h].short})`).join(' and ')
        : `its host sign ${pos.signName} (${ordinal(pos.wholeSignHouse)} house)`;

    // Headline
    let headline = '';
    if (sp.lord === varsheshwara.planet) {
      headline = `Year Lord Peak — Focus on ${placedThemeTitle}`;
    } else if (tone === 'Favorable') {
      headline = `Supportive Window for ${placedThemeTitle}`;
    } else if (tone === 'Productive') {
      headline = `Action & Progress in ${placedThemeTitle}`;
    } else if (tone === 'Mixed') {
      headline = `Balanced Adjustments Across ${placedThemeTitle}`;
    } else {
      headline = `Careful Pacing Needed Around ${placedThemeTitle}`;
    }

    // Rich deterministic narrative
    const sentences: string[] = [];
    sentences.push(
      `${sp.lord} governs this ${sp.durationDays}-day Mudda Dasha from the ${ordinal(pos.wholeSignHouse)} house in ${pos.signName} (${pvbInfo.note}), highlighting ${placedTheme.area}.`,
    );

    if (sp.lord === varsheshwara.planet) {
      sentences.push(
        `Because ${sp.lord} is also the Varsheshwara (Lord of the Year), this window carries outsized weight and often delivers the year's signature outcomes.`,
      );
    } else if (ownedHouses.length > 0) {
      sentences.push(
        `As ruler of the ${ownedThemesText} in the Solar Return chart, ${sp.lord} channels those themes directly into ${ordinal(pos.wholeSignHouse)}-house developments.`,
      );
    } else {
      sentences.push(
        `As a nodal period, ${sp.lord} acts through its sign dispositor (${SIGNS[pos.signIndex].lord}) and brings unconventional turns or heightened focus to the ${ordinal(pos.wholeSignHouse)} house.`,
      );
    }

    if (periodYogas.length > 0) {
      const leadYoga = periodYogas.find((y) => y.type !== 'Easarapha') ?? periodYogas[0];
      sentences.push(
        `Tajika Yoga activation: ${leadYoga.name} (${leadYoga.verdict}) — ${leadYoga.plainMeaning}`,
      );
    }

    if (activatedSahams.length > 0) {
      sentences.push(
        `Activated Saham${activatedSahams.length > 1 ? 's' : ''}: ${activatedSahams.slice(0, 3).join(', ')}.`,
      );
    }

    // Practical guidance
    let practicalGuidance = '';
    if (tone === 'Favorable') {
      practicalGuidance = `Lean into initiatives involving ${placedTheme.short}; pitch proposals, formalize agreements, or advance long-term plans while momentum favors you.`;
    } else if (tone === 'Productive') {
      practicalGuidance = `Consistent, structured execution works well here—focus effort on ${placedTheme.short} and follow through on open commitments.`;
    } else if (tone === 'Mixed') {
      practicalGuidance = `Weigh opportunities carefully rather than rushing; double-check details related to ${placedTheme.short} and stay flexible when timelines shift.`;
    } else {
      practicalGuidance = `Favor consolidation, risk control, and patience over bold speculation; protect energy, audit obligations, and handle ${placedTheme.short} methodically.`;
    }

    // 9 Mudda Antardashas (sub-periods inside this Mudda Mahadasha)
    const mahaIdx = VIM_SEQ.findIndex((v) => v.lord === sp.lord);
    const mahaSpanMs = sp.endMs - sp.startMs;
    let subCursor = sp.startMs;
    const antardashas: TajikaMuddaAntardasha[] = [];

    for (let j = 0; j < 9; j++) {
      const subEntry = VIM_SEQ[(mahaIdx + j) % 9];
      const subSpanMs = (mahaSpanMs * subEntry.years) / 120;
      const subEndMs = j === 8 ? sp.endMs : subCursor + subSpanMs;
      const subPos = planetMap.get(subEntry.lord)!;
      const sharedYoga = enrichedYogas.find(
        (y) => y.planets.includes(sp.lord) && y.planets.includes(subEntry.lord) && sp.lord !== subEntry.lord,
      );

      let focusNote = '';
      if (subEntry.lord === sp.lord) {
        focusNote = `Opening phase setting the core ${ordinal(pos.wholeSignHouse)}-house (${placedTheme.short}) tone.`;
      } else if (sharedYoga) {
        focusNote = `Triggers ${sharedYoga.type} (${sharedYoga.verdict}) between ${sp.lord} & ${subEntry.lord} — key inflection dates for ${HOUSE_THEMES[subPos.wholeSignHouse].short}.`;
      } else if (subEntry.lord === varsheshwara.planet) {
        focusNote = `Year Lord sub-period from H${subPos.wholeSignHouse} — lifts annual themes around ${HOUSE_THEMES[subPos.wholeSignHouse].short}.`;
      } else {
        focusNote = `Sub-focus on H${subPos.wholeSignHouse} (${HOUSE_THEMES[subPos.wholeSignHouse].short}) via ${subEntry.lord} in ${subPos.signName}.`;
      }

      antardashas.push({
        lord: subEntry.lord,
        startDateIso: new Date(subCursor).toISOString().slice(0, 10),
        endDateIso: new Date(subEndMs).toISOString().slice(0, 10),
        durationDays: Number(((subEndMs - subCursor) / 86_400_000).toFixed(1)),
        isActiveNow: nowMs >= subCursor && nowMs < subEndMs,
        focusNote,
      });
      subCursor = subEndMs;
    }

    const citations = ['Tajika Neelakanthi — Mudda Dasha Adhyaya'];
    if (periodYogas.length > 0) citations.push('Tajika Neelakanthi — Shodashayoga Adhyaya');
    if (activatedSahams.length > 0) citations.push('Tajika Neelakanthi — Sahama Adhyaya');

    return {
      lord: sp.lord,
      startDateIso: sp.startDateIso,
      endDateIso: sp.endDateIso,
      durationDays: sp.durationDays,
      isActiveNow: sp.isActiveNow,
      varshaHouse: pos.wholeSignHouse,
      varshaSignName: pos.signName,
      panchaVargiyaBala: pvbInfo.directPvb,
      roles,
      tone,
      headline,
      narrative: sentences.join(' '),
      practicalGuidance,
      activeYogas: activeYogaLabels,
      activatedSahams,
      antardashas,
      citations,
    };
  });

  // 4. Evaluate the 4 Classical Pillars of the Year
  const lagnaRel = VARSHA_FROM_NATAL_LAGNA[varshaHouseFromNatal];
  const varshaLagnaLordPos = planetMap.get(varshaLagnaLord)!;
  const varshaLagnaLordPvb = pvbMap.get(varshaLagnaLord)!.total;
  const lagnaLordPvbInfo = describePvb(varshaLagnaLordPvb);

  const varsheshwaraPos = planetMap.get(varsheshwara.planet)!;
  const varsheshwaraPvbInfo = describePvb(varsheshwara.panchaVargiyaBala);
  const varsheshwaraYogas = enrichedYogas.filter((y) => y.planets.includes(varsheshwara.planet));

  const muntheshPos = planetMap.get(muntha.lord)!;
  const muntheshPvb = pvbMap.get(muntha.lord)!.total;
  const muntheshPvbInfo = describePvb(muntheshPvb);
  const munthaOccupants = varshaPlanets.filter((p) => p.signIndex === muntha.signIndex);

  const applyingYogas = enrichedYogas.filter((y) => isConstructiveYoga(y));
  const favorableApplying = applyingYogas.filter((y) => y.verdict === 'Favorable');
  const separatingYogas = enrichedYogas.filter((y) => isObstructiveYoga(y));

  // Pillar verdicts
  const lagnaPillarVerdict: TajikaPillarSummary['verdict'] =
    lagnaRel.quality === 'Favorable' && varshaLagnaLordPvb >= 8
      ? 'Favorable'
      : lagnaRel.quality === 'Challenging' && varshaLagnaLordPvb < 10
        ? 'Challenging'
        : varshaLagnaLordPvb >= 10
          ? 'Supportive'
          : 'Mixed';

  const varsheshwaraHouseScore = getHouseClassScore(varsheshwaraPos.wholeSignHouse);
  const varsheshwaraPillarVerdict: TajikaPillarSummary['verdict'] =
    varsheshwara.panchaVargiyaBala >= 12 && varsheshwaraHouseScore >= 0.5
      ? 'Favorable'
      : varsheshwara.panchaVargiyaBala >= 8 && varsheshwaraHouseScore >= 0
        ? 'Supportive'
        : varsheshwara.panchaVargiyaBala < 6 || varsheshwaraHouseScore < 0
          ? 'Challenging'
          : 'Mixed';

  const munthaHasBenefic = munthaOccupants.some((p) => NATURAL_BENEFICS.has(p.id));
  const munthaHasMalefic = munthaOccupants.some((p) => NATURAL_MALEFICS.has(p.id));
  const munthaPillarVerdict: TajikaPillarSummary['verdict'] =
    muntha.quality === 'Favorable' && muntheshPvb >= 8 && !munthaHasMalefic
      ? 'Favorable'
      : muntha.quality === 'Favorable'
        ? 'Supportive'
        : muntheshPvb >= 12 && getHouseClassScore(muntheshPos.wholeSignHouse) > 0
          ? 'Mixed'
          : 'Challenging';

  const yogaPillarVerdict: TajikaPillarSummary['verdict'] =
    favorableApplying.length >= 2 && favorableApplying.length > separatingYogas.length
      ? 'Favorable'
      : applyingYogas.length >= separatingYogas.length && applyingYogas.length > 0
        ? 'Supportive'
        : separatingYogas.length > applyingYogas.length
          ? 'Challenging'
          : 'Mixed';

  const pillars: TajikaPillarSummary[] = [
    {
      id: 'lagna',
      title: 'Varsha Lagna & Natal Relation',
      verdict: lagnaPillarVerdict,
      summary: `${varshaAscendant.signName} rises as the ${ordinal(varshaHouseFromNatal)} house from Natal Lagna (${lagnaRel.label}). Varsha Lagna lord ${varshaLagnaLord} sits in H${varshaLagnaLordPos.wholeSignHouse} (${varshaLagnaLordPos.signName}) with ${varshaLagnaLordPvb.toFixed(2)}/20 PVB (${lagnaLordPvbInfo.short}). ${lagnaRel.note}`,
      citation: 'Tajika Neelakanthi — Bhava Phala Adhyaya',
    },
    {
      id: 'varsheshwara',
      title: 'Varsheshwara (Year Lord)',
      verdict: varsheshwaraPillarVerdict,
      summary: `${varsheshwara.planet} leads the year with ${varsheshwara.panchaVargiyaBala.toFixed(2)}/20 PVB (${varsheshwaraPvbInfo.band}) from H${varsheshwaraPos.wholeSignHouse} (${HOUSE_THEMES[varsheshwaraPos.wholeSignHouse].short})${varsheshwara.aspectsVarshaLagna ? ' while aspecting Varsha Lagna' : ''}.${varsheshwaraYogas.length > 0 ? ` Directly involved in ${varsheshwaraYogas.length} Tajika Yoga(s), including ${varsheshwaraYogas[0].name}.` : ' Acts independently without tight orb-bound Tajika yogas.'}`,
      citation: 'Tajika Neelakanthi — Varsheshwara Nirnaya',
    },
    {
      id: 'muntha',
      title: 'Muntha & Munthesh',
      verdict: munthaPillarVerdict,
      summary: `Muntha progresses into ${muntha.signName} (Varsha H${muntha.varshaHouse} — ${muntha.quality}). ${muntha.note} Its lord ${muntha.lord} is in H${muntheshPos.wholeSignHouse} (${muntheshPvb.toFixed(2)}/20 PVB, ${muntheshPvbInfo.short})${munthaOccupants.length > 0 ? `, and Muntha is occupied by ${munthaOccupants.map((p) => p.id).join(', ')}` : ', with no planets directly occupying Muntha'}.`,
      citation: 'Tajika Neelakanthi — Muntha Phala Adhyaya',
    },
    {
      id: 'yogas',
      title: 'Tajika Yogas & Momentum',
      verdict: yogaPillarVerdict,
      summary: `${applyingYogas.length} applying yoga(s) (Ithasala/Kamboola/Nakta/Yamaya) vs. ${separatingYogas.length} separating Easarapha yoga(s) within classical Deeptamsha orbs. ${
        favorableApplying.length > 0
          ? `Lead supportive formation: ${favorableApplying[0].name}.`
          : applyingYogas.length > 0
            ? `Primary active formation: ${applyingYogas[0].name} (requires focused effort).`
            : separatingYogas.length > 0
              ? `Separating yogas emphasize completing prior projects rather than forcing rushed launches.`
              : `Few tight orb aspects mean results flow primarily through house placements and Mudda Dasha timings.`
      }`,
      citation: 'Tajika Neelakanthi — Shodashayoga Adhyaya',
    },
  ];

  // 5. Supporting vs. Challenging Factors (Side by Side)
  const supportingFactors: string[] = [];
  const challengingFactors: string[] = [];

  if (varsheshwara.panchaVargiyaBala >= 10) {
    supportingFactors.push(
      `Strong Varsheshwara: ${varsheshwara.planet} holds ${varsheshwara.panchaVargiyaBala.toFixed(2)}/20 PVB (${varsheshwaraPvbInfo.band}) in H${varsheshwaraPos.wholeSignHouse}.`,
    );
  } else {
    challengingFactors.push(
      `Modest Varsheshwara strength: ${varsheshwara.planet} holds ${varsheshwara.panchaVargiyaBala.toFixed(2)}/20 PVB, asking for steady follow-through rather than passive reliance.`,
    );
  }

  if (varsheshwara.aspectsVarshaLagna) {
    supportingFactors.push(`Varsheshwara ${varsheshwara.planet} directly aspects Varsha Lagna, anchoring the year's direction.`);
  } else {
    challengingFactors.push(`No Panchadhikari aspects Varsha Lagna directly—results require deliberate personal initiative.`);
  }

  if (muntha.quality === 'Favorable') {
    supportingFactors.push(`Muntha occupies auspicious Varsha H${muntha.varshaHouse} (${muntha.signName}): ${muntha.note}`);
  } else {
    challengingFactors.push(`Muntha sits in challenging Varsha H${muntha.varshaHouse} (${muntha.signName}): ${muntha.note}`);
  }

  if (munthaHasBenefic) {
    supportingFactors.push(
      `Natural benefic influence in Muntha (${munthaOccupants.filter((p) => NATURAL_BENEFICS.has(p.id)).map((p) => p.id).join(', ')}) cushions hurdles and aids smooth progress.`,
    );
  }
  if (munthaHasMalefic) {
    challengingFactors.push(
      `Natural malefic presence in Muntha (${munthaOccupants.filter((p) => NATURAL_MALEFICS.has(p.id)).map((p) => p.id).join(', ')}) increases intensity or friction around H${muntha.varshaHouse} matters.`,
    );
  }

  if (lagnaRel.quality === 'Favorable' || lagnaRel.quality === 'Supportive') {
    supportingFactors.push(`Varsha Lagna falls in the ${ordinal(varshaHouseFromNatal)} from Natal Lagna (${lagnaRel.label}).`);
  } else if (lagnaRel.quality === 'Challenging') {
    challengingFactors.push(`Varsha Lagna falls in the ${ordinal(varshaHouseFromNatal)} from Natal Lagna (${lagnaRel.label}).`);
  }

  if (favorableApplying.length > 0) {
    supportingFactors.push(
      `${favorableApplying.length} favorable applying Tajika Yoga(s) (e.g., ${favorableApplying[0].name}) actively build momentum toward fruition.`,
    );
  }
  if (separatingYogas.length > 0) {
    challengingFactors.push(
      `${separatingYogas.length} separating Easarapha Yoga(s) (e.g., ${separatingYogas[0].name}) warn against chasing opportunities that have already passed peak timing.`,
    );
  }
  if (supportingFactors.length === 0) {
    supportingFactors.push(`Varsha Lagna lord ${varshaLagnaLord} in H${varshaLagnaLordPos.wholeSignHouse} provides a clear thematic focus for steady work.`);
  }
  if (challengingFactors.length === 0) {
    challengingFactors.push(`No severe structural warnings dominate this chart; stay attentive during Caution-rated Mudda sub-windows.`);
  }

  // Overall Score & Verdict (incorporates 4 Pillars + Varsheshwara Harsha Bala/Combustion + Tripataki Vedha)
  const pillarNumeric: Record<TajikaPillarSummary['verdict'], number> = {
    Favorable: 22,
    Supportive: 16,
    Mixed: 10,
    Challenging: 4,
  };
  const varsheshwaraHarsha = harshaBalaMap?.get(varsheshwara.planet) ?? 10;
  const harshaBonus = varsheshwaraHarsha >= 15 ? 4 : varsheshwaraHarsha <= 5 ? -4 : 0;
  const combustPenalty = varsheshwaraPos.isCombust ? -5 : 0;
  const tripatakiDelta =
    ((tripatakiVedha?.beneficVedha.length ?? 0) - (tripatakiVedha?.maleficVedha.length ?? 0)) * 2;
  const rawScore =
    12 +
    pillars.reduce((acc, p) => acc + pillarNumeric[p.verdict], 0) +
    harshaBonus +
    combustPenalty +
    tripatakiDelta;
  const overallScore = Math.max(20, Math.min(96, Math.round(rawScore)));

  let overallVerdict: TajikaAnnualReport['overallVerdict'];
  const hasStrongConflict =
    pillars.some((p) => p.verdict === 'Favorable') && pillars.some((p) => p.verdict === 'Challenging');

  if (overallScore >= 76 && !hasStrongConflict) overallVerdict = 'Favorable';
  else if (overallScore >= 62 && !hasStrongConflict) overallVerdict = 'Moderately Favorable';
  else if (overallScore >= 44 || hasStrongConflict) overallVerdict = 'Mixed';
  else overallVerdict = 'Challenging';

  const bestPeriods = muddaDasha
    .filter((m) => m.tone === 'Favorable' || m.tone === 'Productive')
    .sort((a, b) => {
      const rank = (t: TajikaMuddaPeriod['tone']) => (t === 'Favorable' ? 2 : t === 'Productive' ? 1 : 0);
      return rank(b.tone) - rank(a.tone) || (b.panchaVargiyaBala ?? 0) - (a.panchaVargiyaBala ?? 0);
    })
    .slice(0, 3);

  const sensitivePeriods = muddaDasha
    .filter((m) => m.tone === 'Caution' || m.tone === 'Mixed')
    .sort((a, b) => {
      const rank = (t: TajikaMuddaPeriod['tone']) => (t === 'Caution' ? 2 : 1);
      return rank(b.tone) - rank(a.tone) || (a.panchaVargiyaBala ?? 10) - (b.panchaVargiyaBala ?? 10);
    })
    .slice(0, 3);

  const keyWindows = {
    bestWindows: bestPeriods.map((m) => {
      const topApplying = m.activeYogas.find((label) => !label.startsWith('Easarapha'));
      return {
        lord: m.lord,
        dates: formatDateWindow(m.startDateIso, m.endDateIso),
        reason: `${m.roles[0]} in H${m.varshaHouse} (${m.tone}${topApplying ? ` · ${topApplying}` : ''})`,
      };
    }),
    sensitiveWindows: sensitivePeriods.map((m) => {
      const topSep = m.activeYogas.find((label) => label.startsWith('Easarapha'));
      return {
        lord: m.lord,
        dates: formatDateWindow(m.startDateIso, m.endDateIso),
        reason: `H${m.varshaHouse} (${HOUSE_THEMES[m.varshaHouse].short}) · ${m.tone} pacing advised${topSep ? ` · ${topSep}` : ''}`,
      };
    }),
  };

  // Executive Summary (2-3 clear human-readable paragraphs)
  const munthaHeadlinePhrase =
    muntha.quality === 'Favorable'
      ? `anchored by ${varsheshwara.planet} and auspicious H${muntha.varshaHouse} Muntha`
      : `led by strong ${varsheshwara.planet}, navigating H${muntha.varshaHouse} Muntha adjustments with resilience`;

  const headline =
    overallVerdict === 'Favorable'
      ? `A constructive, opportunity-rich ${varshaYear}–${varshaYear + 1} solar year ${munthaHeadlinePhrase}.`
      : overallVerdict === 'Moderately Favorable'
        ? `A steady, productive ${varshaYear}–${varshaYear + 1} solar year where ${varsheshwara.planet} rewards consistent initiative.`
        : overallVerdict === 'Mixed'
          ? `A year of clear contrasts in ${varshaYear}–${varshaYear + 1}—real openings led by ${varsheshwara.planet} balanced against H${muntha.varshaHouse} adjustments.`
          : `A restructuring and discipline-focused ${varshaYear}–${varshaYear + 1} solar year calling for patience and careful timing.`;

  const execPara1 = `Your ${varshaYear}–${varshaYear + 1} Varshaphala rises in ${varshaAscendant.signName} (${ordinal(varshaHouseFromNatal)} from Natal Lagna) with ${varsheshwara.planet} serving as Varsheshwara (Lord of the Year) at ${varsheshwara.panchaVargiyaBala.toFixed(2)}/20 Pancha-Vargiya Bala from the ${ordinal(varsheshwaraPos.wholeSignHouse)} house. Because ${varsheshwara.planet} governs the overall climate of the solar year, themes of ${HOUSE_THEMES[varsheshwaraPos.wholeSignHouse].area} act as your primary lever for progress.`;

  const execPara2 = `Simultaneously, Muntha (your progressed annual focal point) travels through ${muntha.signName} in the ${ordinal(muntha.varshaHouse)} Varsha house (${muntha.quality}), ruled by ${muntha.lord} in H${muntheshPos.wholeSignHouse} (${muntheshPvbInfo.short}). ${
    applyingYogas.length > 0
      ? `In the Tajika aspect chart, ${applyingYogas.length} applying yoga(s) (${applyingYogas.slice(0, 2).map((y) => y.name).join('; ')}) generate tangible forward pull${separatingYogas.length > 0 ? `, while ${separatingYogas.length} separating Easarapha formation(s) indicate areas better closed out than forced` : ''}.`
      : `With ${separatingYogas.length} separating Easarapha formation(s) and no tight applying yogas, the year unfolds steadily through house placements and Mudda Dasha timing rather than sudden external jolts.`
  }`;

  const execPara3 =
    bestPeriods.length > 0
      ? `Timing-wise, your strongest windows arrive during ${bestPeriods
          .slice(0, 2)
          .map((m) => `${m.lord} Mudda (${formatDateWindow(m.startDateIso, m.endDateIso)})`)
          .join(' and ')}${
          sensitivePeriods.length > 0
            ? `, whereas ${sensitivePeriods
                .slice(0, 2)
                .map((m) => `${m.lord} Mudda (${formatDateWindow(m.startDateIso, m.endDateIso)})`)
                .join(' and ')} benefit from conservative pacing and attention to detail.`
            : '.'
        }`
      : `Pace major decisions according to the Mudda Dasha timeline below, aligning key launches with your strongest planetary windows.`;

  // 6. Life-Domain Annual Forecasts (6 Core Areas)
  const buildDomain = (cfg: {
    id: TajikaDomainForecast['id'];
    title: string;
    primaryHouses: number[];
    sahamNames: string[];
    naturalSignificators: SevenPlanetId[];
    munthaBoostHouses: number[];
    munthaCautionHouses: number[];
    citations: string[];
  }): TajikaDomainForecast => {
    const supportingSignals: string[] = [];
    const watchOutSignals: string[] = [];
    let dScore = 0;

    const relevantPlanets = new Set<PlanetId>();

    // Active compressed dashas (Mudda Mahadasha, Mudda Antardasha, Patyayini Dasha)
    const activeMudda = muddaDasha.find((m) => m.isActiveNow) ?? null;
    const activeSub = activeMudda?.antardashas.find((a) => a.isActiveNow) ?? null;

    // Evaluate primary house lords & occupants (PVB + Harsha Bala + Combustion + Retrograde + Applying Tajika Aspects)
    for (const h of cfg.primaryHouses) {
      const signIdx = (varshaAscendant.signIndex + h - 1) % 12;
      const lord = SIGNS[signIdx].lord as SevenPlanetId;
      relevantPlanets.add(lord);
      const lordPos = planetMap.get(lord)!;
      const lordPvb = pvbMap.get(lord)!.total;
      const lordHarsha = harshaBalaMap?.get(lord) ?? 10;
      const lordPvbDesc = describePvb(lordPvb);

      if (lordPvb >= 10 && getHouseClassScore(lordPos.wholeSignHouse) >= 0.5) {
        dScore += 1.5;
        supportingSignals.push(
          `H${h} lord ${lord} is ${lordPvbDesc.short} (${lordPvb.toFixed(1)} PVB, ${lordHarsha}/20 Harsha) and well-placed in H${lordPos.wholeSignHouse}.`,
        );
      } else if (lordPvb < 6 || [6, 8, 12].includes(lordPos.wholeSignHouse)) {
        dScore -= 1.2;
        watchOutSignals.push(
          `H${h} lord ${lord} sits in H${lordPos.wholeSignHouse} (${lordPvb.toFixed(1)} PVB), bringing delays or extra effort.`,
        );
      } else {
        dScore += 0.3;
        supportingSignals.push(
          `H${h} lord ${lord} occupies H${lordPos.wholeSignHouse} (${lordPvb.toFixed(1)} PVB), supporting steady effort.`,
        );
      }

      if (lordHarsha >= 15) {
        dScore += 0.5;
      } else if (lordHarsha <= 5) {
        dScore -= 0.4;
      }

      if (lordPos.isCombust) {
        dScore -= 0.8;
        watchOutSignals.push(`H${h} lord ${lord} is combust, temporarily muting smooth external visibility.`);
      } else if (lordPos.isRetrograde) {
        dScore -= 0.2;
        watchOutSignals.push(`Retrograde H${h} lord ${lord} favors revisiting or refining existing plans over rushed starts.`);
      }

      // Applying Tajika aspects onto the primary house lord
      const lordAspects = aspects.filter(
        (a) => (a.planetA === lord || a.planetB === lord) && a.state === 'Applying (Ithasala)',
      );
      const friendlyAspect = lordAspects.find((a) => {
        const other = a.planetA === lord ? a.planetB : a.planetA;
        return a.nature === 'Friendly' && (NATURAL_BENEFICS.has(other) || other === varsheshwara.planet || other === varshaLagnaLord);
      });
      if (friendlyAspect) {
        const other = friendlyAspect.planetA === lord ? friendlyAspect.planetB : friendlyAspect.planetA;
        relevantPlanets.add(other);
        dScore += 0.6;
        supportingSignals.push(`Applying friendly ${friendlyAspect.aspectKind.toLowerCase()} from ${other} energizes H${h} lord ${lord}.`);
      }
      const inimicalAspect = lordAspects.find((a) => {
        const other = a.planetA === lord ? a.planetB : a.planetA;
        return a.nature === 'Inimical' && NATURAL_MALEFICS.has(other);
      });
      if (inimicalAspect) {
        const other = inimicalAspect.planetA === lord ? inimicalAspect.planetB : inimicalAspect.planetA;
        dScore -= 0.5;
        watchOutSignals.push(`Applying inimical ${inimicalAspect.aspectKind.toLowerCase()} from ${other} tests H${h} lord ${lord}.`);
      }

      const occupants = varshaPlanets.filter((p) => p.wholeSignHouse === h);
      for (const occ of occupants) {
        relevantPlanets.add(occ.id);
        if (NATURAL_BENEFICS.has(occ.id)) {
          dScore += 0.9;
          supportingSignals.push(`Benefic ${occ.id} occupies H${h} (${occ.signName}).`);
        } else if (NATURAL_MALEFICS.has(occ.id) && !(h === 6 && (occ.id === 'Mars' || occ.id === 'Saturn'))) {
          dScore -= 0.7;
          watchOutSignals.push(`${occ.id} in H${h} adds pressure or demands discipline.`);
        }
      }
    }

    // Evaluate relevant Sahams + classical Saham-lord Ithasala with Varsha Lagna Lord / Varsheshwara
    const matchedSahams = sahams.filter((s) => cfg.sahamNames.includes(s.name));
    for (const s of matchedSahams) {
      relevantPlanets.add(s.lord);
      const sLordPvb = pvbMap.get(s.lord as SevenPlanetId)?.total ?? 8;
      const hasSahamIthasala = aspects.some(
        (a) =>
          a.state === 'Applying (Ithasala)' &&
          ((a.planetA === s.lord && (a.planetB === varshaLagnaLord || a.planetB === varsheshwara.planet)) ||
            (a.planetB === s.lord && (a.planetA === varshaLagnaLord || a.planetA === varsheshwara.planet))),
      );

      if (s.name === 'Roga Saham') {
        if ([1, 6, 8, 12].includes(s.varshaHouse) || hasSahamIthasala) {
          dScore -= 0.7;
          watchOutSignals.push(
            `Roga Saham in H${s.varshaHouse} (${s.signName})${hasSahamIthasala ? ' with an applying Lagna/Year-lord link' : ''} calls for steady sleep, diet, and recovery habits.`,
          );
        } else {
          dScore += 0.4;
          supportingSignals.push(`Roga Saham stays contained in H${s.varshaHouse} (${s.signName}), supporting steady vitality.`);
        }
        continue;
      }

      if ([1, 2, 5, 9, 10, 11].includes(s.varshaHouse) && sLordPvb >= 8) {
        dScore += hasSahamIthasala ? 1.3 : 0.9;
        supportingSignals.push(
          `${s.name} falls in H${s.varshaHouse} (${s.signName}), lord ${s.lord} (${sLordPvb.toFixed(1)} PVB)${hasSahamIthasala ? ' with applying Year/Lagna-lord Ithasala' : ''}.`,
        );
      } else if ([6, 8, 12].includes(s.varshaHouse)) {
        dScore -= 0.8;
        watchOutSignals.push(`${s.name} lands in dusthana H${s.varshaHouse} (${s.signName}), signaling friction or restraint.`);
      } else if (hasSahamIthasala) {
        dScore += 0.6;
        supportingSignals.push(`${s.name} lord ${s.lord} forms an applying Ithasala with the Year/Lagna lord, activating results.`);
      }
    }

    // Muntha interaction modulated by benefic/malefic occupancy
    if (cfg.munthaBoostHouses.includes(muntha.varshaHouse)) {
      const munthaDelta = munthaHasBenefic ? 1.5 : munthaHasMalefic ? 0.7 : 1.2;
      dScore += munthaDelta;
      supportingSignals.push(
        `Muntha in Varsha H${muntha.varshaHouse} directly energizes this domain${munthaHasBenefic ? ' with benefic support' : munthaHasMalefic ? ' (requiring steady pacing due to malefic occupancy)' : ''}.`,
      );
    } else if (cfg.munthaCautionHouses.includes(muntha.varshaHouse)) {
      const munthaPenalty = munthaHasMalefic ? 1.5 : munthaHasBenefic ? 0.8 : 1.2;
      dScore -= munthaPenalty;
      watchOutSignals.push(
        `Muntha in Varsha H${muntha.varshaHouse} calls for extra prudence${munthaHasMalefic ? ' under malefic pressure' : munthaHasBenefic ? ' (softened by benefic occupancy)' : ''}.`,
      );
    }

    // Tripataki Vedha modulation for bodily vitality & emotional/domestic peace
    if ((cfg.id === 'health' || cfg.id === 'home') && tripatakiVedha) {
      if (tripatakiVedha.beneficVedha.length > tripatakiVedha.maleficVedha.length) {
        dScore += 0.6;
        supportingSignals.push(
          `Tripataki Chakra shows protective benefic Vedha (${tripatakiVedha.beneficVedha.join(', ')}) on the progressed annual Moon.`,
        );
      } else if (tripatakiVedha.maleficVedha.length > tripatakiVedha.beneficVedha.length) {
        dScore -= 0.6;
        watchOutSignals.push(
          `Tripataki Chakra flags malefic Vedha (${tripatakiVedha.maleficVedha.join(', ')})—avoid overexertion and stress.`,
        );
      }
    }

    // Natural significators PVB & Harsha Bala
    for (const sig of cfg.naturalSignificators) {
      relevantPlanets.add(sig);
      const sigPvb = pvbMap.get(sig)!.total;
      const sigHarsha = harshaBalaMap?.get(sig) ?? 10;
      if (sigPvb >= 13 || (sigPvb >= 10 && sigHarsha >= 15)) {
        dScore += 0.7;
      } else if (sigPvb < 5.5 || (sigPvb < 8 && sigHarsha <= 5)) {
        dScore -= 0.7;
        watchOutSignals.push(`Natural significator ${sig} has modest annual strength (${sigPvb.toFixed(1)} PVB, ${sigHarsha}/20 Harsha).`);
      }
    }

    // Full Shodashayogas connecting domain houses
    const domainYogas = enrichedYogas.filter((y) =>
      y.housesConnected.some((h) => cfg.primaryHouses.includes(h)),
    );
    const domainConstructive = domainYogas.filter((y) => isConstructiveYoga(y));
    const domainObstructive = domainYogas.filter((y) => isObstructiveYoga(y));

    if (domainConstructive.length > 0) {
      const leadYoga = domainConstructive[0];
      dScore += leadYoga.verdict === 'Favorable' ? 1.1 : 0.45;
      supportingSignals.push(`Active ${leadYoga.name} (${leadYoga.type}) connects these houses for tangible progress.`);
    }
    if (domainObstructive.length > 0) {
      const leadObst = domainObstructive[0];
      dScore -= 0.85;
      watchOutSignals.push(`${leadObst.name} (${leadObst.type}) cautions against late, weak, or rushed expectations.`);
    }

    // Compressed annual dashas resonance (active Mudda Mahadasha, Mudda Antardasha & Patyayini Dasha)
    if (activeMudda && (relevantPlanets.has(activeMudda.lord) || cfg.primaryHouses.includes(activeMudda.varshaHouse))) {
      if (activeMudda.tone === 'Favorable' || activeMudda.tone === 'Productive') {
        dScore += 0.5;
      } else if (activeMudda.tone === 'Caution') {
        dScore -= 0.5;
      }
    }
    if (activeSub && relevantPlanets.has(activeSub.lord)) {
      const subPvb = getPlanetEffectivePvb(activeSub.lord, varshaPlanets, pvbMap).effectivePvb;
      dScore += subPvb >= 10 ? 0.3 : subPvb < 6.5 ? -0.3 : 0;
    }
    if (activePatyayiniLord && relevantPlanets.has(activePatyayiniLord)) {
      const patPvb = pvbMap.get(activePatyayiniLord)?.total ?? 9;
      dScore += patPvb >= 10 ? 0.4 : patPvb < 6.5 ? -0.4 : 0;
    }

    let rating: TajikaDomainForecast['rating'];
    const conflicted = supportingSignals.length >= 2 && watchOutSignals.length >= 2;
    if (dScore >= 2.6 && !conflicted) rating = 'Strong';
    else if (dScore >= 0.9) rating = 'Supportive';
    else if (dScore >= -1.0 || conflicted) rating = 'Mixed';
    else rating = 'Caution';

    // Extract Peak & Caution Compressed Annual Dasha Windows (Mudda Mahadasha + Antardasha + Patyayini)
    const relevantPeriods = muddaDasha.filter(
      (m) =>
        relevantPlanets.has(m.lord) ||
        cfg.primaryHouses.includes(m.varshaHouse) ||
        m.lord === varsheshwara.planet,
    );

    const peakWindows = relevantPeriods
      .filter((m) => m.tone === 'Favorable' || m.tone === 'Productive')
      .slice(0, 2)
      .map((m) => `${m.lord} Mudda: ${formatDateWindow(m.startDateIso, m.endDateIso)}`);

    // Supplement with compressed Mudda Antardasha or Patyayini Dasha windows if fewer than 2 Mahadashas match
    if (peakWindows.length < 2) {
      for (const m of muddaDasha) {
        if (peakWindows.length >= 2) break;
        if (m.tone === 'Caution') continue;
        const subMatch = m.antardashas.find((sub) => relevantPlanets.has(sub.lord) && sub.lord !== m.lord);
        if (subMatch) {
          peakWindows.push(`${m.lord}/${subMatch.lord}: ${formatDateWindow(subMatch.startDateIso, subMatch.endDateIso)}`);
        }
      }
    }
    if (peakWindows.length < 2) {
      const strongPat = patyayiniSpans.find(
        (ps) => relevantPlanets.has(ps.lord) && (pvbMap.get(ps.lord)?.total ?? 0) >= 9.5,
      );
      if (strongPat) {
        peakWindows.push(`${strongPat.lord} Patyayini: ${formatDateWindow(strongPat.startDateIso, strongPat.endDateIso)}`);
      }
    }

    const cautionWindows = relevantPeriods
      .filter((m) => m.tone === 'Caution' || (m.tone === 'Mixed' && [6, 8, 12].includes(m.varshaHouse)))
      .slice(0, 2)
      .map((m) => `${m.lord} Mudda: ${formatDateWindow(m.startDateIso, m.endDateIso)}`);

    const leadSupport = supportingSignals[0] ?? 'Balanced annual baseline without extreme spikes.';
    const leadWatch = watchOutSignals[0] ?? 'No severe dusthana or obstructive-yoga block stands out.';

    const headline =
      rating === 'Strong'
        ? `High-momentum year with clear tailwinds.`
        : rating === 'Supportive'
          ? `Constructive progress through steady effort.`
          : rating === 'Mixed'
            ? `Dual currents—selective gains alongside practical hurdles.`
            : `Measured pacing and defensive planning advised.`;

    const detailedReading = `${leadSupport} ${
      watchOutSignals.length > 0 ? `At the same time, note that ${leadWatch.charAt(0).toLowerCase()}${leadWatch.slice(1)}` : leadWatch
    } ${
      peakWindows.length > 0
        ? `Best traction builds during ${peakWindows.join(' and ')}.`
        : 'Coordinate major moves with your top annual Mudda Dasha windows.'
    }`;

    return {
      id: cfg.id,
      title: cfg.title,
      rating,
      headline,
      detailedReading,
      supportingSignals: supportingSignals.slice(0, 3),
      watchOutSignals: watchOutSignals.slice(0, 3),
      peakWindows,
      cautionWindows,
      citations: cfg.citations,
    };
  };

  const domainForecasts: TajikaDomainForecast[] = [
    buildDomain({
      id: 'career',
      title: 'Career, Status & Authority',
      primaryHouses: [10],
      sahamNames: ['Karma Saham', 'Rajya Saham', 'Yashas Saham'],
      naturalSignificators: ['Sun', 'Saturn'],
      munthaBoostHouses: [10, 11, 1, 9],
      munthaCautionHouses: [8, 12],
      citations: ['Tajika Neelakanthi — Bhava Phala (H10)', 'Tajika Neelakanthi — Karma & Rajya Saham'],
    }),
    buildDomain({
      id: 'wealth',
      title: 'Wealth, Gains & Resources',
      primaryHouses: [2, 11],
      sahamNames: ['Artha Saham', 'Punya Saham'],
      naturalSignificators: ['Jupiter', 'Venus'],
      munthaBoostHouses: [2, 11, 9, 5],
      munthaCautionHouses: [12, 8],
      citations: ['Tajika Neelakanthi — Bhava Phala (H2/H11)', 'Tajika Neelakanthi — Artha & Punya Saham'],
    }),
    buildDomain({
      id: 'relationships',
      title: 'Relationships & Partnerships',
      primaryHouses: [7],
      sahamNames: ['Vivaha Saham', 'Mitra Saham'],
      naturalSignificators: ['Venus', 'Jupiter'],
      munthaBoostHouses: [1, 5, 11],
      munthaCautionHouses: [7, 6, 8],
      citations: ['Tajika Neelakanthi — Bhava Phala (H7)', 'Tajika Neelakanthi — Vivaha & Mitra Saham'],
    }),
    buildDomain({
      id: 'health',
      title: 'Health, Vitality & Resilience',
      primaryHouses: [1, 6],
      sahamNames: ['Roga Saham', 'Punya Saham'],
      naturalSignificators: ['Sun', 'Moon'],
      munthaBoostHouses: [1, 3, 9, 11],
      munthaCautionHouses: [6, 8, 12],
      citations: ['Tajika Neelakanthi — Muntha & Tripataki', 'Tajika Neelakanthi — Roga Saham'],
    }),
    buildDomain({
      id: 'learning',
      title: 'Learning, Travel & Dharma',
      primaryHouses: [5, 9],
      sahamNames: ['Vidya Saham', 'Paradesha Saham', 'Mahatmya Saham'],
      naturalSignificators: ['Mercury', 'Jupiter'],
      munthaBoostHouses: [5, 9, 3],
      munthaCautionHouses: [8, 12],
      citations: ['Tajika Neelakanthi — Bhava Phala (H5/H9)', 'Tajika Neelakanthi — Vidya & Paradesha Saham'],
    }),
    buildDomain({
      id: 'home',
      title: 'Home, Property & Inner Peace',
      primaryHouses: [4],
      sahamNames: ['Punya Saham', 'Mitra Saham'],
      naturalSignificators: ['Moon', 'Venus'],
      munthaBoostHouses: [1, 2, 11],
      munthaCautionHouses: [4, 12],
      citations: ['Tajika Neelakanthi — Bhava Phala (H4)', 'Varsha Tantra — Sukha Bhava'],
    }),
  ];

  const annualReport: TajikaAnnualReport = {
    overallVerdict,
    overallScore,
    headline,
    executiveSummary: [execPara1, execPara2, execPara3],
    pillars,
    supportingFactors,
    challengingFactors,
    keyWindows,
    domainForecasts,
    methodologyNote:
      'All interpretations, verdicts, and date windows are synthesized deterministically from Swiss Ephemeris sidereal longitudes using classical Tajika Neelakanthi and Varsha Tantra rules: Varsheshwara PVB & Harsha Bala, Muntha progression & occupancy, Tripataki Vedha, Deeptamsha-orb Shodashayogas, Day/Night Sahams with Saham-lord Ithasalas, and compressed Mudda (Mahadasha/Antardasha) and Patyayini Dashas spanning exact Solar Return to next Solar Return.',
  };

  return {
    enrichedYogas,
    muddaDasha,
    annualReport,
  };
}
