import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

// enableChangeListener is required for useLiveQuery to re-render on writes.
const expoDb = openDatabaseSync('gym.db', { enableChangeListener: true });
// SQLite has foreign keys off by default; must be set on every open.
expoDb.execSync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

// Schema is attached in T1.2.
export const db = drizzle(expoDb);
