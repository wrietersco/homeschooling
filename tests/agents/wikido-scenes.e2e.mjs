// The real Wikido callables and the migration CLI against the emulators.
// Run via:
//   firebase emulators:exec --only auth,firestore,functions,storage "node --test tests/agents/wikido-scenes.e2e.mjs"
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeApp as adminApp, getApps } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword } from "firebase/auth";
import { getFunctions, connectFunctionsEmulator, httpsCallable } from "firebase/functions";
import { buildChanges } from "../../functions/lib/wikidoMerge.js";
import { readTopic, mutateTopic, mutateScene } from "../../functions/lib/wikidoStore.js";

process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
const projectId = "homeschooling-b3e57";

const id = `scenes-${Date.now()}`;
const out = mkdtempSync(join(tmpdir(), "wikido-backup-test-"));
let db;
let call;

const spot = (sid, extra = {}) => ({ id: sid, label: sid, blurb: sid, x: 50, y: 50, info: { title: sid, body: ["b"] }, ...extra });
const scene = (sid, hotspots) => ({ id: sid, title: sid, narration: "n", image: { src: `https://example.com/${sid}.jpg`, alt: sid }, hotspots });
const load = async () => (await readTopic(db, id)).pack;
const migrate = (...args) => execFileSync(process.execPath, ["functions/scripts/migrate-wikido-scenes.mjs", ...args, "--out", out], { encoding: "utf8" });
// what the Studio sends: the difference between what it loaded and its form
const changesFrom = (loaded, fn) => {
  const { id: _, ...base } = structuredClone(loaded);
  const form = structuredClone(base);
  fn(form);
  return buildChanges(base, form);
};

before(async () => {
  if (!getApps().length) adminApp({ projectId });
  db = getFirestore();
  const email = `${id}@example.com`;
  const user = await adminAuth().createUser({ email, password: "test123456" });
  await adminAuth().setCustomUserClaims(user.uid, { platformRole: "superadmin" });
  const app = initializeApp({ projectId, apiKey: "demo-api-key", authDomain: "x.firebaseapp.com" });
  connectAuthEmulator(getAuth(app), "http://127.0.0.1:9099", { disableWarnings: true });
  await signInWithEmailAndPassword(getAuth(app), email, "test123456");
  const functions = getFunctions(app);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  call = (name, data) => httpsCallable(functions, name)(data).then((r) => r.data);
  await db.collection("wikidoTopics").doc(id).set({
    id, title: id, tagline: "t", emoji: "🧩", status: "published", rootSceneId: "root",
    scenes: { root: scene("root", [spot("door", { childSceneId: "deep" })]), deep: scene("deep", [spot("a")]) },
  });
});

after(async () => {
  await db.recursiveDelete(db.collection("wikidoTopics").doc(id));
  rmSync(out, { recursive: true, force: true }); // the temp folder this test made
  setTimeout(() => process.exit(0), 100).unref();
});

test("a single-document world saves by changes, keeping another writer's work", async () => {
  const loaded = await load();
  await mutateScene(db, id, "deep", (s) => ({ ...s, audio: "https://example.com/a.mp3" }));
  await call("saveWikidoTopic", { topicId: id, changes: changesFrom(loaded, (f) => { f.scenes.deep.title = "Edited"; }) });
  const pack = await load();
  assert.equal(pack.scenes.deep.title, "Edited");
  assert.equal(pack.scenes.deep.audio, "https://example.com/a.mp3");
});

test("the migration CLI dry-runs, backs up, splits and checks itself", async () => {
  assert.match(migrate("--topic", id), /Dry run: nothing was written/);
  assert.equal((await db.collection("wikidoTopics").doc(id).get()).data().sceneStore, undefined);
  assert.deepEqual(readdirSync(out), []);
  assert.match(migrate("--apply", "--topic", id), /scenes match the backup/);
  const doc = (await db.collection("wikidoTopics").doc(id).get()).data();
  assert.equal(doc.sceneStore, "split");
  assert.ok(doc.scenes, "the old copy stays for open tabs");
  assert.equal((await db.collection("wikidoTopics").doc(id).collection("scenes").get()).size, 2);
  assert.equal(readdirSync(out).length, 1);
});

test("an old Studio tab cannot overwrite a split world", async () => {
  const stale = await load();
  await assert.rejects(call("saveWikidoTopic", { topicId: id, pack: stale }), /scene by scene/);
});

test("split: two writers both land; the same field twice is refused", async () => {
  const loaded = await load();
  await mutateTopic(db, id, (pack) => {
    pack.scenes.added = scene("added", [spot("z")]);
    pack.scenes.root.hotspots.push(spot("new-door", { childSceneId: "added" }));
    return { pack };
  });
  await call("saveWikidoTopic", { topicId: id, changes: changesFrom(loaded, (f) => { f.scenes.root.hotspots.push(spot("mine")); }) });
  const pack = await load();
  assert.ok(pack.scenes.added);
  assert.deepEqual(pack.scenes.root.hotspots.map((h) => h.id), ["door", "new-door", "mine"]);
  assert.equal((await db.collection("wikidoTopics").doc(id).get()).data().shelf.sceneCount, 3);

  await mutateScene(db, id, "deep", (s) => ({ ...s, title: "Theirs" }));
  await assert.rejects(
    call("saveWikidoTopic", { topicId: id, changes: changesFrom(pack, (f) => { f.scenes.deep.title = "Mine"; }) }),
    /scenes\.deep\.title/
  );
});

test("publish gate, then reverse and delete", async () => {
  await call("setWikidoTopicStatus", { topicId: id, status: "draft" });
  await call("setWikidoTopicStatus", { topicId: id, status: "published" });
  assert.match(migrate("--reverse", "--topic", id), /scenes match the backup/);
  assert.equal((await db.collection("wikidoTopics").doc(id).get()).data().scenes.deep.title, "Theirs");
  assert.match(migrate("--apply", "--topic", id), /scenes match the backup/);
  await call("deleteWikidoTopic", { topicId: id });
  assert.equal((await db.collection("wikidoTopics").doc(id).collection("scenes").get()).size, 0);
});
