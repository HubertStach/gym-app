import { eq } from 'drizzle-orm';
import { ZodError } from 'zod';

import { bodyRepo } from '@/data/repositories/bodyRepo';
import { planRepo } from '@/data/repositories/planRepo';
import {
  SessionInProgressError,
  sessionRepo,
  SwapNotAllowedError,
  type SessionFull,
} from '@/data/repositories/sessionRepo';
import { exercises, sessionExercises, setEntries, workoutSessions } from '@/data/schema';
import type { AppDb } from '@/data/types';
import { createTestDb } from '@/test/createTestDb';

const day = (d: number, h = 18) => new Date(2026, 10, d, h);

const ex = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

function makePlan(db: AppDb, keys: string[]) {
  const id = planRepo.create(db, { name: 'Push', color: '#EF4444' });
  planRepo.addExercises(
    db,
    id,
    keys.map((k) => ex(db, k)),
  );
  return id;
}

const full = (db: AppDb, id: string) => sessionRepo.getFull(db, id)!;
const values = (s: SessionFull, i: number) =>
  s.exercises[i]!.sets.map((x) => [x.weightKg, x.reps, x.durationSec, x.isCompleted]);

/** Completes every set of the session with the given (weight, reps) per set index. */
function completeAll(db: AppDb, id: string, now: Date, sets?: [number, number][]) {
  for (const e of full(db, id).exercises) {
    e.sets.forEach((s, i) => {
      if (sets?.[i]) sessionRepo.updateSet(db, s.id, { weightKg: sets[i][0], reps: sets[i][1] });
      sessionRepo.completeSet(db, s.id, now);
    });
  }
}

describe('start', () => {
  it('snapshots plan, targets, rest and bodyweight; prefills from plan targets', () => {
    const db = createTestDb();
    const planId = makePlan(db, ['bench_press', 'pull_up', 'plank']);
    const [bench, , plank] = planRepo.get(db, planId)!.exercises;
    planRepo.updatePlanExercise(db, bench!.id, {
      targetWeightKg: 60,
      restSec: 150,
      notes: 'łopatki',
    });
    planRepo.updatePlanExercise(db, plank!.id, { targetDurationSec: 45 });
    bodyRepo.upsertMeasurement(db, { date: '2026-11-20', weightKg: 80 });
    bodyRepo.upsertMeasurement(db, { date: '2026-11-30', weightKg: 81 }); // after the session date

    const id = sessionRepo.start(db, { planId, now: day(25) });
    const s = full(db, id);
    expect(s).toMatchObject({
      planId,
      planNameSnapshot: 'Push',
      date: '2026-11-25',
      bodyweightKg: 80,
      finishedAt: null,
    });
    expect(
      s.exercises.map((e) => [
        e.exercise.seedKey,
        e.sortOrder,
        e.restSec,
        e.targetRepsMin,
        e.targetRepsMax,
      ]),
    ).toEqual([
      ['bench_press', 0, 150, 8, 12],
      ['pull_up', 1, 120, 8, 12],
      ['plank', 2, 120, null, null],
    ]);
    expect(s.exercises[0]!.notes).toBe('łopatki');
    expect(values(s, 0)).toEqual(Array(3).fill([60, 12, null, false]));
    expect(values(s, 1)).toEqual(Array(3).fill([0, 12, null, false])); // bodyweight: +0 kg
    expect(values(s, 2)).toEqual(Array(3).fill([null, null, 45, false]));
    expect(sessionRepo.getActive(db)?.id).toBe(id);
  });

  it('uses the date of the local day (late evening)', () => {
    const db = createTestDb();
    const id = sessionRepo.start(db, { planId: null, now: new Date(2026, 10, 29, 23, 30) });
    expect(full(db, id).date).toBe('2026-11-29');
  });

  it('blocks a second active session', () => {
    const db = createTestDb();
    const first = sessionRepo.start(db, { planId: null, now: day(25) });
    expect(() => sessionRepo.start(db, { planId: null, now: day(25, 19) })).toThrow(
      SessionInProgressError,
    );
    try {
      sessionRepo.start(db, { planId: null, now: day(25, 19) });
    } catch (err) {
      expect((err as SessionInProgressError).sessionId).toBe(first);
    }
  });

  it('prefills from the last performance: same index, else its last set', () => {
    const db = createTestDb();
    const planId = makePlan(db, ['bench_press']);
    const first = sessionRepo.start(db, { planId, now: day(20) });
    const se = full(db, first).exercises[0]!;
    sessionRepo.deleteSet(db, se.sets[2]!.id); // only 2 sets last time
    completeAll(db, first, day(20), [
      [80, 5],
      [77.5, 6],
    ]);
    sessionRepo.finish(db, first, day(20, 19));

    const second = sessionRepo.start(db, { planId, now: day(23) });
    expect(values(full(db, second), 0)).toEqual([
      [80, 5, null, false],
      [77.5, 6, null, false],
      [77.5, 6, null, false],
    ]);
    expect(sessionRepo.getLastPerformance(db, ex(db, 'bench_press'))).toMatchObject({
      sessionId: first,
      date: '2026-11-20',
    });
  });

  it('ignores warm-up and uncompleted sets in the last performance', () => {
    const db = createTestDb();
    const planId = makePlan(db, ['bench_press']);
    const first = sessionRepo.start(db, { planId, now: day(20) });
    const [warm, work] = full(db, first).exercises[0]!.sets;
    sessionRepo.updateSet(db, warm!.id, { kind: 'warmup', weightKg: 40, reps: 10 });
    sessionRepo.updateSet(db, work!.id, { weightKg: 90, reps: 3 });
    sessionRepo.completeSet(db, warm!.id, day(20));
    sessionRepo.completeSet(db, work!.id, day(20));
    sessionRepo.finish(db, first, day(20, 19));

    expect(
      sessionRepo.getLastPerformance(db, ex(db, 'bench_press'))!.sets.map((s) => s.weightKg),
    ).toEqual([90]);
  });
});

