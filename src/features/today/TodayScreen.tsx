import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { usePlanList } from '@/data/hooks/usePlans';
import { ResumeBanner } from '@/features/workout/ResumeBanner';
import { startWorkout } from '@/features/workout/useStartWorkout';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, Screen, spacing, useTheme } from '@/ui';

const t = pl.today;

// shortcut: temporary "Today" (resume banner + start from a plan); full version in T6.4.
export function TodayScreen() {
  const { colors } = useTheme();
  const plans = usePlanList();
  return (
    <Screen scroll>
      <ResumeBanner />
      <Card>
        <AppText variant="heading">{t.startHeader}</AppText>
        {plans.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {plans.error ? <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText> : null}
        {!plans.isLoading && !plans.error && plans.data.length === 0 ? (
          <AppText variant="muted">{t.noPlans}</AppText>
        ) : null}
        {plans.data.map((p) => (
          <View key={p.id} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: p.color }]} />
            <View style={styles.flex}>
              <AppText numberOfLines={1}>{p.name}</AppText>
              <AppText variant="caption">{pl.plans.exerciseCount(p.exerciseCount)}</AppText>
            </View>
            <Button
              testID={`start-plan-${p.id}`}
              title={t.start}
              onPress={() => startWorkout(p.id)}
            />
          </View>
        ))}
        <Button
          testID="start-empty"
          variant="secondary"
          title={t.emptyWorkout}
          onPress={() => startWorkout(null)}
        />
      </Card>
      {__DEV__ ? (
        <Button title={pl.devUi.title} variant="ghost" onPress={() => router.push('/dev-ui')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 12, height: 12, borderRadius: 6 },
  flex: { flex: 1 },
});
