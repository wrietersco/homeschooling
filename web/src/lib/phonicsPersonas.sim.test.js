// Persona simulation for the Phonics Playground ("Sound Splash"): what do five
// kinds of speller HEAR and SEE for correct and incorrect builds?
//
// This is a characterization harness, not a spec: it records today's behaviour
// (findings: docs/phonics-persona-sim-2026-11.md) and only asserts the headline
// findings, so a change in behaviour shows up here.
//
//   npx vitest run src/lib/phonicsPersonas.sim.test.js
//   PHONICS_SIM_OUT=sim.json npx vitest run …   → also dumps every record
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SOUNDS, SOUND_BY_ID, wordForIds } from "./phonicsData";
import { rowSpeech, unitsForIds } from "./phonicsRules";

// Mirrors soundIdForLetter() in PhonicsPlaygroundView.vue: the A–Z panel is the
// only tile source, each block drops its single-letter sound, q drops "qu".
const soundIdForLetter = (letter) => SOUNDS.find((s) => s.letters === letter)?.id ?? "qu";
// One entry per block dragged; a space in `built` is the spacebar.
const idsForLetters = (built) => [...built].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));

// Mirrors playJoined(): unit clips first, then `text` to TTS, celebration only
// when the row holds at least one dictionary word.
function playRow(ids) {
  const { text, realWords } = rowSpeech(ids);
  const units = unitsForIds(ids).filter((u) => !u.silent);
  return {
    clips: units.map((u) => u.clip),
    units: units.map((u) => `${u.tileIdxs.map((i) => SOUND_BY_ID[ids[i]].letters).join("")}=${u.clip}`),
    text,
    realWords,
    celebrated: realWords > 0,
  };
}

// The view calls playJoined() on EVERY snap, so a child building left to right
// also hears (and may be rewarded for) every prefix of two or more blocks.
export function simulate(target, built) {
  const ids = idsForLetters(built);
  const prefixes = [];
  for (let n = 2; n < ids.length; n++) {
    if (ids[n - 1] === "space") continue; // the spacebar plays nothing
    const p = playRow(ids.slice(0, n));
    prefixes.push({ letters: ids.slice(0, n).map((i) => SOUND_BY_ID[i].letters).join(""), ...p });
  }
  const shown = ids.map((i) => SOUND_BY_ID[i].letters).join("");
  return {
    target,
    built,
    shown, // what the tiles read (differs from `built` for q)
    correct: built === target,
    // Could the app ever celebrate the target as written? (word list only)
    targetInDictionary: target.split(" ").every((w) => Boolean(wordForIds([...w]))),
    ...playRow(ids),
    prefixes,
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
const find = (built, target) =>
  Object.values(results).flat().find((r) => r.built === built && (!target || r.target === target));

if (process.env.PHONICS_SIM_OUT) {
  writeFileSync(process.env.PHONICS_SIM_OUT, JSON.stringify(results, null, 2));
}

describe("phonics persona simulation (current behaviour)", () => {
  it("runs 10+ attempts for each of the five personas", () => {
    expect(Object.keys(results)).toHaveLength(5);
    for (const list of Object.values(results)) expect(list.length).toBeGreaterThanOrEqual(10);
  });

  it("celebrates real-but-wrong words with no knowledge of the target", () => {
    for (const [built, target] of [["bad", "bed"], ["sum", "some"], ["ran", "rain"], ["pen", "pin"], ["cap", "cup"]]) {
      expect(find(built, target)).toMatchObject({ text: built, celebrated: true });
    }
  });

  it("does not celebrate several correct spellings", () => {
    for (const w of ["said", "was", "friend", "because", "phone", "left", "jump", "saw", "no", "queen"]) {
      expect(find(w, w).celebrated, w).toBe(false);
    }
  });

  it("mispronounces some correct spellings that are missing from the dictionary", () => {
    expect(find("said", "said").text).toBe("sayd");
    expect(find("friend", "friend").text).toBe("freend");
    expect(find("phone", "phone").text).toBe("phohn");
    // q already drops "qu", so a child who then adds the u gets "quueen".
    expect(find("queen", "queen")).toMatchObject({ shown: "quueen", text: "kwooen", celebrated: false });
    expect(find("qeen", "queen")).toMatchObject({ text: "queen", celebrated: true });
  });

  it("sends vowel-less strings to TTS for consonant-skeleton builds", () => {
    for (const [b, text] of [["ct", "kt"], ["dg", "dg"], ["frg", "frg"], ["stp", "stp"], ["jmp", "jmp"]]) {
      expect(find(b)).toMatchObject({ text, celebrated: false });
    }
  });

  it("rewards prefixes on the way to a word", () => {
    const rewarded = find("teacher", "teacher").prefixes.filter((p) => p.celebrated);
    expect(rewarded.map((p) => p.letters)).toEqual(["tea", "teach"]);
  });
});
