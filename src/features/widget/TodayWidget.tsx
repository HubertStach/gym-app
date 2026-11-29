'use no memo'; // the widget library calls these functions outside React: no compiler memo cache

import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { formatDecimal } from '@/domain/units';
import { isoWeekday } from '@/domain/dates';
import { getPlanColor, type ColorScheme } from '@/ui/theme';
import { pl } from '@/i18n/pl';

import type { WidgetColors } from './colors';
import { LINK_ACTIVE, linkStart } from './links';
import type { TodayModel } from './model';

const t = pl.widget;
const dayShort = (date: string) => pl.schedule.weekdayShort[isoWeekday(date) - 1]!;

type Palette = { colors: WidgetColors; scheme: ColorScheme };

/** Primary action button; its click opens a deep link (handled natively, no JS needed). */
export function WidgetButton({
  label,
  uri,
  colors,
}: { label: string; uri: string } & Pick<Palette, 'colors'>) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      accessibilityLabel={label}
      style={{
        width: 'match_parent',
        backgroundColor: colors.primary,
        borderRadius: 20,
        paddingVertical: 8,
        paddingHorizontal: 12,
        alignItems: 'center',
      }}
    >
      <TextWidget
        text={label}
        style={{ color: colors.onPrimary, fontSize: 14, fontWeight: 'bold' }}
      />
    </FlexWidget>
  );
}

/** Texts + button of the current state (shared by the 2×2 widget and the top of the 4×2 one). */
export function TodayBody({
  model,
  colors,
  scheme,
}: { model: TodayModel } & Palette): React.JSX.Element {
  const heading = (text: string) => (
    <TextWidget
      text={text}
      maxLines={2}
      truncate="END"
      style={{ color: colors.text, fontSize: 16, fontWeight: 'bold' }}
    />
  );
  const muted = (text: string) => (
    <TextWidget text={text} maxLines={2} style={{ color: colors.textMuted, fontSize: 13 }} />
  );

  switch (model.kind) {
    case 'active':
      return (
        <FlexWidget style={{ width: 'match_parent', flexGap: 4 }}>
          {muted(t.inProgress)}
          {heading(model.planName ?? pl.workout.emptyWorkout)}
          {muted(t.sets(model.doneSets, model.totalSets))}
          <WidgetButton label={t.back} uri={LINK_ACTIVE} colors={colors} />
        </FlexWidget>
      );
    case 'planned':
      return (
        <FlexWidget style={{ width: 'match_parent', flexGap: 6 }}>
          <FlexWidget
            style={{
              width: 'match_parent',
              height: 4,
              borderRadius: 2,
              backgroundColor: getPlanColor(model.plan.colorKey, scheme) as `#${string}`,
            }}
          />
          {heading(t.todayPlan(model.plan.name))}
          <WidgetButton label={t.start} uri={linkStart(model.plan.id)} colors={colors} />
        </FlexWidget>
      );
    case 'done':
      return (
        <FlexWidget style={{ width: 'match_parent', flexGap: 4 }}>
          <TextWidget
            text={t.done(model.planName)}
            maxLines={2}
            style={{ color: colors.success, fontSize: 18, fontWeight: 'bold' }}
          />
          {model.volumeKg != null ? muted(t.volume(formatDecimal(model.volumeKg, 0))) : null}
        </FlexWidget>
      );
    case 'rest':
      return (
        <FlexWidget style={{ width: 'match_parent', flexGap: 4 }}>
          {heading(t.rest)}
          {muted(model.next ? t.next(dayShort(model.next.date), model.next.planName) : t.noPlans)}
        </FlexWidget>
      );
    case 'empty':
      return (
        <FlexWidget style={{ width: 'match_parent', flexGap: 4 }}>{heading(t.openApp)}</FlexWidget>
      );
  }
}

/** 2×2 widget: today's training state. Tapping outside the button opens the app. */
export function TodayWidget({ model, colors, scheme }: { model: TodayModel } & Palette) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: colors.surface,
        borderRadius: 16,
        padding: 12,
        justifyContent: 'center',
      }}
    >
      <TodayBody model={model} colors={colors} scheme={scheme} />
    </FlexWidget>
  );
}
