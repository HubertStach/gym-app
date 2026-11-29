export type WorkoutLiveMode = 'hidden' | 'workout' | 'rest';

export type WorkoutLiveAction = {
  action: 'skip' | 'add15' | 'restDone';
  restEndsAt: number | null;
  /** Epoch ms of the native action. */
  at: number;
};

export type WorkoutLiveState = {
  mode: WorkoutLiveMode;
  restEndsAt: number | null;
  /** Epoch ms of the last action taken in the notification (0 = none). */
  lastNativeActionAt: number;
};

export type ShowWorkoutParams = {
  sessionId: string;
  title: string;
  subtitle: string;
  startedAt: number;
  /** ARGB as an unsigned number, e.g. 0xFFFF8A3D. */
  colorArgb: number;
};

export type StartRestParams = {
  endsAt: number;
  totalSec: number;
  title: string;
  subtitle: string;
  nextLabel: string | null;
};
