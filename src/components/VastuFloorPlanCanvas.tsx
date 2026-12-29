import React, { useRef } from 'react';
import type { VastuMarkerEvaluation, VastuPlotDimensions, VastuZone8 } from '../shared/types';
import { BRAHMASTHANA_HALF_EXTENT, VASTU_FEATURES } from '../engine/vastu';
import type { BlueprintRoomRect } from '../engine/vastuBlueprintGenerator';

interface VastuFloorPlanCanvasProps {
  presetId: string;
  customRooms?: BlueprintRoomRect[] | null;
  uploadedImageUrl: string | null;
  northAngleDeg: number;
  center: { x: number; y: number };
  plotDimensions: VastuPlotDimensions;
  evaluations: VastuMarkerEvaluation[];
  selectedMarkerId: string | null;
  interactionMode: 'place_marker' | 'set_center';
  activeFeatureLabel: string;
  showSpokes: boolean;
  show16Zones: boolean;
  showMandala: boolean;
  showMarma?: boolean;
  highlightZone?: VastuZone8 | null;
  transitBadges?: Array<{ zone: VastuZone8; label: string; isSpecial?: boolean }>;
  onCanvasClick: (x: number, y: number) => void;
  onSelectMarker: (id: string) => void;
  onMoveMarker?: (id: string, x: number, y: number) => void;
}

const ZONE8_CENTER_DEG: Record<Exclude<VastuZone8, 'CENTER'>, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

const VIEW_SIZE = 540;
const FRAME_PAD = 44;
const MAX_FRAME = VIEW_SIZE - FRAME_PAD * 2; // 452px max dimension

function computeFrameBox(dims: VastuPlotDimensions): {
  x0: number;
  y0: number;
  w: number;
  h: number;
} {
  const aspect = dims.width / Math.max(1, dims.length);
  let w = MAX_FRAME;
  let h = MAX_FRAME;
  if (aspect > 1) {
    h = Math.max(180, MAX_FRAME / aspect);
  } else if (aspect < 1) {
    w = Math.max(180, MAX_FRAME * aspect);
  }
  return {
    x0: (VIEW_SIZE - w) / 2,
    y0: (VIEW_SIZE - h) / 2,
    w,
    h,
  };
}

function verdictStroke(verdict: VastuMarkerEvaluation['verdict']): string {
  switch (verdict) {
    case 'Auspicious':
      return '#16A34A'; // deeper emerald green (clearly richer than Acceptable)
    case 'Acceptable':
      return '#6EE7B7'; // light/normal mint green (distinct from amber Imbalanced)
    case 'Imbalanced':
      return 'var(--tone-warning)';
    case 'Safety Override Active':
      return 'var(--tone-danger)';
  }
}

const CARDINAL_LABELS = [
  { label: 'N', deg: 0, primary: true },
  { label: 'NE', deg: 45, primary: false },
  { label: 'E', deg: 90, primary: false },
  { label: 'SE', deg: 135, primary: false },
  { label: 'S', deg: 180, primary: false },
  { label: 'SW', deg: 225, primary: false },
  { label: 'W', deg: 270, primary: false },
  { label: 'NW', deg: 315, primary: false },
];

const SUB_LABELS_16 = [
  { label: 'NNE', deg: 22.5 },
  { label: 'ENE', deg: 67.5 },
  { label: 'ESE', deg: 112.5 },
  { label: 'SSE', deg: 157.5 },
  { label: 'SSW', deg: 202.5 },
  { label: 'WSW', deg: 247.5 },
  { label: 'WNW', deg: 292.5 },
  { label: 'NNW', deg: 337.5 },
];

const SPOKE_BOUNDARIES_8 = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];
const SPOKE_BOUNDARIES_16 = [
  11.25, 33.75, 56.25, 78.75, 101.25, 123.75, 146.25, 168.75,
  191.25, 213.75, 236.25, 258.75, 281.25, 303.75, 326.25, 348.75,
];

/**
 * Ray-intersects a direction vector originating from (cx, cy) against the
 * floor-plan bounding box, pushing the label cleanly outside the frame edge.
 * Guarantees perimeter N/NE/E/... labels stay locked to the spokes even when
 * the Brahmasthana center is moved or the plot is rectangular.
 */
