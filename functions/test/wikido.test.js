// Wikido studio pack helpers — pure-function tests (no network, no Admin SDK).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  slugify,
  uniquePackId,
  countDiscoveries,
  validateTopicPack,
  normalizeGeneratedPack,
  buildTopicPrompt,
  buildChildScenePrompt,
  parseLlmJson,
  buildSpotDetailsPrompt,
  normalizeSpotDetails,
  buildDepthPrompt,
  buildSpotPlacementPrompt,
  normalizeSpotPlacements,
  normalizePainterSpots,
  mergeSpotPlacements,
  applySpotPlacements,
  normalizeDepthPlan,
  buildRelinkPrompt,
  normalizeRelinkPlan,
  parentSceneOf,
  coherencePrompt,
  composeSceneArtPrompt,
  buildSpotArtDirection,
  WIKIDO_REALISM_DIRECTIVE,
} from "../lib/wikidoPack.js";
import { audioClipPath, validateAudioPayload, withoutUndefined, wikidoClipText, pickWikidoAudioClips, wireClipAudio, callImageModelWide, wikidoImageModel } from "../agents/wikido.js";
import { fakeFirestore } from "./helpers/fakeFirestore.js";
import { normalizeForSave } from "../lib/wikidoPack.js";

const validPack = {
  id: "the-water-cycle",
  title: "The Water Cycle",
  tagline: "How a drop travels the world",
  emoji: "💧",
  rootSceneId: "overview",
  scenes: {
    overview: {
      id: "overview",
      title: "The Water Cycle",
      image: { src: "https://example.com/overview.jpg", alt: "A valley" },
      narration: "Follow one drop.",
      hotspots: [
        { id: "sun", label: "The Sun", blurb: "The engine", x: 20, y: 10, info: { title: "The Sun", body: ["The sun lifts water."], fact: "Sunlight powers the whole cycle." } },
        { id: "clouds", label: "Clouds", blurb: "Water in the sky", x: 70, y: 20, childSceneId: "clouds-closeup", info: { title: "Clouds", body: ["Droplets gather."], fact: "A cloud can weigh a million pounds." } },
      ],
    },
    "clouds-closeup": {
      id: "clouds-closeup",
      title: "Inside a Cloud",
      image: { src: "https://example.com/cloud.jpg", alt: "A cloud" },
      narration: "Up in the cloud.",
      hotspots: [
        { id: "droplets", label: "Droplets", blurb: "Tiny drops", x: 50, y: 50, info: { title: "Droplets", body: ["Each cloud is made of droplets."] } },
      ],
    },
  },
};

test("slugify produces kebab-case ids", () => {
  assert.equal(slugify("The Water Cycle!"), "the-water-cycle");
  assert.equal(slugify("  Cells & DNA  "), "cells-dna");
  assert.equal(slugify(""), "topic");
});

test("uniquePackId avoids collisions with existing topics", () => {
  assert.equal(uniquePackId("The Water Cycle", []), "the-water-cycle");
  const id = uniquePackId("The Water Cycle", ["the-water-cycle"]);
  assert.match(id, /^the-water-cycle-[a-z0-9]{4}$/);
});

test("countDiscoveries counts hotspots across all scenes", () => {
  assert.equal(countDiscoveries(validPack), 3);
});

test("validateTopicPack accepts a good pack and reports nothing", () => {
  assert.deepEqual(validateTopicPack(validPack), []);
});

test("validateTopicPack requires artwork by default but drafts may omit src", () => {
  const noArt = structuredClone(validPack);
  noArt.scenes.overview.image.src = "";
  assert.ok(validateTopicPack(noArt).some((e) => e.includes("image.src")));
  assert.deepEqual(validateTopicPack(noArt, { allowMissingArtwork: true }).filter((e) => e.includes("image.src")), []);
});

test("validateTopicPack rejects dangling doorways and bad coordinates", () => {
  const broken = structuredClone(validPack);
  broken.scenes.overview.hotspots[1].childSceneId = "atlantis";
  broken.scenes.overview.hotspots[0].x = 140;
  const errors = validateTopicPack(broken);
  assert.ok(errors.some((e) => e.includes('childSceneId "atlantis"')));
  assert.ok(errors.some((e) => e.includes("percentages")));
});

test("normalizeGeneratedPack repairs typical LLM output", () => {
  const { pack, fixes } = normalizeGeneratedPack({
    id: "The Water Cycle!",
    title: "The Water Cycle",
    tagline: "t",
    scenes: [
      {
        id: "Overview Scene",
        title: "Overview",
        narration: "n",
        image: { alt: "art" },
        hotspots: [
          { id: "Sun", label: "Sun", blurb: "b", x: "30", y: 20, info: { title: "Sun", body: ["line"], fact: "f" } },
          { label: "", info: { title: "", body: [] } },
        ],
      },
    ],
  });
  assert.equal(pack.id, "the-water-cycle");
  assert.deepEqual(Object.keys(pack.scenes), ["overview-scene"]);
  const scene = pack.scenes["overview-scene"];
  assert.equal(scene.hotspots.length, 1); // the incomplete hotspot is dropped
  assert.equal(scene.hotspots[0].id, "sun");
  assert.equal(scene.hotspots[0].x, 30); // numeric string coerced
  assert.equal(pack.rootSceneId, "overview-scene"); // root repaired
  assert.ok(fixes.length >= 2);
});

