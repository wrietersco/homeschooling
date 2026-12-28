#!/usr/bin/env node
// Add a hand-written branch of scenes to the live `astronomy` world, or undo that.
//
//   node functions/scripts/add-wikido-branch.mjs                  dry run: what would change
//   ... --set solar-system            the Solar System layers (default: impacts)
//   ... --apply                       back up, upload, write in one transaction, read back
//   ... --undo                        dry run of the undo
//   ... --undo --apply                back up, then remove the branch
//
// --fixture <world.json>  dry run against a saved copy instead of Firestore
// --manifest <file>       which apply to undo (default: the newest under --out)
// --force                 undo even if the new scenes were edited or re-recorded
//                         since (newer recordings are not in the manifest, so
//                         they stay in Storage)
// --project <id> (default homeschooling-b3e57), --out <dir> (default
// ~/wikido-backups), --assets <dir>. Against the emulators set both
// FIRESTORE_EMULATOR_HOST and FIREBASE_STORAGE_EMULATOR_HOST. Live access
// needs Application Default Credentials.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { readTopic } from "../lib/wikidoStore.js";
import { branchSet } from "./wikido-branch-sets.mjs";
import { BranchRefused, assetKey, branchAssets, buildScenes, commitBranch, compareWorlds, planMerge, planUndo, writePlan } from "./wikido-branch.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name, fallback = "") => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const known = ["apply", "undo", "force", "fixture", "manifest", "project", "out", "assets", "set"];
const unknown = args.filter((a) => a.startsWith("--") && !known.includes(a.slice(2)));
if (unknown.length) throw new Error(`Unknown option ${unknown.join(" ")}`);

const repo = resolve(fileURLToPath(import.meta.url), "../../..");
const set = await branchSet(value("set", "impacts"));
const { data } = set;
const assetsDir = resolve(value("assets", join(repo, "content", "wikido", set.folder)));
const projectId = value("project", "homeschooling-b3e57");
const outRoot = value("out", join(homedir(), "wikido-backups"));
const fixture = value("fixture");
const apply = flag("apply");
const undo = flag("undo");
const { topicId } = data;
const MANIFEST = `${set.folder}-manifest.json`;

if (fixture && apply) throw new Error("--fixture is for dry runs only");
const fsEmulator = process.env.FIRESTORE_EMULATOR_HOST;
const stEmulator = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
if (Boolean(fsEmulator) !== Boolean(stEmulator)) {
  throw new Error("Set both FIRESTORE_EMULATOR_HOST and FIREBASE_STORAGE_EMULATOR_HOST, or neither");
}

let db = null;
let bucket = null;
if (!fixture) {
  initializeApp({ projectId, storageBucket: `${projectId}.firebasestorage.app` });
  db = getFirestore();
  bucket = getStorage().bucket();
}

async function read() {
  if (fixture) {
    const json = JSON.parse(readFileSync(fixture, "utf8"));
    // a migration-style backup { doc, scenes } or a plain world
    return { data: json.doc || json, pack: json.doc ? { ...json.doc, scenes: json.scenes } : json };
  }
  return readTopic(db, topicId);
}

const assets = branchAssets(data);
const missing = assets.filter((a) => !existsSync(join(assetsDir, a.path)));

function findManifest() {
  const given = value("manifest");
  if (given) return given;
  if (!existsSync(outRoot)) return "";
  const found = readdirSync(outRoot).filter((d) => d.startsWith(`${projectId}-`)).sort().reverse()
    .map((d) => join(outRoot, d, MANIFEST)).find((f) => existsSync(f));
  return found || "";
}

function backup(found) {
  const dir = join(outRoot, `${projectId}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${topicId}.json`);
  writeFileSync(file, JSON.stringify({ projectId, topicId, takenAt: new Date().toISOString(), doc: found.data, scenes: found.pack.scenes }, null, 2), { flag: "wx" });
  console.log(`backup: ${file}`);
  return dir;
}

