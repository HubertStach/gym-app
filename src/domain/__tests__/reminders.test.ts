import { parseTime, reminderSchedule } from '../reminders';

test.each([
  ['18:00', { hour: 18, minute: 0 }],
  ['7:05', { hour: 7, minute: 5 }],
  [' 23:59 ', { hour: 23, minute: 59 }],
  ['24:00', null],
  ['18:60', null],
  ['abc', null],
])('parseTime(%p)', (text, out) => expect(parseTime(text)).toEqual(out));

const occ = (date: string, planName: string) => ({ date, planName });

test('one reminder per training day at the given time, next 14 days, past skipped', () => {
  const now = new Date(2026, 10, 30, 19, 0); // Mon 30.11, 19:00
  const r = reminderSchedule(
    [
      occ('2026-11-29', 'Old'), // before today
      occ('2026-11-30', 'Push'), // today, 18:00 already past
      occ('2026-12-02', 'Pull'),
      occ('2026-12-02', 'Core'),
      occ('2026-12-02', 'Pull'), // duplicate plan
      occ('2026-12-13', 'Legs'), // day 14
      occ('2026-12-14', 'Late'), // day 15 — out
    ],
    '2026-11-30',
    now,
    '18:00',
  );
  expect(r.map((x) => [x.id, x.planNames])).toEqual([
    ['reminder-2026-12-02', ['Pull', 'Core']],
    ['reminder-2026-12-13', ['Legs']],
  ]);
  expect(r[0]!.at).toEqual(new Date(2026, 11, 2, 18, 0));
});

test('today still upcoming is included; invalid time → nothing', () => {
  const now = new Date(2026, 10, 30, 7, 0);
  expect(reminderSchedule([occ('2026-11-30', 'Push')], '2026-11-30', now, '18:00')).toHaveLength(1);
  expect(reminderSchedule([occ('2026-11-30', 'Push')], '2026-11-30', now, '25:00')).toEqual([]);
});

test('local time across DST change (25.10.2026)', () => {
  const r = reminderSchedule(
    [occ('2026-10-26', 'Push')],
    '2026-10-24',
    new Date(2026, 9, 24, 12),
    '18:00',
  );
  expect(r[0]!.at.getHours()).toBe(18);
});
