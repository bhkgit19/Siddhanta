import type {
  ArudhaExceptionMode,
  AscendantInfo,
  JaiminiArudhaPada,
  JaiminiArgalaEntry,
  JaiminiCharaKaraka,
  JaiminiKarakaScheme,
  JaiminiKarakamshaInfo,
  JaiminiResult,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';
import { SIGNS, formatDms, getWholeSignHouse } from './parashari.ts';

/**
 * Dual-lord strength resolver for Scorpio (Mars/Ketu) and Aquarius (Saturn/Rahu)
 * per Jaimini Sutras & BPHS Ch. 32 / 46.
 */
export function resolveJaiminiSignLord(
  signIndex: number,
  planets: PlanetPosition[],
): { lord: PlanetId; reason: string } {
  if (signIndex !== 7 && signIndex !== 10) {
    const lord = SIGNS[signIndex].lord;
    return { lord, reason: `Sole lord of ${SIGNS[signIndex].english}` };
  }

  const [primaryId, coLordId]: [PlanetId, PlanetId] =
    signIndex === 7 ? ['Mars', 'Ketu'] : ['Saturn', 'Rahu'];
  const p1 = planets.find((p) => p.id === primaryId)!;
  const p2 = planets.find((p) => p.id === coLordId)!;

  const p1InOwn = p1.signIndex === signIndex;
  const p2InOwn = p2.signIndex === signIndex;
  if (p1InOwn && !p2InOwn) {
    return { lord: coLordId, reason: `${primaryId} occupies own sign; ${coLordId} acts as lord` };
  }
  if (p2InOwn && !p1InOwn) {
    return { lord: primaryId, reason: `${coLordId} occupies own sign; ${primaryId} acts as lord` };
  }

  const occ1 = planets.filter((p) => p.signIndex === p1.signIndex).length;
  const occ2 = planets.filter((p) => p.signIndex === p2.signIndex).length;
  if (occ1 !== occ2) {
    const win = occ1 > occ2 ? primaryId : coLordId;
    return {
      lord: win,
      reason: `${win} is conjoined with more planets (${Math.max(occ1, occ2)} vs ${Math.min(occ1, occ2)})`,
    };
  }

  const modScore = (s: number) =>
    SIGNS[s].modality === 'dual' ? 3 : SIGNS[s].modality === 'fixed' ? 2 : 1;
  if (modScore(p1.signIndex) !== modScore(p2.signIndex)) {
    const win = modScore(p1.signIndex) > modScore(p2.signIndex) ? primaryId : coLordId;
    return { lord: win, reason: `${win} occupies a stronger modality sign` };
  }

  const win = p1.degreeInSign >= p2.degreeInSign ? primaryId : coLordId;
  return { lord: win, reason: `${win} has higher degree advancement within its sign` };
}

/**
 * Jaimini Rashi Drishti (Sign Aspects) per Jaimini Sutras Ch. 1.1:
 * - Movable signs aspect all Fixed signs except the adjacent Fixed sign.
 * - Fixed signs aspect all Movable signs except the adjacent Movable sign.
 * - Dual signs aspect all other Dual signs.
 */
export function getJaiminiRashiAspectTargets(signIndex: number): number[] {
  const mod = SIGNS[signIndex].modality;
  const targets: number[] = [];
  if (mod === 'movable') {
    const adjNext = (signIndex + 1) % 12;
    for (let s = 0; s < 12; s++) {
      if (SIGNS[s].modality === 'fixed' && s !== adjNext) {
        targets.push(s);
      }
    }
  } else if (mod === 'fixed') {
    const adjPrev = (signIndex + 11) % 12;
    for (let s = 0; s < 12; s++) {
      if (SIGNS[s].modality === 'movable' && s !== adjPrev) {
        targets.push(s);
      }
    }
  } else {
    for (let s = 0; s < 12; s++) {
      if (SIGNS[s].modality === 'dual' && s !== signIndex) {
        targets.push(s);
      }
    }
  }
  return targets;
}

const SEVEN_KARAKA_ROLES: Array<{
  code: JaiminiCharaKaraka['code'];
  title: string;
  signification: string;
}> = [
  { code: 'AK', title: 'Atmakaraka', signification: 'Soul, self, overarching life direction' },
  { code: 'AmK', title: 'Amatyakaraka', signification: 'Career, counsel, livelihood, advisors' },
  { code: 'BK', title: 'Bhratrikaraka', signification: 'Siblings, courage, mentors, guru' },
  { code: 'MK', title: 'Matrikaraka', signification: 'Mother, home, education, emotional peace' },
  { code: 'PK', title: 'Putrakaraka', signification: 'Children, intelligence, creative legacy' },
  { code: 'GK', title: 'Gnatikaraka', signification: 'Rivals, obstacles, disease, litigation' },
  { code: 'DK', title: 'Darakaraka', signification: 'Spouse, business partners, unions' },
];

const EIGHT_KARAKA_ROLES: Array<{
  code: JaiminiCharaKaraka['code'];
  title: string;
  signification: string;
}> = [
  { code: 'AK', title: 'Atmakaraka', signification: 'Soul, self, overarching life direction' },
  { code: 'AmK', title: 'Amatyakaraka', signification: 'Career, counsel, livelihood, advisors' },
  { code: 'BK', title: 'Bhratrikaraka', signification: 'Siblings, courage, mentors, guru' },
  { code: 'MK', title: 'Matrikaraka', signification: 'Mother, home, education, emotional peace' },
  { code: 'PiK', title: 'Pitrikaraka', signification: 'Father, lineage, authority figures' },
  { code: 'PK', title: 'Putrakaraka', signification: 'Children, intelligence, creative legacy' },
  { code: 'GK', title: 'Gnatikaraka', signification: 'Rivals, obstacles, disease, litigation' },
  { code: 'DK', title: 'Darakaraka', signification: 'Spouse, business partners, unions' },
];

const KARAKAMSHA_PLANET_THEMES: Record<PlanetId, string> = {
  Sun: 'Public service, administration, authority, or leadership roles',
  Moon: 'Public interaction, caregiving, hospitality, or maritime/fluid trades',
  Mars: 'Engineering, metallurgy, defense, surgery, or decisive executive work',
  Mercury: 'Commerce, writing, mathematics, analytics, or scholarly communication',
  Jupiter: 'Philosophy, law, teaching, priesthood, or institutional advisory',
  Venus: 'Arts, diplomacy, design, luxury goods, or political patronage',
  Saturn: 'Traditional institutions, long-horizon craft, labor, or austere discipline',
  Rahu: 'Foreign systems, electronics/mechanics, unconventional research, or diplomacy',
  Ketu: 'Mathematics, spiritual inquiry, liberation (Moksha), or precision craft',
};

const ARUDHA_LABELS: Array<{ house: number; code: string; name: string }> = [
  { house: 1, code: 'AL', name: 'Arudha Lagna (Image & Status)' },
  { house: 2, code: 'A2', name: 'Dhana Pada (Resources)' },
  { house: 3, code: 'A3', name: 'Vikrama Pada (Initiative & Siblings)' },
  { house: 4, code: 'A4', name: 'Matri / Sukha Pada (Home & Assets)' },
  { house: 5, code: 'A5', name: 'Mantra Pada (Intellect & Legacy)' },
  { house: 6, code: 'A6', name: 'Roga / Shatru Pada (Rivals & Service)' },
  { house: 7, code: 'A7', name: 'Dara Pada (Partnerships & Trade)' },
  { house: 8, code: 'A8', name: 'Mrityu Pada (Vulnerability & Research)' },
  { house: 9, code: 'A9', name: 'Bhagya Pada (Fortune & Mentors)' },
  { house: 10, code: 'A10', name: 'Rajya / Karma Pada (Vocation)' },
  { house: 11, code: 'A11', name: 'Labha Pada (Gains & Networks)' },
  { house: 12, code: 'UL', name: 'Upapada Lagna (Marriage & Commitment)' },
];

/**
 * Compute Argala and Virodhargala (obstruction) acting on any target sign index (0..11).
 * Per Jaimini Sutras Ch. 1.1 & BPHS Ch. 31:
 *  - Primary Argalas: 2nd (obstructed by 12th), 4th (obstructed by 10th), 11th (obstructed by 3rd)
 *  - Secondary Argala: 5th (obstructed by 9th)
 *  - Special Malefic Argala: 3rd (only malefics qualify, no standard single obstruction)
 */
const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu']);

const EXALT_SIGNS: Partial<Record<PlanetId, number>> = {
  Sun: 0,
  Moon: 1,
  Mars: 9,
  Mercury: 5,
  Jupiter: 3,
  Venus: 11,
  Saturn: 6,
};

const DEBIL_SIGNS: Partial<Record<PlanetId, number>> = {
  Sun: 6,
  Moon: 7,
  Mars: 3,
  Mercury: 11,
  Jupiter: 9,
  Venus: 5,
  Saturn: 0,
};

const OWN_SIGNS: Partial<Record<PlanetId, number[]>> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
};

