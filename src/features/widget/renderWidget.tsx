import type { WidgetRepresentation } from 'react-native-android-widget';

import type { WidgetSnapshot } from '@/domain/widgetSnapshot';

import { widgetColors } from './colors';
import { HelloWidget } from './HelloWidget';

/**
 * Widget JSX for both color schemes. V3.2: still the placeholder; V3.3 renders the snapshot.
 * Shared by the task handler (headless) and requestWidgetUpdate (from the app).
 */
export function renderWidget(
  name: string,
  _snapshot: WidgetSnapshot | null,
  _now: number,
): WidgetRepresentation {
  return {
    light: <HelloWidget name={name} colors={widgetColors('light')} />,
    dark: <HelloWidget name={name} colors={widgetColors('dark')} />,
  };
}
