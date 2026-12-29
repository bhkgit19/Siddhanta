import type {
  CalculationResult,
  DashaBphsAnalysis,
  DashaKpStellarRow,
  DashaSensitivePointsEvaluation,
  DashaSpecialLagnaEvaluation,
  DashaTransitPlanetInfo,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  SpecialLagnaLayerSummary,
  SpecialLagnaMatchType,
  SpecialLagnaPeakWindow,
  SpecialLagnaTargetId,
  SpecialLagnaTransitActivation,
  SpecialPointInfo,
  TaraAndSensitivePointsResult,
} from '../shared/types.ts';
import {
  SIGNS,
  formatDms,
  getNakshatraInfo,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import {
  type DashaLordTrajectoryInput,
  getTransitSensitiveZoneLabels,
} from './sensitivePoints.ts';
import {
  checkGandanta,
  checkMrityuBhaga,
  checkPushkaraBhaga,
  getSpecialDrekkanaCategories,
  isPushkaraNavamsha,
  isVargottama,
} from './zodiacSpecialPoints.ts';

/**
 * ============================================================================
 * SPECIAL LAGNA TRANSIT ENGINE FOR DASHA PREDICTIONS
 * ============================================================================
 * Checks whether the active Mahadasha (MD) and/or Antardasha (AD) lord transits
 * over any of the four wealth/authority/vocation Special Lagnas during its Dasha:
 *   1. Hora Lagna (HL)    — Wealth, cash-flow & material resource capacity
 *   2. Ghatika Lagna (GL) — Power, authority, leadership & public elevation
 *   3. Indu Lagna (IL)    — Accumulated prosperity, asset growth & windfalls
 *   4. Varnada Lagna (VL) — Career vocation, professional identity & status
 *
 * Trigger Conditions:
 *   - Same Sign as the Special Lagna, OR
 *   - Same Nakshatra as the Special Lagna (works across sign boundaries too)
 *   - Flags tightest ±2°–3° orb as the Peak Manifestation Window (live + across period)
 *
 * Multi-Layer Synthesis Rules:
 *   - Balances EVERY planetary dimension already computed in the workbench
 *     (D-1 natal promise, Natural vs. Functional nature, Shadbala/Vimshopaka/Avasthas,
 *     D-9/D-10/D-2 divisional support, BAV/SAV Ashtakavarga & Gochara/Vedha,
 *     Navatara Tara Chakra + Sensitive Navamshas/22nd Drekkana/Fixed Degrees/Sphutas/Special Drekkanas,
 *     KP 3-Tier Stellar Significators & MD–AD mutual geometry).
 *   - Never overrides the main D-1 chart promise: strictly a timing amplifier & flavor modifier.
 *   - Explicitly reconciles cross-layer tensions (e.g., Yogakaraka natural malefic,
 *     strong Special Lagna transit in Vipat/Vadha Tara, low BAV/Baladi vs. strong dignity).
 *   - Zero duplicate copy: concise structured technical breakdown once + distinct narrative.
 * ============================================================================
 */

const TARGET_SPECIAL_LAGNA_META: Record<
  SpecialLagnaTargetId,
  {
    domainTag: string;
    flavorPhrase: string;
    favorableHouses: number[];
    relevantVarga: 'D2' | 'D10';
    relevantVargaLabel: string;
  }
> = {
  hora_lagna: {
    domainTag: 'Wealth & Cash-Flow',
    flavorPhrase: 'income streams, financial negotiations, and liquid resource generation',
    favorableHouses: [2, 6, 10, 11],
    relevantVarga: 'D2',
    relevantVargaLabel: 'D-2 Hora',
  },
  ghatika_lagna: {
    domainTag: 'Power & Authority',
    flavorPhrase: 'executive authority, public visibility, institutional influence, and recognition',
    favorableHouses: [1, 5, 9, 10, 11],
    relevantVarga: 'D10',
    relevantVargaLabel: 'D-10 Dashamsha',
  },
  indu_lagna: {
    domainTag: 'Accumulated Prosperity',
    flavorPhrase: 'asset growth, savings retention, financial windfalls, and long-term material security',
    favorableHouses: [2, 5, 9, 11],
    relevantVarga: 'D2',
    relevantVargaLabel: 'D-2 Hora',
  },
  varnada_lagna: {
    domainTag: 'Vocation & Public Standing',
    flavorPhrase: 'career direction, professional identity, workplace standing, and public role',
    favorableHouses: [1, 2, 6, 10, 11],
    relevantVarga: 'D10',
    relevantVargaLabel: 'D-10 Dashamsha',
  },
};

const TARGET_IDS: SpecialLagnaTargetId[] = [
  'hora_lagna',
  'ghatika_lagna',
  'indu_lagna',
  'varnada_lagna',
];

const PEAK_ORB_DEG = 3.0;
const TIGHT_CORE_ORB_DEG = 2.0;

const CHALLENGING_TARAS = new Set(['Vipat', 'Pratyari', 'Naidhana']);
const SUPPORTIVE_TARAS = new Set(['Sampat', 'Kshema', 'Sadhaka', 'Mitra', 'Parama Mitra']);

const SEVEN_PLANET_SET = new Set<PlanetId>([
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
]);

const EXALT_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 0,
  Moon: 1,
  Mars: 9,
  Mercury: 5,
  Jupiter: 3,
  Venus: 11,
  Saturn: 6,
};

const DEBIL_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 6,
  Moon: 7,
  Mars: 3,
  Mercury: 11,
  Jupiter: 9,
  Venus: 5,
  Saturn: 0,
};

