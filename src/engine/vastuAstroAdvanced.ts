import type {
  CalculationResult,
  PlanetId,
  SevenPlanetId,
  TransitPlanetOverlay,
  VastuMarkerEvaluation,
  VastuZone16,
  VastuZone8,
} from '../shared/types.ts';
import {
  PLANET_VASTU_ZONE,
  RASHI_VASTU_MAP,
  estimateSiderealSunSignIndex,
} from './vastuAstro.ts';

// ============================================================================
// ASTRO-VASTU DIAGNOSTIC & GOAL-BASED ENGINE
//   1. Three-Layer Dasha Spatial Compass (MD + AD + PD + Occupied-Sign Zone)
//   2. Hit Theory (Dusthana / Badhaka / Affliction -> Sensitive Room Audit)
//   3. Goal-Based Zone Activator (Career, Wealth, Relationships, Education, Health)
//   4. BAV Planet-by-Planet Directional Peaks (5-8 strong vs 0-3 lean bindus)
// ============================================================================

const SIGN_LORD: PlanetId[] = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

const SEVEN_PLANETS: SevenPlanetId[] = [
  'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn',
];

const SENSITIVE_ROOMS = new Set([
  'main_entrance',
  'master_bedroom',
  'work_desk',
  'cash_locker',
  'kitchen',
  'pooja_room',
]);

export interface DashaLayerZoneEntry {
  layer: 'Mahadasha (MD)' | 'Antardasha (AD)' | 'Pratyantardasha (PD)';
  lord: PlanetId;
  startDateIso: string;
  endDateIso: string;
  naturalZone: VastuZone8;
  naturalZoneLabel: string;
  occupiedSignName: string;
  occupiedHouse: number;
  occupiedZone: VastuZone8;
  occupiedZone16: Exclude<VastuZone16, 'CENTER'>[];
  ownedHouses: number[];
  markersInNatural: string[];
  markersInOccupied: string[];
  habit: string;
}

export interface HitTheoryFinding {
  id: string;
  planet: PlanetId;
  reasons: string[];
  zone: VastuZone8;
  zoneLabel: string;
  matchKind: 'Natural Direction' | 'Occupied Sign Direction';
  affectedMarkers: Array<{ label: string; zone16: VastuZone16; typeLabel: string }>;
  severity: 'Watch' | 'Mindful';
  guidance: string;
}

export type AstroVastuGoalId = 'career' | 'wealth' | 'relationships' | 'education' | 'health';

export interface GoalZoneActivator {
  id: AstroVastuGoalId;
  label: string;
  houses: number[];
  karaka: PlanetId;
  lords: Array<{ house: number; planet: PlanetId; naturalZone: VastuZone8; placedZone: VastuZone8 }>;
  avgSavBindus: number;
  primaryZone: VastuZone8;
  secondaryZone: VastuZone8;
  markersInPrimary: Array<{ label: string; verdict: VastuMarkerEvaluation['verdict'] }>;
  imbalancedToClear: string[];
  actionTip: string;
}

export interface BavDirectionalPeakRow {
  planet: SevenPlanetId;
  totalBindus: number;
  peakSigns: Array<{ signName: string; bindus: number; zone8: VastuZone8; zone16Pair: Exclude<VastuZone16, 'CENTER'>[] }>;
  leanSigns: Array<{ signName: string; bindus: number; zone8: VastuZone8; zone16Pair: Exclude<VastuZone16, 'CENTER'>[] }>;
}

export interface AstroVastuDiagnosticReport {
  dashaCompass: DashaLayerZoneEntry[];
  hitTheoryFindings: HitTheoryFinding[];
  goalActivators: GoalZoneActivator[];
  bavDirectionalPeaks: BavDirectionalPeakRow[];
}

function ownedHousesForPlanet(planet: PlanetId, lagnaSignIndex: number): number[] {
  if (planet === 'Rahu' || planet === 'Ketu') return [];
  const res: number[] = [];
  for (let h = 1; h <= 12; h += 1) {
    if (SIGN_LORD[(lagnaSignIndex + h - 1) % 12] === planet) res.push(h);
  }
  return res;
}

