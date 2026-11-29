import { getTableName, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';

import * as schema from '../schema';
import { runSeed } from '../seed/runSeed';
import type { AppDb } from '../types';

/** Parents before children: insert in this order, delete in reverse (FK order). */
const TABLES: readonly string[] = [
  schema.userProfile,
  schema.appSettings,
  schema.bodyMeasurements,
  schema.muscleGroups,
  schema.exercises,
  schema.exerciseMuscles,
  schema.workoutPlans,
  schema.planExercises,
  schema.scheduleRules,
  schema.scheduleEntries,
  schema.workoutSessions,
  schema.sessionExercises,
  schema.setEntries,
].map((t) => getTableName(t));

export const BACKUP_APP = 'gymapp';

/** Raw column values as stored by SQLite (ms timestamps, 0/1 booleans, JSON text). */
const cell = z.union([z.string(), z.number(), z.null()]);
const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  schemaVersion: z.int().nonnegative(),
  exportedAt: z.string(),
  data: z.record(z.string(), z.array(z.record(z.string(), cell))),
});
export type BackupFile = z.infer<typeof backupSchema>;

export class BackupInvalidError extends Error {
  constructor(reason: string) {
    super(`Invalid backup: ${reason}`);
    this.name = 'BackupInvalidError';
  }
}

/** Number of applied migrations — a backup restores only into the same schema. */
function schemaVersion(db: AppDb): number {
  const row = db.get<{ n: number }>(sql`select count(*) as n from __drizzle_migrations`);
  return row?.n ?? 0;
}

function columnsOf(db: AppDb, table: string): Set<string> {
  return new Set(
    db.all<{ name: string }>(sql`select name from pragma_table_info(${table})`).map((c) => c.name),
  );
}

/** Every row of every app table, as raw SQLite values (exact round trip). */
export function exportAll(db: AppDb, now: Date = new Date()): BackupFile {
  const data: BackupFile['data'] = {};
  for (const table of TABLES) {
    data[table] = db.all<Record<string, string | number | null>>(
      sql`select * from ${sql.identifier(table)} order by rowid`,
    );
  }
  return { app: BACKUP_APP, schemaVersion: schemaVersion(db), exportedAt: now.toISOString(), data };
}

/** JSON text → validated backup. Throws BackupInvalidError (nothing is written). */
export function parseBackup(text: string): BackupFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupInvalidError('not JSON');
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) throw new BackupInvalidError(parsed.error.issues[0]?.message ?? 'shape');
  return parsed.data;
}

/**
 * Replaces ALL data with the backup, in one transaction: any error (unknown table or
 * column, other schema version, FK violation) rolls back and leaves the DB untouched.
 */
export function importAll(db: AppDb, backup: BackupFile): void {
  if (backup.schemaVersion !== schemaVersion(db)) {
    throw new BackupInvalidError(`schema ${backup.schemaVersion} ≠ ${schemaVersion(db)}`);
  }
  const unknown = Object.keys(backup.data).filter((t) => !TABLES.includes(t));
  if (unknown.length) throw new BackupInvalidError(`unknown tables: ${unknown.join(', ')}`);

  try {
    db.transaction((tx) => {
      for (const table of [...TABLES].reverse()) tx.run(sql`delete from ${sql.identifier(table)}`);
      for (const table of TABLES) {
        const allowed = columnsOf(tx, table);
        for (const row of backup.data[table] ?? []) {
          const cols = Object.keys(row);
          const bad = cols.find((c) => !allowed.has(c));
          if (bad) throw new BackupInvalidError(`unknown column ${table}.${bad}`);
          if (!cols.length) continue;
          const values: SQL[] = cols.map((c) => sql`${row[c]}`);
          tx.run(
            sql`insert into ${sql.identifier(table)} (${sql.join(
              cols.map((c) => sql.identifier(c)),
              sql`, `,
            )}) values (${sql.join(values, sql`, `)})`,
          );
        }
      }
    });
  } catch (err) {
    // e.g. an FK violation — the transaction is rolled back; one error type for the UI
    throw err instanceof BackupInvalidError ? err : new BackupInvalidError(String(err));
  }
}

/** Deletes ALL user data and restores the built-in catalog (fresh install state). */
export function deleteAll(db: AppDb, now: Date = new Date()): void {
  db.transaction((tx) => {
    for (const table of [...TABLES].reverse()) tx.run(sql`delete from ${sql.identifier(table)}`);
    runSeed(tx, now);
  });
}

/** "gymapp-backup-2026-11-29.json" */
export const backupFileName = (dateKey: string) => `gymapp-backup-${dateKey}.json`;

export const backupService = { exportAll, parseBackup, importAll, deleteAll, backupFileName };
