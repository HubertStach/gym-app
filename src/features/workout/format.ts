import type { SetEntry, TrackingType } from '@/data/types';
import { formatDecimal, formatSignedDecimal, toUnit, type WeightUnit } from '@/domain/units';

/** Elapsed workout time: 754 000 ms → "12:34", 3 725 000 → "1:02:05". Negative → "0:00". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/**
 * "Previous" column text: "80 × 5", "+10 × 8", "60 s", "5 km · 30 min"; null when empty.
 * Weight in the display unit without suffix (the column header names the unit).
 */
export function formatPrevious(
  set: Pick<SetEntry, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>,
  type: TrackingType,
  unit: WeightUnit = 'kg',
): string | null {
  switch (type) {
    case 'weight_reps':
    case 'bodyweight_reps': {
      if (set.reps == null) return null;
      const w = set.weightKg ?? 0;
      const v = toUnit(w, unit);
      const weight = type === 'bodyweight_reps' ? formatSignedDecimal(v) : formatDecimal(v);
      return `${weight} × ${set.reps}`;
    }
    case 'duration':
      return set.durationSec == null ? null : `${set.durationSec} s`;
    case 'distance_duration': {
      const parts = [
        set.distanceM != null ? `${formatDecimal(set.distanceM / 1000)} km` : null,
        set.durationSec != null ? `${formatDecimal(set.durationSec / 60, 1)} min` : null,
      ].filter(Boolean);
      return parts.length ? parts.join(' · ') : null;
    }
  }
}
