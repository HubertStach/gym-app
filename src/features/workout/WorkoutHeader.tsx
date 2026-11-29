import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { pl } from '@/i18n/pl';
import { AppText, IconButton, spacing, useTheme } from '@/ui';

import { formatElapsed } from './format';

/** Re-renders every second; elapsed time is derived from the timestamp (survives sleep). */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

type Props = {
  title: string;
  startedAt: Date;
  onClose: () => void;
  right?: ReactNode;
};

export function WorkoutHeader({ title, startedAt, onClose, right }: Props) {
  const { colors } = useTheme();
  const now = useNow();
  return (
    <View
      style={[styles.root, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <IconButton icon="chevron-down" accessibilityLabel={pl.workout.close} onPress={onClose} />
      <View style={styles.body}>
        <AppText variant="heading" numberOfLines={1}>
          {title}
        </AppText>
        <AppText testID="workout-elapsed" variant="muted">
          {formatElapsed(now - startedAt.getTime())}
        </AppText>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1 },
});
