import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import type { DateKey } from '@/domain/dates';

import { db } from '../db';
import { analyticsRepo, type WorkingSetRow } from '../repositories/analyticsRepo';
import { exerciseRepo } from '../repositories/exerciseRepo';
import type { WorkoutSession } from '../types';
import { liveResult, type LiveResult } from './liveResult';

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
