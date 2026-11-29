import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  max,
  ne,
} from 'drizzle-orm';
import { z } from 'zod';

import { bodyweightOn } from '@/domain/bodyMetrics';
import { toDateKey } from '@/domain/dates';
import { warmupSets } from '@/domain/warmup';
import { normalizeSupersetGroups } from '@/domain/superset';
import { suggestNextTarget, type Suggestion, type SuggestionInput } from '@/domain/progression';

import { newId } from '../ids';
import {
  bodyMeasurements,
  exercises,
  planExercises,
  sessionExercises,
  setEntries,
  workoutPlans,
  workoutSessions,
} from '../schema';
import type {
  AppDb,
  Exercise,
  NewSetEntry,
  PlanExercise,
  SessionExercise,
  SetEntry,
  TrackingType,
  WorkoutSession,
} from '../types';
import { DEFAULT_BAR_KG, DEFAULT_REST_SEC, resolveIncrements, settingsRepo } from './settingsRepo';

export class SessionInProgressError extends Error {
  constructor(public readonly sessionId: string) {
    super('Another workout session is in progress');
    this.name = 'SessionInProgressError';
  }
}
export class SwapNotAllowedError extends Error {
  constructor() {
    super('Cannot swap an exercise that has completed sets');
    this.name = 'SwapNotAllowedError';
  }
}
export class SessionNotFoundError extends Error {
  constructor(id: string) {
    super(`Session not found: ${id}`);
    this.name = 'SessionNotFoundError';
  }
}

export type SessionExerciseFull = SessionExercise & { exercise: Exercise; sets: SetEntry[] };
export type SessionFull = WorkoutSession & { exercises: SessionExerciseFull[] };
export type LastPerformance = {
  sessionId: string;
  date: string;
  bodyweightKg: number | null;
  /** Completed working sets, in order. */
  sets: SetEntry[];
};

const setPatchSchema = z
  .object({
    weightKg: z.number().min(-1000).max(1000).nullable(),
    reps: z.int().min(0).max(1000).nullable(),
    durationSec: z.int().min(0).max(86_400).nullable(),
    distanceM: z.number().min(0).max(1_000_000).nullable(),
    rpe: z.number().min(1).max(10).nullable(),
    kind: z.enum(['warmup', 'working']),
  })
  .partial();
export type SetPatch = z.input<typeof setPatchSchema>;

// ---------- queries (also used by live hooks) ----------

const activeQuery = (db: AppDb) =>
  db.select().from(workoutSessions).where(isNull(workoutSessions.finishedAt)).limit(1);

const sessionQuery = (db: AppDb, id: string) =>
  db.select().from(workoutSessions).where(eq(workoutSessions.id, id)).limit(1);

const sessionExercisesQuery = (db: AppDb, sessionId: string) =>
  db
    .select({ se: sessionExercises, exercise: exercises })
    .from(sessionExercises)
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(sessionExercises.sortOrder));

const sessionSetsQuery = (db: AppDb, sessionId: string) =>
  db
    .select({ set: setEntries })
    .from(setEntries)
    .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(setEntries.setIndex));

/** Sessions (finished or not) with dates in [from, to], oldest first. */
const rangeQuery = (db: AppDb, from: string, to: string) =>
  db
    .select()
    .from(workoutSessions)
    .where(and(gte(workoutSessions.date, from), lte(workoutSessions.date, to)))
    .orderBy(asc(workoutSessions.startedAt));

/** Finished sessions, newest first. */
const historyQuery = (db: AppDb, limit = 50, offset = 0) =>
  db
    .select()
    .from(workoutSessions)
    .where(isNotNull(workoutSessions.finishedAt))
    .orderBy(desc(workoutSessions.startedAt))
    .limit(limit)
    .offset(offset);

