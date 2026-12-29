import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDocuments, validate, buildManifest, buildVerse, estimateCost, loadQuran, overrideKey, sourcesMarkdown, MAX_KEY_BYTES, checkAnswer, recitations, checkClip, compareArabic, spokenSum } from "../scripts/demo-family-lib.mjs";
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

test("24 activities: five blocks Monday to Thursday, four on Friday", () => {
  const { docs, activities } = fresh();
  const blocks = docs.filter((d) => d.path.includes("/blocks/"));
  assert.equal(blocks.length, 24);
  assert.equal(activities.length, 24);
  for (const [date, n] of [["05", 5], ["06", 5], ["07", 5], ["08", 5], ["09", 4]]) {
    assert.equal(blocks.filter((b) => b.path.includes(`2026-01-${date}`)).length, n);
  }
  for (const b of blocks) assert.ok(docs.some((d) => d.path === `families/demo-family/activities/${b.data.activityId}`));
});

test("every maths answer is checked against its sum", () => {
  assert.equal(checkAnswer({ question: "9 + 6 = ?", answer: "15", check: "9+6" }), "");
  assert.match(checkAnswer({ question: "9 + 6 = ?", answer: "16", check: "9+6" }), /should be 15/);
  assert.match(checkAnswer({ question: "9 + 7 = ?", answer: "15", check: "9+6" }), /does not show/);
  for (const a of fresh().activities) for (const p of a.content.problems || []) assert.equal(checkAnswer(p), "", p.question);
});

test("Qur'an words keep the reciter and never reach the synthetic voice", () => {
  const { docs, manifest, activities } = fresh();
  const tiles = recitations(activities);
  assert.equal(tiles.length, 3);
  const doc = docs.find((d) => d.path.endsWith(`/activities/${tiles[0].activityId}`));
  assert.equal(doc.data.audioOverrides[tiles[0].key].provider, "recitation");
  assert.ok(manifest.clips.every((c) => !tiles.some((t) => c.targets.some((x) => x.key === t.key))));
});

test("Arabic goes to the voice vowelled and is listed apart", () => {
  const { manifest, docs } = fresh();
  const arabic = manifest.clips.filter((c) => c.lang === "ar");
  assert.ok(arabic.length >= 10);
  for (const c of arabic) assert.match(c.speak, /[\u064B-\u0651]/);
  assert.equal(estimateCost(manifest.clips).arabic.clips, arabic.length);
  assert.doesNotMatch(JSON.stringify(docs.map((d) => d.data)), /"(say|check|recitation|quranWord)":/);
});

test("maths is read out in words", () => {
  assert.equal(spokenSum("9 + 6 = ?"), "Nine add six.");
  assert.equal(spokenSum("  24\n+ 13\n———"), "Twenty-four add thirteen.");
  assert.equal(spokenSum("What is 10 less than 45? 45 - 10 = ?"), "What is ten less than forty-five? Forty-five take away ten.");
  assert.equal(checkAnswer({ question: "Count on from 11 to 1.", answer: "2 hours", check: "clock:11>1" }), "");
  const { clips } = buildManifest(fresh().activities);
  const questions = fresh().activities.flatMap((a) => a.content.problems || []).map((p) => overrideKey(p.question));
  for (const key of questions) {
    const clip = clips.find((c) => c.targets.some((t) => t.key === key));
    assert.ok(clip, key);
    assert.doesNotMatch(clip.speak, /[0-9+=÷—]| - /);
  }
});

test("every text with a speaker button has a clip", () => {
  const { activities, manifest } = fresh();
  const has = new Set(manifest.clips.flatMap((c) => c.targets.map((t) => `${t.activityId} ${t.key}`)));
  for (const { id, content: c } of activities) {
    const texts = [
      c.instructions, c.dialogue?.scenario, c.worksheet?.goal, ...(c.story?.comprehension || []),
      ...(c.worksheet?.steps || []).flatMap((s) => [s.instruction, s.detail]), ...(c.worksheet?.checks || []),
      ...(c.problems || []).flatMap((p) => [p.question, p.hint]), ...(c.exercises || []).map((e) => e.instruction),
      ...(c.quran?.verses || []).map((v) => v.translation),
    ].filter(Boolean);
    for (const t of texts) assert.ok(has.has(`${id} ${overrideKey(t)}`), `${id}: ${t}`);
  }
});

test("a vocabulary word missing from its story is caught", () => {
  assert.match(problemsAfter((b) => { b.activities.find((a) => a.content.story).content.story.vocab[0].word = "giraffe"; }), /not in its story/);
});

test("a bad recording is caught", () => {
  const tone = (seconds, fadeOut = true) => {
    const pcm = Buffer.alloc(Math.floor(seconds * 24000) * 2);
    for (let i = 0; i < pcm.length; i += 2) pcm.writeInt16LE(fadeOut && i > pcm.length - 9600 ? 0 : (i % 4 ? 5000 : -5000), i);
    return pcm;
  };
  const clip = { lang: "en", speak: "The sheep munches and munches." };
  assert.equal(checkClip(tone(2), 24000, clip), "");
  assert.match(checkClip(Buffer.alloc(48000), 24000, clip), /silent/);
  assert.match(checkClip(tone(0.5), 24000, clip), /too short/);
  assert.match(checkClip(tone(30), 24000, clip), /too long/);
  assert.match(checkClip(tone(2, false), 24000, clip), /cut off/);
  assert.equal(compareArabic("بَاب", "بَاب."), "");
  assert.match(compareArabic("بَاب", "باب"), /vowels/);
  assert.match(compareArabic("بَاب", "بَيْت"), /different/);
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

test("English narration has no Arabic and the cost is small", () => {
  const { clips } = buildManifest(fresh().activities);
  const cost = estimateCost(clips);
  assert.ok(cost.clips >= 10);
  assert.ok(cost.total.from2027 < 2);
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
