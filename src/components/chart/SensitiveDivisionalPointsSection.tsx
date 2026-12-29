import React, { useState } from 'react';
import type {
  PlanetId,
  SensitiveDivisionalPoint,
  TaraAndSensitivePointsResult,
  VargaId,
} from '../../shared/types';
import { describeDivisionalBandNakshatra } from '../../engine/sensitivePoints';

interface SensitiveDivisionalPointsSectionProps {
  sp: TaraAndSensitivePointsResult;
  selectedPlanet: PlanetId | null;
  onSelectPlanet: (planet: PlanetId | null) => void;
  onSelectVarga: (vargaId: VargaId) => void;
}

function toneTextClass(tone: SensitiveDivisionalPoint['tone']): string {
  switch (tone) {
    case 'Dharmic / Turning Point':
      return 'text-[var(--tone-positive)]';
    case 'Mirror / Partnership & Vitality':
      return 'text-[var(--accent-primary)]';
    case 'Karmic Closure / Exit':
      return 'text-[var(--tone-warning)]';
    default:
      return 'text-[var(--tone-danger)]';
  }
}

export const SensitiveDivisionalPointsSection: React.FC<SensitiveDivisionalPointsSectionProps> = ({
  sp,
  selectedPlanet,
  onSelectPlanet,
  onSelectVarga,
}) => {
  const [showSecondaryRefs, setShowSecondaryRefs] = useState(false);

  const sensitiveCards: Array<{
    primary: SensitiveDivisionalPoint;
    secondary: SensitiveDivisionalPoint;
    eyebrow: string;
    formulaHint: string;
  }> = [
    {
      primary: sp.drekkana22FromLagna,
      secondary: sp.drekkana22FromMoon,
      eyebrow: '22nd Dreshkan · Khara Point',
      formulaHint: '+210° (8th sign, same 10° decanate · 8th house in D-3)',
    },
    {
      primary: sp.navamsha55FromLagna,
      secondary: sp.navamsha55FromMoon,
      eyebrow: '55th Navamsha · Mirror & Maraka',
      formulaHint: '+180° (7th sign in D-1 · 7th sign in D-9 double-opposition)',
    },
    {
      primary: sp.navamsha64FromMoon,
      secondary: sp.navamsha64FromLagna,
      eyebrow: '64th Navamsha · Chatusshashthi',
      formulaHint: '+210° (8th sign, same 3°20′ pada · 4th sign in D-9)',
    },
    {
      primary: sp.navamsha73FromLagna,
      secondary: sp.navamsha73FromMoon,
      eyebrow: '73rd Navamsha · Bhagyodaya Point',
      formulaHint: '+240° (9th sign, same 3°20′ pada · 1st Return sign in D-9)',
    },
    {
      primary: sp.navamsha88FromMoon,
      secondary: sp.navamsha88FromLagna,
      eyebrow: '88th Navamsha · Vainashika Peak',
      formulaHint: '+290° (4th pada of 22nd Nakshatra · D-1 10th/11th · D-9 4th)',
    },
    {
      primary: sp.navamsha108FromLagna,
      secondary: sp.navamsha108FromMoon,
      eyebrow: '108th Navamsha · Karmic Closure',
      formulaHint: '+356°40′ (last pada before return · always 12th sign in D-9)',
    },
  ];

  return (
    <section
      aria-labelledby="sensitive-divisional-heading"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3
            id="sensitive-divisional-heading"
            className="font-display text-xl font-semibold text-[var(--text-primary)]"
          >
            22nd Drekkana &amp; Sensitive Navamshas (55th · 64th · 73rd · 88th · 108th)
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-[82ch] leading-relaxed">
            Classical divisional karmic pressure points and Bhagyodaya triggers calculated from your
            Ascendant and Moon. These exact degree bands, ruling planets, and Ashtakavarga BAV
            filters are woven directly into your Divisional, KP, and Dasha predictions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSecondaryRefs((v) => !v)}
          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors whitespace-nowrap shrink-0"
        >
          {showSecondaryRefs ? 'Hide Secondary Cross-Checks' : 'Show Lagna & Moon Cross-Checks'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 bg-[var(--border-subtle)] gap-px">
        {sensitiveCards.map(({ primary, secondary, eyebrow, formulaHint }) => {
          const isPrimaryLordSel = selectedPlanet === primary.primaryLord;
          const primaryNak = primary.nakshatraPadaLabel
            ? {
                nakshatraPadaLabel: primary.nakshatraPadaLabel,
                nakshatraBandSpanLabel: primary.nakshatraBandSpanLabel,
              }
            : describeDivisionalBandNakshatra(
                primary.divisionalChart,
                primary.bandStartLon,
                primary.bandEndLon,
              );
          const secondaryNak = secondary.nakshatraPadaLabel
            ? {
                nakshatraPadaLabel: secondary.nakshatraPadaLabel,
                nakshatraBandSpanLabel: secondary.nakshatraBandSpanLabel,
              }
            : describeDivisionalBandNakshatra(
                secondary.divisionalChart,
                secondary.bandStartLon,
                secondary.bandEndLon,
              );
          return (
            <article
              key={primary.id}
              className="bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2">
                    <span>{eyebrow}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-medium ${toneTextClass(primary.tone)}`}>
                      {primary.tone}
                    </span>
                  </div>
                  <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {primary.name}{' '}
                    <span className="text-sm font-normal text-[var(--text-muted)]">
                      (from {primary.referenceBasis})
                    </span>
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)]">{formulaHint}</p>
                </div>

                <dl className="border-t border-b border-[var(--border-faint)] divide-y divide-[var(--border-faint)] text-xs">
                  <div className="py-2 flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-muted)]">Zodiac Band (D-1)</dt>
                    <dd className="font-mono tabular-nums text-[var(--text-primary)] text-right font-medium">
                      {primary.zodiacSignName} {primary.degreeBandFormatted}
                    </dd>
                  </div>
                  <div className="py-2 flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-muted)]">Nakshatra &amp; Pada</dt>
                    <dd className="text-[var(--text-primary)] text-right font-medium">
                      <div>{primaryNak.nakshatraPadaLabel}</div>
                      {primaryNak.nakshatraBandSpanLabel && (
                        <div className="text-[11px] font-normal text-[var(--text-muted)]">
                          10° Span: {primaryNak.nakshatraBandSpanLabel}
                        </div>
                      )}
                    </dd>
                  </div>
                  <div className="py-2 flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-muted)]">
                      {primary.divisionalChart} Sign &amp; House
                    </dt>
                    <dd className="text-[var(--text-primary)] text-right font-medium">
                      {primary.divisionalSignName}{' '}
                      <span className="font-mono tabular-nums text-[var(--text-muted)] font-normal">
                        (H{primary.divisionalHouseFromRef} from {primary.referenceBasis})
                      </span>
                    </dd>
                  </div>
                  <div className="py-2 flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-muted)]">
                      {primary.id === 'navamsha_73' ? 'D-9 Return Lord' : 'Ruling Lord'}
                    </dt>
                    <dd className="text-right">
                      <button
                        type="button"
                        onClick={() => onSelectPlanet(isPrimaryLordSel ? null : primary.primaryLord)}
                        className={`font-semibold underline-offset-2 hover:underline ${
                          isPrimaryLordSel ? 'text-[var(--tone-danger)]' : 'text-[var(--accent-primary)]'
                        }`}
                      >
                        {primary.primaryLord}
                      </button>
                      <span className="text-[var(--text-muted)] ml-1.5">
                        H{primary.primaryLordHouse} · {primary.primaryLordDignity}
                      </span>
                    </dd>
                  </div>
                  {primary.id === 'navamsha_73' && (
                    <div className="py-2 flex items-baseline justify-between gap-3">
                      <dt className="text-[var(--text-muted)]">9th-House Rashi Lord</dt>
                      <dd className="text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onSelectPlanet(
                              selectedPlanet === primary.rashiLord ? null : primary.rashiLord,
                            )
                          }
                          className={`font-semibold underline-offset-2 hover:underline ${
                            selectedPlanet === primary.rashiLord
                              ? 'text-[var(--tone-danger)]'
                              : 'text-[var(--accent-primary)]'
                          }`}
                        >
                          {primary.rashiLord}
                        </button>
                        <span className="text-[var(--text-muted)] ml-1.5">
                          H{primary.rashiLordHouse} · {primary.rashiLordDignity}
                        </span>
                      </dd>
                    </div>
                  )}
                  <div className="py-2 flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-muted)]">Natal Planets Here</dt>
                    <dd className="text-right text-[var(--text-primary)]">
                      {primary.planetsInExactBand.length > 0 ? (
                        <span className="font-medium text-[var(--tone-danger)]">
                          Exact band: {primary.planetsInExactBand.join(', ')}
                        </span>
                      ) : primary.planetsInDivisionalSign.length > 0 ? (
                        <span>
                          In {primary.divisionalChart}: {primary.planetsInDivisionalSign.join(', ')}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Unoccupied</span>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2.5 text-xs leading-relaxed text-[var(--text-body)]">
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">Classical Significance</div>
                    <p className="mt-0.5 text-[var(--text-muted)]">{primary.significance}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      Predictive Impact in This Chart
                    </div>
                    <p className="mt-0.5">{primary.predictionImpact}</p>
                  </div>
                </div>

                {showSecondaryRefs && (
                  <div className="pt-3 border-t border-[var(--border-faint)] text-xs space-y-1 bg-[var(--bg-subtle)] p-3 rounded-lg">
                    <div className="font-semibold text-[var(--text-primary)]">
                      Cross-Check from {secondary.referenceBasis}
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-[var(--text-primary)]">
                      D-1: {secondary.zodiacSignName} {secondary.degreeBandFormatted} ·{' '}
                      {secondary.divisionalChart}: {secondary.divisionalSignName} (Lord:{' '}
                      {secondary.primaryLord})
                    </div>
                    <div className="text-[11px] text-[var(--accent-primary)]">
                      Nakshatra: {secondaryNak.nakshatraPadaLabel}
                      {secondaryNak.nakshatraBandSpanLabel
                        ? ` · 10° Span: ${secondaryNak.nakshatraBandSpanLabel}`
                        : ''}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {secondary.planetsInExactBand.length > 0
                        ? `Natal planets in exact band: ${secondary.planetsInExactBand.join(', ')}.`
                        : secondary.planetsInDivisionalSign.length > 0
                          ? `Planets in ${secondary.divisionalChart} ${secondary.divisionalSignName}: ${secondary.planetsInDivisionalSign.join(', ')}.`
                          : 'No natal planets occupy this secondary band directly.'}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--border-faint)] flex items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-[var(--text-muted)] truncate">{primary.partLabel}</span>
                <button
                  type="button"
                  onClick={() => onSelectVarga(primary.divisionalChart)}
                  className="font-medium text-[var(--accent-primary)] hover:text-[var(--tone-danger)] underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Inspect {primary.divisionalChart} Chart
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="px-5 py-3.5 bg-[var(--bg-subtle)] border-t border-[var(--border-subtle)] space-y-1.5">
        <div className="text-xs font-semibold text-[var(--text-primary)]">
          How These Points Inform Predictions for This Nativity
        </div>
        <ul className="space-y-1 text-xs text-[var(--text-body)] leading-relaxed list-disc pl-4">
          {sp.keyPredictiveTakeaways.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};
