import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { touchTarget, useTheme } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  icon: IconName;
  onPress: () => void;
  /** Required: icon-only buttons have no visible text. */
  accessibilityLabel: string;
  color?: string;
  size?: number;
  disabled?: boolean;
  testID?: string;
};

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  color,
  size = 24,
  disabled,
  testID,
}: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.base, { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }]}
    >
      <MaterialCommunityIcons name={icon} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
});
