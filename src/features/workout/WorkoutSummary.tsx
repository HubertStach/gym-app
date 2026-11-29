import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useSessionFull, useSessionInsights } from '@/data/hooks/useSession';
import { sessionRepo, type SessionFull } from '@/data/repositories/sessionRepo';
import { runRepo } from '@/data/run';
import type { RecordType } from '@/domain/records';
import { sessionSummary } from '@/domain/stats';
import { formatDecimal, formatSignedDecimal } from '@/domain/units';
import { pl } from '@/i18n/pl';
import {
  AppText,
  Button,
  Card,
  Screen,
  spacing,
  TextField,
  useDebouncedCommit,
  useTheme,
} from '@/ui';

import { formatElapsed } from './format';

const t = pl.workout.summary;

/** Record value for display (kg / reps / s). shortcut: kg only until T8.2. */
function formatRecord(type: RecordType, value: number): string {
  switch (type) {
    case 'max_reps':
      return `${value}`;
    case 'max_duration':
      return `${value} s`;
    default:
      return `${formatDecimal(value, 1)} kg`;
  }
}

export function WorkoutSummary({ id }: { id: string }) {
  const { colors } = useTheme();
  const session = useSessionFull(id);
  if (session.isLoading) {
    return (
      <Screen contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={pl.common.loading} />
      </Screen>
    );
  }
  if (session.error || !session.data) {
    return (
      <Screen>
        <AppText style={{ color: colors.danger }}>
          {session.error ? pl.common.error : t.notFound}
        </AppText>
      </Screen>
    );
  }
  return <SummaryBody session={session.data} />;
}

function SummaryBody({ session }: { session: SessionFull }) {
  const summary = sessionSummary(
    session,
    session.exercises.map((e) => ({ trackingType: e.exercise.trackingType, sets: e.sets })),
  );
  const version = session.exercises
    .flatMap((e) => e.sets.map((s) => `${s.id}:${s.weightKg}:${s.reps}:${s.isCompleted}`))
    .join('|');
  const insights = useSessionInsights(session.id, version);
  const [notes, setNotes] = useState(session.notes ?? '');
  const saveNotes = useDebouncedCommit((v: string) =>
    runRepo(sessionRepo.updateNotes, session.id, v),
  );

  const delta =
    insights.previousVolumeKg == null ? null : summary.totalVolumeKg - insights.previousVolumeKg;

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: t.title }} />
      <AppText variant="title">{session.planNameSnapshot ?? pl.workout.emptyWorkout}</AppText>

      <View style={styles.tiles}>
        <Tile
          label={t.duration}
          value={formatElapsed(summary.durationSec * 1000)}
          testID="summary-duration"
        />
        <Tile label={t.sets} value={`${summary.totalSets}`} testID="summary-sets" />
        <Tile label={t.reps} value={`${summary.totalReps}`} testID="summary-reps" />
        <Tile
          label={t.volume}
          value={t.volumeKg(formatDecimal(summary.totalVolumeKg, 1))}
          testID="summary-volume"
        />
      </View>
      {session.planId ? (
        <AppText variant="muted" testID="summary-vs-previous">
          {delta == null ? t.noPrevious : t.vsPrevious(formatSignedDecimal(delta, 1))}
        </AppText>
      ) : null}

      <Card>
        <AppText variant="heading">{t.records}</AppText>
        {insights.newRecords.length === 0 ? <AppText variant="muted">{t.noRecords}</AppText> : null}
        {insights.newRecords.map((e) => (
          <View key={e.exerciseId} style={styles.record}>
            <AppText>🏆 {e.name}</AppText>
            {e.records.map((r) => (
              <AppText key={r.type} variant="muted" testID={`record-${r.type}`}>
                {`${t.recordTypes[r.type]}: ${formatRecord(r.type, r.value)} (${formatRecord(r.type, r.previous)})`}
              </AppText>
            ))}
          </View>
        ))}
      </Card>

      <TextField
        testID="summary-notes"
        label={t.notes}
        value={notes}
        onChangeText={(v) => {
          setNotes(v);
          saveNotes.schedule(v);
        }}
        onBlur={saveNotes.flush}
        multiline
      />
      <Button
        testID="summary-done"
        title={t.done}
        onPress={() => {
          saveNotes.flush();
          router.back();
        }}
      />
    </Screen>
  );
}

function Tile({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <Card style={styles.tile}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="heading" testID={testID}>
        {value}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flexGrow: 1, flexBasis: '45%', padding: spacing.md, gap: spacing.xs },
  record: { gap: spacing.xs },
});
