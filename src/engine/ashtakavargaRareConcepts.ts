import type {
  AshtakavargaBhavaChalitaComparison,
  AshtakavargaBhavaChalitaShiftRow,
  AshtakavargaContributorId,
  AshtakavargaKakshyaNathaAudit,
  AshtakavargaKakshyaNathaRow,
  AshtakavargaNavamshaAnalysis,
  AshtakavargaNavamshaPlanetRow,
  AshtakavargaNodalOverlay,
  AshtakavargaNodalProxyRow,
  AshtakavargaRareConcepts,
  AshtakavargaShodhanaVariantRow,
  AshtakavargaShodhanaVariants,
  CalculationResult,
  SevenPlanetId,
  TransitOverlayResult,
} from '../shared/types.ts';
import { KAKSHYA_LORDS, computeAshtakavarga } from './ashtakavarga.ts';
import { GRAHA_GUNAKARA, RASHI_GUNAKARA } from './ashtakavargaAdvancedRules.ts';
import { SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';
import { buildSpecializedTechniques } from './ashtakavargaSpecialized.ts';

/**
 * Deeper & Rare Classical Ashtakavarga Concepts:
 * 1. Navamsha (D-9) Ashtakavarga (genuine D-9 AV grid + D-1 projection onto D-9 signs)
 * 2. Bhava Chalita vs. Rashi (D-1) house-shift comparison
 * 3. Kakshya-Natha (sub-lord) strength & dilution audit (natal dignity, Shadbala, dusthana)
 * 4. Ekadhipatya Shodhana variant comparison (BPHS vs. Phaladeepika vs. Saravali)
 * 5. Nodal (Rahu / Ketu) South Indian / Nadi proxy overlay (dispositor + Sat/Mar)
 *
 * Pure, deterministic, zero mutation of existing 337-bindu SAV output.
 */

const DUSTHANA_HOUSES = new Set([6, 8, 12]);
const EKADHIPATYA_PAIRS: ReadonlyArray<[number, number]> = [
  [0, 7], // Mars: Aries, Scorpio
  [1, 6], // Venus: Taurus, Libra
  [2, 5], // Mercury: Gemini, Virgo
  [8, 11], // Jupiter: Sagittarius, Pisces
  [9, 10], // Saturn: Capricorn, Aquarius
];

function wholeSignHouse(signIndex: number, lagnaSignIndex: number): number {
  return ((signIndex - lagnaSignIndex + 12) % 12) + 1;
}

// ============================================================================
// 1. Navamsha (D-9) Ashtakavarga
// ============================================================================

function buildNavamshaAv(calcResult: CalculationResult): AshtakavargaNavamshaAnalysis {
  const d9LagnaSign = calcResult.ascendant.navamshaSignIndex;
  const d1Av = calcResult.phase2.ashtakavarga;

  const d9PlanetSigns = {} as Record<SevenPlanetId, number>;
  for (const p of SEVEN_PLANETS) {
    d9PlanetSigns[p] =
      calcResult.planets.find((pos) => pos.id === p)?.navamshaSignIndex ?? d9LagnaSign;
  }

  const d9Av = computeAshtakavarga(d9LagnaSign, d9PlanetSigns);
  const d9SeventhSign = (d9LagnaSign + 6) % 12;

  const planetRows: AshtakavargaNavamshaPlanetRow[] = SEVEN_PLANETS.map((planet) => {
    const pos = calcResult.planets.find((p) => p.id === planet);
    const d9SignIndex = d9PlanetSigns[planet];
    const d9SignName = SIGNS[d9SignIndex].english;
    const d9House = pos?.navamshaHouse ?? wholeSignHouse(d9SignIndex, d9LagnaSign);
    const d9Dispositor = SIGNS[d9SignIndex].lord as SevenPlanetId;

    const d9OwnBav = d9Av.bhinna[planet].signs[d9SignIndex];
    const d9Sav = d9Av.sarva.signs[d9SignIndex];
    const d1ProjectedBavOnD9Sign = d1Av.bhinna[planet].signs[d9SignIndex];
    const d1ProjectedSavOnD9Sign = d1Av.sarva.signs[d9SignIndex];
    const d9DispositorBavInD9 = d9Av.bhinna[d9Dispositor].signs[d9SignIndex];

    const band: AshtakavargaNavamshaPlanetRow['band'] =
      d9OwnBav >= 5 && d9Sav >= 28
        ? 'Strong D-9 Backing'
        : d9OwnBav <= 2 || d9Sav < 24
          ? 'Inner Work Needed'
          : 'Steady D-9 Support';

    const reading =
      `D-9 ${planet} in ${d9SignName} (D-9 H${d9House}, dispositor ${d9Dispositor}): ` +
      `D-9 BAV ${d9OwnBav}/8 · D-9 SAV ${d9Sav} (dispositor ${d9Dispositor} gives ${d9DispositorBavInD9}/8 here). ` +
      `D-1 projection onto ${d9SignName}: ${d1ProjectedBavOnD9Sign}/8 BAV, ${d1ProjectedSavOnD9Sign} SAV. ` +
      (band === 'Strong D-9 Backing'
        ? 'Inner dharma, maturity, and post-marital expression carry strong backing.'
        : band === 'Steady D-9 Support'
          ? 'Inner strength is steady and matures reliably with conscious practice.'
          : 'Inner expression asks for patience and steady character work during its dashas.');

    return {
      planet,
      d9SignIndex,
      d9SignName,
      d9House,
      d9Dispositor,
      d9OwnBav,
      d9Sav,
      d1ProjectedBavOnD9Sign,
      d1ProjectedSavOnD9Sign,
      d9DispositorBavInD9,
      band,
      reading,
    };
  });

  const d9LagnaSav = d9Av.sarva.signs[d9LagnaSign];
  const d9SeventhHouseSav = d9Av.sarva.signs[d9SeventhSign];
  const strongCount = planetRows.filter((r) => r.band === 'Strong D-9 Backing').length;

  return {
    d9LagnaSignName: SIGNS[d9LagnaSign].english,
    d9LagnaSav,
    d9SeventhHouseSignName: SIGNS[d9SeventhSign].english,
    d9SeventhHouseSav,
    d9SavTotal: d9Av.sarva.total,
    planetRows,
    headline: `D-9 Lagna ${SIGNS[d9LagnaSign].english} (${d9LagnaSav} SAV) · D-9 H7 ${SIGNS[d9SeventhSign].english} (${d9SeventhHouseSav} SAV) · ${strongCount}/7 planets strongly backed.`,
    note:
      'Constructs a full D-9 Ashtakavarga grid (preserving the 337-bindu invariant in Navamsha) alongside the D-1 BAV/SAV projected onto each planet’s D-9 sign. Use to evaluate inner vitality, dharma, dispositor strength, and post-marital maturation.',
  };
}

// ============================================================================
// 2. Bhava Chalita vs. Rashi (D-1) Comparison
// ============================================================================

function buildBhavaChalitaComparison(
  calcResult: CalculationResult,
): AshtakavargaBhavaChalitaComparison {
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const shiftedPlanets: AshtakavargaBhavaChalitaShiftRow[] = [];

  for (const planet of SEVEN_PLANETS) {
    const pos = calcResult.planets.find((p) => p.id === planet);
    if (!pos || !pos.shiftsInBhavaChalit) continue;

    const rashiSignIdx = pos.signIndex;
    const chalitaEquivSignIdx = (lagnaSignIndex + pos.bhavaChalitHouse - 1) % 12;

    const rashiOwnBav = av.bhinna[planet].signs[rashiSignIdx];
    const rashiSav = av.sarva.signs[rashiSignIdx];
    const chalitaOwnBav = av.bhinna[planet].signs[chalitaEquivSignIdx];
    const chalitaSav = av.sarva.signs[chalitaEquivSignIdx];
    const savDelta = chalitaSav - rashiSav;
    const bavDelta = chalitaOwnBav - rashiOwnBav;

    const reading =
      `${planet} shifts from Rashi H${pos.wholeSignHouse} (${pos.signName}: ${rashiOwnBav}/8 BAV, ${rashiSav} SAV) to Bhava Chalita H${pos.bhavaChalitHouse} (${SIGNS[chalitaEquivSignIdx].english} equiv.: ${chalitaOwnBav}/8 BAV, ${chalitaSav} SAV) → ` +
      `SAV delta ${savDelta >= 0 ? '+' : ''}${savDelta}, BAV delta ${bavDelta >= 0 ? '+' : ''}${bavDelta}. ` +
      (savDelta > 2
        ? 'Chalita house placement sees stronger collective support than Rashi alone.'
        : savDelta < -2
          ? 'Chalita house placement sits in a leaner SAV house — account for softer house delivery near the cusp boundary.'
          : 'Rashi and Chalita give closely aligned Ashtakavarga strength.');

    shiftedPlanets.push({
      planet,
      rashiSignName: pos.signName,
      rashiHouse: pos.wholeSignHouse,
      rashiOwnBav,
      rashiSav,
      chalitaHouse: pos.bhavaChalitHouse,
      chalitaEquivalentSignName: SIGNS[chalitaEquivSignIdx].english,
      chalitaOwnBav,
      chalitaSav,
      savDelta,
      bavDelta,
      reading,
    });
  }

  const headline =
    shiftedPlanets.length === 0
      ? 'All 7 classical planets occupy the same house in Rashi and Bhava Chalita — both methods coincide.'
      : `${shiftedPlanets.length} planet${shiftedPlanets.length === 1 ? '' : 's'} shift house between Rashi (D-1) and Bhava Chalita cusps.`;

  return {
    shiftedCount: shiftedPlanets.length,
    shiftedPlanets,
    headline,
    note:
      'Compares standard whole-sign Rashi Ashtakavarga against Bhava Chalita house placements when a planet sits close to a cusp boundary. Standard Parashari BAV/SAV remains anchored in Rashi signs.',
  };
}

// ============================================================================
// 3. Kakshya-Natha (Sub-Lord) Strength & Dilution Audit
// ============================================================================

const WEAK_DIGNITIES = new Set(['Debilitated', 'Enemy', 'Great Enemy']);

function buildKakshyaNathaAudit(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaKakshyaNathaAudit {
  const av = calcResult.phase2.ashtakavarga;
  const shadbalaMap = new Map(calcResult.phase2.shadbala.map((r) => [r.planet, r]));
  const hasLiveOverlay = Boolean(transitOverlay && transitOverlay.planets.length > 0);

  const rows: AshtakavargaKakshyaNathaRow[] = SEVEN_PLANETS.map((planet) => {
    const natalPos = calcResult.planets.find((p) => p.id === planet)!;
    const tp = transitOverlay?.planets.find((p) => p.id === planet) ?? null;

    const useLive = Boolean(tp && tp.kakshyaBinduPresent !== null);
    const context: AshtakavargaKakshyaNathaRow['context'] = useLive
      ? 'live_transit'
      : 'natal_placement';

    let signName = natalPos.signName;
    let degreeFormatted = natalPos.degreeFormatted;
    let kakshyaLord: AshtakavargaContributorId;
    let binduPresent: boolean;

    if (useLive && tp) {
      signName = tp.signName;
      degreeFormatted = tp.degreeFormatted;
      kakshyaLord = tp.kakshyaLord as AshtakavargaContributorId;
      binduPresent = tp.kakshyaBinduPresent === true;
    } else {
      const kIdx = Math.min(7, Math.floor((natalPos.degreeInSign ?? 0) / 3.75));
      kakshyaLord = KAKSHYA_LORDS[kIdx] as AshtakavargaContributorId;
      binduPresent = av.kakshyaMap[planet][natalPos.signIndex].includes(kakshyaLord);
    }

    let lordDignity = 'Ascendant (Reference)';
    let lordIsCombust = false;
    let lordShadbalaRatio: number | null = null;
    let lordNatalInDusthana = false;
    let lordTransitInDusthana: boolean | null = null;

    if (kakshyaLord !== 'Lagna') {
      const lp = calcResult.planets.find((p) => p.id === kakshyaLord);
      if (lp) {
        lordDignity = lp.dignity;
        lordIsCombust = lp.isCombust;
        lordNatalInDusthana = DUSTHANA_HOUSES.has(lp.wholeSignHouse);
      }
      const sb = shadbalaMap.get(kakshyaLord);
      if (sb) lordShadbalaRatio = Math.round(sb.ratio * 100) / 100;

      if (transitOverlay) {
        const ltp = transitOverlay.planets.find((p) => p.id === kakshyaLord);
        if (ltp) lordTransitInDusthana = DUSTHANA_HOUSES.has(ltp.houseFromLagna);
      }
    }

    const isWeakLord =
      kakshyaLord !== 'Lagna' &&
      (lordIsCombust ||
        WEAK_DIGNITIES.has(lordDignity) ||
        lordNatalInDusthana ||
        lordTransitInDusthana === true ||
        (lordShadbalaRatio !== null && lordShadbalaRatio < 0.9));

    const deliveryStatus: AshtakavargaKakshyaNathaRow['deliveryStatus'] = binduPresent
      ? isWeakLord
        ? 'Diluted (Bindu 1, Weak Lord)'
        : 'Full Delivery'
      : isWeakLord
        ? 'Quiet (0 Bindu, Weak Lord)'
        : 'Muted (0 Bindu)';

    const weaknessFlags: string[] = [];
    if (lordIsCombust) weaknessFlags.push('combust');
    if (WEAK_DIGNITIES.has(lordDignity)) weaknessFlags.push(lordDignity.toLowerCase());
    if (lordNatalInDusthana) weaknessFlags.push('natal dusthana');
    if (lordTransitInDusthana === true) weaknessFlags.push('transit dusthana');
    if (lordShadbalaRatio !== null && lordShadbalaRatio < 0.9) {
      weaknessFlags.push(`Shadbala ${lordShadbalaRatio}×`);
    }

    const reading =
      `${useLive ? 'Live transit' : 'Natal'} ${planet} sits in ${signName} ${degreeFormatted} (${kakshyaLord} kakshya, bindu = ${binduPresent ? '1' : '0'}). ` +
      (binduPresent && !isWeakLord
        ? `Kakshya lord ${kakshyaLord} is well placed — full, clean delivery potential.`
        : binduPresent && isWeakLord
          ? `Even with a 1-bindu kakshya, ${kakshyaLord} shows strain (${weaknessFlags.join(', ')}) — expect moderated or delayed delivery.`
          : isWeakLord
            ? `0-bindu kakshya paired with strained lord (${weaknessFlags.join(', ')}) — quiet micro-window suited to patience.`
            : `0-bindu kakshya — quiet micro-window despite steady lord condition.`);

    return {
      planet,
      context,
      signName,
      degreeFormatted,
      kakshyaLord,
      binduPresent,
      lordDignity,
      lordIsCombust,
      lordShadbalaRatio,
      lordNatalInDusthana,
      lordTransitInDusthana,
      deliveryStatus,
      reading,
    };
  });

  const dilutedCount = rows.filter((r) => r.deliveryStatus === 'Diluted (Bindu 1, Weak Lord)').length;

  return {
    hasLiveOverlay,
    rows,
    dilutedCount,
    note:
      'Beyond checking whether a Kakshya lord contributes a 1 or 0 bindu, this audit inspects the Kakshya lord’s own dignity, combustion, Shadbala, and natal/transit dusthana (6/8/12) placement. A strained Kakshya lord dilutes even a 1-bindu window.',
  };
}

// ============================================================================
// 4. Ekadhipatya Shodhana Variant Comparison (BPHS vs Phaladeepika vs Saravali)
// ============================================================================

function applyEkadhipatyaVariant(
  trikonaSigns: readonly number[],
  occupiedSigns: ReadonlySet<number>,
  variant: 'bphs' | 'phaladeepika' | 'saravali',
): number[] {
  const out = [...trikonaSigns];
  for (const [a, b] of EKADHIPATYA_PAIRS) {
    const va = out[a];
    const vb = out[b];
    if (va === 0 || vb === 0) continue;
    const occA = occupiedSigns.has(a);
    const occB = occupiedSigns.has(b);
    if (occA && occB) continue;

    if (!occA && !occB) {
      if (va === vb) {
        if (variant === 'saravali') {
          // Conservative variant keeps the first sign's value, zeros the second
          out[b] = 0;
        } else {
          out[a] = 0;
          out[b] = 0;
        }
      } else if (variant === 'phaladeepika') {
        // Phaladeepika difference reduction on unequal empty signs
        if (va > vb) {
          out[a] = va - vb;
          out[b] = 0;
        } else {
          out[b] = vb - va;
          out[a] = 0;
        }
      } else {
        const m = Math.min(va, vb);
        out[a] = m;
        out[b] = m;
      }
      continue;
    }

    const occIdx = occA ? a : b;
    const empIdx = occA ? b : a;
    const vOcc = out[occIdx];
    const vEmp = out[empIdx];

    if (variant === 'phaladeepika') {
      // Empty sign always reduced to 0 when the other sign is occupied
      out[empIdx] = 0;
    } else if (variant === 'saravali') {
      // If empty > occupied, keep excess (empty - occupied); else 0
      out[empIdx] = vEmp > vOcc ? vEmp - vOcc : 0;
    } else {
      out[empIdx] = vEmp <= vOcc ? 0 : vOcc;
    }
  }
  return out;
}

function buildShodhanaVariants(calcResult: CalculationResult): AshtakavargaShodhanaVariants {
  const sodhita = calcResult.phase2.ashtakavarga.sodhita;
  const planetSigns = {} as Record<SevenPlanetId, number>;
  for (const p of SEVEN_PLANETS) {
    planetSigns[p] =
      calcResult.planets.find((pos) => pos.id === p)?.signIndex ?? calcResult.ascendant.signIndex;
  }
  const occupiedSigns = new Set<number>(Object.values(planetSigns));

  const defs: Array<{
    id: 'bphs' | 'phaladeepika' | 'saravali';
    name: string;
    ruleSummary: string;
  }> = [
    {
      id: 'bphs',
      name: 'BPHS Standard (App Default)',
      ruleSummary:
        'Both empty equal → 0/0; both empty unequal → min/min; one empty > occupied → empty = occupied; empty ≤ occupied → 0.',
    },
    {
      id: 'phaladeepika',
      name: 'Phaladeepika Variant',
      ruleSummary:
        'One occupied / one empty → empty always reduced to 0; both empty unequal → keep difference (max − min, 0).',
    },
    {
      id: 'saravali',
      name: 'Saravali / Regional Variant',
      ruleSummary:
        'Both empty equal → retain first sign only; one empty > occupied → keep excess (empty − occupied).',
    },
  ];

  const rawRows = defs.map((def) => {
    let reducedSavTotal = 0;
    const pindaByPlanet = {} as Record<SevenPlanetId, number>;

    for (const p of SEVEN_PLANETS) {
      const tri = sodhita?.trikonaBhinna[p].signs ?? new Array<number>(12).fill(0);
      const reduced = applyEkadhipatyaVariant(tri, occupiedSigns, def.id);
      reducedSavTotal += reduced.reduce((s, v) => s + v, 0);

      let rashiPinda = 0;
      for (let s = 0; s < 12; s++) rashiPinda += reduced[s] * RASHI_GUNAKARA[s];
      let grahaPinda = 0;
      for (const q of SEVEN_PLANETS) grahaPinda += reduced[planetSigns[q]] * GRAHA_GUNAKARA[q];
      pindaByPlanet[p] = rashiPinda + grahaPinda;
    }

    const avgSodhyaPinda = Math.round(
      SEVEN_PLANETS.reduce((s, p) => s + pindaByPlanet[p], 0) / 7,
    );

    return {
      ...def,
      reducedSavTotal,
      pindaByPlanet,
      avgSodhyaPinda,
    };
  });

  const bphsTotal = rawRows[0].reducedSavTotal;
  const variants: AshtakavargaShodhanaVariantRow[] = rawRows.map((r) => ({
    ...r,
    deltaVsBphs: r.reducedSavTotal - bphsTotal,
  }));

  const totals = variants.map((v) => v.reducedSavTotal);
  const maxSpreadSav = Math.max(...totals) - Math.min(...totals);

  return {
    variants,
    maxSpreadSav,
    note:
      `Across the three classical Ekadhipatya conventions, reduced SAV spans ${Math.min(...totals)}–${Math.max(...totals)} bindus (spread ${maxSpreadSav}). ` +
      'This explains why different Vedic astrology software packages occasionally report different Shodhya Pinda numbers for the same birth chart.',
  };
}

// ============================================================================
// 5. Nodal (Rahu / Ketu) South Indian / Nadi Proxy Overlay
// ============================================================================

function buildNodalOverlay(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaNodalOverlay {
  const av = calcResult.phase2.ashtakavarga;
  const specs: Array<{ node: 'Rahu' | 'Ketu'; coRulerProxy: 'Saturn' | 'Mars' }> = [
    { node: 'Rahu', coRulerProxy: 'Saturn' },
    { node: 'Ketu', coRulerProxy: 'Mars' },
  ];

  const nodes: AshtakavargaNodalProxyRow[] = specs.map(({ node, coRulerProxy }) => {
    const pos = calcResult.planets.find((p) => p.id === node);
    const natalSignIdx = pos?.signIndex ?? calcResult.ascendant.signIndex;
    const natalSignName = SIGNS[natalSignIdx].english;
    const natalHouse = pos?.wholeSignHouse ?? wholeSignHouse(natalSignIdx, calcResult.ascendant.signIndex);
    const dispositor = SIGNS[natalSignIdx].lord as SevenPlanetId;

    const natalSav = av.sarva.signs[natalSignIdx];
    const dispositorBavAtNatal = av.bhinna[dispositor].signs[natalSignIdx];
    const coRulerBavAtNatal = av.bhinna[coRulerProxy].signs[natalSignIdx];

    const tp = transitOverlay?.planets.find((p) => p.id === node) ?? null;
    let liveTransitSignName: string | null = null;
    let liveTransitSav: number | null = null;
    let liveDispositorBav: number | null = null;
    let liveCoRulerBav: number | null = null;
    let liveKakshyaLord: AshtakavargaContributorId | null = null;
    let liveDispositorKakshyaBindu: boolean | null = null;
    let liveCoRulerKakshyaBindu: boolean | null = null;

    if (tp) {
      liveTransitSignName = tp.signName;
      liveTransitSav = av.sarva.signs[tp.signIndex];
      const liveDisp = SIGNS[tp.signIndex].lord as SevenPlanetId;
      liveDispositorBav = av.bhinna[liveDisp].signs[tp.signIndex];
      liveCoRulerBav = av.bhinna[coRulerProxy].signs[tp.signIndex];
      liveKakshyaLord = tp.kakshyaLord as AshtakavargaContributorId;
      liveDispositorKakshyaBindu = av.kakshyaMap[liveDisp][tp.signIndex].includes(liveKakshyaLord);
      liveCoRulerKakshyaBindu = av.kakshyaMap[coRulerProxy][tp.signIndex].includes(liveKakshyaLord);
    }

    const reading =
      `Natal ${node} in ${natalSignName} (H${natalHouse}) acts via dispositor ${dispositor} (${dispositorBavAtNatal}/8 BAV) and traditional proxy ${coRulerProxy} (${coRulerBavAtNatal}/8 BAV), inside a ${natalSav}-SAV sign.` +
      (tp && liveTransitSignName !== null
        ? ` Live transit: ${node} in ${liveTransitSignName} (${liveTransitSav} SAV) in ${liveKakshyaLord} kakshya — dispositor bindu: ${liveDispositorKakshyaBindu ? '1' : '0'}, ${coRulerProxy} bindu: ${liveCoRulerKakshyaBindu ? '1' : '0'}.`
        : '');

    return {
      node,
      natalSignName,
      natalHouse,
      dispositor,
      coRulerProxy,
      natalSav,
      dispositorBavAtNatal,
      coRulerBavAtNatal,
      liveTransitSignName,
      liveTransitSav,
      liveDispositorBav,
      liveCoRulerBav,
      liveKakshyaLord,
      liveDispositorKakshyaBindu,
      liveCoRulerKakshyaBindu,
      reading,
    };
  });

  return {
    nodes,
    note:
      'Rahu and Ketu are strictly excluded from standard BPHS 337-bindu Ashtakavarga. Per South Indian and Nadi proxy practice, this overlay reads nodal timing through the sign dispositor and the traditional co-ruler proxy (Saturn for Rahu, Mars for Ketu).',
  };
}

// ============================================================================
// Public Builder
// ============================================================================

export function buildRareConcepts(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaRareConcepts {
  return {
    navamshaAv: buildNavamshaAv(calcResult),
    bhavaChalitaCompare: buildBhavaChalitaComparison(calcResult),
    kakshyaNathaAudit: buildKakshyaNathaAudit(calcResult, transitOverlay),
    shodhanaVariants: buildShodhanaVariants(calcResult),
    nodalOverlay: buildNodalOverlay(calcResult, transitOverlay),
    specialized: buildSpecializedTechniques(calcResult, transitOverlay),
  };
}
