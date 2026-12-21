// Records Gemini speech for the picture worlds (globe worlds are skipped):
// scene narration and spot cards, plus, for cards with a fact, the fact alone
// (hotspot.factAudio) and the card without it (hotspot.bodyAudio) for the book. New files are named *.gemini.mp3 so earlier
// recordings stay in Storage. Safe to re-run: finished clips are skipped.
//   node scripts/generate-wikido-gemini-audio.mjs [--limit N] [--topic id]
// Needs application default credentials, GEMINI_API_KEY in .secret.local, ffmpeg.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { TTS_PROVIDERS, resolveTtsSelection, ttsPayloadForKind, pcmToWav, synthesizeSpeakable } from "../agents/tts.js";
import { loadAgentConfig } from "../agents/agentConfig.js";
import { wikidoClipText } from "../agents/wikido.js";
import { COLLECTION, readTopic, mutateScene } from "../lib/wikidoStore.js";
import { enforcePaidTtsCapacity } from "../platform/quota.js";

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : ""; };
const limit = Number(arg("--limit")) || Infinity;
const only = arg("--topic");

const PROJECT = "homeschooling-b3e57";
initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.firebasestorage.app` });
const db = getFirestore();
const bucket = getStorage().bucket();
const apiKey = readFileSync(new URL("../.secret.local", import.meta.url), "utf8").match(/^GEMINI_API_KEY=(.+)$/m)[1].trim().replace(/^["']|["']$/g, "");

const config = await loadAgentConfig(db, "tts");
const { model, voiceName } = resolveTtsSelection({ config: { ...config, provider: "gemini" }, isAvailable: (p) => p === "gemini" });
console.log("model", model, "voice", voiceName);

// same wording the book shows under the flap
const tidy = (f) => f.replace(/^\s*(did you know(\s+that)?[\s,:?!]*|fun fact[\s,:!]*)/i, "").replace(/^./, (m) => m.toUpperCase());

const jobs = [];
for (const d of (await db.collection(COLLECTION).get()).docs) {
  if (only && d.id !== only) continue;
  if (d.data().view === "globe" || d.data().status !== "published") continue;
  const topic = await readTopic(db, d.id);
  const pack = topic.pack || topic.data || topic;
  const done = (url) => String(url || "").includes(".gemini.mp3");
  for (const [sceneId, scene] of Object.entries(pack.scenes)) {
    const add = (hotspotId, field, text) => jobs.push({ topicId: d.id, sceneId, hotspotId, field, text });
    if (!done(scene.audio)) add("", "audio", wikidoClipText(scene, ""));
    for (const h of scene.hotspots || []) {
      if (!done(h.audio)) add(h.id, "audio", wikidoClipText(scene, h.id));
      if (h.info?.fact && !done(h.factAudio)) add(h.id, "factAudio", tidy(h.info.fact));
      // the card without its fact, so the book's "Read this" keeps the secret
      if (h.info?.fact && !done(h.bodyAudio)) add(h.id, "bodyAudio", wikidoClipText({ ...scene, hotspots: [{ ...h, info: { ...h.info, fact: "" } }] }, h.id));
    }
  }
}
console.log("clips to record:", jobs.length);

async function record(job) {
  await enforcePaidTtsCapacity(db, model);
  const { text, instructions } = ttsPayloadForKind(job.text, "story", "gemini", model);
  const out = await synthesizeSpeakable(TTS_PROVIDERS.gemini.synth, { text, voiceName, model, apiKey, instructions });
  const ff = spawnSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-b:a", "64k", "-f", "mp3", "pipe:1"],
    { input: pcmToWav(out.pcm, { sampleRate: out.sampleRate }), maxBuffer: 64 * 1024 * 1024 });
  if (ff.status !== 0 || !ff.stdout.length) throw new Error("ffmpeg failed: " + ff.stderr);
  const name = [job.sceneId, job.hotspotId, { factAudio: "fact", bodyAudio: "body" }[job.field], "gemini", "mp3"].filter(Boolean).join(".");
  const path = `wikido/${job.topicId}/audio/${name}`;
  const token = randomUUID();
  await bucket.file(path).save(ff.stdout, { resumable: false, contentType: "audio/mpeg",
    metadata: { cacheControl: "public, max-age=86400", metadata: { firebaseStorageDownloadTokens: token } } });
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  const patch = job.field === "audio" ? { audio: url, audioEngine: "paid" } : { [job.field]: url };
  await mutateScene(db, job.topicId, job.sceneId, (scene) => {
    if (!scene) throw new Error("scene gone");
    if (!job.hotspotId) return { ...scene, ...patch };
    return { ...scene, hotspots: scene.hotspots.map((h) => (h.id === job.hotspotId ? { ...h, ...patch } : h)) };
  });
}

const queue = jobs.slice(0, limit);
let ok = 0, failed = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job; (job = queue.shift()); ) {
    for (let attempt = 1; ; attempt++) {
      try { await record(job); if (++ok % 25 === 0) console.log("recorded", ok); break; }
      catch (e) {
        if (attempt < 5) { await new Promise((r) => setTimeout(r, attempt * 8000)); continue; }
        failed.push(`${job.topicId}/${job.sceneId}/${job.hotspotId}/${job.field}: ${String(e.message || e).slice(0, 160)}`);
        break;
      }
    }
  }
}));
console.log("done", ok, "failed", failed.length);
failed.slice(0, 20).forEach((f) => console.log(f));
