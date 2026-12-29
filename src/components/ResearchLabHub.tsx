import React, { useState } from 'react';
import type {
  BacktestCohortCase,
  BtrLifeEvent,
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  LearnedDomainWeightsRow,
} from '../shared/types';
import { BtrWorkbench } from './BtrWorkbench';
import { RuleEditorBacktestPanel } from './RuleEditorBacktestPanel';

interface ResearchLabHubProps {
  activeChart: ChartProfilePlaintext;
  allCharts: ChartProfilePlaintext[];
  config: CalculationConfig;
  calcResult: CalculationResult | null;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  savedBtrEvents: BtrLifeEvent[];
  hasSavedBtrEvents: boolean;
  onSaveBtrEventsForChart: (chartId: string, events: BtrLifeEvent[]) => Promise<void>;
  savedBacktestCohort: BacktestCohortCase[];
  savedBacktestEnabledIds: string[];
  hasSavedBacktestCohort: boolean;
  onSaveBacktestCohortForChart: (
    chartId: string,
    cases: BacktestCohortCase[],
    enabledIds: string[],
  ) => Promise<void>;
  onApplyRectifiedTime: (dateIso: string, timeStr: string) => Promise<void>;
}

type LabSubTab = 'btr' | 'rules' | 'backtest';

export const ResearchLabHub: React.FC<ResearchLabHubProps> = ({
  activeChart,
  allCharts,
  config,
  calcResult,
  learnedDomainWeights = null,
  savedBtrEvents,
  hasSavedBtrEvents,
  onSaveBtrEventsForChart,
  savedBacktestCohort,
  savedBacktestEnabledIds,
  hasSavedBacktestCohort,
  onSaveBacktestCohortForChart,
  onApplyRectifiedTime,
}) => {
  const [subTab, setSubTab] = useState<LabSubTab>('btr');

  return (
    <div className="space-y-6">
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="max-w-3xl">
          <div className="text-xs font-mono text-[var(--text-muted)]">
            Phase 7 · Coarse-to-Fine BTR · Source-Attributed Rules · Controlled Backtesting
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] mt-0.5">
            Birth Time Rectification, Rule Editor &amp; Backtesting Lab
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 leading-relaxed">
            Rectify uncertain birth times with pre-run locked weights, unseen holdout events, and
            leave-one-out checks, author source-attributed deterministic rules, and test claims
            against matched negative control cohorts.
          </p>
        </div>

        {/* Responsive Sub-Tab Switcher (0px overflow on mobile 390px) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 sm:inline-flex w-full sm:w-auto bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)] gap-1">
          <button
            type="button"
            onClick={() => setSubTab('btr')}
            className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'btr'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Birth Time Rectification
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rules')}
            className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'rules'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Rule Editor
          </button>
          <button
            type="button"
            onClick={() => setSubTab('backtest')}
            className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'backtest'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Backtesting Lab
          </button>
        </div>
      </section>

      {subTab === 'btr' ? (
        <BtrWorkbench
          activeChart={activeChart}
          config={config}
          learnedDomainWeights={learnedDomainWeights}
          savedEvents={savedBtrEvents}
          hasSavedCustomEvents={hasSavedBtrEvents}
          onSaveEventsForChart={onSaveBtrEventsForChart}
          onApplyRectifiedTime={onApplyRectifiedTime}
        />
      ) : (
        <RuleEditorBacktestPanel
          mode={subTab}
          onSwitchMode={(next) => setSubTab(next)}
          activeChart={activeChart}
          activeCalcResult={calcResult}
          allCharts={allCharts}
          config={config}
          savedCohortCases={savedBacktestCohort}
          savedEnabledCaseIds={savedBacktestEnabledIds}
          hasSavedCustomCohort={hasSavedBacktestCohort}
          onSaveCohortForChart={onSaveBacktestCohortForChart}
        />
      )}
    </div>
  );
};
