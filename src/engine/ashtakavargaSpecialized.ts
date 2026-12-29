import type {
  AshtakavargaConjunctionWinnerRow,
  AshtakavargaContributorId,
  AshtakavargaKarakaCountingRow,
  AshtakavargaMargaRow,
  AshtakavargaMediniLens,
  AshtakavargaMicroKakshyaRow,
  AshtakavargaModalityQuad,
  AshtakavargaPakaLagnaAnalysis,
  AshtakavargaPakaLagnaRow,
  AshtakavargaSpecializedTechniques,
  CalculationResult,
  SevenPlanetId,
  TransitOverlayResult,
} from '../shared/types.ts';
import { KAKSHYA_LORDS } from './ashtakavarga.ts';
import { NAKSHATRAS, SIGNS } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';

/**
 * Rare & Specialized Ashtakavarga Prediction Techniques:
 * 1. Sun & Moon Micro-Kakshya Timing (~3.75d Sun, ~6–7h Moon boundary flips)
 * 2. BAV Event-Specific Karaka Counting (counted from Karaka planet, × Sodhya Pinda)
 * 3. Alternate SAV Modality Quads (Kendra 1–4–7–10 / Panapara 2–5–8–11 / Apoklima 3–6–9–12)
 * 4. Ashtakavarga Marga (Saturn + Moon joint BAV buffer for Ashtama / Ardhastama / Sade Sati)
 * 5. Graha-Yuddha & Combustion BAV Arbiter (higher BAV in conjunction sign dominates)
 * 6. Paka Lagna (Lagna Lord transit through SAV signs)
 * 7. Mundane & Financial Astrology Lens (Medini Jyotish — Jupiter/Saturn SAV & Sun/Mer flips)
 *
 * Strictly ethical, non-fatalistic, and never medical/financial advice.
 */

function wholeSignHouse(signIndex: number, lagnaSignIndex: number): number {
  return ((signIndex - lagnaSignIndex + 12) % 12) + 1;
}

function normalizeMod12(value: number): number {
  return (((Math.trunc(value) - 1) % 12) + 12) % 12;
}

function normalizeMod27(value: number): number {
  return (((Math.trunc(value) - 1) % 27) + 27) % 27;
}

function angularSeparation(lonA: number, lonB: number): number {
  const diff = Math.abs(((lonA - lonB + 540) % 360) - 180);
  return Math.round(diff * 100) / 100;
}

function formatDurationDays(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return 'imminent';
  if (days < 1) {
    const hours = Math.max(0.5, Math.round(days * 24 * 10) / 10);
    return `~${hours}h`;
  }
  return `~${Math.round(days * 10) / 10}d`;
}

// ============================================================================
// 1. Sun & Moon Micro-Kakshya Timing
// ============================================================================

