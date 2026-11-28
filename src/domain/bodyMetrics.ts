import { addDaysKey, type DateKey } from './dates';

export type DatePoint = { date: DateKey; value: number };

/** kg / m²; null when inputs are missing or non-positive. */
export function bmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

const byDate = (a: DatePoint, b: DatePoint) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

/** For each point: mean of all points in the calendar window (date − windowDays, date]. */
export function movingAverage(points: DatePoint[], windowDays = 7): DatePoint[] {
  const sorted = [...points].sort(byDate);
  return sorted.map((p) => {
    const from = addDaysKey(p.date, -(windowDays - 1));
    const inWindow = sorted.filter((q) => q.date >= from && q.date <= p.date);
    return { date: p.date, value: inWindow.reduce((s, q) => s + q.value, 0) / inWindow.length };
  });
}

/** Last point on or before `dateKey`. */
function lastOnOrBefore(sorted: DatePoint[], dateKey: DateKey): DatePoint | undefined {
  let found: DatePoint | undefined;
  for (const p of sorted) {
    if (p.date > dateKey) break;
    found = p;
  }
  return found;
}

/**
 * Change between the latest point ≤ today and the latest point ≤ today − days.
 * null when either is missing (history shorter than `days`) or the baseline is 0.
 */
export function weightChange(
  points: DatePoint[],
  days: number,
  todayKey: DateKey,
): { absKg: number; pct: number } | null {
  const sorted = [...points].sort(byDate);
  const current = lastOnOrBefore(sorted, todayKey);
  const baseline = lastOnOrBefore(sorted, addDaysKey(todayKey, -days));
  if (!current || !baseline || baseline.value === 0) return null;
  const absKg = current.value - baseline.value;
  return { absKg, pct: (absKg / baseline.value) * 100 };
}

/**
 * For each measurement with a weight: change vs the previous (older) measurement with a weight.
 * Keyed by date; null for the first weighed entry. Entries without weight are omitted.
 */
export function weightDeltas(
  measurements: { date: DateKey; weightKg: number | null }[],
): Map<DateKey, number | null> {
  const weighed = measurements
    .filter((m): m is { date: DateKey; weightKg: number } => m.weightKg != null)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const out = new Map<DateKey, number | null>();
  weighed.forEach((m, i) => {
    const prev = weighed[i - 1];
    out.set(m.date, prev ? m.weightKg - prev.weightKg : null);
  });
  return out;
}

/** Weight from the last measurement with a weight on or before `dateKey`. */
export function bodyweightOn(
  dateKey: DateKey,
  measurements: { date: DateKey; weightKg: number | null }[],
): number | null {
  let best: { date: DateKey; weightKg: number } | null = null;
  for (const m of measurements) {
    if (m.weightKg == null || m.date > dateKey) continue;
    if (!best || m.date > best.date) best = { date: m.date, weightKg: m.weightKg };
  }
  return best?.weightKg ?? null;
}
