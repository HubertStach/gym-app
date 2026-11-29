import { router } from 'expo-router';
import { Alert } from 'react-native';

import { SessionInProgressError, sessionRepo } from '@/data/repositories/sessionRepo';
import { runRepo } from '@/data/run';
import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';

const t = pl.today;

const openActive = () => router.push('/workout/active');

function start(planId: string | null) {
  runRepo(sessionRepo.start, { planId, now: new Date() });
  useWorkoutUiStore.getState().skip();
  openActive();
}

/**
 * Starts a workout (plan or empty) and opens it. With another session in progress asks:
 * resume it, or discard it and start the new one.
 */
export function startWorkout(planId: string | null) {
  try {
    start(planId);
  } catch (err) {
    if (!(err instanceof SessionInProgressError)) {
      Alert.alert(t.startError);
      return;
    }
    Alert.alert(t.inProgressTitle, t.inProgressMessage, [
      { text: pl.common.cancel, style: 'cancel' },
      {
        text: t.discardAndStart,
        style: 'destructive',
        onPress: () => {
          runRepo(sessionRepo.discard, err.sessionId);
          start(planId);
        },
      },
      { text: t.resume, onPress: openActive },
    ]);
  }
}

export const resumeWorkout = openActive;
