import React, { useEffect, useMemo, useState } from 'react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  MuhurtaActivityId,
  PrashnaMuhurtaBundleResult,
} from '../shared/types';
import { computeLalKitabAnalysis, computeOptionalCrossTradition } from '../engine/ancillary';
import { buildLalKitabReading } from '../engine/phase4Narratives';
import { SystemGuidanceView } from './SystemGuidanceView';
import { handleRovingTabKeyDown } from '../utils/tabA11y';

interface AncillaryPanelProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  calcResult: CalculationResult;
  focusedTab?: AncillarySubTab | null;
  allowedTabs?: AncillarySubTab[];
  initialDate?: string;
  initialTime?: string;
}

export type AncillarySubTab = 'muhurta' | 'lalkitab' | 'pakshi' | 'optional';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nowTimeIso(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export const AncillaryPanel: React.FC<AncillaryPanelProps> = ({
  activeChart,
  config,
  calcResult,
  focusedTab = null,
  allowedTabs,
  initialDate,
  initialTime,
}) => {
  const defaultTab: AncillarySubTab = focusedTab ?? allowedTabs?.[0] ?? 'muhurta';
  const [subTab, setSubTab] = useState<AncillarySubTab>(defaultTab);
  const [queryDate, setQueryDate] = useState<string>(() => initialDate || todayIso());
  const [queryTime, setQueryTime] = useState<string>(() => initialTime || nowTimeIso());
  const [activity, setActivity] = useState<MuhurtaActivityId>('business');
  const [bundle, setBundle] = useState<PrashnaMuhurtaBundleResult | null>(null);
  const [, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (focusedTab) {
      setSubTab(focusedTab);
    } else if (allowedTabs && allowedTabs.length > 0) {
      setSubTab((prev) => (allowedTabs.includes(prev) ? prev : allowedTabs[0]));
    }
  }, [focusedTab, allowedTabs]);

  useEffect(() => {
    if (initialDate) setQueryDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    if (initialTime) setQueryTime(initialTime.length === 5 ? `${initialTime}:00` : initialTime);
  }, [initialTime]);

  // Lal Kitab running age
  const birthYear = Number(activeChart.birthDate.slice(0, 4)) || 1990;
  const [lkAge, setLkAge] = useState<number>(() =>
    Math.max(1, Math.min(120, new Date().getFullYear() - birthYear + 1)),
  );
  useEffect(() => {
    const bY = Number(activeChart.birthDate.slice(0, 4)) || 1990;
    setLkAge(Math.max(1, Math.min(120, new Date().getFullYear() - bY + 1)));
  }, [activeChart.id, activeChart.birthDate]);

  const lalKitab = useMemo(
    () => computeLalKitabAnalysis(calcResult.planets, lkAge),
    [calcResult.planets, lkAge],
  );

  const lalKitabReading = useMemo(
    () =>
      buildLalKitabReading({
        lalKitab,
        natalPlanets: calcResult.planets,
        jaimini: calcResult.phase3.jaimini,
        birthYear,
        nativeName: activeChart.displayName,
      }),
    [lalKitab, calcResult.planets, calcResult.phase3.jaimini, birthYear, activeChart.displayName],
  );

  // Numerology name input (client recompute for instant Chaldean feedback while keeping Tropical/BaZi from Swiss Ephemeris)
  const [numName, setNumName] = useState<string>(activeChart.displayName);
  useEffect(() => {
    setNumName(activeChart.displayName);
  }, [activeChart.id, activeChart.displayName]);

  const optionalView = useMemo(() => {
    const base = calcResult.phase4.optionalSystems;
    // Recompute Chaldean Numerology live for custom name while preserving exact server-computed Western & BaZi
    const recomputed = computeOptionalCrossTradition({
      birthDate: activeChart.birthDate,
      localHour: Number(activeChart.birthTime.slice(0, 2)) || 12,
      julianDayUt: calcResult.julianDayUt,
      tropicalSunLon: 0,
      tropicalAscLon: 0,
      displayName: numName,
    });
    return {
      ...base,
      numerology: recomputed.numerology,
    };
  }, [calcResult, activeChart, numName]);

  // Nimitta observation local notes
  const [nimittaNote, setNimittaNote] = useState<string>('');
  const [nimittaLog, setNimittaLog] = useState<Array<{ time: string; note: string }>>([]);

  useEffect(() => {
    // Only fetch legacy Prashna/Muhurta bundle for tabs that actually consume it (saves wasted server calls on KP Horary)
    if (subTab !== 'muhurta' && subTab !== 'pakshi') return;
    let cancelled = false;
    async function loadPrashnaMuhurta() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ephemeris/prashna-muhurta', {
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
            },
            config,
            queryDate,
            queryTime,
            activity,
            arudhaSeedNumber: 15,
            ashtamangalaNumbers: [3, 5, 7],
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Prashna/Muhurta calculation failed.');
        if (!cancelled) setBundle(json as PrashnaMuhurtaBundleResult);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to compute Prashna/Muhurta.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPrashnaMuhurta();
    return () => {
      cancelled = true;
    };
  }, [subTab, activeChart, config, queryDate, queryTime, activity]);

  const allSubTabs: Array<{ id: AncillarySubTab; label: string }> = [
    { id: 'muhurta', label: 'Muhurta Evaluator' },
    { id: 'lalkitab', label: 'Lal Kitab' },
    { id: 'pakshi', label: 'Pancha Pakshi, Swara & Nimitta' },
    { id: 'optional', label: 'Optional: Numerology, Western & BaZi' },
  ];
  const subTabs =
    allowedTabs && allowedTabs.length > 0
      ? allSubTabs.filter((t) => allowedTabs.includes(t.id))
      : allSubTabs;

  const showDateTimeControls = subTab === 'muhurta' || subTab === 'pakshi';
  const headingTitle =
    focusedTab === 'muhurta'
      ? 'Muhurta Evaluator'
      : focusedTab === 'lalkitab'
        ? 'Lal Kitab'
        : allowedTabs && !allowedTabs.includes('muhurta') && !allowedTabs.includes('lalkitab')
          ? 'Ancillary Systems'
          : 'Muhurta, Lal Kitab & Classical Ancillary Systems';
  const headingSubtitle =
    focusedTab === 'muhurta'
      ? 'Adjust the date or time below to evaluate Muhurta Shuddhi, Tara/Chandra Bala, and Panchanga quality for your planned undertaking.'
      : focusedTab === 'lalkitab'
        ? 'Running-age Varshaphala, planetary debts (Rin), Teva houses, and practical non-fatalistic remedies.'
        : allowedTabs && !allowedTabs.includes('muhurta') && !allowedTabs.includes('lalkitab')
          ? 'Tamil Pancha Pakshi, Swara/Nimitta, and optional cross-tradition modules (Numerology, Western Profections & BaZi).'
          : 'Electional Muhurta Shuddhi, Lal Kitab, Tamil Pancha Pakshi, Swara/Nimitta, and optional cross-tradition modules. (KP Horary Prashna is now in the Main Menu.)';

  return (
    <div className="space-y-6">
      {/* Shared Query Moment Header & Internal Sub-Tabs */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div
          className={`flex flex-wrap items-end justify-between gap-4 ${
            focusedTab ? '' : 'pb-4 border-b border-[var(--border-subtle)]'
          }`}
        >
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              {headingTitle}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {headingSubtitle}
            </p>
          </div>
          {showDateTimeControls && (
            <div className="flex flex-wrap items-end gap-2.5 text-xs">
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">
                  {focusedTab === 'muhurta' ? 'Muhurta Date' : 'Query / Election Date'}
                </span>
                <input
                  type="date"
                  aria-label="Prashna or Muhurta Date"
                  value={queryDate}
                  onChange={(e) => setQueryDate(e.target.value)}
                  className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">
                  {focusedTab === 'muhurta' ? 'Muhurta Time' : 'Query / Election Time'}
                </span>
                <input
                  type="time"
                  aria-label="Prashna or Muhurta Time"
                  step={1}
                  value={queryTime}
                  onChange={(e) => setQueryTime(e.target.value.length === 5 ? `${e.target.value}:00` : e.target.value)}
                  className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          )}
        </div>

        {!focusedTab && (
          <div
            role="tablist"
            aria-label="Ancillary system modules"
            onKeyDown={handleRovingTabKeyDown}
            className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]"
          >
            {subTabs.map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  id={`ancillary-tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`ancillary-panel-${t.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setSubTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <div role="alert" className="p-3 bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] text-xs text-[var(--tone-danger)]">
            {error}
          </div>
        )}
      </section>

      <div
        role="tabpanel"
        id={`ancillary-panel-${subTab}`}
        aria-labelledby={`ancillary-tab-${subTab}`}
        tabIndex={0}
        className="focus:outline-none space-y-6"
      >
      {/* 1. MUHURTA EVALUATOR */}
      {subTab === 'muhurta' && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Muhurta (Electional Timing Shuddhi)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Choose an undertaking to score Panchanga Shuddhi, Tara/Chandra Bala, and 8th-house Lagna purity.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['business', 'Business'],
                  ['travel', 'Travel'],
                  ['marriage', 'Marriage'],
                  ['education', 'Education'],
                  ['property', 'Property'],
                  ['medical', 'Medical'],
                ] as Array<[MuhurtaActivityId, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActivity(id)}
                  className={`px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                    activity === id
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {bundle && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 text-xs">
                <div>
                  <strong className="text-[var(--text-primary)]">{bundle.muhurta.activityLabel}</strong> · {bundle.muhurta.date} {bundle.muhurta.time}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[var(--accent-primary)]">
                    Score {bundle.muhurta.score}/{bundle.muhurta.maxScore}
                  </span>
                  <span
                    className={`px-2 py-0.5 font-semibold border ${
                      bundle.muhurta.verdict === 'Auspicious'
                        ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                        : bundle.muhurta.verdict.startsWith('Acceptable')
                          ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                          : 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                    }`}
                  >
                    {bundle.muhurta.verdict}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto border border-[var(--border-subtle)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">Shuddhi Factor</th>
                      <th className="py-2.5 px-3">Observed</th>
                      <th className="py-2.5 px-3">Result</th>
                      <th className="py-2.5 px-4">Classical Rule Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {bundle.muhurta.checks.map((c) => (
                      <tr key={c.factor} className="hover:bg-[var(--bg-elevated)]">
                        <td className="py-2 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">{c.factor}</td>
                        <td className="py-2 px-3 font-mono text-[var(--accent-primary)]">{c.observed}</td>
                        <td className="py-2 px-3 font-medium">
                          <span
                            className={
                              c.status === 'Pass'
                                ? 'text-[var(--tone-positive)]'
                                : c.status === 'Neutral'
                                  ? 'text-[var(--tone-warning)]'
                                  : 'text-[var(--tone-danger)]'
                            }
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-[var(--text-muted)]">{c.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">{bundle.muhurta.citation}</div>
            </>
          )}
        </section>
      )}

      {/* 3. LAL KITAB */}
      {subTab === 'lalkitab' && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Lal Kitab — Kalapurusha Houses, Annual Varshaphal &amp; Rins
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Fixed natural-sign houses, 12-year Lal Kitab Varshaphal house-shift table (Cycle Year #{lalKitab.cycleYear}), Sleeping Planets, and ethical Rin notes.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <span className="text-[var(--text-muted)]">Running Age:</span>
              <input
                type="number"
                aria-label="Lal Kitab Varshaphal Running Age"
                min={1}
                max={120}
                value={lkAge}
                onChange={(e) => setLkAge(Math.max(1, Math.min(120, Number(e.target.value) || 1)))}
                className="w-20 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 font-mono text-xs"
              />
            </label>
          </div>

          <div className="overflow-x-auto border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 px-3">House</th>
                  <th className="py-2 px-3">Pakka Ghar</th>
                  <th className="py-2 px-3">Natal Planets</th>
                  <th className="py-2 px-3">Age {lalKitab.varshaphalAge} Varshaphal</th>
                  <th className="py-2 px-4">Lal Kitab Signification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {lalKitab.natalHouses.map((h) => (
                  <tr key={h.house} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2 px-3 font-mono font-semibold text-[var(--accent-primary)]">
                      H{h.house} ({h.naturalSign.slice(0, 3)})
                    </td>
                    <td className="py-2 px-3 text-[var(--text-primary)]">{h.pakkaGharPlanet}</td>
                    <td className="py-2 px-3 font-medium text-[var(--text-primary)]">
                      {h.natalPlanets.length > 0 ? h.natalPlanets.join(', ') : '—'}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[var(--tone-danger)]">
                      {h.varshaShiftedPlanets.length > 0 ? h.varshaShiftedPlanets.join(', ') : '—'}
                    </td>
                    <td className="py-2 px-4 text-[var(--text-muted)]">{h.houseNature}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2">
              <h4 className="font-semibold text-[var(--text-primary)]">
                Soya Hua Graha (Sleeping Planets · {lalKitab.sleepingPlanets.length})
              </h4>
              {lalKitab.sleepingPlanets.length === 0 ? (
                <p className="text-[var(--text-muted)]">All natal planets receive Lal Kitab planetary aspects and are awakened.</p>
              ) : (
                <ul className="space-y-1.5 text-[var(--text-muted)]">
                  {lalKitab.sleepingPlanets.map((sp) => (
                    <li key={sp.planet}>
                      <strong className="text-[var(--text-primary)]">{sp.planet} (H{sp.house}):</strong> {sp.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2">
              <h4 className="font-semibold text-[var(--text-primary)]">
                Karmic Responsibilities (Rin Checks — Non-Fearful Ethical View)
              </h4>
              <ul className="space-y-2">
                {lalKitab.karmicDebts.map((rin) => (
                  <li key={rin.name} className="border-b border-[var(--border-faint)] pb-1.5 last:border-b-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)]">{rin.name}</span>
                      <span className={`font-mono text-[11px] ${rin.detected ? 'text-[var(--tone-warning)] font-semibold' : 'text-[var(--tone-positive)]'}`}>
                        {rin.detected ? 'Indicated' : 'Not indicated'}
                      </span>
                    </div>
                    {rin.detected && (
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{rin.ethicalRemedyNote}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">{lalKitab.citation}</div>
        </section>
      )}

      {subTab === 'lalkitab' && <SystemGuidanceView reading={lalKitabReading} />}

      {/* 4. PANCHA PAKSHI, SWARA SHASTRA & NIMITTA */}
      {subTab === 'pakshi' && bundle && (
        <div className="space-y-6">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Pancha Pakshi (Five-Bird Biorythm) — Birth Bird: {bundle.panchaPakshi.birthBird}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Derived from {bundle.panchaPakshi.birthPaksha} Paksha · Janma Nakshatra {bundle.panchaPakshi.birthNakshatra}.
                </p>
              </div>
              <span className="text-xs text-[var(--text-muted)]">{bundle.panchaPakshi.citation}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {[
                { title: 'Daytime 5 Yamas (Sunrise → Sunset)', rows: bundle.panchaPakshi.dayYamas },
                { title: 'Nighttime 5 Yamas (Sunset → Next Sunrise)', rows: bundle.panchaPakshi.nightYamas },
              ].map((block) => (
                <div key={block.title} className="border border-[var(--border-subtle)]">
                  <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] font-semibold text-[var(--text-primary)]">
                    {block.title}
                  </div>
                  <div className="divide-y divide-[var(--border-faint)]">
                    {block.rows.map((y) => (
                      <div
                        key={y.yama}
                        className={`px-3.5 py-2 flex items-center justify-between gap-2 ${
                          y.isCurrent ? 'bg-[var(--tone-danger-bg)] font-semibold' : ''
                        }`}
                      >
                        <span className="font-mono text-[var(--text-muted)]">
                          Y{y.yama} · {y.startLocal}–{y.endLocal}
                        </span>
                        <span className="text-[var(--text-primary)]">{y.activity}</span>
                        <span
                          className={`text-[11px] font-medium ${
                            y.strength === 'Peak' || y.strength === 'Good'
                              ? 'text-[var(--tone-positive)]'
                              : y.strength === 'Avoid'
                                ? 'text-[var(--tone-danger)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {y.strength}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Swara Shastra (Breath Rhythm) &amp; Nimitta (Omen Reference)
              </h3>
              <span className="text-[var(--text-muted)]">{bundle.swaraNimitta.citation}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Sunrise Swara</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">{bundle.swaraNimitta.sunriseSwara}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{bundle.swaraNimitta.vedicWeekday} · {bundle.swaraNimitta.paksha} Paksha</div>
              </div>
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Query-Hour Swara</div>
                <div className="font-semibold text-[var(--accent-primary)] mt-0.5">{bundle.swaraNimitta.currentEstimatedSwara}</div>
              </div>
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Active Pancha-Tattva</div>
                <div className="font-semibold text-[var(--tone-danger)] mt-0.5">{bundle.swaraNimitta.currentTattva}</div>
              </div>
            </div>
            <p className="text-[var(--text-primary)] leading-relaxed">{bundle.swaraNimitta.guidance}</p>

            {/* Nimitta Reference + Observation Note */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {bundle.swaraNimitta.nimittaChecklist.map((n) => (
                <div key={n.category} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">{n.category}</div>
                  <div className="text-[var(--tone-positive)]"><strong>Auspicious:</strong> {n.auspiciousSign}</div>
                  <div className="text-[var(--tone-warning)]"><strong>Caution:</strong> {n.cautionSign}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{n.citation}</div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[var(--border-faint)] flex flex-wrap gap-2 items-center">
              <input
                type="text"
                aria-label="Log Nimitta observation"
                value={nimittaNote}
                onChange={(e) => setNimittaNote(e.target.value)}
                placeholder="Record an environmental Nimitta observation for this Prashna..."
                className="flex-1 min-w-[220px] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!nimittaNote.trim()) return;
                  setNimittaLog((prev) => [{ time: `${queryDate} ${queryTime}`, note: nimittaNote.trim() }, ...prev]);
                  setNimittaNote('');
                }}
                className="px-3 py-1.5 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] cursor-pointer"
              >
                Log Nimitta
              </button>
            </div>
            {nimittaLog.length > 0 && (
              <ul className="space-y-1 text-[11px] text-[var(--text-primary)]">
                {nimittaLog.map((item, idx) => (
                  <li key={idx} className="font-mono">
                    [{item.time}] <span className="font-sans">{item.note}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* 5. OPTIONAL COMPARATIVE SYSTEMS: NUMEROLOGY, WESTERN & BAZI */}
      {subTab === 'optional' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Numerology */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3 text-xs">
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Vedic &amp; Chaldean Numerology
                </h3>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">Optional Module</span>
              </div>
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">Full Name (Chaldean Vibrational Sum)</span>
                <input
                  type="text"
                  aria-label="Chaldean Name Input"
                  value={numName}
                  onChange={(e) => setNumName(e.target.value)}
                  className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Mulank (Birth #)</div>
                  <div className="font-mono text-lg font-bold text-[var(--accent-primary)]">
                    {optionalView.numerology.mulankBirthNumber} · {optionalView.numerology.mulankPlanet}
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Bhagyank (Destiny #)</div>
                  <div className="font-mono text-lg font-bold text-[var(--tone-danger)]">
                    {optionalView.numerology.bhagyankDestinyNumber} · {optionalView.numerology.bhagyankPlanet}
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Chaldean Name</div>
                  <div className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                    Compound {optionalView.numerology.chaldeanNameNumber} → {optionalView.numerology.chaldeanReduced}
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Personal Year</div>
                  <div className="font-mono text-sm font-semibold text-[var(--tone-positive)]">
                    Year #{optionalView.numerology.personalYearNumber}
                  </div>
                </div>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">{optionalView.numerology.summary}</p>
              <div className="text-[11px] text-[var(--text-muted)]">{optionalView.numerology.citation}</div>
            </section>

            {/* Western Traditional Profections */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3 text-xs">
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Western Traditional — Annual Profections
                </h3>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">Tropical Swiss Ephemeris</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Age {optionalView.western.age} Profection</div>
                  <div className="font-mono text-base font-bold text-[var(--accent-primary)]">
                    House {optionalView.western.profectionHouse} ({optionalView.western.profectionSign})
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Lord of the Year</div>
                  <div className="font-mono text-base font-bold text-[var(--tone-danger)]">
                    {optionalView.western.timeLord}
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Tropical Sun</div>
                  <div className="font-mono text-sm text-[var(--text-primary)]">
                    {optionalView.western.tropicalSunSign} {optionalView.western.tropicalSunDegree}
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] uppercase text-[var(--text-muted)]">Tropical Ascendant</div>
                  <div className="font-mono text-sm text-[var(--text-primary)]">
                    {optionalView.western.tropicalAscSign} {optionalView.western.tropicalAscDegree}
                  </div>
                </div>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">
                <strong>Profected Theme:</strong> {optionalView.western.profectionTheme}.
              </p>
              <div className="text-[11px] text-[var(--text-muted)]">{optionalView.western.citation}</div>
            </section>
          </div>

          {/* BaZi Four Pillars of Destiny */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  BaZi (Four Pillars of Destiny) — Day Master: {optionalView.bazi.dayMaster}
                </h3>
                <p className="text-[var(--text-muted)] mt-0.5">{optionalView.bazi.summary}</p>
              </div>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">24 Astronomical Solar Terms</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Year Pillar', p: optionalView.bazi.yearPillar },
                { label: 'Month Pillar', p: optionalView.bazi.monthPillar },
                { label: 'Day Pillar (Self)', p: optionalView.bazi.dayPillar },
                { label: 'Hour Pillar', p: optionalView.bazi.hourPillar },
              ].map((col) => (
                <div key={col.label} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{col.label}</div>
                  <div className="font-semibold text-sm text-[var(--text-primary)]">{col.p.stem}</div>
                  <div className="font-mono text-xs text-[var(--accent-primary)]">
                    {col.p.branch} ({col.p.animal})
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">{col.p.element}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="font-semibold text-[var(--text-primary)]">5-Element Balance (8 Characters):</span>
              {(Object.entries(optionalView.bazi.elementCounts) as Array<[string, number]>).map(
                ([el, count]) => (
                  <span
                    key={el}
                    className="px-2.5 py-1 font-mono bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  >
                    {el}: {count}
                  </span>
                ),
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">{optionalView.bazi.citation}</div>
          </section>
        </div>
      )}
      </div>
    </div>
  );
};
