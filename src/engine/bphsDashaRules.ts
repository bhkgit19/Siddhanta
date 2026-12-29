import type {
  CalculationResult,
  DashaBphsAnalysis,
  DashaBphsAshtakavargaRow,
  DashaBphsLordProfile,
  DashaBphsMutualGeometry,
  DashaPeriodLevel,
  DashaTransitPlanetInfo,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  TransitPlanetOverlay,
} from '../shared/types.ts';
import { SIGNS, getWholeSignHouse } from './parashari.ts';

/**
 * ============================================================================
 * BRIHAT PARASARA HORA SASTRA (BPHS — GIRISH CHAND SHARMA, VOL. 1 & VOL. 2)
 * Deterministic Parashari Dasha, Functional Lordship, Avastha, Mutual Geometry,
 * Yoga Activation, and Ashtakavarga Transit / Kakshya Verification Engine.
 *
 * Non-fatalistic ethics: All challenging placements, Maraka lordships, 6/8
 * Shadashtaka geometries, or low BAV bindus are framed constructively as
 * vigilance, health/pacing discipline, and preparation — never fatalism.
 * ============================================================================
 */

type FunctionalCategory = DashaBphsLordProfile['functionalNature'];

interface LagnaFunctionalSpec {
  yogakaraka: PlanetId[];
  benefic: PlanetId[];
  neutralMixed: PlanetId[];
  malefic: PlanetId[];
  maraka: PlanetId[];
  note: string;
}

/**
 * Complete 12-Ascendant Functional Lordship Table per BPHS Vol. 1, Ch. 34
 * (Yogakaraka Adhyaya — Girish Chand Sharma translation).
 */
