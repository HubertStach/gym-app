import { eq } from 'drizzle-orm';
import { ZodError } from 'zod';

import { planRepo } from '@/data/repositories/planRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { TemplateNotFoundError, templateRepo } from '@/data/repositories/templateRepo';
import { exercises, workoutPlans } from '@/data/schema';
import { PROGRAM_TEMPLATES } from '@/data/templates/programs';
import { expandSchedule } from '@/domain/schedule';
import { createTestDb } from '@/test/createTestDb';

const START = '2026-12-07'; // Monday
const apply = (db: ReturnType<typeof createTestDb>, templateId: string, weekdays = [1, 3, 5]) =>
  templateRepo.applyTemplate(db, { templateId, weekdays, startDate: START });

const plansOf = (db: ReturnType<typeof createTestDb>) =>
  planRepo.list(db, { includeArchived: true });

test('every exercise referenced by a template exists in the seed (no typos)', () => {
  const db = createTestDb();
  const known = new Set(
    db
      .select({ k: exercises.seedKey })
      .from(exercises)
      .all()
      .map((r) => r.k),
  );
  const missing = PROGRAM_TEMPLATES.flatMap((t) =>
    t.plans.flatMap((p) => p.exercises.map((e) => e.seedKey)),
  ).filter((k) => !known.has(k));
  expect(missing).toEqual([]);
});

test.each([
  ['fbw', ['FBW A', 'FBW B'], [5, 5]],
  ['upper_lower', ['Upper', 'Lower'], [6, 6]],
  ['ppl', ['Push', 'Pull', 'Legs'], [5, 6, 6]],
] as const)('%s: plans, exercise counts and a rotation rule', (id, names, counts) => {
  const db = createTestDb();
  const res = apply(db, id);
  expect(res.skipped).toEqual([]);
  const plans = res.planIds.map((pid) => planRepo.get(db, pid)!);
  expect(plans.map((p) => p.name)).toEqual(names);
  expect(plans.map((p) => p.exercises.length)).toEqual(counts);

  const rule = scheduleRepo.getRule(db, res.ruleId)!;
  expect(rule).toMatchObject({ kind: 'rotation', planIds: res.planIds, weekdays: [1, 3, 5] });
  expect(rule.isActive).toBe(true);
});

test('targets from the template: reps ranges, rest, timed exercises', () => {
  const db = createTestDb();
  const [a] = apply(db, 'fbw').planIds.map((pid) => planRepo.get(db, pid)!);
  const byKey = new Map(a!.exercises.map((e) => [e.exercise.seedKey, e]));
  expect(byKey.get('bench_press')).toMatchObject({
    targetSets: 3,
    repsMin: 5,
    repsMax: 8,
    restSec: 180,
  });
  expect(byKey.get('lateral_raise')).toMatchObject({
    targetSets: 2,
    repsMin: 12,
    repsMax: 15,
    restSec: 90,
  });
  expect(byKey.get('plank')).toMatchObject({
    targetSets: 3,
    targetDurationSec: 45,
    repsMin: null,
    repsMax: null,
    restSec: 60,
  });
  expect(a!.exercises.map((e) => e.sortOrder)).toEqual([0, 1, 2, 3, 4]);
});

test('rotation: plans alternate on the chosen weekdays from the start date', () => {
  const db = createTestDb();
  const res = apply(db, 'fbw', [1, 3, 5]);
  const rule = scheduleRepo.getRule(db, res.ruleId)!;
  const occ = expandSchedule([rule], [], START, '2026-12-20');
  const [a, b] = res.planIds;
  expect(occ.map((o) => [o.date, o.planId])).toEqual([
    ['2026-12-07', a],
    ['2026-12-09', b],
    ['2026-12-11', a],
    ['2026-12-14', b],
    ['2026-12-16', a],
    ['2026-12-18', b],
  ]);
});

test('PPL on six days runs Push → Pull → Legs twice a week', () => {
  const db = createTestDb();
  const res = apply(db, 'ppl', [1, 2, 3, 4, 5, 6]);
  const rule = scheduleRepo.getRule(db, res.ruleId)!;
  const occ = expandSchedule([rule], [], START, '2026-12-12');
  expect(occ.map((o) => res.planIds.indexOf(o.planId))).toEqual([0, 1, 2, 0, 1, 2]);
});

test('name clashes get a suffix (case-insensitive, archived plans count too)', () => {
  const db = createTestDb();
  const own = planRepo.create(db, { name: 'push', color: 'red' });
  planRepo.archive(db, own);
  apply(db, 'ppl');
  apply(db, 'ppl');
  const names = plansOf(db)
    .map((p) => p.name)
    .sort();
  expect(names).toEqual(
    ['Legs', 'Legs (2)', 'Pull', 'Pull (2)', 'Push (2)', 'Push (3)', 'push'].sort(),
  );
});

test('missing or hidden exercises are skipped and reported; the rest is created', () => {
  const db = createTestDb();
  db.update(exercises).set({ isArchived: true }).where(eq(exercises.seedKey, 'plank')).run();
  db.delete(exercises).where(eq(exercises.seedKey, 'pull_up')).run();
  const res = apply(db, 'fbw');
  expect(res.skipped.sort()).toEqual(['plank', 'pull_up']);
  const [a, b] = res.planIds.map((pid) => planRepo.get(db, pid)!);
  expect(a!.exercises).toHaveLength(4);
  expect(b!.exercises).toHaveLength(4);
});

test('invalid input rolls everything back: unknown template, no weekdays', () => {
  const db = createTestDb();
  expect(() => apply(db, 'nope')).toThrow(TemplateNotFoundError);
  expect(() => apply(db, 'ppl', [])).toThrow(ZodError);
  expect(db.select().from(workoutPlans).all()).toHaveLength(0);
  expect(scheduleRepo.listRules(db)).toHaveLength(0);
});
