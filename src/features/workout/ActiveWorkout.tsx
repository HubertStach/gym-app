import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useActiveSessionRow, useLastPerformances, useSessionFull } from '@/data/hooks/useSession';
import type { SessionFull } from '@/data/repositories/sessionRepo';
import { pl } from '@/i18n/pl';
import { AppText, EmptyState, spacing, useTheme } from '@/ui';

import { ExerciseCard } from './ExerciseCard';
import { WorkoutHeader } from './WorkoutHeader';

const t = pl.workout;

/** Full-screen workout logger for the unfinished session. Closing keeps it in progress. */
export function ActiveWorkout() {
  useKeepAwake();
  const { colors } = useTheme();
  const active = useActiveSessionRow();
  const session = useSessionFull(active.data?.id ?? '');

  if (session.data && !active.isLoading) return <WorkoutBody session={session.data} />;

  let body;
  if (active.isLoading || (active.data && session.isLoading)) {
    body = <ActivityIndicator style={styles.center} color={colors.primary} />;
  } else if (active.error || session.error) {
    body = <AppText style={[styles.center, { color: colors.danger }]}>{pl.common.error}</AppText>;
  } else {
    body = (
      <EmptyState
        icon="dumbbell"
        title={t.noActiveTitle}
        message={t.noActiveMessage}
        action={{ label: pl.common.close, onPress: () => router.back() }}
      />
    );
  }
  return <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>{body}</SafeAreaView>;
}

function WorkoutBody({ session }: { session: SessionFull }) {
  const { colors } = useTheme();
  const previous = useLastPerformances(
    session.exercises.map((e) => e.exerciseId),
    session.id,
  );
  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.bg }]}
      edges={['top', 'left', 'right']}
    >
      <WorkoutHeader
        title={session.planNameSnapshot ?? t.emptyWorkout}
        startedAt={session.startedAt}
        onClose={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {session.exercises.length === 0 ? <AppText variant="muted">{t.noExercises}</AppText> : null}
        {session.exercises.map((e) => (
          <ExerciseCard key={e.id} exercise={e} previous={previous.get(e.exerciseId)} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xxl, alignSelf: 'center' },
  list: { gap: spacing.md, padding: spacing.md, paddingBottom: spacing.xxl * 3 },
});
