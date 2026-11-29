import { eq } from 'drizzle-orm';

import { planRepo, SupersetSelectionError } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises } from '@/data/schema';
import type { AppDb } from '@/data/types';
import { createTestDb } from '@/test/createTestDb';

const KEYS = ['bench_press', 'barbell_row', 'overhead_press', 'lateral_raise', 'plank'];
const exId = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

function setup() {
  const db = createTestDb();
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  const ids = planRepo.addExercises(
    db,
    planId,
    KEYS.map((k) => exId(db, k)),
  );
  return { db, planId, ids };
}
const groups = (db: AppDb, planId: string) =>
  planRepo.get(db, planId)!.exercises.map((e) => e.supersetGroup);
const order = (db: AppDb, planId: string) =>
  planRepo.get(db, planId)!.exercises.map((e) => e.exercise.seedKey);

describe('plan supersets', () => {
  test('join neighbours → one group (A); ids in any order; second group becomes B', () => {
    const { db, planId, ids } = setup();
    planRepo.joinSuperset(db, planId, [ids[1]!, ids[0]!]);
    expect(groups(db, planId)).toEqual(['A', 'A', null, null, null]);
    planRepo.joinSuperset(db, planId, [ids[3]!, ids[4]!, ids[2]!]);
    expect(groups(db, planId)).toEqual(['A', 'A', 'B', 'B', 'B']);
  });

  test('not adjacent, a single exercise, or a foreign id → SupersetSelectionError', () => {
    const { db, planId, ids } = setup();
    expect(() => planRepo.joinSuperset(db, planId, [ids[0]!, ids[2]!])).toThrow(
      SupersetSelectionError,
    );
    expect(() => planRepo.joinSuperset(db, planId, [ids[0]!])).toThrow(SupersetSelectionError);
    expect(() => planRepo.joinSuperset(db, planId, [ids[0]!, 'nope'])).toThrow(
      SupersetSelectionError,
    );
    expect(groups(db, planId)).toEqual([null, null, null, null, null]);
  });

  test('joining an exercise that is already grouped takes it over; the old group closes up', () => {
    const { db, planId, ids } = setup();
    planRepo.joinSuperset(db, planId, [ids[0]!, ids[1]!]);
    planRepo.joinSuperset(db, planId, [ids[1]!, ids[2]!]); // steals #2 from A
    expect(groups(db, planId)).toEqual([null, 'A', 'A', null, null]); // #1 alone → no group
  });

  test('split dissolves the whole group and renames the remaining ones', () => {
    const { db, planId, ids } = setup();
    planRepo.joinSuperset(db, planId, [ids[0]!, ids[1]!]);
    planRepo.joinSuperset(db, planId, [ids[3]!, ids[4]!]);
    expect(groups(db, planId)).toEqual(['A', 'A', null, 'B', 'B']);
    planRepo.splitSuperset(db, ids[1]!);
    expect(groups(db, planId)).toEqual([null, null, null, 'A', 'A']);
  });

  test('moving an exercise out of the group tears it → no group left; moving inside keeps it', () => {
    const { db, planId, ids } = setup();
    planRepo.joinSuperset(db, planId, [ids[0]!, ids[1]!, ids[2]!]);
    planRepo.movePlanExercise(db, ids[1]!, 'up'); // swap inside the group
    expect(order(db, planId).slice(0, 3)).toEqual(['barbell_row', 'bench_press', 'overhead_press']);
    expect(groups(db, planId)).toEqual(['A', 'A', 'A', null, null]);
    planRepo.movePlanExercise(db, ids[2]!, 'down'); // last member leaves the group
    expect(groups(db, planId)).toEqual(['A', 'A', null, null, null]);
    planRepo.movePlanExercise(db, ids[0]!, 'down'); // bench jumps over lateral_raise: [row, lat, bench]
    expect(groups(db, planId)).toEqual([null, null, null, null, null]);
  });

  test('removing a member of a pair dissolves it; of a trio keeps the rest', () => {
    const { db, planId, ids } = setup();
    planRepo.joinSuperset(db, planId, [ids[0]!, ids[1]!]);
    planRepo.joinSuperset(db, planId, [ids[2]!, ids[3]!, ids[4]!]);
    planRepo.removePlanExercise(db, ids[0]!);
    expect(groups(db, planId)).toEqual([null, 'A', 'A', 'A']);
    planRepo.removePlanExercise(db, ids[2]!);
    expect(groups(db, planId)).toEqual([null, 'A', 'A']);
  });

  test('duplicate keeps the superset structure', () => {
    const { db, planId, ids } = setup();
    planRepo.joinSuperset(db, planId, [ids[0]!, ids[1]!]);
    const copy = planRepo.duplicate(db, planId);
    expect(groups(db, copy)).toEqual(['A', 'A', null, null, null]);
  });
});

describe('session supersets', () => {
  function started() {
    const { db, planId, ids } = setup();
    planRepo.joinSuperset(db, planId, [ids[0]!, ids[1]!, ids[2]!]);
    const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, 5, 18) });
    return { db, id };
  }
  const sGroups = (db: AppDb, id: string) =>
    sessionRepo.getFull(db, id)!.exercises.map((e) => e.supersetGroup);

  test('start snapshots the groups; later plan edits do not touch the session', () => {
    const { db, id } = started();
    expect(sGroups(db, id)).toEqual(['A', 'A', 'A', null, null]);
  });

  test('removing / moving inside a workout keeps groups valid', () => {
    const { db, id } = started();
    const full = sessionRepo.getFull(db, id)!.exercises;
    sessionRepo.removeExercise(db, full[2]!.id);
    expect(sGroups(db, id)).toEqual(['A', 'A', null, null]);
    sessionRepo.moveExercise(db, full[1]!.id, 'down'); // member leaves the pair
    expect(sGroups(db, id)).toEqual([null, null, null, null]);
  });

  test('an added exercise lands outside every group', () => {
    const { db, id } = started();
    sessionRepo.addExercise(db, id, exId(db, 'plank'));
    expect(sGroups(db, id).at(-1)).toBeNull();
  });
});
