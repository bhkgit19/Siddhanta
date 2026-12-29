import React from 'react';
import { MODULE_ROADMAP } from '../engine/roadmapData';

const DISPUTED_RULES = [
  {
    topic: 'Ayanamsa',
    defaultRule: 'Lahiri (Chitrapaksha, SE_SIDM_LAHIRI)',
    alternatives: 'True Chitrapaksha (Spica 180°), B.V. Raman, Krishnamurti (KP), Fagan-Bradley',
    status: 'User-selectable in Phase 1',
  },
  {
    topic: 'House System',
    defaultRule: 'Whole Sign Rashi + Bhava Chalit (Equal Midpoints)',
    alternatives: 'Equal House, Sripati (Porphyry Midpoints), Placidus (Cusp Starts)',
    status: 'User-selectable in Phase 1',
  },
  {
    topic: 'Lunar Nodes (Rahu / Ketu)',
    defaultRule: 'True Node (SE_TRUE_NODE)',
    alternatives: 'Mean Node (SE_MEAN_NODE) — preferred by several traditional Parashari & Jaimini lineages',
    status: 'User-selectable + discrepancy flagged in Phase 1',
  },
  {
    topic: 'Vimshottari Year Length',
    defaultRule: '365.2425-day Solar / Gregorian year',
    alternatives: '360-day Savana year, 360° Soura Sun progression',
    status: '365.2425 vs. 360 Savana selectable in Phase 1',
  },
  {
    topic: 'Chara Karakas & Arudha Exceptions',
    defaultRule: '7-Karaka scheme + BPHS Arudha exception',
    alternatives: '8-Karaka scheme (including Rahu) & literal Arudha count',
    status: 'User-selectable in Phase 3',
  },
  {
    topic: 'Gulika vs. Mandi & Divisional Variants',
    defaultRule: 'Distinct Gulika/Mandi; BPHS standard Vargas',
    alternatives: 'Identical Gulika/Mandi; Jagannatha/Somnath Hora/Drekkana/D-150 variants',
    status: 'Gulika/Mandi selectable in Phase 2',
  },
  {
    topic: 'Nadi & Bhrigu Oral Lineages',
    defaultRule: 'Explicit lineage badge on every rule (R.G. Rao BNN, Saptarishis BSP, Deva Keralam)',
    alternatives: 'Unattributed folk aphorisms vs. palm-leaf Dhruva / Chandra Kala Nadi verses',
    status: 'Lineage-tagged per rule in Phase 4',
  },
  {
    topic: 'Cross-System Conflict & Gemstones',
    defaultRule: 'Side-by-side Agreement vs. Conflict with explicit Mixed / Cannot be judged verdicts; Free remedies first; BPHS Ch. 34 Lagna benefic filter for optional gems',
    alternatives: 'Single-tradition verdicts or fear-driven remedial prescriptions',
    status: 'Enforced in Phase 5',
  },
  {
    topic: 'Vastu & Life-Safety Precedence',
    defaultRule: 'Fire egress, ventilation, daylight airflow, electrical-water separation, and load-bearing integrity unconditionally override Vastu; non-structural remedies strictly first',
    alternatives: 'Structural demolition or commercial pyramid/gadget prescriptions',
    status: 'Hard Override in Phase 6',
  },
  {
    topic: 'BTR Overfitting & Backtest Controls',
    defaultRule: 'Pre-run locked weight hashes, 8+ training & 8+ holdout events, Leave-One-Out checks, explicit Inconclusive thresholds, and Negative Control cohorts with Fisher’s Exact Test',
    alternatives: 'Post-hoc weight tuning, single-event rectification, or positive-only cherry-picked case studies',
    status: 'Enforced in Phase 7',
  },
];

export const RoadmapView: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5">
        <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
          Module Implementation Status
        </h2>
        <p className="text-sm text-[var(--text-muted)] mt-1 max-w-3xl leading-relaxed">
          Siddhanta follows a strict verification-first build discipline. Every module below is
          added one phase at a time and validated against reference charts. Unbuilt modules are
          explicitly marked <strong>Not implemented</strong>—never simulated with placeholder
          results.
        </p>

        <div className="mt-6 divide-y divide-[var(--border-faint)]">
          {MODULE_ROADMAP.map((mod) => {
            const implemented = mod.status === 'Implemented';
            return (
              <section key={mod.id} className="py-4 first:pt-2 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      {mod.phaseLabel} · {mod.category}
                    </span>
                    <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {mod.title}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-mono font-semibold ${
                      implemented ? 'text-[var(--tone-positive)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {mod.status}
                  </span>
                </div>

                <ul className="mt-2 space-y-1 text-xs text-[var(--text-primary)]/85 list-disc list-inside">
                  {mod.details.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>

                {mod.disputedRulesNote && (
                  <p className="mt-2 text-xs text-[var(--text-muted)] italic">
                    Disputed rules note: {mod.disputedRulesNote}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* Disputed Astrological Rules Register */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Disputed Astrological Rules Register
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Convention</th>
                <th className="py-2.5 px-3">Workbench Default</th>
                <th className="py-2.5 px-3">Alternative Traditions</th>
                <th className="py-2.5 px-4">Handling</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {DISPUTED_RULES.map((row) => (
                <tr key={row.topic} className="hover:bg-[var(--bg-elevated)]">
                  <td className="py-2.5 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {row.topic}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--text-primary)]">{row.defaultRule}</td>
                  <td className="py-2.5 px-3 text-[var(--text-muted)]">{row.alternatives}</td>
                  <td className="py-2.5 px-4 font-mono text-[var(--accent-primary)] whitespace-nowrap">
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
