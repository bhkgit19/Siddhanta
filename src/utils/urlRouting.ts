import type {
  MainDestination,
  ReadingsSubTab,
  ToolsSubTab,
} from '../components/TodayDashboard';

export type AnalysisSubTab = 'ashtakavarga' | 'shadbala' | 'yogas' | 'compatibility' | 'daily';
export type AvInnerTabId = 'overview' | 'houses_planets' | 'tables' | 'deep' | 'diagnostics';
export type KpSubTab = 'milestones' | 'sub_subs';
export type BhriguNadiSubTab = 'overview' | 'transits' | 'trines' | 'progression' | 'bsp_nadi';
export type ChartSubTab = 'charts' | 'analysis' | 'ashtakavarga';
export type DashaDeepDiveTab = 'overview' | 'bphs-transits' | 'kp' | 'timeline';
export type JaiminiSubTab = 'predictions' | 'foundations' | 'argala' | 'dashas';
export type ChakraSubTab = 'sbc' | 'sudarshana' | 'kota' | 'sanghatta' | 'kurma' | 'kalanala';

export interface RouteState {
  destination: MainDestination;
  readingsSubTab: ReadingsSubTab;
  toolsSubTab: ToolsSubTab;
  /** Active chart id, encoded as `?chart=<id>` so shared links open the same chart. */
  chartId?: string;
  chartSubTab?: ChartSubTab;
  analysisSubTab?: AnalysisSubTab;
  avInnerTab?: AvInnerTabId;
  kpSubTab?: KpSubTab;
  bhriguNadiSubTab?: BhriguNadiSubTab;
  dashasTab?: DashaDeepDiveTab;
  jaiminiSubTab?: JaiminiSubTab;
  chakraSubTab?: ChakraSubTab;
  sectionId?: string;
}

export const DEFAULT_ROUTE: RouteState = {
  destination: 'today',
  readingsSubTab: 'life_guide',
  toolsSubTab: 'muhurta',
  chartSubTab: 'charts',
  analysisSubTab: 'shadbala',
  avInnerTab: 'overview',
  kpSubTab: 'milestones',
  bhriguNadiSubTab: 'overview',
  dashasTab: 'overview',
  jaiminiSubTab: 'predictions',
  chakraSubTab: 'sbc',
};

const VALID_DESTINATIONS = new Set<MainDestination>([
  'today',
  'chart',
  'readings',
  'dashas',
  'jaimini',
  'kp',
  'bhrigu_nadi',
  'chakras',
  'prashna',
  'vastu',
  'btr',
  'tools',
]);

const DASHA_SUB_ALIAS_MAP: Record<string, DashaDeepDiveTab> = {
  overview: 'overview',
  summary: 'overview',
  'bphs-transits': 'bphs-transits',
  bphs_transits: 'bphs-transits',
  bphs: 'bphs-transits',
  transits: 'bphs-transits',
  kp: 'kp',
  'kp-predictions': 'kp',
  kp_predictions: 'kp',
  predictions: 'kp',
  timeline: 'timeline',
  systems: 'timeline',
  'timeline-systems': 'timeline',
  'timeline-and-systems': 'timeline',
};

const JAIMINI_SUB_ALIAS_MAP: Record<string, JaiminiSubTab> = {
  predictions: 'predictions',
  prediction: 'predictions',
  overview: 'predictions',
  guidance: 'predictions',
  foundations: 'foundations',
  foundation: 'foundations',
  basics: 'foundations',
  argala: 'argala',
  aspects: 'argala',
  'argala-aspects': 'argala',
  dashas: 'dashas',
  dasha: 'dashas',
  tools: 'dashas',
  'dashas-tools': 'dashas',
};

const CHAKRA_SUB_ALIAS_MAP: Record<string, ChakraSubTab> = {
  sbc: 'sbc',
  sarvatobhadra: 'sbc',
  'sarvatobhadra-chakra': 'sbc',
  sudarshana: 'sudarshana',
  kota: 'kota',
  sanghatta: 'sanghatta',
  sanghata: 'sanghatta',
  kurma: 'kurma',
  kalanala: 'kalanala',
  kalanal: 'kalanala',
};

