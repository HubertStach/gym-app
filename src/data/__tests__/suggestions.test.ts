import { eq } from 'drizzle-orm';

import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { exerciseRepo } from '@/data/repositories/exerciseRepo';
import { exercises } from '@/data/schema';
import type { AppDb } from '@/data/types';
import { createTestDb } from '@/test/createTestDb';

const ex = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

function makePlan(db: AppDb, keys: string[]) {
  const id = planRepo.create(db, { name: 'Push', color: 'red' });
  planRepo.addExercises(
    db,
    id,
    keys.map((k) => ex(db, k)),
  );
  return id;
}

/** A finished session: every set of every exercise logged with the given weight × reps. */
function finishedSession(db: AppDb, planId: string, day: number, weight: number, reps: number) {
  const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, day, 18) });
  for (const e of sessionRepo.getFull(db, id)!.exercises) {
    for (const s of e.sets) {
      sessionRepo.updateSet(db, s.id, { weightKg: weight, reps });
      sessionRepo.completeSet(db, s.id, new Date(2026, 10, day, 18, 5));
    }
  }
  sessionRepo.finish(db, id, new Date(2026, 10, day, 19));
  return id;
}

test('getLastWorkingSessions: newest first, limited, excludes the given and unfinished sessions', () => {
  const db = createTestDb();
  const plan = makePlan(db, ['bench_press']);
  finishedSession(db, plan, 1, 50, 8);
  finishedSession(db, plan, 3, 55, 8);
  const newest = finishedSession(db, plan, 5, 60, 8);
  const active = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 7, 18) });
  const bench = ex(db, 'bench_press');

  const last2 = sessionRepo.getLastWorkingSessions(db, bench, 2, active);
  expect(last2.map((sets) => sets[0]!.weightKg)).toEqual([60, 55]);
  expect(last2[0]).toHaveLength(3);
  const withoutNewest = sessionRepo.getLastWorkingSessions(db, bench, 2, newest);
  expect(withoutNewest.map((sets) => sets[0]!.weightKg)).toEqual([55, 50]);
  expect(sessionRepo.getLastWorkingSessions(db, ex(db, 'back_squat'), 2)).toEqual([]);
});

describe('sessionSuggestions', () => {
  test('all sets at the top of the range → increase by the default increment', () => {
    const db = createTestDb();
    const plan = makePlan(db, ['bench_press', 'back_squat']);
    finishedSession(db, plan, 1, 60, 12);
    finishedSession(db, plan, 3, 60, 12);
    const active = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 5, 18) });
    const full = sessionRepo.getFull(db, active)!;
    const s = sessionRepo.sessionSuggestions(db, active);
    expect(s.size).toBe(2);
    expect(s.get(full.exercises[0]!.id)).toMatchObject({ action: 'increase', weightKg: 62.5 });
  });

  test("exercise's own increment wins over the equipment default", () => {
    const db = createTestDb();
    const plan = makePlan(db, ['bench_press']);
    exerciseRepo.setIncrement(db, ex(db, 'bench_press'), 1.25);
    finishedSession(db, plan, 1, 60, 12);
    const active = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 5, 18) });
    const [s] = [...sessionRepo.sessionSuggestions(db, active).values()];
    expect(s!.weightKg).toBe(61.25);
  });

  test('default increments from settings; no history and non-plan exercises give nothing', () => {
    const db = createTestDb();
    const plan = makePlan(db, ['bench_press']);
    settingsRepo.set(db, 'defaultIncrements', { barbell: 5 });
    const first = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 1, 18) });
    expect(sessionRepo.sessionSuggestions(db, first).size).toBe(0); // no history
    for (const e of sessionRepo.getFull(db, first)!.exercises)
      for (const s of e.sets) {
        sessionRepo.updateSet(db, s.id, { weightKg: 60, reps: 12 });
        sessionRepo.completeSet(db, s.id, new Date(2026, 10, 1, 18, 5));
      }
    sessionRepo.finish(db, first, new Date(2026, 10, 1, 19));
    const next = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 3, 18) });
    sessionRepo.addExercise(db, next, ex(db, 'back_squat')); // not from the plan
    const sugg = sessionRepo.sessionSuggestions(db, next);
    expect(sugg.size).toBe(1);
    expect([...sugg.values()][0]!.weightKg).toBe(65);
  });
});

