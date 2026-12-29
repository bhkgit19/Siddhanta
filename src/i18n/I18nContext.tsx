import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { PlanetId } from '../shared/types';
import {
  isValidLocale,
  TRANSLATIONS,
  type LocaleId,
  type TranslationMessages,
} from './translations';

const STORAGE_KEY = 'siddhanta_locale_v1';

interface I18nContextValue {
  locale: LocaleId;
  setLocale: (next: LocaleId) => void;
  t: TranslationMessages;
  grahaName: (id: PlanetId) => string;
  rashiName: (signIndex: number) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: TRANSLATIONS.en,
  grahaName: (id) => TRANSLATIONS.en.grahas[id],
  rashiName: (idx) => TRANSLATIONS.en.rashis[((idx % 12) + 12) % 12],
});

function readStoredLocale(): LocaleId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (isValidLocale(raw)) return raw;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleId>(() =>
    typeof window !== 'undefined' ? readStoredLocale() : 'en',
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, 'en');
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = 'en';
    }
  }, [locale]);

  const value = useMemo<I18nContextValue>(() => {
    const messages = TRANSLATIONS[locale];
    return {
      locale,
      setLocale: setLocaleState,
      t: messages,
      grahaName: (id: PlanetId) => messages.grahas[id] ?? id,
      rashiName: (signIndex: number) => messages.rashis[((signIndex % 12) + 12) % 12],
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
