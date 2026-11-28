import { eq } from 'drizzle-orm';

import { newId } from '../ids';
import { userProfile } from '../schema';
import type { AppDb, NewUserProfile, UserProfile } from '../types';

export type ProfileInput = Pick<NewUserProfile, 'name' | 'sex' | 'birthDate' | 'heightCm' | 'goal'>;

/** Single-row table: the first (only) profile. */
const getQuery = (db: AppDb) => db.select().from(userProfile).limit(1);

function get(db: AppDb): UserProfile | null {
  return getQuery(db).get() ?? null;
}

function upsert(db: AppDb, input: ProfileInput, now: Date = new Date()): UserProfile {
  return db.transaction((tx) => {
    const existing = get(tx);
    if (existing) {
      return tx
        .update(userProfile)
        .set({ ...input, updatedAt: now })
        .where(eq(userProfile.id, existing.id))
        .returning()
        .get();
    }
    return tx
      .insert(userProfile)
      .values({ id: newId(), ...input, createdAt: now, updatedAt: now })
      .returning()
      .get();
  });
}

export const profileRepo = { get, upsert, getQuery };
