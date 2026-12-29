import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  ChartStyle,
  TransitOverlayResult,
} from '../shared/types';
import { TajikaPanel } from './TajikaPanel';
import { TithiPraveshaPanel } from './TithiPraveshaPanel';
import { AncillaryPanel } from './AncillaryPanel';

interface SystemsHubProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  calcResult: CalculationResult;
  chartStyle: ChartStyle;
  asOfDateIso?: string;
  asOfTimeStr?: string;
  transitOverlay?: TransitOverlayResult | null;
  focusedMode?: 'today_timing' | null;
  onClearFocus?: () => void;
  onBackToToday?: () => void;
  onUpdateConfig: (patch: Partial<CalculationConfig>) => void;
}

type SystemSubTab = 'ancillary' | 'tajika' | 'tithi_pravesh';

export const SystemsHub: React.FC<SystemsHubProps> = ({
  activeChart,
  config,
  calcResult,
  chartStyle,
  asOfDateIso,
  asOfTimeStr,
  focusedMode = null,
  onClearFocus,
  onBackToToday,
}) => {
  const [subTab, setSubTab] = useState<SystemSubTab>('ancillary');

  useEffect(() => {
    if (focusedMode === 'today_timing') {
      setSubTab((prev) =>
        prev === 'tajika' || prev === 'tithi_pravesh' || prev === 'ancillary'
          ? prev
          : 'ancillary',
      );
    } else {
      setSubTab('ancillary');
    }
  }, [focusedMode]);

  const isTodayTimingFocus = focusedMode === 'today_timing';

  return (
    <div className="space-y-6">
      {isTodayTimingFocus && (
        <section
          aria-label="Today's Timing focused view"
          className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl px-5 py-4 sm:px-6 sm:py-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                Focused View · Today’s Timing
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-tight">
                Today’s Timing · Muhurta &amp; Annual Returns
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                Showing today’s electional Muhurta quality alongside your annual Tajika Solar Return and Tithi Pravesh timing.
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
                  Show All Systems
                </button>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Today's timing sections"
            className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-faint)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'ancillary'}
              onClick={() => setSubTab('ancillary')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                subTab === 'ancillary'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Today’s Muhurta
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'tajika'}
              onClick={() => setSubTab('tajika')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                subTab === 'tajika'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tajika Varshaphala
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'tithi_pravesh'}
              onClick={() => setSubTab('tithi_pravesh')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                subTab === 'tithi_pravesh'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tithi Pravesh
            </button>
          </div>
        </section>
      )}

      {isTodayTimingFocus && subTab === 'tajika' && (
        <TajikaPanel
          activeChart={activeChart}
          config={config}
          chartStyle={chartStyle}
          asOfDateIso={asOfDateIso}
        />
      )}

      {isTodayTimingFocus && subTab === 'tithi_pravesh' && (
        <TithiPraveshaPanel
          activeChart={activeChart}
          config={config}
          chartStyle={chartStyle}
          asOfDateIso={asOfDateIso}
          natalCalcResult={calcResult}
        />
      )}

      {subTab === 'ancillary' && (
        <AncillaryPanel
          activeChart={activeChart}
          config={config}
          calcResult={calcResult}
          focusedTab={isTodayTimingFocus ? 'muhurta' : null}
          initialDate={asOfDateIso}
          initialTime={asOfTimeStr}
        />
      )}
    </div>
  );
};
