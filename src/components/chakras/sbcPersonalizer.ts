import type {
  CalculationResult,
  PlanetId,
  PlanetPosition,
  SarvatobhadraDeepAnalysis,
  SbcDomainForecast,
  SbcSensitiveStarEval,
} from '../../shared/types';
import { getNakshatra28Index } from '../../engine/chakras';

export interface ActiveDashaSummary {
  maha: string;
  antar: string;
  pratyantar?: string;
  span: string;
}

export interface SbcPersonalStarInsight {
  natalOccupants: Array<{
    planet: PlanetId;
    house: number;
    signName: string;
    dignity: string;
    lordsHouses: number[];
    bavInOwnSign: number | null;
    shadbalaRatio: number | null;
  }>;
  activeDashaMatches: Array<{
    role: 'MD' | 'AD' | 'PD';
    planet: string;
    kind: 'natal_star' | 'active_hit';
  }>;
  hittingPlanetsInfo: Array<{
    planet: PlanetId;
    lordsHouses: number[];
    bavInMoonSign: number | null;
    shadbalaRatio: number | null;
    isDashaLord: boolean;
    isYogakaraka: boolean;
    isFunctionalBenefic: boolean;
    plainThemes: string;
  }>;
  priorityTier: 'Highest' | 'High' | 'Low–Moderate';
  hasPersonalTrigger: boolean;
  hasNatalPlanet: boolean;
  hasActiveDasha: boolean;
  personalLabelPlain: string | null;
  personalParagraphPlain: string;
  proTags: string[];
}

const SEVEN_BAV_PLANETS = new Set<string>([
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
]);

const SLOW_SBC_PLANETS = new Set<string>(['Saturn', 'Jupiter', 'Rahu', 'Ketu']);

function classifyFunctionalRole(houses: number[]): {
  isYogakaraka: boolean;
  isFunctionalBenefic: boolean;
} {
  const ownsKendra = houses.some((h) => h === 4 || h === 7 || h === 10);
  const ownsTrikona = houses.some((h) => h === 5 || h === 9);
  const isYogakaraka = ownsKendra && ownsTrikona;
  const isFunctionalBenefic = isYogakaraka || ownsTrikona || houses.includes(1);
  return { isYogakaraka, isFunctionalBenefic };
}

const HOUSE_PLAIN_TOPIC: Record<number, string> = {
  1: 'self & health',
  2: 'savings & family',
  3: 'effort, communication & siblings',
  4: 'home, comfort & inner peace',
  5: 'creativity, learning & children',
  6: 'daily work, routines & obstacles',
  7: 'partnerships & marriage',
  8: 'sudden change & deep reserves',
  9: 'luck, mentors & long journeys',
  10: 'career & public standing',
  11: 'income, gains & friendships',
  12: 'rest, expenses & foreign ties',
};

const PLANET_PLAIN_THEME: Record<PlanetId, string> = {
  Sun: 'confidence, leadership & authority',
  Moon: 'mood, comfort & emotional needs',
  Mars: 'energy, drive & bold action',
  Mercury: 'thinking, speech & business details',
  Jupiter: 'growth, wisdom & support',
  Venus: 'relationships, harmony & comfort',
  Saturn: 'patience, duty & long-term structure',
  Rahu: 'ambition, novelty & unexpected turns',
  Ketu: 'detachment, insight & letting go',
};

function joinList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function summarizeHousesPlain(houses: number[]): string {
  const unique = Array.from(new Set(houses)).slice(0, 2);
  if (unique.length === 0) return '';
  const topics = unique.map((h) => HOUSE_PLAIN_TOPIC[h]).filter(Boolean);
  return joinList(topics);
}

function ordinalHouse(h: number): string {
  if (h === 1) return '1st';
  if (h === 2) return '2nd';
  if (h === 3) return '3rd';
  return `${h}th`;
}

function formatDashaRolePlain(role: 'MD' | 'AD' | 'PD'): string {
  if (role === 'MD') return 'main life chapter';
  if (role === 'AD') return 'current sub-chapter';
  return 'short-term phase';
}

function extractHitPlanets(st: SbcSensitiveStarEval): PlanetId[] {
  const set = new Set<PlanetId>();
  for (const occ of st.directOccupants) set.add(occ.planet);
  for (const b of st.beneficVedha) {
    const p = b.split(' ')[0] as PlanetId;
    if (p) set.add(p);
  }
  for (const m of st.maleficVedha) {
    const p = m.split(' ')[0] as PlanetId;
    if (p) set.add(p);
  }
  return Array.from(set);
}

