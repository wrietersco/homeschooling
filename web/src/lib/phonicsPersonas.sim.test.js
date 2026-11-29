// Persona simulation for the Phonics Playground ("Sound Splash"): what do five
// kinds of speller HEAR and SEE for correct and incorrect builds?
//
// Findings and the before/after comparison: docs/phonics-persona-sim-2026-11.md.
// The records follow the view: one A–Z block per letter, every snap plays the
// row (lib/phonicsPlayback.js) and the celebration waits for the row to settle
// (lib/phonicsCelebration.js).
//
//   npx vitest run src/lib/phonicsPersonas.sim.test.js
//   PHONICS_SIM_OUT=sim.json npx vitest run …   → also dumps every record
import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { HEART_WORDS, SOUND_BY_ID, WORDS, soundIdForLetter } from "./phonicsData";
import { SETTLE_MS, createSettleCelebrator } from "./phonicsCelebration";
import { playbackSteps } from "./phonicsPlayback";
import { analyseRow } from "./phonicsRules";

const isListed = (word) => WORDS.has(word) || HEART_WORDS.has(word);
// One entry per block dragged; a space in `built` is the spacebar.
const idsForLetters = (built) => [...built].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));

// One snap of a row: what is heard.
function playRow(ids) {
  const steps = playbackSteps(ids);
  return {
    heard: steps.map((s) =>
      s.kind === "word" ? `say "${s.text}"` : `${s.pace}: ${s.units.map((u) => u.clip).join("-")}`),
    // Everything handed to a speech voice (clip or TTS), in order.
    spoken: steps.filter((s) => s.kind === "word").map((s) => s.text),
    heart: analyseRow(ids).some((s) => s.heart),
  };
}

// A child building left to right without stopping for more than `pauseMs`
// between blocks, then looking at the finished row.
export function simulate(target, built, { pauseMs = 1000 } = {}) {
  vi.useFakeTimers();
  const celebrations = [];
  const celebrator = createSettleCelebrator({
    onCelebrate: (_, { words }) => celebrations.push(words.join(" ")),
  });
  const ids = idsForLetters(built);
  const snaps = [];
  for (let n = 1; n <= ids.length; n++) {
    const part = ids.slice(0, n);
    if (n > 1 && part[n - 1] !== "space") snaps.push(playRow(part));
    celebrator.hold(); // next block in hand…
    celebrator.release();
    celebrator.sync([{ key: 1, signature: part.join(" "), words: analyseRow(part).map((s) => s.word).filter(Boolean) }]);
    if (n < ids.length) vi.advanceTimersByTime(pauseMs);
  }
  const onTheWay = celebrations.length;
  vi.advanceTimersByTime(SETTLE_MS);
  celebrator.dispose();
  vi.useRealTimers();
  const shown = ids.map((i) => SOUND_BY_ID[i].letters).join("");
  return {
    target,
    built,
    shown,
    correct: built === target,
    ...playRow(ids),
    celebrated: celebrations.length > onTheWay,
    celebratedOnTheWay: celebrations.slice(0, onTheWay),
    everSpoken: snaps.flatMap((s) => s.spoken),
  };
}

// [target, built] pairs. built === target is a correct attempt.
export const PERSONAS = {
  phonetic: [
    ["said", "sed"], ["said", "said"], ["was", "wuz"], ["was", "was"],
    ["friend", "frend"], ["friend", "friend"], ["some", "sum"], ["some", "some"],
    ["because", "becoz"], ["because", "because"], ["night", "nite"], ["night", "night"],
    ["phone", "fone"], ["phone", "phone"],
  ],
  vowelConfuser: [
    ["bed", "bad"], ["bed", "bed"], ["pin", "pen"], ["pin", "pin"], ["cup", "cap"],
    ["ship", "shep"], ["ship", "ship"], ["rain", "ran"], ["rain", "rain"],
    ["boat", "bot"], ["boat", "boat"], ["feet", "fet"],
  ],
  consonantSkeleton: [
    ["cat", "ct"], ["cat", "cat"], ["dog", "dg"], ["dog", "dog"], ["frog", "frg"],
    ["frog", "frog"], ["stop", "stp"], ["stop", "stop"], ["jump", "jmp"], ["jump", "jump"],
    ["hand", "hnd"], ["milk", "mlk"],
  ],
  reversal: [
    ["dog", "bog"], ["bad", "dab"], ["dad", "bab"], ["bed", "deb"], ["was", "saw"],
    ["saw", "saw"], ["on", "no"], ["no", "no"], ["left", "lfet"], ["left", "left"],
    ["girl", "gril"], ["girl", "girl"],
  ],
  advanced: [
    ["cake", "cake"], ["bike", "bike"], ["school", "school"], ["snow", "snow"],
    ["city", "city"], ["happy", "happy"], ["fridge", "fridge"], ["light", "light"],
    ["chair", "chair"], ["cake", "kake"], ["bike", "bik"], ["school", "skool"],
    ["snow", "sno"], ["queen", "queen"], ["queen", "qeen"], ["teacher", "teacher"],
  ],
};

