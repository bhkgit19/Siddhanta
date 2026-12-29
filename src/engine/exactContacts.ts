import type {
  DashaPatiGocharaTrigger,
  DashaPeriod,
  DashaSandhiChidraFlag,
  ExactTransitContact,
  PlanetId,
  PlanetPosition,
  TriplePassSummary,
} from '../shared/types.ts';
import {
  SIGNS,
  getNakshatraInfo,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';

export interface EphemerisBodyState {
  lon: number; // 0..360 sidereal longitude
  speedLon: number; // deg/day
}

export type PlanetStateEvaluator = (jdUt: number, planet: PlanetId) => EphemerisBodyState;

export interface ExactContactTargetPoint {
  label: string;
  longitudeDeg: number;
  aspectAnglesDeg: number[]; // e.g. [0, 120, 180, 240] for Jupiter, [0, 60, 180, 270] for Saturn
}

/**
 * Signed angular difference in (-180, +180] from reference angle to target angle.
 */
export function signedAngleDiff(angleDeg: number, targetDeg: number): number {
  let d = ((angleDeg - targetDeg) % 360 + 540) % 360 - 180;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Convert Julian Day UT to UTC ISO string (seconds precision).
 */
export function jdUtToIso(jdUt: number): string {
  const ms = Math.round((jdUt - 2440587.5) * 86400000);
  return new Date(ms).toISOString();
}

/**
 * Bisection root-finder for an angular crossing f(jd) = signedAngleDiff(lon(jd), targetDeg) = 0
 * over [jdA, jdB] where f(jdA) and f(jdB) straddle 0 across the short arc (< 45°).
 */
function bisectLongitudeCrossing(
  evalPlanet: PlanetStateEvaluator,
  planet: PlanetId,
  targetDeg: number,
  jdA: number,
  jdB: number,
  iterations = 24,
): number {
  let lo = jdA;
  let hi = jdB;
  let fLo = signedAngleDiff(evalPlanet(lo, planet).lon, targetDeg);
  for (let i = 0; i < iterations; i++) {
    const mid = 0.5 * (lo + hi);
    const fMid = signedAngleDiff(evalPlanet(mid, planet).lon, targetDeg);
    if (Math.abs(fMid) < 1e-5) return mid;
    if ((fLo <= 0 && fMid <= 0) || (fLo >= 0 && fMid >= 0)) {
      lo = mid;
      fLo = fMid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Bisection root-finder for a planetary station (speedLon == 0) over [jdA, jdB].
 */
function bisectStation(
  evalPlanet: PlanetStateEvaluator,
  planet: PlanetId,
  jdA: number,
  jdB: number,
  iterations = 24,
): number {
  let lo = jdA;
  let hi = jdB;
  let sLo = evalPlanet(lo, planet).speedLon;
  for (let i = 0; i < iterations; i++) {
    const mid = 0.5 * (lo + hi);
    const sMid = evalPlanet(mid, planet).speedLon;
    if (Math.abs(sMid) < 1e-6) return mid;
    if ((sLo <= 0 && sMid <= 0) || (sLo >= 0 && sMid >= 0)) {
      lo = mid;
      sLo = sMid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Generalize Tajika applying/separating weighting to Gochara transits:
 * - Applying contacts (reducing orb toward exactness) carry higher predictive potency (1.0 .. 1.25).
 * - Exact stationary/tight contacts carry peak potency (1.30).
 * - Separating contacts decay smoothly with orb (0.55 .. 0.85).
 */
export function evaluateGocharaApplyingWeight(
  transitLon: number,
  transitSpeedDegPerDay: number,
  targetLon: number,
  aspectAngleDeg = 0,
): {
  orbDeg: number;
  motionState: 'Applying' | 'Exact' | 'Separating' | 'Stationary';
  weight: number;
} {
  const exactTarget = normalizeDegrees(targetLon + aspectAngleDeg);
  const diff = signedAngleDiff(transitLon, exactTarget); // negative means before target in zodiac order
  const orb = Math.abs(diff);

  if (Math.abs(transitSpeedDegPerDay) < 0.008 && orb <= 3.5) {
    return { orbDeg: Number(orb.toFixed(3)), motionState: 'Stationary', weight: 1.32 };
  }
  if (orb <= 0.35) {
    return { orbDeg: Number(orb.toFixed(3)), motionState: 'Exact', weight: 1.28 };
  }

  // If diff < 0 and speed > 0 -> approaching target; if diff > 0 and speed < 0 -> approaching in retrograde
  const isApplying = (diff < 0 && transitSpeedDegPerDay > 0) || (diff > 0 && transitSpeedDegPerDay < 0);
  if (isApplying) {
    const closeness = Math.max(0, 1 - orb / 12);
    return {
      orbDeg: Number(orb.toFixed(3)),
      motionState: 'Applying',
      weight: Number((0.95 + closeness * 0.3).toFixed(3)),
    };
  }
  const decay = Math.max(0, 1 - orb / 12);
  return {
    orbDeg: Number(orb.toFixed(3)),
    motionState: 'Separating',
    weight: Number((0.52 + decay * 0.33).toFixed(3)),
  };
}

/**
 * Classical Parashari full-aspect offsets from a transiting planet's longitude.
 */
export function getParashariAspectAnglesForPlanet(planet: PlanetId): number[] {
  if (planet === 'Jupiter') return [0, 120, 180, 240];
  if (planet === 'Saturn') return [0, 60, 180, 270];
  if (planet === 'Mars') return [0, 90, 180, 210];
  if (planet === 'Rahu' || planet === 'Ketu') return [0, 120, 180, 240];
  return [0, 180];
}

function aspectLabel(angleDeg: number): string {
  if (angleDeg === 0) return 'Conjunction (0°)';
  if (angleDeg === 60) return '3rd Aspect (60°)';
  if (angleDeg === 90) return '4th Aspect (90°)';
  if (angleDeg === 120) return '5th Aspect (120°)';
  if (angleDeg === 180) return '7th Aspect (180°)';
  if (angleDeg === 210) return '8th Aspect (210°)';
  if (angleDeg === 240) return '9th Aspect (240°)';
  if (angleDeg === 270) return '10th Aspect (270°)';
  return `${angleDeg}° Aspect`;
}

/**
 * Root-find exact UTC timestamps over [startJd, endJd] for:
 *  1) Sign ingresses (every 30° boundary)
 *  2) Retrograde / Direct stations (speedLon == 0)
 *  3) Nakshatra crossings (every 13°20' boundary) for slow movers & active dasha lords
 *  4) Exact Gochara conjunctions & full Parashari aspects over key natal points / domain cusps
 * Also groups outer-planet retrograde multi-passes (e.g., Direct -> Retro -> Direct) into TriplePassSummary[].
 */
export function findExactTransitContacts(params: {
  startJd: number;
  endJd: number;
  planets: PlanetId[];
  targets: ExactContactTargetPoint[];
  evalPlanet: PlanetStateEvaluator;
  stepDays?: number;
  includeNakshatraCrossings?: boolean;
}): {
  contacts: ExactTransitContact[];
  triplePasses: TriplePassSummary[];
} {
  const {
    startJd,
    endJd,
    planets,
    targets,
    evalPlanet,
    stepDays = 5,
    includeNakshatraCrossings = true,
  } = params;

  const contacts: ExactTransitContact[] = [];
  const NAK_SPAN = 360 / 27; // 13.333333°

  // Group key for triple-pass tracking: `${planet}|${targetLabel}|${aspectAngle}`
  const passGroups = new Map<string, ExactTransitContact[]>();

  for (const planet of planets) {
    // Use finer stepping for faster planets so we never skip over a short retrograde loop
    const pStep =
      planet === 'Moon'
        ? 0.5
        : planet === 'Mercury' || planet === 'Venus' || planet === 'Sun'
          ? Math.min(stepDays, 2)
          : planet === 'Mars'
            ? Math.min(stepDays, 3)
            : stepDays;

    const aspectAngles = getParashariAspectAnglesForPlanet(planet);

    let prevJd = startJd;
    let prevState = evalPlanet(prevJd, planet);

    for (let jd = startJd + pStep; jd <= endJd + 1e-6; jd += pStep) {
      const curJd = Math.min(jd, endJd);
      const curState = evalPlanet(curJd, planet);

      // 1. Retrograde / Direct Station (exclude Sun, Moon, Rahu/Ketu mean)
      if (
        planet !== 'Sun' &&
        planet !== 'Moon' &&
        planet !== 'Rahu' &&
        planet !== 'Ketu' &&
        ((prevState.speedLon > 0 && curState.speedLon < 0) ||
          (prevState.speedLon < 0 && curState.speedLon > 0))
      ) {
        const rootJd = bisectStation(evalPlanet, planet, prevJd, curJd);
        const st = evalPlanet(rootJd, planet);
        const isRetroStation = prevState.speedLon > 0 && curState.speedLon < 0;
        const signIndex = Math.floor(normalizeDegrees(st.lon) / 30) % 12;
        const nak = getNakshatraInfo(st.lon);
        const iso = jdUtToIso(rootJd);
        contacts.push({
          id: `st_${planet}_${iso.slice(0, 10)}_${isRetroStation ? 'rx' : 'dir'}`,
          kind: isRetroStation ? 'Retrograde Station' : 'Direct Station',
          planet,
          timestampUtcIso: iso,
          dateIso: iso.slice(0, 10),
          targetLabel: `${SIGNS[signIndex].english} ${(st.lon % 30).toFixed(1)}°`,
          transitLongitudeDeg: Number(normalizeDegrees(st.lon).toFixed(4)),
          signName: SIGNS[signIndex].english,
          nakshatraName: nak.nakshatraName,
          motionState: 'Stationary',
          speedDegPerDay: Number(st.speedLon.toFixed(5)),
          isRetrograde: isRetroStation,
          weight: 1.32,
          note: `${planet} stations ${isRetroStation ? 'Retrograde' : 'Direct'} at ${(st.lon % 30).toFixed(2)}° ${SIGNS[signIndex].english} (${nak.nakshatraName})`,
        });
      }

      // 2. Sign Ingresses (check 30° boundaries between prevState.lon and curState.lon)
      const prevSign = Math.floor(normalizeDegrees(prevState.lon) / 30) % 12;
      const curSign = Math.floor(normalizeDegrees(curState.lon) / 30) % 12;
      if (prevSign !== curSign) {
        const delta = signedAngleDiff(curState.lon, prevState.lon);
        const boundaryDeg =
          delta >= 0
            ? (curSign * 30) % 360
            : (prevSign * 30) % 360;
        if (Math.abs(delta) < 40) {
          const rootJd = bisectLongitudeCrossing(evalPlanet, planet, boundaryDeg, prevJd, curJd);
          const st = evalPlanet(rootJd, planet);
          const enteredSign = curSign;
          const nak = getNakshatraInfo(normalizeDegrees(st.lon + (delta >= 0 ? 0.01 : -0.01)));
          const iso = jdUtToIso(rootJd);
          contacts.push({
            id: `ing_${planet}_${enteredSign}_${iso.slice(0, 10)}`,
            kind: 'Sign Ingress',
            planet,
            timestampUtcIso: iso,
            dateIso: iso.slice(0, 10),
            targetLabel: `Enters ${SIGNS[enteredSign].english}`,
            targetLongitudeDeg: boundaryDeg,
            transitLongitudeDeg: Number(normalizeDegrees(st.lon).toFixed(4)),
            signName: SIGNS[enteredSign].english,
            nakshatraName: nak.nakshatraName,
            motionState: 'Exact',
            speedDegPerDay: Number(st.speedLon.toFixed(4)),
            isRetrograde: st.speedLon < 0,
            weight: 1.18,
            note: `${planet} ${st.speedLon < 0 ? 'retrogrades into' : 'ingresses'} ${SIGNS[enteredSign].english} (${iso.slice(0, 16).replace('T', ' ')} UTC)`,
          });
        }
      }

      // 3. Nakshatra Crossings (for slow movers & active dasha lords)
      if (includeNakshatraCrossings) {
        const prevNakIdx = Math.floor(normalizeDegrees(prevState.lon) / NAK_SPAN) % 27;
        const curNakIdx = Math.floor(normalizeDegrees(curState.lon) / NAK_SPAN) % 27;
        if (prevNakIdx !== curNakIdx) {
          const delta = signedAngleDiff(curState.lon, prevState.lon);
          if (Math.abs(delta) < 20) {
            const boundaryDeg = normalizeDegrees(
              (delta >= 0 ? curNakIdx : prevNakIdx) * NAK_SPAN,
            );
            const rootJd = bisectLongitudeCrossing(evalPlanet, planet, boundaryDeg, prevJd, curJd);
            const st = evalPlanet(rootJd, planet);
            const enteredLon = normalizeDegrees(st.lon + (delta >= 0 ? 0.01 : -0.01));
            const nak = getNakshatraInfo(enteredLon);
            const signIndex = Math.floor(enteredLon / 30) % 12;
            const iso = jdUtToIso(rootJd);
            contacts.push({
              id: `nak_${planet}_${curNakIdx}_${iso.slice(0, 10)}`,
              kind: 'Nakshatra Crossing',
              planet,
              timestampUtcIso: iso,
              dateIso: iso.slice(0, 10),
              targetLabel: `Enters ${nak.nakshatraName} (${nak.nakshatraLord})`,
              targetLongitudeDeg: Number(boundaryDeg.toFixed(4)),
              transitLongitudeDeg: Number(normalizeDegrees(st.lon).toFixed(4)),
              signName: SIGNS[signIndex].english,
              nakshatraName: nak.nakshatraName,
              motionState: 'Exact',
              speedDegPerDay: Number(st.speedLon.toFixed(4)),
              isRetrograde: st.speedLon < 0,
              weight: 1.1,
              note: `${planet} crosses into ${nak.nakshatraName} (lord ${nak.nakshatraLord})`,
            });
          }
        }
      }

      // 4. Exact Conjunctions & Parashari Aspects over Natal Points / Cusp Longitudes
      for (const target of targets) {
        const activeAngles = target.aspectAnglesDeg.length > 0
          ? target.aspectAnglesDeg.filter((a) => aspectAngles.includes(a))
          : aspectAngles;
        for (const aspAngle of activeAngles) {
          // A transiting planet aspects targetLon when normalizeDegrees(targetLon - transitLon) == aspAngle
          // <=> transitLon == normalizeDegrees(targetLon - aspAngle)
          const requiredTransitLon = normalizeDegrees(target.longitudeDeg - aspAngle);
          const dPrev = signedAngleDiff(prevState.lon, requiredTransitLon);
          const dCur = signedAngleDiff(curState.lon, requiredTransitLon);
          // Crossing across 0 on the short arc (avoid ±180° wrap false triggers)
          if (
            Math.abs(dPrev) < 25 &&
            Math.abs(dCur) < 25 &&
            ((dPrev <= 0 && dCur >= 0) || (dPrev >= 0 && dCur <= 0)) &&
            Math.abs(dCur - dPrev) > 1e-6
          ) {
            const rootJd = bisectLongitudeCrossing(
              evalPlanet,
              planet,
              requiredTransitLon,
              prevJd,
              curJd,
            );
            const st = evalPlanet(rootJd, planet);
            const signIndex = Math.floor(normalizeDegrees(st.lon) / 30) % 12;
            const nak = getNakshatraInfo(st.lon);
            const iso = jdUtToIso(rootJd);
            const isConj = aspAngle === 0;
            const contact: ExactTransitContact = {
              id: `asp_${planet}_${target.label.replace(/\W+/g, '_')}_${aspAngle}_${iso.slice(0, 10)}`,
              kind: isConj ? 'Exact Conjunction' : 'Exact Aspect',
              planet,
              timestampUtcIso: iso,
              dateIso: iso.slice(0, 10),
              targetLabel: target.label,
              targetLongitudeDeg: Number(target.longitudeDeg.toFixed(4)),
              transitLongitudeDeg: Number(normalizeDegrees(st.lon).toFixed(4)),
              aspectAngleDeg: aspAngle,
              signName: SIGNS[signIndex].english,
              nakshatraName: nak.nakshatraName,
              motionState: 'Exact',
              speedDegPerDay: Number(st.speedLon.toFixed(4)),
              isRetrograde: st.speedLon < 0,
              weight: isConj ? 1.28 : 1.2,
              note: `${planet}${st.speedLon < 0 ? ' (R)' : ''} exact ${aspectLabel(aspAngle)} to ${target.label}`,
            };
            contacts.push(contact);

            const groupKey = `${planet}|${target.label}|${aspAngle}`;
            const list = passGroups.get(groupKey) ?? [];
            list.push(contact);
            passGroups.set(groupKey, list);
          }
        }
      }

      prevJd = curJd;
      prevState = curState;
    }
  }

  // Annotate multi-pass (especially retrograde triple-pass) contacts
  const triplePasses: TriplePassSummary[] = [];
  for (const [key, list] of passGroups.entries()) {
    list.sort((a, b) => a.timestampUtcIso.localeCompare(b.timestampUtcIso));
    // Deduplicate near-identical timestamps (< 2 days apart)
    const deduped: ExactTransitContact[] = [];
    for (const item of list) {
      const last = deduped[deduped.length - 1];
      if (
        last &&
        Math.abs(Date.parse(item.timestampUtcIso) - Date.parse(last.timestampUtcIso)) <
          2 * 86400000
      ) {
        continue;
      }
      deduped.push(item);
    }

    if (deduped.length >= 2) {
      const [planetStr, targetLabel, aspStr] = key.split('|');
      const aspDeg = Number(aspStr);
      deduped.forEach((c, idx) => {
        c.passIndex = idx + 1;
        c.totalPasses = deduped.length;
        c.note = `${c.note} [Pass ${idx + 1}/${deduped.length}]`;
      });

      triplePasses.push({
        planet: planetStr as PlanetId,
        targetLabel,
        aspectLabel: aspectLabel(aspDeg),
        passes: deduped.map((c, idx) => ({
          passNumber: idx + 1,
          dateIso: c.dateIso,
          timestampUtcIso: c.timestampUtcIso,
          isRetrograde: c.isRetrograde,
        })),
        summary: `${planetStr} makes ${deduped.length} exact passes (${aspectLabel(aspDeg)}) across ${targetLabel}: ${deduped
          .map((c, i) => `P${i + 1} ${c.dateIso}${c.isRetrograde ? ' Rx' : ''}`)
          .join(' → ')}`,
      });
    }
  }

  contacts.sort((a, b) => a.timestampUtcIso.localeCompare(b.timestampUtcIso));
  return { contacts, triplePasses };
}

/**
 * Evaluate explicit Dasha-pati Gochara & Nakshatra Activation triggers on a given date:
 *  - Active MD / AD / PD lord transiting its own natal nakshatra or own natal sign
 *  - Active MD / AD / PD lord transiting or aspecting the target bhava
 *  - Slow movers (Jupiter, Saturn, Rahu, Ketu) transiting the active MD/AD lord's natal nakshatra
 *    or transiting the natal Moon's nakshatra
 */
export function evaluateDashaPatiGochara(params: {
  natalPlanets: PlanetPosition[];
  natalLagnaSignIndex: number;
  targetHouse: number;
  dashaLords: { md: PlanetId | null; ad: PlanetId | null; pd: PlanetId | null };
  transitPositions: Record<PlanetId, { lon: number; speedLon: number }>;
}): {
  triggers: DashaPatiGocharaTrigger[];
  netScoreDelta: number;
} {
  const { natalPlanets, natalLagnaSignIndex, targetHouse, dashaLords, transitPositions } = params;
  const natalById = new Map(natalPlanets.map((p) => [p.id, p]));
  const natalMoon = natalById.get('Moon');
  const targetSignIndex = (natalLagnaSignIndex + targetHouse - 1) % 12;

  const triggers: DashaPatiGocharaTrigger[] = [];
  let delta = 0;

  const levels: Array<{ level: 'MD' | 'AD' | 'PD'; lord: PlanetId | null; weight: number }> = [
    { level: 'MD', lord: dashaLords.md, weight: 1.0 },
    { level: 'AD', lord: dashaLords.ad, weight: 0.85 },
    { level: 'PD', lord: dashaLords.pd, weight: 0.65 },
  ];

  const seenKeys = new Set<string>();
  const addTrigger = (t: DashaPatiGocharaTrigger, scoreImpact: number) => {
    const key = `${t.dashaLevel}|${t.lord}|${t.triggerKind}|${t.transitingPlanet}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    triggers.push(t);
    delta += scoreImpact;
  };

  for (const { level, lord, weight } of levels) {
    if (!lord) continue;
    const natalLord = natalById.get(lord);
    const transitLord = transitPositions[lord];
    if (!natalLord || !transitLord) continue;

    const tSign = Math.floor(normalizeDegrees(transitLord.lon) / 30) % 12;
    const tNak = getNakshatraInfo(transitLord.lon);
    const isMalefic = lord === 'Saturn' || lord === 'Rahu' || lord === 'Ketu' || lord === 'Mars';

    // 1. Transiting own natal nakshatra
    if (tNak.nakshatraIndex === natalLord.nakshatraIndex) {
      addTrigger(
        {
          dashaLevel: level,
          lord,
          triggerKind: 'Own Natal Nakshatra',
          transitingPlanet: lord,
          polarity: 'Supportive',
          note: `${level} lord ${lord} transits its own natal nakshatra (${natalLord.nakshatraName}), sensitizing its full dasha promise.`,
        },
        Math.round(6 * weight),
      );
    } else if (tSign === natalLord.signIndex) {
      // 2. Transiting own natal sign
      addTrigger(
        {
          dashaLevel: level,
          lord,
          triggerKind: 'Own Natal Sign',
          transitingPlanet: lord,
          polarity: 'Supportive',
          note: `${level} lord ${lord} returns to its natal sign (${natalLord.signName}), reinforcing its natal house results.`,
        },
        Math.round(4 * weight),
      );
    }

    // 3. Transiting target bhava
    if (tSign === targetSignIndex) {
      const polarity: DashaPatiGocharaTrigger['polarity'] =
        lord === 'Jupiter' || lord === 'Venus' || lord === 'Mercury' || lord === 'Moon'
          ? 'Supportive'
          : 'Intense';
      addTrigger(
        {
          dashaLevel: level,
          lord,
          triggerKind: 'Target Bhava Transit',
          transitingPlanet: lord,
          polarity,
          note: `${level} lord ${lord} directly transits H${targetHouse} (${SIGNS[targetSignIndex].english}).`,
        },
        Math.round((polarity === 'Supportive' ? 7 : 4) * weight),
      );
    } else {
      // 4. Aspecting target bhava by Parashari sign aspect
      const distFromTransit = getWholeSignHouse(targetSignIndex, tSign);
      const hitsAspect =
        distFromTransit === 7 ||
        (lord === 'Jupiter' && (distFromTransit === 5 || distFromTransit === 9)) ||
        (lord === 'Saturn' && (distFromTransit === 3 || distFromTransit === 10)) ||
        (lord === 'Mars' && (distFromTransit === 4 || distFromTransit === 8)) ||
        ((lord === 'Rahu' || lord === 'Ketu') && (distFromTransit === 5 || distFromTransit === 9));
      if (hitsAspect) {
        addTrigger(
          {
            dashaLevel: level,
            lord,
            triggerKind: 'Target Bhava Aspect',
            transitingPlanet: lord,
            polarity: isMalefic ? 'Intense' : 'Supportive',
            note: `${level} lord ${lord} casts its ${distFromTransit}th Parashari aspect onto H${targetHouse} (${SIGNS[targetSignIndex].english}).`,
          },
          Math.round((isMalefic ? 2 : 5) * weight),
        );
      }
    }

    // 5. Slow movers transiting the MD/AD lord's natal nakshatra
    if (level === 'MD' || level === 'AD') {
      const slowMovers: PlanetId[] = ['Jupiter', 'Saturn', 'Rahu', 'Ketu'];
      for (const sm of slowMovers) {
        if (sm === lord) continue;
        const smPos = transitPositions[sm];
        if (!smPos) continue;
        const smNak = getNakshatraInfo(smPos.lon);
        if (smNak.nakshatraIndex === natalLord.nakshatraIndex) {
          const isJupiter = sm === 'Jupiter';
          addTrigger(
            {
              dashaLevel: level,
              lord,
              triggerKind: 'Slow Mover on Dasha Lord Nakshatra',
              transitingPlanet: sm,
              polarity: isJupiter ? 'Supportive' : 'Friction',
              note: `Transit ${sm} activates ${level} lord ${lord}'s natal nakshatra (${natalLord.nakshatraName}).`,
            },
            isJupiter ? Math.round(6 * weight) : Math.round(-4 * weight),
          );
        }
      }
    }
  }

  // 6. Slow movers transiting natal Moon's nakshatra (Janma Tara activation)
  if (natalMoon) {
    const slowMovers: PlanetId[] = ['Jupiter', 'Saturn', 'Rahu', 'Ketu'];
    for (const sm of slowMovers) {
      const smPos = transitPositions[sm];
      if (!smPos) continue;
      const smNak = getNakshatraInfo(smPos.lon);
      if (smNak.nakshatraIndex === natalMoon.nakshatraIndex) {
        const isJupiter = sm === 'Jupiter';
        addTrigger(
          {
            dashaLevel: 'MD',
            lord: dashaLords.md ?? 'Moon',
            triggerKind: 'Slow Mover on Natal Moon Nakshatra',
            transitingPlanet: sm,
            polarity: isJupiter ? 'Supportive' : 'Friction',
            note: `Transit ${sm} passes over natal Moon's Janma Nakshatra (${natalMoon.nakshatraName})${isJupiter ? ' — expansion & protection' : ' — intense emotional/structural test'}.`,
          },
          isJupiter ? 5 : -5,
        );
      }
    }
  }

  return {
    triggers,
    netScoreDelta: Math.max(-14, Math.min(18, delta)),
  };
}

/**
 * Detect Dasha Sandhi (junction between two Mahadashas or Antardashas) and
 * Dasha Chidra (final closing sub-segment of a Mahadasha / Antardasha, classically
 * the last ~8–10% or last Antardasha of an MD).
 * Per classical Jyotish (Phaladeepika Ch. 21), Sandhi/Chidra periods are high-variance
 * transition corridors and must NOT be presented as clean Peak Convergence windows.
 */
export function detectDashaSandhiChidra(
  activeMd: DashaPeriod | null,
  activeAd: DashaPeriod | null,
  targetDateIso: string,
): DashaSandhiChidraFlag {
  const targetMs = Date.parse(`${targetDateIso}T12:00:00Z`);
  if (!Number.isFinite(targetMs)) {
    return { isSandhiOrChidra: false, kind: null, daysToBoundary: null, note: null };
  }

  const DAY_MS = 86400000;

  if (activeMd) {
    const mdStart = activeMd.startMs ?? Date.parse(`${activeMd.startDateIso}T00:00:00Z`);
    const mdEnd = activeMd.endMs ?? Date.parse(`${activeMd.endDateIso}T23:59:59Z`);
    const mdSpanDays = Math.max(1, (mdEnd - mdStart) / DAY_MS);
    const daysSinceMdStart = (targetMs - mdStart) / DAY_MS;
    const daysUntilMdEnd = (mdEnd - targetMs) / DAY_MS;

    // MD Sandhi: within 45 days of MD start or end
    if (daysSinceMdStart >= 0 && daysSinceMdStart <= 45) {
      return {
        isSandhiOrChidra: true,
        kind: 'MD Sandhi',
        daysToBoundary: Math.round(daysSinceMdStart),
        note: `Mahadasha Sandhi (${Math.round(daysSinceMdStart)}d after ${activeMd.lord} MD onset) — transitional volatility; treat peaks as provisional.`,
      };
    }
    if (daysUntilMdEnd >= 0 && daysUntilMdEnd <= 45) {
      return {
        isSandhiOrChidra: true,
        kind: 'MD Sandhi',
        daysToBoundary: Math.round(daysUntilMdEnd),
        note: `Mahadasha Sandhi (${Math.round(daysUntilMdEnd)}d before ${activeMd.lord} MD ends) — high-variance handover zone.`,
      };
    }

    // MD Chidra: final 8% of the Mahadasha
    const fracRemaining = daysUntilMdEnd / mdSpanDays;
    if (fracRemaining >= 0 && fracRemaining <= 0.08) {
      return {
        isSandhiOrChidra: true,
        kind: 'MD Chidra',
        daysToBoundary: Math.round(daysUntilMdEnd),
        note: `Mahadasha Chidra (final ${Math.round(fracRemaining * 100)}% of ${activeMd.lord} MD, ${Math.round(daysUntilMdEnd)}d left) — closing consolidation & unpredictable turnover.`,
      };
    }
  }

  if (activeAd) {
    const adStart = activeAd.startMs ?? Date.parse(`${activeAd.startDateIso}T00:00:00Z`);
    const adEnd = activeAd.endMs ?? Date.parse(`${activeAd.endDateIso}T23:59:59Z`);
    const adSpanDays = Math.max(1, (adEnd - adStart) / DAY_MS);
    const daysSinceAdStart = (targetMs - adStart) / DAY_MS;
    const daysUntilAdEnd = (adEnd - targetMs) / DAY_MS;

    // AD Sandhi: within 14 days of AD start or end
    if (daysSinceAdStart >= 0 && daysSinceAdStart <= 14) {
      return {
        isSandhiOrChidra: true,
        kind: 'AD Sandhi',
        daysToBoundary: Math.round(daysSinceAdStart),
        note: `Antardasha Sandhi (${Math.round(daysSinceAdStart)}d into ${activeAd.lord} AD) — period shift in progress.`,
      };
    }
    if (daysUntilAdEnd >= 0 && daysUntilAdEnd <= 14) {
      return {
        isSandhiOrChidra: true,
        kind: 'AD Sandhi',
        daysToBoundary: Math.round(daysUntilAdEnd),
        note: `Antardasha Sandhi (${Math.round(daysUntilAdEnd)}d before ${activeAd.lord} AD closes) — lower confidence transition.`,
      };
    }

    // AD Chidra: final 6% of a longer Antardasha (>= 180 days)
    if (adSpanDays >= 180 && daysUntilAdEnd >= 0 && daysUntilAdEnd / adSpanDays <= 0.06) {
      return {
        isSandhiOrChidra: true,
        kind: 'AD Chidra',
        daysToBoundary: Math.round(daysUntilAdEnd),
        note: `Antardasha Chidra (final days of ${activeAd.lord} AD) — wrap-up variance before next sub-period.`,
      };
    }
  }

  return { isSandhiOrChidra: false, kind: null, daysToBoundary: null, note: null };
}
