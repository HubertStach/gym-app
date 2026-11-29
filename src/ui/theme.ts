import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

import { PLAN_COLOR_KEYS, type PlanColorKey } from '@/domain/planColors';

export type ColorScheme = 'light' | 'dark';

const light = {
  bg: '#FAFAF9',
  surface: '#FFFFFF',
  surfaceAlt: '#F5F5F4',
  surfaceRaised: '#FFFFFF',
  border: '#E7E5E4',
  text: '#1C1917',
  textMuted: '#57534E',
  textSubtle: '#78716C', // placeholders, chart axes (≥ 14 px only)
  primary: '#C2410C',
  primaryPressed: '#9A3412',
  onPrimary: '#FFFFFF',
  primaryMuted: '#FFEDD5',
  success: '#15803D', // ≥ 4.5:1 on surface/bg (used for text)
  successMuted: '#DCFCE7',
  warning: '#A16207',
  danger: '#B91C1C',
  dangerMuted: '#FEE2E2',
  bodyBase: '#E7E5E4', // inactive muscle on the body map
  bodyBorder: '#D6D3D1',
};

const dark: typeof light = {
  bg: '#0E0E10',
  surface: '#17171A',
  surfaceAlt: '#202024',
  surfaceRaised: '#29292E',
  border: '#313136',
  text: '#F5F5F4',
  textMuted: '#A8A29E',
  textSubtle: '#78716C',
  primary: '#FF8A3D',
  primaryPressed: '#F07425',
  onPrimary: '#1C0E04',
  primaryMuted: '#3A2414',
  success: '#4ADE80',
  successMuted: '#13301F',
  warning: '#FACC15',
  danger: '#F87171',
  dangerMuted: '#3A1616',
  bodyBase: '#2A2A2F',
  bodyBorder: '#3A3A40',
};

export const shadowColor = '#000000';

export type ThemeColors = typeof light;
/** Both palettes (contrast test, dev gallery). */
export const palette = { light, dark } as const;

/** 5-step "heat" scale (muscle map, heatmaps), weak → strong. */
export const heatScale = {
  dark: ['#4A2A17', '#7C3A12', '#B8500F', '#F06A16', '#FFA35C'],
  light: ['#FED7AA', '#FDBA74', '#FB923C', '#EA580C', '#9A3412'],
} as const;

/** Plan colors: stored in workout_plans.color as a KEY (the hex depends on the scheme). */
export const planColors: Record<PlanColorKey, { dark: string; light: string }> = {
  orange: { dark: '#FF8A3D', light: '#C2410C' },
  lime: { dark: '#A3E635', light: '#4D7C0F' },
  emerald: { dark: '#34D399', light: '#047857' },
  teal: { dark: '#2DD4BF', light: '#0F766E' },
  violet: { dark: '#A78BFA', light: '#6D28D9' },
  pink: { dark: '#F472B6', light: '#BE185D' },
  amber: { dark: '#FBBF24', light: '#B45309' },
  red: { dark: '#F87171', light: '#B91C1C' },
};
export { PLAN_COLOR_KEYS as planColorKeys, type PlanColorKey };

/** Plan color for a scheme; unknown keys (stale data) fall back to orange. */
export function getPlanColor(key: string, scheme: ColorScheme): string {
  return (planColors[key as PlanColorKey] ?? planColors.orange)[scheme];
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16 } as const;
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, xxl: 32 } as const;
export const fontWeight = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;
/** Minimum touch target (dp). */
export const touchTarget = 48;

export type Theme = {
  scheme: ColorScheme;
  colors: ThemeColors;
  /** Plan color key → hex for the current scheme. */
  planColor: (key: string) => string;
};

/** Forces a scheme for a subtree (theme setting in the root layout, dev gallery). null = follow system. */
export const ThemeSchemeContext = createContext<ColorScheme | null>(null);

export function useTheme(): Theme {
  const forced = useContext(ThemeSchemeContext);
  const system = useColorScheme();
  const scheme: ColorScheme = forced ?? (system === 'dark' ? 'dark' : 'light');
  return {
    scheme,
    colors: scheme === 'dark' ? dark : light,
    planColor: (key) => getPlanColor(key, scheme),
  };
}
