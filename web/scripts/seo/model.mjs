// What the search pages are made of: the published worlds as a child sees them,
// loaded with the app's own rules (cloud copy first, bundled pack otherwise).
import { normalizePackForLoad, validateTopicPack } from "../../src/lib/wikido/schema.js";
import { reachableSceneIds, buildWikidoLocation } from "../../src/lib/wikido/urlState.js";
import { findParentSceneId } from "../../src/lib/wikido/tree.js";
import { bookPages, sentences, tidyFact } from "../../src/lib/wikido/book.js";
import { classifyMedia, clean, isSlug } from "./safe.mjs";
import { EXCLUDED_TOPICS, MIN_SCENE_WORDS, RESERVED_SCENE_IDS, RESERVED_TOPIC_IDS } from "./config.mjs";

export { sentences };

const text = (v) => (typeof v === "string" ? clean(v).trim() : "");
const countWords = (s) => s.split(/\s+/).filter(Boolean).length;
const isoDate = (v) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const latest = (...dates) => dates.filter(Boolean).sort().at(-1) || null;

// the /wikido deep link of a scene, in the app's own format
export function wikidoPath(world, sceneId) {
  const scene = world.pack.scenes[sceneId];
  const base = scene?.perspectiveOf && world.pack.scenes[scene.perspectiveOf] ? scene.perspectiveOf : sceneId;
  const { path, query } = buildWikidoLocation(
    { topicId: world.id, sceneId: base, lens: base === sceneId ? "" : scene.lens },
    { rootSceneId: world.rootId },
  );
  const qs = new URLSearchParams(query).toString();
  return qs ? `${path}?${qs}` : path;
}

export const learnPath = (topicId, sceneId, rootId) => (sceneId === rootId ? `/learn/${topicId}` : `/learn/${topicId}/${sceneId}`);

function toScene(world, sceneId, { bucket, log }) {
  const { pack } = world;
  const s = pack.scenes[sceneId];
  const media = (src, what) => {
    if (!src) return null;
    const ok = classifyMedia(src, { bucket });
    if (!ok) log(`dropped ${what} of ${world.id}/${sceneId}: not a site or project storage address`);
    return ok?.url || null;
  };
  const spots = (s.hotspots || []).map((h) => {
    const info = h.info || {};
    const clip = media(h.audio, `audio of spot ${h.id}`);
    const clips = [];
    if (clip) clips.push({ url: clip, kind: "card" });
    else {
      const body = media(h.bodyAudio, `body audio of spot ${h.id}`);
      const fact = media(h.factAudio, `fact audio of spot ${h.id}`);
      if (body) clips.push({ url: body, kind: "body" });
      if (fact) clips.push({ url: fact, kind: "fact" });
    }
    return {
      id: h.id,
      label: text(h.label),
      title: text(info.title) || text(h.label),
      body: (info.body || []).map(text).filter(Boolean),
      fact: tidyFact(text(info.fact)),
      clips,
      childSceneId: h.childSceneId || "",
      childTopicId: h.childTopicId && h.childTopicId !== world.id ? h.childTopicId : "",
    };
  });
  const narration = text(s.narration);
  const src = media(s.image?.src, "picture");
  const perspectiveOf = s.perspectiveOf && pack.scenes[s.perspectiveOf] ? s.perspectiveOf : "";
  return {
    id: sceneId,
    title: text(s.title),
    narration,
    audio: media(s.audio, "narration"),
    image: src ? { src, alt: text(s.image.alt) } : null,
    spots,
    perspectiveOf,
    words: countWords([narration, ...spots.flatMap((h) => [...h.body, h.fact])].join(" ")),
  };
}

function packErrors(pack) {
  return validateTopicPack(pack);
}

