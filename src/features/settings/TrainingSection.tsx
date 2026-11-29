import { StyleSheet, View } from 'react-native';

import { useSetting, useWeightUnit } from '@/data/hooks/useSetting';
import {
  DEFAULT_BAR_KG,
  DEFAULT_INCREMENTS,
  DEFAULT_PLATES,
  resolveIncrements,
  settingsRepo,
  type Equipment,
  type PlateStock,
  type Settings,
} from '@/data/repositories/settingsRepo';
import { runRepo } from '@/data/run';
import { formatWeight, formatWeightValue } from '@/domain/units';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, IconButton, spacing, Switch, WeightField } from '@/ui';
import { useState } from 'react';

const t = pl.settings.training;
const EQUIPMENT_ORDER: Equipment[] = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'kettlebell',
  'band',
  'bodyweight',
  'other',
];
const MAX_PAIRS = 10;

const save = <K extends keyof Settings>(key: K, value: Settings[K]) =>
  runRepo(settingsRepo.set, key, value);
const valid = (kg: number | null, max: number): kg is number => kg != null && kg > 0 && kg <= max;

/** Bar, plates, default progression steps and the auto-fill switch (used by V4.2–V4.4). */
export function TrainingSection() {
  const unit = useWeightUnit();
  const bar = useSetting('barWeightKg', DEFAULT_BAR_KG);
  const plates = useSetting('plateInventory', [...DEFAULT_PLATES]);
  const stored = useSetting('defaultIncrements', {});
  const increments = resolveIncrements(stored);
  const autoFill = useSetting('progressionAutoFill', false);
  const [newPlate, setNewPlate] = useState<number | null>(null);

  const setPairs = (weightKg: number, pairs: number) =>
    save(
      'plateInventory',
      plates.map((p) => (p.weightKg === weightKg ? { ...p, pairs } : p)),
    );
  const addPlate = () => {
    if (!valid(newPlate, 100)) return;
    const next: PlateStock[] = plates.some((p) => p.weightKg === newPlate)
      ? plates.map((p) => (p.weightKg === newPlate ? { ...p, pairs: p.pairs || 1 } : p))
      : [...plates, { weightKg: newPlate, pairs: 1 }];
    save(
      'plateInventory',
      [...next].sort((a, b) => b.weightKg - a.weightKg),
    );
    setNewPlate(null);
  };

  return (
    <>
      <Card>
        <AppText variant="heading">{t.barAndPlates}</AppText>
        <WeightField
          testID="settings-bar-weight"
          label={`${t.barWeight} (${unit})`}
          unit={unit}
          valueKg={bar}
          commitOn="change"
          onChangeKg={(kg) => valid(kg, 100) && save('barWeightKg', kg)}
        />
        <AppText variant="muted">{t.plates}</AppText>
        {plates.map((p) => (
          <View key={p.weightKg} style={styles.row}>
            <AppText style={styles.flex}>{formatWeight(p.weightKg, unit)}</AppText>
            <IconButton
              testID={`plate-minus-${p.weightKg}`}
              icon="minus"
              accessibilityLabel={t.fewer(formatWeight(p.weightKg, unit))}
              disabled={p.pairs <= 0}
              onPress={() => setPairs(p.weightKg, p.pairs - 1)}
            />
            <AppText testID={`plate-pairs-${p.weightKg}`} style={styles.pairs}>
              {t.pairs(p.pairs)}
            </AppText>
            <IconButton
              testID={`plate-plus-${p.weightKg}`}
              icon="plus"
              accessibilityLabel={t.more(formatWeight(p.weightKg, unit))}
              disabled={p.pairs >= MAX_PAIRS}
              onPress={() => setPairs(p.weightKg, p.pairs + 1)}
            />
          </View>
        ))}
        <View style={styles.row}>
          <View style={styles.flex}>
            <WeightField
              testID="plate-new"
              label={`${t.addPlate} (${unit})`}
              unit={unit}
              valueKg={newPlate}
              commitOn="change"
              onChangeKg={setNewPlate}
            />
          </View>
          <Button
            testID="plate-add"
            variant="secondary"
            title={pl.common.add}
            disabled={!valid(newPlate, 100)}
            onPress={addPlate}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">{t.increments}</AppText>
        <AppText variant="caption">{t.incrementsHint}</AppText>
        {EQUIPMENT_ORDER.map((eq) => (
          <WeightField
            key={eq}
            testID={`increment-${eq}`}
            label={`${pl.exercises.equipment[eq]} (${unit})`}
            unit={unit}
            valueKg={stored[eq] ?? null}
            commitOn="change"
            placeholder={formatWeightValue(DEFAULT_INCREMENTS[eq], unit)}
            onChangeKg={(kg) => {
              if (kg == null) {
                const { [eq]: _removed, ...rest } = stored;
                save('defaultIncrements', rest);
              } else if (valid(kg, 100)) {
                save('defaultIncrements', { ...stored, [eq]: kg });
              }
            }}
          />
        ))}
        <AppText variant="caption" testID="increment-effective">
          {t.effective(formatWeight(increments.barbell, unit))}
        </AppText>
      </Card>

      <Card>
        <View style={styles.row}>
          <AppText style={styles.flex}>{t.autoFill}</AppText>
          <Switch
            testID="settings-auto-fill"
            accessibilityLabel={t.autoFill}
            value={autoFill}
            onValueChange={(on) => save('progressionAutoFill', on)}
          />
        </View>
        <AppText variant="caption">{t.autoFillHint}</AppText>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  pairs: { minWidth: 72, textAlign: 'center' },
});