export function personalizeSensitiveStar(
  st: SbcSensitiveStarEval,
  calcResult?: CalculationResult | null,
  activeDasha?: ActiveDashaSummary | null,
): SbcPersonalStarInsight | null {
  if (!calcResult) return null;

  const bhinna = calcResult.phase2.ashtakavarga.bhinna;
  const shadbalaRows = calcResult.phase2.shadbala ?? [];
  const shadbalaRatioByPlanet = new Map<string, number>(
    shadbalaRows.map((row) => [row.planet, row.ratio]),
  );
  const natalMoon = calcResult.planets.find((p) => p.id === 'Moon');
  const janmaRashiIdx = natalMoon?.signIndex ?? 0;
  const planetById = new Map<PlanetId, PlanetPosition>(
    calcResult.planets.map((p) => [p.id, p]),
  );

  // 1. Natal planets sitting directly inside this 28-Nakshatra cell
  const natalOccupants = calcResult.planets
    .filter((p) => getNakshatra28Index(p.longitude) === st.nakshatra28Index)
    .map((p) => {
      const bavInOwnSign = SEVEN_BAV_PLANETS.has(p.id)
        ? (bhinna[p.id as keyof typeof bhinna]?.signs?.[p.signIndex] ?? null)
        : null;
      return {
        planet: p.id,
        house: p.wholeSignHouse,
        signName: p.signName,
        dignity: p.dignity,
        lordsHouses: p.lordsHouses ?? [],
        bavInOwnSign,
        shadbalaRatio: shadbalaRatioByPlanet.get(p.id) ?? null,
      };
    });

  // 2. Active planets hitting/occupying this star + their unique Lagna house rulership, BAV & Shadbala
  const hitPlanets = extractHitPlanets(st);
  const dashaRoleMap = new Map<string, 'MD' | 'AD' | 'PD'>();
  if (activeDasha) {
    if (activeDasha.maha && activeDasha.maha !== '—') dashaRoleMap.set(activeDasha.maha, 'MD');
    if (activeDasha.antar && activeDasha.antar !== '—') dashaRoleMap.set(activeDasha.antar, 'AD');
    if (activeDasha.pratyantar && activeDasha.pratyantar !== '—') {
      dashaRoleMap.set(activeDasha.pratyantar, 'PD');
    }
  }

  const activeDashaMatches: SbcPersonalStarInsight['activeDashaMatches'] = [];
  for (const occ of natalOccupants) {
    const role = dashaRoleMap.get(occ.planet);
    if (role) {
      activeDashaMatches.push({ role, planet: occ.planet, kind: 'natal_star' });
    }
  }
  for (const hp of hitPlanets) {
    const role = dashaRoleMap.get(hp);
    if (role && !activeDashaMatches.some((m) => m.role === role && m.planet === hp)) {
      activeDashaMatches.push({ role, planet: hp, kind: 'active_hit' });
    }
  }

  const hittingPlanetsInfo = hitPlanets.map((hp) => {
    const np = planetById.get(hp);
    const lordsHouses = np?.lordsHouses ?? [];
    const bavInMoonSign = SEVEN_BAV_PLANETS.has(hp)
      ? (bhinna[hp as keyof typeof bhinna]?.signs?.[janmaRashiIdx] ?? null)
      : null;
    const { isYogakaraka, isFunctionalBenefic } = classifyFunctionalRole(lordsHouses);
    const plainThemes = summarizeHousesPlain(lordsHouses) || PLANET_PLAIN_THEME[hp];
    return {
      planet: hp,
      lordsHouses,
      bavInMoonSign,
      shadbalaRatio: shadbalaRatioByPlanet.get(hp) ?? null,
      isDashaLord: dashaRoleMap.has(hp),
      isYogakaraka,
      isFunctionalBenefic,
      plainThemes,
    };
  });

  // Compute Priority Tier (Highest / High / Low–Moderate)
  const hasMdAdHit = activeDashaMatches.some((m) => m.role === 'MD' || m.role === 'AD');
  const hasSlowHit = hitPlanets.some((hp) => SLOW_SBC_PLANETS.has(hp));
  const hasPdMatch = activeDashaMatches.some((m) => m.role === 'PD');
  const priorityTier: SbcPersonalStarInsight['priorityTier'] = hasMdAdHit
    ? 'Highest'
    : hasSlowHit || hasPdMatch || (natalOccupants.length > 0 && hitPlanets.length > 0)
      ? 'High'
      : 'Low–Moderate';

  // 3. Build crisp, genuinely chart-specific plain-English narrative (NO planet, nakshatra, or sign names)
  const sentences: string[] = [];
  const proTags: string[] = [];

  if (natalOccupants.length > 0) {
    const plainAreas = Array.from(
      new Set(
        natalOccupants
          .map((o) => summarizeHousesPlain(o.lordsHouses) || PLANET_PLAIN_THEME[o.planet])
          .filter(Boolean),
      ),
    ).slice(0, 3);
    sentences.push(
      natalOccupants.length > 1
        ? `In your personal blueprint, multiple lasting birth influences tied to your ${joinList(plainAreas)} are rooted directly in this area, so its shifts hit much closer to home for you.`
        : `In your personal blueprint, a lasting birth influence tied to your ${joinList(plainAreas)} is rooted directly in this area, so its shifts feel much more personal for you.`,
    );
    for (const o of natalOccupants) {
      const bavBit = o.bavInOwnSign !== null ? ` · BAV ${o.bavInOwnSign}/8` : '';
      const sbBit = o.shadbalaRatio !== null ? ` · SB ${o.shadbalaRatio.toFixed(2)}×` : '';
      proTags.push(`Natal ${o.planet} (H${o.house} ${o.signName.slice(0, 3)}, ${o.dignity}${bavBit}${sbBit})`);
    }
  }

  if (activeDashaMatches.length > 0) {
    const rolePhrases = Array.from(
      new Set(
        activeDashaMatches.map((m) =>
          m.kind === 'natal_star'
            ? `your ${formatDashaRolePlain(m.role)} (rooted here from birth)`
            : `your ${formatDashaRolePlain(m.role)} (actively triggering this area now)`,
        ),
      ),
    );
    sentences.push(
      `Timing spotlight: ${joinList(rolePhrases)} connects right into this theme, making events here far more active and noticeable right now.`,
    );
    for (const m of activeDashaMatches) {
      proTags.push(`${m.role} ${m.planet} (${m.kind === 'natal_star' ? 'natal here' : 'transiting hit'})`);
    }
  }

  // Personalize based on THIS person's rising-sign blueprint (without naming the sign or planets)
  const ruledHits = hittingPlanetsInfo.filter((h) => h.lordsHouses.length > 0).slice(0, 2);
  if (ruledHits.length > 0) {
    const uniqueTopics = Array.from(
      new Set(
        ruledHits.flatMap((h) => h.lordsHouses.slice(0, 2).map((hn) => HOUSE_PLAIN_TOPIC[hn]).filter(Boolean)),
      ),
    ).slice(0, 3);
    if (uniqueTopics.length > 0) {
      sentences.push(
        `Because of your unique personal chart, the forces active here tie directly into your ${joinList(uniqueTopics)}.`,
      );
    }
    for (const h of ruledHits) {
      const hList = h.lordsHouses.map(ordinalHouse).join('/');
      const funcBit = h.isYogakaraka
        ? ' · Yogakaraka'
        : h.isFunctionalBenefic
          ? ' · Func. Benefic'
          : '';
      const bavBit = h.bavInMoonSign !== null ? `, BAV ${h.bavInMoonSign}/8` : '';
      const sbBit = h.shadbalaRatio !== null ? `, SB ${h.shadbalaRatio.toFixed(2)}×` : '';
      proTags.push(`${h.planet}: ${hList} lord${funcBit}${bavBit}${sbBit}`);
    }
  }

  // Personalize resilience via built-in chart cushion (Ashtakavarga BAV + Shadbala, no planet names or numbers)
  const hasYogakarakaHit = hittingPlanetsInfo.some((h) => h.isYogakaraka);
  const strongBav = hittingPlanetsInfo.filter(
    (h) => h.bavInMoonSign !== null && h.bavInMoonSign >= 5,
  );
  const weakBav = hittingPlanetsInfo.filter(
    (h) => h.bavInMoonSign !== null && h.bavInMoonSign <= 3,
  );
  const strongShadbala = hittingPlanetsInfo.some(
    (h) => h.shadbalaRatio !== null && h.shadbalaRatio >= 1.2,
  );
  const weakShadbala = hittingPlanetsInfo.some(
    (h) => h.shadbalaRatio !== null && h.shadbalaRatio < 1.0,
  );

  if (hasYogakarakaHit) {
    sentences.push(
      `Even when this area feels demanding, a key supportive force in your chart turns effort here into constructive, long-term progress.`,
    );
  }
  if (weakBav.length > 0 && st.status !== 'Protected (Shubha)') {
    sentences.push(
      `Your chart carries less built-in cushion in this area right now, so pressure or setbacks can feel noticeably sharper — steady pacing helps far more than pushing through.`,
    );
  } else if (strongBav.length > 0 || strongShadbala) {
    sentences.push(
      `Your chart has strong natural resilience backing this area, which helps soften rough edges and turn steady effort into reliable results.`,
    );
  } else if (weakShadbala && st.status === 'Afflicted (Papa)') {
    sentences.push(
      `Underlying stamina for this theme is slightly lighter than usual, so give yourself extra margin on deadlines and big commitments.`,
    );
  }

  if (sentences.length === 0) {
    sentences.push(
      `In your personal blueprint, this area sits gently in the background right now — with no major birth imprint or current life-chapter trigger pressing directly on it, day-to-day progress feels lighter and more self-directed.`,
    );
  }

  const hasNatalPlanet = natalOccupants.length > 0;
  const hasActiveDasha = activeDashaMatches.length > 0;
  const hasPersonalTrigger = hasNatalPlanet || hasActiveDasha;
  const personalLabelPlain =
    hasNatalPlanet && hasActiveDasha
      ? 'High Personal Impact'
      : hasActiveDasha
        ? 'Active Life Chapter'
        : hasNatalPlanet
          ? 'Strong Personal Tie'
          : null;

  return {
    natalOccupants,
    activeDashaMatches,
    hittingPlanetsInfo,
    priorityTier,
    hasPersonalTrigger,
    hasNatalPlanet,
    hasActiveDasha,
    personalLabelPlain,
    personalParagraphPlain: sentences.join(' '),
    proTags,
  };
}

