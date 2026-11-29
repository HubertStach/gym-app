import type { ScheduledOccurrence } from '@/data/repositories/scheduleRepo';
import type { WorkoutSession } from '@/data/types';
import type { DateKey } from '@/domain/dates';

/** done = filled plan color, planned = outline, missed = filled red (danger). */
export type DayDot = { key: string; color: string; kind: 'done' | 'planned' | 'missed' };

/**
 * Dots per day: one per occurrence (by status) plus one per finished session that no
 * "done" occurrence accounts for (unscheduled or empty workouts).
 */
export function dayDots(
  occurrences: readonly ScheduledOccurrence[],
  sessionsByDate: ReadonlyMap<DateKey, readonly WorkoutSession[]>,
  planColors: ReadonlyMap<string, string>,
  fallbackColor: string,
): Map<DateKey, DayDot[]> {
  const out = new Map<DateKey, DayDot[]>();
  const push = (date: DateKey, dot: DayDot) => out.set(date, [...(out.get(date) ?? []), dot]);
  const doneByDate = new Map<DateKey, string[]>();
  occurrences.forEach((o, i) => {
    push(o.date, { key: `o${i}`, color: o.planColor, kind: o.status });
    if (o.status === 'done') doneByDate.set(o.date, [...(doneByDate.get(o.date) ?? []), o.planId]);
  });
  for (const [date, sessions] of sessionsByDate) {
    const covered = [...(doneByDate.get(date) ?? [])];
    for (const s of sessions) {
      if (!s.finishedAt) continue;
      const i = s.planId ? covered.indexOf(s.planId) : -1;
      if (i >= 0) {
        covered.splice(i, 1);
        continue;
      }
      push(date, {
        key: `s${s.id}`,
        color: (s.planId && planColors.get(s.planId)) || fallbackColor,
        kind: 'done',
      });
    }
  }
  return out;
}
