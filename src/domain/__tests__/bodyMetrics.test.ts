import { bmi, bodyweightOn, movingAverage, weightChange, weightDeltas } from '../bodyMetrics';

describe('bmi', () => {
  test('computes kg/m²', () => {
    expect(bmi(80, 180)).toBeCloseTo(24.69, 2);
    expect(bmi(60, 165)).toBeCloseTo(22.04, 2);
  });

  test.each([
    [null, 180],
    [80, null],
    [0, 180],
    [80, 0],
    [-1, 180],
    [undefined, 180],
  ])('bmi(%p, %p) → null', (w, h) => {
    expect(bmi(w, h)).toBeNull();
  });
});

describe('movingAverage', () => {
  test('averages over the calendar window, not the point count', () => {
    const result = movingAverage([
      { date: '2026-11-01', value: 80 },
      { date: '2026-11-03', value: 82 },
      { date: '2026-11-07', value: 81 },
      { date: '2026-11-08', value: 79 }, // window 11-02..11-08 drops 11-01
    ]);
    expect(result.map((p) => p.date)).toEqual([
      '2026-11-01',
      '2026-11-03',
      '2026-11-07',
      '2026-11-08',
    ]);
    expect(result[0]!.value).toBe(80);
    expect(result[1]!.value).toBe(81);
    expect(result[2]!.value).toBe(81);
    expect(result[3]!.value).toBeCloseTo((82 + 81 + 79) / 3, 10);
  });

  test('sorts unsorted input and supports custom window', () => {
    const result = movingAverage(
      [
        { date: '2026-11-02', value: 4 },
        { date: '2026-11-01', value: 2 },
      ],
      1,
    );
    expect(result).toEqual([
      { date: '2026-11-01', value: 2 },
      { date: '2026-11-02', value: 4 },
    ]);
  });

  test('crosses month boundary and handles empty input', () => {
    const result = movingAverage([
      { date: '2026-11-28', value: 80 },
      { date: '2026-12-02', value: 84 },
    ]);
    expect(result[1]!.value).toBe(82);
    expect(movingAverage([])).toEqual([]);
  });
});

describe('weightChange', () => {
  const points = [
    { date: '2026-10-01', value: 85 },
    { date: '2026-10-29', value: 83 },
    { date: '2026-11-20', value: 82 },
    { date: '2026-11-28', value: 81 },
  ];

  test('compares latest with last point on or before today − days', () => {
    // baseline for 30 days before 2026-11-28 = 2026-10-29 → 83
    const r = weightChange(points, 30, '2026-11-28');
    expect(r!.absKg).toBeCloseTo(-2, 10);
    expect(r!.pct).toBeCloseTo((-2 / 83) * 100, 10);
  });

  test('ignores points after today', () => {
    const r = weightChange(points, 30, '2026-11-25');
    // current = 2026-11-20 (82), baseline ≤ 2026-10-26 = 2026-10-01 (85)
    expect(r!.absKg).toBeCloseTo(-3, 10);
  });

  test('null when history is shorter than the window', () => {
    expect(weightChange(points, 90, '2026-11-28')).toBeNull();
    expect(weightChange([], 30, '2026-11-28')).toBeNull();
  });

  test('null when baseline is zero', () => {
    expect(
      weightChange(
        [
          { date: '2026-01-01', value: 0 },
          { date: '2026-03-01', value: 1 },
        ],
        30,
        '2026-03-01',
      ),
    ).toBeNull();
  });
});

describe('weightDeltas', () => {
  test('delta vs previous weighed entry, skipping entries without weight', () => {
    const d = weightDeltas([
      { date: '2026-11-28', weightKg: 81 },
      { date: '2026-11-10', weightKg: 83 },
      { date: '2026-11-20', weightKg: null },
      { date: '2026-11-15', weightKg: 82.5 },
    ]);
    expect(d.get('2026-11-10')).toBeNull();
    expect(d.get('2026-11-15')).toBeCloseTo(-0.5, 10);
    expect(d.get('2026-11-28')).toBeCloseTo(-1.5, 10);
    expect(d.has('2026-11-20')).toBe(false);
  });

  test('empty input', () => {
    expect(weightDeltas([]).size).toBe(0);
  });
});

describe('bodyweightOn', () => {
  const ms = [
    { date: '2026-11-20', weightKg: 82 },
    { date: '2026-11-10', weightKg: 83 },
    { date: '2026-11-25', weightKg: null }, // circumference-only entry
    { date: '2026-11-28', weightKg: 81 },
  ];

  test('last weight on or before the date (unsorted input)', () => {
    expect(bodyweightOn('2026-11-28', ms)).toBe(81);
    expect(bodyweightOn('2026-11-27', ms)).toBe(82);
    expect(bodyweightOn('2026-11-20', ms)).toBe(82);
    expect(bodyweightOn('2026-11-15', ms)).toBe(83);
  });

  test('null before the first weight or with no data', () => {
    expect(bodyweightOn('2026-11-09', ms)).toBeNull();
    expect(bodyweightOn('2026-11-28', [])).toBeNull();
  });
});
