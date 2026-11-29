import { and, asc, eq, gte, isNotNull, lte } from 'drizzle-orm';

import type { ExerciseSession } from '@/domain/analytics';
import type { DateKey } from '@/domain/dates';

import { exercises, sessionExercises, setEntries, workoutSessions } from '../schema';
import type { AppDb, TrackingType, WorkoutSession } from '../types';

// Analytics reads raw rows here; all aggregation happens in src/domain (PLAN T7.1).

const FAR_PAST = '0000-01-01';
const FAR_FUTURE = '9999-12-31';

/**
 * Completed working sets of finished sessions with dates in [from, to], in session
 * order. Main table set_entries (live hooks refresh on set edits).
 */
const workingSetsQuery = (
  db: AppDb,
  from: DateKey = FAR_PAST,
  to: DateKey = FAR_FUTURE,
  exerciseId?: string,
) =>
  db
    .select({
      sessionId: workoutSessions.id,
      date: workoutSessions.date,
      bodyweightKg: workoutSessions.bodyweightKg,
      exerciseId: sessionExercises.exerciseId,
      exerciseName: exercises.name,
      trackingType: exercises.trackingType,
      weightKg: setEntries.weightKg,
      reps: setEntries.reps,
      durationSec: setEntries.durationSec,
      distanceM: setEntries.distanceM,
    })
    .from(setEntries)
    .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionExercises.sessionId))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(
      and(
        isNotNull(workoutSessions.finishedAt),
        eq(setEntries.isCompleted, true),
        eq(setEntries.kind, 'working'),
        gte(workoutSessions.date, from),
        lte(workoutSessions.date, to),
        exerciseId ? eq(sessionExercises.exerciseId, exerciseId) : undefined,
      ),
    )
    .orderBy(
      asc(workoutSessions.startedAt),
      asc(sessionExercises.sortOrder),
      asc(setEntries.setIndex),
    );

export type WorkingSetRow = {
  sessionId: string;
  date: DateKey;
  bodyweightKg: number | null;
  exerciseId: string;
  exerciseName: string;
  trackingType: TrackingType;
  weightKg: number | null;
  reps: number | null;
  durationSec: number | null;
  distanceM: number | null;
};

/** Pure: rows (session order) → per exercise, per session history, oldest first. */
function groupByExercise(rows: readonly WorkingSetRow[]): Map<string, ExerciseSession[]> {
  const out = new Map<string, ExerciseSession[]>();
  for (const r of rows) {
    const list = out.get(r.exerciseId) ?? [];
    let last = list[list.length - 1];
    if (!last || last.sessionId !== r.sessionId) {
      last = {
        sessionId: r.sessionId,
        date: r.date,
        bodyweightKg: r.bodyweightKg,
        trackingType: r.trackingType,
        sets: [],
      };
      list.push(last);
      out.set(r.exerciseId, list);
    }
    (last.sets as ExerciseSession['sets'][number][]).push({
      weightKg: r.weightKg,
      reps: r.reps,
      durationSec: r.durationSec,
      distanceM: r.distanceM,
    });
  }
  return out;
}

export type PerformedExercise = {
  exerciseId: string;
  name: string;
  trackingType: TrackingType;
  sessionCount: number;
};

/** Pure: exercises with completed sets in the rows, most frequent first. */
function performedExercises(rows: readonly WorkingSetRow[]): PerformedExercise[] {
  const byId = new Map<string, PerformedExercise & { sessions: Set<string> }>();
  for (const r of rows) {
    const e = byId.get(r.exerciseId) ?? {
      exerciseId: r.exerciseId,
      name: r.exerciseName,
      trackingType: r.trackingType,
      sessionCount: 0,
      sessions: new Set<string>(),
    };
    e.sessions.add(r.sessionId);
    e.sessionCount = e.sessions.size;
    byId.set(r.exerciseId, e);
  }
  return [...byId.values()]
    .map(({ sessions: _, ...e }) => e)
    .sort((a, b) => b.sessionCount - a.sessionCount || a.name.localeCompare(b.name, 'pl'));
}

/** Finished sessions with dates in [from, to], oldest first. */
const sessionsQuery = (db: AppDb, from: DateKey = FAR_PAST, to: DateKey = FAR_FUTURE) =>
  db
    .select()
    .from(workoutSessions)
    .where(
      and(
        isNotNull(workoutSessions.finishedAt),
        gte(workoutSessions.date, from),
        lte(workoutSessions.date, to),
      ),
    )
    .orderBy(asc(workoutSessions.startedAt));

export const analyticsRepo = {
  workingSetsQuery,
  sessionsQuery,
  groupByExercise,
  performedExercises,
  allWorkingSetsInRange: (db: AppDb, from: DateKey, to: DateKey): WorkingSetRow[] =>
    workingSetsQuery(db, from, to).all(),
  exerciseHistory: (db: AppDb, exerciseId: string, fromKey?: DateKey): ExerciseSession[] =>
    groupByExercise(workingSetsQuery(db, fromKey, FAR_FUTURE, exerciseId).all()).get(exerciseId) ??
    [],
  exercisesPerformedInRange: (db: AppDb, from: DateKey, to: DateKey): PerformedExercise[] =>
    performedExercises(workingSetsQuery(db, from, to).all()),
  sessionsInRange: (db: AppDb, from: DateKey, to: DateKey): WorkoutSession[] =>
    sessionsQuery(db, from, to).all(),
};