/** Classical Sthira Karakas used when exact-degree ties occur in Chara Karakas (Jaimini Sutras 1.1.11–18). */
const STHIRA_KARAKA_MAP: Record<JaiminiCharaKaraka['code'], PlanetId> = {
  AK: 'Sun',
  AmK: 'Mercury',
  BK: 'Mars',
  MK: 'Moon',
  PiK: 'Sun',
  PK: 'Jupiter',
  GK: 'Saturn',
  DK: 'Venus',
};

export function getPlanetArgalaWeight(p: { id: PlanetId; signIndex: number }): {
  weight: number;
  dignityTag: string;
  isBenefic: boolean;
} {
  let weight = 1.0;
  let dignityTag = 'neutral';
  if (EXALT_SIGNS[p.id] === p.signIndex) {
    weight = 1.6;
    dignityTag = 'exalted';
  } else if (OWN_SIGNS[p.id]?.includes(p.signIndex)) {
    weight = 1.35;
    dignityTag = 'own sign';
  } else if (DEBIL_SIGNS[p.id] === p.signIndex) {
    weight = 0.65;
    dignityTag = 'debilitated';
  }
  return {
    weight: Number(weight.toFixed(2)),
    dignityTag,
    isBenefic: NATURAL_BENEFICS.has(p.id),
  };
}

