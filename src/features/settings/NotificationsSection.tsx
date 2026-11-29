import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { useSetting } from '@/data/hooks/useSetting';
import { DEFAULT_REMINDER_TIME, settingsRepo } from '@/data/repositories/settingsRepo';
import { runRepo } from '@/data/run';
import { parseTime } from '@/domain/reminders';
import { ensurePermission } from '@/features/notifications/notifications';
import { pl } from '@/i18n/pl';
import { AppText, Card, spacing, TextField } from '@/ui';

const t = pl.settings;

/** Turning a feature on asks for permission first; denied → stays off. */
async function enable(key: 'restAlerts' | 'reminderEnabled', on: boolean) {
  if (on && !(await ensurePermission().catch(() => false))) {
    Alert.alert(t.permissionDenied);
    return;
  }
  runRepo(settingsRepo.set, key, on);
}

export function NotificationsSection() {
  const restAlerts = useSetting('restAlerts', false);
  const reminderEnabled = useSetting('reminderEnabled', false);
  const reminderTime = useSetting('reminderTime', DEFAULT_REMINDER_TIME);
  const [timeText, setTimeText] = useState(reminderTime);
  const [prevTime, setPrevTime] = useState(reminderTime);
  if (reminderTime !== prevTime) {
    // sync when the stored value loads/changes
    setPrevTime(reminderTime);
    setTimeText(reminderTime);
  }
  const timeValid = parseTime(timeText) != null;

  return (
    <Card>
      <AppText variant="heading">{t.notifications}</AppText>
      <View style={styles.row}>
        <AppText style={styles.flex}>{t.restAlerts}</AppText>
        <Switch
          testID="settings-rest-alerts"
          accessibilityLabel={t.restAlerts}
          value={restAlerts}
          onValueChange={(on) => void enable('restAlerts', on)}
        />
      </View>
      <View style={styles.row}>
        <AppText style={styles.flex}>{t.reminders}</AppText>
        <Switch
          testID="settings-reminders"
          accessibilityLabel={t.reminders}
          value={reminderEnabled}
          onValueChange={(on) => void enable('reminderEnabled', on)}
        />
      </View>
      {reminderEnabled ? (
        <TextField
          testID="settings-reminder-time"
          label={t.reminderTime}
          value={timeText}
          onChangeText={setTimeText}
          onBlur={() => {
            const p = parseTime(timeText);
            if (!p) return;
            const normalized = `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
            setTimeText(normalized);
            runRepo(settingsRepo.set, 'reminderTime', normalized);
          }}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          error={timeValid ? null : t.reminderTimeInvalid}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
