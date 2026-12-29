import type {
  AscendantInfo,
  DashaJaiminiCharaAnalysis,
  JaiminiArudhaPada,
  JaiminiArgalaEntry,
  JaiminiCharaKaraka,
  JaiminiResult,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';
import { SIGNS, getWholeSignHouse } from './parashari.ts';
import type { JaiminiClassicalExtrasBundle } from './jaiminiClassicalExtras.ts';

export type JaiminiLifeAspectId =
  | 'career'
  | 'wealth'
  | 'marriage'
  | 'children_education'
  | 'home_property'
  | 'health_obstacles'
  | 'fortune_travel'
  | 'spirituality';

export type JaiminiAspectTone = 'positive' | 'supportive' | 'neutral' | 'warning' | 'caution';

export type JaiminiAspectVerdict =
  | 'Strong Momentum'
  | 'Supportive'
  | 'Steady Foundation'
  | 'Mixed / Watchful'
  | 'Requires Vigilance';

export interface JaiminiLifeAspectPrediction {
  id: JaiminiLifeAspectId;
  title: string;
  domainTag: string;
  verdict: JaiminiAspectTone extends string ? JaiminiAspectVerdict : never;
  tone: JaiminiAspectTone;
  score: number;
  headline: string;
  detailedReading: string;
  keyFactors: Array<{ label: string; detail: string }>;
  practicalGuidance: string;
  classicalBasis: string;
}

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

const PLANET_VOCATION_NOTES: Record<PlanetId, string> = {
  Sun: 'executive leadership, government service, medicine, or visible public authority',
  Moon: 'public-facing service, hospitality, healthcare, counseling, or fluid/consumer sectors',
  Mars: 'engineering, surgery, defense, operations, real estate, or high-decisiveness leadership',
  Mercury: 'analytics, finance, software, writing, law, commerce, or advisory communication',
  Jupiter: 'teaching, law, institutional finance, consulting, research, or mentorship roles',
  Venus: 'design, diplomacy, luxury, media, finance, client relations, or aesthetic enterprise',
  Saturn: 'infrastructure, manufacturing, compliance, long-horizon craft, or organizational systems',
  Rahu: 'cross-border technology, unconventional research, AI/electronics, or strategic disruption',
  Ketu: 'precision engineering, mathematics, spiritual sciences, diagnostics, or behind-the-scenes mastery',
};

const PLANET_PARTNER_TRAITS: Record<PlanetId, string> = {
  Sun: 'proud, principled, authoritative, and drawn to respect and autonomy',
  Moon: 'empathetic, expressive, adaptive, and emotionally attentive',
  Mars: 'energetic, direct, protective, and action-oriented',
  Mercury: 'articulate, witty, analytical, and intellectually agile',
  Jupiter: 'wise, ethical, optimistic, and mentorship-minded',
  Venus: 'graceful, affectionate, artistic, and harmony-seeking',
  Saturn: 'loyal, steady, mature, and committed over the long haul',
  Rahu: 'unconventional, ambitious, cross-cultural, or strikingly magnetic',
  Ketu: 'intuitive, private, spiritually inclined, and self-contained',
};

const PLANET_HEALTH_FOCUS: Record<PlanetId, string> = {
  Sun: 'vitality, heart/circulation, eyes, and pacing against burnout',
  Moon: 'sleep quality, hydration, emotional balance, and digestion',
  Mars: 'inflammation, blood pressure, sharp injuries, and physical recovery',
  Mercury: 'nervous system fatigue, skin/respiratory sensitivity, and mental rest',
  Jupiter: 'metabolic balance, liver function, and steady weight/lifestyle habits',
  Venus: 'hormonal balance, kidneys/reproductive care, and moderation in indulgences',
  Saturn: 'joints, bones, dental care, chronic fatigue, and disciplined routines',
  Rahu: 'irregular rhythms, hard-to-diagnose sensitivities, and nervous overstimulation',
  Ketu: 'subtle fatigue, immunity dips, and grounding mind-body routines',
};

const PLANET_DEVATA_THEMES: Record<PlanetId, string> = {
  Sun: 'clarity, solar discipline, dharma, and selfless leadership (Shiva / Rama principle)',
  Moon: 'devotion, compassion, and quiet inner steadiness (Devi / Krishna principle)',
  Mars: 'courage, protection, and mastery over impulse (Subrahmanya / Hanuman principle)',
  Mercury: 'discernment, sacred study, and clear speech (Vishnu principle)',
  Jupiter: 'wisdom, grace, guru-lineage, and ethical expansion (Vamana / Dakshinamurthy principle)',
  Venus: 'devotional beauty, grace, and balanced prosperity (Lakshmi principle)',
  Saturn: 'humility, service, patience, and karmic steadiness (Narayana / Shani discipline)',
  Rahu: 'fearless breakthrough through illusion (Durga principle)',
  Ketu: 'detachment, contemplation, and direct liberation (Ganesha / Moksha principle)',
};

function scoreToVerdict(score: number): { verdict: JaiminiAspectVerdict; tone: JaiminiAspectTone } {
  if (score >= 76) return { verdict: 'Strong Momentum', tone: 'positive' };
  if (score >= 62) return { verdict: 'Supportive', tone: 'supportive' };
  if (score >= 50) return { verdict: 'Steady Foundation', tone: 'neutral' };
  if (score >= 38) return { verdict: 'Mixed / Watchful', tone: 'warning' };
  return { verdict: 'Requires Vigilance', tone: 'caution' };
}

function clampScore(v: number): number {
  return Math.max(18, Math.min(96, Math.round(v)));
}

function formatPlanetsList(ids: PlanetId[], emptyLabel = 'unoccupied'): string {
  return ids.length > 0 ? ids.join(', ') : emptyLabel;
}

function countBeneficsMalefics(ids: PlanetId[]): { benefics: PlanetId[]; malefics: PlanetId[] } {
  return {
    benefics: ids.filter((p) => NATURAL_BENEFICS.has(p)),
    malefics: ids.filter((p) => NATURAL_MALEFICS.has(p)),
  };
}

function findArgalaSummary(
  entries: JaiminiArgalaEntry[] | undefined,
  offset: number,
): JaiminiArgalaEntry | undefined {
  return entries?.find((e) => e.argalaHouseOffset === offset);
}

/**
 * Generates 8 detailed, chart-specific classical Jaimini life-aspect predictions
 * from the full natal Jaimini calculation (Chara Karakas, Arudhas A1–A12,
 * Karakamsha/Swamsha, Rashi Drishti, and Argala/Virodhargala).
 */
export function buildJaiminiLifePredictionsFromResult(params: {
  jaimini: JaiminiResult;
  ascendant: AscendantInfo;
  planets?: PlanetPosition[];
  extras?: JaiminiClassicalExtrasBundle | null;
}): JaiminiLifeAspectPrediction[] {
  const { jaimini, ascendant, planets = [], extras = null } = params;
  const byKaraka = new Map<string, JaiminiCharaKaraka>(jaimini.charaKarakas.map((c) => [c.code, c]));
  const byPada = new Map<string, JaiminiArudhaPada>(jaimini.arudhaPadas.map((a) => [a.code, a]));
  const planetById = new Map<PlanetId, PlanetPosition>(planets.map((p) => [p.id, p]));

  const ak = byKaraka.get('AK') ?? jaimini.charaKarakas[0];
  const amk = byKaraka.get('AmK') ?? jaimini.charaKarakas[1] ?? ak;
  const bk = byKaraka.get('BK') ?? jaimini.charaKarakas[2] ?? ak;
  const mk = byKaraka.get('MK') ?? jaimini.charaKarakas[3] ?? ak;
  const pik = byKaraka.get('PiK');
  const pk = byKaraka.get('PK') ?? jaimini.charaKarakas[4] ?? ak;
  const gk = byKaraka.get('GK') ?? jaimini.charaKarakas[5] ?? ak;
  const dk = byKaraka.get('DK') ?? jaimini.charaKarakas[jaimini.charaKarakas.length - 1];

  const al = byPada.get('AL')!;
  const a2 = byPada.get('A2')!;
  const a4 = byPada.get('A4')!;
  const a5 = byPada.get('A5')!;
  const a6 = byPada.get('A6')!;
  const a7 = byPada.get('A7')!;
  const a8 = byPada.get('A8')!;
  const a9 = byPada.get('A9')!;
  const a10 = byPada.get('A10')!;
  const a11 = byPada.get('A11')!;
  const ul = byPada.get('UL')!;

  const klIdx = jaimini.karakamsha.karakamshaSignIndex;
  const klName = jaimini.karakamsha.karakamshaSignName;
  const getPlanetsInSign = (signIdx: number): PlanetId[] =>
    jaimini.rashiDrishti.find((r) => r.signIndex === signIdx)?.occupants ?? [];
  const getAspectsOnSign = (signIdx: number): PlanetId[] =>
    jaimini.rashiDrishti
      .filter((r) => r.aspectingSigns.includes(SIGNS[signIdx].english))
      .flatMap((r) => r.occupants);

  const isBeneficStrong = (p: PlanetId): boolean => NATURAL_BENEFICS.has(p);
  const dignityScore = (pid: PlanetId): number => {
    const pos = planetById.get(pid);
    if (!pos) return 0;
    const d = (pos.dignity ?? '').toLowerCase();
    if (d.includes('exalt')) return 12;
    if (d.includes('own') || d.includes('moolatrikona')) return 8;
    if (d.includes('friend')) return 4;
    if (d.includes('debil')) return -8;
    if (d.includes('enemy')) return -4;
    return 0;
  };
  const rashiLinked = (signA: number, signB: number): string | null => {
    if (signA === signB) return 'Conjunction';
    const r = jaimini.rashiDrishti.find((x) => x.signIndex === signA);
    if (r && r.aspectingSigns.includes(SIGNS[signB].english)) return 'Rashi Drishti';
    return null;
  };

  // --- 1. CAREER, VOCATION & AUTHORITY ---
  const akAmkLink = rashiLinked(ak.signIndex, amk.signIndex);
  const a10FromAl = getWholeSignHouse(a10.padaSignIndex, al.padaSignIndex);
  const amkFromLagna = getWholeSignHouse(amk.signIndex, ascendant.signIndex);
  const kl10Sign = (klIdx + 9) % 12;
  const kl10Planets = getPlanetsInSign(kl10Sign);
  const alArgala10 = findArgalaSummary(jaimini.argalaBySign[al.padaSignIndex], 4);
  const a10Occ = countBeneficsMalefics(a10.occupants);

  let careerScore = 54 + dignityScore(amk.planet);
  if (akAmkLink) careerScore += 14;
  if ([1, 4, 5, 7, 9, 10, 11].includes(a10FromAl)) careerScore += 8;
  if ([1, 4, 5, 9, 10, 11].includes(amkFromLagna)) careerScore += 7;
  if ([6, 8, 12].includes(amkFromLagna)) careerScore -= 6;
  careerScore += a10Occ.benefics.length * 4;
  if (kl10Planets.some((p) => NATURAL_BENEFICS.has(p))) careerScore += 5;
  if (alArgala10?.status === 'Unobstructed' || alArgala10?.status === 'Net Active') careerScore += 4;
  careerScore = clampScore(careerScore);
  const careerMeta = scoreToVerdict(careerScore);

  const career: JaiminiLifeAspectPrediction = {
    id: 'career',
    title: 'Career, Vocation & Authority',
    domainTag: `AmK ${amk.planet} · A10 ${a10.padaSignName}`,
    ...careerMeta,
    score: careerScore,
    headline: akAmkLink
      ? `${ak.planet} (AK) and ${amk.planet} (AmK) form a live ${akAmkLink} Raja Yoga, aligning personal calling with visible professional authority.`
      : `Amatyakaraka ${amk.planet} in ${amk.signName} (H${amkFromLagna}) shapes livelihood through ${PLANET_VOCATION_NOTES[amk.planet].split(',')[0]}.`,
    detailedReading:
      `Your primary career significator (Amatyakaraka) is ${amk.planet} at ${amk.effectiveDegreeFormatted} in ${amk.signName} (H${amkFromLagna} from Lagna, D-9 ${amk.navamshaSignName}), classically steering you toward ${PLANET_VOCATION_NOTES[amk.planet]}. ` +
      `Rajya Pada (A10), representing how the world perceives your professional stature, falls in ${a10.padaSignName} (H${a10.padaHouseFromLagna} from Lagna; H${a10FromAl} from Arudha Lagna ${al.padaSignName}), ${a10.occupants.length > 0 ? `occupied by ${a10.occupants.join(', ')}` : 'unoccupied and answered by its lord ' + a10.lord}. ` +
      `Counted from Karakamsha (${klName}), the 10th house falls in ${SIGNS[kl10Sign].english} (${formatPlanetsList(kl10Planets)}), reinforcing vocation through ${PLANET_VOCATION_NOTES[SIGNS[kl10Sign].lord].split(',')[0]}. ` +
      `${akAmkLink ? `Because AK ${ak.planet} and AmK ${amk.planet} connect by ${akAmkLink}, Jaimini Sutras regard this as a signature combination for sustained rise and trusted counsel.` : `Keep building durable bridges between your soul focus (${ak.planet}) and practical craft (${amk.planet}) to unlock peak authority.`}`,
    keyFactors: [
      {
        label: 'Amatyakaraka (AmK)',
        detail: `${amk.planet} in ${amk.signName} (H${amkFromLagna}) · D-9 ${amk.navamshaSignName}`,
      },
      {
        label: 'Rajya Pada (A10)',
        detail: `${a10.padaSignName} (H${a10FromAl} from AL) · Occupants: ${formatPlanetsList(a10.occupants, 'None')}`,
      },
      {
        label: 'AK–AmK Yoga',
        detail: akAmkLink ? `Active via ${akAmkLink}` : 'Separate signs (activated during joint dashas)',
      },
      {
        label: '10th from Karakamsha',
        detail: `${SIGNS[kl10Sign].english} · Lord ${SIGNS[kl10Sign].lord} · ${formatPlanetsList(kl10Planets, 'Empty')}`,
      },
    ],
    practicalGuidance:
      a10FromAl === 6 || a10FromAl === 8 || a10FromAl === 12
        ? 'Focus on measurable expertise and behind-the-scenes mastery rather than chasing premature public credit.'
        : 'Lean into visible leadership, advisory roles, and long-term reputation building aligned with your AmK.',
    classicalBasis: 'Jaimini Sutras 1.1–1.2 & BPHS Ch. 32–33 (AmK, A10 & AK–AmK Raja Yoga)',
  };

  // --- 2. WEALTH, ASSETS & INCOME FLOW ---
  const eleventhFromAlSign = (al.padaSignIndex + 10) % 12;
  const twelfthFromAlSign = (al.padaSignIndex + 11) % 12;
  const eleventhFromAlOcc = getPlanetsInSign(eleventhFromAlSign);
  const twelfthFromAlOcc = getPlanetsInSign(twelfthFromAlSign);
  const eleventhFromAlAspects = getAspectsOnSign(eleventhFromAlSign);
  const alArgala2 = findArgalaSummary(jaimini.argalaBySign[al.padaSignIndex], 2);
  const alArgala11 = findArgalaSummary(jaimini.argalaBySign[al.padaSignIndex], 11);
  const amkDkLink = rashiLinked(amk.signIndex, dk.signIndex);

  let wealthScore = 52;
  wealthScore += countBeneficsMalefics(eleventhFromAlOcc).benefics.length * 7;
  wealthScore += countBeneficsMalefics(eleventhFromAlOcc).malefics.length * 4;
  wealthScore -= countBeneficsMalefics(twelfthFromAlOcc).malefics.length * 5;
  wealthScore += countBeneficsMalefics(a2.occupants).benefics.length * 4;
  wealthScore += countBeneficsMalefics(a11.occupants).benefics.length * 4;
  if (amkDkLink) wealthScore += 8;
  if (alArgala2?.status === 'Unobstructed' || alArgala2?.status === 'Net Active') wealthScore += 6;
  if (alArgala11?.status === 'Unobstructed' || alArgala11?.status === 'Net Active') wealthScore += 6;
  if (alArgala2?.status === 'Obstructed') wealthScore -= 5;
  wealthScore = clampScore(wealthScore);
  const wealthMeta = scoreToVerdict(wealthScore);

  const wealth: JaiminiLifeAspectPrediction = {
    id: 'wealth',
    title: 'Wealth, Assets & Income Flow',
    domainTag: `AL+11 ${SIGNS[eleventhFromAlSign].english} · A2 ${a2.padaSignName}`,
    ...wealthMeta,
    score: wealthScore,
    headline:
      eleventhFromAlOcc.length > 0
        ? `11th from Arudha Lagna (${SIGNS[eleventhFromAlSign].english}) holds ${eleventhFromAlOcc.join(', ')}, creating strong visible income channels.`
        : `Financial flow centers on Dhana Pada (${a2.padaSignName}) and Labha Pada (${a11.padaSignName}), managed through steady compounding.`,
    detailedReading:
      `In Jaimini astrology, material prosperity is judged primarily from the 11th (sources of gain) and 12th (outflows) from Arudha Lagna (${al.padaSignName}). ` +
      `Your 11th from AL (${SIGNS[eleventhFromAlSign].english}) holds ${formatPlanetsList(eleventhFromAlOcc)} and receives Rashi Drishti from ${formatPlanetsList(eleventhFromAlAspects, 'no planets')}. ` +
      `Outflows fall in the 12th from AL (${SIGNS[twelfthFromAlSign].english}), holding ${formatPlanetsList(twelfthFromAlOcc)}${twelfthFromAlOcc.some((p) => NATURAL_MALEFICS.has(p)) ? '—watch for sudden, impulsive, or contested expenses' : '—keeping expenditure relatively measured and purposeful'}. ` +
      `Dhana Pada (A2) in ${a2.padaSignName} (H${a2.padaHouseFromLagna}) and Labha Pada (A11) in ${a11.padaSignName} (H${a11.padaHouseFromLagna}) add ${amkDkLink ? `commercial synergy via the AmK–DK ${amkDkLink}` : 'gradual asset accumulation through skill and networks'}.`,
    keyFactors: [
      {
        label: '11th from AL (Gains)',
        detail: `${SIGNS[eleventhFromAlSign].english} · ${formatPlanetsList(eleventhFromAlOcc, 'Empty')} (aspects: ${formatPlanetsList(eleventhFromAlAspects, 'None')})`,
      },
      {
        label: '12th from AL (Outflow)',
        detail: `${SIGNS[twelfthFromAlSign].english} · ${formatPlanetsList(twelfthFromAlOcc, 'Empty')}`,
      },
      {
        label: 'A2 / A11 Padas',
        detail: `A2 ${a2.padaSignName} (H${a2.padaHouseFromLagna}) · A11 ${a11.padaSignName} (H${a11.padaHouseFromLagna})`,
      },
      {
        label: 'AL Financial Argala',
        detail: `2nd: ${alArgala2?.status ?? 'Quiet'} · 11th: ${alArgala11?.status ?? 'Quiet'}`,
      },
    ],
    practicalGuidance:
      twelfthFromAlOcc.some((p) => NATURAL_MALEFICS.has(p))
        ? 'Separate discretionary risk capital from core reserves and automate savings before large commitments.'
        : 'Channel gains from networks and professional visibility into durable, cash-flowing assets.',
    classicalBasis: 'Jaimini Sutras 1.3 & BPHS Ch. 30 (11th/12th from AL, A2 & A11)',
  };

  // --- 3. MARRIAGE, LOVE & PARTNERSHIPS ---
  const ulArgala2 = findArgalaSummary(jaimini.argalaBySign[ul.padaSignIndex], 2);
  const secondFromUlSign = (ul.padaSignIndex + 1) % 12;
  const secondFromUlOcc = getPlanetsInSign(secondFromUlSign);
  const a7FromAl = getWholeSignHouse(a7.padaSignIndex, al.padaSignIndex);
  const ulFromAl = getWholeSignHouse(ul.padaSignIndex, al.padaSignIndex);
  const dkFromLagna = getWholeSignHouse(dk.signIndex, ascendant.signIndex);
  const kl7Sign = (klIdx + 6) % 12;
  const kl7Occ = getPlanetsInSign(kl7Sign);

  let marriageScore = 55 + dignityScore(dk.planet);
  if ([1, 2, 4, 5, 7, 9, 10, 11].includes(ulFromAl)) marriageScore += 8;
  if ([6, 8, 12].includes(ulFromAl)) marriageScore -= 7;
  marriageScore += countBeneficsMalefics(secondFromUlOcc).benefics.length * 6;
  marriageScore -= countBeneficsMalefics(secondFromUlOcc).malefics.length * 5;
  if (ulArgala2?.status === 'Unobstructed' || ulArgala2?.status === 'Net Active') marriageScore += 5;
  if (amkDkLink) marriageScore += 5;
  if (isBeneficStrong(dk.planet)) marriageScore += 4;
  marriageScore = clampScore(marriageScore);
  const marriageMeta = scoreToVerdict(marriageScore);

  const marriage: JaiminiLifeAspectPrediction = {
    id: 'marriage',
    title: 'Marriage, Love & Partnerships',
    domainTag: `DK ${dk.planet} · UL ${ul.padaSignName}`,
    ...marriageMeta,
    score: marriageScore,
    headline: `Upapada Lagna in ${ul.padaSignName} and Darakaraka ${dk.planet} favor a partner who is ${PLANET_PARTNER_TRAITS[dk.planet].split(',').slice(0, 2).join(',')}.`,
    detailedReading:
      `Upapada Lagna (UL, the Arudha of the 12th house) sits in ${ul.padaSignName} (H${ul.padaHouseFromLagna} from Lagna; H${ulFromAl} from AL), occupied by ${formatPlanetsList(ul.occupants)}. ` +
      `Sustenance and longevity of committed union are shown by the 2nd from UL (${SIGNS[secondFromUlSign].english}), holding ${formatPlanetsList(secondFromUlOcc)}${secondFromUlOcc.some((p) => NATURAL_BENEFICS.has(p)) ? '—a classically supportive sign for enduring harmony' : secondFromUlOcc.some((p) => NATURAL_MALEFICS.has(p)) ? '—indicating periods where patience, frank communication, and mutual space preserve longevity' : ''}. ` +
      `Darakaraka ${dk.planet} (${dk.effectiveDegreeFormatted} in ${dk.signName}, H${dkFromLagna}, D-9 ${dk.navamshaSignName}) paints a spouse or key partner who is ${PLANET_PARTNER_TRAITS[dk.planet]}. ` +
      `Dara Pada (A7) in ${a7.padaSignName} (H${a7FromAl} from AL) governs business alliances and day-to-day interpersonal chemistry, while the 7th from Karakamsha (${SIGNS[kl7Sign].english}, ${formatPlanetsList(kl7Occ)}) adds inner alignment.`,
    keyFactors: [
      {
        label: 'Darakaraka (DK)',
        detail: `${dk.planet} in ${dk.signName} (H${dkFromLagna}) · D-9 ${dk.navamshaSignName}`,
      },
      {
        label: 'Upapada Lagna (UL)',
        detail: `${ul.padaSignName} (H${ulFromAl} from AL) · Occupants: ${formatPlanetsList(ul.occupants, 'None')}`,
      },
      {
        label: '2nd from UL (Longevity)',
        detail: `${SIGNS[secondFromUlSign].english} · ${formatPlanetsList(secondFromUlOcc, 'Empty')} · Lord ${SIGNS[secondFromUlSign].lord}`,
      },
      {
        label: 'Dara Pada (A7)',
        detail: `${a7.padaSignName} (H${a7FromAl} from AL) · Occupants: ${formatPlanetsList(a7.occupants, 'None')}`,
      },
    ],
    practicalGuidance:
      secondFromUlOcc.some((p) => NATURAL_MALEFICS.has(p)) || [6, 8, 12].includes(ulFromAl)
        ? 'Prioritize transparent expectations around finances, routines, and conflict resolution to protect long-term stability.'
        : 'Invest in shared rituals and mutual goals; partnerships amplify both emotional fulfillment and worldly stability.',
    classicalBasis: 'Jaimini Sutras 1.4 & BPHS Ch. 30 (UL, 2nd from UL, A7 & DK)',
  };

  // --- 4. CHILDREN, CREATIVITY & EDUCATION ---
  const akPkLink = rashiLinked(ak.signIndex, pk.signIndex);
  const kl5Sign = (klIdx + 4) % 12;
  const kl5Occ = getPlanetsInSign(kl5Sign);
  const pkFromLagna = getWholeSignHouse(pk.signIndex, ascendant.signIndex);
  const a5Occ = countBeneficsMalefics(a5.occupants);

  let childScore = 54 + dignityScore(pk.planet);
  if (akPkLink) childScore += 12;
  if ([1, 2, 4, 5, 7, 9, 10, 11].includes(pkFromLagna)) childScore += 6;
  childScore += a5Occ.benefics.length * 5;
  if (kl5Occ.some((p) => NATURAL_BENEFICS.has(p))) childScore += 6;
  childScore = clampScore(childScore);
  const childMeta = scoreToVerdict(childScore);

  const childrenEducation: JaiminiLifeAspectPrediction = {
    id: 'children_education',
    title: 'Children, Creativity & Education',
    domainTag: `PK ${pk.planet} · A5 ${a5.padaSignName}`,
    ...childMeta,
    score: childScore,
    headline: akPkLink
      ? `AK ${ak.planet} and Putrakaraka ${pk.planet} link via ${akPkLink}, strengthening creative legacy, scholarship, and mentorship.`
      : `Putrakaraka ${pk.planet} in ${pk.signName} (H${pkFromLagna}) and Mantra Pada (${a5.padaSignName}) govern intellect, learning, and progeny.`,
    detailedReading:
      `Putrakaraka ${pk.planet} sits at ${pk.effectiveDegreeFormatted} in ${pk.signName} (H${pkFromLagna} from Lagna, D-9 ${pk.navamshaSignName}), reflecting a thoughtful, ${pk.planet === 'Jupiter' || pk.planet === 'Mercury' ? 'scholarly and advisory' : pk.planet === 'Venus' ? 'artistic and expressive' : pk.planet === 'Mars' || pk.planet === 'Sun' ? 'spirited and ambitious' : 'disciplined and reflective'} expression in children, disciples, and creative output. ` +
      `Mantra Pada (A5), showing recognition for intelligence and advisory power, sits in ${a5.padaSignName} (H${a5.padaHouseFromLagna}) with ${formatPlanetsList(a5.occupants)}. ` +
      `The 5th from Karakamsha (${SIGNS[kl5Sign].english}, ${formatPlanetsList(kl5Occ)}) highlights the native style of learning and intuition${kl5Occ.length > 0 ? `, colored strongly by ${kl5Occ.join(', ')}` : ''}. ` +
      `${akPkLink ? `The ${akPkLink} between AK and PK is a classic Jaimini Raja Yoga pointing toward respected authorship, wise counsel, or pride through progeny.` : `Favorable results bloom when study, creative projects, and family guidance are kept structured and intentional.`}`,
    keyFactors: [
      {
        label: 'Putrakaraka (PK)',
        detail: `${pk.planet} in ${pk.signName} (H${pkFromLagna}) · D-9 ${pk.navamshaSignName}`,
      },
      {
        label: 'Mantra Pada (A5)',
        detail: `${a5.padaSignName} (H${a5.padaHouseFromLagna}) · Occupants: ${formatPlanetsList(a5.occupants, 'None')}`,
      },
      {
        label: '5th from Karakamsha',
        detail: `${SIGNS[kl5Sign].english} · ${formatPlanetsList(kl5Occ, 'Empty')}`,
      },
      {
        label: 'AK–PK Yoga',
        detail: akPkLink ? `Active via ${akPkLink}` : 'Separate signs',
      },
    ],
    practicalGuidance:
      'Channel creative curiosity into tangible artifacts—writing, mentoring, teaching, or long-term family learning milestones.',
    classicalBasis: 'Jaimini Sutras 1.2 & BPHS Ch. 32–33 (PK, A5 & AK–PK Yoga)',
  };

  // --- 5. HOME, PROPERTY & INNER PEACE ---
  const mkFromLagna = getWholeSignHouse(mk.signIndex, ascendant.signIndex);
  const a4Occ = countBeneficsMalefics(a4.occupants);
  const lagnaArgala4 = findArgalaSummary(jaimini.argalaBySign[ascendant.signIndex], 4);

  let homeScore = 54 + dignityScore(mk.planet);
  if ([1, 2, 4, 5, 7, 9, 10, 11].includes(mkFromLagna)) homeScore += 6;
  homeScore += a4Occ.benefics.length * 6;
  homeScore -= a4Occ.malefics.length * 3;
  if (lagnaArgala4?.status === 'Unobstructed' || lagnaArgala4?.status === 'Net Active') homeScore += 6;
  if (lagnaArgala4?.status === 'Obstructed') homeScore -= 4;
  homeScore = clampScore(homeScore);
  const homeMeta = scoreToVerdict(homeScore);

  const homeProperty: JaiminiLifeAspectPrediction = {
    id: 'home_property',
    title: 'Home, Property & Inner Peace',
    domainTag: `MK ${mk.planet} · A4 ${a4.padaSignName}`,
    ...homeMeta,
    score: homeScore,
    headline: `Matrikaraka ${mk.planet} (H${mkFromLagna}) and Sukha Pada (${a4.padaSignName}) shape domestic comfort, real estate, and emotional grounding.`,
    detailedReading:
      `Matrikaraka ${mk.planet} at ${mk.effectiveDegreeFormatted} in ${mk.signName} (H${mkFromLagna} from Lagna, D-9 ${mk.navamshaSignName}) sets the tone for your relationship with home, mother, vehicles, and personal sanctuary. ` +
      `Sukha Pada (A4) falls in ${a4.padaSignName} (H${a4.padaHouseFromLagna}), occupied by ${formatPlanetsList(a4.occupants)}, revealing the outward form of domestic comfort and fixed assets. ` +
      `The 4th-house Argala acting directly on your Lagna is currently ${lagnaArgala4?.status ?? 'Quiet'}${lagnaArgala4?.argalaPlanets.length ? ` (driven by ${lagnaArgala4.argalaPlanets.join(', ')})` : ''}, indicating ${lagnaArgala4?.status === 'Unobstructed' || lagnaArgala4?.status === 'Net Active' ? 'strong tangible support from home and property foundations' : lagnaArgala4?.status === 'Obstructed' ? 'some tug-of-war between career/external demands and domestic rest' : 'a quiet, self-built foundation'}.`,
    keyFactors: [
      {
        label: 'Matrikaraka (MK)',
        detail: `${mk.planet} in ${mk.signName} (H${mkFromLagna}) · D-9 ${mk.navamshaSignName}`,
      },
      {
        label: 'Sukha Pada (A4)',
        detail: `${a4.padaSignName} (H${a4.padaHouseFromLagna}) · Occupants: ${formatPlanetsList(a4.occupants, 'None')}`,
      },
      {
        label: '4th-House Argala',
        detail: `${lagnaArgala4?.status ?? 'Quiet'} (${lagnaArgala4?.argalaSignName ?? '—'})`,
      },
    ],
    practicalGuidance:
      lagnaArgala4?.status === 'Obstructed'
        ? 'Protect firm boundaries between work obligations and restorative home time, especially during property transitions.'
        : 'Long-term investment in a peaceful living space or fixed asset provides emotional stability and compounding security.',
    classicalBasis: 'Jaimini Sutras 1.1 & BPHS Ch. 30–32 (MK, A4 & Sukha Argala)',
  };

  // --- 6. HEALTH, OBSTACLES & COMPETITION ---
  const gkFromLagna = getWholeSignHouse(gk.signIndex, ascendant.signIndex);
  const gkFromAl = getWholeSignHouse(gk.signIndex, al.padaSignIndex);
  const a6FromAl = getWholeSignHouse(a6.padaSignIndex, al.padaSignIndex);
  const a8FromAl = getWholeSignHouse(a8.padaSignIndex, al.padaSignIndex);
  const special3rdArgala = findArgalaSummary(jaimini.argalaBySign[al.padaSignIndex], 3);
  const a6Occ = countBeneficsMalefics(a6.occupants);

  // Higher score = stronger resilience / cleaner management of obstacles
  let healthScore = 62;
  if ([6, 8, 12].includes(gkFromLagna)) healthScore -= 8;
  if ([1, 6, 8].includes(gkFromAl)) healthScore -= 5;
  healthScore -= a6Occ.malefics.length * 4;
  healthScore += a6Occ.benefics.length * 4;
  if (a6FromAl === 1 || a8FromAl === 1) healthScore -= 7;
  if (special3rdArgala?.status === 'Unobstructed') healthScore += 4; // resilience under pressure
  healthScore = clampScore(healthScore);
  const healthMeta = scoreToVerdict(healthScore);

  const healthObstacles: JaiminiLifeAspectPrediction = {
    id: 'health_obstacles',
    title: 'Health, Obstacles & Competition',
    domainTag: `GK ${gk.planet} · A6 ${a6.padaSignName}`,
    ...healthMeta,
    score: healthScore,
    headline: `Gnatikaraka ${gk.planet} (H${gkFromLagna}) points to proactive care around ${PLANET_HEALTH_FOCUS[gk.planet].split(',').slice(0, 2).join(',')}.`,
    detailedReading:
      `Gnatikaraka ${gk.planet} (${gk.effectiveDegreeFormatted} in ${gk.signName}, H${gkFromLagna} from Lagna, H${gkFromAl} from AL) highlights the primary arena of stress, rivalry, health vigilance, and problem-solving—especially ${PLANET_HEALTH_FOCUS[gk.planet]}. ` +
      `Roga/Shatru Pada (A6) falls in ${a6.padaSignName} (H${a6FromAl} from AL) with ${formatPlanetsList(a6.occupants)}, while Mrityu Pada (A8) rests in ${a8.padaSignName} (H${a8FromAl} from AL). ` +
      `Natural malefics in 3rd/6th from AL can grant grit and victory over competitors, though health always rewards consistent preventive habits when ${gk.planet}'s dasha or transits activate.`,
    keyFactors: [
      {
        label: 'Gnatikaraka (GK)',
        detail: `${gk.planet} in ${gk.signName} (H${gkFromLagna} from Lagna · H${gkFromAl} from AL)`,
      },
      {
        label: 'Roga Pada (A6)',
        detail: `${a6.padaSignName} (H${a6FromAl} from AL) · Occupants: ${formatPlanetsList(a6.occupants, 'None')}`,
      },
      {
        label: 'Mrityu Pada (A8)',
        detail: `${a8.padaSignName} (H${a8FromAl} from AL) · Occupants: ${formatPlanetsList(a8.occupants, 'None')}`,
      },
      {
        label: '3rd Malefic Argala (AL)',
        detail: `${special3rdArgala?.status ?? 'Inactive'} (${formatPlanetsList(special3rdArgala?.argalaPlanets ?? [], 'None')})`,
      },
    ],
    practicalGuidance: `Keep preventive check-ups and daily recovery habits focused on ${PLANET_HEALTH_FOCUS[gk.planet]}.`,
    classicalBasis: 'Jaimini Sutras 1.1 & BPHS Ch. 30–32 (GK, A6, A8 & Viparita Argala)',
  };

  // --- 7. FORTUNE, TRAVEL, MENTORS & HIGHER LEARNING ---
  const bkFromLagna = getWholeSignHouse(bk.signIndex, ascendant.signIndex);
  const kl9Sign = (klIdx + 8) % 12;
  const kl9Occ = getPlanetsInSign(kl9Sign);
  const a9Occ = countBeneficsMalefics(a9.occupants);

  let fortuneScore = 55 + dignityScore(bk.planet);
  if ([1, 5, 9, 10, 11].includes(bkFromLagna)) fortuneScore += 7;
  fortuneScore += a9Occ.benefics.length * 6;
  if (kl9Occ.some((p) => NATURAL_BENEFICS.has(p))) fortuneScore += 6;
  if (rashiLinked(ak.signIndex, bk.signIndex)) fortuneScore += 6;
  fortuneScore = clampScore(fortuneScore);
  const fortuneMeta = scoreToVerdict(fortuneScore);

  const fortuneTravel: JaiminiLifeAspectPrediction = {
    id: 'fortune_travel',
    title: 'Fortune, Travel & Mentors',
    domainTag: `BK ${bk.planet} · A9 ${a9.padaSignName}`,
    ...fortuneMeta,
    score: fortuneScore,
    headline: `Bhagya Pada (${a9.padaSignName}) and Bhratrikaraka ${bk.planet} guide fortunate openings, mentors, and long-horizon journeys.`,
    detailedReading:
      `Bhratrikaraka ${bk.planet} (${bk.effectiveDegreeFormatted} in ${bk.signName}, H${bkFromLagna} from Lagna, D-9 ${bk.navamshaSignName}) governs mentors, courage, siblings, and spiritual or academic guidance${pik ? `, paired with Pitrikaraka ${pik.planet} in ${pik.signName} for lineage and institutional authority` : ''}. ` +
      `Bhagya Pada (A9) falls in ${a9.padaSignName} (H${a9.padaHouseFromLagna}) with ${formatPlanetsList(a9.occupants)}, signaling where timely grace, travel, publishing, or higher credentials materialize. ` +
      `The 9th from Karakamsha (${SIGNS[kl9Sign].english}, ${formatPlanetsList(kl9Occ)}) defines your guiding philosophy and natural affinity with teachers.`,
    keyFactors: [
      {
        label: 'Bhratrikaraka (BK)',
        detail: `${bk.planet} in ${bk.signName} (H${bkFromLagna}) · D-9 ${bk.navamshaSignName}`,
      },
      ...(pik
        ? [{ label: 'Pitrikaraka (PiK)', detail: `${pik.planet} in ${pik.signName} · D-9 ${pik.navamshaSignName}` }]
        : []),
      {
        label: 'Bhagya Pada (A9)',
        detail: `${a9.padaSignName} (H${a9.padaHouseFromLagna}) · Occupants: ${formatPlanetsList(a9.occupants, 'None')}`,
      },
      {
        label: '9th from Karakamsha',
        detail: `${SIGNS[kl9Sign].english} · ${formatPlanetsList(kl9Occ, 'Empty')}`,
      },
    ],
    practicalGuidance:
      'Cultivate relationships with principled mentors and say yes to educational or cross-cultural journeys that broaden your worldview.',
    classicalBasis: 'Jaimini Sutras 1.2 & BPHS Ch. 30–33 (BK, A9 & 9th from KL)',
  };

  // --- 8. SPIRITUALITY, PURPOSE & INNER PATH ---
  const kl12Occ = jaimini.karakamsha.planetsIn12thFromKarakamshaD9;
  const primaryDevataPlanet = kl12Occ[0] ?? SIGNS[(klIdx + 11) % 12].lord;
  const d9SwamshaOthers = jaimini.karakamsha.planetsInKarakamshaD9.filter((p) => p !== ak.planet);

  let spiritScore = 58 + dignityScore(ak.planet);
  if ([1, 5, 9, 12].includes(jaimini.karakamsha.karakamshaHouseInD1)) spiritScore += 8;
  if (kl12Occ.includes('Ketu') || kl12Occ.includes('Jupiter')) spiritScore += 10;
  else if (kl12Occ.length > 0) spiritScore += 5;
  if (d9SwamshaOthers.length > 0) spiritScore += 4;
  spiritScore = clampScore(spiritScore);
  const spiritMeta = scoreToVerdict(spiritScore);

  const spirituality: JaiminiLifeAspectPrediction = {
    id: 'spirituality',
    title: 'Spirituality, Purpose & Inner Path',
    domainTag: `AK ${ak.planet} · KL ${klName}`,
    ...spiritMeta,
    score: spiritScore,
    headline: `Atmakaraka ${ak.planet} places Karakamsha in ${klName} (H${jaimini.karakamsha.karakamshaHouseInD1}), with ${primaryDevataPlanet} guiding the 12th-from-Swamsha spiritual path.`,
    detailedReading:
      `Your soul significator (Atmakaraka) is ${ak.planet} at ${ak.effectiveDegreeFormatted}, casting Karakamsha into ${klName} (D-1 house H${jaimini.karakamsha.karakamshaHouseInD1}). ` +
      `In D-9 Swamsha, ${d9SwamshaOthers.length > 0 ? `co-occupant(s) ${d9SwamshaOthers.join(', ')} color` : `${ak.planet} alone sets`} your deepest inner values and vocational authenticity. ` +
      `The 12th from Swamsha (${jaimini.karakamsha.twelfthFromKarakamshaSignName}) is the classical Jaimini indicator of Ishta Devata and liberation—${kl12Occ.length > 0 ? `holding ${kl12Occ.join(', ')}` : `ruled by ${primaryDevataPlanet}`}, resonant with ${PLANET_DEVATA_THEMES[primaryDevataPlanet]}.`,
    keyFactors: [
      {
        label: 'Atmakaraka (AK)',
        detail: `${ak.planet} (${ak.effectiveDegreeFormatted}) in ${ak.signName} · D-9 ${ak.navamshaSignName}`,
      },
      {
        label: 'Karakamsha in D-1',
        detail: `${klName} (H${jaimini.karakamsha.karakamshaHouseInD1}) · D-1 Rashi aspects: ${formatPlanetsList(jaimini.karakamsha.aspectingPlanetsD1, 'None')}`,
      },
      {
        label: '12th from Swamsha',
        detail: `${jaimini.karakamsha.twelfthFromKarakamshaSignName} · ${formatPlanetsList(kl12Occ, `Empty (lord ${primaryDevataPlanet})`)}`,
      },
    ],
    practicalGuidance: `Anchor your personal growth practice in ${PLANET_DEVATA_THEMES[primaryDevataPlanet].split('(')[0].trim()}.`,
    classicalBasis: 'Jaimini Sutras 1.2.72–79 (Karakamsha, Swamsha & 12th-from-Swamsha)',
  };

  const basePredictions = [
    career,
    wealth,
    marriage,
    childrenEducation,
    homeProperty,
    healthObstacles,
    fortuneTravel,
    spirituality,
  ];
  return applyClassicalExtrasToPredictions(basePredictions, extras);
}

export function applyClassicalExtrasToPredictions(
  predictions: JaiminiLifeAspectPrediction[],
  extras: JaiminiClassicalExtrasBundle | null | undefined,
): JaiminiLifeAspectPrediction[] {
  if (!extras) return predictions;
  const alKartari = extras.kartariAndPravritti.kartari.find((k) => k.code === 'AL');
  const ulKartari = extras.kartariAndPravritti.kartari.find((k) => k.code === 'UL');
  const hlGlYoga = extras.specialLagnas?.hlGlYogas[0];
  const indu = extras.specialLagnas?.points.find((p) => p.id === 'indu_lagna');
  const varnada = extras.specialLagnas?.points.find((p) => p.id === 'varnada_lagna');
  const palana = extras.devataMap.find((d) => d.role === 'Palana Devata');
  const guruDev = extras.devataMap.find((d) => d.role === 'Guru / Bhratri Devata');
  const nar = extras.multiDashaCrossCheck?.narayana;
  const shoola = extras.multiDashaCrossCheck?.shoola;
  const slEval = extras.liveSpecialLagnaTransits;
  const slCareerHits =
    slEval?.activations.filter(
      (a) => a.specialLagnaId === 'ghatika_lagna' || a.specialLagnaId === 'varnada_lagna',
    ) ?? [];
  const slWealthHits =
    slEval?.activations.filter(
      (a) => a.specialLagnaId === 'hora_lagna' || a.specialLagnaId === 'indu_lagna',
    ) ?? [];

  return predictions.map((pred) => {
    let delta = 0;
    const extraFactors: Array<{ label: string; detail: string }> = [];
    const extraNotes: string[] = [];

    const houseDelta = (h: number | null | undefined, good: number[], bad: number[] = [6, 8, 12], up = 2, down = -1) => {
      if (h == null) return 0;
      if (good.includes(h)) return up;
      if (bad.includes(h)) return down;
      return 0;
    };
    const isBen = (p: PlanetId) => NATURAL_BENEFICS.has(p);
    const isMal = (p: PlanetId) => NATURAL_MALEFICS.has(p);
    const occBalanceDelta = (pls: PlanetId[], invertForHealth = false) => {
      const b = pls.filter(isBen).length;
      const m = pls.filter(isMal).length;
      if (b === 0 && m === 0) return 0;
      const raw = b > m ? 2 : m > b ? -2 : 0;
      return invertForHealth ? -raw : raw;
    };

    // Karakamsha / Atmakaraka live transit scoring (same canonical function used in BTR)
    const klTransit = extras.karakamshaDomainTransits[pred.id];
    if (klTransit && klTransit.signals.length > 0) {
      const scaled = Math.max(-4, Math.min(8, Math.round(klTransit.scoreDelta * 0.7)));
      delta += scaled;
      extraFactors.push({
        label: 'KL / AK Transit',
        detail: `${klTransit.scoreDelta >= 0 ? '+' : ''}${klTransit.scoreDelta} · ${klTransit.signals[0]}`,
      });
      if (klTransit.hasStrongActivation) {
        extraNotes.push(klTransit.summary + '.');
      }
    }

    if (pred.id === 'career') {
      if (hlGlYoga) {
        delta += 4;
        extraFactors.push({ label: hlGlYoga.title, detail: hlGlYoga.planets.join(', ') });
        extraNotes.push(hlGlYoga.detail);
      }
      if (slCareerHits.length > 0) {
        const hit = slCareerHits[0];
        delta += hit.amplifierTone === 'Amplified Opportunity' ? 4 : hit.amplifierTone === 'Productive with Friction' ? 1 : -1;
        extraFactors.push({
          label: `Live ${hit.specialLagnaName}`,
          detail: `${hit.planet} (${hit.status}${hit.isLivePeakWindow ? ' · Peak' : ''})`,
        });
        extraNotes.push(hit.narrativeInterpretation);
      }
      if (varnada) {
        delta += houseDelta(varnada.houseFromLagna, [1, 5, 9, 10, 11], [6, 8, 12], 2, -1);
        extraFactors.push({
          label: 'Varnada Lagna',
          detail: `${varnada.signName} (H${varnada.houseFromLagna})`,
        });
      }
      if (nar) {
        extraFactors.push({
          label: 'Narayana Cross-Check',
          detail: `${nar.mdSign} · ${nar.alignmentWithChara}`,
        });
        if (nar.alignmentWithChara.includes('Strong Agreement') || nar.alignmentWithChara.includes('Reinforcing')) {
          delta += 3;
        } else if (nar.alignmentWithChara.includes('Mixed')) {
          delta -= 1;
        }
      }
    } else if (pred.id === 'wealth') {
      if (indu) {
        delta += houseDelta(indu.houseFromLagna, [1, 2, 5, 9, 10, 11], [6, 8, 12], 2, -1);
        extraFactors.push({
          label: 'Indu Lagna',
          detail: `${indu.signName} (H${indu.houseFromLagna})`,
        });
      }
      if (slWealthHits.length > 0) {
        const hit = slWealthHits[0];
        delta += hit.amplifierTone === 'Amplified Opportunity' ? 4 : hit.amplifierTone === 'Productive with Friction' ? 1 : -1;
        extraFactors.push({
          label: `Live ${hit.specialLagnaName}`,
          detail: `${hit.planet} (${hit.status}${hit.isLivePeakWindow ? ' · Peak' : ''})`,
        });
        extraNotes.push(hit.narrativeInterpretation);
      }
      if (alKartari) {
        extraFactors.push({ label: 'AL Kartari', detail: alKartari.verdict });
        if (alKartari.verdict === 'Shubha Kartari') delta += 4;
        else if (alKartari.verdict === 'Papa Kartari') delta -= 4;
        extraNotes.push(alKartari.interpretation);
      }
      if (palana) {
        delta += isBen(palana.guidePlanet) ? 1 : -1;
        extraFactors.push({
          label: 'Palana Devata (6th from AmK)',
          detail: `${palana.d9SignName} · ${palana.guidePlanet}`,
        });
      }
    } else if (pred.id === 'marriage' && ulKartari) {
      extraFactors.push({ label: 'UL Kartari', detail: ulKartari.verdict });
      if (ulKartari.verdict === 'Shubha Kartari') delta += 4;
      else if (ulKartari.verdict === 'Papa Kartari') delta -= 4;
      extraNotes.push(ulKartari.interpretation);
    } else if (pred.id === 'health_obstacles') {
      if (shoola) {
        extraFactors.push({
          label: 'Shoola Dasha',
          detail: `${shoola.mdSign} (H${shoola.houseFromLagna})${shoola.isHealthVigilance ? ' · Vigilance' : ''}`,
        });
        delta += shoola.isHealthVigilance ? -4 : 1;
        extraNotes.push(shoola.meaning);
      }
      const s6 = extras.kartariAndPravritti.sixthFromAl;
      delta += s6.tone === 'resilient' ? 2 : s6.tone === 'balanced' ? 1 : s6.tone === 'gentle' ? -1 : 0;
      extraFactors.push({
        label: '6th from AL (Rivalry)',
        detail: `${s6.signName} (${s6.tone})`,
      });
      if (extras.kartariAndPravritti.a8) {
        const a8 = extras.kartariAndPravritti.a8;
        delta += houseDelta(a8.houseFromAl, [3, 6, 11], [1, 7, 8], 1, -2);
        extraFactors.push({
          label: 'A8 (Mrityu Pada)',
          detail: `${a8.signName} (H${a8.houseFromAl} from AL)`,
        });
      }
    } else if (pred.id === 'fortune_travel') {
      if (extras.kartariAndPravritti.a3) {
        const a3 = extras.kartariAndPravritti.a3;
        delta += houseDelta(a3.houseFromAl, [3, 5, 9, 10, 11], [6, 8, 12], 2, -1);
        extraFactors.push({
          label: 'A3 (Vikrama / Travel)',
          detail: `${a3.signName} (H${a3.houseFromAl} from AL)`,
        });
      }
      if (guruDev) {
        delta += isBen(guruDev.guidePlanet) ? 2 : 0;
        extraFactors.push({
          label: 'Guru Devata (9th from KL)',
          detail: `${guruDev.d9SignName} · ${guruDev.guidePlanet}`,
        });
      }
    } else if (pred.id === 'spirituality') {
      const t3 = extras.kartariAndPravritti.thirdFromAl;
      delta += t3.tone === 'gentle' ? 2 : t3.tone === 'balanced' ? 1 : t3.tone === 'ambitious' ? -1 : 0;
      extraFactors.push({
        label: '3rd from AL (Pravritti)',
        detail: `${t3.signName} (${t3.tone})`,
      });
      if (palana) {
        delta += isBen(palana.guidePlanet) ? 1 : 0;
        extraFactors.push({
          label: 'Palana Devata',
          detail: `${palana.guidePlanet} (${palana.deityLabel})`,
        });
      }
      const drig = extras.extraDashas.find((d) => d.id === 'drig');
      if (drig?.activeMdSign) {
        delta += houseDelta(drig.houseFromLagna, [1, 5, 9, 12], [6, 8], 2, -1);
        extraFactors.push({
          label: 'Drig Dasha',
          detail: `${drig.activeMdSign} (H${drig.houseFromLagna ?? '—'})`,
        });
      }
    }

    // Formal Yogada / Maharaja / Kevala Yogada uplift for Career & Wealth
    const topYogada = extras.classicalTools.yogadas[0];
    if (topYogada && (pred.id === 'career' || pred.id === 'wealth')) {
      delta += topYogada.tier === 'Kevala Yogada' ? 4 : topYogada.tier === 'Maharaja Yogada' ? 3 : 2;
      extraFactors.push({
        label: topYogada.tier,
        detail: `${topYogada.planet} (${topYogada.linkedPoints.join('+')})`,
      });
    }

    // Sri Lagna & Sudasa Dasha for Wealth
    if (pred.id === 'wealth') {
      const sl = extras.classicalTools.sriLagna;
      delta += houseDelta(sl.houseFromLagna, [1, 2, 5, 9, 10, 11], [6, 8, 12], 2, -1);
      extraFactors.push({
        label: 'Sri Lagna (SL)',
        detail: `${sl.signName} (H${sl.houseFromLagna})`,
      });
      const sudasa = extras.extraDashas.find((d) => d.id === 'sudasa');
      if (sudasa?.activeMdSign) {
        delta += houseDelta(sudasa.houseFromLagna, [1, 2, 5, 9, 10, 11], [6, 8, 12], 2, -1);
        extraFactors.push({
          label: 'Sudasa Dasha',
          detail: `${sudasa.activeMdSign} (H${sudasa.houseFromLagna ?? '—'})`,
        });
      }
    }

    // Niryana Shoola vitality pacing for Health & Obstacles
    if (pred.id === 'health_obstacles') {
      const ns = extras.extraDashas.find((d) => d.id === 'niryana_shoola');
      if (ns?.activeMdSign) {
        delta += houseDelta(ns.houseFromLagna, [1, 5, 9, 11], [6, 7, 8, 12], 2, -2);
        extraFactors.push({
          label: 'Niryana Shoola',
          detail: `${ns.activeMdSign} (H${ns.houseFromLagna ?? '—'})`,
        });
      }
    }

    // Live Transit Argala onto AL / UL / KL
    if (pred.id === 'wealth') {
      const alTr = extras.liveTransitRashiArgala.find((t) => t.targetLabel.includes('Arudha Lagna'));
      if (alTr) {
        extraFactors.push({
          label: 'Transit Argala (AL)',
          detail: `${alTr.transitArgalaVerdict} (${alTr.transitArgalaNature})`,
        });
        if (alTr.transitArgalaVerdict === 'Net Supportive') delta += 2;
        else if (alTr.transitArgalaVerdict === 'Obstructed') delta -= 2;
      }
    } else if (pred.id === 'marriage') {
      const ulTr = extras.liveTransitRashiArgala.find((t) => t.targetLabel.includes('Upapada Lagna'));
      if (ulTr) {
        extraFactors.push({
          label: 'Transit Argala (UL)',
          detail: `${ulTr.transitArgalaVerdict} (${ulTr.transitArgalaNature})`,
        });
        if (ulTr.transitArgalaVerdict === 'Net Supportive') delta += 2;
        else if (ulTr.transitArgalaVerdict === 'Obstructed') delta -= 2;
      }
    } else if (pred.id === 'spirituality') {
      const klTr = extras.liveTransitRashiArgala.find((t) => t.targetLabel.includes('Karakamsha'));
      if (klTr) {
        extraFactors.push({
          label: 'Transit Argala (KL)',
          detail: `${klTr.transitArgalaVerdict} (${klTr.transitArgalaNature})`,
        });
        if (klTr.transitArgalaVerdict === 'Net Supportive') delta += 2;
        else if (klTr.transitArgalaVerdict === 'Obstructed') delta -= 1;
      }
    }

    // Advanced classical layers: divisional Arudhas, UL sequence, extra Dashas, 3-pair resilience, D-9/D-10 Argala & Karaka Swamshas
    const adv = extras.advancedTools;
    if (adv) {
      if (pred.id === 'career') {
        const varnada = adv.extraRashiDashas6.find((d) => d.id === 'varnada');
        if (varnada?.activeMdSign) {
          delta += houseDelta(varnada.houseFromLagna, [1, 5, 9, 10, 11], [6, 8, 12], 2, -1);
          extraFactors.push({ label: 'Varnada Dasha', detail: `${varnada.activeMdSign} (H${varnada.houseFromLagna ?? '—'})` });
        }
        const d10Arg = adv.extendedKarakaArgala.divisionalArgala.find((a) => a.varga === 'D10' && a.targetLabel === 'A10₁₀');
        if (d10Arg) {
          extraFactors.push({ label: 'D-10 Argala (A10₁₀)', detail: `${d10Arg.dominantNature} (${d10Arg.netWeight >= 0 ? '+' : ''}${d10Arg.netWeight})` });
          if (d10Arg.dominantNature === 'Shubha') delta += 2;
          else if (d10Arg.dominantNature === 'Papa') delta -= 2;
        }
        const amkSwam = adv.extendedKarakaArgala.karakaSwamshas.find((k) => k.code === 'AmK');
        if (amkSwam) {
          delta += occBalanceDelta(amkSwam.keyHouses.flatMap((h) => h.occupants));
          extraNotes.push(amkSwam.summary);
        }
      } else if (pred.id === 'marriage') {
        const ul2 = adv.divisionalArudhas.ulSequence.find((u) => u.houseFromUl === 2);
        if (ul2) {
          extraFactors.push({ label: '2nd from UL', detail: `${ul2.signName} (${ul2.nature})` });
          if (ul2.nature === 'Supportive') delta += 3;
          else if (ul2.nature === 'Watchful') delta -= 2;
        }
        const dkSwam = adv.extendedKarakaArgala.karakaSwamshas.find((k) => k.code === 'DK');
        if (dkSwam) {
          delta += occBalanceDelta(dkSwam.keyHouses.flatMap((h) => h.occupants));
          extraNotes.push(dkSwam.summary);
        }
      } else if (pred.id === 'children_education') {
        const d7 = adv.divisionalArudhas.charts.find((c) => c.varga === 'D7');
        const a5 = d7?.keyPadas.find((p) => p.code === 'A5₇');
        if (a5) {
          delta += houseDelta(a5.houseFromVargaLagna, [1, 5, 9, 10, 11], [6, 8, 12], 2, -1);
          extraFactors.push({ label: 'D-7 A5₇', detail: `${a5.padaSignName} (H${a5.houseFromVargaLagna})` });
        }
        const pkSwam = adv.extendedKarakaArgala.karakaSwamshas.find((k) => k.code === 'PK');
        if (pkSwam) {
          delta += occBalanceDelta(pkSwam.keyHouses.flatMap((h) => h.occupants));
          extraNotes.push(pkSwam.summary);
        }
      } else if (pred.id === 'health_obstacles') {
        const band = adv.longevityPairs.consensusBand;
        const kak = adv.longevityPairs.kakshaAdjustment;
        if (band.startsWith('Purna')) delta += 2;
        else if (band.startsWith('Alpa')) delta -= 2;
        if (kak.startsWith('Vriddhi')) delta += 2;
        else if (kak.startsWith('Hrasa')) delta -= 2;
        extraFactors.push({
          label: '3-Pair Resilience',
          detail: `${band.split(' ')[0]} · ${kak.split(' ')[0]}`,
        });
      } else if (pred.id === 'wealth') {
        const pada = adv.extraRashiDashas6.find((d) => d.id === 'pada');
        if (pada?.activeMdSign) {
          delta += houseDelta(pada.houseFromLagna, [1, 2, 5, 9, 10, 11], [6, 8, 12], 2, -1);
          extraFactors.push({ label: 'Pada Dasha', detail: `${pada.activeMdSign} (H${pada.houseFromLagna ?? '—'})` });
        }
        const d9Arg = adv.extendedKarakaArgala.divisionalArgala.find((a) => a.varga === 'D9' && a.targetLabel === 'D9 Lagna');
        if (d9Arg) {
          if (d9Arg.dominantNature === 'Shubha') delta += 2;
          else if (d9Arg.dominantNature === 'Papa') delta -= 2;
          extraFactors.push({ label: 'D-9 Argala', detail: `${d9Arg.dominantNature} (${d9Arg.netWeight >= 0 ? '+' : ''}${d9Arg.netWeight})` });
        }
      } else if (pred.id === 'home_property') {
        const mandooka = extras.extraDashas.find((d) => d.id === 'mandooka');
        if (mandooka?.activeMdSign) {
          delta += houseDelta(mandooka.houseFromLagna, [1, 2, 4, 9, 10, 11], [6, 8, 12], 2, -1);
          extraFactors.push({ label: 'Mandooka Dasha', detail: `${mandooka.activeMdSign} (H${mandooka.houseFromLagna ?? '—'})` });
        }
      } else if (pred.id === 'fortune_travel') {
        const trikona = extras.extraDashas.find((d) => d.id === 'trikona');
        if (trikona?.activeMdSign) {
          delta += houseDelta(trikona.houseFromLagna, [1, 5, 9, 12], [6, 8], 2, -1);
          extraFactors.push({ label: 'Trikona Dasha', detail: `${trikona.activeMdSign} (H${trikona.houseFromLagna ?? '—'})` });
        }
        const pp = adv.birthTimeLagnas.find((b) => b.id === 'pranapada');
        if (pp) {
          delta += pp.rectificationStatus === 'Aligned' ? 1 : 0;
          extraFactors.push({ label: 'Pranapada (BTR)', detail: `${pp.signName} · ${pp.rectificationStatus}` });
        }
      } else if (pred.id === 'spirituality') {
        const ishta = extras.devataMap.find((d) => d.role === 'Ishta Devata');
        if (ishta) {
          delta += isBen(ishta.guidePlanet) ? 2 : 0;
          extraFactors.push({ label: 'Ishta Devata (12th KL)', detail: `${ishta.guidePlanet} (${ishta.deityLabel})` });
        }
        const nav = adv.extraRashiDashas6.find((d) => d.id === 'navamsha');
        if (nav?.activeMdSign) {
          delta += houseDelta(nav.houseFromLagna, [1, 5, 9, 12], [6, 8], 2, -1);
          extraFactors.push({ label: 'Navamsha Dasha', detail: `${nav.activeMdSign} (H${nav.houseFromLagna ?? '—'})` });
        }
      }

      // Jaimini Raja Yogas (AK+AmK / AK+PK / AmK+DK) & K.N. Rao Double Transit
      if (pred.id === 'career' || pred.id === 'wealth' || pred.id === 'marriage') {
        const activeRy = extras.rajaYogas.find((r) => r.isActivatedNow) ?? extras.rajaYogas.find((r) => r.isNatalMutual);
        if (activeRy && (pred.id === 'career' || pred.id === 'wealth')) {
          extraFactors.push({ label: activeRy.label, detail: activeRy.isActivatedNow ? 'Activated Now' : 'Natal Promise' });
          delta += activeRy.isActivatedNow ? 3 : 1;
        }
        const dtHit = extras.doubleTransitChecks.find((d) =>
          d.confirmed &&
          ((pred.id === 'career' && /10th|AL|A10|Lagna/i.test(d.target)) ||
            (pred.id === 'wealth' && /AL|2nd|11th|Lagna/i.test(d.target)) ||
            (pred.id === 'marriage' && /7th|UL|DK/i.test(d.target))),
        );
        if (dtHit) {
          extraFactors.push({ label: 'Double Transit', detail: `${dtHit.target} confirmed` });
          delta += 3;
        }
      }

      // Complete 12-house Karakamsha mapping for every life area
      const klOffsetsByAspect: Record<string, number[]> = {
        career: [10],
        wealth: [2, 11],
        marriage: [7],
        children_education: [5],
        home_property: [4],
        health_obstacles: [6, 8],
        fortune_travel: [3, 9],
        spirituality: [12, 1],
      };
      const klOffsets = klOffsetsByAspect[pred.id] ?? [1];
      const klMatch = extras.classicalTools.allKarakamshaHouses.find((h) => klOffsets.includes(h.houseOffset));
      if (klMatch) {
        delta += occBalanceDelta(klMatch.planetsD9, pred.id === 'health_obstacles');
        extraFactors.push({
          label: `${klMatch.houseOffset}${klMatch.houseOffset === 1 ? 'st' : klMatch.houseOffset === 2 ? 'nd' : klMatch.houseOffset === 3 ? 'rd' : 'th'} from KL`,
          detail: `${klMatch.signName}${klMatch.planetsD9.length ? ` · ${klMatch.planetsD9.join('/')}` : ` (lord ${klMatch.signLord})`}`,
        });
      }

      // Brahma / Rudra / Maheswara markers on Health & Spirituality
      if (pred.id === 'health_obstacles') {
        const rudra = extras.classicalTools.trinityMarkers.find((t) => t.role === 'Rudra');
        if (rudra) {
          delta += houseDelta(rudra.houseFromLagna, [1, 5, 9], [6, 8, 12], 1, -1);
          extraFactors.push({ label: 'Rudra Marker', detail: `${rudra.planet} (${rudra.signName}, H${rudra.houseFromLagna})` });
        }
      } else if (pred.id === 'spirituality') {
        const mah = extras.classicalTools.trinityMarkers.find((t) => t.role === 'Maheswara');
        if (mah) {
          delta += houseDelta(mah.houseFromLagna, [1, 5, 9, 12], [6, 8], 1, 0);
          extraFactors.push({ label: 'Maheswara Marker', detail: `${mah.planet} (${mah.signName}, H${mah.houseFromLagna})` });
        }
      }

      // Paka / Bhoga Lagnas on Career & Wealth + D-10 A10₁₀ + UL 8th + D-9 Argala UL₉
      if (pred.id === 'career') {
        const bhoga = extras.classicalTools.derivedLagnas.find((l) => l.id === 'bhoga_lagna');
        if (bhoga) {
          delta += houseDelta(bhoga.houseFromLagna, [1, 5, 9, 10, 11], [6, 8, 12], 2, -1);
          extraFactors.push({ label: 'Bhoga Lagna', detail: `${bhoga.signName} (H${bhoga.houseFromLagna})` });
        }
        const d10 = adv.divisionalArudhas.charts.find((c) => c.varga === 'D10');
        const a10_10 = d10?.keyPadas.find((p) => p.code === 'A10₁₀');
        if (a10_10) {
          delta += houseDelta(a10_10.houseFromVargaLagna, [1, 5, 9, 10, 11], [6, 8, 12], 2, -1);
          extraFactors.push({ label: 'D-10 A10₁₀', detail: `${a10_10.padaSignName} (H${a10_10.houseFromVargaLagna})` });
        }
      } else if (pred.id === 'wealth') {
        const paka = extras.classicalTools.derivedLagnas.find((l) => l.id === 'paka_lagna');
        if (paka) {
          delta += houseDelta(paka.houseFromLagna, [1, 2, 5, 9, 10, 11], [6, 8, 12], 2, -1);
          extraFactors.push({ label: 'Paka Lagna', detail: `${paka.signName} (H${paka.houseFromLagna})` });
        }
      } else if (pred.id === 'marriage') {
        const ul8 = adv.divisionalArudhas.ulSequence.find((u) => u.houseFromUl === 8);
        if (ul8) {
          if (ul8.nature === 'Supportive') delta += 1;
          else if (ul8.nature === 'Watchful') delta -= 2;
          extraFactors.push({ label: '8th from UL', detail: `${ul8.signName} (${ul8.nature})` });
        }
        const d9ArgUl = adv.extendedKarakaArgala.divisionalArgala.find((a) => a.varga === 'D9' && a.targetLabel === 'UL₉');
        if (d9ArgUl) {
          if (d9ArgUl.dominantNature === 'Shubha') delta += 2;
          else if (d9ArgUl.dominantNature === 'Papa') delta -= 2;
          extraFactors.push({ label: 'D-9 Argala (UL₉)', detail: `${d9ArgUl.dominantNature} (${d9ArgUl.netWeight >= 0 ? '+' : ''}${d9ArgUl.netWeight})` });
        }
      }

      // Arudha-to-Arudha Rashi Drishti Matrix & Karaka Tie-Shift Cascade cue
      const arLink = adv.extendedKarakaArgala.arudhaDrishtiMatrix.find((l) =>
        (pred.id === 'career' && (l.fromCode === 'A10' || l.toCode === 'A10')) ||
        (pred.id === 'wealth' && (l.fromCode === 'AL' || l.toCode === 'AL')) ||
        (pred.id === 'marriage' && (l.fromCode === 'UL' || l.toCode === 'UL')),
      );
      if (arLink) {
        const isHarmonious = /AL|A9|A10|A11|A5|A4|A2|UL/.test(arLink.fromCode) && /AL|A9|A10|A11|A5|A4|A2|UL/.test(arLink.toCode);
        delta += isHarmonious ? 1 : -1;
        extraFactors.push({ label: 'Arudha Drishti', detail: `${arLink.fromCode} ↔ ${arLink.toCode} (${arLink.relationship})` });
      }
      if (adv.karakaTieCascade.hasTie && (pred.id === 'career' || pred.id === 'marriage')) {
        extraNotes.push('Exact-degree Chara Karaka tie detected — consult the 7-vs-8 Karaka tie-shift cascade panel.');
      }
    }

    if (delta === 0 && extraFactors.length === 0) return pred;
    // Soft-bound cumulative extras delta to [-14, +18] so predictions stay balanced and expressive
    const boundedDelta = Math.max(-14, Math.min(18, Math.round(delta)));
    const nextScore = clampScore(pred.score + boundedDelta);
    const meta = scoreToVerdict(nextScore);
    return {
      ...pred,
      score: nextScore,
      verdict: meta.verdict,
      tone: meta.tone,
      detailedReading:
        extraNotes.length > 0 ? `${pred.detailedReading} ${extraNotes.slice(0, 3).join(' ')}` : pred.detailedReading,
      keyFactors: [...pred.keyFactors, ...extraFactors],
    };
  });
}

/**
 * Generates 8 detailed, period-specific Jaimini life-aspect predictions
 * for the active Chara/Vimshottari Dasha window inside DashaPredictionPanel.
 */
export function buildJaiminiLifePredictionsFromDasha(params: {
  analysis: DashaJaiminiCharaAnalysis;
  transitDate: string;
  extras?: JaiminiClassicalExtrasBundle | null;
}): JaiminiLifeAspectPrediction[] {
  const { analysis, transitDate, extras = null } = params;
  const activeCodes = new Set(analysis.activeKarakas.map((k) => k.code));
  const findKaraka = (code: string) => analysis.activeKarakas.find((k) => k.code === code);
  const findArudha = (code: string) => analysis.activeArudhas.find((a) => a.code === code);
  const findInsight = (code: string) => analysis.arudhaLiveInsights?.find((i) => i.code === code);
  const findDt = (substr: string) =>
    analysis.doubleTransitChecks.find((d) => d.target.toLowerCase().includes(substr.toLowerCase()));
  const findArgala = (substr: string) =>
    analysis.argalaSummary?.find((a) => a.targetLabel.toLowerCase().includes(substr.toLowerCase()));
  const findKlHouse = (offset: number) =>
    analysis.karakamsaReadout?.houseThemes.find((h) => h.houseOffset === offset);
  const activeRaja = (analysis.rajaYogas ?? []).filter((r) => r.isActivatedNow);

  const mdLabel = `${analysis.mdSignName} (Lord ${analysis.mdSignLord})${analysis.adSignName ? ` / ${analysis.adSignName}` : ''}`;
  const argalaMd = findArgala('MD Sign') ?? analysis.argalaSummary?.[0];
  const argalaAl = findArgala('Arudha Lagna');
  const argalaUl = findArgala('Upapada Lagna');
  const argalaKl = findArgala('Karakamsha');
  const argalaA10 = findArgala('A10');
  const dtH10 = findDt('10');
  const dtH7 = findDt('7');
  const dtH5 = findDt('5');
  const dtH9 = findDt('9');
  const dtMd = findDt('MD') ?? findDt(analysis.mdSignName);

  const hasRajaPair = (pairKey: string) => activeRaja.find((r) => r.pair.includes(pairKey));
  const akAmk = hasRajaPair('AK') && activeRaja.find((r) => r.pair.includes('AmK'));
  const akPk = activeRaja.find((r) => r.pair.includes('AK') && r.pair.includes('PK'));
  const amkDk = activeRaja.find((r) => r.pair.includes('AmK') && r.pair.includes('DK'));

  const buildAspect = (cfg: {
    id: JaiminiLifeAspectId;
    title: string;
    domainTag: string;
    score: number;
    headline: string;
    detailedReading: string;
    keyFactors: Array<{ label: string; detail: string }>;
    practicalGuidance: string;
    classicalBasis: string;
  }): JaiminiLifeAspectPrediction => ({
    ...cfg,
    score: clampScore(cfg.score),
    ...scoreToVerdict(clampScore(cfg.score)),
  });

  // 1. Career
  const amk = findKaraka('AmK');
  const a10 = findArudha('A10');
  const kl10 = findKlHouse(10);
  const careerScore =
    50 +
    (amk ? 18 : 0) +
    (akAmk ? 16 : 0) +
    (dtH10?.confirmed ? 14 : 0) +
    (a10 ? 8 : 0) +
    (argalaMd?.netVerdict === 'Unobstructed Support' || argalaMd?.netVerdict === 'Net Supportive' ? 6 : 0) +
    (argalaMd?.netVerdict === 'Obstructed' ? -8 : 0);

  // 2. Wealth
  const al11 = findInsight('11th from AL') ?? findInsight('AL+11');
  const al12 = findInsight('12th from AL') ?? findInsight('AL+12');
  const a2 = findArudha('A2');
  const a11 = findArudha('A11');
  const wealthScore =
    50 +
    (al11?.tone === 'supportive' ? 16 : al11 ? 6 : 0) +
    (al12?.tone === 'watchful' ? -10 : al12?.tone === 'supportive' ? 6 : 0) +
    (a2 || a11 ? 10 : 0) +
    (amkDk ? 10 : 0) +
    (argalaAl?.netVerdict === 'Unobstructed Support' || argalaAl?.netVerdict === 'Net Supportive' ? 8 : 0);

  // 3. Marriage
  const dk = findKaraka('DK');
  const ul = findArudha('UL');
  const a7 = findArudha('A7');
  const ul2 = findInsight('2nd from UL') ?? findInsight('UL+2');
  const marriageScore =
    50 +
    (dk ? 16 : 0) +
    (ul ? 10 : 0) +
    (a7 ? 6 : 0) +
    (dtH7?.confirmed ? 14 : 0) +
    (amkDk ? 10 : 0) +
    (ul2?.tone === 'supportive' ? 8 : ul2?.tone === 'watchful' ? -8 : 0);

  // 4. Children, Creativity & Education
  const pk = findKaraka('PK');
  const a5 = findArudha('A5');
  const kl5 = findKlHouse(5);
  const childScore =
    50 +
    (pk ? 16 : 0) +
    (akPk ? 14 : 0) +
    (a5 ? 8 : 0) +
    (dtH5?.confirmed ? 14 : 0) +
    (kl5?.planetsD9.some((p) => NATURAL_BENEFICS.has(p)) ? 6 : 0);

  // 5. Home & Property
  const mk = findKaraka('MK');
  const a4 = findArudha('A4');
  const homeScore =
    52 +
    (mk ? 16 : 0) +
    (a4 ? 10 : 0) +
    (argalaMd?.netVerdict === 'Unobstructed Support' || argalaMd?.netVerdict === 'Net Supportive' ? 8 : 0) +
    (dtMd?.confirmed ? 6 : 0);

  // 6. Health & Obstacles
  const gk = findKaraka('GK');
  const gkNote = analysis.rajayogaNotes.find((n) => n.startsWith('Gnatikaraka'));
  const a6 = findArudha('A6');
  const healthScore =
    66 +
    (gk ? -14 : 0) +
    (gkNote ? -8 : 0) +
    (a6 ? -6 : 0) +
    (argalaMd?.netVerdict === 'Obstructed' ? -6 : 0) +
    (dtMd?.confirmed && !gk ? 6 : 0);

  // 7. Fortune, Travel & Mentors
  const bk = findKaraka('BK');
  const pik = findKaraka('PiK');
  const a9 = findArudha('A9');
  const kl9 = findKlHouse(9);
  const fortuneScore =
    50 +
    (bk ? 14 : 0) +
    (pik ? 8 : 0) +
    (a9 ? 10 : 0) +
    (dtH9?.confirmed ? 14 : 0) +
    (kl9?.planetsD9.some((p) => NATURAL_BENEFICS.has(p)) ? 6 : 0);

  // 8. Spirituality & Purpose
  const ak = findKaraka('AK');
  const klActive = analysis.karakamsaReadout?.activatedByDasha ?? false;
  const kl12 = findKlHouse(12);
  const spiritScore =
    54 +
    (ak ? 16 : 0) +
    (klActive ? 14 : 0) +
    (kl12 && kl12.planetsD9.length > 0 ? 8 : 0) +
    (activeRaja.length > 0 ? 6 : 0);

  return applyClassicalExtrasToPredictions([
    buildAspect({
      id: 'career',
      title: 'Career, Vocation & Authority',
      domainTag: `${amk ? `AmK ${amk.planet}` : 'Amatyakaraka'}${a10 ? ' · A10 Live' : ''}`,
      score: careerScore,
      headline: dtH10?.confirmed
        ? `Double Transit confirms the 10th house during ${mdLabel} — active window for visible career milestones.`
        : amk || akAmk
          ? `Amatyakaraka ${amk?.planet ?? ''} is triggered under ${mdLabel}, bringing focus to authority, role clarity, and advisory stature.`
          : `Career progresses steadily through ${analysis.mdSignName} (${analysis.mdSignLord}) without sudden forcing triggers on ${transitDate}.`,
      detailedReading:
        `Under ${mdLabel}, ${amk ? `Amatyakaraka ${amk.planet} connects directly (${amk.relation})` : 'Amatyakaraka operates in the background while the Mahadasha lord guides execution'}. ` +
        `${akAmk ? `Jaimini Raja Yoga (${akAmk.pair}: ${akAmk.planets.join(' + ')}) is actively triggered right now, elevating institutional credibility and leadership reach. ` : ''}` +
        `${a10 ? `Rajya Pada (A10) ties into this period (${a10.relation}), making professional perception unusually responsive to visible deliverables. ` : ''}` +
        `${dtH10 ? `K.N. Rao Double Transit on H10 is ${dtH10.confirmed ? 'CONFIRMED' : 'partial'} (Jupiter: ${dtH10.jupiterLink}; Saturn: ${dtH10.saturnLink}). ` : ''}` +
        `${kl10 ? `From Karakamsha, the 10th house (${kl10.signName}) favors ${kl10.theme}.` : ''}`,
      keyFactors: [
        { label: 'Active AmK', detail: amk ? `${amk.planet} (${amk.relation})` : 'Background in this window' },
        { label: 'Raja Yoga', detail: akAmk ? `${akAmk.pair} active (${akAmk.connectionType})` : 'No active AK+AmK trigger' },
        { label: 'Double Transit (H10)', detail: dtH10 ? (dtH10.confirmed ? 'Confirmed' : 'Partial / Pending') : 'Not highlighted' },
        { label: 'MD Argala', detail: argalaMd ? argalaMd.netVerdict : 'Quiet' },
        ...(argalaA10 ? [{ label: 'A10 Argala', detail: argalaA10.netVerdict }] : []),
      ],
      practicalGuidance: dtH10?.confirmed
        ? 'Present proposals, seek role expansion, or lock key agreements while Jupiter and Saturn jointly confirm H10.'
        : 'Invest in reliable execution, mentorship, and positioning so your next confirmed career transit converts smoothly.',
      classicalBasis: 'Jaimini Sutras Ch. 1 & K.N. Rao Double Transit (AmK, A10, AK–AmK)',
    }),
    buildAspect({
      id: 'wealth',
      title: 'Wealth, Assets & Income Flow',
      domainTag: `${al11 ? al11.code : a2 || a11 ? 'A2/A11' : 'AL Flow'}`,
      score: wealthScore,
      headline:
        al11?.tone === 'supportive'
          ? `11th from Arudha Lagna (${al11.signName}) is supportive, reinforcing income flow and network-backed gains.`
          : al12?.tone === 'watchful'
            ? `12th from Arudha Lagna (${al12.signName}) urges disciplined spending and careful protection of reserves.`
            : `Material flow moves steadily through ${analysis.mdSignName} with emphasis on compounding and prudent commitments.`,
      detailedReading:
        `${al11 ? `${al11.code} (${al11.signName}): ${al11.impact} ` : ''}` +
        `${al12 ? `${al12.code} (${al12.signName}): ${al12.impact} ` : ''}` +
        `${a2 ? `Dhana Pada (A2) engages this window (${a2.relation}), spotlighting liquid resources and family wealth. ` : ''}` +
        `${a11 ? `Labha Pada (A11) engages (${a11.relation}), helping convert relationships and projects into recurring gains. ` : ''}` +
        `${argalaAl ? `Argala on Arudha Lagna reads ${argalaAl.netVerdict} (${argalaAl.summaryLine}).` : 'Review large capital commitments against cash-flow buffers.'}`,
      keyFactors: [
        { label: '11th from AL', detail: al11 ? `${al11.signName} · ${al11.tone}` : 'See Arudha details below' },
        { label: '12th from AL', detail: al12 ? `${al12.signName} · ${al12.tone}` : 'No acute drain flagged' },
        { label: 'AL Argala', detail: argalaAl ? argalaAl.netVerdict : 'Quiet' },
        { label: 'Commercial Yoga', detail: amkDk ? `${amkDk.pair} active` : 'Standard trade momentum' },
      ],
      practicalGuidance:
        al12?.tone === 'watchful'
          ? 'Delay speculative outlays and tighten recurring expenses until cash-flow pressure eases.'
          : 'Convert active income streams into durable, low-friction assets rather than letting gains scatter.',
      classicalBasis: 'Jaimini Sutras 1.3 (11th/12th from AL, A2, A11 & Argala)',
    }),
    buildAspect({
      id: 'marriage',
      title: 'Marriage, Love & Partnerships',
      domainTag: `${dk ? `DK ${dk.planet}` : 'Darakaraka'}${ul ? ' · UL Live' : ''}`,
      score: marriageScore,
      headline: dtH7?.confirmed
        ? `Double Transit confirms H7 — an elevated window for commitment, reconciliation, or key partner agreements.`
        : dk || ul
          ? `Darakaraka ${dk?.planet ?? ''} / Upapada Lagna are engaged during ${mdLabel}, bringing relational themes to the forefront.`
          : `Relationships follow a steady background rhythm with emphasis on everyday dependability.`,
      detailedReading:
        `${dk ? `Darakaraka ${dk.planet} is active (${dk.relation}), highlighting spouse dynamics, public alliances, and one-on-one commitments. ` : 'Darakaraka is not directly triggered on the active dasha signs, keeping relationship shifts quieter. '}` +
        `${ul ? `Upapada Lagna (UL) engages (${ul.relation}), pulling marriage or long-term domestic commitments into focus. ` : ''}` +
        `${ul2 ? `${ul2.code} (${ul2.signName}): ${ul2.impact} ` : ''}` +
        `${dtH7 ? `Double Transit on H7 is ${dtH7.confirmed ? 'CONFIRMED' : 'partial'} (Jupiter: ${dtH7.jupiterLink}; Saturn: ${dtH7.saturnLink}).` : ''}`,
      keyFactors: [
        { label: 'Active DK', detail: dk ? `${dk.planet} (${dk.relation})` : 'Background' },
        { label: 'UL / A7 Links', detail: [ul && `UL (${ul.relation})`, a7 && `A7 (${a7.relation})`].filter(Boolean).join(' · ') || 'Indirect' },
        { label: '2nd from UL', detail: ul2 ? `${ul2.signName} · ${ul2.tone}` : 'Steady' },
        { label: 'Double Transit (H7)', detail: dtH7 ? (dtH7.confirmed ? 'Confirmed' : 'Partial / Pending') : 'Not highlighted' },
        ...(argalaUl ? [{ label: 'UL Argala', detail: argalaUl.netVerdict }] : []),
      ],
      practicalGuidance:
        ul2?.tone === 'watchful'
          ? 'Keep communication gentle and concrete; handle practical expectations before disagreements compound.'
          : 'Prioritize quality time and clear commitments—alliances formed or deepened now have stronger staying power.',
      classicalBasis: 'Jaimini Sutras 1.4 (DK, UL, 2nd from UL, A7 & Double Transit)',
    }),
    buildAspect({
      id: 'children_education',
      title: 'Children, Creativity & Education',
      domainTag: `${pk ? `PK ${pk.planet}` : 'Putrakaraka'}${a5 ? ' · A5 Live' : ''}`,
      score: childScore,
      headline: dtH5?.confirmed
        ? `Double Transit activates the 5th house — auspicious for children's milestones, creative launches, or study breakthroughs.`
        : pk || akPk
          ? `Putrakaraka ${pk?.planet ?? ''} is active during ${mdLabel}, fueling intellect, mentorship, and legacy projects.`
          : `Creative and educational pursuits reward steady, structured effort during this window.`,
      detailedReading:
        `${pk ? `Putrakaraka ${pk.planet} connects directly (${pk.relation}), activating children, strategic intelligence, advisory work, and authorship. ` : ''}` +
        `${akPk ? `The AK–PK Raja Yoga (${akPk.planets.join(' + ')}) is live, supporting intellectual recognition and meaningful legacy creation. ` : ''}` +
        `${a5 ? `Mantra Pada (A5) enters view (${a5.relation}), bringing attention to exams, study credentials, or creative outputs. ` : ''}` +
        `${dtH5 ? `Double Transit on H5 is ${dtH5.confirmed ? 'CONFIRMED' : 'partial'} (Jupiter: ${dtH5.jupiterLink}; Saturn: ${dtH5.saturnLink}). ` : ''}` +
        `${kl5 ? `From Karakamsha, 5th house ${kl5.signName} supports ${kl5.theme}.` : ''}`,
      keyFactors: [
        { label: 'Active PK', detail: pk ? `${pk.planet} (${pk.relation})` : 'Background' },
        { label: 'AK–PK Yoga', detail: akPk ? `${akPk.pair} active` : 'Standby' },
        { label: 'Double Transit (H5)', detail: dtH5 ? (dtH5.confirmed ? 'Confirmed' : 'Partial / Pending') : 'Not highlighted' },
        { label: 'KL-5 Theme', detail: kl5 ? kl5.signName : 'See Karakamsha window' },
      ],
      practicalGuidance: 'Schedule high-focus learning, creative milestones, or important family discussions around supportive transits.',
      classicalBasis: 'Jaimini Sutras 1.2 (PK, A5, AK–PK Yoga & KL-5)',
    }),
    buildAspect({
      id: 'home_property',
      title: 'Home, Property & Inner Peace',
      domainTag: `${mk ? `MK ${mk.planet}` : 'Matrikaraka'}${a4 ? ' · A4 Live' : ''}`,
      score: homeScore,
      headline: mk || a4
        ? `Domestic foundations, family care, and property decisions come forward under ${mdLabel}.`
        : `Home and inner stability remain calm and manageable with steady maintenance.`,
      detailedReading:
        `${mk ? `Matrikaraka ${mk.planet} is directly engaged (${mk.relation}), drawing attention to home environment, mother's wellbeing, vehicles, and emotional peace. ` : 'Matrikaraka remains quieter during this period, favoring continuity at home. '}` +
        `${a4 ? `Sukha Pada (A4) activates (${a4.relation}), making renovations, relocation planning, or real estate evaluation more tangible. ` : ''}` +
        `${argalaMd ? `Overall primary Argala on the active MD sign (${analysis.mdSignName}) reads ${argalaMd.netVerdict}.` : ''}`,
      keyFactors: [
        { label: 'Active MK', detail: mk ? `${mk.planet} (${mk.relation})` : 'Background' },
        { label: 'Sukha Pada (A4)', detail: a4 ? a4.relation : 'Quiet' },
        { label: 'MD Argala', detail: argalaMd ? argalaMd.netVerdict : 'Quiet' },
      ],
      practicalGuidance: 'Verify paperwork and timelines thoroughly before committing to major property or relocation moves.',
      classicalBasis: 'Jaimini Sutras 1.1 & BPHS Ch. 30–31 (MK, A4 & 4th Argala)',
    }),
    buildAspect({
      id: 'health_obstacles',
      title: 'Health, Obstacles & Competition',
      domainTag: `${gk ? `GK ${gk.planet}` : 'Gnatikaraka'}${a6 ? ' · A6 Live' : ''}`,
      score: healthScore,
      headline:
        gk || gkNote
          ? `Gnatikaraka ${gk?.planet ?? ''} is active — favor disciplined recovery, preventive care, and calm conflict management.`
          : `Vitality and obstacle load stay relatively balanced under ${mdLabel}.`,
      detailedReading:
        `${gk ? `Gnatikaraka ${gk.planet} connects directly (${gk.relation}), calling for extra mindfulness around ${PLANET_HEALTH_FOCUS[gk.planet]}, legal/administrative details, and workplace friction. ` : 'Gnatikaraka is not directly pressing on the active dasha signs, keeping acute friction lower. '}` +
        `${gkNote ? `${gkNote} ` : ''}` +
        `${a6 ? `Roga Pada (A6) is engaged (${a6.relation}), highlighting daily health routines, service duties, and competitive discipline.` : ''}`,
      keyFactors: [
        { label: 'Active GK', detail: gk ? `${gk.planet} (${gk.relation})` : 'Not directly triggered' },
        { label: 'GK Advisory', detail: gkNote ? 'Active caution flagged' : 'Clear' },
        { label: 'Roga Pada (A6)', detail: a6 ? a6.relation : 'Quiet' },
      ],
      practicalGuidance: gk
        ? `Prioritize sleep, steady check-ups, and ${PLANET_HEALTH_FOCUS[gk.planet]}.`
        : 'Maintain consistent fitness and preventive routines to keep energy reserves high.',
      classicalBasis: 'Jaimini Sutras 1.1 (GK, A6 & Obstacle Mitigation)',
    }),
    buildAspect({
      id: 'fortune_travel',
      title: 'Fortune, Travel & Mentors',
      domainTag: `${bk ? `BK ${bk.planet}` : 'Bhratrikaraka'}${a9 ? ' · A9 Live' : ''}`,
      score: fortuneScore,
      headline: dtH9?.confirmed
        ? `Double Transit confirms H9 — favorable timing for long-distance travel, mentors, and fortunate breakthroughs.`
        : bk || a9
          ? `Guidance, travel, or institutional backing receives meaningful focus during ${mdLabel}.`
          : `Fortune builds quietly through steady preparation and trusted advice.`,
      detailedReading:
        `${bk ? `Bhratrikaraka ${bk.planet} is active (${bk.relation}), uplifting courage, mentors, siblings, and principled decision-making. ` : ''}` +
        `${pik ? `Pitrikaraka ${pik.planet} (${pik.relation}) draws lineage, senior leadership, or institutional ties into focus. ` : ''}` +
        `${a9 ? `Bhagya Pada (A9) connects directly (${a9.relation}), opening pathways through higher learning, publishing, or travel. ` : ''}` +
        `${dtH9 ? `Double Transit on H9 is ${dtH9.confirmed ? 'CONFIRMED' : 'partial'} (Jupiter: ${dtH9.jupiterLink}; Saturn: ${dtH9.saturnLink}). ` : ''}` +
        `${kl9 ? `From Karakamsha, 9th house ${kl9.signName} emphasizes ${kl9.theme}.` : ''}`,
      keyFactors: [
        { label: 'Active BK / PiK', detail: [bk && `BK ${bk.planet}`, pik && `PiK ${pik.planet}`].filter(Boolean).join(' · ') || 'Background' },
        { label: 'Bhagya Pada (A9)', detail: a9 ? a9.relation : 'Quiet' },
        { label: 'Double Transit (H9)', detail: dtH9 ? (dtH9.confirmed ? 'Confirmed' : 'Partial / Pending') : 'Not highlighted' },
      ],
      practicalGuidance: 'Seek counsel from experienced mentors and act on travel or learning opportunities that widen long-term horizons.',
      classicalBasis: 'Jaimini Sutras 1.2 & K.N. Rao Double Transit (BK, A9 & KL-9)',
    }),
    buildAspect({
      id: 'spirituality',
      title: 'Spirituality, Purpose & Inner Path',
      domainTag: `${activeCodes.has('AK') ? `AK ${ak?.planet}` : 'Karakamsha'}${klActive ? ' · KL Active' : ''}`,
      score: spiritScore,
      headline: klActive
        ? `Karakamsha (D-9) is Dasha-activated — a formative chapter for core purpose, integrity, and inner practice.`
        : ak
          ? `Atmakaraka ${ak.planet} connects with ${mdLabel}, nudging authentic choices over surface expectations.`
          : `Inner direction remains a steady compass while outer duties take center stage.`,
      detailedReading:
        `${ak ? `Atmakaraka ${ak.planet} is active (${ak.relation}), putting personal integrity, soul direction, and long-term meaning at the center of major decisions. ` : 'Atmakaraka works quietly in the background, reinforcing authenticity over time. '}` +
        `${analysis.karakamsaReadout ? `Your Karakamsha sits in ${analysis.karakamsaReadout.karakamsaSignName} (D-1 H${analysis.karakamsaReadout.karakamsaHouseInD1}), currently ${klActive ? 'actively triggered by the running Dasha' : 'serving as a steady background compass'}. ` : ''}` +
        `${kl12 ? `The 12th from Swamsha (${kl12.signName}${kl12.planetsD9.length ? ` · ${kl12.planetsD9.join(', ')}` : ''}) highlights ${kl12.theme}.` : ''}`,
      keyFactors: [
        { label: 'Active AK', detail: ak ? `${ak.planet} (${ak.relation})` : 'Background' },
        { label: 'Karakamsha Status', detail: klActive ? 'Dasha-Activated' : 'Background Compass' },
        { label: 'KL-12 (Spiritual)', detail: kl12 ? `${kl12.signName} · ${formatPlanetsList(kl12.planetsD9, 'Empty')}` : 'See Karakamsha window' },
        ...(argalaKl ? [{ label: 'KL Argala', detail: argalaKl.netVerdict }] : []),
      ],
      practicalGuidance: 'Set aside consistent quiet reflection time to align outward goals with your deepest values.',
      classicalBasis: 'Jaimini Sutras 1.2.72–79 (AK, Karakamsha & 12th from Swamsha)',
    }),
  ], extras);
}
