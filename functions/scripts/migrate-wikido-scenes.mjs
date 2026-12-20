#!/usr/bin/env node
// Move Wikido worlds to one Firestore document per scene.
//
//   node functions/scripts/migrate-wikido-scenes.mjs                      dry run: report only
//   ... --backup                     write a JSON copy of every world, change nothing
//   ... --apply --topic our-earth    back up, move that world, check it against the backup
//   ... --reverse --topic our-earth  back up, then put it back into one document
//   ... --drop-frozen --topic our-earth   back up, then delete the old copy on the world doc
//
// --all instead of --topic for every world. --project <id> (default
// homeschooling-b3e57), --out <dir> (default ~/wikido-backups). Against the
// emulator set FIRESTORE_EMULATOR_HOST. Live access needs Application Default
// Credentials.
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { COLLECTION, readTopic } from "../lib/wikidoStore.js";
import { describeTopic, splitTopic, joinTopic, dropFrozen, verifyAgainst, DOC_LIMIT } from "../lib/wikidoMigrate.js";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name, fallback = "") => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const modes = ["apply", "reverse", "drop-frozen", "backup"].filter(flag);
if (modes.length > 1) throw new Error(`Choose one of --${modes.join(", --")}`);
const mode = modes[0] || "dry-run";
const changing = ["apply", "reverse", "drop-frozen"].includes(mode);
const only = value("topic");
if (changing && !only && !flag("all")) throw new Error("Say which world: --topic <id> or --all");

const projectId = value("project", "homeschooling-b3e57");
initializeApp({ projectId });
const db = getFirestore();

const ids = only ? [only] : (await db.collection(COLLECTION).select().get()).docs.map((d) => d.id);
const dir = join(value("out", join(homedir(), "wikido-backups")), `${projectId}-${new Date().toISOString().replace(/[:.]/g, "-")}`);

console.log(`${mode} · project ${projectId} · ${ids.length} world(s)`);
let failed = 0;
for (const id of ids) {
  const found = await readTopic(db, id);
  if (!found) { console.log(`✗ ${id}: does not exist`); failed += 1; continue; }
  const info = describeTopic(found);
  console.log(
    `• ${id} [${info.status}, ${info.layout}${info.frozenCopy ? " + old copy" : ""}] ` +
    `${info.scenes} scenes, ${info.spots} spots, world doc ${(info.docBytes / 1024).toFixed(1)} KiB ` +
    `(${((info.docBytes / DOC_LIMIT) * 100).toFixed(1)}% of the limit), largest scene ${info.largestScene} ` +
    `${(info.largestSceneBytes / 1024).toFixed(1)} KiB; children see ${info.shelf.sceneCount} scenes / ${info.shelf.discoveryCount} discoveries`
  );
  if (mode === "dry-run") continue;

  // the backup is written before anything changes: the world doc as stored, and its scenes
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${id}.json`);
  writeFileSync(file, JSON.stringify({ projectId, topicId: id, takenAt: new Date().toISOString(), doc: found.data, scenes: found.pack.scenes }, null, 2), { flag: "wx" });
  console.log(`  backup: ${file}`);
  if (mode === "backup") continue;

  try {
    const run = mode === "apply" ? splitTopic : mode === "reverse" ? joinTopic : dropFrozen;
    const result = await run(db, id);
    const different = await verifyAgainst(db, id, found.pack.scenes);
    if (different.length) throw new Error(`scenes differ from the backup: ${different.join(", ")}`);
    console.log(`  ✓ ${result.changed ? "done" : "nothing to do"}, scenes match the backup`);
  } catch (e) {
    console.log(`  ✗ ${e.message}`);
    failed += 1;
  }
}
if (mode === "dry-run") console.log("Dry run: nothing was written. --backup exports, --apply moves.");
process.exit(failed ? 1 : 0);
