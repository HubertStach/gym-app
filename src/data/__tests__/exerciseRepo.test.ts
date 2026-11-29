import { eq } from 'drizzle-orm';
import { ZodError } from 'zod';

import {
  BuiltInExerciseError,
  ExerciseInUseError,
  exerciseRepo,
  TrackingTypeLockedError,
} from '@/data/repositories/exerciseRepo';
import type { ExerciseInput } from '@/data/repositories/exerciseInput';
import {
  exerciseMuscles,
  exercises,
  planExercises,
  sessionExercises,
  workoutPlans,
  workoutSessions,
} from '@/data/schema';
import type { AppDb } from '@/data/types';
import { pl } from '@/i18n/pl';
import { createTestDb } from '@/test/createTestDb';

const e = pl.exercises.errors;
const now = new Date(2026, 10, 28, 12);

const input = (patch: Partial<ExerciseInput> = {}): ExerciseInput => ({
  name: 'Wiosłowanie na maszynie',
  trackingType: 'weight_reps',
  equipment: 'machine',
  primary: ['upper_back'],
  secondary: ['biceps'],
  notes: null,
  ...patch,
});

const idBySeedKey = (db: AppDb, key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

/** First Zod issue message for an invalid create. */
const createError = (db: AppDb, patch: Partial<ExerciseInput>) => {
  try {
    exerciseRepo.create(db, input(patch), now);
  } catch (err) {
    if (err instanceof ZodError) return err.issues[0]?.message;
    throw err;
  }
  return undefined;
};

function usePlan(db: AppDb, exerciseId: string) {
  db.insert(workoutPlans)
    .values({ id: 'p1', name: 'A', color: 'orange', sortOrder: 0, createdAt: now, updatedAt: now })
    .run();
  db.insert(planExercises).values({ id: 'pe1', planId: 'p1', exerciseId, sortOrder: 0 }).run();
}

function useInSession(db: AppDb, exerciseId: string) {
  db.insert(workoutSessions)
    .values({ id: 's1', date: '2026-11-28', startedAt: now, finishedAt: now })
    .run();
  db.insert(sessionExercises)
    .values({ id: 'se1', sessionId: 's1', exerciseId, sortOrder: 0 })
    .run();
}

describe('list', () => {
  test('search ignores case and Polish diacritics', () => {
    const db = createTestDb();
    const names = (search: string) => exerciseRepo.list(db, { search }).map((x) => x.name);
    expect(names('wyciskanie')).toContain('Wyciskanie sztangi na ławce płaskiej');
    expect(names('sciaganie')).toEqual(['Ściąganie drążka wyciągu górnego']);
    expect(names('ŁAWCE').length).toBeGreaterThanOrEqual(4);
    expect(names('nie ma takiego')).toEqual([]);
  });

  test('muscle filter matches primary or secondary, primary first', () => {
    const db = createTestDb();
    const result = exerciseRepo.list(db, { muscleIds: ['biceps'] });
    const isPrimary = (x: (typeof result)[number]) =>
      x.muscles.some((m) => m.muscleGroupId === 'biceps' && m.role === 'primary');
    expect(result.map((x) => x.seedKey)).toEqual(
      expect.arrayContaining(['barbell_curl', 'chin_up', 'pull_up', 'lat_pulldown']),
    );
    const firstSecondary = result.findIndex((x) => !isPrimary(x));
    expect(firstSecondary).toBeGreaterThan(0);
    expect(result.slice(firstSecondary).every((x) => !isPrimary(x))).toBe(true);
    expect(result.every((x) => x.muscles.some((m) => m.muscleGroupId === 'biceps'))).toBe(true);
  });

  test('equipment filter, alphabetical order, muscles attached primary-first', () => {
    const db = createTestDb();
    const result = exerciseRepo.list(db, { equipment: ['cable'] });
    expect(result.every((x) => x.equipment === 'cable')).toBe(true);
    const names = result.map((x) => x.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pl')));
    const bench = exerciseRepo
      .list(db, { search: 'ławce płaskiej' })
      .find((x) => x.seedKey === 'bench_press')!;
    expect(bench.muscles[0]).toEqual({
      muscleGroupId: 'chest',
      namePl: 'Klatka piersiowa',
      role: 'primary',
    });
  });

  test('archived hidden unless includeArchived', () => {
    const db = createTestDb();
    const id = idBySeedKey(db, 'plank');
    exerciseRepo.archive(db, id);
    expect(exerciseRepo.list(db, { search: 'deska' })).toEqual([]);
    expect(exerciseRepo.list(db, { search: 'deska', includeArchived: true })).toHaveLength(1);
    exerciseRepo.unarchive(db, id);
    expect(exerciseRepo.list(db, { search: 'deska' })).toHaveLength(1);
  });
});

describe('create / getWithMuscles', () => {
  test('creates a custom exercise with muscles', () => {
    const db = createTestDb();
    const id = exerciseRepo.create(db, input({ notes: '  chwyt neutralny ' }), now);
    const x = exerciseRepo.getWithMuscles(db, id)!;
    expect(x).toMatchObject({
      name: 'Wiosłowanie na maszynie',
      isCustom: true,
      seedKey: null,
      notes: 'chwyt neutralny',
      createdAt: now,
    });
    expect(x.muscles.map((m) => [m.muscleGroupId, m.role])).toEqual([
      ['upper_back', 'primary'],
      ['biceps', 'secondary'],
    ]);
    expect(exerciseRepo.list(db, { search: 'maszynie' }).map((r) => r.id)).toContain(id);
  });

  test('getWithMuscles returns null for unknown id', () => {
    expect(exerciseRepo.getWithMuscles(createTestDb(), 'nope')).toBeNull();
  });

  test.each([
    [{ name: 'A' }, e.nameLength],
    [{ name: 'x'.repeat(61) }, e.nameLength],
    [{ name: '  pompki  ' }, e.nameTaken], // case-insensitive vs built-in "Pompki"
    [{ primary: [] }, e.primaryRequired],
    [{ primary: ['chest'], secondary: ['chest'] }, e.muscleOverlap],
  ])('rejects %p with %p', (patch, message) => {
    const db = createTestDb();
    expect(createError(db, patch)).toBe(message);
    expect(exerciseRepo.list(db, { includeArchived: true })).toHaveLength(48);
  });

  test('name of an archived exercise can be reused', () => {
    const db = createTestDb();
    exerciseRepo.archive(db, idBySeedKey(db, 'push_up'));
    expect(createError(db, { name: 'Pompki' })).toBeUndefined();
  });

  test('unknown muscle id is rejected by the FK and nothing is saved', () => {
    const db = createTestDb();
    expect(() => exerciseRepo.create(db, input({ primary: ['wings'] }), now)).toThrow();
    expect(exerciseRepo.list(db).filter((x) => x.isCustom)).toEqual([]);
  });
});

describe('update', () => {
  test('replaces fields and muscles in place', () => {
    const db = createTestDb();
    const id = exerciseRepo.create(db, input(), now);
    exerciseRepo.update(
      db,
      id,
      input({ name: 'Wiosło T-bar', primary: ['lats'], secondary: [] }),
      now,
    );
    const x = exerciseRepo.getWithMuscles(db, id)!;
    expect(x.name).toBe('Wiosło T-bar');
    expect(x.muscles).toEqual([
      { muscleGroupId: 'lats', namePl: 'Najszersze grzbietu', role: 'primary' },
    ]);
    expect(
      db.select().from(exerciseMuscles).where(eq(exerciseMuscles.exerciseId, id)).all(),
    ).toHaveLength(1);
  });

  test('keeping its own name is not a duplicate', () => {
    const db = createTestDb();
    const id = exerciseRepo.create(db, input(), now);
    expect(() => exerciseRepo.update(db, id, input({ equipment: 'cable' }), now)).not.toThrow();
  });

  test('built-in: full edit refused, notes allowed', () => {
    const db = createTestDb();
    const id = idBySeedKey(db, 'bench_press');
    expect(() => exerciseRepo.update(db, id, input(), now)).toThrow(BuiltInExerciseError);
    exerciseRepo.updateNotes(db, id, ' łokcie 45° ', now);
    expect(exerciseRepo.getWithMuscles(db, id)?.notes).toBe('łokcie 45°');
  });

  test('tracking type is locked once the exercise has history', () => {
    const db = createTestDb();
    const id = exerciseRepo.create(db, input(), now);
    useInSession(db, id);
    expect(() => exerciseRepo.update(db, id, input({ trackingType: 'duration' }), now)).toThrow(
      TrackingTypeLockedError,
    );
    expect(() => exerciseRepo.update(db, id, input({ name: 'Nowa nazwa' }), now)).not.toThrow();
  });
});

describe('delete / isUsed', () => {
  test('unused custom exercise is deleted with its muscles', () => {
    const db = createTestDb();
    const id = exerciseRepo.create(db, input(), now);
    expect(exerciseRepo.isUsed(db, id)).toBe(false);
    exerciseRepo.delete(db, id);
    expect(exerciseRepo.getWithMuscles(db, id)).toBeNull();
    expect(
      db.select().from(exerciseMuscles).where(eq(exerciseMuscles.exerciseId, id)).all(),
    ).toEqual([]);
  });

  test('built-in cannot be deleted', () => {
    const db = createTestDb();
    expect(() => exerciseRepo.delete(db, idBySeedKey(db, 'deadlift'))).toThrow(
      BuiltInExerciseError,
    );
  });

  test('used in a plan → ExerciseInUseError', () => {
    const db = createTestDb();
    const id = exerciseRepo.create(db, input(), now);
    usePlan(db, id);
    expect(exerciseRepo.isUsed(db, id)).toBe(true);
    expect(exerciseRepo.hasHistory(db, id)).toBe(false);
    expect(() => exerciseRepo.delete(db, id)).toThrow(ExerciseInUseError);
  });

  test('used in history → ExerciseInUseError, still archivable', () => {
    const db = createTestDb();
    const id = exerciseRepo.create(db, input(), now);
    useInSession(db, id);
    expect(exerciseRepo.hasHistory(db, id)).toBe(true);
    expect(() => exerciseRepo.delete(db, id)).toThrow(ExerciseInUseError);
    exerciseRepo.archive(db, id);
    expect(exerciseRepo.getWithMuscles(db, id)?.isArchived).toBe(true);
  });
});
