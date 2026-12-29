import type {
  CalculationResult,
  KpAdvancedContext,
  KpAspectType,
  KpBadhakaMarakaResult,
  KpDegreeAspectHit,
  KpExchangePair,
  KpFortunaResult,
  KpPunarphooResult,
  PlanetId,
  TransitPlanetOverlay,
} from '../shared/types.ts';
import { angularDistance, formatDms, normalizeDegrees, SIGNS } from './parashari.ts';
import { findPlacidusHouse, resolveKpLords } from './kp.ts';
import type { CanonicalKpPlanetProfile } from './kpPredictiveRules.ts';

const NATAL_ASPECT_SPECS: Array<{
  angle: number;
  type: KpAspectType;
  orb: number;
  nature: 'Supportive' | 'Tense' | 'Mixed';
}> = [
  { angle: 0, type: 'Conjunction', orb: 5.0, nature: 'Mixed' },
  { angle: 60, type: 'Sextile', orb: 3.0, nature: 'Supportive' },
  { angle: 90, type: 'Square', orb: 4.0, nature: 'Tense' },
  { angle: 120, type: 'Trine', orb: 4.0, nature: 'Supportive' },
  { angle: 180, type: 'Opposition', orb: 5.0, nature: 'Tense' },
];

const TRANSIT_HIT_ORBS: Record<KpAspectType, number> = {
  Conjunction: 3.0,
  Sextile: 2.0,
  Square: 2.5,
  Trine: 2.5,
  Opposition: 3.0,
};

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

function classifyAspectNature(
  source: PlanetId,
  baseNature: 'Supportive' | 'Tense' | 'Mixed',
): 'Supportive' | 'Tense' | 'Mixed' {
  if (baseNature === 'Mixed') {
    if (NATURAL_BENEFICS.has(source)) return 'Supportive';
    if (NATURAL_MALEFICS.has(source)) return 'Tense';
  }
  return baseNature;
}

/**
 * Evaluate orb-based Western/KP degree aspects (0°, 60°, 90°, 120°, 180°) from a set of
 * natal or transiting planets onto a single target longitude (Placidus cusp, planet, or Fortuna).
 */
export function evaluateKpDegreeAspects(params: {
  targetLon: number;
  targetLabel: string;
  planets: Array<{ id: PlanetId; longitude: number }>;
  excludePlanet?: PlanetId;
  isTransit: boolean;
}): KpDegreeAspectHit[] {
  const { targetLon, targetLabel, planets, excludePlanet, isTransit } = params;
  const hits: KpDegreeAspectHit[] = [];

  for (const p of planets) {
    if (excludePlanet && p.id === excludePlanet) continue;
    const dist = angularDistance(p.longitude, targetLon);
    for (const spec of NATAL_ASPECT_SPECS) {
      const maxOrb = isTransit ? TRANSIT_HIT_ORBS[spec.type] : spec.orb;
      const orbDiff = Math.abs(dist - spec.angle);
      if (orbDiff <= maxOrb) {
        const nature = classifyAspectNature(p.id, spec.nature);
        const orbRounded = Number(orbDiff.toFixed(2));
        hits.push({
          source: p.id,
          targetLabel,
          aspect: spec.type,
          orbDeg: orbRounded,
          nature,
          isTransit,
          summary: `${isTransit ? 'Tr. ' : ''}${p.id} ${spec.type.toLowerCase()} ${targetLabel} (${orbRounded}° orb · ${nature.toLowerCase()})`,
        });
        break; // At most one major aspect per planet->target pair
      }
    }
  }

  return hits.sort((a, b) => a.orbDeg - b.orbDeg);
}

/**
 * Detect mutual Nakshatra (Star-Lord) exchanges and Rashi (Sign-Lord) Parivartana exchanges,
 * and boost each participating planet's canonical 4-step weighted house profile so that both
 * the KP 3-Tier Stellar Significators table and all domain cards stay in 1:1 lordship parity.
 */
