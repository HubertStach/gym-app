import {
  roundToIncrement,
  suggestNextTarget,
  type SuggestionInput,
  type WorkingSet,
} from '../progression';

const sets = (...pairs: [number | null, number][]): WorkingSet[] =>
  pairs.map(([weightKg, reps]) => ({ weightKg, reps }));
const base = (p: Partial<SuggestionInput> = {}): SuggestionInput => ({
  trackingType: 'weight_reps',
  incrementKg: 2.5,
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  lastSessions: [],
  ...p,
});

describe('weight_reps', () => {
  test('all sets at the top of the range → increase by the increment', () => {
    const s = suggestNextTarget(base({ lastSessions: [sets([60, 12], [60, 12], [60, 12])] }));
    expect(s).toEqual({ action: 'increase', weightKg: 62.5, reason: 'all_sets_hit_top' });
  });

  test('only the heaviest weight counts; fewer sets than the target → hold', () => {
    const heavy = suggestNextTarget(
      base({ lastSessions: [sets([50, 12], [60, 12], [60, 12], [60, 12])] }),
    );
    expect(heavy.action).toBe('increase');
    const few = suggestNextTarget(base({ lastSessions: [sets([60, 12], [60, 12], [50, 12])] }));
    expect(few).toEqual({ action: 'hold', weightKg: 60, reps: 12, reason: 'keep_going' });
  });

  test('below the range at the same weight in both sessions → decrease ~10 %', () => {
    const s = suggestNextTarget(
      base({
        lastSessions: [sets([60, 8], [60, 6], [60, 6]), sets([60, 7], [60, 7], [60, 6])],
      }),
    );
    expect(s).toEqual({ action: 'decrease', weightKg: 55, reason: 'below_min_twice' }); // 54 → nearest 2,5
  });

  test('only one bad session, or a different weight before → no decrease', () => {
    const one = suggestNextTarget(base({ lastSessions: [sets([60, 6], [60, 6], [60, 6])] }));
    expect(one.action).toBe('hold');
    const other = suggestNextTarget(
      base({ lastSessions: [sets([60, 6], [60, 6], [60, 6]), sets([57.5, 6], [57.5, 6])] }),
    );
    expect(other.action).toBe('hold');
  });

  test('hold: same weight, best reps + 1, capped at the top of the range', () => {
    expect(suggestNextTarget(base({ lastSessions: [sets([60, 10], [60, 9], [60, 8])] }))).toEqual({
      action: 'hold',
      weightKg: 60,
      reps: 11,
      reason: 'keep_going',
    });
    expect(
      suggestNextTarget(base({ lastSessions: [sets([60, 12], [60, 12])], targetSets: 3 })).reps,
    ).toBe(12);
  });

  test('decrease always lowers the weight even with a coarse increment', () => {
    const s = suggestNextTarget(
      base({
        incrementKg: 20,
        lastSessions: [sets([20, 6], [20, 6], [20, 6]), sets([20, 6], [20, 6], [20, 6])],
      }),
    );
    expect(s.action).toBe('decrease');
    expect(s.weightKg).toBe(0);
  });
});

describe('bodyweight_reps', () => {
  const bw = (p: Partial<SuggestionInput>) =>
    base({ trackingType: 'bodyweight_reps', incrementKg: 2.5, repsMin: 5, repsMax: 10, ...p });

  test('all sets at the top → add weight starting from 0', () => {
    const s = suggestNextTarget(bw({ lastSessions: [sets([0, 10], [0, 10], [null, 10])] }));
    expect(s).toEqual({ action: 'increase', weightKg: 2.5, reason: 'all_sets_hit_top' });
  });

  test('already weighted: extra load grows from the current one', () => {
    const s = suggestNextTarget(bw({ lastSessions: [sets([5, 10], [5, 10], [5, 10])] }));
    expect(s.weightKg).toBe(7.5);
  });

  test('below the range at zero load never decreases', () => {
    const s = suggestNextTarget(
      bw({ lastSessions: [sets([0, 3], [0, 3], [0, 3]), sets([0, 4], [0, 3], [0, 3])] }),
    );
    expect(s).toEqual({ action: 'hold', weightKg: 0, reps: 4, reason: 'keep_going' });
  });
});

describe('duration', () => {
  const dur = (secs: number[], target: number | null) =>
    suggestNextTarget(
      base({
        trackingType: 'duration',
        targetDurationSec: target,
        lastSessions: [secs.map((durationSec) => ({ weightKg: null, reps: null, durationSec }))],
      }),
    );

  test('all sets reached the target → +10 % rounded to 5 s', () => {
    expect(dur([45, 50, 45], 45)).toEqual({
      action: 'increase',
      weightKg: null,
      durationSec: 50,
      reason: 'all_sets_hit_top',
    });
    expect(dur([60, 60], 60).durationSec).toBe(65); // 66 → 65
  });

  test('a short set → keep the target; no target → no history', () => {
    expect(dur([45, 30, 45], 45)).toEqual({
      action: 'hold',
      weightKg: null,
      durationSec: 45,
      reason: 'keep_going',
    });
    expect(dur([45], null).reason).toBe('no_history');
  });
});

describe('no suggestion', () => {
  test.each([
    ['no history', base()],
    ['empty last session', base({ lastSessions: [[]] })],
    ['no rep range', base({ repsMin: null, lastSessions: [sets([60, 10])] })],
    [
      'distance exercise',
      base({ trackingType: 'distance_duration', lastSessions: [sets([null, 1])] }),
    ],
  ])('%s → no_history', (_, input) => {
    expect(suggestNextTarget(input)).toEqual({
      action: 'hold',
      weightKg: null,
      reason: 'no_history',
    });
  });
});

test('roundToIncrement: nearest multiple, no float noise, never negative', () => {
  expect(roundToIncrement(54, 2.5)).toBe(55);
  expect(roundToIncrement(53.7, 2)).toBe(54);
  expect(roundToIncrement(0.1 + 0.2, 0.1)).toBe(0.3);
  expect(roundToIncrement(-3, 2.5)).toBe(0);
  expect(roundToIncrement(7, 0)).toBe(7);
});