/** Pure: joins exercises and sets (shared by getFull and the live hook). */
function buildFull(
  session: WorkoutSession,
  rows: readonly { se: SessionExercise; exercise: Exercise }[],
  sets: readonly { set: SetEntry }[],
): SessionFull {
  const bySe = new Map<string, SetEntry[]>();
  for (const { set } of sets) {
    bySe.set(set.sessionExerciseId, [...(bySe.get(set.sessionExerciseId) ?? []), set]);
  }
  return {
    ...session,
    exercises: rows.map(({ se, exercise }) => ({
      ...se,
      exercise,
      sets: (bySe.get(se.id) ?? []).sort((a, b) => a.setIndex - b.setIndex),
    })),
  };
}

function getFull(db: AppDb, sessionId: string): SessionFull | null {
  const s = sessionQuery(db, sessionId).get();
  if (!s) return null;
  return buildFull(
    s,
    sessionExercisesQuery(db, sessionId).all(),
    sessionSetsQuery(db, sessionId).all(),
  );
}

function getActive(db: AppDb): WorkoutSession | null {
  return activeQuery(db).get() ?? null;
}

/**
 * Completed working sets of the exercise from the most recent finished session that has
 * any (optionally skipping one session, e.g. the current one).
 */
function getLastPerformance(
  db: AppDb,
  exerciseId: string,
  excludeSessionId?: string,
): LastPerformance | null {
  const last = db
    .select({
      sessionId: workoutSessions.id,
      date: workoutSessions.date,
      bodyweightKg: workoutSessions.bodyweightKg,
    })
    .from(setEntries)
    .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionExercises.sessionId))
    .where(
      and(
        eq(sessionExercises.exerciseId, exerciseId),
        eq(setEntries.isCompleted, true),
        eq(setEntries.kind, 'working'),
        isNotNull(workoutSessions.finishedAt),
        excludeSessionId ? ne(workoutSessions.id, excludeSessionId) : undefined,
      ),
    )
    .orderBy(desc(workoutSessions.startedAt))
    .limit(1)
    .get();
  if (!last) return null;
  const sets = db
    .select({ set: setEntries })
    .from(setEntries)
    .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
    .where(
      and(
        eq(sessionExercises.sessionId, last.sessionId),
        eq(sessionExercises.exerciseId, exerciseId),
        eq(setEntries.isCompleted, true),
        eq(setEntries.kind, 'working'),
      ),
    )
    .orderBy(asc(sessionExercises.sortOrder), asc(setEntries.setIndex))
    .all()
    .map((r) => r.set);
  return { ...last, sets };
}

/**
 * Completed working sets of the last `n` finished sessions that contain the exercise,
 * newest session first (input of the progression suggestion).
 */
function getLastWorkingSessions(
  db: AppDb,
  exerciseId: string,
  n: number,
  excludeSessionId?: string,
): SetEntry[][] {
  const sessions = db
    .selectDistinct({ id: workoutSessions.id, startedAt: workoutSessions.startedAt })
    .from(setEntries)
    .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
    .innerJoin(workoutSessions, eq(workoutSessions.id, sessionExercises.sessionId))
    .where(
      and(
        eq(sessionExercises.exerciseId, exerciseId),
        eq(setEntries.isCompleted, true),
        eq(setEntries.kind, 'working'),
        isNotNull(workoutSessions.finishedAt),
        excludeSessionId ? ne(workoutSessions.id, excludeSessionId) : undefined,
      ),
    )
    .orderBy(desc(workoutSessions.startedAt))
    .limit(n)
    .all();
  return sessions.map(({ id }) =>
    db
      .select({ set: setEntries })
      .from(setEntries)
      .innerJoin(sessionExercises, eq(sessionExercises.id, setEntries.sessionExerciseId))
      .where(
        and(
          eq(sessionExercises.sessionId, id),
          eq(sessionExercises.exerciseId, exerciseId),
          eq(setEntries.isCompleted, true),
          eq(setEntries.kind, 'working'),
        ),
      )
      .orderBy(asc(sessionExercises.sortOrder), asc(setEntries.setIndex))
      .all()
      .map((r) => r.set),
  );
}

type SuggestionTargets = Pick<SuggestionInput, 'targetSets' | 'repsMin' | 'repsMax'> & {
  targetDurationSec: number | null;
};

