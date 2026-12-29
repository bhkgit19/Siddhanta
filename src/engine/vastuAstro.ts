import type {
  CalculationResult,
  PlanetId,
  VastuMarkerEvaluation,
  VastuZone16,
  VastuZone8,
} from '../shared/types.ts';

// ============================================================================
// VASTU BATCH 3 + ASTRO-VASTU BATCH 1
//
// Connects the active natal chart (Navagraha dignity, functional lordship,
// nodal dispositors, Shadbala, Ashtakavarga SAV directional triads, 12-Rashi
// Kaal Purusha × 16-Zone map, active Vimshottari Dasha lord, and sidereal
// Sun / Kharmas / Dhanurmas Vastu Purusha solar cycle) directly to the
// calibrated floor plan.
//
// Strictly non-fatalistic, non-structural-first, zero commercial gimmicks.
// ============================================================================

export const PLANET_VASTU_ZONE: Record<
  PlanetId,
  { zone: VastuZone8; label: string; habit: string }
> = {
  Sun: { zone: 'E', label: 'East (Purva)', habit: 'Keep East windows open for morning sunlight and maintain a tidy entry/foyer.' },
  Moon: { zone: 'NW', label: 'Northwest (Vayavya)', habit: 'Keep NW airy, clean, and calm with breathable linens and uncluttered storage.' },
  Mars: { zone: 'S', label: 'South (Dakshina)', habit: 'Keep South orderly, well-ventilated, and avoid flammable clutter near heaters/kitchen edges.' },
  Mercury: { zone: 'N', label: 'North (Uttara)', habit: 'Keep North work/study zones organized, brightly lit, and free of paper piles.' },
  Jupiter: { zone: 'NE', label: 'Northeast (Ishanya)', habit: 'Keep NE quiet, spotless, well-lit, and clear of heavy junk or stale dampness.' },
  Venus: { zone: 'SE', label: 'Southeast (Agneya)', habit: 'Maintain spotless kitchen ventilation, clean counters, and warm balanced lighting.' },
  Saturn: { zone: 'W', label: 'West (Paschima)', habit: 'Keep West structured, dry, and neatly maintained with reliable storage organization.' },
  Rahu: { zone: 'SW', label: 'Southwest (Nairutya)', habit: 'Keep SW grounded, clutter-free, and well-ventilated with earthy calming colors.' },
  Ketu: { zone: 'NE', label: 'Northeast / NNE (Spiritual Edge)', habit: 'Reserve a quiet, minimalist alcove for calm reflection without heavy storage overhead.' },
};

const SIGN_NAMES = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

// Classical sign lords (index 0=Aries..11=Pisces)
const SIGN_LORD: PlanetId[] = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

// 12-Rashi -> Vastu 8/16-zone Kaal Purusha correspondence
export const RASHI_VASTU_MAP: Array<{
  signIndex: number;
  signName: string;
  element: string;
  primaryZone8: VastuZone8;
  zone16Pair: Exclude<VastuZone16, 'CENTER'>[];
  attribute: string;
}> = [
  { signIndex: 0, signName: 'Aries', element: 'Fire', primaryZone8: 'E', zone16Pair: ['E', 'ESE'], attribute: 'Initiative & vitality' },
  { signIndex: 1, signName: 'Taurus', element: 'Earth', primaryZone8: 'SE', zone16Pair: ['SE', 'SSE'], attribute: 'Comfort, food & resources' },
  { signIndex: 2, signName: 'Gemini', element: 'Air', primaryZone8: 'S', zone16Pair: ['SSE', 'S'], attribute: 'Communication & skills' },
  { signIndex: 3, signName: 'Cancer', element: 'Water', primaryZone8: 'NW', zone16Pair: ['NNW', 'NW'], attribute: 'Home, nurturing & rest' },
  { signIndex: 4, signName: 'Leo', element: 'Fire', primaryZone8: 'E', zone16Pair: ['E', 'ENE'], attribute: 'Authority & radiance' },
  { signIndex: 5, signName: 'Virgo', element: 'Earth', primaryZone8: 'N', zone16Pair: ['N', 'NNW'], attribute: 'Order, work & wellness' },
  { signIndex: 6, signName: 'Libra', element: 'Air', primaryZone8: 'SW', zone16Pair: ['WSW', 'SW'], attribute: 'Partnerships & balance' },
  { signIndex: 7, signName: 'Scorpio', element: 'Water', primaryZone8: 'S', zone16Pair: ['S', 'SSW'], attribute: 'Depth, release & transformation' },
  { signIndex: 8, signName: 'Sagittarius', element: 'Fire', primaryZone8: 'NE', zone16Pair: ['NE', 'ENE'], attribute: 'Wisdom, guidance & expansion' },
  { signIndex: 9, signName: 'Capricorn', element: 'Earth', primaryZone8: 'S', zone16Pair: ['SSW', 'SW'], attribute: 'Discipline & long-term career' },
  { signIndex: 10, signName: 'Aquarius', element: 'Air', primaryZone8: 'W', zone16Pair: ['W', 'WNW'], attribute: 'Networks, gains & systems' },
  { signIndex: 11, signName: 'Pisces', element: 'Water', primaryZone8: 'NE', zone16Pair: ['NE', 'NNE'], attribute: 'Clarity, healing & contemplation' },
];

