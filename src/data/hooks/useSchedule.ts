import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { toDateKey, type DateKey } from '@/domain/dates';

import { db } from '../db';
import { planRepo } from '../repositories/planRepo';
import { scheduleRepo, type ScheduleData } from '../repositories/scheduleRepo';
import { sessionRepo } from '../repositories/sessionRepo';
import type { ScheduleRule } from '../types';
import { liveResult, type LiveResult } from './liveResult';

export type { ScheduleData, ScheduledOccurrence } from '../repositories/scheduleRepo';

/** Live schedule for [from, to] (one subscription per table). */
export function useSchedule(fromKey: DateKey, toKey: DateKey): LiveResult<ScheduleData> {
  const rules = useLiveQuery(scheduleRepo.rulesQuery(db));
  const entries = useLiveQuery(scheduleRepo.entriesQuery(db, fromKey, toKey), [fromKey, toKey]);
  const sessions = useLiveQuery(sessionRepo.rangeQuery(db, fromKey, toKey), [fromKey, toKey]);
  const plans = useLiveQuery(planRepo.plansQuery(db, true));
  const all = [rules, entries, sessions, plans];
  const error = all.find((q) => q.error)?.error ?? null;
  const today = toDateKey(new Date());
  const data = useMemo(
    () =>
      scheduleRepo.buildSchedule(
        rules.data,
        entries.data,
        sessions.data,
        plans.data,
        fromKey,
        toKey,
        today,
      ),
    [rules.data, entries.data, sessions.data, plans.data, fromKey, toKey, today],
  );
  return { data, isLoading: all.some((q) => !q.updatedAt) && !error, error };
}

export function useScheduleRules(): LiveResult<ScheduleRule[]> {
  return liveResult(useLiveQuery(scheduleRepo.rulesQuery(db)), (rows) => rows);
}

/** data = null when the rule does not exist. */
export function useScheduleRule(id: string): LiveResult<ScheduleRule | null> {
  return liveResult(useLiveQuery(scheduleRepo.ruleQuery(db, id), [id]), (rows) => rows[0] ?? null);
}
