import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { renderWidget } from './renderWidget';
import { readSnapshot } from './widgetStore';

/**
 * Handles widget lifecycle in headless JS (no UI, hooks or DB, only the snapshot file; see
 * PLAN-v2 section 6.6). Any failure still leaves a usable widget (rendered without data).
 */
export async function widgetTaskHandler({
  widgetInfo,
  widgetAction,
  renderWidget: draw,
}: WidgetTaskHandlerProps): Promise<void> {
  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      try {
        const snapshot = await readSnapshot();
        draw(renderWidget(widgetInfo.widgetName, snapshot, Date.now()));
      } catch {
        draw(renderWidget(widgetInfo.widgetName, null, Date.now()));
      }
      break;
    }
    default: // WIDGET_DELETED, WIDGET_CLICK (OPEN_APP / OPEN_URI are handled natively)
      break;
  }
}
