// The help ladder in lesson mode and free play, and what gets logged.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTO_HELP_MS, usePhonicsCoach } from "./usePhonicsCoach";
import { SETTLE_MS } from "@/lib/phonicsCelebration";
import { soundIdForLetter } from "@/lib/phonicsData";
import { starterTargets } from "@/lib/phonicsTargets";

const ids = (text) => [...text].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));
const CAT = [{ word: "cat", picture: "🐱" }, { word: "said", picture: "💬" }];

let played;
let records;
let coach;
let childId;
beforeEach(() => {
  vi.useFakeTimers();
  played = [];
  records = [];
  childId = "c1";
  coach = usePhonicsCoach({
    play: (steps) => played.push(steps),
    record: (r) => records.push(r),
    getChildId: () => childId,
  });
});
afterEach(() => {
  coach.dispose();
  vi.useRealTimers();
});

const build = (text, key = 1) => coach.sync([{ key, ids: ids(text) }]);
const settle = () => vi.advanceTimersByTime(SETTLE_MS);
const words = () => played.at(-1).filter((s) => s.kind === "word").map((s) => s.text);
const rung = () => coach.card.value?.hint.rung;

describe("lesson mode", () => {
  beforeEach(() => coach.startLesson("kid", CAT));

  it("says the target when the lesson starts", () => {
    expect(words()).toEqual(["cat"]);
  });

  it("climbs 1 → 2 → 3 → 5, one rung per tap, and stays at the top", () => {
    build("ct");
    const seen = [];
    for (let i = 0; i < 5; i++) {
      coach.help(1);
      seen.push(rung());
    }
    expect(seen).toEqual([1, 2, 3, 5, 5]);
  });

  it("rung 1 replays the build then asks about the target", () => {
    build("ct");
    coach.help(1);
    expect(words()).toEqual(["You got 2 sounds!", "Does it sound like", "cat"]);
    expect(played.at(-1).filter((s) => s.kind === "sounds").length).toBeGreaterThan(0);
  });

  it("never writes the target before the last rung", () => {
    build("ct");
    for (let i = 0; i < 3; i++) {
      coach.help(1);
      expect(coach.card.value.hint.text.toLowerCase()).not.toContain("cat");
    }
  });

  it("praises a heart-word sound-alike first", () => {
    coach.nextWord();
    build("sed");
    coach.help(1);
    expect(coach.card.value.hint).toMatchObject({ id: "1.heart", visual: "heart" });
    expect(coach.card.value.hint.text).toMatch(/^Great sounding out!/);
    expect(words().slice(0, 2)).toEqual(["Great sounding out! This word has a tricky part.", "said"]);
  });

  it("offers the first clue by itself after a longer pause, only once", () => {
    build("ct");
    settle();
    expect(coach.card.value).toBeNull();
    vi.advanceTimersByTime(AUTO_HELP_MS - SETTLE_MS);
    expect(rung()).toBe(1);
    coach.closeCard();
    build("cot");
    vi.advanceTimersByTime(AUTO_HELP_MS * 2);
    expect(coach.card.value).toBeNull();
  });

  it("waits to be asked while the build is still short, or a block is held", () => {
    coach.nextWord(); // said: three sounds
    build("s");
    vi.advanceTimersByTime(AUTO_HELP_MS * 2);
    expect(coach.card.value).toBeNull();
    build("se");
    coach.hold();
    vi.advanceTimersByTime(AUTO_HELP_MS * 2);
    expect(coach.card.value).toBeNull();
    coach.release();
    vi.advanceTimersByTime(AUTO_HELP_MS);
    expect(rung()).toBe(1);
  });

  it("solves on the settled right word, closes help and stops offering it", () => {
    build("ct");
    coach.help(1);
    build("cat");
    settle();
    expect(coach.lesson.value.solved).toBe(true);
    expect(coach.card.value).toBeNull();
    expect(coach.canHelp(1)).toBe(false);
  });

  it("logs each settled attempt once, with its class and the rung reached", () => {
    build("ct");
    settle();
    coach.settleNow(1); // the speaker again: same build, no second record
    coach.help(1);
    coach.help(1);
    build("cat");
    settle();
    expect(records).toEqual([
      { childId: "kid", target: "cat", built: "ct", classification: "missing-vowel", rung: 0, solved: false },
      { childId: "kid", target: "cat", built: "cat", classification: "correct", rung: 2, solved: true },
    ]);
  });

  it("records the rung reached when a word is left unsolved", () => {
    build("ct");
    settle();
    coach.help(1);
    coach.nextWord();
    expect(records.at(-1)).toMatchObject({ built: "ct", rung: 1, solved: false });
    expect(records).toHaveLength(2);
  });

  it("starts the ladder afresh for the next word, wrapping round", () => {
    build("ct");
    coach.help(1);
    coach.nextWord();
    expect(coach.lesson.value).toMatchObject({ index: 1, rung: 0, solved: false });
    coach.nextWord();
    expect(coach.target.value.word).toBe("cat");
  });

  it("stopping returns to free play", () => {
    coach.stopLesson();
    expect(coach.lesson.value).toBeNull();
    expect(coach.target.value).toBeNull();
  });
});

