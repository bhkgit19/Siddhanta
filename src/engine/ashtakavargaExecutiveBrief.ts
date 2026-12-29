import type {
  AshtakavargaActionTakeaway,
  AshtakavargaExecutiveBriefing,
  AshtakavargaEyeOpenerCard,
  AshtakavargaLifePillarTile,
  AshtakavargaPredictionReport,
} from '../shared/types.ts';

/**
 * Synthesizes every Ashtakavarga subsystem (BAV/SAV, Shodhana, Pinda, Flow,
 * Khanda, Vayavya, Lagna BAV 49, Samudaya, Chhidra/Poorna, Paired Bhavas,
 * House Prastara diagnostics, Sade Sati + AV Marga, Dik-SAV, Varshaphala
 * Muntha, D-9 Navamsha AV, Bhava Chalita shifts, Kakshya-Natha dilution,
 * Micro-Kakshya flips, Karaka counting, Paka Lagna, Zero-Bindu,
 * Confluence, Balancing, Remedies & Nodal Proxy) into one high-signal,
 * deeply predictive, plain-English Executive Briefing.
 *
 * Pure, deterministic, calm, ethical (zero fatalistic/death/financial advice).
 */

type InputReport = Omit<AshtakavargaPredictionReport, 'executiveBriefing'>;

function shortHouseTopic(topic: string): string {
  return topic.split(',')[0].trim();
}

