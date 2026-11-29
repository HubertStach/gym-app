import { create } from 'zustand';

type WorkoutUiState = {
  /** ms epoch when the rest ends; null = no rest timer. */
  restEndsAt: number | null;
  /** Length of the current rest (for the progress bar), seconds. */
  restTotalSec: number;
  /** Set the user should type into next (superset rounds); consumed by that SetRow. */
  focus: { sessionExerciseId: string; setIndex: number } | null;
  setFocus: (f: WorkoutUiState['focus']) => void;
  start: (sec: number, now: number) => void;
  /** ±seconds; never ends before `now`. */
  adjust: (deltaSec: number, now: number) => void;
  skip: () => void;
};

/** Ephemeral workout UI state. The timer stores an end timestamp, so it survives backgrounding. */
export const useWorkoutUiStore = create<WorkoutUiState>()((set, get) => ({
  restEndsAt: null,
  restTotalSec: 0,
  focus: null,
  setFocus: (focus) => set({ focus }),
  start: (sec, now) =>
    set({ restEndsAt: now + Math.max(0, sec) * 1000, restTotalSec: Math.max(0, sec) }),
  adjust: (deltaSec, now) => {
    const { restEndsAt, restTotalSec } = get();
    if (restEndsAt == null) return;
    const next = Math.max(now, restEndsAt + deltaSec * 1000);
    set({ restEndsAt: next, restTotalSec: Math.max(0, restTotalSec + deltaSec) });
  },
  skip: () => set({ restEndsAt: null, restTotalSec: 0 }),
}));

/** Whole seconds left (rounded up), never negative. */
export function restRemainingSec(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}
