import { z } from 'zod';

import { MEASUREMENT_FIELDS } from '@/data/repositories/bodyRepo';
import { parseDisplayDate, type DateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';

const e = pl.body.errors;

const optionalRange = (min: number, max: number, message: string) =>
  z
    .number()
    .nullable()
    .refine((v) => v === null || (v >= min && v <= max), { error: message });

/** All values optional, but at least one required (error shown under the weight field). */
export function makeMeasurementSchema(todayKey: DateKey) {
  return z
    .object({
      date: z
        .string()
        .trim()
        .refine((s) => parseDisplayDate(s) !== null, { error: e.dateInvalid })
        .refine((s) => (parseDisplayDate(s) ?? '') <= todayKey, { error: e.dateFuture }),
      weightKg: optionalRange(30, 300, e.weightRange),
      bodyFatPct: optionalRange(2, 70, e.bodyFatRange),
      waistCm: optionalRange(10, 250, e.circumferenceRange),
      chestCm: optionalRange(10, 250, e.circumferenceRange),
      hipsCm: optionalRange(10, 250, e.circumferenceRange),
      armCm: optionalRange(10, 250, e.circumferenceRange),
      thighCm: optionalRange(10, 250, e.circumferenceRange),
      note: z.string(),
    })
    .superRefine((v, ctx) => {
      if (MEASUREMENT_FIELDS.every((f) => v[f] === null)) {
        ctx.addIssue({ code: 'custom', message: e.atLeastOne, path: ['weightKg'] });
      }
    });
}

export type MeasurementFormValues = z.input<ReturnType<typeof makeMeasurementSchema>>;
