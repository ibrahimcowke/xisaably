import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeMode } from '../../types/domain';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'hisaably_theme_v2';

const VALID_MODES: ThemeMode[] = ['cream', 'light', 'dark', 'ocean'];

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
    return saved && VALID_MODES.includes(saved) ? saved : 'cream';
  });

  const resolved: 'light' | 'dark' = mode === 'dark' ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'theme-light', 'theme-ocean');
    if (mode === 'dark') root.classList.add('dark');
    else if (mode === 'light') root.classList.add('theme-light');
    else if (mode === 'ocean') root.classList.add('theme-ocean');
    localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  const setMode = (m: ThemeMode) => setModeState(m);

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
