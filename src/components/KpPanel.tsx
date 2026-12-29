import React, { useEffect, useState } from 'react';
import type {
  AyanamsaId,
  CalculationConfig,
  ChartProfilePlaintext,
  KpConsistencyReport,
  KpResult,
  KpRulingPlanetsResult,
} from '../shared/types';
import { localTodayIso } from '../utils/dateTime';

interface KpPanelProps {
  kp: KpResult;
  kpConsistency?: KpConsistencyReport;
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  onSwitchAyanamsa: (ayanamsa: AyanamsaId) => void;
  onApplyKpPreset?: () => void;
}

export const KpPanel: React.FC<KpPanelProps> = ({
  kp,
  kpConsistency,
  activeChart,
  config,
  onSwitchAyanamsa,
  onApplyKpPreset,
}) => {
  const [rpDate, setRpDate] = useState<string>(() => localTodayIso());
  const [rpTime, setRpTime] = useState<string>('12:00');
  const [rpData, setRpData] = useState<KpRulingPlanetsResult | null>(null);
  const [rpLoading, setRpLoading] = useState<boolean>(false);
  const [rpError, setRpError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadRp() {
      setRpLoading(true);
      setRpError(null);
      try {
        const res = await fetch('/api/ephemeris/kp-ruling-planets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            queryDate: rpDate,
            queryTime: rpTime.length === 5 ? `${rpTime}:00` : rpTime,
            latitude: activeChart.latitude,
            longitude: activeChart.longitude,
            placeName: activeChart.placeName,
            ayanamsa: config.ayanamsa,
            nodeMode: config.nodeMode,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to compute KP Ruling Planets.');
        if (!cancelled) setRpData(data as KpRulingPlanetsResult);
      } catch (err) {
        if (!cancelled) {
          setRpError(err instanceof Error ? err.message : 'KP Ruling Planets failed.');
        }
      } finally {
        if (!cancelled) setRpLoading(false);
      }
    }
    void loadRp();
    return () => {
      cancelled = true;
    };
  }, [rpDate, rpTime, activeChart, config.ayanamsa, config.nodeMode]);

  return (
    <div className="space-y-6">
      {/* KP Header & Ayanamsa Notice */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Krishnamurti Paddhati (KP) — Placidus Sub-Lords &amp; Significators
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">{kp.citation}</p>
          </div>
          {!kp.isKpAyanamsa && (
            <button
              type="button"
              onClick={() => (onApplyKpPreset ? onApplyKpPreset() : onSwitchAyanamsa('kp'))}
              className="px-3.5 py-1.5 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap shrink-0"
            >
              Apply KP Preset (KP + Placidus)
            </button>
          )}
        </div>

        <div
          className={`px-3.5 py-2.5 border text-xs space-y-1.5 ${
            kp.isKpAyanamsa || kpConsistency?.computedWithAuthenticKpAyanamsa
              ? 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
              : 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)] text-[var(--tone-warning)]'
          }`}
        >
          <div>{kpConsistency?.summary ?? kp.ayanamsaNotice}</div>
          {kpConsistency && kpConsistency.subLordChanges.length > 0 && (
            <div className="text-[11px] text-[var(--tone-warning)] pt-1.5 border-t border-[var(--border-faint)]">
              <strong className="font-semibold">
                Sub-lord boundary shifts vs. {kpConsistency.activeChartAyanamsaName}:
              </strong>{' '}
              {kpConsistency.subLordChanges
                .map(
                  (d) =>
                    `C${d.cuspNumber} (${d.activeAyanamsaSubLord} → ${d.kpAyanamsaSubLord})`,
                )
                .join(' · ')}
            </div>
          )}
        </div>
      </section>

      {/* Placidus Cusps & Planetary Sub-Lords */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 12 Placidus House Cusps */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Placidus House Cusps (Sign / Star / Sub)
            </h3>
            <span className="text-xs font-mono text-[var(--text-muted)]">249 Sub-Divisions</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Cusp</th>
                  <th className="py-2.5 px-3">Sign &amp; Deg</th>
                  <th className="py-2.5 px-3">Sign Lord</th>
                  <th className="py-2.5 px-3">Star Lord</th>
                  <th className="py-2.5 px-3">Sub-Lord</th>
                  <th className="py-2.5 px-3">Sub-Sub</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {kp.cusps.map((c) => (
                  <tr key={c.house} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2 px-3 font-mono font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      C{c.house}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="text-[var(--text-primary)] font-medium">{c.signName}</span>{' '}
                      <span className="font-mono tabular-nums text-[var(--text-muted)]">
                        {c.degreeFormatted}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-[var(--text-muted)]">{c.signLord}</td>
                    <td className="py-2 px-3 text-[var(--text-primary)]">{c.starLord}</td>
                    <td className="py-2 px-3 font-semibold text-[var(--tone-danger)]">{c.subLord}</td>
                    <td className="py-2 px-3 text-[var(--text-muted)]">{c.subSubLord}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* KP Planets & Significations */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Planets &amp; Combined Signified Houses
            </h3>
            <span className="text-xs text-[var(--text-muted)]">Placidus House Placement</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Planet</th>
                  <th className="py-2.5 px-2.5">KP H</th>
                  <th className="py-2.5 px-2.5">Star</th>
                  <th className="py-2.5 px-2.5">Sub</th>
                  <th className="py-2.5 px-2.5">Own / Occ</th>
                  <th className="py-2.5 px-3">Signifies (Star + Own)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {kp.planets.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {p.id}
                      {p.isRetrograde && (
                        <span className="ml-1 font-mono text-[10px] text-[var(--text-muted)]">®</span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 font-mono tabular-nums text-[var(--accent-primary)] font-semibold">
                      H{p.kpHouse}
                    </td>
                    <td className="py-2 px-2.5 text-[var(--text-primary)]">{p.starLord}</td>
                    <td className="py-2 px-2.5 font-semibold text-[var(--tone-danger)]">{p.subLord}</td>
                    <td className="py-2 px-2.5 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {p.ownHouses.join(', ')}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-[var(--text-primary)]">
                      <div>{p.signifiedHouses.join(', ')}</div>
                      {p.nodeAgentNote && (
                        <div className="font-sans text-[10px] text-[var(--text-muted)] mt-0.5">
                          {p.nodeAgentNote}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* 4-Level KP House Significators (A, B, C, D) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              4-Level KP House Significators (A – D Hierarchy)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              A: Planets in star of occupants · B: Occupants · C: Planets in star of cusp lord · D: Cusp sign lord
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-4">House</th>
                <th className="py-2.5 px-3">Cusp Sub-Lord</th>
                <th className="py-2.5 px-3">Level A (Star of Occ)</th>
                <th className="py-2.5 px-3">Level B (Occupants)</th>
                <th className="py-2.5 px-3">Level C (Star of Lord)</th>
                <th className="py-2.5 px-3">Level D (Cusp Lord)</th>
                <th className="py-2.5 px-4">Priority Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {kp.houseSignificators.map((row) => (
                <tr key={row.house} className="hover:bg-[var(--bg-elevated)]">
                  <td className="py-2 px-4 font-mono font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    H{row.house}{' '}
                    <span className="font-sans font-normal text-[var(--text-muted)]">
                      ({row.cuspSignName})
                    </span>
                  </td>
                  <td className="py-2 px-3 font-semibold text-[var(--tone-danger)]">{row.cuspSubLord}</td>
                  <td className="py-2 px-3 text-[var(--text-primary)]">
                    {row.levelA.length > 0 ? row.levelA.join(', ') : '—'}
                  </td>
                  <td className="py-2 px-3 text-[var(--text-primary)]">
                    {row.levelB.length > 0 ? row.levelB.join(', ') : '—'}
                  </td>
                  <td className="py-2 px-3 text-[var(--text-muted)]">
                    {row.levelC.length > 0 ? row.levelC.join(', ') : '—'}
                  </td>
                  <td className="py-2 px-3 text-[var(--text-muted)]">{row.levelD.join(', ')}</td>
                  <td className="py-2 px-4 font-medium text-[var(--accent-primary)]">
                    {row.allSignificators.join(' → ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* KP Ruling Planets (RP) Moment Calculator */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              KP Ruling Planets (RP) Calculator
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Computes exact Day Lord, Lagna Sign/Star/Sub, and Moon Sign/Star/Sub for any consultation moment at {activeChart.placeName}.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">Query Date</span>
              <input
                type="date"
                aria-label="KP Ruling Planets Query Date"
                value={rpDate}
                onChange={(e) => setRpDate(e.target.value)}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">Query Time</span>
              <input
                type="time"
                aria-label="KP Ruling Planets Query Time"
                value={rpTime}
                onChange={(e) => setRpTime(e.target.value)}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)]"
              />
            </label>
          </div>
        </div>

        {rpError && (
          <div role="alert" className="mt-4 p-3 bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] text-xs text-[var(--tone-danger)]">
            {rpError}
          </div>
        )}

        {rpLoading && !rpData && (
          <div className="mt-4 h-28 bg-[var(--bg-subtle)] animate-pulse border border-[var(--border-subtle)]" />
        )}

        {rpData && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Lagna ({rpData.lagnaSignName} {rpData.lagnaDegreeFormatted})
                </div>
                <div className="mt-1.5 space-y-0.5 font-mono">
                  <div>
                    Sign Lord: <strong className="text-[var(--text-primary)]">{rpData.lagnaSignLord}</strong>
                  </div>
                  <div>
                    Star Lord: <strong className="text-[var(--accent-primary)]">{rpData.lagnaStarLord}</strong>
                  </div>
                  <div>
                    Sub-Lord: <strong className="text-[var(--tone-danger)]">{rpData.lagnaSubLord}</strong>
                  </div>
                </div>
              </div>

              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Moon ({rpData.moonSignName} {rpData.moonDegreeFormatted})
                </div>
                <div className="mt-1.5 space-y-0.5 font-mono">
                  <div>
                    Sign Lord: <strong className="text-[var(--text-primary)]">{rpData.moonSignLord}</strong>
                  </div>
                  <div>
                    Star Lord: <strong className="text-[var(--accent-primary)]">{rpData.moonStarLord}</strong>
                  </div>
                  <div>
                    Sub-Lord: <strong className="text-[var(--tone-danger)]">{rpData.moonSubLord}</strong>
                  </div>
                </div>
              </div>

              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Day Lord (Vara) &amp; Zone
                </div>
                <div className="mt-1.5 space-y-0.5">
                  <div className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                    {rpData.dayLord}
                  </div>
                  <div className="text-[var(--text-muted)]">{rpData.timezoneLabel}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">{rpData.ayanamsaName}</div>
                </div>
              </div>
            </div>

            <div className="border border-[var(--border-subtle)] p-4 bg-[var(--bg-subtle)]/60">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-2">
                Ranked Ruling Planets (Strongest to Weakest)
              </div>
              <div className="flex flex-wrap gap-2">
                {rpData.rankedRulingPlanets.map((item) => (
                  <div
                    key={item.planet}
                    className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
                  >
                    <div className="font-semibold text-[var(--accent-primary)]">
                      {item.planet}{' '}
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        ({item.count}× · wt {item.score})
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {item.sources.join(', ')}
                    </div>
                  </div>
                ))}
              </div>
              {rpData.nodeSubstitutions.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] space-y-0.5">
                  {rpData.nodeSubstitutions.map((note, idx) => (
                    <div key={idx}>{note}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
