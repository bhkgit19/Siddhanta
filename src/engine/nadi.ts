import type {
  AscendantInfo,
  BhriguBinduInfo,
  BnnJupiterProgressionRow,
  NadiBhriguResult,
  NadiCombinationRule,
  NadiDirectionalTrine,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';
import {
  SIGNS,
  formatDms,
  getNakshatraInfo,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import { computeBnnNatalStructure } from './bnnRules.ts';

/**
 * Bhrigu Nandi Nadi (R.G. Rao lineage) Natural Karaka assignments.
 */
const BNN_KARAKA_ROLE: Record<PlanetId, string> = {
  Sun: 'Father, Soul, Authority & Government',
  Moon: 'Mother, Mind, Travel & Public Flow',
  Mars: 'Courage, Siblings, Land & Husband (female chart)',
  Mercury: 'Intellect, Education, Commerce & Friends',
  Jupiter: 'Jeeva Karaka (Native / Life Force), Wisdom & Children',
  Venus: 'Wealth, Luxury, Vehicles & Wife (male chart)',
  Saturn: 'Karma Karaka (Profession), Discipline & Longevity',
  Rahu: 'Amplification, Foreign Ties & Unconventional Desires',
  Ketu: 'Detachment, Moksha, Roots & Technical Depth',
};

/**
 * Directional Trine definitions per Bhrigu Nandi Nadi (1-5-9 signs share direction).
 */
const DIRECTIONAL_TRINES: Array<{
  direction: NadiDirectionalTrine['direction'];
  signIndices: [number, number, number];
}> = [
  { direction: 'East (Fire)', signIndices: [0, 4, 8] }, // Aries, Leo, Sagittarius
  { direction: 'South (Earth)', signIndices: [1, 5, 9] }, // Taurus, Virgo, Capricorn
  { direction: 'West (Air)', signIndices: [2, 6, 10] }, // Gemini, Libra, Aquarius
  { direction: 'North (Water)', signIndices: [3, 7, 11] }, // Cancer, Scorpio, Pisces
];

/**
 * Sample of authentic classical Chandra Kala Nadi / Deva Keralam D-150 Nadiamsha names
 * (the 150 Nadiamshas cycle systematically per Deva Keralam — Vol. I).
 */
const NADIAMSHA_CLASSICAL_NAMES = [
  'Vasudha', 'Vaishnavi', 'Brahmi', 'Kalakuta', 'Sankari',
  'Sudhakara', 'Sama', 'Saumya', 'Sura', 'Maya',
  'Manohara', 'Madhavi', 'Manjuswana', 'Ghora', 'Kumbhini',
  'Kutila', 'Prabha', 'Para', 'Payaswini', 'Mala',
  'Jagati', 'Jarjhara', 'Dhruva', 'Musala', 'Mudgara',
  'Pasa', 'Champak', 'Damini', 'Mahi', 'Kalusha',
  'Kamala', 'Kanta', 'Kala', 'Karikara', 'Kshama',
  'Durdhara', 'Durbhaga', 'Viswa', 'Visirna', 'Vikala',
  'Avila', 'Vibhrama', 'Sukhada', 'Snigdha', 'Sodari',
  'Surasundari', 'Amritaprasini', 'Karala', 'Kamadruk', 'Kala',
  'Viraprasu', 'Sangara', 'Sadhwi', 'Suri', 'Saraswati',
  'Nirmala', 'Nira', 'Nidra', 'Kundalini', 'Kala',
  'Pankaja', 'Parama', 'Pavana', 'Sitala', 'Pankila',
  'Patala', 'Gahana', 'Vahni', 'Vayu', 'Varuna',
  'Kinnari', 'Kala', 'Kala-Ratri', 'Chitra', 'Chitralekha',
];

function computeNadiamshaInfo(longitude: number): { number: number; name: string } {
  const norm = normalizeDegrees(longitude);
  const signIdx = Math.floor(norm / 30) % 12;
  const degInSign = norm % 30;
  // Each Nadiamsha = 0.2° (12 arcminutes) -> 1..150 within a sign
  const rawPart = Math.min(150, Math.floor(degInSign / 0.2) + 1);
  const mod = signIdx % 3; // 0 = Movable (1..150), 1 = Fixed (150..1), 2 = Dual (76..150 then 1..75)

  let nadiNumber: number;
  if (mod === 0) {
    nadiNumber = rawPart;
  } else if (mod === 1) {
    nadiNumber = 151 - rawPart;
  } else {
    nadiNumber = ((rawPart + 74) % 150) + 1;
  }

  const baseName = NADIAMSHA_CLASSICAL_NAMES[(nadiNumber - 1) % NADIAMSHA_CLASSICAL_NAMES.length];
  const halfTag = nadiNumber <= 75 ? 'Purva' : 'Uttara';
  return {
    number: nadiNumber,
    name: `${baseName} (${halfTag} #${nadiNumber})`,
  };
}

function getTrineSignSet(signIndex: number): Set<number> {
  return new Set([signIndex, (signIndex + 4) % 12, (signIndex + 8) % 12]);
}

function describeBnnPair(p1: PlanetId, p2: PlanetId): string {
  const pair = [p1, p2].sort().join('+');
  const map: Record<string, string> = {
    'Jupiter+Saturn': 'Dharma-Karmadhipati Nadi link: steady career honor, mentorship, and ethical professional authority.',
    'Jupiter+Venus': 'Wealth, counsel, and comfort through wisdom, teaching, finance, or creative diplomacy.',
    'Jupiter+Mars': 'Energetic leadership, technical enterprise, administrative vigor, and protective conviction.',
    'Jupiter+Mercury': 'High analytical intellect, scholarship, advisory eloquence, and commercial acumen.',
    'Jupiter+Moon': 'Public goodwill, travel, emotional clarity, and reputation in nurturing or civic roles.',
    'Jupiter+Sun': 'Nobility, institutional patronage, leadership stature, and clarity of purpose.',
    'Jupiter+Rahu': 'Guru-Chandal Nadi expansion: unconventional breadth, foreign networks, or bold ambition requiring grounded ethics.',
    'Jupiter+Ketu': 'Spiritual inquiry, philosophical detachment, research depth, and traditional wisdom.',
    'Saturn+Venus': 'Structured wealth accumulation, luxury through patience, real estate/arts/design permanence.',
    'Mars+Saturn': 'High-friction endurance: engineering, execution under pressure, or conflict requiring disciplined outlets.',
    'Mercury+Saturn': 'Precision craft, accounting, writing, software/systems, and patient intellectual mastery.',
    'Moon+Saturn': 'Seriousness of mind, resilience after early hesitation, structured public service or travel.',
    'Saturn+Sun': 'Authority forged through responsibility; occasional tension with elders/superiors before maturity.',
    'Rahu+Saturn': 'Ambitious, unconventional, or foreign-linked career arcs with sudden scale shifts.',
    'Ketu+Saturn': 'Technical specialization, investigative work, or periodic detachment from routine employment.',
    'Mars+Venus': 'Passion, artistic drive, enterprise in design/real estate, and dynamic relational energy.',
    'Mercury+Venus': 'Articulate charm, business diplomacy, aesthetics, and financial intelligence.',
    'Moon+Venus': 'Refined taste, hospitality, emotional warmth, and artistic or domestic comfort.',
    'Sun+Venus': 'Visibility, charisma, cultural refinement, and prestige-oriented relationships.',
    'Mars+Mercury': 'Sharp debate, engineering logic, tactical agility, and quick decision-making.',
    'Moon+Sun': 'Close alignment of inner temperament and outer purpose; strong personal magnetism.',
  };
  return (
    map[pair] ??
    `${p1} and ${p2} blend ${BNN_KARAKA_ROLE[p1].split(',')[0].toLowerCase()} with ${BNN_KARAKA_ROLE[p2].split(',')[0].toLowerCase()} across the same directional axis.`
  );
}

/**
 * Compute complete lineage-labeled Phase 4 Nadi & Bhrigu analysis:
 * - Bhrigu Nandi Nadi (R.G. Rao): Directional Trines, Degree-Ordered Karaka Combinations, 12-Year Jupiter Progression
 * - Bhrigu Bindu (Classical Bhrigu / K.N. Rao): Rahu->Moon Midpoint
 * - Bhrigu Saral Paddhati (BSP oral/Saptarishis lineage): Age-Triggered House Implementations
 * - Dhruva Nadi & Chandra Kala Nadi (Deva Keralam): D-150 Nadiamsha # & Classical Rules
 */
export function computeNadiBhriguAnalysis(
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
): NadiBhriguResult {
  const planetMap = new Map<PlanetId, PlanetPosition>();
  for (const p of planets) planetMap.set(p.id, p);

  // 1. BNN Directional Trines (East / South / West / North), sorted by degree within sign (BNN sequence rule)
  const bnnDirectionalTrines: NadiDirectionalTrine[] = DIRECTIONAL_TRINES.map((trine) => {
    const occupants = planets
      .filter((p) => trine.signIndices.includes(p.signIndex))
      .sort((a, b) => a.degreeInSign - b.degreeInSign);

    let combinationSummary = 'No natal planets occupy this directional trine.';
    if (occupants.length === 1) {
      const only = occupants[0];
      combinationSummary = `${only.id} stands solo in the ${trine.direction} trine (${only.signName} ${only.degreeFormatted}), expressing ${BNN_KARAKA_ROLE[only.id].toLowerCase()} cleanly.`;
    } else if (occupants.length >= 2) {
      const seq = occupants.map((o) => `${o.id} (${o.degreeFormatted})`).join(' → ');
      combinationSummary = `Degree sequence ${seq}: ${describeBnnPair(occupants[0].id, occupants[1].id)}`;
    }

    return {
      direction: trine.direction,
      signs: trine.signIndices.map((s) => SIGNS[s].english),
      planets: occupants.map((p) => ({
        id: p.id,
        signName: p.signName,
        degreeFormatted: p.degreeFormatted,
        karakaRole: BNN_KARAKA_ROLE[p.id],
      })),
      combinationSummary,
      lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
    };
  });

  // 2. BNN Key Karaka Combinations (Trine 1-5-9, Next 2nd, Opposite 7th for Jeeva Jupiter, Karma Saturn, Wealth Venus)
  const bnnCombinations: NadiCombinationRule[] = [];
  const focalKarakas: Array<{ id: PlanetId; label: string }> = [
    { id: 'Jupiter', label: 'Jeeva Karaka' },
    { id: 'Saturn', label: 'Karma Karaka' },
    { id: 'Venus', label: 'Lakshmi Karaka' },
    { id: 'Mercury', label: 'Vidya Karaka' },
  ];

  for (const focal of focalKarakas) {
    const fp = planetMap.get(focal.id);
    if (!fp) continue;
    const trineSet = getTrineSignSet(fp.signIndex);
    const nextSign = (fp.signIndex + 1) % 12;
    const oppSign = (fp.signIndex + 6) % 12;

    const trinalPartners = planets.filter((p) => p.id !== focal.id && trineSet.has(p.signIndex));
    const nextPartners = planets.filter((p) => p.id !== focal.id && p.signIndex === nextSign);
    const oppPartners = planets.filter((p) => p.id !== focal.id && p.signIndex === oppSign);

    if (trinalPartners.length > 0) {
      const lead = trinalPartners[0];
      bnnCombinations.push({
        id: `bnn-trine-${focal.id.toLowerCase()}`,
        title: `${focal.id} (${focal.label}) Trine ${trinalPartners.map((p) => p.id).join(' + ')}`,
        lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
        planets: [focal.id, ...trinalPartners.map((p) => p.id)],
        triggerDetail: `${focal.id} in ${fp.signName} shares directional trine (1/5/9) with ${trinalPartners.map((p) => `${p.id} in ${p.signName}`).join(', ')}`,
        effectSummary: describeBnnPair(focal.id, lead.id),
        confidenceNote: 'Primary BNN 1-5-9 directional link (highest weight in BNN).',
        citation: 'Bhrigu Nandi Nadi (R.G. Rao) — Directional Trine Principles',
      });
    } else if (nextPartners.length > 0 || oppPartners.length > 0) {
      const partner = nextPartners[0] ?? oppPartners[0];
      const relLabel = nextPartners.length > 0 ? '2nd-sign (Forward Support)' : '7th-sign (Opposite Axis)';
      bnnCombinations.push({
        id: `bnn-axis-${focal.id.toLowerCase()}`,
        title: `${focal.id} Linked via ${relLabel} to ${partner.id}`,
        lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
        planets: [focal.id, partner.id],
        triggerDetail: `${focal.id} (${fp.signName}) connects to ${partner.id} (${partner.signName}) via ${relLabel}`,
        effectSummary: describeBnnPair(focal.id, partner.id),
        confidenceNote: 'Secondary BNN 2nd/7th axis link.',
        citation: 'Bhrigu Nandi Nadi (R.G. Rao) — 2nd & 7th House Links',
      });
    }
  }

  // 3. BNN 12-Year Jupiter Progression (1 sign per year from Natal Jupiter's sign, cycling 1..84)
  const jupiterPos = planetMap.get('Jupiter')!;
  const jupiterProgression: BnnJupiterProgressionRow[] = [];
  for (let step = 0; step < 12; step++) {
    const signIndex = (jupiterPos.signIndex + step) % 12;
    const ages = [1, 13, 25, 37, 49, 61, 73].map((base) => base + step);
    const trineSet = getTrineSignSet(signIndex);
    const adjSet = new Set([(signIndex + 1) % 12, (signIndex + 6) % 12]);

    const trinalNatal = planets.filter((p) => trineSet.has(p.signIndex)).map((p) => p.id);
    const adjNatal = planets
      .filter((p) => !trineSet.has(p.signIndex) && adjSet.has(p.signIndex))
      .map((p) => p.id);

    const hFromLagna = getWholeSignHouse(signIndex, ascendant.signIndex);
    const themeSummary =
      trinalNatal.length > 0
        ? `Progressed Jupiter in ${SIGNS[signIndex].english} (H${hFromLagna}) directly activates trinal ${trinalNatal.join(', ')}—notable life developments around those karakas.`
        : adjNatal.length > 0
          ? `Progressed Jupiter in ${SIGNS[signIndex].english} (H${hFromLagna}) stimulates ${adjNatal.join(', ')} via 2nd/7th axis.`
          : `Progressed Jupiter transits quiet ${SIGNS[signIndex].english} (H${hFromLagna})—consolidation phase focused on house ${hFromLagna} matters.`;

    jupiterProgression.push({
      ageRange: ages.map((a) => `${a}`).join(', '),
      ages,
      signIndex,
      signName: SIGNS[signIndex].english,
      houseFromNatalLagna: hFromLagna,
      trinalNatalPlanets: trinalNatal,
      adjacentNatalPlanets: adjNatal,
      themeSummary,
    });
  }

  // 4. Bhrigu Bindu (BB): Exact Midpoint going zodiacally from Rahu -> Moon
  const rahuPos = planetMap.get('Rahu')!;
  const moonPos = planetMap.get('Moon')!;
  const arcRahuToMoon = normalizeDegrees(moonPos.longitude - rahuPos.longitude);
  const bbLon = normalizeDegrees(rahuPos.longitude + arcRahuToMoon / 2);
  const bbSignIndex = Math.floor(bbLon / 30) % 12;
  const bbNak = getNakshatraInfo(bbLon);
  const bbHouse = getWholeSignHouse(bbSignIndex, ascendant.signIndex);
  const bbOppSign = SIGNS[(bbSignIndex + 6) % 12].english;

  const bhriguBindu: BhriguBinduInfo = {
    longitude: Number(bbLon.toFixed(6)),
    signIndex: bbSignIndex,
    signName: SIGNS[bbSignIndex].english,
    degreeFormatted: formatDms(bbLon % 30).formatted,
    nakshatraName: bbNak.nakshatraName,
    pada: bbNak.pada,
    houseFromLagna: bbHouse,
    oppositeSignName: bbOppSign,
    methodNote: 'Zodiacal midpoint from Rahu to Moon: Rahu + ((Moon − Rahu) mod 360°) / 2.',
    transitActivationNote: `Major life inflection point when transiting Jupiter, Saturn, Rahu, or Ketu crosses ${SIGNS[bbSignIndex].english} ${formatDms(bbLon % 30).formatted} (H${bbHouse}) or opposes it from ${bbOppSign} (within ±3°).`,
    citation: 'Classical Bhrigu Tradition / K.N. Rao — Bhrigu Bindu (Destiny Point)',
  };

  // 5. Bhrigu Saral Paddhati (BSP — explicitly tagged as Saptarishis / modern oral research lineage)
  const bspRules: NadiCombinationRule[] = [];
  const satPos = planetMap.get('Saturn')!;
  const marsPos = planetMap.get('Mars')!;
  const venusPos = planetMap.get('Venus')!;
  const mercPos = planetMap.get('Mercury')!;

  const bspTemplates: Array<{
    id: string;
    planet: PlanetPosition;
    offsetFromPlanet: number;
    ages: string;
    title: string;
    effect: string;
    ruleRef: string;
  }> = [
    {
      id: 'bsp-saturn-10',
      planet: satPos,
      offsetFromPlanet: 10,
      ages: 'Age 22, 32 & 36',
      title: `BSP Saturn 10th-House Implementation (H${((satPos.wholeSignHouse - 1 + 9) % 12) + 1})`,
      effect: `Saturn in H${satPos.wholeSignHouse} implements karmic/career restructuring in the 10th house from itself (H${((satPos.wholeSignHouse - 1 + 9) % 12) + 1}) at ages 22, 32, and 36.`,
      ruleRef: 'BSP-1 (Saturn 10th from placement)',
    },
    {
      id: 'bsp-jupiter-5-9',
      planet: jupiterPos,
      offsetFromPlanet: 5,
      ages: 'Age 16, 22 & 32',
      title: `BSP Jupiter Trinal Blessing (H${((jupiterPos.wholeSignHouse - 1 + 4) % 12) + 1} & H${((jupiterPos.wholeSignHouse - 1 + 8) % 12) + 1})`,
      effect: `Jupiter in H${jupiterPos.wholeSignHouse} activates growth, learning, or auspicious openings in the 5th (H${((jupiterPos.wholeSignHouse - 1 + 4) % 12) + 1}) and 9th (H${((jupiterPos.wholeSignHouse - 1 + 8) % 12) + 1}) houses from itself during ages 16, 22, and 32.`,
      ruleRef: 'BSP-2 (Jupiter trinal implementation)',
    },
    {
      id: 'bsp-rahu-21-32',
      planet: rahuPos,
      offsetFromPlanet: 1,
      ages: 'Age 21, 32 & 42',
      title: `BSP Rahu Turning Point (H${rahuPos.wholeSignHouse} & H${((rahuPos.wholeSignHouse - 1 + 6) % 12) + 1})`,
      effect: `Rahu in H${rahuPos.wholeSignHouse} triggers abrupt shifts, foreign/unconventional exposure, or ambition surges across the H${rahuPos.wholeSignHouse}–H${((rahuPos.wholeSignHouse - 1 + 6) % 12) + 1} axis at ages 21, 32, and 42.`,
      ruleRef: 'BSP-3 (Rahu 21/32/42-year cycle)',
    },
    {
      id: 'bsp-mars-28',
      planet: marsPos,
      offsetFromPlanet: 4,
      ages: 'Age 28',
      title: `BSP Mars 28th-Year Activation (H${((marsPos.wholeSignHouse - 1 + 3) % 12) + 1})`,
      effect: `Mars in H${marsPos.wholeSignHouse} activates property, enterprise, or bold personal initiative in the 4th house from itself (H${((marsPos.wholeSignHouse - 1 + 3) % 12) + 1}) at age 28.`,
      ruleRef: 'BSP-4 (Mars 28th year)',
    },
    {
      id: 'bsp-venus-25',
      planet: venusPos,
      offsetFromPlanet: 7,
      ages: 'Age 25',
      title: `BSP Venus 25th-Year Activation (H${((venusPos.wholeSignHouse - 1 + 6) % 12) + 1})`,
      effect: `Venus in H${venusPos.wholeSignHouse} highlights alliances, material comforts, or artistic recognition in the 7th house from itself (H${((venusPos.wholeSignHouse - 1 + 6) % 12) + 1}) at age 25.`,
      ruleRef: 'BSP-5 (Venus 25th year)',
    },
    {
      id: 'bsp-mercury-17-34',
      planet: mercPos,
      offsetFromPlanet: 1,
      ages: 'Age 17 & 34',
      title: `BSP Mercury Academic/Trade Pivot (H${mercPos.wholeSignHouse})`,
      effect: `Mercury in H${mercPos.wholeSignHouse} implements communication, education, or commercial milestones in H${mercPos.wholeSignHouse} at ages 17 and 34.`,
      ruleRef: 'BSP-6 (Mercury 17/34th year)',
    },
  ];

  for (const item of bspTemplates) {
    bspRules.push({
      id: item.id,
      title: item.title,
      lineage: 'Bhrigu Saral Paddhati (Oral/Saptarishis)',
      planets: [item.planet.id],
      triggerDetail: `${item.ages} · Natal ${item.planet.id} in ${item.planet.signName} (H${item.planet.wholeSignHouse})`,
      effectSummary: item.effect,
      confidenceNote: 'Oral/research BSP rule — validate empirically against chart history before relying alone.',
      citation: `Bhrigu Saral Paddhati — ${item.ruleRef}`,
    });
  }

  // 6. Dhruva Nadi (Satyacharya) & Chandra Kala Nadi (Deva Keralam) — D-150 Nadiamshas & Classical Rules
  const sunPos = planetMap.get('Sun')!;
  const lagnaNadi = computeNadiamshaInfo(ascendant.longitude);
  const moonNadi = computeNadiamshaInfo(moonPos.longitude);
  const sunNadi = computeNadiamshaInfo(sunPos.longitude);

  const dhruvaRules: NadiCombinationRule[] = [];
  const lagnaLord = SIGNS[ascendant.signIndex].lord;
  const ninthLord = SIGNS[(ascendant.signIndex + 8) % 12].lord;
  const lagnaLordPos = planetMap.get(lagnaLord)!;
  const ninthLordPos = planetMap.get(ninthLord)!;

  const isKendraOrTrikona = (h: number) => [1, 4, 5, 7, 9, 10].includes(h);

  dhruvaRules.push({
    id: 'dhruva-lagna-nadiamsha',
    title: `Lagna Nadiamsha: ${lagnaNadi.name}`,
    lineage: 'Dhruva Nadi (Satyacharya)',
    planets: [lagnaLord],
    triggerDetail: `Ascendant ${ascendant.signName} ${ascendant.degreeFormatted} → D-150 #${lagnaNadi.number} · Lagna Lord ${lagnaLord} in H${lagnaLordPos.wholeSignHouse} (${lagnaLordPos.dignity})`,
    effectSummary: isKendraOrTrikona(lagnaLordPos.wholeSignHouse)
      ? `Lagna Lord ${lagnaLord} occupies angular/trinal H${lagnaLordPos.wholeSignHouse}, fortifying the ${lagnaNadi.name} Nadiamsha for steady personal stature and longevity.`
      : `Lagna Lord ${lagnaLord} sits in H${lagnaLordPos.wholeSignHouse} (${lagnaLordPos.dignity}); Nadiamsha ${lagnaNadi.name} manifests through self-reliant effort and periodic transitions.`,
    confidenceNote: 'Highly birth-time sensitive: each D-150 Nadiamsha spans only ~48 seconds of rising time.',
    citation: 'Dhruva Nadi (Satyacharya) & Deva Keralam — Nadiamsha Adhyaya',
  });

  const cknJupSatTrine = getTrineSignSet(jupiterPos.signIndex).has(satPos.signIndex);
  dhruvaRules.push({
    id: 'ckn-bhagya-lord',
    title: `Chandra Kala Nadi — 9th Lord (${ninthLord}) & Dharma Axis`,
    lineage: 'Chandra Kala Nadi (Deva Keralam)',
    planets: [ninthLord, lagnaLord],
    triggerDetail: `9th Lord ${ninthLord} in H${ninthLordPos.wholeSignHouse} (${ninthLordPos.dignity})${ninthLordPos.signIndex === lagnaLordPos.signIndex ? ' conjunct Lagna Lord' : ''}`,
    effectSummary: isKendraOrTrikona(ninthLordPos.wholeSignHouse)
      ? `Well-placed 9th lord ${ninthLord} in H${ninthLordPos.wholeSignHouse} promises timely fortune, respected mentors, and recovery from adversity during its dasha/transit.`
      : `9th lord ${ninthLord} in H${ninthLordPos.wholeSignHouse} indicates fortune earned outside one's birthplace or through disciplined perseverance.`,
    confidenceNote: 'Classical Deva Keralam bhagya-lord verification.',
    citation: 'Chandra Kala Nadi (Deva Keralam — Vol. I, Bhagya Yoga)',
  });

  if (cknJupSatTrine) {
    dhruvaRules.push({
      id: 'ckn-jup-sat-trine',
      title: 'Chandra Kala Nadi — Jupiter–Saturn Mutual Trine (Karma-Jeeva Yoga)',
      lineage: 'Chandra Kala Nadi (Deva Keralam)',
      planets: ['Jupiter', 'Saturn'],
      triggerDetail: `Jupiter (${jupiterPos.signName}) and Saturn (${satPos.signName}) occupy mutual 1-5-9 trines`,
      effectSummary:
        'A classical Nadi hallmark for durable vocational rise, institutional respect, and progressive financial stability across Saturn/Jupiter transit cycles.',
      confidenceNote: 'Strong cross-lineage agreement between Deva Keralam and BNN.',
      citation: 'Chandra Kala Nadi (Deva Keralam) — Karma Yoga',
    });
  } else {
    dhruvaRules.push({
      id: 'ckn-moon-nadiamsha',
      title: `Moon Nadiamsha: ${moonNadi.name}`,
      lineage: 'Chandra Kala Nadi (Deva Keralam)',
      planets: ['Moon'],
      triggerDetail: `Natal Moon ${moonPos.signName} ${moonPos.degreeFormatted} → D-150 #${moonNadi.number} (${moonPos.nakshatraName} P${moonPos.pada})`,
      effectSummary: `Chandra Nadiamsha #${moonNadi.number} anchors mental resilience and transit sensitivity; benefic Jupiter transits over ${moonPos.signName} or its trines yield notable uplift.`,
      confidenceNote: 'Moon moves ~0.2° in ~22 minutes, making Moon Nadiamsha more stable than Lagna Nadiamsha.',
      citation: 'Chandra Kala Nadi (Deva Keralam) — Chandra Nadiamsha',
    });
  }

  const bnnStructural = computeBnnNatalStructure(planets);

  return {
    bnnDirectionalTrines,
    bnnCombinations,
    bnnStructural,
    jupiterProgression,
    bhriguBindu,
    bspRules,
    dhruvaChandraKala: {
      lagnaNadiamshaNumber: lagnaNadi.number,
      lagnaNadiamshaName: lagnaNadi.name,
      moonNadiamshaNumber: moonNadi.number,
      moonNadiamshaName: moonNadi.name,
      sunNadiamshaNumber: sunNadi.number,
      sunNadiamshaName: sunNadi.name,
      rules: dhruvaRules,
      citation: 'Chandra Kala Nadi (Deva Keralam) & Dhruva Nadi (Satyacharya)',
    },
    lineageDisclaimer:
      'Every Nadi and Bhrigu rule above is explicitly tagged by its source lineage (R.G. Rao BNN, K.N. Rao Bhrigu Bindu, Saptarishis BSP oral research, or Deva Keralam / Satyacharya Nadiamsha). Disputed oral traditions are kept strictly separate rather than blended.',
  };
}
