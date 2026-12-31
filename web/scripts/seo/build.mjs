// Writes the whole search site into an already built dist folder.
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { insideDir, shorten } from "./safe.mjs";
import { ORG_NAME, SITE_NAME } from "./config.mjs";
import { loadWorlds } from "./model.mjs";
import { buildPictures } from "./media.mjs";
import { GUIDES } from "./guides.mjs";
import { contentStats } from "./stats.mjs";
import { LANDING_DESCRIPTION, LANDING_PATH, LANDING_TITLE, landingPage } from "./landing.mjs";
import {
  describeScene, guidePage, hubPage, notFoundPage, pickAnswer, scenePage, titleOfScene,
} from "./render.mjs";
import { appShell, llmsTxt, robots, sitemap } from "./site.mjs";
import { learnScript, measurementId } from "./analytics.mjs";

const sha8 = (data) => createHash("sha256").update(data).digest("hex").slice(0, 8);
const MIN_GUIDE_ITEMS = 3;

const latest = (dates) => dates.filter(Boolean).sort().at(-1) || null;

// titles and descriptions must differ from page to page
function unique(seen, value, hint) {
  let out = value;
  for (let n = 2; seen.has(out); n++) out = n === 2 ? `${hint}: ${value}` : `${hint} (${n}): ${value}`;
  seen.add(out);
  return out;
}

// guide references → live worlds. A card that was renamed or removed is logged
// and left out; a guide left with almost nothing fails the build.
export function resolveGuides(guides, worldById, log) {
  return guides.map((guide) => {
    const find = (ref) => {
      const [path, spotId] = ref.split("#");
      const [topicId, sceneId] = path.split("/");
      const world = worldById.get(topicId);
      const scene = world?.scenes.get(sceneId);
      const spot = spotId ? scene?.spots.find((s) => s.id === spotId) : null;
      if (!scene || (spotId && !spot)) { log(`guide ${guide.slug}: "${ref}" is not published, left out`); return null; }
      return { world, scene, spot };
    };
    const sections = guide.sections
      .map((s) => ({ heading: s.heading, items: s.items.map(find).filter(Boolean) }))
      .filter((s) => s.items.length);
    const items = sections.flatMap((s) => s.items);
    if (items.length < MIN_GUIDE_ITEMS) {
      throw new Error(`guide "${guide.slug}" has only ${items.length} published items: update web/scripts/seo/guides.mjs`);
    }
    const faq = guide.faq.map(([question, ref, part, range]) => {
      const entry = find(ref);
      const answer = entry ? pickAnswer(entry, part, range) : "";
      if (!answer) return null;
      const href = entry.scene.hasPage ? `${entry.scene.path}${entry.spot ? `#${entry.spot.id}` : ""}` : entry.scene.appPath;
      return { question, answer, href };
    }).filter(Boolean);
    return { ...guide, sections, faq, items, theme: `t-${items[0].world.id}`, updated: latest(items.map((i) => i.scene.updated)) };
  });
}

async function stylesheet({ cssFile, themeOf, worlds, fonts, mediaDir }) {
  const faces = [];
  const preload = [];
  for (const f of fonts) {
    const data = await readFile(f.file);
    const name = `${f.name}-${sha8(data)}.woff2`;
    await writeFile(join(mediaDir, name), data);
    const url = `/learn/media/${name}`;
    faces.push(`@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weight};font-display:swap;src:url("${url}") format("woff2");unicode-range:${f.range}}`);
    if (f.preload) preload.push(url);
  }
  const themes = worlds.map((w) => {
    const t = themeOf(w.id);
    return `.t-${w.id}{--a:${t["--a"]};--b:${t["--b"]};--t:${t["--t"]}}`;
  });
  const css = [...faces, await readFile(cssFile, "utf8"), ...themes].join("\n");
  const name = `wikido-${sha8(css)}.css`;
  await writeFile(join(mediaDir, name), css);
  return { css: `/learn/media/${name}`, preload };
}

