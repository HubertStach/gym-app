import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '../db';
import { sessionRepo, type LastPerformance, type SessionFull } from '../repositories/sessionRepo';
import { statsRepo, type SessionInsights } from '../repositories/statsRepo';
import type { WorkoutSession } from '../types';
import { liveResult, type LiveResult } from './liveResult';

/** The unfinished session, if any (live). */
export function useActiveSessionRow(): LiveResult<WorkoutSession | null> {
  return liveResult(useLiveQuery(sessionRepo.activeQuery(db)), (rows) => rows[0] ?? null);
}

/**
 * Live session with exercises and sets; data = null when it does not exist.
 * One subscription per table (useLiveQuery only watches the query's main table).
 */
export function useSessionFull(id: string): LiveResult<SessionFull | null> {
  const s = useLiveQuery(sessionRepo.sessionQuery(db, id), [id]);
  const ex = useLiveQuery(sessionRepo.sessionExercisesQuery(db, id), [id]);
  const sets = useLiveQuery(sessionRepo.sessionSetsQuery(db, id), [id]);
  const all = [s, ex, sets];
  const error = all.find((q) => q.error)?.error ?? null;
  const row = s.data[0];
  return {
    data: row ? sessionRepo.buildFull(row, ex.data, sets.data) : null,
    isLoading: all.some((q) => !q.updatedAt) && !error,
    error,
  };
}

/**
 * Last performance per exercise, excluding this session. Not live: history does not
 * change while a workout is being logged; re-read when the exercise list changes.
 */
export function useLastPerformances(
  exerciseIds: readonly string[],
  excludeSessionId: string,
): Map<string, LastPerformance | null> {
  const key = exerciseIds.join(',');
  return useMemo(
    () =>
      new Map(
        key
          .split(',')
          .filter(Boolean)
          .map((id) => [id, sessionRepo.getLastPerformance(db, id, excludeSessionId)]),
      ),
    [key, excludeSessionId],
  );
}

/**
 * New records and previous plan volume for a session. Recomputed when its sets change
 * (`version` = any value that changes with them), not live on other sessions.
 */
export function useSessionInsights(sessionId: string, version: string): SessionInsights {
  return useMemo(
    () => statsRepo.sessionInsights(db, sessionId),
    // version is the change signal
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, version],
  );
}
