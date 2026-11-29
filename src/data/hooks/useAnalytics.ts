import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import type { ExerciseSession } from '@/domain/analytics';
import { toDateKey, type DateKey } from '@/domain/dates';
import { findStagnant, isSnoozed, type StagnantExercise } from '@/domain/stagnation';

import { db } from '../db';
import { analyticsRepo, type WorkingSetRow } from '../repositories/analyticsRepo';
import { exerciseRepo } from '../repositories/exerciseRepo';
import type { WorkoutSession } from '../types';
import { liveResult, type LiveResult } from './liveResult';
import { useSetting } from './useSetting';

/** Completed working sets of finished sessions in [from, to] (optionally one exercise). */
export function useWorkingSets(
  from: DateKey,
  to: DateKey,
  exerciseId?: string,
): LiveResult<WorkingSetRow[]> {
  return liveResult(
    useLiveQuery(analyticsRepo.workingSetsQuery(db, from, to, exerciseId), [from, to, exerciseId]),
    (rows) => rows,
  );
}

/** Finished sessions in [from, to]. */
export function useFinishedSessions(from: DateKey, to: DateKey): LiveResult<WorkoutSession[]> {
  return liveResult(useLiveQuery(analyticsRepo.sessionsQuery(db, from, to), [from, to]), (r) => r);
}

/** Exercise ↔ muscle rows (role) for set counts per muscle. */
export function useExerciseMuscles() {
  return liveResult(useLiveQuery(exerciseRepo.musclesQuery(db)), (rows) => rows);
}

/** Live per-session history of one exercise (completed working sets), oldest first. */
export function useExerciseHistory(exerciseId: string): LiveResult<ExerciseSession[]> {
  const rows = useWorkingSets('0000-01-01', '9999-12-31', exerciseId);
  const data = useMemo(
    () => analyticsRepo.groupByExercise(rows.data).get(exerciseId) ?? [],
    [rows.data, exerciseId],
  );
  return { ...rows, data };
}

/**
 * Exercises with no progress for weeks. `all` = every stagnant exercise (chips, advice);
 * `visible` = those not snoozed on the Today screen, longest-stuck first.
 */
export function useStagnation(): {
  all: StagnantExercise[];
  visible: StagnantExercise[];
  isLoading: boolean;
} {
  const rows = useWorkingSets('0000-01-01', '9999-12-31');
  const dismissed = useSetting('stagnationDismissed', {});
  return useMemo(() => {
    const names = new Map(rows.data.map((r) => [r.exerciseId, r.exerciseName]));
    const histories = new Map(
      [...analyticsRepo.groupByExercise(rows.data)].map(([id, sessions]) => [
        id,
        { name: names.get(id) ?? '', sessions },
      ]),
    );
    const all = findStagnant(histories, toDateKey(new Date()));
    const today = toDateKey(new Date());
    return {
      all,
      visible: all.filter((x) => !isSnoozed(dismissed[x.exerciseId], today)),
      isLoading: rows.isLoading,
    };
  }, [rows.data, rows.isLoading, dismissed]);
}
