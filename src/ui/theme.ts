import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

export type ColorScheme = 'light' | 'dark';

const light = {
  bg: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEEF2',
  text: '#14161A',
  textMuted: '#5E6470',
  primary: '#2563EB',
  onPrimary: '#FFFFFF',
  success: '#15803D', // ≥ 4.5:1 on surface/bg (used for text)
  warning: '#D97706',
  danger: '#DC2626',
  border: '#D9DCE2',
};

const dark: typeof light = {
  bg: '#0E1013',
  surface: '#181B20',
  surfaceAlt: '#232730',
  text: '#F1F3F6',
  textMuted: '#9AA1AD',
  primary: '#60A5FA',
  onPrimary: '#0E1013',
  success: '#4ADE80',
  warning: '#FBBF24',
  danger: '#F87171',
  border: '#2E333D',
};

export type ThemeColors = typeof light;
/** Both palettes (contrast test, dev gallery). */
export const palettes = { light, dark } as const;

/** Plan colors (stored as hex in workout_plans.color). */
export const planPalette = [
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#14B8A6',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
] as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16 } as const;
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, xxl: 32 } as const;
export const fontWeight = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;
/** Minimum touch target (dp). */
export const touchTarget = 48;

export type Theme = { scheme: ColorScheme; colors: ThemeColors };

/** Forces a scheme for a subtree (theme setting in the root layout, dev gallery). null = follow system. */
export const ThemeSchemeContext = createContext<ColorScheme | null>(null);

export function useTheme(): Theme {
  const forced = useContext(ThemeSchemeContext);
  const system = useColorScheme();
  const scheme: ColorScheme = forced ?? (system === 'dark' ? 'dark' : 'light');
  return { scheme, colors: scheme === 'dark' ? dark : light };
}