export type FunctionalRoleLabel =
  | 'Yogakaraka'
  | 'Trikona Lord (1/5/9)'
  | 'Kendra Lord (4/7/10)'
  | 'Dusthana (6/8/12)'
  | 'Neutral / 2·3·11'
  | 'Node (Agent)';

export interface NavagrahaVastuRow {
  planet: PlanetId;
  zone: VastuZone8;
  zoneLabel: string;
  signName: string;
  house: number;
  dignity: string;
  functionalRole: FunctionalRoleLabel;
  isBadhaka: boolean;
  dispositorNote: string | null;
  isRetrograde: boolean;
  isCombust: boolean;
  shadbalaRatio: number | null;
  chartTone: 'Strong' | 'Balanced' | 'Needs Support';
  floorPlanMarkers: Array<{ id: string; label: string; verdict: VastuMarkerEvaluation['verdict'] }>;
  guidance: string;
}

export interface RashiZone16Row {
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  element: string;
  primaryZone8: VastuZone8;
  zone16Pair: Exclude<VastuZone16, 'CENTER'>[];
  attribute: string;
  natalPlanets: string[];
  floorPlanMarkers: Array<{ label: string; zone16: VastuZone16; verdict: VastuMarkerEvaluation['verdict'] }>;
  status: 'Active Focus' | 'Balanced' | 'Attention Needed' | 'Quiet';
}

export interface SavDirectionRow {
  direction: 'East' | 'South' | 'West' | 'North';
  element: string;
  signs: string;
  primaryZones: VastuZone8[];
  adjacentCorners: VastuZone8[];
  savTotal: number;
  avgPerSign: number;
  tier: 'Strongest' | 'Supportive' | 'Moderate' | 'Needs Care';
  markersInDirection: string[];
  adjacentCornerMarkers: string[];
  note: string;
}

export interface ActiveDashaVastuHighlight {
  mdLord: PlanetId;
  adLord: PlanetId;
  startDateIso: string;
  endDateIso: string;
  highlightedZone: VastuZone8;
  zoneLabel: string;
  adZone: VastuZone8;
  floorPlanMatches: string[];
  tip: string;
}

export interface VastuPurushaCycleInfo {
  referenceDateIso: string;
  sunSignName: string;
  isKharmas: boolean;
  isEstimatedSunSign: boolean;
  state:
    | 'Awake (Jagrita — Traditional Auspicious Window)'
    | 'Kharmas / Dhanurmas (Pause Major Ceremonies)'
    | 'Resting (Supta — Chaturmasya Tradition)'
    | 'Transitional / Mindful Window';
  note: string;
}

export interface AstroVastuReport {
  navagrahaRows: NavagrahaVastuRow[];
  rashiZone16Rows: RashiZone16Row[];
  savDirections: SavDirectionRow[];
  activeDasha: ActiveDashaVastuHighlight | null;
  vastuPurushaCycle: VastuPurushaCycleInfo;
}

