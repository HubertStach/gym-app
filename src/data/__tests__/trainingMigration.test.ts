import Database from 'better-sqlite3';
import { eq } from 'drizzle-orm';
import fs from 'node:fs';
import path from 'node:path';

import { exerciseRepo } from '@/data/repositories/exerciseRepo';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import {
  DEFAULT_INCREMENTS,
  resolveIncrements,
  settingsRepo,
} from '@/data/repositories/settingsRepo';
import { exercises, planExercises, sessionExercises, workoutSessions } from '@/data/schema';
import { createTestDb } from '@/test/createTestDb';

const dir = path.join(__dirname, '../../../drizzle');
const run = (db: Database.Database, file: string) =>
  fs
    .readFileSync(path.join(dir, file), 'utf8')
    .split('--> statement-breakpoint')
    .forEach((s) => db.exec(s));

test('migration 0003 adds the v2 columns and leaves existing rows untouched', () => {
  const db = new Database(':memory:');
  ['0000_init.sql', '0001_heavy_zarek.sql', '0002_plan_color_keys.sql'].forEach((f) => run(db, f));
  db.exec(`
    INSERT INTO exercises (id, name, tracking_type, equipment, is_custom, is_archived, created_at, updated_at)
      VALUES ('e1', 'Wyciskanie', 'weight_reps', 'barbell', 0, 0, 0, 0);
    INSERT INTO workout_plans (id, name, color, sort_order, is_archived, created_at, updated_at)
      VALUES ('p1', 'Push', 'red', 0, 0, 0, 0);
    INSERT INTO plan_exercises (id, plan_id, exercise_id, sort_order, target_sets, rest_sec)
      VALUES ('pe1', 'p1', 'e1', 0, 3, 120);
  `);
  run(db, '0003_sour_silver_fox.sql');
  expect(db.prepare('SELECT name, weight_increment_kg AS inc FROM exercises').get()).toEqual({
    name: 'Wyciskanie',
    inc: null,
  });
  expect(
    db.prepare('SELECT target_sets AS n, superset_group AS g FROM plan_exercises').get(),
  ).toEqual({ n: 3, g: null });
  expect(() => db.prepare('SELECT superset_group FROM session_exercises').all()).not.toThrow();
});

describe('settings defaults', () => {
  test('new keys round-trip; stored increments are partial and resolve over the defaults', () => {
    const db = createTestDb({ seed: false });
    expect(settingsRepo.get(db, 'barWeightKg', 20)).toBe(20);
    settingsRepo.set(db, 'barWeightKg', 15);
    settingsRepo.set(db, 'plateInventory', [{ weightKg: 25, pairs: 1 }]);
    settingsRepo.set(db, 'defaultIncrements', { barbell: 5 });
    settingsRepo.set(db, 'progressionAutoFill', true);
    expect(settingsRepo.get(db, 'barWeightKg', 20)).toBe(15);
    expect(settingsRepo.get(db, 'plateInventory', [])).toEqual([{ weightKg: 25, pairs: 1 }]);
    expect(settingsRepo.get(db, 'progressionAutoFill', false)).toBe(true);
    const resolved = resolveIncrements(settingsRepo.get(db, 'defaultIncrements', {}));
    expect(resolved).toEqual({ ...DEFAULT_INCREMENTS, barbell: 5 });
  });
});

describe('exercise weight increment', () => {
  const input = {
    name: 'Własne',
    trackingType: 'weight_reps' as const,
    equipment: 'machine' as const,
    primary: ['quads'],
    secondary: [],
  };

  test('stored on create/update (custom), null by default', () => {
    const db = createTestDb();
    const a = exerciseRepo.create(db, input);
    expect(
      db.select().from(exercises).where(eq(exercises.id, a)).get()!.weightIncrementKg,
    ).toBeNull();
    exerciseRepo.update(db, a, { ...input, weightIncrementKg: 1.25 });
    expect(db.select().from(exercises).where(eq(exercises.id, a)).get()!.weightIncrementKg).toBe(
      1.25,
    );
  });

  test('validated: positive and at most 100', () => {
    const db = createTestDb();
    expect(() => exerciseRepo.create(db, { ...input, weightIncrementKg: 0 })).toThrow();
    expect(() => exerciseRepo.create(db, { ...input, weightIncrementKg: 101 })).toThrow();
  });

  test('setIncrement works on built-in exercises and can be cleared', () => {
    const db = createTestDb();
    const id = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!.id;
    exerciseRepo.setIncrement(db, id, 2);
    expect(db.select().from(exercises).where(eq(exercises.id, id)).get()!.weightIncrementKg).toBe(
      2,
    );
    exerciseRepo.setIncrement(db, id, null);
    expect(
      db.select().from(exercises).where(eq(exercises.id, id)).get()!.weightIncrementKg,
    ).toBeNull();
    expect(() => exerciseRepo.setIncrement(db, id, -1)).toThrow(RangeError);
  });
});

test('sessionRepo.start copies the superset group from the plan', () => {
  const db = createTestDb();
  const ids = ['bench_press', 'db_fly'].map(
    (k) => db.select().from(exercises).where(eq(exercises.seedKey, k)).get()?.id,
  );
  const exerciseIds = ids.filter((x): x is string => !!x);
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  planRepo.addExercises(db, planId, exerciseIds);
  db.update(planExercises)
    .set({ supersetGroup: 'A' })
    .where(eq(planExercises.planId, planId))
    .run();

  const sessionId = sessionRepo.start(db, { planId, now: new Date(2026, 10, 28, 18) });
  const rows = db
    .select()
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, sessionId))
    .all();
  expect(rows.length).toBe(exerciseIds.length);
  expect(rows.every((r) => r.supersetGroup === 'A')).toBe(true);
  expect(db.select().from(workoutSessions).all()).toHaveLength(1);
});
