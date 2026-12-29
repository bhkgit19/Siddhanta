import React, { useMemo } from 'react';
import { Scale } from 'lucide-react';
import type { PlanetId, SarvatobhadraCell, SarvatobhadraResult } from '../../shared/types';
import { NAKSHATRAS_28 } from '../../engine/chakras';

export interface SbcPartyBConfig {
  enabled: boolean;
  label: string;
  nakshatra28Index: number | null; // null = compare Name Sound only
  nameSound: string;
}

interface SbcComparativePanelProps {
  partyALabel: string;
  sbc: SarvatobhadraResult;
  partyB: SbcPartyBConfig;
  onChangePartyB: (next: SbcPartyBConfig) => void;
  onSelectCellCoord: (coord: [number, number]) => void;
}

/** Match a clean uppercase Latin name prefix to consonant/vowel cells on the live 9x9 grid. */
export function findSoundCellsOnGrid(
  grid: SarvatobhadraCell[][],
  rawSound: string,
): SarvatobhadraCell[] {
  const clean = rawSound.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
  if (!clean) return [];
  const first1 = clean.slice(0, 1);
  const first2 = clean.slice(0, 2);

  const exact: SarvatobhadraCell[] = [];
  const fallback: SarvatobhadraCell[] = [];
  for (const cell of grid.flat()) {
    if (cell.kind !== 'consonant' && cell.kind !== 'vowel') continue;
    const tokens = cell.label
      .toUpperCase()
      .split('/')
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.some((t) => t === clean || (first2.length === 2 && t === first2))) {
      exact.push(cell);
    } else if (tokens.some((t) => t === first1 || t.startsWith(first1))) {
      fallback.push(cell);
    }
  }
  return exact.length > 0 ? exact : fallback.slice(0, 1);
}

interface PartyEval {
  label: string;
  nakName: string;
  soundLabel: string;
  beneficList: string[];
  maleficList: string[];
  directList: string[];
  score: number;
  status: 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear';
  firstCoord: [number, number] | null;
}

function evaluateCells(
  label: string,
  nakName: string,
  soundLabel: string,
  cells: SarvatobhadraCell[],
  planetNatureMap: Map<PlanetId, 'benefic' | 'malefic'>,
): PartyEval {
  const ben = new Set<string>();
  const mal = new Set<string>();
  const dir = new Set<string>();
  let score = 0;

  const seenRay = new Set<string>();
  const seenOcc = new Set<string>();

  for (const cell of cells) {
    for (const p of cell.transitingPlanets) {
      if (seenOcc.has(p)) continue;
      seenOcc.add(p);
      dir.add(p);
      const isBen = planetNatureMap.get(p) === 'benefic';
      score += isBen ? 1.5 : -1.5;
    }
    for (const v of cell.vedhaFrom) {
      const k = `${v.planet}-${v.ray}`;
      if (seenRay.has(k)) continue;
      seenRay.add(k);
      const stn = v.isStationary ? '*' : '';
      const tag = `${v.planet}${stn} (${v.ray.split(' ')[0]})`;
      const weight = v.isStationary ? 1.6 : 1.0;
      if (v.nature.startsWith('Shubha')) {
        ben.add(tag);
        score += weight;
      } else {
        mal.add(tag);
        score -= weight;
      }
    }
  }

  const hasBen = ben.size > 0 || Array.from(dir).some((p) => planetNatureMap.get(p as PlanetId) === 'benefic');
  const hasMal = mal.size > 0 || Array.from(dir).some((p) => planetNatureMap.get(p as PlanetId) === 'malefic');
  const status: PartyEval['status'] =
    hasBen && hasMal
      ? 'Mixed Vedha'
      : hasBen
        ? 'Protected (Shubha)'
        : hasMal
          ? 'Afflicted (Papa)'
          : 'Clear';

  return {
    label,
    nakName,
    soundLabel,
    beneficList: Array.from(ben),
    maleficList: Array.from(mal),
    directList: Array.from(dir),
    score: Number(score.toFixed(1)),
    status,
    firstCoord: cells[0] ? [cells[0].row, cells[0].col] : null,
  };
}

function badgeTone(status: PartyEval['status']): string {
  switch (status) {
    case 'Protected (Shubha)':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Afflicted (Papa)':
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
    case 'Mixed Vedha':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    default:
      return 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]';
  }
}

