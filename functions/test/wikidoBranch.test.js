import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeFirestore } from "./helpers/fakeFirestore.js";
import { readTopic } from "../lib/wikidoStore.js";
import { splitTopic, dropFrozen } from "../lib/wikidoMigrate.js";
import * as data from "../scripts/data/astronomy-impacts.mjs";
import * as solar from "../scripts/data/astronomy-solar-system.mjs";
import { wikidoClipText } from "../agents/wikido.js";
import { branchSet } from "../scripts/wikido-branch-sets.mjs";
import { plausibleLength, runVoicePool } from "../scripts/wikido-gemini-voice.mjs";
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

// ── the two branches together ───────────────────────────────────────────────
// the live world as it is before either branch: every doorway spot, under a root
const bothWorld = () => {
  const spots = new Map();
  for (const door of [...data.doorways, ...solar.doorways]) {
    spots.set(door.sceneId, [...(spots.get(door.sceneId) || []), spot(door.spotId)]);
  }
  spots.get("solar-system-overview").push(spot("the-sun", { childSceneId: "the-sun-closeup" }));
  const targets = [...spots.keys()].filter((id) => id !== "the-sun-closeup");
  return {
    ...world(),
    scenes: {
      root: scene("root", targets.map((id, i) => spot(`r${i}`, { childSceneId: id }))),
      ...Object.fromEntries([...spots].map(([id, list]) => [id, scene(id, list)])),
    },
  };
};
const built = (set) => buildScenes(set, (a) => `https://x/${set.newSceneIds[0]}/${a.path}`);
const apply = (db, set) => writePlan(db, "astronomy", (pack) => planMerge(pack, set, built(set)));
const unapply = (db, set) => writePlan(db, "astronomy", (pack) => planUndo(pack, set, { applied: built(set) }));
const bothDb = () => fakeFirestore({ "wikidoTopics/astronomy": bothWorld() });

for (const [name, set] of [["impacts", data], ["solar system", solar]]) {
  test(`the ${name} set is complete and every file has its own path`, () => {
    assert.equal(new Set(set.newSceneIds).size, set.newSceneIds.length);
    const paths = branchAssets(set).map((a) => a.path);
    assert.equal(new Set(paths).size, paths.length);
    assert.equal(paths.filter((p) => p.startsWith("art/")).length, set.newSceneIds.length);
  });
}

test("the two sets share no scene id and no doorway spot", () => {
  assert.equal(solar.newSceneIds.length, 29);
  assert.deepEqual(solar.newSceneIds.filter((id) => data.newSceneIds.includes(id)), []);
  const taken = new Set(data.doorways.map((d) => `${d.sceneId}/${d.spotId}`));
  assert.deepEqual(solar.doorways.filter((d) => taken.has(`${d.sceneId}/${d.spotId}`)), []);
});

test("both sets apply to one world, which stays valid", async () => {
  const db = bothDb();
  await apply(db, data);
  await apply(db, solar);
  assert.equal(Object.keys((await stored(db)).scenes).length, Object.keys(bothWorld().scenes).length + 18 + 29);
});

test("every annotation on Our Solar System goes at least three scenes down", async () => {
  const db = bothDb();
  await apply(db, data);
  await apply(db, solar);
  const { scenes: all } = await stored(db);
  const depth = (id, seen) => {
    assert.ok(!seen.includes(id), `loop: ${[...seen, id].join(" > ")}`);
    return 1 + Math.max(0, ...all[id].hotspots.filter((h) => h.childSceneId).map((h) => depth(h.childSceneId, [...seen, id])));
  };
  for (const h of all["solar-system-overview"].hotspots) {
    assert.ok(h.childSceneId, `${h.id} opens nothing`);
    assert.ok(depth(h.childSceneId, ["solar-system-overview"]) >= 3, `${h.id} is too shallow`);
  }
});

