import { rangeStart } from '../range';

test('range start (today inclusive)', () => {
  expect(rangeStart('4w', '2026-12-02')).toBe('2026-11-05'); // 28 days
  expect(rangeStart('1y', '2026-12-02')).toBe('2025-12-03');
  expect(rangeStart('all', '2026-12-02', '2024-03-01')).toBe('2024-03-01');
  expect(rangeStart('all', '2026-12-02', null)).toBe('2025-12-03');
});
