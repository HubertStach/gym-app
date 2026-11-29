import { fireEvent, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, scheduleRules, workoutPlans, workoutSessions } from '@/data/schema';
import { renderWithSafeArea } from '@/test/render';

import { CalendarScreen } from '../CalendarScreen';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

let A: string;
let B: string;

/** Plans A (Mon/Wed/Fri) and B (Tue) from Mon 30.11; A done on 30.11; today = Wed 2.12. */
function setup() {
  db.delete(workoutSessions).run();
  db.delete(scheduleRules).run();
  db.delete(workoutPlans).run();
  A = planRepo.create(db, { name: 'A', color: '#EF4444' });
  B = planRepo.create(db, { name: 'B', color: '#3B82F6' });
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!;
  planRepo.addExercises(db, A, [bench.id]);
  const rule = { weekdays: [1, 3, 5], startDate: '2026-11-30', endDate: null, isActive: true };
  scheduleRepo.createRule(db, { ...rule, kind: 'weekly', planIds: [A] });
  scheduleRepo.createRule(db, { ...rule, kind: 'weekly', planIds: [B], weekdays: [2] });

  const s = sessionRepo.start(db, { planId: A, now: new Date(2026, 10, 30, 18) });
  const set = sessionRepo.getFull(db, s)!.exercises[0]!.sets[0]!;
  sessionRepo.updateSet(db, set.id, { weightKg: 60, reps: 5 });
  sessionRepo.completeSet(db, set.id, new Date(2026, 10, 30, 18, 5));
  sessionRepo.finish(db, s, new Date(2026, 10, 30, 19));
}

const dot = (date: string, kind: string) => screen.queryAllByTestId(`cal-dot-${date}-${kind}`);
const occurrencesOn = (date: string) =>
  scheduleRepo
    .buildSchedule(
      scheduleRepo.listRules(db),
      scheduleRepo.listEntries(db, '2026-11-01', '2026-12-31'),
      [],
      planRepo.list(db, { includeArchived: true }),
      '2026-11-01',
      '2026-12-31',
      '2026-12-02',
    )
    .occurrences.filter((o) => o.date === date)
    .map((o) => o.planName);

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 2, 12),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'],
  });
  setup();
});
afterEach(() => jest.useRealTimers());

test('AC: done = filled dot, past planned without workout = red, future = outline', async () => {
  await renderWithSafeArea(<CalendarScreen />);
  expect(await screen.findByTestId('cal-day-2026-12-02')).toBeTruthy();
  expect(dot('2026-11-30', 'done')).toHaveLength(1);
  expect(dot('2026-11-30', 'missed')).toHaveLength(0);
  expect(dot('2026-12-01', 'missed')).toHaveLength(1);
  expect(dot('2026-12-02', 'planned')).toHaveLength(1);
  expect(dot('2026-12-04', 'planned')).toHaveLength(1);
});

test('day list: today offers start; skip removes the dot', async () => {
  const { unmount } = await renderWithSafeArea(<CalendarScreen />);
  expect(await screen.findByTestId('occurrence-2026-12-02-A')).toBeTruthy();
  expect(screen.getByText('Rozpocznij')).toBeTruthy();

  await fireEvent.press(screen.getAllByTestId('cal-day-2026-12-04')[0]!);
  expect(screen.queryByText('Rozpocznij')).toBeNull(); // not today
  await fireEvent.press(screen.getByTestId('skip-2026-12-04-A'));
  expect(occurrencesOn('2026-12-04')).toEqual([]);

  await unmount(); // live updates are not simulated in Jest: remount to re-read
  await renderWithSafeArea(<CalendarScreen />);
  await screen.findByTestId('cal-day-2026-12-04');
  expect(dot('2026-12-04', 'planned')).toHaveLength(0);
});

test('AC: move to another day moves the dot', async () => {
  const { unmount } = await renderWithSafeArea(<CalendarScreen />);
  await fireEvent.press(await screen.findByTestId('move-2026-12-02-A'));
  const targets = screen.getAllByTestId('cal-day-2026-12-03'); // main + modal calendar
  await fireEvent.press(targets[targets.length - 1]!);
  expect(occurrencesOn('2026-12-02')).toEqual([]);
  expect(occurrencesOn('2026-12-03')).toEqual(['A']);

  await unmount();
  await renderWithSafeArea(<CalendarScreen />);
  await screen.findByTestId('cal-day-2026-12-03');
  expect(dot('2026-12-02', 'planned')).toHaveLength(0);
  expect(dot('2026-12-03', 'planned')).toHaveLength(1);
});

test('+ schedule a workout on the selected day', async () => {
  await renderWithSafeArea(<CalendarScreen />);
  await fireEvent.press(await screen.findByTestId('schedule-plan'));
  await fireEvent.press(screen.getByTestId('pick-plan-B'));
  expect(occurrencesOn('2026-12-02')).toEqual(['A', 'B']);
});
