// Data access for the Wikido encyclopedia. Topics come from two places:
//   • developer-authored packs bundled with the app (the canonical, curated set),
//   • superadmin-generated topics published to the `wikidoTopics` Firestore
//     collection via the Wikido Studio (see functions/agents/wikido.js).
// Both use the same pack shape and the same runtime. This service is the single
// seam the UI talks to.
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { wikidoTopicPacks } from "@/lib/wikido";
import { validateTopicPack, normalizePackForLoad } from "@/lib/wikido/schema";

const packCache = new Map();

function packById(topicId) {
  return wikidoTopicPacks.find((p) => p.id === topicId) || null;
}

function summaryFromPack(pack, { source, draft = false } = {}) {
  return {
    id: pack.id,
    title: pack.title,
    tagline: pack.tagline,
    emoji: pack.emoji || "🌟",
    // hand-authored packs use a public/ path; generated ones use their root
    // scene's artwork (the cover doubles as shelf art for both). Globe worlds
    // have no hub artwork — the shelf card borrows the first painted place.
    cover: pack.cover || shelfCover(pack),
    view: pack.view === "globe" ? "globe" : "pictures",
    sceneCount: Object.keys(pack.scenes || {}).length,
    discoveryCount: Object.values(pack.scenes || {}).reduce((n, s) => n + (s.hotspots?.length || 0), 0),
    order: Number.isFinite(pack.order) ? pack.order : null,
    source,
    draft,
  };
}

// The first scene with real artwork — the globe hub itself never has any.
function shelfCover(pack) {
  const root = pack.scenes?.[pack.rootSceneId]?.image;
  if (root?.src) return root;
  for (const scene of Object.values(pack.scenes || {})) {
    if (scene.image?.src) return scene.image;
  }
  return null;
}

function summaryFromShelf(id, data) {
  return {
    id,
    title: data.title,
    tagline: data.tagline,
    emoji: data.emoji || "🌟",
    cover: data.shelf.cover,
    view: data.view === "globe" ? "globe" : "pictures",
    sceneCount: data.shelf.sceneCount,
    discoveryCount: data.shelf.discoveryCount,
    order: Number.isFinite(data.order) ? data.order : null,
    source: "cloud",
    draft: data.status === "draft",
  };
}

// The stored world with a split one's scene documents put back under `scenes`
// (any `scenes` still on its world doc is an old frozen copy). null = no doc.
async function fetchCloudPack(topicId) {
  const snap = await getDoc(doc(db, "wikidoTopics", topicId));
  if (!snap.exists()) return null;
  let data = snap.data();
  if (data.sceneStore === "split") {
    const scenes = await getDocs(collection(db, "wikidoTopics", topicId, "scenes"));
    data = { ...data, scenes: Object.fromEntries(scenes.docs.map((d) => [d.id, d.data()])) };
  }
  const pack = normalizePackForLoad(data);
  return { pack, errors: validateTopicPack(pack) };
}

// Shelf summary for the topic picker (no heavy scene data).
export function listWikidoTopics() {
  return wikidoTopicPacks.map((p) => summaryFromPack(p, { source: "bundled" }));
}

// Published topics generated in the Wikido Studio (plus drafts when the caller
// is a superadmin previewing them). Never throws — the bundled shelf must keep
// working when Firestore is unreachable.
export async function fetchCloudTopics({ includeDrafts = false } = {}) {
  try {
    const base = collection(db, "wikidoTopics");
    const snap = includeDrafts
      ? await getDocs(base)
      : await getDocs(query(base, where("status", "==", "published")));
    const topics = [];
    for (const d of snap.docs) {
      // a split world's card comes from its summary: its scenes load when it opens
      const data = d.data();
      if (data.sceneStore === "split") {
        packCache.delete(d.id);
        if (data.shelf?.cover) topics.push(summaryFromShelf(d.id, data));
        continue;
      }
      // trivially repairable gaps (e.g. a hotspot saved without an id by an
      // older studio save) are healed before strict validation
      const pack = normalizePackForLoad(data);
      const errors = validateTopicPack(pack, { allowMissingArtwork: false });
      if (errors.length) {
        console.error(`[wikido] cloud topic "${d.id}" failed validation:\n- ${errors.join("\n- ")}`);
        continue;
      }
      packCache.set(d.id, pack);
      topics.push(summaryFromPack(pack, { source: "cloud", draft: pack.status === "draft" }));
    }
    return topics;
  } catch (e) {
    console.error("[wikido] cloud topics unavailable:", e?.message || e);
    return [];
  }
}

