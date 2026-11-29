import { bestSet, sessionSummary, setVolumeKg, type StatSet } from '../stats';

const set = (p: Partial<StatSet> = {}): StatSet => ({
  kind: 'working',
  isCompleted: true,
  weightKg: null,
  reps: null,
  durationSec: null,
  distanceM: null,
  ...p,
});

test('setVolumeKg', () => {
  expect(setVolumeKg({ weightKg: 80, reps: 5 }, 'weight_reps', null)).toBe(400);
  expect(setVolumeKg({ weightKg: 10, reps: 5 }, 'bodyweight_reps', 80)).toBe(450);
  expect(setVolumeKg({ weightKg: 10, reps: 5 }, 'bodyweight_reps', null)).toBe(0);
  expect(setVolumeKg({ weightKg: 80, reps: null }, 'weight_reps', null)).toBe(0);
  expect(setVolumeKg({ weightKg: 80, reps: 5 }, 'duration', 80)).toBe(0);
});

test('sessionSummary counts completed working sets only', () => {
  const s = sessionSummary(
    {
      startedAt: new Date(2026, 10, 29, 18, 0),
      finishedAt: new Date(2026, 10, 29, 19, 2, 30),
      bodyweightKg: 80,
    },
    [
      {
        trackingType: 'weight_reps',
        sets: [
          set({ kind: 'warmup', weightKg: 40, reps: 10 }),
          set({ weightKg: 80, reps: 5 }),
          set({ weightKg: 77.5, reps: 6 }),
          set({ weightKg: 80, reps: 5, isCompleted: false }),
        ],
      },
      { trackingType: 'bodyweight_reps', sets: [set({ weightKg: 10, reps: 5 })] },
      { trackingType: 'duration', sets: [set({ durationSec: 60 })] },
      { trackingType: 'weight_reps', sets: [set({ isCompleted: false, reps: 5 })] },
    ],
  );
  expect(s).toEqual({
    durationSec: 3750,
    totalSets: 4,
    totalReps: 16,
    totalVolumeKg: 400 + 465 + 450,
    exerciseCount: 3,
  });
});

test('bestSet by e1RM, reps, duration, distance', () => {
  const a = set({ weightKg: 100, reps: 3 }); // e1RM 110
  const b = set({ weightKg: 90, reps: 8 }); // e1RM 114
  expect(bestSet([a, b], 'weight_reps', null)).toBe(b);
  const p = set({ weightKg: 20, reps: 3 });
  const q = set({ weightKg: 0, reps: 10 });
  expect(bestSet([p, q], 'bodyweight_reps', null)).toBe(q); // no bodyweight → most reps
  expect(bestSet([p, q], 'bodyweight_reps', 80)).toBe(p); // (80+20)×3 → 110 > 80×10 → 106,7
  expect(
    bestSet([set({ durationSec: 30 }), set({ durationSec: 60 })], 'duration', null)?.durationSec,
  ).toBe(60);
  expect(
    bestSet([set({ distanceM: 5000 }), set({ distanceM: 3000 })], 'distance_duration', null)
      ?.distanceM,
  ).toBe(5000);
  expect(bestSet([], 'weight_reps', null)).toBeNull();
});
