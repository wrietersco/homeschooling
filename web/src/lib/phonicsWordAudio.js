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

// speak / playAudio come from useSpeech(); deviceSpeak(text, voice, onEnd)
// drives a picked speechSynthesis voice. The getters are read per utterance, so
// a settings change or a late-arriving manifest applies immediately.
export function createWordSpeaker({
  speak, playAudio, deviceSpeak, urlFor, getPref, getSystemVoices, getManifests = () => [],
}) {
  return function sayWord(text, { id = null, onEnd = null } = {}) {
    const pick = resolveWordVoice(getPref(), getSystemVoices());
    if (pick.kind === "device") {
      deviceSpeak(text, pick.voice, onEnd);
      return;
    }
    const voiceName = pick.kind === "gemini" ? pick.voiceName : GEMINI_TEACHER_VOICE;
    const live = () =>
      speak(text, "en", { id, onEnd, voiceName, rate: 0.75, provider: "gemini", contentKind: PHONICS_WORD_KIND });
    // hasOwn: "constructor" and friends are not clips.
    const manifest = getManifests().find((m) => m?.voice === voiceName && Object.hasOwn(m.clips, text));
    const path = manifest?.clips[text];
    if (path) playAudio(urlFor(path), { id, onEnd, onError: live });
    else live();
  };
}
