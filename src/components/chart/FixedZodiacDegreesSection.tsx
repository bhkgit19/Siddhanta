import React, { useState } from 'react';
import type { FixedZodiacPointType, PlanetId, ZodiacSpecialPointsBundle } from '../../shared/types';
import { MRITYU_BHAGA_TABLE, PUSHKARA_BHAGA_DEGREES } from '../../engine/zodiacSpecialPoints';
import { SIGNS } from '../../engine/parashari';

const FIXED_SEGMENT_CARDS: Array<{
  type: FixedZodiacPointType;
  eyebrow: string;
  title: string;
  ruleSummary: string;
  toneText: string;
}> = [
  {
    type: 'Pushkara Navamsha',
    eyebrow: '24 Fixed Navamshas (2 per Sign)',
    title: 'Pushkara Navamsha',
    ruleSummary:
      'Zones of inherent nourishment and grace. A planet here—even if debilitated—tends to protect, heal, and deliver steady growth during its Dasha.',
    toneText: 'text-[var(--tone-positive)]',
  },
  {
    type: 'Pushkara Bhaga',
    eyebrow: '1 Exact Degree per Sign (±1° Orb)',
    title: 'Pushkara Bhaga',
    ruleSummary:
      'Even more potent than Pushkara Navamsha (e.g., 21° Aries, 14° Taurus, 18° Gemini). Any planet or Lagna within 1° gains immense resilience and fortune.',
    toneText: 'text-[var(--tone-positive)]',
  },
  {
    type: 'Mrityu Bhaga',
    eyebrow: 'Fatal / Vulnerability Degrees (±1° Orb)',
    title: 'Mrityu Bhaga',
    ruleSummary:
      'Specific degrees assigned per sign to each planet and Lagna. A planet here loses its capacity to protect its significations and becomes vulnerable to sudden crises, health flare-ups, or accidents during its Dasha or harsh malefic transits.',
    toneText: 'text-[var(--tone-danger)]',
  },
  {
    type: 'Gandanta',
    eyebrow: 'Water–Fire Junctions (3°20′ Edge)',
    title: 'Gandanta (Karmic Knots)',
    ruleSummary:
      'Last 3°20′ of Cancer, Scorpio, Pisces and first 3°20′ of Leo, Sagittarius, Aries. Signals unresolved karmic knots, intense life transitions, and high volatility—especially in early life or during its Dasha.',
    toneText: 'text-[var(--tone-warning)]',
  },
  {
    type: 'Vargottama',
    eyebrow: 'Same Sign in D-1 & D-9',
    title: 'Vargottama Navamsha',
    ruleSummary:
      '1st Navamsha of Movable signs, 5th of Fixed signs, and 9th of Dual signs. Stabilizes a planet’s promise and confers strength comparable to occupying its own sign.',
    toneText: 'text-[var(--accent-primary)]',
  },
];

interface FixedZodiacDegreesSectionProps {
  zsp: ZodiacSpecialPointsBundle;
  renderTargetLink: (target: PlanetId | 'Lagna') => React.ReactNode;
}

