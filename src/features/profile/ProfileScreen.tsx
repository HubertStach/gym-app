import { router } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useLatestMeasurement, useLatestWeight } from '@/data/hooks/useMeasurements';
import { useProfile } from '@/data/hooks/useProfile';
import { bmi } from '@/domain/bodyMetrics';
import { ageOn, formatDayLong, toDateKey } from '@/domain/dates';
import { formatDecimal } from '@/domain/units';
import { formatMeasurementDetails, formatMeasurementWeight } from '@/features/body/format';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, ListItem, Screen, useTheme } from '@/ui';

const t = pl.profileScreen;

export function ProfileScreen() {
  const { colors } = useTheme();
  const unit = useWeightUnit();
  const profile = useProfile();
  const latest = useLatestMeasurement();
  const latestWeight = useLatestWeight();

  if (profile.isLoading || latest.isLoading || latestWeight.isLoading) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  const error = profile.error ?? latest.error ?? latestWeight.error;
  if (error || !profile.data) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText>
      </Screen>
    );
  }

  const p = profile.data;
  const bmiValue = bmi(latestWeight.data?.weightKg, p.heightCm);
  const facts = [
    p.birthDate ? t.age(ageOn(p.birthDate, toDateKey(new Date()))) : null,
    p.heightCm ? t.height(formatDecimal(p.heightCm)) : null,
    bmiValue ? t.bmi(formatDecimal(bmiValue, 1)) : null,
  ].filter(Boolean);
  const m = latest.data;

  return (
    <Screen scroll>
      <Card>
        <AppText variant="title">{p.name}</AppText>
        {facts.length ? <AppText variant="muted">{facts.join(' · ')}</AppText> : null}
        <Button
          testID="profile-edit"
          title={t.editTitle}
          variant="secondary"
          onPress={() => router.push('/profile-edit')}
        />
      </Card>

      <Card>
        <AppText variant="heading">{t.latestMeasurement}</AppText>
        {m ? (
          <>
            <AppText variant="muted">{formatDayLong(m.date)}</AppText>
            <AppText testID="profile-latest-weight">{formatMeasurementWeight(m, unit)}</AppText>
            {formatMeasurementDetails(m) ? (
              <AppText variant="muted">{formatMeasurementDetails(m)}</AppText>
            ) : null}
          </>
        ) : (
          <AppText variant="muted">{t.noMeasurement}</AppText>
        )}
        <Button
          testID="profile-add-measurement"
          title={t.addMeasurement}
          onPress={() => router.push('/body/edit')}
        />
      </Card>

      <Card>
        <ListItem
          testID="profile-measurements"
          icon="scale-bathroom"
          title={t.measurements}
          subtitle={t.measurementsSubtitle}
          onPress={() => router.push('/body')}
        />
        <ListItem
          testID="profile-history"
          icon="history"
          title={pl.sessions.historyTitle}
          subtitle={pl.sessions.historySubtitle}
          onPress={() => router.push('/sessions')}
        />
        <ListItem
          testID="profile-settings"
          icon="cog-outline"
          title={pl.settings.title}
          subtitle={pl.settings.subtitle}
          onPress={() => router.push('/settings')}
        />
      </Card>
    </Screen>
  );
}
