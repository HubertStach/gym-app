export type WeightUnit = 'kg' | 'lb';

const LB_PER_KG = 2.20462262185;
const DECIMAL_RE = /^-?(\d+([.,]\d*)?|[.,]\d+)$/;

/** "82,5" → 82.5, "82.5" → 82.5, "" / "abc" → null. */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/\s/g, '');
  if (!DECIMAL_RE.test(s)) return null;
  return Number(s.replace(',', '.'));
}

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  return lb / LB_PER_KG;
}

/** Polish decimal format, max 2 fraction digits: 82.5 → "82,5", 80 → "80". */
export function formatDecimal(value: number, maxFractionDigits = 2): string {
  const f = 10 ** maxFractionDigits;
  const rounded = Math.round(value * f) / f;
  return String(rounded === 0 ? 0 : rounded).replace('.', ',');
}

/** Change values: 0.5 → "+0,5", -0.5 → "−0,5" (typographic minus), ~0 → "0". */
export function formatSignedDecimal(value: number, maxFractionDigits = 2): string {
  const s = formatDecimal(Math.abs(value), maxFractionDigits);
  if (s === '0') return s;
  return `${value > 0 ? '+' : '−'}${s}`;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${formatDecimal(unit === 'lb' ? kgToLb(kg) : kg)} ${unit}`;
}

export function roundToIncrement(value: number, inc: number): number {
  if (inc <= 0) return value;
  // toFixed strips float noise like 77.49999999 from the division/multiplication.
  return Number((Math.round(value / inc) * inc).toFixed(10));
}
