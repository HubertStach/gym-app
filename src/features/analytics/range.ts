import { addDaysKey, type DateKey } from '@/domain/dates';

export type RangeId = '4w' | '3m' | '6m' | '1y' | 'all';
export const RANGES: readonly RangeId[] = ['4w', '3m', '6m', '1y', 'all'];

const DAYS: Record<Exclude<RangeId, 'all'>, number> = { '4w': 28, '3m': 91, '6m': 182, '1y': 365 };

/** Start of the range ending today (inclusive). "all" → `earliest` (first data) or a year back. */
export function rangeStart(range: RangeId, todayKey: DateKey, earliest?: DateKey | null): DateKey {
  if (range === 'all')
    return earliest && earliest < todayKey ? earliest : addDaysKey(todayKey, -364);
  return addDaysKey(todayKey, -(DAYS[range] - 1));
}
