import { and, asc, desc, eq, isNotNull, lt } from 'drizzle-orm';

import { detectNewRecords, type ExerciseSetHistory, type NewRecord } from '@/domain/records';
import { sessionSummary } from '@/domain/stats';

import { exercises, sessionExercises, setEntries, workoutSessions } from '../schema';
import type { AppDb } from '../types';
import { sessionRepo } from './sessionRepo';

/** Completed working sets of an exercise in finished sessions, oldest first. */
function exerciseHistory(db: AppDb, exerciseId: string): ExerciseSetHistory[] {
  return db
    .select({
      sessionId: workoutSessions.id,
      date: workoutSessions.date,
      trackingType: exercises.trackingType,
      bodyweightKg: workoutSessions.bodyweightKg,
      weightKg: setEntries.weightKg,
      reps: setEntries.reps,
      durationSec: setEntries.durationSec,
    })
    .from(setEntries)
    .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionExercises.sessionId))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(
      and(
        eq(sessionExercises.exerciseId, exerciseId),
        eq(setEntries.isCompleted, true),
        eq(setEntries.kind, 'working'),
        isNotNull(workoutSessions.finishedAt),
      ),
    )
    .orderBy(asc(workoutSessions.startedAt), asc(setEntries.setIndex))
    .all();
}

/**
 * All sets of finished sessions with their context, in session order (history list;
 * main table set_entries, so live hooks refresh on set edits).
 */
const finishedSetsQuery = (db: AppDb) =>
  db
    .select({
      sessionId: workoutSessions.id,
      date: workoutSessions.date,
      bodyweightKg: workoutSessions.bodyweightKg,
      exerciseId: sessionExercises.exerciseId,
      trackingType: exercises.trackingType,
      kind: setEntries.kind,
      isCompleted: setEntries.isCompleted,
      weightKg: setEntries.weightKg,
      reps: setEntries.reps,
      durationSec: setEntries.durationSec,
      distanceM: setEntries.distanceM,
    })
    .from(setEntries)
    .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionExercises.sessionId))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(isNotNull(workoutSessions.finishedAt))
    .orderBy(
      asc(workoutSessions.startedAt),
      asc(sessionExercises.sortOrder),
      asc(setEntries.setIndex),
    );
export type FinishedSetRow = ReturnType<ReturnType<typeof finishedSetsQuery>['all']>[number];

export type ExerciseNewRecords = { exerciseId: string; name: string; records: NewRecord[] };
export type SessionInsights = {
  newRecords: ExerciseNewRecords[];
  /** Volume of the previous finished session of the same plan; null if none. */
  previousVolumeKg: number | null;
};

/** New records per exercise (vs sessions started earlier) and the plan's previous volume. */
function sessionInsights(db: AppDb, sessionId: string): SessionInsights {
  const session = sessionRepo.getFull(db, sessionId);
  if (!session) return { newRecords: [], previousVolumeKg: null };
  const startedBefore = new Map(
    db
      .select({ id: workoutSessions.id, startedAt: workoutSessions.startedAt })
      .from(workoutSessions)
      .where(lt(workoutSessions.startedAt, session.startedAt))
      .all()
      .map((s) => [s.id, s.startedAt]),
  );

  const newRecords: ExerciseNewRecords[] = [];
  const seen = new Set<string>();
  for (const e of session.exercises) {
    if (seen.has(e.exerciseId)) continue;
    seen.add(e.exerciseId);
    const history = exerciseHistory(db, e.exerciseId);
    const records = detectNewRecords(
      history.filter((h) => startedBefore.has(h.sessionId)),
      history.filter((h) => h.sessionId === sessionId),
    );
    if (records.length)
      newRecords.push({ exerciseId: e.exerciseId, name: e.exercise.name, records });
  }

  let previousVolumeKg: number | null = null;
  if (session.planId) {
    const prev = db
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.planId, session.planId),
          isNotNull(workoutSessions.finishedAt),
          lt(workoutSessions.startedAt, session.startedAt),
        ),
      )
      .orderBy(desc(workoutSessions.startedAt))
      .limit(1)
      .get();
    const full = prev && sessionRepo.getFull(db, prev.id);
    if (full) {
      previousVolumeKg = sessionSummary(
        full,
        full.exercises.map((x) => ({ trackingType: x.exercise.trackingType, sets: x.sets })),
      ).totalVolumeKg;
    }
  }
  return { newRecords, previousVolumeKg };
}

export const statsRepo = { exerciseHistory, sessionInsights, finishedSetsQuery };
