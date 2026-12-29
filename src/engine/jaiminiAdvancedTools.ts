import type {
  AscendantInfo,
  JaiminiArudhaPada,
  JaiminiResult,
  PlanetId,
  PlanetPosition,
  SpecialPointInfo,
} from '../shared/types.ts';
import { SIGNS, formatDms, getWholeSignHouse, normalizeDegrees } from './parashari.ts';
import { computeVargaPlacement } from './vargas.ts';
import {
  computeArgalaForSign,
  getJaiminiRashiAspectTargets,
  getPlanetArgalaWeight,
  resolveJaiminiSignLord,
} from './jaimini.ts';

// ============================================================================
// TYPES
// ============================================================================

export type JaiminiRegionalVariantId = 'kn_rao' | 'pvr_narasimha_rao' | 'santhanam_rath';

export interface DivisionalArudhaEntry {
  code: string;
  label: string;
  houseNumber: number;
  padaSignIndex: number;
  padaSignName: string;
  houseFromVargaLagna: number;
  occupants: PlanetId[];
  exceptionApplied: boolean;
}

export interface DivisionalArudhaChart {
  varga: 'D9' | 'D10' | 'D7';
  title: string;
  vargaLagnaSignIndex: number;
  vargaLagnaSignName: string;
  keyPadas: DivisionalArudhaEntry[];
}

export interface UlSequenceItem {
  label: string;
  houseFromUl: number;
  signIndex: number;
  signName: string;
  signLord: PlanetId;
  occupants: PlanetId[];
  nature: 'Supportive' | 'Mixed' | 'Watchful';
  guidance: string;
}

export interface DivisionalArudhaAndUlBundle {
  charts: DivisionalArudhaChart[];
  ulSequence: UlSequenceItem[];
}

export interface JaiminiRegionalVariantComparison {
  id: JaiminiRegionalVariantId;
  name: string;
  authorNote: string;
  scorpioLord: PlanetId;
  scorpioReason: string;
  aquariusLord: PlanetId;
  aquariusReason: string;
  antardashaDirectionRule: string;
  mdDurationNote: string;
  activeMdLordShift: string | null;
}

export interface JaiminiExtendedRashiDashaItem {
  id: 'pada' | 'navamsha' | 'lagnamsaka' | 'yogardha' | 'varnada' | 'kendraadi';
  name: string;
  focus: string;
  startingSign: string;
  directionNote: string;
  activeMdSign: string | null;
  activeAdSign: string | null;
  activeRange: string | null;
  houseFromLagna: number | null;
  interpretation: string;
  citation: string;
}

export interface LongevityPairItem {
  id: 'lagna_8th' | 'moon_saturn' | 'lagna_hl';
  pairLabel: string;
  firstMember: string;
  firstModality: 'Movable' | 'Fixed' | 'Dual';
  secondMember: string;
  secondModality: 'Movable' | 'Fixed' | 'Dual';
  resilienceBand: 'Purna (Broad Endurance)' | 'Madhya (Balanced Pacing)' | 'Alpa (Conserve & Buffer)';
  interpretation: string;
}

export interface ThreePairAyurdayaBundle {
  pairs: LongevityPairItem[];
  consensusBand: 'Purna (Broad Endurance)' | 'Madhya (Balanced Pacing)' | 'Alpa (Conserve & Buffer)';
  kakshaAdjustment: 'Vriddhi (Supportive Expansion)' | 'Balanced' | 'Hrasa (Mindful Conservation)';
  kakshaReasons: string[];
  ethicalNote: string;
}

export interface BirthTimeSensitiveLagnaItem {
  id: 'pranapada' | 'vighatika' | 'kunda';
  name: string;
  longitude: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  houseFromLagna: number;
  rectificationStatus: 'Aligned' | 'Neutral' | 'Check Birth Time';
  rectificationNote: string;
}

export interface DivisionalArgalaItem {
  varga: 'D9' | 'D10';
  targetLabel: string;
  signName: string;
  netWeight: number;
  dominantNature: 'Shubha' | 'Papa' | 'Mixed' | 'None';
  highlights: string[];
}

export interface KarakaSwamshaMiniLagna {
  code: 'AmK' | 'DK' | 'PK';
  roleLabel: string;
  planet: PlanetId;
  d9SignIndex: number;
  d9SignName: string;
  keyHouses: Array<{
    offset: 1 | 5 | 9 | 10;
    label: string;
    signName: string;
    occupants: PlanetId[];
  }>;
  summary: string;
}

export interface ArudhaRashiDrishtiLink {
  fromCode: string;
  fromSign: string;
  toCode: string;
  toSign: string;
  relationship: string;
}

export interface ExtendedKarakaArgalaBundle {
  divisionalArgala: DivisionalArgalaItem[];
  karakaSwamshas: KarakaSwamshaMiniLagna[];
  arudhaDrishtiMatrix: ArudhaRashiDrishtiLink[];
}

export interface KarakaCascadeRow {
  rank: number;
  code7: string;
  planet7: string;
  code8: string;
  planet8: string;
  degreeLabel: string;
  shifted: boolean;
  note: string;
}

export interface CharaKarakaTieCascadeBundle {
  hasTie: boolean;
  summary: string;
  sthiraSubstitutions: string[];
  cascadeRows: KarakaCascadeRow[];
}

export interface JaiminiAdvancedToolsBundle {
  divisionalArudhas: DivisionalArudhaAndUlBundle;
  extraRashiDashas6: JaiminiExtendedRashiDashaItem[];
  longevityPairs: ThreePairAyurdayaBundle;
  birthTimeLagnas: BirthTimeSensitiveLagnaItem[];
  regionalVariants: JaiminiRegionalVariantComparison[];
  extendedKarakaArgala: ExtendedKarakaArgalaBundle;
  karakaTieCascade: CharaKarakaTieCascadeBundle;
}

// ============================================================================
// HELPERS
// ============================================================================

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Sun', 'Rahu', 'Ketu']);
const VISHAMAPADA = new Set<number>([0, 1, 2, 6, 7, 8]); // Odd-footed signs

const SEVEN_ROLES = ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK'];
const EIGHT_ROLES = ['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK'];
const STHIRA_SUB: Record<string, PlanetId> = {
  AK: 'Sun',
  AmK: 'Mercury',
  BK: 'Mars',
  MK: 'Moon',
  PiK: 'Sun',
  PK: 'Jupiter',
  GK: 'Mars',
  DK: 'Venus',
};

