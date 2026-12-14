import React, { createContext, useContext, useEffect, useState } from 'react';
import type { AppFont, ThemeMode } from '../../types/domain';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  setMode: (mode: ThemeMode) => void;
  font: AppFont;
  setFont: (font: AppFont) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'hisaably_theme_v2';
const FONT_STORAGE_KEY = 'hisaably_font_v1';

export interface FontOption {
  id: AppFont;
  label: string;
  tagline: string;
  sans: string;
  display: string;
  num: string;
}

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'inter',
    label: 'Inter + Mono',
    tagline: 'Clean fintech default',
    sans: "'Inter', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    display: "'Plus Jakarta Sans', 'IBM Plex Sans Arabic', 'Inter', system-ui, sans-serif",
    num: "'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'poppins',
    label: 'Poppins',
    tagline: 'Soft & rounded',
    sans: "'Poppins', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    display: "'Poppins', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    num: "'Poppins', system-ui, sans-serif",
  },
  {
    id: 'manrope',
    label: 'Manrope + Space',
    tagline: 'Sharp modern banking',
    sans: "'Manrope', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    display: "'Manrope', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    num: "'Space Grotesk', 'Manrope', system-ui, sans-serif",
  },
  {
    id: 'outfit',
    label: 'Outfit',
    tagline: 'Bold geometric style',
    sans: "'Outfit', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    display: "'Outfit', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    num: "'Space Grotesk', 'Outfit', system-ui, sans-serif",
  },
  {
    id: 'cairo',
    label: 'Cairo + Plex',
    tagline: 'Crisp Latin & Arabic',
    sans: "'Cairo', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    display: "'Cairo', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    num: "'IBM Plex Mono', ui-monospace, monospace",
  },
];

const VALID_FONTS: AppFont[] = FONT_OPTIONS.map((f) => f.id);

export interface ThemeOption {
  id: ThemeMode;
  label: string;
  swatch: string;
  bg: string;
  surface: string;
  isDark?: boolean;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'cream', label: 'Yellow Cream', swatch: '#D9482B', bg: '#FAF1CF', surface: '#FFFDF2' },
  { id: 'light', label: 'Crisp White', swatch: '#E05336', bg: '#EDF1F6', surface: '#FFFFFF' },
  { id: 'ocean', label: 'Ocean Blue', swatch: '#0369A1', bg: '#DCEFFC', surface: '#F4FAFF' },
  { id: 'emerald', label: 'Emerald Mint', swatch: '#047857', bg: '#D6F5E5', surface: '#F2FCF7' },
  { id: 'lavender', label: 'Soft Lavender', swatch: '#6D28D9', bg: '#E8E0FE', surface: '#F9F6FF' },
  { id: 'rose', label: 'Rose Quartz', swatch: '#BE123C', bg: '#FCE0E7', surface: '#FFF5F8' },
  { id: 'sunset', label: 'Sunset Sand', swatch: '#C2410C', bg: '#FDE5D2', surface: '#FFF8F2' },
  { id: 'dark', label: 'Dark Slate', swatch: '#F26B4E', bg: '#0E1015', surface: '#161A22', isDark: true },
  { id: 'midnight', label: 'Midnight Navy', swatch: '#38BDF8', bg: '#070D1A', surface: '#0F172A', isDark: true },
  { id: 'forest', label: 'Forest Dark', swatch: '#10B981', bg: '#06140F', surface: '#0C2119', isDark: true },
  { id: 'amoled', label: 'AMOLED Black', swatch: '#F97316', bg: '#000000', surface: '#0B0C10', isDark: true },
  { id: 'royal', label: 'Royal Gold', swatch: '#F59E0B', bg: '#0F0A1E', surface: '#1A1230', isDark: true },
];

const VALID_MODES: ThemeMode[] = THEME_OPTIONS.map((t) => t.id);
const DARK_MODES: ThemeMode[] = ['dark', 'midnight', 'forest', 'amoled', 'royal'];

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
    return saved && VALID_MODES.includes(saved) ? saved : 'cream';
  });

  const [font, setFontState] = useState<AppFont>(() => {
    const saved = localStorage.getItem(FONT_STORAGE_KEY) as AppFont | null;
    return saved && VALID_FONTS.includes(saved) ? saved : 'inter';
  });

  const resolved: 'light' | 'dark' = DARK_MODES.includes(mode) ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    const activeFont = FONT_OPTIONS.find((f) => f.id === font) || FONT_OPTIONS[0];
    root.style.setProperty('--font-sans', activeFont.sans);
    root.style.setProperty('--font-display', activeFont.display);
    root.style.setProperty('--font-num', activeFont.num);
    localStorage.setItem(FONT_STORAGE_KEY, font);
  }, [font]);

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
    root.setAttribute('data-theme', mode);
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
  const setFont = (f: AppFont) => setFontState(f);

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode, font, setFont }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
