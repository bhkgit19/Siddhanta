import type {
  AshtakavargaResult,
  NodeMode,
  PlanetId,
  SevenPlanetId,
  SodhitaAshtakavargaResult,
  SodhitaPindaRow,
  TransitPlanetOverlay,
} from '../shared/types.ts';
import { SIGNS, formatDms, getNakshatraInfo, getWholeSignHouse } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';

type ContributorId = SevenPlanetId | 'Lagna';

/**
 * Classical Kakshya lord sequence (8 equal 3°45' spans per 30° sign, BPHS Ch. 66).
 */
export const KAKSHYA_LORDS: ContributorId[] = [
  'Saturn',
  'Jupiter',
  'Mars',
  'Sun',
  'Venus',
  'Mercury',
  'Moon',
  'Lagna',
];

/**
 * Exact BPHS Ch. 66–72 Bhinna Ashtakavarga benefic bindu house offsets (1-indexed from contributor).
 * Mathematical invariants:
 *   Sun=48, Moon=49, Mars=39, Mercury=54, Jupiter=56, Venus=52, Saturn=39 -> SAV Total = 337.
 */
const BAV_TABLES: Record<SevenPlanetId, Record<ContributorId, number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

/**
 * Classical BPHS Ch. 71 Rashi Gunakara (Sign Multipliers) Aries..Pisces.
 */
const RASHI_MULTIPLIERS: readonly number[] = [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12];

/**
 * Classical BPHS Ch. 71 Graha Gunakara (Planet Multipliers).
 */
const GRAHA_MULTIPLIERS: Record<SevenPlanetId, number> = {
  Sun: 5,
  Moon: 5,
  Mars: 8,
  Mercury: 5,
  Jupiter: 10,
  Venus: 7,
  Saturn: 5,
};

const TRIKONA_GROUPS: ReadonlyArray<[number, number, number]> = [
  [0, 4, 8], // Fire: Aries, Leo, Sagittarius
  [1, 5, 9], // Earth: Taurus, Virgo, Capricorn
  [2, 6, 10], // Air: Gemini, Libra, Aquarius
  [3, 7, 11], // Water: Cancer, Scorpio, Pisces
];

/** Dual-ruled sign pairs for Ekadhipatya Shodhana (Sun & Moon rule single signs and are skipped). */
const EKADHIPATYA_PAIRS: ReadonlyArray<[number, number]> = [
  [0, 7], // Mars: Aries, Scorpio
  [1, 6], // Venus: Taurus, Libra
  [2, 5], // Mercury: Gemini, Virgo
  [8, 11], // Jupiter: Sagittarius, Pisces
  [9, 10], // Saturn: Capricorn, Aquarius
];

/**
 * Trikona Shodhana (BPHS Ch. 71) on a 12-sign BAV array.
 */
export function applyTrikonaShodhana(signs: readonly number[]): number[] {
  const out = [...signs];
  for (const [a, b, c] of TRIKONA_GROUPS) {
    const vals = [out[a], out[b], out[c]];
    const zeroCount = vals.filter((v) => v === 0).length;
    if (zeroCount === 3) continue;
    if (zeroCount === 2) {
      // BPHS Ch. 71: if two signs in a trine have 0, reduce the remaining sign to 0 as well.
      out[a] = 0;
      out[b] = 0;
      out[c] = 0;
      continue;
    }
    if (zeroCount === 1) {
      // One sign is already 0 -> min is 0, no subtraction.
      continue;
    }
    const minVal = Math.min(out[a], out[b], out[c]);
    out[a] -= minVal;
    out[b] -= minVal;
    out[c] -= minVal;
  }
  return out;
}

/**
 * Ekadhipatya Shodhana (BPHS Ch. 71) applied after Trikona Shodhana,
 * using D-1 occupancy of the 7 classical planets.
 */
