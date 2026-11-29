import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pl } from '@/i18n/pl';
import { usePickerStore } from '@/stores/pickerStore';
import { Button, spacing, useTheme } from '@/ui';

import { ExerciseList } from './ExerciseList';

const t = pl.exercisePicker;

export type PickerMode = 'multi' | 'single';
export type PickerContext = 'plan' | 'workout' | 'swap';

/**
 * Exercise picker modal. Result goes to pickerStore (caller reads it with
 * usePickerResult); closing without confirming leaves no result.
 */
export function ExercisePicker({
  mode = 'multi',
  context = 'plan',
}: {
  mode?: PickerMode;
  context?: PickerContext;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Tap order = order of exercises added to the plan.
  const [selected, setSelected] = useState<string[]>([]);

  const finish = useCallback((ids: string[]) => {
    usePickerStore.getState().setResult(ids);
    router.back();
  }, []);

  // Drop a stale "created" id from an edit opened outside the picker.
  useEffect(() => usePickerStore.getState().setCreated(null), []);

  // Back from "+ Nowe ćwiczenie": preselect (multi) or return (single) the new exercise.
  useFocusEffect(
    useCallback(() => {
      const id = usePickerStore.getState().consumeCreated();
      if (!id) return;
      if (mode === 'single') finish([id]);
      else setSelected((s) => (s.includes(id) ? s : [...s, id]));
    }, [mode, finish]),
  );

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ title: t.titles[context] }} />
      <View style={styles.top}>
        <Button
          testID="picker-new-exercise"
          variant="ghost"
          title={t.newExercise}
          onPress={() => router.push('/exercises/edit')}
        />
      </View>
      <ExerciseList
        extraData={selected}
        bottomInset={mode === 'multi' ? 96 : spacing.lg}
        onPressExercise={(x) => (mode === 'single' ? finish([x.id]) : toggle(x.id))}
        renderRight={
          mode === 'multi'
            ? (x) => {
                const on = selected.includes(x.id);
                return (
                  <MaterialCommunityIcons
                    testID={`picker-check-${x.seedKey ?? x.id}`}
                    name={on ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={28}
                    color={on ? colors.primary : colors.textMuted}
                    accessibilityLabel={on ? t.selected : t.notSelected}
                  />
                );
              }
            : undefined
        }
      />
      {mode === 'multi' ? (
        <View
          style={[
            styles.bottom,
            {
              paddingBottom: spacing.lg + insets.bottom,
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
            },
          ]}
        >
          <Button
            testID="picker-confirm"
            title={t.addCount(selected.length)}
            disabled={selected.length === 0}
            onPress={() => finish(selected)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
