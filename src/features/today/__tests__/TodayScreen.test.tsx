import { act, fireEvent, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { profileRepo } from '@/data/repositories/profileRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, scheduleRules, workoutPlans, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { renderWithSafeArea } from '@/test/render';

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

let A: string;
/** Plan A (bench) on Mon/Wed/Fri from Mon 30.11; today = Wed 2.12.2026. */
function scheduleA() {
  A = planRepo.create(db, { name: 'A', color: '#EF4444' });
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!;
  planRepo.addExercises(db, A, [bench.id]);
  scheduleRepo.createRule(db, {
    kind: 'weekly',
    planIds: [A],
    weekdays: [1, 3, 5],
    startDate: '2026-11-30',
    endDate: null,
    isActive: true,
  });
}
function finish(id: string, at: Date) {
  const set = sessionRepo.getFull(db, id)!.exercises[0]!.sets[0]!;
  sessionRepo.updateSet(db, set.id, { weightKg: 60, reps: 5 });
  sessionRepo.completeSet(db, set.id, at);
  sessionRepo.finish(db, id, new Date(at.getTime() + 3_600_000));
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({
    now: new Date(2026, 11, 2, 12),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'],
  });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutSessions).run();
  db.delete(scheduleRules).run();
  db.delete(workoutPlans).run();
});
afterEach(() => jest.useRealTimers());

test('greeting with the user name', async () => {
  profileRepo.upsert(db, {
    name: 'Hubert',
    sex: 'male',
    birthDate: '1993-01-01',
    heightCm: 180,
    goal: 'strength',
  });
  await renderWithSafeArea(<TodayScreen />);
  expect(await screen.findByText(t.greeting('Hubert'))).toBeTruthy();
});

test('AC: today’s plan starts with one tap; after the workout the card shows "done"', async () => {
  scheduleA();
  const { unmount } = await renderWithSafeArea(<TodayScreen />);
  await fireEvent.press(await screen.findByTestId('today-start-A'));
  expect(sessions()).toHaveLength(1);
  expect(sessions()[0]).toMatchObject({ planId: A, date: '2026-12-02' });
  expect(router.push).toHaveBeenCalledWith('/workout/active');

  finish(sessions()[0]!.id, new Date(2026, 11, 2, 12, 5));
  await unmount(); // live refresh is not simulated in Jest
  await renderWithSafeArea(<TodayScreen />);
  expect(await screen.findByTestId('today-done-A')).toHaveTextContent(t.doneMark);
  expect(screen.queryByTestId('today-start-A')).toBeNull();
  expect(screen.getByTestId('last-workout')).toBeTruthy();
});

test('week bar, progress and the next 3 workouts', async () => {
  scheduleA();
  // Monday done, Wednesday (today) planned, Friday planned
  const mon = sessionRepo.start(db, { planId: A, now: new Date(2026, 10, 30, 18) });
  finish(mon, new Date(2026, 10, 30, 18, 5));
  await renderWithSafeArea(<TodayScreen />);
  await screen.findByTestId('today-start-A');
  expect(screen.getByTestId('week-dot-2026-11-30-done')).toBeTruthy();
  expect(screen.getByTestId('week-dot-2026-12-04-planned')).toBeTruthy();
  expect(screen.getByTestId('week-progress')).toHaveTextContent(t.weekProgress(1, 3));
  expect(screen.getAllByTestId('upcoming-item')).toHaveLength(3); // Fri, Mon, Wed
  expect(screen.getByText('piątek, 4 grudnia')).toBeTruthy();
});

test('rest day: start any plan or an empty workout', async () => {
  await renderWithSafeArea(<TodayScreen />);
  expect(await screen.findByText(t.restDay)).toBeTruthy();
  expect(screen.getByText(t.noUpcoming)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('today-start-any'));
  await fireEvent.press(screen.getByTestId('pick-start-empty'));
  expect(sessions()[0]).toMatchObject({ planId: null, finishedAt: null });
});

test('banner resumes or discards the unfinished workout', async () => {
  scheduleA();
  const id = sessionRepo.start(db, { planId: A, now: new Date(2026, 11, 2, 11, 5) });
  await renderWithSafeArea(<TodayScreen />);
  expect(await screen.findByText(t.resumeMessage('A', '11:05'))).toBeTruthy();
  await fireEvent.press(screen.getByTestId('resume-workout'));
  expect(router.push).toHaveBeenCalledWith('/workout/active');
  await fireEvent.press(screen.getByTestId('resume-discard'));
  await pressAlert(t.discard);
  expect(sessionRepo.getFull(db, id)).toBeNull();
});

test('second start: resume, or discard the old one and start new', async () => {
  scheduleA();
  const old = sessionRepo.start(db, { planId: null, now: new Date(2026, 11, 2, 10) });
  await renderWithSafeArea(<TodayScreen />);
  await fireEvent.press(await screen.findByTestId('today-start-A'));
  expect(lastAlert()[0]).toBe(t.inProgressTitle);
  await pressAlert(t.resume);
  expect(sessions().map((s) => s.id)).toEqual([old]);

  await fireEvent.press(screen.getByTestId('today-start-A'));
  await pressAlert(t.discardAndStart);
  expect(sessions()).toHaveLength(1);
  expect(sessions()[0]).toMatchObject({ planId: A, finishedAt: null });
});
