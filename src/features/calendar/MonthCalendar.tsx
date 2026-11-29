import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Calendar, type DateData } from 'react-native-calendars';

import { formatDayLong, toDateKey, type DateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';
import { AppText, fontSize, fontWeight, useTheme } from '@/ui';

import type { DayDot } from './dots';
import './locale';

type Props = {
  /** Month shown first (any date in it). */
  initialDate: DateKey;
  selected: DateKey | null;
  dots?: ReadonlyMap<DateKey, DayDot[]>;
  onSelect: (date: DateKey) => void;
  onMonthChange?: (monthStart: DateKey) => void;
  weekStartsOn?: 1 | 7;
  testID?: string;
};

const MAX_DOTS = 4;

/** Month view (PL, Monday first) with our own day cell: filled / outline / red dots. */
export function MonthCalendar({
  initialDate,
  selected,
  dots,
  onSelect,
  onMonthChange,
  weekStartsOn = 1,
  testID,
}: Props) {
  const { scheme, colors, planColor } = useTheme();
  const todayKey = toDateKey(new Date());

  const Day = useMemo(
    () =>
      function Day({ date, state }: { date?: DateData; state?: string }) {
        if (!date) return <View style={styles.day} />;
        const key = date.dateString;
        const dayDots = dots?.get(key) ?? [];
        const isSelected = key === selected;
        const isToday = key === todayKey;
        return (
          <Pressable
            testID={`cal-day-${key}`}
            onPress={() => onSelect(key)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={pl.calendar.dayLabel(formatDayLong(key), dayDots.length)}
            style={[styles.day, isSelected && { backgroundColor: colors.primary }]}
          >
            <AppText
              style={[
                styles.dayText,
                { color: isSelected ? colors.onPrimary : isToday ? colors.primary : colors.text },
                state === 'disabled' && !isSelected && { color: colors.textMuted, opacity: 0.5 },
                isToday && { fontWeight: fontWeight.bold },
              ]}
            >
              {date.day}
            </AppText>
            <View style={styles.dots}>
              {dayDots.slice(0, MAX_DOTS).map((d) => {
                const color = d.kind === 'missed' ? colors.danger : planColor(d.color);
                return (
                  <View
                    key={d.key}
                    testID={`cal-dot-${key}-${d.kind}`}
                    style={[
                      styles.dot,
                      d.kind === 'planned'
                        ? { borderColor: color, borderWidth: 1.5 }
                        : { backgroundColor: color },
                      isSelected && { borderColor: colors.onPrimary },
                    ]}
                  />
                );
              })}
            </View>
          </Pressable>
        );
      },
    [dots, selected, todayKey, onSelect, colors, planColor],
  );

  return (
    <Calendar
      // remount on theme change: the library caches its styles
      key={scheme}
      testID={testID}
      current={initialDate}
      firstDay={weekStartsOn === 7 ? 0 : 1}
      enableSwipeMonths
      dayComponent={Day}
      onMonthChange={(m: DateData) => onMonthChange?.(`${m.dateString.slice(0, 7)}-01`)}
      theme={{
        calendarBackground: colors.surface,
        monthTextColor: colors.text,
        textSectionTitleColor: colors.textMuted,
        arrowColor: colors.primary,
        dayTextColor: colors.text,
        textDisabledColor: colors.textMuted,
        todayTextColor: colors.primary,
        selectedDayBackgroundColor: colors.primary,
        selectedDayTextColor: colors.onPrimary,
        dotColor: colors.primary,
        textMonthFontWeight: fontWeight.semibold,
        textMonthFontSize: fontSize.lg,
      }}
    />
  );
}

const styles = StyleSheet.create({
  day: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: fontSize.md },
  dots: { flexDirection: 'row', gap: 2, height: 7, marginTop: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
