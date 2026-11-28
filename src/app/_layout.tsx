import { Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useDatabaseReady } from '@/data/hooks/useDatabaseReady';
import { useProfile } from '@/data/hooks/useProfile';
import { pl } from '@/i18n/pl';
import { AppText, Screen, useTheme } from '@/ui';

function Loading() {
  const { colors } = useTheme();
  return (
    <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
    </Screen>
  );
}

function ErrorScreen({ title, error }: { title: string; error: Error }) {
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="muted" selectable>
        {error.message}
      </AppText>
    </Screen>
  );
}

export default function RootLayout() {
  const { ready, error } = useDatabaseReady();
  if (error) return <ErrorScreen title={pl.db.migrationError} error={error} />;
  if (!ready) return <Loading />;
  // Mounted only after migrations, so profile queries never hit missing tables.
  return <AppStack />;
}

function AppStack() {
  const { data: profile, isLoading, error } = useProfile();
  if (error) return <ErrorScreen title={pl.common.error} error={error} />;
  if (isLoading) return <Loading />;
  const hasProfile = profile !== null;
  return (
    <Stack>
      <Stack.Protected guard={!hasProfile}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={hasProfile}>
        <Stack.Screen name="index" options={{ title: pl.common.appName }} />
      </Stack.Protected>
    </Stack>
  );
}
