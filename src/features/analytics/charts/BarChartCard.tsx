import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { pl } from '@/i18n/pl';
import { AppText, Card, fontSize, spacing, useTheme } from '@/ui';

const t = pl.analytics;
export type Bar = {
  label: string;
  value: number;
  /** Shown in the tooltip (defaults to label). */
  name?: string;
  /** Secondary bars (e.g. average) are drawn in a muted color. */
  muted?: boolean;
  /** Extra gap after this bar (grouping). */
  gapAfter?: number;
};

const Y_AXIS_WIDTH = 40;

type Props = {
  title?: string;
  hint?: string;
  bars: readonly Bar[];
  formatValue: (value: number) => string;
  emptyText?: string;
  height?: number;
  testID?: string;
};

/** Bar chart in a card: theme colors, tap a bar for its value, empty state. */
export function BarChartCard({
  title,
  hint,
  bars,
  formatValue,
  emptyText = t.emptyChart,
  height = 180,
  testID,
}: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState<number | null>(null);
  const shown = focused == null ? null : bars[focused];
  const n = bars.length;
  const gaps = bars.reduce((s, b) => s + (b.gapAfter ?? 0), 0);
  const slot = n ? (width - Y_AXIS_WIDTH - spacing.lg - gaps) / n : 0;
  const barWidth = Math.max(4, Math.min(28, slot * 0.7));
  const barSpacing = Math.max(2, slot - barWidth);

  return (
    <Card testID={testID}>
      {title ? <AppText variant="heading">{title}</AppText> : null}
      {hint ? <AppText variant="caption">{hint}</AppText> : null}
      {n === 0 || bars.every((b) => b.value === 0) ? (
        <AppText variant="muted">{emptyText}</AppText>
      ) : (
        <View
          testID={testID ? `${testID}-plot` : undefined}
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        >
          <AppText variant="muted" testID={testID ? `${testID}-tooltip` : undefined}>
            {shown ? t.tooltip(shown.name ?? shown.label, formatValue(shown.value)) : ' '}
          </AppText>
          {width > 0 ? (
            <BarChart
              data={bars.map((b, i) => ({
                value: b.value,
                label: b.label,
                frontColor:
                  i === focused ? colors.warning : b.muted ? colors.textMuted : colors.primary,
                spacing: barSpacing + (b.gapAfter ?? 0),
                onPress: () => setFocused(i),
              }))}
              width={width - Y_AXIS_WIDTH - spacing.md}
              height={height}
              barWidth={barWidth}
              initialSpacing={spacing.sm}
              disableScroll
              // no animation: labels show at once (default waits on a delayed timer)
              animationDuration={0}
              noOfSections={4}
              barBorderRadius={3}
              yAxisLabelWidth={Y_AXIS_WIDTH}
              yAxisColor={colors.border}
              xAxisColor={colors.border}
              rulesColor={colors.border}
              yAxisTextStyle={{ color: colors.textMuted, fontSize: fontSize.xs }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: fontSize.xs }}
            />
          ) : null}
        </View>
      )}
    </Card>
  );
}
