import {
  computeRecords,
  detectNewRecords,
  sessionsWithNewRecords,
  type ExerciseSetHistory,
} from '../records';

const h = (p: Partial<ExerciseSetHistory>): ExerciseSetHistory => ({
  sessionId: 's1',
  date: '2026-11-20',
  trackingType: 'weight_reps',
  bodyweightKg: null,
  weightKg: null,
  reps: null,
  durationSec: null,
  ...p,
});

test('AC: 80×5 after 77,5×5 → new max_weight and max_e1rm', () => {
  const before = [h({ weightKg: 77.5, reps: 5 }), h({ weightKg: 77.5, reps: 5 })];
  const session = [h({ sessionId: 's2', date: '2026-11-25', weightKg: 80, reps: 5 })];
  const out = detectNewRecords(before, session);
  expect(out.map((r) => r.type)).toEqual(['max_weight', 'max_e1rm']);
  expect(out[0]).toEqual({ type: 'max_weight', value: 80, previous: 77.5 });
  expect(out[1]!.value).toBeCloseTo(80 * (1 + 5 / 30));
  expect(out[1]!.previous).toBeCloseTo(77.5 * (1 + 5 / 30));
});

test('AC: pull-up +10 kg × 5 at 80 kg bodyweight → e1RM from 90 kg', () => {
  const r = computeRecords([
    h({ trackingType: 'bodyweight_reps', bodyweightKg: 80, weightKg: 10, reps: 5 }),
  ]);
  expect(r.max_e1rm!.value).toBeCloseTo(90 * (1 + 5 / 30));
  expect(r.max_weight!.value).toBe(10); // extra load
  expect(r.max_session_volume!.value).toBe(450);
});

test('bodyweight without known bodyweight: no e1RM/volume, reps still count', () => {
  const r = computeRecords([h({ trackingType: 'bodyweight_reps', weightKg: 0, reps: 12 })]);
  expect(r.max_e1rm).toBeNull();
  expect(r.max_session_volume).toBeNull();
  expect(r.max_reps!.value).toBe(12);
});

test('session volume sums sets per session; duration records', () => {
  const r = computeRecords([
    h({ sessionId: 'a', weightKg: 100, reps: 5 }),
    h({ sessionId: 'a', weightKg: 100, reps: 5 }),
    h({ sessionId: 'b', date: '2026-11-22', weightKg: 120, reps: 3 }),
    h({ sessionId: 'c', trackingType: 'duration', durationSec: 90 }),
  ]);
  expect(r.max_session_volume).toEqual({ value: 1000, sessionId: 'a', date: '2026-11-20' });
  expect(r.max_weight).toEqual({ value: 120, sessionId: 'b', date: '2026-11-22' });
  expect(r.max_duration!.value).toBe(90);
});

test('equal value is not a record; first performance sets none', () => {
  const before = [h({ weightKg: 80, reps: 5 })];
  expect(detectNewRecords(before, [h({ sessionId: 's2', weightKg: 80, reps: 5 })])).toEqual([]);
  expect(detectNewRecords([], [h({ weightKg: 80, reps: 5 })])).toEqual([]);
});

test('more reps at lower weight → max_reps (and e1RM if higher)', () => {
  const before = [h({ weightKg: 80, reps: 5 })];
  const out = detectNewRecords(before, [h({ sessionId: 's2', weightKg: 72.5, reps: 10 })]);
  expect(out.map((r) => r.type)).toEqual(['max_e1rm', 'max_reps', 'max_session_volume']);
});

test('sessionsWithNewRecords matches detectNewRecords per session', () => {
  const history = [
    { ...h({ sessionId: 'a', weightKg: 80, reps: 5 }), exerciseId: 'bench' },
    { ...h({ sessionId: 'a', trackingType: 'duration', durationSec: 60 }), exerciseId: 'plank' },
    { ...h({ sessionId: 'b', weightKg: 75, reps: 5 }), exerciseId: 'bench' }, // weaker
    { ...h({ sessionId: 'c', weightKg: 80, reps: 5 }), exerciseId: 'bench' }, // ties a
    { ...h({ sessionId: 'c', trackingType: 'duration', durationSec: 90 }), exerciseId: 'plank' },
    { ...h({ sessionId: 'd', weightKg: 82.5, reps: 3 }), exerciseId: 'bench' }, // heavier
  ];
  expect([...sessionsWithNewRecords(history)].sort()).toEqual(['c', 'd']);
  // records are against the best so far, not the previous session (b was weaker)
  expect(sessionsWithNewRecords(history).has('b')).toBe(false);
});