test("normalizeGeneratedPack keeps doorways that still resolve", () => {
  const { pack } = normalizeGeneratedPack({
    id: "t", title: "T", tagline: "t",
    scenes: [
      { id: "a", title: "A", narration: "n", image: { alt: "x" }, hotspots: [{ id: "door", label: "Go", blurb: "b", x: 1, y: 2, childSceneId: "b", info: { title: "Go", body: ["x"] } }] },
      { id: "b", title: "B", narration: "n", image: { alt: "x" }, hotspots: [{ id: "d", label: "D", blurb: "b", x: 1, y: 2, info: { title: "D", body: ["x"] } }] },
    ],
  });
  assert.equal(pack.scenes.a.hotspots[0].childSceneId, "b");
});

test("buildTopicPrompt embeds the subject, angle and schema exemplar", () => {
  const prompt = buildTopicPrompt({ title: "Photosynthesis", angle: "for a 7-year-old gardener", levels: 4 });
  assert.ok(prompt.includes("Photosynthesis"));
  assert.ok(prompt.includes("for a 7-year-old gardener"));
  assert.ok(prompt.includes("childSceneId"));
  assert.ok(prompt.includes("4 levels"));
  assert.ok(prompt.includes("STRICT RULES"));
});

test("buildChildScenePrompt carries parent context and hotspot map", () => {
  const parent = validPack.scenes.overview;
  const prompt = buildChildScenePrompt({ parentScene: parent, siblingTitles: ["Inside a Cloud"], label: "Clouds", focus: "rain formation" });
  assert.ok(prompt.includes("The Water Cycle"));
  assert.ok(prompt.includes("sun,clouds".split(",")[0]) || prompt.includes("The Sun"));
  assert.ok(prompt.includes("The Sun 20,10"));
  assert.ok(prompt.includes("Inside a Cloud"));
  assert.ok(prompt.includes("rain formation"));
});

test("parseLlmJson survives markdown fences and chatter", () => {
  assert.deepEqual(parseLlmJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseLlmJson('Here you go:\n{"a":{"b":2}}\nDone!'), { a: { b: 2 } });
  assert.throws(() => parseLlmJson("no json here"), /did not return JSON/);
});

test("audioClipPath mirrors the pack's storage layout", () => {
  assert.deepEqual(
    audioClipPath("the-water-cycle", "overview"),
    { filePath: "wikido/the-water-cycle/audio/overview.mp3", packField: "audio/overview.mp3" }
  );
  assert.equal(
    audioClipPath("the-water-cycle", "overview", "sun").filePath,
    "wikido/the-water-cycle/audio/overview.sun.mp3"
  );
});

test("validateAudioPayload accepts only reasonably-sized MP3s", () => {
  assert.equal(validateAudioPayload("aGVsbG8=", "audio/mpeg"), null);
  assert.ok(validateAudioPayload("", "audio/mpeg").includes("Missing audio"));
  assert.ok(validateAudioPayload("aGVsbG8=", "audio/wav").includes("MP3"));
  const huge = "A".repeat(6 * 1024 * 1024);
  assert.ok(validateAudioPayload(huge, "audio/mpeg").includes("too large"));
});

// ── premium voiceovers (paid, server-side) ────────────────────────────────────
test("audioClipPath writes MP3 for bridge clips and WAV for premium clips", () => {
  assert.equal(audioClipPath("t", "s", undefined, "wav").filePath, "wikido/t/audio/s.wav");
  assert.equal(audioClipPath("t", "s", "h", "wav").filePath, "wikido/t/audio/s.h.wav");
  assert.equal(audioClipPath("t", "s", "h").filePath, "wikido/t/audio/s.h.mp3"); // default unchanged
  assert.equal(audioClipPath("t", "s", "h", "wav").packField, "audio/s.h.wav");
});

test("wikidoClipText speaks exactly what the studio shows", () => {
  // narration = "<title>. <narration>"; cards = title + body[] + "Fun fact! …"
  assert.equal(wikidoClipText(validPack.scenes.overview), "The Water Cycle. Follow one drop.");
  assert.equal(
    wikidoClipText(validPack.scenes.overview, "sun"),
    "The Sun The sun lifts water. Fun fact! Sunlight powers the whole cycle."
  );
  // a card without a fact just skips the fun-fact sentence
  assert.equal(wikidoClipText(validPack.scenes["clouds-closeup"], "droplets"), "Droplets Each cloud is made of droplets.");
  assert.equal(wikidoClipText(validPack.scenes.overview, "ghost"), ""); // unknown spot
});

