import { zodResolver } from '@hookform/resolvers/zod';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useExercise, useExerciseUsage, useMuscleGroups } from '@/data/hooks/useExercises';
import { useSetting, useWeightUnit } from '@/data/hooks/useSetting';
import {
  makeExerciseInputSchema,
  type ExerciseInput,
  type ExerciseOutput,
} from '@/data/repositories/exerciseInput';
import {
  exerciseRepo,
  TrackingTypeLockedError,
  type ExerciseWithMuscles,
} from '@/data/repositories/exerciseRepo';
import {
  DEFAULT_INCREMENTS,
  resolveIncrements,
  type Equipment,
} from '@/data/repositories/settingsRepo';
import { runRepo } from '@/data/run';
import { formatWeightValue } from '@/domain/units';
import type { MuscleGroup } from '@/data/types';
import { pl } from '@/i18n/pl';
import { usePickerStore } from '@/stores/pickerStore';
import {
  AppText,
  Button,
  Chip,
  ChoiceChips,
  Screen,
  SegmentedControl,
  spacing,
  TextField,
  useTheme,
  WeightField,
} from '@/ui';

import { EQUIPMENT_OPTIONS, TRACKING_OPTIONS } from './meta';

const t = pl.exercises;

/** No id = new custom exercise. Built-in exercise = notes only. */
export function ExerciseEdit({ id }: { id?: string }) {
  const { colors } = useTheme();
  const exercise = useExercise(id ?? '');
  const usage = useExerciseUsage(id ?? '');
  const muscles = useMuscleGroups();

  if ((id && exercise.isLoading) || muscles.isLoading) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (exercise.error || muscles.error || (id && !exercise.data)) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>
          {exercise.error || muscles.error ? pl.common.error : t.notFound}
        </AppText>
      </Screen>
    );
  }
  if (exercise.data && !exercise.data.isCustom) return <NotesForm exercise={exercise.data} />;
  return (
    <ExerciseForm
      existing={exercise.data}
      muscleGroups={muscles.data}
      trackingLocked={usage.hasHistory}
    />
  );
}