export function computeAstroVastuDiagnostics(params: {
  calcResult: CalculationResult;
  markerEvaluations: VastuMarkerEvaluation[];
  referenceDateIso: string;
}): AstroVastuDiagnosticReport {
  const { calcResult, markerEvaluations, referenceDateIso } = params;
  const lagnaSignIndex = calcResult.ascendant?.signIndex ?? 0;
  const savSigns = calcResult.phase2.ashtakavarga.sarva.signs;
  const bhinna = calcResult.phase2.ashtakavarga.bhinna;

  const planetById = new Map(calcResult.planets.map((p) => [p.id, p]));

  // ------------------------------------------------------------------
  // 1. Three-Layer Dasha Spatial Compass (MD + AD + PD)
  // ------------------------------------------------------------------
  const dashaCompass: DashaLayerZoneEntry[] = [];
  const mds = calcResult.vimshottari.mahadashas;
  const activeMd =
    mds.find((m) => m.startDateIso <= referenceDateIso && referenceDateIso <= m.endDateIso) ??
    mds[0];

  const pushLayer = (
    layer: DashaLayerZoneEntry['layer'],
    lordRaw: string,
    startDateIso: string,
    endDateIso: string,
  ) => {
    const lord = (lordRaw in PLANET_VASTU_ZONE ? lordRaw : 'Jupiter') as PlanetId;
    const nat = PLANET_VASTU_ZONE[lord];
    const pObj = planetById.get(lord);
    const rashi = RASHI_VASTU_MAP[pObj?.signIndex ?? 0] ?? RASHI_VASTU_MAP[0];
    dashaCompass.push({
      layer,
      lord,
      startDateIso,
      endDateIso,
      naturalZone: nat.zone,
      naturalZoneLabel: nat.label,
      occupiedSignName: pObj?.signName ?? rashi.signName,
      occupiedHouse: pObj?.wholeSignHouse ?? 1,
      occupiedZone: rashi.primaryZone8,
      occupiedZone16: rashi.zone16Pair,
      ownedHouses: ownedHousesForPlanet(lord, lagnaSignIndex),
      markersInNatural: markerEvaluations
        .filter((m) => m.zone8 === nat.zone)
        .map((m) => `${m.label} (${m.zone16})`),
      markersInOccupied: markerEvaluations
        .filter((m) => m.zone8 === rashi.primaryZone8)
        .map((m) => `${m.label} (${m.zone16})`),
      habit: nat.habit,
    });
  };

  if (activeMd) {
    pushLayer('Mahadasha (MD)', activeMd.lord, activeMd.startDateIso, activeMd.endDateIso);
    const ads = activeMd.children ?? [];
    const activeAd =
      ads.find((a) => a.startDateIso <= referenceDateIso && referenceDateIso <= a.endDateIso) ??
      ads[0];
    if (activeAd) {
      pushLayer('Antardasha (AD)', activeAd.lord, activeAd.startDateIso, activeAd.endDateIso);
      const pds = activeAd.children ?? [];
      const activePd =
        pds.find((p) => p.startDateIso <= referenceDateIso && referenceDateIso <= p.endDateIso) ??
        pds[0];
      if (activePd) {
        pushLayer('Pratyantardasha (PD)', activePd.lord, activePd.startDateIso, activePd.endDateIso);
      }
    }
  }

  // ------------------------------------------------------------------
  // 2. Hit Theory (Dusthana / Badhaka / Affliction -> Sensitive Rooms)
  // ------------------------------------------------------------------
  const badhakaHouse =
    lagnaSignIndex % 3 === 0 ? 11 : lagnaSignIndex % 3 === 1 ? 9 : 7;
  const hitTheoryFindings: HitTheoryFinding[] = [];

  for (const p of calcResult.planets) {
    const owned = ownedHousesForPlanet(p.id, lagnaSignIndex);
    const reasons: string[] = [];
    if (owned.some((h) => h === 6 || h === 8 || h === 12)) {
      const dust = owned.filter((h) => h === 6 || h === 8 || h === 12);
      reasons.push(`Dusthana lord (H${dust.join('/H')})`);
    }
    if (owned.includes(badhakaHouse)) {
      reasons.push(`Badhaka lord (H${badhakaHouse})`);
    }
    if (p.dignity.toLowerCase().includes('debilitat')) {
      reasons.push('Debilitated');
    }
    if (p.isCombust) {
      reasons.push('Combust');
    }
    if (reasons.length === 0) continue;

    const nat = PLANET_VASTU_ZONE[p.id];
    const occRashi = RASHI_VASTU_MAP[p.signIndex % 12];
    const severity: HitTheoryFinding['severity'] =
      reasons.length >= 2 || p.dignity.toLowerCase().includes('debilitat')
        ? 'Watch'
        : 'Mindful';

    const checkZone = (zone: VastuZone8, label: string, matchKind: HitTheoryFinding['matchKind']) => {
      const affected = markerEvaluations.filter(
        (m) => m.zone8 === zone && SENSITIVE_ROOMS.has(m.type),
      );
      if (affected.length === 0) return;
      hitTheoryFindings.push({
        id: `hit-${p.id}-${zone}-${matchKind === 'Natural Direction' ? 'nat' : 'occ'}`,
        planet: p.id,
        reasons,
        zone,
        zoneLabel: label,
        matchKind,
        affectedMarkers: affected.map((m) => ({
          label: m.label,
          zone16: m.zone16,
          typeLabel: m.typeLabel,
        })),
        severity,
        guidance: `${p.id} carries ${reasons.join(', ')}. Keep ${affected.map((m) => m.label).join(', ')} in ${label} spotless, well-lit, and clutter-free using calm non-structural habits.`,
      });
    };

    checkZone(nat.zone, nat.label, 'Natural Direction');
    if (occRashi.primaryZone8 !== nat.zone) {
      checkZone(
        occRashi.primaryZone8,
        `${occRashi.primaryZone8} (${occRashi.signName})`,
        'Occupied Sign Direction',
      );
    }
  }

  // ------------------------------------------------------------------
  // 3. Goal-Based Zone Activator
  // ------------------------------------------------------------------
  const goalSpecs: Array<{
    id: AstroVastuGoalId;
    label: string;
    houses: number[];
    karaka: PlanetId;
    fallbackZone: VastuZone8;
    tipSuffix: string;
  }> = [
    { id: 'career', label: 'Career & Recognition', houses: [10, 6], karaka: 'Saturn', fallbackZone: 'N', tipSuffix: 'Keep your desk facing North or East with tidy cables and strong 4000K task light.' },
    { id: 'wealth', label: 'Wealth & Cash Flow', houses: [2, 11], karaka: 'Jupiter', fallbackZone: 'N', tipSuffix: 'Keep financial records organized, North/West bright, and zero leaking taps.' },
    { id: 'relationships', label: 'Relationships & Harmony', houses: [7], karaka: 'Venus', fallbackZone: 'SW', tipSuffix: 'Keep the SW/W suite serene with balanced lighting and clutter-free bedside tables.' },
    { id: 'education', label: 'Education & Focus', houses: [4, 5], karaka: 'Mercury', fallbackZone: 'NE', tipSuffix: 'Face East/North while studying and keep books neatly stacked in WSW or NE.' },
    { id: 'health', label: 'Health & Vitality', houses: [1, 6], karaka: 'Sun', fallbackZone: 'NE', tipSuffix: 'Maximize morning East/NE cross-ventilation, clean water hygiene, and restful South-head sleep.' },
  ];

  const goalActivators: GoalZoneActivator[] = goalSpecs.map((g) => {
    const lords = g.houses.map((house) => {
      const signIdx = (lagnaSignIndex + house - 1) % 12;
      const planet = SIGN_LORD[signIdx];
      const pObj = planetById.get(planet);
      const placedZone = RASHI_VASTU_MAP[pObj?.signIndex ?? signIdx].primaryZone8;
      return {
        house,
        planet,
        naturalZone: PLANET_VASTU_ZONE[planet].zone,
        placedZone,
      };
    });

    const savSum = g.houses.reduce((acc, h) => {
      const signIdx = (lagnaSignIndex + h - 1) % 12;
      return acc + (savSigns[signIdx] ?? 28);
    }, 0);
    const avgSavBindus = Number((savSum / g.houses.length).toFixed(1));

    const primaryZone = lords[0]?.placedZone ?? g.fallbackZone;
    const secondaryZone = PLANET_VASTU_ZONE[g.karaka].zone;
    const targetZones = new Set<VastuZone8>([primaryZone, secondaryZone]);

    const markersInPrimary = markerEvaluations
      .filter((m) => m.zone8 === primaryZone)
      .map((m) => ({ label: m.label, verdict: m.verdict }));
    const imbalancedToClear = markerEvaluations
      .filter(
        (m) =>
          targetZones.has(m.zone8) &&
          (m.directionalVerdict === 'Imbalanced' || m.verdict === 'Safety Override Active'),
      )
      .map((m) => `${m.label} (${m.zone16})`);

    const actionTip =
      imbalancedToClear.length > 0
        ? `Prioritize decluttering & bright non-structural upkeep for ${imbalancedToClear.join(', ')}. ${g.tipSuffix}`
        : `Focus daily momentum in ${primaryZone} (house lord placed zone) and ${secondaryZone} (${g.karaka} zone). ${g.tipSuffix}`;

    return {
      id: g.id,
      label: g.label,
      houses: g.houses,
      karaka: g.karaka,
      lords,
      avgSavBindus,
      primaryZone,
      secondaryZone,
      markersInPrimary,
      imbalancedToClear,
      actionTip,
    };
  });

  // ------------------------------------------------------------------
  // 4. BAV Planet-by-Planet Directional Peaks (5-8 strong, 0-3 lean)
  // ------------------------------------------------------------------
  const bavDirectionalPeaks: BavDirectionalPeakRow[] = SEVEN_PLANETS.map((planet) => {
    const entry = bhinna?.[planet];
    const signs = entry?.signs ?? [];
    const mapped = RASHI_VASTU_MAP.map((r) => ({
      signName: r.signName,
      bindus: signs[r.signIndex] ?? 4,
      zone8: r.primaryZone8,
      zone16Pair: r.zone16Pair,
    }));
    const peakSigns = mapped
      .filter((m) => m.bindus >= 5)
      .sort((a, b) => b.bindus - a.bindus)
      .slice(0, 3);
    const leanSigns = mapped
      .filter((m) => m.bindus <= 3)
      .sort((a, b) => a.bindus - b.bindus)
      .slice(0, 3);
    return {
      planet,
      totalBindus: entry?.total ?? 0,
      peakSigns,
      leanSigns,
    };
  });

  return {
    dashaCompass,
    hitTheoryFindings,
    goalActivators,
    bavDirectionalPeaks,
  };
}

