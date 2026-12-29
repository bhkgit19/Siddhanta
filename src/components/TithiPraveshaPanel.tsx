import React, { useEffect, useMemo, useState } from 'react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  ChartStyle,
  PlanetId,
  TajikaVarshaphalaResult,
} from '../shared/types';
import {
  buildTithiPraveshaAnnualReport,
  type TithiAshtottariPeriod,
  type TithiPraveshDomainId,
  type TithiPraveshDomainPrediction,
} from '../engine/tithiPraveshaNarrative';
import { fetchAnnualReturn, getCachedAnnualReturn } from '../utils/annualReturnClient';
import { VedicChartSvg } from './VedicChartSvg';

interface TithiPraveshaPanelProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  chartStyle: ChartStyle;
  asOfDateIso?: string;
  natalCalcResult?: CalculationResult | null;
}

type TpSubView = 'predictions' | 'timeline' | 'chart';

function verdictBadgeClass(verdict: string): string {
  switch (verdict) {
    case 'Favorable':
    case 'Strong':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Moderately Favorable':
    case 'Supportive':
    case 'Productive':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Mixed':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    default:
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

function dashaSegmentClass(tone: TithiAshtottariPeriod['tone'], isSelected: boolean): string {
  if (tone === 'Favorable') {
    return isSelected
      ? 'bg-[var(--tone-positive)] text-[var(--accent-ink)] border-[var(--tone-positive-border)]'
      : 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (tone === 'Productive') {
    return isSelected
      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-border)]'
      : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (tone === 'Mixed') {
    return isSelected
      ? 'bg-[var(--tone-warning)] text-[var(--accent-ink)] border-[var(--tone-warning-border)]'
      : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return isSelected
    ? 'bg-[var(--tone-danger)] text-[var(--accent-ink)] border-[var(--tone-danger-border)]'
    : 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
}

function formatShortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!m || !d) return iso;
  return `${months[m - 1]} ${d}`;
}

const DomainDetailCard: React.FC<{ domain: TithiPraveshDomainPrediction }> = ({ domain }) => (
  <article className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-5 space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-faint)]">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-display text-xl font-semibold text-[var(--text-primary)] leading-tight">
            {domain.title}
          </h4>
          <span
            className={`px-2 py-0.5 text-[11px] font-semibold border ${verdictBadgeClass(domain.rating)}`}
          >
            {domain.rating}
          </span>
          <span className="px-2 py-0.5 text-[11px] font-mono tabular-nums bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            {domain.score}/100
          </span>
        </div>
        <p className="text-xs sm:text-sm font-medium text-[var(--accent-primary)]">
          {domain.headline}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {domain.tpDrivers.map((drv) => (
          <span
            key={drv}
            className="px-2 py-0.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono"
          >
            {drv}
          </span>
        ))}
      </div>
    </div>

    <div className="space-y-2.5 text-xs sm:text-sm text-[var(--text-body)] leading-relaxed max-w-4xl">
      {domain.paragraphs.map((para, idx) => (
        <p key={idx}>{para}</p>
      ))}
    </div>

    {(domain.supportingSignals.length > 0 || domain.watchOutSignals.length > 0) && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {domain.supportingSignals.length > 0 && (
          <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--tone-positive-border)] p-3 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
              Supporting Signals
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[var(--text-primary)] leading-relaxed">
              {domain.supportingSignals.map((sig, i) => (
                <li key={i}>{sig}</li>
              ))}
            </ul>
          </div>
        )}
        {domain.watchOutSignals.length > 0 && (
          <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--tone-warning-border)] p-3 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
              Watch-Out Points
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[var(--text-primary)] leading-relaxed">
              {domain.watchOutSignals.map((sig, i) => (
                <li key={i}>{sig}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    )}

    <div className="rounded-lg bg-[var(--bg-surface)] border-l-2 border-[var(--accent-primary)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] leading-relaxed">
      <strong className="text-[var(--accent-primary)]">Practical Guidance:</strong>{' '}
      {domain.practicalGuidance}
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-faint)] text-[11px]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {domain.peakWindows.length > 0 && (
          <span className="text-[var(--text-primary)]">
            <strong className="text-[var(--tone-positive)]">Supportive Dasha:</strong>{' '}
            <span className="font-mono">{domain.peakWindows.join(' · ')}</span>
          </span>
        )}
        {domain.cautionWindows.length > 0 && (
          <span className="text-[var(--text-primary)]">
            <strong className="text-[var(--tone-warning)]">Careful Dates:</strong>{' '}
            <span className="font-mono">{domain.cautionWindows.join(' · ')}</span>
          </span>
        )}
      </div>
      <span className="text-[var(--text-muted)]">{domain.citations.join(' · ')}</span>
    </div>
  </article>
);

