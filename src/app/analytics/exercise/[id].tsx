import { EmptyState } from '@/ui';
import { pl } from '@/i18n/pl';

// shortcut: placeholder so the Strength list can open it; full screen in T7.3.
export default function ExerciseProgressRoute() {
  return <EmptyState icon="chart-line" title={pl.analytics.emptyChart} />;
}
