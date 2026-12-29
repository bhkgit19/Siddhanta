import type {
  AscendantInfo,
  DashaSpecialLagnaEvaluation,
  JaiminiRajaYogaActivation,
  JaiminiResult,
  MultiDashaBundle,
  MultiDashaSystemResult,
  PlanetId,
  PlanetPosition,
  SpecialPointInfo,
} from '../shared/types.ts';
import { SIGNS, getWholeSignHouse } from './parashari.ts';
import {
  type KarakamshaTransitActivation,
  computeArgalaForSign,
  evaluateKarakamshaTransitActivation,
  getJaiminiRashiAspectTargets,
} from './jaimini.ts';
import {
  type JaiminiClassicalToolsBundle,
  buildJaiminiClassicalTools,
} from './jaiminiClassicalTools.ts';
import {
  type JaiminiExtraDashaEntry,
  computeJaiminiExtraDashas,
} from './jaiminiExtraDashas.ts';
import {
  type JaiminiAdvancedToolsBundle,
  buildJaiminiAdvancedTools,
} from './jaiminiAdvancedTools.ts';
import { getParashariDoubleTransitLink } from './jaiminiDashaAnalysis.ts';

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

const DEVATA_SIGNIFICATIONS: Record<PlanetId, { deity: string; theme: string }> = {
  Sun: { deity: 'Shiva / Rama', theme: 'clarity, dharma, and radiant integrity' },
  Moon: { deity: 'Devi / Krishna', theme: 'emotional steadiness, compassion, and devotion' },
  Mars: { deity: 'Subrahmanya / Hanuman', theme: 'courage, protection, and disciplined drive' },
  Mercury: { deity: 'Vishnu', theme: 'discernment, sacred study, and clear counsel' },
  Jupiter: { deity: 'Vamana / Dakshinamurthy', theme: 'wisdom, grace, and guru-lineage guidance' },
  Venus: { deity: 'Lakshmi', theme: 'harmony, grace, and balanced prosperity' },
  Saturn: { deity: 'Narayana / Shani discipline', theme: 'humility, patience, and karmic steadiness' },
  Rahu: { deity: 'Durga', theme: 'fearless protection and cutting through illusion' },
  Ketu: { deity: 'Ganesha / Moksha', theme: 'contemplation, detachment, and liberation' },
};

export interface JaiminiSpecialLagnaSummary {
  points: Array<{
    id: string;
    name: string;
    signName: string;
    signIndex: number;
    degreeFormatted: string;
    houseFromLagna: number;
    occupants: PlanetId[];
    meaning: string;
  }>;
  hlGlYogas: Array<{
    title: string;
    planets: PlanetId[];
    detail: string;
    tone: 'positive' | 'accent';
  }>;
  summaryLine: string;
}

export interface JaiminiMultiDashaCrossCheck {
  targetDateIso: string;
  narayana: {
    mdSign: string;
    adSign: string | null;
    mdRange: string;
    alignmentWithChara: string;
    meaning: string;
  } | null;
  shoola: {
    mdSign: string;
    adSign: string | null;
    mdRange: string;
    houseFromLagna: number;
    isHealthVigilance: boolean;
    meaning: string;
  } | null;
}

export type KartariVerdict = 'Shubha Kartari' | 'Papa Kartari' | 'Mixed' | 'Open';

export interface JaiminiArudhaKartariEntry {
  code: 'AL' | 'UL';
  signName: string;
  verdict: KartariVerdict;
  leftSign: string;
  leftPlanets: PlanetId[];
  rightSign: string;
  rightPlanets: PlanetId[];
  interpretation: string;
}

export interface JaiminiPravrittiAndPadas {
  kartari: JaiminiArudhaKartariEntry[];
  thirdFromAl: {
    signName: string;
    planets: PlanetId[];
    tone: 'ambitious' | 'gentle' | 'balanced' | 'quiet';
    interpretation: string;
  };
  sixthFromAl: {
    signName: string;
    planets: PlanetId[];
    tone: 'resilient' | 'gentle' | 'balanced' | 'quiet';
    interpretation: string;
  };
  a3: {
    signName: string;
    houseFromAl: number;
    occupants: PlanetId[];
    note: string;
  } | null;
  a8: {
    signName: string;
    houseFromAl: number;
    occupants: PlanetId[];
    note: string;
  } | null;
  dualLordshipNotes: Array<{
    code: string;
    houseSignName: string;
    selectedLord: PlanetId;
    reason: string;
  }>;
}

export interface JaiminiDevataItem {
  role: 'Ishta Devata' | 'Palana Devata' | 'Guru / Bhratri Devata';
  reference: string;
  d9SignName: string;
  planetsD9: PlanetId[];
  guidePlanet: PlanetId;
  deityLabel: string;
  theme: string;
}

