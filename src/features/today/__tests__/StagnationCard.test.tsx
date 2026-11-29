import { fireEvent, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';

import { db } from '@/data/db';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { exercises, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { renderWithSafeArea } from '@/test/render';
import { seedExerciseSessions, seedStagnantBench } from '@/test/factories';

import { StagnationCard } from '../StagnationCard';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

const t = pl.stagnation;
const BENCH = 'Wyciskanie sztangi na ławce płaskiej';
const idOf = (key: string) =>
  db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 12), doNotFake: ['setTimeout', 'clearTimeout'] });
  db.delete(workoutSessions).run();
  settingsRepo.set(db, 'stagnationDismissed', {});
});
afterEach(() => jest.useRealTimers());

test('no history → no card', async () => {
  await renderWithSafeArea(<StagnationCard />);
  expect(screen.queryByTestId('stagnation-card')).toBeNull();
});

test('a stuck exercise: weeks since the best, sessions since, and the "vary" advice', async () => {
  seedStagnantBench(db); // best 20.10 → 43 days = 6 weeks, 4 sessions since
  await renderWithSafeArea(<StagnationCard />);
  expect(await screen.findByTestId(`stagnation-${idOf('bench_press')}`)).toHaveTextContent(
    t.item(BENCH, 6, 4),
  );
  expect(screen.getByTestId('stagnation-advice')).toHaveTextContent(t.advice.variation);
});

test('three stuck exercises → deload advice; the card lists at most 3', async () => {
  seedStagnantBench(db);
  for (const key of ['back_squat', 'overhead_press', 'barbell_row', 'deadlift']) {
    seedExerciseSessions(db, key, [
      ['2026-10-20', 110, 5],
      ['2026-11-10', 100, 5],
      ['2026-11-17', 100, 5],
      ['2026-11-24', 100, 5],
      ['2026-11-30', 100, 5],
    ]);
  }
  await renderWithSafeArea(<StagnationCard />);
  await screen.findByTestId('stagnation-card');
  expect(screen.getByTestId('stagnation-advice')).toHaveTextContent(t.advice.deload);
  expect(screen.getAllByTestId(/^stagnation-[0-9a-f-]{36}$/)).toHaveLength(3);
});

test('a progressing exercise is not listed', async () => {
  seedExerciseSessions(db, 'bench_press', [
    ['2026-11-03', 80, 5],
    ['2026-11-10', 85, 5],
    ['2026-11-17', 90, 5],
    ['2026-11-24', 95, 5],
    ['2026-11-30', 100, 5],
  ]);
  await renderWithSafeArea(<StagnationCard />);
  expect(screen.queryByTestId('stagnation-card')).toBeNull();
});

test('"Hide for 2 weeks" snoozes the shown exercises until the day 14 days ahead', async () => {
  seedStagnantBench(db);
  await renderWithSafeArea(<StagnationCard />);
  await fireEvent.press(await screen.findByTestId('stagnation-hide'));
  expect(settingsRepo.get(db, 'stagnationDismissed', {})).toEqual({
    [idOf('bench_press')]: '2026-12-16',
  });
});

test('a snoozed exercise stays hidden', async () => {
  seedStagnantBench(db);
  settingsRepo.set(db, 'stagnationDismissed', { [idOf('bench_press')]: '2026-12-16' });
  await renderWithSafeArea(<StagnationCard />);
  expect(screen.queryByTestId('stagnation-card')).toBeNull();
});
