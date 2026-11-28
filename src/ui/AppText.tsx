import { StyleSheet, Text, type TextProps } from 'react-native';

import { fontSize, fontWeight, useTheme } from './theme';

export type AppTextVariant = 'title' | 'heading' | 'body' | 'caption' | 'muted';

export function AppText({
  variant = 'body',
  style,
  ...rest
}: TextProps & { variant?: AppTextVariant }) {
  const { colors } = useTheme();
  const color = variant === 'muted' || variant === 'caption' ? colors.textMuted : colors.text;
  return <Text style={[styles[variant], { color }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  heading: { fontSize: fontSize.lg, fontWeight: fontWeight.semibold },
  body: { fontSize: fontSize.md },
  caption: { fontSize: fontSize.xs },
  muted: { fontSize: fontSize.sm },
});
