import { eq } from 'drizzle-orm';

import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { statsRepo } from '@/data/repositories/statsRepo';
import { exercises } from '@/data/schema';
import type { AppDb } from '@/data/types';
import { createTestDb } from '@/test/createTestDb';

const day = (d: number, h = 18) => new Date(2026, 10, d, h);
const ex = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

/** Logs a finished session of the plan: every set gets (weight, reps). */
function logSession(db: AppDb, planId: string, d: number, weight: number, reps: number) {
  const id = sessionRepo.start(db, { planId, now: day(d) });
  for (const e of sessionRepo.getFull(db, id)!.exercises) {
    for (const s of e.sets) {
      sessionRepo.updateSet(db, s.id, { weightKg: weight, reps });
      sessionRepo.completeSet(db, s.id, day(d));
    }
  }
  sessionRepo.finish(db, id, day(d, 19));
  return id;
}

test('history: completed working sets of finished sessions, oldest first', () => {
  const db = createTestDb();
  const planId = planRepo.create(db, { name: 'Push', color: '#EF4444' });
  planRepo.addExercises(db, planId, [ex(db, 'bench_press')]);
  logSession(db, planId, 22, 80, 5);
  logSession(db, planId, 20, 75, 5);
  sessionRepo.start(db, { planId, now: day(25) }); // in progress — excluded
  const h = statsRepo.exerciseHistory(db, ex(db, 'bench_press'));
  expect(h.map((x) => [x.date, x.weightKg])).toEqual([
    ['2026-11-20', 75],
    ['2026-11-20', 75],
    ['2026-11-20', 75],
    ['2026-11-22', 80],
    ['2026-11-22', 80],
    ['2026-11-22', 80],
  ]);
});

test('insights: records vs earlier sessions only, and previous plan volume', () => {
  const db = createTestDb();
  const planId = planRepo.create(db, { name: 'Push', color: '#EF4444' });
  planRepo.addExercises(db, planId, [ex(db, 'bench_press')]);
  const first = logSession(db, planId, 20, 77.5, 5);
  const second = logSession(db, planId, 25, 80, 5);

  const firstInsights = statsRepo.sessionInsights(db, first);
  expect(firstInsights).toEqual({ newRecords: [], previousVolumeKg: null });

  const i = statsRepo.sessionInsights(db, second);
  expect(i.previousVolumeKg).toBe(77.5 * 5 * 3);
  expect(i.newRecords).toHaveLength(1);
  expect(i.newRecords[0]!.records.map((r) => r.type)).toEqual([
    'max_weight',
    'max_e1rm',
    'max_session_volume',
  ]);

  // a later, weaker session does not change the earlier session's records
  logSession(db, planId, 27, 60, 5);
  expect(statsRepo.sessionInsights(db, second).newRecords).toHaveLength(1);
});
