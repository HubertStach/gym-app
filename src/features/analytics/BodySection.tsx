import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAllMeasurements } from '@/data/hooks/useMeasurements';
import { useProfile } from '@/data/hooks/useProfile';
import { useWeightUnit } from '@/data/hooks/useSetting';
import type { BodyMeasurement } from '@/data/types';
import { bmi, movingAverage, weightChange, type DatePoint } from '@/domain/bodyMetrics';
import type { DateKey } from '@/domain/dates';
import { formatDecimal, formatSignedDecimal, formatSignedWeight } from '@/domain/units';
import { pl } from '@/i18n/pl';
import { AppText, Card, Chip, EmptyState, spacing, useTheme } from '@/ui';

import { LineChartCard } from './charts/LineChartCard';
import { fmtCm, fmtPct, weightFormatter } from './format';

const t = pl.analytics;
const METRICS = ['waistCm', 'chestCm', 'hipsCm', 'armCm', 'thighCm', 'bodyFatPct'] as const;
type Metric = (typeof METRICS)[number];

const pointsOf = (rows: readonly BodyMeasurement[], key: keyof BodyMeasurement): DatePoint[] =>
  rows.flatMap((m) => (typeof m[key] === 'number' ? [{ date: m.date, value: m[key] }] : []));

/** Weight (points + 7-day average), 30/90-day change, BMI and a chosen circumference. */
export function BodySection({ from, to }: { from: DateKey; to: DateKey }) {
  const all = useAllMeasurements(); // newest first
  const profile = useProfile();
  const [metric, setMetric] = useState<Metric>('waistCm');
  const unit = useWeightUnit();
  const { colors } = useTheme();
  if (all.isLoading) return null;
  if (all.error) return <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText>;
  if (all.data.length === 0) {
    return <EmptyState icon="scale-bathroom" title={t.emptyTitle} message={t.emptyBody} />;
  }
  const chrono = [...all.data].reverse();
  const inRange = chrono.filter((m) => m.date >= from && m.date <= to);
  const weights = pointsOf(chrono, 'weightKg');
  const rangeWeights = pointsOf(inRange, 'weightKg');
  const latest = weights[weights.length - 1];
  const bmiValue = bmi(latest?.value, profile.data?.heightCm);
  const change = (days: number) => {
    const c = weightChange(weights, days, to);
    return c ? `${formatSignedWeight(c.absKg, unit, 1)} (${formatSignedDecimal(c.pct, 1)}%)` : '—';
  };

  return (
    <View style={styles.root}>
      <LineChartCard
        testID="chart-weight"
        title={t.weight}
        points={rangeWeights}
        secondary={movingAverage(rangeWeights, 7)}
        formatValue={weightFormatter(unit)}
      />
      <View style={styles.tiles}>
        <Tile label={t.change30} value={change(30)} testID="body-change-30" />
        <Tile label={t.change90} value={change(90)} testID="body-change-90" />
        <Tile
          label={t.bmi}
          value={bmiValue == null ? '—' : formatDecimal(bmiValue, 1)}
          testID="body-bmi"
        />
      </View>
      <Card>
        <AppText variant="heading">{t.circumferences}</AppText>
        <View style={styles.chips}>
          {METRICS.map((m) => (
            <Chip
              key={m}
              testID={`body-metric-${m}`}
              label={t.metrics[m]}
              selected={metric === m}
              onPress={() => setMetric(m)}
            />
          ))}
        </View>
      </Card>
      <LineChartCard
        testID="chart-circumference"
        points={pointsOf(inRange, metric)}
        formatValue={metric === 'bodyFatPct' ? fmtPct : fmtCm}
      />
    </View>
  );
}

function Tile({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <Card style={styles.tile}>
      <AppText variant="caption">{label}</AppText>
      <AppText testID={testID}>{value}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flexGrow: 1, flexBasis: '30%', padding: spacing.md, gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
