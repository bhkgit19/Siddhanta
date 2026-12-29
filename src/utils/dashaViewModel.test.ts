import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  DashaLordSensitiveTransitHit,
  DashaLordTransitStatusRow,
  DashaPeriodSensitiveTransitWindow,
  DashaSpecialPointSignal,
} from '../shared/types';
import {
  buildExtendedSensitiveTableRows,
  mergeSensitiveTransitHits,
  mergeLiveStatuses,
  mergePeriodCrossingWindows,
  groupExtendedSensitiveSignals,
  trimToMaxSentences,
} from './dashaViewModel';

function makeHit(
  overrides: Partial<DashaLordSensitiveTransitHit>,
): DashaLordSensitiveTransitHit {
  return {
    id: 'hit-1',
    dashaRole: 'Mahadasha',
    planet: 'Mars',
    zoneId: 'navamsha_73',
    zoneName: '73rd Navamsha',
    referenceBasis: 'Moon',
    bandZodiacSign: 'Pisces',
    bandDegreeRange: '13°20′–16°40′',
    divisionalSignName: 'Scorpio',
    divisionalChart: 'D9',
    transitSignName: 'Pisces',
    transitDegreeFormatted: '14°52′',
    isRetrograde: false,
    isAlsoNatalLordOfZone: false,
    natalHousesRuled: [5, 12],
    natalHouseOccupied: 10,
    natalDignity: 'Friend',
    severity: 'Bhagyodaya Trigger',
    headline: 'Mars triggers 73rd Navamsha (Moon)',
    bluntPrediction:
      'Mars aligns with the 73rd Navamsha from Moon to trigger fortune and career uplift. Expect decisive breakthroughs across dharma and leadership. Secondary detail sentence.',
    domainImpacts: {
      healthAndBody: 'High energy.',
      careerAndMoney: 'Strong leadership visibility.',
      relationshipsAndMind: 'Confident and clear.',
    },
    hardActionAdvice: 'Act decisively on high-value goals during this exact 3°20′ pass.',
    ...overrides,
  };
}

test('mergeSensitiveTransitHits merges identical MD and PD Mars hits into ONE card labeled Active for MD & PD: Mars', () => {
  const mdHit = makeHit({ id: 'md-mars-73', dashaRole: 'Mahadasha' });
  const pdHit = makeHit({ id: 'pd-mars-73', dashaRole: 'Pratyantardasha' });
  const saturnHit = makeHit({
    id: 'ad-sat-64',
    dashaRole: 'Antardasha',
    planet: 'Saturn',
    zoneId: 'navamsha_64',
    zoneName: '64th Navamsha',
    referenceBasis: 'Lagna',
    bandZodiacSign: 'Aquarius',
    bandDegreeRange: '03°20′–06°40′',
    severity: 'High Alert',
  });

  const merged = mergeSensitiveTransitHits([mdHit, pdHit, saturnHit]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].mergedRoleBadge, 'Active for MD & PD: Mars');
  assert.deepEqual(merged[0].mergedRoles, ['MD', 'PD']);
  assert.equal(merged[0].tone, 'supportive');
  // Concise summary capped to 2 sentences
  assert.ok(!merged[0].conciseSummary.includes('Secondary detail sentence.'));

  assert.equal(merged[1].mergedRoleBadge, 'Active for AD: Saturn');
  assert.equal(merged[1].tone, 'caution');
});

test('mergeLiveStatuses collapses duplicate planet rows across MD & PD while keeping unique hits', () => {
  const hit = makeHit({});
  const rows: DashaLordTransitStatusRow[] = [
    {
      dashaRole: 'Mahadasha',
      planet: 'Mars',
      transitSignName: 'Pisces',
      transitDegreeFormatted: '14°52′',
      isRetrograde: false,
      activeHits: [hit],
      nearestZoneLabel: '73rd Navamsha (Moon)',
      nearestDistanceDeg: 0,
    },
    {
      dashaRole: 'Pratyantardasha',
      planet: 'Mars',
      transitSignName: 'Pisces',
      transitDegreeFormatted: '14°52′',
      isRetrograde: false,
      activeHits: [makeHit({ dashaRole: 'Pratyantardasha' })],
      nearestZoneLabel: '73rd Navamsha (Moon)',
      nearestDistanceDeg: 0,
    },
    {
      dashaRole: 'Antardasha',
      planet: 'Saturn',
      transitSignName: 'Pisces',
      transitDegreeFormatted: '08°10′',
      isRetrograde: false,
      activeHits: [],
      nearestZoneLabel: '73rd Navamsha (Moon)',
      nearestDistanceDeg: 5.2,
    },
  ];

  const merged = mergeLiveStatuses(rows);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].planet, 'Mars');
  assert.equal(merged[0].mergedRoleLabel, 'MD & PD');
  assert.deepEqual(merged[0].uniqueHitLabels, ['73rd Navamsha (Moon)']);
  assert.equal(merged[1].planet, 'Saturn');
  assert.equal(merged[1].statusLabel, 'Clear');
});

