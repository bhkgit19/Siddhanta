import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Loader2 } from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChakrasBundleResult,
  ChartProfilePlaintext,
  PlanetId,
  SarvatobhadraCell,
  SbcRayMode,
  SbcSlowMoverTimelineResult,
} from '../shared/types';
import { buildSingleChakraReading } from '../engine/phase4Narratives';
import { computeAllChakras } from '../engine/chakras';
import { SbcDeepAnalysisPanel } from './chakras/SbcDeepAnalysisPanel';
import { SbcSlowMoverTimelineCard } from './chakras/SbcSlowMoverTimelineCard';
import {
  findSoundCellsOnGrid,
  SbcComparativePanel,
  type SbcPartyBConfig,
} from './chakras/SbcComparativePanel';
import { SystemGuidanceView } from './SystemGuidanceView';
import { useExperienceMode } from '../utils/experienceMode';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  type ChakraSubTab,
} from '../utils/urlRouting';
import { handleRovingTabKeyDown } from '../utils/tabA11y';
import { interceptNavClick } from '../utils/anchorNav';

interface ChakrasPanelProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  calcResult: CalculationResult;
  /** Controlled active chakra view (route-backed). */
  subPanel?: ChakraSubTab;
  onSubPanelChange?: (next: ChakraSubTab) => void;
}

type ChakraSubView = ChakraSubTab;
type SbcMode = 'natal' | 'transit';
type VedhaFilter = 'all' | 'malefic' | 'benefic' | 'slow';

const WEEKDAY_NAMES_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SLOW_MOVERS = new Set<PlanetId>(['Saturn', 'Jupiter', 'Rahu', 'Ketu']);

function matchesVedhaFilter(
  entry: SarvatobhadraCell['vedhaFrom'][number],
  filter: VedhaFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'malefic') return entry.nature.startsWith('Papa');
  if (filter === 'benefic') return entry.nature.startsWith('Shubha');
  return SLOW_MOVERS.has(entry.planet);
}

function cellMatchesPillar(
  cell: SarvatobhadraCell,
  target: ChakrasBundleResult['sarvatobhadra']['targetVedhaSummary'][number]['target'],
): boolean {
  if (target === 'Janma Nakshatra') return cell.natalTags.includes('Janma Nakshatra');
  if (target === 'Janma Rashi') return cell.natalTags.includes('Janma Rashi');
  if (target === 'Janma Tithi Group') return cell.natalTags.some((t) => t.startsWith('Janma Tithi'));
  if (target === 'Janma Weekday') return cell.natalTags.some((t) => t.startsWith('Janma Vara'));
  return cell.natalTags.some((t) => t.startsWith('Name Sound'));
}

const PLANET_ABBR: Record<PlanetId, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mars: 'Ma',
  Mercury: 'Me',
  Jupiter: 'Ju',
  Venus: 'Ve',
  Saturn: 'Sa',
  Rahu: 'Ra',
  Ketu: 'Ke',
};

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const ms = Date.parse(`${baseIso}T12:00:00Z`);
  if (!Number.isFinite(ms)) return baseIso;
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

const SEVEN_BAV_PLANETS = new Set<string>(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);

function findActiveVimshottariOnDate(
  calcResult: CalculationResult,
  dateIso: string,
): { maha: string; antar: string; pratyantar?: string; span: string } | null {
  const targetMs = Date.parse(`${dateIso}T12:00:00Z`);
  if (!Number.isFinite(targetMs)) return null;
  for (const maha of calcResult.vimshottari.mahadashas) {
    const mStart = Date.parse(`${maha.startDateIso.slice(0, 10)}T00:00:00Z`);
    const mEnd = Date.parse(`${maha.endDateIso.slice(0, 10)}T23:59:59Z`);
    if (targetMs >= mStart && targetMs <= mEnd) {
      const antar = maha.children?.find((a) => {
        const aStart = Date.parse(`${a.startDateIso.slice(0, 10)}T00:00:00Z`);
        const aEnd = Date.parse(`${a.endDateIso.slice(0, 10)}T23:59:59Z`);
        return targetMs >= aStart && targetMs <= aEnd;
      });
      const pratyantar = antar?.children?.find((p) => {
        const pStart = Date.parse(`${p.startDateIso.slice(0, 10)}T00:00:00Z`);
        const pEnd = Date.parse(`${p.endDateIso.slice(0, 10)}T23:59:59Z`);
        return targetMs >= pStart && targetMs <= pEnd;
      });
      return {
        maha: maha.lord,
        antar: antar?.lord ?? '—',
        pratyantar: pratyantar?.lord,
        span: pratyantar
          ? `${pratyantar.startDateIso.slice(0, 10)} → ${pratyantar.endDateIso.slice(0, 10)}`
          : antar
            ? `${antar.startDateIso.slice(0, 10)} → ${antar.endDateIso.slice(0, 10)}`
            : `${maha.startDateIso.slice(0, 10)} → ${maha.endDateIso.slice(0, 10)}`,
      };
    }
  }
  return null;
}

