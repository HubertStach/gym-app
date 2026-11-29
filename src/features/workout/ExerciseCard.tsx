import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import {
  sessionRepo,
  type LastPerformance,
  type SessionExerciseFull,
} from '@/data/repositories/sessionRepo';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { runRepo } from '@/data/run';
import type { SetEntry, TrackingType } from '@/data/types';
import type { WeightUnit } from '@/domain/units';
import { formatRepsRange } from '@/features/plans/format';
import { pl } from '@/i18n/pl';
import {
  actionMenu,
  AppText,
  Button,
  Card,
  confirmDialog,
  IconButton,
  spacing,
  TextField,
  useDebouncedCommit,
} from '@/ui';

import { SET_ROW_COLUMNS, SetRow } from './SetRow';

const t = pl.workout;

function columns(type: TrackingType, unit: WeightUnit): string[] {
  const c = t.columns;
  switch (type) {
    case 'weight_reps':
      return [c.weight(unit), c.reps];
    case 'bodyweight_reps':
      return [c.extraWeight(unit), c.reps];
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
  const unit = useWeightUnit();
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
        {columns(type, unit).map((c) => (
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

type CardProps = Props & {
  isFirst: boolean;
  isLast: boolean;
  /** Opens the picker to swap this exercise (owned by the screen). */
  onSwap: (exercise: SessionExerciseFull) => void;
};

/** Runs a repo write; a failure shows an alert (live queries keep the UI in sync). */
function attempt(fn: () => void) {
  try {
    fn();
  } catch {
    Alert.alert(t.actionError);
  }
}

export function ExerciseCard({
  exercise,
  previous,
  onSetCompleted,
  isFirst,
  isLast,
  onSwap,
}: CardProps) {
  const name = exercise.exercise.name;
  const range = formatRepsRange(exercise.targetRepsMin, exercise.targetRepsMax);
  const [editingNote, setEditingNote] = useState(false);
  const [note, setNote] = useState(exercise.notes ?? '');
  const saveNote = useDebouncedCommit((v: string) =>
    attempt(() => runRepo(sessionRepo.updateExerciseNotes, exercise.id, v)),
  );

  const openMenu = () =>
    actionMenu(name, [
      {
        label: t.swap,
        onPress: () =>
          exercise.sets.some((s) => s.isCompleted) ? Alert.alert(t.swapBlocked) : onSwap(exercise),
      },
      { label: t.note, onPress: () => setEditingNote(true) },
      {
        label: t.removeExercise,
        destructive: true,
        onPress: () =>
          confirmDialog({
            title: t.removeExerciseTitle,
            message: t.removeExerciseMessage,
            confirmLabel: pl.common.delete,
            destructive: true,
            onConfirm: () => attempt(() => runRepo(sessionRepo.removeExercise, exercise.id)),
          }),
      },
    ]);

  return (
    <Card testID={`workout-exercise-${exercise.exercise.seedKey ?? exercise.exerciseId}`}>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <AppText variant="heading">{name}</AppText>
          {range ? <AppText variant="muted">{t.repsTarget(range)}</AppText> : null}
        </View>
        <IconButton
          icon="chevron-up"
          accessibilityLabel={t.moveUp(name)}
          disabled={isFirst}
          onPress={() => attempt(() => runRepo(sessionRepo.moveExercise, exercise.id, 'up'))}
        />
        <IconButton
          icon="chevron-down"
          accessibilityLabel={t.moveDown(name)}
          disabled={isLast}
          onPress={() => attempt(() => runRepo(sessionRepo.moveExercise, exercise.id, 'down'))}
        />
        <IconButton
          testID={`exercise-menu-${exercise.exercise.seedKey ?? exercise.exerciseId}`}
          icon="dots-vertical"
          accessibilityLabel={t.exerciseMenu(name)}
          onPress={openMenu}
        />
      </View>
      {editingNote ? (
        <TextField
          testID="exercise-note-input"
          value={note}
          placeholder={t.notePlaceholder}
          accessibilityLabel={t.note}
          onChangeText={(v) => {
            setNote(v);
            saveNote.schedule(v);
          }}
          onBlur={() => {
            saveNote.flush();
            setEditingNote(false);
          }}
          autoFocus
          multiline
        />
      ) : exercise.notes ? (
        <AppText variant="caption">{exercise.notes}</AppText>
      ) : null}
      <SetTable exercise={exercise} previous={previous} onSetCompleted={onSetCompleted} />
      <View style={styles.addSet}>
        <Button
          testID={`add-set-${exercise.exercise.seedKey ?? exercise.exerciseId}`}
          variant="ghost"
          title={t.addSet}
          onPress={() => attempt(() => runRepo(sessionRepo.addSet, exercise.id))}
        />
      </View>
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
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  addSet: { flexDirection: 'row' },
  checkCol: { width: SET_ROW_COLUMNS.check },
});
