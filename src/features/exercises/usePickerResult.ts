import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { usePickerStore } from '@/stores/pickerStore';

/**
 * Calls `onResult` with the picker's ids when the calling screen regains focus.
 * A new `onResult` each render re-runs the effect, which is harmless: consume() is one-shot.
 */
export function usePickerResult(onResult: (ids: string[]) => void) {
  useFocusEffect(
    useCallback(() => {
      const ids = usePickerStore.getState().consume();
      if (ids?.length) onResult(ids);
    }, [onResult]),
  );
}
