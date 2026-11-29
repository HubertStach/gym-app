import { act, fireEvent, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';

import { db } from '@/data/db';
import { bodyRepo } from '@/data/repositories/bodyRepo';
import { profileRepo } from '@/data/repositories/profileRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { bodyMeasurements, exercises, scheduleRules, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { ThemeSchemeContext } from '@/ui';
import { seedHistory } from '@/test/factories';
import { renderWithSafeArea } from '@/test/render';

import { AnalyticsScreen } from '../AnalyticsScreen';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const t = pl.analytics;
const ex = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;
const layout = (testID: string) =>
  fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { width: 320 } } });
const section = (s: keyof typeof t.sections) =>
  fireEvent.press(screen.getByTestId(`analytics-section-${s}`));

beforeEach(() => {
  jest.clearAllMocks();
  // all timers fake: chart animations (rAF via setTimeout) are flushed in afterEach
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 12) }); // Wed 2.12.2026
  db.delete(workoutSessions).run();
  db.delete(bodyMeasurements).run();
  db.delete(scheduleRules).run();
});
afterEach(async () => {
  await act(() => jest.runAllTimers());
  jest.useRealTimers();
});

test('AC: every section has a readable empty state', async () => {
  await renderWithSafeArea(<AnalyticsScreen />);
  expect(await screen.findByText(t.emptyWorkout)).toBeTruthy();
  await section('body');
  expect(await screen.findByText(t.emptyBody)).toBeTruthy();
  await section('volume');
  expect(screen.getByText(t.emptyWorkout)).toBeTruthy();
  await section('regularity');
  expect(screen.getByText(t.emptyWorkout)).toBeTruthy();
});

test('strength: exercises with trend; tap opens exercise progress', async () => {
  seedHistory(db, { count: 10, startDate: '2026-11-01', exerciseKeys: ['bench_press', 'plank'] });
  await renderWithSafeArea(<AnalyticsScreen />);
  const row = await screen.findByTestId(`strength-row-${ex('bench_press')}`);
  // weight 40 → 42,25 kg over 10 sessions at the same reps → e1RM +5,6%
  expect(screen.getByTestId(`strength-change-${ex('bench_press')}`)).toHaveTextContent('+5,6%');
  expect(screen.getByText(/maks\. czas 60 s/)).toBeTruthy(); // plank: duration metric
  await fireEvent.press(row);
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/analytics/exercise/[id]',
    params: { id: ex('bench_press') },
  });
});

test('body: changes, BMI and the weight chart', async () => {
  profileRepo.upsert(db, {
    name: 'H',
    sex: 'male',
    birthDate: '1993-01-01',
    heightCm: 180,
    goal: 'strength',
  });
  bodyRepo.upsertMeasurement(db, { date: '2026-09-01', weightKg: 84 });
  bodyRepo.upsertMeasurement(db, { date: '2026-11-01', weightKg: 82 });
  bodyRepo.upsertMeasurement(db, { date: '2026-12-01', weightKg: 81, waistCm: 85 });
  await renderWithSafeArea(<AnalyticsScreen />);
  await section('body');
  expect(await screen.findByTestId('body-change-30')).toHaveTextContent('−1 kg (−1,2%)');
  expect(screen.getByTestId('body-change-90')).toHaveTextContent('−3 kg (−3,6%)');
  expect(screen.getByTestId('body-bmi')).toHaveTextContent('25');
  await layout('chart-weight-plot');
  expect(screen.getByTestId('chart-weight-tooltip')).toHaveTextContent('01.12: 81 kg');
});

test('volume and regularity with data; charts render in both themes', async () => {
  seedHistory(db, { count: 12, startDate: '2026-10-28', everyDays: 3 });
  scheduleRepo.createRule(db, {
    kind: 'weekly',
    planIds: ['nonexistent-plan-is-hidden'],
    weekdays: [1],
    startDate: '2026-11-01',
    endDate: null,
    isActive: true,
  });
  for (const scheme of ['light', 'dark'] as const) {
    const { unmount } = await renderWithSafeArea(
      <ThemeSchemeContext.Provider value={scheme}>
        <AnalyticsScreen />
      </ThemeSchemeContext.Provider>,
    );
    await screen.findByTestId(`strength-row-${ex('bench_press')}`);
    await section('volume');
    await layout('chart-muscles-plot');
    await layout('chart-volume-plot');
    expect(screen.getByTestId('chart-muscles')).toBeTruthy();

    await section('regularity');
    expect(await screen.findByTestId('reg-streak')).toHaveTextContent(t.streakValue(6)); // weeks of 26.10 … 30.11
    expect(screen.getByTestId('reg-adherence')).toHaveTextContent(t.noPlanned);
    await layout('chart-sessions-plot');
    await unmount();
  }
});

test('volume: body map follows the average / last-week switch (same data as the bars)', async () => {
  // sessions 28.10 … 30.11 every 3 days → the last week (30.11 …) has one bench session
  seedHistory(db, {
    count: 12,
    startDate: '2026-10-28',
    everyDays: 3,
    exerciseKeys: ['bench_press'],
  });
  await renderWithSafeArea(<AnalyticsScreen />);
  await screen.findByTestId(`strength-row-${ex('bench_press')}`);
  await section('volume');
  await layout('chart-muscles-plot');
  const label = () => String(screen.getByTestId('muscle-map').props.accessibilityLabel);
  expect(label()).toContain('Klatka piersiowa');
  await fireEvent.press(screen.getByText(t.mapLastWeek));
  expect(label()).toContain('Klatka piersiowa');
});