const results = Object.fromEntries(
  Object.entries(PERSONAS).map(([p, list]) => [p, list.map(([t, b]) => simulate(t, b))]),
);
const all = Object.values(results).flat();
const find = (built, target) =>
  all.find((r) => r.built === built && (!target || r.target === target));

// Builds that are a real word, just not the one this persona meant. Free play
// has no target word, so they are honestly celebrated as what they are.
const OTHER_REAL_WORD = ["bad", "sum", "ran", "pen", "cap", "saw", "no"];

export const summary = {
  attempts: all.length,
  correct: all.filter((r) => r.correct).length,
  correctNotRewarded: all.filter((r) => r.correct && !r.celebrated).map((r) => r.built),
  wrong: all.filter((r) => !r.correct).length,
  wrongCelebrated: all.filter((r) => !r.correct && r.celebrated).map((r) => r.built),
  nonWordCelebrated: all.filter((r) => r.celebrated && !isListed(r.built)).map((r) => r.built),
  nonWordsSpoken: all.flatMap((r) => [...r.spoken, ...r.everSpoken]).filter((w) => !isListed(w)),
  tilesAlteredFromDrag: all.filter((r) => r.shown !== r.built).map((r) => r.built),
  celebratedOnTheWay: all.flatMap((r) => r.celebratedOnTheWay),
};

if (process.env.PHONICS_SIM_OUT) {
  writeFileSync(process.env.PHONICS_SIM_OUT, JSON.stringify({ summary, results }, null, 2));
}

describe("phonics persona simulation", () => {
  it("runs 10+ attempts for each of the five personas", () => {
    expect(Object.keys(results)).toHaveLength(5);
    for (const list of Object.values(results)) expect(list.length).toBeGreaterThanOrEqual(10);
  });

  it("rewards every correct spelling and speaks it exactly", () => {
    expect(summary.correctNotRewarded).toEqual([]);
    for (const r of all.filter((x) => x.correct)) expect(r.spoken, r.built).toEqual([r.built]);
  });

  it("never sends a non-word to a speech voice, mid-build included", () => {
    expect(summary.nonWordsSpoken).toEqual([]);
  });

  it("plays only the sounds, slow then blended, for a non-word", () => {
    expect(find("ct").heard).toEqual(["slow: c-t", "blend: c-t"]);
    expect(find("stp").heard).toEqual(["slow: s-t-p", "blend: s-t-p"]);
    expect(find("qeen").heard).toEqual(["slow: c-ee-n", "blend: c-ee-n"]);
  });

  it("says heart words whole, with a heart", () => {
    for (const w of ["said", "was", "friend", "because", "some"]) {
      expect(find(w, w)).toMatchObject({ heard: [`say "${w}"`], heart: true });
    }
  });

  it("shows exactly the letters dragged, q included", () => {
    expect(summary.tilesAlteredFromDrag).toEqual([]);
    expect(find("queen", "queen").celebrated).toBe(true);
    expect(find("qeen", "queen").celebrated).toBe(false);
  });

  it("celebrates a wrong build only when it is itself a real word", () => {
    expect(summary.nonWordCelebrated).toEqual([]);
    expect([...summary.wrongCelebrated].sort()).toEqual([...OTHER_REAL_WORD].sort());
  });

  it("does not reward words passed on the way", () => {
    expect(summary.celebratedOnTheWay).toEqual([]);
    expect(find("teacher", "teacher").celebrated).toBe(true);
  });

  it("does reward a word the child stops and stays on", () => {
    expect(simulate("teacher", "teacher", { pauseMs: SETTLE_MS + 1 }).celebratedOnTheWay).toEqual(["tea", "teach"]);
  });
});
