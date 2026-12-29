/**
 * RFC 5545 Calendar Export (.ics) helper compatible with Google Calendar,
 * Apple Calendar, and Outlook on Android, iOS, and desktop.
 */

export interface IcsEventInput {
  uid?: string;
  title: string;
  description?: string;
  location?: string;
  /** ISO date string YYYY-MM-DD (all-day event) or ISO datetime */
  startDate: string;
  /** Optional inclusive end date YYYY-MM-DD for all-day multi-day events */
  endDate?: string;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldLine(line: string): string {
  const maxLen = 74;
  if (line.length <= maxLen) return line;
  const parts: string[] = [];
  let remaining = line;
  while (remaining.length > maxLen) {
    parts.push(remaining.slice(0, maxLen));
    remaining = ' ' + remaining.slice(maxLen);
  }
  parts.push(remaining);
  return parts.join('\r\n');
}

function toCompactDate(iso: string): string | null {
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return `${match[1]}${match[2]}${match[3]}`;
}

function nextDayCompact(iso: string): string | null {
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function formatUtcTimestamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export function buildIcsContent(event: IcsEventInput): string {
  const startCompact = toCompactDate(event.startDate);
  if (!startCompact) {
    throw new Error(`Invalid ICS start date: ${event.startDate}`);
  }
  // DTEND for all-day VALUE=DATE events is exclusive per RFC 5545
  const endSource = event.endDate && toCompactDate(event.endDate) ? event.endDate : event.startDate;
  const endCompact = nextDayCompact(endSource) ?? startCompact;
  const dtStamp = formatUtcTimestamp(new Date());
  const uid =
    event.uid ??
    `siddhanta-${startCompact}-${Math.random().toString(36).slice(2, 10)}@siddhanta.app`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Siddhanta//Vedic Astrology Workbench//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${startCompact}`,
    `DTEND;VALUE=DATE:${endCompact}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
  ];

  if (event.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  }
  if (event.location) {
    lines.push(`LOCATION:${escapeIcsText(event.location)}`);
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'siddhanta-window';
}

export function downloadIcsEvent(event: IcsEventInput): void {
  const ics = buildIcsContent(event);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slugifyFilename(event.title)}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
