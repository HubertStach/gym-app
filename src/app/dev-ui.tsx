import { Redirect, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { exerciseMapData, volumeMapData } from '@/domain/muscleMap';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Card,
  Chip,
  confirmDialog,
  EmptyState,
  Fab,
  IconButton,
  ListItem,
  MuscleLegend,
  MuscleMap,
  NumberField,
  planColors,
  Screen,
  SegmentedControl,
  spacing,
  TextField,
  ThemeSchemeContext,
  type ColorScheme,
} from '@/ui';

const t = pl.devUi;

const EXERCISE_DEMO = exerciseMapData([
  { muscleGroupId: 'chest', role: 'primary' },
  { muscleGroupId: 'triceps', role: 'secondary' },
  { muscleGroupId: 'front_delts', role: 'secondary' },
]);
const HEAT_DEMO = volumeMapData(
  new Map([
    ['chest', 3],
    ['lats', 7],
    ['quads', 12],
    ['glutes', 18],
    ['biceps', 25],
  ]),
);

// Temporary UI gallery (T0.4); removed from production in T8.4.
export default function DevUiRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <DevUiGallery />;
}

function DevUiGallery() {
  const [scheme, setScheme] = useState<ColorScheme>('light');
  return (
    <ThemeSchemeContext.Provider value={scheme}>
      <Stack.Screen options={{ title: t.title }} />
      <Gallery scheme={scheme} onScheme={setScheme} />
    </ThemeSchemeContext.Provider>
  );
}

function Gallery({
  scheme,
  onScheme,
}: {
  scheme: ColorScheme;
  onScheme: (s: ColorScheme) => void;
}) {
  const [text, setText] = useState('');
  const [weight, setWeight] = useState<number | null>(82.5);
  const [load, setLoad] = useState<number | null>(-10);
  const [chip, setChip] = useState(true);
  const [segment, setSegment] = useState<'a' | 'b'>('a');

  return (
    <Screen scroll>
      <SegmentedControl
        options={[
          { value: 'light', label: t.light },
          { value: 'dark', label: t.dark },
        ]}
        value={scheme}
        onChange={onScheme}
      />
      <Card>
        <AppText variant="title">{t.sampleTitle}</AppText>
        <AppText variant="heading">{t.sampleHeading}</AppText>
        <AppText>{t.sampleBody}</AppText>
        <AppText variant="muted">{t.sampleMuted}</AppText>
        <AppText variant="caption">{t.sampleCaption}</AppText>
      </Card>
      <Card>
        <Button title={pl.common.save} onPress={() => {}} />
        <Button title={pl.common.cancel} variant="secondary" onPress={() => {}} />
        <Button title={pl.common.edit} variant="ghost" onPress={() => {}} />
        <Button title={pl.common.delete} variant="danger" onPress={() => {}} />
        <Button title={pl.common.save} loading onPress={() => {}} />
        <Button title={pl.common.save} disabled onPress={() => {}} />
        <View style={styles.row}>
          <IconButton icon="pencil" accessibilityLabel={pl.common.edit} onPress={() => {}} />
          <IconButton icon="delete" accessibilityLabel={pl.common.delete} onPress={() => {}} />
        </View>
      </Card>
      <Card>
        <TextField label={t.textField} value={text} onChangeText={setText} />
        <NumberField label={t.numberField} value={weight} onChangeValue={setWeight} />
        <NumberField label={t.negativeField} value={load} onChangeValue={setLoad} allowNegative />
      </Card>
      <Card>
        <View style={styles.row}>
          <Chip label={t.chip} selected={chip} onPress={() => setChip(!chip)} />
          <Chip label={t.chip} />
          {Object.entries(planColors).map(([k, c]) => (
            <View key={k} style={[styles.swatch, { backgroundColor: c[scheme] }]} />
          ))}
        </View>
        <SegmentedControl
          options={[
            { value: 'a', label: t.segmentA },
            { value: 'b', label: t.segmentB },
          ]}
          value={segment}
          onChange={setSegment}
        />
        <ListItem
          title={t.listTitle}
          subtitle={t.listSubtitle}
          icon="dumbbell"
          onPress={() => {}}
        />
        <ListItem title={t.listTitle} />
      </Card>
      <Card>
        <AppText variant="heading">{t.mapExercise}</AppText>
        <MuscleMap mode="exercise" data={EXERCISE_DEMO} />
        <MuscleLegend mode="exercise" />
        <AppText variant="heading">{t.mapHeat}</AppText>
        <MuscleMap mode="heat" data={HEAT_DEMO} gender="female" />
        <MuscleLegend mode="heat" />
      </Card>
      <Card>
        <EmptyState
          title={t.emptyTitle}
          message={t.emptyMessage}
          action={{ label: pl.common.add, onPress: () => {} }}
        />
        <Button
          title={t.showConfirm}
          variant="secondary"
          onPress={() =>
            confirmDialog({
              title: t.confirmTitle,
              message: t.confirmMessage,
              destructive: true,
              confirmLabel: pl.common.delete,
              onConfirm: () => {},
            })
          }
        />
      </Card>
      <View style={styles.fabBox}>
        <Fab label={pl.common.add} onPress={() => {}} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 24, height: 24, borderRadius: 12 },
  fabBox: { height: 120 },
});