function ExerciseForm({
  existing,
  muscleGroups,
  trackingLocked,
}: {
  existing: ExerciseWithMuscles | null;
  muscleGroups: MuscleGroup[];
  trackingLocked: boolean;
}) {
  const { colors } = useTheme();
  // Same rules as the repository (name uniqueness against current DB names).
  const schema = useMemo(
    () => makeExerciseInputSchema(runRepo(exerciseRepo.takenNames, existing?.id)),
    [existing?.id],
  );
  const { control, handleSubmit, setValue, getValues } = useForm<
    ExerciseInput,
    unknown,
    ExerciseOutput
  >({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      name: existing?.name ?? '',
      trackingType: existing?.trackingType ?? 'weight_reps',
      equipment: existing?.equipment ?? 'barbell',
      primary:
        existing?.muscles.filter((m) => m.role === 'primary').map((m) => m.muscleGroupId) ?? [],
      secondary:
        existing?.muscles.filter((m) => m.role === 'secondary').map((m) => m.muscleGroupId) ?? [],
      weightIncrementKg: existing?.weightIncrementKg ?? null,
      notes: existing?.notes ?? '',
    },
  });
  const primary = useWatch({ control, name: 'primary' });
  const equipment = useWatch({ control, name: 'equipment' });
  const trackingType = useWatch({ control, name: 'trackingType' });
  const [saveError, setSaveError] = useState<string | null>(null);

  const save = handleSubmit((v) => {
    try {
      if (existing) runRepo(exerciseRepo.update, existing.id, v);
      // picker (if it opened this screen) preselects the new exercise
      else usePickerStore.getState().setCreated(runRepo(exerciseRepo.create, v));
      router.back();
    } catch (err) {
      setSaveError(err instanceof TrackingTypeLockedError ? t.trackingTypeLocked : t.saveError);
    }
  });

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: existing ? t.editTitle : t.newTitle }} />
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            testID="exercise-name-input"
            label={t.name}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={80}
          />
        )}
      />
      <Controller
        control={control}
        name="trackingType"
        render={({ field }) => (
          <View style={styles.group}>
            <AppText variant="muted">{t.trackingType}</AppText>
            {trackingLocked ? (
              <>
                <AppText>{t.trackingDescriptions[field.value]}</AppText>
                <AppText variant="caption" testID="tracking-locked">
                  {t.trackingTypeLocked}
                </AppText>
              </>
            ) : (
              <>
                <SegmentedControl
                  testID="tracking-type"
                  options={TRACKING_OPTIONS.map((o) => ({
                    value: o.value,
                    label: t.trackingShort[o.value],
                  }))}
                  value={field.value}
                  onChange={field.onChange}
                />
                <AppText variant="caption">{t.trackingDescriptions[field.value]}</AppText>
              </>
            )}
          </View>
        )}
      />
      <Controller
        control={control}
        name="equipment"
        render={({ field }) => (
          <ChoiceChips
            testID="equipment"
            label={t.equipmentLabel}
            options={EQUIPMENT_OPTIONS}
            value={field.value}
            // Required: ignore tapping the selected chip (deselect).
            onChange={(v) => v && field.onChange(v)}
          />
        )}
      />
      {hasLoad(trackingType) ? (
        <Controller
          control={control}
          name="weightIncrementKg"
          render={({ field, fieldState }) => (
            <IncrementField
              equipment={equipment}
              valueKg={field.value ?? null}
              onChangeKg={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="primary"
        render={({ field, fieldState }) => (
          <MuscleMultiSelect
            testID="primary"
            label={t.primary}
            groups={muscleGroups}
            value={field.value}
            onChange={(next) => {
              field.onChange(next);
              // A muscle can't be both: drop new primaries from secondary.
              const secondary = getValues('secondary');
              const pruned = secondary.filter((m) => !next.includes(m));
              if (pruned.length !== secondary.length) setValue('secondary', pruned);
            }}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="secondary"
        render={({ field, fieldState }) => (
          <MuscleMultiSelect
            testID="secondary"
            label={t.secondary}
            groups={muscleGroups}
            exclude={primary}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="notes"
        render={({ field }) => (
          <TextField
            label={t.notes}
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            multiline
          />
        )}
      />
      {saveError ? <AppText style={{ color: colors.danger }}>{saveError}</AppText> : null}
      <Button testID="exercise-save" title={pl.common.save} onPress={save} />
    </Screen>
  );
}

const hasLoad = (type: string) => type === 'weight_reps' || type === 'bodyweight_reps';

/** Progression step; the placeholder shows the default for the equipment. */
function IncrementField({
  equipment,
  valueKg,
  onChangeKg,
  error,
}: {
  equipment: Equipment;
  valueKg: number | null;
  onChangeKg: (kg: number | null) => void;
  error?: string;
}) {
  const unit = useWeightUnit();
  const defaults = resolveIncrements(useSetting('defaultIncrements', {}));
  return (
    <View style={styles.group}>
      <WeightField
        testID="exercise-increment"
        label={`${t.weightIncrement} (${unit})`}
        unit={unit}
        valueKg={valueKg}
        onChangeKg={onChangeKg}
        commitOn="change"
        placeholder={formatWeightValue(defaults[equipment] ?? DEFAULT_INCREMENTS[equipment], unit)}
        error={error}
      />
      <AppText variant="caption">{t.weightIncrementHint}</AppText>
    </View>
  );
}

function MuscleMultiSelect({
  label,
  groups,
  value,
  onChange,
  exclude = [],
  error,
  testID,
}: {
  label: string;
  groups: MuscleGroup[];
  value: string[];
  onChange: (next: string[]) => void;
  exclude?: string[];
  error?: string;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <AppText variant="muted">{label}</AppText>
      <View style={styles.chips}>
        {groups
          .filter((g) => !exclude.includes(g.id))
          .map((g) => {
            const selected = value.includes(g.id);
            return (
              <Chip
                key={g.id}
                testID={`${testID}-${g.id}`}
                label={g.namePl}
                selected={selected}
                onPress={() =>
                  onChange(selected ? value.filter((v) => v !== g.id) : [...value, g.id])
                }
              />
            );
          })}
      </View>
      {error ? (
        <AppText variant="caption" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

function NotesForm({ exercise }: { exercise: ExerciseWithMuscles }) {
  const [notes, setNotes] = useState(exercise.notes ?? '');
  const [increment, setIncrement] = useState(exercise.weightIncrementKg);
  return (
    <Screen scroll>
      <Stack.Screen options={{ title: t.editNotesTitle }} />
      <AppText variant="heading">{exercise.name}</AppText>
      <AppText variant="muted">{t.builtInNotesOnly}</AppText>
      {hasLoad(exercise.trackingType) ? (
        <IncrementField
          equipment={exercise.equipment}
          valueKg={increment}
          onChangeKg={setIncrement}
        />
      ) : null}
      <TextField
        testID="exercise-notes-input"
        label={t.notes}
        value={notes}
        onChangeText={setNotes}
        multiline
      />
      <Button
        testID="exercise-save"
        title={pl.common.save}
        onPress={() => {
          runRepo(exerciseRepo.updateNotes, exercise.id, notes);
          runRepo(exerciseRepo.setIncrement, exercise.id, increment);
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
