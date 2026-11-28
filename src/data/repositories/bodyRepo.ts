import { and, asc, desc, eq, gte, isNotNull, lte } from 'drizzle-orm';

import { fromDateKey, type DateKey } from '@/domain/dates';

import { newId } from '../ids';
import { bodyMeasurements } from '../schema';
import type { AppDb, BodyMeasurement } from '../types';

export const MEASUREMENT_FIELDS = [
  'weightKg',
  'bodyFatPct',
  'waistCm',
  'chestCm',
  'hipsCm',
  'armCm',
  'thighCm',
] as const;
export type MeasurementField = (typeof MEASUREMENT_FIELDS)[number];

export type MeasurementInput = { date: DateKey; note?: string | null } & Partial<
  Record<MeasurementField, number | null>
>;

export class EmptyMeasurementError extends Error {
  constructor() {
    super('Measurement needs at least one value');
    this.name = 'EmptyMeasurementError';
  }
}

/**
 * One entry per date: replaces all values of that day's entry (omitted fields become null,
 * so an edit form can clear a field). Requires at least one measured value.
 */
function upsertMeasurement(
  db: AppDb,
  input: MeasurementInput,
  now: Date = new Date(),
): BodyMeasurement {
  fromDateKey(input.date); // throws on a malformed date key
  // NaN/Infinity count as "no value" (SQLite would silently store NULL).
  const finiteOrNull = (v: number | null | undefined) => (Number.isFinite(v) ? v! : null);
  const values = Object.fromEntries(
    MEASUREMENT_FIELDS.map((f) => [f, finiteOrNull(input[f])]),
  ) as Record<MeasurementField, number | null>;
  if (MEASUREMENT_FIELDS.every((f) => values[f] === null)) throw new EmptyMeasurementError();
  const row = { ...values, note: input.note ?? null };
  return db
    .insert(bodyMeasurements)
    .values({ id: newId(), date: input.date, ...row, createdAt: now })
    .onConflictDoUpdate({ target: bodyMeasurements.date, set: row })
    .returning()
    .get();
}

function remove(db: AppDb, id: string): void {
  db.delete(bodyMeasurements).where(eq(bodyMeasurements.id, id)).run();
}

const getByDateQuery = (db: AppDb, date: DateKey) =>
  db.select().from(bodyMeasurements).where(eq(bodyMeasurements.date, date)).limit(1);

/** Inclusive range, oldest first. */
const listRangeQuery = (db: AppDb, from: DateKey, to: DateKey) =>
  db
    .select()
    .from(bodyMeasurements)
    .where(and(gte(bodyMeasurements.date, from), lte(bodyMeasurements.date, to)))
    .orderBy(asc(bodyMeasurements.date));

const latestQuery = (db: AppDb) =>
  db.select().from(bodyMeasurements).orderBy(desc(bodyMeasurements.date)).limit(1);

/** Newest entry that has a weight (entries may hold only circumferences). */
const latestWeightQuery = (db: AppDb) =>
  db
    .select()
    .from(bodyMeasurements)
    .where(isNotNull(bodyMeasurements.weightKg))
    .orderBy(desc(bodyMeasurements.date))
    .limit(1);

/** All entries, newest first (history list). */
const listAllQuery = (db: AppDb) =>
  db.select().from(bodyMeasurements).orderBy(desc(bodyMeasurements.date));

export const bodyRepo = {
  upsertMeasurement,
  delete: remove,
  getByDate: (db: AppDb, date: DateKey): BodyMeasurement | null =>
    getByDateQuery(db, date).get() ?? null,
  listRange: (db: AppDb, from: DateKey, to: DateKey): BodyMeasurement[] =>
    listRangeQuery(db, from, to).all(),
  latest: (db: AppDb): BodyMeasurement | null => latestQuery(db).get() ?? null,
  latestWeight: (db: AppDb): BodyMeasurement | null => latestWeightQuery(db).get() ?? null,
  listAll: (db: AppDb): BodyMeasurement[] => listAllQuery(db).all(),
  getByDateQuery,
  listRangeQuery,
  latestQuery,
  latestWeightQuery,
  listAllQuery,
};