/** Progression step: the exercise's own, else the default for its equipment (settings). */
function incrementFor(
  db: AppDb,
  exercise: Pick<Exercise, 'equipment' | 'weightIncrementKg'>,
): number {
  return (
    exercise.weightIncrementKg ??
    resolveIncrements(settingsRepo.get(db, 'defaultIncrements', {}))[exercise.equipment]
  );
}

function suggestionFor(
  db: AppDb,
  exercise: Pick<Exercise, 'id' | 'trackingType' | 'equipment' | 'weightIncrementKg'>,
  targets: SuggestionTargets,
  excludeSessionId?: string,
): Suggestion {
  return suggestNextTarget({
    trackingType: exercise.trackingType,
    incrementKg: incrementFor(db, exercise),
    ...targets,
    lastSessions: getLastWorkingSessions(db, exercise.id, 2, excludeSessionId),
  });
}

/**
 * Progression suggestions for the plan-based exercises of a session (by session exercise id);
 * exercises without a suggestion (no history, no rep range) are left out.
 */
function sessionSuggestions(db: AppDb, sessionId: string): Map<string, Suggestion> {
  const out = new Map<string, Suggestion>();
  const rows = db
    .select({ se: sessionExercises, exercise: exercises })
    .from(sessionExercises)
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(eq(sessionExercises.sessionId, sessionId))
    .all();
  for (const { se, exercise } of rows) {
    if (!se.planExerciseId) continue;
    const plan = db
      .select()
      .from(planExercises)
      .where(eq(planExercises.id, se.planExerciseId))
      .get();
    const workingSets = db
      .select({ id: setEntries.id })
      .from(setEntries)
      .where(and(eq(setEntries.sessionExerciseId, se.id), eq(setEntries.kind, 'working')))
      .all().length;
    const s = suggestionFor(
      db,
      exercise,
      {
        targetSets: plan?.targetSets ?? workingSets,
        repsMin: se.targetRepsMin,
        repsMax: se.targetRepsMax,
        targetDurationSec: plan?.targetDurationSec ?? null,
      },
      sessionId,
    );
    if (s.reason !== 'no_history') out.set(se.id, s);
  }
  return out;
}

/** Writes the suggested weight (or duration) into every unfinished working set of the exercise. */
function applySuggestion(db: AppDb, sessionExerciseId: string, s: Suggestion): void {
  const patch =
    s.weightKg != null
      ? { weightKg: s.weightKg }
      : s.durationSec != null
        ? { durationSec: s.durationSec }
        : null;
  if (!patch) return;
  db.update(setEntries)
    .set(patch)
    .where(
      and(
        eq(setEntries.sessionExerciseId, sessionExerciseId),
        eq(setEntries.kind, 'working'),
        eq(setEntries.isCompleted, false),
      ),
    )
    .run();
}

/**
 * Inserts the warm-up ramp (see domain/warmup) before the working sets of one exercise and
 * renumbers the sets. Returns how many sets were added (0 = none applicable or already there).
 */
function addWarmup(db: AppDb, sessionExerciseId: string): number {
  return db.transaction((tx) => {
    const row = tx
      .select({ se: sessionExercises, exercise: exercises })
      .from(sessionExercises)
      .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
      .where(eq(sessionExercises.id, sessionExerciseId))
      .get();
    if (!row) throw new Error(`Session exercise not found: ${sessionExerciseId}`);
    const sets = tx
      .select()
      .from(setEntries)
      .where(eq(setEntries.sessionExerciseId, sessionExerciseId))
      .orderBy(asc(setEntries.setIndex))
      .all();
    if (sets.some((s) => s.kind === 'warmup')) return 0;
    const first = sets.find((s) => s.kind === 'working');
    if (!first?.weightKg) return 0;
    const ramp = warmupSets(first.weightKg, {
      equipment: row.exercise.equipment,
      barKg: settingsRepo.get(tx, 'barWeightKg', DEFAULT_BAR_KG),
      incrementKg: incrementFor(tx, row.exercise),
    });
    if (ramp.length === 0) return 0;
    tx.insert(setEntries)
      .values(
        ramp.map((w, i) => ({
          id: newId(),
          sessionExerciseId,
          setIndex: i - ramp.length, // negative: sorts before the working sets, renumbered below
          kind: 'warmup' as const,
          isCompleted: false,
          weightKg: w.weightKg,
          reps: w.reps,
          durationSec: null,
          distanceM: null,
        })),
      )
      .run();
    renumberSets(tx, sessionExerciseId);
    return ramp.length;
  });
}

