import type {
  CompatibilityKootaRow,
  CompatibilityResult,
  DashakootaRow,
  PlanetPosition,
} from '../shared/types.ts';
import { SIGNS, getNakshatraInfo, getWholeSignHouse } from './parashari.ts';

/**
 * Classical Ashtakoota (36-point North Indian) & Dashakoota (10-Porutham South Indian)
 * lunar nakshatra/rashi matching tables per Muhurta Chintamani & classical South Indian Panchang.
 */

// Varna by Rashi (0..11): Brahmin=4 (Water), Kshatriya=3 (Fire), Vaishya=2 (Earth), Shudra=1 (Air)
const RASHI_VARNA = [3, 2, 1, 4, 3, 2, 1, 4, 3, 2, 1, 4];
const VARNA_NAMES = ['', 'Shudra', 'Vaishya', 'Kshatriya', 'Brahmin'];

// Vashya group by Rashi: 0=Quadruped, 1=Human, 2=Water, 3=Wild(Leo), 4=Insect(Scorpio)
const RASHI_VASHYA = [0, 0, 1, 2, 3, 1, 1, 4, 1, 2, 1, 2];
const VASHYA_SCORE_MATRIX: number[][] = [
  [2, 0.5, 1, 0, 1],
  [0.5, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0, 0, 1, 2, 0],
  [1, 1, 1, 0, 2],
];

// Yoni (14 animal pairs) for 27 Nakshatras (0=Ashwini..26=Revati)
const NAK_YONI: Array<{ animal: string; group: number; gender: 'M' | 'F' }> = [
  { animal: 'Horse', group: 0, gender: 'M' }, // 0 Ashwini
  { animal: 'Elephant', group: 1, gender: 'M' }, // 1 Bharani
  { animal: 'Sheep', group: 2, gender: 'F' }, // 2 Krittika
  { animal: 'Serpent', group: 3, gender: 'M' }, // 3 Rohini
  { animal: 'Serpent', group: 3, gender: 'F' }, // 4 Mrigashira
  { animal: 'Dog', group: 4, gender: 'F' }, // 5 Ardra
  { animal: 'Cat', group: 5, gender: 'F' }, // 6 Punarvasu
  { animal: 'Sheep', group: 2, gender: 'M' }, // 7 Pushya
  { animal: 'Cat', group: 5, gender: 'M' }, // 8 Ashlesha
  { animal: 'Rat', group: 6, gender: 'M' }, // 9 Magha
  { animal: 'Rat', group: 6, gender: 'F' }, // 10 P.Phalguni
  { animal: 'Cow', group: 7, gender: 'M' }, // 11 U.Phalguni
  { animal: 'Buffalo', group: 8, gender: 'F' }, // 12 Hasta
  { animal: 'Tiger', group: 9, gender: 'F' }, // 13 Chitra
  { animal: 'Buffalo', group: 8, gender: 'M' }, // 14 Swati
  { animal: 'Tiger', group: 9, gender: 'M' }, // 15 Vishakha
  { animal: 'Deer', group: 10, gender: 'F' }, // 16 Anuradha
  { animal: 'Deer', group: 10, gender: 'M' }, // 17 Jyeshtha
  { animal: 'Dog', group: 4, gender: 'M' }, // 18 Mula
  { animal: 'Monkey', group: 11, gender: 'M' }, // 19 P.Ashadha
  { animal: 'Mongoose', group: 12, gender: 'M' }, // 20 U.Ashadha
  { animal: 'Monkey', group: 11, gender: 'F' }, // 21 Shravana
  { animal: 'Lion', group: 13, gender: 'F' }, // 22 Dhanishta
  { animal: 'Horse', group: 0, gender: 'F' }, // 23 Shatabhisha
  { animal: 'Lion', group: 13, gender: 'M' }, // 24 P.Bhadra
  { animal: 'Cow', group: 7, gender: 'F' }, // 25 U.Bhadra
  { animal: 'Elephant', group: 1, gender: 'F' }, // 26 Revati
];

