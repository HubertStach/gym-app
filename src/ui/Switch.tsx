import { Switch as RNSwitch, type SwitchProps } from 'react-native';

import { useTheme } from './theme';

/** Switch in theme colors (the platform default is blue/green). */
export function Switch(props: SwitchProps) {
  const { colors } = useTheme();
  return (
    <RNSwitch
      trackColor={{ false: colors.border, true: colors.primaryMuted }}
      thumbColor={props.value ? colors.primary : colors.textMuted}
      ios_backgroundColor={colors.border}
      {...props}
    />
  );
}
