import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  useActiveSessionRow,
  useLastPerformances,
  useSessionFull,
  useSessionSuggestions,
} from '@/data/hooks/useSession';
import { useSetting } from '@/data/hooks/useSetting';
import {
  sessionRepo,
  SwapNotAllowedError,
  type SessionFull,
} from '@/data/repositories/sessionRepo';
import { DEFAULT_REST_SEC } from '@/data/repositories/settingsRepo';
import { runRepo } from '@/data/run';
import { usePickerResult } from '@/features/exercises/usePickerResult';
import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';
import { AppText, Button, confirmDialog, EmptyState, spacing, useTheme } from '@/ui';

import { ExerciseCard } from './ExerciseCard';
import { RestTimerBar } from './RestTimerBar';
import { WorkoutHeader } from './WorkoutHeader';

const t = pl.workout;
const WARMUP_REST_MAX_SEC = 60;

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

/** Ends the session: summary, or back when nothing was completed (session discarded). */
function finishWorkout(sessionId: string) {
  const { discarded } = runRepo(sessionRepo.finish, sessionId, new Date());
  useWorkoutUiStore.getState().skip();
  if (discarded) {
    Alert.alert(t.discardedTitle, t.discardedMessage);
    router.back();
  } else {
    router.replace({ pathname: '/workout/summary/[id]', params: { id: sessionId } });
  }
}

function WorkoutBody({ session }: { session: SessionFull }) {
  const { colors } = useTheme();
  const previous = useLastPerformances(
    session.exercises.map((e) => e.exerciseId),
    session.id,
  );
  const suggestions = useSessionSuggestions(
    session.id,
    session.exercises.map((e) => e.id).join(','),
  );
  const defaultRest = useSetting('defaultRestSec', DEFAULT_REST_SEC);
  const startRest = useWorkoutUiStore((s) => s.start);
  // Session exercise being swapped; null = the picker adds a new exercise.
  const [swapTarget, setSwapTarget] = useState<string | null>(null);

  const openPicker = (target: string | null) => {
    setSwapTarget(target);
    router.push({
      pathname: '/exercises/picker',
      params: { mode: 'single', context: target ? 'swap' : 'workout' },
    });
  };

  usePickerResult(([exerciseId]) => {
    if (!exerciseId) return;
    try {
      if (swapTarget) runRepo(sessionRepo.swapExercise, swapTarget, exerciseId);
      else runRepo(sessionRepo.addExercise, session.id, exerciseId);
    } catch (err) {
      Alert.alert(err instanceof SwapNotAllowedError ? t.swapBlocked : t.actionError);
    }
    setSwapTarget(null);
  });

  const incomplete = session.exercises.reduce(
    (n, e) => n + e.sets.filter((s) => !s.isCompleted).length,
    0,
  );
  const confirmFinish = () =>
    confirmDialog({
      title: t.finishTitle,
      message: incomplete ? t.finishIncomplete(incomplete) : undefined,
      confirmLabel: t.finish,
      onConfirm: () => finishWorkout(session.id),
    });
  const confirmDiscard = () =>
    confirmDialog({
      title: t.discardTitle,
      message: t.discardMessage,
      confirmLabel: t.discard,
      destructive: true,
      onConfirm: () => {
        runRepo(sessionRepo.discard, session.id);
        useWorkoutUiStore.getState().skip();
        router.back();
      },
    });

  const last = session.exercises.length - 1;
  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.bg }]}
      edges={['top', 'left', 'right']}
    >
      <WorkoutHeader
        title={session.planNameSnapshot ?? t.emptyWorkout}
        startedAt={session.startedAt}
        onClose={() => router.back()}
        right={<Button testID="workout-finish" title={t.finish} onPress={confirmFinish} />}
      />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {session.exercises.length === 0 ? (
            <AppText variant="muted">{t.noExercises}</AppText>
          ) : null}
          {session.exercises.map((e, i) => (
            <ExerciseCard
              key={e.id}
              exercise={e}
              previous={previous.get(e.exerciseId)}
              suggestion={suggestions.get(e.id)}
              isFirst={i === 0}
              isLast={i === last}
              onSwap={(x) => openPicker(x.id)}
              onSetCompleted={(set) =>
                startRest(
                  // a warm-up never holds you for long
                  Math.min(
                    e.restSec ?? defaultRest,
                    set.kind === 'warmup' ? WARMUP_REST_MAX_SEC : Infinity,
                  ),
                  Date.now(),
                )
              }
            />
          ))}
          <View style={styles.actions}>
            <Button
              testID="workout-add-exercise"
              variant="secondary"
              title={t.addExercise}
              onPress={() => openPicker(null)}
            />
            <Button
              testID="workout-discard"
              variant="ghost"
              title={t.discard}
              onPress={confirmDiscard}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <RestTimerBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xxl, alignSelf: 'center' },
  list: { gap: spacing.md, padding: spacing.md, paddingBottom: spacing.xxl * 4 },
  actions: { gap: spacing.sm },
});
