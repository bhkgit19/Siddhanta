import React from 'react';
import {
  ArrowRight,
  Compass,
  Eye,
  Lightbulb,
  Radar,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  AshtakavargaExecutiveBriefing,
  AshtakavargaEyeOpenerCard,
  AshtakavargaLifePillarTile,
} from '../shared/types';

interface AshtakavargaExecutiveBriefProps {
  briefing: AshtakavargaExecutiveBriefing;
  onJumpTab?: (tab: 'houses_planets' | 'tables' | 'deep' | 'diagnostics') => void;
}

function toneBadge(tone: 'positive' | 'accent' | 'warning'): string {
  if (tone === 'positive') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (tone === 'warning') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
}

function toneBorderLeft(tone: AshtakavargaEyeOpenerCard['tone']): string {
  if (tone === 'positive') return 'border-l-[var(--tone-positive)]';
  if (tone === 'warning') return 'border-l-[var(--tone-warning)]';
  return 'border-l-[var(--accent-primary)]';
}

function pillarStatusClasses(status: AshtakavargaLifePillarTile['status']): string {
  if (status === 'Thriving' || status === 'Active') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (status === 'Watchful') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
}

function categoryBadge(cat: AshtakavargaExecutiveBriefing['actionTakeaways'][number]['category']): string {
  if (cat === 'Leverage') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (cat === 'Guardrail') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
}

export const AshtakavargaExecutiveBrief: React.FC<AshtakavargaExecutiveBriefProps> = ({
  briefing,
  onJumpTab,
}) => {
  return (
    <div className="space-y-5">
      {/* 1. Hero Archetype Briefing Card */}
      <section className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-wash)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-primary)]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Complete Ashtakavarga Executive Briefing
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)] leading-tight">
              {briefing.archetypeTitle}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {briefing.watchNowStrip.map((pill, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] font-mono text-[var(--text-primary)]"
              >
                <Radar className="w-3 h-3 text-[var(--accent-primary)]" aria-hidden="true" />
                {pill}
              </span>
            ))}
          </div>
        </div>

        <p className="text-sm text-[var(--text-primary)] leading-relaxed">
          {briefing.archetypeStory}
        </p>

        {/* 6 Core Signal Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {briefing.coreSignals.map((sig) => (
            <div
              key={sig.label}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 space-y-0.5"
            >
              <div className="text-[9px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                {sig.label}
              </div>
              <div
                className={`text-xs font-semibold font-mono tabular-nums ${
                  sig.tone === 'positive'
                    ? 'text-[var(--tone-positive)]'
                    : sig.tone === 'warning'
                      ? 'text-[var(--tone-warning)]'
                      : 'text-[var(--accent-primary)]'
                }`}
              >
                {sig.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Four-Tile At-a-Glance Life Pillars */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            At-a-Glance Life Pillars (Cross-System Synthesis)
          </h4>
          {onJumpTab && (
            <button
              type="button"
              onClick={() => onJumpTab('houses_planets')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
            >
              Explore 12 Houses <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {briefing.pillars.map((pillar) => (
            <article
              key={pillar.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h5 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    {pillar.title}
                  </h5>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    {pillar.scoreLabel}
                  </div>
                </div>
                <span
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${pillarStatusClasses(pillar.status)}`}
                >
                  {pillar.status}
                </span>
              </div>
              <p className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                {pillar.headline}
              </p>
              <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{pillar.detail}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {pillar.signals.map((sig, i) => (
                  <span
                    key={i}
                    className="rounded-md border border-[var(--border-faint)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]"
                  >
                    {sig}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Eye-Opening Insights */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Eye className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Eye-Openers &amp; Hidden Patterns in Your Chart
          </h4>
          {onJumpTab && (
            <button
              type="button"
              onClick={() => onJumpTab('deep')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
            >
              Inspect Deep Proof <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {briefing.eyeOpeners.map((card) => (
            <article
              key={card.id}
              className={`rounded-2xl border border-[var(--border-subtle)] border-l-4 ${toneBorderLeft(card.tone)} bg-[var(--bg-surface)] p-4 space-y-2.5`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${toneBadge(card.tone)}`}
                >
                  {card.tag}
                </span>
                <div className="flex flex-wrap gap-1">
                  {card.evidence.map((ev, i) => (
                    <span
                      key={i}
                      className="rounded-md bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]"
                    >
                      {ev}
                    </span>
                  ))}
                </div>
              </div>
              <h5 className="font-display text-base font-semibold text-[var(--text-primary)] leading-snug">
                {card.title}
              </h5>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">{card.insight}</p>
              <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] text-[var(--text-primary)] leading-snug">
                <span className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[9px] mr-1.5">
                  Move
                </span>
                {card.action}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Top 5 Actionable Key Takeaways */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Top 5 Actionable Takeaways (Synthesized From Every Layer)
          </h4>
          {onJumpTab && (
            <button
              type="button"
              onClick={() => onJumpTab('diagnostics')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
            >
              Remedies &amp; Scanner <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
        <ol className="space-y-2.5">
          {briefing.actionTakeaways.map((item) => (
            <li
              key={item.priority}
              className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-surface)] p-3.5 flex items-start gap-3"
            >
              <span className="w-6 h-6 rounded-lg bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                {item.priority}
              </span>
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {item.headline}
                  </span>
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${categoryBadge(item.category)}`}
                  >
                    {item.category}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{item.detail}</p>
              </div>
              {item.category === 'Leverage' ? (
                <TrendingUp className="w-4 h-4 text-[var(--tone-positive)] shrink-0 hidden sm:block mt-1" aria-hidden="true" />
              ) : item.category === 'Guardrail' ? (
                <ShieldAlert className="w-4 h-4 text-[var(--tone-warning)] shrink-0 hidden sm:block mt-1" aria-hidden="true" />
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
};
