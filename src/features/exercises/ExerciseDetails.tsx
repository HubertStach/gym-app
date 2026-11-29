import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { useExerciseHistory } from '@/data/hooks/useAnalytics';
import { useExercise, useExerciseUsage } from '@/data/hooks/useExercises';
import { useProfile } from '@/data/hooks/useProfile';
import { exerciseRepo, type ExerciseWithMuscles } from '@/data/repositories/exerciseRepo';
import { runRepo } from '@/data/run';
import { RecentSessionsCard, RecordsCard } from '@/features/analytics/ExerciseHistoryCards';
import {
  exerciseMapData,
  MUSCLE_TO_SLUGS,
  slugToMuscleGroups,
  type Slug,
} from '@/domain/muscleMap';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Card,
  Chip,
  confirmDialog,
  genderForSex,
  MuscleLegend,
  MuscleMap,
  Screen,
  spacing,
  useTheme,
} from '@/ui';

const t = pl.exercises;

export function ExerciseDetails({ id }: { id: string }) {
  const { colors } = useTheme();
  const { data: exercise, isLoading, error } = useExercise(id);
  const usage = useExerciseUsage(id);
  const history = useExerciseHistory(id);
  const profile = useProfile();
  const [selectedSlug, setSelectedSlug] = useState<Slug | null>(null);
  const mapData = useMemo(() => exerciseMapData(exercise?.muscles ?? []), [exercise]);

  if (isLoading) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (error || !exercise) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>{error ? pl.common.error : t.notFound}</AppText>
      </Screen>
    );
  }

  const highlighted = new Set(selectedSlug ? slugToMuscleGroups(selectedSlug) : []);
  const unmapped = exercise.muscles.filter(
    (m) => !(MUSCLE_TO_SLUGS as Record<string, readonly string[]>)[m.muscleGroupId]?.length,
  );
  const primary = exercise.muscles.filter((m) => m.role === 'primary');
  const secondary = exercise.muscles.filter((m) => m.role === 'secondary');

  const onDelete = () => {
    if (usage.isUsed) {
      Alert.alert(t.cannotDeleteTitle, t.errors.inUse);
      return;
    }
    confirmDialog({
      title: t.deleteTitle,
      message: t.deleteMessage,
      confirmLabel: pl.common.delete,
      destructive: true,
      onConfirm: () => {
        runRepo(exerciseRepo.delete, exercise.id);
        router.back();
      },
    });
  };

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: t.detailsTitle }} />
      <Card>
        <AppText variant="title" testID="exercise-name">
          {exercise.name}
        </AppText>
        <AppText variant="muted">
          {[
            t.trackingTypes[exercise.trackingType],
            t.equipment[exercise.equipment],
            exercise.isCustom ? t.custom : null,
            exercise.isArchived ? t.hidden : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      </Card>

      <Card>
        <View style={styles.map}>
          <MuscleMap
            testID="exercise-muscle-map"
            mode="exercise"
            data={mapData}
            gender={genderForSex(profile.data?.sex)}
            onMusclePress={(slug) => setSelectedSlug((s) => (s === slug ? null : slug))}
          />
          <MuscleLegend mode="exercise" />
        </View>
        <MuscleSection title={t.primary} muscles={primary} highlighted={highlighted} />
        <MuscleSection title={t.secondary} muscles={secondary} highlighted={highlighted} />
        {unmapped.length ? (
          <AppText variant="caption" testID="exercise-not-on-map">
            {t.notOnMap(unmapped.map((m) => m.namePl).join(', '))}
          </AppText>
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading">{t.notes}</AppText>
        <AppText variant={exercise.notes ? 'body' : 'muted'}>{exercise.notes ?? t.noNotes}</AppText>
      </Card>

      <RecordsCard history={history.data} />
      <RecentSessionsCard history={history.data} limit={3} />
      <Button
        testID="exercise-progress"
        variant="secondary"
        title={pl.analytics.showProgress}
        onPress={() =>
          router.push({ pathname: '/analytics/exercise/[id]', params: { id: exercise.id } })
        }
      />

      <Actions exercise={exercise} onDelete={onDelete} />
    </Screen>
  );
}

function MuscleSection({
  title,
  muscles,
  highlighted,
}: {
  title: string;
  muscles: ExerciseWithMuscles['muscles'];
  highlighted: ReadonlySet<string>;
}) {
  return (
    <View style={styles.section}>
      <AppText variant="muted">{title}</AppText>
      {muscles.length ? (
        <View style={styles.chips}>
          {muscles.map((m) => (
            <Chip
              key={m.muscleGroupId}
              label={m.namePl}
              selected={highlighted.has(m.muscleGroupId)}
            />
          ))}
        </View>
      ) : (
        <AppText variant="caption">{pl.exercises.noSecondary}</AppText>
      )}
    </View>
  );
}

function Actions({ exercise, onDelete }: { exercise: ExerciseWithMuscles; onDelete: () => void }) {
  const toggleArchived = () =>
    runRepo(exercise.isArchived ? exerciseRepo.unarchive : exerciseRepo.archive, exercise.id);
  return (
    <View style={styles.section}>
      <Button
        testID="exercise-edit"
        title={exercise.isCustom ? t.editTitle : t.editNotesTitle}
        variant="secondary"
        onPress={() => router.push({ pathname: '/exercises/edit', params: { id: exercise.id } })}
      />
      <Button
        testID="exercise-toggle-archived"
        title={exercise.isArchived ? t.restore : t.hide}
        variant="secondary"
        onPress={toggleArchived}
      />
      {exercise.isCustom ? (
        <Button
          testID="exercise-delete"
          title={pl.common.delete}
          variant="danger"
          onPress={onDelete}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { gap: spacing.sm, alignItems: 'center' },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