test("pickWikidoAudioClips resolves ids against the saved pack and skips billed silence", () => {
  const recorded = {
    scenes: {
      a: {
        id: "a", title: "Scene A", narration: "Hello.", audio: "https://x/a.wav",
        hotspots: [
          { id: "h", label: "H", info: { title: "H", body: ["b"], fact: "f" } },
          { id: "done", label: "Done", audio: "https://x/done.wav", info: { title: "Done", body: ["b"] } },
        ],
      },
    },
  };
  // unknown scenes/spots are dropped; already-recorded clips are skipped unless forced
  const picks = pickWikidoAudioClips(recorded, ["a", "a.h", "a.done", "ghost", "a.nope"]);
  assert.deepEqual(picks.map((p) => p.id), ["a.h"]);
  assert.equal(picks[0].sceneId, "a");
  assert.equal(picks[0].hotspotId, "h");
  assert.equal(picks[0].text, "H b Fun fact! f");
  assert.equal(pickWikidoAudioClips(recorded, ["a"], { force: true })[0].id, "a");
  assert.equal(pickWikidoAudioClips(recorded, ["a.done"], { force: true })[0].id, "a.done");
  // garbage input degrades to an empty plan, never a crash
  assert.deepEqual(pickWikidoAudioClips(null, ["a"]), []);
  assert.deepEqual(pickWikidoAudioClips(recorded, "not-a-list"), []);
  // the request cap keeps one call small — the studio chunks on its own
  const wide = {
    scenes: {
      a: {
        id: "a", title: "A", narration: "n",
        hotspots: Array.from({ length: 20 }, (_, i) => ({ id: `h${i}`, label: `H${i}`, info: { title: `H${i}`, body: ["b"] } })),
      },
    },
  };
  const many = Array.from({ length: 20 }, (_, i) => `a.h${i}`);
  assert.equal(pickWikidoAudioClips(wide, many).length, 12);
});

test("wireClipAudio writes the recording and WHICH voice made it", async () => {
  const db = fakeFirestore({
    "wikidoTopics/t": { id: "t", scenes: {
      a: { id: "a", title: "A", narration: "n", hotspots: [{ id: "h", label: "H", info: { title: "H", body: ["b"] } }] },
    } },
  });
  const scene = () => db.dump()["wikidoTopics/t"].scenes.a;
  // a spot clip recorded by the paid voice carries the paid marker
  await wireClipAudio(db, "t", { id: "a.h", sceneId: "a", hotspotId: "h" }, "https://x/h.wav", "paid");
  assert.equal(scene().hotspots[0].audio, "https://x/h.wav");
  assert.equal(scene().hotspots[0].audioEngine, "paid");
  // a narration clip recorded by Kokoro carries the kokoro marker
  await wireClipAudio(db, "t", { id: "a", sceneId: "a", hotspotId: "" }, "https://x/a.mp3", "kokoro");
  assert.equal(scene().audio, "https://x/a.mp3");
  assert.equal(scene().audioEngine, "kokoro");
  // no engine named → the earlier marker is left as it was
  await wireClipAudio(db, "t", { id: "a", sceneId: "a", hotspotId: "" }, "https://x/a2.mp3");
  assert.equal(scene().audio, "https://x/a2.mp3");
  assert.equal(scene().audioEngine, "kokoro");
  await assert.rejects(wireClipAudio(db, "t", { id: "a.gone", sceneId: "a", hotspotId: "gone" }, "https://x/g.mp3"), /no longer exists/);
});

test("normalizeForSave repairs exactly what broke prod saves", () => {
  // The studio form strips the pack id, and hand-added hotspots can arrive
  // without ids — both must be repaired before validation, not rejected.
  const incoming = {
    title: "Astronomy: Pulsar Stars!",
    tagline: "t",
    rootSceneId: "astronomy-overview",
    scenes: {
      "astronomy-overview": {
        id: "astronomy-overview",
        title: "Look Up!",
        narration: "n",
        image: { src: "https://x/a.jpg", alt: "a" },
        audio: "https://x/a.mp3",
        hotspots: [
          // no id — repaired from the label
          { label: "Pulsar Beacon", blurb: "b", x: 10, y: 10, info: { title: "Pulsar Beacon", body: ["x"] } },
          // existing recorded hotspot keeps its audio reference
          { id: "crab", label: "Crab", blurb: "b", x: 20, y: 20, audio: "https://x/crab.mp3", info: { title: "Crab", body: ["x"] } },
        ],
      },
    },
  };
  const { pack, errors } = normalizeForSave(incoming, "astronomy-pulsar-stars");
  assert.deepEqual(errors, []);
  assert.equal(pack.id, "astronomy-pulsar-stars");
  const spots = pack.scenes["astronomy-overview"].hotspots;
  assert.equal(spots[0].id, "pulsar-beacon");
  assert.equal(spots[0].audio, undefined);
  assert.equal(spots[1].audio, "https://x/crab.mp3"); // recordings survive
  assert.equal(pack.scenes["astronomy-overview"].audio, "https://x/a.mp3");
});

// ── suggest deeper scenes ─────────────────────────────────────────────────────
import { buildSuggestPrompt, normalizeSuggestions } from "../lib/wikidoPack.js";

test("buildSuggestPrompt names the parent and forbids existing scenes", () => {
  const p = buildSuggestPrompt({
    topicTitle: "Space",
    parentScene: { title: "The Sun", narration: "A star.", hotspots: [{ label: "Corona" }] },
    existingTitles: ["The Sun", "Galaxies"],
  });
  assert.match(p, /"Space"/);
  assert.match(p, /Corona/);
  assert.match(p, /The Sun, Galaxies/);
});