const BHRIGU_SUB_ALIAS_MAP: Record<string, BhriguNadiSubTab> = {
  overview: 'overview',
  guidance: 'overview',
  transits: 'transits',
  rounds: 'transits',
  trines: 'trines',
  structure: 'trines',
  progression: 'progression',
  jupiter: 'progression',
  bsp_nadi: 'bsp_nadi',
  'bsp-nadi': 'bsp_nadi',
  bsp: 'bsp_nadi',
  'deva-keralam': 'bsp_nadi',
};

const KP_SUB_ALIAS_MAP: Record<string, KpSubTab> = {
  milestones: 'milestones',
  kp_milestones: 'milestones',
  'kp-milestones': 'milestones',
  sub_subs: 'sub_subs',
  'sub-subs': 'sub_subs',
  subsubs: 'sub_subs',
  sub_lords: 'sub_subs',
  'sub-lords': 'sub_subs',
  sublords: 'sub_subs',
  csl: 'sub_subs',
};

const ANALYSIS_ALIAS_MAP: Record<string, AnalysisSubTab> = {
  ashtakavarga: 'ashtakavarga',
  av: 'ashtakavarga',
  shadbala: 'shadbala',
  strength: 'shadbala',
  yogas: 'yogas',
  yoga: 'yogas',
  compatibility: 'compatibility',
  ashtakoota: 'compatibility',
  daily: 'daily',
  'daily-timing': 'daily',
};

const AV_INNER_ALIAS_MAP: Record<string, AvInnerTabId> = {
  overview: 'overview',
  houses_planets: 'houses_planets',
  'houses-planets': 'houses_planets',
  houses: 'houses_planets',
  planets: 'houses_planets',
  tables: 'tables',
  core: 'tables',
  bav: 'tables',
  sav: 'tables',
  deep: 'deep',
  specialized: 'deep',
  diagnostics: 'diagnostics',
  scanner: 'diagnostics',
};

const SECTION_ALIAS_MAP: Record<string, { avInnerTab: AvInnerTabId; sectionId: string }> = {
  'av-samudaya': { avInnerTab: 'deep', sectionId: 'av-samudaya' },
  samudaya: { avInnerTab: 'deep', sectionId: 'av-samudaya' },
  'av-lagna-bav': { avInnerTab: 'deep', sectionId: 'av-lagna-bav' },
  'lagna-bav': { avInnerTab: 'deep', sectionId: 'av-lagna-bav' },
  'lagna-ashtakavarga': { avInnerTab: 'deep', sectionId: 'av-lagna-bav' },
  'av-chhidra-poorna': { avInnerTab: 'deep', sectionId: 'av-chhidra-poorna' },
  'chhidra-poorna': { avInnerTab: 'deep', sectionId: 'av-chhidra-poorna' },
  'av-gunakaras': { avInnerTab: 'deep', sectionId: 'av-gunakaras' },
  gunakaras: { avInnerTab: 'deep', sectionId: 'av-gunakaras' },
  'av-kakshya-yoga-pinda': { avInnerTab: 'deep', sectionId: 'av-kakshya-yoga-pinda' },
  'av-paired-bhavas': { avInnerTab: 'deep', sectionId: 'av-paired-bhavas' },
  'av-graha-bindu-phala': { avInnerTab: 'deep', sectionId: 'av-graha-bindu-phala' },
  'av-pinda-triggers': { avInnerTab: 'deep', sectionId: 'av-pinda-triggers' },
  'pinda-triggers': { avInnerTab: 'deep', sectionId: 'av-pinda-triggers' },
  'av-sade-sati': { avInnerTab: 'deep', sectionId: 'av-sade-sati' },
  'sade-sati': { avInnerTab: 'deep', sectionId: 'av-sade-sati' },
  'av-vayavya': { avInnerTab: 'deep', sectionId: 'av-vayavya' },
  'av-prasna': { avInnerTab: 'deep', sectionId: 'av-prasna' },
  'av-house-contributors': { avInnerTab: 'deep', sectionId: 'av-house-contributors' },
  'av-varshaphala': { avInnerTab: 'deep', sectionId: 'av-varshaphala' },
  'av-rare-concepts': { avInnerTab: 'deep', sectionId: 'av-rare-concepts' },
  'av-specialized': { avInnerTab: 'deep', sectionId: 'av-specialized' },
  'av-houses': { avInnerTab: 'houses_planets', sectionId: 'av-houses' },
  'av-planets': { avInnerTab: 'houses_planets', sectionId: 'av-planets' },
  'av-diagnostics': { avInnerTab: 'diagnostics', sectionId: 'av-diagnostics' },
};

