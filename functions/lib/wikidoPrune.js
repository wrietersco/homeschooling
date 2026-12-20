// What a child is offered of a saved world: trivial repairs, then everything
// not ready or not reachable is dropped. Shared by the web loader and by the
// server, which stores the same counts on a split world's shelf summary.
import { isCrossTopicDoorway } from "./wikidoHierarchy.js";
import { isGlobeHub } from "./wikidoGlobe.js";
import { sceneChildIds, dropUnreadyLenses } from "./wikidoPerspectives.js";

function slugFromLabel(label, fallback) {
  const s = String(label || "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return s || fallback;
}

// Light load-time repair for saved topics: a hotspot saved without an id (older
// studio saves) gets one derived from its label, with duplicates de-duplicated.
// Only trivially repairable gaps are fixed — everything else still fails
// validateTopicPack loudly. Returns the pack unchanged when nothing needs fixing.
export function normalizePackForLoad(pack, opts) {
  if (!pack || typeof pack !== "object" || !pack.scenes) return pack;
  let changed = false;
  const scenes = {};
  for (const [sceneId, scene] of Object.entries(pack.scenes)) {
    const hotspots = [];
    const seen = new Set();
    for (const spot of scene?.hotspots || []) {
      let id = spot?.id;
      if (!id) { id = slugFromLabel(spot?.label, "spot"); changed = true; }
      let unique = id;
      let n = 2;
      while (seen.has(unique)) { unique = `${id}-${n++}`; changed = true; }
      seen.add(unique);
      hotspots.push(unique === spot?.id ? spot : { ...spot, id: unique });
    }
    scenes[sceneId] = hotspots === scene?.hotspots ? scene : { ...scene, hotspots };
  }
  const healed = changed ? { ...pack, scenes } : pack;
  return pruneSwitchedOffPlaces(healed, opts);
}

// Children can only ever see what is reachable from the globe's entrance, so a
// globe world is loaded as exactly that: switched-off hub places (`enabled:
// false`) are dropped, then every scene no longer reachable from the hub is
// dropped too. Unfinished or orphaned scenes (an unpainted switched-off place,
// leftovers of an abandoned pin, a deleted doorway) must never stop the WHOLE
// globe from loading — before this, one such scene made validation fail and the
// child silently got the empty bundled shell: no pins at all.
export function pruneSwitchedOffPlaces(input, { shutUnpainted = true } = {}) {
  if (!input || !input.scenes || !input.rootSceneId) return input;
  // a perspective still being made (no picture / no spots) is not offered to
  // children; its scene and whatever only it leads to go with it
  const ready = dropUnreadyLenses(input);
  const pack = shutUnpainted ? shutUnpaintedDoorways(ready) : ready;
  const hub = pack.scenes[pack.rootSceneId];
  if (!hub) return pack;
  // switched-off places only exist on a globe's hub; every world drops loose scenes
  const keep = pack.view === "globe" ? (hub.hotspots || []).filter((h) => h?.enabled !== false) : (hub.hotspots || []);
  const scenes = { ...pack.scenes, [pack.rootSceneId]: keep.length === (hub.hotspots || []).length ? hub : { ...hub, hotspots: keep } };
  const reachable = new Set([pack.rootSceneId]);
  const queue = [pack.rootSceneId];
  while (queue.length) {
    const scene = scenes[queue.pop()];
    // doorways and perspective pictures alike
    for (const childId of sceneChildIds(scene, pack.id)) {
      if (scenes[childId] && !reachable.has(childId)) {
        reachable.add(childId);
        queue.push(childId);
      }
    }
  }
  let dropped = pack !== input || keep.length !== (hub.hotspots || []).length;
  for (const id of Object.keys(scenes)) if (!reachable.has(id)) { delete scenes[id]; dropped = true; }
  return dropped ? { ...pack, scenes } : pack;
}

// A child scene is saved and linked before its picture is painted. Until then
// its doorway is a plain fact card (and the scene is pruned as unreachable),
// instead of the missing picture hiding the whole world. Pins on the globe hub
// are left alone: an unpainted enabled place is still reported.
export function shutUnpaintedDoorways(pack) {
  let changed = false;
  const scenes = {};
  for (const [sceneId, scene] of Object.entries(pack.scenes)) {
    scenes[sceneId] = scene;
    if (isGlobeHub(pack, sceneId)) continue;
    const unpainted = (spot) => {
      const child = !isCrossTopicDoorway(spot, pack.id) && pack.scenes[spot.childSceneId];
      return Boolean(child) && spot.childSceneId !== pack.rootSceneId && !child.image?.src;
    };
    if (!(scene.hotspots || []).some(unpainted)) continue;
    changed = true;
    scenes[sceneId] = {
      ...scene,
      hotspots: scene.hotspots.map((spot) => {
        if (!unpainted(spot)) return spot;
        const { childSceneId, ...card } = spot;
        return card;
      }),
    };
  }
  return changed ? { ...pack, scenes } : pack;
}
