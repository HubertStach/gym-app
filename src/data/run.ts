import { db } from './db';
import type { AppDb } from './types';

/** Calls a repository function with the app DB, so screens never import `db` (PLAN 0.2). */
export function runRepo<A extends unknown[], R>(fn: (db: AppDb, ...args: A) => R, ...args: A): R {
  return fn(db, ...args);
}
