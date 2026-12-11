// What a child hears for a row, and the sequencer playing it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStepPlayer, honestSteps, playbackSteps } from "./phonicsPlayback";
import { soundIdForLetter } from "./phonicsData";
import { loadLexicon } from "./phonicsLexicon";

// One A–Z block per letter, a space is the spacebar — exactly what the view does.
const row = (text) => [...text].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));
const words = (steps) => steps.filter((s) => s.kind === "word").map((s) => `${s.text}${s.slow ? "~" : ""}`);
const clips = (step) => step.units.map((u) => u.clip);

describe("playbackSteps: every row is sounded out, then said twice", () => {
  it("a decodable word: sounds, the word, the word slowly", () => {
    const steps = playbackSteps(row("cat"));
    expect(steps.map((s) => s.kind)).toEqual(["sounds", "word", "word"]);
    expect(steps[1]).toMatchObject({ text: "cat", tileIdxs: [0, 1, 2], slow: false });
    expect(steps[2]).toMatchObject({ text: "cat", slow: true });
  });

  it.each(["ct", "dg", "frg", "stp", "wuz", "sed", "fone", "qeen", "freend", "xq"])(
    "the non-word %s is read exactly as built (never a corrected word)",
    (built) => {
      const steps = playbackSteps(row(built));
      expect(steps[0].kind).toBe("sounds");
      expect(words(steps)).toEqual([built, `${built}~`]);
    },
  );

  it("the recorded sounds stay a single slow pass — a voice never says the letters", () => {
    const steps = playbackSteps(row("ct"));
    expect(steps.filter((s) => s.kind === "sounds").map((s) => s.pace)).toEqual(["slow"]);
    expect(clips(steps[0])).toEqual(["c", "t"]);
  });

  it("a heart word is said whole (no letter sounds), normal then slow", () => {
    expect(playbackSteps(row("said"))).toEqual([
      { kind: "word", text: "said", tileIdxs: [0, 1, 2, 3], slow: false },
      { kind: "word", text: "said", tileIdxs: [0, 1, 2, 3], slow: true },
    ]);
  });

  it("each part of a phrase is treated on its own", () => {
    const steps = playbackSteps(row("ct said"));
    expect(words(steps)).toEqual(["ct", "ct~", "said", "said~"]);
    expect(steps.find((s) => s.text === "said").tileIdxs).toEqual([3, 4, 5, 6]);
  });

  it("a single letter only plays its sound (a voice would say its name)", () => {
    expect(playbackSteps(row("x")).map((s) => s.kind)).toEqual(["sounds"]);
  });

  it("rows that spell a rude word are never spoken, only sounded", () => {
    for (const w of ["sex", "damn", "shit", "beer", "kills"]) {
      expect(words(playbackSteps(row(w))), w).toEqual([]);
    }
    expect(words(playbackSteps(row("cat damn dog")))).toEqual(["cat", "cat~", "dog", "dog~"]);
  });

  it("read-everything says each part once, no sounds, no slow repeat", () => {
    expect(playbackSteps(row("cat ct sat"), { soundOut: false }).map((s) => s.text)).toEqual(["cat", "ct", "sat"]);
  });

  it("an empty or all-space row has nothing to play", () => {
    expect(playbackSteps([])).toEqual([]);
    expect(playbackSteps(row("  "))).toEqual([]);
  });

  it("words beyond the curated lists (cane+s) are spoken as themselves", async () => {
    await loadLexicon();
    expect(words(playbackSteps(row("canes")))).toEqual(["canes", "canes~"]);
    expect(words(playbackSteps(row("fate")))).toEqual(["fate", "fate~"]);
  });
});

describe("honestSteps (the help ladder): non-words never reach a voice", () => {
  it("a non-word plays only its sounds: slow, then blended", () => {
    const steps = honestSteps(row("ct"));
    expect(steps.map((s) => s.pace)).toEqual(["slow", "blend"]);
    expect(words(steps)).toEqual([]);
    expect(clips(steps[1])).toEqual(clips(steps[0]));
  });

  it("a decodable word is sounded out, then said; a heart word only said", () => {
    expect(honestSteps(row("cat")).map((s) => s.kind)).toEqual(["sounds", "word"]);
    expect(honestSteps(row("said")).map((s) => s.kind)).toEqual(["word"]);
  });
});

describe("createStepPlayer", () => {
  let log;
  let ends;
  let player;
  beforeEach(() => {
    vi.useFakeTimers();
    log = [];
    ends = [];
    player = createStepPlayer({
      playClip: (clip, { rate }, done) => {
        log.push(`${clip}@${rate}`);
        ends.push(done);
        return () => log.push(`cancel ${clip}`);
      },
      sayWord: (text, done, { slow } = {}) => {
        log.push(`say ${text} ${slow}`);
        ends.push(done);
      },
    });
  });
  afterEach(() => vi.useRealTimers());

  // Finish whatever is sounding and let the following pause elapse.
  const finish = () => {
    ends.shift()();
    vi.runAllTimers();
  };

  it("plays the slow pass, then the same clips quicker (honest playback)", () => {
    player.play(honestSteps(row("ct")));
    for (let i = 0; i < 4; i++) finish();
    expect(log).toEqual(["c@1", "t@1", "c@1.2", "t@1.2"]);
  });

  it("says the word after its sounds, then again slowly", () => {
    player.play(playbackSteps(row("at")));
    for (let i = 0; i < 4; i++) finish();
    expect(log).toEqual(["a@1", "t@1", "say at false", "say at true"]);
  });

  it("cancels the clip and ignores its late end event", () => {
    player.play(playbackSteps(row("ct")));
    const late = ends[0];
    player.stop();
    late();
    vi.runAllTimers();
    expect(log).toEqual(["c@1", "cancel c"]);
  });

  it("advances once even if an end event fires twice", () => {
    player.play(playbackSteps(row("cat")));
    const done = ends[0];
    done();
    done();
    vi.runAllTimers();
    expect(log).toEqual(["c@1", "a@1"]);
  });
});
