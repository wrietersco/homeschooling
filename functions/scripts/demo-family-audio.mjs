// Records the example family's voiceovers with Gemini TTS, through the Batch API
// only (half price; Google allows up to 24 hours).
//   node scripts/demo-family-audio.mjs submit --confirm-spend
//   node scripts/demo-family-audio.mjs collect
// Then publish again. `collect` uploads to Storage (demo-family/audio/) and notes
// each address in content/demo-family/audio.json, which the publish script reads.
// Needs GEMINI_API_KEY in .secret.local, application default credentials, ffmpeg.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";
import { TTS_PROVIDERS, ttsPayloadForKind } from "../agents/tts.js";
import { geminiApiKey, toMp3 } from "./wikido-gemini-voice.mjs";
import { CONTENT_DIR, buildDocuments, validate, estimateCost, loadAudio } from "./demo-family-lib.mjs";

const MODEL = "gemini-3.8-flash-tts";
const PROJECT = "homeschooling-b3e57";
const API = "https://generativelanguage.googleapis.com/v1beta";
const STATE = new URL("audio-batches.json", CONTENT_DIR);
const AUDIO = new URL("audio.json", CONTENT_DIR);

const [command] = process.argv.slice(2);
if (!["submit", "collect"].includes(command)) throw new Error("Say submit or collect.");

const built = buildDocuments();
const errors = validate(built);
if (errors.length) throw new Error(`Content has ${errors.length} problem(s); run the dry run first.`);
const clips = built.manifest.clips;
const audio = loadAudio();
const apiKey = geminiApiKey();

const synthParams = (c) => ({ ...ttsPayloadForKind(c.speak, c.kind, "gemini", MODEL), voiceName: c.voice, model: MODEL, apiKey });

async function google(path, body) {
  const res = await fetch(`${API}/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 400)}`);
  return res.json();
}

// The exact body a live call would send, captured instead of sent.
async function requestFor(clip) {
  let body;
  await TTS_PROVIDERS.gemini.synth({ ...synthParams(clip), fetchImpl: async (_url, init) => {
    body = JSON.parse(init.body);
    throw new Error("captured");
  } }).catch(() => {});
  if (!body) throw new Error("could not build the request");
  return body;
}

if (command === "submit") {
  if (existsSync(STATE)) throw new Error("Batches are already waiting (audio-batches.json). Run collect.");
  const todo = clips.filter((c) => c.speak && !audio[c.id]);
  const cost = estimateCost(todo);
  console.log(`${todo.length} clips, about $${cost.usd[MODEL].until2026} (until 2026-12-31) or $${cost.usd[MODEL].from2027} (from 2027)`);
  if (!process.argv.includes("--confirm-spend")) throw new Error("Add --confirm-spend to send them.");
  const batches = [];
  for (let i = 0; i < todo.length; i += 40) { // keeps each reply (inline audio) manageable
    const chunk = todo.slice(i, i + 40);
    const requests = await Promise.all(chunk.map(async (c) => ({ request: await requestFor(c), metadata: { key: c.id } })));
    const op = await google(`models/${MODEL}:batchGenerateContent`,
      { batch: { display_name: `demo-family-audio-${i / 40 + 1}`, input_config: { requests: { requests } } } });
    batches.push({ name: op.name, ids: chunk.map((c) => c.id) });
    writeFileSync(STATE, JSON.stringify({ model: MODEL, batches }));
    console.log("submitted", op.name, chunk.length);
  }
  process.exit(0);
}

initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.firebasestorage.app` });
const bucket = getStorage().bucket();
const byId = new Map(clips.map((c) => [c.id, c]));

async function save(clip, mp3) {
  const path = `demo-family/audio/${clip.id}.mp3`;
  const token = randomUUID();
  await bucket.file(path).save(mp3, { resumable: false, contentType: "audio/mpeg",
    metadata: { cacheControl: "public, max-age=86400", metadata: { firebaseStorageDownloadTokens: token } } });
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  audio[clip.id] = { url, provider: "gemini", model: MODEL, voiceName: clip.voice };
  writeFileSync(AUDIO, JSON.stringify(audio, null, 2) + "\n");
}

const state = JSON.parse(readFileSync(STATE, "utf8"));
const pending = new Set(state.batches);
const failed = [];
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
      const clip = byId.get(reply.metadata?.key ?? batch.ids[n]);
      if (!clip || audio[clip.id]) continue;
      try {
        if (!reply.response) throw new Error(reply.error?.message || "no reply");
        const out = await TTS_PROVIDERS.gemini.synth({ ...synthParams(clip), fetchImpl: async () => ({ ok: true, json: async () => reply.response }) });
        await save(clip, toMp3(out));
      } catch (e) { failed.push(`${clip.id}: ${String(e.message).slice(0, 160)}`); }
    }
    console.log("collected", batch.name);
  }
  if (pending.size) await new Promise((r) => setTimeout(r, 60000));
}

// Paragraphs and whole stories are the sentence recordings put end to end.
for (const clip of clips.filter((c) => c.composeFrom && !audio[c.id])) {
  if (!clip.composeFrom.every((id) => audio[id])) { failed.push(`${clip.id}: waiting for its parts`); continue; }
  const parts = await Promise.all(clip.composeFrom.map(async (id) => (await bucket.file(`demo-family/audio/${id}.mp3`).download())[0]));
  await save(clip, Buffer.concat(parts));
}

const left = clips.filter((c) => !audio[c.id]).length;
console.log(`done: ${Object.keys(audio).length} recordings, ${left} missing, ${failed.length} failed`);
failed.slice(0, 20).forEach((f) => console.log(f));
// All batches are in; removing the note lets `submit` send only what is still missing.
const { unlinkSync } = await import("node:fs");
unlinkSync(STATE);
process.exit(0);
