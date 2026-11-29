// The voice buddy's tools: what they accept, how far they go, and what they
// never give away.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HINT_GAP_MS, createPhonicsBuddy, normalizeSpokenWord, spellsAloud } from "./phonicsBuddyTools";
import { AUTO_HELP_MS, usePhonicsCoach } from "@/composables/usePhonicsCoach";
import { SETTLE_MS } from "./phonicsCelebration";
import { soundIdForLetter } from "./phonicsData";

const ids = (text) => [...text].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));

let coach;
let buddy;
let played;
let records;
let cheers;
let events;
beforeEach(() => {
  vi.useFakeTimers();
  played = [];
  records = [];
  cheers = [];
  events = [];
  coach = usePhonicsCoach({ play: (s) => played.push(s), record: (r) => records.push(r), getChildId: () => "kid" });
  buddy = createPhonicsBuddy({ coach, childId: () => "kid", cheer: (w) => cheers.push(w) });
  coach.listen((e) => events.push(e));
});
afterEach(() => {
  coach.dispose();
  vi.useRealTimers();
});

const build = (text, key = 1) => coach.sync([{ key, ids: ids(text) }]);
const call = (name, args) => buddy.handle(name, args);
const settle = () => vi.advanceTimersByTime(SETTLE_MS);
// Everything the model was told, as one string, minus the child's own letters.
const toldModel = (...results) => JSON.stringify(results.map((r) => ({ ...r, rows: r.rows?.map((x) => ({ ...x, letters: "" })) })));

describe("set_target_word", () => {
  it.each([["Cat", "cat"], [" cat! ", "cat"], ["I'm making cat.", "cat"], ["SAID", "said"]])("normalises %s", (raw, word) => {
    expect(normalizeSpokenWord(raw)).toBe(word);
  });

  it("starts a one-word lesson: picture and voice, as Spell a word does", async () => {
    const result = await call("set_target_word", { word: "Cat." });
    expect(result.started).toBe(true);
    expect(coach.lesson.value).toMatchObject({ childId: "kid", voice: true, rung: 0 });
    expect(coach.target.value).toEqual({ word: "cat", picture: "🐱" });
    expect(played.at(-1)).toMatchObject([{ kind: "word", text: "cat" }]);
  });

  it.each(["zorp", "", "ct", "a", "rm -rf", "playing nothing zzz"])("refuses %j and sets no target", async (word) => {
    const result = await call("set_target_word", { word });
    expect(result.started).toBe(false);
    expect(coach.lesson.value).toBeNull();
    expect(played).toEqual([]);
  });

  it("survives a missing argument", async () => {
    expect((await call("set_target_word")).started).toBe(false);
  });

  it("keeps the blocks and notices a word already built", async () => {
    build("cat");
    const result = await call("set_target_word", { word: "cat" });
    expect(coach.lesson.value.solved).toBe(true);
    expect(result.solved).toBe(true);
  });

  it("naming the same word again changes nothing", async () => {
    await call("set_target_word", { word: "cat" });
    build("ct");
    await call("give_hint");
    await call("set_target_word", { word: "cat" });
    expect(coach.lesson.value.rung).toBe(1);
  });

  it("asks again when the transcript names another word than the model", async () => {
    buddy.childSpoke("I'm making said.");
    const first = await call("set_target_word", { word: "shed" });
    expect(first.started).toBe(false);
    expect(first.note).toMatch(/say their word once more/);
    expect(first.note).not.toMatch(/said|shed/);
    expect(coach.lesson.value).toBeNull();
    buddy.childSpoke("Said.");
    expect((await call("set_target_word", { word: "said" })).started).toBe(true);
  });

  it("takes the model's word the second time, or when the transcript names none", async () => {
    buddy.childSpoke("I'm making that."); // a vague word is not held against it
    expect((await call("set_target_word", { word: "cat" })).started).toBe(true);
    coach.stopLesson();
    buddy.childSpoke("I'm making hat.");
    expect((await call("set_target_word", { word: "cat" })).started).toBe(false);
    expect((await call("set_target_word", { word: "cat" })).started).toBe(true);
    coach.stopLesson();
    buddy.childSpoke("mmm a doggy one");
    expect((await call("set_target_word", { word: "dog" })).started).toBe(true);
  });

  it("logs attempts exactly like a typed lesson", async () => {
    await call("set_target_word", { word: "cat" });
    build("ct");
    settle();
    expect(records).toEqual([{ childId: "kid", target: "cat", built: "ct", classification: "missing-vowel", rung: 0, solved: false }]);
  });
});

