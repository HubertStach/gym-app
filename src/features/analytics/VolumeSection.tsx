import { StyleSheet, View } from 'react-native';

import { useExerciseMuscles } from '@/data/hooks/useAnalytics';
import { useMuscleGroups } from '@/data/hooks/useExercises';
import { useWeightUnit } from '@/data/hooks/useSetting';
import type { WorkingSetRow } from '@/data/repositories/analyticsRepo';
import { weeklyVolume } from '@/domain/analytics';
import { addDaysKey, formatShort, startOfWeekKey, type DateKey } from '@/domain/dates';
import { muscleSetStats } from '@/domain/muscleVolume';
import { pl } from '@/i18n/pl';
import { EmptyState, spacing } from '@/ui';

import { MuscleHeatMap } from './MuscleHeatMap';
import { BarChartCard, type Bar } from './charts/BarChartCard';
import { fmtCount, weightFormatter } from './format';

const t = pl.analytics;

type Props = { rows: readonly WorkingSetRow[]; from: DateKey; to: DateKey; weekStartsOn: 1 | 7 };

/** Working sets per muscle (this week vs weekly average in the range) and weekly volume. */
export function VolumeSection({ rows, from, to, weekStartsOn }: Props) {
  const muscles = useExerciseMuscles();
  const groups = useMuscleGroups();
  const unit = useWeightUnit();
  if (rows.length === 0) {
    return <EmptyState icon="chart-bar" title={t.emptyTitle} message={t.emptyWorkout} />;
  }
  const { thisWeek, average } = muscleSetStats(rows, muscles.data, from, to, weekStartsOn);

  const muscleBars: Bar[] = groups.data.flatMap((g) => {
    const now = thisWeek.get(g.id) ?? 0;
    const avg = average.get(g.id) ?? 0;
    if (!now && !avg) return [];
    const short = g.namePl.slice(0, 4);
    return [
      { label: short, name: `${g.namePl} — ${t.thisWeek}`, value: now },
      { label: '', name: `${g.namePl} — ${t.average}`, value: avg, muted: true, gapAfter: 10 },
    ];
  });

  const volume: Bar[] = weeklyVolume(rows, weekStartsOn)
    .filter((w) => w.weekStart >= startOfWeekKey(from, weekStartsOn))
    .map((w) => ({
      label: formatShort(w.weekStart),
      name: `${formatShort(w.weekStart)}–${formatShort(addDaysKey(w.weekStart, 6))}`,
      value: w.volumeKg,
    }));

  return (
    <View style={styles.root}>
      <MuscleHeatMap rows={rows} from={from} to={to} weekStartsOn={weekStartsOn} />
      <BarChartCard
        testID="chart-muscles"
        title={t.setsPerMuscle}
        hint={t.setsPerMuscleHint}
        bars={muscleBars}
        formatValue={fmtCount}
      />
      <BarChartCard
        testID="chart-volume"
        title={t.weeklyVolume(unit)}
        bars={volume}
        formatValue={weightFormatter(unit)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: spacing.md } });