// Natural enemy Yoni pairs (score 0)
const YONI_ENEMIES: Array<[number, number]> = [
  [0, 8], // Horse-Buffalo
  [1, 13], // Elephant-Lion
  [2, 11], // Sheep-Monkey
  [3, 12], // Serpent-Mongoose
  [4, 10], // Dog-Deer
  [5, 6], // Cat-Rat
  [7, 9], // Cow-Tiger
];

// Gana for 27 Nakshatras: 0=Deva, 1=Manushya, 2=Rakshasa
const NAK_GANA = [
  0, 1, 2, 1, 0, 1, 0, 0, 2,
  2, 1, 1, 0, 2, 0, 2, 0, 2,
  2, 1, 1, 0, 2, 2, 1, 1, 0,
];
const GANA_NAMES = ['Deva', 'Manushya', 'Rakshasa'];

// Nadi for 27 Nakshatras: 0=Adi (Vata), 1=Madhya (Pitta), 2=Antya (Kapha)
const NAK_NADI = [
  0, 1, 2, 2, 1, 0, 0, 1, 2,
  2, 1, 0, 0, 1, 2, 2, 1, 0,
  0, 1, 2, 2, 1, 0, 0, 1, 2,
];
const NADI_NAMES = ['Adi (Vata)', 'Madhya (Pitta)', 'Antya (Kapha)'];

// Rajju groups (South Indian Dashakoota): 0=Pada, 1=Kati, 2=Nabhi, 3=Kantha, 4=Shiro
const NAK_RAJJU = [
  0, 1, 2, 3, 4, 3, 2, 1, 0,
  0, 1, 2, 3, 4, 3, 2, 1, 0,
  0, 1, 2, 3, 4, 3, 2, 1, 0,
];
const RAJJU_NAMES = ['Pada (Feet)', 'Kati (Hip)', 'Nabhi (Navel)', 'Kantha (Neck)', 'Shiro (Head)'];

// Classical Vedha (afflicting nakshatra) pairs
const VEDHA_PAIRS: Array<[number, number]> = [
  [0, 17], [1, 16], [2, 15], [3, 14], [4, 13], [4, 22], [13, 22],
  [5, 21], [6, 20], [7, 19], [8, 18], [9, 26], [10, 25], [11, 24], [12, 23],
];

const PLANET_FRIENDS: Record<string, string[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
};
const PLANET_ENEMIES: Record<string, string[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
};

function relationScore(a: string, b: string): 1 | 0 | -1 {
  if (a === b) return 1;
  if (PLANET_FRIENDS[a]?.includes(b)) return 1;
  if (PLANET_ENEMIES[a]?.includes(b)) return -1;
  return 0;
}

export interface CompatibilityChartSummary {
  name: string;
  lagnaSignIndex: number;
  planets: PlanetPosition[];
}

function evaluateKujaDosha(chart: CompatibilityChartSummary): { present: boolean; note: string } {
  const mars = chart.planets.find((p) => p.id === 'Mars')!;
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const venus = chart.planets.find((p) => p.id === 'Venus')!;

  const doshaHouses = [1, 2, 4, 7, 8, 12];
  const fromLagna = mars.wholeSignHouse;
  const fromMoon = getWholeSignHouse(mars.signIndex, moon.signIndex);
  const fromVenus = getWholeSignHouse(mars.signIndex, venus.signIndex);

  const hits: string[] = [];
  if (doshaHouses.includes(fromLagna)) hits.push(`H${fromLagna} from Lagna`);
  if (doshaHouses.includes(fromMoon)) hits.push(`H${fromMoon} from Moon`);
  if (doshaHouses.includes(fromVenus)) hits.push(`H${fromVenus} from Venus`);

  if (hits.length === 0) {
    return { present: false, note: `Mars in H${fromLagna} (Lagna), H${fromMoon} (Moon), H${fromVenus} (Venus) — no Kuja Dosha.` };
  }

  // Classical exceptions (Mars in own/exalted sign reduces or cancels)
  const ownOrExalted = mars.dignity === 'Own Sign' || mars.dignity === 'Exalted' || mars.dignity === 'Moolatrikona';
  return {
    present: !ownOrExalted,
    note: ownOrExalted
      ? `Mars in ${hits.join(', ')}, mitigated by ${mars.dignity} (${mars.signName}).`
      : `Mars in ${hits.join(', ')}.`,
  };
}

