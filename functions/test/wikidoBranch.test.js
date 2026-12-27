import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeFirestore } from "./helpers/fakeFirestore.js";
import { readTopic } from "../lib/wikidoStore.js";
import { splitTopic, dropFrozen } from "../lib/wikidoMigrate.js";
import * as data from "../scripts/data/astronomy-impacts.mjs";
import { branchAssets, buildScenes, commitBranch, compareWorlds, planMerge, planUndo, writePlan } from "../scripts/wikido-branch.mjs";

const spot = (id, extra = {}) => ({ id, label: id, blurb: id, x: 50, y: 50, info: { title: id, body: ["b"] }, ...extra });
const scene = (id, hotspots) => ({ id, title: id, narration: "n", image: { src: `https://x/${id}.jpg`, alt: id }, hotspots });

// the three doorway scenes of the live world, under a root that reaches them
const world = () => ({
  id: "astronomy", title: "Astronomy", tagline: "t", status: "published", rootSceneId: "root", createdBy: "u",
  scenes: {
    root: scene("root", [spot("a", { childSceneId: "solar-system-overview" }), spot("b", { childSceneId: "the-moon-closeup" }), spot("d", { childSceneId: "beyond-solar-system" })]),
    "beyond-solar-system": scene("beyond-solar-system", [spot("other-galaxies")]),
    "solar-system-overview": scene("solar-system-overview", [spot("asteroid-belt", { audio: "https://x/a.mp3" })]),
    "the-moon-closeup": scene("the-moon-closeup", [spot("moon-craters")]),
  },
});
const scenes = () => buildScenes(data, (a) => `https://x/${a.path}`);
const legacyDb = () => fakeFirestore({ "wikidoTopics/astronomy": world() });
const add = (db, built = scenes()) => writePlan(db, "astronomy", (pack) => planMerge(pack, data, built));
const remove = (db, options) => writePlan(db, "astronomy", (pack) => planUndo(pack, data, options));
const stored = async (db) => (await readTopic(db, "astronomy")).pack;

test("every recording and picture has its own path", () => {
  const paths = branchAssets(data).map((a) => a.path);
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(paths.filter((p) => p.startsWith("art/")).length, 18);
});

test("adding touches only the new scenes and the three doorway fields", async () => {
  const db = legacyDb();
  await add(db);
  const after = await stored(db);
  const before = world();
  assert.equal(Object.keys(after.scenes).length, 4 + 18);
  assert.deepEqual(after.scenes.root, before.scenes.root);
  const belt = after.scenes["solar-system-overview"].hotspots[0];
  assert.deepEqual(belt, { ...before.scenes["solar-system-overview"].hotspots[0], childSceneId: "asteroid-impacts" });
  assert.equal(after.scenes["the-moon-closeup"].hotspots[0].childSceneId, "how-a-crater-forms");
  assert.equal(after.scenes["beyond-solar-system"].hotspots[0].childSceneId, "when-galaxies-meet");
  assert.equal(after.createdBy, "u");
  assert.deepEqual(compareWorlds(planMerge(before, data, scenes()).pack, after), []);
});

test("a split world gets one document per new scene and no rewrite of the others", async () => {
  const db = legacyDb();
  await splitTopic(db, "astronomy");
  await dropFrozen(db, "astronomy");
  db.writes.length = 0;
  await add(db);
  const written = db.writes.map(([, path]) => path);
  assert.ok(!written.includes("wikidoTopics/astronomy/scenes/root"));
  assert.equal(written.filter((p) => p.includes("/scenes/")).length, 21);
});

