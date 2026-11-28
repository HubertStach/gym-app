import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import type { DateKey } from '@/domain/dates';

import { db } from '../db';
import { bodyRepo } from '../repositories/bodyRepo';
import type { BodyMeasurement } from '../types';
import { liveResult, type LiveResult } from './liveResult';

export function useLatestMeasurement(): LiveResult<BodyMeasurement | null> {
  return liveResult(useLiveQuery(bodyRepo.latestQuery(db)), (rows) => rows[0] ?? null);
}

/** Inclusive range, oldest first. */
export function useMeasurements(range: {
  from: DateKey;
  to: DateKey;
}): LiveResult<BodyMeasurement[]> {
  const q = useLiveQuery(bodyRepo.listRangeQuery(db, range.from, range.to), [range.from, range.to]);
  return liveResult(q, (rows) => rows);
}

export function useMeasurementByDate(date: DateKey): LiveResult<BodyMeasurement | null> {
  const q = useLiveQuery(bodyRepo.getByDateQuery(db, date), [date]);
  return liveResult(q, (rows) => rows[0] ?? null);
}

/** Newest entry with a weight (for BMI); null if none. */
export function useLatestWeight(): LiveResult<BodyMeasurement | null> {
  return liveResult(useLiveQuery(bodyRepo.latestWeightQuery(db)), (rows) => rows[0] ?? null);
}

/** All entries, newest first. */
export function useAllMeasurements(): LiveResult<BodyMeasurement[]> {
  return liveResult(useLiveQuery(bodyRepo.listAllQuery(db)), (rows) => rows);
}
