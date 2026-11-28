import {
  formatDecimal,
  formatSignedDecimal,
  formatWeight,
  kgToLb,
  lbToKg,
  parseDecimal,
  roundToIncrement,
} from '../units';

describe('parseDecimal', () => {
  test.each([
    ['82,5', 82.5],
    ['82.5', 82.5],
    ['80', 80],
    ['  7,25 ', 7.25],
    ['-10', -10],
    ['-2,5', -2.5],
    [',5', 0.5],
    ['82,', 82],
    ['0', 0],
  ])('%p → %p', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  test.each(['', '   ', 'abc', '8a', '1,2,3', '1.2.3', '-', ',', '--1', '1e3', 'NaN'])(
    '%p → null',
    (input) => {
      expect(parseDecimal(input)).toBeNull();
    },
  );
});

describe('kg/lb', () => {
  test('converts both ways', () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 3);
    expect(lbToKg(180)).toBeCloseTo(81.647, 3);
    expect(lbToKg(kgToLb(82.5))).toBeCloseTo(82.5, 10);
  });
});

describe('formatDecimal / formatWeight', () => {
  test('uses comma and max 2 fraction digits', () => {
    expect(formatDecimal(82.5)).toBe('82,5');
    expect(formatDecimal(80)).toBe('80');
    expect(formatDecimal(77.49999999)).toBe('77,5');
    expect(formatDecimal(1.005, 1)).toBe('1');
    expect(formatDecimal(-0.001)).toBe('0');
  });

  test('formatSignedDecimal', () => {
    expect(formatSignedDecimal(0.5)).toBe('+0,5');
    expect(formatSignedDecimal(-1.25)).toBe('−1,25');
    expect(formatSignedDecimal(0)).toBe('0');
    expect(formatSignedDecimal(-0.001)).toBe('0');
  });

  test('formats weight in kg and lb', () => {
    expect(formatWeight(82.5, 'kg')).toBe('82,5 kg');
    expect(formatWeight(100, 'lb')).toBe('220,46 lb');
  });
});

describe('roundToIncrement', () => {
  test('rounds to the nearest increment without float noise', () => {
    expect(roundToIncrement(77.4, 2.5)).toBe(77.5);
    expect(roundToIncrement(81.65, 1.25)).toBe(81.25);
    expect(roundToIncrement(0.1 + 0.2, 0.1)).toBe(0.3);
    expect(roundToIncrement(5, 0)).toBe(5);
  });
});
