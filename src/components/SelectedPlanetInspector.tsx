import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import type { CalculationResult, PlanetId, PlanetPosition } from '../shared/types';
import { resolveSensitivePointsFromCalc } from '../engine/sensitivePoints';
import {
  getSimpleStrengthBand,
  HOUSE_LIFE_TOPICS,
  PLANET_PLAIN_ROLES,
} from '../utils/parashariSimpleLabels';

interface SelectedPlanetInspectorProps {
  calcResult: CalculationResult;
  planetId: PlanetId;
  onClose: () => void;
  simpleMode?: boolean;
}

function dignityTone(dignity: PlanetPosition['dignity']): string {
  switch (dignity) {
    case 'Exalted':
    case 'Moolatrikona':
    case 'Own Sign':
      return 'text-[var(--tone-positive)]';
    case 'Debilitated':
    case 'Great Enemy':
      return 'text-[var(--tone-danger)]';
    case 'Enemy':
      return 'text-[var(--tone-warning)]';
    default:
      return 'text-[var(--text-primary)]';
  }
}

function taraTone(nature: 'Auspicious' | 'Sensitive' | 'Watchful'): string {
  switch (nature) {
    case 'Auspicious':
      return 'text-[var(--tone-positive)]';
    case 'Sensitive':
      return 'text-[var(--tone-warning)]';
    case 'Watchful':
      return 'text-[var(--tone-danger)]';
  }
}

