import { MEASUREMENT_FIELDS } from '@/data/repositories/bodyRepo';
import type { BodyMeasurement } from '@/data/types';
import { formatDecimal, formatSignedDecimal } from '@/domain/units';
import { pl } from '@/i18n/pl';

// shortcut: kg/cm only; lb display arrives with the unit setting in T8.2.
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
export function formatMeasurementWeight(m: BodyMeasurement): string {
  return m.weightKg == null ? pl.body.noWeight : `${formatDecimal(m.weightKg)}${UNIT.weightKg}`;
}

/** "−0,5 kg" vs previous weighed entry; empty when there is no previous. */
export function formatWeightDelta(delta: number | null | undefined): string {
  return delta == null ? '' : `${formatSignedDecimal(delta)} kg`;
}

/** Non-weight values: "talia 84 cm · udo 60 cm". */
export function formatMeasurementDetails(m: BodyMeasurement): string {
  return MEASUREMENT_FIELDS.filter((f) => f !== 'weightKg' && m[f] != null)
    .map((f) => `${pl.body.short[f]} ${formatDecimal(m[f]!)}${UNIT[f]}`)
    .join(' · ');
}
