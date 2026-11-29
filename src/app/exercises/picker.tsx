import { useLocalSearchParams } from 'expo-router';

import {
  ExercisePicker,
  type PickerContext,
  type PickerMode,
} from '@/features/exercises/ExercisePicker';

export default function ExercisePickerRoute() {
  const { mode, context } = useLocalSearchParams<{ mode?: PickerMode; context?: PickerContext }>();
  return <ExercisePicker mode={mode} context={context} />;
}
