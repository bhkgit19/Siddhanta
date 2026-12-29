import React from 'react';
import {
  GitCompare,
  Layers,
  Orbit,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  AshtakavargaKakshyaNathaRow,
  AshtakavargaNavamshaPlanetRow,
  AshtakavargaRareConcepts,
} from '../shared/types';
import { SEVEN_PLANETS } from '../engine/vargas';
import { AshtakavargaSpecializedPanel } from './AshtakavargaSpecializedPanel';

interface AshtakavargaRareConceptsPanelProps {
  rare: AshtakavargaRareConcepts;
}

function d9BandClasses(band: AshtakavargaNavamshaPlanetRow['band']): string {
  if (band === 'Strong D-9 Backing') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (band === 'Steady D-9 Support') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

function deliveryClasses(status: AshtakavargaKakshyaNathaRow['deliveryStatus']): string {
  if (status === 'Full Delivery') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (status === 'Diluted (Bindu 1, Weak Lord)') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]';
}

export const AshtakavargaRareConceptsPanel: React.FC<AshtakavargaRareConceptsPanelProps> = ({
  rare,
}) => {
  const { navamshaAv, bhavaChalitaCompare, kakshyaNathaAudit, shodhanaVariants, nodalOverlay } =
    rare;

  return (
    <div id="av-rare-concepts" className="space-y-6 scroll-mt-32">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-4 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-primary)]">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Deeper &amp; Rare Classical Ashtakavarga Concepts
        </div>
        <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Navamsha (D-9) AV, Bhava Chalita Shifts, Kakshya-Natha Audit, Shodhana Variants &amp;
          Nodal Proxy
        </h3>
      </div>

      {/* 1. Navamsha (D-9) Ashtakavarga */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Navamsha (D-9) Ashtakavarga &amp; D-1 Projection
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              {navamshaAv.headline}
            </p>
          </div>
          <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)]">
            D-9 SAV Total: {navamshaAv.d9SavTotal}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-xs min-w-[700px]">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2 px-3">Planet &amp; D-9 Sign</th>
                <th className="py-2 px-3 text-center">D-9 BAV / SAV</th>
                <th className="py-2 px-3 text-center">D-1 on D-9 Sign</th>
                <th className="py-2 px-3">Dispositor</th>
                <th className="py-2 px-3">Backing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {navamshaAv.planetRows.map((row) => (
                <tr key={row.planet} className="align-top hover:bg-[var(--bg-elevated)]">
                  <td className="py-2 px-3 whitespace-nowrap">
                    <div className="font-semibold text-[var(--text-primary)]">{row.planet}</div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)]">
                      {row.d9SignName} (D-9 H{row.d9House})
                    </div>
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {row.d9OwnBav}/8
                    </span>{' '}
                    · <span className="text-[var(--accent-primary)]">{row.d9Sav}</span>
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                    {row.d1ProjectedBavOnD9Sign}/8 · {row.d1ProjectedSavOnD9Sign}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <span className="font-medium text-[var(--text-primary)]">
                      {row.d9Dispositor}
                    </span>{' '}
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      ({row.d9DispositorBavInD9}/8)
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <span
                      className={`inline-block rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${d9BandClasses(row.band)}`}
                    >
                      {row.band}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">{navamshaAv.note}</p>
      </section>

      {/* 2. Bhava Chalita vs Rashi (D-1) Comparison */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Bhava Chalita vs. Rashi (D-1) House Shifts
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            {bhavaChalitaCompare.headline}
          </p>
        </div>

        {bhavaChalitaCompare.shiftedPlanets.length > 0 && (
          <div className="space-y-2">
            {bhavaChalitaCompare.shiftedPlanets.map((row) => (
              <article
                key={`bc-${row.planet}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {row.planet}: Rashi H{row.rashiHouse} ({row.rashiSignName}) → Chalita H
                    {row.chalitaHouse} ({row.chalitaEquivalentSignName} equiv.)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--accent-primary)]">
                    SAV {row.savDelta >= 0 ? '+' : ''}
                    {row.savDelta} · BAV {row.bavDelta >= 0 ? '+' : ''}
                    {row.bavDelta}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-snug">{row.reading}</p>
              </article>
            ))}
          </div>
        )}
        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          {bhavaChalitaCompare.note}
        </p>
      </section>

      {/* 3. Kakshya-Natha Strength & Dilution Audit */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Kakshya-Natha (Sub-Lord) Strength &amp; Dilution Audit
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              {kakshyaNathaAudit.hasLiveOverlay
                ? 'Evaluating active live transit Kakshyas and their sub-lords.'
                : 'Showing natal placement Kakshyas (load live transits to evaluate active transit Kakshyas).'}
              {kakshyaNathaAudit.dilutedCount > 0 &&
                ` ${kakshyaNathaAudit.dilutedCount} 1-bindu window(s) currently diluted by a strained lord.`}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-xs min-w-[700px]">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2 px-3">Planet &amp; Degree</th>
                <th className="py-2 px-3">Kakshya Lord</th>
                <th className="py-2 px-3">Bindu</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Diagnostic Reading</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {kakshyaNathaAudit.rows.map((row) => (
                <tr key={`kn-${row.planet}`} className="align-top hover:bg-[var(--bg-elevated)]">
                  <td className="py-2 px-3 whitespace-nowrap">
                    <div className="font-semibold text-[var(--text-primary)]">{row.planet}</div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)]">
                      {row.signName} {row.degreeFormatted}
                    </div>
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <div className="font-medium text-[var(--text-primary)]">{row.kakshyaLord}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {row.lordDignity}
                      {row.lordIsCombust ? ' · combust' : ''}
                    </div>
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold text-center whitespace-nowrap">
                    {row.binduPresent ? '1' : '0'}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <span
                      className={`inline-block rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${deliveryClasses(row.deliveryStatus)}`}
                    >
                      {row.deliveryStatus}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-[11px] text-[var(--text-body)] leading-snug">
                    {row.reading}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          {kakshyaNathaAudit.note}
        </p>
      </section>

      {/* 4. Ekadhipatya Shodhana Variant Comparison */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Shodhana Variant Comparison (BPHS vs. Phaladeepika vs. Saravali)
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            {shodhanaVariants.note}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse text-xs min-w-[680px]">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2 px-3">Classical Rule Set</th>
                <th className="py-2 px-3 text-right">Reduced SAV</th>
                <th className="py-2 px-3 text-right">vs BPHS</th>
                <th className="py-2 px-3 text-right">Avg Pinda</th>
                <th className="py-2 px-3">Per-Planet Pindas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {shodhanaVariants.variants.map((v) => (
                <tr key={v.id} className="align-top hover:bg-[var(--bg-elevated)]">
                  <td className="py-2 px-3">
                    <div className="font-semibold text-[var(--text-primary)]">{v.name}</div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                      {v.ruleSummary}
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-semibold text-[var(--text-primary)]">
                    {v.reducedSavTotal}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[var(--accent-primary)]">
                    {v.deltaVsBphs === 0 ? '—' : `${v.deltaVsBphs > 0 ? '+' : ''}${v.deltaVsBphs}`}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[var(--text-muted)]">
                    {v.avgSodhyaPinda}
                  </td>
                  <td className="py-2 px-3 font-mono text-[10px] text-[var(--text-muted)]">
                    {SEVEN_PLANETS.map((p) => `${p.slice(0, 3)} ${v.pindaByPlanet[p]}`).join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Rahu / Ketu South Indian / Nadi Proxy Overlay */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Orbit className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Rahu &amp; Ketu Proxy Overlay (South Indian / Nadi Adjustment)
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
            {nodalOverlay.note}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {nodalOverlay.nodes.map((n) => (
            <article
              key={n.node}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {n.node} in {n.natalSignName} (H{n.natalHouse})
                </h5>
                <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2 py-0.5 font-mono text-[10px] text-[var(--accent-primary)]">
                  Proxy: {n.dispositor} / {n.coRulerProxy}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] p-2 text-center">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">Natal SAV</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                    {n.natalSav}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] p-2 text-center">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">
                    {n.dispositor} BAV
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                    {n.dispositorBavAtNatal}/8
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border-faint)] bg-[var(--bg-surface)] p-2 text-center">
                  <div className="text-[9px] uppercase text-[var(--text-muted)]">
                    {n.coRulerProxy} BAV
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                    {n.coRulerBavAtNatal}/8
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{n.reading}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 7 Rare & Specialized Prediction Techniques */}
      <AshtakavargaSpecializedPanel specialized={rare.specialized} />
    </div>
  );
};
