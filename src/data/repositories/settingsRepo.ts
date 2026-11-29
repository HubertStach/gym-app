import { eq } from 'drizzle-orm';

import type { PlateStock } from '@/domain/plates';

import { appSettings } from '../schema';
import type { AppDb, Exercise } from '../types';

export type Equipment = Exercise['equipment'];
export type { PlateStock };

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
  /** Empty bar for the plate calculator and warm-ups. */
  barWeightKg: number;
  /** Plates the user owns (weight and number of PAIRS). */
  plateInventory: PlateStock[];
  /** Progression step per equipment (an exercise can override it). Partial = defaults fill in. */
  defaultIncrements: Partial<Record<Equipment, number>>;
  /** Stagnation hints snoozed per exercise id: the first day they may reappear (YYYY-MM-DD). */
  stagnationDismissed: Record<string, string>;
  /** Write the progression suggestion into the sets at the start of a workout. */
  progressionAutoFill: boolean;
  /** Reminder on training days at `reminderTime` ("HH:mm"). */
  reminderEnabled: boolean;
  reminderTime: string;
};

export const DEFAULT_BAR_KG = 20;
export const DEFAULT_PLATES: readonly PlateStock[] = [
  { weightKg: 25, pairs: 2 },
  { weightKg: 20, pairs: 2 },
  { weightKg: 15, pairs: 1 },
  { weightKg: 10, pairs: 2 },
  { weightKg: 5, pairs: 2 },
  { weightKg: 2.5, pairs: 2 },
  { weightKg: 1.25, pairs: 2 },
];
export const DEFAULT_INCREMENTS: Readonly<Record<Equipment, number>> = {
  barbell: 2.5,
  dumbbell: 2,
  machine: 5,
  cable: 2.5,
  kettlebell: 4,
  band: 1,
  other: 1,
  bodyweight: 2.5,
};

/** Stored (possibly partial) increments → a complete map. */
export const resolveIncrements = (
  stored: Settings['defaultIncrements'],
): Record<Equipment, number> => ({ ...DEFAULT_INCREMENTS, ...stored });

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
