import React, { useState } from 'react';
import {
  Compass,
  Navigation,
  Scale,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  AshtakavargaMahanibandhaReadings,
  AshtakavargaPairedBhavaReading,
  AshtakavargaSadeSatiPhaseRow,
  SevenPlanetId,
} from '../shared/types';
import { SEVEN_PLANETS } from '../engine/vargas';
import { AshtakavargaAdvancedRulesPanel } from './AshtakavargaAdvancedRulesPanel';

interface AshtakavargaDeepReadingsProps {
  readings: AshtakavargaMahanibandhaReadings;
}

function pairStatusClasses(status: AshtakavargaPairedBhavaReading['status']): string {
  if (status === 'Favorable') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (status === 'Balanced') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

function readinessClasses(readiness: AshtakavargaSadeSatiPhaseRow['readiness']): string {
  if (readiness === 'Constructive') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (readiness === 'Mixed') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

function bavBadgeClasses(bav: number): string {
  if (bav >= 5) {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (bav >= 3) {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

export const AshtakavargaDeepReadings: React.FC<AshtakavargaDeepReadingsProps> = ({
  readings,
}) => {
  const [selectedGraha, setSelectedGraha] = useState<SevenPlanetId | 'All'>('All');

  const visibleGraha =
    selectedGraha === 'All'
      ? readings.grahaBinduPhala
      : readings.grahaBinduPhala.filter((row) => row.planet === selectedGraha);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-5 py-4 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-primary)]">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Ashtakavarga Mahanibandha · Detailed Classical Predictions
        </div>
        <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          Deep Predictive Synthesis (Ch. 3–6 &amp; Pinda Phala)
        </h3>
        <p className="text-xs text-[var(--text-body)] leading-relaxed max-w-4xl">
          {readings.headline} Read alongside dasha, natal strength, and live transits — every
          indication is calm classical guidance, never a rigid guarantee.
        </p>
      </div>

      {/* 1. Paired Bhava Dynamics */}
      <section
        id="av-paired-bhavas"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Paired Bhava Dynamics &amp; Life-Balance Predictions
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
              Mahanibandha Ch. 3 &amp; Ch. 6 compare paired houses to read wealth retention, action vs
              grace, self-made growth, domestic peace, partnership mutuality, and dharma vs karma.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {readings.pairedBhavas.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h5 className="font-display text-base font-semibold text-[var(--text-primary)] leading-snug">
                    {item.title}
                  </h5>
                  <p className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                    {item.formulaLabel}
                  </p>
                </div>
                <span
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${pairStatusClasses(item.status)}`}
                >
                  {item.status}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 font-mono tabular-nums text-[10px]">
                {item.metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-1.5 text-center"
                  >
                    <div className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                      {m.label}
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                {item.headline}
              </p>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">{item.prediction}</p>
              <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-primary)] leading-snug">
                <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[9px] mr-1.5">
                  Advice
                </span>
                {item.advice}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 2. Exact Graha BAV 0-8 Bindu Phala & Prastara Contributor Lineage */}
      <section
        id="av-graha-bindu-phala"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Graha Bindu-Count Phala &amp; Contributor Lineage (Ch. 5)
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
              Exact 0–8 Bhinna Ashtakavarga readings for each planet’s natal sign, its signature
              karaka house, its live transit sign (when loaded), and which contributors give or
              withhold bindus in Prastara.
            </p>
          </div>
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Filter planets for bindu phala"
          >
            {(['All', ...SEVEN_PLANETS] as const).map((planet) => {
              const active = selectedGraha === planet;
              return (
                <button
                  key={planet}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedGraha(planet)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {planet}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {visibleGraha.map((row) => (
            <article
              key={row.planet}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h5 className="font-display text-lg font-semibold text-[var(--text-primary)] leading-tight">
                    {row.planet}
                    <span className="ml-2 font-mono text-[10px] font-normal text-[var(--text-muted)]">
                      Natal: {row.natalSignName} (H{row.natalHouse})
                    </span>
                  </h5>
                </div>
                <span
                  className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] font-semibold ${bavBadgeClasses(row.natalBav)}`}
                >
                  {row.natalBav}/8 · {row.natalTierLabel}
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="text-[var(--text-primary)] leading-relaxed">
                  <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px] mr-1.5">
                    Natal
                  </span>
                  {row.natalReading}
                </p>
                <p className="text-[var(--text-body)] leading-relaxed">
                  <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wider text-[10px] mr-1.5">
                    Signature H{row.signatureHouse}
                  </span>
                  {row.signatureReading}
                </p>
                {row.liveTransitReading && (
                  <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-3 py-2 text-[11px] text-[var(--text-primary)] leading-snug space-y-1">
                    <div>
                      <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[9px] mr-1.5">
                        Live Transit
                      </span>
                      {row.liveTransitReading}
                    </div>
                    {row.liveKakshyaNote && (
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {row.liveKakshyaNote}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] p-3 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Prastara Contributor Lineage ({row.natalSignName})
                </div>
                <div className="flex flex-wrap gap-1">
                  {row.contributorsPresent.map((c) => (
                    <span
                      key={`in-${c}`}
                      className="rounded-md border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--tone-positive)]"
                    >
                      + {c}
                    </span>
                  ))}
                  {row.contributorsAbsent.map((c) => (
                    <span
                      key={`out-${c}`}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] opacity-75"
                    >
                      − {c}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  {row.lineageSummary}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Sodhya Pinda Timing Triggers */}
      <section
        id="av-pinda-triggers"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Target className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Shodhya Pinda Timing Triggers — Rashi &amp; Nakshatra Phala (BPHS Ch. 71–72)
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
            Classical fructification formula: reduce each planet’s Sodhya Pinda mod 12 (Rashi) and
            mod 27 (Nakshatra + trines), and weight it by the BAV bindus of its signature karaka
            house. Watch Jupiter and Saturn transits crossing these trigger signs and stars.
          </p>
        </div>

        {/* Mobile Cards (< md) */}
        <div className="md:hidden space-y-2.5">
          {readings.pindaTriggers.map((row) => (
            <article
              key={`pm-${row.planet}`}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{row.planet}</span>
                  <span className="ml-2 font-mono text-[10px] text-[var(--text-muted)]">
                    Pinda {row.sodhyaPinda ?? '—'}
                  </span>
                </div>
                {row.liveMatchingTransits.length > 0 && (
                  <span className="rounded-lg border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--tone-positive)]">
                    Active Transit
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] p-2">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">Base Trigger</div>
                  <div className="text-[var(--text-primary)] mt-0.5">
                    {row.baseRashiSignName ?? '—'} (H{row.baseRashiHouse ?? '—'})
                  </div>
                  <div className="text-[var(--text-muted)]">{row.baseNakshatraName ?? '—'}</div>
                </div>
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] p-2">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">
                    Weighted ({row.keySignBav}/8)
                  </div>
                  <div className="text-[var(--text-primary)] mt-0.5">
                    {row.weightedRashiSignName ?? '—'}
                    {row.weightedRashiHouse ? ` (H${row.weightedRashiHouse})` : ''}
                  </div>
                  <div className="text-[var(--text-muted)]">
                    {row.weightedNakshatraName ?? '—'}
                  </div>
                </div>
              </div>
              {row.liveMatchingTransits.length > 0 && (
                <div className="text-[11px] font-medium text-[var(--tone-positive)]">
                  Now: {row.liveMatchingTransits.join(' · ')}
                </div>
              )}
              <p className="text-[11px] text-[var(--text-body)] leading-snug">
                {row.timingPrediction}
              </p>
            </article>
          ))}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-3">Planet &amp; Pinda</th>
                <th className="py-2.5 px-3">Base Rashi / Star</th>
                <th className="py-2.5 px-3">Weighted Trigger (Pinda × Key BAV)</th>
                <th className="py-2.5 px-3">Timing Prediction &amp; Live Match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {readings.pindaTriggers.map((row) => (
                <tr key={row.planet} className="align-top hover:bg-[var(--bg-elevated)]">
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <div className="font-semibold text-[var(--text-primary)]">{row.planet}</div>
                    <div className="font-mono tabular-nums text-[11px] text-[var(--accent-primary)]">
                      {row.sodhyaPinda ?? '—'}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <div className="font-medium text-[var(--text-primary)]">
                      {row.baseRashiSignName ?? '—'}
                      {row.baseRashiHouse ? ` (H${row.baseRashiHouse})` : ''}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--text-muted)]">
                      #{row.baseNakshatraNumber ?? '—'} {row.baseNakshatraName ?? '—'}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <div className="font-medium text-[var(--text-primary)]">
                      {row.weightedRashiSignName ?? '—'}
                      {row.weightedRashiHouse ? ` (H${row.weightedRashiHouse})` : ''}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--text-muted)]">
                      {row.weightedNakshatraName
                        ? `#${row.weightedNakshatraNumber} ${row.weightedNakshatraName}`
                        : '0 product (use base)'}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                      {row.keySignName} {row.keySignBav}/8 BAV
                    </div>
                  </td>
                  <td className="py-2.5 px-3 space-y-1.5">
                    {row.liveMatchingTransits.length > 0 && (
                      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--tone-positive)]">
                        Active: {row.liveMatchingTransits.join(' · ')}
                      </div>
                    )}
                    <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                      {row.timingPrediction}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Sade Sati Readiness + 5. Dik-SAV Directional Quarters */}
      <div id="av-sade-sati" className="grid gap-4 xl:grid-cols-5 scroll-mt-32">
        <section className="xl:col-span-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Ashtakavarga Sade Sati, Dhaiya &amp; Ashtama Shani Readiness
            </h4>
            <p className="text-xs text-[var(--text-body)] mt-1 leading-relaxed">
              {readings.sadeSatiHeadline}
            </p>
          </div>

          <div className="space-y-2">
            {readings.sadeSatiPhases.map((phase) => {
              const marga = readings.rareConcepts.specialized.ashtakavargaMarga.find(
                (m) => m.houseFromMoon === phase.houseFromMoon,
              );
              return (
                <article
                  key={phase.id}
                  className={`rounded-xl border p-3 space-y-1.5 ${
                    phase.isActiveNow
                      ? 'border-[var(--accent-border)] bg-[var(--accent-wash)]'
                      : 'border-[var(--border-faint)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {phase.label}
                        </span>
                        {phase.isActiveNow && (
                          <span className="rounded-md bg-[var(--accent-primary)] text-[var(--accent-ink)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide">
                            Active Now
                          </span>
                        )}
                      </div>
                      <div className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] mt-0.5">
                        {phase.signName} (H{phase.houseFromLagna} from Lagna) · Sat BAV{' '}
                        {phase.saturnBav}/8
                        {marga ? ` · Moon BAV ${marga.moonBav}/8 · Joint ${marga.combinedBav}/16` : ''} ·
                        SAV {phase.savBindus}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${readinessClasses(phase.readiness)}`}
                      >
                        {phase.readiness}
                      </span>
                      {marga && (
                        <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-body)]">
                          {marga.outcome}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--text-body)] leading-snug">{phase.reading}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Dik-SAV Directional Quarters
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              {readings.directionalSummary}
            </p>
          </div>

          <div className="space-y-2.5">
            {readings.directions.map((q) => (
              <article
                key={q.direction}
                className={`rounded-xl border p-3 space-y-1.5 ${
                  q.rank === 1
                    ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)]'
                    : 'border-[var(--border-faint)] bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Compass className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span className="font-display text-base font-semibold text-[var(--text-primary)]">
                      {q.direction}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">({q.element})</span>
                  </div>
                  <div className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                    {q.savSum}{' '}
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">
                      · #{q.rank}/4 ({q.sharePct}%)
                    </span>
                  </div>
                </div>
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  {q.signs.join(', ')} · H{q.houseNumbers.join(', H')}
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-snug">{q.reading}</p>
              </article>
            ))}
          </div>

          <p className="text-[10px] text-[var(--text-muted)] leading-snug pt-1 border-t border-[var(--border-faint)]">
            {readings.citation}
          </p>
        </section>
      </div>

      {/* 6. Samudaya, Lagna BAV (49), Chhidra/Poorna, Gunakaras & Kakshya/Yoga Pindas */}
      <AshtakavargaAdvancedRulesPanel readings={readings} />
    </div>
  );
};
