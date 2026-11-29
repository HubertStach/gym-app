import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { ZodError } from 'zod';

import { usePlanList } from '@/data/hooks/usePlans';
import { useScheduleRule } from '@/data/hooks/useSchedule';
import type { PlanSummary } from '@/data/repositories/planRepo';
import { ruleInputSchema, scheduleRepo, type RuleInput } from '@/data/repositories/scheduleRepo';
import { runRepo } from '@/data/run';
import type { ScheduleRule } from '@/data/types';
import {
  addDaysKey,
  formatDayLong,
  formatDisplayDate,
  parseDisplayDate,
  toDateKey,
} from '@/domain/dates';
import { expandSchedule } from '@/domain/schedule';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Card,
  Chip,
  IconButton,
  Screen,
  SegmentedControl,
  spacing,
  TextField,
  useTheme,
} from '@/ui';

const t = pl.schedule;
const PREVIEW_COUNT = 6;
const PREVIEW_DAYS = 120;

type Kind = RuleInput['kind'];
type Errors = Partial<Record<keyof RuleInput, string>>;

export function RuleEdit({ id }: { id?: string }) {
  const { colors } = useTheme();
  const rule = useScheduleRule(id ?? '');
  const plans = usePlanList({ includeArchived: true });
  if ((id && rule.isLoading) || plans.isLoading) {
    return (
      <Screen contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (rule.error || plans.error || (id && !rule.data)) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>
          {rule.error || plans.error ? pl.common.error : t.notFound}
        </AppText>
      </Screen>
    );
  }
  return <RuleForm rule={rule.data} plans={plans.data} />;
}

/** Form draft → rule input (display dates parsed; the schema reports invalid ones). */
function toInput(d: {
  kind: Kind;
  planIds: string[];
  weekdays: number[];
  startText: string;
  endText: string;
  isActive: boolean;
}): RuleInput {
  return {
    kind: d.kind,
    planIds: d.planIds,
    weekdays: d.weekdays,
    // unparseable text fails the key check in the schema
    startDate: parseDisplayDate(d.startText) ?? d.startText,
    endDate: d.endText.trim() ? (parseDisplayDate(d.endText) ?? d.endText) : null,
    isActive: d.isActive,
  };
}

