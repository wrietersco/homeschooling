// Only finished words are celebrated.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SETTLE_MS, createSettleCelebrator } from "./phonicsCelebration";
import { analyseRow } from "./phonicsRules";
import { soundIdForLetter } from "./phonicsData";

const row = (text, key = 1) => {
  const ids = [...text].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));
  return { key, signature: ids.join(" "), words: analyseRow(ids).map((s) => s.word).filter(Boolean) };
};

describe("createSettleCelebrator", () => {
  let fired;
  let c;
  beforeEach(() => {
    vi.useFakeTimers();
    fired = [];
    c = createSettleCelebrator({ onCelebrate: (key, e) => fired.push({ key, ...e }) });
  });
  afterEach(() => vi.useRealTimers());

  const build = (word, pauseMs, from = 2) => {
    for (let n = from; n <= word.length; n++) {
      c.sync([row(word.slice(0, n))]);
      vi.advanceTimersByTime(pauseMs);
    }
  };

  it("waits between 1.5 and 2 seconds", () => {
    expect(SETTLE_MS).toBeGreaterThanOrEqual(1500);
    expect(SETTLE_MS).toBeLessThanOrEqual(2000);
  });

  it("celebrates teacher, not the tea and teach passed on the way", () => {
    build("teacher", 800);
    expect(fired).toEqual([]);
    vi.advanceTimersByTime(SETTLE_MS);
    expect(fired).toEqual([{ key: 1, words: ["teacher"], newWords: ["teacher"] }]);
  });

  it("does not fire while a block is in the child's hand", () => {
    c.sync([row("tea")]);
    c.hold();
    vi.advanceTimersByTime(SETTLE_MS * 5);
    expect(fired).toEqual([]);
    c.release();
    c.sync([row("teac")]);
    vi.advanceTimersByTime(SETTLE_MS * 2);
    expect(fired).toEqual([]);
  });

  it("resumes the wait when the block is put back without changing the row", () => {
    c.sync([row("cat")]);
    c.hold();
    c.release();
    vi.advanceTimersByTime(SETTLE_MS);
    expect(fired).toHaveLength(1);
  });

  it("never celebrates a non-word", () => {
    c.sync([row("qeen")]);
    vi.advanceTimersByTime(SETTLE_MS);
    c.now(1);
    expect(fired).toEqual([]);
  });

  it("celebrates at once from the speaker, and not again on settling", () => {
    c.sync([row("cat")]);
    c.now(1);
    vi.advanceTimersByTime(SETTLE_MS * 2);
    expect(fired).toHaveLength(1);
  });

  it("a repeat speaker press replays the party without scoring again", () => {
    c.sync([row("said")]);
    vi.advanceTimersByTime(SETTLE_MS);
    c.now(1);
    expect(fired.map((f) => f.newWords)).toEqual([["said"], []]);
  });

  it("credits only the new words of a growing phrase", () => {
    c.sync([row("cat")]);
    vi.advanceTimersByTime(SETTLE_MS);
    c.sync([row("cat sa")]);
    vi.advanceTimersByTime(SETTLE_MS);
    c.sync([row("cat sat")]);
    vi.advanceTimersByTime(SETTLE_MS);
    expect(fired.map((f) => f.newWords)).toEqual([["cat"], ["sat"]]);
  });

  it("forgets removed rows", () => {
    c.sync([row("cat")]);
    c.sync([]);
    vi.advanceTimersByTime(SETTLE_MS);
    expect(fired).toEqual([]);
  });

  it("times rows independently", () => {
    c.sync([row("cat", 1)]);
    vi.advanceTimersByTime(1000);
    c.sync([row("cat", 1), row("dog", 2)]);
    vi.advanceTimersByTime(SETTLE_MS - 1000);
    expect(fired.map((f) => f.key)).toEqual([1]);
    vi.advanceTimersByTime(1000);
    expect(fired.map((f) => f.key)).toEqual([1, 2]);
  });
});
