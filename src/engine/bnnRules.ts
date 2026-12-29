import type {
  BnnConjunctionChain,
  BnnKarakaNeighborhood,
  BnnNatalStructuralSynthesis,
  BnnParivartanaInfo,
  DashaBnnPeriodAnalysis,
  DashaBnnRoundCheck,
  DashaTransitPlanetInfo,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';
import { SIGNS } from './parashari.ts';

/**
 * ============================================================================
 * BHRIGU NANDI NADI (R.G. RAO) — AUTHENTIC NATAL & TRANSIT SYNTHESIS ENGINE
 * Implements R.G. Rao's core rules from Bhrigu Nandi Nadi (327 pp.):
 *  - Karakatwa-first analysis (Jupiter = Jeeva, Saturn = Karma, Venus = Wealth/Wife,
 *    Mercury = Education/Commerce, Mars = Enterprise/Husband, Sun = Authority/Father,
 *    Moon = Mind/Mother/Travel, Rahu/Ketu = Expansion/Detachment)
 *  - Parivartana (Sign Exchange) relocation rule (Charts 1, 3, 15, 24, 37, 81, 152, 255)
 *  - Degree-ordered conjunction chains inside signs (Chart 454, pp. 300–301)
 *  - Karaka 12th–1st–2nd–7th + 1/5/9 Directional Trine neighborhoods
 *  - Retrograde Rear-Sign reach (Charts 1, 28, 40, 44, 131, 152, 235, 371)
 *  - Rahu–Ketu Axis/Wall check (Charts 60, 135, 153, 166, 248, 354, 406)
 *  - Empty-Flank / Self-Made check (Charts 18, 63, 125, 145, 276, 309, 346)
 *  - Jupiter 12-Year Rounds & Saturn 30-Year Rounds transit timing (pp. 11–13, 36, 48, 273–279)
 *
 * Non-fatalistic ethics: All challenging BNN combinations are framed constructively
 * as self-made perseverance, relocation/foreign growth, vigilance, and ethical conduct.
 * ============================================================================
 */

const BNN_SATURN_VOCATION_MAP: Record<PlanetId, string> = {
  Sun: 'government, administration, executive authority, or public institutions',
  Mercury: 'commerce, accountancy, treasury, writing, publishing, software, or advisory trade',
  Jupiter: 'teaching, judiciary, advisory counsel, philosophy, or respected ethical institutions',
  Venus: 'finance, banking, textiles, arts, design, hospitality, or luxury goods',
  Mars: 'engineering, machinery, technical industry, surgery, land, or agriculture',
  Moon: 'travel, hospitality, liquids/food, broadcasting, relocation, or public service',
  Ketu: 'research, medicine/Ayurveda, legal/Vedic specialization, or quiet technical mastery',
  Rahu: 'foreign concerns, aviation/vehicles, chemicals, cinema/media, or modern technology',
  Saturn: 'disciplined craftsmanship, operations, infrastructure, and long-term stewardship',
};

const BNN_JUPITER_ROUND_THEMES: Record<PlanetId, string> = {
  Mercury: 'education breakthroughs, intellectual mastery, contracts, and commercial growth',
  Venus: 'relationship/marriage harmony, financial uplift, domestic comfort, or celebrations',
  Jupiter: 'milestone personal renewal, name/fame, ethical clarity, and mentor blessings',
  Saturn: 'career elevation, status advancement, and rewards for disciplined work',
  Sun: 'authority, institutional recognition, leadership visibility, and father-linked milestones',
  Moon: 'beneficial travel, change of residence/role, public goodwill, and emotional warmth',
  Mars: 'courageous enterprise, property/technical action, and protective leadership',
  Ketu: 'pilgrimage, Vedic/spiritual depth, specialized study, and inner clarity',
  Rahu: 'foreign/cross-cultural openings alongside a cue for health & compliance vigilance',
};

const BNN_SATURN_ROUND_THEMES: Record<PlanetId, string> = {
  Jupiter: 'Dharma-Karma upliftment: earned career recognition, leadership responsibility, and lasting status',
  Venus: 'structured wealth building, property/asset consolidation, and mature relational stability',
  Mercury: 'methodical skill certification, accountancy/commercial precision, and dependable trade',
  Sun: 'government/institutional duty — practice humility with elders and superiors for steady rise',
  Moon: 'relocation, routine restructuring, or public-facing responsibilities calling for calm rest',
  Mars: 'disciplined technical/property execution — pace physical effort and avoid hasty disputes',
  Saturn: 'karmic career checkpoint (Saturn cycle audit) — consolidate durable work and prune clutter',
  Ketu: 'specialized niche research, legal/medical/technical mastery, or thoughtful role transition',
  Rahu: 'intense ambition toward foreign, large-scale, or unconventional work — verify every detail',
};

function getSignDist(fromSign: number, toSign: number): number {
  return ((toSign - fromSign + 12) % 12) + 1; // 1..12
}

function getOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

/**
 * Compute complete natal Bhrigu Nandi Nadi (R.G. Rao) structural analysis:
 * Parivartanas, Degree-Ordered Conjunction Chains, Retrograde Rear-Sign Reach,
 * Rahu-Ketu Axis check, Saturn Vocation signature, and Karaka Neighborhoods.
 */
export function computeBnnNatalStructure(planets: PlanetPosition[]): BnnNatalStructuralSynthesis {
  const byId = new Map<PlanetId, PlanetPosition>(planets.map((p) => [p.id, p]));
  const sevenPlanets = planets.filter((p) => p.id !== 'Rahu' && p.id !== 'Ketu');

  // 1. Parivartana (Mutual Sign Exchange) Detection
  const parivartanas: BnnParivartanaInfo[] = [];
  const seenPairs = new Set<string>();
  const effectiveSigns = new Map<PlanetId, number[]>();
  for (const p of planets) {
    effectiveSigns.set(p.id, [p.signIndex]);
  }

  for (let i = 0; i < sevenPlanets.length; i++) {
    for (let j = i + 1; j < sevenPlanets.length; j++) {
      const a = sevenPlanets[i];
      const b = sevenPlanets[j];
      const lordOfA = SIGNS[a.signIndex].lord;
      const lordOfB = SIGNS[b.signIndex].lord;
      if (lordOfA === b.id && lordOfB === a.id && a.signIndex !== b.signIndex) {
        const key = [a.id, b.id].sort().join('-');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);

        effectiveSigns.get(a.id)?.push(b.signIndex);
        effectiveSigns.get(b.id)?.push(a.signIndex);

        parivartanas.push({
          planetA: a.id,
          signA: a.signName,
          planetB: b.id,
          signB: b.signName,
          effectNote: `${a.id} (in ${a.signName}) and ${b.id} (in ${b.signName}) form a natal Parivartana (Sign Exchange). Per R.G. Rao's Bhrigu Nandi Nadi, both planets actively operate in each other's signs for natal combinations and transit contacts.`,
        });
      }
    }
  }

  // 2. Degree-Ordered Conjunction Chains (Chart 454, pp. 300–301)
  const bySign = new Map<number, PlanetPosition[]>();
  for (const p of planets) {
    const arr = bySign.get(p.signIndex) ?? [];
    arr.push(p);
    bySign.set(p.signIndex, arr);
  }
  const degreeOrderedChains: BnnConjunctionChain[] = [];
  for (const [signIdx, list] of bySign.entries()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.degreeInSign - b.degreeInSign);
    const seq = sorted.map((p) => `${p.id} (${p.degreeFormatted})`).join(' → ');
    const lead = sorted[0];
    const tail = sorted[sorted.length - 1];
    degreeOrderedChains.push({
      signName: SIGNS[signIdx].english,
      orderedPlanets: sorted.map((p) => ({ id: p.id, degreeFormatted: p.degreeFormatted })),
      sequenceSummary: `${SIGNS[signIdx].english} chain ${seq}: ${lead.id} initiates the combination at lower longitude and passes momentum sequentially toward ${tail.id} (R.G. Rao BNN degree-order law, Chart 454).`,
    });
  }

  // 3. Retrograde Rear-Sign Reach (non-nodal retrograde planets reach back into previous sign)
  const retrogradeRearReach: BnnNatalStructuralSynthesis['retrogradeRearReach'] = [];
  for (const p of sevenPlanets) {
    if (!p.isRetrograde) continue;
    const rearSignIdx = (p.signIndex + 11) % 12;
    const rearPlanets = planets
      .filter((other) => other.id !== p.id && other.signIndex === rearSignIdx)
      .map((other) => other.id);
    retrogradeRearReach.push({
      planet: p.id,
      natalSign: p.signName,
      rearSign: SIGNS[rearSignIdx].english,
      rearSignPlanets: rearPlanets,
      note:
        rearPlanets.length > 0
          ? `Retrograde ${p.id} in ${p.signName} turns back into ${SIGNS[rearSignIdx].english}, forming a secondary BNN link with natal ${rearPlanets.join(', ')} (revisited/matured results).`
          : `Retrograde ${p.id} in ${p.signName} extends influence back into ${SIGNS[rearSignIdx].english}, delivering strong self-directed persistence and second-pass mastery.`,
    });
  }

  // 4. Rahu–Ketu Axis / Wall Check (Charts 60, 135, 153, 166, 248, 354, 406)
  const rahu = byId.get('Rahu');
  const ketu = byId.get('Ketu');
  const jup = byId.get('Jupiter');
  const sat = byId.get('Saturn');
  let rahuKetuAxisNote = 'Rahu–Ketu axis operates normally across natal signs.';
  if (rahu && ketu && jup && sat) {
    // Check which semicircle (clockwise Rahu->Ketu vs Ketu->Rahu) Jupiter and Saturn sit in
    const distRahuToJup = getSignDist(rahu.signIndex, jup.signIndex); // 1..12 (Rahu=1, Ketu=7)
    const distRahuToSat = getSignDist(rahu.signIndex, sat.signIndex);
    const jupHalf = distRahuToJup === 1 || distRahuToJup === 7 ? 0 : distRahuToJup < 7 ? 1 : 2;
    const satHalf = distRahuToSat === 1 || distRahuToSat === 7 ? 0 : distRahuToSat < 7 ? 1 : 2;

    const sevenHalves = new Set(
      sevenPlanets
        .map((p) => {
          const d = getSignDist(rahu.signIndex, p.signIndex);
          return d === 1 || d === 7 ? 0 : d < 7 ? 1 : 2;
        })
        .filter((h) => h !== 0),
    );

    if (sevenHalves.size === 1) {
      rahuKetuAxisNote = `All seven visible planets lie on one side of the Rahu (${rahu.signName})–Ketu (${ketu.signName}) axis. Per R.G. Rao BNN, this channels intense focused drive, self-reliance, and meaningful growth through foreign, unconventional, or independent paths.`;
    } else if (jupHalf !== 0 && satHalf !== 0 && jupHalf !== satHalf) {
      rahuKetuAxisNote = `Jupiter (Jeeva in ${jup.signName}) and Saturn (Karma in ${sat.signName}) sit on opposite sides of the Rahu (${rahu.signName})–Ketu (${ketu.signName}) axis. Per R.G. Rao BNN (Charts 60, 153, 354), career and life fulfillment often blossom away from birthplace, through relocation, or after steady self-made perseverance.`;
    } else if (jupHalf === 0 || satHalf === 0) {
      rahuKetuAxisNote = `${jupHalf === 0 ? 'Jupiter (Jeeva)' : ''}${jupHalf === 0 && satHalf === 0 ? ' and ' : ''}${satHalf === 0 ? 'Saturn (Karma)' : ''} directly aligns with the Rahu (${rahu.signName})–Ketu (${ketu.signName}) nodal axis, amplifying cross-cultural, research, or spiritual turning points.`;
    } else {
      rahuKetuAxisNote = `Jupiter (${jup.signName}) and Saturn (${sat.signName}) share the same side of the Rahu (${rahu.signName})–Ketu (${ketu.signName}) axis — enabling direct coordination between personal life direction and career execution.`;
    }
  }

  // 5. Karaka Neighborhoods (12th–1st–2nd–7th + 1/5/9 Trines) for 5 core BNN Karakas
  const focalKarakas: Array<{ id: PlanetId; title: string }> = [
    { id: 'Jupiter', title: 'Jeeva Karaka (Life Force & Wisdom)' },
    { id: 'Saturn', title: 'Karma Karaka (Profession & Duty)' },
    { id: 'Venus', title: 'Lakshmi / Kalatra Karaka (Wealth & Harmony)' },
    { id: 'Mercury', title: 'Vidya Karaka (Education & Commerce)' },
    { id: 'Mars', title: 'Bhratru / Enterprise Karaka (Courage & Assets)' },
  ];

  const karakaNeighborhoods: BnnKarakaNeighborhood[] = focalKarakas
    .map(({ id, title }) => {
      const fp = byId.get(id);
      if (!fp) return null;
      const s = fp.signIndex;
      const trineSigns = new Set([(s + 4) % 12, (s + 8) % 12]);
      const secondSign = (s + 1) % 12;
      const twelfthSign = (s + 11) % 12;
      const seventhSign = (s + 6) % 12;

      const conjunct = planets.filter((p) => p.id !== id && p.signIndex === s).map((p) => p.id);
      const secondAhead = planets.filter((p) => p.id !== id && p.signIndex === secondSign).map((p) => p.id);
      const twelfthBehind = planets.filter((p) => p.id !== id && p.signIndex === twelfthSign).map((p) => p.id);
      const seventhOpposite = planets.filter((p) => p.id !== id && p.signIndex === seventhSign).map((p) => p.id);
      const trinalPartners = planets.filter((p) => p.id !== id && trineSigns.has(p.signIndex)).map((p) => p.id);

      const isEmptyFlanks =
        conjunct.length === 0 &&
        secondAhead.length === 0 &&
        twelfthBehind.length === 0 &&
        seventhOpposite.length === 0;

      const parts: string[] = [];
      if (conjunct.length > 0) parts.push(`conjunct ${conjunct.join(', ')}`);
      if (trinalPartners.length > 0) parts.push(`5/9 trine ${trinalPartners.join(', ')}`);
      if (secondAhead.length > 0) parts.push(`2nd ahead ${secondAhead.join(', ')}`);
      if (seventhOpposite.length > 0) parts.push(`7th opposite ${seventhOpposite.join(', ')}`);
      if (twelfthBehind.length > 0) parts.push(`12th behind ${twelfthBehind.join(', ')}`);

      const summary = isEmptyFlanks
        ? `${id} stands with open 12th/2nd/7th flanks in ${fp.signName}${
            trinalPartners.length > 0 ? ` (supported via 5/9 trine by ${trinalPartners.join(', ')})` : ''
          } — R.G. Rao BNN indicates a strongly self-reliant path in ${title.toLowerCase()}, blossoming when Jupiter/Saturn transits bridge into adjacent signs.`
        : `${id} in ${fp.signName} connects via ${parts.join('; ')}.`;

      return {
        karaka: id,
        karakaTitle: title,
        signName: fp.signName,
        conjunct,
        secondAhead,
        twelfthBehind,
        seventhOpposite,
        trinalPartners,
        isEmptyFlanks,
        summary,
      };
    })
    .filter((item): item is BnnKarakaNeighborhood => item !== null);

  // 6. BNN Saturn Karma Vocation Profile (from Saturn's conjunct + trine + 2nd + 7th + Parivartana partners)
  const satNb = karakaNeighborhoods.find((n) => n.karaka === 'Saturn');
  const satVocationPartners = Array.from(
    new Set<PlanetId>([
      ...(satNb?.conjunct ?? []),
      ...(satNb?.trinalPartners ?? []),
      ...(satNb?.secondAhead ?? []),
      ...(satNb?.seventhOpposite ?? []),
    ]),
  ).slice(0, 3);

  const saturnVocationProfile =
    satVocationPartners.length > 0
      ? `Saturn (Karma Karaka in ${sat?.signName ?? 'natal sign'}) links with ${satVocationPartners.join(' + ')} — pointing per R.G. Rao BNN toward ${satVocationPartners
          .map((pid) => BNN_SATURN_VOCATION_MAP[pid])
          .join('; ')}.`
      : `Saturn (Karma Karaka in ${sat?.signName ?? 'natal sign'}) operates independently — pointing per R.G. Rao BNN toward ${BNN_SATURN_VOCATION_MAP.Saturn}.`;

  return {
    parivartanas,
    degreeOrderedChains,
    retrogradeRearReach,
    rahuKetuAxisNote,
    saturnVocationProfile,
    karakaNeighborhoods,
    citation: 'R.G. Rao — Bhrigu Nandi Nadi (Karakatwa, 12–1–2–7 & 1–5–9 Trines, Parivartana & Degree Order)',
  };
}

