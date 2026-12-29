import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, Download, HelpCircle, History, Loader2, MapPin, Shuffle, Sparkles, Trash2 } from 'lucide-react';
import type {
  CalculationConfig,
  ChartProfilePlaintext,
} from '../shared/types';
import { CITY_PRESETS } from '../shared/cities';
import { KpHoraryChartSvg } from './KpHoraryChartSvg';
import {
  KP_HORARY_DOMAINS,
  KP_HORARY_RANGES,
  classifyKpHoraryQuestion,
  lookupKpHorarySeed,
  type KpHoraryDomainId,
  type KpHoraryRangeId,
  type KpHoraryResult,
} from '../engine/kpHorary';

interface KpHoraryPanelProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  queryDate: string;
  queryTime: string;
  onUseNow?: () => void;
}

const HORARY_HISTORY_KEY = 'siddhanta_kp_horary_history_v1';

interface HoraryHistoryEntry {
  id: string;
  askedAt: string;
  question: string;
  rangeId: KpHoraryRangeId;
  seedNumber: number | null;
  verdict: KpHoraryResult['verdict'];
  score: number;
  cityKey: string;
}

function loadHoraryHistory(): HoraryHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HORARY_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

function saveHoraryHistory(entries: HoraryHistoryEntry[]): void {
  try {
    window.localStorage.setItem(HORARY_HISTORY_KEY, JSON.stringify(entries.slice(0, 10)));
  } catch {
    // Ignore storage quota issues
  }
}

