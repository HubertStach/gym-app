import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAllMeasurements } from '@/data/hooks/useMeasurements';
import { weightDeltas } from '@/domain/bodyMetrics';
import { formatDayLong } from '@/domain/dates';
import { useWeightUnit } from '@/data/hooks/useSetting';
import { pl } from '@/i18n/pl';
import { AppText, EmptyState, Fab, ListItem, spacing, useTheme } from '@/ui';

import { formatMeasurementDetails, formatMeasurementWeight, formatWeightDelta } from './format';

const t = pl.body;
const openNew = () => router.push('/body/edit');

export function MeasurementList() {
  const { colors } = useTheme();
  const unit = useWeightUnit();
  const { data, isLoading, error } = useAllMeasurements();
  const deltas = useMemo(() => weightDeltas(data), [data]);

  let body;
  if (isLoading) {
    body = <ActivityIndicator style={styles.center} color={colors.primary} />;
  } else if (error) {
    body = <AppText style={[styles.center, { color: colors.danger }]}>{pl.common.error}</AppText>;
  } else if (data.length === 0) {
    body = (
      <EmptyState
        icon="scale-bathroom"
        title={t.emptyTitle}
        message={t.emptyMessage}
        action={{ label: pl.profileScreen.addMeasurement, onPress: openNew }}
      />
    );
  } else {
    body = (
      <FlashList
        data={data}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <ListItem
            testID={`measurement-row-${item.date}`}
            title={formatDayLong(item.date)}
            subtitle={[
              [formatMeasurementWeight(item, unit), formatWeightDelta(deltas.get(item.date), unit)]
                .filter(Boolean)
                .join('  '),
              formatMeasurementDetails(item),
            ]
              .filter(Boolean)
              .join('\n')}
            onPress={() => router.push({ pathname: '/body/edit', params: { date: item.date } })}
          />
        )}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {body}
      <Fab testID="measurement-add" label={pl.profileScreen.addMeasurement} onPress={openNew} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xxl, alignSelf: 'center' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 96 },
});
