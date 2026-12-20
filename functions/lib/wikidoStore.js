// Where a Wikido world lives in Firestore. Two layouts, one interface:
//   legacy — wikidoTopics/{id} holds everything, scenes in a `scenes` map
//   split  — `sceneStore: "split"`; each scene is wikidoTopics/{id}/scenes/{sceneId}
//            and the world doc keeps the metadata + a `shelf` summary
// A migrated world may keep its old `scenes` map as a frozen copy for app tabs
// opened before the change. Nothing here reads or changes it.
import { countDiscoveries } from "./wikidoPack.js";
import { normalizePackForLoad } from "./wikidoPrune.js";
import { sameValue } from "./wikidoMerge.js";

export const COLLECTION = "wikidoTopics";
export const SPLIT = "split";
const CHUNK = 400; // Firestore batch limit is 500

export const isSplit = (data) => data?.sceneStore === SPLIT;
const topicRef = (db, id) => db.collection(COLLECTION).doc(id);
const scenesCol = (ref) => ref.collection("scenes");

// Firestore rejects undefined values — strip them from any write payload.
export function withoutUndefined(value) {
  if (Array.isArray(value)) return value.map((v) => withoutUndefined(v)).filter((v) => v !== undefined);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      out[k] = withoutUndefined(v);
    }
    return out;
  }
  return value;
}

// The shelf card of a split world, counted as a child would see it.
export function shelfSummary(pack) {
  const ready = normalizePackForLoad(pack);
  const scenes = Object.values(ready.scenes || {});
  const root = ready.scenes?.[ready.rootSceneId]?.image;
  return {
    sceneCount: scenes.length,
    discoveryCount: countDiscoveries(ready),
    cover: ready.cover || (root?.src ? root : scenes.find((s) => s.image?.src)?.image) || null,
  };
}

// → { ref, data (the world doc), pack (with its scenes) } or null
export async function readTopic(db, topicId, tx = null) {
  const ref = topicRef(db, topicId);
  const read = (target) => (tx ? tx.get(target) : target.get());
  const snap = await read(ref);
  if (!snap.exists) return null;
  const data = snap.data();
  if (!isSplit(data)) return { ref, data, pack: data };
  const scenes = {};
  for (const d of (await read(scenesCol(ref))).docs) scenes[d.id] = d.data();
  return { ref, data, pack: { ...data, scenes } };
}

// the world doc of a split world
export function splitDoc(pack, frozen) {
  const { scenes, ...meta } = pack;
  return withoutUndefined({
    ...meta,
    sceneStore: SPLIT,
    discoveryCount: countDiscoveries(pack),
    shelf: shelfSummary(pack),
    updatedAt: Date.now(),
    ...(frozen ? { scenes: frozen } : {}),
  });
}

export async function writeScenes(db, topicId, scenes) {
  const col = scenesCol(topicRef(db, topicId));
  const entries = Object.entries(scenes || {});
  for (let i = 0; i < entries.length; i += CHUNK) {
    const batch = db.batch();
    for (const [id, scene] of entries.slice(i, i + CHUNK)) batch.set(col.doc(id), withoutUndefined(scene));
    await batch.commit();
  }
}

export async function deleteScenes(db, topicId) {
  const docs = (await scenesCol(topicRef(db, topicId)).select().get()).docs;
  for (let i = 0; i < docs.length; i += CHUNK) {
    const batch = db.batch();
    for (const d of docs.slice(i, i + CHUNK)) batch.delete(d.ref);
    await batch.commit();
  }
}

// A new world. The world doc is written last, so it is never seen half-built.
export async function createTopic(db, topicId, pack) {
  await writeScenes(db, topicId, pack.scenes);
  await topicRef(db, topicId).set(splitDoc(pack));
}

// Read-modify-write of a whole world in ONE transaction. `mutator` gets a copy
// of the stored pack (null when the world is gone) and returns
// { pack, result, backups? }. Only the scenes it actually changed are written,
// so writers working on different scenes cannot overwrite each other. The
// mutator may run again if someone else writes first: keep it free of side effects.
export async function mutateTopic(db, topicId, mutator) {
  return db.runTransaction(async (tx) => {
    const current = await readTopic(db, topicId, tx);
    const { pack, result, backups = [] } = await mutator(current ? structuredClone(current.pack) : null);
    if (!current || !pack) return result;
    const { ref, data } = current;
    for (const backup of backups) tx.set(ref.collection("editBackups").doc(), withoutUndefined(backup));
    if (!isSplit(data)) {
      tx.set(ref, withoutUndefined({ ...pack, discoveryCount: countDiscoveries(pack), updatedAt: Date.now() }));
      return result;
    }
    const before = current.pack.scenes;
    for (const [id, scene] of Object.entries(pack.scenes)) {
      const clean = withoutUndefined(scene);
      if (!sameValue(before[id], clean)) tx.set(scenesCol(ref).doc(id), clean);
    }
    for (const id of Object.keys(before)) if (!pack.scenes[id]) tx.delete(scenesCol(ref).doc(id));
    tx.set(ref, splitDoc(pack, data.scenes));
    return result;
  });
}

// Change one scene without reading the rest of the world. For writes that leave
// the shelf summary as it was: voices, spot positions, card text.
// `fn(scene)` gets the stored scene (undefined when gone) and returns the new one.
export async function mutateScene(db, topicId, sceneId, fn) {
  const ref = topicRef(db, topicId);
  return db.runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    const split = isSplit(data);
    const sceneRef = scenesCol(ref).doc(sceneId);
    const stored = split ? (await tx.get(sceneRef)).data() : data?.scenes?.[sceneId];
    const next = withoutUndefined(await fn(stored ? structuredClone(stored) : undefined));
    if (split) {
      tx.set(sceneRef, next);
      tx.update(ref, { updatedAt: Date.now() });
    } else {
      tx.update(ref, { [`scenes.${sceneId}`]: next, updatedAt: Date.now() });
    }
    return next;
  });
}

// World doc first (families lose it at once), then its scene documents.
export async function deleteTopic(db, topicId) {
  await topicRef(db, topicId).delete();
  await deleteScenes(db, topicId);
}

// Every other world with its scene ids — enough to resolve cross-world doorways.
export async function knownWorlds(db, excludeId = "") {
  const docs = (await db.collection(COLLECTION).get()).docs.filter((d) => d.id !== excludeId);
  return Promise.all(docs.map(async (d) => {
    const data = d.data();
    const scenes = isSplit(data)
      ? (await scenesCol(topicRef(db, d.id)).select().get()).docs.map((s) => s.id)
      : Object.keys(data.scenes || {});
    return { id: d.id, title: data.title, scenes };
  }));
}
