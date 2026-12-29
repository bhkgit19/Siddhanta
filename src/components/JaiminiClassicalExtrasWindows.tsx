import React, { useState } from 'react';
import type { JaiminiClassicalExtrasBundle } from '../engine/jaiminiClassicalExtras';
import type { JaiminiRegionalVariantId } from '../engine/jaiminiAdvancedTools';
import { JaiminiCollapsibleWindow } from './JaiminiCollapsibleWindow';

interface JaiminiClassicalExtrasWindowsProps {
  extras: JaiminiClassicalExtrasBundle;
  openState: {
    specialLagnas: boolean;
    dashaCrossCheck: boolean;
    kartari: boolean;
    devata: boolean;
    rajaYogas?: boolean;
    doubleTransit?: boolean;
    liveTransitArgala?: boolean;
    extraDashas?: boolean;
    classicalTools?: boolean;
    divisionalArudhas?: boolean;
    extendedDashas?: boolean;
    longevityAndBtrLagnas?: boolean;
    regionalVariants?: boolean;
    extendedKarakaArgala?: boolean;
    karakaTieCascade?: boolean;
  };
  onToggle: (
    key:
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
      | 'karakaTieCascade',
  ) => void;
  showRajaAndDoubleTransit?: boolean;
  transitDateLabel?: string;
}