const OWN_SIGNS: Partial<Record<PlanetId, number[]>> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
};

export function angularDistanceDeg(lonA: number, lonB: number): number {
  const diff = Math.abs(normalizeDegrees(lonA) - normalizeDegrees(lonB));
  return diff > 180 ? 360 - diff : diff;
}

function classifyNaturalNature(
  planet: PlanetId,
  natalPlanets: PlanetPosition[],
): { label: 'Natural Benefic' | 'Natural Malefic' | 'Mixed (Conditional)'; isBenefic: boolean; isMalefic: boolean } {
  if (planet === 'Jupiter' || planet === 'Venus') {
    return { label: 'Natural Benefic', isBenefic: true, isMalefic: false };
  }
  if (planet === 'Sun' || planet === 'Mars' || planet === 'Saturn' || planet === 'Rahu' || planet === 'Ketu') {
    return { label: 'Natural Malefic', isBenefic: false, isMalefic: true };
  }
  if (planet === 'Moon') {
    const sun = natalPlanets.find((p) => p.id === 'Sun');
    const moon = natalPlanets.find((p) => p.id === 'Moon');
    if (sun && moon) {
      const elongation = normalizeDegrees(moon.longitude - sun.longitude);
      // Waxing / bright Moon (60°..300° from Sun) acts as natural benefic; dark Moon leans malefic
      const bright = elongation >= 60 && elongation <= 300;
      return bright
        ? { label: 'Natural Benefic', isBenefic: true, isMalefic: false }
        : { label: 'Natural Malefic', isBenefic: false, isMalefic: true };
    }
    return { label: 'Natural Benefic', isBenefic: true, isMalefic: false };
  }
  // Mercury: adopts nature of conjoined planets
  const merc = natalPlanets.find((p) => p.id === 'Mercury');
  if (merc) {
    const maleficsHere = natalPlanets.filter(
      (p) =>
        p.id !== 'Mercury' &&
        p.signIndex === merc.signIndex &&
        ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'].includes(p.id),
    );
    const beneficsHere = natalPlanets.filter(
      (p) =>
        p.id !== 'Mercury' &&
        p.signIndex === merc.signIndex &&
        ['Jupiter', 'Venus'].includes(p.id),
    );
    if (maleficsHere.length > 0 && beneficsHere.length === 0) {
      return { label: 'Mixed (Conditional)', isBenefic: false, isMalefic: true };
    }
  }
  return { label: 'Natural Benefic', isBenefic: true, isMalefic: false };
}

function getSignDignitySimple(planet: PlanetId, signIndex: number): string {
  if (EXALT_SIGN[planet] === signIndex) return 'Exalted';
  if (DEBIL_SIGN[planet] === signIndex) return 'Debilitated';
  if (OWN_SIGNS[planet]?.includes(signIndex)) return 'Own Sign';
  return 'Neutral/Sign-Placed';
}

function checkSpecialLagnaMatch(
  lon: number,
  slSignIndex: number,
  slNakIndex: number,
): SpecialLagnaMatchType | null {
  const norm = normalizeDegrees(lon);
  const signIdx = Math.floor(norm / 30) % 12;
  const nakIdx = getNakshatraInfo(norm).nakshatraIndex;
  const sameSign = signIdx === slSignIndex;
  const sameNak = nakIdx === slNakIndex;
  if (sameSign && sameNak) return 'Same Sign & Same Nakshatra';
  if (sameSign) return 'Same Sign';
  if (sameNak) return 'Same Nakshatra';
  return null;
}

function scanTrajectoryForSpecialLagna(
  samples: Array<{ dateIso: string; lon: number; isRetrograde: boolean }>,
  slLon: number,
  slSignIndex: number,
  slNakIndex: number,
): {
  crossingSpan: { startDateIso: string; endDateIso: string; hasRetrogradePass: boolean } | null;
  peakWindows: SpecialLagnaPeakWindow[];
  bestMatchType: SpecialLagnaMatchType | null;
  closestSample: { dateIso: string; lon: number; isRetrograde: boolean; orbDeg: number } | null;
} {
  let firstMatchDate: string | null = null;
  let lastMatchDate: string | null = null;
  let crossingRetro = false;
  let bestMatchType: SpecialLagnaMatchType | null = null;
  let closestSample: { dateIso: string; lon: number; isRetrograde: boolean; orbDeg: number } | null =
    null;

  const peakWindows: SpecialLagnaPeakWindow[] = [];
  let activePeak: {
    startDateIso: string;
    endDateIso: string;
    closestDateIso: string;
    minOrbDeg: number;
    hasRetrogradePass: boolean;
  } | null = null;

  for (const sample of samples) {
    const match = checkSpecialLagnaMatch(sample.lon, slSignIndex, slNakIndex);
    const orb = angularDistanceDeg(sample.lon, slLon);

    if (match) {
      if (!firstMatchDate) firstMatchDate = sample.dateIso;
      lastMatchDate = sample.dateIso;
      if (sample.isRetrograde) crossingRetro = true;

      if (
        !bestMatchType ||
        (match === 'Same Sign & Same Nakshatra' && bestMatchType !== 'Same Sign & Same Nakshatra') ||
        (match === 'Same Nakshatra' && bestMatchType === 'Same Sign')
      ) {
        bestMatchType = match;
      }

      if (!closestSample || orb < closestSample.orbDeg) {
        closestSample = {
          dateIso: sample.dateIso,
          lon: sample.lon,
          isRetrograde: sample.isRetrograde,
          orbDeg: Number(orb.toFixed(2)),
        };
      }
    }

    if (orb <= PEAK_ORB_DEG) {
      if (!activePeak) {
        activePeak = {
          startDateIso: sample.dateIso,
          endDateIso: sample.dateIso,
          closestDateIso: sample.dateIso,
          minOrbDeg: Number(orb.toFixed(2)),
          hasRetrogradePass: sample.isRetrograde,
        };
      } else {
        activePeak.endDateIso = sample.dateIso;
        if (orb < activePeak.minOrbDeg) {
          activePeak.minOrbDeg = Number(orb.toFixed(2));
          activePeak.closestDateIso = sample.dateIso;
        }
        if (sample.isRetrograde) activePeak.hasRetrogradePass = true;
      }
    } else if (activePeak) {
      peakWindows.push({
        ...activePeak,
        isTightCore: activePeak.minOrbDeg <= TIGHT_CORE_ORB_DEG,
      });
      activePeak = null;
    }
  }

  if (activePeak) {
    peakWindows.push({
      ...activePeak,
      isTightCore: activePeak.minOrbDeg <= TIGHT_CORE_ORB_DEG,
    });
  }

  return {
    crossingSpan:
      firstMatchDate && lastMatchDate
        ? { startDateIso: firstMatchDate, endDateIso: lastMatchDate, hasRetrogradePass: crossingRetro }
        : null,
    peakWindows: peakWindows.slice(0, 3),
    bestMatchType,
    closestSample,
  };
}