const LAGNA_FUNCTIONAL_TABLE: Record<number, LagnaFunctionalSpec> = {
  // 0: Aries (Mesha)
  0: {
    yogakaraka: [],
    benefic: ['Sun', 'Jupiter', 'Mars'],
    neutralMixed: ['Moon'],
    malefic: ['Mercury', 'Saturn'],
    maraka: ['Venus'],
    note: 'Sun (5L) and Jupiter (9L) are prime benefics; Mars (1L) leads Lagna; Venus (2L/7L) acts as Maraka/partnership ruler while Mercury (3L/6L) and Saturn (10L/11L) bring effortful/mixed outcomes.',
  },
  // 1: Taurus (Vrishabha)
  1: {
    yogakaraka: ['Saturn'],
    benefic: ['Sun', 'Mercury', 'Venus'],
    neutralMixed: [],
    malefic: ['Jupiter', 'Moon'],
    maraka: ['Mars'],
    note: 'Saturn (9L + 10L) is the sole Rajayogakaraka; Sun (4L) and Mercury (2L/5L) are strong benefics; Venus (1L/6L) carries Lagna vitality; Mars (7L/12L) is partnership/Maraka trigger; Jupiter (8L/11L) and Moon (3L) act as functional malefics.',
  },
  // 2: Gemini (Mithuna)
  2: {
    yogakaraka: [],
    benefic: ['Venus', 'Mercury'],
    neutralMixed: ['Saturn', 'Moon'],
    malefic: ['Mars', 'Jupiter', 'Sun'],
    maraka: ['Moon'],
    note: 'Venus (5L/12L) is the prime benefic alongside Lagna lord Mercury (1L/4L); Saturn (8L/9L) yields mixed-dharmic growth; Mars (6L/11L), Sun (3L), and Jupiter (7L/10L Kendradhipati) demand measured pacing.',
  },
  // 3: Cancer (Karka)
  3: {
    yogakaraka: ['Mars'],
    benefic: ['Jupiter', 'Moon'],
    neutralMixed: ['Sun'],
    malefic: ['Venus', 'Mercury'],
    maraka: ['Saturn'],
    note: 'Mars (5L + 10L) is the supreme Yogakaraka; Jupiter (6L/9L) and Moon (1L) are key benefics; Saturn (7L/8L) is primary Maraka/restructuring ruler; Venus (4L/11L) and Mercury (3L/12L) give effortful/mixed results.',
  },
  // 4: Leo (Simha)
  4: {
    yogakaraka: ['Mars'],
    benefic: ['Sun', 'Jupiter'],
    neutralMixed: ['Moon'],
    malefic: ['Mercury', 'Venus'],
    maraka: ['Saturn'],
    note: 'Mars (4L + 9L) is the supreme Yogakaraka; Sun (1L) and Jupiter (5L/8L) are prime benefics; Saturn (6L/7L) acts as Maraka/service ruler; Venus (3L/10L) and Mercury (2L/11L) are functional malefics/wealth-mixed.',
  },
  // 5: Virgo (Kanya)
  5: {
    yogakaraka: [],
    benefic: ['Venus', 'Mercury'],
    neutralMixed: ['Saturn', 'Sun'],
    malefic: ['Mars', 'Jupiter', 'Moon'],
    maraka: ['Jupiter'],
    note: 'Venus (2L/9L) and Mercury (1L/10L) form the strongest benefic pair; Saturn (5L/6L) blends intellect with service; Mars (3L/8L), Moon (11L), and Jupiter (4L/7L Kendradhipati) act as functional malefics/tests.',
  },
  // 6: Libra (Tula)
  6: {
    yogakaraka: ['Saturn'],
    benefic: ['Mercury', 'Venus'],
    neutralMixed: ['Moon'],
    malefic: ['Jupiter', 'Sun'],
    maraka: ['Mars'],
    note: 'Saturn (4L + 5L) is the sole Yogakaraka; Mercury (9L/12L) and Lagna lord Venus (1L/8L) are auspicious; Moon (10L) supports career; Mars (2L/7L) is Maraka/partnership ruler while Jupiter (3L/6L) and Sun (11L) test endurance.',
  },
  // 7: Scorpio (Vrishchika)
  7: {
    yogakaraka: [],
    benefic: ['Jupiter', 'Moon', 'Sun', 'Mars'],
    neutralMixed: ['Saturn'],
    malefic: ['Mercury'],
    maraka: ['Venus'],
    note: 'Jupiter (2L/5L), Moon (9L), and Sun (10L) are auspicious (Moon+Sun create classic 9–10 Rajayoga); Mars (1L/6L) leads vitality; Mercury (8L/11L) is functional malefic and Venus (7L/12L) acts as Maraka/partnership ruler.',
  },
  // 8: Sagittarius (Dhanu)
  8: {
    yogakaraka: [],
    benefic: ['Mars', 'Sun', 'Jupiter'],
    neutralMixed: ['Mercury', 'Moon'],
    malefic: ['Venus'],
    maraka: ['Saturn'],
    note: 'Sun (9L) and Mars (5L/12L) are prime benefics with Lagna lord Jupiter (1L/4L); Moon (8L) is exempt from Ashtamadhipati dosha per BPHS Ch. 34; Venus (6L/11L) is functional malefic and Saturn (2L/3L) acts as Maraka/effort lord.',
  },
  // 9: Capricorn (Makara)
  9: {
    yogakaraka: ['Venus'],
    benefic: ['Mercury', 'Saturn'],
    neutralMixed: ['Sun'],
    malefic: ['Mars', 'Jupiter'],
    maraka: ['Moon'],
    note: 'Venus (5L + 10L) is the supreme Yogakaraka; Mercury (6L/9L) and Lagna lord Saturn (1L/2L) are auspicious; Sun (8L) is neutral as luminary; Mars (4L/11L) and Jupiter (3L/12L) are functional malefics; Moon (7L) acts as partnership/Maraka ruler.',
  },
  // 10: Aquarius (Kumbha)
  10: {
    yogakaraka: ['Venus'],
    benefic: ['Saturn', 'Mercury'],
    neutralMixed: ['Mars'],
    malefic: ['Jupiter', 'Moon'],
    maraka: ['Sun'],
    note: 'Venus (4L + 9L) is the sole Yogakaraka; Lagna lord Saturn (1L/12L) and Mercury (5L/8L) support intellect and structure; Mars (3L/10L) gives active career drive; Jupiter (2L/11L) and Moon (6L) act as functional malefics; Sun (7L) is Maraka/partnership lord.',
  },
  // 11: Pisces (Meena)
  11: {
    yogakaraka: [],
    benefic: ['Mars', 'Moon', 'Jupiter'],
    neutralMixed: ['Mercury'],
    malefic: ['Saturn', 'Venus', 'Sun'],
    maraka: ['Mercury'],
    note: 'Mars (2L/9L) and Moon (5L) are prime benefics alongside Lagna lord Jupiter (1L/10L); Mercury (4L/7L) carries Kendradhipati/Maraka nuance; Saturn (11L/12L), Venus (3L/8L), and Sun (6L) require steady discipline.',
  },
};

const NATURAL_FRIENDS_BPHS: Record<PlanetId, PlanetId[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
  Rahu: ['Venus', 'Saturn', 'Mercury'],
  Ketu: ['Mars', 'Jupiter', 'Sun'],
};

const NATURAL_ENEMIES_BPHS: Record<PlanetId, PlanetId[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
  Rahu: ['Sun', 'Moon', 'Mars'],
  Ketu: ['Mercury', 'Venus', 'Saturn'],
};

const BALADI_YIELD_PCT: Record<string, number> = {
  'Bala (Infant)': 25,
  'Kumara (Adolescent)': 50,
  'Yuva (Youthful)': 100,
  'Vriddha (Aged)': 15,
  'Mrita (Dormant)': 5,
};

