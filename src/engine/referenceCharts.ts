import type { ChartProfilePlaintext, JournalEntryPlaintext } from '../shared/types.ts';

export const DEFAULT_CONFIG = {
  ayanamsa: 'lahiri' as const,
  houseSystem: 'whole_sign' as const,
  nodeMode: 'true' as const,
  dashaYearMode: 'solar_365_2425' as const,
};

/**
 * Trusted historical reference charts used both for automated Swiss Ephemeris
 * regression tests and as immediate interactive examples on first load.
 */
export const REFERENCE_CHARTS: ChartProfilePlaintext[] = [
  {
    id: 'ref-india-1947',
    displayName: 'India Independence (Reference Chart)',
    birthDate: '1947-08-15',
    birthTime: '00:00:00',
    uncertaintyMinutes: 5,
    placeName: 'New Delhi, India',
    latitude: 28.6139,
    longitude: 77.209,
    config: { ...DEFAULT_CONFIG },
    isSelf: true,
    subjectConsentRecorded: true,
    consentNote: 'Public historical state event (15 Aug 1947, 00:00 IST, New Delhi).',
    researchConsentOptIn: true,
    notes:
      'Classic Parashari verification chart: Taurus Lagna (~7°44′), 5-planet stellium in Cancer (Sun, Moon, Saturn, Mercury, Venus), Pushya Nakshatra Moon, Saturn Mahadasha at birth.',
    isReferenceDemo: true,
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ref-nyc-dst-1955',
    displayName: 'Historical DST Benchmark (NYC 1955)',
    birthDate: '1955-06-15',
    birthTime: '12:00:00',
    uncertaintyMinutes: 5,
    placeName: 'New York, USA',
    latitude: 40.7128,
    longitude: -74.006,
    config: { ...DEFAULT_CONFIG },
    isSelf: true,
    subjectConsentRecorded: true,
    consentNote: 'Synthetic benchmark chart testing historical America/New_York EDT (UTC-4).',
    researchConsentOptIn: true,
    notes:
      'Tests automatic historical Daylight Saving Time correction (UTC-4 EDT in June 1955) and Bhava Chalit cusp comparison.',
    isReferenceDemo: true,
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ref-boundary-probe',
    displayName: 'Lagna Sandhi Sensitivity Case',
    birthDate: '1992-03-21',
    birthTime: '06:02:00',
    uncertaintyMinutes: 5,
    placeName: 'Hyderabad, India',
    latitude: 17.385,
    longitude: 78.4867,
    config: { ...DEFAULT_CONFIG },
    isSelf: true,
    subjectConsentRecorded: true,
    consentNote: 'Synthetic boundary chart demonstrating ±5 minute Ascendant and D-9 sign flip detection.',
    researchConsentOptIn: true,
    notes:
      'Placed near a sign cusp (Rashi Sandhi) to illustrate how a 2–5 minute birth-time error flips Lagna, D-9, and Bhava houses.',
    isReferenceDemo: true,
    createdAtIso: '2026-01-01T00:00:00.000Z',
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  },
];

export const SEED_JOURNAL_ENTRIES: JournalEntryPlaintext[] = [
  {
    id: 'seed-journal-1',
    chartId: 'ref-india-1947',
    chartName: 'India Independence (Reference Chart)',
    loggedAtIso: '2026-01-10T09:15:00.000Z',
    targetStartDate: '2026-03-01',
    targetEndDate: '2026-09-30',
    category: 'Policy & Governance',
    techniqueUsed: 'Parashari Vimshottari',
    sourceCitation: 'BPHS Ch. 46 (Mars Mahadasha — 7th & 12th lord in 2nd house)',
    priorProbability: 0.35,
    statement:
      'Heightened focus on cross-border trade negotiations and domestic fiscal restructuring during Mars Mahadasha active sub-period.',
    status: 'hit',
    outcomeNotes: 'Recorded against public trade and budget milestones in Q2–Q3 2026.',
    resolvedAtIso: '2026-10-02T14:20:00.000Z',
  },
  {
    id: 'seed-journal-2',
    chartId: 'ref-india-1947',
    chartName: 'India Independence (Reference Chart)',
    loggedAtIso: '2026-02-04T11:30:00.000Z',
    targetStartDate: '2026-05-01',
    targetEndDate: '2026-08-31',
    category: 'Economy',
    techniqueUsed: 'Parashari Graha Drishti',
    sourceCitation: 'BPHS Ch. 26 (Jupiter 5th/9th aspect on 2nd/10th axis)',
    priorProbability: 0.4,
    statement:
      'Strong upward inflection in banking credit growth exceeding consensus quarterly range.',
    status: 'miss',
    outcomeNotes: 'Growth stayed within routine consensus band without breakout.',
    resolvedAtIso: '2026-09-05T18:00:00.000Z',
  },
  {
    id: 'seed-journal-3',
    chartId: 'ref-nyc-dst-1955',
    chartName: 'Historical DST Benchmark (NYC 1955)',
    loggedAtIso: '2026-11-18T16:00:00.000Z',
    targetStartDate: '2027-01-15',
    targetEndDate: '2027-04-30',
    category: 'Relocation / Travel',
    techniqueUsed: 'Parashari Vimshottari',
    sourceCitation: 'BPHS Ch. 46 & Ch. 24 (12th lord Antardasha activation)',
    priorProbability: 0.3,
    statement:
      'Long-distance relocation or extended international travel initiated within the Q1–Q2 2027 Antardasha window.',
    status: 'pending',
    outcomeNotes: '',
  },
];
