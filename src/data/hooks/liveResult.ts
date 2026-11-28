export type LiveResult<T> = { data: T; isLoading: boolean; error: Error | null };

/** Normalizes useLiveQuery output: loading until the first result (updatedAt) or an error. */
export function liveResult<T, R>(
  q: { data: T; error?: Error; updatedAt?: Date },
  map: (data: T) => R,
): LiveResult<R> {
  return {
    data: map(q.data),
    isLoading: !q.updatedAt && !q.error,
    error: q.error ?? null,
  };
}
