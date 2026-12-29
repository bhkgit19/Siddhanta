import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

export type ExperienceMode = 'simple' | 'pro';

const STORAGE_KEY = 'siddhanta_experience_mode_v1';

interface ExperienceModeContextValue {
  mode: ExperienceMode;
  isPro: boolean;
  setMode: (next: ExperienceMode) => void;
  toggleMode: () => void;
}

const ExperienceModeContext = createContext<ExperienceModeContextValue>({
  mode: 'simple',
  isPro: false,
  setMode: () => {},
  toggleMode: () => {},
});

function readStoredMode(): ExperienceMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'pro' || raw === 'simple') return raw;
  } catch {
    // ignore storage access errors
  }
  return 'simple';
}

export function ExperienceModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ExperienceMode>(() =>
    typeof window !== 'undefined' ? readStoredMode() : 'simple',
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, [mode]);

  const setMode = (next: ExperienceMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === 'simple' ? 'pro' : 'simple'));

  return (
    <ExperienceModeContext.Provider
      value={{
        mode,
        isPro: mode === 'pro',
        setMode,
        toggleMode,
      }}
    >
      {children}
    </ExperienceModeContext.Provider>
  );
}

export function useExperienceMode(): ExperienceModeContextValue {
  return useContext(ExperienceModeContext);
}