function getSignDist(fromSign: number, toSign: number): number {
  return ((toSign - fromSign + 12) % 12) + 1; // 1..12
}

/**
 * Compute BPHS Vol. 1, Ch. 3 Panchadha Maitri (5-Fold Compound Relationship)
 * between two natal planets (Natural + Temporal friendship from birth chart).
 */
export function computePanchadhaRelationship(
  planetA: PlanetPosition,
  planetB: PlanetPosition,
): DashaBphsMutualGeometry['panchadhaRelationship'] {
  if (planetA.id === planetB.id) return 'Adhi Mitra (Great Friend)';

  const natScore = NATURAL_FRIENDS_BPHS[planetA.id].includes(planetB.id)
    ? 1
    : NATURAL_ENEMIES_BPHS[planetA.id].includes(planetB.id)
      ? -1
      : 0;

  // Tatkalika (Temporal) Friendship per BPHS Vol. 1, Ch. 3:
  // Planets in 2, 3, 4, 10, 11, 12 from a planet are temporal friends; 1, 5, 6, 7, 8, 9 are temporal enemies.
  const dist = getSignDist(planetA.signIndex, planetB.signIndex);
  const tempScore = [2, 3, 4, 10, 11, 12].includes(dist) ? 1 : -1;

  const total = natScore + tempScore;
  if (total >= 2) return 'Adhi Mitra (Great Friend)';
  if (total === 1) return 'Mitra (Friend)';
  if (total === 0) return 'Sama (Neutral)';
  if (total === -1) return 'Shatru (Enemy)';
  return 'Adhi Shatru (Great Enemy)';
}

/**
 * Classify a planet's Lagna-specific Functional Lordship per BPHS Vol. 1, Ch. 34
 * (including Ch. 34 vv. 16-17 Rahu/Ketu Kendra-Trikona Yogakaraka rule).
 */
export function classifyBphsFunctionalNature(
  planetId: PlanetId,
  lagnaSignIndex: number,
  natalChart: CalculationResult,
): { nature: FunctionalCategory; reason: string } {
  const spec = LAGNA_FUNCTIONAL_TABLE[lagnaSignIndex];
  const pPos = natalChart.planets.find((p) => p.id === planetId);

  // Special BPHS Vol. 1 Ch. 34 vv. 16-17 rule for Rahu & Ketu
  if ((planetId === 'Rahu' || planetId === 'Ketu') && pPos) {
    const h = pPos.wholeSignHouse;
    const isKendra = [1, 4, 7, 10].includes(h);
    const isTrikona = [1, 5, 9].includes(h);
    const dispositor = SIGNS[pPos.signIndex].lord;
    const dispositorSpec = classifyBphsFunctionalNature(dispositor, lagnaSignIndex, natalChart);
    const conjoined = natalChart.planets.filter(
      (p) => p.id !== planetId && p.signIndex === pPos.signIndex,
    );
    const kendraLords = new Set([1, 4, 7, 10].map((kh) => SIGNS[(lagnaSignIndex + kh - 1) % 12].lord));
    const trikonaLords = new Set([1, 5, 9].map((th) => SIGNS[(lagnaSignIndex + th - 1) % 12].lord));

    const linkedToTrikona =
      trikonaLords.has(dispositor) || conjoined.some((c) => trikonaLords.has(c.id));
    const linkedToKendra =
      kendraLords.has(dispositor) || conjoined.some((c) => kendraLords.has(c.id));

    if ((isKendra && linkedToTrikona) || (isTrikona && linkedToKendra)) {
      return {
        nature: 'Yogakaraka',
        reason: `Per BPHS Vol. 1 Ch. 34 (vv. 16–17), ${planetId} in ${isKendra ? 'Kendra' : 'Trikona'} H${h} linked with ${conjoined.length > 0 ? conjoined.map((c) => c.id).join('/') + ' & ' : ''}dispositor ${dispositor} acts as a Yogakaraka during its Dasha.`,
      };
    }

    if (dispositorSpec.nature === 'Yogakaraka' || dispositorSpec.nature === 'Functional Benefic') {
      return {
        nature: 'Functional Benefic',
        reason: `${planetId} in H${h} channels its sign dispositor ${dispositor} (${dispositorSpec.nature} for ${SIGNS[lagnaSignIndex].english} Lagna) and conjoined planets (${conjoined.map((c) => c.id).join(', ') || 'none'}).`,
      };
    }

    return {
      nature: [3, 6, 10, 11].includes(h) ? 'Neutral / Mixed' : 'Functional Malefic',
      reason: `${planetId} in H${h} delivers results via dispositor ${dispositor} (${dispositorSpec.nature})${conjoined.length ? ` and conjoined ${conjoined.map((c) => c.id).join(', ')}` : ''} per BPHS Vol. 1 Ch. 34 & Vol. 2 Ch. 47.`,
    };
  }

  if (spec.yogakaraka.includes(planetId)) {
    return {
      nature: 'Yogakaraka',
      reason: `Supreme Yogakaraka for ${SIGNS[lagnaSignIndex].english} Lagna (rules both a Kendra & a Trikona: H${pPos?.lordsHouses.join(', H') ?? ''}) per BPHS Vol. 1 Ch. 34.`,
    };
  }
  if (spec.benefic.includes(planetId)) {
    return {
      nature: 'Functional Benefic',
      reason: `Auspicious functional benefic for ${SIGNS[lagnaSignIndex].english} Lagna (lord of H${pPos?.lordsHouses.join(', H') ?? ''}) per BPHS Vol. 1 Ch. 34.`,
    };
  }
  if (spec.maraka.includes(planetId)) {
    return {
      nature: 'Maraka / Vigilance Lord',
      reason: `Carries 2nd/7th Maraka or partnership-house weight (H${pPos?.lordsHouses.join(', H') ?? ''}) for ${SIGNS[lagnaSignIndex].english} Lagna per BPHS Vol. 1 Ch. 34 — prioritize steady health pacing, partnerships, and financial balance.`,
    };
  }
  if (spec.malefic.includes(planetId)) {
    return {
      nature: 'Functional Malefic',
      reason: `Functional malefic (3/6/8/11/12 or Kendradhipati ruler: H${pPos?.lordsHouses.join(', H') ?? ''}) for ${SIGNS[lagnaSignIndex].english} Lagna per BPHS Vol. 1 Ch. 34 — rewards disciplined effort and realistic timelines.`,
    };
  }
  return {
    nature: 'Neutral / Mixed',
    reason: `Neutral/mixed lordship (H${pPos?.lordsHouses.join(', H') ?? ''}) for ${SIGNS[lagnaSignIndex].english} Lagna per BPHS Vol. 1 Ch. 34 — results tilt according to placement, dignity, and aspects.`,
  };
}

