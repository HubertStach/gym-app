import { z } from 'zod';

import { PLAN_COLOR_KEYS } from '@/domain/planColors';
import { pl } from '@/i18n/pl';

const e = pl.plans.errors;

const trimmedOrNull = z
  .string()
  .nullish()
  .transform((s) => s?.trim() || null);

export const planInputSchema = z.object({
  name: z.string().trim().min(1, { error: e.nameLength }).max(60, { error: e.nameLength }),
  color: z.enum(PLAN_COLOR_KEYS, { error: e.colorInvalid }),
  description: trimmedOrNull,
});
export type PlanInput = z.input<typeof planInputSchema>;

const reps = z
  .int({ error: e.repsRange })
  .min(1, { error: e.repsRange })
  .max(100, { error: e.repsRange });

/** Full plan exercise targets (repo validates current row merged with the patch). */
export const planExerciseTargetsSchema = z
  .object({
    targetSets: z
      .int({ error: e.setsRange })
      .min(1, { error: e.setsRange })
      .max(20, { error: e.setsRange }),
    repsMin: reps.nullable(),
    repsMax: reps.nullable(),
    // bodyweight: extra load, negative = assistance
    targetWeightKg: z.number({ error: e.weightInvalid }).min(-500).max(1000).nullable(),
    targetDurationSec: z
      .int({ error: e.durationRange })
      .min(1, { error: e.durationRange })
      .max(3600, { error: e.durationRange })
      .nullable(),
    restSec: z
      .int({ error: e.restRange })
      .min(0, { error: e.restRange })
      .max(900, { error: e.restRange }),
    notes: trimmedOrNull,
  })
  .refine((v) => v.repsMin == null || v.repsMax == null || v.repsMin <= v.repsMax, {
    error: e.repsOrder,
    path: ['repsMax'],
  });
export type PlanExerciseTargets = z.input<typeof planExerciseTargetsSchema>;
