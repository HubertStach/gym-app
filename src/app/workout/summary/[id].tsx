import { useLocalSearchParams } from 'expo-router';

import { WorkoutSummary } from '@/features/workout/WorkoutSummary';

export default function WorkoutSummaryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WorkoutSummary id={id} />;
}
