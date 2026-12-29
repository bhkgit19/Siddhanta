import React, { useEffect, useState } from 'react';
import type {
  CalculationConfig,
  ChartProfilePlaintext,
  ChartStyle,
  PlanetId,
  TajikaVarshaphalaResult,
} from '../shared/types';
import { fetchAnnualReturn, getCachedAnnualReturn } from '../utils/annualReturnClient';
import { TajikaAnnualReading } from './TajikaAnnualReading';
import { VedicChartSvg } from './VedicChartSvg';

interface TajikaPanelProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  chartStyle: ChartStyle;
  asOfDateIso?: string;
}

type TajikaViewTab = 'overview' | 'timeline' | 'yogas_sahams';

export const TajikaPanel: React.FC<TajikaPanelProps> = ({
  activeChart,
  config,
  chartStyle,
  asOfDateIso,
}) => {
  const birthYear = Number(activeChart.birthDate.slice(0, 4)) || 1990;
  const asOfYear = asOfDateIso ? Number(asOfDateIso.slice(0, 4)) : NaN;
  const currentYear = Number.isFinite(asOfYear) ? asOfYear : new Date().getFullYear();
  const initialYear = Math.max(birthYear, Math.min(birthYear + 120, currentYear));

  const [varshaYear, setVarshaYear] = useState<number>(initialYear);
  const [viewTab, setViewTab] = useState<TajikaViewTab>('overview');
  const [data, setData] = useState<TajikaVarshaphalaResult | null>(() =>
    getCachedAnnualReturn(activeChart, config, initialYear),
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetId | null>(null);

  useEffect(() => {
    const bYear = Number(activeChart.birthDate.slice(0, 4)) || 1990;
    const targetYear = Math.max(bYear, Math.min(bYear + 120, currentYear));
    setVarshaYear((prev) => (asOfDateIso ? targetYear : prev < bYear ? targetYear : prev));
  }, [activeChart.id, activeChart.birthDate, currentYear, asOfDateIso]);

  useEffect(() => {
    const cached = getCachedAnnualReturn(activeChart, config, varshaYear);
    if (cached) {
      setData(cached);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    async function loadVarshaphala() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAnnualReturn(activeChart, config, varshaYear, controller.signal);
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled && (err as Error)?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Tajika calculation failed.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadVarshaphala();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeChart, config, varshaYear]);

  const viewTabs: Array<{ id: TajikaViewTab; label: string }> = [
    { id: 'overview', label: 'Chart & Annual Predictions' },
    { id: 'timeline', label: 'Mudda Timeline' },
    {
      id: 'yogas_sahams',
      label: data
        ? `Yogas (${data.yogas.length}) & Sahams (${data.sahams.length})`
        : 'Yogas & Sahams',
    },
  ];

  const varshaLagnaLord = data?.panchadhikari.find((p) => p.office.startsWith('Varsha'))?.planet ?? null;

  return (
    <div className="space-y-6">
      {/* Varshaphala Year Selector, 3 Core Metrics & Focused Sub-Views */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Tajika Varshaphala (Annual Solar Return)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Sidereal Solar Return chart, planetary placements, annual predictions, compressed Mudda &amp; Patyayini timing, Shodashayogas, and Sahams.
            </p>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setVarshaYear((y) => Math.max(birthYear, y - 1))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              −1y
            </button>
            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">Varshaphala Year</span>
              <input
                type="number"
                aria-label="Varshaphala Year"
                min={birthYear}
                max={birthYear + 150}
                value={varshaYear}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= birthYear && n <= birthYear + 150) {
                    setVarshaYear(Math.round(n));
                  }
                }}
                className="w-24 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)]"
              />
            </label>
            <button
              type="button"
              onClick={() => setVarshaYear((y) => Math.min(birthYear + 150, y + 1))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              +1y
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] text-xs text-[var(--tone-danger)]"
          >
            {error}
          </div>
        )}

        {loading && !data && (
          <div className="h-40 rounded-xl bg-[var(--bg-subtle)] animate-pulse border border-[var(--border-subtle)]" />
        )}

        {data && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Solar Return (Year #{data.completedYears + 1})
                </div>
                <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                  {data.solarReturnLocalFormatted}
                </div>
                <div className="text-[var(--text-muted)] mt-0.5">
                  {data.timezoneLabel} · {data.isVarshaDaytime ? 'Day Return' : 'Night Return'}
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Muntha (Progressed Lagna)
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-[var(--tone-danger)]">
                    {data.muntha.signName}
                  </span>
                  <span className="font-mono text-[var(--accent-primary)]">
                    Varsha H{data.muntha.varshaHouse}
                  </span>
                </div>
                <div className="text-[var(--text-muted)] mt-0.5">
                  Lord: <strong className="text-[var(--text-primary)]">{data.muntha.lord}</strong> ·{' '}
                  <span
                    className={
                      data.muntha.quality === 'Favorable'
                        ? 'text-[var(--tone-positive)] font-medium'
                        : 'text-[var(--tone-warning)] font-medium'
                    }
                  >
                    {data.muntha.quality}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Varsheshwara (Year Lord)
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-[var(--accent-primary)]">
                    {data.varsheshwara.planet}
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">
                    PVB {data.varsheshwara.panchaVargiyaBala}/20
                  </span>
                </div>
                <div className="text-[var(--text-muted)] mt-0.5">
                  {data.varsheshwara.office}
                </div>
              </div>
            </div>

            {/* Clean Internal Section Switcher */}
            <div
              role="tablist"
              aria-label="Tajika Varshaphala sections"
              className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-faint)]"
            >
              {viewTabs.map((tab) => {
                const active = viewTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setViewTab(tab.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {data && viewTab === 'overview' && (
        <div className="space-y-6">
          {/* Tajika Varshaphala Chart + Planetary Placements (immediately visible, cleanly balanced) */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Tajika Varsha Chart &amp; Planetary Placements
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Varsha Lagna {data.varshaAscendant.signName} ({data.varshaAscendant.degreeFormatted}) · Muntha in {data.muntha.signName} (H{data.muntha.varshaHouse}) · Click any planet to highlight.
                </p>
              </div>
              <span className="text-xs text-[var(--text-muted)]">{data.ayanamsaName}</span>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-5">
                <VedicChartSvg
                  style={chartStyle}
                  division="d1"
                  title={`Varshaphala (${data.varshaYear})`}
                  subtitle={`Lagna ${data.varshaAscendant.signName} · Muntha ${data.muntha.signName}`}
                  ascendant={data.varshaAscendant}
                  planets={data.varshaPlanets}
                  selectedPlanet={selectedPlanet}
                  onSelectPlanet={setSelectedPlanet}
                />
              </div>

              <div className="xl:col-span-7 space-y-3">
                <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                          <th className="py-2 px-3.5">Planet</th>
                          <th className="py-2 px-2.5">Sign &amp; Deg</th>
                          <th className="py-2 px-2.5">House</th>
                          <th className="py-2 px-2.5">Nakshatra</th>
                          <th className="py-2 px-2.5">Dignity</th>
                          <th className="py-2 px-3.5 text-right">PVB</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-faint)]">
                        {data.varshaPlanets.map((p) => {
                          const pvbVal =
                            data.panchaVargiyaBalaByPlanet &&
                            p.id !== 'Rahu' &&
                            p.id !== 'Ketu'
                              ? data.panchaVargiyaBalaByPlanet[p.id]
                              : null;
                          const roles: string[] = [];
                          if (p.id === data.varsheshwara.planet) roles.push('Year Lord');
                          if (p.id === data.muntha.lord) roles.push('Munthesha');
                          if (p.id === varshaLagnaLord) roles.push('Lagna Lord');

                          return (
                            <tr
                              key={p.id}
                              onClick={() =>
                                setSelectedPlanet((prev) => (prev === p.id ? null : p.id))
                              }
                              className={`cursor-pointer ${
                                selectedPlanet === p.id
                                  ? 'bg-[var(--accent-wash)]'
                                  : 'hover:bg-[var(--bg-elevated)]'
                              }`}
                            >
                              <td className="py-1.5 px-3.5 whitespace-nowrap">
                                <div className="font-semibold text-[var(--text-primary)]">
                                  {p.id}
                                  {p.isRetrograde ? ' (R)' : ''}
                                  {p.isCombust ? ' (C)' : ''}
                                </div>
                                {roles.length > 0 && (
                                  <div className="text-[10px] font-medium text-[var(--accent-primary)]">
                                    {roles.join(' · ')}
                                  </div>
                                )}
                              </td>
                              <td className="py-1.5 px-2.5 whitespace-nowrap">
                                <span className="text-[var(--text-primary)]">{p.signName}</span>{' '}
                                <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                  {p.degreeFormatted}
                                </span>
                              </td>
                              <td className="py-1.5 px-2.5 font-mono font-semibold text-[var(--accent-primary)]">
                                H{p.wholeSignHouse}
                              </td>
                              <td className="py-1.5 px-2.5 text-[var(--text-muted)] whitespace-nowrap">
                                {p.nakshatraName} P{p.pada}
                              </td>
                              <td className="py-1.5 px-2.5 text-[var(--text-primary)] whitespace-nowrap">
                                {p.dignity}
                              </td>
                              <td className="py-1.5 px-3.5 text-right font-mono tabular-nums text-[var(--text-primary)]">
                                {pvbVal !== null && pvbVal !== undefined ? pvbVal.toFixed(1) : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Collapsible Panchadhikari Office-Bearers Reference */}
                <details className="border border-[var(--border-subtle)] rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
                  <summary className="cursor-pointer select-none font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    Inspect Panchadhikari (Five Office-Bearers &amp; Varsheshwara Selection)
                  </summary>
                  <div className="overflow-x-auto mt-3 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-surface)]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                          <th className="py-2 px-3">Office</th>
                          <th className="py-2 px-2.5">Planet</th>
                          <th className="py-2 px-2.5">Placement</th>
                          <th className="py-2 px-2.5">Aspects Lagna?</th>
                          <th className="py-2 px-3 text-right">PVB (/20)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-faint)]">
                        {data.panchadhikari.map((row) => (
                          <tr
                            key={row.office}
                            className={row.isVarsheshwara ? 'bg-[var(--accent-wash)]' : ''}
                          >
                            <td className="py-1.5 px-3 text-[var(--text-primary)] font-medium">
                              {row.office}
                            </td>
                            <td className="py-1.5 px-2.5 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                              {row.planet}
                              {row.isVarsheshwara && (
                                <span className="ml-1.5 text-[10px] font-mono text-[var(--accent-primary)]">
                                  ★ Year Lord
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 px-2.5 text-[var(--text-muted)] whitespace-nowrap">
                              {row.varshaSignName} (H{row.varshaHouse})
                            </td>
                            <td className="py-1.5 px-2.5 whitespace-nowrap">
                              {row.aspectsVarshaLagna ? (
                                <span className="text-[var(--tone-positive)] font-medium">
                                  Yes ({row.aspectType})
                                </span>
                              ) : (
                                <span className="text-[var(--text-muted)]">No</span>
                              )}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                              {row.panchaVargiyaBala.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            </div>
          </section>

          <TajikaAnnualReading data={data} nativeName={activeChart.displayName} section="overview" />
        </div>
      )}

      {data && viewTab === 'timeline' && (
        <TajikaAnnualReading data={data} nativeName={activeChart.displayName} section="timeline" />
      )}

      {data && viewTab === 'yogas_sahams' && (
        <div className="space-y-6">
          {/* Tajika Yogas */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Tajika Yogas &amp; Timing Impact ({data.yogas.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Applying and separating orb-active formations linked to their Mudda windows.
                </p>
              </div>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                {data.aspects.length} orb-active aspects
              </span>
            </div>

            {data.yogas.length === 0 ? (
              <div className="p-6 text-xs text-[var(--text-muted)]">
                No planetary pairs fall within Tajika Deeptamsha aspect orbs in this Solar Return
                chart.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-faint)]">
                {data.yogas.map((y, idx) => (
                  <div key={`${y.name}-${idx}`} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[var(--text-primary)]">
                          {y.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-medium border ${
                            y.verdict === 'Favorable'
                              ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                              : y.verdict === 'Challenging'
                                ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                                : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                          }`}
                        >
                          {y.type} · {y.verdict}
                        </span>
                        {y.housesConnected.length > 0 && (
                          <span className="text-[11px] font-mono text-[var(--accent-primary)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5">
                            Houses: {y.housesConnected.map((h) => `H${h}`).join(', ')}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">{y.citation}</span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed font-medium">
                      {y.plainMeaning}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      {y.summary}
                    </p>
                    {y.activatedWindows.length > 0 && (
                      <div className="text-[11px] text-[var(--text-primary)] pt-0.5">
                        <span className="font-semibold text-[var(--accent-primary)]">
                          Active Mudda Windows:
                        </span>{' '}
                        <span className="font-mono text-[var(--text-muted)]">
                          {y.activatedWindows.join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 8 Essential Sahams */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Tajika Sahams (Sensitive Annual Points)
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                {data.isVarshaDaytime ? 'Daytime' : 'Nighttime'} formulas · Tajika Neelakanthi
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-4">Saham</th>
                    <th className="py-2.5 px-3">Sign &amp; Degree</th>
                    <th className="py-2.5 px-3">Varsha House</th>
                    <th className="py-2.5 px-3">Saham Lord</th>
                    <th className="py-2.5 px-3">Formula Applied</th>
                    <th className="py-2.5 px-4">Signification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {data.sahams.map((s) => (
                    <tr key={s.name} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2.5 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {s.name}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="text-[var(--text-primary)]">{s.signName}</span>{' '}
                        <span className="font-mono tabular-nums text-[var(--text-muted)]">
                          {s.degreeFormatted}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-[var(--accent-primary)]">
                        H{s.varshaHouse}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[var(--text-primary)]">
                        {s.lord}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                        {s.formulaUsed}
                      </td>
                      <td className="py-2.5 px-4 text-[var(--text-muted)]">{s.domain}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