function classifyDignityTone(
  dignity: string,
  shadbalaRatio: number | null,
  isCombust: boolean,
): NavagrahaVastuRow['chartTone'] {
  const low = dignity.toLowerCase();
  if (low.includes('debilitat') || isCombust || (shadbalaRatio !== null && shadbalaRatio < 0.85)) {
    return 'Needs Support';
  }
  if (
    low.includes('exalt') ||
    low.includes('moolatrikona') ||
    low.includes('own') ||
    (shadbalaRatio !== null && shadbalaRatio >= 1.15)
  ) {
    return 'Strong';
  }
  return 'Balanced';
}

function computeFunctionalRole(
  planet: PlanetId,
  lagnaSignIndex: number,
): { role: FunctionalRoleLabel; isBadhaka: boolean } {
  if (planet === 'Rahu' || planet === 'Ketu') {
    return { role: 'Node (Agent)', isBadhaka: false };
  }

  const ownedHouses: number[] = [];
  for (let h = 1; h <= 12; h += 1) {
    const signIdx = (lagnaSignIndex + h - 1) % 12;
    if (SIGN_LORD[signIdx] === planet) ownedHouses.push(h);
  }

  // Badhaka house: Movable (0,3,6,9) -> 11th; Fixed (1,4,7,10) -> 9th; Dual (2,5,8,11) -> 7th
  const badhakaHouse =
    lagnaSignIndex % 3 === 0 ? 11 : lagnaSignIndex % 3 === 1 ? 9 : 7;
  const isBadhaka = ownedHouses.includes(badhakaHouse);

  const ownsKendra = ownedHouses.some((h) => h === 4 || h === 7 || h === 10);
  const ownsTrikona = ownedHouses.some((h) => h === 5 || h === 9);
  const ownsLagna = ownedHouses.includes(1);
  const ownsDusthana = ownedHouses.some((h) => h === 6 || h === 8 || h === 12);

  if (ownsKendra && ownsTrikona) return { role: 'Yogakaraka', isBadhaka };
  if (ownsLagna || ownsTrikona) return { role: 'Trikona Lord (1/5/9)', isBadhaka };
  if (ownsKendra && !ownsDusthana) return { role: 'Kendra Lord (4/7/10)', isBadhaka };
  if (ownsDusthana) return { role: 'Dusthana (6/8/12)', isBadhaka };
  return { role: 'Neutral / 2·3·11', isBadhaka };
}

/**
 * Estimates the sidereal Sun sign index (0=Aries..11=Pisces) from an ISO date
 * when live ephemeris transit Sun is not yet loaded.
 * Sidereal Sun enters Aries (Mesha Sankranti) ~April 14, Sagittarius (Dhanu) ~Dec 16,
 * and Pisces (Meena) ~March 15.
 */
export function estimateSiderealSunSignIndex(dateIso: string): number {
  const parts = dateIso.split('-').map(Number);
  const month = parts[1] || 1;
  const day = parts[2] || 1;
  const md = month * 100 + day;

  if (md >= 414 && md < 515) return 0; // Aries
  if (md >= 515 && md < 615) return 1; // Taurus
  if (md >= 615 && md < 717) return 2; // Gemini
  if (md >= 717 && md < 817) return 3; // Cancer
  if (md >= 817 && md < 917) return 4; // Leo
  if (md >= 917 && md < 1018) return 5; // Virgo
  if (md >= 1018 && md < 1117) return 6; // Libra
  if (md >= 1117 && md < 1216) return 7; // Scorpio
  if (md >= 1216 || md < 115) return 8; // Sagittarius (Dhanurmas!)
  if (md >= 115 && md < 213) return 9; // Capricorn (Makara Sankranti -> Uttarayana)
  if (md >= 213 && md < 315) return 10; // Aquarius
  return 11; // Pisces (Meena Kharmas!)
}

