import React, { useEffect, useState } from 'react';
import { ChevronDown, Compass, Crosshair, Scale } from 'lucide-react';
import type {
  DashaSpecialLagnaEvaluation,
  SpecialLagnaTransitActivation,
} from '../shared/types';
import { useExperienceMode } from '../utils/experienceMode';

interface DashaSpecialLagnaCardProps {
  evaluation: DashaSpecialLagnaEvaluation;
  transitDate: string;
  onSelectTransitDate: (dateIso: string) => void;
}

function amplifierToneClasses(tone: SpecialLagnaTransitActivation['amplifierTone']): string {
  switch (tone) {
    case 'Amplified Opportunity':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Productive with Friction':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Restrained / Effort-Driven':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    case 'Volatile / High-Cost Surge':
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

export const DashaSpecialLagnaCard: React.FC<DashaSpecialLagnaCardProps> = ({
  evaluation,
  transitDate,
  onSelectTransitDate,
}) => {
  const { isPro } = useExperienceMode();
  const [showLayers, setShowLayers] = useState<boolean>(isPro);
  useEffect(() => {
    setShowLayers(isPro);
  }, [isPro]);
  return (
    <section
      aria-label="Special Lagna Dasha Transit Synthesis"
      className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-2xl p-5 space-y-4"
    >
      {/* Header + Checked MD / AD Live Positions */}
      <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between gap-2 border-b border-[var(--border-faint)] pb-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Special Lagna Transit Amplifier · Hora · Ghatika · Indu · Varnada
          </div>
          <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Mahadasha &amp; Antardasha Lord Transits Over Special Lagnas
          </h4>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px] font-mono text-[var(--text-muted)]">
          {evaluation.checkedLords.map((lord) => (
            <span
              key={`${lord.dashaRole}-${lord.planet}`}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1"
            >
              <span className="text-[var(--text-primary)] font-semibold">
                {lord.dashaRole === 'Mahadasha' ? 'MD' : 'AD'} {lord.planet}:
              </span>{' '}
              {lord.transitSignName} · {lord.transitNakshatraName} P{lord.transitPada}
            </span>
          ))}
        </div>
      </div>

      {/* Empty State when neither MD nor AD lord contacts any of the 4 Special Lagnas */}
      {evaluation.activations.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          No Special Lagna transit trigger in this period: neither the active Mahadasha nor
          Antardasha lord occupies the same sign or nakshatra as your natal Hora, Ghatika, Indu, or
          Varnada Lagna on <span className="font-mono text-[var(--text-primary)]">{transitDate}</span>{' '}
          or across this Dasha window. Base D-1 and KP promises govern unamplified.
        </p>
      ) : (
        <div className="space-y-4">
          {evaluation.activations.map((act) => (
            <article
              key={act.id}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-3.5"
            >
              {/* Card Header: Trigger Metadata + Peak Orb Flag */}
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                      {act.dashaRole} Lord {act.planet} → {act.specialLagnaName}
                    </span>
                    <span className="text-[var(--text-muted)]">· {act.specialLagnaDomain}</span>
                    <span className="font-mono text-[var(--text-muted)]">({act.matchType})</span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    Special Lagna: {act.specialLagnaSignName} {act.specialLagnaDegreeFormatted} ·{' '}
                    {act.specialLagnaNakshatraLabel} (D-1 H{act.specialLagnaHouse}) · Transit:{' '}
                    <span className="text-[var(--text-primary)]">{act.transitPositionLabel}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                      act.status === 'Active Now'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {act.status}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${amplifierToneClasses(
                      act.amplifierTone,
                    )}`}
                  >
                    {act.amplifierTone}
                  </span>
                </div>
              </div>

              {/* Peak Manifestation Window (±2°–3° Orb) Callout */}
              {(act.isLivePeakWindow || act.peakWindows.length > 0 || act.crossingSpan) && (
                <div
                  className={`border rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                    act.isLivePeakWindow
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-border)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-faint)] text-[var(--text-muted)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Crosshair
                      className={`w-3.5 h-3.5 shrink-0 ${
                        act.isLivePeakWindow ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                      }`}
                      aria-hidden="true"
                    />
                    {act.isLivePeakWindow && act.liveOrbDeg !== null ? (
                      <span>
                        <strong className="text-[var(--accent-primary)]">
                          Peak Window Active (±{act.liveOrbDeg.toFixed(1)}° orb):
                        </strong>{' '}
                        Inside tightest ±2°–3° manifestation band on{' '}
                        <span className="font-mono text-[var(--text-primary)]">{transitDate}</span>.
                      </span>
                    ) : act.peakWindows.length > 0 ? (
                      <span>
                        <strong className="text-[var(--text-primary)]">
                          Peak Window (±2°–3° orb):
                        </strong>{' '}
                        {act.peakWindows
                          .map(
                            (w) =>
                              `${w.startDateIso === w.endDateIso ? w.closestDateIso : `${w.startDateIso} → ${w.endDateIso}`} (tightest ${w.minOrbDeg.toFixed(1)}° on ${w.closestDateIso}${w.hasRetrogradePass ? ', Rx' : ''})`,
                          )
                          .join(' · ')}
                      </span>
                    ) : act.crossingSpan ? (
                      <span>
                        <strong className="text-[var(--text-primary)]">Sign/Nakshatra Span:</strong>{' '}
                        <span className="font-mono">
                          {act.crossingSpan.startDateIso} → {act.crossingSpan.endDateIso}
                        </span>{' '}
                        (wide orb; does not cross ±3° peak core)
                      </span>
                    ) : null}
                  </div>

                  {act.peakWindows.length > 0 && act.peakWindows[0].closestDateIso !== transitDate && (
                    <button
                      type="button"
                      onClick={() => onSelectTransitDate(act.peakWindows[0].closestDateIso)}
                      className="px-2 py-0.5 rounded-lg text-[11px] font-medium border border-[var(--accent-border)] bg-[var(--bg-surface)] text-[var(--accent-primary)] hover:bg-[var(--accent-wash)] whitespace-nowrap"
                    >
                      Inspect Peak ({act.peakWindows[0].closestDateIso})
                    </button>
                  )}
                </div>
              )}

              {/* Concise Structured Multi-Layer Breakdown (Gated in Simple mode) */}
              <div className="border-t border-b border-[var(--border-faint)] py-2.5 space-y-2.5">
                <button
                  type="button"
                  aria-expanded={showLayers}
                  onClick={() => setShowLayers((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      showLayers ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                  {showLayers ? 'Hide 7-Layer Proof Breakdown' : 'Show 7-Layer Proof Breakdown'}
                </button>
                {showLayers && (
                  <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-2 text-[11px]">
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-[var(--text-muted)] text-[10px]">
                    1. D-1 Natal Promise &amp; Link
                  </dt>
                  <dd className="text-[var(--text-primary)] mt-0.5 leading-snug">
                    {act.layers.d1NatalPromise}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-[var(--text-muted)] text-[10px]">
                    2. Natural vs. Functional Nature
                  </dt>
                  <dd className="text-[var(--text-primary)] mt-0.5 leading-snug">
                    {act.layers.naturalVsFunctional}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-[var(--text-muted)] text-[10px]">
                    3. Shadbala, Vimshopaka &amp; Avasthas
                  </dt>
                  <dd className="text-[var(--text-primary)] mt-0.5 leading-snug">
                    {act.layers.strengthAndAvastha}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-[var(--text-muted)] text-[10px]">
                    4. Divisional Support (D-9 &amp; Relevant Varga)
                  </dt>
                  <dd className="text-[var(--text-primary)] mt-0.5 leading-snug">
                    {act.layers.divisionalSupport}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-[var(--text-muted)] text-[10px]">
                    5. Ashtakavarga &amp; Gochara / Vedha
                  </dt>
                  <dd className="text-[var(--text-primary)] mt-0.5 leading-snug">
                    {act.layers.ashtakavargaAndGochara}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-[var(--text-muted)] text-[10px]">
                    6. Navatara, Sensitive Zones &amp; Fixed Points
                  </dt>
                  <dd className="text-[var(--text-primary)] mt-0.5 leading-snug">
                    {act.layers.taraAndSensitivePoints}
                  </dd>
                </div>
                <div className="md:col-span-2">
                  <dt className="font-semibold uppercase tracking-wide text-[var(--text-muted)] text-[10px]">
                    7. KP 3-Tier Stellar &amp; MD–AD Geometry
                  </dt>
                  <dd className="text-[var(--text-primary)] mt-0.5 leading-snug">
                    {act.layers.kpAndDashaAlignment}
                  </dd>
                </div>
                  </dl>
                )}
              </div>

              {/* Explicit Cross-Layer Tension Reconciliation */}
              {act.tensionReconciliations.length > 0 && (
                <div className="bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] rounded-xl px-3.5 py-2.5 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--tone-warning)]">
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    Reconciling Cross-Layer Tensions (Breakthrough vs. Cost)
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)] leading-relaxed">
                    {act.tensionReconciliations.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Distinct Narrative Interpretation (No Duplicate Copy) */}
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Timing Amplifier Synthesis
                </div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  {act.narrativeInterpretation}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
