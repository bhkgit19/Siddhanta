import React from 'react';
import {
  Activity,
  Clock,
  Globe,
  Layers,
  Swords,
  Target,
} from 'lucide-react';
import type { AshtakavargaSpecializedTechniques } from '../shared/types';
import { GlossaryTerm } from './GlossaryTerm';

interface AshtakavargaSpecializedPanelProps {
  specialized: AshtakavargaSpecializedTechniques;
}

export const AshtakavargaSpecializedPanel: React.FC<AshtakavargaSpecializedPanelProps> = ({
  specialized,
}) => {
  const {
    microKakshyaTiming,
    karakaCounting,
    modalityQuads,
    modalityTotal,
    conjunctionFilter,
    pakaLagna,
    mediniLens,
  } = specialized;

  return (
    <div id="av-specialized" className="space-y-6 scroll-mt-32">
      <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-5 py-4 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-primary)]">
          <Target className="w-3.5 h-3.5" aria-hidden="true" />
          Rare &amp; Specialized Ashtakavarga Techniques
        </div>
        <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Micro-Kakshyas, Karaka Counting, Modality Quads, AV Marga, Graha-Yuddha, Paka Lagna &amp;
          Medini Lens
        </h3>
        <p className="text-xs text-[var(--text-body)] leading-relaxed">{specialized.note}</p>
      </div>

      {/* 1. Sun & Moon Micro-Kakshya Timing */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Sun &amp; Moon Micro-Kakshya Timing (Exact Day / Hour Flip Watch)
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Fine-tunes active dasha and Jupiter/Saturn windows using Sun (~3.75d/kakshya) and Moon
            (~6–7h/kakshya) boundary transitions.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {microKakshyaTiming.map((row) => (
            <article
              key={row.planet}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {row.planet} · {row.signName} {row.degreeInSign.toFixed(2)}°
                </span>
                <span
                  className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    row.flipType.startsWith('0 → 1') || row.flipType.startsWith('1 → 1')
                      ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                      : 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                  }`}
                >
                  {row.flipType}
                </span>
              </div>
              <div className="font-mono text-[10px] text-[var(--text-muted)]">
                Now: {row.kakshyaLord} ({row.currentBindu ? 1 : 0}) → Next: {row.nextKakshyaLord} (
                {row.nextBindu ? 1 : 0}) in {row.degToNextBoundary.toFixed(2)}° ({row.estTimeToNext})
              </div>
              <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{row.reading}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 2. BAV Event-Specific Karaka Counting */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Target className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Event-Specific Karaka Counting (BPHS — Counted from Karaka)
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Counts BAV bindus directly from each Karaka planet’s own natal sign × Sodhya Pinda.
            Relative care windows are supportive pacing prompts — never crisis or death predictions.
          </p>
        </div>

        <div className="space-y-2.5">
          {karakaCounting.map((row) => (
            <article
              key={row.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-1.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{row.label}</span>
                {row.liveMatchingTransits.length > 0 && (
                  <span className="rounded-lg border border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--tone-positive)]">
                    Active: {row.liveMatchingTransits.join(' · ')}
                  </span>
                )}
              </div>
              <div className="font-mono text-[10px] text-[var(--text-muted)]">
                {row.targetSignName} ({row.targetBindus} bindu) × Pinda {row.sodhyaPinda ?? '—'} ={' '}
                {row.product ?? '—'} → {row.triggerRashiSignName ?? '—'} /{' '}
                {row.triggerNakshatraName
                  ? `#${row.triggerNakshatraNumber} ${row.triggerNakshatraName}`
                  : '—'}
              </div>
              <p className="text-[11px] text-[var(--text-body)] leading-snug">{row.reading}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Alternate SAV Modality Quads (1-4-7-10 / 2-5-8-11 / 3-6-9-12) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Alternate SAV Modality Quads (Kendra · Panapara · Apoklima = {modalityTotal})
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Complements the Bandhuka/Sevaka/Poshaka/Ghataka triads above by comparing angular
            action, succedent fulfillment, and cadent karmic release.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {modalityQuads.map((q) => (
            <article
              key={q.id}
              className={`rounded-xl border p-4 space-y-1.5 text-xs ${
                q.rank === 1
                  ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {q.label}
                </span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">#{q.rank}/3</span>
              </div>
              <div className="font-mono tabular-nums text-xl font-semibold text-[var(--accent-primary)]">
                {q.savSum}{' '}
                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                  ({q.sharePct}%)
                </span>
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">{q.signs.join(', ')}</div>
              <p className="text-[11px] text-[var(--text-body)] leading-snug">{q.reading}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Ashtakavarga Marga merged into Sade Sati card above */}
      <div className="rounded-xl border border-[var(--border-faint)] bg-[var(--bg-subtle)] px-4 py-2.5 text-[11px] text-[var(--text-muted)]">
        <strong className="text-[var(--text-primary)]">Ashtakavarga Marga</strong> (Saturn + Moon
        joint <code className="font-mono">/16</code> buffer for Ashtama Shani, Ardhastama &amp;
        Sade Sati) is merged directly into the unified 5-phase card at{' '}
        <a href="#av-sade-sati" className="text-[var(--accent-primary)] underline underline-offset-2">
          Sade Sati &amp; Dik-SAV
        </a>{' '}
        above.
      </div>

      {/* 5. Graha-Yuddha & Combustion BAV Arbiter */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Swords className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Graha-Yuddha &amp; Combustion BAV Arbiter
          </h4>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            When planets are closely conjunct (≤8° natal, ≤5° live) or combust, the planet holding
            higher BAV in that sign tends to dominate transit expression.
          </p>
        </div>

        {conjunctionFilter.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No close planetary conjunctions or combustions detected in this chart (or live overlay).
          </p>
        ) : (
          <div className="space-y-2">
            {conjunctionFilter.map((row, idx) => (
              <article
                key={`${row.context}-${row.planetA}-${row.planetB}-${idx}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {row.planetA} ({row.bavA}/8) vs {row.planetB} ({row.bavB}/8) · {row.signName} (
                    {row.separationDeg.toFixed(1)}°)
                  </span>
                  <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    {row.dominantPlanet === 'Tie' ? 'Tie' : `Leads: ${row.dominantPlanet}`}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-snug">{row.reading}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 6. Paka Lagna — Lagna Lord Transit Through SAV */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div>
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <GlossaryTerm termKey="paka_lagna" label={`Paka Lagna — Lagna Lord (${pakaLagna.lagnaLord}) Transit Through SAV`} />
          </h4>
          <p className="text-xs text-[var(--text-body)] mt-0.5 leading-relaxed">
            {pakaLagna.summary}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 font-mono text-[10px]">
          {pakaLagna.signs.map((s) => (
            <div
              key={s.signIndex}
              className={`rounded-xl border p-2.5 space-y-0.5 ${
                s.isLiveTransit
                  ? 'border-[var(--accent-border)] bg-[var(--accent-wash)]'
                  : s.band === 'Peak Momentum'
                    ? 'border-[var(--tone-positive-border)] bg-[var(--tone-positive-bg)]'
                    : s.band === 'Conservation / Pacing'
                      ? 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]'
                      : 'border-[var(--border-faint)] bg-[var(--bg-subtle)]'
              }`}
            >
              <div className="font-sans font-semibold text-[var(--text-primary)] flex items-center justify-between gap-1">
                <span>{s.signName.slice(0, 3)}</span>
                <span className="text-[9px] font-mono text-[var(--text-muted)]">
                  H{s.houseFromLagna}
                </span>
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {s.savBindus} SAV
              </div>
              <div className="text-[9px] text-[var(--text-muted)]">BAV {s.lagnaLordBav}/8</div>
              {(s.isLiveTransit || s.isNatalPosition) && (
                <div className="text-[9px] font-sans font-semibold text-[var(--accent-primary)]">
                  {s.isLiveTransit ? 'Live Transit' : 'Natal'}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 7. Medini Jyotish (Mundane & Macro Cycle Lens) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Medini Jyotish — Macro Cycle &amp; Incorporation Lens
          </h4>
          {mediniLens.hasLiveTransits && (
            <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
              {mediniLens.macroBias}
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--text-body)] leading-relaxed">{mediniLens.summary}</p>
        <p className="text-[10px] text-[var(--tone-warning)] leading-relaxed">
          {mediniLens.disclaimer}
        </p>
      </section>
    </div>
  );
};