// ============================================================================
// ASTRO-VASTU BATCH 3: LIVE GOCHARA, D-4 HOME HARMONY, HEAD ROTATION,
// DIG BALA + DISHA SHOOLA & TOP-5 ACTION CHECKLIST
// ============================================================================

export interface LiveTransitZoneRow {
  planet: PlanetId;
  signName: string;
  isRetrograde: boolean;
  zone8: VastuZone8;
  zone16Pair: Exclude<VastuZone16, 'CENTER'>[];
  houseFromMoon: number;
  specialPhase: string | null;
  markersInZone: string[];
  note: string;
}

export interface D4HomeHarmonyReport {
  d4LagnaSign: string;
  d4FourthHouseLord: PlanetId;
  d4FourthLordSign: string;
  natalFourthLord: PlanetId;
  natalFourthLordDignity: string;
  elementCounts: { Fire: number; Earth: number; Air: number; Water: number };
  lightestElement: 'Fire' | 'Earth' | 'Air' | 'Water';
  homeBalanceTip: string;
}

export interface VastuPurushaHeadRotation {
  sunSignName: string;
  seasonLabel: string;
  headDirection: 'East' | 'South' | 'West' | 'North';
  feetDirection: 'West' | 'North' | 'East' | 'South';
  note: string;
}

