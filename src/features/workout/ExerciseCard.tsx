import { StyleSheet, View } from 'react-native';

import type { LastPerformance, SessionExerciseFull } from '@/data/repositories/sessionRepo';
import type { SetEntry, TrackingType } from '@/data/types';
import { formatRepsRange } from '@/features/plans/format';
import { pl } from '@/i18n/pl';
import { AppText, Card, spacing } from '@/ui';

import { SET_ROW_COLUMNS, SetRow } from './SetRow';

const t = pl.workout;

function columns(type: TrackingType): string[] {
  const c = t.columns;
  switch (type) {
    case 'weight_reps':
      return [c.kg, c.reps];
    case 'bodyweight_reps':
      return [c.extraKg, c.reps];
    case 'duration':
      return [c.durationSec];
    case 'distance_duration':
      return [c.km, c.min];
  }
}

type Props = {
  exercise: SessionExerciseFull;
  previous: LastPerformance | null | undefined;
  onSetCompleted?: (set: SetEntry) => void;
};

/** Set table with column headers for the exercise's tracking type. */
export function SetTable({ exercise, previous, onSetCompleted }: Props) {
  const type = exercise.exercise.trackingType;
  const last = previous?.sets ?? [];
  return (
    <View>
      <View style={styles.header}>
        <AppText variant="caption" style={styles.numCol}>
          {t.columns.set}
        </AppText>
        <AppText variant="caption" style={styles.prevCol}>
          {t.columns.previous}
        </AppText>
        {columns(type).map((c) => (
          <AppText key={c} variant="caption" style={styles.col}>
            {c}
          </AppText>
        ))}
        <View style={styles.checkCol} />
      </View>
      {exercise.sets.map((s, i) => (
        <SetRow
          key={s.id}
          set={s}
          type={type}
          previous={last[i] ?? null}
          onCompleted={onSetCompleted}
        />
      ))}
    </View>
  );
}

export function ExerciseCard({ exercise, previous, onSetCompleted }: Props) {
  const range = formatRepsRange(exercise.targetRepsMin, exercise.targetRepsMax);
  return (
    <Card testID={`workout-exercise-${exercise.exercise.seedKey ?? exercise.exerciseId}`}>
      <AppText variant="heading">{exercise.exercise.name}</AppText>
      {range ? <AppText variant="muted">{t.repsTarget(range)}</AppText> : null}
      {exercise.notes ? <AppText variant="caption">{exercise.notes}</AppText> : null}
      <SetTable exercise={exercise} previous={previous} onSetCompleted={onSetCompleted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  numCol: { width: SET_ROW_COLUMNS.num, textAlign: 'center' },
  prevCol: { width: SET_ROW_COLUMNS.prev },
  col: { flex: 1, textAlign: 'center' },
  checkCol: { width: SET_ROW_COLUMNS.check },
});
