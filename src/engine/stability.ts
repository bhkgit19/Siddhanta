import type {
  CalculationResult,
  SensitivityEnsembleSummary,
  SensitivityReport,
  VerdictStabilityBadge,
} from '../shared/types.ts';

/**
 * Aggregates Swiss Ephemeris sensitivity samples inside `±uncertaintyMinutes` into an
 * exact stability ensemble (hold counts/rates across Lagna, D-9 Lagna, Moon Pada, and Bhava).
 */
export function summarizeSensitivityEnsemble(
  sensitivity: SensitivityReport,
): SensitivityEnsembleSummary {
  const unc = Math.max(0, sensitivity.uncertaintyMinutes);
  const inWindow = sensitivity.samples.filter(
    (s) => Math.abs(s.offsetMinutes) <= unc,
  );
  const pool = inWindow.length > 0 ? inWindow : sensitivity.samples;
  const totalSamples = pool.length;

  if (totalSamples === 0) {
    return {
      totalSamples: 0,
      uncertaintyMinutes: unc,
      lagnaHoldCount: 0,
      lagnaHoldRate: 1,
      navamshaHoldCount: 0,
      navamshaHoldRate: 1,
      moonPadaHoldCount: 0,
      moonPadaHoldRate: 1,
      bhavaHoldCount: 0,
      bhavaHoldRate: 1,
      overallHoldCount: 0,
      overallHoldRate: 1,
      maxDashaBalanceDeltaDays: 0,
      verdictLabel: `No sensitivity samples within ±${unc}m`,
    };
  }

  let lagnaHoldCount = 0;
  let navamshaHoldCount = 0;
  let moonPadaHoldCount = 0;
  let bhavaHoldCount = 0;
  let overallHoldCount = 0;
  let maxDashaBalanceDeltaDays = 0;

  for (const s of pool) {
    if (!s.lagnaSignChanged) lagnaHoldCount += 1;
    if (!s.navamshaLagnaChanged) navamshaHoldCount += 1;
    if (!s.moonPadaChanged) moonPadaHoldCount += 1;
    if (s.bhavaShifts.length === 0) bhavaHoldCount += 1;
    if (!s.anyCriticalFlip) overallHoldCount += 1;
    const absDelta = Math.abs(s.dashaBalanceDeltaDays);
    if (absDelta > maxDashaBalanceDeltaDays) maxDashaBalanceDeltaDays = absDelta;
  }

  const flips = totalSamples - overallHoldCount;
  const rate = (n: number) => Number((n / totalSamples).toFixed(3));
  const verdictLabel =
    flips === 0
      ? `Holds across ${overallHoldCount}/${totalSamples} samples (±${unc}m)`
      : `Flips in ${flips}/${totalSamples} samples (±${unc}m) — Lagna ${lagnaHoldCount}/${totalSamples}, D-9 ${navamshaHoldCount}/${totalSamples}, Bhava ${bhavaHoldCount}/${totalSamples}`;

  return {
    totalSamples,
    uncertaintyMinutes: unc,
    lagnaHoldCount,
    lagnaHoldRate: rate(lagnaHoldCount),
    navamshaHoldCount,
    navamshaHoldRate: rate(navamshaHoldCount),
    moonPadaHoldCount,
    moonPadaHoldRate: rate(moonPadaHoldCount),
    bhavaHoldCount,
    bhavaHoldRate: rate(bhavaHoldCount),
    overallHoldCount,
    overallHoldRate: rate(overallHoldCount),
    maxDashaBalanceDeltaDays: Number(maxDashaBalanceDeltaDays.toFixed(1)),
    verdictLabel,
  };
}

/**
 * Translates birth-time uncertainty & boundary sensitivity from Swiss Ephemeris
 * into an explicit stability badge that propagates into verdicts and event windows.
 */
export function evaluateBirthTimeStability(natalChart: CalculationResult): VerdictStabilityBadge {
  if (natalChart.isBirthTimeUnknown) {
    const refLabel = natalChart.unknownTimeReference === 'sunrise' ? 'Sunrise' : 'Local Noon';
    return {
      status: 'Birth Time Unknown',
      label: `Birth time unknown (${refLabel} chart) — rectify first`,
      uncertaintyMinutes: 720,
      detail: `Calculated using ${refLabel} (${natalChart.effectiveBirthTimeUsed ?? '12:00:00'}) because birth time is unknown. Moon sign, planetary dignities, and slow-planet transits remain informative, but Lagna, house cusps, KP sub-lords, and D-9 Lagna are provisional until rectified in BTR.`,
      downgradedConfidence: true,
    };
  }

  const sens = natalChart.sensitivity;
  const unc = sens.uncertaintyMinutes;
  const ensemble = summarizeSensitivityEnsemble(sens);
  const ensembleSuffix = ensemble.totalSamples > 0 ? ` Ensemble: ${ensemble.verdictLabel}.` : '';

  const lagnaCandidates = [sens.lagnaNextBoundaryMinutes, sens.lagnaPrevBoundaryMinutes].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0,
  );
  const nearestLagnaFlip = lagnaCandidates.length > 0 ? Math.max(1, Math.round(Math.min(...lagnaCandidates))) : unc;

  const navCandidates = [sens.navamshaNextBoundaryMinutes, sens.navamshaPrevBoundaryMinutes].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0,
  );
  const nearestNavFlip = navCandidates.length > 0 ? Math.max(1, Math.round(Math.min(...navCandidates))) : unc;

  if (sens.verdict === 'High boundary sensitivity') {
    const flipAt = Math.min(unc, nearestLagnaFlip);
    return {
      status: 'Flips — Rectify First',
      label: `Flips at ±${flipAt} min — rectify first`,
      uncertaintyMinutes: unc,
      detail: `D-1 Ascendant (${natalChart.ascendant.signName}) crosses a sign boundary within ±${flipAt} min (declared uncertainty ±${unc} min). House lordships, KP cusps, and verdict rankings can flip; run Birth Time Rectification before acting on house-level timing.${ensembleSuffix}`,
      downgradedConfidence: true,
      ensemble,
    };
  }

  if (sens.verdict === 'Moderate sensitivity') {
    const shiftAt = Math.min(unc, nearestNavFlip);
    return {
      status: 'Boundary Caution',
      label: `D-1 holds · D-9/Bhava shifts at ±${shiftAt} min`,
      uncertaintyMinutes: unc,
      detail: `D-1 Ascendant (${natalChart.ascendant.signName}) holds within ±${unc} min, but D-9 Navamsha Lagna, Bhava Chalit cusps, or Moon Pada shift near ±${shiftAt} min. Confidence is moderated accordingly.${ensembleSuffix}`,
      downgradedConfidence: true,
      ensemble,
    };
  }

  return {
    status: 'Holds',
    label: `Holds at ±${unc} min`,
    uncertaintyMinutes: unc,
    detail: `D-1 Ascendant (${natalChart.ascendant.signName}), D-9 Navamsha (${natalChart.ascendant.navamshaSignName}), and Bhava Chalit placements remain invariant across ±${unc} min.${ensembleSuffix}`,
    downgradedConfidence: false,
    ensemble,
  };
}
