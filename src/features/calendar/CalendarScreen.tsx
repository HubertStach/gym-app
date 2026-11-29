import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { usePlanList } from '@/data/hooks/usePlans';
import { useSchedule, type ScheduledOccurrence } from '@/data/hooks/useSchedule';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { runRepo } from '@/data/run';
import { addDaysKey, formatDayLong, toDateKey, type DateKey } from '@/domain/dates';
import { startWorkout } from '@/features/workout/useStartWorkout';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, radius, spacing, useTheme } from '@/ui';

import { dayDots } from './dots';
import { MonthCalendar } from './MonthCalendar';

const t = pl.calendar;

const monthStartOf = (key: DateKey) => `${key.slice(0, 7)}-01`;
/** Visible month ± 7 days (the calendar shows adjacent-month days). */
function rangeFor(monthStart: DateKey): [DateKey, DateKey] {
  const [y, m] = monthStart.split('-').map(Number) as [number, number];
  const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return [addDaysKey(monthStart, -7), addDaysKey(nextMonth, 6)];
}

function attempt(fn: () => void) {
  try {
    fn();
  } catch {
    Alert.alert(t.actionError);
  }
}

export function CalendarScreen() {
  const { colors } = useTheme();
  const today = toDateKey(new Date());
  const [month, setMonth] = useState(monthStartOf(today));
  const [selected, setSelected] = useState(today);
  const [from, to] = rangeFor(month);
  const schedule = useSchedule(from, to);
  const plans = usePlanList();
  const [moving, setMoving] = useState<ScheduledOccurrence | null>(null);
  const [pickingPlan, setPickingPlan] = useState(false);

  const planColors = useMemo(() => new Map(plans.data.map((p) => [p.id, p.color])), [plans.data]);
  const dots = useMemo(
    () =>
      dayDots(schedule.data.occurrences, schedule.data.sessionsByDate, planColors, colors.primary),
    [schedule.data, planColors, colors.primary],
  );

  const occurrences = schedule.data.occurrences.filter((o) => o.date === selected);
  const sessions = (schedule.data.sessionsByDate.get(selected) ?? []).filter((s) => s.finishedAt);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <MonthCalendar
          testID="calendar"
          initialDate={today}
          selected={selected}
          dots={dots}
          onSelect={setSelected}
          onMonthChange={setMonth}
        />
        <AppText variant="caption">{t.legend}</AppText>

        <AppText variant="heading">{formatDayLong(selected)}</AppText>
        {schedule.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {schedule.error ? (
          <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText>
        ) : null}
        {!schedule.isLoading && occurrences.length === 0 && sessions.length === 0 ? (
          <AppText variant="muted">{t.nothing}</AppText>
        ) : null}

        {occurrences.map((o, i) => (
          <Card key={`${o.planId}-${i}`} testID={`occurrence-${o.date}-${o.planName}`}>
            <View style={styles.row}>
              <View style={[styles.bar, { backgroundColor: o.planColor }]} />
              <View style={styles.flex}>
                <AppText>{o.planName}</AppText>
                <AppText
                  variant="caption"
                  style={o.status === 'missed' && { color: colors.danger }}
                >
                  {t.statuses[o.status]}
                </AppText>
              </View>
            </View>
            {o.status === 'done' ? null : (
              <View style={styles.actions}>
                {o.date === today ? (
                  <Button title={t.start} onPress={() => startWorkout(o.planId)} />
                ) : null}
                <Button
                  testID={`skip-${o.date}-${o.planName}`}
                  variant="secondary"
                  title={t.skip}
                  onPress={() => attempt(() => runRepo(scheduleRepo.skip, o))}
                />
                <Button
                  testID={`move-${o.date}-${o.planName}`}
                  variant="ghost"
                  title={t.move}
                  onPress={() => setMoving(o)}
                />
              </View>
            )}
          </Card>
        ))}

        {sessions.length ? <AppText variant="muted">{t.done}</AppText> : null}
        {sessions.map((s) => (
          <Pressable
            key={s.id}
            testID={`day-session-${s.id}`}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: s.id } })}
          >
            <Card>
              <AppText>{`${s.planNameSnapshot ?? pl.workout.emptyWorkout} ✓`}</AppText>
            </Card>
          </Pressable>
        ))}

        <Button
          testID="schedule-plan"
          variant="secondary"
          title={t.schedulePlan}
          onPress={() => setPickingPlan(true)}
        />
      </ScrollView>

      <Sheet visible={moving !== null} title={t.moveTitle} onClose={() => setMoving(null)}>
        <MonthCalendar
          testID="move-calendar"
          initialDate={moving?.date ?? today}
          selected={null}
          onSelect={(date) => {
            const occ = moving;
            setMoving(null);
            if (occ && date !== occ.date) {
              attempt(() => runRepo(scheduleRepo.moveOccurrence, occ, date));
              setSelected(date);
            }
          }}
        />
      </Sheet>

      <Sheet visible={pickingPlan} title={t.pickPlanTitle} onClose={() => setPickingPlan(false)}>
        {plans.data.length === 0 ? <AppText variant="muted">{t.noPlans}</AppText> : null}
        {plans.data.map((p) => (
          <Button
            key={p.id}
            testID={`pick-plan-${p.name}`}
            variant="secondary"
            title={p.name}
            onPress={() => {
              setPickingPlan(false);
              attempt(() => runRepo(scheduleRepo.addEntry, { date: selected, planId: p.id }));
            }}
          />
        ))}
      </Sheet>
    </View>
  );
}

/** Simple bottom sheet on RN Modal. */
function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={pl.common.close} />
      <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
        <AppText variant="heading">{title}</AppText>
        {children}
        <Button variant="ghost" title={pl.common.cancel} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: spacing.md, padding: spacing.md, paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    gap: spacing.md,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
});
