import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useWeightUnit } from '@/data/hooks/useSetting';
import { sessionRepo, type SetPatch } from '@/data/repositories/sessionRepo';
import { runRepo } from '@/data/run';
import type { SetEntry, TrackingType } from '@/data/types';
import { fromUnit, toUnit } from '@/domain/units';
import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';
import {
  actionMenu,
  AppText,
  NumberField,
  radius,
  spacing,
  touchTarget,
  useTheme,
  type TextInputHandle,
} from '@/ui';

import { formatPrevious } from './format';

const t = pl.workout;
const round2 = (v: number) => Math.round(v * 100) / 100;

export type SetValues = Pick<SetEntry, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>;

const valuesOf = (s: SetValues): SetValues => ({
  weightKg: s.weightKg,
  reps: s.reps,
  durationSec: s.durationSec,
  distanceM: s.distanceM,
});

/** ✓ needs reps (×reps types), time (duration) or distance/time (cardio). */
export function canComplete(v: SetValues, type: TrackingType): boolean {
  switch (type) {
    case 'weight_reps':
    case 'bodyweight_reps':
      return (v.reps ?? 0) > 0;
    case 'duration':
      return (v.durationSec ?? 0) > 0;
    case 'distance_duration':
      return (v.distanceM ?? 0) > 0 || (v.durationSec ?? 0) > 0;
  }
}

type Props = {
  set: SetEntry;
  type: TrackingType;
  /** Same-index set from the last performance (grey hint; tap copies it). */
  previous?: SetValues | null;
  /** After ✓ (rest timer hook-in). */
  onCompleted?: (set: SetEntry) => void;
  /** 0-based position among sets of the same kind (warm-ups R1, R2…; working 1, 2…). */
  ordinal?: number;
  /** Opens the plate calculator for this set's weight (barbell exercises). */
  onPlates?: (kg: number | null) => void;
};

/**
 * One set. Values live in local state while typing (no DB write per keystroke) and are
 * saved on blur; ✓ saves the current values and marks the set completed.
 */
