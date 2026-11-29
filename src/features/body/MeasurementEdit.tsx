import { zodResolver } from '@hookform/resolvers/zod';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator } from 'react-native';

import { useMeasurementByDate } from '@/data/hooks/useMeasurements';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { bodyRepo, MEASUREMENT_FIELDS } from '@/data/repositories/bodyRepo';
import { runRepo } from '@/data/run';
import type { BodyMeasurement } from '@/data/types';
import { formatDisplayDate, parseDisplayDate, toDateKey, type DateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  confirmDialog,
  NumberField,
  Screen,
  TextField,
  useTheme,
  WeightField,
} from '@/ui';

import { makeMeasurementSchema, type MeasurementFormValues } from './measurementSchema';

const t = pl.body;

/** `date` param = edit that day's entry (if it exists); otherwise a new entry for today. */
export function MeasurementEdit({ date }: { date?: DateKey }) {
  const { colors } = useTheme();
  const existing = useMeasurementByDate(date ?? '');
  if (date && existing.isLoading) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (existing.error) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText>
      </Screen>
    );
  }
  return <MeasurementForm existing={existing.data} initialDate={date} />;
}

function MeasurementForm({
  existing,
  initialDate,
}: {
  existing: BodyMeasurement | null;
  initialDate?: DateKey;
}) {
  const { colors } = useTheme();
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const schema = useMemo(() => makeMeasurementSchema(todayKey), [todayKey]);
  const unit = useWeightUnit();
  const { control, handleSubmit } = useForm<MeasurementFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      date: formatDisplayDate(existing?.date ?? initialDate ?? todayKey),
      note: existing?.note ?? '',
      ...Object.fromEntries(MEASUREMENT_FIELDS.map((f) => [f, existing?.[f] ?? null])),
    },
  });
  const [saveError, setSaveError] = useState(false);

  const save = handleSubmit((v) => {
    const key = parseDisplayDate(v.date)!; // validated by the schema
    const write = () => {
      try {
        runRepo(bodyRepo.upsertMeasurement, { ...v, date: key, note: v.note.trim() || null });
        router.back();
      } catch {
        setSaveError(true);
      }
    };
    // A new entry on a day that already has one would silently replace it — ask first.
    if (!existing && runRepo(bodyRepo.getByDate, key)) {
      confirmDialog({
        title: t.replaceTitle,
        message: t.replaceMessage,
        confirmLabel: t.replace,
        destructive: true,
        onConfirm: write,
      });
    } else {
      write();
    }
  });

  const remove = () =>
    confirmDialog({
      title: t.deleteTitle,
      confirmLabel: pl.common.delete,
      destructive: true,
      onConfirm: () => {
        runRepo(bodyRepo.delete, existing!.id);
        router.back();
      },
    });

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: existing ? t.editTitle : t.newTitle }} />
      <Controller
        control={control}
        name="date"
        render={({ field, fieldState }) => (
          <TextField
            testID="measurement-date"
            label={t.date}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            // Editing a day's entry keeps its date; a different day is a different entry.
            editable={!existing}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
        )}
      />
      {MEASUREMENT_FIELDS.map((f) => (
        <Controller
          key={f}
          control={control}
          name={f}
          render={({ field, fieldState }) =>
            f === 'weightKg' ? (
              <WeightField
                testID={`measurement-${f}`}
                label={t.weightLabel(unit)}
                unit={unit}
                valueKg={field.value}
                onChangeKg={field.onChange}
                onBlur={field.onBlur}
                commitOn="change"
                error={fieldState.error?.message}
              />
            ) : (
              <NumberField
                testID={`measurement-${f}`}
                label={t.fields[f]}
                value={field.value}
                onChangeValue={field.onChange}
                onBlur={field.onBlur}
                commitOn="change"
                error={fieldState.error?.message}
              />
            )
          }
        />
      ))}
      <Controller
        control={control}
        name="note"
        render={({ field }) => (
          <TextField
            label={t.note}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            multiline
          />
        )}
      />
      {saveError ? <AppText style={{ color: colors.danger }}>{t.saveError}</AppText> : null}
      <Button testID="measurement-save" title={pl.common.save} onPress={save} />
      {existing ? (
        <Button
          testID="measurement-delete"
          title={pl.common.delete}
          variant="ghost"
          onPress={remove}
        />
      ) : null}
    </Screen>
  );
}
