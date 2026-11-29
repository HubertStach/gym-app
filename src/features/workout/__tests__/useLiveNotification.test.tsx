import WorkoutLive from '@modules/workout-live';
import { act, render } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { Alert, type AlertButton } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { exercises, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { LiveNotificationSync } from '../useLiveNotification';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

const native = WorkoutLive as jest.Mocked<typeof WorkoutLive>;
const ex = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;
const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

function startPlan() {
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  planRepo.addExercises(db, planId, [ex('bench_press')]);
  return sessionRepo.start(db, { planId, now: new Date() });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutSessions).run();
  settingsRepo.set(db, 'liveNotificationEnabled', true);
  settingsRepo.set(db, 'liveNotificationAsked', true);
});

test('active session → showWorkout with plan title and progress (hide: liveNotification.test)', async () => {
  const id = startPlan();
  await render(<LiveNotificationSync />);
  await flush();
  expect(native.showWorkout).toHaveBeenCalledWith(
    expect.objectContaining({
      sessionId: id,
      title: 'Push',
      subtitle: expect.stringMatching(/^0\/3 serii/),
    }),
  );
});

test('feature switched off → nothing shown', async () => {
  settingsRepo.set(db, 'liveNotificationEnabled', false);
  startPlan();
  await render(<LiveNotificationSync />);
  await flush();
  expect(native.showWorkout).not.toHaveBeenCalled();
});

test('first workout: explains and asks for permission once', async () => {
  settingsRepo.set(db, 'liveNotificationAsked', false);
  startPlan();
  const { rerender } = await render(<LiveNotificationSync />);
  await flush();
  await rerender(<LiveNotificationSync />);
  await flush();
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  const [title, , buttons] = jest.mocked(Alert.alert).mock.lastCall!;
  expect(title).toBe(pl.workout.live.permissionTitle);
  expect((buttons as AlertButton[]).map((b) => b.text)).toEqual([
    pl.workout.live.permissionLater,
    pl.workout.live.permissionAllow,
  ]);
  expect(settingsRepo.get(db, 'liveNotificationAsked', false)).toBe(true);
});
