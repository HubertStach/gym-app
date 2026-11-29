import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useExerciseHistory } from '@/data/hooks/useAnalytics';
import { useExercise } from '@/data/hooks/useExercises';
import { useWeightUnit } from '@/data/hooks/useSetting';
import {
  progressMetrics,
  progressSeries,
  metricSeries,
  strengthMetric,
  type ExerciseSession,
  type ProgressMetric,
} from '@/domain/analytics';
import { formatDisplayDate, toDateKey } from '@/domain/dates';
import { detectStagnation } from '@/domain/stagnation';
import { formatDecimal, type WeightUnit } from '@/domain/units';
import { pl } from '@/i18n/pl';
import { AppText, EmptyState, Screen, SegmentedControl, useTheme } from '@/ui';

import { LineChartCard } from './charts/LineChartCard';
import { RecentSessionsCard, RecordsCard } from './ExerciseHistoryCards';
import { weightFormatter } from './format';

const t = pl.analytics;

const formatFor = (metric: ProgressMetric, unit: WeightUnit) => (v: number) =>
  metric === 'reps'
    ? formatDecimal(v, 0)
    : metric === 'duration'
      ? t.valueSec(formatDecimal(v, 0))
      : weightFormatter(unit)(v);

/** Progress of one exercise: metric switch, chart, records, recent sessions. */
export function ExerciseProgress({ id }: { id: string }) {
  const { colors } = useTheme();
  const exercise = useExercise(id);
  const history = useExerciseHistory(id);
  if (exercise.isLoading || history.isLoading) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (exercise.error || history.error || !exercise.data) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>
          {exercise.data ? pl.common.error : pl.exercises.notFound}
        </AppText>
      </Screen>
    );
  }
  return <ProgressBody name={exercise.data.name} history={history.data} />;
}

function ProgressBody({ name, history }: { name: string; history: ExerciseSession[] }) {
  const { colors } = useTheme();
  const metrics = progressMetrics(history);
  const unit = useWeightUnit();
  const [chosen, setChosen] = useState<ProgressMetric | null>(null);
  const metric = chosen && metrics.includes(chosen) ? chosen : metrics[0]!;
  const stagnation = detectStagnation(
    metricSeries(history, strengthMetric(history)),
    toDateKey(new Date()),
  );
  const bwWithoutWeight = history[0]?.trackingType === 'bodyweight_reps' && metrics[0] === 'reps';

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: name }} />
      {history.length === 0 ? (
        <EmptyState icon="chart-line" title={t.emptyTitle} message={t.emptyWorkout} />
      ) : (
        <>
          {metrics.length > 1 ? (
            <SegmentedControl
              testID="metric"
              options={metrics.map((m) => ({ value: m, label: t.metricOptions[m] }))}
              value={metric}
              onChange={setChosen}
            />
          ) : null}
          {stagnation.stagnant ? (
            <AppText testID="progress-stagnation" style={{ color: colors.warning }}>
              {pl.stagnation.since(formatDisplayDate(stagnation.bestDate))}
            </AppText>
          ) : null}
          {bwWithoutWeight ? <AppText variant="caption">{t.noBodyweightHint}</AppText> : null}
          <LineChartCard
            testID="progress-chart"
            points={progressSeries(history, metric)}
            formatValue={formatFor(metric, unit)}
            markerDate={stagnation.stagnant ? stagnation.bestDate : undefined}
          />
        </>
      )}
      <RecordsCard history={history} />
      <RecentSessionsCard history={history} />
    </Screen>
  );
}
