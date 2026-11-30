/** Run `fn` once the browser is idle (or after `fallbackMs` where idle callbacks are missing). Returns a cancel function. */
export function whenIdle(fn: () => void, timeout: number, fallbackMs = timeout / 2): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const h = window.requestIdleCallback(fn, { timeout });
    return () => window.cancelIdleCallback(h);
  }
  const t = setTimeout(fn, fallbackMs);
  return () => clearTimeout(t);
}