function getTaraForNakshatraIndex(
  nakIndex: number,
  sp: TaraAndSensitivePointsResult,
): { taraName: string; taraNumber: number; tone: string } {
  for (const row of sp.taraRows) {
    if (row.slots.some((s) => s.nakshatraIndex === nakIndex)) {
      return { taraName: row.name, taraNumber: row.taraNumber, tone: row.nature };
    }
  }
  return { taraName: 'Janma', taraNumber: 1, tone: 'Mixed' };
}

export interface EvaluateSpecialLagnaTransitsParams {
  natalChart: CalculationResult;
  mdPlanet: PlanetId;
  adPlanet: PlanetId | null;
  transitPlanets: DashaTransitPlanetInfo[];
  dashaLordTrajectories: DashaLordTrajectoryInput[];
  bphsAnalysis: DashaBphsAnalysis;
  kpStellarRows: DashaKpStellarRow[];
  natalSensitivePoints: TaraAndSensitivePointsResult;
  sensitivePointsEval: DashaSensitivePointsEvaluation;
  transitDate: string;
}

export function evaluateSpecialLagnaDashaTransits(
  params: EvaluateSpecialLagnaTransitsParams,
): DashaSpecialLagnaEvaluation {
  const {
    natalChart,
    mdPlanet,
    adPlanet,
    transitPlanets,
    dashaLordTrajectories,
    bphsAnalysis,
    kpStellarRows,
    natalSensitivePoints,
    transitDate,
  } = params;

  const transitById = new Map(transitPlanets.map((tp) => [tp.id, tp]));
  const natalById = new Map(natalChart.planets.map((p) => [p.id, p]));
  const shadbalaById = new Map(natalChart.phase2.shadbala.map((s) => [s.planet, s]));
  const vimshopakaById = new Map(natalChart.phase2.vimshopaka.map((v) => [v.planet, v]));
  const avasthaById = new Map(natalChart.phase2.avasthas.map((a) => [a.planet, a]));

  // Filter strictly to the 4 requested Special Lagnas (Hora, Ghatika, Indu, Varnada)
  const targetSpecialLagnas: Array<SpecialPointInfo & { id: SpecialLagnaTargetId }> = [];
  for (const targetId of TARGET_IDS) {
    const found = natalChart.phase2.specialLagnas.find((sl) => sl.id === targetId);
    if (found) {
      targetSpecialLagnas.push(found as SpecialPointInfo & { id: SpecialLagnaTargetId });
    }
  }

  // Deduplicate Swa-Bhukti (when MD === AD) so we never produce duplicate copy for the same planet
  const roleEntries: Array<{
    dashaRole: 'Mahadasha' | 'Antardasha' | 'Mahadasha & Antardasha';
    planet: PlanetId;
    rawRoles: Array<'Mahadasha' | 'Antardasha'>;
  }> = [];

  if (adPlanet && adPlanet === mdPlanet) {
    roleEntries.push({
      dashaRole: 'Mahadasha & Antardasha',
      planet: mdPlanet,
      rawRoles: ['Mahadasha', 'Antardasha'],
    });
  } else {
    roleEntries.push({
      dashaRole: 'Mahadasha',
      planet: mdPlanet,
      rawRoles: ['Mahadasha'],
    });
    if (adPlanet) {
      roleEntries.push({
        dashaRole: 'Antardasha',
        planet: adPlanet,
        rawRoles: ['Antardasha'],
      });
    }
  }

  const activations: SpecialLagnaTransitActivation[] = [];
  const activationCountsByPlanet = new Map<PlanetId, number>();

  for (const entry of roleEntries) {
    const { dashaRole, planet, rawRoles } = entry;
    const transitP = transitById.get(planet);
    const natalP = natalById.get(planet);
    if (!transitP || !natalP) continue;

    // Locate trajectory for this MD/AD planet if available
    const trajectory = dashaLordTrajectories.find(
      (t) =>
        t.planet === planet &&
        (t.dashaRole === 'Mahadasha' || t.dashaRole === 'Antardasha'),
    );

    // Pre-fetch planet-level dimensions from existing workbench engines
    const natNature = classifyNaturalNature(planet, natalChart.planets);
    const bphsProfile = bphsAnalysis.lordProfiles.find((lp) => lp.lord === planet);
    const functionalNature = bphsProfile?.functionalNature ?? 'Neutral / Mixed';
    const isFuncBenefic =
      functionalNature === 'Yogakaraka' || functionalNature === 'Functional Benefic';
    const isFuncMalefic =
      functionalNature === 'Functional Malefic' || functionalNature === 'Maraka / Vigilance Lord';

    const shadbala = SEVEN_PLANET_SET.has(planet)
      ? shadbalaById.get(planet as SevenPlanetId)
      : undefined;
    const vimshopaka = SEVEN_PLANET_SET.has(planet)
      ? vimshopakaById.get(planet as SevenPlanetId)
      : undefined;
    const avastha = avasthaById.get(planet);

    const d9SignIdx = natalP.navamshaSignIndex;
    const d9SignName = natalP.navamshaSignName;
    const d9Dignity = getSignDignitySimple(planet, d9SignIdx);
    const natalVargottama = isVargottama(natalP.longitude).active;

    const kpRow =
      kpStellarRows.find(
        (r) => r.lord === planet && (rawRoles.includes(r.role as 'Mahadasha' | 'Antardasha')),
      ) ?? kpStellarRows.find((r) => r.lord === planet);

    const mdAdGeom = bphsAnalysis.mutualGeometries.find(
      (g) => g.pairLabel.includes('Mahadasha') && g.pairLabel.includes('Antardasha'),
    );

    const planetTara = natalSensitivePoints.planetTaraMap[planet];
    const zsp = natalSensitivePoints.zodiacSpecialPoints;

    for (const sl of targetSpecialLagnas) {
      const slNak =
        sl.nakshatraIndex !== undefined && sl.nakshatraName && sl.pada
          ? {
              nakshatraIndex: sl.nakshatraIndex,
              nakshatraName: sl.nakshatraName,
              nakshatraLord: sl.nakshatraLord ?? getNakshatraInfo(sl.longitude).nakshatraLord,
              pada: sl.pada,
            }
          : getNakshatraInfo(sl.longitude);

      const liveMatch = checkSpecialLagnaMatch(transitP.longitude, sl.signIndex, slNak.nakshatraIndex);
      const liveOrbDeg = Number(angularDistanceDeg(transitP.longitude, sl.longitude).toFixed(2));

      const trajScan = trajectory
        ? scanTrajectoryForSpecialLagna(
            trajectory.samples,
            sl.longitude,
            sl.signIndex,
            slNak.nakshatraIndex,
          )
        : { crossingSpan: null, peakWindows: [], bestMatchType: null, closestSample: null };

      if (!liveMatch && !trajScan.crossingSpan) {
        continue;
      }

      const meta = TARGET_SPECIAL_LAGNA_META[sl.id];
      const isLive = Boolean(liveMatch);
      const isLivePeakWindow = isLive && liveOrbDeg <= PEAK_ORB_DEG;
      const matchType = liveMatch ?? trajScan.bestMatchType ?? 'Same Sign';

      const evalLon = isLive
        ? transitP.longitude
        : (trajScan.closestSample?.lon ?? sl.longitude);
      const evalSignIdx = Math.floor(normalizeDegrees(evalLon) / 30) % 12;
      const evalSignName = SIGNS[evalSignIdx].english;
      const evalNak = getNakshatraInfo(evalLon);
      const evalIsRetro = isLive
        ? transitP.isRetrograde
        : Boolean(trajScan.closestSample?.isRetrograde);

      const transitPositionLabel = isLive
        ? `${transitP.signName} ${transitP.degreeFormatted} · ${transitP.nakshatraName} P${transitP.pada}${transitP.isRetrograde ? ' (R)' : ''} (orb ${liveOrbDeg.toFixed(1)}°)`
        : trajScan.closestSample
          ? `Closest on ${trajScan.closestSample.dateIso}: ${evalSignName} ${formatDms(normalizeDegrees(evalLon) % 30).formatted} · ${evalNak.nakshatraName} P${evalNak.pada}${evalIsRetro ? ' (R)' : ''} (orb ${trajScan.closestSample.orbDeg.toFixed(1)}°)`
          : `${sl.signName} · ${slNak.nakshatraName} P${slNak.pada}`;

      // --- MULTI-LAYER EVALUATION (ALL WORKBENCH DIMENSIONS) ---

      // Layer 1: D-1 Natal Promise & Special Lagna Link
      const slSignLord = SIGNS[sl.signIndex].lord;
      const rulesSpecialLagna = slSignLord === planet;
      const occupiesSpecialLagnaNatal = natalP.signIndex === sl.signIndex;
      const d1PromiseWeak =
        natalP.dignity === 'Debilitated' ||
        natalP.dignity === 'Enemy' ||
        natalP.dignity === 'Great Enemy' ||
        natalP.isCombust ||
        [6, 8, 12].includes(natalP.wholeSignHouse);
      const d1PromiseStrong =
        ['Exalted', 'Moolatrikona', 'Own Sign', 'Great Friend', 'Friend'].includes(natalP.dignity) &&
        !natalP.isCombust &&
        [1, 2, 4, 5, 7, 9, 10, 11].includes(natalP.wholeSignHouse);

      const slLinkTags: string[] = [];
      if (rulesSpecialLagna) slLinkTags.push(`dispositor of ${sl.name}`);
      if (occupiesSpecialLagnaNatal) slLinkTags.push(`natally occupies ${sl.name}`);
      const ruledClause =
        natalP.lordsHouses.length > 0 ? `, ruling H${natalP.lordsHouses.join(', H')}` : '';
      const d1NatalPromise = `Natal ${planet} in H${natalP.wholeSignHouse} (${natalP.signName}, ${natalP.dignity}${natalP.isCombust ? ', Combust' : ''}${natalP.isRetrograde && planet !== 'Rahu' && planet !== 'Ketu' ? ', Retro' : ''})${ruledClause}; ${sl.name} sits in D-1 H${sl.wholeSignHouse} (${sl.signName}, lord ${slSignLord})${slLinkTags.length > 0 ? ` — ${planet} is ${slLinkTags.join(' & ')}` : ''}.`;

      // Layer 2: Natural vs. Functional Nature (BPHS Ch. 34)
      const naturalVsFunctional = `${natNature.label} acting as ${functionalNature} for ${bphsAnalysis.lagnaSignName} Lagna.`;

      // Layer 3: Shadbala, Vimshopaka & Avasthas (BPHS Ch. 45)
      const baladiStr = avastha ? `${avastha.baladi} (${avastha.baladiYield})` : (bphsProfile?.baladi ?? 'Balanced');
      const isWeakBaladi = Boolean(
        avastha && (avastha.baladi.startsWith('Mrita') || avastha.baladi.startsWith('Vriddha')),
      );
      const isLowShadbala = Boolean(shadbala && !shadbala.meetsMinimum);
      const strengthParts: string[] = [];
      if (shadbala) {
        strengthParts.push(
          `Shadbala ${shadbala.totalRupas.toFixed(2)} Rupas (Rank #${shadbala.rank}/7, ${shadbala.meetsMinimum ? 'above' : 'below'} min)`,
        );
      } else {
        const disp = SIGNS[natalP.signIndex].lord;
        strengthParts.push(`Node channeling dispositor ${disp}`);
      }
      if (vimshopaka) {
        strengthParts.push(`Vimshopaka ${vimshopaka.shodashavarga.toFixed(1)}/20`);
      }
      if (avastha) {
        strengthParts.push(`${baladiStr}, ${avastha.jagradadi}, ${avastha.deeptadi}`);
      }
      const strengthAndAvastha = strengthParts.join(' · ') + '.';

      // Layer 4: Divisional Support (D-9 + D-2/D-10)
      const relVargaChart = natalChart.phase2.vargas[meta.relevantVarga];
      const relVargaPlacement = relVargaChart?.planets[planet];
      const relVargaNote = relVargaPlacement
        ? `${meta.relevantVargaLabel}: ${relVargaPlacement.signName} (H${relVargaPlacement.house})`
        : '';
      const d9Debilitated = d9Dignity === 'Debilitated';
      const divisionalSupport = `D-9 Navamsha: ${d9SignName} (${d9Dignity}${natalVargottama ? ', Vargottama' : ''})${relVargaNote ? ` · ${relVargaNote}` : ''}.`;

      // Layer 5: Ashtakavarga (BAV/SAV in Special Lagna sign) & Gochara from Moon + Vedha
      const bavInSlSign = SEVEN_PLANET_SET.has(planet)
        ? natalChart.phase2.ashtakavarga.bhinna[planet as SevenPlanetId].signs[sl.signIndex]
        : null;
      const savInSlSign = natalChart.phase2.ashtakavarga.sarva.signs[sl.signIndex];
      const moonSignIdx = natalChart.planets.find((p) => p.id === 'Moon')?.signIndex ?? 0;
      const houseFromMoon = isLive
        ? transitP.houseFromMoon
        : getWholeSignHouse(evalSignIdx, moonSignIdx);
      const gocharaLabel = isLive
        ? `${transitP.gocharaVerdict}${transitP.vedhaNote ? ` (${transitP.vedhaNote})` : ''}`
        : `H${houseFromMoon} from Moon`;
      const lowBav = bavInSlSign !== null && bavInSlSign <= 2;
      const highBav = bavInSlSign !== null && bavInSlSign >= 4;
      const hasVedha = isLive && Boolean(transitP.vedhaNote);
      const watchfulGochara = isLive && transitP.gocharaVerdict === 'Challenging';
      const ashtakavargaAndGochara = `${bavInSlSign !== null ? `BAV ${bavInSlSign}/8` : 'Node (no BAV)'} · SAV ${savInSlSign} in ${sl.signName} · Gochara H${houseFromMoon} from Moon (${gocharaLabel}).`;

      // Layer 6: Tara Chakra (Navatara), Sensitive Divisional Points, Fixed Degrees, Sphutas & Special Drekkanas
      const slTara = getTaraForNakshatraIndex(slNak.nakshatraIndex, natalSensitivePoints);
      const sensitiveZoneHits = getTransitSensitiveZoneLabels(evalLon, natalSensitivePoints);
      const fixedTags: string[] = [];
      if (isPushkaraNavamsha(evalLon).active) fixedTags.push('Pushkara Navamsha');
      if (checkPushkaraBhaga(evalLon).active) fixedTags.push('Pushkara Bhaga');
      if (checkMrityuBhaga(planet, evalLon).active) fixedTags.push('Mrityu Bhaga');
      if (checkGandanta(evalLon).active) fixedTags.push('Gandanta');
      if (isVargottama(evalLon).active) fixedTags.push('Vargottama Transit');

      const specialNakHit = zsp?.specialNakshatras.find(
        (sn) => sn.nakshatraIndex === slNak.nakshatraIndex,
      );
      if (specialNakHit) {
        fixedTags.push(`${specialNakHit.countFromMoon}th ${specialNakHit.name} Nakshatra`);
      }
      if (zsp && angularDistanceDeg(evalLon, zsp.bhriguBindu.longitude) <= 5.0) {
        fixedTags.push('Bhrigu Bindu (±5°)');
      }
      if (zsp) {
        if (zsp.yogiAvayogi.yogiPlanet === planet) fixedTags.push('Yogi Planet');
        if (zsp.yogiAvayogi.avayogiPlanet === planet) fixedTags.push('Avayogi Planet');
      }
      const spDrek = getSpecialDrekkanaCategories(evalLon);
      if (spDrek.categories.length > 0) {
        fixedTags.push(`${spDrek.categories.join('/')} Drekkana`);
      }

      const taraAndSensitivePoints = `SL Star Tara: ${slTara.taraName} (${slTara.tone}) · Lord Dasha Tara: ${planetTara?.dashaTaraName ?? '—'}${sensitiveZoneHits.length > 0 ? ` · Sensitive Zones: ${sensitiveZoneHits.join(', ')}` : ''}${fixedTags.length > 0 ? ` · Overlays: ${fixedTags.join(', ')}` : ''}.`;

      // Layer 7: KP 3-Tier Stellar Significators & MD-AD Mutual Geometry
      const kpHouses = kpRow?.combinedSignifiedHouses ?? [];
      const kpFavMatches = kpHouses.filter((h) => meta.favorableHouses.includes(h));
      const kpFrictionMatches = kpHouses.filter((h) => [6, 8, 12].includes(h));
      const kpPart = kpRow
        ? `KP Star Lord ${kpRow.starLord} / Sub-Lord ${kpRow.subLord} → H${kpHouses.join(',')}`
        : 'KP houses aligned via D-1';
      const geomPart = mdAdGeom
        ? ` · MD–AD ${mdAdGeom.axisName} (${mdAdGeom.panchadhaRelationship})`
        : '';
      const kpAndDashaAlignment = `${kpPart}${geomPart}.`;

      const layers: SpecialLagnaLayerSummary = {
        d1NatalPromise,
        naturalVsFunctional,
        strengthAndAvastha,
        divisionalSupport,
        ashtakavargaAndGochara,
        taraAndSensitivePoints,
        kpAndDashaAlignment,
      };

      // --- EXPLICIT TENSION RECONCILIATION ---
      const tensionReconciliations: string[] = [];

      // Tension 1: Natural vs. Functional clash
      if (isFuncBenefic && natNature.isMalefic) {
        tensionReconciliations.push(
          `Functional Benefic / Natural Malefic tension: ${planet} delivers tangible ${meta.domainTag.toLowerCase()} gains for ${bphsAnalysis.lagnaSignName} Lagna, but its malefic temperament extracts real effort—expect firm boundaries, heavy workload, or assertive restructuring as the price of advancement.`,
        );
      } else if (isFuncMalefic && natNature.isBenefic) {
        tensionReconciliations.push(
          `Natural Benefic / Functional ${functionalNature} tension: ${planet} opens smooth-looking opportunities around ${sl.name}, yet its functional lordship introduces hidden obligations, overextension, or cost leakage unless budgets and commitments are capped.`,
        );
      }

      // Tension 2: Tara Chakra friction (Vipat / Pratyari / Naidhana / Janma) vs. Special Lagna activation
      const isHarshSlTara = CHALLENGING_TARAS.has(slTara.taraName);
      const isHarshLordTara = planetTara ? CHALLENGING_TARAS.has(planetTara.dashaTaraName) : false;
      if (isHarshSlTara || isHarshLordTara) {
        const harshNames = Array.from(
          new Set([
            ...(isHarshSlTara ? [`${slTara.taraName} Tara on ${sl.name}`] : []),
            ...(isHarshLordTara && planetTara ? [`${planetTara.dashaTaraName} Dasha Tara`] : []),
          ]),
        ).join(' and ');
        tensionReconciliations.push(
          `Breakthrough vs. Tara friction (${harshNames}): the Special Lagna surge can still unlock ${meta.domainTag.toLowerCase()} milestones, but emotional strain, sudden interruptions, or resistance from stakeholders will accompany the gain—pace decisions rather than forcing speed.`,
        );
      }

      // Tension 3: Sensitive / Harsh Zodiacal Overlay (22nd Drekkana, 64th/88th/108th Navamsha, Mrityu Bhaga, Gandanta, Vainashika, Avayogi)
      const harshZonesHere = sensitiveZoneHits.filter((z) =>
        /22nd Drekkana|64th Navamsha|88th Navamsha|108th Navamsha/i.test(z),
      );
      const harshFixedHere = fixedTags.filter((t) =>
        /Mrityu Bhaga|Gandanta|Vainashika|Avayogi|Sarpa|Ayudha|Nigada/i.test(t),
      );
      if (harshZonesHere.length > 0 || harshFixedHere.length > 0) {
        const combinedHarsh = [...harshZonesHere, ...harshFixedHere].join(', ');
        tensionReconciliations.push(
          `Amplifier vs. Karmic Pressure (${combinedHarsh}): ${sl.name} pushes visible outer progress while ${combinedHarsh} introduces abrupt turns, legal/health vulnerability, or sharp exit costs—secure downside buffers before scaling up.`,
        );
      }

      // Tension 4: Low BAV / Watchful Gochara / Vedha / Low Baladi or D-9 Debilitation vs. Special Lagna boost
      const capacityConstraints: string[] = [];
      if (lowBav) capacityConstraints.push(`low BAV (${bavInSlSign}/8)`);
      if (hasVedha) capacityConstraints.push('active Gochara Vedha');
      else if (watchfulGochara) capacityConstraints.push(`watchful H${houseFromMoon} Gochara`);
      if (isWeakBaladi) capacityConstraints.push(`${avastha?.baladi} low yield`);
      if (isLowShadbala) capacityConstraints.push('below-threshold Shadbala');
      if (d9Debilitated) capacityConstraints.push('D-9 debilitation');
      if (d1PromiseWeak) capacityConstraints.push('constrained D-1 natal placement');

      if (capacityConstraints.length > 0) {
        tensionReconciliations.push(
          `Timing spike vs. structural ceiling (${capacityConstraints.join(', ')}): treat this transit as a narrow window that amplifies existing effort rather than a windfall that overrides the natal D-1 chart ceiling.`,
        );
      }

      // Tension 5: Retrograde pass (non-nodal planets only; Rahu/Ketu move naturally retrograde) or MD–AD 6/8 / 2/12 drag
      const isNode = planet === 'Rahu' || planet === 'Ketu';
      if (!isNode && (evalIsRetro || trajScan.crossingSpan?.hasRetrogradePass)) {
        tensionReconciliations.push(
          `Retrograde re-visitation: ${planet} reviews ${sl.name} across multiple passes—expect terms, roles, or payout timelines to be renegotiated once before settling permanently.`,
        );
      }
      if (mdAdGeom && (mdAdGeom.axisName.includes('6/8') || mdAdGeom.axisName.includes('2/12'))) {
        tensionReconciliations.push(
          `Period geometry drag (MD–AD ${mdAdGeom.axisName}): while ${planet} spotlights ${sl.name}, the broader MD–AD axis creates competing priorities that require deliberate sequencing.`,
        );
      }

      // --- CLASSIFY AMPLIFIER TONE & BOUNDED SCORE DELTA ---
      let strengthPoints = 0;
      if (d1PromiseStrong) strengthPoints += 2;
      if (d1PromiseWeak) strengthPoints -= 2;
      if (isFuncBenefic) strengthPoints += 1.5;
      if (isFuncMalefic) strengthPoints -= 1;
      if (highBav) strengthPoints += 1;
      if (lowBav) strengthPoints -= 1;
      if (SUPPORTIVE_TARAS.has(slTara.taraName)) strengthPoints += 1;
      if (isHarshSlTara) strengthPoints -= 1.5;
      if (kpFavMatches.length >= 2) strengthPoints += 1;
      if (kpFrictionMatches.length >= 2) strengthPoints -= 0.5;
      if (fixedTags.some((t) => /Pushkara|Yogi Planet|Abhisheka|Vargottama/i.test(t))) strengthPoints += 1;
      if (harshZonesHere.length > 0 || harshFixedHere.length > 0) strengthPoints -= 1.5;
      if (sensitiveZoneHits.some((z) => /73rd Navamsha/i.test(z))) strengthPoints += 1;

      const hasHighFriction =
        tensionReconciliations.length >= 2 ||
        harshZonesHere.length > 0 ||
        isHarshSlTara ||
        (isFuncMalefic && lowBav);

      let amplifierTone: SpecialLagnaTransitActivation['amplifierTone'];
      if (harshZonesHere.length > 0 && (isHarshSlTara || d1PromiseWeak)) {
        amplifierTone = 'Volatile / High-Cost Surge';
      } else if (strengthPoints >= 2 && !hasHighFriction) {
        amplifierTone = 'Amplified Opportunity';
      } else if (strengthPoints >= 0) {
        amplifierTone = 'Productive with Friction';
      } else {
        amplifierTone = 'Restrained / Effort-Driven';
      }

      // --- DISTINCT NARRATIVE INTERPRETATION (NEVER DUPLICATING LAYER TABLE LABELS) ---
      const basePromiseTone = d1PromiseStrong
        ? `Because ${planet} carries a solid natal mandate in your birth chart, this transit reliably magnifies ${meta.flavorPhrase}.`
        : d1PromiseWeak
          ? `Because ${planet} operates under a restrained natal mandate in D-1, this transit does not rewrite your baseline chart promise—instead, it opens a targeted timing pocket for ${meta.flavorPhrase} that rewards disciplined execution over bold gambles.`
          : `Acting as a timing amplifier over your natal baseline rather than overriding D-1, ${planet} temporarily sharpens focus onto ${meta.flavorPhrase}.`;

      const peakNarrative = isLivePeakWindow
        ? `You are inside the tightest peak window right now (${liveOrbDeg <= TIGHT_CORE_ORB_DEG ? 'core ±2°' : '±3°'} orb on ${transitDate}), making concrete developments, offers, or inflection points far more tangible this week.`
        : trajScan.peakWindows.length > 0
          ? `Peak manifestation concentrates inside the tightest ±2°–3° pass (${trajScan.peakWindows
              .map(
                (w) =>
                  `${w.startDateIso === w.endDateIso ? w.closestDateIso : `${w.startDateIso} to ${w.endDateIso}`}, closest ${w.minOrbDeg.toFixed(1)}° on ${w.closestDateIso}`,
              )
              .join('; ')}).`
          : `Because this pass activates by ${matchType.toLowerCase()} without crossing the tight ±3° core, expect a steady background lift across the phase rather than a single abrupt day-event.`;

      const reconciliationNarrative =
        tensionReconciliations.length > 0
          ? `Key balance: capitalize on the heightened visibility and momentum while honoring the cross-layer friction noted above—protect reserves, verify terms in writing, and avoid assuming smooth sailing.`
          : `Supporting indicators align cleanly without major cross-layer drag, allowing you to press forward proactively on ${meta.domainTag.toLowerCase()} priorities while the window remains open.`;

      const narrativeInterpretation = `${basePromiseTone} ${peakNarrative} ${reconciliationNarrative}`;

      activations.push({
        id: `sl-${dashaRole.toLowerCase().replace(/\s+/g, '_')}-${planet}-${sl.id}`,
        dashaRole,
        planet,
        specialLagnaId: sl.id,
        specialLagnaName: sl.name,
        specialLagnaDomain: meta.domainTag,
        specialLagnaSignName: sl.signName,
        specialLagnaDegreeFormatted: sl.degreeFormatted,
        specialLagnaNakshatraLabel: `${slNak.nakshatraName} P${slNak.pada}`,
        specialLagnaHouse: sl.wholeSignHouse,
        status: isLive ? 'Active Now' : 'Active in Period Window',
        matchType,
        liveOrbDeg: isLive ? liveOrbDeg : null,
        isLivePeakWindow,
        transitPositionLabel,
        crossingSpan: trajScan.crossingSpan,
        peakWindows: trajScan.peakWindows,
        amplifierTone,
        layers,
        tensionReconciliations,
        narrativeInterpretation,
      });

      activationCountsByPlanet.set(planet, (activationCountsByPlanet.get(planet) ?? 0) + 1);
    }
  }

  // Sort: Active Now + Live Peak first, then Active Now by tightest orb, then Period Window by earliest peak
  activations.sort((a, b) => {
    if (a.isLivePeakWindow !== b.isLivePeakWindow) return a.isLivePeakWindow ? -1 : 1;
    if (a.status !== b.status) return a.status === 'Active Now' ? -1 : 1;
    if (a.liveOrbDeg !== null && b.liveOrbDeg !== null) return a.liveOrbDeg - b.liveOrbDeg;
    const aPeak = a.peakWindows[0]?.closestDateIso ?? a.crossingSpan?.startDateIso ?? '9999-12-31';
    const bPeak = b.peakWindows[0]?.closestDateIso ?? b.crossingSpan?.startDateIso ?? '9999-12-31';
    return aPeak.localeCompare(bPeak);
  });

  // Bounded amplifier score delta (-3 .. +6) — strictly an amplifier, never overrides D-1
  let rawDelta = 0;
  for (const act of activations) {
    const weight = act.isLivePeakWindow ? 2 : act.status === 'Active Now' ? 1.2 : 0.6;
    if (act.amplifierTone === 'Amplified Opportunity') rawDelta += 2 * weight;
    else if (act.amplifierTone === 'Productive with Friction') rawDelta += 0.8 * weight;
    else if (act.amplifierTone === 'Volatile / High-Cost Surge') rawDelta -= 1.2 * weight;
  }
  const scoreDelta = Math.max(-3, Math.min(6, Math.round(rawDelta)));

  const checkedLords: DashaSpecialLagnaEvaluation['checkedLords'] = [];
  const addChecked = (role: 'Mahadasha' | 'Antardasha', pid: PlanetId) => {
    const tp = transitById.get(pid);
    if (!tp) return;
    checkedLords.push({
      dashaRole: role,
      planet: pid,
      transitSignName: tp.signName,
      transitNakshatraName: tp.nakshatraName,
      transitPada: tp.pada,
      activatedCount: activationCountsByPlanet.get(pid) ?? 0,
    });
  };
  addChecked('Mahadasha', mdPlanet);
  if (adPlanet) addChecked('Antardasha', adPlanet);

  const liveActs = activations.filter((a) => a.status === 'Active Now');
  const hasLiveActivation = liveActs.length > 0;
  const hasLivePeakWindow = liveActs.some((a) => a.isLivePeakWindow);
  const hasPeriodActivation = activations.length > 0;

  // Ultra-concise pointer (zero duplicate descriptions/taglines)
  const concisePointer = hasLiveActivation
    ? `Special Lagna Amplifier: ${liveActs
        .slice(0, 2)
        .map(
          (a) =>
            `${a.dashaRole === 'Mahadasha & Antardasha' ? 'MD/AD' : a.dashaRole === 'Mahadasha' ? 'MD' : 'AD'} ${a.planet} over ${a.specialLagnaName}${a.isLivePeakWindow && a.liveOrbDeg !== null ? ` (peak ±${a.liveOrbDeg.toFixed(1)}°)` : ''}`,
        )
        .join('; ')}.`
    : hasPeriodActivation
      ? `Special Lagna Amplifier: ${activations.length} MD/AD crossing(s) over Special Lagnas inside this period (see Special Lagna Transit Synthesis below).`
      : null;

  return {
    checkedLords,
    activations,
    hasLiveActivation,
    hasLivePeakWindow,
    hasPeriodActivation,
    scoreDelta,
    concisePointer,
  };
}
