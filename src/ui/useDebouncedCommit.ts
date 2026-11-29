import { useCallback, useEffect, useRef } from 'react';

/**
 * Debounced save for text fields: `schedule(v)` commits after `delay` ms of quiet;
 * `flush()` commits a pending value now (call on blur). Pending values also flush on
 * unmount, so leaving the screen right after typing loses nothing.
 */
export function useDebouncedCommit<T>(commit: (value: T) => void, delay = 300) {
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });
  const pending = useRef<{ value: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const p = pending.current;
    pending.current = null;
    if (p) commitRef.current(p.value);
  }, []);

  const schedule = useCallback(
    (value: T) => {
      pending.current = { value };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [delay, flush],
  );

  useEffect(() => flush, [flush]);
  return { schedule, flush };
}
