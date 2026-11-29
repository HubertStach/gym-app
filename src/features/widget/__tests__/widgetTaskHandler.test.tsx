import type { WidgetInfo, WidgetTaskHandlerProps } from 'react-native-android-widget';

import { widgetTaskHandler } from '../widgetTaskHandler';

const info = { widgetName: 'TodayWidget' } as WidgetInfo;
const run = (widgetAction: WidgetTaskHandlerProps['widgetAction']) => {
  const renderWidget = jest.fn();
  return widgetTaskHandler({ widgetInfo: info, widgetAction, renderWidget }).then(
    () => renderWidget,
  );
};

test.each(['WIDGET_ADDED', 'WIDGET_UPDATE', 'WIDGET_RESIZED'] as const)(
  '%s renders light and dark variants',
  async (action) => {
    const renderWidget = await run(action);
    expect(renderWidget).toHaveBeenCalledTimes(1);
    expect(Object.keys(renderWidget.mock.calls[0][0])).toEqual(['light', 'dark']);
  },
);

test('WIDGET_DELETED renders nothing', async () => {
  expect(await run('WIDGET_DELETED')).not.toHaveBeenCalled();
});
