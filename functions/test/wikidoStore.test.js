import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeFirestore } from "./helpers/fakeFirestore.js";
import { createTopic, readTopic, mutateTopic, mutateScene, deleteTopic, knownWorlds, shelfSummary } from "../lib/wikidoStore.js";
import { buildChanges, mergeChanges, sameValue } from "../lib/wikidoMerge.js";
import { splitTopic, joinTopic, dropFrozen, verifyAgainst, describeTopic } from "../lib/wikidoMigrate.js";

const spot = (id, extra = {}) => ({ id, label: id, blurb: id, x: 50, y: 50, info: { title: id, body: ["b"] }, ...extra });
const scene = (id, hotspots, extra = {}) => ({ id, title: id, narration: "n", image: { src: `https://x/${id}.jpg`, alt: id }, hotspots, ...extra });
const world = () => ({
  id: "w", title: "World", tagline: "t", status: "published", rootSceneId: "root",
  music: [{ id: "m1" }],
  scenes: {
    root: scene("root", [spot("door", { childSceneId: "deep" }), spot("fact")]),
    deep: scene("deep", [spot("a")]),
  },
});
const legacyDb = () => fakeFirestore({ "wikidoTopics/w": world() });
async function splitDb() {
  const db = legacyDb();
  await splitTopic(db, "w");
  await dropFrozen(db, "w");
  db.writes.length = 0;
  return db;
}
const sceneDocs = (db) => Object.keys(db.dump()).filter((k) => k.startsWith("wikidoTopics/w/scenes/"));
const edit = (pack, fn) => { const next = structuredClone(pack); fn(next); return buildChanges(pack, next); };
const save = (db, changes) => mutateTopic(db, "w", (stored) => {
  const merged = mergeChanges(stored, changes);
  return merged.conflicts.length ? { result: merged.conflicts } : { pack: merged.pack, result: [] };
});

test("createTopic writes one document per scene and a shelf summary on the world", async () => {
  const db = fakeFirestore();
  await createTopic(db, "w", world());
  const doc = db.dump()["wikidoTopics/w"];
  assert.equal(doc.sceneStore, "split");
  assert.equal(doc.scenes, undefined);
  assert.deepEqual(doc.shelf, { sceneCount: 2, discoveryCount: 3, cover: { src: "https://x/root.jpg", alt: "root" } });
  assert.equal(sceneDocs(db).length, 2);
  assert.ok(sameValue((await readTopic(db, "w")).pack.scenes, world().scenes));
});

test("the shelf summary counts what a child can reach, not what is stored", () => {
  const pack = world();
  pack.scenes.deep.image.src = ""; // not painted yet
  assert.deepEqual(shelfSummary(pack).sceneCount, 1);
  assert.equal(shelfSummary(pack).discoveryCount, 2);
});

test("mutateTopic writes only the scenes that changed", async () => {
  const db = await splitDb();
  await mutateTopic(db, "w", (pack) => { pack.scenes.deep.title = "Deeper"; return { pack }; });
  assert.deepEqual(db.writes.map(([, path]) => path), ["wikidoTopics/w/scenes/deep", "wikidoTopics/w"]);
});

test("a world can outgrow one document: scenes are not copied onto the world doc", async () => {
  const db = await splitDb();
  await mutateTopic(db, "w", (pack) => {
    for (let i = 0; i < 1000; i++) {
      pack.scenes[`s${i}`] = scene(`s${i}`, [spot("a")], { narration: "x".repeat(2000) });
      pack.scenes.root.hotspots.push(spot(`d${i}`, { childSceneId: `s${i}` }));
    }
    pack.scenes.root.hotspots = pack.scenes.root.hotspots.slice(0, 2);
    return { pack };
  });
  assert.equal(sceneDocs(db).length, 1002);
  assert.ok(JSON.stringify(db.dump()["wikidoTopics/w"]).length < 2000);
});

