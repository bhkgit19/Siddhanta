import type {
  AscendantInfo,
  PlanetPosition,
  SevenPlanetId,
  TajikaVarshaphalaResult,
  TithiPraveshaCrossCheck,
  TithiPraveshaResult,
} from '../shared/types.ts';
import { SIGNS, getWholeSignHouse, normalizeDegrees } from './parashari.ts';
import { WEEKDAY_LORDS } from './shadbala.ts';
import { signedAngleDiff } from './exactContacts.ts';

const TITHI_NAMES = [
  'Shukla Pratipada (1)',
  'Shukla Dwitiya (2)',
  'Shukla Tritiya (3)',
  'Shukla Chaturthi (4)',
  'Shukla Panchami (5)',
  'Shukla Shashthi (6)',
  'Shukla Saptami (7)',
  'Shukla Ashtami (8)',
  'Shukla Navami (9)',
  'Shukla Dashami (10)',
  'Shukla Ekadashi (11)',
  'Shukla Dwadashi (12)',
  'Shukla Trayodashi (13)',
  'Shukla Chaturdashi (14)',
  'Purnima (15)',
  'Krishna Pratipada (16)',
  'Krishna Dwitiya (17)',
  'Krishna Tritiya (18)',
  'Krishna Chaturthi (19)',
  'Krishna Panchami (20)',
  'Krishna Shashthi (21)',
  'Krishna Saptami (22)',
  'Krishna Ashtami (23)',
  'Krishna Navami (24)',
  'Krishna Dashami (25)',
  'Krishna Ekadashi (26)',
  'Krishna Dwadashi (27)',
  'Krishna Trayodashi (28)',
  'Krishna Chaturdashi (29)',
  'Amavasya (30)',
] as const;

const VAARA_NAMES = [
  'Sunday (Ravivaara)',
  'Monday (Somavaara)',
  'Tuesday (Mangalavaara)',
  'Wednesday (Budhavaara)',
  'Thursday (Guruvaara)',
  'Friday (Shukravaara)',
  'Saturday (Shanivaara)',
] as const;

/** Natural planetary friendships (BPHS Ch. 3) for Vaara Lord vs. Tajika Varsheshwara harmony check. */
const NATURAL_FRIENDS: Record<SevenPlanetId, Set<SevenPlanetId>> = {
  Sun: new Set(['Moon', 'Mars', 'Jupiter']),
  Moon: new Set(['Sun', 'Mercury']),
  Mars: new Set(['Sun', 'Moon', 'Jupiter']),
  Mercury: new Set(['Sun', 'Venus']),
  Jupiter: new Set(['Sun', 'Moon', 'Mars']),
  Venus: new Set(['Mercury', 'Saturn']),
  Saturn: new Set(['Mercury', 'Venus']),
};

const NATURAL_ENEMIES: Record<SevenPlanetId, Set<SevenPlanetId>> = {
  Sun: new Set(['Venus', 'Saturn']),
  Moon: new Set([]),
  Mars: new Set(['Mercury']),
  Mercury: new Set(['Moon']),
  Jupiter: new Set(['Mercury', 'Venus']),
  Venus: new Set(['Sun', 'Moon']),
  Saturn: new Set(['Sun', 'Moon', 'Mars']),
};

export function getTithiMeta(sunLon: number, moonLon: number): {
  tithiAngleDeg: number;
  tithiIndex: number; // 1..30
  tithiName: string;
} {
  const angle = normalizeDegrees(moonLon - sunLon);
  const idx = Math.min(29, Math.floor(angle / 12));
  return {
    tithiAngleDeg: Number(angle.toFixed(6)),
    tithiIndex: idx + 1,
    tithiName: TITHI_NAMES[idx],
  };
}

/**
 * Root-find the exact Julian Day UT of the Tithi Pravesha (Vedic Lunar-Solar Annual Return)
 * around `solarReturnJd`: searches the surrounding ±22 days for the exact moment when
 * `(Moon_lon - Sun_lon) mod 360 == natalTithiAngleDeg` while the Sun is in or nearest
 * to the natal solar month (Masa).
 *
 * Uses a pure callback `evalSunMoon(jdUt)` so it works seamlessly with Swiss Ephemeris and unit tests.
 */