/**
 * Compute BPHS Vol. 1, Ch. 45 Lajjitadi Avastha (6 mood states) deterministically.
 */
function computeLajjitadiAvastha(
  pPos: PlanetPosition,
  natalChart: CalculationResult,
): string {
  const sameSignOthers = natalChart.planets.filter(
    (other) => other.id !== pPos.id && other.signIndex === pPos.signIndex,
  );
  const naturalMalefics = new Set<PlanetId>(['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu']);
  const naturalBenefics = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);

  const withMalefic = sameSignOthers.some((o) => naturalMalefics.has(o.id));
  const withSun = sameSignOthers.some((o) => o.id === 'Sun');
  const withJupiterOrBenefic = sameSignOthers.some((o) => naturalBenefics.has(o.id));

  if (pPos.dignity === 'Exalted' || pPos.dignity === 'Moolatrikona') {
    return 'Garvita (Proud / High Stature)';
  }
  if (pPos.wholeSignHouse === 5 && withMalefic) {
    return 'Lajjita (Cautious / Reflective in 5th)';
  }
  if (withSun && (pPos.isCombust || withMalefic)) {
    return 'Kshobhita (Agitated / Pressured — pace calmly)';
  }
  if (
    pPos.dignity === 'Great Friend' ||
    pPos.dignity === 'Friend' ||
    pPos.dignity === 'Own Sign' ||
    withJupiterOrBenefic
  ) {
    return 'Mudita (Delighted / Supportive)';
  }
  if (pPos.dignity === 'Enemy' || pPos.dignity === 'Great Enemy' || pPos.dignity === 'Debilitated') {
    return withMalefic
      ? 'Trasta (Tested — rewards patient preparation)'
      : 'Kshudita (Seeking Strength — gradual fruition)';
  }
  return 'Sama (Steady / Balanced)';
}

