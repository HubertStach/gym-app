import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, workoutSessions } from '@/data/schema';
import { ExerciseDetails } from '@/features/exercises/ExerciseDetails';
import { pl } from '@/i18n/pl';
import { seedExerciseSessions, seedStagnantBench } from '@/test/factories';

import { ExerciseProgress } from '../ExerciseProgress';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
}));

const t = pl.analytics;
const ex = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;
const layout = (id: string) =>
  fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { width: 320 } } });

/** Finished session of one exercise on day `d` of November with the given sets. */
function log(key: string, d: number, sets: [number, number][]) {
  const planId = planRepo.create(db, { name: 'P', color: 'red' });
  planRepo.addExercises(db, planId, [ex(key)]);
  const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, d, 18) });
  const se = sessionRepo.getFull(db, id)!.exercises[0]!;
  se.sets.forEach((s, i) => {
    const v = sets[i];
    if (!v) return sessionRepo.deleteSet(db, s.id);
    sessionRepo.updateSet(db, s.id, { weightKg: v[0], reps: v[1] });
    sessionRepo.completeSet(db, s.id, new Date(2026, 10, d, 18, 5));
  });
  sessionRepo.finish(db, id, new Date(2026, 10, d, 19));
  return id;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 12) });
  db.delete(workoutSessions).run();
});
afterEach(async () => {
  await act(() => jest.runAllTimers());
  jest.useRealTimers();
});

test('AC: chart, records and recent sessions match a hand-computed example', async () => {
  // 20.11: 80×5 (e1RM 93,33) + 85×3 (93,5) → best 93,5; volume 655
  // 25.11: 82,5×5 → e1RM 96,25; volume 412,5
  log('bench_press', 20, [
    [80, 5],
    [85, 3],
  ]);
  const second = log('bench_press', 25, [[82.5, 5]]);
  await render(<ExerciseProgress id={ex('bench_press')} />);
  await screen.findByTestId('progress-chart-plot');
  await layout('progress-chart-plot');
  expect(screen.getByTestId('progress-chart-tooltip')).toHaveTextContent('25.11: 96,3 kg');

  await fireEvent.press(screen.getByTestId('metric-top'));
  expect(screen.getByTestId('progress-chart-tooltip')).toHaveTextContent('25.11: 82,5 kg');
  await fireEvent.press(screen.getByTestId('metric-volume'));
  expect(screen.getByTestId('progress-chart-tooltip')).toHaveTextContent('25.11: 412,5 kg');

  expect(screen.getByTestId('record-max_weight')).toHaveTextContent('85 kg · 20.11.2026');
  expect(screen.getByTestId('record-max_e1rm')).toHaveTextContent('96,3 kg · 25.11.2026');
  expect(screen.getByTestId('record-max_reps')).toHaveTextContent('5 · 20.11.2026');
  expect(screen.getByTestId('record-max_session_volume')).toHaveTextContent('655 kg · 20.11.2026');
  expect(screen.getByText('80 × 5, 85 × 3')).toBeTruthy();
  await fireEvent.press(screen.getByTestId(`recent-${second}`));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/sessions/[id]', params: { id: second } });
});

test('bodyweight without bodyweight on the session day → max reps instead of e1RM', async () => {
  log('pull_up', 20, [
    [0, 8],
    [0, 10],
  ]);
  await render(<ExerciseProgress id={ex('pull_up')} />);
  expect(await screen.findByText(t.noBodyweightHint)).toBeTruthy();
  expect(screen.queryByTestId('metric-e1rm')).toBeNull();
  await layout('progress-chart-plot');
  expect(screen.getByTestId('progress-chart-tooltip')).toHaveTextContent('20.11: 10');
  expect(screen.queryByTestId('record-max_e1rm')).toBeNull();
});

test('no history: empty state; exercise details link to progress and show records', async () => {
  await render(<ExerciseProgress id={ex('deadlift')} />);
  expect(await screen.findByText(t.emptyWorkout)).toBeTruthy();
  await screen.unmount();

  log('deadlift', 22, [[140, 3]]);
  await render(<ExerciseDetails id={ex('deadlift')} />);
  expect(await screen.findByTestId('record-max_weight')).toHaveTextContent('140 kg · 22.11.2026');
  await fireEvent.press(screen.getByTestId('exercise-progress'));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/analytics/exercise/[id]',
    params: { id: ex('deadlift') },
  });
});

test('stagnation: badge "since" the last best; none while progressing', async () => {
  seedStagnantBench(db); // best 20.10.2026, today (fake) 2.12.2026
  await render(<ExerciseProgress id={ex('bench_press')} />);
  expect(await screen.findByTestId('progress-stagnation')).toHaveTextContent(
    pl.stagnation.since('20.10.2026'),
  );
});

test('no stagnation badge for a progressing exercise', async () => {
  seedExerciseSessions(db, 'bench_press', [
    ['2026-11-03', 80, 5],
    ['2026-11-10', 85, 5],
    ['2026-11-17', 90, 5],
    ['2026-11-24', 95, 5],
    ['2026-11-30', 100, 5],
  ]);
  await render(<ExerciseProgress id={ex('bench_press')} />);
  await screen.findByTestId('progress-chart');
  expect(screen.queryByTestId('progress-stagnation')).toBeNull();
});
