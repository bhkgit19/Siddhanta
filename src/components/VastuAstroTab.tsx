import React, { useMemo, useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import type { AstroVastuReport } from '../engine/vastuAstro';
import type {
  AstroVastuDiagnosticReport,
  AstroVastuExtendedReport,
  AstroVastuGoalId,
} from '../engine/vastuAstroAdvanced';
import type { VastuZone8 } from '../shared/types';

interface VastuAstroTabProps {
  report: AstroVastuReport;
  diagnostics?: AstroVastuDiagnosticReport | null;
  extended?: AstroVastuExtendedReport | null;
  lagnaSign: string;
  moonSign: string;
  onHighlightZoneOnPlan?: (zone: VastuZone8) => void;
}

type AstroSubView = 'overview' | 'timing' | 'alignment' | 'reference';

const ASTRO_VIEWS: Array<{ id: AstroSubView; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'timing', label: 'Timing & Transits' },
  { id: 'alignment', label: 'Chart Alignment' },
  { id: 'reference', label: 'Reference Tables' },
];

function toneClass(tone: string): string {
  if (
    tone === 'Strong' ||
    tone === 'Strongest' ||
    tone === 'Yogakaraka' ||
    tone.startsWith('Awake')
  ) {
    return 'bg-[#15803D]/20 border-[#15803D]/60 text-[#16A34A]';
  }
  if (
    tone === 'Supportive' ||
    tone === 'Balanced' ||
    tone === 'Moderate' ||
    tone === 'Active Focus' ||
    tone === 'Trikona Lord (1/5/9)' ||
    tone.startsWith('Transitional')
  ) {
    return 'bg-[#6EE7B7]/15 border-[#6EE7B7]/45 text-[#6EE7B7]';
  }
  if (
    tone.startsWith('Kharmas') ||
    tone === 'Dusthana (6/8/12)' ||
    tone === 'Attention Needed' ||
    tone === 'Mindful Attention'
  ) {
    return 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)] text-[var(--tone-warning)]';
  }
  return 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]';
}

