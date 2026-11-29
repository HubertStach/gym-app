import type { PlanExercise, TrackingType } from '@/data/types';
import { formatDecimal, formatSignedDecimal } from '@/domain/units';

/** 90 → "1:30", 120 → "2:00", 45 → "0:45". */
export function formatRest(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/** "8–12", "5" (min = max or only one set), null without targets. */
export function formatRepsRange(min: number | null, max: number | null): string | null {
  if (min != null && max != null) return min === max ? `${min}` : `${min}–${max}`;
  return min != null ? `${min}` : max != null ? `${max}` : null;
}

/**
 * Target summary for a plan row, e.g. "3 × 8–12 · 80 kg · 2:00", "3 × 60 s · 1:30".
 * shortcut: kg only; lb display arrives with the unit setting in T8.2.
 */
export function formatTargets(
  pe: Pick<
    PlanExercise,
    'targetSets' | 'repsMin' | 'repsMax' | 'targetWeightKg' | 'targetDurationSec' | 'restSec'
  >,
  type: TrackingType,
): string {
  const per =
    type === 'duration'
      ? pe.targetDurationSec != null
        ? `${pe.targetDurationSec} s`
        : null
      : type === 'distance_duration'
        ? null
        : formatRepsRange(pe.repsMin, pe.repsMax);
  const parts = [per ? `${pe.targetSets} × ${per}` : `${pe.targetSets} ×`];
  if (pe.targetWeightKg != null && type !== 'duration' && type !== 'distance_duration') {
    const w =
      type === 'bodyweight_reps'
        ? formatSignedDecimal(pe.targetWeightKg)
        : formatDecimal(pe.targetWeightKg);
    parts.push(`${w} kg`);
  }
  parts.push(formatRest(pe.restSec));
  return parts.join(' · ');
}
