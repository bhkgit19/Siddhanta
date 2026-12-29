import React, { useMemo, useState } from 'react';
import type {
  CalculationResult,
  DashaJaiminiCharaAnalysis,
  DashaSpecialLagnaEvaluation,
  DashaTransitPlanetInfo,
  JaiminiArgalaSummaryTarget,
  JaiminiArudhaLiveInsight,
} from '../shared/types';
import { buildJaiminiClassicalExtras } from '../engine/jaiminiClassicalExtras';
import { buildJaiminiLifePredictionsFromDasha } from '../engine/jaiminiLifePredictions';
import { JaiminiClassicalExtrasWindows } from './JaiminiClassicalExtrasWindows';
import { JaiminiCollapsibleWindow } from './JaiminiCollapsibleWindow';
import { JaiminiLifeAspectsAccordion } from './JaiminiLifeAspectsAccordion';

interface JaiminiPredictionsSectionProps {
  analysis: DashaJaiminiCharaAnalysis;
  transitDate: string;
  calcResult?: CalculationResult;
  specialLagnaTransitEval?: DashaSpecialLagnaEvaluation | null;
  transitPlanets?: DashaTransitPlanetInfo[];
}

type SectionKey =
  | 'aspects'
  | 'yogas'
  | 'doubleTransit'
  | 'karakas'
  | 'arudhas'
  | 'karakamsha'
  | 'argala'
  | 'specialLagnas'
  | 'dashaCrossCheck'
  | 'kartari'
  | 'devata'
  | 'liveTransitArgala'
  | 'extraDashas'
  | 'classicalTools'
  | 'divisionalArudhas'
  | 'extendedDashas'
  | 'longevityAndBtrLagnas'
  | 'regionalVariants'
  | 'extendedKarakaArgala'
  | 'karakaTieCascade';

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

function getInsightToneClass(tone: JaiminiArudhaLiveInsight['tone']): string {
  if (tone === 'supportive') return 'text-[#4ADE80]';
  if (tone === 'watchful') return 'text-[#F59E0B]';
  return 'text-[var(--accent-primary)]';
}

