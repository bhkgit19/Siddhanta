import type {
  AscendantInfo,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  YogaResult,
} from '../shared/types.ts';
import { SIGNS, getWholeSignHouse } from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';

const KENDRAS = new Set([1, 4, 7, 10]);
const TRIKONAS = new Set([1, 5, 9]);
const DUSTHANAS = new Set([6, 8, 12]);

function isStrongDignity(p: PlanetPosition): boolean {
  return p.dignity === 'Exalted' || p.dignity === 'Moolatrikona' || p.dignity === 'Own Sign';
}

function getHouseLord(lagnaSignIndex: number, houseNumber: number): SevenPlanetId {
  const signIdx = (lagnaSignIndex + houseNumber - 1) % 12;
  return SIGNS[signIdx].lord as SevenPlanetId;
}

function planetsMutuallyAspect(a: PlanetPosition, b: PlanetPosition): boolean {
  return a.aspectsHouses.includes(b.wholeSignHouse) && b.aspectsHouses.includes(a.wholeSignHouse);
}

function planetsInParivartana(a: PlanetPosition, b: PlanetPosition): boolean {
  return SIGNS[a.signIndex].lord === b.id && SIGNS[b.signIndex].lord === a.id && a.id !== b.id;
}

function buildStrengthNote(planets: PlanetPosition[]): string {
  const notes: string[] = [];
  for (const p of planets) {
    if (p.isCombust) notes.push(`${p.id} combust`);
    if (p.dignity === 'Debilitated') notes.push(`${p.id} debilitated`);
    if (p.dignity === 'Exalted') notes.push(`${p.id} exalted`);
    if (p.dignity === 'Own Sign' || p.dignity === 'Moolatrikona') notes.push(`${p.id} in ${p.dignity}`);
  }
  return notes.length > 0 ? notes.join(' · ') : 'Standard planetary dignity';
}

/**
 * Deterministic Classical Parashari Yoga Detector with explicit BPHS / Phaladeepika citations.
 * Every rule checks exact computed positions; never fabricates results or citations.
 */
