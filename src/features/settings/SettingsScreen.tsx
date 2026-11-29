import Constants from 'expo-constants';
import { StyleSheet, View } from 'react-native';

import { useSetting } from '@/data/hooks/useSetting';
import { backupService } from '@/data/backup/backupService';
import { DEFAULT_REST_SEC, settingsRepo, type Settings } from '@/data/repositories/settingsRepo';
import { runRepo } from '@/data/run';
import { formatRest } from '@/features/plans/format';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Card,
  Chip,
  confirmDialog,
  NumberField,
  Screen,
  SegmentedControl,
  spacing,
} from '@/ui';

import { BackupSection } from './BackupSection';
import { NotificationsSection } from './NotificationsSection';
import { TrainingSection } from './TrainingSection';

const t = pl.settings;
const REST_PRESETS = [60, 90, 120, 180] as const;

const save = <K extends keyof Settings>(key: K, value: Settings[K]) =>
  runRepo(settingsRepo.set, key, value);

/** Double confirmation, then wipe (the app returns to onboarding: no profile). */
function confirmDeleteAll() {
  confirmDialog({
    title: t.deleteAllTitle,
    message: t.deleteAllMessage,
    confirmLabel: pl.common.delete,
    destructive: true,
    onConfirm: () =>
      confirmDialog({
        title: t.deleteAllConfirmTitle,
        message: t.deleteAllConfirmMessage,
        confirmLabel: t.deleteAllConfirm,
        destructive: true,
        onConfirm: () => runRepo(backupService.deleteAll, new Date()),
      }),
  });
}

export function SettingsScreen() {
  const unit = useSetting('weightUnit', 'kg');
  const rest = useSetting('defaultRestSec', DEFAULT_REST_SEC);
  const weekStartsOn = useSetting('weekStartsOn', 1);
  const theme = useSetting('theme', 'system');

  return (
    <Screen scroll>
      <Card>
        <AppText variant="heading">{t.units}</AppText>
        <SegmentedControl
          testID="settings-unit"
          options={[
            { value: 'kg', label: pl.profile.unitOptions.kg },
            { value: 'lb', label: pl.profile.unitOptions.lb },
          ]}
          value={unit}
          onChange={(v) => save('weightUnit', v)}
        />
        <AppText variant="caption">{t.unitHint}</AppText>
      </Card>

      <Card>
        <AppText variant="heading">{t.defaultRest}</AppText>
        <View style={styles.chips}>
          {REST_PRESETS.map((sec) => (
            <Chip
              key={sec}
              testID={`settings-rest-${sec}`}
              label={formatRest(sec)}
              selected={rest === sec}
              onPress={() => save('defaultRestSec', sec)}
            />
          ))}
        </View>
        <NumberField
          testID="settings-rest-custom"
          label={t.restCustom}
          value={rest}
          onChangeValue={(v) => {
            if (v != null && Number.isInteger(v) && v >= 0 && v <= 900) save('defaultRestSec', v);
          }}
          error={rest < 0 || rest > 900 ? t.restRange : undefined}
        />
      </Card>

      <Card>
        <AppText variant="heading">{t.weekStart}</AppText>
        <SegmentedControl
          testID="settings-week"
          options={[
            { value: '1', label: t.weekStarts[1] },
            { value: '7', label: t.weekStarts[7] },
          ]}
          value={String(weekStartsOn) as '1' | '7'}
          onChange={(v) => save('weekStartsOn', v === '7' ? 7 : 1)}
        />
      </Card>

      <Card>
        <AppText variant="heading">{t.theme}</AppText>
        <SegmentedControl
          testID="settings-theme"
          options={(['system', 'light', 'dark'] as const).map((v) => ({
            value: v,
            label: t.themes[v],
          }))}
          value={theme}
          onChange={(v) => save('theme', v)}
        />
      </Card>

      <TrainingSection />

      <NotificationsSection />

      <BackupSection />

      <Card>
        <AppText variant="heading">{t.dangerZone}</AppText>
        <Button
          testID="settings-delete-all"
          variant="danger"
          title={t.deleteAll}
          onPress={confirmDeleteAll}
        />
      </Card>

      <AppText variant="caption" style={styles.version} testID="settings-version">
        {t.version(Constants.expoConfig?.version ?? '?')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  version: { textAlign: 'center' },
});
