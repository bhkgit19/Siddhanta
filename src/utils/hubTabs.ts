import type {
  AnalysisSubTab,
  AvInnerTabId,
  BhriguNadiSubTab,
  ChakraSubTab,
  DashaDeepDiveTab,
  JaiminiSubTab,
  KpSubTab,
} from './urlRouting';

export interface TabCatalogEntry<T extends string = string> {
  id: T;
  /** Compact in-page tab label. */
  label: string;
  /** Search/recents title. */
  title: string;
  blurb: string;
  keywords: string;
}

/** Single registries for destination sub-tabs, shared by search and breadcrumbs. */

export const DASHA_TAB_CATALOG: Array<TabCatalogEntry<DashaDeepDiveTab>> = [
  {
    id: 'overview',
    label: 'Overview',
    title: 'Dashas Overview & Key Alerts',
    blurb: 'Vimshottari, Yogini, Ashtottari & timing overview with key alerts',
    keywords: 'dasha vimshottari mahadasha antardasha period overview timing alerts',
  },
  {
    id: 'bphs-transits',
    label: 'BPHS & Transits',
    title: 'BPHS & Transits (Dashas)',
    blurb: 'Transit overlays, sensitive-band crossings & dasha audits',
    keywords: 'bphs transits gochara sensitive band crossing peak audit dasha',
  },
  {
    id: 'kp',
    label: 'KP Predictions',
    title: 'KP Sub-Lord Predictions (via Dashas)',
    blurb: 'KP cusp sub-lord promises applied to dasha periods',
    keywords: 'kp krishnamurti sub lord cusp prediction dasha period',
  },
  {
    id: 'timeline',
    label: 'Timeline & Systems',
    title: 'Dasha Timeline & All Systems',
    blurb: 'Unified multi-system dasha timeline, Yogini, Ashtottari & technical audits',
    keywords: 'timeline systems vimshottari yogini ashtottari kalachakra technical audit',
  },
];

export const JAIMINI_TAB_CATALOG: Array<TabCatalogEntry<JaiminiSubTab>> = [
  {
    id: 'predictions',
    label: 'Predictions',
    title: 'Jaimini Predictions & Life Aspects',
    blurb: 'Chara Karakas, Arudhas, Karakamsha & Chara Dasha synthesis',
    keywords: 'jaimini predictions chara karaka atmakaraka arudha upapada karakamsha dasha life aspects',
  },
  {
    id: 'foundations',
    label: 'Foundations',
    title: 'Jaimini Foundations (Karakas & Arudhas)',
    blurb: 'Chara Karaka schemes, Arudha padas, Kartari & divisional Arudhas',
    keywords: 'jaimini foundations karaka arudha pada kartari karakamsha divisional',
  },
  {
    id: 'argala',
    label: 'Argala & Aspects',
    title: 'Jaimini Argala & Rashi Aspects',
    blurb: 'Argala intervention, live transit Argala & Rashi Drishti aspects',
    keywords: 'jaimini argala aspects rashi drishti intervention transit argala',
  },
  {
    id: 'dashas',
    label: 'Dashas & Tools',
    title: 'Jaimini Dashas & Classical Tools',
    blurb: 'Chara, Narayana, Shoola, Sudasa, Mandooka & regional dasha variants',
    keywords: 'jaimini dashas tools chara narayana shoola sudasa mandooka regional longevity',
  },
];

export const CHAKRA_TAB_CATALOG: Array<TabCatalogEntry<ChakraSubTab>> = [
  {
    id: 'sbc',
    label: '9×9 Sarvatobhadra',
    title: 'Sarvatobhadra Chakra (9×9 SBC)',
    blurb: 'Natal & Transit 9×9 Vedha grid, 5 pillars & 3-step convergence',
    keywords: 'sbc sarvatobhadra 9x9 vedha nakshatra akshara name sound shubha papa natal transit',
  },
  {
    id: 'sudarshana',
    label: 'Sudarshana',
    title: 'Sudarshana Chakra',
    blurb: 'Lagna, Chandra & Surya triple wheel with 6-year rolling timeline',
    keywords: 'sudarshana triple wheel annual dasha timeline chakra',
  },
  {
    id: 'kota',
    label: 'Kota',
    title: 'Kota Chakra',
    blurb: 'Fortress transit defense, Kota Swami & Kota Pala',
    keywords: 'kota fortress stambha madhya prakara bahya swami pala chakra',
  },
  {
    id: 'sanghatta',
    label: 'Sanghatta',
    title: 'Sanghatta Chakra',
    blurb: 'Sensitive nakshatra offsets and directional vedha',
    keywords: 'sanghatta chakra sensitive nakshatra offsets directions vedha',
  },
  {
    id: 'kurma',
    label: 'Kurma',
    title: 'Kurma Chakra',
    blurb: '9 directional tortoise sectors for workspace & travel alignment',
    keywords: 'kurma chakra tortoise directions sectors workspace travel',
  },
  {
    id: 'kalanala',
    label: 'Kalanala',
    title: 'Kalanala Chakra',
    blurb: '7-spoke solar nakshatra wheel & timing guidance',
    keywords: 'kalanala chakra solar spoke nakshatra wheel timing',
  },
];