describe("get_board", () => {
  it("reads free play without judging", async () => {
    coach.sync([{ key: 1, ids: ids("bad") }, { key: 2, ids: ids("ct") }]);
    expect(await call("get_board")).toEqual({
      chosenWord: false,
      rows: [
        { row: 1, letters: "bad", realWord: true, latest: false },
        { row: 2, letters: "ct", realWord: false, latest: true },
      ],
    });
  });

  it("adds how a lesson build is going, without any letter of the answer", async () => {
    await call("set_target_word", { word: "cat" });
    build("ct");
    const board = await call("get_board");
    expect(board.rows).toEqual([
      { row: 1, letters: "ct", realWord: false, latest: true, result: "missing-vowel", soundsRight: 2, soundsInWord: 3 },
    ]);
    expect(toldModel(board)).not.toMatch(/cat/);
  });

  it("is read-only", async () => {
    build("ct");
    await call("get_board");
    expect(coach.card.value).toBeNull();
    expect(played).toEqual([]);
  });
});

describe("give_hint", () => {
  beforeEach(async () => {
    await call("set_target_word", { word: "cat" });
    build("ct");
  });
  const speakThenAsk = async () => {
    vi.advanceTimersByTime(HINT_GAP_MS);
    buddy.childSpoke();
    return call("give_hint");
  };

  it("climbs exactly one rung per call, never skipping", async () => {
    const seen = [];
    for (let i = 0; i < 5; i++) {
      await speakThenAsk();
      seen.push(coach.lesson.value.rung);
    }
    expect(seen).toEqual([1, 2, 3, 5, 5]);
  });

  it("ignores a second call until the child does something", async () => {
    expect((await call("give_hint")).given).toBe(true);
    expect((await call("give_hint")).given).toBe(false);
    expect((await call("give_hint")).given).toBe(false);
    expect(coach.lesson.value.rung).toBe(1);
  });

  it("is not re-armed by the late transcript of the request that got the clue", async () => {
    await call("give_hint");
    vi.advanceTimersByTime(500);
    buddy.childSpoke();
    expect((await call("give_hint")).given).toBe(false);
    expect(coach.lesson.value.rung).toBe(1);
  });

  it("reveals nothing before the last rung", async () => {
    const results = [];
    for (let i = 0; i < 3; i++) results.push(await speakThenAsk());
    results.push(await call("get_board"), await call("celebrate"), await call("set_target_word", { word: "cat" }));
    for (const r of results) {
      expect(toldModel(r), JSON.stringify(r)).not.toMatch(/\bcat\b|"c", ?"a", ?"t"/);
      expect(r.answerShown ?? false).toBe(false);
    }
    expect((await speakThenAsk()).answerShown).toBe(true);
  });

  it("has no tool that returns the target's letters", async () => {
    expect(await call("get_target")).toBeUndefined();
    expect(await call("spell_word", { word: "cat" })).toBeUndefined();
    expect(await call("toString")).toBeUndefined();
  });

  it("gives nothing for a real word in free play", async () => {
    coach.stopLesson();
    build("bad");
    const result = await call("give_hint");
    expect(result.given).toBe(false);
    expect(coach.card.value).toBeNull();
  });

  it("never names the free-play picture choices", async () => {
    coach.stopLesson();
    build("dg");
    await call("give_hint");
    const choices = await speakThenAsk();
    expect(coach.card.value.choices.length).toBeGreaterThan(0);
    expect(toldModel(choices)).not.toMatch(/dog|dig|dug/);
  });
});

