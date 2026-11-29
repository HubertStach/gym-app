import { addDaysKey, fromDateKey, type DateKey } from './dates';

const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** "7:05" / "07:05" → { hour: 7, minute: 5 }; invalid → null. */
export function parseTime(text: string): { hour: number; minute: number } | null {
  const m = TIME_RE.exec(text.trim());
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

export type Reminder = { id: string; date: DateKey; at: Date; planNames: string[] };

/**
 * One reminder per training day in [today, today + days − 1] at `time` (local), listing
 * that day's plans; times already past are skipped. Ids are stable per date, so
 * re-syncing replaces instead of duplicating.
 */
export function reminderSchedule(
  occurrences: readonly { date: DateKey; planName: string }[],
  todayKey: DateKey,
  now: Date,
  time: string,
  days = 14,
): Reminder[] {
  const t = parseTime(time);
  if (!t) return [];
  const last = addDaysKey(todayKey, days - 1);
  const byDate = new Map<DateKey, string[]>();
  for (const o of occurrences) {
    if (o.date < todayKey || o.date > last) continue;
    const names = byDate.get(o.date) ?? [];
    if (!names.includes(o.planName)) names.push(o.planName);
    byDate.set(o.date, names);
  }
  return [...byDate]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, planNames]) => {
      const at = fromDateKey(date);
      at.setHours(t.hour, t.minute, 0, 0);
      return { id: `reminder-${date}`, date, at, planNames };
    })
    .filter((r) => r.at.getTime() > now.getTime());
}
