import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Play, RotateCcw, Pencil, Check, X, Save, Upload, AlertTriangle } from 'lucide-react';
import type {
  BacktestCohortCase,
  BacktestRunResult,
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  DignityLevel,
  PlanetId,
  ResearchRuleDefinition,
  ResearchRuleDomain,
  ResearchRulePredicate,
  ResearchRuleTradition,
} from '../shared/types';
import {
  BUILT_IN_BACKTEST_COHORT,
  DEFAULT_RESEARCH_RULES,
  evaluateRuleOnChart,
  formatRulePredicate,
} from '../engine/researchLab';
import {
  areCohortStatesEqual,
  deleteCohortCaseFromList,
  deleteCohortGroupFromList,
  parseCohortCsv,
  updateCohortCaseInList,
  validateCohortCaseDraft,
  type CohortCaseFormDraft,
} from '../engine/backtestCohortStore';

interface RuleEditorBacktestPanelProps {
  mode: 'rules' | 'backtest';
  onSwitchMode: (mode: 'rules' | 'backtest') => void;
  activeChart: ChartProfilePlaintext;
  activeCalcResult: CalculationResult | null;
  allCharts: ChartProfilePlaintext[];
  config: CalculationConfig;
  savedCohortCases: BacktestCohortCase[];
  savedEnabledCaseIds: string[];
  hasSavedCustomCohort: boolean;
  onSaveCohortForChart: (
    chartId: string,
    cases: BacktestCohortCase[],
    enabledIds: string[],
  ) => Promise<void>;
}

const RULES_STORAGE_KEY = 'siddhanta_research_rules_v1';

const TRADITIONS: ResearchRuleTradition[] = [
  'Parashari (BPHS)',
  'KP (Krishnamurti)',
  'Jaimini',
  'Nadi / Bhrigu',
  'Tajika',
  'Custom Research',
];

const DOMAINS: Array<{ id: ResearchRuleDomain; label: string }> = [
  { id: 'career_promotion', label: 'Career / Promotion' },
  { id: 'marriage_partnership', label: 'Marriage / Partnership' },
  { id: 'wealth_finance', label: 'Wealth / Finance' },
  { id: 'property_home', label: 'Property / Home' },
  { id: 'foreign_travel', label: 'Foreign Travel' },
  { id: 'education_exams', label: 'Education / Exams' },
  { id: 'children_progeny', label: 'Children / Progeny' },
  { id: 'health_wellbeing', label: 'Health / Vitality' },
];

const PLANETS: PlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
];

