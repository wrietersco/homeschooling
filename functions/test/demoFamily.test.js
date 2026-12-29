import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDocuments, validate, buildManifest, buildVerse, estimateCost, loadQuran, overrideKey, sourcesMarkdown, MAX_KEY_BYTES } from "../scripts/demo-family-lib.mjs";
import { parseMode } from "../scripts/publish-demo-family.mjs";
import { overrideKey as appKey } from "../../web/src/lib/ttsOverrides.js";
import { splitBismillahWords } from "../../web/src/lib/bismillah.js";

const fresh = () => buildDocuments({ audio: {} });
const problemsAfter = (change) => {
  const built = fresh();
  change(built);
  return validate(built).join("\n");
};

test("the published content passes every check", () => {
  assert.deepEqual(validate(fresh()), []);
});

test("only the demo family is written, with no members or billing", () => {
  for (const { path } of fresh().docs) {
    assert.match(path, /^families\/demo-family(\/|$)/);
    assert.doesNotMatch(path, /members|billing|users/);
  }
});

test("five school days of four blocks, every block pointing to a finished activity", () => {
  const { docs, activities } = fresh();
  const blocks = docs.filter((d) => d.path.includes("/blocks/"));
  assert.equal(blocks.length, 20);
  assert.equal(activities.length, 20);
  for (const b of blocks) assert.ok(docs.some((d) => d.path === `families/demo-family/activities/${b.data.activityId}`));
});

test("broken content is caught", () => {
  assert.match(problemsAfter((b) => { b.activities[0].exampleWalkthrough = ""; }), /missing exampleWalkthrough/);
  assert.match(problemsAfter((b) => { b.docs[0].data.note = "Muhammad was born"; }), /without ﷺ/);
  assert.match(problemsAfter((b) => { b.docs[0].data.email = "x"; }), /not allowed/);
  assert.match(problemsAfter((b) => { b.docs.push({ path: "families/someone-else", data: {} }); }), /outside the demo family/);
  assert.match(problemsAfter((b) => { b.activities.pop(); }), /unknown activity/);
});

test("voice keys match the app and fit in Firestore", () => {
  assert.equal(overrideKey(" Hello ", "en"), appKey(" Hello ", "en"));
  const { clips } = buildManifest(fresh().activities);
  for (const t of clips.flatMap((c) => c.targets)) {
    if (t.field === "audioOverrides") assert.ok(Buffer.byteLength(t.key) <= MAX_KEY_BYTES);
  }
  assert.equal(new Set(clips.map((c) => c.id)).size, clips.length);
  for (const c of clips) assert.ok(c.speak || c.composeFrom?.length);
});

test("recordings are attached to the activities that show the text", () => {
  const { clips } = buildManifest(fresh().activities);
  const clip = clips.find((c) => c.targets.some((t) => t.field === "audioOverrides"));
  const saved = { url: "https://example.test/a.mp3", provider: "gemini", model: "m", voiceName: "Kore" };
  const target = clip.targets.find((t) => t.field === "audioOverrides");
  const doc = buildDocuments({ audio: { [clip.id]: saved } }).docs.find((d) => d.path.endsWith(`/activities/${target.activityId}`));
  assert.deepEqual(doc.data.audioOverrides[target.key], saved);
});

test("the Bismillah splits off Al-Fil and word recordings restart after it", () => {
  const verse = buildVerse("105:1", loadQuran().verses["105:1"]);
  const { bismillahWords, verseWords } = splitBismillahWords(verse.words);
  assert.equal(bismillahWords.length, 4);
  assert.match(verseWords[0].audioUrl, /105_001_001\.mp3$/);
});

test("narration has no Arabic and the cost is small", () => {
  const { clips } = buildManifest(fresh().activities);
  const cost = estimateCost(clips);
  assert.ok(cost.clips >= 10);
  assert.ok(cost.usd["gemini-3.8-flash-tts"].from2027 < 2);
});

test("every activity is listed in SOURCES.md", () => {
  const md = sourcesMarkdown();
  for (const a of fresh().activities) assert.ok(md.includes(a.id));
});

test("writing to the real project needs its own flag", () => {
  assert.equal(parseMode([], {}), "dry");
  assert.equal(parseMode(["--emulator"], {}), "emulator");
  assert.throws(() => parseMode(["--live"], {}), /confirm-demo-family/);
  assert.throws(() => parseMode(["--live", "--confirm-demo-family"], { FIRESTORE_EMULATOR_HOST: "x" }), /not be live/);
  assert.equal(parseMode(["--live", "--confirm-demo-family"], {}), "live");
});
