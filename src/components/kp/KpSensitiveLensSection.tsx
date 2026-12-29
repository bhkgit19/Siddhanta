import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { KpGeneralPredictionsReport } from '../../engine/kpPredictions';
import { useExperienceMode } from '../../utils/experienceMode';

interface KpSensitiveLensSectionProps {
  items: KpGeneralPredictionsReport['sensitiveTimingLens'];
}

export function KpSensitiveLensSection({ items }: KpSensitiveLensSectionProps) {
  const { isPro } = useExperienceMode();
  const [expanded, setExpanded] = useState<boolean>(isPro);

  useEffect(() => {
    setExpanded(isPro);
  }, [isPro]);

  return (
    <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 text-left group"
      >
        <div className="space-y-0.5 min-w-0">
          <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
            Tara Chakra &amp; Sensitive Turning Points ({items.length} lenses)
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {isPro
              ? 'Navatara · 22nd D-3 · 55th–108th D-9 · Fixed Degrees · Special Stars · Bhrigu Bindu · Yogi/Avayogi'
              : expanded
                ? 'Showing the extra birth-star and sensitive-degree signals folded into your milestones.'
                : 'Technical birth-star and degree checks already folded into your timeline. Switch to Pro or expand to inspect.'}
          </p>
        </div>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
          {items.map((item) => (
            <div
              key={item.label}
              className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-1"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">{item.label}</div>
              <div className="text-xs font-medium text-[var(--accent-primary)]">{item.highlight}</div>
              <p className="text-xs text-[var(--text-body)] leading-relaxed pt-0.5">
                {item.guidance}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
