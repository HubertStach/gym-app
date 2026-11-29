import type { ScheduleRule } from '@/data/types';
import { formatDisplayDate } from '@/domain/dates';
import { pl } from '@/i18n/pl';

const t = pl.schedule;

/** "pn, czw" from ISO weekdays. */
export function formatWeekdays(days: readonly number[]): string {
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => t.weekdayShort[d - 1])
    .join(', ');
}

/** "Push · pn, czw · od 01.12.2026" / "Rotacja A → B → C · pn, śr, pt · od … · do …". */
export function describeRule(
  rule: Pick<ScheduleRule, 'kind' | 'planIds' | 'weekdays' | 'startDate' | 'endDate'>,
  planNames: ReadonlyMap<string, string>,
): string {
  const name = (id: string) => planNames.get(id) ?? t.missingPlan;
  const plans =
    rule.kind === 'weekly'
      ? name(rule.planIds[0] ?? '')
      : t.rotationName(rule.planIds.map(name).join(' → '));
  return [
    plans,
    formatWeekdays(rule.weekdays),
    t.from(formatDisplayDate(rule.startDate)),
    rule.endDate ? t.to(formatDisplayDate(rule.endDate)) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