export interface SbcPersonalDomainInsight {
  priorityTier: 'Highest' | 'High' | 'Low–Moderate';
  personalLabelPlain: string | null;
  personalParagraphPlain: string;
  proTags: string[];
}

const DOMAIN_HOUSES: Record<SbcDomainForecast['id'], number[]> = {
  career: [10, 6],
  wealth: [2, 11],
  health: [1, 6],
  relationships: [7, 4],
  mind: [4, 5],
  reputation: [9, 10],
};

const DOMAIN_KARAKAS: Record<SbcDomainForecast['id'], PlanetId[]> = {
  career: ['Saturn', 'Sun'],
  wealth: ['Jupiter'],
  health: ['Sun', 'Moon'],
  relationships: ['Venus', 'Jupiter'],
  mind: ['Moon', 'Mercury'],
  reputation: ['Sun', 'Mercury'],
};

export function personalizeLifeDomain(
  df: SbcDomainForecast,
  analysis: SarvatobhadraDeepAnalysis,
  calcResult?: CalculationResult | null,
  activeDasha?: ActiveDashaSummary | null,
): SbcPersonalDomainInsight | null {
  if (!calcResult) return null;

  const shadbalaByPlanet = new Map<string, number>(
    (calcResult.phase2.shadbala ?? []).map((row) => [row.planet, row.ratio]),
  );
  const bhinna = calcResult.phase2.ashtakavarga.bhinna;
  const natalMoon = calcResult.planets.find((p) => p.id === 'Moon');
  const janmaRashiIdx = natalMoon?.signIndex ?? 0;

  const dashaRoleMap = new Map<string, 'MD' | 'AD' | 'PD'>();
  if (activeDasha) {
    if (activeDasha.maha && activeDasha.maha !== '—') dashaRoleMap.set(activeDasha.maha, 'MD');
    if (activeDasha.antar && activeDasha.antar !== '—') dashaRoleMap.set(activeDasha.antar, 'AD');
    if (activeDasha.pratyantar && activeDasha.pratyantar !== '—') {
      dashaRoleMap.set(activeDasha.pratyantar, 'PD');
    }
  }

  const targetHouses = DOMAIN_HOUSES[df.id];
  const houseLords = calcResult.planets.filter((p) =>
    (p.lordsHouses ?? []).some((h) => targetHouses.includes(h)),
  );
  const keyPlanets = Array.from(
    new Map<PlanetId, PlanetPosition | undefined>([
      ...DOMAIN_KARAKAS[df.id].map((id) => [
        id,
        calcResult.planets.find((p) => p.id === id),
      ] as const),
      ...houseLords.map((p) => [p.id, p] as const),
    ]).entries(),
  );

  const natalStarMap = new Map(analysis.natalPlanetVedha.map((r) => [r.planet, r]));
  const proTags: string[] = [];
  const plainSentences: string[] = [];

  const mdAdLinked = keyPlanets.filter(([pid]) => {
    const r = dashaRoleMap.get(pid);
    return r === 'MD' || r === 'AD';
  });
  const pdLinked = keyPlanets.filter(([pid]) => dashaRoleMap.get(pid) === 'PD');

  const stressedKeyCount = keyPlanets.filter(([pid]) => natalStarMap.get(pid)?.status === 'Afflicted (Papa)').length;
  const supportedKeyCount = keyPlanets.filter(
    ([pid]) => natalStarMap.get(pid)?.status === 'Protected (Shubha)',
  ).length;
  const strongKeyCount = keyPlanets.filter(([pid]) => {
    const sb = shadbalaByPlanet.get(pid) ?? 0;
    const bav = SEVEN_BAV_PLANETS.has(pid)
      ? (bhinna[pid as keyof typeof bhinna]?.signs?.[janmaRashiIdx] ?? 0)
      : 0;
    return sb >= 1.15 || bav >= 5;
  }).length;
  const hasYogakaraka = houseLords.some((p) => classifyFunctionalRole(p.lordsHouses ?? []).isYogakaraka);

  if (mdAdLinked.length > 0) {
    const roleLabels = Array.from(
      new Set(mdAdLinked.map(([pid]) => formatDashaRolePlain(dashaRoleMap.get(pid)!))),
    );
    plainSentences.push(
      `This area is directly tied to ${joinList(roleLabels)}, so events here carry much greater weight in your life story right now.`,
    );
    for (const [pid] of mdAdLinked) {
      proTags.push(`${dashaRoleMap.get(pid)} ${pid} (domain lord/karaka)`);
    }
  } else if (pdLinked.length > 0) {
    plainSentences.push(
      `A short-term phase in your current schedule gently spotlights this area over the coming weeks.`,
    );
    for (const [pid] of pdLinked) {
      proTags.push(`PD ${pid} (domain link)`);
    }
  }

  for (const lord of houseLords.slice(0, 2)) {
    const func = classifyFunctionalRole(lord.lordsHouses ?? []);
    const sb = shadbalaByPlanet.get(lord.id);
    const bav = SEVEN_BAV_PLANETS.has(lord.id)
      ? (bhinna[lord.id as keyof typeof bhinna]?.signs?.[janmaRashiIdx] ?? null)
      : null;
    const hStr = (lord.lordsHouses ?? []).map(ordinalHouse).join('/');
    proTags.push(
      `${lord.id}: ${hStr} lord${func.isYogakaraka ? ' · Yogakaraka' : ''}${
        sb !== undefined ? ` · SB ${sb.toFixed(2)}×` : ''
      }${bav !== null ? ` · BAV ${bav}/8` : ''}`,
    );
  }

  if (hasYogakaraka) {
    plainSentences.push(
      `A key pillar of your personal blueprint strengthens this area, helping turn steady effort into reliable long-term results.`,
    );
  }

  if (supportedKeyCount > stressedKeyCount) {
    plainSentences.push(
      `Your underlying chart support for ${df.domainTitle.toLowerCase()} is favorable right now, helping plans flow more smoothly.`,
    );
  } else if (stressedKeyCount > supportedKeyCount) {
    plainSentences.push(
      `Your underlying chart markers for ${df.domainTitle.toLowerCase()} are under noticeable pressure right now, so extra patience and careful planning pay off.`,
    );
  }

  if (strongKeyCount > 0 && df.outlook !== 'Favorable' && df.outlook !== 'Supportive') {
    plainSentences.push(
      `Even so, solid built-in resilience in your chart cushions the rough edges and keeps setbacks manageable.`,
    );
  }

  if (plainSentences.length === 0) {
    plainSentences.push(
      `Your personal chart shows a steady, neutral backdrop for ${df.domainTitle.toLowerCase()} right now — consistent day-to-day choices shape the outcome.`,
    );
  }

  const priorityTier: SbcPersonalDomainInsight['priorityTier'] =
    mdAdLinked.length > 0
      ? 'Highest'
      : pdLinked.length > 0 || stressedKeyCount > 0 || supportedKeyCount > 0
        ? 'High'
        : 'Low–Moderate';

  const personalLabelPlain =
    mdAdLinked.length > 0 && (stressedKeyCount > 0 || supportedKeyCount > 0)
      ? 'High Personal Impact'
      : mdAdLinked.length > 0
        ? 'Active Life Chapter'
        : stressedKeyCount > 0 || supportedKeyCount > 0
          ? 'Strong Personal Tie'
          : null;

  return {
    priorityTier,
    personalLabelPlain,
    personalParagraphPlain: plainSentences.join(' '),
    proTags: proTags.slice(0, 4),
  };
}
