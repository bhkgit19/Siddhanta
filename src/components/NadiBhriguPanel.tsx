import React, { useMemo, useState } from 'react';
import type { CalculationResult, NadiBhriguResult } from '../shared/types';
import { buildNadiBhriguReading } from '../engine/phase4Narratives';
import { SystemGuidanceView } from './SystemGuidanceView';

interface NadiBhriguPanelProps {
  nadi: NadiBhriguResult;
  calcResult: CalculationResult;
  nativeName: string;
  birthYear: number;
}

function lineageBadgeStyle(lineage: string): string {
  if (lineage.includes('Bhrigu Nandi Nadi')) {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (lineage.includes('Saral Paddhati')) {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
}

export const NadiBhriguPanel: React.FC<NadiBhriguPanelProps> = ({
  nadi,
  calcResult,
  nativeName,
  birthYear,
}) => {
  const defaultAge = Math.max(1, Math.min(84, new Date().getFullYear() - birthYear + 1));
  const [selectedAge, setSelectedAge] = useState<number>(defaultAge);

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
        nativeName,
      }),
    [nadi, calcResult.planets, calcResult.ascendant, calcResult.phase3.jaimini, birthYear, selectedAge, nativeName],
  );

  return (
    <div className="space-y-6">
      {/* Header & Lineage Transparency Banner */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Nadi &amp; Bhrigu Systems (Lineage-Labeled)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Bhrigu Nandi Nadi (R.G. Rao), Bhrigu Bindu, Bhrigu Saral Paddhati, Dhruva Nadi &amp; Chandra Kala Nadi (Deva Keralam).
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--accent-primary)]">Strict Lineage Attribution</span>
        </div>

        <p className="mt-3 text-xs text-[var(--text-muted)] leading-relaxed bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
          {nadi.lineageDisclaimer}
        </p>

        {/* Bhrigu Bindu Spotlight */}
        <div className="mt-4 bg-[var(--bg-subtle)] border border-[var(--accent-primary)]/30 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Bhrigu Bindu (Rahu → Moon Destiny Midpoint)
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-2xl font-semibold text-[var(--tone-danger)]">
                  {nadi.bhriguBindu.signName} {nadi.bhriguBindu.degreeFormatted}
                </span>
                <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                  Natal H{nadi.bhriguBindu.houseFromLagna}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  {nadi.bhriguBindu.nakshatraName} Pada {nadi.bhriguBindu.pada}
                </span>
              </div>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">{nadi.bhriguBindu.citation}</span>
          </div>
          <p className="text-xs text-[var(--text-primary)] mt-2 leading-relaxed">
            {nadi.bhriguBindu.transitActivationNote}
          </p>
          <p className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
            {nadi.bhriguBindu.methodNote}
          </p>
        </div>
      </section>

      {/* Detailed Descriptive Interpretation, Timeline, Deity Worship, Mantras & Remedies */}
      <SystemGuidanceView reading={reading} />

      {/* Bhrigu Nandi Nadi: Directional Trines (1-5-9) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Bhrigu Nandi Nadi — Directional Trines (1-5-9)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Planets sharing Fire (East), Earth (South), Air (West), or Water (North) trines combine in ascending degree order.
            </p>
          </div>
          <span className="px-2 py-0.5 text-[11px] font-medium border bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]">
            Bhrigu Nandi Nadi (R.G. Rao)
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {nadi.bnnDirectionalTrines.map((trine) => (
            <div key={trine.direction} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {trine.direction}
                </h4>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {trine.signs.join(' · ')}
                </span>
              </div>

              {trine.planets.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] italic">No planets in this directional trine.</p>
              ) : (
                <div className="divide-y divide-[var(--border-faint)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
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

        {/* Key BNN Karaka Combinations */}
        {nadi.bnnCombinations.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] divide-y divide-[var(--border-faint)]">
            {nadi.bnnCombinations.map((rule) => (
              <div key={rule.id} className="px-5 py-3.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[var(--text-primary)]">{rule.title}</span>
                    <span className={`px-2 py-0.5 text-[10px] font-medium border ${lineageBadgeStyle(rule.lineage)}`}>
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
        )}

        {/* R.G. Rao Bhrigu Nandi Nadi Structural Synthesis: Vocation, Parivartana, Degree Chains & 12-1-2-7 Neighborhoods */}
        {nadi.bnnStructural && (
          <div className="border-t border-[var(--border-subtle)] p-5 bg-[var(--bg-subtle)] space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                R.G. Rao Structural Checks — Parivartana, Degree Order &amp; Karaka Neighborhoods
              </h4>
              <span className="text-[11px] font-mono text-[var(--accent-primary)]">
                12th–1st–2nd–7th &amp; 1–5–9 Rules
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-1">
                <div className="font-semibold text-[var(--accent-primary)]">Saturn (Karma) Vocation Signature</div>
                <p className="text-[var(--text-primary)] leading-relaxed">
                  {nadi.bnnStructural.saturnVocationProfile}
                </p>
              </div>
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-1">
                <div className="font-semibold text-[var(--accent-primary)]">Rahu–Ketu Axis &amp; Hemisphere Check</div>
                <p className="text-[var(--text-primary)] leading-relaxed">
                  {nadi.bnnStructural.rahuKetuAxisNote}
                </p>
              </div>
            </div>

            {(nadi.bnnStructural.parivartanas.length > 0 ||
              nadi.bnnStructural.degreeOrderedChains.length > 0 ||
              nadi.bnnStructural.retrogradeRearReach.length > 0) && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-2 text-xs">
                {nadi.bnnStructural.parivartanas.map((pv) => (
                  <div key={`${pv.planetA}-${pv.planetB}`} className="text-[var(--tone-positive)]">
                    <strong>
                      Natal Parivartana ({pv.planetA} ↔ {pv.planetB}):
                    </strong>{' '}
                    {pv.effectNote}
                  </div>
                ))}
                {nadi.bnnStructural.degreeOrderedChains.map((ch) => (
                  <div key={ch.signName} className="text-[var(--text-primary)]">
                    <strong>Degree Sequence ({ch.signName}):</strong> {ch.sequenceSummary}
                  </div>
                ))}
                {nadi.bnnStructural.retrogradeRearReach.map((rr) => (
                  <div key={rr.planet} className="text-[var(--text-muted)]">
                    <strong className="text-[var(--text-primary)]">Retrograde Rear-Sign ({rr.planet}):</strong>{' '}
                    {rr.note}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {nadi.bnnStructural.karakaNeighborhoods.map((nb) => (
                <div
                  key={nb.karaka}
                  className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 space-y-1 text-xs"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {nb.karaka} ({nb.signName})
                    </span>
                    {nb.isEmptyFlanks && (
                      <span className="text-[10px] font-mono text-[var(--tone-warning)] bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] px-1.5 py-0.5">
                        Self-Made Flanks
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">{nb.karakaTitle}</div>
                  <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">{nb.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* BNN 12-Year Jupiter Progression */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              BNN 12-Year Jupiter (Jeeva) Progression
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Progressed Jupiter advances 1 sign per running year of age from its natal sign, activating natal planets in 1-5-9 trines.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)]">Inspect Running Age:</span>
            <input
              type="number"
              aria-label="BNN Jupiter Progression Running Age"
              min={1}
              max={96}
              value={selectedAge}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n) && n >= 1 && n <= 96) setSelectedAge(Math.round(n));
              }}
              className="w-20 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-mono tabular-nums text-[var(--text-primary)]"
            />
          </label>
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
                return (
                  <tr
                    key={row.signIndex}
                    className={isSelected ? 'bg-[var(--accent-wash)] font-medium' : 'hover:bg-[var(--bg-elevated)]'}
                  >
                    <td className="py-2 px-4 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      {row.ageRange}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {row.signName}
                      {isSelected && (
                        <span className="ml-2 text-[10px] font-mono bg-[var(--accent-primary)] text-[var(--accent-ink)] px-1.5 py-0.5">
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

      {/* Bhrigu Saral Paddhati (BSP) & Dhruva / Chandra Kala Nadi */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* BSP */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Bhrigu Saral Paddhati (BSP) Triggers
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Age-specific planetary house implementation rules from oral Bhrigu research lineage.
              </p>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-medium border bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]">
              Oral / Research Lineage
            </span>
          </div>
          <div className="divide-y divide-[var(--border-faint)]">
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
        </section>

        {/* Dhruva Nadi & Chandra Kala Nadi (Deva Keralam) */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Dhruva Nadi &amp; Chandra Kala Nadi (Deva Keralam)
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Exact D-150 Nadiamsha classifications (0°12′ arcs) and classical Deva Keralam rules.
              </p>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-medium border bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]">
              Deva Keralam / Satyacharya
            </span>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Lagna Nadiamsha</div>
              <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                {nadi.dhruvaChandraKala.lagnaNadiamshaName}
              </div>
            </div>
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Moon Nadiamsha</div>
              <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                {nadi.dhruvaChandraKala.moonNadiamshaName}
              </div>
            </div>
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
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
                  <span className={`px-2 py-0.5 text-[10px] font-medium border ${lineageBadgeStyle(rule.lineage)}`}>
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
        </section>
      </div>
    </div>
  );
};
