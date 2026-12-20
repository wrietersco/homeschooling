// Moving a world between the single-document layout and one document per scene.
// The CLI around this is scripts/migrate-wikido-scenes.mjs; every change here is
// one transaction, so a world is never seen half-moved.
import { countDiscoveries } from "./wikidoPack.js";
import { sameValue } from "./wikidoMerge.js";
import { readTopic, isSplit, splitDoc, shelfSummary, withoutUndefined, SPLIT } from "./wikidoStore.js";

export const DOC_LIMIT = 1_048_576; // Firestore's per-document limit

// close enough to Firestore's own accounting to plan with
export const jsonBytes = (value) => Buffer.byteLength(JSON.stringify(value), "utf8");

export function describeTopic({ data, pack }) {
  const scenes = Object.entries(pack.scenes || {});
  const largest = scenes.map(([id, s]) => [id, jsonBytes(s)]).sort((a, b) => b[1] - a[1])[0] || ["", 0];
  return {
    id: data.id, status: data.status || "", layout: isSplit(data) ? "split" : "single",
    frozenCopy: isSplit(data) && Boolean(data.scenes),
    scenes: scenes.length, spots: countDiscoveries(pack), docBytes: jsonBytes(data),
    largestScene: largest[0], largestSceneBytes: largest[1],
    shelf: shelfSummary(pack),
  };
}

// Single document → scene documents. The old `scenes` map stays on the world doc
// (frozen) for tabs opened before the change, until dropFrozen.
export async function splitTopic(db, topicId) {
  return db.runTransaction(async (tx) => {
    const current = await readTopic(db, topicId, tx);
    if (!current) throw new Error(`"${topicId}" does not exist`);
    if (isSplit(current.data)) return { changed: false };
    const scenes = current.data.scenes || {};
    const col = current.ref.collection("scenes");
    // leftovers from an earlier move that was reversed
    for (const d of (await tx.get(col)).docs) if (!scenes[d.id]) tx.delete(d.ref);
    for (const [id, scene] of Object.entries(scenes)) tx.set(col.doc(id), withoutUndefined(scene));
    tx.set(current.ref, splitDoc(current.pack, scenes));
    return { changed: true, scenes: Object.keys(scenes).length };
  });
}

// Scene documents → single document, carrying every edit made since the split.
export async function joinTopic(db, topicId) {
  return db.runTransaction(async (tx) => {
    const current = await readTopic(db, topicId, tx);
    if (!current) throw new Error(`"${topicId}" does not exist`);
    if (!isSplit(current.data)) return { changed: false };
    const { sceneStore, shelf, ...doc } = current.pack;
    const bytes = jsonBytes(doc);
    if (bytes > DOC_LIMIT * 0.95) throw new Error(`"${topicId}" is ${bytes} bytes — too big for one document again`);
    const docs = (await tx.get(current.ref.collection("scenes"))).docs;
    tx.set(current.ref, { ...doc, updatedAt: Date.now() });
    for (const d of docs) tx.delete(d.ref);
    return { changed: true, scenes: docs.length };
  });
}

// Remove the frozen copy once no old tab can still be open. This is what lets the
// world doc (and the shelf download) stay small and the world keep growing.
export async function dropFrozen(db, topicId) {
  return db.runTransaction(async (tx) => {
    const current = await readTopic(db, topicId, tx);
    if (!current || !isSplit(current.data) || !current.data.scenes) return { changed: false };
    const { scenes, ...doc } = current.data;
    tx.set(current.ref, doc);
    return { changed: true };
  });
}

// Is what is stored now the same scenes as in a backup taken before the move?
export async function verifyAgainst(db, topicId, backupScenes) {
  const now = (await readTopic(db, topicId))?.pack.scenes || {};
  const ids = new Set([...Object.keys(now), ...Object.keys(backupScenes || {})]);
  return [...ids].filter((id) => !sameValue(now[id], backupScenes?.[id]));
}

export { SPLIT };
