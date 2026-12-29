import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { CITY_PRESETS, getAllIanaTimeZones } from '../shared/cities';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  ResolvedTimezone,
} from '../shared/types';
import { DEFAULT_CONFIG } from '../engine/referenceCharts';
import { useModalA11y } from '../utils/useModalA11y';
import { formatUtcOffsetMinutes } from '../utils/dateTime';

interface NewChartModalProps {
  open: boolean;
  onClose: () => void;
  defaultConfig: CalculationConfig;
  onSaveChart: (chart: ChartProfilePlaintext) => Promise<void>;
}

interface GeocodeSuggestion {
  placeName: string;
  latitude: number;
  longitude: number;
  ianaZone?: string;
  source: 'preset' | 'nominatim';
}

const UTC_OFFSET_OPTIONS: Array<{ minutes: number; label: string }> = [
  -720, -660, -600, -570, -540, -480, -420, -360, -300, -240, -210, -180, -120, -60, 0, 60, 120,
  180, 210, 240, 270, 300, 330, 345, 360, 390, 420, 480, 525, 540, 570, 600, 630, 660, 720, 780,
  840,
].map((m) => ({ minutes: m, label: formatUtcOffsetMinutes(m) }));

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function to24hTime(
  hour12: number,
  minute: number,
  second: number,
  ampm: 'AM' | 'PM',
  use12h: boolean,
  hour24: number,
): string {
  let h = hour24;
  if (use12h) {
    const clean12 = ((hour12 - 1 + 12) % 12) + 1;
    h = ampm === 'AM' ? (clean12 === 12 ? 0 : clean12) : clean12 === 12 ? 12 : clean12 + 12;
  }
  return `${pad2(Math.min(23, Math.max(0, h)))}:${pad2(Math.min(59, Math.max(0, minute)))}:${pad2(Math.min(59, Math.max(0, second)))}`;
}

/** Simple equirectangular world map pin selector (zero external map dependency, <2 KB) */
const WorldMapPinSelector: React.FC<{
  latitude: number;
  longitude: number;
  onPick: (lat: number, lon: number) => void;
}> = ({ latitude, longitude, onPick }) => {
  const xPct = ((longitude + 180) / 360) * 100;
  const yPct = ((90 - latitude) / 180) * 100;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const nextLon = Number((rx * 360 - 180).toFixed(4));
    const nextLat = Number((90 - ry * 180).toFixed(4));
    onPick(nextLat, nextLon);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>Click anywhere on map to place pin</span>
        <span className="font-mono tabular-nums text-[var(--text-primary)]">
          {latitude.toFixed(4)}°, {longitude.toFixed(4)}°
        </span>
      </div>
      <div className="relative rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        <svg
          viewBox="0 0 360 180"
          className="w-full h-36 cursor-crosshair block select-none"
          onClick={handleClick}
          aria-label="World coordinate picker map"
        >
          {/* Graticule grid */}
          {[-60, -30, 0, 30, 60].map((lat) => (
            <line
              key={`lat-${lat}`}
              x1={0}
              x2={360}
              y1={90 - lat}
              y2={90 - lat}
              stroke="var(--border-faint)"
              strokeWidth={lat === 0 ? 0.8 : 0.4}
              strokeDasharray={lat === 0 ? '2 2' : undefined}
            />
          ))}
          {[-120, -60, 0, 60, 120].map((lon) => (
            <line
              key={`lon-${lon}`}
              x1={lon + 180}
              x2={lon + 180}
              y1={0}
              y2={180}
              stroke="var(--border-faint)"
              strokeWidth={lon === 0 ? 0.8 : 0.4}
            />
          ))}
          {/* Simplified stylized landmass silhouettes for geographic orientation */}
          <g fill="var(--bg-elevated)" stroke="var(--border-subtle)" strokeWidth="0.6">
            {/* North America */}
            <path d="M22,22 L95,18 L112,35 L100,62 L82,76 L62,72 L52,55 L30,45 Z" />
            {/* South America */}
            <path d="M98,86 L128,92 L138,118 L122,155 L110,152 L102,118 Z" />
            {/* Europe */}
            <path d="M168,24 L212,20 L218,44 L196,52 L172,48 Z" />
            {/* Africa */}
            <path d="M165,56 L212,56 L224,86 L210,128 L192,132 L176,102 L162,76 Z" />
            {/* Asia + India */}
            <path d="M214,20 L318,24 L328,54 L298,74 L274,78 L258,92 L248,76 L232,68 L216,52 Z" />
            {/* Australia */}
            <path d="M292,106 L332,108 L336,136 L300,138 Z" />
          </g>
          {/* Active coordinate crosshair & pin */}
          <line
            x1={(xPct / 100) * 360}
            x2={(xPct / 100) * 360}
            y1={0}
            y2={180}
            stroke="var(--accent-primary)"
            strokeWidth="0.5"
            strokeOpacity="0.45"
          />
          <line
            x1={0}
            x2={360}
            y1={(yPct / 100) * 180}
            y2={(yPct / 100) * 180}
            stroke="var(--accent-primary)"
            strokeWidth="0.5"
            strokeOpacity="0.45"
          />
          <circle
            cx={(xPct / 100) * 360}
            cy={(yPct / 100) * 180}
            r={5.5}
            fill="var(--accent-primary)"
            fillOpacity={0.25}
          />
          <circle
            cx={(xPct / 100) * 360}
            cy={(yPct / 100) * 180}
            r={2.5}
            fill="var(--accent-primary)"
            stroke="var(--bg-canvas)"
            strokeWidth={0.8}
          />
        </svg>
      </div>
    </div>
  );
};