async function upload(uploaded) {
  const urls = new Map();
  for (const asset of assets) {
    const token = randomUUID();
    const name = asset.path.split("/").at(-1);
    const ext = name.split(".").at(-1);
    const path = asset.field === "image"
      ? `wikido/${topicId}/${asset.sceneId}-${token.slice(0, 8)}.${ext}`
      // Gemini recordings keep their name, as the live recorder's do
      : `wikido/${topicId}/audio/${name.endsWith(".gemini.mp3") ? name : `${name.slice(0, -ext.length - 1)}.kokoro.${ext}`}`;
    const file = bucket.file(path);
    const [existed] = await file.exists();
    if (existed) throw new Error(`${path} is already in Storage (an earlier apply or undo left it): delete it first`);
    await file.save(readFileSync(join(assetsDir, asset.path)), {
      resumable: false,
      metadata: { contentType: asset.contentType, cacheControl: "public, max-age=86400", metadata: { firebaseStorageDownloadTokens: token } },
    });
    uploaded.push(path);
    const host = stEmulator ? `http://${stEmulator}` : "https://firebasestorage.googleapis.com";
    urls.set(assetKey(asset), `${host}/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`);
    if (uploaded.length % 25 === 0) console.log(`  uploaded ${uploaded.length}/${assets.length}`);
  }
  return urls;
}

async function removeFiles(paths) {
  for (const path of paths) await bucket.file(path).delete({ ignoreNotFound: true });
}

async function verify(expected) {
  const after = await readTopic(db, topicId);
  const different = compareWorlds(expected, after.pack);
  if (different.length) throw new Error(`Written, but the read-back differs: ${different.join(", ")}`);
  console.log("read back: matches");
}

const where = fixture ? `fixture ${fixture}` : fsEmulator ? `emulator ${fsEmulator}` : `LIVE project ${projectId}`;
console.log(`${undo ? "undo" : "add"} ${apply ? "(APPLY)" : "(dry run)"} · ${where} · world ${topicId}`);

try {
  const found = await read();
  if (undo) {
    const manifestFile = findManifest();
    const manifest = manifestFile ? JSON.parse(readFileSync(manifestFile, "utf8")) : null;
    console.log(manifest ? `manifest: ${manifestFile}` : "manifest: none found");
    const plan = (pack) => planUndo(pack, data, { applied: manifest?.scenes, force: flag("force") });
    const planned = plan(found?.pack);
    for (const change of planned.changes) console.log(`  - ${change}`);
    if (apply) {
      backup(found);
      let expected;
      await writePlan(db, topicId, (current) => {
        const next = plan(current);
        expected = next.pack;
        return next;
      });
      await verify(expected);
      // only after the world no longer points at them
      await removeFiles(manifest?.files || []);
      console.log(`removed ${manifest?.files?.length || 0} uploaded files`);
    }
  } else {
    const placeholder = (a) => `pending://${a.path}`;
    const preview = planMerge(found?.pack, data, buildScenes(data, placeholder));
    for (const change of preview.changes) console.log(`  + ${change}`);
    const spots = data.newSceneIds.reduce((n, id) => n + data.scenes[id].hotspots.length, 0);
    console.log(`  ${data.newSceneIds.length} scenes, ${spots} spots, ${data.doorways.length} doorways; all other scenes unchanged`);
    console.log(`  files to upload: ${assets.filter((a) => a.field === "image").length} pictures, ${assets.filter((a) => a.field !== "image").length} recordings`);
    console.log(missing.length ? `  MISSING ${missing.length} files, e.g. ${missing.slice(0, 3).map((a) => a.path).join(", ")}` : "  every file is present");
    if (apply) {
      if (missing.length) throw new Error("Make the missing files first");
      const dir = backup(found);
      const uploaded = [];
      const removeUploads = () => removeFiles(uploaded);
      let urls;
      try {
        urls = await upload(uploaded);
      } catch (e) {
        await removeUploads();
        console.log(`nothing was written to the world; removed ${uploaded.length} uploaded files`);
        throw e;
      }
      const scenes = buildScenes(data, (a) => urls.get(assetKey(a)));
      const manifestFile = join(dir, MANIFEST);
      const expected = await commitBranch({
        db, topicId, data, scenes, removeUploads,
        saveManifest: () => writeFileSync(manifestFile, JSON.stringify({ projectId, topicId, appliedAt: new Date().toISOString(), files: uploaded, scenes }, null, 2)),
        dropManifest: () => rmSync(manifestFile, { force: true }),
      });
      await verify(expected);
      console.log(`manifest: ${join(dir, MANIFEST)}`);
      console.log(`to undo: node functions/scripts/add-wikido-branch.mjs --undo --apply --set ${set.name} --manifest "${join(dir, MANIFEST)}"`);
    }
  }
  if (!apply) console.log("Dry run: nothing was written.");
} catch (e) {
  console.log(e instanceof BranchRefused ? e.message : `✗ ${e.message}`);
  process.exitCode = 1;
}