export function findTithiPraveshaJd(params: {
  solarReturnJd: number;
  natalSunLon: number;
  natalTithiAngleDeg: number;
  evalSunMoon: (jdUt: number) => { sunLon: number; moonLon: number };
}): {
  returnJd: number;
  returnTithiAngleDeg: number;
  precisionArcsec: number;
} {
  const { solarReturnJd, natalSunLon, natalTithiAngleDeg, evalSunMoon } = params;
  const natalSolarSign = Math.floor(normalizeDegrees(natalSunLon) / 30) % 12;

  const tithiResidual = (jd: number): number => {
    const { sunLon, moonLon } = evalSunMoon(jd);
    const curAngle = normalizeDegrees(moonLon - sunLon);
    return signedAngleDiff(curAngle, natalTithiAngleDeg);
  };

  // Scan [solarReturnJd - 22, solarReturnJd + 22] in 0.5-day steps to bracket all candidate roots
  const candidates: Array<{ jd: number; sunDist: number; inNatalSolarSign: boolean }> = [];
  const step = 0.5;
  let prevJd = solarReturnJd - 22;
  let prevRes = tithiResidual(prevJd);

  for (let jd = prevJd + step; jd <= solarReturnJd + 22 + 1e-6; jd += step) {
    const curRes = tithiResidual(jd);
    // Moon moves faster than Sun (~12.2°/day), so residual crosses from negative to positive across 0°
    if (prevRes <= 0 && curRes >= 0 && Math.abs(curRes - prevRes) < 35) {
      let lo = prevJd;
      let hi = jd;
      let fLo = prevRes;
      for (let iter = 0; iter < 30; iter++) {
        const mid = 0.5 * (lo + hi);
        const fMid = tithiResidual(mid);
        if (Math.abs(fMid) < 1e-7) {
          lo = mid;
          hi = mid;
          break;
        }
        if (fLo <= 0 && fMid <= 0) {
          lo = mid;
          fLo = fMid;
        } else {
          hi = mid;
        }
      }
      const rootJd = 0.5 * (lo + hi);
      const { sunLon } = evalSunMoon(rootJd);
      const sunSign = Math.floor(normalizeDegrees(sunLon) / 30) % 12;
      const sunDist = Math.abs(signedAngleDiff(sunLon, natalSunLon));
      candidates.push({
        jd: rootJd,
        sunDist,
        inNatalSolarSign: sunSign === natalSolarSign,
      });
    }
    prevJd = jd;
    prevRes = curRes;
  }

  // Classical rule (Sanjay Rath / Traditional Jyotish): prefer the exact Tithi return occurring while Sun is
  // in the natal solar sign (Masa); if two or zero, pick the root closest to the Solar Return longitude.
  candidates.sort((a, b) => {
    if (a.inNatalSolarSign !== b.inNatalSolarSign) return a.inNatalSolarSign ? -1 : 1;
    return a.sunDist - b.sunDist;
  });

  const bestJd = candidates[0]?.jd ?? solarReturnJd;
  const finalState = evalSunMoon(bestJd);
  const returnTithiAngleDeg = normalizeDegrees(finalState.moonLon - finalState.sunLon);
  const errDeg = Math.abs(signedAngleDiff(returnTithiAngleDeg, natalTithiAngleDeg));

  return {
    returnJd: bestJd,
    returnTithiAngleDeg: Number(returnTithiAngleDeg.toFixed(6)),
    precisionArcsec: Number((errDeg * 3600).toFixed(2)),
  };
}

function classifyYearLordHarmony(
  a: SevenPlanetId,
  b: SevenPlanetId,
): 'Friendly' | 'Neutral' | 'Tense' {
  if (a === b) return 'Friendly';
  const aF = NATURAL_FRIENDS[a].has(b);
  const bF = NATURAL_FRIENDS[b].has(a);
  const aE = NATURAL_ENEMIES[a].has(b);
  const bE = NATURAL_ENEMIES[b].has(a);
  if ((aF && !bE) || (bF && !aE)) return 'Friendly';
  if (aE && bE) return 'Tense';
  if (aE || bE) return 'Tense';
  return 'Neutral';
}

/**
 * Assemble complete Tithi Pravesha result and cross-check it against Tajika Varshaphala
 * (Varsheshwara, Varsha Lagna, Muntha) for independent annual forecast agreement.
 */
