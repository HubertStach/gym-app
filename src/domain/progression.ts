import type { TrackingType } from './load';

export type WorkingSet = {
  weightKg: number | null;
  reps: number | null;
  durationSec?: number | null;
};

export type Suggestion = {
  action: 'increase' | 'hold' | 'decrease';
  /** null for duration exercises and when there is no suggestion */
  weightKg: number | null;
  /** hold: reps to aim for */
  reps?: number;
  /** duration exercises: target seconds */
  durationSec?: number;
  reason: 'all_sets_hit_top' | 'below_min_twice' | 'keep_going' | 'no_history';
};

export type SuggestionInput = {
  trackingType: TrackingType;
  incrementKg: number;
  targetSets: number;
  repsMin: number | null;
  repsMax: number | null;
  targetDurationSec?: number | null;
  /** Last (up to 2) sessions, newest first; completed working sets only. */
  lastSessions: readonly (readonly WorkingSet[])[];
};

const NONE: Suggestion = { action: 'hold', weightKg: null, reason: 'no_history' };
const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

/** Nearest multiple of `step` (never below 0). */
export function roundToIncrement(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.max(0, round4(Math.round(value / step) * step));
}

/** Seconds rounded to the nearest 5. */
const round5 = (s: number) => Math.round(s / 5) * 5;

/**
 * Double progression. Weight exercises: when every set at the heaviest weight reached the top of
 * the rep range (and there were at least `targetSets` of them) → add `incrementKg`; when the
 * same weight stayed below the bottom of the range in both last sessions → ~10 % less; else keep
 * the weight and aim for one more rep. Duration exercises: +10 % once all sets hit the target.
 */
export function suggestNextTarget(input: SuggestionInput): Suggestion {
  const last = input.lastSessions[0];
  if (!last || last.length === 0) return NONE;
  if (input.trackingType === 'duration') return durationSuggestion(input, last);
  if (input.trackingType !== 'weight_reps' && input.trackingType !== 'bodyweight_reps') {
    return NONE;
  }
  const { repsMin, repsMax, incrementKg } = input;
  if (repsMin == null || repsMax == null) return NONE;

  const weightOf = (s: WorkingSet) => s.weightKg ?? 0;
  const top = Math.max(...last.map(weightOf));
  const atTop = last.filter((s) => weightOf(s) === top);
  const reps = (s: WorkingSet) => s.reps ?? 0;

  if (atTop.length >= input.targetSets && atTop.every((s) => reps(s) >= repsMax)) {
    return { action: 'increase', weightKg: round4(top + incrementKg), reason: 'all_sets_hit_top' };
  }

  // Bodyweight at zero extra load cannot go lower.
  const second = input.lastSessions[1];
  const failedAtTop = (sets: readonly WorkingSet[]) =>
    sets.some((s) => weightOf(s) === top && reps(s) < repsMin);
  if (top > 0 && second && failedAtTop(last) && failedAtTop(second)) {
    const lower = roundToIncrement(top * 0.9, incrementKg);
    return {
      action: 'decrease',
      weightKg: lower < top ? lower : Math.max(0, round4(top - incrementKg)),
      reason: 'below_min_twice',
    };
  }

  const best = Math.max(...atTop.map(reps));
  return {
    action: 'hold',
    weightKg: top,
    reps: Math.min(repsMax, best + 1),
    reason: 'keep_going',
  };
}

function durationSuggestion(input: SuggestionInput, last: readonly WorkingSet[]): Suggestion {
  const target = input.targetDurationSec;
  if (!target) return NONE;
  const secs = last.map((s) => s.durationSec ?? 0);
  if (secs.every((s) => s >= target)) {
    return {
      action: 'increase',
      weightKg: null,
      durationSec: round5(target * 1.1),
      reason: 'all_sets_hit_top',
    };
  }
  return { action: 'hold', weightKg: null, durationSec: target, reason: 'keep_going' };
}
