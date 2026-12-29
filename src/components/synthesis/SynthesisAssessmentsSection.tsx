import React from 'react';
import { Scale } from 'lucide-react';
import type { SynthesisResult, SynthesisTechniqueAssessment } from '../../shared/types';
import { useExperienceMode } from '../../utils/experienceMode';

const STANCE_COLOR: Record<SynthesisTechniqueAssessment['stance'], string> = {
  Supports: 'text-[var(--tone-positive)]',
  Mixed: 'text-[var(--tone-warning)]',
  'Conflicts / Cautions': 'text-[var(--tone-danger)]',
  Inconclusive: 'text-[var(--text-muted)]',
};

const TechniqueCard: React.FC<{ item: SynthesisTechniqueAssessment; showProMeta: boolean }> = ({
  item,
  showProMeta,
}) => (
  <article className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 space-y-2.5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h5 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          {item.systemName}
        </h5>
        {showProMeta && (
          <div className="text-xs text-[var(--text-muted)]">{item.traditionLabel}</div>
        )}
      </div>
      <div className="text-right shrink-0">
        <div className={`text-xs font-semibold ${STANCE_COLOR[item.stance]}`}>{item.stance}</div>
        <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          {item.score} / 100
        </div>
      </div>
    </div>

    <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">{item.headline}</p>

    <ul className="space-y-1 text-xs text-[var(--text-primary)]/85 list-disc list-inside leading-relaxed">
      {(showProMeta ? item.evidencePoints : item.evidencePoints.slice(0, 2)).map((pt, idx) => (
        <li key={idx}>{pt}</li>
      ))}
    </ul>

    {item.conflictOrCaveat && (
      <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-muted)] leading-relaxed">
        <span className="font-semibold text-[var(--text-primary)]">Caveat / Conflict Note:</span>{' '}
        {item.conflictOrCaveat}
      </div>
    )}

    {showProMeta && (
      <div className="pt-2 border-t border-[var(--border-faint)] text-[11px] text-[var(--text-muted)]">
        {item.citations.join(' · ')}
      </div>
    )}
  </article>
);

interface SynthesisAssessmentsSectionProps {
  result: SynthesisResult;
}

export const SynthesisAssessmentsSection: React.FC<SynthesisAssessmentsSectionProps> = ({
  result,
}) => {
  const { isPro } = useExperienceMode();

  if (result.allAssessments.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
          <Scale className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>Side-by-Side Agreement vs. Conflict Across 6 Traditions</span>
        </h3>
        <span className="text-xs text-[var(--text-muted)]">
          {result.birthTimeGuardrailTriggered
            ? 'Provisional (Conditional on Birth-Time Verification)'
            : result.agreementSummary.agreementNarrative}
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-2">
            <h4 className="font-display text-lg font-semibold text-[var(--tone-positive)]">
              Agreeing &amp; Supporting Systems ({result.supportingSystems.length})
            </h4>
            <span className="text-xs text-[var(--text-muted)]">Score ≥ 62 / 100</span>
          </div>
          {result.supportingSystems.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 text-xs text-[var(--text-muted)]">
              No classical system reaches strong unilateral support on the start date; check the
              Mixed / Cautionary column and future monthly peaks below.
            </div>
          ) : (
            result.supportingSystems.map((item) => (
              <TechniqueCard key={item.id} item={item} showProMeta={isPro} />
            ))
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-2">
            <h4 className="font-display text-lg font-semibold text-[var(--tone-warning)]">
              Conflicting, Mixed &amp; Cautionary Systems ({result.conflictingOrMixedSystems.length})
            </h4>
            <span className="text-xs text-[var(--text-muted)]">Transparent Disagreement</span>
          </div>
          {result.conflictingOrMixedSystems.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 text-xs text-[var(--tone-positive)]">
              All 6 classical traditions align favorably without a major opposing signal.
            </div>
          ) : (
            result.conflictingOrMixedSystems.map((item) => (
              <TechniqueCard key={item.id} item={item} showProMeta={isPro} />
            ))
          )}
        </div>
      </div>
    </section>
  );
};
