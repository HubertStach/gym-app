import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '../db';
import {
  exerciseRepo,
  type ExerciseFilter,
  type ExerciseWithMuscles,
} from '../repositories/exerciseRepo';
import type { MuscleGroup } from '../types';
import { liveResult, type LiveResult } from './liveResult';

/** Live, filtered exercise catalog (re-renders on exercise or muscle changes). */
export function useExerciseList(filter: ExerciseFilter): LiveResult<ExerciseWithMuscles[]> {
  // Always load archived too, so toggling "show hidden" needs no new subscription.
  const ex = useLiveQuery(exerciseRepo.exercisesQuery(db, true));
  const ms = useLiveQuery(exerciseRepo.musclesQuery(db));
  return {
    // Cheap (< 500 exercises), so filtered on every render.
    data: exerciseRepo.buildList(ex.data, ms.data, filter),
    isLoading: (!ex.updatedAt || !ms.updatedAt) && !ex.error && !ms.error,
    error: ex.error ?? ms.error ?? null,
  };
}

export function useMuscleGroups(): LiveResult<MuscleGroup[]> {
  return liveResult(useLiveQuery(exerciseRepo.muscleGroupsQuery(db)), (rows) => rows);
}

/** One exercise with its muscles (archived included); data = null when not found. */
export function useExercise(id: string): LiveResult<ExerciseWithMuscles | null> {
  const ex = useLiveQuery(exerciseRepo.exerciseQuery(db, id), [id]);
  const ms = useLiveQuery(exerciseRepo.musclesQuery(db, [id]), [id]);
  return {
    data: exerciseRepo.buildList(ex.data, ms.data, { includeArchived: true })[0] ?? null,
    isLoading: (!ex.updatedAt || !ms.updatedAt) && !ex.error && !ms.error,
    error: ex.error ?? ms.error ?? null,
  };
}

/** Live usage flags: history locks the tracking type; any use blocks deletion. */
export function useExerciseUsage(id: string): { hasHistory: boolean; isUsed: boolean } {
  const history = useLiveQuery(exerciseRepo.historyQuery(db, id), [id]);
  const inPlan = useLiveQuery(exerciseRepo.inPlanQuery(db, id), [id]);
  const hasHistory = history.data.length > 0;
  return { hasHistory, isUsed: hasHistory || inPlan.data.length > 0 };
}
