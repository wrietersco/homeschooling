// Pre-generate Sound Splash's speech and publish only verified clips.
//
// Two sets, each with its own Storage path and manifest:
//   words  every decodable and heart word (web/src/lib/phonicsData.js)
//   hints  every sentence the help can speak (web/src/lib/phonicsSentences.js)
// Each is voiced with the teacher voice, transcribed blind, and kept only when
// the transcriber hears exactly that text. Failures are listed for a human to
// listen to. Billed API calls (one synthesis + one transcription per try).
//
//   cd functions
//   node --env-file=.secret.local scripts/generate-phonics-word-audio.mjs <outDir>
//     --set words|hints      which set (default words); use one <outDir> per set
//     --words said,was,cat   only these words (words set; default: all)
//     --only 5               only the first 5 pending items (to try a set)
//     --tries 3              renders per word before giving up
//     --concurrency 1        words worked on at once
//     --force                redo words that already passed in <outDir>
//     --retry-failed         give words that failed in <outDir> fresh renders
//     --pause 0              ms to wait before the next try after one gave no clip
//     --stop-fallback        after the last try fails, one more render of "word."
//     --upload               ALSO upload passing clips + manifest to Storage
//     --bucket <name>        default homeschooling-b3e57.firebasestorage.app
//     --voice Leda  --model gemini-2.5-flash-preview-tts  --stt gemini-2.5-flash
//
// Output in <outDir>:
//   clips/…wav       passing clips        manifest.json   what the app reads
//   failed/…wav      rejected renders     report.md       what to listen to
//
// Without --upload nothing leaves this machine except the API calls. Uploading
// needs Google Cloud default credentials, or FIREBASE_STORAGE_EMULATOR_HOST for
// the local emulator. A rate limit or outage that outlasts the retries stops the
// run (nothing is uploaded, the word is not marked failed): run it again later.
// Re-running skips words already judged (passed or failed), so
// `<outDir> --upload` publishes an earlier run without paying again.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { PHONICS_WORD_KIND, TTS_PROVIDERS, isPlausibleClip, pcmToWav, synthesizeSpeakable, ttsPayloadForKind } from "../agents/tts.js";
import { HEART_WORDS, WORDS } from "../../web/src/lib/phonicsData.js";
import { ALL_SENTENCES } from "../../web/src/lib/phonicsSentences.js";
import { HINT_CLIP_ROOT, HINT_MANIFEST_PATH, WORD_CLIP_ROOT, WORD_MANIFEST_PATH } from "../../web/src/lib/phonicsWordAudio.js";
import { isPlausibleSentence, judgeClip, transcribe } from "./phonicsClipCheck.mjs";

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    set: { type: "string", default: "words" },
    words: { type: "string" },
    only: { type: "string" },
    tries: { type: "string", default: "3" },
    force: { type: "boolean", default: false },
    concurrency: { type: "string", default: "1" },
    "retry-failed": { type: "boolean", default: false },
    pause: { type: "string", default: "0" },
    "stop-fallback": { type: "boolean", default: false },
    upload: { type: "boolean", default: false },
    bucket: { type: "string", default: "homeschooling-b3e57.firebasestorage.app" },
    voice: { type: "string", default: "Leda" },
    model: { type: "string", default: TTS_PROVIDERS.gemini.defaultModel },
    stt: { type: "string", default: "gemini-2.5-flash" },
  },
});
const outDir = positionals[0];
if (!outDir) throw new Error("usage: generate-phonics-word-audio.mjs <outDir> [--words a,b] [--upload] …");

const allWords = [...new Set([...HEART_WORDS.keys(), ...WORDS])].sort();
const SETS = {
  words: { root: WORD_CLIP_ROOT, manifestPath: WORD_MANIFEST_PATH, all: allWords, sentence: false },
  hints: { root: HINT_CLIP_ROOT, manifestPath: HINT_MANIFEST_PATH, all: ALL_SENTENCES, sentence: true },
};
const set = SETS[opt.set];
if (!set) throw new Error(`--set must be one of ${Object.keys(SETS).join(", ")}`);
if (opt.words && set.sentence) throw new Error("--words only applies to the words set");
const items = opt.words ? opt.words.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean) : set.all;
const unknown = items.filter((w) => !set.all.includes(w));
if (unknown.length) throw new Error(`not in the word list: ${unknown.join(", ")}`);
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const tries = Math.max(1, Number(opt.tries) || 1);

