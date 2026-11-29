// The help ladder's order, templates, target lists and the batched log.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assessAttempt } from "./phonicsAttempt";
import { SOUND_BY_ID } from "./phonicsData";
import { hintFor, ladderFor, nextRung, playerSteps } from "./phonicsHelp";
import { createAttemptLog } from "./phonicsLog";
import { ALL_SENTENCES } from "./phonicsSentences";
import { PERSONAS } from "./phonicsPersonas.fixture";
import { MAX_LIST_WORDS, normalizeTargets, targetProblem } from "./phonicsTargets";

describe("ladder order", () => {
  it("climbs least to most, without rung 4 in a lesson", () => {
    expect(ladderFor({ lesson: true })).toEqual([1, 2, 3, 5]);
    expect(ladderFor()).toEqual([1, 4]);
    expect(ladderFor({ chosen: true })).toEqual([1, 4, 2, 3, 5]);
  });

  it("moves one rung at a time and stops at the top", () => {
    expect(nextRung(0, { lesson: true })).toBe(1);
    expect(nextRung(3, { lesson: true })).toBe(5);
    expect(nextRung(5, { lesson: true })).toBe(5);
    expect(nextRung(4, { chosen: true })).toBe(2);
    expect(nextRung(4, {})).toBe(4);
  });
});

describe("hint templates", () => {
  const wrong = Object.values(PERSONAS).flat().filter(([t, b]) => t !== b);

  it.each(wrong)("%s built as %s: rungs 1–3 never spell the target, and only use real sound clips", (target, built) => {
    const assessment = assessAttempt(built, target);
    for (const rung of [1, 2, 3]) {
      const hint = hintFor(rung, assessment);
      expect(hint.text.length).toBeGreaterThan(0);
      expect(hint.text.split(/\W+/).map((w) => w.toLowerCase()).includes(target) && !["on", "was", "left"].includes(target)).toBe(false);
      for (const step of hint.play.filter((p) => p.kind === "sound")) expect(SOUND_BY_ID[step.clip], step.clip).toBeTruthy();
    }
  });

  it("speaks only sentences from the fixed set, or the target", () => {
    const known = new Set(ALL_SENTENCES);
    const builds = [...Object.values(PERSONAS).flat(), ["said", "sad"], ["cat", "zzv"], ["cat", "cats"], ["cake", "cka"]];
    for (const [target, built] of builds) {
      for (const rung of [1, 2, 3, 4, 5]) {
        for (const p of hintFor(rung, assessAttempt(built, target)).play) {
          if (p.kind === "say") expect(known.has(p.text), p.text).toBe(true);
        }
      }
    }
    expect(known.has(hintFor(1).play[0].text)).toBe(true);
  });

  it("points at a heart word's tricky letters and sounds both spellings", () => {
    const hint = hintFor(3, assessAttempt("sed", "said"));
    expect(hint.visual).toBe("spelling");
    expect(hint.compare.heart).toBe(true);
    expect(hint.compare.word).toEqual([{ text: "s", mark: false }, { text: "ai", mark: true }, { text: "d", mark: false }]);
    expect(hint.play.filter((p) => p.kind === "sound").map((p) => p.clip)).toEqual(["e", "e"]);
    expect(hintFor(3, assessAttempt("sad", "said")).compare.heart).toBe(true);
  });

  it("highlights the special spelling of a sound-alike", () => {
    const hint = hintFor(3, assessAttempt("nite", "night"));
    expect(hint.compare).toMatchObject({ heart: false });
    expect(hint.compare.word.find((p) => p.mark).text).toBe("igh");
  });

  it("contrasts the child's vowel with the word's", () => {
    const hint = hintFor(3, assessAttempt("bad", "bed"));
    expect(hint.visual).toBe("contrast");
    expect(hint.play.filter((p) => p.kind === "sound").map((p) => p.clip)).toEqual(["a", "e"]);
  });

  it("mentions the magic e when it is what's missing", () => {
    expect(hintFor(3, assessAttempt("bik", "bike")).text).toMatch(/magic e/i);
    expect(hintFor(3, assessAttempt("bad", "bed")).text).not.toMatch(/magic e/i);
  });

  it("uses the bed picture for b/d, and the vowel friend for a missing vowel", () => {
    expect(hintFor(3, assessAttempt("bog", "dog")).visual).toBe("bd");
    const vowel = hintFor(3, assessAttempt("ct", "cat"));
    expect(vowel.text).toBe("Every word needs a vowel friend!");
    expect(vowel.focus).toBe(1);
  });

  it("counts the sounds and the ones found", () => {
    const hint = hintFor(2, assessAttempt("ct", "cat"));
    expect(hint.text).toBe("This word has 3 sounds. You found 2!");
    expect(hint.play.map((p) => p.text ?? p.kind)).toEqual(["This word has 3 sounds.", "You found 2!", "target"]);
  });

  it("turns a script into player steps", () => {
    const steps = playerSteps([{ kind: "built" }, { kind: "say", text: "Listen" }, { kind: "target" }, { kind: "sound", clip: "a" }], {
      ids: ["c", "t"], target: "cat", owner: 7,
    });
    expect(steps.map((s) => s.text ?? s.pace)).toEqual(["slow", "blend", "Listen", "cat", "slow"]);
    expect(steps[0].owner).toBe(7);
  });
});

describe("parent word lists", () => {
  it("accepts listed words only, once each", () => {
    expect(targetProblem("cat")).toBe("");
    expect(targetProblem("Said ")).toBe("");
    expect(targetProblem("zorp")).toMatch(/word list/);
    expect(targetProblem("cat", [{ word: "cat" }])).toMatch(/already/);
    expect(targetProblem("")).toBeTruthy();
  });

  it("cleans stored data and fills in pictures", () => {
    expect(normalizeTargets([{ word: "CAT" }, "dog", { word: "zorp" }, { word: "sun", picture: "🌞" }, null])).toEqual([
      { word: "cat", picture: "🐱" }, { word: "dog", picture: "🐶" }, { word: "sun", picture: "🌞" },
    ]);
    expect(normalizeTargets("nonsense")).toEqual([]);
  });

  it("caps the length", () => {
    const many = Array.from({ length: MAX_LIST_WORDS }, (_, i) => ({ word: `x${i}` }));
    expect(targetProblem("cat", many)).toMatch(/up to/);
  });
});

describe("createAttemptLog", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const entry = { childId: "c", target: null, built: "ct", classification: "invented" };

  it("batches by size and by time", async () => {
    const write = vi.fn();
    const log = createAttemptLog({ write, size: 3, waitMs: 1000, now: () => 5 });
    log.add(entry);
    log.add(entry);
    await vi.advanceTimersByTimeAsync(999);
    expect(write).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(write.mock.calls[0][0]).toHaveLength(2);
    for (let i = 0; i < 3; i++) log.add(entry);
    await vi.advanceTimersByTimeAsync(0);
    expect(write.mock.calls[1][0][0]).toEqual({ ...entry, rung: 0, solved: false, at: 5 });
  });

  it("keeps records compact, skips unknown players, and survives failures", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const write = vi.fn(() => Promise.reject(new Error("offline")));
    const log = createAttemptLog({ write });
    log.add({ ...entry, childId: "" });
    log.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(write).not.toHaveBeenCalled();
    log.add({ ...entry, built: "x".repeat(40), name: "Hadi" });
    log.flush();
    await vi.advanceTimersByTimeAsync(0);
    const [record] = write.mock.calls[0][0];
    expect(record.built).toHaveLength(24);
    expect(record).not.toHaveProperty("name");
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