describe("celebrate", () => {
  it("refuses until the chosen word is spelled", async () => {
    expect((await call("celebrate")).celebrated).toBe(false);
    await call("set_target_word", { word: "cat" });
    build("ct");
    settle();
    expect((await call("celebrate")).celebrated).toBe(false);
    expect(cheers).toEqual([]);
  });

  it("cheers a solved word once, whether the app or the buddy gets there first", async () => {
    await call("set_target_word", { word: "cat" });
    build("cat");
    settle();
    expect(buddy.noteFor(events.find((e) => e.type === "solved"))).toMatch(/SOLVED/);
    await call("celebrate");
    await call("celebrate");
    expect(cheers).toEqual(["cat"]);
  });
});

describe("notes to the buddy", () => {
  const pause = (key = 1) => {
    vi.advanceTimersByTime(AUTO_HELP_MS);
    return buddy.noteFor({ type: "pause", key });
  };

  it("lets it ask what the child is making once per row", () => {
    build("ct");
    expect(pause()).toMatch(/may ask once "What word are you making\?"/);
    build("ctt");
    expect(pause()).toBe("");
    coach.sync([{ key: 1, ids: ids("ctt") }, { key: 2, ids: ids("bad") }]);
    expect(pause(2)).toMatch(/real word; never call it wrong/);
  });

  it.each(["I'm just playing.", "Nothing!", "no word"])("stops asking once the child says %j", async (said) => {
    buddy.childSpoke(said);
    build("bad");
    expect(pause()).toBe("");
    await call("set_target_word", { word: "cat" });
    build("ct");
    expect(pause()).toContain("sounds are right");
  });

  it("takes \"nothing\" as just playing, not as a word to spell", async () => {
    expect((await call("set_target_word", { word: "nothing" })).started).toBe(false);
    expect(coach.lesson.value).toBeNull();
    build("ct");
    expect(pause()).toBe("");
  });

  it("says nothing about a lone block", () => {
    build("c");
    expect(pause()).toBe("");
  });

  it("in a lesson reports each new build once, with the sounds got and not the word", async () => {
    await call("set_target_word", { word: "cat" });
    build("ct");
    const note = pause();
    expect(note).toContain("2 of 3 sounds are right");
    expect(note).not.toMatch(/\bcat\b/);
    expect(pause()).toBe("");
  });

  it("takes over the first clue: the game no longer offers it by itself", async () => {
    await call("set_target_word", { word: "cat" });
    build("ct");
    vi.advanceTimersByTime(AUTO_HELP_MS * 2);
    expect(coach.card.value).toBeNull();
    expect(events.some((e) => e.type === "pause")).toBe(true);
  });

  it("gets the game's own first clue back when the buddy leaves", async () => {
    const alone = usePhonicsCoach({ play: () => {}, record: () => {}, getChildId: () => "kid" });
    const unlisten = alone.listen(() => {});
    unlisten();
    alone.startLesson("kid", [{ word: "cat", picture: "" }]);
    alone.sync([{ key: 1, ids: ids("ct") }]);
    vi.advanceTimersByTime(AUTO_HELP_MS);
    expect(alone.card.value.hint.rung).toBe(1);
    alone.dispose();
  });
});

describe("spelling aloud", () => {
  it.each(["c, a, t", "It's C-A-T!", "c a t", "c... a... t."])("catches %j", (said) => {
    expect(spellsAloud(said, "cat")).toBe(true);
  });

  it.each(["Great sounds!", "cat", "a cat sat", "I can't wait"])("ignores %j", (said) => {
    expect(spellsAloud(said, "cat")).toBe(false);
  });

  it("silences only before the last rung, and only in a lesson", async () => {
    expect(buddy.shouldSilence("c a t")).toBe(false);
    await call("set_target_word", { word: "cat" });
    build("ct");
    expect(buddy.shouldSilence("It is c, a, t")).toBe(true);
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(HINT_GAP_MS);
      buddy.childSpoke();
      await call("give_hint");
    }
    expect(buddy.shouldSilence("c, a, t")).toBe(false);
  });
});
