import type { PlanetId } from '../shared/types';

export type LocaleId = 'en';

export interface LocaleOption {
  id: LocaleId;
  nativeLabel: string;
  englishName: string;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { id: 'en', nativeLabel: 'English', englishName: 'English' },
];

export interface TranslationMessages {
  nav: {
    today: string;
    chart: string;
    readings: string;
    dashas: string;
    jaimini: string;
    kp: string;
    bhrigu_nadi: string;
    chakras: string;
    prashna: string;
    vastu: string;
    btr: string;
    tools: string;
  };
  readingsTabs: {
    life_guide: string;
    master_verdict: string;
    kp_milestones: string;
    scanner: string;
    tajika: string;
    tithi_pravesh: string;
    synthesis: string;
  };
  toolsTabs: {
    analysis: string;
    tajika: string;
    tithi_pravesh: string;
    chakras: string;
    muhurta: string;
    lal_kitab: string;
    ancillary: string;
    systems: string;
    vastu: string;
    research: string;
    sensitivity: string;
    journal: string;
    roadmap: string;
  };
  common: {
    language: string;
    languageHint: string;
    profilesAndSettings: string;
    colorAtmosphere: string;
    vaultLocked: string;
    vaultUnlocked: string;
    clearLocalCacheOnLock: string;
    clearLocalCacheNow: string;
  };
  grahas: Record<PlanetId, string>;
  rashis: readonly [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
}

export const TRANSLATIONS: Record<LocaleId, TranslationMessages> = {
  en: {
    nav: {
      today: 'Today',
      chart: 'Parashari',
      readings: 'Readings',
      dashas: 'Dashas',
      jaimini: 'Jaimini',
      kp: 'KP Astrology',
      bhrigu_nadi: 'Bhrigu Nadi',
      chakras: 'Chakras',
      prashna: 'Prashna',
      vastu: 'Vastu',
      btr: 'BTR',
      tools: 'Tools',
    },
    readingsTabs: {
      life_guide: 'Life Guide',
      master_verdict: 'Current Master Verdict',
      kp_milestones: 'KP Milestones',
      scanner: 'Event Scanner',
      tajika: 'Tajika',
      tithi_pravesh: 'Tithi Pravesh',
      synthesis: 'Synthesis & Remedies',
    },
    toolsTabs: {
      analysis: 'Parashari Analysis',
      tajika: 'Tajika',
      tithi_pravesh: 'Tithi Pravesh',
      chakras: 'Chakras',
      muhurta: 'Muhurta',
      lal_kitab: 'Lal Kitab',
      ancillary: 'Ancillary Systems',
      systems: 'Systems',
      vastu: 'Vastu',
      research: 'Research & BTR',
      sensitivity: 'Sensitivity',
      journal: 'Journal',
      roadmap: 'Roadmap',
    },
    common: {
      language: 'Language',
      languageHint: 'English interface',
      profilesAndSettings: 'Profiles & Settings',
      colorAtmosphere: 'Color Atmosphere',
      vaultLocked: 'Locked',
      vaultUnlocked: 'Unlocked in memory',
      clearLocalCacheOnLock: 'Clear local plaintext cache on lock or sign-out',
      clearLocalCacheNow: 'Clear Local Cache Now',
    },
    grahas: {
      Sun: 'Sun (Surya)',
      Moon: 'Moon (Chandra)',
      Mars: 'Mars (Mangala)',
      Mercury: 'Mercury (Budha)',
      Jupiter: 'Jupiter (Guru)',
      Venus: 'Venus (Shukra)',
      Saturn: 'Saturn (Shani)',
      Rahu: 'Rahu',
      Ketu: 'Ketu',
    },
    rashis: [
      'Aries',
      'Taurus',
      'Gemini',
      'Cancer',
      'Leo',
      'Virgo',
      'Libra',
      'Scorpio',
      'Sagittarius',
      'Capricorn',
      'Aquarius',
      'Pisces',
    ],
  },
};

export function isValidLocale(value: string | null | undefined): value is LocaleId {
  return value === 'en';
}
