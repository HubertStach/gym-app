import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator } from 'react-native';

import { pl } from '@/i18n/pl';
import { startFromLink } from '@/features/workout/startLink';
import { Screen, useTheme } from '@/ui';

/** Deep-link target of the widget's "Start" button: gymapp://workout/start?planId=… */
export default function WorkoutStartRoute() {
  const { colors } = useTheme();
  const { planId } = useLocalSearchParams<{ planId?: string }>();
  const started = useRef(false); // strict-mode double effects must not start twice
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startFromLink(planId);
  }, [planId]);
  return (
    <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
    </Screen>
  );
}
