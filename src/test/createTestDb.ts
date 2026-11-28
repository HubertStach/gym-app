import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '@/data/schema';
import { runSeed } from '@/data/seed/runSeed';
import type { AppDb } from '@/data/types';

const MIGRATIONS = path.join(__dirname, '../../drizzle');

/** Fresh in-memory DB with FK enforcement, all migrations from drizzle/ and (by default) the seed. */
export function createTestDb({ seed = true }: { seed?: boolean } = {}): AppDb {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS });
  if (seed) runSeed(db, new Date(2026, 0, 1));
  return db;
}
