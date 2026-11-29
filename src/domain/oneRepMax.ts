/** Above this many reps the Epley estimate is unreliable (still returned, flag it in the UI). */
export const RELIABLE_1RM_MAX_REPS = 12;

/** Epley: w × (1 + reps/30); 1 rep → w; reps ≤ 0 or w ≤ 0 → null. */
export function estimate1RM(weightKg: number, reps: number): number | null {
  if (!(weightKg > 0) || !(reps > 0)) return null;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

export function isReliable1RM(reps: number): boolean {
  return reps > 0 && reps <= RELIABLE_1RM_MAX_REPS;
}
