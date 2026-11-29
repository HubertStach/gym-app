import { router } from 'expo-router';
import { Alert } from 'react-native';

import { SessionInProgressError, sessionRepo } from '@/data/repositories/sessionRepo';
import { runRepo } from '@/data/run';
import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';

const t = pl.today;

const openActive = () => router.push('/workout/active');

type Options = {
  /** How to show the workout (a deep link replaces its own route instead of pushing). */
  open?: () => void;
  /** Called when nothing was started (error or the user cancelled). */
  onAbort?: () => void;
};

function start(planId: string | null, open: () => void) {
  runRepo(sessionRepo.start, { planId, now: new Date() });
  useWorkoutUiStore.getState().skip();
  open();
}

/**
 * Starts a workout (plan or empty) and opens it. With another session in progress asks:
 * resume it, or discard it and start the new one.
 */
export function startWorkout(planId: string | null, { open = openActive, onAbort }: Options = {}) {
  try {
    start(planId, open);
  } catch (err) {
    if (!(err instanceof SessionInProgressError)) {
      Alert.alert(t.startError);
      onAbort?.();
      return;
    }
    Alert.alert(
      t.inProgressTitle,
      t.inProgressMessage,
      [
        { text: pl.common.cancel, style: 'cancel', onPress: onAbort },
        {
          text: t.discardAndStart,
          style: 'destructive',
          onPress: () => {
            runRepo(sessionRepo.discard, err.sessionId);
            start(planId, open);
          },
        },
        { text: t.resume, onPress: open },
      ],
      { onDismiss: onAbort },
    );
  }
}

export const resumeWorkout = openActive;