/**
 * Compute Bhrigu Nandi Nadi (R.G. Rao) Live Transit Round Analysis
 * (Jupiter 12-Year Round & Saturn 30-Year Round) at a given transitDate.
 */
export function buildBnnDashaPeriodAnalysis(params: {
  natalPlanets: PlanetPosition[];
  transitPlanets: DashaTransitPlanetInfo[];
  birthDateIso: string;
  transitDateIso: string;
  existingStructure?: BnnNatalStructuralSynthesis;
}): DashaBnnPeriodAnalysis {
  const { natalPlanets, transitPlanets, birthDateIso, transitDateIso, existingStructure } = params;
  const natalStructure = existingStructure ?? computeBnnNatalStructure(natalPlanets);

  const birthMs = Date.parse(birthDateIso);
  const transitMs = Date.parse(transitDateIso);
  const ageYears =
    Number.isFinite(birthMs) && Number.isFinite(transitMs) && transitMs >= birthMs
      ? Number(((transitMs - birthMs) / (365.2425 * 86_400_000)).toFixed(1))
      : 0;

  const transitById = new Map<PlanetId, DashaTransitPlanetInfo>(
    transitPlanets.map((tp) => [tp.id, tp]),
  );

  // Build exchange-aware natal planet sign lookup (Parivartana relocation rule!)
  const parivartanaSignByPlanet = new Map<PlanetId, number>();
  for (const pv of natalStructure.parivartanas) {
    const pA = natalPlanets.find((p) => p.id === pv.planetA);
    const pB = natalPlanets.find((p) => p.id === pv.planetB);
    if (pA && pB) {
      parivartanaSignByPlanet.set(pA.id, pB.signIndex);
      parivartanaSignByPlanet.set(pB.id, pA.signIndex);
    }
  }

  function evaluateRound(planet: 'Jupiter' | 'Saturn', cycleYears: number): DashaBnnRoundCheck {
    const tp = transitById.get(planet);
    const roundNumber = Math.max(1, Math.floor(ageYears / cycleYears) + 1);
    const roundLabel = `${getOrdinal(roundNumber)} ${planet} Round (${cycleYears}-Year Cycle)`;
    const themeMap = planet === 'Jupiter' ? BNN_JUPITER_ROUND_THEMES : BNN_SATURN_ROUND_THEMES;

    if (!tp) {
      return {
        planet,
        roundNumber,
        roundLabel,
        approxAgeAtTransit: ageYears,
        transitSignName: '—',
        transitDegree: '—',
        isRetrograde: false,
        contactedNatalKarakas: [],
        guidance: `Track ${planet}'s ${roundLabel} for ${planet === 'Jupiter' ? 'Jeeva/growth' : 'Karma/career'} timing.`,
        citation: `R.G. Rao — Bhrigu Nandi Nadi (${cycleYears}-Year ${planet} Transit Rounds)`,
      };
    }

    const contacted: DashaBnnRoundCheck['contactedNatalKarakas'] = [];
    for (const np of natalPlanets) {
      const dist = getSignDist(tp.signIndex, np.signIndex);
      let rel: string | null = null;
      if (dist === 1) rel = 'Conjunction (1st)';
      else if (dist === 5 || dist === 9) rel = `Directional Trine (${dist}th)`;
      else if (dist === 7) rel = 'Opposite Axis (7th)';
      else if (dist === 2) rel = 'Next Sign Ahead (2nd)';
      else if (tp.isRetrograde && dist === 12) rel = 'Retrograde Rear-Sign (12th)';

      if (!rel && parivartanaSignByPlanet.has(np.id)) {
        const exSign = parivartanaSignByPlanet.get(np.id)!;
        const exDist = getSignDist(tp.signIndex, exSign);
        if (exDist === 1 || exDist === 5 || exDist === 9) {
          rel = `Via Natal Parivartana (${exDist === 1 ? '1st' : `${exDist}th`})`;
        }
      }

      if (rel) {
        contacted.push({
          planet: np.id,
          relation: rel,
          karakaTheme: themeMap[np.id],
        });
      }
    }

    // Prioritize conjunction & trine contacts
    contacted.sort((a, b) => {
      const rank = (r: string) =>
        r.startsWith('Conjunction')
          ? 0
          : r.startsWith('Directional Trine')
            ? 1
            : r.startsWith('Via Natal')
              ? 2
              : r.startsWith('Opposite')
                ? 3
                : 4;
      return rank(a.relation) - rank(b.relation);
    });

    const topContacts = contacted.slice(0, 4);
    const guidance =
      topContacts.length > 0
        ? `In your ${roundLabel} (age ~${ageYears} yrs), transiting ${planet} in ${tp.signName}${
            tp.isRetrograde ? ' (Retrograde)' : ''
          } contacts natal ${topContacts.map((c) => `${c.planet} [${c.relation}]`).join(', ')} — activating ${topContacts[0].karakaTheme}${
            topContacts.length > 1 ? `, alongside ${topContacts[1].karakaTheme}` : ''
          }.`
        : `In your ${roundLabel} (age ~${ageYears} yrs), transiting ${planet} moves quietly through ${tp.signName} without tight natal karaka collisions — ideal for steady preparation before the next sign ingress.`;

    return {
      planet,
      roundNumber,
      roundLabel,
      approxAgeAtTransit: ageYears,
      transitSignName: tp.signName,
      transitDegree: tp.degreeFormatted,
      isRetrograde: tp.isRetrograde,
      contactedNatalKarakas: topContacts,
      guidance,
      citation: `R.G. Rao — Bhrigu Nandi Nadi (${cycleYears}-Year ${planet} Transit Rounds, pp. 11–13 & 273–279)`,
    };
  }

  const jupiterRound = evaluateRound('Jupiter', 12);
  const saturnRound = evaluateRound('Saturn', 30);

  const summary = `Bhrigu Nandi Nadi Transit Rounds on ${transitDateIso} (age ~${ageYears} yrs): ${jupiterRound.roundLabel} places Jeeva Jupiter in ${jupiterRound.transitSignName} (${
    jupiterRound.contactedNatalKarakas.length > 0
      ? `activating ${jupiterRound.contactedNatalKarakas.slice(0, 2).map((c) => c.planet).join(' & ')}`
      : 'quiet consolidation sign'
  }), while ${saturnRound.roundLabel} places Karma Saturn in ${saturnRound.transitSignName} (${
    saturnRound.contactedNatalKarakas.length > 0
      ? `structuring ${saturnRound.contactedNatalKarakas.slice(0, 2).map((c) => c.planet).join(' & ')}`
      : 'steady groundwork sign'
  }).`;

  return {
    jupiterRound,
    saturnRound,
    natalStructure,
    summary,
    citation: 'R.G. Rao — Bhrigu Nandi Nadi (327 pp.: Karakatwa, 12-Yr Jupiter & 30-Yr Saturn Transit Rounds)',
  };
}