function csvCell(val: string | number): string {
  const s = String(val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportKpHoraryCsv(res: KpHoraryResult): void {
  const lines: string[] = [
    csvCell(`KP Horary Prashna Export — ${res.queryDate} ${res.queryTime}`),
    csvCell(`Question: ${res.question}`),
    csvCell(`Location: ${res.placeName} (${res.timezoneLabel}) | Range: ${res.rangeId} | Seed: ${res.seedNumber ?? 'Live'}`),
    csvCell(`Verdict: ${res.verdict} (${res.score}/100) | Radicality: ${res.radicality.verdict}`),
    csvCell(`Direct Answer: ${res.directAnswer}`),
    csvCell(`Timing Hint: ${res.timingHint}`),
    '',
    'SECTION: Candidate Fructification Windows',
    ['Maha', 'Antar', 'Pratyantar', 'Start', 'End', 'Tier', 'Fruitful Match', 'RP Match'].map(csvCell).join(','),
    ...res.timingWindows.map((w) =>
      [w.maha, w.antar, w.pratyantar, w.startDate, w.endDate, w.tier, `${w.matchedCount}/3`, `${w.rpMatchedCount}/3`]
        .map(csvCell)
        .join(','),
    ),
    '',
    'SECTION: 12 Placidus Cusps',
    ['Cusp', 'Sign', 'Degree', 'Sign Lord', 'Star Lord', 'Sub Lord', 'SSL'].map(csvCell).join(','),
    ...res.kp.cusps.map((c) =>
      [`H${c.house}`, c.signName, c.degreeFormatted, c.signLord, c.starLord, c.subLord, c.subSubLord]
        .map(csvCell)
        .join(','),
    ),
    '',
    'SECTION: 9 Planets',
    ['Planet', 'House', 'Retro', 'Sign', 'Degree', 'Star', 'Sub', 'SSL', 'Signified Houses', 'Node Agents']
      .map(csvCell)
      .join(','),
    ...res.kp.planets.map((p) =>
      [
        p.id,
        `H${p.kpHouse}`,
        p.isRetrograde ? 'R' : 'D',
        p.signName,
        p.degreeFormatted,
        p.starLord,
        p.subLord,
        p.subSubLord,
        p.signifiedHouses.join('; '),
        p.nodeAgentNote ?? '',
      ]
        .map(csvCell)
        .join(','),
    ),
    '',
    'SECTION: A-D House Significators',
    ['House', 'Level A', 'Level B', 'Level C', 'Level D', 'Combined'].map(csvCell).join(','),
    ...res.kp.houseSignificators.map((r) =>
      [`H${r.house}`, r.levelA.join('; '), r.levelB.join('; '), r.levelC.join('; '), r.levelD.join('; '), r.allSignificators.join('; ')]
        .map(csvCell)
        .join(','),
    ),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kp-horary-${res.rangeId}-${res.seedNumber ?? 'live'}-${res.queryDate}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const SAMPLE_QUESTIONS = [
  'Will I get a job promotion or new offer soon?',
  'When will I get married?',
  'Will I buy a house or property?',
  'Will my business partnership be profitable?',
  'Will I settle abroad or get permanent residency?',
  'Will I pass my upcoming exam?',
];

function verdictToneClasses(verdict: KpHoraryResult['verdict']): string {
  switch (verdict) {
    case 'Yes — Strong Promise':
      return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
    case 'Yes — With Effort / Delay':
      return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
    case 'Conditional / Mixed':
      return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
    default:
      return 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]';
  }
}

function stepStatusClasses(status: KpHoraryResult['proofSteps'][number]['status']): string {
  if (status === 'Favorable') return 'text-[var(--tone-positive)] bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)]';
  if (status === 'Mixed') return 'text-[var(--tone-warning)] bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)]';
  if (status === 'Caution') return 'text-[var(--tone-danger)] bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)]';
  return 'text-[var(--accent-primary)] bg-[var(--accent-wash)] border-[var(--accent-border)]';
}

export const KpHoraryPanel: React.FC<KpHoraryPanelProps> = ({
  activeChart,
  config,
  queryDate,
  queryTime,
  onUseNow,
}) => {
  const [question, setQuestion] = useState<string>(SAMPLE_QUESTIONS[0]);
  const [overrideDomain, setOverrideDomain] = useState<KpHoraryDomainId | 'auto'>('auto');
  const [rangeId, setRangeId] = useState<KpHoraryRangeId>('1-249');
  const [seedNumber, setSeedNumber] = useState<number>(42);
  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => {
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const match = CITY_PRESETS.find((c) => c.ianaZone === browserTz);
    return match ? `${match.name}|${match.country}` : '__birth__';
  });
  const [chartTab, setChartTab] = useState<'cusps' | 'planets' | 'sigs'>('cusps');
  const [result, setResult] = useState<KpHoraryResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [history, setHistory] = useState<HoraryHistoryEntry[]>(() => loadHoraryHistory());

  const queryLocation = useMemo(() => {
    if (selectedCityKey !== '__birth__') {
      const found = CITY_PRESETS.find((c) => `${c.name}|${c.country}` === selectedCityKey);
      if (found) {
        return {
          latitude: found.latitude,
          longitude: found.longitude,
          placeName: `${found.name}, ${found.country}`,
          manualIanaZone: found.ianaZone,
        };
      }
    }
    return {
      latitude: activeChart.latitude,
      longitude: activeChart.longitude,
      placeName: activeChart.placeName,
      manualIanaZone: activeChart.manualIanaZone,
    };
  }, [selectedCityKey, activeChart]);

  const rangeSpec = useMemo(
    () => KP_HORARY_RANGES.find((r) => r.id === rangeId) ?? KP_HORARY_RANGES[0],
    [rangeId],
  );

  // Instant client-side preview of the chosen seed number inside the selected range
  const seedPreview = useMemo(() => {
    if (rangeId === 'live') return null;
    return lookupKpHorarySeed(rangeId, seedNumber);
  }, [rangeId, seedNumber]);

  // Live preview of detected KP domain & houses as the user types their question
  const liveClass = useMemo(
    () => classifyKpHoraryQuestion(question, overrideDomain),
    [question, overrideDomain],
  );

  const handleRangeChange = (nextRange: KpHoraryRangeId) => {
    setRangeId(nextRange);
    if (nextRange !== 'live') {
      const spec = KP_HORARY_RANGES.find((r) => r.id === nextRange)!;
      setSeedNumber((prev) => Math.max(spec.min, Math.min(spec.max, prev)));
    }
  };

  const pickRandomSeed = () => {
    if (rangeId === 'live') return;
    const val = Math.floor(Math.random() * rangeSpec.max) + 1;
    setSeedNumber(val);
  };

  const handleCast = async () => {
    if (!question.trim()) {
      setError('Please enter your question before casting the KP Horary chart.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ephemeris/kp-horary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          overrideDomain,
          rangeId,
          seedNumber: rangeId === 'live' ? undefined : seedNumber,
          queryDate,
          queryTime,
          latitude: queryLocation.latitude,
          longitude: queryLocation.longitude,
          placeName: queryLocation.placeName,
          manualIanaZone: queryLocation.manualIanaZone,
          config,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'KP Horary calculation failed.');
      const typed = json as KpHoraryResult;
      setResult(typed);
      const entry: HoraryHistoryEntry = {
        id: `${Date.now()}`,
        askedAt: `${typed.queryDate} ${typed.queryTime.slice(0, 5)}`,
        question: typed.question,
        rangeId: typed.rangeId,
        seedNumber: typed.seedNumber,
        verdict: typed.verdict,
        score: typed.score,
        cityKey: selectedCityKey,
      };
      setHistory((prev) => {
        const next = [entry, ...prev.filter((h) => h.question !== entry.question || h.seedNumber !== entry.seedNumber)].slice(0, 10);
        saveHoraryHistory(next);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute KP Horary Prashna.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAnswer = async () => {
    if (!result) return;
    const text = [
      `KP Horary Prashna (${result.rangeId === 'live' ? 'Live Moment' : `#${result.seedNumber} in ${result.rangeId}`}) · ${result.queryDate} ${result.queryTime}`,
      `Location: ${result.placeName}`,
      `Question: ${result.question}`,
      `Verdict: ${result.verdict} (KP Signal: ${result.score}/100)`,
      `Radicality: ${result.radicality.verdict}`,
      '',
      result.directAnswer,
      '',
      `Timing: ${result.timingHint}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Unable to copy to clipboard in this browser.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Input & Question Console */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              KP Horary Prashna (Krishnamurti Paddhati)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Ask a specific question, choose a KP number range (1–249, 1–108, 1–2193, 1–27, 1–12, or Live Moment), and get a rule-based answer using Cusp Sub-Lords, Moon &amp; Ruling Planets.
            </p>
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            KP Reader VI · KP Ayanamsa · Placidus
          </span>
        </div>

        {/* Query Location & Live Clock Row */}
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 text-xs">
          <label className="flex-1 min-w-[220px]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1 mb-1">
              <MapPin className="w-3 h-3 text-[var(--accent-primary)]" aria-hidden="true" />
              Query Location (Querent / Astrologer City)
            </span>
            <select
              aria-label="KP Horary query city"
              value={selectedCityKey}
              onChange={(e) => setSelectedCityKey(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="__birth__">
                Chart Birth City — {activeChart.placeName}
              </option>
              {CITY_PRESETS.map((city) => (
                <option key={`${city.name}|${city.country}`} value={`${city.name}|${city.country}`}>
                  {city.name}, {city.country} ({city.ianaZone})
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {queryDate} {queryTime}
            </span>
            {onUseNow && (
              <button
                type="button"
                onClick={onUseNow}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer"
              >
                <Clock className="w-3 h-3" aria-hidden="true" />
                Use Now
              </button>
            )}
          </div>
        </div>

        {/* Question box */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="kp-horary-question"
              className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              Your Question
            </label>
            <div className="text-[11px] text-[var(--text-muted)]">
              Detected: <strong className="text-[var(--accent-primary)]">H{liveClass.effectivePrimaryCusp} · {liveClass.domain.label}</strong>
              {liveClass.invertedPolarity && (
                <span className="ml-1 text-[var(--tone-warning)]">(Inverted polarity)</span>
              )}
            </div>
          </div>

          <textarea
            id="kp-horary-question"
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleCast();
              }
            }}
            placeholder="e.g., Will I get the job offer I interviewed for this month? (Ctrl+Enter to cast)"
            className="w-full rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUESTIONS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setQuestion(sample)}
                className="rounded-lg px-2.5 py-1 text-[11px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* Number Range Selector + Seed + Domain Override */}
        <div className="space-y-3 pt-1">
          <div>
            <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
              Horary Number Range
            </span>
            <div
              role="group"
              aria-label="KP Horary number range"
              className="flex flex-wrap gap-1.5"
            >
              {KP_HORARY_RANGES.map((spec) => {
                const active = rangeId === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleRangeChange(spec.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {spec.shortLabel}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">{rangeSpec.description}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            {rangeId !== 'live' && (
              <div className="md:col-span-3">
                <label className="block">
                  <span className="text-[11px] text-[var(--text-muted)] block mb-1">
                    Seed Number ({rangeSpec.min}–{rangeSpec.max})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      aria-label={`KP Horary seed number (${rangeSpec.min} to ${rangeSpec.max})`}
                      min={rangeSpec.min}
                      max={rangeSpec.max}
                      value={seedNumber}
                      onChange={(e) => {
                        const n = Math.round(Number(e.target.value) || rangeSpec.min);
                        setSeedNumber(Math.max(rangeSpec.min, Math.min(rangeSpec.max, n)));
                      }}
                      className="w-full rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={pickRandomSeed}
                      title="Pick a random number in range"
                      aria-label="Pick random horary number"
                      className="inline-flex items-center justify-center h-[38px] w-[38px] shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </label>
              </div>
            )}

            <div className={rangeId === 'live' ? 'md:col-span-8' : 'md:col-span-5'}>
              <label className="block">
                <span className="text-[11px] text-[var(--text-muted)] block mb-1">
                  Question Category (Optional Override)
                </span>
                <select
                  aria-label="KP Horary question category"
                  value={overrideDomain}
                  onChange={(e) => setOverrideDomain(e.target.value as KpHoraryDomainId | 'auto')}
                  className="w-full rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="auto">Auto-detect from question (Recommended)</option>
                  {KP_HORARY_DOMAINS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label} (H{d.primaryCusp} · [{d.favorableHouses.join(', ')}])
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="md:col-span-4 flex justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleCast()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Casting KP Horary…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    Ask &amp; Cast KP Horary
                  </>
                )}
              </button>
            </div>
          </div>

          {seedPreview && (
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[var(--text-muted)]">
                Selected Horary Lagna Preview (<strong className="font-mono text-[var(--text-primary)]">#{seedPreview.number}</strong> of {rangeSpec.max}):{' '}
                <strong className="text-[var(--accent-primary)]">
                  {seedPreview.signName} {seedPreview.degreeFormatted}–{seedPreview.endDegreeFormatted}
                </strong>
              </span>
              <span className="font-mono text-[var(--text-primary)]">
                Star: <strong>{seedPreview.starLord}</strong> · Sub: <strong>{seedPreview.subLord}</strong> · SSL: <strong>{seedPreview.subSubLord}</strong>
              </span>
            </div>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-xl p-3 bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] text-xs text-[var(--tone-danger)]">
            {error}
          </div>
        )}

        {history.length > 0 && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider">
                <History className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                Recent Horary Questions ({history.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  saveHoraryHistory([]);
                }}
                className="inline-flex items-center gap-1 text-[10px] hover:text-[var(--tone-danger)] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {history.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    setQuestion(h.question);
                    setRangeId(h.rangeId);
                    if (h.seedNumber !== null) setSeedNumber(h.seedNumber);
                    setSelectedCityKey(h.cityKey);
                  }}
                  className="rounded-lg px-2.5 py-1 text-[11px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors cursor-pointer text-left max-w-[300px] truncate"
                  title={`${h.askedAt} · ${h.verdict} (${h.score}/100)`}
                >
                  <span className="font-mono text-[10px] text-[var(--accent-primary)] mr-1.5">
                    {h.rangeId === 'live' ? 'Live' : `#${h.seedNumber}`}
                  </span>
                  {h.question}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Result: Direct Answer, Proof Chain & Horary Chart Tables */}
      {result && (
        <div className="space-y-6">
          {/* Verdict Hero */}
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <div className="space-y-1 max-w-3xl">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  KP Horary Answer · {result.rangeId === 'live' ? 'Live Moment' : `#${result.seedNumber} (${result.rangeId})`} · {result.queryDate} {result.queryTime}
                </div>
                <h4 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  {result.verdict}
                </h4>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyAnswer()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--tone-positive)]" aria-hidden="true" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy Answer
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => exportKpHoraryCsv(result)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </button>
                <div className="text-right">
                  <span className={`inline-block rounded-lg px-3 py-1 text-xs font-semibold border ${verdictToneClasses(result.verdict)}`}>
                    KP Signal: {result.score}/100
                  </span>
                  <div className="mt-1.5 w-32 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden ml-auto">
                    <div
                      className="h-full bg-[var(--accent-primary)] transition-all"
                      style={{ width: `${result.score}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <p className="text-sm text-[var(--text-primary)] leading-relaxed bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4">
              {result.directAnswer}
            </p>

            {/* Visual North Indian Horary Chart + 3-Pillar Proof Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
                <KpHoraryChartSvg
                  kp={result.kp}
                  primaryCusp={result.classification.effectivePrimaryCusp}
                  favorableHouses={result.classification.effectiveFavorableHouses}
                  negativeHouses={result.classification.effectiveNegativeHouses}
                />
              </div>

              <div className="lg:col-span-7 space-y-3 text-xs">
                <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      1 · 4-Step Primary Cusp H{result.classification.effectivePrimaryCusp} Sub-Lord
                    </div>
                    {result.secondaryCuspSubLordEval && result.classification.secondaryCusp && (
                      <span className="rounded-md px-1.5 py-0.5 text-[10px] font-mono border border-[var(--accent-border)] bg-[var(--accent-wash)] text-[var(--accent-primary)]">
                        H{result.classification.secondaryCusp} CSL: {result.secondaryCuspSubLordEval.planet} ({result.secondaryCuspSubLordEval.verdict})
                      </span>
                    )}
                  </div>
                  <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {result.primaryCuspSubLordEval.planet}
                    {result.primaryCuspSubLordEval.isRetrograde ? ' (R)' : ''}
                    <span className="ml-2 text-xs font-sans font-semibold text-[var(--accent-primary)]">
                      {result.primaryCuspSubLordEval.verdict}
                    </span>
                    {result.primaryCuspSubLordEval.isUntenanted && (
                      <span className="ml-1.5 rounded px-1 py-0.5 text-[9px] font-mono bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                        Untenanted
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                    <div className="rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1">
                      <span className="text-[var(--text-muted)] block">1 · Planet</span>
                      <strong>{result.primaryCuspSubLordEval.planet}</strong> [{result.primaryCuspSubLordEval.signifiedHouses.join(',') || '—'}]
                    </div>
                    <div className="rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1">
                      <span className="text-[var(--text-muted)] block">2 · Star</span>
                      <strong>
                        {result.primaryCuspSubLordEval.starLord}
                        {result.primaryCuspSubLordEval.starLordIsRetrograde ? ' (R)' : ''}
                      </strong>{' '}
                      [{result.primaryCuspSubLordEval.starHouses.join(',') || '—'}]
                    </div>
                    <div className="rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1">
                      <span className="text-[var(--text-muted)] block">3 · Sub</span>
                      <strong>{result.primaryCuspSubLordEval.subLord}</strong> [{result.primaryCuspSubLordEval.subHouses.join(',') || '—'}]
                    </div>
                    <div className="rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1">
                      <span className="text-[var(--text-muted)] block">4 · Sub&apos;s Star</span>
                      <strong>{result.primaryCuspSubLordEval.subStarLord}</strong> [{result.primaryCuspSubLordEval.subStarHouses.join(',') || '—'}]
                    </div>
                  </div>
                  {result.primaryCuspSubLordEval.isNodeRetrogradeNote && (
                    <div className="text-[10px] text-[var(--text-muted)]">
                      Note: {result.primaryCuspSubLordEval.starLord} is a node (always retrograde) — does not trigger KP retrograde-delay penalty.
                    </div>
                  )}
                  {result.primaryCuspSubLordEval.nodeAgentNotes.length > 0 && (
                    <div className="text-[10px] text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-faint)] rounded-md px-2 py-1">
                      <strong>Node Agents:</strong> {result.primaryCuspSubLordEval.nodeAgentNotes.join(' · ')}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono border ${
                        result.primaryCuspSsl.verdict === 'Strong Yes' || result.primaryCuspSsl.verdict === 'Supportive'
                          ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                          : result.primaryCuspSsl.verdict === 'Mixed'
                            ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                      }`}
                    >
                      H{result.classification.effectivePrimaryCusp} SSL (Tiebreaker): {result.primaryCuspSsl.planet} [{result.primaryCuspSsl.houses.join(',') || '—'}] · {result.primaryCuspSsl.verdict}
                    </span>
                    {result.supportingCusps.map((sc) => (
                      <span
                        key={sc.house}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono border ${
                          sc.verdict === 'Strong Yes' || sc.verdict === 'Supportive'
                            ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                            : sc.verdict === 'Mixed'
                              ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                        }`}
                      >
                        H{sc.house} CSL: {sc.subLord} ({sc.verdict})
                      </span>
                    ))}
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono border ${
                        result.karakaCheck.status === 'Favorable'
                          ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                          : result.karakaCheck.status === 'Negating'
                            ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                      }`}
                      title={result.karakaCheck.note}
                    >
                      {result.karakaCheck.roleLabel}: {result.karakaCheck.planet}{result.karakaCheck.isRetrograde ? ' (R)' : ''} · H{result.karakaCheck.kpHouse} {result.karakaCheck.signName}{result.karakaCheck.conjunctWith.length > 0 ? ` w/ ${result.karakaCheck.conjunctWith.join(', ')}` : ''} ({result.karakaCheck.status})
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      2 · Horary Moon Confirmation
                    </div>
                    <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {result.moonEval.verdict}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Star: <strong>{result.moonEval.starLord}{result.moonEval.starLordIsRetrograde ? ' (R — delay)' : ''}</strong> · Sub: <strong>{result.moonEval.subLord}</strong> · Fav: [{result.moonEval.favorableHits.join(', ') || 'none'}]
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      Fortuna (Bhagya · {result.fortuna.isDayChart ? 'Day' : 'Night'})
                    </div>
                    <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      H{result.fortuna.kpHouse} · {result.fortuna.signName}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {result.fortuna.degreeFormatted} · Sub: <strong>{result.fortuna.subLord}</strong> ·{' '}
                      <span
                        className={
                          result.fortuna.statusLabel === 'Strong Support'
                            ? 'text-[var(--tone-positive)] font-semibold'
                            : result.fortuna.statusLabel === 'House Only (Sub Weak)'
                              ? 'text-[var(--tone-warning)] font-medium'
                              : result.fortuna.statusLabel === 'Sub Supports'
                                ? 'text-[var(--accent-primary)] font-semibold'
                                : ''
                        }
                      >
                        {result.fortuna.statusLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      3 · Query-Moment Ruling Planets (Live Sky · Filtered vs Raw)
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[var(--accent-primary)]">
                      {result.filteredRulingPlanets.active.length} Clean / {result.rulingPlanets.rankedRulingPlanets.length} Unique
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                    {result.filteredRulingPlanets.slots.map((s) => (
                      <span
                        key={s.slot}
                        title={s.reason ?? s.status}
                        className={`rounded-md px-1.5 py-0.5 border ${
                          s.status === 'Clean'
                            ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                            : s.status === 'Clean (R — Delay)'
                              ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] line-through'
                        }`}
                      >
                        {s.slot}: {s.planet}
                        {s.status === 'Clean (R — Delay)' ? ' (R)' : ''}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] text-[var(--text-primary)]">
                    <span className="text-[var(--tone-positive)] font-semibold">Active Clean:</span>{' '}
                    {result.filteredRulingPlanets.active.length > 0
                      ? result.filteredRulingPlanets.active
                          .map((p) =>
                            result.filteredRulingPlanets.activeRetrograde.includes(p)
                              ? `${p} (R — delay)`
                              : p,
                          )
                          .join(', ')
                      : 'None'}
                  </div>
                  {result.filteredRulingPlanets.dropped.length > 0 && (
                    <div className="text-[10px] text-[var(--text-muted)]">
                      Filtered out: {result.filteredRulingPlanets.dropped.map((d) => `${d.planet} (${d.reason})`).join('; ')}
                    </div>
                  )}
                </div>

                <div
                  className={`rounded-xl border p-3.5 space-y-1 ${
                    result.radicality.isRadical
                      ? 'bg-[var(--tone-positive-bg)]/50 border-[var(--tone-positive-border)]'
                      : 'bg-[var(--tone-warning-bg)] border-[var(--tone-warning-border)]'
                  }`}
                >
                  <div className="font-semibold text-[var(--text-primary)]">
                    Query Radicality: {result.radicality.verdict}
                  </div>
                  <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">
                    {result.radicality.note}
                  </p>
                </div>
              </div>
            </div>

            {/* Grade A / B / C / D Breakdown Explaining the Signal Score */}
            {result.significatorGrades.length > 0 && (
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Significator Strength Grades (A = Star of Occ · B = Occupant · C = Star of Lord · D = Owner)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.significatorGrades.map((row) => (
                    <div
                      key={row.planet}
                      className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] flex flex-wrap items-center gap-1.5"
                    >
                      <strong className="text-[var(--text-primary)]">{row.planet}:</strong>
                      {row.grades.length === 0 ? (
                        <span className="text-[var(--text-muted)]">No direct A–D grade</span>
                      ) : (
                        row.grades.map((g) => (
                          <span
                            key={`${row.planet}-${g.house}`}
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold border ${
                              g.grade === 'A'
                                ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                                : g.grade === 'B'
                                  ? 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                            }`}
                          >
                            H{g.house}({g.grade})
                          </span>
                        ))
                      )}
                    </div>
                  ))}
                </div>
                {result.coreHouseGrades.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-faint)]">
                    {result.coreHouseGrades.map((hg) => (
                      <div
                        key={hg.house}
                        className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2 text-[10px] font-mono space-y-0.5"
                      >
                        <div className="font-semibold text-[var(--accent-primary)]">
                          House H{hg.house}
                        </div>
                        <div className="text-[var(--text-primary)]">
                          A: {hg.levelA.join(', ') || '—'} · B: {hg.levelB.join(', ') || '—'}
                        </div>
                        <div className="text-[var(--text-muted)]">
                          C: {hg.levelC.join(', ') || '—'} · D: {hg.levelD.join(', ') || '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Timing Hint & Candidate Fructification Windows */}
            <div className="rounded-xl bg-[var(--accent-wash)] border border-[var(--accent-border)] p-4 text-xs space-y-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-semibold text-[var(--accent-primary)]">
                    Candidate Fructification Windows (Next 5 Years)
                  </div>
                  <div className="font-mono text-[10px] text-[var(--text-muted)]">
                    Moon {result.horaryMoonDashaBasis.signName} {result.horaryMoonDashaBasis.degreeFormatted} ({result.horaryMoonDashaBasis.nakshatraName}) · Opening Dasha Balance: {result.horaryMoonDashaBasis.openingBalance}
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-primary)] leading-relaxed">
                  {result.timingHint}
                </p>
              </div>
              {result.timingWindows.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {result.timingWindows.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-semibold text-[11px] text-[var(--text-primary)]">
                          {w.maha}–{w.antar}–{w.pratyantar}
                        </span>
                        {w.isCurrent && (
                          <span className="rounded px-1 py-0.5 text-[9px] font-mono font-bold bg-[var(--accent-primary)] text-[var(--accent-ink)]">
                            NOW
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">
                        {w.startDate} → {w.endDate}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span
                          className={
                            w.tier.startsWith('Prime')
                              ? 'font-semibold text-[var(--tone-positive)]'
                              : w.tier.startsWith('Strong')
                                ? 'font-medium text-[var(--accent-primary)]'
                                : 'text-[var(--text-muted)]'
                          }
                        >
                          {w.tier}
                        </span>
                        <span className="font-mono text-[var(--text-muted)]">
                          {w.matchedCount}/3 F · {w.rpMatchedCount}/3 RP
                        </span>
                      </div>
                      {(w.jupiterTrigger || w.transitTrigger || w.moonTrigger) && (
                        <div className="text-[10px] font-mono space-y-0.5 pt-1 border-t border-[var(--border-faint)]">
                          {w.jupiterTrigger && (
                            <div className="text-[var(--tone-positive)]">
                              Jup: {w.jupiterTrigger.date} ({w.jupiterTrigger.signName.slice(0, 3)} · {w.jupiterTrigger.starLord}/{w.jupiterTrigger.subLord})
                            </div>
                          )}
                          {w.transitTrigger && (
                            <div className="text-[var(--accent-primary)]">
                              Sun: {w.transitTrigger.date} ({w.transitTrigger.signName.slice(0, 3)} · {w.transitTrigger.starLord}/{w.transitTrigger.subLord})
                            </div>
                          )}
                          {w.moonTrigger && (
                            <div className="text-[var(--text-muted)]">
                              Moon: {w.moonTrigger.date} ({w.moonTrigger.signName.slice(0, 3)} · {w.moonTrigger.starLord}/{w.moonTrigger.subLord})
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Step-by-Step KP Proof Chain */}
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
            <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Step-by-Step KP Judgment Proof Chain
            </h4>
            <div className="space-y-2.5">
              {result.proofSteps.map((st) => (
                <div
                  key={st.step}
                  className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                      {st.status === 'Favorable' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tone-positive)]" aria-hidden="true" />
                      ) : st.status === 'Caution' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-[var(--tone-danger)]" aria-hidden="true" />
                      ) : null}
                      Step {st.step}: {st.title}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-medium border ${stepStatusClasses(st.status)}`}>
                      {st.status}
                    </span>
                  </div>
                  <p className="text-[var(--text-primary)] leading-relaxed">{st.detail}</p>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">{st.citation}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Horary Placidus Tables */}
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  KP Horary Chart Tables
                </h4>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Primary H{result.classification.effectivePrimaryCusp} · Favorable [{result.classification.effectiveFavorableHouses.join(', ')}] · Negative [{result.classification.effectiveNegativeHouses.join(', ')}]
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)] gap-1">
                {(
                  [
                    { id: 'cusps', label: '12 Cusps' },
                    { id: 'planets', label: '9 Planets' },
                    { id: 'sigs', label: 'A–D Significators' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setChartTab(t.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      chartTab === t.id
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden p-3 space-y-2 text-xs">
              {chartTab === 'cusps' &&
                result.kp.cusps.map((c) => {
                  const isPrimary = c.house === result.classification.effectivePrimaryCusp;
                  const isFav = result.classification.effectiveFavorableHouses.includes(c.house);
                  return (
                    <div
                      key={c.house}
                      className={`rounded-xl border p-3 space-y-1 ${
                        isPrimary
                          ? 'bg-[var(--accent-wash)] border-[var(--accent-border)]'
                          : isFav
                            ? 'bg-[var(--tone-positive-bg)]/40 border-[var(--tone-positive-border)]'
                            : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[var(--accent-primary)]">
                          H{c.house} {isPrimary ? '★' : ''}
                        </span>
                        <span className="font-mono text-[var(--text-primary)]">
                          {c.signName} {c.degreeFormatted}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Sign: {c.signLord} · Star: {c.starLord} · Sub: <strong className="text-[var(--text-primary)]">{c.subLord}</strong> · SSL: {c.subSubLord}
                      </div>
                    </div>
                  );
                })}
              {chartTab === 'planets' &&
                result.kp.planets.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {p.id} {p.isRetrograde ? <span className="text-[var(--tone-warning)] font-mono">(R)</span> : ''}
                        {result.untenantedPlanets.includes(p.id) && (
                          <span className="ml-1 rounded px-1 py-0.5 text-[9px] font-mono bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                            Unten.
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[var(--accent-primary)]">
                        H{p.kpHouse} · {p.signName} {p.degreeFormatted}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] font-mono">
                      {p.starLord} / <strong className="text-[var(--text-primary)]">{p.subLord}</strong> / {p.subSubLord}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                      Signifies: [{p.signifiedHouses.join(', ')}]
                    </div>
                    {p.nodeAgentNote && (
                      <div className="text-[10px] text-[var(--text-muted)]">{p.nodeAgentNote}</div>
                    )}
                  </div>
                ))}
              {chartTab === 'sigs' &&
                result.kp.houseSignificators.map((row) => {
                  const isPrimary = row.house === result.classification.effectivePrimaryCusp;
                  return (
                    <div
                      key={row.house}
                      className={`rounded-xl border p-3 space-y-1 ${
                        isPrimary
                          ? 'bg-[var(--accent-wash)] border-[var(--accent-border)]'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[var(--accent-primary)]">H{row.house}</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {row.allSignificators.join(', ') || '—'}
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        A: {row.levelA.join(', ') || '—'} · B: {row.levelB.join(', ') || '—'} · C: {row.levelC.join(', ') || '—'} · D: {row.levelD.join(', ') || '—'}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Desktop Tables */}
            <div className="hidden md:block overflow-x-auto">
              {chartTab === 'cusps' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 px-4">Cusp</th>
                      <th className="py-2 px-3">Sign &amp; Degree</th>
                      <th className="py-2 px-3">Sign Lord</th>
                      <th className="py-2 px-3">Star Lord</th>
                      <th className="py-2 px-3">Sub-Lord</th>
                      <th className="py-2 px-4">SSL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {result.kp.cusps.map((c) => {
                      const isPrimary = c.house === result.classification.effectivePrimaryCusp;
                      const isFav = result.classification.effectiveFavorableHouses.includes(c.house);
                      const isNeg = result.classification.effectiveNegativeHouses.includes(c.house);
                      return (
                        <tr
                          key={c.house}
                          className={
                            isPrimary
                              ? 'bg-[var(--accent-wash)] font-medium'
                              : isFav
                                ? 'bg-[var(--tone-positive-bg)]/40'
                                : isNeg
                                  ? 'bg-[var(--tone-danger-bg)]/30'
                                  : 'hover:bg-[var(--bg-elevated)]'
                          }
                        >
                          <td className="py-2 px-4 font-mono font-semibold text-[var(--accent-primary)]">
                            H{c.house} {isPrimary ? '★' : ''}
                          </td>
                          <td className="py-2 px-3 font-mono text-[var(--text-primary)]">
                            {c.signName} {c.degreeFormatted}
                          </td>
                          <td className="py-2 px-3">{c.signLord}</td>
                          <td className="py-2 px-3">{c.starLord}</td>
                          <td className="py-2 px-3 font-semibold text-[var(--text-primary)]">{c.subLord}</td>
                          <td className="py-2 px-4 text-[var(--text-muted)]">{c.subSubLord}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {chartTab === 'planets' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 px-4">Planet</th>
                      <th className="py-2 px-3">House</th>
                      <th className="py-2 px-3">Sign &amp; Degree</th>
                      <th className="py-2 px-3">Star / Sub / SSL</th>
                      <th className="py-2 px-3">Signified Houses</th>
                      <th className="py-2 px-4">Node Agents</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {result.kp.planets.map((p) => (
                      <tr key={p.id} className="hover:bg-[var(--bg-elevated)]">
                        <td className="py-2 px-4 font-semibold text-[var(--text-primary)]">
                          {p.id} {p.isRetrograde ? <span className="text-[var(--tone-warning)] font-mono">(R)</span> : ''}
                          {result.untenantedPlanets.includes(p.id) && (
                            <span className="ml-1 rounded px-1 py-0.5 text-[9px] font-mono bg-[var(--accent-wash)] text-[var(--accent-primary)] border border-[var(--accent-border)]">
                              Unten.
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono">H{p.kpHouse}</td>
                        <td className="py-2 px-3 font-mono">
                          {p.signName} {p.degreeFormatted}
                        </td>
                        <td className="py-2 px-3 font-mono text-[var(--text-muted)]">
                          {p.starLord} / <strong className="text-[var(--text-primary)]">{p.subLord}</strong> / {p.subSubLord}
                        </td>
                        <td className="py-2 px-3 font-mono text-[var(--accent-primary)]">
                          [{p.signifiedHouses.join(', ')}]
                        </td>
                        <td className="py-2 px-4 text-[11px] text-[var(--text-muted)]">
                          {p.nodeAgentNote ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {chartTab === 'sigs' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 px-4">House</th>
                      <th className="py-2 px-3">A (Star of Occ)</th>
                      <th className="py-2 px-3">B (Occupant)</th>
                      <th className="py-2 px-3">C (Star of Lord)</th>
                      <th className="py-2 px-3">D (Owner)</th>
                      <th className="py-2 px-4">Combined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {result.kp.houseSignificators.map((row) => {
                      const isPrimary = row.house === result.classification.effectivePrimaryCusp;
                      const isFav = result.classification.effectiveFavorableHouses.includes(row.house);
                      return (
                        <tr
                          key={row.house}
                          className={
                            isPrimary
                              ? 'bg-[var(--accent-wash)]'
                              : isFav
                                ? 'bg-[var(--tone-positive-bg)]/40'
                                : 'hover:bg-[var(--bg-elevated)]'
                          }
                        >
                          <td className="py-2 px-4 font-mono font-semibold text-[var(--accent-primary)]">
                            H{row.house}
                          </td>
                          <td className="py-2 px-3">{row.levelA.join(', ') || '—'}</td>
                          <td className="py-2 px-3">{row.levelB.join(', ') || '—'}</td>
                          <td className="py-2 px-3">{row.levelC.join(', ') || '—'}</td>
                          <td className="py-2 px-3">{row.levelD.join(', ') || '—'}</td>
                          <td className="py-2 px-4 font-semibold text-[var(--text-primary)]">
                            {row.allSignificators.join(', ') || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          <p className="text-[11px] text-[var(--text-muted)] text-center px-4">
            {result.ethicsDisclaimer}
          </p>
        </div>
      )}
    </div>
  );
};