function projectLabelToFramePerimeter(
  cx: number,
  cy: number,
  screenDegClockwiseFromUp: number,
  frame: { x0: number; y0: number; w: number; h: number },
  offsetOut = 18,
): { x: number; y: number } {
  const rad = (screenDegClockwiseFromUp * Math.PI) / 180;
  const vx = Math.sin(rad);
  const vy = -Math.cos(rad);
  const eps = 1e-6;
  let tMin = Infinity;

  if (vx > eps) tMin = Math.min(tMin, (frame.x0 + frame.w - cx) / vx);
  if (vx < -eps) tMin = Math.min(tMin, (frame.x0 - cx) / vx);
  if (vy > eps) tMin = Math.min(tMin, (frame.y0 + frame.h - cy) / vy);
  if (vy < -eps) tMin = Math.min(tMin, (frame.y0 - cy) / vy);

  const px = cx + vx * (tMin + offsetOut);
  const py = cy + vy * (tMin + offsetOut);
  return {
    x: Math.max(18, Math.min(VIEW_SIZE - 18, px)),
    y: Math.max(15, Math.min(VIEW_SIZE - 15, py)),
  };
}

const BuiltInArchitecturalBlueprint: React.FC<{
  presetId: string;
  frame: { x0: number; y0: number; w: number; h: number };
}> = ({ presetId, frame }) => {
  const { x0, y0, w, h } = frame;

  if (presetId === 'corner-flat-rotated') {
    return (
      <g aria-hidden="true">
        <rect x={x0} y={y0} width={w} height={h} fill="var(--bg-subtle)" stroke="var(--text-primary)" strokeWidth="3" />
        <line x1={x0 + w * 0.42} y1={y0} x2={x0 + w * 0.42} y2={y0 + h * 0.36} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0 + w * 0.42} y1={y0 + h * 0.36} x2={x0 + w} y2={y0 + h * 0.36} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0} y1={y0 + h * 0.58} x2={x0 + w * 0.48} y2={y0 + h * 0.58} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0 + w * 0.48} y1={y0 + h * 0.58} x2={x0 + w * 0.48} y2={y0 + h} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0 + w * 0.56} y1={y0 + h * 0.64} x2={x0 + w} y2={y0 + h * 0.64} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0 + w * 0.16} y1={y0} x2={x0 + w * 0.38} y2={y0} stroke="var(--tone-positive)" strokeWidth="5" />
        <line x1={x0 + w} y1={y0 + h * 0.22} x2={x0 + w} y2={y0 + h * 0.4} stroke="var(--accent-primary)" strokeWidth="5" />
        <text x={x0 + w * 0.2} y={y0 + h * 0.2} fontSize="10" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
          STUDY / BALCONY
        </text>
        <text x={x0 + w * 0.72} y={y0 + h * 0.2} fontSize="10" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
          BATH &amp; ENTRY
        </text>
        <text x={x0 + w * 0.24} y={y0 + h * 0.8} fontSize="10" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
          MASTER SUITE
        </text>
        <text x={x0 + w * 0.76} y={y0 + h * 0.84} fontSize="10" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
          KITCHEN
        </text>
      </g>
    );
  }

  if (presetId === 'safety-override-demo') {
    return (
      <g aria-hidden="true">
        <rect x={x0} y={y0} width={w} height={h} fill="var(--bg-subtle)" stroke="var(--text-primary)" strokeWidth="3" />
        <line x1={x0 + w * 0.38} y1={y0} x2={x0 + w * 0.38} y2={y0 + h * 0.42} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0} y1={y0 + h * 0.42} x2={x0 + w * 0.38} y2={y0 + h * 0.42} stroke="var(--text-muted)" strokeWidth="1.5" />
        <rect
          x={x0 + w * 0.41}
          y={y0 + h * 0.41}
          width={w * 0.18}
          height={h * 0.2}
          fill="var(--bg-elevated)"
          stroke="var(--text-muted)"
          strokeWidth="1.5"
        />
        <rect x={x0 + w * 0.37} y={y0 + h * 0.4} width="9" height="9" fill="var(--text-primary)" />
        <rect x={x0 + w * 0.62} y={y0 + h * 0.4} width="9" height="9" fill="var(--text-primary)" />
        <rect x={x0 + w * 0.62} y={y0 + h * 0.65} width="9" height="9" fill="var(--text-primary)" />
        <line x1={x0 + w * 0.64} y1={y0 + h * 0.66} x2={x0 + w} y2={y0 + h * 0.66} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0 + w * 0.64} y1={y0 + h * 0.66} x2={x0 + w * 0.64} y2={y0 + h} stroke="var(--text-muted)" strokeWidth="1.5" />
        <line x1={x0 + w * 0.8} y1={y0} x2={x0 + w * 0.94} y2={y0} stroke="var(--tone-danger)" strokeWidth="5" />
        <line x1={x0 + w * 0.4} y1={y0 + h} x2={x0 + w * 0.62} y2={y0 + h} stroke="var(--tone-positive)" strokeWidth="5" />
        <text x={x0 + w * 0.19} y={y0 + h * 0.2} fontSize="10" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
          BEDROOM
        </text>
        <text x={x0 + w * 0.82} y={y0 + h * 0.84} fontSize="10" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
          KITCHEN
        </text>
        <text x={x0 + w * 0.5} y={y0 + h * 0.36} fontSize="9" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
          STRUCTURAL COLUMNS (DO NOT CUT)
        </text>
      </g>
    );
  }

  // Default: urban-2bhk-north
  return (
    <g aria-hidden="true">
      <rect x={x0} y={y0} width={w} height={h} fill="var(--bg-subtle)" stroke="var(--text-primary)" strokeWidth="3" />
      <line x1={x0 + w * 0.36} y1={y0} x2={x0 + w * 0.36} y2={y0 + h * 0.38} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0} y1={y0 + h * 0.38} x2={x0 + w * 0.36} y2={y0 + h * 0.38} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0} y1={y0 + h * 0.62} x2={x0 + w * 0.3} y2={y0 + h * 0.62} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0 + w * 0.3} y1={y0 + h * 0.38} x2={x0 + w * 0.3} y2={y0 + h * 0.62} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0 + w * 0.42} y1={y0 + h * 0.62} x2={x0 + w * 0.42} y2={y0 + h} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0 + w * 0.3} y1={y0 + h * 0.62} x2={x0 + w * 0.42} y2={y0 + h * 0.62} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0 + w * 0.65} y1={y0 + h * 0.62} x2={x0 + w} y2={y0 + h * 0.62} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0 + w * 0.65} y1={y0 + h * 0.62} x2={x0 + w * 0.65} y2={y0 + h} stroke="var(--text-muted)" strokeWidth="1.5" />
      <line x1={x0 + w * 0.72} y1={y0} x2={x0 + w * 0.72} y2={y0 + h * 0.25} stroke="var(--text-muted)" strokeWidth="1.2" strokeDasharray="4 3" />
      <line x1={x0 + w * 0.72} y1={y0 + h * 0.25} x2={x0 + w} y2={y0 + h * 0.25} stroke="var(--text-muted)" strokeWidth="1.2" strokeDasharray="4 3" />
      <line x1={x0 + w * 0.44} y1={y0} x2={x0 + w * 0.6} y2={y0} stroke="var(--accent-primary)" strokeWidth="5" />
      <line x1={x0 + w} y1={y0 + h * 0.32} x2={x0 + w} y2={y0 + h * 0.56} stroke="var(--tone-positive)" strokeWidth="5" />
      <text x={x0 + w * 0.18} y={y0 + h * 0.09} fontSize="9" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
        BEDROOM 2 / STUDY
      </text>
      <text x={x0 + w * 0.15} y={y0 + h * 0.46} fontSize="9.5" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
        BATH
      </text>
      <text x={x0 + w * 0.21} y={y0 + h * 0.94} fontSize="9.5" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
        MASTER BEDROOM
      </text>
      <text x={x0 + w * 0.82} y={y0 + h * 0.94} fontSize="9.5" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
        KITCHEN
      </text>
      <text x={x0 + w * 0.86} y={y0 + h * 0.08} fontSize="9" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
        ISHANYA
      </text>
      <text x={x0 + w * 0.62} y={y0 + h * 0.46} fontSize="10" fill="var(--text-muted)" fontFamily="monospace" textAnchor="middle">
        LIVING &amp; DINING
      </text>
    </g>
  );
};