function RuleForm({ rule, plans }: { rule: ScheduleRule | null; plans: PlanSummary[] }) {
  const { planColor } = useTheme();
  const today = toDateKey(new Date());
  const [kind, setKind] = useState<Kind>(rule?.kind ?? 'weekly');
  const [planIds, setPlanIds] = useState<string[]>(rule?.planIds ?? []);
  const [weekdays, setWeekdays] = useState<number[]>(rule?.weekdays ?? []);
  const [startText, setStartText] = useState(formatDisplayDate(rule?.startDate ?? today));
  const [endText, setEndText] = useState(rule?.endDate ? formatDisplayDate(rule.endDate) : '');
  const [errors, setErrors] = useState<Errors>({});

  const names = new Map(plans.map((p) => [p.id, p.name]));
  const selectable = plans.filter((p) => !p.isArchived || planIds.includes(p.id));
  const input = toInput({
    kind,
    planIds,
    weekdays,
    startText,
    endText,
    isActive: rule?.isActive ?? true,
  });
  const parsed = ruleInputSchema.safeParse(input);

  const preview = parsed.success
    ? expandSchedule(
        [{ ...parsed.data, id: 'draft' }],
        [],
        parsed.data.startDate > today ? parsed.data.startDate : today,
        addDaysKey(parsed.data.startDate > today ? parsed.data.startDate : today, PREVIEW_DAYS),
      ).slice(0, PREVIEW_COUNT)
    : [];

  const save = () => {
    try {
      if (rule) runRepo(scheduleRepo.updateRule, rule.id, input);
      else runRepo(scheduleRepo.createRule, input);
      router.back();
    } catch (err) {
      if (!(err instanceof ZodError)) {
        Alert.alert(t.saveError);
        return;
      }
      const next: Errors = {};
      for (const i of err.issues) next[i.path[0] as keyof RuleInput] ??= i.message;
      setErrors(next);
    }
  };

  const toggleDay = (d: number) =>
    setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d]));
  const move = (i: number, delta: -1 | 1) =>
    setPlanIds((ids) => {
      const next = [...ids];
      [next[i], next[i + delta]] = [next[i + delta]!, next[i]!];
      return next;
    });

  if (plans.length === 0) {
    return (
      <Screen>
        <AppText variant="muted">{t.noPlans}</AppText>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: rule ? t.ruleEditTitle : t.ruleNewTitle }} />
      <View style={styles.section}>
        <AppText variant="muted">{t.kind}</AppText>
        <SegmentedControl
          testID="rule-kind"
          options={[
            { value: 'weekly', label: t.kinds.weekly },
            { value: 'rotation', label: t.kinds.rotation },
          ]}
          value={kind}
          onChange={(k) => {
            setKind(k);
            if (k === 'weekly') setPlanIds((ids) => ids.slice(0, 1));
          }}
        />
        <AppText variant="caption">{t.kindHints[kind]}</AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="muted">{kind === 'weekly' ? t.plan : t.addToRotation}</AppText>
        <View style={styles.chips}>
          {selectable.map((p) => (
            <Chip
              key={p.id}
              testID={`rule-plan-${p.name}`}
              label={p.name}
              color={planColor(p.color)}
              selected={kind === 'weekly' ? planIds[0] === p.id : false}
              onPress={() =>
                kind === 'weekly' ? setPlanIds([p.id]) : setPlanIds((ids) => [...ids, p.id])
              }
            />
          ))}
        </View>
        {errors.planIds ? <ErrorText text={errors.planIds} /> : null}
      </View>

      {kind === 'rotation' && planIds.length ? (
        <Card>
          <AppText variant="muted">{t.rotationPlans}</AppText>
          {planIds.map((pid, i) => {
            const name = names.get(pid) ?? t.missingPlan;
            return (
              <View key={`${pid}-${i}`} style={styles.rotationRow}>
                <AppText style={styles.flex}>{`${String.fromCharCode(65 + i)}. ${name}`}</AppText>
                <IconButton
                  icon="chevron-up"
                  accessibilityLabel={t.moveUp(name)}
                  disabled={i === 0}
                  onPress={() => move(i, -1)}
                />
                <IconButton
                  icon="chevron-down"
                  accessibilityLabel={t.moveDown(name)}
                  disabled={i === planIds.length - 1}
                  onPress={() => move(i, 1)}
                />
                <IconButton
                  icon="close"
                  accessibilityLabel={t.removeFromRotation(name)}
                  onPress={() => setPlanIds((ids) => ids.filter((_, j) => j !== i))}
                />
              </View>
            );
          })}
        </Card>
      ) : null}

      <View style={styles.section}>
        <AppText variant="muted">{t.weekdays}</AppText>
        <View style={styles.chips}>
          {t.weekdayShort.map((label, i) => (
            <Chip
              key={label}
              testID={`rule-day-${i + 1}`}
              label={label}
              selected={weekdays.includes(i + 1)}
              onPress={() => toggleDay(i + 1)}
            />
          ))}
        </View>
        {errors.weekdays ? <ErrorText text={errors.weekdays} /> : null}
      </View>

      <TextField
        testID="rule-start"
        label={t.startDate}
        value={startText}
        onChangeText={setStartText}
        keyboardType="numbers-and-punctuation"
        error={errors.startDate}
      />
      <TextField
        testID="rule-end"
        label={t.endDate}
        value={endText}
        onChangeText={setEndText}
        keyboardType="numbers-and-punctuation"
        error={errors.endDate}
      />

      <Card>
        <AppText variant="heading">{t.preview}</AppText>
        {preview.length === 0 ? <AppText variant="muted">{t.previewEmpty}</AppText> : null}
        {preview.map((o) => (
          <AppText key={o.date} testID="rule-preview-item">
            {`${formatDayLong(o.date)} — ${names.get(o.planId) ?? t.missingPlan}`}
          </AppText>
        ))}
      </Card>

      <Button testID="rule-save" title={pl.common.save} onPress={save} />
    </Screen>
  );
}

function ErrorText({ text }: { text: string }) {
  const { colors } = useTheme();
  return <AppText style={{ color: colors.danger }}>{text}</AppText>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rotationRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
