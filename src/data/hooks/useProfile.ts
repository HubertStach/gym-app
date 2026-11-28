import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '../db';
import { profileRepo } from '../repositories/profileRepo';
import type { UserProfile } from '../types';
import { liveResult, type LiveResult } from './liveResult';

/** data = null when no profile exists (after loading). */
export function useProfile(): LiveResult<UserProfile | null> {
  return liveResult(useLiveQuery(profileRepo.getQuery(db)), (rows) => rows[0] ?? null);
}
