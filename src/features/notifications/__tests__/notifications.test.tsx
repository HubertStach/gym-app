import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as N from 'expo-notifications';
import { Alert } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { scheduleRules, workoutPlans } from '@/data/schema';
import { NotificationsSection } from '@/features/settings/NotificationsSection';
import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';

import {
  configureNotifications,
  ensurePermission,
  REST_ID,
  scheduleRestEnd,
  syncReminders,
} from '../notifications';
import { NotificationSync } from '../NotificationSync';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

const scheduled = () => jest.mocked(N.scheduleNotificationAsync).mock.calls.map((c) => c[0]);
const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  useWorkoutUiStore.getState().skip();
  db.delete(scheduleRules).run();
  db.delete(workoutPlans).run();
  for (const k of ['restAlerts', 'reminderEnabled'] as const) settingsRepo.set(db, k, false);
});

describe('notification service', () => {
  test('rest notification replaces the previous one at restEndsAt', async () => {
    await scheduleRestEnd(1_000_000);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REST_ID);
    expect(scheduled()[0]).toMatchObject({
      identifier: REST_ID,
      trigger: { type: 'date', date: 1_000_000, channelId: 'rest' },
    });
  });

  test('reminder sync cancels old reminders only, then schedules new ones', async () => {
    jest
      .mocked(N.getAllScheduledNotificationsAsync)
      .mockResolvedValueOnce([
        { identifier: 'reminder-2026-12-01' },
        { identifier: REST_ID },
      ] as never);
    const at = new Date(2026, 11, 2, 17);
    await syncReminders([
      { id: 'reminder-2026-12-02', date: '2026-12-02', at, planNames: ['A', 'B'] },
    ]);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('reminder-2026-12-01');
    expect(N.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith(REST_ID);
    expect(scheduled()[0]).toMatchObject({
      identifier: 'reminder-2026-12-02',
      content: { title: pl.notifications.reminderTitle('A, B') },
      trigger: { date: at },
    });
  });

  test('foreground: rest notification hidden (in-app bar), others shown', async () => {
    await configureNotifications();
    const handler = jest.mocked(N.setNotificationHandler).mock.calls[0]![0]!;
    const decide = (identifier: string) =>
      handler.handleNotification({ request: { identifier } } as never);
    await expect(decide(REST_ID)).resolves.toMatchObject({ shouldShowBanner: false });
    await expect(decide('reminder-x')).resolves.toMatchObject({ shouldShowBanner: true });
  });

  test('permission: granted, asked, or not askable', async () => {
    expect(await ensurePermission()).toBe(true);
    jest
      .mocked(N.getPermissionsAsync)
      .mockResolvedValueOnce({ granted: false, canAskAgain: true } as never);
    jest.mocked(N.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    expect(await ensurePermission()).toBe(false);
    jest
      .mocked(N.getPermissionsAsync)
      .mockResolvedValueOnce({ granted: false, canAskAgain: false } as never);
    expect(await ensurePermission()).toBe(false);
    expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });
});

describe('NotificationSync', () => {
  test('rest: scheduled while enabled and running, cancelled on skip', async () => {
    settingsRepo.set(db, 'restAlerts', true);
    await render(<NotificationSync />);
    await flush();
    const endsAt = Date.now() + 90_000;
    await act(() => useWorkoutUiStore.setState({ restEndsAt: endsAt, restTotalSec: 90 }));
    await flush();
    expect(scheduled().find((r) => r.identifier === REST_ID)?.trigger).toMatchObject({
      date: endsAt,
    });

    jest.clearAllMocks();
    await act(() => useWorkoutUiStore.getState().skip());
    await flush();
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REST_ID);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  test('rest alerts off: nothing scheduled', async () => {
    await render(<NotificationSync />);
    await act(() => useWorkoutUiStore.getState().start(60, Date.now()));
    await flush();
    expect(scheduled().filter((r) => r.identifier === REST_ID)).toEqual([]);
  });

  test('reminders: training days of the next 14 days at the set time', async () => {
    const planId = planRepo.create(db, { name: 'Push', color: '#EF4444' });
    scheduleRepo.createRule(db, {
      kind: 'weekly',
      planIds: [planId],
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      startDate: '2020-01-01',
      endDate: null,
      isActive: true,
    });
    settingsRepo.set(db, 'reminderEnabled', true);
    settingsRepo.set(db, 'reminderTime', '23:59');
    await render(<NotificationSync />);
    await flush();
    const reminders = scheduled().filter((r) => r.identifier?.startsWith('reminder-'));
    expect(reminders.length).toBeGreaterThanOrEqual(13); // today too, unless already past 23:59
    expect(reminders.length).toBeLessThanOrEqual(14);
    const at = (reminders[0]!.trigger as { date: Date }).date;
    expect([at.getHours(), at.getMinutes()]).toEqual([23, 59]);
  });
});

describe('settings toggles', () => {
  test('enabling asks for permission; denied → stays off with a message', async () => {
    jest
      .mocked(N.getPermissionsAsync)
      .mockResolvedValueOnce({ granted: false, canAskAgain: true } as never);
    jest.mocked(N.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    await render(<NotificationsSection />);
    await fireEvent(screen.getByTestId('settings-rest-alerts'), 'valueChange', true);
    await flush();
    expect(settingsRepo.get(db, 'restAlerts', false)).toBe(false);
    expect(Alert.alert).toHaveBeenCalledWith(pl.settings.permissionDenied);

    await fireEvent(screen.getByTestId('settings-reminders'), 'valueChange', true);
    await flush();
    expect(settingsRepo.get(db, 'reminderEnabled', false)).toBe(true);
  });
});
