import { router, useLocalSearchParams } from 'expo-router';

import { planRepo } from '@/data/repositories/planRepo';
import { runRepo } from '@/data/run';
import { usePickerResult } from '@/features/exercises/usePickerResult';
import { pl } from '@/i18n/pl';
import { EmptyState } from '@/ui';

// shortcut: placeholder (picker hand-off only) until the full editor in T4.4.
export default function PlanEditorRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  usePickerResult((ids) => runRepo(planRepo.addExercises, id, ids));
  return (
    <EmptyState
      icon="clipboard-edit-outline"
      title={pl.plans.editorComing}
      action={{
        label: pl.plans.addExercises,
        onPress: () =>
          router.push({
            pathname: '/exercises/picker',
            params: { mode: 'multi', context: 'plan' },
          }),
      }}
    />
  );
}
