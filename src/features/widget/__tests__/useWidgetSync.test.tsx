import { act, render } from '@testing-library/react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { scheduleRules, workoutPlans } from '@/data/schema';

import { writeSnapshot } from '../widgetStore';
import { WIDGET_DEBOUNCE_MS, WidgetSync } from '../useWidgetSync';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('react-native-android-widget', () => ({
  ...jest.requireActual('react-native-android-widget'),
  requestWidgetUpdate: jest.fn(() => Promise.resolve()),
}));
jest.mock('../widgetStore', () => ({
  writeSnapshot: jest.fn(() => Promise.resolve()),
  readSnapshot: jest.fn(() => Promise.resolve(null)),
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 12) });
  db.delete(scheduleRules).run();
  db.delete(workoutPlans).run();
});
afterEach(() => jest.useRealTimers());

test('writes the snapshot once after the debounce and updates both widgets', async () => {
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  scheduleRepo.createRule(db, {
    kind: 'weekly',
    planIds: [planId],
    weekdays: [3],
    startDate: '2026-01-01',
    endDate: null,
    isActive: true,
  });
  await render(<WidgetSync />);
  expect(writeSnapshot).not.toHaveBeenCalled(); // debounced

  await act(() => jest.advanceTimersByTimeAsync(WIDGET_DEBOUNCE_MS + 10));
  expect(writeSnapshot).toHaveBeenCalledTimes(1);
  const snapshot = jest.mocked(writeSnapshot).mock.calls[0]![0];
  expect(snapshot.days.find((d) => d.date === '2026-12-02')!.plans[0]).toMatchObject({
    name: 'Push',
    colorKey: 'red',
    status: 'planned',
  });
  expect(jest.mocked(requestWidgetUpdate).mock.calls.map((c) => c[0].widgetName)).toEqual([
    'TodayWidget',
    'WeekWidget',
  ]);
});