export function applyKpExchangeBoosts(
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>,
  natalChart: CalculationResult,
): {
  starExchanges: KpExchangePair[];
  signExchanges: KpExchangePair[];
  exchangePartners: Map<PlanetId, { starPartner?: PlanetId; signPartner?: PlanetId; notes: string[] }>;
} {
  const starExchanges: KpExchangePair[] = [];
  const signExchanges: KpExchangePair[] = [];
  const exchangePartners = new Map<
    PlanetId,
    { starPartner?: PlanetId; signPartner?: PlanetId; notes: string[] }
  >();

  const ensureEntry = (pid: PlanetId) => {
    let e = exchangePartners.get(pid);
    if (!e) {
      e = { notes: [] };
      exchangePartners.set(pid, e);
    }
    return e;
  };

  const allIds = Array.from(profiles.keys());
  const starSeen = new Set<string>();
  const signSeen = new Set<string>();

  const natalById = new Map(natalChart.planets.map((p) => [p.id, p]));

  const boostHouse = (
    profile: CanonicalKpPlanetProfile,
    house: number,
    rank: 1 | 2 | 3 | 4,
    weight: number,
  ) => {
    const existing = profile.fourStepHierarchy.weightedHouses.find((w) => w.house === house);
    if (existing) {
      if (weight > existing.weight) {
        existing.weight = Number(weight.toFixed(2));
        if (rank < existing.rank) existing.rank = rank;
      }
    } else {
      profile.fourStepHierarchy.weightedHouses.push({
        house,
        rank,
        weight: Number(weight.toFixed(2)),
        viaEmptyHouse: false,
      });
    }
  };

  // 1. Mutual Nakshatra (Star-Lord) Exchanges — strongest KP mutual amplification
  for (let i = 0; i < allIds.length; i++) {
    for (let j = i + 1; j < allIds.length; j++) {
      const a = allIds[i];
      const b = allIds[j];
      const pA = profiles.get(a);
      const pB = profiles.get(b);
      if (!pA || !pB) continue;

      if (pA.starLord === b && pB.starLord === a) {
        const key = `${a}-${b}`;
        if (starSeen.has(key)) continue;
        starSeen.add(key);

        const summary = `${a} (H${pA.kpHouse}) ⇄ ${b} (H${pB.kpHouse}) mutual star-lord exchange — both planets act directly as strong co-significators of each other's houses.`;
        starExchanges.push({ type: 'Star Exchange', planetA: a, planetB: b, summary });

        // Capture pre-boost snapshots so both partners receive balanced reciprocal authority
        const aOcc = pA.kpHouse;
        const bOcc = pB.kpHouse;
        const aOwn = [...pA.ownedHouses];
        const bOwn = [...pB.ownedHouses];

        boostHouse(pA, bOcc, 1, 3.6);
        bOwn.forEach((h) => boostHouse(pA, h, 2, 2.35));
        boostHouse(pB, aOcc, 1, 3.6);
        aOwn.forEach((h) => boostHouse(pB, h, 2, 2.35));

        pA.fourStepHierarchy.weightedHouses.sort((x, y) => x.house - y.house);
        pB.fourStepHierarchy.weightedHouses.sort((x, y) => x.house - y.house);
        pA.combinedSignifiedHouses = pA.fourStepHierarchy.weightedHouses.map((w) => w.house);
        pB.combinedSignifiedHouses = pB.fourStepHierarchy.weightedHouses.map((w) => w.house);

        const eA = ensureEntry(a);
        eA.starPartner = b;
        eA.notes.push(`Star exchange with ${b} (H${bOcc}${bOwn.length ? `, owns H${bOwn.join(',')}` : ''})`);

        const eB = ensureEntry(b);
        eB.starPartner = a;
        eB.notes.push(`Star exchange with ${a} (H${aOcc}${aOwn.length ? `, owns H${aOwn.join(',')}` : ''})`);
      }
    }
  }

  // 2. Mutual Sign (Rashi) Parivartana — classic 7-planet dispositor exchange
  for (let i = 0; i < allIds.length; i++) {
    for (let j = i + 1; j < allIds.length; j++) {
      const a = allIds[i];
      const b = allIds[j];
      if (a === 'Rahu' || a === 'Ketu' || b === 'Rahu' || b === 'Ketu') continue;
      const nA = natalById.get(a);
      const nB = natalById.get(b);
      const pA = profiles.get(a);
      const pB = profiles.get(b);
      if (!nA || !nB || !pA || !pB) continue;

      const lordOfA = SIGNS[nA.signIndex].lord;
      const lordOfB = SIGNS[nB.signIndex].lord;
      if (lordOfA === b && lordOfB === a && nA.signIndex !== nB.signIndex) {
        const key = `${a}-${b}`;
        if (signSeen.has(key)) continue;
        signSeen.add(key);

        const summary = `${a} (${SIGNS[nA.signIndex].english}) ⇄ ${b} (${SIGNS[nB.signIndex].english}) mutual sign Parivartana — links H${pA.kpHouse} and H${pB.kpHouse} strongly.`;
        signExchanges.push({ type: 'Sign Exchange', planetA: a, planetB: b, summary });

        const aOcc = pA.kpHouse;
        const bOcc = pB.kpHouse;
        const aOwn = [...pA.ownedHouses];
        const bOwn = [...pB.ownedHouses];

        boostHouse(pA, bOcc, 2, 2.5);
        bOwn.forEach((h) => boostHouse(pA, h, 3, 2.0));
        boostHouse(pB, aOcc, 2, 2.5);
        aOwn.forEach((h) => boostHouse(pB, h, 3, 2.0));

        pA.fourStepHierarchy.weightedHouses.sort((x, y) => x.house - y.house);
        pB.fourStepHierarchy.weightedHouses.sort((x, y) => x.house - y.house);
        pA.combinedSignifiedHouses = pA.fourStepHierarchy.weightedHouses.map((w) => w.house);
        pB.combinedSignifiedHouses = pB.fourStepHierarchy.weightedHouses.map((w) => w.house);

        const eA = ensureEntry(a);
        eA.signPartner = b;
        eA.notes.push(`Sign Parivartana with ${b} (H${bOcc})`);

        const eB = ensureEntry(b);
        eB.signPartner = a;
        eB.notes.push(`Sign Parivartana with ${a} (H${aOcc})`);
      }
    }
  }

  return { starExchanges, signExchanges, exchangePartners };
}