export const SelectedPlanetInspector: React.FC<SelectedPlanetInspectorProps> = ({
  calcResult,
  planetId,
  onClose,
  simpleMode = false,
}) => {
  const planet = calcResult.planets.find((p) => p.id === planetId);
  const sp = useMemo(() => resolveSensitivePointsFromCalc(calcResult), [calcResult]);

  if (!planet) return null;

  if (simpleMode) {
    const strength = getSimpleStrengthBand(planet.dignity);
    const topic = HOUSE_LIFE_TOPICS[planet.wholeSignHouse] ?? `Life Area ${planet.wholeSignHouse}`;
    return (
      <section
        aria-label={`${planet.id} summary`}
        className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl p-4 sm:p-5 space-y-3 serene-enter"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] leading-tight">
              {planet.id}{' '}
              <span className="text-sm font-sans font-normal text-[var(--text-muted)]">
                · {PLANET_PLAIN_ROLES[planet.id]}
              </span>
            </h3>
            <p className="text-xs text-[var(--text-body)] mt-1">
              Placed in <strong className="text-[var(--text-primary)]">{planet.signName}</strong> — shapes{' '}
              <strong className="text-[var(--text-primary)]">{topic}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${planet.id} summary`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Close
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">Natural ease</span>
            <span className={`font-semibold ${strength.textClass}`}>{strength.band}</span>
          </div>
          <div
            aria-hidden="true"
            className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${strength.barClass}`}
              style={{ width: `${strength.pct}%` }}
            />
          </div>
          <p className="text-xs text-[var(--text-muted)] pt-0.5">{strength.note}</p>
        </div>
      </section>
    );
  }

  const shadbala = calcResult.phase2.shadbala.find((r) => r.planet === planetId) ?? null;
  const vimshopaka = calcResult.phase2.vimshopaka.find((r) => r.planet === planetId) ?? null;
  const avastha = calcResult.phase2.avasthas.find((r) => r.planet === planetId) ?? null;
  const sandhi = calcResult.phase2.bhavaSandhi?.byPlanet[planetId] ?? null;
  const kpRow = calcResult.phase3.kp.planets.find((r) => r.id === planetId) ?? null;
  const tara = sp.planetTaraMap[planetId] ?? null;
  const zsp = sp.zodiacSpecialPoints;

  const badges: Array<{ label: string; tone: string }> = [];
  if (planet.isRetrograde) {
    badges.push({
      label: 'Retrograde',
      tone: 'border-[var(--border-strong)] text-[var(--text-primary)] bg-[var(--bg-subtle)]',
    });
  }
  if (planet.isCombust) {
    badges.push({
      label:
        planet.distanceFromSunDeg !== null
          ? `Combust (${planet.distanceFromSunDeg}°)`
          : 'Combust',
      tone: 'border-[var(--tone-warning-border)] text-[var(--tone-warning)] bg-[var(--tone-warning-bg)]',
    });
  }
  if (planet.shiftsInBhavaChalit) {
    badges.push({
      label: `Bhava Shift → H${planet.bhavaChalitHouse}`,
      tone: 'border-[var(--tone-warning-border)] text-[var(--tone-warning)] bg-[var(--tone-warning-bg)]',
    });
  }
  if (sandhi && sandhi.band !== 'Clear') {
    badges.push({
      label: `${sandhi.band} (${sandhi.distanceToBoundaryDeg.toFixed(1)}°)`,
      tone: 'border-[var(--tone-warning-border)] text-[var(--tone-warning)] bg-[var(--tone-warning-bg)]',
    });
  }
  if (zsp?.vargottamaTargets.includes(planetId)) {
    badges.push({
      label: 'Vargottama',
      tone: 'border-[var(--accent-border)] text-[var(--accent-primary)] bg-[var(--accent-wash)]',
    });
  }
  if (zsp?.pushkaraBhagaTargets.includes(planetId)) {
    badges.push({
      label: 'Pushkara Bhaga',
      tone: 'border-[var(--tone-positive-border)] text-[var(--tone-positive)] bg-[var(--tone-positive-bg)]',
    });
  } else if (zsp?.pushkaraNavamshaTargets.includes(planetId)) {
    badges.push({
      label: 'Pushkara Navamsha',
      tone: 'border-[var(--tone-positive-border)] text-[var(--tone-positive)] bg-[var(--tone-positive-bg)]',
    });
  }
  if (zsp?.mrityuBhagaTargets.includes(planetId)) {
    badges.push({
      label: 'Mrityu Bhaga',
      tone: 'border-[var(--tone-danger-border)] text-[var(--tone-danger)] bg-[var(--tone-danger-bg)]',
    });
  }
  if (zsp?.gandantaTargets.includes(planetId)) {
    badges.push({
      label: 'Gandanta',
      tone: 'border-[var(--tone-warning-border)] text-[var(--tone-warning)] bg-[var(--tone-warning-bg)]',
    });
  }

  return (
    <section
      aria-label={`${planet.id} inspector`}
      className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl p-4 sm:p-5 space-y-4 serene-enter"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] leading-tight">
            {planet.id}{' '}
            <span className="text-base font-normal text-[var(--text-muted)]">
              {planet.sanskritName}
            </span>
          </h3>
          {badges.map((b) => (
            <span
              key={b.label}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${b.tone}`}
            >
              {b.label}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={`Clear ${planet.id} selection`}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          Clear
        </button>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-0.5">
          <dt className="text-[11px] text-[var(--text-muted)]">Rashi &amp; House</dt>
          <dd className="font-semibold text-[var(--text-primary)]">
            {planet.signName} {planet.degreeFormatted}
          </dd>
          <dd className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
            D-1 H{planet.wholeSignHouse}
            {planet.shiftsInBhavaChalit ? ` · Bhava H${planet.bhavaChalitHouse}` : ''}
          </dd>
        </div>

        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-0.5">
          <dt className="text-[11px] text-[var(--text-muted)]">Nakshatra · D-9</dt>
          <dd className="font-semibold text-[var(--text-primary)]">
            {planet.nakshatraName} P{planet.pada}
          </dd>
          <dd className="text-[11px] text-[var(--text-muted)]">
            Lord: {planet.nakshatraLord} · D-9 {planet.navamshaSignName} (H{planet.navamshaHouse})
          </dd>
        </div>

        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-0.5">
          <dt className="text-[11px] text-[var(--text-muted)]">Dignity &amp; Drishti</dt>
          <dd className={`font-semibold ${dignityTone(planet.dignity)}`}>{planet.dignity}</dd>
          <dd className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
            L:{planet.lordsHouses.length ? planet.lordsHouses.join(',') : '—'} · D:
            {planet.aspectsHouses.join(',')}
          </dd>
        </div>

        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-0.5">
          <dt className="text-[11px] text-[var(--text-muted)]">Strength</dt>
          {shadbala ? (
            <>
              <dd className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                {shadbala.totalRupas.toFixed(2)} / {shadbala.requiredRupas.toFixed(1)} Rupas
              </dd>
              <dd className="text-[11px] text-[var(--text-muted)]">
                {shadbala.ratio.toFixed(2)}× · Rank #{shadbala.rank}
                {vimshopaka ? ` · Vimsh ${vimshopaka.shodashavarga.toFixed(1)}/20` : ''}
              </dd>
            </>
          ) : (
            <>
              <dd className="font-semibold text-[var(--text-primary)]">Shadow Node</dd>
              <dd className="text-[11px] text-[var(--text-muted)]">Follows dispositor &amp; conjunctions</dd>
            </>
          )}
        </div>

        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-0.5">
          <dt className="text-[11px] text-[var(--text-muted)]">Avastha &amp; Tara</dt>
          <dd className="font-semibold text-[var(--text-primary)] truncate" title={avastha?.baladi}>
            {avastha ? avastha.baladi.split(' ')[0] : '—'}{' '}
            <span className="font-normal text-[var(--text-muted)]">
              · {avastha ? avastha.jagradadi.split(' ')[0] : ''}
            </span>
          </dd>
          <dd className="text-[11px] text-[var(--text-muted)]">
            {tara ? (
              <>
                Tara:{' '}
                <span className={`font-medium ${taraTone(tara.nature)}`}>{tara.taraName}</span> (
                {tara.nature})
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>

        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-0.5">
          <dt className="text-[11px] text-[var(--text-muted)]">KP Stellar Lords</dt>
          {kpRow ? (
            <>
              <dd className="font-semibold text-[var(--text-primary)]">
                Star: {kpRow.starLord} · Sub: {kpRow.subLord}
              </dd>
              <dd className="text-[11px] text-[var(--text-muted)]">
                Sign: {kpRow.signLord} · SSL: {kpRow.subSubLord} · H{kpRow.kpHouse}
              </dd>
            </>
          ) : (
            <dd className="text-[var(--text-muted)]">—</dd>
          )}
        </div>
      </dl>
    </section>
  );
};