function computeVastuPurushaCycle(
  dateIso: string,
  transitSunSignIndex?: number | null,
): VastuPurushaCycleInfo {
  const isEstimated = typeof transitSunSignIndex !== 'number' || transitSunSignIndex < 0 || transitSunSignIndex > 11;
  const signIdx = isEstimated ? estimateSiderealSunSignIndex(dateIso) : transitSunSignIndex!;
  const sunSignName = SIGN_NAMES[signIdx];

  // Classical solar Kharmas / Malamas: Sun in Sagittarius (8 = Dhanurmas) or Pisces (11 = Meena Kharmas)
  if (signIdx === 8 || signIdx === 11) {
    const label = signIdx === 8 ? 'Dhanurmas (Sun in Sagittarius)' : 'Meena Kharmas (Sun in Pisces)';
    return {
      referenceDateIso: dateIso,
      sunSignName,
      isKharmas: true,
      isEstimatedSunSign: isEstimated,
      state: 'Kharmas / Dhanurmas (Pause Major Ceremonies)',
      note: `${label}: Traditional Muhurta texts pause major Griha Pravesh, Bhoomi Pujan, and Vastu Shanti ceremonies while the Sun transits Jupiter's dual signs. Everyday cleaning, decluttering, and safety maintenance remain completely fine.`,
    };
  }

  // Classical Chaturmasya rest (approx Sun in Cancer=3, Leo=4, Virgo=5, Libra=6)
  if (signIdx >= 3 && signIdx <= 6) {
    return {
      referenceDateIso: dateIso,
      sunSignName,
      isKharmas: false,
      isEstimatedSunSign: isEstimated,
      state: 'Resting (Supta — Chaturmasya Tradition)',
      note: `Sun in sidereal ${sunSignName}: Traditional lunar calendars generally pause major Griha Pravesh ceremonies during Chaturmasya. Non-structural home organization and safety upkeep can happen anytime.`,
    };
  }

  // Bright Uttarayana / post-autumn windows (Capricorn=9, Aquarius=10, Aries=0, Taurus=1, Scorpio=7)
  if (signIdx === 9 || signIdx === 10 || signIdx === 0 || signIdx === 1 || signIdx === 7) {
    return {
      referenceDateIso: dateIso,
      sunSignName,
      isKharmas: false,
      isEstimatedSunSign: isEstimated,
      state: 'Awake (Jagrita — Traditional Auspicious Window)',
      note: `Sun in sidereal ${sunSignName}: Broadly supportive classical season for Griha Pravesh, Bhoomi Pujan, and Vastu Shanti. Always verify exact Tithi, Nakshatra, and Tara Bala in Tools → Muhurta.`,
    };
  }

  return {
    referenceDateIso: dateIso,
    sunSignName,
    isKharmas: false,
    isEstimatedSunSign: isEstimated,
    state: 'Transitional / Mindful Window',
    note: `Sun in sidereal ${sunSignName}: Check exact Panchanga dates (clean Tithi, benefic Vara, strong Lagna) in Tools → Muhurta before scheduling formal Vastu ceremonies.`,
  };
}

