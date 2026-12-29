import type {
  AscendantInfo,
  ChakrasBundleResult,
  DeityMantraRecommendation,
  EthicalRemedyItem,
  JaiminiResult,
  LalKitabResult,
  NadiBhriguResult,
  PlanetId,
  PlanetPosition,
  SystemDescriptiveReading,
  SystemDomainPrediction,
  TimelineMilestone,
} from '../shared/types.ts';
import { SIGNS } from './parashari.ts';
import { computeLalKitabAnalysis } from './ancillary.ts';

// ============================================================================
// AUTHENTIC VEDIC DEITY, MANTRA & ETHICAL REMEDY KNOWLEDGE BASE
// Strictly traditional classical sources (Jaimini Sutras, BPHS, Navagraha Stotra,
// Lal Kitab ethical Upaya). Free & low-cost remedies first; zero fear-based selling.
// ============================================================================

export interface PlanetDeityProfile {
  ishtaForm: string;
  adhiDevata: string;
  mantraDevanagari: string;
  mantraTransliteration: string;
  meaning: string;
  vrataDay: string;
  danaAction: string;
  behavioralSeva: string;
  lalKitabUpaya: string;
  citation: string;
}

export const PLANET_DEITY_PROFILES: Record<PlanetId, PlanetDeityProfile> = {
  Sun: {
    ishtaForm: 'Sri Rama / Surya Narayana (Lord Shiva as Agni)',
    adhiDevata: 'Lord Surya Narayana / Agni',
    mantraDevanagari: 'ॐ घृणिः सूर्याय नमः',
    mantraTransliteration: 'Om Ghrinih Suryaya Namah',
    meaning: 'Salutations to the radiant Sun, source of vitality, clarity, and righteous leadership.',
    vrataDay: 'Sunday (sunrise Arghya — offering pure water to the rising Sun)',
    danaAction: 'Donate wheat, jaggery, or clean drinking water to elders or community kitchens on Sundays.',
    behavioralSeva: 'Honor your father, mentors, and elders; keep promises and maintain a consistent sunrise routine.',
    lalKitabUpaya: 'Offer plain water to the rising Sun in a copper vessel and avoid harsh pride toward subordinates.',
    citation: 'BPHS Ch. 84 & Aditya Hridayam / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Moon: {
    ishtaForm: 'Devi Parvati / Maa Gauri / Sri Krishna',
    adhiDevata: 'Devi Gauri / Lord Shiva (Someshwara)',
    mantraDevanagari: 'ॐ सों सोमाय नमः',
    mantraTransliteration: 'Om Som Somaya Namah',
    meaning: 'Salutations to Soma (Moon), bestower of emotional steadiness, compassion, and mental peace.',
    vrataDay: 'Monday (calm evening meditation or light vegetarian meal)',
    danaAction: 'Donate milk, rice, or clean water to mothers, hospitals, or shelters on Mondays.',
    behavioralSeva: 'Care attentively for your mother and maternal elders; protect water resources and cultivate emotional calm.',
    lalKitabUpaya: 'Seek blessings from mother/maternal elders, keep drinking water clean at home, and avoid wasting water.',
    citation: 'BPHS Ch. 84 & Shiva Purana / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Mars: {
    ishtaForm: 'Sri Hanuman / Lord Subrahmanya (Kartikeya) / Sri Narasimha',
    adhiDevata: 'Lord Subrahmanya (Skanda) / Sri Hanuman',
    mantraDevanagari: 'ॐ अङ्गारकाय नमः (अथवा ॐ हं हनुमते नमः)',
    mantraTransliteration: 'Om Angarakaya Namah (or Om Ham Hanumate Namah)',
    meaning: 'Salutations to Mars and Sri Hanuman, granting fearless discipline, righteous courage, and protection.',
    vrataDay: 'Tuesday (reciting Hanuman Chalisa or Subrahmanya Ashtakam)',
    danaAction: 'Donate red lentils (masoor dal), jaggery, or blood/first-aid support through legitimate clinics on Tuesdays.',
    behavioralSeva: 'Channel energy into physical fitness and constructive protection; avoid anger toward siblings and coworkers.',
    lalKitabUpaya: 'Maintain harmony with younger siblings, share sweet food with workers on Tuesdays, and practice patience.',
    citation: 'BPHS Ch. 84 & Skanda Purana / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Mercury: {
    ishtaForm: 'Sri Maha Vishnu / Narayana',
    adhiDevata: 'Sri Maha Vishnu',
    mantraDevanagari: 'ॐ नमो भगवते वासुदेवाय (अथवा ॐ बुं बुधाय नमः)',
    mantraTransliteration: 'Om Namo Bhagavate Vasudevaya (or Om Bum Budhaya Namah)',
    meaning: 'Salutations to Lord Vasudeva (Vishnu), source of clear discrimination, truthful speech, and learning.',
    vrataDay: 'Wednesday (reciting Vishnu Sahasranama or quiet study)',
    danaAction: 'Donate green moong lentils, notebooks, or educational books to students on Wednesdays.',
    behavioralSeva: 'Practice truthful, non-gossiping speech; mentor students and respect sisters/daughters.',
    lalKitabUpaya: 'Keep promises in trade, water green plants daily, and gift learning materials to young students.',
    citation: 'BPHS Ch. 84 & Vishnu Sahasranama / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Jupiter: {
    ishtaForm: 'Sri Dakshinamurthy / Lord Shiva (Sada-Shiva) / Sri Vamana Vishnu',
    adhiDevata: 'Lord Dakshinamurthy / Brihaspati (Indra)',
    mantraDevanagari: 'ॐ बृं बृहस्पतये नमः (अथवा ॐ नमः शिवाय)',
    mantraTransliteration: 'Om Brim Brihaspataye Namah (or Om Namah Shivaya)',
    meaning: 'Salutations to Guru Brihaspati and Lord Shiva, awakening wisdom, dharma, and benevolent counsel.',
    vrataDay: 'Thursday (study of sacred wisdom or simple sattvic diet)',
    danaAction: 'Donate yellow chana dal, turmeric, fruit, or study support to teachers and libraries on Thursdays.',
    behavioralSeva: 'Respect teachers, elders, and ethical principles; share knowledge freely without arrogance.',
    lalKitabUpaya: 'Apply a mild saffron/turmeric tilak, care for elder teachers/priests, and water a peepal or banana tree.',
    citation: 'BPHS Ch. 84 & Dakshinamurthy Stotram / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Venus: {
    ishtaForm: 'Devi Maha Lakshmi / Maa Annapurna',
    adhiDevata: 'Devi Maha Lakshmi / Shachi Devi',
    mantraDevanagari: 'ॐ शुं शुक्राय नमः (अथवा ॐ श्रीं महालक्ष्म्यै नमः)',
    mantraTransliteration: 'Om Shum Shukraya Namah (or Om Shreem Mahalakshmyai Namah)',
    meaning: 'Salutations to Shukra and Goddess Maha Lakshmi, cultivating harmony, grace, gratitude, and ethical prosperity.',
    vrataDay: 'Friday (lighting a simple ghee/oil lamp at dusk with gratitude)',
    danaAction: 'Donate white rice, curd, clean clothing, or nourishment to women-led shelters on Fridays.',
    behavioralSeva: 'Treat spouse and all women with unwavering dignity; keep living spaces tidy, harmonious, and fragrant.',
    lalKitabUpaya: 'Maintain personal cleanliness, respect spouse and female relatives, and feed cows or birds on Fridays.',
    citation: 'BPHS Ch. 84 & Sri Suktam / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Saturn: {
    ishtaForm: 'Sri Narayana / Lord Shiva (Mahamrityunjaya) / Sri Hanuman',
    adhiDevata: 'Lord Shiva / Sri Hanuman / Yama-Dharma',
    mantraDevanagari: 'ॐ शं शनैश्चराय नमः (अथवा ॐ नमः शिवाय)',
    mantraTransliteration: 'Om Sham Shanaischaraya Namah (or Om Namah Shivaya)',
    meaning: 'Salutations to Shani and Lord Shiva, cultivating patience, humility, ethical labor, and quiet resilience.',
    vrataDay: 'Saturday (lighting a sesame-oil lamp at dusk and reciting Hanuman Chalisa or Dasharatha Shani Stotra)',
    danaAction: 'Donate black sesame, urad dal, warm blankets, or dignified meals to manual laborers and elderly people on Saturdays.',
    behavioralSeva: 'Treat service workers and subordinates fairly; practice punctuality, honesty, and steady perseverance.',
    lalKitabUpaya: 'Serve laborers and elderly persons with respect, feed stray dogs/crows cleanly, and avoid deceit or intoxicants.',
    citation: 'BPHS Ch. 84 & Dasharatha Shani Stotra / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Rahu: {
    ishtaForm: 'Maa Durga (Chamunda / Saraswati)',
    adhiDevata: 'Maa Durga / Kalabhairava',
    mantraDevanagari: 'ॐ रां राहवे नमः (अथवा ॐ दुं दुर्गायै नमः)',
    mantraTransliteration: 'Om Ram Rahave Namah (or Om Dum Durgayai Namah)',
    meaning: 'Salutations to Maa Durga, dispelling illusion, anxiety, and restlessness while grounding ambition in wisdom.',
    vrataDay: 'Saturday or Tuesday evening (reciting Durga Saptashloki / Argala Stotram)',
    danaAction: 'Feed stray animals or birds and donate simple grains or blankets to those in distress.',
    behavioralSeva: 'Keep electronics/work desk clutter-free, avoid shortcuts or half-truths, and practice grounding breathwork.',
    lalKitabUpaya: 'Maintain transparent speech, care for sanitation workers and grandparents, and feed birds daily.',
    citation: 'BPHS Ch. 84 & Durga Saptashati / Jaimini Upadesha Sutras 1.2.72–79',
  },
  Ketu: {
    ishtaForm: 'Sri Maha Ganesha / Sri Matsya Narayana',
    adhiDevata: 'Sri Ganesha / Chitragupta',
    mantraDevanagari: 'ॐ कें केतवे नमः (अथवा ॐ गं गणपतये नमः)',
    mantraTransliteration: 'Om Kem Ketave Namah (or Om Gam Ganapataye Namah)',
    meaning: 'Salutations to Lord Ganesha, removing unseen obstacles and illuminating intuitive clarity.',
    vrataDay: 'Tuesday or Sankashti Chaturthi (reciting Sankata Nashana Ganesha Stotram)',
    danaAction: 'Donate simple blankets, sesame sweets, or nourishment to dogs, elders, or spiritual students.',
    behavioralSeva: 'Set aside 10 minutes daily for quiet meditation or journaling; avoid impulsive isolation when stressed.',
    lalKitabUpaya: 'Care for stray dogs with clean food, serve elders/mentors quietly, and keep promises to family.',
    citation: 'BPHS Ch. 84 & Ganesha Atharvashirsha / Jaimini Upadesha Sutras 1.2.72–79',
  },
};

const ETHICS_BANNER =
  'Free and low-cost devotional, charitable, and behavioral remedies are always ranked first. No expensive rituals, gemstones, or fear-based interventions are ever required; every planetary trigger is framed as constructive self-work.';

/**
 * Derive Primary Ishta Devata strictly from Jaimini Upadesha Sutras (1.2.72–79):
 * 12th sign from Karakamsha (Atmakaraka's Navamsha sign) — occupied planet or sign lord.
 */
export function derivePrimaryIshtaDevata(jaimini: JaiminiResult): DeityMantraRecommendation {
  const { karakamsha } = jaimini;
  const twelfthSignIdx = (karakamsha.karakamshaSignIndex + 11) % 12;
  const twelfthSignName = SIGNS[twelfthSignIdx].english;
  const twelfthSignLord = SIGNS[twelfthSignIdx].lord;
  const occupants = karakamsha.planetsIn12thFromKarakamshaD9;

  // Classical preference: strongest/first occupant in 12th from Karakamsha in D-9, else sign lord
  const basisPlanet: PlanetId = occupants.length > 0 ? occupants[0] : twelfthSignLord;
  const profile = PLANET_DEITY_PROFILES[basisPlanet];

  const derivationRule =
    occupants.length > 0
      ? `Atmakaraka (${karakamsha.atmakaraka}) sits in ${karakamsha.karakamshaSignName} Navamsha (Karakamsha). The 12th from Karakamsha is ${twelfthSignName}, occupied in D-9 by ${occupants.join(', ')} → ${basisPlanet} indicates your Ishta Devata.`
      : `Atmakaraka (${karakamsha.atmakaraka}) sits in ${karakamsha.karakamshaSignName} Navamsha (Karakamsha). The 12th from Karakamsha (${twelfthSignName}) is unoccupied in D-9, so its lord ${twelfthSignLord} indicates your Ishta Devata.`;

  return {
    role: 'Primary Ishta Devata',
    deity: profile.ishtaForm,
    planetBasis: basisPlanet,
    derivationRule,
    mantraDevanagari: profile.mantraDevanagari,
    mantraTransliteration: profile.mantraTransliteration,
    meaning: profile.meaning,
    practiceProtocol: `Chant 108 times (1 mala) or 27 times daily at dawn with calm breath; special focus on ${profile.vrataDay}.`,
    citation: 'Jaimini Upadesha Sutras 1.2.72–79 (12th from Karakamsha — Ishta Devata)',
  };
}

function makeDeityCard(
  role: DeityMantraRecommendation['role'],
  planet: PlanetId,
  derivationRule: string,
  citationOverride?: string,
): DeityMantraRecommendation {
  const p = PLANET_DEITY_PROFILES[planet];
  return {
    role,
    deity: role === 'Primary Ishta Devata' ? p.ishtaForm : p.adhiDevata,
    planetBasis: planet,
    derivationRule,
    mantraDevanagari: p.mantraDevanagari,
    mantraTransliteration: p.mantraTransliteration,
    meaning: p.meaning,
    practiceProtocol: `Chant 27 or 108 repetitions quietly with steady posture; observe ${p.vrataDay}.`,
    citation: citationOverride ?? p.citation,
  };
}

// ============================================================================
// 1. NADI & BHRIGU DESCRIPTIVE INTERPRETATION, TIMELINE, DEITY & REMEDIES
// ============================================================================

