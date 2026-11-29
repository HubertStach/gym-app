import { useLocalSearchParams } from 'expo-router';

import { PlanExerciseConfig } from '@/features/plans/PlanExerciseConfig';

export default function PlanExerciseConfigRoute() {
  const { planExerciseId } = useLocalSearchParams<{ planExerciseId: string }>();
  return <PlanExerciseConfig id={planExerciseId} />;
}
