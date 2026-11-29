import type { PlanColorKey } from '@/domain/planColors';

/** Weight / bodyweight exercise: sets × reps range. */
type RepsEntry = { seedKey: string; sets: number; reps: [min: number, max: number]; rest: number };
/** Time-based exercise: sets × seconds. */
type TimedEntry = { seedKey: string; sets: number; durationSec: number; rest: number };
export type TemplateExercise = RepsEntry | TimedEntry;

export type TemplatePlan = {
  /** Plan name (stored as the plan's name; the "(2)" suffix is added on a clash). */
  name: string;
  color: PlanColorKey;
  exercises: TemplateExercise[];
};

export type ProgramTemplate = {
  id: 'fbw' | 'upper_lower' | 'ppl';
  /** Plans in rotation order. */
  plans: TemplatePlan[];
  /** ISO weekdays (1 = Monday) the program starts with. */
  defaultWeekdays: number[];
};

const r = (
  seedKey: string,
  sets: number,
  min: number,
  max: number,
  rest: number,
): TemplateExercise => ({ seedKey, sets, reps: [min, max], rest });
const timed = (
  seedKey: string,
  sets: number,
  durationSec: number,
  rest: number,
): TemplateExercise => ({
  seedKey,
  sets,
  durationSec,
  rest,
});

export const PROGRAM_TEMPLATES: readonly ProgramTemplate[] = [
  {
    id: 'fbw',
    defaultWeekdays: [1, 3, 5],
    plans: [
      {
        name: 'FBW A',
        color: 'orange',
        exercises: [
          r('back_squat', 3, 5, 8, 180),
          r('bench_press', 3, 5, 8, 180),
          r('barbell_row', 3, 6, 10, 150),
          r('lateral_raise', 2, 12, 15, 90),
          timed('plank', 3, 45, 60),
        ],
      },
      {
        name: 'FBW B',
        color: 'teal',
        exercises: [
          r('deadlift', 3, 3, 5, 180),
          r('overhead_press', 3, 5, 8, 150),
          r('pull_up', 3, 5, 10, 150),
          r('bulgarian_split_squat', 2, 8, 12, 120),
          r('hanging_leg_raise', 3, 8, 12, 60),
        ],
      },
    ],
  },
  {
    id: 'upper_lower',
    defaultWeekdays: [1, 2, 4, 5],
    plans: [
      {
        name: 'Upper',
        color: 'orange',
        exercises: [
          r('bench_press', 4, 6, 8, 180),
          r('barbell_row', 4, 6, 8, 150),
          r('seated_db_press', 3, 8, 12, 120),
          r('lat_pulldown', 3, 8, 12, 120),
          r('barbell_curl', 2, 10, 12, 90),
          r('triceps_pushdown', 2, 10, 12, 90),
        ],
      },
      {
        name: 'Lower',
        color: 'emerald',
        exercises: [
          r('back_squat', 4, 5, 8, 180),
          r('romanian_deadlift', 3, 8, 10, 150),
          r('bulgarian_split_squat', 3, 8, 12, 120),
          r('leg_curl', 3, 10, 12, 90),
          r('standing_calf_raise', 3, 10, 15, 60),
          timed('plank', 3, 45, 60),
        ],
      },
    ],
  },
  {
    id: 'ppl',
    defaultWeekdays: [1, 3, 5],
    plans: [
      {
        name: 'Push',
        color: 'orange',
        exercises: [
          r('bench_press', 4, 6, 8, 180),
          r('overhead_press', 3, 6, 10, 150),
          r('incline_db_press', 3, 8, 12, 120),
          r('lateral_raise', 3, 12, 15, 90),
          r('triceps_pushdown', 3, 10, 12, 90),
        ],
      },
      {
        name: 'Pull',
        color: 'violet',
        exercises: [
          r('pull_up', 4, 5, 10, 150),
          r('barbell_row', 3, 6, 10, 150),
          r('seated_cable_row', 3, 10, 12, 120),
          r('face_pull', 3, 12, 15, 90),
          r('barbell_curl', 3, 8, 12, 90),
          r('hammer_curl', 2, 10, 12, 90),
        ],
      },
      {
        name: 'Legs',
        color: 'emerald',
        exercises: [
          r('back_squat', 4, 5, 8, 180),
          r('romanian_deadlift', 3, 8, 10, 150),
          r('leg_press', 3, 10, 12, 120),
          r('leg_curl', 3, 10, 12, 90),
          r('standing_calf_raise', 4, 10, 15, 60),
          r('hanging_leg_raise', 3, 10, 15, 60),
        ],
      },
    ],
  },
];

export const templateById = (id: string): ProgramTemplate | undefined =>
  PROGRAM_TEMPLATES.find((t) => t.id === id);
