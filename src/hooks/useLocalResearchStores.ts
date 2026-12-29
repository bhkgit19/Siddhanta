import { useEffect, useMemo, useState } from 'react';
import type { BtrLifeEvent, ChartProfilePlaintext } from '../shared/types';
import {
  BTR_EVENTS_STORAGE_KEY,
  parseBtrEventsMap,
  resolveSavedBtrEvents,
} from '../engine/btrEventsStore';
import {
  BACKTEST_COHORTS_BY_CHART_STORAGE_KEY,
  parseCohortsByChartMap,
  resolveSavedCohortForChart,
  type SavedChartCohortRecord,
} from '../engine/backtestCohortStore';
import { BUILT_IN_BACKTEST_COHORT } from '../engine/researchLab';

/**
 * Manages localStorage-backed per-chart BTR life events and Backtesting Lab
 * cohorts with safe parsing and storage-quota guards.
 */
export function useLocalResearchStores(activeChart: ChartProfilePlaintext | undefined) {
  const [btrEventsByChartId, setBtrEventsByChartId] = useState<Record<string, BtrLifeEvent[]>>(
    () => {
      try {
        return parseBtrEventsMap(window.localStorage.getItem(BTR_EVENTS_STORAGE_KEY));
      } catch {
        return {};
      }
    },
  );

  const [backtestCohortsByChartId, setBacktestCohortsByChartId] = useState<
    Record<string, SavedChartCohortRecord>
  >(() => {
    try {
      return parseCohortsByChartMap(
        window.localStorage.getItem(BACKTEST_COHORTS_BY_CHART_STORAGE_KEY),
      );
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(BTR_EVENTS_STORAGE_KEY, JSON.stringify(btrEventsByChartId));
    } catch {
      // Ignore storage quota errors
    }
  }, [btrEventsByChartId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        BACKTEST_COHORTS_BY_CHART_STORAGE_KEY,
        JSON.stringify(backtestCohortsByChartId),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [backtestCohortsByChartId]);

  const activeChartBtrEvents = useMemo(
    () =>
      activeChart
        ? resolveSavedBtrEvents(activeChart, btrEventsByChartId)
        : { events: [], hasSavedCustomEvents: false },
    [activeChart, btrEventsByChartId],
  );

  const activeChartBacktestCohort = useMemo(
    () =>
      activeChart
        ? resolveSavedCohortForChart(
            activeChart,
            backtestCohortsByChartId,
            BUILT_IN_BACKTEST_COHORT,
          )
        : {
            cases: BUILT_IN_BACKTEST_COHORT,
            enabledIds: BUILT_IN_BACKTEST_COHORT.map((c) => c.id),
            hasSavedCustomCohort: false,
          },
    [activeChart, backtestCohortsByChartId],
  );

  return {
    btrEventsByChartId,
    setBtrEventsByChartId,
    activeChartBtrEvents,
    backtestCohortsByChartId,
    setBacktestCohortsByChartId,
    activeChartBacktestCohort,
  };
}
