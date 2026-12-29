import React from 'react';
import { Lock, Unlock, Trash2, X, Plus, Check, Map } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import type { User } from 'firebase/auth';
import type {
  AyanamsaId,
  CalculationConfig,
  ChartProfilePlaintext,
  ChartStyle,
  DashaYearMode,
  GulikaMode,
  HouseSystemId,
  KpAyanamsaVariant,
  NodeMode,
  VargaVariant,
} from '../shared/types';
import { DARK_THEMES, type DarkThemeId } from '../theme/themes';
import { useModalA11y } from '../utils/useModalA11y';
import { useI18n } from '../i18n/I18nContext';

interface ProfileSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTheme: DarkThemeId;
  onChangeTheme: (theme: DarkThemeId) => void;
  allCharts: ChartProfilePlaintext[];
  activeChartId: string;
  onSelectChart: (chartId: string) => void;
  onDeleteChart: (chartId: string) => void;
  onOpenNewChart: () => void;
  chartStyle: ChartStyle;
  onChangeChartStyle: (style: ChartStyle) => void;
  config: CalculationConfig;
  onChangeConfig: (updater: (prev: CalculationConfig) => CalculationConfig) => void;
  authReady: boolean;
  user: User | null;
  vaultUnlocked: boolean;
  syncNotice: string | null;
  onOpenVaultDrawer: () => void;
  onOpenRoadmap?: () => void;
}