mkdirSync(path.join(outDir, "clips"), { recursive: true });
mkdirSync(path.join(outDir, "failed"), { recursive: true });
const manifestFile = path.join(outDir, "manifest.json");
const resultsFile = path.join(outDir, "results.json");
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);

let manifest = readJson(manifestFile, { version: 1, set: opt.set, voice: opt.voice, clips: {} });
if ((manifest.set ?? "words") !== opt.set) throw new Error(`${outDir} holds the ${manifest.set ?? "words"} set; use another folder.`);
if (manifest.voice !== opt.voice) throw new Error(`${outDir} holds ${manifest.voice} clips; use another folder for ${opt.voice}.`);
const results = readJson(resultsFile, {});
const localClip = (storagePath) => path.join(outDir, "clips", path.basename(storagePath));
const save = () => {
  manifest.generatedAt = new Date().toISOString();
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  writeFileSync(resultsFile, JSON.stringify(results, null, 2));
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isOutage = (e) => / (429|500|502|503|504)\b|fetch failed|ECONNRESET|ETIMEDOUT/.test(e.message);
async function withBackoff(fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (!isOutage(e)) throw e;
      if (attempt >= 5) throw Object.assign(e, { outage: true });
      await sleep(attempt * 20_000);
    }
  }
}

const isDone = (w) => manifest.clips[w]
  ? existsSync(localClip(manifest.clips[w]))
  : results[w]?.passed === false && !opt["retry-failed"];
const pending = items
  .filter((w) => opt.force || !isDone(w))
  .slice(0, opt.only ? Number(opt.only) : undefined);
const apiKey = process.env.GEMINI_API_KEY;
if (pending.length && !apiKey) throw new Error("GEMINI_API_KEY is not set (use --env-file).");

let done = 0;
let outage = null;
const queue = [...pending];
const plausible = set.sentence ? isPlausibleSentence : isPlausibleClip;
async function renderWord(word) {
  const attempts = [];
  delete manifest.clips[word];
  // Same request the app's live path makes: the bare word, no tone cue.
  const { text } = ttsPayloadForKind(word, PHONICS_WORD_KIND, "gemini", opt.model);
  const lastTry = tries + (opt["stop-fallback"] ? 1 : 0);
  for (let t = 1; t <= lastTry && !manifest.clips[word]; t++) {
    // The extra render adds only a full stop, which cannot be read out as words.
    const fallback = t > tries;
    const spoken = fallback && !/[.!?]$/.test(word) ? `${word}.` : text;
    if (t > 1 && !attempts.at(-1).file) await sleep(Number(opt.pause) || 0);
    try {
      const out = await withBackoff(() => synthesizeSpeakable(
        TTS_PROVIDERS.gemini.synth,
        { text: spoken, voiceName: opt.voice, model: opt.model, apiKey },
        { plainText: fallback ? spoken : word, cueRetry: false, isPlausible: (clip) => plausible(word, clip) },
      ));
      const wav = pcmToWav(out.pcm, { sampleRate: out.sampleRate });
      const heard = await withBackoff(() => transcribe(wav, { apiKey, model: opt.stt }));
      const reasons = judgeClip(word, out, heard, { sentence: set.sentence });
      const name = `${slug(word)}.${createHash("sha256").update(wav).digest("hex").slice(0, 8)}.wav`;
      if (reasons.length) {
        const file = `failed/${slug(word)}-${t}.wav`;
        writeFileSync(path.join(outDir, file), wav);
        attempts.push({ reasons, file, fallback });
      } else {
        writeFileSync(path.join(outDir, "clips", name), wav);
        manifest.clips[word] = `${set.root}/${opt.voice}/${name}`;
        attempts.push({ reasons: [], file: `clips/${name}`, fallback });
      }
    } catch (e) {
      // Not the word's fault: leave it pending and stop the run.
      if (e.outage) throw e;
      attempts.push({ reasons: [e.message.slice(0, 200)], fallback });
    }
  }
  results[word] = { passed: Boolean(manifest.clips[word]), attempts };
  console.log(`[${++done}/${pending.length}] ${word}: ${results[word].passed ? "ok" : "FAILED"} (${attempts.length} tries)`);
  save();
}
const worker = async () => {
  while (queue.length && !outage) {
    const word = queue.shift();
    try {
      await renderWord(word);
    } catch (e) {
      if (!e.outage) throw e;
      delete results[word];
      outage ??= e;
    }
  }
};
await Promise.all(Array.from({ length: Math.max(1, Number(opt.concurrency) || 1) }, worker));
save();
if (outage) {
  console.error(`Stopped after ${done}/${pending.length} words: ${outage.message}\nRun the same command again to continue.`);
  process.exit(2);
}

