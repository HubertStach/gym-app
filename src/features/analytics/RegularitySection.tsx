import { StyleSheet, View } from 'react-native';

import { useSchedule } from '@/data/hooks/useSchedule';
import type { WorkoutSession } from '@/data/types';
import { adherence, sessionsPerWeek, weekStreak } from '@/domain/analytics';
import { addDaysKey, formatShort, startOfWeekKey, type DateKey } from '@/domain/dates';
import { formatDecimal } from '@/domain/units';
import { pl } from '@/i18n/pl';
import { AppText, Card, EmptyState, spacing } from '@/ui';

import { BarChartCard, type Bar } from './charts/BarChartCard';
import { fmtCount } from './format';

const t = pl.analytics;

type Props = {
  /** All finished sessions (for the streak). */
  allSessions: readonly WorkoutSession[];
  from: DateKey;
  to: DateKey;
  weekStartsOn: 1 | 7;
};

/** Done vs planned, week streak, workouts per week. */
export function RegularitySection({ allSessions, from, to, weekStartsOn }: Props) {
  const schedule = useSchedule(from, to);
  if (allSessions.length === 0) {
    return <EmptyState icon="calendar-check" title={t.emptyTitle} message={t.emptyWorkout} />;
  }
  const dates = allSessions.map((s) => s.date);
  const adh = adherence(schedule.data.occurrences);
  const streak = weekStreak(dates, to, weekStartsOn);
  const perWeek = sessionsPerWeek(dates, from, to);

  const counts = new Map<DateKey, number>();
  for (const d of dates) {
    if (d < from || d > to) continue;
    const w = startOfWeekKey(d, weekStartsOn);
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const bars: Bar[] = [];
  for (let w = startOfWeekKey(from, weekStartsOn); w <= to; w = addDaysKey(w, 7)) {
    bars.push({ label: formatShort(w), value: counts.get(w) ?? 0 });
  }

  return (
    <View style={styles.root}>
      <View style={styles.tiles}>
        <Tile
          label={t.adherence}
          testID="reg-adherence"
          value={
            adh.pct == null
              ? t.noPlanned
              : t.adherenceValue(formatDecimal(adh.pct, 0), adh.done, adh.due)
          }
        />
        <Tile label={t.streak} testID="reg-streak" value={t.streakValue(streak)} />
        <Tile label={t.perWeek} testID="reg-per-week" value={formatDecimal(perWeek, 1)} />
      </View>
      <BarChartCard
        testID="chart-sessions"
        title={t.sessionsPerWeekChart}
        bars={bars.length > 26 ? bars.slice(-26) : bars}
        formatValue={fmtCount}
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
  tile: { flexGrow: 1, flexBasis: '45%', padding: spacing.md, gap: spacing.xs },
});
