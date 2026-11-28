import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Chip } from './Chip';
import { spacing } from './theme';

type Props<T extends string> = {
  label?: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  /** Tapping the selected chip again clears it (null). */
  onChange: (value: T | null) => void;
  testID?: string;
};

/** Single-select chip group. */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
  testID,
}: Props<T>) {
  return (
    <View style={styles.group} testID={testID}>
      {label ? <AppText variant="muted">{label}</AppText> : null}
      <View style={styles.chips}>
        {options.map((o) => (
          <Chip
            key={o.value}
            testID={testID ? `${testID}-${o.value}` : undefined}
            label={o.label}
            selected={value === o.value}
            onPress={() => onChange(value === o.value ? null : o.value)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
