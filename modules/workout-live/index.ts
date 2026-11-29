import { requireOptionalNativeModule, type EventSubscription } from 'expo';

import type {
  ShowWorkoutParams,
  StartRestParams,
  WorkoutLiveAction,
  WorkoutLiveState,
} from './WorkoutLive.types';

export * from './WorkoutLive.types';

type Native = {
  showWorkout(p: ShowWorkoutParams): void;
  startRest(p: StartRestParams): void;
  adjustRest(deltaSec: number): void;
  endRest(): void;
  hide(): void;
  getState(): WorkoutLiveState;
  canPostPromoted(): boolean;
  openPromotedSettings(): void;
  addListener(event: 'onAction', cb: (e: WorkoutLiveAction) => void): EventSubscription;
};

const native = requireOptionalNativeModule<Native>('WorkoutLive');
if (!native && __DEV__) {
  console.warn('WorkoutLive native module not found — the lock-screen timer is disabled.');
}

// shortcut: silent no-op fallback when the native module is missing (e.g. Expo Go); rebuild the dev client.
const noop: Native = {
  showWorkout: () => {},
  startRest: () => {},
  adjustRest: () => {},
  endRest: () => {},
  hide: () => {},
  getState: () => ({ mode: 'hidden', restEndsAt: null, lastNativeActionAt: 0 }),
  canPostPromoted: () => false,
  openPromotedSettings: () => {},
  addListener: () => ({ remove: () => {} }) as EventSubscription,
};

/** Android notification with a native chronometer / rest countdown (see PLAN-v2 V2). */
const WorkoutLive: Native = native ?? noop;
export default WorkoutLive;