const CHARA_YEARS_FALLBACK: Record<number, number> = {
  0: 7, 1: 8, 2: 9, 3: 7, 4: 8, 5: 9, 6: 7, 7: 8, 8: 9, 9: 7, 10: 8, 11: 9,
};

function modalityOf(signIdx: number): 'Movable' | 'Fixed' | 'Dual' {
  const m = ((signIdx % 3) + 3) % 3;
  return m === 0 ? 'Movable' : m === 1 ? 'Fixed' : 'Dual';
}

function resolveSimpleLordInVarga(
  signIdx: number,
  vargaSignByPlanet: Map<PlanetId, number>,
): PlanetId {
  if (signIdx === 7) {
    const m = vargaSignByPlanet.get('Mars') ?? 0;
    const k = vargaSignByPlanet.get('Ketu') ?? 0;
    const mCount = [...vargaSignByPlanet.values()].filter((s) => s === m).length;
    const kCount = [...vargaSignByPlanet.values()].filter((s) => s === k).length;
    return kCount > mCount ? 'Ketu' : 'Mars';
  }
  if (signIdx === 10) {
    const s = vargaSignByPlanet.get('Saturn') ?? 0;
    const r = vargaSignByPlanet.get('Rahu') ?? 0;
    const sCount = [...vargaSignByPlanet.values()].filter((x) => x === s).length;
    const rCount = [...vargaSignByPlanet.values()].filter((x) => x === r).length;
    return rCount > sCount ? 'Rahu' : 'Saturn';
  }
  return SIGNS[signIdx].lord;
}

function compareSignStrength(a: number, b: number, planets: PlanetPosition[]): number {
  const pa = planets.filter((p) => p.signIndex === a);
  const pb = planets.filter((p) => p.signIndex === b);
  if (pa.length !== pb.length) return pa.length > pb.length ? a : b;
  const wa = pa.reduce((s, p) => s + getPlanetArgalaWeight({ id: p.id, signIndex: p.signIndex }).weight, 0);
  const wb = pb.reduce((s, p) => s + getPlanetArgalaWeight({ id: p.id, signIndex: p.signIndex }).weight, 0);
  if (Math.abs(wa - wb) > 0.01) return wa > wb ? a : b;
  return a;
}

function addDaysIso(ms: number, days: number): string {
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10);
}

function findActiveInSequence(
  birthMs: number,
  targetMs: number,
  seq: number[],
  durations: number[],
): { mdSignIdx: number; adSignIdx: number; range: string } | null {
  if (!Number.isFinite(birthMs) || !Number.isFinite(targetMs) || targetMs < birthMs) return null;
  const yrMs = 365.2425 * 86_400_000;
  let cursor = birthMs;
  for (let cycle = 0; cycle < 2; cycle++) {
    for (let i = 0; i < seq.length; i++) {
      const dur = Math.max(1, durations[i % durations.length]);
      const end = cursor + dur * yrMs;
      if (targetMs >= cursor && targetMs < end) {
        const mdSignIdx = seq[i];
        const frac = (targetMs - cursor) / (end - cursor);
        const adStep = Math.min(11, Math.floor(frac * 12));
        const adDir = VISHAMAPADA.has(mdSignIdx) ? 1 : -1;
        const adSignIdx = (mdSignIdx + adDir * adStep + 120) % 12;
        return {
          mdSignIdx,
          adSignIdx,
          range: `${addDaysIso(cursor, 0)} → ${addDaysIso(end, 0)}`,
        };
      }
      cursor = end;
    }
  }
  return null;
}

function computeCharaDuration(signIdx: number, planets: PlanetPosition[]): number {
  const lord = resolveJaiminiSignLord(signIdx, planets).lord;
  const lp = planets.find((p) => p.id === lord);
  if (!lp) return CHARA_YEARS_FALLBACK[signIdx] ?? 7;
  const isOdd = signIdx % 2 === 0;
  const dist = isOdd
    ? (lp.signIndex - signIdx + 12) % 12
    : (signIdx - lp.signIndex + 12) % 12;
  const years = dist === 0 ? 12 : dist;
  return Math.max(1, Math.min(12, years));
}

// ============================================================================
// 1. DIVISIONAL ARUDHAS (D-9 / D-10 / D-7) & 2ND / 8TH-FROM-UL
// ============================================================================

