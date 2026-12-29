import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import type {
  AscendantInfo,
  ChartStyle,
  PlanetId,
  PlanetPosition,
  VargaChartData,
} from '../shared/types';
import { SIGNS } from '../engine/parashari';
import { getSimpleStrengthBand, HOUSE_LIFE_TOPICS } from '../utils/parashariSimpleLabels';

export type ChartDivision = 'd1' | 'd9' | 'bhava' | 'varga';

interface VedicChartSvgProps {
  style: ChartStyle;
  division: ChartDivision;
  vargaData?: VargaChartData;
  title: string;
  subtitle: string;
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  selectedPlanet: PlanetId | null;
  onSelectPlanet: (planet: PlanetId | null) => void;
  simpleMode?: boolean;
}

interface CellOccupant {
  id: PlanetId;
  label: string;
  signName: string;
  houseNum: number;
  isRetro: boolean;
  isCombust: boolean;
  shifted: boolean;
  dignity: PlanetPosition['dignity'];
}

function buildHouseAndSignMap(
  division: ChartDivision,
  ascendant: AscendantInfo,
  planets: PlanetPosition[],
  vargaData?: VargaChartData,
): {
  lagnaSignIndex: number;
  bySign: Map<number, CellOccupant[]>;
  byHouse: Map<number, { signIndex: number; occupants: CellOccupant[] }>;
  flatOccupants: CellOccupant[];
} {
  const lagnaSignIndex =
    division === 'varga' && vargaData
      ? vargaData.lagnaSignIndex
      : division === 'd9'
        ? ascendant.navamshaSignIndex
        : ascendant.signIndex;

  const bySign = new Map<number, CellOccupant[]>();
  const byHouse = new Map<number, { signIndex: number; occupants: CellOccupant[] }>();
  const flatOccupants: CellOccupant[] = [];

  for (let i = 0; i < 12; i++) {
    bySign.set(i, []);
    const houseNum = i + 1;
    const signIndex = (lagnaSignIndex + i) % 12;
    byHouse.set(houseNum, { signIndex, occupants: [] });
  }

  for (const p of planets) {
    let houseNum = p.wholeSignHouse;
    let signIdx = p.signIndex;
    let shifted = false;

    if (division === 'varga' && vargaData) {
      const vp = vargaData.planets[p.id];
      signIdx = vp.signIndex;
      houseNum = vp.house;
    } else if (division === 'd9') {
      signIdx = p.navamshaSignIndex;
      houseNum = p.navamshaHouse;
    } else if (division === 'bhava') {
      houseNum = p.bhavaChalitHouse;
      signIdx = (ascendant.signIndex + houseNum - 1) % 12;
      shifted = p.shiftsInBhavaChalit;
    }

    const occ: CellOccupant = {
      id: p.id,
      label: p.abbreviation,
      signName: SIGNS[signIdx]?.english ?? p.signName,
      houseNum,
      // Respect actual True/Mean node retrograde speed instead of hiding Rahu/Ketu motion
      isRetro: p.isRetrograde,
      isCombust: p.isCombust,
      shifted,
      dignity: p.dignity,
    };

    bySign.get(signIdx)?.push(occ);
    byHouse.get(houseNum)?.occupants.push(occ);
    flatOccupants.push(occ);
  }

  return { lagnaSignIndex, bySign, byHouse, flatOccupants };
}

const SOUTH_SIGN_CELLS: Array<{ signIndex: number; col: number; row: number }> = [
  { signIndex: 11, col: 0, row: 0 },
  { signIndex: 0, col: 1, row: 0 },
  { signIndex: 1, col: 2, row: 0 },
  { signIndex: 2, col: 3, row: 0 },
  { signIndex: 3, col: 3, row: 1 },
  { signIndex: 4, col: 3, row: 2 },
  { signIndex: 5, col: 3, row: 3 },
  { signIndex: 6, col: 2, row: 3 },
  { signIndex: 7, col: 1, row: 3 },
  { signIndex: 8, col: 0, row: 3 },
  { signIndex: 9, col: 0, row: 2 },
  { signIndex: 10, col: 0, row: 1 },
];

const NORTH_HOUSE_GEOM: Record<
  number,
  { points: string; signX: number; signY: number; textX: number; textY: number }
