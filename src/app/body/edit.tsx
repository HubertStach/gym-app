import { useLocalSearchParams } from 'expo-router';

import { MeasurementEdit } from '@/features/body/MeasurementEdit';

export default function BodyEditRoute() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  return <MeasurementEdit date={date} />;
}
