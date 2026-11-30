import type { Frame } from "playwright";

/**
 * Runs a self-contained page function (shared with the extension) in a frame.
 * The worker's TypeScript loader wraps named functions in a `__name` helper
 * that the page doesn't have, so the call defines it first.
 */
export function inPage<A, R>(
  frame: Frame,
  fn: (arg: A) => R | Promise<R>,
  arg?: A,
): Promise<R> {
  return frame.evaluate(
    `(() => { const __name = (f) => f; return (${fn.toString()})(${
      arg === undefined ? "" : JSON.stringify(arg)
    }); })()`,
  ) as Promise<R>;
}
