// Faces and voice lines of the five friends (fox, panda, frog, rabbit,
// elephant) for Break & Share (web/public/games/math/share/). Run once by a developer, look and listen,
// then commit the files; nothing is generated while a child plays.
//
//   cd functions
//   node scripts/generate-share-friends.mjs faces  [--raw dir] [--only fox-sad]
//   node scripts/generate-share-friends.mjs voices [--raw dir] [--only fox-none-1]
//   node scripts/generate-share-friends.mjs check          (transcribe, length, loudness)
//
// Finished files are kept; --only remakes one. When the raw drawings of a
// character are gone, missing moods are drawn from its committed neutral face. Needs GEMINI_API_KEY (env or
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

// waits out a busy service; a used-up quota or credit still stops the run
async function patiently(run) {
  for (let attempt = 1; ; attempt++) {
    try { return await run(); } catch (err) {
      if (attempt >= 5 || !/ (429|500|502|503|504)\b|returned no|fetch failed/.test(err.message) || /PerDay|per_day|credit|billing/i.test(err.message)) throw err;
      await new Promise((done) => setTimeout(done, attempt * 15000));
    }
  }
}
const gemini = (model, body) => patiently(async () => {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 600)}`);
  return (await res.json())?.candidates?.[0]?.content?.parts || [];
});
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
  rabbit: "Draw a cute young cream-white bunny character as a friend of the fox in the reference, wearing a soft pale pastel pink scarf. Big face that fills the picture, big eyes; two rather short rounded upright ears, complete and well inside the frame. Calm friendly neutral expression: mouth closed, a very slight smile.",
  elephant: "Draw a cute small baby elephant character with grey-blue skin as a friend of the fox in the reference, wearing an orange scarf. Big head that fills the picture and big eyes. It is a newborn with only a tiny stubby trunk, like a little upturned button nose, that curls upward and ends well above the mouth: the wide mouth under it is completely uncovered, centred, large and easy to read, with nothing crossing it. Both ears are rounded, fairly small and complete, with clear empty background to the left and right of them; zoom out enough that nothing touches the picture edges at the sides or top. Calm friendly neutral expression: mouth closed, a very slight smile.",
};
const EDIT = {
  happy: "Change only the expression to very happy: a big warm open-mouthed smile, eyes squeezed into joyful upward curves, raised brows. Kind, not mocking.",
  sad: "Change only the expression to gently sad: mouth clearly turned down, big droopy downcast eyes, inner brows raised and tilted, ears drooping a little. No tears, not scary.",
  thinking: "Change only the expression to curious and thinking: both pupils moved far up and to one side so the eyes clearly look upward, one brow raised high and the other low, a small pursed mouth pushed clearly to one side. Exaggerate it so it reads even as a tiny picture. No hands, no symbols.",
  surprised: "Change only the expression to delighted surprise: eyes very wide open and round with bright highlights, brows raised high, a clearly open small round O-shaped mouth. Happy and amazed, not scared.",
};
const KEEP = " Keep the same character, colours, scarf, trunk or nose position, head size, position, framing and the flat magenta background exactly.";

async function image(name, prompt, ref) {
  const file = path.join(raw, `${name}.png`);
  if (!existsSync(file) || only === name) {
    const parts = await gemini(IMAGE_MODEL, {
      contents: [{ parts: [inline("image/png", ref), { text: prompt }] }],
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

const SIZE = 224;
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const faceFile = (name) => path.join(out, `${name}.webp`);

function save(name, webp) {
  writeFileSync(faceFile(name), webp);
  console.log(`${name}.webp ${(webp.length / 1024).toFixed(1)} KB`);
}
const toWebp = (img) => img.webp({ quality: 82, alphaQuality: 90 }).toBuffer();

// a finished face, set on magenta with a margin above and beside it, as the model saw the first ones
const BACKDROP = { size: 1024, face: 880 };
async function onMagenta(webp) {
  const { size, face } = BACKDROP;
  const big = await sharp(webp).resize(face, face).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: "#ff00ff" } })
    .composite([{ input: big, left: (size - face) / 2, top: size - face }]).png().toBuffer();
}

// A new mood is laid over the committed neutral face (tries sizes and shifts) so that swapping never jumps.
async function alignTo(neutralWebp, png) {
  const target = await sharp(neutralWebp).ensureAlpha().raw().toBuffer();
  const { data, info } = await cutOut(png);
  const scale = SIZE / BACKDROP.face;
  const margin = 40;                                       // room to shift in
  let best = null;
  for (let zoom = 0.85; zoom <= 1.1501; zoom += 0.01) {
    const w = Math.round(info.width * scale * zoom);
    const small = await sharp(data, { raw: info }).resize(w, w)
      .extend({ top: margin, bottom: margin, left: margin, right: margin, background: CLEAR }).raw().toBuffer();
    const wide = w + margin * 2;
    const ox = Math.round((w - SIZE) / 2), oy = w - SIZE;  // where the 224 frame sits if nothing moved
    for (let dy = -16; dy <= 16; dy++) for (let dx = -16; dx <= 16; dx++) {
      const x0 = margin + ox + dx, y0 = margin + oy + dy;
      let sum = 0, count = 0;
      for (let y = 0; y < SIZE; y += 3) for (let x = 0; x < SIZE; x += 3) {
        const u = x0 + x, v = y0 + y, a = (y * SIZE + x) * 4;
        const b = u >= 0 && v >= 0 && u < wide && v < wide ? (v * wide + u) * 4 : -1;
        const alpha = b < 0 ? 0 : small[b + 3];
        if (!alpha && !target[a + 3]) continue;
        count++;
        sum += Math.abs(alpha - target[a + 3]) * 2;
        if (alpha && target[a + 3]) for (let c = 0; c < 3; c++) sum += Math.abs(small[b + c] - target[a + c]) / 3;
      }
      const score = sum / count;
      if (!best || score < best.score) best = { score, small, wide, x0, y0, zoom, dx, dy };
    }
  }
  const { small, wide, x0, y0 } = best;
  console.log(`aligned: zoom ${best.zoom.toFixed(2)}, shift ${best.dx},${best.dy}, difference ${best.score.toFixed(0)}`);
  const whole = await sharp(small, { raw: { width: wide, height: wide, channels: 4 } })
    .extend({ top: SIZE, bottom: SIZE, left: SIZE, right: SIZE, background: CLEAR }).png().toBuffer();
  return toWebp(sharp(whole).extract({ left: x0 + SIZE, top: y0 + SIZE, width: SIZE, height: SIZE }));
}

async function wholeSet(who, styleRef) {
  const neutral = await image(`${who}-neutral`, `${NEUTRAL[who]} ${LOOK}`, styleRef);
  const set = { neutral };
  for (const mood of Object.keys(EDIT)) set[mood] = await image(`${who}-${mood}`, EDIT[mood] + KEEP, neutral);
  // one common crop for all, so swapping expressions never jumps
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
        top: side - (bt - t + 1), bottom: 0, background: CLEAR })
      .png().toBuffer();
    save(`${who}-${mood}`, await toWebp(sharp(cropped).resize(SIZE, SIZE)));
  }
}

async function addMoods(who) {
  const neutral = readFileSync(faceFile(`${who}-neutral`));
  const ref = await onMagenta(neutral);
  for (const mood of Object.keys(EDIT)) {
    const name = `${who}-${mood}`;
    if (only ? only !== name : existsSync(faceFile(name))) continue;
    save(name, await alignTo(neutral, await image(name, EDIT[mood] + KEEP, ref)));
  }
}

async function faces() {
  // the fox, already in the framing wanted, shows the model the style of new friends
  const styleRef = await onMagenta(readFileSync(faceFile("fox-neutral")));
  const results = await Promise.allSettled(Object.keys(NEUTRAL).map((who) => {
    if (only && !only.startsWith(`${who}-`)) return null;
    const drawnHere = existsSync(path.join(raw, `${who}-neutral.png`));
    return !drawnHere && existsSync(faceFile(`${who}-neutral`)) ? addMoods(who) : wholeSet(who, styleRef);
  }));
  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length) throw new Error(failed.map((r) => r.reason.message).join("\n"));
}

// ── Voices ──────────────────────────────────────────────────────────────────
const TTS_MODEL = "gemini-3.8-flash-tts";
const VOICES = {
  fox: ["Puck", "a lively, cheeky little cartoon fox, a warm child-friendly character voice"],
  panda: ["Leda", "a gentle, soft, cuddly little cartoon panda cub, a warm child-friendly character voice"],
  frog: ["Fenrir", "a bouncy, squeaky little cartoon frog, a high, warm child-friendly character voice"],
  rabbit: ["Zephyr", "a quick, bright, sparkly little cartoon bunny, a warm child-friendly character voice"],
  elephant: ["Charon", "a warm, gentle, easy-going cartoon baby elephant with a low, round, child-friendly character voice that never drags"],
};
const LINES = {
  "happy-1": ["Yay, I got lots!", "delighted and excited"],
  "happy-2": ["Woohoo, look at mine!", "delighted and excited"],
  "less-1": ["Aww, I got less.", "a little disappointed and soft, not crying"],
  "less-2": ["Oh, mine is smaller.", "a little disappointed and soft, not crying"],
  "none-1": ["Oh no, I got none.", "sad and droopy but gentle, not crying"],
  "none-2": ["Hey, my basket is empty.", "sad and droopy but gentle, not crying"],
  "fair-1": ["Yay, that's fair!", "happy and pleased"],
  "fair-2": ["We all match!", "giggly and surprised, with a little laugh in the voice"],
  "think-1": ["Hmm, how many for me?", "slowly wondering out loud, curious"],
  "think-2": ["Ooh, let me think!", "playful and eager, with a bright lift"],
  "left-1": ["Look, there's more!", "excited, pointing something out"],
  "left-2": ["Hey, don't forget these!", "soft and curious, a hushed gentle reminder"],
  "crack-1": ["Ooh, crack it!", "giggly and eager, cheering it on"],
  "crack-2": ["Snap! Little pieces!", "amazed and proud"],
  "done-1": ["We did it!", "triumphant and proud"],
  "done-2": ["Yippee, all shared!", "giggly, bubbling with joy"],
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
        const { pcm, sampleRate } = await patiently(() => synthesizePcm({ text, voiceName, model: TTS_MODEL, apiKey,
          instructions: `Voice of ${character}. Say it ${mood}. Clear English, quick and short, under two seconds, no music, no extra words.` }));
        writeFileSync(take, pcmToWav(pcm, { sampleRate }));
      }
      const wav = readFileSync(take);
      // trim the silence at both ends, then bring every voice to the same level
      const trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03";
      const pauses = "silenceremove=stop_periods=-1:stop_duration=0.18:stop_threshold=-45dB";
      const trimmed = ffmpeg(["-i", "pipe:0", "-af", `${trim},areverse,${trim},areverse,${pauses}`, "-f", "wav", "pipe:1"], wav).stdout;
      const gain = TARGET_DB - levels(trimmed).mean;
      // long takes are hurried a little (same pitch), up to a third faster
      const seconds = (trimmed.length - 44) / 2 / 24000;
      const tempo = Math.min(1.35, Math.max(1, seconds / (MAX_SECONDS - 0.12)));   // the mp3 adds a few hundredths
      const mp3 = ffmpeg(["-i", "pipe:0", "-af", `atempo=${tempo.toFixed(2)},volume=${gain.toFixed(1)}dB,alimiter=limit=${(10 ** (PEAK_DB / 20)).toFixed(3)}:level=disabled`,
        "-ac", "1", "-b:a", "64k", "-f", "mp3", "pipe:1"], trimmed).stdout;
      writeFileSync(file, mp3);
      console.log("recorded", name, `${(mp3.length / 1024).toFixed(1)} KB`);
    }
  }
}

async function check() {
  const words = (s) => s.toLowerCase().replace(/aww/g, "aw").replace(/\bo+h+\b/g, "oh").replace(/\bh+m+\b/g, "hmm")
    .replace(/\bwoo[ -]hoo\b/g, "woohoo").replace(/\bthere is\b/g, "theres").replace(/\byippie\b/g, "yippee").replace(/[^a-z ]/g, "").replace(/ +/g, " ").trim();
  const bad = [];
  let total = 0;
  for (const who of Object.keys(VOICES)) {
    for (const [line, [text]] of Object.entries(LINES)) {
      const name = `${who}-${line}`;
      if (only && only !== name) continue;
      total++;
      const mp3 = readFileSync(path.join(out, `${name}.mp3`));
      const parts = await gemini("gemini-3.1-flash-lite", { contents: [{ parts: [inline("audio/mpeg", mp3),
        { text: "Transcribe this audio exactly, word for word. Reply with the words only." }] }] });
      const heard = parts.map((p) => p.text || "").join("").trim();
      // decoded length (the header of a piped mp3 can only guess)
      const [, m, sec] = ffmpeg(["-stats", "-i", "pipe:0", "-f", "null", "-"], mp3).stderr.toString()
        .match(/time=\d+:(\d+):([\d.]+)(?![\s\S]*time=)/);
      const length = +m * 60 + +sec;
      const { mean, peak } = levels(mp3);
      const faults = [
        words(heard) !== words(text) && "words",
        length >= MAX_SECONDS && "long",
        length < 0.4 && "short",
        Math.abs(mean - TARGET_DB) > 2 && "level",
        peak > 0 && "clipped",
      ].filter(Boolean);
      if (faults.length) bad.push(name);
      console.log(`${name}\t${length.toFixed(2)}s\tmean ${mean} dB\tpeak ${peak} dB\t${faults.join("+") || "OK"}\t"${heard}"`);
    }
  }
  console.log(`${total - bad.length}/${total} good${bad.length ? `; bad: ${bad.join(" ")}` : ""}`);
}

const job = { faces, voices, check }[process.argv[2]];
if (!job) throw new Error("say which: faces, voices or check");
await job();
