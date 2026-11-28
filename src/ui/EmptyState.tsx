import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';
import type { IconName } from './IconButton';
import { spacing, useTheme } from './theme';

type Props = {
  title: string;
  message?: string;
  icon?: IconName;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ title, message, icon = 'inbox-outline', action }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <MaterialCommunityIcons name={icon} size={48} color={colors.textMuted} />
      <AppText variant="heading" style={styles.center}>
        {title}
      </AppText>
      {message ? (
        <AppText variant="muted" style={styles.center}>
          {message}
        </AppText>
      ) : null}
      {action ? <Button title={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  center: { textAlign: 'center' },
});