export const FixedZodiacDegreesSection: React.FC<FixedZodiacDegreesSectionProps> = ({
  zsp,
  renderTargetLink,
}) => {
  const [showDegreeRefTable, setShowDegreeRefTable] = useState(false);

  return (
    <section
      aria-labelledby="fixed-zodiac-heading"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3
            id="fixed-zodiac-heading"
            className="font-display text-xl font-semibold text-[var(--text-primary)]"
          >
            Fixed Zodiacal Degrees &amp; Segments
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-[82ch] leading-relaxed">
            Unlike counted Navamshas, these zones are fixed in the sidereal zodiac regardless of
            your Lagna or Moon. Planets placed here natally—or transiting through them during
            active Dashas—carry amplified protective or vulnerable weight.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowDegreeRefTable((v) => !v)}
          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors whitespace-nowrap shrink-0"
        >
          {showDegreeRefTable
            ? 'Hide Classical Degree Table'
            : 'Show Pushkara & Mrityu Bhaga Table'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 bg-[var(--border-subtle)] gap-px">
        {FIXED_SEGMENT_CARDS.map((card) => {
          const hits = zsp.fixedZodiacHits.filter((h) => h.pointType === card.type);
          return (
            <article
              key={card.type}
              className="bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-3">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">{card.eyebrow}</div>
                  <h4 className={`font-display text-lg font-semibold ${card.toneText}`}>
                    {card.title}
                  </h4>
                </div>

                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{card.ruleSummary}</p>

                <div className="border-t border-[var(--border-faint)] pt-3 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Natal Placements in This Chart ({hits.length})
                  </div>
                  {hits.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">
                      No natal planet or Lagna falls in {card.title} (still monitored during live
                      transits in Dasha Predictions).
                    </p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {hits.map((hit, idx) => (
                        <li
                          key={`${hit.pointType}-${hit.target}-${idx}`}
                          className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-lg p-2.5 space-y-0.5"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span>{renderTargetLink(hit.target)}</span>
                            <span className="font-mono tabular-nums text-[11px] text-[var(--text-primary)]">
                              {hit.signName} {hit.degreeFormatted}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                            {hit.subLabel}
                          </div>
                          <p className="text-[11px] text-[var(--text-body)] leading-relaxed pt-0.5">
                            {hit.plainEnglishNote}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        <article className="bg-[var(--bg-subtle)] p-5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Natal Fixed-Degree Audit
              </div>
              <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Chart Resilience Balance
              </h4>
            </div>
            <dl className="divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)] text-xs">
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Pushkara Navamsha</dt>
                <dd className="font-medium text-[var(--tone-positive)] text-right">
                  {zsp.pushkaraNavamshaTargets.length > 0
                    ? zsp.pushkaraNavamshaTargets.join(', ')
                    : 'None'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Pushkara Bhaga (±1°)</dt>
                <dd className="font-medium text-[var(--tone-positive)] text-right">
                  {zsp.pushkaraBhagaTargets.length > 0
                    ? zsp.pushkaraBhagaTargets.join(', ')
                    : 'None'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Vargottama (D-1 = D-9)</dt>
                <dd className="font-medium text-[var(--accent-primary)] text-right">
                  {zsp.vargottamaTargets.length > 0 ? zsp.vargottamaTargets.join(', ') : 'None'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Mrityu Bhaga (±1°)</dt>
                <dd className="font-medium text-[var(--tone-danger)] text-right">
                  {zsp.mrityuBhagaTargets.length > 0 ? zsp.mrityuBhagaTargets.join(', ') : 'None'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Gandanta (3°20′ Edge)</dt>
                <dd className="font-medium text-[var(--tone-warning)] text-right">
                  {zsp.gandantaTargets.length > 0 ? zsp.gandantaTargets.join(', ') : 'None'}
                </dd>
              </div>
            </dl>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              All five fixed-degree audits are checked both natally (on active Dasha lords) and
              dynamically (on live transit dates) across General, KP, and Dasha Predictions.
            </p>
          </div>
        </article>
      </div>

      {showDegreeRefTable && (
        <div className="border-t border-[var(--border-subtle)] p-5 bg-[var(--bg-subtle)] space-y-3">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            Classical Reference Table — Pushkara Bhaga &amp; Mrityu Bhaga Exact Degrees (Aries →
            Pisces, ±1° Orb)
          </div>
          <div className="md:hidden text-[10px] font-mono text-[var(--text-muted)] text-right -mb-1">
            Swipe table →
          </div>
          <div className="overflow-x-auto sticky-first-col bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl">
            <table className="w-full min-w-[760px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 px-2.5 font-medium">Point</th>
                  {SIGNS.map((s) => (
                    <th key={s.index} className="py-2 px-2 font-medium text-center">
                      {s.english.slice(0, 3)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
                <tr className="bg-[var(--tone-positive-bg)]">
                  <td className="py-1.5 px-2.5 font-sans font-semibold text-[var(--tone-positive)]">
                    Pushkara Bhaga
                  </td>
                  {PUSHKARA_BHAGA_DEGREES.map((deg, idx) => (
                    <td
                      key={idx}
                      className="py-1.5 px-2 text-center text-[var(--tone-positive)] font-medium"
                    >
                      {deg}°
                    </td>
                  ))}
                </tr>
                {(Object.keys(MRITYU_BHAGA_TABLE) as Array<PlanetId | 'Lagna'>).map((body) => (
                  <tr key={body}>
                    <td className="py-1.5 px-2.5 font-sans font-medium text-[var(--text-primary)]">
                      MB · {body}
                    </td>
                    {MRITYU_BHAGA_TABLE[body].map((deg, idx) => (
                      <td key={idx} className="py-1.5 px-2 text-center text-[var(--text-muted)]">
                        {deg}°
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
