import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Calendar,
  Loader2,
  Moon,
  RefreshCw,
} from 'lucide-react';
import type {
  EventDetectedWindow,
  EventScannerDomainId,
  EventScannerHorizonYears,
  FutureEventScanResult,
} from '../../shared/types';
import { downloadIcsEvent } from '../../utils/icsExport';
import { formatShortDate, verdictColorClasses, type WindowSort } from './scannerFormatters';

export interface BestDateEntry {
  domainId: EventScannerDomainId;
  domainLabel: string;
  domainShortLabel: string;
  win: EventDetectedWindow;
}

interface BestDatesFocusedViewProps {
  horizonYears: EventScannerHorizonYears;
  onChangeHorizon: (yr: EventScannerHorizonYears) => void;
  startDateIso: string;
  onChangeStartDate: (iso: string) => void;
  bestDatesDomain: 'all' | EventScannerDomainId;
  onChangeDomain: (dom: 'all' | EventScannerDomainId) => void;
  bestDatesSort: WindowSort;
  onChangeSort: (sort: WindowSort) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  scanResult: FutureEventScanResult | null;
  bestDateEntries: BestDateEntry[];
  bestDateCountsByDomain: Record<string, number>;
  isWindowLogged: (win: EventDetectedWindow, domainId: EventScannerDomainId) => boolean;
  onLogWindow?: (
    win: EventDetectedWindow,
    domainOverride: { domainId: EventScannerDomainId; label: string },
  ) => Promise<void> | void;
  onInspectPeakDate: (dateIso: string) => void;
  onBackToToday?: () => void;
  onClearFocus?: () => void;
}