export const KP_TAB_CATALOG: Array<TabCatalogEntry<KpSubTab>> = [
  {
    id: 'milestones',
    label: 'KP Milestones',
    title: 'KP Age-by-Age Milestones',
    blurb: 'Major life timeline & KP cusp sub-lord promises',
    keywords: 'kp astrology milestones timeline age marriage career cusp sub lord promises',
  },
  {
    id: 'sub_subs',
    label: 'KP Sub-Lords & Sub-Subs',
    title: 'KP Sub-Lords & Sub-Subs',
    blurb: '12 Placidus cusps, 9 planets, SSL, A–D significators & ruling planets',
    keywords: 'kp sub lord sub-sub ssl placidus significator ruling planets csl node agents',
  },
];

export const BHRIGU_TAB_CATALOG: Array<TabCatalogEntry<BhriguNadiSubTab>> = [
  {
    id: 'overview',
    label: 'Overview & Guidance',
    title: 'Bhrigu Nadi Overview & Guidance',
    blurb: 'Bhrigu Bindu, Nadi reading & guidance synthesis',
    keywords: 'bhrigu nadi overview guidance bindu bnn',
  },
  {
    id: 'transits',
    label: 'Live Transits & Rounds',
    title: 'Bhrigu Nadi Live Transits & Slow-Planet Rounds',
    blurb: 'Jupiter 12-year & Saturn 30-year rounds with live transit activations',
    keywords: 'bhrigu nadi live transits rounds jupiter saturn slow planet',
  },
  {
    id: 'trines',
    label: 'Trines & Structure',
    title: 'Bhrigu Nadi Trines & Structure',
    blurb: '1–5–9 trines, Nadi structure & planetary links',
    keywords: 'bhrigu nadi trines structure 1 5 9',
  },
  {
    id: 'progression',
    label: 'Jupiter Progression',
    title: 'Bhrigu Nadi Jupiter Progression',
    blurb: 'Age-by-age Jupiter progression readings',
    keywords: 'bhrigu nadi jupiter progression age',
  },
  {
    id: 'bsp_nadi',
    label: 'BSP & Deva Keralam',
    title: 'Bhrigu Nadi BSP & Deva Keralam (D-150)',
    blurb: 'Bhrigu Samhita Paddhati, Dhruva Chandra Kala & Deva Keralam',
    keywords: 'bhrigu bsp samhita deva keralam d150 dhruva chandra kala nadiamsha',
  },
];

export const ANALYSIS_TAB_CATALOG: Array<TabCatalogEntry<AnalysisSubTab>> = [
  {
    id: 'ashtakavarga',
    label: 'Ashtakavarga & Transits',
    title: 'Ashtakavarga & Transits',
    blurb: 'SAV/BAV/PAV tables, executive briefing, Kakshya & Shodhya Pinda',
    keywords: 'ashtakavarga sav bav pav bindu rekha shodhya pinda kakshya vedha muntha paka lagna executive briefing',
  },
  {
    id: 'shadbala',
    label: 'Shadbala & Vimshopaka',
    title: 'Shadbala & Bhava Bala',
    blurb: 'Six-fold planetary strength, house strength & Vimshopaka',
    keywords: 'shadbala bhava bala sthana dig kala chesta naisargika drik virupa rupas strength vimshopaka',
  },
  {
    id: 'yogas',
    label: 'Yogas',
    title: 'Classical Yogas & Doshas',
    blurb: 'Raja, Dhana, Pancha Mahapurusha & Arishta combinations',
    keywords: 'yoga dosha raja dhana mahapurusha manglik kaal sarp debilitated exalted',
  },
  {
    id: 'compatibility',
    label: 'Compatibility',
    title: 'Ashtakoota Compatibility',
    blurb: '36-Guna Koota & Manglik synastry comparison across charts',
    keywords: 'compatibility matching kundli milan ashtakoota guna synastry marriage match',
  },
  {
    id: 'daily',
    label: 'Daily Timing',
    title: 'Daily Timing (Analysis)',
    blurb: 'Panchanga & intraday timing quality summary',
    keywords: 'daily timing hora choghadiya panchanga muhurta',
  },
];

export const AV_INNER_TAB_CATALOG: Array<TabCatalogEntry<AvInnerTabId>> = [
  {
    id: 'overview',
    label: 'Overview & Arc',
    title: 'Ashtakavarga Overview & Executive Briefing',
    blurb: 'SAV arc, executive briefing & actionable bindu takeaways',
    keywords: 'ashtakavarga overview executive briefing arc summary',
  },
  {
    id: 'houses_planets',
    label: 'Houses & Planets',
    title: 'Ashtakavarga Houses & Planets',
    blurb: 'Bhava-janya twelve-house predictions & planetary bindu placement',
    keywords: 'ashtakavarga houses planets bhava predictions bindu placement',
  },
  {
    id: 'tables',
    label: 'Core Tables',
    title: 'Ashtakavarga Core Tables (BAV / SAV / PAV)',
    blurb: 'Raw 8×12 Prastara, Bhinna, Sarva & live transit tables',
    keywords: 'ashtakavarga bav sav pav prastara table grid csv',
  },
  {
    id: 'deep',
    label: 'Deep & Specialized',
    title: 'Ashtakavarga Deep & Specialized Sections',
    blurb: 'All 14 advanced Ashtakavarga sections including Mahanibandha readings',
    keywords: 'ashtakavarga deep specialized advanced 14 sections mahanibandha',
  },
  {
    id: 'diagnostics',
    label: 'Diagnostics & Scanner',
    title: 'Ashtakavarga Diagnostics & Scanner',
    blurb: 'Bandhuka/Sevaka/Poshaka/Ghataka, zero-bindu affliction & event scanner',
    keywords: 'ashtakavarga diagnostics scanner bandhuka sevaka poshaka ghataka remedies',
  },
];