export const SbcComparativePanel: React.FC<SbcComparativePanelProps> = ({
  partyALabel,
  sbc,
  partyB,
  onChangePartyB,
  onSelectCellCoord,
}) => {
  const planetNatureMap = useMemo(() => {
    const map = new Map<PlanetId, 'benefic' | 'malefic'>();
    for (const cell of sbc.grid.flat()) {
      for (const v of cell.vedhaFrom) {
        if (!map.has(v.planet)) {
          map.set(v.planet, v.nature.startsWith('Shubha') ? 'benefic' : 'malefic');
        }
      }
    }
    return map;
  }, [sbc.grid]);

  const { evalA, evalB, verdictText, verdictTone } = useMemo(() => {
    const cellsA = sbc.grid
      .flat()
      .filter(
        (c) =>
          c.natalTags.includes('Janma Nakshatra') ||
          c.natalTags.some((t) => t.startsWith('Name Sound')),
      );
    const a = evaluateCells(
      partyALabel || 'Party A',
      sbc.natalMarkers.janmaNakshatra,
      sbc.natalMarkers.nameSound,
      cellsA,
      planetNatureMap,
    );

    const bNakCells =
      partyB.nakshatra28Index !== null
        ? sbc.grid.flat().filter((c) => c.nakshatraIndex28 === partyB.nakshatra28Index)
        : [];
    const bSoundCells = findSoundCellsOnGrid(sbc.grid, partyB.nameSound);
    const cellsB = Array.from(new Set([...bNakCells, ...bSoundCells]));
    const b = evaluateCells(
      partyB.label.trim() || 'Party B',
      partyB.nakshatra28Index !== null ? NAKSHATRAS_28[partyB.nakshatra28Index] : '—',
      partyB.nameSound.trim().toUpperCase().slice(0, 3) || '—',
      cellsB,
      planetNatureMap,
    );

    const diff = Number((a.score - b.score).toFixed(1));
    let text = `Balanced Contest — ${a.label} (${a.score >= 0 ? `+${a.score}` : a.score}) vs ${b.label} (${b.score >= 0 ? `+${b.score}` : b.score}).`;
    let tone = 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)]';
    if (diff >= 1.0) {
      text = `Classical Edge: ${a.label} (+${diff} net lead over ${b.label} on the live SBC grid).`;
      tone = 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    } else if (diff <= -1.0) {
      text = `Classical Edge: ${b.label} (+${Math.abs(diff)} net lead over ${a.label} on the live SBC grid).`;
      tone = 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    }
    return { evalA: a, evalB: b, verdictText: text, verdictTone: tone };
  }, [partyALabel, sbc, partyB, planetNatureMap]);

  return (
    <section
      aria-label="Two-Party Comparative Sarvatobhadra Mode"
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-faint)]">
        <div>
          <h4 className="font-display text-base font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            Two-Party Comparative Mode (Narapati Jayacharya)
          </h4>
          <p className="text-[11px] text-[var(--text-muted)]">
            Plot a second party (buyer vs. seller, opponent, team, or partner) directly on the live 9×9 grid to compare Vedha balance.
          </p>
        </div>
        <button
          type="button"
          aria-pressed={partyB.enabled}
          onClick={() => onChangePartyB({ ...partyB, enabled: !partyB.enabled })}
          className={`rounded-lg px-3 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer shrink-0 ${
            partyB.enabled
              ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-border)]'
              : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
          }`}
        >
          {partyB.enabled ? 'Hide Party B' : 'Compare Party B'}
        </button>
      </div>

      {partyB.enabled && (
        <div className="space-y-3">
          {/* Party B Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="block">
              <span className="text-[10px] text-[var(--text-muted)] block mb-0.5">Party B Label</span>
              <input
                type="text"
                maxLength={24}
                value={partyB.label}
                onChange={(e) => onChangePartyB({ ...partyB, label: e.target.value })}
                placeholder="e.g. Opponent, Buyer"
                className="w-full rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-[var(--text-muted)] block mb-0.5">Party B Janma Nakshatra</span>
              <select
                value={partyB.nakshatra28Index === null ? '' : String(partyB.nakshatra28Index)}
                onChange={(e) =>
                  onChangePartyB({
                    ...partyB,
                    nakshatra28Index: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="w-full rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option value="">None (Name Sound only)</option>
                {NAKSHATRAS_28.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] text-[var(--text-muted)] block mb-0.5">Party B Name Sound (Akshara)</span>
              <input
                type="text"
                maxLength={6}
                value={partyB.nameSound}
                onChange={(e) =>
                  onChangePartyB({ ...partyB, nameSound: e.target.value.toUpperCase() })
                }
                placeholder="e.g. VI, KA"
                className="w-full rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>

          {/* Verdict Banner */}
          <div className={`rounded-xl border px-3.5 py-2 font-medium text-[11px] ${verdictTone}`}>
            {verdictText}
          </div>

          {/* Side-by-Side Evaluation Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { tag: '★ A', ev: evalA },
              { tag: '◆ B', ev: evalB },
            ].map(({ tag, ev }) => (
              <div
                key={tag}
                className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-[var(--text-primary)]">
                    <span className="font-mono text-[var(--accent-primary)] mr-1">{tag}</span>
                    {ev.label}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                      {ev.score > 0 ? `+${ev.score}` : ev.score}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badgeTone(ev.status)}`}>
                      {ev.status}
                    </span>
                  </div>
                </div>
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  Star: {ev.nakName} · Sound: {ev.soundLabel}
                </div>
                <div className="text-[11px] text-[var(--text-body)]">
                  {ev.directList.length > 0 && (
                    <div>
                      <strong className="text-[var(--accent-primary)]">Direct:</strong>{' '}
                      {ev.directList.join(', ')}
                    </div>
                  )}
                  <div>
                    <span className="text-[var(--tone-positive)] font-medium">Shubha:</span>{' '}
                    {ev.beneficList.length > 0 ? ev.beneficList.join(', ') : 'None'}
                  </div>
                  <div>
                    <span className="text-[var(--tone-danger)] font-medium">Papa:</span>{' '}
                    {ev.maleficList.length > 0 ? ev.maleficList.join(', ') : 'None'}
                  </div>
                </div>
                {ev.firstCoord && (
                  <button
                    type="button"
                    onClick={() => onSelectCellCoord(ev.firstCoord!)}
                    className="text-[10px] font-mono text-[var(--accent-primary)] hover:underline cursor-pointer pt-0.5"
                  >
                    Highlight on 9×9 grid ↑
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
