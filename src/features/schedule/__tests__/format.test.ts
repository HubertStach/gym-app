import { describeRule, formatWeekdays } from '../format';

const names = new Map([
  ['a', 'A'],
  ['b', 'B'],
  ['c', 'C'],
  ['push', 'Push'],
]);

test('formatWeekdays sorts and abbreviates', () => {
  expect(formatWeekdays([4, 1])).toBe('pn, czw');
  expect(formatWeekdays([7, 6, 3])).toBe('śr, sob, nd');
});

test('describeRule', () => {
  expect(
    describeRule(
      {
        kind: 'weekly',
        planIds: ['push'],
        weekdays: [1, 4],
        startDate: '2026-12-01',
        endDate: null,
      },
      names,
    ),
  ).toBe('Push · pn, czw · od 01.12.2026');
  expect(
    describeRule(
      {
        kind: 'rotation',
        planIds: ['a', 'b', 'c'],
        weekdays: [1, 3, 5],
        startDate: '2026-12-01',
        endDate: '2027-02-28',
      },
      names,
    ),
  ).toBe('Rotacja A → B → C · pn, śr, pt · od 01.12.2026 · do 28.02.2027');
  expect(
    describeRule(
      { kind: 'weekly', planIds: ['gone'], weekdays: [2], startDate: '2026-12-01', endDate: null },
      names,
    ),
  ).toBe('(usunięty plan) · wt · od 01.12.2026');
});
