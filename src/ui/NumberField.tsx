import { useState } from 'react';
import { Platform } from 'react-native';

import { formatDecimal, parseDecimal } from '@/domain/units';
import { pl } from '@/i18n/pl';

import { TextField, type TextFieldProps } from './TextField';

type Props = Omit<TextFieldProps, 'value' | 'onChangeText' | 'keyboardType'> & {
  value: number | null;
  /** Called on blur with the parsed value (null = cleared). Invalid input reverts to `value`. */
  onChangeValue: (value: number | null) => void;
  allowNegative?: boolean;
};

const toText = (v: number | null) => (v == null ? '' : formatDecimal(v));

export function NumberField({
  value,
  onChangeValue,
  allowNegative,
  onBlur,
  error,
  ...rest
}: Props) {
  const [text, setText] = useState(toText(value));
  const [invalid, setInvalid] = useState(false);
  // Sync local text when the value changes from outside (derived state, no effect).
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setText(toText(value));
  }

  const commit = () => {
    if (text.trim() === '') {
      setInvalid(false);
      if (value !== null) onChangeValue(null);
      return;
    }
    const parsed = parseDecimal(text);
    if (parsed === null || (!allowNegative && parsed < 0)) {
      setInvalid(true);
      setText(toText(value));
      return;
    }
    setInvalid(false);
    setText(toText(parsed));
    if (parsed !== value) onChangeValue(parsed);
  };

  return (
    <TextField
      {...rest}
      value={text}
      onChangeText={setText}
      onBlur={(e) => {
        commit();
        onBlur?.(e);
      }}
      // iOS decimal-pad has no minus key.
      keyboardType={
        allowNegative && Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'decimal-pad'
      }
      error={invalid ? pl.common.invalidNumber : error}
    />
  );
}