export interface DigBalaDishaShoolaReport {
  digBalaWinners: Array<{ planet: SevenPlanetId; digBala: number; zone: VastuZone8; zoneLabel: string }>;
  weekdayName: string;
  dishaShoolaDirection: 'East' | 'South' | 'West' | 'North';
  travelNote: string;
}

export interface AstroVastuChecklistItem {
  id: string;
  priority: 'Safety First' | 'Active Dasha' | 'Hit Theory' | 'Zone Balance' | 'Elemental';
  zone: VastuZone8 | null;
  title: string;
  action: string;
}

export interface AstroVastuExtendedReport {
  liveTransits: LiveTransitZoneRow[];
  d4Harmony: D4HomeHarmonyReport | null;
  headRotation: VastuPurushaHeadRotation;
  digBalaDishaShoola: DigBalaDishaShoolaReport;
  top5Checklist: AstroVastuChecklistItem[];
}

const ELEMENT_BY_SIGN_MOD = ['Fire', 'Earth', 'Air', 'Water'] as const;

const ELEMENT_HOME_TIPS: Record<'Fire' | 'Earth' | 'Air' | 'Water', string> = {
  Fire: 'Lightest element in natal chart — keep Southeast warm, bright (3000K), and bring natural morning sunlight into East rooms.',
  Earth: 'Lightest element in natal chart — favor grounding earthy textures (cotton/wood/taupe) and tidy organization in Southwest/West.',
  Air: 'Lightest element in natal chart — prioritize daily cross-ventilation, sheer curtains, and airy clutter-free Northwest/East spaces.',
  Water: 'Lightest element in natal chart — keep North/Northeast spotless with soft cream/pale-blue tones and clean drinking water hygiene.',
};