export const NewChartModal: React.FC<NewChartModalProps> = ({
  open,
  onClose,
  defaultConfig,
  onSaveChart,
}) => {
  const modalRef = useModalA11y(open, onClose);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Identity, Date & Time
  const [displayName, setDisplayName] = useState('');
  const [birthDate, setBirthDate] = useState('1990-05-15');
  const [use12h, setUse12h] = useState(true);
  const [hour12, setHour12] = useState(8);
  const [hour24, setHour24] = useState(8);
  const [minute, setMinute] = useState(30);
  const [second, setSecond] = useState(0);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>('AM');
  const [isBirthTimeUnknown, setIsBirthTimeUnknown] = useState(false);
  const [unknownTimeReference, setUnknownTimeReference] = useState<'noon' | 'sunrise'>('noon');
  const [uncertaintyMinutes, setUncertaintyMinutes] = useState(5);

  // Step 2: Location & Timezone
  const [cityQuery, setCityQuery] = useState('');
  const [remoteResults, setRemoteResults] = useState<GeocodeSuggestion[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [placeName, setPlaceName] = useState('New Delhi, India');
  const [latitude, setLatitude] = useState('28.6139');
  const [longitude, setLongitude] = useState('77.2090');
  const [manualIanaZone, setManualIanaZone] = useState('');
  const [useManualOffset, setUseManualOffset] = useState(false);
  const [manualUtcOffsetMinutes, setManualUtcOffsetMinutes] = useState<number>(330);
  const [tzPreview, setTzPreview] = useState<ResolvedTimezone | null>(null);
  const [tzError, setTzError] = useState<string | null>(null);

  // Step 3: Live Lagna Preview, Privacy & Notes
  const [livePreview, setLivePreview] = useState<CalculationResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isSelf, setIsSelf] = useState(true);
  const [subjectConsentRecorded, setSubjectConsentRecorded] = useState(false);
  const [consentNote, setConsentNote] = useState('');
  const [researchConsentOptIn, setResearchConsentOptIn] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const effectiveBirthTime = useMemo(
    () =>
      isBirthTimeUnknown
        ? unknownTimeReference === 'noon'
          ? '12:00:00'
          : '06:00:00'
        : to24hTime(hour12, minute, second, ampm, use12h, hour24),
    [isBirthTimeUnknown, unknownTimeReference, hour12, minute, second, ampm, use12h, hour24],
  );

  const allIanaZones = useMemo(() => getAllIanaTimeZones(), []);

  // Local instant city suggestions + debounced /api/geocode
  const localSuggestions = useMemo<GeocodeSuggestion[]>(() => {
    const q = cityQuery.trim().toLowerCase();
    const list = q
      ? CITY_PRESETS.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.region.toLowerCase().includes(q) ||
            c.country.toLowerCase().includes(q) ||
            c.ianaZone.toLowerCase().includes(q),
        )
      : CITY_PRESETS.slice(0, 8);
    return list.slice(0, 8).map((c) => ({
      placeName: `${c.name}, ${c.region}, ${c.country}`,
      latitude: c.latitude,
      longitude: c.longitude,
      ianaZone: c.ianaZone,
      source: 'preset',
    }));
  }, [cityQuery]);

  useEffect(() => {
    if (!open || step !== 2) return;
    const q = cityQuery.trim();
    if (q.length < 3) {
      setRemoteResults([]);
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
        setRemoteResults(
          (data.results ?? [])
            .map((r) => ({
              placeName: r.placeName ?? r.label ?? '',
              latitude: r.latitude,
              longitude: r.longitude,
              ianaZone: r.ianaZone,
              source: 'nominatim' as const,
            }))
            .filter((r) => r.placeName.length > 0),
        );
      } catch {
        // Silent fallback to local presets
      } finally {
        setSearchingCity(false);
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, step, cityQuery]);

  // Live timezone preview
  useEffect(() => {
    if (!open) return;
    const latNum = Number(latitude);
    const lonNum = Number(longitude);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/ephemeris/timezone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            birthDate,
            birthTime: effectiveBirthTime,
            latitude: latNum,
            longitude: lonNum,
            placeName,
            manualIanaZone: useManualOffset ? undefined : manualIanaZone.trim() || undefined,
            manualUtcOffsetMinutes: useManualOffset ? manualUtcOffsetMinutes : undefined,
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
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    open,
    birthDate,
    effectiveBirthTime,
    latitude,
    longitude,
    placeName,
    manualIanaZone,
    useManualOffset,
    manualUtcOffsetMinutes,
  ]);

  // Step 3: Live Lagna & Planet Preview before saving
  useEffect(() => {
    if (!open || step !== 3) return;
    const latNum = Number(latitude);
    const lonNum = Number(longitude);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) return;

    const controller = new AbortController();
    setPreviewLoading(true);
    setPreviewError(null);

    fetch('/api/ephemeris/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        birth: {
          birthDate,
          birthTime: effectiveBirthTime,
          latitude: latNum,
          longitude: lonNum,
          placeName,
          uncertaintyMinutes: isBirthTimeUnknown ? 60 : uncertaintyMinutes,
          manualIanaZone: useManualOffset ? undefined : manualIanaZone.trim() || undefined,
          manualUtcOffsetMinutes: useManualOffset ? manualUtcOffsetMinutes : undefined,
          isBirthTimeUnknown,
          unknownTimeReference,
        },
        config: { ...DEFAULT_CONFIG, ...defaultConfig },
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Preview calculation failed.');
        setLivePreview(data as CalculationResult);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setPreviewError(err instanceof Error ? err.message : 'Unable to preview chart.');
          setLivePreview(null);
        }
      })
      .finally(() => setPreviewLoading(false));

    return () => controller.abort();
  }, [
    open,
    step,
    birthDate,
    effectiveBirthTime,
    latitude,
    longitude,
    placeName,
    uncertaintyMinutes,
    isBirthTimeUnknown,
    unknownTimeReference,
    manualIanaZone,
    useManualOffset,
    manualUtcOffsetMinutes,
    defaultConfig,
  ]);

  if (!open) return null;

  const latNum = Number(latitude);
  const lonNum = Number(longitude);
  const combinedSuggestions = [
    ...remoteResults,
    ...localSuggestions.filter(
      (loc) =>
        !remoteResults.some(
          (r) => Math.abs(r.latitude - loc.latitude) < 0.1 && Math.abs(r.longitude - loc.longitude) < 0.1,
        ),
    ),
  ].slice(0, 8);

  const selectSuggestion = (item: GeocodeSuggestion) => {
    setPlaceName(item.placeName);
    setLatitude(item.latitude.toFixed(4));
    setLongitude(item.longitude.toFixed(4));
    setManualIanaZone(item.ianaZone ?? '');
    setUseManualOffset(false);
    setCityQuery('');
  };

  const handleNext = () => {
    setSubmitError(null);
    if (step === 1) {
      if (!displayName.trim()) {
        setSubmitError('Enter a name or label for this birth chart.');
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
        setSubmitError('Enter a valid birth date.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
        setSubmitError('Latitude must be between -90 and 90.');
        return;
      }
      if (!Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
        setSubmitError('Longitude must be between -180 and 180.');
        return;
      }
      setStep(3);
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }
    setSubmitError(null);
    if (!isSelf && !subjectConsentRecorded) {
      setSubmitError(
        'Consent is required before storing another person’s birth data. Confirm subject consent below.',
      );
      return;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const chart: ChartProfilePlaintext = {
        id: `chart_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        displayName: displayName.trim().slice(0, 80),
        birthDate,
        birthTime: effectiveBirthTime,
        uncertaintyMinutes: isBirthTimeUnknown ? 60 : uncertaintyMinutes,
        isBirthTimeUnknown,
        unknownTimeReference: isBirthTimeUnknown ? unknownTimeReference : undefined,
        placeName: placeName.trim() || `${latNum.toFixed(3)}, ${lonNum.toFixed(3)}`,
        latitude: latNum,
        longitude: lonNum,
        manualIanaZone: useManualOffset ? undefined : manualIanaZone.trim() || undefined,
        manualUtcOffsetMinutes: useManualOffset ? manualUtcOffsetMinutes : undefined,
        config: { ...DEFAULT_CONFIG, ...defaultConfig },
        isSelf,
        subjectConsentRecorded: isSelf ? true : subjectConsentRecorded,
        consentNote: consentNote.trim(),
        researchConsentOptIn,
        notes: notes.trim(),
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      await onSaveChart(chart);
      setDisplayName('');
      setNotes('');
      setConsentNote('');
      setSubjectConsentRecorded(false);
      setStep(1);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save chart.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-chart-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div>
            <h2
              id="new-chart-title"
              className="font-display text-2xl font-semibold text-[var(--text-primary)]"
            >
              New Natal Chart
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Step {step} of 3 ·{' '}
              {step === 1
                ? 'Name, Date & Time'
                : step === 2
                  ? 'Birth Location & Timezone'
                  : 'Verify Lagna Preview & Save'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new chart dialog"
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Step Indicator Bar */}
        <div className="px-6 pt-4 flex items-center gap-2 text-xs">
          {[
            { id: 1 as const, label: '1. Date & Time' },
            { id: 2 as const, label: '2. Place & Timezone' },
            { id: 3 as const, label: '3. Lagna Preview' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step) setStep(s.id);
              }}
              disabled={s.id > step}
              className={`flex-1 py-2 px-3 rounded-lg text-center font-medium border transition-colors ${
                step === s.id
                  ? 'bg-[var(--accent-wash)] border-[var(--accent-border)] text-[var(--accent-primary)]'
                  : s.id < step
                    ? 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-faint)] text-[var(--text-muted)] opacity-60'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {submitError && (
            <div
              role="alert"
              className="text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] rounded-xl px-3.5 py-2.5"
            >
              {submitError}
            </div>
          )}

          {/* STEP 1: Identity, Date & Time */}
          {step === 1 && (
            <div className="space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  Chart Name / Label
                </span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., My Chart or Priya"
                  className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  Birth Date (Local Calendar)
                </span>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[var(--text-primary)]"
                />
              </label>

              {/* Unknown Birth Time Toggle */}
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                    <Clock className="w-4 h-4 text-[var(--accent-secondary)]" aria-hidden="true" />
                    Birth time unknown
                  </span>
                  <input
                    type="checkbox"
                    checked={isBirthTimeUnknown}
                    onChange={(e) => setIsBirthTimeUnknown(e.target.checked)}
                    className="accent-[var(--accent-primary)] w-4 h-4"
                  />
                </label>

                {isBirthTimeUnknown ? (
                  <div className="space-y-2.5 pt-1 border-t border-[var(--border-subtle)] text-xs">
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                      We will calculate a reference chart using local noon or sunrise and clearly
                      flag Lagna, house cusps, and divisional charts as unverified until you run
                      Birth Time Rectification.
                    </p>
                    <div className="flex flex-wrap gap-4">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-primary)]">
                        <input
                          type="radio"
                          name="unknownRef"
                          checked={unknownTimeReference === 'noon'}
                          onChange={() => setUnknownTimeReference('noon')}
                          className="accent-[var(--accent-primary)]"
                        />
                        Local Noon (12:00)
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-primary)]">
                        <input
                          type="radio"
                          name="unknownRef"
                          checked={unknownTimeReference === 'sunrise'}
                          onChange={() => setUnknownTimeReference('sunrise')}
                          className="accent-[var(--accent-primary)]"
                        />
                        Astronomical Sunrise (Surya Lagna)
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Birth Time (with seconds)
                      </span>
                      <div className="inline-flex rounded-lg border border-[var(--border-subtle)] overflow-hidden text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            if (!use12h) {
                              setAmpm(hour24 >= 12 ? 'PM' : 'AM');
                              setHour12(hour24 % 12 === 0 ? 12 : hour24 % 12);
                              setUse12h(true);
                            }
                          }}
                          className={`px-2.5 py-1 font-medium ${
                            use12h
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                        >
                          12h AM/PM
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (use12h) {
                              const next24 =
                                ampm === 'AM'
                                  ? hour12 === 12
                                    ? 0
                                    : hour12
                                  : hour12 === 12
                                    ? 12
                                    : hour12 + 12;
                              setHour24(next24);
                              setUse12h(false);
                            }
                          }}
                          className={`px-2.5 py-1 font-medium ${
                            !use12h
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                        >
                          24h
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <label className="block">
                        <span className="text-[11px] text-[var(--text-muted)]">Hour</span>
                        <input
                          type="number"
                          min={use12h ? 1 : 0}
                          max={use12h ? 12 : 23}
                          value={use12h ? hour12 : hour24}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (use12h) setHour12(Math.min(12, Math.max(1, v || 1)));
                            else setHour24(Math.min(23, Math.max(0, v || 0)));
                          }}
                          className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-2 text-sm font-mono tabular-nums text-[var(--text-primary)]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-[var(--text-muted)]">Min</span>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          value={minute}
                          onChange={(e) =>
                            setMinute(Math.min(59, Math.max(0, Number(e.target.value) || 0)))
                          }
                          className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-2 text-sm font-mono tabular-nums text-[var(--text-primary)]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-[var(--text-muted)]">Sec</span>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          value={second}
                          onChange={(e) =>
                            setSecond(Math.min(59, Math.max(0, Number(e.target.value) || 0)))
                          }
                          className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-2 text-sm font-mono tabular-nums text-[var(--text-primary)]"
                        />
                      </label>
                      {use12h ? (
                        <div className="block">
                          <span className="text-[11px] text-[var(--text-muted)]">Period</span>
                          <div className="mt-1 grid grid-cols-2 rounded-lg border border-[var(--border-subtle)] overflow-hidden">
                            {(['AM', 'PM'] as const).map((p) => (
                              <button
                                key={p}
                                type="button"
                                onClick={() => setAmpm(p)}
                                className={`py-2 text-xs font-semibold ${
                                  ampm === p
                                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                                }`}
                              >
                                {p}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <label className="block">
                          <span className="text-[11px] text-[var(--text-muted)]">± Min</span>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={uncertaintyMinutes}
                            onChange={(e) =>
                              setUncertaintyMinutes(
                                Math.min(60, Math.max(1, Number(e.target.value) || 5)),
                              )
                            }
                            className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-2 text-sm font-mono tabular-nums text-[var(--text-primary)]"
                          />
                        </label>
                      )}
                    </div>

                    {use12h && (
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-[var(--text-muted)] font-mono tabular-nums">
                          24-hour equivalent: <strong className="text-[var(--text-primary)]">{effectiveBirthTime}</strong>
                        </span>
                        <label className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                          <span>Time uncertainty (± min)</span>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={uncertaintyMinutes}
                            onChange={(e) =>
                              setUncertaintyMinutes(
                                Math.min(60, Math.max(1, Number(e.target.value) || 5)),
                              )
                            }
                            className="w-16 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Location Search, Map Pin & Timezone */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Search City Worldwide
                  </span>
                  <div className="relative mt-1">
                    <Search
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={cityQuery}
                      onChange={(e) => setCityQuery(e.target.value)}
                      placeholder="Type any city, town, or country (e.g., Varanasi, Austin, London)..."
                      className="w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] pl-9 pr-3 py-2.5 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                </label>

                <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] divide-y divide-[var(--border-faint)] max-h-40 overflow-y-auto">
                  {searchingCity && (
                    <div className="px-3 py-2 text-[11px] text-[var(--text-muted)]">
                      Searching worldwide gazetteer…
                    </div>
                  )}
                  {combinedSuggestions.map((item, idx) => (
                    <button
                      key={`${item.placeName}-${idx}`}
                      type="button"
                      onClick={() => selectSuggestion(item)}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="flex items-center gap-2 text-[var(--text-primary)] truncate">
                        <MapPin className="w-3.5 h-3.5 text-[var(--accent-secondary)] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.placeName}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] shrink-0">
                        {item.ianaZone ? `${item.ianaZone} · ` : ''}
                        {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <WorldMapPinSelector
                latitude={Number.isFinite(latNum) ? latNum : 28.6139}
                longitude={Number.isFinite(lonNum) ? lonNum : 77.209}
                onPick={(lat, lon) => {
                  setLatitude(String(lat));
                  setLongitude(String(lon));
                  setPlaceName(`Custom Pin (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`);
                  setManualIanaZone('');
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-primary)]">Place Label</span>
                  <input
                    type="text"
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-primary)]">Latitude</span>
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-primary)]">Longitude</span>
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                  />
                </label>
              </div>

              {/* Automatic Timezone Preview + Manual UTC Offset Fallback */}
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-4 text-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Resolved Timezone &amp; Historical DST
                  </span>
                  <label className="inline-flex items-center gap-2 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useManualOffset}
                      onChange={(e) => setUseManualOffset(e.target.checked)}
                      className="accent-[var(--accent-primary)]"
                    />
                    Manual UTC offset fallback
                  </label>
                </div>

                {tzError && <p className="text-[var(--tone-danger)]">{tzError}</p>}
                {tzPreview && (
                  <div className="font-mono tabular-nums text-[var(--text-primary)] space-y-0.5">
                    <div>
                      {tzPreview.ianaZone} · {tzPreview.offsetLabel} · {tzPreview.dstNote}
                    </div>
                    <div className="text-[var(--text-muted)]">UTC: {tzPreview.utcIso}</div>
                  </div>
                )}

                {useManualOffset ? (
                  <label className="block">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Fixed UTC Offset at Birth
                    </span>
                    <select
                      value={manualUtcOffsetMinutes}
                      onChange={(e) => setManualUtcOffsetMinutes(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-2 text-xs font-mono text-[var(--text-primary)]"
                    >
                      {UTC_OFFSET_OPTIONS.map((opt) => (
                        <option key={opt.minutes} value={opt.minutes}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="block">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Time Zone (IANA — defaults to automatic detection from city/coordinates)
                    </span>
                    <select
                      value={manualIanaZone}
                      onChange={(e) => setManualIanaZone(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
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
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Final Lagna Preview Card + Consent & Save */}
          {step === 3 && (
            <div className="space-y-4">
              {/* Live Lagna & Timezone Preview Card */}
              <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  Final Chart Preview — Verify Before Saving
                </div>
                {previewLoading ? (
                  <div className="text-xs text-[var(--text-muted)] py-2">
                    Computing Swiss Ephemeris Lagna &amp; Moon preview…
                  </div>
                ) : previewError ? (
                  <div className="text-xs text-[var(--tone-danger)]">{previewError}</div>
                ) : livePreview ? (
                  <div className="space-y-1.5">
                    <div className="text-base font-display font-semibold text-[var(--text-primary)]">
                      Lagna: {livePreview.ascendant.signName}{' '}
                      <span className="font-mono tabular-nums">
                        {livePreview.ascendant.degreeFormatted}
                      </span>{' '}
                      · {livePreview.timezone.ianaZone} {livePreview.timezone.offsetLabel}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] flex flex-wrap gap-x-2 gap-y-1">
                      <span>{displayName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {birthDate} {effectiveBirthTime}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{placeName}</span>
                      {(() => {
                        const moon = livePreview.planets.find((p) => p.id === 'Moon');
                        return moon ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              Moon: {moon.signName} ({moon.nakshatraName} P{moon.pada})
                            </span>
                          </>
                        ) : null;
                      })()}
                    </div>
                    {isBirthTimeUnknown && (
                      <div className="flex items-start gap-2 text-xs text-[var(--tone-warning)] pt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Birth time marked unknown ({unknownTimeReference} reference). Moon sign
                          and planetary longitudes are shown, while Lagna &amp; houses remain
                          provisional until rectified.
                        </span>
                      </div>
                    )}
                    {livePreview.ephemerisRangeWarning && (
                      <div className="flex items-start gap-2 text-xs text-[var(--tone-warning)] pt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{livePreview.ephemerisRangeWarning}</span>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Privacy & Consent Controls */}
              <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-3 bg-[var(--bg-surface)]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  Privacy &amp; Consent Record
                </div>

                <div className="flex flex-wrap gap-6 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="chartOwnership"
                      checked={isSelf}
                      onChange={() => setIsSelf(true)}
                      className="accent-[var(--accent-primary)]"
                    />
                    This is my own birth chart
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="chartOwnership"
                      checked={!isSelf}
                      onChange={() => setIsSelf(false)}
                      className="accent-[var(--accent-primary)]"
                    />
                    Another person’s birth chart (requires consent)
                  </label>
                </div>

                {!isSelf && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-start gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subjectConsentRecorded}
                        onChange={(e) => setSubjectConsentRecorded(e.target.checked)}
                        className="mt-0.5 accent-[var(--accent-primary)]"
                      />
                      <span>
                        I confirm this person has given informed consent for their birth data to be
                        stored and analyzed in this workspace.
                      </span>
                    </label>
                    <input
                      type="text"
                      value={consentNote}
                      onChange={(e) => setConsentNote(e.target.value)}
                      placeholder="Optional consent note (e.g., Verbal consent obtained)"
                      className="w-full rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-[var(--text-muted)] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={researchConsentOptIn}
                    onChange={(e) => setResearchConsentOptIn(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent-primary)]"
                  />
                  <span>
                    Opt-in: Allow anonymized astronomical factors from this chart to be included in
                    future multi-chart backtesting studies (optional).
                  </span>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  Chart Notes (Optional)
                </span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Birth time source (hospital record, memory), rectification notes..."
                  className="mt-1 w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>
          )}

          {/* Wizard Footer Actions */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
            <div>
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
              )}
            </div>

            {step < 3 ? (
              <button
                key="btn-continue"
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)]"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                key="btn-save"
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
              >
                {saving ? 'Saving Chart…' : 'Save Birth Chart'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
