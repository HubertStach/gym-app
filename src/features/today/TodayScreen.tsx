import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { usePlanList } from '@/data/hooks/usePlans';
import { useProfile } from '@/data/hooks/useProfile';
import { useSchedule } from '@/data/hooks/useSchedule';
import { useSessionHistory, useSessionInsights, type HistoryItem } from '@/data/hooks/useSession';
import { useSetting, useWeightUnit } from '@/data/hooks/useSetting';
import {
  addDaysKey,
  formatDayLong,
  isoWeekday,
  rangeKeys,
  startOfWeekKey,
  toDateKey,
} from '@/domain/dates';
import { formatWeight } from '@/domain/units';
import { dayDots } from '@/features/calendar/dots';
import { ResumeBanner } from '@/features/workout/ResumeBanner';
import { StagnationCard } from './StagnationCard';
import { formatElapsed } from '@/features/workout/format';
import { startWorkout } from '@/features/workout/useStartWorkout';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, fontWeight, Screen, Sheet, spacing, useTheme } from '@/ui';

const t = pl.today;
const UPCOMING_DAYS = 60;
const UPCOMING_COUNT = 3;

export function TodayScreen() {
  const { colors, planColor } = useTheme();
  const today = toDateKey(new Date());
  const weekStartsOn = useSetting('weekStartsOn', 1);
  const weekStart = startOfWeekKey(today, weekStartsOn);
  const weekEnd = addDaysKey(weekStart, 6);
  const schedule = useSchedule(weekStart, addDaysKey(today, UPCOMING_DAYS));
  const profile = useProfile();
  const plans = usePlanList();
  const history = useSessionHistory();
  const [picking, setPicking] = useState(false);

  const planColors = useMemo(() => new Map(plans.data.map((p) => [p.id, p.color])), [plans.data]);
  const dots = useMemo(
    () => dayDots(schedule.data.occurrences, schedule.data.sessionsByDate, planColors, 'orange'),
    [schedule.data, planColors],
  );

  const todays = schedule.data.occurrences.filter((o) => o.date === today);
  const upcoming = schedule.data.occurrences.filter((o) => o.date > today).slice(0, UPCOMING_COUNT);
  const weekKeys = rangeKeys(weekStart, weekEnd);
  const weekPlanned = schedule.data.occurrences.filter(
    (o) => o.date >= weekStart && o.date <= weekEnd,
  ).length;
  const weekDone = weekKeys.reduce(
    (n, d) => n + (schedule.data.sessionsByDate.get(d) ?? []).filter((s) => s.finishedAt).length,
    0,
  );
  const last = history.data[0];

  return (
    <Screen scroll>
      {profile.data ? <AppText variant="title">{t.greeting(profile.data.name)}</AppText> : null}
      <ResumeBanner />

      <Card testID="today-card">
        <AppText variant="heading">{t.todayCard}</AppText>
        <AppText variant="muted">{formatDayLong(today)}</AppText>
        {schedule.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {schedule.error ? (
          <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText>
        ) : null}
        {todays.map((o, i) => (
          <View key={`${o.planId}-${i}`} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: planColor(o.planColor) }]} />
            <AppText style={styles.flex}>{o.planName}</AppText>
            {o.status === 'done' ? (
              <AppText testID={`today-done-${o.planName}`} style={{ color: colors.success }}>
                {t.doneMark}
              </AppText>
            ) : (
              <Button
                testID={`today-start-${o.planName}`}
                title={t.start}
                onPress={() => startWorkout(o.planId)}
              />
            )}
          </View>
        ))}
        {!schedule.isLoading && todays.length === 0 ? (
          <>
            <AppText>{t.restDay}</AppText>
            <Button
              testID="today-start-any"
              variant="secondary"
              title={t.startAny}
              onPress={() => setPicking(true)}
            />
          </>
        ) : null}
      </Card>

      <Card testID="week-card">
        <AppText variant="heading">{t.week}</AppText>
        <View style={styles.week}>
          {weekKeys.map((d) => (
            <View key={d} style={styles.weekDay}>
              <AppText
                variant="caption"
                style={d === today && { color: colors.primary, fontWeight: fontWeight.bold }}
              >
                {pl.schedule.weekdayShort[isoWeekday(d) - 1]}
              </AppText>
              <View style={styles.weekDots}>
                {(dots.get(d) ?? []).slice(0, 3).map((x) => {
                  const color = x.kind === 'missed' ? colors.danger : planColor(x.color);
                  return (
                    <View
                      key={x.key}
                      testID={`week-dot-${d}-${x.kind}`}
                      style={[
                        styles.dot,
                        x.kind === 'planned'
                          ? { borderColor: color, borderWidth: 1.5 }
                          : { backgroundColor: color },
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          ))}
        </View>
        <AppText variant="muted" testID="week-progress">
          {t.weekProgress(weekDone, weekPlanned)}
        </AppText>
      </Card>

      <StagnationCard />

      <Card>
        <AppText variant="heading">{t.upcoming}</AppText>
        {!schedule.isLoading && upcoming.length === 0 ? (
          <AppText variant="muted">{t.noUpcoming}</AppText>
        ) : null}
        {upcoming.map((o, i) => (
          <View key={`${o.date}-${o.planId}-${i}`} style={styles.row} testID="upcoming-item">
            <View style={[styles.dot, { backgroundColor: planColor(o.planColor) }]} />
            <AppText style={styles.flex}>{o.planName}</AppText>
            <AppText variant="muted">{formatDayLong(o.date)}</AppText>
          </View>
        ))}
      </Card>

      <Card>
        <AppText variant="heading">{t.lastWorkout}</AppText>
        {last ? (
          <LastWorkout item={last} />
        ) : history.isLoading ? null : (
          <AppText variant="muted">{t.noLastWorkout}</AppText>
        )}
      </Card>

      <Sheet visible={picking} title={t.startHeader} onClose={() => setPicking(false)}>
        {plans.data.map((p) => (
          <Button
            key={p.id}
            testID={`pick-start-${p.name}`}
            variant="secondary"
            title={p.name}
            onPress={() => {
              setPicking(false);
              startWorkout(p.id);
            }}
          />
        ))}
        <Button
          testID="pick-start-empty"
          title={t.emptyWorkout}
          onPress={() => {
            setPicking(false);
            startWorkout(null);
          }}
        />
      </Sheet>

      {__DEV__ ? (
        <Button title={pl.devUi.title} variant="ghost" onPress={() => router.push('/dev-ui')} />
      ) : null}
    </Screen>
  );
}

function LastWorkout({ item }: { item: HistoryItem }) {
  const unit = useWeightUnit();
  const insights = useSessionInsights(item.id, `${item.id}:${item.volumeKg}:${item.setCount}`);
  const prs = insights.newRecords.reduce((n, e) => n + e.records.length, 0);
  return (
    <Pressable
      testID="last-workout"
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: item.id } })}
    >
      <AppText>{item.planNameSnapshot ?? pl.workout.emptyWorkout}</AppText>
      <AppText variant="muted">
        {[
          formatDayLong(item.date),
          formatElapsed(item.durationSec * 1000),
          formatWeight(item.volumeKg, unit, 1),
          prs ? t.prCount(prs) : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  flex: { flex: 1 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: spacing.xs, minWidth: 36 },
  weekDots: { flexDirection: 'row', gap: 2, minHeight: 10 },
});
