// The help ladder: least help first, one rung per tap, never skipping.
//   1 hear what you built ("does it sound like …?")
//   2 sound boxes, filled where the child's sounds are right
//   3 contrast the one slip
//   4 picture choices — free play only, to find out which word is meant
//   5 ghost tiles of the answer, to rebuild
// Free play has no target, so rungs 2, 3 and 5 only follow once a picture has
// been picked: free play climbs 1 → 4 → 2 → 3 → 5.
// Hints are fixed templates (phonicsSentences.js), so they work offline. A
// hint's `id` (rung.kind) names the template: a later rewording step (e.g. AI
// polish) can key on it. Shown text never spells the target; the pictures only
// do at rung 5, and at rung 3 when the slip IS the spelling (a tricky or
// special spelling has to be seen).
import { HEART_WORDS } from "./phonicsData";
import { playbackSteps } from "./phonicsPlayback";
import { SENTENCES, found, gotSounds, wordHas } from "./phonicsSentences";

export function ladderFor({ lesson = false, chosen = false } = {}) {
  if (lesson) return [1, 2, 3, 5];
  return chosen ? [1, 4, 2, 3, 5] : [1, 4];
}

// The rung the next tap shows after `current` (0 = none yet).
export function nextRung(current, options) {
  const ladder = ladderFor(options);
  const at = ladder.indexOf(current);
  return ladder[Math.min(at + 1, ladder.length - 1)];
}

const SOUND_CLIPS = { A: "ai", E: "ee", I: "igh", O: "oa", U: "oo" };
export const clipForSound = (code) => SOUND_CLIPS[code] ?? code;

const say = (text) => ({ kind: "say", text });
const sound = (code) => ({ kind: "sound", clip: clipForSound(code) });
const TARGET = { kind: "target" };
const BUILT = { kind: "built" };

function hint(rung, kind, text, { visual = "", play = [say(text)], focus = -1, compare = null } = {}) {
  return { id: `${rung}.${kind}`, rung, kind, text, visual, focus, play, compare };
}

const magicEMissing = ({ built, target }) => /[aeiou][^aeiou]e$/.test(target) && !built.endsWith("e");

// Slips where the child found the sound (or the place) but not the spelling.
const SPELLING_KINDS = ["sound-alike", "wrong-vowel", "missing-vowel", "missing-letter", "wrong-sound"];

// The letter positions each box covers.
function boxSpans(boxes) {
  let from = 0;
  return boxes.map((b) => {
    const span = { from, to: from + b.letters.length };
    from = span.to;
    return span;
  });
}

// The box to point at when the slip is on a heart word's tricky letters, else -1.
function trickySlip(a) {
  const tricky = HEART_WORDS.get(a.target);
  if (!tricky || !SPELLING_KINDS.includes(a.kind)) return -1;
  return boxSpans(a.boxes).findIndex(({ from, to }, i) =>
    a.boxes[i].got !== a.boxes[i].letters && tricky.some((n) => n >= from && n < to));
}

// "yours" beside "the word": the child's letters per sound, and the target with
// either the heart over its tricky letters or the special spelling picked out.
function comparison(a, focus, heart) {
  const yours = a.boxes.map((b, i) => ({ text: b.got || "▢", mark: i === focus }));
  if (!heart) return { heart, yours, word: a.boxes.map((b, i) => ({ text: b.letters, mark: i === focus })) };
  const tricky = new Set(HEART_WORDS.get(a.target));
  const word = [];
  [...a.target].forEach((letter, i) => {
    const mark = tricky.has(i);
    const last = word[word.length - 1];
    if (last && last.mark === mark) last.text += letter;
    else word.push({ text: letter, mark });
  });
  return { heart, yours, word };
}

// Point AT the spelling: what the child used for that sound, then the word's.
function spellingContrast(a, focus, heart) {
  const box = a.boxes[focus];
  const closing = heart ? SENTENCES.trickyWrites : SENTENCES.specialWrites;
  const mine = box.gotSound ? [say(SENTENCES.youWrote), sound(box.gotSound)] : [];
  const text = heart ? "Look at the tricky letters. We learn them by heart." : "Great sounding out! Look how the word writes that sound.";
  return hint(3, a.kind, text, {
    visual: "spelling",
    focus,
    compare: comparison(a, focus, heart),
    play: [...mine, say(closing), sound(box.sound), TARGET],
  });
}

