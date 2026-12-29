import { describe, it, expect, vi, beforeEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const state = { isDemo: false };
const call = vi.fn(async (data) => ({ data }));
const httpsCallable = vi.fn(() => call);
vi.mock("firebase/functions", () => ({ httpsCallable: (...a) => httpsCallable(...a) }));
vi.mock("@/lib/firebase", () => ({ functions: "functions" }));
vi.mock("@/lib/demo", () => ({ get isDemo() { return state.isDemo; } }));

const { callable, DemoCallableError } = await import("./callable");

beforeEach(() => { state.isDemo = false; call.mockClear(); httpsCallable.mockClear(); });

describe("the one way to call a Cloud Function", () => {
  it("passes the call and its options through", async () => {
    await expect(callable("a")({ x: 1 })).resolves.toEqual({ data: { x: 1 } });
    expect(httpsCallable).toHaveBeenLastCalledWith("functions", "a");
    await callable("b", { timeout: 5 })({});
    expect(httpsCallable).toHaveBeenLastCalledWith("functions", "b", { timeout: 5 });
  });

  it("calls nothing in the demo", async () => {
    state.isDemo = true;
    await expect(callable("synthesizeSpeech")({})).rejects.toBeInstanceOf(DemoCallableError);
    expect(httpsCallable).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });

  it("cannot be bypassed: no other file imports firebase/functions", () => {
    const src = resolve(process.cwd(), "src");
    const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? files(join(dir, e.name)) : /\.(js|mjs|ts|vue)$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []);
    const importers = files(src)
      .filter((f) => /["'](firebase|@firebase)\/functions["']/.test(readFileSync(f, "utf8")))
      .map((f) => relative(src, f).split(sep).join("/"))
      .sort();
    expect(importers).toEqual(["lib/callable.js", "lib/firebase.js"]);
  });
});
