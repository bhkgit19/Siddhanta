import type { AscendantInfo, PlanetPosition } from '../shared/types.ts';
import { SIGNS, getWholeSignHouse } from './parashari.ts';
import { resolveJaiminiSignLord } from './jaimini.ts';

export interface JaiminiExtraDashaEntry {
  id: 'sudasa' | 'mandooka' | 'drig' | 'trikona' | 'sthira' | 'niryana_shoola';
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

const VISHAMAPADA = new Set<number>([0, 1, 2, 6, 7, 8]); // Odd-footed signs (Jaimini)

function compareSigns(a: number, b: number, planets: PlanetPosition[]): number {
  const occA = planets.filter((p) => p.signIndex === a).length;
  const occB = planets.filter((p) => p.signIndex === b).length;
  if (occA !== occB) return occA > occB ? a : b;
  const modRank = (s: number) => (SIGNS[s].modality === 'dual' ? 3 : SIGNS[s].modality === 'fixed' ? 2 : 1);
  if (modRank(a) !== modRank(b)) return modRank(a) > modRank(b) ? a : b;
  const lA = resolveJaiminiSignLord(a, planets).lord;
  const lB = resolveJaiminiSignLord(b, planets).lord;
  const dA = planets.find((p) => p.id === lA)?.degreeInSign ?? 0;
  const dB = planets.find((p) => p.id === lB)?.degreeInSign ?? 0;
  return dA >= dB ? a : b;
}

function charaYears(signIdx: number, planets: PlanetPosition[]): number {
  const lord = resolveJaiminiSignLord(signIdx, planets).lord;
  const lPos = planets.find((p) => p.id === lord);
  if (!lPos) return 6;
  const isDirect = VISHAMAPADA.has(signIdx);
  const steps = isDirect
    ? (lPos.signIndex - signIdx + 12) % 12
    : (signIdx - lPos.signIndex + 12) % 12;
  return steps === 0 ? 12 : steps;
}

function sthiraYears(signIdx: number): number {
  const mod = SIGNS[signIdx].modality;
  return mod === 'movable' ? 7 : mod === 'fixed' ? 8 : 9;
}

function addDaysIso(ms: number, days: number): string {
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10);
}

function resolveTimeline(params: {
  seq: number[];
  durations: number[];
  birthMs: number;
  targetMs: number;
  reverseAntar: boolean;
}): { mdSignIdx: number; adSignIdx: number; range: string } | null {
  const { seq, durations, birthMs, targetMs, reverseAntar } = params;
  const yearMs = 365.2425 * 86_400_000;
  let cursor = birthMs;

  // Up to 2 full 12-sign cycles
  for (let cycle = 0; cycle < 2; cycle++) {
    for (let i = 0; i < seq.length; i++) {
      const s = seq[i];
      const yrs = Math.max(1, cycle === 0 ? durations[i] : Math.max(1, 12 - durations[i] || durations[i]));
      const durMs = yrs * yearMs;
      const end = cursor + durMs;
      if (targetMs >= cursor && targetMs < end) {
        const adStepMs = durMs / 12;
        const adIdx = Math.min(11, Math.floor((targetMs - cursor) / adStepMs));
        const adSignIdx = reverseAntar
          ? (s - adIdx + 12) % 12
          : (s + adIdx) % 12;
        return {
          mdSignIdx: s,
          adSignIdx,
          range: `${addDaysIso(cursor, 0)} → ${addDaysIso(end, 0)}`,
        };
      }
      cursor = end;
    }
  }
  return null;
}

/**
 * Computes all 6 additional classical Jaimini Rashi Dashas for the given birth chart
 * and target date ISO: Sudasa, Mandooka, Drig, Trikona, Sthira, and Niryana Shoola.
 */
