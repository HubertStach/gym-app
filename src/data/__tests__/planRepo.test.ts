import { eq } from 'drizzle-orm';
import { ZodError } from 'zod';

import { planRepo } from '@/data/repositories/planRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import {
  exercises,
  planExercises,
  scheduleEntries,
  scheduleRules,
  workoutPlans,
  workoutSessions,
} from '@/data/schema';
import type { AppDb } from '@/data/types';
import { pl } from '@/i18n/pl';
import { createTestDb } from '@/test/createTestDb';

const now = new Date(2026, 10, 29, 12);
const later = new Date(2026, 10, 29, 13);

const ex = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

const order = (db: AppDb, planId: string) =>
  planRepo.get(db, planId)!.exercises.map((e) => [e.exercise.seedKey, e.sortOrder]);

/** First Zod issue message. */
const zodMessage = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    if (err instanceof ZodError) return err.issues[0]?.message;
    throw err;
  }
  return undefined;
};

function planWith(db: AppDb, keys: string[], name = 'Push') {
  const id = planRepo.create(db, { name, color: '#EF4444' }, now);
  planRepo.addExercises(
    db,
    id,
    keys.map((k) => ex(db, k)),
    now,
  );
  return id;
}

describe('create / update / list', () => {
  it('creates plans in order and lists summary with exercise count and primary muscles', () => {
    const db = createTestDb();
    const push = planWith(db, ['bench_press', 'dips', 'lateral_raise']);
    const empty = planRepo.create(db, { name: '  Nogi ', color: '#3B82F6' }, now);

    const plans = planRepo.list(db);
    expect(plans.map((p) => [p.id, p.name, p.sortOrder, p.exerciseCount])).toEqual([
      [push, 'Push', 0, 3],
      [empty, 'Nogi', 1, 0],
    ]);
    // distinct primaries (chest from bench + dips), body order
    expect(plans[0]!.primaryMuscles.map((m) => m.muscleGroupId)).toEqual([
      'chest',
      'side_delts',
      'triceps',
    ]);
    expect(plans[1]!.primaryMuscles).toEqual([]);
    expect(plans.map((p) => p.lastDoneDate)).toEqual([null, null]);
  });

  it('reports the last finished session date per plan', () => {
    const db = createTestDb();
    const id = planRepo.create(db, { name: 'Push', color: '#EF4444' }, now);
    const session = (sid: string, date: string, finished: boolean) => ({
      id: sid,
      planId: id,
      date,
      startedAt: now,
      finishedAt: finished ? now : null,
    });
    db.insert(workoutSessions)
      .values([
        session('a', '2026-11-20', true),
        session('b', '2026-11-25', true),
        session('c', '2026-11-29', false), // in progress — not "done"
      ])
      .run();
    expect(planRepo.list(db)[0]!.lastDoneDate).toBe('2026-11-25');
  });

  it('validates name and color', () => {
    const db = createTestDb();
    expect(zodMessage(() => planRepo.create(db, { name: '  ', color: '#EF4444' }))).toBe(
      pl.plans.errors.nameLength,
    );
    expect(zodMessage(() => planRepo.create(db, { name: 'A', color: 'red' }))).toBe(
      pl.plans.errors.colorInvalid,
    );
  });

  it('updates fields and keeps the rest', () => {
    const db = createTestDb();
    const id = planRepo.create(db, { name: 'Push', color: '#EF4444' }, now);
    planRepo.update(db, id, { description: ' klatka ', color: '#22C55E' }, later);
    const p = planRepo.get(db, id)!;
    expect([p.name, p.color, p.description, p.updatedAt]).toEqual([
      'Push',
      '#22C55E',
      'klatka',
      later,
    ]);
  });

  it('hides archived plans unless asked', () => {
    const db = createTestDb();
    const id = planRepo.create(db, { name: 'Push', color: '#EF4444' }, now);
    planRepo.archive(db, id);
    expect(planRepo.list(db)).toEqual([]);
    expect(planRepo.list(db, { includeArchived: true })).toHaveLength(1);
    planRepo.unarchive(db, id);
    expect(planRepo.list(db)).toHaveLength(1);
  });

  it('reorders plans', () => {
    const db = createTestDb();
    const a = planRepo.create(db, { name: 'A', color: '#EF4444' });
    const b = planRepo.create(db, { name: 'B', color: '#EF4444' });
    const c = planRepo.create(db, { name: 'C', color: '#EF4444' });
    planRepo.reorderPlans(db, [c, a, b]);
    expect(planRepo.list(db).map((p) => p.name)).toEqual(['C', 'A', 'B']);
  });
});

