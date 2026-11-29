import WorkoutLive from '@modules/workout-live';
import { useEffect, useMemo, useState } from 'react';
import { Alert, AppState } from 'react-native';

import { useActiveSessionRow, useSessionFull } from '@/data/hooks/useSession';
import { useSetting, useWeightUnit } from '@/data/hooks/useSetting';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { runRepo } from '@/data/run';
import { buildLiveContent, hexToArgb } from '@/domain/liveContent';
import { ensurePermission } from '@/features/notifications/notifications';
import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';
import { useNow, useTheme } from '@/ui';

import { createLiveNotificationSync, type LiveSessionInfo } from './liveNotification';

const t = pl.workout.live;

/**
 * Mirrors the active workout and the rest timer in the native lock-screen notification
 * (modules/workout-live). Mounted once in the root layout; renders nothing.
 */
export function useLiveNotification() {
  const enabled = useSetting('liveNotificationEnabled', true);
  const asked = useSetting('liveNotificationAsked', false);
  const unit = useWeightUnit();
  const { colors } = useTheme();
  const active = useActiveSessionRow();
  const session = useSessionFull(active.data?.id ?? '');
  const minute = useNow(60_000);
  const [sync] = useState(() =>
    createLiveNotificationSync({
      native: WorkoutLive,
      store: useWorkoutUiStore,
      now: Date.now,
      restTitle: pl.workout.rest.label,
    }),
  );

  const data = active.data ? session.data : null;
  const info = useMemo<LiveSessionInfo | null>(() => {
    if (!enabled || !data) return null;
    const content = buildLiveContent(
      {
        planName: data.planNameSnapshot,
        startedAt: data.startedAt.getTime(),
        unit,
        exercises: data.exercises.map((e) => ({
          name: e.exercise.name,
          supersetGroup: e.supersetGroup,
          sets: e.sets,
        })),
      },
      minute,
      t,
    );
    return {
      ...content,
      sessionId: data.id,
      startedAt: data.startedAt.getTime(),
      colorArgb: hexToArgb(colors.primary),
    };
  }, [enabled, data, unit, minute, colors.primary]);

  useEffect(() => sync.setSession(info), [sync, info]);

  useEffect(() => {
    const unsubscribe = useWorkoutUiStore.subscribe(() => sync.syncRest());
    const action = WorkoutLive.addListener('onAction', sync.onAction);
    const app = AppState.addEventListener('change', (s) => s === 'active' && sync.onForeground());
    return () => {
      unsubscribe();
      action.remove();
      app.remove();
    };
  }, [sync]);

  // First workout with the feature on: explain, then ask for the notification permission once.
  const hasWorkout = data != null;
  useEffect(() => {
    if (!enabled || asked || !hasWorkout) return;
    runRepo(settingsRepo.set, 'liveNotificationAsked', true);
    Alert.alert(t.permissionTitle, t.permissionMessage, [
      { text: t.permissionLater, style: 'cancel' },
      { text: t.permissionAllow, onPress: () => void ensurePermission().catch(() => false) },
    ]);
  }, [enabled, asked, hasWorkout]);
}

/** Root-layout mount point for useLiveNotification. */
export function LiveNotificationSync() {
  useLiveNotification();
  return null;
}