// ---------- prefill ----------

type SetValues = Pick<SetEntry, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>;
type PlanTargets = Pick<PlanExercise, 'targetWeightKg' | 'repsMax' | 'targetDurationSec'>;

/** No history: plan targets; bodyweight extra load defaults to 0. */
function fallbackValues(type: TrackingType, plan?: PlanTargets): SetValues {
  const bw = type === 'bodyweight_reps';
  return {
    weightKg: type === 'weight_reps' || bw ? (plan?.targetWeightKg ?? (bw ? 0 : null)) : null,
    reps: type === 'weight_reps' || bw ? (plan?.repsMax ?? null) : null,
    durationSec: type === 'duration' ? (plan?.targetDurationSec ?? null) : null,
    distanceM: null,
  };
}

/** Set i copies last time's set i, else last time's last set, else the fallback. */
function prefillSets(
  sessionExerciseId: string,
  count: number,
  last: readonly SetEntry[],
  fallback: SetValues,
): NewSetEntry[] {
  return Array.from({ length: count }, (_, i) => {
    const src = last[i] ?? last[last.length - 1];
    const v: SetValues = src
      ? {
          weightKg: src.weightKg,
          reps: src.reps,
          durationSec: src.durationSec,
          distanceM: src.distanceM,
        }
      : fallback;
    return {
      id: newId(),
      sessionExerciseId,
      setIndex: i,
      kind: 'working',
      isCompleted: false,
      ...v,
    };
  });
}

function insertSessionExercise(
  db: AppDb,
  sessionId: string,
  exercise: Pick<Exercise, 'id' | 'trackingType'> &
    Partial<Pick<Exercise, 'equipment' | 'weightIncrementKg'>>,
  sortOrder: number,
  opts: { plan?: PlanExercise; restSec: number; setCount?: number },
): string {
  const id = newId();
  const { plan } = opts;
  db.insert(sessionExercises)
    .values({
      id,
      sessionId,
      exerciseId: exercise.id,
      planExerciseId: plan?.id ?? null,
      sortOrder,
      restSec: plan?.restSec ?? opts.restSec,
      targetRepsMin: plan?.repsMin ?? null,
      targetRepsMax: plan?.repsMax ?? null,
      notes: plan?.notes ?? null,
      supersetGroup: plan?.supersetGroup ?? null,
    })
    .run();
  const last = getLastPerformance(db, exercise.id)?.sets ?? [];
  const count = opts.setCount ?? plan?.targetSets ?? Math.max(1, last.length);
  const rows = prefillSets(id, count, last, fallbackValues(exercise.trackingType, plan));
  // optional: the progression suggestion replaces last time's weight / duration
  if (plan && exercise.equipment && settingsRepo.get(db, 'progressionAutoFill', false)) {
    const s = suggestionFor(
      db,
      {
        ...exercise,
        equipment: exercise.equipment,
        weightIncrementKg: exercise.weightIncrementKg ?? null,
      },
      {
        targetSets: count,
        repsMin: plan.repsMin,
        repsMax: plan.repsMax,
        targetDurationSec: plan.targetDurationSec,
      },
      sessionId,
    );
    for (const row of rows) {
      if (s.weightKg != null) row.weightKg = s.weightKg;
      else if (s.durationSec != null) row.durationSec = s.durationSec;
    }
  }
  if (rows.length) db.insert(setEntries).values(rows).run();
  return id;
}

// ---------- session lifecycle ----------

/**
 * Starts a session (from a plan or empty). Snapshots plan name, targets, rest and the
 * bodyweight of the day; sets are prefilled from the last performance.
 * Throws SessionInProgressError when another session is unfinished.
 */
