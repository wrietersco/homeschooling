// How much Wikido holds, counted at build time from the same worlds as the
// search pages. Audio length is read from each recording's first bytes.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { insideDir } from "./safe.mjs";
import { mapLimit } from "./media.mjs";

export const AUDIO_CACHE_FILE = "audio-durations.json";
const HEAD_BYTES = 8192;
// above this share of unreadable clips the hours figure would be wrong
const MAX_UNREADABLE = 0.05;

export function countContent(worlds) {
  const pictures = new Set();
  const clips = new Set();
  let discoveries = 0;
  let facts = 0;
  for (const world of worlds) {
    for (const scene of world.scenes.values()) {
      if (scene.image) pictures.add(scene.image.src);
      if (scene.audio) clips.add(scene.audio);
      for (const spot of scene.spots) {
        discoveries++;
        if (spot.fact) facts++;
        for (const c of spot.clips) clips.add(c.url);
      }
    }
  }
  return { worlds: worlds.length, pictures: pictures.size, discoveries, facts, clips: [...clips] };
}

function wavSeconds(b, total) {
  let byteRate = 0;
  for (let o = 12; o + 8 <= b.length;) {
    const id = b.toString("latin1", o, o + 4);
    const size = b.readUInt32LE(o + 4);
    if (id === "fmt " && o + 20 <= b.length) byteRate = b.readUInt32LE(o + 16);
    if (id === "data") {
      // a streamed file may not say how long its data is
      const rest = total - o - 8;
      const length = size > 0 && size <= rest ? size : rest;
      return byteRate ? length / byteRate : null;
    }
    o += 8 + size + (size % 2);
  }
  return null;
}

const MPEG1_KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MPEG2_KBPS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

function mp3Seconds(b, total) {
  let start = 0;
  if (b.toString("latin1", 0, 3) === "ID3") start = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  for (let o = start; o + 4 <= b.length; o++) {
    if (b[o] !== 0xff || (b[o + 1] & 0xe6) !== 0xe2) continue; // layer III frame
    const version = (b[o + 1] >> 3) & 3;
    const rateIndex = b[o + 2] >> 4;
    const sampleIndex = (b[o + 2] >> 2) & 3;
    if (version === 1 || !rateIndex || rateIndex === 15 || sampleIndex === 3) continue;
    const sampleRate = [44100, 48000, 32000][sampleIndex] / (version === 3 ? 1 : version === 2 ? 2 : 4);
    const frame = b.subarray(o, o + 200);
    let tag = frame.indexOf("Xing");
    if (tag < 0) tag = frame.indexOf("Info");
    // a variable-rate file says how many frames it has
    if (tag > 0 && tag + 12 <= frame.length && frame[tag + 7] & 1) {
      return (frame.readUInt32BE(tag + 8) * (version === 3 ? 1152 : 576)) / sampleRate;
    }
    return ((total - o) * 8) / ((version === 3 ? MPEG1_KBPS : MPEG2_KBPS)[rateIndex] * 1000);
  }
  return null;
}

// head: the file's first bytes; total: its whole size. MP3 or WAV, else null.
export function parseDuration(head, total) {
  const seconds = head.toString("latin1", 0, 4) === "RIFF" ? wavSeconds(head, total) : mp3Seconds(head, total);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

// the first bytes of a stored clip and its full size
export async function fetchClipHead(url, { fetchImpl = fetch, tries = 2 } = {}) {
  let last;
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res = await fetchImpl(url, { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` }, redirect: "error", signal: AbortSignal.timeout(15000) });
      const total = Number(res.headers.get("content-range")?.split("/")[1]);
      if (!res.ok || !total) {
        await res.body?.cancel();
        throw new Error(`HTTP ${res.status} without a byte range`);
      }
      return { head: Buffer.from(await res.arrayBuffer()), total };
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

// Total hours of the clips, or null when too many cannot be read. `fetchClip`
// null means no network at all (fixture builds).
export async function measureHours({ clips, publicDir, cacheDir, fetchClip, concurrency = 24, log = () => {} }) {
  if (!clips.length) return null;
  const cacheFile = cacheDir ? join(cacheDir, AUDIO_CACHE_FILE) : null;
  let cache = {};
  if (cacheFile) cache = await readFile(cacheFile, "utf8").then(JSON.parse).catch(() => ({}));
  const keep = {};
  let failed = 0;
  const seconds = await mapLimit(clips, concurrency, async (url) => {
    try {
      if (url.startsWith("/")) {
        const data = await readFile(insideDir(publicDir, `.${url}`));
        const d = parseDuration(data.subarray(0, HEAD_BYTES), data.length);
        if (!d) throw new Error("unreadable");
        return d;
      }
      // hashed: the address carries a download token
      const key = createHash("sha256").update(url).digest("hex").slice(0, 32);
      let d = cache[key];
      if (!(d > 0)) {
        if (!fetchClip) throw new Error("no network");
        const { head, total } = await fetchClip(url);
        d = parseDuration(head, total);
      }
      if (!d) throw new Error("unreadable");
      keep[key] = d;
      return d;
    } catch {
      failed++;
      return 0;
    }
  });
  if (cacheFile) {
    await mkdir(cacheDir, { recursive: true });
    await writeFile(cacheFile, JSON.stringify(keep));
  }
  if (failed > clips.length * MAX_UNREADABLE) {
    log(`${failed} of ${clips.length} recordings could not be measured: the hours figure is left out`);
    return null;
  }
  if (failed) log(`${failed} of ${clips.length} recordings could not be measured and count as zero`);
  return seconds.reduce((a, b) => a + b, 0) / 3600;
}

export async function contentStats({ worlds, ...options }) {
  const { clips, ...counts } = countContent(worlds);
  const hours = await measureHours({ clips, ...options });
  return { ...counts, clips: clips.length, hours: hours === null ? null : Math.floor(hours * 10) / 10 };
}
