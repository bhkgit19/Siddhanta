import React, { useMemo, useState } from 'react';
import type { AscendantInfo, PlanetId, PlanetPosition } from '../shared/types';

interface CosmicHeroCenterpieceProps {
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  onSelectPlanet?: (planet: PlanetId) => void;
}

const SIGN_ABBR = [
  'Ari',
  'Tau',
  'Gem',
  'Can',
  'Leo',
  'Vir',
  'Lib',
  'Sco',
  'Sag',
  'Cap',
  'Aqu',
  'Pis',
] as const;

// Dark-safe luminous planetary ring tints (soft, never neon)
const PLANET_RING_COLORS: Record<PlanetId, string> = {
  Sun: 'var(--accent-primary)',
  Moon: 'var(--text-primary)',
  Mars: 'var(--tone-danger)',
  Mercury: 'var(--tone-positive)',
  Jupiter: 'var(--tone-warning)',
  Venus: 'var(--accent-secondary)',
  Saturn: 'var(--accent-secondary)',
  Rahu: 'var(--text-muted)',
  Ketu: 'var(--text-muted)',
};

const TITHI_NAMES = [
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashthi',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dwadashi',
  'Trayodashi',
  'Chaturdashi',
  'Purnima',
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashthi',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dwadashi',
  'Trayodashi',
  'Chaturdashi',
  'Amavasya',
] as const;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function getAspectOffsets(planetId: PlanetId): number[] {
  // Classical Parashari full-aspect house offsets (converted to degrees from planet)
  if (planetId === 'Mars') return [90, 180, 210]; // 4th, 7th, 8th
  if (planetId === 'Jupiter') return [120, 180, 240]; // 5th, 7th, 9th
  if (planetId === 'Saturn') return [60, 180, 270]; // 3rd, 7th, 10th
  return [180]; // 7th aspect for others
}

function isStrongDignity(dignity: string): boolean {
  const low = dignity.toLowerCase();
  return low.includes('exalt') || low.includes('own') || low.includes('moolatrikona');
}

/**
 * Minimal antique-celestial natal wheel & live natal lunar phase centerpiece.
 * Renders all 12 sidereal signs and 9 Grahas at exact Swiss Ephemeris longitudes,
 * adapting seamlessly across Midnight Celestial, Vedic Manuscript, and Obsidian Earth themes.
 */
