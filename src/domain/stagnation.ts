import { metricSeries, strengthMetric, type ExerciseSession } from './analytics';
import { daysBetweenKeys, type DateKey } from './dates';

/** One session of one exercise: e1RM, or max reps / duration for bodyweight / timed exercises. */
export type ExerciseSessionPoint = { date: DateKey; value: number };

export type Stagnation =
  | {
      stagnant: true;
      bestDate: DateKey;
      bestValue: number;
      /** sessions after the best one */
      sessionsSince: number;
      daysSince: number;
    }
  | { stagnant: false };

export const STAGNATION_MIN_SESSIONS = 4;
export const STAGNATION_MIN_DAYS = 21;
/** The exercise must still be in use. */
export const STAGNATION_ACTIVE_DAYS = 14;
/** A new value must beat the best by this much to count as progress (smaller = noise). */
export const STAGNATION_NOISE = 0.01;

/**
 * No progress for ≥ 4 sessions AND ≥ 21 days since the best result, while the exercise was done
 * in the last 14 days. A later result that beats the best by less than 1 % is noise: it does not
 * move the "best" forward.
 */
export function detectStagnation(
  history: readonly ExerciseSessionPoint[],
  todayKey: DateKey,
): Stagnation {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return { stagnant: false };

  let best = 0;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.value > sorted[best]!.value * (1 + STAGNATION_NOISE)) best = i;
  }
  const sessionsSince = sorted.length - 1 - best;
  const bestDate = sorted[best]!.date;
  const daysSince = daysBetweenKeys(bestDate, todayKey);
  const daysSinceLast = daysBetweenKeys(sorted.at(-1)!.date, todayKey);

  if (
    sessionsSince >= STAGNATION_MIN_SESSIONS &&
    daysSince >= STAGNATION_MIN_DAYS &&
    daysSinceLast <= STAGNATION_ACTIVE_DAYS
  ) {
    return { stagnant: true, bestDate, bestValue: sorted[best]!.value, sessionsSince, daysSince };
  }
  return { stagnant: false };
}

/** Several lifts stuck at once → a deload week (−10 % weight, −⅓ sets); otherwise vary the stimulus. */
export function stagnationAdvice(stagnantCount: number): 'deload' | 'variation' {
  return stagnantCount >= 3 ? 'deload' : 'variation';
}

export type StagnantExercise = {
  exerciseId: string;
  name: string;
  bestDate: DateKey;
  bestValue: number;
  sessionsSince: number;
  daysSince: number;
};

/**
 * Stagnant exercises among `histories` (per exercise, oldest first), longest-stuck first. The
 * metric is the one the progress chart uses (e1RM, max reps or duration).
 */
export function findStagnant(
  histories: ReadonlyMap<string, { name: string; sessions: readonly ExerciseSession[] }>,
  todayKey: DateKey,
): StagnantExercise[] {
  const out: StagnantExercise[] = [];
  for (const [exerciseId, { name, sessions }] of histories) {
    const points = metricSeries(sessions, strengthMetric(sessions));
    const s = detectStagnation(points, todayKey);
    if (s.stagnant) out.push({ exerciseId, name, ...s });
  }
  return out.sort((a, b) => b.daysSince - a.daysSince || a.name.localeCompare(b.name));
}

/** "Hide for 2 weeks" is stored as the first day the hint may return. */
export const STAGNATION_SNOOZE_DAYS = 14;
export const isSnoozed = (until: DateKey | undefined, todayKey: DateKey): boolean =>
  until != null && until > todayKey;