for (const [name, breakIt] of [
  ["a new scene id exists", (w) => { w.scenes["sky-explosion"] = scene("sky-explosion", [spot("z")]); w.scenes.root.hotspots.push(spot("c", { childSceneId: "sky-explosion" })); }],
  ["the galaxies doorway already opens something", (w) => { w.scenes["beyond-solar-system"].hotspots[0].childSceneId = "the-moon-closeup"; }],
  ["a doorway already opens something", (w) => { w.scenes["the-moon-closeup"].hotspots[0].childSceneId = "solar-system-overview"; }],
  ["a doorway spot is gone", (w) => { w.scenes["solar-system-overview"].hotspots = [spot("other")]; }],
]) {
  test(`refuses and writes nothing when ${name}`, async () => {
    const start = world();
    breakIt(start);
    const db = fakeFirestore({ "wikidoTopics/astronomy": start });
    await assert.rejects(() => add(db), { name: "Error", message: /^Refused/ });
    assert.equal(db.writes.length, 0);
  });
}

test("adding twice is refused", async () => {
  const db = legacyDb();
  await add(db);
  await assert.rejects(() => add(db), /already exists/);
});

test("undo puts the world back as it was", async () => {
  const db = legacyDb();
  const built = scenes();
  await add(db, built);
  await remove(db, { applied: built });
  assert.deepEqual(compareWorlds(world(), await stored(db)), []);
});

test("undo refuses to drop later edits unless forced", async () => {
  const db = legacyDb();
  const built = scenes();
  await add(db, built);
  const edited = structuredClone(built);
  edited["sky-explosion"].title = "Changed by a curator";
  await assert.rejects(() => remove(db, { applied: edited }), /edited since/);
  await assert.rejects(() => remove(db), /No manifest/);
  await remove(db, { force: true });
  assert.deepEqual(compareWorlds(world(), await stored(db)), []);
});

test("undo refuses when another spot was pointed into the branch", async () => {
  const db = legacyDb();
  const built = scenes();
  await add(db, built);
  const pack = await stored(db);
  pack.scenes.root.hotspots.push(spot("later", { childSceneId: "sky-explosion" }));
  assert.throws(() => planUndo(pack, data, { applied: built, force: true }), /added later/);
});

test("undo on a world without the branch is refused", () => {
  assert.throws(() => planUndo(world(), data, { force: true }), /nothing to undo/);
});

// a commit that fails in the given way, with a record of what happened to the files
const commit = async (db, extra = {}) => {
  const calls = [];
  const run = commitBranch({
    db, topicId: "astronomy", data, scenes: scenes(), log: () => {},
    saveManifest: () => calls.push("manifest"),
    dropManifest: () => calls.push("drop manifest"),
    removeUploads: async () => calls.push("delete uploads"),
    ...extra,
  });
  return { calls, run };
};

test("the manifest is saved before the write, and a manifest failure writes nothing", async () => {
  const db = legacyDb();
  const { calls, run } = await commit(db, { saveManifest: () => { assert.equal(db.writes.length, 0); throw new Error("disk full"); } });
  await assert.rejects(run, /disk full/);
  assert.deepEqual(calls, ["delete uploads"]);
  assert.equal(db.writes.length, 0);
});

test("a commit whose reply is lost keeps the uploaded files", async () => {
  const db = legacyDb();
  const real = db.runTransaction.bind(db);
  db.runTransaction = async (fn) => { await real(fn); throw new Error("reply lost"); };
  const { calls, run } = await commit(db);
  await assert.rejects(run, /reply lost/);
  assert.deepEqual(calls, ["manifest"]);
  assert.ok((await stored(db)).scenes["asteroid-impacts"]);
});

test("a write that fails and left no new scene removes the uploads and the manifest", async () => {
  const db = legacyDb();
  db.runTransaction = async () => { throw new Error("unavailable"); };
  const { calls, run } = await commit(db);
  await assert.rejects(run, /unavailable/);
  assert.deepEqual(calls, ["manifest", "delete uploads", "drop manifest"]);
});

test("a write that fails with an unreadable world keeps the uploaded files", async () => {
  const db = legacyDb();
  db.runTransaction = async () => {
    db.doc = db.collection = () => { throw new Error("offline"); };
    throw new Error("unavailable");
  };
  const { calls, run } = await commit(db);
  await assert.rejects(run, /unavailable/);
  assert.deepEqual(calls, ["manifest"]);
});
