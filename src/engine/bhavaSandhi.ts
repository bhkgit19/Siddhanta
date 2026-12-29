import type {
  BhavaCusp,
  BhavaSandhiBand,
  BhavaSandhiReport,
  BhavaSandhiRow,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';

function circularDistDeg(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 360) + 360) % 360);
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Computes classical Bhava Sandhi (house-boundary proximity) penalties for every planet.
 * Planets lying close to a Bhava boundary (sandhi) deliver house results less cleanly
 * and are more sensitive to small birth-time errors (BPHS / Phaladeepika standard).
 */
export function computeBhavaSandhiReport(
  planets: PlanetPosition[],
  bhavaCusps: BhavaCusp[],
): BhavaSandhiReport {
  const rows: BhavaSandhiRow[] = planets.map((p) => {
    let minBoundaryDist = 180;
    let nearestBoundaryHouse = p.bhavaChalitHouse || p.wholeSignHouse;
    let nearestBoundaryEdge: 'start' | 'end' = 'start';

    let minCuspDist = 180;
    let nearestCuspHouse = p.bhavaChalitHouse || p.wholeSignHouse;

    for (const c of bhavaCusps) {
      const dStart = circularDistDeg(p.longitude, c.startBoundary);
      if (dStart < minBoundaryDist) {
        minBoundaryDist = dStart;
        nearestBoundaryHouse = c.houseNumber;
        nearestBoundaryEdge = 'start';
      }
      const dEnd = circularDistDeg(p.longitude, c.endBoundary);
      if (dEnd < minBoundaryDist) {
        minBoundaryDist = dEnd;
        nearestBoundaryHouse = c.houseNumber;
        nearestBoundaryEdge = 'end';
      }
      const dCenter = circularDistDeg(p.longitude, c.cuspLongitude);
      if (dCenter < minCuspDist) {
        minCuspDist = dCenter;
        nearestCuspHouse = c.houseNumber;
      }
    }

    // Fallback when bhavaCusps are empty: use Whole Sign 0°/30° boundaries
    if (bhavaCusps.length === 0) {
      const deg = p.degreeInSign;
      const dStart = deg;
      const dEnd = 30 - deg;
      minBoundaryDist = Math.min(dStart, dEnd);
      nearestBoundaryEdge = dStart <= dEnd ? 'start' : 'end';
      nearestBoundaryHouse = p.wholeSignHouse;
      minCuspDist = Math.abs(deg - 15);
      nearestCuspHouse = p.wholeSignHouse;
    }

    let band: BhavaSandhiBand;
    let deliveryFactor: number;
    let penaltyPoints: number;
    let note: string;

    if (minBoundaryDist <= 0.5) {
      band = 'Deep Sandhi';
      deliveryFactor = 0.72;
      penaltyPoints = -8;
      note = `Deep Bhava Sandhi (${minBoundaryDist.toFixed(2)}° from H${nearestBoundaryHouse} ${nearestBoundaryEdge} edge) — results manifest dimly or require extra effort.`;
    } else if (minBoundaryDist <= 1.5) {
      band = 'Sandhi';
      deliveryFactor = 0.84;
      penaltyPoints = -5;
      note = `Bhava Sandhi (${minBoundaryDist.toFixed(2)}° from H${nearestBoundaryHouse} ${nearestBoundaryEdge} edge) — moderate cusp-boundary dilution.`;
    } else if (minBoundaryDist <= 3.0) {
      band = 'Near Boundary';
      deliveryFactor = 0.93;
      penaltyPoints = -2;
      note = `Approaching H${nearestBoundaryHouse} ${nearestBoundaryEdge} boundary (${minBoundaryDist.toFixed(2)}°) — minor delivery softening.`;
    } else {
      band = 'Clear';
      deliveryFactor = 1.0;
      penaltyPoints = 0;
      note = `Clear of Bhava Sandhi (${minBoundaryDist.toFixed(2)}° from nearest edge; ${minCuspDist.toFixed(2)}° from H${nearestCuspHouse} center).`;
    }

    return {
      planet: p.id,
      houseNumber: p.bhavaChalitHouse || p.wholeSignHouse,
      distanceToBoundaryDeg: Number(minBoundaryDist.toFixed(2)),
      distanceToCuspCenterDeg: Number(minCuspDist.toFixed(2)),
      nearestBoundaryHouse,
      nearestBoundaryEdge,
      band,
      isSandhi: minBoundaryDist <= 1.5,
      deliveryFactor,
      penaltyPoints,
      note,
    };
  });

  const byPlanet = {} as Record<PlanetId, BhavaSandhiRow>;
  const affectedPlanets: PlanetId[] = [];
  for (const r of rows) {
    byPlanet[r.planet] = r;
    if (r.isSandhi) affectedPlanets.push(r.planet);
  }

  return {
    rows,
    byPlanet,
    affectedPlanets,
    sandhiCount: affectedPlanets.length,
    thresholdDeg: 1.5,
    summary:
      affectedPlanets.length === 0
        ? 'No planets lie within 1.5° Bhava Sandhi — all planets deliver clean house strength.'
        : `${affectedPlanets.length} planet${affectedPlanets.length === 1 ? '' : 's'} in Bhava Sandhi (≤1.5° of house edge): ${affectedPlanets.join(', ')}. Delivery factors are damped in verdict & scanner scoring.`,
    citation: 'BPHS Bhava Sandhi principles & Phaladeepika Ch. 20 (cusp-proximity delivery attenuation)',
  };
}