export function applyEkadhipatyaShodhana(
  trikonaSigns: readonly number[],
  occupiedSigns: ReadonlySet<number>,
): number[] {
  const out = [...trikonaSigns];
  for (const [a, b] of EKADHIPATYA_PAIRS) {
    const va = out[a];
    const vb = out[b];
    if (va === 0 || vb === 0) continue; // No reduction if either sign is already 0

    const occA = occupiedSigns.has(a);
    const occB = occupiedSigns.has(b);

    if (occA && occB) {
      // Both occupied: no reduction
      continue;
    }

    if (!occA && !occB) {
      // Neither occupied: if equal, both become 0; if unequal, both take the smaller figure
      if (va === vb) {
        out[a] = 0;
        out[b] = 0;
      } else {
        const m = Math.min(va, vb);
        out[a] = m;
        out[b] = m;
      }
      continue;
    }

    // Exactly one sign is occupied and the other is empty
    const occIdx = occA ? a : b;
    const empIdx = occA ? b : a;
    const vOcc = out[occIdx];
    const vEmp = out[empIdx];

    if (vEmp <= vOcc) {
      // Empty sign has equal or fewer bindus -> empty sign becomes 0
      out[empIdx] = 0;
    } else {
      // Empty sign has more bindus than occupied sign -> reduce empty sign to match occupied sign
      out[empIdx] = vOcc;
    }
  }
  return out;
}

/**
 * Compute Sodhita Ashtakavarga (Trikona + Ekadhipatya Shodhana) & Pinda Sadhana (Rashi + Graha Pinda)
 * per BPHS Ch. 71. Preserves raw 337-point SAV untouched and produces a separate transit efficacy index.
 */
export function computeSodhitaAshtakavarga(
  bhinna: Record<SevenPlanetId, { signs: number[]; total: number }>,
  planetSignIndices: Record<SevenPlanetId, number>,
): SodhitaAshtakavargaResult {
  const occupiedSigns = new Set<number>(Object.values(planetSignIndices));
  const trikonaBhinna = {} as SodhitaAshtakavargaResult['trikonaBhinna'];
  const ekadhipatyaBhinna = {} as SodhitaAshtakavargaResult['ekadhipatyaBhinna'];
  const pindaByPlanet = {} as SodhitaAshtakavargaResult['pindaByPlanet'];
  const sodhitaSarvaSigns = new Array<number>(12).fill(0);

  for (const p of SEVEN_PLANETS) {
    const tri = applyTrikonaShodhana(bhinna[p].signs);
    const eka = applyEkadhipatyaShodhana(tri, occupiedSigns);
    const triTotal = tri.reduce((acc, v) => acc + v, 0);
    const ekaTotal = eka.reduce((acc, v) => acc + v, 0);

    trikonaBhinna[p] = { signs: tri, total: triTotal };
    ekadhipatyaBhinna[p] = { signs: eka, total: ekaTotal };

    for (let s = 0; s < 12; s++) {
      sodhitaSarvaSigns[s] += eka[s];
    }

    // Rashi Pinda = sum(reduced_bindu[s] * RASHI_MULTIPLIERS[s])
    let rashiPinda = 0;
    for (let s = 0; s < 12; s++) {
      rashiPinda += eka[s] * RASHI_MULTIPLIERS[s];
    }

    // Graha Pinda = sum over 7 planets q of (reduced_bindu[sign(q)] * GRAHA_MULTIPLIERS[q])
    let grahaPinda = 0;
    for (const q of SEVEN_PLANETS) {
      const qSign = planetSignIndices[q];
      grahaPinda += eka[qSign] * GRAHA_MULTIPLIERS[q];
    }

    const row: SodhitaPindaRow = {
      planet: p,
      rashiPinda,
      grahaPinda,
      sodhyaPinda: rashiPinda + grahaPinda,
      reducedTotalBindus: ekaTotal,
    };
    pindaByPlanet[p] = row;
  }

  const sodhitaTotal = sodhitaSarvaSigns.reduce((acc, v) => acc + v, 0);
  const maxSodhitaSign = Math.max(1, ...sodhitaSarvaSigns);
  const meanSodhitaSign = sodhitaTotal / 12;

  // Normalized 0..100 transit efficacy per rashi combining relative Sodhita SAV share and absolute density
  const transitEfficacyBySign = sodhitaSarvaSigns.map((val) => {
    const relToMax = (val / maxSodhitaSign) * 65;
    const relToMean = meanSodhitaSign > 0 ? Math.min(1.8, val / meanSodhitaSign) * 20 : 0;
    const raw = Math.round(Math.max(5, Math.min(100, relToMax + relToMean)));
    return raw;
  });

  return {
    trikonaBhinna,
    ekadhipatyaBhinna,
    sodhitaSarva: { signs: sodhitaSarvaSigns, total: sodhitaTotal },
    pindaByPlanet,
    transitEfficacyBySign,
    citation: 'BPHS Ch. 71 (Trikona Shodhana, Ekadhipatya Shodhana & Rashi/Graha Pinda Sadhana)',
  };
}

