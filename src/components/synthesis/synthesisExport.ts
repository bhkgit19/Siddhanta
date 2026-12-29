import type { SynthesisResult } from '../../shared/types';
import { slugifyFilename } from '../../utils/icsExport';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_MAX = 16;
const CACHE_TTL_MS = 10 * 60 * 1000;
const synthesisClientCache = new Map<string, CacheEntry<SynthesisResult>>();

export function getCachedSynthesis(key: string): SynthesisResult | undefined {
  const hit = synthesisClientCache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    synthesisClientCache.delete(key);
    return undefined;
  }
  return hit.value;
}

export function setCachedSynthesis(key: string, value: SynthesisResult): void {
  if (synthesisClientCache.size >= CACHE_MAX) {
    const oldest = synthesisClientCache.keys().next().value;
    if (oldest !== undefined) synthesisClientCache.delete(oldest);
  }
  synthesisClientCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportSynthesisHorizonCsv(result: SynthesisResult, chartName: string): void {
  const headers = [
    'Month',
    'Vimshottari',
    'Chara Dasha',
    'Jupiter Sign',
    'Saturn Sign',
    'Rahu Sign',
    'BAV & SAV',
    'Double Transit',
    'KP Gochara',
    'Slow-Planet Link',
    'Score',
    'Rating',
    'Summary',
  ];
  const rows = result.horizonTimeline.map((row) => [
    row.monthLabel,
    row.vimshottariLabel,
    row.charaLabel,
    row.jupiterSign,
    row.saturnSign,
    row.rahuSign,
    row.bavScoreNote,
    row.doubleTransitActive ? 'Yes' : 'No',
    row.kpTransitMatch ? 'Yes' : 'No',
    row.naadiLinkNote,
    String(row.windowScore),
    row.rating,
    row.summary ?? '',
  ]);
  const csv = [headers, ...rows]
    .map((r) => r.map((c) => escapeCsvCell(String(c))).join(','))
    .join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(`synthesis-${chartName}-${result.matchedDomainId ?? 'horizon'}`)}.csv`;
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

export function exportSynthesisHorizonIcs(result: SynthesisResult, chartName: string): void {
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
    'PRODID:-//Siddhanta//Multi-Book Synthesis//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const row of result.horizonTimeline) {
    const [yrStr, moStr] = row.monthLabel.split('-');
    const yr = Number(yrStr);
    const mo = Number(moStr);
    if (!Number.isFinite(yr) || !Number.isFinite(mo)) continue;
    const startCompact = `${yrStr}${moStr}01`;
    const nextDt = new Date(Date.UTC(yr, mo, 1));
    const endCompact = `${nextDt.getUTCFullYear()}${String(nextDt.getUTCMonth() + 1).padStart(2, '0')}01`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:synth-${row.monthLabel}-${slugifyFilename(chartName)}@siddhanta.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:${escapeIcsText(`${result.matchedDomainLabel}: ${row.rating} (${row.windowScore}/100)`)}`,
      `DESCRIPTION:${escapeIcsText(`${row.vimshottariLabel} | ${row.charaLabel}\n${row.bavScoreNote}\n${row.summary ?? ''}`)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');

  const ics = `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(`synthesis-${chartName}-${result.matchedDomainId ?? 'horizon'}`)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
