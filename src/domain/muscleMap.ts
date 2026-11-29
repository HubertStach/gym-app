import type { Slug } from 'react-native-body-highlighter';

export type { Slug };
export type MuscleGroupId = string;
export type MapEntry = { slug: Slug; intensity: number };

/** Our muscle groups → body-map slugs ([] = no representation on the map). */
export const MUSCLE_TO_SLUGS = {
  chest: ['chest'],
  lats: ['upper-back'],
  upper_back: ['upper-back'],
  traps: ['trapezius'],
  lower_back: ['lower-back'],
  front_delts: ['deltoids'],
  side_delts: ['deltoids'],
  rear_delts: ['deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearm'],
  abs: ['abs'],
  obliques: ['obliques'],
  glutes: ['gluteal'],
  quads: ['quadriceps'],
  hamstrings: ['hamstring'],
  adductors: ['adductors'],
  abductors: [], // the library has no abductors slug
  calves: ['calves'],
  cardio: [],
} as const satisfies Record<MuscleGroupId, readonly Slug[]>;

const slugsOf = (id: MuscleGroupId): readonly Slug[] =>
  (MUSCLE_TO_SLUGS as Record<string, readonly Slug[]>)[id] ?? [];

/** Exercise map intensities: 1 = secondary, 2 = primary (colors = [secondary, primary]). */
export const EXERCISE_SECONDARY = 1;
export const EXERCISE_PRIMARY = 2;

/** Several muscle groups on one slug → MAX (a sum would count the same sets twice). */
function maxBySlug(entries: Iterable<MapEntry>): MapEntry[] {
  const best = new Map<Slug, number>();
  for (const { slug, intensity } of entries)
    best.set(slug, Math.max(best.get(slug) ?? 0, intensity));
  return [...best].map(([slug, intensity]) => ({ slug, intensity }));
}

export function exerciseMapData(
  muscles: readonly { muscleGroupId: MuscleGroupId; role: 'primary' | 'secondary' }[],
): MapEntry[] {
  return maxBySlug(
    muscles.flatMap((m) =>
      slugsOf(m.muscleGroupId).map((slug) => ({
        slug,
        intensity: m.role === 'primary' ? EXERCISE_PRIMARY : EXERCISE_SECONDARY,
      })),
    ),
  );
}

/** Thresholds for one workout / one plan execution (the default ones are weekly). */
export const PER_WORKOUT_THRESHOLDS = [0, 2, 5, 8, 12] as const;
export const WEEKLY_THRESHOLDS = [0, 4, 9, 14, 20] as const;

/** Legend labels for thresholds: [0,4,9,14,20] → 1–4, 5–9, 10–14, 15–20, 20+. */
export function heatLabels(thresholds: readonly number[] = WEEKLY_THRESHOLDS): string[] {
  return thresholds
    .slice(1)
    .map((hi, i) => `${thresholds[i]! + 1}–${hi}`)
    .concat(`${thresholds.at(-1)}+`);
}

/** Sets per muscle → intensity 1..5: (t0,t1] → 1, (t1,t2] → 2 … > t4 → 5; 0 → no entry. */
export function volumeMapData(
  setsPerMuscle: ReadonlyMap<MuscleGroupId, number>,
  thresholds: readonly number[] = WEEKLY_THRESHOLDS,
): MapEntry[] {
  const entries: MapEntry[] = [];
  for (const [id, sets] of setsPerMuscle) {
    if (!(sets > (thresholds[0] ?? 0))) continue;
    const intensity = 1 + thresholds.slice(1).filter((t) => sets > t).length;
    for (const slug of slugsOf(id)) entries.push({ slug, intensity });
  }
  return maxBySlug(entries);
}

export function slugToMuscleGroups(slug: Slug): MuscleGroupId[] {
  return Object.entries(MUSCLE_TO_SLUGS)
    .filter(([, slugs]) => (slugs as readonly Slug[]).includes(slug))
    .map(([id]) => id);
}
