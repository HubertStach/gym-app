import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { useFinishedSessions, useWorkingSets } from '@/data/hooks/useAnalytics';
import { useSetting } from '@/data/hooks/useSetting';
import { toDateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';
import { AppText, Chip, SegmentedControl, spacing, useTheme } from '@/ui';

import { BodySection } from './BodySection';
import { RANGES, rangeStart, type RangeId } from './range';
import { RegularitySection } from './RegularitySection';
import { StrengthSection } from './StrengthSection';
import { VolumeSection } from './VolumeSection';

const t = pl.analytics;
type Section = 'strength' | 'body' | 'volume' | 'regularity';
const SECTIONS: readonly Section[] = ['strength', 'body', 'volume', 'regularity'];

export function AnalyticsScreen() {
  const { colors } = useTheme();
  const [range, setRange] = useState<RangeId>('3m');
  const [section, setSection] = useState<Section>('strength');
  const weekStartsOn = useSetting('weekStartsOn', 1);
  const today = toDateKey(new Date());
  const allSessions = useFinishedSessions('0000-01-01', today);
  const from = rangeStart(range, today, allSessions.data[0]?.date);
  const rows = useWorkingSets(from, today);

  const loading = allSessions.isLoading || rows.isLoading;
  const error = allSessions.error ?? rows.error;

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.chips}>
        {RANGES.map((r) => (
          <Chip
            key={r}
            testID={`range-${r}`}
            label={t.ranges[r]}
            selected={range === r}
            onPress={() => setRange(r)}
          />
        ))}
      </View>
      <SegmentedControl
        testID="analytics-section"
        options={SECTIONS.map((s) => ({ value: s, label: t.sections[s] }))}
        value={section}
        onChange={setSection}
      />
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {error ? <AppText style={{ color: colors.danger }}>{pl.common.error}</AppText> : null}
      {!loading && !error ? (
        <>
          {section === 'strength' ? <StrengthSection rows={rows.data} /> : null}
          {section === 'body' ? <BodySection from={from} to={today} /> : null}
          {section === 'volume' ? (
            <VolumeSection rows={rows.data} from={from} to={today} weekStartsOn={weekStartsOn} />
          ) : null}
          {section === 'regularity' ? (
            <RegularitySection
              allSessions={allSessions.data}
              from={from}
              to={today}
              weekStartsOn={weekStartsOn}
            />
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, padding: spacing.md, paddingBottom: spacing.xxl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
