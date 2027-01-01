/**
 * Keeps an answer that takes long to work out. Once it is older than
 * `freshForMs`, the next caller still gets it at once while a new one is
 * fetched behind it. Errors are never kept.
 */
export function remember<T>(
  load: (key: string) => Promise<T>,
  { freshForMs, keep = 20 }: { freshForMs: number; keep?: number },
) {
  const kept = new Map<string, { at: number; value: T }>();
  const loading = new Map<string, Promise<T>>();
  const renew = (key: string) => {
    const running = loading.get(key);
    if (running) return running;
    const next = load(key)
      .then((value) => {
        kept.delete(key);
        kept.set(key, { at: Date.now(), value });
        // The oldest answer makes room.
        if (kept.size > keep) kept.delete(kept.keys().next().value!);
        return value;
      })
      .finally(() => loading.delete(key));
    loading.set(key, next);
    return next;
  };
  return async (key = ""): Promise<T> => {
    const answer = kept.get(key);
    if (!answer) return renew(key);
    if (Date.now() - answer.at >= freshForMs) renew(key).catch(() => {});
    return answer.value;
  };
}
