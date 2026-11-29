import { useLocalSearchParams } from 'expo-router';

import { ExerciseProgress } from '@/features/analytics/ExerciseProgress';

export default function ExerciseProgressRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExerciseProgress id={id} />;
}