> = {
  1: { points: '200,0 100,100 200,200 300,100', signX: 200, signY: 184, textX: 200, textY: 96 },
  2: { points: '0,0 200,0 100,100', signX: 100, signY: 84, textX: 100, textY: 40 },
  3: { points: '0,0 100,100 0,200', signX: 85, signY: 104, textX: 40, textY: 104 },
  4: { points: '100,100 0,200 100,300 200,200', signX: 182, signY: 204, textX: 96, textY: 204 },
  5: { points: '0,200 100,300 0,400', signX: 85, signY: 304, textX: 40, textY: 304 },
  6: { points: '0,400 100,300 200,400', signX: 100, signY: 324, textX: 100, textY: 368 },
  7: { points: '200,200 100,300 200,400 300,300', signX: 200, signY: 224, textX: 200, textY: 308 },
  8: { points: '200,400 300,300 400,400', signX: 300, signY: 324, textX: 300, textY: 368 },
  9: { points: '400,200 300,300 400,400', signX: 315, signY: 304, textX: 360, textY: 304 },
  10: { points: '300,100 200,200 300,300 400,200', signX: 218, signY: 204, textX: 304, textY: 204 },
  11: { points: '400,0 300,100 400,200', signX: 315, signY: 104, textX: 360, textY: 104 },
  12: { points: '200,0 400,0 300,100', signX: 300, signY: 84, textX: 300, textY: 40 },
};

const NORTH_SIDE_TRIANGLES = new Set([3, 5, 9, 11]);

