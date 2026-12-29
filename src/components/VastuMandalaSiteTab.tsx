import React, { useMemo, useState } from 'react';
import type { VastuMarkerEvaluation, VastuPlotDimensions } from '../shared/types';
import {
  MANDALA_9X9_DEVTA_GRID,
  PLOT_SHAPE_CATALOG,
  VASTU_DEVTAS_45,
  computeAyadiShadvarga,
  evaluateBhoomiPariksha,
  evaluateMarmaDiagonals,
  type PlotShapeId,
  type SiteAuditInput,
} from '../engine/vastuAdvanced';

interface VastuMandalaSiteTabProps {
  plotDimensions: VastuPlotDimensions;
  center: { x: number; y: number };
  evaluations: VastuMarkerEvaluation[];
}

function statusClass(status: string): string {
  if (status === 'Auspicious' || status.startsWith('Favorable')) {
    return 'bg-[#15803D]/20 border-[#15803D]/60 text-[#16A34A]';
  }
  if (status === 'Balanced') {
    return 'bg-[#6EE7B7]/15 border-[#6EE7B7]/45 text-[#6EE7B7]';
  }
  return 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)] text-[var(--tone-warning)]';
}

export const VastuMandalaSiteTab: React.FC<VastuMandalaSiteTabProps> = ({
  plotDimensions,
  center,
  evaluations,
}) => {
  const [selectedDevtaId, setSelectedDevtaId] = useState<string>('Brahma');
  const [plotShapeId, setPlotShapeId] = useState<PlotShapeId>('rectangle');
  const [siteInput, setSiteInput] = useState<SiteAuditInput>({
    slopeDir: 'ne_n_e',
    veethiShoola: 'none',
    waterNearby: 'none',
    tallMassNearby: 'none',
  });

  const selectedDevta = VASTU_DEVTAS_45[selectedDevtaId] ?? VASTU_DEVTAS_45.Brahma;
  const selectedShape =
    PLOT_SHAPE_CATALOG.find((s) => s.id === plotShapeId) ?? PLOT_SHAPE_CATALOG[0];

  const marmaAlerts = useMemo(
    () => evaluateMarmaDiagonals(evaluations, center),
    [evaluations, center],
  );
  const ayadi = useMemo(() => computeAyadiShadvarga(plotDimensions), [plotDimensions]);
  const siteFindings = useMemo(() => evaluateBhoomiPariksha(siteInput), [siteInput]);

  return (
    <div className="space-y-6">
      {/* 1. Interactive 45 Devtas — 9×9 Paramashayika Mandala */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-faint)] pb-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              45 Devtas — Vastu Purusha Mandala (9×9 Paramashayika)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Click any cell in the 81-pada grid to inspect Brahma, the 4 inner cardinal fields,
              8 inner corner pairs, or 32 outer ring deities (North up, West left, East right).
            </p>
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            1 Brahma + 4 Inner + 8 Corners + 32 Outer = 45 Devtas
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] gap-5 items-start">
          <div className="overflow-x-auto no-scrollbar">
            <div className="sm:hidden text-[10px] font-mono text-[var(--text-muted)] text-right pb-1">
              Swipe grid →
            </div>
            <div className="grid grid-cols-9 gap-0.5 min-w-[460px] max-w-[620px] mx-auto border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
              {MANDALA_9X9_DEVTA_GRID.map((row, rIdx) =>
                row.map((devtaId, cIdx) => {
                  const info = VASTU_DEVTAS_45[devtaId];
                  const active = selectedDevtaId === devtaId;
                  return (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      onClick={() => setSelectedDevtaId(devtaId)}
                      title={`${info.name} (${info.direction})`}
                      className={`aspect-square flex items-center justify-center p-0.5 text-[9px] sm:text-[10px] leading-tight text-center font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--text-primary)] font-bold'
                          : devtaId === 'Brahma'
                            ? 'bg-[var(--accent-wash)] text-[var(--text-primary)] border-[var(--accent-border)] hover:border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-faint)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <span className="truncate w-full">{info.id.slice(0, 6)}</span>
                    </button>
                  );
                }),
              )}
            </div>
            <div className="flex justify-between max-w-[620px] mx-auto px-1 pt-1.5 text-[10px] font-mono text-[var(--text-muted)]">
              <span>W (West)</span>
              <span>N (Top) · S (Bottom)</span>
              <span>E (East)</span>
            </div>
          </div>

          <aside className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2.5 text-xs">
            <div className="text-[11px] font-mono text-[var(--accent-primary)] uppercase tracking-wider">
              {selectedDevta.ring}
            </div>
            <h4 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              {selectedDevta.name}
            </h4>
            <div className="font-mono text-[11px] text-[var(--text-muted)]">
              Sector: {selectedDevta.direction}
            </div>
            <div className="pt-2 border-t border-[var(--border-faint)] space-y-1.5">
              <p className="text-[var(--text-primary)] leading-relaxed">
                <strong>Classical Attribute:</strong> {selectedDevta.attribute}
              </p>
              <p className="text-[var(--text-muted)] leading-relaxed">
                <strong className="text-[var(--text-primary)]">Practical Focus:</strong>{' '}
                {selectedDevta.practicalFocus}
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* 2. Marma & Mahamarma Diagonal Check */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Marma &amp; Mahamarma Diagonal Check
          </h3>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {marmaAlerts.length === 0 ? 'Clear' : `${marmaAlerts.length} heavy fixture(s) near diagonal`}
          </span>
        </div>
        {marmaAlerts.length === 0 ? (
          <div className="p-3 bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] text-xs text-[var(--tone-positive)]">
            No heavy utility markers (stairs, toilets, septic, kitchen, overhead tank, or electrical panel) sit closely along the NE–SW / NW–SE Marma diagonals or central Mahamarma intersection.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {marmaAlerts.map((alert) => (
              <article
                key={alert.markerId}
                className="p-3.5 bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] text-xs space-y-1"
              >
                <div className="font-semibold text-[var(--tone-warning)]">
                  {alert.label} · {alert.kind}
                </div>
                <p className="text-[var(--text-primary)] leading-relaxed">{alert.detail}</p>
                <p className="text-[var(--text-muted)] leading-relaxed">{alert.nonStructuralTip}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 3. Plot Shape, Cuts & Extensions (Kshaya / Vriddhi) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Plot Shape, Cuts &amp; Extensions (Kshaya / Vriddhi)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Select the overall shape of your plot or apartment footprint to review classical directional balance.
            </p>
          </div>
          <select
            aria-label="Select plot shape"
            value={plotShapeId}
            onChange={(e) => setPlotShapeId(e.target.value as PlotShapeId)}
            className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            {PLOT_SHAPE_CATALOG.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <article className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-sm text-[var(--text-primary)]">
                {selectedShape.label}
              </span>{' '}
              <span className="font-mono text-[var(--text-muted)]">({selectedShape.sanskritTerm})</span>
            </div>
            <span className={`px-2 py-0.5 border font-semibold ${statusClass(selectedShape.assessment)}`}>
              {selectedShape.assessment}
            </span>
          </div>
          <p className="text-[var(--text-primary)] leading-relaxed">{selectedShape.effect}</p>
          <p className="text-[var(--text-muted)] leading-relaxed">
            <strong className="text-[var(--text-primary)]">Non-structural guidance:</strong>{' '}
            {selectedShape.nonStructuralTip}
          </p>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">{selectedShape.citation}</div>
        </article>
      </section>

      {/* 4. Ayadi Shadvarga Calculator */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Ayadi Shadvarga Proportion Check (Mayamata Ch. 16)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Calculated live from your Plot Size ({plotDimensions.width} × {plotDimensions.length}{' '}
              {plotDimensions.unit} → {ayadi.widthHasta} × {ayadi.lengthHasta} Hasta, Area ≈{' '}
              {ayadi.areaSqHasta} sq. Hasta).
            </p>
          </div>
          <span className={`px-2 py-0.5 border text-xs font-semibold ${statusClass(ayadi.ayaVsVyaya)}`}>
            {ayadi.ayaVsVyaya}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Aya (Inflow)</div>
            <div className="font-mono text-lg font-bold text-[var(--text-primary)]">{ayadi.aya.value}</div>
            <div className="text-[10px] text-[var(--text-muted)]">mod 12</div>
          </div>
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Vyaya (Outflow)</div>
            <div className="font-mono text-lg font-bold text-[var(--text-primary)]">{ayadi.vyaya.value}</div>
            <div className="text-[10px] text-[var(--text-muted)]">mod 10</div>
          </div>
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Yoni (Orientation)</div>
            <div className={`font-semibold text-xs mt-1 ${ayadi.yoni.isFavorable ? 'text-[var(--tone-positive)]' : 'text-[var(--tone-warning)]'}`}>
              #{ayadi.yoni.value} · {ayadi.yoni.label.split(' (')[0]}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">{ayadi.yoni.label.split(' (')[1]?.replace(')', '')}</div>
          </div>
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Nakshatra</div>
            <div className="font-semibold text-sm text-[var(--text-primary)] mt-1">{ayadi.nakshatra.name}</div>
            <div className="text-[10px] text-[var(--text-muted)]">#{ayadi.nakshatra.index} / 27</div>
          </div>
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Vara (Day)</div>
            <div className={`font-semibold text-sm mt-1 ${ayadi.vara.isBenefic ? 'text-[var(--tone-positive)]' : 'text-[var(--text-primary)]'}`}>
              {ayadi.vara.name}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">{ayadi.vara.isBenefic ? 'Benefic day' : 'Neutral/Active'}</div>
          </div>
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Tithi &amp; Ayus</div>
            <div className="font-semibold text-xs text-[var(--text-primary)] mt-1">{ayadi.tithi.paksha}</div>
            <div className="text-[10px] font-mono text-[var(--text-muted)]">Ayus index {ayadi.ayus}</div>
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-canvas)] border border-[var(--border-faint)] p-3 leading-relaxed">
          <strong className="text-[var(--text-primary)]">Classical Caution:</strong> {ayadi.cautionNote}
        </p>
      </section>

      {/* 5. Bhoomi Pariksha & Veethi Shoola (Site & Surroundings Checklist) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div>
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Bhoomi Pariksha &amp; Veethi Shoola (Site &amp; Surroundings)
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Record plot slope, road T-junction hits, nearby water bodies, and tall neighboring structures.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Slope / Drainage Direction</span>
            <select
              value={siteInput.slopeDir}
              onChange={(e) => setSiteInput((s) => ({ ...s, slopeDir: e.target.value as SiteAuditInput['slopeDir'] }))}
              className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="ne_n_e">Downward to N / NE / E</option>
              <option value="level">Level / Engineered Grade</option>
              <option value="se_nw">Downward to SE / NW</option>
              <option value="sw_s_w">Downward to SW / S / W</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Road Hit (Veethi Shoola)</span>
            <select
              value={siteInput.veethiShoola}
              onChange={(e) => setSiteInput((s) => ({ ...s, veethiShoola: e.target.value as SiteAuditInput['veethiShoola'] }))}
              className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="none">None (Normal Road)</option>
              <option value="n_ne_e">North / NE / East Hit</option>
              <option value="nw">Northwest Hit</option>
              <option value="se">Southeast Hit</option>
              <option value="s_sw_w">South / SW / West Hit</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Nearby Water / Open Space</span>
            <select
              value={siteInput.waterNearby}
              onChange={(e) => setSiteInput((s) => ({ ...s, waterNearby: e.target.value as SiteAuditInput['waterNearby'] }))}
              className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="none">None / Balanced</option>
              <option value="ne_n_e">North / NE / East</option>
              <option value="sw_s_w">South / SW / West</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Tall Building / Hill Nearby</span>
            <select
              value={siteInput.tallMassNearby}
              onChange={(e) => setSiteInput((s) => ({ ...s, tallMassNearby: e.target.value as SiteAuditInput['tallMassNearby'] }))}
              className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="none">None / Open Sides</option>
              <option value="sw_s_w">South / SW / West</option>
              <option value="ne_n_e">North / NE / East</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {siteFindings.map((f) => (
            <div key={f.label} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[var(--text-primary)]">{f.label}</strong>
                <span className={`px-2 py-0.5 border font-semibold text-[10px] ${statusClass(f.status)}`}>
                  {f.status}
                </span>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">{f.detail}</p>
              <p className="text-[var(--text-muted)] leading-relaxed">{f.tip}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
