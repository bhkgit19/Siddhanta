import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Lock,
  Unlock,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Play,
  RotateCcw,
  Pencil,
  Check,
  X,
  Save,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type {
  BtrEventCategory,
  BtrLifeEvent,
  BtrLockedWeights,
  BtrScanResult,
  CalculationConfig,
  ChartProfilePlaintext,
  KpAyanamsaVariant,
  LearnedDomainWeightsRow,
} from '../shared/types';
import {
  BTR_CATEGORY_GROUPS,
  BTR_EVENT_SPECS,
  DEFAULT_BTR_LOCKED_WEIGHTS,
  MIN_BTR_HOLDOUT_EVENTS,
  MIN_BTR_TRAINING_EVENTS,
  computeLockedWeightsHash,
  getDefaultBtrEventsForChart,
  normalizeLockedWeights,
} from '../engine/btr';
import {
  areBtrEventListsEqual,
  sortBtrEventsChronologically,
  updateBtrEventInList,
  validateBtrEventDraft,
  type BtrEventDraft,
} from '../engine/btrEventsStore';

interface BtrWorkbenchProps {
  activeChart: ChartProfilePlaintext;
  config: CalculationConfig;
  learnedDomainWeights?: LearnedDomainWeightsRow[] | null;
  savedEvents: BtrLifeEvent[];
  hasSavedCustomEvents: boolean;
  onSaveEventsForChart: (chartId: string, events: BtrLifeEvent[]) => Promise<void>;
  onApplyRectifiedTime: (dateIso: string, timeStr: string) => Promise<void>;
}