export function SetRow({ set, type, previous, onCompleted, ordinal, onPlates }: Props) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<SetValues>(() => valuesOf(set));
  const unit = useWeightUnit();
  const n = (ordinal ?? set.setIndex) + 1;
  // superset: the workout screen points at the next set to fill in
  const inputRef = useRef<TextInputHandle>(null);
  const focus = useWorkoutUiStore((s) => s.focus);
  const isFocusTarget =
    focus != null &&
    focus.sessionExerciseId === set.sessionExerciseId &&
    focus.setIndex === ordinal &&
    set.kind === 'working' &&
    !set.isCompleted;
  useEffect(() => {
    if (!isFocusTarget) return;
    inputRef.current?.focus();
    useWorkoutUiStore.getState().setFocus(null);
  }, [isFocusTarget]);
  const label = set.kind === 'warmup' ? t.warmupLabel : t.setLabel(n);

  const save = (v: SetPatch): boolean => {
    try {
      runRepo(sessionRepo.updateSet, set.id, v);
      return true;
    } catch {
      Alert.alert(t.invalidValue);
      return false;
    }
  };

  const toggle = () => {
    if (set.isCompleted) {
      runRepo(sessionRepo.uncompleteSet, set.id);
      return;
    }
    if (!save(draft)) return;
    runRepo(sessionRepo.completeSet, set.id, new Date());
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onCompleted?.(set);
  };

  const openMenu = () =>
    actionMenu(label, [
      {
        label: set.kind === 'warmup' ? t.markWorking : t.markWarmup,
        onPress: () => save({ ...draft, kind: set.kind === 'warmup' ? 'working' : 'warmup' }),
      },
      ...(onPlates ? [{ label: t.plateCalculator, onPress: () => onPlates(draft.weightKg) }] : []),
      {
        label: t.deleteSet,
        destructive: true,
        onPress: () => runRepo(sessionRepo.deleteSet, set.id),
      },
    ]);

  const prevText = previous ? formatPrevious(previous, type, unit) : null;
  const copyPrevious = () => {
    if (!previous) return;
    const v = valuesOf(previous);
    setDraft(v);
    save(v);
  };

  const field = (
    key: string,
    column: string,
    value: number | null,
    onChange: (v: number | null) => void,
    allowNegative = false,
  ) => (
    <View style={styles.cell}>
      <NumberField
        testID={`set-${set.setIndex}-${key}`}
        accessibilityLabel={`${label}, ${column}`}
        value={value}
        onChangeValue={onChange}
        commitOn="change"
        allowNegative={allowNegative}
        selectTextOnFocus
        ref={key === 'weight' || key === 'duration' || key === 'km' ? inputRef : undefined}
        onBlur={() => save(draft)}
        style={styles.input}
      />
    </View>
  );

  const patchDraft = (patch: Partial<SetValues>) => setDraft((d) => ({ ...d, ...patch }));
  const enabled = set.isCompleted || canComplete(draft, type);

  return (
    <View
      testID={`set-row-${set.setIndex}`}
      style={[styles.row, set.isCompleted && { backgroundColor: `${colors.success}26` }]}
    >
      <Pressable
        testID={`set-${set.setIndex}-menu`}
        onPress={openMenu}
        onLongPress={openMenu}
        hitSlop={{ left: 10, right: 4 }}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={styles.num}
      >
        <AppText style={styles.numText}>
          {set.kind === 'warmup' ? `${t.warmupShort}${n}` : n}
        </AppText>
      </Pressable>
      <Pressable
        style={styles.prev}
        onPress={copyPrevious}
        disabled={!prevText}
        accessibilityRole="button"
        accessibilityLabel={prevText ? t.copyPrevious(prevText) : undefined}
      >
        <AppText variant="muted" numberOfLines={1}>
          {prevText ?? '—'}
        </AppText>
      </Pressable>

      {type === 'weight_reps' || type === 'bodyweight_reps' ? (
        <>
          {field(
            'weight',
            type === 'bodyweight_reps' ? t.columns.extraWeight(unit) : t.columns.weight(unit),
            draft.weightKg == null ? null : round2(toUnit(draft.weightKg, unit)),
            (v) => patchDraft({ weightKg: v == null ? null : fromUnit(v, unit) }),
            type === 'bodyweight_reps',
          )}
          {field('reps', t.columns.reps, draft.reps, (v) => patchDraft({ reps: v }))}
        </>
      ) : null}
      {type === 'duration'
        ? field('duration', t.columns.durationSec, draft.durationSec, (v) =>
            patchDraft({ durationSec: v == null ? null : Math.round(v) }),
          )
        : null}
      {type === 'distance_duration' ? (
        <>
          {field('km', t.columns.km, draft.distanceM == null ? null : draft.distanceM / 1000, (v) =>
            patchDraft({ distanceM: v == null ? null : Math.round(v * 1000) }),
          )}
          {field(
            'min',
            t.columns.min,
            draft.durationSec == null ? null : Math.round((draft.durationSec / 60) * 10) / 10,
            (v) => patchDraft({ durationSec: v == null ? null : Math.round(v * 60) }),
          )}
        </>
      ) : null}

      <Pressable
        testID={`set-${set.setIndex}-check`}
        onPress={toggle}
        disabled={!enabled}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: set.isCompleted, disabled: !enabled }}
        accessibilityLabel={set.isCompleted ? t.uncomplete(n) : t.complete(n)}
        style={[
          styles.check,
          {
            backgroundColor: set.isCompleted ? colors.success : colors.surfaceAlt,
            opacity: enabled ? 1 : 0.4,
          },
        ]}
      >
        <MaterialCommunityIcons
          name="check"
          size={28}
          color={set.isCompleted ? colors.onPrimary : colors.textMuted}
        />
      </Pressable>
    </View>
  );
}

export const SET_ROW_COLUMNS = { num: 28, prev: 88, check: touchTarget + 4 } as const;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  num: {
    width: SET_ROW_COLUMNS.num,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { textAlign: 'center' },
  prev: { width: SET_ROW_COLUMNS.prev, minHeight: touchTarget, justifyContent: 'center' },
  cell: { flex: 1 },
  input: { textAlign: 'center', paddingHorizontal: spacing.xs },
  check: {
    width: SET_ROW_COLUMNS.check,
    height: touchTarget + 4,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