test("undoing the solar system set leaves the impacts set exactly as it was", async () => {
  const db = bothDb();
  await apply(db, data);
  const before = await stored(db);
  await apply(db, solar);
  await unapply(db, solar);
  assert.deepEqual(compareWorlds(before, await stored(db)), []);
});

test("undoing the solar system set does not touch impacts scenes added after it", async () => {
  const db = bothDb();
  await apply(db, data);
  await apply(db, solar);
  await unapply(db, solar);
  await unapply(db, data);
  assert.deepEqual(compareWorlds(bothWorld(), await stored(db)), []);
});

test("impacts cannot be undone from under the solar system doorways into it", async () => {
  const db = bothDb();
  await apply(db, data);
  await apply(db, solar);
  db.writes.length = 0;
  await assert.rejects(() => unapply(db, data), { message: /also opens/ });
  assert.equal(db.writes.length, 0);
});

test("each set names its voice, and Gemini recordings have their own file names", async () => {
  const gem = await branchSet("solar-system");
  const impacts = await branchSet("impacts");
  assert.equal(gem.voice, "gemini");
  assert.equal(impacts.voice, "kokoro");
  const sounds = (set) => branchAssets(set.data).filter((a) => a.field !== "image");
  assert.ok(sounds(gem).every((a) => a.path.endsWith(".gemini.mp3")));
  assert.ok(sounds(impacts).every((a) => !a.path.includes(".gemini")));
  const voiced = buildScenes(gem.data, (a) => `https://x/${a.path}`)["rocky-planets"];
  assert.equal(voiced.audioEngine, "paid");
  assert.equal(voiced.hotspots[0].audioEngine, "paid");
  assert.ok(voiced.hotspots[0].bodyAudio.endsWith(".body.gemini.mp3"));
  assert.ok(voiced.hotspots[0].factAudio.endsWith(".fact.gemini.mp3"));
  assert.equal(buildScenes(impacts.data, (a) => `https://x/${a.path}`)["how-a-crater-forms"].audioEngine, "kokoro");
});

test("Gemini is given the same words the live recorder would record", async () => {
  const { data: set } = await branchSet("solar-system");
  for (const asset of branchAssets(set).filter((a) => a.field === "audio")) {
    assert.equal(asset.text, wikidoClipText(set.scenes[asset.sceneId], asset.spotId), asset.path);
  }
});

test("undo removes a Gemini-voiced set, and says so when a set was re-recorded", async () => {
  const { data: set } = await branchSet("solar-system");
  const db = fakeFirestore({ "wikidoTopics/astronomy": bothWorld() });
  const written = built(set);
  await apply(db, data);
  await apply(db, set);
  const clean = planUndo(await stored(db), set, { applied: written });
  assert.equal(clean.changes.filter((c) => c.startsWith("remove scene")).length, 29);

  const pack = structuredClone(await stored(db));
  pack.scenes["rocky-planets"].hotspots[0].audio = "https://x/newer.gemini.mp3";
  assert.throws(() => planUndo(pack, set, { applied: written }), /re-recorded.*--force/);
  assert.ok(planUndo(pack, set, { applied: written, force: true }).changes.length);
  pack.scenes["rocky-planets"].narration = "changed";
  assert.throws(() => planUndo(pack, set, { applied: written }), /was edited/);
});

test("the voice pool retries, and stops at once when there is no money or capacity", async () => {
  const wait = async () => {};
  let tries = 0;
  const retried = await runVoicePool([1], async () => { if (++tries < 3) throw new Error("429 busy"); }, { wait });
  assert.deepEqual([retried.ok, tries, retried.failed.length], [1, 3, 0]);
  let calls = 0;
  const broke = await runVoicePool([1, 2, 3], async () => { calls++; throw new Error("Gemini TTS 402"); }, { limit: 1, wait });
  assert.deepEqual([calls, broke.ok], [1, 0]);
  assert.match(broke.stopped, /402/);
  assert.equal(plausibleLength(1, "x".repeat(200)), false);
  assert.equal(plausibleLength(14, "x".repeat(200)), true);
});