/**
 * Evaluate classical KP Punarphoo Dosha (Saturn–Moon link causing delays, hesitation,
 * re-negotiation, or second-pass closure in marriage, commitments, and contracts).
 */
export function evaluatePunarphooDosha(
  natalChart: CalculationResult,
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>,
): KpPunarphooResult {
  const moonP = natalChart.planets.find((p) => p.id === 'Moon');
  const saturnP = natalChart.planets.find((p) => p.id === 'Saturn');
  const moonKp = profiles.get('Moon');
  const saturnKp = profiles.get('Saturn');
  const cusp7 = natalChart.phase3.kp.cusps.find((c) => c.house === 7);

  if (!moonP || !saturnP || !moonKp || !saturnKp) {
    return {
      isPresent: false,
      severity: 'None',
      triggers: [],
      summary: 'No Saturn–Moon Punarphoo link detected.',
    };
  }

  const triggers: string[] = [];
  let weight = 0;

  // 1. Conjunction (same sign / tight orb) or opposition
  const dist = angularDistance(moonP.longitude, saturnP.longitude);
  if (dist <= 10.0) {
    triggers.push(`Moon–Saturn tight conjunction (${dist.toFixed(1)}° orb)`);
    weight += 3;
  } else if (moonP.signIndex === saturnP.signIndex) {
    triggers.push(`Moon–Saturn co-placed in ${SIGNS[moonP.signIndex].english}`);
    weight += 2;
  } else if (Math.abs(dist - 180) <= 8.0) {
    triggers.push(`Moon–Saturn opposition (${Math.abs(dist - 180).toFixed(1)}° orb)`);
    weight += 2;
  }

  // 2. Mutual / one-way Star-Lord placement (Pushya/Anuradha/U.Bhadra or Rohini/Hasta/Shravana)
  if (moonKp.starLord === 'Saturn') {
    triggers.push('Moon placed in Saturn nakshatra');
    weight += 2;
  }
  if (saturnKp.starLord === 'Moon') {
    triggers.push('Saturn placed in Moon nakshatra');
    weight += 2;
  }

  // 3. Sub-Lord link
  if (moonKp.subLord === 'Saturn') {
    triggers.push("Saturn is Moon's KP Sub-Lord");
    weight += 2;
  }
  if (saturnKp.subLord === 'Moon') {
    triggers.push("Moon is Saturn's KP Sub-Lord");
    weight += 1;
  }

  // 4. 7th Cusp Sub-Lord tie-in (amplifies marriage/commitment review cycles)
  if (cusp7 && (cusp7.subLord === 'Saturn' || cusp7.subLord === 'Moon') && triggers.length > 0) {
    triggers.push(`7th CSL (${cusp7.subLord}) reinforces Saturn–Moon pacing`);
    weight += 1;
  }

  const severity: KpPunarphooResult['severity'] =
    weight >= 5 ? 'Strong' : weight >= 3 ? 'Moderate' : weight >= 1 ? 'Mild' : 'None';

  const summary =
    severity === 'None'
      ? 'No Saturn–Moon Punarphoo link detected — marriage and contract timelines move without classic Punarphoo hesitation.'
      : `Punarphoo (${severity}): ${triggers.join('; ')}. Indicates thoughtful vetting, delayed closure, or second-pass re-negotiation in marriage, partnerships, and binding agreements.`;

  return {
    isPresent: severity !== 'None',
    severity,
    triggers,
    summary,
  };
}

