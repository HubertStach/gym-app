'use no memo'; // the widget library calls these functions outside React: no compiler memo cache

import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { isoWeekday } from '@/domain/dates';
import { formatDecimal } from '@/domain/units';
import type { WidgetSnapshot } from '@/domain/widgetSnapshot';
import { pl } from '@/i18n/pl';
import { getPlanColor, type ColorScheme } from '@/ui/theme';

import type { WidgetColors } from './colors';
import { weekDots, type TodayModel, type WeekDot } from './model';
import { TodayBody } from './TodayWidget';

const t = pl.widget;
const dayShort = (date: string) => pl.schedule.weekdayShort[isoWeekday(date) - 1]!;

function Dot({ dot, colors, scheme }: { dot: WeekDot; colors: WidgetColors; scheme: ColorScheme }) {
  const plan = (dot.colorKey ? getPlanColor(dot.colorKey, scheme) : colors.border) as `#${string}`;
  const size = 12;
  const style =
    dot.kind === 'done'
      ? { backgroundColor: plan }
      : dot.kind === 'missed'
        ? { backgroundColor: colors.danger }
        : dot.kind === 'planned'
          ? { borderWidth: 2, borderColor: plan }
          : { backgroundColor: colors.border, width: 6, height: 6, borderRadius: 3 };
  return (
    <FlexWidget style={{ alignItems: 'center', flexGap: 3 }}>
      <TextWidget
        text={dayShort(dot.date)}
        style={{
          color: dot.isToday ? colors.primary : colors.textMuted,
          fontSize: 11,
          fontWeight: dot.isToday ? 'bold' : 'normal',
        }}
      />
      <FlexWidget
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          justifyContent: 'center',
          ...style,
        }}
      />
    </FlexWidget>
  );
}

/** 4×2 widget: today's state on top; below it the week's dots, progress and the last workout. */
export function WeekWidget({
  model,
  snapshot,
  todayKey,
  colors,
  scheme,
}: {
  model: TodayModel;
  snapshot: WidgetSnapshot | null;
  todayKey: string;
  colors: WidgetColors;
  scheme: ColorScheme;
}) {
  const last = snapshot?.lastWorkout;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: colors.surface,
        borderRadius: 16,
        padding: 12,
        justifyContent: 'space-between',
      }}
    >
      <TodayBody model={model} colors={colors} scheme={scheme} />
      {snapshot && model.kind !== 'empty' ? (
        <FlexWidget style={{ width: 'match_parent', flexGap: 4 }}>
          <FlexWidget
            style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}
          >
            {weekDots(snapshot, todayKey).map((dot) => (
              <Dot key={dot.date} dot={dot} colors={colors} scheme={scheme} />
            ))}
          </FlexWidget>
          <TextWidget
            text={t.weekProgress(snapshot.week.done, snapshot.week.planned)}
            style={{ color: colors.textMuted, fontSize: 12 }}
          />
          {last ? (
            <TextWidget
              text={t.last(
                dayShort(last.date),
                last.planName ?? pl.workout.emptyWorkout,
                t.volume(formatDecimal(last.volumeKg, 0)),
              )}
              maxLines={1}
              truncate="END"
              style={{ color: colors.textMuted, fontSize: 12 }}
            />
          ) : null}
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}
