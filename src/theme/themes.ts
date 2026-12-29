export type DarkThemeId = 'midnight' | 'manuscript' | 'obsidian';

export interface DarkThemeOption {
  id: DarkThemeId;
  name: string;
  tagline: string;
  isLight?: boolean;
  swatches: {
    canvas: string;
    surface: string;
    accent: string;
    secondary: string;
  };
}

export const DARK_THEME_STORAGE_KEY = 'siddhanta_dark_theme_v1';
export const LAST_DARK_THEME_STORAGE_KEY = 'siddhanta_last_dark_theme_v1';

export const DARK_THEMES: DarkThemeOption[] = [
  {
    id: 'midnight',
    name: 'Midnight Celestial',
    tagline: 'Deep midnight navy, slate blue surfaces & champagne gold',
    swatches: {
      canvas: '#0B0E17',
      surface: '#151B2B',
      accent: '#D4AF37',
      secondary: '#8E9BBD',
    },
  },
  {
    id: 'manuscript',
    name: 'Vedic Manuscript',
    tagline: 'Aged parchment, ivory-vellum folios, lampblack ink, vermilion & antique gold',
    isLight: true,
    swatches: {
      canvas: '#F4ECD8',
      surface: '#FBF7EE',
      accent: '#9E2A2B',
      secondary: '#A67C2E',
    },
  },
  {
    id: 'obsidian',
    name: 'Obsidian Earth',
    tagline: 'Warm obsidian charcoal, dark stone & muted terracotta amber',
    swatches: {
      canvas: '#121210',
      surface: '#1D1C19',
      accent: '#E09F6B',
      secondary: '#8FA69A',
    },
  },
];

export function isLightTheme(theme: DarkThemeId): boolean {
  return theme === 'manuscript';
}

export function loadSavedDarkTheme(): DarkThemeId {
  try {
    const raw = window.localStorage.getItem(DARK_THEME_STORAGE_KEY);
    if (raw === 'midnight' || raw === 'manuscript' || raw === 'obsidian') {
      return raw;
    }
    // Migrate retired Cosmic Nebula theme to Vedic Manuscript
    if (raw === 'nebula') {
      return 'manuscript';
    }
  } catch {
    // Ignore storage read errors
  }
  return 'midnight';
}

export function loadLastDarkTheme(): 'midnight' | 'obsidian' {
  try {
    const raw = window.localStorage.getItem(LAST_DARK_THEME_STORAGE_KEY);
    if (raw === 'midnight' || raw === 'obsidian') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'obsidian';
}

export function applyDarkTheme(theme: DarkThemeId): void {
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      theme === 'manuscript' ? '#F4ECD8' : theme === 'obsidian' ? '#121210' : '#0B0E17',
    );
  }
  try {
    window.localStorage.setItem(DARK_THEME_STORAGE_KEY, theme);
    if (theme === 'midnight' || theme === 'obsidian') {
      window.localStorage.setItem(LAST_DARK_THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage write errors
  }
}
