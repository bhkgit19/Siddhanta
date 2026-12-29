import React, { useEffect, useState } from 'react';
import type {
  DeityMantraRecommendation,
  EthicalRemedyItem,
  SystemDescriptiveReading,
  TimelineMilestone,
} from '../shared/types';

interface SystemGuidanceViewProps {
  reading: SystemDescriptiveReading;
  hideSections?: {
    overview?: boolean;
    domains?: boolean;
  };
}

function verdictStyle(verdict: string): string {
  switch (verdict) {
    case 'Favorable':
    case 'Free':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Moderately Favorable':
    case 'Supportive':
    case 'Productive':
    case 'Low Cost':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Mixed':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    default:
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

function timelineCardStyle(tone: TimelineMilestone['tone'], isSelected: boolean): string {
  if (tone === 'Favorable') {
    return isSelected
      ? 'bg-[var(--tone-positive)] text-[var(--accent-ink)] border-[var(--tone-positive-border)]'
      : 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)] hover:bg-[var(--tone-positive-bg)]';
  }
  if (tone === 'Productive') {
    return isSelected
      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-border)]'
      : 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)] hover:bg-[var(--accent-wash)]';
  }
  if (tone === 'Mixed') {
    return isSelected
      ? 'bg-[var(--tone-warning)] text-[var(--accent-ink)] border-[var(--tone-warning-border)]'
      : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)] hover:bg-[var(--tone-warning-bg)]';
  }
  return isSelected
    ? 'bg-[var(--tone-danger)] text-[var(--accent-ink)] border-[var(--tone-danger-border)]'
    : 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)] hover:bg-[var(--tone-danger-bg)]';
}

function deityRoleBadge(role: DeityMantraRecommendation['role']): string {
  if (role === 'Primary Ishta Devata') {
    return 'bg-[var(--tone-danger)] text-[var(--accent-ink)] border-[var(--tone-danger-border)]';
  }
  if (role === 'System Adhi-Devata') {
    return 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)]';
}