function csvCell(value: string | number): string {
  const str = String(value);
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function exportSbcCsv(
  data: ChakrasBundleResult,
  profileName: string,
  mode: SbcMode = 'transit',
): void {
  const modeLabel = mode === 'natal' ? 'Natal' : 'Transit';
  const rows: string[] = [
    csvCell(`${modeLabel} Sarvatobhadra Chakra Export — ${profileName}`),
    csvCell(`${modeLabel} Date: ${data.transitDate} ${data.transitTime} (${data.timezoneLabel}) | Ayanamsa: ${data.ayanamsaName} | Name Sound: ${data.nameSound} | Ray Lineage: ${data.sarvatobhadra.rayMode === '3-ray' ? 'Full 3-Ray' : data.sarvatobhadra.rayMode === 'hybrid-3-ray' ? 'Hybrid 3-Ray' : '2-Ray Motion'}`),
    '',
    `SECTION: 5-Pillar Native Vedha Summary (${modeLabel})`,
    ['Pillar', 'Target', 'Status', 'Weighted Score', 'Direct Occupants', 'Shubha (Benefic) Vedha', 'Papa (Malefic) Vedha'].map(csvCell).join(','),
    ...data.sarvatobhadra.targetVedhaSummary.map((r) =>
      [
        r.target,
        r.label,
        r.status,
        r.weightedScore ?? 0,
        r.directOccupants?.join('; ') || 'None',
        r.beneficVedha.join('; ') || 'None',
        r.maleficVedha.join('; ') || 'None',
      ]
        .map(csvCell)
        .join(','),
    ),
    ...(data.sarvatobhadra.deepAnalysis
      ? [
          '',
          `SECTION: 6 Life-Domain Forecasts (${modeLabel})`,
          ['Domain', 'Outlook', 'Weighted Score', 'Key Triggers', 'Detailed Prediction', 'Action Advice']
            .map(csvCell)
            .join(','),
          ...data.sarvatobhadra.deepAnalysis.domainForecasts.map((d) =>
            [
              d.domainTitle,
              d.outlook,
              d.weightedScore,
              d.keyTriggers.join('; ') || 'None',
              d.detailedPrediction,
              d.actionAdvice,
            ]
              .map(csvCell)
              .join(','),
          ),
          '',
          `SECTION: 10 Sensitive Stars (Tara Bala — ${modeLabel})`,
          ['Role', 'Count', 'Nakshatra (28)', 'Life Domain', 'Status', 'Weighted Score', 'Direct Occupants', 'Shubha Vedha', 'Papa Vedha', 'Prediction', 'Advice']
            .map(csvCell)
            .join(','),
          ...data.sarvatobhadra.deepAnalysis.sensitiveStars.map((st) =>
            [
              st.role,
              st.countLabel,
              st.nakshatra28Name,
              st.lifeDomain,
              st.status,
              st.weightedScore,
              st.directOccupants.map((o) => `${o.planet} (${o.motionState})`).join('; ') || 'None',
              st.beneficVedha.join('; ') || 'None',
              st.maleficVedha.join('; ') || 'None',
              st.prediction,
              st.advice,
            ]
              .map(csvCell)
              .join(','),
          ),
          '',
          `SECTION: 9 Planet Motion States (Gati — ${modeLabel})`,
          ['Planet', 'Nakshatra (28)', 'Speed (deg/day)', 'Motion State', 'Ray Weight', 'Nature', 'Nature Reason', 'Active Rays', 'Impact Note']
            .map(csvCell)
            .join(','),
          ...data.sarvatobhadra.deepAnalysis.planetMotions.map((m) =>
            [
              m.planet,
              m.nakshatra28Name,
              m.speedDegPerDay.toFixed(4),
              m.motionState,
              m.rayWeight,
              m.nature,
              m.natureReason,
              m.activeRaysLabel,
              m.impactNote,
            ]
              .map(csvCell)
              .join(','),
          ),
          '',
          `SECTION: Pairwise Vedha Yogas (${modeLabel})`,
          ['Target', 'Combo Name', 'Planets', 'Tone', 'Interpretation']
            .map(csvCell)
            .join(','),
          ...(data.sarvatobhadra.deepAnalysis.pairCombinations.length > 0
            ? data.sarvatobhadra.deepAnalysis.pairCombinations.map((pc) =>
                [pc.targetLabel, pc.comboName, pc.planets.join(' + '), pc.tone, pc.interpretation]
                  .map(csvCell)
                  .join(','),
              )
            : [['None', 'No pairwise Vedha yogas active', '—', '—', '—'].map(csvCell).join(',')]),
          '',
          `SECTION: Swara & Akshara Analysis (${modeLabel})`,
          ['Name Sound', 'Matched Syllable', 'Consonant Status', 'Consonant Benefics', 'Consonant Malefics', 'Vowel Char', 'Vowel Label', 'Vowel Status', 'Vowel Benefics', 'Vowel Malefics', 'Interpretation']
            .map(csvCell)
            .join(','),
          (() => {
            const sw = data.sarvatobhadra.deepAnalysis!.swaraAnalysis;
            return [
              sw.nameSound,
              sw.matchedSyllableLabel,
              sw.consonantStatus,
              sw.consonantBenefics.join('; ') || 'None',
              sw.consonantMalefics.join('; ') || 'None',
              sw.vowelChar ?? 'None',
              sw.vowelLabel ?? 'None',
              sw.vowelStatus,
              sw.vowelBenefics.join('; ') || 'None',
              sw.vowelMalefics.join('; ') || 'None',
              sw.interpretation,
            ]
              .map(csvCell)
              .join(',');
          })(),
          '',
          `SECTION: 9 Natal Planet Stars (${modeLabel})`,
          ['Natal Planet', 'Nakshatra (28)', 'Status', 'Weighted Score', 'Direct Occupants', 'Shubha Vedha', 'Papa Vedha', 'Effect Summary']
            .map(csvCell)
            .join(','),
          ...data.sarvatobhadra.deepAnalysis.natalPlanetVedha.map((np) =>
            [
              np.planet,
              np.nakshatra28Name,
              np.status,
              np.weightedScore,
              np.directOccupants.join('; ') || 'None',
              np.beneficVedha.join('; ') || 'None',
              np.maleficVedha.join('; ') || 'None',
              np.effectSummary,
            ]
              .map(csvCell)
              .join(','),
          ),
        ]
      : []),
    '',
    `SECTION: 9x9 ${modeLabel} Sarvatobhadra Cells`,
    ['Row', 'Col', 'Kind', 'Label', 'Full Name', 'Natal Tags', `${modeLabel} Planets`, 'Shubha Vedha', 'Papa Vedha']
      .map(csvCell)
      .join(','),
    ...data.sarvatobhadra.grid.flat().map((c) => {
      const shubha = c.vedhaFrom
        .filter((v) => v.nature.startsWith('Shubha'))
        .map((v) => `${v.planet} (${v.ray.split(' ')[0]})`)
        .join('; ');
      const papa = c.vedhaFrom
        .filter((v) => v.nature.startsWith('Papa'))
        .map((v) => `${v.planet} (${v.ray.split(' ')[0]})`)
        .join('; ');
      return [
        c.row + 1,
        c.col + 1,
        c.kind,
        c.label,
        c.subLabel ?? c.label,
        c.natalTags.join('; '),
        c.transitingPlanets.join('; '),
        shubha,
        papa,
      ]
        .map(csvCell)
        .join(',');
    }),
  ];
  const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = profileName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'chart';
  const a = document.createElement('a');
  a.href = url;
  a.download = `sarvatobhadra-${mode}-${slug}-${data.transitDate}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ChakrasPanel: React.FC<ChakrasPanelProps> = ({
  activeChart,
  config,
  calcResult,
  subPanel: controlledSubPanel,
  onSubPanelChange,
}) => {
  const { isPro } = useExperienceMode();
  const [localSubView, setLocalSubView] = useState<ChakraSubView>('sbc');
  const subView = controlledSubPanel ?? localSubView;
  const setSubView = (next: ChakraSubView) => {
    if (onSubPanelChange) onSubPanelChange(next);
    else setLocalSubView(next);
  };
  const [sbcMode, setSbcMode] = useState<SbcMode>('transit');
  const [sbcRayMode, setSbcRayMode] = useState<SbcRayMode>('2-ray');
  const [sbcTimeline, setSbcTimeline] = useState<SbcSlowMoverTimelineResult | null>(null);
  const [sbcTimelineLoading, setSbcTimelineLoading] = useState<boolean>(false);
  const [sbcTimelineError, setSbcTimelineError] = useState<string | null>(null);
  const [partyB, setPartyB] = useState<SbcPartyBConfig>({
    enabled: false,
    label: 'Opponent / Party B',
    nakshatra28Index: 0,
    nameSound: 'RA',
  });
  const [transitDate, setTransitDate] = useState<string>(todayIso);
  const [transitTime, setTransitTime] = useState<string>('12:00:00');
  const [nameSound, setNameSound] = useState<string>(() =>
    (activeChart.displayName.replace(/[^A-Za-z]/g, '').slice(0, 2) || 'A').toUpperCase(),
  );
  const [debouncedNameSound, setDebouncedNameSound] = useState<string>(nameSound);
  const [data, setData] = useState<ChakrasBundleResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCellCoord, setSelectedCellCoord] = useState<[number, number] | null>(null);
  const [vedhaFilter, setVedhaFilter] = useState<VedhaFilter>('all');
  const [guidanceOpen, setGuidanceOpen] = useState<boolean>(false);
  const lastChartIdRef = useRef<string | null>(null);
  const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sbcGridRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const firstSyllable =
      (activeChart.displayName.replace(/[^A-Za-z]/g, '').slice(0, 2) || 'A').toUpperCase();
    setNameSound(firstSyllable);
    setDebouncedNameSound(firstSyllable);
  }, [activeChart.id, activeChart.displayName]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedNameSound(nameSound), 300);
    return () => window.clearTimeout(timer);
  }, [nameSound]);

  useEffect(() => {
    let cancelled = false;
    async function loadChakras() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ephemeris/chakras', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            birth: {
              birthDate: activeChart.birthDate,
              birthTime: activeChart.birthTime,
              latitude: activeChart.latitude,
              longitude: activeChart.longitude,
              placeName: activeChart.placeName,
              uncertaintyMinutes: activeChart.uncertaintyMinutes,
              manualIanaZone: activeChart.manualIanaZone,
              manualUtcOffsetMinutes: activeChart.manualUtcOffsetMinutes,
            },
            config,
            transitDate,
            transitTime,
            nameSound: debouncedNameSound,
            sbcRayMode,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to calculate Chakras.');
        if (!cancelled) {
          setData(json as ChakrasBundleResult);
          // Only reset selection to Janma Nakshatra when switching charts (keep user's cell when stepping dates!)
          if (lastChartIdRef.current !== activeChart.id) {
            lastChartIdRef.current = activeChart.id;
            const grid = (json as ChakrasBundleResult).sarvatobhadra.grid;
            for (let r = 0; r < 9; r++) {
              for (let c = 0; c < 9; c++) {
                if (grid[r][c].natalTags.includes('Janma Nakshatra')) {
                  setSelectedCellCoord([r, c]);
                  return;
                }
              }
            }
            setSelectedCellCoord([4, 4]);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Chakra calculation failed.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadChakras();
    return () => {
      cancelled = true;
    };
  }, [activeChart, config, transitDate, transitTime, debouncedNameSound, sbcRayMode]);

  // Lazy-load 180-day slow-mover SBC shift timeline in Pro Transit mode
  useEffect(() => {
    if (!isPro || subView !== 'sbc' || sbcMode !== 'transit') return;
    let cancelled = false;
    async function loadTimeline() {
      setSbcTimelineLoading(true);
      setSbcTimelineError(null);
      try {
        const res = await fetch('/api/ephemeris/sbc-timeline', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            birth: {
              birthDate: activeChart.birthDate,
              birthTime: activeChart.birthTime,
              latitude: activeChart.latitude,
              longitude: activeChart.longitude,
              placeName: activeChart.placeName,
              uncertaintyMinutes: activeChart.uncertaintyMinutes,
              manualIanaZone: activeChart.manualIanaZone,
              manualUtcOffsetMinutes: activeChart.manualUtcOffsetMinutes,
            },
            config,
            anchorDate: transitDate,
            nameSound: debouncedNameSound,
            sbcRayMode,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to compute slow-mover timeline.');
        if (!cancelled) setSbcTimeline(json as SbcSlowMoverTimelineResult);
      } catch (err) {
        if (!cancelled) {
          setSbcTimelineError(
            err instanceof Error ? err.message : 'Slow-mover timeline calculation failed.',
          );
        }
      } finally {
        if (!cancelled) setSbcTimelineLoading(false);
      }
    }
    void loadTimeline();
    return () => {
      cancelled = true;
    };
  }, [isPro, subView, sbcMode, activeChart, config, transitDate, debouncedNameSound, sbcRayMode]);

  // Pure client-side Natal 9x9 SBC bundle computed straight from natal planetary longitudes & speeds
  const natalSbcBundle: ChakrasBundleResult = useMemo(() => {
    const birthYear = Number(activeChart.birthDate.slice(0, 4)) || 2000;
    const serverVara = data?.sarvatobhadra.natalMarkers.janmaVara;
    const serverVaraIdx = serverVara ? WEEKDAY_NAMES_EN.indexOf(serverVara) : -1;
    const fallbackVaraIdx = new Date(`${activeChart.birthDate}T12:00:00Z`).getUTCDay();
    const natalVedicWeekday =
      serverVaraIdx >= 0 ? serverVaraIdx : Number.isFinite(fallbackVaraIdx) ? fallbackVaraIdx : 0;

    return computeAllChakras({
      natalAscendant: calcResult.ascendant,
      natalPlanets: calcResult.planets,
      natalVedicWeekday,
      birthYear,
      birthDate: activeChart.birthDate,
      nodeMode: config.nodeMode,
      sbcRayMode,
      transitDate: activeChart.birthDate,
      transitTime: activeChart.birthTime,
      timezoneLabel: `${calcResult.timezone.ianaZone} (${calcResult.timezone.offsetLabel})`,
      ayanamsaName: calcResult.ayanamsaName,
      nameSound: debouncedNameSound || nameSound,
      transitPlanets: calcResult.planets.map((p) => ({
        id: p.id,
        longitude: p.longitude,
        speedLon: p.speedLongitude,
      })),
    });
  }, [activeChart, calcResult, config.nodeMode, sbcRayMode, data?.sarvatobhadra.natalMarkers.janmaVara, debouncedNameSound, nameSound]);

  // Active SBC bundle: switches instantaneously between Natal Birth Chart and Live Transit Chart
  const activeSbcBundle = useMemo<ChakrasBundleResult | null>(() => {
    if (sbcMode === 'natal') return natalSbcBundle;
    return data;
  }, [sbcMode, natalSbcBundle, data]);

  const selectedCell: SarvatobhadraCell | null = useMemo(() => {
    if (!activeSbcBundle || !selectedCellCoord) return null;
    return activeSbcBundle.sarvatobhadra.grid[selectedCellCoord[0]]?.[selectedCellCoord[1]] ?? null;
  }, [activeSbcBundle, selectedCellCoord]);

  // Dynamic planet nature map derived from Vedha entries (respects waning Moon & afflicted Mercury)
  const planetNatureMap = useMemo(() => {
    const map = new Map<PlanetId, 'benefic' | 'malefic'>();
    if (!activeSbcBundle) return map;
    for (const cell of activeSbcBundle.sarvatobhadra.grid.flat()) {
      for (const v of cell.vedhaFrom) {
        if (!map.has(v.planet)) {
          map.set(v.planet, v.nature.startsWith('Shubha') ? 'benefic' : 'malefic');
        }
      }
    }
    return map;
  }, [activeSbcBundle]);

  // Coordinates of each planet on the perimeter ring
  const planetCoordMap = useMemo(() => {
    const map = new Map<PlanetId, [number, number]>();
    if (!activeSbcBundle) return map;
    for (const cell of activeSbcBundle.sarvatobhadra.grid.flat()) {
      for (const p of cell.transitingPlanets) {
        map.set(p, [cell.row, cell.col]);
      }
    }
    return map;
  }, [activeSbcBundle]);

  const stationaryPlanetSet = useMemo(() => {
    const set = new Set<PlanetId>(activeSbcBundle?.sarvatobhadra.stationaryPlanets ?? []);
    if (activeSbcBundle && set.size === 0) {
      for (const cell of activeSbcBundle.sarvatobhadra.grid.flat()) {
        for (const v of cell.vedhaFrom) {
          if (v.isStationary) set.add(v.planet);
        }
      }
    }
    return set;
  }, [activeSbcBundle]);

  // 3-Step Convergence metrics (safe fallback if an older server payload omits optional fields)
  const sbcConvergence = useMemo(() => {
    if (!activeSbcBundle) return null;
    const pillars = activeSbcBundle.sarvatobhadra.targetVedhaSummary;
    if (activeSbcBundle.sarvatobhadra.convergence) {
      return activeSbcBundle.sarvatobhadra.convergence;
    }
    const beneficCount = pillars.filter((t) => t.status === 'Protected (Shubha)').length;
    const maleficCount = pillars.filter((t) => t.status === 'Afflicted (Papa)').length;
    const mixedCount = pillars.filter((t) => t.status === 'Mixed Vedha').length;
    const clearCount = pillars.filter((t) => t.status === 'Clear').length;
    const rule3of5Triggered = beneficCount >= 3 || maleficCount >= 3;
    const direction =
      maleficCount >= 3
        ? ('Malefic Pressure (3+ of 5)' as const)
        : beneficCount >= 3
          ? ('Benefic Surge (3+ of 5)' as const)
          : ('Balanced / Watch' as const);
    return {
      beneficCount,
      maleficCount,
      mixedCount,
      clearCount,
      rule3of5Triggered,
      direction,
      summary:
        maleficCount >= 3
          ? `${maleficCount} of 5 pillars receive pure Papa Vedha — 3-of-5 convergence active.`
          : beneficCount >= 3
            ? `${beneficCount} of 5 pillars receive pure Shubha Vedha — 3-of-5 benefic convergence active.`
            : `${beneficCount} protected, ${mixedCount} mixed (Vedha Bhanga), ${maleficCount} afflicted, ${clearCount} clear — below the 3-of-5 event threshold.`,
    };
  }, [activeSbcBundle]);

  // Slow movers (Climate) vs Fast movers (Trigger) across all 5 pillars
  const climateVsTrigger = useMemo(() => {
    if (!activeSbcBundle) return { climate: [] as string[], trigger: [] as string[] };
    const climate = new Set<string>();
    const trigger = new Set<string>();
    for (const row of activeSbcBundle.sarvatobhadra.targetVedhaSummary) {
      const names = [...row.beneficVedha, ...row.maleficVedha].map((s) => s.split(' ')[0]);
      for (const n of names) {
        if (SLOW_MOVERS.has(n as PlanetId)) climate.add(n);
        else trigger.add(n);
      }
    }
    return { climate: Array.from(climate), trigger: Array.from(trigger) };
  }, [activeSbcBundle]);

  // Step 5c: Vimshottari Dasha + Ashtakavarga BAV cross-check for Janma Nakshatra & Janma Rashi (Transit mode)
  const transitCrossCheck = useMemo(() => {
    if (!activeSbcBundle || sbcMode !== 'transit') return null;
    const dasha = findActiveVimshottariOnDate(calcResult, activeSbcBundle.transitDate);
    const natalMoon = calcResult.planets.find((p) => p.id === 'Moon');
    const janmaRashiIdx = natalMoon?.signIndex ?? 0;
    const janmaRashiName = natalMoon?.signName ?? '—';
    const bhinna = calcResult.phase2.ashtakavarga.bhinna;

    const lunarPillars = activeSbcBundle.sarvatobhadra.targetVedhaSummary.filter(
      (r) => r.target === 'Janma Nakshatra' || r.target === 'Janma Rashi',
    );
    const uniqueMalefics = Array.from(
      new Set(lunarPillars.flatMap((r) => r.maleficVedha.map((s) => s.split(' ')[0] as PlanetId))),
    );
    const bavChecks = uniqueMalefics.map((planet) => {
      if (!SEVEN_BAV_PLANETS.has(planet)) {
        return { planet, bindus: null as number | null, verdict: 'No classical BAV (node)' };
      }
      const bindus = bhinna[planet as keyof typeof bhinna]?.signs?.[janmaRashiIdx] ?? null;
      const verdict =
        bindus === null
          ? 'Unavailable'
          : bindus >= 5
            ? 'Softened (5+ BAV)'
            : bindus <= 3
              ? 'Full pressure (0–3 BAV)'
              : 'Moderate (4 BAV)';
      return { planet, bindus, verdict };
    });

    const natalStarRows = activeSbcBundle.sarvatobhadra.deepAnalysis?.natalPlanetVedha ?? [];
    const dashaStarEntries: Array<{ role: 'MD' | 'AD' | 'PD'; lord: string }> = dasha
      ? [
          { role: 'MD', lord: dasha.maha },
          ...(dasha.antar && dasha.antar !== '—' ? [{ role: 'AD' as const, lord: dasha.antar }] : []),
          ...(dasha.pratyantar ? [{ role: 'PD' as const, lord: dasha.pratyantar }] : []),
        ]
      : [];
    const dashaLordStarVedha = dashaStarEntries
      .map((entry) => {
        const row = natalStarRows.find((r) => r.planet === entry.lord);
        return row ? { role: entry.role, ...row } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const mdRow = dashaLordStarVedha.find((r) => r.role === 'MD');
    const adRow = dashaLordStarVedha.find((r) => r.role === 'AD');
    let mdAdConsensus: {
      tone: 'positive' | 'danger' | 'warning';
      label: string;
      note: string;
    } | null = null;
    if (mdRow && adRow) {
      if (mdRow.status === 'Protected (Shubha)' && adRow.status === 'Protected (Shubha)') {
        mdAdConsensus = {
          tone: 'positive',
          label: 'MD + AD Double Benefic Consensus',
          note: `Both ${mdRow.planet} (MD) and ${adRow.planet} (AD) receive supportive Shubha Vedha — strong green light for this Dasha period.`,
        };
      } else if (mdRow.status === 'Afflicted (Papa)' && adRow.status === 'Afflicted (Papa)') {
        mdAdConsensus = {
          tone: 'danger',
          label: 'MD + AD Double Malefic Consensus',
          note: `Both ${mdRow.planet} (MD) and ${adRow.planet} (AD) face Papa Vedha simultaneously — exercise extra caution and pace commitments.`,
        };
      } else if (
        (mdRow.status === 'Protected (Shubha)' && adRow.status === 'Afflicted (Papa)') ||
        (mdRow.status === 'Afflicted (Papa)' && adRow.status === 'Protected (Shubha)')
      ) {
        mdAdConsensus = {
          tone: 'warning',
          label: 'MD vs AD Divergent Signal',
          note: `${mdRow.planet} (MD: ${mdRow.status.split(' ')[0]}) and ${adRow.planet} (AD: ${adRow.status.split(' ')[0]}) pull in opposite directions — expect selective wins alongside delays.`,
        };
      }
    }

    return { dasha, dashaLordStarVedha, mdAdConsensus, janmaRashiName, bavChecks };
  }, [activeSbcBundle, sbcMode, calcResult]);

  const activeDashaForDate = useMemo(() => {
    if (!activeSbcBundle) return null;
    return findActiveVimshottariOnDate(calcResult, activeSbcBundle.transitDate);
  }, [calcResult, activeSbcBundle]);

  const activeDashaRoles = useMemo<Record<string, Array<'MD' | 'AD' | 'PD'>>>(() => {
    const map: Record<string, Array<'MD' | 'AD' | 'PD'>> = {};
    if (!activeDashaForDate) return map;
    const add = (planet: string | undefined, role: 'MD' | 'AD' | 'PD') => {
      if (!planet || planet === '—') return;
      map[planet] = map[planet] ? [...map[planet], role] : [role];
    };
    add(activeDashaForDate.maha, 'MD');
    add(activeDashaForDate.antar, 'AD');
    add(activeDashaForDate.pratyantar, 'PD');
    return map;
  }, [activeDashaForDate]);

  const formatVedhaWithDasha = (rawEntry: string): string => {
    const pName = rawEntry.split(' ')[0];
    const roles = activeDashaRoles[pName];
    if (!roles || roles.length === 0) return rawEntry;
    return `${pName} [${roles.join('/')}] ${rawEntry.slice(pName.length).trim()}`;
  };

  const computeCellPriority = (planets: PlanetId[]): 'Highest' | 'High' | 'Low–Moderate' => {
    const hasMdAd = planets.some((p) => (activeDashaRoles[p] ?? []).some((r) => r === 'MD' || r === 'AD'));
    if (hasMdAd) return 'Highest';
    const hasSlowOrPd = planets.some(
      (p) => SLOW_MOVERS.has(p) || (activeDashaRoles[p] ?? []).includes('PD'),
    );
    if (hasSlowOrPd) return 'High';
    return 'Low–Moderate';
  };

  const filteredSelectedVedha = useMemo(() => {
    if (!selectedCell) return [];
    return selectedCell.vedhaFrom.filter((v) => matchesVedhaFilter(v, vedhaFilter));
  }, [selectedCell, vedhaFilter]);

  // Highlight cells belonging to the planet(s) casting filtered Vedha onto the selected cell, colored by nature
  const vedhaSourceNatureMap = useMemo(() => {
    const map = new Map<PlanetId, 'benefic' | 'malefic'>();
    for (const v of filteredSelectedVedha) {
      map.set(v.planet, v.nature.startsWith('Shubha') ? 'benefic' : 'malefic');
    }
    return map;
  }, [filteredSelectedVedha]);

  // Ray paths connecting Vedha-casting planet cells to the selected cell
  const rayPaths = useMemo(() => {
    if (!selectedCell) return [];
    const targetX = (selectedCell.col + 0.5) * 100;
    const targetY = (selectedCell.row + 0.5) * 100;
    return filteredSelectedVedha
      .map((v, idx) => {
        const src = planetCoordMap.get(v.planet);
        if (!src) return null;
        const x1 = (src[1] + 0.5) * 100;
        const y1 = (src[0] + 0.5) * 100;
        const dx = targetX - x1;
        const dy = targetY - y1;
        const len = Math.hypot(dx, dy);
        if (len < 1) return null;
        // Trim arrow tip slightly so it lands cleanly at the edge of the target cell
        const trim = 28;
        const x2 = x1 + (dx * Math.max(0, len - trim)) / len;
        const y2 = y1 + (dy * Math.max(0, len - trim)) / len;
        return {
          key: `${v.planet}-${v.ray}-${idx}`,
          x1,
          y1,
          x2,
          y2,
          isBenefic: v.nature.startsWith('Shubha'),
          ray: v.ray,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [selectedCell, filteredSelectedVedha, planetCoordMap]);

  const handleSelectPillar = (
    target: ChakrasBundleResult['sarvatobhadra']['targetVedhaSummary'][number]['target'],
  ) => {
    if (!activeSbcBundle) return;
    const matches = activeSbcBundle.sarvatobhadra.grid
      .flat()
      .filter((cell) => cellMatchesPillar(cell, target));
    if (matches.length === 0) return;
    const currentIdx = selectedCellCoord
      ? matches.findIndex((c) => c.row === selectedCellCoord[0] && c.col === selectedCellCoord[1])
      : -1;
    const nextCell = matches[(currentIdx + 1) % matches.length];
    setSelectedCellCoord([nextCell.row, nextCell.col]);
    cellRefs.current[`${nextCell.row}-${nextCell.col}`]?.focus();
  };

  const handleGridKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    row: number,
    col: number,
  ) => {
    let nr = row;
    let nc = col;
    if (e.key === 'ArrowUp') nr = Math.max(0, row - 1);
    else if (e.key === 'ArrowDown') nr = Math.min(8, row + 1);
    else if (e.key === 'ArrowLeft') nc = Math.max(0, col - 1);
    else if (e.key === 'ArrowRight') nc = Math.min(8, col + 1);
    else if (e.key === 'Home') nc = 0;
    else if (e.key === 'End') nc = 8;
    else return;
    e.preventDefault();
    setSelectedCellCoord([nr, nc]);
    cellRefs.current[`${nr}-${nc}`]?.focus();
  };

  const activeChakraReading = useMemo(() => {
    const bundleForReading = subView === 'sbc' ? activeSbcBundle : data;
    if (!bundleForReading) return null;
    const birthYear = Number(activeChart.birthDate.slice(0, 4)) || 1990;
    return buildSingleChakraReading({
      chakra: subView,
      bundle: bundleForReading,
      natalPlanets: calcResult.planets,
      jaimini: calcResult.phase3.jaimini,
      birthYear,
      nativeName: activeChart.displayName,
      sbcMode: subView === 'sbc' ? sbcMode : 'transit',
    });
  }, [subView, sbcMode, activeSbcBundle, data, activeChart.birthDate, activeChart.displayName, calcResult.planets, calcResult.phase3.jaimini]);

  const selectedNakshatraName =
    selectedCell?.kind === 'nakshatra' ? (selectedCell.subLabel ?? selectedCell.label) : null;

  const partyBCoordKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!isPro || !partyB.enabled || !activeSbcBundle) return keys;
    const grid = activeSbcBundle.sarvatobhadra.grid;
    if (partyB.nakshatra28Index !== null) {
      for (const cell of grid.flat()) {
        if (cell.nakshatraIndex28 === partyB.nakshatra28Index) {
          keys.add(`${cell.row}-${cell.col}`);
        }
      }
    }
    for (const sc of findSoundCellsOnGrid(grid, partyB.nameSound)) {
      keys.add(`${sc.row}-${sc.col}`);
    }
    return keys;
  }, [isPro, partyB, activeSbcBundle]);

  const handleSelectNakshatra = (nakshatra28Name: string) => {
    if (!activeSbcBundle) return;
    const grid = activeSbcBundle.sarvatobhadra.grid;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = grid[r][c];
        if (cell.kind === 'nakshatra' && (cell.subLabel === nakshatra28Name || cell.label === nakshatra28Name)) {
          setSelectedCellCoord([r, c]);
          sbcGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          window.requestAnimationFrame(() => {
            cellRefs.current[`${r}-${c}`]?.focus({ preventScroll: true });
          });
          return;
        }
      }
    }
  };

  const guidanceHeaderMeta: Record<ChakraSubView, { title: string; desc: string }> = {
    sbc: {
      title: activeSbcBundle?.sarvatobhadra.deepAnalysis
        ? 'Sarvatobhadra Deities, Mantras & Remedies'
        : 'Sarvatobhadra Chakra Reading, Vedha Guidance & Remedies',
      desc: activeSbcBundle?.sarvatobhadra.deepAnalysis
        ? 'Presiding deities, sacred mantras, and ethical Shanti guidance for this Sarvatobhadra reading.'
        : '5-pillar Shubha/Papa Vedha interpretations, presiding deities, mantras, and ethical Shanti guidance.',
    },
    sudarshana: {
      title: 'Sudarshana Chakra Reading, 6-Year Timeline & Remedies',
      desc: 'Triple-wheel (Lagna/Chandra/Surya) predictions, rolling 6-year progression, and annual lord guidance.',
    },
    kota: {
      title: 'Kota Chakra Fortress Defense Reading & Remedies',
      desc: 'Zone-by-zone defense analysis, Kota Swami & Kota Pala deities, and fortress Shanti guidance.',
    },
    sanghatta: {
      title: 'Sanghatta Chakra Sensitivity Reading & Remedies',
      desc: 'Interpretations for the 6 sensitive nakshatra offsets from Janma Nakshatra and calming guidance.',
    },
    kurma: {
      title: 'Kurma Chakra Directional Reading & Guidance',
      desc: '9 directional tortoise sectors, natal/transit activations, and workspace/travel alignment.',
    },
    kalanala: {
      title: 'Kalanala Chakra Solar-Spoke Reading & Remedies',
      desc: '7-spoke solar nakshatra Vedha predictions relative to Janma Nakshatra and solar timing guidance.',
    },
  };

  const chakraTabs: Array<{ id: ChakraSubView; label: string }> = [
    { id: 'sbc', label: '9×9 Sarvatobhadra' },
    { id: 'sudarshana', label: 'Sudarshana' },
    { id: 'kota', label: 'Kota' },
    { id: 'sanghatta', label: 'Sanghatta' },
    { id: 'kurma', label: 'Kurma' },
    { id: 'kalanala', label: 'Kalanala' },
  ];

  return (
    <div className="space-y-6">
      {/* Controls & Chakra Selector */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              {chakraTabs.find((t) => t.id === subView)?.label ?? 'Classical Chakras'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {guidanceHeaderMeta[subView].desc}
            </p>
          </div>

          {subView === 'sbc' && sbcMode === 'natal' ? (
            <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-3 py-1.5 text-xs text-[var(--accent-primary)] font-mono">
              Natal Snapshot · {activeChart.birthDate} {activeChart.birthTime}
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-2.5 text-xs">
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">Transit Date</span>
                <input
                  type="date"
                  aria-label="Chakra Transit Date"
                  value={transitDate}
                  onChange={(e) => setTransitDate(e.target.value)}
                  className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">Transit Time</span>
                <input
                  type="time"
                  aria-label="Chakra Transit Time"
                  step={1}
                  value={transitTime}
                  onChange={(e) => setTransitTime(e.target.value.length === 5 ? `${e.target.value}:00` : e.target.value)}
                  className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          )}
        </div>

        {!(subView === 'sbc' && sbcMode === 'natal') && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Quick transit date steppers">
              {(
                [
                  { label: '−1d', date: shiftIsoDate(transitDate, -1) },
                  { label: 'Today', date: todayIso() },
                  { label: '+1d', date: shiftIsoDate(transitDate, 1) },
                  { label: '+7d', date: shiftIsoDate(transitDate, 7) },
                  { label: '+30d', date: shiftIsoDate(transitDate, 30) },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setTransitDate(preset.date)}
                  className={`rounded-lg px-2 py-1 font-mono text-[10px] border transition-colors cursor-pointer ${
                    transitDate === preset.date
                      ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {loading && data && (
              <span className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-medium">
                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                Updating…
              </span>
            )}
          </div>
        )}

        <div
          role="tablist"
          aria-label="Classical Chakra views"
          onKeyDown={handleRovingTabKeyDown}
          className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]"
        >
          {chakraTabs.map((t) => {
            const active = subView === t.id;
            return (
              <a
                key={t.id}
                id={`chakra-tab-${t.id}`}
                href={formatRouteHash({
                  ...DEFAULT_ROUTE,
                  destination: 'chakras',
                  chakraSubTab: t.id,
                  chartId: activeChart.id,
                })}
                role="tab"
                aria-selected={active}
                aria-controls={`chakra-panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={(e) => interceptNavClick(e, () => setSubView(t.id))}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </a>
            );
          })}
        </div>

        {error && (
          <div role="alert" className="rounded-xl p-3 bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] text-xs text-[var(--tone-danger)]">
            {error}
          </div>
        )}
        {loading && !data && (
          <div className="h-64 rounded-xl bg-[var(--bg-subtle)] animate-pulse border border-[var(--border-subtle)]" />
        )}
      </section>

      <div
        role="tabpanel"
        id={`chakra-panel-${subView}`}
        aria-labelledby={`chakra-tab-${subView}`}
        tabIndex={0}
        className="focus:outline-none space-y-6"
      >
      {activeSbcBundle && subView === 'sbc' && (
        <div className="space-y-6">
          <div className={isPro ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start' : 'max-w-4xl mx-auto w-full'}>
          {/* Interactive 9x9 Sarvatobhadra Grid */}
          <section ref={sbcGridRef} className={`${isPro ? 'xl:col-span-7' : ''} rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  9×9 {sbcMode === 'natal' ? 'Natal' : 'Transit'} Sarvatobhadra Chakra (SBC)
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Click or use arrow keys to inspect Direct (Left), Retrograde (Right), and Straight (Front) Vedha rays.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2 text-xs">
                <div
                  role="group"
                  aria-label="Sarvatobhadra Chakra mode"
                  className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
                >
                  {(
                    [
                      { id: 'natal', label: 'Natal Chakra' },
                      { id: 'transit', label: 'Transit Chakra' },
                    ] as const
                  ).map((opt) => {
                    const active = sbcMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSbcMode(opt.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div
                  role="group"
                  aria-label="Sarvatobhadra ray lineage mode"
                  className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
                >
                  {(
                    [
                      { id: '2-ray', label: '2-Ray (Motion)' },
                      { id: 'hybrid-3-ray', label: 'Hybrid' },
                      { id: '3-ray', label: '3-Ray (Full)' },
                    ] as const
                  ).map((opt) => {
                    const active = sbcRayMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSbcRayMode(opt.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <label className="block">
                  <span className="text-[10px] text-[var(--text-muted)] block mb-0.5">Name Sound (Akshara)</span>
                  <input
                    type="text"
                    aria-label="Native Name Sound Akshara"
                    maxLength={6}
                    value={nameSound}
                    onChange={(e) => setNameSound(e.target.value.toUpperCase())}
                    placeholder="e.g. RA, A"
                    className="w-24 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1 font-mono text-xs text-[var(--text-primary)]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => exportSbcCsv(activeSbcBundle, activeChart.displayName, sbcMode)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3" aria-hidden="true" />
                  Export SBC CSV
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[10px]">
              <span className="inline-flex items-center gap-1 text-[var(--tone-positive)]">
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded text-[8px] font-mono font-bold bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)]">S</span>
                Shubha
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--tone-danger)]">
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded text-[8px] font-mono font-bold bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)]">P</span>
                Papa
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--accent-primary)]">
                <span className="w-2.5 h-2.5 rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-wash)] inline-block" /> Natal Marker
              </span>
              {isPro && partyB.enabled && (
                <span className="inline-flex items-center gap-1 text-[var(--tone-warning)]">
                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded text-[8px] font-mono font-bold bg-[var(--tone-warning-bg)] border border-dashed border-[var(--tone-warning)]">B</span>
                  {partyB.label.trim() || 'Party B'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <div
                className="flex flex-wrap items-center gap-1"
                role="group"
                aria-label="Filter incoming Vedha rays"
              >
                {(
                  [
                    { id: 'all', label: 'All Rays' },
                    { id: 'malefic', label: 'Malefics' },
                    { id: 'benefic', label: 'Benefics' },
                    { id: 'slow', label: 'Slow Movers' },
                  ] as const
                ).map((chip) => {
                  const active = vedhaFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setVedhaFilter(chip.id)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer ${
                        active
                          ? chip.id === 'malefic'
                            ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                            : chip.id === 'benefic'
                              ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                              : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--text-muted)]">
                <span>── Front</span>
                <span>╌╌ Direct</span>
                <span>··· Retro</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[520px] space-y-1">
                {/* North Compass Header */}
                <div className="text-center font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                  N · North
                </div>

                <div className="grid grid-cols-[18px_1fr_18px] items-center gap-1">
                  {/* West Compass Label */}
                  <div
                    className="flex items-center justify-center font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)] select-none"
                    style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                  >
                    W · West
                  </div>

                  {/* Relative wrapper holding 9x9 grid + aligned SVG ray-path overlay */}
                  <div className="relative">
                    <div
                      key={sbcMode}
                      className="grid grid-cols-9 rounded-xl overflow-hidden border border-[var(--border-subtle)] serene-enter"
                      role="grid"
                      aria-label="9 by 9 Sarvatobhadra Chakra"
                    >
                      {activeSbcBundle.sarvatobhadra.grid.flat().map((cell) => {
                        const isSelected =
                          selectedCellCoord?.[0] === cell.row && selectedCellCoord?.[1] === cell.col;
                        const matchedSourceNatures = cell.transitingPlanets
                          .map((p) => vedhaSourceNatureMap.get(p))
                          .filter((n): n is 'benefic' | 'malefic' => n !== undefined);
                        const hasBeneficSource = matchedSourceNatures.includes('benefic');
                        const hasMaleficSource = matchedSourceNatures.includes('malefic');
                        const isSourceOfSelected = matchedSourceNatures.length > 0;

                        const filteredCellVedha = cell.vedhaFrom.filter((v) =>
                          matchesVedhaFilter(v, vedhaFilter),
                        );
                        const hasShubha = filteredCellVedha.some((v) =>
                          v.nature.startsWith('Shubha'),
                        );
                        const hasPapa = filteredCellVedha.some((v) => v.nature.startsWith('Papa'));

                        let bgClass = 'bg-[var(--bg-surface)]';
                        if (cell.kind === 'nakshatra') bgClass = 'bg-[var(--bg-subtle)]';
                        else if (cell.kind === 'rashi') bgClass = 'bg-[var(--accent-wash)]';
                        else if (cell.kind === 'tithi' || cell.kind === 'center')
                          bgClass = 'bg-[var(--tone-warning-bg)]';
                        else if (cell.kind === 'vowel') bgClass = 'bg-[var(--bg-subtle)]';

                        if (cell.isNatalHighlight) bgClass = 'bg-[var(--accent-wash)]';
                        const isPartyBCell = partyBCoordKeys.has(`${cell.row}-${cell.col}`);
                        if (isPartyBCell && !isSelected) {
                          bgClass = `${bgClass} ring-1 ring-inset ring-dashed ring-[var(--tone-warning)]`;
                        }
                        if (isSourceOfSelected) {
                          if (hasBeneficSource && hasMaleficSource) {
                            bgClass =
                              'bg-[var(--tone-warning-bg)] ring-1 ring-inset ring-[var(--tone-warning)]';
                          } else if (hasBeneficSource) {
                            bgClass =
                              'bg-[var(--tone-positive-bg)] ring-1 ring-inset ring-[var(--tone-positive)]';
                          } else {
                            bgClass =
                              'bg-[var(--tone-danger-bg)] ring-1 ring-inset ring-[var(--tone-danger)]';
                          }
                        }
                        if (isSelected) bgClass = 'bg-[var(--accent-primary)] text-[var(--accent-ink)]';

                        return (
                          <button
                            key={`${cell.row}-${cell.col}`}
                            ref={(el) => {
                              cellRefs.current[`${cell.row}-${cell.col}`] = el;
                            }}
                            type="button"
                            tabIndex={
                              isSelected || (!selectedCellCoord && cell.row === 4 && cell.col === 4)
                                ? 0
                                : -1
                            }
                            aria-pressed={isSelected}
                            aria-label={`${cell.subLabel ?? cell.label} (${cell.kind})${cell.transitingPlanets.length ? `, Transit: ${cell.transitingPlanets.join(', ')}` : ''}${hasShubha ? ', Shubha Vedha' : ''}${hasPapa ? ', Papa Vedha' : ''}`}
                            onClick={() => setSelectedCellCoord([cell.row, cell.col])}
                            onKeyDown={(e) => handleGridKeyDown(e, cell.row, cell.col)}
                            className={`aspect-square p-1 border-r border-b border-[var(--border-subtle)] flex flex-col justify-between text-left transition-colors cursor-pointer overflow-hidden focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[var(--accent-primary)] ${bgClass}`}
                          >
                            <div className="flex items-start justify-between gap-0.5 w-full">
                              <span
                                className={`text-[10px] font-semibold leading-tight truncate ${
                                  isSelected
                                    ? 'text-[var(--accent-ink)]'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {cell.label}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {isPartyBCell && (
                                  <span
                                    title={`Party B: ${partyB.label.trim() || 'Party B'}`}
                                    aria-label="Party B"
                                    className={`inline-flex items-center justify-center w-3 h-3 rounded text-[7px] font-mono font-bold leading-none ${
                                      isSelected
                                        ? 'bg-[var(--accent-ink)]/20 text-[var(--accent-ink)] border border-[var(--accent-ink)]/40'
                                        : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]'
                                    }`}
                                  >
                                    B
                                  </span>
                                )}
                                {hasShubha && (
                                  <span
                                    title="Shubha (Benefic) Vedha"
                                    aria-label="Shubha"
                                    className={`inline-flex items-center justify-center w-3 h-3 rounded text-[7px] font-mono font-bold leading-none ${
                                      isSelected
                                        ? 'bg-[var(--accent-ink)]/20 text-[var(--accent-ink)] border border-[var(--accent-ink)]/40'
                                        : 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]'
                                    }`}
                                  >
                                    S
                                  </span>
                                )}
                                {hasPapa && (
                                  <span
                                    title="Papa (Malefic) Vedha"
                                    aria-label="Papa"
                                    className={`inline-flex items-center justify-center w-3 h-3 rounded text-[7px] font-mono font-bold leading-none ${
                                      isSelected
                                        ? 'bg-[var(--accent-ink)]/20 text-[var(--accent-ink)] border border-[var(--accent-ink)]/40'
                                        : 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border border-[var(--tone-danger-border)]'
                                    }`}
                                  >
                                    P
                                  </span>
                                )}
                              </div>
                            </div>

                            {cell.transitingPlanets.length > 0 ? (
                              <div className="flex flex-wrap gap-x-1 text-[9px] font-mono font-bold leading-tight">
                                {cell.transitingPlanets.map((p) => {
                                  const isBen = planetNatureMap.get(p) === 'benefic';
                                  const isStn = stationaryPlanetSet.has(p);
                                  const dRoles = activeDashaRoles[p] ?? [];
                                  const isDashaLord = dRoles.length > 0;
                                  const tip = [
                                    p,
                                    isDashaLord ? `[${dRoles.join('/')}]` : '',
                                    isStn ? '— Stationary (Stambhana)' : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' ');
                                  return (
                                    <span
                                      key={p}
                                      title={tip}
                                      className={`${
                                        isSelected
                                          ? 'text-[var(--accent-ink)]'
                                          : isBen
                                            ? 'text-[var(--tone-positive)]'
                                            : 'text-[var(--tone-danger)]'
                                      } ${isDashaLord ? 'underline decoration-[var(--accent-primary)] decoration-2 underline-offset-1' : ''}`}
                                    >
                                      {PLANET_ABBR[p]}
                                      {isStn && <sup className="text-[6px] font-bold ml-0.5">*</sup>}
                                      {isDashaLord && (
                                        <sup className="text-[6px] font-bold text-[var(--accent-primary)] ml-0.5">
                                          {dRoles[0][0]}
                                        </sup>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : cell.isNatalHighlight ? (
                              <div
                                className={`text-[8px] font-mono uppercase truncate ${
                                  isSelected
                                    ? 'text-[var(--accent-ink)]'
                                    : 'text-[var(--accent-primary)]'
                                }`}
                              >
                                ★ {cell.natalTags[0].split(' ')[0]}
                              </div>
                            ) : (
                              <div
                                className={`text-[8px] truncate ${
                                  isSelected
                                    ? 'text-[var(--accent-ink)]'
                                    : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {cell.kind === 'tithi' || cell.kind === 'center'
                                  ? cell.subLabel
                                  : ''}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* SVG Ray-Path Overlay */}
                    {rayPaths.length > 0 && (
                      <svg
                        viewBox="0 0 900 900"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        aria-hidden="true"
                      >
                        <defs>
                          <marker
                            id="sbc-arrow-shubha"
                            viewBox="0 0 8 8"
                            refX="6"
                            refY="4"
                            markerWidth="6"
                            markerHeight="6"
                            orient="auto"
                          >
                            <path d="M0,1 L7,4 L0,7 z" fill="var(--tone-positive)" />
                          </marker>
                          <marker
                            id="sbc-arrow-papa"
                            viewBox="0 0 8 8"
                            refX="6"
                            refY="4"
                            markerWidth="6"
                            markerHeight="6"
                            orient="auto"
                          >
                            <path d="M0,1 L7,4 L0,7 z" fill="var(--tone-danger)" />
                          </marker>
                        </defs>
                        {rayPaths.map((ray, rIdx) => (
                          <g key={`${sbcMode}-${ray.key}`}>
                            <circle
                              cx={ray.x1}
                              cy={ray.y1}
                              r="11"
                              fill="none"
                              stroke={ray.isBenefic ? 'var(--tone-positive)' : 'var(--tone-danger)'}
                              strokeWidth="1.4"
                              className="stambhana-ripple"
                              style={{ animationDelay: `${(rIdx % 5) * 180}ms` }}
                            />
                            <circle
                              cx={ray.x1}
                              cy={ray.y1}
                              r="7"
                              fill={ray.isBenefic ? 'var(--tone-positive)' : 'var(--tone-danger)'}
                              fillOpacity="0.88"
                            />
                            <line
                              x1={ray.x1}
                              y1={ray.y1}
                              x2={ray.x2}
                              y2={ray.y2}
                              stroke={ray.isBenefic ? 'var(--tone-positive)' : 'var(--tone-danger)'}
                              strokeWidth="2.5"
                              strokeOpacity="0.8"
                              strokeDasharray={
                                ray.ray === 'Front (Straight)'
                                  ? '1'
                                  : ray.ray === 'Left (Direct)'
                                    ? '10 6'
                                    : '3 6'
                              }
                              pathLength={ray.ray === 'Front (Straight)' ? 1 : undefined}
                              className={ray.ray === 'Front (Straight)' ? 'vedha-ray-draw' : 'planet-enter'}
                              style={{ animationDelay: `${Math.min(rIdx * 45, 320)}ms` }}
                              markerEnd={
                                ray.isBenefic ? 'url(#sbc-arrow-shubha)' : 'url(#sbc-arrow-papa)'
                              }
                            />
                          </g>
                        ))}
                      </svg>
                    )}
                  </div>

                  {/* East Compass Label */}
                  <div
                    className="flex items-center justify-center font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)] select-none"
                    style={{ writingMode: 'vertical-rl' }}
                  >
                    E · East
                  </div>
                </div>

                {/* South Compass Footer */}
                <div className="text-center font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                  S · South
                </div>
              </div>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">{activeSbcBundle.sarvatobhadra.citation}</div>
          </section>

          {/* Right Column (Pro only): Native 5-Target Vedha Table + Selected Cell Inspector */}
          {isPro && (
          <div className="xl:col-span-5 space-y-6">
            {/* Selected Cell Inspector */}
            {selectedCell && (
              <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-primary)]/40 p-4 space-y-2.5 text-xs">
                <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      Selected Cell (Row {selectedCell.row + 1}, Col {selectedCell.col + 1}) · {selectedCell.kind}
                    </div>
                    <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {selectedCell.subLabel ?? selectedCell.label}
                    </h4>
                  </div>
                  {selectedCell.transitingPlanets.length > 0 && (
                    <span className="font-mono text-xs font-semibold flex flex-wrap gap-1 justify-end">
                      <span className="text-[var(--text-muted)] font-normal">
                        {sbcMode === 'natal' ? 'Natal:' : 'Transit:'}
                      </span>
                      {selectedCell.transitingPlanets.map((p, idx) => {
                        const dRoles = activeDashaRoles[p] ?? [];
                        return (
                          <span
                            key={p}
                            className={`inline-flex items-center gap-0.5 ${
                              planetNatureMap.get(p) === 'benefic'
                                ? 'text-[var(--tone-positive)]'
                                : 'text-[var(--tone-danger)]'
                            }`}
                          >
                            {p}
                            {dRoles.length > 0 && (
                              <span className="px-1 py-0 rounded text-[8px] font-mono bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                                {dRoles.join('/')}
                              </span>
                            )}
                            {idx < selectedCell.transitingPlanets.length - 1 ? ',' : ''}
                          </span>
                        );
                      })}
                    </span>
                  )}
                </div>

                {selectedCell.natalTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCell.natalTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md px-2 py-0.5 text-[11px] font-medium bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                      >
                        ★ {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Incoming {sbcMode === 'natal' ? 'Natal' : 'Transit'} Vedha ({filteredSelectedVedha.length}
                      {vedhaFilter !== 'all' ? ` of ${selectedCell.vedhaFrom.length}` : ''})
                    </span>
                    {filteredSelectedVedha.length > 0 && (() => {
                      const tier = computeCellPriority(filteredSelectedVedha.map((v) => v.planet));
                      return (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-mono border ${
                            tier === 'Highest'
                              ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)] font-bold'
                              : tier === 'High'
                                ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {tier} Priority
                        </span>
                      );
                    })()}
                  </div>
                  {filteredSelectedVedha.length === 0 ? (
                    <p className="text-[var(--text-muted)]">
                      {selectedCell.vedhaFrom.length === 0
                        ? `No ${sbcMode === 'natal' ? 'natal' : 'transiting'} planet casts Vedha onto this cell ${sbcMode === 'natal' ? `at birth (${activeSbcBundle.transitDate})` : `on ${activeSbcBundle.transitDate}`}.`
                        : `No incoming Vedha rays match the "${vedhaFilter}" filter.`}
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {filteredSelectedVedha.map((v, i) => {
                        const dRoles = activeDashaRoles[v.planet] ?? [];
                        return (
                          <li key={`${v.planet}-${i}`} className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[var(--text-primary)] inline-flex flex-wrap items-center gap-1">
                              {v.planet}
                              {dRoles.length > 0 && (
                                <span className="rounded px-1 py-0 text-[9px] font-mono font-bold bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                                  {dRoles.join('/')}
                                </span>
                              )}
                              <span className="text-[var(--text-muted)] font-normal">via {v.ray}</span>
                              {v.isStationary && (
                                <span className="rounded px-1 py-0.5 text-[9px] font-mono font-bold bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]">
                                  Stambhana
                                </span>
                              )}
                            </span>
                          <span
                            className={`text-[11px] font-medium shrink-0 ${
                              v.nature.startsWith('Shubha') ? 'text-[var(--tone-positive)]' : 'text-[var(--tone-danger)]'
                            }`}
                          >
                            {v.nature}
                          </span>
                        </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            )}

            {/* 5-Target Native Vedha Summary */}
            <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {sbcMode === 'natal' ? 'Natal' : 'Live Transit'} Vedha on Native&apos;s 5 Pillars
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Nakshatra, Rashi, Tithi group, Weekday, and Name Sound ({activeSbcBundle.nameSound}) {sbcMode === 'natal' ? `at birth (${activeSbcBundle.transitDate})` : `on ${activeSbcBundle.transitDate}`}.
                </p>
              </div>
              <div className="divide-y divide-[var(--border-faint)] text-xs">
                {activeSbcBundle.sarvatobhadra.targetVedhaSummary.map((row) => {
                  const isActivePillar = selectedCell
                    ? cellMatchesPillar(selectedCell, row.target)
                    : false;
                  const net = row.netBalance ?? row.beneficVedha.length - row.maleficVedha.length;
                  const netStr = net > 0 ? `+${net}` : String(net);
                  const hasBhanga = row.vedhaBhanga ?? (row.beneficVedha.length > 0 && row.maleficVedha.length > 0);
                  const pillarPlanets = Array.from(
                    new Set([
                      ...(row.directOccupants ?? []),
                      ...[...row.beneficVedha, ...row.maleficVedha].map((s) => s.split(' ')[0] as PlanetId),
                    ]),
                  );
                  const pillarPriority =
                    pillarPlanets.length > 0 ? computeCellPriority(pillarPlanets) : null;
                  return (
                    <button
                      key={row.target}
                      type="button"
                      onClick={() => handleSelectPillar(row.target)}
                      aria-pressed={isActivePillar}
                      className={`w-full text-left p-3.5 space-y-1.5 transition-colors cursor-pointer ${
                        isActivePillar
                          ? 'bg-[var(--accent-wash)]'
                          : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--text-primary)]">{row.target}:</span>
                          <span className="font-mono text-[var(--accent-primary)]">{row.label}</span>
                          {pillarPriority && (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-mono border ${
                                pillarPriority === 'Highest'
                                  ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)] font-bold'
                                  : pillarPriority === 'High'
                                    ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                              }`}
                            >
                              {pillarPriority}
                            </span>
                          )}
                          {(row.beneficVedha.length > 0 || row.maleficVedha.length > 0) && (
                            <span className="rounded px-1.5 py-0.5 text-[9px] font-mono bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                              Net {netStr}
                            </span>
                          )}
                          {row.hasStambhana && (
                            <span className="rounded px-1.5 py-0.5 text-[9px] font-mono font-bold bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]">
                              Stambhana
                            </span>
                          )}
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-medium border shrink-0 ${
                            row.status === 'Protected (Shubha)'
                              ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                              : row.status === 'Afflicted (Papa)'
                                ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                                : row.status === 'Mixed Vedha'
                                  ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {hasBhanga ? 'Mixed · Bhanga' : row.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                        <span>
                          <span className="text-[var(--tone-positive)]">Shubha:</span>{' '}
                          {row.beneficVedha.length > 0
                            ? row.beneficVedha.map(formatVedhaWithDasha).join(', ')
                            : 'None'}{' '}
                          ·{' '}
                          <span className="text-[var(--tone-danger)]">Papa:</span>{' '}
                          {row.maleficVedha.length > 0
                            ? row.maleficVedha.map(formatVedhaWithDasha).join(', ')
                            : 'None'}
                        </span>
                        <span className="text-[10px] text-[var(--accent-primary)] shrink-0">
                          {isActivePillar ? 'Selected' : 'Focus →'}
                        </span>
                      </div>
                      {hasBhanga && row.vedhaBhangaNote && (
                        <div className="text-[10px] text-[var(--tone-warning)] leading-snug">
                          {row.vedhaBhangaNote}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3-Step Convergence Filter & Cross-Check */}
            {sbcConvergence && (
              <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                  <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    3-Step Convergence Filter
                  </h4>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold border ${
                      sbcConvergence.direction === 'Malefic Pressure (3+ of 5)'
                        ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                        : sbcConvergence.direction === 'Benefic Surge (3+ of 5)'
                          ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {sbcConvergence.direction}
                  </span>
                </div>

                {/* Step 1: 3-of-5 Rule */}
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    1 · The &ldquo;3-of-5&rdquo; Rule
                  </div>
                  <p className="text-[11px] text-[var(--text-primary)] leading-snug">
                    {sbcConvergence.summary}
                  </p>
                </div>

                {/* Step 2: Slow Movers vs Fast Movers */}
                {sbcMode === 'transit' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[var(--border-faint)]">
                    <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-2">
                      <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                        2a · Climate (Slow)
                      </div>
                      <div className="text-[11px] font-medium text-[var(--text-primary)] mt-0.5">
                        {climateVsTrigger.climate.length > 0
                          ? climateVsTrigger.climate.join(', ')
                          : 'None on 5 pillars'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-2">
                      <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                        2b · Trigger (Fast)
                      </div>
                      <div className="text-[11px] font-medium text-[var(--text-primary)] mt-0.5">
                        {climateVsTrigger.trigger.length > 0
                          ? climateVsTrigger.trigger.join(', ')
                          : 'None on 5 pillars'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 3: Dasha & BAV Bindu Cross-Check */}
                {transitCrossCheck && (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--border-faint)]">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      3 · Vimshottari Dasha &amp; BAV Bindu Check
                    </div>
                    {transitCrossCheck.dasha && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-[var(--text-primary)]">
                          Active Dasha:{' '}
                          <strong className="text-[var(--accent-primary)]">
                            {transitCrossCheck.dasha.maha}–{transitCrossCheck.dasha.antar}
                            {transitCrossCheck.dasha.pratyantar ? `–${transitCrossCheck.dasha.pratyantar}` : ''}
                          </strong>{' '}
                          <span className="text-[var(--text-muted)] font-mono text-[10px]">
                            ({transitCrossCheck.dasha.span})
                          </span>
                        </div>
                        {transitCrossCheck.dashaLordStarVedha.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[10px] font-mono text-[var(--text-muted)]">
                              Dasha-Lord Natal Star Vedha (K.N. Rao rule):
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {transitCrossCheck.dashaLordStarVedha.map((dl) => {
                                const scoreLabel =
                                  dl.weightedScore > 0 ? `+${dl.weightedScore}` : String(dl.weightedScore);
                                const tone =
                                  dl.status === 'Protected (Shubha)'
                                    ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                                    : dl.status === 'Afflicted (Papa)'
                                      ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                                      : dl.status === 'Mixed Vedha'
                                        ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]';
                                const detailParts = [
                                  dl.directOccupants.length > 0 ? `Occ: ${dl.directOccupants.join('/')}` : '',
                                  dl.beneficVedha.length > 0 ? `+${dl.beneficVedha.join(', ')}` : '',
                                  dl.maleficVedha.length > 0 ? `-${dl.maleficVedha.join(', ')}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ');
                                return (
                                  <span
                                    key={`${dl.role}-${dl.planet}`}
                                    title={`${dl.effectSummary}${detailParts ? ` (${detailParts})` : ''}`}
                                    className={`rounded-md px-2 py-0.5 text-[10px] font-mono tabular-nums border ${tone}`}
                                  >
                                    {dl.role} {dl.planet} ({dl.nakshatra28Name}): {dl.status.split(' ')[0]} · {scoreLabel}
                                    {dl.directOccupants.length > 0 ? ` · ON:${dl.directOccupants.join('/')}` : ''}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {transitCrossCheck.mdAdConsensus && (
                          <div
                            className={`rounded-lg border px-2.5 py-1.5 text-[10px] leading-snug ${
                              transitCrossCheck.mdAdConsensus.tone === 'positive'
                                ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                                : transitCrossCheck.mdAdConsensus.tone === 'danger'
                                  ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                                  : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                            }`}
                          >
                            <strong className="mr-1">{transitCrossCheck.mdAdConsensus.label}:</strong>
                            {transitCrossCheck.mdAdConsensus.note}
                          </div>
                        )}
                      </div>
                    )}
                    {transitCrossCheck.bavChecks.length === 0 ? (
                      <div className="text-[11px] text-[var(--tone-positive)]">
                        No malefic Vedha on Janma Nakshatra / Janma Rashi ({transitCrossCheck.janmaRashiName}) requiring BAV buffering.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {transitCrossCheck.bavChecks.map((chk) => (
                          <span
                            key={chk.planet}
                            className={`rounded-md px-2 py-0.5 text-[10px] font-mono border ${
                              chk.bindus !== null && chk.bindus >= 5
                                ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                                : chk.bindus !== null && chk.bindus <= 3
                                  ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {chk.planet} in {transitCrossCheck.janmaRashiName}:{' '}
                            {chk.bindus !== null ? `${chk.bindus}/8` : '—'} · {chk.verdict}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {stationaryPlanetSet.size > 0 && (
                  <div className="pt-2 border-t border-[var(--border-faint)] text-[11px] text-[var(--tone-warning)]">
                    <strong>*Stambhana active:</strong> {Array.from(stationaryPlanetSet).join(', ')} stationary — Vedha intensity spikes on pierced pillars.
                  </div>
                )}
              </section>
            )}
          </div>
          )}
          </div>

          {isPro && (
            <SbcComparativePanel
              partyALabel={activeChart.displayName}
              sbc={activeSbcBundle.sarvatobhadra}
              partyB={partyB}
              onChangePartyB={setPartyB}
              onSelectCellCoord={(coord) => {
                setSelectedCellCoord(coord);
                sbcGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }}
            />
          )}

          {activeSbcBundle.sarvatobhadra.deepAnalysis && (
            <SbcDeepAnalysisPanel
              analysis={activeSbcBundle.sarvatobhadra.deepAnalysis}
              sbcMode={sbcMode}
              transitDate={activeSbcBundle.transitDate}
              selectedNakshatraName={selectedNakshatraName}
              onSelectNakshatra={handleSelectNakshatra}
              calcResult={calcResult}
              activeDasha={activeDashaForDate}
            />
          )}

          {isPro && sbcMode === 'transit' && (
            <SbcSlowMoverTimelineCard
              timeline={sbcTimeline}
              loading={sbcTimelineLoading}
              error={sbcTimelineError}
              activeDashaRoles={activeDashaRoles}
              onJumpToDate={(dateIso) => {
                setTransitDate(dateIso);
                sbcGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }}
            />
          )}
        </div>
      )}

      {/* SUDARSHANA CHAKRA */}
      {data && subView === 'sudarshana' && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Sudarshana Chakra (Lagna + Chandra + Surya Triple Wheel)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Sudarshana Dasha running age {data.sudarshana.currentAge} activates House {data.sudarshana.currentAgeHouse} simultaneously across all three rings.
              </p>
            </div>
            <span className="text-xs text-[var(--text-muted)]">{data.sudarshana.citation}</span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
            {/* Concentric 3-Ring SVG */}
            <div className="xl:col-span-5 flex justify-center">
              <svg
                viewBox="0 0 360 360"
                className="w-full max-w-[360px] h-auto"
                role="img"
                aria-label="Sudarshana Chakra triple concentric ring wheel"
              >
                <circle cx="180" cy="180" r="168" fill="var(--bg-canvas)" stroke="var(--accent-primary)" strokeWidth="1.5" />
                <circle cx="180" cy="180" r="122" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1" />
                <circle cx="180" cy="180" r="76" fill="var(--bg-elevated)" stroke="var(--border-subtle)" strokeWidth="1" />
                <circle cx="180" cy="180" r="32" fill="var(--accent-primary)" />
                <text x="180" y="176" textAnchor="middle" fill="var(--bg-surface)" fontSize="10" fontWeight="600">
                  H{data.sudarshana.currentAgeHouse}
                </text>
                <text x="180" y="190" textAnchor="middle" fill="var(--accent-ink)" fontSize="8">
                  Age {data.sudarshana.currentAge}
                </text>

                {data.sudarshana.houses.map((row, idx) => {
                  const startDeg = -90 + idx * 30;
                  const midRad = ((startDeg + 15) * Math.PI) / 180;
                  const lineRad = (startDeg * Math.PI) / 180;
                  const isActive = row.house === data.sudarshana.currentAgeHouse;

                  const x1 = 180 + Math.cos(lineRad) * 32;
                  const y1 = 180 + Math.sin(lineRad) * 32;
                  const x2 = 180 + Math.cos(lineRad) * 168;
                  const y2 = 180 + Math.sin(lineRad) * 168;

                  const lx = 180 + Math.cos(midRad) * 54;
                  const ly = 180 + Math.sin(midRad) * 54;
                  const cx = 180 + Math.cos(midRad) * 99;
                  const cy = 180 + Math.sin(midRad) * 99;
                  const sx = 180 + Math.cos(midRad) * 145;
                  const sy = 180 + Math.sin(midRad) * 145;

                  return (
                    <g key={row.house}>
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--border-subtle)" strokeWidth="0.9" />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={isActive ? 'var(--accent-primary)' : 'var(--text-primary)'}
                        fontSize="8.5"
                        fontWeight={isActive ? '700' : '600'}
                      >
                        {row.lagnaSign.slice(0, 3)}
                      </text>
                      <text
                        x={cx}
                        y={cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={isActive ? 'var(--accent-primary)' : 'var(--accent-secondary)'}
                        fontSize="8.5"
                        fontWeight="600"
                      >
                        {row.chandraSign.slice(0, 3)}
                        {row.chandraPlanets.length ? `·${row.chandraPlanets.length}` : ''}
                      </text>
                      <text
                        x={sx}
                        y={sy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={isActive ? 'var(--accent-primary)' : 'var(--text-muted)'}
                        fontSize="8.5"
                        fontWeight="600"
                      >
                        H{row.house} {row.suryaSign.slice(0, 3)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="xl:col-span-7 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 px-3">House</th>
                    <th className="py-2 px-3">Lagna Ring</th>
                    <th className="py-2 px-3">Chandra Ring</th>
                    <th className="py-2 px-3">Surya Ring</th>
                    <th className="py-2 px-3">Sudarshana Ages</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {data.sudarshana.houses.map((r) => (
                    <tr
                      key={r.house}
                      className={
                        r.house === data.sudarshana.currentAgeHouse
                          ? 'bg-[var(--tone-danger-bg)] font-medium'
                          : 'hover:bg-[var(--bg-elevated)]'
                      }
                    >
                      <td className="py-1.5 px-3 font-mono font-semibold text-[var(--accent-primary)]">
                        H{r.house}
                      </td>
                      <td className="py-1.5 px-3">
                        {r.lagnaSign}{' '}
                        {r.lagnaPlanets.length > 0 && (
                          <span className="font-mono text-[var(--tone-danger)]">
                            ({r.lagnaPlanets.map((p) => PLANET_ABBR[p]).join(',')})
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-3">
                        {r.chandraSign}{' '}
                        {r.chandraPlanets.length > 0 && (
                          <span className="font-mono text-[var(--accent-primary)]">
                            ({r.chandraPlanets.map((p) => PLANET_ABBR[p]).join(',')})
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-3">
                        {r.suryaSign}{' '}
                        {r.suryaPlanets.length > 0 && (
                          <span className="font-mono text-[var(--text-muted)]">
                            ({r.suryaPlanets.map((p) => PLANET_ABBR[p]).join(',')})
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-3 font-mono text-[11px] text-[var(--text-muted)]">
                        {r.activeAges.slice(0, 6).join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* KOTA CHAKRA */}
      {data && subView === 'kota' && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Kota Chakra (Fortress Transit Defense)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Kota Swami: <strong className="text-[var(--text-primary)]">{data.kota.kotaSwami}</strong> · Kota Pala:{' '}
                <strong className="text-[var(--text-primary)]">{data.kota.kotaPala}</strong> · Verdict:{' '}
                <strong className="text-[var(--accent-primary)]">{data.kota.verdict}</strong>
              </p>
            </div>
            <span className="text-xs text-[var(--text-muted)]">{data.kota.citation}</span>
          </div>
          <p className="text-xs text-[var(--text-primary)] rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            {data.kota.summary}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.kota.zones.map((z) => (
              <div key={z.zone} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2 text-xs">
                <div className="font-display text-lg font-semibold text-[var(--text-primary)]">{z.zone}</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  <strong>Nakshatras:</strong> {z.nakshatras.join(', ')}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {z.transitingPlanets.length === 0 ? (
                    <span className="text-[var(--text-muted)] italic">No transiting planets</span>
                  ) : (
                    z.transitingPlanets.map((tp) => (
                      <span
                        key={`${tp.planet}-${tp.nakshatra}`}
                        className={`rounded-md px-2 py-0.5 border font-mono text-[11px] ${
                          tp.nature === 'Benefic'
                            ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                            : 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                        }`}
                      >
                        {tp.planet} ({tp.nakshatra})
                      </span>
                    ))
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">{z.riskNote}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SANGHATTA CHAKRA */}
      {data && subView === 'sanghatta' && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Sanghatta Chakra (Sensitive Nakshatra Offsets from {data.sanghatta.janmaNakshatra})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">{data.sanghatta.summary}</p>
            </div>
            <span className="text-xs text-[var(--text-muted)]">{data.sanghatta.citation}</span>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2.5 text-xs">
            {data.sanghatta.sensitivePoints.map((sp) => (
              <div
                key={sp.offset}
                className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{sp.name}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-medium border ${
                      sp.status === 'Afflicted by Malefic'
                        ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                        : sp.status === 'Supported by Benefic'
                          ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {sp.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-[var(--accent-primary)]">{sp.nakshatraName}</span>
                  <span className="text-[var(--text-muted)]">
                    Transits: {sp.transitingPlanets.length > 0 ? sp.transitingPlanets.join(', ') : 'None'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-4">Sensitive Point</th>
                  <th className="py-2.5 px-3">Nakshatra</th>
                  <th className="py-2.5 px-3">Live Transits ({data.transitDate})</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {data.sanghatta.sensitivePoints.map((sp) => (
                  <tr key={sp.offset} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2 px-4 font-semibold text-[var(--text-primary)]">{sp.name}</td>
                    <td className="py-2 px-3 font-mono text-[var(--accent-primary)]">{sp.nakshatraName}</td>
                    <td className="py-2 px-3 text-[var(--text-primary)]">
                      {sp.transitingPlanets.length > 0 ? sp.transitingPlanets.join(', ') : '—'}
                    </td>
                    <td className="py-2 px-4 font-medium">
                      <span
                        className={
                          sp.status === 'Afflicted by Malefic'
                            ? 'text-[var(--tone-danger)]'
                            : sp.status === 'Supported by Benefic'
                              ? 'text-[var(--tone-positive)]'
                              : 'text-[var(--text-muted)]'
                        }
                      >
                        {sp.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* KURMA CHAKRA */}
      {data && subView === 'kurma' && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Kurma Chakra (Directional Nakshatra Grid)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Maps the 27 Nakshatras into 9 directional regions starting from Krittika for travel, relocation, and regional activity.
              </p>
            </div>
            <span className="text-xs text-[var(--text-muted)]">{data.kurma.citation}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {data.kurma.regions.map((r) => (
              <div key={r.direction} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)]">{r.direction}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{r.bodyPart} · {r.nakshatras.join(', ')}</div>
                <div className="text-[11px]">
                  <span className="font-semibold text-[var(--accent-primary)]">Natal:</span>{' '}
                  {r.natalPlanets.length > 0 ? r.natalPlanets.join(', ') : 'None'}
                </div>
                <div className="text-[11px]">
                  <span className="font-semibold text-[var(--tone-danger)]">Transit:</span>{' '}
                  {r.transitPlanets.length > 0 ? r.transitPlanets.join(', ') : 'None'}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* KALANALA CHAKRA */}
      {data && subView === 'kalanala' && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Kalanala Chakra (7-Spoke Solar Wheel · Sun in {data.kalanala.sunNakshatra})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Evaluates 7-spoke solar nakshatra vedha pairs against the native&apos;s Janma Nakshatra.
              </p>
            </div>
            <span className="text-xs text-[var(--text-muted)]">{data.kalanala.citation}</span>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2.5 text-xs">
            {data.kalanala.spokes.map((sp) => (
              <div
                key={sp.spoke}
                className={`rounded-xl border p-3.5 space-y-1.5 ${
                  sp.vedhaActive
                    ? 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[var(--accent-primary)]">Spoke #{sp.spoke}</span>
                  <span className="font-mono text-[11px] text-[var(--tone-danger)]">
                    {sp.transitingPlanets.length > 0 ? sp.transitingPlanets.join(', ') : 'Quiet'}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-primary)]">{sp.nakshatras.join(' · ')}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{sp.note}</div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-4">Spoke</th>
                  <th className="py-2.5 px-3">4 Linked Nakshatras</th>
                  <th className="py-2.5 px-3">Active Transits</th>
                  <th className="py-2.5 px-4">Assessment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {data.kalanala.spokes.map((sp) => (
                  <tr key={sp.spoke} className={sp.vedhaActive ? 'bg-[var(--tone-danger-bg)]' : 'hover:bg-[var(--bg-elevated)]'}>
                    <td className="py-2 px-4 font-mono font-semibold text-[var(--accent-primary)]">#{sp.spoke}</td>
                    <td className="py-2 px-3 text-[var(--text-primary)]">{sp.nakshatras.join(' · ')}</td>
                    <td className="py-2 px-3 font-mono text-[var(--tone-danger)]">
                      {sp.transitingPlanets.length > 0 ? sp.transitingPlanets.join(', ') : '—'}
                    </td>
                    <td className="py-2 px-4 text-[var(--text-muted)]">{sp.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Collapsible Scoped Interpretation & Remedies (ONLY for active Chakra tab) */}
      {activeChakraReading && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
          <button
            type="button"
            aria-expanded={guidanceOpen}
            onClick={() => setGuidanceOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <div>
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {guidanceHeaderMeta[subView].title}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {guidanceHeaderMeta[subView].desc}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] shrink-0">
              {guidanceOpen ? (
                <>
                  Collapse <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  Expand <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              )}
            </span>
          </button>
          {guidanceOpen && (
            <div className="p-4 border-t border-[var(--border-subtle)]">
              <SystemGuidanceView
                reading={activeChakraReading}
                hideSections={
                  subView === 'sbc' && activeSbcBundle?.sarvatobhadra.deepAnalysis
                    ? { overview: true, domains: true }
                    : undefined
                }
              />
            </div>
          )}
        </section>
      )}
      </div>
    </div>
  );
};
