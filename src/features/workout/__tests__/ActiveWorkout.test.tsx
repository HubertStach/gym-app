import { render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { ActiveWorkout } from '../ActiveWorkout';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: {} }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ActiveWorkout />
    </SafeAreaProvider>,
  );

test('no active session → empty state', async () => {
  await renderScreen();
  expect(await screen.findByText(pl.workout.noActiveTitle)).toBeTruthy();
});

test('active session: plan name, exercise cards, targets and previous values', async () => {
  const planId = planRepo.create(db, { name: 'Push', color: '#EF4444' });
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!;
  planRepo.addExercises(db, planId, [bench.id]);
  const first = sessionRepo.start(db, { planId, now: new Date(2026, 10, 20, 18) });
  const set = sessionRepo.getFull(db, first)!.exercises[0]!.sets[0]!;
  sessionRepo.updateSet(db, set.id, { weightKg: 80, reps: 5 });
  sessionRepo.completeSet(db, set.id, new Date(2026, 10, 20, 18, 5));
  sessionRepo.finish(db, first, new Date(2026, 10, 20, 19));
  sessionRepo.start(db, { planId, now: new Date(2026, 10, 25, 18) });

  await renderScreen();
  expect(await screen.findByText('Push')).toBeTruthy();
  expect(screen.getByTestId('workout-exercise-bench_press')).toBeTruthy();
  expect(screen.getByText(pl.workout.repsTarget('8–12'))).toBeTruthy();
  // "previous" = same-index set only (sets 2–3 had no counterpart last time)
  expect(screen.getAllByText('80 × 5')).toHaveLength(1);
  expect(screen.getAllByText('—')).toHaveLength(2);
  // …but the fields are prefilled from the last set
  expect(screen.getByTestId('set-2-weight')).toHaveDisplayValue('80');
  expect(screen.getAllByTestId(/^set-row-/)).toHaveLength(3);
});
