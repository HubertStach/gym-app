import { z } from 'zod';

import { pl } from '@/i18n/pl';

const e = pl.exercises.errors;

export const TRACKING_TYPES = [
  'weight_reps',
  'bodyweight_reps',
  'duration',
  'distance_duration',
] as const;
export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'kettlebell',
  'band',
  'other',
] as const;

const nameKey = (name: string) => name.trim().toLocaleLowerCase('pl');

/**
 * Custom exercise input. `takenNames` = names of other non-archived exercises
 * (uniqueness is case-insensitive).
 */
export function makeExerciseInputSchema(takenNames: readonly string[]) {
  const taken = new Set(takenNames.map(nameKey));
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(2, { error: e.nameLength })
        .max(60, { error: e.nameLength })
        .refine((n) => !taken.has(nameKey(n)), { error: e.nameTaken }),
      trackingType: z.enum(TRACKING_TYPES),
      equipment: z.enum(EQUIPMENT),
      primary: z.array(z.string()).min(1, { error: e.primaryRequired }),
      secondary: z.array(z.string()),
      /** Progression step in kg; null = default for the equipment. */
      weightIncrementKg: z
        .number()
        .positive({ error: e.incrementRange })
        .max(100, { error: e.incrementRange })
        .nullish()
        .transform((v) => v ?? null),
      notes: z
        .string()
        .nullish()
        .transform((s) => s?.trim() || null),
    })
    .superRefine((v, ctx) => {
      if (v.secondary.some((m) => v.primary.includes(m))) {
        ctx.addIssue({ code: 'custom', message: e.muscleOverlap, path: ['secondary'] });
      }
    });
}

export type ExerciseInput = z.input<ReturnType<typeof makeExerciseInputSchema>>;
export type ExerciseOutput = z.output<ReturnType<typeof makeExerciseInputSchema>>;
