import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { useSessionFull } from '@/data/hooks/useSession';
import { sessionRepo, type SessionFull } from '@/data/repositories/sessionRepo';
import { runRepo } from '@/data/run';
import { formatDayLong } from '@/domain/dates';
import { isCountedSet, sessionSummary } from '@/domain/stats';
import { formatWeight } from '@/domain/units';
import { supersetLabels } from '@/domain/superset';
import { SetTable } from '@/features/workout/ExerciseCard';
import { formatElapsed, formatPrevious } from '@/features/workout/format';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, confirmDialog, Screen, spacing, useTheme } from '@/ui';

const t = pl.sessions;

export function SessionDetails({ id }: { id: string }) {
  const { colors } = useTheme();
  const session = useSessionFull(id);
  if (session.isLoading) {
    return (
      <Screen contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (session.error || !session.data) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>
          {session.error ? pl.common.error : t.notFound}
        </AppText>
      </Screen>
    );
  }
  return <DetailsBody session={session.data} />;
}

/** Preview of a finished session; "Edit" switches to the same set table as the workout. */
function DetailsBody({ session }: { session: SessionFull }) {
  const unit = useWeightUnit();
  const [editing, setEditing] = useState(false);
  const labels = supersetLabels(
    session.exercises.map((e) => ({ id: e.id, supersetGroup: e.supersetGroup })),
  );
  const summary = sessionSummary(
    session,
    session.exercises.map((e) => ({ trackingType: e.exercise.trackingType, sets: e.sets })),
  );

  const remove = () =>
    confirmDialog({
      title: t.deleteTitle,
      message: t.deleteMessage,
      confirmLabel: pl.common.delete,
      destructive: true,
      onConfirm: () => {
        runRepo(sessionRepo.deleteSession, session.id);
        router.back();
      },
    });

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: session.planNameSnapshot ?? pl.workout.emptyWorkout }} />
      <AppText variant="muted">{formatDayLong(session.date)}</AppText>
      <AppText testID="session-stats">
        {[
          formatElapsed(summary.durationSec * 1000),
          t.setCount(summary.totalSets),
          formatWeight(summary.totalVolumeKg, unit, 1),
        ].join(' · ')}
      </AppText>
      {session.notes ? <AppText variant="muted">{session.notes}</AppText> : null}

      {session.exercises.map((e) => (
        <Card key={e.id} testID={`session-exercise-${e.exercise.seedKey ?? e.exerciseId}`}>
          <AppText variant="heading" testID={`session-title-${e.exercise.seedKey ?? e.exerciseId}`}>
            {labels.has(e.id) ? `${labels.get(e.id)} · ${e.exercise.name}` : e.exercise.name}
          </AppText>
          {editing ? (
            <>
              <SetTable exercise={e} previous={null} />
              <View style={styles.row}>
                <Button
                  testID={`history-add-set-${e.exercise.seedKey ?? e.exerciseId}`}
                  variant="ghost"
                  title={pl.workout.addSet}
                  onPress={() => {
                    try {
                      runRepo(sessionRepo.addSet, e.id);
                    } catch {
                      Alert.alert(pl.workout.actionError);
                    }
                  }}
                />
              </View>
            </>
          ) : (
            <SetList exercise={e} />
          )}
        </Card>
      ))}

      <Button
        testID="session-edit"
        variant={editing ? 'primary' : 'secondary'}
        title={editing ? t.doneEditing : t.edit}
        onPress={() => setEditing(!editing)}
      />
      <Button testID="session-delete" variant="danger" title={t.delete} onPress={remove} />
    </Screen>
  );
}

function SetList({ exercise }: { exercise: SessionFull['exercises'][number] }) {
  const unit = useWeightUnit();
  const sets = exercise.sets.filter((s) => s.isCompleted);
  if (!sets.length) return <AppText variant="muted">{t.noSets}</AppText>;
  let n = 0;
  return (
    <View style={styles.sets}>
      {sets.map((s) => {
        const label = isCountedSet(s) ? `${++n}.` : pl.workout.warmupShort;
        return (
          <AppText key={s.id} variant="muted">
            {`${label} ${formatPrevious(s, exercise.exercise.trackingType, unit) ?? '—'}`}
          </AppText>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  sets: { gap: spacing.xs },
});
