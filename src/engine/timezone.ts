import tzlookup from 'tz-lookup';
import { DateTime, FixedOffsetZone } from 'luxon';
import type { ResolvedTimezone } from '../shared/types.ts';

export function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return `UTC${sign}${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function normalizeTime(timeStr: string): string {
  const trimmed = timeStr.trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  throw new Error(`Invalid birth time format "${timeStr}". Expected HH:mm or HH:mm:ss.`);
}

function validateDate(dateStr: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    throw new Error(`Invalid birth date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
}

export function resolveHistoricalTimezone(
  latitude: number,
  longitude: number,
  birthDate: string,
  birthTime: string,
  manualIanaZone?: string,
  manualUtcOffsetMinutes?: number,
): ResolvedTimezone {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error('Latitude must be between -90 and 90 degrees.');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('Longitude must be between -180 and 180 degrees.');
  }
  validateDate(birthDate);
  const normTime = normalizeTime(birthTime);
  const isoLocalInput = `${birthDate.trim()}T${normTime}`;

  const trimmedManual = manualIanaZone?.trim();
  const hasManualOffset =
    typeof manualUtcOffsetMinutes === 'number' &&
    Number.isFinite(manualUtcOffsetMinutes) &&
    manualUtcOffsetMinutes >= -720 &&
    manualUtcOffsetMinutes <= 840;

  if (hasManualOffset && !trimmedManual) {
    const fixedMin = Math.round(manualUtcOffsetMinutes);
    const fixedZone = FixedOffsetZone.instance(fixedMin);
    const offsetLabel = formatUtcOffset(fixedMin);
    const localDt = DateTime.fromISO(isoLocalInput, { zone: fixedZone });
    if (!localDt.isValid) {
      throw new Error(
        `Unable to resolve date/time "${isoLocalInput}" with manual offset ${offsetLabel}: ${localDt.invalidReason ?? 'invalid date'}`,
      );
    }
    const utcDt = localDt.toUTC();
    const utcHourDecimal =
      utcDt.hour + utcDt.minute / 60 + utcDt.second / 3600 + utcDt.millisecond / 3_600_000;
    return {
      ianaZone: offsetLabel,
      offsetMinutes: fixedMin,
      offsetLabel,
      isDst: false,
      localIso: localDt.toISO() ?? isoLocalInput,
      utcIso: utcDt.toISO() ?? '',
      utcYear: utcDt.year,
      utcMonth: utcDt.month,
      utcDay: utcDt.day,
      utcHourDecimal,
      dstNote: `Manual fixed UTC offset (${offsetLabel}) applied — DST not inferred automatically.`,
      isAmbiguousOrGap: false,
    };
  }

  let detectedZone = '';
  if (trimmedManual && trimmedManual.length > 0) {
    detectedZone = trimmedManual;
  } else {
    try {
      detectedZone = tzlookup(latitude, longitude);
    } catch {
      detectedZone = '';
    }
  }

  let localDt = detectedZone
    ? DateTime.fromISO(isoLocalInput, { zone: detectedZone })
    : DateTime.invalid('no-iana');
  let usedOffsetFallback = false;

  if (!localDt.isValid) {
    if (hasManualOffset) {
      const fixedMin = Math.round(manualUtcOffsetMinutes);
      detectedZone = formatUtcOffset(fixedMin);
      localDt = DateTime.fromISO(isoLocalInput, { zone: FixedOffsetZone.instance(fixedMin) });
      usedOffsetFallback = true;
    } else if (!trimmedManual) {
      const approxMin = Math.round((longitude / 15) * 60);
      detectedZone = formatUtcOffset(approxMin);
      localDt = DateTime.fromISO(isoLocalInput, { zone: FixedOffsetZone.instance(approxMin) });
      usedOffsetFallback = true;
    }
  }

  if (!localDt.isValid) {
    throw new Error(
      `Unable to resolve date/time "${isoLocalInput}" in timezone "${detectedZone}": ${localDt.invalidReason ?? 'invalid date'}`,
    );
  }

  // Detect spring-forward DST gap or fall-back ambiguity
  const [hh, mm] = normTime.split(':').map(Number);
  const shiftedByGap = !usedOffsetFallback && (localDt.hour !== hh || localDt.minute !== mm);
  const oneHourLaterOffset = usedOffsetFallback ? localDt.offset : localDt.plus({ hours: 1 }).offset;
  const oneHourEarlierOffset = usedOffsetFallback ? localDt.offset : localDt.minus({ hours: 1 }).offset;
  const nearTransition =
    shiftedByGap || oneHourLaterOffset !== localDt.offset || oneHourEarlierOffset !== localDt.offset;

  const utcDt = localDt.toUTC();
  const utcHourDecimal =
    utcDt.hour + utcDt.minute / 60 + utcDt.second / 3600 + utcDt.millisecond / 3_600_000;

  const offsetLabel = formatUtcOffset(localDt.offset);
  const dstStatusText = usedOffsetFallback
    ? `Fixed UTC offset fallback (${offsetLabel})`
    : localDt.isInDST
      ? `Historical DST active (${localDt.offsetNameShort ?? offsetLabel})`
      : `Standard time (${localDt.offsetNameShort ?? offsetLabel})`;

  const dstNote = shiftedByGap
    ? `${dstStatusText}. Local clock fell inside a DST spring-forward gap and was adjusted.`
    : nearTransition
      ? `${dstStatusText}. Birth time lies within 1 hour of a DST transition—verify standard vs. daylight clock.`
      : dstStatusText;

  return {
    ianaZone: detectedZone,
    offsetMinutes: localDt.offset,
    offsetLabel,
    isDst: usedOffsetFallback ? false : localDt.isInDST,
    localIso: localDt.toISO() ?? isoLocalInput,
    utcIso: utcDt.toISO() ?? '',
    utcYear: utcDt.year,
    utcMonth: utcDt.month,
    utcDay: utcDt.day,
    utcHourDecimal,
    dstNote,
    isAmbiguousOrGap: nearTransition,
  };
}
