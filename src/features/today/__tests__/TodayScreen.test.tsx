import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, workoutPlans, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { TodayScreen } from '../TodayScreen';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const t = pl.today;
const lastAlert = () => jest.mocked(Alert.alert).mock.lastCall!;
const pressAlert = (label: string) =>
  act(() => (lastAlert()[2] as AlertButton[]).find((b) => b.text === label)!.onPress!());
const sessions = () => db.select().from(workoutSessions).all();

function makePlan() {
  const id = planRepo.create(db, { name: 'Push', color: '#EF4444' });
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!;
  planRepo.addExercises(db, id, [bench.id]);
  return id;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutSessions).run();
  db.delete(workoutPlans).run();
});

test('start from a plan opens the workout', async () => {
  const planId = makePlan();
  await render(<TodayScreen />);
  await fireEvent.press(await screen.findByTestId(`start-plan-${planId}`));
  expect(sessions()).toHaveLength(1);
  expect(sessionRepo.getFull(db, sessions()[0]!.id)!.exercises).toHaveLength(1);
  expect(router.push).toHaveBeenCalledWith('/workout/active');
});

test('empty workout', async () => {
  await render(<TodayScreen />);
  expect(await screen.findByText(t.noPlans)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('start-empty'));
  expect(sessions()[0]).toMatchObject({ planId: null, finishedAt: null });
});

test('banner resumes or discards the unfinished workout', async () => {
  const planId = makePlan();
  const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, 29, 18, 5) });
  await render(<TodayScreen />);
  expect(await screen.findByText(t.resumeMessage('Push', '18:05'))).toBeTruthy();

  await fireEvent.press(screen.getByTestId('resume-workout'));
  expect(router.push).toHaveBeenCalledWith('/workout/active');

  await fireEvent.press(screen.getByTestId('resume-discard'));
  expect(sessionRepo.getFull(db, id)).not.toBeNull();
  await pressAlert(t.discard);
  expect(sessionRepo.getFull(db, id)).toBeNull();
});

test('second start: resume, or discard the old one and start new', async () => {
  const planId = makePlan();
  const old = sessionRepo.start(db, { planId: null, now: new Date(2026, 10, 29, 17) });
  await render(<TodayScreen />);

  await fireEvent.press(await screen.findByTestId(`start-plan-${planId}`));
  expect(lastAlert()[0]).toBe(t.inProgressTitle);
  await pressAlert(t.resume);
  expect(router.push).toHaveBeenLastCalledWith('/workout/active');
  expect(sessions().map((s) => s.id)).toEqual([old]);

  await fireEvent.press(screen.getByTestId(`start-plan-${planId}`));
  await pressAlert(t.discardAndStart);
  expect(sessions()).toHaveLength(1);
  expect(sessions()[0]).toMatchObject({ planId, finishedAt: null });
  expect(sessions()[0]!.id).not.toBe(old);
});
