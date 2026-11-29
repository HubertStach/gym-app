import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { ZodError } from 'zod';

import { useExerciseList } from '@/data/hooks/useExercises';
import { useProfile } from '@/data/hooks/useProfile';
import { templateRepo } from '@/data/repositories/templateRepo';
import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@/data/templates/programs';
import { runRepo } from '@/data/run';
import {
  addDaysKey,
  formatDayLong,
  formatDisplayDate,
  parseDisplayDate,
  toDateKey,
} from '@/domain/dates';
import { volumeMapData } from '@/domain/muscleMap';
import { setsPerMuscle } from '@/domain/muscleVolume';
import { expandSchedule } from '@/domain/schedule';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Card,
  Chip,
  genderForSex,
  MuscleLegend,
  MuscleMap,
  Screen,
  spacing,
  TextField,
  useTheme,
} from '@/ui';

const t = pl.templates;
const PREVIEW_COUNT = 6;
const PREVIEW_DAYS = 60;

/** Plans → "From template": pick a program, the training days and a start date, then create it. */
export function TemplateWizard() {
  const { colors } = useTheme();
  const profile = useProfile();
  const exercises = useExerciseList({});
  const today = toDateKey(new Date());
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [startText, setStartText] = useState(formatDisplayDate(today));
  const [error, setError] = useState<string | null>(null);

  const template = PROGRAM_TEMPLATES.find((p) => p.id === templateId) ?? null;
  const startDate = parseDisplayDate(startText);

  const select = (p: ProgramTemplate) => {
    setTemplateId(p.id);
    setWeekdays(p.defaultWeekdays);
    setError(null);
  };
  const toggleDay = (d: number) =>
    setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort()));

  // seedKey → exercise id and muscles, for the weekly muscle map of each program
  const muscleRefs = useMemo(() => {
    const idByKey = new Map<string, string>();
    const refs = exercises.data.flatMap((e) => {
      if (e.seedKey) idByKey.set(e.seedKey, e.id);
      return e.muscles.map((m) => ({
        exerciseId: e.id,
        muscleGroupId: m.muscleGroupId,
        role: m.role,
      }));
    });
    return { idByKey, refs };
  }, [exercises.data]);

  const create = () => {
    if (!template) return;
    if (!startDate) {
      setError(t.invalidDate);
      return;
    }
    try {
      const res = runRepo(templateRepo.applyTemplate, {
        templateId: template.id,
        weekdays,
        startDate,
        now: new Date(),
      });
      if (res.skipped.length) Alert.alert(t.skippedTitle, t.skippedMessage(res.skipped.join(', ')));
      router.back();
    } catch (err) {
      setError(err instanceof ZodError ? (err.issues[0]?.message ?? t.createError) : t.createError);
    }
  };

  const preview =
    template && startDate && weekdays.length
      ? expandSchedule(
          [
            {
              id: 'draft',
              kind: 'rotation',
              planIds: template.plans.map((_, i) => String(i)),
              weekdays,
              startDate,
              endDate: null,
              isActive: true,
            },
          ],
          [],
          startDate > today ? startDate : today,
          addDaysKey(startDate > today ? startDate : today, PREVIEW_DAYS),
        ).slice(0, PREVIEW_COUNT)
      : [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: t.title }} />
      <AppText variant="muted">{t.hint}</AppText>

      {PROGRAM_TEMPLATES.map((p) => {
        const selected = p.id === templateId;
        // average week: every plan comes up weekdays / plans times
        const perWeek = (selected ? weekdays.length : p.defaultWeekdays.length) / p.plans.length;
        const sets = new Map<string, number>();
        for (const plan of p.plans) {
          const items = plan.exercises.flatMap((e) => {
            const id = muscleRefs.idByKey.get(e.seedKey);
            return id ? [{ exerciseId: id, sets: e.sets * perWeek }] : [];
          });
          for (const [m, n] of setsPerMuscle(items, muscleRefs.refs)) {
            sets.set(m, (sets.get(m) ?? 0) + n);
          }
        }
        return (
          <Pressable
            key={p.id}
            testID={`template-${p.id}`}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => select(p)}
          >
            <Card
              style={[styles.template, selected && { borderColor: colors.primary, borderWidth: 2 }]}
            >
              <AppText variant="heading">{t.names[p.id]}</AppText>
              <AppText variant="muted">{t.descriptions[p.id]}</AppText>
              <AppText variant="caption">
                {t.summary(p.plans.length, p.plans.map((x) => x.name).join(' · '))}
              </AppText>
              <View style={styles.center}>
                <MuscleMap
                  mode="heat"
                  size="sm"
                  data={volumeMapData(sets)}
                  gender={genderForSex(profile.data?.sex)}
                />
              </View>
              <MuscleLegend mode="heat" />
            </Card>
          </Pressable>
        );
      })}

      {template ? (
        <>
          <View style={styles.section}>
            <AppText variant="muted">{t.weekdays}</AppText>
            <View style={styles.chips}>
              {pl.schedule.weekdayShort.map((label, i) => (
                <Chip
                  key={label}
                  testID={`template-day-${i + 1}`}
                  label={label}
                  selected={weekdays.includes(i + 1)}
                  onPress={() => toggleDay(i + 1)}
                />
              ))}
            </View>
          </View>
          <TextField
            testID="template-start"
            label={t.startDate}
            value={startText}
            onChangeText={(v) => {
              setStartText(v);
              setError(null);
            }}
            keyboardType="numbers-and-punctuation"
          />
          <Card>
            <AppText variant="heading">{t.preview}</AppText>
            {preview.length === 0 ? <AppText variant="muted">{t.previewEmpty}</AppText> : null}
            {preview.map((o) => (
              <AppText key={o.date} testID="template-preview-item">
                {`${formatDayLong(o.date)} — ${template.plans[Number(o.planId)]!.name}`}
              </AppText>
            ))}
          </Card>
          {error ? (
            <AppText testID="template-error" style={{ color: colors.danger }}>
              {error}
            </AppText>
          ) : null}
          <Button testID="template-create" title={t.create} onPress={create} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  template: { gap: spacing.sm },
  center: { alignItems: 'center' },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
