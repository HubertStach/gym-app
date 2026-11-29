import { eq } from 'drizzle-orm';

import { appSettings } from '../schema';
import type { AppDb } from '../types';

export type Settings = {
  weightUnit: 'kg' | 'lb';
  defaultRestSec: number;
  weekStartsOn: 1 | 7;
  theme: 'system' | 'light' | 'dark';
  seedVersion: number;
  /** Lock-screen notification with the workout chronometer / rest countdown (default on). */
  liveNotificationEnabled: boolean;
  /** The notification-permission explainer was shown once (first workout). */
  liveNotificationAsked: boolean;
  /** Reminder on training days at `reminderTime` ("HH:mm"). */
  reminderEnabled: boolean;
  reminderTime: string;
};

export const DEFAULT_REMINDER_TIME = '17:00';
export type SettingKey = keyof Settings;

/** Fallback for `defaultRestSec` (same as the plan_exercises column default). */
export const DEFAULT_REST_SEC = 120;

/** Stored JSON → value; missing or corrupt → fallback. */
export function parseSettingValue<K extends SettingKey>(
  raw: string | undefined,
  fallback: Settings[K],
): Settings[K] {
  if (raw === undefined) return fallback;
  try {
    return JSON.parse(raw) as Settings[K];
  } catch {
    return fallback;
  }
}

function get<K extends SettingKey>(db: AppDb, key: K, fallback: Settings[K]): Settings[K] {
  const row = db.select().from(appSettings).where(eq(appSettings.key, key)).get();
  return parseSettingValue<K>(row?.value, fallback);
}

function set<K extends SettingKey>(db: AppDb, key: K, value: Settings[K]): void {
  const json = JSON.stringify(value);
  db.insert(appSettings)
    .values({ key, value: json })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: json } })
    .run();
}

export const settingsRepo = { get, set };
