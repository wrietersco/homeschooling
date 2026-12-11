// Spoken text for Sound Splash: whole words and the fixed hint sentences. Only
// REAL words and those sentences come through here. With the teacher voice the
// order of preference is:
//   1. a pre-generated clip that passed verification (see
//      functions/scripts/generate-phonics-word-audio.mjs),
//   2. live Gemini TTS with no tone cue (contentKind "phonicsWord"),
//   3. the device voice (useSpeech's own fallback).
// A device voice picked in the settings is used directly.
import { GEMINI_TEACHER_VOICE, resolveWordVoice } from "./wordVoicePrefs.js";

// Must match PHONICS_WORD_KIND in functions/agents/tts.js.
export const PHONICS_WORD_KIND = "phonicsWord";
// Storage layout (world-readable under public/); shared with the generator.
export const WORD_CLIP_ROOT = "public/phonics-words";
export const WORD_MANIFEST_PATH = `${WORD_CLIP_ROOT}/manifest.json`;
export const HINT_CLIP_ROOT = "public/phonics-hints";
export const HINT_MANIFEST_PATH = `${HINT_CLIP_ROOT}/manifest.json`;

export function publicStorageUrl(path, { bucket, emulatorHost = "" }) {
  const origin = emulatorHost ? `http://${emulatorHost}:9199` : "https://firebasestorage.googleapis.com";
  return `${origin}/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media`;
}

const NO_CLIPS = Object.freeze({ voice: "", clips: Object.freeze({}) });

// The manifest is optional: until clips are uploaded (or when offline) every
// word simply goes to live TTS.
export async function loadClipManifest(urlFor, manifestPath, fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl(urlFor(manifestPath), { cache: "no-cache" });
    if (!res.ok) return NO_CLIPS;
    const json = await res.json();
    return json?.voice && json.clips ? { voice: json.voice, clips: json.clips } : NO_CLIPS;
  } catch {
    return NO_CLIPS;
  }
}

// speak / playAudio / stop / browserSpeak come from useSpeech(); deviceSpeak(text,
// voice, onEnd) drives a picked speechSynthesis voice. The getters are read per
// utterance, so a settings change or a late-arriving manifest applies
// immediately.
//
// A word with no recorded clip goes to live TTS, which can take 10–30 s for a
// cold server — a child would hear nothing. If the teacher voice has not begun
// within `liveGraceMs` (isSpeaking(id)), the device voice says the word now; the
// late synthesis is superseded (stop()) but stays cached for the next time.
export const LIVE_GRACE_MS = 2500;
// A request that is still in flight (cold function, slow network) keeps the
// teacher voice waiting this long before the device voice steps in.
export const LIVE_MAX_WAIT_MS = 12000;
// How the golden speaker says a word: normally, then slowed so the blend is
// heard. (Hint sentences pass no `slow` and keep the gentle 0.75.)
export const NORMAL_RATE = 1;
export const SLOW_RATE = 0.6;

export function createWordSpeaker({
  speak, playAudio, deviceSpeak, urlFor, getPref, getSystemVoices, getManifests = () => [],
  stop = null, browserSpeak = null, isSpeaking = () => false, isLoading = () => false, prefetch = null,
  liveGraceMs = LIVE_GRACE_MS, liveMaxWaitMs = LIVE_MAX_WAIT_MS,
}) {
  let graceTimer = 0;
  const cancel = () => clearTimeout(graceTimer);

  function sayWord(text, { id = null, onEnd = null, slow } = {}) {
    cancel();
    const rate = slow === true ? SLOW_RATE : slow === false ? NORMAL_RATE : 0.75;
    const audioRate = slow === true ? SLOW_RATE : 1; // the synthesized/recorded audio itself
    const pick = resolveWordVoice(getPref(), getSystemVoices());
    if (pick.kind === "device") {
      deviceSpeak(text, pick.voice, onEnd, rate);
      return;
    }
    const voiceName = pick.kind === "gemini" ? pick.voiceName : GEMINI_TEACHER_VOICE;
    const live = () => {
      if (!stop || !browserSpeak) {
        speak(text, "en", { id, onEnd, voiceName, rate, audioRate, provider: "gemini", contentKind: PHONICS_WORD_KIND });
        return;
      }
      let done = false;
      const end = () => {
        if (done) return;
        done = true;
        cancel();
        onEnd?.();
      };
      speak(text, "en", { id, onEnd: end, voiceName, rate, audioRate, provider: "gemini", contentKind: PHONICS_WORD_KIND });
      const startedAt = Date.now();
      const check = () => {
        if (done || isSpeaking(id)) return;
        // Still synthesizing: keep waiting for the teacher voice, up to a limit.
        if (isLoading(id) && Date.now() - startedAt < liveMaxWaitMs) {
          graceTimer = setTimeout(check, 250);
          return;
        }
        stop(); // supersede the slow synthesis (it still lands in the cache)
        browserSpeak(text, "en", { id, rate, onEnd: end });
      };
      graceTimer = setTimeout(check, liveGraceMs);
    };
    // hasOwn: "constructor" and friends are not clips.
    const manifest = getManifests().find((m) => m?.voice === voiceName && Object.hasOwn(m.clips, text));
    const path = manifest?.clips[text];
    if (path) playAudio(urlFor(path), { id, onEnd, onError: live, rate: audioRate });
    else live();
  }

  // Warm the synthesis for a word about to be said (skipped when a recorded clip
  // or a picked device voice will say it).
  sayWord.prefetch = (text) => {
    if (!prefetch) return;
    const pick = resolveWordVoice(getPref(), getSystemVoices());
    if (pick.kind === "device") return;
    const voiceName = pick.kind === "gemini" ? pick.voiceName : GEMINI_TEACHER_VOICE;
    if (getManifests().some((m) => m?.voice === voiceName && Object.hasOwn(m.clips, text))) return;
    prefetch(text, "en", { voiceName, provider: "gemini", contentKind: PHONICS_WORD_KIND });
  };

  sayWord.cancel = cancel;
  return sayWord;
}
