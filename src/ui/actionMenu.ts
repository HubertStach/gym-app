import { Alert, Platform } from 'react-native';

import { pl } from '@/i18n/pl';

export type MenuAction = { label: string; onPress: () => void; destructive?: boolean };

/**
 * Native action menu on Alert.alert. Android shows at most 3 buttons, so the cancel
 * button is iOS-only there (Android: tap outside / back to cancel).
 * shortcut: max 3 actions on Android; switch to a bottom sheet when a menu needs more.
 */
export function actionMenu(title: string, actions: readonly MenuAction[]) {
  const buttons = actions.map((a) => ({
    text: a.label,
    onPress: a.onPress,
    style: a.destructive ? ('destructive' as const) : ('default' as const),
  }));
  Alert.alert(
    title,
    undefined,
    Platform.OS === 'ios' ? [...buttons, { text: pl.common.cancel, style: 'cancel' }] : buttons,
    { cancelable: true },
  );
}
