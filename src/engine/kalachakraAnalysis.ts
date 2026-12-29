import type {
  CalculationResult,
  DashaKalachakraAnalysis,
  DashaTransitPlanetInfo,
  KalachakraGatiTransition,
  KalachakraGatiType,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';
import { getWholeSignHouse, normalizeDegrees, SIGNS } from './parashari.ts';
import { resolveKalachakraSequence } from './multiDasha.ts';

const HARD_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu']);
const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury']);
const DUSTHANA_HOUSES = new Set<number>([6, 8, 12]);

function getParashariAspectedSigns(planetId: PlanetId, signIndex: number): number[] {
  const offsets =
    planetId === 'Mars'
      ? [3, 6, 7]
      : planetId === 'Jupiter'
        ? [4, 6, 8]
        : planetId === 'Saturn'
          ? [2, 6, 9]
          : planetId === 'Rahu' || planetId === 'Ketu'
            ? [4, 6, 8]
            : [6];
  return offsets.map((o) => (signIndex + o) % 12);
}

function getGatiCopy(
  type: KalachakraGatiType,
  fromName: string,
  toName: string,
): { summary: string; advice: string } {
  switch (type) {
    case 'Simhavalokana':
      return {
        summary: `Simhavalokana Gati (Lion's Glance: ${fromName} → ${toName}) marks a sharp karmic turning point—reviewing past chapters while pivoting sharply in health, status, or direction.`,
        advice: `Pace major commitments carefully across the ${fromName} → ${toName} shift; prioritize preventive health checks, financial buffers, and clear documentation.`,
      };
    case 'Manduka':
      return {
        summary: `Manduka Gati (Frog's Leap: ${fromName} → ${toName}) skips an intermediate sign, signaling sudden leaps in role, location, or fortune rather than gradual steps.`,
        advice: `Stay adaptable for abrupt opportunities or relocations during ${toName}; avoid rigid multi-year assumptions.`,
      };
    case 'Markati':
      return {
        summary: `Markati Gati (Monkey's Step: ${fromName} → ${toName}) momentarily reverses polarity across the Cancer–Leo axis, producing setbacks, course-corrections, or unexpected second chances.`,
        advice: `Expect rework or emotional recalibration before momentum settles; double-check agreements and conserve energy.`,
      };
    default:
      return {
        summary: `Regular step (${fromName} → ${toName}) indicates steady, sequential progression through the Kalachakra wheel.`,
        advice: `Build steadily on foundations laid during ${fromName}.`,
      };
  }
}

/**
 * Classifies a Kalachakra sign-to-sign transition into BPHS Ch. 46 Gati categories:
 * - Simhavalokana (Lion's Glance): Sagittarius ↔ Aries or Pisces ↔ Scorpio
 * - Markati (Monkey's Step): Cancer ↔ Leo reversal inside a reverse-moving block
 * - Manduka (Frog's Leap): skipping an intermediate sign (e.g., Virgo ↔ Cancer, Leo ↔ Gemini)
 * - Regular: adjacent single-sign step
 */
export function classifyKalachakraGati(
  fromSignIndex: number,
  toSignIndex: number,
  prevStepDelta: number | null,
): KalachakraGatiType {
  const from = ((fromSignIndex % 12) + 12) % 12;
  const to = ((toSignIndex % 12) + 12) % 12;

  // Classic BPHS Ch. 46 Simhavalokana junctions
  if (
    (from === 8 && to === 0) ||
    (from === 0 && to === 8) ||
    (from === 11 && to === 7) ||
    (from === 7 && to === 11)
  ) {
    return 'Simhavalokana';
  }

  const diff = (to - from + 12) % 12;
  // Adjacent step
  if (diff === 1 || diff === 11) {
    const currDelta = diff === 1 ? 1 : -1;
    // Markati: Cancer ↔ Leo polarity flip against the preceding backward/forward direction
    if (
      ((from === 3 && to === 4) || (from === 4 && to === 3)) &&
      prevStepDelta !== null &&
      prevStepDelta !== currDelta
    ) {
      return 'Markati';
    }
    return 'Regular';
  }

  // Non-adjacent leap (skipping intermediate sign(s))
  return 'Manduka';
}

function evaluateLordStatus(
  pos: PlanetPosition | undefined,
  lagnaSignIndex: number,
): 'Strong' | 'Moderate' | 'Vulnerable' {
  if (!pos) return 'Moderate';
  const dig = (pos.dignity ?? '').toLowerCase();
  const isStrongDig = /exalt|moolatrikona|own/.test(dig);
  const isWeakDig = /debil|great enemy/.test(dig);
  const inDusthana = DUSTHANA_HOUSES.has(getWholeSignHouse(pos.signIndex, lagnaSignIndex));

  if (isStrongDig && !inDusthana) return 'Strong';
  if (isWeakDig || (inDusthana && !isStrongDig) || pos.isCombust) return 'Vulnerable';
  return 'Moderate';
}

function collectSignInfluences(
  targetSignIndex: number,
  natalPlanets: PlanetPosition[],
  transitPlanets: DashaTransitPlanetInfo[],
): { afflictions: string[]; support: string[] } {
  const afflictions: string[] = [];
  const support: string[] = [];

  for (const p of natalPlanets) {
    const occupies = p.signIndex === targetSignIndex;
    const aspects =
      p.id !== 'Sun' &&
      p.id !== 'Moon' &&
      p.id !== 'Venus' &&
      p.id !== 'Mercury' &&
      getParashariAspectedSigns(p.id, p.signIndex).includes(targetSignIndex);
    if (HARD_MALEFICS.has(p.id)) {
      if (occupies) afflictions.push(`Natal ${p.id} occupies ${SIGNS[targetSignIndex].english}`);
      else if (aspects) afflictions.push(`Natal ${p.id} aspects ${SIGNS[targetSignIndex].english}`);
    } else if (NATURAL_BENEFICS.has(p.id)) {
      if (occupies) support.push(`Natal ${p.id} occupies ${SIGNS[targetSignIndex].english}`);
      else if (p.id === 'Jupiter' && aspects) {
        support.push(`Natal Jupiter aspects ${SIGNS[targetSignIndex].english}`);
      }
    }
  }

  for (const tp of transitPlanets) {
    const occupies = tp.signIndex === targetSignIndex;
    const aspects =
      (tp.id === 'Saturn' || tp.id === 'Mars' || tp.id === 'Jupiter' || tp.id === 'Rahu' || tp.id === 'Ketu') &&
      getParashariAspectedSigns(tp.id, tp.signIndex).includes(targetSignIndex);
    if (HARD_MALEFICS.has(tp.id)) {
      if (occupies) afflictions.push(`Transit ${tp.id} (${tp.signName}) occupies ${SIGNS[targetSignIndex].english}`);
      else if (aspects) afflictions.push(`Transit ${tp.id} (${tp.signName}) aspects ${SIGNS[targetSignIndex].english}`);
    } else if (tp.id === 'Jupiter') {
      if (occupies) support.push(`Transit Jupiter occupies ${SIGNS[targetSignIndex].english}`);
      else if (aspects) support.push(`Transit Jupiter (${tp.signName}) aspects ${SIGNS[targetSignIndex].english}`);
    }
  }

  return { afflictions, support };
}

export interface BuildKalachakraAnalysisInput {
  natalChart: CalculationResult;
  mdSignIdx: number;
  adSignIdx: number | null;
  transitPlanets: DashaTransitPlanetInfo[];
}

export function buildKalachakraAnalysis(
  input: BuildKalachakraAnalysisInput,
): DashaKalachakraAnalysis {
  const { natalChart, mdSignIdx, adSignIdx, transitPlanets } = input;
  const moon = natalChart.planets.find((p) => p.id === 'Moon');
  const moonLon = moon?.longitude ?? 0;
  const natalById = new Map<PlanetId, PlanetPosition>(natalChart.planets.map((p) => [p.id, p]));

  const { isSavya, isBlockB, sequence, paramayus, dehaSignIndex, jeevaSignIndex } =
    resolveKalachakraSequence(moonLon);

  const directionLabel: DashaKalachakraAnalysis['directionLabel'] = isSavya
    ? 'Savya (Clockwise)'
    : 'Apasavya (Reverse)';
  const blockLabel = `${isSavya ? 'Savya' : 'Apasavya'} Block ${isBlockB ? 'B' : 'A'}`;
  const sequenceSignNames = sequence.map((s) => SIGNS[s].english);

  const dehaSignName = SIGNS[dehaSignIndex].english;
  const jeevaSignName = SIGNS[jeevaSignIndex].english;
  const dehaLord = SIGNS[dehaSignIndex].lord as PlanetId;
  const jeevaLord = SIGNS[jeevaSignIndex].lord as PlanetId;
  const dehaLordPos = natalById.get(dehaLord);
  const jeevaLordPos = natalById.get(jeevaLord);

  const lagnaIdx = natalChart.ascendant.signIndex;
  const dehaLordStatus = evaluateLordStatus(dehaLordPos, lagnaIdx);
  const jeevaLordStatus = evaluateLordStatus(jeevaLordPos, lagnaIdx);

  // Enumerate all non-Regular Gatis in the 9-sign sequence
  const sequenceGatis: KalachakraGatiTransition[] = [];
  for (let i = 1; i < sequence.length; i++) {
    const prev = sequence[i - 1];
    const curr = sequence[i];
    let prevStepDelta: number | null = null;
    if (i >= 2) {
      const pDiff = (sequence[i - 1] - sequence[i - 2] + 12) % 12;
      prevStepDelta = pDiff === 1 ? 1 : pDiff === 11 ? -1 : null;
    } else if (!isSavya) {
      prevStepDelta = -1;
    } else {
      prevStepDelta = 1;
    }
    const gType = classifyKalachakraGati(prev, curr, prevStepDelta);
    if (gType !== 'Regular') {
      const copy = getGatiCopy(gType, SIGNS[prev].english, SIGNS[curr].english);
      sequenceGatis.push({
        type: gType,
        fromSignIndex: prev,
        fromSignName: SIGNS[prev].english,
        toSignIndex: curr,
        toSignName: SIGNS[curr].english,
        sequenceStepIndex: i,
        summary: copy.summary,
        advice: copy.advice,
      });
    }
  }

  // Active Gati entering the running Mahadasha sign (if applicable)
  const activeGati = sequenceGatis.find((g) => g.toSignIndex === mdSignIdx) ?? null;

  const activeMdSignName = SIGNS[mdSignIdx].english;
  const activeAdSignName = adSignIdx !== null ? SIGNS[adSignIdx].english : null;
  const isMdDeha = mdSignIdx === dehaSignIndex;
  const isMdJeeva = mdSignIdx === jeevaSignIndex;
  const isAdDeha = adSignIdx === dehaSignIndex;
  const isAdJeeva = adSignIdx === jeevaSignIndex;

  const moonSignIdx = moon?.signIndex ?? lagnaIdx;
  const mdHouseFromLagna = getWholeSignHouse(mdSignIdx, lagnaIdx);
  const mdHouseFromMoon = getWholeSignHouse(mdSignIdx, moonSignIdx);
  const mdHouseFromDeha = getWholeSignHouse(mdSignIdx, dehaSignIndex);
  const mdHouseFromJeeva = getWholeSignHouse(mdSignIdx, jeevaSignIndex);
  const mdOccupants = natalChart.planets.filter((p) => p.signIndex === mdSignIdx).map((p) => p.id);

  // Moon Navamsha (D-9) resonance
  const moonNavamshaSignIndex = Math.floor(normalizeDegrees(moonLon) / (30 / 9)) % 12;
  const moonNavamshaSignName = SIGNS[moonNavamshaSignIndex].english;
  const matchesMoonNavamsha =
    mdSignIdx === moonNavamshaSignIndex || adSignIdx === moonNavamshaSignIndex;

  const dehaInf = collectSignInfluences(dehaSignIndex, natalChart.planets, transitPlanets);
  const jeevaInf = collectSignInfluences(jeevaSignIndex, natalChart.planets, transitPlanets);

  // Build Kalachakra-specific plain-English reading bullets (distinct from Jaimini Chara)
  const keyInsights: string[] = [
    `${blockLabel} · Paramayus ${paramayus}y · Deha (Body): ${dehaSignName} (lord ${dehaLord}, ${dehaLordStatus}) · Jeeva (Soul/Vitality): ${jeevaSignName} (lord ${jeevaLord}, ${jeevaLordStatus}).`,
    `Active ${activeMdSignName} MD falls in H${mdHouseFromLagna} from Lagna, H${mdHouseFromMoon} from Moon, H${mdHouseFromDeha} from Deha, and H${mdHouseFromJeeva} from Jeeva${mdOccupants.length > 0 ? ` — occupied natally by ${mdOccupants.join(', ')}` : ''}.`,
  ];

  if (isMdDeha || isAdDeha) {
    keyInsights.push(
      `Deha activation (${dehaSignName}): heightened focus on physical vitality, routines, and somatic care${dehaInf.afflictions.length > 0 ? ` — active pressure from ${dehaInf.afflictions.slice(0, 2).join('; ')}` : ''}.`,
    );
  }
  if (isMdJeeva || isAdJeeva) {
    keyInsights.push(
      `Jeeva activation (${jeevaSignName}): deep inner-life, purpose, and resilience themes come forward${jeevaInf.afflictions.length > 0 ? ` — watch stressors: ${jeevaInf.afflictions.slice(0, 2).join('; ')}` : ''}.`,
    );
  }
  if (activeGati) {
    keyInsights.push(activeGati.summary);
  }
  if (matchesMoonNavamsha) {
    keyInsights.push(
      `Moon Navamsha resonance: active sign aligns with your natal Moon's D-9 sign (${moonNavamshaSignName}), amplifying emotional & karmic visibility.`,
    );
  }

  return {
    isSavya,
    directionLabel,
    blockLabel,
    paramayusYears: paramayus,
    sequenceSignNames,
    dehaSignIndex,
    dehaSignName,
    dehaLord,
    dehaLordHouse: dehaLordPos ? getWholeSignHouse(dehaLordPos.signIndex, lagnaIdx) : null,
    dehaLordDignity: dehaLordPos?.dignity ?? 'Neutral',
    dehaLordStatus,
    jeevaSignIndex,
    jeevaSignName,
    jeevaLord,
    jeevaLordHouse: jeevaLordPos ? getWholeSignHouse(jeevaLordPos.signIndex, lagnaIdx) : null,
    jeevaLordDignity: jeevaLordPos?.dignity ?? 'Neutral',
    jeevaLordStatus,
    activeMdSignIndex: mdSignIdx,
    activeMdSignName,
    activeAdSignIndex: adSignIdx,
    activeAdSignName,
    isMdDeha,
    isMdJeeva,
    isAdDeha,
    isAdJeeva,
    mdHouseFromLagna,
    mdHouseFromMoon,
    mdHouseFromDeha,
    mdHouseFromJeeva,
    mdOccupants,
    moonNavamshaSignIndex,
    moonNavamshaSignName,
    matchesMoonNavamsha,
    activeGati,
    sequenceGatis,
    dehaAfflictions: dehaInf.afflictions,
    jeevaAfflictions: jeevaInf.afflictions,
    dehaSupport: dehaInf.support,
    jeevaSupport: jeevaInf.support,
    keyInsights,
    ethicsNote:
      'Deha, Jeeva, and Gati markers highlight areas calling for steady wellness, reflection, and smart pacing—never fixed fate.',
  };
}
