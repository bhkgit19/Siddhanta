import React, { useState } from 'react';
import type {
  AscendantInfo,
  DashaJaiminiCharaAnalysis,
  JaiminiArgalaSummaryTarget,
  JaiminiResult,
} from '../shared/types';
import { SIGNS } from '../engine/parashari';
import type { JaiminiClassicalExtrasBundle } from '../engine/jaiminiClassicalExtras';
import type { JaiminiRegionalVariantId } from '../engine/jaiminiAdvancedTools';
import { JaiminiCollapsibleWindow } from './JaiminiCollapsibleWindow';

function getArgalaVerdictClass(verdict: JaiminiArgalaSummaryTarget['netVerdict']): string {
  switch (verdict) {
    case 'Unobstructed Support':
    case 'Net Supportive':
      return 'text-[#4ADE80]';
    case 'Obstructed':
      return 'text-[#F59E0B]';
    case 'Balanced':
      return 'text-[var(--accent-primary)]';
    default:
      return 'text-[var(--text-muted)]';
  }
}

/* =========================================================================
   TAB 2 — FOUNDATIONS (Each core Jaimini table rendered ONCE)
   ========================================================================= */
interface FoundationsTabProps {
  jaimini: JaiminiResult;
  extras: JaiminiClassicalExtrasBundle;
  openState: Record<string, boolean>;
  onToggle: (key: string) => void;
}