/**
 * Compute Argala and Virodhargala (obstruction) acting on any target sign index (0..11),
 * including Shubha (benefic) vs. Papa (malefic) classification and planetary dignity weighting.
 * Per Jaimini Sutras Ch. 1.1 & BPHS Ch. 31:
 *  - Primary Argalas: 2nd (obstructed by 12th), 4th (obstructed by 10th), 11th (obstructed by 3rd)
 *  - Secondary Argala: 5th (obstructed by 9th)
 *  - Special Malefic Argala: 3rd (only malefics qualify, no standard single obstruction)
 */
export function computeArgalaForSign(
  referenceSignIndex: number,
  planets: Array<{ id: PlanetId; signIndex: number }>,
): JaiminiArgalaEntry[] {
  const planetObjsInSign = (sIdx: number) => planets.filter((p) => p.signIndex === sIdx);

  const pairs: Array<{
    argalaHouseOffset: number;
    obstructionHouseOffset: number | null;
    argalaType: JaiminiArgalaEntry['argalaType'];
    label: string;
    maleficOnly?: boolean;
  }> = [
    {
      argalaHouseOffset: 2,
      obstructionHouseOffset: 12,
      argalaType: 'Primary (Dhana)',
      label: '2nd House Argala (Sustenance & Wealth)',
    },
    {
      argalaHouseOffset: 4,
      obstructionHouseOffset: 10,
      argalaType: 'Primary (Sukha)',
      label: '4th House Argala (Foundation & Comfort)',
    },
    {
      argalaHouseOffset: 11,
      obstructionHouseOffset: 3,
      argalaType: 'Primary (Labha)',
      label: '11th House Argala (Gains & Amplification)',
    },
    {
      argalaHouseOffset: 5,
      obstructionHouseOffset: 9,
      argalaType: 'Secondary (Putra)',
      label: '5th House Argala (Intellect & Following)',
    },
    {
      argalaHouseOffset: 3,
      obstructionHouseOffset: null,
      argalaType: 'Special Malefic (Viparita)',
      label: '3rd House Special Malefic Argala (3+ malefics)',
      maleficOnly: true,
    },
  ];

  return pairs.map((cfg) => {
    const argSign = (referenceSignIndex + cfg.argalaHouseOffset - 1) % 12;
    const rawArgObjs = planetObjsInSign(argSign);
    const argObjs = cfg.maleficOnly
      ? rawArgObjs.filter((p) => NATURAL_MALEFICS.has(p.id))
      : rawArgObjs;
    const argPlanets = argObjs.map((p) => p.id);

    const obsSign =
      cfg.obstructionHouseOffset !== null
        ? (referenceSignIndex + cfg.obstructionHouseOffset - 1) % 12
        : null;
    const obsObjs = obsSign !== null ? planetObjsInSign(obsSign) : [];
    const obsPlanets = obsObjs.map((p) => p.id);

    // Shubha vs. Papa nature & dignity-weighted totals
    const argMeta = argObjs.map((p) => ({ id: p.id, ...getPlanetArgalaWeight(p) }));
    const obsMeta = obsObjs.map((p) => ({ id: p.id, ...getPlanetArgalaWeight(p) }));

    const argalaWeight = Number(argMeta.reduce((s, m) => s + m.weight, 0).toFixed(2));
    const obstructionWeight = Number(obsMeta.reduce((s, m) => s + m.weight, 0).toFixed(2));
    const netWeight = Number((argalaWeight - obstructionWeight).toFixed(2));

    const benCount = argMeta.filter((m) => m.isBenefic).length;
    const malCount = argMeta.length - benCount;
    const argalaNature: JaiminiArgalaEntry['argalaNature'] =
      argMeta.length === 0
        ? 'None'
        : benCount > 0 && malCount === 0
          ? 'Shubha'
          : malCount > 0 && benCount === 0
            ? 'Papa'
            : 'Mixed';

    const dignityNotes = [
      ...argMeta
        .filter((m) => m.dignityTag !== 'neutral')
        .map((m) => `${m.id} (${m.dignityTag}, wt ${m.weight})`),
      ...obsMeta
        .filter((m) => m.dignityTag !== 'neutral')
        .map((m) => `Virodha ${m.id} (${m.dignityTag}, wt ${m.weight})`),
    ];

    const natureTag = argalaNature === 'None' ? '' : `${argalaNature} `;
    let status: JaiminiArgalaEntry['status'];
    let verdictNote: string;

    if (cfg.maleficOnly) {
      if (argPlanets.length >= 3) {
        status = 'Unobstructed';
        verdictNote = `Active Viparita ${natureTag}Argala: ${argPlanets.length} malefics (wt ${argalaWeight}) in 3rd from reference (${SIGNS[argSign].english}).`;
      } else if (argPlanets.length > 0) {
        status = 'Inactive';
        verdictNote = `Only ${argPlanets.length} malefic(s) in 3rd (${argPlanets.join(', ')}); BPHS requires 3+ malefics for special 3rd-house Argala.`;
      } else {
        status = 'Inactive';
        verdictNote = `No natural malefics in 3rd from reference (${SIGNS[argSign].english}).`;
      }
    } else if (argPlanets.length === 0) {
      status = 'Inactive';
      verdictNote = `No planets occupy the ${cfg.argalaHouseOffset}th sign (${SIGNS[argSign].english}).`;
    } else if (obsPlanets.length === 0) {
      status = 'Unobstructed';
      verdictNote = `Unobstructed ${natureTag}Argala by ${argPlanets.join(', ')} (wt ${argalaWeight}, ${SIGNS[argSign].english}); opposing ${cfg.obstructionHouseOffset}th sign is empty.`;
    } else if (argalaWeight - obstructionWeight > 0.05) {
      status = 'Net Active';
      verdictNote = `${natureTag}Argala (${argPlanets.join(', ')}, wt ${argalaWeight}) outweighs Virodhargala (${obsPlanets.join(', ')}, wt ${obstructionWeight}) — net active (${netWeight >= 0 ? '+' : ''}${netWeight}).`;
    } else if (Math.abs(argalaWeight - obstructionWeight) <= 0.05) {
      status = 'Balanced / Neutralized';
      verdictNote = `Balanced weight (${argalaWeight} vs ${obstructionWeight}): ${argPlanets.join(', ')} countered by ${obsPlanets.join(', ')}.`;
    } else {
      status = 'Obstructed';
      verdictNote = `Obstructed: Virodhargala (${obsPlanets.join(', ')}, wt ${obstructionWeight}) outweighs ${natureTag}Argala (${argPlanets.join(', ')}, wt ${argalaWeight}).`;
    }

    if (dignityNotes.length > 0 && status !== 'Inactive') {
      verdictNote += ` Dignity: ${dignityNotes.join(', ')}.`;
    }

    return {
      argalaHouseOffset: cfg.argalaHouseOffset,
      argalaSignIndex: argSign,
      argalaSignName: SIGNS[argSign].english,
      argalaPlanets: argPlanets,
      obstructionHouseOffset: cfg.obstructionHouseOffset,
      obstructionSignIndex: obsSign,
      obstructionSignName: obsSign !== null ? SIGNS[obsSign].english : null,
      obstructionPlanets: obsPlanets,
      argalaType: cfg.argalaType,
      label: cfg.label,
      status,
      verdictNote,
      argalaNature,
      argalaWeight,
      obstructionWeight,
      netWeight,
      dignityNotes,
    };
  });
}

