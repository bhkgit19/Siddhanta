import React, { useEffect, useMemo, useState } from 'react';
import type {
  AscendantInfo,
  BhavaSandhiReport,
  BhavaSandhiRow,
  KpPlanetRow,
  NodeMode,
  PlanetId,
  PlanetPosition,
} from '../shared/types';
import { GlossaryTerm } from './GlossaryTerm';
import {
  getSimpleStrengthBand,
  HOUSE_LIFE_TOPICS,
  PLANET_PLAIN_ROLES,
} from '../utils/parashariSimpleLabels';

type PlanetsSortMode = 'traditional' | 'house' | 'degree' | 'dignity';

const DIGNITY_RANK: Record<PlanetPosition['dignity'], number> = {
  Exalted: 0,
  Moolatrikona: 1,
  'Own Sign': 2,
  'Great Friend': 3,
  Friend: 4,
  Neutral: 5,
  Enemy: 6,
  'Great Enemy': 7,
  Debilitated: 8,
};

interface PlanetsTableProps {
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  nodeMode?: NodeMode;
  bhavaSandhi?: BhavaSandhiReport;
  kpPlanets?: KpPlanetRow[];
  defaultShowKp?: boolean;
  selectedPlanet: PlanetId | null;
  onSelectPlanet: (planet: PlanetId | null) => void;
  simpleMode?: boolean;
}

function dignityTextColor(dignity: PlanetPosition['dignity']): string {
  switch (dignity) {
    case 'Exalted':
    case 'Moolatrikona':
    case 'Own Sign':
      return 'text-[var(--tone-positive)] font-medium';
    case 'Debilitated':
    case 'Great Enemy':
      return 'text-[var(--tone-danger)] font-medium';
    case 'Enemy':
      return 'text-[var(--tone-warning)]';
    default:
      return 'text-[var(--text-primary)]';
  }
}

function formatPlanetStates(
  p: PlanetPosition,
  nodeMode: NodeMode,
  sandhiRow?: BhavaSandhiRow,
): string[] {
  const states: string[] = [];
  if (p.id === 'Rahu' || p.id === 'Ketu') {
    const modeLabel = nodeMode === 'mean' ? 'Mean Node' : 'True Node';
    states.push(`${modeLabel} (${p.isRetrograde ? 'Retrograde' : 'Direct'})`);
  } else if (p.isRetrograde) {
    states.push('Retrograde');
  }
  if (p.isCombust && p.distanceFromSunDeg !== null) {
    states.push(`Combust (${p.distanceFromSunDeg}° ≤ ${p.combustionOrbDeg}°)`);
  }
  if (p.shiftsInBhavaChalit) {
    states.push(`Bhava shift → H${p.bhavaChalitHouse}`);
  }
  if (sandhiRow && sandhiRow.band !== 'Clear') {
    states.push(`${sandhiRow.band} (${sandhiRow.distanceToBoundaryDeg.toFixed(1)}°)`);
  }
  return states;
}