const READINGS_ALIAS_MAP: Record<string, ReadingsSubTab> = {
  life_guide: 'life_guide',
  'life-guide': 'life_guide',
  life: 'life_guide',
  master_verdict: 'master_verdict',
  'master-verdict': 'master_verdict',
  'current-master-verdict': 'master_verdict',
  verdict: 'master_verdict',
  kp_milestones: 'kp_milestones',
  'kp-milestones': 'kp_milestones',
  kp: 'kp_milestones',
  scanner: 'scanner',
  'event-scanner': 'scanner',
  tajika: 'tajika',
  varshaphala: 'tajika',
  tithi_pravesh: 'tithi_pravesh',
  'tithi-pravesh': 'tithi_pravesh',
  tp: 'tithi_pravesh',
  synthesis: 'synthesis',
  remedies: 'synthesis',
};

const TOOLS_ALIAS_MAP: Record<string, ToolsSubTab> = {
  muhurta: 'muhurta',
  lal_kitab: 'lal_kitab',
  'lal-kitab': 'lal_kitab',
  lalkitab: 'lal_kitab',
  ancillary: 'ancillary',
  pakshi: 'ancillary',
  swara: 'ancillary',
  nimitta: 'ancillary',
  optional: 'ancillary',
  // Legacy "systems" tab merged into the Muhurta / Ancillary tools view.
  systems: 'muhurta',
  sensitivity: 'sensitivity',
  journal: 'journal',
  roadmap: 'roadmap',
};

/**
 * Formats application navigation state as a canonical hash route
 * (e.g. `#/today`, `#/readings/kp_milestones`, `#/chart/ashtakavarga/deep/av-lagna-bav`).
 * When a chart id is present it is appended as `?chart=<id>` so refresh, Back/Forward
 * and shared links restore the same chart as well as the same view.
 */
export function formatRouteHash(state: RouteState): string {
  const base = formatRoutePath(state);
  return state.chartId ? `${base}?chart=${encodeURIComponent(state.chartId)}` : base;
}

function formatRoutePath(state: RouteState): string {
  switch (state.destination) {
    case 'chart': {
      if (state.chartSubTab === 'ashtakavarga') {
        const inner = state.avInnerTab ?? 'overview';
        if (state.sectionId) {
          return `#/chart/ashtakavarga/${inner}/${state.sectionId}`;
        }
        if (inner !== 'overview') {
          return `#/chart/ashtakavarga/${inner}`;
        }
        return '#/chart/ashtakavarga';
      }
      if (state.chartSubTab === 'analysis') {
        const analysisTab =
          state.analysisSubTab && state.analysisSubTab !== 'ashtakavarga'
            ? state.analysisSubTab
            : 'shadbala';
        return `#/chart/analysis/${analysisTab}`;
      }
      return '#/chart';
    }
    case 'readings':
      return `#/readings/${state.readingsSubTab}`;
    case 'kp': {
      const kpTab = state.kpSubTab ?? 'milestones';
      return kpTab === 'milestones' ? '#/kp' : `#/kp/${kpTab}`;
    }
    case 'bhrigu_nadi': {
      const bnTab = state.bhriguNadiSubTab ?? 'overview';
      return bnTab === 'overview' ? '#/bhrigu-nadi' : `#/bhrigu-nadi/${bnTab}`;
    }
    case 'dashas': {
      const dashasTab = state.dashasTab ?? 'overview';
      return dashasTab === 'overview' ? '#/dashas' : `#/dashas/${dashasTab}`;
    }
    case 'jaimini': {
      const jaiminiTab = state.jaiminiSubTab ?? 'predictions';
      return jaiminiTab === 'predictions' ? '#/jaimini' : `#/jaimini/${jaiminiTab}`;
    }
    case 'chakras': {
      const chakraTab = state.chakraSubTab ?? 'sbc';
      return chakraTab === 'sbc' ? '#/chakras' : `#/chakras/${chakraTab}`;
    }
    case 'tools': {
      return `#/tools/${state.toolsSubTab}`;
    }
    default:
      return `#/${state.destination}`;
  }
}