export function computeDivisionalArudhasAndUlSequence(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  jaimini: JaiminiResult,
): DivisionalArudhaAndUlBundle {
  const specs: Array<{ varga: 'D9' | 'D10' | 'D7'; title: string; houses: Array<{ h: number; code: string; label: string }> }> = [
    {
      varga: 'D9',
      title: 'Navamsha (D-9) Arudhas',
      houses: [
        { h: 1, code: 'AL₉', label: 'D-9 Self Image' },
        { h: 7, code: 'A7₉', label: 'Partnership' },
        { h: 9, code: 'A9₉', label: 'Dharma / Fortune' },
        { h: 10, code: 'A10₉', label: 'Dharmic Vocation' },
        { h: 12, code: 'UL₉', label: 'D-9 Upapada' },
      ],
    },
    {
      varga: 'D10',
      title: 'Dashamsha (D-10) Arudhas',
      houses: [
        { h: 1, code: 'AL₁₀', label: 'Career Brand' },
        { h: 2, code: 'A2₁₀', label: 'Earned Income' },
        { h: 6, code: 'A6₁₀', label: 'Workplace Rivals' },
        { h: 10, code: 'A10₁₀', label: 'Authority / Status' },
        { h: 11, code: 'A11₁₀', label: 'Career Gains' },
      ],
    },
    {
      varga: 'D7',
      title: 'Saptamsha (D-7) Arudhas',
      houses: [
        { h: 1, code: 'AL₇', label: 'Creative Presence' },
        { h: 5, code: 'A5₇', label: 'Progeny / Craft' },
        { h: 7, code: 'A7₇', label: 'Co-creation' },
        { h: 9, code: 'A9₇', label: 'Lineage / Grace' },
      ],
    },
  ];

  const charts: DivisionalArudhaChart[] = specs.map((spec) => {
    const vargaLagnaIdx = computeVargaPlacement(ascendant.longitude, spec.varga, 'bphs_standard').signIndex;
    const pMap = new Map<PlanetId, number>();
    for (const p of planets) {
      pMap.set(p.id, computeVargaPlacement(p.longitude, spec.varga, 'bphs_standard').signIndex);
    }

    const keyPadas: DivisionalArudhaEntry[] = spec.houses.map(({ h, code, label }) => {
      const hSign = (vargaLagnaIdx + h - 1) % 12;
      const lord = resolveSimpleLordInVarga(hSign, pMap);
      const lSign = pMap.get(lord) ?? hSign;
      const dist = (lSign - hSign + 12) % 12;
      let padaIdx = (lSign + dist) % 12;
      let exceptionApplied = false;
      // Classical exception: pada landing in 1st or 7th from the house jumps to the 10th from itself
      if (padaIdx === hSign || padaIdx === (hSign + 6) % 12) {
        padaIdx = (padaIdx + 9) % 12;
        exceptionApplied = true;
      }
      const occupants = planets.filter((p) => pMap.get(p.id) === padaIdx).map((p) => p.id);
      return {
        code,
        label,
        houseNumber: h,
        padaSignIndex: padaIdx,
        padaSignName: SIGNS[padaIdx].english,
        houseFromVargaLagna: getWholeSignHouse(padaIdx, vargaLagnaIdx),
        occupants,
        exceptionApplied,
      };
    });

    return {
      varga: spec.varga,
      title: spec.title,
      vargaLagnaSignIndex: vargaLagnaIdx,
      vargaLagnaSignName: SIGNS[vargaLagnaIdx].english,
      keyPadas,
    };
  });

  // 2nd from UL & 8th-from-UL sequence checks (non-fatalistic multi-union / partnership resilience)
  const ul = jaimini.arudhaPadas.find((a) => a.code === 'UL');
  const ulIdx = ul?.padaSignIndex ?? (ascendant.signIndex + 11) % 12;
  const sequenceDefs = [
    { offset: 2, label: '2nd from UL (Sustenance of Union)' },
    { offset: 8, label: '8th from UL (Next-Stage / Transformation Anchor)' },
    { offset: 3, label: '3rd from UL (8th from 8th — Renewal Pattern)' },
  ];

  const ulSequence: UlSequenceItem[] = sequenceDefs.map(({ offset, label }) => {
    const sIdx = (ulIdx + offset - 1) % 12;
    const lord = resolveJaiminiSignLord(sIdx, planets).lord;
    const occ = planets.filter((p) => p.signIndex === sIdx).map((p) => p.id);
    const hasBen = occ.some((p) => NATURAL_BENEFICS.has(p));
    const hasMal = occ.some((p) => NATURAL_MALEFICS.has(p));
    const nature: UlSequenceItem['nature'] =
      hasBen && !hasMal ? 'Supportive' : hasMal && !hasBen ? 'Watchful' : 'Mixed';
    const guidance =
      offset === 2
        ? nature === 'Supportive'
          ? 'Benefic influence sustains continuity, warmth, and shared material stability in partnership.'
          : nature === 'Watchful'
            ? 'Malefic tone asks for steady communication, shared routines, and patience to protect the bond.'
            : occ.length === 0
              ? `Unoccupied; continuity rests on ${lord}'s strength, dignity, and aspects.`
              : 'Blended forces encourage balancing candor with conscious nurturing.'
        : offset === 8
          ? `Indicates deeper transitions or subsequent committed chapters (lord ${lord}); constructive flexibility supports long-term renewal.`
          : `Shows adaptability and independent growth within or beyond partnership phases (lord ${lord}).`;

    return {
      label,
      houseFromUl: offset,
      signIndex: sIdx,
      signName: SIGNS[sIdx].english,
      signLord: lord,
      occupants: occ,
      nature,
      guidance,
    };
  });

  return { charts, ulSequence };
}

// ============================================================================
// 2. SIX ADDITIONAL JAIMINI RASHI DASHAS
// ============================================================================

