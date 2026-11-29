import { router } from 'expo-router';

import { startWorkout } from './useStartWorkout';

/** Route param (string | string[] | missing) → plan id; blank means an empty workout. */
export function planIdFromParam(param: string | string[] | undefined): string | null {
  const raw = Array.isArray(param) ? param[0] : param;
  const id = raw?.trim();
  return id ? id : null;
}

/**
 * gymapp://workout/start?planId=… (widget button): starts the plan's workout and replaces this
 * route with the active workout, so "back" never lands on an empty start screen.
 */
export function startFromLink(param: string | string[] | undefined) {
  startWorkout(planIdFromParam(param), {
    open: () => router.replace('/workout/active'),
    onAbort: () => router.replace('/'),
  });
}
