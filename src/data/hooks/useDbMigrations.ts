import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import migrations from '../../../drizzle/migrations';
import { db } from '../db';

/** Runs pending Drizzle migrations; `success` once the DB is ready. */
export function useDbMigrations() {
  return useMigrations(db, migrations);
}
