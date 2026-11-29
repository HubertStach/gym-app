import { effectiveLoadKg, type TrackingType } from './load';
import { estimate1RM } from './oneRepMax';

export type StatSet = {
  kind: 'warmup' | 'working';
  isCompleted: boolean;
  weightKg: number | null;
  reps: number | null;
  durationSec: number | null;
  distanceM: number | null;
};
export type StatExercise = { trackingType: TrackingType; sets: readonly StatSet[] };

/** Counted in stats: completed working sets only. */
export const isCountedSet = (s: Pick<StatSet, 'kind' | 'isCompleted'>) =>
  s.isCompleted && s.kind === 'working';

/** load × reps; 0 without load or reps. */
export function setVolumeKg(
  set: Pick<StatSet, 'weightKg' | 'reps'>,
  type: TrackingType,
  bodyweightKg: number | null,
): number {
  const load = effectiveLoadKg(type, set, bodyweightKg);
  return load != null && load > 0 && set.reps ? load * set.reps : 0;
}

export type SessionSummary = {
  durationSec: number;
  totalSets: number;
  totalReps: number;
  totalVolumeKg: number;
  /** Exercises with at least one counted set. */
  exerciseCount: number;
};

export function sessionSummary(
  session: { startedAt: Date; finishedAt: Date | null; bodyweightKg: number | null },
  exercises: readonly StatExercise[],
): SessionSummary {
  let totalSets = 0;
  let totalReps = 0;
  let totalVolumeKg = 0;
  let exerciseCount = 0;
  for (const e of exercises) {
    const sets = e.sets.filter(isCountedSet);
    if (sets.length) exerciseCount++;
    for (const s of sets) {
      totalSets++;
      totalReps += s.reps ?? 0;
      totalVolumeKg += setVolumeKg(s, e.trackingType, session.bodyweightKg);
    }
  }
  const end = session.finishedAt ?? session.startedAt;
  return {
    durationSec: Math.max(0, Math.round((end.getTime() - session.startedAt.getTime()) / 1000)),
    totalSets,
    totalReps,
    totalVolumeKg,
    exerciseCount,
  };
}

/**
 * Best set: highest e1RM of the effective load; bodyweight without a known bodyweight →
 * most reps; duration → longest; cardio → longest distance (then time). Null if none.
 */
export function bestSet<S extends StatSet>(
  sets: readonly S[],
  type: TrackingType,
  bodyweightKg: number | null,
): S | null {
  const score = (s: S): number | null => {
    if (type === 'duration') return s.durationSec;
    if (type === 'distance_duration') return s.distanceM ?? s.durationSec;
    if (type === 'bodyweight_reps' && bodyweightKg == null) return s.reps;
    const load = effectiveLoadKg(type, s, bodyweightKg);
    return load == null || s.reps == null ? null : estimate1RM(load, s.reps);
  };
  let best: S | null = null;
  let bestScore = -Infinity;
  for (const s of sets) {
    const v = score(s);
    if (v != null && v > bestScore) {
      best = s;
      bestScore = v;
    }
  }
  return best;
}
