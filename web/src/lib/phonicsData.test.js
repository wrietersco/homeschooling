// Sanity checks for the Phonics Playground data: the sound inventory must
// match the bundled audio files, every alphabet letter must map to at least
// one sound, and every celebration word must be spellable from the sounds a
// child can actually drag onto the canvas.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ALPHA_BLOCKS,
  CLIP_SOUND_WINDOWS,
  HEART_WORDS,
  HEART_WORD_LIST,
  LETTERS,
  SOUNDS,
  SOUND_BY_ID,
  WORD_LIST,
  WORDS,
  soundIdForLetter,
  soundIdsForLetter,
  wordForIds,
} from "./phonicsData";

const CLIPS_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../public/audio/phonics");

// Can `word` be spelled by concatenating sound glyphs (with repeats)?
function segmentable(word, glyphs) {
  const byLength = [...glyphs].sort((a, b) => b.length - a.length);
  const go = (rest) => {
    if (!rest) return true;
    return byLength.some((g) => rest.startsWith(g) && go(rest.slice(g.length)));
  };
  return go(word);
}

describe("phonicsData", () => {
  it("has unique sound ids with display letters", () => {
    const ids = SOUNDS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SOUNDS) expect(s.letters.length).toBeGreaterThan(0);
  });

  it("references an audio clip that exists on disk", () => {
    for (const s of SOUNDS) {
      expect(existsSync(join(CLIPS_DIR, `${s.clip}.m4a`)), `missing clip for ${s.id}`).toBe(true);
    }
  });

  it("knows the audible part of every clip", () => {
    for (const s of SOUNDS) {
      const [start, end] = CLIP_SOUND_WINDOWS[s.clip];
      expect(end, s.clip).toBeGreaterThan(start);
    }
  });

  it("maps every alphabet letter to at least one sound", () => {
    for (const letter of LETTERS) {
      expect(soundIdsForLetter(letter).length, `letter ${letter} has no sounds`).toBeGreaterThan(0);
    }
  });

  it("letter filtering only references real sound ids", () => {
    for (const letter of LETTERS) {
      for (const id of soundIdsForLetter(letter)) {
        expect(SOUND_BY_ID[id], `letter ${letter} references unknown sound ${id}`).toBeTruthy();
      }
    }
  });

  it("does not surface phonemes the letter never makes (ear is not an e sound)", () => {
    expect(soundIdsForLetter("e")).not.toContain("ear"); // ear is its own /ɪə/ phoneme
    expect(soundIdsForLetter("a")).not.toContain("air");
    expect(soundIdsForLetter("c")).not.toContain("ch"); // ch is /tʃ/, not c's /k/
    // …but same-sound spellings still belong to their letter
    expect(soundIdsForLetter("e")).toEqual(expect.arrayContaining(["e", "ee", "er"]));
    expect(soundIdsForLetter("c")).toEqual(expect.arrayContaining(["c", "ck"]));
    expect(soundIdsForLetter("q")).toContain("qu");
  });

  it("covers all 26 letters in the A–Z blocks", () => {
    expect(ALPHA_BLOCKS.map((b) => b.letter)).toEqual(LETTERS);
  });

  it("every A–Z block drops exactly its own letter", () => {
    for (const letter of LETTERS) expect(SOUND_BY_ID[soundIdForLetter(letter)].letters).toBe(letter);
  });

  it("every celebration word is spellable from the A–Z blocks and sounds", () => {
    const glyphs = SOUNDS.map((s) => s.letters);
    const bad = [...WORD_LIST, ...HEART_WORDS.keys()].filter((w) => !segmentable(w.toLowerCase(), glyphs));
    expect(bad, `unspellable words: ${bad.join(", ")}`).toEqual([]);
  });

  it("resolves joined rows to words (and rejects nonsense)", () => {
    expect(wordForIds(["c", "a", "t"])).toBe("cat");
    expect(wordForIds(["sh", "ee", "p"])).toBe("sheep");
    expect(wordForIds(["qu", "ee", "n"])).toBe("queen");
    expect(wordForIds(["t", "a", "c"])).toBe(""); // nonsense build
    expect(wordForIds(["c", "missing-id"])).toBe("");
  });

  it("looks sounds up by id", () => {
    expect(SOUND_BY_ID.sh.letters).toBe("sh");
    expect(SOUND_BY_ID.k.clip).toBe("c"); // k shares the /k/ recording
  });
});

describe("phonicsData: words dragged letter by letter", () => {
  const word = (text) => wordForIds([...text].map(soundIdForLetter));

  it("recognises q words built as spelled, and not q without u", () => {
    for (const w of ["queen", "quit", "quiz", "quick", "quack"]) expect(word(w), w).toBe(w);
    for (const w of ["qeen", "qit", "qik", "quueen"]) expect(word(w), w).toBe("");
  });

  it("knows the common early-reader words the persona run found missing", () => {
    for (const w of ["jump", "left", "saw", "no", "on", "phone", "said", "was", "friend", "because"]) {
      expect(word(w), w).toBe(w);
    }
  });

  it("does not accept common invented spellings", () => {
    const invented = ("sed wuz frend becoz bekoz nite fone skool sno bik kake gril lfet shep fet bot dg ct frg " +
      "stp jmp hnd mlk nyt qeen wen wot wat hav giv cum luv thay sez wer yu tu saf dis dat fing wif").split(" ");
    expect(invented.filter(word)).toEqual([]);
  });
});

describe("phonicsData: heart words", () => {
  it("holds about a hundred or more irregular words, each listed once", () => {
    expect(HEART_WORD_LIST.length).toBeGreaterThanOrEqual(100);
    expect(HEART_WORDS.size).toBe(HEART_WORD_LIST.length);
  });

  it("includes the core irregular words", () => {
    const core = "said was the you are come some one do to of they what where could would friend because people";
    for (const w of core.split(" ")) expect(HEART_WORDS.has(w), w).toBe(true);
  });

  it("marks a tricky part inside every word", () => {
    for (const { word, tricky } of HEART_WORD_LIST) {
      expect(tricky.length, word).toBeGreaterThan(0);
      for (const i of tricky) expect(i >= 0 && i < word.length, word).toBe(true);
    }
    const part = (w) => HEART_WORDS.get(w).map((i) => w[i]).join("");
    expect(part("said")).toBe("ai");
    expect(part("friend")).toBe("ie");
    expect(part("people")).toBe("eo");
  });

  it("never doubles as a decodable word", () => {
    expect([...HEART_WORDS.keys()].filter((w) => WORDS.has(w))).toEqual([]);
  });
});