const HOUSE_THEMES_SHORT: Record<number, string> = {
  1: 'self-direction, health, and personal initiative',
  2: 'family harmony, savings, and speech',
  3: 'courage, communication, siblings, and short journeys',
  4: 'home, mother, property, and emotional grounding',
  5: 'learning, creativity, children, and merit',
  6: 'service, problem-solving, health routines, and competition',
  7: 'partnerships, marriage, clients, and public dealings',
  8: 'deep transformation, research, inheritance, and hidden shifts',
  9: 'dharma, higher wisdom, mentors, and long-distance travel',
  10: 'career stature, leadership, and public duty',
  11: 'gains, alliances, elder siblings, and long-term ambitions',
  12: 'foreign connections, spiritual retreat, charity, and expenditures',
};

export function buildNadiBhriguReading(params: {
  nadi: NadiBhriguResult;
  planets: PlanetPosition[];
  ascendant: AscendantInfo;
  jaimini: JaiminiResult;
  birthYear: number;
  selectedAge: number;
  nativeName: string;
}): SystemDescriptiveReading {
  const { nadi, planets, ascendant, jaimini, birthYear, selectedAge, nativeName } = params;
  const byId = new Map<PlanetId, PlanetPosition>(planets.map((p) => [p.id, p]));
  const jup = byId.get('Jupiter')!;
  const sat = byId.get('Saturn')!;
  const ven = byId.get('Venus')!;
  const mer = byId.get('Mercury')!;
  const bb = nadi.bhriguBindu;
  const bbLord = SIGNS[bb.signIndex].lord;

  const jupTrine = nadi.bnnDirectionalTrines.find((t) => t.planets.some((p) => p.id === 'Jupiter'));
  const satTrine = nadi.bnnDirectionalTrines.find((t) => t.planets.some((p) => p.id === 'Saturn'));
  const venTrine = nadi.bnnDirectionalTrines.find((t) => t.planets.some((p) => p.id === 'Venus'));

  const jupCombo = nadi.bnnCombinations.find((r) => r.id.includes('jupiter'));
  const satCombo = nadi.bnnCombinations.find((r) => r.id.includes('saturn'));
  const venCombo = nadi.bnnCombinations.find((r) => r.id.includes('venus'));
  const merCombo = nadi.bnnCombinations.find((r) => r.id.includes('mercury'));

  const hardInJupTrine = (jupTrine?.planets ?? [])
    .map((p) => p.id)
    .filter((id) => id === 'Saturn' || id === 'Rahu' || id === 'Ketu' || id === 'Mars');
  const beneficInJupTrine = (jupTrine?.planets ?? [])
    .map((p) => p.id)
    .filter((id) => id === 'Venus' || id === 'Mercury' || id === 'Moon' || id === 'Sun');

  const overallVerdict: SystemDescriptiveReading['overallVerdict'] =
    beneficInJupTrine.length >= 2 && hardInJupTrine.length <= 1
      ? 'Favorable'
      : hardInJupTrine.length >= 2 && beneficInJupTrine.length === 0
        ? 'Cautious'
        : beneficInJupTrine.length >= 1
          ? 'Moderately Favorable'
          : 'Mixed';

  const activeProgIdx = (Math.max(1, selectedAge) - 1) % 12;
  const activeProg = nadi.jupiterProgression[activeProgIdx];

  const headline = `${jupTrine?.direction ?? 'Natal'} Jeeva-Trine Path with ${sat.signName} Karma & H${bb.houseFromLagna} Bhrigu Bindu`;

  const structural = nadi.bnnStructural;
  const parivartanaSummary =
    structural && structural.parivartanas.length > 0
      ? ` Notable natal Parivartana (Sign Exchange): ${structural.parivartanas
          .map((pv) => `${pv.planetA} (${pv.signA}) ↔ ${pv.planetB} (${pv.signB})`)
          .join('; ')} — actively relocating planetary links per R.G. Rao.`
      : '';

  const executiveOverview: string[] = [
    `In Bhrigu Nandi Nadi (R.G. Rao lineage), Jupiter represents ${nativeName}'s Jeeva (life force and destiny path), while Saturn represents Karma (vocation and duty). Your Jupiter sits in ${jup.signName} (${jupTrine?.direction ?? 'natal'} trine), ${jupCombo ? jupCombo.effectSummary.charAt(0).toLowerCase() + jupCombo.effectSummary.slice(1) : 'shaping an independent, self-directed life trajectory'}. ${structural ? structural.saturnVocationProfile : `Meanwhile, Karma Karaka Saturn in ${sat.signName} governs career pacing.`}${parivartanaSummary}`,
    `Your Bhrigu Bindu (the Rahu→Moon karmic midpoint) falls at ${bb.signName} ${bb.degreeFormatted} in Natal House ${bb.houseFromLagna} (${bb.nakshatraName} Pada ${bb.pada}), focusing life-defining turning points around ${HOUSE_THEMES_SHORT[bb.houseFromLagna]}. At your currently inspected running age of ${selectedAge} (${birthYear + selectedAge - 1}), progressed BNN Jupiter moves through ${activeProg.signName} (Natal H${activeProg.houseFromNatalLagna}), highlighting ${HOUSE_THEMES_SHORT[activeProg.houseFromNatalLagna]}${activeProg.trinalNatalPlanets.length > 0 ? ` and directly activating natal ${activeProg.trinalNatalPlanets.join(', ')} in 1-5-9 trines` : ''}.`,
    `${structural ? `${structural.rahuKetuAxisNote} ` : ''}At the ultra-fine D-150 Nadiamsha level (Dhruva & Chandra Kala Nadi), your Ascendant falls in ${nadi.dhruvaChandraKala.lagnaNadiamshaName} and Moon in ${nadi.dhruvaChandraKala.moonNadiamshaName}. Because D-150 shifts every ~48 seconds, use these Nadiamsha indications alongside verified birth-time sensitivity.`,
  ];

  const supportingFactors: string[] = [];
  if (beneficInJupTrine.length > 0) {
    supportingFactors.push(`Jeeva Karaka Jupiter shares its 1-5-9 directional trine with supportive ${beneficInJupTrine.join(', ')} (Bhrigu Nandi Nadi).`);
  }
  if (jupTrine && satTrine && jupTrine.direction === satTrine.direction) {
    supportingFactors.push('Dharma-Karma Nadi Alignment: Jupiter and Saturn occupy the same directional trine, uniting personal purpose with career work.');
  }
  if (structural && structural.parivartanas.length > 0) {
    supportingFactors.push(structural.parivartanas[0].effectNote);
  }
  if (activeProg.trinalNatalPlanets.length > 0) {
    supportingFactors.push(`At age ${selectedAge}, progressed Jupiter in ${activeProg.signName} directly energizes natal ${activeProg.trinalNatalPlanets.join(', ')}.`);
  }
  supportingFactors.push(`Bhrigu Bindu in ${bb.signName} (H${bb.houseFromLagna}) provides a clear zodiacal checkpoint whenever benefics transit ${bb.signName} or ${bb.oppositeSignName}.`);

  const watchOutFactors: string[] = [];
  if (hardInJupTrine.length > 0) {
    watchOutFactors.push(`Jeeva Karaka Jupiter shares its directional trine with ${hardInJupTrine.join(', ')}—rewarding patience, grounding, and ethical restraint during busy cycles.`);
  }
  const satPartners = (satTrine?.planets ?? []).map((p) => p.id).filter((id) => id !== 'Saturn');
  if (satPartners.includes('Rahu') || satPartners.includes('Ketu') || satPartners.includes('Mars')) {
    watchOutFactors.push(`Saturn's Karma trine includes ${satPartners.filter((p) => p === 'Rahu' || p === 'Ketu' || p === 'Mars').join(', ')}, signaling occasional career pivots or friction that require steady diplomacy.`);
  }
  if (structural && structural.retrogradeRearReach.length > 0) {
    watchOutFactors.push(structural.retrogradeRearReach[0].note);
  }
  watchOutFactors.push('Bhrigu Saral Paddhati (BSP) triggers belong to modern oral research lineage—verify against active Dashas and Ashtakavarga before acting on major decisions.');

  const domainPredictions: SystemDomainPrediction[] = [
    {
      domain: 'Life Path & Character (Jeeva Karaka — Jupiter)',
      outlook: hardInJupTrine.length === 0 ? 'Favorable' : beneficInJupTrine.length > 0 ? 'Supportive' : 'Mixed',
      ruleBasis: `Jupiter in ${jup.signName} (${jupTrine?.direction ?? 'Trine'}) · ${jupCombo?.triggerDetail ?? 'Solo Jeeva placement'}`,
      interpretation: jupCombo
        ? `${jupCombo.effectSummary} Reading planets in ascending degree order within ${jupTrine?.direction ?? 'this'} trine shows how life wisdom matures over time.`
        : `Jupiter stands solo in ${jup.signName}, indicating self-taught wisdom and personal conviction that unfolds steadily across each 12-year progression cycle.`,
      lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
    },
    {
      domain: 'Career, Vocation & Duty (Karma Karaka — Saturn)',
      outlook: satPartners.includes('Jupiter') || satPartners.includes('Mercury') || satPartners.includes('Venus') ? 'Favorable' : 'Mixed',
      ruleBasis: `Saturn in ${sat.signName} (${satTrine?.direction ?? 'Trine'}) · ${satCombo?.triggerDetail ?? 'Solo Karma placement'}`,
      interpretation: structural
        ? `${structural.saturnVocationProfile} ${satCombo ? satCombo.effectSummary : 'Saturn rewards disciplined routines and durable craftsmanship.'}`
        : satCombo
          ? `${satCombo.effectSummary} In BNN, Saturn's links indicate the exact nature of daily work, institutional role, and long-term professional stature.`
          : `Saturn stands solo in ${sat.signName}, rewarding independent craftsmanship, disciplined routines, and durable career foundations.`,
      lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
    },
    {
      domain: 'Wealth, Comfort & Relationships (Venus Trine)',
      outlook: (venTrine?.planets ?? []).some((p) => p.id === 'Jupiter' || p.id === 'Mercury') ? 'Favorable' : 'Supportive',
      ruleBasis: `Venus in ${ven.signName} · ${venCombo?.triggerDetail ?? 'Standalone Venus'}`,
      interpretation: venCombo
        ? `${venCombo.effectSummary} Financial comfort and relational warmth grow most smoothly when Venus's trinal partners are harmonized.`
        : `Venus in ${ven.signName} builds prosperity through personal taste, steady stewardship, and balanced domestic aesthetics.`,
      lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
    },
    {
      domain: 'Intellect, Education & Communication (Mercury Trine)',
      outlook: 'Supportive',
      ruleBasis: `Mercury in ${mer.signName} · ${merCombo?.triggerDetail ?? 'Standalone Mercury'}`,
      interpretation: merCombo
        ? `${merCombo.effectSummary} Analytical decisions, writing, and advisory skills become strongest when Mercury's trine is triggered by Jupiter progression.`
        : `Mercury in ${mer.signName} supports clear independent reasoning, practical planning, and adaptable communication.`,
      lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
    },
    {
      domain: 'Destiny Turning Points (Bhrigu Bindu)',
      outlook: 'Supportive',
      ruleBasis: `Bhrigu Bindu at ${bb.signName} ${bb.degreeFormatted} (Natal H${bb.houseFromLagna}, Lord ${bbLord})`,
      interpretation: `Events tied to ${HOUSE_THEMES_SHORT[bb.houseFromLagna]} accelerate whenever transiting Jupiter (supportive growth), Saturn (structural commitment), or Rahu/Ketu (sudden pivot) crosses ${bb.signName} or opposes from ${bb.oppositeSignName}.`,
      lineage: 'Classical Bhrigu / K.N. Rao Lineage',
    },
    {
      domain: 'Deep Blueprint (Dhruva & Chandra Kala D-150)',
      outlook: 'Supportive',
      ruleBasis: `Lagna ${nadi.dhruvaChandraKala.lagnaNadiamshaName} · Moon ${nadi.dhruvaChandraKala.moonNadiamshaName}`,
      interpretation: nadi.dhruvaChandraKala.rules[0]?.effectSummary ?? `D-150 Nadiamsha refines the subtler temperament of ${ascendant.signName} Lagna once birth time is verified within ~1 minute.`,
      lineage: 'Deva Keralam / Chandra Kala Nadi',
    },
  ];

  // Build Chronological 6-Year BNN Jupiter Progression Timeline from selectedAge + key BSP Age Triggers
  const timeline: TimelineMilestone[] = [];
  for (let offset = 0; offset < 6; offset++) {
    const age = Math.min(96, Math.max(1, selectedAge + offset));
    const calYear = birthYear + age - 1;
    const row = nadi.jupiterProgression[(age - 1) % 12];
    const hasBenefic = row.trinalNatalPlanets.some((p) => p === 'Jupiter' || p === 'Venus' || p === 'Mercury' || p === 'Moon');
    const hasHard = row.trinalNatalPlanets.some((p) => p === 'Saturn' || p === 'Rahu' || p === 'Ketu' || p === 'Mars');

    const tone: TimelineMilestone['tone'] =
      hasBenefic && !hasHard ? 'Favorable' : hasBenefic && hasHard ? 'Mixed' : hasHard ? 'Caution' : 'Productive';

    timeline.push({
      id: `bnn-age-${age}`,
      windowLabel: `Age ${age}`,
      calendarSpan: `${calYear}–${calYear + 1}`,
      title: `Progressed Jupiter in ${row.signName} (H${row.houseFromNatalLagna})`,
      tone,
      isCurrent: offset === 0,
      triggerRule: `BNN 12-Year Progression: ${row.signName} · Trinal natal: ${row.trinalNatalPlanets.length > 0 ? row.trinalNatalPlanets.join(', ') : 'None (quiet consolidation)'}`,
      prediction: `${row.themeSummary} Primary life focus falls on ${HOUSE_THEMES_SHORT[row.houseFromNatalLagna]}.`,
      guidance: hasHard
        ? `Pair ambition with patience around ${HOUSE_THEMES_SHORT[row.houseFromNatalLagna]}; avoid rushed commitments when Mars/Saturn/Rahu links activate.`
        : `Lean proactively into ${HOUSE_THEMES_SHORT[row.houseFromNatalLagna]}—timely mentorship, planning, and steady outreach yield durable results.`,
      lineage: 'Bhrigu Nandi Nadi (R.G. Rao)',
    });
  }

  // Deity & Mantra Recommendations
  const primaryIshta = derivePrimaryIshtaDevata(jaimini);
  const bnnFocusPlanet: PlanetId = hardInJupTrine.length > 0 ? hardInJupTrine[0] : 'Jupiter';
  const deityAndMantras: DeityMantraRecommendation[] = [
    primaryIshta,
    makeDeityCard(
      'System Adhi-Devata',
      'Jupiter',
      `Jupiter is the Jeeva Karaka (life-path significator) in Bhrigu Nandi Nadi, placed in ${jup.signName} (${jupTrine?.direction ?? 'natal'} trine). Worshipping Sri Dakshinamurthy / Guru harmonizes every 12-year BNN progression.`,
      'Bhrigu Nandi Nadi (R.G. Rao) & Dakshinamurthy Stotram',
    ),
    makeDeityCard(
      'Protective / Shanti Deity',
      bbLord !== 'Jupiter' ? bbLord : bnnFocusPlanet,
      bbLord !== 'Jupiter'
        ? `${bbLord} rules your Bhrigu Bindu sign (${bb.signName}, Natal H${bb.houseFromLagna}), governing major karmic turning points and transit activations.`
        : `${bnnFocusPlanet} joins Jupiter's directional trine, making its Adhi-Devata a key stabilizer during intense life transitions.`,
    ),
  ];

  // Ethical Free & Low-Cost Remedies
  const remedies: EthicalRemedyItem[] = [
    {
      category: 'Mantra & Prayer',
      costTier: 'Free',
      title: `Daily Ishta Devata & Guru Recitation (${primaryIshta.deity.split('/')[0].trim()})`,
      action: `Recite "${primaryIshta.mantraTransliteration}" (27–108x) each morning alongside 11 repetitions of "Om Brim Brihaspataye Namah" on Thursdays to harmonize your Jeeva progression.`,
      targetBasis: `Ishta Devata (${primaryIshta.planetBasis}) + BNN Jeeva Karaka (Jupiter in ${jup.signName})`,
      traditionalBasis: 'Quiet, consistent nama-japa steadies the mind and aligns effort with dharmic timing.',
      citation: 'Jaimini Sutras 1.2.72–79 & BPHS Ch. 84',
    },
    {
      category: 'Behavioral / Seva',
      costTier: 'Free',
      title: `Harmonize ${bnnFocusPlanet} in Your Directional Trine`,
      action: PLANET_DEITY_PROFILES[bnnFocusPlanet].behavioralSeva,
      targetBasis: `${bnnFocusPlanet} influencing ${jupTrine?.direction ?? 'Jeeva'} directional trine`,
      traditionalBasis: 'BNN tradition emphasizes ethical conduct (Achara) aligned with planetary karakas before external rituals.',
      citation: 'Bhrigu Nandi Nadi Ethical Practice',
    },
    {
      category: 'Charity (Dana)',
      costTier: 'Low Cost',
      title: `Bhrigu Bindu Lord (${bbLord}) Periodic Charity`,
      action: PLANET_DEITY_PROFILES[bbLord].danaAction,
      targetBasis: `Bhrigu Bindu in ${bb.signName} (H${bb.houseFromLagna}), ruled by ${bbLord}`,
      traditionalBasis: 'Selfless Dana on the sign lord’s weekday softens transit friction across the Bhrigu Bindu axis.',
      citation: 'Classical Bhrigu Tradition & BPHS Ch. 84',
    },
    {
      category: 'Fasting (Vrata)',
      costTier: 'Free',
      title: `Mindful ${PLANET_DEITY_PROFILES.Saturn.vrataDay.split('(')[0].trim()} Karma Grounding`,
      action: `Keep a simple, light sattvic meal or mindful pause on ${PLANET_DEITY_PROFILES.Saturn.vrataDay} and ${PLANET_DEITY_PROFILES.Saturn.behavioralSeva.toLowerCase()}`,
      targetBasis: `Karma Karaka Saturn in ${sat.signName}`,
      traditionalBasis: 'Steadies vocational patience and long-term Saturnian endurance.',
      citation: 'BPHS Ch. 84 & Traditional Navagraha Vrata',
    },
  ];

  return {
    systemKey: 'nadi',
    systemTitle: 'Nadi & Bhrigu Interpretive Reading',
    subtitle: `${nativeName} · Bhrigu Nandi Nadi, Bhrigu Bindu, BSP & D-150 Nadiamsha · Inspecting Age ${selectedAge}`,
    headline,
    overallVerdict,
    executiveOverview,
    supportingFactors,
    watchOutFactors,
    domainPredictions,
    timelineTitle: `BNN 6-Year Rolling Jupiter Progression Timeline (Age ${selectedAge}–${Math.min(96, selectedAge + 5)})`,
    timelineSubtitle: 'Click any upcoming running age to inspect progressed Jupiter’s activated house, trinal natal planets, and practical guidance.',
    timeline,
    deityAndMantras,
    remedies,
    ethicsNote: ETHICS_BANNER,
  };
}

