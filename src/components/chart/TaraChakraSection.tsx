import React, { useMemo, useState } from 'react';
import type { PlanetId, TaraAndSensitivePointsResult, TaraNature } from '../../shared/types';

type TaraFilter = 'all' | 'auspicious' | 'watchful' | 'occupied';

function natureTextColor(nature: TaraNature): string {
  switch (nature) {
    case 'Auspicious':
      return 'text-[var(--tone-positive)]';
    case 'Sensitive':
      return 'text-[var(--tone-warning)]';
    case 'Watchful':
      return 'text-[var(--tone-danger)]';
  }
}

interface TaraChakraSectionProps {
  sp: TaraAndSensitivePointsResult;
  selectedPlanet: PlanetId | null;
  onSelectPlanet: (planet: PlanetId | null) => void;
}

export const TaraChakraSection: React.FC<TaraChakraSectionProps> = ({
  sp,
  selectedPlanet,
  onSelectPlanet,
}) => {
  const [taraFilter, setTaraFilter] = useState<TaraFilter>('all');

  const visibleTaraRows = useMemo(() => {
    return sp.taraRows.filter((row) => {
      if (taraFilter === 'auspicious') return row.nature === 'Auspicious';
      if (taraFilter === 'watchful') return row.nature === 'Watchful' || row.nature === 'Sensitive';
      if (taraFilter === 'occupied') return row.natalPlanetsInTara.length > 0 || row.hasLagna;
      return true;
    });
  }, [sp.taraRows, taraFilter]);

  return (
    <section
      aria-labelledby="tara-chakra-heading"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3
            id="tara-chakra-heading"
            className="font-display text-xl font-semibold text-[var(--text-primary)]"
          >
            Tara Chakra (Navatara — 9 Taras × 3 Paryayas)
          </h3>
          <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Janma Nakshatra:{' '}
              <span className="font-medium text-[var(--text-primary)]">{sp.janmaNakshatraName}</span> (
              {sp.janmaNakshatraLord})
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Lagna Tara:{' '}
              <span className={`font-medium ${natureTextColor(sp.lagnaTaraNature)}`}>
                {sp.lagnaTaraName} ({sp.lagnaTaraNature})
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Used in Dasha, KP &amp; General Predictions</span>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 bg-[var(--bg-elevated)] p-1 rounded-lg border border-[var(--border-subtle)]"
          role="tablist"
          aria-label="Filter Tara Chakra rows"
        >
          {(
            [
              { id: 'all', label: 'All 9 Taras' },
              { id: 'auspicious', label: 'Auspicious (5)' },
              { id: 'watchful', label: 'Watchful & Sensitive (4)' },
              { id: 'occupied', label: 'Natal Occupied' },
            ] as const
          ).map((tab) => {
            const active = taraFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTaraFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-2.5 px-3 whitespace-nowrap">Tara &amp; Nature</th>
              <th className="py-2.5 px-2.5 whitespace-nowrap">Dasha Ruler</th>
              <th className="py-2.5 px-2.5">1st Cycle · Janma (1–9)</th>
              <th className="py-2.5 px-2.5">2nd Cycle · Anujanma (10–18)</th>
              <th className="py-2.5 px-2.5">3rd Cycle · Trijanma (19–27)</th>
              <th className="py-2.5 px-3 min-w-[200px]">Significance &amp; Predictive Use</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-faint)]">
            {visibleTaraRows.map((row) => {
              const isRulerSelected = selectedPlanet === row.vimshottariLord;
              return (
                <tr
                  key={row.taraNumber}
                  className={
                    isRulerSelected
                      ? 'bg-[var(--accent-wash)]/70'
                      : 'hover:bg-[var(--bg-elevated)]/70 transition-colors'
                  }
                >
                  <td className="py-3 px-3 align-top whitespace-nowrap">
                    <div className="font-medium text-[var(--text-primary)]">
                      <span className="font-mono tabular-nums text-[var(--text-muted)] mr-1.5">
                        {row.taraNumber}.
                      </span>
                      {row.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{row.englishGloss}</div>
                    <div className={`text-[11px] font-medium mt-0.5 ${natureTextColor(row.nature)}`}>
                      {row.nature}
                    </div>
                  </td>

                  <td className="py-3 px-2.5 align-top">
                    <button
                      type="button"
                      onClick={() => onSelectPlanet(isRulerSelected ? null : row.vimshottariLord)}
                      className={`font-medium underline-offset-4 hover:underline ${
                        isRulerSelected ? 'text-[var(--tone-danger)]' : 'text-[var(--accent-primary)]'
                      }`}
                    >
                      {row.vimshottariLord}
                    </button>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      Vimshottari
                    </div>
                  </td>

                  {row.slots.map((slot) => (
                    <td key={slot.countFromJanma} className="py-3 px-2.5 align-top min-w-[116px]">
                      <div className="font-medium text-[var(--text-primary)]">
                        <span className="font-mono tabular-nums text-[var(--text-muted)] mr-1">
                          {slot.countFromJanma}.
                        </span>
                        {slot.nakshatraName}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Lord: {slot.nakshatraLord}
                        {slot.specialTag ? ` · ${slot.specialTag}` : ''}
                      </div>
                      {(slot.hasLagna || slot.natalPlanets.length > 0) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                          {slot.hasLagna && (
                            <span className="font-semibold text-[var(--tone-danger)]">Lagna</span>
                          )}
                          {slot.natalPlanets.map((pid) => {
                            const active = selectedPlanet === pid;
                            return (
                              <button
                                key={pid}
                                type="button"
                                onClick={() => onSelectPlanet(active ? null : pid)}
                                className={`font-medium underline-offset-2 hover:underline ${
                                  active ? 'text-[var(--tone-danger)]' : 'text-[var(--accent-primary)]'
                                }`}
                              >
                                {pid}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  ))}

                  <td className="py-3 px-3 align-top text-[var(--text-body)] leading-relaxed">
                    <p>{row.significance}</p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">{row.predictionGuidance}</p>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
