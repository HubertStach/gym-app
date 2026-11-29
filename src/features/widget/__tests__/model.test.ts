import { buildWidgetSnapshot, type SnapshotInput } from '@/domain/widgetSnapshot';

import { todayModel, weekDots } from '../model';

const occ = (date: string, status: 'planned' | 'done' | 'missed', name = 'Push') => ({
  date,
  planId: `p-${name}`,
  planName: name,
  planColor: 'lime',
  status,
});
const TODAY = '2026-12-02'; // Wed; week Mon 30.11 … Sun 6.12
const NOW = new Date(2026, 11, 2, 18).getTime();
const snap = (p: Partial<SnapshotInput> = {}) =>
  buildWidgetSnapshot(
    {
      todayKey: TODAY,
      weekStart: '2026-11-30',
      occurrences: [],
      activeSession: null,
      lastWorkout: null,
      ...p,
    },
    NOW,
  );

describe('todayModel', () => {
  test('no snapshot or a stale one → empty', () => {
    expect(todayModel(null, TODAY)).toEqual({ kind: 'empty' });
    expect(todayModel(snap(), '2026-12-20')).toEqual({ kind: 'empty' });
  });

  test("today's plan → planned (with the plan id for the deep link)", () => {
    const m = todayModel(snap({ occurrences: [occ(TODAY, 'planned', 'Pull')] }), TODAY);
    expect(m).toEqual({
      kind: 'planned',
      plan: { id: 'p-Pull', name: 'Pull', colorKey: 'lime', status: 'planned' },
    });
  });

  test('done today → done, volume only from today’s last workout', () => {
    const occurrences = [occ(TODAY, 'done')];
    expect(
      todayModel(
        snap({ occurrences, lastWorkout: { date: TODAY, planName: 'Push', volumeKg: 5400 } }),
        TODAY,
      ),
    ).toEqual({ kind: 'done', planName: 'Push', volumeKg: 5400 });
    expect(
      todayModel(
        snap({ occurrences, lastWorkout: { date: '2026-12-01', planName: 'Push', volumeKg: 1 } }),
        TODAY,
      ),
    ).toEqual({ kind: 'done', planName: 'Push', volumeKg: null });
  });

  test('two plans, one done → the unfinished one is offered', () => {
    const m = todayModel(
      snap({ occurrences: [occ(TODAY, 'done', 'A'), occ(TODAY, 'planned', 'B')] }),
      TODAY,
    );
    expect(m).toMatchObject({ kind: 'planned', plan: { name: 'B' } });
  });

  test('rest day → next training day (several plans joined)', () => {
    const occurrences = [occ('2026-12-04', 'planned', 'Legs'), occ('2026-12-04', 'planned', 'Abs')];
    expect(todayModel(snap({ occurrences }), TODAY)).toEqual({
      kind: 'rest',
      next: { date: '2026-12-04', planName: 'Legs + Abs' },
    });
    expect(todayModel(snap(), TODAY)).toEqual({ kind: 'rest', next: null });
  });

  test('an active session wins over the plan', () => {
    const m = todayModel(
      snap({
        occurrences: [occ(TODAY, 'planned')],
        activeSession: { planName: 'Push', startedAt: 1, doneSets: 7, totalSets: 18 },
      }),
      TODAY,
    );
    expect(m).toEqual({ kind: 'active', planName: 'Push', doneSets: 7, totalSets: 18 });
  });

  test('after midnight the same snapshot answers for the new day', () => {
    const s = snap({ occurrences: [occ('2026-12-03', 'planned', 'Legs')] });
    expect(todayModel(s, '2026-12-03')).toMatchObject({ kind: 'planned', plan: { name: 'Legs' } });
  });
});

describe('weekDots', () => {
  test('seven days of the week with the right kinds; today flagged', () => {
    const dots = weekDots(
      snap({
        occurrences: [
          occ('2026-11-30', 'done'),
          occ('2026-12-01', 'missed'),
          occ('2026-12-04', 'planned'),
        ],
      }),
      TODAY,
    );
    expect(dots.map((d) => d.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(dots.map((d) => d.kind)).toEqual([
      'done',
      'missed',
      'none',
      'none',
      'planned',
      'none',
      'none',
    ]);
    expect(dots[0]!.colorKey).toBe('lime');
    expect(dots.filter((d) => d.isToday).map((d) => d.date)).toEqual([TODAY]);
  });

  test('done beats planned on the same day; a passed week restarts from today', () => {
    const s = snap({ occurrences: [occ(TODAY, 'planned', 'A'), occ(TODAY, 'done', 'B')] });
    expect(weekDots(s, TODAY)[2]!.kind).toBe('done');
    const later = weekDots(s, '2026-12-08');
    expect(later[0]!.date).toBe('2026-12-08');
    expect(later.every((d) => d.kind === 'none')).toBe(true);
  });
});
