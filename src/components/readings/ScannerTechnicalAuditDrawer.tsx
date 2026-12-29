import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { EventDomainScanReport, FutureEventScanResult } from '../../shared/types';
import { verdictColorClasses } from './scannerFormatters';

interface ScannerTechnicalAuditDrawerProps {
  scanResult: FutureEventScanResult;
  activeDomain: EventDomainScanReport;
  open: boolean;
  onToggle: () => void;
  onInspectPeakDate: (dateIso: string) => void;
}

export const ScannerTechnicalAuditDrawer: React.FC<ScannerTechnicalAuditDrawerProps> = ({
  scanResult,
  activeDomain,
  open,
  onToggle,
  onInspectPeakDate,
}) => {
  return (
    <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-subtle)] transition-colors"
      >
        <div className="flex items-center gap-2">
          {open ? (
            <ChevronDown className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
          )}
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Scanner Technical Audit &amp; {activeDomain.label} Checkpoint Matrix (
            {activeDomain.timelineSamples.length} dates)
          </span>
        </div>
        <span className="text-[11px] font-mono text-[var(--text-muted)]">
          {scanResult.ayanamsaName}
        </span>
      </button>

      {open && (
        <div className="px-5 pb-5 pt-2 border-t border-[var(--border-faint)] space-y-5">
          <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3.5 text-xs space-y-1">
            <div className="font-mono text-[11px] text-[var(--accent-primary)]">
              Natal Promise Basis · Primary H{activeDomain.primaryCusp} · Supportive H
              {activeDomain.supportiveHouses.join(', H')} · Counter H
              {activeDomain.counterHouses.join(', H')}
            </div>
            <p className="text-[var(--text-body)] leading-relaxed">
              {activeDomain.natalPromiseNote}
            </p>
          </div>

          {/* Mobile Card Layout */}
          <div className="md:hidden space-y-2.5">
            {activeDomain.timelineSamples.map((pt) => {
              const tone = verdictColorClasses(pt.verdict);
              return (
                <div
                  key={pt.dateIso}
                  className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-faint)] p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="font-semibold text-[var(--text-primary)]">{pt.dateIso}</span>
                    <span className={`font-semibold ${tone.text}`}>
                      Idx {pt.convergenceScore}/100 ({pt.systemsAgreeing}/4)
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    KP {pt.kpScore} · Jai {pt.jaiminiScore} · BPHS {pt.bphsScore} · BNN{' '}
                    {pt.bnnScore}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="truncate">{pt.vimshottariChain}</span>
                    <button
                      type="button"
                      onClick={() => onInspectPeakDate(pt.dateIso)}
                      className="text-[var(--accent-primary)] font-medium shrink-0"
                    >
                      Jump →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 pr-2">Vimshottari</th>
                  <th className="py-2 pr-2">Chara</th>
                  <th className="py-2 pr-2 text-right">KP</th>
                  <th className="py-2 pr-2 text-right">Jai</th>
                  <th className="py-2 pr-2 text-right">BPHS</th>
                  <th className="py-2 pr-2 text-right">BNN</th>
                  <th className="py-2 pr-2 text-right">Idx</th>
                  <th className="py-2 pr-2">Sensitive</th>
                  <th className="py-2 pr-2">Jup/Sat</th>
                  <th className="py-2 text-right">Go</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-faint)] font-mono tabular-nums text-[10.5px]">
                {activeDomain.timelineSamples.map((pt) => {
                  const tone = verdictColorClasses(pt.verdict);
                  const sensDelta = pt.parashariSensitiveDelta ?? 0;
                  const sensLead = pt.parashariTransitHighlights?.[0];
                  return (
                    <tr key={pt.dateIso} className="hover:bg-[var(--bg-subtle)]">
                      <td className="py-2 pr-2 text-[var(--text-primary)] whitespace-nowrap">
                        {pt.dateIso}
                      </td>
                      <td className="py-2 pr-2 text-[var(--text-body)] whitespace-nowrap">
                        {pt.vimshottariChain}
                      </td>
                      <td className="py-2 pr-2 text-[var(--text-muted)] whitespace-nowrap">
                        {pt.charaChain}
                      </td>
                      <td className="py-2 pr-2 text-right text-[var(--text-body)]">{pt.kpScore}</td>
                      <td className="py-2 pr-2 text-right text-[var(--text-body)]">
                        {pt.jaiminiScore}
                      </td>
                      <td className="py-2 pr-2 text-right text-[var(--text-body)]">
                        {pt.bphsScore}
                      </td>
                      <td className="py-2 pr-2 text-right text-[var(--text-body)]">
                        {pt.bnnScore}
                      </td>
                      <td className={`py-2 pr-2 text-right font-semibold whitespace-nowrap ${tone.text}`}>
                        {pt.convergenceScore} ({pt.systemsAgreeing}/4)
                      </td>
                      <td className="py-2 pr-2 max-w-[165px] truncate">
                        <span
                          className={
                            sensDelta > 0
                              ? 'text-[var(--tone-positive)]'
                              : sensDelta < 0
                                ? 'text-[var(--tone-warning)]'
                                : 'text-[var(--text-muted)]'
                          }
                          title={pt.parashariTransitHighlights?.join(' · ') || 'Clear'}
                        >
                          {sensDelta > 0 ? `+${sensDelta}` : sensDelta}
                          {sensLead ? ` · ${sensLead}` : ' · Clear'}
                        </span>
                      </td>
                      <td className="py-2 pr-2 text-[var(--text-muted)] whitespace-nowrap">
                        {pt.jupiterSign.slice(0, 3)}/{pt.saturnSign.slice(0, 3)}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectPeakDate(pt.dateIso)}
                          className="text-[var(--accent-primary)] hover:underline"
                        >
                          →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--border-faint)]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Classical Convergence Citations
            </div>
            <ul className="space-y-1 text-[11px] text-[var(--text-muted)] leading-relaxed list-disc pl-4">
              {scanResult.classicalCitations.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};