export function computeAshtakavarga(
  lagnaSignIndex: number,
  planetSignIndices: Record<SevenPlanetId, number>,
): AshtakavargaResult {
  const contributors: Record<ContributorId, number> = {
    ...planetSignIndices,
    Lagna: lagnaSignIndex,
  };

  const bhinna = {} as AshtakavargaResult['bhinna'];
  const kakshyaMap = {} as AshtakavargaResult['kakshyaMap'];
  const sarvaSigns = new Array<number>(12).fill(0);

  for (const target of SEVEN_PLANETS) {
    const signs = new Array<number>(12).fill(0);
    const kMap: Record<number, string[]> = {};
    for (let s = 0; s < 12; s++) {
      kMap[s] = [];
    }

    const table = BAV_TABLES[target];
    for (const contrib of KAKSHYA_LORDS) {
      const baseSign = contributors[contrib];
      for (const offset of table[contrib]) {
        const targetSign = (baseSign + offset - 1) % 12;
        signs[targetSign] += 1;
        kMap[targetSign].push(contrib);
      }
    }

    const total = signs.reduce((a, b) => a + b, 0);
    bhinna[target] = { signs, total };
    kakshyaMap[target] = kMap;

    for (let s = 0; s < 12; s++) {
      sarvaSigns[s] += signs[s];
    }
  }

  const sarvaTotal = sarvaSigns.reduce((a, b) => a + b, 0);
  const sodhita = computeSodhitaAshtakavarga(bhinna, planetSignIndices);

  return {
    bhinna,
    sarva: { signs: sarvaSigns, total: sarvaTotal },
    kakshyaMap,
    sodhita,
    citation: 'BPHS Ch. 66–72 (Bhinna & Sarva Ashtakavarga — 337 total bindus + Sodhita Shodhana)',
  };
}

/**
 * Classical Gochara (transit from natal Moon) favorable houses & Vedha obstruction pairs (Phaladeepika Ch. 26).
 */
const GOCHARA_FAVORABLE_AND_VEDHA: Record<PlanetId, Record<number, number>> = {
  Sun: { 3: 9, 6: 12, 10: 4, 11: 5 },
  Moon: { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 },
  Mars: { 3: 12, 6: 9, 11: 5 },
  Mercury: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
  Jupiter: { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
  Venus: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3 },
  Saturn: { 3: 12, 6: 9, 11: 5 },
  Rahu: { 3: 12, 6: 9, 11: 5 },
  Ketu: { 3: 12, 6: 9, 11: 5 },
};

