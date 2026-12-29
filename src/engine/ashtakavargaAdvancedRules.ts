import type {
  AshtakavargaChhidraPoornaAnalysis,
  AshtakavargaContributorId,
  AshtakavargaExtremeCell,
  AshtakavargaGunakaraAnalysis,
  AshtakavargaGunakaraPlanetRow,
  AshtakavargaKakshyaYogaPindaAnalysis,
  AshtakavargaKakshyaYogaPindaRow,
  AshtakavargaLagnaBavAnalysis,
  AshtakavargaLagnaBavRow,
  AshtakavargaSamudayaAnalysis,
  AshtakavargaSamudayaGroup,
  CalculationResult,
  DignityLevel,
  SevenPlanetId,
} from '../shared/types.ts';
import { SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';

/**
 * Advanced Classical Ashtakavarga Rules:
 * 1. Samudaya Ashtakavarga (Group / Collective BAV across functional sets)
 * 2. Lagna Ashtakavarga (Ascendant 8×12 BAV — exact 49-bindu invariant, BPHS Ch. 66)
 * 3. Chhidra (0-bindu voids) vs. Poorna (8-bindu saturated peaks) across 7 planets + Lagna
 * 4. Explicit Rashi & Graha Gunakara multiplier reference & itemized Shodhya Pinda breakdown
 * 5. Kakshya-Pinda & Yoga-Pinda refinements (South Indian / Jaimini-adjacent study indices)
 *
 * Pure, deterministic, zero mutation of existing 337-bindu SAV calculations.
 */

const CONTRIBUTOR_ORDER: AshtakavargaContributorId[] = [...SEVEN_PLANETS, 'Lagna'];

/** Exact BPHS Ch. 71 Rashi Gunakara multipliers (Aries..Pisces). */
export const RASHI_GUNAKARA: readonly number[] = [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12];

/** Exact BPHS Ch. 71 Graha Gunakara multipliers. */
export const GRAHA_GUNAKARA: Record<SevenPlanetId, number> = {
  Sun: 5,
  Moon: 5,
  Mars: 8,
  Mercury: 5,
  Jupiter: 10,
  Venus: 7,
  Saturn: 5,
};

/**
 * BPHS Ch. 66 Lagna Ashtakavarga benefic house offsets (1-indexed from contributor).
 * Counts: Sun 6 + Moon 4 + Mars 5 + Mercury 7 + Jupiter 9 + Venus 8 + Saturn 6 + Lagna 4 = 49.
 */
const LAGNA_BAV_OFFSETS: Record<AshtakavargaContributorId, readonly number[]> = {
  Sun: [3, 4, 6, 10, 11, 12],
  Moon: [3, 6, 10, 11],
  Mars: [1, 3, 6, 10, 11],
  Mercury: [1, 2, 4, 6, 8, 10, 11],
  Jupiter: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9, 11],
  Saturn: [1, 3, 4, 6, 10, 11],
  Lagna: [3, 6, 10, 11],
};

function wholeSignHouse(signIndex: number, lagnaSignIndex: number): number {
  return ((signIndex - lagnaSignIndex + 12) % 12) + 1;
}