/**
 * Evaluate Badhaka (11th movable / 9th fixed / 7th dual) and Maraka (2nd / 7th) lords
 * from the Ascendant sign using Placidus cusp sign lords. Framed constructively as
 * obstacle sensitivity, recovery pacing, and negotiation checkpoints (non-fatalistic).
 */
export function evaluateBadhakaMaraka(natalChart: CalculationResult): KpBadhakaMarakaResult {
  const ascSignIdx = natalChart.ascendant.signIndex;
  const lagnaSignName = SIGNS[ascSignIdx].english;
  const mod = ascSignIdx % 3;
  const lagnaModality: KpBadhakaMarakaResult['lagnaModality'] =
    mod === 0 ? 'Movable' : mod === 1 ? 'Fixed' : 'Dual';
  const badhakaHouse: 7 | 9 | 11 = mod === 0 ? 11 : mod === 1 ? 9 : 7;

  const cuspByHouse = new Map(natalChart.phase3.kp.cusps.map((c) => [c.house, c]));
  const badhakaLord: PlanetId =
    cuspByHouse.get(badhakaHouse)?.signLord ?? SIGNS[(ascSignIdx + badhakaHouse - 1) % 12].lord;
  const m2Lord: PlanetId =
    cuspByHouse.get(2)?.signLord ?? SIGNS[(ascSignIdx + 1) % 12].lord;
  const m7Lord: PlanetId =
    cuspByHouse.get(7)?.signLord ?? SIGNS[(ascSignIdx + 6) % 12].lord;
  const marakaLords = Array.from(new Set<PlanetId>([m2Lord, m7Lord]));

  return {
    lagnaSignName,
    lagnaModality,
    badhakaHouse,
    badhakaLord,
    marakaHouses: [2, 7],
    marakaLords,
    summary: `${lagnaSignName} (${lagnaModality}) Lagna → Badhaka H${badhakaHouse} (${badhakaLord}); Maraka H2/H7 (${marakaLords.join(', ')}). Treated non-fatalistically as obstacle/pacing sensitivity and preventive care cues.`,
  };
}

