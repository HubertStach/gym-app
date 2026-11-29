import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSetting, useWeightUnit } from '@/data/hooks/useSetting';
import { DEFAULT_BAR_KG, DEFAULT_PLATES } from '@/data/repositories/settingsRepo';
import { platesPerSide } from '@/domain/plates';
import { formatWeight, formatWeightValue } from '@/domain/units';
import { pl } from '@/i18n/pl';
import { AppText, heatScale, Sheet, spacing, useTheme, WeightField } from '@/ui';

const t = pl.workout.plates;
/** Bar sleeve height (dp) and the tallest / thinnest plate drawn. */
const MAX_H = 110;
const MIN_H = 26;

/** Where the plate rectangles sit relative to the bar. */
export function PlateCalculatorSheet({
  visible,
  initialKg,
  onClose,
}: {
  visible: boolean;
  /** Target to start with (weight of the tapped set / first working set). */
  initialKg: number | null;
  onClose: () => void;
}) {
  const unit = useWeightUnit();
  const bar = useSetting('barWeightKg', DEFAULT_BAR_KG);
  const inventory = useSetting('plateInventory', [...DEFAULT_PLATES]);
  const [target, setTarget] = useState<number | null>(initialKg);
  // the sheet stays mounted: take the new set's weight each time it opens
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setTarget(initialKg);
  }

  const { colors } = useTheme();
  const result = target != null ? platesPerSide(target, bar, inventory) : null;
  return (
    <Sheet visible={visible} title={t.title} onClose={onClose}>
      <WeightField
        testID="plates-target"
        label={`${t.target} (${unit})`}
        unit={unit}
        valueKg={target}
        onChangeKg={setTarget}
        commitOn="change"
      />
      <AppText variant="caption">{t.bar(formatWeight(bar, unit))}</AppText>
      {result == null ? (
        <AppText variant="muted">{t.enterTarget}</AppText>
      ) : !result.ok ? (
        <AppText testID="plates-below-bar" style={[styles.warn, { color: colors.warning }]}>
          {t.belowBar(formatWeight(bar, unit))}
        </AppText>
      ) : (
        <>
          <PlateDrawing plates={result.plates} inventory={inventory.map((p) => p.weightKg)} />
          <AppText testID="plates-summary" variant="heading">
            {result.plates.length === 0
              ? t.barOnly
              : t.perSide(
                  result.plates.map((p) => formatWeightValue(p, unit)).join(' + '),
                  formatWeight(result.perSideKg, unit),
                )}
          </AppText>
          {result.remainderKg > 0 ? (
            <AppText testID="plates-remainder" style={[styles.warn, { color: colors.warning }]}>
              {t.closest(formatWeight(result.achievedKg, unit))}
            </AppText>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

/** One side of the bar: rectangles whose height follows the plate weight, colored by size. */
function PlateDrawing({ plates, inventory }: { plates: number[]; inventory: number[] }) {
  const { scheme, colors } = useTheme();
  const unit = useWeightUnit();
  const sizes = [...new Set(inventory)].sort((a, b) => a - b);
  const heaviest = Math.max(...sizes, 1);
  const color = (w: number) => {
    const rank = sizes.indexOf(w);
    const step = sizes.length > 1 ? rank / (sizes.length - 1) : 1;
    return heatScale[scheme][Math.round(step * (heatScale[scheme].length - 1))]!;
  };
  return (
    <View testID="plates-drawing" style={styles.drawing} accessibilityElementsHidden>
      <View style={[styles.bar, { backgroundColor: colors.border }]} />
      {plates.map((w, i) => (
        <View key={`${w}-${i}`} style={styles.plateCol}>
          <View
            style={[
              styles.plate,
              {
                height: MIN_H + ((MAX_H - MIN_H) * w) / heaviest,
                backgroundColor: color(w),
              },
            ]}
          />
          <AppText variant="caption">{formatWeightValue(w, unit, 1)}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  warn: { fontWeight: '600' },
  drawing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: MAX_H + 24,
    paddingHorizontal: spacing.sm,
  },
  bar: { width: 28, height: 10, borderRadius: 3, marginBottom: 18 },
  plateCol: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  plate: { width: 16, borderRadius: 3 },
});
