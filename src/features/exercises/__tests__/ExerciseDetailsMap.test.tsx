import { render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';

import { db } from '@/data/db';
import { exercises } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { ExerciseDetails } from '../ExerciseDetails';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

const idOf = (key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

test('bench press: map lists chest, triceps and shoulders; nothing is off-map', async () => {
  await render(<ExerciseDetails id={idOf('bench_press')} />);
  const map = await screen.findByTestId('exercise-muscle-map');
  const label = String(map.props.accessibilityLabel);
  for (const name of ['Klatka piersiowa', 'Triceps', 'Barki']) expect(label).toContain(name);
  expect(screen.queryByTestId('exercise-not-on-map')).toBeNull();
});

test('cardio exercise: muscle without a map representation is listed as text', async () => {
  await render(<ExerciseDetails id={idOf('treadmill')} />);
  expect(await screen.findByTestId('exercise-not-on-map')).toHaveTextContent(
    pl.exercises.notOnMap('Kondycja'),
  );
  expect(screen.getByLabelText(pl.muscleMap.labelEmpty)).toBeTruthy();
});
