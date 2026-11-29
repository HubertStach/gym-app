import { addDaysKey, daysBetweenKeys, rangeKeys, toDateKey, type DateKey } from './dates';

export type WidgetStatus = 'planned' | 'done' | 'missed';
export type WidgetPlan = { id: string; name: string; colorKey: string; status: WidgetStatus };
export type WidgetDay = { date: DateKey; plans: WidgetPlan[] };

/** Everything the home-screen widgets show, as one JSON file (headless JS cannot open the DB). */
export type WidgetSnapshot = {
  v: 1;
  /** ms epoch */
  generatedAt: number;
  /** From the start of the current week to today + 6 (the week widget draws Mon–Sun). */
  days: WidgetDay[];
  activeSession: {
    planName: string | null;
    startedAt: number;
    doneSets: number;
    totalSets: number;
  } | null;
  week: { done: number; planned: number };
  lastWorkout: { date: DateKey; planName: string | null; volumeKg: number } | null;
};

export type SnapshotInput = {
  todayKey: DateKey;
  /** First day of the current week (respects the week-start setting). */
  weekStart: DateKey;
  /** Occurrences covering weekStart … today + 6. */
  occurrences: readonly {
    date: DateKey;
    planId: string;
    planName: string;
    planColor: string;
    status: WidgetStatus;
  }[];
  activeSession: WidgetSnapshot['activeSession'];
  lastWorkout: WidgetSnapshot['lastWorkout'];
};

/** Older than this the widget stops trusting the snapshot ("open the app"). */
export const SNAPSHOT_MAX_AGE_DAYS = 6;

export function buildWidgetSnapshot(input: SnapshotInput, now: number): WidgetSnapshot {
  const { todayKey, weekStart } = input;
  const weekEnd = addDaysKey(weekStart, 6);
  const first = weekStart < todayKey ? weekStart : todayKey;
  const lastDay = addDaysKey(todayKey, 6);
  const last = weekEnd > lastDay ? weekEnd : lastDay;

  const days = rangeKeys(first, last).map((date) => ({
    date,
    plans: input.occurrences
      .filter((o) => o.date === date)
      .map((o) => ({ id: o.planId, name: o.planName, colorKey: o.planColor, status: o.status })),
  }));
  const inWeek = input.occurrences.filter((o) => o.date >= weekStart && o.date <= weekEnd);
  return {
    v: 1,
    generatedAt: now,
    days,
    activeSession: input.activeSession,
    week: { done: inWeek.filter((o) => o.status === 'done').length, planned: inWeek.length },
    lastWorkout: input.lastWorkout,
  };
}

/**
 * The snapshot's entry for `todayKey` — so a widget refreshed after midnight shows the new day
 * without opening the app. null when the snapshot is too old or does not cover that day.
 */
export function pickWidgetDay(snapshot: WidgetSnapshot, todayKey: DateKey): WidgetDay | null {
  const age = daysBetweenKeys(toDateKey(new Date(snapshot.generatedAt)), todayKey);
  if (age > SNAPSHOT_MAX_AGE_DAYS || age < 0) return null;
  return snapshot.days.find((d) => d.date === todayKey) ?? null;
}
