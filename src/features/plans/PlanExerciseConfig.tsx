import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { ZodError } from 'zod';

import { usePlanExercise, type PlanExerciseDetail } from '@/data/hooks/usePlans';
import { planRepo, type PlanExercisePatch } from '@/data/repositories/planRepo';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { runRepo } from '@/data/run';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Chip,
  IconButton,
  NumberField,
  Screen,
  spacing,
  TextField,
  useDebouncedCommit,
  useTheme,
  WeightField,
} from '@/ui';

import { formatRest } from './format';

const t = pl.plans.config;
const REST_PRESETS = [60, 90, 120, 180] as const;

type FieldErrors = Partial<Record<keyof PlanExercisePatch, string>>;

export function PlanExerciseConfig({ id }: { id: string }) {
  const { colors } = useTheme();
  const pe = usePlanExercise(id);
  if (pe.isLoading) {
    return (
      <Screen contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (pe.error || !pe.data) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>
          {pe.error ? pl.common.error : t.notFound}
        </AppText>
      </Screen>
    );
  }
  return <ConfigForm pe={pe.data} />;
}

/** Every change is written at once (text: debounced); invalid values show an error and are not saved. */
function ConfigForm({ pe }: { pe: PlanExerciseDetail }) {
  const type = pe.exercise.trackingType;
  const unit = useWeightUnit();
  const hasReps = type === 'weight_reps' || type === 'bodyweight_reps';
  const [errors, setErrors] = useState<FieldErrors>({});
  // Rejected values stay in their fields and are retried with the next change, so
  // 8–12 → 15–20 works in either order (min 15 alone fails until max is 20).
  const [rejected, setRejected] = useState<PlanExercisePatch>({});
  const [notes, setNotes] = useState(pe.notes ?? '');

  const save = (change: PlanExercisePatch) => {
    const patch = { ...rejected, ...change };
    try {
      runRepo(planRepo.updatePlanExercise, pe.id, patch);
      setErrors({});
      setRejected({});
    } catch (err) {
      if (!(err instanceof ZodError)) {
        Alert.alert(pl.plans.saveError);
        return;
      }
      const next: FieldErrors = {};
      for (const issue of err.issues) {
        const key = issue.path[0] as keyof PlanExercisePatch;
        next[key] ??= issue.message;
      }
      setErrors(next);
      setRejected(patch);
    }
  };
  const saveNotes = useDebouncedCommit((v: string) => save({ notes: v }));

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: pe.exercise.name }} />

      <View style={styles.section}>
        <AppText variant="muted">{t.sets}</AppText>
        <View style={styles.stepper}>
          <IconButton
            testID="config-sets-dec"
            icon="minus"
            accessibilityLabel={t.decrease}
            disabled={pe.targetSets <= 1}
            onPress={() => save({ targetSets: pe.targetSets - 1 })}
          />
          <AppText variant="title" testID="config-sets" style={styles.stepValue}>
            {pe.targetSets}
          </AppText>
          <IconButton
            testID="config-sets-inc"
            icon="plus"
            accessibilityLabel={t.increase}
            disabled={pe.targetSets >= 20}
            onPress={() => save({ targetSets: pe.targetSets + 1 })}
          />
        </View>
        {errors.targetSets ? <ErrorText text={errors.targetSets} /> : null}
      </View>

      {hasReps ? (
        <View style={styles.pair}>
          <View style={styles.flex}>
            <NumberField
              testID="config-reps-min"
              label={t.repsMin}
              value={pe.repsMin}
              onChangeValue={(v) => save({ repsMin: v })}
              error={errors.repsMin}
            />
          </View>
          <View style={styles.flex}>
            <NumberField
              testID="config-reps-max"
              label={t.repsMax}
              value={pe.repsMax}
              onChangeValue={(v) => save({ repsMax: v })}
              error={errors.repsMax}
            />
          </View>
        </View>
      ) : null}

      {hasReps ? (
        <WeightField
          testID="config-weight"
          label={type === 'bodyweight_reps' ? t.extraWeight(unit) : t.weight(unit)}
          placeholder={t.optional}
          unit={unit}
          valueKg={pe.targetWeightKg}
          allowNegative={type === 'bodyweight_reps'}
          onChangeKg={(v) => save({ targetWeightKg: v })}
          error={errors.targetWeightKg}
        />
      ) : null}

      {type === 'duration' ? (
        <NumberField
          testID="config-duration"
          label={t.duration}
          value={pe.targetDurationSec}
          onChangeValue={(v) => save({ targetDurationSec: v })}
          error={errors.targetDurationSec}
        />
      ) : null}

      <View style={styles.section}>
        <AppText variant="muted">{t.rest}</AppText>
        <View style={styles.chips}>
          {REST_PRESETS.map((sec) => (
            <Chip
              key={sec}
              testID={`config-rest-${sec}`}
              label={formatRest(sec)}
              selected={pe.restSec === sec}
              onPress={() => save({ restSec: sec })}
            />
          ))}
        </View>
        <NumberField
          testID="config-rest-custom"
          label={t.restCustom}
          value={pe.restSec}
          onChangeValue={(v) =>
            v == null
              ? setErrors({ ...errors, restSec: pl.plans.errors.restRange })
              : save({ restSec: v })
          }
          error={errors.restSec}
        />
      </View>

      <TextField
        testID="config-notes"
        label={t.notes}
        value={notes}
        onChangeText={(v) => {
          setNotes(v);
          saveNotes.schedule(v);
        }}
        onBlur={saveNotes.flush}
        multiline
      />
    </Screen>
  );
}

function ErrorText({ text }: { text: string }) {
  const { colors } = useTheme();
  return <AppText style={{ color: colors.danger }}>{text}</AppText>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  section: { gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepValue: { minWidth: 40, textAlign: 'center' },
  pair: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
