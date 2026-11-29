// The help ladder: least help first, one rung per tap, never skipping.
//   1 hear what you built ("does it sound like …?")
//   2 sound boxes, filled where the child's sounds are right
//   3 contrast the one slip
//   4 picture choices — free play only, to find out which word is meant
//   5 ghost tiles of the answer, to rebuild
// Free play has no target, so rungs 2, 3 and 5 only follow once a picture has
// been picked: free play climbs 1 → 4 → 2 → 3 → 5.
// Hints are fixed templates, so they work offline. A hint's `id` (rung.kind)
// names the template: a later rewording step (e.g. AI polish) can key on it.
// Shown text never spells the target.
import { playbackSteps } from "./phonicsPlayback";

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

const count = (n) => `${n} ${n === 1 ? "sound" : "sounds"}`;
const say = (text) => ({ kind: "say", text });
const sound = (code) => ({ kind: "sound", clip: clipForSound(code) });
const TARGET = { kind: "target" };
const BUILT = { kind: "built" };

function hint(rung, kind, text, { visual = "", play = [say(text)], focus = -1 } = {}) {
  return { id: `${rung}.${kind}`, rung, kind, text, visual, focus, play };
}

const magicEMissing = ({ built, target }) => /[aeiou][^aeiou]e$/.test(target) && !built.endsWith("e");

// Rung 3: show and sound the particular slip.
function contrast(a) {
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
      const magic = magicEMissing(a) ? "A magic e at the end makes the vowel say its name." : "";
      return hint(3, a.kind, `You used one vowel sound. The word needs another. ${magic}`.trim(), {
        visual: "contrast", focus,
        play: [say("You used"), sound(box.gotSound), say("The word needs"), sound(box.sound), ...(magic ? [say(magic)] : [])],
      });
    }
    case "b-d":
      return hint(3, a.kind, "b and d love to swap. Your left hand makes b, and your right hand makes d.", { visual: "bd" });
    case "missing-vowel":
      return point(first((b) => b.vowel && b.status === "missing"), "Every word needs a vowel friend!");
    case "order":
      return listen("You have the right letters! Listen for which sound comes first.");
    case "sound-alike": {
      const focus = first((b) => b.got !== b.letters);
      if (!a.heart) return point(focus, "Great sounding out! One sound is spelled a special way.");
      const text = "This word has a tricky part. We learn it by heart.";
      return hint(3, a.kind, text, { visual: "heart", focus, play: [say(text), TARGET] });
    }
    case "extra-letter":
      return listen("There are more letters than the word needs. Listen to its sounds.");
    case "missing-letter":
      return point(first(notRight), "One more sound is hiding. Listen!");
    case "wrong-sound":
      return point(first(notRight), "Listen for this sound.");
    default:
      return listen("Let's listen to the sounds together.");
  }
}

// The hint for one rung. `assessment` (phonicsAttempt.assessAttempt) is absent
// in free play until the child has picked which word they mean.
export function hintFor(rung, assessment = null) {
  if (rung === 4) return hint(4, "choices", "Which one did you mean?", { visual: "choices" });
  if (!assessment) {
    const text = "Great building! Listen to what you made.";
    return hint(1, "replay", text, { play: [say(text), BUILT] });
  }
  const a = assessment;
  if (a.kind === "correct") return hint(rung, a.kind, "You did it!");
  if (rung === 1) {
    if (a.heart && a.kind === "sound-alike") {
      return hint(1, "heart", "Great sounding out! This word has a tricky part.", {
        visual: "heart",
        play: [say(`Great sounding out! ${a.target} has a tricky part.`), BUILT],
      });
    }
    const praise = a.kind === "sound-alike" ? "Great sounding out!"
      : a.rightSounds ? `You got ${count(a.rightSounds)}!` : "Good try!";
    return hint(1, a.kind, `${praise} Does it sound like the word?`, {
      play: [say(praise), BUILT, say("Does it sound like"), TARGET],
    });
  }
  if (rung === 2) {
    const found = a.rightSounds ? `You found ${a.rightSounds}!` : "Let's find them!";
    const text = `This word has ${count(a.boxes.length)}. ${found}`;
    return hint(2, a.kind, text, { visual: "boxes", play: [say(text), TARGET] });
  }
  if (rung === 3) return contrast(a);
  const text = "Here is a shadow of the word. Build it with your blocks!";
  return hint(5, a.kind, text, { visual: "ghost", play: [say(text), TARGET] });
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
