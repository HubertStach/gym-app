import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { z } from 'zod';

import { fromDateKey, type DateKey } from '@/domain/dates';
import {
  expandSchedule,
  occurrenceStatus,
  type Occurrence,
  type OccurrenceStatus,
} from '@/domain/schedule';
import { pl } from '@/i18n/pl';

import { newId } from '../ids';
import { scheduleEntries, scheduleRules } from '../schema';
import type { AppDb, ScheduleEntry, ScheduleRule, WorkoutPlan, WorkoutSession } from '../types';

const e = pl.schedule.errors;

const dateKey = z.string().refine(
  (k) => {
    try {
      fromDateKey(k);
      return true;
    } catch {
      return false;
    }
  },
  { error: e.dateInvalid },
);

export const ruleInputSchema = z
  .object({
    kind: z.enum(['weekly', 'rotation']),
    planIds: z.array(z.string()).min(1, { error: e.planRequired }),
    weekdays: z
      .array(z.int().min(1).max(7))
      .min(1, { error: e.weekdaysRequired })
      .transform((d) => [...new Set(d)].sort((a, b) => a - b)),
    startDate: dateKey,
    endDate: dateKey.nullable(),
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'rotation' && v.planIds.length < 2) {
      ctx.addIssue({ code: 'custom', message: e.rotationPlans, path: ['planIds'] });
    }
    if (v.endDate && v.endDate < v.startDate) {
      ctx.addIssue({ code: 'custom', message: e.endBeforeStart, path: ['endDate'] });
    }
  })
  // weekly uses one plan
  .transform((v) => (v.kind === 'weekly' ? { ...v, planIds: v.planIds.slice(0, 1) } : v));
export type RuleInput = z.input<typeof ruleInputSchema>;

const rulesQuery = (db: AppDb) =>
  db.select().from(scheduleRules).orderBy(asc(scheduleRules.createdAt));

const ruleQuery = (db: AppDb, id: string) =>
  db.select().from(scheduleRules).where(eq(scheduleRules.id, id)).limit(1);

/** Entries (add + skip) in [from, to]. */
const entriesQuery = (db: AppDb, from: DateKey, to: DateKey) =>
  db
    .select()
    .from(scheduleEntries)
    .where(and(gte(scheduleEntries.date, from), lte(scheduleEntries.date, to)))
    .orderBy(asc(scheduleEntries.date));

/** Throws ZodError on invalid input. Returns the new id. */
function createRule(db: AppDb, input: RuleInput, now: Date = new Date()): string {
  const v = ruleInputSchema.parse(input);
  const id = newId();
  db.insert(scheduleRules)
    .values({ id, ...v, createdAt: now })
    .run();
  return id;
}

function updateRule(db: AppDb, id: string, patch: Partial<RuleInput>): void {
  db.transaction((tx) => {
    const current = ruleQuery(tx, id).get();
    if (!current) throw new Error(`Rule not found: ${id}`);
    const v = ruleInputSchema.parse({ ...current, ...patch });
    tx.update(scheduleRules).set(v).where(eq(scheduleRules.id, id)).run();
  });
}

function deleteRule(db: AppDb, id: string): void {
  db.delete(scheduleRules).where(eq(scheduleRules.id, id)).run(); // its skip entries cascade
}

/** One-off workout on a date. Returns the entry id. */
function addEntry(db: AppDb, { date, planId }: { date: DateKey; planId: string }): string {
  dateKey.parse(date);
  const id = newId();
  db.insert(scheduleEntries).values({ id, date, kind: 'add', planId }).run();
  return id;
}

/** Cancels one occurrence of a rule (idempotent). */
function skipOccurrence(db: AppDb, { date, ruleId }: { date: DateKey; ruleId: string }): void {
  const exists = db
    .select({ id: scheduleEntries.id })
    .from(scheduleEntries)
    .where(
      and(
        eq(scheduleEntries.date, date),
        eq(scheduleEntries.ruleId, ruleId),
        eq(scheduleEntries.kind, 'skip'),
      ),
    )
    .get();
  if (!exists) {
    db.insert(scheduleEntries).values({ id: newId(), date, kind: 'skip', ruleId }).run();
  }
}

function removeEntry(db: AppDb, id: string): void {
  db.delete(scheduleEntries).where(eq(scheduleEntries.id, id)).run();
}

/** Removes an occurrence from the calendar: rule → skip entry, one-off → delete it. */
function skip(db: AppDb, occ: Occurrence): void {
  if (occ.source.type === 'rule') skipOccurrence(db, { date: occ.date, ruleId: occ.source.ruleId });
  else removeEntry(db, occ.source.entryId);
}

/** Moves an occurrence to another date (= skip + add). Returns the new entry id. */
function moveOccurrence(db: AppDb, occ: Occurrence, toDate: DateKey): string {
  return db.transaction((tx) => {
    skip(tx, occ);
    return addEntry(tx, { date: toDate, planId: occ.planId });
  });
}

export type ScheduledOccurrence = Occurrence & {
  status: OccurrenceStatus;
  planName: string;
  planColor: string;
};
export type ScheduleData = {
  occurrences: ScheduledOccurrence[];
  sessionsByDate: Map<DateKey, WorkoutSession[]>;
};

/**
 * Pure: expands rules/entries in [from, to] with status, plan name and color.
 * Occurrences of archived or missing plans are left out.
 */
function buildSchedule(
  rules: readonly ScheduleRule[],
  entries: readonly ScheduleEntry[],
  sessions: readonly WorkoutSession[],
  plans: readonly WorkoutPlan[],
  fromKey: DateKey,
  toKey: DateKey,
  todayKey: DateKey,
): ScheduleData {
  const byId = new Map(plans.map((p) => [p.id, p]));
  const order = new Map(plans.map((p) => [p.id, p.sortOrder]));
  const occurrences = expandSchedule(rules, entries, fromKey, toKey, order).flatMap((o) => {
    const plan = byId.get(o.planId);
    if (!plan || plan.isArchived) return [];
    return [
      {
        ...o,
        status: occurrenceStatus(o, sessions, todayKey),
        planName: plan.name,
        planColor: plan.color,
      },
    ];
  });
  const sessionsByDate = new Map<DateKey, WorkoutSession[]>();
  for (const s of sessions) sessionsByDate.set(s.date, [...(sessionsByDate.get(s.date) ?? []), s]);
  return { occurrences, sessionsByDate };
}

export const scheduleRepo = {
  buildSchedule,
  rulesQuery,
  ruleQuery,
  entriesQuery,
  listRules: (db: AppDb): ScheduleRule[] => rulesQuery(db).all(),
  getRule: (db: AppDb, id: string): ScheduleRule | null => ruleQuery(db, id).get() ?? null,
  listEntries: (db: AppDb, from: DateKey, to: DateKey): ScheduleEntry[] =>
    entriesQuery(db, from, to).all(),
  createRule,
  updateRule,
  deleteRule,
  addEntry,
  skipOccurrence,
  removeEntry,
  skip,
  moveOccurrence,
};
