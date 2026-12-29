import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  DashaPeriodPredictionResult,
} from '../shared/types';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  type BhriguNadiSubTab,
} from '../utils/urlRouting';
import { buildNadiBhriguReading } from '../engine/phase4Narratives';
import { localTodayIso } from '../utils/dateTime';
import { SystemGuidanceView } from './SystemGuidanceView';
import { handleRovingTabKeyDown } from '../utils/tabA11y';
import { interceptNavClick } from '../utils/anchorNav';

interface BhriguNadiHubProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  calcResult: CalculationResult;
  asOfDateIso?: string;
  subTab?: BhriguNadiSubTab;
  onSubTabChange?: (next: BhriguNadiSubTab) => void;
}

const BHRIGU_TABS: Array<{ id: BhriguNadiSubTab; label: string }> = [
  { id: 'overview', label: 'Overview & Guidance' },
  { id: 'transits', label: 'Live Transits & Rounds' },
  { id: 'trines', label: 'Trines & Structure' },
  { id: 'progression', label: 'Jupiter Progression' },
  { id: 'bsp_nadi', label: 'BSP & Deva Keralam' },
];

function lineageBadgeStyle(lineage: string): string {
  if (lineage.includes('Bhrigu Nandi Nadi')) {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (lineage.includes('Saral Paddhati')) {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
}

function tonePillClasses(tone: string): string {
  if (tone === 'Supportive' || tone === 'Favorable') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (tone === 'Caution' || tone === 'Challenging') {
    return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
  if (tone === 'Mixed') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
}

function findActiveVimshottari(calcResult: CalculationResult, dateIso: string) {
  const vim = calcResult.vimshottari;
  const fallbackMd = vim.mahadashas[0];
  const activeMd =
    vim.mahadashas.find((m) => m.startDateIso <= dateIso && dateIso <= m.endDateIso) ?? fallbackMd;
  const antardashas = activeMd?.children ?? [];
  const activeAd =
    antardashas.find((a) => a.startDateIso <= dateIso && dateIso <= a.endDateIso) ??
    antardashas[0];
  return {
    mdLord: activeMd?.lord ?? 'Jupiter',
    adLord: activeAd?.lord ?? activeMd?.lord ?? 'Saturn',
    startDateIso: activeAd?.startDateIso ?? activeMd?.startDateIso ?? dateIso,
    endDateIso: activeAd?.endDateIso ?? activeMd?.endDateIso ?? dateIso,
  };
}

export const BhriguNadiHub: React.FC<BhriguNadiHubProps> = ({
  activeChart,
  config,
  calcResult,
  asOfDateIso,
  subTab: controlledSubTab,
  onSubTabChange,
}) => {
  const nadi = calcResult.phase4.nadi;
  const birthYear = Number(activeChart.birthDate.slice(0, 4)) || 1990;
  const defaultAge = Math.max(1, Math.min(96, new Date().getFullYear() - birthYear + 1));

  const [localSubTab, setLocalSubTab] = useState<BhriguNadiSubTab>('overview');
  const subTab = controlledSubTab ?? localSubTab;
  const setSubTab = (next: BhriguNadiSubTab) => {
    if (onSubTabChange) onSubTabChange(next);
    else setLocalSubTab(next);
  };

  const [selectedAge, setSelectedAge] = useState<number>(defaultAge);
  const [transitDate, setTransitDate] = useState<string>(() => asOfDateIso ?? localTodayIso());
  const [prediction, setPrediction] = useState<DashaPeriodPredictionResult | null>(null);
  const [loadingPred, setLoadingPred] = useState(false);
  const [predError, setPredError] = useState<string | null>(null);

  useEffect(() => {
    if (asOfDateIso) setTransitDate(asOfDateIso);
  }, [asOfDateIso]);

  const activeProgIdx = (Math.max(1, selectedAge) - 1) % 12;
  const activeProgRow = nadi.jupiterProgression[activeProgIdx];

  const reading = useMemo(
    () =>
      buildNadiBhriguReading({
        nadi,
        planets: calcResult.planets,
        ascendant: calcResult.ascendant,
        jaimini: calcResult.phase3.jaimini,
        birthYear,
        selectedAge,
        nativeName: activeChart.displayName,
      }),
    [
      nadi,
      calcResult.planets,
      calcResult.ascendant,
      calcResult.phase3.jaimini,
      birthYear,
      selectedAge,
      activeChart.displayName,
    ],
  );

  // Lazy-load live BNN transit triggers only when the Live Transits tab is open
  useEffect(() => {
    if (subTab !== 'transits') return;
    let cancelled = false;
    const controller = new AbortController();
    const activePeriod = findActiveVimshottari(calcResult, transitDate);

    async function loadLiveBnn() {
      setLoadingPred(true);
      setPredError(null);
      try {
        const res = await fetch('/api/ephemeris/dasha-prediction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            birth: {
              birthDate: activeChart.birthDate,
              birthTime: activeChart.birthTime,
              latitude: activeChart.latitude,
              longitude: activeChart.longitude,
              placeName: activeChart.placeName,
              manualIanaZone: activeChart.manualIanaZone,
              uncertaintyMinutes: activeChart.uncertaintyMinutes,
            },
            config,
            dashaSystemId: 'vimshottari',
            level: 'antar',
            mdLord: activePeriod.mdLord,
            adLord: activePeriod.adLord,
            startDateIso: activePeriod.startDateIso,
            endDateIso: activePeriod.endDateIso,
            transitDate,
            transitTime: '12:00',
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Failed to compute live Bhrigu Nadi transits.');
        if (!cancelled) setPrediction(data as DashaPeriodPredictionResult);
      } catch (err) {
        if (!cancelled && !(err instanceof DOMException && err.name === 'AbortError')) {
          setPredError(err instanceof Error ? err.message : 'Unable to compute BNN transits.');
        }
      } finally {
        if (!cancelled) setLoadingPred(false);
      }
    }

    void loadLiveBnn();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [subTab, activeChart, config, calcResult, transitDate]);

  return (
    <div className="space-y-5">
      {/* Compact Hero + Bhrigu Bindu Spotlight */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-primary)]">
              Bhrigu Nandi Nadi · Bhrigu Bindu · BSP · Deva Keralam
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
              Bhrigu Nadi
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Lineage-attributed karaka combinations, live slow-planet rounds, 12-year Jeeva progression, BSP triggers &amp; D-150 Nadiamshas.
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-end gap-2.5 text-xs">
            <label className="block">
              <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] block mb-1">
                Running Age
              </span>
              <input
                type="number"
                aria-label="BNN Running Age"
                min={1}
                max={96}
                value={selectedAge}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 1 && n <= 96) setSelectedAge(Math.round(n));
                }}
                className="w-20 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono tabular-nums text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] block mb-1">
                Transit Date
              </span>
              <input
                type="date"
                aria-label="BNN Transit Date"
                value={transitDate}
                onChange={(e) => setTransitDate(e.target.value)}
                className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <button
              type="button"
              onClick={() => setTransitDate(localTodayIso())}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] cursor-pointer"
            >
              Today
            </button>
          </div>
        </div>

        {/* Bhrigu Bindu Strip */}
        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)]/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Bhrigu Bindu (Rahu → Moon Destiny Midpoint)
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-xl font-semibold text-[var(--tone-danger)]">
                {nadi.bhriguBindu.signName} {nadi.bhriguBindu.degreeFormatted}
              </span>
              <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                H{nadi.bhriguBindu.houseFromLagna}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {nadi.bhriguBindu.nakshatraName} Pada {nadi.bhriguBindu.pada}
              </span>
            </div>
          </div>
          <p className="text-xs text-[var(--text-primary)] max-w-xl leading-relaxed">
            {nadi.bhriguBindu.transitActivationNote}
          </p>
        </div>

        {/* Collapsible Lineage Disclaimer */}
        <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
          <summary className="flex items-center justify-between gap-2 px-3.5 py-2 text-[11px] font-medium text-[var(--text-muted)] cursor-pointer list-none select-none hover:text-[var(--text-primary)]">
            <span>Lineage Attribution &amp; Methodological Note ({nadi.bhriguBindu.citation})</span>
            <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" aria-hidden={true} />
          </summary>
          <div className="px-3.5 pb-3 pt-1 text-xs text-[var(--text-muted)] leading-relaxed space-y-1 border-t border-[var(--border-faint)]">
            <p>{nadi.lineageDisclaimer}</p>
            <p className="font-mono text-[11px]">{nadi.bhriguBindu.methodNote}</p>
          </div>
        </details>

        {/* Sub-tab Strip */}
        <div
          role="tablist"
          aria-label="Bhrigu Nadi sections"
          onKeyDown={handleRovingTabKeyDown}
          className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
        >
          {BHRIGU_TABS.map((t) => {
            const active = subTab === t.id;
            return (
              <a
                key={t.id}
                id={`bhrigu-tab-${t.id}`}
                href={formatRouteHash({
                  ...DEFAULT_ROUTE,
                  destination: 'bhrigu_nadi',
                  bhriguNadiSubTab: t.id,
                  chartId: activeChart.id,
                })}
                role="tab"
                aria-selected={active}
                aria-controls={`bhrigu-panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={(e) => interceptNavClick(e, () => setSubTab(t.id))}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </a>
            );
          })}
        </div>
      </section>

      <div
        role="tabpanel"
        id={`bhrigu-panel-${subTab}`}
        aria-labelledby={`bhrigu-tab-${subTab}`}
        tabIndex={0}
        className="focus:outline-none space-y-6"
      >
      {/* TAB 1: OVERVIEW & GUIDANCE */}
      {subTab === 'overview' && <SystemGuidanceView reading={reading} />}

      {/* TAB 2: LIVE TRANSITS & ROUNDS (Moved from Dashas) */}
      {subTab === 'transits' && (
        <div className="space-y-4">
          {loadingPred && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" aria-hidden={true} />
              Computing live Bhrigu Nandi Nadi transits &amp; slow-planet rounds for {transitDate}…
            </div>
          )}
          {predError && (
            <div role="alert" className="rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] p-4 text-xs text-[var(--tone-danger)]">
              {predError}
            </div>
          )}
          {prediction && (
            <>
              <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-faint)]">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      Jupiter &amp; Saturn Slow-Planet Rounds (R.G. Rao)
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Jupiter 12-Year Jeeva Round · Saturn 30-Year Karma Round · Period: {prediction.periodLabel}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Transit {prediction.transitDate}
                  </span>
                </div>

                <p className="rounded-xl text-xs sm:text-[13px] text-[var(--text-primary)] leading-relaxed bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4">
                  {prediction.bnnAnalysis.summary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[prediction.bnnAnalysis.jupiterRound, prediction.bnnAnalysis.saturnRound].map(
                    (rnd) => (
                      <div
                        key={rnd.planet}
                        className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--accent-primary)]">
                            {rnd.roundLabel}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                            {rnd.transitSignName} {rnd.transitDegree}
                            {rnd.isRetrograde ? ' (R)' : ''}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-primary)] leading-relaxed">{rnd.guidance}</p>
                        {rnd.contactedNatalKarakas.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {rnd.contactedNatalKarakas.map((c) => (
                              <span
                                key={`${rnd.planet}-${c.planet}`}
                                className="rounded-md px-2 py-0.5 text-[10px] font-mono bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                              >
                                {c.planet} · {c.relation}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ),
                  )}
                </div>

                <div className="rounded-xl bg-[var(--accent-wash)] border border-[var(--accent-border)] px-4 py-3 text-xs text-[var(--text-primary)]">
                  <div className="font-semibold text-[var(--accent-primary)] mb-0.5">
                    Bhrigu Bindu (Destiny Point) Transit Check
                  </div>
                  <p>{prediction.bhriguBinduTransitNote}</p>
                </div>
              </section>

              {/* Collapsible: Active Naadi Transit Linkages */}
              <details open className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
                  <div>
                    <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      Active Naadi Transit Linkages ({prediction.naadiTriggers.length})
                    </span>
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      1st · 5/9 Trines · 7th Axis · 2nd/12th Push-Pull · Retro Rear-Sign
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
                </summary>
                <div className="p-5 pt-2 border-t border-[var(--border-faint)]">
                  {prediction.naadiTriggers.length === 0 ? (
                    <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-muted)]">
                      No direct slow-planet conjunction or trinal collisions occur on {prediction.transitDate}.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {prediction.naadiTriggers.map((tr) => (
                        <article
                          key={tr.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                                Tr. {tr.transitPlanet} in {tr.transitSignName} {tr.transitDegree}
                                {tr.isRetrograde ? ' (R)' : ''} · {tr.linkageType}
                              </div>
                              <h5 className="font-semibold text-sm text-[var(--text-primary)] mt-0.5">
                                {tr.title}
                              </h5>
                            </div>
                            <span className={`rounded-md px-2 py-0.5 text-[10px] font-medium border ${tonePillClasses(tr.tone)}`}>
                              {tr.tone}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-primary)] leading-relaxed">{tr.prediction}</p>
                          <div className="text-[11px] text-[var(--text-muted)] space-y-1 pt-2 border-t border-[var(--border-faint)]">
                            <div>
                              <strong className="text-[var(--text-primary)]">Natal Linked:</strong>{' '}
                              {tr.natalTargetPlanets.join(', ')}
                              {tr.destinyModifiers.length > 0 && (
                                <span>
                                  {' '}· <strong className="text-[var(--tone-warning)]">Modifiers:</strong>{' '}
                                  {tr.destinyModifiers.join(', ')}
                                </span>
                              )}
                            </div>
                            {tr.simultaneousTransits.map((sNote, idx) => (
                              <div key={idx} className="text-[var(--accent-primary)]">{sNote}</div>
                            ))}
                            <div className="text-[10px]">Source: {tr.citation}</div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </details>

              {/* Collapsible: Natal Structural Takeaways */}
              <details className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
                  <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Natal BNN Structural Takeaways
                  </span>
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
                </summary>
                <div className="p-5 border-t border-[var(--border-faint)] space-y-2 text-xs text-[var(--text-primary)]">
                  <div>
                    <strong className="text-[var(--accent-primary)]">Karma Vocation Signature:</strong>{' '}
                    {prediction.bnnAnalysis.natalStructure.saturnVocationProfile}
                  </div>
                  <div>
                    <strong className="text-[var(--accent-primary)]">Rahu–Ketu Axis Check:</strong>{' '}
                    {prediction.bnnAnalysis.natalStructure.rahuKetuAxisNote}
                  </div>
                  {prediction.bnnAnalysis.natalStructure.parivartanas.length > 0 && (
                    <div>
                      <strong className="text-[var(--tone-positive)]">Natal Parivartana Relocation:</strong>{' '}
                      {prediction.bnnAnalysis.natalStructure.parivartanas
                        .map((pv) => `${pv.planetA} (${pv.signA}) ↔ ${pv.planetB} (${pv.signB})`)
                        .join('; ')}
                    </div>
                  )}
                  {prediction.bnnAnalysis.natalStructure.degreeOrderedChains.length > 0 && (
                    <div>
                      <strong className="text-[var(--accent-primary)]">Degree-Ordered Chains:</strong>{' '}
                      {prediction.bnnAnalysis.natalStructure.degreeOrderedChains
                        .slice(0, 2)
                        .map((ch) => `${ch.signName}: ${ch.orderedPlanets.map((p) => `${p.id} ${p.degreeFormatted}`).join(' → ')}`)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              </details>

              {/* Collapsible: Period Slow-Planet Shifts */}
              {prediction.periodTransitWindows.length > 0 && (
                <details className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                  <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
                    <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      Slow-Planet Transit Shifts Across Period ({prediction.periodTransitWindows.length})
                    </span>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
                  </summary>
                  <div className="overflow-x-auto border-t border-[var(--border-faint)]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                          <th className="py-2 px-3">Phase &amp; Date</th>
                          <th className="py-2 px-3">Jupiter</th>
                          <th className="py-2 px-3">Saturn</th>
                          <th className="py-2 px-3">Rahu / Ketu</th>
                          <th className="py-2 px-3">Key Shift</th>
                          <th className="py-2 px-3 text-right">Inspect</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-faint)]">
                        {prediction.periodTransitWindows.map((win) => (
                          <tr
                            key={`${win.phaseLabel}-${win.dateIso}`}
                            className={transitDate === win.dateIso ? 'bg-[var(--accent-wash)]' : 'hover:bg-[var(--bg-elevated)]'}
                          >
                            <td className="py-2 px-3 whitespace-nowrap">
                              <div className="font-semibold text-[var(--text-primary)]">{win.phaseLabel}</div>
                              <div className="font-mono text-[11px] text-[var(--text-muted)]">{win.dateIso}</div>
                            </td>
                            <td className="py-2 px-3 font-mono whitespace-nowrap">{win.jupiterSign}</td>
                            <td className="py-2 px-3 font-mono whitespace-nowrap">{win.saturnSign}</td>
                            <td className="py-2 px-3 font-mono whitespace-nowrap text-[var(--text-muted)]">
                              {win.rahuSign} / {win.ketuSign}
                            </td>
                            <td className="py-2 px-3 text-[var(--text-primary)]">{win.keyShiftNote}</td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setTransitDate(win.dateIso)}
                                className="rounded-md px-2 py-1 text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                              >
                                Use Date
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: TRINES & STRUCTURE */}
      {subTab === 'trines' && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Directional Trines (1-5-9)
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Planets sharing Fire (East), Earth (South), Air (West), or Water (North) trines combine in ascending degree order.
                </p>
              </div>
              <span className="rounded-md px-2 py-0.5 text-[11px] font-medium border bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]">
                Bhrigu Nandi Nadi (R.G. Rao)
              </span>
            </div>
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {nadi.bnnDirectionalTrines.map((trine) => (
                <div key={trine.direction} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">{trine.direction}</h4>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">{trine.signs.join(' · ')}</span>
                  </div>
                  {trine.planets.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">No planets in this directional trine.</p>
                  ) : (
                    <div className="rounded-lg divide-y divide-[var(--border-faint)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                      {trine.planets.map((p) => (
                        <div key={p.id} className="px-3 py-2 flex items-baseline justify-between gap-2 text-xs">
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">{p.id}</span>{' '}
                            <span className="text-[var(--text-muted)]">({p.signName}</span>{' '}
                            <span className="font-mono text-[11px] text-[var(--accent-primary)]">{p.degreeFormatted}</span>
                            <span className="text-[var(--text-muted)]">)</span>
                          </div>
                          <span className="text-[11px] text-[var(--text-muted)] text-right">
                            {p.karakaRole.split(',')[0]}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">{trine.combinationSummary}</p>
                </div>
              ))}
            </div>
          </section>

          {nadi.bnnCombinations.length > 0 && (
            <details open className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
                <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Key BNN Karaka Combinations ({nadi.bnnCombinations.length})
                </span>
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
              </summary>
              <div className="border-t border-[var(--border-faint)] divide-y divide-[var(--border-faint)]">
                {nadi.bnnCombinations.map((rule) => (
                  <div key={rule.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[var(--text-primary)]">{rule.title}</span>
                        <span className={`rounded-md px-2 py-0.5 text-[10px] font-medium border ${lineageBadgeStyle(rule.lineage)}`}>
                          {rule.lineage}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">{rule.citation}</span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">{rule.effectSummary}</p>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {rule.triggerDetail} · <em>{rule.confidenceNote}</em>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          )}

          {nadi.bnnStructural && (
            <>
              <details className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
                  <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    R.G. Rao Structural Checks — Vocation, Axis &amp; Parivartana
                  </span>
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
                </summary>
                <div className="p-5 border-t border-[var(--border-faint)] space-y-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1">
                      <div className="font-semibold text-[var(--accent-primary)]">Saturn (Karma) Vocation Signature</div>
                      <p className="text-[var(--text-primary)] leading-relaxed">{nadi.bnnStructural.saturnVocationProfile}</p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1">
                      <div className="font-semibold text-[var(--accent-primary)]">Rahu–Ketu Axis &amp; Hemisphere Check</div>
                      <p className="text-[var(--text-primary)] leading-relaxed">{nadi.bnnStructural.rahuKetuAxisNote}</p>
                    </div>
                  </div>
                  {(nadi.bnnStructural.parivartanas.length > 0 ||
                    nadi.bnnStructural.degreeOrderedChains.length > 0 ||
                    nadi.bnnStructural.retrogradeRearReach.length > 0) && (
                    <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2">
                      {nadi.bnnStructural.parivartanas.map((pv) => (
                        <div key={`${pv.planetA}-${pv.planetB}`} className="text-[var(--tone-positive)]">
                          <strong>Natal Parivartana ({pv.planetA} ↔ {pv.planetB}):</strong> {pv.effectNote}
                        </div>
                      ))}
                      {nadi.bnnStructural.degreeOrderedChains.map((ch) => (
                        <div key={ch.signName} className="text-[var(--text-primary)]">
                          <strong>Degree Sequence ({ch.signName}):</strong> {ch.sequenceSummary}
                        </div>
                      ))}
                      {nadi.bnnStructural.retrogradeRearReach.map((rr) => (
                        <div key={rr.planet} className="text-[var(--text-muted)]">
                          <strong className="text-[var(--text-primary)]">Retrograde Rear-Sign ({rr.planet}):</strong> {rr.note}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </details>

              <details className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
                  <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Karaka Neighborhoods (12th–1st–2nd–7th)
                  </span>
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
                </summary>
                <div className="p-5 border-t border-[var(--border-faint)] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {nadi.bnnStructural.karakaNeighborhoods.map((nb) => (
                    <div key={nb.karaka} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 space-y-1 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {nb.karaka} ({nb.signName})
                        </span>
                        {nb.isEmptyFlanks && (
                          <span className="rounded-md text-[10px] font-mono text-[var(--tone-warning)] bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] px-1.5 py-0.5">
                            Self-Made Flanks
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{nb.karakaTitle}</div>
                      <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">{nb.summary}</p>
                    </div>
                  ))}
                </div>
              </details>
            </>
          )}
        </div>
      )}

      {/* TAB 4: JUPITER 12-YEAR PROGRESSION */}
      {subTab === 'progression' && (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                BNN 12-Year Jupiter (Jeeva) Progression
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Progressed Jupiter advances 1 sign per running year of age from its natal sign, activating natal planets in 1-5-9 trines.
              </p>
            </div>
            <span className="font-mono text-[11px] text-[var(--accent-primary)]">
              Inspecting Running Age {selectedAge}
            </span>
          </div>

          {activeProgRow && (
            <div className="px-5 py-3.5 bg-[var(--accent-wash)] border-b border-[var(--accent-border)] text-xs space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold text-[var(--accent-primary)]">
                  Running Age {selectedAge} → Progressed Jupiter in {activeProgRow.signName} (Natal H{activeProgRow.houseFromNatalLagna})
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  Cycle Ages: {activeProgRow.ageRange}
                </span>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">{activeProgRow.themeSummary}</p>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-4">Running Ages</th>
                  <th className="py-2.5 px-3">Progressed Sign</th>
                  <th className="py-2.5 px-3">Natal House</th>
                  <th className="py-2.5 px-3">Trinal (1-5-9) Natal Planets</th>
                  <th className="py-2.5 px-4">2nd / 7th Axis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {nadi.jupiterProgression.map((row, idx) => {
                  const isSelected = idx === activeProgIdx;
                  const firstAge = Number(row.ageRange.split(/[^\d]+/)[0]) || idx + 1;
                  return (
                    <tr
                      key={row.signIndex}
                      onClick={() => setSelectedAge(firstAge)}
                      className={`cursor-pointer ${isSelected ? 'bg-[var(--accent-wash)] font-medium' : 'hover:bg-[var(--bg-elevated)]'}`}
                    >
                      <td className="py-2 px-4 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                        {row.ageRange}
                      </td>
                      <td className="py-2 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {row.signName}
                        {isSelected && (
                          <span className="ml-2 rounded-md text-[10px] font-mono bg-[var(--accent-primary)] text-[var(--accent-ink)] px-1.5 py-0.5">
                            Age {selectedAge}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-[var(--accent-primary)]">H{row.houseFromNatalLagna}</td>
                      <td className="py-2 px-3 text-[var(--tone-positive)]">
                        {row.trinalNatalPlanets.length > 0 ? row.trinalNatalPlanets.join(', ') : '—'}
                      </td>
                      <td className="py-2 px-4 text-[var(--text-muted)]">
                        {row.adjacentNatalPlanets.length > 0 ? row.adjacentNatalPlanets.join(', ') : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 5: BSP & DEVA KERALAM */}
      {subTab === 'bsp_nadi' && (
        <div className="space-y-4">
          <details open className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Bhrigu Saral Paddhati (BSP) Triggers ({nadi.bspRules.length})
                </span>
                <span className="rounded-md px-2 py-0.5 text-[10px] font-medium border bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]">
                  Oral / Research Lineage
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
            </summary>
            <div className="border-t border-[var(--border-faint)] divide-y divide-[var(--border-faint)]">
              {nadi.bspRules.map((rule) => (
                <div key={rule.id} className="p-4 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-xs text-[var(--text-primary)]">{rule.title}</span>
                    <span className="text-[11px] font-mono text-[var(--tone-warning)]">{rule.triggerDetail}</span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)]/90 leading-relaxed">{rule.effectSummary}</p>
                  <div className="text-[11px] text-[var(--text-muted)]">{rule.citation}</div>
                </div>
              ))}
            </div>
          </details>

          <details open className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <summary className="flex items-center justify-between gap-2 px-5 py-3.5 cursor-pointer list-none select-none hover:bg-[var(--bg-subtle)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Dhruva Nadi &amp; Chandra Kala Nadi (Deva Keralam)
                </span>
                <span className="rounded-md px-2 py-0.5 text-[10px] font-medium border bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]">
                  Deva Keralam / Satyacharya
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden={true} />
            </summary>
            <div className="border-t border-[var(--border-faint)]">
              <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs">
                <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Lagna Nadiamsha</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {nadi.dhruvaChandraKala.lagnaNadiamshaName}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Moon Nadiamsha</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {nadi.dhruvaChandraKala.moonNadiamshaName}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Sun Nadiamsha</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {nadi.dhruvaChandraKala.sunNadiamshaName}
                  </div>
                </div>
              </div>
              <div className="divide-y divide-[var(--border-faint)]">
                {nadi.dhruvaChandraKala.rules.map((rule) => (
                  <div key={rule.id} className="p-4 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[var(--text-primary)]">{rule.title}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-medium border ${lineageBadgeStyle(rule.lineage)}`}>
                        {rule.lineage}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)]/90 leading-relaxed">{rule.effectSummary}</p>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {rule.triggerDetail} · <em>{rule.confidenceNote}</em>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{rule.citation}</div>
                  </div>
                ))}
              </div>
            </div>
          </details>
        </div>
      )}
      </div>
    </div>
  );
};