describe("free play", () => {
  it("never helps with, or opens help on, a real word", () => {
    build("bad");
    vi.advanceTimersByTime(AUTO_HELP_MS * 2);
    expect(coach.canHelp(1)).toBe(false);
    coach.help(1);
    expect(coach.card.value).toBeNull();
    expect(played).toEqual([]);
  });

  it("never offers help by itself", () => {
    build("ct");
    vi.advanceTimersByTime(AUTO_HELP_MS * 3);
    expect(coach.card.value).toBeNull();
  });

  it("replays first, then offers up to three pictures", () => {
    build("ct");
    coach.help(1);
    expect(coach.card.value.hint.id).toBe("1.replay");
    expect(coach.card.value.assessment).toBeNull();
    coach.help(1);
    expect(rung()).toBe(4);
    const choices = coach.card.value.choices;
    expect(choices.length).toBeLessThanOrEqual(3);
    expect(choices.map((c) => c.word)).toContain("cat");
  });

  it("after a picture is picked, carries on 2 → 3 → 5 for that word", () => {
    build("ct");
    coach.help(1);
    coach.help(1);
    coach.choose("cat");
    expect(coach.card.value).toBeNull();
    expect(words()).toEqual(["cat"]);
    const seen = [];
    for (let i = 0; i < 3; i++) {
      coach.help(1);
      seen.push(rung());
    }
    expect(seen).toEqual([2, 3, 5]);
  });

  it("'something else' drops the guess and starts over", () => {
    build("ct");
    coach.help(1);
    coach.help(1);
    coach.somethingElse();
    expect(words()).toEqual(["Great building!"]);
    coach.help(1);
    expect(rung()).toBe(1);
  });

  it("just replays when there is no word to offer", () => {
    build("xqzv");
    coach.help(1);
    coach.help(1);
    expect(coach.card.value.hint.id).toBe("1.replay");
  });

  it("helps the unfinished part of a phrase", () => {
    build("cat dg");
    coach.help(1);
    coach.help(1);
    expect(coach.card.value.choices.map((c) => c.word)).toContain("dog");
  });

  it("logs words and inventions without judging them", () => {
    build("bad");
    settle();
    build("ct");
    settle();
    expect(records).toEqual([
      { childId: "c1", target: null, built: "bad", classification: "word", rung: 0, solved: false },
      { childId: "c1", target: null, built: "ct", classification: "invented", rung: 0, solved: false },
    ]);
  });

  it("logs a chosen word as the target and marks it solved", () => {
    build("ct");
    coach.help(1);
    coach.help(1);
    coach.choose("cat");
    build("cat");
    settle();
    expect(records.at(-1)).toMatchObject({ target: "cat", classification: "correct", rung: 4, solved: true });
    expect(coach.canHelp(1)).toBe(false);
  });

  it("ignores lone blocks and drops help for removed rows", () => {
    build("c");
    settle();
    expect(records).toEqual([]);
    build("ct");
    coach.help(1);
    coach.sync([]);
    expect(coach.card.value).toBeNull();
  });
});

describe("starter sets", () => {
  it("every starter word is a listed word with a picture", () => {
    for (const set of ["cvc", "digraphs", "magic-e", "heart"]) {
      for (const t of starterTargets(set)) expect(t.picture, t.word).toBeTruthy();
    }
  });
});
