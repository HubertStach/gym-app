export type PlateStock = { weightKg: number; pairs: number };

export type PlatesResult =
  | {
      ok: true;
      /** One side of the bar, heaviest first (the other side mirrors it). */
      plates: number[];
      perSideKg: number;
      /** bar + both sides */
      achievedKg: number;
      /** target − achieved; > 0 when the plates you own cannot make the exact weight */
      remainderKg: number;
    }
  | { ok: false; reason: 'below_bar' };

const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

/**
 * Plates to load on each side: greedy from the heaviest plate, limited by the number of pairs
 * owned. Greedy is exact for the usual plate sets; otherwise `remainderKg` tells how far off
 * the closest loadable weight is.
 */
export function platesPerSide(
  targetKg: number,
  barKg: number,
  inventory: readonly PlateStock[],
): PlatesResult {
  if (!(targetKg >= barKg)) return { ok: false, reason: 'below_bar' };
  let left = round4((targetKg - barKg) / 2);
  const plates: number[] = [];
  for (const p of [...inventory].sort((a, b) => b.weightKg - a.weightKg)) {
    if (!(p.weightKg > 0)) continue;
    for (let i = 0; i < p.pairs && left >= p.weightKg - 1e-9; i++) {
      plates.push(p.weightKg);
      left = round4(left - p.weightKg);
    }
  }
  const perSideKg = round4(plates.reduce((a, b) => a + b, 0));
  const achievedKg = round4(barKg + 2 * perSideKg);
  return { ok: true, plates, perSideKg, achievedKg, remainderKg: round4(targetKg - achievedKg) };
}
