import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Compass,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { exportForwardWindowsIcs } from './ashtakavarga/ashtakavargaExports';
import type {
  AshtakavargaBalancingGroup,
  AshtakavargaConfluenceBand,
  AshtakavargaForwardHorizonMonths,
  AshtakavargaForwardTriggerReport,
  AshtakavargaPredictionReport,
  AshtakavargaRemedyPriority,
  CalculationConfig,
  ChartProfilePlaintext,
  SevenPlanetId,
} from '../shared/types';
import { SEVEN_PLANETS } from '../engine/vargas';

interface AshtakavargaExtendedSectionsProps {
  report: AshtakavargaPredictionReport;
  activeChart?: ChartProfilePlaintext;
  config?: CalculationConfig;
  asOfDateIso?: string;
}

function confluenceBadgeClasses(band: AshtakavargaConfluenceBand): string {
  if (band === 'Peak Confluence') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (band === 'Supported') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (band === 'Mixed') {
    return 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)]';
  }
  return 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]';
}

function groupStatusBadgeClasses(status: AshtakavargaBalancingGroup['status']): string {
  if (status === 'Dominant' || status === 'Supportive') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (status === 'Watchful') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  if (status === 'Protective') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (status === 'Lean') {
    return 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]';
  }
  return 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)]';
}

function priorityBadgeClasses(priority: AshtakavargaRemedyPriority): string {
  if (priority === 'High') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  if (priority === 'Moderate') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]';
}

const SectionHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}> = ({ icon, title, subtitle, right }) => (
  <div className="flex flex-wrap items-start justify-between gap-2">
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
      </div>
      {subtitle && (
        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 max-w-3xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {right}
  </div>
);

// ============================================================================
// 1. PAV (Prastara) 8 × 12 matrices
// ============================================================================

const PavMatrixSection: React.FC<{ report: AshtakavargaPredictionReport }> = ({ report }) => {
  const [selectedPlanet, setSelectedPlanet] = useState<SevenPlanetId>('Sun');
  const matrix = report.pav.byPlanet[selectedPlanet];
  const signNames = report.pav.signNames;

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
      <SectionHeader
        icon={<Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />}
        title="Prastara Ashtakavarga (PAV) — 8 Contributors × 12 Signs"
        subtitle="Which of the eight contributors (seven planets + Lagna) add each bindu to a planet's Bhinna Ashtakavarga. Column totals must reproduce the planet's BAV exactly."
        right={
          <span
            className={`border px-2 py-0.5 text-[10px] font-semibold ${
              matrix.checksumMatchesBav
                ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
            }`}
          >
            {matrix.checksumMatchesBav
              ? 'BAV checksum matched'
              : 'BAV checksum mismatch — inspect data'}
          </span>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {SEVEN_PLANETS.map((planet) => (
          <button
            key={planet}
            type="button"
            aria-pressed={selectedPlanet === planet}
            onClick={() => setSelectedPlanet(planet)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
              selectedPlanet === planet
                ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            {planet}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto sticky-first-col border border-[var(--border-faint)]">
        <table className="w-full text-left border-collapse text-[11px] min-w-[720px]">
          <thead>
            <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-2 px-2.5 sticky left-0 bg-[var(--bg-subtle)]">Contributor</th>
              {signNames.map((sign) => (
                <th key={sign} className="py-2 px-1.5 text-center font-medium">
                  {sign.slice(0, 3)}
                </th>
              ))}
              <th className="py-2 px-2 text-center">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-faint)]">
            {matrix.rows.map((row) => (
              <tr key={row.contributor} className="hover:bg-[var(--bg-subtle)]">
                <td className="py-1.5 px-2.5 font-semibold text-[var(--text-primary)] sticky left-0 bg-[var(--bg-surface)]">
                  {row.contributor}
                </td>
                {row.bindusBySign.map((value, idx) => (
                  <td
                    key={idx}
                    className={`py-1.5 px-1.5 text-center font-mono tabular-nums ${
                      value > 0
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] opacity-40'
                    }`}
                  >
                    {value}
                  </td>
                ))}
                <td className="py-1.5 px-2 text-center font-mono tabular-nums font-semibold text-[var(--accent-primary)]">
                  {row.total}
                </td>
              </tr>
            ))}
            <tr className="bg-[var(--bg-subtle)] font-semibold">
              <td className="py-2 px-2.5 text-[var(--text-primary)] sticky left-0 bg-[var(--bg-subtle)]">
                {selectedPlanet} BAV = Column sum
              </td>
              {matrix.columnTotals.map((value, idx) => (
                <td
                  key={idx}
                  className="py-2 px-1.5 text-center font-mono tabular-nums text-[var(--accent-primary)]"
                >
                  {value}
                </td>
              ))}
              <td className="py-2 px-2 text-center font-mono tabular-nums text-[var(--text-primary)]">
                {matrix.grandTotal}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-xs text-[var(--text-primary)] leading-relaxed">{report.pav.note}</p>
      <p className="text-[10px] text-[var(--text-muted)] leading-snug">{report.pav.citation}</p>
    </div>
  );
};

// ============================================================================
// 2. BAV + SAV confluence
// ============================================================================

const ConfluenceSection: React.FC<{ report: AshtakavargaPredictionReport }> = ({ report }) => {
  const { confluence } = report;
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
      <SectionHeader
        icon={<Compass className="w-4 h-4 text-[var(--accent-primary)]" />}
        title="Explicit BAV + SAV Confluence Scoring"
        subtitle={`${confluence.headline} Peak = BAV ≥5/8 AND SAV ≥30. Supported = BAV ≥5 with SAV 25–29, or BAV ≥4 with SAV ≥30. Scores are relative confluence indices (0–100), not probabilities.`}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Natal placement confluence
          </div>
          <div className="space-y-1.5">
            {confluence.natal.map((row) => (
              <div
                key={`${row.planet}-${row.signIndex}`}
                className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-2.5 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {row.planet} in {row.signName}{' '}
                    <span className="font-normal text-[var(--text-muted)]">H{row.houseFromLagna}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                      BAV {row.bavBindus}/8 · SAV {row.savBindus} · {row.score}/100
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 text-[9px] font-semibold ${confluenceBadgeClasses(row.band)}`}
                    >
                      {row.band}
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 h-1 bg-[var(--bg-elevated)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent-primary)]"
                    style={{ width: `${Math.max(4, row.score)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Live transit confluence ({confluence.liveTransit.length} planet(s) overlaid)
          </div>
          {confluence.liveTransit.length === 0 ? (
            <p className="text-[11px] text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] px-3 py-4">
              Load the live transit overlay for the chosen date to score current transits with the same
              BAV + SAV confluence rule.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[330px] overflow-y-auto pr-1">
              {confluence.liveTransit.map((row) => (
                <div
                  key={`${row.planet}-${row.signIndex}`}
                  className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-2.5 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                      {row.planet} transiting {row.signName}{' '}
                      <span className="font-normal text-[var(--text-muted)]">H{row.houseFromLagna}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                        BAV {row.bavBindus}/8 · SAV {row.savBindus} · {row.score}/100
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 text-[9px] font-semibold ${confluenceBadgeClasses(row.band)}`}
                      >
                        {row.band}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1 bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-primary)]"
                      style={{ width: `${Math.max(4, row.score)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-[var(--text-primary)] leading-relaxed">{confluence.note}</p>
      <p className="text-[10px] text-[var(--text-muted)] leading-snug">{confluence.citation}</p>
    </div>
  );
};

// ============================================================================
// 3. Bandhuka / Sevaka / Poshaka / Ghataka balancing groups
// ============================================================================

const BalancingSection: React.FC<{ report: AshtakavargaPredictionReport }> = ({ report }) => {
  const { balancing } = report;
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
      <SectionHeader
        icon={<ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />}
        title="Bandhuka · Sevaka · Poshaka · Ghataka Balancing Groups"
        subtitle="The twelve houses grouped into four classical triads, paired with Dharma / Artha / Kama / Moksha. A balance and concentration view — not a destiny verdict."
        right={
          <div className="text-right">
            <div className="font-mono tabular-nums text-xl font-semibold text-[var(--text-primary)]">
              {balancing.balanceIndex}
              <span className="text-xs text-[var(--text-muted)]">/100</span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {balancing.balanceBand} · spread {balancing.balanceSpread}
            </div>
          </div>
        }
      />

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {balancing.groups.map((group) => (
          <article
            key={group.id}
            className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {group.id}
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  {group.sanskritMeaning} · {group.purushartha} · classical priority #{group.classicalPriority}
                </div>
              </div>
              <span
                className={`border px-1.5 py-0.5 text-[9px] font-semibold shrink-0 ${groupStatusBadgeClasses(group.status)}`}
              >
                {group.status}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-2xl font-semibold text-[var(--accent-primary)]">
                {group.binduSum}
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                SAV bindus · rank {group.rank}/4 · {group.sharePct}%
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {group.houseBindus.map((entry) => (
                <span
                  key={entry.house}
                  className="font-mono tabular-nums text-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[var(--text-muted)]"
                >
                  H{entry.house} {entry.signName.slice(0, 3)} {entry.savBindus}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-primary)] leading-snug">
              {group.interpretation}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] leading-snug">{group.classicalNote}</p>
          </article>
        ))}
      </div>

      <p className="text-xs text-[var(--text-primary)] leading-relaxed">{balancing.interpretation}</p>
      <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
        {balancing.classicalOrderNote}
      </p>
      <p className="text-[10px] text-[var(--text-muted)] leading-snug">{balancing.citation}</p>
    </div>
  );
};

// ============================================================================
// 4. Zero-bindu affliction & live trigger watch
// ============================================================================

const ZeroBinduSection: React.FC<{ report: AshtakavargaPredictionReport }> = ({
  report,
}) => {
  const { zeroBindu } = report;
  return (
    <div className="space-y-4">
      <div className="border border-[var(--border-subtle)] p-4 space-y-3">
        <SectionHeader
          icon={<AlertTriangle className="w-4 h-4 text-[var(--tone-warning)]" />}
          title="Zero-Bindu Cells & Live Trigger Watch"
          subtitle="Signs where a planet contributes 0/8 BAV bindus. Active malefic transits through them are shown only as vigilance and self-care flags."
        />

        {zeroBindu.cells.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No zero-bindu cells: every planet contributes at least one bindu to every sign.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {zeroBindu.cells.map((cell) => (
              <span
                key={`${cell.planet}-${cell.signIndex}`}
                className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[10px] text-[var(--text-primary)]"
              >
                <strong>{cell.planet}</strong> → {cell.signName} (H{cell.houseFromLagna})
              </span>
            ))}
          </div>
        )}

        {zeroBindu.activeTransitTriggers.length > 0 ? (
          <div className="space-y-1.5">
            {zeroBindu.activeTransitTriggers.map((trigger) => (
              <div
                key={`${trigger.transitPlanet}-${trigger.signIndex}`}
                className="border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 py-2 text-[11px] text-[var(--tone-warning)] leading-snug"
              >
                <div className="font-semibold">
                  Live transit trigger: {trigger.transitPlanet} in {trigger.signName} (H
                  {trigger.houseFromLagna})
                </div>
                <p className="mt-0.5">{trigger.note}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-[var(--text-muted)]">
            {report.timing.liveTransits.length > 0
              ? 'No natural malefic transit currently occupies a zero-bindu sign in the loaded overlay.'
              : 'Load a live transit overlay for the chosen date to check whether a natural malefic is currently crossing a zero-bindu sign.'}
          </p>
        )}

        {zeroBindu.secondaryTransitTriggers.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Secondary triggers (sign owned / occupied by zero-bindu planet)
            </div>
            {zeroBindu.secondaryTransitTriggers.map((trigger) => (
              <div
                key={`sec-${trigger.transitPlanet}-${trigger.signIndex}`}
                className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] text-[var(--text-primary)] leading-snug"
              >
                <div className="font-semibold">
                  {trigger.transitPlanet} in {trigger.signName} (H{trigger.houseFromLagna}) ·{' '}
                  <span className="font-normal text-[var(--text-muted)]">
                    {trigger.relationType === 'owned_and_occupied'
                      ? 'owned & occupied'
                      : trigger.relationType === 'owned_sign'
                        ? 'owned sign'
                        : 'occupied sign'}{' '}
                    of {trigger.affectedPlanets.join(', ')}
                  </span>
                </div>
                <p className="mt-0.5 text-[var(--text-muted)]">{trigger.note}</p>
              </div>
            ))}
          </div>
        )}

        {zeroBindu.natalContextNotes.length > 0 && (
          <ul className="space-y-1 list-disc pl-4 text-[11px] text-[var(--text-primary)] leading-snug">
            {zeroBindu.natalContextNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        )}

        <p className="text-xs text-[var(--text-primary)] leading-relaxed">{zeroBindu.interpretation}</p>
        <div className="border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 py-2 flex gap-2">
          <ShieldAlert className="w-4 h-4 text-[var(--tone-warning)] shrink-0 mt-0.5" />
          <p className="text-[10px] text-[var(--tone-warning)] leading-relaxed">
            {zeroBindu.vigilanceNote}
          </p>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] leading-snug">{zeroBindu.citation}</p>
      </div>
    </div>
  );
};

// ============================================================================
// 6. Targeted remedial focus
// ============================================================================

const RemedialFocusSection: React.FC<{ report: AshtakavargaPredictionReport }> = ({ report }) => {
  const { remedialFocus } = report;
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
      <SectionHeader
        icon={<ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />}
        title="Targeted Remedial Focus — Weak SAV, Low Pinda & Zero-Bindu Contributors"
        subtitle={remedialFocus.summary}
        right={
          <div className="flex flex-wrap gap-1">
            {remedialFocus.focusPlanets.map((planet) => (
              <span
                key={planet}
                className="border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]"
              >
                Focus: {planet}
              </span>
            ))}
          </div>
        }
      />

      <div className="grid gap-3 lg:grid-cols-2">
        {remedialFocus.entries.map((entry) => (
          <article
            key={entry.planet}
            className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] p-3 space-y-2"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {entry.headline}
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  Focus index {entry.priorityScore}/100 · Pinda {entry.sodhyaPinda ?? '—'}
                  {entry.pindaRank ? ` (#${entry.pindaRank}/7)` : ''} · Planet band{' '}
                  {entry.planetStrengthBand ?? '—'}
                </div>
              </div>
              <span
                className={`border px-1.5 py-0.5 text-[9px] font-semibold ${priorityBadgeClasses(entry.priority)}`}
              >
                {entry.priority}
              </span>
            </div>

            <ul className="space-y-1 list-disc pl-4 text-[11px] text-[var(--text-primary)] leading-snug">
              {entry.reasons.slice(0, 4).map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
              {entry.reasons.length > 4 && (
                <li className="text-[var(--text-muted)] list-none">
                  + {entry.reasons.length - 4} further factor(s) recorded in the rationale.
                </li>
              )}
            </ul>

            <div className="space-y-1.5">
              {entry.remedies.map((remedy) => (
                <div
                  key={`${remedy.category}-${remedy.title}`}
                  className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                      {remedy.title}
                    </span>
                    <span className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[9px] text-[var(--text-muted)]">
                      {remedy.category}
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 text-[9px] font-semibold ${
                        remedy.costTier === 'Free'
                          ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)]'
                          : 'border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)]'
                      }`}
                    >
                      {remedy.costTier}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-primary)] leading-snug mt-1">
                    {remedy.action}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] leading-snug mt-1">
                    {remedy.traditionalBasis}
                  </p>
                </div>
              ))}
            </div>

            <details className="text-[10px] text-[var(--text-muted)]">
              <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
                Full rationale &amp; citations
              </summary>
              <p className="mt-1.5 leading-relaxed">{entry.rationale}</p>
              <p className="mt-1 leading-snug">{entry.citation}</p>
              {entry.remedies.map((remedy) => (
                <p key={`${remedy.title}-citation`} className="mt-1 leading-snug">
                  {remedy.title}: {remedy.citation}
                </p>
              ))}
            </details>
          </article>
        ))}
      </div>

      <div className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 flex gap-2">
        <BookOpen className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          <span className="font-semibold text-[var(--text-primary)]">Remedial ethics: </span>
          {remedialFocus.ethicsNote} <span className="block mt-1">{remedialFocus.citation}</span>
        </p>
      </div>
    </div>
  );
};

// ============================================================================
// 7. Forward dasha × high-bindu trigger scanner
// ============================================================================

const ForwardTriggerScanner: React.FC<{
  activeChart?: ChartProfilePlaintext;
  config?: CalculationConfig;
  asOfDateIso?: string;
}> = ({ activeChart, config, asOfDateIso }) => {
  const [horizonMonths, setHorizonMonths] = useState<AshtakavargaForwardHorizonMonths>(12);
  const [cadenceDays, setCadenceDays] = useState<3 | 5 | 7>(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AshtakavargaForwardTriggerReport | null>(null);

  const chartKey = activeChart?.id ?? 'no-chart';
  useEffect(() => {
    setResult(null);
    setError(null);
  }, [chartKey]);

  const runScan = async () => {
    if (!activeChart || !config) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ephemeris/ashtakavarga-trigger-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birth: {
            birthDate: activeChart.birthDate,
            birthTime: activeChart.birthTime,
            latitude: activeChart.latitude,
            longitude: activeChart.longitude,
            placeName: activeChart.placeName,
            uncertaintyMinutes: activeChart.uncertaintyMinutes,
            manualIanaZone: activeChart.manualIanaZone,
            manualUtcOffsetMinutes: activeChart.manualUtcOffsetMinutes,
          },
          config,
          startDateIso: asOfDateIso,
          horizonMonths,
          cadenceDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Ashtakavarga trigger scan failed.');
      setResult(data as AshtakavargaForwardTriggerReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ashtakavarga trigger scan failed.');
    } finally {
      setLoading(false);
    }
  };

  const topWindows = useMemo(() => result?.peakWindows.slice(0, 6) ?? [], [result]);

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
      <SectionHeader
        icon={<Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />}
        title="Forward Event-Trigger Scanner — Vimshottari Dasha × High-Bindu Transits"
        subtitle="Samples real future transits with Swiss Ephemeris, resolves the running MD/AD/PD chain for each date, and flags windows where active dasha lords occupy Peak/Supported BAV+SAV confluence signs. Relative timing aid, not an event probability."
      />

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-[10px] text-[var(--text-muted)]">
          <span className="block mb-1 font-mono uppercase tracking-wider">Horizon</span>
          <select
            value={horizonMonths}
            onChange={(e) => setHorizonMonths(Number(e.target.value) as AshtakavargaForwardHorizonMonths)}
            className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            disabled={loading}
          >
            <option value={6}>6 months</option>
            <option value={12}>12 months</option>
            <option value={24}>24 months</option>
          </select>
        </label>
        <label className="text-[10px] text-[var(--text-muted)]">
          <span className="block mb-1 font-mono uppercase tracking-wider">Sampling cadence</span>
          <select
            value={cadenceDays}
            onChange={(e) => setCadenceDays(Number(e.target.value) as 3 | 5 | 7)}
            className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            disabled={loading}
          >
            <option value={3}>3 days (finer)</option>
            <option value={5}>5 days (balanced)</option>
            <option value={7}>7 days (faster)</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => void runScan()}
          disabled={loading || !activeChart || !config}
          className="inline-flex items-center gap-1.5 bg-[var(--accent-primary)] text-[var(--accent-ink)] px-3.5 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          {loading ? 'Scanning…' : result ? 'Re-run forward scan' : 'Run forward scan'}
        </button>
        {asOfDateIso && (
          <span className="text-[10px] text-[var(--text-muted)] font-mono">from {asOfDateIso}</span>
        )}
        {result && result.peakWindows.length > 0 && (
          <button
            type="button"
            onClick={() =>
              exportForwardWindowsIcs(
                result.peakWindows.slice(0, 12),
                `${result.startDateIso}-${result.endDateIso}`,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            Export Peak .ics
          </button>
        )}
      </div>

      {error && (
        <div className="border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 py-2 text-[11px] text-[var(--tone-warning)]">
          {error}
        </div>
      )}

      {!result && !loading && !error && (
        <p className="text-[11px] text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] px-3 py-4">
          No forward scan has been run for this chart yet. Choose a horizon and cadence, then run the
          scanner to list dasha-activated high-bindu transit windows.
        </p>
      )}

      {result && (
        <div className="space-y-3">
          <div className="border border-[var(--border-faint)] bg-[var(--bg-subtle)] p-3 space-y-1.5">
            <div className="text-xs font-semibold text-[var(--text-primary)]">{result.headline}</div>
            <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">{result.summary}</p>
            <div className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
              {result.startDateIso} → {result.endDateIso} · {result.sampleCount} sample(s) ·{' '}
              {result.cadenceDays}-day cadence · {result.windows.length} window(s)
            </div>
          </div>

          {result.bestWindow && (
            <div className="border border-[var(--accent-border)] bg-[var(--accent-wash)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-primary)]">
                  Best forward window
                </div>
                <span className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)]">
                  {result.bestWindow.band} · {result.bestWindow.score}/100 index
                </span>
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {result.bestWindow.headline}
              </div>
              <div className="font-mono text-[11px] text-[var(--text-primary)]">
                Dasha at peak: {result.bestWindow.dashaLabel}
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {result.bestWindow.peakTransits.map((transit) => (
                  <div
                    key={`${transit.planet}-${transit.signName}`}
                    className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {transit.planet} in {transit.signName} (H{transit.houseFromLagna})
                      </span>
                      <span
                        className={`border px-1 py-0.5 text-[9px] font-semibold ${confluenceBadgeClasses(transit.confluenceBand)}`}
                      >
                        {transit.confluenceBand}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                      BAV {transit.bavBindus ?? '—'}/8 · SAV {transit.savBindus} · {transit.gocharaVerdict}
                      {transit.isDashaRelevant ? ' · dasha lord' : ''}
                      {transit.isSlowMover ? ' · slow mover' : ''}
                    </div>
                  </div>
                ))}
              </div>
              {result.bestWindow.zeroBinduWarning && (
                <div className="border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-2.5 py-1.5 text-[10px] text-[var(--tone-warning)] leading-snug flex gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{result.bestWindow.zeroBinduWarning}</span>
                </div>
              )}
              <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">
                {result.bestWindow.interpretation}
              </p>
              <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">
                <span className="font-semibold">Planning guidance: </span>
                {result.bestWindow.guidance}
              </p>
            </div>
          )}

          {topWindows.length > 0 && (
            <div className="overflow-x-auto sticky-first-col border border-[var(--border-faint)]">
              <table className="w-full text-left border-collapse text-[11px] min-w-[680px]">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 px-2.5">Window</th>
                    <th className="py-2 px-2.5">Peak</th>
                    <th className="py-2 px-2.5">Dasha chain at peak</th>
                    <th className="py-2 px-2.5">Band / index</th>
                    <th className="py-2 px-2.5">Dasha-aligned transits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {topWindows.map((win) => (
                    <tr key={win.id} className="align-top">
                      <td className="py-2 px-2.5 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                        {win.startDateIso} → {win.endDateIso}
                        <div className="text-[9px] text-[var(--text-muted)]">
                          {win.durationDays} day(s) · {win.dashaAlignmentCount} dasha-aligned
                        </div>
                      </td>
                      <td className="py-2 px-2.5 font-mono tabular-nums text-[var(--text-primary)]">
                        {win.peakDateIso}
                      </td>
                      <td className="py-2 px-2.5 text-[var(--text-primary)]">{win.dashaLabel}</td>
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                          {win.score}/100
                        </span>
                        <div className="text-[10px] text-[var(--text-muted)]">{win.band}</div>
                      </td>
                      <td className="py-2 px-2.5 text-[10px] text-[var(--text-primary)]">
                        {win.peakTransits
                          .filter((t) => t.isDashaRelevant)
                          .map(
                            (t) =>
                              `${t.planet} ${t.signName} (${t.bavBindus ?? '—'}/8 + ${t.savBindus} SAV)`,
                          )
                          .join('; ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.windows.length === 0 && (
            <p className="text-[11px] text-[var(--text-muted)]">
              No windows met the retained trigger threshold in this horizon. That is not a negative
              chart — it simply means no dasha-aligned high-bindu confluence surfaced under these
              thresholds. Consider widening the horizon or cadence.
            </p>
          )}

          <details className="text-[10px] text-[var(--text-muted)]">
            <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
              Methodology, thresholds, disclaimers &amp; citations
            </summary>
            <p className="mt-1.5 leading-relaxed">{result.methodologyNote}</p>
            <p className="mt-1 leading-relaxed">{result.thresholdsNote}</p>
            <ul className="mt-1.5 space-y-1 list-disc pl-4 leading-snug">
              {result.citations.map((citation, idx) => (
                <li key={idx}>{citation}</li>
              ))}
            </ul>
            <p className="mt-2 leading-relaxed text-[var(--tone-warning)]">{result.disclaimer}</p>
          </details>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Combined extended sections block
// ============================================================================

export const AshtakavargaExtendedSections: React.FC<AshtakavargaExtendedSectionsProps> = ({
  report,
  activeChart,
  config,
  asOfDateIso,
}) => {
  return (
    <div className="border-t border-[var(--border-subtle)] pt-5 space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-primary)]">
          <Sparkles className="w-3.5 h-3.5" />
          Extended Ashtakavarga Mahanibandha Techniques
        </div>
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-1">
          Deeper Diagnostic Layers &amp; Forward Trigger Watch
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1 max-w-4xl leading-relaxed">
          PAV contributor matrices, explicit BAV+SAV confluence, Bandhuka–Sevaka–Poshaka–Ghataka
          balancing, zero-bindu vigilance, weak-contributor
          remedial focus, and a forward dasha × high-bindu transit trigger scanner. Every index is a
          0–100 relative heuristic, not a calibrated probability or event guarantee.
        </p>
      </div>

      <PavMatrixSection report={report} />
      <ConfluenceSection report={report} />
      <BalancingSection report={report} />
      <ZeroBinduSection report={report} />
      <RemedialFocusSection report={report} />
      <ForwardTriggerScanner activeChart={activeChart} config={config} asOfDateIso={asOfDateIso} />
    </div>
  );
};
