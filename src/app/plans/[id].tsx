import { useLocalSearchParams } from 'expo-router';

import { PlanEditor } from '@/features/plans/PlanEditor';

export default function PlanEditorRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlanEditor id={id} />;
}