/**
 * Full deterministic Jaimini System analysis:
 * - 7 or 8 Chara Karakas
 * - 12 Arudha Padas (AL..A11, UL) with configurable BPHS 1st/7th exception
 * - Karakamsha & Swamsha (Atmakaraka in D-9 projected onto D-1 & D-9)
 * - Rashi Drishti (Sign Aspects) & Argala/Virodhargala across all 12 signs
 */
export function computeJaiminiAnalysis(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  karakaScheme: JaiminiKarakaScheme = 'seven',
  arudhaExceptionMode: ArudhaExceptionMode = 'bphs_standard',
): JaiminiResult {
  // 1. Chara Karakas
  const eligibleIds: PlanetId[] =
    karakaScheme === 'eight'
      ? ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu']
      : ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

  const rankedCandidates = eligibleIds
    .map((pid) => {
      const p = planets.find((x) => x.id === pid)!;
      // Rahu moves retrograde, so its Chara Karaka advancement is measured from 30° backwards (30° - degreeInSign)
      const effectiveDeg = pid === 'Rahu' ? Number((30 - p.degreeInSign).toFixed(6)) : p.degreeInSign;
      return {
        planet: p,
        effectiveDeg,
        note: pid === 'Rahu' ? 'Rahu measured 30° − degree (retrograde advancement)' : 'Direct sign degree',
      };
    })
    .sort((a, b) => b.effectiveDeg - a.effectiveDeg);

  const roleTable = karakaScheme === 'eight' ? EIGHT_KARAKA_ROLES : SEVEN_KARAKA_ROLES;
  const charaKarakaTieNotes: string[] = [];

  // Sort with deterministic tie-breaker: effective degree → higher raw arc-second → dignity weight
  rankedCandidates.sort((a, b) => {
    const diff = b.effectiveDeg - a.effectiveDeg;
    if (Math.abs(diff) > 1e-6) return diff;
    return getPlanetArgalaWeight(b.planet).weight - getPlanetArgalaWeight(a.planet).weight;
  });

  const charaKarakas: JaiminiCharaKaraka[] = rankedCandidates.map((item, idx) => {
    const role = roleTable[idx];
    const prev = idx > 0 ? rankedCandidates[idx - 1] : null;
    const next = idx + 1 < rankedCandidates.length ? rankedCandidates[idx + 1] : null;
    const tiedPrev = prev && Math.abs(prev.effectiveDeg - item.effectiveDeg) < 0.0005;
    const tiedNext = next && Math.abs(next.effectiveDeg - item.effectiveDeg) < 0.0005;
    let tieBreakNote: string | null = null;
    let sthiraKarakaSubstitute: PlanetId | null = null;

    if (tiedPrev || tiedNext) {
      const partner = tiedPrev ? prev! : next!;
      sthiraKarakaSubstitute = STHIRA_KARAKA_MAP[role.code];
      tieBreakNote = `Exact/near-exact degree tie with ${partner.planet.id} (${item.effectiveDeg.toFixed(4)}° vs ${partner.effectiveDeg.toFixed(4)}°); classical Sthira Karaka backup for ${role.code} is ${sthiraKarakaSubstitute}.`;
      if (tiedPrev) {
        charaKarakaTieNotes.push(
          `${prev!.planet.id} & ${item.planet.id} tied near ${item.effectiveDeg.toFixed(4)}° (${roleTable[idx - 1].code}/${role.code}); Sthira substitute ${sthiraKarakaSubstitute}.`,
        );
      }
    }

    return {
      code: role.code,
      title: role.title,
      signification: role.signification,
      planet: item.planet.id,
      signIndex: item.planet.signIndex,
      signName: item.planet.signName,
      navamshaSignIndex: item.planet.navamshaSignIndex,
      navamshaSignName: item.planet.navamshaSignName,
      rawDegreeInSign: item.planet.degreeInSign,
      effectiveDegree: item.effectiveDeg,
      effectiveDegreeFormatted: formatDms(item.effectiveDeg).formatted,
      note: item.note,
      tieBreakNote,
      sthiraKarakaSubstitute,
    };
  });

  // 2. Arudha Padas (A1/AL .. A12/UL)
  const arudhaPadas: JaiminiArudhaPada[] = ARUDHA_LABELS.map((meta) => {
    const houseSignIdx = (ascendant.signIndex + meta.house - 1) % 12;
    const { lord, reason } = resolveJaiminiSignLord(houseSignIdx, planets);
    const lordPos = planets.find((p) => p.id === lord)!;

    // Count signs inclusively from house sign to lord's sign (0..11 steps)
    const steps = (lordPos.signIndex - houseSignIdx + 12) % 12;
    let padaSignIdx = (lordPos.signIndex + steps) % 12;
    let exceptionApplied = false;
    let exceptionNote: string | null = null;

    if (arudhaExceptionMode === 'bphs_standard') {
      const relFromHouse = (padaSignIdx - houseSignIdx + 12) % 12; // 0 = same sign (1st), 6 = 7th sign
      if (relFromHouse === 0 || relFromHouse === 6) {
        const beforeName = SIGNS[padaSignIdx].english;
        padaSignIdx = (padaSignIdx + 9) % 12; // 10th from that sign
        exceptionApplied = true;
        exceptionNote = `BPHS 1st/7th exception: raw pada in ${beforeName} (${relFromHouse === 0 ? 'same sign' : '7th from house'}) shifted 10th to ${SIGNS[padaSignIdx].english}.`;
      }
    }

    const padaHouseFromLagna = getWholeSignHouse(padaSignIdx, ascendant.signIndex);
    const occupants = planets.filter((p) => p.signIndex === padaSignIdx).map((p) => p.id);

    return {
      house: meta.house,
      code: meta.code,
      name: meta.name,
      houseSignIndex: houseSignIdx,
      houseSignName: SIGNS[houseSignIdx].english,
      lord,
      lordSelectionNote: reason,
      lordSignIndex: lordPos.signIndex,
      lordSignName: lordPos.signName,
      distanceSigns: steps + 1,
      padaSignIndex: padaSignIdx,
      padaSignName: SIGNS[padaSignIdx].english,
      padaHouseFromLagna,
      occupants,
      exceptionApplied,
      exceptionNote,
    };
  });

  // 3. Karakamsha & Swamsha
  const ak = charaKarakas[0];
  const karakamshaSignIdx = ak.navamshaSignIndex;
  const karakamshaHouseInD1 = getWholeSignHouse(karakamshaSignIdx, ascendant.signIndex);
  const planetsInKarakamshaD9 = planets
    .filter((p) => p.navamshaSignIndex === karakamshaSignIdx)
    .map((p) => p.id);
  const planetsInKarakamshaD1 = planets
    .filter((p) => p.signIndex === karakamshaSignIdx)
    .map((p) => p.id);
  const aspectingSignsD1 = getJaiminiRashiAspectTargets(karakamshaSignIdx);
  const aspectingPlanetsD1 = planets
    .filter((p) => aspectingSignsD1.includes(p.signIndex))
    .map((p) => p.id);

  // Planets in 12th from Karakamsha in D-9 (Ishta Devata / liberation indicators per Jaimini Sutras)
  const twelfthFromKlSign = (karakamshaSignIdx + 11) % 12;
  const planetsIn12thFromKlD9 = planets
    .filter((p) => p.navamshaSignIndex === twelfthFromKlSign)
    .map((p) => p.id);

  const significations: string[] = [
    `Atmakaraka ${ak.planet} in ${ak.navamshaSignName} Navamsha (${KARAKAMSHA_PLANET_THEMES[ak.planet]}).`,
  ];
  if (planetsInKarakamshaD9.filter((p) => p !== ak.planet).length > 0) {
    const others = planetsInKarakamshaD9.filter((p) => p !== ak.planet);
    significations.push(
      `Co-occupants in D-9 Swamsha (${others.join(', ')}): ${others.map((p) => KARAKAMSHA_PLANET_THEMES[p].split(',')[0]).join('; ')}.`,
    );
  }
  if (planetsIn12thFromKlD9.length > 0) {
    significations.push(
      `12th from Swamsha (${SIGNS[twelfthFromKlSign].english}) holds ${planetsIn12thFromKlD9.join(', ')} (Jaimini Sutras 1.2.72–79 spiritual inclination indicator).`,
    );
  } else {
    significations.push(
      `12th from Swamsha (${SIGNS[twelfthFromKlSign].english}) is unoccupied; ruled by ${SIGNS[twelfthFromKlSign].lord}.`,
    );
  }

  const karakamsha: JaiminiKarakamshaInfo = {
    atmakaraka: ak.planet,
    karakamshaSignIndex: karakamshaSignIdx,
    karakamshaSignName: SIGNS[karakamshaSignIdx].english,
    karakamshaHouseInD1,
    planetsInKarakamshaD9,
    planetsInKarakamshaD1,
    aspectingPlanetsD1,
    twelfthFromKarakamshaSignName: SIGNS[twelfthFromKlSign].english,
    planetsIn12thFromKarakamshaD9: planetsIn12thFromKlD9,
    significations,
    citation: 'Jaimini Sutras Ch. 1.2 & BPHS Ch. 33 (Karakamsha / Swamsha)',
  };

  // 4. Rashi Drishti table (all 12 signs)
  const rashiDrishti = SIGNS.map((s) => {
    const targets = getJaiminiRashiAspectTargets(s.index);
    return {
      signIndex: s.index,
      signName: s.english,
      modality: s.modality,
      aspectingSigns: targets.map((t) => SIGNS[t].english),
      occupants: planets.filter((p) => p.signIndex === s.index).map((p) => p.id),
    };
  });

  // 5. Argala computed for every sign (0..11) so UI can inspect Lagna, AL, Karakamsha, or any house instantaneously
  const argalaBySign: Record<number, JaiminiArgalaEntry[]> = {};
  for (let s = 0; s < 12; s++) {
    argalaBySign[s] = computeArgalaForSign(s, planets);
  }

  return {
    karakaScheme,
    arudhaExceptionMode,
    charaKarakas,
    arudhaPadas,
    karakamsha,
    rashiDrishti,
    argalaBySign,
    charaKarakaTieNotes,
    citation:
      karakaScheme === 'eight'
        ? 'Jaimini Sutras Ch. 1 & BPHS Ch. 31–33 (8-Karaka Scheme incl. Rahu)'
        : 'Jaimini Sutras Ch. 1 & BPHS Ch. 31–33 (7-Karaka K.N. Rao Scheme)',
  };
}

