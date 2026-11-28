import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ExerciseList } from '@/features/exercises/ExerciseList';
import { pl } from '@/i18n/pl';
import { EmptyState, Fab, SegmentedControl, spacing, useTheme } from '@/ui';

const t = pl.plansTab;
type Segment = 'plans' | 'exercises';

export function PlansTab() {
  const { colors } = useTheme();
  const [segment, setSegment] = useState<Segment>('plans');
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={styles.segment}>
        <SegmentedControl
          testID="plans-segment"
          options={[
            { value: 'plans', label: t.plans },
            { value: 'exercises', label: t.exercises },
          ]}
          value={segment}
          onChange={setSegment}
        />
      </View>
      {segment === 'plans' ? (
        // shortcut: placeholder until the plan list (T4.2).
        <EmptyState
          icon="clipboard-list-outline"
          title={t.plansComingTitle}
          message={t.plansComingMessage}
        />
      ) : (
        <>
          <ExerciseList onPressExercise={(x) => router.push(`/exercises/${x.id}`)} />
          <Fab
            testID="exercise-add"
            label={pl.exercises.add}
            onPress={() => router.push('/exercises/edit')}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  segment: { padding: spacing.lg, paddingBottom: spacing.sm },
});
