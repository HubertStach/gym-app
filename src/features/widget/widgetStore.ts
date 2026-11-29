import { File, Paths } from 'expo-file-system';

import type { WidgetSnapshot } from '@/domain/widgetSnapshot';

const FILE_NAME = 'widget-snapshot.json';
const file = () => new File(Paths.document, FILE_NAME);

/** App to widget: the headless task handler reads this file (it cannot open the database). */
export async function writeSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  const f = file();
  if (!f.exists) f.create();
  await f.write(JSON.stringify(snapshot));
}

/** null when missing, unreadable or from an unknown version (widget shows "Open GymApp"). */
export async function readSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const f = file();
    if (!f.exists) return null;
    const parsed = JSON.parse(await f.text()) as Partial<WidgetSnapshot>;
    return parsed.v === 1 && Array.isArray(parsed.days) ? (parsed as WidgetSnapshot) : null;
  } catch {
    return null;
  }
}
