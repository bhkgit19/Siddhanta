import React, { useMemo, useState } from 'react';
import type {
  ArudhaExceptionMode,
  AscendantInfo,
  JaiminiKarakaScheme,
  JaiminiResult,
  MultiDashaBundle,
  PlanetId,
  PlanetPosition,
  SpecialPointInfo,
} from '../shared/types';
import { SIGNS } from '../engine/parashari';
import { buildJaiminiClassicalExtras } from '../engine/jaiminiClassicalExtras';
import { buildJaiminiLifePredictionsFromResult } from '../engine/jaiminiLifePredictions';
import { buildJaiminiDashaAdLifePredictions } from '../engine/jaiminiDashaAdPredictions';
import { JaiminiClassicalExtrasWindows } from './JaiminiClassicalExtrasWindows';
import { JaiminiCollapsibleWindow } from './JaiminiCollapsibleWindow';
import { JaiminiLifeAspectsAccordion } from './JaiminiLifeAspectsAccordion';

interface JaiminiPanelProps {
  jaimini: JaiminiResult;
  ascendant: AscendantInfo;
  planets?: PlanetPosition[];
  specialLagnas?: SpecialPointInfo[];
  multiDasha?: MultiDashaBundle;
  targetDateIso?: string;
  transitJupiterSignIndex?: number | null;
  transitSaturnSignIndex?: number | null;
  transitPlanets?: Array<{ id: PlanetId; signIndex: number }>;
  overrideActiveMdSignName?: string | null;
  overrideActiveAdSignName?: string | null;
  overrideActiveSystemLabel?: string | null;
  overrideActiveRangeLabel?: string | null;
  onChangeKarakaScheme: (scheme: JaiminiKarakaScheme) => void;
  onChangeArudhaMode: (mode: ArudhaExceptionMode) => void;
}

type PanelSectionKey =
  | 'predictions'
  | 'dashaAdPredictions'
  | 'karakas'
  | 'karakamsha'
  | 'arudhas'
  | 'argala'
  | 'specialLagnas'
  | 'dashaCrossCheck'
  | 'kartari'
  | 'devata'
  | 'rajaYogas'
  | 'doubleTransit'
  | 'liveTransitArgala'
  | 'extraDashas'
  | 'classicalTools'
  | 'divisionalArudhas'
  | 'extendedDashas'
  | 'longevityAndBtrLagnas'
  | 'regionalVariants'
  | 'extendedKarakaArgala'
  | 'karakaTieCascade'
  | 'rashiDrishti';