export function buildExecutiveBriefing(report: InputReport): AshtakavargaExecutiveBriefing {
  const {
    overall,
    flow,
    khanda,
    timing,
    houses,
    planets,
    confluence,
    balancing,
    zeroBindu,
    remedialFocus,
    mahanibandhaReadings: mr,
  } = report;

  const {
    pairedBhavas,
    lagnaBav,
    chhidraPoorna,
    kakshyaYogaPinda,
    vayavya,
    houseContributors,
    varshaphalaOverlay,
    rareConcepts,
    directions,
    strongestDirection,
  } = mr;
  const { navamshaAv, bhavaChalitaCompare, kakshyaNathaAudit, shodhanaVariants, nodalOverlay } =
    rareConcepts;
  const {
    microKakshyaTiming,
    karakaCounting,
    modalityQuads,
    conjunctionFilter,
    pakaLagna,
    mediniLens,
  } = rareConcepts.specialized;

  const houseByNum = new Map(houses.map((h) => [h.house, h]));
  const planetById = new Map(planets.map((p) => [p.planet, p]));
  const pairById = new Map(pairedBhavas.map((p) => [p.id, p]));

  const sortedHouses = [...houses].sort(
    (a, b) => b.verdictScore - a.verdictScore || a.house - b.house,
  );
  const topHouse = sortedHouses[0];
  const secondHouse = sortedHouses[1];
  const leanNonDusthana = [...houses]
    .filter((h) => h.house !== 6 && h.house !== 8 && h.house !== 12)
    .sort((a, b) => a.savBindus - b.savBindus || a.verdictScore - b.verdictScore)[0];

  const sortedPlanets = [...planets].sort((a, b) => b.verdictScore - a.verdictScore);
  const leadPlanet = sortedPlanets[0];
  const supportPlanet = sortedPlanets[sortedPlanets.length - 1];

  const dominantModality = [...modalityQuads].sort((a, b) => a.rank - b.rank)[0];
  const strongVayavya = vayavya.segments.find((s) => s.rank === 1) ?? vayavya.segments[0];
  const strongKhanda = khanda.segments.find((s) => s.index === khanda.strongestSegment) ?? khanda.segments[0];

  // -------------------------------------------------------------------------
  // 1. Archetype Title & Personalized Story
  // -------------------------------------------------------------------------
  let archetypeTitle = 'Balanced, Effort-Responsive Builder';
  if (flow.status === 'Favorable' && lagnaBav.natalLagnaBindus >= 5) {
    archetypeTitle = 'Self-Propelled Architect with Built-In Wealth Flow';
  } else if (balancing.strongestGroup === 'Bandhuka' && dominantModality.id === 'kendra') {
    archetypeTitle = 'Dharmic Strategist Built for Visible Leadership';
  } else if (balancing.strongestGroup === 'Poshaka') {
    archetypeTitle = 'Network & Momentum Catalyst';
  } else if (balancing.strongestGroup === 'Sevaka') {
    archetypeTitle = 'Craft-First Achiever Through Persistent Mastery';
  } else if (flow.status === 'Reverse') {
    archetypeTitle = 'Precision Operator — Wealth Comes via Smart Boundaries';
  }

  const phaseAgreement =
    (strongKhanda.index === 1 && strongVayavya.id === 'early') ||
    (strongKhanda.index === 2 && strongVayavya.id === 'middle') ||
    (strongKhanda.index === 3 && strongVayavya.id === 'later');

  const arcContrastSentence = phaseAgreement
    ? `Both life-arc clocks agree: your ${strongVayavya.label.toLowerCase()} (${strongVayavya.ageRange}) carries the strongest raw SAV wind at your back.`
    : `Eye-opening life-arc contrast: the rashi-triad Khanda peaks in ${strongKhanda.lifePhase} (${khanda.yogaName}), while the house-based Vayavya clock peaks in ${strongVayavya.ageRange} (${strongVayavya.label}) — giving you two distinct momentum crests rather than one narrow window.`;

  const archetypeStory =
    `Across all 337 SAV bindus plus your ${lagnaBav.grandTotal}-bindu Lagna table, your strongest pillar is H${topHouse.house} (${topHouse.signName}, ${topHouse.savBindus} SAV — ${shortHouseTopic(topHouse.topic)}), backed by H${secondHouse.house} (${secondHouse.savBindus} SAV). ` +
    `${leadPlanet.planet} leads your planetary engine (${leadPlanet.verdictScore}/100, ${leadPlanet.strengthBand}), while ${dominantModality.label.split(' ')[0]} houses dominate (${dominantModality.savSum} bindus, ${dominantModality.sharePct}%), and ${balancing.strongestGroup} leads the four purushartha triads. ` +
    `${arcContrastSentence} ` +
    `Your wealth pipe (H10 ${flow.h10} → H11 ${flow.h11} → H12 ${flow.h12} → H1 ${flow.h1}) is ${flow.status.toLowerCase()}, meaning ${
      flow.status === 'Favorable'
        ? 'earned effort converts cleanly into gains and recovery stays resilient.'
        : flow.status === 'Mixed'
          ? 'income and outflow alternate — deliberate saving rules turn moderate bindus into durable wealth.'
          : 'outflow pressure competes with income, so structured reserves multiply everything you earn.'
    }`;

  // -------------------------------------------------------------------------
  // 2. Core Signal Strip (6 sharp numeric chips)
  // -------------------------------------------------------------------------
  const coreSignals: AshtakavargaExecutiveBriefing['coreSignals'] = [
    {
      label: 'Lagna Vitality (BAV)',
      value: `${lagnaBav.natalLagnaBindus}/8 · ${lagnaBav.vitalityBand.split(' ')[0]}`,
      tone: lagnaBav.natalLagnaBindus >= 5 ? 'positive' : lagnaBav.natalLagnaBindus >= 3 ? 'accent' : 'warning',
    },
    {
      label: 'SAV Wealth Flow',
      value: `${flow.status} (${flow.favorableCount}/3)`,
      tone: flow.status === 'Favorable' ? 'positive' : flow.status === 'Mixed' ? 'accent' : 'warning',
    },
    {
      label: 'Strongest House',
      value: `H${topHouse.house} ${topHouse.signName.slice(0, 3)} (${topHouse.savBindus})`,
      tone: topHouse.savBindus >= 30 ? 'positive' : 'accent',
    },
    {
      label: 'Extremes (0 / 8)',
      value: `${chhidraPoorna.chhidraCells.length} Void · ${chhidraPoorna.poornaCells.length} Full`,
      tone: chhidraPoorna.chhidraCells.length > 0 ? 'warning' : 'positive',
    },
    {
      label: `Year ${varshaphalaOverlay.yearNumber} Muntha`,
      value: `${varshaphalaOverlay.munthaSignName.slice(0, 3)} H${varshaphalaOverlay.munthaHouseFromNatalLagna} (${varshaphalaOverlay.munthaSavBindus})`,
      tone:
        varshaphalaOverlay.yearGrade === 'Auspicious & Flowing'
          ? 'positive'
          : varshaphalaOverlay.yearGrade === 'Balanced & Productive'
            ? 'accent'
            : 'warning',
    },
    {
      label: 'Lead Planet',
      value: `${leadPlanet.planet} (${leadPlanet.verdictScore}/100)`,
      tone: leadPlanet.verdictScore >= 68 ? 'positive' : leadPlanet.verdictScore >= 48 ? 'accent' : 'warning',
    },
  ];

  // -------------------------------------------------------------------------
  // 3. Four-Tile Life Pillars Dashboard
  // -------------------------------------------------------------------------
  const h10 = houseByNum.get(10)!;
  const h11 = houseByNum.get(11)!;
  const h7 = houseByNum.get(7)!;
  const h4 = houseByNum.get(4)!;
  const h2 = houseByNum.get(2)!;
  const wealthPair = pairById.get('wealth_retention')!;
  const partnerPair = pairById.get('partnership_balance')!;
  const peacePair = pairById.get('peace_vs_friction')!;
  const h7Diag = houseContributors.find((c) => c.house === 7);
  const venusD9 = navamshaAv.planetRows.find((r) => r.planet === 'Venus');
  const activeDashaPlanet = timing.currentDasha.mahaPlanet
    ? planetById.get(timing.currentDasha.mahaPlanet)
    : null;

  const pillars: AshtakavargaLifePillarTile[] = [
    {
      id: 'career_wealth',
      title: 'Career & Wealth Engine',
      status:
        flow.status === 'Favorable' && h11.savBindus >= 30
          ? 'Thriving'
          : wealthPair.status === 'Effortful'
            ? 'Watchful'
            : 'Steady',
      scoreLabel: `H10 ${h10.savBindus} · H11 ${h11.savBindus} · H2 ${h2.savBindus}`,
      headline: wealthPair.headline,
      detail: `${pairById.get('dharma_vs_karma')?.headline ?? ''} Peak Upachaya total is ${pairById.get('upachaya_growth')?.metrics[0]?.value ?? '—'} bindus.`,
      signals: [
        `Flow: ${flow.status}`,
        `Best D-1 House: H${topHouse.house} (${topHouse.savBindus})`,
        `Top Yoga-Pinda: ${kakshyaYogaPinda.topYogaPlanet}`,
      ],
    },
    {
      id: 'love_partnerships',
      title: 'Marriage & Partnerships',
      status:
        h7.savBindus >= 30 && venusD9?.band === 'Strong D-9 Backing'
          ? 'Thriving'
          : h7.savBindus < 25
            ? 'Watchful'
            : 'Steady',
      scoreLabel: `H7 ${h7.savBindus} SAV · D-9 H7 ${navamshaAv.d9SeventhHouseSav}`,
      headline: partnerPair.headline,
      detail: h7Diag
        ? `${h7Diag.patternTag}: ${h7Diag.diagnosticReading}`
        : `Venus in D-9 ${venusD9?.d9SignName ?? '—'} (${venusD9?.d9OwnBav ?? '—'}/8 BAV, ${venusD9?.band ?? '—'}).`,
      signals: [
        `Venus D-9: ${venusD9?.d9OwnBav ?? '—'}/8`,
        `H1 vs H7: ${partnerPair.metrics[2]?.value ?? '0'}`,
        h7Diag ? h7Diag.patternTag : 'Balanced H7',
      ],
    },
    {
      id: 'vitality_peace',
      title: 'Vitality, Peace & Resilience',
      status:
        lagnaBav.natalLagnaBindus >= 5 && peacePair.status === 'Favorable'
          ? 'Thriving'
          : peacePair.status === 'Effortful' || lagnaBav.natalLagnaBindus <= 2
            ? 'Watchful'
            : 'Steady',
      scoreLabel: `Lagna ${lagnaBav.natalLagnaBindus}/8 · H4 ${h4.savBindus}`,
      headline: `${lagnaBav.vitalityBand} · ${peacePair.headline}`,
      detail: `Lagna BAV holds ${lagnaBav.natalLagnaBindus}/8 bindus with H1 vs H12 SAV recovery balance ${flow.h1} vs ${flow.h12}. ${
        zeroBindu.activeTransitTriggers.length > 0
          ? `${zeroBindu.activeTransitTriggers.length} active malefic zero-bindu trigger(s) call for extra pacing.`
          : 'No live malefic currently crosses a direct zero-bindu sign.'
      }`,
      signals: [
        `Ghataka: ${balancing.groups.find((g) => g.id === 'Ghataka')?.status ?? '—'}`,
        `Zero-bindu cells: ${zeroBindu.cells.length}`,
        `Focus remedy: ${remedialFocus.focusPlanets[0] ?? '—'}`,
      ],
    },
    {
      id: 'timing_momentum',
      title: 'Current Chapter & Momentum',
      status:
        varshaphalaOverlay.yearGrade === 'Auspicious & Flowing' ||
        pakaLagna.liveBand === 'Peak Momentum'
          ? 'Active'
          : mr.activeSaturnPhaseLabel
            ? 'Watchful'
            : 'Steady',
      scoreLabel: `Dasha: ${timing.currentDasha.mahaLord ?? '—'}–${timing.currentDasha.antarLord ?? '—'}`,
      headline: varshaphalaOverlay.headline,
      detail: activeDashaPlanet
        ? `MD lord ${activeDashaPlanet.planet} holds ${activeDashaPlanet.verdictScore}/100 (${activeDashaPlanet.strengthBand}, Pinda rank #${activeDashaPlanet.pindaRank ?? '—'}/7). ${
            pakaLagna.liveSignName
              ? `Paka Lagna (${pakaLagna.lagnaLord}) sits in ${pakaLagna.liveSignName} (${pakaLagna.liveSav} SAV, ${pakaLagna.liveBand}).`
              : ''
          }`
        : `Running nodal Mahadasha (${timing.currentDasha.mahaLord ?? '—'}) — read via dispositor and proxy overlay.`,
      signals: [
        `Year ${varshaphalaOverlay.yearNumber}: ${varshaphalaOverlay.munthaSignName}`,
        mr.activeSaturnPhaseLabel ? mr.activeSaturnPhaseLabel.split('(')[0].trim() : 'Outside Sade Sati',
        `Live peak transits: ${confluence.livePeakCount}`,
      ],
    },
  ];

  // -------------------------------------------------------------------------
  // 4. Ranked Eye-Openers (Dynamic across ALL subsystems!)
  // -------------------------------------------------------------------------
  const eyeOpeners: AshtakavargaEyeOpenerCard[] = [];

  // Eye-Opener A: Chhidra (0) & Poorna (8) Paradox
  if (chhidraPoorna.poornaCells.length > 0 || chhidraPoorna.chhidraCells.length > 0) {
    const poornaFirst = chhidraPoorna.poornaCells[0];
    const chhidraFirst = chhidraPoorna.chhidraCells[0];
    eyeOpeners.push({
      id: 'chhidra-poorna',
      tag: 'Paradox',
      tone: chhidraFirst ? 'warning' : 'accent',
      title: poornaFirst && chhidraFirst
        ? `Maximum intensity (${poornaFirst.series} 8/8) alongside a blind spot (${chhidraFirst.series} 0/8)`
        : poornaFirst
          ? `${poornaFirst.series} hits full 8/8 saturation in ${poornaFirst.signName} — strength that can overheat`
          : `${chhidraFirst!.series} leaves a 0/8 Chhidra void in ${chhidraFirst!.signName}`,
      insight: [
        poornaFirst
          ? `Full 8/8 Poorna cells (${chhidraPoorna.poornaCells.map((c) => `${c.series}→${c.signName} H${c.houseFromLagna}`).join(', ')}) bring rare potency — yet paradoxically can trigger excess, rigidity, or perfectionist pressure rather than effortless calm.`
          : '',
        chhidraFirst
          ? `Zero-bindu Chhidra cells (${chhidraPoorna.chhidraCells.map((c) => `${c.series}→${c.signName} H${c.houseFromLagna}`).join(', ')}) mark thin support where rushing invites friction.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      evidence: [
        `${chhidraPoorna.poornaCells.length} Poorna (8/8)`,
        `${chhidraPoorna.chhidraCells.length} Chhidra (0/8)`,
        `${chhidraPoorna.nearPoornaCells.length} Near-Poorna (7/8)`,
      ],
      action:
        'Channel 8/8 Poorna areas with intentional restraint and boundaries; protect 0/8 Chhidra signs with backups, patience, and calm routines during malefic transits.',
    });
  }

  // Eye-Opener B: D-1 vs D-9 (Navamsha) Hidden Divergence
  const biggestD9Divergence = [...navamshaAv.planetRows]
    .map((r) => {
      const d1Own = planetById.get(r.planet)?.bavInOwnSign ?? r.d9OwnBav;
      return { row: r, d1Own, diff: r.d9OwnBav - d1Own };
    })
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
  if (biggestD9Divergence && Math.abs(biggestD9Divergence.diff) >= 2) {
    const { row, d1Own, diff } = biggestD9Divergence;
    const isUpgrade = diff > 0;
    eyeOpeners.push({
      id: 'd1-d9-shift',
      tag: 'Hidden Edge',
      tone: isUpgrade ? 'positive' : 'warning',
      title: isUpgrade
        ? `${row.planet} is stronger inside than it looks (D-1 ${d1Own}/8 → D-9 ${row.d9OwnBav}/8)`
        : `${row.planet} softens beneath the surface (D-1 ${d1Own}/8 → D-9 ${row.d9OwnBav}/8)`,
      insight: isUpgrade
        ? `In your Navamsha (D-9) Ashtakavarga, ${row.planet} jumps +${diff} bindus in ${row.d9SignName} (D-9 H${row.d9House}, SAV ${row.d9Sav}). Things ruled by ${row.planet} tend to ripen and outperform expectations with age, commitment, and maturity.`
        : `Outwardly ${row.planet} shows ${d1Own}/8 BAV in D-1, yet drops ${diff} bindus in D-9 ${row.d9SignName} (${row.d9OwnBav}/8, SAV ${row.d9Sav}). Results stay more durable when backed by steady values, ethics, and patience rather than short-term wins.`,
      evidence: [
        `D-9 Lagna SAV ${navamshaAv.d9LagnaSav}`,
        `D-9 H7 SAV ${navamshaAv.d9SeventhHouseSav}`,
        `Dispositor ${row.d9Dispositor} (${row.d9DispositorBavInD9}/8)`,
      ],
      action: isUpgrade
        ? `Play the long game with ${row.planet} matters — consistency compounds sharply in later chapters.`
        : `Pair ${row.planet} goals with accountability and realistic pacing instead of chasing rapid optics.`,
    });
  }

  // Eye-Opener C: Live Right Now (Active Transit + Micro-Kakshya + Sade Sati + Dilution)
  const activeMicroOpen = microKakshyaTiming.find((m) => m.flipType === '0 → 1 (Opening)');
  const activeMicroClose = microKakshyaTiming.find((m) => m.flipType === '1 → 0 (Quieting)');
  const liveHits = mr.pindaTriggers.filter((p) => p.liveMatchingTransits.length > 0);
  const liveZero = zeroBindu.activeTransitTriggers;
  const activeMarga = rareConcepts.specialized.ashtakavargaMarga.find((m) => m.isActiveNow);

  eyeOpeners.push({
    id: 'live-sky-now',
    tag: 'Active Now',
    tone: liveZero.length > 0 ? 'warning' : liveHits.length > 0 || activeMicroOpen ? 'positive' : 'accent',
    title: activeMarga
      ? `${activeMarga.label} active — Joint buffer ${activeMarga.combinedBav}/16 (${activeMarga.outcome})`
      : liveHits.length > 0
        ? `${liveHits.length} Shodhya Pinda timing trigger${liveHits.length === 1 ? '' : 's'} lit up right now`
        : activeMicroOpen
          ? `${activeMicroOpen.planet} Kakshya flips 0 → 1 in ${activeMicroOpen.estTimeToNext} (short-term opening)`
          : `${confluence.livePeakCount} Peak & ${confluence.liveSupportedCount} Supported live transit confluence row(s)`,
    insight: [
      activeMarga
        ? `Saturn currently transits ${activeMarga.signName} (Saturn BAV ${activeMarga.saturnBav}/8 + Moon BAV ${activeMarga.moonBav}/8 = ${activeMarga.combinedBav}/16) → ${activeMarga.outcome}.`
        : '',
      liveHits.length > 0
        ? `Active Pinda matches: ${liveHits.map((h) => `${h.planet} (${h.liveMatchingTransits[0]})`).join('; ')}.`
        : '',
      kakshyaNathaAudit.dilutedCount > 0
        ? `${kakshyaNathaAudit.dilutedCount} planet(s) sit in a 1-bindu Kakshya whose sub-lord is strained (combust, weak dignity, or dusthana) — expect gentler delivery than raw bindus suggest.`
        : '',
      activeMicroOpen
        ? `${activeMicroOpen.planet} enters ${activeMicroOpen.nextKakshyaLord} kakshya in ${activeMicroOpen.estTimeToNext} (0 → 1 opening).`
        : activeMicroClose
          ? `${activeMicroClose.planet} exits a supportive kakshya in ${activeMicroClose.estTimeToNext} (1 → 0 quieting).`
          : '',
      liveZero.length > 0
        ? `Vigilance flag: ${liveZero.map((z) => `${z.transitPlanet} crossing ${z.signName}`).join(', ')}.`
        : '',
    ]
      .filter(Boolean)
      .join(' ') || `Use the sticky Transit Snapshot bar above to inspect any future date — current Dasha is ${timing.currentDasha.label}.`,
    evidence: [
      `Muntha Yr ${varshaphalaOverlay.yearNumber}: ${varshaphalaOverlay.munthaSignName}`,
      pakaLagna.liveSignName ? `Paka Lagna: ${pakaLagna.liveSav} SAV` : `Lagna Lord: ${pakaLagna.lagnaLord}`,
      `Sun flip: ${microKakshyaTiming[0]?.flipType.split(' ')[0] ?? '—'}`,
    ],
    action: activeMicroOpen
      ? `Align short-term outreach or decisions around the upcoming ${activeMicroOpen.planet} kakshya opening (${activeMicroOpen.estTimeToNext}).`
      : 'Check Diagnostics & Scanner → Forward Trigger Scanner for peak 6–24 month windows aligned to your running Dasha.',
  });

  // Eye-Opener D: Wealth / House Diagnostic Surprise (H7 or leanest non-dusthana)
  if (h7Diag && h7Diag.patternTag !== 'Balanced Support') {
    eyeOpeners.push({
      id: 'h7-prastara-insight',
      tag: 'Blind Spot',
      tone: h7Diag.savBindus < 25 ? 'warning' : 'accent',
      title: `H7 Partnerships secret: ${h7Diag.patternTag} (${h7Diag.savBindus} SAV)`,
      insight: h7Diag.diagnosticReading,
      evidence: [
        `H1 ${flow.h1} vs H7 ${h7.savBindus}`,
        `D-9 H7 ${navamshaAv.d9SeventhHouseSav}`,
        `Contributors ≥4: ${h7Diag.contributorsPresent.length}/7`,
      ],
      action:
        'Clarify shared values, expectations, and timelines explicitly rather than assuming intent in close partnerships or contracts.',
    });
  } else {
    eyeOpeners.push({
      id: 'lean-house-spotlight',
      tag: 'Blind Spot',
      tone: 'warning',
      title: `Quietest pillar: H${leanNonDusthana.house} ${leanNonDusthana.signName} (${leanNonDusthana.savBindus} SAV — ${shortHouseTopic(leanNonDusthana.topic)})`,
      insight: `While H${topHouse.house} shines at ${topHouse.savBindus} SAV, H${leanNonDusthana.house} carries ${leanNonDusthana.savBindus} bindus (lord ${leanNonDusthana.houseLord}, ${leanNonDusthana.houseLordBavInHouseSign}/8 BAV here). This creates an ${topHouse.savBindus - leanNonDusthana.savBindus}-bindu spread across your chart — results come easiest when you leverage H${topHouse.house} to fund and support H${leanNonDusthana.house}.`,
      evidence: [
        `Balance Index ${balancing.balanceIndex}/100`,
        `Spread: ${balancing.balanceSpread}`,
        `Top: H${topHouse.house} (${topHouse.savBindus})`,
      ],
      action: `Build deliberate systems and realistic pacing for ${shortHouseTopic(leanNonDusthana.topic)} instead of expecting effortless speed.`,
    });
  }

  // Eye-Opener E: Bhava Chalita Shift / Shodhana Variant / Nodal Dispositor nuance
  if (bhavaChalitaCompare.shiftedCount > 0) {
    const firstShift = bhavaChalitaCompare.shiftedPlanets[0];
    eyeOpeners.push({
      id: 'chalita-shift',
      tag: 'Timing Shift',
      tone: 'accent',
      title: `${bhavaChalitaCompare.shiftedCount} planet${bhavaChalitaCompare.shiftedCount === 1 ? '' : 's'} shift house in Bhava Chalita (led by ${firstShift.planet})`,
      insight: `${firstShift.reading} Meanwhile, Shodhana variants (BPHS vs Phaladeepika vs Saravali) span ${shodhanaVariants.maxSpreadSav} reduced SAV bindus — explaining why different Jyotish tools report slightly varied Pinda figures.`,
      evidence: [
        `Chalita shifts: ${bhavaChalitaCompare.shiftedCount}`,
        `Shodhana spread: ${shodhanaVariants.maxSpreadSav}`,
        `Rahu proxy: ${nodalOverlay.nodes[0]?.dispositor ?? '—'}`,
      ],
      action:
        'Cross-check major cusp-border life events under Deep & Specialized → D-9 & Rare to see which house model matches your lived history best.',
    });
  } else if (conjunctionFilter.length > 0) {
    const firstConj = conjunctionFilter[0];
    eyeOpeners.push({
      id: 'graha-yuddha-arbiter',
      tag: 'Hidden Edge',
      tone: 'accent',
      title: `Conjunction tie-breaker: ${firstConj.dominantPlanet === 'Tie' ? `${firstConj.planetA} & ${firstConj.planetB} share equal BAV` : `${firstConj.dominantPlanet} dominates ${firstConj.planetA}–${firstConj.planetB}`}`,
      insight: firstConj.reading,
      evidence: [
        `${firstConj.signName} (${firstConj.separationDeg.toFixed(1)}°)`,
        `${firstConj.planetA} ${firstConj.bavA}/8`,
        `${firstConj.planetB} ${firstConj.bavB}/8`,
      ],
      action: `Expect ${firstConj.dominantPlanet === 'Tie' ? 'shared' : `${firstConj.dominantPlanet}-flavored`} themes to lead during transits across ${firstConj.signName}.`,
    });
  }

  // Eye-Opener F: Overall Power Ranking (Kakshya-Pinda & Yoga-Pinda + Karaka Highlights)
  const vivaha = karakaCounting.find((k) => k.id === 'vivaha');
  const santana = karakaCounting.find((k) => k.id === 'santana');
  eyeOpeners.push({
    id: 'pinda-powerhouse',
    tag: 'Superpower',
    tone: 'positive',
    title: `Yoga-delivery powerhouse: ${kakshyaYogaPinda.topYogaPlanet} (Top Kakshya-Pinda: ${kakshyaYogaPinda.topKakshyaPlanet})`,
    insight: `${kakshyaYogaPinda.topYogaPlanet} leads your Yoga-Pinda ranking — turning natal promise and Kendra/Trikona strength into tangible outcomes during its dashas. Key karaka trigger signs: Vivaha (partnerships) → ${vivaha?.triggerRashiSignName ?? '—'} / ${vivaha?.triggerNakshatraName ?? '—'}; Santana (children/creativity) → ${santana?.triggerRashiSignName ?? '—'} / ${santana?.triggerNakshatraName ?? '—'}.`,
    evidence: [
      `Top Graha: ${leadPlanet.planet} (${leadPlanet.verdictScore})`,
      `Overall Index: ${overall.score}/100`,
      `Peak Direction: ${strongestDirection}`,
    ],
    action: `Prioritize bold initiatives during ${leadPlanet.planet} or ${kakshyaYogaPinda.topYogaPlanet} sub-periods and Jupiter transits across their peak signs.`,
  });

  // -------------------------------------------------------------------------
  // 5. Top 5 Concrete Action Takeaways
  // -------------------------------------------------------------------------
  const topDirObj = directions.find((d) => d.direction === strongestDirection);
  const topRemedyPlanet = remedialFocus.entries[0];

  const actionTakeaways: AshtakavargaActionTakeaway[] = [
    {
      priority: 1,
      category: 'Leverage',
      headline: `Double down on H${topHouse.house} (${shortHouseTopic(topHouse.topic)}) & ${leadPlanet.planet}`,
      detail: `Your highest-leverage arena holds ${topHouse.savBindus} SAV bindus (${topHouse.signName}) and ${leadPlanet.planet} leads your planetary score (${leadPlanet.verdictScore}/100). Route major goals here first.`,
    },
    {
      priority: 2,
      category: 'Guardrail',
      headline:
        flow.status === 'Reverse'
          ? 'Automate savings & cap fixed commitments'
          : `Protect H${leanNonDusthana.house} (${shortHouseTopic(leanNonDusthana.topic)}) & ${zeroBindu.cells.length > 0 ? 'zero-bindu signs' : 'effortful areas'}`,
      detail:
        flow.status === 'Reverse'
          ? `H12 (${flow.h12}) presses against H11 (${flow.h11}) — automatic reserve transfers protect wealth compounding.`
          : `Keep realistic timelines in ${leanNonDusthana.signName} (${leanNonDusthana.savBindus} SAV)${zeroBindu.cells[0] ? ` and ${zeroBindu.cells[0].planet}→${zeroBindu.cells[0].signName} (0/8 Chhidra)` : ''}.`,
    },
    {
      priority: 3,
      category: 'Timing',
      headline: `Time key moves to ${varshaphalaOverlay.munthaSignName} (Yr ${varshaphalaOverlay.yearNumber}) & Paka Lagna peaks`,
      detail: `${varshaphalaOverlay.yearGrade} annual Muntha backdrop. Watch ${pakaLagna.lagnaLord} transits through ${pakaLagna.peakSigns.slice(0, 3).join(', ') || 'your 30+ SAV signs'} for personal-energy surges.${mediniLens.hasLiveTransits ? ` Macro tone: ${mediniLens.macroBias}.` : ''}`,
    },
    {
      priority: 4,
      category: 'Direction',
      headline: `Traditional favorable direction: ${strongestDirection} (${topDirObj?.savSum ?? '—'} SAV, ${topDirObj?.sharePct ?? '—'}%)`,
      detail: `Per Dik-SAV quarters, ${strongestDirection} (${topDirObj?.signs.join(', ') ?? '—'}) carries your highest elemental bindu concentration for workspace orientation or exploration curiosity.`,
    },
    {
      priority: 5,
      category: 'Remedy',
      headline: `Calm, free primary focus: ${topRemedyPlanet?.planet ?? supportPlanet.planet}`,
      detail: topRemedyPlanet
        ? `Flagged #1 (${topRemedyPlanet.priorityScore}/100, ${topRemedyPlanet.priority}). Start with free daily mantra and ethical seva listed under Diagnostics & Scanner → Remedial Focus (no gemstones needed).`
        : `Support ${supportPlanet.planet} (${supportPlanet.verdictScore}/100) through steady routine, rest, and ethical conduct.`,
    },
  ];

  // Compact live strip highlighting active right-now alerts
  const watchNowStrip: string[] = [];
  if (mr.activeSaturnPhaseLabel) watchNowStrip.push(mr.activeSaturnPhaseLabel);
  if (liveZero.length > 0) {
    watchNowStrip.push(`${liveZero.length} live zero-bindu trigger(s)`);
  }
  if (liveHits.length > 0) {
    watchNowStrip.push(`${liveHits.length} active Pinda trigger(s)`);
  }
  if (pakaLagna.liveSignName && pakaLagna.liveBand) {
    watchNowStrip.push(`Paka Lagna: ${pakaLagna.liveBand} (${pakaLagna.liveSav} SAV)`);
  }
  if (activeMicroOpen) {
    watchNowStrip.push(`${activeMicroOpen.planet} opens 0→1 in ${activeMicroOpen.estTimeToNext}`);
  }
  if (watchNowStrip.length === 0) {
    watchNowStrip.push(`Steady sky — ${confluence.livePeakCount} peak live confluence transit(s)`);
  }

  return {
    archetypeTitle,
    archetypeStory,
    coreSignals,
    pillars,
    eyeOpeners,
    actionTakeaways,
    watchNowStrip,
  };
}
