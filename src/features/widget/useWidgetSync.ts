import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { useSetting } from '@/data/hooks/useSetting';
import { useWidgetSnapshotInput } from '@/data/hooks/useWidgetSnapshotInput';
import { startOfWeekKey, toDateKey } from '@/domain/dates';
import {
  buildWidgetSnapshot,
  type SnapshotInput,
  type WidgetSnapshot,
} from '@/domain/widgetSnapshot';
import { useNow } from '@/ui';

import { WIDGET_NAMES } from './names';
import { renderWidget } from './renderWidget';
import { writeSnapshot } from './widgetStore';

export const WIDGET_DEBOUNCE_MS = 1000;

/** Writes the snapshot file and asks every widget to redraw. Errors never reach the UI. */
export async function pushWidgets(snapshot: WidgetSnapshot): Promise<void> {
  try {
    await writeSnapshot(snapshot);
    await Promise.all(
      WIDGET_NAMES.map((widgetName) =>
        requestWidgetUpdate({
          widgetName,
          renderWidget: (info) => renderWidget(info.widgetName, snapshot, Date.now()),
        }),
      ),
    );
  } catch {
    // no widget on the home screen, or a platform without widgets
  }
}

/**
 * Keeps the widgets current: on every data change (debounced 1 s) and when the app goes to the
 * background. Mounted once in the root layout.
 */
export function useWidgetSync() {
  const weekStartsOn = useSetting('weekStartsOn', 1);
  const minute = useNow(60_000);
  const todayKey = toDateKey(new Date(minute));
  const input = useWidgetSnapshotInput(todayKey, startOfWeekKey(todayKey, weekStartsOn));

  // the whole input (generatedAt is not part of it): re-push only when the content changes
  const key = useMemo(
    () => (input.isLoading ? null : JSON.stringify(input.data)),
    [input.isLoading, input.data],
  );
  const latest = useRef<SnapshotInput | null>(null);
  const data = key == null ? null : input.data;
  useEffect(() => {
    latest.current = data;
  }, [data]);

  useEffect(() => {
    if (key == null) return;
    const id = setTimeout(() => {
      if (latest.current) void pushWidgets(buildWidgetSnapshot(latest.current, Date.now()));
    }, WIDGET_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [key]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && latest.current) {
        void pushWidgets(buildWidgetSnapshot(latest.current, Date.now()));
      }
    });
    return () => sub.remove();
  }, []);
}

/** Root-layout mount point for useWidgetSync. */
export function WidgetSync() {
  useWidgetSync();
  return null;
}
