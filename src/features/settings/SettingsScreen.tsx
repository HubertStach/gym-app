import { Screen } from '@/ui';

import { BackupSection } from './BackupSection';

// shortcut: backup only; the remaining settings arrive in T8.2.
export function SettingsScreen() {
  return (
    <Screen scroll>
      <BackupSection />
    </Screen>
  );
}
