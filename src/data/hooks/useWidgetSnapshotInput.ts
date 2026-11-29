import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { addDaysKey, type DateKey } from '@/domain/dates';
import { sessionSummary } from '@/domain/stats';
import type { SnapshotInput } from '@/domain/widgetSnapshot';

import { db } from '../db';
import { sessionRepo } from '../repositories/sessionRepo';
import { useActiveSessionRow, useSessionFull } from './useSession';
import { useSchedule } from './useSchedule';

/**
 * Live input for the widget snapshot: this week + the next 6 days, progress of the active
 * session and the last finished workout (two tiny queries, not the whole history).
 */
export function useWidgetSnapshotInput(
  todayKey: DateKey,
  weekStart: DateKey,
): { data: SnapshotInput; isLoading: boolean } {
  const from = weekStart < todayKey ? weekStart : todayKey;
  const schedule = useSchedule(from, addDaysKey(todayKey, 6));
  const activeRow = useActiveSessionRow();
  const active = useSessionFull(activeRow.data?.id ?? '');
  const lastRow = useLiveQuery(sessionRepo.historyQuery(db, 1));
  const last = useSessionFull(lastRow.data[0]?.id ?? '');

  const data = useMemo<SnapshotInput>(() => {
    const working = active.data
      ? active.data.exercises.flatMap((e) => e.sets.filter((s) => s.kind === 'working'))
      : [];
    const lastSession = last.data;
    return {
      todayKey,
      weekStart,
      occurrences: schedule.data.occurrences,
      activeSession:
        activeRow.data && active.data
          ? {
              planName: active.data.planNameSnapshot,
              startedAt: active.data.startedAt.getTime(),
              doneSets: working.filter((s) => s.isCompleted).length,
              totalSets: working.length,
            }
          : null,
      lastWorkout: lastSession
        ? {
            date: lastSession.date,
            planName: lastSession.planNameSnapshot,
            volumeKg: sessionSummary(
              lastSession,
              lastSession.exercises.map((e) => ({
                trackingType: e.exercise.trackingType,
                sets: e.sets,
              })),
            ).totalVolumeKg,
          }
        : null,
    };
  }, [todayKey, weekStart, schedule.data, activeRow.data, active.data, last.data]);

  return { data, isLoading: schedule.isLoading || activeRow.isLoading };
}
