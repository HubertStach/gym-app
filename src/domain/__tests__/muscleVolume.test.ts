import { setsPerMuscle, weeklySetsPerMuscle, type MuscleRef } from '../muscleVolume';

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
