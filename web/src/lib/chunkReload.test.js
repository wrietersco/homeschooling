import { describe, it, expect, vi } from "vitest";
import { createRouter, createMemoryHistory } from "vue-router";
import { installChunkReload, RELOAD_GUARD_MS } from "./chunkReload";

function setup(message, store = new Map()) {
  const win = {
    location: { assign: vi.fn() },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: { template: "<div />" } },
      { path: "/planner", component: () => Promise.reject(new TypeError(message)) },
    ],
  });
  installChunkReload(router, win);
  const go = () => router.push("/planner?week=2").catch(() => {});
  return { win, go, store };
}

const STALE = "Failed to fetch dynamically imported module: https://app.test/assets/PlannerView-abc.js";

describe("installChunkReload", () => {
  it.each([
    STALE,
    "error loading dynamically imported module",
    "Importing a module script failed.",
    "Unable to preload CSS for /assets/x.css",
  ])("fully loads the target page on %j", async (message) => {
    const { win, go } = setup(message);
    await go();
    expect(win.location.assign).toHaveBeenCalledWith("/planner?week=2");
  });

  it("does not loop, but tries again later", async () => {
    const { win, go } = setup(STALE);
    vi.useFakeTimers();
    await go();
    await go();
    expect(win.location.assign).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RELOAD_GUARD_MS + 1);
    await go();
    expect(win.location.assign).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("leaves other errors alone", async () => {
    const { win, go } = setup("boom");
    await go();
    expect(win.location.assign).not.toHaveBeenCalled();
  });

  it("does nothing when it cannot remember that it reloaded", async () => {
    const broken = { get: () => { throw new Error("blocked"); }, set: () => {} };
    const { win, go } = setup(STALE, broken);
    await go();
    expect(win.location.assign).not.toHaveBeenCalled();
  });
});
