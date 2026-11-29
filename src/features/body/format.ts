import { MEASUREMENT_FIELDS } from '@/data/repositories/bodyRepo';
import type { BodyMeasurement } from '@/data/types';
import { formatDecimal, formatSignedWeight, formatWeight, type WeightUnit } from '@/domain/units';
import { pl } from '@/i18n/pl';

const UNIT: Record<(typeof MEASUREMENT_FIELDS)[number], string> = {
  weightKg: ' kg',
  bodyFatPct: '%',
  waistCm: ' cm',
  chestCm: ' cm',
  hipsCm: ' cm',
  armCm: ' cm',
  thighCm: ' cm',
};

/** "82,5 kg" or "bez wagi" — primary line for a measurement. */
export function formatMeasurementWeight(m: BodyMeasurement, unit: WeightUnit = 'kg'): string {
  return m.weightKg == null ? pl.body.noWeight : formatWeight(m.weightKg, unit);
}

/** "−0,5 kg" vs previous weighed entry; empty when there is no previous. */
export function formatWeightDelta(
  delta: number | null | undefined,
  unit: WeightUnit = 'kg',
): string {
  return delta == null ? '' : formatSignedWeight(delta, unit);
}

/** Non-weight values: "talia 84 cm · udo 60 cm". */
export function formatMeasurementDetails(m: BodyMeasurement): string {
  return MEASUREMENT_FIELDS.filter((f) => f !== 'weightKg' && m[f] != null)
    .map((f) => `${pl.body.short[f]} ${formatDecimal(m[f]!)}${UNIT[f]}`)
    .join(' · ');
}
