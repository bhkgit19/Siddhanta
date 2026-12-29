import type {
  AshtakavargaConfluenceBand,
  AshtakavargaForwardHorizonMonths,
  AshtakavargaForwardPeakTransit,
  AshtakavargaForwardTransitSample,
  AshtakavargaForwardTriggerReport,
  AshtakavargaForwardTriggerWindow,
  AshtakavargaForwardWindowBand,
  CalculationResult,
  DashaPeriod,
  PlanetId,
  SevenPlanetId,
  TransitPlanetOverlay,
} from '../shared/types.ts';
import { evaluateTransitOverlay } from './ashtakavarga.ts';
import { evaluateBavSavConfluence } from './ashtakavargaTechniques.ts';
import { SEVEN_PLANETS } from './vargas.ts';

/**
 * Pure forward Ashtakavarga trigger scanner.
 *
 * Combines the running Vimshottari MD/AD/PD chain with transit BAV+SAV
 * confluence. It is deliberately NOT a duplicate of the six-domain event
 * scanner: there are no domain houses, Jaimini/KP sub-scores or event
 * probabilities here — only dasha-lord high-bindu transit windows expressed
 * as 0..100 relative heuristic indices.
 */

const PLANET_TRANSIT_ORDER: PlanetId[] = [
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

const SLOW_MOVERS = new Set<PlanetId>(['Jupiter', 'Saturn']);

const PLANET_THEME: Record<SevenPlanetId, string> = {
  Sun: 'authority, visibility and vitality',
  Moon: 'mind, home and emotional steadiness',
  Mars: 'effort, courage and property matters',
  Mercury: 'learning, commerce and communication',
  Jupiter: 'growth, wisdom and opportunity',
  Venus: 'relationships, comfort and negotiation',
  Saturn: 'discipline, service and long-term structure',
};

export const ASHTAKAVARGA_FORWARD_DISCLAIMER =
  'Deterministic classical-heuristic timing aid from Ashtakavarga Mahanibandha, BPHS and Phaladeepika principles. Scores are 0–100 relative signal indices, not calibrated probabilities or guaranteed events. Free will, dasha context, transits and practical judgement qualify every window; treat challenging signals as pacing and self-care flags, never as fatalistic predictions or medical/financial advice.';

export const ASHTAKAVARGA_FORWARD_METHODOLOGY =
  'Samples real transits across the chosen horizon, resolves the active Vimshottari Mahadasha–Antardasha–Pratyantardasha chain for each sample, and scores seven-planet transit positions with the same BAV+SAV confluence thresholds used elsewhere in this report (Peak = BAV ≥5/8 & SAV ≥30; Supported = BAV ≥5 & SAV ≥25, or BAV ≥4 & SAV ≥30). A sample is retained only when an active dasha lord is itself transiting a Peak/Supported sign and the composite index reaches 48/100. Nearby retained samples merge into one window; the best sample is the window peak. Nodes are included in transit context for warnings but do not carry BAV and therefore do not create high-bindu confluence.';

export const ASHTAKAVARGA_FORWARD_THRESHOLDS =
  'Trigger index = 40% average of the top three planetary transit confluence scores + 30% best active-dasha-lord confluence score + 15% mean of all seven planetary confluence scores, plus 7 points for one aligned high-confluence dasha-lord transit (10 for two or more), +5 when Jupiter or Saturn is itself in a Peak/Supported sign, and +4 when any planet is in Peak Confluence. A Peak Trigger needs index ≥64 and at least two high-confluence transits; otherwise a retained window is a Supported Trigger. Consecutive retained samples merge when separated by ≤ cadenceDays × 2.2.';

const FORWARD_CITATIONS = [
  'Ashtakavarga Mahanibandha (Mukunda Daivagya, comm. Suresh Chandra Mishra): Ch. 3 (SAV bands), Ch. 4 (Kakshya transit rules), Ch. 5–6 (Graha/Bhava results).',
  'Brihat Parashara Hora Shastra (BPHS) Ch. 66–72 (Bhinna/Sarva Ashtakavarga, Shodhana, Pinda, Gochara) & Ch. 46 (Vimshottari Dasha).',
  'Phaladeepika Ch. 26 (Gochara & Vedha).',
];

interface ResolvedDashaChain {
  maha: DashaPeriod | null;
  antar: DashaPeriod | null;
  pratyantar: DashaPeriod | null;
  label: string;
  activeSeven: SevenPlanetId[];
}

interface InternalConfluenceRow {
  planet: SevenPlanetId;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  bavBindus: number;
  savBindus: number;
  band: AshtakavargaConfluenceBand;
  score: number;
  gocharaVerdict: TransitPlanetOverlay['gocharaVerdict'];
  isDashaRelevant: boolean;
}

interface SampleEvaluation {
  dateIso: string;
  score: number;
  band: 'Peak Trigger' | 'Supported Trigger' | 'None';
  chain: ResolvedDashaChain;
  rows: InternalConfluenceRow[];
  highRows: InternalConfluenceRow[];
  alignedHighRows: InternalConfluenceRow[];
  slowHighRows: InternalConfluenceRow[];
  zeroBinduWarning: string | null;
}

export interface AshtakavargaForwardScanInput {
  calcResult: CalculationResult;
  samples: AshtakavargaForwardTransitSample[];
  startDateIso: string;
  endDateIso: string;
  horizonMonths: AshtakavargaForwardHorizonMonths;
  cadenceDays: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function isSevenPlanetId(value: string): value is SevenPlanetId {
  return (SEVEN_PLANETS as string[]).includes(value);
}

function daysBetween(startIso: string, endIso: string): number {
  const start = Date.parse(`${startIso}T00:00:00Z`);
  const end = Date.parse(`${endIso}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.round((end - start) / 86_400_000);
}

function findActivePeriod(periods: DashaPeriod[] | undefined, dateIso: string): DashaPeriod | null {
  if (!periods || periods.length === 0) return null;
  return (
    periods.find((period) => period.startDateIso <= dateIso && dateIso < period.endDateIso) ??
    periods.find((period) => period.startDateIso <= dateIso && dateIso <= period.endDateIso) ??
    null
  );
}

function resolveDashaChain(calcResult: CalculationResult, dateIso: string): ResolvedDashaChain {
  const vimshottari = calcResult.phase2?.multiDasha?.vimshottari ?? calcResult.vimshottari;
  const maha = findActivePeriod(vimshottari?.mahadashas, dateIso);
  const antar = maha?.children ? findActivePeriod(maha.children, dateIso) : null;
  const pratyantar = antar?.children ? findActivePeriod(antar.children, dateIso) : null;
  const label = [maha?.lord, antar?.lord, pratyantar?.lord].filter(Boolean).join(' – ') || 'Unavailable';

  const activeSeven: SevenPlanetId[] = [];
  for (const lord of [maha?.lord, antar?.lord, pratyantar?.lord]) {
    if (lord && isSevenPlanetId(lord) && !activeSeven.includes(lord)) {
      activeSeven.push(lord);
    }
  }
  return { maha, antar, pratyantar, label, activeSeven };
}

function buildNaturalMaleficMap(planets: CalculationResult['planets']): Record<PlanetId, boolean> {
  const sun = planets.find((p) => p.id === 'Sun');
  const moon = planets.find((p) => p.id === 'Moon');
  let moonWaxing = true;
  if (sun && moon) {
    const separation = (((moon.longitude - sun.longitude) % 360) + 360) % 360;
    moonWaxing = separation < 180;
  }
  return {
    Sun: true,
    Moon: !moonWaxing,
    Mars: true,
    Mercury: false,
    Jupiter: false,
    Venus: false,
    Saturn: true,
    Rahu: true,
    Ketu: true,
  };
}

function evaluateSample(params: {
  calcResult: CalculationResult;
  sample: AshtakavargaForwardTransitSample;
  maleficMap: Record<PlanetId, boolean>;
}): SampleEvaluation {
  const { calcResult, sample, maleficMap } = params;
  const ashtakavarga = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const moonSignIndex =
    calcResult.planets.find((planet) => planet.id === 'Moon')?.signIndex ?? lagnaSignIndex;
  const chain = resolveDashaChain(calcResult, sample.dateIso);
  const activeSet = new Set<SevenPlanetId>(chain.activeSeven);

  const transitInputs = PLANET_TRANSIT_ORDER.filter((id) => Boolean(sample.planets[id])).map((id) => ({
    id,
    lon: sample.planets[id].longitude,
    speedLon: sample.planets[id].speedLongitude,
  }));
  const overlaid = evaluateTransitOverlay(
    lagnaSignIndex,
    moonSignIndex,
    ashtakavarga,
    transitInputs,
  );
  const overlayByPlanet = new Map<PlanetId, TransitPlanetOverlay>(
    overlaid.map((overlay) => [overlay.id, overlay]),
  );

  const rows: InternalConfluenceRow[] = [];
  for (const planet of SEVEN_PLANETS) {
    const overlay = overlayByPlanet.get(planet);
    if (!overlay) continue;
    const bavBindus = ashtakavarga.bhinna[planet].signs[overlay.signIndex];
    const savBindus = ashtakavarga.sarva.signs[overlay.signIndex];
    const confluence = evaluateBavSavConfluence(bavBindus, savBindus);
    rows.push({
      planet,
      signIndex: overlay.signIndex,
      signName: overlay.signName,
      houseFromLagna: overlay.houseFromLagna,
      bavBindus,
      savBindus,
      band: confluence.band,
      score: confluence.score,
      gocharaVerdict: overlay.gocharaVerdict,
      isDashaRelevant: activeSet.has(planet),
    });
  }

  const highRows = rows.filter(
    (row) => row.band === 'Peak Confluence' || row.band === 'Supported',
  );
  const alignedHighRows = highRows.filter((row) => row.isDashaRelevant);
  const slowHighRows = highRows.filter((row) => SLOW_MOVERS.has(row.planet));

  const topThreeScores = [...rows]
    .sort(
      (a, b) =>
        b.score - a.score || SEVEN_PLANETS.indexOf(a.planet) - SEVEN_PLANETS.indexOf(b.planet),
    )
    .slice(0, 3)
    .map((row) => row.score);
  const topTransitAvg = average(topThreeScores);
  const bestActiveLordScore = Math.max(
    0,
    ...rows.filter((row) => row.isDashaRelevant).map((row) => row.score),
  );
  const meanAll = average(rows.map((row) => row.score));
  const hasAnyPeak = rows.some((row) => row.band === 'Peak Confluence');
  const alignmentBonus =
    alignedHighRows.length > 0 ? (alignedHighRows.length >= 2 ? 10 : 7) : 0;
  const slowBonus = slowHighRows.length > 0 ? 5 : 0;
  const peakBonus = hasAnyPeak ? 4 : 0;
  const rawScore =
    0.4 * topTransitAvg +
    0.3 * bestActiveLordScore +
    0.15 * meanAll +
    alignmentBonus +
    slowBonus +
    peakBonus;
  const score = Math.round(clamp01(rawScore / 100) * 100);
  const qualifies = alignedHighRows.length > 0 && score >= 48;
  const band: SampleEvaluation['band'] = qualifies
    ? score >= 64 && highRows.length >= 2
      ? 'Peak Trigger'
      : 'Supported Trigger'
    : 'None';

  const zeroHits: string[] = [];
  for (const overlay of overlaid) {
    if (!maleficMap[overlay.id]) continue;
    const zeroPlanets = SEVEN_PLANETS.filter(
      (planet) => ashtakavarga.bhinna[planet].signs[overlay.signIndex] === 0,
    );
    if (zeroPlanets.length > 0) {
      zeroHits.push(
        `${overlay.id} in ${overlay.signName} (zero-bindu for ${zeroPlanets.join(', ')})`,
      );
    }
  }
  const zeroBinduWarning =
    zeroHits.length > 0
      ? `Malefic transit(s) through zero-bindu sign(s) at peak: ${zeroHits.join('; ')} — treat as a vigilance/self-care flag, not a prediction of harm.`
      : null;

  return {
    dateIso: sample.dateIso,
    score,
    band,
    chain,
    rows,
    highRows,
    alignedHighRows,
    slowHighRows,
    zeroBinduWarning,
  };
}

function buildWindowFromGroup(
  group: SampleEvaluation[],
  startDateIso: string,
  endDateIso: string,
): AshtakavargaForwardTriggerWindow {
  const peak = group.reduce((best, current) => {
    if (current.score > best.score) return current;
    if (current.score === best.score && current.dateIso < best.dateIso) return current;
    return best;
  }, group[0]);
  const firstDate = group[0].dateIso;
  const lastDate = group[group.length - 1].dateIso;
  const durationDays = Math.max(1, daysBetween(firstDate, lastDate) + 1);

  const rankedPeakRows = [...peak.rows].sort((a, b) => {
    const relevanceDiff = Number(b.isDashaRelevant) - Number(a.isDashaRelevant);
    if (relevanceDiff !== 0) return relevanceDiff;
    const scoreDiff = b.score - a.score;
    if (scoreDiff !== 0) return scoreDiff;
    return SEVEN_PLANETS.indexOf(a.planet) - SEVEN_PLANETS.indexOf(b.planet);
  });
  const selectedPeakRows = rankedPeakRows
    .filter(
      (row) =>
        row.isDashaRelevant ||
        row.band === 'Peak Confluence' ||
        row.band === 'Supported',
    )
    .slice(0, 5);
  const finalPeakRows = selectedPeakRows.length > 0 ? selectedPeakRows : rankedPeakRows.slice(0, 3);

  const peakTransits: AshtakavargaForwardPeakTransit[] = finalPeakRows.map((row) => ({
    planet: row.planet,
    signIndex: row.signIndex,
    signName: row.signName,
    houseFromLagna: row.houseFromLagna,
    bavBindus: row.bavBindus,
    savBindus: row.savBindus,
    confluenceBand: row.band,
    isSlowMover: SLOW_MOVERS.has(row.planet),
    isDashaRelevant: row.isDashaRelevant,
    gocharaVerdict: row.gocharaVerdict,
  }));

  const alignedPlanets = peak.alignedHighRows.map((row) => row.planet);
  const alignedText = alignedPlanets.length > 0 ? alignedPlanets.join(', ') : 'active dasha lords';
  const transitSummary = peakTransits
    .map(
      (row) =>
        `${row.planet} in ${row.signName} (H${row.houseFromLagna}, ${row.bavBindus ?? '-'}/8 BAV + ${row.savBindus} SAV, ${row.confluenceBand}${row.isDashaRelevant ? ', dasha lord' : ''})`,
    )
    .join('; ');

  const startIso = firstDate < startDateIso ? startDateIso : firstDate;
  const endIso = lastDate > endDateIso ? endDateIso : lastDate;
  const band: AshtakavargaForwardWindowBand = peak.band === 'Peak Trigger' ? 'Peak Trigger' : 'Supported Trigger';
  const headline =
    `${band}: ${alignedText} dasha-activated high-bindu transit window, ${firstDate} to ${lastDate} (peak ${peak.dateIso}).`;

  const interpretation =
    `At the peak sample on ${peak.dateIso}, the running Vimshottari chain is ${peak.chain.label}. ` +
    `Active dasha lord(s) ${alignedText} occupy BAV+SAV high-confluence signs: ${transitSummary}. ` +
    `The composite trigger index is ${peak.score}/100 (${band}), with ${peak.highRows.length} planet(s) in Peak/Supported confluence and ` +
    `${peak.slowHighRows.length > 0 ? `Jupiter/Saturn slow-mover support from ${peak.slowHighRows.map((row) => row.planet).join(', ')}` : 'no high-bindu Jupiter/Saturn slow-mover support at peak'}. ` +
    'Use this as a timing/planning heuristic, not as a promised outcome.';

  const guidance =
    `Use ${firstDate}–${lastDate} (peak focus ${peak.dateIso}) for deliberate, well-prepared action aligned with ${alignedText} themes — ` +
    `${peak.chain.activeSeven.map((planet) => `${planet} (${PLANET_THEME[planet]})`).join(', ')}. ` +
    'Keep normal prudence, verify facts and avoid over-committing; this window indicates relative support, not a guarantee.';

  const evidence: string[] = [
    `Vimshottari chain at peak: ${peak.chain.label}.`,
    `Active dasha-aligned high-confluence transit(s): ${alignedPlanets.length > 0 ? alignedPlanets.join(', ') : 'none'}.`,
    `High-confluence transits at peak: ${peak.highRows.length} (Peak ${peak.highRows.filter((row) => row.band === 'Peak Confluence').length}, Supported ${peak.highRows.filter((row) => row.band === 'Supported').length}).`,
    `Slow-mover support: ${peak.slowHighRows.length > 0 ? peak.slowHighRows.map((row) => `${row.planet} in ${row.signName}`).join(', ') : 'none'}.`,
    ...peakTransits.map(
      (row) =>
        `${row.planet}: ${row.signName} H${row.houseFromLagna}, BAV ${row.bavBindus ?? '-'}/8, SAV ${row.savBindus}, ${row.confluenceBand}, Gochara ${row.gocharaVerdict}${row.isDashaRelevant ? ' [active dasha lord]' : ''}.`,
    ),
  ];
  if (peak.zeroBinduWarning) evidence.push(peak.zeroBinduWarning);

  return {
    id: `av-trigger-${firstDate}-${lastDate}`,
    startDateIso: firstDate,
    endDateIso: lastDate,
    peakDateIso: peak.dateIso,
    durationDays,
    score: peak.score,
    band,
    headline,
    dashaLabel: peak.chain.label,
    mahaLord: peak.chain.maha?.lord ?? null,
    antarLord: peak.chain.antar?.lord ?? null,
    pratyantarLord: peak.chain.pratyantar?.lord ?? null,
    activeDashaPlanets: [...peak.chain.activeSeven],
    peakTransits,
    dashaAlignmentCount: peak.alignedHighRows.length,
    highBinduTransitCount: peak.highRows.length,
    slowMoverSupport: peak.slowHighRows.length > 0,
    zeroBinduWarning: peak.zeroBinduWarning,
    interpretation,
    guidance,
    evidence,
  };
}

export function buildAshtakavargaForwardTriggerReport(
  input: AshtakavargaForwardScanInput,
): AshtakavargaForwardTriggerReport {
  const { calcResult } = input;
  const cadenceDays = Math.max(1, Math.round(input.cadenceDays || 5));
  const samples = [...input.samples]
    .filter((sample) => Boolean(sample?.dateIso) && Boolean(sample?.planets))
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  const maleficMap = buildNaturalMaleficMap(calcResult.planets);

  const evaluations: SampleEvaluation[] = samples.map((sample) =>
    evaluateSample({ calcResult, sample, maleficMap }),
  );

  const candidates = evaluations.filter((evaluation) => evaluation.band !== 'None');
  const grouped: SampleEvaluation[][] = [];
  for (const candidate of candidates) {
    const currentGroup = grouped[grouped.length - 1];
    if (currentGroup) {
      const lastDate = currentGroup[currentGroup.length - 1].dateIso;
      const gapDays = daysBetween(lastDate, candidate.dateIso);
      if (gapDays <= cadenceDays * 2.2) {
        currentGroup.push(candidate);
        continue;
      }
    }
    grouped.push([candidate]);
  }

  const windows = grouped
    .map((group) => buildWindowFromGroup(group, input.startDateIso, input.endDateIso))
    .sort(
      (a, b) =>
        a.startDateIso.localeCompare(b.startDateIso) ||
        b.score - a.score ||
        a.id.localeCompare(b.id),
    );
  const peakWindows = [...windows]
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.startDateIso.localeCompare(b.startDateIso) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 6);
  const bestWindow = peakWindows[0] ?? null;

  const headline =
    windows.length > 0 && bestWindow
      ? `${windows.length} forward dasha × high-bindu trigger window(s) from ${input.startDateIso} to ${input.endDateIso}; strongest index ${bestWindow.score}/100 peaking ${bestWindow.peakDateIso}.`
      : `No dasha-aligned BAV+SAV high-confluence trigger window met the threshold from ${input.startDateIso} to ${input.endDateIso}.`;

  let summary: string;
  if (windows.length > 0 && bestWindow) {
    const peakList = peakWindows
      .slice(0, 3)
      .map(
        (windowRow) =>
          `${windowRow.peakDateIso} (${windowRow.band}, ${windowRow.score}/100, ${windowRow.dashaLabel})`,
      )
      .join('; ');
    summary =
      `Across ${samples.length} sampled transit date(s) at a ${cadenceDays}-day cadence, ${windows.length} window(s) combined an active Vimshottari MD/AD/PD lord transiting a Peak/Supported BAV+SAV sign with a composite trigger index of at least 48/100. ` +
      `Top windows by index: ${peakList}. ` +
      `Best window: ${bestWindow.startDateIso}–${bestWindow.endDateIso}, peaking ${bestWindow.peakDateIso} with ${bestWindow.dashaLabel}; active high-bindu dasha lord(s) ${bestWindow.peakTransits.filter((row) => row.isDashaRelevant && (row.confluenceBand === 'Peak Confluence' || row.confluenceBand === 'Supported')).map((row) => row.planet).join(', ') || '—'}. ` +
      'Treat windows as favourable support for preparation and initiative — not as event guarantees or calibrated probabilities.';
  } else {
    summary =
      `Across ${samples.length} sampled transit date(s) at a ${cadenceDays}-day cadence, no sample combined an active MD/AD/PD lord transiting a Peak/Supported BAV+SAV sign with a composite index of at least 48/100. ` +
      'This is not a negative chart: it simply means no strong dasha–transit confluence surfaced in this horizon under these thresholds. Review the natal SAV houses, remedial focus and live transits, or widen the horizon.';
  }

  return {
    startDateIso: input.startDateIso,
    endDateIso: input.endDateIso,
    horizonMonths: input.horizonMonths,
    cadenceDays,
    sampleCount: samples.length,
    thresholdsNote: ASHTAKAVARGA_FORWARD_THRESHOLDS,
    windows,
    peakWindows,
    bestWindow,
    headline,
    summary,
    methodologyNote: ASHTAKAVARGA_FORWARD_METHODOLOGY,
    disclaimer: ASHTAKAVARGA_FORWARD_DISCLAIMER,
    citations: FORWARD_CITATIONS,
  };
}
