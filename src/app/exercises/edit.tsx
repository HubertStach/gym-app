import { useLocalSearchParams } from 'expo-router';

import { ExerciseEdit } from '@/features/exercises/ExerciseEdit';

export default function ExerciseEditRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ExerciseEdit id={id} />;
}