test("normalizeSuggestions drops malformed, duplicate and already-existing entries", () => {
  const out = normalizeSuggestions(
    {
      suggestions: [
        { label: "Solar Flares", focus: "Eruptions on the sun", why: "Explosive!" },
        { label: "solar flares!", focus: "dup of the first" },
        { label: "Galaxies", focus: "already exists" },
        { label: "", focus: "no label" },
        { label: "No focus" },
        "not an object",
        { label: "Sunspots", focus: "Cool dark patches", why: 42 },
      ],
    },
    ["Galaxies"]
  );
  assert.deepEqual(out.map((s) => s.label), ["Solar Flares", "Sunspots"]);
  assert.equal(out[1].why, "42");
});

test("normalizeSuggestions tolerates garbage and caps the list", () => {
  assert.deepEqual(normalizeSuggestions(null), []);
  assert.deepEqual(normalizeSuggestions({ suggestions: "nope" }), []);
  const many = { suggestions: Array.from({ length: 9 }, (_, i) => ({ label: `Scene ${i}`, focus: "f" })) };
  assert.equal(normalizeSuggestions(many).length, 5);
});

// ── outline planning ──────────────────────────────────────────────────────────
import { buildOutlinePrompt, normalizeOutline, OUTLINE_LIMITS } from "../lib/wikidoPack.js";

const node = (label, children) => ({ label, focus: `${label} focus`, ...(children ? { children } : {}) });

test("buildOutlinePrompt states size limits and existing scenes", () => {
  const p = buildOutlinePrompt({ topicTitle: "Space", parentScene: { title: "Sun", narration: "n", hotspots: [] }, existingTitles: ["Moon"], total: 6, depth: 2 });
  assert.match(p, /about 6 new scenes/);
  assert.match(p, /Moon/);
  assert.match(p, new RegExp(`at most ${OUTLINE_LIMITS.maxChildren} children`));
});

test("normalizeOutline keeps a clean tree intact", () => {
  const { outline, trimmed } = normalizeOutline({ outline: [node("A", [node("A1"), node("A2")]), node("B")] });
  assert.equal(trimmed, false);
  assert.deepEqual(outline.map((n) => n.label), ["A", "B"]);
  assert.deepEqual(outline[0].children.map((n) => n.label), ["A1", "A2"]);
});

test("normalizeOutline enforces total, depth, breadth and de-duplication", () => {
  // depth: level-4 nodes are dropped
  const deep = normalizeOutline({ outline: [node("L1", [node("L2", [node("L3", [node("L4")])])])] });
  assert.equal(deep.trimmed, true);
  assert.equal(deep.outline[0].children[0].children[0].children.length, 0);
  // breadth: at most maxChildren per parent
  const wide = normalizeOutline({ outline: Array.from({ length: 9 }, (_, i) => node(`S${i}`)) });
  assert.equal(wide.outline.length, OUTLINE_LIMITS.maxChildren);
  // total cap keeps the shallow (most important) scenes first
  const capped = normalizeOutline(
    { outline: [node("A", [node("A1"), node("A2")]), node("B", [node("B1")])] },
    [],
    { ...OUTLINE_LIMITS, maxTotal: 3 }
  );
  assert.deepEqual(capped.outline.map((n) => n.label), ["A", "B"]);
  assert.equal(capped.outline[0].children.length + capped.outline[1].children.length, 1);
  // duplicates (of each other and of existing scenes) are dropped
  const dup = normalizeOutline({ outline: [node("Sun"), node("moon!"), node("Moon")] }, ["Sun"]);
  assert.deepEqual(dup.outline.map((n) => n.label), ["moon!"]);
});

test("normalizeOutline survives garbage and malformed nodes", () => {
  assert.deepEqual(normalizeOutline(undefined).outline, []);
  assert.deepEqual(normalizeOutline({ outline: [null, 3, { label: "x" }, { focus: "y" }] }).outline, []);
});

// ── topic delete removes its files ────────────────────────────────────────────
import { topicStoragePrefix } from "../agents/wikido.js";

test("topicStoragePrefix scopes cleanup to exactly one topic's folder", () => {
  assert.equal(topicStoragePrefix("astronomy"), "wikido/astronomy/");
  // trailing slash: deleting "astronomy" must not match "astronomy-pulsars/…"
  assert.equal("wikido/astronomy-pulsars/s1.png".startsWith(topicStoragePrefix("astronomy")), false);
  assert.equal("wikido/astronomy/s1.png".startsWith(topicStoragePrefix("astronomy")), true);
  // matches where artwork and audio are actually written
  assert.ok(audioClipPath("astronomy", "s1").filePath.startsWith(topicStoragePrefix("astronomy")));
  // junk ids are slugified — the prefix is always ONE folder, never bucket-wide
  for (const junk of ["", "../..", undefined, "a/b"]) {
    assert.match(topicStoragePrefix(junk), /^wikido\/[a-z0-9-]+\/$/);
  }
});

test("buildSpotDetailsPrompt embeds scene, picture, position and doorway context", () => {
  const scene = {
    id: "overview", title: "Look Up!", narration: "What if we could fly?",
    artPrompt: "A bright MOON on the LEFT, a child with a TELESCOPE on the RIGHT.",
    hotspots: [{ id: "moon", label: "The Moon" }, { id: "scope", label: "Telescope" }],
  };
  const spot = { id: "moon", label: "New spot", x: 22, y: 30, childSceneId: "moon-surface" };
  const prompt = buildSpotDetailsPrompt({
    topicTitle: "The Night Sky", artStyle: "Painterly night blues.", scene, spot,
    siblingLabels: ["Telescope"], childSceneTitle: "The Moon's Surface", hint: "mention the craters",
  });
  assert.ok(prompt.includes("The Night Sky"));
  assert.ok(prompt.includes("Look Up!"));
  assert.ok(prompt.includes("The Moon's Surface")); // doorway destination
  assert.ok(prompt.includes("Telescope"));          // siblings to avoid
  assert.ok(prompt.includes("22%"));                // position
  assert.ok(prompt.includes("mention the craters"));
  assert.ok(prompt.includes("DOORWAY"));
});

