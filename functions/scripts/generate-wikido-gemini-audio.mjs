// Records Gemini speech for the picture worlds (globe worlds are skipped):
// scene narration and spot cards, plus, for cards with a fact, the fact alone
// (hotspot.factAudio) and the card without it (hotspot.bodyAudio) for the book. New files are named *.gemini.mp3 so earlier
// recordings stay in Storage. Safe to re-run: finished clips are skipped.
//   node scripts/generate-wikido-gemini-audio.mjs [--limit N] [--topic id]
// Half price through the Batch API (Google allows up to 24 hours):
//   --batch submit   sends the unrecorded clips, remembers them in --state <file>
//   --batch collect  waits for the batches, then saves and wires the audio
// Needs application default credentials, GEMINI_API_KEY in .secret.local, ffmpeg.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { TTS_PROVIDERS, resolveTtsSelection, ttsPayloadForKind, pcmToWav, synthesizeSpeakable } from "../agents/tts.js";
import { loadAgentConfig } from "../agents/agentConfig.js";
import { wikidoClipText, wikidoTtsEvent, recordWikidoCost } from "../agents/wikido.js";
import { parseUsage } from "../agents/llm.js";
import { COLLECTION, readTopic, mutateScene } from "../lib/wikidoStore.js";
import { enforcePaidTtsCapacity } from "../platform/quota.js";

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : ""; };
const limit = Number(arg("--limit")) || Infinity;
const only = arg("--topic");
const batchMode = arg("--batch");
const stateFile = arg("--state") || "wikido-audio-batches.json";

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

const synthParams = (job) => ({ ...ttsPayloadForKind(job.text, "story", "gemini", model), voiceName, model, apiKey });

// No signed-in user here, so the cost lands on the "platform" family. Writes run
// alongside the recording and are awaited once at the end.
const costWrites = [];
const logCost = (out, extra = {}) => costWrites.push(
  recordWikidoCost(db, null, wikidoTtsEvent(out, { model, source: "generate-wikido-gemini-audio", ...extra })),
);

async function record(job) {
  await enforcePaidTtsCapacity(db, model);
  const out = await synthesizeSpeakable(TTS_PROVIDERS.gemini.synth, synthParams(job));
  logCost(out);
  await save(job, out);
}

async function save(job, out) {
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

// ── Batch API ────────────────────────────────────────────────────────────────
const API = "https://generativelanguage.googleapis.com/v1beta";
async function google(path, body) {
  const res = await fetch(`${API}/${path}`, { method: body ? "POST" : "GET",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 400)}`);
  return res.json();
}

// the exact body the live path would send, captured instead of sent
async function requestFor(job) {
  let body;
  await TTS_PROVIDERS.gemini.synth({ ...synthParams(job), fetchImpl: async (_url, init) => {
    body = JSON.parse(init.body);
    throw new Error("captured");
  } }).catch(() => {});
  if (!body) throw new Error("could not build the request");
  return body;
}

if (batchMode === "submit") {
  const todo = jobs.slice(0, limit);
  const batches = [];
  for (let i = 0; i < todo.length; i += 40) { // keeps each reply (inline audio) manageable
    const chunk = todo.slice(i, i + 40);
    const requests = await Promise.all(chunk.map(async (job, k) => ({ request: await requestFor(job), metadata: { key: String(k) } })));
    const op = await google(`models/${model}:batchGenerateContent`,
      { batch: { display_name: `wikido-audio-${i / 40 + 1}`, input_config: { requests: { requests } } } });
    batches.push({ name: op.name, jobs: chunk });
    writeFileSync(stateFile, JSON.stringify({ model, batches }));
    console.log("submitted", op.name, chunk.length);
  }
  process.exit(0);
}

if (batchMode === "collect") {
  const state = JSON.parse(readFileSync(stateFile, "utf8"));
  const pending = new Set(state.batches);
  let ok = 0;
  const failed = [];
  const wanted = new Set(jobs.map((j) => `${j.topicId}/${j.sceneId}/${j.hotspotId}/${j.field}`));
  while (pending.size) {
    for (const batch of pending) {
      let op;
      try { op = await google(batch.name); } catch (e) { console.log("poll failed", String(e.message).slice(0, 160)); continue; }
      const status = op.metadata?.state || "";
      if (!op.done && !/SUCCEEDED|FAILED|CANCELLED|EXPIRED/.test(status)) continue;
      pending.delete(batch);
      const replies = (op.response || op.metadata?.output)?.inlinedResponses?.inlinedResponses || [];
      if (!replies.length) { failed.push(`${batch.name}: ${status} ${op.error?.message || ""}`); continue; }
      for (const [n, reply] of replies.entries()) {
        const job = batch.jobs[Number(reply.metadata?.key ?? n)];
        if (!job || !wanted.has(`${job.topicId}/${job.sceneId}/${job.hotspotId}/${job.field}`)) continue;
        try {
          if (!reply.response) throw new Error(reply.error?.message || "no reply");
          let out;
          try {
            out = await TTS_PROVIDERS.gemini.synth({ ...synthParams(job),
              fetchImpl: async () => ({ ok: true, json: async () => reply.response }) });
          } finally { // an unusable reply is billed too
            logCost(out || { usage: parseUsage(reply.response.usageMetadata) }, {
              model: state.model, batch: true, at: op.metadata?.endTime,
              eventId: createHash("sha256").update(`${batch.name}/${reply.metadata?.key ?? n}`).digest("hex").slice(0, 32),
            });
          }
          await save(job, out);
          ok++;
        } catch (e) { failed.push(`${job.topicId}/${job.sceneId}/${job.hotspotId}/${job.field}: ${String(e.message).slice(0, 160)}`); }
      }
      console.log("collected", batch.name, "saved so far", ok);
    }
    if (pending.size) await new Promise((r) => setTimeout(r, 60000));
  }
  console.log("done", ok, "failed", failed.length);
  failed.slice(0, 20).forEach((f) => console.log(f));
  await Promise.all(costWrites);
  process.exit(0);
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
await Promise.all(costWrites);
console.log("done", ok, "failed", failed.length);
failed.slice(0, 20).forEach((f) => console.log(f));
