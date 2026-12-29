import React from 'react';
import {
  Calculator,
  Compass,
  Flame,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { AshtakavargaMahanibandhaReadings } from '../shared/types';
import { SIGNS } from '../engine/parashari';
import { AshtakavargaExtensionsPanel } from './AshtakavargaExtensionsPanel';
import { GlossaryTerm } from './GlossaryTerm';

interface AshtakavargaAdvancedRulesPanelProps {
  readings: AshtakavargaMahanibandhaReadings;
}

function verdictClasses(verdict: 'Strong' | 'Balanced' | 'Lean'): string {
  if (verdict === 'Strong') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (verdict === 'Balanced') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

function vitalityClasses(band: AshtakavargaMahanibandhaReadings['lagnaBav']['vitalityBand']): string {
  if (band === 'High Vitality & Agency') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (band === 'Steady Vitality') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

export const AshtakavargaAdvancedRulesPanel: React.FC<AshtakavargaAdvancedRulesPanelProps> = ({
  readings,
}) => {
  const { samudaya, lagnaBav, chhidraPoorna, gunakaraBreakdown, kakshyaYogaPinda } = readings;

  return (
    <div className="space-y-6">
      {/* 1. Samudaya Ashtakavarga (Group / Collective BAV) */}
      <section
        id="av-samudaya"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Samudaya Ashtakavarga — Collective Planetary Groups
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl leading-relaxed">
            {samudaya.headline}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {samudaya.groups.map((group) => (
            <article
              key={group.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h5 className="font-display text-base font-semibold text-[var(--text-primary)] leading-snug">
                    {group.label}
                  </h5>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{group.description}</p>
                </div>
                <span
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${verdictClasses(group.verdict)}`}
                >
                  {group.verdict}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums text-[10px]">
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-1.5 text-center">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">Kendra</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {group.kendraAvg}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-1.5 text-center">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">Trikona</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {group.trikonaAvg}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-1.5 text-center">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">Upachaya</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {group.upachayaAvg}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-1.5 text-center">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">Dusthana</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {group.dusthanaAvg}
                  </div>
                </div>
              </div>

              <p className="text-xs text-[var(--text-body)] leading-relaxed">{group.prediction}</p>
            </article>
          ))}
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{samudaya.note}</p>
      </section>

      {/* 2. Lagna Ashtakavarga (Ascendant 8×12 BAV = 49 Bindus) */}
      <section
        id="av-lagna-bav"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Lagna Ashtakavarga (Ascendant BAV — BPHS Ch. 66)
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl leading-relaxed">
              Dedicated 8×12 Ascendant table evaluating vitality, constitution, and self-directed
              initiative. Standard SAV remains strictly 337 with its classical 28-bindu average;
              Lagna BAV stands separately at 49 bindus (337 + 49 = {lagnaBav.combinedWithSavTotal}{' '}
              combined study sum only — not a revised SAV).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${vitalityClasses(lagnaBav.vitalityBand)}`}
            >
              {lagnaBav.vitalityBand}
            </span>
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)]">
              Total: {lagnaBav.grandTotal} bindus
            </span>
          </div>
        </div>

        <p className="text-xs text-[var(--text-primary)] leading-relaxed">{lagnaBav.prediction}</p>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-[11px] min-w-[700px]">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2 px-2.5 sticky left-0 bg-[var(--bg-subtle)]">Contributor</th>
                {SIGNS.map((s) => (
                  <th key={s.index} className="py-2 px-1.5 text-center font-medium">
                    {s.short}
                  </th>
                ))}
                <th className="py-2 px-2 text-center">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {lagnaBav.rows.map((row) => (
                <tr key={row.contributor} className="hover:bg-[var(--bg-elevated)]">
                  <td className="py-1.5 px-2.5 font-semibold text-[var(--text-primary)] sticky left-0 bg-[var(--bg-surface)]">
                    {row.contributor}
                  </td>
                  {row.bindusBySign.map((val, idx) => (
                    <td
                      key={idx}
                      className={`py-1.5 px-1.5 text-center font-mono tabular-nums ${
                        val > 0
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)] opacity-35'
                      }`}
                    >
                      {val}
                    </td>
                  ))}
                  <td className="py-1.5 px-2 text-center font-mono tabular-nums font-semibold text-[var(--accent-primary)]">
                    {row.total}
                  </td>
                </tr>
              ))}
              <tr className="bg-[var(--bg-subtle)] font-semibold">
                <td className="py-2 px-2.5 text-[var(--text-primary)] sticky left-0 bg-[var(--bg-subtle)]">
                  Lagna BAV Total
                </td>
                {lagnaBav.columnTotals.map((val, idx) => (
                  <td
                    key={idx}
                    className={`py-2 px-1.5 text-center font-mono tabular-nums ${
                      idx === lagnaBav.natalLagnaSignIndex
                        ? 'text-[var(--accent-primary)] underline underline-offset-2'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {val}
                  </td>
                ))}
                <td className="py-2 px-2 text-center font-mono tabular-nums text-[var(--accent-primary)]">
                  {lagnaBav.grandTotal}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          {lagnaBav.variantNote}
        </p>
      </section>

      {/* 3. Chhidra (0-Bindu Void) vs. Poorna (8-Bindu Full Saturation) */}
      <section
        id="av-chhidra-poorna"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Flame className="w-4 h-4 text-[var(--tone-warning)]" aria-hidden="true" />
            <GlossaryTerm
              termKey="chhidra_poorna"
              label="Chhidra (0-Bindu Void) vs. Poorna (8-Bindu Full Saturation)"
            />
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            {chhidraPoorna.headline} {chhidraPoorna.guidance} Live malefic transits across
            0-bindu voids (and their owned/occupied signs) are tracked under{' '}
            <strong className="text-[var(--text-primary)]">Diagnostics &amp; Scanner → Zero-Bindu Watch</strong>.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] p-4 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--tone-warning)]">
              Chhidra — Void / Weak Link (0/8 Bindus)
            </div>
            {chhidraPoorna.chhidraCells.length === 0 ? (
              <p className="text-xs text-[var(--text-body)]">
                No 0-bindu Chhidra cells found across the 7 planets or Lagna.
              </p>
            ) : (
              <div className="space-y-2">
                {chhidraPoorna.chhidraCells.map((cell) => (
                  <div
                    key={`ch-${cell.series}-${cell.signIndex}`}
                    className="rounded-lg border border-[var(--tone-warning-border)] bg-[var(--bg-surface)] p-2.5 text-xs space-y-1"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">
                      {cell.series} → {cell.signName} (H{cell.houseFromLagna}) · 0/8
                    </div>
                    <p className="text-[11px] text-[var(--text-body)] leading-snug">
                      {cell.reading}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] p-4 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--accent-primary)]">
              Poorna — Complete / Over-Intensity (8/8 Bindus)
            </div>
            {chhidraPoorna.poornaCells.length === 0 ? (
              <p className="text-xs text-[var(--text-body)]">
                No exact 8/8 Poorna cells found.
                {chhidraPoorna.nearPoornaCells.length > 0 &&
                  ` Check the ${chhidraPoorna.nearPoornaCells.length} near-Poorna (7/8) sign(s) below.`}
              </p>
            ) : (
              <div className="space-y-2">
                {chhidraPoorna.poornaCells.map((cell) => (
                  <div
                    key={`po-${cell.series}-${cell.signIndex}`}
                    className="rounded-lg border border-[var(--accent-border)] bg-[var(--bg-surface)] p-2.5 text-xs space-y-1"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">
                      {cell.series} → {cell.signName} (H{cell.houseFromLagna}) · 8/8
                    </div>
                    <p className="text-[11px] text-[var(--text-body)] leading-snug">
                      {cell.reading}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {chhidraPoorna.nearPoornaCells.length > 0 && (
          <details className="text-[11px] text-[var(--text-muted)]">
            <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
              Near-Poorna high-intensity signs ({chhidraPoorna.nearPoornaCells.length} at 7/8 bindus)
            </summary>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {chhidraPoorna.nearPoornaCells.map((cell) => (
                <span
                  key={`np-${cell.series}-${cell.signIndex}`}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[10px] text-[var(--text-primary)]"
                >
                  <strong>{cell.series}</strong> → {cell.signName} (H{cell.houseFromLagna}) · 7/8
                </span>
              ))}
            </div>
          </details>
        )}
      </section>

      {/* 4. Rashi & Graha Gunakara Breakdown */}
      <section
        id="av-gunakaras"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Rashi &amp; Graha Gunakara Multipliers &amp; Shodhya Pinda Derivation
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            {gunakaraBreakdown.note}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] p-3 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Rashi Gunakara (Fixed Sign Multipliers)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
              {gunakaraBreakdown.rashiMultipliers.map((m) => (
                <div
                  key={m.signIndex}
                  className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-1 flex items-center justify-between"
                >
                  <span className="text-[var(--text-muted)]">{m.signName.slice(0, 3)}</span>
                  <span className="font-semibold text-[var(--text-primary)]">×{m.multiplier}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] p-3 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Graha Gunakara (Fixed Planet Multipliers)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
              {gunakaraBreakdown.grahaMultipliers.map((m) => (
                <div
                  key={m.planet}
                  className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-1 flex items-center justify-between"
                >
                  <span className="text-[var(--text-muted)]">{m.planet}</span>
                  <span className="font-semibold text-[var(--accent-primary)]">
                    ×{m.multiplier}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-[11px] min-w-[680px]">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2 px-3">Planet</th>
                <th className="py-2 px-3 text-right">Rashi Pinda</th>
                <th className="py-2 px-3 text-right">Graha Pinda</th>
                <th className="py-2 px-3 text-right">Shodhya Pinda</th>
                <th className="py-2 px-3">Non-Zero Calculation Terms</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
              {gunakaraBreakdown.planetRows.map((row) => (
                <tr key={row.planet} className="align-top hover:bg-[var(--bg-elevated)]">
                  <td className="py-2 px-3 font-sans font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {row.planet}
                    <div className="text-[10px] font-mono font-normal text-[var(--text-muted)]">
                      {row.reducedTotalBindus} red. bindus
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right">{row.rashiPinda}</td>
                  <td className="py-2 px-3 text-right">{row.grahaPinda}</td>
                  <td className="py-2 px-3 text-right font-semibold text-[var(--accent-primary)]">
                    {row.sodhyaPinda}
                  </td>
                  <td className="py-2 px-3 font-sans text-[10px] text-[var(--text-muted)] space-y-0.5">
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">Rashi:</span>{' '}
                      {row.rashiTerms}
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">Graha:</span>{' '}
                      {row.grahaTerms}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Kakshya-Pinda & Yoga-Pinda Refinements */}
      <section
        id="av-kakshya-yoga-pinda"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Zap className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Kakshya-Pinda &amp; Yoga-Pinda Refinements
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
              South Indian / Jaimini-adjacent potency refinements weighing contributor dignity across
              Kakshyas and Kendra/Trikona + active Yoga delivery.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
            <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2 py-0.5 text-[var(--accent-primary)]">
              Top Kakshya: {kakshyaYogaPinda.topKakshyaPlanet}
            </span>
            <span className="rounded-lg border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-2 py-0.5 text-[var(--tone-positive)]">
              Top Yoga: {kakshyaYogaPinda.topYogaPlanet}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-xs min-w-[680px]">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-3">Planet</th>
                <th className="py-2.5 px-3 text-right">Kakshya-Pinda</th>
                <th className="py-2.5 px-3 text-right">Yoga-Pinda</th>
                <th className="py-2.5 px-3">Basis &amp; Reading</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {kakshyaYogaPinda.rows.map((row) => (
                <tr key={row.planet} className="align-top hover:bg-[var(--bg-elevated)]">
                  <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {row.planet}
                    <div className="text-[10px] font-normal text-[var(--text-muted)]">
                      {row.dignityLabel} (×{row.dignityMultiplier})
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {row.kakshyaPinda}
                    </span>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      #{row.kakshyaPindaRank}/7
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-[var(--accent-primary)]">
                      {row.yogaPinda}
                    </span>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      #{row.yogaPindaRank}/7
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-[var(--text-body)] leading-relaxed">
                    {row.reading}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed flex items-start gap-1.5">
          <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>{kakshyaYogaPinda.traditionNote}</span>
        </p>
      </section>

      {/* #4 Vayavya, #5b Prasna, #6 House Contributors, #7 Varshaphala Muntha Overlay */}
      <AshtakavargaExtensionsPanel readings={readings} />
    </div>
  );
};
