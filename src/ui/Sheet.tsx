import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pl } from '@/i18n/pl';

import { AppText } from './AppText';
import { Button } from './Button';
import { radius, spacing, useTheme } from './theme';

/** Simple bottom sheet on RN Modal. */
export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={pl.common.close} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: colors.surface, paddingBottom: spacing.xl + insets.bottom },
        ]}
      >
        <AppText variant="heading">{title}</AppText>
        {children}
        <Button variant="ghost" title={pl.common.cancel} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    gap: spacing.md,
    padding: spacing.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
});