export interface JaiminiDoubleTransitCheckItem {
  target: string;
  jupiterLink: string;
  saturnLink: string;
  confirmed: boolean;
  practicalTrigger: string;
}

export interface JaiminiLiveTransitRashiArgalaItem {
  targetLabel: string;
  signName: string;
  transitOccupants: PlanetId[];
  transitRashiAspectors: PlanetId[];
  transitArgalaVerdict: string;
  transitArgalaNetWeight: number;
  transitArgalaNature: string;
  summary: string;
}

export interface JaiminiClassicalExtrasBundle {
  specialLagnas: JaiminiSpecialLagnaSummary | null;
  liveSpecialLagnaTransits: DashaSpecialLagnaEvaluation | null;
  karakamshaTransit: KarakamshaTransitActivation | null;
  karakamshaDomainTransits: Record<string, KarakamshaTransitActivation>;
  rajaYogas: JaiminiRajaYogaActivation[];
  doubleTransitChecks: JaiminiDoubleTransitCheckItem[];
  liveTransitRashiArgala: JaiminiLiveTransitRashiArgalaItem[];
  classicalTools: JaiminiClassicalToolsBundle;
  extraDashas: JaiminiExtraDashaEntry[];
  advancedTools: JaiminiAdvancedToolsBundle;
  multiDashaCrossCheck: JaiminiMultiDashaCrossCheck | null;
  kartariAndPravritti: JaiminiPravrittiAndPadas;
  devataMap: JaiminiDevataItem[];
}

function findActiveInSystem(
  sys: MultiDashaSystemResult | undefined,
  dateIso: string,
): { mdLord: string; adLord: string | null; mdRange: string } | null {
  if (!sys) return null;
  const md =
    sys.mahadashas.find((m) => m.startDateIso <= dateIso && m.endDateIso >= dateIso) ??
    sys.mahadashas.find((m) => m.isActiveNow) ??
    null;
  if (!md) return null;
  const ad =
    md.children?.find((a) => a.startDateIso <= dateIso && a.endDateIso >= dateIso) ??
    md.children?.find((a) => a.isActiveNow) ??
    null;
  return {
    mdLord: md.lord,
    adLord: ad?.lord ?? null,
    mdRange: `${md.startDateIso} → ${md.endDateIso}`,
  };
}

function normalizeSignIndexByName(name: string): number {
  const clean = name.toLowerCase();
  const idx = SIGNS.findIndex(
    (s) => clean.includes(s.english.toLowerCase()) || clean.includes(s.sanskrit.toLowerCase()),
  );
  return idx >= 0 ? idx : 0;
}

function evaluateKartari(
  code: 'AL' | 'UL',
  signIdx: number,
  planets: PlanetPosition[],
): JaiminiArudhaKartariEntry {
  const leftIdx = (signIdx + 11) % 12; // 12th from sign
  const rightIdx = (signIdx + 1) % 12; // 2nd from sign
  const leftPlanets = planets.filter((p) => p.signIndex === leftIdx).map((p) => p.id);
  const rightPlanets = planets.filter((p) => p.signIndex === rightIdx).map((p) => p.id);

  const leftBen = leftPlanets.some((p) => NATURAL_BENEFICS.has(p));
  const leftMal = leftPlanets.some((p) => NATURAL_MALEFICS.has(p));
  const rightBen = rightPlanets.some((p) => NATURAL_BENEFICS.has(p));
  const rightMal = rightPlanets.some((p) => NATURAL_MALEFICS.has(p));

  let verdict: KartariVerdict = 'Open';
  let interpretation = `Flanking signs (${SIGNS[leftIdx].english} & ${SIGNS[rightIdx].english}) are open—${code} operates freely without Kartari hemming.`;

  if (leftPlanets.length > 0 && rightPlanets.length > 0) {
    if (leftBen && rightBen && !leftMal && !rightMal) {
      verdict = 'Shubha Kartari';
      interpretation = `Benefics (${leftPlanets.join(', ')} and ${rightPlanets.join(', ')}) hem ${code} on both sides—protective, uplifting support for ${code === 'AL' ? 'reputation and material growth' : 'marital stability and harmony'}.`;
    } else if (leftMal && rightMal && !leftBen && !rightBen) {
      verdict = 'Papa Kartari';
      interpretation = `Malefics (${leftPlanets.join(', ')} and ${rightPlanets.join(', ')}) hem ${code} on both sides—creates periodic pressure demanding resilience and patience in ${code === 'AL' ? 'public image and resources' : 'committed partnership'}.`;
    } else {
      verdict = 'Mixed';
      interpretation = `Mixed hemming on ${code}: ${leftPlanets.join(', ')} in 12th vs. ${rightPlanets.join(', ')} in 2nd blends protective support with testing pressure.`;
    }
  }

  return {
    code,
    signName: SIGNS[signIdx].english,
    verdict,
    leftSign: SIGNS[leftIdx].english,
    leftPlanets,
    rightSign: SIGNS[rightIdx].english,
    rightPlanets,
    interpretation,
  };
}

