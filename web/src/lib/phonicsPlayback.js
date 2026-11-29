// What a child HEARS for a row of blocks, and the sequencer that plays it.
//
// The learning rule is honest playback: the child hears exactly what they
// built, so they can notice and fix it themselves.
//   • Not a real word → only the recorded unit sounds: one by one, then a
//     quicker blended pass of the same clips. Nothing goes to a speech voice,
//     which would guess at (and "autocorrect") the spelling.
//   • Decodable word → its sounds, then the whole word.
//   • Heart word → the whole word only (its letter sounds would mislead).
import { analyseRow } from "./phonicsRules";

// gap: pause after each clip (ms); rate: playback speed; trim: skip the
// silence around each recording so neighbouring sounds run together.
export const PACES = {
  slow: { gap: 220, rate: 1, trim: false },
  blend: { gap: 0, rate: 1.2, trim: true },
};
const STEP_PAUSE = 280; // breath between sounding-out, blending and the word

// Turn a row into playable steps:
//   { kind: "sounds", pace: "slow" | "blend", units }
//   { kind: "word", text, tileIdxs }          ← always a real word
// soundOut: false skips sounding out real words (the "read everything" speaker).
export function playbackSteps(ids, { soundOut = true } = {}) {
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
//   sayWord(text, done)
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
        sayWord(step.text, once(nextStep));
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
