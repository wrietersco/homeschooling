// Only a clip heard (blind) as exactly its word may be published.
import { test } from "node:test";
import assert from "node:assert/strict";
import { judgeClip, soundsLike } from "../scripts/phonicsClipCheck.mjs";

const pcm = (seconds, level = 8000) => {
  const buf = Buffer.alloc(Math.round(seconds * 24000) * 2);
  for (let i = 0; i < buf.length; i += 2) buf.writeInt16LE(level, i);
  return { pcm: buf, sampleRate: 24000 };
};
const heard = (word, extra = {}) => ({ word, ipa: "", letterNames: false, extraSpeech: "", ...extra });

test("passes the word, ignoring case and punctuation, and true homophones", () => {
  assert.deepEqual(judgeClip("said", pcm(1), heard("Said.")), []);
  assert.deepEqual(judgeClip("two", pcm(1), heard("too")), []);
  assert.ok(soundsLike("I", "eye"));
});

test("rejects a different word, letters, extra speech, silence and long clips", () => {
  assert.match(judgeClip("was", pcm(1), heard("yes"))[0], /heard "yes"/);
  assert.match(judgeClip("pin", pcm(1), heard("pen"))[0], /heard "pen"/);
  assert.ok(judgeClip("cat", pcm(1), heard("cat", { letterNames: true })).includes("letter names"));
  assert.match(judgeClip("cat", pcm(1), heard("cat", { extraSpeech: "speak clearly" }))[0], /extra speech/);
  assert.ok(judgeClip("cat", pcm(1, 10), heard("cat")).includes("silent or nearly silent"));
  assert.match(judgeClip("cat", pcm(9), heard("cat"))[0], /implausible length/);
  assert.ok(judgeClip("cat", pcm(1), null).includes("not transcribed"));
});

test("sentences match word for word, with digits and homophones allowed", () => {
  const ok = { word: "You found two.", letterNames: false, extraSpeech: "" };
  assert.deepEqual(judgeClip("You found 2!", pcm(1.5), ok, { sentence: true }), []);
  assert.match(judgeClip("You found 2!", pcm(1.5), { ...ok, word: "You found three" }, { sentence: true })[0], /heard/);
  assert.match(judgeClip("Good try!", pcm(1), { ...ok, word: "Good try again" }, { sentence: true })[0], /heard/);
  const letters = { word: "A magic e helps.", letterNames: true, extraSpeech: "" };
  assert.deepEqual(judgeClip("A magic e helps.", pcm(1.5), letters, { sentence: true }), []);
  assert.deepEqual(judgeClip("Good try!", pcm(1), { ...letters, word: "Good try" }, { sentence: true }), ["letter names"]);
  assert.match(judgeClip("Good try!", pcm(20), { ...ok, word: "Good try" }, { sentence: true })[0], /implausible length/);
});
