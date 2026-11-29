// Pass/fail judgement for a synthesized Sound Splash clip (a word or a hint
// sentence). A clip is only published when an audio model that was NOT told the
// text hears exactly it.
// Pure apart from `transcribe`, which takes an injectable fetch.
import { isPlausibleClip, maxClipSeconds } from "../agents/tts.js";

// The round-trip prompt of tests/sim/phonics-tts-roundtrip.mjs, asking for the
// standard spelling so it can be compared with the target.
export const STT_PROMPT = `You are a phonetician. Listen to this audio clip and report ONLY what is audibly said.
You are not told what was intended. If a sound differs (another vowel or first consonant), report what you actually hear.
Reply as JSON with:
"word": the standard English spelling of everything said (a word or a whole sentence; spell single letter names as the letter), or "" if it is not clear English,
"ipa": IPA transcription,
"letterNames": true if the speaker says letter names (e.g. "see tee") instead of a word,
"extraSpeech": any other words spoken besides the main utterance (including a repeat of it), else "".`;

export async function transcribe(wav, { apiKey, model = "gemini-2.5-flash", fetchImpl = globalThis.fetch }) {
  const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: STT_PROMPT }, { inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) throw new Error(`STT ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return JSON.parse(json.candidates[0].content.parts.map((p) => p.text || "").join(""));
}

// Words that sound identical: a transcriber may write any member for the others.
const HOMOPHONES = [
  ["ate", "eight"], ["ant", "aunt"], ["be", "bee"], ["blue", "blew"], ["by", "buy", "bye"],
  ["cent", "sent", "scent"], ["dear", "deer"], ["die", "dye"], ["eye", "i", "aye"],
  ["for", "four", "fore"], ["hear", "here"], ["herd", "heard"], ["hi", "high"], ["hole", "whole"],
  ["hour", "our"], ["inn", "in"], ["knew", "new", "gnu"], ["knight", "night"], ["know", "no"],
  ["made", "maid"], ["mail", "male"], ["meet", "meat"], ["one", "won"], ["pail", "pale"],
  ["pair", "pear"], ["pole", "poll"], ["raw", "roar"], ["read", "red", "reed"], ["right", "write"],
  ["road", "rode"], ["sail", "sale"], ["sea", "see"], ["so", "sew"], ["some", "sum"],
  ["son", "sun"], ["tail", "tale"], ["their", "there", "they're"], ["threw", "through"],
  ["tie", "thai"], ["to", "too", "two"], ["toe", "tow"], ["wait", "weight"], ["way", "weigh"],
  ["wear", "where"], ["week", "weak"], ["would", "wood"], ["your", "you're", "yore"],
  ["gray", "grey"], ["mom", "mum"], ["mommy", "mummy"], ["or", "oar", "ore"], ["bear", "bare"],
  ["peel", "peal"], ["flew", "flu"], ["paw", "pour", "poor", "pore"], ["sore", "saw"],
  ["cane", "cain"], ["sight", "site", "cite"], ["mist", "missed"], ["nun", "none"],
  ["fill", "phil"], ["cot", "caught"],
];

const norm = (s) => String(s || "").toLowerCase().replace(/’/g, "'").replace(/[^a-z' ]/g, "").trim();

export function soundsLike(heard, word) {
  const h = norm(heard);
  const w = norm(word);
  return h === w || HOMOPHONES.some((group) => group.includes(h) && group.includes(w));
}

export function peakOf(pcm) {
  let peak = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  return peak;
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const tokens = (s) => norm(String(s || "").replace(/\d+/g, (n) => ` ${NUMBER_WORDS[Number(n)] ?? n} `).replace(/-/g, " "))
  .split(/\s+/).filter(Boolean);

// A sentence matches word for word (homophones and digits allowed).
export function sameSentence(heard, text) {
  const a = tokens(heard);
  const b = tokens(text);
  return a.length === b.length && a.every((w, i) => soundsLike(w, b[i]));
}

// A generous bound for a clearly spoken sentence.
export const maxSentenceSeconds = (text) => 2.5 + tokens(text).length * 0.7;
const secondsOf = ({ pcm, sampleRate }) => pcm.length / (sampleRate * 2);
export const isPlausibleSentence = (text, clip) => secondsOf(clip) >= 0.3 && secondsOf(clip) <= maxSentenceSeconds(text);

// The reasons to reject a clip; an empty list means it passes.
export function judgeClip(text, clip, heard, { sentence = false } = {}) {
  const reasons = [];
  const plausible = sentence ? isPlausibleSentence(text, clip) : isPlausibleClip(text, clip);
  if (!plausible) {
    const max = sentence ? maxSentenceSeconds(text) : maxClipSeconds(text);
    reasons.push(`implausible length ${secondsOf(clip).toFixed(2)}s (max ${max.toFixed(1)}s)`);
  }
  if (peakOf(clip.pcm) < 1000) reasons.push("silent or nearly silent");
  if (!heard) return [...reasons, "not transcribed"];
  // "b and d love to swap" is meant to name letters.
  const namesLetters = sentence && tokens(text).some((w) => w.length === 1 && w !== "a" && w !== "i");
  if (heard.letterNames && !namesLetters) reasons.push("letter names");
  if (norm(heard.extraSpeech)) reasons.push(`extra speech "${heard.extraSpeech}"`);
  const matches = sentence ? sameSentence(heard.word, text) : soundsLike(heard.word, text);
  if (!matches) reasons.push(`heard "${heard.word || ""}" /${heard.ipa || "?"}/`);
  return reasons;
}
