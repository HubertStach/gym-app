import { warmupSets } from '../warmup';

const bar = (w: number, barKg = 20) =>
  warmupSets(w, { equipment: 'barbell', barKg, incrementKg: 2.5 });
const other = (
  w: number,
  equipment: 'dumbbell' | 'machine' | 'cable' | 'kettlebell',
  inc: number,
) => warmupSets(w, { equipment, barKg: 20, incrementKg: inc });

describe('barbell', () => {
  test('100 kg → bar × 10, then 40 / 60 / 80 %', () => {
    expect(bar(100)).toEqual([
      { weightKg: 20, reps: 10 },
      { weightKg: 40, reps: 5 },
      { weightKg: 60, reps: 3 },
      { weightKg: 80, reps: 2 },
    ]);
  });

  test('25 kg: no bar × 10 (25 < 1,5 × 20), 40 % and 60 % are below the bar → only 20 × 2', () => {
    expect(bar(25)).toEqual([{ weightKg: 20, reps: 2 }]);
  });

  test('rounded down to 2,5 kg (no float noise)', () => {
    expect(bar(87.5).map((s) => s.weightKg)).toEqual([20, 35, 52.5, 70]);
    expect(bar(60).map((s) => s.weightKg)).toEqual([20, 24 - 1.5, 35, 47.5]); // 24 → 22.5
  });

  test('working weight at the bar or lighter → nothing', () => {
    expect(bar(20)).toEqual([]);
    expect(bar(15)).toEqual([]);
  });

  test('a different bar (15 kg): bar set appears from 22,5 kg; duplicates removed', () => {
    expect(bar(22.5, 15)[0]).toEqual({ weightKg: 15, reps: 10 });
    const w = bar(37.5, 15).map((s) => s.weightKg);
    expect(new Set(w).size).toBe(w.length);
  });
});

describe('dumbbell / machine / cable / kettlebell', () => {
  test('dumbbell 30 kg, step 2 → 14 × 8, 22 × 4 (rounded down)', () => {
    expect(other(30, 'dumbbell', 2)).toEqual([
      { weightKg: 14, reps: 8 },
      { weightKg: 22, reps: 4 },
    ]);
  });

  test('machine 100 kg, step 5 → 50 × 8, 75 × 4', () => {
    expect(other(100, 'machine', 5)).toEqual([
      { weightKg: 50, reps: 8 },
      { weightKg: 75, reps: 4 },
    ]);
  });

  test('zeros and duplicates dropped: kettlebell 6 kg, step 4', () => {
    // 50 % = 3 → 0 (dropped), 75 % = 4.5 → 4
    expect(other(6, 'kettlebell', 4)).toEqual([{ weightKg: 4, reps: 4 }]);
    // both round to the same weight → one set
    expect(other(10, 'cable', 5)).toEqual([{ weightKg: 5, reps: 8 }]);
  });
});

test('other equipment and invalid weights → no warm-up', () => {
  for (const equipment of ['bodyweight', 'band', 'other'] as const) {
    expect(warmupSets(50, { equipment, barKg: 20, incrementKg: 2 })).toEqual([]);
  }
  expect(bar(0)).toEqual([]);
  expect(bar(Number.NaN)).toEqual([]);
});
