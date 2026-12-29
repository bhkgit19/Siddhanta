import React, { useState } from 'react';
import type { KpResult, PlanetId } from '../shared/types';

interface KpHoraryChartSvgProps {
  kp: KpResult;
  primaryCusp: number;
  favorableHouses: number[];
  negativeHouses: number[];
  title?: string;
}

const PLANET_ABBR: Record<PlanetId, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mars: 'Ma',
  Mercury: 'Me',
  Jupiter: 'Ju',
  Venus: 'Ve',
  Saturn: 'Sa',
  Rahu: 'Ra',
  Ketu: 'Ke',
};

/**
 * Exact North Indian Diamond House polygon & label coordinates (400×400 viewBox).
 * House 1 sits top-center; houses run counter-clockwise H1..H12.
 */
const NI_HOUSES: Array<{
  house: number;
  points: string;
  signX: number;
  signY: number;
  cx: number;
  cy: number;
}> = [
  { house: 1, points: '200,12 300,106 200,200 100,106', signX: 200, signY: 164, cx: 200, cy: 106 },
  { house: 2, points: '12,12 200,12 100,106', signX: 100, signY: 82, cx: 100, cy: 48 },
  { house: 3, points: '12,12 100,106 12,200', signX: 78, signY: 106, cx: 44, cy: 106 },
  { house: 4, points: '12,200 100,106 200,200 100,294', signX: 164, signY: 200, cx: 100, cy: 200 },
  { house: 5, points: '12,200 100,294 12,388', signX: 78, signY: 294, cx: 44, cy: 294 },
  { house: 6, points: '12,388 100,294 200,388', signX: 100, signY: 320, cx: 100, cy: 356 },
  { house: 7, points: '200,200 300,294 200,388 100,294', signX: 200, signY: 238, cx: 200, cy: 294 },
  { house: 8, points: '200,388 300,294 388,388', signX: 300, signY: 320, cx: 300, cy: 356 },
  { house: 9, points: '388,200 388,388 300,294', signX: 322, signY: 294, cx: 356, cy: 294 },
  { house: 10, points: '200,200 300,106 388,200 300,294', signX: 236, signY: 200, cx: 300, cy: 200 },
  { house: 11, points: '388,12 388,200 300,106', signX: 322, signY: 106, cx: 356, cy: 106 },
  { house: 12, points: '200,12 388,12 300,106', signX: 300, signY: 82, cx: 300, cy: 48 },
];

