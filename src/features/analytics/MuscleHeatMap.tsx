import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useExerciseMuscles } from '@/data/hooks/useAnalytics';
import { useMuscleGroups } from '@/data/hooks/useExercises';
import { useProfile } from '@/data/hooks/useProfile';
import type { WorkingSetRow } from '@/data/repositories/analyticsRepo';
import { addDaysKey, startOfWeekKey, type DateKey } from '@/domain/dates';
import { slugToMuscleGroups, volumeMapData, type Slug } from '@/domain/muscleMap';
import { muscleSetStats, topExercisesForMuscles } from '@/domain/muscleVolume';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Card,
  genderForSex,
  MuscleLegend,
  MuscleMap,
  SegmentedControl,
  Sheet,
  spacing,
} from '@/ui';

import { fmtCount } from './format';

const t = pl.analytics;
type Mode = 'average' | 'week';

type Props = { rows: readonly WorkingSetRow[]; from: DateKey; to: DateKey; weekStartsOn: 1 | 7 };

/** Body map of weekly working sets per muscle; tap a part for its groups and top exercises. */
export function MuscleHeatMap({ rows, from, to, weekStartsOn }: Props) {
  const muscles = useExerciseMuscles();
  const groups = useMuscleGroups();
  const profile = useProfile();
  const [mode, setMode] = useState<Mode>('average');
  const [slug, setSlug] = useState<Slug | null>(null);

  const stats = useMemo(
    () => muscleSetStats(rows, muscles.data, from, to, weekStartsOn),
    [rows, muscles.data, from, to, weekStartsOn],
  );
  const sets = mode === 'average' ? stats.average : stats.thisWeek;
  const data = useMemo(() => volumeMapData(sets), [sets]);

  const weekStart = startOfWeekKey(to, weekStartsOn);
  const sheetGroups = slug ? slugToMuscleGroups(slug) : [];
  const top = useMemo(() => {
    const scope =
      mode === 'week'
        ? rows.filter((r) => r.date >= weekStart && r.date <= addDaysKey(weekStart, 6))
        : rows;
    return topExercisesForMuscles(scope, muscles.data, sheetGroups);
    // sheetGroups is derived from slug
  }, [rows, muscles.data, mode, weekStart, slug]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Card testID="muscle-heat-map">
      <AppText variant="heading">{t.mapTitle}</AppText>
      <SegmentedControl<Mode>
        testID="muscle-map-mode"
        options={[
          { value: 'average', label: t.mapAverage },
          { value: 'week', label: t.mapLastWeek },
        ]}
        value={mode}
        onChange={setMode}
      />
      <View style={styles.center}>
        <MuscleMap
          testID="muscle-map"
          mode="heat"
          data={data}
          gender={genderForSex(profile.data?.sex)}
          onMusclePress={setSlug}
        />
      </View>
      <MuscleLegend mode="heat" />
      <Sheet
        visible={slug !== null}
        title={slug ? (pl.muscleMap.slugs[slug] ?? slug) : ''}
        onClose={() => setSlug(null)}
      >
        {sheetGroups.length === 0 ? <AppText variant="muted">{t.mapNoData}</AppText> : null}
        {sheetGroups.map((id) => (
          <View key={id} style={styles.row}>
            <AppText style={styles.flex}>
              {groups.data.find((g) => g.id === id)?.namePl ?? id}
            </AppText>
            <AppText testID={`map-sets-${id}`}>{t.mapSets(fmtCount(sets.get(id) ?? 0))}</AppText>
          </View>
        ))}
        {top.length ? (
          <View style={styles.top}>
            <AppText variant="muted">{t.mapTopExercises}</AppText>
            {top.map((e) => (
              <AppText key={e.exerciseId}>{`${e.name} · ${fmtCount(e.sets)}`}</AppText>
            ))}
          </View>
        ) : null}
      </Sheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  top: { gap: spacing.xs },
});