test("normalizeSpotDetails coerces the model answer and rejects empties", () => {
  const { spot, errors } = normalizeSpotDetails({
    label: " The Moon ", blurb: "Our closest neighbour",
    info: { title: "The Moon", body: ["Grey and dusty.", ""], fact: "It drifts 3.8 cm away each year." },
  });
  assert.deepEqual(errors, []);
  assert.equal(spot.label, "The Moon");
  assert.equal(spot.blurb, "Our closest neighbour");
  assert.deepEqual(spot.info.body, ["Grey and dusty."]);
  assert.equal(spot.info.fact, "It drifts 3.8 cm away each year.");

  const bad = normalizeSpotDetails({ label: "", blurb: "x", info: { title: "", body: [] } });
  assert.equal(bad.errors.length >= 2, true);
  assert.equal(bad.spot.info.body.length, 0);
});

test("buildDepthPrompt presents the whole topic tree for assessment", () => {
  const pack = {
    title: "The Night Sky",
    scenes: {
      root: { id: "root", title: "Look Up!", narration: "What if we could fly?", hotspots: [
        { id: "d-moon", label: "The Moon", childSceneId: "moon" },
        { id: "f-star", label: "Stars" },
      ] },
      moon: { id: "moon", title: "The Moon's Surface", narration: "Grey and dusty.", hotspots: [{ id: "c", label: "Craters" }] },
    },
  };
  const prompt = buildDepthPrompt({ pack, maxScenes: 3 });
  assert.ok(prompt.includes("The Night Sky"));
  assert.ok(prompt.includes('parentSceneId: root'));
  assert.ok(prompt.includes("The Moon → \"The Moon's Surface\"")); // doorway
  assert.ok(prompt.includes("fact spots: Stars"));                 // leaf spots
  assert.ok(prompt.includes("up to 3 NEW deeper scenes"));
});

test("buildDepthPrompt carries the curator's optional direction, trimmed and capped", () => {
  const pack = { title: "The Night Sky", scenes: { root: { id: "root", title: "Look Up!", hotspots: [] } } };
  const withHint = buildDepthPrompt({ pack, maxScenes: 3, hint: "  more about how animals sense the world  " });
  assert.ok(withHint.includes("THE CURATOR'S DIRECTION"));
  assert.ok(withHint.includes('"more about how animals sense the world"')); // trimmed
  const without = buildDepthPrompt({ pack, maxScenes: 3 });
  assert.ok(!without.includes("CURATOR'S DIRECTION"));   // optional — absent when empty
  const capped = buildDepthPrompt({ pack, maxScenes: 3, hint: "x".repeat(400) });
  assert.ok(capped.includes(`"${"x".repeat(300)}"`));    // capped at 300 chars
  assert.ok(!capped.includes("x".repeat(301)));
});

test("normalizeDepthPlan validates parents, dedupes and caps the budget", () => {
  const pack = {
    scenes: {
      root: { id: "root", title: "Root", hotspots: [] },
      thin: { id: "thin", title: "Thin", hotspots: [] },
    },
  };
  const raw = {
    additions: [
      { parentSceneId: "root", label: "Cities of Light", focus: "how cities glow", children: [{ label: "Streetlights", focus: "f" }] },
      { parentSceneId: "root", label: "Cities of Light", focus: "duplicate branch" }, // duplicate branch dropped
      { parentSceneId: "ghost", label: "Nowhere", focus: "missing parent" },           // dropped
      { parentSceneId: "thin", label: "Deep Underground", focus: "f" },                // fits the budget
      { parentSceneId: "thin", label: "Over budget", focus: "f" },                     // budget exhausted
    ],
  };
  const { branches } = normalizeDepthPlan(raw, pack, 3);
  assert.equal(branches.length, 2);
  assert.equal(branches[0].parentSceneId, "root");
  assert.equal(branches[0].outline[0].children[0].label, "Streetlights");
  assert.equal(branches[1].parentSceneId, "thin");
});

test("buildRelinkPrompt marks reachability and demands a home for unreachable scenes", () => {
  const pack = {
    title: "The Human Body",
    rootSceneId: "body",
    scenes: {
      body: { id: "body", title: "The Human Body", narration: "walk through the body", hotspots: [{ id: "d", label: "Heart", childSceneId: "heart" }] },
      heart: { id: "heart", title: "The Heart", narration: "pumps blood", hotspots: [] },
      brain: { id: "brain", title: "The Brain", narration: "thinking", hotspots: [] },
    },
  };
  const prompt = buildRelinkPrompt({ pack });
  assert.ok(prompt.includes('entered at "The Human Body"'));
  assert.ok(prompt.includes('opens from "The Human Body"'));   // heart hangs under the entrance
  assert.ok(prompt.includes("UNREACHABLE — no doorway opens it")); // brain
  assert.ok(prompt.includes("sceneId: brain"));
  assert.ok(prompt.includes("MUST get a move"));
  assert.ok(prompt.includes('{ "moves": ['));
});

