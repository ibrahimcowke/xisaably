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
  { id: 'cream', label: 'Yellow Cream', swatch: '#E85D3F', bg: '#FEFCE8', surface: '#FFFBEB' },
  { id: 'light', label: 'Crisp White', swatch: '#E85D3F', bg: '#FFFFFF', surface: '#FFFFFF' },
  { id: 'ocean', label: 'Ocean Blue', swatch: '#0284C7', bg: '#F0F9FF', surface: '#F8FAFC' },
  { id: 'emerald', label: 'Emerald Mint', swatch: '#0E5A43', bg: '#ECFDF5', surface: '#FFFFFF' },
  { id: 'lavender', label: 'Soft Lavender', swatch: '#6D28D9', bg: '#F5F3FF', surface: '#FFFFFF' },
  { id: 'dark', label: 'Dark Slate', swatch: '#F06A4D', bg: '#111318', surface: '#191C24', isDark: true },
  { id: 'midnight', label: 'Midnight Navy', swatch: '#38BDF8', bg: '#0B1120', surface: '#111A2E', isDark: true },
  { id: 'forest', label: 'Forest Dark', swatch: '#10B981', bg: '#0A1410', surface: '#10201A', isDark: true },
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
