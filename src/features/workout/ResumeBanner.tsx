import { format } from 'date-fns';
import { StyleSheet, View } from 'react-native';

import { useActiveSessionRow } from '@/data/hooks/useSession';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { runRepo } from '@/data/run';
import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';
import { AppText, Button, Card, confirmDialog, spacing, useTheme } from '@/ui';

import { resumeWorkout } from './useStartWorkout';

const t = pl.today;

/** "Unfinished workout — Resume / Discard"; renders nothing without one. */
export function ResumeBanner() {
  const { colors } = useTheme();
  const active = useActiveSessionRow().data;
  if (!active) return null;
  const discard = () =>
    confirmDialog({
      title: pl.workout.discardTitle,
      message: pl.workout.discardMessage,
      confirmLabel: t.discard,
      destructive: true,
      onConfirm: () => {
        runRepo(sessionRepo.discard, active.id);
        useWorkoutUiStore.getState().skip();
      },
    });
  return (
    <Card testID="resume-banner" style={{ borderColor: colors.primary }}>
      <AppText variant="heading">{t.resumeTitle}</AppText>
      <AppText variant="muted">
        {t.resumeMessage(
          active.planNameSnapshot ?? pl.workout.emptyWorkout,
          format(active.startedAt, 'HH:mm'),
        )}
      </AppText>
      <View style={styles.actions}>
        <Button testID="resume-workout" title={t.resume} onPress={resumeWorkout} />
        <Button testID="resume-discard" variant="ghost" title={t.discard} onPress={discard} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
});
