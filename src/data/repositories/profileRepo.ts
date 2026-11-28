import { eq } from 'drizzle-orm';

import { toDateKey } from '@/domain/dates';

import { newId } from '../ids';
import { userProfile } from '../schema';
import type { AppDb, NewUserProfile, UserProfile } from '../types';
import { bodyRepo } from './bodyRepo';
import { settingsRepo, type Settings } from './settingsRepo';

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

export type OnboardingInput = {
  profile: ProfileInput;
  weightKg: number;
  weightUnit: Settings['weightUnit'];
};

/** Profile + first body measurement (today) + unit setting, all or nothing. */
function completeOnboarding(db: AppDb, input: OnboardingInput, now: Date = new Date()) {
  return db.transaction((tx) => {
    const profile = upsert(tx, input.profile, now);
    bodyRepo.upsertMeasurement(tx, { date: toDateKey(now), weightKg: input.weightKg }, now);
    settingsRepo.set(tx, 'weightUnit', input.weightUnit);
    return profile;
  });
}

export const profileRepo = { get, upsert, completeOnboarding, getQuery };