export function computeAdditionalJaiminiDashas(params: {
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  specialLagnas?: SpecialPointInfo[];
  birthUtcIso?: string | null;
  targetDateIso?: string | null;
}): JaiminiExtendedRashiDashaItem[] {
  const { ascendant, planets, specialLagnas, birthUtcIso, targetDateIso } = params;
  const lagna = ascendant.signIndex;
  const birthMs = birthUtcIso ? Date.parse(birthUtcIso) : NaN;
  const targetMs = targetDateIso ? Date.parse(`${targetDateIso}T12:00:00Z`) : Date.now();
  const canDate = Number.isFinite(birthMs) && Number.isFinite(targetMs) && targetMs >= birthMs;

  const d9Lagna = computeVargaPlacement(ascendant.longitude, 'D9', 'bphs_standard').signIndex;
  const varnadaPt = specialLagnas?.find((s) => s.id === 'varnada_lagna');
  const varnadaSign = varnadaPt?.signIndex ?? (lagna + 9) % 12;

  const build = (cfg: {
    id: JaiminiExtendedRashiDashaItem['id'];
    name: string;
    focus: string;
    seq: number[];
    durations: number[];
    dirNote: string;
    citation: string;
    describe: (mdSign: number, h: number) => string;
  }): JaiminiExtendedRashiDashaItem => {
    const hit = canDate ? findActiveInSequence(birthMs, targetMs, cfg.seq, cfg.durations) : null;
    const mdHouse = hit ? getWholeSignHouse(hit.mdSignIdx, lagna) : null;
    return {
      id: cfg.id,
      name: cfg.name,
      focus: cfg.focus,
      startingSign: SIGNS[cfg.seq[0]].english,
      directionNote: cfg.dirNote,
      activeMdSign: hit ? SIGNS[hit.mdSignIdx].english : null,
      activeAdSign: hit ? SIGNS[hit.adSignIdx].english : null,
      activeRange: hit?.range ?? null,
      houseFromLagna: mdHouse,
      interpretation:
        hit && mdHouse !== null
          ? cfg.describe(hit.mdSignIdx, mdHouse)
          : `Begins at ${SIGNS[cfg.seq[0]].english} (${cfg.dirNote}); active period tracks from birth timestamp.`,
      citation: cfg.citation,
    };
  };

  // 1. Pada Dasha (Padakrama — from Lagna/7th stronger, Chara durations, jumps by Arudha rhythm)
  const padaStart = compareSignStrength(lagna, (lagna + 6) % 12, planets);
  const padaDir = VISHAMAPADA.has(padaStart) ? 1 : -1;
  const padaSeq = Array.from({ length: 12 }, (_, i) => (padaStart + padaDir * i + 120) % 12);
  const padaDur = padaSeq.map((s) => computeCharaDuration(s, planets));

  // 2. Navamsha Dasha (fixed 9y per sign starting from D-9 Lagna)
  const navDir = d9Lagna % 2 === 0 ? 1 : -1;
  const navSeq = Array.from({ length: 12 }, (_, i) => (d9Lagna + navDir * i + 120) % 12);
  const navDur = navSeq.map(() => 9);

  // 3. Lagnamsaka Dasha (D-1 Lagna vs D-9 Lagna blended Chara sequence)
  const lagnamsakaStart = compareSignStrength(lagna, d9Lagna, planets);
  const laDir = VISHAMAPADA.has(lagnamsakaStart) ? 1 : -1;
  const laSeq = Array.from({ length: 12 }, (_, i) => (lagnamsakaStart + laDir * i + 120) % 12);
  const laDur = laSeq.map((s) => computeCharaDuration(s, planets));

  // 4. Yogardha Dasha (average of Chara & Sthira durations, from stronger of 1st/7th)
  const yStart = compareSignStrength(lagna, (lagna + 6) % 12, planets);
  const yDir = yStart % 2 === 0 ? 1 : -1;
  const ySeq = Array.from({ length: 12 }, (_, i) => (yStart + yDir * i + 120) % 12);
  const yDur = ySeq.map((s) => {
    const charaY = computeCharaDuration(s, planets);
    const sthiraY = s % 3 === 0 ? 7 : s % 3 === 1 ? 8 : 9;
    return Math.max(1, Math.round((charaY + sthiraY) / 2));
  });

  // 5. Varnada Dasha (social vocation / status cycle starting from Varnada Lagna)
  const vDir = varnadaSign % 2 === 0 ? 1 : -1;
  const vSeq = Array.from({ length: 12 }, (_, i) => (varnadaSign + vDir * i + 120) % 12);
  const vDur = vSeq.map((s) => computeCharaDuration(s, planets));

  // 6. Kendraadi Rashi Dasha (Kendras → Panaparas → Apoklimas from stronger of H1/H7)
  const kStart = compareSignStrength(lagna, (lagna + 6) % 12, planets);
  const kDir = kStart % 2 === 0 ? 1 : -1;
  const kOffsets = [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11];
  const kSeq = kOffsets.map((o) => (kStart + kDir * o + 120) % 12);
  const kDur = kSeq.map((s) => computeCharaDuration(s, planets));

  return [
    build({
      id: 'pada',
      name: 'Pada Dasha (Padakrama)',
      focus: 'External Image & Manifestation',
      seq: padaSeq,
      durations: padaDur,
      dirNote: padaDir === 1 ? 'Direct' : 'Reverse',
      citation: 'Jaimini Sutras Ch. 2 / K.N. Rao',
      describe: (md, h) =>
        `${SIGNS[md].english} (H${h}) directs public visibility, tangible outcomes, and how surroundings respond to your choices.`,
    }),
    build({
      id: 'navamsha',
      name: 'Navamsha Dasha',
      focus: 'Inner Dharma & Maturation (9y/sign)',
      seq: navSeq,
      durations: navDur,
      dirNote: navDir === 1 ? 'Direct' : 'Reverse',
      citation: 'Jaimini Sutras / Classical',
      describe: (md, h) =>
        `${SIGNS[md].english} (H${h}) highlights inner growth, relationship dharma, and long-term fruits ripening across nine-year arcs.`,
    }),
    build({
      id: 'lagnamsaka',
      name: 'Lagnamsaka Dasha',
      focus: 'D-1 & D-9 Identity Synthesis',
      seq: laSeq,
      durations: laDur,
      dirNote: laDir === 1 ? 'Direct' : 'Reverse',
      citation: 'Jaimini Upadesha',
      describe: (md, h) =>
        `${SIGNS[md].english} (H${h}) bridges physical circumstances (D-1) with deeper life direction (D-9).`,
    }),
    build({
      id: 'yogardha',
      name: 'Yogardha Dasha',
      focus: 'Blended Chara–Sthira Timing',
      seq: ySeq,
      durations: yDur,
      dirNote: yDir === 1 ? 'Direct' : 'Reverse',
      citation: 'Jaimini Sutras / S. Rath',
      describe: (md, h) =>
        `${SIGNS[md].english} (H${h}) averages movable Chara and fixed Sthira durations for balanced milestone timing.`,
    }),
    build({
      id: 'varnada',
      name: 'Varnada Dasha',
      focus: 'Vocation, Authority & Social Role',
      seq: vSeq,
      durations: vDur,
      dirNote: vDir === 1 ? 'Direct' : 'Reverse',
      citation: 'BPHS / Jaimini Varnada',
      describe: (md, h) =>
        `${SIGNS[md].english} (H${h}) activates vocational alignment, reputation, and professional network dynamics.`,
    }),
    build({
      id: 'kendraadi',
      name: 'Kendraadi Rashi Dasha',
      focus: 'Action → Growth → Release Sequence',
      seq: kSeq,
      durations: kDur,
      dirNote: kDir === 1 ? 'Direct' : 'Reverse',
      citation: 'BPHS / Narasimha Rao',
      describe: (md, h) =>
        `${SIGNS[md].english} (H${h}) steps through Kendras, Panaparas, and Apoklimas to pace action and consolidation.`,
    }),
  ];
}

// ============================================================================
// 3. THREE-PAIR AYURDAYA (NON-FATALISTIC RESILIENCE BANDS) & KAKSHA HRASA/VRIDDHI
// ============================================================================

