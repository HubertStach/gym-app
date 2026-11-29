import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import {
  sessionRepo,
  type LastPerformance,
  type SessionExerciseFull,
} from '@/data/repositories/sessionRepo';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { runRepo } from '@/data/run';
import type { Suggestion } from '@/domain/progression';
import type { SetEntry, TrackingType } from '@/data/types';
import { formatWeight, type WeightUnit } from '@/domain/units';
import { formatRepsRange } from '@/features/plans/format';
import { pl } from '@/i18n/pl';
import {
  actionMenu,
  AppText,
  Button,
  Card,
  Chip,
  confirmDialog,
  IconButton,
  spacing,
  TextField,
  useDebouncedCommit,
  useTheme,
} from '@/ui';

import { PlateCalculatorSheet } from './PlateCalculatorSheet';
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
  /** Opens the plate calculator (barbell exercises only). */
  onPlates?: (kg: number | null) => void;
  previous: LastPerformance | null | undefined;
  onSetCompleted?: (set: SetEntry) => void;
};

/** Set table with column headers for the exercise's tracking type. */
export function SetTable({ exercise, previous, onSetCompleted, onPlates }: Props) {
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
      {exercise.sets.map((s, i) => {
        // numbering and the "previous" hint follow the kind: R1, R2… / 1, 2…
        const ordinal = exercise.sets.slice(0, i).filter((x) => x.kind === s.kind).length;
        return (
          <SetRow
            key={s.id}
            set={s}
            type={type}
            ordinal={ordinal}
            previous={s.kind === 'working' ? (last[ordinal] ?? null) : null}
            onCompleted={onSetCompleted}
            onPlates={onPlates}
          />
        );
      })}
    </View>
  );
}

type CardProps = Props & {
  isFirst: boolean;
  isLast: boolean;
  /** Opens the picker to swap this exercise (owned by the screen). */
  onSwap: (exercise: SessionExerciseFull) => void;
  /** Progression suggestion for this exercise, if any. */
  suggestion?: Suggestion;
  /** "A1", "A2"… when the exercise is part of a superset. */
  supersetLabel?: string;
  /** No progress for weeks (see domain/stagnation). */
  stagnant?: boolean;
};

/** Runs a repo write; a failure shows an alert (live queries keep the UI in sync). */
function attempt(fn: () => void) {
  try {
    fn();
  } catch {
    Alert.alert(t.actionError);
  }
}

/** One-line progression hint with an "apply" button (writes into the unfinished sets). */
function SuggestionBanner({
  exercise,
  previous,
  suggestion: s,
}: {
  exercise: SessionExerciseFull;
  previous: LastPerformance | null | undefined;
  suggestion: Suggestion;
}) {
  const { colors } = useTheme();
  const unit = useWeightUnit();
  const sug = t.suggestion;
  const key = exercise.exercise.seedKey ?? exercise.exerciseId;
  const last = previous?.sets.length
    ? `${previous.sets.length} × ${Math.max(...previous.sets.map((x) => x.reps ?? 0))}`
    : null;
  const w = s.weightKg != null ? formatWeight(s.weightKg, unit) : '';
  let text: string;
  if (s.weightKg == null) {
    text =
      s.action === 'increase'
        ? sug.increaseDuration(s.durationSec ?? 0)
        : sug.holdDuration(s.durationSec ?? 0);
  } else if (s.action === 'increase') text = sug.increase(w, last);
  else if (s.action === 'decrease') text = sug.decrease(w, exercise.targetRepsMin ?? 0);
  else text = sug.hold(w, s.reps ?? 0);
  const pending = exercise.sets.filter((x) => x.kind === 'working' && !x.isCompleted);
  const applied = pending.every((x) =>
    s.weightKg != null ? x.weightKg === s.weightKg : x.durationSec === s.durationSec,
  );
  const color =
    s.action === 'increase'
      ? colors.success
      : s.action === 'decrease'
        ? colors.warning
        : colors.text;
  return (
    <View style={styles.suggestion} testID={`suggestion-${key}`}>
      <AppText style={[styles.flex, { color }]}>{text}</AppText>
      <Button
        testID={`suggestion-apply-${key}`}
        variant="secondary"
        title={applied ? sug.applied : sug.apply}
        disabled={applied || pending.length === 0}
        onPress={() => attempt(() => runRepo(sessionRepo.applySuggestion, exercise.id, s))}
      />
    </View>
  );
}

export function ExerciseCard({
  exercise,
  previous,
  onSetCompleted,
  isFirst,
  isLast,
  onSwap,
  suggestion,
  supersetLabel,
  stagnant,
}: CardProps) {
  const name = exercise.exercise.name;
  const range = formatRepsRange(exercise.targetRepsMin, exercise.targetRepsMax);
  const [editingNote, setEditingNote] = useState(false);
  const [platesOpen, setPlatesOpen] = useState(false);
  const [platesKg, setPlatesKg] = useState<number | null>(null);
  const hasPlates =
    exercise.exercise.equipment === 'barbell' && exercise.exercise.trackingType === 'weight_reps';
  const openPlates = (kg: number | null) => {
    setPlatesKg(kg);
    setPlatesOpen(true);
  };
  const [note, setNote] = useState(exercise.notes ?? '');
  const saveNote = useDebouncedCommit((v: string) =>
    attempt(() => runRepo(sessionRepo.updateExerciseNotes, exercise.id, v)),
  );

  // offered when the first working set has a weight and there is no warm-up yet
  const firstWorking = exercise.sets.find((s) => s.kind === 'working');
  const canWarmup =
    exercise.exercise.trackingType === 'weight_reps' &&
    !!firstWorking?.weightKg &&
    !exercise.sets.some((s) => s.kind === 'warmup');

  const openMenu = () =>
    actionMenu(name, [
      {
        label: t.swap,
        onPress: () =>
          exercise.sets.some((s) => s.isCompleted) ? Alert.alert(t.swapBlocked) : onSwap(exercise),
      },
      ...(canWarmup
        ? [
            {
              label: t.addWarmup,
              onPress: () =>
                attempt(() => {
                  if (runRepo(sessionRepo.addWarmup, exercise.id) === 0) Alert.alert(t.warmupNone);
                }),
            },
          ]
        : []),
      ...(hasPlates
        ? [
            {
              label: t.plateCalculator,
              onPress: () => openPlates(firstWorking?.weightKg ?? null),
            },
          ]
        : []),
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
          <AppText variant="heading">{supersetLabel ? `${supersetLabel} · ${name}` : name}</AppText>
          {range ? <AppText variant="muted">{t.repsTarget(range)}</AppText> : null}
          {stagnant ? (
            <View style={styles.chipRow}>
              <Chip
                label={pl.stagnation.chip}
                testID={`stagnation-chip-${exercise.exercise.seedKey ?? exercise.exerciseId}`}
              />
            </View>
          ) : null}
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
      {suggestion ? (
        <SuggestionBanner exercise={exercise} previous={previous} suggestion={suggestion} />
      ) : null}
      <SetTable
        exercise={exercise}
        previous={previous}
        onSetCompleted={onSetCompleted}
        onPlates={hasPlates ? openPlates : undefined}
      />
      {hasPlates ? (
        <PlateCalculatorSheet
          visible={platesOpen}
          initialKg={platesKg}
          onClose={() => setPlatesOpen(false)}
        />
      ) : null}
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
  chipRow: { flexDirection: 'row', marginTop: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  addSet: { flexDirection: 'row' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkCol: { width: SET_ROW_COLUMNS.check },
});
