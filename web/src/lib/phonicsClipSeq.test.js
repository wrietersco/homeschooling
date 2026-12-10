import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLIP_WATCHDOG_MS, playClipSequence } from "./phonicsClipSeq";

const units = [{ clip: "c" }, { clip: "a" }, { clip: "t" }];

// An audio double: `mode` decides whether it ends, errors or just hangs.
const makeAudio = (mode) => () => {
  const a = { pause: vi.fn() };
  a.play = () => {
    if (mode === "end") setTimeout(() => a.onended?.(), 100);
    if (mode === "reject") return Promise.reject(new Error("blocked"));
    return Promise.resolve();
  };
  return a;
};

describe("playClipSequence", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("plays every clip, then reports done (so the word is spoken)", async () => {
    const onDone = vi.fn();
    playClipSequence(units, { createAudio: makeAudio("end"), onDone });
    await vi.advanceTimersByTimeAsync(3000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("still finishes when no clip ever fires ended/error", async () => {
    const onDone = vi.fn();
    playClipSequence(units, { createAudio: makeAudio("hang"), onDone });
    await vi.advanceTimersByTimeAsync(CLIP_WATCHDOG_MS * 3 + 1000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("still finishes when play() is rejected or the constructor throws", async () => {
    const onDone = vi.fn();
    playClipSequence(units, { createAudio: makeAudio("reject"), onDone });
    const onDone2 = vi.fn();
    playClipSequence(units, { createAudio: () => { throw new Error("nope"); }, onDone: onDone2 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(onDone2).toHaveBeenCalledTimes(1);
  });

  it("cancel stops the chain without calling onDone", async () => {
    const onDone = vi.fn();
    const cancel = playClipSequence(units, { createAudio: makeAudio("hang"), onDone });
    cancel();
    await vi.advanceTimersByTimeAsync(20000);
    expect(onDone).not.toHaveBeenCalled();
  });
});
