// What the server locks into a Sound Splash buddy session.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PHONICS_MAX_MINUTES, PHONICS_TOOL_DECLARATIONS, STANDARD_LIVE_MODEL, buildPhonicsPrompt, phonicsModel,
} from "../agents/phonicsBuddy.js";
import { EXPLORE_TOOL_DECLARATIONS, MODES, formatParentStyle, phonicsLiveConfig, phonicsSessionSettings } from "../agents/explore.js";

test("the buddy has exactly its four tools, and none can reveal an answer", () => {
  assert.deepEqual(PHONICS_TOOL_DECLARATIONS.map((t) => t.name), ["set_target_word", "get_board", "give_hint", "celebrate"]);
  for (const name of ["get_board", "give_hint"]) {
    assert.deepEqual(PHONICS_TOOL_DECLARATIONS.find((t) => t.name === name).parameters.properties, {});
  }
});

test("phonics is not an Explore mode, and its tools never reach the server tool callable", () => {
  assert.ok(!MODES.includes("phonics"));
  for (const name of ["set_target_word", "get_board", "give_hint"]) {
    assert.ok(!EXPLORE_TOOL_DECLARATIONS.some((t) => t.name === name));
  }
});

test("the prompt carries the rules", () => {
  const prompt = buildPhonicsPrompt({ childName: "Hadi", age: 6, platform: "Be kind." });
  for (const rule of [
    /What word are you making\?/, /just playing/, /call set_target_word/, /never spell the word/i, /letters one by one/,
    /FREE PLAY \(no chosen word\): never say a word is wrong/, /first praise the sounds/, /call celebrate only/i,
    /one short sentence per turn/, /Hadi, age 6/,
  ]) assert.match(prompt, rule);
  assert.ok(prompt.startsWith("Be kind."));
});

test("always a standard Live model", () => {
  assert.equal(phonicsModel("gemini-3.8-live-extended-thinking"), STANDARD_LIVE_MODEL);
  assert.equal(phonicsModel(""), STANDARD_LIVE_MODEL);
  assert.equal(phonicsModel("gemini-3.8-live"), "gemini-3.8-live");
});

test("uses the child's voice and delivery settings, not thinking or task notes", () => {
  const eff = phonicsSessionSettings(
    { model: "gemini-3.8-live-extended-thinking", voiceName: "Puck", sessionMinutes: 20, thinkingLevel: "medium" },
    { voiceName: "Leda", language: "urdu", pace: "slow", replyLength: "tiny", learnStyle: "thinking", notes: "Practise the k sound", sessionMinutes: 30 },
  );
  assert.equal(eff.model, STANDARD_LIVE_MODEL);
  assert.equal(eff.thinkingLevel, "");
  assert.equal(eff.voiceName, "Leda");
  assert.equal(eff.sessionMinutes, PHONICS_MAX_MINUTES);
  const style = formatParentStyle(eff.style);
  assert.match(style, /URDU ONLY/);
  assert.match(style, /SPEAK SLOWLY/);
  assert.doesNotMatch(style, /k sound/);
});

test("a shorter family limit is kept", () => {
  assert.equal(phonicsSessionSettings({ model: "gemini-3.8-live", sessionMinutes: 20 }, { sessionMinutes: 5 }).sessionMinutes, 5);
});

test("the locked config has the buddy's tools, transcripts and no thinking", () => {
  const config = phonicsLiveConfig({ systemInstruction: "x", voiceName: "Puck" });
  assert.deepEqual(config.tools[0].functionDeclarations, PHONICS_TOOL_DECLARATIONS);
  assert.ok(config.inputAudioTranscription && config.outputAudioTranscription);
  assert.equal(config.thinkingConfig, undefined);
});