// ============================================================================
// 2. CLASSICAL CHAKRAS (9x9 SBC + 5) DESCRIPTIVE INTERPRETATION, TIMELINE & REMEDIES
// ============================================================================

export function buildChakrasReading(params: {
  bundle: ChakrasBundleResult;
  natalPlanets: PlanetPosition[];
  jaimini: JaiminiResult;
  birthYear: number;
  nativeName: string;
}): SystemDescriptiveReading {
  const { bundle, jaimini, birthYear, nativeName } = params;
  const { sarvatobhadra, sudarshana, kota, sanghatta, kurma, kalanala, transitDate } = bundle;

  const protectedPillars = sarvatobhadra.targetVedhaSummary.filter((t) => t.status === 'Protected (Shubha)');
  const afflictedPillars = sarvatobhadra.targetVedhaSummary.filter((t) => t.status === 'Afflicted (Papa)');
  const mixedPillars = sarvatobhadra.targetVedhaSummary.filter((t) => t.status === 'Mixed Vedha');

  const innerKotaMalefics = kota.zones
    .filter((z) => z.zone.startsWith('Stambha') || z.zone.startsWith('Madhya'))
    .flatMap((z) => z.transitingPlanets.filter((p) => p.nature === 'Malefic'));
  const innerKotaBenefics = kota.zones
    .filter((z) => z.zone.startsWith('Stambha') || z.zone.startsWith('Madhya'))
    .flatMap((z) => z.transitingPlanets.filter((p) => p.nature === 'Benefic'));

  const afflictedSanghatta = sanghatta.sensitivePoints.filter((s) => s.status === 'Afflicted by Malefic');
  const activeSudRow = sudarshana.houses[sudarshana.currentAgeHouse - 1] ?? sudarshana.houses[0];

  const overallVerdict: SystemDescriptiveReading['overallVerdict'] =
    afflictedPillars.length >= 3 || (kota.verdict.startsWith('Alert') && afflictedSanghatta.length >= 2)
      ? 'Cautious'
      : protectedPillars.length >= 2 && kota.verdict === 'Well Protected' && afflictedPillars.length === 0
        ? 'Favorable'
        : afflictedPillars.length <= 1 && innerKotaMalefics.length <= 1
          ? 'Moderately Favorable'
          : 'Mixed';

  const headline =
    overallVerdict === 'Favorable'
      ? `Well-Protected Transit Window (${transitDate}) — Sudarshana H${sudarshana.currentAgeHouse} Active`
      : overallVerdict === 'Cautious'
        ? `Defensive Posture Advised (${transitDate}) — ${kota.verdict} with SBC Papa Vedha`
        : `Balanced Transit Field (${transitDate}) — ${protectedPillars.length} Protected & ${afflictedPillars.length} Afflicted SBC Pillars`;

  const executiveOverview: string[] = [
    `Across the 9×9 Sarvatobhadra Chakra on ${transitDate}, ${nativeName}'s five natal pillars (Janma Nakshatra ${sarvatobhadra.natalMarkers.janmaNakshatra}, Janma Rashi ${sarvatobhadra.natalMarkers.janmaRashi}, Tithi group ${sarvatobhadra.natalMarkers.janmaTithiGroup}, Weekday ${sarvatobhadra.natalMarkers.janmaVara}, and Name Sound "${bundle.nameSound}") show ${protectedPillars.length} cleanly protected by benefic Shubha Vedha, ${mixedPillars.length} under mixed rays, and ${afflictedPillars.length} receiving malefic Papa Vedha.`,
    `In the Kota Chakra (fortress defense model), your fort lord (Kota Swami) is ${kota.kotaSwami} and fort guard (Kota Pala) is ${kota.kotaPala}. Current status is "${kota.verdict}": ${innerKotaMalefics.length > 0 ? `${innerKotaMalefics.map((m) => m.planet).join(', ')} currently transit the inner fort (Stambha/Madhya), calling for calm health and conflict management` : 'the inner fort (Stambha/Madhya) is free of heavy malefic pressure'}${innerKotaBenefics.length > 0 ? `, while benefic ${innerKotaBenefics.map((b) => b.planet).join(', ')} bolster internal protection` : ''}.`,
    `Simultaneously, your Sudarshana Chakra (running age ${sudarshana.currentAge}) activates House ${sudarshana.currentAgeHouse} across all three concentric wheels — Lagna (${activeSudRow.lagnaSign}), Chandra (${activeSudRow.chandraSign}), and Surya (${activeSudRow.suryaSign}) — directing this year's core energy toward ${HOUSE_THEMES_SHORT[sudarshana.currentAgeHouse]}.`,
  ];

  const supportingFactors: string[] = [];
  if (protectedPillars.length > 0) {
    supportingFactors.push(`SBC Shubha Vedha protects: ${protectedPillars.map((p) => `${p.target} (${p.beneficVedha.join(', ')})`).join('; ')}.`);
  }
  if (kota.verdict === 'Well Protected' || innerKotaBenefics.length > 0) {
    supportingFactors.push(`Kota Chakra defense: ${kota.summary}`);
  }
  const supportedSanghatta = sanghatta.sensitivePoints.filter((s) => s.status === 'Supported by Benefic');
  if (supportedSanghatta.length > 0) {
    supportingFactors.push(`Sanghatta Chakra benefics support ${supportedSanghatta.map((s) => `${s.name} (${s.nakshatraName})`).join(', ')}.`);
  }
  supportingFactors.push(`Sudarshana Age ${sudarshana.currentAge} focuses cleanly on House ${sudarshana.currentAgeHouse} (${HOUSE_THEMES_SHORT[sudarshana.currentAgeHouse]}).`);

  const watchOutFactors: string[] = [];
  if (afflictedPillars.length > 0) {
    watchOutFactors.push(`SBC Papa Vedha hits: ${afflictedPillars.map((p) => `${p.target} (${p.maleficVedha.join(', ')})`).join('; ')}.`);
  }
  if (innerKotaMalefics.length > 0) {
    watchOutFactors.push(`Kota Chakra inner fortress holds ${innerKotaMalefics.map((m) => `${m.planet} in ${m.nakshatra}`).join(', ')}—avoid avoidable friction or physical strain.`);
  }
  if (afflictedSanghatta.length > 0) {
    watchOutFactors.push(`Sanghatta sensitive stars under malefic transit: ${afflictedSanghatta.map((s) => `${s.name} (${s.transitingPlanets.join(', ')})`).join('; ')}.`);
  }
  if (watchOutFactors.length === 0) {
    watchOutFactors.push('No severe inner-fort or multi-pillar Papa Vedha clusters are active on this date—still verify sensitive decisions against daily Panchang.');
  }

  const janmaNakRow = sarvatobhadra.targetVedhaSummary[0];
  const janmaRashiRow = sarvatobhadra.targetVedhaSummary[1];
  const activeKurmaTransit = kurma.regions.filter((r) => r.transitPlanets.length > 0);
  const vedhaSpokes = kalanala.spokes.filter((s) => s.vedhaActive);

  const domainPredictions: SystemDomainPrediction[] = [
    {
      domain: 'Mind, Wellbeing & Daily Rhythm (SBC Janma Nakshatra & Rashi)',
      outlook: janmaNakRow?.status === 'Protected (Shubha)' ? 'Favorable' : janmaNakRow?.status === 'Afflicted (Papa)' ? 'Caution' : 'Mixed',
      ruleBasis: `${janmaNakRow?.label ?? ''} (${janmaNakRow?.status ?? 'Clear'}) · ${janmaRashiRow?.label ?? ''} (${janmaRashiRow?.status ?? 'Clear'})`,
      interpretation:
        janmaNakRow?.status === 'Afflicted (Papa)'
          ? `Malefic rays (${janmaNakRow.maleficVedha.join(', ')}) reach your Janma Nakshatra on ${transitDate}. Pace your schedule, prioritize sleep, and avoid reactive decisions.`
          : `Your lunar pillar receives ${janmaNakRow?.beneficVedha.length ? `benefic support from ${janmaNakRow.beneficVedha.join(', ')}` : 'a clear unobstructed field'}, favoring steady emotional clarity.`,
      lineage: 'Narada Samhita — 9×9 Sarvatobhadra Chakra',
    },
    {
      domain: 'Health, Protection & Resilience (Kota Chakra)',
      outlook: kota.verdict === 'Well Protected' ? 'Favorable' : kota.verdict.startsWith('Alert') ? 'Caution' : 'Mixed',
      ruleBasis: `Kota Swami ${kota.kotaSwami} · Kota Pala ${kota.kotaPala} · ${kota.verdict}`,
      interpretation: `${kota.summary} Keeping ${kota.kotaSwami}'s routines and disciplined daily health habits keeps the fortress resilient.`,
      lineage: 'Classical Kota Chakra (Transit Defense)',
    },
    {
      domain: 'Annual Life Focus (Sudarshana Chakra)',
      outlook: 'Supportive',
      ruleBasis: `Running Age ${sudarshana.currentAge} → House ${sudarshana.currentAgeHouse} (${activeSudRow.lagnaSign} / ${activeSudRow.chandraSign} / ${activeSudRow.suryaSign})`,
      interpretation: `Sudarshana aligns Lagna, Moon, and Sun wheels onto House ${sudarshana.currentAgeHouse}, magnifying ${HOUSE_THEMES_SHORT[sudarshana.currentAgeHouse]} across this entire running year.`,
      lineage: 'BPHS Ch. 67 — Sudarshana Chakra Dasha',
    },
    {
      domain: 'Stress Thresholds & Pivots (Sanghatta Chakra)',
      outlook: afflictedSanghatta.length === 0 ? 'Favorable' : afflictedSanghatta.length === 1 ? 'Mixed' : 'Caution',
      ruleBasis: `${afflictedSanghatta.length} of 6 sensitive Sanghatta offsets under malefic transit`,
      interpretation: sanghatta.summary,
      lineage: 'Classical Sanghatta Chakra',
    },
    {
      domain: 'Direction, Travel & Habitat (Kurma Chakra)',
      outlook: 'Supportive',
      ruleBasis: `${activeKurmaTransit.length} directional regions active on ${transitDate}`,
      interpretation: activeKurmaTransit.length > 0
        ? `Current transits stimulate the ${activeKurmaTransit.slice(0, 3).map((r) => r.direction).join(', ')} sectors of the Kurma tortoise map—helpful when aligning travel, workspace orientation, or regional outreach.`
        : 'Directional sectors remain calm and balanced for travel and relocation planning.',
      lineage: 'Brihat Samhita — Kurma Chakra',
    },
    {
      domain: 'Solar Vitality & Timing (Kalanala Chakra)',
      outlook: vedhaSpokes.length >= 2 ? 'Mixed' : 'Supportive',
      ruleBasis: `Natal Sun in ${kalanala.sunNakshatra} · ${vedhaSpokes.length} spoke(s) with transit activity`,
      interpretation: vedhaSpokes.length > 0
        ? `Transit planets activate ${vedhaSpokes.length} solar spoke(s) relative to natal ${kalanala.sunNakshatra}, highlighting visibility, vitality, and leadership checkpoints.`
        : `Solar spokes remain calm around natal ${kalanala.sunNakshatra}, supporting quiet, steady executive execution.`,
      lineage: 'Classical Kalanala (7-Spoke Solar) Chakra',
    },
  ];

  // Build 6-Year Rolling Sudarshana Chakra Annual Timeline from currentAge
  const timeline: TimelineMilestone[] = [];
  for (let offset = 0; offset < 6; offset++) {
    const age = sudarshana.currentAge + offset;
    const calYear = birthYear + age - 1;
    const hNum = ((age - 1) % 12) + 1;
    const row = sudarshana.houses[hNum - 1];
    const allOccupants = Array.from(new Set([...row.lagnaPlanets, ...row.chandraPlanets, ...row.suryaPlanets]));
    const hasBenefic = allOccupants.some((p) => p === 'Jupiter' || p === 'Venus' || p === 'Mercury' || p === 'Moon');
    const hasHard = allOccupants.some((p) => p === 'Saturn' || p === 'Mars' || p === 'Rahu' || p === 'Ketu');

    const tone: TimelineMilestone['tone'] =
      hNum === 6 || hNum === 8 || hNum === 12
        ? hasBenefic ? 'Mixed' : 'Caution'
        : hasBenefic && !hasHard
          ? 'Favorable'
          : 'Productive';

    timeline.push({
      id: `sudarshana-age-${age}`,
      windowLabel: `Age ${age} (H${hNum})`,
      calendarSpan: `${calYear}–${calYear + 1}`,
      title: `Sudarshana House ${hNum}: ${row.lagnaSign} / ${row.chandraSign} / ${row.suryaSign}`,
      tone,
      isCurrent: offset === 0,
      triggerRule: `BPHS Ch. 67 Triple Wheel: Lagna ${row.lagnaSign}${row.lagnaPlanets.length ? ` (${row.lagnaPlanets.join(',')})` : ''} · Moon ${row.chandraSign}${row.chandraPlanets.length ? ` (${row.chandraPlanets.join(',')})` : ''} · Sun ${row.suryaSign}${row.suryaPlanets.length ? ` (${row.suryaPlanets.join(',')})` : ''}`,
      prediction: `Focus centers on ${HOUSE_THEMES_SHORT[hNum]}.${allOccupants.length > 0 ? ` Natal ${allOccupants.join(', ')} sit inside this year's triple-wheel slice and actively shape results.` : ' No natal planets crowd this house across the three wheels, keeping developments straightforward and responsive to effort.'}`,
      guidance:
        hNum === 6 || hNum === 8 || hNum === 12
          ? `Treat Age ${age} as a year for restructuring, health care, research, and clearing old obligations rather than over-leveraging.`
          : `Use Age ${age} proactively to build momentum in ${HOUSE_THEMES_SHORT[hNum]}.`,
      lineage: 'BPHS Ch. 67 — Sudarshana Chakra',
    });
  }

  // Pick the most pressing transit malefic for Shanti Deity (Kota inner fort first, else SBC Papa Vedha, else Kota Pala)
  const sbcPapaPlanetNames = afflictedPillars.flatMap((p) => p.maleficVedha.map((s) => s.split(' ')[0] as PlanetId));
  const shantiPlanet: PlanetId =
    innerKotaMalefics[0]?.planet ??
    (sbcPapaPlanetNames.find((p) => p in PLANET_DEITY_PROFILES) as PlanetId | undefined) ??
    kota.kotaPala;

  const primaryIshta = derivePrimaryIshtaDevata(jaimini);
  const deityAndMantras: DeityMantraRecommendation[] = [
    primaryIshta,
    makeDeityCard(
      'System Adhi-Devata',
      kota.kotaSwami,
      `${kota.kotaSwami} is your Kota Swami (Lord of the Inner Fortress from Janma Rashi ${sarvatobhadra.natalMarkers.janmaRashi}), presiding over protection and resilience across transits.`,
      'Classical Kota Chakra & BPHS Ch. 84',
    ),
    makeDeityCard(
      'Protective / Shanti Deity',
      shantiPlanet,
      innerKotaMalefics.length > 0
        ? `${shantiPlanet} currently transits inside your Kota Chakra inner fortress on ${transitDate}; propitiating its presiding deity calms transit Vedha.`
        : sbcPapaPlanetNames.length > 0
          ? `${shantiPlanet} casts Papa Vedha in your 9×9 Sarvatobhadra Chakra on ${transitDate}; gentle mantra & charity neutralize friction.`
          : `${kota.kotaPala} serves as your Kota Pala (Fort Guard), strengthening transit stability.`,
      'Narada Samhita SBC / Kota Shanti Tradition',
    ),
  ];

  const remedies: EthicalRemedyItem[] = [
    {
      category: 'Mantra & Prayer',
      costTier: 'Free',
      title: `Daily Ishta Devata & Transit Shield (${PLANET_DEITY_PROFILES[shantiPlanet].adhiDevata.split('/')[0].trim()})`,
      action: `Chant "${primaryIshta.mantraTransliteration}" daily, and add 27 repetitions of "${PLANET_DEITY_PROFILES[shantiPlanet].mantraTransliteration}" during this transit window (${transitDate}).`,
      targetBasis: `SBC & Kota Chakra transit alignment (${shantiPlanet})`,
      traditionalBasis: 'Classical Shanti replaces anxiety about transit Vedha with calm devotional focus.',
      citation: 'Narada Samhita & BPHS Ch. 84',
    },
    {
      category: 'Behavioral / Seva',
      costTier: 'Free',
      title: `Fortress Strengthening via Kota Swami (${kota.kotaSwami})`,
      action: PLANET_DEITY_PROFILES[kota.kotaSwami].behavioralSeva,
      targetBasis: `Kota Swami ${kota.kotaSwami} · Kota Pala ${kota.kotaPala}`,
      traditionalBasis: 'Strengthening the fort lord through ethical daily habits protects health and peace of mind.',
      citation: 'Classical Kota Chakra Tradition',
    },
    {
      category: 'Charity (Dana)',
      costTier: 'Low Cost',
      title: `Transit Vedha Pacification Dana (${shantiPlanet})`,
      action: PLANET_DEITY_PROFILES[shantiPlanet].danaAction,
      targetBasis: `${shantiPlanet} transit Vedha / Kota presence`,
      traditionalBasis: 'Targeted modest Dana on the transiting planet’s weekday is the classical Vedic Shanti.',
      citation: 'BPHS Ch. 84 (Graha Shanti Dana)',
    },
    {
      category: 'Fasting (Vrata)',
      costTier: 'Free',
      title: `Simple Weekly Vrata (${PLANET_DEITY_PROFILES[shantiPlanet].vrataDay.split('(')[0].trim()})`,
      action: `Observe a light, calm schedule on ${PLANET_DEITY_PROFILES[shantiPlanet].vrataDay} while avoiding confrontational negotiations during peak Papa Vedha.`,
      targetBasis: `Active ${shantiPlanet} transit ray`,
      traditionalBasis: 'Restraint and mindful pacing directly reduce friction indicated by malefic Vedha.',
      citation: 'Narada Samhita & Traditional Vrata Vidhi',
    },
  ];

  return {
    systemKey: 'chakras',
    systemTitle: 'Classical Chakras Interpretive Reading & Protection Guide',
    subtitle: `${nativeName} · 9×9 Sarvatobhadra, Sudarshana (Age ${sudarshana.currentAge}), Kota, Sanghatta, Kurma & Kalanala · Transit ${transitDate}`,
    headline,
    overallVerdict,
    executiveOverview,
    supportingFactors,
    watchOutFactors,
    domainPredictions,
    timelineTitle: `Sudarshana Chakra 6-Year Rolling Timeline (Age ${sudarshana.currentAge}–${sudarshana.currentAge + 5})`,
    timelineSubtitle: 'Each running year activates one synchronized house across Lagna, Moon, and Sun rings simultaneously.',
    timeline,
    deityAndMantras,
    remedies,
    ethicsNote: ETHICS_BANNER,
  };
}

