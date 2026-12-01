import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeMode } from '../../types/domain';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'hisaably_theme_v2';

export interface ThemeOption {
  id: ThemeMode;
  label: string;
  swatch: string;
  bg: string;
  isDark?: boolean;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'cream', label: 'Yellow Cream', swatch: '#E85D3F', bg: '#FEFCE8' },
  { id: 'light', label: 'Crisp White', swatch: '#E85D3F', bg: '#FFFFFF' },
  { id: 'ocean', label: 'Ocean Blue', swatch: '#0284C7', bg: '#F0F9FF' },
  { id: 'emerald', label: 'Emerald Mint', swatch: '#0E5A43', bg: '#ECFDF5' },
  { id: 'lavender', label: 'Soft Lavender', swatch: '#6D28D9', bg: '#F5F3FF' },
  { id: 'dark', label: 'Dark Slate', swatch: '#F06A4D', bg: '#111318', isDark: true },
  { id: 'midnight', label: 'Midnight Navy', swatch: '#38BDF8', bg: '#0B1120', isDark: true },
  { id: 'forest', label: 'Forest Dark', swatch: '#10B981', bg: '#0A1410', isDark: true },
];

const VALID_MODES: ThemeMode[] = THEME_OPTIONS.map((t) => t.id);
const DARK_MODES: ThemeMode[] = ['dark', 'midnight', 'forest'];

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
    return saved && VALID_MODES.includes(saved) ? saved : 'cream';
  });

  const resolved: 'light' | 'dark' = DARK_MODES.includes(mode) ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(
      'dark',
      'theme-light',
      'theme-ocean',
      'theme-emerald',
      'theme-lavender',
      'theme-midnight',
      'theme-forest'
    );
    if (DARK_MODES.includes(mode)) root.classList.add('dark');
    if (mode !== 'cream' && mode !== 'dark') {
      root.classList.add(`theme-${mode}`);
    }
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
