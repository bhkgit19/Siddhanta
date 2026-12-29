import type {
  CalculationResult,
  KpFourStepHierarchy,
  KpMoonGoAheadWindow,
  KpNodeAgentResolution,
  PlanetId,
} from '../shared/types.ts';
import { angularDistance, normalizeDegrees, SIGNS } from './parashari.ts';
import { findPlacidusHouse, resolveKpLords, resolveKpNodeAgentLinks } from './kp.ts';

export const TARA_GRAHAS: PlanetId[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
export const ALL_KP_PLANETS: PlanetId[] = [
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

export interface PlanetaryWarStatus {
  planet: PlanetId;
  opponent: PlanetId;
  separationDeg: number;
  isDefeated: boolean;
  note: string;
}

/**
 * Classical Planetary War (Graha Yuddha):
 * Occurs when two of the five Tara Grahas (Mars, Mercury, Jupiter, Venus, Saturn)
 * sit within 1.0° of ecliptic longitude.
 * Per Surya Siddhanta / BPHS, Venus always wins Graha Yuddha; otherwise the planet
 * at the lower sidereal longitude (northern/advancing position in standard longitude tie-break)
 * prevails and the trailing planet is marked defeated (delivery delay/rework penalty in KP).
 */
export function detectPlanetaryWars(
  positions: Array<{ id: PlanetId; longitude: number }>,
): Map<PlanetId, PlanetaryWarStatus> {
  const result = new Map<PlanetId, PlanetaryWarStatus>();
  const taras = positions.filter((p) => TARA_GRAHAS.includes(p.id));

  for (let i = 0; i < taras.length; i++) {
    for (let j = i + 1; j < taras.length; j++) {
      const a = taras[i];
      const b = taras[j];
      const sep = angularDistance(a.longitude, b.longitude);
      if (sep <= 1.0) {
        let winner: PlanetId;
        let loser: PlanetId;
        if (a.id === 'Venus') {
          winner = a.id;
          loser = b.id;
        } else if (b.id === 'Venus') {
          winner = b.id;
          loser = a.id;
        } else {
          // Compare forward arc from a -> b; smaller longitude is northern/ahead in classic fallback
          const diffAB = normalizeDegrees(b.longitude - a.longitude);
          if (diffAB <= 1.0) {
            winner = a.id;
            loser = b.id;
          } else {
            winner = b.id;
            loser = a.id;
          }
        }
        const sepStr = sep.toFixed(2);
        result.set(winner, {
          planet: winner,
          opponent: loser,
          separationDeg: Number(sepStr),
          isDefeated: false,
          note: `Graha Yuddha vs ${loser} (${sepStr}° orb — ${winner} prevails)`,
        });
        result.set(loser, {
          planet: loser,
          opponent: winner,
          separationDeg: Number(sepStr),
          isDefeated: true,
          note: `Graha Yuddha vs ${winner} (${sepStr}° orb — defeated; slower delivery/rework)`,
        });
      }
    }
  }

  return result;
}

/**
 * Classical Parashari Graha Drishti (aspects) cast from planet at `fromSign` to `toSign`.
 * Used in Step (a) of Rahu/Ketu two-step KP agent resolution.
 */
export function planetAspectsSign(planet: PlanetId, fromSign: number, toSign: number): boolean {
  if (planet === 'Rahu' || planet === 'Ketu') return false;
  const dist = ((toSign - fromSign + 12) % 12) + 1; // 1..12 inclusive
  if (dist === 7) return true;
  if (planet === 'Mars' && (dist === 4 || dist === 8)) return true;
  if (planet === 'Jupiter' && (dist === 5 || dist === 9)) return true;
  if (planet === 'Saturn' && (dist === 3 || dist === 10)) return true;
  return false;
}

export interface SignFertilityInfo {
  fertility: 'Fruitful' | 'Semi-Fruitful' | 'Barren / Slow Yield';
  modality: 'Movable (Fast Start)' | 'Fixed (Steady / Slow)' | 'Dual (Negotiated)';
  summary: string;
}

/**
 * Classical KP Sign Nature Cross-Check (Fruitful / Semi-Fruitful / Barren + Modality).
 * Especially informative for children/conception, real estate, marriage, and wealth pacing.
 */
export function evaluateKpSignNature(signIndex: number): SignFertilityInfo {
  const normIdx = ((signIndex % 12) + 12) % 12;
  const signName = SIGNS[normIdx].english;

  const fruitful = new Set([3, 7, 11]); // Cancer, Scorpio, Pisces
  const barren = new Set([0, 2, 4, 5]); // Aries, Gemini, Leo, Virgo

  const fertility: SignFertilityInfo['fertility'] = fruitful.has(normIdx)
    ? 'Fruitful'
    : barren.has(normIdx)
      ? 'Barren / Slow Yield'
      : 'Semi-Fruitful';

  const modality: SignFertilityInfo['modality'] =
    normIdx % 3 === 0
      ? 'Movable (Fast Start)'
      : normIdx % 3 === 1
        ? 'Fixed (Steady / Slow)'
        : 'Dual (Negotiated)';

  const summary =
    fertility === 'Fruitful'
      ? `${signName} is a fruitful (${modality.split(' ')[0].toLowerCase()}) sign — receptive to tangible manifestation.`
      : fertility === 'Barren / Slow Yield'
        ? `${signName} is a barren/dry (${modality.split(' ')[0].toLowerCase()}) sign — physical fruition requires extra persistence even with good house links.`
        : `${signName} is a semi-fruitful (${modality.split(' ')[0].toLowerCase()}) sign — steady practical yield when timed cleanly.`;

  return { fertility, modality, summary };
}

export interface CanonicalKpPlanetProfile {
  id: PlanetId;
  kpHouse: number;
  ownedHouses: number[];
  starLord: PlanetId;
  starLordHouses: number[];
  subLord: PlanetId;
  subLordHouses: number[];
  subSubLord: PlanetId;
  combinedSignifiedHouses: number[];
  fourStepHierarchy: KpFourStepHierarchy;
  nodeAgentNote: string | null;
  nodeAgentResolution: KpNodeAgentResolution | null;
  isNatalRetrograde: boolean;
  isNatalCombust: boolean;
  isNatalWarDefeated: boolean;
  natalWarNote: string | null;
  natalSignIndex: number;
  parashariDignity: string;
}

/**
 * Build canonical KP profiles for all 9 planets with:
 * - Strict Placidus cusp lordship parity
 * - 4-Step Significator Hierarchy (Step 1: Star Occupant -> Step 2: Self Occupant [Untenanted boost] -> Step 3: Star Owner -> Step 4: Self Owner [Empty-House Tenant-Landlord adjustment])
 * - Two-step Rahu/Ketu Agent Resolution (a: conjoined + aspecting planets, b: sign-lord, c: star-lord)
 * - Natal Retrograde, Combustion, and Graha Yuddha (Planetary War) status
 */
export function buildCanonicalKpPlanetMap(
  natalChart: CalculationResult,
): {
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>;
  occupantsByHouse: Map<number, PlanetId[]>;
} {
  const kpByPlanet = new Map(natalChart.phase3.kp.planets.map((r) => [r.id, r]));
  const natalById = new Map(natalChart.planets.map((p) => [p.id, p]));

  // Placidus house occupancy map (Tenant-Landlord Check)
  const occupantsByHouse = new Map<number, PlanetId[]>();
  for (let h = 1; h <= 12; h++) occupantsByHouse.set(h, []);
  for (const kpP of natalChart.phase3.kp.planets) {
    occupantsByHouse.get(kpP.kpHouse)?.push(kpP.id);
  }

  // Track which planets have tenants (other planets positioned in their star)
  const tenantedPlanets = new Set<PlanetId>();
  for (const kpP of natalChart.phase3.kp.planets) {
    if (kpP.starLord !== kpP.id) {
      tenantedPlanets.add(kpP.starLord);
    }
  }

  // Natal Graha Yuddha (Planetary War) detection
  const natalWars = detectPlanetaryWars(
    natalChart.planets.map((p) => ({ id: p.id, longitude: p.longitude })),
  );

  const profiles = new Map<PlanetId, CanonicalKpPlanetProfile>();

  for (const lord of ALL_KP_PLANETS) {
    const kpRow = kpByPlanet.get(lord);
    const natalP = natalById.get(lord);
    const starLord = kpRow?.starLord ?? natalP?.nakshatraLord ?? lord;
    const subLord = kpRow?.subLord ?? lord;
    const subSubLord = kpRow?.subSubLord ?? subLord;
    const starRow = kpByPlanet.get(starLord);
    const subRow = kpByPlanet.get(subLord);

    const kpHouse = kpRow ? kpRow.kpHouse : natalP?.wholeSignHouse ?? 1;
    // Rahu & Ketu are never raw house owners in KP; they operate strictly as agents
    const ownedHouses =
      lord === 'Rahu' || lord === 'Ketu'
        ? []
        : kpRow
          ? [...kpRow.ownedHouses].sort((a, b) => a - b)
          : [...(natalP?.lordsHouses ?? [])].sort((a, b) => a - b);

    const isUntenanted = !tenantedPlanets.has(lord);

    // 4-Step Significator Hierarchy:
    // Step 1: House occupied by the Star Lord (strongest delivery)
    const step1StarOccupant = starRow ? [starRow.kpHouse] : [];
    // Step 2: House occupied by the planet itself (especially strong when untenanted)
    const step2SelfOccupant = [kpHouse];
    // Step 3: Houses owned by the Star Lord
    const step3StarOwner = starRow ? [...starRow.ownedHouses].sort((a, b) => a - b) : [];
    // Step 4: Houses owned by the planet itself (weakest unless the house is unoccupied)
    const step4SelfOwner = [...ownedHouses];

    const starLordHouses = Array.from(new Set([...step1StarOccupant, ...step3StarOwner])).sort(
      (a, b) => a - b,
    );
    const subLordHouses = subRow
      ? Array.from(new Set([subRow.kpHouse, ...subRow.ownedHouses])).sort((a, b) => a - b)
      : [];

    // Weighted house map (keeps highest rank / strongest weight for each signified house)
    const houseRankMap = new Map<number, { rank: 1 | 2 | 3 | 4; weight: number; viaEmptyHouse: boolean }>();

    const registerHouse = (house: number, rank: 1 | 2 | 3 | 4, baseWeight: number) => {
      const isEmpty = (occupantsByHouse.get(house)?.length ?? 0) === 0;
      // Tenant-Landlord Rule:
      // - Bare ownership (Step 3/4) of an EMPTY house gains full primary landlord authority (+0.85 boost)
      // - Bare ownership (Step 4) of an OCCUPIED house is attenuated (0.55x) because tenants override the lord
      let effectiveWeight = baseWeight;
      let viaEmptyHouse = false;
      if (rank === 2 && isUntenanted) {
        effectiveWeight = baseWeight + 0.75; // Self-acting untenanted planet behaves near Step-1 strength
      } else if (rank === 3 || rank === 4) {
        if (isEmpty) {
          effectiveWeight = baseWeight + 0.85;
          viaEmptyHouse = true;
        } else if (rank === 4) {
          effectiveWeight = Number((baseWeight * 0.55).toFixed(2));
        }
      }

      const prev = houseRankMap.get(house);
      if (!prev || effectiveWeight > prev.weight) {
        houseRankMap.set(house, {
          rank,
          weight: Number(effectiveWeight.toFixed(2)),
          viaEmptyHouse,
        });
      }
    };

    step1StarOccupant.forEach((h) => registerHouse(h, 1, 4.0));
    step2SelfOccupant.forEach((h) => registerHouse(h, 2, 3.0));
    step3StarOwner.forEach((h) => registerHouse(h, 3, 2.2));
    step4SelfOwner.forEach((h) => registerHouse(h, 4, 1.4));

    // Two-step Rahu / Ketu Agent Resolution:
    // (a) Planets conjoined or Parashari-aspecting the node
    // (b) Sign-lord (dispositor)
    // (c) Star-lord (already captured in Steps 1 & 3)
    let nodeAgentNote: string | null = null;
    let nodeAgentResolution: KpNodeAgentResolution | null = null;

    if ((lord === 'Rahu' || lord === 'Ketu') && natalP) {
      const { conjoined: conjoinedPlanets, aspecting: aspectingPlanets } = resolveKpNodeAgentLinks({
        nodeId: lord,
        nodeLon: natalP.longitude,
        nodeKpHouse: kpHouse,
        candidates: natalChart.planets.map((p) => ({
          id: p.id,
          longitude: p.longitude,
          kpHouse: kpByPlanet.get(p.id)?.kpHouse ?? p.wholeSignHouse,
        })),
      });
      const signLord = SIGNS[natalP.signIndex].lord;

      // (a) Conjoined planets (high agent weight) & aspecting planets (moderate agent weight)
      for (const conjId of conjoinedPlanets) {
        const cRow = kpByPlanet.get(conjId);
        if (cRow) {
          registerHouse(cRow.kpHouse, 1, 3.8);
          cRow.ownedHouses.forEach((h) => registerHouse(h, 3, 2.2));
        }
      }
      for (const aspId of aspectingPlanets) {
        const aRow = kpByPlanet.get(aspId);
        if (aRow) {
          registerHouse(aRow.kpHouse, 2, 2.6);
          aRow.ownedHouses.forEach((h) => registerHouse(h, 4, 1.3));
        }
      }
      // (b) Sign-lord (dispositor)
      const signLordRow = kpByPlanet.get(signLord);
      if (signLordRow) {
        registerHouse(signLordRow.kpHouse, 2, 3.1);
        signLordRow.ownedHouses.forEach((h) => registerHouse(h, 3, 2.1));
      }

      const chainParts: string[] = [];
      if (conjoinedPlanets.length > 0) chainParts.push(`conjunct ${conjoinedPlanets.join(', ')}`);
      if (aspectingPlanets.length > 0) chainParts.push(`aspected by ${aspectingPlanets.join(', ')}`);
      chainParts.push(`sign-lord ${signLord}`);
      chainParts.push(`star-lord ${starLord}`);

      nodeAgentNote = `${lord} acts strictly as a KP agent (not raw cusp owner) via ${chainParts.join(' → ')} (KP Reader III, 2-Step Node Agent Rule).`;
      nodeAgentResolution = {
        node: lord,
        conjoinedPlanets,
        aspectingPlanets,
        signLord,
        starLord,
        summary: nodeAgentNote,
      };
    }

    const weightedHouses = Array.from(houseRankMap.entries())
      .map(([house, meta]) => ({ house, ...meta }))
      .sort((a, b) => a.house - b.house);

    const combinedSignifiedHouses = weightedHouses.map((w) => w.house);
    const warInfo = natalWars.get(lord);
    const isTara = TARA_GRAHAS.includes(lord);

    profiles.set(lord, {
      id: lord,
      kpHouse,
      ownedHouses,
      starLord,
      starLordHouses,
      subLord,
      subLordHouses,
      subSubLord,
      combinedSignifiedHouses,
      fourStepHierarchy: {
        step1StarOccupant,
        step2SelfOccupant,
        step3StarOwner,
        step4SelfOwner,
        isUntenanted,
        weightedHouses,
      },
      nodeAgentNote,
      nodeAgentResolution,
      isNatalRetrograde: isTara ? Boolean(natalP?.isRetrograde) : false,
      isNatalCombust: Boolean(natalP?.isCombust),
      isNatalWarDefeated: Boolean(warInfo?.isDefeated),
      natalWarNote: warInfo?.isDefeated ? warInfo.note : null,
      natalSignIndex: natalP?.signIndex ?? 0,
      parashariDignity: natalP?.dignity ?? 'Neutral',
    });
  }

  return { profiles, occupantsByHouse };
}

/**
 * Sum 4-step KP weights for a target list of houses on a planet's canonical profile.
 */
export function computeWeightedHouseScore(
  profile: CanonicalKpPlanetProfile,
  targetHouses: number[],
): number {
  const targetSet = new Set(targetHouses);
  let total = 0;
  for (const wh of profile.fourStepHierarchy.weightedHouses) {
    if (targetSet.has(wh.house)) {
      total += wh.weight;
    }
  }
  return Number(total.toFixed(2));
}

/**
 * Compute Moon's day-level "Go-Ahead" execution window from Moon's exact transit longitude
 * and speed on `transitDate` by stepping forward in 2-hour increments across the next 96 hours
 * (4 days) to pinpoint when Moon's Star + Sub signify the domain's active cusp/dasha lords.
 */
export function evaluateMoonGoAheadWindow(params: {
  transitDate: string;
  transitTime: string;
  moonLon: number;
  moonSpeedLon: number;
  activeLordIds: PlanetId[];
  groupSignificators: Set<PlanetId>;
  dashaScore: number;
}): KpMoonGoAheadWindow {
  const {
    transitDate,
    transitTime,
    moonLon,
    moonSpeedLon,
    activeLordIds,
    groupSignificators,
    dashaScore,
  } = params;

  const speedPerDay = Number.isFinite(moonSpeedLon) && moonSpeedLon > 8 ? moonSpeedLon : 13.176;
  const nowLords = resolveKpLords(moonLon);
  const todayMoonLords = `Moon in ${nowLords.signName} · ${nowLords.starLord}★ / ${nowLords.subLord} sub / ${nowLords.subSubLord} SSL`;

  const isMatch = (lords: ReturnType<typeof resolveKpLords>): boolean => {
    const starSig = groupSignificators.has(lords.starLord);
    const subSig = groupSignificators.has(lords.subLord);
    const hitsActive =
      activeLordIds.includes(lords.starLord) ||
      activeLordIds.includes(lords.subLord) ||
      activeLordIds.includes(lords.subSubLord);
    // Strict KP Moon trigger: Star AND Sub must align with domain significators (or Star/Sub + active dasha lord)
    return (starSig && subSig) || (starSig && hitsActive && groupSignificators.has(lords.subSubLord));
  };

  if (dashaScore < 25) {
    return {
      status: 'Awaiting Dasha/Cusp Alignment',
      todayMoonLords,
      nextWindowLabel: 'Needs active AD/PD first',
      detail: `Day-level Moon triggers apply once Dasha activation lifts above baseline; ${todayMoonLords}.`,
    };
  }

  if (isMatch(nowLords)) {
    return {
      status: 'Go-Ahead Active Today',
      todayMoonLords,
      nextWindowLabel: `Go-Ahead ${transitDate}`,
      detail: `Moon's current Star (${nowLords.starLord}) and Sub (${nowLords.subLord}) agree with this domain's active significators on ${transitDate} — favorable day for signing, interviews, filings, or outreach.`,
    };
  }

  // Parse base UTC/local proxy timestamp cleanly to project exact 2-hour lunar sub-lord windows
  const baseMs = Date.parse(`${transitDate}T${transitTime.length === 5 ? `${transitTime}:00` : transitTime}Z`);
  const validBase = Number.isFinite(baseMs) ? baseMs : Date.parse(`${transitDate}T12:00:00Z`);

  for (let stepHours = 2; stepHours <= 96; stepHours += 2) {
    const projLon = normalizeDegrees(moonLon + (speedPerDay * stepHours) / 24);
    const projLords = resolveKpLords(projLon);
    if (isMatch(projLords)) {
      const hitDate = new Date(validBase + stepHours * 3_600_000);
      const isoDay = hitDate.toISOString().slice(0, 10);
      const hhmm = hitDate.toISOString().slice(11, 16);
      return {
        status: 'Upcoming Execution Window',
        todayMoonLords,
        nextWindowLabel: `Moon ${isoDay} ~${hhmm}`,
        detail: `Next lunar execution window opens ~${isoDay} (${hhmm}) as Moon moves into ${projLords.starLord}★ / ${projLords.subLord} sub — ideal micro-window for concrete action.`,
      };
    }
  }

  return {
    status: 'Upcoming Execution Window',
    todayMoonLords,
    nextWindowLabel: 'Next lunar star pass (>4d)',
    detail: `Moon is currently in ${nowLords.starLord}★ / ${nowLords.subLord} sub on ${transitDate}; wait for Moon to enter your domain significators' star–sub over the coming week.`,
  };
}

/**
 * Evaluate Cuspal Interlinks (Ascendant CSL, Moon Sub-Lord, and Domain CSL)
 * to detect self-sabotage or contradicting loop signatures (e.g. 6/12 links against 7th CSL).
 */
export function evaluateCuspalInterlinks(params: {
  domainId: string;
  primaryCusp: number;
  formulaHouses: number[];
  negationHouses: number[];
  ascCsl: PlanetId;
  moonSubLord: PlanetId;
  domainCsl: PlanetId;
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>;
}): {
  status: 'Aligned' | 'Mixed Loop' | 'Self-Sabotage Loop';
  note: string;
  penalty: number;
} {
  const {
    primaryCusp,
    formulaHouses,
    negationHouses,
    ascCsl,
    moonSubLord,
    domainCsl,
    profiles,
  } = params;

  const ascProfile = profiles.get(ascCsl);
  const moonProfile = profiles.get(moonSubLord);
  const domProfile = profiles.get(domainCsl);

  const ascNeg = negationHouses.filter((h) => ascProfile?.combinedSignifiedHouses.includes(h));
  const ascPos = formulaHouses.filter((h) => ascProfile?.combinedSignifiedHouses.includes(h));
  const moonNeg = negationHouses.filter((h) => moonProfile?.combinedSignifiedHouses.includes(h));
  const moonPos = formulaHouses.filter((h) => moonProfile?.combinedSignifiedHouses.includes(h));
  const domSelfNeg = [6, 8, 12].filter(
    (h) => !formulaHouses.includes(h) && domProfile?.combinedSignifiedHouses.includes(h),
  );

  const ascSabotage = ascNeg.length >= 2 && ascPos.length === 0;
  const moonSabotage = moonNeg.length >= 2 && moonPos.length === 0;
  const doubleFriction = ascNeg.length >= 1 && moonNeg.length >= 1 && domSelfNeg.length >= 1;

  if (ascSabotage || (moonSabotage && ascNeg.length > 0) || doubleFriction) {
    const reasons: string[] = [];
    if (ascNeg.length > 0) reasons.push(`Ascendant CSL ${ascCsl} links counter-H${ascNeg.join(',')}`);
    if (moonNeg.length > 0) reasons.push(`Moon Sub-Lord ${moonSubLord} links counter-H${moonNeg.join(',')}`);
    if (domSelfNeg.length > 0) reasons.push(`Cusp ${primaryCusp} CSL ${domainCsl} loops into H${domSelfNeg.join(',')}`);
    return {
      status: 'Self-Sabotage Loop',
      note: `Cuspal interlink tension: ${reasons.join('; ')} — inner hesitation or conflicting priorities can undercut closure unless consciously structured.`,
      penalty: 18,
    };
  }

  if (ascNeg.length > 0 || moonNeg.length > 0) {
    const parts: string[] = [];
    if (ascNeg.length > 0) parts.push(`Asc CSL ${ascCsl} (H${ascNeg.join(',')})`);
    if (moonNeg.length > 0) parts.push(`Moon Sub ${moonSubLord} (H${moonNeg.join(',')})`);
    return {
      status: 'Mixed Loop',
      note: `Partial cuspal cross-pull via ${parts.join(' & ')} alongside supportive links — align personal pacing before committing.`,
      penalty: 8,
    };
  }

  return {
    status: 'Aligned',
    note: `Ascendant CSL (${ascCsl}), Moon Sub-Lord (${moonSubLord}), and Cusp ${primaryCusp} CSL (${domainCsl}) reinforce each other cleanly without self-sabotage loops.`,
    penalty: 0,
  };
}

export interface FastNatalPlanetSnapshot {
  id: PlanetId;
  longitude: number;
  signIndex: number;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
  isRetrograde: boolean;
  isCombust: boolean;
  isWarDefeated: boolean;
  warNote: string | null;
}

export interface FastKpCandidateContext {
  profiles: Map<PlanetId, CanonicalKpPlanetProfile>;
  occupantsByHouse: Map<number, PlanetId[]>;
  cuspLords: Array<{
    house: number;
    signIndex: number;
    signLord: PlanetId;
    starLord: PlanetId;
    subLord: PlanetId;
    subSubLord: PlanetId;
  }>;
  ascCsl: PlanetId;
  ascSsl: PlanetId;
  ascStarLord: PlanetId;
  moonSubLord: PlanetId;
}

/**
 * Prepare reusable natal planet KP snapshot ONCE before a BTR scan loop.
 * Sidereal planetary longitudes & star/sub/SSL barely move over ±40 min, while
 * Placidus cusps & house occupancies shift rapidly at each candidate minute.
 */
export function buildFastNatalKpSnapshot(
  planets: Array<{
    id: PlanetId;
    longitude: number;
    signIndex: number;
    isRetrograde?: boolean;
    isCombust?: boolean;
  }>,
): FastNatalPlanetSnapshot[] {
  const wars = detectPlanetaryWars(
    planets.map((p) => ({ id: p.id, longitude: p.longitude })),
  );

  return planets.map((p) => {
    const lords = resolveKpLords(p.longitude);
    const war = wars.get(p.id);
    const isTara = TARA_GRAHAS.includes(p.id);
    return {
      id: p.id,
      longitude: p.longitude,
      signIndex: p.signIndex,
      starLord: lords.starLord,
      subLord: lords.subLord,
      subSubLord: lords.subSubLord,
      isRetrograde: isTara ? Boolean(p.isRetrograde) : false,
      isCombust: Boolean(p.isCombust),
      isWarDefeated: Boolean(war?.isDefeated),
      warNote: war?.isDefeated ? war.note : null,
    };
  });
}

/**
 * Lightweight, zero-overhead Placidus KP profile builder for a single candidate
 * birth-time offset in BTR. Applies the exact same 4-Step Significator Hierarchy,
 * Untenanted self-acting boost, Tenant-Landlord Empty-House vs Occupied-House
 * weighting, and 2-Step Rahu/Ketu Agent Resolution as `buildCanonicalKpPlanetMap`.
 */
export function buildFastKpCandidateContext(
  placidusCusps: number[],
  natalSnapshot: FastNatalPlanetSnapshot[],
): FastKpCandidateContext {
  const cuspLords = placidusCusps.slice(0, 12).map((lon, idx) => {
    const res = resolveKpLords(lon);
    return {
      house: idx + 1,
      signIndex: res.signIndex,
      signLord: res.signLord,
      starLord: res.starLord,
      subLord: res.subLord,
      subSubLord: res.subSubLord,
    };
  });

  // Placidus cusp ownership map per planet (Rahu/Ketu never raw cusp owners)
  const ownedByPlanet = new Map<PlanetId, number[]>();
  for (const pid of ALL_KP_PLANETS) ownedByPlanet.set(pid, []);
  for (const c of cuspLords) {
    if (c.signLord !== 'Rahu' && c.signLord !== 'Ketu') {
      ownedByPlanet.get(c.signLord)?.push(c.house);
    }
  }

  // Placidus house occupancy map per house (Tenant-Landlord Check)
  const occupantsByHouse = new Map<number, PlanetId[]>();
  for (let h = 1; h <= 12; h++) occupantsByHouse.set(h, []);
  const houseByPlanet = new Map<PlanetId, number>();

  for (const snap of natalSnapshot) {
    const h = findPlacidusHouse(snap.longitude, placidusCusps);
    houseByPlanet.set(snap.id, h);
    occupantsByHouse.get(h)?.push(snap.id);
  }

  // Tenanted planets (planets with at least one other planet occupying their star)
  const tenantedPlanets = new Set<PlanetId>();
  for (const snap of natalSnapshot) {
    if (snap.starLord !== snap.id) {
      tenantedPlanets.add(snap.starLord);
    }
  }

  const snapById = new Map(natalSnapshot.map((s) => [s.id, s]));
  const profiles = new Map<PlanetId, CanonicalKpPlanetProfile>();

  for (const lord of ALL_KP_PLANETS) {
    const snap = snapById.get(lord);
    const kpHouse = houseByPlanet.get(lord) ?? 1;
    const ownedHouses =
      lord === 'Rahu' || lord === 'Ketu'
        ? []
        : [...(ownedByPlanet.get(lord) ?? [])].sort((a, b) => a - b);

    const starLord = snap?.starLord ?? lord;
    const subLord = snap?.subLord ?? lord;
    const subSubLord = snap?.subSubLord ?? subLord;
    const isUntenanted = !tenantedPlanets.has(lord);

    const starHouse = houseByPlanet.get(starLord);
    const starOwned =
      starLord === 'Rahu' || starLord === 'Ketu'
        ? []
        : [...(ownedByPlanet.get(starLord) ?? [])].sort((a, b) => a - b);

    const step1StarOccupant = starHouse !== undefined ? [starHouse] : [];
    const step2SelfOccupant = [kpHouse];
    const step3StarOwner = starOwned;
    const step4SelfOwner = [...ownedHouses];

    const starLordHouses = Array.from(new Set([...step1StarOccupant, ...step3StarOwner])).sort(
      (a, b) => a - b,
    );
    const subHouse = houseByPlanet.get(subLord);
    const subOwned =
      subLord === 'Rahu' || subLord === 'Ketu' ? [] : ownedByPlanet.get(subLord) ?? [];
    const subLordHouses = Array.from(
      new Set([...(subHouse !== undefined ? [subHouse] : []), ...subOwned]),
    ).sort((a, b) => a - b);

    const houseRankMap = new Map<
      number,
      { rank: 1 | 2 | 3 | 4; weight: number; viaEmptyHouse: boolean }
    >();

    const registerHouse = (house: number, rank: 1 | 2 | 3 | 4, baseWeight: number) => {
      const isEmpty = (occupantsByHouse.get(house)?.length ?? 0) === 0;
      let effectiveWeight = baseWeight;
      let viaEmptyHouse = false;
      if (rank === 2 && isUntenanted) {
        effectiveWeight = baseWeight + 0.75;
      } else if (rank === 3 || rank === 4) {
        if (isEmpty) {
          effectiveWeight = baseWeight + 0.85;
          viaEmptyHouse = true;
        } else if (rank === 4) {
          effectiveWeight = Number((baseWeight * 0.55).toFixed(2));
        }
      }

      const prev = houseRankMap.get(house);
      if (!prev || effectiveWeight > prev.weight) {
        houseRankMap.set(house, {
          rank,
          weight: Number(effectiveWeight.toFixed(2)),
          viaEmptyHouse,
        });
      }
    };

    step1StarOccupant.forEach((h) => registerHouse(h, 1, 4.0));
    step2SelfOccupant.forEach((h) => registerHouse(h, 2, 3.0));
    step3StarOwner.forEach((h) => registerHouse(h, 3, 2.2));
    step4SelfOwner.forEach((h) => registerHouse(h, 4, 1.4));

    let nodeAgentNote: string | null = null;
    let nodeAgentResolution: KpNodeAgentResolution | null = null;
    if ((lord === 'Rahu' || lord === 'Ketu') && snap) {
      const { conjoined: conjoinedPlanets, aspecting: aspectingPlanets } = resolveKpNodeAgentLinks({
        nodeId: lord,
        nodeLon: snap.longitude,
        nodeKpHouse: kpHouse,
        candidates: natalSnapshot.map((p) => ({
          id: p.id,
          longitude: p.longitude,
          kpHouse: houseByPlanet.get(p.id) ?? 1,
        })),
      });
      const signLord = SIGNS[snap.signIndex].lord;

      for (const conjId of conjoinedPlanets) {
        const ch = houseByPlanet.get(conjId);
        if (ch !== undefined) registerHouse(ch, 1, 3.8);
        (ownedByPlanet.get(conjId) ?? []).forEach((h) => registerHouse(h, 3, 2.2));
      }
      for (const aspId of aspectingPlanets) {
        const ah = houseByPlanet.get(aspId);
        if (ah !== undefined) registerHouse(ah, 2, 2.6);
        (ownedByPlanet.get(aspId) ?? []).forEach((h) => registerHouse(h, 4, 1.3));
      }
      const slH = houseByPlanet.get(signLord);
      if (slH !== undefined) registerHouse(slH, 2, 3.1);
      (ownedByPlanet.get(signLord) ?? []).forEach((h) => registerHouse(h, 3, 2.1));

      nodeAgentNote = `${lord} agent via ${[
        conjoinedPlanets.length > 0 ? `conj ${conjoinedPlanets.join(',')}` : null,
        aspectingPlanets.length > 0 ? `asp ${aspectingPlanets.join(',')}` : null,
        `sign ${signLord}`,
        `star ${starLord}`,
      ]
        .filter(Boolean)
        .join(' → ')}`;
      nodeAgentResolution = {
        node: lord,
        conjoinedPlanets,
        aspectingPlanets,
        signLord,
        starLord,
        summary: nodeAgentNote,
      };
    }

    const weightedHouses = Array.from(houseRankMap.entries())
      .map(([house, meta]) => ({ house, ...meta }))
      .sort((a, b) => a.house - b.house);

    profiles.set(lord, {
      id: lord,
      kpHouse,
      ownedHouses,
      starLord,
      starLordHouses,
      subLord,
      subLordHouses,
      subSubLord,
      combinedSignifiedHouses: weightedHouses.map((w) => w.house),
      fourStepHierarchy: {
        step1StarOccupant,
        step2SelfOccupant,
        step3StarOwner,
        step4SelfOwner,
        isUntenanted,
        weightedHouses,
      },
      nodeAgentNote,
      nodeAgentResolution,
      isNatalRetrograde: snap?.isRetrograde ?? false,
      isNatalCombust: snap?.isCombust ?? false,
      isNatalWarDefeated: snap?.isWarDefeated ?? false,
      natalWarNote: snap?.warNote ?? null,
      natalSignIndex: snap?.signIndex ?? 0,
      parashariDignity: 'Neutral',
    });
  }

  const ascCusp = cuspLords[0];
  const moonSnap = snapById.get('Moon');

  return {
    profiles,
    occupantsByHouse,
    cuspLords,
    ascCsl: ascCusp?.subLord ?? 'Sun',
    ascSsl: ascCusp?.subSubLord ?? ascCusp?.subLord ?? 'Sun',
    ascStarLord: ascCusp?.starLord ?? 'Sun',
    moonSubLord: moonSnap?.subLord ?? 'Moon',
  };
}
