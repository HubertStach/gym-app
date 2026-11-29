import { StyleSheet, View } from 'react-native';

import { useStagnation } from '@/data/hooks/useAnalytics';
import { useSetting } from '@/data/hooks/useSetting';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { runRepo } from '@/data/run';
import { addDaysKey, toDateKey } from '@/domain/dates';
import { STAGNATION_SNOOZE_DAYS, stagnationAdvice } from '@/domain/stagnation';
import { pl } from '@/i18n/pl';
import { AppText, Button, Card, spacing, useTheme } from '@/ui';

const t = pl.stagnation;
const MAX_ITEMS = 3;

/** "No progress for weeks" hint on the Today screen: up to 3 exercises + advice; snoozable. */
export function StagnationCard() {
  const { colors } = useTheme();
  const { all, visible } = useStagnation();
  const dismissed = useSetting('stagnationDismissed', {});
  if (visible.length === 0) return null;

  const shown = visible.slice(0, MAX_ITEMS);
  const snooze = () => {
    const until = addDaysKey(toDateKey(new Date()), STAGNATION_SNOOZE_DAYS);
    runRepo(settingsRepo.set, 'stagnationDismissed', {
      ...dismissed,
      ...Object.fromEntries(shown.map((x) => [x.exerciseId, until])),
    });
  };

  return (
    <Card testID="stagnation-card" style={{ borderColor: colors.warning, borderWidth: 1 }}>
      <AppText variant="heading" style={{ color: colors.warning }}>
        {t.title}
      </AppText>
      {shown.map((x) => (
        <AppText key={x.exerciseId} testID={`stagnation-${x.exerciseId}`}>
          {t.item(x.name, Math.max(1, Math.floor(x.daysSince / 7)), x.sessionsSince)}
        </AppText>
      ))}
      <View style={styles.advice}>
        <AppText variant="muted" testID="stagnation-advice">
          {t.advice[stagnationAdvice(all.length)]}
        </AppText>
      </View>
      <Button testID="stagnation-hide" variant="secondary" title={t.hide} onPress={snooze} />
    </Card>
  );
}

const styles = StyleSheet.create({ advice: { gap: spacing.xs } });
