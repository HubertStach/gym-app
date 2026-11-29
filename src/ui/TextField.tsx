import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from './AppText';
import { fontSize, radius, spacing, touchTarget, useTheme } from './theme';

export type TextInputHandle = ComponentRef<typeof TextInput>;
export type TextFieldProps = TextInputProps & {
  label?: string;
  error?: string | null;
  /** Forwarded to the TextInput (React 19: ref is an ordinary prop). */
  ref?: Ref<TextInputHandle>;
};

export function TextField({ label, error, style, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? <AppText variant="muted">{label}</AppText> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSubtle}
        cursorColor={colors.primary}
        selectionColor={colors.primaryMuted}
        selectionHandleColor={colors.primary}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <AppText variant="caption" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  input: {
    minHeight: touchTarget,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.md,
  },
});
