import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  HeartHandshake,
} from 'lucide-react';
import type { DashaPeriodPredictionResult } from '../../shared/types';
import { trimToMaxSentences } from '../../utils/dashaViewModel';
import { useExperienceMode } from '../../utils/experienceMode';
import { DashaSpecialLagnaCard } from '../DashaSpecialLagnaCard';
import { KalachakraReadingCard } from './KalachakraReadingCard';
import type { DashaDeepDiveTab } from '../DashaPredictionPanel';

interface DashaOverviewTabProps {
  prediction: DashaPeriodPredictionResult;
  activeChainTitle: string;
  onTabChange: (tab: DashaDeepDiveTab) => void;
  onOpenJaimini?: () => void;
  onSelectTransitDate: (dateIso: string) => void;
}

export const DashaOverviewTab: React.FC<DashaOverviewTabProps> = ({
  prediction,
  activeChainTitle,
  onTabChange,
  onOpenJaimini,
  onSelectTransitDate,
}) => {
  const { isPro } = useExperienceMode();
  const [showRemedies, setShowRemedies] = useState(false);
  const [copiedMantraIdx, setCopiedMantraIdx] = useState<number | null>(null);

  const kpHighCount = prediction.kpHouseGroups.filter(
    (g) => g.overallStatus === 'High Probability (Promised + Activated)',
  ).length;

  return (
    <div className="space-y-6">
      {/* Synthesized Multi-Book Agreement */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Synthesized Multi-Book Agreement
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              How all four classical frameworks independently read {activeChainTitle} on{' '}
              <span className="font-mono text-[var(--text-primary)]">{prediction.transitDate}</span>.
            </p>
          </div>
          {isPro && (
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {prediction.ayanamsaName} · {prediction.timezoneLabel}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <article className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--accent-primary)] uppercase tracking-wider">
                  Parashari (BPHS) &amp; Transits
                </span>
                {isPro && (
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    Delta {prediction.bphsAnalysis.bphsScoreDelta >= 0 ? '+' : ''}
                    {prediction.bphsAnalysis.bphsScoreDelta}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">
                {trimToMaxSentences(prediction.bphsAnalysis.summary, 2)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTabChange('bphs-transits')}
              className="self-start text-[11px] font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              Open BPHS &amp; Sensitive Transits →
            </button>
          </article>

          <article className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--accent-primary)] uppercase tracking-wider">
                  Bhrigu Nandi Nadi (R.G. Rao)
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  {prediction.naadiTriggers.length} active link
                  {prediction.naadiTriggers.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">
                {trimToMaxSentences(prediction.bnnAnalysis.summary, 2)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#/bhrigu-nadi/transits';
              }}
              className="self-start text-[11px] font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              Open Bhrigu Nandi Nadi →
            </button>
          </article>

          <article className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--accent-primary)] uppercase tracking-wider">
                  KP 3-Tier Stellar
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  {kpHighCount} high-prob domain{kpHighCount === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">
                {trimToMaxSentences(prediction.dashaTransitSynergyNote, 2)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTabChange('kp')}
              className="self-start text-[11px] font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              Open KP Predictions →
            </button>
          </article>

          <article className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--accent-primary)] uppercase tracking-wider">
                  Jaimini &amp; K.N. Rao Double Transit
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  MD Sign: {prediction.jaiminiAnalysis.mdSignName}
                </span>
              </div>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">
                {trimToMaxSentences(prediction.jaiminiAnalysis.summary, 2)}
              </p>
            </div>
            {onOpenJaimini ? (
              <button
                type="button"
                onClick={onOpenJaimini}
                className="self-start text-[11px] font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
              >
                Open Jaimini Tab →
              </button>
            ) : (
              <span className="text-[11px] text-[var(--text-muted)]">Jaimini Rashi lens active</span>
            )}
          </article>
        </div>

        {/* Swa-Bhukti & Dual-Lordship Filters (Pro mode) */}
        {isPro && (prediction.swaBhuktiNote || prediction.dualLordshipNote) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-faint)]">
            {prediction.swaBhuktiNote && (
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-3.5 text-xs space-y-1">
                <div className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px]">
                  Swa-Bhukti Filter (BPHS)
                </div>
                <p className="text-[var(--text-body)] leading-relaxed">
                  {prediction.swaBhuktiNote}
                </p>
              </div>
            )}
            {prediction.dualLordshipNote && (
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-3.5 text-xs space-y-1">
                <div className="font-semibold text-[var(--accent-primary)] uppercase tracking-wider text-[10px]">
                  Dual-Lordship Filter
                </div>
                <p className="text-[var(--text-body)] leading-relaxed">
                  {prediction.dualLordshipNote}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Kalachakra Deha / Jeeva / Gati Dynamics Card */}
      {prediction.kalachakraAnalysis && (
        <KalachakraReadingCard analysis={prediction.kalachakraAnalysis} />
      )}

      {/* Special Lagna Transit Amplifier Card */}
      {prediction.specialLagnaTransitEval && (
        <DashaSpecialLagnaCard
          evaluation={prediction.specialLagnaTransitEval}
          transitDate={prediction.transitDate}
          onSelectTransitDate={onSelectTransitDate}
        />
      )}

      {/* Deity, Mantras & Ethical Remedies (Collapsible, English-Only + Copy Mantra) */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRemedies((v) => !v)}
          aria-expanded={showRemedies}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-elevated)] transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <HeartHandshake className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <div>
              <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Deity, Mantras &amp; Ethical Remedies
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {prediction.deityAndMantras.length} Devata &amp; Mantra guides ·{' '}
                {prediction.remedies.length} free &amp; low-cost classical remedies
              </div>
            </div>
          </div>
          {showRemedies ? (
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          )}
        </button>

        {showRemedies && (
          <div className="p-5 pt-2 border-t border-[var(--border-faint)] space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {prediction.deityAndMantras.map((item, idx) => (
                <article
                  key={`${item.role}-${idx}`}
                  className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] rounded-xl p-4 space-y-2.5"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                    {item.role} · {item.planetBasis}
                  </div>
                  <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {item.deity}
                  </h4>
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-faint)] rounded-xl px-3 py-2 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-[var(--accent-primary)]">
                        {item.mantraTransliteration}
                      </div>
                      <button
                        type="button"
                        aria-label={`Copy mantra for ${item.deity}`}
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(item.mantraTransliteration)
                            .then(() => {
                              setCopiedMantraIdx(idx);
                              setTimeout(
                                () => setCopiedMantraIdx((cur) => (cur === idx ? null : cur)),
                                1800,
                              );
                            })
                            .catch(() => {});
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                      >
                        {copiedMantraIdx === idx ? (
                          <>
                            <Check className="w-3 h-3 text-[var(--tone-positive)]" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-body)] leading-relaxed">{item.meaning}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{item.derivationRule}</p>
                  <p className="text-[11px] text-[var(--tone-positive)] font-medium">
                    {item.practiceProtocol}
                  </p>
                </article>
              ))}
            </div>

            <div className="space-y-3">
              <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Ethical Free &amp; Low-Cost Period Remedies
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {prediction.remedies.map((rem, idx) => (
                  <div
                    key={`${rem.title}-${idx}`}
                    className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] rounded-xl p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {rem.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)] whitespace-nowrap">
                        {rem.costTier} · {rem.category}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-body)] leading-relaxed">{rem.action}</p>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {rem.targetBasis}
                      {isPro && (
                        <>
                          {' '}
                          · <em>{rem.citation}</em>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
