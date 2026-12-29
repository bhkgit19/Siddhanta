import type { RouteState } from './urlRouting';
import { getDeepSectionLink } from './ashtakavargaSections';

export const DEST_LABELS: Record<RouteState['destination'], string> = {
  today: 'Today',
  chart: 'Parashari',
  readings: 'Readings',
  dashas: 'Dashas',
  jaimini: 'Jaimini',
  kp: 'KP Astrology',
  bhrigu_nadi: 'Bhrigu Nadi',
  chakras: 'Chakras',
  prashna: 'Prashna',
  vastu: 'Vastu',
  btr: 'BTR',
  tools: 'Tools',
};

export const CHART_SUB_LABELS: Record<NonNullable<RouteState['chartSubTab']>, string> = {
  charts: 'Charts & Vargas',
  analysis: 'Parashari Analysis',
  ashtakavarga: 'Ashtakavarga',
};

export const ANALYSIS_TAB_LABELS: Record<NonNullable<RouteState['analysisSubTab']>, string> = {
  ashtakavarga: 'Ashtakavarga & Transits',
  shadbala: 'Shadbala & Vimshopaka',
  yogas: 'Yogas',
  compatibility: 'Compatibility',
  daily: 'Daily Timing',
};

export const AV_INNER_LABELS: Record<NonNullable<RouteState['avInnerTab']>, string> = {
  overview: 'Overview & Arc',
  houses_planets: 'Houses & Planets',
  tables: 'Core Tables',
  deep: 'Deep & Specialized',
  diagnostics: 'Diagnostics & Scanner',
};

export const DASHA_TAB_LABELS: Record<NonNullable<RouteState['dashasTab']>, string> = {
  overview: 'Overview',
  'bphs-transits': 'BPHS & Transits',
  kp: 'KP Predictions',
  timeline: 'Timeline & Systems',
};

export const JAIMINI_TAB_LABELS: Record<NonNullable<RouteState['jaiminiSubTab']>, string> = {
  predictions: 'Predictions',
  foundations: 'Foundations',
  argala: 'Argala & Aspects',
  dashas: 'Dashas & Tools',
};

export const CHAKRA_TAB_LABELS: Record<NonNullable<RouteState['chakraSubTab']>, string> = {
  sbc: '9×9 Sarvatobhadra',
  sudarshana: 'Sudarshana',
  kota: 'Kota',
  sanghatta: 'Sanghatta',
  kurma: 'Kurma',
  kalanala: 'Kalanala',
};

export const KP_TAB_LABELS: Record<NonNullable<RouteState['kpSubTab']>, string> = {
  milestones: 'KP Milestones',
  sub_subs: 'KP Sub-Lords & Sub-Subs',
};

export const BHRIGU_TAB_LABELS: Record<NonNullable<RouteState['bhriguNadiSubTab']>, string> = {
  overview: 'Overview & Guidance',
  transits: 'Live Transits & Rounds',
  trines: 'Trines & Structure',
  progression: 'Jupiter Progression',
  bsp_nadi: 'BSP & Deva Keralam',
};

const AV_EXTRA_SECTION_LABELS: Record<string, string> = {
  'av-houses': 'Twelve Houses',
  'av-planets': 'Planetary Placements',
  'av-diagnostics': 'Diagnostics & Scanner',
  'av-house-contributors': 'House Contributors',
};

export interface BreadcrumbItem {
  key: string;
  label: string;
  /** Route patch to apply when this parent is clicked; null for the current (last) item. */
  patch: Partial<RouteState> | null;
}

function avSectionLabel(id: string): string {
  return getDeepSectionLink(id)?.label ?? AV_EXTRA_SECTION_LABELS[id] ?? id;
}

/**
 * Derives a clickable breadcrumb trail from the canonical route state, e.g.
 * `Parashari › Ashtakavarga › Deep & Specialized › Lagna BAV`.
 * Every item except the last carries a route patch so parents navigate back up.
 */
