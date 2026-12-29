import type {
  AscendantInfo,
  JaiminiResult,
  PlanetId,
  PlanetPosition,
  SpecialPointInfo,
} from '../shared/types.ts';
import {
  SIGNS,
  formatDms,
  getNakshatraInfo,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import { getJaiminiRashiAspectTargets, resolveJaiminiSignLord } from './jaimini.ts';

export interface JaiminiDerivedLagnaItem {
  id: 'sri_lagna' | 'paka_lagna' | 'bhoga_lagna';
  name: string;
  longitude: number | null;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  houseFromLagna: number;
  occupants: PlanetId[];
  meaning: string;
}

export interface JaiminiTrinityMarker {
  role: 'Brahma' | 'Rudra' | 'Maheswara';
  planet: PlanetId;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  ruleNote: string;
  guidance: string;
}

export interface JaiminiYogadaEntry {
  planet: PlanetId;
  tier: 'Kevala Yogada' | 'Maharaja Yogada' | 'Yogada';
  linkedPoints: string[];
  connectionSummary: string;
  interpretation: string;
}

export interface JaiminiAllKarakamshaHouseItem {
  houseOffset: number;
  label: string;
  signIndex: number;
  signName: string;
  signLord: PlanetId;
  planetsD9: PlanetId[];
  planetsD1: PlanetId[];
  isNewlyAdded: boolean;
  theme: string;
}

export interface JaiminiClassicalToolsBundle {
  derivedLagnas: JaiminiDerivedLagnaItem[];
  sriLagna: JaiminiDerivedLagnaItem;
  trinityMarkers: JaiminiTrinityMarker[];
  yogadas: JaiminiYogadaEntry[];
  allKarakamshaHouses: JaiminiAllKarakamshaHouseItem[];
}

const PLANET_KL_HOUSE_MEANINGS: Record<PlanetId, string> = {
  Sun: 'authority, dharma, administrative reach',
  Moon: 'public affinity, nurturing, emotional flow',
  Mars: 'engineering, vigor, decisive action',
  Mercury: 'commerce, writing, analytics, speech',
  Jupiter: 'wisdom, teaching, law, ethical growth',
  Venus: 'arts, diplomacy, luxury, harmony',
  Saturn: 'discipline, systems, endurance, service',
  Rahu: 'foreign ties, innovation, unconventional paths',
  Ketu: 'precision craft, intuition, spiritual detachment',
};

const KL_HOUSE_SPECS: Array<{
  offset: number;
  label: string;
  isNewlyAdded: boolean;
  emptyNote: (lord: PlanetId) => string;
  occupiedNote: (ps: PlanetId[]) => string;
}> = [
  {
    offset: 1,
    label: '1st · Swamsha',
    isNewlyAdded: false,
    emptyNote: (l) => `Soul orientation guided by ${l} (${PLANET_KL_HOUSE_MEANINGS[l]}).`,
    occupiedNote: (ps) => `Core Swamsha colored by ${ps.map((p) => `${p} (${PLANET_KL_HOUSE_MEANINGS[p]})`).join('; ')}.`,
  },
  {
    offset: 2,
    label: '2nd · Speech & Sustenance',
    isNewlyAdded: true,
    emptyNote: (l) => `Values, speech, and accumulated resources answer to ${l} (${PLANET_KL_HOUSE_MEANINGS[l]}).`,
    occupiedNote: (ps) => `Wealth & articulation shaped by ${ps.join(', ')} (${PLANET_KL_HOUSE_MEANINGS[ps[0]]}).`,
  },
  {
    offset: 3,
    label: '3rd · Valor & Craft',
    isNewlyAdded: true,
    emptyNote: (l) => `Courage, initiative, siblings, and hand-craft follow ${l}.`,
    occupiedNote: (ps) => `Bold drive, writing/skill, and sibling dynamics driven by ${ps.join(', ')}.`,
  },
  {
    offset: 4,
    label: '4th · Foundations & Home',
    isNewlyAdded: true,
    emptyNote: (l) => `Inner peace, property, and domestic roots flow through ${l}.`,
    occupiedNote: (ps) => `Home stability, vehicles, and real estate shaped by ${ps.join(', ')} (${PLANET_KL_HOUSE_MEANINGS[ps[0]]}).`,
  },
  {
    offset: 5,
    label: '5th · Intellect & Mantra',
    isNewlyAdded: false,
    emptyNote: (l) => `Strategic intellect, children, and mantra affinity channel through ${l}.`,
    occupiedNote: (ps) => `Sharp scholarship and creative legacy driven by ${ps.join(', ')}.`,
  },
  {
    offset: 6,
    label: '6th · Service & Resilience',
    isNewlyAdded: true,
    emptyNote: (l) => `Problem-solving, service discipline, and health routines answer to ${l}.`,
    occupiedNote: (ps) => `Competitive grit and healing/service load marked by ${ps.join(', ')}.`,
  },
  {
    offset: 7,
    label: '7th · Spouse & Alliances',
    isNewlyAdded: true,
    emptyNote: (l) => `Long-term partnership and public contracts operate through ${l}.`,
    occupiedNote: (ps) => `Partnership tone & spouse qualities colored by ${ps.join(', ')} (${PLANET_KL_HOUSE_MEANINGS[ps[0]]}).`,
  },
  {
    offset: 8,
    label: '8th · Depth & Renewal',
    isNewlyAdded: true,
    emptyNote: (l) => `Research depth, occult insight, and transformational resilience answer to ${l}.`,
    occupiedNote: (ps) => `Deep investigative capacity & renewal patterns shaped by ${ps.join(', ')}.`,
  },
  {
    offset: 9,
    label: '9th · Dharma & Guru',
    isNewlyAdded: false,
    emptyNote: (l) => `Higher dharma, mentors, and righteous fortune align with ${l}.`,
    occupiedNote: (ps) => `Spiritual guidance and Guru-lineage blessings anchored by ${ps.join(', ')}.`,
  },
  {
    offset: 10,
    label: '10th · Vocation & Status',
    isNewlyAdded: false,
    emptyNote: (l) => `Career expression flows through ${l}'s discipline (${PLANET_KL_HOUSE_MEANINGS[l]}).`,
    occupiedNote: (ps) => `Direct vocational stature driven by ${ps.join(', ')} (${PLANET_KL_HOUSE_MEANINGS[ps[0]]}).`,
  },
  {
    offset: 11,
    label: '11th · Gains & Networks',
    isNewlyAdded: true,
    emptyNote: (l) => `Income expansion, mentors, and social networks accrue via ${l}.`,
    occupiedNote: (ps) => `Recurring gains and influential alliances powered by ${ps.join(', ')}.`,
  },
  {
    offset: 12,
    label: '12th · Ishta & Release',
    isNewlyAdded: false,
    emptyNote: (l) => `Spiritual release and retreat inclinations guided by ${l}.`,
    occupiedNote: (ps) => `Ishta Devata / liberation focus illuminated by ${ps.join(', ')}.`,
  },
];

function compareSignStrengthBasic(
  signA: number,
  signB: number,
  planets: PlanetPosition[],
): { stronger: number; reason: string } {
  const occA = planets.filter((p) => p.signIndex === signA).length;
  const occB = planets.filter((p) => p.signIndex === signB).length;
  if (occA !== occB) {
    return occA > occB
      ? { stronger: signA, reason: `${SIGNS[signA].english} holds more planets (${occA} vs ${occB})` }
      : { stronger: signB, reason: `${SIGNS[signB].english} holds more planets (${occB} vs ${occA})` };
  }
  const modRank = (s: number) =>
    SIGNS[s].modality === 'dual' ? 3 : SIGNS[s].modality === 'fixed' ? 2 : 1;
  if (modRank(signA) !== modRank(signB)) {
    return modRank(signA) > modRank(signB)
      ? { stronger: signA, reason: `${SIGNS[signA].english} has stronger modality` }
      : { stronger: signB, reason: `${SIGNS[signB].english} has stronger modality` };
  }
  const lA = resolveJaiminiSignLord(signA, planets).lord;
  const lB = resolveJaiminiSignLord(signB, planets).lord;
  const pA = planets.find((p) => p.id === lA)?.degreeInSign ?? 0;
  const pB = planets.find((p) => p.id === lB)?.degreeInSign ?? 0;
  return pA >= pB
    ? { stronger: signA, reason: `${SIGNS[signA].english} lord (${lA}) is more advanced in degree` }
    : { stronger: signB, reason: `${SIGNS[signB].english} lord (${lB}) is more advanced in degree` };
}

/**
 * Sri Lagna (SL): Ascendant longitude + (elapsed fraction of Moon's Nakshatra × 360°).
 * Basis of Sudasa Dasha (Jaimini prosperity cycle).
 */
export function computeSriLagna(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
): JaiminiDerivedLagnaItem {
  const moon = planets.find((p) => p.id === 'Moon');
  const nakSpan = 360 / 27;
  const moonNak = moon ? getNakshatraInfo(moon.longitude) : null;
  const moonOffsetInNak = moon ? normalizeDegrees(moon.longitude) % nakSpan : 0;
  const elapsedFrac = moonOffsetInNak / nakSpan;
  const slLon = normalizeDegrees(ascendant.longitude + elapsedFrac * 360);
  const signIndex = Math.floor(slLon / 30) % 12;
  const degInSign = slLon % 30;
  const occupants = planets.filter((p) => p.signIndex === signIndex).map((p) => p.id);

  return {
    id: 'sri_lagna',
    name: 'Sri Lagna (SL)',
    longitude: Number(slLon.toFixed(4)),
    signIndex,
    signName: SIGNS[signIndex].english,
    degreeFormatted: formatDms(degInSign).formatted,
    houseFromLagna: getWholeSignHouse(signIndex, ascendant.signIndex),
    occupants,
    meaning: `Prosperity anchor derived from Moon's ${moonNak?.nakshatraName ?? 'natal'} nakshatra progress (${Math.round(elapsedFrac * 100)}%); initiates Jaimini Sudasa wealth cycle.`,
  };
}

/**
 * Paka Lagna (sign of Lagna lord) & Bhoga Lagna (Arudha projection of Paka from AL).
 */
export function computePakaAndBhogaLagna(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  jaimini: JaiminiResult,
): [JaiminiDerivedLagnaItem, JaiminiDerivedLagnaItem] {
  const lagnaLord = resolveJaiminiSignLord(ascendant.signIndex, planets).lord;
  const llPos = planets.find((p) => p.id === lagnaLord)!;
  const pakaSignIdx = llPos.signIndex;
  const pakaOcc = planets.filter((p) => p.signIndex === pakaSignIdx).map((p) => p.id);

  const al = jaimini.arudhaPadas.find((a) => a.code === 'AL');
  const alSignIdx = al?.padaSignIndex ?? ascendant.signIndex;
  const steps = (pakaSignIdx - ascendant.signIndex + 12) % 12;
  const bhogaSignIdx = (alSignIdx + steps) % 12;
  const bhogaOcc = planets.filter((p) => p.signIndex === bhogaSignIdx).map((p) => p.id);

  return [
    {
      id: 'paka_lagna',
      name: 'Paka Lagna',
      longitude: llPos.longitude,
      signIndex: pakaSignIdx,
      signName: SIGNS[pakaSignIdx].english,
      degreeFormatted: formatDms(llPos.degreeInSign).formatted,
      houseFromLagna: getWholeSignHouse(pakaSignIdx, ascendant.signIndex),
      occupants: pakaOcc,
      meaning: `Actual locus of physical vitality and lived experience (sign occupied by Lagna lord ${lagnaLord}).`,
    },
    {
      id: 'bhoga_lagna',
      name: 'Bhoga Lagna',
      longitude: null,
      signIndex: bhogaSignIdx,
      signName: SIGNS[bhogaSignIdx].english,
      degreeFormatted: 'Whole-Sign',
      houseFromLagna: getWholeSignHouse(bhogaSignIdx, ascendant.signIndex),
      occupants: bhogaOcc,
      meaning: `Projected enjoyment/material fruiting sign (${steps + 1}th from Arudha Lagna ${SIGNS[alSignIdx].english}, mirroring Lagna lord distance).`,
    },
  ];
}

/**
 * Brahma, Rudra & Maheswara longevity/resilience markers (Jaimini Sutras Ch. 2.1).
 * Framed strictly as vitality, transformation, and protective-balance markers — never fatalistic.
 */
export function computeBrahmaRudraMaheswara(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  jaimini: JaiminiResult,
): JaiminiTrinityMarker[] {
  const h1 = ascendant.signIndex;
  const h7 = (ascendant.signIndex + 6) % 12;
  const baseWin = compareSignStrengthBasic(h1, h7, planets);
  const refSign = baseWin.stronger;

  // 1. Brahma: strongest lord among 6th, 8th, 12th from stronger of Lagna/7th (preferring odd signs & non-Saturn/node)
  const dusthanaOffsets = [5, 7, 11];
  const brahmaCandidates: Array<{ planet: PlanetId; signIdx: number; score: number; house: number }> = [];
  for (const off of dusthanaOffsets) {
    const sIdx = (refSign + off) % 12;
    const lord = resolveJaiminiSignLord(sIdx, planets).lord;
    const pos = planets.find((p) => p.id === lord);
    if (!pos) continue;
    const isOdd = pos.signIndex % 2 === 0;
    const penalty = lord === 'Rahu' || lord === 'Ketu' ? -20 : lord === 'Saturn' ? -5 : 0;
    const score = (isOdd ? 15 : 5) + pos.degreeInSign * 0.4 + penalty;
    brahmaCandidates.push({ planet: lord, signIdx: pos.signIndex, score, house: off + 1 });
  }
  brahmaCandidates.sort((a, b) => b.score - a.score);
  const brahmaPick = brahmaCandidates[0] ?? {
    planet: 'Jupiter' as PlanetId,
    signIdx: planets.find((p) => p.id === 'Jupiter')?.signIndex ?? 0,
    house: 1,
  };
  const brahmaPos = planets.find((p) => p.id === brahmaPick.planet);

  // 2. Rudra: stronger of 2nd and 8th lords from stronger of Lagna/7th
  const s2 = (refSign + 1) % 12;
  const s8 = (refSign + 7) % 12;
  const l2 = resolveJaiminiSignLord(s2, planets).lord;
  const l8 = resolveJaiminiSignLord(s8, planets).lord;
  const p2 = planets.find((p) => p.id === l2);
  const p8 = planets.find((p) => p.id === l8);
  const rudraLord = (p2?.degreeInSign ?? 0) >= (p8?.degreeInSign ?? 0) ? l2 : l8;
  const rudraPos = planets.find((p) => p.id === rudraLord)!;

  // 3. Maheswara: 8th lord from Atmakaraka (substituting Rahu/Ketu rules if applicable)
  const ak = jaimini.charaKarakas[0];
  const akSignIdx = ak.signIndex;
  const eighthFromAk = (akSignIdx + 7) % 12;
  let maheswaraLord = resolveJaiminiSignLord(eighthFromAk, planets).lord;
  if (maheswaraLord === 'Rahu' || maheswaraLord === 'Ketu') {
    const twelfthFromAk = (akSignIdx + 11) % 12;
    maheswaraLord = SIGNS[twelfthFromAk].lord;
  }
  const maheswaraPos = planets.find((p) => p.id === maheswaraLord)!;

  return [
    {
      role: 'Brahma',
      planet: brahmaPick.planet,
      signIndex: brahmaPos?.signIndex ?? brahmaPick.signIdx,
      signName: SIGNS[brahmaPos?.signIndex ?? brahmaPick.signIdx].english,
      houseFromLagna: getWholeSignHouse(brahmaPos?.signIndex ?? brahmaPick.signIdx, ascendant.signIndex),
      ruleNote: `Strongest 6/8/12 lord from ${SIGNS[refSign].english} (initiates Sthira Dasha).`,
      guidance: 'Represents restorative vitality, structural renewal, and long-horizon resilience.',
    },
    {
      role: 'Rudra',
      planet: rudraLord,
      signIndex: rudraPos.signIndex,
      signName: rudraPos.signName,
      houseFromLagna: getWholeSignHouse(rudraPos.signIndex, ascendant.signIndex),
      ruleNote: `Stronger of 2nd (${l2}) & 8th (${l8}) lords from ${SIGNS[refSign].english}.`,
      guidance: 'Marks high-attention health/transformation cycles—best met with steady preventive care.',
    },
    {
      role: 'Maheswara',
      planet: maheswaraLord,
      signIndex: maheswaraPos.signIndex,
      signName: maheswaraPos.signName,
      houseFromLagna: getWholeSignHouse(maheswaraPos.signIndex, ascendant.signIndex),
      ruleNote: `8th lord from Atmakaraka ${ak.planet} (${SIGNS[akSignIdx].english} → ${SIGNS[eighthFromAk].english}).`,
      guidance: 'Indicates inner detachment, spiritual transformation, and deep karmic resets.',
    },
  ];
}

/**
 * Formal Jaimini Yogada / Maharaja Yogada / Kevala Yogada classification.
 */
export function evaluateJaiminiYogadas(params: {
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  jaimini: JaiminiResult;
  specialLagnas?: SpecialPointInfo[];
}): JaiminiYogadaEntry[] {
  const { ascendant, planets, jaimini, specialLagnas } = params;
  const hl = specialLagnas?.find((s) => s.id === 'hora_lagna');
  const gl = specialLagnas?.find((s) => s.id === 'ghatika_lagna');
  const al = jaimini.arudhaPadas.find((a) => a.code === 'AL');
  const ak = jaimini.charaKarakas[0];

  if (!hl && !gl) return [];

  const linksSign = (p: PlanetPosition, signIdx: number): boolean => {
    if (p.signIndex === signIdx) return true;
    if (SIGNS[signIdx].lord === p.id) return true;
    return getJaiminiRashiAspectTargets(p.signIndex).includes(signIdx);
  };

  const results: JaiminiYogadaEntry[] = [];
  for (const p of planets) {
    const hits: string[] = [];
    const hitJL = linksSign(p, ascendant.signIndex);
    const hitHL = hl ? linksSign(p, hl.signIndex) : false;
    const hitGL = gl ? linksSign(p, gl.signIndex) : false;
    const hitAL = al ? linksSign(p, al.padaSignIndex) : false;
    const hitAK = ak ? linksSign(p, ak.signIndex) || p.id === ak.planet : false;

    if (hitJL) hits.push('JL');
    if (hitHL) hits.push('HL');
    if (hitGL) hits.push('GL');
    if (hitAL) hits.push('AL');
    if (hitAK) hits.push('AK');

    const d9Link =
      hl &&
      gl &&
      p.navamshaSignIndex === ascendant.navamshaSignIndex &&
      (p.navamshaSignIndex === hl.signIndex || p.navamshaSignIndex === gl.signIndex);

    if (hitJL && hitHL && hitGL && (d9Link || (hitAL && hitAK))) {
      results.push({
        planet: p.id,
        tier: 'Kevala Yogada',
        linkedPoints: hits,
        connectionSummary: `${p.id} unifies ${hits.join(' + ')} across sign/lordship/Rashi Drishti.`,
        interpretation: 'Highest Jaimini Yogada class: rare self-sustaining capacity for prominence, wealth, and independent impact.',
      });
    } else if (hitJL && hitHL && hitGL) {
      results.push({
        planet: p.id,
        tier: 'Maharaja Yogada',
        linkedPoints: hits,
        connectionSummary: `${p.id} links JL + HL + GL${hitAL ? ' + AL' : ''}${hitAK ? ' + AK' : ''}.`,
        interpretation: 'Combines self (JL), prosperity (HL), and authority (GL) — supports major rises during its periods.',
      });
    } else if (hitJL && (hitHL || hitGL)) {
      results.push({
        planet: p.id,
        tier: 'Yogada',
        linkedPoints: hits,
        connectionSummary: `${p.id} connects JL with ${hitHL ? 'HL (wealth)' : ''}${hitHL && hitGL ? ' & ' : ''}${hitGL ? 'GL (authority)' : ''}.`,
        interpretation: hitHL
          ? 'Wealth Yogada: aligns personal effort with material flow and resource growth.'
          : 'Authority Yogada: aligns personal effort with leadership, recognition, and public trust.',
      });
    }
  }

  const tierRank: Record<JaiminiYogadaEntry['tier'], number> = {
    'Kevala Yogada': 3,
    'Maharaja Yogada': 2,
    Yogada: 1,
  };
  return results.sort((a, b) => tierRank[b.tier] - tierRank[a.tier]);
}

/**
 * Full 12-house readings counted from Karakamsha (D-9 Swamsha), explicitly covering
 * 2nd, 3rd, 4th, 6th, 7th, 8th, 9th, and 11th alongside 1st, 5th, 10th, and 12th.
 */
export function buildAllKarakamshaHouses(
  jaimini: JaiminiResult,
  planets: PlanetPosition[],
): JaiminiAllKarakamshaHouseItem[] {
  const klIdx = jaimini.karakamsha.karakamshaSignIndex;
  return KL_HOUSE_SPECS.map((spec) => {
    const signIndex = (klIdx + spec.offset - 1) % 12;
    const signLord = resolveJaiminiSignLord(signIndex, planets).lord;
    const planetsD9 = planets.filter((p) => p.navamshaSignIndex === signIndex).map((p) => p.id);
    const planetsD1 = planets.filter((p) => p.signIndex === signIndex).map((p) => p.id);
    return {
      houseOffset: spec.offset,
      label: spec.label,
      signIndex,
      signName: SIGNS[signIndex].english,
      signLord,
      planetsD9,
      planetsD1,
      isNewlyAdded: spec.isNewlyAdded,
      theme: planetsD9.length > 0 ? spec.occupiedNote(planetsD9) : spec.emptyNote(signLord),
    };
  });
}

export function buildJaiminiClassicalTools(params: {
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  jaimini: JaiminiResult;
  specialLagnas?: SpecialPointInfo[];
}): JaiminiClassicalToolsBundle {
  const { ascendant, planets, jaimini, specialLagnas } = params;
  const sriLagna = computeSriLagna(ascendant, planets);
  const [pakaLagna, bhogaLagna] = computePakaAndBhogaLagna(ascendant, planets, jaimini);
  const trinityMarkers = computeBrahmaRudraMaheswara(ascendant, planets, jaimini);
  const yogadas = evaluateJaiminiYogadas({ ascendant, planets, jaimini, specialLagnas });
  const allKarakamshaHouses = buildAllKarakamshaHouses(jaimini, planets);

  return {
    derivedLagnas: [sriLagna, pakaLagna, bhogaLagna],
    sriLagna,
    trinityMarkers,
    yogadas,
    allKarakamshaHouses,
  };
}
