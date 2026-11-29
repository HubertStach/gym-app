import { eq } from 'drizzle-orm';

import { analyticsRepo } from '@/data/repositories/analyticsRepo';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises } from '@/data/schema';
import type { AppDb } from '@/data/types';
import { e1rmSeries, volumeSeries } from '@/domain/analytics';
import { createTestDb } from '@/test/createTestDb';
import { seedHistory } from '@/test/factories';

const ex = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

test('exercise history: completed working sets of finished sessions, grouped per session', () => {
  const db = createTestDb();
  const planId = planRepo.create(db, { name: 'P', color: '#EF4444' });
  planRepo.addExercises(db, planId, [ex(db, 'bench_press')]);
  const s = sessionRepo.start(db, { planId, now: new Date(2026, 10, 20, 18) });
  const [w, a, b] = sessionRepo.getFull(db, s)!.exercises[0]!.sets;
  sessionRepo.updateSet(db, w!.id, { kind: 'warmup', weightKg: 40, reps: 10 });
  sessionRepo.updateSet(db, a!.id, { weightKg: 80, reps: 5 });
  sessionRepo.updateSet(db, b!.id, { weightKg: 85, reps: 3 });
  for (const x of [w, a, b]) sessionRepo.completeSet(db, x!.id, new Date(2026, 10, 20, 18, 5));
  sessionRepo.finish(db, s, new Date(2026, 10, 20, 19));
  sessionRepo.start(db, { planId, now: new Date(2026, 10, 25, 18) }); // in progress → ignored

  const h = analyticsRepo.exerciseHistory(db, ex(db, 'bench_press'));
  expect(h).toEqual([
    {
      sessionId: s,
      date: '2026-11-20',
      bodyweightKg: null,
      trackingType: 'weight_reps',
      sets: [
        { weightKg: 80, reps: 5, durationSec: null, distanceM: null },
        { weightKg: 85, reps: 3, durationSec: null, distanceM: null },
      ],
    },
  ]);
  expect(analyticsRepo.exerciseHistory(db, ex(db, 'bench_press'), '2026-11-21')).toEqual([]);
});

test('performed exercises and ranges', () => {
  const db = createTestDb();
  seedHistory(db, { count: 3, startDate: '2026-11-01', exerciseKeys: ['bench_press', 'plank'] });
  seedHistory(db, { count: 1, startDate: '2026-11-10', exerciseKeys: ['deadlift'] });
  const performed = analyticsRepo.exercisesPerformedInRange(db, '2026-11-01', '2026-11-30');
  expect(performed.map((p) => [p.name, p.sessionCount])).toEqual([
    ['Deska (plank)', 3],
    ['Wyciskanie sztangi na ławce płaskiej', 3],
    ['Martwy ciąg klasyczny', 1],
  ]);
  expect(analyticsRepo.sessionsInRange(db, '2026-11-02', '2026-11-10')).toHaveLength(3); // 3, 5, 10.11
  expect(analyticsRepo.allWorkingSetsInRange(db, '2026-11-05', '2026-11-05')).toHaveLength(8);
});

test('AC: 2 years (~300 sessions) query + aggregation under 200 ms', () => {
  const db = createTestDb();
  seedHistory(db, { count: 300, startDate: '2024-12-01', everyDays: 2 }); // ~6000 sets
  const t0 = performance.now();
  const rows = analyticsRepo.allWorkingSetsInRange(db, '2024-12-01', '2026-12-31');
  const byExercise = analyticsRepo.groupByExercise(rows);
  const bench = analyticsRepo.exerciseHistory(db, ex(db, 'bench_press'));
  const e1rm = e1rmSeries(bench);
  const volume = volumeSeries(bench);
  const ms = performance.now() - t0;

  expect(rows).toHaveLength(300 * 5 * 4);
  expect(byExercise.size).toBe(5);
  expect(e1rm).toHaveLength(300);
  expect(volume).toHaveLength(300);
  expect(ms).toBeLessThan(200);
});
