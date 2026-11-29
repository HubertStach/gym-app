import { estimate1RM, isReliable1RM } from '../oneRepMax';

test('Epley', () => {
  expect(estimate1RM(100, 1)).toBe(100);
  expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 2);
  expect(estimate1RM(80, 5)).toBeCloseTo(93.33, 2);
});

test('invalid input → null', () => {
  expect(estimate1RM(0, 5)).toBeNull();
  expect(estimate1RM(-10, 5)).toBeNull();
  expect(estimate1RM(100, 0)).toBeNull();
  expect(estimate1RM(100, -1)).toBeNull();
});

test('reliability flag above 12 reps', () => {
  expect(isReliable1RM(12)).toBe(true);
  expect(isReliable1RM(13)).toBe(false);
  expect(isReliable1RM(0)).toBe(false);
  expect(estimate1RM(50, 20)).toBeCloseTo(83.33, 2); // still estimated
});
