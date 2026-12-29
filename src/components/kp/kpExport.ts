import type { KpAgeMilestone } from '../../engine/kpPredictions';
import { slugifyFilename } from '../../utils/icsExport';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const LIVE_KP_CACHE_MAX = 16;
const LIVE_KP_CACHE_TTL_MS = 10 * 60 * 1000;
const liveKpCache = new Map<string, CacheEntry<unknown>>();

export function getCachedKpLive<T>(key: string): T | undefined {
  const hit = liveKpCache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    liveKpCache.delete(key);
    return undefined;
  }
  return hit.value as T;
}

export function setCachedKpLive<T>(key: string, value: T): void {
  if (liveKpCache.size >= LIVE_KP_CACHE_MAX) {
    const oldest = liveKpCache.keys().next().value;
    if (oldest !== undefined) liveKpCache.delete(oldest);
  }
  liveKpCache.set(key, { value, expiresAt: Date.now() + LIVE_KP_CACHE_TTL_MS });
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportKpMilestonesCsv(milestones: KpAgeMilestone[], chartName: string): void {
  const headers = [
    'Stage',
    'Life Area',
    'Ages',
    'Years',
    'Peak Sub-Window',
    'Status',
    'Title',
    'Description',
    'Guidance',
    'KP Timing Basis',
  ];
  const rows = milestones.map((m) => [
    m.stageLabel,
    m.aspectLabel,
    m.ageRangeLabel,
    m.yearRangeLabel,
    m.peakSubWindowLabel ?? '',
    m.isCurrentWindow ? 'Current phase' : m.isPastWindow ? 'Past' : 'Upcoming',
    m.title,
    m.description,
    m.guidance,
    m.technicalBasis,
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(','))
    .join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(`kp-milestones-${chartName}`)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  const maxLen = 74;
  if (line.length <= maxLen) return line;
  const parts: string[] = [];
  let rem = line;
  while (rem.length > maxLen) {
    parts.push(rem.slice(0, maxLen));
    rem = ` ${rem.slice(maxLen)}`;
  }
  parts.push(rem);
  return parts.join('\r\n');
}

export function exportKpMilestonesIcs(milestones: KpAgeMilestone[], chartName: string): void {
  const now = new Date();
  const stamp = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, '0'),
    String(now.getUTCDate()).padStart(2, '0'),
    'T',
    String(now.getUTCHours()).padStart(2, '0'),
    String(now.getUTCMinutes()).padStart(2, '0'),
    String(now.getUTCSeconds()).padStart(2, '0'),
    'Z',
  ].join('');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Siddhanta//KP Milestones//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const m of milestones) {
    const startCompact = `${m.startYear}0101`;
    const endCompact = `${m.endYear + 1}0101`;
    const uid = `${m.id}-${slugifyFilename(chartName)}@siddhanta.app`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:${escapeIcsText(`${m.title} (${m.ageRangeLabel})`)}`,
      `DESCRIPTION:${escapeIcsText(`${m.aspectLabel}\n${m.description}\n\nGuidance: ${m.guidance}\n${m.technicalBasis}`)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');

  const ics = `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(`kp-milestones-${chartName}`)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
