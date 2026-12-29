import type {
  DashaLordSensitiveTransitHit,
  DashaPeriodSensitiveTransitWindow,
} from '../../shared/types';
import { trimToMaxSentences, type SemanticTone } from '../../utils/dashaViewModel';

export function toneDotClass(tone: SemanticTone): string {
  if (tone === 'supportive') return 'bg-[var(--tone-positive)]';
  if (tone === 'peak') return 'bg-[var(--accent-primary)]';
  return 'bg-[var(--tone-warning)]';
}

export function toneBadgeClass(tone: SemanticTone): string {
  if (tone === 'supportive') {
    return 'bg-[var(--tone-positive-bg)] text-[var(--tone-positive)] border-[var(--tone-positive-border)]';
  }
  if (tone === 'peak') {
    return 'bg-[var(--accent-wash)] text-[var(--accent-primary)] border-[var(--accent-border)]';
  }
  return 'bg-[var(--tone-warning-bg)] text-[var(--tone-warning)] border-[var(--tone-warning-border)]';
}

export function toneBorderAccentClass(tone: SemanticTone): string {
  if (tone === 'supportive') return 'border-l-[var(--tone-positive)]';
  if (tone === 'peak') return 'border-l-[var(--accent-primary)]';
  return 'border-l-[var(--tone-danger)]';
}

export function findMatchingActiveHit(
  hits: DashaLordSensitiveTransitHit[],
  w: DashaPeriodSensitiveTransitWindow,
  transitDate: string,
): DashaLordSensitiveTransitHit | undefined {
  if (transitDate < w.startDateIso || transitDate > w.endDateIso) return undefined;
  return hits.find(
    (h) =>
      h.planet === w.planet &&
      h.zoneId === w.zoneId &&
      h.referenceBasis === w.referenceBasis &&
      (!h.bandDegreeRange || !w.bandLabel || w.bandLabel.includes(h.bandDegreeRange)),
  );
}

export function buildWindowPredictionCopy(
  w: DashaPeriodSensitiveTransitWindow,
  mergedRoleLabel: string,
  matchingHit?: DashaLordSensitiveTransitHit,
): { takeaway: string; advice: string } {
  const retroNote = w.isThreeActRetroLoop
    ? ` Expect a ${w.passCount ?? 3}-pass retrograde cycle across ${w.startDateIso} → ${w.endDateIso} peaking around ${w.peakDateIso}.`
    : ` Tightest activation occurs around ${w.peakDateIso} (${w.durationDays}d window).`;

  const takeaway = w.bluntBrief
    ? trimToMaxSentences(`${w.bluntBrief}${retroNote}`, 2)
    : `${mergedRoleLabel} ${w.planet} activates the ${w.zoneName} (${w.referenceBasis}) band, marking a notable ${w.severity.toLowerCase()} window.${retroNote}`;

  if (matchingHit?.hardActionAdvice) {
    return { takeaway, advice: trimToMaxSentences(matchingHit.hardActionAdvice, 2) };
  }

  let advice: string;
  switch (w.zoneId) {
    case 'navamsha_73':
      advice =
        w.severity === 'Disruptive Bhagyodaya'
          ? 'Pursue high-value opportunities decisively while keeping budgets, contracts, and sleep disciplined so sudden friction does not erode gains.'
          : 'Schedule career pitches, key decisions, and visible milestones near the peak date while locking in long-term commitments cleanly.';
      break;
    case 'drekkana_22':
      advice =
        'Protect rest, avoid risky travel or physical overexertion, and double-check health, legal, and financial paperwork during this band.';
      break;
    case 'navamsha_64':
      advice =
        'Avoid impulsive commitments or escalated disputes; favor conservative pacing, backup plans, and steady routine until this crossing clears.';
      break;
    case 'navamsha_55':
      advice =
        'Keep partnership and family expectations explicit, listen before reacting, and let major relationship agreements settle past the peak date.';
      break;
    case 'navamsha_88':
      advice =
        'Maintain liquidity and schedule buffers for unexpected pivots; postpone irreversible bets until the exact peak passes.';
      break;
    case 'navamsha_108':
      advice =
        'Close pending obligations cleanly rather than forcing premature starts; simplify commitments to preserve clarity for the next cycle.';
      break;
    default:
      advice =
        'Pace major decisions carefully around the peak date and verify practical details before committing.';
      break;
  }

  return { takeaway, advice };
}
