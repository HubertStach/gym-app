import { Pressable, StyleSheet } from 'react-native';

import { AppText } from './AppText';
import { fontSize, spacing, useTheme } from './theme';

type Props = {
  label: string;
  selected?: boolean;
  /** Omit for a static (non-interactive) chip. */
  onPress?: () => void;
  color?: string;
  testID?: string;
};

export function Chip({ label, selected, onPress, color, testID }: Props) {
  const { colors } = useTheme();
  const accent = color ?? colors.primary;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'checkbox' : 'text'}
      accessibilityState={onPress ? { checked: !!selected } : undefined}
      // Visual chip is compact; hitSlop keeps the touch target ≥ 48 dp.
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? accent : colors.surfaceAlt,
          borderColor: selected ? accent : colors.border,
        },
      ]}
    >
      <AppText style={[styles.label, { color: selected ? colors.onPrimary : colors.text }]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  label: { fontSize: fontSize.sm },
});