function start(db: AppDb, { planId, now }: { planId: string | null; now: Date }): string {
  return db.transaction((tx) => {
    const active = getActive(tx);
    if (active) throw new SessionInProgressError(active.id);
    const plan = planId
      ? tx.select().from(workoutPlans).where(eq(workoutPlans.id, planId)).get()
      : undefined;
    if (planId && !plan) throw new Error(`Plan not found: ${planId}`);

    const date = toDateKey(now);
    const id = newId();
    tx.insert(workoutSessions)
      .values({
        id,
        planId: plan?.id ?? null,
        planNameSnapshot: plan?.name ?? null,
        date,
        startedAt: now,
        bodyweightKg: bodyweightOn(date, tx.select().from(bodyMeasurements).all()),
      })
      .run();

    if (plan) {
      const restSec = settingsRepo.get(tx, 'defaultRestSec', DEFAULT_REST_SEC);
      const rows = tx
        .select({ pe: planExercises, exercise: exercises })
        .from(planExercises)
        .innerJoin(exercises, eq(exercises.id, planExercises.exerciseId))
        .where(eq(planExercises.planId, plan.id))
        .orderBy(asc(planExercises.sortOrder))
        .all();
      rows.forEach(({ pe, exercise }, i) =>
        insertSessionExercise(tx, id, exercise, i, { plan: pe, restSec }),
      );
    }
    return id;
  });
}

/** Renumbers set_index 0..n-1 within one session exercise. */
function renumberSets(db: AppDb, sessionExerciseId: string) {
  db.select({ id: setEntries.id })
    .from(setEntries)
    .where(eq(setEntries.sessionExerciseId, sessionExerciseId))
    .orderBy(asc(setEntries.setIndex))
    .all()
    .forEach(({ id }, i) =>
      db.update(setEntries).set({ setIndex: i }).where(eq(setEntries.id, id)).run(),
    );
}

function renumberExercises(db: AppDb, sessionId: string) {
  db.select({ id: sessionExercises.id })
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(sessionExercises.sortOrder))
    .all()
    .forEach(({ id }, i) =>
      db.update(sessionExercises).set({ sortOrder: i }).where(eq(sessionExercises.id, id)).run(),
    );
}

/**
 * Drops unfinished sets and exercises without a completed set. Nothing left → the
 * session is deleted ({ discarded: true }).
 */
function finish(db: AppDb, sessionId: string, now: Date): { discarded: boolean } {
  return db.transaction((tx) => {
    if (!sessionQuery(tx, sessionId).get()) throw new SessionNotFoundError(sessionId);
    const seIds = tx
      .select({ id: sessionExercises.id })
      .from(sessionExercises)
      .where(eq(sessionExercises.sessionId, sessionId))
      .all()
      .map((r) => r.id);
    if (seIds.length) {
      tx.delete(setEntries)
        .where(and(inArray(setEntries.sessionExerciseId, seIds), eq(setEntries.isCompleted, false)))
        .run();
    }
    for (const seId of seIds) {
      const hasSets = tx
        .select({ id: setEntries.id })
        .from(setEntries)
        .where(eq(setEntries.sessionExerciseId, seId))
        .limit(1)
        .get();
      if (hasSets) renumberSets(tx, seId);
      else tx.delete(sessionExercises).where(eq(sessionExercises.id, seId)).run();
    }
    const remaining = tx
      .select({ id: sessionExercises.id })
      .from(sessionExercises)
      .where(eq(sessionExercises.sessionId, sessionId))
      .limit(1)
      .get();
    if (!remaining) {
      tx.delete(workoutSessions).where(eq(workoutSessions.id, sessionId)).run();
      return { discarded: true };
    }
    renumberExercises(tx, sessionId);
    tx.update(workoutSessions)
      .set({ finishedAt: now })
      .where(eq(workoutSessions.id, sessionId))
      .run();
    return { discarded: false };
  });
}

/** Deletes a session with everything in it (unfinished or from history). */
function deleteSession(db: AppDb, id: string): void {
  db.delete(workoutSessions).where(eq(workoutSessions.id, id)).run(); // exercises & sets cascade
}

function listHistory(db: AppDb, { limit = 50, offset = 0 } = {}): WorkoutSession[] {
  return historyQuery(db, limit, offset).all();
}