function buildMicroKakshyaTiming(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaMicroKakshyaRow[] {
  const av = calcResult.phase2.ashtakavarga;
  const targets: Array<{ planet: 'Sun' | 'Moon'; defaultSpeedDegPerDay: number }> = [
    { planet: 'Sun', defaultSpeedDegPerDay: 0.9856 },
    { planet: 'Moon', defaultSpeedDegPerDay: 13.1764 },
  ];

  return targets.map(({ planet, defaultSpeedDegPerDay }) => {
    const natalPos = calcResult.planets.find((p) => p.id === planet)!;
    const tp = transitOverlay?.planets.find((p) => p.id === planet) ?? null;

    const useLive = Boolean(tp);
    const signIndex = useLive && tp ? tp.signIndex : natalPos.signIndex;
    const degreeInSign = useLive && tp ? tp.longitude % 30 : natalPos.degreeInSign;
    const speedDegPerDay =
      useLive &&
      tp &&
      typeof tp.speedLongitude === 'number' &&
      Number.isFinite(tp.speedLongitude) &&
      Math.abs(tp.speedLongitude) > 0.05
        ? Math.abs(tp.speedLongitude)
        : defaultSpeedDegPerDay;

    const kakshyaIndex = Math.min(7, Math.floor(degreeInSign / 3.75));
    const kakshyaLord = KAKSHYA_LORDS[kakshyaIndex] as AshtakavargaContributorId;
    const currentBindu = av.kakshyaMap[planet][signIndex].includes(kakshyaLord);

    const nextTotalIdx = kakshyaIndex + 1;
    const nextSignIndex = nextTotalIdx >= 8 ? (signIndex + 1) % 12 : signIndex;
    const nextKakshyaIdx = nextTotalIdx % 8;
    const nextKakshyaLord = KAKSHYA_LORDS[nextKakshyaIdx] as AshtakavargaContributorId;
    const nextBindu = av.kakshyaMap[planet][nextSignIndex].includes(nextKakshyaLord);

    const degToNextBoundary = Math.round(((kakshyaIndex + 1) * 3.75 - degreeInSign) * 100) / 100;
    const estTimeToNext = formatDurationDays(degToNextBoundary / speedDegPerDay);

    const flipType: AshtakavargaMicroKakshyaRow['flipType'] =
      !currentBindu && nextBindu
        ? '0 → 1 (Opening)'
        : currentBindu && !nextBindu
          ? '1 → 0 (Quieting)'
          : currentBindu && nextBindu
            ? '1 → 1 (Sustained)'
            : '0 → 0 (Quiet)';

    const reading =
      `${useLive ? 'Live' : 'Natal'} ${planet} is at ${SIGNS[signIndex].english} ${degreeInSign.toFixed(2)}° in ${kakshyaLord} kakshya (${currentBindu ? '1' : '0'} bindu). ` +
      `Next boundary in ${degToNextBoundary.toFixed(2)}° (${estTimeToNext}) enters ${SIGNS[nextSignIndex].english} ${nextKakshyaLord} kakshya → ${flipType}. ` +
      (flipType === '0 → 1 (Opening)'
        ? 'Support opens right at the boundary — favorable short-term trigger once dasha & slow transits align.'
        : flipType === '1 → 0 (Quieting)'
          ? 'Support softens after the boundary — prioritize finalizing key decisions before the shift.'
          : flipType === '1 → 1 (Sustained)'
            ? 'Continuous supportive micro-window across the transition.'
            : 'Quiet stretch across the boundary — suited for preparation rather than launches.');

    return {
      planet,
      context: useLive ? 'live_transit' : 'natal_placement',
      signName: SIGNS[signIndex].english,
      degreeInSign: Math.round(degreeInSign * 100) / 100,
      kakshyaIndex,
      kakshyaLord,
      currentBindu,
      nextKakshyaLord,
      nextSignName: SIGNS[nextSignIndex].english,
      nextBindu,
      flipType,
      degToNextBoundary,
      estTimeToNext,
      reading,
    };
  });
}

// ============================================================================
// 2. BAV Event-Specific Karaka Counting (counted from Karaka, × Pinda)
// ============================================================================

function buildKarakaCounting(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaKarakaCountingRow[] {
  const av = calcResult.phase2.ashtakavarga;
  const sodhita = av.sodhita ?? null;
  const lagnaSign = calcResult.ascendant.signIndex;

  const signOf = (p: SevenPlanetId) =>
    calcResult.planets.find((pos) => pos.id === p)?.signIndex ?? lagnaSign;

  const specs: Array<{
    id: AshtakavargaKarakaCountingRow['id'];
    label: string;
    karakaPlanet: SevenPlanetId;
    targetSignIndex: number;
    countedRule: string;
    noteSuffix: string;
  }> = [
    {
      id: 'father',
      label: 'Father & Paternal Lineage (Care Window)',
      karakaPlanet: 'Sun',
      targetSignIndex: (signOf('Sun') + 8) % 12,
      countedRule: '9th sign from natal Sun × Sun Sodhya Pinda',
      noteSuffix:
        'Check-in & supportive care sensitivity window when Saturn crosses these trines — never a prediction of loss or harm.',
    },
    {
      id: 'mother',
      label: 'Mother & Maternal Home (Care Window)',
      karakaPlanet: 'Moon',
      targetSignIndex: (signOf('Moon') + 3) % 12,
      countedRule: '4th sign from natal Moon × Moon Sodhya Pinda',
      noteSuffix:
        'Domestic care & rest sensitivity window when Saturn crosses these trines — never a prediction of loss or harm.',
    },
    {
      id: 'siblings',
      label: 'Siblings & Shared Initiatives (Care Window)',
      karakaPlanet: 'Mars',
      targetSignIndex: (signOf('Mars') + 2) % 12,
      countedRule: '3rd sign from natal Mars × Mars Sodhya Pinda',
      noteSuffix:
        'Patient communication & pacing window for siblings/teammates when Saturn crosses these trines — never a crisis forecast.',
    },
    {
      id: 'santana',
      label: 'Children, Learning & Creativity (Santana)',
      karakaPlanet: 'Jupiter',
      targetSignIndex: (signOf('Jupiter') + 4) % 12,
      countedRule: '5th sign from natal Jupiter × Jupiter Sodhya Pinda',
      noteSuffix:
        'Traditionally highlighted when Jupiter or the 5th lord transits the resulting Rashi or trinal Nakshatras.',
    },
    {
      id: 'vivaha',
      label: 'Marriage & Partnerships (Vivaha)',
      karakaPlanet: 'Venus',
      targetSignIndex: (signOf('Venus') + 6) % 12,
      countedRule: '7th sign from natal Venus × Venus Sodhya Pinda (paired with H7 from Lagna)',
      noteSuffix:
        'Traditionally highlighted for partnership milestones when Jupiter or Venus transits the resulting Rashi or trinal Nakshatras.',
    },
  ];

  return specs.map((spec) => {
    const targetSignName = SIGNS[spec.targetSignIndex].english;
    let targetBindus = av.bhinna[spec.karakaPlanet].signs[spec.targetSignIndex];
    if (spec.id === 'vivaha') {
      const h7LagnaSign = (lagnaSign + 6) % 12;
      targetBindus =
        av.bhinna.Venus.signs[spec.targetSignIndex] + av.bhinna.Venus.signs[h7LagnaSign];
    }

    const sodhyaPinda = sodhita ? sodhita.pindaByPlanet[spec.karakaPlanet].sodhyaPinda : null;
    const product = sodhyaPinda !== null ? sodhyaPinda * targetBindus : null;

    const triggerRashiIdx = product && product > 0 ? normalizeMod12(product) : null;
    const triggerNakIdx = product && product > 0 ? normalizeMod27(product) : null;

    const triggerRashiSignName = triggerRashiIdx !== null ? SIGNS[triggerRashiIdx].english : null;
    const triggerNakshatraNumber = triggerNakIdx !== null ? triggerNakIdx + 1 : null;
    const triggerNakshatraName = triggerNakIdx !== null ? NAKSHATRAS[triggerNakIdx].name : null;
    const trineNakshatraNames =
      triggerNakIdx !== null
        ? [0, 9, 18].map((offset) => NAKSHATRAS[(triggerNakIdx + offset) % 27].name)
        : [];

    const liveMatchingTransits: string[] = [];
    if (transitOverlay && triggerRashiIdx !== null) {
      for (const tp of transitOverlay.planets) {
        if (tp.id !== 'Jupiter' && tp.id !== 'Saturn' && tp.id !== spec.karakaPlanet) continue;
        if (tp.signIndex === triggerRashiIdx) {
          liveMatchingTransits.push(`${tp.id} in ${triggerRashiSignName}`);
        }
        if (trineNakshatraNames.includes(tp.nakshatraName)) {
          liveMatchingTransits.push(`${tp.id} in ${tp.nakshatraName}`);
        }
      }
    }

    const reading =
      product !== null && triggerRashiSignName && triggerNakshatraName
        ? `${spec.countedRule}: ${targetBindus} bindu(s) in ${targetSignName} × Pinda ${sodhyaPinda} = ${product} → ${triggerRashiSignName} / #${triggerNakshatraNumber} ${triggerNakshatraName} (trines: ${trineNakshatraNames.slice(1).join(', ')}). ${spec.noteSuffix}`
        : `${spec.countedRule}: ${targetBindus} bindu(s) in ${targetSignName}. Product is 0 or Pinda unavailable — monitor the Karaka’s dasha and direct house transits instead.`;

    return {
      id: spec.id,
      label: spec.label,
      karakaPlanet: spec.karakaPlanet,
      countedRule: spec.countedRule,
      targetSignName,
      targetBindus,
      sodhyaPinda,
      product,
      triggerRashiSignName,
      triggerNakshatraNumber,
      triggerNakshatraName,
      trineNakshatraNames,
      liveMatchingTransits,
      reading,
    };
  });
}

// ============================================================================
// 3. Alternate SAV Modality Quads (Kendra / Panapara / Apoklima = 337)
// ============================================================================

function buildModalityQuads(calcResult: CalculationResult): {
  quads: AshtakavargaModalityQuad[];
  total: number;
} {
  const sarva = calcResult.phase2.ashtakavarga.sarva.signs;
  const lagna = calcResult.ascendant.signIndex;

  const defs: Array<{
    id: AshtakavargaModalityQuad['id'];
    label: string;
    houses: [number, number, number, number];
    theme: string;
  }> = [
    {
      id: 'kendra',
      label: 'Kendra Quad (Angles: 1–4–7–10)',
      houses: [1, 4, 7, 10],
      theme: 'Action, visible leadership, home foundations, partnerships & career structure',
    },
    {
      id: 'panapara',
      label: 'Panapara Quad (Succedent: 2–5–8–11)',
      houses: [2, 5, 8, 11],
      theme: 'Emotional fulfillment, wealth accumulation, creativity, reserves & gains',
    },
    {
      id: 'apoklima',
      label: 'Apoklima Quad (Cadent: 3–6–9–12)',
      houses: [3, 6, 9, 12],
      theme: 'Adaptability, effort, higher dharma, service & karmic release',
    },
  ];

  const raw = defs.map((d) => {
    const signIdxs = d.houses.map((h) => (lagna + h - 1) % 12);
    const savSum = signIdxs.reduce((s, idx) => s + sarva[idx], 0);
    return {
      ...d,
      signs: signIdxs.map((idx) => SIGNS[idx].english) as [string, string, string, string],
      savSum,
    };
  });

  const total = raw.reduce((s, r) => s + r.savSum, 0);
  const ranked = [...raw].sort((a, b) => b.savSum - a.savSum);
  const rankMap = new Map(ranked.map((r, i) => [r.id, i + 1]));

  const quads: AshtakavargaModalityQuad[] = raw.map((item) => {
    const rank = rankMap.get(item.id) ?? 3;
    const sharePct = total > 0 ? Math.round((item.savSum / total) * 1000) / 10 : 0;
    const reading =
      rank === 1
        ? `Dominant mode (${item.savSum} bindus, ${sharePct}% of ${total}): life momentum strongly flows through ${item.theme.toLowerCase()}.`
        : rank === 3
          ? `Lightest mode (${item.savSum} bindus, ${sharePct}% of ${total}): calls for deliberate practice around ${item.theme.toLowerCase()}.`
          : `Balanced mode (${item.savSum} bindus, ${sharePct}% of ${total}) supporting ${item.theme.toLowerCase()}.`;
    return {
      ...item,
      sharePct,
      rank,
      reading,
    };
  });

  return { quads, total };
}

// ============================================================================
// 4. Ashtakavarga Marga (Saturn + Moon Joint BAV Buffer)
// ============================================================================

function buildAshtakavargaMarga(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaMargaRow[] {
  const av = calcResult.phase2.ashtakavarga;
  const moonSign = calcResult.planets.find((p) => p.id === 'Moon')?.signIndex ?? calcResult.ascendant.signIndex;
  const liveSaturn = transitOverlay?.planets.find((p) => p.id === 'Saturn') ?? null;

  const defs: Array<{ id: AshtakavargaMargaRow['id']; label: string; houseFromMoon: number }> = [
    { id: 'ashtama_8', label: 'Ashtama Shani (8th from Moon)', houseFromMoon: 8 },
    { id: 'dhaiya_4', label: 'Ardhastama / Dhaiya (4th from Moon)', houseFromMoon: 4 },
    { id: 'rising_12', label: 'Sade Sati Rising (12th from Moon)', houseFromMoon: 12 },
    { id: 'peak_1', label: 'Sade Sati Peak (1st from Moon)', houseFromMoon: 1 },
    { id: 'setting_2', label: 'Sade Sati Setting (2nd from Moon)', houseFromMoon: 2 },
  ];

  return defs.map((def) => {
    const signIdx = (moonSign + def.houseFromMoon - 1) % 12;
    const saturnBav = av.bhinna.Saturn.signs[signIdx];
    const moonBav = av.bhinna.Moon.signs[signIdx];
    const combinedBav = saturnBav + moonBav;
    const savBindus = av.sarva.signs[signIdx];
    const isActiveNow = Boolean(liveSaturn && liveSaturn.signIndex === signIdx);

    const outcome: AshtakavargaMargaRow['outcome'] =
      saturnBav >= 4 && moonBav >= 4
        ? 'Restructuring with Payoff'
        : combinedBav >= 7 && saturnBav >= 3
          ? 'Steady Discipline'
          : 'Extra Pacing Advised';

    const reading =
      `Joint buffer ${combinedBav}/16 (Saturn ${saturnBav}/8 + Moon ${moonBav}/8, SAV ${savBindus}): ` +
      (outcome === 'Restructuring with Payoff'
        ? 'High bindus in both Saturn and Moon often turn this phase into durable restructuring with tangible material or career payoff.'
        : outcome === 'Steady Discipline'
          ? 'Balanced joint buffer — steady effort and calm emotional habits keep pressure productive.'
          : 'Lighter joint buffer — prioritize rest, realistic timelines, and emotional support rather than sudden risks.');

    return {
      id: def.id,
      label: def.label,
      signName: SIGNS[signIdx].english,
      houseFromMoon: def.houseFromMoon,
      saturnBav,
      moonBav,
      combinedBav,
      savBindus,
      outcome,
      isActiveNow,
      reading,
    };
  });
}

// ============================================================================
// 5. Graha-Yuddha & Combustion BAV Arbiter
// ============================================================================

function buildConjunctionFilter(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaConjunctionWinnerRow[] {
  const av = calcResult.phase2.ashtakavarga;
  const rows: AshtakavargaConjunctionWinnerRow[] = [];

  // Natal close conjunctions (<= 8 deg) and combustions vs Sun
  const natalSeven = SEVEN_PLANETS.map((p) => calcResult.planets.find((pos) => pos.id === p)!).filter(
    Boolean,
  );
  for (let i = 0; i < natalSeven.length; i++) {
    for (let j = i + 1; j < natalSeven.length; j++) {
      const a = natalSeven[i];
      const b = natalSeven[j];
      const sep = angularSeparation(a.longitude, b.longitude);
      const isCombustionPair =
        (a.id === 'Sun' && b.isCombust) || (b.id === 'Sun' && a.isCombust);
      if (!isCombustionPair && (a.signIndex !== b.signIndex || sep > 8)) continue;

      const signIdx = a.signIndex;
      const bavA = av.bhinna[a.id as SevenPlanetId].signs[signIdx];
      const bavB = av.bhinna[b.id as SevenPlanetId].signs[signIdx];
      const dominantPlanet: SevenPlanetId | 'Tie' =
        bavA > bavB ? (a.id as SevenPlanetId) : bavB > bavA ? (b.id as SevenPlanetId) : 'Tie';

      rows.push({
        context: isCombustionPair ? 'natal_combustion' : 'natal_conjunction',
        planetA: a.id as SevenPlanetId,
        planetB: b.id as SevenPlanetId,
        signName: SIGNS[signIdx].english,
        separationDeg: sep,
        bavA,
        bavB,
        dominantPlanet,
        reading:
          dominantPlanet === 'Tie'
            ? `Natal ${a.id}–${b.id} (${sep.toFixed(1)}° apart in ${SIGNS[signIdx].english}): equal BAV (${bavA}/8 each) — weigh Shadbala and dasha timing to arbitrate.`
            : `Natal ${a.id} (${bavA}/8) vs ${b.id} (${bavB}/8) in ${SIGNS[signIdx].english} (${sep.toFixed(1)}° apart): ${dominantPlanet} carries higher BAV and tends to steer joint transit expression.`,
      });
    }
  }

  // Live transit close conjunctions (<= 5 deg)
  if (transitOverlay) {
    const liveSeven = SEVEN_PLANETS.map((p) =>
      transitOverlay.planets.find((pos) => pos.id === p),
    ).filter((x): x is NonNullable<typeof x> => Boolean(x));

    for (let i = 0; i < liveSeven.length; i++) {
      for (let j = i + 1; j < liveSeven.length; j++) {
        const a = liveSeven[i];
        const b = liveSeven[j];
        if (a.signIndex !== b.signIndex) continue;
        const sep = angularSeparation(a.longitude, b.longitude);
        if (sep > 5) continue;
        const bavA = av.bhinna[a.id as SevenPlanetId].signs[a.signIndex];
        const bavB = av.bhinna[b.id as SevenPlanetId].signs[b.signIndex];
        const dominantPlanet: SevenPlanetId | 'Tie' =
          bavA > bavB ? (a.id as SevenPlanetId) : bavB > bavA ? (b.id as SevenPlanetId) : 'Tie';

        rows.push({
          context: 'live_conjunction',
          planetA: a.id as SevenPlanetId,
          planetB: b.id as SevenPlanetId,
          signName: a.signName,
          separationDeg: sep,
          bavA,
          bavB,
          dominantPlanet,
          reading:
            dominantPlanet === 'Tie'
              ? `Live transit conjunction ${a.id}–${b.id} (${sep.toFixed(1)}° in ${a.signName}): equal BAV (${bavA}/8).`
              : `Live transit ${a.id} (${bavA}/8) vs ${b.id} (${bavB}/8) in ${a.signName} (${sep.toFixed(1)}°): ${dominantPlanet} leads this conjunction window.`,
        });
      }
    }
  }

  return rows;
}

// ============================================================================
// 6. Paka Lagna — Lagna Lord Transit Through SAV
// ============================================================================

function buildPakaLagna(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaPakaLagnaAnalysis {
  const av = calcResult.phase2.ashtakavarga;
  const lagnaSign = calcResult.ascendant.signIndex;
  const lagnaLord = SIGNS[lagnaSign].lord as SevenPlanetId;
  const natalLordSign = calcResult.planets.find((p) => p.id === lagnaLord)?.signIndex ?? lagnaSign;
  const liveLord = transitOverlay?.planets.find((p) => p.id === lagnaLord) ?? null;

  const bandFor = (sav: number): AshtakavargaPakaLagnaRow['band'] =>
    sav >= 30 ? 'Peak Momentum' : sav >= 25 ? 'Steady' : 'Conservation / Pacing';

  const signs: AshtakavargaPakaLagnaRow[] = SIGNS.map((s) => {
    const savBindus = av.sarva.signs[s.index];
    return {
      signIndex: s.index,
      signName: s.english,
      houseFromLagna: wholeSignHouse(s.index, lagnaSign),
      savBindus,
      lagnaLordBav: av.bhinna[lagnaLord].signs[s.index],
      band: bandFor(savBindus),
      isNatalPosition: s.index === natalLordSign,
      isLiveTransit: Boolean(liveLord && liveLord.signIndex === s.index),
    };
  });

  const peakSigns = signs.filter((s) => s.band === 'Peak Momentum').map((s) => s.signName);
  const pacingSigns = signs.filter((s) => s.band === 'Conservation / Pacing').map((s) => s.signName);

  const liveSav = liveLord ? av.sarva.signs[liveLord.signIndex] : null;
  const liveBand = liveSav !== null ? bandFor(liveSav) : null;

  const summary = liveLord && liveSav !== null
    ? `Lagna lord ${lagnaLord} is currently transiting ${liveLord.signName} (H${liveLord.houseFromLagna}, ${liveSav} SAV → ${liveBand}). Peak personal-vitality months occur when ${lagnaLord} transits ${peakSigns.join(', ') || 'your highest-SAV signs'}.`
    : `Lagna lord ${lagnaLord} sits natally in ${SIGNS[natalLordSign].english}. Peak personal-energy transits occur when ${lagnaLord} moves through ${peakSigns.join(', ') || 'high-SAV signs'} (30+ SAV); pacing months fall in ${pacingSigns.join(', ') || 'lean signs'} (<25 SAV).`;

  return {
    lagnaLord,
    natalSignName: SIGNS[natalLordSign].english,
    liveSignName: liveLord?.signName ?? null,
    liveSav,
    liveBand,
    peakSigns,
    pacingSigns,
    signs,
    summary,
  };
}

// ============================================================================
// 7. Mundane & Financial Astrology Lens (Medini Jyotish)
// ============================================================================

function buildMediniLens(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
  microKakshya?: AshtakavargaMicroKakshyaRow[],
): AshtakavargaMediniLens {
  const av = calcResult.phase2.ashtakavarga;
  const jup = transitOverlay?.planets.find((p) => p.id === 'Jupiter') ?? null;
  const sat = transitOverlay?.planets.find((p) => p.id === 'Saturn') ?? null;
  const mer = transitOverlay?.planets.find((p) => p.id === 'Mercury') ?? null;

  const jupSav = jup ? av.sarva.signs[jup.signIndex] : null;
  const satSav = sat ? av.sarva.signs[sat.signIndex] : null;

  let macroBias: AshtakavargaMediniLens['macroBias'] = 'Consolidation / Mixed';
  if (jupSav !== null && satSav !== null) {
    if (jupSav >= 30 && satSav >= 28) macroBias = 'Expansion / Constructive';
    else if (jupSav < 25 && satSav < 26) macroBias = 'Caution / Defensive';
  }

  let mercuryKakshyaFlip: string | null = null;
  if (mer) {
    const deg = mer.longitude % 30;
    const kIdx = Math.min(7, Math.floor(deg / 3.75));
    const curLord = KAKSHYA_LORDS[kIdx];
    const nextIdx = (kIdx + 1) % 8;
    const nextSign = kIdx === 7 ? (mer.signIndex + 1) % 12 : mer.signIndex;
    const curB = av.kakshyaMap.Mercury[mer.signIndex].includes(curLord);
    const nextB = av.kakshyaMap.Mercury[nextSign].includes(KAKSHYA_LORDS[nextIdx]);
    mercuryKakshyaFlip = `${curLord} (${curB ? 1 : 0}) → ${KAKSHYA_LORDS[nextIdx]} (${nextB ? 1 : 0})`;
  }

  const sunRow = microKakshya?.find((r) => r.planet === 'Sun');
  const sunKakshyaFlip = sunRow ? sunRow.flipType : null;

  const summary =
    jup && sat && jupSav !== null && satSav !== null
      ? `Macro overlay for ${calcResult.ascendant.signName} chart: Jupiter in ${jup.signName} (${jupSav} SAV) & Saturn in ${sat.signName} (${satSav} SAV) → ${macroBias}. Short-term Sun flip: ${sunKakshyaFlip ?? '—'}; Mercury flip: ${mercuryKakshyaFlip ?? '—'}.`
      : 'Load a live transit overlay to score macro Jupiter/Saturn SAV cycle bias and short-term Sun/Mercury Kakshya inflection flips for national or incorporation charts.';

  return {
    hasLiveTransits: Boolean(jup && sat),
    macroBias,
    jupiterSignName: jup?.signName ?? null,
    jupiterSav: jupSav,
    saturnSignName: sat?.signName ?? null,
    saturnSav: satSav,
    mercuryKakshyaFlip,
    sunKakshyaFlip,
    summary,
    disclaimer:
      'Classical Medini Jyotish study lens only — NEVER financial, investment, trading, or market-timing advice.',
  };
}

// ============================================================================
// Public Builder
// ============================================================================

export function buildSpecializedTechniques(
  calcResult: CalculationResult,
  transitOverlay?: TransitOverlayResult | null,
): AshtakavargaSpecializedTechniques {
  const microKakshyaTiming = buildMicroKakshyaTiming(calcResult, transitOverlay);
  const karakaCounting = buildKarakaCounting(calcResult, transitOverlay);
  const { quads: modalityQuads, total: modalityTotal } = buildModalityQuads(calcResult);
  const ashtakavargaMarga = buildAshtakavargaMarga(calcResult, transitOverlay);
  const conjunctionFilter = buildConjunctionFilter(calcResult, transitOverlay);
  const pakaLagna = buildPakaLagna(calcResult, transitOverlay);
  const mediniLens = buildMediniLens(calcResult, transitOverlay, microKakshyaTiming);

  return {
    microKakshyaTiming,
    karakaCounting,
    modalityQuads,
    modalityTotal,
    ashtakavargaMarga,
    conjunctionFilter,
    pakaLagna,
    mediniLens,
    note:
      'Specialized Ashtakavarga techniques complementing the core BPHS/Mahanibandha report. Relative care windows are supportive pacing prompts — never predictions of death, crisis, or guaranteed financial/personal outcomes.',
  };
}
