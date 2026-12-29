import type {
  MainDestination,
  ReadingsSubTab,
  ToolsSubTab,
} from '../components/TodayDashboard';
import type {
  AnalysisSubTab,
  AvInnerTabId,
  BhriguNadiSubTab,
  ChakraSubTab,
  DashaDeepDiveTab,
  JaiminiSubTab,
  KpSubTab,
} from './urlRouting';
import { DEEP_SECTION_LINKS } from './ashtakavargaSections';
import {
  ANALYSIS_TAB_CATALOG,
  AV_INNER_TAB_CATALOG,
  BHRIGU_TAB_CATALOG,
  CHAKRA_TAB_CATALOG,
  DASHA_TAB_CATALOG,
  JAIMINI_TAB_CATALOG,
  KP_TAB_CATALOG,
} from './hubTabs';

export interface FeatureSearchItem {
  id: string;
  label: string;
  subtitle: string;
  section: string;
  keywords: string;
  action: () => void;
}

export interface FeatureSearchHandlers {
  onNavigateMain: (dest: MainDestination) => void;
  onNavigateReadings: (tab: ReadingsSubTab) => void;
  onNavigateDashas: (tab?: DashaDeepDiveTab) => void;
  onNavigateTools: (tab: ToolsSubTab) => void;
  onNavigateAnalysis?: (subTab: AnalysisSubTab, avTab?: AvInnerTabId, sectionId?: string) => void;
  onNavigateKp?: (tab?: KpSubTab) => void;
  onNavigateJaimini?: (tab?: JaiminiSubTab) => void;
  onNavigateChakras?: (panel?: ChakraSubTab) => void;
  onNavigateBhriguNadi?: (tab?: BhriguNadiSubTab) => void;
  onOpenNewChart: () => void;
}

/**
 * Single source of truth for searchable app features & navigation destinations.
 * Shared between the sticky header FeatureSearchBar and QuickSearchModal (Ctrl+K).
 * Route-tab entries (Dashas, Jaimini, Chakras, KP, Bhrigu Nadi, Parashari Analysis,
 * Ashtakavarga inner tabs & all 14 deep sections) are generated from registries so
 * search coverage can never drift from the actual route tabs.
 */