test('mergePeriodCrossingWindows merges identical MD & PD crossing rows', () => {
  const base: DashaPeriodSensitiveTransitWindow = {
    id: 'w1',
    dashaRole: 'Mahadasha',
    planet: 'Mars',
    zoneId: 'navamsha_73',
    zoneName: '73rd Navamsha',
    referenceBasis: 'Moon',
    startDateIso: '2026-04-01',
    endDateIso: '2026-04-06',
    peakDateIso: '2026-04-03',
    durationDays: 5,
    hasRetrogradePass: false,
    severity: 'Bhagyodaya Trigger',
    bandLabel: 'Pisces 13°20′–16°40′',
    bluntBrief: 'Breakthrough pass.',
  };

  const merged = mergePeriodCrossingWindows([
    base,
    { ...base, id: 'w2', dashaRole: 'Pratyantardasha' },
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].mergedRoleLabel, 'MD & PD');
});

test('groupExtendedSensitiveSignals deduplicates and partitions signals into 3 clean groups', () => {
  const signals: DashaSpecialPointSignal[] = [
    {
      id: 's1',
      category: 'Special Nakshatra Transit',
      label: '10th Karma Nakshatra',
      planet: 'Mars',
      roleTag: 'Mahadasha',
      tone: 'Turning Point',
      headline: 'Mars transiting 10th Karma Nakshatra',
      detail: 'Career execution window.',
      plainAdvice: 'Focus on top work milestones.',
      scoreDelta: 3,
    },
    {
      id: 's2',
      category: 'Special Nakshatra Transit',
      label: '10th Karma Nakshatra',
      planet: 'Mars',
      roleTag: 'Pratyantardasha',
      tone: 'Turning Point',
      headline: 'Mars transiting 10th Karma Nakshatra',
      detail: 'Career execution window.',
      plainAdvice: 'Focus on top work milestones.',
      scoreDelta: 3,
    },
    {
      id: 's3',
      category: 'Fixed Segment (Natal)',
      label: 'Pushkara Navamsha',
      planet: 'Jupiter',
      roleTag: 'Antardasha',
      tone: 'Supportive',
      headline: 'Natal Jupiter in Pushkara Navamsha',
      detail: 'Protective nourishment.',
      plainAdvice: 'Lean on mentorship.',
      scoreDelta: 4,
    },
    {
      id: 's4',
      category: 'Fixed Segment (Natal)',
      label: 'Mrityu Bhaga',
      planet: 'Saturn',
      roleTag: 'Antardasha',
      tone: 'Watchful',
      headline: 'Natal Saturn near Mrityu Bhaga',
      detail: 'Requires steady health pacing.',
      plainAdvice: 'Avoid overexertion.',
      scoreDelta: -3,
    },
  ];

  const groups = groupExtendedSensitiveSignals(signals);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].id, 'active_transit');
  assert.equal(groups[0].items.length, 1);
  assert.equal(groups[0].items[0].mergedRoleTag, 'MD & PD');
  assert.equal(groups[1].id, 'natal_strengths');
  assert.equal(groups[1].items.length, 1);
  assert.equal(groups[2].id, 'cautions');
  assert.equal(groups[2].items.length, 1);
});

test('trimToMaxSentences cleanly caps long prose to 2 sentences without splitting on classical abbreviations', () => {
  const input = 'First crisp sentence. Second crisp sentence! Third extra sentence.';
  assert.equal(trimToMaxSentences(input, 2), 'First crisp sentence. Second crisp sentence!');

  const cited =
    'For Taurus Lagna (BPHS Vol. 1 Ch. 34, K. N. Rao & R. G. Rao): Venus acts as functional benefic. Second clear sentence follows here. Third sentence trimmed.';
  assert.equal(
    trimToMaxSentences(cited, 2),
    'For Taurus Lagna (BPHS Vol. 1 Ch. 34, K. N. Rao & R. G. Rao): Venus acts as functional benefic. Second clear sentence follows here.',
  );
});