export const JaiminiPanel: React.FC<JaiminiPanelProps> = ({
  jaimini,
  ascendant,
  planets = [],
  specialLagnas,
  multiDasha,
  targetDateIso,
  transitJupiterSignIndex = null,
  transitSaturnSignIndex = null,
  transitPlanets = [],
  overrideActiveMdSignName = null,
  overrideActiveAdSignName = null,
  overrideActiveSystemLabel = null,
  overrideActiveRangeLabel = null,
  onChangeKarakaScheme,
  onChangeArudhaMode,
}) => {
  const [argalaRefSign, setArgalaRefSign] = useState<number>(ascendant.signIndex);
  const [openSections, setOpenSections] = useState<Record<PanelSectionKey, boolean>>({
    predictions: true,
    dashaAdPredictions: false,
    karakas: false,
    karakamsha: false,
    arudhas: false,
    argala: false,
    specialLagnas: false,
    dashaCrossCheck: false,
    kartari: false,
    devata: false,
    rajaYogas: false,
    doubleTransit: false,
    liveTransitArgala: false,
    extraDashas: false,
    classicalTools: false,
    divisionalArudhas: false,
    extendedDashas: false,
    longevityAndBtrLagnas: false,
    regionalVariants: false,
    extendedKarakaArgala: false,
    karakaTieCascade: false,
    rashiDrishti: false,
  });

  const alPada = useMemo(
    () => jaimini.arudhaPadas.find((p) => p.code === 'AL') ?? jaimini.arudhaPadas[0],
    [jaimini.arudhaPadas],
  );
  const ulPada = useMemo(
    () => jaimini.arudhaPadas.find((p) => p.code === 'UL') ?? jaimini.arudhaPadas[11],
    [jaimini.arudhaPadas],
  );

  const resolvedDateIso =
    targetDateIso ?? (multiDasha ? new Date().toISOString().slice(0, 10) : undefined);

  const activeCharaMdSign = useMemo(() => {
    if (overrideActiveMdSignName) return overrideActiveMdSignName;
    const chara = multiDasha?.chara;
    if (!chara || !resolvedDateIso) return null;
    return (
      chara.mahadashas.find(
        (m) => m.startDateIso <= resolvedDateIso && m.endDateIso >= resolvedDateIso,
      )?.lord ??
      chara.mahadashas.find((m) => m.isActiveNow)?.lord ??
      null
    );
  }, [overrideActiveMdSignName, multiDasha, resolvedDateIso]);

  const classicalExtras = useMemo(
    () =>
      buildJaiminiClassicalExtras({
        jaimini,
        ascendant,
        planets,
        specialLagnas,
        multiDasha,
        targetDateIso: resolvedDateIso,
        activeCharaMdSignName: activeCharaMdSign,
        transitJupiterSignIndex,
        transitSaturnSignIndex,
        transitPlanets,
      }),
    [
      jaimini,
      ascendant,
      planets,
      specialLagnas,
      multiDasha,
      resolvedDateIso,
      activeCharaMdSign,
      transitJupiterSignIndex,
      transitSaturnSignIndex,
      transitPlanets,
    ],
  );

  const lifePredictions = useMemo(
    () =>
      buildJaiminiLifePredictionsFromResult({
        jaimini,
        ascendant,
        planets,
        extras: classicalExtras,
      }),
    [jaimini, ascendant, planets, classicalExtras],
  );

  const resolvedAdSign = useMemo(() => {
    if (overrideActiveAdSignName) return overrideActiveAdSignName;
    const chara = multiDasha?.chara;
    if (!chara || !resolvedDateIso) return activeCharaMdSign;
    const md =
      chara.mahadashas.find(
        (m) => m.startDateIso <= resolvedDateIso && m.endDateIso >= resolvedDateIso,
      ) ?? chara.mahadashas.find((m) => m.isActiveNow);
    const ad =
      md?.children?.find(
        (a) => a.startDateIso <= resolvedDateIso && a.endDateIso >= resolvedDateIso,
      ) ?? md?.children?.find((a) => a.isActiveNow);
    return ad?.lord ?? activeCharaMdSign;
  }, [overrideActiveAdSignName, multiDasha, resolvedDateIso, activeCharaMdSign]);

  const resolvedSystemLabel = overrideActiveSystemLabel ?? 'Chara Dasha (K.N. Rao)';

  const dashaAdPredictions = useMemo(
    () =>
      buildJaiminiDashaAdLifePredictions({
        systemName: resolvedSystemLabel,
        mdSignName: activeCharaMdSign,
        adSignName: resolvedAdSign,
        periodRange: overrideActiveRangeLabel,
        ascendant,
        planets,
        jaimini,
        transitPlanets,
        extras: classicalExtras,
      }),
    [
      resolvedSystemLabel,
      activeCharaMdSign,
      resolvedAdSign,
      overrideActiveRangeLabel,
      ascendant,
      planets,
      jaimini,
      transitPlanets,
      classicalExtras,
    ],
  );

  const activeArgalaEntries = jaimini.argalaBySign[argalaRefSign] ?? [];

  const toggleSection = (key: PanelSectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllSections = (open: boolean) => {
    setOpenSections({
      predictions: open,
      dashaAdPredictions: open,
      karakas: open,
      karakamsha: open,
      arudhas: open,
      argala: open,
      specialLagnas: open,
      dashaCrossCheck: open,
      kartari: open,
      devata: open,
      rajaYogas: open,
      doubleTransit: open,
      liveTransitArgala: open,
      extraDashas: open,
      classicalTools: open,
      divisionalArudhas: open,
      extendedDashas: open,
      longevityAndBtrLagnas: open,
      regionalVariants: open,
      extendedKarakaArgala: open,
      karakaTieCascade: open,
      rashiDrishti: open,
    });
  };

  return (
    <div className="space-y-4">
      {/* Jaimini Header & Disputed-Rule Controls */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Jaimini Sutras Workbench
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">{jaimini.citation}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">Chara Karaka Scheme</span>
              <select
                aria-label="Chara Karaka Scheme"
                value={jaimini.karakaScheme}
                onChange={(e) => onChangeKarakaScheme(e.target.value as JaiminiKarakaScheme)}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="seven">7 Karakas (K.N. Rao / Sun–Saturn)</option>
                <option value="eight">8 Karakas (Sanjay Rath / incl. Rahu)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[var(--text-muted)] block mb-1">Arudha 1st/7th Exception</span>
              <select
                aria-label="Arudha 1st/7th Exception"
                value={jaimini.arudhaExceptionMode}
                onChange={(e) => onChangeArudhaMode(e.target.value as ArudhaExceptionMode)}
                className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="bphs_standard">BPHS Standard (Shift 10th from 1st/7th)</option>
                <option value="strict_no_exception">Strict Literal (No Exception)</option>
              </select>
            </label>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--border-faint)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-mono text-[var(--text-muted)]">
            AK: <span className="text-[var(--text-primary)]">{jaimini.karakamsha.atmakaraka}</span> · KL:{' '}
            <span className="text-[var(--accent-primary)]">{jaimini.karakamsha.karakamshaSignName}</span> · AL:{' '}
            <span className="text-[var(--text-primary)]">{alPada.padaSignName}</span> · UL:{' '}
            <span className="text-[var(--text-primary)]">{ulPada.padaSignName}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAllSections(true)}
              className="text-[var(--accent-primary)] hover:underline underline-offset-4"
            >
              Expand all sections
            </button>
            <span className="text-[var(--text-muted)]">·</span>
            <button
              type="button"
              onClick={() => setAllSections(false)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              Collapse all
            </button>
          </div>
        </div>
      </section>

      {/* 1. Detailed Life-Aspect Predictions (Open by default, each aspect collapsible) */}
      <JaiminiCollapsibleWindow
        title="Life-Aspect Predictions (8 Areas)"
        subtitle="Natal promise across career, wealth, marriage, children & education, home, health, fortune & travel, and spirituality"
        summaryBadge={`${lifePredictions.filter((p) => p.tone === 'positive' || p.tone === 'supportive').length}/8 supportive`}
        badgeTone="positive"
        isOpen={openSections.predictions}
        onToggle={() => toggleSection('predictions')}
      >
        <JaiminiLifeAspectsAccordion
          predictions={lifePredictions}
          contextLabel={`${jaimini.charaKarakas.length}-Karaka Scheme`}
        />
      </JaiminiCollapsibleWindow>

      {/* 1b. Dasha–Antardasha Predictions on Various Aspects of Life (synced to selected Rashi Dasha system) */}
      <JaiminiCollapsibleWindow
        title="Dasha–Antardasha Predictions (8 Life Areas)"
        subtitle={`${resolvedSystemLabel}: ${activeCharaMdSign ?? '—'}${resolvedAdSign ? ` / ${resolvedAdSign}` : ''}${overrideActiveRangeLabel ? ` · ${overrideActiveRangeLabel}` : ''}`}
        summaryBadge={`${dashaAdPredictions.filter((p) => p.tone === 'positive' || p.tone === 'supportive').length}/8 supportive`}
        badgeTone={
          dashaAdPredictions.filter((p) => p.tone === 'positive' || p.tone === 'supportive').length >= 4
            ? 'positive'
            : 'accent'
        }
        isOpen={openSections.dashaAdPredictions}
        onToggle={() => toggleSection('dashaAdPredictions')}
      >
        <JaiminiLifeAspectsAccordion
          predictions={dashaAdPredictions}
          contextLabel={`${resolvedSystemLabel} · ${activeCharaMdSign ?? '—'}/${resolvedAdSign ?? '—'}`}
        />
      </JaiminiCollapsibleWindow>

      {/* 2. Chara Karakas Table */}
      <JaiminiCollapsibleWindow
        title={`Chara Karakas (${jaimini.charaKarakas.length}-Karaka Scheme)`}
        subtitle="Ranked by degree advancement within sign"
        summaryBadge={`AK: ${jaimini.karakamsha.atmakaraka}`}
        badgeTone="accent"
        isOpen={openSections.karakas}
        onToggle={() => toggleSection('karakas')}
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
                  className={ck.code === 'AK' ? 'bg-[var(--tone-danger-bg)]' : 'hover:bg-[var(--bg-elevated)]'}
                >
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span className="font-mono font-semibold text-[var(--accent-primary)]">{ck.code}</span>{' '}
                    <span className="text-[var(--text-muted)]">{ck.title}</span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {ck.planet}
                    {ck.planet === 'Rahu' && (
                      <span className="ml-1 text-[10px] font-mono text-[var(--text-muted)]">(30°−deg)</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                    {ck.effectiveDegreeFormatted}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--text-primary)] whitespace-nowrap">{ck.signName}</td>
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

      {/* 3. Karakamsha & Swamsha */}
      <JaiminiCollapsibleWindow
        title="Karakamsha & Swamsha"
        subtitle={jaimini.karakamsha.citation}
        summaryBadge={`${jaimini.karakamsha.karakamshaSignName} (D-1 H${jaimini.karakamsha.karakamshaHouseInD1})`}
        badgeTone="accent"
        isOpen={openSections.karakamsha}
        onToggle={() => toggleSection('karakamsha')}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Atmakaraka (AK)
              </div>
              <div className="mt-1 text-base font-semibold text-[var(--tone-danger)]">
                {jaimini.karakamsha.atmakaraka}
              </div>
            </div>
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Karakamsha Sign
              </div>
              <div className="mt-1 text-base font-semibold text-[var(--accent-primary)]">
                {jaimini.karakamsha.karakamshaSignName}{' '}
                <span className="text-xs font-mono font-normal text-[var(--text-muted)]">
                  (D-1 H{jaimini.karakamsha.karakamshaHouseInD1})
                </span>
              </div>
            </div>
          </div>

          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-3 py-1 border-b border-[var(--border-faint)]">
              <dt className="text-[var(--text-muted)]">D-9 Swamsha Occupants</dt>
              <dd className="font-mono text-[var(--text-primary)] text-right">
                {jaimini.karakamsha.planetsInKarakamshaD9.join(', ') || 'None'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-1 border-b border-[var(--border-faint)]">
              <dt className="text-[var(--text-muted)]">D-1 Karakamsha Occupants</dt>
              <dd className="font-mono text-[var(--text-primary)] text-right">
                {jaimini.karakamsha.planetsInKarakamshaD1.join(', ') || 'Empty in D-1'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-1 border-b border-[var(--border-faint)]">
              <dt className="text-[var(--text-muted)]">D-1 Rashi Drishti Aspectors</dt>
              <dd className="font-mono text-[var(--text-primary)] text-right">
                {jaimini.karakamsha.aspectingPlanetsD1.join(', ') || 'None'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-1 border-b border-[var(--border-faint)]">
              <dt className="text-[var(--text-muted)]">
                12th from Swamsha ({jaimini.karakamsha.twelfthFromKarakamshaSignName})
              </dt>
              <dd className="font-mono text-[var(--text-primary)] text-right">
                {jaimini.karakamsha.planetsIn12thFromKarakamshaD9.join(', ') || 'Empty'}
              </dd>
            </div>
          </dl>

          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
              Classical Significations
            </div>
            <ul className="space-y-1.5 text-xs text-[var(--text-primary)] leading-relaxed">
              {jaimini.karakamsha.significations.map((line, i) => (
                <li key={i} className="pl-3 border-l-2 border-[var(--accent-primary)]/40">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 4. 12 Arudha Padas (AL .. A11, UL) */}
      <JaiminiCollapsibleWindow
        title="Arudha Padas (AL, A2–A11 & Upapada Lagna)"
        subtitle="Includes Scorpio (Mars/Ketu) and Aquarius (Saturn/Rahu) dual-lord strength resolution"
        summaryBadge={`AL ${alPada.padaSignName} · UL ${ulPada.padaSignName}`}
        badgeTone="accent"
        isOpen={openSections.arudhas}
        onToggle={() => toggleSection('arudhas')}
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
                  <tr key={ap.code} className={highlight ? 'bg-[var(--bg-subtle)]' : 'hover:bg-[var(--bg-elevated)]'}>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-semibold text-[var(--accent-primary)]">{ap.code}</span>{' '}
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

      {/* 5. Interactive Argala & Virodhargala Analyzer */}
      <JaiminiCollapsibleWindow
        title="Argala & Virodhargala (Intervention & Obstruction)"
        subtitle="BPHS Ch. 31: Primary (2nd/4th/11th vs 12th/10th/3rd), Secondary (5th vs 9th) & 3rd Special Malefic Argala"
        summaryBadge={`Ref: ${SIGNS[argalaRefSign].english}`}
        badgeTone="neutral"
        isOpen={openSections.argala}
        onToggle={() => toggleSection('argala')}
      >
        <div className="space-y-4">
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

            <label className="block">
              <span className="sr-only">Argala reference sign</span>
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
            </label>
          </div>

          <div className="overflow-x-auto border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Argala Type</th>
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
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-medium border ${
                          row.status === 'Unobstructed' || row.status === 'Net Active'
                            ? 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]'
                            : row.status === 'Obstructed'
                              ? 'bg-[var(--tone-danger-bg)] text-[var(--tone-danger)] border-[var(--tone-danger-border)]'
                              : row.status === 'Balanced / Neutralized'
                                ? 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                        }`}
                      >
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

      {/* 6–14. Special Lagnas, Narayana/Shoola Cross-Check, Kartari/Pravritti/A3/A8, Devata Map, Raja Yogas, Double Transit, Live Transit Rashi/Argala, 6 Extra Dashas & Classical Tools */}
      <JaiminiClassicalExtrasWindows
        extras={classicalExtras}
        showRajaAndDoubleTransit
        transitDateLabel={resolvedDateIso}
        openState={{
          specialLagnas: openSections.specialLagnas,
          dashaCrossCheck: openSections.dashaCrossCheck,
          kartari: openSections.kartari,
          devata: openSections.devata,
          rajaYogas: openSections.rajaYogas,
          doubleTransit: openSections.doubleTransit,
          liveTransitArgala: openSections.liveTransitArgala,
          extraDashas: openSections.extraDashas,
          classicalTools: openSections.classicalTools,
          divisionalArudhas: openSections.divisionalArudhas,
          extendedDashas: openSections.extendedDashas,
          longevityAndBtrLagnas: openSections.longevityAndBtrLagnas,
          regionalVariants: openSections.regionalVariants,
          extendedKarakaArgala: openSections.extendedKarakaArgala,
          karakaTieCascade: openSections.karakaTieCascade,
        }}
        onToggle={(key) => toggleSection(key)}
      />

      {/* 10. Rashi Drishti Reference Grid */}
      <JaiminiCollapsibleWindow
        title="Jaimini Rashi Drishti (Sign Aspects)"
        subtitle="Movable ↔ Fixed (except adjacent) · Dual ↔ Dual"
        summaryBadge="12 signs"
        badgeTone="neutral"
        isOpen={openSections.rashiDrishti}
        onToggle={() => toggleSection('rashiDrishti')}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {jaimini.rashiDrishti.map((item) => (
            <div key={item.signIndex} className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{item.signName}</span>
                <span className="text-[11px] capitalize font-mono text-[var(--text-muted)]">
                  {item.modality}
                </span>
              </div>
              <div className="text-[var(--text-muted)] mt-1">
                Aspects: <span className="text-[var(--accent-primary)]">{item.aspectingSigns.join(', ')}</span>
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