export const BestDatesFocusedView: React.FC<BestDatesFocusedViewProps> = ({
  horizonYears,
  onChangeHorizon,
  startDateIso,
  onChangeStartDate,
  bestDatesDomain,
  onChangeDomain,
  bestDatesSort,
  onChangeSort,
  loading,
  error,
  onRetry,
  scanResult,
  bestDateEntries,
  bestDateCountsByDomain,
  isWindowLogged,
  onLogWindow,
  onInspectPeakDate,
  onBackToToday,
  onClearFocus,
}) => {
  return (
    <div className="space-y-6">
      <section
        aria-label="Best Dates Ahead"
        className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[var(--border-faint)]">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Focused View · Best Dates Ahead
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-tight">
              Best Dates Ahead · Peak &amp; Strong Windows
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Showing only your highest-convergence upcoming peak and strong dates across the next{' '}
              {horizonYears} {horizonYears === 1 ? 'year' : 'years'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onBackToToday && (
              <button
                type="button"
                onClick={onBackToToday}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Today
              </button>
            )}
            {onClearFocus && (
              <button
                type="button"
                onClick={onClearFocus}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors"
              >
                Show Full Event Scanner
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Scan horizon"
              className="inline-flex items-center rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-0.5 text-xs"
            >
              {([1, 3, 5] as EventScannerHorizonYears[]).map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => onChangeHorizon(yr)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap tabular-nums ${
                    horizonYears === yr
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {yr} {yr === 1 ? 'Year' : 'Years'}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                From
              </span>
              <input
                type="date"
                value={startDateIso}
                onChange={(e) => {
                  if (e.target.value) onChangeStartDate(e.target.value);
                }}
                aria-label="Best dates scan start date"
                className="bg-transparent font-mono tabular-nums text-xs text-[var(--text-primary)] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <span>Sort:</span>
            <button
              type="button"
              onClick={() => onChangeSort('conviction')}
              className={`px-2.5 py-1 rounded-lg border transition-colors ${
                bestDatesSort === 'conviction'
                  ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] font-medium'
                  : 'border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              Strongest First
            </button>
            <button
              type="button"
              onClick={() => onChangeSort('chronological')}
              className={`px-2.5 py-1 rounded-lg border transition-colors ${
                bestDatesSort === 'chronological'
                  ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] font-medium'
                  : 'border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              Soonest First
            </button>
          </div>
        </div>

        {loading && !scanResult && (
          <div className="flex items-center gap-2.5 py-6 text-sm text-[var(--text-muted)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
            Finding your best upcoming peak windows across the next {horizonYears}{' '}
            {horizonYears === 1 ? 'year' : 'years'}…
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] p-4 text-xs text-[var(--tone-danger)] flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        {scanResult && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1" role="tablist" aria-label="Filter best dates by life area">
            <button
              type="button"
              role="tab"
              aria-selected={bestDatesDomain === 'all'}
              onClick={() => onChangeDomain('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                bestDatesDomain === 'all'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              All Best Dates ({bestDateCountsByDomain.all ?? 0})
            </button>
            {scanResult.domains.map((dom) => {
              const active = bestDatesDomain === dom.domainId;
              const count = bestDateCountsByDomain[dom.domainId] ?? 0;
              return (
                <button
                  key={dom.domainId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeDomain(dom.domainId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {dom.shortLabel} ({count})
                </button>
              );
            })}
          </div>
        )}
      </section>

      {scanResult && (
        <section aria-label="Upcoming peak and strong windows" className="space-y-4">
          {bestDateEntries.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-8 text-center space-y-2.5">
              <p className="font-display text-xl text-[var(--text-primary)]">
                No Peak or Strong windows detected in this {horizonYears}-year slice.
              </p>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-lg mx-auto">
                Try expanding the horizon to 5 Years, switching to All Best Dates, or opening the
                Full Event Scanner to view steady preparation windows.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {horizonYears !== 5 && (
                  <button
                    type="button"
                    onClick={() => onChangeHorizon(5)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                  >
                    Expand to 5 Years
                  </button>
                )}
                {onClearFocus && (
                  <button
                    type="button"
                    onClick={onClearFocus}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  >
                    Show Full Event Scanner
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {bestDateEntries.map(({ domainId, domainLabel, domainShortLabel, win }) => {
                const tone = verdictColorClasses(win.verdict);
                const isLogged = isWindowLogged(win, domainId);
                const firstMoonTrigger = win.moonTriggers?.[0] ?? null;

                return (
                  <article
                    key={`${domainId}-${win.id}`}
                    className={`rounded-2xl bg-[var(--bg-surface)] border ${tone.border} p-5 flex flex-col justify-between gap-4`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-faint)]">
                        <div className="space-y-1">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
                            {domainShortLabel}
                          </div>
                          <div className="text-xs sm:text-sm font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                            {formatShortDate(win.startDateIso)} → Peak{' '}
                            {formatShortDate(win.peakDateIso)} → {formatShortDate(win.endDateIso)}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                            {win.durationLabel}
                            {win.peakPrecisionLabel ? ` · ${win.peakPrecisionLabel}` : ''}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${tone.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
                            {win.verdict}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                            Index {win.convergenceScore}/100 · {win.systemsAgreeing}/4 systems
                          </div>
                        </div>
                      </div>

                      <p className="text-sm text-[var(--text-body)] leading-relaxed">
                        {win.plainEnglishTakeaway}
                      </p>

                      {firstMoonTrigger && (
                        <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3 py-2 flex items-start gap-2 text-[11px]">
                          <Moon className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">Sharpest Moon day:</strong>{' '}
                            {firstMoonTrigger.dateIso} ({firstMoonTrigger.signName},{' '}
                            {firstMoonTrigger.nakshatraName}) — {firstMoonTrigger.reason}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadIcsEvent({
                            title: `${domainLabel}: ${win.verdict}`,
                            description: `${win.plainEnglishTakeaway}\n\nWindow: ${win.startDateIso} to ${win.endDateIso} (Peak ${win.peakDateIso})\nSignal Index: ${win.convergenceScore}/100 (${win.systemsAgreeing}/4 systems)`,
                            startDate: win.peakDateIso,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                      >
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        Calendar
                      </button>

                      {onLogWindow && (
                        <button
                          type="button"
                          onClick={() => void onLogWindow(win, { domainId, label: domainLabel })}
                          disabled={isLogged}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                            isLogged
                              ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {isLogged ? (
                            <>
                              <BookmarkCheck className="w-3 h-3" aria-hidden="true" /> Logged
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="w-3 h-3" aria-hidden="true" /> Log
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onInspectPeakDate(win.peakDateIso)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors"
                      >
                        Inspect {win.peakDateIso}
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