export function computeCompatibility(
  chartA: CompatibilityChartSummary,
  chartB: CompatibilityChartSummary,
): CompatibilityResult {
  const moonA = chartA.planets.find((p) => p.id === 'Moon')!;
  const moonB = chartB.planets.find((p) => p.id === 'Moon')!;

  const nakA = getNakshatraInfo(moonA.longitude);
  const nakB = getNakshatraInfo(moonB.longitude);
  const signA = moonA.signIndex;
  const signB = moonB.signIndex;

  // 1. Varna (1 pt)
  const varnaA = RASHI_VARNA[signA];
  const varnaB = RASHI_VARNA[signB];
  const varnaPts = varnaA >= varnaB ? 1 : 0;

  // 2. Vashya (2 pts)
  const vashyaPts = VASHYA_SCORE_MATRIX[RASHI_VASHYA[signA]][RASHI_VASHYA[signB]];

  // 3. Tara (3 pts)
  const distAB = ((nakB.nakshatraIndex - nakA.nakshatraIndex + 27) % 27) + 1;
  const distBA = ((nakA.nakshatraIndex - nakB.nakshatraIndex + 27) % 27) + 1;
  const taraAB = ((distAB - 1) % 9) + 1;
  const taraBA = ((distBA - 1) % 9) + 1;
  const badTaras = new Set([3, 5, 7]);
  const goodAB = !badTaras.has(taraAB);
  const goodBA = !badTaras.has(taraBA);
  const taraPts = goodAB && goodBA ? 3 : goodAB || goodBA ? 1.5 : 0;

  // 4. Yoni (4 pts)
  const yA = NAK_YONI[nakA.nakshatraIndex];
  const yB = NAK_YONI[nakB.nakshatraIndex];
  const isEnemyYoni = YONI_ENEMIES.some(
    ([x, y]) => (yA.group === x && yB.group === y) || (yA.group === y && yB.group === x),
  );
  const yoniPts = yA.group === yB.group ? 4 : isEnemyYoni ? 0 : 2;

  // 5. Graha Maitri (5 pts)
  const lordA = SIGNS[signA].lord;
  const lordB = SIGNS[signB].lord;
  const r1 = relationScore(lordA, lordB);
  const r2 = relationScore(lordB, lordA);
  let maitriPts = 3;
  if (lordA === lordB || (r1 === 1 && r2 === 1)) maitriPts = 5;
  else if ((r1 === 1 && r2 === 0) || (r1 === 0 && r2 === 1)) maitriPts = 4;
  else if (r1 === 0 && r2 === 0) maitriPts = 3;
  else if ((r1 === 1 && r2 === -1) || (r1 === -1 && r2 === 1)) maitriPts = 1;
  else if ((r1 === 0 && r2 === -1) || (r1 === -1 && r2 === 0)) maitriPts = 0.5;
  else maitriPts = 0;

  // 6. Gana (6 pts)
  const gA = NAK_GANA[nakA.nakshatraIndex];
  const gB = NAK_GANA[nakB.nakshatraIndex];
  let ganaPts = 0;
  if (gA === gB) ganaPts = 6;
  else if ((gA === 0 && gB === 1) || (gA === 1 && gB === 0)) ganaPts = 5;
  else if ((gA === 0 && gB === 2) || (gA === 2 && gB === 0)) ganaPts = 1;
  else ganaPts = 0;

  // 7. Bhakoot (7 pts)
  const signDistAB = ((signB - signA + 12) % 12) + 1;
  const badBhakoot = [2, 12, 5, 9, 6, 8].includes(signDistAB);
  const bhakootCancelled = badBhakoot && (lordA === lordB || (r1 === 1 && r2 === 1));
  const bhakootPts = !badBhakoot ? 7 : 0;

  // 8. Nadi (8 pts)
  const nA = NAK_NADI[nakA.nakshatraIndex];
  const nB = NAK_NADI[nakB.nakshatraIndex];
  const sameNadi = nA === nB;
  const nadiCancelled =
    sameNadi &&
    ((signA === signB && nakA.nakshatraIndex !== nakB.nakshatraIndex) ||
      (nakA.nakshatraIndex === nakB.nakshatraIndex && signA !== signB));
  const nadiPts = sameNadi ? 0 : 8;

  const ashtakootaRows: CompatibilityKootaRow[] = [
    {
      name: 'Varna',
      maxPoints: 1,
      obtainedPoints: varnaPts,
      detail: `${VARNA_NAMES[varnaA]} / ${VARNA_NAMES[varnaB]}`,
      citation: 'Muhurta Chintamani (Vivaha Prakarana)',
    },
    {
      name: 'Vashya',
      maxPoints: 2,
      obtainedPoints: vashyaPts,
      detail: `${SIGNS[signA].english} / ${SIGNS[signB].english}`,
      citation: 'Muhurta Chintamani',
    },
    {
      name: 'Tara (Dina)',
      maxPoints: 3,
      obtainedPoints: taraPts,
      detail: `Counts ${taraAB} & ${taraBA} (${goodAB && goodBA ? 'both favorable' : goodAB || goodBA ? 'one-sided' : 'both challenging'})`,
      citation: 'Muhurta Chintamani',
    },
    {
      name: 'Yoni',
      maxPoints: 4,
      obtainedPoints: yoniPts,
      detail: `${yA.animal} / ${yB.animal}${isEnemyYoni ? ' (natural enemy pair)' : ''}`,
      citation: 'Muhurta Chintamani',
    },
    {
      name: 'Graha Maitri',
      maxPoints: 5,
      obtainedPoints: maitriPts,
      detail: `Moon sign lords: ${lordA} & ${lordB}`,
      citation: 'Muhurta Chintamani',
    },
    {
      name: 'Gana',
      maxPoints: 6,
      obtainedPoints: ganaPts,
      detail: `${GANA_NAMES[gA]} / ${GANA_NAMES[gB]}`,
      citation: 'Muhurta Chintamani',
    },
    {
      name: 'Bhakoot',
      maxPoints: 7,
      obtainedPoints: bhakootPts,
      detail: `Rashi axis ${signDistAB}/${((14 - signDistAB) % 12) || 12}${bhakootCancelled ? ' (classical lordship mitigation noted)' : ''}`,
      citation: 'Muhurta Chintamani',
    },
    {
      name: 'Nadi',
      maxPoints: 8,
      obtainedPoints: nadiPts,
      detail: `${NADI_NAMES[nA]} / ${NADI_NAMES[nB]}${nadiCancelled ? ' (classical Nadi-dosha exception applies)' : ''}`,
      citation: 'Muhurta Chintamani',
    },
  ];

  const ashtakootaTotal = Number(
    ashtakootaRows.reduce((acc, r) => acc + r.obtainedPoints, 0).toFixed(1),
  );
  let ashtakootaVerdict = 'Below conventional 18/36 threshold — inspect individual factors and full synastry';
  if (ashtakootaTotal >= 28) ashtakootaVerdict = 'High traditional alignment (28–36 / 36)';
  else if (ashtakootaTotal >= 22) ashtakootaVerdict = 'Strong traditional alignment (22–27.5 / 36)';
  else if (ashtakootaTotal >= 18) ashtakootaVerdict = 'Acceptable traditional alignment (18–21.5 / 36)';

  // South Indian Dashakoota (10 Poruthams)
  const sameRajju = NAK_RAJJU[nakA.nakshatraIndex] === NAK_RAJJU[nakB.nakshatraIndex];
  const hasVedha = VEDHA_PAIRS.some(
    ([x, y]) =>
      (nakA.nakshatraIndex === x && nakB.nakshatraIndex === y) ||
      (nakA.nakshatraIndex === y && nakB.nakshatraIndex === x),
  );
  const mahendraGood = [4, 7, 10, 13, 16, 19, 22, 25].includes(distAB);
  const streeDeerghaGood = distAB > 13;

  const dashakootaRows: DashakootaRow[] = [
    { name: 'Dina (Tara)', verdict: goodAB ? 'Uttama (Strong)' : 'Adhama (Unfavorable)', detail: `Tara count ${taraAB} from Chart A Moon` },
    { name: 'Gana', verdict: ganaPts >= 5 ? 'Uttama (Strong)' : ganaPts > 0 ? 'Madhyama (Acceptable)' : 'Adhama (Unfavorable)', detail: `${GANA_NAMES[gA]} / ${GANA_NAMES[gB]}` },
    { name: 'Mahendra', verdict: mahendraGood ? 'Uttama (Strong)' : 'Madhyama (Acceptable)', detail: `Nakshatra count ${distAB}` },
    { name: 'Stree Deergha', verdict: streeDeerghaGood ? 'Uttama (Strong)' : 'Madhyama (Acceptable)', detail: `Nakshatra span ${distAB} (>13 ideal)` },
    { name: 'Yoni', verdict: yoniPts >= 4 ? 'Uttama (Strong)' : yoniPts >= 2 ? 'Madhyama (Acceptable)' : 'Adhama (Unfavorable)', detail: `${yA.animal} / ${yB.animal}` },
    { name: 'Rashi', verdict: !badBhakoot ? 'Uttama (Strong)' : bhakootCancelled ? 'Madhyama (Acceptable)' : 'Adhama (Unfavorable)', detail: `${SIGNS[signA].english} / ${SIGNS[signB].english}` },
    { name: 'Rashi Adhipati', verdict: maitriPts >= 4 ? 'Uttama (Strong)' : maitriPts >= 3 ? 'Madhyama (Acceptable)' : 'Adhama (Unfavorable)', detail: `${lordA} / ${lordB}` },
    { name: 'Vasya', verdict: vashyaPts >= 1 ? 'Uttama (Strong)' : vashyaPts > 0 ? 'Madhyama (Acceptable)' : 'Adhama (Unfavorable)', detail: `Vashya score ${vashyaPts}/2` },
    { name: 'Rajju', verdict: sameRajju ? 'Adhama (Unfavorable)' : 'Uttama (Strong)', detail: sameRajju ? `Same Rajju band (${RAJJU_NAMES[NAK_RAJJU[nakA.nakshatraIndex]]})` : `Different bands (${RAJJU_NAMES[NAK_RAJJU[nakA.nakshatraIndex]]} vs ${RAJJU_NAMES[NAK_RAJJU[nakB.nakshatraIndex]]})` },
    { name: 'Vedha', verdict: hasVedha ? 'Adhama (Unfavorable)' : 'Uttama (Strong)', detail: hasVedha ? 'Classical nakshatra Vedha pair present' : 'No nakshatra Vedha obstruction' },
  ];

  const dashakootaFavorableCount = dashakootaRows.filter((r) => r.verdict !== 'Adhama (Unfavorable)').length;

  const kujaDoshaA = evaluateKujaDosha(chartA);
  const kujaDoshaB = evaluateKujaDosha(chartB);
  const kujaDoshaBalanceNote =
    kujaDoshaA.present === kujaDoshaB.present
      ? kujaDoshaA.present
        ? 'Both charts carry Kuja Dosha — traditionally treated as balanced.'
        : 'Neither chart shows unmitigated Kuja Dosha.'
      : 'Asymmetric Kuja Dosha indicated — inspect Mars dignity, benefic aspects, and full synastry before drawing conclusions.';

  return {
    chartAName: chartA.name,
    chartBName: chartB.name,
    chartAMoon: `${SIGNS[signA].english} · ${nakA.nakshatraName} P${nakA.pada}`,
    chartBMoon: `${SIGNS[signB].english} · ${nakB.nakshatraName} P${nakB.pada}`,
    ashtakootaTotal,
    ashtakootaMax: 36,
    ashtakootaVerdict,
    ashtakootaRows,
    dashakootaFavorableCount,
    dashakootaRows,
    kujaDoshaA,
    kujaDoshaB,
    kujaDoshaBalanceNote,
    citation: 'Muhurta Chintamani (Ashtakoota 36-pt) & South Indian Dashakoota (10 Poruthams)',
  };
}