function loadSavedRules(): ResearchRuleDefinition[] {
  try {
    const raw = window.localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return DEFAULT_RESEARCH_RULES;
    const parsed = JSON.parse(raw) as ResearchRuleDefinition[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_RESEARCH_RULES;
  } catch {
    return DEFAULT_RESEARCH_RULES;
  }
}

export const RuleEditorBacktestPanel: React.FC<RuleEditorBacktestPanelProps> = ({
  mode,
  onSwitchMode,
  activeChart,
  activeCalcResult,
  allCharts,
  config,
  savedCohortCases,
  savedEnabledCaseIds,
  hasSavedCustomCohort,
  onSaveCohortForChart,
}) => {
  const [rules, setRules] = useState<ResearchRuleDefinition[]>(loadSavedRules);
  const [traditionFilter, setTraditionFilter] = useState<string>('ALL');

  // Custom Rule Builder Form State
  const [title, setTitle] = useState('');
  const [tradition, setTradition] = useState<ResearchRuleTradition>('Parashari (BPHS)');
  const [lineage, setLineage] = useState('');
  const [sourceCitation, setSourceCitation] = useState('');
  const [domain, setDomain] = useState<ResearchRuleDomain>('career_promotion');
  const [description, setDescription] = useState('');
  const [predicateKind, setPredicateKind] = useState<ResearchRulePredicate['kind']>(
    'house_lord_in_houses',
  );
  const [predPlanet, setPredPlanet] = useState<PlanetId>('Jupiter');
  const [predSourceHouse, setPredSourceHouse] = useState<number>(10);
  const [predHousesText, setPredHousesText] = useState<string>('1, 4, 5, 7, 9, 10');
  const [predMinBindus, setPredMinBindus] = useState<number>(30);
  const [ruleFormError, setRuleFormError] = useState<string | null>(null);

  // Backtesting Lab State (scoped & saved per active chart)
  const [selectedRuleId, setSelectedRuleId] = useState<string>(() => rules[0]?.id ?? '');
  const [cohortCases, setCohortCases] = useState<BacktestCohortCase[]>(savedCohortCases);
  const [enabledCaseIds, setEnabledCaseIds] = useState<Set<string>>(
    () => new Set(savedEnabledCaseIds),
  );
  const [addChartId, setAddChartId] = useState<string>(allCharts[0]?.id ?? '');
  const [addChartCohort, setAddChartCohort] = useState<'positive' | 'negative_control'>('positive');
  const [cohortFilter, setCohortFilter] = useState<'all' | 'positive' | 'negative_control'>('all');
  const [savingCohort, setSavingCohort] = useState<boolean>(false);
  const [cohortSaveNotice, setCohortSaveNotice] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const builtInSelectedCount = useMemo(
    () => cohortCases.filter((c) => c.isBuiltIn && enabledCaseIds.has(c.id)).length,
    [cohortCases, enabledCaseIds],
  );

  function handleImportCohortCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseCohortCsv(text);
      if (parsed.cases.length === 0) {
        setCohortFormError(parsed.errors[0] ?? 'No valid cohort rows found in CSV.');
        return;
      }
      setCohortCases(parsed.cases);
      setEnabledCaseIds(new Set(parsed.cases.map((c) => c.id)));
      setCohortFormError(
        parsed.errors.length > 0
          ? `Imported ${parsed.cases.length} chart${parsed.cases.length === 1 ? '' : 's'}; skipped ${parsed.errors.length} invalid row${parsed.errors.length === 1 ? '' : 's'} (${parsed.errors[0]}).`
          : null,
      );
      setCohortSaveNotice(
        `Imported ${parsed.cases.length} custom cohort chart${parsed.cases.length === 1 ? '' : 's'} from CSV (unsaved — click "Save Cohort for Chart" to keep).`,
      );
    };
    reader.readAsText(file);
  }

  // Inline Cohort Editor State (supports both editing existing & adding new custom cohort chart)
  const [editorMode, setEditorMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null);
  const [cohortDraft, setCohortDraft] = useState<CohortCaseFormDraft>({
    label: '',
    birthDate: '1985-05-15',
    birthTime: '10:30:00',
    placeName: 'New Delhi, India',
    latitude: '28.6139',
    longitude: '77.2090',
    cohort: 'positive',
    domain: 'career_promotion',
    notes: '',
  });
  const [cohortFormError, setCohortFormError] = useState<string | null>(null);
  const [confirmClearCohort, setConfirmClearCohort] = useState<'positive' | 'negative_control' | null>(null);

  const [backtestResult, setBacktestResult] = useState<BacktestRunResult | null>(null);
  const [batchResults, setBatchResults] = useState<BacktestRunResult[] | null>(null);
  const [batchLoading, setBatchLoading] = useState<boolean>(false);
  const [backtestLoading, setBacktestLoading] = useState<boolean>(false);
  const [backtestError, setBacktestError] = useState<string | null>(null);
  const [temporalCutoffYear, setTemporalCutoffYear] = useState<string>('');
  const backtestResultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
    } catch {
      // Ignore storage quota errors
    }
  }, [rules]);

  // Reload active chart's saved cohort whenever user switches charts or saved state updates
  useEffect(() => {
    setCohortCases(savedCohortCases);
    setEnabledCaseIds(new Set(savedEnabledCaseIds));
    setEditorMode('closed');
    setEditingCaseId(null);
    setCohortFormError(null);
    setConfirmClearCohort(null);
    setBacktestResult(null);
    setBacktestError(null);
  }, [activeChart.id, savedCohortCases, savedEnabledCaseIds]);

  useEffect(() => {
    setCohortSaveNotice(null);
  }, [activeChart.id]);

  const hasUnsavedCohortChanges = useMemo(
    () => !areCohortStatesEqual(cohortCases, enabledCaseIds, savedCohortCases, savedEnabledCaseIds),
    [cohortCases, enabledCaseIds, savedCohortCases, savedEnabledCaseIds],
  );

  const filteredRules = useMemo(
    () =>
      traditionFilter === 'ALL'
        ? rules
        : rules.filter((r) => r.tradition === traditionFilter),
    [rules, traditionFilter],
  );

  const selectedRule = useMemo(
    () => rules.find((r) => r.id === selectedRuleId) ?? rules[0] ?? null,
    [rules, selectedRuleId],
  );

  function parseHouseList(raw: string): number[] {
    const nums = raw
      .split(/[,\s/]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12);
    return Array.from(new Set(nums));
  }

  function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    setRuleFormError(null);
    if (!title.trim()) {
      setRuleFormError('Enter a descriptive rule title.');
      return;
    }
    if (!lineage.trim() || !sourceCitation.trim()) {
      setRuleFormError('Both Lineage and Source Citation are required for every rule.');
      return;
    }

    let predicate: ResearchRulePredicate;
    const houses = parseHouseList(predHousesText);

    if (predicateKind === 'planet_in_houses') {
      if (houses.length === 0) {
        setRuleFormError('Specify at least one valid house number (1–12).');
        return;
      }
      predicate = { kind: 'planet_in_houses', planet: predPlanet, houses };
    } else if (predicateKind === 'house_lord_in_houses') {
      if (houses.length === 0) {
        setRuleFormError('Specify at least one target house (1–12).');
        return;
      }
      predicate = {
        kind: 'house_lord_in_houses',
        sourceHouse: predSourceHouse,
        targetHouses: houses,
      };
    } else if (predicateKind === 'planet_dignity') {
      const strongDignities: DignityLevel[] = [
        'Exalted',
        'Moolatrikona',
        'Own Sign',
        'Great Friend',
        'Friend',
      ];
      predicate = { kind: 'planet_dignity', planet: predPlanet, dignities: strongDignities };
    } else if (predicateKind === 'aspect_on_house') {
      predicate = { kind: 'aspect_on_house', planet: predPlanet, targetHouse: predSourceHouse };
    } else if (predicateKind === 'sav_house_min') {
      predicate = {
        kind: 'sav_house_min',
        house: predSourceHouse,
        minBindus: Math.max(15, Math.min(48, predMinBindus)),
      };
    } else {
      if (houses.length === 0) {
        setRuleFormError('Specify target houses signified by the KP Cusp Sub-Lord (1–12).');
        return;
      }
      predicate = {
        kind: 'kp_cusp_sublord_signifies',
        cuspHouse: predSourceHouse,
        targetHouses: houses,
      };
    }

    const nowIso = new Date().toISOString();
    const newRule: ResearchRuleDefinition = {
      id: `custom_rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim().slice(0, 100),
      tradition,
      lineage: lineage.trim().slice(0, 100),
      sourceCitation: sourceCitation.trim().slice(0, 140),
      domain,
      enabled: true,
      isCustom: true,
      description:
        description.trim() ||
        `Custom deterministic rule evaluating ${formatRulePredicate(predicate)}.`,
      combinator: 'ALL',
      predicates: [predicate],
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    setRules((prev) => [newRule, ...prev]);
    setSelectedRuleId(newRule.id);
    setTitle('');
    setLineage('');
    setSourceCitation('');
    setDescription('');
  }

  function handleToggleRuleEnabled(id: string) {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  }

  function handleDeleteRule(id: string) {
    setRules((prev) => prev.filter((r) => r.id !== id));
    if (selectedRuleId === id) {
      setSelectedRuleId(DEFAULT_RESEARCH_RULES[0].id);
    }
  }

  function handleAddChartToCohort() {
    const chart = allCharts.find((c) => c.id === addChartId);
    if (!chart) return;
    const newId = `user_bt_${chart.id}_${addChartCohort}_${Date.now().toString(36).slice(-4)}`;
    const nextCase: BacktestCohortCase = {
      id: newId,
      label: `${chart.displayName} (${addChartCohort === 'positive' ? 'Pos' : 'Ctrl'})`,
      birthDate: chart.birthDate,
      birthTime: chart.birthTime,
      placeName: chart.placeName,
      latitude: chart.latitude,
      longitude: chart.longitude,
      cohort: addChartCohort,
      domain: selectedRule?.domain ?? 'career_promotion',
      notes: 'Added from workspace chart profiles.',
      isBuiltIn: false,
    };
    setCohortCases((prev) => [nextCase, ...prev]);
    setEnabledCaseIds((prev) => new Set(prev).add(newId));
  }

  function toggleCohortCase(id: string) {
    setEnabledCaseIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleOpenCreateCohortChart(defaultCohort: 'positive' | 'negative_control') {
    setCohortFormError(null);
    setConfirmClearCohort(null);
    setEditingCaseId(null);
    setCohortDraft({
      label: '',
      birthDate: '1988-06-15',
      birthTime: '09:30:00',
      placeName: 'New Delhi, India',
      latitude: '28.6139',
      longitude: '77.2090',
      cohort: defaultCohort,
      domain: selectedRule?.domain ?? 'career_promotion',
      notes: '',
    });
    setEditorMode('create');
  }

  function handleStartEditCohortCase(c: BacktestCohortCase) {
    setCohortFormError(null);
    setConfirmClearCohort(null);
    setEditingCaseId(c.id);
    setCohortDraft({
      label: c.label,
      birthDate: c.birthDate,
      birthTime: c.birthTime,
      placeName: c.placeName,
      latitude: String(c.latitude),
      longitude: String(c.longitude),
      cohort: c.cohort,
      domain: c.domain,
      notes: c.notes,
    });
    setEditorMode('edit');
  }

  function handleCloseCohortEditor() {
    setEditorMode('closed');
    setEditingCaseId(null);
    setCohortFormError(null);
  }

  function handleSaveCohortDraft(e: React.FormEvent) {
    e.preventDefault();
    setCohortFormError(null);
    const targetId =
      editorMode === 'edit' && editingCaseId
        ? editingCaseId
        : `custom_bt_${cohortDraft.cohort}_${Date.now().toString(36).slice(-5)}`;
    const validation = validateCohortCaseDraft(cohortDraft, targetId);
    if (!validation.ok) {
      setCohortFormError(validation.error);
      return;
    }

    if (editorMode === 'edit' && editingCaseId) {
      setCohortCases((prev) => updateCohortCaseInList(prev, editingCaseId, validation.value));
    } else {
      setCohortCases((prev) => [validation.value, ...prev]);
      setEnabledCaseIds((prev) => new Set(prev).add(validation.value.id));
    }
    setBacktestResult(null);
    handleCloseCohortEditor();
  }

  function handleDeleteCohortCase(id: string) {
    setCohortCases((prev) => deleteCohortCaseFromList(prev, id));
    setEnabledCaseIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (editingCaseId === id) {
      handleCloseCohortEditor();
    }
    setBacktestResult(null);
  }

  function handleClearCohortGroup(cohort: 'positive' | 'negative_control') {
    const remaining = deleteCohortGroupFromList(cohortCases, cohort);
    const remainingIds = new Set(remaining.map((c) => c.id));
    setCohortCases(remaining);
    setEnabledCaseIds((prev) => new Set(Array.from(prev).filter((id) => remainingIds.has(id))));
    if (editingCaseId && !remainingIds.has(editingCaseId)) {
      handleCloseCohortEditor();
    }
    setConfirmClearCohort(null);
    setBacktestResult(null);
  }

  function handleRestoreDefaultCohort() {
    setCohortCases(BUILT_IN_BACKTEST_COHORT);
    setEnabledCaseIds(new Set(BUILT_IN_BACKTEST_COHORT.map((c) => c.id)));
    handleCloseCohortEditor();
    setConfirmClearCohort(null);
    setCohortFilter('all');
    setCohortSaveNotice(null);
    setBacktestResult(null);
  }

  async function handleSaveCohortForActiveChart() {
    setCohortFormError(null);
    setCohortSaveNotice(null);
    let casesToSave = cohortCases;
    let enabledToSave = new Set(enabledCaseIds);

    // If an inline create/edit form is currently open, validate and commit it before saving
    if (editorMode !== 'closed') {
      const targetId =
        editorMode === 'edit' && editingCaseId
          ? editingCaseId
          : `custom_bt_${cohortDraft.cohort}_${Date.now().toString(36).slice(-5)}`;
      const validation = validateCohortCaseDraft(cohortDraft, targetId);
      if (!validation.ok) {
        setCohortFormError(validation.error);
        return;
      }
      if (editorMode === 'edit' && editingCaseId) {
        casesToSave = updateCohortCaseInList(cohortCases, editingCaseId, validation.value);
      } else {
        casesToSave = [validation.value, ...cohortCases];
        enabledToSave.add(validation.value.id);
      }
      setCohortCases(casesToSave);
      setEnabledCaseIds(enabledToSave);
      handleCloseCohortEditor();
    }

    setSavingCohort(true);
    try {
      await onSaveCohortForChart(activeChart.id, casesToSave, Array.from(enabledToSave));
      const posN = casesToSave.filter((c) => c.cohort === 'positive').length;
      const negN = casesToSave.filter((c) => c.cohort === 'negative_control').length;
      setCohortSaveNotice(
        `Saved ${casesToSave.length} cohort charts (${posN} Positive, ${negN} Negative Control) for ${activeChart.displayName}.`,
      );
    } catch (err) {
      setCohortFormError(
        err instanceof Error ? err.message : 'Unable to save cohort for this chart.',
      );
    } finally {
      setSavingCohort(false);
    }
  }

  async function handleRunBacktest() {
    if (!selectedRule) return;
    const activeCases = cohortCases.filter((c) => enabledCaseIds.has(c.id));
    if (activeCases.length < 2) {
      setBacktestError('Select at least 2 charts (including negative controls) to run a backtest.');
      return;
    }

    setBacktestError(null);
    setBacktestLoading(true);
    try {
      const res = await fetch('/api/ephemeris/backtest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rule: selectedRule,
          cohortCases: activeCases,
          config,
          temporalCutoffYear: temporalCutoffYear.trim() ? Number(temporalCutoffYear.trim()) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Backtest execution failed.');
      }
      setBacktestResult(data as BacktestRunResult);
      requestAnimationFrame(() => {
        backtestResultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setBacktestError(err instanceof Error ? err.message : 'Unable to execute backtest.');
    } finally {
      setBacktestLoading(false);
    }
  }

  async function handleRunBatchBacktest() {
    const activeCases = cohortCases.filter((c) => enabledCaseIds.has(c.id));
    if (activeCases.length < 2) {
      setBacktestError('Select at least 2 charts (including negative controls) to run a BH-FDR batch test.');
      return;
    }
    if (rules.length === 0) return;

    setBacktestError(null);
    setBatchLoading(true);
    try {
      const res = await fetch('/api/ephemeris/backtest-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rules: rules.slice(0, 25),
          cohortCases: activeCases,
          config,
          temporalCutoffYear: temporalCutoffYear.trim() ? Number(temporalCutoffYear.trim()) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Batch BH-FDR backtest failed.');
      }
      const list = Array.isArray(data?.results) ? (data.results as BacktestRunResult[]) : [];
      setBatchResults(list);
      if (list.length > 0) {
        setBacktestResult(list[0]);
      }
      requestAnimationFrame(() => {
        backtestResultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setBacktestError(err instanceof Error ? err.message : 'Unable to execute batch BH-FDR test.');
    } finally {
      setBatchLoading(false);
    }
  }

  // =========================================================================
  // VIEW 1: RULE EDITOR WITH SOURCE & LINEAGE ATTRIBUTION
  // =========================================================================
  if (mode === 'rules') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] gap-6 items-start">
        {/* Left: Attributed Rule Registry */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Attributed Rule Registry
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Every deterministic rule carries mandatory tradition, lineage, and chapter/verse
                attribution and executes live on Swiss Ephemeris charts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRules(DEFAULT_RESEARCH_RULES)}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Restore Defaults
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['ALL', ...TRADITIONS].map((tr) => (
              <button
                key={tr}
                type="button"
                onClick={() => setTraditionFilter(tr)}
                className={`px-2.5 py-1 text-xs border transition-colors ${
                  traditionFilter === tr
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {tr === 'ALL' ? `All (${rules.length})` : tr}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredRules.map((rule) => {
              const liveEval = activeCalcResult
                ? evaluateRuleOnChart(rule, activeCalcResult)
                : null;
              return (
                <article
                  key={rule.id}
                  className={`p-4 border space-y-2 ${
                    rule.enabled ? 'bg-[var(--bg-surface)] border-[var(--border-subtle)]' : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] opacity-70'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                    <span>
                      {rule.tradition} · {rule.lineage}
                    </span>
                    {liveEval && (
                      <span
                        className={`font-semibold ${
                          liveEval.fired ? 'text-[var(--tone-positive)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        Active Chart: {liveEval.fired ? 'Fired' : 'Not Fired'}
                      </span>
                    )}
                  </div>

                  <h4 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {rule.title}
                  </h4>

                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{rule.description}</p>

                  <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] space-y-1">
                    <div>
                      Logic ({rule.combinator}):{' '}
                      {rule.predicates.map((p) => formatRulePredicate(p)).join(` ${rule.combinator} `)}
                    </div>
                    {liveEval && (
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Active evidence:{' '}
                        {[...liveEval.matchedPredicates, ...liveEval.failedPredicates].join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      Source: {rule.sourceCitation}
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleRuleEnabled(rule.id)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2"
                      >
                        {rule.enabled ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRuleId(rule.id);
                          onSwitchMode('backtest');
                        }}
                        className="font-medium text-[var(--accent-primary)] hover:text-[var(--tone-danger)]"
                      >
                        Backtest Rule →
                      </button>
                      {rule.isCustom && (
                        <button
                          type="button"
                          aria-label={`Delete custom rule ${rule.title}`}
                          onClick={() => handleDeleteRule(rule.id)}
                          className="text-[var(--tone-danger)] hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Right: Create Custom Attributed Rule Form */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Create Custom Attributed Rule
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Define an executable deterministic predicate with mandatory lineage and source
              citation, then test it against negative controls.
            </p>
          </div>

          {ruleFormError && (
            <div role="alert" className="text-xs text-[var(--tone-danger)] bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] p-2.5">
              {ruleFormError}
            </div>
          )}

          <form onSubmit={handleCreateRule} className="space-y-3 text-xs">
            <label className="block">
              <span className="font-medium text-[var(--text-primary)]">Rule Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 9th Lord in Kendra / 11th (Fortune)"
                className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium text-[var(--text-primary)]">Tradition</span>
                <select
                  value={tradition}
                  onChange={(e) => setTradition(e.target.value as ResearchRuleTradition)}
                  className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  {TRADITIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-[var(--text-primary)]">Target Life Domain</span>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value as ResearchRuleDomain)}
                  className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  {DOMAINS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="font-medium text-[var(--text-primary)]">Lineage Attribution (Required)</span>
              <input
                type="text"
                value={lineage}
                onChange={(e) => setLineage(e.target.value)}
                placeholder="e.g., Classical Parashari · BPHS Vol. 1 or Modern Research"
                className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>

            <label className="block">
              <span className="font-medium text-[var(--text-primary)]">Source Citation (Required)</span>
              <input
                type="text"
                value={sourceCitation}
                onChange={(e) => setSourceCitation(e.target.value)}
                placeholder="e.g., BPHS Ch. 20 v. 4 · or KP Reader III p. 142"
                className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>

            <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2.5">
              <label className="block">
                <span className="font-medium text-[var(--text-primary)]">Deterministic Condition Type</span>
                <select
                  value={predicateKind}
                  onChange={(e) => setPredicateKind(e.target.value as ResearchRulePredicate['kind'])}
                  className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
                >
                  <option value="house_lord_in_houses">House Lord placed in House(s)</option>
                  <option value="planet_in_houses">Planet placed in House(s)</option>
                  <option value="planet_dignity">Planet in Strong Dignity (Exalted..Friend)</option>
                  <option value="aspect_on_house">Planet casts Parashari Aspect on House</option>
                  <option value="sav_house_min">House Sarva Ashtakavarga ≥ Min Bindus</option>
                  <option value="kp_cusp_sublord_signifies">KP Cusp Sub-Lord Signifies House(s)</option>
                </select>
              </label>

              {(predicateKind === 'planet_in_houses' ||
                predicateKind === 'planet_dignity' ||
                predicateKind === 'aspect_on_house') && (
                <label className="block">
                  <span className="text-[var(--text-muted)]">Planet</span>
                  <select
                    value={predPlanet}
                    onChange={(e) => setPredPlanet(e.target.value as PlanetId)}
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
                  >
                    {PLANETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {(predicateKind === 'house_lord_in_houses' ||
                predicateKind === 'aspect_on_house' ||
                predicateKind === 'sav_house_min' ||
                predicateKind === 'kp_cusp_sublord_signifies') && (
                <label className="block">
                  <span className="text-[var(--text-muted)]">
                    {predicateKind === 'kp_cusp_sublord_signifies'
                      ? 'KP Cusp House (1–12)'
                      : predicateKind === 'aspect_on_house'
                        ? 'Aspected Target House (1–12)'
                        : 'House Number (1–12)'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={predSourceHouse}
                    onChange={(e) => setPredSourceHouse(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono"
                  />
                </label>
              )}

              {(predicateKind === 'planet_in_houses' ||
                predicateKind === 'house_lord_in_houses' ||
                predicateKind === 'kp_cusp_sublord_signifies') && (
                <label className="block">
                  <span className="text-[var(--text-muted)]">Target Houses (comma-separated, 1–12)</span>
                  <input
                    type="text"
                    value={predHousesText}
                    onChange={(e) => setPredHousesText(e.target.value)}
                    placeholder="e.g., 1, 4, 5, 7, 9, 10"
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono"
                  />
                </label>
              )}

              {predicateKind === 'sav_house_min' && (
                <label className="block">
                  <span className="text-[var(--text-muted)]">Minimum SAV Bindus (15–48)</span>
                  <input
                    type="number"
                    min={15}
                    max={48}
                    value={predMinBindus}
                    onChange={(e) => setPredMinBindus(Number(e.target.value) || 28)}
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono"
                  />
                </label>
              )}
            </div>

            <label className="block">
              <span className="font-medium text-[var(--text-primary)]">Research Hypothesis Note (Optional)</span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what this rule tests and its expected negative-control baseline..."
                className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Save Attributed Rule
            </button>
          </form>
        </section>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: MULTI-CHART BACKTESTING LAB (WITH NEGATIVE CONTROL COHORTS)
  // =========================================================================
  const enabledPosCount = cohortCases.filter(
    (c) => c.cohort === 'positive' && enabledCaseIds.has(c.id),
  ).length;
  const enabledNegCount = cohortCases.filter(
    (c) => c.cohort === 'negative_control' && enabledCaseIds.has(c.id),
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)] gap-6 items-start">
        {/* Rule Selection & Run Panel */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Controlled Multi-Chart Backtest
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Tests any attributed rule across both <strong>Positive Event charts</strong> and{' '}
              <strong>Negative Control charts</strong> (where the event did not occur) to expose
              false-positive base rates.
            </p>
          </div>

          <label className="block text-xs">
            <span className="font-medium text-[var(--text-primary)]">Select Rule to Backtest</span>
            <select
              value={selectedRule?.id ?? ''}
              onChange={(e) => setSelectedRuleId(e.target.value)}
              className="mt-1 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.tradition}] {r.title}
                </option>
              ))}
            </select>
          </label>

          {selectedRule && (
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 text-xs space-y-1">
              <div className="font-mono text-[11px] text-[var(--text-muted)]">
                {selectedRule.lineage} · {selectedRule.sourceCitation}
              </div>
              <div className="font-mono text-[var(--text-primary)]">
                {selectedRule.predicates.map((p) => formatRulePredicate(p)).join(` ${selectedRule.combinator} `)}
              </div>
            </div>
          )}

          {/* Add Workspace Chart to Cohort */}
          <div className="pt-2 border-t border-[var(--border-faint)] space-y-2 text-xs">
            <div className="font-medium text-[var(--text-primary)]">Add Workspace Chart to Cohort</div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                aria-label="Workspace chart to add"
                value={addChartId}
                onChange={(e) => setAddChartId(e.target.value)}
                className="sm:col-span-6 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs"
              >
                {allCharts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Cohort assignment"
                value={addChartCohort}
                onChange={(e) =>
                  setAddChartCohort(e.target.value as 'positive' | 'negative_control')
                }
                className="sm:col-span-4 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs"
              >
                <option value="positive">Positive Event</option>
                <option value="negative_control">Negative Control</option>
              </select>
              <button
                type="button"
                onClick={handleAddChartToCohort}
                className="sm:col-span-2 bg-[var(--bg-subtle)] border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] py-1.5 font-medium"
              >
                Add
              </button>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              Active Cohort: <strong className="text-[var(--tone-positive)]">{enabledPosCount} Pos</strong> ·{' '}
              <strong className="text-[var(--tone-danger)]">{enabledNegCount} Neg Control</strong>
              {(enabledPosCount < 20 || enabledNegCount < 20) && (
                <span className="ml-2 text-[var(--tone-warning)]">
                  (Recommended ≥ 20/arm for power)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <span>Temporal cutoff yr</span>
                <input
                  type="number"
                  min={1800}
                  max={2200}
                  placeholder="auto"
                  value={temporalCutoffYear}
                  onChange={(e) => setTemporalCutoffYear(e.target.value)}
                  className="w-20 px-2 py-1.5 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
                />
              </label>
              <button
                type="button"
                onClick={() => void handleRunBatchBacktest()}
                disabled={batchLoading || backtestLoading || rules.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-[var(--accent-primary)] hover:bg-[var(--accent-wash)] disabled:opacity-50"
              >
                {batchLoading
                  ? 'Running BH-FDR Suite...'
                  : `Run All ${Math.min(25, rules.length)} Rules (BH-FDR)`}
              </button>
              <button
                type="button"
                onClick={() => void handleRunBacktest()}
                disabled={backtestLoading || batchLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {backtestLoading ? 'Evaluating Swiss Ephemeris Cohort...' : 'Run Selected Rule'}
              </button>
            </div>
          </div>
        </section>

        {/* Cohort Management & Inclusion Selector */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Positive &amp; Negative Control Cohort ({cohortCases.length} Charts)
              </h3>
              <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                {enabledPosCount + enabledNegCount} selected ·{' '}
                <span className="text-[var(--tone-positive)]">
                  {cohortCases.filter((c) => c.cohort === 'positive').length} Positive
                </span>{' '}
                ·{' '}
                <span className="text-[var(--tone-danger)]">
                  {cohortCases.filter((c) => c.cohort === 'negative_control').length} Negative
                  Control
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportCohortCsv}
                className="hidden"
                aria-label="Import cohort CSV file"
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[var(--text-primary)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  handleOpenCreateCohortChart(
                    cohortFilter === 'negative_control' ? 'negative_control' : 'positive',
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                New Cohort Chart
              </button>
              <button
                type="button"
                onClick={handleRestoreDefaultCohort}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[var(--text-muted)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Restore Defaults
              </button>
            </div>
          </div>

          {builtInSelectedCount > 0 && (
            <div
              role="note"
              className="flex items-start gap-2.5 bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]"
            >
              <AlertTriangle
                className="w-4 h-4 text-[var(--tone-warning)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <span className="font-semibold text-[var(--text-primary)]">
                  Synthetic demo cohort ({builtInSelectedCount} built-in chart
                  {builtInSelectedCount === 1 ? '' : 's'} selected) — not empirical evidence.
                </span>{' '}
                Most built-in cases are placeholder birth times without verified event dates.
                Use <span className="font-medium text-[var(--text-primary)]">Import CSV</span>{' '}
                (<span className="font-mono text-[11px]">label,birthDate,birthTime,latitude,longitude,cohort,split,domain</span>)
                to run real positive + matched negative-control tests.
              </div>
            </div>
          )}

          {/* Per-Chart Cohort Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-2 text-xs">
            <div className="min-w-0">
              {hasUnsavedCohortChanges || editorMode !== 'closed' ? (
                <span className="font-medium text-[var(--tone-warning)]">
                  Unsaved cohort changes for {activeChart.displayName}
                </span>
              ) : hasSavedCustomCohort ? (
                <span className="font-medium text-[var(--tone-positive)]">
                  Saved for {activeChart.displayName} ({cohortCases.length} charts)
                </span>
              ) : (
                <span className="text-[var(--text-muted)]">
                  Synthetic demo benchmark cohort · Import real CSV or customize &amp; save for{' '}
                  {activeChart.displayName}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleSaveCohortForActiveChart()}
              disabled={savingCohort}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                hasUnsavedCohortChanges || editorMode !== 'closed' || !hasSavedCustomCohort
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {savingCohort ? 'Saving...' : 'Save Cohort for Chart'}
            </button>
          </div>

          {cohortSaveNotice && (
            <div
              role="status"
              className="bg-[var(--tone-positive-bg)] border border-[var(--tone-positive-border)] px-3 py-2 text-xs text-[var(--tone-positive)]"
            >
              {cohortSaveNotice}
            </div>
          )}

          {/* Cohort Filter Bar & Bulk Cohort Clear Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-faint)]">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter cohort charts">
              {(
                [
                  { id: 'all', label: `All (${cohortCases.length})` },
                  {
                    id: 'positive',
                    label: `Positive (${cohortCases.filter((c) => c.cohort === 'positive').length})`,
                  },
                  {
                    id: 'negative_control',
                    label: `Negative Control (${cohortCases.filter((c) => c.cohort === 'negative_control').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={cohortFilter === tab.id}
                  onClick={() => {
                    setCohortFilter(tab.id);
                    setConfirmClearCohort(null);
                  }}
                  className={`px-2.5 py-1 text-xs border transition-colors whitespace-nowrap ${
                    cohortFilter === tab.id
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {confirmClearCohort ? (
                <div className="inline-flex items-center gap-2 bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] px-2.5 py-1 text-[var(--tone-danger)]">
                  <span>
                    Delete all{' '}
                    {confirmClearCohort === 'positive' ? 'Positive' : 'Negative Control'} charts?
                  </span>
                  <button
                    type="button"
                    onClick={() => handleClearCohortGroup(confirmClearCohort)}
                    className="font-semibold underline underline-offset-2 hover:text-[var(--tone-danger)]"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearCohort(null)}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  {cohortCases.some((c) => c.cohort === 'positive') && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearCohort('positive')}
                      className="text-[var(--tone-danger)] hover:underline underline-offset-2 whitespace-nowrap"
                    >
                      Clear Positive
                    </button>
                  )}
                  {cohortCases.some((c) => c.cohort === 'negative_control') && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearCohort('negative_control')}
                      className="text-[var(--tone-danger)] hover:underline underline-offset-2 whitespace-nowrap"
                    >
                      Clear Negative
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Inline Create / Edit Cohort Chart Editor */}
          {editorMode !== 'closed' && (
            <form
              onSubmit={handleSaveCohortDraft}
              className="bg-[var(--bg-subtle)] border border-[var(--accent-primary)] p-4 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                <h4 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {editorMode === 'edit' ? 'Edit Cohort Chart' : 'Add Custom Cohort Chart'}
                </h4>
                <button
                  type="button"
                  onClick={handleCloseCohortEditor}
                  aria-label="Close cohort editor"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {cohortFormError && (
                <div role="alert" className="bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] p-2 text-[var(--tone-danger)]">
                  {cohortFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <label className="sm:col-span-7 block">
                  <span className="font-medium text-[var(--text-primary)]">Chart Label</span>
                  <input
                    type="text"
                    value={cohortDraft.label}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({ ...prev, label: e.target.value }))
                    }
                    placeholder="e.g., Case Pos-09 (Chennai 1989)"
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </label>

                <label className="sm:col-span-5 block">
                  <span className="font-medium text-[var(--text-primary)]">Cohort Group</span>
                  <select
                    value={cohortDraft.cohort}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({
                        ...prev,
                        cohort: e.target.value as 'positive' | 'negative_control',
                      }))
                    }
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="positive">Positive (Event Occurred)</option>
                    <option value="negative_control">Negative Control (No Event)</option>
                  </select>
                </label>

                <label className="sm:col-span-4 block">
                  <span className="font-medium text-[var(--text-primary)]">Birth Date</span>
                  <input
                    type="date"
                    value={cohortDraft.birthDate}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({ ...prev, birthDate: e.target.value }))
                    }
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </label>

                <label className="sm:col-span-4 block">
                  <span className="font-medium text-[var(--text-primary)]">Birth Time (24h)</span>
                  <input
                    type="text"
                    value={cohortDraft.birthTime}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({ ...prev, birthTime: e.target.value }))
                    }
                    placeholder="HH:mm or HH:mm:ss"
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </label>

                <label className="sm:col-span-4 block">
                  <span className="font-medium text-[var(--text-primary)]">Domain</span>
                  <select
                    value={cohortDraft.domain}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({
                        ...prev,
                        domain: e.target.value as ResearchRuleDomain,
                      }))
                    }
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {DOMAINS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="sm:col-span-6 block">
                  <span className="font-medium text-[var(--text-primary)]">Place Name</span>
                  <input
                    type="text"
                    value={cohortDraft.placeName}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({ ...prev, placeName: e.target.value }))
                    }
                    placeholder="e.g., Mumbai, India"
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </label>

                <label className="sm:col-span-3 block">
                  <span className="font-medium text-[var(--text-primary)]">Latitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={cohortDraft.latitude}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({ ...prev, latitude: e.target.value }))
                    }
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </label>

                <label className="sm:col-span-3 block">
                  <span className="font-medium text-[var(--text-primary)]">Longitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={cohortDraft.longitude}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({ ...prev, longitude: e.target.value }))
                    }
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </label>

                <label className="sm:col-span-12 block">
                  <span className="font-medium text-[var(--text-primary)]">Notes (Optional)</span>
                  <input
                    type="text"
                    value={cohortDraft.notes}
                    onChange={(e) =>
                      setCohortDraft((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="Event verification source or negative-control match rationale"
                    className="mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCloseCohortEditor}
                  className="px-3 py-1.5 text-xs border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)]"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  {editorMode === 'edit' ? 'Save Cohort Changes' : 'Add to Cohort'}
                </button>
              </div>
            </form>
          )}

          {/* Editable Cohort Table */}
          {(() => {
            const visibleCohortCases =
              cohortFilter === 'all'
                ? cohortCases
                : cohortCases.filter((c) => c.cohort === cohortFilter);

            if (visibleCohortCases.length === 0) {
              return (
                <div className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center space-y-2 text-xs">
                  <p className="font-medium text-[var(--text-primary)]">
                    No charts in this cohort view.
                  </p>
                  <p className="text-[var(--text-muted)]">
                    Add a custom chart, add one from your workspace profiles, or restore the
                    built-in positive and negative control benchmarks.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenCreateCohortChart(
                          cohortFilter === 'negative_control' ? 'negative_control' : 'positive',
                        )
                      }
                      className="px-3 py-1.5 bg-[var(--accent-primary)] text-[var(--accent-ink)] font-medium hover:bg-[var(--accent-primary-hover)]"
                    >
                      New Cohort Chart
                    </button>
                    <button
                      type="button"
                      onClick={handleRestoreDefaultCohort}
                      className="px-3 py-1.5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      Restore Default 16 Charts
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div className="max-h-[380px] overflow-y-auto border border-[var(--border-subtle)] divide-y divide-[var(--border-faint)]">
                {visibleCohortCases.map((c) => {
                  const checked = enabledCaseIds.has(c.id);
                  const isBeingEdited = editorMode === 'edit' && editingCaseId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`px-3 py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-xs ${
                        isBeingEdited ? 'bg-[var(--accent-wash)]' : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          aria-label={`Include ${c.label}`}
                          onChange={() => toggleCohortCase(c.id)}
                          className="accent-[var(--accent-primary)] mt-0.5 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[var(--text-primary)] font-medium leading-snug break-words">
                            {c.label}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                            {c.birthDate} {c.birthTime.slice(0, 5)} ·{' '}
                            <span className="font-sans">{c.placeName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 pl-6 sm:pl-0">
                        <span
                          className={`font-mono text-[11px] font-medium whitespace-nowrap ${
                            c.cohort === 'positive' ? 'text-[var(--tone-positive)]' : 'text-[var(--tone-danger)]'
                          }`}
                        >
                          {c.cohort === 'positive' ? 'Positive' : 'Negative Control'}
                        </span>
                        <button
                          type="button"
                          aria-label={`Edit cohort chart ${c.label}`}
                          onClick={() => handleStartEditCohortCase(c)}
                          className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:text-[var(--tone-danger)] whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete cohort chart ${c.label}`}
                          onClick={() => handleDeleteCohortCase(c.id)}
                          className="inline-flex items-center gap-1 text-[var(--tone-danger)] hover:underline whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </section>
      </div>

      {backtestError && (
        <div role="alert" className="bg-[var(--tone-danger-bg)] border border-[var(--tone-danger-border)] p-4 text-xs text-[var(--tone-danger)]">
          {backtestError}
        </div>
      )}

      {/* Backtest Statistical Results */}
      {backtestResult && (
        <div ref={backtestResultsRef} className="space-y-6 scroll-mt-20">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-faint)] pb-4">
              <div>
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  {backtestResult.tradition} · {backtestResult.lineage} ·{' '}
                  {backtestResult.sourceCitation}
                </div>
                <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
                  {backtestResult.verdict}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl leading-relaxed">
                  {backtestResult.interpretation}
                </p>
              </div>
              <div className="text-left sm:text-right font-mono tabular-nums text-xs space-y-1">
                <div className="text-[var(--text-muted)]">FISHER&apos;S EXACT (α = 0.05)</div>
                <div className="text-xl font-semibold text-[var(--accent-primary)]">
                  p = {backtestResult.metrics.fishersExactTwoTailedP.toFixed(4)}
                </div>
                {typeof backtestResult.metrics.bhFdrQValue === 'number' && (
                  <div className="text-xs text-[var(--text-primary)]">
                    BH-FDR q ={' '}
                    <strong
                      className={
                        backtestResult.metrics.isSignificantAtFdr05
                          ? 'text-[var(--tone-positive)]'
                          : 'text-[var(--text-muted)]'
                      }
                    >
                      {backtestResult.metrics.bhFdrQValue.toFixed(4)}
                    </strong>
                    {backtestResult.metrics.rulesTestedCount
                      ? ` (${backtestResult.metrics.rulesTestedCount} rules)`
                      : ''}
                  </div>
                )}
              </div>
            </div>

            {/* Power Warning & Held-out Replication Strip */}
            {(backtestResult.powerWarning || backtestResult.holdoutMetrics) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {backtestResult.powerWarning && (
                  <div className="bg-[var(--tone-warning-bg)] border border-[var(--tone-warning-border)] px-3.5 py-2.5 text-[var(--tone-warning)] leading-relaxed">
                    <strong className="font-semibold">Statistical Power Notice:</strong>{' '}
                    {backtestResult.powerWarning}
                  </div>
                )}
                {backtestResult.holdoutMetrics && (
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Held-Out Cohort Validation (n={backtestResult.holdoutMetrics.totalCases})
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          backtestResult.holdoutMetrics.replicatedAtP05
                            ? 'text-[var(--tone-positive)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {backtestResult.holdoutMetrics.replicatedAtP05
                          ? 'Replicated (p < 0.05)'
                          : `Not replicated (p = ${backtestResult.holdoutMetrics.fishersExactTwoTailedP.toFixed(3)})`}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                      Holdout Pos Hit: {(backtestResult.holdoutMetrics.positiveHitRate * 100).toFixed(1)}% ({backtestResult.holdoutMetrics.positiveCount}) · Control FP:{' '}
                      {(backtestResult.holdoutMetrics.controlFalsePositiveRate * 100).toFixed(1)}% ({backtestResult.holdoutMetrics.controlCount}) · Lift:{' '}
                      {backtestResult.holdoutMetrics.liftRatio !== null
                        ? `${backtestResult.holdoutMetrics.liftRatio.toFixed(2)}×`
                        : '∞'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Within-Chart Negative Controls & Temporal Holdout Split */}
            {(backtestResult.withinChartControlMetrics || backtestResult.temporalHoldoutMetrics) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {backtestResult.withinChartControlMetrics && (
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Within-Chart Negative Control (Shifted Lagna +3/+6/+9)
                      </span>
                      <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                        p = {backtestResult.withinChartControlMetrics.fishersExactP.toFixed(4)}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                      True: {(backtestResult.withinChartControlMetrics.eventHitRate * 100).toFixed(1)}% (
                      {backtestResult.withinChartControlMetrics.eventWindowHits}/
                      {backtestResult.withinChartControlMetrics.eventWindowsTotal}) · Null FP:{' '}
                      {(backtestResult.withinChartControlMetrics.nonEventFalsePositiveRate * 100).toFixed(1)}% (
                      {backtestResult.withinChartControlMetrics.nonEventControlHits}/
                      {backtestResult.withinChartControlMetrics.nonEventControlsTotal}) · Lift:{' '}
                      {backtestResult.withinChartControlMetrics.withinChartLift !== null
                        ? `${backtestResult.withinChartControlMetrics.withinChartLift.toFixed(2)}×`
                        : '∞'}
                    </div>
                  </div>
                )}

                {backtestResult.temporalHoldoutMetrics && (
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3.5 py-2.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Temporal Holdout (cutoff {backtestResult.temporalHoldoutMetrics.cutoffYear})
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          backtestResult.temporalHoldoutMetrics.holdsOutOfTime
                            ? 'text-[var(--tone-positive)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {backtestResult.temporalHoldoutMetrics.holdsOutOfTime
                          ? 'Replicated out-of-time'
                          : backtestResult.temporalHoldoutMetrics.postCutoffPValue !== null
                            ? `p = ${backtestResult.temporalHoldoutMetrics.postCutoffPValue.toFixed(3)}`
                            : 'Underpowered'}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                      Pre (n={backtestResult.temporalHoldoutMetrics.preCutoffCases}):{' '}
                      {backtestResult.temporalHoldoutMetrics.preCutoffHitRate !== null
                        ? `${(backtestResult.temporalHoldoutMetrics.preCutoffHitRate * 100).toFixed(1)}%`
                        : '—'}{' '}
                      vs{' '}
                      {backtestResult.temporalHoldoutMetrics.preCutoffControlFpr !== null
                        ? `${(backtestResult.temporalHoldoutMetrics.preCutoffControlFpr * 100).toFixed(1)}%`
                        : '—'}{' '}
                      · Post (n={backtestResult.temporalHoldoutMetrics.postCutoffCases}):{' '}
                      {backtestResult.temporalHoldoutMetrics.postCutoffHitRate !== null
                        ? `${(backtestResult.temporalHoldoutMetrics.postCutoffHitRate * 100).toFixed(1)}%`
                        : '—'}{' '}
                      vs{' '}
                      {backtestResult.temporalHoldoutMetrics.postCutoffControlFpr !== null
                        ? `${(backtestResult.temporalHoldoutMetrics.postCutoffControlFpr * 100).toFixed(1)}%`
                        : '—'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2x2 Confusion Matrix + Key Empirical Metrics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="border border-[var(--border-subtle)]">
                <div className="px-4 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)]">
                  2×2 Contingency Matrix (Positive vs. Negative Controls)
                </div>
                <table className="w-full text-center border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border-faint)] text-[var(--text-muted)]">
                      <th className="py-2 px-3 text-left">Cohort</th>
                      <th className="py-2 px-3">Rule Fired</th>
                      <th className="py-2 px-3">Not Fired</th>
                      <th className="py-2 px-3">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    <tr>
                      <td className="py-2.5 px-3 text-left font-sans font-semibold text-[var(--tone-positive)]">
                        Positive (Event Occurred)
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[var(--tone-positive)]">
                        TP = {backtestResult.confusionMatrix.tp}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--text-muted)]">
                        FN = {backtestResult.confusionMatrix.fn}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--text-primary)]">{backtestResult.positiveCount}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 text-left font-sans font-semibold text-[var(--tone-danger)]">
                        Negative Control (No Event)
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[var(--tone-danger)]">
                        FP = {backtestResult.confusionMatrix.fp}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--tone-positive)]">
                        TN = {backtestResult.confusionMatrix.tn}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--text-primary)]">{backtestResult.controlCount}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono tabular-nums">
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] text-[var(--text-muted)]">POSITIVE HIT RATE</div>
                  <div className="text-lg font-semibold text-[var(--tone-positive)] mt-0.5">
                    {(backtestResult.metrics.positiveHitRate * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] text-[var(--text-muted)]">CONTROL FP RATE</div>
                  <div className="text-lg font-semibold text-[var(--tone-danger)] mt-0.5">
                    {(backtestResult.metrics.controlFalsePositiveRate * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] text-[var(--text-muted)]">SPECIFICITY</div>
                  <div className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                    {(backtestResult.metrics.specificity * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] text-[var(--text-muted)]">PRECISION (PPV)</div>
                  <div className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                    {(backtestResult.metrics.precision * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] text-[var(--text-muted)]">LIFT VS CONTROL</div>
                  <div className="text-lg font-semibold text-[var(--accent-primary)] mt-0.5">
                    {backtestResult.metrics.liftRatio !== null
                      ? `${backtestResult.metrics.liftRatio.toFixed(2)}×`
                      : '∞'}
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[10px] text-[var(--text-muted)]">ODDS RATIO</div>
                  <div className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                    {backtestResult.metrics.oddsRatio !== null
                      ? backtestResult.metrics.oddsRatio.toFixed(2)
                      : '—'}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Per-Chart Audit Table */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Per-Chart Evaluation Audit ({backtestResult.totalCases} Charts)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-4">Chart</th>
                    <th className="py-2.5 px-3">Cohort</th>
                    <th className="py-2.5 px-3">Lagna / Moon</th>
                    <th className="py-2.5 px-3">Outcome</th>
                    <th className="py-2.5 px-4">Astronomical Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {backtestResult.cases.map((c) => {
                    const outcomeLabel =
                      c.cohort === 'positive'
                        ? c.fired
                          ? 'True Positive (Hit)'
                          : 'False Negative (Miss)'
                        : c.fired
                          ? 'False Positive (Control Hit)'
                          : 'True Negative (Clean Control)';
                    const outcomeColor =
                      (c.cohort === 'positive' && c.fired) ||
                      (c.cohort === 'negative_control' && !c.fired)
                        ? 'text-[var(--tone-positive)]'
                        : 'text-[var(--tone-danger)]';
                    return (
                      <tr key={c.caseId} className="hover:bg-[var(--bg-elevated)]">
                        <td className="py-2 px-4 font-medium text-[var(--text-primary)]">{c.label}</td>
                        <td
                          className={`py-2 px-3 font-mono whitespace-nowrap ${
                            c.cohort === 'positive' ? 'text-[var(--tone-positive)]' : 'text-[var(--tone-danger)]'
                          }`}
                        >
                          {c.cohort === 'positive' ? 'Positive' : 'Negative Control'}
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap text-[var(--text-muted)]">
                          {c.lagnaSign} · {c.moonSign}
                        </td>
                        <td className={`py-2 px-3 font-semibold whitespace-nowrap ${outcomeColor}`}>
                          {outcomeLabel}
                        </td>
                        <td className="py-2 px-4 font-mono text-[11px] text-[var(--text-muted)]">
                          {[...c.matchedPredicates, ...c.failedPredicates].join(' · ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Multi-Rule Benjamini-Hochberg FDR Comparison Table */}
          {batchResults && batchResults.length > 1 && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    Multi-Rule Benjamini–Hochberg FDR Summary ({batchResults.length} Rules Tested)
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Multiple-testing adjusted q-values across all tested rules (strict significance: q &lt; 0.05). Click any row to inspect its full 2×2 matrix.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">Rule</th>
                      <th className="py-2.5 px-3 text-right">Pos Hit</th>
                      <th className="py-2.5 px-3 text-right">Ctrl FP</th>
                      <th className="py-2.5 px-3 text-right">Lift</th>
                      <th className="py-2.5 px-3 text-right">Raw p</th>
                      <th className="py-2.5 px-3 text-right">BH-FDR q</th>
                      <th className="py-2.5 px-3">Holdout</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-faint)]">
                    {batchResults.map((row) => (
                      <tr
                        key={row.ruleId}
                        onClick={() => setBacktestResult(row)}
                        className={`cursor-pointer transition-colors ${
                          backtestResult.ruleId === row.ruleId
                            ? 'bg-[var(--accent-wash)]'
                            : 'hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-medium text-[var(--text-primary)]">
                          {row.ruleTitle}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--tone-positive)]">
                          {(row.metrics.positiveHitRate * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--tone-danger)]">
                          {(row.metrics.controlFalsePositiveRate * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--accent-primary)]">
                          {row.metrics.liftRatio !== null ? `${row.metrics.liftRatio.toFixed(2)}×` : '∞'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {row.metrics.fishersExactTwoTailedP.toFixed(4)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                            row.metrics.isSignificantAtFdr05
                              ? 'text-[var(--tone-positive)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {typeof row.metrics.bhFdrQValue === 'number'
                            ? row.metrics.bhFdrQValue.toFixed(4)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-muted)]">
                          {row.holdoutMetrics
                            ? `${(row.holdoutMetrics.positiveHitRate * 100).toFixed(0)}% vs ${(row.holdoutMetrics.controlFalsePositiveRate * 100).toFixed(0)}%`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-[11px] font-medium text-[var(--text-primary)]">
                          {row.metrics.isSignificantAtFdr05
                            ? 'FDR < 0.05'
                            : row.powerStatus === 'Underpowered (< 20 per arm)'
                              ? 'Underpowered'
                              : 'Not significant'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
