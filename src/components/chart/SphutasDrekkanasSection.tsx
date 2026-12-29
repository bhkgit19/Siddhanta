import React from 'react';
import type {
  CalculationResult,
  PlanetId,
  SpecialDrekkanaType,
  ZodiacSpecialPointsBundle,
} from '../../shared/types';
import { SPECIAL_DREKKANA_META } from '../../engine/zodiacSpecialPoints';
import { getNakshatraInfo } from '../../engine/parashari';

interface SphutasDrekkanasSectionProps {
  calcResult: CalculationResult;
  zsp: ZodiacSpecialPointsBundle;
  renderTargetLink: (target: PlanetId | 'Lagna') => React.ReactNode;
}

export const SphutasDrekkanasSection: React.FC<SphutasDrekkanasSectionProps> = ({
  calcResult,
  zsp,
  renderTargetLink,
}) => {
  return (
    <section
      aria-labelledby="sphutas-drekkanas-heading"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] space-y-1">
        <h3
          id="sphutas-drekkanas-heading"
          className="font-display text-xl font-semibold text-[var(--text-primary)]"
        >
          High-Impact Mathematical Points (Sphutas) &amp; Special Drekkanas
        </h3>
        <p className="text-xs text-[var(--text-muted)] max-w-[82ch] leading-relaxed">
          Bhrigu Bindu (exact Moon–Rahu destiny midpoint), Yogi &amp; Avayogi fortune/bottleneck
          points, and classical Special Drekkanas (Sarpa, Ayudha, Nigada, Pakshi) that color life
          chapters and Dasha events.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 bg-[var(--border-subtle)] gap-px">
        {/* Column 1: Bhrigu Bindu */}
        <article className="bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="space-y-0.5">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Moon–Rahu Midpoint · Nadi Destiny Switch
            </div>
            <h4 className="font-display text-lg font-semibold text-[var(--accent-primary)]">
              Bhrigu Bindu
            </h4>
          </div>

          <dl className="border-t border-b border-[var(--border-faint)] divide-y divide-[var(--border-faint)] text-xs">
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Exact Position</dt>
              <dd className="font-mono tabular-nums font-semibold text-[var(--text-primary)] text-right">
                {zsp.bhriguBindu.signName} {zsp.bhriguBindu.degreeFormatted}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">House from Lagna</dt>
              <dd className="font-semibold text-[var(--text-primary)] text-right">
                House {zsp.bhriguBindu.houseFromLagna}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Nakshatra &amp; Pada</dt>
              <dd className="text-[var(--text-primary)] text-right">
                {zsp.bhriguBindu.nakshatraName} (Pada {zsp.bhriguBindu.pada})
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">7th-Aspect Opposite</dt>
              <dd className="text-[var(--text-primary)] text-right">
                {zsp.bhriguBindu.oppositeSignName}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Natal Planets (±5°)</dt>
              <dd className="text-right text-[var(--text-primary)]">
                {zsp.bhriguBindu.natalPlanetsNear.length > 0
                  ? zsp.bhriguBindu.natalPlanetsNear.join(', ')
                  : 'Unoccupied'}
              </dd>
            </div>
          </dl>

          <div className="space-y-2 text-xs leading-relaxed">
            <div>
              <div className="font-semibold text-[var(--text-primary)]">House Focus</div>
              <p className="text-[var(--text-body)] mt-0.5">
                {zsp.bhriguBindu.houseThemePlain.charAt(0).toUpperCase() +
                  zsp.bhriguBindu.houseThemePlain.slice(1)}
                .
              </p>
            </div>
            <div>
              <div className="font-semibold text-[var(--text-primary)]">Transit Trigger Rule</div>
              <p className="text-[var(--text-muted)] mt-0.5">{zsp.bhriguBindu.transitRule}</p>
            </div>
          </div>
        </article>

        {/* Column 2: Yogi & Avayogi Points */}
        <article className="bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="space-y-0.5">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Sun + Moon + 93°20′ · Effortless Flow vs. Friction
            </div>
            <h4 className="font-display text-lg font-semibold text-[var(--tone-positive)]">
              Yogi &amp; Avayogi Points
            </h4>
          </div>

          <dl className="border-t border-b border-[var(--border-faint)] divide-y divide-[var(--border-faint)] text-xs">
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Yogi Point</dt>
              <dd className="font-mono tabular-nums font-medium text-[var(--text-primary)] text-right">
                {zsp.yogiAvayogi.yogiSignName} {zsp.yogiAvayogi.yogiDegreeFormatted} (H
                {zsp.yogiAvayogi.yogiHouseFromLagna})
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Yogi Planet &amp; Nakshatra</dt>
              <dd className="text-right">
                {renderTargetLink(zsp.yogiAvayogi.yogiPlanet)}{' '}
                <span className="text-[var(--text-muted)]">
                  ({zsp.yogiAvayogi.yogiNakshatraName} · Pada{' '}
                  {zsp.yogiAvayogi.yogiPada ??
                    getNakshatraInfo(zsp.yogiAvayogi.yogiLongitude).pada}
                  )
                </span>
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Duplicate Yogi</dt>
              <dd className="text-right">
                {renderTargetLink(zsp.yogiAvayogi.duplicateYogi)}{' '}
                <span className="text-[var(--text-muted)]">(Sign Lord)</span>
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Avayogi Point</dt>
              <dd className="font-mono tabular-nums font-medium text-[var(--text-primary)] text-right">
                {zsp.yogiAvayogi.avayogiSignName} {zsp.yogiAvayogi.avayogiDegreeFormatted} (H
                {zsp.yogiAvayogi.avayogiHouseFromLagna})
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Avayogi Planet &amp; Nakshatra</dt>
              <dd className="text-right">
                {renderTargetLink(zsp.yogiAvayogi.avayogiPlanet)}{' '}
                <span className="text-[var(--text-muted)]">
                  ({zsp.yogiAvayogi.avayogiNakshatraName} · Pada{' '}
                  {zsp.yogiAvayogi.avayogiPada ??
                    getNakshatraInfo(zsp.yogiAvayogi.avayogiLongitude).pada}
                  )
                </span>
              </dd>
            </div>
          </dl>

          <p className="text-xs text-[var(--text-body)] leading-relaxed">
            {zsp.yogiAvayogi.plainEnglishSummary}
          </p>
        </article>

        {/* Column 3: Special Drekkanas */}
        <article className="bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="space-y-0.5">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Brihat Jataka Ch. 27 · Sarpa · Ayudha · Nigada · Pakshi
            </div>
            <h4 className="font-display text-lg font-semibold text-[var(--tone-warning)]">
              Special Drekkanas
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {(['Sarpa', 'Ayudha', 'Nigada', 'Pakshi'] as SpecialDrekkanaType[]).map((cat) => {
              const matched = zsp.specialDrekkanas.filter((d) => d.categories.includes(cat));
              return (
                <div
                  key={cat}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-lg p-2.5 space-y-0.5"
                >
                  <div className="font-semibold text-[var(--text-primary)]">{cat}</div>
                  <div className="text-[var(--text-muted)] leading-snug">
                    {SPECIAL_DREKKANA_META[cat].sanskritGloss}
                  </div>
                  <div className="pt-1 font-medium text-[var(--accent-primary)]">
                    {matched.length > 0 ? matched.map((m) => m.target).join(', ') : 'None natal'}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5 border-t border-[var(--border-faint)] pt-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              How They Color Events in This Chart ({zsp.specialDrekkanas.length} natal placements)
            </div>
            {zsp.specialDrekkanas.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No natal planet or Lagna falls in a Sarpa, Ayudha, Nigada, or Pakshi decanate.
              </p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {(['Sarpa', 'Ayudha', 'Nigada', 'Pakshi'] as SpecialDrekkanaType[])
                  .map((cat) => ({
                    cat,
                    items: zsp.specialDrekkanas.filter((d) => d.categories.includes(cat)),
                  }))
                  .filter((g) => g.items.length > 0)
                  .map(({ cat, items }) => (
                    <li key={cat} className="space-y-0.5 text-[var(--text-body)] leading-relaxed">
                      <div className="font-semibold text-[var(--text-primary)] flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span>{cat}:</span>
                        {items.map((item, idx) => {
                          const fallbackBody =
                            item.target === 'Lagna'
                              ? calcResult.ascendant
                              : calcResult.planets.find((p) => p.id === item.target);
                          const nakName =
                            item.nakshatraName ??
                            (item.longitude !== undefined
                              ? getNakshatraInfo(item.longitude).nakshatraName
                              : fallbackBody?.nakshatraName);
                          const nakPada =
                            item.pada ??
                            (item.longitude !== undefined
                              ? getNakshatraInfo(item.longitude).pada
                              : fallbackBody?.pada);
                          return (
                            <span key={item.target} className="font-normal">
                              {renderTargetLink(item.target)}{' '}
                              <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                                ({item.signName} {item.degreeFormatted}
                                {nakName && nakPada ? ` · ${nakName} P${nakPada}` : ''})
                              </span>
                              {idx < items.length - 1 ? ',' : ''}
                            </span>
                          );
                        })}
                      </div>
                      <p className="text-[var(--text-muted)]">
                        {SPECIAL_DREKKANA_META[cat].dashaColoring}
                      </p>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </article>
      </div>
    </section>
  );
};
