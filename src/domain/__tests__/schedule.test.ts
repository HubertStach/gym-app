import {
  expandSchedule,
  occurrenceStatus,
  type ScheduleEntryLike,
  type ScheduleRuleLike,
} from '../schedule';

const rule = (p: Partial<ScheduleRuleLike> = {}): ScheduleRuleLike => ({
  id: 'r1',
  kind: 'weekly',
  planIds: ['A'],
  weekdays: [1, 3, 5],
  startDate: '2026-11-30', // Monday
  endDate: null,
  isActive: true,
  ...p,
});
const add = (id: string, date: string, planId: string): ScheduleEntryLike => ({
  id,
  date,
  kind: 'add',
  planId,
  ruleId: null,
});
const skip = (date: string, ruleId = 'r1'): ScheduleEntryLike => ({
  id: `s-${date}`,
  date,
  kind: 'skip',
  planId: null,
  ruleId,
});
const brief = (occ: ReturnType<typeof expandSchedule>) => occ.map((o) => `${o.date}:${o.planId}`);

describe('expandSchedule', () => {
  test('weekly Mon/Wed/Fri', () => {
    expect(brief(expandSchedule([rule()], [], '2026-11-30', '2026-12-06'))).toEqual([
      '2026-11-30:A',
      '2026-12-02:A',
      '2026-12-04:A',
    ]);
  });

  test('nothing before startDate', () => {
    expect(brief(expandSchedule([rule()], [], '2026-11-23', '2026-11-29'))).toEqual([]);
  });

  test('rotation A/B/C across a month boundary', () => {
    const r = rule({ kind: 'rotation', planIds: ['A', 'B', 'C'] });
    expect(brief(expandSchedule([r], [], '2026-11-30', '2026-12-11'))).toEqual([
      '2026-11-30:A',
      '2026-12-02:B',
      '2026-12-04:C',
      '2026-12-07:A',
      '2026-12-09:B',
      '2026-12-11:C',
    ]);
  });

  test('rotation counts from startDate, not from the visible range', () => {
    const r = rule({ kind: 'rotation', planIds: ['A', 'B', 'C'] });
    // December view: 30.11 = A, 2.12 = B, 4.12 = C, 7.12 = A …
    expect(brief(expandSchedule([r], [], '2026-12-07', '2026-12-09'))).toEqual([
      '2026-12-07:A',
      '2026-12-09:B',
    ]);
    // far range: 52 weeks × 3 days = 156 ≡ 0 (mod 3)
    expect(brief(expandSchedule([r], [], '2027-11-29', '2027-11-29'))).toEqual(['2027-11-29:A']);
  });

  test('rotation starting mid-week on a non-training day', () => {
    const r = rule({ kind: 'rotation', planIds: ['A', 'B'], startDate: '2026-12-01' }); // Tue
    expect(brief(expandSchedule([r], [], '2026-12-01', '2026-12-07'))).toEqual([
      '2026-12-02:A',
      '2026-12-04:B',
      '2026-12-07:A',
    ]);
  });

  test('endDate is inclusive', () => {
    expect(
      brief(expandSchedule([rule({ endDate: '2026-12-02' })], [], '2026-11-30', '2026-12-31')),
    ).toEqual(['2026-11-30:A', '2026-12-02:A']);
  });

  test('inactive rule and empty weekdays produce nothing', () => {
    expect(expandSchedule([rule({ isActive: false })], [], '2026-11-30', '2026-12-31')).toEqual([]);
    expect(expandSchedule([rule({ weekdays: [] })], [], '2026-11-30', '2026-12-31')).toEqual([]);
  });

  test('skip removes one occurrence and does not shift the rotation', () => {
    const r = rule({ kind: 'rotation', planIds: ['A', 'B', 'C'] });
    expect(brief(expandSchedule([r], [skip('2026-12-02')], '2026-11-30', '2026-12-04'))).toEqual([
      '2026-11-30:A',
      '2026-12-04:C',
    ]);
  });

  test('skip of another rule does not apply', () => {
    expect(
      brief(expandSchedule([rule()], [skip('2026-11-30', 'other')], '2026-11-30', '2026-11-30')),
    ).toEqual(['2026-11-30:A']);
  });

  test('add entries in range only, with their source', () => {
    const occ = expandSchedule(
      [],
      [add('e1', '2026-12-01', 'B'), add('e2', '2027-01-05', 'B')],
      '2026-11-30',
      '2026-12-31',
    );
    expect(occ).toEqual([
      { date: '2026-12-01', planId: 'B', source: { type: 'entry', entryId: 'e1' } },
    ]);
  });

  test('two plans the same day are ordered by plan sortOrder', () => {
    const occ = expandSchedule(
      [rule({ planIds: ['B'], weekdays: [1] })],
      [add('e1', '2026-11-30', 'A')],
      '2026-11-30',
      '2026-11-30',
      new Map([
        ['A', 0],
        ['B', 1],
      ]),
    );
    expect(brief(occ)).toEqual(['2026-11-30:A', '2026-11-30:B']);
    expect(occ[1]!.source).toEqual({ type: 'rule', ruleId: 'r1' });
  });

  test('moving = skip + add', () => {
    const occ = expandSchedule(
      [rule()],
      [skip('2026-12-02'), add('e1', '2026-12-03', 'A')],
      '2026-11-30',
      '2026-12-04',
    );
    expect(brief(occ)).toEqual(['2026-11-30:A', '2026-12-03:A', '2026-12-04:A']);
  });
});

describe('occurrenceStatus', () => {
  const occ = { date: '2026-11-30', planId: 'A' };
  const finished = new Date(2026, 10, 30, 19);

  test('done when a finished session of the plan exists that day', () => {
    expect(
      occurrenceStatus(
        occ,
        [{ date: '2026-11-30', planId: 'A', finishedAt: finished }],
        '2026-12-05',
      ),
    ).toBe('done');
  });
  test('unfinished, other plan or other day does not count', () => {
    const sessions = [
      { date: '2026-11-30', planId: 'A', finishedAt: null },
      { date: '2026-11-30', planId: 'B', finishedAt: finished },
      { date: '2026-12-01', planId: 'A', finishedAt: finished },
    ];
    expect(occurrenceStatus(occ, sessions, '2026-12-05')).toBe('missed');
    expect(occurrenceStatus(occ, sessions, '2026-11-30')).toBe('planned'); // today
    expect(occurrenceStatus(occ, [], '2026-11-29')).toBe('planned');
  });
});
