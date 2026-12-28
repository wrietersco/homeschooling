#!/usr/bin/env node
// Pictures and recordings for a branch of scenes (--set impacts, the default, or
// --set solar-system), into content/wikido/<folder>/ where add-wikido-branch.mjs
// reads them.
//
//   node functions/scripts/make-wikido-branch-assets.mjs --art [--scene <id>]   Gemini, paid per picture
//   node functions/scripts/make-wikido-branch-assets.mjs --audio [--scene <id>]
//
// The set names its voice: local Kokoro (free), or Gemini (paid, needs
// application default credentials and ffmpeg; files are *.gemini.mp3).
//
// Existing files are kept; --force remakes them. --shard 0/3 does a third.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { branchSet } from "./wikido-branch-sets.mjs";
import { branchAssets } from "./wikido-branch.mjs";
import { composeSceneArtPrompt } from "../lib/wikidoPack.js";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name, fallback = "") => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const repo = resolve(fileURLToPath(import.meta.url), "../../..");
const set = await branchSet(value("set", "impacts"));
const { data } = set;
const dir = join(repo, "content", "wikido", set.folder);
const only = value("scene");
const wanted = branchAssets(data).filter((a) =>
  (flag("art") ? a.field === "image" : flag("audio") ? a.field !== "image" : false) &&
  (!only || a.sceneId === only) && (flag("force") || !existsSync(join(dir, a.path))));
// --shard 0/3 takes every third file, so several processes can share the work
const [shard, shards] = value("shard", "0/1").split("/").map(Number);
const todo = wanted.filter((_, i) => i % shards === shard);
console.log(`${todo.length} file(s) to make`);
const save = (asset, bytes) => {
  const file = join(dir, asset.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
};

if (flag("art")) {
  const secrets = readFileSync(join(repo, "functions", ".secret.local"), "utf8");
  const key = process.env.GEMINI_API_KEY || secrets.match(/^GEMINI_API_KEY=(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error("No GEMINI_API_KEY");
  for (const asset of todo) {
    const scene = data.scenes[asset.sceneId];
    const prompt = composeSceneArtPrompt({ artStyle: data.artStyle, artPrompt: scene.artPrompt });
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9" } } }),
    });
    if (!res.ok) {
      console.log(`✗ ${asset.sceneId}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
      process.exit(1);
    }
    const part = (await res.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!part) { console.log(`✗ ${asset.sceneId}: no picture returned`); continue; }
    save(asset, Buffer.from(part.inlineData.data, "base64"));
    console.log(`✓ ${asset.sceneId} (${part.inlineData.mimeType})`);
  }
}

if (flag("audio") && set.voice === "gemini") {
  const { initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const { loadGeminiVoice, toMp3, plausibleLength, runVoicePool } = await import("./wikido-gemini-voice.mjs");
  initializeApp({ projectId: "homeschooling-b3e57" });
  const voice = await loadGeminiVoice(getFirestore(), "make-wikido-branch-assets");
  console.log("model", voice.model, "voice", voice.voiceName);
  const result = await runVoicePool(todo, async (asset) => {
    const text = (data.geminiSpokenAs || []).reduce((t, [from, to]) => t.replace(from, to), asset.text);
    const out = await voice.speak(text);
    const seconds = out.pcm.length / (out.sampleRate * 2);
    if (!plausibleLength(seconds, text)) throw new Error(`${asset.path}: implausible length ${seconds.toFixed(1)}s for ${text.length} characters`);
    save(asset, toMp3(out));
  }, { onDone: (n) => { if (n % 20 === 0 || n === todo.length) console.log(`✓ ${n}/${todo.length}`); } });
  await voice.flush();
  console.log("usage", JSON.stringify(voice.spent));
  console.log(`done ${result.ok}, failed ${result.failed.length}`);
  for (const f of result.failed) console.log(`✗ ${f.job.path}: ${f.message}`);
  if (result.stopped) console.log(`✗ STOPPED: ${result.stopped}`);
  process.exit(result.failed.length || result.stopped ? 1 : 0);
}

if (flag("audio")) {
  const { KokoroTTS } = await import("kokoro-js");
  const lamejs = (await import("@breezystack/lamejs")).default;
  const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8" });
  let done = 0;
  for (const asset of todo) {
    const text = data.spokenAs.reduce((t, [from, to]) => t.replace(from, to), asset.text);
    // Kokoro stops at about 500 phonemes, so long cards are spoken sentence by sentence
    const parts = text.split(/(?<=[.!?])\s+/).filter((p) => p.trim());
    const chunks = [];
    let rate = 24000;
    for (const part of parts) {
      const out = await tts.generate(part.trim(), { voice: "af_heart", speed: 1 });
      rate = out.sampling_rate;
      chunks.push(Int16Array.from(out.audio, (v) => Math.max(-1, Math.min(1, v)) * 0x7fff));
      chunks.push(new Int16Array(Math.round(rate * 0.18)));
    }
    const encoder = new lamejs.Mp3Encoder(1, rate, 64);
    const mp3 = [];
    for (const samples of chunks) {
      for (let i = 0; i < samples.length; i += 1152) {
        const out = encoder.encodeBuffer(samples.subarray(i, i + 1152));
        if (out.length) mp3.push(Buffer.from(out));
      }
    }
    mp3.push(Buffer.from(encoder.flush()));
    save(asset, Buffer.concat(mp3));
    done += 1;
    if (done % 20 === 0 || done === todo.length) console.log(`✓ ${done}/${todo.length}`);
  }
}
