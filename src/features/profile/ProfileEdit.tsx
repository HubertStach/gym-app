import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator } from 'react-native';

import { useProfile } from '@/data/hooks/useProfile';
import { profileRepo } from '@/data/repositories/profileRepo';
import { runRepo } from '@/data/run';
import type { UserProfile } from '@/data/types';
import { formatDisplayDate, parseDisplayDate, toDateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';
import { AppText, Button, ChoiceChips, NumberField, Screen, TextField, useTheme } from '@/ui';

import { makeProfileSchema, type ProfileOutput, type ProfileValues } from './onboardingSchema';
import { GOAL_OPTIONS, SEX_OPTIONS } from './options';

const p = pl.profile;

export function ProfileEdit() {
  const { colors } = useTheme();
  const { data, isLoading, error } = useProfile();
  if (isLoading) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (error || !data) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText>
      </Screen>
    );
  }
  return <ProfileForm profile={data} />;
}

function ProfileForm({ profile }: { profile: UserProfile }) {
  const { colors } = useTheme();
  const schema = useMemo(() => makeProfileSchema(toDateKey(new Date())), []);
  const { control, handleSubmit } = useForm<ProfileValues, unknown, ProfileOutput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      name: profile.name,
      sex: profile.sex,
      birthDate: profile.birthDate ? formatDisplayDate(profile.birthDate) : '',
      heightCm: profile.heightCm,
      goal: profile.goal,
    },
  });
  const [saveError, setSaveError] = useState(false);

  const save = handleSubmit((v) => {
    try {
      runRepo(profileRepo.upsert, {
        ...v,
        birthDate: v.birthDate === '' ? null : parseDisplayDate(v.birthDate),
      });
      router.back();
    } catch {
      setSaveError(true);
    }
  });

  return (
    <Screen scroll>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            testID="profile-name"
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
          <ChoiceChips
            label={p.sex}
            options={SEX_OPTIONS}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="birthDate"
        render={({ field, fieldState }) => (
          <TextField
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
      <Controller
        control={control}
        name="heightCm"
        render={({ field, fieldState }) => (
          <NumberField
            testID="profile-height"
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
        name="goal"
        render={({ field }) => (
          <ChoiceChips
            label={p.goal}
            options={GOAL_OPTIONS}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      {saveError ? (
        <AppText style={{ color: colors.danger }}>{pl.onboarding.saveError}</AppText>
      ) : null}
      <Button testID="profile-save" title={pl.common.save} onPress={save} />
    </Screen>
  );
}