export function evaluateSpecialLagnaJaiminiLinks(params: {
  ascendant: AscendantInfo;
  specialLagnas: SpecialPointInfo[] | undefined;
  planets: PlanetPosition[];
}): JaiminiSpecialLagnaSummary | null {
  const { ascendant, specialLagnas, planets } = params;
  if (!specialLagnas || specialLagnas.length === 0) return null;

  const meaningById: Record<string, string> = {
    bhava_lagna: 'Baseline bodily vitality, rhythm, and self-expression',
    hora_lagna: 'Wealth flow, financial momentum, and prosperity yogas',
    ghatika_lagna: 'Power, public influence, fame, and leadership reach',
    indu_lagna: 'Sudden/accumulated wealth capacity from 9th-house Kalas',
    varnada_lagna: 'Social standing, vocation, and livelihood alignment',
  };

  const points = specialLagnas.map((sp) => ({
    id: sp.id,
    name: sp.name,
    signName: sp.signName,
    signIndex: sp.signIndex,
    degreeFormatted: sp.degreeFormatted,
    houseFromLagna: sp.wholeSignHouse,
    occupants: planets.filter((p) => p.signIndex === sp.signIndex).map((p) => p.id),
    meaning: meaningById[sp.id] ?? sp.note,
  }));

  const jlSign = ascendant.signIndex;
  const hl = specialLagnas.find((s) => s.id === 'hora_lagna');
  const gl = specialLagnas.find((s) => s.id === 'ghatika_lagna');

  const aspectsOrConjoins = (planetSign: number, targetSign: number): boolean => {
    if (planetSign === targetSign) return true;
    return getJaiminiRashiAspectTargets(planetSign).includes(targetSign);
  };

  const hlGlYogas: JaiminiSpecialLagnaSummary['hlGlYogas'] = [];
  if (hl && gl) {
    const triple = planets
      .filter(
        (p) =>
          aspectsOrConjoins(p.signIndex, jlSign) &&
          aspectsOrConjoins(p.signIndex, hl.signIndex) &&
          aspectsOrConjoins(p.signIndex, gl.signIndex),
      )
      .map((p) => p.id);
    if (triple.length > 0) {
      hlGlYogas.push({
        title: 'JL–HL–GL Maharaja Link',
        planets: triple,
        tone: 'positive',
        detail: `${triple.join(', ')} link Janma Lagna (${ascendant.signName}), Hora Lagna (${hl.signName}), and Ghatika Lagna (${gl.signName}) by occupation or Rashi Drishti—classic Jaimini Yoga for notable rise in stature and resources.`,
      });
    } else {
      const hlLinked = planets
        .filter(
          (p) =>
            aspectsOrConjoins(p.signIndex, jlSign) && aspectsOrConjoins(p.signIndex, hl.signIndex),
        )
        .map((p) => p.id);
      if (hlLinked.length > 0) {
        hlGlYogas.push({
          title: 'JL–HL Wealth Yoga',
          planets: hlLinked,
          tone: 'accent',
          detail: `${hlLinked.join(', ')} connect Janma Lagna (${ascendant.signName}) and Hora Lagna (${hl.signName})—supports wealth-building whenever these planets or linked dashas activate.`,
        });
      }
      const glLinked = planets
        .filter(
          (p) =>
            aspectsOrConjoins(p.signIndex, jlSign) && aspectsOrConjoins(p.signIndex, gl.signIndex),
        )
        .map((p) => p.id);
      if (glLinked.length > 0) {
        hlGlYogas.push({
          title: 'JL–GL Authority Yoga',
          planets: glLinked,
          tone: 'accent',
          detail: `${glLinked.join(', ')} connect Janma Lagna (${ascendant.signName}) and Ghatika Lagna (${gl.signName})—elevates visibility, leadership, and institutional reach.`,
        });
      }
    }
  }

  const summaryLine =
    hlGlYogas.length > 0
      ? `${hlGlYogas[0].title} (${hlGlYogas[0].planets.join(', ')})`
      : `${points.length} Special Lagnas mapped (HL, GL, BL, Indu, Varnada)`;

  return { points, hlGlYogas, summaryLine };
}

