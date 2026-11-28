import { fireEvent, render, screen } from '@testing-library/react-native';

import { db } from '@/data/db';
import { exerciseRepo } from '@/data/repositories/exerciseRepo';
import { pl } from '@/i18n/pl';

import { ExerciseList } from '../ExerciseList';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

const rowIds = () =>
  screen.queryAllByTestId(/^exercise-row-/).map((n) => String(n.props.testID).slice(13));

test('search "wyciskanie" finds "Wyciskanie…" exercises', async () => {
  await render(<ExerciseList />);
  await screen.findByTestId('exercise-row-bench_press');
  await fireEvent.changeText(screen.getByTestId('exercise-search'), 'wyciskanie');
  expect(screen.getByText('Wyciskanie sztangi na ławce płaskiej')).toBeTruthy();
  expect(screen.queryByText('Martwy ciąg klasyczny')).toBeNull();
});

// Ordering (primary first) is asserted on buildList in exerciseRepo.test — FlashList recycles
// cells, so render-tree order is not list order.
test('muscle chip "Biceps" keeps only exercises that train biceps', async () => {
  await render(<ExerciseList />);
  await screen.findByTestId('exercise-row-bench_press');
  await fireEvent.press(screen.getByTestId('filter-muscle-biceps'));

  const expected = exerciseRepo.list(db, { muscleIds: ['biceps'] }).map((x) => x.seedKey);
  const ids = rowIds();
  expect(ids).toEqual(expect.arrayContaining(['barbell_curl', 'pull_up']));
  expect(ids.every((id) => expected.includes(id))).toBe(true);
  expect(ids).not.toContain('deadlift');
});

test('no results shows the empty state', async () => {
  await render(<ExerciseList />);
  await screen.findByTestId('exercise-row-bench_press');
  await fireEvent.changeText(screen.getByTestId('exercise-search'), 'zzzz');
  expect(screen.getByText(pl.exercises.emptyTitle)).toBeTruthy();
});
