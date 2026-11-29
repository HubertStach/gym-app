import { effectiveLoadKg } from '../load';

test('effective load per tracking type', () => {
  expect(effectiveLoadKg('weight_reps', { weightKg: 80 }, 90)).toBe(80);
  expect(effectiveLoadKg('weight_reps', { weightKg: null }, 90)).toBeNull();
  expect(effectiveLoadKg('bodyweight_reps', { weightKg: 10 }, 80)).toBe(90);
  expect(effectiveLoadKg('bodyweight_reps', { weightKg: -20 }, 80)).toBe(60); // assisted
  expect(effectiveLoadKg('bodyweight_reps', { weightKg: null }, 80)).toBe(80);
  expect(effectiveLoadKg('bodyweight_reps', { weightKg: 10 }, null)).toBeNull();
  expect(effectiveLoadKg('duration', { weightKg: 10 }, 80)).toBeNull();
  expect(effectiveLoadKg('distance_duration', {}, 80)).toBeNull();
});
