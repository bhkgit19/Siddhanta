import React, { useState } from 'react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import type { CalculationConfig, ChartProfilePlaintext } from '../shared/types';
import { REFERENCE_CHARTS } from '../engine/referenceCharts';

interface OnboardingWizardProps {
  onOpenNewChart: () => void;
  onExploreDemoChart: (chartId: string) => void;
  onDismiss: () => void;
  defaultConfig: CalculationConfig;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onOpenNewChart,
  onExploreDemoChart,
  onDismiss,
}) => {
  const [selectedDemoId, setSelectedDemoId] = useState<string>(REFERENCE_CHARTS[0].id);

  return (
    <section
      aria-label="Welcome to Siddhanta"
      className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-3xl p-6 sm:p-10 space-y-6"
    >
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent-primary)]">
          Welcome to Siddhanta
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] leading-tight">
          Start with your own birth chart — or explore a verified reference chart.
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          Your charts stay private on this device (or end-to-end encrypted if you enable Cloud
          Vault). You can enter an exact birth time or choose &ldquo;Birth time unknown&rdquo; and
          refine it later with Birth Time Rectification.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-1.5">
          <div className="font-mono text-[var(--accent-primary)] font-semibold">Step 1</div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Enter date &amp; time
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Supports 12-hour AM/PM or 24-hour time with seconds, plus an explicit unknown-time mode.
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-1.5">
          <div className="font-mono text-[var(--accent-primary)] font-semibold">Step 2</div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Search city or drop a pin
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Auto-resolves historical daylight saving time and IANA time zones with manual UTC-offset
            override.
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-1.5">
          <div className="font-mono text-[var(--accent-primary)] font-semibold">Step 3</div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Verify Lagna preview &amp; save
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Confirm the exact sidereal Lagna and timezone offset before saving your profile.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenNewChart}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors min-h-[44px]"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            Create My Birth Chart
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2">
            <select
              aria-label="Choose a demo chart to explore"
              value={selectedDemoId}
              onChange={(e) => setSelectedDemoId(e.target.value)}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl px-3 py-2.5 text-xs text-[var(--text-primary)] min-h-[44px]"
            >
              {REFERENCE_CHARTS.map((c: ChartProfilePlaintext) => (
                <option key={c.id} value={c.id}>
                  Demo: {c.displayName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onExploreDemoChart(selectedDemoId)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors min-h-[44px]"
            >
              <Compass className="w-3.5 h-3.5 text-[var(--accent-secondary)]" aria-hidden="true" />
              Explore Demo Chart
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-4"
        >
          Dismiss welcome guide
        </button>
      </div>
    </section>
  );
};
