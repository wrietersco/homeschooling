// @vitest-environment node
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { generate } from "./build.mjs";
import { checkSite } from "./check.mjs";
import { createFixtureSource } from "./firestore.mjs";
import { AUDIO_CACHE_FILE, contentStats, countContent, fetchClipHead, measureHours, parseDuration } from "./stats.mjs";
import { LANDING_DESCRIPTION, LANDING_FAQ, LANDING_TITLE } from "./landing.mjs";
import { loadWorlds } from "./model.mjs";
import { BUCKET, GUIDES, fixture, scene, spot, storage, worldDoc } from "./fixtures/worlds.mjs";

const temps = [];
const temp = async () => {
  const d = await mkdtemp(join(tmpdir(), "wikido-landing-"));
  temps.push(d);
  return d;
};
afterEach(async () => {
  await Promise.all(temps.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

let blank;
beforeAll(async () => {
  blank = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#336699" } }).jpeg().toBuffer();
});

// 16-bit mono WAV header for `seconds` of sound at 8000 Hz
function wav(seconds, { extra = false, unknownSize = false } = {}) {
  const fmt = Buffer.alloc(24);
  fmt.write("fmt ", 0); fmt.writeUInt32LE(16, 4); fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10);
  fmt.writeUInt32LE(8000, 12); fmt.writeUInt32LE(16000, 16); fmt.writeUInt16LE(2, 20); fmt.writeUInt16LE(16, 22);
  const list = extra ? Buffer.from("LIST\x03\x00\x00\x00abc\x00", "latin1") : Buffer.alloc(0);
  const data = Buffer.alloc(8);
  data.write("data", 0); data.writeUInt32LE(unknownSize ? 0xffffffff : seconds * 16000, 4);
  const riff = Buffer.alloc(12);
  riff.write("RIFF", 0); riff.write("WAVE", 8);
  const head = Buffer.concat([riff, fmt, list, data]);
  return { head, total: head.length + seconds * 16000 };
}

// MPEG-2 layer III, 64 kbit/s, 24 kHz mono
const frameHeader = Buffer.from([0xff, 0xf3, 0x84, 0xc4]);
const mp3 = (bytes) => ({ head: Buffer.concat([frameHeader, Buffer.alloc(400)]), total: bytes });

describe("audio length from a clip's first bytes", () => {
  it("reads WAV, with extra chunks and with an unknown data size", () => {
    for (const options of [{}, { extra: true }, { unknownSize: true }]) {
      const { head, total } = wav(3, options);
      expect(parseDuration(head, total)).toBeCloseTo(3, 5);
    }
  });
  it("reads a constant-rate MP3, with or without an ID3 tag", () => {
    expect(parseDuration(mp3(80000).head, 80000)).toBeCloseTo(10, 5);
    const id3 = Buffer.concat([Buffer.from("ID3\x04\x00\x00\x00\x00\x00\x0a", "latin1"), Buffer.alloc(10), mp3(0).head]);
    expect(parseDuration(id3, 20 + 80000)).toBeCloseTo(10, 5);
  });
  it("uses the frame count of a variable-rate MP3", () => {
    const { head } = mp3(0);
    head.write("Xing", 13);
    head.writeUInt32BE(1, 17);
    head.writeUInt32BE(1000, 21);
    expect(parseDuration(head, 999999)).toBeCloseTo((1000 * 576) / 24000, 5);
  });
  it("answers null for anything else", () => {
    expect(parseDuration(Buffer.from("<html>not audio</html>"), 500)).toBeNull();
    expect(parseDuration(Buffer.from("RIFF"), 4)).toBeNull();
    expect(parseDuration(Buffer.alloc(0), 0)).toBeNull();
  });
  it("asks only for the first bytes and refuses a server that sends the whole file", async () => {
    const cancel = vi.fn();
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200, headers: new Headers(), body: { cancel } });
    await expect(fetchClipHead("https://x.test/a", { fetchImpl })).rejects.toThrow(/byte range/);
    expect(fetchImpl.mock.calls[0][1].headers.Range).toBe("bytes=0-8191");
    expect(cancel).toHaveBeenCalled();
  });
});

describe("hours of audio", () => {
  const clips = Array.from({ length: 40 }, (_, i) => `https://x.test/${i}`);
  const sample = wav(90);

  it("adds up, remembers by address and asks the network once", async () => {
    const cacheDir = await temp();
    const fetchClip = vi.fn().mockResolvedValue(sample);
    expect(await measureHours({ clips, cacheDir, fetchClip })).toBeCloseTo(1, 5);
    expect(await measureHours({ clips, cacheDir, fetchClip })).toBeCloseTo(1, 5);
    expect(fetchClip).toHaveBeenCalledTimes(40);
    expect(await readFile(join(cacheDir, AUDIO_CACHE_FILE), "utf8")).not.toContain("x.test");
  });
  it("counts a few unreadable clips as zero and gives no figure past 5%", async () => {
    const log = vi.fn();
    const failing = (n) => async (url) => {
      if (clips.indexOf(url) < n) throw new Error("gone");
      return sample;
    };
    expect(await measureHours({ clips, fetchClip: failing(2), log })).toBeCloseTo(38 / 40, 5);
    expect(await measureHours({ clips, fetchClip: failing(3), log })).toBeNull();
    expect(log.mock.calls.at(-1)[0]).toContain("left out");
  });
  it("makes no network call without a fetcher", async () => {
    expect(await measureHours({ clips, fetchClip: null })).toBeNull();
  });
});

