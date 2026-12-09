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
  surface: string;
  isDark?: boolean;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'cream', label: 'Yellow Cream', swatch: '#E05336', bg: '#FDF9E7', surface: '#FFFDF5' },
  { id: 'light', label: 'Crisp White', swatch: '#E05336', bg: '#F6F7F9', surface: '#FFFFFF' },
  { id: 'ocean', label: 'Ocean Blue', swatch: '#0284C7', bg: '#EEF7FE', surface: '#FFFFFF' },
  { id: 'emerald', label: 'Emerald Mint', swatch: '#0D7A56', bg: '#EEFBF4', surface: '#FFFFFF' },
  { id: 'lavender', label: 'Soft Lavender', swatch: '#6D28D9', bg: '#F5F2FF', surface: '#FFFFFF' },
  { id: 'rose', label: 'Rose Quartz', swatch: '#E11D48', bg: '#FFF1F4', surface: '#FFFFFF' },
  { id: 'sunset', label: 'Sunset Sand', swatch: '#EA580C', bg: '#FFF5ED', surface: '#FFFFFF' },
  { id: 'dark', label: 'Dark Slate', swatch: '#F26B4E', bg: '#0E1015', surface: '#161A22', isDark: true },
  { id: 'midnight', label: 'Midnight Navy', swatch: '#38BDF8', bg: '#070D1A', surface: '#0F172A', isDark: true },
  { id: 'forest', label: 'Forest Dark', swatch: '#10B981', bg: '#07120E', surface: '#0E1D17', isDark: true },
  { id: 'amoled', label: 'AMOLED Black', swatch: '#F97316', bg: '#000000', surface: '#0C0D10', isDark: true },
  { id: 'royal', label: 'Royal Gold', swatch: '#F59E0B', bg: '#0F0B1A', surface: '#171226', isDark: true },
];

const VALID_MODES: ThemeMode[] = THEME_OPTIONS.map((t) => t.id);
const DARK_MODES: ThemeMode[] = ['dark', 'midnight', 'forest', 'amoled', 'royal'];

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
      'theme-rose',
      'theme-sunset',
      'theme-midnight',
      'theme-forest',
      'theme-amoled',
      'theme-royal'
    );
    const isDark = DARK_MODES.includes(mode);
    if (isDark) root.classList.add('dark');
    if (mode !== 'cream' && mode !== 'dark') {
      root.classList.add(`theme-${mode}`);
    }
    const activeOpt = THEME_OPTIONS.find((t) => t.id === mode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && activeOpt) {
      metaTheme.setAttribute('content', activeOpt.surface);
    }
    const metaIosBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (metaIosBar) {
      metaIosBar.setAttribute('content', isDark ? 'black-translucent' : 'default');
    }
    const nativeBridge = (
      window as unknown as {
        HisaablyNative?: { setSystemBars?: (dark: boolean, surfaceHex: string) => void };
      }
    ).HisaablyNative;
    nativeBridge?.setSystemBars?.(isDark, activeOpt?.surface || (isDark ? '#191C24' : '#FFFBEB'));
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
