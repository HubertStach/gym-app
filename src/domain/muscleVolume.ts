import { addDaysKey, daysBetweenKeys, startOfWeekKey, type DateKey } from './dates';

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

export type NamedSetRow = VolumeSet & { exerciseName: string };

/**
 * Working sets per muscle: the last week of the range and the weekly average over the range.
 * One source for both the bar chart and the body map (they must agree).
 */
export function muscleSetStats(
  rows: readonly VolumeSet[],
  muscles: readonly MuscleRef[],
  from: DateKey,
  to: DateKey,
  weekStartsOn: 1 | 7,
): { thisWeek: Map<string, number>; average: Map<string, number> } {
  const weeks = Math.max(1, (daysBetweenKeys(from, to) + 1) / 7);
  const total = setsPerMuscle(
    rows.filter((r) => !r.isWarmup).map((r) => ({ exerciseId: r.exerciseId, sets: 1 })),
    muscles,
  );
  return {
    thisWeek: weeklySetsPerMuscle(rows, muscles, startOfWeekKey(to, weekStartsOn)),
    average: new Map([...total].map(([id, sets]) => [id, sets / weeks])),
  };
}

/** Exercises that contributed most sets to the given muscle groups (primary 1, secondary 0.5). */
export function topExercisesForMuscles(
  rows: readonly NamedSetRow[],
  muscles: readonly MuscleRef[],
  groupIds: readonly string[],
  limit = 3,
): { exerciseId: string; name: string; sets: number }[] {
  const wanted = new Set(groupIds);
  const weight = new Map<string, number>();
  for (const m of muscles) {
    if (!wanted.has(m.muscleGroupId)) continue;
    // an exercise hitting several wanted groups counts once, at its strongest role
    weight.set(
      m.exerciseId,
      Math.max(weight.get(m.exerciseId) ?? 0, m.role === 'primary' ? 1 : 0.5),
    );
  }
  const acc = new Map<string, { name: string; sets: number }>();
  for (const r of rows) {
    const w = weight.get(r.exerciseId);
    if (!w || r.isWarmup) continue;
    const cur = acc.get(r.exerciseId) ?? { name: r.exerciseName, sets: 0 };
    acc.set(r.exerciseId, { name: cur.name, sets: cur.sets + w });
  }
  return [...acc]
    .map(([exerciseId, v]) => ({ exerciseId, ...v }))
    .sort((a, b) => b.sets - a.sets || a.name.localeCompare(b.name))
    .slice(0, limit);
}
