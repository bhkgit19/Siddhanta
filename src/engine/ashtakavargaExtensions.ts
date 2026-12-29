import type {
  AshtakavargaHouseContributorDiagnostic,
  AshtakavargaLagnaBavAnalysis,
  AshtakavargaPrasnaAnalysis,
  AshtakavargaPrasnaHouseRow,
  AshtakavargaVarshaphalaOverlay,
  AshtakavargaVayavyaAnalysis,
  AshtakavargaVayavyaSegment,
  CalculationResult,
  SevenPlanetId,
} from '../shared/types.ts';
import { SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';

/**
 * Additional Ashtakavarga Prediction Techniques:
 * #4 Vayavya Three-Part House-Based Age-Span Mapping (H1–4 / H5–8 / H9–12)
 * #5b Prasna (Horary) Timing — Lagna BAV & Lagna-Lord ↔ Karyesha arc bindus
 * #6 House-Level Prastara Contributor Cross-Check (e.g. H7 Jup/Ven vs Sat)
 * #7 Varshaphala (Annual Solar Return) Muntha Ashtakavarga Overlay
 */

const HOUSE_SHORT_LABEL: Record<number, string> = {
  1: 'Self, Health & Vitality',
  2: 'Wealth, Speech & Family',
  3: 'Courage, Siblings & Skills',
  4: 'Home, Mother & Peace',
  5: 'Children, Learning & Creativity',
  6: 'Service, Work & Disputes',
  7: 'Marriage, Spouse & Partnerships',
  8: 'Transformation & Shared Reserves',
  9: 'Fortune, Mentors & Dharma',
  10: 'Career, Authority & Status',
  11: 'Gains, Income & Networks',
  12: 'Expenses, Rest & Foreign Ties',
};

function wholeSignHouse(signIndex: number, lagnaSignIndex: number): number {
  return ((signIndex - lagnaSignIndex + 12) % 12) + 1;
}

// ============================================================================
// #4 Three-Part House-Based Age-Span Mapping (Vayavya)
// ============================================================================

export function buildVayavyaAnalysis(
  calcResult: CalculationResult,
): AshtakavargaVayavyaAnalysis {
  const sarvaSigns = calcResult.phase2.ashtakavarga.sarva.signs;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  const defs: Array<{
    id: AshtakavargaVayavyaSegment['id'];
    label: string;
    ageRange: string;
    houses: [number, number, number, number];
    focus: string;
  }> = [
    {
      id: 'early',
      label: 'Early Life (H1–H4)',
      ageRange: '1–33 yrs',
      houses: [1, 2, 3, 4],
      focus: 'foundations, family base, education, and early home environment',
    },
    {
      id: 'middle',
      label: 'Middle Life (H5–H8)',
      ageRange: '34–66 yrs',
      houses: [5, 6, 7, 8],
      focus: 'creative output, work, marriage/partnerships, and transformative growth',
    },
    {
      id: 'later',
      label: 'Later Life (H9–H12)',
      ageRange: '67–100 yrs',
      houses: [9, 10, 11, 12],
      focus: 'wisdom, legacy, gains, institutional respect, and detachment',
    },
  ];

  const raw = defs.map((def) => {
    const signIndices = def.houses.map((h) => (lagnaSignIndex + h - 1) % 12);
    const savSum = signIndices.reduce((acc, idx) => acc + sarvaSigns[idx], 0);
    return {
      ...def,
      signs: signIndices.map((idx) => SIGNS[idx].english) as [string, string, string, string],
      savSum,
    };
  });

  const total = raw.reduce((sum, s) => sum + s.savSum, 0);
  const ranked = [...raw].sort((a, b) => b.savSum - a.savSum);
  const rankMap = new Map(ranked.map((r, idx) => [r.id, idx + 1]));

  const segments: AshtakavargaVayavyaSegment[] = raw.map((item) => {
    const rank = rankMap.get(item.id) ?? 3;
    const sharePct = total > 0 ? Math.round((item.savSum / total) * 1000) / 10 : 0;
    const reading =
      rank === 1
        ? `Strongest life-phase total (${item.savSum} bindus, ${sharePct}% of ${total}). Strongest momentum for ${item.focus}.`
        : rank === 3
          ? `Lightest life-phase total (${item.savSum} bindus, ${sharePct}% of ${total}). Emphasizes patience, selective effort, and steady support for ${item.focus}.`
          : `Steady middle share (${item.savSum} bindus, ${sharePct}% of ${total}) balancing effort and support across ${item.focus}.`;
    return {
      id: item.id,
      label: item.label,
      ageRange: item.ageRange,
      houses: item.houses,
      signs: item.signs,
      savSum: item.savSum,
      sharePct,
      rank,
      reading,
    };
  });

  const strongest = ranked[0];
  const weakest = ranked[ranked.length - 1];
  const summary =
    `House-based age-span totals (total ${total} bindus): ` +
    `${strongest.label} (${strongest.ageRange}) carries the strongest SAV share at ${strongest.savSum} bindus, ` +
    `while ${weakest.label} (${weakest.ageRange}) is lightest at ${weakest.savSum}. ` +
    'Read alongside the Mahanibandha rashi-triad Khanda section above as two complementary classical perspectives on life-phase momentum.';

  return {
    segments,
    total,
    strongestId: strongest.id,
    weakestId: weakest.id,
    summary,
  };
}

// ============================================================================
// #5b Prasna (Horary) Timing — Lagna BAV & Lagna-Lord ↔ Karyesha Arc
// ============================================================================

export function buildPrasnaAnalysis(
  calcResult: CalculationResult,
  lagnaBav: AshtakavargaLagnaBavAnalysis,
): AshtakavargaPrasnaAnalysis {
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;
  const lagnaLord = SIGNS[lagnaSignIndex].lord as SevenPlanetId;
  const lagnaLordPos = calcResult.planets.find((p) => p.id === lagnaLord);
  const lagnaLordSignIndex = lagnaLordPos?.signIndex ?? lagnaSignIndex;
  const lagnaBindus = lagnaBav.natalLagnaBindus;

  const houses: AshtakavargaPrasnaHouseRow[] = Array.from({ length: 12 }, (_, idx) => {
    const house = idx + 1;
    const signIndex = (lagnaSignIndex + house - 1) % 12;
    const karyesha = SIGNS[signIndex].lord as SevenPlanetId;
    const karyeshaSignIndex =
      calcResult.planets.find((p) => p.id === karyesha)?.signIndex ?? signIndex;

    // Count SAV bindus along the zodiac arc from Lagna lord sign to Karyesha sign (inclusive)
    const diff = (karyeshaSignIndex - lagnaLordSignIndex + 12) % 12;
    const arcSpanSigns = diff === 0 ? 1 : diff + 1;
    let bindusBetweenArc = 0;
    for (let step = 0; step < arcSpanSigns; step++) {
      bindusBetweenArc += av.sarva.signs[(lagnaLordSignIndex + step) % 12];
    }

    const karyeshaBavInHouse = av.bhinna[karyesha].signs[signIndex];
    const lagnaLordBavInHouse = av.bhinna[lagnaLord].signs[signIndex];

    const ripeness: AshtakavargaPrasnaHouseRow['ripeness'] =
      lagnaBindus >= 4 && karyeshaBavInHouse >= 5 && av.sarva.signs[signIndex] >= 28
        ? 'Swift / Supported'
        : karyeshaBavInHouse <= 2 || av.sarva.signs[signIndex] < 24
          ? 'Delayed / Effortful'
          : 'Steady / Moderate';

    const reading =
      `Inquiry house H${house} (${HOUSE_SHORT_LABEL[house]}, lord ${karyesha}): ` +
      `arc from Lagna lord ${lagnaLord} (${SIGNS[lagnaLordSignIndex].short}) to ${karyesha} (${SIGNS[karyeshaSignIndex].short}) spans ${arcSpanSigns} sign(s) holding ${bindusBetweenArc} SAV bindus. ` +
      `Karyesha ${karyesha} holds ${karyeshaBavInHouse}/8 BAV in H${house} (Lagna BAV = ${lagnaBindus}/8). ` +
      (ripeness === 'Swift / Supported'
        ? 'Traditional Prasna readiness suggests clear support and smoother timing when the query lord is active.'
        : ripeness === 'Steady / Moderate'
          ? 'Outcome unfolds steadily with follow-through; verify timing against running dasha and Kakshya transits.'
          : 'Calls for patience, clearer preparation, and waiting for a stronger transit or sub-period before committing.');

    return {
      house,
      topic: HOUSE_SHORT_LABEL[house],
      signName: SIGNS[signIndex].english,
      lagnaLord,
      karyesha,
      lagnaBindus,
      bindusBetweenArc,
      arcSpanSigns,
      karyeshaBavInHouse,
      lagnaLordBavInHouse,
      ripeness,
      reading,
    };
  });

  return {
    lagnaBavAtAscendant: lagnaBindus,
    lagnaLord,
    lagnaLordSignName: SIGNS[lagnaLordSignIndex].english,
    houses,
    note:
      'Prasna Marga-inspired Ashtakavarga check applied to the natal Lagna as a baseline query lens: compares Lagna BAV, the SAV bindus connecting the Lagna lord to the house-of-inquiry lord (Karyesha), and the Karyesha’s own BAV inside that house. For a live horary question, cast a chart for the moment of the question.',
  };
}

// ============================================================================
// #6 House-Level Prastara Contributor Cross-Check
// ============================================================================

export function buildHouseContributorDiagnostics(
  calcResult: CalculationResult,
): AshtakavargaHouseContributorDiagnostic[] {
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  // Always audit key life pillars + any lean house (< 25 SAV)
  const targetHouses = new Set<number>([2, 4, 5, 7, 10]);
  for (let h = 1; h <= 12; h++) {
    const signIndex = (lagnaSignIndex + h - 1) % 12;
    if (av.sarva.signs[signIndex] < 25) targetHouses.add(h);
  }

  return Array.from(targetHouses)
    .sort((a, b) => a - b)
    .map((house) => {
      const signIndex = (lagnaSignIndex + house - 1) % 12;
      const signName = SIGNS[signIndex].english;
      const savBindus = av.sarva.signs[signIndex];

      const bavByPlanet = {} as Record<SevenPlanetId, number>;
      for (const p of SEVEN_PLANETS) {
        bavByPlanet[p] = av.bhinna[p].signs[signIndex];
      }

      // Check who gave a bindu inside the house's OWN Kakshya (key lord's BAV in this sign)
      const houseLord = SIGNS[signIndex].lord as SevenPlanetId;
      const lordContributors = av.kakshyaMap[houseLord]?.[signIndex] ?? [];
      const jupGave = lordContributors.includes('Jupiter');
      const venGave = lordContributors.includes('Venus');
      const satGave = lordContributors.includes('Saturn');
      const merGave = lordContributors.includes('Mercury');
      const marGave = lordContributors.includes('Mars');

      const contributorsPresent = SEVEN_PLANETS.filter((p) => bavByPlanet[p] >= 4);

      let patternTag = 'Balanced Support';
      let diagnosticReading =
        `In H${house} ${signName} (${savBindus} SAV; lord ${houseLord}), ${houseLord}'s Prastara row is backed by ${lordContributors.length > 0 ? lordContributors.join(', ') : 'no contributors'}. `;

      if (house === 7 && savBindus < 28 && !jupGave && !venGave && satGave) {
        patternTag = 'Timing / Ideological Alignment';
        diagnosticReading +=
          'Classic Prastara diagnostic: both Jupiter and Venus withhold a bindu from the 7th lord here while Saturn contributes one — relationship friction tends to stem from timing delays, differing philosophies, or duty demands rather than hostility.';
      } else if (house === 7 && (!jupGave || !venGave)) {
        patternTag = 'Relational Nuance';
        diagnosticReading +=
          `In the 7th lord’s row, Jupiter=${jupGave ? '1' : '0'} and Venus=${venGave ? '1' : '0'} (Saturn=${satGave ? '1' : '0'}). ${
            !venGave
              ? 'Withheld Venus bindu asks for deliberate warmth and explicit expectations. '
              : ''
          }${
            !jupGave
              ? 'Withheld Jupiter bindu highlights aligning shared values and long-term goals early.'
              : ''
          }`.trim();
      } else if (house === 10 && savBindus < 28 && !jupGave && satGave) {
        patternTag = 'Steady Climb Over Luck';
        diagnosticReading +=
          'Saturn supports the 10th lord while Jupiter withholds a bindu — career growth comes reliably through persistent execution, reputation, and patience rather than effortless windfalls.';
      } else if (savBindus < 25 && !jupGave && !merGave) {
        patternTag = 'Lean Guidance Band';
        diagnosticReading +=
          `Both Jupiter and Mercury withhold bindus in the ${houseLord} row inside a lean (<25 SAV) house — focus on structured planning, trusted advice, and clear documentation.`;
      } else if (savBindus >= 30 && jupGave && (venGave || merGave)) {
        patternTag = 'Benefic Convergence';
        diagnosticReading +=
          'Strong benefic contributors reinforce this house’s lord inside an already elevated SAV sign, supporting smoother growth during active dashas.';
      } else if (!jupGave && !venGave && (marGave || satGave)) {
        patternTag = 'Effort-Driven House';
        diagnosticReading +=
          'Structural planets (Mars/Saturn) supply support where Jupiter/Venus step back — results favor discipline, resilience, and practical systems.';
      } else {
        diagnosticReading +=
          `${contributorsPresent.length}/7 planets carry ≥4 BAV here (${contributorsPresent.join(', ') || 'none'}). Read exact house timing via ${houseLord}’s Prastara row above.`;
      }

      return {
        house,
        topic: HOUSE_SHORT_LABEL[house],
        signIndex,
        signName,
        savBindus,
        contributorsPresent,
        bavByPlanet,
        patternTag,
        diagnosticReading,
      };
    });
}

// ============================================================================
// #7 Varshaphala (Annual Solar Return) Muntha Ashtakavarga Overlay
// ============================================================================

export function buildVarshaphalaOverlay(
  calcResult: CalculationResult,
  asOfDateIso: string,
): AshtakavargaVarshaphalaOverlay {
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSignIndex = calcResult.ascendant.signIndex;

  // Derive completed years from birth localIso and target asOfDateIso
  const birthDatePart = (calcResult.timezone.localIso ?? '').slice(0, 10);
  const [bY, bM, bD] = birthDatePart.split('-').map(Number);
  const [tY, tM, tD] = asOfDateIso.split('-').map(Number);

  let completedYears = 0;
  if (Number.isFinite(bY) && Number.isFinite(tY)) {
    completedYears = tY - bY;
    if (
      Number.isFinite(bM) &&
      Number.isFinite(tM) &&
      (tM < bM || (tM === bM && Number.isFinite(bD) && Number.isFinite(tD) && tD < bD))
    ) {
      completedYears -= 1;
    }
    completedYears = Math.max(0, completedYears);
  }

  const yearNumber = completedYears + 1;
  const munthaSignIndex = (lagnaSignIndex + completedYears) % 12;
  const munthaSignName = SIGNS[munthaSignIndex].english;
  const munthaHouseFromNatalLagna = wholeSignHouse(munthaSignIndex, lagnaSignIndex);
  const munthaLord = SIGNS[munthaSignIndex].lord as SevenPlanetId;

  const munthaSavBindus = av.sarva.signs[munthaSignIndex];
  const munthaLordBavInMuntha = av.bhinna[munthaLord].signs[munthaSignIndex];

  const planetBavInMuntha = {} as Record<SevenPlanetId, number>;
  for (const p of SEVEN_PLANETS) {
    planetBavInMuntha[p] = av.bhinna[p].signs[munthaSignIndex];
  }

  const yearGrade: AshtakavargaVarshaphalaOverlay['yearGrade'] =
    munthaSavBindus >= 30 && munthaLordBavInMuntha >= 4
      ? 'Auspicious & Flowing'
      : munthaSavBindus < 25 || munthaLordBavInMuntha <= 2
        ? 'Effortful / Pacing Advised'
        : 'Balanced & Productive';

  const headline =
    `Year ${yearNumber} (${asOfDateIso}) · Muntha in ${munthaSignName} (H${munthaHouseFromNatalLagna}, lord ${munthaLord}) — ${yearGrade}.`;

  const reading =
    `At age ${completedYears} completed (Year ${yearNumber}), the annual Muntha progresses to ${munthaSignName} (natal H${munthaHouseFromNatalLagna}: ${HOUSE_SHORT_LABEL[munthaHouseFromNatalLagna]}). ` +
    `Natal SAV in ${munthaSignName} is ${munthaSavBindus} bindus and Muntha lord ${munthaLord} holds ${munthaLordBavInMuntha}/8 BAV there. ` +
    (yearGrade === 'Auspicious & Flowing'
      ? 'Both the annual sign and its ruler carry strong natal Ashtakavarga backing — classically supportive for visible progress, initiative, and smoother returns in that house’s themes.'
      : yearGrade === 'Balanced & Productive'
        ? 'The solar year offers workable, steady momentum; lean on the planets carrying 5+ BAV in the Muntha sign (and check the Tajika annual return tab for exact Varshesha and Sahams).'
        : 'The annual Muntha occupies a leaner natal Ashtakavarga band — emphasize pacing, conservation of energy, realistic deadlines, and steady follow-through.');

  return {
    asOfDateIso,
    completedYears,
    yearNumber,
    munthaSignIndex,
    munthaSignName,
    munthaHouseFromNatalLagna,
    munthaLord,
    munthaSavBindus,
    munthaLordBavInMuntha,
    planetBavInMuntha,
    yearGrade,
    headline,
    reading,
    note:
      'Natal BAV & SAV projected onto the Tajika annual Muntha sign (computed from natal Lagna + completed years). For the full Varshaphala solar-return chart, exact Varshesha Panchadhikari lordship, and Mudda dasha, open the Systems → Tajika / Annual Return view.',
  };
}