export interface KarakamshaTransitActivation {
  atmakaraka: PlanetId;
  karakamshaSignName: string;
  scoreDelta: number; // -4..+12
  hasStrongActivation: boolean;
  signals: string[];
  summary: string;
}

/**
 * Evaluates transit Jupiter & Saturn activation relative to Karakamsha (KL,
 * the D-9 sign of the Atmakaraka) and the Atmakaraka's natal D-1 sign.
 * Also considers domain-relevant houses counted from Karakamsha:
 *  - career_promotion: H10, H11
 *  - marriage_partnership: H7
 *  - wealth_finance: H2, H11
 *  - health_vitality: H1, H6, H8
 *  - property_home: H4
 *  - education_travel_spiritual: H9, H12
 */
export function evaluateKarakamshaTransitActivation(params: {
  karakamsha: JaiminiKarakamshaInfo;
  atmakarakaNatalSignIndex: number | null;
  jupiterTransitSignIndex: number;
  saturnTransitSignIndex: number;
  domainId?: string;
}): KarakamshaTransitActivation {
  const {
    karakamsha,
    atmakarakaNatalSignIndex,
    jupiterTransitSignIndex,
    saturnTransitSignIndex,
    domainId,
  } = params;

  const klIdx = karakamsha.karakamshaSignIndex;
  const klName = karakamsha.karakamshaSignName;
  const ak = karakamsha.atmakaraka;
  const signals: string[] = [];
  let delta = 0;

  const klRashiAspects = getJaiminiRashiAspectTargets(klIdx);
  const jupFromKl = getWholeSignHouse(jupiterTransitSignIndex, klIdx);
  const satFromKl = getWholeSignHouse(saturnTransitSignIndex, klIdx);

  // Jupiter activating Karakamsha
  if (jupFromKl === 1) {
    delta += 6;
    signals.push(`Jupiter transits Karakamsha (${klName})`);
  } else if (jupFromKl === 5 || jupFromKl === 9 || jupFromKl === 7) {
    delta += 4;
    signals.push(`Jupiter in H${jupFromKl} from Karakamsha (${klName})`);
  } else if (klRashiAspects.includes(jupiterTransitSignIndex)) {
    delta += 3;
    signals.push(`Jupiter Rashi-aspects Karakamsha (${klName})`);
  }

  // Saturn activating Karakamsha (focused commitment or maturation)
  if (satFromKl === 1 || satFromKl === 7) {
    delta += 2;
    signals.push(`Saturn marks H${satFromKl} from Karakamsha (${klName})`);
  } else if (klRashiAspects.includes(saturnTransitSignIndex)) {
    delta += 2;
    signals.push(`Saturn Rashi-aspects Karakamsha (${klName})`);
  }

  // Domain-specific Karakamsha house activation
  const domainKlHouses: Record<string, number[]> = {
    career_promotion: [10, 11],
    career: [10, 11],
    marriage_partnership: [7],
    marriage: [7],
    wealth_finance: [2, 11],
    wealth: [2, 11],
    health_vitality: [1, 6, 8],
    health: [1, 6, 8],
    property_home: [4],
    property: [4],
    education_travel_spiritual: [9, 12],
    spiritual: [9, 12],
    education: [4, 5, 9],
  };
  const relevantKlHouses = domainId ? domainKlHouses[domainId] ?? [] : [];
  if (relevantKlHouses.includes(jupFromKl)) {
    delta += 3;
    signals.push(`Jupiter activates H${jupFromKl} from KL (domain house)`);
  }
  if (relevantKlHouses.includes(satFromKl)) {
    // Health H6/H8 under Saturn acts as vigilance pressure; other houses bring structured manifestation
    if ((domainId === 'health_vitality' || domainId === 'health') && (satFromKl === 6 || satFromKl === 8)) {
      delta -= 3;
      signals.push(`Saturn crosses H${satFromKl} from KL (health vigilance)`);
    } else {
      delta += 2;
      signals.push(`Saturn structures H${satFromKl} from KL`);
    }
  }

  // Transit Jupiter/Saturn over Atmakaraka's natal D-1 sign
  if (atmakarakaNatalSignIndex !== null) {
    if (jupiterTransitSignIndex === atmakarakaNatalSignIndex) {
      delta += 4;
      signals.push(`Jupiter transits AK (${ak}) natal sign`);
    }
    if (saturnTransitSignIndex === atmakarakaNatalSignIndex) {
      delta += 1;
      signals.push(`Saturn transits AK (${ak}) natal sign`);
    }
  }

  const scoreDelta = Math.max(-4, Math.min(12, delta));
  const summary =
    signals.length > 0
      ? `AK/KL (${ak} → ${klName}): ${signals.slice(0, 2).join('; ')}`
      : `AK/KL (${ak} → ${klName}): No direct Jupiter/Saturn activation`;

  return {
    atmakaraka: ak,
    karakamshaSignName: klName,
    scoreDelta,
    hasStrongActivation: scoreDelta >= 5,
    signals,
    summary,
  };
}