/**
 * Parses a URL hash fragment into a partial RouteState.
 * Returns null if the hash is empty, `#top`, or does not match a known destination.
 * Supports deep Analysis/Ashtakavarga routes, friendly shortcuts (`#/ashtakavarga`, `#/lagna-bav`,
 * `#/shadbala`, `#/yogas`), and kebab/snake aliases.
 */
export function parseRouteHash(hash: string): Partial<RouteState> | null {
  if (!hash) return null;
  const queryIndex = hash.indexOf('?');
  const pathPart = queryIndex >= 0 ? hash.slice(0, queryIndex) : hash;
  const queryPart = queryIndex >= 0 ? hash.slice(queryIndex + 1) : '';
  const parsed = parseRoutePath(pathPart);
  if (!parsed || !queryPart) return parsed;
  const chartId = new URLSearchParams(queryPart).get('chart')?.trim();
  return chartId ? { ...parsed, chartId } : parsed;
}

function parseRoutePath(hash: string): Partial<RouteState> | null {
  if (!hash) return null;
  const trimmed = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!trimmed || trimmed === 'top') return null;

  const [rawDest, rawSub, rawThird, rawFourth, rawFifth] = trimmed.split('/').filter(Boolean);
  if (!rawDest) return null;

  // Friendly shortcuts for Ashtakavarga (now under Parashari -> Ashtakavarga)
  if (rawDest === 'ashtakavarga' || rawDest === 'av') {
    const inner = rawSub ? AV_INNER_ALIAS_MAP[rawSub] : undefined;
    const directSec = rawSub ? SECTION_ALIAS_MAP[rawSub] : undefined;
    const nestedSec = rawThird ? SECTION_ALIAS_MAP[rawThird] : undefined;
    if (nestedSec) {
      return {
        destination: 'chart',
        chartSubTab: 'ashtakavarga',
        avInnerTab: inner ?? nestedSec.avInnerTab,
        sectionId: nestedSec.sectionId,
      };
    }
    if (directSec) {
      return {
        destination: 'chart',
        chartSubTab: 'ashtakavarga',
        avInnerTab: directSec.avInnerTab,
        sectionId: directSec.sectionId,
      };
    }
    return {
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: inner ?? 'overview',
    };
  }
  if (rawDest === 'lagna-bav' || rawDest === 'lagna-ashtakavarga') {
    return {
      destination: 'chart',
      chartSubTab: 'ashtakavarga',
      avInnerTab: 'deep',
      sectionId: 'av-lagna-bav',
    };
  }
  if (rawDest === 'shadbala' || rawDest === 'yogas') {
    return {
      destination: 'chart',
      chartSubTab: 'analysis',
      analysisSubTab: rawDest,
    };
  }
  if (rawDest === 'parashari') {
    if (rawSub === 'ashtakavarga' || rawSub === 'av') {
      const inner = rawThird ? AV_INNER_ALIAS_MAP[rawThird] : undefined;
      const thirdSec = rawThird ? SECTION_ALIAS_MAP[rawThird] : undefined;
      const fourthSec = rawFourth ? SECTION_ALIAS_MAP[rawFourth] : undefined;
      if (fourthSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: inner ?? fourthSec.avInnerTab,
          sectionId: fourthSec.sectionId,
        };
      }
      if (thirdSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: thirdSec.avInnerTab,
          sectionId: thirdSec.sectionId,
        };
      }
      return { destination: 'chart', chartSubTab: 'ashtakavarga', avInnerTab: inner ?? 'overview' };
    }
    if (rawSub === 'analysis' || rawSub === 'strength') {
      const analysisTab = rawThird ? ANALYSIS_ALIAS_MAP[rawThird] : undefined;
      return {
        destination: 'chart',
        chartSubTab: 'analysis',
        analysisSubTab: analysisTab && analysisTab !== 'ashtakavarga' ? analysisTab : 'shadbala',
      };
    }
    return { destination: 'chart', chartSubTab: 'charts' };
  }
  if (rawDest === 'bhrigu-nadi' || rawDest === 'bhrigu_nadi' || rawDest === 'bnn' || rawDest === 'nadi') {
    const mapped = rawSub ? BHRIGU_SUB_ALIAS_MAP[rawSub] : undefined;
    return { destination: 'bhrigu_nadi', bhriguNadiSubTab: mapped ?? 'overview' };
  }
  if (rawDest === 'sbc' || rawDest === 'sarvatobhadra') {
    const mapped = rawSub ? CHAKRA_SUB_ALIAS_MAP[rawSub] : undefined;
    return mapped && mapped !== 'sbc'
      ? { destination: 'chakras', chakraSubTab: mapped }
      : { destination: 'chakras' };
  }
  if (rawDest === 'kp-horary' || rawDest === 'horary') {
    return { destination: 'prashna' };
  }
  if (rawDest === 'research' || rawDest === 'backtest') {
    return { destination: 'btr' };
  }

  if (!VALID_DESTINATIONS.has(rawDest as MainDestination)) {
    return null;
  }

  const destination = rawDest as MainDestination;
  if (destination === 'chart') {
    if (rawSub === 'ashtakavarga' || rawSub === 'av') {
      const inner = rawThird ? AV_INNER_ALIAS_MAP[rawThird] : undefined;
      const thirdSec = rawThird ? SECTION_ALIAS_MAP[rawThird] : undefined;
      const fourthSec = rawFourth ? SECTION_ALIAS_MAP[rawFourth] : undefined;
      if (fourthSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: inner ?? fourthSec.avInnerTab,
          sectionId: fourthSec.sectionId,
        };
      }
      if (thirdSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: thirdSec.avInnerTab,
          sectionId: thirdSec.sectionId,
        };
      }
      return { destination: 'chart', chartSubTab: 'ashtakavarga', avInnerTab: inner ?? 'overview' };
    }
    if (rawSub === 'analysis' || rawSub === 'strength') {
      const analysisTab = rawThird ? ANALYSIS_ALIAS_MAP[rawThird] : undefined;
      return {
        destination: 'chart',
        chartSubTab: 'analysis',
        analysisSubTab: analysisTab && analysisTab !== 'ashtakavarga' ? analysisTab : 'shadbala',
      };
    }
    return { destination: 'chart', chartSubTab: 'charts' };
  }
  if (destination === 'kp') {
    const mapped = rawSub ? KP_SUB_ALIAS_MAP[rawSub] : undefined;
    return { destination: 'kp', kpSubTab: mapped ?? 'milestones' };
  }
  if (destination === 'dashas') {
    const mapped = rawSub ? DASHA_SUB_ALIAS_MAP[rawSub] : undefined;
    return { destination: 'dashas', dashasTab: mapped ?? 'overview' };
  }
  if (destination === 'jaimini') {
    const mapped = rawSub ? JAIMINI_SUB_ALIAS_MAP[rawSub] : undefined;
    return { destination: 'jaimini', jaiminiSubTab: mapped ?? 'predictions' };
  }
  if (destination === 'chakras') {
    const mapped = rawSub ? CHAKRA_SUB_ALIAS_MAP[rawSub] : undefined;
    return mapped && mapped !== 'sbc'
      ? { destination: 'chakras', chakraSubTab: mapped }
      : { destination: 'chakras' };
  }
  if (destination === 'readings') {
    if (rawSub === 'kp_milestones' || rawSub === 'kp-milestones' || rawSub === 'kp') {
      return { destination: 'kp', kpSubTab: 'milestones' };
    }
    const mapped = rawSub ? READINGS_ALIAS_MAP[rawSub] : undefined;
    return mapped ? { destination, readingsSubTab: mapped } : { destination };
  }
  if (destination === 'tools') {
    if (rawSub === 'chakras' || rawSub === 'sbc' || rawSub === 'sarvatobhadra') {
      const mapped = rawThird ? CHAKRA_SUB_ALIAS_MAP[rawThird] : undefined;
      return mapped && mapped !== 'sbc'
        ? { destination: 'chakras', chakraSubTab: mapped }
        : { destination: 'chakras' };
    }
    if (rawSub === 'vastu') return { destination: 'vastu' };
    if (rawSub === 'research' || rawSub === 'btr' || rawSub === 'backtest') {
      return { destination: 'btr' };
    }
    if (rawSub === 'prashna' || rawSub === 'horary' || rawSub === 'kp-horary') {
      return { destination: 'prashna' };
    }
    if (rawSub === 'tajika' || rawSub === 'varshaphala') {
      return { destination: 'readings', readingsSubTab: 'tajika' };
    }
    if (rawSub === 'tithi_pravesh' || rawSub === 'tithi-pravesh' || rawSub === 'tp') {
      return { destination: 'readings', readingsSubTab: 'tithi_pravesh' };
    }
    if (rawSub === 'ashtakavarga' || rawSub === 'av') {
      const inner = rawThird ? AV_INNER_ALIAS_MAP[rawThird] : undefined;
      const thirdSec = rawThird ? SECTION_ALIAS_MAP[rawThird] : undefined;
      const fourthSec = rawFourth ? SECTION_ALIAS_MAP[rawFourth] : undefined;
      if (fourthSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: inner ?? fourthSec.avInnerTab,
          sectionId: fourthSec.sectionId,
        };
      }
      if (thirdSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: thirdSec.avInnerTab,
          sectionId: thirdSec.sectionId,
        };
      }
      return { destination: 'chart', chartSubTab: 'ashtakavarga', avInnerTab: inner ?? 'overview' };
    }
    if (rawSub === 'analysis' || rawSub === 'parashari') {
      const analysisTab = rawThird ? ANALYSIS_ALIAS_MAP[rawThird] : undefined;
      if (!analysisTab) {
        return {
          destination: 'chart',
          chartSubTab: 'analysis',
          analysisSubTab: 'shadbala',
        };
      }
      if (analysisTab !== 'ashtakavarga') {
        return { destination: 'chart', chartSubTab: 'analysis', analysisSubTab: analysisTab };
      }
      // Legacy #/tools/analysis/ashtakavarga/... URLs resolve cleanly to Parashari -> Ashtakavarga
      const inner = rawFourth ? AV_INNER_ALIAS_MAP[rawFourth] : undefined;
      const fourthSec = rawFourth ? SECTION_ALIAS_MAP[rawFourth] : undefined;
      const fifthSec = rawFifth ? SECTION_ALIAS_MAP[rawFifth] : undefined;
      if (fifthSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: inner ?? fifthSec.avInnerTab,
          sectionId: fifthSec.sectionId,
        };
      }
      if (fourthSec) {
        return {
          destination: 'chart',
          chartSubTab: 'ashtakavarga',
          avInnerTab: fourthSec.avInnerTab,
          sectionId: fourthSec.sectionId,
        };
      }
      return {
        destination: 'chart',
        chartSubTab: 'ashtakavarga',
        avInnerTab: inner ?? 'overview',
      };
    }
    const mapped = rawSub ? TOOLS_ALIAS_MAP[rawSub] : undefined;
    return mapped ? { destination, toolsSubTab: mapped } : { destination };
  }

  return { destination };
}
