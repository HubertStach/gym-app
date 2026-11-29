import type { ComponentProps } from 'react';

import { fromUnit, toUnit, type WeightUnit } from '@/domain/units';

import { NumberField } from './NumberField';

type Props = Omit<ComponentProps<typeof NumberField>, 'value' | 'onChangeValue'> & {
  unit: WeightUnit;
  /** Stored value, always kg. */
  valueKg: number | null;
  onChangeKg: (kg: number | null) => void;
};

const round2 = (v: number) => Math.round(v * 100) / 100;

/** NumberField shown in the user's unit; reports kg (storage unit). */
export function WeightField({ unit, valueKg, onChangeKg, ...rest }: Props) {
  return (
    <NumberField
      {...rest}
      value={valueKg == null ? null : round2(toUnit(valueKg, unit))}
      onChangeValue={(v) => onChangeKg(v == null ? null : fromUnit(v, unit))}
    />
  );
}
