import { useCallback, useEffect, useState } from 'react';
import {
  getBrowserTimeZone,
  localNowTimeStr,
  localTodayIso,
  msUntilNextLocalMidnight,
} from '../utils/dateTime';

/**
 * Manages the global "As of" date/time and observer timezone, automatically
 * rolling over at local midnight and refreshing when the tab regains focus.
 */
export function useMidnightClock() {
  const [observerTimezone] = useState<string>(() => getBrowserTimeZone());
  const [asOfMode, setAsOfMode] = useState<'live' | 'custom'>('live');
  const [asOfDateIso, setAsOfDateIso] = useState<string>(() => localTodayIso(getBrowserTimeZone()));
  const [asOfTimeStr, setAsOfTimeStr] = useState<string>(() =>
    localNowTimeStr(getBrowserTimeZone()),
  );
  const [asOfEditorOpen, setAsOfEditorOpen] = useState(false);

  const syncLiveClock = useCallback(() => {
    setAsOfDateIso(localTodayIso(observerTimezone));
    setAsOfTimeStr(localNowTimeStr(observerTimezone));
  }, [observerTimezone]);

  useEffect(() => {
    if (asOfMode !== 'live') return;
    const ms = msUntilNextLocalMidnight(observerTimezone);
    const midnightTimer = window.setTimeout(() => {
      syncLiveClock();
    }, ms);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncLiveClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearTimeout(midnightTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [asOfMode, observerTimezone, asOfDateIso, syncLiveClock]);

  return {
    observerTimezone,
    asOfMode,
    setAsOfMode,
    asOfDateIso,
    setAsOfDateIso,
    asOfTimeStr,
    setAsOfTimeStr,
    asOfEditorOpen,
    setAsOfEditorOpen,
    syncLiveClock,
  };
}