export const JaiminiClassicalExtrasWindows: React.FC<JaiminiClassicalExtrasWindowsProps> = ({
  extras,
  openState,
  onToggle,
  showRajaAndDoubleTransit = false,
  transitDateLabel,
}) => {
  const {
    specialLagnas,
    liveSpecialLagnaTransits,
    karakamshaTransit,
    rajaYogas,
    doubleTransitChecks,
    liveTransitRashiArgala,
    classicalTools,
    extraDashas,
    advancedTools,
    multiDashaCrossCheck,
    kartariAndPravritti,
    devataMap,
  } = extras;
  const [selectedVariantId, setSelectedVariantId] = useState<JaiminiRegionalVariantId>('kn_rao');
  const activeVariant =
    advancedTools.regionalVariants.find((v) => v.id === selectedVariantId) ??
    advancedTools.regionalVariants[0];
  const kartariSummary = kartariAndPravritti.kartari
    .map((k) => `${k.code}: ${k.verdict}`)
    .join(' · ');
  const confirmedDtCount = doubleTransitChecks.filter((d) => d.confirmed).length;
  const liveSlCount = liveSpecialLagnaTransits?.activations.length ?? 0;

  return (
    <>
      {/* Special Lagnas, Live MD/AD Transits & JL–HL–GL Raja Yogas */}
      {specialLagnas && (
        <JaiminiCollapsibleWindow
          title="Special Lagnas, Live Transits & HL / GL Raja Yogas"
          subtitle="Bhava, Hora, Ghatika, Indu & Varnada Lagnas with Jaimini Rashi Drishti links and live MD/AD lord hits"
          summaryBadge={
            liveSlCount > 0
              ? `${liveSlCount} live transit hit${liveSlCount === 1 ? '' : 's'}${specialLagnas.hlGlYogas.length > 0 ? ` · ${specialLagnas.hlGlYogas.length} yoga` : ''}`
              : specialLagnas.hlGlYogas.length > 0
                ? `${specialLagnas.hlGlYogas.length} yoga link${specialLagnas.hlGlYogas.length === 1 ? '' : 's'}`
                : `${specialLagnas.points.length} Lagnas`
          }
          badgeTone={
            liveSlCount > 0 || specialLagnas.hlGlYogas.length > 0 ? 'positive' : 'accent'
          }
          isOpen={openState.specialLagnas}
          onToggle={() => onToggle('specialLagnas')}
        >
          <div className="space-y-4">
            {liveSpecialLagnaTransits && liveSpecialLagnaTransits.activations.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--accent-primary)]">
                  <span>Live MD / AD Lord Transits Over HL, GL, IL &amp; VL</span>
                  <span className="font-mono text-[var(--text-muted)]">
                    Amplifier: {liveSpecialLagnaTransits.scoreDelta >= 0 ? '+' : ''}
                    {liveSpecialLagnaTransits.scoreDelta}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {liveSpecialLagnaTransits.activations.map((act) => (
                    <div
                      key={act.id}
                      className={`p-3 border text-xs space-y-1 ${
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
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {act.specialLagnaSignName} ({act.matchType}) · {act.amplifierTone}
                      </div>
                      <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                        {act.narrativeInterpretation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {specialLagnas.hlGlYogas.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {specialLagnas.hlGlYogas.map((y) => (
                  <div
                    key={y.title}
                    className={`p-3 border text-xs space-y-1 ${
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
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
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{pt.meaning}</p>
                </div>
              ))}
            </div>
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* Narayana & Shoola Dasha Cross-Check */}
      {multiDashaCrossCheck && (
        <JaiminiCollapsibleWindow
          title="Narayana & Shoola Dasha Cross-Check"
          subtitle={`Independent Jaimini Rashi Dasha check as of ${multiDashaCrossCheck.targetDateIso}`}
          summaryBadge={
            multiDashaCrossCheck.shoola?.isHealthVigilance
              ? `Narayana: ${multiDashaCrossCheck.narayana?.mdSign ?? '—'} · Shoola vigilance`
              : `Narayana: ${multiDashaCrossCheck.narayana?.mdSign ?? '—'}`
          }
          badgeTone={multiDashaCrossCheck.shoola?.isHealthVigilance ? 'warning' : 'accent'}
          isOpen={openState.dashaCrossCheck}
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
                  {multiDashaCrossCheck.shoola.mdRange} · H{multiDashaCrossCheck.shoola.houseFromLagna}
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
                  {multiDashaCrossCheck.shoola.meaning}
                </p>
              </div>
            )}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* AL / UL Kartari, 3rd & 6th from AL, A3 / A8 & Dual-Lordship */}
      <JaiminiCollapsibleWindow
        title="AL / UL Kartari, Pravritti (3rd/6th), A3/A8 & Dual-Lordship"
        subtitle="Flanking hemming around AL & UL, action/rivalry houses from AL, and Scorpio/Aquarius co-lord resolution"
        summaryBadge={kartariSummary}
        badgeTone={
          kartariAndPravritti.kartari.some((k) => k.verdict === 'Papa Kartari')
            ? 'warning'
            : kartariAndPravritti.kartari.some((k) => k.verdict === 'Shubha Kartari')
              ? 'positive'
              : 'neutral'
        }
        isOpen={openState.kartari}
        onToggle={() => onToggle('kartari')}
      >
        <div className="space-y-4 text-xs">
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
                    A3 · Vikrama Pada ({kartariAndPravritti.a3.signName} · H{kartariAndPravritti.a3.houseFromAl} from AL)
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
                    A8 · Mrityu Pada ({kartariAndPravritti.a8.signName} · H{kartariAndPravritti.a8.houseFromAl} from AL)
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {kartariAndPravritti.a8.note} Occupants:{' '}
                    {kartariAndPravritti.a8.occupants.join(', ') || 'None'}.
                  </p>
                </div>
              )}
            </div>
          )}

          {kartariAndPravritti.dualLordshipNotes.length > 0 && (
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                Scorpio (Mars/Ketu) &amp; Aquarius (Saturn/Rahu) Co-Lord Resolution
              </div>
              <ul className="space-y-1 text-[11px] text-[var(--text-muted)]">
                {kartariAndPravritti.dualLordshipNotes.map((d) => (
                  <li key={`${d.code}-${d.houseSignName}`}>
                    <span className="font-mono text-[var(--accent-primary)]">{d.code}</span> (
                    {d.houseSignName}) → <span className="text-[var(--text-primary)]">{d.selectedLord}</span>:{' '}
                    {d.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </JaiminiCollapsibleWindow>

      {/* Swamsha Devata Map & AK/KL Live Transit Activation */}
      {(devataMap.length > 0 || karakamshaTransit) && (
        <JaiminiCollapsibleWindow
          title="Swamsha Devata Map (Ishta, Palana & Guru)"
          subtitle="D-9 spiritual guide, livelihood protector, mentor principle & live AK/KL transit scoring"
          summaryBadge={
            karakamshaTransit
              ? `KL Transit ${karakamshaTransit.scoreDelta >= 0 ? '+' : ''}${karakamshaTransit.scoreDelta} · ${devataMap.length} devatas`
              : devataMap.map((d) => `${d.role.split(' ')[0]}: ${d.guidePlanet}`).join(' · ')
          }
          badgeTone={karakamshaTransit?.hasStrongActivation ? 'positive' : 'accent'}
          isOpen={openState.devata}
          onToggle={() => onToggle('devata')}
        >
          <div className="space-y-3">
            {karakamshaTransit && (
              <div
                className={`p-3 border text-xs space-y-1 ${
                  karakamshaTransit.hasStrongActivation
                    ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Live AK / Karakamsha Transit Activation ({karakamshaTransit.atmakaraka} →{' '}
                    {karakamshaTransit.karakamshaSignName})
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
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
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
                    <div className="text-[11px] text-[var(--text-muted)]">{item.reference}</div>
                    <p className="text-[11px] text-[var(--text-body)] leading-relaxed pt-1">
                      {item.deityLabel} — {item.theme}.
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* Optional Workbench Windows: Jaimini Raja Yogas & K.N. Rao Double Transit */}
      {showRajaAndDoubleTransit && rajaYogas.length > 0 && (
        <JaiminiCollapsibleWindow
          title="Jaimini Raja Yogas (Conjunction & Rashi Drishti)"
          subtitle="AK+AmK, AK+PK, and AmK+DK mutual combinations"
          summaryBadge={
            rajaYogas.some((r) => r.isActivatedNow)
              ? `${rajaYogas.filter((r) => r.isActivatedNow).length} active`
              : `${rajaYogas.length} natal`
          }
          badgeTone={rajaYogas.some((r) => r.isActivatedNow) ? 'positive' : 'accent'}
          isOpen={Boolean(openState.rajaYogas)}
          onToggle={() => onToggle('rajaYogas')}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {rajaYogas.map((ry) => (
              <div
                key={`${ry.pair}-${ry.connectionType}`}
                className={`p-3 border space-y-1 ${
                  ry.isActivatedNow
                    ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-faint)]'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {ry.pair} · {ry.planets[0]} + {ry.planets[1]}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--accent-primary)]">
                    {ry.connectionType}
                    {ry.isActivatedNow ? ' · Active' : ' · Natal'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{ry.meaning}</p>
              </div>
            ))}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {showRajaAndDoubleTransit && doubleTransitChecks.length > 0 && (
        <JaiminiCollapsibleWindow
          title={`K.N. Rao Double Transit${transitDateLabel ? ` (${transitDateLabel})` : ''}`}
          subtitle="Parashari aspects (Jupiter 5/7/9 · Saturn 3/7/10) across key houses and Arudha Lagna"
          summaryBadge={confirmedDtCount > 0 ? `${confirmedDtCount} confirmed` : 'Partial / pending'}
          badgeTone={confirmedDtCount > 0 ? 'positive' : 'neutral'}
          isOpen={Boolean(openState.doubleTransit)}
          onToggle={() => onToggle('doubleTransit')}
        >
          <div className="space-y-2 text-xs">
            {doubleTransitChecks.map((dt) => (
              <div
                key={dt.target}
                className={`p-3 border ${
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
                {dt.confirmed && (
                  <p className="text-[11px] text-[var(--text-body)] mt-1.5 pt-1.5 border-t border-[#4ADE80]/20 leading-relaxed">
                    {dt.practicalTrigger}
                  </p>
                )}
              </div>
            ))}
          </div>
        </JaiminiCollapsibleWindow>
      )}
      {/* Live Transit Rashi Drishti & Transit Argala */}
      {liveTransitRashiArgala.length > 0 && (
        <JaiminiCollapsibleWindow
          title={`Live Transit Rashi Drishti & Argala${transitDateLabel ? ` (${transitDateLabel})` : ''}`}
          subtitle="Transiting planets occupying, Rashi-aspecting, and casting weighted Shubha/Papa Argala onto MD, AL, UL & KL"
          summaryBadge={`${liveTransitRashiArgala.length} targets`}
          badgeTone={
            liveTransitRashiArgala.some((t) => t.transitArgalaVerdict === 'Net Supportive')
              ? 'positive'
              : 'accent'
          }
          isOpen={Boolean(openState.liveTransitArgala)}
          onToggle={() => onToggle('liveTransitArgala')}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {liveTransitRashiArgala.map((item) => (
              <div
                key={item.targetLabel}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {item.targetLabel} ({item.signName})
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      item.transitArgalaVerdict === 'Net Supportive'
                        ? 'text-[#4ADE80]'
                        : item.transitArgalaVerdict === 'Obstructed'
                          ? 'text-[#F59E0B]'
                          : 'text-[var(--accent-primary)]'
                    }`}
                  >
                    {item.transitArgalaVerdict} · {item.transitArgalaNature} (
                    {item.transitArgalaNetWeight >= 0 ? '+' : ''}
                    {item.transitArgalaNetWeight})
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{item.summary}</p>
              </div>
            ))}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* 6 Additional Classical Jaimini Rashi Dashas */}
      {extraDashas.length > 0 && (
        <JaiminiCollapsibleWindow
          title="Extended Jaimini Rashi Dashas (6 Systems)"
          subtitle="Sudasa (Sri Lagna), Mandooka, Drig, Trikona, Sthira (Brahma) & Niryana Shoola"
          summaryBadge={`${extraDashas.filter((d) => d.activeMdSign).length}/6 active`}
          badgeTone="accent"
          isOpen={Boolean(openState.extraDashas)}
          onToggle={() => onToggle('extraDashas')}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {extraDashas.map((d) => (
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
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">{d.activeRange}</div>
                )}
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed pt-0.5">
                  {d.interpretation}
                </p>
              </div>
            ))}
          </div>
        </JaiminiCollapsibleWindow>
      )}

      {/* Sri / Paka / Bhoga Lagnas, Yogadas, Brahma/Rudra/Maheswara & All 12 KL Houses */}
      <JaiminiCollapsibleWindow
        title="Classical Jaimini Tools & All 12 Karakamsha Houses"
        subtitle="Sri, Paka & Bhoga Lagnas, formal Yogadas, Brahma/Rudra/Maheswara markers & complete D-9 KL house map"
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
          {/* Sri / Paka / Bhoga Lagnas */}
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

          {/* Brahma / Rudra / Maheswara */}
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

          {/* Formal Yogada / Maharaja / Kevala Yogada */}
          {classicalTools.yogadas.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                Yogada / Maharaja Yogada / Kevala Yogada Classification
              </div>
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
            </div>
          )}

          {/* Complete 12-House Karakamsha Map */}
          <div className="space-y-2">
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
        </div>
      </JaiminiCollapsibleWindow>

      {/* Divisional Arudhas (D-9 / D-10 / D-7) & 2nd/8th-from-UL Sequence */}
      <JaiminiCollapsibleWindow
        title="Divisional Arudhas (D-9 / D-10 / D-7) & UL Sequence"
        subtitle="Arudha Padas inside Navamsha, Dashamsha & Saptamsha plus 2nd / 8th / 3rd-from-UL partnership continuity"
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
                        {kp.code} <span className="text-[var(--text-muted)] font-sans">({kp.label})</span>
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
              Upapada (UL) Multi-Stage Continuity Sequence (2nd, 8th &amp; 3rd from UL)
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
                  <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{u.guidance}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* 6 More Rashi Dashas (Pada, Navamsha, Lagnamsaka, Yogardha, Varnada, Kendraadi) */}
      <JaiminiCollapsibleWindow
        title="Additional Jaimini Rashi Dashas (6 More Systems)"
        subtitle="Pada (Padakrama), Navamsha, Lagnamsaka, Yogardha, Varnada & Kendraadi cycles"
        summaryBadge="6 systems"
        badgeTone="accent"
        isOpen={Boolean(openState.extendedDashas)}
        onToggle={() => onToggle('extendedDashas')}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {advancedTools.extraRashiDashas6.map((d) => (
            <div
              key={d.id}
              className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{d.name}</span>
                <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                  {d.activeMdSign ? `${d.activeMdSign}${d.activeAdSign ? ` / ${d.activeAdSign}` : ''}` : d.startingSign}
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">{d.focus} · {d.directionNote}</div>
              {d.activeRange && (
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  {d.activeRange}{d.houseFromLagna ? ` · H${d.houseFromLagna}` : ''}
                </div>
              )}
              <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{d.interpretation}</p>
            </div>
          ))}
        </div>
      </JaiminiCollapsibleWindow>

      {/* Three-Pair Resilience & Kaksha + Birth-Time-Sensitive Lagnas (Pranapada, Vighatika, Kunda) */}
      <JaiminiCollapsibleWindow
        title="Three-Pair Resilience, Kaksha & Pranapada / Vighatika / Kunda"
        subtitle="Non-fatalistic vitality pacing pairs plus classic Jaimini birth-time rectification anchors"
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
                <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{pt.rectificationNote}</p>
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
                  <p className="text-[11px] text-[var(--text-body)] leading-relaxed">{p.interpretation}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {advancedTools.longevityPairs.kakshaReasons.join(' ')} — {advancedTools.longevityPairs.ethicalNote}
            </p>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* Regional Chara / Narayana Variants (Interactive Selector) */}
      <JaiminiCollapsibleWindow
        title="Regional Chara / Narayana Tradition Selector"
        subtitle="Compare K.N. Rao, P.V.R. Narasimha Rao & Santhanam/S. Rath dual-lordship and AD direction rules"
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
                <p className="text-[11px] text-[var(--text-body)]">{activeVariant.aquariusReason}</p>
              </div>
            </div>
            <div className="text-[11px] text-[var(--text-body)] space-y-1 pt-1">
              <div><strong className="text-[var(--text-primary)]">AD Direction:</strong> {activeVariant.antardashaDirectionRule}</div>
              <div><strong className="text-[var(--text-primary)]">MD Duration:</strong> {activeVariant.mdDurationNote}</div>
            </div>
          </div>
        </div>
      </JaiminiCollapsibleWindow>

      {/* Divisional Argala (D-9 / D-10), Karaka Swamshas (AmK/DK/PK) & Arudha-to-Arudha Rashi Drishti Matrix */}
      <JaiminiCollapsibleWindow
        title="Divisional Argala, Karaka Swamshas & Arudha Drishti Matrix"
        subtitle="D-9/D-10 Argala weights, AmK/DK/PK D-9 mini-lagnas, and pairwise Arudha Rashi Drishti links"
        summaryBadge={`${advancedTools.extendedKarakaArgala.arudhaDrishtiMatrix.length} Arudha links · 3 Swamshas`}
        badgeTone="neutral"
        isOpen={Boolean(openState.extendedKarakaArgala)}
        onToggle={() => onToggle('extendedKarakaArgala')}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {advancedTools.extendedKarakaArgala.divisionalArgala.map((da) => (
              <div
                key={`${da.varga}-${da.targetLabel}`}
                className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{da.targetLabel}</span>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {da.netWeight >= 0 ? '+' : ''}{da.netWeight}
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
            {advancedTools.extendedKarakaArgala.karakaSwamshas.map((ks) => (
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

          {advancedTools.extendedKarakaArgala.arudhaDrishtiMatrix.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                Arudha-to-Arudha Rashi Drishti Matrix
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {advancedTools.extendedKarakaArgala.arudhaDrishtiMatrix.map((lnk) => (
                  <div
                    key={`${lnk.fromCode}-${lnk.toCode}`}
                    className="bg-[var(--bg-subtle)] border border-[var(--border-faint)] px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="font-mono text-[var(--text-primary)]">
                      {lnk.fromCode} ({lnk.fromSign.slice(0, 3)}) ↔ {lnk.toCode} ({lnk.toSign.slice(0, 3)})
                    </span>
                    <span className="text-[var(--accent-primary)] truncate">{lnk.relationship}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </JaiminiCollapsibleWindow>

      {/* Full 7-vs-8 Chara Karaka Tie-Shift Cascade */}
      <JaiminiCollapsibleWindow
        title="Full 7-vs-8 Chara Karaka Tie-Shift Cascade"
        subtitle="Side-by-side comparison of 7-Karaka vs. 8-Karaka (Rahu included) promotion & Sthira substitution"
        summaryBadge={advancedTools.karakaTieCascade.hasTie ? 'Tie Detected' : 'No Tie · 8 Slots'}
        badgeTone={advancedTools.karakaTieCascade.hasTie ? 'warning' : 'neutral'}
        isOpen={Boolean(openState.karakaTieCascade)}
        onToggle={() => onToggle('karakaTieCascade')}
      >
        <div className="space-y-3 text-xs">
          <p className="text-[11px] text-[var(--text-body)]">{advancedTools.karakaTieCascade.summary}</p>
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
                    <td className="py-1.5 pr-3 font-mono text-[var(--text-primary)]">{row.code7}: {row.planet7}</td>
                    <td className="py-1.5 pr-3 font-mono text-[var(--accent-primary)]">{row.code8}: {row.planet8}</td>
                    <td className="py-1.5 pr-3 font-mono text-[var(--text-muted)]">{row.degreeLabel}</td>
                    <td className="py-1.5 text-[var(--text-body)]">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </JaiminiCollapsibleWindow>
    </>
  );
};