export function buildFeatureSearchItems(handlers: FeatureSearchHandlers): FeatureSearchItem[] {
  const {
    onNavigateMain,
    onNavigateReadings,
    onNavigateDashas,
    onNavigateTools,
    onNavigateAnalysis,
    onNavigateKp,
    onNavigateJaimini,
    onNavigateChakras,
    onNavigateBhriguNadi,
    onOpenNewChart,
  } = handlers;

  const goKp = (tab: KpSubTab = 'milestones') => {
    if (onNavigateKp) onNavigateKp(tab);
    else onNavigateMain('kp');
  };
  const goJaimini = (tab: JaiminiSubTab = 'predictions') => {
    if (onNavigateJaimini) onNavigateJaimini(tab);
    else onNavigateMain('jaimini');
  };
  const goChakras = (panel: ChakraSubTab = 'sbc') => {
    if (onNavigateChakras) onNavigateChakras(panel);
    else onNavigateMain('chakras');
  };
  const goBhrigu = (tab: BhriguNadiSubTab = 'overview') => {
    if (onNavigateBhriguNadi) onNavigateBhriguNadi(tab);
    else onNavigateMain('bhrigu_nadi');
  };
  const goAnalysis = (sub: AnalysisSubTab, avTab?: AvInnerTabId, sectionId?: string) => {
    if (onNavigateAnalysis) onNavigateAnalysis(sub, avTab, sectionId);
    else onNavigateMain('chart');
  };

  // --- Generated entries from registries -----------------------------------
  const hubTabEntries: FeatureSearchItem[] = [
    ...DASHA_TAB_CATALOG.map((tab) => ({
      id: `dest-dashas-tab-${tab.id}`,
      label: tab.title,
      subtitle: tab.blurb,
      section: 'Dashas',
      keywords: `${tab.keywords} ${tab.label.toLowerCase()}`,
      action: () => onNavigateDashas(tab.id),
    })),
    ...JAIMINI_TAB_CATALOG.map((tab) => ({
      id: `dest-jaimini-tab-${tab.id}`,
      label: tab.title,
      subtitle: tab.blurb,
      section: 'Jaimini',
      keywords: `${tab.keywords} ${tab.label.toLowerCase()}`,
      action: () => goJaimini(tab.id),
    })),
    ...CHAKRA_TAB_CATALOG.map((tab) => ({
      id: `dest-chakra-tab-${tab.id}`,
      label: tab.title,
      subtitle: tab.blurb,
      section: 'Chakras',
      keywords: `${tab.keywords} ${tab.label.toLowerCase()}`,
      action: () => goChakras(tab.id),
    })),
    ...KP_TAB_CATALOG.map((tab) => ({
      id: `dest-kp-tab-${tab.id}`,
      label: tab.title,
      subtitle: tab.blurb,
      section: 'KP Astrology',
      keywords: `${tab.keywords} ${tab.label.toLowerCase()}`,
      action: () => goKp(tab.id),
    })),
    ...BHRIGU_TAB_CATALOG.map((tab) => ({
      id: `dest-bhrigu-tab-${tab.id}`,
      label: tab.title,
      subtitle: tab.blurb,
      section: 'Bhrigu Nadi',
      keywords: `${tab.keywords} ${tab.label.toLowerCase()}`,
      action: () => goBhrigu(tab.id),
    })),
    ...ANALYSIS_TAB_CATALOG.map((tab) => ({
      id: `dest-analysis-tab-${tab.id}`,
      label: tab.title,
      subtitle: tab.blurb,
      section: 'Parashari · Analysis',
      keywords: `${tab.keywords} ${tab.label.toLowerCase()}`,
      action: () =>
        tab.id === 'ashtakavarga' ? goAnalysis('ashtakavarga', 'overview') : goAnalysis(tab.id),
    })),
    ...AV_INNER_TAB_CATALOG.map((tab) => ({
      id: `dest-av-inner-${tab.id}`,
      label: tab.title,
      subtitle: tab.blurb,
      section: 'Parashari · Ashtakavarga',
      keywords: `${tab.keywords} ${tab.label.toLowerCase()}`,
      action: () => goAnalysis('ashtakavarga', tab.id),
    })),
    ...DEEP_SECTION_LINKS.map((link) => ({
      id: `dest-av-deep-${link.id}`,
      label: link.title,
      subtitle: link.blurb,
      section: 'Parashari · Ashtakavarga Deep',
      keywords: `${link.keywords} ${link.label.toLowerCase()} deep specialized`,
      action: () => goAnalysis('ashtakavarga', 'deep', link.id),
    })),
  ];

  // De-duplicate dashboard-level entries that are superseded by registry rows.
  const superseded = new Set([
    'dest-kp-milestones',
    'dest-kp-sub-subs',
    'dest-dashas',
    'dest-bphs-transits',
    'dest-analysis',
    'dest-ashtakavarga',
    'dest-av-tables',
    'dest-av-diagnostics',
    'dest-shadbala',
    'dest-yogas',
    'dest-compatibility',
    'dest-daily-timing',
    'dest-sbc',
    'dest-sudarshana',
    'dest-kota',
    'dest-sanghatta-kurma-kalanala',
  ]);

  const coreEntries: FeatureSearchItem[] = [
    {
      id: 'dest-today',
      label: 'Today Dashboard',
      subtitle: 'Daily brief, master verdict & quick launcher',
      section: 'Home',
      keywords: 'home today summary brief daily verdict overview start',
      action: () => onNavigateMain('today'),
    },
    {
      id: 'dest-chart',
      label: 'Parashari · Charts & Vargas',
      subtitle: 'North Indian Rashi (D-1), Navamsha (D-9), planets & houses',
      section: 'Parashari',
      keywords:
        'parashari chart lagna rashi navamsha d1 d9 d10 planets house varga divisional kundli bhava chalit aspects',
      action: () => onNavigateMain('chart'),
    },
    {
      id: 'dest-life-guide',
      label: 'Life Guide (General Predictions)',
      subtitle: 'Career, marriage, health, wealth & plain-English readings',
      section: 'Readings',
      keywords:
        'career job marriage relationship health wealth money education readings life guide predictions general',
      action: () => onNavigateReadings('life_guide'),
    },
    {
      id: 'dest-master-verdict',
      label: 'Current Master Verdict',
      subtitle: 'Unified cross-system verdict & journal accuracy scorecard',
      section: 'Readings',
      keywords: 'master verdict current summary accuracy scorecard calibration synthesis domains',
      action: () => onNavigateReadings('master_verdict'),
    },
    {
      id: 'dest-synthesis',
      label: 'Synthesis & Classical Remedies',
      subtitle: 'Cross-system scorecard, mantras, charity & practical remedies',
      section: 'Readings',
      keywords:
        'synthesis remedies confluence scorecard mantra charity dana vrata seva upaya',
      action: () => onNavigateReadings('synthesis'),
    },
    {
      id: 'dest-scanner',
      label: 'Future Event Timing Scanner',
      subtitle: 'Best upcoming dates across 4 systems with peak windows',
      section: 'Readings',
      keywords:
        'scanner best dates upcoming windows future event eclipse station moon transit timing',
      action: () => onNavigateReadings('scanner'),
    },
    {
      id: 'dest-tajika',
      label: 'Tajika Varshaphala (Solar Return)',
      subtitle: 'Varsha Lagna, Muntha, Varsheshwara, Mudda Dasha, Yogas & Sahams',
      section: 'Readings',
      keywords:
        'tajika varshaphala solar return annual muntha varsheshwara mudda dasha sahams',
      action: () => onNavigateReadings('tajika'),
    },
    {
      id: 'dest-tithi-pravesh',
      label: 'Tithi Pravesh (Luni-Solar Return)',
      subtitle: 'Annual Tithi return chart, Varesha, Hora lord & Tajika cross-check',
      section: 'Readings',
      keywords: 'tithi pravesh pravesha luni solar return varesha hora annual chart',
      action: () => onNavigateReadings('tithi_pravesh'),
    },
    {
      id: 'dest-jaimini',
      label: 'Jaimini Astrology Hub',
      subtitle: 'Chara Karakas, Arudhas, Upapada, Karakamsha & Chara Dasha',
      section: 'Jaimini',
      keywords:
        'jaimini chara karaka atmakaraka arudha pada upapada karakamsha chara dasha narayana shoola',
      action: () => onNavigateMain('jaimini'),
    },
    {
      id: 'dest-chakras',
      label: 'Chakras (9×9 Sarvatobhadra + 5)',
      subtitle: 'Sarvatobhadra, Sudarshana, Kota, Sanghatta, Kurma & Kalanala',
      section: 'Main Menu',
      keywords: 'chakras vedha transit natal 5 pillars stambhana vedha bhanga',
      action: () => onNavigateMain('chakras'),
    },
    {
      id: 'dest-bhrigu-nadi',
      label: 'Bhrigu Nadi (BNN, BSP & Deva Keralam)',
      subtitle:
        'Bhrigu Bindu, live slow-planet rounds, 1–5–9 trines, Jupiter progression & D-150',
      section: 'Main Menu',
      keywords:
        'bhrigu nadi bnn bindu rao trines jupiter progression bsp dhruva chandra kala deva keralam nadiamsha',
      action: () => onNavigateMain('bhrigu_nadi'),
    },
    {
      id: 'dest-prashna',
      label: 'KP Horary Prashna',
      subtitle: 'Ask a question with 1–249 / 1–108 / 1–2193 / Live moment',
      section: 'Main Menu',
      keywords: 'kp horary prashna question 249 108 2193 27 12 ruling planets sub lord answer',
      action: () => onNavigateMain('prashna'),
    },
    {
      id: 'dest-muhurta',
      label: 'Muhurta Evaluator',
      subtitle: 'Panchanga Shuddhi, Tara/Chandra Bala & electional timing score',
      section: 'Tools',
      keywords:
        'muhurta electional timing shuddhi tara chandra bala panchanga business travel marriage',
      action: () => onNavigateTools('muhurta'),
    },
    {
      id: 'dest-lal-kitab',
      label: 'Lal Kitab',
      subtitle: 'Running-age Varshaphala, planetary debts (Rin), Teva houses & remedies',
      section: 'Tools',
      keywords: 'lal kitab varshaphala rin debt teva remedies karma upaya',
      action: () => onNavigateTools('lal_kitab'),
    },
    {
      id: 'dest-ancillary',
      label: 'Ancillary Systems (Pakshi, Swara, Optional)',
      subtitle: 'Pancha Pakshi, Swara & Nimitta, Numerology, Western Profections & BaZi',
      section: 'Tools',
      keywords:
        'ancillary pancha pakshi swara nimitta numerology chaldean western profections bazi four pillars',
      action: () => onNavigateTools('ancillary'),
    },
    {
      id: 'dest-vastu',
      label: 'Vastu Floor-Plan Compass',
      subtitle: 'Directional energy & 32-pada analysis',
      section: 'Main Menu',
      keywords: 'vastu compass floor plan home direction 32 pada room entrance',
      action: () => onNavigateMain('vastu'),
    },
    {
      id: 'dest-research',
      label: 'Birth-Time Rectification & Backtest Lab',
      subtitle: 'Verify unknown birth time against past events',
      section: 'Main Menu',
      keywords: 'btr rectification unknown birth time backtest lab research calibration',
      action: () => onNavigateMain('btr'),
    },
    {
      id: 'dest-sensitivity',
      label: 'Time Sensitivity Audit',
      subtitle: 'Boundary flips across ± minutes of birth time',
      section: 'Tools',
      keywords: 'sensitivity uncertainty boundary flips minutes birth time',
      action: () => onNavigateTools('sensitivity'),
    },
    {
      id: 'dest-journal',
      label: 'Prediction Journal',
      subtitle: 'Log predictions, review outcomes & track hit rate',
      section: 'Tools',
      keywords: 'journal log prediction review outcome hit rate accuracy notes',
      action: () => onNavigateTools('journal'),
    },
    {
      id: 'dest-roadmap',
      label: 'Development Roadmap',
      subtitle: 'Completed engine features & planned milestones',
      section: 'Tools',
      keywords: 'roadmap changelog version features planned status',
      action: () => onNavigateTools('roadmap'),
    },
    {
      id: 'dest-new-chart',
      label: 'Add New Birth Chart',
      subtitle: 'Create a personal or family chart profile',
      section: 'Action',
      keywords: 'new chart add create profile birth data',
      action: onOpenNewChart,
    },
  ];

  return [...coreEntries.filter((item) => !superseded.has(item.id)), ...hubTabEntries];
}

/**
 * Ranks matching feature items so exact & prefix label matches float to the top.
 */
export function filterFeatureSearchItems(
  items: FeatureSearchItem[],
  rawQuery: string,
  emptyLimit = 7,
): FeatureSearchItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return items.slice(0, emptyLimit);
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: Array<{ item: FeatureSearchItem; score: number }> = [];
  for (const item of items) {
    const label = item.label.toLowerCase();
    const subtitle = item.subtitle.toLowerCase();
    const section = item.section.toLowerCase();
    const keywords = item.keywords.toLowerCase();
    const haystack = `${label} ${subtitle} ${section} ${keywords}`;

    if (!tokens.every((tok) => haystack.includes(tok))) continue;

    let score = 0;
    if (label === q) score += 100;
    else if (label.startsWith(q)) score += 60;
    else if (label.includes(q)) score += 40;
    if (subtitle.includes(q)) score += 15;
    if (keywords.includes(q)) score += 10;
    scored.push({ item, score });
  }

  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.item);
}
