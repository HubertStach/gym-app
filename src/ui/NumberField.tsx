import { useState } from 'react';
import { Platform } from 'react-native';

import { formatDecimal, parseDecimal } from '@/domain/units';
import { pl } from '@/i18n/pl';

import { TextField, type TextFieldProps } from './TextField';

type Props = Omit<TextFieldProps, 'value' | 'onChangeText' | 'keyboardType'> & {
  value: number | null;
  /** Parsed value (null = cleared). Invalid input is never committed and reverts on blur. */
  onChangeValue: (value: number | null) => void;
  allowNegative?: boolean;
  /**
   * 'blur' (default): commit once editing ends — cheap, for the workout table.
   * 'change': commit every valid keystroke — for forms, where a submit button can be
   * pressed without the field ever blurring.
   */
  commitOn?: 'blur' | 'change';
};

const toText = (v: number | null) => (v == null ? '' : formatDecimal(v));

/** undefined = invalid input. */
function parseText(text: string, allowNegative: boolean | undefined): number | null | undefined {
  if (text.trim() === '') return null;
  const parsed = parseDecimal(text);
  if (parsed === null || (!allowNegative && parsed < 0)) return undefined;
  return parsed;
}

export function NumberField({
  value,
  onChangeValue,
  allowNegative,
  commitOn = 'blur',
  onBlur,
  error,
  ...rest
}: Props) {
  const [text, setText] = useState(toText(value));
  const [invalid, setInvalid] = useState(false);
  // Sync local text when the value changes from outside (derived state, no effect).
  // Skip when the text already means this value, so "82," isn't reformatted mid-typing.
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    if (parseText(text, allowNegative) !== value) setText(toText(value));
  }

  const onChangeText = (t: string) => {
    setText(t);
    if (commitOn !== 'change') return;
    const parsed = parseText(t, allowNegative);
    if (parsed !== undefined && parsed !== value) onChangeValue(parsed);
  };

  const commit = () => {
    const parsed = parseText(text, allowNegative);
    if (parsed === undefined) {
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
      onChangeText={onChangeText}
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
