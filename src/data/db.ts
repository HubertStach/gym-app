import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';
import type { AppDb } from './types';

// enableChangeListener is required for useLiveQuery to re-render on writes.
const expoDb = openDatabaseSync('gym.db', { enableChangeListener: true });
// SQLite has foreign keys off by default; must be set on every open.
expoDb.execSync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

export const db = drizzle(expoDb, { schema });

// Compile-time check: the app DB must satisfy the repositories' AppDb type.
export const appDb: AppDb = db;
