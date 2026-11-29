import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatRest } from '@/features/plans/format';
import { pl } from '@/i18n/pl';
import { restRemainingSec, useWorkoutUiStore } from '@/stores/workoutUiStore';
import {
  AppText,
  fontWeight,
  radius,
  shadowColor,
  spacing,
  touchTarget,
  useNow,
  useTheme,
} from '@/ui';

const t = pl.workout.rest;
const HIDE_AFTER_MS = 3000;

/** Floating rest countdown. Remaining time is derived from restEndsAt, so it is right after backgrounding. */
export function RestTimerBar() {
  const endsAt = useWorkoutUiStore((s) => s.restEndsAt);
  if (endsAt == null) return null;
  return <Bar endsAt={endsAt} />;
}

function Bar({ endsAt }: { endsAt: number }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const total = useWorkoutUiStore((s) => s.restTotalSec);
  const { adjust, skip } = useWorkoutUiStore.getState();
  const now = useNow(250);
  const remaining = restRemainingSec(endsAt, now);
  const done = remaining === 0;

  // Once per rest: vibrate at zero, hide a moment later.
  const notified = useRef<number | null>(null);
  useEffect(() => {
    if (!done || notified.current === endsAt) return;
    notified.current = endsAt;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const id = setTimeout(() => {
      if (useWorkoutUiStore.getState().restEndsAt === endsAt) skip();
    }, HIDE_AFTER_MS);
    return () => clearTimeout(id);
  }, [done, endsAt, skip]);

  const progress = total > 0 ? Math.min(1, remaining / total) : 0;

  return (
    <View
      testID="rest-timer"
      style={[
        styles.root,
        {
          backgroundColor: done ? colors.success : colors.surface,
          borderColor: colors.border,
          bottom: spacing.md + insets.bottom,
        },
      ]}
    >
      <View
        style={[styles.progress, { backgroundColor: colors.primary, width: `${progress * 100}%` }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.minusLabel}
        onPress={() => adjust(-15, Date.now())}
        style={styles.btn}
      >
        <AppText style={styles.btnText}>{t.minus}</AppText>
      </Pressable>
      <View style={styles.center} accessibilityLiveRegion="polite">
        <AppText variant="caption" style={done && { color: colors.onPrimary }}>
          {done ? t.done : t.label}
        </AppText>
        <AppText
          testID="rest-remaining"
          variant="title"
          style={done && { color: colors.onPrimary }}
        >
          {formatRest(remaining)}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.plusLabel}
        onPress={() => adjust(15, Date.now())}
        style={styles.btn}
      >
        <AppText style={styles.btnText}>{t.plus}</AppText>
      </Pressable>
      <Pressable testID="rest-skip" accessibilityRole="button" onPress={skip} style={styles.btn}>
        <AppText style={styles.btnText}>{t.skip}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    elevation: 6,
    shadowColor,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  progress: { position: 'absolute', left: 0, top: 0, height: 3 },
  center: { flex: 1, alignItems: 'center' },
  btn: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  btnText: { fontWeight: fontWeight.semibold },
});