function avgHouses(signs: readonly number[], lagnaSignIndex: number, houses: number[]): number {
  const sum = houses.reduce((acc, h) => acc + signs[(lagnaSignIndex + h - 1) % 12], 0);
  return Math.round((sum / houses.length) * 10) / 10;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

// ============================================================================
// 1. Samudaya Ashtakavarga (Group / Collective BAV)
// ============================================================================

export function buildSamudayaAnalysis(
  calcResult: CalculationResult,
): AshtakavargaSamudayaAnalysis {
  const bhinna = calcResult.phase2.ashtakavarga.bhinna;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  const groupDefs: Array<{
    id: AshtakavargaSamudayaGroup['id'];
    label: string;
    planets: SevenPlanetId[];
    description: string;
    focusLabel: string;
  }> = [
    {
      id: 'benefics',
      label: 'Classical Benefics (Guru · Shukra · Budha)',
      planets: ['Jupiter', 'Venus', 'Mercury'],
      description: 'Core protective, wisdom, relational, and commercial collective.',
      focusLabel: 'grace, learning, comfort, and ease',
    },
    {
      id: 'malefics',
      label: 'Classical Structural / Hard Planets (Surya · Mangala · Shani)',
      planets: ['Sun', 'Mars', 'Saturn'],
      description: 'Authority, drive, endurance, and pressure-bearing collective.',
      focusLabel: 'discipline, stamina, competition, and responsibility',
    },
    {
      id: 'luminaries',
      label: 'Luminaries (Surya · Chandra)',
      planets: ['Sun', 'Moon'],
      description: 'Vitality, self-hood, mind, public presence, and parental axis.',
      focusLabel: 'vitality, emotional poise, and visibility',
    },
    {
      id: 'dharma_wealth',
      label: 'Dharma & Prosperity Karakas (Guru · Shukra)',
      planets: ['Jupiter', 'Venus'],
      description: 'Classical dual-benefic pairing for fortune, marriage, and counsel.',
      focusLabel: 'wisdom, partnerships, and financial comfort',
    },
    {
      id: 'action_career',
      label: 'Karma & Enterprise Karakas (Mangala · Shani)',
      planets: ['Mars', 'Saturn'],
      description: 'Technical execution, persistence, engineering, and long-horizon labor.',
      focusLabel: 'sustained execution and structural mastery',
    },
  ];

  const groups: AshtakavargaSamudayaGroup[] = groupDefs.map((def) => {
    const signs = new Array<number>(12).fill(0);
    for (let s = 0; s < 12; s++) {
      signs[s] = def.planets.reduce((sum, p) => sum + bhinna[p].signs[s], 0);
    }
    const total = signs.reduce((sum, v) => sum + v, 0);
    const meanPerSign = round1(total / 12);

    const kendraAvg = avgHouses(signs, lagnaSignIndex, [1, 4, 7, 10]);
    const trikonaAvg = avgHouses(signs, lagnaSignIndex, [1, 5, 9]);
    const upachayaAvg = avgHouses(signs, lagnaSignIndex, [3, 6, 10, 11]);
    const dusthanaAvg = avgHouses(signs, lagnaSignIndex, [6, 8, 12]);

    let strongIdx = 0;
    let weakIdx = 0;
    for (let s = 1; s < 12; s++) {
      if (signs[s] > signs[strongIdx]) strongIdx = s;
      if (signs[s] < signs[weakIdx]) weakIdx = s;
    }

    const coreAvg = Math.max(kendraAvg, trikonaAvg);
    const verdict: AshtakavargaSamudayaGroup['verdict'] =
      coreAvg >= meanPerSign + 0.8
        ? 'Strong'
        : coreAvg >= meanPerSign - 0.8
          ? 'Balanced'
          : 'Lean';

    const strongHouse = wholeSignHouse(strongIdx, lagnaSignIndex);
    const weakHouse = wholeSignHouse(weakIdx, lagnaSignIndex);

    const prediction =
      `${def.label} collectively totals ${total} bindus (mean ${meanPerSign}/sign). ` +
      `Peak collective support falls in ${SIGNS[strongIdx].english} (H${strongHouse}: ${signs[strongIdx]} bindus), while the lightest band is ${SIGNS[weakIdx].english} (H${weakHouse}: ${signs[weakIdx]} bindus). ` +
      `Kendra avg ${kendraAvg} · Trikona avg ${trikonaAvg} · Upachaya avg ${upachayaAvg} · Dusthana avg ${dusthanaAvg}. ` +
      (verdict === 'Strong'
        ? `Key pillars strongly reinforce ${def.focusLabel}.`
        : verdict === 'Balanced'
          ? `Support for ${def.focusLabel} stays even and responds well to consistent effort.`
          : `Pillar totals sit slightly below the group mean, so ${def.focusLabel} relies more on dasha timing and targeted focus.`);

    return {
      id: def.id,
      label: def.label,
      planets: def.planets,
      description: def.description,
      signs,
      total,
      meanPerSign,
      kendraAvg,
      trikonaAvg,
      upachayaAvg,
      dusthanaAvg,
      strongestSignName: SIGNS[strongIdx].english,
      strongestSignBindus: signs[strongIdx],
      weakestSignName: SIGNS[weakIdx].english,
      weakestSignBindus: signs[weakIdx],
      verdict,
      prediction,
    };
  });

  const benefics = groups.find((g) => g.id === 'benefics')!;
  const malefics = groups.find((g) => g.id === 'malefics')!;
  const delta = benefics.total - malefics.total;
  const headline =
    `Collective Benefics (${benefics.total}) exceed Structural/Hard Planets (${malefics.total}) by +${delta} bindus across the zodiac (note: raw fixed sums are Jup+Ven+Mer = 162 vs Sun+Mar+Sat = 126; compare house-set averages to read natal distribution).`;

  return {
    groups,
    beneficVsMaleficDelta: delta,
    headline,
    note:
      'Samudaya Ashtakavarga isolates functional planetary subsets rather than summing all 7 planets into 337-bindu SAV. Because planetary totals are mathematically fixed, the diagnostic signal lies in each group’s Kendra, Trikona, Upachaya, and Dusthana averages relative to its own mean.',
  };
}

// ============================================================================
// 2. Lagna Ashtakavarga (Ascendant BAV — exact 49-bindu invariant, BPHS Ch. 66)
// ============================================================================

export function buildLagnaBavAnalysis(
  calcResult: CalculationResult,
): AshtakavargaLagnaBavAnalysis {
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const baseSignMap = {} as Record<AshtakavargaContributorId, number>;
  for (const p of SEVEN_PLANETS) {
    baseSignMap[p] = calcResult.planets.find((pos) => pos.id === p)?.signIndex ?? lagnaSignIndex;
  }
  baseSignMap.Lagna = lagnaSignIndex;

  const rows: AshtakavargaLagnaBavRow[] = CONTRIBUTOR_ORDER.map((contributor) => {
    const offsets = LAGNA_BAV_OFFSETS[contributor];
    const baseSign = baseSignMap[contributor];
    const bindusBySign = new Array<number>(12).fill(0);
    for (const offset of offsets) {
      bindusBySign[(baseSign + offset - 1) % 12] += 1;
    }
    return {
      contributor,
      bindusBySign,
      total: bindusBySign.reduce((sum, v) => sum + v, 0),
      offsetsFromContributor: [...offsets],
    };
  });

  const columnTotals = new Array<number>(12).fill(0);
  for (let s = 0; s < 12; s++) {
    columnTotals[s] = rows.reduce((sum, r) => sum + r.bindusBySign[s], 0);
  }
  const grandTotal = columnTotals.reduce((sum, v) => sum + v, 0);
  const combinedWithSavTotal = calcResult.phase2.ashtakavarga.sarva.total + grandTotal;
  const natalLagnaBindus = columnTotals[lagnaSignIndex];

  let strongIdx = 0;
  let weakIdx = 0;
  for (let s = 1; s < 12; s++) {
    if (columnTotals[s] > columnTotals[strongIdx]) strongIdx = s;
    if (columnTotals[s] < columnTotals[weakIdx]) weakIdx = s;
  }

  const vitalityBand: AshtakavargaLagnaBavAnalysis['vitalityBand'] =
    natalLagnaBindus >= 5
      ? 'High Vitality & Agency'
      : natalLagnaBindus >= 3
        ? 'Steady Vitality'
        : 'Pacing & Structure Helpful';

  const strongestHouse = wholeSignHouse(strongIdx, lagnaSignIndex);
  const weakestHouse = wholeSignHouse(weakIdx, lagnaSignIndex);

  const prediction =
    `Your natal Lagna (${SIGNS[lagnaSignIndex].english}) holds ${natalLagnaBindus}/8 Lagna-BAV bindus → ${vitalityBand}. ` +
    (natalLagnaBindus >= 5
      ? 'Strong Ascendant bindus classically reinforce physical resilience, clear personal presence, and self-directed initiative. '
      : natalLagnaBindus >= 3
        ? 'Balanced Ascendant bindus give steady stamina; vitality responds reliably to regular rest, exercise, and clear priorities. '
        : 'Lighter Ascendant bindus favor thoughtful pacing, preventive health habits, and leveraging supportive allies rather than over-extending solo. ') +
    `Across the 12 signs, personal initiative flows easiest through ${SIGNS[strongIdx].english} (H${strongestHouse}: ${columnTotals[strongIdx]}/8) and asks for patience in ${SIGNS[weakIdx].english} (H${weakestHouse}: ${columnTotals[weakIdx]}/8).`;

  return {
    rows,
    columnTotals,
    grandTotal,
    combinedWithSavTotal,
    natalLagnaSignIndex: lagnaSignIndex,
    natalLagnaSignName: SIGNS[lagnaSignIndex].english,
    natalLagnaBindus,
    vitalityBand,
    strongestHouse,
    strongestSignName: SIGNS[strongIdx].english,
    strongestBindus: columnTotals[strongIdx],
    weakestHouse,
    weakestSignName: SIGNS[weakIdx].english,
    weakestBindus: columnTotals[weakIdx],
    prediction,
    variantNote:
      'BPHS Ch. 66 Lagna Ashtakavarga uses the 7 planets’ Lagna-row offsets plus Lagna-self [3, 6, 10, 11] = 49 bindus (337 + 49 = 386 is a combined study sum only). Standard SAV in this app remains strictly 337 bindus with its classical 28-bindu average: C.S. Patel cautions that adding Lagna BAV into SAV double-counts the Lagna’s contributions and would shift the average to 32, which no classical text uses as the turning point. Classically Lagna BAV is also applied in Ayurdaya longevity arithmetic; here it is framed as vitality, constitution, and self-directed initiative. Minor regional edition variants exist for the Lagna-self row.',
  };
}

// ============================================================================
// 3. Chhidra (0-Bindu Void/Hole) vs. Poorna (8-Bindu Full/Over-Intensity)
// ============================================================================

export function buildChhidraPoornaAnalysis(
  calcResult: CalculationResult,
  lagnaBav: AshtakavargaLagnaBavAnalysis,
): AshtakavargaChhidraPoornaAnalysis {
  const bhinna = calcResult.phase2.ashtakavarga.bhinna;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const chhidraCells: AshtakavargaExtremeCell[] = [];
  const poornaCells: AshtakavargaExtremeCell[] = [];
  const nearPoornaCells: AshtakavargaExtremeCell[] = [];

  const scanSeries = (series: AshtakavargaContributorId, signs: number[]) => {
    for (let s = 0; s < 12; s++) {
      const bindus = signs[s];
      const signName = SIGNS[s].english;
      const houseFromLagna = wholeSignHouse(s, lagnaSignIndex);
      if (bindus === 0) {
        chhidraCells.push({
          series,
          signIndex: s,
          signName,
          houseFromLagna,
          bindus: 0,
          reading:
            `Chhidra (Void / Hole): ${series} holds 0/8 bindus in ${signName} (H${houseFromLagna}). ` +
            'Classically a weak link — avoid high-stakes gambles when this factor transits here and keep routines, reserves, and clear communication steady.',
        });
      } else if (bindus === 8) {
        poornaCells.push({
          series,
          signIndex: s,
          signName,
          houseFromLagna,
          bindus: 8,
          reading:
            `Poorna (Complete / Full Saturation): ${series} holds all 8/8 bindus in ${signName} (H${houseFromLagna}). ` +
            'Paradoxically, maximum saturation can bring over-intensity, perfectionism, or excess pressure alongside strong capability — channel it deliberately with balance and moderation.',
        });
      } else if (bindus === 7) {
        nearPoornaCells.push({
          series,
          signIndex: s,
          signName,
          houseFromLagna,
          bindus: 7,
          reading:
            `Near-Poorna (7/8 bindus): ${series} sits just below full saturation in ${signName} (H${houseFromLagna}) — highly potent yet slightly more flexible than an exact 8/8 concentration.`,
        });
      }
    }
  };

  for (const p of SEVEN_PLANETS) scanSeries(p, bhinna[p].signs);
  scanSeries('Lagna', lagnaBav.columnTotals);

  const headline =
    `${chhidraCells.length} Chhidra (0-bindu void${chhidraCells.length === 1 ? '' : 's'}) · ` +
    `${poornaCells.length} Poorna (8-bindu full peak${poornaCells.length === 1 ? '' : 's'})` +
    (nearPoornaCells.length > 0 ? ` · ${nearPoornaCells.length} near-Poorna (7-bindu)` : '') +
    ' across 7 planets + Lagna.';

  const guidance =
    'Chhidra signs (0) highlight where support is thin and call for patience, backups, and self-care. Poorna signs (8) bring extraordinary momentum that paradoxically demands restraint so intensity does not tip into over-extension, rigidity, or burnout.';

  return {
    chhidraCells,
    poornaCells,
    nearPoornaCells,
    headline,
    guidance,
  };
}

// ============================================================================
// 4. Explicit Rashi & Graha Gunakara Breakdown
// ============================================================================

export function buildGunakaraAnalysis(
  calcResult: CalculationResult,
): AshtakavargaGunakaraAnalysis {
  const sodhita = calcResult.phase2.ashtakavarga.sodhita;

  const rashiMultipliers = RASHI_GUNAKARA.map((multiplier, signIndex) => ({
    signIndex,
    signName: SIGNS[signIndex].english,
    multiplier,
  }));

  const grahaMultipliers = SEVEN_PLANETS.map((planet) => ({
    planet,
    multiplier: GRAHA_GUNAKARA[planet],
  }));

  const planetSignIndices = {} as Record<SevenPlanetId, number>;
  for (const p of SEVEN_PLANETS) {
    planetSignIndices[p] =
      calcResult.planets.find((pos) => pos.id === p)?.signIndex ?? calcResult.ascendant.signIndex;
  }

  const planetRows: AshtakavargaGunakaraPlanetRow[] = SEVEN_PLANETS.map((planet) => {
    const row = sodhita?.pindaByPlanet[planet];
    const ekaSigns = sodhita?.ekadhipatyaBhinna[planet].signs ?? new Array<number>(12).fill(0);

    const rashiParts: string[] = [];
    for (let s = 0; s < 12; s++) {
      if (ekaSigns[s] > 0) {
        rashiParts.push(`${SIGNS[s].short} ${ekaSigns[s]}×${RASHI_GUNAKARA[s]}`);
      }
    }

    const grahaParts: string[] = [];
    for (const q of SEVEN_PLANETS) {
      const qSign = planetSignIndices[q];
      if (ekaSigns[qSign] > 0) {
        grahaParts.push(`${q.slice(0, 3)} ${ekaSigns[qSign]}×${GRAHA_GUNAKARA[q]}`);
      }
    }

    return {
      planet,
      grahaGunakara: GRAHA_GUNAKARA[planet],
      rashiPinda: row?.rashiPinda ?? 0,
      grahaPinda: row?.grahaPinda ?? 0,
      sodhyaPinda: row?.sodhyaPinda ?? 0,
      reducedTotalBindus: row?.reducedTotalBindus ?? 0,
      rashiTerms: rashiParts.length > 0 ? rashiParts.join(' + ') : 'All signs reduced to 0',
      grahaTerms: grahaParts.length > 0 ? grahaParts.join(' + ') : 'No occupied signs retain bindus',
    };
  });

  return {
    rashiMultipliers,
    grahaMultipliers,
    planetRows,
    note:
      'Fixed BPHS Ch. 71 Gunakara multipliers convert Trikona + Ekadhipatya reduced bindus into Rashi Pinda and Graha Pinda; summing both yields each planet’s Shodhya Pinda.',
  };
}

// ============================================================================
// 5. Kakshya-Pinda & Yoga-Pinda Refinements
// ============================================================================

const DIGNITY_WEIGHT: Record<DignityLevel, number> = {
  Exalted: 1.25,
  Moolatrikona: 1.2,
  'Own Sign': 1.15,
  'Great Friend': 1.1,
  Friend: 1.05,
  Neutral: 1.0,
  Enemy: 0.9,
  'Great Enemy': 0.85,
  Debilitated: 0.8,
};

const KENDRA_TRIKONA_HOUSES = new Set([1, 4, 5, 7, 9, 10]);

export function buildKakshyaYogaPindaAnalysis(
  calcResult: CalculationResult,
): AshtakavargaKakshyaYogaPindaAnalysis {
  const av = calcResult.phase2.ashtakavarga;
  const sodhita = av.sodhita;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const yogas = calcResult.phase2.yogas ?? [];

  const intermediate = SEVEN_PLANETS.map((planet) => {
    const pos = calcResult.planets.find((p) => p.id === planet);
    const dignity: DignityLevel = pos?.dignity ?? 'Neutral';
    const dignityMultiplier = DIGNITY_WEIGHT[dignity];

    // Kakshya-Pinda: sum across all 12 signs of each contributor's bindus weighted by Graha Gunakara (Lagna = 1)
    let rawKakshyaWeightedSum = 0;
    for (let s = 0; s < 12; s++) {
      const contributors = av.kakshyaMap[planet]?.[s] ?? [];
      for (const c of contributors) {
        if (c === 'Lagna') {
          rawKakshyaWeightedSum += 1;
        } else if ((SEVEN_PLANETS as string[]).includes(c)) {
          rawKakshyaWeightedSum += GRAHA_GUNAKARA[c as SevenPlanetId];
        }
      }
    }
    const kakshyaPinda = round1(rawKakshyaWeightedSum * dignityMultiplier);

    // Yoga-Pinda: Sodhya Pinda scaled by reduced Kendra/Trikona concentration + active yoga participation
    const sodhyaPinda = sodhita ? sodhita.pindaByPlanet[planet].sodhyaPinda : null;
    const ekaSigns = sodhita?.ekadhipatyaBhinna[planet].signs ?? new Array<number>(12).fill(0);
    const reducedTotal = ekaSigns.reduce((sum, v) => sum + v, 0);
    let ktSum = 0;
    for (let s = 0; s < 12; s++) {
      const h = wholeSignHouse(s, lagnaSignIndex);
      if (KENDRA_TRIKONA_HOUSES.has(h)) ktSum += ekaSigns[s];
    }
    const kendraTrikonaReducedShare = reducedTotal > 0 ? round2(ktSum / reducedTotal) : 0;

    // Count active classical yogas whose involvedPlanets include this planet
    const activeYogaCount = yogas.filter(
      (y) => y.isPresent && y.involvedPlanets.includes(planet),
    ).length;

    const yogaFactor = 0.75 + 0.5 * kendraTrikonaReducedShare + Math.min(0.35, activeYogaCount * 0.07);
    const yogaPinda = sodhyaPinda !== null ? round1(sodhyaPinda * yogaFactor) : 0;

    return {
      planet,
      rawKakshyaWeightedSum,
      dignityMultiplier,
      dignityLabel: dignity,
      kakshyaPinda,
      sodhyaPinda,
      kendraTrikonaReducedShare,
      activeYogaCount,
      yogaPinda,
    };
  });

  const kakshyaOrder = [...intermediate].sort((a, b) => b.kakshyaPinda - a.kakshyaPinda);
  const yogaOrder = [...intermediate].sort((a, b) => b.yogaPinda - a.yogaPinda);
  const kRank = new Map(kakshyaOrder.map((r, i) => [r.planet, i + 1]));
  const yRank = new Map(yogaOrder.map((r, i) => [r.planet, i + 1]));

  const rows: AshtakavargaKakshyaYogaPindaRow[] = intermediate.map((item) => {
    const kr = kRank.get(item.planet) ?? 7;
    const yr = yRank.get(item.planet) ?? 7;
    const pctKt = Math.round(item.kendraTrikonaReducedShare * 100);

    const reading =
      `Kakshya-Pinda ${item.kakshyaPinda} (#${kr}/7) reflects ${item.dignityLabel} dignity (×${item.dignityMultiplier}) over weighted contributor sum ${item.rawKakshyaWeightedSum}. ` +
      `Yoga-Pinda ${item.yogaPinda} (#${yr}/7) reflects ${pctKt}% reduced bindus in Kendra/Trikona houses and ${item.activeYogaCount} active classical yoga${item.activeYogaCount === 1 ? '' : 's'}.`;

    return {
      ...item,
      kakshyaPindaRank: kr,
      yogaPindaRank: yr,
      reading,
    };
  });

  return {
    rows,
    topKakshyaPlanet: kakshyaOrder[0].planet,
    topYogaPlanet: yogaOrder[0].planet,
    traditionNote:
      'Because regional South Indian and Jaimini-adjacent lineages vary in exact Kakshya-Pinda and Yoga-Pinda coefficients, this module displays transparent, deterministic formulas: Kakshya-Pinda = (weighted Kakshya contributor sum × dignity multiplier); Yoga-Pinda = Sodhya Pinda × (0.75 + 0.50 × Kendra/Trikona reduced-bindu share + min(0.35, yogaCount × 0.07)). Use strictly as comparative potency indices.',
  };
}
