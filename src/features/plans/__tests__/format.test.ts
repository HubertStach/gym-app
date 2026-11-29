import { formatRest, formatTargets } from '../format';

const base = {
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  targetWeightKg: null,
  targetDurationSec: null,
  restSec: 120,
};

test.each([
  [0, '0:00'],
  [45, '0:45'],
  [90, '1:30'],
  [120, '2:00'],
  [900, '15:00'],
])('formatRest(%p) → %p', (sec, out) => expect(formatRest(sec)).toBe(out));

test('weight reps', () => {
  expect(formatTargets(base, 'weight_reps')).toBe('3 × 8–12 · 2:00');
  expect(
    formatTargets({ ...base, repsMin: 5, repsMax: 5, targetWeightKg: 82.5 }, 'weight_reps'),
  ).toBe('3 × 5 · 82,5 kg · 2:00');
  expect(formatTargets({ ...base, repsMin: null, repsMax: 10 }, 'weight_reps')).toBe(
    '3 × 10 · 2:00',
  );
  expect(formatTargets({ ...base, repsMin: null, repsMax: null }, 'weight_reps')).toBe(
    '3 × · 2:00',
  );
});

test('bodyweight shows signed extra load', () => {
  expect(formatTargets({ ...base, targetWeightKg: 10 }, 'bodyweight_reps')).toBe(
    '3 × 8–12 · +10 kg · 2:00',
  );
  expect(formatTargets({ ...base, targetWeightKg: -20 }, 'bodyweight_reps')).toBe(
    '3 × 8–12 · −20 kg · 2:00',
  );
});

test('duration and distance', () => {
  const d = { ...base, repsMin: null, repsMax: null, targetDurationSec: 60, restSec: 90 };
  expect(formatTargets(d, 'duration')).toBe('3 × 60 s · 1:30');
  expect(formatTargets({ ...d, targetSets: 1, targetDurationSec: null }, 'distance_duration')).toBe(
    '1 × · 1:30',
  );
});
