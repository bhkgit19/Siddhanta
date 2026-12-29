import React from 'react';
import { Activity, ArrowRight, Heart, ShieldAlert, Sparkles } from 'lucide-react';
import type { DashaKalachakraAnalysis, KalachakraGatiType } from '../../shared/types';
import { useExperienceMode } from '../../utils/experienceMode';

interface KalachakraReadingCardProps {
  analysis: DashaKalachakraAnalysis;
}

function statusBadgeClasses(status: DashaKalachakraAnalysis['dehaLordStatus']): string {
  if (status === 'Strong') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (status === 'Vulnerable') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  return 'bg-[var(--bg-surface)] text-[var(--text-body)] border-[var(--border-subtle)]';
}

function gatiBadgeClasses(type: KalachakraGatiType): string {
  if (type === 'Simhavalokana') {
    return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
  }
  if (type === 'Markati') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  if (type === 'Manduka') {
    return 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)]';
  }
  return 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-faint)]';
}

function gatiShortLabel(type: KalachakraGatiType): string {
  if (type === 'Simhavalokana') return 'Simha';
  if (type === 'Markati') return 'Markati';
  if (type === 'Manduka') return 'Manduka';
  return '';
}

export const KalachakraReadingCard: React.FC<KalachakraReadingCardProps> = ({ analysis }) => {
  const { isPro } = useExperienceMode();

  const gatiByStepIndex = new Map(
    analysis.sequenceGatis.map((g) => [g.sequenceStepIndex, g]),
  );

  return (
    <section
      aria-label="Kalachakra Deha, Jeeva and Gati Analysis"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-5"
    >
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            Kalachakra Dynamics — Deha, Jeeva &amp; Gati
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {analysis.blockLabel} · {analysis.directionLabel} · BPHS Ch. 46 Navamsha-Pada wheel
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
          <span className="px-2.5 py-1 rounded-lg bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)] font-semibold">
            Paramayus {analysis.paramayusYears}y
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg border font-medium ${
              analysis.matchesMoonNavamsha
                ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
            }`}
          >
            Moon D-9: {analysis.moonNavamshaSignName}
            {analysis.matchesMoonNavamsha ? ' ★' : ''}
          </span>
        </div>
      </div>

      {/* Deha & Jeeva 2-Column Bento */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Deha (Body) */}
        <article className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--tone-warning)] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Deha (Body) · {analysis.dehaSignName}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {(analysis.isMdDeha || analysis.isAdDeha) && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]">
                  {analysis.isMdDeha ? 'MD' : 'AD'} Active
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${statusBadgeClasses(
                  analysis.dehaLordStatus,
                )}`}
              >
                {analysis.dehaLordStatus}
              </span>
            </div>
          </div>

          <div className="text-xs text-[var(--text-body)]">
            Lord: <span className="font-semibold text-[var(--text-primary)]">{analysis.dehaLord}</span>
            {isPro && (
              <span className="text-[var(--text-muted)] font-mono">
                {analysis.dehaLordHouse ? ` · H${analysis.dehaLordHouse}` : ''} · {analysis.dehaLordDignity}
              </span>
            )}
          </div>

          {(analysis.dehaAfflictions.length > 0 || analysis.dehaSupport.length > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {analysis.dehaAfflictions.slice(0, isPro ? 4 : 2).map((item, i) => (
                <span
                  key={`da-${i}`}
                  className="px-2 py-0.5 rounded-md text-[10px] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]"
                >
                  {item}
                </span>
              ))}
              {analysis.dehaSupport.slice(0, isPro ? 4 : 2).map((item, i) => (
                <span
                  key={`ds-${i}`}
                  className="px-2 py-0.5 rounded-md text-[10px] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]"
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </article>

        {/* Jeeva (Soul / Vitality) */}
        <article className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-[var(--tone-positive)] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Jeeva (Soul) · {analysis.jeevaSignName}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {(analysis.isMdJeeva || analysis.isAdJeeva) && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]">
                  {analysis.isMdJeeva ? 'MD' : 'AD'} Active
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${statusBadgeClasses(
                  analysis.jeevaLordStatus,
                )}`}
              >
                {analysis.jeevaLordStatus}
              </span>
            </div>
          </div>

          <div className="text-xs text-[var(--text-body)]">
            Lord: <span className="font-semibold text-[var(--text-primary)]">{analysis.jeevaLord}</span>
            {isPro && (
              <span className="text-[var(--text-muted)] font-mono">
                {analysis.jeevaLordHouse ? ` · H${analysis.jeevaLordHouse}` : ''} · {analysis.jeevaLordDignity}
              </span>
            )}
          </div>

          {(analysis.jeevaAfflictions.length > 0 || analysis.jeevaSupport.length > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {analysis.jeevaAfflictions.slice(0, isPro ? 4 : 2).map((item, i) => (
                <span
                  key={`ja-${i}`}
                  className="px-2 py-0.5 rounded-md text-[10px] bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]"
                >
                  {item}
                </span>
              ))}
              {analysis.jeevaSupport.slice(0, isPro ? 4 : 2).map((item, i) => (
                <span
                  key={`js-${i}`}
                  className="px-2 py-0.5 rounded-md text-[10px] bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]"
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* Active Period Geometry Strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] text-xs">
        <span className="font-semibold text-[var(--text-primary)]">
          {analysis.activeMdSignName} MD Position:
        </span>
        <span className="font-mono tabular-nums text-[var(--text-body)]">
          H{analysis.mdHouseFromLagna} Lagna
        </span>
        <span className="font-mono tabular-nums text-[var(--text-body)]">
          H{analysis.mdHouseFromMoon} Moon
        </span>
        <span className="font-mono tabular-nums text-[var(--text-body)]">
          H{analysis.mdHouseFromDeha} Deha
        </span>
        <span className="font-mono tabular-nums text-[var(--text-body)]">
          H{analysis.mdHouseFromJeeva} Jeeva
        </span>
        {analysis.mdOccupants.length > 0 && (
          <span className="text-[var(--accent-primary)] font-medium">
            · Occupied by {analysis.mdOccupants.join(', ')}
          </span>
        )}
      </div>

      {/* 9-Sign Sequence Strip with Gati Jump Pills */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            9-Sign Kalachakra Sequence &amp; Gati Jumps
          </span>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            <span className={`px-1.5 py-0.5 rounded border ${gatiBadgeClasses('Simhavalokana')}`}>
              Simha (Lion&apos;s Glance)
            </span>
            <span className={`px-1.5 py-0.5 rounded border ${gatiBadgeClasses('Markati')}`}>
              Markati (Reversal)
            </span>
            <span className={`px-1.5 py-0.5 rounded border ${gatiBadgeClasses('Manduka')}`}>
              Manduka (Leap)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {analysis.sequenceSignNames.map((signName, idx) => {
            const gati = gatiByStepIndex.get(idx);
            const isMd = signName === analysis.activeMdSignName;
            const isAd = signName === analysis.activeAdSignName;
            const isDeha = signName === analysis.dehaSignName;
            const isJeeva = signName === analysis.jeevaSignName;
            const isD9 = signName === analysis.moonNavamshaSignName;
            return (
              <React.Fragment key={`${signName}-${idx}`}>
                {idx > 0 &&
                  (gati ? (
                    <span
                      title={gati.summary}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${gatiBadgeClasses(
                        gati.type,
                      )}`}
                    >
                      <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                      {gatiShortLabel(gati.type)}
                    </span>
                  ) : (
                    <ArrowRight
                      className="w-3 h-3 text-[var(--text-muted)]/60 shrink-0"
                      aria-hidden="true"
                    />
                  ))}

                <div
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs ${
                    isMd
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                      : isAd
                        ? 'bg-[var(--bg-elevated)] border-[var(--accent-border)] text-[var(--text-primary)] font-medium'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-body)]'
                  }`}
                >
                  <span>{signName}</span>
                  {isDeha && (
                    <span
                      title="Deha (Body) sign"
                      className="px-1 py-0 rounded text-[9px] font-mono bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border border-[var(--tone-warning-border)]"
                    >
                      Deha
                    </span>
                  )}
                  {isJeeva && (
                    <span
                      title="Jeeva (Soul) sign"
                      className="px-1 py-0 rounded text-[9px] font-mono bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border border-[var(--tone-positive-border)]"
                    >
                      Jeeva
                    </span>
                  )}
                  {isD9 && (
                    <span
                      title="Moon D-9 Navamsha sign"
                      className="px-1 py-0 rounded text-[9px] font-mono bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--accent-border)]"
                    >
                      D-9
                    </span>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Active Gati Transition Callout */}
      {analysis.activeGati && (
        <div className="rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/50 p-3.5 space-y-1 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--tone-warning)]">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Active Transition: {analysis.activeGati.type} Gati ({analysis.activeGati.fromSignName} →{' '}
            {analysis.activeGati.toSignName})
          </div>
          <p className="text-[var(--text-body)] leading-relaxed">{analysis.activeGati.summary}</p>
          <p className="text-[var(--text-muted)] leading-relaxed">
            <span className="font-semibold text-[var(--text-primary)]">Guidance:</span>{' '}
            {analysis.activeGati.advice}
          </p>
        </div>
      )}

      {/* Ethics Note */}
      <p className="text-[11px] text-[var(--text-muted)] italic">{analysis.ethicsNote}</p>
    </section>
  );
};