describe('sets', () => {
  it('update, complete/uncomplete, add (copies last), delete (renumbers)', () => {
    const db = createTestDb();
    const id = sessionRepo.start(db, { planId: makePlan(db, ['bench_press']), now: day(25) });
    const se = full(db, id).exercises[0]!;
    const [a, b, c] = se.sets;

    sessionRepo.updateSet(db, c!.id, { weightKg: 82.5, reps: 4 });
    sessionRepo.completeSet(db, a!.id, day(25, 19));
    expect(full(db, id).exercises[0]!.sets[0]).toMatchObject({
      isCompleted: true,
      completedAt: day(25, 19),
    });
    sessionRepo.uncompleteSet(db, a!.id);
    expect(full(db, id).exercises[0]!.sets[0]).toMatchObject({
      isCompleted: false,
      completedAt: null,
    });

    const added = sessionRepo.addSet(db, se.id);
    expect(full(db, id).exercises[0]!.sets.at(-1)).toMatchObject({
      id: added,
      setIndex: 3,
      weightKg: 82.5,
      reps: 4,
    });

    sessionRepo.deleteSet(db, b!.id);
    expect(full(db, id).exercises[0]!.sets.map((s) => [s.id, s.setIndex])).toEqual([
      [a!.id, 0],
      [c!.id, 1],
      [added, 2],
    ]);
  });

  it('rejects out-of-range values', () => {
    const db = createTestDb();
    const id = sessionRepo.start(db, { planId: makePlan(db, ['bench_press']), now: day(25) });
    const setId = full(db, id).exercises[0]!.sets[0]!.id;
    expect(() => sessionRepo.updateSet(db, setId, { reps: -1 })).toThrow(ZodError);
    expect(() => sessionRepo.updateSet(db, setId, { reps: 2.5 })).toThrow(ZodError);
  });
});

describe('exercises', () => {
  it('add, move, remove (renumbers)', () => {
    const db = createTestDb();
    const id = sessionRepo.start(db, { planId: null, now: day(25) });
    const a = sessionRepo.addExercise(db, id, ex(db, 'bench_press'));
    const b = sessionRepo.addExercise(db, id, ex(db, 'plank'));
    const c = sessionRepo.addExercise(db, id, ex(db, 'deadlift'));
    expect(full(db, id).exercises[1]!.sets).toHaveLength(1); // no history → 1 set
    expect(full(db, id).exercises[1]!.restSec).toBe(120);

    sessionRepo.moveExercise(db, c, 'up');
    sessionRepo.moveExercise(db, a, 'up'); // edge
    expect(full(db, id).exercises.map((e) => e.id)).toEqual([a, c, b]);
    sessionRepo.removeExercise(db, a);
    expect(full(db, id).exercises.map((e) => [e.id, e.sortOrder])).toEqual([
      [c, 0],
      [b, 1],
    ]);
  });

  it('swap only without completed sets; keeps set count, prefills for the new exercise', () => {
    const db = createTestDb();
    const id = sessionRepo.start(db, { planId: makePlan(db, ['bench_press']), now: day(25) });
    const se = full(db, id).exercises[0]!;

    sessionRepo.swapExercise(db, se.id, ex(db, 'pull_up'));
    const swapped = full(db, id).exercises[0]!;
    expect(swapped.exercise.seedKey).toBe('pull_up');
    expect(values(full(db, id), 0)).toEqual(Array(3).fill([0, null, null, false]));

    sessionRepo.completeSet(db, swapped.sets[0]!.id, day(25));
    expect(() => sessionRepo.swapExercise(db, se.id, ex(db, 'dips'))).toThrow(SwapNotAllowedError);
  });
});

