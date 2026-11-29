import { and, asc, desc, eq, gt, inArray, isNotNull, lt, max } from 'drizzle-orm';

import { normalizeSupersetGroups } from '@/domain/superset';
import { pl } from '@/i18n/pl';

import { newId } from '../ids';
import { exercises, planExercises, scheduleRules, workoutPlans, workoutSessions } from '../schema';
import type {
  AppDb,
  Exercise,
  MuscleRole,
  PlanExercise,
  TrackingType,
  WorkoutPlan,
} from '../types';
import {
  planExerciseTargetsSchema,
  planInputSchema,
  type PlanExerciseTargets,
  type PlanInput,
} from './planInput';
import { exerciseRepo } from './exerciseRepo';
import { DEFAULT_REST_SEC, settingsRepo } from './settingsRepo';

export class SupersetSelectionError extends Error {
  constructor() {
    super('Superset needs at least 2 neighbouring exercises of one plan');
    this.name = 'SupersetSelectionError';
  }
}

export class PlanNotFoundError extends Error {
  constructor(id: string) {
    super(`Plan not found: ${id}`);
    this.name = 'PlanNotFoundError';
  }
}

export type PlanMuscle = { muscleGroupId: string; namePl: string };
export type PlanSummary = WorkoutPlan & {
  exerciseCount: number;
  primaryMuscles: PlanMuscle[];
  /** Date key of the last finished session of this plan. */
  lastDoneDate: string | null;
};
export type PlanExerciseWithExercise = PlanExercise & { exercise: Exercise };
export type PlanWithExercises = WorkoutPlan & { exercises: PlanExerciseWithExercise[] };
export type PlanExercisePatch = Partial<PlanExerciseTargets>;

const plansQuery = (db: AppDb, includeArchived = false) =>
  db
    .select()
    .from(workoutPlans)
    .where(includeArchived ? undefined : eq(workoutPlans.isArchived, false))
    .orderBy(asc(workoutPlans.sortOrder));

/** Plan exercise ids (for counts/muscles); separate from muscles so live hooks see each table. */
const planExerciseRefsQuery = (db: AppDb) =>
  db
    .select({
      id: planExercises.id,
      planId: planExercises.planId,
      exerciseId: planExercises.exerciseId,
    })
    .from(planExercises);

/** Date of the last finished session per plan. */
const lastDoneQuery = (db: AppDb) =>
  db
    .select({ planId: workoutSessions.planId, date: max(workoutSessions.date) })
    .from(workoutSessions)
    .where(and(isNotNull(workoutSessions.planId), isNotNull(workoutSessions.finishedAt)))
    .groupBy(workoutSessions.planId);

type PlanExerciseRef = { id: string; planId: string; exerciseId: string };
type MuscleRow = {
  exerciseId: string;
  muscleGroupId: string;
  namePl: string;
  role: MuscleRole;
  sortOrder: number;
};

/**
 * Pure: attaches exercise count, distinct primary muscles (body order) and last done
 * date — shared with the live hook.
 */
function buildPlanList(
  plans: readonly WorkoutPlan[],
  refs: readonly PlanExerciseRef[],
  muscleRows: readonly MuscleRow[],
  lastDone: readonly { planId: string | null; date: string | null }[] = [],
): PlanSummary[] {
  const primaries = new Map<string, MuscleRow[]>();
  for (const m of muscleRows) {
    if (m.role !== 'primary') continue;
    primaries.set(m.exerciseId, [...(primaries.get(m.exerciseId) ?? []), m]);
  }
  const lastByPlan = new Map(lastDone.map((r) => [r.planId, r.date]));
  return plans.map((plan) => {
    const own = refs.filter((r) => r.planId === plan.id);
    const muscles = new Map<string, MuscleRow>();
    for (const r of own)
      for (const m of primaries.get(r.exerciseId) ?? []) muscles.set(m.muscleGroupId, m);
    return {
      ...plan,
      exerciseCount: own.length,
      primaryMuscles: [...muscles.values()]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(({ muscleGroupId, namePl }) => ({ muscleGroupId, namePl })),
      lastDoneDate: lastByPlan.get(plan.id) ?? null,
    };
  });
}

