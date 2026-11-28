import { Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useDbMigrations } from '@/data/hooks/useDbMigrations';
import { pl } from '@/i18n/pl';
import { AppText, Screen, useTheme } from '@/ui';

export default function RootLayout() {
  const { success, error } = useDbMigrations();
  const { colors } = useTheme();

  if (error) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <AppText variant="heading">{pl.db.migrationError}</AppText>
        <AppText variant="muted" selectable>
          {error.message}
        </AppText>
      </Screen>
    );
  }
  if (!success) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  return <Stack />;
}