export function computeAstroVastuExtended(params: {
  calcResult: CalculationResult;
  markerEvaluations: VastuMarkerEvaluation[];
  diagnostics: AstroVastuDiagnosticReport;
  safetyOverrideActive: boolean;
  referenceDateIso: string;
  transitPlanets?: TransitPlanetOverlay[] | null;
}): AstroVastuExtendedReport {
  const {
    calcResult,
    markerEvaluations,
    diagnostics,
    safetyOverrideActive,
    referenceDateIso,
    transitPlanets = null,
  } = params;

  const moon = calcResult.planets.find((p) => p.id === 'Moon');
  const moonSignIndex = moon?.signIndex ?? 0;

  // 1. Live Transit (Gochara) Compass Projection (Saturn, Jupiter, Rahu, Ketu)
  const slowIds: PlanetId[] = ['Jupiter', 'Saturn', 'Rahu', 'Ketu'];
  const liveTransits: LiveTransitZoneRow[] = [];
  if (transitPlanets && transitPlanets.length > 0) {
    for (const pid of slowIds) {
      const tp = transitPlanets.find((t) => t.id === pid);
      if (!tp) continue;
      const rashi = RASHI_VASTU_MAP[tp.signIndex % 12];
      const houseFromMoon = ((tp.signIndex - moonSignIndex + 12) % 12) + 1;
      let specialPhase: string | null = null;
      if (pid === 'Saturn') {
        if (houseFromMoon === 12 || houseFromMoon === 1 || houseFromMoon === 2) {
          specialPhase = `Sade Sati (${houseFromMoon === 1 ? 'Peak' : houseFromMoon === 12 ? 'Rising' : 'Setting'})`;
        } else if (houseFromMoon === 8) {
          specialPhase = 'Ashtama Shani';
        } else if (houseFromMoon === 4) {
          specialPhase = 'Ardhastama (Dhaiya)';
        }
      }
      const markersInZone = markerEvaluations
        .filter((m) => m.zone8 === rashi.primaryZone8)
        .map((m) => `${m.label} (${m.zone16})`);
      liveTransits.push({
        planet: pid,
        signName: rashi.signName,
        isRetrograde: tp.isRetrograde,
        zone8: rashi.primaryZone8,
        zone16Pair: rashi.zone16Pair,
        houseFromMoon,
        specialPhase,
        markersInZone,
        note: specialPhase
          ? `${specialPhase} active via ${rashi.signName} → keep ${rashi.primaryZone8} calm, structured, and clutter-free.`
          : `Transiting ${rashi.signName} (H${houseFromMoon} from Moon) activates ${rashi.zone16Pair.join(' / ')} themes.`,
      });
    }
  }

  // 2. D-4 Chaturthamsha (Home, Land & Property) Harmony + Pancha-Tattva Balance
  const d4 = calcResult.phase2.vargas?.D4;
  const lagnaSignIdx = calcResult.ascendant?.signIndex ?? 0;
  const natal4thLord = SIGN_LORD[(lagnaSignIdx + 3) % 12];
  const natal4thObj = calcResult.planets.find((p) => p.id === natal4thLord);

  const elementCounts = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  for (const p of calcResult.planets) {
    if (p.id === 'Rahu' || p.id === 'Ketu') continue;
    const el = ELEMENT_BY_SIGN_MOD[p.signIndex % 4];
    elementCounts[el] += 1;
  }
  const lightestElement = (
    Object.entries(elementCounts) as Array<['Fire' | 'Earth' | 'Air' | 'Water', number]>
  ).sort((a, b) => a[1] - b[1])[0][0];

  const d4Harmony: D4HomeHarmonyReport | null = d4
    ? {
        d4LagnaSign: d4.lagnaSignName,
        d4FourthHouseLord: SIGN_LORD[(d4.lagnaSignIndex + 3) % 12],
        d4FourthLordSign: d4.planets[SIGN_LORD[(d4.lagnaSignIndex + 3) % 12]]?.signName ?? '—',
        natalFourthLord: natal4thLord,
        natalFourthLordDignity: natal4thObj?.dignity ?? 'Neutral',
        elementCounts,
        lightestElement,
        homeBalanceTip: ELEMENT_HOME_TIPS[lightestElement],
      }
    : null;

  // 3. Vastu Purusha Seasonal Head Rotation (Shilpa Ratna / Mayamata)
  const transitSun = transitPlanets?.find((t) => t.id === 'Sun');
  const sunSignIdx =
    transitSun && transitSun.signIndex >= 0 && transitSun.signIndex <= 11
      ? transitSun.signIndex
      : estimateSiderealSunSignIndex(referenceDateIso);
  const sunSignName = RASHI_VASTU_MAP[sunSignIdx].signName;

  let headRotation: VastuPurushaHeadRotation;
  if (sunSignIdx === 11 || sunSignIdx === 0 || sunSignIdx === 1) {
    headRotation = {
      sunSignName,
      seasonLabel: 'Spring (Pisces–Taurus)',
      headDirection: 'East',
      feetDirection: 'West',
      note: 'Traditional new-build excavation reference places Vastu Purusha’s head in the East during spring months.',
    };
  } else if (sunSignIdx === 2 || sunSignIdx === 3 || sunSignIdx === 4) {
    headRotation = {
      sunSignName,
      seasonLabel: 'Summer / Monsoon (Gemini–Leo)',
      headDirection: 'South',
      feetDirection: 'North',
      note: 'Traditional texts orient Vastu Purusha’s head South during Gemini–Leo; reference only for new construction.',
    };
  } else if (sunSignIdx === 5 || sunSignIdx === 6 || sunSignIdx === 7) {
    headRotation = {
      sunSignName,
      seasonLabel: 'Autumn (Virgo–Scorpio)',
      headDirection: 'West',
      feetDirection: 'East',
      note: 'Classical autumn rotation faces the head West; existing homes need zero structural adjustment.',
    };
  } else {
    headRotation = {
      sunSignName,
      seasonLabel: 'Winter (Sagittarius–Aquarius)',
      headDirection: 'North',
      feetDirection: 'South',
      note: 'Classical winter rotation faces the head North during Sagittarius–Aquarius solar transit.',
    };
  }

  // 4. Shadbala Dig Bala Winners & Weekday Disha Shoola
  const digBalaWinners = [...(calcResult.phase2.shadbala ?? [])]
    .sort((a, b) => b.digBala - a.digBala)
    .slice(0, 2)
    .map((row) => ({
      planet: row.planet,
      digBala: Number(row.digBala.toFixed(1)),
      zone: PLANET_VASTU_ZONE[row.planet].zone,
      zoneLabel: PLANET_VASTU_ZONE[row.planet].label,
    }));

  const [y, m, d] = referenceDateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dishaMap: Record<number, { dir: 'East' | 'South' | 'West' | 'North'; tip: string }> = {
    0: { dir: 'West', tip: 'Traditional Disha Shoola advises mindful preparation before non-essential West travel.' },
    1: { dir: 'East', tip: 'Traditional Disha Shoola suggests calm planning for long Eastbound departures.' },
    2: { dir: 'North', tip: 'Traditional Disha Shoola cautions rushing Northbound departures without clear planning.' },
    3: { dir: 'North', tip: 'Traditional Disha Shoola favors double-checking Northbound logistics before leaving.' },
    4: { dir: 'South', tip: 'Traditional Disha Shoola advises unhurried prep for long Southbound journeys.' },
    5: { dir: 'West', tip: 'Traditional Disha Shoola notes mindful pacing for Westbound travel.' },
    6: { dir: 'East', tip: 'Traditional Disha Shoola advises checking routes ahead before Eastbound trips.' },
  };
  const shoola = dishaMap[dow] ?? dishaMap[0];

  const digBalaDishaShoola: DigBalaDishaShoolaReport = {
    digBalaWinners,
    weekdayName: weekdayNames[dow] ?? 'Today',
    dishaShoolaDirection: shoola.dir,
    travelNote: `${shoola.tip} (Reference only — never overrides safety, work, or emergency travel.)`,
  };

  // 5. Synthesized Top-5 Astro-Vastu Action Checklist
  const checklist: AstroVastuChecklistItem[] = [];
  if (safetyOverrideActive) {
    checklist.push({
      id: 'chk-safety',
      priority: 'Safety First',
      zone: null,
      title: 'Resolve flagged life-safety items before Vastu adjustments',
      action: 'Clear fire exits, verify kitchen exhaust/ventilation, and separate water from electrical panels first.',
    });
  }
  const md = diagnostics.dashaCompass[0];
  if (md) {
    checklist.push({
      id: 'chk-dasha',
      priority: 'Active Dasha',
      zone: md.naturalZone,
      title: `Keep ${md.lord} Mahadasha zone (${md.naturalZone}) clear & bright`,
      action: md.habit,
    });
  }
  const topHit = diagnostics.hitTheoryFindings[0];
  if (topHit) {
    checklist.push({
      id: 'chk-hit',
      priority: 'Hit Theory',
      zone: topHit.zone,
      title: `Mindful care for ${topHit.planet} → ${topHit.zone}`,
      action: topHit.guidance,
    });
  }
  const firstImbalanced = markerEvaluations.find((m) => m.directionalVerdict === 'Imbalanced');
  if (firstImbalanced) {
    checklist.push({
      id: `chk-imb-${firstImbalanced.id}`,
      priority: 'Zone Balance',
      zone: firstImbalanced.zone8,
      title: `Balance ${firstImbalanced.label} (${firstImbalanced.zone16})`,
      action: `Apply Tier 1–2 non-structural cleanliness, ventilation, and lighting balance in ${firstImbalanced.zoneName}—no demolition.`,
    });
  }
  checklist.push({
    id: 'chk-element',
    priority: 'Elemental',
    zone: lightestElement === 'Fire' ? 'SE' : lightestElement === 'Earth' ? 'SW' : lightestElement === 'Air' ? 'NW' : 'NE',
    title: `Gently support ${lightestElement} (lightest natal element)`,
    action: ELEMENT_HOME_TIPS[lightestElement],
  });

  return {
    liveTransits,
    d4Harmony,
    headRotation,
    digBalaDishaShoola,
    top5Checklist: checklist.slice(0, 5),
  };
}