export const PlanetsTable: React.FC<PlanetsTableProps> = ({
  ascendant,
  planets,
  nodeMode = 'true',
  bhavaSandhi,
  kpPlanets,
  defaultShowKp = false,
  selectedPlanet,
  onSelectPlanet,
  simpleMode = false,
}) => {
  const [sortMode, setSortMode] = useState<PlanetsSortMode>('traditional');
  const [showKp, setShowKp] = useState<boolean>(defaultShowKp);

  useEffect(() => {
    setShowKp(defaultShowKp);
  }, [defaultShowKp]);

  const kpByPlanet = useMemo(() => {
    const map = new Map<PlanetId, KpPlanetRow>();
    if (kpPlanets) {
      for (const row of kpPlanets) map.set(row.id, row);
    }
    return map;
  }, [kpPlanets]);

  const sortedPlanets = useMemo(() => {
    if (sortMode === 'traditional') return planets;
    const copy = [...planets];
    if (sortMode === 'house') {
      copy.sort((a, b) => a.wholeSignHouse - b.wholeSignHouse || a.longitude - b.longitude);
    } else if (sortMode === 'degree') {
      copy.sort((a, b) => (a.longitude % 30) - (b.longitude % 30));
    } else if (sortMode === 'dignity') {
      copy.sort((a, b) => DIGNITY_RANK[a.dignity] - DIGNITY_RANK[b.dignity]);
    }
    return copy;
  }, [planets, sortMode]);

  const handleRowKeyDown = (e: React.KeyboardEvent, planetId: PlanetId, isSelected: boolean) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectPlanet(isSelected ? null : planetId);
    }
  };

  if (simpleMode) {
    return (
      <section
        aria-label="Your planets at a glance"
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Your Planets at a Glance
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Tap any card to highlight it in the charts above · Color shows natural ease
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--tone-positive)]" aria-hidden="true" />
              Strong
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
              Balanced
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--tone-warning)]" aria-hidden="true" />
              Needs Care
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {planets.map((p) => {
            const isSelected = selectedPlanet === p.id;
            const strength = getSimpleStrengthBand(p.dignity);
            const topic = HOUSE_LIFE_TOPICS[p.wholeSignHouse] ?? `Life Area ${p.wholeSignHouse}`;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectPlanet(isSelected ? null : p.id)}
                className={`text-left rounded-xl border p-4 space-y-2.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  isSelected
                    ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
                      {p.id}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {PLANET_PLAIN_ROLES[p.id]}
                    </div>
                  </div>
                  <span className={`text-[11px] font-semibold shrink-0 ${strength.textClass}`}>
                    {strength.band}
                  </span>
                </div>

                <div className="text-xs text-[var(--text-body)]">
                  <span className="font-medium text-[var(--text-primary)]">{p.signName}</span>
                  <span className="text-[var(--text-muted)]"> · {topic}</span>
                </div>

                <div
                  aria-hidden="true"
                  className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strength.barClass}`}
                    style={{ width: `${strength.pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Planetary Longitudes &amp; Parashari Dignities
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Select a graha to inspect &amp; highlight Parashari Graha Drishti ·{' '}
            <GlossaryTerm termKey="bhava_chalit" label="Bhava Chalit" />
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span>Sort</span>
            <select
              aria-label="Sort planets"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as PlanetsSortMode)}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="traditional">Traditional</option>
              <option value="house">House (1–12)</option>
              <option value="degree">Degree in Sign</option>
              <option value="dignity">Dignity</option>
            </select>
          </label>
          {kpPlanets && kpPlanets.length > 0 && (
            <button
              type="button"
              aria-pressed={showKp}
              onClick={() => setShowKp((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                showKp
                  ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] text-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              KP Sub-Lord
            </button>
          )}
        </div>
      </div>

      {/* Mobile Stacked Card Layout */}
      <div className="md:hidden divide-y divide-[var(--border-faint)]">
        <div className="p-4 bg-[var(--tone-warning-bg)] space-y-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--tone-danger)]">Ascendant (Lagna)</span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {ascendant.signName} {ascendant.degreeFormatted}
            </span>
          </div>
          <div className="text-[var(--text-muted)]">
            {ascendant.nakshatraName} · P{ascendant.pada} ({ascendant.nakshatraLord}) · D-9{' '}
            {ascendant.navamshaSignName}
          </div>
        </div>

        {sortedPlanets.map((p) => {
          const isSelected = selectedPlanet === p.id;
          const sandhiRow = bhavaSandhi?.byPlanet[p.id];
          const states = formatPlanetStates(p, nodeMode, sandhiRow);
          const kpRow = showKp ? kpByPlanet.get(p.id) : undefined;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectPlanet(isSelected ? null : p.id)}
              className={`w-full text-left p-4 space-y-1.5 text-xs transition-colors ${
                isSelected ? 'bg-[var(--accent-wash)]' : 'hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  {p.id}{' '}
                  <span className="font-normal text-[var(--text-muted)]">{p.sanskritName}</span>
                </span>
                <span className="font-mono tabular-nums text-[var(--text-primary)]">
                  {p.signName} {p.degreeFormatted}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span>
                  {p.nakshatraName} P{p.pada} · H{p.wholeSignHouse}/H{p.bhavaChalitHouse} · D-9{' '}
                  {p.navamshaSignName}
                </span>
                <span className={dignityTextColor(p.dignity)}>{p.dignity}</span>
              </div>
              {kpRow && (
                <div className="text-[11px] text-[var(--accent-primary)] font-mono">
                  KP Star: {kpRow.starLord} · Sub: {kpRow.subLord} · SSL: {kpRow.subSubLord}
                </div>
              )}
              <div className="text-[11px] text-[var(--text-muted)]">
                {states.length > 0 ? states.join(' · ') : 'Direct'} · Drishti:{' '}
                {p.aspectsHouses.join(',')}
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop Table Layout */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)] font-medium">
              <th className="py-2.5 px-3 sticky left-0 z-10 bg-[var(--bg-subtle)] border-r border-[var(--border-faint)]">
                Graha
              </th>
              <th className="py-2.5 px-2.5">Rashi (D-1)</th>
              <th className="py-2.5 px-2.5 text-right">Longitude</th>
              <th className="py-2.5 px-2.5">Nakshatra · Pada</th>
              <th className="py-2.5 px-2.5 text-center">Rashi / Bhava</th>
              <th className="py-2.5 px-2.5">Navamsha (D-9)</th>
              <th className="py-2.5 px-2.5">Dignity (BPHS)</th>
              {showKp && kpPlanets && kpPlanets.length > 0 && (
                <th className="py-2.5 px-2.5">KP Star / Sub</th>
              )}
              <th className="py-2.5 px-2.5">Lords · Aspects</th>
              <th className="py-2.5 px-3">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-faint)]">
            <tr className="bg-[var(--tone-warning-bg)]">
              <td
                className="py-2.5 px-3 sticky left-0 z-10 bg-[var(--bg-surface)] border-r border-[var(--border-faint)] font-semibold text-[var(--tone-danger)] whitespace-nowrap"
                style={{ backgroundImage: 'linear-gradient(var(--tone-warning-bg), var(--tone-warning-bg))' }}
              >
                Ascendant <span className="text-xs font-normal text-[var(--text-muted)]">Lagna</span>
              </td>
              <td className="py-2.5 px-2.5 font-medium text-[var(--text-primary)] whitespace-nowrap">
                {ascendant.signName}{' '}
                <span className="text-xs text-[var(--text-muted)]">{ascendant.sanskritSign}</span>
              </td>
              <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-xs text-[var(--text-primary)] whitespace-nowrap">
                {ascendant.degreeFormatted}
              </td>
              <td className="py-2.5 px-2.5 text-xs text-[var(--text-primary)]">
                {ascendant.nakshatraName} · P{ascendant.pada} ({ascendant.nakshatraLord})
              </td>
              <td className="py-2.5 px-2.5 text-center font-mono tabular-nums text-xs text-[var(--tone-danger)] whitespace-nowrap">
                H1 / H1
              </td>
              <td className="py-2.5 px-2.5 text-xs text-[var(--text-primary)] whitespace-nowrap">
                {ascendant.navamshaSignName}
              </td>
              <td className="py-2.5 px-2.5 text-xs text-[var(--text-muted)]">—</td>
              {showKp && kpPlanets && kpPlanets.length > 0 && (
                <td className="py-2.5 px-2.5 text-xs text-[var(--text-muted)]">—</td>
              )}
              <td className="py-2.5 px-2.5 text-xs text-[var(--text-muted)]">—</td>
              <td className="py-2.5 px-3 text-xs text-[var(--text-muted)]">Reference point</td>
            </tr>

            {sortedPlanets.map((p) => {
              const isSelected = selectedPlanet === p.id;
              const sandhiRow = bhavaSandhi?.byPlanet[p.id];
              const states = formatPlanetStates(p, nodeMode, sandhiRow);
              const kpRow = showKp ? kpByPlanet.get(p.id) : undefined;

              return (
                <tr
                  key={p.id}
                  tabIndex={0}
                  aria-selected={isSelected}
                  onClick={() => onSelectPlanet(isSelected ? null : p.id)}
                  onKeyDown={(e) => handleRowKeyDown(e, p.id, isSelected)}
                  className={`group cursor-pointer transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] focus-visible:outline-offset-[-2px] ${
                    isSelected ? 'bg-[var(--accent-wash)]' : 'hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <td
                    className={`py-2.5 px-3 sticky left-0 z-10 border-r border-[var(--border-faint)] font-medium text-[var(--text-primary)] whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-[var(--bg-surface)]'
                        : 'bg-[var(--bg-surface)] group-hover:bg-[var(--bg-elevated)]'
                    }`}
                    style={
                      isSelected
                        ? { backgroundImage: 'linear-gradient(var(--accent-wash), var(--accent-wash))' }
                        : undefined
                    }
                  >
                    {p.id}{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      {p.sanskritName}
                    </span>
                  </td>
                  <td className="py-2.5 px-2.5 text-[var(--text-primary)] whitespace-nowrap">
                    {p.signName}{' '}
                    <span className="text-xs text-[var(--text-muted)]">{p.sanskritSign}</span>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-xs text-[var(--text-primary)] whitespace-nowrap">
                    {p.degreeFormatted}
                  </td>
                  <td className="py-2.5 px-2.5 text-xs text-[var(--text-primary)]">
                    {p.nakshatraName} · P{p.pada}{' '}
                    <span className="text-[var(--text-muted)]">({p.nakshatraLord})</span>
                  </td>
                  <td className="py-2.5 px-2.5 text-center font-mono tabular-nums text-xs whitespace-nowrap">
                    <span className="text-[var(--text-primary)]">H{p.wholeSignHouse}</span>
                    <span className="text-[var(--text-muted)]"> / </span>
                    <span
                      className={
                        p.shiftsInBhavaChalit
                          ? 'text-[var(--tone-warning)] font-semibold'
                          : 'text-[var(--text-muted)]'
                      }
                    >
                      H{p.bhavaChalitHouse}
                    </span>
                  </td>
                  <td className="py-2.5 px-2.5 text-xs text-[var(--text-primary)] whitespace-nowrap">
                    {p.navamshaSignName}{' '}
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                      (H{p.navamshaHouse})
                    </span>
                  </td>
                  <td className="py-2.5 px-2.5 text-xs whitespace-nowrap" title={p.dignityCitation}>
                    <span className={dignityTextColor(p.dignity)}>{p.dignity}</span>
                  </td>
                  {showKp && kpPlanets && kpPlanets.length > 0 && (
                    <td className="py-2.5 px-2.5 font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                      {kpRow ? (
                        <>
                          <div className="text-[var(--text-primary)]">{kpRow.starLord}</div>
                          <div>Sub: {kpRow.subLord}</div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  <td className="py-2.5 px-2.5 font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                    <div>L:{p.lordsHouses.length ? p.lordsHouses.join(',') : '—'}</div>
                    <div>D:{p.aspectsHouses.join(',')}</div>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[var(--text-muted)] leading-snug">
                    {states.length > 0 ? states.join(' · ') : 'Direct'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {bhavaSandhi && bhavaSandhi.sandhiCount > 0 && (
        <div className="px-5 py-2.5 border-t border-[var(--border-faint)] bg-[var(--tone-warning-bg)] text-xs text-[var(--text-primary)]">
          <span className="font-semibold text-[var(--tone-warning)]">Bhava Sandhi: </span>
          {bhavaSandhi.summary}
        </div>
      )}
    </div>
  );
};