/**
 * Compute authentic KP Part of Fortune (Fortuna / Pars Fortunae):
 * - Day chart (Sun in Placidus houses 7–12 above horizon): Asc + Moon - Sun
 * - Night chart (Sun in Placidus houses 1–6 below horizon): Asc + Sun - Moon
 * Evaluates live transit degree hits & active Dasha lord alignment on Fortuna.
 */
export function computeKpFortuna(params: {
  natalChart: CalculationResult;
  transitOverlays: TransitPlanetOverlay[];
  activeLordIds: PlanetId[];
}): KpFortunaResult {
  const { natalChart, transitOverlays, activeLordIds } = params;
  const ascLon = natalChart.ascendant.longitude;
  const sunP = natalChart.planets.find((p) => p.id === 'Sun');
  const moonP = natalChart.planets.find((p) => p.id === 'Moon');
  const sunLon = sunP?.longitude ?? 0;
  const moonLon = moonP?.longitude ?? 0;

  const placidusCusps = natalChart.phase3.kp.cusps.map((c) => c.longitude);
  const sunKpHouse = findPlacidusHouse(sunLon, placidusCusps);
  const isDayBirth = sunKpHouse >= 7 && sunKpHouse <= 12;

  const fortunaLon = isDayBirth
    ? normalizeDegrees(ascLon + moonLon - sunLon)
    : normalizeDegrees(ascLon + sunLon - moonLon);
  const fortunaHouse = findPlacidusHouse(fortunaLon, placidusCusps);
  const lords = resolveKpLords(fortunaLon);

  const activeTransitHits = evaluateKpDegreeAspects({
    targetLon: fortunaLon,
    targetLabel: 'Fortuna',
    planets: transitOverlays
      .filter((t) => ['Jupiter', 'Saturn', 'Sun', 'Mars', 'Venus', 'Mercury', 'Rahu', 'Ketu'].includes(t.id))
      .map((t) => ({ id: t.id, longitude: t.longitude })),
    isTransit: true,
  });

  const fortunaLordSet = new Set<PlanetId>([lords.signLord, lords.starLord, lords.subLord]);
  const dashaAlignmentLords = activeLordIds.filter((pid) => fortunaLordSet.has(pid));

  const degreeFormatted = formatDms(fortunaLon % 30).formatted;
  const transitPart =
    activeTransitHits.length > 0
      ? ` · Live hit: ${activeTransitHits[0].summary}`
      : '';
  const dashaPart =
    dashaAlignmentLords.length > 0
      ? ` · Dasha active: ${dashaAlignmentLords.join('/')}`
      : '';

  return {
    isDayBirth,
    longitude: fortunaLon,
    signIndex: lords.signIndex,
    signName: lords.signName,
    degreeFormatted,
    kpHouse: fortunaHouse,
    signLord: lords.signLord,
    starLord: lords.starLord,
    subLord: lords.subLord,
    subSubLord: lords.subSubLord,
    activeTransitHits,
    dashaAlignmentLords,
    summary: `Fortuna (${isDayBirth ? 'Day' : 'Night'} formula) at ${lords.signName} ${degreeFormatted} in H${fortunaHouse} (${lords.signLord}/${lords.starLord}★/${lords.subLord}/${lords.subSubLord})${dashaPart}${transitPart}.`,
  };
}

/**
 * Assemble the period-level KP Advanced Context object for Dashas page display & diagnostics.
 */
export function buildKpAdvancedContext(params: {
  fortuna: KpFortunaResult;
  punarphoo: KpPunarphooResult;
  badhakaMaraka: KpBadhakaMarakaResult;
  starExchanges: KpExchangePair[];
  signExchanges: KpExchangePair[];
  cuspAspectCount: number;
  liveTransitHitCount: number;
}): KpAdvancedContext {
  return params;
}

