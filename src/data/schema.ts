import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const ts = (name: string) => integer(name, { mode: 'timestamp_ms' });
const bool = (name: string) => integer(name, { mode: 'boolean' });

// ---------- Profil i ustawienia ----------
export const userProfile = sqliteTable('user_profile', {
  id: text('id').primaryKey(), // pojedynczy wiersz
  name: text('name').notNull(),
  sex: text('sex', { enum: ['male', 'female', 'other'] }),
  birthDate: text('birth_date'), // YYYY-MM-DD
  heightCm: real('height_cm'),
  goal: text('goal', { enum: ['strength', 'hypertrophy', 'fat_loss', 'general'] }),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(), // np. 'weightUnit', 'defaultRestSec', 'seedVersion', 'weekStartsOn', 'theme'
  value: text('value').notNull(), // JSON
});

export const bodyMeasurements = sqliteTable(
  'body_measurements',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(), // YYYY-MM-DD, jeden wpis na dzień (upsert)
    weightKg: real('weight_kg'),
    bodyFatPct: real('body_fat_pct'),
    waistCm: real('waist_cm'),
    chestCm: real('chest_cm'),
    hipsCm: real('hips_cm'),
    armCm: real('arm_cm'),
    thighCm: real('thigh_cm'),
    note: text('note'),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [uniqueIndex('body_measurements_date_uq').on(t.date)],
);

// ---------- Ćwiczenia ----------
export const muscleGroups = sqliteTable('muscle_groups', {
  id: text('id').primaryKey(), // klucz, np. 'chest'
  namePl: text('name_pl').notNull(),
  region: text('region', { enum: ['upper', 'lower', 'core', 'other'] }).notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id').primaryKey(),
    seedKey: text('seed_key'), // tylko dla wbudowanych; null dla własnych
    name: text('name').notNull(),
    trackingType: text('tracking_type', {
      enum: ['weight_reps', 'bodyweight_reps', 'duration', 'distance_duration'],
    }).notNull(),
    equipment: text('equipment', {
      enum: [
        'barbell',
        'dumbbell',
        'machine',
        'cable',
        'bodyweight',
        'kettlebell',
        'band',
        'other',
      ],
    }).notNull(),
    isCustom: bool('is_custom').notNull().default(false),
    isArchived: bool('is_archived').notNull().default(false),
    notes: text('notes'),
    weightIncrementKg: real('weight_increment_kg'), // null = domyślny dla sprzętu (ustawienia)
    createdAt: ts('created_at').notNull(),
    updatedAt: ts('updated_at').notNull(),
  },
  (t) => [uniqueIndex('exercises_seed_key_uq').on(t.seedKey)],
);

export const exerciseMuscles = sqliteTable(
  'exercise_muscles',
  {
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    muscleGroupId: text('muscle_group_id')
      .notNull()
      .references(() => muscleGroups.id),
    role: text('role', { enum: ['primary', 'secondary'] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.exerciseId, t.muscleGroupId] })],
);

// ---------- Plany ----------
export const workoutPlans = sqliteTable('workout_plans', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  color: text('color').notNull(), // hex z palety w theme.ts
  sortOrder: integer('sort_order').notNull(),
  isArchived: bool('is_archived').notNull().default(false),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

export const planExercises = sqliteTable(
  'plan_exercises',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id')
      .notNull()
      .references(() => workoutPlans.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    sortOrder: integer('sort_order').notNull(),
    targetSets: integer('target_sets').notNull().default(3),
    repsMin: integer('reps_min'), // dla *_reps
    repsMax: integer('reps_max'),
    targetWeightKg: real('target_weight_kg'), // opcjonalnie
    targetDurationSec: integer('target_duration_sec'), // dla duration
    restSec: integer('rest_sec').notNull().default(120),
    notes: text('notes'),
    supersetGroup: text('superset_group'), // np. 'A'; null = brak superserii
  },
  (t) => [index('plan_exercises_plan_idx').on(t.planId)],
);

// ---------- Harmonogram ----------
export const scheduleRules = sqliteTable('schedule_rules', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['weekly', 'rotation'] }).notNull(),
  planIds: text('plan_ids', { mode: 'json' }).$type<string[]>().notNull(), // weekly: [1 plan]; rotation: [A,B,C…]
  weekdays: text('weekdays', { mode: 'json' }).$type<number[]>().notNull(), // ISO: 1=pon … 7=nd
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  isActive: bool('is_active').notNull().default(true),
  createdAt: ts('created_at').notNull(),
});

export const scheduleEntries = sqliteTable(
  'schedule_entries',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    kind: text('kind', { enum: ['add', 'skip'] }).notNull(), // add = jednorazowy trening; skip = anuluj wystąpienie reguły
    planId: text('plan_id').references(() => workoutPlans.id, { onDelete: 'cascade' }), // dla add
    ruleId: text('rule_id').references(() => scheduleRules.id, { onDelete: 'cascade' }), // dla skip
    note: text('note'),
  },
  (t) => [index('schedule_entries_date_idx').on(t.date)],
);

// ---------- Treningi (historia) ----------
export const workoutSessions = sqliteTable(
  'workout_sessions',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id').references(() => workoutPlans.id, { onDelete: 'set null' }),
    planNameSnapshot: text('plan_name_snapshot'), // nazwa planu w chwili treningu
    date: text('date').notNull(), // YYYY-MM-DD (do kalendarza)
    startedAt: ts('started_at').notNull(),
    finishedAt: ts('finished_at'), // null = trening w toku
    bodyweightKg: real('bodyweight_kg'), // snapshot (do ćwiczeń z masą ciała)
    notes: text('notes'),
  },
  (t) => [index('workout_sessions_date_idx').on(t.date)],
);

export const sessionExercises = sqliteTable(
  'session_exercises',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => workoutSessions.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    planExerciseId: text('plan_exercise_id'), // bez FK — plan może zniknąć
    sortOrder: integer('sort_order').notNull(),
    restSec: integer('rest_sec'),
    targetRepsMin: integer('target_reps_min'), // snapshot celów
    targetRepsMax: integer('target_reps_max'),
    notes: text('notes'),
    supersetGroup: text('superset_group'), // snapshot z planu
  },
  (t) => [
    index('session_exercises_session_idx').on(t.sessionId),
    index('session_exercises_exercise_idx').on(t.exerciseId),
  ],
);

export const setEntries = sqliteTable(
  'set_entries',
  {
    id: text('id').primaryKey(),
    sessionExerciseId: text('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id, { onDelete: 'cascade' }),
    setIndex: integer('set_index').notNull(),
    kind: text('kind', { enum: ['warmup', 'working'] })
      .notNull()
      .default('working'),
    // weight_reps: ciężar; bodyweight_reps: obciążenie dodatkowe (+) lub asysta (−), domyślnie 0
    weightKg: real('weight_kg'),
    reps: integer('reps'),
    durationSec: integer('duration_sec'),
    distanceM: real('distance_m'),
    rpe: real('rpe'),
    isCompleted: bool('is_completed').notNull().default(false),
    completedAt: ts('completed_at'),
  },
  (t) => [index('set_entries_session_exercise_idx').on(t.sessionExerciseId)],
);
