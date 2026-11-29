import { exerciseSession as es, setValues } from '@/test/factories';

import {
  adherence,
  e1rmSeries,
  maxDurationSeries,
  maxRepsSeries,
  metricSeries,
  progressMetrics,
  progressSeries,
  seriesChangePct,
  sessionsPerWeek,
  strengthMetric,
  toSetHistory,
  topSetSeries,
  volumeSeries,
  weekStreak,
  weeklyVolume,
} from '../analytics';
import { computeRecords } from '../records';

const values = (s: { value: number }[]) => s.map((p) => Math.round(p.value * 100) / 100);

test('e1RM, top set and volume per session (hand-computed)', () => {
  const h = [
    es('2026-11-02', [
      [100, 5], // e1RM 116,67
      [90, 8], // e1RM 114
    ]),
    es('2026-11-09', [[105, 3]]), // e1RM 115,5
    es('2026-11-16', [[null, 0]]), // nothing usable → skipped
  ];
  expect(values(e1rmSeries(h))).toEqual([116.67, 115.5]);
  expect(values(topSetSeries(h))).toEqual([100, 105]);
  expect(values(volumeSeries(h))).toEqual([500 + 720, 315]);
  expect(e1rmSeries(h).map((p) => p.date)).toEqual(['2026-11-02', '2026-11-09']);
  expect(maxRepsSeries(h).map((p) => p.value)).toEqual([8, 3]);
});

test('bodyweight: e1RM from bodyweight + extra; none without bodyweight', () => {
  const withBw = es('2026-11-02', [[10, 5]], {
    trackingType: 'bodyweight_reps',
    bodyweightKg: 80,
  });
  const noBw = es('2026-11-09', [[10, 8]], { trackingType: 'bodyweight_reps' });
  expect(values(e1rmSeries([withBw, noBw]))).toEqual([105]);
  expect(values(maxRepsSeries([withBw, noBw]))).toEqual([5, 8]);
  expect(values(volumeSeries([withBw, noBw]))).toEqual([450]);
});

test('duration series', () => {
  const h = [
    {
      ...es('2026-11-02', [], { trackingType: 'duration' }),
      sets: [setValues({ durationSec: 45 })],
    },
  ];
  expect(maxDurationSeries(h).map((p) => p.value)).toEqual([45]);
});

test('records from per-session history', () => {
  const r = computeRecords(
    toSetHistory([es('2026-11-02', [[100, 5]]), es('2026-11-09', [[105, 3]])]),
  );
  expect(r.max_weight!.value).toBe(105);
  expect(r.max_e1rm!.date).toBe('2026-11-02');
  expect(r.max_session_volume!.value).toBe(500);
});

test('seriesChangePct', () => {
  const p = (value: number) => ({ date: 'd', value, sessionId: 's' });
  expect(seriesChangePct([])).toBeNull();
  expect(seriesChangePct([p(100)])).toBeNull();
  expect(seriesChangePct([p(100), p(90), p(110)])).toBeCloseTo(10);
  expect(seriesChangePct([p(0), p(10)])).toBeNull();
});

test('weeklyVolume groups by week start (Monday or Sunday)', () => {
  const set = (date: string, weightKg: number, reps: number) => ({
    ...setValues({ weightKg, reps }),
    date,
    trackingType: 'weight_reps' as const,
    bodyweightKg: null,
  });
  const sets = [set('2026-11-29', 100, 5), set('2026-11-30', 100, 5), set('2026-12-06', 50, 2)];
  expect(weeklyVolume(sets, 1)).toEqual([
    { weekStart: '2026-11-23', volumeKg: 500 },
    { weekStart: '2026-11-30', volumeKg: 600 },
  ]);
  expect(weeklyVolume(sets, 7)).toEqual([
    { weekStart: '2026-11-29', volumeKg: 1000 },
    { weekStart: '2026-12-06', volumeKg: 100 },
  ]);
});

test('adherence counts due occurrences only', () => {
  expect(
    adherence([
      { status: 'done' },
      { status: 'missed' },
      { status: 'done' },
      { status: 'planned' },
    ]),
  ).toEqual({ done: 2, due: 3, pct: (2 / 3) * 100 });
  expect(adherence([{ status: 'planned' }]).pct).toBeNull();
});

test('weekStreak: current week in progress does not break it; a gap does', () => {
  const dates = ['2026-11-16', '2026-11-18', '2026-11-24', '2026-11-30'];
  expect(weekStreak(dates, '2026-12-02', 1)).toBe(3); // weeks of 16.11, 23.11, 30.11
  expect(weekStreak(dates.slice(0, 3), '2026-12-02', 1)).toBe(2); // this week empty so far
  expect(weekStreak(['2026-11-02'], '2026-12-02', 1)).toBe(0);
  expect(weekStreak([], '2026-12-02', 1)).toBe(0);
});

test('sessionsPerWeek over a range', () => {
  const dates = ['2026-11-02', '2026-11-04', '2026-11-20', '2026-12-30'];
  expect(sessionsPerWeek(dates, '2026-11-01', '2026-11-28')).toBe(0.75); // 3 in 4 weeks
  expect(sessionsPerWeek([], '2026-11-01', '2026-10-01')).toBe(0);
});

test('strengthMetric picks e1RM, reps (bodyweight unknown) or duration', () => {
  const bw = { trackingType: 'bodyweight_reps' as const };
  expect(strengthMetric([es('2026-11-02', [[80, 5]])])).toBe('e1rm');
  expect(strengthMetric([es('2026-11-02', [[0, 8]], { ...bw, bodyweightKg: 80 })])).toBe('e1rm');
  expect(
    strengthMetric([
      es('2026-11-02', [[0, 8]], { ...bw, bodyweightKg: 80 }),
      es('2026-11-09', [[0, 9]], bw),
    ]),
  ).toBe('reps');
  expect(strengthMetric([es('2026-11-02', [], { trackingType: 'duration' })])).toBe('duration');
  const h = [es('2026-11-02', [[0, 8]], bw)];
  expect(metricSeries(h, 'reps').map((p) => p.value)).toEqual([8]);
});

test('progress metrics and series (hand-computed example)', () => {
  // 20.11: 80×5 (e1RM 93,33), 85×3 (93,5); 25.11: 82,5×5 (96,25)
  const h = [
    es('2026-11-20', [
      [80, 5],
      [85, 3],
    ]),
    es('2026-11-25', [[82.5, 5]]),
  ];
  expect(progressMetrics(h)).toEqual(['e1rm', 'top', 'volume', 'reps']);
  expect(values(progressSeries(h, 'e1rm'))).toEqual([93.5, 96.25]);
  expect(values(progressSeries(h, 'top'))).toEqual([85, 82.5]);
  expect(values(progressSeries(h, 'volume'))).toEqual([655, 412.5]);
  expect(values(progressSeries(h, 'reps'))).toEqual([5, 5]);

  const bw = [es('2026-11-20', [[0, 8]], { trackingType: 'bodyweight_reps' })];
  expect(progressMetrics(bw)).toEqual(['reps', 'top']);
  expect(progressMetrics([es('2026-11-20', [], { trackingType: 'duration' })])).toEqual([
    'duration',
  ]);
  expect(progressSeries([], 'duration')).toEqual([]);
});
