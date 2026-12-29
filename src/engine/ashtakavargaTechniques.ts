import type {
  AshtakavargaBalancingAnalysis,
  AshtakavargaBalancingGroup,
  AshtakavargaBalancingGroupId,
  AshtakavargaBavBand,
  AshtakavargaConfluenceAnalysis,
  AshtakavargaConfluenceBand,
  AshtakavargaConfluenceRow,
  AshtakavargaContributorId,
  AshtakavargaHousePrediction,
  AshtakavargaPavAnalysis,
  AshtakavargaPavMatrix,
  AshtakavargaPlanetPrediction,
  AshtakavargaPurushartha,
  AshtakavargaRemedialFocusAnalysis,
  AshtakavargaRemedialFocusEntry,
  AshtakavargaSavBand,
  AshtakavargaZeroBinduAnalysis,
  AshtakavargaZeroBinduCell,
  AshtakavargaZeroBinduSecondaryTrigger,
  AshtakavargaZeroBinduTransitTrigger,
  CalculationResult,
  EthicalRemedyItem,
  PlanetId,
  SevenPlanetId,
  TransitOverlayResult,
} from '../shared/types.ts';
import { SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';
import { PLANET_DEITY_PROFILES } from './phase4Narratives.ts';

/**
 * Extended Ashtakavarga Mahanibandha technique builders.
 *
 * All numeric scores are relative 0..100 heuristic indices for explanation and
 * comparison only. They are NOT calibrated probabilities and must not be read
 * as deterministic predictions, medical advice or lifespan estimates.
 */

const CONTRIBUTOR_ORDER: AshtakavargaContributorId[] = [...SEVEN_PLANETS, 'Lagna'];
const DUSTHANA_HOUSES = new Set([6, 8, 12]);

const HOUSE_TOPIC_SHORT: Record<number, string> = {
  1: 'body, self and vitality',
  2: 'wealth, speech and family',
  3: 'courage, siblings and initiative',
  4: 'home, mother and comforts',
  5: 'learning, children and creativity',
  6: 'service, health and disputes',
  7: 'partnership and public dealings',
  8: 'transformation, vulnerability and shared resources',
  9: 'fortune, dharma and higher learning',
  10: 'career, authority and karma',
  11: 'gains, income and networks',
  12: 'expenses, sleep and moksha',
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function isSevenPlanetId(value: string): value is SevenPlanetId {
  return (SEVEN_PLANETS as string[]).includes(value);
}

function wholeSignHouse(signIndex: number, lagnaSignIndex: number): number {
  return ((signIndex - lagnaSignIndex + 12) % 12) + 1;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function computePindaRanks(
  ashtakavarga: CalculationResult['phase2']['ashtakavarga'],
): Record<SevenPlanetId, number> | null {
  const sodhita = ashtakavarga.sodhita;
  if (!sodhita) return null;
  const sorted = [...SEVEN_PLANETS].sort((a, b) => {
    const diff = sodhita.pindaByPlanet[b].sodhyaPinda - sodhita.pindaByPlanet[a].sodhyaPinda;
    if (diff !== 0) return diff;
    return SEVEN_PLANETS.indexOf(a) - SEVEN_PLANETS.indexOf(b);
  });
  const ranks = {} as Record<SevenPlanetId, number>;
  sorted.forEach((planet, idx) => {
    ranks[planet] = idx + 1;
  });
  return ranks;
}

// ============================================================================
// 1. PAV — Prastara / Panna Ashtakavarga 8 × 12 matrices
// ============================================================================

export function buildPavAnalysis(
  ashtakavarga: CalculationResult['phase2']['ashtakavarga'],
): AshtakavargaPavAnalysis {
  const byPlanet = {} as Record<SevenPlanetId, AshtakavargaPavMatrix>;
  const signNames = SIGNS.map((sign) => sign.english);

  for (const planet of SEVEN_PLANETS) {
    const rows = CONTRIBUTOR_ORDER.map((contributor) => {
      const bindusBySign = new Array<number>(12).fill(0);
      for (let signIndex = 0; signIndex < 12; signIndex++) {
        const contributors = ashtakavarga.kakshyaMap[planet]?.[signIndex] ?? [];
        bindusBySign[signIndex] = contributors.filter((entry) => entry === contributor).length;
      }
      return {
        contributor,
        bindusBySign,
        total: bindusBySign.reduce((sum, value) => sum + value, 0),
      };
    });

    const columnTotals = new Array<number>(12).fill(0);
    for (let signIndex = 0; signIndex < 12; signIndex++) {
      columnTotals[signIndex] = rows.reduce(
        (sum, row) => sum + row.bindusBySign[signIndex],
        0,
      );
    }
    const grandTotal = columnTotals.reduce((sum, value) => sum + value, 0);
    const bav = ashtakavarga.bhinna[planet];
    const checksumMatchesBav =
      grandTotal === bav.total && columnTotals.every((value, idx) => value === bav.signs[idx]);

    byPlanet[planet] = {
      planet,
      rows,
      columnTotals,
      grandTotal,
      signNames,
      checksumMatchesBav,
    };
  }

  return {
    contributorOrder: [...CONTRIBUTOR_ORDER],
    signNames,
    byPlanet,
    note:
      'Prastara (PAV) shows which of the eight contributors — the seven planets plus Lagna — add each bindu to a planet’s 12-sign Bhinna Ashtakavarga. Row sums are each contributor’s bindu count to that planet; column sums must reproduce the target planet’s BAV exactly, and the grand total preserves the classical 337-bindu Sarva invariant when all seven matrices are added.',
    citation:
      'BPHS Ch. 66–68 (Prastara / Panna Ashtakavarga — eight contributor rows) & Ch. 72 (Sarva Ashtakavarga total 337); Ashtakavarga Mahanibandha Ch. 3–5.',
  };
}

// ============================================================================
// 2. Explicit BAV + SAV confluence scoring
// ============================================================================

export function evaluateBavSavConfluence(
  bavBindus: number,
  savBindus: number,
): {
  bavBand: AshtakavargaBavBand;
  savBand: AshtakavargaSavBand;
  band: AshtakavargaConfluenceBand;
  score: number;
} {
  const bavBand: AshtakavargaBavBand =
    bavBindus >= 5 ? 'High (5+)' : bavBindus >= 3 ? 'Medium (3–4)' : 'Low (0–2)';
  const savBand: AshtakavargaSavBand =
    savBindus >= 30 ? 'Excellent' : savBindus >= 25 ? 'Middling' : 'Lean';

  let band: AshtakavargaConfluenceBand;
  if (bavBindus >= 5 && savBindus >= 30) {
    band = 'Peak Confluence';
  } else if ((bavBindus >= 5 && savBindus >= 25) || (bavBindus >= 4 && savBindus >= 30)) {
    band = 'Supported';
  } else if ((bavBindus >= 3 && savBindus >= 25) || bavBindus >= 4) {
    band = 'Mixed';
  } else {
    band = 'Low / Muted';
  }

  const bavComponent = clamp01(bavBindus / 8);
  const savComponent = clamp01((savBindus - 18) / 18);
  const score = Math.round(clamp01(0.55 * bavComponent + 0.45 * savComponent) * 100);

  return { bavBand, savBand, band, score };
}

function buildConfluenceRow(
  planet: SevenPlanetId,
  signIndex: number,
  houseFromLagna: number,
  bavBindus: number,
  savBindus: number,
): AshtakavargaConfluenceRow {
  const evaluation = evaluateBavSavConfluence(bavBindus, savBindus);
  const signName = SIGNS[signIndex].english;
  return {
    planet,
    signIndex,
    signName,
    houseFromLagna,
    bavBindus,
    savBindus,
    bavBand: evaluation.bavBand,
    savBand: evaluation.savBand,
    band: evaluation.band,
    score: evaluation.score,
    note: `${planet} in ${signName} (H${houseFromLagna}): ${bavBindus}/8 BAV (${evaluation.bavBand}) + ${savBindus} SAV (${evaluation.savBand}) → ${evaluation.band} (${evaluation.score}/100 relative confluence index).`,
  };
}

export function buildConfluenceAnalysis(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaConfluenceAnalysis {
  const ashtakavarga = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  const natal: AshtakavargaConfluenceRow[] = [];
  for (const planet of SEVEN_PLANETS) {
    const pos = calcResult.planets.find((entry) => entry.id === planet);
    if (!pos) continue;
    const bavBindus = ashtakavarga.bhinna[planet].signs[pos.signIndex];
    const savBindus = ashtakavarga.sarva.signs[pos.signIndex];
    natal.push(
      buildConfluenceRow(
        planet,
        pos.signIndex,
        wholeSignHouse(pos.signIndex, lagnaSignIndex),
        bavBindus,
        savBindus,
      ),
    );
  }

  const liveTransit: AshtakavargaConfluenceRow[] = [];
  if (transitOverlay) {
    for (const tp of transitOverlay.planets) {
      if (!isSevenPlanetId(tp.id) || tp.bavBindus === null) continue;
      liveTransit.push(
        buildConfluenceRow(tp.id, tp.signIndex, tp.houseFromLagna, tp.bavBindus, tp.savBindus),
      );
    }
  }

  const natalPeakCount = natal.filter((row) => row.band === 'Peak Confluence').length;
  const natalSupportedCount = natal.filter((row) => row.band === 'Supported').length;
  const livePeakCount = liveTransit.filter((row) => row.band === 'Peak Confluence').length;
  const liveSupportedCount = liveTransit.filter((row) => row.band === 'Supported').length;

  const natalHeadline =
    natalPeakCount > 0
      ? `${natalPeakCount} natal peak confluence row(s) and ${natalSupportedCount} supported row(s) across the seven planets.`
      : `${natalSupportedCount} natal supported confluence row(s); no planet currently meets the full BAV ≥5 + SAV ≥30 peak test.`;
  const liveHeadline = transitOverlay
    ? ` Live overlay: ${livePeakCount} peak and ${liveSupportedCount} supported transit row(s).`
    : '';

  return {
    natal,
    liveTransit,
    natalPeakCount,
    natalSupportedCount,
    livePeakCount,
    liveSupportedCount,
    headline: `${natalHeadline}${liveHeadline}`.trim(),
    note:
      'Confluence thresholds: Peak = BAV ≥5 of 8 AND SAV ≥30 (Excellent); Supported = BAV ≥5 with SAV 25–29, OR BAV ≥4 with SAV ≥30; Mixed = BAV 3–4 with SAV ≥25, or BAV ≥4 with lean SAV; Low / Muted = all remaining rows. The 0–100 score blends BAV (55%) and SAV normalized above a lean baseline (45%) for ranking only.',
    citation:
      'BPHS Ch. 66–72 (Bhinna & Sarva Ashtakavarga); Ashtakavarga Mahanibandha Ch. 3 (SAV bands), Ch. 4–5 (Kakshya transit and Graha-janya results).',
  };
}

// ============================================================================
// 3. Bandhuka / Sevaka / Poshaka / Ghataka and Dharma/Artha/Kama/Moksha groups
// ============================================================================

interface BalancingGroupMeta {
  id: AshtakavargaBalancingGroupId;
  sanskritMeaning: string;
  purushartha: AshtakavargaPurushartha;
  houses: [number, number, number];
  classicalPriority: 1 | 2 | 3 | 4;
  classicalNote: string;
}

const BALANCING_GROUP_META: BalancingGroupMeta[] = [
  {
    id: 'Poshaka',
    sanskritMeaning: 'Nourisher',
    purushartha: 'Kama',
    houses: [3, 7, 11],
    classicalPriority: 1,
    classicalNote:
      'Poshaka (3 + 7 + 11, Kama trikona) is first in the classical order Poshaka > Bandhuka > Sevaka > Ghataka. High Poshaka bindus are read as nourishment through initiative, partnerships and gains.',
  },
  {
    id: 'Bandhuka',
    sanskritMeaning: 'Binder / supporter',
    purushartha: 'Dharma',
    houses: [1, 5, 9],
    classicalPriority: 2,
    classicalNote:
      'Bandhuka (1 + 5 + 9, Dharma trikona) is second in the classical order. High Bandhuka bindus are read as support from friends and relatives and dharmic backing.',
  },
  {
    id: 'Sevaka',
    sanskritMeaning: 'Server / worker',
    purushartha: 'Artha',
    houses: [2, 6, 10],
    classicalPriority: 3,
    classicalNote:
      'Sevaka (2 + 6 + 10, Artha trikona) is third in the classical order. High Sevaka bindus are read as benefit arising through service, work and effort.',
  },
  {
    id: 'Ghataka',
    sanskritMeaning: 'Hurdle / afflicting',
    purushartha: 'Moksha',
    houses: [4, 8, 12],
    classicalPriority: 4,
    classicalNote:
      'Ghataka (4 + 8 + 12, Moksha trikona) is last in the classical order. High Ghataka bindus are read as inauspicious (expense, vulnerability, friction); Ghataka below Poshaka is favourable.',
  },
];

export function buildBalancingAnalysis(calcResult: CalculationResult): AshtakavargaBalancingAnalysis {
  const sarvaSigns = calcResult.phase2.ashtakavarga.sarva.signs;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  const raw = BALANCING_GROUP_META.map((meta) => {
    const houseBindus = meta.houses.map((house) => {
      const signIndex = (lagnaSignIndex + house - 1) % 12;
      return {
        house,
        signIndex,
        signName: SIGNS[signIndex].english,
        savBindus: sarvaSigns[signIndex],
      };
    });
    const binduSum = houseBindus.reduce((sum, entry) => sum + entry.savBindus, 0);
    return { meta, houseBindus, binduSum };
  });

  const total = raw.reduce((sum, entry) => sum + entry.binduSum, 0);
  const meanPerGroup = total / raw.length;
  const ranked = [...raw].sort(
    (a, b) =>
      b.binduSum - a.binduSum ||
      a.meta.classicalPriority - b.meta.classicalPriority,
  );
  const rankById = new Map<AshtakavargaBalancingGroupId, number>();
  ranked.forEach((entry, idx) => rankById.set(entry.meta.id, idx + 1));
  const poshakaSum = raw.find((entry) => entry.meta.id === 'Poshaka')?.binduSum ?? 0;

  const groups: AshtakavargaBalancingGroup[] = raw.map(({ meta, houseBindus, binduSum }) => {
    const rank = rankById.get(meta.id) ?? 4;
    const sharePct = total > 0 ? Math.round((binduSum / total) * 1000) / 10 : 0;

    let status: AshtakavargaBalancingGroup['status'];
    let statusSentence: string;
    if (meta.id === 'Ghataka') {
      if (binduSum >= meanPerGroup) {
        status = 'Watchful';
        statusSentence =
          'Ghataka is at or above the four-triad mean and is not below Poshaka, so the classical caution applies: pace expenditure, protect reserves and approach 8th/12th-house transitions deliberately.';
      } else if (binduSum < poshakaSum) {
        status = 'Protective';
        statusSentence =
          'Ghataka is below both the four-triad mean and Poshaka, which the classical rule reads as favourable — keeping expenditure, vulnerability and detachment relatively contained.';
      } else {
        status = 'Mixed';
        statusSentence =
          'Ghataka is below the mean but not clearly below Poshaka, giving mixed protection; keep reserves and routines steady.';
      }
    } else if (binduSum >= meanPerGroup && rank <= 2) {
      status = rank === 1 ? 'Dominant' : 'Supportive';
      statusSentence =
        rank === 1
          ? 'This is the highest-bindu triad of the four, making it the leading support group.'
          : 'This triad sits above the four-triad mean and reinforces its purushartha.';
    } else if (binduSum < meanPerGroup) {
      status = 'Lean';
      statusSentence =
        'This triad sits below the four-triad mean, so its themes rely more on effort, dasha activation and conscious support.';
    } else {
      status = 'Mixed';
      statusSentence = 'This triad is close to the four-triad mean and gives mixed support.';
    }

    const houseList = meta.houses.map((house) => `H${house}`).join(' + ');
    const interpretation =
      `${meta.id} (${meta.sanskritMeaning}) maps to ${meta.purushartha} through ${houseList} and holds ${binduSum} SAV bindus ` +
      `(${sharePct}% of ${total}; rank ${rank}/4 by bindu sum → ${status}). ${statusSentence}`;

    return {
      id: meta.id,
      sanskritMeaning: meta.sanskritMeaning,
      purushartha: meta.purushartha,
      houses: [...meta.houses] as [number, number, number],
      signNames: houseBindus.map((entry) => entry.signName),
      houseBindus,
      binduSum,
      sharePct,
      rank,
      classicalPriority: meta.classicalPriority,
      status,
      classicalNote: meta.classicalNote,
      interpretation,
    };
  });

  // Present groups in the classical priority order, while ranks reflect actual bindu sums.
  groups.sort((a, b) => a.classicalPriority - b.classicalPriority);

  const strongest = ranked[0];
  const weakest = ranked[ranked.length - 1];
  if (!strongest || !weakest) {
    throw new Error('Ashtakavarga balancing groups could not be constructed.');
  }

  const balanceSpread = strongest.binduSum - weakest.binduSum;
  const meanAbsoluteDeviation = average(raw.map((entry) => Math.abs(entry.binduSum - meanPerGroup)));
  const balanceIndex =
    meanPerGroup > 0
      ? Math.round(clamp01(1 - meanAbsoluteDeviation / meanPerGroup) * 100)
      : 0;
  const balanceBand: AshtakavargaBalancingAnalysis['balanceBand'] =
    balanceIndex >= 85 ? 'Well Balanced' : balanceIndex >= 65 ? 'Moderately Balanced' : 'Concentrated';

  const classicalOrderNote =
    'Classical priority order remembered from the source: Poshaka > Bandhuka > Sevaka > Ghataka, with Ghataka high inauspicious and Ghataka below Poshaka favourable. This report shows both the actual bindu-sum ranking and that classical priority, because the Ghataka triad includes the 8th and 12th houses where high SAV bindus are read protectively/inversely rather than as simple strength.';
  const actualOrder = ranked.map((entry) => entry.meta.id).join(' > ');
  const headline =
    `${strongest.meta.id} leads the four SAV house triads at ${strongest.binduSum} bindus; ` +
    `balance index ${balanceIndex}/100 (${balanceBand.toLowerCase()}), bindu spread ${balanceSpread}.`;
  const interpretation =
    `The Bandhuka (1+5+9, Dharma), Sevaka (2+6+10, Artha), Poshaka (3+7+11, Kama) and Ghataka (4+8+12, Moksha) groups sum the natal SAV across all twelve houses ` +
    `(total ${total}; mean ${meanPerGroup.toFixed(1)} per triad). Actual bindu ranking in this chart: ${actualOrder}. ` +
    `Strongest group ${strongest.meta.id} (${strongest.binduSum}), weakest ${weakest.meta.id} (${weakest.binduSum}). ` +
    'Read the groups together with the SAV flow, Khanda and dusthana inversions: a balanced spread suggests even life-domain support, while concentration flags the triads needing more conscious effort.';

  return {
    groups,
    total,
    meanPerGroup: Math.round(meanPerGroup * 10) / 10,
    balanceSpread,
    balanceIndex,
    balanceBand,
    strongestGroup: strongest.meta.id,
    weakestGroup: weakest.meta.id,
    classicalOrderNote,
    headline,
    interpretation,
    citation:
      'Bandhuka/Sevaka/Poshaka/Ghataka house-triad grouping and classical order from a Prasna Marga-derived classical Ashtakavarga source (Varahamihira blog, “Astakavarga — a snapshot”); SAV house sums and bands from BPHS Ch. 66–72 and Ashtakavarga Mahanibandha Ch. 3/6.',
  };
}

// ============================================================================
// 4. Dedicated zero-bindu affliction analysis
// ============================================================================

function buildNaturalMaleficMap(planets: CalculationResult['planets']): Record<PlanetId, boolean> {
  const sun = planets.find((p) => p.id === 'Sun');
  const moon = planets.find((p) => p.id === 'Moon');
  let moonWaxing = true;
  if (sun && moon) {
    const separation = (((moon.longitude - sun.longitude) % 360) + 360) % 360;
    moonWaxing = separation < 180;
  }
  return {
    Sun: true,
    Moon: !moonWaxing,
    Mars: true,
    Mercury: false,
    Jupiter: false,
    Venus: false,
    Saturn: true,
    Rahu: true,
    Ketu: true,
  };
}

export function buildZeroBinduAnalysis(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaZeroBinduAnalysis {
  const ashtakavarga = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const cells: AshtakavargaZeroBinduCell[] = [];
  const zeroSignIndicesByPlanet = {} as Record<SevenPlanetId, number[]>;

  for (const planet of SEVEN_PLANETS) {
    zeroSignIndicesByPlanet[planet] = [];
    const signs = ashtakavarga.bhinna[planet].signs;
    const natalPos = calcResult.planets.find((entry) => entry.id === planet);
    for (let signIndex = 0; signIndex < 12; signIndex++) {
      if (signs[signIndex] !== 0) continue;
      zeroSignIndicesByPlanet[planet].push(signIndex);
      const signName = SIGNS[signIndex].english;
      const house = wholeSignHouse(signIndex, lagnaSignIndex);
      const natalOccupants = calcResult.planets
        .filter((entry) => entry.signIndex === signIndex)
        .map((entry) => entry.id);
      const isOwnNatalSign = natalPos?.signIndex === signIndex;
      const occupantNote =
        natalOccupants.length > 0
          ? ` Natal occupant(s) in this sign: ${natalOccupants.join(', ')}.`
          : ' No natal planet occupies this sign.';
      cells.push({
        planet,
        signIndex,
        signName,
        houseFromLagna: house,
        natalOccupants,
        isOwnNatalSign,
        note: `${planet} gives 0/8 BAV bindus to ${signName} (H${house}) — the sign is a zero-bindu cell for ${planet}.${occupantNote}`,
      });
    }
  }

  const zeroSignIndices = Array.from(new Set(cells.map((cell) => cell.signIndex))).sort(
    (a, b) => a - b,
  );

  const maleficMap = buildNaturalMaleficMap(calcResult.planets);
  const activeTransitTriggers: AshtakavargaZeroBinduTransitTrigger[] = [];
  const secondaryTransitTriggers: AshtakavargaZeroBinduSecondaryTrigger[] = [];
  const zeroPlanetsSet = Array.from(new Set(cells.map((cell) => cell.planet)));

  if (transitOverlay) {
    for (const tp of transitOverlay.planets) {
      if (!maleficMap[tp.id]) continue;
      if (!zeroSignIndices.includes(tp.signIndex)) continue;
      const zeroBinduPlanets = cells
        .filter((cell) => cell.signIndex === tp.signIndex)
        .map((cell) => cell.planet);
      const signName = SIGNS[tp.signIndex].english;
      const house = wholeSignHouse(tp.signIndex, lagnaSignIndex);
      const natalOccupants = calcResult.planets
        .filter((entry) => entry.signIndex === tp.signIndex)
        .map((entry) => entry.id);
      activeTransitTriggers.push({
        transitPlanet: tp.id,
        signIndex: tp.signIndex,
        signName,
        houseFromLagna: house,
        zeroBinduPlanets,
        natalOccupants,
        isLive: true,
        sourceDateIso: transitOverlay.transitDate,
        note:
          `Malefic transit ${tp.id} occupies ${signName} (H${house}) on ${transitOverlay.transitDate}, crossing a zero-bindu sign for ` +
          `${zeroBinduPlanets.join(', ')}. Treat this as a temporary vigilance and self-care flag — not a prediction of harm, illness or death.`,
      });
    }

    // Secondary zero-bindu triggers: natural malefic transiting a sign owned by OR natally occupied by a zero-bindu planet.
    for (const tp of transitOverlay.planets) {
      if (!maleficMap[tp.id]) continue;
      if (zeroSignIndices.includes(tp.signIndex)) continue; // already reported as primary direct trigger

      const signOwner = SIGNS[tp.signIndex].lord as SevenPlanetId;
      const ownedMatches: SevenPlanetId[] = zeroPlanetsSet.includes(signOwner) ? [signOwner] : [];
      const occupiedMatches: SevenPlanetId[] = zeroPlanetsSet.filter((planet) => {
        const natalPos = calcResult.planets.find((entry) => entry.id === planet);
        return natalPos?.signIndex === tp.signIndex;
      });

      const affectedPlanets = Array.from(new Set([...ownedMatches, ...occupiedMatches]));
      if (affectedPlanets.length === 0) continue;

      const hasOwned = ownedMatches.length > 0;
      const hasOccupied = occupiedMatches.length > 0;
      const relationType: AshtakavargaZeroBinduSecondaryTrigger['relationType'] =
        hasOwned && hasOccupied
          ? 'owned_and_occupied'
          : hasOwned
            ? 'owned_sign'
            : 'occupied_sign';

      const relationText =
        relationType === 'owned_and_occupied'
          ? 'owned by and natally occupied by'
          : relationType === 'owned_sign'
            ? 'owned by'
            : 'natally occupied by';

      const zeroBinduTargetSigns = Array.from(
        new Set(
          cells
            .filter((cell) => affectedPlanets.includes(cell.planet))
            .map((cell) => `${cell.planet}→${cell.signName}`),
        ),
      );

      const signName = SIGNS[tp.signIndex].english;
      const house = wholeSignHouse(tp.signIndex, lagnaSignIndex);
      secondaryTransitTriggers.push({
        transitPlanet: tp.id,
        signIndex: tp.signIndex,
        signName,
        houseFromLagna: house,
        relationType,
        affectedPlanets,
        zeroBinduTargetSigns,
        isLive: true,
        sourceDateIso: transitOverlay.transitDate,
        note:
          `Secondary vigilance: malefic transit ${tp.id} is in ${signName} (H${house}) on ${transitOverlay.transitDate}, a sign ${relationText} ` +
          `${affectedPlanets.join(', ')} (which casts 0/8 BAV in ${zeroBinduTargetSigns.join(', ')}). Treat as a temporary pacing and self-care flag — never a prediction of harm, illness or death.`,
      });
    }
  }

  const natalContextNotes: string[] = [];
  for (const cell of cells) {
    if (cell.isOwnNatalSign) {
      natalContextNotes.push(
        `${cell.planet} occupies its own zero-bindu sign ${cell.signName} (H${cell.houseFromLagna}) — a placement where its ${HOUSE_TOPIC_SHORT[cell.houseFromLagna]} themes receive thinner Ashtakavarga support and benefit from patient handling, routine and remedial focus.`,
      );
    }
    const otherOccupants = cell.natalOccupants.filter((occupant) => occupant !== cell.planet);
    if (otherOccupants.length > 0) {
      natalContextNotes.push(
        `Natal ${otherOccupants.join(', ')} occupy ${cell.signName} (H${cell.houseFromLagna}), a sign where ${cell.planet} gives 0/8 BAV — ${cell.planet}-related support is relatively muted there.`,
      );
    }
  }

  const liveChecked = Boolean(transitOverlay);
  const headline =
    cells.length === 0
      ? 'No zero-bindu BAV cells — every planet contributes at least one bindu to every sign.'
      : liveChecked
        ? `${cells.length} zero-bindu cell(s) across ${zeroSignIndices.length} sign(s); ${activeTransitTriggers.length} live malefic transit trigger(s) in the current overlay.`
        : `${cells.length} zero-bindu cell(s) across ${zeroSignIndices.length} sign(s); live transit overlay not loaded for trigger checking.`;

  const interpretationParts: string[] = [
    `Zero-bindu cells are signs where a planet contributes 0 of 8 BAV bindus, meaning that sign receives no benefic support from that planet in its own grid. ` +
      `This chart has ${cells.length} such cell(s): ` +
      (cells.length > 0
        ? cells.map((cell) => `${cell.planet}→${cell.signName} (H${cell.houseFromLagna})`).join('; ') + '.'
        : 'none.'),
  ];
  if (natalContextNotes.length > 0) {
    interpretationParts.push(`Natal context: ${natalContextNotes.join(' ')}`);
  } else if (cells.length > 0) {
    interpretationParts.push(
      'None of these zero-bindu cells is occupied natally, so they become relevant mainly through transits, dasha lords and lordship connections.',
    );
  }
  if (liveChecked) {
    interpretationParts.push(
      activeTransitTriggers.length > 0
        ? `Live malefic trigger(s): ${activeTransitTriggers.map((t) => `${t.transitPlanet} in ${t.signName} (zero for ${t.zeroBinduPlanets.join(', ')})`).join('; ')}. Use this as a prompt for extra pacing in the flagged areas.`
        : 'No natural malefic transit currently sits in a zero-bindu sign in the loaded overlay.',
    );
    if (secondaryTransitTriggers.length > 0) {
      interpretationParts.push(
        `Secondary owned/occupied-sign trigger(s): ${secondaryTransitTriggers.map((t) => `${t.transitPlanet} in ${t.signName} (${t.affectedPlanets.join(', ')})`).join('; ')}.`,
      );
    }
  } else {
    interpretationParts.push(
      'Load a live transit overlay for the chosen date to check whether a natural malefic is currently crossing any zero-bindu sign or a sign owned/occupied by its contributing planet.',
    );
  }

  return {
    cells,
    zeroSignIndicesByPlanet,
    zeroSignIndices,
    activeTransitTriggers,
    secondaryTransitTriggers,
    natalContextNotes,
    headline,
    interpretation: interpretationParts.join(' '),
    vigilanceNote:
      'Zero-bindu signs are classical indicators of muted support, not “curses” or guaranteed affliction. Active malefic transits through them are reported strictly as vigilance/self-care flags; free will, dasha context, natal strength and practical care qualify every reading. Never use this section to predict death, illness or unavoidable harm.',
    citation:
      'BPHS Ch. 66–72 (Bhinna Ashtakavarga bindu counts and transit Gochara); Ashtakavarga Mahanibandha Ch. 4 (Kakshya transit rules) and Ch. 6 (Bhava-janya caution); Phaladeepika Ch. 26 (Gochara/Vedha).',
  };
}

// ============================================================================
// 6. Targeted remedial focus from weak SAV / low Pinda / zero-bindu
// ============================================================================

function buildRemediesForPlanet(
  planet: SevenPlanetId,
  reasons: string[],
): EthicalRemedyItem[] {
  const profile = PLANET_DEITY_PROFILES[planet];
  const observanceDay = profile.vrataDay.split('(')[0].trim();
  const primaryReason = reasons[0] ?? 'relative Ashtakavarga support focus';

  return [
    {
      category: 'Mantra & Prayer',
      costTier: 'Free',
      title: `Daily ${planet} Mantra — ${profile.adhiDevata}`,
      action: `Chant "${profile.mantraTransliteration}" 27 or 108 times calmly at dawn or dusk${observanceDay ? `, especially on ${observanceDay}` : ''}.`,
      targetBasis: `${planet}: ${primaryReason}`,
      traditionalBasis: `Planetary deity and mantra japa as a free devotional upaya; adhi-devata ${profile.adhiDevata}.`,
      citation: profile.citation,
    },
    {
      category: 'Behavioral / Seva',
      costTier: 'Free',
      title: `${planet} Seva & Ethical Conduct`,
      action: profile.behavioralSeva,
      targetBasis: `${planet}: strengthen its positive karakas through conduct rather than purchase.`,
      traditionalBasis: `Lal Kitab ethical upaya: ${profile.lalKitabUpaya}`,
      citation: profile.citation,
    },
    {
      category: 'Charity (Dana)',
      costTier: 'Low Cost',
      title: `${planet} Dana — Modest Charitable Giving`,
      action: profile.danaAction,
      targetBasis: `${planet}: channel the planet’s significations through modest, optional giving.`,
      traditionalBasis:
        'Classical dana (charity) as a pacifying/strengthening discipline; optional and modest — no gemstones or paid rituals required.',
      citation: profile.citation,
    },
  ];
}

export function buildRemedialFocusAnalysis(params: {
  calcResult: CalculationResult;
  houses: AshtakavargaHousePrediction[];
  planetPredictions: AshtakavargaPlanetPrediction[];
  zeroBindu: AshtakavargaZeroBinduAnalysis;
}): AshtakavargaRemedialFocusAnalysis {
  const { calcResult, houses, planetPredictions, zeroBindu } = params;
  const ashtakavarga = calcResult.phase2.ashtakavarga;
  const pindaRanks = computePindaRanks(ashtakavarga);
  const reasonsByPlanet = new Map<SevenPlanetId, string[]>();
  const flaggedHousesByPlanet = new Map<SevenPlanetId, number[]>();
  const flaggedHouseSignsByPlanet = new Map<SevenPlanetId, string[]>();
  const zeroSignsByPlanet = new Map<SevenPlanetId, string[]>();

  const addReason = (planet: SevenPlanetId, reason: string) => {
    const list = reasonsByPlanet.get(planet) ?? [];
    if (!list.includes(reason)) list.push(reason);
    reasonsByPlanet.set(planet, list);
  };
  const addFlaggedHouse = (planet: SevenPlanetId, house: number, signName: string) => {
    const houseList = flaggedHousesByPlanet.get(planet) ?? [];
    if (!houseList.includes(house)) houseList.push(house);
    flaggedHousesByPlanet.set(planet, houseList);
    const signList = flaggedHouseSignsByPlanet.get(planet) ?? [];
    if (!signList.includes(signName)) signList.push(signName);
    flaggedHouseSignsByPlanet.set(planet, signList);
  };
  const addZeroSign = (planet: SevenPlanetId, signName: string) => {
    const list = zeroSignsByPlanet.get(planet) ?? [];
    if (!list.includes(signName)) list.push(signName);
    zeroSignsByPlanet.set(planet, list);
  };

  // Weak SAV houses (benefic houses lean, dusthanas overly busy) and composite Watchful houses.
  for (const house of houses) {
    const isDusthana = DUSTHANA_HOUSES.has(house.house);
    if (!isDusthana && house.savBindus < 25) {
      addReason(
        house.houseLord,
        `H${house.house} ${house.signName} (${HOUSE_TOPIC_SHORT[house.house]}) has ${house.savBindus} SAV bindus — Lean band, so lord ${house.houseLord} needs support.`,
      );
      addFlaggedHouse(house.houseLord, house.house, house.signName);
    } else if (isDusthana && house.savBindus >= 30) {
      addReason(
        house.houseLord,
        `Dusthana H${house.house} ${house.signName} carries ${house.savBindus} SAV bindus (Excellent band) — Mahanibandha flags elevated dusthana bindus as busy/watchful, so lord ${house.houseLord} benefits from pacifying conduct.`,
      );
      addFlaggedHouse(house.houseLord, house.house, house.signName);
    } else if (house.verdict === 'Watchful') {
      addReason(
        house.houseLord,
        `H${house.house} ${house.signName} (${HOUSE_TOPIC_SHORT[house.house]}) reads Watchful in the composite house index (${house.verdictScore}/100).`,
      );
      addFlaggedHouse(house.houseLord, house.house, house.signName);
    }
  }

  const predictionByPlanet = new Map(planetPredictions.map((row) => [row.planet, row]));
  for (const prediction of planetPredictions) {
    if (prediction.strengthBand === 'Needs Support') {
      addReason(
        prediction.planet,
        `${prediction.planet} carries a Needs Support planetary index (${prediction.verdictScore}/100) from own-sign BAV, Pinda, dignity/Shadbala and Vimshopaka.`,
      );
    }
    if (prediction.bavInOwnSign <= 2) {
      addReason(
        prediction.planet,
        `${prediction.planet} holds only ${prediction.bavInOwnSign}/8 BAV in its natal sign ${prediction.signName}.`,
      );
    }
    if (prediction.pindaRank !== null && prediction.pindaRank >= 6) {
      addReason(
        prediction.planet,
        `${prediction.planet} ranks ${prediction.pindaRank}/7 on Sodhya Pinda (${prediction.sodhyaPinda ?? '—'}) — the lowest Pinda tier.`,
      );
    }
  }

  for (const cell of zeroBindu.cells) {
    addReason(
      cell.planet,
      `Zero-bindu cell: ${cell.planet} contributes 0/8 BAV to ${cell.signName} (H${cell.houseFromLagna})${cell.isOwnNatalSign ? ' — its own natal sign' : ''}.`,
    );
    addZeroSign(cell.planet, cell.signName);
    for (const occupant of cell.natalOccupants) {
      if (isSevenPlanetId(occupant) && occupant !== cell.planet) {
        addReason(
          occupant,
          `${occupant} occupies ${cell.signName} (H${cell.houseFromLagna}), where ${cell.planet} gives 0/8 BAV — thin support from ${cell.planet} there.`,
        );
      }
    }
  }

  const entries: AshtakavargaRemedialFocusEntry[] = [];
  for (const planet of SEVEN_PLANETS) {
    const reasons = reasonsByPlanet.get(planet) ?? [];
    if (reasons.length === 0) continue;
    const prediction = predictionByPlanet.get(planet);
    const pindaRank = pindaRanks ? pindaRanks[planet] : null;
    const zeroSigns = zeroSignsByPlanet.get(planet) ?? [];

    let score = 0;
    if (prediction?.strengthBand === 'Needs Support') score += 35;
    else if (prediction?.strengthBand === 'Moderate') score += 10;
    const flaggedHouses = flaggedHousesByPlanet.get(planet) ?? [];
    score += flaggedHouses.length * 14;
    if (pindaRank !== null && pindaRank >= 6) score += 20;
    else if (pindaRank === 5) score += 8;
    if (prediction && prediction.bavInOwnSign <= 2) score += 15;
    score += zeroSigns.length * 12;
    const priorityScore = Math.round(clamp01(score / 100) * 100);
    const priority: AshtakavargaRemedialFocusEntry['priority'] =
      priorityScore >= 45 ? 'High' : priorityScore >= 20 ? 'Moderate' : 'Maintenance';

    const flaggedHouseSigns = flaggedHouseSignsByPlanet.get(planet) ?? [];
    const headline = `Support ${planet} — ${priority.toLowerCase()} remedial focus`;
    const rationale =
      `${planet} was flagged by ${reasons.length} Ashtakavarga factor(s) (focus index ${priorityScore}/100, ${priority}). ` +
      `Primary levers: ${reasons.slice(0, 2).join(' ')}` +
      `${reasons.length > 2 ? ` Plus ${reasons.length - 2} further factor(s).` : ''}`;

    entries.push({
      planet,
      priority,
      priorityScore,
      reasons,
      flaggedHouses,
      flaggedHouseSigns,
      zeroBinduSigns: zeroSigns,
      sodhyaPinda: prediction?.sodhyaPinda ?? null,
      pindaRank,
      planetStrengthBand: prediction?.strengthBand ?? null,
      headline,
      rationale,
      remedies: buildRemediesForPlanet(planet, reasons),
      citation:
        `Ashtakavarga Mahanibandha Ch. 5–6 (Graha/Bhava results) & BPHS Ch. 71 (Sodhya Pinda); ${PLANET_DEITY_PROFILES[planet].citation}.`,
    });
  }

  // Deterministic fallback: if no hard trigger fired, still give one relative maintenance focus.
  if (entries.length === 0 && planetPredictions.length > 0) {
    const lowestPrediction = [...planetPredictions].sort(
      (a, b) =>
        a.verdictScore - b.verdictScore || SEVEN_PLANETS.indexOf(a.planet) - SEVEN_PLANETS.indexOf(b.planet),
    )[0];
    const planet = lowestPrediction.planet;
    const reason = `Relative focus: ${planet} has the lowest planetary Ashtakavarga strength index (${lowestPrediction.verdictScore}/100), although no hard weak-house, low-Pinda or zero-bindu trigger fired.`;
    entries.push({
      planet,
      priority: 'Maintenance',
      priorityScore: 10,
      reasons: [reason],
      flaggedHouses: [],
      flaggedHouseSigns: [],
      zeroBinduSigns: [],
      sodhyaPinda: lowestPrediction.sodhyaPinda,
      pindaRank: lowestPrediction.pindaRank,
      planetStrengthBand: lowestPrediction.strengthBand,
      headline: `Support ${planet} — maintenance remedial focus`,
      rationale: reason,
      remedies: buildRemediesForPlanet(planet, [reason]),
      citation:
        `Ashtakavarga Mahanibandha Ch. 5–6 (Graha/Bhava results) & BPHS Ch. 71 (Sodhya Pinda); ${PLANET_DEITY_PROFILES[planet].citation}.`,
    });
  }

  entries.sort(
    (a, b) =>
      b.priorityScore - a.priorityScore ||
      SEVEN_PLANETS.indexOf(a.planet) - SEVEN_PLANETS.indexOf(b.planet),
  );
  const focusPlanets = entries.slice(0, 3).map((entry) => entry.planet);
  const headline =
    entries.length > 0
      ? `Targeted remedial focus: ${focusPlanets.join(', ')}${entries.length > 3 ? ` (top 3 of ${entries.length} flagged planets)` : ''}.`
      : 'No remedial focus flags were raised.';
  const summary =
    entries.length > 0
      ? `${entries.length} planet(s) were flagged from weak benefic-house SAV, elevated dusthana SAV, composite Watchful houses, low Sodhya Pinda ranks, own-sign low BAV or zero-bindu cells. ` +
        `Highest focus: ${entries[0].planet} (${entries[0].priorityScore}/100, ${entries[0].priority}). Remedies are sequenced free mantra and seva first, then optional low-cost dana. No gemstones or paid rituals are prescribed.`
      : 'No planets met the remedial-focus triggers; continue balanced ethical conduct and periodic review.';

  return {
    entries,
    focusPlanets,
    headline,
    summary,
    ethicsNote:
      'Remedies are supportive disciplines, not guaranteed fixes and never substitutes for medical, legal or financial care. Free mantra and seva are listed first; dana is optional and low-cost. No gemstones, expensive rituals or fear-based purchases are recommended. Classical citations are given per planet so the basis can be reviewed transparently.',
    citation:
      'Ashtakavarga Mahanibandha Ch. 5–6; BPHS Ch. 66–72 (Ashtakavarga & Pinda), Ch. 84 (planetary deities/mantras) and Jaimini Upadesha Sutras 1.2.72–79 (deity profiles); classical dana/seva as free or low-cost upaya.',
  };
}
