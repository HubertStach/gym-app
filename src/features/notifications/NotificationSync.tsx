import { useEffect, useMemo } from 'react';

import { useSchedule } from '@/data/hooks/useSchedule';
import { useSetting } from '@/data/hooks/useSetting';
import { DEFAULT_REMINDER_TIME } from '@/data/repositories/settingsRepo';
import { addDaysKey, toDateKey } from '@/domain/dates';
import { reminderSchedule } from '@/domain/reminders';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';

import {
  cancelRestEnd,
  configureNotifications,
  scheduleRestEnd,
  syncReminders,
} from './notifications';

const REMINDER_DAYS = 14;

// Notification errors (no permission, unsupported platform) must never break the app.
const quietly = (p: Promise<unknown>) => void p.catch(() => {});

/**
 * Keeps scheduled notifications in line with app state (renders nothing):
 * (a) rest end — follows restEndsAt while enabled; (b) reminders — recomputed for the
 * next 14 days whenever the schedule or the reminder settings change.
 */
export function NotificationSync() {
  const restAlerts = useSetting('restAlerts', false);
  const reminderEnabled = useSetting('reminderEnabled', false);
  const reminderTime = useSetting('reminderTime', DEFAULT_REMINDER_TIME);
  const restEndsAt = useWorkoutUiStore((s) => s.restEndsAt);
  const today = toDateKey(new Date());
  const schedule = useSchedule(today, addDaysKey(today, REMINDER_DAYS - 1));

  useEffect(() => quietly(configureNotifications()), []);

  useEffect(() => {
    if (restAlerts && restEndsAt != null && restEndsAt > Date.now()) {
      quietly(scheduleRestEnd(restEndsAt));
    } else {
      quietly(cancelRestEnd());
    }
  }, [restAlerts, restEndsAt]);

  // Stable key: re-sync only when the reminder content changes, not on every render.
  const key = useMemo(
    () =>
      schedule.isLoading
        ? null
        : JSON.stringify([
            reminderEnabled,
            reminderTime,
            schedule.data.occurrences.map((o) => [o.date, o.planName]),
          ]),
    [schedule.isLoading, schedule.data, reminderEnabled, reminderTime],
  );
  useEffect(() => {
    if (key == null) return;
    const items = reminderEnabled
      ? reminderSchedule(schedule.data.occurrences, today, new Date(), reminderTime, REMINDER_DAYS)
      : [];
    quietly(syncReminders(items));
    // key captures everything the reminders depend on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}