function pairBand(m1: 'Movable' | 'Fixed' | 'Dual', m2: 'Movable' | 'Fixed' | 'Dual'): LongevityPairItem['resilienceBand'] {
  if (m1 === 'Movable' && m2 === 'Movable') return 'Purna (Broad Endurance)';
  if (m1 === 'Fixed' && m2 === 'Fixed') return 'Alpa (Conserve & Buffer)';
  if (m1 === 'Dual' && m2 === 'Dual') return 'Madhya (Balanced Pacing)';
  if ((m1 === 'Fixed' && m2 === 'Dual') || (m1 === 'Dual' && m2 === 'Fixed')) return 'Purna (Broad Endurance)';
  if ((m1 === 'Movable' && m2 === 'Fixed') || (m1 === 'Fixed' && m2 === 'Movable')) return 'Madhya (Balanced Pacing)';
  return 'Alpa (Conserve & Buffer)';
}

export function computeThreePairAyurdayaAndKaksha(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  specialLagnas?: SpecialPointInfo[],
): ThreePairAyurdayaBundle {
  const lLord = resolveJaiminiSignLord(ascendant.signIndex, planets).lord;
  const h8Sign = (ascendant.signIndex + 7) % 12;
  const eLord = resolveJaiminiSignLord(h8Sign, planets).lord;

  const lPos = planets.find((p) => p.id === lLord);
  const ePos = planets.find((p) => p.id === eLord);
  const moonPos = planets.find((p) => p.id === 'Moon');
  const satPos = planets.find((p) => p.id === 'Saturn');
  const hlSign = specialLagnas?.find((s) => s.id === 'hora_lagna')?.signIndex ?? ascendant.signIndex;

  const makePair = (
    id: LongevityPairItem['id'],
    pairLabel: string,
    firstMember: string,
    s1: number,
    secondMember: string,
    s2: number,
  ): LongevityPairItem => {
    const m1 = modalityOf(s1);
    const m2 = modalityOf(s2);
    const band = pairBand(m1, m2);
    return {
      id,
      pairLabel,
      firstMember,
      firstModality: m1,
      secondMember,
      secondModality: m2,
      resilienceBand: band,
      interpretation:
        band.startsWith('Purna')
          ? `${m1} + ${m2} pairing points to broad constitutional stamina and steady recovery habits.`
          : band.startsWith('Madhya')
            ? `${m1} + ${m2} pairing favors balanced work–rest rhythm and preventive care during heavy transits.`
            : `${m1} + ${m2} pairing rewards deliberate energy budgeting, sleep regularity, and proactive wellness buffering.`,
    };
  };

  const pairs: LongevityPairItem[] = [
    makePair(
      'lagna_8th',
      'Lagna Lord & 8th Lord',
      `${lLord} (${SIGNS[lPos?.signIndex ?? ascendant.signIndex].english})`,
      lPos?.signIndex ?? ascendant.signIndex,
      `${eLord} (${SIGNS[ePos?.signIndex ?? h8Sign].english})`,
      ePos?.signIndex ?? h8Sign,
    ),
    makePair(
      'moon_saturn',
      'Moon & Saturn',
      `Moon (${SIGNS[moonPos?.signIndex ?? 0].english})`,
      moonPos?.signIndex ?? 0,
      `Saturn (${SIGNS[satPos?.signIndex ?? 9].english})`,
      satPos?.signIndex ?? 9,
    ),
    makePair(
      'lagna_hl',
      'Janma Lagna & Hora Lagna',
      `Lagna (${SIGNS[ascendant.signIndex].english})`,
      ascendant.signIndex,
      `HL (${SIGNS[hlSign].english})`,
      hlSign,
    ),
  ];

  const counts = new Map<LongevityPairItem['resilienceBand'], number>();
  for (const p of pairs) counts.set(p.resilienceBand, (counts.get(p.resilienceBand) ?? 0) + 1);
  const consensusBand =
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Madhya (Balanced Pacing)';

  // Kaksha Hrasa / Vriddhi classical adjustment cues
  let shift = 0;
  const kakshaReasons: string[] = [];
  const jup = planets.find((p) => p.id === 'Jupiter');
  const sat = planets.find((p) => p.id === 'Saturn');
  if (jup) {
    const jh = getWholeSignHouse(jup.signIndex, ascendant.signIndex);
    if ([1, 5, 7, 9, 10].includes(jh)) {
      shift += 1;
      kakshaReasons.push(`Jupiter in H${jh} (Kendra/Trikona) supports Kaksha Vriddhi (protective buffering).`);
    }
  }
  if (lPos) {
    const w = getPlanetArgalaWeight({ id: lPos.id, signIndex: lPos.signIndex });
    if (w.weight >= 1.35) {
      shift += 1;
      kakshaReasons.push(`Lagna lord ${lPos.id} is strong (${w.dignityTag}) — reinforces vitality reserves.`);
    } else if (w.weight <= 0.7) {
      shift -= 1;
      kakshaReasons.push(`Lagna lord ${lPos.id} is in ${w.dignityTag} — suggests mindful conservation (Kaksha Hrasa cue).`);
    }
  }
  if (sat) {
    const sh = getWholeSignHouse(sat.signIndex, ascendant.signIndex);
    if (sh === 1 || sh === 8) {
      shift += 0; // Saturn in 8th classically stabilizes endurance; in 1st asks steady pacing
      kakshaReasons.push(`Saturn in H${sh} emphasizes disciplined routines and long-haul pacing.`);
    }
  }
  if (kakshaReasons.length === 0) {
    kakshaReasons.push('No strong Kaksha shift triggers; baseline balanced pacing applies.');
  }

  const kakshaAdjustment: ThreePairAyurdayaBundle['kakshaAdjustment'] =
    shift > 0
      ? 'Vriddhi (Supportive Expansion)'
      : shift < 0
        ? 'Hrasa (Mindful Conservation)'
        : 'Balanced';

  return {
    pairs,
    consensusBand,
    kakshaAdjustment,
    kakshaReasons,
    ethicalNote:
      'Classical three-pair resilience bands describe pacing and self-care priorities only — never lifespan limits or fatalistic predictions.',
  };
}

// ============================================================================
// 4. BIRTH-TIME-SENSITIVE LAGNAS: PRANAPADA, VIGHATIKA & KUNDA
// ============================================================================

