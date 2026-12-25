// Cost logging for Wikido voice recordings (callable + recording script).
import { test } from "node:test";
import assert from "node:assert/strict";
import { priceTts, recordCostEvent, _resetPricingCache } from "../lib/costMeter.js";
import { wikidoTtsEvent, recordWikidoCost } from "../agents/wikido.js";
import { synthesizeSpeakable } from "../agents/tts.js";

const MODEL = "gemini-3.8-flash-tts";
const pcm = Buffer.alloc(24000 * 2 * 3); // 3 s of 16-bit mono at 24 kHz
const USAGE = { inputTokens: 1e6, outputTokens: 1e6 };
const BEFORE = new Date("2026-12-31T23:59:00Z");
const AFTER = new Date("2027-01-01T00:01:00Z");

function fakeDb({ fail = false } = {}) {
  const writes = [];
  const doc = (path) => ({ _path: path, collection: (c) => coll(`${path}/${c}`), get: async () => ({ exists: false, data: () => ({}) }) });
  const coll = (path) => ({ doc: (id) => doc(`${path}/${id ?? "<auto>"}`) });
  const put = (op) => (ref, data) => writes.push({ op, path: ref._path, data });
  return {
    writes,
    collection: coll,
    batch: () => ({ set: put("set"), create: put("create"), commit: async () => { if (fail) throw new Error("down"); } }),
  };
}

test("wikidoTtsEvent carries the token counts and audio length", () => {
  const out = { pcm, sampleRate: 24000, usage: { inputTokens: 40, outputTokens: 75 } };
  assert.deepEqual(wikidoTtsEvent(out, { model: MODEL, source: "generateWikidoAudios" }), {
    kind: "tts", agentKey: "tts", model: MODEL, source: "generateWikidoAudios",
    usage: { inputTokens: 40, outputTokens: 75, audioSeconds: 3 },
  });
});

test("a reply without token counts is priced from its audio length", () => {
  const evt = wikidoTtsEvent({ pcm, sampleRate: 24000, usage: {} }, { model: MODEL, source: "x" });
  assert.equal(evt.usage.audioSeconds, 3);
  assert.equal(priceTts({ ...evt, now: BEFORE }).costUsd, 0.000675); // 75 tokens × $9/M
});

test("standard speech price is unchanged, before and after 2027", () => {
  assert.equal(priceTts({ model: MODEL, usage: USAGE, now: BEFORE }).costUsd, 9.5);
  assert.equal(priceTts({ model: MODEL, usage: USAGE, now: AFTER }).costUsd, 19);
  assert.equal(priceTts({ model: MODEL, usage: USAGE, now: BEFORE }).rate.batch, undefined);
});

test("batch speech is half price, before and after 2027", () => {
  const before = priceTts({ model: MODEL, usage: USAGE, now: BEFORE, batch: true });
  assert.equal(before.costUsd, 4.75);
  assert.deepEqual(before.rate, { input: 0.25, output: 4.5, batch: true });
  const after = priceTts({ model: MODEL, usage: USAGE, now: AFTER, batch: true });
  assert.equal(after.costUsd, 9.5);
  assert.deepEqual(after.rate, { input: 0.5, output: 9, batch: true });
});

test("a batch event is priced when Google ran it, under its own id", async () => {
  _resetPricingCache();
  const db = fakeDb();
  await recordCostEvent(db, { familyId: "platform", kind: "tts", model: MODEL, usage: USAGE, batch: true, at: "2026-12-30T10:00:00Z", eventId: "abc" });
  const [event, , day] = db.writes;
  assert.equal(event.op, "create");
  assert.equal(event.path, "families/platform/costEvents/abc");
  assert.equal(event.data.costUsd, 4.75);
  assert.equal(event.data.rateSnapshot.batch, true);
  assert.equal(day.path, "families/platform/costRollups/2026-12-30");
});

test("a run with no signed-in user is charged to the platform family", async () => {
  _resetPricingCache();
  const db = fakeDb();
  await recordWikidoCost(db, null, wikidoTtsEvent({ pcm, sampleRate: 24000 }, { model: MODEL, source: "generate-wikido-gemini-audio" }));
  assert.equal(db.writes[0].path, "families/platform/costEvents/<auto>");
  assert.equal(db.writes[0].data.source, "generate-wikido-gemini-audio");
  assert.equal(db.writes[0].data.uid, null);
});

test("a failed log write does not throw", async () => {
  _resetPricingCache();
  assert.equal(await recordWikidoCost(fakeDb({ fail: true }), "u1", { kind: "tts", model: MODEL, usage: USAGE }), null);
});

test("the usage of a rejected clip is added to the retry's", async () => {
  const replies = [{ n: 1, usage: { inputTokens: 5, outputTokens: 900 } }, { n: 2, usage: { inputTokens: 5, outputTokens: 30 } }];
  const out = await synthesizeSpeakable(async () => replies.shift(), { text: "cue a", model: MODEL },
    { plainText: "a", isPlausible: (clip) => clip.n === 2 });
  assert.deepEqual(out, { n: 2, usage: { inputTokens: 10, outputTokens: 930 } });
});
