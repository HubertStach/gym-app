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
const REMINDER_PREFIX = 'reminder-';
const CHANNEL_REMINDERS = 'reminders';

/** Once at startup: Android channel for reminders and the foreground policy (reminders are shown). */
export async function configureNotifications(): Promise<void> {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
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
