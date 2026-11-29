import { buildWidgetSnapshot, pickWidgetDay, type SnapshotInput } from '../widgetSnapshot';

const occ = (date: string, status: 'planned' | 'done' | 'missed', name = 'Push') => ({
  date,
  planId: `p-${name}`,
  planName: name,
  planColor: 'orange',
  status,
});
// Wed 2.12.2026 18:00 local; week Mon 30.11 … Sun 6.12
const NOW = new Date(2026, 11, 2, 18).getTime();
const base = (p: Partial<SnapshotInput> = {}): SnapshotInput => ({
  todayKey: '2026-12-02',
  weekStart: '2026-11-30',
  occurrences: [],
  activeSession: null,
  lastWorkout: null,
  ...p,
});

test('days run from the week start to today + 6; plans per day', () => {
  const s = buildWidgetSnapshot(
    base({ occurrences: [occ('2026-11-30', 'done'), occ('2026-12-02', 'planned', 'Pull')] }),
    NOW,
  );
  expect(s.v).toBe(1);
  expect(s.days[0]!.date).toBe('2026-11-30');
  expect(s.days.at(-1)!.date).toBe('2026-12-08');
  expect(s.days).toHaveLength(9);
  expect(s.days.find((d) => d.date === '2026-12-02')!.plans).toEqual([
    { id: 'p-Pull', name: 'Pull', colorKey: 'orange', status: 'planned' },
  ]);
  expect(s.days.find((d) => d.date === '2026-12-01')!.plans).toEqual([]); // rest day is present
});

test('week counts: done of planned in the current week only', () => {
  const s = buildWidgetSnapshot(
    base({
      occurrences: [
        occ('2026-11-30', 'done'),
        occ('2026-12-01', 'missed'),
        occ('2026-12-04', 'planned'),
        occ('2026-12-07', 'planned'), // next week
      ],
    }),
    NOW,
  );
  expect(s.week).toEqual({ done: 1, planned: 3 });
});

test('week starting after today (Sunday-first corner) still covers today', () => {
  const s = buildWidgetSnapshot(base({ todayKey: '2026-12-06', weekStart: '2026-12-06' }), NOW);
  expect(s.days[0]!.date).toBe('2026-12-06');
  expect(s.days.at(-1)!.date).toBe('2026-12-12');
});

test('active session and last workout are carried over', () => {
  const activeSession = { planName: 'Push', startedAt: 1, doneSets: 7, totalSets: 18 };
  const lastWorkout = { date: '2026-11-30', planName: 'Pull', volumeKg: 5400 };
  const s = buildWidgetSnapshot(base({ activeSession, lastWorkout }), NOW);
  expect(s.activeSession).toEqual(activeSession);
  expect(s.lastWorkout).toEqual(lastWorkout);
});

describe('pickWidgetDay', () => {
  const snap = buildWidgetSnapshot(
    base({ occurrences: [occ('2026-12-03', 'planned', 'Legs')] }),
    NOW,
  );

  test("today's plan, and a rest day", () => {
    expect(pickWidgetDay(snap, '2026-12-02')).toEqual({ date: '2026-12-02', plans: [] });
    expect(pickWidgetDay(snap, '2026-12-03')!.plans[0]!.name).toBe('Legs');
  });

  test('after midnight the next day is picked from the same snapshot', () => {
    expect(pickWidgetDay(snap, '2026-12-03')!.date).toBe('2026-12-03');
  });

  test('too old, from the future, or not covered → null', () => {
    expect(pickWidgetDay(snap, '2026-12-09')).toBeNull(); // 7 days old
    expect(pickWidgetDay(snap, '2026-12-08')!.date).toBe('2026-12-08'); // 6 days old, still covered
    expect(pickWidgetDay(snap, '2026-12-01')).toBeNull(); // clock earlier than the snapshot
  });
});