export function evaluateTransitOverlay(
  natalLagnaSignIndex: number,
  natalMoonSignIndex: number,
  ashtakavarga: AshtakavargaResult,
  transitPlanets: Array<{ id: PlanetId; lon: number; speedLon: number }>,
  nodeMode: NodeMode = 'true',
): TransitPlanetOverlay[] {
  // Build map of houses from natal Moon currently occupied by transiting planets (for Vedha check)
  const houseFromMoonMap = new Map<number, PlanetId[]>();
  for (const tp of transitPlanets) {
    const signIndex = Math.floor(tp.lon / 30) % 12;
    const hMoon = getWholeSignHouse(signIndex, natalMoonSignIndex);
    const list = houseFromMoonMap.get(hMoon) ?? [];
    list.push(tp.id);
    houseFromMoonMap.set(hMoon, list);
  }

  return transitPlanets.map((tp) => {
    const signIndex = Math.floor(tp.lon / 30) % 12;
    const degreeInSign = tp.lon % 30;
    const nak = getNakshatraInfo(tp.lon);
    const houseFromLagna = getWholeSignHouse(signIndex, natalLagnaSignIndex);
    const houseFromMoon = getWholeSignHouse(signIndex, natalMoonSignIndex);
    const isSeven = (SEVEN_PLANETS as string[]).includes(tp.id);

    const kakshyaIdx = Math.min(7, Math.floor(degreeInSign / 3.75));
    const kakshyaLord = KAKSHYA_LORDS[kakshyaIdx];

    let bavBindus: number | null = null;
    let kakshyaBinduPresent: boolean | null = null;
    if (isSeven) {
      const sp = tp.id as SevenPlanetId;
      bavBindus = ashtakavarga.bhinna[sp].signs[signIndex];
      kakshyaBinduPresent = ashtakavarga.kakshyaMap[sp][signIndex].includes(kakshyaLord);
    }

    const savBindus = ashtakavarga.sarva.signs[signIndex];

    // Check classical Gochara & Vedha
    const favMap = GOCHARA_FAVORABLE_AND_VEDHA[tp.id];
    const vedhaHouse = favMap[houseFromMoon];
    let vedhaNote: string | null = null;
    let isFavorableGochara = vedhaHouse !== undefined;

    if (vedhaHouse !== undefined) {
      const obstructors = (houseFromMoonMap.get(vedhaHouse) ?? []).filter((other) => {
        if (other === tp.id) return false;
        // Classical exceptions: Sun/Saturn do not cause Vedha to each other; Moon/Mercury do not cause Vedha to each other
        if ((tp.id === 'Sun' && other === 'Saturn') || (tp.id === 'Saturn' && other === 'Sun')) return false;
        if ((tp.id === 'Moon' && other === 'Mercury') || (tp.id === 'Mercury' && other === 'Moon')) return false;
        return true;
      });
      if (obstructors.length > 0) {
        if (bavBindus !== null && bavBindus >= 5 && savBindus >= 30) {
          // Classical Ashtakavarga Vedha Override: high BAV (5+) in a strong SAV sign (30+)
          // retains enough strength to resist/break through minor Vedha obstruction.
          vedhaNote = `Vedha from H${vedhaHouse} (${obstructors.join(', ')}) — overridden via AV strength (${bavBindus}/8 BAV, ${savBindus} SAV)`;
          isFavorableGochara = true;
        } else {
          vedhaNote = `Vedha from H${vedhaHouse} (${obstructors.join(', ')})`;
          isFavorableGochara = false;
        }
      }
    }

    let gocharaVerdict: TransitPlanetOverlay['gocharaVerdict'] = 'Neutral';
    if (isFavorableGochara && (bavBindus === null || bavBindus >= 4)) {
      gocharaVerdict = 'Favorable';
    } else if (!isFavorableGochara && (bavBindus !== null && bavBindus <= 3)) {
      gocharaVerdict = 'Challenging';
    } else if (vedhaNote) {
      gocharaVerdict = 'Neutral';
    } else if (bavBindus !== null && bavBindus >= 5) {
      gocharaVerdict = 'Favorable';
    } else if (bavBindus !== null && bavBindus <= 2) {
      gocharaVerdict = 'Challenging';
    }

    return {
      id: tp.id,
      longitude: Number(tp.lon.toFixed(6)),
      speedLongitude: Number(tp.speedLon.toFixed(6)),
      signIndex,
      signName: SIGNS[signIndex].english,
      degreeFormatted: formatDms(degreeInSign).formatted,
      isRetrograde:
        (tp.id === 'Rahu' || tp.id === 'Ketu') && nodeMode === 'mean' ? true : tp.speedLon < 0,
      nakshatraName: nak.nakshatraName,
      pada: nak.pada,
      houseFromLagna,
      houseFromMoon,
      bavBindus,
      savBindus,
      kakshyaLord,
      kakshyaBinduPresent,
      gocharaVerdict,
      vedhaNote,
    };
  });
}
