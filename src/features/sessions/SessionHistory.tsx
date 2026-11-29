import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useSessionHistory, type HistoryItem } from '@/data/hooks/useSession';
import { formatDayLong, formatMonthYear } from '@/domain/dates';
import { formatWeight } from '@/domain/units';
import { formatElapsed } from '@/features/workout/format';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { pl } from '@/i18n/pl';
import { AppText, EmptyState, spacing, touchTarget, useTheme } from '@/ui';

const t = pl.sessions;

type Row =
  | { type: 'month'; key: string; title: string }
  | { type: 'session'; key: string; item: HistoryItem };

/** Pure: month headers before each month's sessions (input newest first). */
export function withMonthHeaders(items: readonly HistoryItem[]): Row[] {
  const rows: Row[] = [];
  let month = '';
  for (const item of items) {
    const m = item.date.slice(0, 7);
    if (m !== month) {
      month = m;
      rows.push({ type: 'month', key: m, title: formatMonthYear(item.date) });
    }
    rows.push({ type: 'session', key: item.id, item });
  }
  return rows;
}

export function SessionHistory() {
  const { colors } = useTheme();
  const history = useSessionHistory();
  if (history.isLoading) return <ActivityIndicator style={styles.center} color={colors.primary} />;
  if (history.error) {
    return <AppText style={[styles.center, { color: colors.danger }]}>{pl.common.error}</AppText>;
  }
  if (history.data.length === 0) {
    return <EmptyState icon="history" title={t.emptyTitle} message={t.emptyMessage} />;
  }
  return (
    <FlashList
      data={withMonthHeaders(history.data)}
      keyExtractor={(r) => r.key}
      getItemType={(r) => r.type}
      contentContainerStyle={styles.list}
      renderItem={({ item: r }) =>
        r.type === 'month' ? (
          <AppText variant="heading" style={styles.month}>
            {r.title}
          </AppText>
        ) : (
          <SessionRow item={r.item} />
        )
      }
    />
  );
}

function SessionRow({ item }: { item: HistoryItem }) {
  const { colors, planColor } = useTheme();
  const unit = useWeightUnit();
  const name = item.planNameSnapshot ?? pl.workout.emptyWorkout;
  return (
    <Pressable
      testID={`session-row-${item.id}`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: item.id } })}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View
        style={[
          styles.bar,
          { backgroundColor: item.planColor ? planColor(item.planColor) : colors.border },
        ]}
      />
      <View style={styles.body}>
        <AppText variant="caption">{formatDayLong(item.date)}</AppText>
        <AppText numberOfLines={1}>{name}</AppText>
        <AppText variant="muted">
          {[
            formatElapsed(item.durationSec * 1000),
            t.setCount(item.setCount),
            formatWeight(item.volumeKg, unit, 1),
          ].join(' · ')}
        </AppText>
      </View>
      {item.hasRecord ? (
        <MaterialCommunityIcons
          testID={`session-record-${item.id}`}
          name="trophy"
          size={24}
          color={colors.warning}
          accessibilityLabel={t.record}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { marginTop: spacing.xxl, alignSelf: 'center' },
  list: { paddingBottom: spacing.xxl },
  month: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget + 24,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  body: { flex: 1, gap: 2 },
});
