// Scene pictures → resized, compressed, content-hashed files in learn/media.
// Derivatives (never originals) are cached on disk so a rebuild fetches nothing
// that has not changed.
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { fetchRetry } from "./firestore.mjs";
import { insideDir } from "./safe.mjs";
import { FETCH_CONCURRENCY, IMAGE_QUALITY, IMAGE_WIDTHS, OG_SIZE } from "./config.mjs";

const sha = (data) => createHash("sha256").update(data).digest("hex");
const SETTINGS = JSON.stringify({ IMAGE_WIDTHS, IMAGE_QUALITY, OG_SIZE, v: 1 });
const MAX_BYTES = 30 * 1024 * 1024;

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export async function derive(input) {
  const meta = await sharp(input).metadata();
  const widths = [...new Set(IMAGE_WIDTHS.map((w) => Math.min(w, meta.width)))];
  const files = [];
  for (const w of widths) {
    const { data, info } = await sharp(input).rotate().resize({ width: w }).webp({ quality: IMAGE_QUALITY }).toBuffer({ resolveWithObject: true });
    files.push({ role: "w", width: info.width, height: info.height, ext: "webp", data });
  }
  const og = await sharp(input).rotate().resize({ ...OG_SIZE, fit: "cover" }).flatten({ background: "#241533" }).jpeg({ quality: 76, mozjpeg: true }).toBuffer();
  files.push({ role: "og", ...OG_SIZE, ext: "jpg", data: og });
  return files;
}

// `pictures`: [{ src, name }] — name is a slug used in the file name.
// → Map src → { files: [{ width, height, url }], og: { url, width, height } }
export async function buildPictures({ pictures, mediaDir, cacheDir, publicDir, fetchImage, concurrency = FETCH_CONCURRENCY }) {
  await mkdir(mediaDir, { recursive: true });
  if (cacheDir) await mkdir(cacheDir, { recursive: true });
  const unique = [...new Map(pictures.map((p) => [p.src, p])).values()];
  const used = new Set();
  const stats = { fetched: 0, cached: 0 };

  const results = await mapLimit(unique, concurrency, async ({ src, name }) => {
    let input = null;
    let identity = src;
    if (src.startsWith("/")) {
      input = await readFile(insideDir(publicDir, `.${src}`)).catch(() => { throw new Error(`picture ${src} is missing from web/public`); });
      identity = `local:${sha(input)}`;
    }
    const key = sha(`${SETTINGS}|${identity}`).slice(0, 24);
    let files = cacheDir ? await readCache(cacheDir, key) : null;
    if (files) stats.cached++;
    else {
      if (!input) input = await fetchImage(src, name);
      if (input.length > MAX_BYTES) throw new Error(`picture for ${name} is too large`);
      files = await derive(input).catch((e) => { throw new Error(`picture for ${name} cannot be read: ${e.message}`); });
      stats.fetched++;
      if (cacheDir) await writeCache(cacheDir, key, files);
    }
    used.add(key);
    const out = { files: [], og: null };
    for (const f of files) {
      const file = `${name}-${f.role === "og" ? "card" : f.width}-${sha(f.data).slice(0, 8)}.${f.ext}`;
      await writeFile(insideDir(mediaDir, file), f.data);
      const entry = { url: `/learn/media/${file}`, width: f.width, height: f.height };
      if (f.role === "og") out.og = entry;
      else out.files.push(entry);
    }
    return [src, out];
  });

  if (cacheDir) await pruneCache(cacheDir, used);
  return { pictures: new Map(results), stats };
}

export const fetchPicture = (src, name) => fetchRetry(src, { redirect: "error" }, { what: `picture for ${name}`, timeout: 60000 });

async function readCache(dir, key) {
  try {
    const list = JSON.parse(await readFile(join(dir, `${key}.json`), "utf8"));
    return await Promise.all(list.map(async (f, i) => ({ ...f, data: await readFile(join(dir, `${key}.${i}.bin`)) })));
  } catch {
    return null;
  }
}

async function writeCache(dir, key, files) {
  await Promise.all(files.map((f, i) => writeFile(join(dir, `${key}.${i}.bin`), f.data)));
  // the index is written last: a half-written entry is never read
  await writeFile(join(dir, `${key}.json`), JSON.stringify(files.map(({ role, width, height, ext }) => ({ role, width, height, ext }))));
}

// keep only what this build used (D: is small)
async function pruneCache(dir, used) {
  for (const f of await readdir(dir)) {
    if (f.startsWith("audio-")) continue; // recording lengths (stats.mjs)
    if (!used.has(f.split(".")[0])) await rm(join(dir, f), { force: true });
  }
}