function updateNotes(db: AppDb, sessionId: string, notes: string | null): void {
  db.update(workoutSessions)
    .set({ notes: notes?.trim() || null })
    .where(eq(workoutSessions.id, sessionId))
    .run();
}

// ---------- sets ----------

const setQuery = (db: AppDb, id: string) =>
  db.select().from(setEntries).where(eq(setEntries.id, id)).limit(1);

/** Throws ZodError on out-of-range values. */
function updateSet(db: AppDb, id: string, patch: SetPatch): void {
  const v = setPatchSchema.parse(patch);
  if (Object.keys(v).length) db.update(setEntries).set(v).where(eq(setEntries.id, id)).run();
}

function completeSet(db: AppDb, id: string, now: Date): void {
  db.update(setEntries)
    .set({ isCompleted: true, completedAt: now })
    .where(eq(setEntries.id, id))
    .run();
}

function uncompleteSet(db: AppDb, id: string): void {
  db.update(setEntries)
    .set({ isCompleted: false, completedAt: null })
    .where(eq(setEntries.id, id))
    .run();
}

/** Appends a set copying the values of the last one (or empty for the type). Returns its id. */
function addSet(db: AppDb, sessionExerciseId: string): string {
  return db.transaction((tx) => {
    const se = tx
      .select({ trackingType: exercises.trackingType })
      .from(sessionExercises)
      .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
      .where(eq(sessionExercises.id, sessionExerciseId))
      .get();
    if (!se) throw new Error(`Session exercise not found: ${sessionExerciseId}`);
    const last = tx
      .select()
      .from(setEntries)
      .where(eq(setEntries.sessionExerciseId, sessionExerciseId))
      .orderBy(desc(setEntries.setIndex))
      .limit(1)
      .get();
    const id = newId();
    const values: SetValues = last
      ? {
          weightKg: last.weightKg,
          reps: last.reps,
          durationSec: last.durationSec,
          distanceM: last.distanceM,
        }
      : fallbackValues(se.trackingType);
    tx.insert(setEntries)
      .values({
        id,
        sessionExerciseId,
        setIndex: (last?.setIndex ?? -1) + 1,
        kind: 'working',
        isCompleted: false,
        ...values,
      })
      .run();
    return id;
  });
}

function deleteSet(db: AppDb, id: string): void {
  db.transaction((tx) => {
    const s = setQuery(tx, id).get();
    if (!s) return;
    tx.delete(setEntries).where(eq(setEntries.id, id)).run();
    renumberSets(tx, s.sessionExerciseId);
  });
}

// ---------- exercises ----------

const exerciseTypeQuery = (db: AppDb, id: string) =>
  db
    .select({ id: exercises.id, trackingType: exercises.trackingType })
    .from(exercises)
    .where(eq(exercises.id, id));

/** Appends an exercise (sets prefilled from history, count = last time's or 1). Returns its id. */
function addExercise(db: AppDb, sessionId: string, exerciseId: string): string {
  return db.transaction((tx) => {
    const exercise = exerciseTypeQuery(tx, exerciseId).get();
    if (!exercise) throw new Error(`Exercise not found: ${exerciseId}`);
    const m = tx
      .select({ m: max(sessionExercises.sortOrder) })
      .from(sessionExercises)
      .where(eq(sessionExercises.sessionId, sessionId))
      .get()?.m;
    return insertSessionExercise(tx, sessionId, exercise, (m ?? -1) + 1, {
      restSec: settingsRepo.get(tx, 'defaultRestSec', DEFAULT_REST_SEC),
    });
  });
}

/**
 * Replaces the exercise while nothing is completed yet: keeps position, rest and set
 * count; sets are prefilled again from the new exercise's history.
 */