export function computeBirthTimeSensitiveLagnas(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  specialLagnas?: SpecialPointInfo[],
): BirthTimeSensitiveLagnaItem[] {
  const sun = planets.find((p) => p.id === 'Sun');
  const moon = planets.find((p) => p.id === 'Moon');
  const bhavaPt = specialLagnas?.find((s) => s.id === 'bhava_lagna');

  // Recover elapsed ghatis from sunrise using Bhava Lagna rate (6° per ghati) if available
  const sunLon = sun?.longitude ?? 0;
  const ghatis = bhavaPt
    ? normalizeDegrees(bhavaPt.longitude - sunLon) / 6
    : ((ascendant.longitude - sunLon + 360) % 360) / 15;

  // Pranapada Lagna (BPHS / Jaimini): 1 ghati = 15°×4=60 palas; advances 4 signs per ghati (2.5 palas/sign)
  const sunMod = modalityOf(sun?.signIndex ?? 0);
  const sunOffset = sunMod === 'Movable' ? 0 : sunMod === 'Fixed' ? 240 : 120;
  const pranapadaLon = normalizeDegrees(sunLon + sunOffset + ghatis * 120);
  const ppSign = Math.floor(pranapadaLon / 30) % 12;
  const ppHouse = getWholeSignHouse(ppSign, ascendant.signIndex);
  const ppMoonHouse = moon ? getWholeSignHouse(ppSign, moon.signIndex) : 0;
  const ppAligned = [1, 5, 7, 9].includes(ppHouse) || [1, 5, 7, 9].includes(ppMoonHouse);

  // Vighatika Lagna: 1 ghati = 60 vighatis; advances 1° per 2 vighatis = 30° per ghati = 1.25°/min
  const vighatikaLon = normalizeDegrees(ascendant.longitude + ghatis * 30);
  const vigSign = Math.floor(vighatikaLon / 30) % 12;

  // Kunda (BPHS rectification anchor): Ascendant × 81 mod 360°
  const kundaLon = normalizeDegrees(ascendant.longitude * 81);
  const kundaSign = Math.floor(kundaLon / 30) % 12;
  const moonNakIdx = moon ? Math.floor(normalizeDegrees(moon.longitude) / (360 / 27)) : 0;
  const kundaNakIdx = Math.floor(kundaLon / (360 / 27));
  const kundaDist = Math.abs(moonNakIdx - kundaNakIdx) % 9;
  const kundaAligned = kundaDist === 0;

  return [
    {
      id: 'pranapada',
      name: 'Pranapada Lagna (PP)',
      longitude: Number(pranapadaLon.toFixed(4)),
      signIndex: ppSign,
      signName: SIGNS[ppSign].english,
      degreeFormatted: formatDms(pranapadaLon % 30).formatted,
      houseFromLagna: ppHouse,
      rectificationStatus: ppAligned ? 'Aligned' : 'Check Birth Time',
      rectificationNote: ppAligned
        ? `Trine/7th aligned with natal Lagna (H${ppHouse}) or Moon (H${ppMoonHouse}) — classic Jaimini birth-time confirmation.`
        : `H${ppHouse} from Lagna & H${ppMoonHouse} from Moon — outside trinal/7th band; verify birth time ±few minutes in BTR.`,
    },
    {
      id: 'vighatika',
      name: 'Vighatika Lagna (VL₂)',
      longitude: Number(vighatikaLon.toFixed(4)),
      signIndex: vigSign,
      signName: SIGNS[vigSign].english,
      degreeFormatted: formatDms(vighatikaLon % 30).formatted,
      houseFromLagna: getWholeSignHouse(vigSign, ascendant.signIndex),
      rectificationStatus: 'Neutral',
      rectificationNote:
        'Rapid micro-timing anchor shifting ~1.25° per minute of birth time; used in fine-second BTR comparisons.',
    },
    {
      id: 'kunda',
      name: 'Kunda (81× Ascendant)',
      longitude: Number(kundaLon.toFixed(4)),
      signIndex: kundaSign,
      signName: SIGNS[kundaSign].english,
      degreeFormatted: formatDms(kundaLon % 30).formatted,
      houseFromLagna: getWholeSignHouse(kundaSign, ascendant.signIndex),
      rectificationStatus: kundaAligned ? 'Aligned' : 'Neutral',
      rectificationNote: kundaAligned
        ? 'Trinal nakshatra harmony with natal Moon — traditional BPHS/Jaimini birth-time check passes.'
        : 'Outside same-trine nakshatra from Moon; sensitivity check for sub-minute rectification.',
    },
  ];
}

// ============================================================================
// 5. REGIONAL CHARA / NARAYANA VARIANTS
// ============================================================================

