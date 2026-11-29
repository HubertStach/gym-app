import { DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator } from 'react-native';

import { useDatabaseReady } from '@/data/hooks/useDatabaseReady';
import { useProfile } from '@/data/hooks/useProfile';
import { useSetting } from '@/data/hooks/useSetting';
import { NotificationSync } from '@/features/notifications/NotificationSync';
import { WidgetSync } from '@/features/widget/useWidgetSync';
import { LiveNotificationSync } from '@/features/workout/useLiveNotification';
import { pl } from '@/i18n/pl';
import { AppText, Button, Screen, ThemeSchemeContext, useTheme } from '@/ui';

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

/** Last-resort screen for render errors anywhere below (Expo Router error boundary). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <AppText variant="heading">{pl.common.crashTitle}</AppText>
      <AppText variant="muted">{pl.common.crashMessage}</AppText>
      {__DEV__ ? (
        <AppText variant="caption" selectable>
          {error.message}
        </AppText>
      ) : null}
      <Button title={pl.common.retry} onPress={() => void retry()} />
    </Screen>
  );
}

export default function RootLayout() {
  const { ready, error } = useDatabaseReady();
  if (error) return <ErrorScreen title={pl.db.migrationError} error={error} />;
  if (!ready) return <Loading />;
  // Mounted only after migrations, so profile/settings queries never hit missing tables.
  return <ThemedApp />;
}

/** Applies the theme setting (system = follow the OS) to every screen below. */
function ThemedApp() {
  const theme = useSetting('theme', 'system');
  return (
    <ThemeSchemeContext.Provider value={theme === 'system' ? null : theme}>
      <NotificationSync />
      <LiveNotificationSync />
      <WidgetSync />
      <AppStack />
    </ThemeSchemeContext.Provider>
  );
}

function AppStack() {
  const { scheme, colors } = useTheme();
  const navTheme = useMemo(
    () => ({
      dark: scheme === 'dark',
      // React Navigation defaults are blue — replace every color
      colors: {
        primary: colors.primary,
        background: colors.bg,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
      fonts: DefaultTheme.fonts,
    }),
    [scheme, colors],
  );
  const { data: profile, isLoading, error } = useProfile();
  if (error) return <ErrorScreen title={pl.common.error} error={error} />;
  if (isLoading) return <Loading />;
  const hasProfile = profile !== null;
  return (
    <ThemeProvider value={navTheme}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Protected guard={!hasProfile}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        {/* Every app route must be listed here — unlisted routes are reachable without a profile. */}
        <Stack.Protected guard={hasProfile}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="profile-edit"
            options={{ title: pl.profileScreen.editTitle, presentation: 'modal' }}
          />
          <Stack.Screen name="body/index" options={{ title: pl.body.listTitle }} />
          <Stack.Screen name="body/edit" options={{ title: pl.body.editTitle }} />
          <Stack.Screen name="exercises/[id]" options={{ title: pl.exercises.detailsTitle }} />
          <Stack.Screen name="exercises/edit" options={{ title: pl.exercises.newTitle }} />
          <Stack.Screen
            name="exercises/picker"
            options={{ title: pl.exercisePicker.titles.plan, presentation: 'modal' }}
          />
          <Stack.Screen name="plans/[id]" options={{ title: pl.plans.editorTitle }} />
          <Stack.Screen name="plans/from-template" options={{ title: pl.templates.title }} />
          <Stack.Screen
            name="plans/exercise-config"
            options={{
              title: pl.plans.config.title,
              presentation: 'formSheet',
              sheetGrabberVisible: true,
            }}
          />
          <Stack.Screen
            name="workout/active"
            options={{ headerShown: false, presentation: 'fullScreenModal' }}
          />
          <Stack.Screen name="workout/start" options={{ headerShown: false }} />
          <Stack.Screen
            name="workout/summary/[id]"
            options={{ title: pl.workout.summary.title, headerBackVisible: false }}
          />
          <Stack.Screen name="sessions/index" options={{ title: pl.sessions.historyTitle }} />
          <Stack.Screen name="sessions/[id]" options={{ title: pl.sessions.detailsTitle }} />
          <Stack.Screen name="schedule/rules" options={{ title: pl.schedule.rulesTitle }} />
          <Stack.Screen name="schedule/rule-edit" options={{ title: pl.schedule.ruleNewTitle }} />
          <Stack.Screen name="analytics/exercise/[id]" options={{ title: pl.analytics.title }} />
          <Stack.Screen name="settings" options={{ title: pl.settings.title }} />
          <Stack.Screen name="dev-ui" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
