import type { StrengthMetric } from '@/domain/analytics';
import { formatDecimal, formatSignedDecimal } from '@/domain/units';
import { pl } from '@/i18n/pl';

const t = pl.analytics;

// shortcut: kg only; lb display arrives with the unit setting in T8.2.
export const fmtKg = (v: number) => t.valueKg(formatDecimal(v, 1));
export const fmtCm = (v: number) => t.valueCm(formatDecimal(v, 1));
export const fmtPct = (v: number) => t.valuePct(formatDecimal(v, 1));
export const fmtCount = (v: number) => formatDecimal(v, 1);

export function formatMetric(metric: StrengthMetric, value: number): string {
  if (metric === 'duration') return t.valueSec(formatDecimal(value, 0));
  if (metric === 'reps') return formatDecimal(value, 0);
  return fmtKg(value);
}

export const metricLabel: Record<StrengthMetric, string> = {
  e1rm: t.metricE1rm,
  reps: t.metricReps,
  duration: t.metricDuration,
};

/** "+5,2%" / "−3%" for a change in percent. */
export const formatChangePct = (pct: number) => t.change(formatSignedDecimal(pct, 1));
