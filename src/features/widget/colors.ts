import type { HexColor } from 'react-native-android-widget';

import { palette, type ColorScheme, type ThemeColors } from '@/ui/theme';

/** Theme tokens typed as the hex strings the widget library requires. */
export type WidgetColors = Record<keyof ThemeColors, HexColor>;

export const widgetColors = (scheme: ColorScheme): WidgetColors => palette[scheme] as WidgetColors; // every token is a "#RRGGBB" literal
