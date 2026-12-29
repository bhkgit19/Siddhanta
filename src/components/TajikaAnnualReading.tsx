import React, { useEffect, useState } from 'react';
import type {
  TajikaDomainForecast,
  TajikaMuddaPeriod,
  TajikaPillarSummary,
  TajikaVarshaphalaResult,
} from '../shared/types';

interface TajikaAnnualReadingProps {
  data: TajikaVarshaphalaResult;
  nativeName: string;
  section?: 'all' | 'overview' | 'timeline';
}

function verdictStyle(verdict: string): string {
  switch (verdict) {
    case 'Favorable':
    case 'Strong':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Moderately Favorable':
    case 'Supportive':
    case 'Productive':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Mixed':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    default:
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

function timelineSegmentBg(tone: TajikaMuddaPeriod['tone'], isSelected: boolean): string {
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

function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!y || !m || !d) return iso;
  return `${months[m - 1]} ${d}`;
}

export const TajikaAnnualReading: React.FC<TajikaAnnualReadingProps> = ({
  data,
  nativeName,
  section = 'all',
}) => {
  const { annualReport, muddaDasha, varshaYear } = data;

  const defaultSelectedIdx = Math.max(
    0,
    muddaDasha.findIndex((m) => m.isActiveNow),
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(defaultSelectedIdx);
  const [expandedSubIdx, setExpandedSubIdx] = useState<number | null>(null);
  const [selectedDomainId, setSelectedDomainId] = useState<TajikaDomainForecast['id']>('career');
  const [showAllDomains, setShowAllDomains] = useState<boolean>(false);

  // Reset selected period cleanly whenever Varsha year or chart changes
  useEffect(() => {
    const activeIdx = muddaDasha.findIndex((m) => m.isActiveNow);
    setSelectedIdx(activeIdx >= 0 ? activeIdx : 0);
    setExpandedSubIdx(null);
  }, [varshaYear, data.solarReturnUtcIso, muddaDasha]);

  const selectedPeriod = muddaDasha[selectedIdx] ?? muddaDasha[0];
  const activeDomain =
    annualReport.domainForecasts.find((d) => d.id === selectedDomainId) ??
    annualReport.domainForecasts[0] ??
    null;
  const totalDays = muddaDasha.reduce((sum, m) => sum + m.durationDays, 0) || 365.25;

  const showOverview = section === 'all' || section === 'overview';
  const showTimeline = section === 'all' || section === 'timeline';

  const shortDomainLabel = (id: TajikaDomainForecast['id'], fallback: string): string => {
    switch (id) {
      case 'career':
        return 'Career & Status';
      case 'wealth':
        return 'Wealth & Gains';
      case 'relationships':
        return 'Relationships';
      case 'health':
        return 'Health & Vitality';
      case 'learning':
        return 'Learning & Travel';
      case 'home':
        return 'Home & Peace';
      default:
        return fallback;
    }
  };

  const renderDomainDetailCard = (dom: TajikaDomainForecast) => (
    <article
      key={dom.id}
      className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-faint)]">
        <div>
          <h4 className="font-display text-xl font-semibold text-[var(--text-primary)] leading-tight">
            {dom.title}
          </h4>
          <p className="text-xs font-medium text-[var(--accent-primary)] mt-0.5">{dom.headline}</p>
        </div>
        <span
          className={`px-2.5 py-0.5 text-xs font-semibold border shrink-0 ${verdictStyle(dom.rating)}`}
        >
          {dom.rating}
        </span>
      </div>

      <p className="text-sm text-[var(--text-primary)] leading-relaxed">{dom.detailedReading}</p>

      {(dom.supportingSignals.length > 0 || dom.watchOutSignals.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {dom.supportingSignals.length > 0 && (
            <div className="rounded-lg bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] p-3 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                Supporting Signals
              </div>
              <ul className="space-y-1 text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                {dom.supportingSignals.map((sig, i) => (
                  <li key={i}>{sig}</li>
                ))}
              </ul>
            </div>
          )}
          {dom.watchOutSignals.length > 0 && (
            <div className="rounded-lg bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-3 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                Watch-Outs
              </div>
              <ul className="space-y-1 text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                {dom.watchOutSignals.map((sig, i) => (
                  <li key={i}>{sig}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-faint)] text-[11px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {dom.peakWindows.length > 0 && (
            <span className="text-[var(--text-primary)]">
              <strong className="text-[var(--tone-positive)]">Peak dates:</strong>{' '}
              <span className="font-mono">{dom.peakWindows.join(' · ')}</span>
            </span>
          )}
          {dom.cautionWindows.length > 0 && (
            <span className="text-[var(--text-primary)]">
              <strong className="text-[var(--tone-warning)]">Careful dates:</strong>{' '}
              <span className="font-mono">{dom.cautionWindows.join(' · ')}</span>
            </span>
          )}
        </div>
        <span className="text-[var(--text-muted)]">{dom.citations.join(' · ')}</span>
      </div>
    </article>
  );

  return (
    <div className="space-y-6">
      {/* 1. Executive Annual Overview & Verdict */}
      {showOverview && (
      <section id="tajika-overview" className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Descriptive Annual Varshaphala · {nativeName} · Year #{data.completedYears + 1} ({varshaYear}–{varshaYear + 1})
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
              How Your {varshaYear}–{varshaYear + 1} Solar Year Unfolds
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2.5 py-1 text-xs font-semibold border ${verdictStyle(annualReport.overallVerdict)}`}
            >
              Overall: {annualReport.overallVerdict}
            </span>
            <span className="px-2.5 py-1 text-xs font-mono tabular-nums bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
              Index {annualReport.overallScore}/100
            </span>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <p className="font-display text-lg font-semibold text-[var(--accent-primary)] leading-snug">
            {annualReport.headline}
          </p>

          <div className="space-y-3 text-sm text-[var(--text-primary)] leading-relaxed max-w-4xl">
            {annualReport.executiveSummary.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          {/* Supporting vs Challenging Factors Side by Side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="rounded-xl bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                Supporting Strengths &amp; Tailwinds
              </h4>
              <ul className="space-y-1.5 text-xs text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                {annualReport.supportingFactors.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                Watch-Out Factors &amp; Friction Points
              </h4>
              <ul className="space-y-1.5 text-xs text-[var(--text-primary)] list-disc list-inside leading-relaxed">
                {annualReport.challengingFactors.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Collapsible 4 Classical Pillar Notes (avoids cluttering overview with duplicate Muntha/Varsheshwara cards) */}
          <details className="border-t border-[var(--border-faint)] pt-3 text-xs">
            <summary className="cursor-pointer select-none font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              Show classical pillar breakdown (4 Tajika foundations &amp; methodology)
            </summary>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3">
              {annualReport.pillars.map((pillar: TajikaPillarSummary) => (
                <div
                  key={pillar.id}
                  className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{pillar.title}</span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-medium border ${verdictStyle(pillar.verdict)}`}
                    >
                      {pillar.verdict}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)]/90 leading-relaxed">{pillar.summary}</p>
                  <div className="text-[11px] text-[var(--text-muted)]">{pillar.citation}</div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] pt-3 leading-relaxed">
              {annualReport.methodologyNote}
            </p>
          </details>
        </div>
      </section>
      )}

      {/* 2. Interactive Year-Long Timeline (Mudda Dasha + Antardasha Sub-Periods) */}
      {showTimeline && (
      <section id="tajika-timeline" className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Year-Long Timeline — Mudda Dasha &amp; Sub-Periods ({varshaYear}–{varshaYear + 1})
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Select any period on the proportional solar-year bar or expand any phase below to inspect its 9 Mudda Antardasha sub-windows.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 text-[var(--tone-positive)]">
              <span className="w-2.5 h-2.5 bg-[var(--tone-positive)] inline-block" /> Favorable
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--accent-primary)]">
              <span className="w-2.5 h-2.5 bg-[var(--accent-primary)] inline-block" /> Productive
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--tone-warning)]">
              <span className="w-2.5 h-2.5 bg-[var(--tone-warning)] inline-block" /> Mixed
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--tone-danger)]">
              <span className="w-2.5 h-2.5 bg-[var(--tone-danger)] inline-block" /> Caution
            </span>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Best & Sensitive Highlight Windows */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-positive)]">
                Strongest Windows for Initiative
              </div>
              {annualReport.keyWindows.bestWindows.length === 0 ? (
                <p className="text-[var(--text-muted)]">No standout peak window; steady pacing throughout the year.</p>
              ) : (
                <ul className="space-y-1.5">
                  {annualReport.keyWindows.bestWindows.map((w, i) => (
                    <li key={i} className="leading-snug">
                      <span className="font-semibold text-[var(--text-primary)]">{w.lord}</span>{' '}
                      <span className="font-mono text-[11px] text-[var(--accent-primary)]">({w.dates})</span>
                      <span className="text-[var(--text-muted)]"> — {w.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tone-warning)]">
                Sensitive Windows Requiring Extra Care
              </div>
              {annualReport.keyWindows.sensitiveWindows.length === 0 ? (
                <p className="text-[var(--text-muted)]">No high-caution Mudda windows flagged in this solar year.</p>
              ) : (
                <ul className="space-y-1.5">
                  {annualReport.keyWindows.sensitiveWindows.map((w, i) => (
                    <li key={i} className="leading-snug">
                      <span className="font-semibold text-[var(--text-primary)]">{w.lord}</span>{' '}
                      <span className="font-mono text-[11px] text-[var(--tone-danger)]">({w.dates})</span>
                      <span className="text-[var(--text-muted)]"> — {w.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Proportional 12-Month Visual Mudda Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] mb-1.5">
              <span>Start: {muddaDasha[0]?.startDateIso}</span>
              <span>Proportional Solar Year ({Math.round(totalDays)} days)</span>
              <span>End: {muddaDasha[muddaDasha.length - 1]?.endDateIso}</span>
            </div>
            <div
              className="flex flex-wrap sm:flex-nowrap w-full border border-[var(--border-subtle)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]"
              role="group"
              aria-label="Proportional Mudda Dasha Annual Timeline"
            >
              {muddaDasha.map((m, idx) => {
                const widthPct = Math.max(6, (m.durationDays / totalDays) * 100);
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={`${m.lord}-${m.startDateIso}`}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${m.lord} Mudda Dasha ${m.startDateIso} to ${m.endDateIso}, ${m.tone}`}
                    onClick={() => setSelectedIdx(idx)}
                    style={{ flexBasis: `${widthPct}%` }}
                    className={`flex-grow px-2 py-2.5 text-left transition-colors cursor-pointer min-w-[72px] sm:min-w-0 ${timelineSegmentBg(
                      m.tone,
                      isSelected,
                    )}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold truncate">{m.lord}</span>
                      {m.isActiveNow && (
                        <span
                          className={`text-[9px] font-mono uppercase px-1 ${
                            isSelected ? 'bg-[var(--bg-surface)] text-[var(--tone-danger)]' : 'bg-[var(--tone-danger)] text-[var(--accent-ink)]'
                          }`}
                        >
                          Now
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums opacity-85 truncate mt-0.5">
                      {formatShortDate(m.startDateIso)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Period Deep-Dive Inspector */}
          {selectedPeriod && (
            <div
              id="tajika-inspector"
              className="bg-[var(--bg-subtle)] border border-[var(--accent-primary)]/35 p-4 space-y-3 scroll-mt-16"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {selectedPeriod.lord} Mudda Dasha
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-medium border ${verdictStyle(selectedPeriod.tone)}`}
                    >
                      {selectedPeriod.tone}
                    </span>
                    {selectedPeriod.isActiveNow && (
                      <span className="px-2 py-0.5 text-[11px] font-mono font-semibold bg-[var(--tone-danger)] text-[var(--accent-ink)]">
                        Active Now
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-medium text-[var(--accent-primary)] mt-0.5">
                    {selectedPeriod.headline}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {selectedPeriod.startDateIso} → {selectedPeriod.endDateIso}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {selectedPeriod.durationDays} days · Varsha H{selectedPeriod.varshaHouse} ({selectedPeriod.varshaSignName})
                    {selectedPeriod.panchaVargiyaBala !== null
                      ? ` · PVB ${selectedPeriod.panchaVargiyaBala.toFixed(2)}/20`
                      : ' · Nodal Period'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {selectedPeriod.roles.map((r) => (
                  <span
                    key={r}
                    className="px-2 py-0.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                  >
                    {r}
                  </span>
                ))}
                {selectedPeriod.activeYogas.map((y) => (
                  <span
                    key={y}
                    className="px-2 py-0.5 bg-[var(--accent-wash)] border border-[var(--accent-border)] text-[var(--accent-primary)] font-medium"
                  >
                    {y}
                  </span>
                ))}
                {selectedPeriod.activatedSahams.map((s) => (
                  <span
                    key={s}
                    className="px-2 py-0.5 bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] text-[var(--tone-warning)]"
                  >
                    {s}
                  </span>
                ))}
              </div>

              <p className="text-xs text-[var(--text-primary)] leading-relaxed">{selectedPeriod.narrative}</p>

              <div className="bg-[var(--bg-surface)] border-l-2 border-[var(--accent-primary)] px-3 py-2 text-xs text-[var(--text-primary)]">
                <strong className="text-[var(--accent-primary)]">Practical Focus:</strong>{' '}
                {selectedPeriod.practicalGuidance}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  aria-expanded={expandedSubIdx === selectedIdx}
                  onClick={() =>
                    setExpandedSubIdx((prev) => (prev === selectedIdx ? null : selectedIdx))
                  }
                  className="px-3 py-1.5 text-xs font-medium bg-[var(--bg-surface)] border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-wash)] cursor-pointer"
                >
                  {expandedSubIdx === selectedIdx
                    ? `Hide ${selectedPeriod.lord} Antardasha Sub-Periods`
                    : `Inspect 9 ${selectedPeriod.lord} Antardasha Sub-Periods`}
                </button>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {selectedPeriod.citations.join(' · ')}
                </span>
              </div>

              {expandedSubIdx === selectedIdx && (
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto mt-2">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <th className="py-2 px-3">Antardasha</th>
                        <th className="py-2 px-3">Date Window</th>
                        <th className="py-2 px-3 text-right">Days</th>
                        <th className="py-2 px-3">Sub-Period Focus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-faint)]">
                      {selectedPeriod.antardashas.map((sub) => (
                        <tr
                          key={`${selectedPeriod.lord}-${sub.lord}-${sub.startDateIso}`}
                          className={sub.isActiveNow ? 'bg-[var(--tone-danger-bg)]' : 'hover:bg-[var(--bg-elevated)]'}
                        >
                          <td className="py-2 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                            {selectedPeriod.lord} / {sub.lord}
                            {sub.isActiveNow && (
                              <span className="ml-1.5 text-[10px] font-mono text-[var(--tone-danger)]">
                                (Now)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                            {sub.startDateIso} → {sub.endDateIso}
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-right text-[var(--text-primary)]">
                            {sub.durationDays}
                          </td>
                          <td className="py-2 px-3 text-[var(--text-primary)]">{sub.focusNote}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Compact Chronological Phase Directory (click any row to inspect above — no duplicated paragraphs) */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              All {muddaDasha.length} Annual Phases (Select to Inspect)
            </div>
            <div className="divide-y divide-[var(--border-faint)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
              {muddaDasha.map((m, idx) => {
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={`${m.lord}-${m.startDateIso}-row`}
                    type="button"
                    onClick={() => {
                      setSelectedIdx(idx);
                      document
                        .getElementById('tajika-inspector')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[var(--accent-wash)]'
                        : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] text-[var(--text-muted)] w-4 shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
                        {m.lord}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[var(--accent-primary)]">
                        {m.startDateIso} → {m.endDateIso} ({m.durationDays}d)
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-medium border ${verdictStyle(m.tone)}`}
                      >
                        {m.tone}
                      </span>
                      {m.isActiveNow && (
                        <span className="px-1.5 py-0.5 text-[10px] font-mono bg-[var(--tone-danger)] text-[var(--accent-ink)]">
                          Current
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[var(--text-muted)] truncate max-w-full sm:max-w-[45%]">
                      {m.headline}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 3. Life-Domain Annual Forecast — Clean Master-Detail Picker (6 Areas) */}
      {showOverview && (
      <section id="tajika-domains" className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Annual Predictions by Life Area
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Select a life area to read its Tajika forecast across house lords, Harsha Bala, Sahams, Muntha, Shodashayogas, and compressed Mudda/Patyayini timing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllDomains((prev) => !prev)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            {showAllDomains ? 'Focused Single View' : 'Expand All 6'}
          </button>
        </div>

        <div className="p-5 space-y-5">
          {!showAllDomains && (
            <div
              role="tablist"
              aria-label="Select a Tajika life area"
              className="grid grid-cols-2 lg:grid-cols-3 gap-2.5"
            >
              {annualReport.domainForecasts.map((dom) => {
                const isSelected = dom.id === activeDomain?.id;
                return (
                  <button
                    key={dom.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedDomainId(dom.id)}
                    className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                        {shortDomainLabel(dom.id, dom.title)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-semibold border shrink-0 ${verdictStyle(dom.rating)}`}
                      >
                        {dom.rating}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {dom.peakWindows[0] ?? dom.headline}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {showAllDomains ? (
            <div className="space-y-4">
              {annualReport.domainForecasts.map((dom) => renderDomainDetailCard(dom))}
            </div>
          ) : (
            activeDomain && renderDomainDetailCard(activeDomain)
          )}
        </div>
      </section>
      )}
    </div>
  );
};
