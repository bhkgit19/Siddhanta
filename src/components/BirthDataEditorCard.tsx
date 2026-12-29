import React, { useEffect, useMemo, useState } from 'react';
import { X, RotateCcw, Clock, Search, MapPin } from 'lucide-react';
import { CITY_PRESETS, getAllIanaTimeZones } from '../shared/cities';
import type {
  CalculationConfig,
  ChartProfilePlaintext,
  ResolvedTimezone,
} from '../shared/types';
import { DEFAULT_CONFIG } from '../engine/referenceCharts';

interface BirthDataEditorCardProps {
  chart: ChartProfilePlaintext;
  activeConfig: CalculationConfig;
  onSaveEdit: (updated: ChartProfilePlaintext, asNewCopy: boolean) => Promise<void>;
  onCancel: () => void;
}

function nudgeDateTime(
  dateStr: string,
  timeStr: string,
  deltaMinutes: number,
): { nextDate: string; nextTime: string } {
  const mDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const mTime = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr);
  if (!mDate || !mTime) return { nextDate: dateStr, nextTime: timeStr };

  const ms = Date.UTC(
    Number(mDate[1]),
    Number(mDate[2]) - 1,
    Number(mDate[3]),
    Number(mTime[1]),
    Number(mTime[2]),
    Number(mTime[3] ?? '0'),
  );
  const shifted = new Date(ms + deltaMinutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    nextDate: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
      shifted.getUTCDate(),
    )}`,
    nextTime: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(
      shifted.getUTCSeconds(),
    )}`,
  };
}