test("normalizeRelinkPlan keeps only legal moves and caps per-picture load", () => {
  const pack = {
    rootSceneId: "root",
    scenes: {
      root: { id: "root", title: "Root", hotspots: [] },
      full: { id: "full", title: "Full", hotspots: Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, label: `s${i}` })) },
      a: { id: "a", title: "A", hotspots: [{ id: "d", label: "Deep", childSceneId: "deep" }] },
      deep: { id: "deep", title: "Deep", hotspots: [] },
      b: { id: "b", title: "B", hotspots: [] },
    },
  };
  const { moves, skipped } = normalizeRelinkPlan({
    moves: [
      { sceneId: "b", parentSceneId: "root", doorwayLabel: "B door", reason: "orphan" }, // kept
      { sceneId: "ghost", parentSceneId: "root" },   // unknown scene
      { sceneId: "b", parentSceneId: "a" },          // scene already proposed once
      { sceneId: "root", parentSceneId: "a" },       // the entrance never moves
      { sceneId: "a", parentSceneId: "deep" },       // into its own subtree
      { sceneId: "deep", parentSceneId: "a" },       // already there
      { sceneId: "deep" },                           // missing parent
    ],
  }, pack);
  assert.deepEqual(moves, [{ sceneId: "b", parentSceneId: "root", doorwayLabel: "B door", reason: "orphan" }]);
  assert.equal(skipped, 6);

  // a full picture takes exactly one more doorway, then refuses the rest
  const capped = normalizeRelinkPlan({
    moves: [
      { sceneId: "b", parentSceneId: "full", doorwayLabel: "B" },
      { sceneId: "deep", parentSceneId: "full", doorwayLabel: "Deep" },
    ],
  }, pack);
  assert.deepEqual(capped.moves.map((m) => m.sceneId), ["b"]);
});

test("withoutUndefined strips undefined values from write payloads", () => {
  // exactly the crash from prod: a fact spot has no audio and no doorway
  const hotspots = [
    { id: "fact-spot", label: "What is a star", info: { title: "t", body: ["b"] }, childSceneId: undefined, audio: undefined, x: 22, y: 30 },
    { id: "door", label: "Moon", childSceneId: "moon", audio: "https://x/m.mp3", x: 10, y: 10 },
  ];
  const clean = withoutUndefined({ "scenes.astronomy-overview.hotspots": hotspots, updatedAt: 123 });
  const factSpot = clean["scenes.astronomy-overview.hotspots"][0];
  assert.ok(!("childSceneId" in factSpot));
  assert.ok(!("audio" in factSpot));
  assert.equal(factSpot.label, "What is a star");
  assert.equal(clean["scenes.astronomy-overview.hotspots"][1].audio, "https://x/m.mp3");
  assert.equal(clean.updatedAt, 123);
});

test("parentSceneOf finds the scene whose doorway opens the target", () => {
  const scenes = {
    root: { id: "root", title: "Root", hotspots: [{ id: "d", childSceneId: "deep" }] },
    deep: { id: "deep", title: "Deep", hotspots: [] },
  };
  assert.equal(parentSceneOf(scenes, "deep").id, "root");
  assert.equal(parentSceneOf(scenes, "root"), null);
});

test("coherencePrompt anchors the child picture to the parent world", () => {
  const p = coherencePrompt("The Moon's Surface");
  assert.ok(p.includes("EXACT same illustration style"));
  assert.ok(p.includes("The Moon's Surface"));
  assert.ok(p.includes("true to life"));
});

test("composeSceneArtPrompt sends style, composition and coherence, realism directive last", () => {
  const p = composeSceneArtPrompt({
    artStyle: "Warm storybook style.",
    artPrompt: "A valley at golden hour. COMPOSITION: sun left, hills centre.",
    coherence: coherencePrompt("The Valley"),
  });
  assert.ok(p.startsWith("Warm storybook style."));
  assert.ok(p.includes("A valley at golden hour."));
  assert.ok(p.endsWith(WIKIDO_REALISM_DIRECTIVE));
  assert.ok(WIKIDO_REALISM_DIRECTIVE.includes("Do NOT abstractify"));
  assert.ok(WIKIDO_REALISM_DIRECTIVE.includes("encyclopedia"));

  // Empty parts drop out; the directive is always present, even with no pack style.
  assert.equal(composeSceneArtPrompt({ artPrompt: "A glacier cave." }), `A glacier cave. ${WIKIDO_REALISM_DIRECTIVE}`);
  assert.equal(composeSceneArtPrompt({}), WIKIDO_REALISM_DIRECTIVE);
});

test("pack authoring prompts demand true-to-life encyclopedia art", () => {
  const topic = buildTopicPrompt({ title: "Photosynthesis" });
  assert.ok(topic.includes("encyclopedia plates"));
  assert.ok(topic.includes("never request abstract, stylized, cartoonish or fantasy rendering"));
  // The old painterly exemplar is gone from the style guidance.
  assert.ok(!topic.includes("painterly"));

  const parent = validPack.scenes.overview;
  const child = buildChildScenePrompt({ parentScene: parent, siblingTitles: [], label: "Clouds", focus: "rain" });
  assert.ok(child.includes("true to life, never abstract or stylized"));
});