const CustomRoomsBlueprint: React.FC<{
  rooms: BlueprintRoomRect[];
  frame: { x0: number; y0: number; w: number; h: number };
}> = ({ rooms, frame }) => {
  const { x0, y0, w, h } = frame;
  return (
    <g aria-hidden="true">
      <rect
        x={x0}
        y={y0}
        width={w}
        height={h}
        fill="var(--bg-subtle)"
        stroke="var(--text-primary)"
        strokeWidth="3"
      />
      {rooms.map((r) => {
        const rx = x0 + r.x * w;
        const ry = y0 + r.y * h;
        const rw = r.w * w;
        const rh = r.h * h;
        const fill =
          r.kind === 'open'
            ? 'var(--bg-canvas)'
            : r.kind === 'wet'
              ? 'var(--bg-elevated)'
              : r.kind === 'sacred'
                ? 'var(--accent-wash)'
                : 'var(--bg-subtle)';
        const fontSize = rw < 90 || rh < 65 ? 7.5 : 9;
        return (
          <g key={r.id}>
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              fill={fill}
              stroke="var(--text-muted)"
              strokeWidth={r.kind === 'open' ? '1.2' : '1.5'}
              strokeDasharray={r.kind === 'open' || r.kind === 'sacred' ? '4 3' : undefined}
            />
            {r.kind === 'stair' &&
              Array.from({ length: 5 }, (_, i) => {
                const sy = ry + ((i + 1) * rh) / 6;
                return (
                  <line
                    key={i}
                    x1={rx + 4}
                    y1={sy}
                    x2={rx + rw - 4}
                    y2={sy}
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                );
              })}
            {r.doorWall === 'top' && (
              <line x1={rx + rw * 0.35} y1={ry} x2={rx + rw * 0.65} y2={ry} stroke="var(--accent-primary)" strokeWidth="5" />
            )}
            {r.doorWall === 'bottom' && (
              <line x1={rx + rw * 0.35} y1={ry + rh} x2={rx + rw * 0.65} y2={ry + rh} stroke="var(--accent-primary)" strokeWidth="5" />
            )}
            {r.windowWall === 'top' && (
              <line x1={rx + rw * 0.25} y1={ry} x2={rx + rw * 0.75} y2={ry} stroke="#16A34A" strokeWidth="4" />
            )}
            {r.windowWall === 'bottom' && (
              <line x1={rx + rw * 0.25} y1={ry + rh} x2={rx + rw * 0.75} y2={ry + rh} stroke="#16A34A" strokeWidth="4" />
            )}
            {r.windowWall === 'left' && (
              <line x1={rx} y1={ry + rh * 0.25} x2={rx} y2={ry + rh * 0.75} stroke="#16A34A" strokeWidth="4" />
            )}
            {r.windowWall === 'right' && (
              <line x1={rx + rw} y1={ry + rh * 0.25} x2={rx + rw} y2={ry + rh * 0.75} stroke="#16A34A" strokeWidth="4" />
            )}
            <text
              x={rx + rw / 2}
              y={ry + 12}
              fontSize={fontSize}
              fill="var(--text-muted)"
              fontFamily="monospace"
              textAnchor="middle"
            >
              {r.label}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const VastuFloorPlanCanvas: React.FC<VastuFloorPlanCanvasProps> = ({
  presetId,
  customRooms = null,
  uploadedImageUrl,
  northAngleDeg,
  center,
  plotDimensions,
  evaluations,
  selectedMarkerId,
  interactionMode,
  activeFeatureLabel,
  showSpokes,
  show16Zones,
  showMandala,
  showMarma = false,
  highlightZone = null,
  transitBadges = [],
  onCanvasClick,
  onSelectMarker,
  onMoveMarker,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef<{ id: string; moved: boolean } | null>(null);
  const suppressClickRef = useRef<boolean>(false);

  const frame = computeFrameBox(plotDimensions);
  const toSvgX = (nx: number) => frame.x0 + nx * frame.w;
  const toSvgY = (ny: number) => frame.y0 + ny * frame.h;

  const cx = toSvgX(center.x);
  const cy = toSvgY(center.y);
  const brahmaW = BRAHMASTHANA_HALF_EXTENT * 2 * frame.w;
  const brahmaH = BRAHMASTHANA_HALF_EXTENT * 2 * frame.h;
  const rayLen = Math.hypot(frame.w, frame.h);

  function clientToNormalized(clientX: number, clientY: number): { x: number; y: number } | null {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const svgX = ((clientX - rect.left) / rect.width) * VIEW_SIZE;
    const svgY = ((clientY - rect.top) / rect.height) * VIEW_SIZE;
    const nx = Math.max(0.03, Math.min(0.97, (svgX - frame.x0) / frame.w));
    const ny = Math.max(0.03, Math.min(0.97, (svgY - frame.y0) / frame.h));
    return { x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) };
  }

  function handlePointerClick(e: React.MouseEvent<SVGSVGElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    const pos = clientToNormalized(e.clientX, e.clientY);
    if (pos) onCanvasClick(pos.x, pos.y);
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingRef.current || !onMoveMarker) return;
    const pos = clientToNormalized(e.clientX, e.clientY);
    if (!pos) return;
    draggingRef.current.moved = true;
    onMoveMarker(draggingRef.current.id, pos.x, pos.y);
  }

  function handleSvgPointerUp() {
    if (draggingRef.current?.moved) {
      suppressClickRef.current = true;
    }
    draggingRef.current = null;
  }

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-faint)] text-xs">
        <div className="text-[var(--text-muted)]">
          {interactionMode === 'set_center' ? (
            <span className="font-semibold text-[var(--tone-danger)]">
              Click anywhere on the floor plan to relocate the Brahmasthana center
            </span>
          ) : (
            <span>
              Click floor plan to place:{' '}
              <strong className="text-[var(--text-primary)]">{activeFeatureLabel}</strong>
            </span>
          )}
        </div>
        <div className="font-mono tabular-nums text-[var(--text-muted)]">
          N = {Math.round(northAngleDeg)}° · {plotDimensions.width}×{plotDimensions.length}{' '}
          {plotDimensions.unit} · Ctr ({Math.round(center.x * 100)}%, {Math.round(center.y * 100)}%)
        </div>
      </div>

      <div className="w-full max-w-[540px] mx-auto">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
          role="img"
          aria-label="Interactive Vastu floor-plan with calibrated True North compass, 8/16 directional zones, and markers"
          onClick={handlePointerClick}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          className={`w-full h-auto block select-none touch-none ${
            interactionMode === 'set_center' ? 'cursor-crosshair' : 'cursor-cell'
          }`}
        >
          <defs>
            <clipPath id="vastu-plan-clip">
              <rect x={frame.x0} y={frame.y0} width={frame.w} height={frame.h} />
            </clipPath>
          </defs>

          <rect x="0" y="0" width={VIEW_SIZE} height={VIEW_SIZE} fill="var(--bg-canvas)" />

          {/* Layer 1: Uploaded floor plan OR Customized blueprint OR Built-in architectural blueprint */}
          {uploadedImageUrl ? (
            <g>
              <rect
                x={frame.x0}
                y={frame.y0}
                width={frame.w}
                height={frame.h}
                fill="var(--bg-surface)"
                stroke="var(--text-primary)"
                strokeWidth="2"
              />
              <image
                href={uploadedImageUrl}
                x={frame.x0}
                y={frame.y0}
                width={frame.w}
                height={frame.h}
                preserveAspectRatio="none"
              />
            </g>
          ) : customRooms && customRooms.length > 0 ? (
            <CustomRoomsBlueprint rooms={customRooms} frame={frame} />
          ) : (
            <BuiltInArchitecturalBlueprint presetId={presetId} frame={frame} />
          )}

          {/* Layer 2: Optional 9x9 Vastu Purusha Mandala Grid */}
          {showMandala && (
            <g clipPath="url(#vastu-plan-clip)" aria-hidden="true">
              {Array.from({ length: 8 }, (_, idx) => {
                const frac = (idx + 1) / 9;
                const isMajor = (idx + 1) % 3 === 0;
                return (
                  <React.Fragment key={idx}>
                    <line
                      x1={frame.x0 + frac * frame.w}
                      y1={frame.y0}
                      x2={frame.x0 + frac * frame.w}
                      y2={frame.y0 + frame.h}
                      stroke={isMajor ? 'var(--accent-primary)' : 'var(--border-subtle)'}
                      strokeWidth={isMajor ? '1' : '0.6'}
                      strokeOpacity={isMajor ? '0.6' : '0.45'}
                    />
                    <line
                      x1={frame.x0}
                      y1={frame.y0 + frac * frame.h}
                      x2={frame.x0 + frame.w}
                      y2={frame.y0 + frac * frame.h}
                      stroke={isMajor ? 'var(--accent-primary)' : 'var(--border-subtle)'}
                      strokeWidth={isMajor ? '1' : '0.6'}
                      strokeOpacity={isMajor ? '0.6' : '0.45'}
                    />
                  </React.Fragment>
                );
              })}
            </g>
          )}

          {/* Layer 2b: Optional Marma & Mahamarma Diagonals */}
          {showMarma && (
            <g clipPath="url(#vastu-plan-clip)" aria-hidden="true">
              <line
                x1={frame.x0}
                y1={frame.y0}
                x2={frame.x0 + frame.w}
                y2={frame.y0 + frame.h}
                stroke="var(--tone-warning)"
                strokeWidth="1.25"
                strokeDasharray="6 4"
                strokeOpacity="0.6"
              />
              <line
                x1={frame.x0 + frame.w}
                y1={frame.y0}
                x2={frame.x0}
                y2={frame.y0 + frame.h}
                stroke="var(--tone-warning)"
                strokeWidth="1.25"
                strokeDasharray="6 4"
                strokeOpacity="0.6"
              />
              <circle
                cx={cx}
                cy={cy}
                r={Math.min(frame.w, frame.h) * 0.08}
                fill="none"
                stroke="var(--tone-warning)"
                strokeWidth="1.25"
                strokeDasharray="2 2"
                strokeOpacity="0.7"
              />
            </g>
          )}

          {/* Layer 2c: Optional Active Dasha-Lord Zone Highlight Wedge */}
          {highlightZone && highlightZone !== 'CENTER' && (
            <g clipPath="url(#vastu-plan-clip)" aria-hidden="true">
              {(() => {
                const midDeg = ZONE8_CENTER_DEG[highlightZone] + northAngleDeg;
                const a1 = ((midDeg - 22.5) * Math.PI) / 180;
                const a2 = ((midDeg + 22.5) * Math.PI) / 180;
                const x1 = cx + Math.sin(a1) * rayLen;
                const y1 = cy - Math.cos(a1) * rayLen;
                const x2 = cx + Math.sin(a2) * rayLen;
                const y2 = cy - Math.cos(a2) * rayLen;
                return (
                  <polygon
                    points={`${cx},${cy} ${x1},${y1} ${x2},${y2}`}
                    fill="var(--accent-primary)"
                    fillOpacity="0.16"
                    stroke="var(--accent-primary)"
                    strokeWidth="1.2"
                    strokeOpacity="0.45"
                    className="zone-wedge-breathe"
                  />
                );
              })()}
            </g>
          )}

          {/* Layer 3: Calibrated 8-Zone / 16-Zone Spokes & Proportional Brahmasthana Rectangle */}
          {(showSpokes || show16Zones) && (
            <g clipPath="url(#vastu-plan-clip)" aria-hidden="true">
              {show16Zones &&
                SPOKE_BOUNDARIES_16.map((deg) => {
                  const rad = ((deg + northAngleDeg) * Math.PI) / 180;
                  return (
                    <line
                      key={`z16-${deg}`}
                      x1={cx}
                      y1={cy}
                      x2={cx + Math.sin(rad) * rayLen}
                      y2={cy - Math.cos(rad) * rayLen}
                      stroke="var(--text-muted)"
                      strokeWidth="0.7"
                      strokeDasharray="2 3"
                      strokeOpacity="0.35"
                    />
                  );
                })}
              {(showSpokes || show16Zones) &&
                SPOKE_BOUNDARIES_8.map((deg) => {
                  const rad = ((deg + northAngleDeg) * Math.PI) / 180;
                  return (
                    <line
                      key={`z8-${deg}`}
                      x1={cx}
                      y1={cy}
                      x2={cx + Math.sin(rad) * rayLen}
                      y2={cy - Math.cos(rad) * rayLen}
                      stroke="var(--accent-primary)"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                      strokeOpacity="0.42"
                    />
                  );
                })}
              {/* True North Sightline */}
              {(() => {
                const nRad = (northAngleDeg * Math.PI) / 180;
                const nx2 = cx + Math.sin(nRad) * (Math.min(frame.w, frame.h) * 0.48);
                const ny2 = cy - Math.cos(nRad) * (Math.min(frame.w, frame.h) * 0.48);
                return (
                  <line
                    x1={cx}
                    y1={cy}
                    x2={nx2}
                    y2={ny2}
                    stroke="var(--tone-danger)"
                    strokeWidth="1.5"
                    strokeOpacity="0.65"
                  />
                );
              })()}
              {/* Proportional Brahmasthana Rectangle */}
              <rect
                x={cx - brahmaW / 2}
                y={cy - brahmaH / 2}
                width={brahmaW}
                height={brahmaH}
                fill="var(--accent-primary)"
                fillOpacity="0.06"
                stroke="var(--accent-primary)"
                strokeWidth="1.25"
                strokeDasharray="3 3"
              />
            </g>
          )}

          {/* Center Brahmasthana Crosshair */}
          <g aria-hidden="true">
            <circle cx={cx} cy={cy} r="5" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="2" />
            <circle cx={cx} cy={cy} r="1.8" fill="var(--accent-primary)" />
          </g>

          {/* Outer Perimeter Direction Labels (Anchored to active Brahmasthana center cx, cy!) */}
          {(showSpokes || show16Zones) && (
            <g aria-hidden="true">
              {show16Zones &&
                SUB_LABELS_16.map((item) => {
                  const pos = projectLabelToFramePerimeter(
                    cx,
                    cy,
                    item.deg + northAngleDeg,
                    frame,
                    16,
                  );
                  return (
                    <g key={item.label}>
                      <rect
                        x={pos.x - 15}
                        y={pos.y - 7}
                        width="30"
                        height="14"
                        rx="2"
                        fill="var(--bg-elevated)"
                        stroke="var(--border-subtle)"
                        strokeWidth="0.7"
                      />
                      <text
                        x={pos.x}
                        y={pos.y + 3}
                        textAnchor="middle"
                        fontSize="7.5"
                        fontWeight="600"
                        fontFamily="monospace"
                        fill="var(--text-muted)"
                      >
                        {item.label}
                      </text>
                    </g>
                  );
                })}

              {CARDINAL_LABELS.map((item) => {
                const pos = projectLabelToFramePerimeter(
                  cx,
                  cy,
                  item.deg + northAngleDeg,
                  frame,
                  show16Zones ? 28 : 18,
                );
                return (
                  <g key={item.label}>
                    <rect
                      x={pos.x - 13}
                      y={pos.y - 9}
                      width="26"
                      height="18"
                      rx="2"
                      fill={item.primary ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                      stroke={item.primary ? 'var(--accent-primary)' : 'var(--border-subtle)'}
                      strokeWidth="1"
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="monospace"
                      fill={item.primary ? 'var(--accent-ink)' : 'var(--text-primary)'}
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Layer 4b: Optional Live Transit (Gochara) Perimeter Badges */}
          {transitBadges.length > 0 && (
            <g aria-hidden="true">
              {(() => {
                const byZone = new Map<VastuZone8, Array<{ label: string; isSpecial?: boolean }>>();
                for (const b of transitBadges) {
                  const arr = byZone.get(b.zone) ?? [];
                  arr.push({ label: b.label, isSpecial: b.isSpecial });
                  byZone.set(b.zone, arr);
                }
                return Array.from(byZone.entries()).map(([zone, items]) => {
                  if (zone === 'CENTER') return null;
                  const deg = ZONE8_CENTER_DEG[zone] + northAngleDeg;
                  const pos = projectLabelToFramePerimeter(cx, cy, deg, frame, show16Zones ? -22 : -18);
                  const txt = items.map((i) => i.label).join(' ');
                  const hasSpecial = items.some((i) => i.isSpecial);
                  const pillW = Math.max(28, txt.length * 6.5 + 10);
                  return (
                    <g key={`tr-${zone}`} className="planet-enter">
                      <rect
                        x={pos.x - pillW / 2}
                        y={pos.y - 8}
                        width={pillW}
                        height={16}
                        rx="8"
                        fill={hasSpecial ? 'var(--tone-warning-bg)' : 'var(--bg-surface)'}
                        stroke={hasSpecial ? 'var(--tone-warning)' : 'var(--accent-primary)'}
                        strokeWidth="1.2"
                      />
                      <text
                        x={pos.x}
                        y={pos.y + 3}
                        textAnchor="middle"
                        fontSize="8"
                        fontWeight="700"
                        fontFamily="monospace"
                        fill={hasSpecial ? 'var(--tone-warning)' : 'var(--accent-primary)'}
                      >
                        {txt}
                      </text>
                    </g>
                  );
                });
              })()}
            </g>
          )}

          {/* Layer 5: Placed Feature Markers */}
          {evaluations.map((ev) => {
            const mx = toSvgX(ev.x);
            const my = toSvgY(ev.y);
            const spec = VASTU_FEATURES[ev.type];
            const ringColor = verdictStroke(ev.verdict);
            const isSelected = ev.id === selectedMarkerId;
            const tag = ev.entrancePada32
              ? ev.entrancePada32.code
              : show16Zones
                ? ev.zone16 === 'CENTER'
                  ? 'CTR'
                  : ev.zone16
                : ev.zone8 === 'CENTER'
                  ? 'CTR'
                  : ev.zone8;
            return (
              <g
                key={ev.id}
                role="button"
                tabIndex={0}
                aria-label={`${ev.label} in ${ev.zone16} (${ev.verdict}) — drag to reposition`}
                onPointerDown={(e) => {
                  if (!onMoveMarker || interactionMode !== 'place_marker') return;
                  e.stopPropagation();
                  (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                  onSelectMarker(ev.id);
                  draggingRef.current = { id: ev.id, moved: false };
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectMarker(ev.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectMarker(ev.id);
                  }
                }}
                className="cursor-grab active:cursor-grabbing planet-enter"
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
                  transform: isSelected ? 'scale(1.07)' : 'scale(1)',
                }}
              >
                {isSelected && (
                  <circle
                    cx={mx}
                    cy={my}
                    r="21"
                    fill="none"
                    stroke="var(--text-primary)"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  cx={mx}
                  cy={my}
                  r="16"
                  fill="var(--bg-surface)"
                  stroke={ringColor}
                  strokeWidth="2.5"
                />
                <text
                  x={mx}
                  y={my + 3.5}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="monospace"
                  fill={ringColor}
                >
                  {spec.shortAbbr}
                </text>
                <rect
                  x={mx - 17}
                  y={my + 18}
                  width="34"
                  height="13"
                  rx="2"
                  fill="var(--text-primary)"
                  fillOpacity="0.9"
                />
                <text
                  x={mx}
                  y={my + 27.5}
                  textAnchor="middle"
                  fontSize="8"
                  fontFamily="monospace"
                  fill="var(--bg-surface)"
                >
                  {tag}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact Legend Bar */}
      <div className="mt-3 pt-2.5 border-t border-[var(--border-faint)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#15803D]" /> Auspicious
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#6EE7B7]" /> Acceptable
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[var(--tone-warning)]" /> Imbalanced
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[var(--tone-danger)]" /> Safety Override
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 border border-[var(--accent-primary)] bg-[var(--accent-primary)]/15" />{' '}
          Brahmasthana
        </span>
        <span className="ml-auto text-[10px] font-mono text-[var(--text-muted)]">
          Drag any pin to reposition
        </span>
      </div>
    </div>
  );
};
