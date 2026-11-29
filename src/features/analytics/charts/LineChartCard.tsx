import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { formatShort, type DateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';
import { AppText, Card, fontSize, spacing, useTheme } from '@/ui';

const t = pl.analytics;
export type ChartPoint = { date: DateKey; value: number };

const Y_AXIS_WIDTH = 44;
const INITIAL_SPACING = 12;
const MAX_LABELS = 5;

type Props = {
  title?: string;
  points: readonly ChartPoint[];
  /** Second line on the same dates (e.g. moving average). */
  secondary?: readonly ChartPoint[];
  formatValue: (value: number) => string;
  /** A vertical line at this date (e.g. the last personal best of a stagnating exercise). */
  markerDate?: DateKey;
  emptyText?: string;
  height?: number;
  testID?: string;
};

/** Line chart in a card: theme colors, PL date labels, tap a point for its value. */
export function LineChartCard({
  title,
  points,
  secondary,
  formatValue,
  markerDate,
  emptyText = t.emptyChart,
  height = 180,
  testID,
}: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState<number | null>(null);
  const n = points.length;
  const step = Math.max(1, Math.ceil(n / MAX_LABELS));
  const chartWidth = Math.max(0, width - Y_AXIS_WIDTH - spacing.md);
  const pointSpacing = n > 1 ? (chartWidth - 2 * INITIAL_SPACING) / (n - 1) : 0;
  const shown = points[focused ?? n - 1];

  const data = points.map((p, i) => ({
    value: p.value,
    label: i % step === 0 || i === n - 1 ? formatShort(p.date) : '',
    ...(p.date === markerDate
      ? { showVerticalLine: true, verticalLineColor: colors.warning, verticalLineThickness: 2 }
      : {}),
  }));
  const byDate = new Map(secondary?.map((p) => [p.date, p.value]));
  const data2 = secondary
    ? points.map((p) => ({ value: byDate.get(p.date) ?? p.value }))
    : undefined;

  return (
    <Card testID={testID}>
      {title ? <AppText variant="heading">{title}</AppText> : null}
      {n === 0 ? (
        <AppText variant="muted">{emptyText}</AppText>
      ) : (
        <View
          testID={testID ? `${testID}-plot` : undefined}
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        >
          {shown ? (
            <AppText variant="muted" testID={testID ? `${testID}-tooltip` : undefined}>
              {t.tooltip(formatShort(shown.date), formatValue(shown.value))}
            </AppText>
          ) : null}
          {width > 0 ? (
            <LineChart
              data={data}
              data2={data2}
              width={chartWidth}
              height={height}
              initialSpacing={INITIAL_SPACING}
              spacing={pointSpacing}
              disableScroll
              curved
              // both lines at once (the default staggers them with delayed timers)
              animateTogether
              color={colors.primary}
              color2={colors.textMuted}
              dataPointsColor={colors.primary}
              hideDataPoints2
              thickness={2}
              thickness2={1.5}
              noOfSections={4}
              yAxisLabelWidth={Y_AXIS_WIDTH}
              yAxisColor={colors.border}
              xAxisColor={colors.border}
              rulesColor={colors.border}
              yAxisTextStyle={{ color: colors.textMuted, fontSize: fontSize.xs }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: fontSize.xs, width: 40 }}
              formatYLabel={(v: string) => formatValue(Number(v)).split(' ')[0] ?? v}
              focusEnabled
              showStripOnFocus
              stripColor={colors.border}
              focusedDataPointColor={colors.warning}
              onFocus={(_: unknown, index: number) => setFocused(index)}
            />
          ) : null}
        </View>
      )}
    </Card>
  );
}
