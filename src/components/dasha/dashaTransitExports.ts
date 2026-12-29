import type { DashaTransitPlanetInfo } from '../../shared/types';
import type { MergedPeriodCrossingWindow } from '../../utils/dashaViewModel';
import { slugifyFilename } from '../../utils/icsExport';

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function triggerDownload(content: string, mime: string, filename: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportGocharaCsv(
  planets: DashaTransitPlanetInfo[],
  transitDate: string,
  ayanamsaName: string,
): void {
  const headers = [
    'Planet',
    'Retrograde',
    'Sign',
    'Degree',
    'Nakshatra',
    'Pada',
    'KP Sign Lord',
    'KP Star Lord',
    'KP Sub Lord',
    'House from Lagna',
    'House from Moon',
    'BAV',
    'SAV',
    'Verdict',
    'Vedha',
    'Sensitive Zones',
  ];
  const rows = planets.map((tp) => [
    tp.id,
    tp.isRetrograde ? 'R' : 'D',
    tp.signName,
    tp.degreeFormatted,
    tp.nakshatraName,
    String(tp.pada),
    tp.kpSignLord ?? '',
    tp.kpStarLord ?? '',
    tp.kpSubLord ?? '',
    `H${tp.houseFromLagna}`,
    `H${tp.houseFromMoon}`,
    tp.bavBindus !== null ? String(tp.bavBindus) : '',
    String(tp.savBindus),
    tp.gocharaVerdict,
    tp.vedhaNote ?? '',
    (tp.sensitiveZoneHits ?? []).join('; '),
  ]);
  const csv = [headers, ...rows]
    .map((r) => r.map((c) => escapeCsvCell(String(c))).join(','))
    .join('\r\n');
  triggerDownload(
    csv,
    'text/csv;charset=utf-8',
    `${slugifyFilename(`gochara-${transitDate}-${ayanamsaName}`)}.csv`,
  );
}

export function exportCrossingsCsv(
  windows: MergedPeriodCrossingWindow[],
  label: string,
): void {
  const headers = [
    'Roles',
    'Planet',
    'Zone',
    'Reference',
    'Band',
    'Start Date',
    'Peak Date',
    'End Date',
    'Duration Days',
    'Type',
    'Retrograde Loop',
    'Brief',
  ];
  const rows = windows.map(({ primaryWindow: w, mergedRoleLabel, statusLabel }) => [
    mergedRoleLabel,
    w.planet,
    w.zoneName,
    w.referenceBasis,
    w.bandLabel,
    w.startDateIso,
    w.peakDateIso,
    w.endDateIso,
    String(w.durationDays),
    statusLabel,
    w.isThreeActRetroLoop ? `${w.passCount ?? 3} passes` : 'Direct',
    w.bluntBrief ?? '',
  ]);
  const csv = [headers, ...rows]
    .map((r) => r.map((c) => escapeCsvCell(String(c))).join(','))
    .join('\r\n');
  triggerDownload(
    csv,
    'text/csv;charset=utf-8',
    `${slugifyFilename(`dasha-crossings-${label}`)}.csv`,
  );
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

export function exportCrossingsIcs(
  windows: MergedPeriodCrossingWindow[],
  label: string,
): void {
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
    'PRODID:-//Siddhanta//Dasha Sensitive Crossings//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const { mergeKey, primaryWindow: w, mergedRoleLabel, statusLabel } of windows) {
    const startCompact = w.startDateIso.replace(/-/g, '');
    const endDate = new Date(`${w.endDateIso}T00:00:00Z`);
    endDate.setUTCDate(endDate.getUTCDate() + 1);
    const endCompact = endDate.toISOString().slice(0, 10).replace(/-/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:cross-${slugifyFilename(mergeKey)}@siddhanta.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:${escapeIcsText(`${mergedRoleLabel} ${w.planet} · ${w.zoneName} (${statusLabel})`)}`,
      `DESCRIPTION:${escapeIcsText(`Band: ${w.bandLabel} (${w.referenceBasis})\nPeak: ${w.peakDateIso}\n${w.bluntBrief ?? ''}`)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  triggerDownload(
    `${lines.map(foldIcsLine).join('\r\n')}\r\n`,
    'text/calendar;charset=utf-8',
    `${slugifyFilename(`dasha-crossings-${label}`)}.ics`,
  );
}
