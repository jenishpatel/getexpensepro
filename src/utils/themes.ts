import type { ThemeAccent, ThemeSurface } from '../types/finance.ts';

interface AccentConfig {
  accent: string;
  hover: string;
  soft: string;
  text: string;
  textDark: string;
}

const ACCENT_PALETTES: Record<ThemeAccent, AccentConfig> = {
  jade: {
    accent: '#0f766e',
    hover: '#0d5f59',
    soft: 'rgba(15, 118, 110, 0.10)',
    text: '#0f766e',
    textDark: '#2dd4bf'
  },
  cobalt: {
    accent: '#1d4ed8',
    hover: '#1e40af',
    soft: 'rgba(29, 78, 216, 0.10)',
    text: '#1d4ed8',
    textDark: '#60a5fa'
  },
  graphite: {
    accent: '#18181b',
    hover: '#27272a',
    soft: 'rgba(24, 24, 27, 0.08)',
    text: '#18181b',
    textDark: '#e4e4e7'
  },
  amber: {
    accent: '#b45309',
    hover: '#92400e',
    soft: 'rgba(180, 83, 9, 0.10)',
    text: '#b45309',
    textDark: '#fbbf24'
  },
  crimson: {
    accent: '#be123c',
    hover: '#9f1239',
    soft: 'rgba(190, 18, 60, 0.10)',
    text: '#be123c',
    textDark: '#fb7185'
  },
  indigo: {
    accent: '#4338ca',
    hover: '#3730a3',
    soft: 'rgba(67, 56, 202, 0.10)',
    text: '#4338ca',
    textDark: '#a5b4fc'
  }
};

const LEGACY_THEME_MAP: Record<string, ThemeAccent> = {
  light: 'jade',
  dark: 'jade',
  emerald: 'jade',
  performanceGreen: 'jade',
  financeGreens: 'jade',
  blue: 'cobalt',
  classicBlue: 'cobalt',
  trackerBlues: 'cobalt',
  royalblue: 'cobalt',
  slate: 'graphite',
  rose: 'crimson',
  red: 'crimson',
  accentRed: 'crimson',
  purple: 'indigo'
};

export function normalizeAccentTheme(name: string): ThemeAccent {
  if (name in ACCENT_PALETTES) return name as ThemeAccent;
  if (name in LEGACY_THEME_MAP) return LEGACY_THEME_MAP[name];
  return 'jade';
}

const SURFACE_THEMES: ThemeSurface[] = ['paper', 'mercury', 'copilot', 'cloud'];

export function normalizeSurfaceTheme(name?: string): ThemeSurface {
  if (name && SURFACE_THEMES.includes(name as ThemeSurface)) {
    return name as ThemeSurface;
  }
  return 'paper';
}

export function applyThemeState(accentName: string, darkMode: boolean, surfaceName?: string): void {
  const key = normalizeAccentTheme(accentName);
  const surface = normalizeSurfaceTheme(surfaceName);
  const palette = ACCENT_PALETTES[key];
  const root = document.documentElement;

  const accentBg = key === 'graphite' && darkMode ? '#f4f4f5' : palette.accent;
  const accentHover = key === 'graphite' && darkMode ? '#e4e4e7' : palette.hover;
  const accentFg = key === 'graphite' && darkMode ? '#111827' : '#ffffff';

  root.style.setProperty('--accent', accentBg);
  root.style.setProperty('--accent-hover', accentHover);
  root.style.setProperty('--accent-fg', accentFg);
  root.style.setProperty(
    '--accent-soft',
    darkMode ? `color-mix(in srgb, ${accentBg} 18%, transparent)` : palette.soft
  );
  root.style.setProperty('--accent-text', darkMode ? palette.textDark : palette.text);

  const metaColors: Record<ThemeSurface, { light: string; dark: string }> = {
    paper: { light: '#faf8f5', dark: '#111311' },
    mercury: { light: '#f6f7fb', dark: '#11121a' },
    copilot: { light: '#f4f5f6', dark: '#09090b' },
    cloud: { light: '#f8fafc', dark: '#0f172a' }
  };

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', darkMode ? metaColors[surface].dark : metaColors[surface].light);
  }

  document.body.dataset.surface = surface;
  document.body.classList.toggle('dark-mode', Boolean(darkMode));
}

export function getCssVar(varName: string): string {
  const bodyVal = getComputedStyle(document.body).getPropertyValue(varName).trim();
  if (bodyVal) return bodyVal;
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

export function downloadTextFile(content: string, filename: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

let lastGeneratedId = 0;
export function generateID(): number {
  lastGeneratedId = Math.max(Date.now() * 1000, lastGeneratedId + 1);
  return lastGeneratedId;
}