export const VastuAstroTab: React.FC<VastuAstroTabProps> = ({
  report,
  diagnostics = null,
  extended = null,
  lagnaSign,
  moonSign,
  onHighlightZoneOnPlan,
}) => {
  const [view, setView] = useState<AstroSubView>('overview');
  const [selectedGoalId, setSelectedGoalId] = useState<AstroVastuGoalId>('career');

  const activeGoal =
    diagnostics?.goalActivators.find((g) => g.id === selectedGoalId) ??
    diagnostics?.goalActivators[0] ??
    null;

  const hasWatchHit = Boolean(
    diagnostics?.hitTheoryFindings.some((h) => h.severity === 'Watch'),
  );

  // Transparent composite Astro-Vastu harmony score (separate from Hard Safety Override)
  const compositeHarmony = useMemo(() => {
    const avgSav =
      report.savDirections.reduce((acc, d) => acc + d.savTotal, 0) /
      Math.max(1, report.savDirections.length);
    const savComponent = Math.min(100, Math.round((avgSav / 92) * 100));
    const dashaClear = diagnostics?.dashaCompass[0]
      ? diagnostics.hitTheoryFindings.some((h) => h.zone === diagnostics.dashaCompass[0].naturalZone)
        ? 68
        : 92
      : 78;
    const hitPenalty = Math.min(28, (diagnostics?.hitTheoryFindings.length ?? 0) * 7);
    const score = Math.max(
      40,
      Math.min(98, Math.round(savComponent * 0.45 + dashaClear * 0.55 - hitPenalty * 0.5)),
    );
    return {
      score,
      label: score >= 80 ? 'Strong Harmony' : score >= 65 ? 'Balanced' : 'Mindful Attention',
    };
  }, [report.savDirections, diagnostics]);

  const seasonShort = report.vastuPurushaCycle.isKharmas
    ? 'Kharmas'
    : report.vastuPurushaCycle.state.startsWith('Awake')
      ? 'Awake'
      : report.vastuPurushaCycle.state.startsWith('Resting')
        ? 'Chaturmasya'
        : 'Transitional';

  return (
    <div className="space-y-4">
      {/* Compact Always-Visible Harmony Header + Inner 4-Tab Switcher */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                Astro-Vastu Harmony
              </span>
              <span
                className={`px-2 py-0.5 border text-[11px] font-semibold ${toneClass(
                  compositeHarmony.label === 'Strong Harmony'
                    ? 'Strong'
                    : compositeHarmony.label === 'Balanced'
                      ? 'Balanced'
                      : 'Attention Needed',
                )}`}
              >
                {compositeHarmony.label}
              </span>
              {report.activeDasha && (
                <button
                  type="button"
                  onClick={() => onHighlightZoneOnPlan?.(report.activeDasha!.highlightedZone)}
                  className="px-2 py-0.5 border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-mono text-[10px] font-semibold hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors"
                  title="Highlight active Mahadasha zone on Floor Plan"
                >
                  {report.activeDasha.mdLord}–{report.activeDasha.adLord} ({report.activeDasha.highlightedZone})
                </button>
              )}
              <span
                className={`px-2 py-0.5 border font-mono text-[10px] ${toneClass(
                  report.vastuPurushaCycle.state,
                )}`}
              >
                {seasonShort} · Sun {report.vastuPurushaCycle.sunSignName.slice(0, 3)}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {lagnaSign} Lagna · {moonSign} Moon · {report.vastuPurushaCycle.referenceDateIso} · Subordinate to life-safety overrides
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#/tools/muhurta';
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              Muhurta <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </button>
            <div className="font-mono text-2xl font-bold text-[var(--accent-primary)] tabular-nums leading-none">
              {compositeHarmony.score}
              <span className="text-xs font-normal text-[var(--text-muted)]">/100</span>
            </div>
          </div>
        </div>

        {/* Single-Row Scrollable Inner View Tabs */}
        <div
          role="tablist"
          aria-label="Astro-Vastu views"
          className="flex overflow-x-auto no-scrollbar gap-1 pt-2 border-t border-[var(--border-faint)]"
        >
          {ASTRO_VIEWS.map((t) => {
            const active = view === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(t.id)}
                className={`px-3.5 py-2 sm:py-1.5 text-xs font-medium whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ================================================================= */}
      {/* VIEW 1: OVERVIEW (Calm, Action-First Landing View)                */}
      {/* ================================================================= */}
      {view === 'overview' && (
        <div key="astro-overview" className="space-y-4 serene-enter">
          {/* Top-5 Non-Structural Action Checklist */}
          {extended && extended.top5Checklist.length > 0 && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Top-5 Non-Structural Actions
                </h3>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  Safety → Dasha → Hit Theory → Balance → Element
                </span>
              </div>
              <ol className="space-y-2 text-xs">
                {extended.top5Checklist.map((item, idx) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-[var(--accent-primary)]">
                          #{idx + 1} · {item.priority}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">{item.title}</span>
                      </div>
                      <p className="text-[var(--text-muted)] leading-relaxed">{item.action}</p>
                    </div>
                    {item.zone && onHighlightZoneOnPlan && (
                      <button
                        type="button"
                        onClick={() => onHighlightZoneOnPlan(item.zone!)}
                        className="px-2 py-1 border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-mono text-[10px] whitespace-nowrap shrink-0 hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)]"
                      >
                        Show {item.zone}
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Goal-Based Zone Activator */}
          {diagnostics && activeGoal && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Goal-Based Zone Activator
                </h3>
                <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-0.5">
                  {diagnostics.goalActivators.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGoalId(g.id)}
                      className={`px-3 py-1.5 text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                        g.id === activeGoal.id
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {g.label.split(' & ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[var(--text-primary)]">
                    {activeGoal.label}{' '}
                    <span className="font-mono text-[11px] font-normal text-[var(--text-muted)]">
                      (H{activeGoal.houses.join('/H')} · {activeGoal.karaka})
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Avg SAV {activeGoal.avgSavBindus}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onHighlightZoneOnPlan?.(activeGoal.primaryZone)}
                    className="px-2.5 py-1 border border-[#15803D]/60 bg-[#15803D]/20 text-[#16A34A] font-mono text-[11px] font-semibold"
                  >
                    Primary: {activeGoal.primaryZone}
                  </button>
                  <button
                    type="button"
                    onClick={() => onHighlightZoneOnPlan?.(activeGoal.secondaryZone)}
                    className="px-2.5 py-1 border border-[#6EE7B7]/45 bg-[#6EE7B7]/15 text-[#6EE7B7] font-mono text-[11px] font-semibold"
                  >
                    Karaka: {activeGoal.secondaryZone}
                  </button>
                </div>
                <p className="text-[var(--text-primary)] leading-relaxed">{activeGoal.actionTip}</p>
              </div>
            </section>
          )}

          {/* Collapsible Hit Theory — Sensitive Room Check */}
          {diagnostics && (
            <details
              open={hasWatchHit}
              className="group bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            >
              <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 cursor-pointer list-none hover:bg-[var(--bg-elevated)] transition-colors">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Hit Theory — Sensitive Room Check
                  </span>
                  <span
                    className={`px-2 py-0.5 border font-mono text-[10px] font-semibold ${
                      diagnostics.hitTheoryFindings.length > 0
                        ? 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)] text-[var(--tone-warning)]'
                        : 'bg-[#15803D]/20 border-[#15803D]/60 text-[#16A34A]'
                    }`}
                  >
                    {diagnostics.hitTheoryFindings.length} overlap(s)
                  </span>
                </div>
                <ChevronDown
                  className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-[var(--border-faint)]">
                {diagnostics.hitTheoryFindings.length === 0 ? (
                  <p className="text-xs text-[#6EE7B7]">
                    No sensitive rooms currently overlap Dusthana, Badhaka, combust, or debilitated planetary zones.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {diagnostics.hitTheoryFindings.map((hit) => (
                      <article
                        key={hit.id}
                        className={`p-3 border space-y-1 ${
                          hit.severity === 'Watch'
                            ? 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)]'
                            : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {hit.planet} → {hit.zoneLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => onHighlightZoneOnPlan?.(hit.zone)}
                            className="font-mono text-[10px] text-[var(--accent-primary)] hover:underline"
                          >
                            Show {hit.zone}
                          </button>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {hit.matchKind} · {hit.reasons.join(' · ')}
                        </div>
                        <p className="text-[var(--text-primary)] leading-relaxed">{hit.guidance}</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: TIMING & TRANSITS (Unified Dasha, Gochara & Seasons)      */}
      {/* ================================================================= */}
      {view === 'timing' && (
        <div key="astro-timing" className="space-y-4 serene-enter">
          {/* Three-Layer Dasha Spatial Compass (replaces duplicate top Dasha card) */}
          {diagnostics && diagnostics.dashaCompass.length > 0 && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Three-Layer Dasha Compass (MD · AD · PD)
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Natural planetary zone vs natal placed-sign zone
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {diagnostics.dashaCompass.map((layer) => (
                  <article
                    key={layer.layer}
                    className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                        {layer.layer}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {layer.startDateIso.slice(0, 7)} → {layer.endDateIso.slice(0, 7)}
                      </span>
                    </div>
                    <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {layer.lord}
                      {layer.ownedHouses.length > 0 && (
                        <span className="font-mono text-[11px] font-normal text-[var(--text-muted)]">
                          {' '}· H{layer.ownedHouses.join('/H')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onHighlightZoneOnPlan?.(layer.naturalZone)}
                        className="px-2 py-0.5 border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] font-mono text-[10px]"
                      >
                        Nat: {layer.naturalZone}
                      </button>
                      <button
                        type="button"
                        onClick={() => onHighlightZoneOnPlan?.(layer.occupiedZone)}
                        className="px-2 py-0.5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-mono text-[10px]"
                      >
                        Sign: {layer.occupiedZone} ({layer.occupiedSignName.slice(0, 3)})
                      </button>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-snug">{layer.habit}</p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Live Transit (Gochara) Compass Projection */}
          {extended && extended.liveTransits.length > 0 && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  Live Transits (Gochara)
                </h3>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {report.vastuPurushaCycle.referenceDateIso}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {extended.liveTransits.map((t) => (
                  <article
                    key={t.planet}
                    className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {t.planet}{t.isRetrograde ? ' (R)' : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => onHighlightZoneOnPlan?.(t.zone8)}
                        className="font-mono text-[10px] text-[var(--accent-primary)] hover:underline"
                      >
                        {t.zone8} ({t.signName.slice(0, 3)})
                      </button>
                    </div>
                    {t.specialPhase && (
                      <div className="inline-block px-1.5 py-0.5 border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] font-mono text-[10px] font-semibold">
                        {t.specialPhase}
                      </div>
                    )}
                    <p className="text-[var(--text-muted)] leading-relaxed">{t.note}</p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Merged Seasonal Vastu Purusha + Dig Bala / Disha Shoola */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[var(--text-primary)]">
                  Vastu Purusha Cycle &amp; Head Rotation
                </span>
                <span
                  className={`px-2 py-0.5 border font-mono text-[10px] font-semibold ${toneClass(
                    report.vastuPurushaCycle.state,
                  )}`}
                >
                  {seasonShort}
                </span>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">
                {report.vastuPurushaCycle.note}
              </p>
              {extended && (
                <div className="pt-2 border-t border-[var(--border-faint)] text-[var(--text-muted)]">
                  <strong className="text-[var(--text-primary)]">
                    {extended.headRotation.seasonLabel}:
                  </strong>{' '}
                  Head <strong>{extended.headRotation.headDirection}</strong> · Feet{' '}
                  {extended.headRotation.feetDirection}. {extended.headRotation.note}
                </div>
              )}
            </section>

            {extended && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2">
                <div className="font-semibold text-sm text-[var(--text-primary)]">
                  Dig Bala Winners &amp; {extended.digBalaDishaShoola.weekdayName} Disha Shoola
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {extended.digBalaDishaShoola.digBalaWinners.map((w) => (
                    <button
                      key={w.planet}
                      type="button"
                      onClick={() => onHighlightZoneOnPlan?.(w.zone)}
                      className="px-2 py-0.5 border border-[#15803D]/60 bg-[#15803D]/20 text-[#16A34A] font-mono text-[10px] font-semibold"
                    >
                      {w.planet} ({w.digBala}v · {w.zone})
                    </button>
                  ))}
                </div>
                <div className="text-[var(--text-primary)]">
                  <strong>Disha Shoola:</strong> {extended.digBalaDishaShoola.dishaShoolaDirection}
                </div>
                <p className="text-[var(--text-muted)] leading-relaxed">
                  {extended.digBalaDishaShoola.travelNote}
                </p>
              </section>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: CHART ALIGNMENT (D-4 + SAV + Collapsible BAV)             */}
      {/* ================================================================= */}
      {view === 'alignment' && (
        <div key="astro-alignment" className="space-y-4 serene-enter">
          {/* D-4 Chaturthamsha Property Harmony */}
          {extended?.d4Harmony && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  D-4 Chaturthamsha (Home &amp; Land)
                </h3>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  Lagna {extended.d4Harmony.d4LagnaSign} · H4 Lord {extended.d4Harmony.d4FourthHouseLord} ({extended.d4Harmony.d4FourthLordSign})
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                {(['Fire', 'Earth', 'Air', 'Water'] as const).map((el) => (
                  <span
                    key={el}
                    className={`px-2 py-0.5 border ${
                      el === extended.d4Harmony!.lightestElement
                        ? 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    {el}: {extended.d4Harmony!.elementCounts[el]}
                  </span>
                ))}
              </div>
              <p className="text-[var(--text-muted)] leading-relaxed">
                {extended.d4Harmony.homeBalanceTip}
              </p>
            </section>
          )}

          {/* SAV Directional Strength Cross-Check */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                SAV Directional Strength
              </h3>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                Mean ≈ 84.3 bindus / triad
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {report.savDirections.map((d) => (
                <article
                  key={d.direction}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {d.direction}
                    </span>
                    <span className={`px-2 py-0.5 border text-[10px] font-semibold ${toneClass(d.tier)}`}>
                      {d.tier}
                    </span>
                  </div>
                  <div className="font-mono text-xl font-bold text-[var(--accent-primary)]">
                    {d.savTotal}{' '}
                    <span className="text-[11px] font-normal text-[var(--text-muted)]">
                      ({d.avgPerSign}/sign)
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">{d.signs}</div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">{d.note}</p>
                </article>
              ))}
            </div>
          </section>

          {/* Collapsible BAV Planet-by-Planet Directional Peaks */}
          {diagnostics && diagnostics.bavDirectionalPeaks.length > 0 && (
            <details className="group bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 cursor-pointer list-none hover:bg-[var(--bg-elevated)] transition-colors">
                <div>
                  <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    BAV Planet-by-Planet Directional Peaks
                  </span>
                  <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                    7 classical planets · 5–8 strong vs 0–3 lean
                  </span>
                </div>
                <ChevronDown
                  className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
                  aria-hidden="true"
                />
              </summary>
              <div className="overflow-x-auto sticky-first-col border-t border-[var(--border-faint)]">
                <table className="w-full text-left border-collapse text-xs min-w-[560px]">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 px-4">Planet</th>
                      <th className="py-2 px-3 text-right">Total</th>
                      <th className="py-2 px-3">Strong (5–8)</th>
                      <th className="py-2 px-4">Lean (0–3)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {diagnostics.bavDirectionalPeaks.map((row) => (
                      <tr key={row.planet} className="hover:bg-[var(--bg-elevated)]">
                        <td className="py-2 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {row.planet}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {row.totalBindus}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex flex-wrap gap-1">
                            {row.peakSigns.length > 0 ? (
                              row.peakSigns.map((s) => (
                                <button
                                  key={`${row.planet}-p-${s.signName}`}
                                  type="button"
                                  onClick={() => onHighlightZoneOnPlan?.(s.zone8)}
                                  className="px-1.5 py-0.5 border border-[#15803D]/60 bg-[#15803D]/20 text-[#16A34A] font-mono text-[10px]"
                                >
                                  {s.signName.slice(0, 3)} {s.bindus} ({s.zone8})
                                </button>
                              ))
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-4">
                          <div className="flex flex-wrap gap-1">
                            {row.leanSigns.length > 0 ? (
                              row.leanSigns.map((s) => (
                                <span
                                  key={`${row.planet}-l-${s.signName}`}
                                  className="px-1.5 py-0.5 border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] font-mono text-[10px]"
                                >
                                  {s.signName.slice(0, 3)} {s.bindus} ({s.zone8})
                                </span>
                              ))
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 4: REFERENCE TABLES (Collapsible Lookup Grids)               */}
      {/* ================================================================= */}
      {view === 'reference' && (
        <div key="astro-reference" className="space-y-4 serene-enter">
          <details open className="group bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 cursor-pointer list-none hover:bg-[var(--bg-elevated)] transition-colors">
              <div>
                <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Navagraha Directional Matrix
                </span>
                <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                  9 planets · Functional roles &amp; dispositors
                </span>
              </div>
              <ChevronDown
                className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
                aria-hidden="true"
              />
            </summary>
            <div className="overflow-x-auto sticky-first-col border-t border-[var(--border-faint)]">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 px-4">Planet</th>
                    <th className="py-2 px-3">Zone</th>
                    <th className="py-2 px-3">Role ({lagnaSign})</th>
                    <th className="py-2 px-3">State</th>
                    <th className="py-2 px-3 text-right">Shadbala</th>
                    <th className="py-2 px-4">Practical Focus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {report.navagrahaRows.map((r) => (
                    <tr key={r.planet} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {r.planet}{r.isRetrograde ? ' (R)' : ''}{r.isCombust ? ' (C)' : ''}
                      </td>
                      <td className="py-2 px-3 font-mono whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onHighlightZoneOnPlan?.(r.zone)}
                          className="text-[var(--accent-primary)] hover:underline"
                        >
                          {r.zone}
                        </button>
                        {r.dispositorNote && (
                          <div className="text-[10px] font-sans text-[var(--text-muted)]">
                            {r.dispositorNote}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className={`px-1.5 py-0.5 border text-[10px] font-semibold ${toneClass(r.functionalRole)}`}>
                          {r.functionalRole}
                        </span>
                        {r.isBadhaka && (
                          <span className="ml-1 text-[10px] font-semibold text-[var(--tone-warning)]">
                            · Badhaka
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="text-[var(--text-primary)]">{r.signName.slice(0, 3)} · H{r.house}</span>{' '}
                        <span className={`px-1.5 py-0.5 border text-[10px] font-semibold ${toneClass(r.chartTone)}`}>
                          {r.dignity}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                        {r.shadbalaRatio !== null ? `${r.shadbalaRatio.toFixed(2)}×` : '—'}
                      </td>
                      <td className="py-2 px-4 text-[var(--text-muted)] max-w-xs">{r.guidance}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <details className="group bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 cursor-pointer list-none hover:bg-[var(--bg-elevated)] transition-colors">
              <div>
                <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  12-Rashi × 16-Zone (Kaal Purusha) Map
                </span>
                <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                  Aries–Pisces sign &amp; house sectors
                </span>
              </div>
              <ChevronDown
                className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
                aria-hidden="true"
              />
            </summary>
            <div className="p-4 border-t border-[var(--border-faint)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 text-xs">
              {report.rashiZone16Rows.map((row) => (
                <article
                  key={row.signIndex}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {row.signName}{' '}
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        H{row.houseFromLagna}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onHighlightZoneOnPlan?.(row.primaryZone8)}
                      className="font-mono text-[10px] text-[var(--accent-primary)] hover:underline"
                    >
                      {row.zone16Pair.join('/')}
                    </button>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">{row.attribute}</div>
                  <div className="text-[11px]">
                    <span className="text-[var(--text-muted)]">Planets: </span>
                    <strong className="text-[var(--text-primary)]">
                      {row.natalPlanets.length > 0 ? row.natalPlanets.join(', ') : '—'}
                    </strong>
                  </div>
                </article>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
};
