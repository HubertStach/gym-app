import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { setsPerMuscle } from '@/domain/muscleVolume';

import { db } from '../db';
import { exerciseRepo } from '../repositories/exerciseRepo';
import { planRepo, type PlanSummary, type PlanWithExercises } from '../repositories/planRepo';
import type { Exercise, PlanExercise } from '../types';
import { liveResult, type LiveResult } from './liveResult';

/**
 * Live plan list with counts, primary muscles and last done date. One subscription per
 * table, because useLiveQuery only re-runs on changes of the query's main table.
 */
export function usePlanList({ includeArchived = false } = {}): LiveResult<PlanSummary[]> {
  const plans = useLiveQuery(planRepo.plansQuery(db, true));
  const refs = useLiveQuery(planRepo.planExerciseRefsQuery(db));
  const muscles = useLiveQuery(exerciseRepo.musclesQuery(db));
  const last = useLiveQuery(planRepo.lastDoneQuery(db));
  const all = [plans, refs, muscles, last];
  const error = all.find((q) => q.error)?.error ?? null;
  return {
    data: planRepo.buildPlanList(
      includeArchived ? plans.data : plans.data.filter((p) => !p.isArchived),
      refs.data,
      muscles.data,
      last.data,
    ),
    isLoading: all.some((q) => !q.updatedAt) && !error,
    error,
  };
}

export type MuscleSets = { muscleGroupId: string; namePl: string; sets: number };
export type PlanEditorData = PlanWithExercises & { muscleSets: MuscleSets[] };

/**
 * Live plan with its exercises (sorted) and working sets per muscle for one execution.
 * data = null when the plan does not exist.
 */
export function usePlan(id: string): LiveResult<PlanEditorData | null> {
  const plan = useLiveQuery(planRepo.planQuery(db, id), [id]);
  const pes = useLiveQuery(planRepo.planExercisesQuery(db, id), [id]);
  const muscles = useLiveQuery(exerciseRepo.musclesQuery(db));
  const all = [plan, pes, muscles];
  const error = all.find((q) => q.error)?.error ?? null;
  const p = plan.data[0];
  let data: PlanEditorData | null = null;
  if (p) {
    const exercises = pes.data.map(({ pe, exercise }) => ({ ...pe, exercise }));
    const counts = setsPerMuscle(
      exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.targetSets })),
      muscles.data,
    );
    const meta = new Map(muscles.data.map((m) => [m.muscleGroupId, m]));
    const muscleSets = [...counts]
      .map(([muscleGroupId, sets]) => ({ ...meta.get(muscleGroupId)!, sets }))
      .sort((a, b) => b.sets - a.sets || a.sortOrder - b.sortOrder)
      .map(({ muscleGroupId, namePl, sets }) => ({ muscleGroupId, namePl, sets }));
    data = { ...p, exercises, muscleSets };
  }
  return { data, isLoading: all.some((q) => !q.updatedAt) && !error, error };
}

export type PlanExerciseDetail = PlanExercise & { exercise: Exercise };

/** Live plan exercise with its exercise; data = null when it does not exist. */
export function usePlanExercise(id: string): LiveResult<PlanExerciseDetail | null> {
  return liveResult(useLiveQuery(planRepo.planExerciseDetailQuery(db, id), [id]), (rows) =>
    rows[0] ? { ...rows[0].pe, exercise: rows[0].exercise } : null,
  );
}
