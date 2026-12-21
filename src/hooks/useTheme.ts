import { useCallback, useEffect, useState } from 'react';

export type AppTheme = 'ladang' | 'senja' | 'malam';
export type ThemeMode = 'light' | 'dark';

export interface AppThemeOption {
  id: AppTheme;
  label: string;
  shortLabel: string;
  concept: string;
  tagline: string;
  defaultMode: ThemeMode;
  layoutLabel: string;
  metaThemeColors: Record<ThemeMode, string>;
  swatches: Record<ThemeMode, [string, string, string]>;
}

export const APP_THEMES: readonly AppThemeOption[] = [
  {
    id: 'ladang',
    label: 'Pagi Ladang',
    shortLabel: 'Ladang',
    concept: 'Buku Lapangan Presisi',
    tagline: 'Bilah sisi klasik, garis bersih, dan alur catatan harian lapangan.',
    defaultMode: 'light',
    layoutLabel: 'Sidebar Klasik',
    metaThemeColors: {
      light: '#1C5D24',
      dark: '#0B130D',
    },
    swatches: {
      light: ['#FAFAF7', '#1C5D24', '#B45309'],
      dark: ['#0B130D', '#15803D', '#FBBF24'],
    },
  },
  {
    id: 'senja',
    label: 'Panen Senja',
    shortLabel: 'Senja',
    concept: 'Majalah Agro Editorial',
    tagline: 'Menu atas editorial, tipografi serif hangat, sudut lembut & tata letak bento.',
    defaultMode: 'light',
    layoutLabel: 'Majalah Editorial',
    metaThemeColors: {
      light: '#9A3B12',
      dark: '#17100C',
    },
    swatches: {
      light: ['#FAF2E6', '#9A3B12', '#1F6A52'],
      dark: ['#17100C', '#C2410C', '#2DD4BF'],
    },
  },
  {
    id: 'malam',
    label: 'Radar Malam',
    shortLabel: 'Radar',
    concept: 'Komando Agronomi Futuristik',
    tagline: 'Dok ikon ringkas, sudut presisi geometris & kokpit telemetri modern.',
    defaultMode: 'dark',
    layoutLabel: 'Kokpit Radar',
    metaThemeColors: {
      light: '#0F766E',
      dark: '#0A1219',
    },
    swatches: {
      light: ['#F2F6F9', '#0F766E', '#B45309'],
      dark: ['#0A1219', '#0F766E', '#FBBF24'],
    },
  },
] as const;

export const THEME_STORAGE_KEY = 'jagung_pintar_theme';
export const THEME_MODE_STORAGE_KEY = 'jagung_pintar_theme_mode';

export function resolveStoredTheme(raw: string | null | undefined): AppTheme {
  if (raw === 'senja') return 'senja';
  if (raw === 'malam' || raw === 'dark') return 'malam';
  return 'ladang';
}

export function resolveStoredThemeMode(
  rawMode: string | null | undefined,
  rawTheme: string | null | undefined
): ThemeMode {
  if (rawMode === 'light' || rawMode === 'dark') return rawMode;
  // Backward compatibility for earlier single-key theme preferences
  if (rawTheme === 'dark' || rawTheme === 'malam') return 'dark';
  return 'light';
}

export function getNextTheme(current: AppTheme): AppTheme {
  if (current === 'ladang') return 'senja';
  if (current === 'senja') return 'malam';
  return 'ladang';
}

export function getNextThemeMode(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function getThemeOption(theme: AppTheme): AppThemeOption {
  return APP_THEMES.find((t) => t.id === theme) ?? APP_THEMES[0];
}

export function applyThemeToDocument(theme: AppTheme, mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const option = getThemeOption(theme);
  const isDark = mode === 'dark';
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.dataset.theme = theme;
  root.dataset.mode = mode;
  root.style.colorScheme = mode;

  const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', option.metaThemeColors[mode]);
  }
}

function readInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'ladang';
  try {
    return resolveStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'ladang';
  }
}

function readInitialMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return resolveStoredThemeMode(
      window.localStorage.getItem(THEME_MODE_STORAGE_KEY),
      window.localStorage.getItem(THEME_STORAGE_KEY)
    );
  } catch {
    return 'light';
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<AppTheme>(readInitialTheme);
  const [mode, setModeState] = useState<ThemeMode>(readInitialMode);

  useEffect(() => {
    applyThemeToDocument(theme, mode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [theme, mode]);

  // Keep multiple open tabs synchronized
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        setThemeState(resolveStoredTheme(e.newValue));
      } else if (e.key === THEME_MODE_STORAGE_KEY) {
        setModeState(resolveStoredThemeMode(e.newValue, null));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next);
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => getNextThemeMode(prev));
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => getNextTheme(prev));
  }, []);

  return {
    theme,
    mode,
    isDark: mode === 'dark',
    setTheme,
    setMode,
    toggleMode,
    toggleTheme,
  };
}
