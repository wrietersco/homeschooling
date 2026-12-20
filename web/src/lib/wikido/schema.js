// Wikido content packs are hand-authored by developers (never runtime-generated),
// so the schema validator's job is to fail LOUDLY at load/test time when a pack is
// malformed — a typo'd scene reference or an out-of-range hotspot coordinate would
// otherwise surface to a child as a broken, silent screen.

// Hotspot x/y are PERCENTAGES of the scene image (0–100), so artwork can be
// re-exported at any resolution without re-measuring hotspots.
import {
  validateSceneHierarchy, isCrossTopicDoorway,
  validateCrossTopicDoorways, validatePackCrossTopicDoorways,
} from "../../../../functions/lib/wikidoHierarchy.js";
import { isGlobeHub, validateSpotGeo, validateGlobeHubSpot } from "../../../../functions/lib/wikidoGlobe.js";
import { sceneChildIds, validatePerspectives, dropUnreadyLenses } from "../../../../functions/lib/wikidoPerspectives.js";

export { validateCrossTopicDoorways, validatePackCrossTopicDoorways };

function isPercent(n) {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;
}

// which voice recorded a clip — the studio marks it so voices can be mixed
// per spot; anything else is a typo the curator wants to hear about
function isVoiceEngine(v) {
  return v === "kokoro" || v === "paid";
}

function isSlug(s) {
  return typeof s === "string" && /^[a-z0-9][a-z0-9-]*$/.test(s);
}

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

function checkImage(img, path, errors) {
  if (!img || typeof img !== "object") {
    errors.push(`${path}: image must be an object { src, alt }`);
    return;
  }
  if (typeof img.src !== "string" || !img.src) errors.push(`${path}: image.src is required`);
  if (typeof img.alt !== "string" || !img.alt) errors.push(`${path}: image.alt is required`);
}

function checkInfo(info, path, errors) {
  if (!info || typeof info !== "object") {
    errors.push(`${path}: info { title, body } is required`);
    return;
  }
  if (typeof info.title !== "string" || !info.title.trim()) errors.push(`${path}: info.title is required`);
  if (!Array.isArray(info.body) || info.body.length === 0 || info.body.some((p) => typeof p !== "string" || !p.trim())) {
    errors.push(`${path}: info.body must be a non-empty array of paragraphs`);
  }
  if (info.fact !== undefined && (typeof info.fact !== "string" || !info.fact.trim())) {
    errors.push(`${path}: info.fact, when present, must be a non-empty string`);
  }
}