export const JaiminiPredictionsSection: React.FC<JaiminiPredictionsSectionProps> = ({
  analysis,
  transitDate,
  calcResult,
  specialLagnaTransitEval = null,
  transitPlanets = [],
}) => {
  const activeRajaYogas = (analysis.rajaYogas ?? []).filter((r) => r.isActivatedNow);
  const natalRajaYogas = (analysis.rajaYogas ?? []).filter((r) => !r.isActivatedNow && r.isNatalMutual);
  const gkNote = analysis.rajayogaNotes.find((n) => n.startsWith('Gnatikaraka'));
  const confirmedDtCount = analysis.doubleTransitChecks.filter((d) => d.confirmed).length;

  const jupTransitSignIndex = transitPlanets.find((p) => p.id === 'Jupiter')?.signIndex ?? null;
  const satTransitSignIndex = transitPlanets.find((p) => p.id === 'Saturn')?.signIndex ?? null;

  const classicalExtras = useMemo(() => {
    if (!calcResult) return null;
    return buildJaiminiClassicalExtras({
      jaimini: calcResult.phase3.jaimini,
      ascendant: calcResult.ascendant,
      planets: calcResult.planets,
      specialLagnas: calcResult.phase2.specialLagnas,
      specialLagnaTransitEval,
      multiDasha: calcResult.phase2.multiDasha,
      targetDateIso: transitDate,
      activeCharaMdSignName: analysis.mdSignName,
      transitJupiterSignIndex: jupTransitSignIndex,
      transitSaturnSignIndex: satTransitSignIndex,
      transitPlanets: transitPlanets.map((p) => ({ id: p.id, signIndex: p.signIndex })),
    });
  }, [
    calcResult,
    specialLagnaTransitEval,
    transitDate,
    analysis.mdSignName,
    jupTransitSignIndex,
    satTransitSignIndex,
    transitPlanets,
  ]);

  const lifePredictions = useMemo(
    () => buildJaiminiLifePredictionsFromDasha({ analysis, transitDate, extras: classicalExtras }),
    [analysis, transitDate, classicalExtras],
  );

  // Keep Life-Aspect Predictions open by default (+ Double Transit if confirmed); collapse secondary panels to remove clutter
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>(() => ({
    aspects: true,
    yogas: activeRajaYogas.length > 0,
    doubleTransit: confirmedDtCount > 0,
    karakas: false,
    arudhas: false,
    karakamsha: false,
    argala: false,
    specialLagnas: false,
    dashaCrossCheck: false,
    kartari: false,
    devata: false,
    liveTransitArgala: false,
    extraDashas: false,
    classicalTools: false,
    divisionalArudhas: false,
    extendedDashas: false,
    longevityAndBtrLagnas: false,
    regionalVariants: false,
    extendedKarakaArgala: false,
    karakaTieCascade: false,
  }));

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllSections = (open: boolean) => {
    setOpenSections({
      aspects: open,
      yogas: open,
      doubleTransit: open,
      karakas: open,
      arudhas: open,
      karakamsha: open,
      argala: open,
      specialLagnas: open,
      dashaCrossCheck: open,
      kartari: open,
      devata: open,
      liveTransitArgala: open,
      extraDashas: open,
      classicalTools: open,
      divisionalArudhas: open,
      extendedDashas: open,
      longevityAndBtrLagnas: open,
      regionalVariants: open,
      extendedKarakaArgala: open,
      karakaTieCascade: open,
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Header & Always-Visible Executive Synthesis */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-faint)]">
          <div className="space-y-1">
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
              Jaimini Predictions — Chara Karakas, Arudhas &amp; Double Transit
            </h3>
            <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              MD Sign: {analysis.mdSignName} (Lord: {analysis.mdSignLord})
              {analysis.adSignName
                ? ` · AD: ${analysis.adSignName}${analysis.adSignLord ? ` (${analysis.adSignLord})` : ''}`
                : ''}
              {analysis.pdSignName ? ` · PD: ${analysis.pdSignName}` : ''}
              {analysis.sdSignName ? ` · SD: ${analysis.sdSignName}` : ''}
            </p>
            {(analysis.mdSignName === 'Scorpio' ||
              analysis.mdSignName === 'Aquarius' ||
              analysis.adSignName === 'Scorpio' ||
              analysis.adSignName === 'Aquarius') &&
              (analysis.mdSignLordReason || analysis.adSignLordReason) && (
                <p className="text-[11px] text-[var(--accent-primary)]">
                  Dual-lordship:{' '}
                  {[
                    (analysis.mdSignName === 'Scorpio' || analysis.mdSignName === 'Aquarius') &&
                      analysis.mdSignLordReason &&
                      `MD ${analysis.mdSignName} → ${analysis.mdSignLord} (${analysis.mdSignLordReason})`,
                    (analysis.adSignName === 'Scorpio' || analysis.adSignName === 'Aquarius') &&
                      analysis.adSignLordReason &&
                      `AD ${analysis.adSignName} → ${analysis.adSignLord} (${analysis.adSignLordReason})`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0">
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

        <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-4 space-y-1.5">
          <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
            Jaimini Synthesis for {transitDate}
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-body)] leading-relaxed">
            {analysis.summary}
          </p>
        </div>
      </section>

      {/* 1. Detailed Life-Aspect Predictions (Collapsible per aspect) */}
      <JaiminiCollapsibleWindow
        title="Life-Aspect Predictions (8 Areas)"
        subtitle="Career, wealth, marriage, children & education, home, health, fortune & travel, and spirituality"
        summaryBadge={`${lifePredictions.filter((p) => p.tone === 'positive' || p.tone === 'supportive').length}/8 supportive`}
        badgeTone="positive"
        isOpen={openSections.aspects}
        onToggle={() => toggleSection('aspects')}
      >
        <JaiminiLifeAspectsAccordion
          predictions={lifePredictions}
          contextLabel={`Active window: ${transitDate}`}
        />
      </JaiminiCollapsibleWindow>

      {/* 2. K.N. Rao Double Transit (Strictly Parashari) */}
      <JaiminiCollapsibleWindow
        title={`K.N. Rao Double Transit on ${transitDate}`}
        subtitle="Parashari aspects (Jupiter 5/7/9 · Saturn 3/7/10)"
        summaryBadge={
          confirmedDtCount > 0 ? `${confirmedDtCount} confirmed` : 'Partial / pending'
        }
        badgeTone={confirmedDtCount > 0 ? 'positive' : 'neutral'}
        isOpen={openSections.doubleTransit}
        onToggle={() => toggleSection('doubleTransit')}
      >
        <div className="space-y-2">
          {analysis.doubleTransitChecks.map((dt) => (
            <div
              key={dt.target}
              className={`p-3 border text-xs ${
                dt.confirmed
                  ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{dt.target}</span>
                <span
                  className={`text-[11px] font-mono font-semibold ${
                    dt.confirmed ? 'text-[#4ADE80]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {dt.confirmed ? 'CONFIRMED' : 'Partial / Pending'}
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1">
                Jupiter: {dt.jupiterLink} · Saturn: {dt.saturnLink}
              </div>
              {dt.confirmed && dt.practicalTrigger && (
                <p className="text-[11px] text-[var(--text-body)] mt-1.5 pt-1.5 border-t border-[#4ADE80]/20 leading-relaxed">
                  {dt.practicalTrigger}
                </p>
              )}
            </div>
          ))}
        </div>
      </JaiminiCollapsibleWindow>

      {/* 3. Jaimini Raja Yogas */}
      {(activeRajaYogas.length > 0 || natalRajaYogas.length > 0 || gkNote) && (
        <JaiminiCollapsibleWindow
          title="Jaimini Raja Yogas (Conjunction & Rashi Drishti)"
          subtitle="AK+AmK, AK+PK, AmK+DK combinations & Gnatikaraka notes"
          summaryBadge={
            activeRajaYogas.length > 0
              ? `${activeRajaYogas.length} active now`
              : `${natalRajaYogas.length} on standby`
          }
          badgeTone={activeRajaYogas.length > 0 ? 'positive' : gkNote ? 'warning' : 'neutral'}
          isOpen={openSections.yogas}
          onToggle={() => toggleSection('yogas')}
        >
          <div className="space-y-3">
            {activeRajaYogas.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {activeRajaYogas.map((ry) => (
                  <div
                    key={`${ry.pair}-${ry.connectionType}`}
                    className="bg-[#4ADE80]/10 border border-[#4ADE80]/30 p-3 space-y-1 text-xs"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {ry.pair} · {ry.planets[0]} + {ry.planets[1]}
                      </span>
                      <span className="text-[11px] font-mono text-[#4ADE80]">
                        {ry.connectionType} · Active
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                      {ry.meaning}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                No AK+AmK, AK+PK, or AmK+DK Raja Yoga is directly triggered on the active MD/AD signs right now.
              </p>
            )}

            {natalRajaYogas.length > 0 && (
              <div className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-faint)]">
                <span className="text-[var(--accent-primary)] font-medium">Natal Jaimini Yogas on standby:</span>{' '}
                {natalRajaYogas
                  .map((ry) => `${ry.pair} (${ry.planets[0]}+${ry.planets[1]} via ${ry.connectionType})`)
                  .join(' · ')}
              </div>
            )}

            {gkNote && (
              <div className="text-[11px] text-[#F59E0B] pt-2 border-t border-[var(--border-faint)]">
                {gkNote}
              </div>
            )}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* 4. Activated Chara Karakas (Rashi Drishti) */}
      <JaiminiCollapsibleWindow
        title="Activated Chara Karakas (Rashi Drishti)"
        subtitle="Sign aspects only onto active Dasha sign(s)"
        summaryBadge={`${analysis.activeKarakas.length} activated`}
        badgeTone={analysis.activeKarakas.length > 0 ? 'accent' : 'neutral'}
        isOpen={openSections.karakas}
        onToggle={() => toggleSection('karakas')}
      >
        {analysis.activeKarakas.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No Chara Karakas directly occupy or cast Rashi Drishti onto the active Dasha sign(s).
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-faint)] border border-[var(--border-faint)] bg-[var(--bg-subtle)]">
            {analysis.activeKarakas.map((ck) => (
              <li key={`${ck.code}-${ck.planet}`} className="p-3 space-y-1 text-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {ck.code} · {ck.planet}
                    </span>
                    {ck.degreeShort && (
                      <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                        {ck.degreeShort}
                      </span>
                    )}
                    <span className="text-[11px] text-[var(--text-muted)]">({ck.title})</span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {ck.relation}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {ck.meaning}
                </div>
              </li>
            ))}
          </ul>
        )}
      </JaiminiCollapsibleWindow>

      {/* 5. Key Arudha Padas & Live Material Flow */}
      <JaiminiCollapsibleWindow
        title="Key Arudha Padas & Material Flow (AL / UL)"
        subtitle={`Counted from ${analysis.mdSignName}`}
        summaryBadge={`${analysis.activeArudhas.length} linked`}
        badgeTone="accent"
        isOpen={openSections.arudhas}
        onToggle={() => toggleSection('arudhas')}
      >
        <div className="space-y-4">
          {analysis.activeArudhas.length > 0 && (
            <div className="text-xs text-[var(--text-body)] leading-relaxed divide-y divide-[var(--border-faint)] border border-[var(--border-faint)] bg-[var(--bg-subtle)]">
              {analysis.activeArudhas.map((ap) => (
                <div
                  key={ap.code}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
                >
                  <span className="font-semibold text-[var(--text-primary)]">
                    {ap.code}{' '}
                    <span className="font-normal text-[11px] text-[var(--text-muted)]">
                      · {ap.name.split('(')[0].trim()}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {ap.relation}
                  </span>
                </div>
              ))}
            </div>
          )}

          {analysis.arudhaLiveInsights && analysis.arudhaLiveInsights.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Live AL / UL Material &amp; Partnership Readout
              </div>
              <div className="divide-y divide-[var(--border-faint)] border border-[var(--border-faint)] bg-[var(--bg-subtle)]">
                {analysis.arudhaLiveInsights.map((item) => (
                  <div key={item.code} className="p-2.5 space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {item.code} · {item.domain}
                      </span>
                      <span className={`font-mono text-[11px] ${getInsightToneClass(item.tone)}`}>
                        {item.signName}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      {item.impact}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </JaiminiCollapsibleWindow>

      {/* 6. Karakamsha (D-9) Blueprint */}
      {analysis.karakamsaReadout && (
        <JaiminiCollapsibleWindow
          title={`Karakamsha (D-9) · ${analysis.karakamsaReadout.karakamsaSignName}`}
          subtitle={`AK ${analysis.karakamsaReadout.atmakaraka} ${analysis.karakamsaReadout.atmakarakaDegreeShort} · H${analysis.karakamsaReadout.karakamsaHouseInD1} in D-1`}
          summaryBadge={
            analysis.karakamsaReadout.activatedByDasha ? 'Dasha-Activated' : 'Background Compass'
          }
          badgeTone={analysis.karakamsaReadout.activatedByDasha ? 'positive' : 'accent'}
          isOpen={openSections.karakamsha}
          onToggle={() => toggleSection('karakamsha')}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {analysis.karakamsaReadout.houseThemes.map((ht) => (
              <div
                key={ht.houseOffset}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1 text-xs"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{ht.label}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {ht.signName}
                    {ht.planetsD9.length > 0 ? ` · ${ht.planetsD9.join(', ')}` : ''}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{ht.theme}</p>
              </div>
            ))}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* 7. Argala vs. Virodha Argala */}
      {analysis.argalaSummary && analysis.argalaSummary.length > 0 && (
        <JaiminiCollapsibleWindow
          title="Argala vs. Virodha Argala"
          subtitle="2nd/4th/11th intervention vs. 12th/10th/3rd obstruction"
          summaryBadge={`${analysis.argalaSummary.length} targets`}
          badgeTone="neutral"
          isOpen={openSections.argala}
          onToggle={() => toggleSection('argala')}
        >
          <div className="space-y-3">
            <div className="divide-y divide-[var(--border-faint)] border border-[var(--border-faint)] bg-[var(--bg-subtle)]">
              {analysis.argalaSummary.map((item) => (
                <div key={item.targetLabel} className="p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--border-faint)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {item.targetLabel}
                    </span>
                    <span className={`font-mono text-[11px] font-medium ${getArgalaVerdictClass(item.netVerdict)}`}>
                      {item.netVerdict}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {item.summaryLine}
                  </p>
                  {item.entries && item.entries.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-[var(--border-faint)]/60">
                      {item.entries.map((entry) => {
                        const fmtOrdinal = (n: number) => (n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
                        return (
                          <div
                            key={`${item.targetLabel}-${entry.argalaHouseOffset}-${entry.argalaType}`}
                            className="flex flex-wrap items-baseline justify-between gap-2 text-[11px]"
                          >
                            <span className="text-[var(--text-body)]">
                              <span className="font-mono text-[var(--text-primary)]">
                                {fmtOrdinal(entry.argalaHouseOffset)} ({entry.argalaSignName})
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
                                    {fmtOrdinal(entry.obstructionHouseOffset)} ({entry.obstructionSignName})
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
              Source: {analysis.citation}
            </p>
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* 8–14. Special Lagnas, Narayana/Shoola Cross-Check, Kartari/Pravritti/A3/A8, Devata Map, Live Transit Rashi/Argala, 6 Extra Dashas & Classical Tools */}
      {classicalExtras && (
        <JaiminiClassicalExtrasWindows
          extras={classicalExtras}
          transitDateLabel={transitDate}
          openState={{
            specialLagnas: openSections.specialLagnas,
            dashaCrossCheck: openSections.dashaCrossCheck,
            kartari: openSections.kartari,
            devata: openSections.devata,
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
          onToggle={(key) => {
            if (key === 'rajaYogas' || key === 'doubleTransit') return;
            toggleSection(key);
          }}
        />
      )}
    </div>
  );
};
