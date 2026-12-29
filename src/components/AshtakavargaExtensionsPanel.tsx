import React, { useState } from 'react';
import { Calendar, Clock, GitBranch, HelpCircle } from 'lucide-react';
import type {
  AshtakavargaMahanibandhaReadings,
  AshtakavargaPrasnaHouseRow,
  AshtakavargaVarshaphalaOverlay,
} from '../shared/types';
import { SEVEN_PLANETS } from '../engine/vargas';
import { AshtakavargaRareConceptsPanel } from './AshtakavargaRareConceptsPanel';

interface AshtakavargaExtensionsPanelProps {
  readings: AshtakavargaMahanibandhaReadings;
}

function ripenessClasses(ripeness: AshtakavargaPrasnaHouseRow['ripeness']): string {
  if (ripeness === 'Swift / Supported') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (ripeness === 'Steady / Moderate') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

function yearGradeClasses(grade: AshtakavargaVarshaphalaOverlay['yearGrade']): string {
  if (grade === 'Auspicious & Flowing') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (grade === 'Balanced & Productive') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

export const AshtakavargaExtensionsPanel: React.FC<AshtakavargaExtensionsPanelProps> = ({
  readings,
}) => {
  const { vayavya, prasna, houseContributors, varshaphalaOverlay } = readings;
  const [selectedHouse, setSelectedHouse] = useState<number>(10);
  const activePrasna = prasna.houses.find((h) => h.house === selectedHouse) ?? prasna.houses[0];

  return (
    <div className="space-y-6">
      {/* #4 Vayavya Three-Part House-Based Age-Span Mapping */}
      <section
        id="av-vayavya"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Vayavya Age-Span Mapping — Three-Part House Distribution
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed max-w-3xl">
            {vayavya.summary}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {vayavya.segments.map((seg) => (
            <article
              key={seg.id}
              className={`rounded-xl border p-4 space-y-2 ${
                seg.rank === 1
                  ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-display text-base font-semibold text-[var(--text-primary)]">
                    {seg.label}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    {seg.ageRange} · {seg.signs.join(', ')}
                  </div>
                </div>
                <span className="font-mono text-[10px] font-semibold text-[var(--text-muted)] shrink-0">
                  #{seg.rank}/3
                </span>
              </div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-[var(--accent-primary)]">
                {seg.savSum}{' '}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  bindus ({seg.sharePct}%)
                </span>
              </div>
              <p className="text-xs text-[var(--text-body)] leading-snug">{seg.reading}</p>
            </article>
          ))}
        </div>
      </section>

      {/* #5b Prasna (Horary) Timing — Lagna BAV & Lagna-Lord ↔ Karyesha */}
      <section
        id="av-prasna"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Prasna (Horary) Timing — Lagna Lord ↔ Karyesha Arc
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl leading-relaxed">
              Select a house of inquiry to evaluate its Karyesha, the SAV bindus between Lagna lord (
              {prasna.lagnaLord} in {prasna.lagnaLordSignName}) and the query lord, and Lagna BAV (
              {prasna.lagnaBavAtAscendant}/8).
            </p>
          </div>
          <label className="text-[10px] text-[var(--text-muted)]">
            <span className="block mb-1 font-mono uppercase tracking-wider">House of Inquiry</span>
            <select
              value={selectedHouse}
              onChange={(e) => setSelectedHouse(Number(e.target.value))}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              {prasna.houses.map((h) => (
                <option key={h.house} value={h.house}>
                  H{h.house} — {h.topic} ({h.karyesha})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="font-display text-base font-semibold text-[var(--text-primary)]">
                H{activePrasna.house} {activePrasna.topic} · {activePrasna.signName} (Karyesha:{' '}
                {activePrasna.karyesha})
              </div>
              <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] mt-0.5">
                Lagna BAV {activePrasna.lagnaBindus}/8 · Arc Bindus {activePrasna.bindusBetweenArc}{' '}
                ({activePrasna.arcSpanSigns} sign{activePrasna.arcSpanSigns === 1 ? '' : 's'}) ·
                Karyesha BAV in H{activePrasna.house}: {activePrasna.karyeshaBavInHouse}/8
              </div>
            </div>
            <span
              className={`rounded-lg border px-2.5 py-0.5 text-[10px] font-semibold shrink-0 ${ripenessClasses(activePrasna.ripeness)}`}
            >
              {activePrasna.ripeness}
            </span>
          </div>
          <p className="text-xs text-[var(--text-primary)] leading-relaxed">
            {activePrasna.reading}
          </p>
        </div>

        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">{prasna.note}</p>
      </section>

      {/* #6 House-Level Prastara Contributor Cross-Check */}
      <section
        id="av-house-contributors"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Prastara House-Level Contributor Cross-Check
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl leading-relaxed">
            Inspects which planets give or withhold bindus inside key life pillars (H2, H4, H5, H7,
            H10) and any lean (&lt;25 SAV) house to diagnose the flavor of friction or backing.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {houseContributors.map((item) => (
            <article
              key={`hc-${item.house}`}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h5 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    H{item.house} {item.topic} · {item.signName}
                  </h5>
                  <div className="font-mono text-[10px] text-[var(--text-muted)]">
                    SAV {item.savBindus}
                  </div>
                </div>
                <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)] shrink-0">
                  {item.patternTag}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                {SEVEN_PLANETS.map((p) => {
                  const v = item.bavByPlanet[p];
                  return (
                    <span
                      key={p}
                      className={`rounded-md border px-1.5 py-0.5 ${
                        v >= 5
                          ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)]'
                          : v <= 2
                            ? 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      {p.slice(0, 3)} {v}
                    </span>
                  );
                })}
              </div>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">
                {item.diagnosticReading}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* #7 Varshaphala (Annual Solar Return) Muntha Ashtakavarga Overlay */}
      <section
        id="av-varshaphala"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 scroll-mt-32"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Varshaphala (Annual Return) Muntha Ashtakavarga Overlay
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              {varshaphalaOverlay.headline}
            </p>
          </div>
          <span
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold shrink-0 ${yearGradeClasses(varshaphalaOverlay.yearGrade)}`}
          >
            {varshaphalaOverlay.yearGrade}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums text-[10px]">
          <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-3 py-2">
            <div className="text-[9px] uppercase text-[var(--text-muted)]">Solar Year</div>
            <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
              Year {varshaphalaOverlay.yearNumber}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-3 py-2">
            <div className="text-[9px] uppercase text-[var(--text-muted)]">Muntha Sign</div>
            <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
              {varshaphalaOverlay.munthaSignName} (H{varshaphalaOverlay.munthaHouseFromNatalLagna})
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-3 py-2">
            <div className="text-[9px] uppercase text-[var(--text-muted)]">Muntha SAV</div>
            <div className="text-sm font-semibold text-[var(--accent-primary)] mt-0.5">
              {varshaphalaOverlay.munthaSavBindus} bindus
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-3 py-2">
            <div className="text-[9px] uppercase text-[var(--text-muted)]">
              {varshaphalaOverlay.munthaLord} BAV
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
              {varshaphalaOverlay.munthaLordBavInMuntha}/8
            </div>
          </div>
        </div>

        <p className="text-xs text-[var(--text-primary)] leading-relaxed">
          {varshaphalaOverlay.reading}
        </p>

        <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
          {SEVEN_PLANETS.map((p) => {
            const v = varshaphalaOverlay.planetBavInMuntha[p];
            return (
              <span
                key={`vm-${p}`}
                className={`rounded-lg border px-2 py-1 ${
                  v >= 5
                    ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)]'
                    : v <= 2
                      ? 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {p}: {v}/8
              </span>
            );
          })}
        </div>

        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          {varshaphalaOverlay.note}
        </p>
      </section>

      {/* Deeper & Rare Classical Concepts: D-9 AV, Bhava Chalita, Kakshya-Natha, Shodhana Variants & Nodal Proxy */}
      <AshtakavargaRareConceptsPanel rare={readings.rareConcepts} />
    </div>
  );
};
