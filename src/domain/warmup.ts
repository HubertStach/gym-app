export type WarmupSet = { weightKg: number; reps: number };

type Equipment =
  'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'band' | 'other';

/** Smallest jump of a barbell: a pair of the smallest plates (2 × 1,25 kg). */
const BARBELL_STEP_KG = 2.5;
const round4 = (v: number) => Math.round(v * 1e4) / 1e4;
/** Rounds down to a multiple of `step` (epsilon: 0.6 × 100 must not become 59,99…). */
const floorTo = (v: number, step: number) => round4(Math.floor(v / step + 1e-9) * step);

/**
 * Warm-up ramp before the first working set.
 * - barbell: the empty bar × 10 (only when the working weight is ≥ 1,5 × bar), then 40 / 60 / 80 %
 *   of the working weight × 5 / 3 / 2, rounded down to 2,5 kg; values below the bar, at or above
 *   the working weight, and duplicates are dropped;
 * - dumbbell / machine / cable / kettlebell: 50 % × 8 and 75 % × 4, rounded down to the exercise's
 *   increment (zeros and duplicates dropped);
 * - everything else: no warm-up.
 */
export function warmupSets(
  workingKg: number,
  opts: { equipment: Equipment; barKg: number; incrementKg: number },
): WarmupSet[] {
  if (!(workingKg > 0)) return [];
  const { equipment, barKg, incrementKg } = opts;
  const raw: WarmupSet[] = [];

  if (equipment === 'barbell') {
    if (workingKg >= barKg * 1.5) raw.push({ weightKg: barKg, reps: 10 });
    for (const [pct, reps] of [
      [0.4, 5],
      [0.6, 3],
      [0.8, 2],
    ] as const) {
      raw.push({ weightKg: floorTo(workingKg * pct, BARBELL_STEP_KG), reps });
    }
    return dedupe(raw.filter((s) => s.weightKg >= barKg && s.weightKg < workingKg));
  }

  if (['dumbbell', 'machine', 'cable', 'kettlebell'].includes(equipment) && incrementKg > 0) {
    for (const [pct, reps] of [
      [0.5, 8],
      [0.75, 4],
    ] as const) {
      raw.push({ weightKg: floorTo(workingKg * pct, incrementKg), reps });
    }
    return dedupe(raw.filter((s) => s.weightKg > 0 && s.weightKg < workingKg));
  }
  return [];
}

/** Keeps the first set of every weight. */
function dedupe(sets: WarmupSet[]): WarmupSet[] {
  const seen = new Set<number>();
  return sets.filter((s) => !seen.has(s.weightKg) && !!seen.add(s.weightKg));
}