function list(db: AppDb, { includeArchived = false } = {}): PlanSummary[] {
  return buildPlanList(
    plansQuery(db, includeArchived).all(),
    planExerciseRefsQuery(db).all(),
    exerciseRepo.musclesQuery(db).all(),
    lastDoneQuery(db).all(),
  );
}

const planQuery = (db: AppDb, id: string) =>
  db.select().from(workoutPlans).where(eq(workoutPlans.id, id)).limit(1);

const planExercisesQuery = (db: AppDb, planId: string) =>
  db
    .select({ pe: planExercises, exercise: exercises })
    .from(planExercises)
    .innerJoin(exercises, eq(exercises.id, planExercises.exerciseId))
    .where(eq(planExercises.planId, planId))
    .orderBy(asc(planExercises.sortOrder));

/** One plan exercise with its exercise (config sheet). */
const planExerciseDetailQuery = (db: AppDb, id: string) =>
  db
    .select({ pe: planExercises, exercise: exercises })
    .from(planExercises)
    .innerJoin(exercises, eq(exercises.id, planExercises.exerciseId))
    .where(eq(planExercises.id, id))
    .limit(1);

function get(db: AppDb, id: string): PlanWithExercises | null {
  const plan = planQuery(db, id).get();
  if (!plan) return null;
  return {
    ...plan,
    exercises: planExercisesQuery(db, id)
      .all()
      .map(({ pe, exercise }) => ({ ...pe, exercise })),
  };
}

const nextPlanOrder = (db: AppDb) =>
  (db
    .select({ m: max(workoutPlans.sortOrder) })
    .from(workoutPlans)
    .get()?.m ?? -1) + 1;

/** Throws ZodError on invalid input. Returns the new id. New plans go last. */
function create(db: AppDb, input: PlanInput, now: Date = new Date()): string {
  const v = planInputSchema.parse(input);
  const id = newId();
  db.insert(workoutPlans)
    .values({ id, ...v, sortOrder: nextPlanOrder(db), createdAt: now, updatedAt: now })
    .run();
  return id;
}

function update(db: AppDb, id: string, patch: Partial<PlanInput>, now: Date = new Date()): void {
  db.transaction((tx) => {
    const current = planQuery(tx, id).get();
    if (!current) throw new PlanNotFoundError(id);
    const v = planInputSchema.parse({ ...current, ...patch });
    tx.update(workoutPlans)
      .set({ ...v, updatedAt: now })
      .where(eq(workoutPlans.id, id))
      .run();
  });
}

const touch = (db: AppDb, planId: string, now: Date) =>
  db.update(workoutPlans).set({ updatedAt: now }).where(eq(workoutPlans.id, planId)).run();

