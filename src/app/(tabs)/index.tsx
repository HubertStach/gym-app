import { router } from 'expo-router';

import { pl } from '@/i18n/pl';
import { AppText, Button, Screen } from '@/ui';

// Placeholder until T2.2 (onboarding redirect) and T5.5/T6.4 ("Dziś").
export default function Index() {
  return (
    <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
      <AppText variant="title">{pl.common.appName}</AppText>
      {__DEV__ ? (
        <Button title={pl.devUi.title} variant="ghost" onPress={() => router.push('/dev-ui')} />
      ) : null}
    </Screen>
  );
}
