import React, { useState } from 'react';
import type { PlanetId, ZodiacSpecialPointsBundle } from '../../shared/types';
import { SPECIAL_NAKSHATRA_TRANSIT_MATRIX } from '../../engine/zodiacSpecialPoints';

interface SpecialNakshatrasSectionProps {
  zsp: ZodiacSpecialPointsBundle;
  janmaNakshatraName: string;
  renderTargetLink: (target: PlanetId | 'Lagna') => React.ReactNode;
}

export const SpecialNakshatrasSection: React.FC<SpecialNakshatrasSectionProps> = ({
  zsp,
  janmaNakshatraName,
  renderTargetLink,
}) => {
  const [showSpecialNakMatrix, setShowSpecialNakMatrix] = useState(false);

  return (
    <section
      aria-labelledby="special-nakshatras-heading"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3
            id="special-nakshatras-heading"
            className="font-display text-xl font-semibold text-[var(--text-primary)]"
          >
            Special Nakshatras (Counted from Natal Moon — {janmaNakshatraName})
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-[82ch] leading-relaxed">
            Classical Phaladeepika &amp; Sarvatobhadra Chakra lunar switches (13°20′ each). Slow
            movers set the theme, fast movers pin down exact dates, active Dasha lords multiply the
            impact, and Ashtakavarga BAV (4+ bindus) filters strength.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSpecialNakMatrix((v) => !v)}
          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors whitespace-nowrap shrink-0"
        >
          {showSpecialNakMatrix
            ? 'Hide Planet-by-Planet Transit Matrix'
            : 'Show Planet-by-Planet Transit Matrix'}
        </button>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="sm:hidden divide-y divide-[var(--border-faint)]">
        {zsp.specialNakshatras.map((sn) => (
          <div key={sn.countFromMoon} className="p-4 space-y-1.5 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`font-semibold ${
                  sn.tone === 'Supportive'
                    ? 'text-[var(--tone-positive)]'
                    : sn.tone === 'Watchful'
                      ? 'text-[var(--tone-danger)]'
                      : 'text-[var(--accent-primary)]'
                }`}
              >
                {sn.title}
              </span>
              <span className="font-medium text-[var(--text-primary)]">{sn.nakshatraName}</span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {sn.signSpan} · Lord: {sn.nakshatraLord} · {sn.signFromMoonLabel}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">{sn.taraPositionNote}</div>
            <p className="text-[var(--text-body)] leading-relaxed">{sn.significance}</p>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{sn.transitRule}</p>
            {(sn.hasLagna || sn.natalPlanets.length > 0) && (
              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-[var(--text-muted)]">Natal here:</span>
                {sn.hasLagna && renderTargetLink('Lagna')}
                {sn.natalPlanets.map((pid) => (
                  <React.Fragment key={pid}>{renderTargetLink(pid)}</React.Fragment>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Archival Table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-2.5 px-3">Special Star &amp; Tara Position</th>
              <th className="py-2.5 px-2.5 whitespace-nowrap">Nakshatra &amp; Ruler</th>
              <th className="py-2.5 px-2.5 whitespace-nowrap">Zodiac Span &amp; Moon House</th>
              <th className="py-2.5 px-2.5 whitespace-nowrap">Natal Occupants</th>
              <th className="py-2.5 px-3 min-w-[220px]">Significance &amp; Transit Trigger</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-faint)]">
            {zsp.specialNakshatras.map((sn) => (
              <tr
                key={sn.countFromMoon}
                className="hover:bg-[var(--bg-elevated)]/70 transition-colors"
              >
                <td className="py-3 px-3 align-top">
                  <div
                    className={`font-semibold whitespace-nowrap ${
                      sn.tone === 'Supportive'
                        ? 'text-[var(--tone-positive)]'
                        : sn.tone === 'Watchful'
                          ? 'text-[var(--tone-danger)]'
                          : 'text-[var(--accent-primary)]'
                    }`}
                  >
                    {sn.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5 max-w-[190px] leading-snug">
                    {sn.taraPositionNote}
                  </div>
                </td>
                <td className="py-3 px-2.5 align-top whitespace-nowrap">
                  <div className="font-medium text-[var(--text-primary)]">{sn.nakshatraName}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Lord: {sn.nakshatraLord}</div>
                </td>
                <td className="py-3 px-2.5 align-top whitespace-nowrap">
                  <div className="font-mono tabular-nums text-[11px] text-[var(--text-primary)]">
                    {sn.signSpan}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {sn.signFromMoonLabel}
                  </div>
                </td>
                <td className="py-3 px-2.5 align-top">
                  {sn.hasLagna || sn.natalPlanets.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {sn.hasLagna && renderTargetLink('Lagna')}
                      {sn.natalPlanets.map((pid) => (
                        <React.Fragment key={pid}>{renderTargetLink(pid)}</React.Fragment>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[var(--text-muted)]">Unoccupied</span>
                  )}
                </td>
                <td className="py-3 px-3 align-top text-[var(--text-body)] leading-relaxed">
                  <p>{sn.significance}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">{sn.transitRule}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Practical Timing Rules Strip */}
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3.5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div>
          <div className="font-semibold text-[var(--text-primary)]">
            Slow Movers Set the Stage, Fast Movers Set the Date
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
            Saturn (~1 yr), Rahu/Ketu (~8 mo), and Jupiter (~4–5 mo) define the theme; Sun, Mars,
            Mercury, and Venus (10–20 days) act as exact date-triggers.
          </p>
        </div>
        <div>
          <div className="font-semibold text-[var(--text-primary)]">
            Active Dasha Lord Multiplier
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
            When your active Mahadasha or Antardasha lord transits one of these six stars, results
            multiply—especially on the 10th (Karma), 22nd (Vainashika), and 27th (Abhisheka).
          </p>
        </div>
        <div>
          <div className="font-semibold text-[var(--text-primary)]">
            Filter with Ashtakavarga (4+ BAV)
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
            Malefics in the 16th, 22nd, or 25th cause far less damage with 4+ BAV bindus; benefics
            in the 10th, 18th, or 27th deliver fullest results when backed by 4+ bindus.
          </p>
        </div>
      </div>

      {showSpecialNakMatrix && (
        <div className="border-t border-[var(--border-subtle)] p-5 bg-[var(--bg-subtle)] space-y-3">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            Planet-by-Planet Transit Effects Across Your 6 Special Nakshatras (Phaladeepika &amp;
            Sarvatobhadra Chakra)
          </div>
          <div className="md:hidden text-[10px] font-mono text-[var(--text-muted)] text-right -mb-1">
            Swipe table →
          </div>
          <div className="overflow-x-auto sticky-first-col bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl">
            <table className="w-full min-w-[960px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 px-3 font-medium whitespace-nowrap">Special Star</th>
                  <th className="py-2 px-2.5 font-medium">Jupiter</th>
                  <th className="py-2 px-2.5 font-medium">Saturn</th>
                  <th className="py-2 px-2.5 font-medium">Rahu / Ketu</th>
                  <th className="py-2 px-2.5 font-medium">Sun / Mars</th>
                  <th className="py-2 px-2.5 font-medium">Venus / Mercury</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {zsp.specialNakshatras.map((sn) => {
                  const m = SPECIAL_NAKSHATRA_TRANSIT_MATRIX[sn.countFromMoon];
                  return (
                    <tr key={`mat-${sn.countFromMoon}`} className="align-top">
                      <td className="py-2.5 px-3 whitespace-nowrap bg-[var(--bg-subtle)]/60">
                        <div className="font-semibold text-[var(--text-primary)]">{sn.title}</div>
                        <div className="text-[var(--text-muted)]">{sn.nakshatraName}</div>
                      </td>
                      <td className="py-2.5 px-2.5 text-[var(--text-body)] leading-relaxed">
                        {m.Jupiter.effect}
                      </td>
                      <td className="py-2.5 px-2.5 text-[var(--text-body)] leading-relaxed">
                        {m.Saturn.effect}
                      </td>
                      <td className="py-2.5 px-2.5 text-[var(--text-body)] leading-relaxed space-y-1">
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">Rahu:</span>{' '}
                          {m.Rahu.effect}
                        </div>
                        {m.Ketu.effect !== m.Rahu.effect && (
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">Ketu:</span>{' '}
                            {m.Ketu.effect}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-[var(--text-body)] leading-relaxed">
                        {m.Mars.effect}
                      </td>
                      <td className="py-2.5 px-2.5 text-[var(--text-body)] leading-relaxed">
                        {m.Venus.effect}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
