// Honest playback: what a child hears for a row, and the sequencer playing it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStepPlayer, playbackSteps } from "./phonicsPlayback";
import { HEART_WORD_LIST, WORDS, soundIdForLetter } from "./phonicsData";

// One A–Z block per letter, a space is the spacebar — exactly what the view does.
const row = (text) => [...text].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));
const spoken = (steps) => steps.filter((s) => s.kind === "word").map((s) => s.text);
const clips = (step) => step.units.map((u) => u.clip);

describe("playbackSteps: non-words are never spoken by a voice", () => {
  it.each(["ct", "dg", "frg", "stp", "jmp", "hnd", "kt", "nyt", "wuz", "sed", "fone", "qeen", "qit", "freend", "xq"])(
    "%s plays only its recorded sounds: slow, then blended",
    (built) => {
      const steps = playbackSteps(row(built));
      expect(spoken(steps)).toEqual([]);
      expect(steps.map((s) => s.pace)).toEqual(["slow", "blend"]);
      expect(clips(steps[1])).toEqual(clips(steps[0]));
    },
  );

  it("vowel-less builds are the letter sounds, nothing else", () => {
    expect(clips(playbackSteps(row("ct"))[0])).toEqual(["c", "t"]);
    expect(clips(playbackSteps(row("frg"))[0])).toEqual(["f", "r", "g"]);
  });

  it("a single sound is not blended with itself", () => {
    expect(playbackSteps(row("x")).map((s) => s.pace)).toEqual(["slow"]);
  });

  it("holds for every speaker, including read-everything", () => {
    expect(spoken(playbackSteps(row("frg dg"), { soundOut: false }))).toEqual([]);
  });

  it("only ever hands listed words to the voice", () => {
    const listed = new Set([...WORDS, ...HEART_WORD_LIST.map((h) => h.word)]);
    const built = "xq cat ct said sed teacher teachr queen qeen";
    for (const text of spoken(playbackSteps(row(built)))) expect(listed.has(text), text).toBe(true);
  });
});

describe("playbackSteps: words", () => {
  it("a decodable word is sounded out, then said", () => {
    const steps = playbackSteps(row("cat"));
    expect(steps.map((s) => s.kind)).toEqual(["sounds", "word"]);
    expect(steps[1]).toMatchObject({ text: "cat", tileIdxs: [0, 1, 2] });
  });

  it("a heart word is only said whole", () => {
    expect(playbackSteps(row("said"))).toEqual([{ kind: "word", text: "said", tileIdxs: [0, 1, 2, 3] }]);
  });

  it("each part of a phrase is treated on its own", () => {
    const steps = playbackSteps(row("ct said"));
    expect(steps.map((s) => s.pace || s.text)).toEqual(["slow", "blend", "said"]);
    expect(steps[2].tileIdxs).toEqual([3, 4, 5, 6]);
  });

  it("read-everything skips sounding out real words", () => {
    expect(playbackSteps(row("cat sat"), { soundOut: false }).map((s) => s.text)).toEqual(["cat", "sat"]);
  });

  it("an empty or all-space row has nothing to play", () => {
    expect(playbackSteps([])).toEqual([]);
    expect(playbackSteps(row("  "))).toEqual([]);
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
      sayWord: (text, done) => {
        log.push(`say ${text}`);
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

  it("plays the slow pass, then the same clips quicker", () => {
    player.play(playbackSteps(row("ct")));
    for (let i = 0; i < 4; i++) finish();
    expect(log).toEqual(["c@1", "t@1", "c@1.2", "t@1.2"]);
  });

  it("says the word after its sounds", () => {
    player.play(playbackSteps(row("at")));
    finish();
    finish();
    expect(log).toEqual(["a@1", "t@1", "say at"]);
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
