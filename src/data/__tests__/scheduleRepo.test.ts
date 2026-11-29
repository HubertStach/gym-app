import { eq } from 'drizzle-orm';
import { ZodError } from 'zod';

import { planRepo } from '@/data/repositories/planRepo';
import { scheduleRepo, type RuleInput } from '@/data/repositories/scheduleRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, scheduleEntries } from '@/data/schema';
import type { AppDb } from '@/data/types';
import { pl } from '@/i18n/pl';
import { createTestDb } from '@/test/createTestDb';

const e = pl.schedule.errors;
const FROM = '2026-11-30';
const TO = '2026-12-06';

function setup() {
  const db = createTestDb();
  const a = planRepo.create(db, { name: 'A', color: '#EF4444' });
  const b = planRepo.create(db, { name: 'B', color: '#3B82F6' });
  return { db, a, b };
}
const input = (p: Partial<RuleInput> = {}): RuleInput => ({
  kind: 'weekly',
  planIds: ['x'],
  weekdays: [1, 3, 5],
  startDate: FROM,
  endDate: null,
  isActive: true,
  ...p,
});
const zodMessage = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    if (err instanceof ZodError) return err.issues[0]?.message;
    throw err;
  }
  return undefined;
};
const schedule = (db: AppDb, today = '2026-12-03') =>
  scheduleRepo.buildSchedule(
    scheduleRepo.listRules(db),
    scheduleRepo.listEntries(db, FROM, TO),
    sessionRepo.rangeQuery(db, FROM, TO).all(),
    planRepo.list(db, { includeArchived: true }),
    FROM,
    TO,
    today,
  );
const brief = (db: AppDb, today?: string) =>
  schedule(db, today).occurrences.map((o) => `${o.date}:${o.planName}:${o.status}`);

test('create validates and normalizes rules', () => {
  const { db, a, b } = setup();
  expect(zodMessage(() => scheduleRepo.createRule(db, input({ planIds: [] })))).toBe(
    e.planRequired,
  );
  expect(zodMessage(() => scheduleRepo.createRule(db, input({ weekdays: [] })))).toBe(
    e.weekdaysRequired,
  );
  expect(
    zodMessage(() => scheduleRepo.createRule(db, input({ kind: 'rotation', planIds: [a] }))),
  ).toBe(e.rotationPlans);
  expect(zodMessage(() => scheduleRepo.createRule(db, input({ endDate: '2026-11-01' })))).toBe(
    e.endBeforeStart,
  );
  expect(zodMessage(() => scheduleRepo.createRule(db, input({ startDate: '2026-02-30' })))).toBe(
    e.dateInvalid,
  );

  const id = scheduleRepo.createRule(db, input({ planIds: [a, b], weekdays: [5, 1, 1] }));
  expect(scheduleRepo.getRule(db, id)).toMatchObject({ planIds: [a], weekdays: [1, 5] });
});

test('update, toggle active and delete a rule (skips cascade)', () => {
  const { db, a } = setup();
  const id = scheduleRepo.createRule(db, input({ planIds: [a] }));
  scheduleRepo.skipOccurrence(db, { date: FROM, ruleId: id });
  scheduleRepo.updateRule(db, id, { weekdays: [2] });
  expect(brief(db)).toEqual(['2026-12-01:A:missed']);
  scheduleRepo.updateRule(db, id, { isActive: false });
  expect(brief(db)).toEqual([]);
  scheduleRepo.deleteRule(db, id);
  expect(scheduleRepo.listRules(db)).toEqual([]);
  expect(db.select().from(scheduleEntries).all()).toEqual([]);
});

test('skip (idempotent), add, remove and move', () => {
  const { db, a, b } = setup();
  const ruleId = scheduleRepo.createRule(db, input({ planIds: [a] }));
  expect(brief(db)).toEqual(['2026-11-30:A:missed', '2026-12-02:A:missed', '2026-12-04:A:planned']);

  scheduleRepo.skipOccurrence(db, { date: '2026-12-02', ruleId });
  scheduleRepo.skipOccurrence(db, { date: '2026-12-02', ruleId });
  expect(db.select().from(scheduleEntries).all()).toHaveLength(1);

  const entry = scheduleRepo.addEntry(db, { date: '2026-12-05', planId: b });
  expect(brief(db)).toEqual([
    '2026-11-30:A:missed',
    '2026-12-04:A:planned',
    '2026-12-05:B:planned',
  ]);

  const fri = schedule(db).occurrences.find((o) => o.date === '2026-12-04')!;
  scheduleRepo.moveOccurrence(db, fri, '2026-12-06');
  const sat = schedule(db).occurrences.find((o) => o.date === '2026-12-05')!;
  scheduleRepo.moveOccurrence(db, sat, '2026-12-03'); // one-off: old entry removed
  expect(brief(db)).toEqual([
    '2026-11-30:A:missed',
    '2026-12-03:B:planned',
    '2026-12-06:A:planned',
  ]);

  scheduleRepo.removeEntry(db, entry); // already gone — no-op
  const sun = schedule(db).occurrences.find((o) => o.date === '2026-12-06')!;
  scheduleRepo.skip(db, sun);
  expect(brief(db)).toEqual(['2026-11-30:A:missed', '2026-12-03:B:planned']);
});

test('status done from a finished session; archived plans are hidden; sessions by date', () => {
  const { db, a, b } = setup();
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!;
  planRepo.addExercises(db, a, [bench.id]);
  scheduleRepo.createRule(db, input({ planIds: [a], weekdays: [1] }));
  scheduleRepo.addEntry(db, { date: '2026-12-01', planId: b });

  const s = sessionRepo.start(db, { planId: a, now: new Date(2026, 10, 30, 18) });
  const setId = sessionRepo.getFull(db, s)!.exercises[0]!.sets[0]!.id;
  sessionRepo.updateSet(db, setId, { weightKg: 50, reps: 5 });
  sessionRepo.completeSet(db, setId, new Date(2026, 10, 30, 18, 5));
  expect(brief(db)[0]).toBe('2026-11-30:A:missed'); // in progress does not count
  sessionRepo.finish(db, s, new Date(2026, 10, 30, 19));

  expect(brief(db)).toEqual(['2026-11-30:A:done', '2026-12-01:B:missed']);
  expect(
    schedule(db)
      .sessionsByDate.get('2026-11-30')!
      .map((x) => x.id),
  ).toEqual([s]);

  planRepo.archive(db, b);
  expect(brief(db)).toEqual(['2026-11-30:A:done']);
});