// What one contents chapter shows: the root picture and its sections. A split
// world is read scene by scene, so the contents never loads a whole world.
export async function loadWikidoChapter(topicId) {
  const fromPack = (pack) => (pack ? {
    root: pack.scenes[pack.rootSceneId],
    scene: (id) => pack.scenes[id],
  } : null);
  try {
    if (!packById(topicId) && packCache.has(topicId)) return fromPack(packCache.get(topicId));
    // an unreadable or missing world doc is loadWikidoTopic's to handle (it falls back to the bundled pack)
    const snap = await getDoc(doc(db, "wikidoTopics", topicId)).catch(() => null);
    if (!snap?.exists() || snap.data().sceneStore !== "split") return fromPack(await loadWikidoTopic(topicId));
    const read = async (id) => {
      const s = await getDoc(doc(db, "wikidoTopics", topicId, "scenes", id));
      return s.exists() ? s.data() : null;
    };
    const root = await read(snap.data().rootSceneId);
    const ids = (root?.hotspots || []).filter((h) => h.childSceneId && !h.childTopicId).map((h) => h.childSceneId);
    const children = new Map((await Promise.all(ids.map(async (id) => [id, await read(id)]))));
    return root ? { root, scene: (id) => children.get(id) } : null;
  } catch (e) {
    console.error(`[wikido] chapter "${topicId}" could not be loaded:`, e?.message || e);
    return fromPack(getWikidoTopic(topicId));
  }
}

// Full validated pack, or null when the topic doesn't exist / failed validation.
// Invalid packs are logged loudly (console.error) because they mean a developer
// published broken content, but the app must not crash a child's screen.
export function getWikidoTopic(topicId) {
  if (packCache.has(topicId)) return packCache.get(topicId);
  const pack = packById(topicId);
  if (!pack) return null;
  const errors = validateTopicPack(pack);
  if (errors.length) {
    console.error(`[wikido] topic "${topicId}" failed schema validation:\n- ${errors.join("\n- ")}`);
    packCache.set(topicId, null);
    return null;
  }
  packCache.set(topicId, pack);
  return pack;
}

// Async load for the explorer: bundled packs resolve synchronously; studio
// topics are fetched from Firestore (published, or drafts for superadmins —
// the rules enforce that, and validation re-runs on whatever arrives).
export async function loadWikidoTopic(topicId) {
  const bundled = packById(topicId);
  if (!bundled && packCache.has(topicId)) return packCache.get(topicId);
  try {
    let found = await fetchCloudPack(topicId);
    // the world and its scenes are two reads: a save between them can look
    // broken, so look once more before giving up
    if (found?.errors.length) found = await fetchCloudPack(topicId);
    if (!found) { packCache.delete(topicId); return getWikidoTopic(topicId); }
    const { pack, errors } = found;
    if (errors.length) {
      console.error(`[wikido] cloud topic "${topicId}" failed validation:\n- ${errors.join("\n- ")}`);
      packCache.delete(topicId);
      return bundled ? getWikidoTopic(topicId) : null;
    }
    packCache.set(topicId, pack);
    return pack;
  } catch (e) {
    // Draft overrides are unreadable to students. The shipped pack remains
    // available until its edited version is published, and during outages.
    // For a bundled world, "denied" just means there is no published override.
    if (!(bundled && e?.code === "permission-denied")) console.error(`[wikido] topic "${topicId}" could not be loaded:`, e?.message || e);
    packCache.delete(topicId);
    return bundled ? getWikidoTopic(topicId) : null;
  }
}
