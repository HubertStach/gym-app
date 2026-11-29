import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { toSetHistory, type ExerciseSession } from '@/domain/analytics';
import { formatDayLong, formatDisplayDate } from '@/domain/dates';
import { computeRecords, RECORD_TYPES, type RecordType } from '@/domain/records';
import { formatDecimal, formatWeight, type WeightUnit } from '@/domain/units';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { formatPrevious } from '@/features/workout/format';
import { pl } from '@/i18n/pl';
import { AppText, Card, spacing, touchTarget, useTheme } from '@/ui';

const t = pl.analytics;

export function formatRecord(type: RecordType, value: number, unit: WeightUnit): string {
  if (type === 'max_reps') return `${value}`;
  if (type === 'max_duration') return t.valueSec(formatDecimal(value, 0));
  return formatWeight(value, unit, 1);
}

/** All-time bests of an exercise with the date they were set. */
export function RecordsCard({ history }: { history: readonly ExerciseSession[] }) {
  const unit = useWeightUnit();
  const records = computeRecords(toSetHistory(history));
  const shown = RECORD_TYPES.filter((type) => records[type]);
  return (
    <Card testID="records-card">
      <AppText variant="heading">{t.records}</AppText>
      {shown.length === 0 ? <AppText variant="muted">{t.noRecords}</AppText> : null}
      {shown.map((type) => {
        const r = records[type]!;
        return (
          <View key={type} style={styles.row}>
            <AppText style={styles.flex}>{t.recordTypes[type]}</AppText>
            <AppText testID={`record-${type}`} variant="muted">
              {t.recordValue(formatRecord(type, r.value, unit), formatDisplayDate(r.date))}
            </AppText>
          </View>
        );
      })}
    </Card>
  );
}

/** Latest sessions of the exercise (newest first) with their sets; tap → session details. */
export function RecentSessionsCard({
  history,
  limit = 10,
}: {
  history: readonly ExerciseSession[];
  limit?: number;
}) {
  const { colors } = useTheme();
  const unit = useWeightUnit();
  const recent = [...history].reverse().slice(0, limit);
  return (
    <Card testID="recent-card">
      <AppText variant="heading">{t.recent}</AppText>
      {recent.length === 0 ? <AppText variant="muted">{t.noRecent}</AppText> : null}
      {recent.map((h) => (
        <Pressable
          key={h.sessionId}
          testID={`recent-${h.sessionId}`}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: h.sessionId } })}
          style={({ pressed }) => [
            styles.session,
            { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <AppText variant="caption">{formatDayLong(h.date)}</AppText>
          <AppText variant="muted">
            {h.sets.map((s) => formatPrevious(s, h.trackingType, unit) ?? '—').join(', ')}
          </AppText>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  session: {
    minHeight: touchTarget,
    justifyContent: 'center',
    gap: 2,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
