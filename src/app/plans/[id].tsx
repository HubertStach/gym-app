import { EmptyState } from '@/ui';
import { pl } from '@/i18n/pl';

// shortcut: placeholder so the plan list can open the editor; full editor in T4.4.
export default function PlanEditorRoute() {
  return <EmptyState icon="clipboard-edit-outline" title={pl.plans.editorComing} />;
}