describe('plan exercises', () => {
  it('adds with defaults per tracking type and rest from settings', () => {
    const db = createTestDb();
    settingsRepo.set(db, 'defaultRestSec', 90);
    const id = planWith(db, ['bench_press', 'pull_up', 'plank', 'treadmill']);
    const rows = planRepo
      .get(db, id)!
      .exercises.map((e) => [
        e.targetSets,
        e.repsMin,
        e.repsMax,
        e.targetDurationSec,
        e.restSec,
        e.sortOrder,
      ]);
    expect(rows).toEqual([
      [3, 8, 12, null, 90, 0],
      [3, 8, 12, null, 90, 1],
      [3, null, null, 60, 90, 2],
      [1, null, null, null, 90, 3],
    ]);
  });

  it('appends after existing exercises', () => {
    const db = createTestDb();
    const id = planWith(db, ['bench_press']);
    planRepo.addExercises(db, id, [ex(db, 'dips'), ex(db, 'plank')]);
    expect(order(db, id)).toEqual([
      ['bench_press', 0],
      ['dips', 1],
      ['plank', 2],
    ]);
  });

  it('validates the merged row', () => {
    const db = createTestDb();
    const id = planWith(db, ['bench_press']);
    const peId = planRepo.get(db, id)!.exercises[0]!.id;
    const e = pl.plans.errors;
    expect(zodMessage(() => planRepo.updatePlanExercise(db, peId, { repsMin: 13 }))).toBe(
      e.repsOrder,
    );
    expect(zodMessage(() => planRepo.updatePlanExercise(db, peId, { targetSets: 0 }))).toBe(
      e.setsRange,
    );
    expect(zodMessage(() => planRepo.updatePlanExercise(db, peId, { targetSets: 21 }))).toBe(
      e.setsRange,
    );
    expect(zodMessage(() => planRepo.updatePlanExercise(db, peId, { restSec: 901 }))).toBe(
      e.restRange,
    );
    expect(zodMessage(() => planRepo.updatePlanExercise(db, peId, { restSec: -1 }))).toBe(
      e.restRange,
    );

    planRepo.updatePlanExercise(
      db,
      peId,
      { repsMin: 5, repsMax: 5, targetWeightKg: 82.5, restSec: 0, notes: ' x ' },
      later,
    );
    const pe = planRepo.get(db, id)!;
    expect(pe.exercises[0]).toMatchObject({
      repsMin: 5,
      repsMax: 5,
      targetWeightKg: 82.5,
      restSec: 0,
      notes: 'x',
    });
    expect(pe.updatedAt).toEqual(later);
  });

  it('moves up/down and ignores edges', () => {
    const db = createTestDb();
    const id = planWith(db, ['bench_press', 'dips', 'plank']);
    const [a, , c] = planRepo.get(db, id)!.exercises;
    planRepo.movePlanExercise(db, c!.id, 'up');
    planRepo.movePlanExercise(db, c!.id, 'up');
    planRepo.movePlanExercise(db, c!.id, 'up'); // already first
    planRepo.movePlanExercise(db, a!.id, 'down');
    expect(order(db, id)).toEqual([
      ['plank', 0],
      ['dips', 1],
      ['bench_press', 2],
    ]);
  });

  it('removes and renumbers', () => {
    const db = createTestDb();
    const id = planWith(db, ['bench_press', 'dips', 'plank', 'treadmill']);
    const rows = planRepo.get(db, id)!.exercises;
    planRepo.removePlanExercise(db, rows[1]!.id);
    planRepo.movePlanExercise(db, rows[3]!.id, 'up');
    planRepo.removePlanExercise(db, rows[0]!.id);
    expect(order(db, id)).toEqual([
      ['treadmill', 0],
      ['plank', 1],
    ]);
  });
});

describe('duplicate', () => {
  it('copies plan and exercises with new ids, placed last', () => {
    const db = createTestDb();
    const id = planWith(db, ['bench_press', 'dips']);
    const pe = planRepo.get(db, id)!.exercises[0]!;
    planRepo.updatePlanExercise(db, pe.id, { targetWeightKg: 80 });
    planRepo.archive(db, id);

    const copyId = planRepo.duplicate(db, id, later);
    const copy = planRepo.get(db, copyId)!;
    expect([copy.name, copy.isArchived, copy.sortOrder, copy.createdAt]).toEqual([
      'Push (kopia)',
      false,
      1,
      later,
    ]);
    expect(copy.exercises.map((e) => [e.exercise.seedKey, e.sortOrder, e.targetWeightKg])).toEqual([
      ['bench_press', 0, 80],
      ['dips', 1, null],
    ]);
    expect(copy.exercises[0]!.id).not.toBe(pe.id);
    // editing the copy leaves the original untouched
    planRepo.removePlanExercise(db, copy.exercises[0]!.id);
    expect(planRepo.get(db, id)!.exercises).toHaveLength(2);
  });
});

describe('delete', () => {
  it('cascades plan exercises and schedule, keeps session history', () => {
    const db = createTestDb();
    const push = planWith(db, ['bench_press']);
    const pull = planWith(db, ['pull_up'], 'Pull');
    db.insert(workoutSessions)
      .values({
        id: 's1',
        planId: push,
        planNameSnapshot: 'Push',
        date: '2026-11-28',
        startedAt: now,
        finishedAt: now,
      })
      .run();
    db.insert(scheduleEntries)
      .values({ id: 'e1', date: '2026-12-01', kind: 'add', planId: push })
      .run();
    db.insert(scheduleRules)
      .values([
        {
          id: 'weekly',
          kind: 'weekly',
          planIds: [push],
          weekdays: [1],
          startDate: '2026-11-30',
          createdAt: now,
        },
        {
          id: 'rot',
          kind: 'rotation',
          planIds: [push, pull],
          weekdays: [1, 3],
          startDate: '2026-11-30',
          createdAt: now,
        },
      ])
      .run();

    planRepo.delete(db, push);

    expect(planRepo.get(db, push)).toBeNull();
    expect(
      db
        .select()
        .from(workoutPlans)
        .all()
        .map((p) => p.id),
    ).toEqual([pull]);
    expect(
      db
        .select()
        .from(planExercises)
        .all()
        .map((r) => r.planId),
    ).toEqual([pull]);
    expect(db.select().from(scheduleEntries).all()).toEqual([]);
    expect(
      db
        .select()
        .from(scheduleRules)
        .all()
        .map((r) => [r.id, r.planIds]),
    ).toEqual([['rot', [pull]]]);
    expect(db.select().from(workoutSessions).get()).toMatchObject({
      planId: null,
      planNameSnapshot: 'Push',
    });
  });
});