export interface CharaKarakaReplacementEvent {
  primaryRole: JaiminiCharaKaraka['code'];
  replacedRole: JaiminiCharaKaraka['code'];
  primaryPlanet: PlanetId;
  tiedPlanet: PlanetId;
  degreeGapDeg: number;
  sthiraSubstitute: PlanetId;
  note: string;
  citation: string;
}

/**
 * Detects classical Jaimini Chara Karaka tie/replacement events where two ranked
 * karakas lie within `tieThresholdDeg` (default 0.05° / 3 arcminutes) inside their signs.
 * Documents both the primary/replaced role pair and the Sthira Karaka substitute.
 */
export function detectCharaKarakaReplacements(
  charaKarakas: JaiminiCharaKaraka[],
  karakaScheme: JaiminiKarakaScheme = 'seven',
  tieThresholdDeg: number = 0.05,
): CharaKarakaReplacementEvent[] {
  const events: CharaKarakaReplacementEvent[] = [];
  for (let i = 1; i < charaKarakas.length; i += 1) {
    const prev = charaKarakas[i - 1];
    const curr = charaKarakas[i];
    const gap = Math.abs(prev.effectiveDegree - curr.effectiveDegree);
    if (gap <= tieThresholdDeg) {
      const sthiraSub = STHIRA_KARAKA_MAP[curr.code];
      events.push({
        primaryRole: prev.code,
        replacedRole: curr.code,
        primaryPlanet: prev.planet,
        tiedPlanet: curr.planet,
        degreeGapDeg: Number(gap.toFixed(4)),
        sthiraSubstitute: sthiraSub,
        note: `${prev.planet} (${prev.code}) and ${curr.planet} (${curr.code}) tie within ${(gap * 60).toFixed(1)}′ (${karakaScheme}-karaka scheme); ${curr.code} shifts to classical replacement / Sthira Karaka ${sthiraSub}.`,
        citation: 'Jaimini Upadesha Sutras 1.1.11–18 (Chara Karaka Tie & Sthira Replacement)',
      });
    }
  }
  return events;
}