export function detectClassicalYogas(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
): YogaResult[] {
  const byId = new Map<PlanetId, PlanetPosition>(planets.map((p) => [p.id, p]));
  const sun = byId.get('Sun')!;
  const moon = byId.get('Moon')!;
  const mars = byId.get('Mars')!;
  const mercury = byId.get('Mercury')!;
  const jupiter = byId.get('Jupiter')!;
  const venus = byId.get('Venus')!;
  const saturn = byId.get('Saturn')!;

  const yogas: YogaResult[] = [];

  // 1. PANCHA MAHAPURUSHA YOGAS (BPHS Ch. 75)
  const mahapurushaDefs: Array<{
    id: string;
    name: string;
    planet: PlanetPosition;
    effect: string;
  }> = [
    { id: 'ruchaka', name: 'Ruchaka Yoga', planet: mars, effect: 'Courage, executive command, physical vigor, and strategic leadership.' },
    { id: 'bhadra', name: 'Bhadra Yoga', planet: mercury, effect: 'Analytical intellect, eloquence, commerce, and scholarly discernment.' },
    { id: 'hamsa', name: 'Hamsa Yoga', planet: jupiter, effect: 'Wisdom, ethical counsel, philosophical authority, and respected character.' },
    { id: 'malavya', name: 'Malavya Yoga', planet: venus, effect: 'Artistic refinement, diplomacy, material comfort, and aesthetic discernment.' },
    { id: 'shasha', name: 'Shasha Yoga', planet: saturn, effect: 'Enduring institutional authority, discipline, and administrative command.' },
  ];

  for (const def of mahapurushaDefs) {
    const p = def.planet;
    const inKendra = KENDRAS.has(p.wholeSignHouse);
    const strong = isStrongDignity(p);
    if (inKendra && strong) {
      yogas.push({
        id: def.id,
        name: def.name,
        category: 'Pancha Mahapurusha',
        isPresent: true,
        involvedPlanets: [p.id],
        housesInvolved: [p.wholeSignHouse],
        conditionSummary: `${p.id} in ${p.dignity} (${p.signName}) placed in Kendra house H${p.wholeSignHouse}.`,
        effectSummary: def.effect,
        strengthNote: buildStrengthNote([p]),
        citation: 'BPHS Ch. 75 (Pancha Mahapurusha Yogas)',
      });
    }
  }

  // 2. GAJAKESARI YOGA (BPHS Ch. 36 / Phaladeepika Ch. 6)
  const jupFromMoon = getWholeSignHouse(jupiter.signIndex, moon.signIndex);
  if (KENDRAS.has(jupFromMoon)) {
    yogas.push({
      id: 'gajakesari',
      name: 'Gajakesari Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon', 'Jupiter'],
      housesInvolved: [moon.wholeSignHouse, jupiter.wholeSignHouse],
      conditionSummary: `Jupiter in H${jupFromMoon} (Kendra) from Moon (${moon.signName} → ${jupiter.signName}).`,
      effectSummary: 'Lasting reputation, sound judgment, resourcefulness, and respect across endeavors.',
      strengthNote: buildStrengthNote([moon, jupiter]),
      citation: 'Phaladeepika Ch. 6, v. 11–12',
    });
  }

  // 3. BUDHADITYA (NIPUNA) YOGA (Phaladeepika Ch. 6)
  if (sun.signIndex === mercury.signIndex) {
    yogas.push({
      id: 'budhaditya',
      name: 'Budhaditya Yoga',
      category: 'Solar Yoga',
      isPresent: true,
      involvedPlanets: ['Sun', 'Mercury'],
      housesInvolved: [sun.wholeSignHouse],
      conditionSummary: `Sun and Mercury conjoined in ${sun.signName} (H${sun.wholeSignHouse}).`,
      effectSummary: 'Sharp intellect, skill in communication, and aptitude for governance or scholarship.',
      strengthNote: mercury.isCombust
        ? `Mercury combust (${mercury.distanceFromSunDeg}° from Sun) — classically moderates expression`
        : `Mercury free of combustion (${mercury.distanceFromSunDeg}° from Sun)`,
      citation: 'Phaladeepika Ch. 6 (Budhaditya Yoga)',
    });
  }

  // 4. CHANDRA-MANGALA YOGA (BPHS Ch. 36)
  const marsFromMoon = getWholeSignHouse(mars.signIndex, moon.signIndex);
  if (marsFromMoon === 1 || marsFromMoon === 7) {
    yogas.push({
      id: 'chandra_mangala',
      name: 'Chandra-Mangala Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon', 'Mars'],
      housesInvolved: Array.from(new Set([moon.wholeSignHouse, mars.wholeSignHouse])),
      conditionSummary: `Moon and Mars in ${marsFromMoon === 1 ? 'conjunction' : 'mutual 7th opposition'} (H${moon.wholeSignHouse}${marsFromMoon === 7 ? ` / H${mars.wholeSignHouse}` : ''}).`,
      effectSummary: 'Financial enterprise, decisive drive, and commercial initiative.',
      strengthNote: buildStrengthNote([moon, mars]),
      citation: 'BPHS Ch. 36 (Chandra-Mangala Yoga)',
    });
  }

  // 5. LUNAR NEIGHBOR YOGAS: SUNAPHA, ANAPHA, DURUDHARA, KEMADRUMA (BPHS Ch. 37)
  const nonLuminaryFive = [mars, mercury, jupiter, venus, saturn];
  const in2ndFromMoon = nonLuminaryFive.filter(
    (p) => getWholeSignHouse(p.signIndex, moon.signIndex) === 2,
  );
  const in12thFromMoon = nonLuminaryFive.filter(
    (p) => getWholeSignHouse(p.signIndex, moon.signIndex) === 12,
  );
  if (in2ndFromMoon.length > 0 && in12thFromMoon.length > 0) {
    const involved = [...in2ndFromMoon, ...in12thFromMoon];
    yogas.push({
      id: 'durudhara',
      name: 'Durudhara Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon', ...involved.map((p) => p.id)],
      housesInvolved: Array.from(new Set(involved.map((p) => p.wholeSignHouse))),
      conditionSummary: `Planets flank Moon in both 2nd (${in2ndFromMoon.map((p) => p.id).join(', ')}) and 12th (${in12thFromMoon.map((p) => p.id).join(', ')}) houses.`,
      effectSummary: 'Balanced support, generosity, material comfort, and dependable allies.',
      strengthNote: buildStrengthNote(involved),
      citation: 'BPHS Ch. 37 (Chandra Yogas)',
    });
  } else if (in2ndFromMoon.length > 0) {
    yogas.push({
      id: 'sunapha',
      name: 'Sunapha Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon', ...in2ndFromMoon.map((p) => p.id)],
      housesInvolved: [in2ndFromMoon[0].wholeSignHouse],
      conditionSummary: `${in2ndFromMoon.map((p) => p.id).join(', ')} placed in 2nd house from Moon.`,
      effectSummary: 'Self-earned wealth, practical acumen, and steady worldly progress.',
      strengthNote: buildStrengthNote(in2ndFromMoon),
      citation: 'BPHS Ch. 37 (Sunapha Yoga)',
    });
  } else if (in12thFromMoon.length > 0) {
    yogas.push({
      id: 'anapha',
      name: 'Anapha Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon', ...in12thFromMoon.map((p) => p.id)],
      housesInvolved: [in12thFromMoon[0].wholeSignHouse],
      conditionSummary: `${in12thFromMoon.map((p) => p.id).join(', ')} placed in 12th house from Moon.`,
      effectSummary: 'Self-possession, ethical reputation, and refined personal conduct.',
      strengthNote: buildStrengthNote(in12thFromMoon),
      citation: 'BPHS Ch. 37 (Anapha Yoga)',
    });
  } else {
    // Kemadruma check + classical cancellation (planets in Kendra from Lagna or Moon)
    const planetsWithMoon = nonLuminaryFive.filter((p) => p.signIndex === moon.signIndex);
    const planetsInKendraFromLagna = nonLuminaryFive.filter((p) => KENDRAS.has(p.wholeSignHouse));
    const planetsInKendraFromMoon = nonLuminaryFive.filter((p) =>
      KENDRAS.has(getWholeSignHouse(p.signIndex, moon.signIndex)),
    );
    const cancelled =
      planetsWithMoon.length > 0 ||
      planetsInKendraFromLagna.length > 0 ||
      planetsInKendraFromMoon.length > 0;

    yogas.push({
      id: 'kemadruma',
      name: cancelled ? 'Kemadruma Yoga (Cancelled / Bhanga)' : 'Kemadruma Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon'],
      housesInvolved: [moon.wholeSignHouse],
      conditionSummary: `No planets (other than Sun/nodes) in 2nd or 12th from Moon.`,
      effectSummary: cancelled
        ? 'Classical cancellation applies (planets occupy Kendras from Lagna/Moon or conjoin Moon), mitigating isolation.'
        : 'Periods of emotional solitude or self-reliance requiring conscious support networks.',
      strengthNote: cancelled
        ? 'Kemadruma Bhanga present via Kendra/conjunction support'
        : 'Unmitigated Kemadruma configuration',
      citation: 'BPHS Ch. 37 & Phaladeepika Ch. 6 (Kemadruma & Bhanga)',
    });
  }

  // 6. SOLAR NEIGHBOR YOGAS: VESHI, VOSHI, UBHAYACHARI (BPHS Ch. 38)
  const in2ndFromSun = nonLuminaryFive.filter(
    (p) => getWholeSignHouse(p.signIndex, sun.signIndex) === 2,
  );
  const in12thFromSun = nonLuminaryFive.filter(
    (p) => getWholeSignHouse(p.signIndex, sun.signIndex) === 12,
  );
  if (in2ndFromSun.length > 0 && in12thFromSun.length > 0) {
    const involved = [...in2ndFromSun, ...in12thFromSun];
    yogas.push({
      id: 'ubhayachari',
      name: 'Ubhayachari Yoga',
      category: 'Solar Yoga',
      isPresent: true,
      involvedPlanets: ['Sun', ...involved.map((p) => p.id)],
      housesInvolved: Array.from(new Set(involved.map((p) => p.wholeSignHouse))),
      conditionSummary: `Planets flank Sun in both 2nd (${in2ndFromSun.map((p) => p.id).join(', ')}) and 12th (${in12thFromSun.map((p) => p.id).join(', ')}) houses.`,
      effectSummary: 'Commanding presence, balanced temperament, and strong leadership stature.',
      strengthNote: buildStrengthNote(involved),
      citation: 'BPHS Ch. 38 (Surya Yogas)',
    });
  } else if (in2ndFromSun.length > 0) {
    yogas.push({
      id: 'veshi',
      name: 'Veshi Yoga',
      category: 'Solar Yoga',
      isPresent: true,
      involvedPlanets: ['Sun', ...in2ndFromSun.map((p) => p.id)],
      housesInvolved: [in2ndFromSun[0].wholeSignHouse],
      conditionSummary: `${in2ndFromSun.map((p) => p.id).join(', ')} in 2nd house from Sun.`,
      effectSummary: 'Measured speech, balanced demeanor, and truthful disposition.',
      strengthNote: buildStrengthNote(in2ndFromSun),
      citation: 'BPHS Ch. 38 (Veshi Yoga)',
    });
  } else if (in12thFromSun.length > 0) {
    yogas.push({
      id: 'voshi',
      name: 'Voshi Yoga',
      category: 'Solar Yoga',
      isPresent: true,
      involvedPlanets: ['Sun', ...in12thFromSun.map((p) => p.id)],
      housesInvolved: [in12thFromSun[0].wholeSignHouse],
      conditionSummary: `${in12thFromSun.map((p) => p.id).join(', ')} in 12th house from Sun.`,
      effectSummary: 'Technical skill, charitable spirit, and scholarly aptitude.',
      strengthNote: buildStrengthNote(in12thFromSun),
      citation: 'BPHS Ch. 38 (Voshi Yoga)',
    });
  }

  // 7. ADHI YOGA (BPHS Ch. 36 — benefics Mercury, Jupiter, Venus in 6, 7, 8 from Moon)
  const benefics = [mercury, jupiter, venus];
  const adhiBenefics = benefics.filter((p) =>
    [6, 7, 8].includes(getWholeSignHouse(p.signIndex, moon.signIndex)),
  );
  if (adhiBenefics.length >= 2) {
    yogas.push({
      id: 'adhi_yoga',
      name: adhiBenefics.length === 3 ? 'Complete Chandra Adhi Yoga' : 'Partial Chandra Adhi Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon', ...adhiBenefics.map((p) => p.id)],
      housesInvolved: Array.from(new Set(adhiBenefics.map((p) => p.wholeSignHouse))),
      conditionSummary: `${adhiBenefics.map((p) => p.id).join(', ')} occupy 6th/7th/8th houses from Moon.`,
      effectSummary: 'Polished diplomacy, resilience against rivals, and administrative authority.',
      strengthNote: buildStrengthNote(adhiBenefics),
      citation: 'BPHS Ch. 36 (Adhi Yoga)',
    });
  }

  // 8. AMALA YOGA (Phaladeepika Ch. 6 — only natural benefics in 10th from Lagna or Moon)
  const in10thLagna = planets.filter((p) => p.wholeSignHouse === 10);
  const in10thBenefics = in10thLagna.filter((p) =>
    ['Jupiter', 'Venus', 'Mercury'].includes(p.id),
  );
  if (in10thLagna.length > 0 && in10thLagna.length === in10thBenefics.length) {
    yogas.push({
      id: 'amala_yoga',
      name: 'Amala Yoga',
      category: 'Prominent Combination',
      isPresent: true,
      involvedPlanets: in10thBenefics.map((p) => p.id),
      housesInvolved: [10],
      conditionSummary: `Unblemished natural benefic(s) (${in10thBenefics.map((p) => p.id).join(', ')}) occupy the 10th house from Lagna.`,
      effectSummary: 'Ethical career reputation, lasting goodwill, and honorable public standing.',
      strengthNote: buildStrengthNote(in10thBenefics),
      citation: 'Phaladeepika Ch. 6 (Amala Yoga)',
    });
  }

  // 9. RAJA YOGAS (Kendra-Trikona Lord Association — BPHS Ch. 41)
  const kendraHouses = [1, 4, 7, 10];
  const trikonaHouses = [1, 5, 9];
  const kendraLords = new Set(kendraHouses.map((h) => getHouseLord(ascendant.signIndex, h)));
  const trikonaLords = new Set(trikonaHouses.map((h) => getHouseLord(ascendant.signIndex, h)));

  // 9a. Yogakaraka (single planet owning both a Kendra 4/7/10 and Trikona 5/9)
  for (const pid of SEVEN_PLANETS) {
    const p = byId.get(pid)!;
    const ownsKendra = p.lordsHouses.some((h) => [4, 7, 10].includes(h));
    const ownsTrikona = p.lordsHouses.some((h) => [5, 9].includes(h));
    if (ownsKendra && ownsTrikona) {
      yogas.push({
        id: `yogakaraka_${pid.toLowerCase()}`,
        name: `Yogakaraka (${pid})`,
        category: 'Raja Yoga',
        isPresent: true,
        involvedPlanets: [pid],
        housesInvolved: [p.wholeSignHouse],
        conditionSummary: `${pid} simultaneously lords Kendra & Trikona houses (H${p.lordsHouses.join(', H')}) for ${ascendant.signName} Lagna, placed in H${p.wholeSignHouse}.`,
        effectSummary: 'Primary auspicious indicator of authority, elevation, and constructive synthesis during its dasha.',
        strengthNote: buildStrengthNote([p]),
        citation: 'BPHS Ch. 34 (Yogakaraka Graha)',
      });
    }
  }

  // 9b. Dharma-Karmadhipati & Kendra-Trikona conjunctions / mutual aspects / exchanges
  const seenPairs = new Set<string>();
  const lord9 = getHouseLord(ascendant.signIndex, 9);
  const lord10 = getHouseLord(ascendant.signIndex, 10);

  for (const kLord of kendraLords) {
    for (const tLord of trikonaLords) {
      if (kLord === tLord) continue;
      const pairKey = [kLord, tLord].sort().join('-');
      if (seenPairs.has(pairKey)) continue;

      const pA = byId.get(kLord)!;
      const pB = byId.get(tLord)!;
      const conjunct = pA.signIndex === pB.signIndex;
      const mutualAsp = planetsMutuallyAspect(pA, pB);
      const exchange = planetsInParivartana(pA, pB);

      if (conjunct || mutualAsp || exchange) {
        seenPairs.add(pairKey);
        const rel = conjunct
          ? `conjoined in ${pA.signName} (H${pA.wholeSignHouse})`
          : exchange
            ? `in Parivartana sign exchange (H${pA.wholeSignHouse} ↔ H${pB.wholeSignHouse})`
            : `in mutual Graha Drishti (H${pA.wholeSignHouse} ↔ H${pB.wholeSignHouse})`;

        const isDharmaKarma =
          (kLord === lord10 && tLord === lord9) || (kLord === lord9 && tLord === lord10);

        yogas.push({
          id: isDharmaKarma ? 'dharma_karmadhipati' : `raja_${pairKey.toLowerCase()}`,
          name: isDharmaKarma
            ? `Dharma-Karmadhipati Raja Yoga (${kLord}–${tLord})`
            : `Parashari Raja Yoga (${kLord}–${tLord})`,
          category: 'Raja Yoga',
          isPresent: true,
          involvedPlanets: [kLord, tLord],
          housesInvolved: Array.from(new Set([pA.wholeSignHouse, pB.wholeSignHouse])),
          conditionSummary: `${kLord} (lord H${pA.lordsHouses.join(',')}) and ${tLord} (lord H${pB.lordsHouses.join(',')}) ${rel}.`,
          effectSummary: isDharmaKarma
            ? 'Alignment of purpose (9th) and career action (10th), conferring institutional rise and recognition.'
            : 'Kendra-Trikona union supporting leadership, achievement, and status during connected dashas.',
          strengthNote: buildStrengthNote([pA, pB]),
          citation: 'BPHS Ch. 41 (Raja Yoga Adhyaya)',
        });
      }
    }
  }

  // 10. DHANA YOGAS (Lords of 2, 5, 9, 11 in conjunction or exchange — BPHS Ch. 41)
  const wealthHouses = [2, 5, 9, 11];
  const wealthPairs = new Set<string>();
  for (let i = 0; i < wealthHouses.length; i++) {
    for (let j = i + 1; j < wealthHouses.length; j++) {
      const lA = getHouseLord(ascendant.signIndex, wealthHouses[i]);
      const lB = getHouseLord(ascendant.signIndex, wealthHouses[j]);
      if (lA === lB) continue;
      const pk = [lA, lB].sort().join('-');
      if (wealthPairs.has(pk)) continue;
      const pA = byId.get(lA)!;
      const pB = byId.get(lB)!;
      if (pA.signIndex === pB.signIndex || planetsInParivartana(pA, pB)) {
        wealthPairs.add(pk);
        yogas.push({
          id: `dhana_${pk.toLowerCase()}`,
          name: `Dhana Yoga (H${wealthHouses[i]} & H${wealthHouses[j]} Lords: ${lA}–${lB})`,
          category: 'Dhana Yoga',
          isPresent: true,
          involvedPlanets: [lA, lB],
          housesInvolved: Array.from(new Set([pA.wholeSignHouse, pB.wholeSignHouse])),
          conditionSummary: `Wealth-house lords ${lA} and ${lB} ${pA.signIndex === pB.signIndex ? `conjoined in H${pA.wholeSignHouse}` : 'in sign exchange'}.`,
          effectSummary: 'Potential for resource accumulation and financial growth when activated by dasha/transit.',
          strengthNote: buildStrengthNote([pA, pB]),
          citation: 'BPHS Ch. 41 (Dhana Yogas)',
        });
      }
    }
  }

  // 11. VIPARITA RAJA YOGAS (Harsha, Sarala, Vimala — Phaladeepika Ch. 6)
  const viparitaDefs: Array<{ house: number; name: string; effect: string }> = [
    { house: 6, name: 'Harsha Viparita Raja Yoga', effect: 'Resilience over obstacles, competitors, and litigation through grit.' },
    { house: 8, name: 'Sarala Viparita Raja Yoga', effect: 'Steadiness through upheaval, longevity, and mastery of complex crises.' },
    { house: 12, name: 'Vimala Viparita Raja Yoga', effect: 'Frugality, independent character, and constructive mastery over losses.' },
  ];
  for (const vd of viparitaDefs) {
    const lord = getHouseLord(ascendant.signIndex, vd.house);
    const p = byId.get(lord)!;
    if (DUSTHANAS.has(p.wholeSignHouse)) {
      yogas.push({
        id: `viparita_${vd.house}`,
        name: vd.name,
        category: 'Viparita / Cancellation',
        isPresent: true,
        involvedPlanets: [lord],
        housesInvolved: [p.wholeSignHouse],
        conditionSummary: `H${vd.house} lord ${lord} placed in Dusthana house H${p.wholeSignHouse}.`,
        effectSummary: vd.effect,
        strengthNote: buildStrengthNote([p]),
        citation: 'Phaladeepika Ch. 6, v. 63–69',
      });
    }
  }

  // 12. NEECHABHANGA RAJA YOGA (Phaladeepika Ch. 7)
  for (const pid of SEVEN_PLANETS) {
    const p = byId.get(pid)!;
    if (p.dignity !== 'Debilitated') continue;
    const debSignLord = SIGNS[p.signIndex].lord as SevenPlanetId;
    const debLordPos = byId.get(debSignLord)!;
    const inKendraFromLagna = KENDRAS.has(debLordPos.wholeSignHouse);
    const inKendraFromMoon = KENDRAS.has(getWholeSignHouse(debLordPos.signIndex, moon.signIndex));
    if (inKendraFromLagna || inKendraFromMoon) {
      yogas.push({
        id: `neechabhanga_${pid.toLowerCase()}`,
        name: `Neechabhanga Raja Yoga (${pid})`,
        category: 'Viparita / Cancellation',
        isPresent: true,
        involvedPlanets: [pid, debSignLord],
        housesInvolved: Array.from(new Set([p.wholeSignHouse, debLordPos.wholeSignHouse])),
        conditionSummary: `Debilitated ${pid} in ${p.signName} cancelled because dispositor ${debSignLord} occupies Kendra from ${inKendraFromLagna ? 'Lagna' : 'Moon'} (H${debLordPos.wholeSignHouse}).`,
        effectSummary: 'Initial struggle transforms into resilient achievement and rise after perseverance.',
        strengthNote: buildStrengthNote([p, debLordPos]),
        citation: 'Phaladeepika Ch. 7, v. 26–30',
      });
    }
  }

  // 13. SHAKATA YOGA (Jupiter in 6th, 8th, or 12th from Moon — Phaladeepika Ch. 6)
  if ([6, 8, 12].includes(jupFromMoon)) {
    const cancelledByKendra = KENDRAS.has(jupiter.wholeSignHouse);
    yogas.push({
      id: 'shakata',
      name: cancelledByKendra ? 'Shakata Yoga (Mitigated by Lagna Kendra)' : 'Shakata Yoga',
      category: 'Lunar Yoga',
      isPresent: true,
      involvedPlanets: ['Moon', 'Jupiter'],
      housesInvolved: [moon.wholeSignHouse, jupiter.wholeSignHouse],
      conditionSummary: `Jupiter in H${jupFromMoon} from Moon (${moon.signName} → ${jupiter.signName}).`,
      effectSummary: cancelledByKendra
        ? 'Cyclical fortune shifts largely stabilized because Jupiter sits in a Kendra from Lagna.'
        : 'Wheel-like cyclical fluctuations in fortune requiring patience and prudent reserves.',
      strengthNote: buildStrengthNote([moon, jupiter]),
      citation: 'Phaladeepika Ch. 6 (Shakata Yoga)',
    });
  }

  // 14. MANGAL (KUJA) DOSHA WITH CLASSICAL MITIGATIONS (BPHS / Phaladeepika / Muhurta Chintamani)
  const doshaHouses = new Set([1, 2, 4, 7, 8, 12]);
  const marsFromLagna = mars.wholeSignHouse;
  const marsFromVenus = getWholeSignHouse(mars.signIndex, venus.signIndex);
  const mangalHits: string[] = [];
  if (doshaHouses.has(marsFromLagna)) mangalHits.push(`H${marsFromLagna} from Lagna`);
  if (doshaHouses.has(marsFromMoon)) mangalHits.push(`H${marsFromMoon} from Moon`);
  if (doshaHouses.has(marsFromVenus)) mangalHits.push(`H${marsFromVenus} from Venus`);
  if (mangalHits.length > 0) {
    const marsStrong = isStrongDignity(mars);
    const jupiterProtects =
      jupiter.signIndex === mars.signIndex || jupiter.aspectsHouses.includes(mars.wholeSignHouse);
    const isMitigated = marsStrong || jupiterProtects;
    const mitigationReason = [
      marsStrong ? `Mars in ${mars.dignity} (${mars.signName})` : '',
      jupiterProtects ? 'Jupiter aspect/conjunction moderating Mars' : '',
    ]
      .filter(Boolean)
      .join(' & ');

    yogas.push({
      id: 'mangal_dosha',
      name: isMitigated ? 'Mangal Dosha (Mitigated / Balanced)' : 'Mangal (Kuja) Dosha',
      category: 'Dosha / Caution',
      isPresent: true,
      involvedPlanets: jupiterProtects ? ['Mars', 'Jupiter'] : ['Mars'],
      housesInvolved: [mars.wholeSignHouse],
      conditionSummary: `Mars occupies ${mangalHits.join(', ')} (${mars.signName}).${isMitigated ? ` Classical mitigation: ${mitigationReason}.` : ''}`,
      effectSummary: isMitigated
        ? 'Passionate, direct partnership energy that is constructively balanced by dignity or benefic guidance—channels well into shared ambition.'
        : 'Heightened passion, independence, and directness in partnerships; thrives with patient listening, shared goals, and calm conflict resolution.',
      strengthNote: isMitigated
        ? `Mitigated via ${mitigationReason}`
        : buildStrengthNote([mars]),
      citation: 'Phaladeepika / Classical Kuja Dosha & Cancellation Rules',
    });
  }

  // 15. KALASARPA YOGA (All 7 visible planets hemmed strictly between Rahu and Ketu longitudes)
  const rahu = byId.get('Rahu');
  const ketu = byId.get('Ketu');
  if (rahu && ketu) {
    const visibleSeven = [sun, moon, mars, mercury, jupiter, venus, saturn];
    const rLon = rahu.longitude;
    const kLon = ketu.longitude;
    const arcDist = (from: number, to: number) => ((to - from) % 360 + 360) % 360;
    const rahuToKetuSpan = arcDist(rLon, kLon); // ~180°
    const inRahuToKetu = visibleSeven.every((p) => {
      const d = arcDist(rLon, p.longitude);
      return d > 0.01 && d < rahuToKetuSpan - 0.01;
    });
    const inKetuToRahu = visibleSeven.every((p) => {
      const d = arcDist(kLon, p.longitude);
      return d > 0.01 && d < 360 - rahuToKetuSpan - 0.01;
    });
    if (inRahuToKetu || inKetuToRahu) {
      const onAxisSign = visibleSeven.filter(
        (p) => p.signIndex === rahu.signIndex || p.signIndex === ketu.signIndex,
      );
      const isPartial = onAxisSign.length > 0;
      const orientation = inRahuToKetu ? 'Rahu → Ketu (ascending arc)' : 'Ketu → Rahu (descending arc)';
      yogas.push({
        id: 'kalasarpa_yoga',
        name: isPartial ? 'Kalasarpa Yoga (Partial / Axis-Broken)' : 'Kalasarpa Yoga',
        category: 'Dosha / Caution',
        isPresent: true,
        involvedPlanets: ['Rahu', 'Ketu'],
        housesInvolved: [rahu.wholeSignHouse, ketu.wholeSignHouse],
        conditionSummary: `All 7 visible planets fall within the ${orientation} between Rahu (H${rahu.wholeSignHouse}) and Ketu (H${ketu.wholeSignHouse})${isPartial ? `; ${onAxisSign.map((p) => p.id).join(', ')} share the nodal sign axis.` : '.'}`,
        effectSummary: isPartial
          ? 'Focused life drive with periodic all-or-nothing swings, softened by planetary contact along the nodal axis.'
          : 'Single-pointed focus and vivid turning points across life phases; channels into notable persistence and breakthroughs when grounded in steady routines.',
        strengthNote: isPartial
          ? `Partially eased by ${onAxisSign.map((p) => p.id).join(', ')} on the nodal sign axis`
          : `Nodal axis H${rahu.wholeSignHouse}–H${ketu.wholeSignHouse}`,
        citation: 'Modern Classical Tradition (Kalasarpa Nodal Hemming)',
      });
    }
  }

  // 16. GANDAMOOLA NAKSHATRA (Classical Water–Fire Nakshatras: Ashwini, Ashlesha, Magha, Jyeshtha, Moola, Revati)
  const GANDAMOOLA_NAMES = new Set([
    'Ashwini',
    'Ashlesha',
    'Magha',
    'Jyeshtha',
    'Moola',
    'Revati',
  ]);
  const moonNakBase = moon.nakshatraName.split(' (')[0].trim();
  if (GANDAMOOLA_NAMES.has(moonNakBase)) {
    const mod120 = ((moon.longitude % 120) + 120) % 120;
    const distFromJunctionDeg = Math.min(mod120, 120 - mod120);
    const inCoreBand = distFromJunctionDeg <= 3 + 20 / 60;
    const junctionLabel =
      moonNakBase === 'Ashlesha' || moonNakBase === 'Magha'
        ? 'Cancer–Leo'
        : moonNakBase === 'Jyeshtha' || moonNakBase === 'Moola'
          ? 'Scorpio–Sagittarius'
          : 'Pisces–Aries';

    yogas.push({
      id: 'gandamoola_nakshatra',
      name: inCoreBand
        ? `Gandamoola Nakshatra (${moonNakBase} · Core Junction)`
        : `Gandamoola Nakshatra (${moonNakBase})`,
      category: 'Dosha / Caution',
      isPresent: true,
      involvedPlanets: ['Moon'],
      housesInvolved: [moon.wholeSignHouse],
      conditionSummary: `Natal Moon occupies ${moonNakBase} (Pada ${moon.pada}), ${distFromJunctionDeg.toFixed(2)}° from the ${junctionLabel} Water–Fire junction.`,
      effectSummary: inCoreBand
        ? 'Core Gandamoola / Gandanta band: classically associated with intense transitions, strong independence, and transformative growth rather than fixed adversity. Grounded routines and mindful communication channel this energy constructively.'
        : 'Outer Gandamoola band: highlights self-direction, intuitive sensitivity, and resilience during life pivots. Not a fatalistic indicator.',
      strengthNote: inCoreBand
        ? `Within 3°20′ of ${junctionLabel} junction`
        : `Outer ${moonNakBase} (${distFromJunctionDeg.toFixed(2)}° from junction)`,
      citation: 'Phaladeepika Ch. 13 & Muhurta Chintamani (Gandamoola / Abhukta Moola)',
    });
  }

  return yogas;
}