export function ProfileSettingsDrawer({
  open,
  onClose,
  activeTheme,
  onChangeTheme,
  allCharts,
  activeChartId,
  onSelectChart,
  onDeleteChart,
  onOpenNewChart,
  chartStyle,
  onChangeChartStyle,
  config,
  onChangeConfig,
  authReady,
  user,
  vaultUnlocked,
  syncNotice,
  onOpenVaultDrawer,
  onOpenRoadmap,
}: ProfileSettingsDrawerProps) {
  const drawerRef = useModalA11y(open, onClose);
  const { t } = useI18n();

  if (!open) return null;

  const personalCharts = allCharts.filter((c) => !c.isReferenceDemo);
  const demoCharts = allCharts.filter((c) => c.isReferenceDemo);

  const applyPreset = (preset: 'parashari' | 'kp' | 'jaimini') => {
    if (preset === 'parashari') {
      onChangeConfig((prev) => ({
        ...prev,
        ayanamsa: 'lahiri',
        houseSystem: 'whole_sign',
        nodeMode: 'true',
        dashaYearMode: 'solar_365_2425',
      }));
    } else if (preset === 'kp') {
      onChangeConfig((prev) => ({
        ...prev,
        ayanamsa: 'kp',
        houseSystem: 'placidus',
        nodeMode: 'true',
      }));
    } else {
      onChangeConfig((prev) => ({
        ...prev,
        ayanamsa: 'true_chitrapaksha',
        houseSystem: 'whole_sign',
        nodeMode: 'true',
      }));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Chart profiles and calculation settings"
      onClick={onClose}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="w-full max-w-[400px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)] leading-tight">
              {t.common.profilesAndSettings}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Switch theme, birth charts, or ephemeris parameters
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profiles and settings"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
          {/* Color Theme Selector (Midnight Celestial, Vedic Manuscript, Obsidian Earth) */}
          <section
            aria-labelledby="drawer-theme-heading"
            className="space-y-3"
          >
            <h3
              id="drawer-theme-heading"
              className="font-display text-xl font-semibold text-[var(--text-primary)]"
            >
              {t.common.colorAtmosphere}
            </h3>
            <div className="space-y-2">
              {DARK_THEMES.map((theme) => {
                const selected = activeTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onChangeTheme(theme.id)}
                    aria-pressed={selected}
                    className={`w-full text-left rounded-xl border px-3.5 py-3 transition-colors flex items-center justify-between gap-3 ${
                      selected
                        ? 'bg-[var(--bg-subtle)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)]/60 border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <span>{theme.name}</span>
                        {selected && (
                          <Check
                            className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                        {theme.tagline}
                      </div>
                    </div>

                    {/* 60-30-10 Swatch Triad */}
                    <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span
                        className="w-4 h-4 rounded-full border border-white/15"
                        style={{ backgroundColor: theme.swatches.canvas }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-white/15"
                        style={{ backgroundColor: theme.swatches.surface }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-white/15"
                        style={{ backgroundColor: theme.swatches.accent }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Saved & Reference Charts */}
          <section
            aria-labelledby="drawer-charts-heading"
            className="pt-6 border-t border-[var(--border-subtle)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3
                id="drawer-charts-heading"
                className="font-display text-xl font-semibold text-[var(--text-primary)]"
              >
                Saved Charts
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNewChart();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Chart
              </button>
            </div>

            {/* Your Personal Charts */}
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                Your Charts ({personalCharts.length})
              </div>
              {personalCharts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-3.5 py-3 text-xs text-[var(--text-muted)]">
                  No personal charts saved yet. Click &ldquo;Add Chart&rdquo; to create your own
                  birth profile.
                </div>
              ) : (
                personalCharts.map((c) => {
                  const isActive = c.id === activeChartId;
                  return (
                    <div
                      key={c.id}
                      className={`rounded-xl border transition-colors flex items-start justify-between gap-1 ${
                        isActive
                          ? 'bg-[var(--bg-subtle)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)]/50 border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectChart(c.id);
                          onClose();
                        }}
                        className="flex-1 text-left px-3.5 py-3 min-w-0"
                      >
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {c.displayName}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5 truncate">
                          {c.birthDate} {c.isBirthTimeUnknown ? '(Time unknown)' : c.birthTime.slice(0, 5)} · {c.placeName}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-1">
                          {c.isSelf ? 'Self · Private' : 'Third-party · Consent recorded'}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete chart ${c.displayName}`}
                        onClick={() => onDeleteChart(c.id)}
                        className="p-3 text-[var(--text-muted)] hover:text-[var(--tone-danger)] shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Demo / Reference Charts */}
            <div className="space-y-2 pt-2">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                Demo Charts ({demoCharts.length})
              </div>
              {demoCharts.map((c) => {
                const isActive = c.id === activeChartId;
                return (
                  <div
                    key={c.id}
                    className={`rounded-xl border transition-colors flex items-start justify-between gap-1 ${
                      isActive
                        ? 'bg-[var(--bg-subtle)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)]/50 border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChart(c.id);
                        onClose();
                      }}
                      className="flex-1 text-left px-3.5 py-2.5 min-w-0"
                    >
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {c.displayName}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5 truncate">
                        {c.birthDate} {c.birthTime.slice(0, 5)} · {c.placeName}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Demo reference benchmark
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Calculation Settings */}
          <section
            aria-labelledby="drawer-settings-heading"
            className="pt-6 border-t border-[var(--border-subtle)] space-y-4"
          >
            <div className="space-y-2">
              <h3
                id="drawer-settings-heading"
                className="font-display text-xl font-semibold text-[var(--text-primary)]"
              >
                Calculation Parameters
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                One-click tradition presets (saved automatically per personal chart):
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('parashari')}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                    config.ayanamsa === 'lahiri' && config.houseSystem === 'whole_sign'
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-border)] text-[var(--accent-primary)] font-semibold'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Parashari
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('kp')}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                    config.ayanamsa === 'kp' && config.houseSystem === 'placidus'
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-border)] text-[var(--accent-primary)] font-semibold'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  KP System
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('jaimini')}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                    config.ayanamsa === 'true_chitrapaksha' && config.houseSystem === 'whole_sign'
                      ? 'bg-[var(--accent-wash)] border-[var(--accent-border)] text-[var(--accent-primary)] font-semibold'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Jaimini
                </button>
              </div>
            </div>

            {/* Chart Style Segmented Switch */}
            <div>
              <div className="text-xs font-medium text-[var(--text-muted)] mb-1.5">
                Chart Layout
              </div>
              <div className="grid grid-cols-2 bg-[var(--bg-subtle)] p-1 rounded-xl border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onChangeChartStyle('north')}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    chartStyle === 'north'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  North Indian
                </button>
                <button
                  type="button"
                  onClick={() => onChangeChartStyle('south')}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    chartStyle === 'south'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  South Indian
                </button>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-muted)]">Ayanamsa</span>
              <select
                value={config.ayanamsa}
                onChange={(e) =>
                  onChangeConfig((prev) => ({ ...prev, ayanamsa: e.target.value as AyanamsaId }))
                }
                className="mt-1.5 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="lahiri">Lahiri (Chitrapaksha)</option>
                <option value="true_chitrapaksha">True Chitrapaksha (Spica 180°)</option>
                <option value="raman">B.V. Raman</option>
                <option value="kp">Krishnamurti (KP)</option>
                <option value="fagan_bradley">Fagan-Bradley</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                KP Ayanamsa Variant
              </span>
              <select
                value={config.kpAyanamsaVariant ?? 'kp_old'}
                onChange={(e) =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    kpAyanamsaVariant: e.target.value as KpAyanamsaVariant,
                  }))
                }
                className="mt-1.5 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="kp_old">KP Old (Krishnamurti Original)</option>
                <option value="kp_new">KP New (NKPA / VP291)</option>
              </select>
              <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
                Applies to Placidus cusp sub-lords, KP Milestones, Dasha &amp; BTR calculations.
              </span>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--text-muted)]">House System</span>
              <select
                value={config.houseSystem}
                onChange={(e) =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    houseSystem: e.target.value as HouseSystemId,
                  }))
                }
                className="mt-1.5 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="whole_sign">Whole Sign + Bhava Chalit</option>
                <option value="equal">Equal House (Midpoints)</option>
                <option value="sripati">Sripati (Porphyry Midpoints)</option>
                <option value="placidus">Placidus (Cusp Starts)</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[var(--text-muted)]">Lunar Nodes</span>
                <select
                  value={config.nodeMode}
                  onChange={(e) =>
                    onChangeConfig((prev) => ({ ...prev, nodeMode: e.target.value as NodeMode }))
                  }
                  className="mt-1.5 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="true">True Node</option>
                  <option value="mean">Mean Node</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-muted)]">Dasha Year</span>
                <select
                  value={config.dashaYearMode}
                  onChange={(e) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      dashaYearMode: e.target.value as DashaYearMode,
                    }))
                  }
                  className="mt-1.5 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="solar_365_2425">365.24d Solar</option>
                  <option value="savana_360">360d Savana</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[var(--text-muted)]">Gulika / Mandi</span>
                <select
                  value={config.gulikaMode ?? 'separate_start_middle'}
                  onChange={(e) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      gulikaMode: e.target.value as GulikaMode,
                    }))
                  }
                  className="mt-1.5 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="separate_start_middle">Separate (UK)</option>
                  <option value="identical_start">Identical (BPHS)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-muted)]">D-2 / D-3 Rule</span>
                <select
                  value={config.vargaVariant ?? 'bphs_standard'}
                  onChange={(e) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      vargaVariant: e.target.value as VargaVariant,
                    }))
                  }
                  className="mt-1.5 w-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="bphs_standard">BPHS Standard</option>
                  <option value="parivritti_jagannatha">Parivritti / JH</option>
                </select>
              </label>
            </div>
          </section>

          {/* Encrypted Cloud Vault */}
          <section className="pt-6 border-t border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Encrypted Cloud Vault
              </h3>
              {vaultUnlocked ? (
                <Unlock className="w-4 h-4 text-[var(--tone-positive)]" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {!authReady
                ? 'Checking cloud sync status...'
                : user
                  ? vaultUnlocked
                    ? `Synced as ${user.email} · AES-256-GCM unlocked`
                    : `Signed in as ${user.email} · Enter passphrase to sync`
                  : 'Working locally on this device. Sign in to enable private end-to-end encrypted sync.'}
            </p>
            {syncNotice && <p className="text-xs text-[var(--tone-positive)]">{syncNotice}</p>}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenVaultDrawer();
              }}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-medium border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-ink)] transition-colors"
            >
              {user
                ? vaultUnlocked
                  ? 'Manage Encrypted Vault'
                  : 'Unlock Cloud Vault'
                : 'Sign In & Sync Privately'}
            </button>
          </section>

          {/* Install App (PWA) & Quiet Roadmap Link */}
          <section className="pt-6 border-t border-[var(--border-subtle)] space-y-3">
            <PWAInstallButton variant="card" />
            {onOpenRoadmap && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRoadmap();
                }}
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Map className="w-3.5 h-3.5 text-[var(--accent-secondary)]" aria-hidden="true" />
                  Development Roadmap &amp; Changelog
                </span>
                <span aria-hidden="true">→</span>
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
