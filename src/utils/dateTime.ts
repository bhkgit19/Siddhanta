/**
 * Timezone-aware local date/time helpers so "today" and live transits never use
 * UTC midnight (which is off by a day in IST between 00:00 and 05:30 local time).
 */

export function getBrowserTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && tz.length > 0) return tz;
  } catch {
    // Fallback below
  }
  return 'UTC';
}

export function localTodayIso(timeZone?: string, now: Date = new Date()): string {
  const tz = timeZone || getBrowserTimeZone();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to local clock components
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function localNowTimeStr(timeZone?: string, now: Date = new Date()): string {
  const tz = timeZone || getBrowserTimeZone();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hRaw = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const h = hRaw === '24' ? '00' : hRaw;
    const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const s = parts.find((p) => p.type === 'second')?.value ?? '00';
    return `${h}:${m}:${s}`;
  } catch {
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }
}

export function localCurrentYear(timeZone?: string, now: Date = new Date()): number {
  return Number(localTodayIso(timeZone, now).slice(0, 4)) || now.getFullYear();
}

export function msUntilNextLocalMidnight(timeZone?: string, now: Date = new Date()): number {
  const timeStr = localNowTimeStr(timeZone, now);
  const [hh, mm, ss] = timeStr.split(':').map((v) => Number(v) || 0);
  const secondsIntoDay = hh * 3600 + mm * 60 + ss;
  const remainingSeconds = Math.max(10, 86400 - secondsIntoDay + 2);
  return remainingSeconds * 1000;
}

export function formatUtcOffsetMinutes(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(offsetMinutes));
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

export function formatAsOfSummary(
  dateIso: string,
  timeStr: string,
  timeZone: string,
  isCustom: boolean,
): string {
  const hhmm = timeStr.slice(0, 5);
  return `${isCustom ? 'As of' : 'Live'} · ${dateIso} ${hhmm} (${timeZone})`;
}
