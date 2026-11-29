import { useState } from 'react';
import { Alert } from 'react-native';

import { BackupInvalidError, backupService } from '@/data/backup/backupService';
import { runRepo } from '@/data/run';
import { formatDisplayDate, toDateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, confirmDialog } from '@/ui';

import { pickJsonText, shareJsonFile } from './backupFiles';

const t = pl.settings;

/** Export (share a JSON file) and import (pick, validate, confirm, replace all). */
export function BackupSection() {
  const [busy, setBusy] = useState(false);

  const exportData = async () => {
    setBusy(true);
    try {
      const backup = runRepo(backupService.exportAll, new Date());
      const ok = await shareJsonFile(
        backupService.backupFileName(toDateKey(new Date())),
        JSON.stringify(backup),
      );
      if (!ok) Alert.alert(t.shareUnavailable);
    } catch {
      Alert.alert(t.exportError);
    } finally {
      setBusy(false);
    }
  };

  const importData = async () => {
    let text: string | null;
    try {
      text = await pickJsonText();
    } catch {
      Alert.alert(t.importInvalid);
      return;
    }
    if (text == null) return;
    let backup: ReturnType<typeof backupService.parseBackup>;
    try {
      backup = backupService.parseBackup(text);
    } catch {
      Alert.alert(t.importInvalid);
      return;
    }
    const date = Number.isNaN(Date.parse(backup.exportedAt))
      ? backup.exportedAt
      : formatDisplayDate(toDateKey(new Date(backup.exportedAt)));
    confirmDialog({
      title: t.importTitle,
      message: t.importMessage(date),
      confirmLabel: t.importConfirm,
      destructive: true,
      onConfirm: () => {
        try {
          runRepo(backupService.importAll, backup);
          Alert.alert(t.importDone);
        } catch (err) {
          Alert.alert(err instanceof BackupInvalidError ? t.importInvalid : pl.common.error);
        }
      },
    });
  };

  return (
    <Card>
      <AppText variant="heading">{t.backup}</AppText>
      <AppText variant="caption">{t.backupHint}</AppText>
      <Button testID="backup-export" title={t.export} loading={busy} onPress={exportData} />
      <Button testID="backup-import" variant="secondary" title={t.import} onPress={importData} />
    </Card>
  );
}