export function computeRegionalDashaVariants(
  planets: PlanetPosition[],
  activeCharaMdSignName?: string | null,
): JaiminiRegionalVariantComparison[] {
  const scRes = resolveJaiminiSignLord(7, planets);
  const aqRes = resolveJaiminiSignLord(10, planets);

  const mdIdx = activeCharaMdSignName
    ? SIGNS.findIndex((s) => s.english.toLowerCase() === activeCharaMdSignName.toLowerCase())
    : -1;

  const shiftLabel = (scLord: PlanetId, aqLord: PlanetId): string | null => {
    if (mdIdx === 7) return `Active Scorpio MD → ${scLord}`;
    if (mdIdx === 10) return `Active Aquarius MD → ${aqLord}`;
    return null;
  };

  // P.V.R. / S. Rath emphasize dual-lord exception strictly when one sits in Scorpio/Aquarius alone
  const marsSign = planets.find((p) => p.id === 'Mars')?.signIndex;
  const ketuSign = planets.find((p) => p.id === 'Ketu')?.signIndex;
  const satSign = planets.find((p) => p.id === 'Saturn')?.signIndex;
  const rahuSign = planets.find((p) => p.id === 'Rahu')?.signIndex;

  const scPvrLord: PlanetId =
    marsSign === 7 && ketuSign !== 7 ? 'Ketu' : ketuSign === 7 && marsSign !== 7 ? 'Mars' : scRes.lord;
  const aqPvrLord: PlanetId =
    satSign === 10 && rahuSign !== 10 ? 'Rahu' : rahuSign === 10 && satSign !== 10 ? 'Saturn' : aqRes.lord;

  return [
    {
      id: 'kn_rao',
      name: 'K.N. Rao Tradition',
      authorNote: 'Widely validated statistical Chara Dasha variant (PAC/DAR rules)',
      scorpioLord: 'Mars',
      scorpioReason: 'Uses classical 7-planet lordship (Mars for Scorpio) for duration & sign-strength consistency.',
      aquariusLord: 'Saturn',
      aquariusReason: 'Uses Saturn for Aquarius duration calculations in standard K.N. Rao Chara Dasha.',
      antardashaDirectionRule: 'Same Savya/Apasavya group rule as Mahadasha; forward/reverse based on 9th sign polarity.',
      mdDurationNote: 'Subtract 1 from forward/reverse lord count; exalted adds +1, debilitated −1.',
      activeMdLordShift: shiftLabel('Mars', 'Saturn'),
    },
    {
      id: 'pvr_narasimha_rao',
      name: 'P.V.R. Narasimha Rao (SJC)',
      authorNote: 'Full dual-lordship strength hierarchy (companion count → aspects → dignity → advancement)',
      scorpioLord: scPvrLord,
      scorpioReason: `Co-lord exception applied (if one sits alone in Scorpio, the other rules): selects ${scPvrLord}.`,
      aquariusLord: aqPvrLord,
      aquariusReason: `Co-lord exception applied (if one sits alone in Aquarius, the other rules): selects ${aqPvrLord}.`,
      antardashaDirectionRule: 'Starts from stronger of MD sign or 7th; direction follows odd-footed (Vishamapada) rule.',
      mdDurationNote: 'Strict co-lord resolution determines exact Chara & Narayana year counts.',
      activeMdLordShift: shiftLabel(scPvrLord, aqPvrLord),
    },
    {
      id: 'santhanam_rath',
      name: 'Santhanam / S. Rath',
      authorNote: 'Dual-lordship with planet-degree & exaltation tie-breakers (classical Upadesha)',
      scorpioLord: scRes.lord,
      scorpioReason: `${scRes.reason} (selects ${scRes.lord}).`,
      aquariusLord: aqRes.lord,
      aquariusReason: `${aqRes.reason} (selects ${aqRes.lord}).`,
      antardashaDirectionRule: 'Based on lord placement & natural sign group; emphasizes Paka/Bhoga sign activation.',
      mdDurationNote: 'Standard Jaimini Sutras count with co-lord dignity weighting.',
      activeMdLordShift: shiftLabel(scRes.lord, aqRes.lord),
    },
  ];
}

// ============================================================================
// 6. EXTENDED KARAKA & ARGALA LAYERS
// ============================================================================

export function computeExtendedKarakaAndArgala(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  jaimini: JaiminiResult,
  divisionalArudhas: DivisionalArudhaAndUlBundle,
): ExtendedKarakaArgalaBundle {
  // 6a. Divisional Argala (D-9 & D-10)
  const divisionalArgala: DivisionalArgalaItem[] = [];
  for (const varga of ['D9', 'D10'] as const) {
    const vPlanets = planets.map((p) => ({
      id: p.id,
      signIndex: computeVargaPlacement(p.longitude, varga, 'bphs_standard').signIndex,
    }));
    const vChart = divisionalArudhas.charts.find((c) => c.varga === varga);
    const targets: Array<{ label: string; signIdx: number }> = [];
    if (vChart) {
      targets.push({ label: `${varga} Lagna`, signIdx: vChart.vargaLagnaSignIndex });
      const specialPada = vChart.keyPadas.find((kp) => kp.code === (varga === 'D9' ? 'UL₉' : 'A10₁₀'));
      if (specialPada) targets.push({ label: specialPada.code, signIdx: specialPada.padaSignIndex });
    }
    for (const t of targets) {
      const entries = computeArgalaForSign(t.signIdx, vPlanets);
      const net = Number(entries.reduce((s, e) => s + (e.netWeight ?? 0), 0).toFixed(2));
      const active = entries.filter((e) => e.status === 'Net Active');
      const shubha = active.filter((e) => e.argalaNature === 'Shubha').length;
      const papa = active.filter((e) => e.argalaNature === 'Papa').length;
      const dominantNature: DivisionalArgalaItem['dominantNature'] =
        shubha > papa ? 'Shubha' : papa > shubha ? 'Papa' : active.length > 0 ? 'Mixed' : 'None';
      divisionalArgala.push({
        varga,
        targetLabel: t.label,
        signName: SIGNS[t.signIdx].english,
        netWeight: net,
        dominantNature,
        highlights: active.slice(0, 3).map((e) => `${e.argalaHouseOffset}th (${e.argalaNature ?? 'Mixed'})`),
      });
    }
  }

  // 6b. AmK / DK / PK Swamsha Mini-Lagnas (D-9)
  const roleMap: Array<{ code: 'AmK' | 'DK' | 'PK'; roleLabel: string; focus: string }> = [
    { code: 'AmK', roleLabel: 'Amatyakaraka (Career Swamsha)', focus: 'livelihood, leadership & skill expression' },
    { code: 'DK', roleLabel: 'Darakaraka (Partner Swamsha)', focus: 'partnership dynamics & mutual values' },
    { code: 'PK', roleLabel: 'Putrakaraka (Creation Swamsha)', focus: 'creativity, mentorship & intellect' },
  ];
  const karakaSwamshas: KarakaSwamshaMiniLagna[] = [];
  for (const spec of roleMap) {
    const ck = jaimini.charaKarakas.find((c) => c.code === spec.code);
    if (!ck) continue;
    const p = planets.find((x) => x.id === ck.planet);
    if (!p) continue;
    const d9Idx = p.navamshaSignIndex;
    const offsets: Array<{ offset: 1 | 5 | 9 | 10; label: string }> = [
      { offset: 1, label: '1st (Core)' },
      { offset: 5, label: '5th (Skill)' },
      { offset: 9, label: '9th (Grace)' },
      { offset: 10, label: '10th (Action)' },
    ];
    const keyHouses = offsets.map(({ offset, label }) => {
      const sIdx = (d9Idx + offset - 1) % 12;
      return {
        offset,
        label,
        signName: SIGNS[sIdx].english,
        occupants: planets.filter((pl) => pl.navamshaSignIndex === sIdx).map((pl) => pl.id),
      };
    });
    const occSummary = keyHouses
      .filter((h) => h.occupants.length > 0)
      .map((h) => `H${h.offset}: ${h.occupants.join('/')}`)
      .join(', ');
    karakaSwamshas.push({
      code: spec.code,
      roleLabel: spec.roleLabel,
      planet: ck.planet,
      d9SignIndex: d9Idx,
      d9SignName: SIGNS[d9Idx].english,
      keyHouses,
      summary: `${ck.planet} in D-9 ${SIGNS[d9Idx].english} frames ${spec.focus}${occSummary ? ` (${occSummary})` : ''}.`,
    });
  }

  // 6c. Arudha-to-Arudha Rashi Drishti Matrix
  const focusCodes = ['AL', 'UL', 'A10', 'A7', 'A9', 'A5', 'A4', 'A11', 'A2', 'A6', 'A8'];
  const selectedPadas: JaiminiArudhaPada[] = focusCodes
    .map((c) => jaimini.arudhaPadas.find((a) => a.code === c))
    .filter((a): a is JaiminiArudhaPada => Boolean(a));

  const arudhaDrishtiMatrix: ArudhaRashiDrishtiLink[] = [];
  for (let i = 0; i < selectedPadas.length; i++) {
    for (let j = i + 1; j < selectedPadas.length; j++) {
      const a = selectedPadas[i];
      const b = selectedPadas[j];
      if (a.padaSignIndex === b.padaSignIndex) {
        arudhaDrishtiMatrix.push({
          fromCode: a.code,
          fromSign: a.padaSignName,
          toCode: b.code,
          toSign: b.padaSignName,
          relationship: 'Conjoined (Yuti)',
        });
      } else if (getJaiminiRashiAspectTargets(a.padaSignIndex).includes(b.padaSignIndex)) {
        arudhaDrishtiMatrix.push({
          fromCode: a.code,
          fromSign: a.padaSignName,
          toCode: b.code,
          toSign: b.padaSignName,
          relationship: 'Mutual Rashi Drishti',
        });
      }
    }
  }

  return {
    divisionalArgala,
    karakaSwamshas,
    arudhaDrishtiMatrix: arudhaDrishtiMatrix.slice(0, 18),
  };
}

