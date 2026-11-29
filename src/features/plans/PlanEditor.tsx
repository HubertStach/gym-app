import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { ZodError } from 'zod';

import { usePlan, type PlanEditorData } from '@/data/hooks/usePlans';
import { useProfile } from '@/data/hooks/useProfile';
import { planRepo, type PlanExerciseWithExercise } from '@/data/repositories/planRepo';
import { runRepo } from '@/data/run';
import { PER_WORKOUT_THRESHOLDS, volumeMapData } from '@/domain/muscleMap';
import { formatDecimal } from '@/domain/units';
import { usePickerResult } from '@/features/exercises/usePickerResult';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Card,
  genderForSex,
  IconButton,
  MuscleLegend,
  MuscleMap,
  planColorKeys,
  Screen,
  spacing,
  TextField,
  touchTarget,
  useDebouncedCommit,
  useTheme,
} from '@/ui';

import { formatTargets } from './format';

const t = pl.plans;

/** Runs a repo write; a failure shows an alert (live queries keep the UI in sync). */
function attempt(fn: () => void) {
  try {
    fn();
  } catch {
    Alert.alert(t.saveError);
  }
}

export function PlanEditor({ id }: { id: string }) {
  const { colors } = useTheme();
  const plan = usePlan(id);
  if (plan.isLoading) {
    return (
      <Screen contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (plan.error || !plan.data) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>
          {plan.error ? pl.common.error : t.notFound}
        </AppText>
      </Screen>
    );
  }
  return <EditorBody plan={plan.data} />;
}

function EditorBody({ plan }: { plan: PlanEditorData }) {
  const { colors, planColor } = useTheme();
  const profile = useProfile();
  // Text fields keep local state; DB writes are debounced (300 ms) and flushed on blur.
  const [name, setName] = useState(plan.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [description, setDescription] = useState(plan.description ?? '');

  const saveName = useDebouncedCommit((value: string) => {
    try {
      runRepo(planRepo.update, plan.id, { name: value });
      setNameError(null);
    } catch (err) {
      if (err instanceof ZodError) setNameError(err.issues[0]?.message ?? t.saveError);
      else Alert.alert(t.saveError);
    }
  });
  const saveDescription = useDebouncedCommit((value: string) =>
    attempt(() => runRepo(planRepo.update, plan.id, { description: value })),
  );

  usePickerResult((ids) => attempt(() => runRepo(planRepo.addExercises, plan.id, ids)));

  const last = plan.exercises.length - 1;

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: plan.name || t.editorTitle }} />
      <TextField
        testID="plan-name-input"
        label={t.name}
        value={name}
        onChangeText={(v) => {
          setName(v);
          saveName.schedule(v);
        }}
        onBlur={saveName.flush}
        error={nameError}
        maxLength={60}
      />

      <View style={styles.section}>
        <AppText variant="muted">{t.color}</AppText>
        <View style={styles.colors} accessibilityRole="radiogroup">
          {planColorKeys.map((c, i) => {
            const selected = plan.color === c;
            return (
              <Pressable
                key={c}
                testID={`plan-color-${i}`}
                accessibilityRole="radio"
                accessibilityLabel={t.colorN(i + 1)}
                accessibilityState={{ selected }}
                onPress={() => attempt(() => runRepo(planRepo.update, plan.id, { color: c }))}
                style={styles.colorHit}
              >
                <View
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: planColor(c),
                      borderColor: selected ? colors.text : 'transparent',
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      <TextField
        testID="plan-description-input"
        label={t.description}
        placeholder={t.descriptionPlaceholder}
        value={description}
        onChangeText={(v) => {
          setDescription(v);
          saveDescription.schedule(v);
        }}
        onBlur={saveDescription.flush}
        multiline
      />

      <View style={styles.section}>
        <AppText variant="heading">{t.exercisesHeader}</AppText>
        {plan.exercises.length === 0 ? <AppText variant="muted">{t.noExercises}</AppText> : null}
        {plan.exercises.map((pe, i) => (
          <ExerciseRow key={pe.id} pe={pe} isFirst={i === 0} isLast={i === last} />
        ))}
        <Button
          testID="plan-add-exercises"
          variant="secondary"
          title={t.addExercises}
          onPress={() =>
            router.push({
              pathname: '/exercises/picker',
              params: { mode: 'multi', context: 'plan' },
            })
          }
        />
      </View>

      {plan.muscleSets.length ? (
        <Card>
          <AppText variant="heading">{t.musclesHeader}</AppText>
          <AppText variant="caption">{t.musclesHint}</AppText>
          <View style={styles.mapBox}>
            <MuscleMap
              testID="plan-muscle-map"
              mode="heat"
              size="sm"
              data={volumeMapData(
                new Map(plan.muscleSets.map((m) => [m.muscleGroupId, m.sets])),
                PER_WORKOUT_THRESHOLDS,
              )}
              gender={genderForSex(profile.data?.sex)}
            />
            <MuscleLegend
              mode="heat"
              thresholds={PER_WORKOUT_THRESHOLDS}
              caption={pl.muscleMap.perWorkoutCaption}
            />
          </View>
          {plan.muscleSets.map((m) => (
            <View key={m.muscleGroupId} style={styles.muscleRow}>
              <AppText style={styles.flex}>{m.namePl}</AppText>
              <AppText testID={`plan-muscle-${m.muscleGroupId}`}>{formatDecimal(m.sets)}</AppText>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function ExerciseRow({
  pe,
  isFirst,
  isLast,
}: {
  pe: PlanExerciseWithExercise;
  isFirst: boolean;
  isLast: boolean;
}) {
  const { colors } = useTheme();
  const unit = useWeightUnit();
  const name = pe.exercise.name;
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Pressable
        testID={`plan-exercise-${pe.exercise.seedKey ?? pe.exerciseId}`}
        accessibilityRole="button"
        style={styles.rowBody}
        onPress={() =>
          router.push({ pathname: '/plans/exercise-config', params: { planExerciseId: pe.id } })
        }
      >
        <AppText numberOfLines={2}>{name}</AppText>
        <AppText variant="muted">{formatTargets(pe, pe.exercise.trackingType, unit)}</AppText>
      </Pressable>
      <IconButton
        icon="chevron-up"
        accessibilityLabel={t.moveUp(name)}
        disabled={isFirst}
        onPress={() => attempt(() => runRepo(planRepo.movePlanExercise, pe.id, 'up'))}
      />
      <IconButton
        icon="chevron-down"
        accessibilityLabel={t.moveDown(name)}
        disabled={isLast}
        onPress={() => attempt(() => runRepo(planRepo.movePlanExercise, pe.id, 'down'))}
      />
      <IconButton
        icon="close"
        color={colors.danger}
        accessibilityLabel={t.removeExercise(name)}
        onPress={() => attempt(() => runRepo(planRepo.removePlanExercise, pe.id))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  section: { gap: spacing.sm },
  mapBox: { alignItems: 'center', gap: spacing.sm },
  colors: { flexDirection: 'row', flexWrap: 'wrap' },
  colorHit: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: touchTarget + 16,
  },
  rowBody: { flex: 1, gap: spacing.xs, paddingVertical: spacing.sm },
  muscleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
