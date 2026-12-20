import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMusicPrompt, generateLyria, DEFAULT_MUSIC_MODEL } from "../agents/wikidoMusic.js";
import { MODEL_CATALOG } from "../agents/modelCatalog.js";
import { DEFAULT_PRICING, priceEvent } from "../lib/costMeter.js";

const reply = (parts) => async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts } }] }) });

test("the music prompt asks for calm instrumental music about the world", () => {
  const p = buildMusicPrompt({ title: "Our Amazing Earth", tagline: "Seven continents" });
  assert.match(p, /Instrumental only, no vocals/);
  assert.match(p, /Our Amazing Earth — Seven continents/);
  assert.match(p, /2 minutes/);
});

test("generateLyria returns the audio and takes the title from the model's heading", async () => {
  let url = "";
  const fetchImpl = async (u) => { url = u; return reply([{ text: "# Wonder of Earth\n> calm" }, { inlineData: { mimeType: "audio/mpeg", data: "SUQz" } }])(); };
  const out = await generateLyria({ model: "lyria-4", prompt: "p", apiKey: "k", fetchImpl });
  assert.match(url, /models\/lyria-4:generateContent$/);
  assert.equal(out.title, "Wonder of Earth");
  assert.equal(out.mime, "audio/mpeg");
  assert.equal(out.audio.toString(), "ID3");
  assert.equal((await generateLyria({ model: "lyria-3.5", prompt: "p", apiKey: "k", fetchImpl: reply([{ text: "[[A0]]" }, { inlineData: { data: "SUQz" } }]) })).title, "");
});

test("generateLyria throws when no audio comes back", async () => {
  await assert.rejects(generateLyria({ model: "lyria-4", prompt: "p", apiKey: "k", fetchImpl: reply([{ text: "blocked" }]) }), /no audio/);
});

test("music models are catalogued and metered per song at the same price", () => {
  assert.deepEqual(MODEL_CATALOG.music.filter((m) => m.recommended).map((m) => m.id), [DEFAULT_MUSIC_MODEL]);
  for (const m of MODEL_CATALOG.music) assert.equal(m.price.perSong, DEFAULT_PRICING.music[m.id].perSong, m.id);
  assert.equal(priceEvent({ kind: "music", model: "lyria-4", usage: { songs: 2 } }).costUsd, 0.2);
  assert.equal(priceEvent({ kind: "music", model: "lyria-3-clip-preview", usage: { songs: 1 } }).costUsd, 0.04);
});
