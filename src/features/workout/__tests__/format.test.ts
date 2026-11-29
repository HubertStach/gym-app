import { formatElapsed, formatPrevious } from '../format';

const set = { weightKg: null, reps: null, durationSec: null, distanceM: null };

test.each([
  [-5, '0:00'],
  [0, '0:00'],
  [59_999, '0:59'],
  [754_000, '12:34'],
  [3_725_000, '1:02:05'],
])('formatElapsed(%p) → %p', (ms, out) => expect(formatElapsed(ms)).toBe(out));

test('formatPrevious per tracking type', () => {
  expect(formatPrevious({ ...set, weightKg: 82.5, reps: 5 }, 'weight_reps')).toBe('82,5 × 5');
  expect(formatPrevious({ ...set, weightKg: 10, reps: 8 }, 'bodyweight_reps')).toBe('+10 × 8');
  expect(formatPrevious({ ...set, weightKg: -20, reps: 8 }, 'bodyweight_reps')).toBe('−20 × 8');
  expect(formatPrevious({ ...set, weightKg: 0, reps: 8 }, 'bodyweight_reps')).toBe('0 × 8');
  expect(formatPrevious({ ...set, durationSec: 60 }, 'duration')).toBe('60 s');
  expect(formatPrevious({ ...set, distanceM: 5000, durationSec: 1800 }, 'distance_duration')).toBe(
    '5 km · 30 min',
  );
  expect(formatPrevious(set, 'weight_reps')).toBeNull();
  expect(formatPrevious(set, 'distance_duration')).toBeNull();
});
