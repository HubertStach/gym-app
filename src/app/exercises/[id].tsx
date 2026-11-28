import { useLocalSearchParams } from 'expo-router';

import { ExerciseDetails } from '@/features/exercises/ExerciseDetails';

export default function ExerciseDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExerciseDetails id={id} />;
}
