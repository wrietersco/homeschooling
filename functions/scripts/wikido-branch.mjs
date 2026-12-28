// Merging a hand-written branch of scenes into a Studio-made Wikido world, and
// taking it out again. Pure planning plus one transaction each way; used by
// add-wikido-branch.mjs and record-wikido-branch.mjs.
import { mutateTopic, readTopic, withoutUndefined } from "../lib/wikidoStore.js";
import { sameValue } from "../lib/wikidoMerge.js";
import { validateTopicPack } from "../lib/wikidoPack.js";
import { validateTopicPack as validateForWeb } from "../../web/src/lib/wikido/schema.js";

export class BranchRefused extends Error {
  constructor(problems) {
    super(`Refused:\n- ${problems.join("\n- ")}`);
    this.problems = problems;
  }
}

// the same wording the Studio records and the book shows under the flap
const cardText = (info, withFact) =>
  [info.title, ...info.body, withFact && info.fact ? `Fun fact! ${info.fact}` : ""].filter(Boolean).join(" ");
const factText = (fact) =>
  fact.replace(/^\s*(did you know(\s+that)?[\s,:?!]*|fun fact[\s,:!]*)/i, "").replace(/^./, (m) => m.toUpperCase());

// Every file the branch needs, in a fixed order. `path` is relative to the
// assets folder. Gemini recordings are named *.gemini.mp3 (data.voice), which is
// also how the live recorder knows a card is done.
export function branchAssets(data) {
  const out = [];
  const ext = data.voice === "gemini" ? ".gemini.mp3" : ".mp3";
  for (const scene of Object.values(data.scenes)) {
    const base = { sceneId: scene.id, spotId: "" };
    out.push({ ...base, field: "image", path: `art/${scene.id}.jpg`, contentType: "image/jpeg" });
    out.push({ ...base, field: "audio", path: `audio/${scene.id}${ext}`, contentType: "audio/mpeg", text: `${scene.title}. ${scene.narration}` });
    for (const spot of scene.hotspots) {
      const add = (field, suffix, text) => out.push({
        sceneId: scene.id, spotId: spot.id, field, text,
        path: `audio/${scene.id}.${spot.id}${suffix}${ext}`, contentType: "audio/mpeg",
      });
      add("audio", "", cardText(spot.info, true));
      if (spot.info.fact) {
        add("bodyAudio", ".body", cardText(spot.info, false));
        add("factAudio", ".fact", factText(spot.info.fact));
      }
    }
  }
  return out;
}

export const assetKey = (a) => [a.sceneId, a.spotId, a.field].join("|");

// The scene documents as they will be stored. `urlOf(asset)` returns where a
// file lives, or "" when it has not been made.
export function buildScenes(data, urlOf) {
  const urls = new Map(branchAssets(data).map((a) => [assetKey(a), urlOf(a)]));
  const engine = data.voice === "gemini" ? "paid" : "kokoro";
  const url = (sceneId, spotId, field) => urls.get([sceneId, spotId, field].join("|")) || undefined;
  return Object.fromEntries(Object.values(data.scenes).map((scene) => {
    const audio = url(scene.id, "", "audio");
    return [scene.id, withoutUndefined({
      id: scene.id,
      title: scene.title,
      artPrompt: scene.artPrompt,
      image: { src: url(scene.id, "", "image"), alt: scene.alt },
      narration: scene.narration,
      audio,
      audioEngine: audio ? engine : undefined,
      hotspots: scene.hotspots.map((spot) => ({
        ...spot,
        audio: url(scene.id, spot.id, "audio"),
        audioEngine: url(scene.id, spot.id, "audio") ? engine : undefined,
        bodyAudio: url(scene.id, spot.id, "bodyAudio"),
        factAudio: url(scene.id, spot.id, "factAudio"),
      })),
    })];
  }));
}

const problemsOf = (pack) => [...new Set([...validateTopicPack(pack), ...validateForWeb(pack)])];

// a scene without its recordings, to tell a re-recording from an edit
const unvoiced = (scene) => scene && JSON.parse(JSON.stringify(scene, (key, value) =>
  (["audio", "audioEngine", "bodyAudio", "factAudio"].includes(key) ? undefined : value)));

const spotAt = (pack, door) => pack.scenes?.[door.sceneId]?.hotspots?.find((h) => h.id === door.spotId);

// → { pack, changes } with the branch merged in, or throws BranchRefused.
export function planMerge(current, data, scenes) {
  if (!current) throw new BranchRefused([`World "${data.topicId}" does not exist`]);
  const problems = [];
  for (const id of Object.keys(scenes)) {
    if (current.scenes?.[id]) problems.push(`Scene "${id}" already exists`);
  }
  for (const door of data.doorways) {
    const spot = spotAt(current, door);
    if (!spot) problems.push(`Doorway spot ${door.sceneId} / ${door.spotId} is missing`);
    else if (spot.childSceneId || spot.childTopicId) {
      problems.push(`Doorway spot ${door.sceneId} / ${door.spotId} already opens "${spot.childSceneId || spot.childTopicId}"`);
    }
  }
  if (problems.length) throw new BranchRefused(problems);

  const pack = structuredClone(current);
  const changes = [];
  for (const [id, scene] of Object.entries(scenes)) {
    pack.scenes[id] = structuredClone(scene);
    changes.push(`add scene ${id} ("${scene.title}", ${scene.hotspots.length} spots)`);
  }
  for (const door of data.doorways) {
    spotAt(pack, door).childSceneId = door.childSceneId;
    changes.push(`doorway ${door.sceneId} / ${door.spotId} now opens ${door.childSceneId}`);
  }
  const before = new Set(problemsOf(current));
  const added = problemsOf(pack).filter((p) => !before.has(p));
  if (added.length) throw new BranchRefused(added);
  return { pack, changes };
}

