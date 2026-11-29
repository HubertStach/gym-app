import Svg, { Polyline } from 'react-native-svg';

import { useTheme } from '@/ui';

/** Tiny trend line for list rows (no axes). Needs ≥ 2 values. */
export function Sparkline({
  values,
  width = 64,
  height = 24,
}: {
  values: readonly number[];
  width?: number;
  height?: number;
}) {
  const { colors } = useTheme();
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (width - 2) + 1;
      const y = height - 1 - ((v - min) / span) * (height - 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <Svg width={width} height={height} accessibilityElementsHidden>
      <Polyline points={points} fill="none" stroke={colors.primary} strokeWidth={2} />
    </Svg>
  );
}
