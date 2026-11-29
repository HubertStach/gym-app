import { useLocalSearchParams } from 'expo-router';

import { SessionDetails } from '@/features/sessions/SessionDetails';

export default function SessionDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SessionDetails id={id} />;
}
