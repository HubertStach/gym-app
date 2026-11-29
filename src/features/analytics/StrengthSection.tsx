import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { WorkingSetRow } from '@/data/repositories/analyticsRepo';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { analyticsRepo } from '@/data/repositories/analyticsRepo';
import { metricSeries, seriesChangePct, strengthMetric } from '@/domain/analytics';
import { pl } from '@/i18n/pl';
import { AppText, Card, EmptyState, spacing, touchTarget, useTheme } from '@/ui';

import { Sparkline } from './charts/Sparkline';
import { formatChangePct, formatMetric, metricLabel } from './format';

const t = pl.analytics;

/** Exercises done in the range with their main metric trend; tap → exercise progress. */
export function StrengthSection({ rows }: { rows: readonly WorkingSetRow[] }) {
  const { colors } = useTheme();
  const unit = useWeightUnit();
  if (rows.length === 0) {
    return <EmptyState icon="arm-flex-outline" title={t.emptyTitle} message={t.emptyWorkout} />;
  }
  const history = analyticsRepo.groupByExercise(rows);
  return (
    <Card>
      <AppText variant="caption">{t.strengthHint}</AppText>
      {analyticsRepo.performedExercises(rows).map((e) => {
        const h = history.get(e.exerciseId) ?? [];
        const metric = strengthMetric(h);
        const series = metricSeries(h, metric);
        const last = series[series.length - 1];
        const change = seriesChangePct(series);
        return (
          <Pressable
            key={e.exerciseId}
            testID={`strength-row-${e.exerciseId}`}
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/analytics/exercise/[id]', params: { id: e.exerciseId } })
            }
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.body}>
              <AppText numberOfLines={1}>{e.name}</AppText>
              <AppText variant="caption">
                {[
                  t.sessions(e.sessionCount),
                  last ? `${metricLabel[metric]} ${formatMetric(metric, last.value, unit)}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
            <Sparkline values={series.map((p) => p.value)} />
            {change != null ? (
              <AppText
                testID={`strength-change-${e.exerciseId}`}
                style={[
                  styles.change,
                  { color: change > 0 ? colors.success : change < 0 ? colors.danger : colors.text },
                ]}
              >
                {formatChangePct(change)}
              </AppText>
            ) : (
              <View style={styles.change} />
            )}
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget + 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, gap: 2 },
  change: { width: 64, textAlign: 'right' },
});
