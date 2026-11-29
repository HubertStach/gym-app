import type { WidgetRepresentation } from 'react-native-android-widget';

import { toDateKey } from '@/domain/dates';
import type { WidgetSnapshot } from '@/domain/widgetSnapshot';
import type { ColorScheme } from '@/ui/theme';

import { widgetColors } from './colors';
import { todayModel } from './model';
import { WIDGET_WEEK } from './names';
import { TodayWidget } from './TodayWidget';
import { WeekWidget } from './WeekWidget';

/**
 * Widget JSX for both color schemes (the launcher picks by the system theme). Shared by the
 * headless task handler and requestWidgetUpdate. `now` decides "today": a snapshot written
 * yesterday shows today's entry after midnight.
 */
export function renderWidget(
  name: string,
  snapshot: WidgetSnapshot | null,
  now: number,
): WidgetRepresentation {
  const todayKey = toDateKey(new Date(now));
  const model = todayModel(snapshot, todayKey);
  const draw = (scheme: ColorScheme) => {
    const colors = widgetColors(scheme);
    return name === WIDGET_WEEK ? (
      <WeekWidget
        model={model}
        snapshot={snapshot}
        todayKey={todayKey}
        colors={colors}
        scheme={scheme}
      />
    ) : (
      <TodayWidget model={model} colors={colors} scheme={scheme} />
    );
  };
  return { light: draw('light'), dark: draw('dark') };
}
