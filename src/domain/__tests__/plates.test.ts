import { platesPerSide, type PlateStock } from '../plates';

const INV: PlateStock[] = [
  { weightKg: 25, pairs: 2 },
  { weightKg: 20, pairs: 2 },
  { weightKg: 15, pairs: 1 },
  { weightKg: 10, pairs: 2 },
  { weightKg: 5, pairs: 2 },
  { weightKg: 2.5, pairs: 2 },
  { weightKg: 1.25, pairs: 2 },
];

test('100 kg on a 20 kg bar → 25 + 15 per side', () => {
  expect(platesPerSide(100, 20, INV)).toEqual({
    ok: true,
    plates: [25, 15],
    perSideKg: 40,
    achievedKg: 100,
    remainderKg: 0,
  });
});

test('the bar alone: no plates', () => {
  expect(platesPerSide(20, 20, INV)).toEqual({
    ok: true,
    plates: [],
    perSideKg: 0,
    achievedKg: 20,
    remainderKg: 0,
  });
});

test('below the bar → error', () => {
  expect(platesPerSide(15, 20, INV)).toEqual({ ok: false, reason: 'below_bar' });
  expect(platesPerSide(Number.NaN, 20, INV)).toEqual({ ok: false, reason: 'below_bar' });
});

test('1,25 kg plates make 2,5 kg jumps; mixed sizes, heaviest first', () => {
  const r = platesPerSide(62.5, 20, INV);
  expect(r).toMatchObject({ ok: true, plates: [20, 1.25], remainderKg: 0 });
  const small = platesPerSide(25, 20, INV);
  expect(small).toMatchObject({ ok: true, plates: [2.5], achievedKg: 25 });
});

test('limited by the pairs owned: not enough plates → closest weight and the remainder', () => {
  // 2 × 25 + 2 × 20 + 1 × 15 + 2 × 10 + 2 × 5 + 2 × 2,5 + 2 × 1,25 = 142,5 per side
  const r = platesPerSide(400, 20, INV);
  expect(r).toMatchObject({ ok: true, perSideKg: 142.5, achievedKg: 305, remainderKg: 95 });
  if (r.ok) expect(r.plates.filter((p) => p === 15)).toHaveLength(1); // only one pair of 15s
});

test('cannot be made exactly with the plates owned → remainder > 0', () => {
  const r = platesPerSide(61, 20, INV); // 20.5 per side, smallest plate 1.25
  expect(r).toMatchObject({ ok: true, plates: [20], achievedKg: 60, remainderKg: 1 });
});

test('no float noise (0.1 + 0.2 style sums)', () => {
  const inv = [
    { weightKg: 0.1, pairs: 5 },
    { weightKg: 0.2, pairs: 5 },
  ];
  expect(platesPerSide(20.6, 20, inv)).toMatchObject({ plates: [0.2, 0.1], remainderKg: 0 });
});

test('zero-pair and invalid plates are ignored; unsorted input is fine', () => {
  const r = platesPerSide(60, 20, [
    { weightKg: 5, pairs: 2 },
    { weightKg: 20, pairs: 0 },
    { weightKg: 0, pairs: 9 },
    { weightKg: 10, pairs: 2 },
  ]);
  expect(r).toMatchObject({ plates: [10, 10], achievedKg: 60 });
});