test('applySuggestion writes the weight into unfinished working sets only', () => {
  const db = createTestDb();
  const plan = makePlan(db, ['bench_press']);
  finishedSession(db, plan, 1, 60, 12);
  const active = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 5, 18) });
  const se = sessionRepo.getFull(db, active)!.exercises[0]!;
  sessionRepo.completeSet(db, se.sets[0]!.id, new Date(2026, 10, 5, 18, 5));
  const s = [...sessionRepo.sessionSuggestions(db, active).values()][0]!;
  sessionRepo.applySuggestion(db, se.id, s);
  const sets = sessionRepo.getFull(db, active)!.exercises[0]!.sets;
  expect(sets.map((x) => x.weightKg)).toEqual([60, 62.5, 62.5]); // the completed one is kept
});

describe('progressionAutoFill', () => {
  const run = (autoFill: boolean) => {
    const db = createTestDb();
    const plan = makePlan(db, ['bench_press']);
    finishedSession(db, plan, 1, 60, 12);
    settingsRepo.set(db, 'progressionAutoFill', autoFill);
    const id = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 5, 18) });
    return sessionRepo.getFull(db, id)!.exercises[0]!.sets.map((s) => [s.weightKg, s.reps]);
  };

  test('on: the suggested weight replaces last time', () => {
    expect(run(true)).toEqual([
      [62.5, 12],
      [62.5, 12],
      [62.5, 12],
    ]);
  });

  test('off (default): last time’s values', () => {
    expect(run(false)).toEqual([
      [60, 12],
      [60, 12],
      [60, 12],
    ]);
  });
});

describe('addWarmup', () => {
  const setup = (key: string, weight: number | null) => {
    const db = createTestDb();
    const plan = makePlan(db, [key]);
    const id = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 5, 18) });
    const se = sessionRepo.getFull(db, id)!.exercises[0]!;
    for (const s of se.sets) sessionRepo.updateSet(db, s.id, { weightKg: weight, reps: 8 });
    return { db, id, se };
  };
  const rows = (db: AppDb, id: string) =>
    sessionRepo.getFull(db, id)!.exercises[0]!.sets.map((s) => [s.setIndex, s.kind, s.weightKg]);

  test('inserts the ramp before the working sets and renumbers; a second call does nothing', () => {
    const { db, id, se } = setup('bench_press', 100);
    expect(sessionRepo.addWarmup(db, se.id)).toBe(4);
    expect(rows(db, id)).toEqual([
      [0, 'warmup', 20],
      [1, 'warmup', 40],
      [2, 'warmup', 60],
      [3, 'warmup', 80],
      [4, 'working', 100],
      [5, 'working', 100],
      [6, 'working', 100],
    ]);
    expect(sessionRepo.addWarmup(db, se.id)).toBe(0);
  });

  test('uses the bar weight from settings', () => {
    const { db, id, se } = setup('bench_press', 100);
    settingsRepo.set(db, 'barWeightKg', 15);
    sessionRepo.addWarmup(db, se.id);
    expect(rows(db, id)[0]).toEqual([0, 'warmup', 15]);
  });

  test('nothing for no weight or equipment without a ramp (bodyweight)', () => {
    const noWeight = setup('bench_press', null);
    expect(sessionRepo.addWarmup(noWeight.db, noWeight.se.id)).toBe(0);
    const bw = setup('pull_up', 20);
    expect(sessionRepo.addWarmup(bw.db, bw.se.id)).toBe(0);
  });
});
