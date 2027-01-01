import { afterEach, expect, it, vi } from "vitest";
import { remember } from "./remember";

afterEach(() => vi.useRealTimers());

it("answers from memory, and renews an old answer behind the caller", async () => {
  vi.useFakeTimers();
  let count = 0;
  const get = remember(async (key) => `${key}${++count}`, { freshForMs: 1000 });
  expect(await get("a")).toBe("a1");
  expect(await get("a")).toBe("a1");
  vi.advanceTimersByTime(1000);
  expect(await get("a")).toBe("a1");
  await vi.advanceTimersByTimeAsync(0);
  expect(await get("a")).toBe("a2");
});

it("loads once for callers at the same time", async () => {
  const load = vi.fn(async () => 1);
  const get = remember(load, { freshForMs: 1000 });
  await Promise.all([get(), get(), get()]);
  expect(load).toHaveBeenCalledTimes(1);
});

it("doesn't keep an error, and drops the oldest answer when full", async () => {
  const load = vi.fn(async (key: string) => key);
  load.mockRejectedValueOnce(new Error("down"));
  const get = remember(load, { freshForMs: 1000, keep: 1 });
  await expect(get("a")).rejects.toThrow("down");
  await get("a");
  await get("b");
  await get("a");
  expect(load).toHaveBeenCalledTimes(4);
});
