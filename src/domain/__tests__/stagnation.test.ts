import { exerciseSession } from '@/test/factories';

import {
  detectStagnation,
  findStagnant,
  isSnoozed,
  stagnationAdvice,
  type ExerciseSessionPoint,
} from '../stagnation';

const TODAY = '2026-12-02';
const pts = (...pairs: [string, number][]): ExerciseSessionPoint[] =>
  pairs.map(([date, value]) => ({ date, value }));

test('4 sessions and 3 weeks without a new best, still training → stagnation from the best', () => {
  const r = detectStagnation(
    pts(
      ['2026-10-20', 90],
      ['2026-11-03', 100], // best
      ['2026-11-10', 98],
      ['2026-11-17', 99],
      ['2026-11-24', 97],
      ['2026-11-30', 100],
    ),
    TODAY,
  );
  expect(r).toEqual({
    stagnant: true,
    bestDate: '2026-11-03',
    bestValue: 100,
    sessionsSince: 4,
    daysSince: 29,
  });
});

test('noise < 1 % does not count as progress (the earlier best stays the reference)', () => {
  // 100.5 is only +0.5 % over 100 → ignored; 101.1 would be a real +1.1 %
  const flat = pts(
    ['2026-10-27', 100],
    ['2026-11-03', 100.5],
    ['2026-11-10', 99],
    ['2026-11-17', 100.9],
    ['2026-11-24', 100],
    ['2026-11-30', 100.2],
  );
  expect(detectStagnation(flat, TODAY)).toMatchObject({
    stagnant: true,
    bestDate: '2026-10-27',
    bestValue: 100,
    sessionsSince: 5,
  });
  const progress = [...flat.slice(0, 3), { date: '2026-11-17', value: 101.5 }, ...flat.slice(4)];
  expect(detectStagnation(progress, TODAY)).toEqual({ stagnant: false }); // best on 17.11 → only 2 sessions since
});

test('too few sessions since the best → not stagnant', () => {
  const r = detectStagnation(
    pts(['2026-10-01', 100], ['2026-11-10', 95], ['2026-11-17', 96], ['2026-11-24', 95]),
    TODAY,
  );
  expect(r).toEqual({ stagnant: false }); // 3 sessions since, although 62 days
});

test('too few days since the best → not stagnant', () => {
  const r = detectStagnation(
    pts(
      ['2026-11-20', 100],
      ['2026-11-22', 95],
      ['2026-11-24', 96],
      ['2026-11-26', 95],
      ['2026-11-28', 94],
    ),
    TODAY,
  );
  expect(r).toEqual({ stagnant: false }); // 4 sessions, only 12 days
});

test('an exercise not done for 3 weeks is not "stagnant", it is abandoned', () => {
  const r = detectStagnation(
    pts(
      ['2026-09-01', 100],
      ['2026-09-08', 95],
      ['2026-09-15', 96],
      ['2026-09-22', 95],
      ['2026-09-29', 94],
      ['2026-11-10', 90], // last session 22 days ago
    ),
    TODAY,
  );
  expect(r).toEqual({ stagnant: false });
});

test('the best result is the latest → never stagnant; empty and single sessions', () => {
  expect(
    detectStagnation(pts(['2026-10-01', 90], ['2026-11-01', 95], ['2026-11-28', 100]), TODAY),
  ).toEqual({ stagnant: false });
  expect(detectStagnation([], TODAY)).toEqual({ stagnant: false });
  expect(detectStagnation(pts(['2026-11-28', 100]), TODAY)).toEqual({ stagnant: false });
});

test('unsorted input is sorted by date first', () => {
  const sorted = pts(
    ['2026-11-03', 100],
    ['2026-11-10', 98],
    ['2026-11-17', 99],
    ['2026-11-24', 97],
    ['2026-11-30', 96],
  );
  expect(detectStagnation([...sorted].reverse(), TODAY)).toEqual(detectStagnation(sorted, TODAY));
});

test('stagnationAdvice: 3+ stuck exercises → deload, otherwise variation', () => {
  expect([1, 2].map(stagnationAdvice)).toEqual(['variation', 'variation']);
  expect([3, 5].map(stagnationAdvice)).toEqual(['deload', 'deload']);
  expect(stagnationAdvice(0)).toBe('variation');
});

describe('findStagnant', () => {
  // one set of 100 × 5 per session → a constant e1RM; a heavier first session = the best
  const stuck = (name: string, firstDate: string) => ({
    name,
    sessions: [
      exerciseSession(firstDate, [[110, 5]]),
      exerciseSession('2026-11-10', [[100, 5]]),
      exerciseSession('2026-11-17', [[100, 5]]),
      exerciseSession('2026-11-24', [[100, 5]]),
      exerciseSession('2026-11-30', [[100, 5]]),
    ],
  });

  test('stuck exercises are listed longest first; progressing and abandoned ones are not', () => {
    const progressing = {
      name: 'Podciąganie',
      sessions: [
        exerciseSession('2026-11-10', [[60, 5]]),
        exerciseSession('2026-11-17', [[62.5, 5]]),
        exerciseSession('2026-11-24', [[65, 5]]),
        exerciseSession('2026-11-30', [[67.5, 5]]),
      ],
    };
    const abandoned = {
      name: 'Martwy ciąg',
      sessions: [
        exerciseSession('2026-08-01', [[150, 5]]),
        exerciseSession('2026-08-08', [[140, 5]]),
        exerciseSession('2026-08-15', [[140, 5]]),
        exerciseSession('2026-08-22', [[140, 5]]),
        exerciseSession('2026-08-29', [[140, 5]]),
      ],
    };
    const out = findStagnant(
      new Map([
        ['squat', stuck('Przysiad', '2026-10-20')],
        ['bench', stuck('Wyciskanie', '2026-11-03')],
        ['row', progressing],
        ['dead', abandoned],
      ]),
      TODAY,
    );
    expect(out.map((x) => [x.exerciseId, x.daysSince, x.sessionsSince])).toEqual([
      ['squat', 43, 4],
      ['bench', 29, 4],
    ]);
    expect(out[0]).toMatchObject({ name: 'Przysiad', bestDate: '2026-10-20' });
  });

  test('bodyweight exercises use max reps (no bodyweight known → no e1RM)', () => {
    const reps = (date: string, n: number) =>
      exerciseSession(date, [[null, n]], { trackingType: 'bodyweight_reps' });
    const out = findStagnant(
      new Map([
        [
          'pullup',
          {
            name: 'Podciąganie',
            sessions: [
              reps('2026-11-03', 12),
              reps('2026-11-10', 10),
              reps('2026-11-17', 11),
              reps('2026-11-24', 10),
              reps('2026-11-30', 11),
            ],
          },
        ],
      ]),
      TODAY,
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ bestValue: 12, sessionsSince: 4 });
  });

  test('nothing to report for no histories', () => {
    expect(findStagnant(new Map(), TODAY)).toEqual([]);
  });
});

test('isSnoozed: hidden until (not including) the stored day', () => {
  expect(isSnoozed('2026-12-10', '2026-12-02')).toBe(true);
  expect(isSnoozed('2026-12-10', '2026-12-09')).toBe(true);
  expect(isSnoozed('2026-12-10', '2026-12-10')).toBe(false);
  expect(isSnoozed(undefined, '2026-12-02')).toBe(false);
});