export const SystemGuidanceView: React.FC<SystemGuidanceViewProps> = ({
  reading,
  hideSections,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  useEffect(() => {
    setSelectedIdx(0);
  }, [reading.systemKey, reading.subtitle]);

  const activeMilestone = reading.timeline[selectedIdx] ?? reading.timeline[0];

  // Ensure Free remedies always sort before Low Cost remedies
  const sortedRemedies: EthicalRemedyItem[] = [...reading.remedies].sort((a, b) => {
    if (a.costTier === b.costTier) return 0;
    return a.costTier === 'Free' ? -1 : 1;
  });

  return (
    <div className="space-y-6">
      {/* 1. Plain-English Executive Overview & Verdict */}
      {!hideSections?.overview && (
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              {reading.subtitle}
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
              {reading.systemTitle}
            </h3>
          </div>
          <span
            className={`px-2.5 py-1 text-xs font-semibold border shrink-0 ${verdictStyle(reading.overallVerdict)}`}
          >
            Outlook: {reading.overallVerdict}
          </span>
        </div>

        <div className="p-5 space-y-5">
          <p className="font-display text-lg font-semibold text-[var(--accent-primary)] leading-snug">
            {reading.headline}
          </p>

          <div className="space-y-3 text-sm text-[var(--text-primary)] leading-relaxed max-w-4xl">
            {reading.executiveOverview.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          {/* Supporting vs Watch-Out Side by Side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                Key Strengths &amp; Supportive Signals
              </h4>
              <ul className="space-y-1.5 text-xs text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                {reading.supportingFactors.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                Watch-Out Factors &amp; Balanced Caution
              </h4>
              <ul className="space-y-1.5 text-xs text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                {reading.watchOutFactors.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 2. Life-Area & Rule-Based Predictions */}
      {!hideSections?.domains && (
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
          <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Detailed Life-Area Predictions
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Plain-language interpretations grounded strictly in your calculated placements and cited classical lineage.
          </p>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {reading.domainPredictions.map((dom) => (
            <div
              key={dom.domain}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h5 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                    {dom.domain}
                  </h5>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-semibold border shrink-0 ${verdictStyle(dom.outlook)}`}
                  >
                    {dom.outlook}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--accent-primary)]">{dom.ruleBasis}</div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">{dom.interpretation}</p>
              </div>
              <div className="text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-faint)]">
                Lineage / Basis: {dom.lineage}
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* 3. Interactive Chronological Prediction Timeline */}
      {reading.timeline.length > 0 && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
            <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              {reading.timelineTitle}
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{reading.timelineSubtitle}</p>
          </div>

          <div className="p-5 space-y-4">
            <div
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
              role="tablist"
              aria-label={`${reading.systemTitle} prediction timeline`}
            >
              {reading.timeline.map((m, idx) => {
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedIdx(idx)}
                    className={`p-2.5 border text-left transition-colors cursor-pointer ${timelineCardStyle(m.tone, isSelected)}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-bold truncate">
                        {m.windowLabel}
                      </span>
                      {m.isCurrent && (
                        <span
                          className={`text-[9px] font-mono px-1 py-0.2 ${
                            isSelected ? 'bg-[var(--bg-surface)]/20 text-[var(--accent-ink)]' : 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                          }`}
                        >
                          NOW
                        </span>
                      )}
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 ${isSelected ? 'opacity-90' : 'opacity-80'}`}>
                      {m.calendarSpan}
                    </div>
                    <div className={`text-[10px] font-semibold mt-1 ${isSelected ? 'text-[var(--accent-ink)]' : ''}`}>
                      {m.tone}
                    </div>
                  </button>
                );
              })}
            </div>

            {activeMilestone && (
              <div className="bg-[var(--bg-subtle)] border border-[var(--accent-primary)]/30 p-4 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {activeMilestone.windowLabel} · {activeMilestone.calendarSpan}
                    </span>
                    <h5 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {activeMilestone.title}
                    </h5>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold border ${verdictStyle(activeMilestone.tone)}`}
                  >
                    {activeMilestone.tone}
                  </span>
                </div>

                <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                  Trigger: {activeMilestone.triggerRule}
                </div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  {activeMilestone.prediction}
                </p>
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-primary)]">
                  <strong className="text-[var(--accent-primary)]">Practical Guidance:</strong>{' '}
                  {activeMilestone.guidance}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Source / Lineage: {activeMilestone.lineage}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Deity Worship & Sacred Mantras */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Recommended Deity Worship &amp; Sacred Mantras
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Derived classically from your Ishta Devata (12th from Karakamsha in D-9) and active planetary focus in this system.
            </p>
          </div>
          <span className="text-[11px] font-mono text-[var(--tone-danger)]">
            Classical Devata &amp; Mantra Vidhi
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {reading.deityAndMantras.map((item) => (
            <div
              key={`${item.role}-${item.planetBasis}`}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className={`px-2 py-0.5 text-[10px] font-semibold border ${deityRoleBadge(item.role)}`}>
                    {item.role}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--accent-primary)]">
                    Basis: {item.planetBasis}
                  </span>
                </div>

                <h5 className="font-display text-lg font-semibold text-[var(--text-primary)] leading-snug">
                  {item.deity}
                </h5>

                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 space-y-1">
                  <div className="text-sm font-semibold text-[var(--tone-danger)] leading-snug">
                    {item.mantraDevanagari}
                  </div>
                  <div className="text-xs font-mono text-[var(--accent-primary)]">
                    {item.mantraTransliteration}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pt-1">
                    {item.meaning}
                  </p>
                </div>

                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  <strong>Why this deity:</strong> {item.derivationRule}
                </p>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  <strong className="text-[var(--text-primary)]">Practice:</strong> {item.practiceProtocol}
                </p>
              </div>

              <div className="text-[10px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-faint)]">
                {item.citation}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Ethical Remedies & Upayas (Free & Low-Cost First) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Practical Remedies &amp; Upayas (Free &amp; Low-Cost First)
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Grounded in traditional Jyotish &amp; Lal Kitab ethics — devotional practice, charity, fasting, and constructive conduct.
            </p>
          </div>
          <span className="text-[11px] font-mono text-[var(--tone-positive)]">Zero Fear-Based Selling</span>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-[var(--tone-positive)] bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] px-3.5 py-2.5 leading-relaxed">
            {reading.ethicsNote}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedRemedies.map((rem) => (
              <div
                key={rem.title}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      {rem.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold border ${verdictStyle(rem.costTier)}`}
                    >
                      {rem.costTier}
                    </span>
                  </div>
                  <h5 className="text-sm font-semibold text-[var(--text-primary)]">{rem.title}</h5>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">{rem.action}</p>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    <strong className="text-[var(--text-primary)]">Chart Trigger:</strong> {rem.targetBasis}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] italic">{rem.traditionalBasis}</div>
                </div>
                <div className="text-[10px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-faint)]">
                  {rem.citation}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