test("buildSpotPlacementPrompt lists spots and asks for bounded percentages", () => {
  const scene = {
    id: "s", title: "Look Up!", narration: "n",
    image: { src: "(attached)", alt: "a" },
    hotspots: [
      { id: "moon", label: "The Moon", blurb: "b", x: 50, y: 50, info: { title: "t", body: ["x"] } },
      { id: "scope", label: "Telescope", blurb: "b", x: 80, y: 70, info: { title: "t", body: ["x"] } },
    ],
  };
  const prompt = buildSpotPlacementPrompt({ scene });
  assert.ok(prompt.includes('"id": "moon"'));
  assert.ok(prompt.includes("Telescope"));
  assert.ok(prompt.includes("5–95"));
  assert.ok(prompt.includes("percentages of the picture"));
});

test("normalizeSpotPlacements matches by id or label, clamps, and dedupes", () => {
  const hotspots = [
    { id: "moon", label: "The Moon", x: 50, y: 50 },
    { id: "scope", label: "Telescope", x: 50, y: 50 },
  ];
  const { placements, unmatched } = normalizeSpotPlacements(
    { placements: [
      { id: "moon", x: 22, y: 30 },
      { id: "Telescope", x: 120, y: -5 },       // matched by label, clamped
      { id: "ghost", x: 10, y: 10 },            // unknown — ignored
      { id: "moon", x: 60, y: 60 },             // duplicate — ignored
    ] },
    hotspots
  );
  assert.equal(placements.length, 2);
  const moon = placements.find((p) => p.id === "moon");
  const scope = placements.find((p) => p.id === "scope");
  assert.deepEqual([moon.x, moon.y], [22, 30]);
  assert.deepEqual([scope.x, scope.y], [95, 5]);
  assert.deepEqual(unmatched, ["ghost", "moon"]);
});

test("applySpotPlacements moves only the placed spots and never mutates the input", () => {
  const hotspots = [
    { id: "moon", label: "The Moon", x: 50, y: 50 },
    { id: "scope", label: "Telescope", x: 80, y: 70, childSceneId: "deep" },
  ];
  const out = applySpotPlacements(hotspots, [{ id: "scope", x: 31, y: 62 }]);
  assert.deepEqual([out[0].x, out[0].y], [50, 50]);          // unplaced → unchanged
  assert.deepEqual([out[1].x, out[1].y], [31, 62]);
  assert.equal(out[1].childSceneId, "deep");                 // everything else kept
  assert.deepEqual([hotspots[1].x, hotspots[1].y], [80, 70]); // input untouched
  assert.deepEqual(applySpotPlacements(hotspots, []), hotspots);
});

// ── spot-aware artwork generation ─────────────────────────────────────────────
test("buildSpotArtDirection depicts every spot at its position, with no JSON contract", () => {
  assert.equal(buildSpotArtDirection([]), "");
  assert.equal(buildSpotArtDirection(undefined), "");
  const direction = buildSpotArtDirection([
    { id: "moon", label: "The Moon", blurb: "Our closest neighbour", x: 21.4, y: 33 },
    { id: "scope", label: "Telescope", info: { title: "The Telescope", body: ["Lenses gather light."] }, x: 80, y: 70 },
  ]);
  assert.ok(direction.includes("SUBJECTS AND WHERE THEY GO"));
  assert.ok(direction.includes("The Moon"));
  assert.ok(direction.includes("Our closest neighbour"));
  assert.ok(direction.includes("Lenses gather light."));
  assert.ok(direction.includes("left, mid-ground"));
  assert.ok(direction.includes("right, foreground"));
  assert.ok(direction.includes("Do not draw any text"));
  assert.ok(!direction.includes('"placements"'));
});

test("composeSceneArtPrompt embeds the spot direction but keeps the realism directive last", () => {
  const spots = [{ id: "sun", label: "The Sun", blurb: "The engine", x: 14, y: 20 }];
  const p = composeSceneArtPrompt({
    artStyle: "Warm storybook style.",
    artPrompt: "A valley at golden hour.",
    coherence: coherencePrompt("The Valley"),
    spots,
  });
  assert.ok(p.startsWith("Warm storybook style."));
  const at = (s) => p.indexOf(s);
  assert.ok(at("A valley at golden hour.") < at("SUBJECTS AND WHERE THEY GO"));
  assert.ok(at("SUBJECTS AND WHERE THEY GO") < at("EXACT same illustration style")); // coherence after spots
  assert.ok(p.endsWith(WIKIDO_REALISM_DIRECTIVE));          // realism always last
  // no spots → exactly the old prompt
  assert.equal(
    composeSceneArtPrompt({ artStyle: "S", artPrompt: "A cave.", spots: [] }),
    composeSceneArtPrompt({ artStyle: "S", artPrompt: "A cave." })
  );
});

