import 'expo-router/entry';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/features/widget/widgetTaskHandler';

// Headless entry for home-screen widgets (runs without any UI or database).
registerWidgetTaskHandler(widgetTaskHandler);
