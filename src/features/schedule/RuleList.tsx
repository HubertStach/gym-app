import { router } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { usePlanList } from '@/data/hooks/usePlans';
import { useScheduleRules } from '@/data/hooks/useSchedule';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { runRepo } from '@/data/run';
import { pl } from '@/i18n/pl';
import {
  AppText,
  confirmDialog,
  EmptyState,
  Fab,
  IconButton,
  spacing,
  Switch,
  useTheme,
} from '@/ui';

import { describeRule } from './format';

const t = pl.schedule;

const openEditor = (id?: string) =>
  router.push(id ? { pathname: '/schedule/rule-edit', params: { id } } : '/schedule/rule-edit');

export function RuleList() {
  const { colors } = useTheme();
  const rules = useScheduleRules();
  const plans = usePlanList({ includeArchived: true });
  if (rules.isLoading || plans.isLoading) {
    return <ActivityIndicator style={styles.center} color={colors.primary} />;
  }
  if (rules.error || plans.error) {
    return <AppText style={[styles.center, { color: colors.danger }]}>{pl.common.error}</AppText>;
  }
  const names = new Map(plans.data.map((p) => [p.id, p.name]));

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {rules.data.length === 0 ? (
        <EmptyState icon="calendar-sync" title={t.emptyTitle} message={t.emptyMessage} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {rules.data.map((r) => {
            const text = describeRule(r, names);
            return (
              <View key={r.id} style={[styles.row, { borderBottomColor: colors.border }]}>
                <Pressable
                  testID={`rule-row-${r.id}`}
                  accessibilityRole="button"
                  style={styles.body}
                  onPress={() => openEditor(r.id)}
                >
                  <AppText style={!r.isActive && { color: colors.textMuted }}>{text}</AppText>
                </Pressable>
                <Switch
                  testID={`rule-active-${r.id}`}
                  accessibilityLabel={t.active}
                  value={r.isActive}
                  onValueChange={(isActive) => {
                    try {
                      runRepo(scheduleRepo.updateRule, r.id, { isActive });
                    } catch {
                      Alert.alert(t.saveError);
                    }
                  }}
                />
                <IconButton
                  testID={`rule-delete-${r.id}`}
                  icon="delete-outline"
                  color={colors.danger}
                  accessibilityLabel={t.deleteRule(text)}
                  onPress={() =>
                    confirmDialog({
                      title: t.deleteTitle,
                      message: t.deleteMessage,
                      confirmLabel: pl.common.delete,
                      destructive: true,
                      onConfirm: () => runRepo(scheduleRepo.deleteRule, r.id),
                    })
                  }
                />
              </View>
            );
          })}
        </ScrollView>
      )}
      <Fab testID="rule-add" label={t.addRule} onPress={() => openEditor()} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xxl, alignSelf: 'center' },
  list: { paddingBottom: 96 + spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, paddingVertical: spacing.sm },
});
