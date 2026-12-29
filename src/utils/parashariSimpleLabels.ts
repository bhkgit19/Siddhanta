import type { PlanetId, PlanetPosition } from '../shared/types';

export const HOUSE_LIFE_TOPICS: Record<number, string> = {
  1: 'Self & Vitality',
  2: 'Wealth & Family',
  3: 'Courage & Skills',
  4: 'Home & Peace',
  5: 'Creativity & Children',
  6: 'Health & Work',
  7: 'Partnerships & Marriage',
  8: 'Change & Shared Assets',
  9: 'Purpose & Travel',
  10: 'Career & Public Role',
  11: 'Gains & Community',
  12: 'Rest & Reflection',
};

export const PLANET_PLAIN_ROLES: Record<PlanetId, string> = {
  Sun: 'Confidence & Identity',
  Moon: 'Emotions & Daily Rhythm',
  Mars: 'Drive & Action',
  Mercury: 'Mind & Communication',
  Jupiter: 'Growth & Wisdom',
  Venus: 'Love, Comfort & Craft',
  Saturn: 'Discipline & Structure',
  Rahu: 'Ambition & New Paths',
  Ketu: 'Insight & Simplicity',
};

export type SimpleStrengthBand = 'Strong' | 'Balanced' | 'Needs Care';

export function getSimpleStrengthBand(dignity: PlanetPosition['dignity']): {
  band: SimpleStrengthBand;
  pct: number;
  barClass: string;
  textClass: string;
  note: string;
} {
  switch (dignity) {
    case 'Exalted':
    case 'Moolatrikona':
      return {
        band: 'Strong',
        pct: 92,
        barClass: 'bg-[var(--tone-positive)]',
        textClass: 'text-[var(--tone-positive)]',
        note: 'Naturally energized and well-supported here.',
      };
    case 'Own Sign':
    case 'Great Friend':
      return {
        band: 'Strong',
        pct: 80,
        barClass: 'bg-[var(--tone-positive)]',
        textClass: 'text-[var(--tone-positive)]',
        note: 'Comfortable and steady — flows with ease.',
      };
    case 'Friend':
    case 'Neutral':
      return {
        band: 'Balanced',
        pct: 58,
        barClass: 'bg-[var(--accent-primary)]',
        textClass: 'text-[var(--accent-primary)]',
        note: 'Steady energy that grows well with consistent effort.',
      };
    case 'Enemy':
      return {
        band: 'Needs Care',
        pct: 38,
        barClass: 'bg-[var(--tone-warning)]',
        textClass: 'text-[var(--tone-warning)]',
        note: 'Benefits from patience, pacing, and mindful habits.',
      };
    case 'Great Enemy':
    case 'Debilitated':
      return {
        band: 'Needs Care',
        pct: 24,
        barClass: 'bg-[var(--tone-warning)]',
        textClass: 'text-[var(--tone-warning)]',
        note: 'Asks for extra patience and gentle support rather than rushing.',
      };
  }
}
