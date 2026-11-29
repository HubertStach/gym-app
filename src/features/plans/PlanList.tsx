import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { usePlanList } from '@/data/hooks/usePlans';
import { planRepo, type PlanSummary } from '@/data/repositories/planRepo';
import { runRepo } from '@/data/run';
import { formatDisplayDate } from '@/domain/dates';
import { startWorkout } from '@/features/workout/useStartWorkout';
import { pl } from '@/i18n/pl';
import {
  actionMenu,
  AppText,
  Button,
  Chip,
  confirmDialog,
  EmptyState,
  Fab,
  IconButton,
  planColorKeys,
  radius,
  spacing,
  useTheme,
} from '@/ui';

const t = pl.plans;

/** Runs a repo action; failures surface as an alert instead of crashing the screen. */
function attempt(fn: () => void) {
  try {
    fn();
  } catch {
    Alert.alert(t.actionError);
  }
}

const openEditor = (id: string) => router.push({ pathname: '/plans/[id]', params: { id } });

export function PlanList() {
  const { colors } = useTheme();
  const [showArchived, setShowArchived] = useState(false);
  const list = usePlanList({ includeArchived: true });

  const createPlan = () =>
    attempt(() => {
      // next palette color after all plans so far (archived included)
      const color = planColorKeys[list.data.length % planColorKeys.length]!;
      openEditor(runRepo(planRepo.create, { name: t.newPlanName, color }));
    });

  if (list.isLoading) {
    return <ActivityIndicator style={styles.center} color={colors.primary} />;
  }
  if (list.error) {
    return <AppText style={[styles.center, { color: colors.danger }]}>{pl.common.error}</AppText>;
  }

  const hasArchived = list.data.some((p) => p.isArchived);
  const plans = showArchived ? list.data : list.data.filter((p) => !p.isArchived);

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <Button
          testID="plans-from-template"
          variant="secondary"
          title={t.fromTemplate}
          onPress={() => router.push('/plans/from-template')}
        />
      </View>
      {hasArchived ? (
        <View style={styles.archivedToggle}>
          <Chip
            testID="plans-show-archived"
            label={t.showArchived}
            selected={showArchived}
            onPress={() => setShowArchived(!showArchived)}
          />
        </View>
      ) : null}
      {plans.length === 0 ? (
        <EmptyState
          icon="clipboard-list-outline"
          title={list.data.length ? t.emptyArchivedMessage : t.emptyTitle}
          message={list.data.length ? undefined : t.emptyMessage}
          action={list.data.length ? undefined : { label: t.createFirst, onPress: createPlan }}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {plans.map((p) => (
            <PlanCard key={p.id} plan={p} />
          ))}
        </ScrollView>
      )}
      <Fab testID="plan-add" label={t.newPlan} onPress={createPlan} />
    </View>
  );
}

function openMenu(plan: PlanSummary) {
  actionMenu(plan.name, [
    {
      label: t.duplicate,
      onPress: () => attempt(() => runRepo(planRepo.duplicate, plan.id)),
    },
    plan.isArchived
      ? { label: t.unarchive, onPress: () => attempt(() => runRepo(planRepo.unarchive, plan.id)) }
      : { label: t.archive, onPress: () => attempt(() => runRepo(planRepo.archive, plan.id)) },
    {
      label: pl.common.delete,
      destructive: true,
      onPress: () =>
        confirmDialog({
          title: t.deleteTitle,
          message: t.deleteMessage,
          confirmLabel: pl.common.delete,
          destructive: true,
          onConfirm: () => attempt(() => runRepo(planRepo.delete, plan.id)),
        }),
    },
  ]);
}

function PlanCard({ plan }: { plan: PlanSummary }) {
  const { colors, planColor } = useTheme();
  return (
    <Pressable
      testID={`plan-card-${plan.id}`}
      onPress={() => openEditor(plan.id)}
      accessibilityRole="button"
      accessibilityLabel={plan.name}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={[styles.colorBar, { backgroundColor: planColor(plan.color) }]} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <AppText variant="heading" numberOfLines={1} style={styles.flex}>
            {plan.name}
          </AppText>
          {plan.isArchived ? null : (
            <IconButton
              testID={`plan-start-${plan.id}`}
              icon="play-circle-outline"
              color={colors.primary}
              accessibilityLabel={pl.today.startPlan(plan.name)}
              onPress={() => startWorkout(plan.id)}
            />
          )}
          <IconButton
            testID={`plan-menu-${plan.id}`}
            icon="dots-vertical"
            accessibilityLabel={t.menu(plan.name)}
            onPress={() => openMenu(plan)}
          />
        </View>
        <AppText variant="muted">
          {[
            t.exerciseCount(plan.exerciseCount),
            plan.lastDoneDate ? t.lastDone(formatDisplayDate(plan.lastDoneDate)) : t.neverDone,
            plan.isArchived ? t.archived : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
        {plan.primaryMuscles.length ? (
          <View style={styles.chips}>
            {plan.primaryMuscles.map((m) => (
              <Chip key={m.muscleGroupId} label={m.namePl} />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xxl, alignSelf: 'center' },
  list: { gap: spacing.md, padding: spacing.lg, paddingBottom: 96 + spacing.xxl },
  toolbar: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  archivedToggle: { flexDirection: 'row', paddingHorizontal: spacing.lg },
  card: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  colorBar: { width: 6 },
  body: { flex: 1, padding: spacing.md, paddingLeft: spacing.lg, gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