export const JaiminiFoundationsTab: React.FC<FoundationsTabProps> = ({
  jaimini,
  extras,
  openState,
  onToggle,
}) => {
  const alPada = jaimini.arudhaPadas.find((p) => p.code === 'AL') ?? jaimini.arudhaPadas[0];
  const ulPada = jaimini.arudhaPadas.find((p) => p.code === 'UL') ?? jaimini.arudhaPadas[11];
  const { kartariAndPravritti, devataMap, karakamshaTransit, classicalTools, advancedTools } = extras;
  const kartariSummary = kartariAndPravritti.kartari
    .map((k) => `${k.code}: ${k.verdict}`)
    .join(' · ');

  return (
    <div className="space-y-3">
      {/* 1. Chara Karakas Table */}
      <JaiminiCollapsibleWindow
        title={`Chara Karakas (${jaimini.charaKarakas.length}-Karaka Scheme)`}
        subtitle="Ranked by degree advancement within sign (Rahu reversed 30° − deg)"
        summaryBadge={`AK: ${jaimini.karakamsha.atmakaraka}`}
        badgeTone="accent"
        isOpen={Boolean(openState.karakas)}
        onToggle={() => onToggle('karakas')}
      >
        <div className="overflow-x-auto border border-[var(--border-faint)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Karaka</th>
                <th className="py-2.5 px-3">Planet</th>
                <th className="py-2.5 px-3 text-right">Effective Deg</th>
                <th className="py-2.5 px-3">D-1 Sign</th>
                <th className="py-2.5 px-3">D-9 Sign</th>
                <th className="py-2.5 px-4">Domain</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {jaimini.charaKarakas.map((ck) => (
                <tr
                  key={ck.code}
                  className={
                    ck.code === 'AK'
                      ? 'bg-[var(--tone-danger-bg)]'
                      : 'hover:bg-[var(--bg-elevated)]'
                  }
                >
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span className="font-mono font-semibold text-[var(--accent-primary)]">
                      {ck.code}
                    </span>{' '}
                    <span className="text-[var(--text-muted)]">{ck.title}</span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {ck.planet}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                    {ck.effectiveDegreeFormatted}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--text-primary)] whitespace-nowrap">
                    {ck.signName}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--text-primary)] whitespace-nowrap">
                    {ck.navamshaSignName}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--text-muted)]">
                    {ck.signification}
                    {ck.tieBreakNote && (
                      <div className="text-[11px] text-[#F59E0B] mt-0.5">{ck.tieBreakNote}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 2. Full 7-vs-8 Chara Karaka Tie-Shift Cascade */}
      <JaiminiCollapsibleWindow
        title="7-vs-8 Karaka Tie-Shift Cascade"
        subtitle="Side-by-side comparison of 7-Karaka vs. 8-Karaka promotion & Sthira substitution"
        summaryBadge={advancedTools.karakaTieCascade.hasTie ? 'Tie Detected' : 'No Tie'}
        badgeTone={advancedTools.karakaTieCascade.hasTie ? 'warning' : 'neutral'}
        isOpen={Boolean(openState.karakaTieCascade)}
        onToggle={() => onToggle('karakaTieCascade')}
      >
        <div className="space-y-3 text-xs">
          <p className="text-[11px] text-[var(--text-body)]">
            {advancedTools.karakaTieCascade.summary}
          </p>
          {advancedTools.karakaTieCascade.sthiraSubstitutions.length > 0 && (
            <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/30 p-2.5 space-y-1 text-[11px] text-[var(--text-body)]">
              {advancedTools.karakaTieCascade.sthiraSubstitutions.map((s) => (
                <div key={s}>{s}</div>
              ))}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-[var(--border-faint)] text-[var(--text-muted)]">
                  <th className="py-1.5 pr-3">Rank</th>
                  <th className="py-1.5 pr-3">7-Karaka</th>
                  <th className="py-1.5 pr-3">8-Karaka</th>
                  <th className="py-1.5 pr-3">Eff. Deg</th>
                  <th className="py-1.5">Cascade Note</th>
                </tr>
              </thead>
              <tbody>
                {advancedTools.karakaTieCascade.cascadeRows.map((row) => (
                  <tr
                    key={row.rank}
                    className={`border-b border-[var(--border-faint)] ${row.shifted ? 'bg-[var(--bg-subtle)]' : ''}`}
                  >
                    <td className="py-1.5 pr-3 font-mono text-[var(--text-muted)]">{row.rank}</td>
                    <td className="py-1.5 pr-3 font-mono text-[var(--text-primary)]">
                      {row.code7}: {row.planet7}
                    </td>
                    <td className="py-1.5 pr-3 font-mono text-[var(--accent-primary)]">
                      {row.code8}: {row.planet8}
                    </td>
                    <td className="py-1.5 pr-3 font-mono text-[var(--text-muted)]">
                      {row.degreeLabel}
                    </td>
                    <td className="py-1.5 text-[var(--text-body)]">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 3. Arudha Padas (AL, A2–A11 & UL) — Single canonical home incl. dual-lord notes */}
      <JaiminiCollapsibleWindow
        title="Arudha Padas (AL, A2–A11 & Upapada Lagna)"
        subtitle="Includes Scorpio (Mars/Ketu) and Aquarius (Saturn/Rahu) dual-lord strength resolution"
        summaryBadge={`AL ${alPada.padaSignName} · UL ${ulPada.padaSignName}`}
        badgeTone="accent"
        isOpen={Boolean(openState.arudhas)}
        onToggle={() => onToggle('arudhas')}
      >
        <div className="overflow-x-auto border border-[var(--border-faint)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Pada</th>
                <th className="py-2.5 px-3">House Sign</th>
                <th className="py-2.5 px-3">Selected Lord</th>
                <th className="py-2.5 px-3">Lord Sign (Dist)</th>
                <th className="py-2.5 px-3">Pada Sign</th>
                <th className="py-2.5 px-3">D-1 House</th>
                <th className="py-2.5 px-3">Occupants</th>
                <th className="py-2.5 px-4">Rule Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-faint)]">
              {jaimini.arudhaPadas.map((ap) => {
                const highlight = ap.code === 'AL' || ap.code === 'UL' || ap.code === 'A10';
                return (
                  <tr
                    key={ap.code}
                    className={highlight ? 'bg-[var(--bg-subtle)]' : 'hover:bg-[var(--bg-elevated)]'}
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-semibold text-[var(--accent-primary)]">
                        {ap.code}
                      </span>{' '}
                      <span className="text-[var(--text-muted)]">(H{ap.house})</span>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-primary)] whitespace-nowrap">
                      {ap.houseSignName}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {ap.lord}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {ap.lordSignName} ({ap.distanceSigns})
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[var(--tone-danger)] whitespace-nowrap">
                      {ap.padaSignName}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      H{ap.padaHouseFromLagna}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                      {ap.occupants.join(', ') || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-[var(--text-muted)] max-w-sm">
                      {ap.exceptionNote ? (
                        <span className="text-[var(--tone-warning)]">{ap.exceptionNote}</span>
                      ) : (
                        ap.lordSelectionNote
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 4. AL / UL Kartari, Pravritti (3rd/6th), A3 & A8 */}
      <JaiminiCollapsibleWindow
        title="AL / UL Kartari, Pravritti (3rd / 6th) & A3 / A8"
        subtitle="Flanking hemming around AL & UL plus initiative, rivalry, Vikrama & Mrityu Padas"
        summaryBadge={kartariSummary}
        badgeTone={
          kartariAndPravritti.kartari.some((k) => k.verdict === 'Papa Kartari')
            ? 'warning'
            : kartariAndPravritti.kartari.some((k) => k.verdict === 'Shubha Kartari')
              ? 'positive'
              : 'neutral'
        }
        isOpen={Boolean(openState.kartari)}
        onToggle={() => onToggle('kartari')}
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {kartariAndPravritti.kartari.map((k) => (
              <div
                key={k.code}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {k.code} Kartari ({k.signName})
                  </span>
                  <span
                    className={`font-mono text-[11px] ${
                      k.verdict === 'Shubha Kartari'
                        ? 'text-[#4ADE80]'
                        : k.verdict === 'Papa Kartari'
                          ? 'text-[#F59E0B]'
                          : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {k.verdict}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  12th ({k.leftSign}): {k.leftPlanets.join(', ') || 'Empty'} · 2nd ({k.rightSign}):{' '}
                  {k.rightPlanets.join(', ') || 'Empty'}
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                  {k.interpretation}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1">
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  3rd from AL · Pravritti ({kartariAndPravritti.thirdFromAl.signName})
                </span>
                <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                  {kartariAndPravritti.thirdFromAl.planets.join(', ') || 'Empty'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                {kartariAndPravritti.thirdFromAl.interpretation}
              </p>
            </div>
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1">
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  6th from AL · Rivalry ({kartariAndPravritti.sixthFromAl.signName})
                </span>
                <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                  {kartariAndPravritti.sixthFromAl.planets.join(', ') || 'Empty'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                {kartariAndPravritti.sixthFromAl.interpretation}
              </p>
            </div>
          </div>

          {(kartariAndPravritti.a3 || kartariAndPravritti.a8) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {kartariAndPravritti.a3 && (
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    A3 · Vikrama Pada ({kartariAndPravritti.a3.signName} · H
                    {kartariAndPravritti.a3.houseFromAl} from AL)
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {kartariAndPravritti.a3.note} Occupants:{' '}
                    {kartariAndPravritti.a3.occupants.join(', ') || 'None'}.
                  </p>
                </div>
              )}
              {kartariAndPravritti.a8 && (
                <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    A8 · Mrityu Pada ({kartariAndPravritti.a8.signName} · H
                    {kartariAndPravritti.a8.houseFromAl} from AL)
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {kartariAndPravritti.a8.note} Occupants:{' '}
                    {kartariAndPravritti.a8.occupants.join(', ') || 'None'}.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </JaiminiCollapsibleWindow>

      {/* 5. Divisional Arudhas (D-9 / D-10 / D-7) & UL Continuity Sequence */}
      <JaiminiCollapsibleWindow
        title="Divisional Arudhas (D-9 / D-10 / D-7) & UL Sequence"
        subtitle="Arudha Padas in Navamsha, Dashamsha & Saptamsha plus 2nd / 8th / 3rd from UL"
        summaryBadge={`3 Vargas · UL2: ${advancedTools.divisionalArudhas.ulSequence[0]?.nature ?? 'Mixed'}`}
        badgeTone={
          advancedTools.divisionalArudhas.ulSequence[0]?.nature === 'Supportive'
            ? 'positive'
            : advancedTools.divisionalArudhas.ulSequence[0]?.nature === 'Watchful'
              ? 'warning'
              : 'accent'
        }
        isOpen={Boolean(openState.divisionalArudhas)}
        onToggle={() => onToggle('divisionalArudhas')}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {advancedTools.divisionalArudhas.charts.map((vc) => (
              <div
                key={vc.varga}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-2"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{vc.title}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    Lagna: {vc.vargaLagnaSignName}
                  </span>
                </div>
                <div className="space-y-1">
                  {vc.keyPadas.map((kp) => (
                    <div
                      key={kp.code}
                      className="flex flex-wrap items-baseline justify-between gap-1 text-[11px] border-t border-[var(--border-faint)] pt-1"
                    >
                      <span className="font-mono text-[var(--text-primary)]">
                        {kp.code}{' '}
                        <span className="text-[var(--text-muted)] font-sans">({kp.label})</span>
                      </span>
                      <span className="font-mono text-[var(--accent-primary)]">
                        {kp.padaSignName} · H{kp.houseFromVargaLagna}
                        {kp.occupants.length > 0 ? ` · ${kp.occupants.join('/')}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-[var(--text-primary)]">
              Upapada (UL) Continuity Sequence (2nd, 8th &amp; 3rd from UL)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {advancedTools.divisionalArudhas.ulSequence.map((u) => (
                <div
                  key={u.houseFromUl}
                  className={`p-3 border space-y-1 ${
                    u.nature === 'Supportive'
                      ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                      : u.nature === 'Watchful'
                        ? 'bg-[#F59E0B]/10 border-[#F59E0B]/30'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                  }`}
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{u.label}</span>
                    <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                      {u.signName}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    Lord: {u.signLord} · {u.occupants.join(', ') || 'Empty'} · {u.nature}
                  </div>
                  <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                    {u.guidance}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 6. Unified Karakamsha, Swamsha, All 12 KL Houses & Devata Map (ONE place!) */}
      <JaiminiCollapsibleWindow
        title={`Karakamsha & Swamsha (D-9) · ${jaimini.karakamsha.karakamshaSignName}`}
        subtitle="AK/KL summary, live AK/KL transit activation, Ishta/Palana/Guru Devatas & all 12 KL houses"
        summaryBadge={
          karakamshaTransit
            ? `D-1 H${jaimini.karakamsha.karakamshaHouseInD1} · Transit ${karakamshaTransit.scoreDelta >= 0 ? '+' : ''}${karakamshaTransit.scoreDelta}`
            : `D-1 H${jaimini.karakamsha.karakamshaHouseInD1}`
        }
        badgeTone={karakamshaTransit?.hasStrongActivation ? 'positive' : 'accent'}
        isOpen={Boolean(openState.karakamsha)}
        onToggle={() => onToggle('karakamsha')}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Atmakaraka (AK)
              </div>
              <div className="mt-0.5 text-sm font-semibold text-[var(--tone-danger)]">
                {jaimini.karakamsha.atmakaraka}
              </div>
            </div>
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                D-9 Swamsha
              </div>
              <div className="mt-0.5 font-mono text-[var(--text-primary)]">
                {jaimini.karakamsha.planetsInKarakamshaD9.join(', ') || 'Empty'}
              </div>
            </div>
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                D-1 Occupants
              </div>
              <div className="mt-0.5 font-mono text-[var(--text-primary)]">
                {jaimini.karakamsha.planetsInKarakamshaD1.join(', ') || 'Empty'}
              </div>
            </div>
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                D-1 Rashi Aspectors
              </div>
              <div className="mt-0.5 font-mono text-[var(--text-primary)]">
                {jaimini.karakamsha.aspectingPlanetsD1.join(', ') || 'None'}
              </div>
            </div>
          </div>

          {karakamshaTransit && (
            <div
              className={`p-3 border space-y-1 ${
                karakamshaTransit.hasStrongActivation
                  ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  Live AK / KL Transit Activation
                </span>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    karakamshaTransit.scoreDelta > 0
                      ? 'text-[#4ADE80]'
                      : karakamshaTransit.scoreDelta < 0
                        ? 'text-[#F59E0B]'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  {karakamshaTransit.scoreDelta >= 0 ? '+' : ''}
                  {karakamshaTransit.scoreDelta}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                {karakamshaTransit.summary}
              </p>
              {karakamshaTransit.signals.length > 1 && (
                <div className="text-[11px] text-[var(--text-muted)]">
                  {karakamshaTransit.signals.join(' · ')}
                </div>
              )}
            </div>
          )}

          {devataMap.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {devataMap.map((item) => (
                <div
                  key={item.role}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
                >
                  <div className="font-semibold text-[var(--text-primary)]">{item.role}</div>
                  <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                    {item.d9SignName} · {item.guidePlanet}
                    {item.planetsD9.length > 0 ? ` (${item.planetsD9.join(', ')})` : ''}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">{item.reference}</div>
                  <p className="text-[11px] text-[var(--text-body)] leading-relaxed pt-0.5">
                    {item.deityLabel} — {item.theme}.
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-primary)]">
              All 12 Houses from Karakamsha (D-9 Swamsha)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {classicalTools.allKarakamshaHouses.map((h) => (
                <div
                  key={h.houseOffset}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-2.5 space-y-0.5"
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{h.label}</span>
                    <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                      {h.signName}
                      {h.planetsD9.length > 0 ? ` · ${h.planetsD9.join(', ')}` : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{h.theme}</p>
                </div>
              ))}
            </div>
          </div>

          {jaimini.karakamsha.significations.length > 0 && (
            <ul className="space-y-1 text-[11px] text-[var(--text-body)] leading-relaxed pt-1 border-t border-[var(--border-faint)]">
              {jaimini.karakamsha.significations.map((line, i) => (
                <li key={i} className="pl-3 border-l-2 border-[var(--accent-primary)]/40">
                  {line}
                </li>
              ))}
            </ul>
          )}
        </div>
      </JaiminiCollapsibleWindow>
    </div>
  );
};

/* =========================================================================
   TAB 3 — ARGALA & ASPECTS (All intervention, aspect & matrix tools ONCE)
   ========================================================================= */
interface ArgalaAspectsTabProps {
  jaimini: JaiminiResult;
  ascendant: AscendantInfo;
  extras: JaiminiClassicalExtrasBundle;
  periodAnalysis: DashaJaiminiCharaAnalysis | null;
  openState: Record<string, boolean>;
  onToggle: (key: string) => void;
}

export const JaiminiArgalaAspectsTab: React.FC<ArgalaAspectsTabProps> = ({
  jaimini,
  ascendant,
  extras,
  periodAnalysis,
  openState,
  onToggle,
}) => {
  const [argalaRefSign, setArgalaRefSign] = useState<number>(ascendant.signIndex);
  const alPada = jaimini.arudhaPadas.find((p) => p.code === 'AL') ?? jaimini.arudhaPadas[0];
  const ulPada = jaimini.arudhaPadas.find((p) => p.code === 'UL') ?? jaimini.arudhaPadas[11];
  const activeArgalaEntries = jaimini.argalaBySign[argalaRefSign] ?? [];
  const { extendedKarakaArgala } = extras.advancedTools;

  return (
    <div className="space-y-3">
      {/* 1. Active Period Argala Calculation Audit Matrix (migrated from Dashas page) */}
      {periodAnalysis?.argalaSummary && periodAnalysis.argalaSummary.length > 0 && (
        <JaiminiCollapsibleWindow
          title="Active Period Argala & Virodhargala Audit"
          subtitle="2nd/4th/11th/5th intervention vs. 12th/10th/3rd/9th obstruction on active MD, AD, AL, UL, KL & A10"
          summaryBadge={`${periodAnalysis.argalaSummary.length} targets`}
          badgeTone="accent"
          isOpen={Boolean(openState.periodArgalaAudit)}
          onToggle={() => onToggle('periodArgalaAudit')}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {periodAnalysis.argalaSummary.map((item) => (
                <div
                  key={item.targetLabel}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--border-faint)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {item.targetLabel}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-medium ${getArgalaVerdictClass(item.netVerdict)}`}
                    >
                      {item.netVerdict}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {item.summaryLine}
                  </p>
                  {item.entries && item.entries.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-[var(--border-faint)]/60">
                      {item.entries.map((entry) => {
                        const fmtOrd = (n: number) => (n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
                        return (
                          <div
                            key={`${item.targetLabel}-${entry.argalaHouseOffset}-${entry.argalaType}`}
                            className="flex flex-wrap items-baseline justify-between gap-2 text-[11px]"
                          >
                            <span className="text-[var(--text-body)]">
                              <span className="font-mono text-[var(--text-primary)]">
                                {fmtOrd(entry.argalaHouseOffset)} ({entry.argalaSignName})
                              </span>
                              :{' '}
                              {entry.argalaPlanets.length > 0
                                ? entry.argalaPlanets.join(', ')
                                : 'Empty'}
                              {entry.obstructionHouseOffset !== null && (
                                <>
                                  {' '}
                                  vs.{' '}
                                  <span className="font-mono text-[var(--text-muted)]">
                                    {fmtOrd(entry.obstructionHouseOffset)} (
                                    {entry.obstructionSignName})
                                  </span>
                                  :{' '}
                                  {entry.obstructionPlanets.length > 0
                                    ? entry.obstructionPlanets.join(', ')
                                    : 'Empty'}
                                </>
                              )}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--text-muted)]">
                              {entry.status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Source: {periodAnalysis.citation}
            </p>
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* 2. Interactive 12-Sign Argala Explorer */}
      <JaiminiCollapsibleWindow
        title="Interactive Argala Explorer (Any Sign)"
        subtitle="Inspect Shubha/Papa weighted Argala & Virodhargala from Lagna, AL, KL, UL or any sign"
        summaryBadge={`Ref: ${SIGNS[argalaRefSign].english}`}
        badgeTone="neutral"
        isOpen={Boolean(openState.argalaExplorer)}
        onToggle={() => onToggle('argalaExplorer')}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]">
              {[
                { label: `Lagna (${ascendant.signName})`, sign: ascendant.signIndex },
                { label: `AL (${alPada.padaSignName})`, sign: alPada.padaSignIndex },
                {
                  label: `KL (${jaimini.karakamsha.karakamshaSignName})`,
                  sign: jaimini.karakamsha.karakamshaSignIndex,
                },
                { label: `UL (${ulPada.padaSignName})`, sign: ulPada.padaSignIndex },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setArgalaRefSign(preset.sign)}
                  className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    argalaRefSign === preset.sign
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <select
              aria-label="Argala reference sign"
              value={argalaRefSign}
              onChange={(e) => setArgalaRefSign(Number(e.target.value))}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              {SIGNS.map((s) => (
                <option key={s.index} value={s.index}>
                  Ref: {s.english} ({s.sanskrit})
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Argala House / Planets</th>
                  <th className="py-2.5 px-3">Virodhargala / Planets</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Evaluation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)]">
                {activeArgalaEntries.map((row) => (
                  <tr key={row.label} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2.5 px-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {row.argalaType}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-mono text-[var(--accent-primary)]">
                        +{row.argalaHouseOffset} ({row.argalaSignName})
                      </span>
                      <div className="text-[var(--text-primary)] font-medium mt-0.5">
                        {row.argalaPlanets.join(', ') || 'Empty'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.obstructionHouseOffset ? (
                        <>
                          <span className="font-mono text-[var(--text-muted)]">
                            +{row.obstructionHouseOffset} ({row.obstructionSignName})
                          </span>
                          <div className="text-[var(--text-muted)] mt-0.5">
                            {row.obstructionPlanets.join(', ') || 'Empty'}
                          </div>
                        </>
                      ) : (
                        <span className="text-[var(--text-muted)]">None (3+ malefics)</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-mono text-[11px] text-[var(--text-primary)]">
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-muted)]">{row.verdictNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 3. Divisional Argala (D-9 / D-10), Karaka Swamshas & Arudha Drishti Matrix */}
      <JaiminiCollapsibleWindow
        title="Divisional Argala, Karaka Swamshas & Arudha Drishti Matrix"
        subtitle="D-9/D-10 Argala weights, AmK/DK/PK D-9 mini-lagnas, and pairwise Arudha Rashi Drishti"
        summaryBadge={`${extendedKarakaArgala.arudhaDrishtiMatrix.length} Arudha links · 3 Swamshas`}
        badgeTone="neutral"
        isOpen={Boolean(openState.extendedKarakaArgala)}
        onToggle={() => onToggle('extendedKarakaArgala')}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {extendedKarakaArgala.divisionalArgala.map((da) => (
              <div
                key={`${da.varga}-${da.targetLabel}`}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{da.targetLabel}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {da.netWeight >= 0 ? '+' : ''}
                    {da.netWeight}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  {da.signName} · {da.dominantNature}
                </div>
                <div className="text-[11px] text-[var(--text-body)]">
                  {da.highlights.join(', ') || 'No net active Argala'}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {extendedKarakaArgala.karakaSwamshas.map((ks) => (
              <div
                key={ks.code}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1.5"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{ks.roleLabel}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {ks.planet} · {ks.d9SignName}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{ks.summary}</p>
                <div className="grid grid-cols-2 gap-1 text-[10px] font-mono text-[var(--text-muted)]">
                  {ks.keyHouses.map((kh) => (
                    <div key={kh.offset} className="truncate">
                      H{kh.offset} {kh.signName.slice(0, 3)}: {kh.occupants.join('/') || '—'}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {extendedKarakaArgala.arudhaDrishtiMatrix.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                Arudha-to-Arudha Rashi Drishti Matrix
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {extendedKarakaArgala.arudhaDrishtiMatrix.map((lnk) => (
                  <div
                    key={`${lnk.fromCode}-${lnk.toCode}`}
                    className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="font-mono text-[var(--text-primary)]">
                      {lnk.fromCode} ({lnk.fromSign.slice(0, 3)}) ↔ {lnk.toCode} (
                      {lnk.toSign.slice(0, 3)})
                    </span>
                    <span className="text-[var(--accent-primary)] truncate">
                      {lnk.relationship}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </JaiminiCollapsibleWindow>

      {/* 4. Jaimini Rashi Drishti 12-Sign Reference Grid */}
      <JaiminiCollapsibleWindow
        title="Rashi Drishti (12-Sign Reference)"
        subtitle="Movable ↔ Fixed (except adjacent) · Dual ↔ Dual"
        summaryBadge="12 signs"
        badgeTone="neutral"
        isOpen={Boolean(openState.rashiDrishti)}
        onToggle={() => onToggle('rashiDrishti')}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {jaimini.rashiDrishti.map((item) => (
            <div
              key={item.signIndex}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{item.signName}</span>
                <span className="text-[11px] capitalize font-mono text-[var(--text-muted)]">
                  {item.modality}
                </span>
              </div>
              <div className="text-[var(--text-muted)] mt-1">
                Aspects:{' '}
                <span className="text-[var(--accent-primary)]">
                  {item.aspectingSigns.join(', ')}
                </span>
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
                Planets: {item.occupants.length > 0 ? item.occupants.join(', ') : '—'}
              </div>
            </div>
          ))}
        </div>
      </JaiminiCollapsibleWindow>
    </div>
  );
};

/* =========================================================================
   TAB 4 — DASHAS & CLASSICAL TOOLS (Each cycle, lagna & marker rendered ONCE)
   ========================================================================= */
interface DashasToolsTabProps {
  extras: JaiminiClassicalExtrasBundle;
  openState: Record<string, boolean>;
  onToggle: (key: string) => void;
}

export const JaiminiDashasToolsTab: React.FC<DashasToolsTabProps> = ({
  extras,
  openState,
  onToggle,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState<JaiminiRegionalVariantId>('kn_rao');
  const {
    multiDashaCrossCheck,
    extraDashas,
    specialLagnas,
    liveSpecialLagnaTransits,
    classicalTools,
    advancedTools,
  } = extras;

  const activeVariant =
    advancedTools.regionalVariants.find((v) => v.id === selectedVariantId) ??
    advancedTools.regionalVariants[0];
  const liveSlCount = liveSpecialLagnaTransits?.activations.length ?? 0;

  return (
    <div className="space-y-3">
      {/* 1. Narayana & Shoola Dasha Cross-Check */}
      {multiDashaCrossCheck && (
        <JaiminiCollapsibleWindow
          title="Narayana & Shoola Cross-Check"
          subtitle={`Independent Jaimini Rashi Dasha check as of ${multiDashaCrossCheck.targetDateIso}`}
          summaryBadge={
            multiDashaCrossCheck.shoola?.isHealthVigilance
              ? `Narayana: ${multiDashaCrossCheck.narayana?.mdSign ?? '—'} · Shoola vigilance`
              : `Narayana: ${multiDashaCrossCheck.narayana?.mdSign ?? '—'}`
          }
          badgeTone={multiDashaCrossCheck.shoola?.isHealthVigilance ? 'warning' : 'accent'}
          isOpen={Boolean(openState.dashaCrossCheck)}
          onToggle={() => onToggle('dashaCrossCheck')}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {multiDashaCrossCheck.narayana && (
              <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Narayana Dasha (Padakrama)
                  </span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {multiDashaCrossCheck.narayana.mdSign}
                    {multiDashaCrossCheck.narayana.adSign
                      ? ` / ${multiDashaCrossCheck.narayana.adSign}`
                      : ''}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  {multiDashaCrossCheck.narayana.mdRange} ·{' '}
                  {multiDashaCrossCheck.narayana.alignmentWithChara}
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                  {multiDashaCrossCheck.narayana.meaning}
                </p>
              </div>
            )}
            {multiDashaCrossCheck.shoola && (
              <div
                className={`p-3.5 border space-y-1.5 ${
                  multiDashaCrossCheck.shoola.isHealthVigilance
                    ? 'bg-[#F59E0B]/10 border-[#F59E0B]/30'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Shoola Dasha (Vitality Cycle)
                  </span>
                  <span
                    className={`font-mono text-[11px] ${
                      multiDashaCrossCheck.shoola.isHealthVigilance
                        ? 'text-[#F59E0B]'
                        : 'text-[var(--accent-primary)]'
                    }`}
                  >
                    {multiDashaCrossCheck.shoola.mdSign}
                    {multiDashaCrossCheck.shoola.adSign
                      ? ` / ${multiDashaCrossCheck.shoola.adSign}`
                      : ''}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  {multiDashaCrossCheck.shoola.mdRange} · H
                  {multiDashaCrossCheck.shoola.houseFromLagna}
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                  {multiDashaCrossCheck.shoola.meaning}
                </p>
              </div>
            )}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* 2. All 12 Additional Rashi Dashas (Unified single window: Classical 6 + Extended 6) */}
      <JaiminiCollapsibleWindow
        title="All 12 Additional Rashi Dashas"
        subtitle="Classical (Sudasa, Mandooka, Drig, Trikona, Sthira, Niryana Shoola) & Extended (Pada, Navamsha, Lagnamsaka, Yogardha, Varnada, Kendraadi)"
        summaryBadge="12 systems"
        badgeTone="accent"
        isOpen={Boolean(openState.allExtraDashas)}
        onToggle={() => onToggle('allExtraDashas')}
      >
        <div className="space-y-4 text-xs">
          {[
            { heading: 'Classical Jaimini Dashas (6)', items: extraDashas },
            { heading: 'Extended Rashi Dashas (6)', items: advancedTools.extraRashiDashas6 },
          ].map((group) => (
            <div key={group.heading} className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {group.heading}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {group.items.map((d) => (
                  <div
                    key={d.id}
                    className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{d.name}</span>
                      <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                        {d.activeMdSign
                          ? `${d.activeMdSign}${d.activeAdSign ? ` / ${d.activeAdSign}` : ''}`
                          : d.startingSign}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {d.focus} · {d.directionNote}
                    </div>
                    {d.activeRange && (
                      <div className="text-[10px] font-mono text-[var(--text-muted)]">
                        {d.activeRange}
                        {d.houseFromLagna ? ` · H${d.houseFromLagna}` : ''}
                      </div>
                    )}
                    <p className="text-[11px] text-[var(--text-body)] leading-relaxed pt-0.5">
                      {d.interpretation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </JaiminiCollapsibleWindow>

      {/* 3. Regional Tradition Selector */}
      <JaiminiCollapsibleWindow
        title="Regional Chara / Narayana Tradition Selector"
        subtitle="Compare K.N. Rao, P.V.R. Narasimha Rao & Santhanam / S. Rath dual-lordship and AD direction rules"
        summaryBadge={activeVariant.name}
        badgeTone="accent"
        isOpen={Boolean(openState.regionalVariants)}
        onToggle={() => onToggle('regionalVariants')}
      >
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            {advancedTools.regionalVariants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVariantId(v.id)}
                className={`px-3 py-1.5 text-[11px] border transition-colors ${
                  selectedVariantId === v.id
                    ? 'bg-[var(--accent-primary)] text-[var(--bg-canvas)] border-[var(--accent-primary)] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-faint)] hover:border-[var(--accent-border)]'
                }`}
              >
                {v.name}
              </button>
            ))}
          </div>
          <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3.5 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">{activeVariant.name}</span>
              {activeVariant.activeMdLordShift && (
                <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                  {activeVariant.activeMdLordShift}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">{activeVariant.authorNote}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
              <div className="border border-[var(--border-faint)] p-2.5 space-y-0.5">
                <div className="font-mono text-[11px] text-[var(--accent-primary)]">
                  Scorpio Lord → {activeVariant.scorpioLord}
                </div>
                <p className="text-[11px] text-[var(--text-body)]">{activeVariant.scorpioReason}</p>
              </div>
              <div className="border border-[var(--border-faint)] p-2.5 space-y-0.5">
                <div className="font-mono text-[11px] text-[var(--accent-primary)]">
                  Aquarius Lord → {activeVariant.aquariusLord}
                </div>
                <p className="text-[11px] text-[var(--text-body)]">
                  {activeVariant.aquariusReason}
                </p>
              </div>
            </div>
            <div className="text-[11px] text-[var(--text-body)] space-y-1 pt-1">
              <div>
                <strong className="text-[var(--text-primary)]">AD Direction:</strong>{' '}
                {activeVariant.antardashaDirectionRule}
              </div>
              <div>
                <strong className="text-[var(--text-primary)]">MD Duration:</strong>{' '}
                {activeVariant.mdDurationNote}
              </div>
            </div>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 4. Special Lagnas, Live Transits & HL / GL Yogas */}
      {specialLagnas && (
        <JaiminiCollapsibleWindow
          title="Special Lagnas, Live Transits & HL / GL Yogas"
          subtitle="Bhava, Hora, Ghatika, Indu & Varnada Lagnas with live MD/AD lord hits"
          summaryBadge={
            liveSlCount > 0
              ? `${liveSlCount} live hit${liveSlCount === 1 ? '' : 's'}`
              : `${specialLagnas.points.length} Lagnas`
          }
          badgeTone={liveSlCount > 0 ? 'positive' : 'accent'}
          isOpen={Boolean(openState.specialLagnas)}
          onToggle={() => onToggle('specialLagnas')}
        >
          <div className="space-y-3 text-xs">
            {liveSpecialLagnaTransits && liveSpecialLagnaTransits.activations.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {liveSpecialLagnaTransits.activations.map((act) => (
                  <div
                    key={act.id}
                    className={`p-3 border space-y-1 ${
                      act.amplifierTone === 'Amplified Opportunity'
                        ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                        : act.amplifierTone === 'Volatile / High-Cost Surge'
                          ? 'bg-[#F59E0B]/10 border-[#F59E0B]/30'
                          : 'bg-[var(--bg-subtle)] border-[var(--accent-border)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {act.planet} ({act.dashaRole}) → {act.specialLagnaName}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                        {act.status}
                        {act.liveOrbDeg !== null ? ` · ${act.liveOrbDeg.toFixed(1)}°` : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                      {act.narrativeInterpretation}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {specialLagnas.hlGlYogas.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {specialLagnas.hlGlYogas.map((y) => (
                  <div
                    key={y.title}
                    className={`p-3 border space-y-1 ${
                      y.tone === 'positive'
                        ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                        : 'bg-[var(--bg-subtle)] border-[var(--accent-border)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{y.title}</span>
                      <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                        {y.planets.join(', ')}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{y.detail}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {specialLagnas.points.map((pt) => (
                <div
                  key={pt.id}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{pt.name}</span>
                    <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                      {pt.signName} {pt.degreeFormatted}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    H{pt.houseFromLagna} · {pt.occupants.length > 0 ? pt.occupants.join(', ') : 'Empty'}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {pt.meaning}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* 5. Classical Tools: Sri/Paka/Bhoga Lagnas, Yogadas & Brahma/Rudra/Maheswara */}
      <JaiminiCollapsibleWindow
        title="Sri / Paka / Bhoga Lagnas, Yogadas & Trinity Markers"
        subtitle="Derived prosperity Lagnas, formal Yogada classification & Brahma / Rudra / Maheswara"
        summaryBadge={
          classicalTools.yogadas.length > 0
            ? `${classicalTools.yogadas.length} Yogada${classicalTools.yogadas.length === 1 ? '' : 's'} · SL ${classicalTools.sriLagna.signName}`
            : `SL ${classicalTools.sriLagna.signName}`
        }
        badgeTone={classicalTools.yogadas.length > 0 ? 'positive' : 'accent'}
        isOpen={Boolean(openState.classicalTools)}
        onToggle={() => onToggle('classicalTools')}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {classicalTools.derivedLagnas.map((l) => (
              <div
                key={l.id}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{l.name}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {l.signName} {l.degreeFormatted}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  H{l.houseFromLagna} · {l.occupants.join(', ') || 'Empty'}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{l.meaning}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {classicalTools.trinityMarkers.map((m) => (
              <div
                key={m.role}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{m.role}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {m.planet} ({m.signName}, H{m.houseFromLagna})
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">{m.ruleNote}</div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{m.guidance}</p>
              </div>
            ))}
          </div>

          {classicalTools.yogadas.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {classicalTools.yogadas.map((y) => (
                <div
                  key={`${y.planet}-${y.tier}`}
                  className={`p-3 border space-y-1 ${
                    y.tier === 'Kevala Yogada' || y.tier === 'Maharaja Yogada'
                      ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                      : 'bg-[var(--bg-subtle)] border-[var(--accent-border)]'
                  }`}
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {y.planet} · {y.tier}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                      {y.linkedPoints.join(' + ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                    {y.interpretation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </JaiminiCollapsibleWindow>

      {/* 6. Three-Pair Resilience, Kaksha & Birth-Time-Sensitive Lagnas */}
      <JaiminiCollapsibleWindow
        title="Three-Pair Resilience, Kaksha & Pranapada / Vighatika / Kunda"
        subtitle="Non-fatalistic vitality pacing pairs plus birth-time rectification anchors"
        summaryBadge={`${advancedTools.longevityPairs.consensusBand.split(' ')[0]} · PP: ${advancedTools.birthTimeLagnas[0]?.rectificationStatus ?? 'Neutral'}`}
        badgeTone={
          advancedTools.birthTimeLagnas[0]?.rectificationStatus === 'Aligned'
            ? 'positive'
            : advancedTools.birthTimeLagnas[0]?.rectificationStatus === 'Check Birth Time'
              ? 'warning'
              : 'accent'
        }
        isOpen={Boolean(openState.longevityAndBtrLagnas)}
        onToggle={() => onToggle('longevityAndBtrLagnas')}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {advancedTools.birthTimeLagnas.map((pt) => (
              <div
                key={pt.id}
                className={`p-3 border space-y-1 ${
                  pt.rectificationStatus === 'Aligned'
                    ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                    : pt.rectificationStatus === 'Check Birth Time'
                      ? 'bg-[#F59E0B]/10 border-[#F59E0B]/30'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                }`}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{pt.name}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {pt.signName} {pt.degreeFormatted}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  H{pt.houseFromLagna} · {pt.rectificationStatus}
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                  {pt.rectificationNote}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[var(--text-primary)]">
                Three-Pair Ayurdaya Resilience Bands · {advancedTools.longevityPairs.consensusBand}
              </span>
              <span className="font-mono text-[var(--accent-primary)]">
                Kaksha: {advancedTools.longevityPairs.kakshaAdjustment}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {advancedTools.longevityPairs.pairs.map((p) => (
                <div
                  key={p.id}
                  className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
                >
                  <div className="font-semibold text-[var(--text-primary)]">{p.pairLabel}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    {p.firstMember} · {p.secondMember}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                    {p.resilienceBand}
                  </div>
                  <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                    {p.interpretation}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {advancedTools.longevityPairs.kakshaReasons.join(' ')} —{' '}
              {advancedTools.longevityPairs.ethicalNote}
            </p>
          </div>
        </div>
      </JaiminiCollapsibleWindow>
    </div>
  );
};
