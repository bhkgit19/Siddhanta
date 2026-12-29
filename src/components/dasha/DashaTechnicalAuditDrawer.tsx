import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, ShieldCheck } from 'lucide-react';
import type { DashaPeriodPredictionResult } from '../../shared/types';
import { mergeSensitiveTransitHits } from '../../utils/dashaViewModel';
import { useExperienceMode } from '../../utils/experienceMode';

interface DashaTechnicalAuditDrawerProps {
  prediction: DashaPeriodPredictionResult;
}

export const DashaTechnicalAuditDrawer: React.FC<DashaTechnicalAuditDrawerProps> = ({
  prediction,
}) => {
  const { isPro } = useExperienceMode();
  const [open, setOpen] = useState(false);

  if (!isPro) return null;

  return (
    <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <span className="text-[var(--text-primary)]">
            Show Full Technical Audit &amp; Classical References
          </span>
          <span className="hidden sm:inline text-xs font-mono text-[var(--text-muted)]">
            ({prediction.citations.length} citations · background lordship &amp; scan notes)
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="p-5 pt-4 border-t border-[var(--border-subtle)] space-y-5 text-xs">
          {prediction.sensitivePointsEval &&
            prediction.sensitivePointsEval.activeTriggers.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold uppercase tracking-wider text-[11px] text-[var(--accent-primary)]">
                  Natal Sensitive-Point Lordship &amp; Background Transit Notes
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {prediction.sensitivePointsEval.activeTriggers.map((trig, idx) => (
                    <div
                      key={`${trig.pointLabel}-${trig.planet}-${idx}`}
                      className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {trig.pointLabel} · {trig.planet} ({trig.triggerType})
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {trig.tone}
                        </span>
                      </div>
                      <p className="text-[var(--text-muted)] leading-relaxed">{trig.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {prediction.sensitivePointsEval?.backgroundSlowMoverHits &&
            prediction.sensitivePointsEval.backgroundSlowMoverHits.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold uppercase tracking-wider text-[11px] text-[var(--accent-primary)]">
                  Background Slow-Mover Transits Over Sensitive Bands
                </h4>
                <div className="space-y-2">
                  {mergeSensitiveTransitHits(
                    prediction.sensitivePointsEval.backgroundSlowMoverHits,
                  ).map((item) => (
                    <div
                      key={item.mergeKey}
                      className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3 space-y-1"
                    >
                      <div className="font-semibold text-[var(--text-primary)]">
                        {item.mergedRoleBadge} — {item.primaryHit.zoneName} (
                        {item.primaryHit.referenceBasis})
                      </div>
                      <p className="text-[var(--text-muted)] leading-relaxed">
                        {item.conciseSummary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3.5 space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">
                Dasha System Applicability ({prediction.applicabilityStatus})
              </div>
              <p className="text-[var(--text-muted)] leading-relaxed">
                {prediction.applicabilityNote}
              </p>
            </div>
            {prediction.sensitivePointsEval?.periodScanNote && (
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-3.5 space-y-1">
                <div className="font-semibold text-[var(--text-primary)]">
                  Sensitive-Band Period Scan Scope
                </div>
                <p className="text-[var(--text-muted)] leading-relaxed">
                  {prediction.sensitivePointsEval.periodScanNote}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-faint)]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Primary Classical &amp; Modern Citations
              </div>
              <ul className="list-disc pl-5 text-[11px] text-[var(--text-muted)] space-y-1">
                {prediction.citations.map((cit, idx) => (
                  <li key={idx}>{cit}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Constructive Jyotish Ethics Standard
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {prediction.ethicsNote}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
