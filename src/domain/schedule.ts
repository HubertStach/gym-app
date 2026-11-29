import { addDaysKey, daysBetweenKeys, isoWeekday, type DateKey } from './dates';

export type ScheduleRuleLike = {
  id: string;
  kind: 'weekly' | 'rotation';
  planIds: readonly string[];
  /** ISO weekdays 1 = Monday … 7 = Sunday. */
  weekdays: readonly number[];
  startDate: DateKey;
  endDate: DateKey | null;
  isActive: boolean;
};
export type ScheduleEntryLike = {
  id: string;
  date: DateKey;
  kind: 'add' | 'skip';
  planId: string | null;
  ruleId: string | null;
};
export type OccurrenceSource =
  { type: 'rule'; ruleId: string } | { type: 'entry'; entryId: string };
export type Occurrence = { date: DateKey; planId: string; source: OccurrenceSource };
export type OccurrenceStatus = 'planned' | 'done' | 'missed';

/** Training days of the rule in [startDate, date) — the rotation index. */
function trainingDaysBefore(rule: ScheduleRuleLike, date: DateKey): number {
  const days = daysBetweenKeys(rule.startDate, date);
  const weeks = Math.floor(days / 7);
  let n = weeks * new Set(rule.weekdays).size;
  for (let i = weeks * 7; i < days; i++) {
    if (rule.weekdays.includes(isoWeekday(addDaysKey(rule.startDate, i)))) n++;
  }
  return n;
}

/**
 * Occurrences in [fromKey, toKey], by date then plan order (PLAN §5):
 * 1. active rules on their weekdays within [startDate, endDate]; weekly → planIds[0],
 *    rotation → planIds[n % len], n = training days since startDate (never since `from`,
 *    so the rotation does not shift with the visible month; a skip does not shift it);
 * 2. minus `skip` entries (same rule and date); 3. plus `add` entries in range.
 */
export function expandSchedule(
  rules: readonly ScheduleRuleLike[],
  entries: readonly ScheduleEntryLike[],
  fromKey: DateKey,
  toKey: DateKey,
  planOrder: ReadonlyMap<string, number> = new Map(),
): Occurrence[] {
  const skips = new Set(
    entries.filter((e) => e.kind === 'skip' && e.ruleId).map((e) => `${e.ruleId}|${e.date}`),
  );
  const out: Occurrence[] = [];
  for (const rule of rules) {
    if (!rule.isActive || !rule.planIds.length || !rule.weekdays.length) continue;
    const start = rule.startDate > fromKey ? rule.startDate : fromKey;
    const end = rule.endDate && rule.endDate < toKey ? rule.endDate : toKey;
    if (start > end) continue;
    let n = rule.kind === 'rotation' ? trainingDaysBefore(rule, start) : 0;
    for (let d = start; d <= end; d = addDaysKey(d, 1)) {
      if (!rule.weekdays.includes(isoWeekday(d))) continue;
      const planId =
        rule.kind === 'weekly' ? rule.planIds[0]! : rule.planIds[n % rule.planIds.length]!;
      n++;
      if (skips.has(`${rule.id}|${d}`)) continue;
      out.push({ date: d, planId, source: { type: 'rule', ruleId: rule.id } });
    }
  }
  for (const e of entries) {
    if (e.kind === 'add' && e.planId && e.date >= fromKey && e.date <= toKey) {
      out.push({ date: e.date, planId: e.planId, source: { type: 'entry', entryId: e.id } });
    }
  }
  const order = (id: string) => planOrder.get(id) ?? Number.MAX_SAFE_INTEGER;
  // stable sort keeps rule/entry order for equal keys
  return out.sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : order(a.planId) - order(b.planId),
  );
}

/** done: a finished session of this plan that day; missed: past and not done; else planned. */
export function occurrenceStatus(
  occ: Pick<Occurrence, 'date' | 'planId'>,
  sessions: readonly { date: DateKey; planId: string | null; finishedAt: Date | null }[],
  todayKey: DateKey,
): OccurrenceStatus {
  if (sessions.some((s) => s.date === occ.date && s.planId === occ.planId && s.finishedAt)) {
    return 'done';
  }
  return occ.date < todayKey ? 'missed' : 'planned';
}