export type ChakraSubKey = 'sbc' | 'sudarshana' | 'kota' | 'sanghatta' | 'kurma' | 'kalanala';

/**
 * Build a strictly scoped interpretive reading for ONE specific chakra sub-view,
 * ensuring zero cross-chakra leakage (e.g., SBC shows only SBC 5-pillar Vedha info & predictions;
 * Sudarshana holds the 6-year rolling timeline; Kota holds Kota Swami/Pala fortress defense; etc.).
 */
export function buildSingleChakraReading(params: {
  chakra: ChakraSubKey;
  bundle: ChakrasBundleResult;
  natalPlanets: PlanetPosition[];
  jaimini: JaiminiResult;
  birthYear: number;
  nativeName: string;
  sbcMode?: 'natal' | 'transit';
}): SystemDescriptiveReading {
  const { chakra, bundle, jaimini, birthYear, nativeName, sbcMode = 'transit' } = params;
  const { sarvatobhadra, sudarshana, kota, sanghatta, kurma, kalanala, transitDate } = bundle;
  const primaryIshta = derivePrimaryIshtaDevata(jaimini);

  if (chakra === 'sbc') {
    const isNatal = sbcMode === 'natal';
    const modeLabel = isNatal ? 'Natal' : 'Transit';
    const momentPhrase = isNatal ? `at birth (${transitDate})` : `on ${transitDate}`;
    const planetsNoun = isNatal ? 'natal' : 'transiting';
    const pillars = sarvatobhadra.targetVedhaSummary;
    const protectedPillars = pillars.filter((t) => t.status === 'Protected (Shubha)');
    const afflictedPillars = pillars.filter((t) => t.status === 'Afflicted (Papa)');
    const mixedPillars = pillars.filter((t) => t.status === 'Mixed Vedha');
    const clearPillars = pillars.filter((t) => t.status === 'Clear');

    const overallVerdict: SystemDescriptiveReading['overallVerdict'] =
      afflictedPillars.length >= 3
        ? 'Cautious'
        : protectedPillars.length >= 3
          ? 'Favorable'
          : protectedPillars.length >= 2 && afflictedPillars.length === 0
            ? 'Favorable'
            : afflictedPillars.length <= 1
              ? 'Moderately Favorable'
              : 'Mixed';

    const headline =
      afflictedPillars.length >= 3
        ? `3-of-5 Convergence Alert (${transitDate}) — ${afflictedPillars.length} of 5 Pillars Under Malefic Rays`
        : protectedPillars.length >= 3
          ? `3-of-5 Benefic Convergence (${transitDate}) — ${protectedPillars.length} of 5 Pillars Shielded`
          : overallVerdict === 'Favorable'
            ? `Well-Protected ${modeLabel} SBC Vedha Field (${transitDate}) — ${protectedPillars.length} of 5 Pillars Shielded`
            : `Mixed ${modeLabel} SBC Vedha Balance (${transitDate}) — ${protectedPillars.length} Protected, ${mixedPillars.length} Mixed, ${afflictedPillars.length} Afflicted`;

    const sbcPapaPlanets = afflictedPillars.flatMap((p) =>
      p.maleficVedha.map((s) => s.split(' ')[0] as PlanetId),
    );
    const sbcShubhaPlanets = protectedPillars.flatMap((p) =>
      p.beneficVedha.map((s) => s.split(' ')[0] as PlanetId),
    );
    const shantiPlanet: PlanetId =
      sbcPapaPlanets.find((p) => p in PLANET_DEITY_PROFILES) ?? 'Saturn';
    const supportPlanet: PlanetId =
      sbcShubhaPlanets.find((p) => p in PLANET_DEITY_PROFILES) ?? 'Jupiter';

    const pillarEffects: Record<string, { malefic: string; benefic: string; mixed: string; clear: string }> = {
      'Janma Nakshatra': {
        malefic: 'fatigue, acute stress, bodily strain, or feeling blocked on personal plans',
        benefic: 'mental clarity, vitality boost, and smooth personal progress',
        mixed: 'active personal developments buffered between pressure and clarity',
        clear: 'unobstructed emotional poise and steady personal momentum',
      },
      'Janma Rashi': {
        malefic: 'emotional restlessness, domestic tension, or feeling unsupported by surroundings',
        benefic: 'emotional peace, a supportive environment, and a stable mindset',
        mixed: 'shifting domestic dynamics cushioned by constructive support',
        clear: 'a calm, stable emotional baseline and domestic environment',
      },
      'Name Sound (Akshara)': {
        malefic: 'misunderstandings, workplace friction, unwanted scrutiny, or reputation sensitivity',
        benefic: 'recognition, praise, public visibility, and smooth negotiations',
        mixed: 'high visibility requiring careful wording to convert pressure into gains',
        clear: 'steady reputation and low external scrutiny around name-linked work',
      },
      'Janma Tithi Group': {
        malefic: 'unexpected expenses, delayed payments, cash-flow pressure, or reduced comfort',
        benefic: 'financial inflow, pleasant purchases, comfort, or celebratory moments',
        mixed: 'active inflows alongside outgoing expenses — keep budgets deliberate',
        clear: 'unobstructed cash-flow rhythm and balanced comfort',
      },
      'Janma Weekday': {
        malefic: 'low stamina, slower recovery from fatigue, or energy dips',
        benefic: 'physical resilience, steady energy, and faster recovery rhythm',
        mixed: 'moderate stamina where pacing and rest offset strain cleanly',
        clear: 'steady baseline stamina and routine resilience',
      },
    };

    const deep = sarvatobhadra.deepAnalysis;
    const domainPredictions: SystemDomainPrediction[] = pillars.map((p) => {
      const fx = pillarEffects[p.target] ?? {
        malefic: 'friction and pacing pressure',
        benefic: 'protection and steady openings',
        mixed: 'active alternating ease and friction',
        clear: 'unobstructed steady progress',
      };
      const net = p.netBalance ?? p.beneficVedha.length - p.maleficVedha.length;
      const netLabel = net > 0 ? `+${net}` : String(net);
      const wScore = p.weightedScore;
      const wLabel = wScore !== undefined ? ` · Weighted ${wScore > 0 ? `+${wScore}` : wScore}` : '';
      const occTail =
        p.directOccupants && p.directOccupants.length > 0
          ? ` Direct occupation (Samyukta): ${p.directOccupants.join(', ')} sits directly on this pillar (stronger than projected Vedha).`
          : '';
      const bhangaTail = p.vedhaBhangaNote ? ` ${p.vedhaBhangaNote}` : '';
      const stnTail = p.hasStambhana ? ' Stationary (Stambhana) pinpoint intensity spike active.' : '';
      const pairHit = deep?.pairCombinations.find((pc) => pc.targetLabel.startsWith(p.target));
      const pairTail = pairHit ? ` Pair yoga: ${pairHit.comboName} (${pairHit.planets.join(' + ')}).` : '';
      return {
        domain: `${p.target} (${p.label})`,
        outlook:
          p.status === 'Protected (Shubha)'
            ? 'Favorable'
            : p.status === 'Afflicted (Papa)'
              ? 'Caution'
              : p.status === 'Mixed Vedha'
                ? 'Mixed'
                : 'Supportive',
        ruleBasis: `${p.status} · Net ${netLabel}${wLabel} · Shubha: ${p.beneficVedha.length > 0 ? p.beneficVedha.join(', ') : 'None'} · Papa: ${p.maleficVedha.length > 0 ? p.maleficVedha.join(', ') : 'None'}${p.directOccupants && p.directOccupants.length > 0 ? ` · Direct: ${p.directOccupants.join(', ')}` : ''}`,
        interpretation:
          p.status === 'Afflicted (Papa)'
            ? `Malefic ${planetsNoun} rays (${p.maleficVedha.join(', ')}) pierce your ${p.target} ${momentPhrase}, signaling ${fx.malefic}.${occTail}${pairTail}${stnTail}`
            : p.status === 'Protected (Shubha)'
              ? `Benefic ${planetsNoun} rays (${p.beneficVedha.join(', ')}) support your ${p.target} ${momentPhrase}, favoring ${fx.benefic}.${occTail}${pairTail}${stnTail}`
              : p.status === 'Mixed Vedha'
                ? `Both benefic (${p.beneficVedha.join(', ')}) and malefic (${p.maleficVedha.join(', ')}) ${planetsNoun} rays intersect your ${p.target}, indicating ${fx.mixed}.${occTail}${bhangaTail}${pairTail}${stnTail}`
                : p.directOccupants && p.directOccupants.length > 0
                  ? `${p.directOccupants.join(', ')} directly occupies your ${p.target} ${momentPhrase}, activating ${fx.mixed}.${stnTail}`
                  : `No ${planetsNoun} rays pierce your ${p.target} ${momentPhrase}, preserving ${fx.clear}.`,
        lineage: 'Narada Samhita — 9×9 Sarvatobhadra Chakra',
      };
    });

    const stnList = sarvatobhadra.stationaryPlanets ?? [];
    const stnSentence =
      stnList.length > 0
        ? ` Stationary (Stambhana) planets intensifying Vedha: ${stnList.join(', ')}.`
        : '';
    const convSentence = sarvatobhadra.convergence
      ? ` ${sarvatobhadra.convergence.summary}`
      : '';
    const deepHighlights: string[] = [];
    if (deep) {
      const karmaStar = deep.sensitiveStars.find((s) => s.id === 'karma');
      const vainStar = deep.sensitiveStars.find((s) => s.id === 'vainashika');
      const abhStar = deep.sensitiveStars.find((s) => s.id === 'abhisheka');
      if (deep.directOccupationsSummary.length > 0) {
        deepHighlights.push(`Direct occupation alert: ${deep.directOccupationsSummary.join('; ')}.`);
      }
      if (karmaStar && karmaStar.status !== 'Clear') {
        deepHighlights.push(`Karma (10th) star ${karmaStar.nakshatra28Name} is ${karmaStar.status} (${karmaStar.weightedScore > 0 ? `+${karmaStar.weightedScore}` : karmaStar.weightedScore}).`);
      }
      if (vainStar && vainStar.status === 'Afflicted (Papa)') {
        deepHighlights.push(`Vainashika (23rd) danger star ${vainStar.nakshatra28Name} receives Papa rays (${vainStar.maleficVedha.join(', ')}) — exercise extra risk control.`);
      }
      if (abhStar && abhStar.status === 'Protected (Shubha)') {
        deepHighlights.push(`Raj / Abhisheka (27th) star ${abhStar.nakshatra28Name} is illuminated by Shubha rays (${abhStar.beneficVedha.join(', ')}).`);
      }
      if (deep.pairCombinations.length > 0) {
        deepHighlights.push(
          `Key pair yoga(s): ${deep.pairCombinations
            .slice(0, 2)
            .map((pc) => `${pc.comboName} on ${pc.targetLabel}`)
            .join('; ')}.`,
        );
      }
    }

    return {
      systemKey: 'chakras',
      systemTitle: `9×9 ${modeLabel} Sarvatobhadra Chakra Reading & Vedha Guidance`,
      subtitle: `${nativeName} · 5 Natal Pillars, 10 Sensitive Stars & Swara ("${bundle.nameSound}") · ${modeLabel} ${transitDate}`,
      headline,
      overallVerdict,
      executiveOverview: [
        `${isNatal ? 'In the birth chart' : `On ${transitDate}`}, ${nativeName}'s five Sarvatobhadra natal pillars — Janma Nakshatra (${sarvatobhadra.natalMarkers.janmaNakshatra}), Janma Rashi (${sarvatobhadra.natalMarkers.janmaRashi}), Tithi Group (${sarvatobhadra.natalMarkers.janmaTithiGroup}), Weekday (${sarvatobhadra.natalMarkers.janmaVara}), and Name Sound ("${bundle.nameSound}") — show ${protectedPillars.length} protected by ${modeLabel.toLowerCase()} Shubha Vedha, ${mixedPillars.length} mixed (Vedha Bhanga), ${afflictedPillars.length} receiving Papa Vedha, and ${clearPillars.length} clear.${deep ? ` Overall intensity: ${deep.overallIntensityLabel} (Weighted score ${deep.totalWeightedScore > 0 ? `+${deep.totalWeightedScore}` : deep.totalWeightedScore}).` : ''}${convSentence}`,
        `Each ${planetsNoun} planet casts a Front (straight) ray plus Left diagonal (direct) or Right diagonal (retrograde), weighted by motion state (Stambhana, Vakra, Atichara, Manda) and direct occupation (Samyukta). Dynamic benefic/malefic classification respects Moon Paksha and Mercury conjunctions.${stnSentence}${deepHighlights.length > 0 ? ` ${deepHighlights.join(' ')}` : ''}`,
      ],
      supportingFactors:
        protectedPillars.length > 0
          ? protectedPillars.map((p) => `${p.target} (${p.label}) receives ${modeLabel.toLowerCase()} Shubha Vedha from ${p.beneficVedha.join(', ')}.`)
          : [`Clear unobstructed pillars allow steady self-directed effort without ${modeLabel.toLowerCase()} Vedha interference.`],
      watchOutFactors:
        afflictedPillars.length > 0
          ? afflictedPillars.map((p) => `${p.target} (${p.label}) receives ${modeLabel.toLowerCase()} Papa Vedha from ${p.maleficVedha.join(', ')}.`)
          : [`No pure ${modeLabel.toLowerCase()} Papa Vedha pillars are active ${momentPhrase}.`],
      domainPredictions,
      timelineTitle: '',
      timelineSubtitle: '',
      timeline: [],
      deityAndMantras: [
        primaryIshta,
        makeDeityCard(
          'System Adhi-Devata',
          supportPlanet,
          sbcShubhaPlanets.length > 0
            ? `${supportPlanet} casts protective ${modeLabel.toLowerCase()} Shubha Vedha onto your Sarvatobhadra pillars ${momentPhrase}.`
            : `Propitiating ${supportPlanet} nurtures clear discernment across the 9×9 Sarvatobhadra grid.`,
          'Narada Samhita — 9×9 Sarvatobhadra Tradition',
        ),
        makeDeityCard(
          'Protective / Shanti Deity',
          shantiPlanet,
          sbcPapaPlanets.length > 0
            ? `${shantiPlanet} casts ${modeLabel.toLowerCase()} Papa Vedha onto one or more Sarvatobhadra pillars ${momentPhrase}; gentle mantra & charity harmonize the ray.`
            : `No acute ${modeLabel.toLowerCase()} SBC Papa Vedha is active; invoking ${shantiPlanet}'s presiding deity reinforces long-term equanimity.`,
          'Narada Samhita SBC Shanti Tradition',
        ),
      ],
      remedies: [
        {
          category: 'Mantra & Prayer',
          costTier: 'Free',
          title: `SBC Vedha Shield (${PLANET_DEITY_PROFILES[shantiPlanet].adhiDevata.split('/')[0].trim()})`,
          action: `Chant "${primaryIshta.mantraTransliteration}" daily, and add 27 repetitions of "${PLANET_DEITY_PROFILES[shantiPlanet].mantraTransliteration}" on ${PLANET_DEITY_PROFILES[shantiPlanet].vrataDay}.`,
          targetBasis: `${modeLabel} SBC Vedha field (${shantiPlanet})`,
          traditionalBasis: 'Calm devotional focus offsets reactive stress from piercing Vedha rays.',
          citation: 'Narada Samhita & BPHS Ch. 84',
        },
        {
          category: 'Behavioral / Seva',
          costTier: 'Free',
          title: `Mindful Pacing for Afflicted Pillars`,
          action: PLANET_DEITY_PROFILES[shantiPlanet].behavioralSeva,
          targetBasis: afflictedPillars.length > 0 ? afflictedPillars.map((p) => p.target).join(', ') : `Balanced ${modeLabel.toLowerCase()} SBC field`,
          traditionalBasis: 'Aligning daily habits with constructive restraint reduces friction indicated by Papa Vedha.',
          citation: 'Narada Samhita SBC Tradition',
        },
        {
          category: 'Charity (Dana)',
          costTier: 'Low Cost',
          title: `SBC ${modeLabel} Dana (${shantiPlanet})`,
          action: PLANET_DEITY_PROFILES[shantiPlanet].danaAction,
          targetBasis: `Sarvatobhadra ${modeLabel.toLowerCase()} Papa Vedha ray (${shantiPlanet})`,
          traditionalBasis: 'Modest targeted Dana on the casting planet’s weekday is classical Vedic Shanti.',
          citation: 'BPHS Ch. 84 (Graha Shanti Dana)',
        },
      ],
      ethicsNote: ETHICS_BANNER,
    };
  }

  if (chakra === 'sudarshana') {
    const activeSudRow = sudarshana.houses[sudarshana.currentAgeHouse - 1] ?? sudarshana.houses[0];
    const timeline: TimelineMilestone[] = [];
    for (let offset = 0; offset < 6; offset++) {
      const age = sudarshana.currentAge + offset;
      const calYear = birthYear + age - 1;
      const hNum = ((age - 1) % 12) + 1;
      const row = sudarshana.houses[hNum - 1];
      const allOccupants = Array.from(new Set([...row.lagnaPlanets, ...row.chandraPlanets, ...row.suryaPlanets]));
      const hasBenefic = allOccupants.some((p) => p === 'Jupiter' || p === 'Venus' || p === 'Mercury' || p === 'Moon');
      const hasHard = allOccupants.some((p) => p === 'Saturn' || p === 'Mars' || p === 'Rahu' || p === 'Ketu');

      const tone: TimelineMilestone['tone'] =
        hNum === 6 || hNum === 8 || hNum === 12
          ? hasBenefic ? 'Mixed' : 'Caution'
          : hasBenefic && !hasHard
            ? 'Favorable'
            : 'Productive';

      timeline.push({
        id: `sudarshana-age-${age}`,
        windowLabel: `Age ${age} (H${hNum})`,
        calendarSpan: `${calYear}–${calYear + 1}`,
        title: `Sudarshana House ${hNum}: ${row.lagnaSign} / ${row.chandraSign} / ${row.suryaSign}`,
        tone,
        isCurrent: offset === 0,
        triggerRule: `BPHS Ch. 67 Triple Wheel: Lagna ${row.lagnaSign}${row.lagnaPlanets.length ? ` (${row.lagnaPlanets.join(',')})` : ''} · Moon ${row.chandraSign}${row.chandraPlanets.length ? ` (${row.chandraPlanets.join(',')})` : ''} · Sun ${row.suryaSign}${row.suryaPlanets.length ? ` (${row.suryaPlanets.join(',')})` : ''}`,
        prediction: `Focus centers on ${HOUSE_THEMES_SHORT[hNum]}.${allOccupants.length > 0 ? ` Natal ${allOccupants.join(', ')} sit inside this year's triple-wheel slice and actively shape results.` : ' No natal planets crowd this house across the three wheels, keeping developments straightforward and responsive to effort.'}`,
        guidance:
          hNum === 6 || hNum === 8 || hNum === 12
            ? `Treat Age ${age} as a year for restructuring, health care, research, and clearing old obligations rather than over-leveraging.`
            : `Use Age ${age} proactively to build momentum in ${HOUSE_THEMES_SHORT[hNum]}.`,
        lineage: 'BPHS Ch. 67 — Sudarshana Chakra',
      });
    }

    const activeOccupants = Array.from(
      new Set([...activeSudRow.lagnaPlanets, ...activeSudRow.chandraPlanets, ...activeSudRow.suryaPlanets]),
    );
    const activeRingLord = SIGNS[SIGNS.findIndex((s) => s.english === activeSudRow.lagnaSign)]?.lord ?? 'Sun';
    const isDusthanaYear = [6, 8, 12].includes(sudarshana.currentAgeHouse);

    return {
      systemKey: 'chakras',
      systemTitle: 'Sudarshana Chakra Reading & 6-Year Annual Timeline',
      subtitle: `${nativeName} · Running Age ${sudarshana.currentAge} (House ${sudarshana.currentAgeHouse}) · As of ${transitDate}`,
      headline: `Sudarshana House ${sudarshana.currentAgeHouse} Active — ${activeSudRow.lagnaSign} / ${activeSudRow.chandraSign} / ${activeSudRow.suryaSign}`,
      overallVerdict: isDusthanaYear ? 'Mixed' : 'Moderately Favorable',
      executiveOverview: [
        `Your Sudarshana Chakra (running age ${sudarshana.currentAge}, birthday-adjusted to ${transitDate}) activates House ${sudarshana.currentAgeHouse} simultaneously across all three concentric rings — Lagna (${activeSudRow.lagnaSign}), Chandra (${activeSudRow.chandraSign}), and Surya (${activeSudRow.suryaSign}).`,
        `Across the year, core energy concentrates on ${HOUSE_THEMES_SHORT[sudarshana.currentAgeHouse]}.${activeOccupants.length > 0 ? ` Natal ${activeOccupants.join(', ')} occupy this triple-wheel slice and color how events unfold.` : ' Because the active slice is free of natal planetary crowding, outcomes respond cleanly to consistent effort.'}`,
      ],
      supportingFactors: [
        `All three reference frames synchronize on House ${sudarshana.currentAgeHouse} (${HOUSE_THEMES_SHORT[sudarshana.currentAgeHouse]}).`,
        `Lagna ring sign ${activeSudRow.lagnaSign} is ruled by ${activeRingLord}, providing a clear focal lord for annual pacing.`,
      ],
      watchOutFactors: isDusthanaYear
        ? [`House ${sudarshana.currentAgeHouse} is a dusthana annual slice—favor consolidation, well-being, and debt/obligation clearing over high-risk expansion.`]
        : ['Verify annual timing alongside your active Mahadasha/Antardasha before making irreversible commitments.'],
      domainPredictions: [
        {
          domain: 'Lagna Ring (Physical Life & Direction)',
          outlook: isDusthanaYear ? 'Mixed' : 'Supportive',
          ruleBasis: `House ${sudarshana.currentAgeHouse}: ${activeSudRow.lagnaSign}${activeSudRow.lagnaPlanets.length ? ` (${activeSudRow.lagnaPlanets.join(', ')})` : ''}`,
          interpretation: `Shapes tangible outward circumstances and personal initiatives linked to ${HOUSE_THEMES_SHORT[sudarshana.currentAgeHouse]}.`,
          lineage: 'BPHS Ch. 67 — Sudarshana Lagna Ring',
        },
        {
          domain: 'Chandra Ring (Mind & Relationships)',
          outlook: activeSudRow.chandraPlanets.length > 0 ? 'Mixed' : 'Supportive',
          ruleBasis: `House ${sudarshana.currentAgeHouse}: ${activeSudRow.chandraSign}${activeSudRow.chandraPlanets.length ? ` (${activeSudRow.chandraPlanets.join(', ')})` : ''}`,
          interpretation: `Reflects how emotional rhythm and close relationships experience this year's theme.`,
          lineage: 'BPHS Ch. 67 — Sudarshana Chandra Ring',
        },
        {
          domain: 'Surya Ring (Vitality, Career & Recognition)',
          outlook: 'Supportive',
          ruleBasis: `House ${sudarshana.currentAgeHouse}: ${activeSudRow.suryaSign}${activeSudRow.suryaPlanets.length ? ` (${activeSudRow.suryaPlanets.join(', ')})` : ''}`,
          interpretation: `Highlights authority, visibility, and vitality connected to ${HOUSE_THEMES_SHORT[sudarshana.currentAgeHouse]}.`,
          lineage: 'BPHS Ch. 67 — Sudarshana Surya Ring',
        },
      ],
      timelineTitle: `Sudarshana Chakra 6-Year Rolling Timeline (Age ${sudarshana.currentAge}–${sudarshana.currentAge + 5})`,
      timelineSubtitle: 'Each running year activates one synchronized house across Lagna, Moon, and Sun rings simultaneously.',
      timeline,
      deityAndMantras: [
        primaryIshta,
        makeDeityCard(
          'System Adhi-Devata',
          activeRingLord,
          `${activeRingLord} rules your active Sudarshana Lagna ring sign (${activeSudRow.lagnaSign}) for running age ${sudarshana.currentAge}.`,
          'BPHS Ch. 67 — Sudarshana Annual Lord',
        ),
      ],
      remedies: [
        {
          category: 'Mantra & Prayer',
          costTier: 'Free',
          title: `Annual Ring Lord Alignment (${activeRingLord})`,
          action: `Chant 27 repetitions of "${PLANET_DEITY_PROFILES[activeRingLord].mantraTransliteration}" on ${PLANET_DEITY_PROFILES[activeRingLord].vrataDay} during Age ${sudarshana.currentAge}.`,
          targetBasis: `Sudarshana House ${sudarshana.currentAgeHouse} (${activeSudRow.lagnaSign})`,
          traditionalBasis: 'Honoring the ruler of the active annual slice steadies focus and decision quality.',
          citation: 'BPHS Ch. 67 & Ch. 84',
        },
        {
          category: 'Behavioral / Seva',
          costTier: 'Free',
          title: `Practical Focus for House ${sudarshana.currentAgeHouse}`,
          action: PLANET_DEITY_PROFILES[activeRingLord].behavioralSeva,
          targetBasis: `Age ${sudarshana.currentAge} annual house themes`,
          traditionalBasis: 'Constructive daily habits align personal effort with the Sudarshana progression.',
          citation: 'BPHS Ch. 67',
        },
      ],
      ethicsNote: ETHICS_BANNER,
    };
  }

  if (chakra === 'kota') {
    const innerMalefics = kota.zones
      .filter((z) => z.zone.startsWith('Stambha') || z.zone.startsWith('Madhya'))
      .flatMap((z) => z.transitingPlanets.filter((p) => p.nature === 'Malefic'));
    const innerBenefics = kota.zones
      .filter((z) => z.zone.startsWith('Stambha') || z.zone.startsWith('Madhya'))
      .flatMap((z) => z.transitingPlanets.filter((p) => p.nature === 'Benefic'));
    const shantiPlanet: PlanetId = innerMalefics[0]?.planet ?? kota.kotaPala;

    return {
      systemKey: 'chakras',
      systemTitle: 'Kota Chakra Fortress Defense Reading & Remedies',
      subtitle: `${nativeName} · Kota Swami ${kota.kotaSwami} · Kota Pala ${kota.kotaPala} · Transit ${transitDate}`,
      headline: `Kota Fortress Status: ${kota.verdict}`,
      overallVerdict:
        kota.verdict === 'Well Protected'
          ? 'Favorable'
          : kota.verdict.startsWith('Alert')
            ? 'Cautious'
            : 'Mixed',
      executiveOverview: [
        `In the Kota Chakra (fortress defense model), your fort lord (Kota Swami) is ${kota.kotaSwami} and fort guard (Kota Pala) is ${kota.kotaPala}. On ${transitDate}, the verdict is "${kota.verdict}".`,
        kota.summary,
      ],
      supportingFactors: [
        innerBenefics.length > 0
          ? `Benefic defender(s) inside Stambha/Madhya: ${innerBenefics.map((b) => `${b.planet} (${b.nakshatra})`).join(', ')}.`
          : `No heavy inner-fort malefic siege is reported without mitigation on ${transitDate}.`,
        `Kota Swami (${kota.kotaSwami}) and Kota Pala (${kota.kotaPala}) define the core defensive anchors.`,
      ],
      watchOutFactors:
        innerMalefics.length > 0
          ? innerMalefics.map((m) => `${m.planet} transits inner fort star ${m.nakshatra} — prioritize rest, calm boundaries, and careful risk management.`)
          : ['All four fortress rings remain balanced; maintain regular health and routine hygiene.'],
      domainPredictions: kota.zones.map((z) => {
        const malCount = z.transitingPlanets.filter((p) => p.nature === 'Malefic').length;
        const benCount = z.transitingPlanets.filter((p) => p.nature === 'Benefic').length;
        const isInner = z.zone.startsWith('Stambha') || z.zone.startsWith('Madhya');
        return {
          domain: z.zone,
          outlook:
            isInner && malCount > 0 && benCount === 0
              ? 'Caution'
              : malCount > 0 && benCount > 0
                ? 'Mixed'
                : benCount > 0
                  ? 'Favorable'
                  : 'Supportive',
          ruleBasis: `${z.transitingPlanets.length} transiting planet(s) (${benCount} benefic, ${malCount} malefic)`,
          interpretation:
            z.transitingPlanets.length > 0
              ? `${z.transitingPlanets.map((t) => `${t.planet} (${t.nature}) in ${t.nakshatra}`).join(', ')}. ${z.riskNote}`
              : `No transiting planets occupy this zone on ${transitDate}. ${z.riskNote}`,
          lineage: 'Narada Samhita / Muhurta Chintamani — Kota Chakra',
        };
      }),
      timelineTitle: '',
      timelineSubtitle: '',
      timeline: [],
      deityAndMantras: [
        primaryIshta,
        makeDeityCard(
          'System Adhi-Devata',
          kota.kotaSwami,
          `${kota.kotaSwami} is your Kota Swami (Lord of the Inner Fortress), presiding over resilience and protection across transits.`,
          'Classical Kota Chakra & BPHS Ch. 84',
        ),
        makeDeityCard(
          'Protective / Shanti Deity',
          shantiPlanet,
          innerMalefics.length > 0
            ? `${shantiPlanet} currently occupies the inner fortress on ${transitDate}; propitiating its presiding deity calms fortress pressure.`
            : `${kota.kotaPala} serves as your Kota Pala (Fort Guard), reinforcing transit stability.`,
          'Classical Kota Shanti Tradition',
        ),
      ],
      remedies: [
        {
          category: 'Behavioral / Seva',
          costTier: 'Free',
          title: `Fortress Strengthening via Kota Swami (${kota.kotaSwami})`,
          action: PLANET_DEITY_PROFILES[kota.kotaSwami].behavioralSeva,
          targetBasis: `Kota Swami ${kota.kotaSwami} · Kota Pala ${kota.kotaPala}`,
          traditionalBasis: 'Strengthening the fort lord through steady habits supports resilience and calm.',
          citation: 'Classical Kota Chakra Tradition',
        },
        {
          category: 'Charity (Dana)',
          costTier: 'Low Cost',
          title: `Inner-Fort Pacification Dana (${shantiPlanet})`,
          action: PLANET_DEITY_PROFILES[shantiPlanet].danaAction,
          targetBasis: `${shantiPlanet} Kota presence`,
          traditionalBasis: 'Modest Dana on the transiting planet’s weekday softens inner-fort strain.',
          citation: 'BPHS Ch. 84 (Graha Shanti Dana)',
        },
      ],
      ethicsNote: ETHICS_BANNER,
    };
  }

  if (chakra === 'sanghatta') {
    const afflicted = sanghatta.sensitivePoints.filter((s) => s.status === 'Afflicted by Malefic');
    const supported = sanghatta.sensitivePoints.filter((s) => s.status === 'Supported by Benefic');
    const shantiPlanet: PlanetId =
      (afflicted.flatMap((a) => a.transitingPlanets).find((p) => p in PLANET_DEITY_PROFILES) as PlanetId | undefined) ??
      'Moon';

    return {
      systemKey: 'chakras',
      systemTitle: 'Sanghatta Chakra Sensitivity Reading & Guidance',
      subtitle: `${nativeName} · Sensitive Offsets from ${sanghatta.janmaNakshatra} · Transit ${transitDate}`,
      headline:
        afflicted.length === 0
          ? `All 6 Sanghatta Points Clear of Malefic Pressure (${transitDate})`
          : `${afflicted.length} of 6 Sanghatta Sensitive Offsets Under Malefic Transit`,
      overallVerdict:
        afflicted.length === 0 ? 'Favorable' : afflicted.length === 1 ? 'Mixed' : 'Cautious',
      executiveOverview: [
        `Sanghatta Chakra tracks six classical sensitive nakshatra offsets (1st, 4th, 10th, 16th, 18th, and 23rd) counted from your Janma Nakshatra (${sanghatta.janmaNakshatra}).`,
        sanghatta.summary,
      ],
      supportingFactors:
        supported.length > 0
          ? supported.map((s) => `${s.name} (${s.nakshatraName}) is supported by benefic transit ${s.transitingPlanets.join(', ')}.`)
          : ['No benefic pressure anomalies; clear offsets remain calm and stable.'],
      watchOutFactors:
        afflicted.length > 0
          ? afflicted.map((s) => `${s.name} (${s.nakshatraName}) is activated by ${s.transitingPlanets.join(', ')} — pace decisions and avoid unnecessary conflict.`)
          : ['All six sensitive offsets are clear of malefic transit pressure on this date.'],
      domainPredictions: sanghatta.sensitivePoints.map((sp) => ({
        domain: `${sp.name} — ${sp.nakshatraName}`,
        outlook:
          sp.status === 'Afflicted by Malefic'
            ? 'Caution'
            : sp.status === 'Supported by Benefic'
              ? 'Favorable'
              : 'Supportive',
        ruleBasis: `Offset +${sp.offset} from ${sanghatta.janmaNakshatra} · ${sp.status}`,
        interpretation:
          sp.transitingPlanets.length > 0
            ? `${sp.transitingPlanets.join(', ')} transit this sensitive nakshatra on ${transitDate} (${sp.status}).`
            : `No planets transit ${sp.nakshatraName} on ${transitDate}.`,
        lineage: 'Narada Samhita / Brihat Samhita — Sanghatta Chakra',
      })),
      timelineTitle: '',
      timelineSubtitle: '',
      timeline: [],
      deityAndMantras: [
        primaryIshta,
        makeDeityCard(
          'Protective / Shanti Deity',
          shantiPlanet,
          afflicted.length > 0
            ? `${shantiPlanet} transits an afflicted Sanghatta sensitive nakshatra on ${transitDate}.`
            : 'Calm lunar devotion nurtures emotional poise across all six Sanghatta offsets.',
          'Classical Sanghatta Shanti Tradition',
        ),
      ],
      remedies: [
        {
          category: 'Behavioral / Seva',
          costTier: 'Free',
          title: `Mindful Pacing (${shantiPlanet})`,
          action: PLANET_DEITY_PROFILES[shantiPlanet].behavioralSeva,
          targetBasis: afflicted.length > 0 ? afflicted.map((s) => s.name).join(', ') : 'Clear Sanghatta offsets',
          traditionalBasis: 'Deliberate, calm choices neutralize sudden pivots flagged by sensitive nakshatra offsets.',
          citation: 'Narada Samhita — Sanghatta Chakra',
        },
        {
          category: 'Mantra & Prayer',
          costTier: 'Free',
          title: `Sanghatta Calm Chant (${PLANET_DEITY_PROFILES[shantiPlanet].adhiDevata.split('/')[0].trim()})`,
          action: `Chant 27 repetitions of "${PLANET_DEITY_PROFILES[shantiPlanet].mantraTransliteration}" on ${PLANET_DEITY_PROFILES[shantiPlanet].vrataDay}.`,
          targetBasis: `${shantiPlanet} transit across sensitive offset`,
          traditionalBasis: 'Gentle mantra steadies the mind when malefics cross sensitive stars.',
          citation: 'BPHS Ch. 84',
        },
      ],
      ethicsNote: ETHICS_BANNER,
    };
  }

  if (chakra === 'kurma') {
    const activeTransitRegions = kurma.regions.filter((r) => r.transitPlanets.length > 0);
    const natalFocusRegions = kurma.regions.filter((r) => r.natalPlanets.length > 0);
    const leadTransitPlanet: PlanetId =
      (activeTransitRegions[0]?.transitPlanets[0] as PlanetId | undefined) ?? 'Jupiter';

    return {
      systemKey: 'chakras',
      systemTitle: 'Kurma Chakra Directional Reading & Guidance',
      subtitle: `${nativeName} · 9 Directional Regions from Krittika · Transit ${transitDate}`,
      headline: `${activeTransitRegions.length} Kurma Directional Sector(s) Active on ${transitDate}`,
      overallVerdict: 'Moderately Favorable',
      executiveOverview: [
        `Kurma Vibhaga Chakra maps the 27 Nakshatras into nine directional sectors (starting from Krittika in the Center) to read regional affinity, travel direction, and workspace alignment.`,
        `On ${transitDate}, ${activeTransitRegions.length} sector(s) carry live transiting planets, while ${natalFocusRegions.length} sector(s) hold your natal planetary anchors.`,
      ],
      supportingFactors:
        natalFocusRegions.length > 0
          ? natalFocusRegions.slice(0, 4).map((r) => `${r.direction} holds natal ${r.natalPlanets.join(', ')} (${r.nakshatras.join(', ')}).`)
          : ['Balanced distribution across all directional sectors.'],
      watchOutFactors: [
        'Use Kurma directions as a supportive planning lens alongside practical travel, work, and Vastu considerations rather than a rigid restriction.',
      ],
      domainPredictions: kurma.regions.map((r) => ({
        domain: `${r.direction} (${r.bodyPart})`,
        outlook: r.transitPlanets.length > 0 ? 'Mixed' : r.natalPlanets.length > 0 ? 'Favorable' : 'Supportive',
        ruleBasis: `Nakshatras: ${r.nakshatras.join(', ')}`,
        interpretation: `Natal: ${r.natalPlanets.length > 0 ? r.natalPlanets.join(', ') : 'None'} · Transit on ${transitDate}: ${r.transitPlanets.length > 0 ? r.transitPlanets.join(', ') : 'Quiet'}.`,
        lineage: 'Brihat Samhita Ch. 14 — Kurma Vibhaga Chakra',
      })),
      timelineTitle: '',
      timelineSubtitle: '',
      timeline: [],
      deityAndMantras: [
        primaryIshta,
        makeDeityCard(
          'System Adhi-Devata',
          leadTransitPlanet,
          `${leadTransitPlanet} is currently active in the Kurma directional grid on ${transitDate}.`,
          'Brihat Samhita Ch. 14 — Kurma Chakra',
        ),
      ],
      remedies: [
        {
          category: 'Behavioral / Seva',
          costTier: 'Free',
          title: 'Directional & Workspace Clarity',
          action: PLANET_DEITY_PROFILES[leadTransitPlanet].behavioralSeva,
          targetBasis: activeTransitRegions.length > 0 ? activeTransitRegions.slice(0, 2).map((r) => r.direction).join(', ') : 'Directional harmony',
          traditionalBasis: 'Keeping living and travel spaces orderly aligns well with classical Kurma direction guidance.',
          citation: 'Brihat Samhita Ch. 14',
        },
      ],
      ethicsNote: ETHICS_BANNER,
    };
  }

  // kalanala
  const vedhaSpokes = kalanala.spokes.filter((s) => s.vedhaActive);
  const activeSpokes = kalanala.spokes.filter((s) => s.transitingPlanets.length > 0);
  const shantiPlanet: PlanetId =
    (vedhaSpokes.flatMap((s) => s.transitingPlanets).find((p) => p in PLANET_DEITY_PROFILES) as PlanetId | undefined) ??
    'Sun';

  return {
    systemKey: 'chakras',
    systemTitle: 'Kalanala Chakra Solar-Spoke Reading & Remedies',
    subtitle: `${nativeName} · Transiting Sun in ${kalanala.sunNakshatra} · Transit ${transitDate}`,
    headline:
      vedhaSpokes.length > 0
        ? `Active Solar Spoke Vedha on Janma Nakshatra (${vedhaSpokes.length} spoke)`
        : `Solar Spokes Calm Around Janma Nakshatra (${transitDate})`,
    overallVerdict: vedhaSpokes.length >= 1 ? 'Mixed' : 'Favorable',
    executiveOverview: [
      `Kalanala Chakra arranges all 28 Nakshatras into 7 four-star spokes anchored to the transiting Sun's nakshatra (${kalanala.sunNakshatra} on ${transitDate}).`,
      vedhaSpokes.length > 0
        ? `${vedhaSpokes.length} spoke(s) link your Janma Nakshatra with malefic transit pressure, recommending calm pacing during travel, leadership visibility, and sensitive disputes.`
        : 'None of the 7 solar spokes cast malefic Vedha onto your Janma Nakshatra on this date, supporting steady executive execution.',
    ],
    supportingFactors: [
      `${activeSpokes.length} of 7 solar spokes carry active transiting planets around Sun in ${kalanala.sunNakshatra}.`,
      ...(vedhaSpokes.length === 0 ? ['Your Janma Nakshatra spoke is free from malefic Kalanala Vedha today.'] : []),
    ],
    watchOutFactors:
      vedhaSpokes.length > 0
        ? vedhaSpokes.map((s) => `Spoke #${s.spoke} (${s.nakshatras.join(', ')}) carries malefic Vedha (${s.transitingPlanets.join(', ')}).`)
        : ['No acute solar-spoke Vedha warning is active on this date.'],
    domainPredictions: kalanala.spokes.map((sp) => ({
      domain: `Spoke #${sp.spoke} (${sp.nakshatras[0]} axis)`,
      outlook: sp.vedhaActive ? 'Caution' : sp.transitingPlanets.length > 0 ? 'Mixed' : 'Supportive',
      ruleBasis: `${sp.nakshatras.join(' · ')}`,
      interpretation: sp.note,
      lineage: 'Narada Samhita / Muhurta Chintamani — Kalanala Chakra',
    })),
    timelineTitle: '',
    timelineSubtitle: '',
    timeline: [],
    deityAndMantras: [
      primaryIshta,
      makeDeityCard(
        'Protective / Shanti Deity',
        shantiPlanet,
        vedhaSpokes.length > 0
          ? `${shantiPlanet} activates malefic Kalanala spoke Vedha against your Janma Nakshatra on ${transitDate}.`
          : `The Sun anchors the 7-spoke Kalanala wheel from ${kalanala.sunNakshatra}; morning solar gratitude supports clarity.`,
        'Narada Samhita — Kalanala Solar Tradition',
      ),
    ],
    remedies: [
      {
        category: 'Mantra & Prayer',
        costTier: 'Free',
        title: `Solar Spoke Harmony (${PLANET_DEITY_PROFILES[shantiPlanet].adhiDevata.split('/')[0].trim()})`,
        action: `Offer quiet morning sunlight gratitude and chant 27 repetitions of "${PLANET_DEITY_PROFILES[shantiPlanet].mantraTransliteration}" on ${PLANET_DEITY_PROFILES[shantiPlanet].vrataDay}.`,
        targetBasis: `Kalanala wheel (Sun in ${kalanala.sunNakshatra})`,
        traditionalBasis: 'Honoring the solar cycle harmonizes timing and vitality across the 7 spokes.',
        citation: 'Narada Samhita & BPHS Ch. 84',
      },
      {
        category: 'Behavioral / Seva',
        costTier: 'Free',
        title: 'Measured Leadership & Travel Pacing',
        action: PLANET_DEITY_PROFILES[shantiPlanet].behavioralSeva,
        targetBasis: vedhaSpokes.length > 0 ? `Spoke #${vedhaSpokes.map((s) => s.spoke).join(', #')}` : 'Steady solar timing',
        traditionalBasis: 'Avoiding impulsive disputes protects energy during active solar-spoke transits.',
        citation: 'Muhurta Chintamani — Kalanala Chakra',
      },
    ],
    ethicsNote: ETHICS_BANNER,
  };
}