describe('finish', () => {
  it('full cycle: start from plan → log → finish → history', () => {
    const db = createTestDb();
    const planId = makePlan(db, ['bench_press', 'plank']);
    const id = sessionRepo.start(db, { planId, now: day(25) });
    const [bench, plank] = full(db, id).exercises;
    sessionRepo.updateSet(db, bench!.sets[0]!.id, { weightKg: 80, reps: 5 });
    sessionRepo.completeSet(db, bench!.sets[0]!.id, day(25));
    sessionRepo.completeSet(db, bench!.sets[2]!.id, day(25));
    // plank: nothing completed

    expect(sessionRepo.finish(db, id, day(25, 19))).toEqual({ discarded: false });
    const s = full(db, id);
    expect(s.finishedAt).toEqual(day(25, 19));
    expect(s.exercises.map((e) => e.exercise.seedKey)).toEqual(['bench_press']);
    expect(s.exercises[0]!.sets.map((x) => [x.setIndex, x.weightKg])).toEqual([
      [0, 80],
      [1, null], // no target weight in the plan
    ]);
    expect(
      db.select().from(sessionExercises).where(eq(sessionExercises.id, plank!.id)).all(),
    ).toEqual([]);
    expect(sessionRepo.getActive(db)).toBeNull();
    expect(sessionRepo.listHistory(db).map((x) => x.id)).toEqual([id]);
  });

  it('nothing completed → session discarded', () => {
    const db = createTestDb();
    const id = sessionRepo.start(db, { planId: makePlan(db, ['bench_press']), now: day(25) });
    expect(sessionRepo.finish(db, id, day(25, 19))).toEqual({ discarded: true });
    expect(sessionRepo.getFull(db, id)).toBeNull();
    expect(db.select().from(setEntries).all()).toEqual([]);
    expect(sessionRepo.getActive(db)).toBeNull();
  });

  it('history is newest first and paginated; delete/discard cascade', () => {
    const db = createTestDb();
    const planId = makePlan(db, ['bench_press']);
    const ids = [20, 22, 24].map((d) => {
      const id = sessionRepo.start(db, { planId, now: day(d) });
      completeAll(db, id, day(d));
      sessionRepo.finish(db, id, day(d, 19));
      return id;
    });
    expect(sessionRepo.listHistory(db).map((s) => s.date)).toEqual([
      '2026-11-24',
      '2026-11-22',
      '2026-11-20',
    ]);
    expect(sessionRepo.listHistory(db, { limit: 1, offset: 1 }).map((s) => s.id)).toEqual([ids[1]]);

    sessionRepo.deleteSession(db, ids[0]!);
    const active = sessionRepo.start(db, { planId, now: day(26) });
    sessionRepo.discard(db, active);
    expect(db.select().from(workoutSessions).all()).toHaveLength(2);
    expect(db.select().from(setEntries).all()).toHaveLength(6);
  });

  it('plan edits after start do not change the session', () => {
    const db = createTestDb();
    const planId = makePlan(db, ['bench_press']);
    const id = sessionRepo.start(db, { planId, now: day(25) });
    const pe = planRepo.get(db, planId)!.exercises[0]!;
    planRepo.updatePlanExercise(db, pe.id, { repsMin: 3, repsMax: 5, restSec: 300 });
    planRepo.removePlanExercise(db, pe.id);
    planRepo.update(db, planId, { name: 'Push B' });
    const s = full(db, id);
    expect(s.planNameSnapshot).toBe('Push');
    expect(s.exercises[0]).toMatchObject({ targetRepsMin: 8, targetRepsMax: 12, restSec: 120 });
    expect(s.exercises[0]!.sets).toHaveLength(3);
  });
});
