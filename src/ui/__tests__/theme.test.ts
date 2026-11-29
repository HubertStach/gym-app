import { getPlanColor, palette, planColorKeys } from '../theme';

/** WCAG 2.x contrast ratio of two #RRGGBB colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe.each(Object.entries(palette))('%s theme', (_, c) => {
  // text pairs used across the app: WCAG AA (4.5:1)
  test.each([
    ['text', 'bg'],
    ['text', 'surface'],
    ['textMuted', 'bg'],
    ['textMuted', 'surface'],
    ['textMuted', 'surfaceAlt'],
    ['primary', 'bg'],
    ['primary', 'surface'],
    ['onPrimary', 'primary'],
    ['danger', 'surface'],
    ['onPrimary', 'danger'],
    ['success', 'surface'],
  ] as const)('%s on %s ≥ 4.5', (fg, bg) => {
    expect(contrast(c[fg], c[bg])).toBeGreaterThanOrEqual(4.5);
  });

  // icons / non-text (trophy, focused bar): 3:1
  test('warning on surface ≥ 3', () => {
    expect(contrast(c.warning, c.surface)).toBeGreaterThanOrEqual(3);
  });
});

describe.each(['light', 'dark'] as const)('plan colors (%s)', (scheme) => {
  test.each(planColorKeys)('%s on surface ≥ 3 (non-text marker)', (key) => {
    expect(contrast(getPlanColor(key, scheme), palette[scheme].surface)).toBeGreaterThanOrEqual(3);
  });
});

test('unknown plan color key falls back to orange', () => {
  expect(getPlanColor('#EF4444', 'dark')).toBe(getPlanColor('orange', 'dark'));
});