export function buildJaiminiMultiDashaCrossCheck(params: {
  multiDasha: MultiDashaBundle | undefined;
  ascendant: AscendantInfo;
  targetDateIso: string;
  activeCharaMdSignName?: string | null;
}): JaiminiMultiDashaCrossCheck | null {
  const { multiDasha, ascendant, targetDateIso, activeCharaMdSignName } = params;
  if (!multiDasha) return null;

  const narSys = multiDasha.allSystems.find((s) => s.id === 'narayana');
  const shoolaSys = multiDasha.allSystems.find((s) => s.id === 'shoola');
  const charaSys = multiDasha.allSystems.find((s) => s.id === 'chara');

  const narActive = findActiveInSystem(narSys, targetDateIso);
  const shoolaActive = findActiveInSystem(shoolaSys, targetDateIso);
  const charaMdName =
    activeCharaMdSignName ?? findActiveInSystem(charaSys, targetDateIso)?.mdLord ?? null;
  const charaIdx = charaMdName ? normalizeSignIndexByName(charaMdName) : null;

  const narayana = narActive
    ? (() => {
        const narIdx = normalizeSignIndexByName(narActive.mdLord);
        let alignment = 'Independent active axis';
        if (charaIdx !== null) {
          if (narIdx === charaIdx) alignment = 'Same sign as Chara MD (Strong Agreement)';
          else if (getJaiminiRashiAspectTargets(narIdx).includes(charaIdx)) {
            alignment = 'Rashi-aspects Chara MD (Reinforcing)';
          } else {
            const dist = getWholeSignHouse(narIdx, charaIdx);
            if ([1, 4, 5, 7, 9, 10].includes(dist)) {
              alignment = `H${dist} (Kendra/Trikona) from Chara MD`;
            } else {
              alignment = `H${dist} from Chara MD (Divergent axis)`;
            }
          }
        }
        return {
          mdSign: narActive.mdLord,
          adSign: narActive.adLord,
          mdRange: narActive.mdRange,
          alignmentWithChara: alignment,
          meaning: `Narayana (Padakrama) Dasha highlights ${SIGNS[narIdx].english} (H${getWholeSignHouse(narIdx, ascendant.signIndex)} from Lagna)—governing where external life circumstances unfold.`,
        };
      })()
    : null;

  const shoola = shoolaActive
    ? (() => {
        const shIdx = normalizeSignIndexByName(shoolaActive.mdLord);
        const hFromLagna = getWholeSignHouse(shIdx, ascendant.signIndex);
        const isHealthVigilance = [1, 6, 7, 8].includes(hFromLagna);
        return {
          mdSign: shoolaActive.mdLord,
          adSign: shoolaActive.adLord,
          mdRange: shoolaActive.mdRange,
          houseFromLagna: hFromLagna,
          isHealthVigilance,
          meaning: isHealthVigilance
            ? `Shoola Dasha crosses H${hFromLagna} (${SIGNS[shIdx].english})—traditionally framed as a period calling for steady vitality routines, preventive care, and mindful pacing.`
            : `Shoola Dasha runs ${SIGNS[shIdx].english} (H${hFromLagna} from Lagna)—low acute vitality tension; maintain balanced rest and resilience habits.`,
        };
      })()
    : null;

  if (!narayana && !shoola) return null;
  return { targetDateIso, narayana, shoola };
}

export function buildJaiminiDevataMap(params: {
  jaimini: JaiminiResult;
  planets: PlanetPosition[];
}): JaiminiDevataItem[] {
  const { jaimini, planets } = params;
  const klIdx = jaimini.karakamsha.karakamshaSignIndex;
  const amk = jaimini.charaKarakas.find((c) => c.code === 'AmK') ?? jaimini.charaKarakas[1];
  const amkD9Idx = amk?.navamshaSignIndex ?? klIdx;

  const makeItem = (
    role: JaiminiDevataItem['role'],
    reference: string,
    d9SignIdx: number,
  ): JaiminiDevataItem => {
    const occ = planets.filter((p) => p.navamshaSignIndex === d9SignIdx).map((p) => p.id);
    const guidePlanet = occ[0] ?? SIGNS[d9SignIdx].lord;
    const info = DEVATA_SIGNIFICATIONS[guidePlanet];
    return {
      role,
      reference,
      d9SignName: SIGNS[d9SignIdx].english,
      planetsD9: occ,
      guidePlanet,
      deityLabel: info.deity,
      theme: info.theme,
    };
  };

  return [
    makeItem('Ishta Devata', '12th from Karakamsha (D-9)', (klIdx + 11) % 12),
    makeItem('Palana Devata', `6th from AmK ${amk?.planet ?? ''} (D-9)`, (amkD9Idx + 5) % 12),
    makeItem('Guru / Bhratri Devata', '9th from Karakamsha (D-9)', (klIdx + 8) % 12),
  ];
}