// The published worlds. `source` answers publishedTopics() and scenes(id).
export async function loadWorlds({ source, bundled = [], bucket, excluded = EXCLUDED_TOPICS, log = () => {} }) {
  const docs = await source.publishedTopics();
  if (!docs.length) throw new Error("Firestore returned no published worlds: refusing to build an empty site");

  const found = new Map(); // id → { pack, updated, published, sceneUpdated }
  for (const d of docs) {
    if (excluded[d.id]) continue;
    let data = d.data;
    const sceneUpdated = {};
    if (data.sceneStore === "split") {
      const scenes = await source.scenes(d.id);
      if (!scenes.length) throw new Error(`world "${d.id}" is stored split but no scenes came back`);
      data = { ...data, scenes: Object.fromEntries(scenes.map((s) => [s.id, s.data])) };
      for (const s of scenes) sceneUpdated[s.id] = isoDate(s.updateTime);
    }
    const pack = normalizePackForLoad(data);
    const errors = pack?.id === d.id ? packErrors(pack) : [`id does not match the document "${d.id}"`];
    if (errors.length) {
      // as in the app: a broken override falls back to the shipped pack
      if (bundled.some((p) => p.id === d.id)) { log(`published "${d.id}" is invalid, using the bundled pack: ${errors[0]}`); continue; }
      throw new Error(`published world "${d.id}" fails validation:\n- ${errors.slice(0, 10).join("\n- ")}`);
    }
    found.set(d.id, {
      pack,
      updated: isoDate(d.updateTime),
      published: isoDate(data.createdAt),
      sceneUpdated,
    });
  }
  for (const pack of bundled) {
    if (found.has(pack.id) || excluded[pack.id]) continue;
    const errors = packErrors(pack);
    if (errors.length) throw new Error(`bundled world "${pack.id}" fails validation: ${errors[0]}`);
    found.set(pack.id, { pack: normalizePackForLoad(pack), updated: null, published: null, sceneUpdated: {} });
  }

  // bundled worlds lead the shelf, then the curator's order
  const bundledIds = bundled.map((p) => p.id);
  const rank = (id) => {
    const i = bundledIds.indexOf(id);
    return i >= 0 ? [0, i] : [1, Number.isFinite(found.get(id).pack.order) ? found.get(id).pack.order : 1e9];
  };
  const ids = [...found.keys()].sort((a, b) => {
    const [ga, na] = rank(a);
    const [gb, nb] = rank(b);
    return ga - gb || na - nb || a.localeCompare(b);
  });

  const skipped = [];
  const worlds = [];
  for (const id of ids) {
    if (!isSlug(id) || RESERVED_TOPIC_IDS.has(id)) { skipped.push({ ref: id, reason: "id cannot be used in a page address" }); continue; }
    const { pack, updated, published, sceneUpdated } = found.get(id);
    const world = {
      id,
      pack,
      rootId: pack.rootSceneId,
      view: pack.view === "globe" ? "globe" : "pictures",
      title: text(pack.title),
      tagline: text(pack.tagline),
      published,
      scenes: new Map(),
    };
    const reachable = reachableSceneIds(pack);
    const order = [...new Set([...bookPages(pack), ...reachable])].filter((s) => reachable.has(s));
    for (const sceneId of order) {
      if (!isSlug(sceneId) || (sceneId !== world.rootId && RESERVED_SCENE_IDS.has(sceneId))) {
        skipped.push({ ref: `${id}/${sceneId}`, reason: "id cannot be used in a page address" });
        continue;
      }
      const scene = toScene(world, sceneId, { bucket, log });
      scene.isRoot = sceneId === world.rootId;
      scene.path = learnPath(id, sceneId, world.rootId);
      scene.appPath = wikidoPath(world, sceneId);
      scene.published = published;
      scene.updated = sceneUpdated[sceneId] ? latest(sceneUpdated[sceneId]) : updated;
      scene.parentId = scene.isRoot ? "" : (scene.perspectiveOf || findParentSceneId(pack.scenes, sceneId) || world.rootId);
      scene.hasPage = scene.isRoot || scene.words >= MIN_SCENE_WORDS;
      if (!scene.hasPage) skipped.push({ ref: `${id}/${sceneId}`, reason: `${scene.words} words (under ${MIN_SCENE_WORDS})` });
      world.scenes.set(sceneId, scene);
    }
    const root = world.scenes.get(world.rootId);
    const hasChildren = [...world.scenes.values()].some((s) => !s.isRoot && s.hasPage);
    if (!root || (!hasChildren && root.words < MIN_SCENE_WORDS)) {
      skipped.push({ ref: id, reason: "world has too little to show" });
      continue;
    }
    world.updated = latest(updated, ...[...world.scenes.values()].map((s) => s.updated));
    worlds.push(world);
  }
  return { worlds, skipped };
}

// The pages a scene links up to: nearest first is last. Root excluded by the
// caller (the world itself is already a crumb).
export function ancestorsOf(world, scene) {
  const out = [];
  const seen = new Set([scene.id]);
  let id = scene.parentId;
  while (id && id !== world.rootId && !seen.has(id)) {
    seen.add(id);
    const s = world.scenes.get(id);
    if (!s) break;
    if (s.hasPage) out.unshift(s);
    id = s.parentId;
  }
  return out;
}
