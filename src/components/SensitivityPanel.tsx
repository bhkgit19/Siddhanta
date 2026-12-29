import React from 'react';
import type { SensitivityReport } from '../shared/types';

interface SensitivityPanelProps {
  report: SensitivityReport;
  onChangeUncertainty: (minutes: number) => void;
  isRecalculating: boolean;
}

function verdictStyle(verdict: SensitivityReport['verdict']): {
  textColor: string;
  surface: string;
} {
  if (verdict === 'High boundary sensitivity') {
    return { textColor: 'text-[var(--tone-danger)]', surface: 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)]' };
  }
  if (verdict === 'Moderate sensitivity') {
    return { textColor: 'text-[var(--tone-warning)]', surface: 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)]' };
  }
  return { textColor: 'text-[var(--tone-positive)]', surface: 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)]' };
}

function formatBoundary(mins: number | null): string {
  if (mins === null) return '> 120 min';
  const sign = mins > 0 ? '+' : '';
  return `${sign}${mins.toFixed(1)} min`;
}

export const SensitivityPanel: React.FC<SensitivityPanelProps> = ({
  report,
  onChangeUncertainty,
  isRecalculating,
}) => {
  const tone = verdictStyle(report.verdict);
  const presets = [1, 2, 5, 10, 15, 30];

  return (
    <div className="space-y-6">
      <div className={`border p-5 ${tone.surface}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className={`text-xs font-mono font-semibold ${tone.textColor}`}>
              Verdict: {report.verdict} (±{report.uncertaintyMinutes} min window)
            </div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-1">
              Birth-Time Sensitivity Analysis
            </h2>
            <p className="text-sm text-[var(--text-primary)]/85 mt-2 leading-relaxed">{report.summary}</p>
            {report.nodeModeDiscrepancy && (
              <p className="text-xs text-[var(--tone-warning)] mt-2 font-medium">
                Disputed node convention note: {report.nodeModeDiscrepancy}
              </p>
            )}
            {report.d150BoundaryNote && (
              <p className="text-xs text-[var(--text-muted)] mt-2">
                High-varga note: {report.d150BoundaryNote}
              </p>
            )}
          </div>

          <div className="shrink-0">
            <div className="text-xs text-[var(--text-muted)] mb-1.5">Probe Uncertainty Window</div>
            <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 border border-[var(--border-subtle)]">
              {presets.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={isRecalculating}
                  onClick={() => onChangeUncertainty(m)}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums transition-colors whitespace-nowrap ${
                    report.uncertaintyMinutes === m
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  ±{m}m
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Exact Distance to Next / Previous Boundaries */}
        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <div className="text-xs text-[var(--text-muted)]">Previous D-1 Lagna Cusp</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              {formatBoundary(report.lagnaPrevBoundaryMinutes)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)]">Next D-1 Lagna Cusp</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              {formatBoundary(report.lagnaNextBoundaryMinutes)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)]">Previous D-9 Navamsha Cusp</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              {formatBoundary(report.navamshaPrevBoundaryMinutes)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)]">Next D-9 Navamsha Cusp</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              {formatBoundary(report.navamshaNextBoundaryMinutes)}
            </div>
          </div>
        </div>
      </div>

      {/* Perturbation Matrix */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Perturbation Schedule (Swiss Ephemeris Re-evaluated)
          </h3>
          <span className="text-xs text-[var(--text-muted)]">
            Rows marked Changed indicate a sign, Navamsha, pada, or Bhava Chalit shift
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Offset</th>
                <th className="py-2.5 px-3">Shifted Local Time</th>
                <th className="py-2.5 px-3">D-1 Lagna</th>
                <th className="py-2.5 px-3">D-9 Navamsha Lagna</th>
                <th className="py-2.5 px-3">Moon Nakshatra · Pada</th>
                <th className="py-2.5 px-3">Bhava Chalit Shifts</th>
                <th className="py-2.5 px-4 text-right">Dasha Balance Δ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {report.samples.map((row) => {
                const inWindow = Math.abs(row.offsetMinutes) <= report.uncertaintyMinutes;
                return (
                  <tr
                    key={row.offsetMinutes}
                    className={
                      row.lagnaSignChanged
                        ? 'bg-[var(--tone-danger-bg)]'
                        : row.anyCriticalFlip
                          ? 'bg-[var(--tone-warning-bg)]'
                          : inWindow
                            ? 'bg-[var(--bg-surface)]'
                            : 'bg-[var(--bg-subtle)]/60'
                    }
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {row.offsetMinutes > 0 ? `+${row.offsetMinutes}` : row.offsetMinutes} min
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {row.shiftedLocalTime}
                    </td>
                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          row.lagnaSignChanged
                            ? 'font-semibold text-[var(--tone-danger)]'
                            : 'text-[var(--text-primary)]'
                        }
                      >
                        {row.lagnaSignName}
                      </span>{' '}
                      <span className="font-mono tabular-nums text-[var(--text-muted)]">
                        {row.lagnaDegreeFormatted}
                      </span>
                      {row.lagnaSignChanged && (
                        <>
                          {' '}
                          <span className="font-mono text-[11px] text-[var(--tone-danger)]">(Changed)</span>
                        </>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          row.navamshaLagnaChanged
                            ? 'font-semibold text-[var(--tone-warning)]'
                            : 'text-[var(--text-primary)]'
                        }
                      >
                        {row.navamshaLagnaSignName}
                      </span>
                      {row.navamshaLagnaChanged && (
                        <>
                          {' '}
                          <span className="font-mono text-[11px] text-[var(--tone-warning)]">(Changed)</span>
                        </>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          row.moonPadaChanged ? 'font-semibold text-[var(--tone-warning)]' : 'text-[var(--text-primary)]'
                        }
                      >
                        {row.moonNakshatraPada}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[var(--text-muted)]">
                      {row.bhavaShifts.length > 0 ? row.bhavaShifts.join(', ') : 'None'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-right text-[var(--text-muted)] whitespace-nowrap">
                      {row.dashaBalanceDeltaDays > 0
                        ? `+${row.dashaBalanceDeltaDays}`
                        : row.dashaBalanceDeltaDays}{' '}
                      d
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
