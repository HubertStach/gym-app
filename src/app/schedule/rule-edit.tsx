import { useLocalSearchParams } from 'expo-router';

import { RuleEdit } from '@/features/schedule/RuleEdit';

export default function RuleEditRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <RuleEdit id={id} />;
}