function swapExercise(db: AppDb, sessionExerciseId: string, newExerciseId: string): void {
  db.transaction((tx) => {
    const se = tx
      .select()
      .from(sessionExercises)
      .where(eq(sessionExercises.id, sessionExerciseId))
      .get();
    if (!se) throw new Error(`Session exercise not found: ${sessionExerciseId}`);
    const sets = tx.select().from(setEntries).where(eq(setEntries.sessionExerciseId, se.id)).all();
    if (sets.some((s) => s.isCompleted)) throw new SwapNotAllowedError();
    const exercise = exerciseTypeQuery(tx, newExerciseId).get();
    if (!exercise) throw new Error(`Exercise not found: ${newExerciseId}`);

    tx.update(sessionExercises)
      .set({
        exerciseId: exercise.id,
        planExerciseId: null,
        targetRepsMin: null,
        targetRepsMax: null,
      })
      .where(eq(sessionExercises.id, se.id))
      .run();
    tx.delete(setEntries).where(eq(setEntries.sessionExerciseId, se.id)).run();
    const last = getLastPerformance(tx, exercise.id)?.sets ?? [];
    const rows = prefillSets(
      se.id,
      Math.max(1, sets.length),
      last,
      fallbackValues(exercise.trackingType),
    );
    tx.insert(setEntries).values(rows).run();
  });
}

/** Same as the plan: a reorder / removal must not leave torn or single-exercise groups. */
function normalizeSupersets(db: AppDb, sessionId: string) {
  const rows = db
    .select()
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(sessionExercises.sortOrder))
    .all();
  normalizeSupersetGroups(rows).forEach((r, i) => {
    if (r.supersetGroup !== rows[i]!.supersetGroup) {
      db.update(sessionExercises)
        .set({ supersetGroup: r.supersetGroup })
        .where(eq(sessionExercises.id, r.id))
        .run();
    }
  });
}

function removeExercise(db: AppDb, sessionExerciseId: string): void {
  db.transaction((tx) => {
    const se = tx
      .select()
      .from(sessionExercises)
      .where(eq(sessionExercises.id, sessionExerciseId))
      .get();
    if (!se) return;
    tx.delete(sessionExercises).where(eq(sessionExercises.id, se.id)).run(); // sets cascade
    renumberExercises(tx, se.sessionId);
    normalizeSupersets(tx, se.sessionId);
  });
}

/** Swaps with the neighbour; no-op at the edge. */
function moveExercise(db: AppDb, sessionExerciseId: string, direction: 'up' | 'down'): void {
  db.transaction((tx) => {
    const se = tx
      .select()
      .from(sessionExercises)
      .where(eq(sessionExercises.id, sessionExerciseId))
      .get();
    if (!se) return;
    const up = direction === 'up';
    const other = tx
      .select()
      .from(sessionExercises)
      .where(
        and(
          eq(sessionExercises.sessionId, se.sessionId),
          up
            ? lt(sessionExercises.sortOrder, se.sortOrder)
            : gt(sessionExercises.sortOrder, se.sortOrder),
        ),
      )
      .orderBy(up ? desc(sessionExercises.sortOrder) : asc(sessionExercises.sortOrder))
      .limit(1)
      .get();
    if (!other) return;
    tx.update(sessionExercises)
      .set({ sortOrder: other.sortOrder })
      .where(eq(sessionExercises.id, se.id))
      .run();
    tx.update(sessionExercises)
      .set({ sortOrder: se.sortOrder })
      .where(eq(sessionExercises.id, other.id))
      .run();
    normalizeSupersets(tx, se.sessionId);
  });
}

function updateExerciseNotes(db: AppDb, sessionExerciseId: string, notes: string | null): void {
  db.update(sessionExercises)
    .set({ notes: notes?.trim() || null })
    .where(eq(sessionExercises.id, sessionExerciseId))
    .run();
}

export const sessionRepo = {
  activeQuery,
  sessionQuery,
  sessionExercisesQuery,
  sessionSetsQuery,
  historyQuery,
  rangeQuery,
  buildFull,
  start,
  getActive,
  getFull,
  getLastPerformance,
  getLastWorkingSessions,
  sessionSuggestions,
  applySuggestion,
  addWarmup,
  finish,
  discard: deleteSession,
  deleteSession,
  listHistory,
  updateNotes,
  updateSet,
  completeSet,
  uncompleteSet,
  addSet,
  deleteSet,
  addExercise,
  swapExercise,
  removeExercise,
  moveExercise,
  updateExerciseNotes,
};
