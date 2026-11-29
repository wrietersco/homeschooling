import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onUtteranceDone } from "./useSpeech";

vi.mock("@/lib/firebase", () => ({ auth: { currentUser: null } }));
vi.mock("@/services/tts", () => ({ synthesizeSpeech: vi.fn() }));

describe("onUtteranceDone", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("reports the end once, even when both events fire", () => {
    const u = { text: "cat" };
    const done = vi.fn();
    onUtteranceDone(u, done);
    u.onend();
    u.onerror();
    vi.advanceTimersByTime(60_000);
    expect(done).toHaveBeenCalledOnce();
  });

  it("gives up waiting when the browser never reports the end", () => {
    const done = vi.fn();
    onUtteranceDone({ text: "cat" }, done);
    vi.advanceTimersByTime(4000);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(done).toHaveBeenCalledOnce();
  });
});