for (const [layout, make] of [["single-document", async () => legacyDb()], ["split", splitDb]]) {
  test(`${layout}: a Studio save keeps what another writer added meanwhile`, async () => {
    const db = await make();
    const loaded = (await readTopic(db, "w")).pack;
    // meanwhile: a new scene + its doorway, and a recorded voice
    await mutateTopic(db, "w", (pack) => {
      pack.scenes.added = scene("added", [spot("z")]);
      pack.scenes.root.hotspots.push(spot("new-door", { childSceneId: "added" }));
      return { pack };
    });
    await mutateScene(db, "w", "deep", (s) => ({ ...s, audio: "https://x/deep.mp3" }));
    // the older tab edits a title and adds a spot
    const conflicts = await save(db, edit(loaded, (p) => {
      p.scenes.deep.title = "Edited";
      p.scenes.root.hotspots.push(spot("mine"));
    }));
    assert.deepEqual(conflicts, []);
    const { pack } = await readTopic(db, "w");
    assert.equal(pack.scenes.deep.title, "Edited");
    assert.equal(pack.scenes.deep.audio, "https://x/deep.mp3");
    assert.ok(pack.scenes.added);
    assert.deepEqual(pack.scenes.root.hotspots.map((h) => h.id), ["door", "fact", "new-door", "mine"]);
    assert.deepEqual(pack.music, [{ id: "m1" }]);
  });

  test(`${layout}: both changing the same field is refused, not overwritten`, async () => {
    const db = await make();
    const loaded = (await readTopic(db, "w")).pack;
    await mutateScene(db, "w", "deep", (s) => ({ ...s, title: "Theirs" }));
    const conflicts = await save(db, edit(loaded, (p) => { p.scenes.deep.title = "Mine"; }));
    assert.deepEqual(conflicts, ["scenes.deep.title"]);
    assert.equal((await readTopic(db, "w")).pack.scenes.deep.title, "Theirs");
  });
}

test("a delete goes through when only a voice was added, and is refused when the text changed", () => {
  const base = world();
  const changes = edit(base, (p) => { delete p.scenes.deep; });
  const voiced = world();
  voiced.scenes.deep.audio = "https://x/a.mp3";
  voiced.scenes.deep.hotspots[0].audio = "https://x/b.mp3";
  assert.equal(mergeChanges(voiced, changes).pack.scenes.deep, undefined);
  const rewritten = world();
  rewritten.scenes.deep.narration = "Rewritten";
  assert.deepEqual(mergeChanges(rewritten, changes).conflicts, ["scenes.deep"]);
});

test("changes never carry server-owned fields, and reordering spots is kept", () => {
  const base = world();
  const changes = edit(base, (p) => {
    p.music = [];
    p.status = "draft";
    p.scenes.root.hotspots.reverse();
  });
  assert.deepEqual(changes.meta, {});
  assert.deepEqual(mergeChanges(world(), changes).pack.scenes.root.hotspots.map((h) => h.id), ["fact", "door"]);
});

test("mutateScene works on both layouts and leaves the other scenes alone", async () => {
  for (const db of [legacyDb(), await splitDb()]) {
    await mutateScene(db, "w", "deep", (s) => ({ ...s, audio: "https://x/a.mp3" }));
    const { pack } = await readTopic(db, "w");
    assert.equal(pack.scenes.deep.audio, "https://x/a.mp3");
    assert.ok(sameValue(pack.scenes.root, world().scenes.root));
  }
});

test("migration: split keeps a frozen copy, later edits survive the reverse", async () => {
  const db = legacyDb();
  const before = (await readTopic(db, "w")).pack.scenes;
  assert.equal(describeTopic(await readTopic(db, "w")).layout, "single");
  await splitTopic(db, "w");
  assert.deepEqual(await verifyAgainst(db, "w", before), []);
  assert.ok(db.dump()["wikidoTopics/w"].scenes, "old tabs still find scenes");
  await mutateScene(db, "w", "deep", (s) => ({ ...s, title: "After split" }));
  assert.equal(db.dump()["wikidoTopics/w"].scenes.deep.title, "deep", "the copy is frozen");
  assert.deepEqual(await verifyAgainst(db, "w", before), ["deep"]);
  assert.equal((await splitTopic(db, "w")).changed, false, "running it again does not restore the old copy");
  await joinTopic(db, "w");
  const doc = db.dump()["wikidoTopics/w"];
  assert.equal(doc.sceneStore, undefined);
  assert.equal(doc.shelf, undefined);
  assert.equal(doc.scenes.deep.title, "After split");
  assert.deepEqual(doc.music, [{ id: "m1" }]);
  assert.equal(sceneDocs(db).length, 0);
});

test("deleteTopic removes the scene documents too, and knownWorlds lists scene ids", async () => {
  const db = await splitDb();
  await createTopic(db, "other", { ...world(), id: "other" });
  assert.deepEqual((await knownWorlds(db, "other"))[0].scenes, ["deep", "root"]);
  await deleteTopic(db, "w");
  assert.deepEqual(Object.keys(db.dump()).filter((k) => k.startsWith("wikidoTopics/w")), []);
  assert.equal(await readTopic(db, "w"), null);
});