const BtrScoreCurveSvg: React.FC<{
  curve: BtrScanResult['scoreCurve'];
  topPeakOffset: number | null;
}> = ({ curve, topPeakOffset }) => {
  if (curve.length < 2) return null;
  const W = 680;
  const H = 190;
  const padL = 42;
  const padR = 18;
  const padT = 16;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const minOff = curve[0].offsetMinutes;
  const maxOff = curve[curve.length - 1].offsetMinutes;
  const spanOff = Math.max(1, maxOff - minOff);

  const xOf = (off: number) => padL + ((off - minOff) / spanOff) * innerW;
  const yOf = (score: number) => padT + innerH - (Math.max(0, Math.min(100, score)) / 100) * innerH;

  const trainPath = curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.offsetMinutes).toFixed(1)} ${yOf(pt.trainingScore).toFixed(1)}`)
    .join(' ');
  const holdoutPath = curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(pt.offsetMinutes).toFixed(1)} ${yOf(pt.holdoutScore).toFixed(1)}`)
    .join(' ');

  const zeroX = xOf(0);
  const peakX = topPeakOffset !== null ? xOf(topPeakOffset) : null;

  return (
    <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] mb-2">
        <span className="font-semibold text-[var(--text-primary)]">
          Coarse-to-Fine Score Profile (Training vs. Unseen Holdout)
        </span>
        <div className="flex items-center gap-4 font-mono">
          <span className="inline-flex items-center gap-1.5 text-[var(--accent-primary)]">
            <span className="inline-block w-4 h-0.5 bg-[var(--accent-primary)]" /> Training
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--tone-danger)]">
            <span className="inline-block w-4 h-0.5 border-t-2 border-dashed border-[var(--tone-danger)]" /> Holdout
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Coarse-to-fine birth time rectification training and holdout score curve"
        className="w-full h-auto block"
      >
        {/* Horizontal Gridlines */}
        {[20, 40, 60, 80, 100].map((v) => {
          const y = yOf(v);
          return (
            <g key={v}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--border-subtle)" strokeWidth="1" />
              <text
                x={padL - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9"
                fontFamily="monospace"
                fill="var(--text-muted)"
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Nominal 0m reference hairline */}
        {minOff <= 0 && maxOff >= 0 && (
          <g>
            <line
              x1={zeroX}
              y1={padT}
              x2={zeroX}
              y2={H - padB}
              stroke="var(--text-muted)"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <text
              x={zeroX}
              y={H - 10}
              textAnchor="middle"
              fontSize="9"
              fontFamily="monospace"
              fill="var(--text-muted)"
            >
              0m (Nominal)
            </text>
          </g>
        )}

        {/* Top Peak vertical highlight */}
        {peakX !== null && (
          <line
            x1={peakX}
            y1={padT}
            x2={peakX}
            y2={H - padB}
            stroke="var(--tone-positive)"
            strokeWidth="1.5"
            strokeOpacity="0.6"
          />
        )}

        {/* Training Solid Line */}
        <path d={trainPath} fill="none" stroke="var(--accent-primary)" strokeWidth="2" />

        {/* Holdout Dashed Line */}
        <path d={holdoutPath} fill="none" stroke="var(--tone-danger)" strokeWidth="1.8" strokeDasharray="5 3" />

        {/* X Axis Endpoints */}
        <text x={padL} y={H - 10} textAnchor="start" fontSize="9" fontFamily="monospace" fill="var(--text-muted)">
          {minOff}m
        </text>
        <text x={W - padR} y={H - 10} textAnchor="end" fontSize="9" fontFamily="monospace" fill="var(--text-muted)">
          +{maxOff}m
        </text>
      </svg>
    </div>
  );
};

export const BtrWorkbench: React.FC<BtrWorkbenchProps> = ({
  activeChart,
  config,
  learnedDomainWeights = null,
  savedEvents,
  hasSavedCustomEvents,
  onSaveEventsForChart,
  onApplyRectifiedTime,
}) => {
  const [weights, setWeights] = useState<BtrLockedWeights>({ ...DEFAULT_BTR_LOCKED_WEIGHTS });
  const [weightsLocked, setWeightsLocked] = useState<boolean>(true);
  const [radiusMinutes, setRadiusMinutes] = useState<number>(40);
  const [kpAyanamsaVariant, setKpAyanamsaVariant] = useState<KpAyanamsaVariant>(
    config.kpAyanamsaVariant ?? 'kp_old',
  );
  useEffect(() => {
    setKpAyanamsaVariant(config.kpAyanamsaVariant ?? 'kp_old');
  }, [config.kpAyanamsaVariant]);

  const [events, setEvents] = useState<BtrLifeEvent[]>(savedEvents);

  // Add event inputs
  const [newDate, setNewDate] = useState<string>('2018-06-15');
  const [newCategory, setNewCategory] = useState<BtrEventCategory>('career_promotion');
  const [newLabel, setNewLabel] = useState<string>('');
  const [newSplit, setNewSplit] = useState<'training' | 'holdout'>('training');
  const [addError, setAddError] = useState<string | null>(null);

  // Inline edit state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<BtrEventDraft | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Per-chart save state
  const [savingEvents, setSavingEvents] = useState<boolean>(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [result, setResult] = useState<BtrScanResult | null>(null);
  const [inspectedWindowRank, setInspectedWindowRank] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const prevChartIdRef = useRef<string>(activeChart.id);

  // Load saved life events when switching charts or when savedEvents update
  useEffect(() => {
    setEvents(savedEvents);
    setEditingEventId(null);
    setEditDraft(null);
    setEditError(null);
    setAddError(null);
    if (prevChartIdRef.current !== activeChart.id) {
      prevChartIdRef.current = activeChart.id;
      setResult(null);
      setInspectedWindowRank(null);
      setError(null);
      setAppliedNotice(null);
      setSaveNotice(null);
    }
  }, [activeChart.id, savedEvents]);

  const normalizedWeights = useMemo(() => normalizeLockedWeights(weights), [weights]);
  const weightHash = useMemo(() => computeLockedWeightsHash(normalizedWeights), [normalizedWeights]);

  const trainingCount = events.filter((e) => e.split === 'training').length;
  const holdoutCount = events.filter((e) => e.split === 'holdout').length;
  const hasUnsavedChanges = useMemo(
    () => !areBtrEventListsEqual(events, savedEvents),
    [events, savedEvents],
  );

  function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    setSaveNotice(null);
    const cleanLabel = newLabel.trim() || BTR_EVENT_SPECS[newCategory].label;
    const validationErr = validateBtrEventDraft({
      dateIso: newDate,
      label: cleanLabel,
      category: newCategory,
      split: newSplit,
    });
    if (validationErr) {
      setAddError(validationErr);
      return;
    }
    setEvents((prev) =>
      sortBtrEventsChronologically([
        ...prev,
        {
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          dateIso: newDate,
          category: newCategory,
          label: cleanLabel.slice(0, 60),
          split: newSplit,
        },
      ]),
    );
    setNewLabel('');
  }

  function handleStartEdit(ev: BtrLifeEvent) {
    setEditingEventId(ev.id);
    setEditDraft({
      dateIso: ev.dateIso,
      label: ev.label,
      category: ev.category,
      split: ev.split,
    });
    setEditError(null);
    setSaveNotice(null);
  }

  function handleCancelEdit() {
    setEditingEventId(null);
    setEditDraft(null);
    setEditError(null);
  }

  function handleCommitEdit(eventId: string) {
    if (!editDraft) return;
    const validationErr = validateBtrEventDraft(editDraft);
    if (validationErr) {
      setEditError(validationErr);
      return;
    }
    setEvents((prev) => updateBtrEventInList(prev, eventId, editDraft));
    setEditingEventId(null);
    setEditDraft(null);
    setEditError(null);
    setSaveNotice(null);
  }

  function handleToggleSplit(id: string) {
    setSaveNotice(null);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === id ? { ...ev, split: ev.split === 'training' ? 'holdout' : 'training' } : ev,
      ),
    );
  }

  function handleDeleteEvent(id: string) {
    setSaveNotice(null);
    if (editingEventId === id) {
      handleCancelEdit();
    }
    setEvents((prev) => prev.filter((ev) => ev.id !== id));
  }

  function handleResetDefaults() {
    handleCancelEdit();
    setSaveNotice(null);
    setEvents(getDefaultBtrEventsForChart(activeChart.birthDate, activeChart.id));
  }

  async function handleSaveEventsForChart() {
    setError(null);
    setSaveNotice(null);
    let listToSave = events;
    if (editingEventId && editDraft) {
      const validationErr = validateBtrEventDraft(editDraft);
      if (validationErr) {
        setEditError(validationErr);
        return;
      }
      listToSave = updateBtrEventInList(events, editingEventId, editDraft);
      setEvents(listToSave);
      setEditingEventId(null);
      setEditDraft(null);
      setEditError(null);
    }

    if (listToSave.length === 0) {
      setError('Add at least 1 life event before saving events for this chart.');
      return;
    }

    setSavingEvents(true);
    try {
      await onSaveEventsForChart(activeChart.id, listToSave);
      setSaveNotice(`Saved ${listToSave.length} life events for ${activeChart.displayName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save life events for this chart.');
    } finally {
      setSavingEvents(false);
    }
  }

  async function handleRunBtr() {
    setError(null);
    setAppliedNotice(null);
    if (events.length < 2) {
      setError('Add at least 2 life events before running a BTR scan.');
      return;
    }
    setWeightsLocked(true);
    setLoading(true);
    try {
      const res = await fetch('/api/ephemeris/btr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birth: {
            birthDate: activeChart.birthDate,
            birthTime: activeChart.birthTime,
            latitude: activeChart.latitude,
            longitude: activeChart.longitude,
            placeName: activeChart.placeName,
            uncertaintyMinutes: activeChart.uncertaintyMinutes ?? 5,
            manualIanaZone: activeChart.manualIanaZone,
          },
          config,
          events,
          weights: normalizedWeights,
          radiusMinutes,
          kpAyanamsaVariant,
          ...(learnedDomainWeights && learnedDomainWeights.length > 0
            ? { learnedDomainWeights }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'BTR scan failed.');
      }
      setResult(data as BtrScanResult);
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run BTR scan.');
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyWindow(dateIso: string, timeStr: string, rank: number) {
    setAppliedNotice(null);
    await onApplyRectifiedTime(dateIso, timeStr);
    setAppliedNotice(`Applied Candidate #${rank} (${dateIso} ${timeStr}) to the active chart.`);
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Pre-Run Locked Weights + Search Radius + Run Trigger */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-6 items-start">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Pre-Run Locked Weights
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Weights are frozen and hashed before scanning so candidate windows cannot be
                post-hoc tuned to fit noise.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWeightsLocked((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border shrink-0 ${
                weightsLocked
                  ? 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)] text-[var(--tone-positive)]'
                  : 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)] text-[var(--tone-danger)]'
              }`}
            >
              {weightsLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" /> Locked
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" /> Unlocked
                </>
              )}
            </button>
          </div>

          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2">
            <span>Stamp: {weightHash}</span>
            <span>Normalized Total: 100%</span>
          </div>

          <div className="space-y-2.5 text-xs">
            {(
              [
                ['dasha', 'Vimshottari Dasha (MD / AD)'],
                ['transit', 'Saturn + Jupiter Double Transit'],
                ['vargas', 'Divisional Vargas (D-3 to D-60)'],
                ['kp', 'KP 4-Step Placidus (CSL / SSL / Interlinks)'],
                ['chara', 'Jaimini Chara Dasha'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor={`btr-w-${key}`} className="text-[var(--text-primary)]">
                    {label}
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[var(--accent-primary)]">
                    {normalizedWeights[key]}%
                  </span>
                </div>
                <input
                  id={`btr-w-${key}`}
                  type="range"
                  min={5}
                  max={50}
                  step={5}
                  disabled={weightsLocked}
                  value={weights[key]}
                  onChange={(e) =>
                    setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--accent-primary)] disabled:opacity-50"
                />
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
                <span>Search Window:</span>
                <select
                  value={radiusMinutes}
                  onChange={(e) => setRadiusMinutes(Number(e.target.value))}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono"
                >
                  <option value={5}>±5 min (1m coarse / 5s fine)</option>
                  <option value={10}>±10 min (1m coarse / 5s fine)</option>
                  <option value={20}>±20 min (1m coarse / 5s fine)</option>
                  <option value={40}>±40 min (1m coarse / 5s fine)</option>
                  <option value={60}>±60 min (1m coarse / 5s fine)</option>
                  <option value={90}>±90 min (1m coarse / 5s fine)</option>
                </select>
              </label>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[var(--text-muted)]">KP Ayanamsa:</span>
                <div
                  role="group"
                  aria-label="KP Ayanamsa Variant"
                  className="inline-flex border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                >
                  <button
                    type="button"
                    onClick={() => setKpAyanamsaVariant('kp_old')}
                    className={`px-2 py-1 text-[11px] font-medium transition-colors ${
                      kpAyanamsaVariant === 'kp_old'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    KP Old
                  </button>
                  <button
                    type="button"
                    onClick={() => setKpAyanamsaVariant('kp_new')}
                    className={`px-2 py-1 text-[11px] font-medium transition-colors border-l border-[var(--border-subtle)] ${
                      kpAyanamsaVariant === 'kp_new'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    KP New (NKPA)
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleRunBtr()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              {loading ? 'Running Swiss Ephemeris Scan...' : 'Run Coarse-to-Fine BTR Scan'}
            </button>
          </div>
        </section>

        {/* Training (5-15) & Holdout (5-10) Life Events Panel */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Training &amp; Holdout Life Events
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Protocol target: {MIN_BTR_TRAINING_EVENTS}–15 training events +{' '}
                {MIN_BTR_HOLDOUT_EVENTS}–10 unseen holdout events. Fewer events automatically
                trigger an Inconclusive threshold.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <span
                className={
                  trainingCount >= MIN_BTR_TRAINING_EVENTS
                    ? 'text-[var(--tone-positive)] font-semibold'
                    : 'text-[var(--tone-warning)] font-semibold'
                }
              >
                Train: {trainingCount}
              </span>
              <span
                className={
                  holdoutCount >= MIN_BTR_HOLDOUT_EVENTS
                    ? 'text-[var(--tone-positive)] font-semibold'
                    : 'text-[var(--tone-warning)] font-semibold'
                }
              >
                Holdout: {holdoutCount}
              </span>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] font-sans"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>

          {/* Per-Chart Save Status & Save Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-xs">
            <div className="min-w-0">
              {hasUnsavedChanges || editingEventId ? (
                <span className="font-medium text-[var(--tone-warning)]">
                  Unsaved life-event edits for {activeChart.displayName}
                </span>
              ) : hasSavedCustomEvents ? (
                <span className="font-medium text-[var(--tone-positive)]">
                  Saved for {activeChart.displayName} ({events.length} events)
                </span>
              ) : (
                <span className="text-[var(--text-muted)]">
                  Default milestone template · Edit or add events, then save for this chart
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleSaveEventsForChart()}
              disabled={savingEvents || events.length === 0}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                hasUnsavedChanges || editingEventId || !hasSavedCustomEvents
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {savingEvents ? 'Saving...' : 'Save Events for Chart'}
            </button>
          </div>

          {saveNotice && (
            <div
              role="status"
              className="bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] px-3 py-2 text-xs text-[var(--tone-positive)]"
            >
              {saveNotice}
            </div>
          )}

          {/* Add Event Form (2-row layout so every label and dropdown stays readable) */}
          <form onSubmit={handleAddEvent} className="space-y-2 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
            <div className="grid grid-cols-1 sm:grid-cols-[150px_minmax(0,1fr)] gap-2">
              <input
                type="date"
                aria-label="Event date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              />
              <select
                aria-label="Event category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as BtrEventCategory)}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                {BTR_CATEGORY_GROUPS.map(({ group, categories }) => (
                  <optgroup key={group} label={group}>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {BTR_EVENT_SPECS[cat].label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_110px_auto] gap-2">
              <input
                type="text"
                aria-label="Event description"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Milestone label (e.g., First promotion, Marriage)..."
                maxLength={60}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
              <select
                aria-label="Event split"
                value={newSplit}
                onChange={(e) => setNewSplit(e.target.value as 'training' | 'holdout')}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option value="training">Training</option>
                <option value="holdout">Holdout</option>
              </select>
              <button
                type="submit"
                aria-label="Add life event"
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add
              </button>
            </div>
            {addError && (
              <p role="alert" className="text-[11px] text-[var(--tone-danger)]">
                {addError}
              </p>
            )}
          </form>

          {/* Compact Scrollable Event Table with Inline Row Editor */}
          <div className="max-h-[300px] overflow-y-auto border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-2">Milestone</th>
                  <th className="py-2 px-2">Domain / Varga</th>
                  <th className="py-2 px-2">Split</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {events.map((ev) => {
                  const spec = BTR_EVENT_SPECS[ev.category];
                  const isEditing = editingEventId === ev.id && editDraft !== null;
                  if (isEditing && editDraft) {
                    return (
                      <tr key={ev.id} className="bg-[var(--bg-subtle)]">
                        <td colSpan={5} className="p-3 space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-[145px_minmax(0,1fr)] gap-2">
                            <input
                              type="date"
                              aria-label="Edit event date"
                              value={editDraft.dateIso}
                              onChange={(e) =>
                                setEditDraft((prev) =>
                                  prev ? { ...prev, dateIso: e.target.value } : prev,
                                )
                              }
                              className="bg-[var(--bg-surface)] border border-[var(--accent-primary)] px-2 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                            />
                            <select
                              aria-label="Edit event category"
                              value={editDraft.category}
                              onChange={(e) =>
                                setEditDraft((prev) =>
                                  prev
                                    ? { ...prev, category: e.target.value as BtrEventCategory }
                                    : prev,
                                )
                              }
                              className="bg-[var(--bg-surface)] border border-[var(--accent-primary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                            >
                              {BTR_CATEGORY_GROUPS.map(({ group, categories }) => (
                                <optgroup key={group} label={group}>
                                  {categories.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {BTR_EVENT_SPECS[cat].label}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_110px_auto] gap-2">
                            <input
                              type="text"
                              aria-label="Edit event label"
                              value={editDraft.label}
                              onChange={(e) =>
                                setEditDraft((prev) =>
                                  prev ? { ...prev, label: e.target.value } : prev,
                                )
                              }
                              maxLength={60}
                              placeholder="Milestone label..."
                              className="bg-[var(--bg-surface)] border border-[var(--accent-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                            />
                            <select
                              aria-label="Edit event split"
                              value={editDraft.split}
                              onChange={(e) =>
                                setEditDraft((prev) =>
                                  prev
                                    ? { ...prev, split: e.target.value as 'training' | 'holdout' }
                                    : prev,
                                )
                              }
                              className="bg-[var(--bg-surface)] border border-[var(--accent-primary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                            >
                              <option value="training">Training</option>
                              <option value="holdout">Holdout</option>
                            </select>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCommitEdit(ev.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[var(--tone-positive)] text-[var(--accent-ink)] hover:bg-[var(--tone-positive)] whitespace-nowrap"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Update
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                Cancel
                              </button>
                            </div>
                          </div>
                          {editError && (
                            <p role="alert" className="text-[11px] text-[var(--tone-danger)]">
                              {editError}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={ev.id} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-1.5 px-3 font-mono tabular-nums whitespace-nowrap text-[var(--text-primary)]">
                        {ev.dateIso}
                      </td>
                      <td className="py-1.5 px-2 text-[var(--text-primary)]">{ev.label}</td>
                      <td className="py-1.5 px-2 text-[var(--text-muted)] whitespace-nowrap">
                        {spec.vargaId} · H{spec.kpCuspHouse}
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleSplit(ev.id)}
                          className={`text-[11px] font-mono underline underline-offset-2 ${
                            ev.split === 'training' ? 'text-[var(--accent-primary)]' : 'text-[var(--tone-danger)]'
                          }`}
                        >
                          {ev.split === 'training' ? 'Training' : 'Holdout'}
                        </button>
                      </td>
                      <td className="py-1.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Edit ${ev.label}`}
                            onClick={() => handleStartEdit(ev)}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
                          >
                            <Pencil className="w-3.5 h-3.5 inline" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${ev.label}`}
                            onClick={() => handleDeleteEvent(ev.id)}
                            className="text-[var(--text-muted)] hover:text-[var(--tone-danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {error && (
        <div role="alert" className="bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] p-4 text-xs text-[var(--tone-danger)]">
          {error}
        </div>
      )}

      {appliedNotice && (
        <div role="status" className="bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] p-3.5 text-xs text-[var(--tone-positive)]">
          {appliedNotice}
        </div>
      )}

      {/* Results Stage */}
      {result && (
        <div ref={resultsRef} className="space-y-6 scroll-mt-20">
          {/* Honest Verdict & Inconclusive Guardrail Banner */}
          <section
            className={`border p-5 space-y-3 ${
              result.status === 'Inconclusive'
                ? 'bg-[var(--tone-danger-bg)] border-[var(--tone-danger-border)]'
                : 'bg-[var(--tone-positive-bg)] border-[var(--tone-positive-border)]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {result.status === 'Inconclusive' ? (
                  <AlertTriangle className="w-5 h-5 text-[var(--tone-danger)] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-[var(--tone-positive)] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    {result.lockStamp.weightHash}
                    {result.kpAyanamsaLabel ? ` · ${result.kpAyanamsaLabel}` : ''}
                    {result.learnedWeightsApplied ? ' · Learned weights active' : ''} ·{' '}
                    {result.searchWindow.totalCandidatesEvaluated}{' '}
                    Swiss Ephemeris time points evaluated (±{result.searchWindow.radiusMinutes}m)
                  </div>
                  <h3
                    className={`font-display text-2xl font-semibold ${
                      result.status === 'Inconclusive' ? 'text-[var(--tone-danger)]' : 'text-[var(--tone-positive)]'
                    }`}
                  >
                    Verdict: {result.status}
                  </h3>
                </div>
              </div>
              <div className="text-left sm:text-right font-mono tabular-nums text-xs text-[var(--text-primary)]">
                <div>Top-1 vs Top-2 Margin: {result.separationMarginPct}%</div>
                <div className="text-[var(--text-muted)]">
                  Train {result.eventCounts.training} · Holdout {result.eventCounts.holdout}
                </div>
              </div>
            </div>

            {result.inconclusiveReasons.length > 0 && (
              <ul className="list-disc list-inside text-xs text-[var(--tone-danger)] space-y-1">
                {result.inconclusiveReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}

            <p className="text-xs text-[var(--text-muted)]">{result.methodologyNote}</p>
            {result.kpFeatureSummary && (
              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                KP Engine: {result.kpFeatureSummary}
              </p>
            )}
          </section>

          {/* Dual-Series Score Profile SVG */}
          <BtrScoreCurveSvg
            curve={result.scoreCurve}
            topPeakOffset={result.topWindows[0]?.peakOffsetMinutes ?? null}
          />

          {/* Top-3 Candidate Windows */}
          <section className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Top-3 Candidate Birth-Time Windows
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {result.topWindows.map((win) => (
                <article
                  key={win.rank}
                  className={`bg-[var(--bg-surface)] border p-4 space-y-3 ${
                    win.rank === 1 ? 'border-[var(--accent-primary)]' : 'border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                      Candidate #{win.rank}
                      {win.rankLabel ? (
                        <span className="ml-1.5 text-[10px] font-normal text-[var(--text-muted)]">
                          · {win.rankLabel}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                      {(() => {
                        const totalSec = Math.round(win.peakOffsetMinutes * 60);
                        const sign = totalSec >= 0 ? '+' : '-';
                        const absSec = Math.abs(totalSec);
                        const mins = Math.floor(absSec / 60);
                        const secs = absSec % 60;
                        if (mins === 0) return `${sign}${secs}s`;
                        return secs === 0 ? `${sign}${mins}m` : `${sign}${mins}m ${secs}s`;
                      })()}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)]">
                      {win.windowStartTime} – {win.windowEndTime}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                      Peak: {win.peakTime} · {win.lagnaSign} {win.lagnaDegreeFormatted}
                    </div>
                    {win.lagnaSubLord && (
                      <div className="text-[11px] font-mono tabular-nums text-[var(--accent-primary)]">
                        Lagna KP: {win.lagnaStarLord}★ / {win.lagnaSubLord} /{' '}
                        {win.lagnaSubSubLord ?? win.lagnaSubLord}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-faint)] text-xs font-mono tabular-nums">
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">TRAINING</div>
                      <div className="font-semibold text-[var(--accent-primary)]">{win.trainingScore}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">HOLDOUT</div>
                      <div className="font-semibold text-[var(--tone-danger)]">{win.holdoutScore}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)]">COMBINED</div>
                      <div className="font-semibold text-[var(--text-primary)]">{win.combinedScore}</div>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-[var(--text-muted)] space-y-1 pt-2 border-t border-[var(--border-faint)]">
                    <div>
                      D-9 {win.d9Sign} · D-10 {win.d10Sign} · D-7 {win.d7Sign} · D-12 {win.d12Sign}
                    </div>
                    <div>
                      Dasha {win.componentAverages.dasha} · Transit {win.componentAverages.transit} ·
                      Varga {win.componentAverages.vargas} · KP {win.componentAverages.kp} · Chara{' '}
                      {win.componentAverages.chara}
                    </div>
                    {win.kpAuditSummary && (
                      <div className="text-[10px] text-[var(--text-body)] pt-0.5">
                        {win.kpAuditSummary.replace(/^Lagna [^·]+ · /, '')}
                      </div>
                    )}
                    {win.featureAuditSummary && (
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {win.featureAuditSummary}
                      </div>
                    )}
                    {win.classicalDiagnostics && (
                      <div className="mt-1 pt-1 border-t border-[var(--border-faint)] text-[10px] text-[var(--text-secondary)] leading-snug">
                        <span className="font-semibold text-[var(--accent-secondary)]">
                          Post-holdout diagnostics (unweighted):
                        </span>{' '}
                        {win.classicalDiagnostics.summary}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void handleApplyWindow(win.peakDateIso, win.peakTime, win.rank)
                      }
                      className="w-full py-1.5 px-3 text-xs font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors"
                    >
                      Apply {win.peakTime.slice(0, 5)} to Active Chart
                    </button>

                    <button
                      type="button"
                      aria-expanded={inspectedWindowRank === win.rank}
                      onClick={() =>
                        setInspectedWindowRank((prev) => (prev === win.rank ? null : win.rank))
                      }
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {inspectedWindowRank === win.rank ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {inspectedWindowRank === win.rank
                          ? 'Hide KP & Event Proof'
                          : `Inspect KP & Event Proof (${win.eventMatches.length})`}
                      </span>
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Collapsible Per-Event KP & Multi-Channel Proof Table for Selected Candidate */}
            {inspectedWindowRank !== null &&
              (() => {
                const inspectedWin = result.topWindows.find(
                  (w) => w.rank === inspectedWindowRank,
                );
                if (!inspectedWin) return null;
                return (
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                          Candidate #{inspectedWin.rank} ({inspectedWin.peakTime}) — Per-Event KP &amp; Multi-Channel Proof
                        </h4>
                        <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                          {inspectedWin.kpAuditSummary ??
                            `Lagna ${inspectedWin.lagnaSign} ${inspectedWin.lagnaDegreeFormatted}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectedWindowRank(null)}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Close
                      </button>
                    </div>

                    <div className="overflow-x-auto border border-[var(--border-subtle)]/75">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                            <th className="py-2 px-3">Date &amp; Event</th>
                            <th className="py-2 px-3">Cusp CSL / SSL</th>
                            <th className="py-2 px-3">4-Step Wt &amp; Occupancy</th>
                            <th className="py-2 px-3">Interlinks &amp; Gochara</th>
                            <th className="py-2 px-3 text-right">KP / Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-faint)]">
                          {inspectedWin.eventMatches.map((m) => {
                            const kp = m.kpBreakdown;
                            return (
                              <tr key={m.eventId} className="align-top hover:bg-[var(--bg-elevated)]/70">
                                <td className="py-2 px-3">
                                  <div className="font-medium text-[var(--text-primary)]">
                                    {m.label}
                                  </div>
                                  <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                    {m.dateIso} ·{' '}
                                    <span
                                      className={
                                        m.split === 'holdout'
                                          ? 'text-[var(--tone-danger)]'
                                          : 'text-[var(--accent-primary)]'
                                      }
                                    >
                                      {m.split === 'holdout' ? 'Holdout' : 'Training'}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-2 px-3 font-mono tabular-nums">
                                  {kp ? (
                                    <>
                                      <div className="text-[var(--text-primary)]">
                                        H{kp.cuspHouse} · {kp.csl} / {kp.ssl}
                                      </div>
                                      <div
                                        className={`text-[10px] ${
                                          kp.sslVerdict === 'Confirming'
                                            ? 'text-[#4ADE80]'
                                            : kp.sslVerdict === 'Negating'
                                              ? 'text-[#E07A5F]'
                                              : 'text-[var(--text-muted)]'
                                        }`}
                                      >
                                        SSL {kp.sslVerdict} · {kp.signFertility}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">—</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 font-mono tabular-nums">
                                  {kp ? (
                                    <>
                                      <div className="text-[var(--text-primary)]">
                                        +{kp.cslPositiveWeight.toFixed(1)} / −
                                        {kp.cslNegationWeight.toFixed(1)}
                                      </div>
                                      <div className="text-[10px] font-sans text-[var(--text-muted)]">
                                        {kp.tenantLandlordStatus}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">—</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-[11px]">
                                  {kp ? (
                                    <>
                                      <div
                                        className={
                                          kp.cuspalInterlinkStatus === 'Self-Sabotage Loop'
                                            ? 'text-[#E07A5F] font-medium'
                                            : kp.cuspalInterlinkStatus === 'Mixed Loop'
                                              ? 'text-[#F59E0B]'
                                              : 'text-[var(--text-primary)]'
                                        }
                                      >
                                        {kp.cuspalInterlinkStatus}
                                      </div>
                                      <div className="text-[10px] font-mono text-[var(--text-muted)]">
                                        {kp.transitStarSubLocked ? 'Star–Sub ✓' : 'Star–Sub —'} ·{' '}
                                        {kp.moonGoAheadMatched ? 'Moon ✓' : 'Moon —'} ·{' '}
                                        {kp.rpMatched ? 'RP ✓' : 'RP —'}
                                        {kp.fortunaMatched ? ' · Fortuna ✓' : ''}
                                      </div>
                                      <div className="text-[10px] font-mono text-[var(--text-muted)]">
                                        {[
                                          kp.cslPositionalStatus && kp.cslPositionalStatus !== 'Tenanted'
                                            ? kp.cslPositionalStatus === 'Self-Tenanted (Own Star)'
                                              ? 'Own-Star'
                                              : 'Untenanted'
                                            : null,
                                          (kp.degreeAspectHitCount ?? 0) > 0
                                            ? `Asp ${kp.degreeAspectHitCount}`
                                            : null,
                                          (kp.transitDegreeHitCount ?? 0) > 0
                                            ? `TrHit ${kp.transitDegreeHitCount}`
                                            : null,
                                          kp.exchangeApplied ? 'Exch' : null,
                                          kp.punarphooApplied ? 'Punarphoo' : null,
                                          kp.badhakaMarakaApplied ? 'Badh/Mar' : null,
                                          kp.swaBhuktiDualNote ?? null,
                                          (kp.deliveryModifierPenalty ?? 0) > 0
                                            ? `Deliv −${kp.deliveryModifierPenalty}`
                                            : null,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">{m.evidenceSummary}</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                                  <div className="font-semibold text-[var(--accent-primary)]">
                                    KP {m.components.kp}
                                  </div>
                                  <div className="text-[10px] text-[var(--text-muted)]">
                                    Total {m.score}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
          </section>

          {/* Leave-One-Out Sensitivity Diagnostic */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Leave-One-Out (LOO) Sensitivity Check
              </h3>
              <span
                className={`text-xs font-mono font-semibold ${
                  result.leaveOneOut.isSensitive ? 'text-[var(--tone-danger)]' : 'text-[var(--tone-positive)]'
                }`}
              >
                {result.leaveOneOut.isSensitive
                  ? `Warning: ${result.leaveOneOut.flipsCount} Single-Event Flip(s)`
                  : 'Stable (0 Single-Event Flips)'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{result.leaveOneOut.summary}</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 px-3">Dropped Training Event</th>
                    <th className="py-2 px-3 text-right">Baseline Peak</th>
                    <th className="py-2 px-3 text-right">New Peak</th>
                    <th className="py-2 px-3 text-right">Shift</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {result.leaveOneOut.influentialEvents.map((row) => (
                    <tr key={row.droppedEventId} className="hover:bg-[var(--bg-elevated)]">
                      <td className="py-2 px-3 text-[var(--text-primary)]">{row.droppedEventLabel}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                        {row.originalTopOffsetMin >= 0
                          ? `+${row.originalTopOffsetMin}m`
                          : `${row.originalTopOffsetMin}m`}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[var(--text-primary)]">
                        {row.newTopOffsetMin >= 0
                          ? `+${row.newTopOffsetMin}m`
                          : `${row.newTopOffsetMin}m`}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                        {row.shiftMinutes}m
                      </td>
                      <td
                        className={`py-2 px-3 font-medium whitespace-nowrap ${
                          row.flippedWindow ? 'text-[var(--tone-danger)]' : 'text-[var(--tone-positive)]'
                        }`}
                      >
                        {row.flippedWindow ? 'Window Flipped' : 'Stable'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