test('buildExtendedSensitiveTableRows deduplicates roles, formats trajectory & natal windows, and orders active transits first', () => {
  const signals: DashaSpecialPointSignal[] = [
    {
      id: 'natal-pn-md',
      category: 'Fixed Segment (Natal)',
      label: 'Natal Pushkara Navamsha (Taurus 3rd Pada)',
      planet: 'Jupiter',
      roleTag: 'Mahadasha Lord',
      tone: 'Supportive',
      headline: 'Mahadasha lord Jupiter occupies Pushkara Navamsha',
      detail: 'Protective nourishment throughout the period.',
      plainAdvice: 'Build steady foundations.',
      scoreDelta: 2,
      windowStartIso: '2026-01-01',
      windowEndIso: '2026-12-31',
      durationDays: 365,
      windowLabel: 'Active Dasha Period',
    },
    {
      id: 'tr-sn10-md',
      category: 'Special Nakshatra Transit',
      label: '10th Karma Nakshatra · Pushya (Cancer 10°15′)',
      planet: 'Mars',
      roleTag: 'Mahadasha Lord · Date-Trigger',
      tone: 'Turning Point',
      headline: 'Transiting Mars in 10th Karma Nakshatra: High-drive execution',
      detail: 'Strong work momentum.',
      plainAdvice: 'Prioritize key deliverables.',
      scoreDelta: 3,
      windowStartIso: '2026-06-05',
      windowEndIso: '2026-06-22',
      peakDateIso: '2026-06-14',
      durationDays: 18,
      windowLabel: '~10–20d / star',
      specialNakshatraMeta: {
        countFromMoon: 10,
        nakshatraName: 'Pushya',
        taraPositionNote: 'Sampat Tara',
        speedTier: 'Fast Mover (Exact Date-Trigger)',
        durationHint: '~10–20 days per Nakshatra',
        isDashaLordMultiplied: true,
        isPriorityDashaStar: true,
        bavBindus: 5,
        savBindus: 31,
        ashtakavargaVerdict: 'Strong Support (5/8 BAV ≥ 4)',
        pairedSlowMovers: [],
      },
    },
    {
      id: 'tr-sn10-pd',
      category: 'Special Nakshatra Transit',
      label: '10th Karma Nakshatra · Pushya (Cancer 10°15′)',
      planet: 'Mars',
      roleTag: 'Pratyantardasha Lord · Date-Trigger',
      tone: 'Turning Point',
      headline: 'Transiting Mars in 10th Karma Nakshatra: High-drive execution',
      detail: 'Strong work momentum.',
      plainAdvice: 'Prioritize key deliverables.',
      scoreDelta: 3,
      windowStartIso: '2026-06-05',
      windowEndIso: '2026-06-22',
      peakDateIso: '2026-06-14',
      durationDays: 18,
      windowLabel: '~10–20d / star',
    },
  ];

  const rows = buildExtendedSensitiveTableRows(signals, {
    transitDate: '2026-06-10',
    periodStartIso: '2026-01-01',
    periodEndIso: '2026-12-31',
  });

  assert.equal(rows.length, 2);
  // Active transit comes first, with MD & PD merged cleanly
  assert.equal(rows[0].planet, 'Mars');
  assert.equal(rows[0].mergedRoleTag, 'MD & PD');
  assert.equal(rows[0].primaryPointLabel, '10th Karma Nakshatra · Pushya');
  assert.ok(rows[0].pointSubLabel.includes('Cancer 10°15′'));
  assert.ok(rows[0].pointSubLabel.includes('BAV 5/8'));
  assert.equal(rows[0].windowDisplay, '2026-06-05 → 2026-06-22');
  assert.equal(rows[0].windowDurationDays, 18);
  assert.equal(rows[0].peakDateIso, '2026-06-14');
  assert.equal(rows[0].isTransitSignal, true);

  // Natal strength second with full Dasha period window and no transit peak jump
  assert.equal(rows[1].planet, 'Jupiter');
  assert.equal(rows[1].mergedRoleTag, 'MD');
  assert.equal(rows[1].windowDisplay, '2026-01-01 → 2026-12-31');
  assert.equal(rows[1].windowDurationDays, 365);
  assert.equal(rows[1].peakDateIso, null);
  assert.equal(rows[1].isTransitSignal, false);

  // Nested parentheses (Gandanta) and Yogi Planet sub-label formatting
  const nestedRows = buildExtendedSensitiveTableRows(
    [
      {
        id: 'tr-gd-sun',
        category: 'Fixed Segment (Transit)',
        label: 'Transit Gandanta (Jyeshtha–Mula (Scorpio/Sagittarius))',
        planet: 'Sun',
        roleTag: 'Pratyantardasha Transit',
        tone: 'Turning Point',
        headline: 'Transiting Sun crosses Gandanta',
        detail: 'Volatile boundary crossing.',
        plainAdvice: 'Pause major decisions.',
        scoreDelta: -2,
        windowStartIso: '2026-12-13',
        windowEndIso: '2026-12-19',
        peakDateIso: '2026-12-16',
        durationDays: 7,
        windowLabel: 'Junction crossing on 2026-12-19',
      },
      {
        id: 'yogi-mars',
        category: 'Yogi / Avayogi',
        label: 'Active Yogi Planet (Mars)',
        planet: 'Mars',
        roleTag: 'Mahadasha Lord',
        tone: 'Supportive',
        headline: 'Mahadasha lord Mars is your natal Yogi Planet',
        detail: 'Natural flow and support.',
        plainAdvice: 'Lean forward on partnerships.',
        scoreDelta: 4,
      },
    ],
    {
      transitDate: '2026-12-19',
      periodStartIso: '2026-12-12',
      periodEndIso: '2026-12-31',
    },
  );
  assert.equal(nestedRows[0].primaryPointLabel, 'Transit Gandanta');
  assert.equal(nestedRows[0].pointSubLabel, 'Jyeshtha–Mula (Scorpio/Sagittarius)');
  assert.equal(nestedRows[0].windowSubNote, 'Junction crossing');
  assert.equal(nestedRows[1].primaryPointLabel, 'Active Yogi Planet');
  assert.equal(nestedRows[1].pointSubLabel, 'Natal Yogi Flow & Support Lord');
});
