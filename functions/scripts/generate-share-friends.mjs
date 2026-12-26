// Faces and voice lines of Fox, Panda and Frog for Break & Share
// (web/public/games/math/share/). Run once by a developer, look and listen,
// then commit the files; nothing is generated while a child plays.
//
//   cd functions
//   node scripts/generate-share-friends.mjs faces  [--raw dir] [--only fox-sad]
//   node scripts/generate-share-friends.mjs voices [--raw dir] [--only fox-none-1]
//   node scripts/generate-share-friends.mjs check          (transcribe, length, loudness)
//
// Finished files are kept; --only remakes one. Needs GEMINI_API_KEY (env or
// .secret.local) and ffmpeg. If you change a file, bump ASSET_V in share.js.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { synthesizePcm, pcmToWav } from "../agents/tts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "web", "public", "games", "math", "share");
const argOf = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : ""; };
const only = argOf("--only");
const raw = argOf("--raw") || path.join(tmpdir(), "share-friends-raw");
mkdirSync(out, { recursive: true });
mkdirSync(raw, { recursive: true });

const apiKey = process.env.GEMINI_API_KEY || readFileSync(path.join(root, "functions", ".secret.local"), "utf8")
  .match(/^GEMINI_API_KEY=(.+)$/m)[1].trim().replace(/^["']|["']$/g, "");

async function gemini(model, body) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json())?.candidates?.[0]?.content?.parts || [];
}
const inline = (mimeType, buf) => ({ inlineData: { mimeType, data: buf.toString("base64") } });

// ── Faces ───────────────────────────────────────────────────────────────────
const IMAGE_MODEL = "gemini-3.1-flash-image";
const LOOK = "Soft, rich 3D animated-film render, exactly the style, lighting and finish of the reference picture. " +
  "Head and top of the shoulders only, facing the camera, centred, the whole head and both ears inside the frame with a small margin. " +
  "Background: one perfectly flat solid pure magenta (#FF00FF), no shadow, no floor, no other objects, no text.";
const NEUTRAL = {
  fox: "Redraw this same fox character (same face, fur, eyes and teal scarf) with a calm, friendly neutral expression: mouth closed, a very slight smile.",
  panda: "Draw a cute young giant panda character as a friend of the fox in the reference, wearing a purple scarf, calm friendly neutral expression: mouth closed, a very slight smile.",
  frog: "Draw a cute young green frog character as a friend of the fox in the reference, wearing a yellow scarf, calm friendly neutral expression: mouth closed, a very slight smile.",
};
const EDIT = {
  happy: "Change only the expression to very happy: a big warm open-mouthed smile, eyes squeezed into joyful upward curves, raised brows. Kind, not mocking.",
  sad: "Change only the expression to gently sad: mouth clearly turned down, big droopy downcast eyes, inner brows raised and tilted, ears drooping a little. No tears, not scary.",
};
const KEEP = " Keep the same character, colours, scarf, head size, position, framing and the flat magenta background exactly.";

