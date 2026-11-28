import { and, eq, inArray, ne } from 'drizzle-orm';

import { normalizeForSearch } from '@/domain/text';

import { newId } from '../ids';
import {
  exerciseMuscles,
  exercises,
  muscleGroups,
  planExercises,
  sessionExercises,
} from '../schema';
import type { AppDb, Equipment, Exercise, MuscleRole } from '../types';
import { makeExerciseInputSchema, type ExerciseInput } from './exerciseInput';

export class ExerciseInUseError extends Error {
  constructor() {
    super('Exercise is used in plans or history');
    this.name = 'ExerciseInUseError';
  }
}
export class BuiltInExerciseError extends Error {
  constructor() {
    super('Built-in exercises cannot be edited or deleted');
    this.name = 'BuiltInExerciseError';
  }
}
export class TrackingTypeLockedError extends Error {
  constructor() {
    super('Tracking type cannot change for an exercise with history');
    this.name = 'TrackingTypeLockedError';
  }
}
export class ExerciseNotFoundError extends Error {
  constructor(id: string) {
    super(`Exercise not found: ${id}`);
    this.name = 'ExerciseNotFoundError';
  }
}

export type ExerciseMuscleInfo = { muscleGroupId: string; namePl: string; role: MuscleRole };
export type ExerciseWithMuscles = Exercise & { muscles: ExerciseMuscleInfo[] };

export type ExerciseFilter = {
  search?: string;
  /** Matches exercises that train any of these muscles (primary or secondary). */
  muscleIds?: readonly string[];
  /** Matches any of these. */
  equipment?: readonly Equipment[];
  includeArchived?: boolean;
};

function musclesByExercise(db: AppDb, exerciseIds?: string[]) {
  const rows = db
    .select({
      exerciseId: exerciseMuscles.exerciseId,
      muscleGroupId: exerciseMuscles.muscleGroupId,
      role: exerciseMuscles.role,
      namePl: muscleGroups.namePl,
      sortOrder: muscleGroups.sortOrder,
    })
    .from(exerciseMuscles)
    .innerJoin(muscleGroups, eq(muscleGroups.id, exerciseMuscles.muscleGroupId))
    .where(exerciseIds ? inArray(exerciseMuscles.exerciseId, exerciseIds) : undefined)
    .all()
    // primary first, then body order
    .sort((a, b) =>
      a.role === b.role ? a.sortOrder - b.sortOrder : a.role === 'primary' ? -1 : 1,
    );
  const map = new Map<string, ExerciseMuscleInfo[]>();
  for (const { exerciseId, muscleGroupId, role, namePl } of rows) {
    const list = map.get(exerciseId) ?? [];
    list.push({ muscleGroupId, role, namePl });
    map.set(exerciseId, list);
  }
  return map;
}

/**
 * Filtering runs in JS after loading (< 500 exercises). With a muscle filter, exercises where
 * a selected muscle is primary come first; otherwise alphabetical (Polish collation).
 */
function list(db: AppDb, filter: ExerciseFilter = {}): ExerciseWithMuscles[] {
  const rows = db
    .select()
    .from(exercises)
    .where(filter.includeArchived ? undefined : eq(exercises.isArchived, false))
    .all();
  const muscles = musclesByExercise(db);
  const q = normalizeForSearch(filter.search ?? '');
  const muscleIds = filter.muscleIds?.length ? new Set(filter.muscleIds) : null;
  const equipment = filter.equipment?.length ? new Set(filter.equipment) : null;

  const rank = (ms: ExerciseMuscleInfo[]) =>
    muscleIds && ms.some((m) => m.role === 'primary' && muscleIds.has(m.muscleGroupId)) ? 0 : 1;

  return rows
    .map((e) => ({ ...e, muscles: muscles.get(e.id) ?? [] }))
    .filter(
      (e) =>
        (!q || normalizeForSearch(e.name).includes(q)) &&
        (!equipment || equipment.has(e.equipment)) &&
        (!muscleIds || e.muscles.some((m) => muscleIds.has(m.muscleGroupId))),
    )
    .sort((a, b) => rank(a.muscles) - rank(b.muscles) || a.name.localeCompare(b.name, 'pl'));
}

function getWithMuscles(db: AppDb, id: string): ExerciseWithMuscles | null {
  const e = db.select().from(exercises).where(eq(exercises.id, id)).get();
  if (!e) return null;
  return { ...e, muscles: musclesByExercise(db, [id]).get(id) ?? [] };
}

