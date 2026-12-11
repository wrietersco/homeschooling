// What a child HEARS for a row of blocks, and the sequencer that plays it.
//
// The golden row speaker (playbackSteps): for every segment of the row —
// recognised word or not —
//   1. the recorded unit sounds, one by one (never a voice: it would say the
//      letter NAMES, not the sounds);
//   2. then the whole joined spelling by the teacher voice, once at a normal
//      pace and once slowed, so the blend is heard. A non-word is read exactly
//      as spelled. Heart words skip step 1 (their letter sounds would mislead).
//   Rows that spell a blocked (rude) word, and single letters (a voice would
//   say the letter's name), only get step 1.
// honestSteps is the older rule the help ladder still uses: a non-word is never
// handed to a voice.
import { analyseRow } from "./phonicsRules";
import { isBlockedWord } from "./phonicsLexicon";

// gap: pause after each clip (ms); rate: playback speed; trim: skip the
// silence around each recording so neighbouring sounds run together.
export const PACES = {
  slow: { gap: 220, rate: 1, trim: false },
  blend: { gap: 0, rate: 1.2, trim: true },
};
const STEP_PAUSE = 280; // breath between sounding-out, blending and the word

// Turn a row into playable steps:
//   { kind: "sounds", pace: "slow" | "blend", units }
//   { kind: "word", text, tileIdxs, slow }    ← slow: the second, stretched say
// soundOut: false skips the unit sounds and says each segment once (the "read
// everything" speaker).
export function playbackSteps(ids, { soundOut = true } = {}) {
  const steps = [];
  for (const { word, spelling, units, tileIdxs } of analyseRow(ids)) {
    const text = word || spelling;
    const speakable = /^[a-z]+$/.test(text) && (word || text.length > 1) && !isBlockedWord(text);
    if (soundOut && units.length) steps.push({ kind: "sounds", pace: "slow", units });
    if (!speakable) continue;
    steps.push({ kind: "word", text, tileIdxs, slow: false });
    if (soundOut) steps.push({ kind: "word", text, tileIdxs, slow: true });
  }
  return steps;
}

// The earlier "honest playback" steps: only real words reach a voice.
export function honestSteps(ids, { soundOut = true } = {}) {
  const steps = [];
  for (const { word, units, tileIdxs } of analyseRow(ids)) {
    if (word) {
      if (soundOut && units.length) steps.push({ kind: "sounds", pace: "slow", units });
      steps.push({ kind: "word", text: word, tileIdxs });
    } else {
      steps.push({ kind: "sounds", pace: "slow", units });
      if (units.length > 1) steps.push({ kind: "sounds", pace: "blend", units });
    }
  }
  return steps;
}

// Plays steps one after another; starting or stopping cancels whatever runs.
//   playClip(clipId, { rate, trim }, done) → cancel()
//   sayWord(text, done, { slow })
//   onHighlight({ owner, idxs } | null) — the tiles sounding right now
export function createStepPlayer({ playClip, sayWord, onHighlight = () => {} }) {
  let token = 0;
  let timer = 0;
  let cancelClip = null;
  let playing = false;

  function stop() {
    playing = false;
    token += 1;
    clearTimeout(timer);
    if (cancelClip) cancelClip();
    cancelClip = null;
    onHighlight(null);
  }

  // `slowGap` tightens the sounding-out pass; a step's `owner` (the row it came
  // from) is echoed to onHighlight.
  function play(steps, { slowGap = PACES.slow.gap } = {}) {
    stop();
    playing = steps.length > 0;
    const mine = token;
    // Each continuation runs once, and only while this playback is current —
    // audio engines fire late (or double) end events after a cancel.
    const once = (fn) => {
      let ran = false;
      return () => {
        if (ran || mine !== token) return;
        ran = true;
        fn();
      };
    };
    const later = (ms, fn) => (timer = setTimeout(once(fn), ms));

    const runStep = (n) => {
      const step = steps[n];
      if (!step) return onHighlight(null);
      const nextStep = () => {
        onHighlight(null);
        if (n + 1 < steps.length) later(STEP_PAUSE, () => runStep(n + 1));
        else playing = false;
      };
      if (step.kind === "word") {
        onHighlight({ owner: step.owner, idxs: step.tileIdxs });
        sayWord(step.text, once(nextStep), { slow: Boolean(step.slow) });
        return;
      }
      const { rate, trim } = PACES[step.pace];
      const gap = step.pace === "slow" ? slowGap : PACES[step.pace].gap;
      const runUnit = (u) => {
        const unit = step.units[u];
        if (!unit) return nextStep();
        onHighlight({ owner: step.owner, idxs: unit.tileIdxs });
        cancelClip = playClip(unit.clip, { rate, trim }, once(() => later(gap, () => runUnit(u + 1))));
      };
      runUnit(0);
    };
    runStep(0);
  }

  return { play, stop, busy: () => playing };
}
