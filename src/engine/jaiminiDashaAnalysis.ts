import type {
  CalculationResult,
  DashaJaiminiCharaAnalysis,
  JaiminiArgalaEntry,
  JaiminiArgalaSummaryTarget,
  JaiminiArudhaLiveInsight,
  JaiminiKarakamsaHouseTheme,
  JaiminiKarakamsaReadout,
  JaiminiRajaYogaActivation,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';
import { SIGNS, getWholeSignHouse } from './parashari.ts';
import {
  computeArgalaForSign,
  getJaiminiRashiAspectTargets,
  resolveJaiminiSignLord,
} from './jaimini.ts';

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

const KARAKA_MEANINGS: Record<string, string> = {
  AK: 'Soul direction, core identity, and overarching life purpose',
  AmK: 'Career rise, authority, counsel, and professional advancement',
  BK: 'Mentors, siblings, courage, and righteous guidance',
  MK: 'Home, mother, real estate, education, and emotional stability',
  PiK: 'Father, lineage, institutional authority, and legacy',
  PK: 'Intelligence, children, creative authority, and strategic following',
  GK: 'Competition, obstacles to resolve, service, and health vigilance',
  DK: 'Spouse, marriage, client partnerships, and public agreements',
};

const KARAKAMSHA_PLANET_SHORT_THEMES: Record<PlanetId, string> = {
  Sun: 'leadership & public authority',
  Moon: 'public service & caregiving',
  Mars: 'engineering & decisive action',
  Mercury: 'analytics, writing & commerce',
  Jupiter: 'advisory, teaching & law',
  Venus: 'arts, diplomacy & luxury',
  Saturn: 'long-horizon craft & discipline',
  Rahu: 'foreign tech & unconventional strategy',
  Ketu: 'precision craft & spiritual inquiry',
};

export function formatDegreeShort(deg: number): string {
  const safe = Number.isFinite(deg) ? Math.max(0, deg % 30) : 0;
  let d = Math.floor(safe);
  let m = Math.round((safe - d) * 60);
  if (m === 60) {
    d += 1;
    m = 0;
  }
  return `${d}°${String(m).padStart(2, '0')}'`;
}

/**
 * Standard Parashari Graha Drishti + Conjunction check strictly for K.N. Rao Double Transit:
 * - Jupiter: Conjunction (1st), 5th, 7th, 9th
 * - Saturn: Conjunction (1st), 3rd, 7th, 10th
 * Never mixes Jaimini Rashi Drishti into Double Transit.
 */
export function getParashariDoubleTransitLink(
  planet: 'Jupiter' | 'Saturn',
  transitSignIdx: number,
  targetSignIdx: number,
): string | null {
  const dist = ((targetSignIdx - transitSignIdx + 12) % 12) + 1;
  const transitSignName = SIGNS[transitSignIdx].english;
  const targetSignName = SIGNS[targetSignIdx].english;

  if (dist === 1) {
    return `Conjoins ${targetSignName}`;
  }
  if (planet === 'Jupiter' && (dist === 5 || dist === 7 || dist === 9)) {
    return `${dist}th aspect from ${transitSignName}`;
  }
  if (planet === 'Saturn' && (dist === 3 || dist === 7 || dist === 10)) {
    const ord = dist === 3 ? '3rd' : `${dist}th`;
    return `${ord} aspect from ${transitSignName}`;
  }
  return null;
}

function getDoubleTransitPracticalTrigger(targetKind: string, targetSignName: string): string {
  switch (targetKind) {
    case 'md':
      return `Amplifies your primary Mahadasha theme (${targetSignName})—expect defining turning points and durable forward commitments.`;
    case 'ad':
      return `Triggers active Antardasha execution (${targetSignName})—pending plans shift into concrete, visible results.`;
    case 'h10':
      return `Activates career milestones—strong window for promotion, role elevation, new authority, or public recognition.`;
    case 'h7':
      return `Activates partnership milestones—favorable timing for marriage commitments, key alliances, or major client contracts.`;
    case 'h5':
      return `Triggers creative and intellectual breakthroughs—supports children's milestones, advisory recognition, or bold new projects.`;
    case 'h9':
      return `Opens fortunate expansion—supports long-distance travel, mentorship, higher study, or timely institutional backing.`;
    default:
      return `Both Jupiter and Saturn reinforce ${targetSignName}, raising the probability of concrete real-world events.`;
  }
}

function summarizeArgalaTarget(
  targetLabel: string,
  signIndex: number,
  entries: JaiminiArgalaEntry[],
): JaiminiArgalaSummaryTarget {
  const signName = SIGNS[signIndex].english;
  // Primary Argala pairs per Jaimini Sutras: 2nd vs 12th, 4th vs 10th, 11th vs 3rd
  const primary = entries.filter((e) =>
    e.argalaHouseOffset === 2 || e.argalaHouseOffset === 4 || e.argalaHouseOffset === 11,
  );

  const activeSupport = primary.filter(
    (e) => e.status === 'Unobstructed' || e.status === 'Net Active',
  );
  const unobstructed = primary.filter((e) => e.status === 'Unobstructed');
  const obstructed = primary.filter((e) => e.status === 'Obstructed');
  const balanced = primary.filter((e) => e.status === 'Balanced / Neutralized');

  let netVerdict: JaiminiArgalaSummaryTarget['netVerdict'];
  if (activeSupport.length === 0 && obstructed.length === 0 && balanced.length === 0) {
    netVerdict = 'Quiet';
  } else if (unobstructed.length >= 2 && obstructed.length === 0) {
    netVerdict = 'Unobstructed Support';
  } else if (activeSupport.length > obstructed.length) {
    netVerdict = 'Net Supportive';
  } else if (obstructed.length > activeSupport.length) {
    netVerdict = 'Obstructed';
  } else {
    netVerdict = 'Balanced';
  }

  const supportLabels = activeSupport.map(
    (e) => `${e.argalaHouseOffset === 2 ? '2nd' : e.argalaHouseOffset === 4 ? '4th' : '11th'} (${e.argalaPlanets.join(', ')})`,
  );
  const obstructedLabels = obstructed.map(
    (e) =>
      `${e.obstructionHouseOffset}th (${e.obstructionPlanets.join(', ')}) over ${e.argalaHouseOffset === 2 ? '2nd' : e.argalaHouseOffset === 4 ? '4th' : '11th'}`,
  );

  let summaryLine: string;
  if (netVerdict === 'Unobstructed Support') {
    summaryLine = `Clear backing from ${supportLabels.join(' & ')} with no primary obstruction—momentum builds smoothly.`;
  } else if (netVerdict === 'Net Supportive') {
    summaryLine =
      obstructedLabels.length > 0
        ? `Support from ${supportLabels.join(' & ')} outweighs pushback from ${obstructedLabels.join('; ')}.`
        : `Active support from ${supportLabels.join(' & ')} sustains steady progress.`;
  } else if (netVerdict === 'Obstructed') {
    summaryLine = `Virodha Argala (${obstructedLabels.join('; ')}) creates friction—results require patience and second-pass follow-through.`;
  } else if (netVerdict === 'Balanced') {
    summaryLine =
      supportLabels.length > 0 || obstructedLabels.length > 0
        ? `Support and obstruction offset each other—progress stays steady when effort is deliberate.`
        : `Balanced primary houses (${balanced.map((b) => `${b.argalaHouseOffset}th/${b.obstructionHouseOffset}th`).join(', ')})—neutral pacing with no strong tailwind or headwind.`;
  } else {
    summaryLine = `Primary Argala houses (2nd/4th/11th) are unoccupied—results depend chiefly on Rashi Drishti and transit triggers.`;
  }

  return {
    targetLabel,
    signName,
    netVerdict,
    supportCount: activeSupport.length,
    obstructedCount: obstructed.length,
    summaryLine,
    entries,
  };
}

function buildKarakamsaReadout(
  natalChart: CalculationResult,
  mdSignIdx: number,
  adSignIdx: number | null,
): JaiminiKarakamsaReadout {
  const jaimini = natalChart.phase3.jaimini;
  const ak = jaimini.charaKarakas[0];
  const klIdx = jaimini.karakamsha.karakamshaSignIndex;
  const klSignName = jaimini.karakamsha.karakamshaSignName;

  const planetsInD9Sign = (sIdx: number): PlanetId[] =>
    natalChart.planets.filter((p) => p.navamshaSignIndex === sIdx).map((p) => p.id);

  const specs: Array<{
    houseOffset: 1 | 5 | 10 | 12;
    label: string;
    emptyTheme: (lord: PlanetId) => string;
    occupiedTheme: (planets: PlanetId[]) => string;
  }> = [
    {
      houseOffset: 1,
      label: '1st · Swamsha',
      emptyTheme: (lord) => `Core direction guided by ${lord} (${KARAKAMSHA_PLANET_SHORT_THEMES[lord]}).`,
      occupiedTheme: (ps) =>
        `Core orientation shaped by ${ps.map((p) => `${p} (${KARAKAMSHA_PLANET_SHORT_THEMES[p]})`).join('; ')}.`,
    },
    {
      houseOffset: 5,
      label: '5th · Intellect',
      emptyTheme: (lord) => `Creative judgment and mantra strength channeled through ${lord}.`,
      occupiedTheme: (ps) =>
        `Sharp intellect & creative skill driven by ${ps.join(', ')} (${KARAKAMSHA_PLANET_SHORT_THEMES[ps[0]]}).`,
    },
    {
      houseOffset: 10,
      label: '10th · Vocation',
      emptyTheme: (lord) => `Career expression flows through ${lord}'s discipline (${KARAKAMSHA_PLANET_SHORT_THEMES[lord]}).`,
      occupiedTheme: (ps) =>
        `Direct vocational strength from ${ps.join(', ')}—favors ${KARAKAMSHA_PLANET_SHORT_THEMES[ps[0]]}.`,
    },
    {
      houseOffset: 12,
      label: '12th · Release',
      emptyTheme: (lord) => `Inner renewal and spiritual compass guided by ${lord}.`,
      occupiedTheme: (ps) =>
        `Ishta / spiritual release anchored by ${ps.join(', ')}—supports detached clarity and retreats.`,
    },
  ];

  const houseThemes: JaiminiKarakamsaHouseTheme[] = specs.map((spec) => {
    const sIdx = (klIdx + spec.houseOffset - 1) % 12;
    const sName = SIGNS[sIdx].english;
    const lord = SIGNS[sIdx].lord;
    const d9Occ = planetsInD9Sign(sIdx);
    return {
      houseOffset: spec.houseOffset,
      label: spec.label,
      signName: sName,
      planetsD9: d9Occ,
      signLord: lord,
      theme: d9Occ.length > 0 ? spec.occupiedTheme(d9Occ) : spec.emptyTheme(lord),
    };
  });

  // Check if active MD or AD sign links Karakamsa via occupation, trines (5/9), 10th, or Rashi Drishti
  const rashiAspectsOnKl = getJaiminiRashiAspectTargets(klIdx);
  const checkSignLink = (sIdx: number | null, label: string): string | null => {
    if (sIdx === null) return null;
    const rel = getWholeSignHouse(sIdx, klIdx);
    if (rel === 1) return `${label} (${SIGNS[sIdx].english}) occupies Karakamsa`;
    if (rel === 5 || rel === 9) return `${label} (${SIGNS[sIdx].english}) trines Karakamsa (${rel}th)`;
    if (rel === 10) return `${label} (${SIGNS[sIdx].english}) activates 10th from Karakamsa`;
    if (rashiAspectsOnKl.includes(sIdx)) return `${label} (${SIGNS[sIdx].english}) casts Rashi Drishti on Karakamsa`;
    return null;
  };

  const links = [
    checkSignLink(mdSignIdx, 'MD'),
    adSignIdx !== null && adSignIdx !== mdSignIdx ? checkSignLink(adSignIdx, 'AD') : null,
  ].filter((x): x is string => Boolean(x));

  return {
    atmakaraka: ak.planet,
    atmakarakaDegreeShort: formatDegreeShort(ak.effectiveDegree),
    karakamsaSignName: klSignName,
    karakamsaHouseInD1: jaimini.karakamsha.karakamshaHouseInD1,
    activatedByDasha: links.length > 0,
    activationNote:
      links.length > 0
        ? links.join(' · ')
        : `Background D-9 compass (H${jaimini.karakamsha.karakamshaHouseInD1} in D-1); steady alignment with ${ak.planet}'s soul agenda.`,
    houseThemes,
  };
}

function buildArudhaLiveInsights(params: {
  natalChart: CalculationResult;
  transitPlanets: Array<{ id: PlanetId; signIndex: number; signName: string }>;
  mdSignIdx: number;
  adSignIdx: number | null;
}): JaiminiArudhaLiveInsight[] {
  const { natalChart, transitPlanets, mdSignIdx, adSignIdx } = params;
  const arudhas = natalChart.phase3.jaimini.arudhaPadas;
  const al = arudhas.find((a) => a.code === 'AL');
  const ul = arudhas.find((a) => a.code === 'UL');
  if (!al || !ul) return [];

  const evalHouse = (
    code: JaiminiArudhaLiveInsight['code'],
    domain: string,
    signIdx: number,
  ): JaiminiArudhaLiveInsight => {
    const signName = SIGNS[signIdx].english;
    const natalPlanets = natalChart.planets.filter((p) => p.signIndex === signIdx).map((p) => p.id);
    const liveTransits = transitPlanets
      .filter((t) => t.signIndex === signIdx && ['Jupiter', 'Saturn', 'Rahu', 'Ketu', 'Mars', 'Venus'].includes(t.id))
      .map((t) => t.id);
    const dashaHit = mdSignIdx === signIdx || adSignIdx === signIdx;

    const beneficsHere = [...natalPlanets, ...liveTransits].filter((p) => NATURAL_BENEFICS.has(p));
    const maleficsHere = [...natalPlanets, ...liveTransits].filter((p) => NATURAL_MALEFICS.has(p));

    if (code === '11th from AL') {
      // In Jaimini, ANY planet in 11th from AL delivers gains (benefics smoothly, malefics through hustle/unconventional channels)
      const hasAny = natalPlanets.length > 0 || liveTransits.length > 0 || dashaHit;
      const tone: JaiminiArudhaLiveInsight['tone'] =
        beneficsHere.length > 0 || (hasAny && liveTransits.includes('Jupiter'))
          ? 'supportive'
          : hasAny
            ? 'neutral'
            : 'neutral';
      const impact =
        beneficsHere.length > 0
          ? `Smooth income and network gains via ${Array.from(new Set(beneficsHere)).join(', ')} in ${signName}${dashaHit ? ' (Dasha-activated now)' : ''}.`
          : maleficsHere.length > 0
            ? `Gains arrive through assertive hustle or restructuring (${Array.from(new Set(maleficsHere)).join(', ')} in ${signName})${dashaHit ? '—active this period' : ''}.`
            : `No heavy occupants in ${signName}; income follows steady effort led by ${SIGNS[signIdx].lord}.`;
      return { code, domain, signName, natalPlanets, liveTransits, tone, impact };
    }

    if (code === '12th from AL') {
      // Benefics in 12th from AL steer spending toward good investments/assets; malefics warn of leaks/unplanned outflows
      const tone: JaiminiArudhaLiveInsight['tone'] =
        maleficsHere.length > beneficsHere.length
          ? 'watchful'
          : beneficsHere.length > 0
            ? 'supportive'
            : 'neutral';
      const impact =
        maleficsHere.length > beneficsHere.length
          ? `Watch unplanned expenses, taxes, or sudden outflows (${Array.from(new Set(maleficsHere)).join(', ')} in ${signName}); cap discretionary spending.`
          : beneficsHere.length > 0
            ? `Outflows channel constructively into assets, travel, or purposeful investments (${Array.from(new Set(beneficsHere)).join(', ')} in ${signName}).`
            : `Measured expenses in ${signName}; routine financial discipline keeps outflows balanced.`;
      return { code, domain, signName, natalPlanets, liveTransits, tone, impact };
    }

    // 2nd from UL — Sustenance & longevity of marriage/partnerships
    const tone: JaiminiArudhaLiveInsight['tone'] =
      beneficsHere.length > 0 && maleficsHere.length === 0
        ? 'supportive'
        : maleficsHere.length > beneficsHere.length
          ? 'watchful'
          : 'neutral';
    const impact =
      beneficsHere.length > 0 && maleficsHere.length === 0
        ? `Warmth and durability in marriage/partnerships (${Array.from(new Set(beneficsHere)).join(', ')} supporting ${signName}).`
        : maleficsHere.length > beneficsHere.length
          ? `Guard against sharp speech or impatience in close commitments (${Array.from(new Set(maleficsHere)).join(', ')} in ${signName}); prioritize calm dialogue.`
          : beneficsHere.length > 0
            ? `Mixed dynamics in ${signName}—mutual respect holds stability when practical boundaries stay clear.`
            : `Stable partnership baseline in ${signName}, paced by ${SIGNS[signIdx].lord}${dashaHit ? ' and highlighted by active Dasha' : ''}.`;
    return { code, domain, signName, natalPlanets, liveTransits, tone, impact };
  };

  return [
    evalHouse('11th from AL', 'Gains & Cash Flow', (al.padaSignIndex + 10) % 12),
    evalHouse('12th from AL', 'Expenses & Outflows', (al.padaSignIndex + 11) % 12),
    evalHouse('2nd from UL', 'Marriage & Partnership Stability', (ul.padaSignIndex + 1) % 12),
  ];
}

export function buildJaiminiDashaAnalysis(params: {
  natalChart: CalculationResult;
  natalById: Map<PlanetId, PlanetPosition>;
  isRashiDasha: boolean;
  mdPlanet: PlanetId;
  adPlanet: PlanetId | null;
  mdNatalSignIdx: number;
  adNatalSignIdx: number | null;
  pdNatalSignIdx: number | null;
  sdNatalSignIdx: number | null;
  mdSignLord: PlanetId;
  adSignLord: PlanetId | null;
  jupTransit: { signIndex: number; signName: string } | undefined;
  satTransit: { signIndex: number; signName: string } | undefined;
  transitPlanets: Array<{ id: PlanetId; signIndex: number; signName: string }>;
  transitDate: string;
}): DashaJaiminiCharaAnalysis {
  const {
    natalChart,
    natalById,
    isRashiDasha,
    mdPlanet,
    adPlanet,
    mdNatalSignIdx,
    adNatalSignIdx,
    pdNatalSignIdx,
    sdNatalSignIdx,
    mdSignLord,
    adSignLord,
    jupTransit,
    satTransit,
    transitPlanets,
    transitDate,
  } = params;

  const mdSignName = SIGNS[mdNatalSignIdx].english;
  const adSignName = adNatalSignIdx !== null ? SIGNS[adNatalSignIdx].english : null;
  const pdSignName = pdNatalSignIdx !== null ? SIGNS[pdNatalSignIdx].english : null;
  const sdSignName = sdNatalSignIdx !== null ? SIGNS[sdNatalSignIdx].english : null;

  // Canonical Scorpio (Mars/Ketu) & Aquarius (Saturn/Rahu) co-lord resolution
  const resolvedMdLord = resolveJaiminiSignLord(mdNatalSignIdx, natalChart.planets);
  const resolvedAdLord =
    adNatalSignIdx !== null ? resolveJaiminiSignLord(adNatalSignIdx, natalChart.planets) : null;
  const effectiveMdSignLord: PlanetId =
    mdNatalSignIdx === 7 || mdNatalSignIdx === 10 ? resolvedMdLord.lord : mdSignLord;
  const effectiveAdSignLord: PlanetId | null =
    adNatalSignIdx === null
      ? adSignLord
      : adNatalSignIdx === 7 || adNatalSignIdx === 10
        ? resolvedAdLord?.lord ?? adSignLord
        : adSignLord;
  const mdSignLordReason = resolvedMdLord.reason;
  const adSignLordReason = resolvedAdLord?.reason ?? null;

  // 1. Jaimini Rashi Drishti onto MD sign (and AD sign if present)
  const aspectingSignsForMd = getJaiminiRashiAspectTargets(mdNatalSignIdx);
  const aspectingSignsForAd =
    adNatalSignIdx !== null ? getJaiminiRashiAspectTargets(adNatalSignIdx) : [];

  const rashiDrishtiPlanets = natalChart.planets
    .filter((p) => aspectingSignsForMd.includes(p.signIndex))
    .map((p) => p.id);

  // 2. Activated Chara Karakas (with degree tags & strict Rashi Drishti tagging)
  const karakaByCode = new Map(
    natalChart.phase3.jaimini.charaKarakas.map((ck) => [ck.code, ck]),
  );
  const activeKarakas: DashaJaiminiCharaAnalysis['activeKarakas'] = [];

  for (const ck of natalChart.phase3.jaimini.charaKarakas) {
    const pPos = natalById.get(ck.planet);
    if (!pPos) continue;
    const relations: string[] = [];
    if (pPos.signIndex === mdNatalSignIdx) {
      relations.push(`Occupies MD (${mdSignName})`);
    } else if (aspectingSignsForMd.includes(pPos.signIndex)) {
      relations.push(`Rashi Drishti → MD (${mdSignName})`);
    }

    if (adNatalSignIdx !== null && adNatalSignIdx !== mdNatalSignIdx && adSignName) {
      if (pPos.signIndex === adNatalSignIdx) {
        relations.push(`Occupies AD (${adSignName})`);
      } else if (aspectingSignsForAd.includes(pPos.signIndex)) {
        relations.push(`Rashi Drishti → AD (${adSignName})`);
      }
    }

    if (relations.length > 0) {
      activeKarakas.push({
        code: ck.code,
        title: ck.title,
        planet: ck.planet,
        signName: ck.signName,
        degreeShort: formatDegreeShort(ck.effectiveDegree),
        relation: relations.join(' · '),
        meaning: KARAKA_MEANINGS[ck.code] ?? 'Jaimini Karaka signification',
      });
    }
  }

  // 3. Classical Jaimini Raja Yogas: AK+AmK, AK+PK, AmK+DK (Conjunction or Rashi Drishti)
  const activeKarakaCodes = new Set(activeKarakas.map((k) => k.code));
  const rajaYogas: JaiminiRajaYogaActivation[] = [];
  const rajayogaNotes: string[] = [];

  const yogaSpecs: Array<{
    pair: JaiminiRajaYogaActivation['pair'];
    c1: 'AK' | 'AmK';
    c2: 'AmK' | 'PK' | 'DK';
    label: string;
    meaning: string;
  }> = [
    {
      pair: 'AK + AmK',
      c1: 'AK',
      c2: 'AmK',
      label: 'Jaimini Maha Raja Yoga',
      meaning: 'Aligns personal purpose with career elevation, executive authority, and visible recognition.',
    },
    {
      pair: 'AK + PK',
      c1: 'AK',
      c2: 'PK',
      label: 'Dharma & Legacy Raja Yoga',
      meaning: 'Unites self-direction with creative intelligence, mentorship, and strategic following.',
    },
    {
      pair: 'AmK + DK',
      c1: 'AmK',
      c2: 'DK',
      label: 'Vocation & Partnership Raja Yoga',
      meaning: 'Boosts professional standing through strategic alliances, spouse support, or client contracts.',
    },
  ];

  for (const spec of yogaSpecs) {
    const k1 = karakaByCode.get(spec.c1);
    const k2 = karakaByCode.get(spec.c2);
    if (!k1 || !k2) continue;

    const sameSign = k1.signIndex === k2.signIndex;
    const mutualRashi = getJaiminiRashiAspectTargets(k1.signIndex).includes(k2.signIndex);
    const isNatalMutual = sameSign || mutualRashi;
    const bothActive = activeKarakaCodes.has(spec.c1) && activeKarakaCodes.has(spec.c2);
    const eitherActive = activeKarakaCodes.has(spec.c1) || activeKarakaCodes.has(spec.c2);

    if (isNatalMutual || bothActive) {
      const connectionType: JaiminiRajaYogaActivation['connectionType'] = sameSign
        ? 'Conjunction'
        : mutualRashi
          ? 'Rashi Drishti'
          : 'Dasha Convergence';
      const isActivatedNow = isNatalMutual ? eitherActive : bothActive;

      rajaYogas.push({
        pair: spec.pair,
        label: spec.label,
        planets: [k1.planet, k2.planet],
        connectionType,
        isNatalMutual,
        isActivatedNow,
        meaning: spec.meaning,
      });

      if (isActivatedNow) {
        rajayogaNotes.push(
          `${spec.pair} ${spec.label} (${k1.planet} + ${k2.planet} via ${connectionType}): ${spec.meaning}`,
        );
      }
    }
  }

  rajaYogas.sort((a, b) => Number(b.isActivatedNow) - Number(a.isActivatedNow));

  if (activeKarakaCodes.has('GK')) {
    const gk = karakaByCode.get('GK');
    rajayogaNotes.push(
      `Gnatikaraka (${gk?.planet ?? 'GK'}) links the active Dasha sign—manage workplace friction, compliance details, and recovery pacing calmly.`,
    );
  }

  // 4. Key Arudha Padas from MD Sign + Live 11th/12th from AL & 2nd from UL
  const keyArudhaCodes = new Set(['AL', 'UL', 'A10', 'A11', 'A4', 'A7', 'A9']);
  const activeArudhas: DashaJaiminiCharaAnalysis['activeArudhas'] = [];
  for (const ap of natalChart.phase3.jaimini.arudhaPadas) {
    if (!keyArudhaCodes.has(ap.code)) continue;
    const relFromMd = getWholeSignHouse(ap.padaSignIndex, mdNatalSignIdx);
    if ([1, 5, 7, 9, 10, 11].includes(relFromMd)) {
      activeArudhas.push({
        code: ap.code,
        name: ap.name,
        relation: `${ap.padaSignName} — ${relFromMd}${
          relFromMd === 1
            ? 'st (occupied)'
            : relFromMd === 5 || relFromMd === 9
              ? 'th (trine)'
              : relFromMd === 11
                ? 'th (gains)'
                : 'th'
        } from ${mdSignName}`,
      });
    }
  }

  const arudhaLiveInsights = buildArudhaLiveInsights({
    natalChart,
    transitPlanets,
    mdSignIdx: mdNatalSignIdx,
    adSignIdx: adNatalSignIdx,
  });

  // 5. Karakamsa (D-9) Readout (1st, 5th, 10th, 12th from AK Navamsa)
  const karakamsaReadout = buildKarakamsaReadout(natalChart, mdNatalSignIdx, adNatalSignIdx);

  // 6. Argala vs. Virodha Argala Check (Active MD Sign, Active AD Sign, and Arudha Lagna)
  const argalaSummary: JaiminiArgalaSummaryTarget[] = [];
  const getArgalaEntries = (sIdx: number): JaiminiArgalaEntry[] =>
    natalChart.phase3.jaimini.argalaBySign?.[sIdx] ?? computeArgalaForSign(sIdx, natalChart.planets);

  argalaSummary.push(
    summarizeArgalaTarget(`MD Sign (${mdSignName})`, mdNatalSignIdx, getArgalaEntries(mdNatalSignIdx)),
  );
  if (adNatalSignIdx !== null && adNatalSignIdx !== mdNatalSignIdx && adSignName) {
    argalaSummary.push(
      summarizeArgalaTarget(`AD Sign (${adSignName})`, adNatalSignIdx, getArgalaEntries(adNatalSignIdx)),
    );
  }
  const alPada = natalChart.phase3.jaimini.arudhaPadas.find((a) => a.code === 'AL');
  if (alPada) {
    argalaSummary.push(
      summarizeArgalaTarget(
        `Arudha Lagna (${alPada.padaSignName})`,
        alPada.padaSignIndex,
        getArgalaEntries(alPada.padaSignIndex),
      ),
    );
  }
  const ulPada = natalChart.phase3.jaimini.arudhaPadas.find((a) => a.code === 'UL');
  if (ulPada) {
    argalaSummary.push(
      summarizeArgalaTarget(
        `Upapada Lagna (${ulPada.padaSignName})`,
        ulPada.padaSignIndex,
        getArgalaEntries(ulPada.padaSignIndex),
      ),
    );
  }
  const klSignIdx = natalChart.phase3.jaimini.karakamsha.karakamshaSignIndex;
  argalaSummary.push(
    summarizeArgalaTarget(
      `Karakamsha (${SIGNS[klSignIdx].english})`,
      klSignIdx,
      getArgalaEntries(klSignIdx),
    ),
  );
  const a10Pada = natalChart.phase3.jaimini.arudhaPadas.find((a) => a.code === 'A10');
  if (a10Pada) {
    argalaSummary.push(
      summarizeArgalaTarget(
        `Rajya Pada A10 (${a10Pada.padaSignName})`,
        a10Pada.padaSignIndex,
        getArgalaEntries(a10Pada.padaSignIndex),
      ),
    );
  }

  // 7. K.N. Rao Double Transit Checks — STRICTLY Parashari Aspects (Jupiter 5/7/9, Saturn 3/7/10 + Conjunctions)
  function checkDoubleTransit(
    targetLabel: string,
    targetSignIdx: number,
    targetKind: string,
  ): DashaJaiminiCharaAnalysis['doubleTransitChecks'][number] {
    const targetSign = SIGNS[targetSignIdx].english;
    const jupHit = jupTransit
      ? getParashariDoubleTransitLink('Jupiter', jupTransit.signIndex, targetSignIdx)
      : null;
    const satHit = satTransit
      ? getParashariDoubleTransitLink('Saturn', satTransit.signIndex, targetSignIdx)
      : null;
    const confirmed = Boolean(jupHit && satHit);

    return {
      target: `${targetLabel} (${targetSign})`,
      jupiterLink: jupHit ?? `No Parashari aspect (in ${jupTransit?.signName ?? '—'})`,
      saturnLink: satHit ?? `No Parashari aspect (in ${satTransit?.signName ?? '—'})`,
      confirmed,
      practicalTrigger: getDoubleTransitPracticalTrigger(targetKind, targetSign),
      note: confirmed
        ? `Double Transit CONFIRMED: Both Jupiter (${jupHit}) and Saturn (${satHit}) activate ${targetLabel} (${targetSign}) on ${transitDate}.`
        : jupHit || satHit
          ? `Single Parashari transit (${jupHit ? `Jupiter: ${jupHit}` : `Saturn: ${satHit}`}) on ${targetSign}; concrete manifestation peaks once the second slow planet connects.`
          : `Neither Jupiter nor Saturn casts a Parashari aspect on ${targetSign} on ${transitDate}.`,
    };
  }

  const lagnaIdx = natalChart.ascendant.signIndex;
  const doubleTransitChecks = [
    checkDoubleTransit(isRashiDasha ? 'MD Sign' : `MD Lord Sign · ${mdPlanet}`, mdNatalSignIdx, 'md'),
    ...(adNatalSignIdx !== null && adNatalSignIdx !== mdNatalSignIdx
      ? [
          checkDoubleTransit(
            isRashiDasha ? 'AD Sign' : `AD Lord Sign · ${adPlanet}`,
            adNatalSignIdx,
            'ad',
          ),
        ]
      : []),
    checkDoubleTransit('Natal 10th House · Career', (lagnaIdx + 9) % 12, 'h10'),
    checkDoubleTransit('Natal 7th House · Marriage', (lagnaIdx + 6) % 12, 'h7'),
    checkDoubleTransit('Natal 5th House · Creativity', (lagnaIdx + 4) % 12, 'h5'),
    checkDoubleTransit('Natal 9th House · Fortune', (lagnaIdx + 8) % 12, 'h9'),
  ];

  // 8. Crisp 4–5 Sentence Plain-English Synthesis (NO count-based boilerplate)
  const activeRajaYogas = rajaYogas.filter((r) => r.isActivatedNow);
  const topKarakas = activeKarakas.slice(0, 3);

  const sentence1 = (() => {
    const scope = isRashiDasha
      ? `Running ${mdSignName} Mahadasha${adSignName ? ` with ${adSignName} Antardasha` : ''} focuses your current chapter`
      : `Viewing ${mdPlanet}'s sign (${mdSignName})${adSignName && adPlanet ? ` and ${adPlanet}'s sign (${adSignName})` : ''} through the Jaimini lens centers this phase`;

    if (activeRajaYogas.length > 0) {
      const topRy = activeRajaYogas[0];
      return `${scope} on ${topRy.pair} (${topRy.planets[0]} + ${topRy.planets[1]} via ${topRy.connectionType}), elevating career visibility, strategic authority, and meaningful progress.`;
    }
    if (topKarakas.length > 0) {
      const themes = topKarakas
        .map((k) => `${k.title.replace(/karaka$/i, '')} (${k.code} ${k.planet})`)
        .join(' and ');
      return `${scope} around ${themes}, bringing ${topKarakas[0].meaning.toLowerCase()} to the forefront.`;
    }
    return `${scope} on ${effectiveMdSignLord}'s sign agenda, signaling a quieter consolidation phase where indirect sign dynamics shape outcomes.`;
  })();

  const sentence2 = (() => {
    const tenthKl = karakamsaReadout.houseThemes.find((h) => h.houseOffset === 10);
    const klFocus =
      tenthKl && tenthKl.planetsD9.length > 0
        ? `with ${tenthKl.planetsD9.join(' & ')} in its 10th house steering vocational output`
        : `keeping your long-term vocation anchored to ${tenthKl?.signLord ?? karakamsaReadout.atmakaraka}'s discipline`;
    return karakamsaReadout.activatedByDasha
      ? `Your Atmakaraka ${karakamsaReadout.atmakaraka} in ${karakamsaReadout.karakamsaSignName} Karakamsa is directly stirred now (${karakamsaReadout.activationNote}), ${klFocus}.`
      : `In the background, Atmakaraka ${karakamsaReadout.atmakaraka} in ${karakamsaReadout.karakamsaSignName} Karakamsa sets your D-9 compass, ${klFocus}.`;
  })();

  const sentence3 = (() => {
    const al11 = arudhaLiveInsights.find((a) => a.code === '11th from AL');
    const al12 = arudhaLiveInsights.find((a) => a.code === '12th from AL');
    const ul2 = arudhaLiveInsights.find((a) => a.code === '2nd from UL');
    if (!al11 || !al12 || !ul2) {
      return `Material reputation and social outcomes respond closely to how steadily you execute on public commitments.`;
    }
    const flowPart =
      al12.tone === 'watchful'
        ? `Material gains through 11th from AL (${al11.signName}) remain attainable, though 12th from AL (${al12.signName}) advises tighter expense control`
        : `Material flow from 11th from AL (${al11.signName}) and constructive spending through 12th from AL (${al12.signName}) keep finances balanced`;
    const relPart =
      ul2.tone === 'watchful'
        ? `, while 2nd from UL (${ul2.signName}) calls for patient, calm communication in close partnerships.`
        : `, while 2nd from UL (${ul2.signName}) supports steadiness and follow-through in close partnerships.`;
    return `${flowPart}${relPart}`;
  })();

  const sentence4 = (() => {
    const mdArg = argalaSummary[0];
    const alArg = argalaSummary.find((a) => a.targetLabel.startsWith('Arudha Lagna'));
    if (!mdArg) return '';
    if (mdArg.netVerdict === 'Unobstructed Support' || mdArg.netVerdict === 'Net Supportive') {
      const supportPhrase =
        mdArg.netVerdict === 'Unobstructed Support'
          ? 'unobstructed support'
          : 'net supportive backing';
      return `Argala on ${mdSignName} delivers ${supportPhrase}${
        alArg && (alArg.netVerdict === 'Obstructed' || alArg.netVerdict === 'Balanced')
          ? `, even as Arudha Lagna (${alArg.signName}) encounters moderate pushback requiring steady public positioning.`
          : `, helping well-prepared initiatives gain traction without excessive friction.`
      }`;
    }
    if (mdArg.netVerdict === 'Obstructed') {
      return `Virodha Argala obstructs ${mdSignName}, meaning results take extra persistence and a second pass before clearing cleanly.`;
    }
    return `Argala on ${mdSignName} stays ${mdArg.netVerdict.toLowerCase()}, leaving day-to-day momentum responsive to deliberate personal initiative and live transits.`;
  })();

  const sentence5 = (() => {
    const confirmed = doubleTransitChecks.filter((d) => d.confirmed);
    if (confirmed.length > 0) {
      const names = confirmed.slice(0, 2).map((c) => c.target);
      return `On ${transitDate}, K.N. Rao's Parashari Double Transit confirms ${names.join(' and ')}—making this a high-conviction window for concrete real-world milestones in ${
        confirmed.length > 1 ? 'these areas' : 'this area'
      }.`;
    }
    const singleHit = doubleTransitChecks.find(
      (d) => !d.jupiterLink.startsWith('No ') || !d.saturnLink.startsWith('No '),
    );
    if (singleHit) {
      return `On ${transitDate}, no target house has full Jupiter + Saturn Parashari convergence yet—${singleHit.target} is currently primed by one slow planet, so use this window to prepare before the second slow planet locks in.`;
    }
    return `On ${transitDate}, Jupiter and Saturn are not forming a direct Parashari Double Transit on these primary houses, favoring steady preparation over forced major leaps.`;
  })();

  const summary = [sentence1, sentence2, sentence3, sentence4, sentence5]
    .filter(Boolean)
    .join(' ');

  return {
    isRashiDasha,
    mdSignName,
    mdSignIndex: mdNatalSignIdx,
    adSignName,
    pdSignName,
    sdSignName,
    mdSignLord: effectiveMdSignLord,
    adSignLord: effectiveAdSignLord,
    mdSignLordReason,
    adSignLordReason,
    activeKarakas,
    activeArudhas,
    arudhaLiveInsights,
    rajaYogas,
    karakamsaReadout,
    argalaSummary,
    rashiDrishtiPlanets,
    doubleTransitChecks,
    rajayogaNotes,
    summary,
    citation:
      'Jaimini Upadesha Sutras Ch. 1 (Chara Karakas, Rashi Drishti, Karakamsa, Argala) · BPHS Ch. 31–33 · K.N. Rao Double Transit (Parashari Aspects)',
  };
}
