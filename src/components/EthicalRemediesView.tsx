import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { SynthesisRemediesPlan } from '../shared/types';
import { useExperienceMode } from '../utils/experienceMode';

interface EthicalRemediesViewProps {
  plan: SynthesisRemediesPlan;
  lagnaSignName: string;
  domainLabel: string;
  chartId?: string;
}

function storageKeyForChecklist(chartId: string | undefined, lagnaSignName: string): string {
  return `siddhanta_remedies_checked_${chartId ?? lagnaSignName}`;
}

export const EthicalRemediesView: React.FC<EthicalRemediesViewProps> = ({
  plan,
  lagnaSignName,
  domainLabel,
  chartId,
}) => {
  const { isPro } = useExperienceMode();
  const allDeities = [plan.ishtaDevata, ...plan.supportingDeities];
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(storageKeyForChecklist(chartId, lagnaSignName));
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKeyForChecklist(chartId, lagnaSignName));
      setCheckedMap(raw ? (JSON.parse(raw) as Record<string, boolean>) : {});
    } catch {
      setCheckedMap({});
    }
  }, [chartId, lagnaSignName]);

  function togglePracticed(id: string) {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(storageKeyForChecklist(chartId, lagnaSignName), JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  async function handleCopyMantra(text: string, idx: number) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  const practicedCount = plan.rankedRemedies.filter((r) => Boolean(checkedMap[r.id])).length;

  return (
    <div className="space-y-6">
      {/* Zero-Fear Ethical Guarantee */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            Ethical Remedies &amp; Devotional Guidance
          </h3>
          <span className="text-xs font-mono text-[var(--tone-positive)]">
            Free &amp; Low-Cost First · Zero Fear-Based Selling
          </span>
        </div>
        <p className="text-sm text-[var(--text-primary)]/85 leading-relaxed">
          {plan.antiExploitationPledge}
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          Tailored for{' '}
          <span className="font-semibold text-[var(--text-primary)]">{lagnaSignName} Lagna</span> ·
          Query focus:{' '}
          <span className="font-semibold text-[var(--text-primary)]">{domainLabel}</span> ·{' '}
          {plan.medicalSafetyNote}
        </p>
      </section>

      {/* Tier 1 Spotlight: Ishta Devata & Supporting Deities */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Deity Worship &amp; Sacred Mantras (Free · Tier 1)
          </h4>
          {isPro && (
            <span className="text-xs text-[var(--text-muted)]">
              Jaimini Upadesha Sutras 1.2.72–79 · BPHS Vol. 2 Ch. 84
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-faint)]">
          {allDeities.map((d, idx) => (
            <div key={`${d.role}-${d.planetBasis}-${idx}`} className="p-5 space-y-2.5">
              <div className="text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--accent-primary)]">{d.role}</span> · Basis:{' '}
                <span className="font-mono text-[var(--text-primary)]">{d.planetBasis}</span>
              </div>
              <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {d.deity}
              </div>
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-[var(--accent-primary)]">
                    {d.mantraTransliteration}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyMantra(d.mantraTransliteration, idx)}
                    aria-label={`Copy mantra for ${d.deity}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="w-3 h-3 text-[var(--tone-positive)]" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <div className="text-xs text-[var(--text-muted)] italic">{d.meaning}</div>
              </div>
              <p className="text-xs text-[var(--text-primary)]/85 leading-relaxed">
                {d.derivationRule}
              </p>
              <p className="text-xs text-[var(--text-muted)]">{d.practiceProtocol}</p>
              {isPro && (
                <div className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-faint)]">
                  Source: {d.citation}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Strictly Ranked Remedies (Tier 1 Free -> Tier 5 Optional) with local practice checklist */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Ranked Remedial Roadmap (Free → Low Cost → Strictly Optional)
          </h4>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {practicedCount} / {plan.rankedRemedies.length} tracked
          </span>
        </div>
        <div className="divide-y divide-[var(--border-faint)]">
          {plan.rankedRemedies.map((rem) => {
            const checked = Boolean(checkedMap[rem.id]);
            return (
              <div
                key={rem.id}
                className={`p-5 space-y-2 transition-colors ${checked ? 'bg-[var(--bg-subtle)]/50' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      aria-pressed={checked}
                      aria-label={checked ? `Unmark ${rem.title}` : `Track ${rem.title}`}
                      onClick={() => togglePracticed(rem.id)}
                      className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[var(--tone-positive)] border-[var(--tone-positive)] text-white'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    </button>
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs text-[var(--text-muted)]">
                        <span className="font-mono font-semibold text-[var(--accent-primary)]">
                          {rem.tierLabel}
                        </span>{' '}
                        · Planet:{' '}
                        <span className="font-mono text-[var(--text-primary)]">
                          {rem.planetBasis}
                        </span>{' '}
                        · {rem.category}
                      </div>
                      <h5 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                        {rem.title}
                      </h5>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-mono font-semibold shrink-0 ${
                      rem.costTier === 'Free'
                        ? 'text-[var(--tone-positive)]'
                        : rem.costTier === 'Low Cost'
                          ? 'text-[var(--accent-primary)]'
                          : 'text-[var(--tone-warning)]'
                    }`}
                  >
                    {rem.costTier}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed pl-8">
                  {rem.action}
                </p>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed pl-8">
                  {rem.rationale}
                </p>
                {rem.safetyNote && (
                  <div className="ml-8 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)]/90">
                    <span className="font-semibold text-[var(--tone-warning)]">Safety Note:</span>{' '}
                    {rem.safetyNote}
                  </div>
                )}
                {isPro && (
                  <div className="pl-8 text-[11px] text-[var(--text-muted)]">
                    Citation: {rem.citation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Tier 5: BPHS Ch. 34 Gemstone Safety Filter & Contraindications */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Gemstone (Ratna) Safety Screening — {lagnaSignName} Lagna
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Strictly optional reference. Classical BPHS Vol. 1 Ch. 34 rule: only Lagna/Trikona
              benefics or Yogakarakas are ever optional candidates; functional malefics, Marakas,
              and shadow nodes (Rahu &amp; Ketu) are pacified via free Mantra and Charity (Dana).
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)]">Tier 5 · Never Required</span>
        </div>
        <div className="md:hidden px-3 pt-2 text-[10px] font-mono text-[var(--text-muted)]">
          Swipe table →
        </div>
        <div className="overflow-x-auto sticky-first-col">
          <table className="w-full table-fixed min-w-[720px] text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-3 w-[16%]">Planet &amp; Stone</th>
                <th className="py-2.5 px-3 w-[16%]">BPHS Ch. 34 Role</th>
                <th className="py-2.5 px-3 w-[14%]">Safety Verdict</th>
                <th className="py-2.5 px-3 w-[28%]">Rationale</th>
                <th className="py-2.5 px-3 w-[26%]">Preferred Free Practice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {plan.gemstoneSafety.map((row) => (
                <tr key={row.planet} className="hover:bg-[var(--bg-elevated)] align-top">
                  <td className="py-3 px-3">
                    <div className="font-semibold text-[var(--text-primary)]">{row.planet}</div>
                    <div className="text-[var(--text-muted)] leading-snug">
                      {row.gemstoneName} ({row.sanskritName})
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[var(--text-primary)] leading-snug">
                    {row.functionalNature}
                  </td>
                  <td className="py-3 px-3 leading-snug">
                    <span
                      className={`font-mono font-semibold ${
                        row.verdict === 'Optional Candidate'
                          ? 'text-[var(--tone-positive)]'
                          : row.verdict === 'Contraindicated'
                            ? 'text-[var(--tone-danger)]'
                            : 'text-[var(--tone-warning)]'
                      }`}
                    >
                      {row.verdict}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[var(--text-primary)]/85 leading-relaxed break-words">
                    {row.rationale}
                  </td>
                  <td className="py-3 px-3 text-[var(--text-muted)] leading-relaxed break-words">
                    {row.preferredFreeAlternative}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
