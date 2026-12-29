// Records the example family's voiceovers with Gemini TTS, through the Batch API
// only (half price; Google allows up to 24 hours).
//   node scripts/demo-family-audio.mjs submit --confirm-spend   send what is not yet sent
//   node scripts/demo-family-audio.mjs collect                  check and save what is ready
//   node scripts/demo-family-audio.mjs check-arabic --confirm-spend
//        listens back to the Arabic clips; run it again to read the answers
// Then publish again. audio-batches.json remembers every batch, so a stopped
// run carries on and nothing is paid for twice. A clip that fails its check is
// not saved; after collect, submit again to record just the missing ones.
// Needs GEMINI_API_KEY in .secret.local, application default credentials, ffmpeg.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";
import { TTS_PROVIDERS, ttsPayloadForKind } from "../agents/tts.js";
import { geminiApiKey, toMp3 } from "./wikido-gemini-voice.mjs";
import {
  CONTENT_DIR, TTS_MODEL, CHECK_MODEL, buildDocuments, validate, estimateCost, loadAudio, loadSilent, checkClip, compareArabic,
} from "./demo-family-lib.mjs";

const PROJECT = "homeschooling-b3e57";
const API = "https://generativelanguage.googleapis.com/v1beta";
const STATE = new URL("audio-batches.json", CONTENT_DIR);
const AUDIO = new URL("audio.json", CONTENT_DIR);
const REPORT = new URL("audio-check.json", CONTENT_DIR);
const json = (url, fallback) => (existsSync(url) ? JSON.parse(readFileSync(url, "utf8")) : fallback);
const write = (url, data) => writeFileSync(url, JSON.stringify(data, null, 2) + "\n");

const [command] = process.argv.slice(2);
if (!["submit", "collect", "check-arabic"].includes(command)) throw new Error("Say submit, collect or check-arabic.");
const confirmed = process.argv.includes("--confirm-spend");

const built = buildDocuments();
const errors = validate(built);
if (errors.length) throw new Error(`Content has ${errors.length} problem(s); run the dry run first.`);
const clips = built.manifest.clips;
const byId = new Map(clips.map((c) => [c.id, c]));
const audio = loadAudio();
const silent = new Set(loadSilent().map((s) => s.id));
const state = json(STATE, { model: TTS_MODEL, batches: [] });
const report = json(REPORT, { failed: {}, arabic: {} });
const apiKey = geminiApiKey();

const synthParams = (c) => ({ ...ttsPayloadForKind(c.speak, c.kind, "gemini", TTS_MODEL), voiceName: c.voice, model: TTS_MODEL, apiKey });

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

// Sends requests in batches of 40 (keeps each reply, with inline audio,
// manageable) and notes each one as soon as Google accepts it.
async function submit(model, list, label, items, build) {
  for (let i = 0; i < items.length; i += 40) {
    const chunk = items.slice(i, i + 40);
    const requests = await Promise.all(chunk.map(async (c) => ({ request: await build(c), metadata: { key: c.id } })));
    const op = await google(`models/${model}:batchGenerateContent`,
      { batch: { display_name: `${label}-${list.length + 1}`, input_config: { requests: { requests } } } });
    list.push({ name: op.name, ids: chunk.map((c) => c.id) });
    write(STATE, state);
    console.log("submitted", op.name, chunk.length);
  }
}

// Waits for every batch not yet read and hands each reply to `use`.
async function collect(list, use) {
  const pending = new Set(list.filter((b) => !b.collected));
  while (pending.size) {
    for (const batch of pending) {
      let op;
      try { op = await google(batch.name); } catch (e) { console.log("poll failed", String(e.message).slice(0, 160)); continue; }
      const status = op.metadata?.state || "";
      if (!op.done && !/SUCCEEDED|FAILED|CANCELLED|EXPIRED/.test(status)) continue;
      pending.delete(batch);
      const replies = (op.response || op.metadata?.output)?.inlinedResponses?.inlinedResponses || [];
      if (!replies.length) console.log(batch.name, status, op.error?.message || "no replies");
      for (const [n, reply] of replies.entries()) {
        const clip = byId.get(reply.metadata?.key ?? batch.ids[n]);
        if (!clip) continue;
        try {
          if (!reply.response) throw new Error(reply.error?.message || "no reply");
          await use(clip, reply.response);
        } catch (e) { report.failed[clip.id] = String(e.message).slice(0, 200); }
      }
      batch.collected = true;
      write(STATE, state);
      write(REPORT, report);
      console.log("collected", batch.name);
    }
    if (pending.size) await new Promise((r) => setTimeout(r, 60000));
  }
}

