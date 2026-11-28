import { eq } from 'drizzle-orm';

import { newId } from '../ids';
import { appSettings, exerciseMuscles, exercises, muscleGroups } from '../schema';
import type { AppDb } from '../types';
import { seedExercises } from './exercises';
import { seedMuscleGroups } from './muscleGroups';

/** Bump to (re)apply seed data on existing installs. */
export const SEED_VERSION = 1;

/**
 * Idempotent: skips when app_settings.seedVersion ≥ SEED_VERSION; otherwise upserts
 * muscle groups and built-in exercises by seedKey, preserving the user's isArchived/notes.
 */
export function runSeed(db: AppDb, now: Date = new Date()): void {
  db.transaction((tx) => {
    const row = tx.select().from(appSettings).where(eq(appSettings.key, 'seedVersion')).get();
    if (row && Number(JSON.parse(row.value)) >= SEED_VERSION) return;

    for (const g of seedMuscleGroups) {
      tx.insert(muscleGroups)
        .values(g)
        .onConflictDoUpdate({
          target: muscleGroups.id,
          set: { namePl: g.namePl, region: g.region, sortOrder: g.sortOrder },
        })
        .run();
    }

    for (const e of seedExercises) {
      const existing = tx
        .select({ id: exercises.id })
        .from(exercises)
        .where(eq(exercises.seedKey, e.seedKey))
        .get();
      const fields = { name: e.name, trackingType: e.trackingType, equipment: e.equipment };
      let id: string;
      if (existing) {
        id = existing.id;
        tx.update(exercises)
          .set({ ...fields, updatedAt: now })
          .where(eq(exercises.id, id))
          .run();
        tx.delete(exerciseMuscles).where(eq(exerciseMuscles.exerciseId, id)).run();
      } else {
        id = newId();
        tx.insert(exercises)
          .values({ id, seedKey: e.seedKey, ...fields, createdAt: now, updatedAt: now })
          .run();
      }
      tx.insert(exerciseMuscles)
        .values([
          ...e.primary.map((m) => ({ exerciseId: id, muscleGroupId: m, role: 'primary' as const })),
          ...e.secondary.map((m) => ({
            exerciseId: id,
            muscleGroupId: m,
            role: 'secondary' as const,
          })),
        ])
        .run();
    }

    tx.insert(appSettings)
      .values({ key: 'seedVersion', value: JSON.stringify(SEED_VERSION) })
      .onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(SEED_VERSION) } })
      .run();
  });
}
