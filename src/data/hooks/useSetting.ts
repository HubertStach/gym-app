import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import type { WeightUnit } from '@/domain/units';

import { db } from '../db';
import { parseSettingValue, type SettingKey, type Settings } from '../repositories/settingsRepo';
import { appSettings } from '../schema';

/** Reactive setting value; fallback while loading or when not set. */
export function useSetting<K extends SettingKey>(key: K, fallback: Settings[K]): Settings[K] {
  const { data } = useLiveQuery(db.select().from(appSettings).where(eq(appSettings.key, key)), [
    key,
  ]);
  return parseSettingValue<K>(data[0]?.value, fallback);
}

/** Display unit for weights (storage is always kg). */
export function useWeightUnit(): WeightUnit {
  return useSetting('weightUnit', 'kg');
}