if (command === "submit") {
  const sent = new Set(state.batches.filter((b) => !b.collected).flatMap((b) => b.ids));
  const todo = clips.filter((c) => c.speak && !audio[c.id] && !silent.has(c.id) && !sent.has(c.id));
  const cost = estimateCost(todo);
  console.log(`${todo.length} clips, about $${cost.total.until2026} (until 2026-12-31) or $${cost.total.from2027} (from 2027), with the Arabic check`);
  if (!todo.length) process.exit(0);
  if (!confirmed) throw new Error("Add --confirm-spend to send them.");
  await submit(TTS_MODEL, state.batches, "demo-family-audio", todo, requestFor);
  process.exit(0);
}

initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.firebasestorage.app` });
const bucket = getStorage().bucket();
const file = (id) => bucket.file(`demo-family/audio/${id}.mp3`);

if (command === "check-arabic") {
  state.check ||= [];
  const sent = new Set(state.check.flatMap((b) => b.ids));
  const todo = clips.filter((c) => c.lang === "ar" && audio[c.id] && !sent.has(c.id));
  if (todo.length) {
    if (!confirmed) throw new Error(`Add --confirm-spend to check ${todo.length} Arabic clips.`);
    await submit(CHECK_MODEL, state.check, "demo-family-arabic-check", todo, async (c) => ({
      contents: [{ role: "user", parts: [
        // The intended text is not given, so the answer is what was really heard.
        { text: "Write exactly the Arabic that is spoken, fully vowelled with harakat. Output only the Arabic." },
        { inlineData: { mimeType: "audio/mpeg", data: (await file(c.id).download())[0].toString("base64") } },
      ] }],
    }));
  }
  await collect(state.check, async (clip, response) => {
    const heard = (response.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
    const difference = compareArabic(clip.speak, heard);
    if (difference) report.arabic[clip.id] = { wanted: clip.speak, heard, difference };
    else delete report.arabic[clip.id];
  });
  write(REPORT, report);
  console.log(`doubtful Arabic clips: ${Object.keys(report.arabic).length}`);
  Object.values(report.arabic).forEach((d) => console.log(`  ${d.wanted} → ${d.heard} (${d.difference})`));
  process.exit(0);
}

async function save(clip, mp3) {
  const path = `demo-family/audio/${clip.id}.mp3`;
  const token = randomUUID();
  await file(clip.id).save(mp3, { resumable: false, contentType: "audio/mpeg",
    metadata: { cacheControl: "public, max-age=86400", metadata: { firebaseStorageDownloadTokens: token } } });
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  audio[clip.id] = { url, provider: "gemini", model: TTS_MODEL, voiceName: clip.voice };
  write(AUDIO, audio);
}

await collect(state.batches, async (clip, response) => {
  if (audio[clip.id]) return;
  const out = await TTS_PROVIDERS.gemini.synth({ ...synthParams(clip), fetchImpl: async () => ({ ok: true, json: async () => response }) });
  const wrong = checkClip(Buffer.from(out.pcm), out.sampleRate, clip);
  if (wrong) throw new Error(wrong);
  await save(clip, toMp3(out));
  delete report.failed[clip.id];
});

// Paragraphs and whole stories are the sentence recordings put end to end.
for (const clip of clips.filter((c) => c.composeFrom && !audio[c.id])) {
  if (!clip.composeFrom.every((id) => audio[id])) continue;
  const parts = await Promise.all(clip.composeFrom.map(async (id) => (await file(id).download())[0]));
  await save(clip, Buffer.concat(parts));
}

write(REPORT, report);
const missing = clips.filter((c) => !audio[c.id] && !silent.has(c.id)).length;
console.log(`done: ${Object.keys(audio).length} recordings saved, ${missing} missing, ${Object.keys(report.failed).length} failed their check`);
Object.entries(report.failed).slice(0, 30).forEach(([id, why]) => console.log(`  ${id} ${byId.get(id)?.speak?.slice(0, 50)}: ${why}`));
process.exit(0);