// → { pack, changes } with the branch removed, or throws BranchRefused.
// `applied` is what was written (from the manifest): scenes edited since then
// are only removed with `force`.
export function planUndo(current, data, { applied = null, force = false } = {}) {
  if (!current) throw new BranchRefused([`World "${data.topicId}" does not exist`]);
  const ours = new Set(data.newSceneIds);
  const present = data.newSceneIds.filter((id) => current.scenes?.[id]);
  if (!present.length) throw new BranchRefused(["None of the branch's scenes are in the world: nothing to undo"]);

  const problems = [];
  const isDoor = (sceneId, spot) =>
    data.doorways.some((d) => d.sceneId === sceneId && d.spotId === spot.id && d.childSceneId === spot.childSceneId);
  for (const [sceneId, scene] of Object.entries(current.scenes)) {
    if (ours.has(sceneId)) {
      for (const spot of scene.hotspots || []) {
        // a doorway the branch was written with (into an older scene) is not a later edit
        const written = data.scenes[sceneId]?.hotspots.find((h) => h.id === spot.id)?.childSceneId;
        if (spot.childSceneId && !spot.childTopicId && !ours.has(spot.childSceneId) && spot.childSceneId !== written) {
          problems.push(`${sceneId} / ${spot.id} was given a doorway to "${spot.childSceneId}", which would be stranded`);
        }
      }
      continue;
    }
    for (const spot of scene.hotspots || []) {
      if (!spot.childTopicId && ours.has(spot.childSceneId) && !isDoor(sceneId, spot)) {
        problems.push(`${sceneId} / ${spot.id} also opens "${spot.childSceneId}" (added later)`);
      }
    }
  }
  if (!force) {
    if (!applied) problems.push("No manifest to compare with, so later edits cannot be detected (use --force)");
    else {
      for (const id of present) {
        if (sameValue(current.scenes[id], applied[id])) continue;
        problems.push(sameValue(unvoiced(current.scenes[id]), unvoiced(applied[id]))
          ? `Scene "${id}" was re-recorded since it was added (use --force to remove it anyway; the newer recordings stay in Storage)`
          : `Scene "${id}" was edited since it was added (use --force to drop the edits)`);
      }
    }
  }
  if (problems.length) throw new BranchRefused(problems);

  const pack = structuredClone(current);
  const changes = [];
  for (const id of present) {
    delete pack.scenes[id];
    changes.push(`remove scene ${id}`);
  }
  for (const door of data.doorways) {
    const spot = spotAt(pack, door);
    if (spot?.childSceneId !== door.childSceneId) continue;
    delete spot.childSceneId;
    changes.push(`doorway ${door.sceneId} / ${door.spotId} is a fact card again`);
  }
  const before = new Set(problemsOf(current));
  const added = problemsOf(pack).filter((p) => !before.has(p));
  if (added.length) throw new BranchRefused(added);
  return { pack, changes };
}

// One transaction: the plan is made from what is stored at that moment.
export const writePlan = (db, topicId, plan) =>
  mutateTopic(db, topicId, (current) => {
    const { pack, changes } = plan(current);
    return { pack, result: changes };
  });

// Writes the merged branch after its files are uploaded. The record needed for
// an undo is saved first. If the write throws, the uploads are deleted only when
// the world can be read and holds none of the new scenes: a commit whose reply
// was lost, or a world that cannot be read, keeps every file.
// → the merged world that was planned.
export async function commitBranch({ db, topicId, data, scenes, saveManifest, dropManifest, removeUploads, log = console.log }) {
  let expected;
  try {
    saveManifest();
  } catch (e) {
    await removeUploads();
    log("nothing was written to the world; removed the uploaded files");
    throw e;
  }
  try {
    await writePlan(db, topicId, (current) => {
      const next = planMerge(current, data, scenes);
      expected = next.pack;
      return next;
    });
  } catch (e) {
    let now;
    try {
      now = await readTopic(db, topicId);
    } catch {
      log("could not read the world back, so the uploaded files were KEPT: check the world, then undo with the manifest if the new scenes are there");
      throw e;
    }
    if (data.newSceneIds.some((id) => now?.pack?.scenes?.[id])) {
      log("new scenes are in the world, so the uploaded files were KEPT: compare the world with the manifest, or undo with it");
    } else {
      await removeUploads();
      dropManifest();
      log("nothing was written to the world; removed the uploaded files");
    }
    throw e;
  }
  return expected;
}

// Differences between what a write should have produced and what is stored.
// Timestamps and the derived counts are expected to move.
export function compareWorlds(expected, actual) {
  const out = [];
  const ids = new Set([...Object.keys(expected.scenes), ...Object.keys(actual.scenes || {})]);
  for (const id of ids) {
    if (!sameValue(expected.scenes[id], actual.scenes?.[id])) out.push(`scene ${id}`);
  }
  const skip = new Set(["scenes", "updatedAt", "discoveryCount", "shelf"]);
  for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
    if (!skip.has(key) && !sameValue(expected[key], actual[key])) out.push(`world field ${key}`);
  }
  return out;
}