/** Names of non-archived exercises other than `exceptId` (for the uniqueness rule). */
function takenNames(db: AppDb, exceptId?: string): string[] {
  return db
    .select({ name: exercises.name })
    .from(exercises)
    .where(and(eq(exercises.isArchived, false), exceptId ? ne(exercises.id, exceptId) : undefined))
    .all()
    .map((r) => r.name);
}

function replaceMuscles(db: AppDb, id: string, primary: string[], secondary: string[]) {
  db.delete(exerciseMuscles).where(eq(exerciseMuscles.exerciseId, id)).run();
  db.insert(exerciseMuscles)
    .values([
      ...primary.map((m) => ({ exerciseId: id, muscleGroupId: m, role: 'primary' as const })),
      ...secondary.map((m) => ({ exerciseId: id, muscleGroupId: m, role: 'secondary' as const })),
    ])
    .run();
}

/** Creates a custom exercise. Throws ZodError on invalid input. Returns the new id. */
function create(db: AppDb, input: ExerciseInput, now: Date = new Date()): string {
  return db.transaction((tx) => {
    const v = makeExerciseInputSchema(takenNames(tx)).parse(input);
    const id = newId();
    tx.insert(exercises)
      .values({
        id,
        name: v.name,
        trackingType: v.trackingType,
        equipment: v.equipment,
        notes: v.notes,
        isCustom: true,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    replaceMuscles(tx, id, v.primary, v.secondary);
    return id;
  });
}

/** Full edit of a custom exercise (muscles replaced). Built-ins: use updateNotes. */
function update(db: AppDb, id: string, input: ExerciseInput, now: Date = new Date()): void {
  db.transaction((tx) => {
    const current = tx.select().from(exercises).where(eq(exercises.id, id)).get();
    if (!current) throw new ExerciseNotFoundError(id);
    if (!current.isCustom) throw new BuiltInExerciseError();
    const v = makeExerciseInputSchema(takenNames(tx, id)).parse(input);
    if (v.trackingType !== current.trackingType && hasHistory(tx, id)) {
      throw new TrackingTypeLockedError();
    }
    tx.update(exercises)
      .set({
        name: v.name,
        trackingType: v.trackingType,
        equipment: v.equipment,
        notes: v.notes,
        updatedAt: now,
      })
      .where(eq(exercises.id, id))
      .run();
    replaceMuscles(tx, id, v.primary, v.secondary);
  });
}

/** Notes are editable on every exercise, built-in included. */
function updateNotes(db: AppDb, id: string, notes: string | null, now: Date = new Date()): void {
  db.update(exercises)
    .set({ notes: notes?.trim() || null, updatedAt: now })
    .where(eq(exercises.id, id))
    .run();
}

function setArchived(db: AppDb, id: string, isArchived: boolean, now: Date = new Date()): void {
  db.update(exercises).set({ isArchived, updatedAt: now }).where(eq(exercises.id, id)).run();
}

/** Logged in any workout session. */
function hasHistory(db: AppDb, id: string): boolean {
  return !!db
    .select({ id: sessionExercises.id })
    .from(sessionExercises)
    .where(eq(sessionExercises.exerciseId, id))
    .limit(1)
    .get();
}

/** In history or in any plan (plan_exercises has an FK without cascade). */
function isUsed(db: AppDb, id: string): boolean {
  return (
    hasHistory(db, id) ||
    !!db
      .select({ id: planExercises.id })
      .from(planExercises)
      .where(eq(planExercises.exerciseId, id))
      .limit(1)
      .get()
  );
}

/** Only unused custom exercises can be deleted; otherwise archive (hide) them. */
function remove(db: AppDb, id: string): void {
  db.transaction((tx) => {
    const current = tx.select().from(exercises).where(eq(exercises.id, id)).get();
    if (!current) throw new ExerciseNotFoundError(id);
    if (!current.isCustom) throw new BuiltInExerciseError();
    if (isUsed(tx, id)) throw new ExerciseInUseError();
    tx.delete(exercises).where(eq(exercises.id, id)).run(); // exercise_muscles cascade
  });
}

export const exerciseRepo = {
  list,
  getWithMuscles,
  takenNames,
  create,
  update,
  updateNotes,
  archive: (db: AppDb, id: string, now?: Date) => setArchived(db, id, true, now),
  unarchive: (db: AppDb, id: string, now?: Date) => setArchived(db, id, false, now),
  delete: remove,
  isUsed,
  hasHistory,
};
