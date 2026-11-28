import { sql } from 'drizzle-orm';

import { exercises, planExercises } from '@/data/schema';
import { createTestDb } from '@/test/createTestDb';

const TABLES = [
  'app_settings',
  'body_measurements',
  'exercise_muscles',
  'exercises',
  'muscle_groups',
  'plan_exercises',
  'schedule_entries',
  'schedule_rules',
  'session_exercises',
  'set_entries',
  'user_profile',
  'workout_plans',
  'workout_sessions',
];

test('creates all tables', () => {
  const db = createTestDb();
  const rows = db.all<{ name: string }>(
    sql`select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '__drizzle%' order by name`,
  );
  expect(rows.map((r) => r.name)).toEqual(TABLES);
});

test('enforces foreign keys', () => {
  const db = createTestDb();
  const now = new Date(2026, 10, 28);
  db.insert(exercises)
    .values({
      id: 'ex1',
      name: 'Test',
      trackingType: 'weight_reps',
      equipment: 'barbell',
      createdAt: now,
      updatedAt: now,
    })
    .run();

  expect(() =>
    db
      .insert(planExercises)
      .values({ id: 'pe1', planId: 'missing-plan', exerciseId: 'ex1', sortOrder: 0 })
      .run(),
  ).toThrow(/FOREIGN KEY/);
});
