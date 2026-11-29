// Live audio check for Sound Splash: synthesize the exact strings rowSpeech()
// produces through the SAME code path as the app's synthesizeSpeech callable
// (Gemini, default TTS model, voice Leda, contentKind "vocab"), then ask a
// Gemini audio model what it hears — blind, without telling it the input.
//
// Makes real, billed API calls. Needs functions/node_modules and a key:
//   node --env-file=functions/.secret.local tests/sim/phonics-tts-roundtrip.mjs <outDir> [renders] [text …]
// Writes <outDir>/results.json plus one WAV per render. Not part of any test run.
import { mkdirSync, writeFileSync } from "node:fs";
import {
  TTS_PROVIDERS, pcmToWav, synthesizeSpeakable, ttsPayloadForKind,
} from "../../functions/agents/tts.js";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("GEMINI_API_KEY is not set — skipping would invent results.");

const [outDir, rendersArg, ...cliTexts] = process.argv.slice(2);
if (!outDir) throw new Error("usage: phonics-tts-roundtrip.mjs <outDir> [renders] [text …]");
const RENDERS = Number(rendersArg || 2);
const TEXTS = cliTexts.length ? cliTexts : [
  // consonant skeletons and other vowel-less strings
  "kt", "dg", "frg", "stp", "jmp", "hnd", "kskw",
  // CORRECT spellings that rowSpeech respells
  "sayd", "freend", "phohn", "kwooen", "bekaoos",
  // typical misspellings
  "sed", "wuz", "bekoz", "nyt", "fohn", "kayk", "lfet",
];
const model = TTS_PROVIDERS.gemini.defaultModel; // what the app's provider:"gemini" resolves to
// TTS_KIND="" drops the tone cue — diagnostic only; the app always sends "vocab".
const KIND = process.env.TTS_KIND ?? "vocab";
const STT_MODEL = process.env.STT_MODEL || "gemini-2.5-flash";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (attempt >= 5 || !/ (429|500|503)\b/.test(e.message)) throw e;
      await sleep(attempt * 20_000);
    }
  }
}

const STT_PROMPT = `You are a phonetician. Listen to this audio clip and report ONLY what is audibly said.
Do not correct anything into a real word. Reply as JSON with:
"heard": the utterance written in plain English letters as it sounds,
"ipa": IPA transcription,
"letterNames": true if the speaker says letter names (e.g. "see tee") instead of blending sounds,
"extraSpeech": any other words spoken besides the main utterance, else "".`;

async function transcribe(wav) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${STT_MODEL}:generateContent`, {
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

mkdirSync(outDir, { recursive: true });
const results = [];
for (const raw of TEXTS) {
  const { text } = ttsPayloadForKind(raw, KIND, "gemini", model);
  for (let render = 1; render <= RENDERS; render++) {
    const row = { text: raw, render, kind: KIND, ttsModel: model, sttModel: STT_MODEL };
    try {
      const out = await withRetry(() =>
        synthesizeSpeakable(TTS_PROVIDERS.gemini.synth, { text, voiceName: "Leda", model, apiKey }));
      const wav = pcmToWav(out.pcm, { sampleRate: out.sampleRate });
      writeFileSync(`${outDir}/${raw.replace(/\W+/g, "_")}-${render}.wav`, wav);
      row.seconds = +(out.pcm.length / (out.sampleRate * 2)).toFixed(2);
      let peak = 0;
      for (let i = 0; i + 1 < out.pcm.length; i += 2) peak = Math.max(peak, Math.abs(out.pcm.readInt16LE(i)));
      row.peak = peak; // near 0 = silent clip
      Object.assign(row, await withRetry(() => transcribe(wav)));
    } catch (e) {
      row.error = e.message.slice(0, 300);
    }
    console.log(JSON.stringify(row));
    results.push(row);
    writeFileSync(`${outDir}/results.json`, JSON.stringify(results, null, 2));
  }
}