/** Copies the plan with its exercises (new ids), named „… (kopia)”, placed last. */
function duplicate(db: AppDb, id: string, now: Date = new Date()): string {
  return db.transaction((tx) => {
    const src = planQuery(tx, id).get();
    if (!src) throw new PlanNotFoundError(id);
    const newPlanId = newId();
    tx.insert(workoutPlans)
      .values({
        ...src,
        id: newPlanId,
        name: pl.plans.copyName(src.name),
        sortOrder: nextPlanOrder(tx),
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    const rows = tx.select().from(planExercises).where(eq(planExercises.planId, id)).all();
    if (rows.length) {
      tx.insert(planExercises)
        .values(rows.map((r) => ({ ...r, id: newId(), planId: newPlanId })))
        .run();
    }
    return newPlanId;
  });
}

function setArchived(db: AppDb, id: string, isArchived: boolean, now: Date = new Date()): void {
  db.update(workoutPlans).set({ isArchived, updatedAt: now }).where(eq(workoutPlans.id, id)).run();
}

/**
 * Deletes the plan. FKs: plan_exercises and schedule_entries cascade, sessions keep
 * history (plan_id → null, name snapshot stays). schedule_rules.plan_ids is JSON
 * without FK, so the id is removed from rules here; a rule left with no plans is deleted.
 */
function remove(db: AppDb, id: string): void {
  db.transaction((tx) => {
    for (const rule of tx.select().from(scheduleRules).all()) {
      if (!rule.planIds.includes(id)) continue;
      const planIds = rule.planIds.filter((p) => p !== id);
      if (planIds.length) {
        tx.update(scheduleRules).set({ planIds }).where(eq(scheduleRules.id, rule.id)).run();
      } else {
        tx.delete(scheduleRules).where(eq(scheduleRules.id, rule.id)).run();
      }
    }
    tx.delete(workoutPlans).where(eq(workoutPlans.id, id)).run();
  });
}

/** Default targets per tracking type: WR/BW 3 × 8–12, D 3 × 60 s, DD 1 ×. */
export function defaultTargets(type: TrackingType) {
  switch (type) {
    case 'weight_reps':
    case 'bodyweight_reps':
      return { targetSets: 3, repsMin: 8, repsMax: 12, targetDurationSec: null };
    case 'duration':
      return { targetSets: 3, repsMin: null, repsMax: null, targetDurationSec: 60 };
    case 'distance_duration':
      return { targetSets: 1, repsMin: null, repsMax: null, targetDurationSec: null };
  }
}

const nextExerciseOrder = (db: AppDb, planId: string) =>
  (db
    .select({ m: max(planExercises.sortOrder) })
    .from(planExercises)
    .where(eq(planExercises.planId, planId))
    .get()?.m ?? -1) + 1;

/** Appends exercises (in the given order) with default targets; rest from settings. Returns new ids. */
function addExercises(
  db: AppDb,
  planId: string,
  exerciseIds: readonly string[],
  now: Date = new Date(),
): string[] {
  if (!exerciseIds.length) return [];
  return db.transaction((tx) => {
    if (!planQuery(tx, planId).get()) throw new PlanNotFoundError(planId);
    const types = new Map(
      tx
        .select({ id: exercises.id, trackingType: exercises.trackingType })
        .from(exercises)
        .where(inArray(exercises.id, [...exerciseIds]))
        .all()
        .map((r) => [r.id, r.trackingType]),
    );
    const restSec = settingsRepo.get(tx, 'defaultRestSec', DEFAULT_REST_SEC);
    const start = nextExerciseOrder(tx, planId);
    const rows = exerciseIds.map((exerciseId, i) => {
      const type = types.get(exerciseId);
      if (!type) throw new Error(`Exercise not found: ${exerciseId}`);
      return {
        id: newId(),
        planId,
        exerciseId,
        sortOrder: start + i,
        restSec,
        ...defaultTargets(type),
      };
    });
    tx.insert(planExercises).values(rows).run();
    touch(tx, planId, now);
    return rows.map((r) => r.id);
  });
}

const planExerciseQuery = (db: AppDb, id: string) =>
  db.select().from(planExercises).where(eq(planExercises.id, id)).limit(1);

/** Validates the row merged with the patch (so repsMin ≤ repsMax holds). Throws ZodError. */
function updatePlanExercise(
  db: AppDb,
  id: string,
  patch: PlanExercisePatch,
  now: Date = new Date(),
): void {
  db.transaction((tx) => {
    const current = planExerciseQuery(tx, id).get();
    if (!current) throw new Error(`Plan exercise not found: ${id}`);
    const v = planExerciseTargetsSchema.parse({ ...current, ...patch });
    tx.update(planExercises).set(v).where(eq(planExercises.id, id)).run();
    touch(tx, current.planId, now);
  });
}

/** Drops torn / single-exercise groups and renames the rest A, B, C… (after any reorder or removal). */
function normalizeSupersets(db: AppDb, planId: string) {
  const rows = db
    .select()
    .from(planExercises)
    .where(eq(planExercises.planId, planId))
    .orderBy(asc(planExercises.sortOrder))
    .all();
  const fixed = normalizeSupersetGroups(rows);
  fixed.forEach((r, i) => {
    if (r.supersetGroup !== rows[i]!.supersetGroup) {
      db.update(planExercises)
        .set({ supersetGroup: r.supersetGroup })
        .where(eq(planExercises.id, r.id))
        .run();
    }
  });
}

/**
 * Joins neighbouring exercises into one superset (ids may be given in any order). Throws
 * SupersetSelectionError unless there are ≥ 2 ids that are adjacent in the plan.
 */
function joinSuperset(db: AppDb, planId: string, ids: readonly string[], now: Date = new Date()) {
  db.transaction((tx) => {
    const rows = tx
      .select()
      .from(planExercises)
      .where(eq(planExercises.planId, planId))
      .orderBy(asc(planExercises.sortOrder))
      .all();
    const picked = rows.map((r, i) => ({ r, i })).filter(({ r }) => ids.includes(r.id));
    const adjacent = picked.every(({ i }, k) => k === 0 || i === picked[k - 1]!.i + 1);
    if (new Set(ids).size < 2 || picked.length !== new Set(ids).size || !adjacent) {
      throw new SupersetSelectionError();
    }
    for (const { r } of picked) {
      tx.update(planExercises)
        .set({ supersetGroup: 'new' })
        .where(eq(planExercises.id, r.id))
        .run();
    }
    normalizeSupersets(tx, planId);
    touch(tx, planId, now);
  });
}

/** Dissolves the superset the exercise belongs to. */
function splitSuperset(db: AppDb, planExerciseId: string, now: Date = new Date()) {
  db.transaction((tx) => {
    const current = planExerciseQuery(tx, planExerciseId).get();
    if (!current?.supersetGroup) return;
    tx.update(planExercises)
      .set({ supersetGroup: null })
      .where(
        and(
          eq(planExercises.planId, current.planId),
          eq(planExercises.supersetGroup, current.supersetGroup),
        ),
      )
      .run();
    normalizeSupersets(tx, current.planId);
    touch(tx, current.planId, now);
  });
}

/** Rewrites sortOrder as 0..n-1 in the current order. */
function renumber(db: AppDb, planId: string) {
  db.select({ id: planExercises.id })
    .from(planExercises)
    .where(eq(planExercises.planId, planId))
    .orderBy(asc(planExercises.sortOrder))
    .all()
    .forEach(({ id }, i) => {
      db.update(planExercises).set({ sortOrder: i }).where(eq(planExercises.id, id)).run();
    });
}

function removePlanExercise(db: AppDb, id: string, now: Date = new Date()): void {
  db.transaction((tx) => {
    const current = planExerciseQuery(tx, id).get();
    if (!current) return;
    tx.delete(planExercises).where(eq(planExercises.id, id)).run();
    renumber(tx, current.planId);
    normalizeSupersets(tx, current.planId);
    touch(tx, current.planId, now);
  });
}

/** Swaps with the neighbour; no-op at the edge. */
function movePlanExercise(
  db: AppDb,
  id: string,
  direction: 'up' | 'down',
  now: Date = new Date(),
): void {
  db.transaction((tx) => {
    const current = planExerciseQuery(tx, id).get();
    if (!current) return;
    const up = direction === 'up';
    const neighbour = tx
      .select()
      .from(planExercises)
      .where(
        and(
          eq(planExercises.planId, current.planId),
          up
            ? lt(planExercises.sortOrder, current.sortOrder)
            : gt(planExercises.sortOrder, current.sortOrder),
        ),
      )
      .orderBy(up ? desc(planExercises.sortOrder) : asc(planExercises.sortOrder))
      .limit(1)
      .get();
    if (!neighbour) return;
    tx.update(planExercises)
      .set({ sortOrder: neighbour.sortOrder })
      .where(eq(planExercises.id, id))
      .run();
    tx.update(planExercises)
      .set({ sortOrder: current.sortOrder })
      .where(eq(planExercises.id, neighbour.id))
      .run();
    normalizeSupersets(tx, current.planId);
    touch(tx, current.planId, now);
  });
}

/** Sets plan order to the order of `ids` (plans not listed keep their sortOrder). */
function reorderPlans(db: AppDb, ids: readonly string[]): void {
  db.transaction((tx) => {
    ids.forEach((id, i) => {
      tx.update(workoutPlans).set({ sortOrder: i }).where(eq(workoutPlans.id, id)).run();
    });
  });
}

export const planRepo = {
  buildPlanList,
  plansQuery,
  planExerciseRefsQuery,
  lastDoneQuery,
  planQuery,
  planExercisesQuery,
  planExerciseDetailQuery,
  list,
  get,
  create,
  update,
  duplicate,
  archive: (db: AppDb, id: string, now?: Date) => setArchived(db, id, true, now),
  unarchive: (db: AppDb, id: string, now?: Date) => setArchived(db, id, false, now),
  delete: remove,
  addExercises,
  updatePlanExercise,
  removePlanExercise,
  movePlanExercise,
  joinSuperset,
  splitSuperset,
  normalizeSupersets,
  reorderPlans,
};