export function buildTithiPraveshaReport(params: {
  varshaYear: number;
  completedYears: number;
  returnLocalFormatted: string;
  returnUtcIso: string;
  nextReturnLocalFormatted?: string;
  nextReturnUtcIso?: string;
  cycleDurationDays?: number;
  timezoneLabel: string;
  ayanamsaName: string;
  natalSunLon: number;
  natalMoonLon: number;
  natalLagnaSignIndex: number;
  returnTithiAngleDeg: number;
  precisionArcsec: number;
  vedicWeekday: number; // 0=Sun..6=Sat
  horaLord: SevenPlanetId;
  isDaytime: boolean;
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  tajika: Pick<
    TajikaVarshaphalaResult,
    'varsheshwara' | 'varshaAscendant' | 'muntha' | 'annualReport'
  >;
}): TithiPraveshaResult {
  const {
    varshaYear,
    completedYears,
    returnLocalFormatted,
    returnUtcIso,
    nextReturnLocalFormatted,
    nextReturnUtcIso,
    cycleDurationDays,
    timezoneLabel,
    ayanamsaName,
    natalSunLon,
    natalMoonLon,
    natalLagnaSignIndex,
    returnTithiAngleDeg,
    precisionArcsec,
    vedicWeekday,
    horaLord,
    isDaytime,
    ascendant,
    planets,
    tajika,
  } = params;

  const natalTithi = getTithiMeta(natalSunLon, natalMoonLon);
  const natalSolarSign = Math.floor(normalizeDegrees(natalSunLon) / 30) % 12;
  const vaaraIdx = ((vedicWeekday % 7) + 7) % 7;
  const vaaraName = VAARA_NAMES[vaaraIdx];
  const vaaraLord: SevenPlanetId = WEEKDAY_LORDS[vaaraIdx];

  const vaaraPos = planets.find((p) => p.id === vaaraLord);
  const vaaraLordHouse = vaaraPos?.wholeSignHouse ?? 1;
  const vaaraLordSign = vaaraPos?.signName ?? ascendant.signName;
  const vaaraLordDignity = vaaraPos?.dignity ?? 'Neutral';

  // Evaluate TP Year Lord (Varesha) condition
  const vaaraStrong =
    [1, 2, 4, 5, 7, 9, 10, 11].includes(vaaraLordHouse) &&
    vaaraLordDignity !== 'Debilitated' &&
    vaaraLordDignity !== 'Great Enemy';
  const vaaraDusthana = [6, 8, 12].includes(vaaraLordHouse) || vaaraLordDignity === 'Debilitated';

  const tpLagnaFromNatal = getWholeSignHouse(ascendant.signIndex, natalLagnaSignIndex);
  const tpLagnaFromTajika = getWholeSignHouse(ascendant.signIndex, tajika.varshaAscendant.signIndex);
  const tpLagnaBenefic = [1, 2, 4, 5, 7, 9, 10, 11].includes(tpLagnaFromNatal);

  const keyObservations: string[] = [
    `Year Lord (Varesha) is ${vaaraLord} (${vaaraName}), placed in TP H${vaaraLordHouse} (${vaaraLordSign}, ${vaaraLordDignity}) — ${vaaraStrong ? 'strong executive support for the year' : vaaraDusthana ? 'requires defensive pacing and deliberate restructuring' : 'moderate steady delivery'}.`,
    `Tithi Pravesha Lagna rises in ${ascendant.signName} (natal H${tpLagnaFromNatal}), spotlighting ${tpLagnaBenefic ? 'growth and visible initiative' : 'recalibration, hidden groundwork, or course-correction'}.`,
    `Hora Lord at return is ${horaLord} (${isDaytime ? 'Daytime' : 'Nighttime'} chart), flavoring daily workflow and short-term milestones.`,
  ];

  // Cross-check Tajika Varshaphala vs. Tithi Pravesha
  const yearLordHarmony = classifyYearLordHarmony(vaaraLord, tajika.varsheshwara.planet);
  const tajikaFavorable =
    tajika.muntha.quality === 'Favorable' ||
    tajika.varsheshwara.panchaVargiyaBala >= 10 ||
    tajika.annualReport.overallVerdict === 'Favorable' ||
    tajika.annualReport.overallVerdict === 'Moderately Favorable';
  const tajikaChallenging =
    tajika.muntha.quality === 'Challenging' ||
    tajika.annualReport.overallVerdict === 'Challenging';

  const sharedThemes: string[] = [];
  const divergences: string[] = [];

  if (vaaraLord === tajika.varsheshwara.planet) {
    sharedThemes.push(
      `Identical Annual Lord: ${vaaraLord} rules BOTH Tithi Pravesha (Varesha) and Tajika Varshaphala (Varsheshwara) — rare high-conviction annual lock.`,
    );
  } else if (yearLordHarmony === 'Friendly') {
    sharedThemes.push(
      `Annual lords cooperate: TP Varesha ${vaaraLord} and Tajika Varsheshwara ${tajika.varsheshwara.planet} are natural friends.`,
    );
  } else if (yearLordHarmony === 'Tense') {
    divergences.push(
      `Annual lords pull differently: TP Varesha ${vaaraLord} vs. Tajika Varsheshwara ${tajika.varsheshwara.planet} (natural tension).`,
    );
  }

  const lagnaLink =
    tpLagnaFromTajika === 1
      ? `Identical annual ascendant (${ascendant.signName})`
      : [5, 9, 4, 7, 10].includes(tpLagnaFromTajika)
        ? `TP Lagna (${ascendant.signName}) is in Kendra/Trikona (${tpLagnaFromTajika}th) from Tajika Lagna (${tajika.varshaAscendant.signName})`
        : `TP Lagna (${ascendant.signName}) falls in ${tpLagnaFromTajika}th from Tajika Lagna (${tajika.varshaAscendant.signName})`;

  if ([1, 4, 5, 7, 9, 10, 11].includes(tpLagnaFromTajika)) {
    sharedThemes.push(lagnaLink);
  } else {
    divergences.push(lagnaLink);
  }

  if (vaaraStrong && tajikaFavorable) {
    sharedThemes.push('Both independent annual charts agree on constructive expansion and clear delivery.');
  } else if (vaaraDusthana && tajikaChallenging) {
    sharedThemes.push('Both annual charts counsel consolidation, debt/risk pruning, and patience.');
  } else if ((vaaraStrong && tajikaChallenging) || (vaaraDusthana && tajikaFavorable)) {
    divergences.push(
      vaaraStrong
        ? `Tithi Pravesha Varesha (${vaaraLord} in H${vaaraLordHouse}) is stronger than Tajika Muntha (${tajika.muntha.quality}), indicating selective wins with careful budgeting.`
        : `Tajika Varshaphala is constructive, while TP Varesha (${vaaraLord} in H${vaaraLordHouse}) warns against over-extension.`,
    );
  }

  let agreementLevel: TithiPraveshaCrossCheck['agreementLevel'];
  if (sharedThemes.length >= 2 && divergences.length === 0) {
    agreementLevel = 'Aligned';
  } else if (divergences.length >= 2 && sharedThemes.length === 0) {
    agreementLevel = 'Divergent';
  } else if (divergences.length > sharedThemes.length) {
    agreementLevel = 'Divergent';
  } else {
    agreementLevel = 'Partial';
  }

  const summary =
    agreementLevel === 'Aligned'
      ? `High annual confidence: Tajika Varshaphala (${tajika.varsheshwara.planet}) and Vedic Tithi Pravesha (${vaaraLord}) reinforce each other, making this year's directional themes reliable.`
      : agreementLevel === 'Partial'
        ? `Partial annual overlap between Tajika (${tajika.varsheshwara.planet}) and Tithi Pravesha (${vaaraLord}) — prioritize themes confirmed by both charts while pacing secondary bets.`
        : `Tajika (${tajika.varsheshwara.planet}) and Tithi Pravesha (${vaaraLord}) emphasize contrasting agendas this year — treat aggressive annual forecasts conservatively and anchor timing to Vimshottari Dasha.`;

  return {
    varshaYear,
    completedYears,
    returnLocalFormatted,
    returnUtcIso,
    nextReturnLocalFormatted,
    nextReturnUtcIso,
    cycleDurationDays,
    timezoneLabel,
    ayanamsaName,
    natalTithiIndex: natalTithi.tithiIndex,
    natalTithiName: natalTithi.tithiName,
    natalTithiAngleDeg: natalTithi.tithiAngleDeg,
    returnTithiAngleDeg,
    precisionArcsec,
    natalSolarMonthSign: SIGNS[natalSolarSign].english,
    vaaraName,
    vaaraLord,
    horaLord,
    isDaytime,
    ascendant,
    planets,
    vaaraLordHouse,
    vaaraLordSign,
    vaaraLordDignity,
    tpLagnaFromNatal,
    keyObservations,
    tajikaCrossCheck: {
      agreementLevel,
      yearLordHarmony,
      lagnaLink,
      sharedThemes,
      divergences,
      summary,
    },
    citation: 'Vedic Tithi Pravesha (Luni-Solar Annual Return · Varesha, Hora & Masa Recurrence)',
  };
}
