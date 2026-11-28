import { EQUIPMENT, TRACKING_TYPES } from '@/data/repositories/exerciseInput';
import type { TrackingType } from '@/data/types';
import { pl } from '@/i18n/pl';
import type { IconName } from '@/ui';

/** dumbbell / person / clock / route, per PLAN T3.2. */
export const TRACKING_ICON: Record<TrackingType, IconName> = {
  weight_reps: 'dumbbell',
  bodyweight_reps: 'human',
  duration: 'timer-outline',
  distance_duration: 'map-marker-path',
};

export const TRACKING_OPTIONS = TRACKING_TYPES.map((value) => ({
  value,
  label: pl.exercises.trackingTypes[value],
}));

export const EQUIPMENT_OPTIONS = EQUIPMENT.map((value) => ({
  value,
  label: pl.exercises.equipment[value],
}));