// ============================================================================
// 3. LAL KITAB DESCRIPTIVE INTERPRETATION, VARSHAPHAL TIMELINE, DEITY & UPAYAS
// ============================================================================

export function buildLalKitabReading(params: {
  lalKitab: LalKitabResult;
  natalPlanets: PlanetPosition[];
  jaimini: JaiminiResult;
  birthYear: number;
  nativeName: string;
}): SystemDescriptiveReading {
  const { lalKitab, natalPlanets, jaimini, birthYear, nativeName } = params;
  const age = lalKitab.varshaphalAge;
  const calYear = birthYear + age - 1;

  const detectedRins = lalKitab.karmicDebts.filter((r) => r.detected);
  const sleeping = lalKitab.sleepingPlanets;

  const houseByNum = new Map(lalKitab.natalHouses.map((h) => [h.house, h]));
  const varshaH1 = houseByNum.get(1)?.varshaShiftedPlanets ?? [];
  const varshaH2 = houseByNum.get(2)?.varshaShiftedPlanets ?? [];
  const varshaH4 = houseByNum.get(4)?.varshaShiftedPlanets ?? [];
  const varshaH7 = houseByNum.get(7)?.varshaShiftedPlanets ?? [];
  const varshaH8 = houseByNum.get(8)?.varshaShiftedPlanets ?? [];
  const varshaH10 = houseByNum.get(10)?.varshaShiftedPlanets ?? [];
  const varshaH11 = houseByNum.get(11)?.varshaShiftedPlanets ?? [];
  const varshaH12 = houseByNum.get(12)?.varshaShiftedPlanets ?? [];

  const beneficsInStrongVarsha = [...varshaH1, ...varshaH2, ...varshaH4, ...varshaH10, ...varshaH11].filter(
    (p) => p === 'Jupiter' || p === 'Venus' || p === 'Moon' || p === 'Mercury' || p === 'Sun',
  );
  const heavyInDusthanaVarsha = [...varshaH8, ...varshaH12].filter(
    (p) => p === 'Saturn' || p === 'Rahu' || p === 'Mars' || p === 'Ketu',
  );

  const overallVerdict: SystemDescriptiveReading['overallVerdict'] =
    beneficsInStrongVarsha.length >= 3 && heavyInDusthanaVarsha.length === 0
      ? 'Favorable'
      : heavyInDusthanaVarsha.length >= 2 && beneficsInStrongVarsha.length <= 1
        ? 'Cautious'
        : beneficsInStrongVarsha.length >= 2
          ? 'Moderately Favorable'
          : 'Mixed';

  const headline = `Lal Kitab Age ${age} Varshaphal (Cycle Year #${lalKitab.cycleYear}) — ${varshaH10.length > 0 ? `${varshaH10.join(', ')} in Karma H10` : varshaH1.length > 0 ? `${varshaH1.join(', ')} Leading H1` : 'Balanced Annual Redistribution'}`;

  const executiveOverview: string[] = [
    `Lal Kitab reads ${nativeName}'s horoscope through fixed Kalapurusha houses (House 1 = Aries through House 12 = Pisces) and shifts every natal planet into a fresh annual house each birthday via the 12-year Varshaphal chart. For running Age ${age} (${calYear}–${calYear + 1}, Cycle Year #${lalKitab.cycleYear}), your primary annual drivers are ${varshaH1.length ? `H1 (${varshaH1.join(', ')})` : 'quiet H1'}, ${varshaH10.length ? `H10 career (${varshaH10.join(', ')})` : 'steady H10 career'}, and ${varshaH11.length ? `H11 gains (${varshaH11.join(', ')})` : 'gradual H11 gains'}.`,
    sleeping.length > 0
      ? `In your natal Lal Kitab chart, ${sleeping.length} planet(s) appear as Soya Hua Graha (Sleeping Planets: ${sleeping.map((s) => `${s.planet} in H${s.house}`).join(', ')}) because they do not receive a direct Lal Kitab aspect. Rather than being "bad", sleeping planets wait for conscious activation through ethical action and their Varshaphal trigger years.`
      : 'All 9 of your natal planets receive Lal Kitab planetary aspects and are naturally awakened (Jagrata), giving responsive results when their annual Varshaphal cycles activate.',
    detectedRins.length > 0
      ? `Lal Kitab flags ${detectedRins.length} traditional Karmic Responsibility pattern(s) (${detectedRins.map((r) => r.name).join(', ')}). In an ethical, non-fearful reading, a "Rin" is never a curse—it simply highlights a relationship or family duty (such as honoring elders, caring for home harmony, or humble community service) that brings disproportionate peace when consciously tended.`
      : 'No classical Lal Kitab Karmic Rin triggers are indicated in your natal layout, indicating clean ancestral and relational continuity.',
  ];

  const supportingFactors: string[] = [];
  if (beneficsInStrongVarsha.length > 0) {
    supportingFactors.push(`Annual Varshaphal places supportive ${beneficsInStrongVarsha.join(', ')} in key prosperity/pillar houses (H1/H2/H4/H10/H11).`);
  }
  if (varshaH2.length > 0 || varshaH11.length > 0) {
    supportingFactors.push(`Wealth & Dharmasthana houses activate via ${[...varshaH2.map((p) => `${p} (H2)`), ...varshaH11.map((p) => `${p} (H11)`)].join(', ')}.`);
  }
  if (sleeping.length === 0) {
    supportingFactors.push('All natal planets are awakened (zero Sleeping Planets), helping annual efforts translate cleanly into visible outcomes.');
  }
  if (detectedRins.length === 0) {
    supportingFactors.push('Zero Lal Kitab Rin flags detected—clean family and ancestral karma baseline.');
  }

  const watchOutFactors: string[] = [];
  if (varshaH8.length > 0) {
    watchOutFactors.push(`Annual Varshaphal moves ${varshaH8.join(', ')} into House 8 (sudden changes/hidden friction)—avoid impulsive risks and prioritize health & paperwork.`);
  }
  if (varshaH12.length > 0) {
    watchOutFactors.push(`Annual Varshaphal moves ${varshaH12.join(', ')} into House 12 (expenses/rest)—budget carefully and protect sleep.`);
  }
  if (sleeping.length > 0) {
    watchOutFactors.push(`Sleeping planet(s) (${sleeping.map((s) => s.planet).join(', ')}) need deliberate routine and initiative to express their full potential.`);
  }
  if (detectedRins.length > 0) {
    watchOutFactors.push(`Ethical duty reminder: ${detectedRins.map((r) => r.name).join(', ')}—best addressed through simple, compassionate family & social conduct.`);
  }
  if (watchOutFactors.length === 0) {
    watchOutFactors.push('No heavy H8/H12 annual malefic pileups this year—maintain steady humility and avoid complacency.');
  }

  const domainPredictions: SystemDomainPrediction[] = [
    {
      domain: `Self, Vitality & Reputation (Annual H1 · Pakka Sun)`,
      outlook: varshaH1.some((p) => p === 'Jupiter' || p === 'Sun' || p === 'Moon') ? 'Favorable' : varshaH1.some((p) => p === 'Rahu' || p === 'Saturn') ? 'Mixed' : 'Supportive',
      ruleBasis: `Age ${age} Varshaphal H1: ${varshaH1.length > 0 ? varshaH1.join(', ') : 'Empty (Sun Pakka Ghar baseline)'}`,
      interpretation: varshaH1.length > 0
        ? `${varshaH1.join(' & ')} occupy the Throne (H1) this year, putting personal visibility, initiative, and self-mastery front and center.`
        : 'With H1 uncluttered this year, personal reputation stays steady and responds directly to your consistency and integrity.',
      lineage: 'Lal Kitab (1952) Varshaphal',
    },
    {
      domain: `Finances, Family & Savings (Annual H2 & H11)`,
      outlook: [...varshaH2, ...varshaH11].some((p) => p === 'Jupiter' || p === 'Venus' || p === 'Moon' || p === 'Mercury') ? 'Favorable' : 'Supportive',
      ruleBasis: `H2 (Pakka Jupiter): ${varshaH2.join(', ') || 'Empty'} · H11 (Gains): ${varshaH11.join(', ') || 'Empty'}`,
      interpretation: varshaH2.length > 0 || varshaH11.length > 0
        ? `Financial flow and family resources are actively shaped by ${[...varshaH2.map((p) => `${p} in H2`), ...varshaH11.map((p) => `${p} in H11`)].join(' and ')}; ethical savings and generosity keep gains durable.`
        : 'Income and savings follow your baseline natal rhythm without sharp volatility—focus on disciplined compounding.',
      lineage: 'Lal Kitab (1952) Varshaphal',
    },
    {
      domain: `Career, Authority & Work (Annual H10 · Pakka Saturn)`,
      outlook: varshaH10.length > 0 ? 'Favorable' : 'Supportive',
      ruleBasis: `H10 Karma Ghar: ${varshaH10.join(', ') || 'Empty (Saturn baseline)'}`,
      interpretation: varshaH10.length > 0
        ? `${varshaH10.join(', ')} enter House 10 for Age ${age}, bringing active professional responsibilities, new assignments, and public accountability.`
        : 'House 10 remains quiet in this Varshaphal—an excellent year to sharpen craft behind the scenes and prepare for upcoming leadership shifts.',
      lineage: 'Lal Kitab (1952) Varshaphal',
    },
    {
      domain: `Home, Domestic Peace & Partnerships (Annual H4 & H7)`,
      outlook: [...varshaH4, ...varshaH7].some((p) => p === 'Rahu' || p === 'Ketu') ? 'Mixed' : 'Supportive',
      ruleBasis: `H4 (Pakka Moon): ${varshaH4.join(', ') || 'Empty'} · H7 (Pakka Venus/Mercury): ${varshaH7.join(', ') || 'Empty'}`,
      interpretation: varshaH4.length > 0 || varshaH7.length > 0
        ? `Domestic comfort and key partnerships are energized by ${[...varshaH4.map((p) => `${p} in H4`), ...varshaH7.map((p) => `${p} in H7`)].join(' and ')}—prioritize transparent family dialogue.`
        : 'Home life and partnerships stay peaceful and predictable across this annual cycle.',
      lineage: 'Lal Kitab (1952) Varshaphal',
    },
    {
      domain: `Transformations, Health & Rest (Annual H8 & H12)`,
      outlook: heavyInDusthanaVarsha.length > 0 ? 'Caution' : 'Supportive',
      ruleBasis: `H8: ${varshaH8.join(', ') || 'Clear'} · H12: ${varshaH12.join(', ') || 'Clear'}`,
      interpretation: heavyInDusthanaVarsha.length > 0
        ? `${heavyInDusthanaVarsha.join(', ')} sit in H8/H12 during Age ${age}. Treat this as a quiet safeguard year: keep documentation clean, respect physical limits, and avoid speculative gambles.`
        : 'Hidden pressure houses (H8/H12) stay light this year, leaving energy clear for outward progress.',
      lineage: 'Lal Kitab (1952) Varshaphal',
    },
  ];

  // Build 6-Year Rolling Lal Kitab Varshaphal Timeline (age .. age + 5)
  const timeline: TimelineMilestone[] = [];
  for (let offset = 0; offset < 6; offset++) {
    const yrAge = Math.min(120, age + offset);
    const yrCal = birthYear + yrAge - 1;
    const lkYear = offset === 0 ? lalKitab : computeLalKitabAnalysis(natalPlanets, yrAge);
    const hMap = new Map(lkYear.natalHouses.map((h) => [h.house, h.varshaShiftedPlanets]));

    const h1 = hMap.get(1) ?? [];
    const h2 = hMap.get(2) ?? [];
    const h10 = hMap.get(10) ?? [];
    const h11 = hMap.get(11) ?? [];
    const h8 = hMap.get(8) ?? [];
    const h12 = hMap.get(12) ?? [];

    const goodCount = [...h1, ...h2, ...h10, ...h11].filter(
      (p) => p === 'Jupiter' || p === 'Venus' || p === 'Mercury' || p === 'Sun' || p === 'Moon',
    ).length;
    const dusthanaMalefics = [...h8, ...h12].filter(
      (p) => p === 'Saturn' || p === 'Rahu' || p === 'Mars' || p === 'Ketu',
    );

    const tone: TimelineMilestone['tone'] =
      goodCount >= 2 && dusthanaMalefics.length === 0
        ? 'Favorable'
        : dusthanaMalefics.length >= 2
          ? 'Caution'
          : dusthanaMalefics.length === 1 && goodCount >= 1
            ? 'Mixed'
            : 'Productive';

    const highlights: string[] = [];
    if (h1.length) highlights.push(`H1: ${h1.join(',')}`);
    if (h10.length) highlights.push(`H10: ${h10.join(',')}`);
    if (h11.length) highlights.push(`H11: ${h11.join(',')}`);
    if (h8.length) highlights.push(`H8: ${h8.join(',')}`);

    timeline.push({
      id: `lk-age-${yrAge}`,
      windowLabel: `Age ${yrAge} (C#${lkYear.cycleYear})`,
      calendarSpan: `${yrCal}–${yrCal + 1}`,
      title: `Varshaphal Cycle #${lkYear.cycleYear}${h10.length ? ` — ${h10.join(', ')} in Career H10` : h1.length ? ` — ${h1.join(', ')} in Self H1` : ''}`,
      tone,
      isCurrent: offset === 0,
      triggerRule: `Lal Kitab Annual Shift: ${highlights.length > 0 ? highlights.join(' · ') : 'Even house distribution'}`,
      prediction: `${h10.length ? `Career and public duty gain traction via ${h10.join(', ')} in H10. ` : ''}${h2.length || h11.length ? `Finances and alliances activate via ${[...h2, ...h11].join(', ')}. ` : ''}${dusthanaMalefics.length ? `Exercise patience around ${dusthanaMalefics.join(', ')} in H8/H12.` : 'Annual house shifts remain clear of heavy H8/H12 malefic clusters.'}`,
      guidance: dusthanaMalefics.length > 0
        ? `Keep simple ethical Upayas active for ${dusthanaMalefics[0]} and prioritize steady routines over sudden gambles.`
        : `Capitalize on Age ${yrAge} for structured growth in work, family stewardship, and long-term savings.`,
      lineage: 'Lal Kitab (1952) 12-Year Varshaphal',
    });
  }

  // Deity & Mantra Recommendations for Lal Kitab
  const primaryIshta = derivePrimaryIshtaDevata(jaimini);
  const focusUpayaPlanet: PlanetId =
    heavyInDusthanaVarsha[0] ??
    sleeping[0]?.planet ??
    (detectedRins[0]?.name.includes('Pitra')
      ? 'Jupiter'
      : detectedRins[0]?.name.includes('Matri')
        ? 'Moon'
        : detectedRins[0]?.name.includes('Stri')
          ? 'Venus'
          : 'Saturn');

  const deityAndMantras: DeityMantraRecommendation[] = [
    primaryIshta,
    makeDeityCard(
      'System Adhi-Devata',
      focusUpayaPlanet,
      heavyInDusthanaVarsha.length > 0
        ? `${focusUpayaPlanet} shifts into H8/H12 in your Age ${age} Lal Kitab Varshaphal—traditional Lal Kitab worship of its presiding deity keeps the year calm and grounded.`
        : sleeping.length > 0
          ? `${focusUpayaPlanet} is a Sleeping Planet (Soya Hua Graha) in your natal Lal Kitab chart; devotional remembrance awakens its constructive qualities.`
          : `${focusUpayaPlanet} anchors your current Lal Kitab house karma and ethical stewardship.`,
      'Lal Kitab Ethical Tradition & BPHS Ch. 84',
    ),
    makeDeityCard(
      'Protective / Shanti Deity',
      focusUpayaPlanet === 'Saturn' ? 'Jupiter' : 'Saturn',
      focusUpayaPlanet === 'Saturn'
        ? 'Jupiter (Pakka Ghar H2/H5/H9/H11) protects family wisdom and ethical prosperity in Lal Kitab.'
        : 'Saturn (Pakka Ghar H8/H10) governs Karma and longevity in Lal Kitab; honoring Lord Shiva / Hanuman steadies career execution.',
      'Lal Kitab Pakka Ghar Tradition',
    ),
  ];

  // Authentic, Ethical, Non-Fearful Lal Kitab Upayas (Free / Low Cost First)
  const remedies: EthicalRemedyItem[] = [
    {
      category: 'Mantra & Prayer',
      costTier: 'Free',
      title: `Daily Ishta Devata & ${focusUpayaPlanet} Pacification Mantra`,
      action: `Chant "${primaryIshta.mantraTransliteration}" each morning and "${PLANET_DEITY_PROFILES[focusUpayaPlanet].mantraTransliteration}" (27x) during Age ${age}.`,
      targetBasis: `Ishta Devata (${primaryIshta.planetBasis}) + Age ${age} Varshaphal focus (${focusUpayaPlanet})`,
      traditionalBasis: 'Devotional steadiness is the root of every classical Upaya—free, quiet, and sustainable.',
      citation: 'Jaimini Sutras & Traditional Lal Kitab Upaya',
    },
    {
      category: 'Traditional Upaya',
      costTier: 'Free',
      title: `Ethical Lal Kitab Upaya for ${focusUpayaPlanet}`,
      action: PLANET_DEITY_PROFILES[focusUpayaPlanet].lalKitabUpaya,
      targetBasis: heavyInDusthanaVarsha.length > 0
        ? `${focusUpayaPlanet} in Age ${age} Varshaphal H8/H12`
        : sleeping.length > 0
          ? `Awakening Soya Hua ${focusUpayaPlanet}`
          : `Balancing Kalapurusha ${focusUpayaPlanet}`,
      traditionalBasis: 'Lal Kitab Upayas work through humility, daily conduct, and kindness toward elders, workers, and living creatures.',
      citation: 'Lal Kitab (1952) — Ethical Upaya Principles',
    },
    ...(detectedRins.length > 0
      ? [
          {
            category: 'Behavioral / Seva' as const,
            costTier: 'Free' as const,
            title: `Compassionate Duty for ${detectedRins[0].name}`,
            action: detectedRins[0].ethicalRemedyNote,
            targetBasis: detectedRins[0].trigger,
            traditionalBasis: 'Reframed strictly as voluntary kindness and family/community stewardship—never fear or superstition.',
            citation: 'Lal Kitab Rin Principles (Non-Fearful Ethical Reading)',
          },
        ]
      : [
          {
            category: 'Behavioral / Seva' as const,
            costTier: 'Free' as const,
            title: 'Kalapurusha Home & Family Stewardship',
            action: PLANET_DEITY_PROFILES.Moon.lalKitabUpaya,
            targetBasis: 'Maintaining clean H4 domestic peace across Varshaphal shifts',
            traditionalBasis: 'Lal Kitab views harmony with mother, elders, and clean living spaces as the foundation of steady fortune.',
            citation: 'Lal Kitab (1952) — House 4 Principles',
          },
        ]),
    {
      category: 'Charity (Dana)',
      costTier: 'Low Cost',
      title: `Modest Weekly Dana (${PLANET_DEITY_PROFILES[focusUpayaPlanet].vrataDay.split('(')[0].trim()})`,
      action: PLANET_DEITY_PROFILES[focusUpayaPlanet].danaAction,
      targetBasis: `Supporting ${focusUpayaPlanet} through selfless sharing`,
      traditionalBasis: 'Small, sincere charity to those genuinely in need fulfills the spirit of Lal Kitab Upaya without financial burden.',
      citation: 'BPHS Ch. 84 & Lal Kitab Dana Tradition',
    },
  ];

  return {
    systemKey: 'lalkitab',
    systemTitle: 'Lal Kitab Descriptive Reading, Varshaphal Timeline & Ethical Upayas',
    subtitle: `${nativeName} · Kalapurusha Natal + Running Age ${age} Varshaphal (Cycle Year #${lalKitab.cycleYear})`,
    headline,
    overallVerdict,
    executiveOverview,
    supportingFactors,
    watchOutFactors,
    domainPredictions,
    timelineTitle: `6-Year Rolling Lal Kitab Varshaphal Timeline (Age ${age}–${age + 5})`,
    timelineSubtitle: 'Click any upcoming Varshaphal cycle year to see how your natal planets shift across houses and what to focus on.',
    timeline,
    deityAndMantras,
    remedies,
    ethicsNote: ETHICS_BANNER,
  };
}