export function evaluateArudhaKartariAndPravritti(params: {
  jaimini: JaiminiResult;
  planets: PlanetPosition[];
}): JaiminiPravrittiAndPadas {
  const { jaimini, planets } = params;
  const al = jaimini.arudhaPadas.find((p) => p.code === 'AL') ?? jaimini.arudhaPadas[0];
  const ul = jaimini.arudhaPadas.find((p) => p.code === 'UL') ?? jaimini.arudhaPadas[11];
  const a3Raw = jaimini.arudhaPadas.find((p) => p.code === 'A3') ?? null;
  const a8Raw = jaimini.arudhaPadas.find((p) => p.code === 'A8') ?? null;

  const thirdIdx = (al.padaSignIndex + 2) % 12;
  const sixthIdx = (al.padaSignIndex + 5) % 12;
  const thirdPlanets = planets.filter((p) => p.signIndex === thirdIdx).map((p) => p.id);
  const sixthPlanets = planets.filter((p) => p.signIndex === sixthIdx).map((p) => p.id);

  const thirdBen = thirdPlanets.filter((p) => NATURAL_BENEFICS.has(p));
  const thirdMal = thirdPlanets.filter((p) => NATURAL_MALEFICS.has(p));
  const sixthBen = sixthPlanets.filter((p) => NATURAL_BENEFICS.has(p));
  const sixthMal = sixthPlanets.filter((p) => NATURAL_MALEFICS.has(p));

  const thirdFromAl: JaiminiPravrittiAndPadas['thirdFromAl'] =
    thirdPlanets.length === 0
      ? {
          signName: SIGNS[thirdIdx].english,
          planets: [],
          tone: 'quiet',
          interpretation: `3rd from AL (${SIGNS[thirdIdx].english}) is unoccupied; initiative and risk appetite follow lord ${SIGNS[thirdIdx].lord}.`,
        }
      : thirdMal.length > thirdBen.length
        ? {
            signName: SIGNS[thirdIdx].english,
            planets: thirdPlanets,
            tone: 'ambitious',
            interpretation: `Malefics (${thirdMal.join(', ')}) in 3rd from AL confer bold courage, competitive stamina, and decisive worldly initiative.`,
          }
        : thirdBen.length > thirdMal.length
          ? {
              signName: SIGNS[thirdIdx].english,
              planets: thirdPlanets,
              tone: 'gentle',
              interpretation: `Benefics (${thirdBen.join(', ')}) in 3rd from AL incline toward gentler, ethical, or spiritually detached action (Pravritti).`,
            }
          : {
              signName: SIGNS[thirdIdx].english,
              planets: thirdPlanets,
              tone: 'balanced',
              interpretation: `Mixed planets (${thirdPlanets.join(', ')}) in 3rd from AL balance assertive ambition with reflective restraint.`,
            };

  const sixthFromAl: JaiminiPravrittiAndPadas['sixthFromAl'] =
    sixthPlanets.length === 0
      ? {
          signName: SIGNS[sixthIdx].english,
          planets: [],
          tone: 'quiet',
          interpretation: `6th from AL (${SIGNS[sixthIdx].english}) is unoccupied; rivalry and service themes answer to lord ${SIGNS[sixthIdx].lord}.`,
        }
      : sixthMal.length > sixthBen.length
        ? {
            signName: SIGNS[sixthIdx].english,
            planets: sixthPlanets,
            tone: 'resilient',
            interpretation: `Malefics (${sixthMal.join(', ')}) in 6th from AL give strong grit and ability to prevail over rivals and obstacles (classical victory placement).`,
          }
        : sixthBen.length > sixthMal.length
          ? {
              signName: SIGNS[sixthIdx].english,
              planets: sixthPlanets,
              tone: 'gentle',
              interpretation: `Benefics (${sixthBen.join(', ')}) in 6th from AL favor conciliatory conflict resolution, service, and peaceful negotiation.`,
            }
          : {
              signName: SIGNS[sixthIdx].english,
              planets: sixthPlanets,
              tone: 'balanced',
              interpretation: `Mixed planets (${sixthPlanets.join(', ')}) in 6th from AL pair diplomacy with firmness under pressure.`,
            };

  const dualLordshipNotes = jaimini.arudhaPadas
    .filter((ap) => ap.houseSignIndex === 7 || ap.houseSignIndex === 10)
    .map((ap) => ({
      code: ap.code,
      houseSignName: ap.houseSignName,
      selectedLord: ap.lord,
      reason: ap.lordSelectionNote,
    }));

  return {
    kartari: [
      evaluateKartari('AL', al.padaSignIndex, planets),
      evaluateKartari('UL', ul.padaSignIndex, planets),
    ],
    thirdFromAl,
    sixthFromAl,
    a3: a3Raw
      ? {
          signName: a3Raw.padaSignName,
          houseFromAl: getWholeSignHouse(a3Raw.padaSignIndex, al.padaSignIndex),
          occupants: a3Raw.occupants,
          note: `Vikrama Pada (A3) in ${a3Raw.padaSignName} (H${getWholeSignHouse(a3Raw.padaSignIndex, al.padaSignIndex)} from AL) reflects courage, siblings, communications, and short travel.`,
        }
      : null,
    a8: a8Raw
      ? {
          signName: a8Raw.padaSignName,
          houseFromAl: getWholeSignHouse(a8Raw.padaSignIndex, al.padaSignIndex),
          occupants: a8Raw.occupants,
          note: `Mrityu Pada (A8) in ${a8Raw.padaSignName} (H${getWholeSignHouse(a8Raw.padaSignIndex, al.padaSignIndex)} from AL) tracks sudden transformations, deep research, and resilience.`,
        }
      : null,
    dualLordshipNotes,
  };
}