export async function generate({
  distDir, publicDir, cacheDir, source, bundled, bucket, fetchImage,
  cssFile, fonts = [], themeOf, guides = GUIDES, excluded, log = console.log,
  gaId = measurementId(), fetchClip = null,
}) {
  const indexHtml = await readFile(join(distDir, "index.html"), "utf8").catch(() => {
    throw new Error(`no built app in ${distDir}: run vite build first`);
  });
  const { worlds, skipped } = await loadWorlds({ source, bundled, bucket, log, ...(excluded ? { excluded } : {}) });
  const worldById = new Map(worlds.map((w) => [w.id, w]));
  const resolved = resolveGuides(guides, worldById, log);
  const guidesByScene = new Map();
  for (const g of resolved) {
    for (const key of new Set(g.items.map((i) => `${i.world.id}/${i.scene.id}`))) {
      guidesByScene.set(key, [...(guidesByScene.get(key) || []), g]);
    }
  }

  const learnDir = join(distDir, "learn");
  const mediaDir = join(learnDir, "media");
  await rm(learnDir, { recursive: true, force: true });
  await mkdir(mediaDir, { recursive: true });

  const wanted = [];
  for (const w of worlds) {
    for (const s of w.scenes.values()) if (s.image) wanted.push({ src: s.image.src, name: `${w.id}-${s.id}`.slice(0, 90) });
  }
  const { pictures, stats } = await buildPictures({ pictures: wanted, mediaDir, cacheDir, publicDir, fetchImage });
  const assets = await stylesheet({ cssFile, themeOf, worlds, fonts, mediaDir });
  if (gaId) {
    const code = learnScript(gaId);
    const name = `analytics-${sha8(code)}.js`;
    await writeFile(join(mediaDir, name), code);
    assets.script = `/learn/media/${name}`;
  }

  const written = [];
  const write = async (rel, content) => {
    const file = insideDir(distDir, rel);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
    written.push(rel);
  };
  const pageFile = (path) => `${path.slice(1)}/index.html`;

  const titles = new Set();
  const descriptions = new Set();
  const meta = (title, description, hint) => ({
    title: unique(titles, title, hint),
    description: unique(descriptions, description, hint),
  });
  const cardFor = (scene) => {
    const pic = scene?.image ? pictures.get(scene.image.src) : null;
    return pic ? { ...pic.og, alt: scene.image.alt } : null;
  };
  const worldCard = (w) => cardFor(w.scenes.get(w.rootId)) || cardFor([...w.scenes.values()].find((s) => s.hasPage && s.image));
  const imageUrl = (scene) => (scene.image ? pictures.get(scene.image.src)?.files.at(-1).url : undefined);
  const firstCard = worlds.map(worldCard).find(Boolean);
  const counts = { hub: 1, world: 0, scene: 0, guide: 0, shell: 0, notFound: 1 };
  const map = [];
  const updated = latest(worlds.map((w) => w.updated));

  const hubMeta = meta(
    `Picture Encyclopedia for Kids with Audio | ${SITE_NAME}`,
    "A free illustrated encyclopedia for children with audio: animals, the human body, space, Earth, life cycles and more. For homeschooling and curious families.",
    "Books",
  );
  await write("learn/index.html", hubPage({ assets, pictures, ...hubMeta, card: firstCard, updated }, worlds, resolved));
  map.push({ path: "/learn", updated });

  // ── the page for parents, and the numbers it (and the app) quotes ──────────
  const content = await contentStats({ worlds, publicDir, cacheDir, fetchClip, log });
  await write("wikido/stats.json", JSON.stringify(content));
  const landingMeta = meta(LANDING_TITLE, LANDING_DESCRIPTION, "Parents");
  await write(pageFile(LANDING_PATH), landingPage({ assets, pictures, ...landingMeta, card: firstCard, updated }, worlds, content));
  map.push({ path: LANDING_PATH, updated, image: firstCard?.url });

  // ── app shells ─────────────────────────────────────────────────────────────
  const shell = async (path, { title, description, canonical, card }) => {
    await write(pageFile(path), appShell(indexHtml, { title, description, path, canonical, card }));
    counts.shell++;
  };
  await shell("/wikido", {
    ...meta(`${SITE_NAME}: Interactive Picture Encyclopedia for Children`, "Open Wikido: tap the glowing spots on big illustrated pictures to read, listen and step deeper. Free for children, no sign-in.", "Wikido app"),
    canonical: "/wikido",
    card: firstCard,
  });

  await shell("/privacy", {
    ...meta(`Privacy | ${ORG_NAME}`, "What statistics are collected about visits to this site, in plain English for parents.", "Privacy"),
    canonical: "/privacy",
    card: firstCard,
  });
  map.push({ path: "/privacy", updated: null });

  for (const world of worlds) {
    for (const scene of world.scenes.values()) {
      const name = scene.isRoot ? world.title : scene.title;
      if (scene.hasPage) {
        const m = meta(titleOfScene(world, scene), describeScene(scene), scene.isRoot ? world.title : `${world.title} – ${scene.id.replace(/-/g, " ")}`);
        const card = scene.isRoot ? worldCard(world) : cardFor(scene) || worldCard(world);
        await write(pageFile(scene.path), scenePage({ assets, pictures, worldById, guidesByScene, ...m, card }, world, scene));
        counts[scene.isRoot ? "world" : "scene"]++;
        map.push({ path: scene.path, updated: scene.isRoot ? world.updated : scene.updated, image: imageUrl(scene) });
      }
      // one shell per deep-link path; a perspective is the same path with ?lens=,
      // but its own scene path works too (the app settles on the right view)
      const path = scene.isRoot ? `/wikido/${world.id}` : `/wikido/${world.id}/${scene.id}`;
      await shell(path, {
        ...meta(
          `${shorten(name, 70)} – interactive picture | ${SITE_NAME}`,
          `${describeScene(scene)} Interactive picture in Wikido.`,
          `${world.title} – ${scene.id.replace(/-/g, " ")}`,
        ),
        canonical: scene.hasPage ? scene.path : path,
        card: cardFor(scene) || worldCard(world),
      });
    }
  }

  for (const guide of resolved) {
    const m = meta(`${guide.title} | ${SITE_NAME}`, guide.description, "Guide");
    const first = guide.items.find((i) => i.scene.image).scene;
    await write(`learn/guides/${guide.slug}/index.html`, guidePage({ assets, pictures, ...m, card: cardFor(first) }, guide));
    counts.guide++;
    map.push({ path: `/learn/guides/${guide.slug}`, updated: guide.updated, image: imageUrl(first) });
  }

  await write("404.html", notFoundPage({ assets }));
  map.push({ path: "/pricing" }); // an app page, listed so search finds the prices
  await write("sitemap.xml", sitemap(map));
  await write("robots.txt", robots());
  await write("llms.txt", llmsTxt(worlds, resolved));

  let bytes = 0;
  const { readdir } = await import("node:fs/promises");
  for (const f of await readdir(mediaDir)) bytes += (await stat(join(mediaDir, f))).size;
  for (const rel of written) bytes += (await stat(join(distDir, rel))).size;

  return {
    counts,
    skipped,
    bytes,
    stats,
    content,
    worlds: worlds.map((w) => ({ id: w.id, scenes: [...w.scenes.values()].filter((s) => s.hasPage).length })),
  };
}
