// What the contents page shows of a world: its card (the summary) and what is
// inside it (section tiles, or a globe's places). Pure, and imported by both the
// app and the build (scripts/build-seo.mjs), so there is one definition.
import { validateTopicPack, normalizePackForLoad } from "./schema.js";
import { chapterTiles } from "./book.js";
import { tripGroups } from "./trip.js";

export function summaryFromPack(pack, { source, draft = false } = {}) {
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

/**
 * The card of a stored world: { summary, pack? }, { errors } when it is broken,
 * or null when a split world has no card yet.
 */
export function cloudCard(id, data) {
  // a split world's card comes from its summary: its scenes load when it opens
  if (data.sceneStore === "split") return data.shelf?.cover ? { summary: summaryFromShelf(id, data) } : null;
  // trivially repairable gaps (e.g. a hotspot saved without an id by an
  // older studio save) are healed before strict validation
  const pack = normalizePackForLoad(data);
  const errors = validateTopicPack(pack, { allowMissingArtwork: false });
  if (errors.length) return { errors };
  return { summary: summaryFromPack(pack, { source: "cloud", draft: pack.status === "draft" }), pack };
}

/** { places } for a globe world, { tiles } for a picture world. */
export function worldInside({ id, globe, root, scene }) {
  if (!globe) return { tiles: chapterTiles(root, scene) };
  return {
    places: tripGroups(root, id).map((g) => ({
      id: g.id,
      name: g.name,
      spots: g.spots.map((s) => ({ id: s.childSceneId, name: s.label, img: scene(s.childSceneId)?.image?.src || "" })),
    })),
  };
}
