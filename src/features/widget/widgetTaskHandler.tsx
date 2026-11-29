import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { widgetColors } from './colors';
import { HelloWidget } from './HelloWidget';

/** Light + dark variants: the launcher picks by the system theme. */
function render(name: string) {
  return {
    light: <HelloWidget name={name} colors={widgetColors('light')} />,
    dark: <HelloWidget name={name} colors={widgetColors('dark')} />,
  };
}

/**
 * Handles widget lifecycle in headless JS (no UI, hooks or DB — only files, see PLAN-v2 §6.6).
 * Any error must still leave a usable widget.
 */
export async function widgetTaskHandler({
  widgetInfo,
  widgetAction,
  renderWidget,
}: WidgetTaskHandlerProps): Promise<void> {
  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      renderWidget(render(widgetInfo.widgetName));
      break;
    default: // WIDGET_DELETED, WIDGET_CLICK (OPEN_APP / OPEN_URI are handled natively)
      break;
  }
}
