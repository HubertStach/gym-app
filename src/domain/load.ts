export type TrackingType = 'weight_reps' | 'bodyweight_reps' | 'duration' | 'distance_duration';

/**
 * Load moved in a set: weight_reps → weightKg; bodyweight_reps → bodyweight + extra
 * (negative extra = assistance; null without bodyweight); time/cardio → null.
 */
export function effectiveLoadKg(
  type: TrackingType,
  set: { weightKg?: number | null },
  bodyweightKg: number | null,
): number | null {
  switch (type) {
    case 'weight_reps':
      return set.weightKg ?? null;
    case 'bodyweight_reps':
      return bodyweightKg == null ? null : bodyweightKg + (set.weightKg ?? 0);
    default:
      return null;
  }
}
