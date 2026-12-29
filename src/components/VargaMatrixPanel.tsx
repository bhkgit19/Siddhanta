import React from 'react';
import type {
  Phase2ParashariBundle,
  PlanetId,
  VargaId,
} from '../shared/types';
import { SIGNS, getNakshatraInfo, getSignDignityHint } from '../engine/parashari';
import { ALL_PLANETS, VARGA_LIST } from '../engine/vargas';

interface VargaMatrixPanelProps {
  phase2: Phase2ParashariBundle;
  activeVargaId: VargaId;
  onSelectVarga: (vargaId: VargaId) => void;
  selectedPlanet: PlanetId | null;
  onSelectPlanet: (planet: PlanetId | null) => void;
  /** When true, renders only the Planetary Avasthas table (used in Simple mode). */
  onlyAvasthas?: boolean;
}

export const VargaMatrixPanel: React.FC<VargaMatrixPanelProps> = ({
  phase2,
  activeVargaId,
  onSelectVarga,
  selectedPlanet,
  onSelectPlanet,
  onlyAvasthas = false,
}) => {
  const avasthasSection = (
    <section
      className={`${
        onlyAvasthas ? '' : 'xl:col-span-5'
      } min-w-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden`}
    >
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-baseline justify-between gap-2">
        <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          Planetary Avasthas
        </h3>
        <span className="text-xs text-[var(--text-muted)]">BPHS Ch. 45</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-2 px-4">Graha</th>
              <th className="py-2 px-3">Baladi (Age State)</th>
              <th className="py-2 px-3">Jagradadi</th>
              <th className="py-2 px-4">Deeptadi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-faint)]">
            {phase2.avasthas.map((av) => (
              <tr
                key={av.planet}
                onClick={() => onSelectPlanet(selectedPlanet === av.planet ? null : av.planet)}
                className={`cursor-pointer ${
                  selectedPlanet === av.planet ? 'bg-[var(--accent-wash)]' : 'hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <td className="py-2.5 px-4 font-semibold text-[var(--text-primary)]">{av.planet}</td>
                <td className="py-2.5 px-3 text-[var(--text-primary)]">
                  <div>{av.baladi}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{av.baladiYield}</div>
                </td>
                <td className="py-2.5 px-3 text-[var(--text-primary)]">{av.jagradadi}</td>
                <td className="py-2.5 px-4 text-[var(--text-muted)]">{av.deeptadi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  if (onlyAvasthas) {
    return avasthasSection;
  }

  return (
    <div className="space-y-6">
      {/* Shodashavarga + D-150 Sign Matrix */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Shodashavarga &amp; D-150 (Nadiamsha) Sign Matrix
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Click any divisional column header to load that chart in the SVG workbench above · Variant:{' '}
              {phase2.vargaVariant === 'parivritti_jagannatha'
                ? 'Parivritti / Jagannatha (D-2/D-3)'
                : 'BPHS Standard'}
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            16 Shodashavargas + D-150
          </span>
        </div>

        <div className="px-5 py-2 border-b border-[var(--border-faint)] bg-[var(--bg-subtle)]/60 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
          <span>
            <span className="text-[var(--tone-positive)] font-semibold">Ar*</span> Exalted
          </span>
          <span>
            <span className="text-[var(--tone-positive)]">Le</span> Own Sign
          </span>
          <span>
            <span className="text-[var(--tone-danger)] font-semibold">Li</span> Debilitated
          </span>
          <span>
            <span className="inline-block px-1 rounded bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)] font-semibold text-[10px] mr-1">
              V
            </span>
            Vargottama (D-1 = D-9)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-3 sticky left-0 bg-[var(--bg-subtle)] z-10 border-r border-[var(--border-subtle)]">
                  Body
                </th>
                {VARGA_LIST.map((v) => {
                  const isActive = v.id === activeVargaId;
                  return (
                    <th key={v.id} className="py-2 px-2 text-center">
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onSelectVarga(v.id)}
                        title={`${v.name} — ${v.domain}`}
                        className={`px-1.5 py-0.5 rounded font-mono transition-colors ${
                          isActive
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                            : 'text-[var(--text-primary)] hover:text-[var(--accent-primary)]'
                        }`}
                      >
                        {v.id}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums">
              <tr className="bg-[var(--tone-danger-bg)]/60">
                <td
                  className="py-2 px-3 font-sans font-semibold text-[var(--tone-danger)] sticky left-0 bg-[var(--bg-surface)] z-10 border-r border-[var(--border-subtle)]"
                  style={{ backgroundImage: 'linear-gradient(var(--tone-danger-bg), var(--tone-danger-bg))' }}
                >
                  Lagna
                </td>
                {VARGA_LIST.map((v) => {
                  const vd = phase2.vargas[v.id];
                  return (
                    <td
                      key={v.id}
                      title={vd.lagnaDetail ?? vd.lagnaSignName}
                      className={`py-2 px-2 text-center ${
                        v.id === activeVargaId ? 'bg-[var(--accent-wash)] font-semibold text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {SIGNS[vd.lagnaSignIndex].short}
                    </td>
                  );
                })}
              </tr>
              {ALL_PLANETS.map((pid) => {
                const isSel = selectedPlanet === pid;
                const d1Sign = phase2.vargas.D1.planets[pid].signIndex;
                const d9Sign = phase2.vargas.D9.planets[pid].signIndex;
                const isVargottama = d1Sign === d9Sign;
                return (
                  <tr
                    key={pid}
                    onClick={() => onSelectPlanet(isSel ? null : pid)}
                    className={`group cursor-pointer ${
                      isSel ? 'bg-[var(--accent-wash)]' : 'hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <td
                      className={`py-2 px-3 font-sans font-medium text-[var(--text-primary)] sticky left-0 z-10 border-r border-[var(--border-subtle)] transition-colors whitespace-nowrap ${
                        isSel
                          ? 'bg-[var(--bg-surface)]'
                          : 'bg-[var(--bg-surface)] group-hover:bg-[var(--bg-elevated)]'
                      }`}
                      style={
                        isSel
                          ? { backgroundImage: 'linear-gradient(var(--accent-wash), var(--accent-wash))' }
                          : undefined
                      }
                    >
                      <span>{pid}</span>
                      {isVargottama && (
                        <span
                          title="Vargottama (same sign in D-1 and D-9)"
                          className="ml-1.5 inline-block px-1 rounded bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)] font-mono text-[9.5px] font-semibold align-middle"
                        >
                          V
                        </span>
                      )}
                    </td>
                    {VARGA_LIST.map((v) => {
                      const vp = phase2.vargas[v.id].planets[pid];
                      const hint = getSignDignityHint(pid, vp.signIndex);
                      const cellColor =
                        v.id === activeVargaId
                          ? hint === 'Debilitated'
                            ? 'bg-[var(--accent-wash)] font-semibold text-[var(--tone-danger)]'
                            : hint === 'Exalted'
                              ? 'bg-[var(--accent-wash)] font-semibold text-[var(--tone-positive)]'
                              : 'bg-[var(--accent-wash)] font-semibold text-[var(--accent-primary)]'
                          : hint === 'Exalted'
                            ? 'text-[var(--tone-positive)] font-semibold'
                            : hint === 'Own Sign'
                              ? 'text-[var(--tone-positive)]'
                              : hint === 'Debilitated'
                                ? 'text-[var(--tone-danger)] font-semibold'
                                : 'text-[var(--text-primary)]';
                      const hintLabel = hint ? ` · ${hint}` : '';
                      return (
                        <td
                          key={v.id}
                          title={
                            vp.detail
                              ? `${vp.signName}${hintLabel} · ${vp.detail}`
                              : `${vp.signName} (H${vp.house})${hintLabel}`
                          }
                          className={`py-2 px-2 text-center ${cellColor}`}
                        >
                          {SIGNS[vp.signIndex].short}
                          {hint === 'Exalted' ? '*' : ''}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Special Lagnas & Upagrahas + Planetary Avasthas */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Special Lagnas & Upagrahas */}
        <section className="xl:col-span-7 min-w-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Special Lagnas &amp; Upagrahas
            </h3>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              Sunrise {phase2.sunriseLocalIso} · Sunset {phase2.sunsetLocalIso} ·{' '}
              {phase2.isDayBirth ? 'Day birth' : 'Night birth'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 px-3">Point</th>
                  <th className="py-2 px-3">Sign &amp; Degree</th>
                  <th className="py-2 px-3">Nakshatra &amp; Pada</th>
                  <th className="py-2 px-2 text-center">House</th>
                  <th className="py-2 px-3">Basis &amp; Citation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {[...phase2.specialLagnas, ...phase2.upagrahas].map((pt) => {
                  const nak =
                    pt.nakshatraName && pt.pada
                      ? {
                          nakshatraName: pt.nakshatraName,
                          nakshatraLord: pt.nakshatraLord,
                          pada: pt.pada,
                        }
                      : getNakshatraInfo(pt.longitude);
                  return (
                    <tr key={pt.id} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2 px-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                        {pt.name}
                        <div className="text-[10px] text-[var(--text-muted)]">{pt.category}</div>
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                        {pt.signName} {pt.degreeFormatted}
                      </td>
                      <td className="py-2 px-3 text-[var(--text-primary)] whitespace-nowrap">
                        <div>
                          {nak.nakshatraName}{' '}
                          <span className="font-mono tabular-nums text-[var(--accent-primary)]">
                            P{nak.pada}
                          </span>
                        </div>
                        {nak.nakshatraLord && (
                          <div className="text-[10px] text-[var(--text-muted)]">
                            Lord: {nak.nakshatraLord}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 text-center font-mono tabular-nums text-[var(--accent-primary)]">
                        H{pt.wholeSignHouse}
                      </td>
                      <td className="py-2 px-3 text-[var(--text-muted)] min-w-[160px]">
                        <div>{pt.note}</div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]/80">{pt.citation}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Planetary Avasthas (Baladi, Jagradadi, Deeptadi) */}
        {avasthasSection}
      </div>
    </div>
  );
};
