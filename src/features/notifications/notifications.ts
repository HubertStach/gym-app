import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

import type { Reminder } from '@/domain/reminders';
import { pl } from '@/i18n/pl';

const t = pl.notifications;
export const REST_ID = 'rest-end';
const REMINDER_PREFIX = 'reminder-';
const CHANNEL_REST = 'rest';
const CHANNEL_REMINDERS = 'reminders';

/**
 * Once at startup: Android channels and the foreground policy. While the app is open the
 * rest bar vibrates itself, so the rest notification is shown only in the background.
 */
export async function configureNotifications(): Promise<void> {
  setNotificationHandler({
    handleNotification: async (n) => {
      const isRest = n.request.identifier === REST_ID;
      return {
        shouldShowBanner: !isRest,
        shouldShowList: !isRest,
        shouldPlaySound: false,
        shouldSetBadge: false,
      };
    },
  });
  if (Platform.OS === 'android') {
    await setNotificationChannelAsync(CHANNEL_REST, {
      name: t.channelRest,
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 200, 300],
    });
    await setNotificationChannelAsync(CHANNEL_REMINDERS, {
      name: t.channelReminders,
      importance: AndroidImportance.DEFAULT,
    });
  }
}

/** Asks only when needed (the user just enabled a notification feature). */
export async function ensurePermission(): Promise<boolean> {
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await requestPermissionsAsync()).granted;
}

/** Replaces the pending rest notification. */
export async function scheduleRestEnd(endsAt: number): Promise<void> {
  await cancelScheduledNotificationAsync(REST_ID);
  await scheduleNotificationAsync({
    identifier: REST_ID,
    content: { title: t.restTitle, body: t.restBody, sound: true },
    // shortcut: bestEffort delivery (Android may delay it a little); exact timing needs
    // the SCHEDULE_EXACT_ALARM permission — add it if users report late alerts.
    trigger: {
      type: SchedulableTriggerInputTypes.DATE,
      date: endsAt,
      channelId: CHANNEL_REST,
    },
  });
}

export async function cancelRestEnd(): Promise<void> {
  await cancelScheduledNotificationAsync(REST_ID);
}

/** Cancels previously scheduled reminders (by id prefix) and schedules `reminders`. */
export async function syncReminders(reminders: readonly Reminder[]): Promise<void> {
  const scheduled = await getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(REMINDER_PREFIX))
      .map((n) => cancelScheduledNotificationAsync(n.identifier)),
  );
  for (const r of reminders) {
    await scheduleNotificationAsync({
      identifier: r.id,
      content: { title: t.reminderTitle(r.planNames.join(', ')), body: t.reminderBody },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: CHANNEL_REMINDERS,
      },
    });
  }
}
