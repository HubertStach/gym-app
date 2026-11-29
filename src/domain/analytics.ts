import { addDaysKey, daysBetweenKeys, startOfWeekKey, type DateKey } from './dates';
import { effectiveLoadKg, type TrackingType } from './load';
import { estimate1RM } from './oneRepMax';
import type { ExerciseSetHistory } from './records';
import { setVolumeKg } from './stats';

export type SetValues = {
  weightKg: number | null;
  reps: number | null;
  durationSec: number | null;
  distanceM: number | null;
};
/** One session of one exercise: its completed working sets. */
export type ExerciseSession = {
  sessionId: string;
  date: DateKey;
  bodyweightKg: number | null;
  trackingType: TrackingType;
  sets: readonly SetValues[];
};
export type SeriesPoint = { date: DateKey; value: number; sessionId: string };

/** Best value per session; sessions where `pick` gives nothing are left out. */
function perSession(
  history: readonly ExerciseSession[],
  pick: (s: SetValues, h: ExerciseSession) => number | null,
  combine: (values: number[]) => number = (v) => Math.max(...v),
): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  for (const h of history) {
    const values = h.sets.map((s) => pick(s, h)).filter((v): v is number => v != null && v > 0);
    if (values.length) out.push({ date: h.date, value: combine(values), sessionId: h.sessionId });
  }
  return out;
}

/** Best estimated 1RM per session (bodyweight: bodyweight + extra; needs the bodyweight). */
export const e1rmSeries = (history: readonly ExerciseSession[]) =>
  perSession(history, (s, h) => {
    const load = effectiveLoadKg(h.trackingType, s, h.bodyweightKg);
    return load == null || s.reps == null ? null : estimate1RM(load, s.reps);
  });

/** Heaviest weight entered per session (bodyweight: extra load). */
export const topSetSeries = (history: readonly ExerciseSession[]) =>
  perSession(history, (s) => (s.reps ? s.weightKg : null));

/** Total volume (load × reps) per session. */
export const volumeSeries = (history: readonly ExerciseSession[]) =>
  perSession(
    history,
    (s, h) => setVolumeKg(s, h.trackingType, h.bodyweightKg),
    (v) => v.reduce((a, b) => a + b, 0),
  );

export const maxRepsSeries = (history: readonly ExerciseSession[]) =>
  perSession(history, (s) => s.reps);

export const maxDurationSeries = (history: readonly ExerciseSession[]) =>
  perSession(history, (s) => s.durationSec);

/** Flattens per-session history for computeRecords / detectNewRecords. */
export function toSetHistory(history: readonly ExerciseSession[]): ExerciseSetHistory[] {
  return history.flatMap((h) =>
    h.sets.map((s) => ({
      sessionId: h.sessionId,
      date: h.date,
      trackingType: h.trackingType,
      bodyweightKg: h.bodyweightKg,
      weightKg: s.weightKg,
      reps: s.reps,
      durationSec: s.durationSec,
    })),
  );
}

/** % change from the first to the last point; null with < 2 points or a zero start. */
export function seriesChangePct(series: readonly SeriesPoint[]): number | null {
  if (series.length < 2) return null;
  const first = series[0]!.value;
  const last = series[series.length - 1]!.value;
  return first > 0 ? ((last - first) / first) * 100 : null;
}

export type VolumeSet = SetValues & {
  date: DateKey;
  trackingType: TrackingType;
  bodyweightKg: number | null;
};

/** Volume per week (weeks with sets only), oldest first. */
export function weeklyVolume(
  sets: readonly VolumeSet[],
  weekStartsOn: 1 | 7,
): { weekStart: DateKey; volumeKg: number }[] {
  const byWeek = new Map<DateKey, number>();
  for (const s of sets) {
    const w = startOfWeekKey(s.date, weekStartsOn);
    byWeek.set(w, (byWeek.get(w) ?? 0) + setVolumeKg(s, s.trackingType, s.bodyweightKg));
  }
  return [...byWeek]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([weekStart, volumeKg]) => ({ weekStart, volumeKg }));
}

/**
 * Done vs planned among occurrences that are due (done or missed; future ones are not
 * counted yet). pct = null when nothing was due.
 */
export function adherence(occurrences: readonly { status: 'planned' | 'done' | 'missed' }[]): {
  done: number;
  due: number;
  pct: number | null;
} {
  const done = occurrences.filter((o) => o.status === 'done').length;
  const due = done + occurrences.filter((o) => o.status === 'missed').length;
  return { done, due, pct: due ? (done / due) * 100 : null };
}

/**
 * Consecutive weeks with ≥ 1 workout, counted back from this week. A current week
 * without a workout yet does not break the streak (it is still in progress).
 */
export function weekStreak(
  sessionDates: readonly DateKey[],
  todayKey: DateKey,
  weekStartsOn: 1 | 7,
): number {
  const weeks = new Set(sessionDates.map((d) => startOfWeekKey(d, weekStartsOn)));
  let week = startOfWeekKey(todayKey, weekStartsOn);
  if (!weeks.has(week)) week = addDaysKey(week, -7);
  let n = 0;
  while (weeks.has(week)) {
    n++;
    week = addDaysKey(week, -7);
  }
  return n;
}

/** Average workouts per week over [from, to] (partial weeks count as fractions). */
export function sessionsPerWeek(
  sessionDates: readonly DateKey[],
  fromKey: DateKey,
  toKey: DateKey,
): number {
  const days = daysBetweenKeys(fromKey, toKey) + 1;
  if (days <= 0) return 0;
  const n = sessionDates.filter((d) => d >= fromKey && d <= toKey).length;
  return (n / days) * 7;
}

export type StrengthMetric = 'e1rm' | 'reps' | 'duration';

/**
 * Main progress metric for an exercise: time-based → longest set; bodyweight without a
 * known bodyweight in every session → most reps (e1RM would be missing); else e1RM.
 */
export function strengthMetric(history: readonly ExerciseSession[]): StrengthMetric {
  const type = history[0]?.trackingType;
  if (type === 'duration' || type === 'distance_duration') return 'duration';
  if (type === 'bodyweight_reps' && history.some((h) => h.bodyweightKg == null)) return 'reps';
  return 'e1rm';
}

export function metricSeries(history: readonly ExerciseSession[], metric: StrengthMetric) {
  if (metric === 'duration') return maxDurationSeries(history);
  if (metric === 'reps') return maxRepsSeries(history);
  return e1rmSeries(history);
}

export type ProgressMetric = 'e1rm' | 'top' | 'volume' | 'reps' | 'duration';

/**
 * Metrics offered on the exercise progress screen, the first is the default. Time-based
 * → duration only; bodyweight without a known bodyweight → reps/top (no e1RM, no volume).
 */
export function progressMetrics(history: readonly ExerciseSession[]): ProgressMetric[] {
  const main = strengthMetric(history);
  if (main === 'duration') return ['duration'];
  if (main === 'reps') return ['reps', 'top'];
  return ['e1rm', 'top', 'volume', 'reps'];
}

export function progressSeries(
  history: readonly ExerciseSession[],
  metric: ProgressMetric,
): SeriesPoint[] {
  switch (metric) {
    case 'e1rm':
      return e1rmSeries(history);
    case 'top':
      return topSetSeries(history);
    case 'volume':
      return volumeSeries(history);
    case 'reps':
      return maxRepsSeries(history);
    case 'duration':
      return maxDurationSeries(history);
  }
}
