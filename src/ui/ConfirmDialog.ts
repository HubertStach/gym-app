import { Alert } from 'react-native';

import { pl } from '@/i18n/pl';

type Options = {
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
};

/** Native confirm dialog (Alert.alert). Cancel does nothing. */
export function confirmDialog({ title, message, confirmLabel, destructive, onConfirm }: Options) {
  Alert.alert(title, message, [
    { text: pl.common.cancel, style: 'cancel' },
    {
      text: confirmLabel ?? pl.common.confirm,
      style: destructive ? 'destructive' : 'default',
      onPress: onConfirm,
    },
  ]);
}