export function CosmicHeroCenterpiece({
  ascendant,
  planets,
  onSelectPlanet,
}: CosmicHeroCenterpieceProps) {
  const [hoveredPlanet, setHoveredPlanet] = useState<PlanetPosition | null>(null);
  const [pinnedPlanet, setPinnedPlanet] = useState<PlanetPosition | null>(null);
  const activePlanet = hoveredPlanet ?? pinnedPlanet;

  const cx = 180;
  const cy = 180;
  const outerR = 160;
  const signBandR = 135;
  const planetOrbitR = 104;
  const innerR = 66;

  const lonToSvgAngle = (lon: number) => 180 - (lon - ascendant.longitude);

  const lunarMeta = useMemo(() => {
    const sun = planets.find((p) => p.id === 'Sun');
    const moon = planets.find((p) => p.id === 'Moon');
    if (!sun || !moon) {
      return {
        elongation: 0,
        illuminationPct: 50,
        paksha: 'Shukla' as const,
        tithiName: 'Pratipada',
        phaseLabel: 'Waxing',
      };
    }
    const elongation = ((moon.longitude - sun.longitude) % 360 + 360) % 360;
    const rad = (elongation * Math.PI) / 180;
    const illuminationPct = Math.round(((1 - Math.cos(rad)) / 2) * 100);
    const tithiIdx = Math.min(29, Math.floor(elongation / 12));
    const paksha = elongation < 180 ? ('Shukla' as const) : ('Krishna' as const);
    let phaseLabel = 'Waxing Crescent';
    if (elongation < 15 || elongation >= 345) phaseLabel = 'New Moon';
    else if (elongation < 75) phaseLabel = 'Waxing Crescent';
    else if (elongation < 105) phaseLabel = 'First Quarter';
    else if (elongation < 165) phaseLabel = 'Waxing Gibbous';
    else if (elongation < 195) phaseLabel = 'Full Moon';
    else if (elongation < 255) phaseLabel = 'Waning Gibbous';
    else if (elongation < 285) phaseLabel = 'Last Quarter';
    else phaseLabel = 'Waning Crescent';

    return {
      elongation,
      illuminationPct,
      paksha,
      tithiName: TITHI_NAMES[tithiIdx] ?? 'Pratipada',
      phaseLabel,
    };
  }, [planets]);

  const placedPlanets = useMemo(() => {
    const sorted = [...planets]
      .map((p) => ({
        planet: p,
        trueAngle: ((lonToSvgAngle(p.longitude) % 360) + 360) % 360,
        displayAngle: ((lonToSvgAngle(p.longitude) % 360) + 360) % 360,
      }))
      .sort((a, b) => a.displayAngle - b.displayAngle);

    const minSep = 16.5;
    for (let pass = 0; pass < 14; pass++) {
      for (let i = 0; i < sorted.length; i++) {
        const curr = sorted[i];
        const next = sorted[(i + 1) % sorted.length];
        let gap = next.displayAngle - curr.displayAngle;
        if (i === sorted.length - 1) gap += 360;
        if (gap < minSep) {
          const push = (minSep - gap) / 2;
          curr.displayAngle = (curr.displayAngle - push + 360) % 360;
          next.displayAngle = (next.displayAngle + push) % 360;
        }
      }
    }

    return sorted.map((item) => ({
      planet: item.planet,
      trueAngle: item.trueAngle,
      displayAngle: item.displayAngle,
      radius: planetOrbitR,
    }));
  }, [planets, ascendant.longitude]);

  const moonR = 20;
  const phaseAngleRad = (lunarMeta.elongation * Math.PI) / 180;
  const rx = Math.abs(Math.cos(phaseAngleRad)) * moonR;
  const isWaxing = lunarMeta.elongation < 180;
  const isGibbous = lunarMeta.elongation > 90 && lunarMeta.elongation < 270;

  const litArc = useMemo(() => {
    const topY = cy - moonR;
    const botY = cy + moonR;
    if (lunarMeta.illuminationPct <= 2) return '';
    if (lunarMeta.illuminationPct >= 98) {
      return `M ${cx} ${topY} A ${moonR} ${moonR} 0 1 1 ${cx} ${botY} A ${moonR} ${moonR} 0 1 1 ${cx} ${topY} Z`;
    }
    const outerSweep = isWaxing ? 1 : 0;
    const innerSweep = isWaxing ? (isGibbous ? 1 : 0) : isGibbous ? 0 : 1;
    return `M ${cx} ${topY} A ${moonR} ${moonR} 0 0 ${outerSweep} ${cx} ${botY} A ${rx.toFixed(2)} ${moonR} 0 0 ${innerSweep} ${cx} ${topY} Z`;
  }, [lunarMeta.illuminationPct, isWaxing, isGibbous, rx]);

  return (
    <div className="relative w-full max-w-[330px] shrink-0 flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 360 360"
        className="block w-full aspect-square max-w-[330px] select-none"
        role="img"
        aria-label={`Minimal sidereal natal wheel with ${ascendant.signName} rising and ${lunarMeta.phaseLabel} natal lunar phase`}
        onMouseLeave={() => setHoveredPlanet(null)}
      >
        <defs>
          <radialGradient id="siddhanta-wheel-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.16" />
            <stop offset="55%" stopColor="var(--accent-secondary)" stopOpacity="0.06" />
            <stop offset="100%" stopColor="var(--bg-surface)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle ambient celestial halo */}
        <circle cx={cx} cy={cy} r={outerR + 14} fill="url(#siddhanta-wheel-glow)" />

        {/* Concentric star-chart rings */}
        <circle
          cx={cx}
          cy={cy}
          r={outerR}
          fill="var(--bg-subtle)"
          stroke="var(--border-subtle)"
          strokeWidth="1"
          pathLength={1}
          className="celestial-draw"
        />
        {/* Ultra-slow drifting degree tick ring (ambient celestial motion) */}
        <g className="celestial-orbit-drift pointer-events-none" opacity="0.32" aria-hidden="true">
          {Array.from({ length: 36 }, (_, idx) => {
            const ang = idx * 10;
            const p1 = polarToCartesian(cx, cy, outerR + 3, ang);
            const p2 = polarToCartesian(cx, cy, outerR + (idx % 3 === 0 ? 8 : 5.5), ang);
            return (
              <line
                key={idx}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="var(--accent-primary)"
                strokeWidth={idx % 3 === 0 ? '1' : '0.6'}
              />
            );
          })}
        </g>
        <circle
          cx={cx}
          cy={cy}
          r={signBandR}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="1"
        />
        <circle
          cx={cx}
          cy={cy}
          r={planetOrbitR}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="0.75"
          strokeDasharray="2 4"
          opacity="0.7"
        />
        <circle
          cx={cx}
          cy={cy}
          r={innerR}
          fill="var(--bg-canvas)"
          stroke="var(--border-subtle)"
          strokeWidth="1"
        />

        {/* 12 Sidereal Zodiac Spokes & Sign Labels */}
        {Array.from({ length: 12 }, (_, signIdx) => {
          const cuspAngle = lonToSvgAngle(signIdx * 30);
          const midAngle = lonToSvgAngle(signIdx * 30 + 15);
          const innerPt = polarToCartesian(cx, cy, signBandR, cuspAngle);
          const outerPt = polarToCartesian(cx, cy, outerR, cuspAngle);
          const labelPt = polarToCartesian(cx, cy, (outerR + signBandR) / 2, midAngle);
          const isAscSign = signIdx === ascendant.signIndex;

          return (
            <g key={signIdx}>
              <line
                x1={innerPt.x}
                y1={innerPt.y}
                x2={outerPt.x}
                y2={outerPt.y}
                stroke="var(--border-subtle)"
                strokeWidth="0.9"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9.5"
                fontFamily="var(--font-sans)"
                fontWeight={isAscSign ? '600' : '500'}
                fill={isAscSign ? 'var(--accent-primary)' : 'var(--text-muted)'}
                letterSpacing="0.06em"
              >
                {SIGN_ABBR[signIdx].toUpperCase()}
              </text>
            </g>
          );
        })}

        {/* Horizon Axis (Ascendant 9 o'clock — Descendant 3 o'clock) */}
        <line
          x1={cx - signBandR}
          y1={cy}
          x2={cx - innerR}
          y2={cy}
          stroke="var(--accent-primary)"
          strokeWidth="1.25"
        />
        <line
          x1={cx + innerR}
          y1={cy}
          x2={cx + signBandR}
          y2={cy}
          stroke="var(--border-subtle)"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />
        {/* Ascendant Pointer Triangle */}
        <polygon
          points={`${cx - outerR - 5},${cy} ${cx - outerR + 3},${cy - 4} ${cx - outerR + 3},${cy + 4}`}
          fill="var(--accent-primary)"
        />

        {/* Live Drishti Aspect Rays on Hover / Tap */}
        {activePlanet && (() => {
          const src = placedPlanets.find((p) => p.planet.id === activePlanet.id);
          if (!src) return null;
          const srcPt = polarToCartesian(cx, cy, src.radius, src.displayAngle);
          return (
            <g className="pointer-events-none" aria-hidden="true">
              {getAspectOffsets(activePlanet.id).map((offsetDeg) => {
                const targetAngle = ((src.trueAngle - offsetDeg) % 360 + 360) % 360;
                const tgtPt = polarToCartesian(cx, cy, signBandR, targetAngle);
                return (
                  <line
                    key={offsetDeg}
                    x1={srcPt.x}
                    y1={srcPt.y}
                    x2={tgtPt.x}
                    y2={tgtPt.y}
                    stroke="var(--accent-primary)"
                    strokeWidth="1.15"
                    strokeOpacity="0.6"
                    pathLength={1}
                    className="celestial-draw"
                  />
                );
              })}
            </g>
          );
        })()}

        {/* Planetary Positions */}
        {placedPlanets.map(({ planet, trueAngle, displayAngle, radius }, idx) => {
          const pt = polarToCartesian(cx, cy, radius, displayAngle);
          const badgeRim = polarToCartesian(cx, cy, radius + 10.5, displayAngle);
          const trueRim = polarToCartesian(cx, cy, signBandR, trueAngle);
          const isHovered = activePlanet?.id === planet.id;
          const isDimmed = activePlanet !== null && !isHovered;
          const strongDignity = isStrongDignity(planet.dignity);
          const color = PLANET_RING_COLORS[planet.id];

          return (
            <g
              key={planet.id}
              data-planet-id={planet.id}
              className="planet-enter"
              style={{
                animationDelay: `${Math.min(idx * 45, 360)}ms`,
                opacity: isDimmed ? 0.34 : 1,
                transition: 'opacity 180ms ease',
              }}
            >
              <line
                x1={badgeRim.x}
                y1={badgeRim.y}
                x2={trueRim.x}
                y2={trueRim.y}
                stroke={isHovered ? 'var(--accent-primary)' : 'var(--border-subtle)'}
                strokeWidth={isHovered ? '1.35' : '0.9'}
                className="pointer-events-none"
              />
              {/* Soft breathing halo for Exalted / Own / Moolatrikona planets */}
              {strongDignity && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={14}
                  fill="none"
                  stroke={color}
                  strokeWidth="1"
                  className="pointer-events-none planet-halo-breathe"
                />
              )}
              {/* Slow reverse-dashed micro-ring for retrograde planets */}
              {planet.isRetrograde && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={12.8}
                  fill="none"
                  stroke={color}
                  strokeWidth="0.9"
                  strokeDasharray="2.5 3.5"
                  strokeOpacity="0.65"
                  className="pointer-events-none retro-dash-creep"
                />
              )}
              {isHovered && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={14.5}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="1.2"
                  strokeOpacity="0.6"
                  className="pointer-events-none"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={10.5}
                fill={isHovered ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                stroke={isHovered ? 'var(--accent-primary)' : color}
                strokeWidth={isHovered ? '1.5' : '1.1'}
                className="pointer-events-none"
                style={{ transition: 'fill 140ms ease, stroke 140ms ease' }}
              />
              <text
                x={pt.x}
                y={pt.y + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="8.5"
                fontFamily="var(--font-mono)"
                fontWeight="600"
                fill={isHovered ? 'var(--accent-ink)' : color}
                className="pointer-events-none"
              >
                {planet.abbreviation}
              </text>
              {/* Fixed, non-resizing transparent hit area prevents hover edge jitter (18px radius for touch) */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={17}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPlanet(planet)}
                onMouseLeave={() =>
                  setHoveredPlanet((prev) => (prev?.id === planet.id ? null : prev))
                }
                onClick={() => {
                  if (pinnedPlanet?.id === planet.id) {
                    onSelectPlanet?.(planet.id);
                  } else {
                    setPinnedPlanet(planet);
                  }
                }}
              />
            </g>
          );
        })}

        {/* Center Lunar Phase Orb */}
        <g className="pointer-events-none">
          <circle
            cx={cx}
            cy={cy - 4}
            r={moonR}
            fill="var(--bg-surface)"
            stroke="var(--accent-primary)"
            strokeWidth="1"
            strokeOpacity="0.65"
          />
          {litArc && (
            <g transform="translate(0, -4)">
              <path d={litArc} fill="var(--text-primary)" fillOpacity="0.92" />
            </g>
          )}
          <text
            x={cx}
            y={cy - moonR - 13}
            textAnchor="middle"
            fontSize="7.5"
            fontFamily="var(--font-mono)"
            fill="var(--accent-primary)"
            letterSpacing="0.04em"
          >
            {lunarMeta.illuminationPct}% LIT
          </text>
          <text
            x={cx}
            y={cy + moonR + 10}
            textAnchor="middle"
            fontSize="7.2"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--text-primary)"
            letterSpacing="0.08em"
          >
            {lunarMeta.paksha.toUpperCase()}
          </text>
          <text
            x={cx}
            y={cy + moonR + 21}
            textAnchor="middle"
            fontSize="7.2"
            fontFamily="var(--font-sans)"
            fontWeight="500"
            fill="var(--text-muted)"
            letterSpacing="0.06em"
          >
            {lunarMeta.tithiName.toUpperCase()}
          </text>
        </g>
      </svg>

      {/* Fixed-height readout prevents layout shift and works on both hover & touch tap */}
      <div
        data-testid="hero-planet-readout"
        className="mt-2 w-full min-h-[42px] flex items-center justify-center text-center text-xs leading-5 text-[var(--text-muted)] tabular-nums px-1"
      >
        {activePlanet ? (
          <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
            <span>
              <span className="font-semibold text-[var(--text-primary)]">{activePlanet.id}</span> ·{' '}
              {activePlanet.signName} {activePlanet.degreeFormatted} · {activePlanet.nakshatraName}{' '}
              P{activePlanet.pada}
            </span>
            {onSelectPlanet && (
              <button
                type="button"
                onClick={() => onSelectPlanet(activePlanet.id)}
                className="text-[var(--accent-primary)] font-medium hover:underline whitespace-nowrap"
              >
                Chart →
              </button>
            )}
          </span>
        ) : (
          <span className="line-clamp-2">
            {lunarMeta.phaseLabel} · Tap or hover any planet to inspect its degree &amp; aspects
          </span>
        )}
      </div>
    </div>
  );
}
