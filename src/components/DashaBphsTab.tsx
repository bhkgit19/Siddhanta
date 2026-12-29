import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { DashaBphsAnalysis, DashaBphsLordProfile } from '../shared/types';
import { useExperienceMode } from '../utils/experienceMode';

interface DashaBphsTabProps {
  bphs: DashaBphsAnalysis;
  transitDate: string;
}

function functionalBadgeClasses(nature: DashaBphsLordProfile['functionalNature']): string {
  switch (nature) {
    case 'Yogakaraka':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Functional Benefic':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Neutral / Mixed':
      return 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]';
    case 'Functional Malefic':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    case 'Maraka / Vigilance Lord':
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

function geometryToneClasses(tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution'): string {
  switch (tone) {
    case 'Favorable':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Productive':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Mixed':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    case 'Caution':
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

export const DashaBphsTab: React.FC<DashaBphsTabProps> = ({ bphs, transitDate }) => {
  const { isPro } = useExperienceMode();
  const [showKakshya, setShowKakshya] = useState<boolean>(isPro);
  useEffect(() => {
    setShowKakshya(isPro);
  }, [isPro]);

  return (
    <div className="space-y-6">
      {/* Classical Summary & Lagna Functional Lordship Overview (BPHS Vol 1 Ch. 34) */}
      <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Parashari Classical Synthesis — {bphs.lagnaSignName} Lagna
          </h4>
          {isPro && (
            <span className="text-[11px] font-mono text-[var(--accent-primary)]">
              BPHS Vol. 1 &amp; Vol. 2 (G.C. Sharma) · Score Impact:{' '}
              {bphs.bphsScoreDelta >= 0 ? `+${bphs.bphsScoreDelta}` : bphs.bphsScoreDelta}
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--text-primary)] leading-relaxed">{bphs.summary}</p>
        <p className="text-[11px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-subtle)]">
          <strong className="text-[var(--text-primary)]">Lagna Functional Map (Vol. 1, Ch. 34):</strong>{' '}
          {bphs.lagnaFunctionalOverview}
        </p>
      </div>

      {/* Active Dasha Lords: Functional Nature, Dignity, D-9, Shadbala & Avasthas (Vol 1 Ch. 34 & 45) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Active Lord Capacity, Avasthas &amp; Shadbala (BPHS Vol. 1 Ch. 34 &amp; Ch. 45)
          </h4>
          <span className="text-[11px] text-[var(--text-muted)]">
            Baladi · Jagradadi · Deeptadi · Lajjitadi · Navamsha
          </span>
        </div>

        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-3 ${
            bphs.lordProfiles.length >= 4 ? 'xl:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          {bphs.lordProfiles.map((prof) => (
            <article
              key={`${prof.role}-${prof.lord}`}
              className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-xl p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    {prof.role} Lord
                  </div>
                  <h5 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {prof.lord}{' '}
                    <span className="text-xs font-mono font-normal text-[var(--text-muted)]">
                      ({prof.natalSignName} · H{prof.natalHouse})
                    </span>
                  </h5>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${functionalBadgeClasses(
                    prof.functionalNature,
                  )}`}
                >
                  {prof.functionalNature}
                </span>
              </div>

              <p className="text-xs text-[var(--text-primary)] leading-relaxed">{prof.functionalReason}</p>

              <div className="grid grid-cols-2 gap-2 bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-lg p-2.5 text-[11px]">
                <div>
                  <div className="text-[var(--text-muted)]">Delivery Capacity</div>
                  <div className="font-mono font-semibold text-[var(--accent-primary)]">
                    {prof.deliveryStrengthScore}/100
                  </div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)]">Dignity / D-9</div>
                  <div className="font-medium text-[var(--text-primary)]">
                    {prof.dignity} · {prof.d9Summary}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)]">Baladi Avastha</div>
                  <div className="font-medium text-[var(--text-primary)]">
                    {prof.baladi} ({prof.baladiYieldPct}%)
                  </div>
                </div>
                {isPro && (
                  <>
                    <div>
                      <div className="text-[var(--text-muted)]">Shadbala</div>
                      <div className="font-mono text-[var(--text-primary)]">
                        {prof.shadbalaRupas !== null
                          ? `${prof.shadbalaRupas}R (${prof.shadbalaRatio}×)`
                          : 'Shadow Graha'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[var(--text-muted)]">Jagradadi / Deeptadi</div>
                      <div
                        className="text-[var(--text-primary)]"
                        title={`${prof.jagradadi} · ${prof.deeptadi}`}
                      >
                        <span
                          title={prof.jagradadi}
                          className="cursor-help underline decoration-dotted decoration-[var(--border-default)]"
                        >
                          {prof.jagradadi.split(' ')[0]}
                        </span>{' '}
                        ·{' '}
                        <span
                          title={prof.deeptadi}
                          className="cursor-help underline decoration-dotted decoration-[var(--border-default)]"
                        >
                          {prof.deeptadi.split(' ')[0]}
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[var(--text-muted)]">Lajjitadi Mood</div>
                      <div
                        className="text-[var(--text-primary)] cursor-help underline decoration-dotted decoration-[var(--border-default)]"
                        title={prof.lajjitadi}
                      >
                        {prof.lajjitadi.split(' ')[0]}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{prof.deliveryNote}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Paka Lagna, Mutual MD-AD-PD Geometry & Triggered BPHS Yogas (Vol 2 Ch. 47-60 & Vol 1 Ch. 35-42) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-xl p-4 space-y-3">
          <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
            MD–AD–PD–SD Mutual Geometry &amp; Paka Lagna (BPHS Vol. 2, Ch. 47–60)
          </h4>
          <p className="text-xs text-[var(--text-primary)] bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-lg p-3 leading-relaxed">
            {bphs.pakaBhogaNote}
          </p>

          {bphs.mutualGeometries.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Select an Antardasha, Pratyantardasha, or Sukshma Dasha sub-period to inspect mutual
              MD→AD, AD→PD, and PD→SD angular placement (5/9, 4/10, 3/11, 2/12, 6/8) and Panchadha
              Maitri.
            </p>
          ) : (
            <div className="space-y-2.5">
              {bphs.mutualGeometries.map((g) => (
                <div key={g.pairLabel} className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] rounded-lg p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{g.pairLabel}</span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold border ${geometryToneClasses(
                        g.tone,
                      )}`}
                    >
                      {g.axisName}
                    </span>
                  </div>
                  {isPro && (
                    <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                      Sign Distance: {g.signDistance}th · Panchadha Maitri: {g.panchadhaRelationship}
                    </div>
                  )}
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">{g.interpretation}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-xl p-4 space-y-3">
          <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Natal BPHS Yogas Awakened by Active Lords (Vol. 1, Ch. 35–42)
          </h4>
          {bphs.triggeredYogas.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No major classical Raja, Dhana, or Pancha Mahapurusha yogas are directly formed by the
              active lords alone — results follow house lordship, Avastha strength, and Ashtakavarga
              transits.
            </p>
          ) : (
            <div className="space-y-2">
              {bphs.triggeredYogas.map((y) => (
                <div key={y.name} className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] rounded-lg p-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{y.name}</span>
                    <span className="text-[10px] font-mono text-[var(--tone-positive)] bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] px-1.5 py-0.5">
                      {y.category} · {y.involvedPlanets.join(' + ')}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">{y.description}</p>
                  {isPro && <div className="text-[10px] text-[var(--text-muted)]">{y.citation}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Ashtakavarga Kakshya Timing & Delivery Verdicts (BPHS Vol 2 Ch. 66-72) */}
      <div className="space-y-2.5">
        <button
          type="button"
          aria-expanded={showKakshya}
          onClick={() => setShowKakshya((v) => !v)}
          className="w-full flex flex-wrap items-center justify-between gap-2 text-left group"
        >
          <div>
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
              Ashtakavarga Kakshya Timing &amp; Verdicts ({transitDate})
            </h4>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              3°45′ Kakshya micro-timing &amp; delivery verdicts for the 7 classical planets (see Live
              Gochara Transits above for degrees, Nakshatra, KP lords, and Vedha).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isPro && (
              <span className="text-[11px] text-[var(--text-muted)]">
                BPHS Vol. 2, Ch. 66–72 · BAV ≥5 Strong · SAV ≥28 High Capacity
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 text-[var(--text-muted)] transition-transform duration-150 ${
                showKakshya ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </div>
        </button>

        {showKakshya && (
          <>

        {/* Mobile Stacked Cards (< md) */}
        <div className="md:hidden space-y-2.5">
          {bphs.ashtakavargaTransits.map((row) => (
            <article
              key={`km-${row.planet}`}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-1.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{row.planet}</span>
                  <div className="font-mono text-[11px] text-[var(--text-muted)]">
                    {row.transitSignName} (H{row.houseFromLagna}) · BAV {row.bavBindus}/8 · SAV {row.savBindus}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border shrink-0 ${
                    row.verdict === 'Strong Delivery'
                      ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                      : row.verdict === 'Cautious / Low Bindu'
                        ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                        : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                  }`}
                >
                  {row.verdict}
                </span>
              </div>
              <div className="text-[11px]">
                Kakshya <span className="font-mono text-[var(--text-primary)]">{row.kakshyaLord}</span>{' '}
                · {row.kakshyaBinduPresent ? 'Bindu Present' : 'Empty Kakshya'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">{row.note}</div>
            </article>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2 px-3">Transit Planet</th>
                <th className="py-2 px-3">Sign &amp; House</th>
                <th className="py-2 px-3 text-center">BAV (0–8)</th>
                <th className="py-2 px-3 text-center">SAV</th>
                <th className="py-2 px-3">Kakshya Lord &amp; Bindu</th>
                <th className="py-2 px-3">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {bphs.ashtakavargaTransits.map((row) => (
                <tr key={row.planet} className="align-top hover:bg-[var(--bg-elevated)]">
                  <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {row.planet}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[var(--text-primary)] whitespace-nowrap">
                    {row.transitSignName} (H{row.houseFromLagna})
                  </td>
                  <td className="py-2.5 px-3 font-mono text-center font-semibold text-[var(--accent-primary)]">
                    {row.bavBindus}/8
                  </td>
                  <td className="py-2.5 px-3 font-mono text-center text-[var(--text-primary)]">
                    {row.savBindus}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="font-mono text-[var(--text-primary)]">{row.kakshyaLord}</span>{' '}
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 border ${
                        row.kakshyaBinduPresent
                          ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                      }`}
                    >
                      {row.kakshyaBinduPresent ? 'Bindu Present' : 'Empty Kakshya'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-semibold border ${
                        row.verdict === 'Strong Delivery'
                          ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                          : row.verdict === 'Cautious / Low Bindu'
                            ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                            : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                      }`}
                    >
                      {row.verdict}
                    </span>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">{row.note}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
