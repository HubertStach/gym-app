import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { pl } from '@/i18n/pl';
import type { WidgetColors } from './colors';

/** V3.1 placeholder: proves both widgets can be added and rendered. Replaced in V3.3. */
export function HelloWidget({ name, colors }: { name: string; colors: WidgetColors }) {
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
      <TextWidget text={pl.widget.title} style={{ color: colors.primary, fontSize: 16 }} />
      <TextWidget text={pl.widget.hello(name)} style={{ color: colors.text, fontSize: 14 }} />
    </FlexWidget>
  );
}
