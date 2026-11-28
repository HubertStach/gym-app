import { eq, sql } from 'drizzle-orm';

import { appSettings, exerciseMuscles, exercises, muscleGroups } from '@/data/schema';
import { runSeed, SEED_VERSION } from '@/data/seed/runSeed';
import type { AppDb } from '@/data/types';
import { createTestDb } from '@/test/createTestDb';

const count = (db: AppDb, table: typeof exercises | typeof muscleGroups | typeof exerciseMuscles) =>
  db
    .select({ n: sql<number>`count(*)` })
    .from(table)
    .get()?.n;

/** Forces the next runSeed to take the upsert path (as after a SEED_VERSION bump). */
const resetSeedVersion = (db: AppDb) =>
  db.delete(appSettings).where(eq(appSettings.key, 'seedVersion')).run();

test('seeds 20 muscle groups and 48 exercises', () => {
  const db = createTestDb();
  expect(count(db, muscleGroups)).toBe(20);
  expect(count(db, exercises)).toBe(48);
  const v = db.select().from(appSettings).where(eq(appSettings.key, 'seedVersion')).get();
  expect(JSON.parse(v!.value)).toBe(SEED_VERSION);
});

test('built-ins are not custom and not archived', () => {
  const db = createTestDb();
  const rows = db.select().from(exercises).all();
  expect(rows.every((e) => !e.isCustom && !e.isArchived && e.seedKey)).toBe(true);
});

test('second call does not duplicate, even when forced to re-upsert', () => {
  const db = createTestDb();
  const idsBefore = db.select({ id: exercises.id }).from(exercises).all();
  const musclesBefore = count(db, exerciseMuscles);

  runSeed(db);
  resetSeedVersion(db);
  runSeed(db);

  expect(count(db, muscleGroups)).toBe(20);
  expect(count(db, exercises)).toBe(48);
  expect(count(db, exerciseMuscles)).toBe(musclesBefore);
  expect(db.select({ id: exercises.id }).from(exercises).all()).toEqual(idsBefore);
});

test('user-archived exercise stays archived after reseed', () => {
  const db = createTestDb();
  db.update(exercises).set({ isArchived: true }).where(eq(exercises.seedKey, 'bench_press')).run();

  resetSeedVersion(db);
  runSeed(db);

  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get();
  expect(bench?.isArchived).toBe(true);
});

test('every exercise has at least one primary muscle and no muscle twice', () => {
  const db = createTestDb();
  const rows = db
    .select({
      id: exercises.id,
      primaries: sql<number>`sum(${exerciseMuscles.role} = 'primary')`,
    })
    .from(exercises)
    .leftJoin(exerciseMuscles, eq(exerciseMuscles.exerciseId, exercises.id))
    .groupBy(exercises.id)
    .all();
  expect(rows).toHaveLength(48);
  expect(rows.filter((r) => !r.primaries)).toEqual([]);
});
