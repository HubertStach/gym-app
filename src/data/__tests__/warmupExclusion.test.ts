import { eq } from 'drizzle-orm';

import { analyticsRepo } from '@/data/repositories/analyticsRepo';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { statsRepo } from '@/data/repositories/statsRepo';
import { exercises } from '@/data/schema';
import { buildHistory } from '@/data/hooks/useSession';
import { createTestDb } from '@/test/createTestDb';

// buildHistory lives next to hooks that import the real database module
jest.mock('@/data/db', () => ({ db: null }));

/** Regression (PLAN-v2 pitfall 11): warm-up sets must never reach analytics or history stats. */
test('warm-up sets are excluded from analytics rows, history volume and set counts', () => {
  const db = createTestDb();
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!.id;
  const plan = planRepo.create(db, { name: 'P', color: 'red' });
  planRepo.addExercises(db, plan, [bench]);
  const id = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 3, 18) });
  const se = sessionRepo.getFull(db, id)!.exercises[0]!;
  for (const s of se.sets) sessionRepo.updateSet(db, s.id, { weightKg: 100, reps: 5 });
  expect(sessionRepo.addWarmup(db, se.id)).toBeGreaterThan(0);

  for (const s of sessionRepo.getFull(db, id)!.exercises[0]!.sets) {
    sessionRepo.completeSet(db, s.id, new Date(2026, 10, 3, 18, 10)); // warm-ups too
  }
  sessionRepo.finish(db, id, new Date(2026, 10, 3, 19));

  const rows = analyticsRepo.allWorkingSetsInRange(db, '2026-01-01', '2026-12-31');
  expect(rows).toHaveLength(3); // only the 3 working sets

  const [item] = buildHistory(
    sessionRepo.historyQuery(db, 10).all(),
    statsRepo.finishedSetsQuery(db).all(),
    new Map(),
  );
  expect(item!.setCount).toBe(3);
  expect(item!.volumeKg).toBe(3 * 100 * 5);
});