// Validates a full topic pack. Returns an array of human-readable error strings
// (empty = the pack is publishable).
export function validateTopicPack(pack) {
  const errors = [];
  if (!pack || typeof pack !== "object") return ["pack must be an object"];
  if (!isSlug(pack.id)) errors.push(`id "${pack.id}" must be a kebab-case slug`);
  if (typeof pack.title !== "string" || !pack.title.trim()) errors.push("title is required");
  if (typeof pack.tagline !== "string" || !pack.tagline.trim()) errors.push("tagline is required");
  // hand-authored packs carry a shelf cover; studio packs may omit it and use
  // the root scene's artwork instead
  if (pack.cover !== undefined) checkImage(pack.cover, `${pack.id}.cover`, errors);
  if (pack.view !== undefined && pack.view !== "globe") {
    errors.push(`view must be "globe" when present`);
  }
  if (!isSlug(pack.rootSceneId)) errors.push("rootSceneId must be a scene id");

  const scenes = pack.scenes;
  if (!scenes || typeof scenes !== "object" || Array.isArray(scenes) || Object.keys(scenes).length === 0) {
    errors.push("scenes must be a non-empty object keyed by scene id");
    return errors;
  }
  if (pack.rootSceneId && !scenes[pack.rootSceneId]) {
    errors.push(`rootSceneId "${pack.rootSceneId}" has no matching scene`);
  }

  for (const [sceneId, scene] of Object.entries(scenes)) {
    const path = `scenes.${sceneId}`;
    const hub = isGlobeHub(pack, sceneId); // the globe hub renders code, not artwork
    if (!isSlug(sceneId)) errors.push(`${path}: scene keys must be kebab-case slugs`);
    if (typeof scene.title !== "string" || !scene.title.trim()) errors.push(`${path}: title is required`);
    if (!hub) checkImage(scene.image, path, errors);
    if (typeof scene.narration !== "string" || !scene.narration.trim()) {
      errors.push(`${path}: narration (read-aloud text) is required`);
    }
    if (scene.audio !== undefined && (typeof scene.audio !== "string" || !scene.audio)) {
      errors.push(`${path}: audio, when present, must be an asset path`);
    }
    if (scene.audioEngine !== undefined && !isVoiceEngine(scene.audioEngine)) {
      errors.push(`${path}: audioEngine, when present, must be "kokoro" or "paid"`);
    }
    if (!Array.isArray(scene.hotspots) || (scene.hotspots.length === 0 && !hub)) {
      errors.push(`${path}: hotspots must be a non-empty array`);
      continue;
    }

    const hotspotIds = new Set();
    for (const spot of scene.hotspots) {
      const spotId = spot?.id || "(missing id)";
      const spotPath = `${path}.hotspots[${spotId}]`;
      if (!isSlug(spot?.id)) errors.push(`${spotPath}: id must be a kebab-case slug`);
      if (hotspotIds.has(spot.id)) errors.push(`${spotPath}: duplicate hotspot id in scene`);
      hotspotIds.add(spot.id);
      if (typeof spot.label !== "string" || !spot.label.trim()) errors.push(`${spotPath}: label is required`);
      if (!hub && (!isPercent(spot?.x) || !isPercent(spot?.y))) {
        errors.push(`${spotPath}: x/y must be percentages between 0 and 100`);
      }
      if (hub) {
        // a globe spot is pinned to the planet by lat/lng; x/y are unused there
        errors.push(...validateGlobeHubSpot(spot, spotPath));
      } else {
        errors.push(...validateSpotGeo(spot, spotPath));
      }
      if (typeof spot.blurb !== "string" || !spot.blurb.trim()) errors.push(`${spotPath}: blurb (hover one-liner) is required`);
      checkInfo(spot.info, spotPath, errors);
      if (spot.audio !== undefined && (typeof spot.audio !== "string" || !spot.audio)) {
        errors.push(`${spotPath}: audio, when present, must be an asset path`);
      }
      if (spot.audioEngine !== undefined && !isVoiceEngine(spot.audioEngine)) {
        errors.push(`${spotPath}: audioEngine, when present, must be "kokoro" or "paid"`);
      }
      if (spot.childTopicId !== undefined) {
        if (!isSlug(spot.childTopicId)) {
          errors.push(`${spotPath}: childTopicId must be a kebab-case slug`);
        } else if (spot.childTopicId === pack.id) {
          errors.push(`${spotPath}: childTopicId must name a DIFFERENT topic — doorways inside this topic just use childSceneId`);
        } else if (spot.childSceneId === undefined) {
          errors.push(`${spotPath}: childTopicId needs a childSceneId to open inside that topic`);
        }
      }
      if (spot.childSceneId !== undefined) {
        if (!isSlug(spot.childSceneId)) errors.push(`${spotPath}: childSceneId must be a scene slug`);
        else if (!isCrossTopicDoorway(spot, pack.id) && !scenes[spot.childSceneId]) {
          // a cross-topic doorway's childSceneId lives in the OTHER pack, so it
          // is resolved by validatePackCrossTopicDoorways over the full registry
          errors.push(`${spotPath}: childSceneId "${spot.childSceneId}" has no matching scene`);
        }
      }
    }
  }
  errors.push(...validatePerspectives(scenes, pack.rootSceneId, { hubId: pack.view === "globe" ? pack.rootSceneId : null }));
  errors.push(...validateSceneHierarchy(scenes, pack.rootSceneId, pack.id));
  return errors;
}