function buildMutualGeometry(
  fromRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha',
  toRole: 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha',
  fromP: PlanetPosition,
  toP: PlanetPosition,
): DashaBphsMutualGeometry {
  const dist = getSignDist(fromP.signIndex, toP.signIndex);
  const panchadha = computePanchadhaRelationship(fromP, toP);
  const friendlyPanchadha =
    panchadha === 'Adhi Mitra (Great Friend)' || panchadha === 'Mitra (Friend)';
  const enemyPanchadha =
    panchadha === 'Shatru (Enemy)' || panchadha === 'Adhi Shatru (Great Enemy)';

  let axisName: DashaBphsMutualGeometry['axisName'];
  let tone: DashaBphsMutualGeometry['tone'];
  let interpretation: string;

  if (dist === 1) {
    axisName = '1/1 Conjunction (Same Sign)';
    tone = enemyPanchadha ? 'Mixed' : 'Favorable';
    interpretation = `${fromP.id} and ${toP.id} share ${fromP.signName} (1/1). Per BPHS Vol. 2 Antardasha Phala, co-placed lords fuse their house portfolios immediately — ${
      friendlyPanchadha
        ? 'amplifying unified momentum and clear tangible delivery.'
        : 'concentrating energy intensely, so keep priorities uncluttered.'
    }`;
  } else if (dist === 5 || dist === 9) {
    axisName = '5/9 Nava-Panchama (Trine)';
    tone = 'Favorable';
    interpretation = `${toP.id} lies in the ${dist === 5 ? '5th' : '9th'} sign from ${fromP.id} (5/9 Nava-Panchama). Classic BPHS Vol. 2 harmony supporting fortune, wise counsel, smooth progress, and favorable timing.`;
  } else if (dist === 4 || dist === 10 || dist === 7) {
    axisName = dist === 7 ? '1/7 Samasaptaka (Opposition Kendra)' : '4/10 Kendra (Angular Action)';
    tone = enemyPanchadha ? 'Mixed' : 'Productive';
    interpretation = `${toP.id} occupies an angular Kendra (${dist}th sign) from ${fromP.id}. Per BPHS Vol. 2, angular MD–AD lords produce visible external milestones, career engagement, and decisive results${
      enemyPanchadha ? ' — balance intensity with calm negotiation.' : '.'
    }`;
  } else if (dist === 3 || dist === 11) {
    axisName = '3/11 Upachaya (Growth Axis)';
    tone = 'Productive';
    interpretation = `${toP.id} sits in the ${dist === 3 ? '3rd' : '11th'} sign from ${fromP.id} (3/11). Per BPHS Vol. 2, this Upachaya link rewards initiative, skill building, networks, and progressive gains over the sub-period.`;
  } else if (dist === 2 || dist === 12) {
    axisName = '2/12 Dwidwadasha (Adjustment Axis)';
    tone = friendlyPanchadha ? 'Mixed' : 'Caution';
    interpretation = `${toP.id} sits in the ${dist === 2 ? '2nd' : '12th'} sign from ${fromP.id} (2/12 Dwidwadasha). Per BPHS Vol. 2, manage budgets, transitions, and behind-the-scenes restructuring carefully; avoid rushed financial over-extension.`;
  } else {
    axisName = '6/8 Shadashtaka (Testing Axis)';
    tone = friendlyPanchadha ? 'Mixed' : 'Caution';
    interpretation = `${toP.id} lies in the ${dist === 6 ? '6th' : '8th'} sign from ${fromP.id} (6/8 Shadashtaka). Per BPHS Vol. 2, this testing axis calls for methodical problem-solving, preventive health routines, and patient compliance rather than forceful shortcuts.`;
  }

  return {
    pairLabel: `${fromRole} (${fromP.id}) → ${toRole} (${toP.id})`,
    fromLord: fromP.id,
    toLord: toP.id,
    signDistance: dist,
    axisName,
    panchadhaRelationship: panchadha,
    tone,
    interpretation,
    citation: 'BPHS Vol. 2 (G.C. Sharma, Ch. 52–60: Antardasha Mutual Placement & Panchadha Maitri)',
  };
}

/**
 * Main entry point: Compute complete BPHS Vol. 1 & Vol. 2 (G.C. Sharma)
 * Classical Dasha, Functional Lordship, Avastha, Mutual Geometry, Yoga,
 * and Ashtakavarga Transit / Kakshya synthesis.
 */
