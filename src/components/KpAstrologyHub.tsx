import React, { useState } from 'react';
import type {
  AyanamsaId,
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  JournalEntryPlaintext,
} from '../shared/types';
import {
  DEFAULT_ROUTE,
  formatRouteHash,
  type KpSubTab,
} from '../utils/urlRouting';
import { handleRovingTabKeyDown } from '../utils/tabA11y';
import { interceptNavClick } from '../utils/anchorNav';
import { KpPanel } from './KpPanel';
import { KpPredictionsPage } from './KpPredictionsPage';

interface KpAstrologyHubProps {
  activeChart: ChartProfilePlaintext;
  calcResult: CalculationResult;
  config: CalculationConfig;
  asOfDateIso: string;
  asOfTimeStr: string;
  observerTimezone: string;
  journalEntries: JournalEntryPlaintext[];
  subTab?: KpSubTab;
  onSubTabChange?: (next: KpSubTab) => void;
  onUpdateConfig: (patch: Partial<CalculationConfig>) => void;
  onCreateJournalEntry: (
    entry: Omit<JournalEntryPlaintext, 'id' | 'loggedAtIso' | 'status' | 'outcomeNotes'>,
  ) => Promise<void>;
}

const KP_TABS: Array<{ id: KpSubTab; label: string }> = [
  { id: 'milestones', label: 'KP Milestones' },
  { id: 'sub_subs', label: 'KP Sub-Lords & Sub-Subs' },
];

export const KpAstrologyHub: React.FC<KpAstrologyHubProps> = ({
  activeChart,
  calcResult,
  config,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  journalEntries,
  subTab: controlledSubTab,
  onSubTabChange,
  onUpdateConfig,
  onCreateJournalEntry,
}) => {
  const [localSubTab, setLocalSubTab] = useState<KpSubTab>('milestones');
  const subTab = controlledSubTab ?? localSubTab;
  const setSubTab = (next: KpSubTab) => {
    if (onSubTabChange) onSubTabChange(next);
    else setLocalSubTab(next);
  };

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="KP Astrology sections"
        onKeyDown={handleRovingTabKeyDown}
        className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]"
      >
        {KP_TABS.map((t) => {
          const active = subTab === t.id;
          return (
            <a
              key={t.id}
              id={`kp-tab-${t.id}`}
              href={formatRouteHash({
                ...DEFAULT_ROUTE,
                destination: 'kp',
                kpSubTab: t.id,
                chartId: activeChart.id,
              })}
              role="tab"
              aria-selected={active}
              aria-controls={`kp-panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={(e) => interceptNavClick(e, () => setSubTab(t.id))}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </a>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`kp-panel-${subTab}`}
        aria-labelledby={`kp-tab-${subTab}`}
        tabIndex={0}
        className="focus:outline-none space-y-6"
      >
      {subTab === 'milestones' && (
        <KpPredictionsPage
          activeChart={activeChart}
          calcResult={calcResult}
          config={config}
          asOfDateIso={asOfDateIso}
          asOfTimeStr={asOfTimeStr}
          observerTimezone={observerTimezone}
          journalEntries={journalEntries}
          onUpdateConfig={onUpdateConfig}
          onCreateJournalEntry={onCreateJournalEntry}
        />
      )}

      {subTab === 'sub_subs' && (
        <KpPanel
          kp={calcResult.phase3.kp}
          kpConsistency={calcResult.kpConsistency}
          activeChart={activeChart}
          config={config}
          onSwitchAyanamsa={(ayanamsa: AyanamsaId) => onUpdateConfig({ ayanamsa })}
          onApplyKpPreset={() =>
            onUpdateConfig({ ayanamsa: 'kp', houseSystem: 'placidus', nodeMode: 'true' })
          }
        />
      )}
      </div>
    </div>
  );
};