export const BirthDataEditorCard: React.FC<BirthDataEditorCardProps> = ({
  chart,
  activeConfig,
  onSaveEdit,
  onCancel,
}) => {
  const [displayName, setDisplayName] = useState(
    chart.isReferenceDemo ? `${chart.displayName.replace(/\s*\(Reference Chart\)/, '')} (Custom)` : chart.displayName,
  );
  const [birthDate, setBirthDate] = useState(chart.birthDate);
  const [birthTime, setBirthTime] = useState(chart.birthTime);
  const [uncertaintyMinutes, setUncertaintyMinutes] = useState(chart.uncertaintyMinutes ?? 5);
  const [placeName, setPlaceName] = useState(chart.placeName);
  const [latitude, setLatitude] = useState(String(chart.latitude));
  const [longitude, setLongitude] = useState(String(chart.longitude));
  const [manualIanaZone, setManualIanaZone] = useState(chart.manualIanaZone ?? '');
  const [notes, setNotes] = useState(chart.notes ?? '');

  const [tzPreview, setTzPreview] = useState<ResolvedTimezone | null>(null);
  const [tzError, setTzError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [cityQuery, setCityQuery] = useState('');
  const [remoteCities, setRemoteCities] = useState<
    Array<{ label: string; latitude: number; longitude: number; ianaZone?: string }>
  >([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const allIanaZones = useMemo(() => getAllIanaTimeZones(), []);

  const localCityMatches = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return [];
    return CITY_PRESETS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.ianaZone.toLowerCase().includes(q),
    )
      .slice(0, 6)
      .map((c) => ({
        label: `${c.name}, ${c.region}, ${c.country}`,
        latitude: c.latitude,
        longitude: c.longitude,
        ianaZone: c.ianaZone,
      }));
  }, [cityQuery]);

  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 3) {
      setRemoteCities([]);
      setSearchingCity(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingCity(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          results?: Array<{
            label?: string;
            placeName?: string;
            latitude: number;
            longitude: number;
            ianaZone?: string;
          }>;
        };
        setRemoteCities(
          (data.results ?? [])
            .map((r) => ({
              label: r.placeName ?? r.label ?? '',
              latitude: r.latitude,
              longitude: r.longitude,
              ianaZone: r.ianaZone,
            }))
            .filter((r) => r.label.length > 0),
        );
      } catch {
        // Silent fallback to local presets
      } finally {
        setSearchingCity(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery]);

  const combinedCityMatches = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ label: string; latitude: number; longitude: number; ianaZone?: string }> = [];
    for (const item of [...remoteCities, ...localCityMatches]) {
      const key = `${item.label.toLowerCase()}|${item.latitude.toFixed(1)}|${item.longitude.toFixed(1)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out.slice(0, 8);
  }, [remoteCities, localCityMatches]);

  // Sync if user switches charts while editor is open
  useEffect(() => {
    setDisplayName(
      chart.isReferenceDemo
        ? `${chart.displayName.replace(/\s*\(Reference Chart\)/, '')} (Custom)`
        : chart.displayName,
    );
    setBirthDate(chart.birthDate);
    setBirthTime(chart.birthTime);
    setUncertaintyMinutes(chart.uncertaintyMinutes ?? 5);
    setPlaceName(chart.placeName);
    setLatitude(String(chart.latitude));
    setLongitude(String(chart.longitude));
    setManualIanaZone(chart.manualIanaZone ?? '');
    setNotes(chart.notes ?? '');
    setFormError(null);
  }, [chart.id, chart.birthDate, chart.birthTime, chart.placeName, chart.latitude, chart.longitude, chart.displayName, chart.isReferenceDemo, chart.uncertaintyMinutes, chart.manualIanaZone, chart.notes]);

  // Live historical timezone & DST verification
  useEffect(() => {
    const latNum = Number(latitude);
    const lonNum = Number(longitude);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !/^\d{2}:\d{2}(:\d{2})?$/.test(birthTime)) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/ephemeris/timezone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            birthDate,
            birthTime,
            latitude: latNum,
            longitude: lonNum,
            placeName,
            manualIanaZone: manualIanaZone.trim() || undefined,
          }),
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          setTzError(data.error || 'Could not resolve timezone');
          setTzPreview(null);
        } else {
          setTzError(null);
          setTzPreview(data as ResolvedTimezone);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setTzError('Timezone lookup unavailable.');
        }
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [birthDate, birthTime, latitude, longitude, placeName, manualIanaZone]);

  function applyCityPreset(cityLabel: string) {
    const match = CITY_PRESETS.find((c) => `${c.name}, ${c.country}` === cityLabel);
    if (match) {
      setPlaceName(`${match.name}, ${match.country}`);
      setLatitude(String(match.latitude));
      setLongitude(String(match.longitude));
      setManualIanaZone(match.ianaZone);
    }
  }

  function handleResetFields() {
    setDisplayName(
      chart.isReferenceDemo
        ? `${chart.displayName.replace(/\s*\(Reference Chart\)/, '')} (Custom)`
        : chart.displayName,
    );
    setBirthDate(chart.birthDate);
    setBirthTime(chart.birthTime);
    setUncertaintyMinutes(chart.uncertaintyMinutes ?? 5);
    setPlaceName(chart.placeName);
    setLatitude(String(chart.latitude));
    setLongitude(String(chart.longitude));
    setManualIanaZone(chart.manualIanaZone ?? '');
    setNotes(chart.notes ?? '');
    setFormError(null);
  }

  function handleTimeNudge(deltaMinutes: number) {
    const { nextDate, nextTime } = nudgeDateTime(birthDate, birthTime, deltaMinutes);
    setBirthDate(nextDate);
    setBirthTime(nextTime);
  }

  async function submitChart(asNewCopy: boolean) {
    setFormError(null);
    if (!displayName.trim()) {
      setFormError('Chart Name / Label is required.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate.trim())) {
      setFormError('Birth Date must be formatted as YYYY-MM-DD.');
      return;
    }
    if (!/^\d{2}:\d{2}(:\d{2})?$/.test(birthTime.trim())) {
      setFormError('Birth Time must be 24-hour HH:mm or HH:mm:ss.');
      return;
    }
    const latNum = Number(latitude);
    const lonNum = Number(longitude);
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setFormError('Latitude must be a valid number between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
      setFormError('Longitude must be a valid number between -180 and 180.');
      return;
    }

    const createCopy = asNewCopy || Boolean(chart.isReferenceDemo);
    const nowIso = new Date().toISOString();
    const normalizedTime =
      birthTime.trim().length === 5 ? `${birthTime.trim()}:00` : birthTime.trim();

    const updated: ChartProfilePlaintext = {
      ...chart,
      id: createCopy
        ? `chart_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        : chart.id,
      displayName: displayName.trim().slice(0, 80),
      birthDate: birthDate.trim(),
      birthTime: normalizedTime,
      uncertaintyMinutes: Math.max(1, Math.min(60, Math.round(Number(uncertaintyMinutes) || 5))),
      placeName: placeName.trim() || `${latNum.toFixed(3)}, ${lonNum.toFixed(3)}`,
      latitude: latNum,
      longitude: lonNum,
      manualIanaZone: manualIanaZone.trim() || undefined,
      config: { ...DEFAULT_CONFIG, ...activeConfig },
      notes: notes.trim(),
      isReferenceDemo: false,
      createdAtIso: createCopy ? nowIso : chart.createdAtIso,
      updatedAtIso: nowIso,
    };

    setSaving(true);
    try {
      await onSaveEdit(updated, createCopy);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save birth data.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label="Edit birth data"
      className="bg-[var(--bg-surface)] border border-[var(--accent-primary)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-faint)] pb-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Edit Birth Data
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {chart.isReferenceDemo
              ? 'Built-in reference benchmarks stay intact—saving creates and activates an editable custom profile immediately.'
              : 'Modify birth date, exact time, or coordinates and recalculate all divisional charts immediately.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close birth data editor"
          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] px-3 py-2"
        >
          {formError}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitChart(false);
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-[var(--text-primary)]">Chart Name / Label</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">Birth Date (Local)</span>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-mono tabular-nums text-[var(--text-primary)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">Birth Time (24h)</span>
            <input
              type="text"
              value={birthTime}
              onChange={(e) => setBirthTime(e.target.value)}
              placeholder="HH:mm:ss"
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-mono tabular-nums text-[var(--text-primary)]"
            />
          </label>
        </div>

        {/* Quick Time Nudge Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Quick Time Nudge:
          </span>
          {[-15, -5, -1, 1, 5, 15].map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => handleTimeNudge(mins)}
              className="px-2 py-1 font-mono text-[11px] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {mins > 0 ? `+${mins}m` : `${mins}m`}
            </button>
          ))}
        </div>

        {/* Worldwide City Search (Nominatim + instant presets with timezone) */}
        <div className="space-y-2">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">
              Search Any City Worldwide
            </span>
            <div className="relative mt-1">
              <Search
                className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Type any city or country (e.g., Tokyo, Reykjavik, Vijayawada)..."
                className="w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] pl-8 pr-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
            </div>
          </label>
          {(searchingCity || combinedCityMatches.length > 0) && (
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] divide-y divide-[var(--border-faint)] max-h-40 overflow-y-auto">
              {searchingCity && (
                <div className="px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
                  Searching worldwide gazetteer…
                </div>
              )}
              {combinedCityMatches.map((item, idx) => (
                <button
                  key={`${item.label}-${idx}`}
                  type="button"
                  onClick={() => {
                    setPlaceName(item.label);
                    setLatitude(item.latitude.toFixed(4));
                    setLongitude(item.longitude.toFixed(4));
                    setManualIanaZone(item.ianaZone ?? '');
                    setCityQuery('');
                  }}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-1.5 text-[var(--text-primary)] truncate">
                    <MapPin
                      className="w-3.5 h-3.5 text-[var(--accent-secondary)] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] shrink-0">
                    {item.ianaZone ? `${item.ianaZone} · ` : ''}
                    {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-[var(--text-primary)]">Preset City Lookup</span>
            <select
              value={
                CITY_PRESETS.some((c) => `${c.name}, ${c.country}` === placeName)
                  ? placeName
                  : ''
              }
              onChange={(e) => applyCityPreset(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            >
              <option value="">Select preset city or search above...</option>
              {CITY_PRESETS.map((c) => (
                <option key={`${c.name}-${c.country}`} value={`${c.name}, ${c.country}`}>
                  {c.name}, {c.region}, {c.country} ({c.ianaZone})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">Place Name</span>
            <input
              type="text"
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">Uncertainty (± min)</span>
            <input
              type="number"
              min={1}
              max={60}
              value={uncertaintyMinutes}
              onChange={(e) => setUncertaintyMinutes(Number(e.target.value))}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-mono tabular-nums text-[var(--text-primary)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">Latitude (°N + / °S -)</span>
            <input
              type="text"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-mono tabular-nums text-[var(--text-primary)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">Longitude (°E + / °W -)</span>
            <input
              type="text"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-mono tabular-nums text-[var(--text-primary)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-primary)]">Time Zone (IANA)</span>
            <select
              value={manualIanaZone}
              onChange={(e) => setManualIanaZone(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)]"
            >
              <option value="">Auto from city / coordinates</option>
              {manualIanaZone && !allIanaZones.includes(manualIanaZone) && (
                <option value={manualIanaZone}>{manualIanaZone}</option>
              )}
              {allIanaZones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Live Historical Timezone & DST Verification */}
        <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-medium text-[var(--text-primary)]">Historical Timezone: </span>
            {tzError ? (
              <span className="text-[var(--tone-danger)]">{tzError}</span>
            ) : tzPreview ? (
              <span className="font-mono tabular-nums text-[var(--text-primary)]">
                {tzPreview.ianaZone} ({tzPreview.offsetLabel}) · {tzPreview.dstNote}
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">Checking coordinates...</span>
            )}
          </div>
          {tzPreview && (
            <span className="font-mono tabular-nums text-[var(--text-muted)]">UTC {tzPreview.utcIso}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-faint)]">
          <button
            type="button"
            onClick={handleResetFields}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset changes
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            {!chart.isReferenceDemo && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitChart(true)}
                className="px-3.5 py-2 text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-wash)] disabled:opacity-50"
              >
                Save as New Copy
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {saving
                ? 'Recalculating...'
                : chart.isReferenceDemo
                  ? 'Save Custom Copy & Recalculate'
                  : 'Save & Recalculate'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