export function buildBphsDashaAnalysis(params: {
  natalChart: CalculationResult;
  level: DashaPeriodLevel;
  mdPlanet: PlanetId;
  adPlanet: PlanetId | null;
  pdPlanet: PlanetId | null;
  sdPlanet?: PlanetId | null;
  transitOverlays: TransitPlanetOverlay[];
  transitPlanets: DashaTransitPlanetInfo[];
  transitDate: string;
}): DashaBphsAnalysis {
  const { natalChart, mdPlanet, adPlanet, pdPlanet, sdPlanet = null, transitOverlays, transitDate } = params;
  const lagnaSignIndex = natalChart.ascendant.signIndex;
  const lagnaSignName = natalChart.ascendant.signName;

  const natalById = new Map<PlanetId, PlanetPosition>(natalChart.planets.map((p) => [p.id, p]));
  const avasthaById = new Map(natalChart.phase2.avasthas.map((a) => [a.planet, a]));
  const shadbalaById = new Map(natalChart.phase2.shadbala.map((s) => [s.planet, s]));
  const overlayById = new Map(transitOverlays.map((ov) => [ov.id, ov]));

  const activePairs: Array<{
    role: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
    lord: PlanetId;
  }> = [
    { role: 'Mahadasha', lord: mdPlanet },
    ...(adPlanet ? [{ role: 'Antardasha' as const, lord: adPlanet }] : []),
    ...(pdPlanet ? [{ role: 'Pratyantardasha' as const, lord: pdPlanet }] : []),
    ...(sdPlanet ? [{ role: 'Sukshmadasha' as const, lord: sdPlanet }] : []),
  ];

  // 1. Build BPHS Lord Profiles (Ch. 34 Functional Nature + Ch. 45 Avasthas + Ch. 27 Shadbala + Ch. 47 Dasha Capacity)
  const lordProfiles: DashaBphsLordProfile[] = activePairs.map(({ role, lord }) => {
    const pPos = natalById.get(lord)!;
    const func = classifyBphsFunctionalNature(lord, lagnaSignIndex, natalChart);
    const av = avasthaById.get(lord);
    const sb = shadbalaById.get(lord as SevenPlanetId);

    const baladi = av?.baladi ?? 'Yuva (Youthful)';
    const baladiYieldPct = BALADI_YIELD_PCT[baladi] ?? 50;
    const jagradadi = av?.jagradadi ?? 'Swapna (Dreaming)';
    const deeptadi = av?.deeptadi ?? 'Shanta (Peaceful)';
    const lajjitadi = computeLajjitadiAvastha(pPos, natalChart);

    const isVargottama = pPos.navamshaSignIndex === pPos.signIndex;
    const d9Summary = `${pPos.navamshaSignName}${isVargottama ? ' (Vargottama — fortified)' : ''}`;

    const shadbalaRupas = sb ? Number(sb.totalRupas.toFixed(2)) : null;
    const shadbalaRatio = sb ? Number(sb.ratio.toFixed(2)) : null;

    // Score individual BPHS delivery strength (0..100)
    let strength = 50;
    if (func.nature === 'Yogakaraka') strength += 22;
    else if (func.nature === 'Functional Benefic') strength += 14;
    else if (func.nature === 'Functional Malefic') strength -= 8;
    else if (func.nature === 'Maraka / Vigilance Lord') strength -= 6;

    if (pPos.dignity === 'Exalted' || pPos.dignity === 'Moolatrikona') strength += 15;
    else if (pPos.dignity === 'Own Sign' || pPos.dignity === 'Great Friend') strength += 10;
    else if (pPos.dignity === 'Debilitated' || pPos.dignity === 'Great Enemy') strength -= 12;

    if ([1, 4, 5, 7, 9, 10].includes(pPos.wholeSignHouse)) strength += 8;
    else if ([6, 8, 12].includes(pPos.wholeSignHouse)) strength -= 7;

    if (baladiYieldPct >= 100) strength += 8;
    else if (baladiYieldPct <= 15) strength -= 8;

    if (pPos.isCombust) strength -= 9;
    if (isVargottama) strength += 7;
    if (shadbalaRatio !== null) {
      if (shadbalaRatio >= 1.15) strength += 7;
      else if (shadbalaRatio < 0.85) strength -= 6;
    }

    const deliveryStrengthScore = Math.max(15, Math.min(98, Math.round(strength)));

    const houseTypeNote = [1, 5, 9].includes(pPos.wholeSignHouse)
      ? 'Trikona (Dharma/Fortune)'
      : [4, 7, 10].includes(pPos.wholeSignHouse)
        ? 'Kendra (Action/Visibility)'
        : [3, 6, 11].includes(pPos.wholeSignHouse)
          ? 'Upachaya (Growth via Effort)'
          : pPos.wholeSignHouse === 2
            ? 'Dhana (Family/Wealth)'
            : 'Dusthana (Restructuring/Inner Work)';

    const retroFlag =
      pPos.isRetrograde && lord !== 'Rahu' && lord !== 'Ketu'
        ? ' Retrograde natally (BPHS Ch. 47: delivers persistent, revisit-driven results).'
        : '';
    const combustFlag = pPos.isCombust
      ? ' Combust natally (Kopita Avastha — refine expectations and avoid ego haste).'
      : '';

    const deliveryNote = `${lord} sits in ${pPos.signName} H${pPos.wholeSignHouse} (${houseTypeNote}, ${pPos.dignity}, D-9 ${d9Summary}) with ${baladi} (${baladiYieldPct}% Baladi yield), ${jagradadi}, ${deeptadi}, and ${lajjitadi}.${
      shadbalaRupas !== null
        ? ` Shadbala ${shadbalaRupas} Rupas (${shadbalaRatio}× required minimum).`
        : ''
    }${retroFlag}${combustFlag}`;

    return {
      role,
      lord,
      functionalNature: func.nature,
      functionalReason: func.reason,
      natalSignName: pPos.signName,
      natalHouse: pPos.wholeSignHouse,
      ownedHouses: pPos.lordsHouses,
      dignity: pPos.dignity,
      d9Summary,
      isVargottama,
      isCombust: pPos.isCombust,
      isRetrograde: pPos.isRetrograde,
      baladi,
      baladiYieldPct,
      jagradadi,
      deeptadi,
      lajjitadi,
      shadbalaRupas,
      shadbalaRatio,
      deliveryStrengthScore,
      deliveryNote,
    };
  });

  // 2. Mutual MD→AD, AD→PD & PD→SD Geometry (BPHS Vol. 2, Ch. 52–60)
  const mutualGeometries: DashaBphsMutualGeometry[] = [];
  const mdPos = natalById.get(mdPlanet)!;
  const adPos = adPlanet ? natalById.get(adPlanet) : undefined;
  const pdPos = pdPlanet ? natalById.get(pdPlanet) : undefined;
  const sdPos = sdPlanet ? natalById.get(sdPlanet) : undefined;

  if (adPos) {
    mutualGeometries.push(buildMutualGeometry('Mahadasha', 'Antardasha', mdPos, adPos));
  }
  if (adPos && pdPos) {
    mutualGeometries.push(buildMutualGeometry('Antardasha', 'Pratyantardasha', adPos, pdPos));
  }
  if (pdPos && sdPos) {
    mutualGeometries.push(buildMutualGeometry('Pratyantardasha', 'Sukshmadasha', pdPos, sdPos));
  }

  // 3. Paka Lagna (MD Lord's Sign as Temporary Lagna) & Bhoga Houses (BPHS Vol. 2, Ch. 47)
  const pakaSignName = mdPos.signName;
  const pakaHouseFromLagna = mdPos.wholeSignHouse;
  const adHouseFromPaka = adPos ? getWholeSignHouse(adPos.signIndex, mdPos.signIndex) : null;
  const pakaBhogaNote = `Paka Lagna (BPHS Vol. 2 Ch. 47): Mahadasha lord ${mdPlanet} in ${pakaSignName} (Natal H${pakaHouseFromLagna}) activates its owned houses (${
    mdPos.lordsHouses.length > 0 ? `H${mdPos.lordsHouses.join(', H')}` : 'shadow/dispositor axis'
  }) and radiates results from ${pakaSignName} as temporary Lagna${
    adPos && adHouseFromPaka
      ? `; Antardasha lord ${adPos.id} operates from the ${adHouseFromPaka}th house counted from Paka Lagna.`
      : '.'
  }`;

  // 4. Active Natal BPHS Yogas Triggered by MD/AD/PD Lords (BPHS Vol. 1, Ch. 35–42)
  const activeLordSet = new Set<PlanetId>(activePairs.map((p) => p.lord));
  const triggeredYogas = natalChart.phase2.yogas
    .filter((y) => y.isPresent && y.involvedPlanets.some((pid) => activeLordSet.has(pid)))
    .slice(0, 6)
    .map((y) => ({
      name: y.name,
      category: y.category,
      involvedPlanets: y.involvedPlanets,
      description: y.effectSummary,
      citation: y.citation,
    }));

  // 5. BPHS Vol. 2 Ch. 66–72 Ashtakavarga Transit Bindu & Kakshya Verification
  const avCheckIds: SevenPlanetId[] = Array.from(
    new Set<SevenPlanetId>([
      'Saturn',
      'Jupiter',
      'Sun',
      'Mars',
      ...activePairs
        .map((p) => p.lord)
        .filter((id): id is SevenPlanetId => id !== 'Rahu' && id !== 'Ketu'),
    ]),
  );

  const ashtakavargaTransits: DashaBphsAshtakavargaRow[] = avCheckIds
    .map((pid) => {
      const ov = overlayById.get(pid);
      if (!ov) return null;
      const bav = ov.bavBindus ?? 4;
      const sav = ov.savBindus;
      const kPresent = ov.kakshyaBinduPresent;

      const verdict: DashaBphsAshtakavargaRow['verdict'] =
        bav >= 5 && sav >= 28
          ? 'Strong Delivery'
          : bav <= 3 || sav < 25
            ? 'Cautious / Low Bindu'
            : 'Moderate';

      const note =
        verdict === 'Strong Delivery'
          ? `High BAV (${bav}/8) & strong SAV (${sav}) in ${ov.signName} (H${ov.houseFromLagna}) — BPHS Ch. 66–72 confirms constructive transit delivery${
              kPresent === true ? ` (Kakshya lord ${ov.kakshyaLord} contributes a live Bindu!).` : ` (currently in ${ov.kakshyaLord} Kakshya — awaiting Bindu-bearing Kakshya for peak spike).`
            }`
          : verdict === 'Cautious / Low Bindu'
            ? `Lean BAV (${bav}/8) or SAV (${sav}) in ${ov.signName} (H${ov.houseFromLagna}) — pace major commitments carefully in H${ov.houseFromLagna} matters${
                kPresent === true ? `, though ${ov.kakshyaLord}'s active Kakshya Bindu provides localized relief.` : '.'
              }`
            : `Balanced BAV (${bav}/8) & SAV (${sav}) in ${ov.signName} (H${ov.houseFromLagna}); ${
                kPresent === true
                  ? `active ${ov.kakshyaLord} Kakshya Bindu sharpens day-level timing.`
                  : `${ov.kakshyaLord} Kakshya holds no natal Bindu — steady background pace.`
              }`;

      return {
        planet: pid,
        transitSignName: ov.signName,
        houseFromLagna: ov.houseFromLagna,
        bavBindus: bav,
        savBindus: sav,
        kakshyaLord: ov.kakshyaLord,
        kakshyaBinduPresent: kPresent,
        verdict,
        note,
      };
    })
    .filter((row): row is DashaBphsAshtakavargaRow => row !== null);

  // 6. Compute aggregate BPHS Score Delta (-12..+12) to blend cleanly into overall Dasha score
  const avgLordStrength =
    lordProfiles.reduce((acc, p) => acc + p.deliveryStrengthScore, 0) /
    Math.max(1, lordProfiles.length);
  const geomDelta = mutualGeometries.reduce(
    (acc, g) =>
      acc +
      (g.tone === 'Favorable' ? 4 : g.tone === 'Productive' ? 2 : g.tone === 'Caution' ? -4 : 0),
    0,
  );
  const avStrong = ashtakavargaTransits.filter((r) => r.verdict === 'Strong Delivery').length;
  const avLow = ashtakavargaTransits.filter((r) => r.verdict === 'Cautious / Low Bindu').length;
  const bphsScoreDelta = Math.max(
    -12,
    Math.min(12, Math.round((avgLordStrength - 55) * 0.25 + geomDelta + (avStrong - avLow))),
  );

  // 7. Narrative BPHS Synthesis (clean prose with zero nested parentheses)
  const shortLabel = (s: string) => s.replace(/\s*\([^)]*\)/g, '').trim();
  const mdProfile = lordProfiles[0];
  const adProfile = lordProfiles[1];
  const geomSentence =
    mutualGeometries.length > 0
      ? ` ${mutualGeometries[0].pairLabel} sits in ${shortLabel(mutualGeometries[0].axisName)} with ${shortLabel(mutualGeometries[0].panchadhaRelationship)} compound friendship.`
      : '';
  const yogaSentence =
    triggeredYogas.length > 0
      ? ` Active natal BPHS Yogas awakened: ${triggeredYogas.slice(0, 3).map((y) => y.name).join(', ')}.`
      : '';

  const summary = `For ${lagnaSignName} Lagna (BPHS Vol. 1 Ch. 34), Mahadasha lord ${mdProfile.lord} is ${mdProfile.functionalNature} in ${shortLabel(mdProfile.baladi)} Avastha (${mdProfile.baladiYieldPct}% yield, ${shortLabel(mdProfile.deeptadi)})${
    adProfile
      ? `, paired with Antardasha lord ${adProfile.lord} (${adProfile.functionalNature}, ${shortLabel(adProfile.baladi)} Avastha)`
      : ''
  }.${geomSentence}${yogaSentence} On ${transitDate}, ${avStrong} tracked transit(s) hold strong Ashtakavarga Bindus (BAV ≥5) while ${avLow} show lean Bindu support.`;

  return {
    lagnaSignName,
    lagnaFunctionalOverview: LAGNA_FUNCTIONAL_TABLE[lagnaSignIndex].note,
    lordProfiles,
    mutualGeometries,
    pakaBhogaNote,
    triggeredYogas,
    ashtakavargaTransits,
    bphsScoreDelta,
    summary,
    citations: [
      'Brihat Parasara Hora Sastra (G.C. Sharma, Vol. 1 Ch. 34: Yogakaraka & Functional Lordships by Lagna)',
      'Brihat Parasara Hora Sastra (G.C. Sharma, Vol. 1 Ch. 35–45: Raja/Dhana Yogas & Baladi/Jagradadi/Deeptadi/Lajjitadi Avasthas)',
      'Brihat Parasara Hora Sastra (G.C. Sharma, Vol. 2 Ch. 47–60: General Mahadasha & Antardasha Phala, Paka/Bhoga & Mutual Placement)',
      'Brihat Parasara Hora Sastra (G.C. Sharma, Vol. 2 Ch. 66–72: Bhinna/Sarva Ashtakavarga Transit Bindus & Kakshya Timing)',
    ],
  };
}
