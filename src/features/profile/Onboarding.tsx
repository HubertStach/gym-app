import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { profileRepo } from '@/data/repositories/profileRepo';
import { runRepo } from '@/data/run';
import { parseDisplayDate, toDateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Chip,
  NumberField,
  Screen,
  SegmentedControl,
  spacing,
  TextField,
  useTheme,
} from '@/ui';

import {
  makeOnboardingSchema,
  ONBOARDING_STEPS,
  type OnboardingOutput,
  type OnboardingValues,
} from './onboardingSchema';

const t = pl.onboarding;
const p = pl.profile;

const SEX = ['male', 'female', 'other'] as const;
const GOALS = ['strength', 'hypertrophy', 'fat_loss', 'general'] as const;

const DEFAULTS: OnboardingValues = {
  name: '',
  sex: null,
  birthDate: '',
  heightCm: null,
  weightKg: null,
  goal: null,
  weightUnit: 'kg',
};

/** 3-step onboarding. On save the root layout's profile guard switches to the app. */
export function Onboarding() {
  const { colors } = useTheme();
  const schema = useMemo(() => makeOnboardingSchema(toDateKey(new Date())), []);
  const { control, trigger, handleSubmit, formState } = useForm<
    OnboardingValues,
    unknown,
    OnboardingOutput
  >({ resolver: zodResolver(schema), defaultValues: DEFAULTS, mode: 'onTouched' });
  const [step, setStep] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const last = step === ONBOARDING_STEPS.length - 1;

  const next = async () => {
    if (await trigger(ONBOARDING_STEPS[step])) setStep(step + 1);
  };

  const finish = handleSubmit((v) => {
    try {
      runRepo(profileRepo.completeOnboarding, {
        profile: {
          name: v.name,
          sex: v.sex,
          birthDate: v.birthDate === '' ? null : parseDisplayDate(v.birthDate),
          heightCm: v.heightCm,
          goal: v.goal,
        },
        weightKg: v.weightKg,
        weightUnit: v.weightUnit,
      });
    } catch {
      setSaveError(true);
    }
  });

  return (
    <Screen scroll edges={['top', 'left', 'right', 'bottom']}>
      <AppText variant="title">{t.welcome}</AppText>
      <AppText variant="muted">{t.stepOf(step + 1, ONBOARDING_STEPS.length)}</AppText>
      <AppText variant="heading">{t.stepTitles[step]}</AppText>

      {step === 0 && (
        <>
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                testID="onboarding-name"
                label={p.name}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                autoCapitalize="words"
                maxLength={60}
              />
            )}
          />
          <Controller
            control={control}
            name="sex"
            render={({ field }) => (
              <View style={styles.group}>
                <AppText variant="muted">{p.sex}</AppText>
                <View style={styles.chips}>
                  {SEX.map((s) => (
                    <Chip
                      key={s}
                      label={p.sexOptions[s]}
                      selected={field.value === s}
                      onPress={() => field.onChange(field.value === s ? null : s)}
                    />
                  ))}
                </View>
              </View>
            )}
          />
          <Controller
            control={control}
            name="birthDate"
            render={({ field, fieldState }) => (
              <TextField
                testID="onboarding-birth-date"
                label={p.birthDate}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="numbers-and-punctuation"
                placeholder="01.01.1990"
                maxLength={10}
              />
            )}
          />
        </>
      )}

      {step === 1 && (
        <>
          <Controller
            control={control}
            name="heightCm"
            render={({ field, fieldState }) => (
              <NumberField
                testID="onboarding-height"
                label={p.heightCm}
                value={field.value}
                onChangeValue={field.onChange}
                onBlur={field.onBlur}
                commitOn="change"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="weightKg"
            render={({ field, fieldState }) => (
              <NumberField
                testID="onboarding-weight"
                label={p.weightKg}
                value={field.value}
                onChangeValue={field.onChange}
                onBlur={field.onBlur}
                commitOn="change"
                error={fieldState.error?.message}
              />
            )}
          />
        </>
      )}

      {step === 2 && (
        <>
          <Controller
            control={control}
            name="goal"
            render={({ field }) => (
              <View style={styles.group}>
                <AppText variant="muted">{p.goal}</AppText>
                <View style={styles.chips}>
                  {GOALS.map((g) => (
                    <Chip
                      key={g}
                      label={p.goalOptions[g]}
                      selected={field.value === g}
                      onPress={() => field.onChange(field.value === g ? null : g)}
                    />
                  ))}
                </View>
              </View>
            )}
          />
          <Controller
            control={control}
            name="weightUnit"
            render={({ field }) => (
              <View style={styles.group}>
                <AppText variant="muted">{p.weightUnit}</AppText>
                <SegmentedControl
                  options={[
                    { value: 'kg', label: p.unitOptions.kg },
                    { value: 'lb', label: p.unitOptions.lb },
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                />
              </View>
            )}
          />
        </>
      )}

      {saveError ? <AppText style={{ color: colors.danger }}>{t.saveError}</AppText> : null}

      <View style={styles.actions}>
        {step > 0 ? (
          <View style={styles.action}>
            <Button title={pl.common.back} variant="secondary" onPress={() => setStep(step - 1)} />
          </View>
        ) : null}
        <View style={styles.action}>
          <Button
            testID={last ? 'onboarding-finish' : 'onboarding-next'}
            title={last ? t.finish : pl.common.next}
            onPress={last ? finish : next}
            loading={formState.isSubmitting}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  action: { flex: 1 },
});