async function image(name, prompt, ref, refType = "image/png") {
  const file = path.join(raw, `${name}.png`);
  if (!existsSync(file) || only === name) {
    const parts = await gemini(IMAGE_MODEL, {
      contents: [{ parts: [inline(refType, ref), { text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } },
    });
    const part = parts.find((p) => p.inlineData);
    if (!part) throw new Error(`${name}: no image returned`);
    writeFileSync(file, await sharp(Buffer.from(part.inlineData.data, "base64")).png().toBuffer());
    console.log("drew", name);
  }
  return readFileSync(file);
}

// magenta → transparent, without a pink fringe
async function cutOut(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, soft = new Float32Array(W * H);
  for (let p = 0; p < W * H; p++) {
    const magenta = Math.min(data[p * 4], data[p * 4 + 2]) - data[p * 4 + 1];
    soft[p] = Math.max(0, Math.min(1, (170 - magenta) / 110));
  }
  const near = (x, y, reach) => {      // lowest opacity around a pixel
    let low = 1;
    for (let v = Math.max(0, y - reach); v <= Math.min(H - 1, y + reach); v++)
      for (let u = Math.max(0, x - reach); u <= Math.min(W - 1, x + reach); u++) low = Math.min(low, soft[v * W + u]);
    return low;
  };
  let left = W, top = H, right = 0, bottom = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x, i = p * 4;
    const alpha = soft[p] && near(x, y, 2);          // shave the outline, where the backdrop bled in
    if (alpha && near(x, y, 6) < 1) {                // and take the pink cast off the edge
      const cast = Math.max(0, Math.min(data[i], data[i + 2]) - data[i + 1]);
      data[i] -= cast; data[i + 2] -= cast;
    }
    data[i + 3] = Math.round(alpha * 255);
    if (alpha > .5) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  }
  return { data, info, box: { left, top, right, bottom } };
}

async function faces() {
  const styleRef = readFileSync(path.join(root, "web", "src", "assets", "home", "fox.webp"));
  for (const who of Object.keys(NEUTRAL)) {
    const neutral = await image(`${who}-neutral`, `${NEUTRAL[who]} ${LOOK}`, styleRef, "image/webp");
    const set = { neutral };
    for (const mood of Object.keys(EDIT)) set[mood] = await image(`${who}-${mood}`, EDIT[mood] + KEEP, neutral);
    // one common crop for the three, so swapping expressions never jumps
    const cut = {};
    for (const [mood, png] of Object.entries(set)) cut[mood] = await cutOut(png);
    const boxes = Object.values(cut).map((c) => c.box);
    const l = Math.min(...boxes.map((b) => b.left)), t = Math.min(...boxes.map((b) => b.top));
    const r = Math.max(...boxes.map((b) => b.right)), bt = Math.max(...boxes.map((b) => b.bottom));
    const side = Math.max(r - l, bt - t) + 1;
    for (const [mood, { data, info }] of Object.entries(cut)) {
      const cropped = await sharp(data, { raw: info })
        .extract({ left: l, top: t, width: r - l + 1, height: bt - t + 1 })
        .extend({ left: Math.floor((side - (r - l + 1)) / 2), right: Math.ceil((side - (r - l + 1)) / 2),
          top: side - (bt - t + 1), bottom: 0, background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png().toBuffer();
      const webp = await sharp(cropped).resize(224, 224).webp({ quality: 82, alphaQuality: 90 }).toBuffer();
      writeFileSync(path.join(out, `${who}-${mood}.webp`), webp);
      console.log(`${who}-${mood}.webp ${(webp.length / 1024).toFixed(1)} KB`);
    }
  }
}

// ── Voices ──────────────────────────────────────────────────────────────────
const TTS_MODEL = "gemini-3.8-flash-tts";
const VOICES = {
  fox: ["Puck", "a lively, cheeky little cartoon fox, a warm child-friendly character voice"],
  panda: ["Leda", "a gentle, soft, cuddly little cartoon panda cub, a warm child-friendly character voice"],
  frog: ["Fenrir", "a bouncy, squeaky little cartoon frog, a high, warm child-friendly character voice"],
};
const LINES = {
  "happy-1": ["Yay, I got lots!", "delighted and excited"],
  "happy-2": ["Woohoo, look at mine!", "delighted and excited"],
  "less-1": ["Aww, I got less.", "a little disappointed and soft, not crying"],
  "less-2": ["Oh, mine is smaller.", "a little disappointed and soft, not crying"],
  "none-1": ["Oh no, I got none.", "sad and droopy but gentle, not crying"],
  "none-2": ["Hey, my basket is empty.", "sad and droopy but gentle, not crying"],
  "fair-1": ["Yay, that's fair!", "happy and pleased"],
};

const ffmpeg = (args, input) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { input, maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
  return r;
};
const MAX_SECONDS = 2;
const TARGET_DB = -19, PEAK_DB = -2;     // mean and peak level every clip is set to
function levels(input) {
  const log = ffmpeg(["-i", "pipe:0", "-af", "volumedetect", "-f", "null", "-"], input).stderr.toString();
  return { mean: +log.match(/mean_volume: (-?[\d.]+)/)[1], peak: +log.match(/max_volume: (-?[\d.]+)/)[1] };
}

async function voices() {
  for (const [who, [voiceName, character]] of Object.entries(VOICES)) {
    for (const [line, [text, mood]] of Object.entries(LINES)) {
      const name = `${who}-${line}`;
      const file = path.join(out, `${name}.mp3`);
      const take = path.join(raw, `${name}.wav`);
      // --only records a new take; otherwise a kept take is re-processed and a finished clip left alone
      if (only ? only !== name : existsSync(file) && !existsSync(take)) continue;
      if (only || !existsSync(take)) {
        const { pcm, sampleRate } = await synthesizePcm({ text, voiceName, model: TTS_MODEL, apiKey,
          instructions: `Voice of ${character}. Say it ${mood}. Clear English, quick and short, under two seconds, no music, no extra words.` });
        writeFileSync(take, pcmToWav(pcm, { sampleRate }));
      }
      const wav = readFileSync(take);
      // trim the silence at both ends, then bring every voice to the same level
      const trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03";
      const pauses = "silenceremove=stop_periods=-1:stop_duration=0.18:stop_threshold=-45dB";
      const trimmed = ffmpeg(["-i", "pipe:0", "-af", `${trim},areverse,${trim},areverse,${pauses}`, "-f", "wav", "pipe:1"], wav).stdout;
      const gain = TARGET_DB - levels(trimmed).mean;
      // long takes are hurried a little (same pitch), up to a quarter faster
      const seconds = (trimmed.length - 44) / 2 / 24000;
      const tempo = Math.min(1.25, Math.max(1, seconds / MAX_SECONDS));
      const mp3 = ffmpeg(["-i", "pipe:0", "-af", `atempo=${tempo.toFixed(2)},volume=${gain.toFixed(1)}dB,alimiter=limit=${(10 ** (PEAK_DB / 20)).toFixed(3)}:level=disabled`,
        "-ac", "1", "-b:a", "64k", "-f", "mp3", "pipe:1"], trimmed).stdout;
      writeFileSync(file, mp3);
      console.log("recorded", name, `${(mp3.length / 1024).toFixed(1)} KB`);
    }
  }
}

async function check() {
  for (const who of Object.keys(VOICES)) {
    for (const [line, [text]] of Object.entries(LINES)) {
      const mp3 = readFileSync(path.join(out, `${who}-${line}.mp3`));
      const parts = await gemini("gemini-3.1-flash-lite", { contents: [{ parts: [inline("audio/mpeg", mp3),
        { text: "Transcribe this audio exactly, word for word. Reply with the words only." }] }] });
      const heard = parts.map((p) => p.text || "").join("").trim();
      const words = (s) => s.toLowerCase().replace(/aww/g, "aw").replace(/[^a-z ]/g, "").replace(/ +/g, " ").trim();
      // decoded length (the header of a piped mp3 can only guess)
      const [, m, sec] = ffmpeg(["-stats", "-i", "pipe:0", "-f", "null", "-"], mp3).stderr.toString()
        .match(/time=\d+:(\d+):([\d.]+)(?![\s\S]*time=)/);
      const length = +m * 60 + +sec;
      const { mean, peak } = levels(mp3);
      console.log(`${who}-${line}\t${length.toFixed(2)}s\tmean ${mean} dB\tpeak ${peak} dB\t${words(heard) === words(text) ? "OK " : "DIFF"}\t"${heard}"`);
    }
  }
}

const job = { faces, voices, check }[process.argv[2]];
if (!job) throw new Error("say which: faces, voices or check");
await job();
