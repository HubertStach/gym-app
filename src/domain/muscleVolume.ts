import { addDaysKey, type DateKey } from './dates';

export type MuscleRef = {
  exerciseId: string;
  muscleGroupId: string;
  role: 'primary' | 'secondary';
};
export type ExerciseSetCount = { exerciseId: string; sets: number };
export type VolumeSet = { exerciseId: string; date: DateKey; isWarmup?: boolean };

/** Working sets per muscle: +1 per set for each primary muscle, +0.5 for each secondary. */
export function setsPerMuscle(
  items: readonly ExerciseSetCount[],
  muscles: readonly MuscleRef[],
): Map<string, number> {
  const byExercise = new Map<string, MuscleRef[]>();
  for (const m of muscles)
    byExercise.set(m.exerciseId, [...(byExercise.get(m.exerciseId) ?? []), m]);
  const out = new Map<string, number>();
  for (const { exerciseId, sets } of items) {
    for (const m of byExercise.get(exerciseId) ?? []) {
      const add = sets * (m.role === 'primary' ? 1 : 0.5);
      out.set(m.muscleGroupId, (out.get(m.muscleGroupId) ?? 0) + add);
    }
  }
  return out;
}

/** Working (non-warm-up) sets in the 7 days from `weekStartKey`, per muscle. */
export function weeklySetsPerMuscle(
  sets: readonly VolumeSet[],
  muscles: readonly MuscleRef[],
  weekStartKey: DateKey,
): Map<string, number> {
  const end = addDaysKey(weekStartKey, 6);
  return setsPerMuscle(
    sets
      .filter((s) => !s.isWarmup && s.date >= weekStartKey && s.date <= end)
      .map((s) => ({ exerciseId: s.exerciseId, sets: 1 })),
    muscles,
  );
}