// ── Report ────────────────────────────────────────────────────────────────────
const failed = Object.entries(results).filter(([, r]) => !r.passed);
const retried = Object.entries(results).filter(([, r]) => r.passed && r.attempts.length > 1);
const describe = (a) => `${a.file ? `\`${a.file}\`: ` : ""}${a.reasons.join("; ")}`;
writeFileSync(path.join(outDir, "report.md"), [
  `# Sound Splash ${opt.set === "hints" ? "hint sentence" : "word"} clips`,
  "",
  `Voice ${opt.voice}, ${opt.model}; checked blind by ${opt.stt}.`,
  `${Object.keys(manifest.clips).length} have a passing clip; ${failed.length} failed.`,
  "",
  "## Failed: listen to these",
  "",
  ...(failed.length
    ? failed.flatMap(([w, r]) => [`- **${w}**`, ...r.attempts.map((a) => `  - ${describe(a)}`)])
    : ["None."]),
  "",
  "## Passed after a rejected render",
  "",
  ...(retried.length
    ? retried.map(([w, r]) => `- **${w}**: ${r.attempts.slice(0, -1).map(describe).join(" · ")}`)
    : ["None."]),
  "",
].join("\n"));
console.log(`${Object.keys(manifest.clips).length} passing clips, ${failed.length} failed. Report: ${path.join(outDir, "report.md")}`);

// ── Upload (only when asked) ──────────────────────────────────────────────────
if (opt.upload) {
  const { initializeApp } = await import("firebase-admin/app");
  const { getStorage } = await import("firebase-admin/storage");
  initializeApp({ projectId: "homeschooling-b3e57", storageBucket: opt.bucket });
  const bucket = getStorage().bucket();

  // Publishing only adds or replaces: every entry already listed stays, also for
  // an item that failed in this folder.
  const remote = bucket.file(set.manifestPath);
  const [exists] = await remote.exists();
  const published = exists ? JSON.parse((await remote.download())[0].toString("utf8")) : null;
  if (published && published.voice !== manifest.voice) {
    throw new Error(`The published manifest holds ${published.voice} clips; publishing ${manifest.voice} would drop them.`);
  }
  const clips = { ...published?.clips };
  const before = Object.keys(clips).length;

  for (const [word, storagePath] of Object.entries(manifest.clips)) {
    await bucket.upload(localClip(storagePath), {
      destination: storagePath,
      resumable: false,
      metadata: { contentType: "audio/wav", cacheControl: "public, max-age=31536000, immutable" },
    });
    clips[word] = storagePath;
  }
  // Manifest last, so it never points at a clip that isn't there yet.
  await remote.save(JSON.stringify({ ...manifest, clips }), {
    resumable: false,
    metadata: { contentType: "application/json", cacheControl: "no-cache" },
  });
  console.log(`Uploaded ${Object.keys(manifest.clips).length} clips; the manifest went from ${before} to ${Object.keys(clips).length} entries. Bucket: ${opt.bucket}`);
}