test("normalizePainterSpots reads the painter's JSON from the text beside the picture", () => {
  const hotspots = [
    { id: "moon", label: "The Moon" },
    { id: "scope", label: "Telescope" },
  ];
  const { placements, unmatched } = normalizePainterSpots(
    '```json\n{"placements": [{"id": "moon", "x": 21.44, "y": 33}, {"id": "scope", "x": 120, "y": -5}]}\n```',
    hotspots
  );
  assert.deepEqual(placements, [
    { id: "moon", x: 21.4, y: 33 },     // rounded to one decimal — precise enough to snap
    { id: "scope", x: 95, y: 5 },       // clamped inside the picture
  ]);
  assert.deepEqual(unmatched, []);

  // a "spots" key is tolerated, chatter and fences are stripped
  const loose = normalizePainterSpots('Sure! {"spots": [{"id": "moon", "x": 10, "y": 20}]}', hotspots);
  assert.deepEqual(loose.placements, [{ id: "moon", x: 10, y: 20 }]);

  // matched by label too, when the painter forgets the id
  const byLabel = normalizePainterSpots('{"placements": [{"id": "Telescope", "x": 42, "y": 60}]}', hotspots);
  assert.deepEqual(byLabel.placements, [{ id: "scope", x: 42, y: 60 }]);

  // no JSON at all → no placements, never a crash (the vision pass fills in)
  assert.deepEqual(normalizePainterSpots("", hotspots).placements, []);
  assert.deepEqual(normalizePainterSpots("I painted a lovely valley.", hotspots).placements, []);
  assert.deepEqual(normalizePainterSpots(null, hotspots).placements, []);
});

test("mergeSpotPlacements keeps the painter's coordinates and fills only the gaps", () => {
  const painter = [{ id: "moon", x: 21.4, y: 33 }];
  const vision = [
    { id: "moon", x: 60, y: 60 },     // painter already placed it — vision loses
    { id: "scope", x: 80, y: 70 },    // painter missed it — vision fills
  ];
  assert.deepEqual(mergeSpotPlacements(painter, vision), [
    { id: "moon", x: 21.4, y: 33 },
    { id: "scope", x: 80, y: 70 },
  ]);
  assert.deepEqual(mergeSpotPlacements([], vision), vision);
  assert.deepEqual(mergeSpotPlacements(painter, []), painter);
  assert.deepEqual(mergeSpotPlacements(undefined, undefined), []);
});

// ── the image model call: picture + spot coordinates in one answer ────────────
const PNG_PART = { inlineData: { mimeType: "image/png", data: Buffer.from("fake-png").toString("base64") } };
const jsonRes = (parts) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts } }] }) });

test("callImageModelWide asks for text+image and returns both", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return jsonRes([{ text: '{"placements": [{"id": "moon", "x": 21.4, "y": 33}]}' }, PNG_PART]);
  };
  const out = await callImageModelWide({ prompt: "Paint a valley. SPOTS ON THIS PICTURE: …", apiKey: "k", fetchImpl });
  assert.match(calls[0].url, /generateContent$/);
  assert.deepEqual(calls[0].body.generationConfig.responseModalities, ["TEXT", "IMAGE"]);
  assert.deepEqual(calls[0].body.generationConfig.imageConfig, { aspectRatio: "16:9" });
  assert.equal(calls[0].body.contents[0].parts[0].text.includes("SPOTS ON THIS PICTURE"), true);
  assert.equal(out.text, '{"placements": [{"id": "moon", "x": 21.4, "y": 33}]}');
  assert.equal(out.mime, "image/png");
  assert.equal(out.data.toString(), "fake-png");
});

test("callImageModelWide falls back to picture-only when the model refuses mixed output", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(JSON.parse(init.body));
    if (calls.length === 1) return { ok: false, status: 400, text: async () => "modalities not supported" };
    return jsonRes([PNG_PART]);
  };
  const out = await callImageModelWide({ prompt: "p", apiKey: "k", fetchImpl });
  assert.deepEqual(calls[0].generationConfig.responseModalities, ["TEXT", "IMAGE"]);
  assert.deepEqual(calls[1].generationConfig.responseModalities, ["IMAGE"]);
  assert.equal(out.text, ""); // no painter JSON — the vision pass places every spot
  assert.equal(out.data.toString(), "fake-png");
});

test("callImageModelWide still throws when no picture comes back", async () => {
  await assert.rejects(
    callImageModelWide({ prompt: "p", apiKey: "k", fetchImpl: async () => jsonRes([{ text: "blocked" }]) }),
    /returned no picture/
  );
});

test("Wikido paints with the configured image model, and only a Gemini one", async () => {
  const snap = (model) => ({ exists: Boolean(model), data: () => ({ agents: { image: { model } } }) });
  const dbWith = (model) => { const ref = { get: async () => snap(model), doc: () => ref, collection: () => ref }; return ref; };
  assert.equal(await wikidoImageModel(dbWith("")), "gemini-nano-banana-3");
  assert.equal(await wikidoImageModel(dbWith("gemini-3-pro-image")), "gemini-3-pro-image");
  assert.equal(await wikidoImageModel(dbWith("gpt-image-2.5-flare")), "gemini-nano-banana-3");

  let url = "";
  const fetchImpl = async (u) => { url = u; return jsonRes([{ inlineData: { data: "QQ==" } }]); };
  await callImageModelWide({ prompt: "p", apiKey: "k", model: "gemini-nano-banana-2.1", fetchImpl });
  assert.match(url, /models\/gemini-nano-banana-2\.1:generateContent$/);
});