export const VedicChartSvg: React.FC<VedicChartSvgProps> = ({
  style,
  division,
  vargaData,
  title,
  subtitle,
  ascendant,
  planets,
  selectedPlanet,
  onSelectPlanet,
  simpleMode = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [showAspectLines, setShowAspectLines] = useState(false);

  const handleDownloadSvg = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const rootStyle = getComputedStyle(document.documentElement);
    const resolveVar = (val: string | null): string | null => {
      if (!val) return val;
      return val.replace(/var\((--[^),\s]+)(?:,\s*([^)]+))?\)/g, (_m, name: string, fallback?: string) => {
        const resolved = rootStyle.getPropertyValue(name).trim();
        return resolved || fallback?.trim() || _m;
      });
    };

    const allNodes = [clone, ...Array.from(clone.querySelectorAll('*'))];
    for (const el of allNodes) {
      for (const attr of ['fill', 'stroke']) {
        const v = el.getAttribute(attr);
        if (v && v.includes('var(')) {
          const r = resolveVar(v);
          if (r) el.setAttribute(attr, r);
        }
      }
      const styleAttr = el.getAttribute('style');
      if (styleAttr && styleAttr.includes('var(')) {
        const r = resolveVar(styleAttr);
        if (r) el.setAttribute('style', r);
      }
    }

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '640');
    clone.setAttribute('height', '680');
    clone.setAttribute('viewBox', '0 -40 400 440');

    const ns = 'http://www.w3.org/2000/svg';
    const bgRect = document.createElementNS(ns, 'rect');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '-40');
    bgRect.setAttribute('width', '400');
    bgRect.setAttribute('height', '440');
    bgRect.setAttribute('fill', rootStyle.getPropertyValue('--bg-surface').trim() || '#151B2B');

    const titleEl = document.createElementNS(ns, 'text');
    titleEl.setAttribute('x', '12');
    titleEl.setAttribute('y', '-15');
    titleEl.setAttribute('fill', rootStyle.getPropertyValue('--text-primary').trim() || '#F1F0EA');
    titleEl.setAttribute('style', 'font-family: Georgia, serif; font-size: 15px; font-weight: 600;');
    titleEl.textContent = title;

    const subEl = document.createElementNS(ns, 'text');
    subEl.setAttribute('x', '388');
    subEl.setAttribute('y', '-15');
    subEl.setAttribute('text-anchor', 'end');
    subEl.setAttribute('fill', rootStyle.getPropertyValue('--text-muted').trim() || '#9AA3B5');
    subEl.setAttribute('style', 'font-family: monospace; font-size: 9.5px;');
    subEl.textContent = subtitle;

    clone.insertBefore(subEl, clone.firstChild);
    clone.insertBefore(titleEl, clone.firstChild);
    clone.insertBefore(bgRect, clone.firstChild);

    const serializer = new XMLSerializer();
    const source = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    link.href = url;
    link.download = `siddhanta-${slug || division}-${style}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const { lagnaSignIndex, bySign, byHouse, flatOccupants } = buildHouseAndSignMap(
    division,
    ascendant,
    planets,
    vargaData,
  );

  const selectedObj = selectedPlanet
    ? planets.find((p) => p.id === selectedPlanet) ?? null
    : null;
  const aspectedHouses = new Set<number>(
    division === 'd1' && selectedObj ? selectedObj.aspectsHouses : [],
  );

  const centerSubDetail =
    division === 'varga' && vargaData?.lagnaDetail
      ? vargaData.lagnaDetail
      : division === 'd1' || division === 'bhava'
        ? ascendant.degreeFormatted
        : null;

  const handleKeyToggle = (e: React.KeyboardEvent, planetId: PlanetId) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectPlanet(selectedPlanet === planetId ? null : planetId);
    }
  };

  const aspectList =
    division === 'd1' && selectedObj
      ? [...selectedObj.aspectsHouses].sort((a, b) => a - b)
      : [];

  const planetQuickList = (
    <div className="mt-3 pt-3 border-t border-[var(--border-faint)] space-y-2">
      <div
        role="group"
        aria-label={`Keyboard planet selector for ${title}`}
        className="flex flex-wrap items-center gap-1.5"
      >
        {flatOccupants.map((occ) => {
          const isSelected = selectedPlanet === occ.id;
          return (
            <button
              key={occ.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectPlanet(isSelected ? null : occ.id)}
              className={`px-2 py-1 rounded-md text-[11px] border transition-colors ${
                simpleMode ? 'font-sans' : 'font-mono tabular-nums'
              } ${
                isSelected
                  ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] text-[var(--accent-primary)] font-semibold'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-faint)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
              }`}
            >
              {simpleMode ? (
                <>
                  {occ.id} · {occ.signName}
                </>
              ) : (
                <>
                  {occ.label}
                  {occ.isRetro ? '®' : ''}
                  {occ.isCombust ? '*' : ''}
                  {occ.shifted ? '†' : ''} H{occ.houseNum}
                </>
              )}
            </button>
          );
        })}
      </div>
      {selectedObj && aspectList.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-2.5 h-2.5 rounded-[2px] border border-[var(--accent-primary)] bg-[var(--accent-wash)] shrink-0"
            />
            <span>
              <strong className="text-[var(--accent-primary)] font-semibold">
                {selectedObj.id}
              </strong>{' '}
              {simpleMode
                ? `influences ${aspectList.map((h) => HOUSE_LIFE_TOPICS[h]?.split(' & ')[0] ?? `Area ${h}`).join(', ')}`
                : `aspects ${aspectList.map((h) => `H${h}`).join(', ')}`}
            </span>
          </div>
          <button
            type="button"
            aria-pressed={showAspectLines}
            onClick={() => setShowAspectLines((v) => !v)}
            className={`px-2 py-0.5 rounded-md border text-[11px] font-medium transition-colors ${
              showAspectLines
                ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {simpleMode
              ? showAspectLines
                ? 'Hide links'
                : 'Show links'
              : showAspectLines
                ? 'Hide rays'
                : 'Show rays'}
          </button>
        </div>
      )}
      {selectedObj && division !== 'd1' && !simpleMode && (
        <div className="text-[11px] text-[var(--text-muted)]">
          Parashari Graha Drishti highlights appear on the D-1 Rashi chart.
        </div>
      )}
    </div>
  );

  if (style === 'south') {
    const cellSize = 100;
    return (
      <figure className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0">
            {title}
          </h3>
          <div className="flex items-center gap-2 min-w-0">
            <span
              title={subtitle}
              className={`text-xs text-[var(--text-muted)] truncate min-w-0 text-right ${
                simpleMode ? '' : 'font-mono tabular-nums'
              }`}
            >
              {subtitle}
            </span>
            {!simpleMode && (
              <button
                type="button"
                onClick={handleDownloadSvg}
                title={`Download ${title} as SVG`}
                aria-label={`Download ${title} chart as SVG`}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <svg
          ref={svgRef}
          viewBox="0 0 400 400"
          className="w-full max-w-[380px] mx-auto block select-none"
          role="group"
          aria-label={`${title} South Indian interactive chart`}
        >
          <rect
            x="0"
            y="0"
            width="400"
            height="400"
            fill="var(--bg-subtle)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />

          <rect
            x="100"
            y="100"
            width="200"
            height="200"
            fill="var(--bg-canvas)"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />
          <text
            x="200"
            y="182"
            textAnchor="middle"
            fill="var(--text-primary)"
            style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '19px', fontWeight: 600 }}
          >
            {title}
          </text>
          <text
            x="200"
            y="204"
            textAnchor="middle"
            fill="var(--text-muted)"
            style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}
          >
            {simpleMode ? `Rising: ${SIGNS[lagnaSignIndex].english}` : `Lagna: ${SIGNS[lagnaSignIndex].english}`}
          </text>
          {!simpleMode && centerSubDetail && (
            <text
              x="200"
              y="223"
              textAnchor="middle"
              fill="var(--accent-primary)"
              style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '10.5px' }}
            >
              {centerSubDetail}
            </text>
          )}
          <text
            x="200"
            y="252"
            textAnchor="middle"
            fill="var(--text-muted)"
            style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: '10px' }}
          >
            South Indian · Fixed Signs
          </text>

          {SOUTH_SIGN_CELLS.map(({ signIndex, col, row }) => {
            const x = col * cellSize;
            const y = row * cellSize;
            const houseNum = ((signIndex - lagnaSignIndex + 12) % 12) + 1;
            const isLagna = signIndex === lagnaSignIndex;
            const isAspected = aspectedHouses.has(houseNum);
            const occupants = bySign.get(signIndex) ?? [];
            const dense = occupants.length >= 5;

            return (
              <g key={signIndex}>
                <rect
                  x={x}
                  y={y}
                  width={cellSize}
                  height={cellSize}
                  fill={
                    isAspected
                      ? 'var(--accent-wash)'
                      : isLagna
                        ? 'var(--bg-elevated)'
                        : 'var(--bg-subtle)'
                  }
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                  style={{ transition: 'fill 220ms ease' }}
                />
                {isLagna && (
                  <>
                    <line
                      x1={x}
                      y1={y + 18}
                      x2={x + 18}
                      y2={y}
                      stroke="var(--accent-primary)"
                      strokeWidth="1.25"
                    />
                    <line
                      x1={x}
                      y1={y + 24}
                      x2={x + 24}
                      y2={y}
                      stroke="var(--accent-primary)"
                      strokeWidth="1"
                    />
                  </>
                )}
                <text
                  x={x + 92}
                  y={y + 15}
                  textAnchor="end"
                  fill="var(--text-muted)"
                  style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '9.5px' }}
                >
                  {SIGNS[signIndex].short} · H{houseNum}
                </text>
                {isLagna && (
                  <text
                    x={x + 8}
                    y={y + 92}
                    fill="var(--accent-primary)"
                    style={{
                      fontFamily: 'JetBrains Mono, monospace',
                      fontSize: '9.5px',
                      fontWeight: 600,
                    }}
                  >
                    Asc
                  </text>
                )}

                {occupants.map((occ, idx) => {
                  const pCol = idx % 2;
                  const pRow = Math.floor(idx / 2);
                  const px = x + 8 + pCol * 46;
                  const py = y + (dense ? 34 : 38) + pRow * (dense ? 17 : 21);
                  const isSelected = selectedPlanet === occ.id;
                  const suffix = simpleMode
                    ? ''
                    : `${occ.isRetro ? '®' : ''}${occ.isCombust ? '*' : ''}${occ.shifted ? '†' : ''}`;
                  const simpleBand = getSimpleStrengthBand(occ.dignity).band;
                  const occFill = isSelected
                    ? 'var(--accent-primary)'
                    : simpleMode
                      ? simpleBand === 'Strong'
                        ? 'var(--tone-positive)'
                        : simpleBand === 'Needs Care'
                          ? 'var(--tone-warning)'
                          : 'var(--text-primary)'
                      : occ.shifted
                        ? 'var(--tone-warning)'
                        : 'var(--text-primary)';
                  return (
                    <g
                      key={occ.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      aria-label={
                        simpleMode
                          ? `${occ.id} in ${occ.signName}`
                          : `${occ.id} in ${occ.signName}, House ${occ.houseNum}${occ.isRetro ? ', Retrograde' : ''}${occ.isCombust ? ', Combust' : ''}${occ.shifted ? ', Shifted in Bhava Chalit' : ''}`
                      }
                      onClick={() => onSelectPlanet(isSelected ? null : occ.id)}
                      onKeyDown={(e) => handleKeyToggle(e, occ.id)}
                      className="cursor-pointer hover:opacity-80 transition-opacity focus:outline-none"
                    >
                      <text
                        x={px}
                        y={py}
                        fill={occFill}
                        style={{
                          fontFamily: 'JetBrains Mono, monospace',
                          fontSize: dense ? '13px' : '15px',
                          fontWeight: isSelected ? 700 : 600,
                        }}
                      >
                        {occ.label}
                        {suffix}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {SOUTH_SIGN_CELLS.map(({ signIndex, col, row }) => {
            const houseNum = ((signIndex - lagnaSignIndex + 12) % 12) + 1;
            if (!aspectedHouses.has(houseNum)) return null;
            return (
              <rect
                key={`aspect-ring-${signIndex}`}
                x={col * cellSize + 1.5}
                y={row * cellSize + 1.5}
                width={cellSize - 3}
                height={cellSize - 3}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="1.75"
                strokeOpacity="0.85"
                pointerEvents="none"
              />
            );
          })}

          {showAspectLines &&
            division === 'd1' &&
            selectedObj &&
            (() => {
              const fromCell = SOUTH_SIGN_CELLS.find((c) => c.signIndex === selectedObj.signIndex);
              if (!fromCell) return null;
              const fx = fromCell.col * cellSize + 50;
              const fy = fromCell.row * cellSize + 50;
              return aspectList.map((targetHouse) => {
                const tSign = (lagnaSignIndex + targetHouse - 1) % 12;
                const toCell = SOUTH_SIGN_CELLS.find((c) => c.signIndex === tSign);
                if (!toCell) return null;
                const tx = toCell.col * cellSize + 50;
                const ty = toCell.row * cellSize + 50;
                return (
                  <g key={`ray-s-${targetHouse}`} pointerEvents="none">
                    <line
                      x1={fx}
                      y1={fy}
                      x2={tx}
                      y2={ty}
                      stroke="var(--accent-primary)"
                      strokeWidth="1.25"
                      strokeDasharray="4 3"
                      strokeOpacity="0.65"
                    />
                    <circle cx={tx} cy={ty} r="3" fill="var(--accent-primary)" fillOpacity="0.75" />
                  </g>
                );
              });
            })()}
        </svg>
        {planetQuickList}
      </figure>
    );
  }

  return (
    <figure className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0">
          {title}
        </h3>
        <div className="flex items-center gap-2 min-w-0">
          <span
            title={subtitle}
            className={`text-xs text-[var(--text-muted)] truncate min-w-0 text-right ${
              simpleMode ? '' : 'font-mono tabular-nums'
            }`}
          >
            {subtitle}
          </span>
          {!simpleMode && (
            <button
              type="button"
              onClick={handleDownloadSvg}
              title={`Download ${title} as SVG`}
              aria-label={`Download ${title} chart as SVG`}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 400 400"
        className="w-full max-w-[380px] mx-auto block select-none"
        role="group"
        aria-label={`${title} North Indian interactive diamond chart`}
      >
        <rect
          x="0"
          y="0"
          width="400"
          height="400"
          fill="var(--bg-subtle)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />

        {Object.entries(NORTH_HOUSE_GEOM).map(([hKey, geom]) => {
          const houseNum = Number(hKey);
          const entry = byHouse.get(houseNum)!;
          const signNumber = entry.signIndex + 1;
          const isLagna = houseNum === 1;
          const isAspected = aspectedHouses.has(houseNum);

          const lines: CellOccupant[][] = [];
          for (let i = 0; i < entry.occupants.length; i += 2) {
            lines.push(entry.occupants.slice(i, i + 2));
          }

          return (
            <g key={houseNum}>
              <polygon
                points={geom.points}
                fill={
                  isAspected
                    ? 'var(--accent-wash)'
                    : isLagna
                      ? 'var(--bg-elevated)'
                      : 'var(--bg-subtle)'
                }
                stroke="var(--border-subtle)"
                strokeWidth="1"
                style={{ transition: 'fill 220ms ease' }}
              />
              <text
                x={geom.signX}
                y={geom.signY}
                textAnchor="middle"
                fill={isLagna || isAspected ? 'var(--accent-primary)' : 'var(--text-muted)'}
                style={{
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '11px',
                  fontWeight: isLagna || isAspected ? 600 : 400,
                }}
              >
                {signNumber}
                {isLagna ? ' Asc' : ''}
              </text>

              {lines.map((pair, lineIdx) => {
                const dense = entry.occupants.length >= 3;
                const isSideTriangle = NORTH_SIDE_TRIANGLES.has(houseNum);
                const rowStep = dense ? 16 : 19;
                const startY =
                  geom.textY - ((lines.length - 1) * rowStep) / 2 + lineIdx * rowStep;
                const pairOffset = isSideTriangle ? 20 : 22;
                return (
                  <g key={lineIdx}>
                    {pair.map((occ, idx) => {
                      const isSelected = selectedPlanet === occ.id;
                      const suffix = simpleMode
                        ? ''
                        : `${occ.isRetro ? '®' : ''}${occ.isCombust ? '*' : ''}${occ.shifted ? '†' : ''}`;
                      const offsetX = pair.length === 2 ? (idx === 0 ? -pairOffset : pairOffset) : 0;
                      const simpleBand = getSimpleStrengthBand(occ.dignity).band;
                      const occFill = isSelected
                        ? 'var(--accent-primary)'
                        : simpleMode
                          ? simpleBand === 'Strong'
                            ? 'var(--tone-positive)'
                            : simpleBand === 'Needs Care'
                              ? 'var(--tone-warning)'
                              : 'var(--text-primary)'
                          : occ.shifted
                            ? 'var(--tone-warning)'
                            : 'var(--text-primary)';
                      return (
                        <g
                          key={`${division}-${vargaData?.id ?? ''}-${occ.id}`}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          aria-label={
                            simpleMode
                              ? `${occ.id} in ${occ.signName}`
                              : `${occ.id} in ${occ.signName}, House ${occ.houseNum}${occ.isRetro ? ', Retrograde' : ''}${occ.isCombust ? ', Combust' : ''}${occ.shifted ? ', Shifted in Bhava Chalit' : ''}`
                          }
                          onClick={() => onSelectPlanet(isSelected ? null : occ.id)}
                          onKeyDown={(e) => handleKeyToggle(e, occ.id)}
                          className="cursor-pointer hover:opacity-80 transition-opacity focus:outline-none planet-enter"
                          style={{ animationDelay: `${(houseNum % 4) * 28}ms` }}
                        >
                          {isSelected && (
                            <circle
                              cx={geom.textX + offsetX}
                              cy={startY - 4}
                              r="15"
                              fill="none"
                              stroke="var(--accent-primary)"
                              strokeWidth="1.2"
                              strokeDasharray={!simpleMode && occ.isRetro ? '2.5 3' : undefined}
                              className={`pointer-events-none ${!simpleMode && occ.isRetro ? 'retro-dash-creep' : 'planet-halo-breathe'}`}
                            />
                          )}
                          <text
                            x={geom.textX + offsetX}
                            y={startY}
                            textAnchor="middle"
                            fill={occFill}
                            style={{
                              fontFamily: 'JetBrains Mono, monospace',
                              fontSize: dense ? '13px' : '15px',
                              fontWeight: isSelected ? 700 : 600,
                            }}
                          >
                            {occ.label}
                            {suffix}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </g>
          );
        })}

        <line x1="0" y1="0" x2="400" y2="400" stroke="var(--border-subtle)" strokeWidth="1" />
        <line x1="400" y1="0" x2="0" y2="400" stroke="var(--border-subtle)" strokeWidth="1" />
        <polygon
          points="200,0 0,200 200,400 400,200"
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="1"
        />

        {Object.entries(NORTH_HOUSE_GEOM).map(([hKey, geom]) => {
          const houseNum = Number(hKey);
          if (!aspectedHouses.has(houseNum)) return null;
          return (
            <polygon
              key={`aspect-ring-${houseNum}`}
              points={geom.points}
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="1.75"
              strokeOpacity="0.85"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          );
        })}

        {showAspectLines &&
          division === 'd1' &&
          selectedObj &&
          (() => {
            const fromGeom = NORTH_HOUSE_GEOM[selectedObj.wholeSignHouse];
            if (!fromGeom) return null;
            return aspectList.map((targetHouse) => {
              const toGeom = NORTH_HOUSE_GEOM[targetHouse];
              if (!toGeom) return null;
              return (
                <g key={`ray-n-${targetHouse}`} pointerEvents="none">
                  <line
                    x1={fromGeom.textX}
                    y1={fromGeom.textY}
                    x2={toGeom.textX}
                    y2={toGeom.textY}
                    stroke="var(--accent-primary)"
                    strokeWidth="1.25"
                    strokeDasharray="4 3"
                    strokeOpacity="0.65"
                  />
                  <circle
                    cx={toGeom.textX}
                    cy={toGeom.textY}
                    r="3"
                    fill="var(--accent-primary)"
                    fillOpacity="0.8"
                  />
                </g>
              );
            });
          })()}
      </svg>
      {planetQuickList}
    </figure>
  );
};
