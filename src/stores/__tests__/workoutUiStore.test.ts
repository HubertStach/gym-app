import { restRemainingSec, useWorkoutUiStore } from '../workoutUiStore';

const s = () => useWorkoutUiStore.getState();
beforeEach(() => s().skip());

test('start / adjust / skip', () => {
  s().start(90, 1_000);
  expect(s()).toMatchObject({ restEndsAt: 91_000, restTotalSec: 90 });
  s().adjust(15, 2_000);
  expect(s().restEndsAt).toBe(106_000);
  s().adjust(-15, 2_000);
  expect(s().restEndsAt).toBe(91_000);
  s().skip();
  expect(s().restEndsAt).toBeNull();
  s().adjust(15, 0); // no timer → no-op
  expect(s().restEndsAt).toBeNull();
});

test('adjust never goes below zero remaining', () => {
  s().start(10, 0);
  s().adjust(-15, 5_000);
  expect(s().restEndsAt).toBe(5_000);
  expect(restRemainingSec(s().restEndsAt!, 5_000)).toBe(0);
});

test('remaining is computed from the end time (correct after backgrounding)', () => {
  s().start(120, 0);
  const endsAt = s().restEndsAt!;
  expect(restRemainingSec(endsAt, 0)).toBe(120);
  expect(restRemainingSec(endsAt, 500)).toBe(120); // rounds up
  expect(restRemainingSec(endsAt, 61_000)).toBe(59); // e.g. 61 s in background
  expect(restRemainingSec(endsAt, 500_000)).toBe(0);
});