export function buildWorkbenchJaiminiRajaYogas(params: {
  jaimini: JaiminiResult;
  activeCharaMdSignName?: string | null;
}): JaiminiRajaYogaActivation[] {
  const { jaimini, activeCharaMdSignName } = params;
  const karakaByCode = new Map(jaimini.charaKarakas.map((ck) => [ck.code, ck]));
  const activeMdIdx = activeCharaMdSignName
    ? SIGNS.findIndex(
        (s) =>
          activeCharaMdSignName.toLowerCase().includes(s.english.toLowerCase()) ||
          activeCharaMdSignName.toLowerCase().includes(s.sanskrit.toLowerCase()),
      )
    : -1;
  const aspectTargetsOnMd = activeMdIdx >= 0 ? getJaiminiRashiAspectTargets(activeMdIdx) : [];
  const isKarakaActiveOnMd = (signIdx: number): boolean =>
    activeMdIdx >= 0 && (signIdx === activeMdIdx || aspectTargetsOnMd.includes(signIdx));

  const yogaSpecs: Array<{
    pair: JaiminiRajaYogaActivation['pair'];
    c1: string;
    c2: string;
    label: string;
    meaning: string;
  }> = [
    {
      pair: 'AK + AmK',
      c1: 'AK',
      c2: 'AmK',
      label: 'Primary Jaimini Raja Yoga',
      meaning: 'Aligns soul direction with career execution, elevating leadership authority and institutional stature.',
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

  const out: JaiminiRajaYogaActivation[] = [];
  for (const spec of yogaSpecs) {
    const k1 = karakaByCode.get(spec.c1 as (typeof jaimini.charaKarakas)[number]['code']);
    const k2 = karakaByCode.get(spec.c2 as (typeof jaimini.charaKarakas)[number]['code']);
    if (!k1 || !k2) continue;

    const sameSign = k1.signIndex === k2.signIndex;
    const mutualRashi = getJaiminiRashiAspectTargets(k1.signIndex).includes(k2.signIndex);
    const isNatalMutual = sameSign || mutualRashi;
    const k1Active = isKarakaActiveOnMd(k1.signIndex);
    const k2Active = isKarakaActiveOnMd(k2.signIndex);
    const bothActive = k1Active && k2Active;
    const eitherActive = k1Active || k2Active;

    if (isNatalMutual || bothActive) {
      out.push({
        pair: spec.pair,
        label: spec.label,
        planets: [k1.planet, k2.planet],
        connectionType: sameSign ? 'Conjunction' : mutualRashi ? 'Rashi Drishti' : 'Dasha Convergence',
        isNatalMutual,
        isActivatedNow: isNatalMutual ? eitherActive : bothActive,
        meaning: spec.meaning,
      });
    }
  }
  return out.sort((a, b) => Number(b.isActivatedNow) - Number(a.isActivatedNow));
}

function buildWorkbenchDoubleTransitChecks(params: {
  ascendant: AscendantInfo;
  jaimini: JaiminiResult;
  transitJupiterSignIndex?: number | null;
  transitSaturnSignIndex?: number | null;
}): JaiminiDoubleTransitCheckItem[] {
  const { ascendant, jaimini, transitJupiterSignIndex, transitSaturnSignIndex } = params;
  if (
    transitJupiterSignIndex == null ||
    transitSaturnSignIndex == null ||
    !Number.isFinite(transitJupiterSignIndex) ||
    !Number.isFinite(transitSaturnSignIndex)
  ) {
    return [];
  }

  const lagnaIdx = ascendant.signIndex;
  const al = jaimini.arudhaPadas.find((a) => a.code === 'AL');
  const targets: Array<{ label: string; signIdx: number; trigger: string }> = [
    {
      label: 'Natal 10th House · Career',
      signIdx: (lagnaIdx + 9) % 12,
      trigger: 'Activates career milestones—strong window for elevation, authority, or public recognition.',
    },
    {
      label: 'Natal 7th House · Marriage',
      signIdx: (lagnaIdx + 6) % 12,
      trigger: 'Activates partnership milestones—favorable for commitment, reconciliation, or key alliances.',
    },
    {
      label: 'Natal 5th House · Creativity',
      signIdx: (lagnaIdx + 4) % 12,
      trigger: 'Triggers creative breakthroughs, children milestones, or advisory recognition.',
    },
    {
      label: 'Natal 9th House · Fortune',
      signIdx: (lagnaIdx + 8) % 12,
      trigger: 'Opens fortunate expansion through travel, mentorship, or higher learning.',
    },
    ...(al
      ? [
          {
            label: `Arudha Lagna (AL)`,
            signIdx: al.padaSignIndex,
            trigger: 'Magnifies public visibility, reputation shifts, and material standing.',
          },
        ]
      : []),
  ];

  return targets.map((t) => {
    const signName = SIGNS[t.signIdx].english;
    const jupHit = getParashariDoubleTransitLink('Jupiter', transitJupiterSignIndex, t.signIdx);
    const satHit = getParashariDoubleTransitLink('Saturn', transitSaturnSignIndex, t.signIdx);
    return {
      target: `${t.label} (${signName})`,
      jupiterLink: jupHit ?? `No Parashari aspect (in ${SIGNS[transitJupiterSignIndex].english})`,
      saturnLink: satHit ?? `No Parashari aspect (in ${SIGNS[transitSaturnSignIndex].english})`,
      confirmed: Boolean(jupHit && satHit),
      practicalTrigger: t.trigger,
    };
  });
}

export function buildLiveTransitRashiAndArgala(params: {
  jaimini: JaiminiResult;
  transitPlanets?: Array<{ id: PlanetId; signIndex: number }>;
  activeCharaMdSignName?: string | null;
}): JaiminiLiveTransitRashiArgalaItem[] {
  const { jaimini, transitPlanets = [], activeCharaMdSignName } = params;
  if (transitPlanets.length === 0) return [];

  const al = jaimini.arudhaPadas.find((a) => a.code === 'AL');
  const ul = jaimini.arudhaPadas.find((a) => a.code === 'UL');
  const klIdx = jaimini.karakamsha.karakamshaSignIndex;

  const targets: Array<{ label: string; signIdx: number }> = [];
  if (activeCharaMdSignName) {
    const mdIdx = normalizeSignIndexByName(activeCharaMdSignName);
    targets.push({ label: 'Active Chara MD', signIdx: mdIdx });
  }
  if (al) targets.push({ label: 'Arudha Lagna (AL)', signIdx: al.padaSignIndex });
  if (ul) targets.push({ label: 'Upapada Lagna (UL)', signIdx: ul.padaSignIndex });
  targets.push({ label: 'Karakamsha (KL)', signIdx: klIdx });

  return targets.map((t) => {
    const aspectingSigns = getJaiminiRashiAspectTargets(t.signIdx);
    const transitOccupants = transitPlanets
      .filter((p) => p.signIndex === t.signIdx)
      .map((p) => p.id);
    const transitRashiAspectors = transitPlanets
      .filter((p) => aspectingSigns.includes(p.signIndex))
      .map((p) => p.id);

    const argalaEntries = computeArgalaForSign(t.signIdx, transitPlanets);
    const primary = argalaEntries.filter(
      (e) => e.argalaHouseOffset === 2 || e.argalaHouseOffset === 4 || e.argalaHouseOffset === 11,
    );
    const netWeight = Number(primary.reduce((s, e) => s + (e.netWeight ?? 0), 0).toFixed(2));
    const activeCount = primary.filter(
      (e) => e.status === 'Unobstructed' || e.status === 'Net Active',
    ).length;
    const obstructedCount = primary.filter((e) => e.status === 'Obstructed').length;
    const shubhaCount = primary.filter((e) => e.argalaNature === 'Shubha').length;
    const papaCount = primary.filter((e) => e.argalaNature === 'Papa').length;
    const nature =
      shubhaCount > papaCount
        ? 'Shubha'
        : papaCount > shubhaCount
          ? 'Papa'
          : shubhaCount > 0 || papaCount > 0
            ? 'Mixed'
            : 'Quiet';
    const verdict =
      netWeight > 0.25 && activeCount >= obstructedCount
        ? 'Net Supportive'
        : netWeight < -0.25 || obstructedCount > activeCount
          ? 'Obstructed'
          : activeCount > 0
            ? 'Balanced'
            : 'Quiet';

    return {
      targetLabel: t.label,
      signName: SIGNS[t.signIdx].english,
      transitOccupants,
      transitRashiAspectors,
      transitArgalaVerdict: verdict,
      transitArgalaNetWeight: netWeight,
      transitArgalaNature: nature,
      summary:
        `${transitOccupants.length ? `Occupying: ${transitOccupants.join(', ')}. ` : ''}` +
        `${transitRashiAspectors.length ? `Rashi Drishti: ${transitRashiAspectors.join(', ')}. ` : ''}` +
        `Transit Argala: ${verdict} (${nature}, net wt ${netWeight >= 0 ? '+' : ''}${netWeight}).`,
    };
  });
}

export function buildJaiminiClassicalExtras(params: {
  jaimini: JaiminiResult;
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  specialLagnas?: SpecialPointInfo[];
  specialLagnaTransitEval?: DashaSpecialLagnaEvaluation | null;
  multiDasha?: MultiDashaBundle;
  birthUtcIso?: string | null;
  targetDateIso?: string;
  activeCharaMdSignName?: string | null;
  transitJupiterSignIndex?: number | null;
  transitSaturnSignIndex?: number | null;
  transitPlanets?: Array<{ id: PlanetId; signIndex: number }>;
}): JaiminiClassicalExtrasBundle {
  const {
    jaimini,
    ascendant,
    planets,
    specialLagnas,
    specialLagnaTransitEval = null,
    multiDasha,
    birthUtcIso = null,
    targetDateIso,
    activeCharaMdSignName,
    transitJupiterSignIndex = null,
    transitSaturnSignIndex = null,
    transitPlanets = [],
  } = params;

  const ak = jaimini.charaKarakas.find((c) => c.code === 'AK') ?? jaimini.charaKarakas[0];
  const akNatalSignIndex = ak?.signIndex ?? null;

  const hasLiveSlowTransits =
    transitJupiterSignIndex != null &&
    transitSaturnSignIndex != null &&
    Number.isFinite(transitJupiterSignIndex) &&
    Number.isFinite(transitSaturnSignIndex);

  const karakamshaTransit = hasLiveSlowTransits
    ? evaluateKarakamshaTransitActivation({
        karakamsha: jaimini.karakamsha,
        atmakarakaNatalSignIndex: akNatalSignIndex,
        jupiterTransitSignIndex: transitJupiterSignIndex,
        saturnTransitSignIndex: transitSaturnSignIndex,
      })
    : null;

  const karakamshaDomainTransits: Record<string, KarakamshaTransitActivation> = {};
  if (hasLiveSlowTransits) {
    const domainMap: Array<[string, string]> = [
      ['career', 'career'],
      ['wealth', 'wealth'],
      ['marriage', 'marriage'],
      ['children_education', 'education'],
      ['home_property', 'property'],
      ['health_obstacles', 'health'],
      ['fortune_travel', 'education_travel_spiritual'],
      ['spirituality', 'spiritual'],
    ];
    for (const [aspectId, domainKey] of domainMap) {
      karakamshaDomainTransits[aspectId] = evaluateKarakamshaTransitActivation({
        karakamsha: jaimini.karakamsha,
        atmakarakaNatalSignIndex: akNatalSignIndex,
        jupiterTransitSignIndex: transitJupiterSignIndex,
        saturnTransitSignIndex: transitSaturnSignIndex,
        domainId: domainKey,
      });
    }
  }

  const classicalTools = buildJaiminiClassicalTools({
    ascendant,
    planets,
    jaimini,
    specialLagnas,
  });

  const brahmaMarker = classicalTools.trinityMarkers.find((m) => m.role === 'Brahma');
  const inferredBirthUtcIso =
    birthUtcIso ??
    (multiDasha?.chara.mahadashas[0]?.startDateIso
      ? `${multiDasha.chara.mahadashas[0].startDateIso}T12:00:00Z`
      : null);

  const extraDashas = computeJaiminiExtraDashas({
    ascendant,
    planets,
    sriLagnaSignIndex: classicalTools.sriLagna.signIndex,
    brahmaSignIndex: brahmaMarker?.signIndex ?? ascendant.signIndex,
    birthUtcIso: inferredBirthUtcIso,
    targetDateIso: targetDateIso ?? null,
  });

  const liveTransitRashiArgala = buildLiveTransitRashiAndArgala({
    jaimini,
    transitPlanets,
    activeCharaMdSignName,
  });

  const advancedTools = buildJaiminiAdvancedTools({
    ascendant,
    planets,
    jaimini,
    specialLagnas,
    birthUtcIso: inferredBirthUtcIso,
    targetDateIso: targetDateIso ?? null,
    activeCharaMdSignName,
  });

  return {
    specialLagnas: evaluateSpecialLagnaJaiminiLinks({ ascendant, specialLagnas, planets }),
    liveSpecialLagnaTransits: specialLagnaTransitEval,
    karakamshaTransit,
    karakamshaDomainTransits,
    rajaYogas: buildWorkbenchJaiminiRajaYogas({ jaimini, activeCharaMdSignName }),
    doubleTransitChecks: buildWorkbenchDoubleTransitChecks({
      ascendant,
      jaimini,
      transitJupiterSignIndex,
      transitSaturnSignIndex,
    }),
    liveTransitRashiArgala,
    classicalTools,
    extraDashas,
    advancedTools,
    multiDashaCrossCheck: targetDateIso
      ? buildJaiminiMultiDashaCrossCheck({
          multiDasha,
          ascendant,
          targetDateIso,
          activeCharaMdSignName,
        })
      : null,
    kartariAndPravritti: evaluateArudhaKartariAndPravritti({ jaimini, planets }),
    devataMap: buildJaiminiDevataMap({ jaimini, planets }),
  };
}
