// The static shelf index (/wikido/shelf-index.json): the published worlds' cards
// and what is inside them, written by the build so the contents page draws at
// once. The live data then refreshes it. The file is public: never drafts.
import { validateTopicPack, normalizePackForLoad } from "./schema.js";
import { cloudCard, worldInside } from "./shelfData.js";
import { SMALL_WORLDS } from "./shelves.js";

export const SHELF_INDEX_URL = "/wikido/shelf-index.json";
const VERSION = 1;

/**
 * { v, cloud: [summary], inside: { worldId: { tiles } | { places } } }, read the
 * way the app reads it. `source` answers publishedTopics() and scenes(id).
 */
export async function buildShelfIndex({ source, bundled = [] }) {
  const docs = (await source.publishedTopics()).filter((d) => d.data.status === "published");
  const cloud = [];
  const inside = {};
  const add = (id, view, rootId, scene) => {
    const root = scene(rootId);
    if (!SMALL_WORLDS.has(id) && root) inside[id] = worldInside({ id, globe: view === "globe", root, scene });
  };
  const fromPack = (pack) => add(pack.id, pack.view, pack.rootSceneId, (s) => pack.scenes[s]);

  for (const { id, data } of docs) {
    const card = cloudCard(id, data);
    if (card?.summary) cloud.push(card.summary);
    if (data.sceneStore === "split") {
      const scenes = new Map((await source.scenes(id)).map((s) => [s.id, s.data]));
      add(id, data.view, data.rootSceneId, (s) => scenes.get(s));
      continue;
    }
    const pack = normalizePackForLoad(data);
    if (!validateTopicPack(pack).length) fromPack({ ...pack, id });
  }
  // a shipped world without a (working) published edit shows what it shipped with
  for (const pack of bundled) if (!inside[pack.id]) fromPack(pack);
  return { v: VERSION, cloud, inside };
}

/** The parsed file when it is what this app expects, otherwise null. */
export function readShelfIndex(json) {
  const ok = json?.v === VERSION
    && Array.isArray(json.cloud)
    && json.cloud.every((t) => t && typeof t.id === "string" && typeof t.title === "string" && !t.draft)
    && json.inside && typeof json.inside === "object"
    && Object.values(json.inside).every((w) => Array.isArray(w?.tiles) || Array.isArray(w?.places));
  return ok ? json : null;
}

/** null when the file is missing, broken or slow: the page then loads as without it. */
export async function fetchShelfIndex({ fetchImpl = globalThis.fetch, timeout = 1500 } = {}) {
  let timer;
  try {
    const read = fetchImpl(SHELF_INDEX_URL).then(async (res) => (res.ok ? readShelfIndex(await res.json()) : null));
    const late = new Promise((resolve) => { timer = setTimeout(resolve, timeout, null); });
    return await Promise.race([read, late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