/**
 * Full 12-Cusp Interlink Matrix (CIL / Khullar style) + Positional Status (PS) per planet.
 * A planet gains Positional Status when:
 * - Self-Tenanted (Own Star): placed in its own Nakshatra (direct unmediated authority)
 * - Untenanted (Direct): no other planet occupies its Nakshatra (strong direct delivery)
 * - Tenanted: other planets sit in its star, so star-tenants override bare ownership
 */
export function computeKpCilAndPositionalStatus(
  natalChart: CalculationResult,
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>,
): import('../shared/types.ts').KpCilMatrixSummary {
  const allIds: PlanetId[] = [
    'Sun',
    'Moon',
    'Mars',
    'Mercury',
    'Jupiter',
    'Venus',
    'Saturn',
    'Rahu',
    'Ketu',
  ];

  const statusByPlanet = new Map<
    PlanetId,
    import('../shared/types.ts').KpPositionalStatusLabel
  >();

  const positionalStatuses: import('../shared/types.ts').KpPlanetPositionalStatus[] = allIds.map(
    (pid) => {
      const p = profiles.get(pid);
      if (!p) {
        statusByPlanet.set(pid, 'Tenanted');
        return {
          planet: pid,
          status: 'Tenanted',
          authorityHouses: [],
          note: `${pid} operates normally through its star-lord.`,
        };
      }
      const isOwnStar = p.starLord === pid;
      const status: import('../shared/types.ts').KpPositionalStatusLabel = isOwnStar
        ? 'Self-Tenanted (Own Star)'
        : p.fourStepHierarchy.isUntenanted
          ? 'Untenanted (Direct)'
          : 'Tenanted';
      statusByPlanet.set(pid, status);

      const authorityHouses = Array.from(
        new Set<number>([p.kpHouse, ...p.ownedHouses]),
      ).sort((a, b) => a - b);

      const note =
        status === 'Self-Tenanted (Own Star)'
          ? `${pid} sits in its own star — self-tenanted direct delivery over H${authorityHouses.join(',') || p.kpHouse}.`
          : status === 'Untenanted (Direct)'
            ? `${pid} has no star-tenants — untenanted direct authority over H${authorityHouses.join(',') || p.kpHouse}.`
            : `${pid} is tenanted by other planets in its star — star-lord tenants carry primary weight.`;

      return { planet: pid, status, authorityHouses, note };
    },
  );

  const cuspInterlinks: import('../shared/types.ts').KpCuspInterlinkRow[] =
    natalChart.phase3.kp.cusps.map((cusp) => {
      const cslProf = profiles.get(cusp.subLord);
      const cslPs = statusByPlanet.get(cusp.subLord) ?? 'Tenanted';
      const linkedHouses = cslProf
        ? cslProf.fourStepHierarchy.weightedHouses
            .filter((wh) => wh.rank <= 3 || wh.weight >= 2.0)
            .map((wh) => wh.house)
        : [];
      const uniqueLinked = Array.from(new Set(linkedHouses)).sort((a, b) => a - b);
      const psShort =
        cslPs === 'Self-Tenanted (Own Star)'
          ? 'Own-Star'
          : cslPs === 'Untenanted (Direct)'
            ? 'Untenanted'
            : 'Tenanted';

      return {
        house: cusp.house,
        signLord: cusp.signLord,
        starLord: cusp.starLord,
        subLord: cusp.subLord,
        subSubLord: cusp.subSubLord,
        cslPositionalStatus: cslPs,
        linkedHouses: uniqueLinked,
        summary: `C${cusp.house} CSL ${cusp.subLord} [${psShort}] → H${uniqueLinked.join(',') || '—'}`,
      };
    });

  const psStrongCount = positionalStatuses.filter((p) => p.status !== 'Tenanted').length;
  return {
    positionalStatuses,
    cuspInterlinks,
    summary: `12-Cusp CIL Matrix computed · ${psStrongCount}/9 planets hold direct Positional Status (Own-Star or Untenanted).`,
  };
}
