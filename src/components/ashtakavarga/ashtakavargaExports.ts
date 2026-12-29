import type {
  AshtakavargaForwardTriggerWindow,
  AshtakavargaPredictionReport,
} from '../../shared/types';
import { SIGNS } from '../../engine/parashari';
import { SEVEN_PLANETS } from '../../engine/vargas';

function csvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportAshtakavargaGridCsv(
  report: AshtakavargaPredictionReport,
  filenameSlug = 'chart',
): void {
  const header = ['Series', ...SIGNS.map((s) => s.english), 'Total'];
  const rows: string[][] = [];

  for (const planet of SEVEN_PLANETS) {
    const matrix = report.pav.byPlanet[planet];
    rows.push([planet, ...matrix.columnTotals.map(String), String(matrix.grandTotal)]);
  }

  // SAV (337 invariant)
  const savBySign = Array.from({ length: 12 }, (_, idx) =>
    SEVEN_PLANETS.reduce((sum, p) => sum + report.pav.byPlanet[p].columnTotals[idx], 0),
  );
  const savTotal = savBySign.reduce((a, b) => a + b, 0);
  rows.push(['Sarva (SAV)', ...savBySign.map(String), String(savTotal)]);

  // Lagna BAV (49 invariant)
  const lagna = report.mahanibandhaReadings.lagnaBav;
  rows.push(['Lagna BAV', ...lagna.columnTotals.map(String), String(lagna.grandTotal)]);

  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  triggerDownload(csv, `ashtakavarga-grid-${filenameSlug}.csv`, 'text/csv;charset=utf-8');
}

export function exportAshtakavargaHousesCsv(
  report: AshtakavargaPredictionReport,
  filenameSlug = 'chart',
): void {
  const header = [
    'House',
    'Sign',
    'Topic',
    'SAV',
    'SAV Band',
    'Reduced SAV',
    'Lord',
    'Lord BAV',
    'Lord Sodhya Pinda',
    'Verdict',
    'Score (0-100)',
    'Headline',
  ];
  const rows = report.houses.map((h) => [
    `H${h.house}`,
    h.signName,
    h.topic,
    h.savBindus,
    h.savBand,
    h.reducedSavBindus ?? '',
    h.houseLord,
    h.houseLordBavInHouseSign,
    h.houseLordSodhyaPinda ?? '',
    h.verdict,
    h.verdictScore,
    h.headline,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  triggerDownload(csv, `ashtakavarga-houses-${filenameSlug}.csv`, 'text/csv;charset=utf-8');
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toCompact(iso: string): string {
  return iso.slice(0, 10).replace(/-/g, '');
}

function nextCompactDay(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, '0')}${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function exportForwardWindowsIcs(
  windows: AshtakavargaForwardTriggerWindow[],
  filenameSlug = 'triggers',
): void {
  if (windows.length === 0) return;
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}T${String(now.getUTCHours()).padStart(2, '0')}${String(now.getUTCMinutes()).padStart(2, '0')}${String(now.getUTCSeconds()).padStart(2, '0')}Z`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Siddhanta//Ashtakavarga Trigger Scanner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const win of windows) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:siddhanta-av-${win.id}@siddhanta.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${toCompact(win.startDateIso)}`,
      `DTEND;VALUE=DATE:${nextCompactDay(win.endDateIso)}`,
      `SUMMARY:${escapeIcsText(`${win.band} (${win.score}/100) · ${win.dashaLabel}`)}`,
      `DESCRIPTION:${escapeIcsText(`${win.headline}\nPeak: ${win.peakDateIso}\n\n${win.guidance}`)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  triggerDownload(
    lines.join('\r\n') + '\r\n',
    `ashtakavarga-windows-${filenameSlug}.ics`,
    'text/calendar;charset=utf-8',
  );
}
