import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import type { Suggestion } from '@/domain/progression';
import { sessionsWithNewRecords } from '@/domain/records';
import { isCountedSet, setVolumeKg } from '@/domain/stats';

import { db } from '../db';
import { sessionRepo, type LastPerformance, type SessionFull } from '../repositories/sessionRepo';
import { planRepo } from '../repositories/planRepo';
import { statsRepo, type FinishedSetRow, type SessionInsights } from '../repositories/statsRepo';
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
 * Progression suggestions per session exercise. Computed from finished sessions only, so not
 * live: recomputed when the session's exercise list changes (`exerciseKey`).
 */
export function useSessionSuggestions(
  sessionId: string,
  exerciseKey: string,
): ReadonlyMap<string, Suggestion> {
  return useMemo(
    () => sessionRepo.sessionSuggestions(db, sessionId),
    // exerciseKey is the change signal
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, exerciseKey],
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

export type HistoryItem = WorkoutSession & {
  planColor: string | null;
  durationSec: number;
  setCount: number;
  volumeKg: number;
  hasRecord: boolean;
};

/** Pure: finished sessions (newest first) with counted sets, volume and the PR flag. */
export function buildHistory(
  sessions: readonly WorkoutSession[],
  sets: readonly FinishedSetRow[],
  planColors: ReadonlyMap<string, string>,
): HistoryItem[] {
  const counted = sets.filter(isCountedSet);
  const records = sessionsWithNewRecords(counted);
  const stats = new Map<string, { n: number; v: number }>();
  for (const s of counted) {
    const cur = stats.get(s.sessionId) ?? { n: 0, v: 0 };
    stats.set(s.sessionId, {
      n: cur.n + 1,
      v: cur.v + setVolumeKg(s, s.trackingType, s.bodyweightKg),
    });
  }
  return sessions.map((s) => ({
    ...s,
    planColor: (s.planId && planColors.get(s.planId)) || null,
    durationSec: s.finishedAt
      ? Math.max(0, Math.round((s.finishedAt.getTime() - s.startedAt.getTime()) / 1000))
      : 0,
    setCount: stats.get(s.id)?.n ?? 0,
    volumeKg: stats.get(s.id)?.v ?? 0,
    hasRecord: records.has(s.id),
  }));
}

/** Live workout history (one subscription per table). */
export function useSessionHistory(): LiveResult<HistoryItem[]> {
  // shortcut: loads the whole history at once; paginate when it gets into thousands.
  const sessions = useLiveQuery(sessionRepo.historyQuery(db, 100_000));
  const sets = useLiveQuery(statsRepo.finishedSetsQuery(db));
  const plans = useLiveQuery(planRepo.plansQuery(db, true));
  const all = [sessions, sets, plans];
  const error = all.find((q) => q.error)?.error ?? null;
  const colors = useMemo(() => new Map(plans.data.map((p) => [p.id, p.color])), [plans.data]);
  const data = useMemo(
    () => buildHistory(sessions.data, sets.data, colors),
    [sessions.data, sets.data, colors],
  );
  return { data, isLoading: all.some((q) => !q.updatedAt) && !error, error };
}
