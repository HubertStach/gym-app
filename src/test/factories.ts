import { eq } from 'drizzle-orm';

import { newId } from '@/data/ids';
import { exercises, sessionExercises, setEntries, workoutSessions } from '@/data/schema';
import type { AppDb, NewSetEntry } from '@/data/types';
import type { ExerciseSession, SetValues } from '@/domain/analytics';
import { addDaysKey, fromDateKey } from '@/domain/dates';

/** Set values with defaults. */
export const setValues = (p: Partial<SetValues> = {}): SetValues => ({
  weightKg: null,
  reps: null,
  durationSec: null,
  distanceM: null,
  ...p,
});

let seq = 0;
/** One exercise in one session; `sets` as [weight, reps] pairs. */
export function exerciseSession(
  date: string,
  sets: [number | null, number][],
  p: Partial<Omit<ExerciseSession, 'sets'>> = {},
): ExerciseSession {
  return {
    sessionId: p.sessionId ?? `s${++seq}`,
    date,
    bodyweightKg: p.bodyweightKg ?? null,
    trackingType: p.trackingType ?? 'weight_reps',
    sets: sets.map(([weightKg, reps]) => setValues({ weightKg, reps })),
  };
}

const exId = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

/**
 * Bulk history: `count` finished sessions every `everyDays` from `startDate`, each with
 * the given exercises × `setsPerExercise` completed working sets (weight grows slowly).
 */
export function seedHistory(
  db: AppDb,
  {
    count,
    startDate,
    everyDays = 2,
    exerciseKeys = ['bench_press', 'back_squat', 'deadlift', 'pull_up', 'plank'],
    setsPerExercise = 4,
    bodyweightKg = 80,
  }: {
    count: number;
    startDate: string;
    everyDays?: number;
    exerciseKeys?: string[];
    setsPerExercise?: number;
    bodyweightKg?: number | null;
  },
): string[] {
  const ids = exerciseKeys.map((k) => exId(db, k));
  const sessionIds: string[] = [];
  db.transaction((tx) => {
    for (let i = 0; i < count; i++) {
      const date = addDaysKey(startDate, i * everyDays);
      const start = fromDateKey(date);
      start.setHours(18);
      const id = newId();
      sessionIds.push(id);
      tx.insert(workoutSessions)
        .values({
          id,
          date,
          startedAt: start,
          finishedAt: new Date(start.getTime() + 3_600_000),
          bodyweightKg,
        })
        .run();
      const sets: NewSetEntry[] = [];
      ids.forEach((exerciseId, j) => {
        const seId = newId();
        tx.insert(sessionExercises)
          .values({ id: seId, sessionId: id, exerciseId, sortOrder: j })
          .run();
        for (let k = 0; k < setsPerExercise; k++) {
          sets.push({
            id: newId(),
            sessionExerciseId: seId,
            setIndex: k,
            kind: 'working',
            weightKg: 40 + i * 0.25,
            reps: 5 + (k % 3),
            durationSec: 60,
            isCompleted: true,
            completedAt: start,
          });
        }
      });
      tx.insert(setEntries).values(sets).run();
    }
  });
  return sessionIds;
}

/**
 * Finished sessions of ONE exercise on the given dates, each one set of `weight × reps`
 * (e.g. a flat history to test stagnation). Returns the session ids.
 */
export function seedExerciseSessions(
  db: AppDb,
  exerciseKey: string,
  sessions: readonly (readonly [date: string, weightKg: number, reps: number])[],
): string[] {
  const exerciseId = exId(db, exerciseKey);
  return sessions.map(([date, weightKg, reps]) => {
    const id = newId();
    const seId = newId();
    const start = fromDateKey(date);
    start.setHours(18);
    db.insert(workoutSessions)
      .values({
        id,
        date,
        startedAt: start,
        finishedAt: new Date(start.getTime() + 3_600_000),
        bodyweightKg: 80,
      })
      .run();
    db.insert(sessionExercises)
      .values({ id: seId, sessionId: id, exerciseId, sortOrder: 0, restSec: 120 })
      .run();
    db.insert(setEntries)
      .values({
        id: newId(),
        sessionExerciseId: seId,
        setIndex: 0,
        kind: 'working',
        weightKg,
        reps,
        durationSec: null,
        isCompleted: true,
        completedAt: start,
      })
      .run();
    return id;
  });
}

/** Bench press: a best on `bestDate`, then four flat weekly sessions → stagnant on 2.12.2026. */
export function seedStagnantBench(db: AppDb, bestDate = '2026-10-20') {
  return seedExerciseSessions(db, 'bench_press', [
    [bestDate, 110, 5],
    ['2026-11-10', 100, 5],
    ['2026-11-17', 100, 5],
    ['2026-11-24', 100, 5],
    ['2026-11-30', 100, 5],
  ]);
}
