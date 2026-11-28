import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/** Shared by the app (expo-sqlite) and tests (better-sqlite3) — both drivers are sync. */
export type AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

export type UserProfile = typeof schema.userProfile.$inferSelect;
export type NewUserProfile = typeof schema.userProfile.$inferInsert;
export type AppSetting = typeof schema.appSettings.$inferSelect;
export type BodyMeasurement = typeof schema.bodyMeasurements.$inferSelect;
export type NewBodyMeasurement = typeof schema.bodyMeasurements.$inferInsert;
export type MuscleGroup = typeof schema.muscleGroups.$inferSelect;
export type NewMuscleGroup = typeof schema.muscleGroups.$inferInsert;
export type Exercise = typeof schema.exercises.$inferSelect;
export type NewExercise = typeof schema.exercises.$inferInsert;
export type ExerciseMuscle = typeof schema.exerciseMuscles.$inferSelect;
export type NewExerciseMuscle = typeof schema.exerciseMuscles.$inferInsert;
export type WorkoutPlan = typeof schema.workoutPlans.$inferSelect;
export type NewWorkoutPlan = typeof schema.workoutPlans.$inferInsert;
export type PlanExercise = typeof schema.planExercises.$inferSelect;
export type NewPlanExercise = typeof schema.planExercises.$inferInsert;
export type ScheduleRule = typeof schema.scheduleRules.$inferSelect;
export type NewScheduleRule = typeof schema.scheduleRules.$inferInsert;
export type ScheduleEntry = typeof schema.scheduleEntries.$inferSelect;
export type NewScheduleEntry = typeof schema.scheduleEntries.$inferInsert;
export type WorkoutSession = typeof schema.workoutSessions.$inferSelect;
export type NewWorkoutSession = typeof schema.workoutSessions.$inferInsert;
export type SessionExercise = typeof schema.sessionExercises.$inferSelect;
export type NewSessionExercise = typeof schema.sessionExercises.$inferInsert;
export type SetEntry = typeof schema.setEntries.$inferSelect;
export type NewSetEntry = typeof schema.setEntries.$inferInsert;

export type TrackingType = Exercise['trackingType'];
export type Equipment = Exercise['equipment'];
export type MuscleRole = ExerciseMuscle['role'];
