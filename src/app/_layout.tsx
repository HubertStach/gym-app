import { Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useDatabaseReady } from '@/data/hooks/useDatabaseReady';
import { pl } from '@/i18n/pl';
import { AppText, Screen, useTheme } from '@/ui';

export default function RootLayout() {
  const { ready, error } = useDatabaseReady();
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
  if (!ready) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  return <Stack />;
}
