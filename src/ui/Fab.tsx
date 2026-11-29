import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import type { IconName } from './IconButton';
import { fontWeight, shadowColor, spacing, useTheme } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  testID?: string;
};

/** Floating action button, bottom-right of the nearest positioned parent. */
export function Fab({ label, onPress, icon = 'plus', testID }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.fab,
        {
          backgroundColor: colors.primary,
          bottom: spacing.lg + insets.bottom,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={24} color={colors.onPrimary} />
      <AppText style={[styles.label, { color: colors.onPrimary }]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    elevation: 4,
    shadowColor,
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  label: { fontWeight: fontWeight.semibold },
});
