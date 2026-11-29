import type { StrengthMetric } from '@/domain/analytics';
import { formatDecimal, formatSignedDecimal, formatWeight, type WeightUnit } from '@/domain/units';
import { pl } from '@/i18n/pl';

const t = pl.analytics;

/** Weight formatter in the display unit (values are kg). */
export const weightFormatter = (unit: WeightUnit) => (kg: number) => formatWeight(kg, unit, 1);
export const fmtCm = (v: number) => t.valueCm(formatDecimal(v, 1));
export const fmtPct = (v: number) => t.valuePct(formatDecimal(v, 1));
export const fmtCount = (v: number) => formatDecimal(v, 1);

export function formatMetric(
  metric: StrengthMetric,
  value: number,
  unit: WeightUnit = 'kg',
): string {
  if (metric === 'duration') return t.valueSec(formatDecimal(value, 0));
  if (metric === 'reps') return formatDecimal(value, 0);
  return formatWeight(value, unit, 1);
}

export const metricLabel: Record<StrengthMetric, string> = {
  e1rm: t.metricE1rm,
  reps: t.metricReps,
  duration: t.metricDuration,
};

/** "+5,2%" / "−3%" for a change in percent. */
export const formatChangePct = (pct: number) => t.change(formatSignedDecimal(pct, 1));
