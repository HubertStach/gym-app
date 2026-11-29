import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';

import { heatLabels, type MapEntry } from '@/domain/muscleMap';
import { pl } from '@/i18n/pl';

import { AppText } from './AppText';
import { heatScale, spacing, useTheme } from './theme';

const t = pl.muscleMap;

export type MuscleMapProps = {
  data: readonly MapEntry[];
  /** exercise: 2 levels (secondary, primary); heat: 5-step scale. */
  mode: 'exercise' | 'heat';
  view?: 'both' | 'front' | 'back';
  gender?: 'male' | 'female';
  onMusclePress?: (slug: Slug) => void;
  size?: 'sm' | 'md' | 'lg';
  testID?: string;
};

/** Library body = 200 × 400 at scale 1. */
const SCALE = { sm: 0.4, md: 0.7, lg: 1 } as const;

/** Profile sex → body model (anything but female → male). */
export const genderForSex = (sex: string | null | undefined): 'male' | 'female' =>
  sex === 'female' ? 'female' : 'male';

/** Body map (front/back) in theme colors; the only wrapper around react-native-body-highlighter. */
export const MuscleMap = memo(function MuscleMap({
  data,
  mode,
  view = 'both',
  gender = 'male',
  onMusclePress,
  size = 'md',
  testID,
}: MuscleMapProps) {
  const { scheme, colors } = useTheme();
  const parts = useMemo<ExtendedBodyPart[]>(
    () => data.map(({ slug, intensity }) => ({ slug, intensity })),
    [data],
  );
  const palette = useMemo(
    () => (mode === 'heat' ? [...heatScale[scheme]] : [heatScale[scheme][1], colors.primary]),
    [mode, scheme, colors.primary],
  );
  const names = [...new Set(data.map((d) => t.slugs[d.slug] ?? d.slug))];
  const sides = view === 'both' ? (['front', 'back'] as const) : ([view] as const);

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={names.length ? t.label(names.join(', ')) : t.labelEmpty}
      style={styles.row}
    >
      {sides.map((side) => (
        <Body
          key={side}
          data={parts}
          colors={palette}
          side={side}
          gender={gender}
          scale={SCALE[size]}
          defaultFill={colors.bodyBase}
          border={colors.bodyBorder}
          onBodyPartPress={onMusclePress && ((p) => p.slug && onMusclePress(p.slug))}
        />
      ))}
    </View>
  );
});

/** Legend: exercise → main / secondary, heat → 5 steps with set counts. */
export function MuscleLegend({
  mode,
  thresholds,
  caption = t.heatCaption,
}: {
  mode: 'exercise' | 'heat';
  /** Heat thresholds the map was built with (default weekly). */
  thresholds?: readonly number[];
  caption?: string;
}) {
  const { scheme, colors } = useTheme();
  const items =
    mode === 'heat'
      ? heatLabels(thresholds).map((label, i) => ({ label, color: heatScale[scheme][i]! }))
      : [
          { label: t.secondary, color: heatScale[scheme][1] },
          { label: t.primary, color: colors.primary },
        ];
  return (
    <View style={styles.legend}>
      {items.map((it) => (
        <View key={it.label} style={styles.item}>
          <View style={[styles.swatch, { backgroundColor: it.color }]} />
          <AppText variant="caption">{it.label}</AppText>
        </View>
      ))}
      {mode === 'heat' ? <AppText variant="caption">{caption}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: 14, height: 14, borderRadius: 3 },
});
