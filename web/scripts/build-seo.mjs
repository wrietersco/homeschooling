// Run after `vite build` (npm run build): writes the static /learn pages, the
// sitemap files, the Wikido app-shell copies and the contents page's shelf index
// into dist. See docs/wikido.md.
//
//   SEO_FIXTURE=<file>  answer from a recorded snapshot instead of Firestore
//   SEO_RECORD=<file>   also save what Firestore answered, for such a replay
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import sharp from "sharp";
import { cacheSource, createFirestoreSource, createFixtureSource, snapshot } from "./seo/firestore.mjs";
import { fetchPicture } from "./seo/media.mjs";
import { generate } from "./seo/build.mjs";
import { fetchClipHead } from "./seo/stats.mjs";
import { wikidoTopicPacks } from "../src/lib/wikido/index.js";
import { chapterTheme } from "../src/lib/wikido/book.js";
import { SHELF_INDEX_URL, buildShelfIndex } from "../src/lib/wikido/shelfIndex.js";

const web = fileURLToPath(new URL("..", import.meta.url));
const at = (p) => fileURLToPath(new URL(p, new URL("..", import.meta.url)));
const env = { ...loadEnv("production", web, "VITE_"), ...process.env };

const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF";
const font = (family, pkg, file, weight, range, preload = false) => ({
  family, weight, range, preload, name: file.replace(/-normal$/, ""),
  file: at(`node_modules/@fontsource-variable/${pkg}/files/${file}.woff2`),
});
const fonts = [
  font("Fraunces", "fraunces", "fraunces-latin-full-normal", "100 900", LATIN, true),
  font("Fraunces", "fraunces", "fraunces-latin-ext-full-normal", "100 900", LATIN_EXT),
  font("Literata", "literata", "literata-latin-opsz-normal", "200 900", LATIN, true),
  font("Literata", "literata", "literata-latin-ext-opsz-normal", "200 900", LATIN_EXT),
];

const started = Date.now();
try {
  let source;
  let fetchImage = fetchPicture;
  if (env.SEO_FIXTURE) {
    source = createFixtureSource(JSON.parse(await readFile(env.SEO_FIXTURE, "utf8")));
    const blank = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#7a5cc0" } }).jpeg().toBuffer();
    fetchImage = async () => blank;
  } else {
    source = createFirestoreSource({ projectId: env.VITE_FIREBASE_PROJECT_ID, apiKey: env.VITE_FIREBASE_API_KEY });
    if (env.SEO_RECORD) {
      const saved = await snapshot(source);
      await writeFile(env.SEO_RECORD, JSON.stringify(saved));
      source = createFixtureSource(saved);
    }
  }
  source = cacheSource(source);
  const bucket = env.VITE_FIREBASE_STORAGE_BUCKET;
  if (!bucket) throw new Error("VITE_FIREBASE_STORAGE_BUCKET is missing");

  const result = await generate({
    distDir: at("dist"),
    publicDir: at("public"),
    cacheDir: env.SEO_FIXTURE ? null : at(".seo-cache"),
    source,
    bundled: wikidoTopicPacks,
    bucket,
    fetchImage,
    // a fixture build makes no network calls, so it has no hours figure
    fetchClip: env.SEO_FIXTURE ? null : (url) => fetchClipHead(url),
    cssFile: at("scripts/seo/seo.css"),
    fonts,
    themeOf: chapterTheme,
    log: (m) => console.log(`seo: ${m}`),
  });

  const index = JSON.stringify(await buildShelfIndex({ source, bundled: wikidoTopicPacks }));
  await writeFile(at(`dist${SHELF_INDEX_URL}`), index);
  // the contents asks for it first thing: fetch it alongside the app
  const shell = at("dist/wikido/index.html");
  const preload = `<link rel="preload" href="${SHELF_INDEX_URL}" as="fetch" crossorigin="anonymous">`;
  await writeFile(shell, (await readFile(shell, "utf8")).replace("</head>", () => `  ${preload}\n  </head>`));
  console.log(`seo: shelf index ${(Buffer.byteLength(index) / 1024).toFixed(1)} KB`);

  for (const s of result.skipped) console.log(`seo: skipped ${s.ref}: ${s.reason}`);
  console.log(`seo: pages ${JSON.stringify(result.counts)}`);
  console.log(`seo: content ${JSON.stringify(result.content)}`);
  console.log(`seo: ${(result.bytes / 1048576).toFixed(1)} MB written, pictures ${result.stats.fetched} made / ${result.stats.cached} from cache, ${((Date.now() - started) / 1000).toFixed(1)}s`);
} catch (e) {
  // fail the build: a partial site would drop pages from search
  console.error(`seo: BUILD FAILED – ${e.message}`);
  process.exit(1);
}