async function site({ data = fixture(), ...extra } = {}) {
  const root = await temp();
  const distDir = join(root, "dist");
  await mkdir(distDir, { recursive: true });
  await writeFile(join(distDir, "index.html"), '<!doctype html><html><head><title>App</title></head><body></body></html>');
  await writeFile(join(distDir, "favicon.svg"), "<svg/>");
  const cssFile = join(root, "seo.css");
  await writeFile(cssFile, "body{color:#000}");
  const result = await generate({
    distDir, publicDir: join(root, "public"), cacheDir: join(root, "cache"),
    source: createFixtureSource(data), bundled: [], bucket: BUCKET,
    fetchImage: async () => blank, cssFile, gaId: null,
    themeOf: () => ({ "--a": "#111", "--b": "#222", "--t": "#eee" }),
    guides: GUIDES, log: () => {}, ...extra,
  });
  const read = (p) => readFile(join(distDir, p), "utf8");
  return { distDir, read, result };
}

const PAGE = "free-encyclopedia-for-kids/index.html";

describe("the page for parents", () => {
  it("counts the same worlds as the search pages, without the held-back one", async () => {
    const data = fixture();
    data.topics.push(worldDoc("pakistan-a-trust", { start: scene("start", [spot("hidden", { audio: storage("hidden.mp3") })]) }));
    const { worlds } = await loadWorlds({ source: createFixtureSource(data), bucket: BUCKET });
    const counted = countContent(worlds);
    expect(counted.worlds).toBe(2);
    expect(counted.clips.join()).not.toContain("hidden");
    expect(new Set(counted.clips).size).toBe(counted.clips.length);
    expect((await contentStats({ worlds, fetchClip: async () => wav(60) })).hours).toBeGreaterThan(0);
  });

  it("is a readable, indexable page with matching structured data, numbers and links", async () => {
    const { distDir, read, result } = await site({ fetchClip: async () => wav(3600) });
    const page = await read(PAGE);
    expect(checkSite(distDir).errors).toEqual([]);
    expect(page).toContain(`<title>${LANDING_TITLE.replace(/'/g, "&#39;")}</title>`);
    expect(page).toContain(`content="${LANDING_DESCRIPTION}"`);
    expect(page).toContain('<link rel="canonical" href="https://homeschooling.snapkodex.com/free-encyclopedia-for-kids">');
    expect(page).not.toContain("noindex");
    expect(page.match(/<h1[ >]/g)).toHaveLength(1);
    expect(page).toContain('href="/wikido">Open Wikido free');
    expect(page).toContain('href="/learn/plants"');
    expect(page).toContain("hours of recorded audio");
    expect(page).not.toMatch(/free trial|PKR|Wikipedia/i);

    const graph = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
    expect(graph.map((n) => n["@type"])).toEqual(expect.arrayContaining(["WebPage", "BreadcrumbList", "FAQPage"]));
    const faq = graph.find((n) => n["@type"] === "FAQPage").mainEntity;
    expect(faq.map((q) => q.name)).toEqual(LANDING_FAQ.map(([q]) => q));
    for (const q of faq) expect(page.replace(/&#39;/g, "'")).toContain(`<h3>${q.name}</h3><p>${q.acceptedAnswer.text}</p>`);

    expect(JSON.parse(await read("wikido/stats.json"))).toEqual(result.content);
    expect(await read("sitemap.xml")).toContain("/free-encyclopedia-for-kids</loc>");
    expect(await read("llms.txt")).toContain("/free-encyclopedia-for-kids)");
    expect(await read("learn/index.html")).toContain('href="/free-encyclopedia-for-kids"');
  }, 60000);

  it("claims a globe or other views only when a world has them, and drops unknown hours", async () => {
    const { read } = await site();
    const page = await read(PAGE);
    expect(page).not.toContain("3D globe");
    expect(page).not.toContain("Look at it another way");
    expect(page).not.toContain("hours of recorded audio");
    expect(page).toContain("discoveries to tap");
  }, 60000);

  it("fails the check when the page is missing or one of its links is broken", async () => {
    const { distDir, read } = await site();
    const page = await read(PAGE);
    await writeFile(join(distDir, PAGE), page.replace('href="/learn/plants"', 'href="/learn/gone"'));
    expect(checkSite(distDir).errors.join("\n")).toContain("broken link /learn/gone");
    await rm(join(distDir, PAGE));
    expect(checkSite(distDir).errors.join("\n")).toContain("free-encyclopedia-for-kids/index.html: missing");
  }, 60000);
});
