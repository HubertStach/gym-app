import { addDaysKey, daysBetweenKeys, type DateKey } from '@/domain/dates';
import { pickWidgetDay, type WidgetPlan, type WidgetSnapshot } from '@/domain/widgetSnapshot';

/** What the Today widget (and the top of the Week widget) shows. */
export type TodayModel =
  | { kind: 'empty' } // no / stale snapshot → "Open GymApp"
  | { kind: 'active'; planName: string | null; doneSets: number; totalSets: number }
  | { kind: 'planned'; plan: WidgetPlan }
  | { kind: 'done'; planName: string; volumeKg: number | null }
  | { kind: 'rest'; next: { date: DateKey; planName: string } | null };

export function todayModel(snapshot: WidgetSnapshot | null, todayKey: DateKey): TodayModel {
  if (!snapshot) return { kind: 'empty' };
  const day = pickWidgetDay(snapshot, todayKey);
  if (!day) return { kind: 'empty' };

  const a = snapshot.activeSession;
  if (a) {
    return { kind: 'active', planName: a.planName, doneSets: a.doneSets, totalSets: a.totalSets };
  }
  const planned = day.plans.find((p) => p.status === 'planned');
  if (planned) return { kind: 'planned', plan: planned };
  const done = day.plans.find((p) => p.status === 'done');
  if (done) {
    const last = snapshot.lastWorkout;
    return {
      kind: 'done',
      planName: done.name,
      volumeKg: last && last.date === todayKey ? last.volumeKg : null,
    };
  }
  const next = snapshot.days.find((d) => d.date > todayKey && d.plans.length > 0);
  return {
    kind: 'rest',
    next: next ? { date: next.date, planName: next.plans.map((p) => p.name).join(' + ') } : null,
  };
}

export type WeekDot = {
  date: DateKey;
  /** done = filled plan color, missed = filled danger, planned = outline, none = rest day */
  kind: 'done' | 'missed' | 'planned' | 'none';
  colorKey: string | null;
  isToday: boolean;
};

/** Seven dots of the snapshot's week (Mon–Sun or Sun–Sat); from today if the week has passed. */
export function weekDots(snapshot: WidgetSnapshot, todayKey: DateKey): WeekDot[] {
  const first = snapshot.days[0]?.date;
  if (!first) return [];
  const start = daysBetweenKeys(first, todayKey) > 6 ? todayKey : first;
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDaysKey(start, i);
    const plans = snapshot.days.find((d) => d.date === date)?.plans ?? [];
    const pick =
      plans.find((p) => p.status === 'done') ??
      plans.find((p) => p.status === 'missed') ??
      plans.find((p) => p.status === 'planned');
    return {
      date,
      kind: pick ? pick.status : 'none',
      colorKey: pick?.colorKey ?? null,
      isToday: date === todayKey,
    };
  });
}
