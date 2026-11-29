import {
  muscleSetStats,
  setsPerMuscle,
  topExercisesForMuscles,
  weeklySetsPerMuscle,
  type MuscleRef,
} from '../muscleVolume';

const muscles: MuscleRef[] = [
  { exerciseId: 'bench', muscleGroupId: 'chest', role: 'primary' },
  { exerciseId: 'bench', muscleGroupId: 'triceps', role: 'secondary' },
  { exerciseId: 'dips', muscleGroupId: 'chest', role: 'primary' },
  { exerciseId: 'dips', muscleGroupId: 'triceps', role: 'primary' },
];

test('setsPerMuscle: primary +1, secondary +0.5 per set; unknown exercise ignored', () => {
  const out = setsPerMuscle(
    [
      { exerciseId: 'bench', sets: 3 },
      { exerciseId: 'dips', sets: 2 },
      { exerciseId: 'nope', sets: 5 },
    ],
    muscles,
  );
  expect(Object.fromEntries(out)).toEqual({ chest: 5, triceps: 3.5 });
});

test('weeklySetsPerMuscle: only working sets inside the week', () => {
  const out = weeklySetsPerMuscle(
    [
      { exerciseId: 'bench', date: '2026-11-29' }, // Sunday before — out
      { exerciseId: 'bench', date: '2026-11-30' },
      { exerciseId: 'bench', date: '2026-11-30', isWarmup: true },
      { exerciseId: 'dips', date: '2026-12-06' }, // Sunday, last day — in
      { exerciseId: 'dips', date: '2026-12-07' }, // next week — out
    ],
    muscles,
    '2026-11-30',
  );
  expect(Object.fromEntries(out)).toEqual({ chest: 2, triceps: 1.5 });
});

test('empty input → empty map', () => {
  expect(setsPerMuscle([], muscles).size).toBe(0);
});

describe('muscleSetStats / topExercisesForMuscles', () => {
  const muscles = [
    { exerciseId: 'bench', muscleGroupId: 'chest', role: 'primary' as const },
    { exerciseId: 'bench', muscleGroupId: 'triceps', role: 'secondary' as const },
    { exerciseId: 'fly', muscleGroupId: 'chest', role: 'primary' as const },
    { exerciseId: 'dip', muscleGroupId: 'triceps', role: 'primary' as const },
    { exerciseId: 'dip', muscleGroupId: 'chest', role: 'secondary' as const },
  ];
  // range = 14 days (2 weeks), Mon-first; last week starts 2026-11-23
  const row = (exerciseId: string, date: string, isWarmup = false) => ({
    exerciseId,
    exerciseName: exerciseId.toUpperCase(),
    date,
    isWarmup,
  });
  const rows = [
    row('bench', '2026-11-16'),
    row('bench', '2026-11-16'),
    row('bench', '2026-11-24'),
    row('fly', '2026-11-25'),
    row('dip', '2026-11-26'),
    row('bench', '2026-11-26', true), // warm-up: ignored
  ];

  test('this week and weekly average (same numbers feed chart and map)', () => {
    const { thisWeek, average } = muscleSetStats(rows, muscles, '2026-11-16', '2026-11-29', 1);
    expect(thisWeek.get('chest')).toBe(1 + 1 + 0.5); // bench + fly + dip(secondary)
    expect(thisWeek.get('triceps')).toBe(0.5 + 1);
    expect(average.get('chest')).toBe((3 + 1 + 0.5) / 2);
    expect(average.get('triceps')).toBe((1.5 + 1) / 2);
  });

  test('top exercises: weighted, sorted, limited; warm-ups ignored', () => {
    const top = topExercisesForMuscles(rows, muscles, ['chest'], 2);
    expect(top).toEqual([
      { exerciseId: 'bench', name: 'BENCH', sets: 3 },
      { exerciseId: 'fly', name: 'FLY', sets: 1 },
    ]);
  });

  test('several groups: an exercise counts once at its strongest role', () => {
    const top = topExercisesForMuscles(rows, muscles, ['chest', 'triceps']);
    expect(top.find((t) => t.exerciseId === 'dip')?.sets).toBe(1);
    expect(top.find((t) => t.exerciseId === 'bench')?.sets).toBe(3);
  });
});
