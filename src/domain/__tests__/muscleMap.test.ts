import {
  exerciseMapData,
  heatLabels,
  MUSCLE_TO_SLUGS,
  PER_WORKOUT_THRESHOLDS,
  slugToMuscleGroups,
  volumeMapData,
} from '../muscleMap';
import { seedMuscleGroups } from '@/data/seed/muscleGroups';

const sorted = <T extends { slug: string }>(a: T[]) =>
  [...a].sort((x, y) => x.slug.localeCompare(y.slug));

test('every seeded muscle group has a mapping entry and vice versa', () => {
  expect(Object.keys(MUSCLE_TO_SLUGS).sort()).toEqual(seedMuscleGroups.map((g) => g.id).sort());
});

test('every mapped slug exists in the library body assets', () => {
  const names = ['bodyFront', 'bodyBack', 'bodyFemaleFront', 'bodyFemaleBack'] as const;
  const known = new Set(
    names.flatMap((n) => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require(`react-native-body-highlighter/dist/assets/${n}`);
      return (mod[n] as { slug: string }[]).map((p) => p.slug);
    }),
  );
  for (const slug of Object.values(MUSCLE_TO_SLUGS).flat()) expect(known.has(slug)).toBe(true);
});

describe('exerciseMapData', () => {
  test('primary = 2, secondary = 1, unmapped groups skipped', () => {
    const data = exerciseMapData([
      { muscleGroupId: 'chest', role: 'primary' },
      { muscleGroupId: 'triceps', role: 'secondary' },
      { muscleGroupId: 'cardio', role: 'primary' },
    ]);
    expect(sorted(data)).toEqual([
      { slug: 'chest', intensity: 2 },
      { slug: 'triceps', intensity: 1 },
    ]);
  });

  test('groups sharing a slug → max', () => {
    const data = exerciseMapData([
      { muscleGroupId: 'front_delts', role: 'secondary' },
      { muscleGroupId: 'side_delts', role: 'primary' },
    ]);
    expect(data).toEqual([{ slug: 'deltoids', intensity: 2 }]);
  });
});

describe('volumeMapData', () => {
  const level = (sets: number) => volumeMapData(new Map([['chest', sets]]))[0]?.intensity;
  test.each([
    [0, undefined],
    [0.5, 1],
    [4, 1],
    [4.5, 2],
    [9, 2],
    [14, 3],
    [15, 4],
    [20, 4],
    [21, 5],
  ])('%s sets → %s', (sets, expected) => expect(level(sets)).toBe(expected));

  test('shared slug takes the max, not the sum', () => {
    const data = volumeMapData(
      new Map([
        ['lats', 3],
        ['upper_back', 10],
      ]),
    );
    expect(data).toEqual([{ slug: 'upper-back', intensity: 3 }]);
  });

  test('custom thresholds, unmapped muscles ignored', () => {
    const data = volumeMapData(
      new Map([
        ['abs', 6],
        ['cardio', 99],
      ]),
      [0, 2, 5, 8, 12],
    );
    expect(data).toEqual([{ slug: 'abs', intensity: 3 }]);
  });
});

test('slugToMuscleGroups', () => {
  expect(slugToMuscleGroups('deltoids').sort()).toEqual([
    'front_delts',
    'rear_delts',
    'side_delts',
  ]);
  expect(slugToMuscleGroups('upper-back').sort()).toEqual(['lats', 'upper_back']);
  expect(slugToMuscleGroups('head')).toEqual([]);
});

test('heatLabels follow the thresholds', () => {
  expect(heatLabels()).toEqual(['1–4', '5–9', '10–14', '15–20', '20+']);
  expect(heatLabels(PER_WORKOUT_THRESHOLDS)).toEqual(['1–2', '3–5', '6–8', '9–12', '12+']);
});
