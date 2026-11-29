import {
  addDaysKey,
  ageOn,
  daysBetweenKeys,
  formatDayLong,
  formatDisplayDate,
  formatMonthYear,
  formatShort,
  fromDateKey,
  isoWeekday,
  parseDisplayDate,
  rangeKeys,
  startOfWeekKey,
  toDateKey,
} from '../dates';

// Jest runs with TZ=Europe/Warsaw (src/test/globalSetup.js); guard so DST tests stay meaningful.
test('runs in a DST-observing time zone', () => {
  expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(-60);
  expect(new Date(2026, 6, 15).getTimezoneOffset()).toBe(-120);
});

describe('toDateKey / fromDateKey', () => {
  test('uses local date, not UTC', () => {
    // 00:30 in Warsaw is still the previous day in UTC — the toISOString() trap.
    expect(toDateKey(new Date(2026, 11, 1, 0, 30))).toBe('2026-12-01');
    expect(toDateKey(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01');
    expect(new Date(2026, 11, 1, 0, 30).toISOString().slice(0, 10)).toBe('2026-11-30');
  });

  test('fromDateKey returns local midnight', () => {
    const d = fromDateKey('2026-10-25');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 9, 25, 0]);
  });

  test('round-trips across the year', () => {
    for (const k of rangeKeys('2026-01-01', '2026-12-31'))
      expect(toDateKey(fromDateKey(k))).toBe(k);
  });

  test.each(['2026-13-01', '2026-02-30', '2026-1-1', 'abc', ''])('rejects %p', (k) => {
    expect(() => fromDateKey(k)).toThrow();
  });
});

describe('addDaysKey', () => {
  test('crosses month, year and leap day boundaries', () => {
    expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysKey('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysKey('2026-11-28', 0)).toBe('2026-11-28');
    expect(addDaysKey('2026-01-31', 30)).toBe('2026-03-02');
  });

  test('DST spring forward (last Sunday of March: 2026-03-29)', () => {
    expect(addDaysKey('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDaysKey('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDaysKey('2026-03-30', -2)).toBe('2026-03-28');
  });

  test('DST fall back (last Sunday of October: 2026-10-25)', () => {
    expect(addDaysKey('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDaysKey('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDaysKey('2026-10-26', -2)).toBe('2026-10-24');
  });
});

describe('isoWeekday', () => {
  test.each([
    ['2026-11-30', 1],
    ['2026-12-01', 2],
    ['2026-12-05', 6],
    ['2026-11-29', 7],
    ['2026-03-29', 7],
    ['2026-10-25', 7],
    ['2027-01-01', 5],
  ])('%p → %p', (key, day) => {
    expect(isoWeekday(key)).toBe(day);
  });
});

describe('rangeKeys', () => {
  test('inclusive, across DST weeks has exactly one entry per day', () => {
    expect(rangeKeys('2026-03-26', '2026-04-01')).toEqual([
      '2026-03-26',
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
      '2026-04-01',
    ]);
    expect(rangeKeys('2026-10-20', '2026-10-31')).toHaveLength(12);
  });

  test('single day and reversed range', () => {
    expect(rangeKeys('2026-12-01', '2026-12-01')).toEqual(['2026-12-01']);
    expect(rangeKeys('2026-12-02', '2026-12-01')).toEqual([]);
  });

  test('across year boundary', () => {
    expect(rangeKeys('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });
});

describe('startOfWeekKey', () => {
  test.each([
    ['2026-12-03', 1, '2026-11-30'],
    ['2026-12-03', 7, '2026-11-29'],
    ['2026-11-30', 1, '2026-11-30'],
    ['2026-11-29', 1, '2026-11-23'],
    ['2026-11-29', 7, '2026-11-29'],
    ['2027-01-01', 1, '2026-12-28'],
    ['2026-04-01', 1, '2026-03-30'],
  ] as const)('%p (start %p) → %p', (key, start, expected) => {
    expect(startOfWeekKey(key, start)).toBe(expected);
  });
});

describe('ageOn', () => {
  test.each([
    ['1990-11-28', '2026-11-28', 36],
    ['1990-11-29', '2026-11-28', 35],
    ['1990-12-01', '2026-11-28', 35],
    ['1990-01-01', '2026-11-28', 36],
    ['2028-02-29', '2029-02-28', 0],
    ['2028-02-29', '2029-03-01', 1],
  ])('born %p, on %p → %p', (birth, today, age) => {
    expect(ageOn(birth, today)).toBe(age);
  });
});

describe('formatting', () => {
  test('formatDayLong in Polish', () => {
    expect(formatDayLong('2026-12-01')).toBe('wtorek, 1 grudnia');
    expect(formatDayLong('2026-03-29')).toBe('niedziela, 29 marca');
  });

  test('formatDisplayDate / parseDisplayDate', () => {
    expect(formatDisplayDate('2026-12-01')).toBe('01.12.2026');
    expect(parseDisplayDate('01.12.2026')).toBe('2026-12-01');
    expect(parseDisplayDate(' 1.2.1990 ')).toBe('1990-02-01');
    expect(parseDisplayDate('29.02.2028')).toBe('2028-02-29');
    for (const bad of ['29.02.2026', '32.01.2026', '01.13.2026', '2026-12-01', '1.12.26', '']) {
      expect(parseDisplayDate(bad)).toBeNull();
    }
  });

  test('formatShort', () => {
    expect(formatShort('2026-12-01')).toBe('01.12');
    expect(formatShort('2027-01-09')).toBe('09.01');
  });

  test('daysBetweenKeys (across DST and years)', () => {
    expect(daysBetweenKeys('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetweenKeys('2026-10-24', '2026-10-26')).toBe(2);
    expect(daysBetweenKeys('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetweenKeys('2026-12-01', '2026-11-30')).toBe(-1);
    expect(daysBetweenKeys('2026-12-01', '2026-12-01')).toBe(0);
  });

  test('formatMonthYear (standalone month name)', () => {
    expect(formatMonthYear('2026-11-29')).toBe('listopad 2026');
    expect(formatMonthYear('2027-01-01')).toBe('styczeń 2027');
  });
});
