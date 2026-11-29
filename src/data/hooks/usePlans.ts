import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '../db';
import { exerciseRepo } from '../repositories/exerciseRepo';
import { planRepo, type PlanSummary } from '../repositories/planRepo';
import type { LiveResult } from './liveResult';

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