// Rung 3: show and sound the particular slip.
function contrast(a) {
  const tricky = trickySlip(a);
  if (tricky >= 0) return spellingContrast(a, tricky, true);

  const first = (test) => a.boxes.findIndex(test);
  const notRight = (b) => b.status !== "right";
  const listen = (text) =>
    hint(3, a.kind, text, { visual: "boxes", play: [say(text), ...a.boxes.map((b) => sound(b.sound))] });
  // Point at one box and play its sound.
  const point = (focus, text) =>
    hint(3, a.kind, text, {
      visual: "boxes", focus, play: [say(text), ...(a.boxes[focus] ? [sound(a.boxes[focus].sound)] : [])],
    });

  switch (a.kind) {
    case "wrong-vowel": {
      const focus = first((b) => b.vowel && notRight(b));
      const box = a.boxes[focus];
      const magic = magicEMissing(a) ? SENTENCES.magicE : "";
      return hint(3, a.kind, `You used one vowel sound. The word needs another. ${magic}`.trim(), {
        visual: "contrast", focus,
        play: [
          say(SENTENCES.youUsed), sound(box.gotSound), say(SENTENCES.wordNeeds), sound(box.sound),
          ...(magic ? [say(magic)] : []),
        ],
      });
    }
    case "b-d":
      return hint(3, a.kind, SENTENCES.bd, { visual: "bd" });
    case "missing-vowel":
      return point(first((b) => b.vowel && b.status === "missing"), SENTENCES.vowelFriend);
    case "order":
      return listen(SENTENCES.order);
    case "sound-alike": {
      const focus = first((b) => b.got !== b.letters);
      return spellingContrast(a, Math.max(0, focus), false);
    }
    case "extra-letter":
      return listen(SENTENCES.extra);
    case "missing-letter":
      return point(first(notRight), SENTENCES.hiding);
    case "wrong-sound":
      return point(first(notRight), SENTENCES.listenFor);
    default:
      return listen(SENTENCES.together);
  }
}

// The hint for one rung. `assessment` (phonicsAttempt.assessAttempt) is absent
// in free play until the child has picked which word they mean.
export function hintFor(rung, assessment = null) {
  if (rung === 4) return hint(4, "choices", SENTENCES.choices, { visual: "choices" });
  if (!assessment) {
    return hint(1, "replay", SENTENCES.replay, { play: [say(SENTENCES.replay), BUILT] });
  }
  const a = assessment;
  if (a.kind === "correct") return hint(rung, a.kind, SENTENCES.didIt);
  if (rung === 1) {
    if (a.heart && a.kind === "sound-alike") {
      return hint(1, "heart", SENTENCES.heartPraise, {
        visual: "heart",
        play: [say(SENTENCES.heartPraise), TARGET, BUILT],
      });
    }
    const praise = a.kind === "sound-alike" ? SENTENCES.greatSoundingOut
      : a.rightSounds ? gotSounds(a.rightSounds) : SENTENCES.goodTry;
    return hint(1, a.kind, `${praise} Does it sound like the word?`, {
      play: [say(praise), BUILT, say(SENTENCES.soundsLike), TARGET],
    });
  }
  if (rung === 2) {
    const has = wordHas(a.boxes.length);
    const got = found(a.rightSounds);
    return hint(2, a.kind, `${has} ${got}`, { visual: "boxes", play: [say(has), say(got), TARGET] });
  }
  if (rung === 3) return contrast(a);
  return hint(5, a.kind, SENTENCES.ghost, { visual: "ghost", play: [say(SENTENCES.ghost), TARGET] });
}

// A hint's sound script → steps for the step player (phonicsPlayback.js).
export function playerSteps(play, { ids = [], target = "", owner } = {}) {
  return play.flatMap((p) => {
    if (p.kind === "built") return playbackSteps(ids).map((s) => ({ ...s, owner }));
    if (p.kind === "sound") return [{ kind: "sounds", pace: "slow", units: [{ clip: p.clip, tileIdxs: [] }] }];
    const text = p.kind === "target" ? target : p.text;
    return text ? [{ kind: "word", text, tileIdxs: [] }] : [];
  });
}