export function buildBreadcrumbs(route: RouteState): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [];
  const push = (key: string, label: string, patch: Partial<RouteState> | null) => {
    items.push({ key, label, patch });
  };

  switch (route.destination) {
    case 'chart': {
      const chartSub = route.chartSubTab ?? 'charts';
      if (chartSub === 'charts') {
        push('dest', DEST_LABELS.chart, null);
        break;
      }
      push('dest', DEST_LABELS.chart, { destination: 'chart', chartSubTab: 'charts', sectionId: undefined });
      if (chartSub === 'analysis') {
        const analysis = route.analysisSubTab ?? 'shadbala';
        if (analysis === 'shadbala') {
          push('analysis', CHART_SUB_LABELS.analysis, null);
        } else {
          push('analysis', CHART_SUB_LABELS.analysis, {
            destination: 'chart',
            chartSubTab: 'analysis',
            analysisSubTab: 'shadbala',
            sectionId: undefined,
          });
          push('analysis-sub', ANALYSIS_TAB_LABELS[analysis], null);
        }
        break;
      }
      // Ashtakavarga hub
      const inner = route.avInnerTab ?? 'overview';
      if (inner === 'overview' && !route.sectionId) {
        push('ashtakavarga', CHART_SUB_LABELS.ashtakavarga, null);
        break;
      }
      push('ashtakavarga', CHART_SUB_LABELS.ashtakavarga, {
        destination: 'chart',
        chartSubTab: 'ashtakavarga',
        avInnerTab: 'overview',
        sectionId: undefined,
      });
      if (!route.sectionId) {
        push('av-inner', AV_INNER_LABELS[inner], null);
        break;
      }
      push('av-inner', AV_INNER_LABELS[inner], {
        destination: 'chart',
        chartSubTab: 'ashtakavarga',
        avInnerTab: inner,
        sectionId: undefined,
      });
      push('av-section', avSectionLabel(route.sectionId), null);
      break;
    }
    case 'readings': {
      const sub = route.readingsSubTab ?? 'life_guide';
      if (sub === 'life_guide') {
        push('dest', DEST_LABELS.readings, null);
      } else {
        push('dest', DEST_LABELS.readings, { destination: 'readings', readingsSubTab: 'life_guide' });
        push('readings-sub', READINGS_LABELS[sub] ?? sub, null);
      }
      break;
    }
    case 'tools': {
      const sub = route.toolsSubTab ?? 'muhurta';
      if (sub === 'muhurta') {
        push('dest', DEST_LABELS.tools, null);
      } else {
        push('dest', DEST_LABELS.tools, { destination: 'tools', toolsSubTab: 'muhurta' });
        push('tools-sub', TOOLS_LABELS[sub] ?? sub, null);
      }
      break;
    }
    case 'dashas': {
      const tab = route.dashasTab ?? 'overview';
      if (tab === 'overview') {
        push('dest', DEST_LABELS.dashas, null);
      } else {
        push('dest', DEST_LABELS.dashas, { destination: 'dashas', dashasTab: 'overview' });
        push('dashas-sub', DASHA_TAB_LABELS[tab], null);
      }
      break;
    }
    case 'jaimini': {
      const tab = route.jaiminiSubTab ?? 'predictions';
      if (tab === 'predictions') {
        push('dest', DEST_LABELS.jaimini, null);
      } else {
        push('dest', DEST_LABELS.jaimini, { destination: 'jaimini', jaiminiSubTab: 'predictions' });
        push('jaimini-sub', JAIMINI_TAB_LABELS[tab], null);
      }
      break;
    }
    case 'chakras': {
      const tab = route.chakraSubTab ?? 'sbc';
      if (tab === 'sbc') {
        push('dest', DEST_LABELS.chakras, null);
      } else {
        push('dest', DEST_LABELS.chakras, { destination: 'chakras', chakraSubTab: 'sbc' });
        push('chakras-sub', CHAKRA_TAB_LABELS[tab], null);
      }
      break;
    }
    case 'kp': {
      const tab = route.kpSubTab ?? 'milestones';
      if (tab === 'milestones') {
        push('dest', DEST_LABELS.kp, null);
      } else {
        push('dest', DEST_LABELS.kp, { destination: 'kp', kpSubTab: 'milestones' });
        push('kp-sub', KP_TAB_LABELS[tab], null);
      }
      break;
    }
    case 'bhrigu_nadi': {
      const tab = route.bhriguNadiSubTab ?? 'overview';
      if (tab === 'overview') {
        push('dest', DEST_LABELS.bhrigu_nadi, null);
      } else {
        push('dest', DEST_LABELS.bhrigu_nadi, { destination: 'bhrigu_nadi', bhriguNadiSubTab: 'overview' });
        push('bhrigu-sub', BHRIGU_TAB_LABELS[tab], null);
      }
      break;
    }
    default:
      push('dest', DEST_LABELS[route.destination], null);
  }

  // Mark the last item as the current page (not clickable).
  if (items.length > 0) {
    items[items.length - 1] = { ...items[items.length - 1], patch: null };
  }
  return items;
}

export const READINGS_LABELS: Record<string, string> = {
  life_guide: 'Life Guide',
  master_verdict: 'Current Master Verdict',
  kp_milestones: 'KP Milestones',
  scanner: 'Event Scanner',
  tajika: 'Tajika',
  tithi_pravesh: 'Tithi Pravesh',
  synthesis: 'Synthesis & Remedies',
};

export const TOOLS_LABELS: Record<string, string> = {
  muhurta: 'Muhurta',
  lal_kitab: 'Lal Kitab',
  ancillary: 'Ancillary Systems',
  sensitivity: 'Time Sensitivity',
  journal: 'Journal',
  roadmap: 'Roadmap',
};

export function describeRoute(route: RouteState): {
  label: string;
  subtitle: string;
  section: string;
} {
  const crumbs = buildBreadcrumbs(route);
  const label = crumbs[crumbs.length - 1]?.label ?? DEST_LABELS[route.destination];
  const subtitle = crumbs.map((c) => c.label).join(' › ');
  const section = crumbs[0]?.label ?? 'Navigation';
  return { label, subtitle, section };
}