// ============================================================================
// 7. FULL 7-VS-8 CHARA KARAKA TIE-SHIFT CASCADE
// ============================================================================

export function computeCharaKarakaTieCascade(
  planets: PlanetPosition[],
): CharaKarakaTieCascadeBundle {
  const rank = (ids: PlanetId[]) =>
    ids
      .map((id) => {
        const p = planets.find((x) => x.id === id);
        if (!p) return null;
        const deg = id === 'Rahu' ? Number((30 - p.degreeInSign).toFixed(6)) : p.degreeInSign;
        return { id, deg, dignity: getPlanetArgalaWeight({ id, signIndex: p.signIndex }).weight };
      })
      .filter((x): x is { id: PlanetId; deg: number; dignity: number } => Boolean(x))
      .sort((a, b) => (Math.abs(b.deg - a.deg) > 0.0005 ? b.deg - a.deg : b.dignity - a.dignity));

  const r7 = rank(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
  const r8 = rank(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu']);

  const sthiraSubstitutions: string[] = [];
  let hasTie = false;
  for (let i = 0; i < r8.length - 1; i++) {
    if (Math.abs(r8[i].deg - r8[i + 1].deg) <= 0.005) {
      hasTie = true;
      const role = EIGHT_ROLES[i] ?? `Rank ${i + 1}`;
      const sub = STHIRA_SUB[role] ?? 'Jupiter';
      sthiraSubstitutions.push(
        `${r8[i].id} & ${r8[i + 1].id} tie near ${r8[i].deg.toFixed(3)}° at ${role} — cascade promotes remaining planets & invokes Sthira Karaka ${sub}.`,
      );
    }
  }

  const cascadeRows: KarakaCascadeRow[] = [];
  for (let i = 0; i < 8; i++) {
    const p7 = r7[i];
    const p8 = r8[i];
    const code7 = SEVEN_ROLES[i] ?? '—';
    const code8 = EIGHT_ROLES[i] ?? '—';
    const shifted = Boolean(p7 && p8 && p7.id !== p8.id);
    const note = !p7
      ? `8-Karaka scheme adds Rahu slot (${code8})`
      : shifted
        ? `Shift: ${p7.id} (${code7}) → ${p8.id} (${code8}) when Rahu enters cascade`
        : `Consistent across 7 & 8 schemes`;

    cascadeRows.push({
      rank: i + 1,
      code7,
      planet7: p7?.id ?? '—',
      code8,
      planet8: p8?.id ?? '—',
      degreeLabel: p8 ? `${p8.deg.toFixed(2)}°` : '—',
      shifted,
      note,
    });
  }

  const summary = hasTie
    ? `Exact-degree tie detected — full 7-vs-8 cascade promotion and Sthira Karaka substitution active.`
    : `No exact-degree tie; table compares 7-Karaka (Sthira-free) vs. 8-Karaka (Rahu-included) cascade shifts.`;

  return { hasTie, summary, sthiraSubstitutions, cascadeRows };
}

// ============================================================================
// ORCHESTRATOR
// ============================================================================

export function buildJaiminiAdvancedTools(params: {
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  jaimini: JaiminiResult;
  specialLagnas?: SpecialPointInfo[];
  birthUtcIso?: string | null;
  targetDateIso?: string | null;
  activeCharaMdSignName?: string | null;
}): JaiminiAdvancedToolsBundle {
  const { ascendant, planets, jaimini, specialLagnas, birthUtcIso, targetDateIso, activeCharaMdSignName } = params;
  const divisionalArudhas = computeDivisionalArudhasAndUlSequence(ascendant, planets, jaimini);
  const extraRashiDashas6 = computeAdditionalJaiminiDashas({
    ascendant,
    planets,
    specialLagnas,
    birthUtcIso,
    targetDateIso,
  });
  const longevityPairs = computeThreePairAyurdayaAndKaksha(ascendant, planets, specialLagnas);
  const birthTimeLagnas = computeBirthTimeSensitiveLagnas(ascendant, planets, specialLagnas);
  const regionalVariants = computeRegionalDashaVariants(planets, activeCharaMdSignName);
  const extendedKarakaArgala = computeExtendedKarakaAndArgala(ascendant, planets, jaimini, divisionalArudhas);
  const karakaTieCascade = computeCharaKarakaTieCascade(planets);

  return {
    divisionalArudhas,
    extraRashiDashas6,
    longevityPairs,
    birthTimeLagnas,
    regionalVariants,
    extendedKarakaArgala,
    karakaTieCascade,
  };
}