export const KpHoraryChartSvg: React.FC<KpHoraryChartSvgProps> = ({
  kp,
  primaryCusp,
  favorableHouses,
  negativeHouses,
  title = 'North Indian KP Horary Chart (Placidus)',
}) => {
  const [selectedHouse, setSelectedHouse] = useState<number>(primaryCusp);
  const activeHouseNum = selectedHouse >= 1 && selectedHouse <= 12 ? selectedHouse : primaryCusp;
  const activeCusp = kp.cusps[activeHouseNum - 1];
  const favSet = new Set(favorableHouses);
  const negSet = new Set(negativeHouses);

  const planetsByHouse = new Map<number, Array<{ label: string; isRetro: boolean }>>();
  for (const p of kp.planets) {
    const list = planetsByHouse.get(p.kpHouse) ?? [];
    list.push({ label: PLANET_ABBR[p.id], isRetro: p.isRetrograde });
    planetsByHouse.set(p.kpHouse, list);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="font-mono uppercase tracking-wider text-[var(--text-muted)]">
          {title}
        </span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[var(--accent-primary)]">
            <span className="w-2 h-2 rounded-sm bg-[var(--accent-wash)] border border-[var(--accent-primary)] inline-block" />
            Primary H{primaryCusp}
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--tone-positive)]">
            <span className="w-2 h-2 rounded-sm bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] inline-block" />
            Favorable
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--tone-danger)]">
            <span className="w-2 h-2 rounded-sm bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] inline-block" />
            Blocking
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 400 400"
        className="w-full max-w-[380px] mx-auto h-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
        role="img"
        aria-label={`North Indian KP Horary Placidus chart highlighting primary house ${primaryCusp}`}
      >
        {/* Outer & inner frame polygons with semantic KP house tint */}
        {NI_HOUSES.map((h) => {
          const cusp = kp.cusps[h.house - 1];
          const isPrimary = h.house === primaryCusp;
          const isFav = favSet.has(h.house);
          const isNeg = negSet.has(h.house);
          const fill = isPrimary
            ? 'var(--accent-wash)'
            : isFav
              ? 'var(--tone-positive-bg)'
              : isNeg
                ? 'var(--tone-danger-bg)'
                : 'transparent';
          const fillOpacity = isPrimary ? 0.9 : isFav || isNeg ? 0.45 : 0;

          const occupants = planetsByHouse.get(h.house) ?? [];
          const rows: string[] = [];
          for (let i = 0; i < occupants.length; i += 2) {
            rows.push(
              occupants
                .slice(i, i + 2)
                .map((o) => `${o.label}${o.isRetro ? '®' : ''}`)
                .join(' '),
            );
          }

          const isSelected = h.house === activeHouseNum;
          return (
            <g
              key={`${primaryCusp}-${h.house}`}
              role="button"
              tabIndex={0}
              aria-label={`Inspect House ${h.house} cusp: ${cusp.signName} ${cusp.degreeFormatted}`}
              onClick={() => setSelectedHouse(h.house)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedHouse(h.house);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <polygon
                points={h.points}
                fill={fill}
                fillOpacity={fillOpacity}
                stroke={
                  isSelected
                    ? 'var(--text-primary)'
                    : isPrimary
                      ? 'var(--accent-primary)'
                      : 'var(--border-subtle)'
                }
                strokeWidth={isSelected ? '2.1' : isPrimary ? '1.8' : '1.1'}
                className={isPrimary ? 'zone-wedge-breathe' : undefined}
                style={{ transition: 'fill 260ms ease, stroke 260ms ease' }}
              >
                <title>
                  {`H${h.house}: ${cusp.signName} ${cusp.degreeFormatted} · Star: ${cusp.starLord} · Sub: ${cusp.subLord} · SSL: ${cusp.subSubLord}`}
                </title>
              </polygon>

              {/* Rashi Number (1..12) */}
              <text
                x={h.signX}
                y={h.signY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="11"
                fontWeight={isPrimary ? '700' : '600'}
                fill={isPrimary ? 'var(--accent-primary)' : 'var(--text-muted)'}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {cusp.signIndex + 1}
              </text>

              {/* Planet Abbreviations (enlarged for quick legibility) */}
              {rows.map((line, idx) => {
                const yOffset = (idx - (rows.length - 1) / 2) * 18;
                return (
                  <text
                    key={`${h.house}-${idx}`}
                    x={h.cx}
                    y={h.cy + yOffset}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="15.5"
                    fontWeight="700"
                    fill="var(--text-primary)"
                    className="planet-enter"
                    style={{
                      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      animationDelay: `${Math.min(h.house * 25, 280)}ms`,
                    }}
                  >
                    {line}
                  </text>
                );
              })}

              {/* Small Lagna marker inside H1 */}
              {h.house === 1 && (
                <text
                  x={200}
                  y={42}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--accent-primary)"
                  letterSpacing="0.08em"
                >
                  ASC {kp.cusps[0].degreeFormatted.slice(0, 6)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Touch-friendly cusp inspection bar (replaces hover-only SVG <title>) */}
      {activeCusp && (
        <div
          aria-live="polite"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
        >
          <span className="font-mono font-semibold text-[var(--text-primary)]">
            H{activeHouseNum} · {activeCusp.signName} {activeCusp.degreeFormatted}
          </span>
          <span className="text-[var(--text-muted)]">
            Star <strong className="text-[var(--text-primary)]">{activeCusp.starLord}</strong> · Sub{' '}
            <strong className="text-[var(--accent-primary)]">{activeCusp.subLord}</strong> · SSL{' '}
            <strong className="text-[var(--text-primary)]">{activeCusp.subSubLord}</strong>
          </span>
        </div>
      )}
    </div>
  );
};