export const TithiPraveshaPanel: React.FC<TithiPraveshaPanelProps> = ({
  activeChart,
  config,
  chartStyle,
  asOfDateIso,
  natalCalcResult = null,
}) => {
  const birthYear = Number(activeChart.birthDate.slice(0, 4)) || 1990;
  const asOfYear = asOfDateIso ? Number(asOfDateIso.slice(0, 4)) : NaN;
  const currentYear = Number.isFinite(asOfYear) ? asOfYear : new Date().getFullYear();
  const initialYear = Math.max(birthYear, Math.min(birthYear + 120, currentYear));

  const [varshaYear, setVarshaYear] = useState<number>(initialYear);
  const [data, setData] = useState<TajikaVarshaphalaResult | null>(() =>
    getCachedAnnualReturn(activeChart, config, initialYear),
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [subView, setSubView] = useState<TpSubView>('predictions');
  const [selectedDomainId, setSelectedDomainId] = useState<TithiPraveshDomainId>('career');
  const [showAllDomains, setShowAllDomains] = useState<boolean>(false);
  const [selectedDashaIdx, setSelectedDashaIdx] = useState<number>(0);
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

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAnnualReturn(activeChart, config, varshaYear, controller.signal);
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled && (err as Error)?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to compute Tithi Pravesha.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeChart, config, varshaYear]);

  const tp = data?.tithiPravesha ?? null;

  const report = useMemo(
    () => (tp ? buildTithiPraveshaAnnualReport(tp, { asOfDateIso, natalCalcResult }) : null),
    [tp, asOfDateIso, natalCalcResult],
  );

  // Sync active Tithi Ashtottari period selection whenever return year or as-of date changes
  useEffect(() => {
    if (!report) return;
    const activeIdx = report.dashaPeriods.findIndex((p) => p.isActiveNow);
    setSelectedDashaIdx(activeIdx >= 0 ? activeIdx : 0);
  }, [report?.dashaPeriods, tp?.returnUtcIso]);

  const activeDomain =
    report?.domainPredictions.find((d) => d.id === selectedDomainId) ??
    report?.domainPredictions[0] ??
    null;

  const selectedDasha =
    report?.dashaPeriods[selectedDashaIdx] ?? report?.dashaPeriods[0] ?? null;

  const totalDashaDays =
    report?.dashaPeriods.reduce((sum, p) => sum + p.durationDays, 0) || 354;

  const subViews: Array<{ id: TpSubView; label: string }> = [
    { id: 'predictions', label: 'Annual Predictions' },
    { id: 'timeline', label: 'Tithi Dasha Timeline' },
    { id: 'chart', label: 'TP Chart & Cross-Check' },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Header, Return Year Selector, Core Luni-Solar Strip & Clean Sub-View Tabs */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Tithi Pravesh (Vedic Luni-Solar Return)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Annual forecast grounded in your exact Moon–Sun Tithi return: Varesha, Hora, Tithi
              Lord, Nitya Yoga, TP Rashi houses, and Tithi Ashtottari Dasha.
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
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">Return Year</span>
              <input
                type="number"
                aria-label="Tithi Pravesh Year"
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

        {loading && !tp && (
          <div className="h-40 rounded-xl bg-[var(--bg-subtle)] animate-pulse border border-[var(--border-subtle)]" />
        )}

        {tp && report && (
          <>
            {/* 3 Core Luni-Solar Snapshot Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Tithi Return Instant · Year #{tp.completedYears + 1}
                </div>
                <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                  {tp.returnLocalFormatted}
                </div>
                <div className="text-[var(--text-muted)] mt-0.5">
                  {tp.timezoneLabel} · {tp.isDaytime ? 'Daytime' : 'Nighttime'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1.5">
                  <strong className="text-[var(--text-primary)]">{tp.natalTithiName}</strong> ·{' '}
                  {tp.natalSolarMonthSign} Masa
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Varesha · Hora · Tithi Rulers
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-semibold text-[var(--accent-primary)]">
                    {tp.vaaraLord}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    H{tp.vaaraLordHouse} ({tp.vaaraLordDignity})
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                  Hora: <strong className="text-[var(--text-primary)]">{tp.horaLord}</strong> · Tithi
                  Lord: <strong className="text-[var(--text-primary)]">{report.tithiLord}</strong>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">
                  Yoga: <strong className="text-[var(--text-primary)]">{report.yogaName}</strong> (
                  {report.yogaQuality})
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  TP Lagna &amp; Annual Outlook
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {tp.ascendant.signName}{' '}
                    {report.tpLagnaFromNatal ? (
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        (Natal H{report.tpLagnaFromNatal})
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-semibold border ${verdictBadgeClass(report.overallVerdict)}`}
                  >
                    {report.overallVerdict} · {report.overallScore}/100
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1.5 flex flex-wrap items-center justify-between gap-1">
                  <span>
                    {tp.ascendant.nakshatraName} P{tp.ascendant.pada}
                  </span>
                  <span>
                    vs Tajika:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {tp.tajikaCrossCheck.agreementLevel}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Clean Internal View Switcher */}
            <div
              role="tablist"
              aria-label="Tithi Pravesh sections"
              className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-faint)]"
            >
              {subViews.map((v) => {
                const active = subView === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSubView(v.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* SUB-VIEW 1: ANNUAL PREDICTIONS (OVERVIEW + DECLUTTERED 6-ASPECT LIFE FORECAST) */}
      {tp && report && subView === 'predictions' && (
        <div className="space-y-6">
          {/* Executive Luni-Solar Year Outlook */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Tithi Pravesh Annual Reading · {activeChart.displayName} · {tp.varshaYear}–
                  {tp.varshaYear + 1}
                </div>
                <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
                  How Your Luni-Solar Year Unfolds
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 text-xs font-semibold border shrink-0 ${verdictBadgeClass(report.overallVerdict)}`}
              >
                {report.overallVerdict} · {report.overallScore}/100
              </span>
            </div>

            <div className="p-5 space-y-4">
              <p className="font-display text-lg font-semibold text-[var(--accent-primary)] leading-snug">
                {report.headline}
              </p>

              <div className="space-y-2.5 text-sm text-[var(--text-body)] leading-relaxed max-w-4xl">
                {report.executiveSummary.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                <div className="rounded-xl bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] p-4 space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                    Key Tailwinds
                  </h4>
                  <ul className="space-y-1 text-xs text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                    {report.supportingFactors.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-4 space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                    Mindful Watch-Outs
                  </h4>
                  <ul className="space-y-1 text-xs text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                    {report.challengingFactors.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Collapsible 5 Panchanga Pillars (keeps default screen airy & uncluttered) */}
              <details className="border-t border-[var(--border-faint)] pt-3 text-xs">
                <summary className="cursor-pointer select-none font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                  Inspect the 5 Panchanga pillars (Vaara, Hora, Tithi, Nakshatra &amp; Yoga)
                </summary>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pt-3">
                  {report.panchangaPillars.map((pillar) => (
                    <div
                      key={pillar.id}
                      className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            {pillar.limb}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {pillar.tattva}
                          </div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-semibold border shrink-0 ${verdictBadgeClass(pillar.verdict)}`}
                        >
                          {pillar.verdict}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                        {pillar.rulerLabel}
                      </div>
                      <p className="text-xs text-[var(--text-body)] leading-relaxed">
                        {pillar.summary}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] pt-3 leading-relaxed">
                  {report.methodologyNote}
                </p>
              </details>
            </div>
          </section>

          {/* Life-Area Annual Predictions — Master-Detail Picker (zero vertical bloat by default) */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Annual Predictions by Life Area
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Select any of the 6 life areas below to read its detailed Tithi Pravesh forecast,
                  supporting signals, and Tithi Ashtottari timing dates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllDomains((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
              >
                {showAllDomains ? 'Focused Single View' : 'Expand All 6'}
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Scannable 6-Tile Overview Picker */}
              {!showAllDomains && (
                <div
                  role="tablist"
                  aria-label="Select a life area"
                  className="grid grid-cols-2 lg:grid-cols-3 gap-2.5"
                >
                  {report.domainPredictions.map((dom) => {
                    const isSelected = dom.id === activeDomain?.id;
                    return (
                      <button
                        key={dom.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setSelectedDomainId(dom.id)}
                        className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                            {dom.shortTitle}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-semibold border shrink-0 ${verdictBadgeClass(dom.rating)}`}
                          >
                            {dom.rating}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {dom.tpDrivers.slice(0, 2).join(' · ')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Detailed Reading Panel (Single focused card OR all 6 expanded on demand) */}
              {showAllDomains ? (
                <div className="space-y-4">
                  {report.domainPredictions.map((dom) => (
                    <DomainDetailCard key={dom.id} domain={dom} />
                  ))}
                </div>
              ) : (
                activeDomain && <DomainDetailCard domain={activeDomain} />
              )}
            </div>
          </section>
        </div>
      )}

      {/* SUB-VIEW 2: COMPRESSED TITHI ASHTOTTARI DASHA TIMELINE */}
      {tp && report && subView === 'timeline' && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Tithi Ashtottari Dasha ({tp.varshaYear}–{tp.varshaYear + 1})
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Classical 8-planet 108-unit luni-solar cycle compressed across your Tithi Pravesh
                year from TP Moon’s Nakshatra.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-[var(--tone-positive)]">
                <span className="w-2.5 h-2.5 bg-[var(--tone-positive)] inline-block" /> Favorable
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--accent-primary)]">
                <span className="w-2.5 h-2.5 bg-[var(--accent-primary)] inline-block" /> Productive
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--tone-warning)]">
                <span className="w-2.5 h-2.5 bg-[var(--tone-warning)] inline-block" /> Mixed
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--tone-danger)]">
                <span className="w-2.5 h-2.5 bg-[var(--tone-danger)] inline-block" /> Caution
              </span>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Best & Sensitive Highlight Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                  Most Supportive Tithi Dasha Windows
                </div>
                {report.keyWindows.bestWindows.length === 0 ? (
                  <p className="text-[var(--text-muted)]">
                    Steady pacing across the luni-solar cycle without a single standout peak.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {report.keyWindows.bestWindows.map((w, i) => (
                      <li key={i} className="leading-snug">
                        <strong className="text-[var(--text-primary)]">{w.lord}</strong>{' '}
                        <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                          ({w.dates})
                        </span>
                        <span className="text-[var(--text-muted)]"> — {w.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                  Windows Requiring Extra Care
                </div>
                {report.keyWindows.sensitiveWindows.length === 0 ? (
                  <p className="text-[var(--text-muted)]">
                    No high-friction Tithi Ashtottari phases flagged in this return year.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {report.keyWindows.sensitiveWindows.map((w, i) => (
                      <li key={i} className="leading-snug">
                        <strong className="text-[var(--text-primary)]">{w.lord}</strong>{' '}
                        <span className="font-mono text-[11px] text-[var(--tone-danger)]">
                          ({w.dates})
                        </span>
                        <span className="text-[var(--text-muted)]"> — {w.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Proportional Visual Bar */}
            <div>
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] mb-1.5">
                <span>Start: {report.dashaPeriods[0]?.startDateIso}</span>
                <span>
                  {report.usesExactNextReturnSpan
                    ? `Until Next Tithi Pravesh (${Math.round(report.cycleDurationDays)} days)`
                    : `Luni-Solar Cycle (~${Math.round(report.cycleDurationDays)} days)`}
                </span>
                <span>End: {report.dashaPeriods[report.dashaPeriods.length - 1]?.endDateIso}</span>
              </div>
              <div
                className="flex flex-wrap sm:flex-nowrap w-full border border-[var(--border-subtle)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]"
                role="group"
                aria-label="Proportional Tithi Ashtottari Dasha Timeline"
              >
                {report.dashaPeriods.map((period, idx) => {
                  const widthPct = Math.max(7, (period.durationDays / totalDashaDays) * 100);
                  const isSelected = idx === selectedDashaIdx;
                  return (
                    <button
                      key={`${period.lord}-${period.startDateIso}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedDashaIdx(idx)}
                      style={{ flexBasis: `${widthPct}%` }}
                      className={`flex-grow px-2 py-2.5 text-left transition-colors cursor-pointer min-w-[74px] sm:min-w-0 ${dashaSegmentClass(
                        period.tone,
                        isSelected,
                      )}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">{period.lord}</span>
                        {period.isActiveNow && (
                          <span
                            className={`text-[9px] font-mono uppercase px-1 ${
                              isSelected
                                ? 'bg-[var(--bg-surface)] text-[var(--tone-danger)]'
                                : 'bg-[var(--tone-danger)] text-[var(--accent-ink)]'
                            }`}
                          >
                            Now
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums opacity-85 truncate mt-0.5">
                        {formatShortDate(period.startDateIso)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Phase Inspector */}
            {selectedDasha && (
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--border-faint)]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xl font-semibold text-[var(--text-primary)]">
                        {selectedDasha.lord} Tithi Dasha
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-medium border ${verdictBadgeClass(selectedDasha.tone)}`}
                      >
                        {selectedDasha.tone}
                      </span>
                      {selectedDasha.isActiveNow && (
                        <span className="px-2 py-0.5 text-[11px] font-mono font-semibold bg-[var(--tone-danger)] text-[var(--accent-ink)]">
                          Active Now
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-[var(--accent-primary)] mt-0.5">
                      {selectedDasha.headline}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs">
                    <div className="font-semibold text-[var(--text-primary)]">
                      {selectedDasha.startDateIso} → {selectedDasha.endDateIso}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {selectedDasha.durationDays} days · TP H{selectedDasha.tpHouse} (
                      {selectedDasha.tpSignName}, {selectedDasha.dignity})
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {selectedDasha.roles.map((r) => (
                    <span
                      key={r}
                      className="px-2 py-0.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                    >
                      {r}
                    </span>
                  ))}
                </div>

                <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed">
                  {selectedDasha.narrative}
                </p>

                <div className="rounded-lg bg-[var(--bg-surface)] border-l-2 border-[var(--accent-primary)] px-3 py-2 text-xs text-[var(--text-primary)]">
                  <strong className="text-[var(--accent-primary)]">Practical Focus:</strong>{' '}
                  {selectedDasha.practicalGuidance}
                </div>
              </div>
            )}

            {/* Compact Chronological Phase Index */}
            <div className="divide-y divide-[var(--border-faint)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
              {report.dashaPeriods.map((period, idx) => {
                const isSelected = idx === selectedDashaIdx;
                return (
                  <button
                    key={`${period.lord}-${period.startDateIso}-row`}
                    type="button"
                    onClick={() => setSelectedDashaIdx(idx)}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[var(--accent-wash)]'
                        : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--text-muted)] w-4">
                        {idx + 1}.
                      </span>
                      <span className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
                        {period.lord}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[var(--accent-primary)]">
                        {period.startDateIso} → {period.endDateIso} ({period.durationDays}d)
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-medium border ${verdictBadgeClass(period.tone)}`}
                      >
                        {period.tone}
                      </span>
                      {period.isActiveNow && (
                        <span className="px-1.5 py-0.5 text-[10px] font-mono bg-[var(--tone-danger)] text-[var(--accent-ink)]">
                          Current
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[var(--text-muted)] truncate max-w-full sm:max-w-[44%]">
                      TP H{period.tpHouse} · {period.headline}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* SUB-VIEW 3: TP RASHI CHART, PLANETARY PLACEMENTS & TAJIKA CROSS-CHECK */}
      {tp && report && subView === 'chart' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5">
              <VedicChartSvg
                style={chartStyle}
                division="d1"
                title={`Tithi Pravesh (${tp.varshaYear})`}
                subtitle={`TP Lagna ${tp.ascendant.signName} · Varesha ${tp.vaaraLord}`}
                ascendant={tp.ascendant}
                planets={tp.planets}
                selectedPlanet={selectedPlanet}
                onSelectPlanet={setSelectedPlanet}
              />
            </div>

            <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Tithi Pravesh Planetary Placements
                </h3>
                <span className="text-xs text-[var(--text-muted)]">
                  {tp.ayanamsaName} · ±{tp.precisionArcsec}″
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">Planet</th>
                      <th className="py-2.5 px-3">Sign &amp; Degree</th>
                      <th className="py-2.5 px-3">TP House</th>
                      <th className="py-2.5 px-3">Nakshatra</th>
                      <th className="py-2.5 px-4">Dignity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {tp.planets.map((p) => {
                      const isVaresha = p.id === tp.vaaraLord;
                      const isHora = p.id === tp.horaLord;
                      const isTithiLord = p.id === report.tithiLord;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedPlanet((prev) => (prev === p.id ? null : p.id))}
                          className={`cursor-pointer ${
                            selectedPlanet === p.id
                              ? 'bg-[var(--accent-wash)]'
                              : isVaresha
                                ? 'bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-elevated)]'
                                : 'hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <td className="py-2 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                            {p.id}
                            {p.isRetrograde ? ' (R)' : ''}
                            {isVaresha && (
                              <span className="ml-1.5 inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)]">
                                Varesha
                              </span>
                            )}
                            {isHora && (
                              <span className="ml-1 inline-block px-1.5 py-0.5 text-[10px] font-mono border border-[var(--accent-border)] text-[var(--accent-primary)]">
                                Hora
                              </span>
                            )}
                            {isTithiLord && (
                              <span className="ml-1 inline-block px-1.5 py-0.5 text-[10px] font-mono border border-[var(--border-strong)] text-[var(--text-secondary)]">
                                Tithi
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="text-[var(--text-primary)]">{p.signName}</span>{' '}
                            <span className="font-mono tabular-nums text-[var(--text-muted)]">
                              {p.degreeFormatted}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold text-[var(--accent-primary)]">
                            H{p.wholeSignHouse}
                          </td>
                          <td className="py-2 px-3 text-[var(--text-muted)] whitespace-nowrap">
                            {p.nakshatraName} P{p.pada}
                          </td>
                          <td className="py-2 px-4 text-[var(--text-primary)] whitespace-nowrap">
                            {p.dignity}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Independent Solar-Return Cross-Check */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-faint)]">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Cross-Check with Tajika Solar Return ({tp.varshaYear})
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Compares Tithi Pravesh Varesha ({tp.vaaraLord}) and TP Lagna (
                  {tp.ascendant.signName}) against Tajika Varsheshwara (
                  {data?.varsheshwara.planet ?? '—'}) and Varsha Lagna.
                </p>
              </div>
              <span
                className={`px-2 py-0.5 text-[11px] font-mono font-semibold border ${
                  tp.tajikaCrossCheck.agreementLevel === 'Aligned'
                    ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                    : tp.tajikaCrossCheck.agreementLevel === 'Divergent'
                      ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                      : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                }`}
              >
                {tp.tajikaCrossCheck.agreementLevel} · {tp.tajikaCrossCheck.yearLordHarmony} Lords
              </span>
            </div>

            <p className="text-sm text-[var(--text-body)] leading-relaxed">
              {tp.tajikaCrossCheck.summary}
            </p>

            {(tp.tajikaCrossCheck.sharedThemes.length > 0 ||
              tp.tajikaCrossCheck.divergences.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {tp.tajikaCrossCheck.sharedThemes.length > 0 && (
                  <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--tone-positive-border)] p-3.5 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                      Shared Annual Confirmations
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[var(--text-body)] leading-relaxed">
                      {tp.tajikaCrossCheck.sharedThemes.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {tp.tajikaCrossCheck.divergences.length > 0 && (
                  <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--tone-warning-border)] p-3.5 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                      Divergences &amp; Caution Flags
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[var(--text-body)] leading-relaxed">
                      {tp.tajikaCrossCheck.divergences.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
