import type { ScheduledOccurrence } from '@/data/repositories/scheduleRepo';
import type { WorkoutSession } from '@/data/types';

import { dayDots } from '../dots';

const occ = (
  date: string,
  planId: string,
  status: ScheduledOccurrence['status'],
): ScheduledOccurrence => ({
  date,
  planId,
  status,
  planName: planId,
  planColor: `#${planId}`,
  source: { type: 'rule', ruleId: 'r' },
});
const session = (
  id: string,
  date: string,
  planId: string | null,
  finished = true,
): WorkoutSession => ({
  id,
  date,
  planId,
  planNameSnapshot: null,
  startedAt: new Date(2026, 10, 30, 18),
  finishedAt: finished ? new Date(2026, 10, 30, 19) : null,
  bodyweightKg: null,
  notes: null,
});
const kinds = (m: Map<string, { kind: string; color: string }[]>, d: string) =>
  (m.get(d) ?? []).map((x) => `${x.kind}:${x.color}`);

test('occurrence status → dot kind in plan color', () => {
  const m = dayDots(
    [
      occ('2026-11-30', 'A', 'done'),
      occ('2026-12-01', 'B', 'missed'),
      occ('2026-12-04', 'A', 'planned'),
    ],
    new Map([['2026-11-30', [session('s1', '2026-11-30', 'A')]]]),
    new Map([['A', '#A']]),
    'orange',
  );
  expect(kinds(m, '2026-11-30')).toEqual(['done:#A']); // the session is the occurrence
  expect(kinds(m, '2026-12-01')).toEqual(['missed:#B']);
  expect(kinds(m, '2026-12-04')).toEqual(['planned:#A']);
});

test('unscheduled finished sessions get a filled dot; unfinished do not', () => {
  const m = dayDots(
    [],
    new Map([
      [
        '2026-12-02',
        [
          session('s1', '2026-12-02', 'A'),
          session('s2', '2026-12-02', null),
          session('s3', '2026-12-02', 'A', false),
        ],
      ],
    ]),
    new Map([['A', '#A']]),
    'orange',
  );
  expect(kinds(m, '2026-12-02')).toEqual(['done:#A', 'done:orange']);
});

test('no occurrence, no session → no dots (e.g. after skip)', () => {
  expect(dayDots([], new Map(), new Map(), 'orange').size).toBe(0);
});
