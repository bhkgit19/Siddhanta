import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import type {
  CalculationConfig,
  CalculationResult,
  ChartProfilePlaintext,
  JournalEntryPlaintext,
  TransitOverlayResult,
} from '../shared/types';
import { buildMasterVerdictReport } from '../engine/masterVerdict';
import {
  computeBrierScore,
  fitPlattCalibration,
  wilsonConfidenceInterval,
} from '../engine/journalStats';
import { useModalA11y } from '../utils/useModalA11y';

interface ConsultationReportModalProps {
  open: boolean;
  onClose: () => void;
  activeChart: ChartProfilePlaintext;
  calcResult: CalculationResult;
  config: CalculationConfig;
  transitOverlay: TransitOverlayResult | null;
  asOfDateIso: string;
  asOfTimeStr: string;
  observerTimezone: string;
  journalEntries: JournalEntryPlaintext[];
}

export const ConsultationReportModal: React.FC<ConsultationReportModalProps> = ({
  open,
  onClose,
  activeChart,
  calcResult,
  config,
  transitOverlay,
  asOfDateIso,
  asOfTimeStr,
  observerTimezone,
  journalEntries,
}) => {
  const modalRef = useModalA11y(open, onClose);
  const [copied, setCopied] = useState(false);

  const reportData = useMemo(() => {
    const calibrationModel = fitPlattCalibration(journalEntries);
    const verdict = buildMasterVerdictReport({
      natalChart: calcResult,
      transitOverlay,
      targetDateIso: asOfDateIso,
      targetTimeStr: asOfTimeStr,
      observerTimezone,
      birthDateIso: activeChart.birthDate,
      calibrationModel,
    });
    const resolved = journalEntries.filter(
      (e) => e.status === 'hit' || e.status === 'miss',
    );
    const hits = resolved.filter((e) => e.status === 'hit').length;
    const hitRate = resolved.length > 0 ? hits / resolved.length : 0;
    const ci = wilsonConfidenceInterval(hits, resolved.length);
    const brier = computeBrierScore(
      resolved.map((e) => ({
        prob:
          typeof e.predictionSnapshot?.rawScore === 'number'
            ? e.predictionSnapshot.rawScore / 100
            : e.priorProbability,
        outcome: e.status === 'hit' ? 1 : 0,
      })),
    );
    return { verdict, resolvedCount: resolved.length, hitRate, ci, brier };
  }, [calcResult, transitOverlay, asOfDateIso, asOfTimeStr, observerTimezone, journalEntries]);

  if (!open) return null;

  const { verdict } = reportData;

  const buildMarkdown = () => {
    const lines: string[] = [
      `# Siddhanta Consultation Summary — ${activeChart.displayName}`,
      '',
      `- **Birth Data:** ${activeChart.birthDate} ${activeChart.birthTime} · ${activeChart.placeName} (${activeChart.latitude.toFixed(4)}, ${activeChart.longitude.toFixed(4)})`,
      `- **Timezone:** ${calcResult.timezone.ianaZone} (${calcResult.timezone.offsetLabel})`,
      `- **Lagna (Ascendant):** ${calcResult.ascendant.signName} ${calcResult.ascendant.degreeFormatted} (${calcResult.ascendant.nakshatraName} P${calcResult.ascendant.pada})`,
      `- **Active Engine & Config:** ${calcResult.engineVersion} · ${calcResult.ayanamsaName} · ${calcResult.houseSystemName} · ${config.nodeMode === 'true' ? 'True Nodes' : 'Mean Nodes'}`,
      `- **As-Of Basis:** ${asOfDateIso} ${asOfTimeStr} (${observerTimezone})`,
      `- **Calculated At:** ${calcResult.computedAtIso}`,
      `- **Birth-Time Stability:** ${verdict.stability.label} — ${verdict.stability.detail}`,
      '',
      '## 3 Things to Know Today',
      ...verdict.threeThingsToday.map((item, idx) => `${idx + 1}. ${item}`),
      '',
      '## Executive Verdict Summary',
      verdict.executiveSynthesis,
      '',
      '## Life Domain Verdicts (Signal Index 0–100)',
      ...verdict.domains.map((d) => {
        const calText = d.calibratedProbability
          ? ` · Calibrated ~${d.calibratedProbability.probabilityPercent}% (95% CI ${d.calibratedProbability.wilsonLowPercent}–${d.calibratedProbability.wilsonHighPercent}%, n=${d.calibratedProbability.sampleSize})`
          : '';
        return `- **${d.label}:** Signal Index ${d.masterScore}/100 (${d.status}${calText}) — ${d.plainEnglishSummary}`;
      }),
      '',
      '## Planetary Positions (Sidereal D-1)',
      '| Planet | Sign & Degree | House | Nakshatra | Motion / Status |',
      '| --- | --- | --- | --- | --- |',
      ...calcResult.planets.map(
        (p) =>
          `| ${p.id} | ${p.signName} ${p.degreeFormatted} | H${p.wholeSignHouse} | ${p.nakshatraName} P${p.pada} | ${p.isRetrograde ? 'Retrograde' : 'Direct'}${p.isCombust ? ', Combust' : ''} |`,
      ),
      '',
      '## Limitations & Reproducibility Notice',
      'Classical Jyotish calculations are deterministic outputs of Swiss Ephemeris positions and traditional interpretive rules. Signal Indices are heuristic convergence scores unless empirically calibrated against logged outcomes. Not a substitute for medical, legal, or financial advice.',
    ];
    return lines.join('\n');
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdown());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in iframe; fallback to download
      handleDownloadFile(buildMarkdown(), 'text/markdown;charset=utf-8', 'md');
    }
  };

  const handleDownloadFile = (content: string, mime: string, ext: string) => {
    const slug = activeChart.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `siddhanta-${slug || 'chart'}-${asOfDateIso}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const payload = {
      exportedAtIso: new Date().toISOString(),
      engineVersion: calcResult.engineVersion,
      calculatedAtIso: calcResult.computedAtIso,
      asOf: { dateIso: asOfDateIso, timeStr: asOfTimeStr, observerTimezone },
      config,
      chart: {
        displayName: activeChart.displayName,
        birthDate: activeChart.birthDate,
        birthTime: activeChart.birthTime,
        placeName: activeChart.placeName,
        latitude: activeChart.latitude,
        longitude: activeChart.longitude,
        timezone: calcResult.timezone,
        isBirthTimeUnknown: Boolean(activeChart.isBirthTimeUnknown),
      },
      ascendant: calcResult.ascendant,
      planets: calcResult.planets,
      verdict: {
        stability: verdict.stability,
        threeThingsToday: verdict.threeThingsToday,
        executiveSynthesis: verdict.executiveSynthesis,
        domains: verdict.domains,
      },
    };
    handleDownloadFile(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8', 'json');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consultation-report-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl shadow-2xl print:max-h-none print:border-0 print:shadow-none print:bg-white print:text-black"
      >
        <div className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-6 py-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <h2
              id="consultation-report-title"
              className="font-display text-xl font-semibold text-[var(--text-primary)]"
            >
              Consultation Summary &amp; Export
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Print/PDF, shareable Markdown, or reproducible JSON snapshot
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[var(--tone-success)]" aria-hidden="true" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy Markdown
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" /> JSON
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report modal"
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 sm:p-8 space-y-6 text-sm consultation-print-root">
          <div className="border-b border-[var(--border-subtle)] pb-4 space-y-1.5">
            <p className="text-xs uppercase tracking-wider text-[var(--accent-secondary)] font-semibold">
              Siddhanta · Consultation Summary
            </p>
            <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              {activeChart.displayName}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
              {activeChart.birthDate} {activeChart.birthTime} · {activeChart.placeName} ·{' '}
              {calcResult.timezone.ianaZone} ({calcResult.timezone.offsetLabel})
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Lagna:{' '}
              <strong className="text-[var(--text-primary)]">
                {calcResult.ascendant.signName} {calcResult.ascendant.degreeFormatted}
              </strong>{' '}
              ({calcResult.ascendant.nakshatraName} P{calcResult.ascendant.pada}) · Stability:{' '}
              <strong className="text-[var(--text-primary)]">{verdict.stability.label}</strong>
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">
              3 Things to Know ({asOfDateIso})
            </h4>
            <ol className="list-decimal list-inside space-y-1.5 text-sm text-[var(--text-primary)] leading-relaxed">
              {verdict.threeThingsToday.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">
              Life Domain Signal Index (0–100)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {verdict.domains.map((dom) => (
                <div
                  key={dom.domainId}
                  className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-1"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{dom.label}</span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[var(--accent-primary)]">
                      {dom.masterScore}/100 · {dom.status}
                    </span>
                  </div>
                  {dom.calibratedProbability && (
                    <p className="text-[11px] font-mono tabular-nums text-[var(--tone-positive)]">
                      Calibrated probability: ~{dom.calibratedProbability.probabilityPercent}%
                      (95% CI {dom.calibratedProbability.wilsonLowPercent}–
                      {dom.calibratedProbability.wilsonHighPercent}%, n=
                      {dom.calibratedProbability.sampleSize})
                    </p>
                  )}
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {dom.plainEnglishSummary}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">
              Sidereal Planetary Positions (D-1)
            </h4>
            <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 px-3">Planet</th>
                    <th className="py-2 px-3">Sign &amp; Degree</th>
                    <th className="py-2 px-3">House</th>
                    <th className="py-2 px-3">Nakshatra</th>
                    <th className="py-2 px-3">Motion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-faint)]">
                  {calcResult.planets.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-3 font-medium text-[var(--text-primary)]">{p.id}</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-[var(--text-primary)]">
                        {p.signName} {p.degreeFormatted}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums">H{p.wholeSignHouse}</td>
                      <td className="py-2 px-3">
                        {p.nakshatraName} P{p.pada}
                      </td>
                      <td className="py-2 px-3 text-[var(--text-muted)]">
                        {p.isRetrograde ? 'Retrograde' : 'Direct'}
                        {p.isCombust ? ' · Combust' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {reportData.resolvedCount > 0 && reportData.ci && (
            <div className="text-xs text-[var(--text-secondary)] rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3.5">
              Personal Journal Track Record: {Math.round(reportData.hitRate * 100)}% hit
              rate (n={reportData.resolvedCount}, 95% CI {Math.round(reportData.ci.low * 100)}–
              {Math.round(reportData.ci.high * 100)}%)
              {reportData.brier !== null ? ` · Brier ${reportData.brier.toFixed(3)}` : ''}.
            </div>
          )}

          <div className="border-t border-[var(--border-subtle)] pt-4 text-[11px] text-[var(--text-muted)] space-y-1">
            <p className="font-mono tabular-nums">
              Calculated at {calcResult.computedAtIso} · {calcResult.engineVersion} ·{' '}
              {calcResult.ayanamsaName} · {calcResult.houseSystemName} ·{' '}
              {config.nodeMode === 'true' ? 'True Nodes' : 'Mean Nodes'} · As of {asOfDateIso}{' '}
              {asOfTimeStr} ({observerTimezone})
            </p>
            <p>
              Limitations: Astrological synthesis is a reflective and traditional timing tool.
              Signal Index scores represent multi-method agreement (0–100), not calibrated event
              probabilities unless calibrated from logged outcomes. Do not use as medical, legal, or
              financial advice.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
