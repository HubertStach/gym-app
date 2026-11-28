import { z } from 'zod';

import { parseDisplayDate, type DateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';

const e = pl.profile.errors;

/** Form value is number | null (empty NumberField); output is a number within [min, max]. */
function requiredNumber(min: number, max: number, requiredMsg: string, rangeMsg: string) {
  return z
    .number()
    .nullable()
    .superRefine((v, ctx) => {
      if (v === null) ctx.addIssue({ code: 'custom', message: requiredMsg });
      else if (v < min || v > max) ctx.addIssue({ code: 'custom', message: rangeMsg });
    })
    .transform((v) => v as number); // null was rejected above
}

/** Validation shared by onboarding (and later the profile editor). `todayKey` bounds birth date. */
export function makeOnboardingSchema(todayKey: DateKey) {
  return z.object({
    name: z.string().trim().min(1, { error: e.nameRequired }).max(40, { error: e.nameTooLong }),
    sex: z.enum(['male', 'female', 'other']).nullable(),
    // Display format DD.MM.RRRR; empty = not given.
    birthDate: z
      .string()
      .trim()
      .refine((s) => s === '' || parseDisplayDate(s) !== null, { error: e.birthDateInvalid })
      .refine((s) => s === '' || (parseDisplayDate(s) ?? '') <= todayKey, {
        error: e.birthDateFuture,
      }),
    heightCm: requiredNumber(100, 250, e.heightRequired, e.heightRange),
    weightKg: requiredNumber(30, 300, e.weightRequired, e.weightRange),
    goal: z.enum(['strength', 'hypertrophy', 'fat_loss', 'general']).nullable(),
    weightUnit: z.enum(['kg', 'lb']),
  });
}

/** Profile editor: onboarding rules without the first weight and unit (those live elsewhere). */
export function makeProfileSchema(todayKey: DateKey) {
  return makeOnboardingSchema(todayKey).omit({ weightKg: true, weightUnit: true });
}

export type OnboardingValues = z.input<ReturnType<typeof makeOnboardingSchema>>;
export type OnboardingOutput = z.output<ReturnType<typeof makeOnboardingSchema>>;
export type ProfileValues = z.input<ReturnType<typeof makeProfileSchema>>;
export type ProfileOutput = z.output<ReturnType<typeof makeProfileSchema>>;

/** Fields validated before leaving each step. */
export const ONBOARDING_STEPS: (keyof OnboardingValues)[][] = [
  ['name', 'sex', 'birthDate'],
  ['heightCm', 'weightKg'],
  ['goal', 'weightUnit'],
];
