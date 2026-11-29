import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(__dirname, '../../../drizzle');
const run = (db: Database.Database, file: string) =>
  fs
    .readFileSync(path.join(dir, file), 'utf8')
    .split('--> statement-breakpoint')
    .forEach((s) => db.exec(s));

test('migration 0002: hex colors of the old palette become keys, unknown → orange', () => {
  const db = new Database(':memory:');
  run(db, '0000_init.sql');
  run(db, '0001_heavy_zarek.sql');
  const old = [
    '#EF4444',
    '#F97316',
    '#EAB308',
    '#22C55E',
    '#14B8A6',
    '#3B82F6',
    '#8B5CF6',
    '#EC4899',
  ];
  const colors = [...old, '#abcdef', 'teal'];
  colors.forEach((c, i) =>
    db
      .prepare(
        'INSERT INTO workout_plans (id, name, color, sort_order, is_archived, created_at, updated_at) VALUES (?, ?, ?, ?, 0, 0, 0)',
      )
      .run(`p${i}`, `P${i}`, c, i),
  );
  run(db, '0002_plan_color_keys.sql');
  const rows = db.prepare('SELECT color FROM workout_plans ORDER BY sort_order').all() as {
    color: string;
  }[];
  expect(rows.map((r) => r.color)).toEqual([
    'red',
    'orange',
    'amber',
    'emerald',
    'teal',
    'lime',
    'violet',
    'pink',
    'orange',
    'teal',
  ]);
});