export function buildAstroVastuReport(params: {
  calcResult: CalculationResult;
  markerEvaluations: VastuMarkerEvaluation[];
  referenceDateIso: string;
  transitSunSignIndex?: number | null;
}): AstroVastuReport {
  const { calcResult, markerEvaluations, referenceDateIso, transitSunSignIndex } = params;
  const lagnaSignIndex = calcResult.ascendant?.signIndex ?? 0;

  const shadbalaByPlanet = new Map<string, number>();
  for (const row of calcResult.phase2.shadbala ?? []) {
    shadbalaByPlanet.set(row.planet, row.ratio);
  }

  // 1. Navagraha Directional Matrix (with Functional Lordship + Nodal Dispositor Zone!)
  const navagrahaRows: NavagrahaVastuRow[] = calcResult.planets.map((p) => {
    const map = PLANET_VASTU_ZONE[p.id];
    const ratio = shadbalaByPlanet.get(p.id) ?? null;
    const tone = classifyDignityTone(p.dignity, ratio, p.isCombust);
    const { role: functionalRole, isBadhaka } = computeFunctionalRole(p.id, lagnaSignIndex);

    let dispositorNote: string | null = null;
    if (p.id === 'Rahu' || p.id === 'Ketu') {
      const disp = SIGN_LORD[p.signIndex % 12];
      const dispZone = PLANET_VASTU_ZONE[disp];
      dispositorNote = `Acts via sign lord ${disp} → ${dispZone.label}`;
    }

    const hits = markerEvaluations.filter((m) => m.zone8 === map.zone);
    const hasImbalance = hits.some(
      (h) => h.directionalVerdict === 'Imbalanced' || h.verdict === 'Safety Override Active',
    );

    const roleHint =
      functionalRole === 'Yogakaraka'
        ? `Yogakaraka for ${calcResult.ascendant?.signName ?? 'chart'} — keep ${map.label} prioritized. `
        : isBadhaka
          ? `Badhaka lord — keep ${map.label} calm and uncluttered. `
          : '';

    const guidance = hasImbalance
      ? `${roleHint}${p.id} rules ${map.label}, where your plan shows attention needed (${hits
          .filter((h) => h.directionalVerdict === 'Imbalanced' || h.verdict === 'Safety Override Active')
          .map((h) => h.label)
          .join(', ')}). ${map.habit}`
      : tone === 'Needs Support'
        ? `${roleHint}${p.id} benefits from gentle support (${p.dignity}${p.isCombust ? ', combust' : ''}). ${map.habit}`
        : `${roleHint}${map.habit}`;

    return {
      planet: p.id,
      zone: map.zone,
      zoneLabel: map.label,
      signName: p.signName,
      house: p.wholeSignHouse,
      dignity: p.dignity,
      functionalRole,
      isBadhaka,
      dispositorNote,
      isRetrograde: p.isRetrograde,
      isCombust: p.isCombust,
      shadbalaRatio: ratio,
      chartTone: tone,
      floorPlanMarkers: hits.map((h) => ({ id: h.id, label: h.label, verdict: h.verdict })),
      guidance,
    };
  });

  // 2. 12-Rashi × 16-Zone (Kaal Purusha) Map
  const rashiZone16Rows: RashiZone16Row[] = RASHI_VASTU_MAP.map((r) => {
    const houseFromLagna = ((r.signIndex - lagnaSignIndex + 12) % 12) + 1;
    const natalPlanets = calcResult.planets
      .filter((p) => p.signIndex === r.signIndex)
      .map((p) => `${p.id}${p.isRetrograde ? '(R)' : ''}`);
    const floorPlanMarkers = markerEvaluations
      .filter((m) => r.zone16Pair.includes(m.zone16 as Exclude<VastuZone16, 'CENTER'>))
      .map((m) => ({ label: m.label, zone16: m.zone16, verdict: m.verdict }));
    const hasAttention = floorPlanMarkers.some(
      (m) => m.verdict === 'Imbalanced' || m.verdict === 'Safety Override Active',
    );
    const status: RashiZone16Row['status'] = hasAttention
      ? 'Attention Needed'
      : natalPlanets.length > 0 && floorPlanMarkers.length > 0
        ? 'Active Focus'
        : floorPlanMarkers.length > 0
          ? 'Balanced'
          : 'Quiet';

    return {
      signIndex: r.signIndex,
      signName: r.signName,
      houseFromLagna,
      element: r.element,
      primaryZone8: r.primaryZone8,
      zone16Pair: r.zone16Pair,
      attribute: r.attribute,
      natalPlanets,
      floorPlanMarkers,
      status,
    };
  });

  // 3. Ashtakavarga SAV Directional Triad Tie-In (FIXED: zero double-counting of intercardinal markers!)
  const savSigns = calcResult.phase2.ashtakavarga.sarva.signs;
  const rawDirs: Array<{
    direction: SavDirectionRow['direction'];
    element: string;
    signs: string;
    primaryZones: VastuZone8[];
    adjacentCorners: VastuZone8[];
    indices: number[];
  }> = [
    { direction: 'East', element: 'Fire (Agni)', signs: 'Aries · Leo · Sagittarius', primaryZones: ['E'], adjacentCorners: ['NE', 'SE'], indices: [0, 4, 8] },
    { direction: 'South', element: 'Earth (Prithvi)', signs: 'Taurus · Virgo · Capricorn', primaryZones: ['S'], adjacentCorners: ['SE', 'SW'], indices: [1, 5, 9] },
    { direction: 'West', element: 'Air (Vayu)', signs: 'Gemini · Libra · Aquarius', primaryZones: ['W'], adjacentCorners: ['NW', 'SW'], indices: [2, 6, 10] },
    { direction: 'North', element: 'Water (Jala)', signs: 'Cancer · Scorpio · Pisces', primaryZones: ['N'], adjacentCorners: ['NE', 'NW'], indices: [3, 7, 11] },
  ];

  const computed = rawDirs.map((d) => {
    const savTotal = d.indices.reduce((sum, idx) => sum + (savSigns[idx] ?? 0), 0);
    return { ...d, savTotal, avgPerSign: Number((savTotal / 3).toFixed(1)) };
  });
  const sortedTotals = [...computed].sort((a, b) => b.savTotal - a.savTotal);
  const maxTotal = sortedTotals[0]?.savTotal ?? 84;
  const minTotal = sortedTotals[sortedTotals.length - 1]?.savTotal ?? 84;

  const savDirections: SavDirectionRow[] = computed.map((d) => {
    // Primary markers strictly inside N/E/S/W — zero double-counting across triads!
    const markersInDirection = markerEvaluations
      .filter((m) => d.primaryZones.includes(m.zone8))
      .map((m) => `${m.label} (${m.zone8})`);
    const adjacentCornerMarkers = markerEvaluations
      .filter((m) => d.adjacentCorners.includes(m.zone8))
      .map((m) => `${m.label} (${m.zone8})`);

    const tier: SavDirectionRow['tier'] =
      d.savTotal === maxTotal && maxTotal > minTotal
        ? 'Strongest'
        : d.savTotal === minTotal && minTotal < 84
          ? 'Needs Care'
          : d.savTotal >= 86
            ? 'Supportive'
            : 'Moderate';

    const note =
      tier === 'Strongest'
        ? `Highest natal SAV triad (${d.savTotal} bindus) — naturally supportive direction for your work desk, meetings, or key daily activities.`
        : tier === 'Needs Care'
          ? `Softest natal SAV triad (${d.savTotal} bindus) — keep zones facing ${d.direction} extra tidy, bright, and free of clutter.`
          : `Balanced natal SAV support (${d.savTotal} bindus across ${d.signs}).`;

    return {
      direction: d.direction,
      element: d.element,
      signs: d.signs,
      primaryZones: d.primaryZones,
      adjacentCorners: d.adjacentCorners,
      savTotal: d.savTotal,
      avgPerSign: d.avgPerSign,
      tier,
      markersInDirection,
      adjacentCornerMarkers,
      note,
    };
  });

  // 4. Active Vimshottari Dasha-Lord Zone Highlight
  const mds = calcResult.vimshottari.mahadashas;
  const activeMd =
    mds.find((m) => m.startDateIso <= referenceDateIso && referenceDateIso <= m.endDateIso) ??
    mds[0];
  let activeDasha: ActiveDashaVastuHighlight | null = null;
  if (activeMd) {
    const ads = activeMd.children ?? [];
    const activeAd =
      ads.find((a) => a.startDateIso <= referenceDateIso && referenceDateIso <= a.endDateIso) ??
      ads[0];
    const mdLord = activeMd.lord as PlanetId;
    const adLord = (activeAd?.lord ?? activeMd.lord) as PlanetId;
    const mdMap = PLANET_VASTU_ZONE[mdLord] ?? PLANET_VASTU_ZONE.Jupiter;
    const adMap = PLANET_VASTU_ZONE[adLord] ?? mdMap;
    const matches = markerEvaluations
      .filter((m) => m.zone8 === mdMap.zone)
      .map((m) => `${m.label} (${m.zone16})`);
    activeDasha = {
      mdLord,
      adLord,
      startDateIso: activeAd?.startDateIso ?? activeMd.startDateIso,
      endDateIso: activeAd?.endDateIso ?? activeMd.endDateIso,
      highlightedZone: mdMap.zone,
      zoneLabel: mdMap.label,
      adZone: adMap.zone,
      floorPlanMatches: matches,
      tip: `During ${mdLord} Mahadasha / ${adLord} Antardasha, focus gentle daily upkeep on ${mdMap.label} (and secondary ${adMap.label}): ${mdMap.habit}`,
    };
  }

  return {
    navagrahaRows,
    rashiZone16Rows,
    savDirections,
    activeDasha,
    vastuPurushaCycle: computeVastuPurushaCycle(referenceDateIso, transitSunSignIndex),
  };
}