export function computeJaiminiExtraDashas(params: {
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  sriLagnaSignIndex: number;
  brahmaSignIndex: number;
  birthUtcIso?: string | null;
  targetDateIso?: string | null;
}): JaiminiExtraDashaEntry[] {
  const { ascendant, planets, sriLagnaSignIndex, brahmaSignIndex, birthUtcIso, targetDateIso } = params;
  const lagna = ascendant.signIndex;
  const birthMs = birthUtcIso ? Date.parse(birthUtcIso) : NaN;
  const targetMs = targetDateIso ? Date.parse(`${targetDateIso}T12:00:00Z`) : Date.now();
  const canDate = Number.isFinite(birthMs) && Number.isFinite(targetMs) && targetMs >= birthMs;

  const h1 = lagna;
  const h5 = (lagna + 4) % 12;
  const h7 = (lagna + 6) % 12;
  const h9 = (lagna + 8) % 12;
  const h2 = (lagna + 1) % 12;
  const h8 = (lagna + 7) % 12;

  const build = (cfg: {
    id: JaiminiExtraDashaEntry['id'];
    name: string;
    focus: string;
    seq: number[];
    durations: number[];
    dirNote: string;
    reverseAntar: boolean;
    citation: string;
    describe: (mdSign: number, house: number) => string;
  }): JaiminiExtraDashaEntry => {
    const hit = canDate
      ? resolveTimeline({
          seq: cfg.seq,
          durations: cfg.durations,
          birthMs,
          targetMs,
          reverseAntar: cfg.reverseAntar,
        })
      : null;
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
      interpretation: hit && mdHouse !== null
        ? cfg.describe(hit.mdSignIdx, mdHouse)
        : `Starts from ${SIGNS[cfg.seq[0]].english} (${cfg.dirNote}); provide birth date to track the live period.`,
      citation: cfg.citation,
    };
  };

  // 1. Sudasa Dasha (Sri Lagna wealth cycle: odd direct, even reverse, Chara years)
  const slDir = sriLagnaSignIndex % 2 === 0 ? 1 : -1;
  const sudasaSeq = Array.from({ length: 12 }, (_, i) => (sriLagnaSignIndex + slDir * i + 120) % 12);

  // 2. Mandooka Dasha (frog-leap progression jumping every 3rd sign, from stronger of H1/H7)
  const mStart = compareSigns(h1, h7, planets);
  const mDir = mStart % 2 === 0 ? 1 : -1;
  const mandookaSeq: number[] = [];
  const usedM = new Set<number>();
  let curM = mStart;
  for (let i = 0; i < 12; i++) {
    while (usedM.has(curM)) curM = (curM + mDir + 12) % 12;
    mandookaSeq.push(curM);
    usedM.add(curM);
    curM = (curM + mDir * 2 + 12) % 12; // frog-leap skip 1 sign
  }

  // 3. Drig Dasha (spiritual cycle starting from 9th house)
  const dDir = VISHAMAPADA.has(h9) ? 1 : -1;
  const drigSeq = Array.from({ length: 12 }, (_, i) => (h9 + dDir * i + 120) % 12);

  // 4. Trikona Dasha (starts from strongest of 1st / 5th / 9th, trinal leaps)
  const strongest15 = compareSigns(h1, h5, planets);
  const tStart = compareSigns(strongest15, h9, planets);
  const tDir = VISHAMAPADA.has(tStart) ? 1 : -1;
  const trikonaSeq = [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7, 11].map(
    (off) => (tStart + tDir * off + 120) % 12,
  );

  // 5. Sthira Dasha (fixed 7/8/9y durations from Brahma's sign)
  const stDir = brahmaSignIndex % 2 === 0 ? 1 : -1;
  const sthiraSeq = Array.from({ length: 12 }, (_, i) => (brahmaSignIndex + stDir * i + 120) % 12);

  // 6. Niryana Shoola Dasha (vitality/transformation cycle from stronger of 2nd / 8th)
  const nsStart = compareSigns(h2, h8, planets);
  const nsDir = nsStart % 2 === 0 ? 1 : -1;
  const niryanaSeq = Array.from({ length: 12 }, (_, i) => (nsStart + nsDir * i + 120) % 12);

  return [
    build({
      id: 'sudasa',
      name: 'Sudasa Dasha',
      focus: 'Wealth & Prosperity (Sri Lagna)',
      seq: sudasaSeq,
      durations: sudasaSeq.map((s) => charaYears(s, planets)),
      dirNote: slDir === 1 ? 'Direct (odd SL)' : 'Reverse (even SL)',
      reverseAntar: slDir === -1,
      citation: 'Jaimini Sutras Ch. 2.4 (Sudasa / Sri Lagna wealth cycle)',
      describe: (md, h) =>
        `Sudasa runs ${SIGNS[md].english} (H${h} from Lagna)—spotlight on income capacity, resource stewardship, and compounding wealth through ${resolveJaiminiSignLord(md, planets).lord}.`,
    }),
    build({
      id: 'mandooka',
      name: 'Mandooka Dasha',
      focus: 'Sudden Shifts & Leap Timing',
      seq: mandookaSeq,
      durations: mandookaSeq.map(sthiraYears),
      dirNote: mDir === 1 ? 'Odd frog-leap' : 'Even frog-leap',
      reverseAntar: mDir === -1,
      citation: 'Jaimini Sutras Ch. 2.4 (Mandooka frog-leap Rashi Dasha)',
      describe: (md, h) =>
        `Mandooka leaps into ${SIGNS[md].english} (H${h} from Lagna)—traditionally marks abrupt pivots, fresh chapters, and milestone transitions.`,
    }),
    build({
      id: 'drig',
      name: 'Drig Dasha',
      focus: 'Spiritual Insight & Mentorship',
      seq: drigSeq,
      durations: drigSeq.map((s) => charaYears(s, planets)),
      dirNote: dDir === 1 ? 'Direct from H9' : 'Reverse from H9',
      reverseAntar: dDir === -1,
      citation: 'Jaimini Sutras Ch. 2.4 (Drig Dasha spiritual progression)',
      describe: (md, h) =>
        `Drig Dasha activates ${SIGNS[md].english} (H${h} from Lagna)—supports sacred study, philosophical clarity, mentors, and inner alignment.`,
    }),
    build({
      id: 'trikona',
      name: 'Trikona Dasha',
      focus: 'Dharma & Trinal Fortune',
      seq: trikonaSeq,
      durations: trikonaSeq.map((s) => charaYears(s, planets)),
      dirNote: tDir === 1 ? 'Direct trinal' : 'Reverse trinal',
      reverseAntar: tDir === -1,
      citation: 'Jaimini Sutras Ch. 2.4 (Trikona Dasha from strongest 1/5/9)',
      describe: (md, h) =>
        `Trikona Dasha runs ${SIGNS[md].english} (H${h} from Lagna)—highlights dharma alignment, educational purpose, and fortunate support.`,
    }),
    build({
      id: 'sthira',
      name: 'Sthira Dasha',
      focus: 'Longevity & Resilience (Brahma)',
      seq: sthiraSeq,
      durations: sthiraSeq.map(sthiraYears),
      dirNote: stDir === 1 ? 'Direct from Brahma' : 'Reverse from Brahma',
      reverseAntar: stDir === -1,
      citation: 'Jaimini Sutras Ch. 2.1 (Sthira 7/8/9y vitality cycle)',
      describe: (md, h) =>
        `Sthira Dasha crosses ${SIGNS[md].english} (H${h} from Lagna)—tracks long-range physical stamina, structural stability, and paced self-care.`,
    }),
    build({
      id: 'niryana_shoola',
      name: 'Niryana Shoola Dasha',
      focus: 'Transition & Vitality Vigilance',
      seq: niryanaSeq,
      durations: niryanaSeq.map(sthiraYears),
      dirNote: nsDir === 1 ? 'Direct from stronger 2/8' : 'Reverse from stronger 2/8',
      reverseAntar: nsDir === -1,
      citation: 'Jaimini Sutras Ch. 2.1 (Niryana Shoola vitality vigilance cycle)',
      describe: (md, h) =>
        `Niryana Shoola tracks ${SIGNS[md].english} (H${h} from Lagna)—framed non-fatalistically as a period emphasizing mindful recovery, rest, and protective health habits.`,
    }),
  ];
}
