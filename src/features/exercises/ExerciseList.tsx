import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { FlashList } from '@shopify/flash-list';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useExerciseList, useMuscleGroups } from '@/data/hooks/useExercises';
import type { ExerciseWithMuscles } from '@/data/repositories/exerciseRepo';
import type { Equipment } from '@/data/types';
import { pl } from '@/i18n/pl';
import { AppText, Chip, EmptyState, spacing, TextField, touchTarget, useTheme } from '@/ui';

import { EQUIPMENT_OPTIONS, TRACKING_ICON } from './meta';

const t = pl.exercises;

const toggle = <T,>(set: ReadonlySet<T>, v: T) => {
  const next = new Set(set);
  if (!next.delete(v)) next.add(v);
  return next;
};

type Props = {
  onPressExercise?: (exercise: ExerciseWithMuscles) => void;
  /** Extra content at the right of each row (e.g. a checkbox in the picker). */
  renderRight?: (exercise: ExerciseWithMuscles) => ReactNode;
  /** Bottom padding so a FAB does not cover the last row. */
  bottomInset?: number;
  /** Re-renders rows when it changes (e.g. picker selection). */
  extraData?: unknown;
};

/** Searchable, filterable exercise catalog (Plans tab segment, picker). */
export function ExerciseList({ onPressExercise, renderRight, bottomInset = 96, extraData }: Props) {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [muscleIds, setMuscleIds] = useState<ReadonlySet<string>>(new Set());
  const [equipment, setEquipment] = useState<ReadonlySet<Equipment>>(new Set());
  const [showHidden, setShowHidden] = useState(false);

  const muscles = useMuscleGroups();
  const list = useExerciseList({
    search,
    muscleIds: [...muscleIds],
    equipment: [...equipment],
    includeArchived: showHidden,
  });

  let body;
  if (list.isLoading) {
    body = <ActivityIndicator style={styles.center} color={colors.primary} />;
  } else if (list.error) {
    body = <AppText style={[styles.center, { color: colors.danger }]}>{pl.common.error}</AppText>;
  } else if (list.data.length === 0) {
    body = <EmptyState icon="magnify" title={t.emptyTitle} message={t.emptyMessage} />;
  } else {
    body = (
      <FlashList
        data={list.data}
        keyExtractor={(x) => x.id}
        extraData={extraData}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottomInset }}
        renderItem={({ item }) => (
          <ExerciseRow
            exercise={item}
            onPress={onPressExercise && (() => onPressExercise(item))}
            right={renderRight?.(item)}
          />
        )}
      />
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.filters}>
        <TextField
          testID="exercise-search"
          value={search}
          onChangeText={setSearch}
          placeholder={t.searchPlaceholder}
          accessibilityLabel={t.searchPlaceholder}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          keyboardShouldPersistTaps="handled"
        >
          {muscles.data.map((m) => (
            <Chip
              key={m.id}
              testID={`filter-muscle-${m.id}`}
              label={m.namePl}
              selected={muscleIds.has(m.id)}
              onPress={() => setMuscleIds(toggle(muscleIds, m.id))}
            />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            testID="filter-show-hidden"
            label={t.showHidden}
            selected={showHidden}
            onPress={() => setShowHidden(!showHidden)}
          />
          {EQUIPMENT_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              testID={`filter-equipment-${o.value}`}
              label={o.label}
              selected={equipment.has(o.value)}
              onPress={() => setEquipment(toggle(equipment, o.value))}
            />
          ))}
        </ScrollView>
      </View>
      {body}
    </View>
  );
}

function ExerciseRow({
  exercise,
  onPress,
  right,
}: {
  exercise: ExerciseWithMuscles;
  onPress?: () => void;
  right?: ReactNode;
}) {
  const { colors } = useTheme();
  const primaries = exercise.muscles.filter((m) => m.role === 'primary');
  return (
    <Pressable
      testID={`exercise-row-${exercise.seedKey ?? exercise.id}`}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <MaterialCommunityIcons
        name={TRACKING_ICON[exercise.trackingType]}
        size={24}
        color={colors.textMuted}
        accessibilityLabel={t.trackingTypes[exercise.trackingType]}
      />
      <View style={styles.rowBody}>
        <AppText numberOfLines={2} style={exercise.isArchived && { color: colors.textMuted }}>
          {exercise.name}
        </AppText>
        <View style={styles.tags}>
          {exercise.isCustom ? <Badge label={t.custom} color={colors.primary} /> : null}
          {exercise.isArchived ? <Badge label={t.hidden} color={colors.textMuted} /> : null}
          {primaries.map((m) => (
            <AppText key={m.muscleGroupId} variant="caption">
              {m.namePl}
            </AppText>
          ))}
        </View>
      </View>
      {right}
    </Pressable>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <AppText variant="caption" style={{ color }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  filters: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  chipRow: { gap: spacing.sm, paddingVertical: spacing.xs },
  center: { marginTop: spacing.xxl, alignSelf: 'center' },
  row: {
    minHeight: touchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowBody: { flex: 1, gap: spacing.xs },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  badge: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6 },
});
