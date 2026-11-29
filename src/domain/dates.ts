import { addDays, differenceInCalendarDays, format, getISODay, startOfWeek } from 'date-fns';
import { pl } from 'date-fns/locale';

/** Local calendar date "YYYY-MM-DD". Never derive it from toISOString() (UTC shift). */
export type DateKey = string;
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function toDateKey(d: Date): DateKey {
  return format(d, 'yyyy-MM-dd');
}

/** Local midnight of the given date key. Throws on malformed keys. */
export function fromDateKey(key: DateKey): Date {
  const m = KEY_RE.exec(key);
  if (!m) throw new Error(`Invalid date key: ${key}`);
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (toDateKey(d) !== key) throw new Error(`Invalid date key: ${key}`);
  return d;
}

export function addDaysKey(key: DateKey, n: number): DateKey {
  return toDateKey(addDays(fromDateKey(key), n));
}

export function isoWeekday(key: DateKey): IsoWeekday {
  return getISODay(fromDateKey(key)) as IsoWeekday;
}

/** Calendar days from `from` to `to` (negative if `to` is earlier); DST-safe. */
export function daysBetweenKeys(from: DateKey, to: DateKey): number {
  return differenceInCalendarDays(fromDateKey(to), fromDateKey(from));
}

/** All keys from `from` to `to` inclusive; empty if from > to. */
export function rangeKeys(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let k = from; k <= to; k = addDaysKey(k, 1)) out.push(k);
  return out;
}

/** weekStartsOn: 1 = Monday, 7 = Sunday. */
export function startOfWeekKey(key: DateKey, weekStartsOn: 1 | 7): DateKey {
  return toDateKey(startOfWeek(fromDateKey(key), { weekStartsOn: weekStartsOn === 7 ? 0 : 1 }));
}

/** "2026-12-01" → "wtorek, 1 grudnia" */
export function formatDayLong(key: DateKey): string {
  return format(fromDateKey(key), 'EEEE, d MMMM', { locale: pl });
}

/** Full years between birth date and today (birthday not reached yet → one less). */
export function ageOn(birthKey: DateKey, todayKey: DateKey): number {
  const years = Number(todayKey.slice(0, 4)) - Number(birthKey.slice(0, 4));
  return todayKey.slice(5) < birthKey.slice(5) ? years - 1 : years;
}

/** "2026-12-01" → "01.12.2026" (form inputs). */
export function formatDisplayDate(key: DateKey): string {
  return format(fromDateKey(key), 'dd.MM.yyyy');
}

/** User input "1.12.2026" / "01.12.2026" → "2026-12-01"; invalid or impossible dates → null. */
export function parseDisplayDate(input: string): DateKey | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(input.trim());
  if (!m) return null;
  const key = `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  try {
    fromDateKey(key);
    return key;
  } catch {
    return null;
  }
}

/** "2026-12-01" → "01.12" */
export function formatShort(key: DateKey): string {
  return format(fromDateKey(key), 'dd.MM');
}

/** "2026-11-29" → "listopad 2026" (month section headers). */
export function formatMonthYear(key: DateKey): string {
  return format(fromDateKey(key), 'LLLL yyyy', { locale: pl });
}
